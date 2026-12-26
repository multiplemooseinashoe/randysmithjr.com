"""Builds panorama/data/ for each viewpoint. Usage: python3 build.py DEM_FOLDER GNIS_TEXT_FILE [viewpoint ...]"""
import csv, json, os, sys, unicodedata
import numpy as np
from shapely import LineString
from model import *
from drawing import *

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUT') or os.path.join(HERE, '../../panorama/data')
EYE, AZ = 1.7, np.arange(9001) * .02 + 180
# Three depths, split where few skylines fall (28 and 52 km), each shaded in finer steps
EDGES = np.array([0, 1.5, 8, 18, 28, 34, 42, 52, 60, 70, 85, 110, 180]) * 1e3
FT, MI = .3048, 1609.344
rgb = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
NEAR, MID, FAR, PAPER, INK = map(rgb, ('#37594D', '#708A88', '#A6B7C0', '#F5F2E8', '#16301F'))
mix = lambda p, q, t: p + (q - p) * t
css = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)
TONES = [(0, NEAR), (26, mix(NEAR, MID, .22)), (29, mix(NEAR, MID, .62)), (38, MID), (51, mix(MID, FAR, .34)), (54, mix(MID, FAR, .74)),
         (80, FAR), (120, mix(FAR, PAPER, .22)), (180, mix(FAR, PAPER, .4))]


def tone(km):
    for (x, c), (y, e) in zip(TONES, TONES[1:]):
        if km <= y: return mix(c, e, (km - x) / (y - x))


# ---- summits
def climb(dem, lon, lat, reach=120, limit=400):
    """The highest cell near a published summit point. If that is on the edge of the search, keep walking uphill.
    Returns position, metres moved, and whether it ended on a real high point."""
    y, x = (int(round(float(v))) for v in dem.rc(lon, lat)); my = 111_320 / dem.n; mx = my * np.cos(np.radians(lat))
    y0, x0 = y, x
    for step in range(20):
        k = int(reach / mx) + 1; w = np.array(dem.z[y - k:y + k + 1, x - k:x + k + 1]); gy, gx = np.mgrid[-k:k + 1, -k:k + 1]
        w[np.hypot(gy * my, gx * mx) > reach] = -1e9; i, j = np.unravel_index(w.argmax(), w.shape)
        y, x = y + i - k, x + j - k
        if np.hypot((i - k) * my, (j - k) * mx) < reach - 2 * my: break
        reach = 60
    moved = float(np.hypot((y - y0) * my, (x - x0) * mx))
    return dem.west + (x + .5) / dem.n, dem.north - (y + .5) / dem.n, moved, moved <= limit


# Summits placed by hand: (longitude, latitude, a note for the page if it needs one).
# The Flatirons are a row of rocks with no single top, so the label goes on one that can be checked.
# Mount Flora's published point is nearer a lower top. The 1 meter laser survey puts the highest ground, 13,128 feet, 295 m farther north.
PLACED = {181212: (-105.29329, 39.98726, 'The marker is on the Third Flatiron.'), 181392: (-105.73514, 39.80768, None)}


def load_summits(dem, path, lon, lat):
    out = []
    for r in csv.DictReader(open(path, encoding='utf-8-sig'), delimiter='|'):
        if r['feature_class'] != 'Summit' or not float(r['prim_long_dec']): continue
        X, Y = float(r['prim_long_dec']), float(r['prim_lat_dec']); B, _, D = GEOD.inv(lon, lat, X, Y)
        if B % 360 < 180 or D > RANGE - 1000 or D < 2000: continue
        fixed = PLACED.get(int(r['feature_id'])); x, y, moved, ok = (*fixed[:2], round(GEOD.inv(X, Y, *fixed[:2])[2]), True) if fixed else climb(dem, X, Y)
        if not ok: x, y, moved = X, Y, 0      # no clear high point nearby: keep the published spot and call it uncertain
        out.append(dict(id=int(r['feature_id']), name=unicodedata.normalize('NFC', r['feature_name']), county=r['county_name'], source=[X, Y], lon=round(x, 6), lat=round(y, 6), moved=round(moved), ok=ok))
    return out


def classify(dem, o, h, p, sky):
    x, y = p['lon'], p['lat']; s = sightline(dem, *o, h, x, y)
    if s['status'] == 'insufficient data': return s | dict(kind='unknown')
    m = np.degrees(s['margin']); flips = False
    if abs(m) < .3:
        alt = [sightline(dem, *o, h, x, y, c=C_NONE)] + [sightline(dem, *o, h, x + a / dem.n, y + b / dem.n) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        flips = any(q['status'] != s['status'] for q in alt)
    if s['block_distance'] < 500 and abs(m) < .3: flips = True     # a foot of error in a bank this close would change the answer
    i = int(round((s['bearing'] - 180) / .02)); t = np.degrees(s['angle'])
    kind = 'uncertain' if flips or not p['ok'] else 'hidden' if s['status'] == 'blocked' else 'skyline' if t > sky[max(0, i - 1):i + 2].max() - .02 else 'visible'
    return s | dict(kind=kind)


def section(dem, o, s):
    """A light cross-section from the eye to the summit: [distance m, ground m] pairs that keep every hill that matters."""
    d, e = ray(dem, *o, s['bearing'], s['distance']); d = np.r_[0, d, s['distance']]; e = np.r_[dem.ground(*o), e, s['z']]
    drop = C_STD * d * d / (2 * R); L = s['distance']
    pts = np.array(LineString(np.c_[d / L * 1000, (e - drop - e[0]) / 3000 * 400]).simplify(2.6).coords)
    k = np.unique(np.r_[np.searchsorted(d / L * 1000, pts[:, 0] - 1e-9), 0, len(d) - 1, *( [np.argmin(abs(d - s['first']['distance']))] if s.get('first') else [])]).astype(int)
    out = [[int(round(d[i])), int(round(e[i]))] for i in k]
    if s.get('first') and s['first']['distance'] < 2000:     # a nearby rise needs its own close-up
        n = d <= 150; out_near = LineString(np.c_[d[n], e[n] * 10]).simplify(.8).coords
        return out, [[round(a, 1), round(b / 10, 2)] for a, b in out_near]
    return out, None


# ---- artwork: x is 100 units per degree from 180, y is 300 units per degree down from HIGH (3x)
KX, KY = 100, 300


def path(xy, closed=False, tol=1.0):
    q = np.c_[(xy[:, 0] - 180) * KX, (HIGH - xy[:, 1]) * KY]
    if len(q) > 2: q = np.array(LineString(q).simplify(tol).coords)
    q = np.rint(q).astype(int); d = np.diff(q, axis=0); d = d[(d != 0).any(1)]
    if not len(d): return ''
    s = f'm{q[0][0]} {q[0][1]}l' if closed else f'M{q[0][0]} {q[0][1]}l'
    return s + ' '.join(f'{a} {b}' for a, b in d).replace(' -', '-') + ('z' if closed else '')


def artwork(bands, lines, marks):
    n = len(EDGES) - 1; which = lambda d: min(n - 1, max(0, int(np.searchsorted(EDGES, d)) - 1))
    L = [[] for _ in range(n)]; S = [[] for _ in range(n)]
    for l in lines: L[which(np.median(l[:, 2]))].append(l)
    for p, d, s in marks: S[which(d)].append(p)
    W, H = 180 * KX, int(round((HIGH - LOW) * KY)); o = []; g = []
    for i in reversed(range(n)):
        v = np.where(np.isnan(bands[i]), LOW - .2, np.maximum(bands[i], LOW - .2))
        poly = np.r_[[[180, LOW - .3]], np.c_[AZ, v], [[360, LOW - .3]]]
        c = tone((EDGES[i] + EDGES[i + 1]) / 2e3); fill = css(c)
        if i > 2:   # haze: each range pales a little toward its foot, which sets off the one in front
            q = v[v > 0]; top, foot = np.percentile(q, 97), max(0, np.percentile(q, 97) - (.8 if i > 3 else 1.1))
            g.append(f'<linearGradient id="g{i}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="{(HIGH - top) * KY:.0f}" y2="{(HIGH - foot) * KY:.0f}"><stop stop-color="{fill}"/><stop offset="1" stop-color="{css(mix(c, mix(FAR, PAPER, .35), .16 if i == 3 else .34))}"/></linearGradient>')
            fill = f'url(#g{i})'
        o.append(f'<path fill="{fill}" d="{path(poly, True, .8).replace("m", "M", 1)}"/>')
    for i in reversed(range(n)):
        c = tone((EDGES[i] + EDGES[i + 1]) / 2e3); t = .62 if i < 8 else .5
        if S[i]: o.append(f'<path class="r" stroke="{css(mix(c, INK, t * (.9 if i == 3 else .8)))}" d="{"".join(path(p, tol=1.5) for p in S[i])}"/>')
        for big in (0, 1):
            some = [l for l in L[i] if (np.median(l[:, 3]) > .06 * np.median(l[:, 2])) == bool(big)]
            if some: o.append(f'<path class="{"b" if big else "a"}" stroke="{css(mix(c, INK, t * (1 if big else .6)))}" d="{"".join(path(l[:, :2]) for l in some)}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none"><style>path{{vector-effect:non-scaling-stroke;stroke-linejoin:round}}'
            f'.r,.a,.b{{fill:none}}.r{{stroke-width:.5;opacity:.75}}.a{{stroke-width:.6}}.b{{stroke-width:.95}}</style><defs>{"".join(g)}</defs>\n' + '\n'.join(o) + '\n</svg>\n')


def stand(v):
    if 'spot' in v: return tuple(v['spot'])
    lo, la = v['home_plate']
    if v['back']['metres']: lo, la, _ = GEOD.fwd(lo, la, v['back']['bearing'], v['back']['metres'])
    return lo, la


def judge(dem, gnis, v):
    """Skyline and a verdict on every summit."""
    lo, la = stand(v); ground = v.get('deck') or dem.ground(lo, la);   # `deck` is the height of a floor above the ground
    h = ground + EYE; o = (lo, la)
    a, d, e, miss = horizon(dem, lo, la, h, AZ, bands=tuple(EDGES)); assert miss.sum() == 0, 'terrain is missing inside the range'
    deg = np.degrees(a); w = np.nanargmax(deg, 0); ix = np.arange(len(AZ)); sky = deg[w, ix]
    return dict(o=o, h=h, ground=ground, deg=deg, sky=sky, far=d[w, ix], rising=int((d[-1] > RANGE - 100).sum()),
                summits=[(p, classify(dem, o, h, p, sky)) for p in load_summits(dem, gnis, lo, la)])


GROUPS = ((3,), (4, 5), (6, 7), (8, 9), (10, 11))     # five hidden horizons, from the foothills back


def pieces(ok, least):
    """Runs of True at least `least` bearings long, as slices."""
    e = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0])); return [slice(a, b) for a, b in zip(e[::2], e[1::2]) if b - a >= least]


def hidden(dem, o, h, deg):
    """The outlines of ranges that nearer ground covers, and for a view blocked close by, the ridges on them too."""
    d = np.where(np.isnan(deg), -9, deg); out = []; bank = d[:2].max(0); blocked = (bank > .8).any()
    for g in GROUPS:
        far, near = d[list(g)].max(0), (bank if blocked else d[:g[0]].max(0))
        ok = (far < near - .02) & (far > LOW)
        if blocked and g[0] > 3: ok &= far > d[3:g[0]].max(0)       # behind a bank, the ranges still cover each other
        out.append(''.join(path(np.c_[AZ[s], far[s]], tol=.8) for s in pieces(ok, 10)))
    near = bank; fine = ''
    if blocked:
        _, sil, n, *_ = walk(dem, *o, h, AZ, beyond=8000)
        for l in ridgelines(AZ, sil, n, .4):
            i = np.rint((l[:, 0] - 180) / .02).astype(int); ok = (l[:, 1] < near[i] - .02) & (l[:, 1] > LOW)
            if np.median(l[:, 2]) > 15000 and np.median(l[:, 3]) > .03 * np.median(l[:, 2]): fine += ''.join(path(l[s][:, :2]) for s in pieces(ok, 15))
    return dict(lines=out, fine=fine)


def build(dem, key, v, J, seen):
    """Write one viewpoint. `seen` holds every summit visible from any viewpoint, so that a peak can be followed between them."""
    o, h, ground, deg, sky = (J[k] for k in ('o', 'h', 'ground', 'deg', 'sky')); lo, la = o; rising = J['rising']
    peaks = []
    for p, s in J['summits']:
        zft, km = s['z'] / FT, s['distance'] / 1000
        if s['kind'] == 'hidden' and p['id'] not in seen and not (zft >= 13000 and km < 150 or km < 45): continue   # keep hidden ones people might look for
        sec, close = section(dem, o, s) if s['kind'] != 'unknown' else (None, None)
        q = dict(id=p['id'], n=p['name'], c=p['county'], k=s['kind'], ll=[p['lon'], p['lat']], z=round(s['z'], 1), b=round(s['bearing'], 3), d=round(s['distance']),
                 a=round(float(np.degrees(s['angle'])), 3), p=sec)
        if not p['ok']: q['vague'] = 1
        if PLACED.get(p['id'], (0, 0, None))[2]: q['note'] = PLACED[p['id']][2]
        if p['moved'] > 15: q['moved'] = p['moved']
        if s.get('first'): f = s['first']; q['f'] = [round(f['distance'], 1), round(f['z'], 1), round(float(np.degrees(f['angle'])), 3)]
        if close: q['near'] = close
        if J['front'] is not None and s['kind'] in ('skyline', 'visible'):     # behind a tree or a building?
            top, far, walls, trees = J['front'][1]; i = int((q['b'] - 180) * 50); over = lambda x: np.median(x[max(0, i - 3):i + 4]) > q['a']
            if over(top): q['t'] = int(far[i]); q['by'] = ('b' if over(walls) else '') + ('t' if over(trees) else '') or 't'
        peaks.append(q)
    # name a blocking ridge only when a published summit stands on it: within 500 m, and no more than 90 m higher
    for q in peaks:
        if q['k'] == 'hidden' and q['f'][0] > 2000:
            x, y, _ = GEOD.fwd(lo, la, q['b'], q['f'][0])
            c = [(GEOD.inv(x, y, *r['ll'])[2], r) for r in peaks if r['id'] != q['id'] and abs(r['d'] - q['f'][0]) < 600 and abs(r['b'] - q['b']) < 2]
            c = [(m, r) for m, r in c if m < 500 and -10 < r['z'] - q['f'][1] < 90]
            if c: q['f'].append(min(c, key=lambda t: t[0])[1]['n'])
    s, sil, n, rr, cc = walk(dem, lo, la, h, AZ); U, V, lit, sl = slopes(dem, AZ, s, rr, cc, h)
    lines = [l for l in ridgelines(AZ, sil, n) if np.median(l[:, 2]) > 3000 or np.median(l[:, 3]) > 400]
    marks = strokes(AZ, s, U, V, lit, sl) + strokes(AZ, s, U, V, lit, sl, spacing=.064, seed=11, reach=(14000, 30000), shade=.74, soft=.42, size=(.12, .3))
    svg = artwork(deg, lines, marks)
    q = np.rint(sky * 1000).astype(int); t = np.rint(J['far'] / 100).astype(int)
    json.dump(dict(view=key, field=v.get('field'), title=v['title'], short=v['short'], stand=v['stand'], note=v.get('note'), **{k: v[k] for k in ('trim', 'see') if k in v}, lon=round(lo, 6), lat=round(la, 6), ground=round(ground, 2), eye=EYE,
                   edges=[0, 28, 52, 180], still_rising=rising, hidden=hidden(dem, o, h, deg), front=None if J['front'] is None else J['front'][0], trees=None if J['front'] is None else J['front'][2], sky=dict(start=180, step=.02, angle=[int(q[0]), *map(int, np.diff(q))], hm=[int(t[0]), *map(int, np.diff(t))]), peaks=peaks),
              open(f'{OUT}/{key}.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    open(f'{OUT}/{key}.svg', 'w').write(svg)
    from collections import Counter
    print(key, 'ground ft', round(ground / FT, 1), 'svg KB', len(svg) // 1024, 'peaks', len(peaks), Counter(p['k'] for p in peaks), 'rising', rising, flush=True)


if __name__ == '__main__':
    dem = Dem.load(sys.argv[1]); V = json.load(open(f'{HERE}/viewpoints.json')); os.makedirs(OUT, exist_ok=True)
    K = sys.argv[3:] or list(V); J = {k: judge(dem, sys.argv[2], V[k]) for k in K}
    seen = {p['id'] for j in J.values() for p, s in j['summits'] if s['kind'] in ('skyline', 'visible', 'uncertain')}
    F = np.load(f'{sys.argv[1]}/front.npz') if any(V[k].get('front') for k in K) else {}
    for k in K: J[k]['front'] = (open(f'{sys.argv[1]}/{k}-front.svg').read(), F[k], open(f'{sys.argv[1]}/{k}-trees.txt').read()) if V[k].get('front') else None
    for k in K: build(dem, k, V[k], J[k], seen)
