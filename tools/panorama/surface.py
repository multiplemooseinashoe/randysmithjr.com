"""Save what trees and buildings cover, as front.npz beside dem.npy, for the viewpoints that have "front": true.
Uses the USGS lidar point cloud (2020) out to 6 km west. Needs laspy and lazrs.
Usage: python3 surface.py DEM_FOLDER, then buildings.py, then surface.py again. The points stay in DEM_FOLDER/points.npy."""
import io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import laspy, numpy as np
from pyproj import Transformer
from build import stand, EYE, HIGH, KX, KY, LOW
from model import Dem, C_STD, R, UTM
from shapely.geometry import LineString

B = 'https://usgs-lidar-public.s3.amazonaws.com/CO_DRCOG_2_2020/'; CENTRE = (-104.9438, 39.7476); WEST, EAST, SIDE, DEEP = 6000, 60, 3500, 9   # metres, and the octree level that is fine enough far away
CLOSE = 700    # metres, inside which every point is read
LEAF = 1.1     # metres to each side that a point covers: a tuft of leaves
BANDS = 0, 150, 300, 450, 600, 750, 900, 1050, 1200, 1350, 1500, 1750, 2000, 2300, 2600, 3000, 3500, 4000, 5000, 6000   # metres: trees are drawn in these layers, with the buildings of each distance between them
LIGHT = np.radians(170)       # the sun is in the south, as it is on the terrain
TREES = 1650, 1632            # metres above sea level, higher than any tree within 2.5 km and beyond it: what's taller is a mast or a crane
FLOORS = 11    # metres between the floor lines on a tall wall, about three floors
SKIP = 14      # metres around you that don't count, such as your own railing


def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(B + u, timeout=60).read()
        except OSError:
            if i == 3: raise
            time.sleep(1 + i)


def points():
    b = json.loads(get('ept.json'))['bounds']; cx, cy = Transformer.from_crs(4326, 3857, always_xy=True).transform(*CENTRE); k = 1 / np.cos(np.radians(CENTRE[1]))
    x0, x1, y0, y1 = cx - WEST * k, cx + EAST * k, cy - SIDE * k, cy + SIDE * k; to = Transformer.from_crs(3857, 26913, always_xy=True)
    def hit(q):
        d, x, y, _ = map(int, q.split('-')); s = (b[3] - b[0]) / 2 ** d
        if d > DEEP and not (b[0] + x * s < cx + EAST * k and b[0] + (x + 1) * s > cx - CLOSE * k and b[1] + y * s < cy + CLOSE * k and b[1] + (y + 1) * s > cy - CLOSE * k): return False
        return b[0] + x * s < x1 and b[0] + (x + 1) * s > x0 and b[1] + y * s < y1 and b[1] + (y + 1) * s > y0
    nodes, todo = set(), ['0-0-0-0']
    with ThreadPoolExecutor(16) as pool:
        while todo:
            found = [i for h in pool.map(lambda q: json.loads(get(f'ept-hierarchy/{q}.json')), todo) for i in h.items() if hit(i[0])]
            todo = [q for q, n in found if n == -1]; nodes |= {q for q, n in found if n > 0}
        def read(q):
            l = laspy.read(io.BytesIO(get(f'ept-data/{q}.laz'))); x, y, z = np.array(l.x), np.array(l.y), np.array(l.z)
            m = (x > x0) & (x < x1) & (y > y0) & (y < y1) & ~np.isin(np.array(l.classification), (7, 18))      # 7 and 18 are noise
            return np.c_[(*to.transform(x[m], y[m]), z[m])]
        return np.vstack(list(pool.map(read, nodes)))


def tilt(z, d, eye): return np.degrees(np.arctan2(z - eye - C_STD * d * d / (2 * R), d))


def bearing(dx, dy, lon, lat): return (np.degrees(np.arctan2(dx, dy)) + (lon + 105) * np.sin(np.radians(lat))) % 360      # grid north to true north


def canopy(d, b, a, leaf=None):
    """The top of the trees for every fiftieth of a degree from 180 to 360. Each point is a round tuft of leaves LEAF metres across the middle."""
    top = np.full(9000, -9.)
    if not len(d): return top
    c = (b - 180) * 50; w = np.degrees((leaf or np.where(d > 2500, 1.5, LEAF)) / d) * 50; lift = np.zeros(len(d)) if leaf else w / 50
    for n in range(-int(w.max()) - 1, int(w.max()) + 2):
        i = np.floor(c).astype(int) + n; off = (i + .5 - c) / np.maximum(w, .5); k = (i >= 0) & (i < 9000) & (np.abs(off) <= 1)
        np.maximum.at(top, i[k], a[k] - lift[k] * (1 - np.sqrt(1 - off[k] ** 2)))
    return top


def faces(b, X, Y, eye, lon, lat):
    """The walls and roof of one part of a building that you can see: (tone, [(bearing, angle)...]) back to front, then its floor lines."""
    g = np.array(b['g'], float); base, z0, z1 = b['z'], b['z'] + b['m'], b['z'] + b['h']; g = g[:-1] if (g[0] == g[-1]).all() else g; dx, dy = g[:, 0] - X, g[:, 1] - Y
    if (np.roll(dx, -1) * dy - dx * np.roll(dy, -1)).sum() > 0: dx, dy = dx[::-1], dy[::-1]           # anticlockwise from above
    if 'side' in b: return tower(b, X, Y, eye, lon, lat)
    d = np.hypot(dx, dy); q = bearing(dx, dy, lon, lat); n = len(d); shape, cap = b['s'], min(b['r'] or 0, b['h'] - b['m']); at = lambda i, z: (q[i], tilt(z, d[i], eye)); F, lines = [], []
    if shape in ('pyramidal', 'dome', 'onion', 'round', 'hipped', 'gabled') and not cap: cap = min(b['h'] - b['m'], .5 * np.sqrt(np.ptp(dx) * np.ptp(dy)) if shape in ('dome', 'onion') else 3)
    z1 -= cap if shape in ('pyramidal', 'dome', 'onion', 'round', 'hipped', 'gabled') else 0
    for i in range(n):
        j = (i + 1) % n; ex, ey = dx[j] - dx[i], dy[j] - dy[i]; nx, ny = ey, -ex                          # the way the wall faces
        if nx * dx[i] + ny * dy[i] >= 0: continue                                                       # away from you
        sun = (nx * np.sin(LIGHT) + ny * np.cos(LIGHT)) / (np.hypot(nx, ny) or 1); tone = 0 if sun > .35 else 1 if sun > -.35 else 2
        F.append(((d[i] + d[j]) / 2, tone, [at(i, z0), at(i, z1), at(j, z1), at(j, z0)]))
        if b['h'] > 35 and np.hypot(ex, ey) > 8: lines += [(at(i, z), at(j, z)) for z in np.arange(z1 - FLOORS, max(z0, base) + 2, -FLOORS)]
    F = [f[1:] for f in sorted(F, key=lambda f: -f[0])]
    if z1 < eye: F.append((3, [at(i, z1) for i in range(n)]))                                           # a flat roof below you
    if cap and shape in ('pyramidal', 'dome', 'onion', 'round', 'hipped', 'gabled'):
        lo, hi = int(q.argmin()), int(q.argmax()); m = d.mean(); u = np.linspace(-1, 1, 3 if shape == 'pyramidal' else 13); mid, half = (q[lo] + q[hi]) / 2, (q[hi] - q[lo]) / 2
        up = 1 - np.abs(u) if shape == 'pyramidal' else np.sqrt(1 - u * u) if shape in ('dome', 'onion', 'round') else np.minimum(1, 2.5 * (1 - np.abs(u))); F.append((1, [(mid + half * x, tilt(z1 + cap * y, m, eye)) for x, y in zip(u, up)]))
    return F, lines


def tower(b, X, Y, eye, lon, lat):
    """A tower with a side view of its own, carried straight through from its east wall to its west one."""
    (x0, y0), (x1, _) = b['g'][:2]; base = b['z']; S = [(y, base + z) for y, z in b['side']]; F, lines = [], []
    at = lambda x, y, z: (bearing(x - X, y0 + y - Y, lon, lat), tilt(z, np.hypot(x - X, y0 + y - Y), eye)); near, back = (x1, x0) if X > x1 else (x0, x1)
    outline = [(0, base), *S, (S[-1][0], base)]; runs = []
    for (ya, za), (yb, zb) in zip(outline, outline[1:]):                                                 # walls and roof, running back from the edge of the side view
        if (Y - y0 - ya) * (za - zb) + (eye - za) * (yb - ya) <= 0: continue            # faces away from you
        wall = ya == yb; tone = (0 if ya == 0 else 2) if wall else 3
        if runs and not wall and runs[-1][0] == 3 and runs[-1][1][-1] == (ya, za): runs[-1][1].append((yb, zb))
        else: runs.append((tone, [(ya, za), (yb, zb)]))
        if wall: lines += [(at(near, ya, z), at(back, ya, z)) for z in np.arange(max(za, zb) - FLOORS, min(za, zb) + 2, -FLOORS)]
    F = [(tone, [at(near, *p) for p in q] + [at(back, *p) for p in reversed(q)]) for tone, q in runs] + [(1, [at(near, *p) for p in outline])]
    for z in np.arange(max(z for _, z in S) - FLOORS, base + 2, -FLOORS):
        y = [y for y, h in S if h >= z]; lines.append((at(near, min(y), z), at(near, max(y), z)))
    return F, lines


def scene(P, B, lon, lat, eye, bare=False):
    """What stands in front of the range, as SVG paths from back to front, and the angle and distance of the highest thing at each fiftieth of a degree, then the angles of buildings and of trees on their own.
    Bare leaves out everything near you, for a print that draws the closest trees see-through."""
    X, Y = UTM.transform(lon, lat); s = []; top, far = np.full(9000, -9.), np.zeros(9000); mid = 180.01 + np.arange(9000) * .02; xy = lambda q: 'M' + 'L'.join(f'{(b - 180) * KX:.1f} {(HIGH - min(6, max(a, LOW))) * KY:.1f}' for b, a in q)
    dx, dy = P[:, 0] - X, P[:, 1] - Y; d = np.hypot(dx, dy); b = bearing(dx, dy, lon, lat); m = (d > SKIP) & (d < BANDS[-1]) & (b > 180); d, b, a = d[m], b[m], tilt(P[m, 2], d[m], eye); trees = []
    for u, v in zip(BANDS, BANDS[1:]): k = (d > u) & (d <= v) & (a > LOW); trees.append(np.full(9000, -9.) if bare and v <= 1050 else canopy(d[k], b[k], a[k]))
    items = []
    for t in B:
        g = np.array(t['g'], float) - [X, Y]; r = np.hypot(*g.T); q = bearing(*g.T, lon, lat)
        if r.min() > (400 if bare else 60) and q.min() > 180.1 and np.ptp(q) < 40 and tilt(t['z'] + t['h'], r.min(), eye) > LOW and (r.min() < 2000 or t['h'] > 9): items.append((r.mean(), q.min(), q.max(), tilt(t['z'] + t['h'], r.mean(), eye), t))
    # front to back: keep what shows over everything nearer
    items.sort(key=lambda i: i[0]); kept = []; j = 0; edge = np.full(9000, -9.); bands = list(zip(BANDS[1:], trees))
    for r, q0, q1, h, t in items:
        while j < len(bands) and bands[j][0] < r: edge = np.maximum(edge, bands[j][1]); j += 1
        i, e = int((q0 - 180) * 50), int((q1 - 180) * 50) + 1; shows = h > edge[i:e] + .01
        if shows.any() and q1 - q0 > .01: kept.append((r, t))
        if not t['m']: edge[i:e] = np.maximum(edge[i:e], h)
    for r, q0, q1, h, t in items:
        i, e = int(np.ceil((q0 - 180) * 50)), int((q1 - 180) * 50) + 1; k = h > top[i:e]; top[i:e][k] = h; far[i:e][k] = r
    walls = top.copy()
    for v, c in bands: k = c > top; top[k] = c[k]; far[k] = v
    hedge = lambda c: ''.join(xy([(mid[p[0]] - .01, LOW), *simple(mid[p], c[p]), (mid[p[-1]] + .01, LOW)]) + 'z' for p in np.split(np.arange(9000), np.flatnonzero(np.diff(c > LOW)) + 1) if c[p[0]] > LOW)
    front = np.full(9000, -9.); shown = []                                                     # each layer of trees only where it shows over the nearer ones
    for v, c in bands: shown.append((v, np.where(c > front + .004, c, -9.))); front = np.maximum(front, c)
    kept.sort(key=lambda i: -i[0]); todo = list(reversed(shown + [(1e9, None)]))
    for n, (v, c) in enumerate(todo):
        nearest = todo[n + 1][0] if n + 1 < len(todo) else 0
        if c is not None: s.append(f'<path class="tr" d="{hedge(c)}"/>')
        for r, t in kept:
            if nearest < r <= v:
                F, lines = faces(t, X, Y, eye, lon, lat); s += [f'<path class="w{tone}" d="{xy(q)}z"/>' for tone, q in F]
                if lines: s.append('<path class="fl" d="' + ''.join(xy(l) for l in lines) + '"/>')
    return ''.join(s), np.array([top, far, walls, front]), len(kept), hedge(front)


def simple(x, y):
    if len(x) < 2: return list(zip(x, y))
    q = LineString(np.c_[x * KX, y * KY]).simplify(1).coords; return [(a / KX, b / KY) for a, b in q]


if __name__ == '__main__':
    D = sys.argv[1]; V = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'viewpoints.json'))); dem = Dem.load(D); p = os.path.join(D, 'points.npy')
    if not os.path.exists(p): np.save(p, points())
    f = os.path.join(D, 'buildings.json')
    if not os.path.exists(f): sys.exit('Points saved. Run buildings.py next, then this again.')
    P = np.load(p); B = json.load(open(f)); import shapely; from shapely import STRtree
    X, Y = UTM.transform(*CENTRE); d = np.hypot(P[:, 0] - X, P[:, 1] - Y); P = P[(d < BANDS[-1] + 100) & (P[:, 2] > dem.ground(*CENTRE) + 1 + d * np.tan(np.radians(LOW)))]      # nothing lower gets drawn
    G = [shapely.Polygon(b['g']).buffer(1.5) for b in B]; museum = shapely.Point(*UTM.transform(*stand(V['museum-terrace']))).buffer(3)
    n = 0
    while n != sum(g.intersects(museum) for g in G): n = sum(g.intersects(museum) for g in G); museum = shapely.unary_union([museum, *(g for g in G if g.intersects(museum))])      # every part that touches the one you stand on
    B = [b for b, g in zip(B, G) if not g.intersects(museum)]; G = [g for g in G if not g.intersects(museum)]
    near = [g for g, b in zip(G, B) if 60 < np.hypot(b['g'][0][0] - X, b['g'][0][1] - Y) < BANDS[-1] + 200]
    inside = np.zeros(len(P), bool); inside[np.unique(STRtree(shapely.points(P[:, :2])).query([*near, museum], predicate='contains')[1])] = True; P = P[~inside]; far = np.hypot(P[:, 0] - X, P[:, 1] - Y) > 2500; P = P[P[:, 2] < np.where(far, TREES[1], TREES[0])]             # the points on buildings, now drawn from their outlines
    out = {}
    save = lambda name, text: open(os.path.join(D, name), 'w').write(text)
    for k, v in V.items():
        if not v.get('front'): continue
        eye = (v.get('deck') or dem.ground(*stand(v))) + EYE; svg, out[k], n, trees = scene(P, B, *stand(v), eye)
        if v.get('trim'):      # leave the closest trees out of the picture. What they hide was worked out above, with every tree in place, and stays that way
            x, y = UTM.transform(*stand(v)); svg, _, n, trees = scene(P[np.hypot(P[:, 0] - x, P[:, 1] - y) > v['trim']], B, *stand(v), eye)
        save(k + '-front.svg', svg); save(k + '-trees.txt', trees)
        save(k + '-bare.svg', scene(P, B, *stand(v), eye, True)[0])
        print(k, n, 'parts', len(svg) // 1024, 'KB')
    np.savez(os.path.join(D, 'front.npz'), **out)
