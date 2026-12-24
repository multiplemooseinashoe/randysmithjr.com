"""Landmarks drawn one by one, from measurements. Positions, plans and heights come from the April 2021 laser survey (half-metre surface and point cloud).
Shapes that the survey can't show from above, such as belfry openings and window patterns, are drawn from how each building is known to look, and kept quiet.
Every point goes through the same projection as the rest of the city, so nothing is moved or enlarged.
Classes: e faces with an outline, g faces without, x lines, z and n finer lines and windows for the screen only, o coarser windows for paper only."""
import numpy as np, rasterio, shapely
from rasterio.windows import from_bounds
from scipy.ndimage import map_coordinates
from draw import *
SUN = np.array([np.sin(np.radians(200)) * .8, np.cos(np.radians(200)) * .8, .6]); XY = np.array([CX, CY])
dep = lambda d: int(np.searchsorted(np.array([0, 500, 750, 1050, 1500, 2100, 3300, 5200, 8000, 15001]), d, side='right')) - 1


class Survey:
    """The half-metre surface around one building."""
    def __init__(s, E, N, r):
        q = ('N' if N >= 665000 else 'S') + ('E' if E >= 255000 else 'W'); ds = rasterio.open(f'tif/NS56{q}_50CM_DSM_PHASE5.tif')
        s.w, s.n = E - r, N + r; s.z = ds.read(1, window=from_bounds(E - r, N - r, E + r, N + r, ds.transform), boundless=True, fill_value=0)
    def __call__(s, e, n): return map_coordinates(s.z, [(s.n - np.asarray(n, float)) / .5 - .5, (np.asarray(e, float) - s.w) / .5 - .5], order=1, mode='nearest')


class Model:
    def __init__(s, E, N): s.c = np.array([E, N], float); s.ref = conv(E, N)[0][0]; s.D = float(np.hypot(*(s.c - XY))); s.i = dep(s.D); s.P = []
    def at(s, p):
        p = np.atleast_2d(np.asarray(p, float)); b, d = conv(p[:, 0], p[:, 1]); return np.c_[around(b, s.ref), tilt(p[:, 2], d)]
    def far(s, p): p = np.atleast_2d(np.asarray(p, float)); return np.hypot(*(p[:, :2] - XY).mean(0))
    def face(s, p, tone, kind='e'): s.P.append((f'{kind}{s.i} {tone}', s.at(p)))
    def line(s, p, kind='x'): s.P.append((f'{kind}{s.i}', s.at(p)))
    def faces(s, F):
        """convex solids: the far faces first, so the near ones cover them"""
        for p, t in sorted(F, key=lambda f: -s.far(f[0])): s.face(p, t)
    def done(s, items, lift=0): items.append((s.D - lift, [x for x in s.P if x[1][:, 1].max() > LOW]))
    def tone(s, n):
        n = np.asarray(n, float); v = n @ SUN / (np.linalg.norm(n) + 1e-9); return 'p' if v > .42 else 'q' if v > -.02 else 'r' if v > -.38 else 's'
    # walls and windows
    def sees(s, A, B): m = (np.add(A, B)) / 2; e = np.subtract(B, A); return (np.array([e[1], -e[0]]) @ (m[:2] - XY)) < 0          # A to B runs anticlockwise from above
    def windows(s, A, B, z0, z1, cols, rows, w=.5, h=.55, tone='', arch=False):
        A, B = np.asarray(A, float), np.asarray(B, float)
        if not s.sees(A, B): return
        q = s.at([[*A, z0], [*B, z0], [*B, z1], [*A, z1]]); wide = abs(q[1, 0] - q[0, 0]); tall = abs(q[3, 1] - q[0, 1])
        for kind, pitch in (('n', .026), ('o', .105)):
            c, r = min(cols, int(wide / pitch)), min(rows, max(1, int(tall / (pitch * (1.15 if rows > 1 else .4))))) if tall > pitch * .5 else 0
            if c < 1 or r < 1: continue
            for i in range(c):
                for j in range(r):
                    a, b = (i + .5 - w / 2) / c, (i + .5 + w / 2) / c; lo, hi = z0 + (z1 - z0) * (j + .5 - h / 2) / r, z0 + (z1 - z0) * (j + .5 + h / 2) / r; P = lambda t: A + (B - A) * t
                    p = [[*P(a), lo], [*P(b), lo], [*P(b), hi], [*P(a), hi]]
                    if arch: p = p[:3] + [[*P(b - (b - a) * .15), hi + (hi - lo) * .13], [*P((a + b) / 2), hi + (hi - lo) * .2], [*P(a + (b - a) * .15), hi + (hi - lo) * .13]] + p[3:]
                    s.face(p, tone, kind)
    def prism(s, q, z0, z1, top='m', tones=None, line=True):
        """q: corners from above, anticlockwise"""
        q = np.asarray(q, float); q = np.asarray(shapely.geometry.polygon.orient(shapely.Polygon(q), 1).exterior.coords)[:-1]; n = len(q); F = []
        for a in range(n):
            A, B = q[a], q[(a + 1) % n]
            if s.sees(A, B): e = B - A; F.append((s.far([[*A, 0], [*B, 0]]), [[*A, z0], [*B, z0], [*B, z1], [*A, z1]], tones or s.tone([e[1], -e[0], 0])))
        for _, p, t in sorted(F, key=lambda f: -f[0]): s.face(p, t, 'e' if line else 'g')
        if z1 < EYE and top: s.face(np.c_[q, np.full(n, z1)], top)
        return q
    def roof(s, q, z0, z1, hip=0.):
        """a pitched roof on four corners, ridge along q0-q1. hip is how far the ridge stops short of each end, as a share of its length"""
        q = np.asarray(q, float); a, b = (q[0] + q[3]) / 2, (q[1] + q[2]) / 2; r0, r1 = a + (b - a) * hip, b - (b - a) * hip; T = lambda p, z: [*p, z]; F = []
        for f in ([T(q[0], z0), T(q[1], z0), T(r1, z1), T(r0, z1)], [T(q[2], z0), T(q[3], z0), T(r0, z1), T(r1, z1)], [T(q[1], z0), T(q[2], z0), T(r1, z1)], [T(q[3], z0), T(q[0], z0), T(r0, z1)]):
            f = np.array(f); n = np.cross(f[1] - f[0], f[2] - f[0]); n = n if n[2] >= 0 else -n; F.append((f, {'p': 'j', 'q': 'j', 'r': 'k', 's': 'l'}[s.tone(n)]))
        s.faces(F)
    def mesh(s, G, tones, folds=(), kind='g', cut=None):
        """A curved surface as a grid of points: nearest parts first, each cutting away what is behind it, then one clean shape for each tone."""
        G = np.asarray(G, float); n, m = G.shape[:2]; Q = s.at(G.reshape(-1, 3)).reshape(n, m, 2); d = np.hypot(G[..., 0] - CX, G[..., 1] - CY); L = []
        for a in range(n - 1):
            for b in range(m - 1): ix = [(a, b), (a + 1, b), (a + 1, b + 1), (a, b + 1)]; L.append((np.mean([d[i] for i in ix]), shapely.Polygon([Q[i] for i in ix]).buffer(0), tones(a, b)))
        L.sort(key=lambda l: l[0]); seen = shapely.Polygon(); by = {}
        for _, p, t in L:
            v = p.difference(seen)
            if not v.is_empty: by.setdefault(t, []).append(v.buffer(.0006))
            seen = seen.union(p.buffer(.0003))
        for t, v in by.items():
            u = shapely.unary_union(v).buffer(-.0004)
            for g in getattr(u, 'geoms', [u]):
                if g.geom_type == 'Polygon' and g.area > 2e-5: s.P.append((f'{kind}{s.i} {t}', np.array(g.exterior.coords)[:-1]))
        o = seen.buffer(.0005)
        for g in getattr(o, 'geoms', [o]):
            if g.area > 1e-4: s.P.append((f'x{s.i}', np.array(g.exterior.simplify(.002).coords)))
        return Q, d


def square(c, u, a, b):
    c, u = np.asarray(c, float), np.asarray(u, float); v = np.array([-u[1], u[0]]); return np.array([c - a * u - b * v, c + a * u - b * v, c + a * u + b * v, c - a * u + b * v])
unit = lambda deg: np.array([np.sin(np.radians(deg)), np.cos(np.radians(deg))])
ring = lambda c, r, n, t=0: np.array([[c[0] + r * np.cos(a), c[1] + r * np.sin(a)] for a in np.arange(n) * 2 * np.pi / n + t])


def cone(m, c, r, z0, z1, n=8, t=.39, r1=0., lines=True):
    """a spire, or a stage of a dome: n sides narrowing from r to r1"""
    a, b = ring(c, r, n, t), ring(c, max(r1, .02), n, t); F = []
    for k in range(n):
        j = (k + 1) % n
        if m.sees(a[k], a[j]): e = a[j] - a[k]; F.append((m.far([[*a[k], 0], [*a[j], 0]]), [[*a[k], z0], [*a[j], z0], [*b[j], z1], [*b[k], z1]], m.tone([e[1], -e[0], np.hypot(*e) * (r - r1) / (z1 - z0)])))
    for _, p, w in sorted(F, key=lambda f: -f[0]): m.face(p, w, 'e' if lines else 'g')


def curved(m, c, R, n=12, lines=False):
    """a dome or cupola from rows of radius and height"""
    for (r0, z0), (r1, z1) in zip(R, R[1:]): cone(m, c, r0, z0, z1, n, .13, r1, lines)


def steeple(m, c, u, w, z0, z1, z2, belfry=6., pins=True, arches=2):
    """a square tower with a belfry, corner pinnacles and an eight-sided spire. w: half width"""
    q = m.prism(square(c, u, w, w), z0, z1, 'm')
    for k in range(4):
        A, B = q[k], q[(k + 1) % 4]; m.windows(A + (B - A) * .12, B + (A - B) * .12, z1 - belfry, z1 - .8, arches, 1, .46, .8, arch=True); m.windows(A + (B - A) * .3, B + (A - B) * .3, z0 + (z1 - z0) * .3, z0 + (z1 - z0) * .5, 1, 1, .4, .8, arch=True)
        if m.sees(A, B):
            for z in (z1 - belfry - .8, z0 + (z1 - z0) * .56): m.line([[*A, z], [*B, z]])
    P = sorted(square(c, u, w * .86, w * .86), key=lambda p: -m.far([[*p, 0]]))
    for k, p in enumerate(P):
        if k == 2: cone(m, c, w * .95, z1, z2, 8)
        if pins: cone(m, p, w * .2, z1 - .3, z1 + (z2 - z1) * .2, 4, .78)
    b = z1 + (z2 - z1) * .2; f = m.c - XY; f = -f / np.hypot(*f); o = np.array([-f[1], f[0]]); k = np.asarray(c) + f * w * .78; m.face([[*(k - o * w * .16), b], [*(k + o * w * .16), b], [*(k + o * w * .16), b + w * .75], [*k, b + w * 1.15], [*(k - o * w * .16), b + w * .75]], '', 'n')          # one small light in the spire


def turret(m, c, u, w, z0, z1, z2):
    """Kelvingrove: a square stage with a tall opening on each side, then a stone lantern, a cupola and a finial"""
    h = z2 - z1; q = m.prism(square(c, u, w, w), z0, z1, 'm')
    for k in range(4): A, B = q[k], q[(k + 1) % 4]; m.windows(A + (B - A) * .1, B + (A - B) * .1, z1 - min(6.5, (z1 - z0) * .55), z1 - .7, 2 if w > 2.6 else 1, 1, .45, .8, arch=True)
    m.prism(square(c, u, w * 1.14, w * 1.14), z1 - .1, z1 + .7, 'm'); cone(m, c, w * .82, z1 + .7, z1 + h * .4, 8, .39, w * .74); curved(m, c, [(w * .9, z1 + h * .4), (w * .72, z1 + h * .52), (w * .42, z1 + h * .63), (w * .28, z1 + h * .74)], 8, True); cone(m, c, w * .16, z1 + h * .74, z2, 4)


def armadillo(items):
    p0, u, L = np.array([256848.2, 665333.6]), unit(114.5), 128.6; v = np.array([-u[1], u[0]]); S = Survey(256907, 665306, 95); m = Model(*(p0 + u * L / 2))
    # where one shell stops and the next begins, in metres along the ridge: the steps in the laser survey
    cuts = [2, 21.2, 36.4, 64.2, 84.2, 99.4, 114.4, 128.4]; X = np.linspace(-1, 1, 25); shells = []
    for a, b in zip(cuts, cuts[1:]):
        rows = []
        for t in np.linspace(a + .9, b - .9, 7):
            q = np.arange(-40, 40.1, .5); z = S(*(p0 + u * t + v * q[:, None]).T); mid = 80 // 1; k = len(q) // 2; l = k; r = k
            while l > 0 and z[l - 1] > 11.5: l -= 1
            while r < len(q) - 1 and z[r + 1] > 11.5: r += 1
            w = max(abs(q[l]), abs(q[r]), .6) if min(abs(q[l]), abs(q[r])) > .5 else .6; w = min(w, 33); top = float(z[k - 3:k + 4].max()); rows.append((t, w, top))
        rows = np.array(rows); fit = lambda j: np.polyval(np.polyfit(rows[:, 0], rows[:, j], 2), np.linspace(a, b, 7)); W, H = fit(1), fit(2); shells.append((a, b, np.maximum(W, .4), H))
    def arch(t, w, h):          # a pointed arch, foot to foot
        y = X * w; z = 6 + (h - 6) * (1 - np.abs(X) ** 1.75) ** .62; return np.c_[p0 + u * t + v * y[:, None], z]
    big = 2          # the tallest shell laps over its neighbours on both sides
    order = sorted(range(len(shells)), key=lambda k: -m.far([[*(p0 + u * (shells[k][0] + shells[k][1]) / 2), 0]]))
    for k in order:
        a, b, W, H = shells[k]; G = np.array([arch(t, w, h) for t, w, h in zip(np.linspace(a, b, 7), W, H)])
        after = lambda i: (i == 6 - 1 if k < big else i == 0 if k > big else False)          # the strip in the shadow of the next shell's lip
        m.mesh(G, lambda i, j: 's' if after(i) and X[j] > -.2 else 'm' if X[j] < .16 else 'p' if X[j] < .42 else 'q' if X[j] < .74 else 'r')
        near = X; side = X > 0          # the side toward the tower
        for f in (.28, .52, .74): j = int(np.argmin(abs(X - f))); m.line(G[:, j], 'z')
        lip = G[0] if k <= big else G[-1]
        m.line(lip[X > -.1])          # the lip that laps over the next shell, with its shadow
        m.line(np.c_[lip[X > .02][:, :2] + (u if k <= big else -u) * 1.6, lip[X > .02][:, 2] - .3], 'z')
    m.done(items)


def hydro(items):
    c = np.array([257070., 665361.]); S = Survey(*c, 85); m = Model(*c); R = 61.; th = np.arange(0, 360, 5.); D = unit(th).T
    rim = S(*(c + D * (R - 1.5)).T); F = np.polyfit; A = np.c_[np.ones(len(th)), D]; k = np.linalg.lstsq(A, rim, rcond=None)[0]; rz = lambda t: k[0] + unit(t) @ k[1:]
    top = float(S(*c[:, None])[0]); th = np.arange(0, 361, 5.)
    foot = R + 1; walls = []
    for a, b in zip(th, th[1:]):
        A_, B_ = c + unit(b) * R, c + unit(a) * R          # anticlockwise
        if m.sees(A_, B_): n = unit((a + b) / 2); walls.append((m.far([[*A_, 0], [*B_, 0]]), a, b, n))
    for _, a, b, n in sorted(walls, key=lambda w: -w[0]):
        lo = 7.; m.face([[*(c + unit(a) * (R - 5)), lo], [*(c + unit(b) * (R - 5)), lo], [*(c + unit(b) * R), rz(b)], [*(c + unit(a) * R), rz(a)]], m.tone([*n, -.1]), 'g')
    vis = sorted(((w[1] + 180) % 360, w[1]) for w in walls); a0, a1 = min(v[1] if v[1] > 180 else v[1] + 360 for v in vis), max(v[1] if v[1] > 180 else v[1] + 360 for v in vis) + 5; arc = np.arange(a0, a1 + .1, 2.5)
    lev = lambda f: [[*(c + unit(t) * (R - 5 + 5 * f)), 7 + (rz(t) - 7) * f] for t in arc]
    for f in (0, .34, .67): m.line(lev(f))
    for f in (.17, .5, .84): m.line(lev(f), 'z')
    for j, t in enumerate(np.arange(a0, a1 + .1, 5)):          # the cushions between ribs, crossed on the slant
        p = [[*(c + unit(t) * (R - 5)), 7], [*(c + unit(t) * R), rz(t)]]; m.line(p, 'x' if j % 2 == 0 else 'z')
    # the roof: a shallow dome standing on a rim that dips toward the river
    rr = np.array([1, .86, .7, .52, .34, .17, .0]); T = np.arange(0, 361, 10.); G = []
    for r in rr:
        P = c + unit(T).T * R * r * .985; z = np.array([rz(t) for t in T]) if r == 1 else np.maximum(S(*P.T), 0); 
        if r < 1: Z = np.fft.rfft(z[:-1]); Z[3:] = 0; z = np.fft.irfft(Z, len(z) - 1); z = np.r_[z, z[0]]
        G.append(np.c_[P, z])
    G = np.array(G); m.mesh(G, lambda i, j: 'p' if i > 2 else 'm' if i > 0 else 'c')
    for i, r in enumerate(rr[1:-1], 1): m.line(G[i], 'x' if i in (1, 3) else 'z')
    for j in range(0, 36, 2):
        q = G[:5, j]; m.line(q, 'x' if j % 4 == 0 else 'z')
    m.line([[*(c + unit(t) * R), rz(t) + .9] for t in np.arange(0, 361, 5)]); m.done(items)


def glasgow_tower(items):
    """Shaft, cabin and mast. The mast top is a laser return at 131.8 m, 127 m above the ground, which is the Science Centre's own figure."""
    c = np.array([256384.5, 665279.]); m = Model(*c); f = (c - XY) / np.hypot(*(c - XY)); r = np.array([f[1], -f[0]]) ; P = lambda x, z, y=0: [*(c + r * x + f * y), z]          # x to the right as seen from the spire
    x0 = -6.6
    m.prism(ring(c, 14, 20), 4.5, 7.5, 'm'); S = lambda a, b, z0, z1, a1, b1, t, k='e': m.face([P(a, z0), P(b, z0), P(b1, z1), P(a1, z1)], t, k)
    S(-1.9, 3.9, 7.5, 100, -1.6, 3.4, 'p'); S(-3.9, -1.9, 7.5, 100, -3.2, -1.6, 'r')          # the lift shaft, and the stair behind it in shade
    for z in np.arange(16, 99, 9.4): m.line([P(-3.8 + .6 * z / 100, z), P(3.9 - .5 * z / 100, z)])
    for z in np.arange(11, 99, 2.35): m.line([P(-3.8 + .6 * z / 100, z), P(-1.9, z + 1.6)], 'z')
    m.face([P(-1.6, 96), P(2.6, 96), P(5.4, 99.5), P(6.7, 102.6), P(6.6, 106), P(5, 108.4), P(1.5, 110.2), P(-2.6, 110.4), P(-4.2, 108), P(-4.6, 103), P(-3.6, 99.4)], 'p')          # the cabin
    m.face([P(-4.55, 102.4), P(6.65, 102.4), P(6.7, 105.4), P(-4.35, 105.6)], 'd', 'g'); m.line([P(-4.55, 102.4), P(6.65, 102.4)]); m.line([P(-4.35, 105.6), P(6.65, 105.4)])
    m.face([P(x0 + .3, 96), P(x0 + 1.9, 96), P(x0 + 1.5, 118), P(x0 + 1.0, 131.8), P(x0 + .7, 131.8), P(x0 + .5, 118)], 'q'); m.line([P(x0 + 1.5, 97), P(-3, 94)])
    for z in (112, 118, 124): m.line([P(x0 + .1, z), P(x0 + 1.8, z)], 'z')
    m.done(items)


def finnieston(items):
    """The side view is the laser's: jib from 50 to 58 m, machinery house at 62 m, legs 14 m apart. Metres along the jib from the middle of the tower."""
    u, v = np.array([.9127, -.4085]), np.array([.4085, .9127]); c = np.array([257106., 665145.]); m = Model(*c); P = lambda a, z, t: [*(c + u * a + v * t), z]
    def bar(a, z0, b, z1, t, w=1.0, tone='q'):
        d = np.array([b - a, z1 - z0], float); n = np.array([-d[1], d[0]]) / np.hypot(*d) * w / 2; m.face([P(a + n[0], z0 + n[1], t), P(b + n[0], z1 + n[1], t), P(b - n[0], z1 - n[1], t), P(a - n[0], z0 - n[1], t)], tone)
    for t, k in ((-6.5, 's'), (7.5, 'p')):
        for z in (6, 18.5, 31): bar(-10, z, 2.8, z + 12.5, t, .8, k); bar(-10, z + 12.5, 2.8, z, t, .8, k); bar(-10.8, z + 12.5, 3.6, z + 12.5, t, 1., k)
        for a in (-10, 2.8): bar(a, 6, a, 44, t, 1.9, k)
        m.face([P(-13, 43.5, t), P(-13, 46.5, t), P(5.6, 46.5, t), P(5.6, 43.5, t)], k)
    for t, k in ((-3.5, 's'), (3.5, 'p')):
        top = lambda a: 57.6 if a < 6 else 57.6 - (a - 6) * .035; low = lambda a: 47.6 if a < 5 else 47.6 + (a - 5) * .128
        N = [-17, -9.5, -2, 6, 12, 18, 24, 30, 36, 41.5, 46.5]
        for i, (a, b) in enumerate(zip(N, N[1:])):
            bar(a, low(a), b, top(b), t, .75, k) if i % 2 else bar(a, top(a), b, low(b), t, .75, k)
            bar(b, low(b), b, top(b), t, .6, k)
        for a, b in ((-17, 6), (6, 46.8)): bar(a, top(a), b, top(b), t, 1.25, k)
        for a, b in ((-17, 5), (5, 46.8)): bar(a, low(a), b, low(b), t, 1.25, k)
        bar(46.5, low(46.5), 46.5, top(46.5), t, 1.2, k)
    q = [c + u * a + v * t for a, t in ((-32, -5), (-15.5, -5), (-15.5, 5), (-32, 5))]; m.prism(q, 50, 60, None); m.roof([np.asarray(q[0]), np.asarray(q[1]), np.asarray(q[2]), np.asarray(q[3])], 60, 62.4)          # machinery house and counterweight
    m.windows(q[2], q[3], 53, 58, 5, 1, .5, .6); m.done(items)


def block(m, q, z0, z1, floors, bay=4., top='m', wide=.62, tall=.5, base=0):
    """a plain building with rows of windows"""
    q = m.prism(q, z0, z1, top)
    for k in range(len(q)):
        A, B = q[k], q[(k + 1) % len(q)]; L = np.hypot(*(B - A))
        if L > 5: m.windows(A + (B - A) * 1.2 / L, B + (A - B) * 1.2 / L, z0 + base, z1 - 1, max(1, int(L / bay)), floors, wide, tall)
    return q


def library(items):
    """Twelve floors between plain service towers. Heights: roof 87 m, service towers 80 to 92 m, the tall one 102 m."""
    c = np.array([256878., 666826.]); u = unit(98.); v = np.array([-u[1], u[0]]); m = Model(*c); Q = lambda a, b, x, y: square(c + u * a + v * b, u, x, y)
    parts = [(0, 21, 5, 3.4, 78), (24, 5, 12, 5.5, 82), (-26.5, 11, 2.6, 4.5, 80)]
    for a, b, x, y, z in parts: m.prism(Q(a, b, x, y), 44, z)
    block(m, Q(-1, 0, 21, 19), 44, 83, 11, 2.6, None, .72, .52, 3); m.prism(Q(-1, 0, 21.6, 19.6), 83, 85, None); m.roof(Q(-1, 0, 21, 19), 85, 87.4, .0)
    for a, b, x, y, z in ((-25, -4, 3, 5, 86), (-12, -21, 3, 3, 90), (3, -21.4, 3.6, 3, 89), (20.5, -11, 4.3, 5, 97.5)):
        q = m.prism(Q(a, b, x, y), 44, z)
        for k in range(4):
            A, B = q[k], q[(k + 1) % 4]
            if m.sees(A, B):
                for f in (.33, .67): m.line([[*(A + (B - A) * f), 46], [*(A + (B - A) * f), z - 1]], 'z')
    m.prism(Q(20.5, -11, 5.2, 5.8), 97.5, 99, 'm'); m.prism(Q(20.5, -11, 3.4, 3.6), 99, 102, 'm'); m.done(items)


def boyd_orr(items):
    """Bands of dark glass between pale floors, with a plant room on top."""
    g = B_['g'][ID_['boyd-orr']].simplify(1.2); m = Model(*g.representative_point().coords[0]); q = np.array(g.exterior.coords)[:-1]; q = block(m, q, 44, 74, 9, 60, 'm', .98, .46, 2)
    r = g.centroid.coords[0]; m.prism(square(r, unit(62), 13, 6), 74, 80.5, 'm'); m.done(items)


def riverside(items):
    """Zaha Hadid's folded roof, run from one end of the building to the other. Every fold is where the laser found it."""
    c = np.array([255735., 665965.]); S = Survey(*c, 110); m = Model(255745, 665975)
    W = np.array([(33, 59.5), (22, 48.5), (10, 37), (-2, 25.5), (-11, 16.5), (-12.5, 12), (-6, 8.5), (3, 5), (11, 1.5), (14.5, -4), (12, -10.5), (2, -13.5), (-14, -17), (-34, -21.3), (-54, -26)], float)
    E = np.array([(63.5, 28.5), (59, 24.5), (56.5, 21), (57, 17.5), (62, 14), (70, 9), (79, 3.5), (88, -2), (95, -8), (96, -18), (92, -30), (72, -29.5), (56, -31), (36, -38), (1, -55.5)], float)
    smooth = lambda P: np.c_[[np.interp(np.linspace(0, 1, 34), np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))] / np.hypot(*np.diff(P, axis=0).T).sum(), P[:, k]) for k in (0, 1)]].T
    w, e = smooth(W), smooth(E); s = np.linspace(0.012, .988, 90); z = np.array([S(*(c + a + (b - a) * s[:, None]).T) for a, b in zip(w, e)]); z = np.clip(z, 14, 33)
    from scipy.ndimage import gaussian_filter; z = gaussian_filter(z, (1.0, .8)); G = np.array([np.c_[c + a + (b - a) * s[:, None], q] for a, b, q in zip(w, e, z)])
    # walls first, then the roof
    for side in (G[:, 0], G[:, -1]):
        for a, b in zip(side, side[1:]):
            A, B = (a, b) if side is G[:, 0] or 1 else (b, a); n = (b - a)[:2]
            m.P.append((f'g{m.i} r', m.at([[a[0], a[1], 6.5], [b[0], b[1], 6.5], b, a])))
    # the creases: high and low lines across the roof, followed from the north gable to the river
    def turns(q):
        o = []
        for j in range(3, 87):
            w = q[max(0, j - 3):j + 4]
            if q[j] in (w.max(), w.min()) and abs(2 * q[j] - q[j - 3] - q[j + 3]) > .35 and (not o or j - o[-1][0] > 3): o.append((j, q[j] == w.max()))
        return o
    Z = gaussian_filter(z, (1.2, .6)); lines = [[(1, j, up)] for j, up in turns(Z[1])]
    for i in range(2, 34):
        T_ = turns(Z[i]); 
        for l in lines:
            k = [t for t in T_ if t[1] == l[0][2] and abs(t[0] - l[-1][1]) <= 4]; l.append((i, min(k, key=lambda t: abs(t[0] - l[-1][1]))[0] if k else l[-1][1], l[0][2]))
    J = np.array([[p[1] for p in l] for l in lines]).T.astype(float); J = gaussian_filter(J, (2.6, 0)); J = np.maximum.accumulate(J, 1); J = np.r_[J[:1], J]; edge = np.c_[np.zeros(34), J, np.full(34, 89)]
    at_ = lambda i, j: G[i, int(j)] * (1 - j % 1) + G[i, min(89, int(j) + 1)] * (j % 1)
    F = np.array([[at_(i, j) for j in edge[i]] for i in range(34)]); up = [l[0][2] for l in lines]
    rises = [not up[0]] + [False if q else True for q in up]          # each strip between two creases climbs to the east or falls: light and shade by turns
    rises[0] = up[0]
    tn = lambda i, j: 'r' if rises[j] else 'c'
    m.mesh(F, tn)
    print('riverside creases', len(lines))
    end = np.array([at_(0, f * 89) for f in np.linspace(0, 1, 90)]); q = F[0]; end[:, 2] = np.interp(np.linspace(0, 89, 90), edge[0], q[:, 2]); m.face(np.r_[[[*q[0, :2], 6.5]], q, [[*q[-1, :2], 6.5]]], 's')          # the glazed gable
    for f in np.linspace(.06, .94, 13): j = int(f * 89); m.line([[*end[j, :2], 6.5], end[j] - [0, 0, 1.2]], 'z')
    for f in np.linspace(.12, .88, 6): j = int(f * 89); m.line([[*end[j, :2], 6.5], end[j] - [0, 0, 1.2]], 'x')
    m.done(items)


def kelvingrove(items):
    c = np.array([256745 + 19.5, 666280 + 29.5]); a = np.array([.88, .474]); b = np.array([-.474, .88]); m = Model(*c); S = Survey(*c, 95); Q = lambda x, y, p, q: square(c + a * x + b * y, a, p, q); g = 18.
    def wing(s):
        q = Q(0, s * 40, 24, 27); m.prism(q, g, 34, 'm')
        for k in range(4):
            A, B = m_q(q)[k], m_q(q)[(k + 1) % 4]; m.windows(A, B, g + 1, g + 7, int(np.hypot(*(B - A)) / 4.4), 1, .42, .7); m.windows(A, B, g + 8, 32.5, int(np.hypot(*(B - A)) / 4.4), 1, .5, .72, arch=True)
            if m.sees(A, B): m.line([[*A, g + 7.6], [*B, g + 7.6]]); m.line([[*A, 32.9], [*B, 32.9]])
        for x in sorted((-15.5, 0, 15.5), key=lambda x: -m.far([[*(c + a * x + b * s * 34), 0]])):
            r = Q(x, s * 33, 6.2, 18); r = np.array([r[1], r[2], r[3], r[0]]); m.roof(r, 34, 40.5 if x == 0 else 38.5)
            for f in np.linspace(.08, .92, 12): p0, p1 = r[0] + (r[1] - r[0]) * f, r[3] + (r[2] - r[3]) * f; k = (p0 + p1) / 2; m.line([[*p0, 34], [*k, 40.5 if x == 0 else 38.5]], 'z'); m.line([[*p1, 34], [*k, 40.5 if x == 0 else 38.5]], 'z')
        r = Q(0, s * 59.5, 19, 6); m.roof(r, 34, 40, .08)
    m_q = lambda q: np.asarray(shapely.geometry.polygon.orient(shapely.Polygon(q), 1).exterior.coords)[:-1]
    # turrets where the laser found a peak: place, half width, foot, shoulder, top
    from scipy.ndimage import maximum_filter; z = S.z; mx = (maximum_filter(z, 13) == z) & (z > 43.5); y, x = np.nonzero(mx); P = []
    for i, j in zip(y, x):
        p = np.array([S.w + (j + .5) * .5, S.n - (i + .5) * .5]); d = p - c; al, be = d @ a, d @ b
        if abs(al) > 43 or abs(be) > 70 or (abs(al) < 17 and abs(be) < 9.5): continue
        if any(np.hypot(*(p - q[0])) < 5 for q in P): continue
        P.append((p, float(z[i, j]), al, be))
    print('kelvingrove turrets', [(round(t[1], 1), round(t[2]), round(t[3])) for t in P]); T = []
    for p, top, al, be in P: T.append((p, 3.5 if top > 60 else 2.5, 30, 55.5 if top > 60 else top - 9.5, top))
    parts = [(m.far([[*(c + b * s * 40), 0]]) - (30 if s > 0 and False else 0), 'w', s) for s in (-1, 1)]
    back = [t for t in T]; wings = sorted((-1, 1), key=lambda s: -m.far([[*(c + b * s * 40), 0]]))
    def tur(sel):
        for t in sorted([t for t in back if sel(t)], key=lambda t: -m.far([[*t[0], 0]])): turret(m, t[0], a, *t[1:])
    al = lambda t: (t[0] - c) @ a; be = lambda t: (t[0] - c) @ b; mid = lambda t: abs(be(t)) < 17
    s = wings[0]; tur(lambda t: not mid(t) and be(t) * s > 0 and al(t) < 0); wing(s); tur(lambda t: not mid(t) and be(t) * s > 0 and al(t) >= 0)
    m.prism(Q(-30, 0, 11, 15), g, 35, 'm'); tur(lambda t: mid(t) and al(t) < -10)
    q = Q(0, 0, 22, 11.5); m.prism(q, 34, 45.5, None)
    for k in range(4): A, B = m_q(q)[k], m_q(q)[(k + 1) % 4]; m.windows(A, B, 36.5, 44.5, int(np.hypot(*(B - A)) / 4.4), 1, .5, .75, arch=True)
    m.roof(q, 45.5, 55, .2)
    s = wings[1]; tur(lambda t: not mid(t) and be(t) * s > 0 and al(t) < 0); wing(s); tur(lambda t: not mid(t) and be(t) * s > 0 and al(t) >= 0)
    tur(lambda t: mid(t) and -10 <= al(t) < 26 and top_(t))
    q = Q(28, 0, 7, 16); m.prism(q, g, 34, 'm')          # the entrance front between the towers
    for k in range(4): A, B = m_q(q)[k], m_q(q)[(k + 1) % 4]; m.windows(A, B, g + 1, g + 9, max(1, int(np.hypot(*(B - A)) / 5.5)), 1, .6, .85, arch=True); m.windows(A, B, g + 10.5, 32.5, max(1, int(np.hypot(*(B - A)) / 5.5)), 1, .5, .75, arch=True)
    tur(lambda t: mid(t) and al(t) >= 26); m.done(items)
top_ = lambda t: True


def trinity(items):
    """The tall tower and its two lower companions: plain shafts, tall belfry arches, low pyramid roofs."""
    m = Model(257655, 666222); u = unit(96.); g = B_['g'][ID_['trinity-college']].simplify(1); q = np.array(g.exterior.coords)[:-1]; q = block(m, q, 41, 57, 2, 4.5, 'h', .4, .7)
    def tower(c, w, z0, z1, z2, rows):
        q = m.prism(square(c, u, w, w), z0, z1, 'm')
        for k in range(4):
            A, B = q[k], q[(k + 1) % 4]; m.windows(A + (B - A) * .1, B + (A - B) * .1, z1 - (z1 - z0) * .27, z1 - .8, 3, 1, .52, .82, arch=True)
            for f in rows: m.windows(A + (B - A) * .24, B + (A - B) * .24, z0 + (z1 - z0) * f, z0 + (z1 - z0) * (f + .12), 2, 1, .3, .8, arch=True)
            if m.sees(A, B):
                for f in (.7, .36): m.line([[*A, z0 + (z1 - z0) * f], [*B, z0 + (z1 - z0) * f]])
        m.prism(square(c, u, w * 1.18, w * 1.18), z1, z1 + 1, 'm'); cone(m, c, w * 1.45, z1 + 1, z2, 4, np.arctan2(*u[::-1]) + np.pi / 4)
    S = Survey(257680, 666225, 45); T = []
    for E, N in ((257672, 666237), (257690, 666238)):
        e, n = np.meshgrid(np.arange(E - 6, E + 6, .5), np.arange(N - 6, N + 6, .5)); z = S(e, n); h = z > 74
        if h.sum() > 12: T.append((np.array([e[h].mean(), n[h].mean()]), float(np.percentile(z, 99))))
    print('trinity', [(t[0].round(), round(t[1], 1)) for t in T])
    for p, z in sorted(T, key=lambda t: -m.far([[*t[0], 0]])): tower(p, 2.9, 55, z - 3.2, z, (.4,))
    tower(np.array([257642.6, 666219.8]), 4.6, 42, 89.5, 97.1, (.46, .14)); m.done(items)


def mitchell(items):
    """A green dome over the porch, with columns under it and a figure on top."""
    c = np.array([257923., 665880.]); S = Survey(*c, 20); e, n = np.meshgrid(np.arange(-6, 6.1, .5), np.arange(-6, 6.1, .5)); z = S(c[0] + e, c[1] + n); i = z.argmax(); c = c + [e.flat[i], n.flat[i]]; top = float(z.max()); print('mitchell dome', c, top)
    g = B_['g'][ID_['mitchell-library']].simplify(1.2); r = g.representative_point().coords[0]; m = Model(*r); q = np.array(g.exterior.coords)[:-1]; block(m, q, 23, 42, 4, 5, 'm', .4, .6); m.done(items)
    m = Model(*c); block(m, square(c, unit(85), 11, 13), 23, 41, 2, 3.4, 'm', .55, .74, 2); q = ring(c, 6.2, 16); m.prism(q, 41, top - 13.4, None, 'q', False)
    for k in range(16):
        A, B = q[k], q[(k + 1) % 16]
        if m.sees(A, B): m.line([[*A, 41.5], [*A, top - 13.6]], 'x' if k % 2 else 'z')
    m.prism(ring(c, 6.8, 16), top - 13.4, top - 12.4, 'm'); curved(m, c, [(6.2, top - 12.4), (5.9, top - 10), (4.9, top - 7.6), (3.3, top - 5.9), (1.5, top - 5)], 16); cone(m, c, 1.3, top - 5, top - 2.6, 8, .39, 1.1); cone(m, c, .6, top - 2.6, top, 4)
    for t in np.arange(0, 360, 30):
        p = [[*(c + unit(t) * r), z] for r, z in ((6.2, top - 12.4), (5.9, top - 10), (4.9, top - 7.6), (3.3, top - 5.9), (1.5, top - 5))]
        if (unit(t) @ (c - XY)) < 0: m.line(p, 'z' if t % 60 else 'x')
    m.done(items, 30)


def bothwell(items):
    """The roof as the survey has it: 75 m, with plant to 80 m. What stands higher in April 2021 is two tower cranes, left out here."""
    g = B_['g'][ID_['177-bothwell-street']].simplify(1.5); m = Model(*g.representative_point().coords[0]); q = np.array(g.exterior.coords)[:-1]; c = np.array(g.centroid.coords[0]); q = block(m, q, 18, 71, 13, 3., 'm', .74, .58, 5)
    sh = lambda f: c + (q - c) * f; m.prism(sh(.93), 71, 75, 'm'); m.prism(sh(.7), 75, 79.6, 'm'); m.done(items)


def met(items):
    g = B_['g'][ID_['met-tower']].simplify(1.); m = Model(*g.representative_point().coords[0]); c = np.array([259346., 665546.]); S = Survey(*c, 30); y, x = np.nonzero(S.z > 80); e, n = S.w + x * .5, S.n - y * .5; r = shapely.MultiPoint(np.c_[e, n]).minimum_rotated_rectangle; q = np.array(r.exterior.coords)[:-1]
    q = block(m, q, 30, 86, 14, 3.2, 'm', .8, .5, 4); c = q.mean(0); m.prism(c + (q - c) * .7, 86, 91, 'm'); m.prism(c + (q - c) * .4, 91, 94, 'm'); m.done(items)


def science(items):
    """The titanium crescent, with glass along the river side, and the IMAX beyond it."""
    from scipy.ndimage import gaussian_filter
    c = np.array([256484., 665216.]); S = Survey(*c, 110); m = Model(*c); u = unit(116.5); v = np.array([-u[1], u[0]]); rows = []
    for t in np.linspace(-76, 80, 27):
        q = np.arange(-34, 34.1, .5); z = S(*(c + u * t + v * q[:, None]).T); k = z > 12; lab = np.flatnonzero(np.diff(np.r_[0, k.astype(int), 0])).reshape(-1, 2)
        if not len(lab): continue
        a, b = max(lab, key=lambda s: s[1] - s[0]); 
        if (b - a) * .5 < 4: continue
        rows.append((t, q[a], q[b - 1], z[a:b]))
    R = [r for r in rows if r[0] < 75]; t = np.array([r[0] for r in R]); lo, hi, tp = (np.polyval(np.polyfit(t, y, 4), t) for y in ([r[1] for r in R], [r[2] for r in R], [np.percentile(r[3], 97) for r in R])); s = np.linspace(0, 1, 11); G = []
    for a, l, h, z in zip(t, lo, hi, tp): x = l + (h - l) * s; G.append(np.c_[c + u * a + v * x[:, None], 10 + (z - 10) * np.sin(np.pi * (.06 + .74 * s)) ** .6])
    G = np.array(G); i0 = [[*p[:2], 5.5] for p in G[:, -1]]
    for a in range(len(G) - 1): m.face([i0[a], i0[a + 1], G[a + 1, -1], G[a, -1]], 'd', 'g')
    def tn(i, j): n = np.cross(G[i + 1, j] - G[i, j], G[i, j + 1] - G[i, j]); n = n if n[2] > 0 else -n; return 'p' if j < 7 else 'q'
    m.mesh(G, tn)
    for j in (9, 7): m.line(G[:, j], 'x' if j == 9 else 'z')
    for a in range(1, len(G) - 1): m.line(G[a, 5:], 'x' if a % 2 == 0 else 'z'); m.line([i0[a], G[a, -1]], 'x' if a % 2 == 0 else 'z')
    m.line(i0); m.done(items)
    c = np.array([256540., 665160.]); S = Survey(*c, 40); y, x = np.nonzero(S.z > 16); k = np.hypot(x - 80, y - 80) < 60; e, n = S.w + x[k] * .5, S.n - y[k] * .5; c = np.array([e.mean(), n.mean()]); r = float(np.sqrt(k.sum() * .25 / np.pi)); top = float(np.percentile(S.z[y[k], x[k]], 99)); print('imax', c.round(), round(r, 1), round(top, 1))
    m = Model(*c); q = np.array([[r * np.cos(f) ** .55 if np.cos(f) > 0 else 0, 6 + (top - 6) * np.sin(f)] for f in np.linspace(0, np.pi / 2, 8)]); m.mesh(np.array([[[*(c + unit(t) * max(a, .05)), b] for t in np.arange(0, 361, 9)] for a, b in q]), lambda i, j: 'q' if i < 3 else 'p' if i < 5 else 'm'); m.line([[*(c + unit(a) * q[3][0]), q[3][1]] for a in np.arange(300, 421, 6)], 'z')
    for a in np.arange(-60, 100, 20):
        if (unit(a) @ (c - XY)) < 0: m.line([[*(c + unit(a) * w), z] for w, z in q[:7]], 'z')
    m.done(items)


CH = [  # key, tower (easting, northing), half width, ground, top of the tower, tip, bearing of a wall, nave as centre, half length, half width, eaves, ridge
    ('oran-mor', 256843.4, 667321.3, 3.3, 28, 57.5, 79.7, 133), ('lansdowne-church', 257567.5, 666923.8, 3.0, 22, 57.8, 88.2, 125), ('st-marys-cathedral', 257762., 666810., 4.2, 24, 56, 88.0, 117), ('cottiers', 256080., 666934., 3.2, 27, 58, 84.8, 100), ('st-georges-tron', 257394., 665888., 2.7, 20, 42, 72.2, 100)]


def church(items, k, E, N, w, z0, z1, z2, brg):
    """The nave from the map outline and the survey, and the steeple at its own place and height"""
    g = B_['g'][ID_[k]]; r = R_.get(ID_[k]); c = np.array([E, N]); box = np.array(g.minimum_rotated_rectangle.exterior.coords)[:-1]; L = np.hypot(*(box[1] - box[0])), np.hypot(*(box[2] - box[1])); box = box if L[0] >= L[1] else np.roll(box, -1, 0); d = box[1] - box[0]; d = d / np.hypot(*d); mid = box.mean(0); a, b = max(L) / 2, min(L) / 2
    z0 = float(np.load('dtm1.npy', mmap_mode='r')[int(670000 - mid[1]), int(mid[0] - 250000)]); S = Survey(*mid, 45); m = Model(*mid); ax = mid + d * np.linspace(-a * .7, a * .7, 40)[:, None]; v = np.array([-d[1], d[0]]); best = max(np.linspace(-b * .5, b * .5, 21), key=lambda q: np.median(S(*(ax + v * q).T))); ridge = float(np.median(S(*(ax + v * best).T))); b2 = b - abs(best); q = square(mid + v * best, d, a * .96, min(b2, (ridge - z0) * .55)); eave = max(z0 + 5, ridge - min(b2, 11) * 1.0)
    p = m.prism(q, z0, eave, 'h')
    for i in range(4): A, B = p[i], p[(i + 1) % 4]; m.windows(A, B, z0 + 2, eave - 1, max(1, int(np.hypot(*(B - A)) / 4.2)), 1, .4, .8, arch=True)
    m.roof(q, eave, ridge); n = Model(*c); steeple(n, c, unit(brg), w, z0, z1, z2)
    print(k, 'ridge', round(ridge, 1), 'eave', round(eave, 1)); m.done(items); n.D = min(n.D, n.D) ; n.done(items)


def cathedral(items):
    """St Mungo's: central tower and spire over a long roof."""
    c = np.array([260250., 665572.]); m = Model(*c); g = B_['g'][ID_['glasgow-cathedral']]; box = np.array(g.minimum_rotated_rectangle.exterior.coords)[:-1]; L = np.hypot(*(box[1] - box[0])), np.hypot(*(box[2] - box[1])); box = box if L[0] >= L[1] else np.roll(box, -1, 0); d = box[1] - box[0]; d = d / np.hypot(*d); q = square(box.mean(0), d, max(L) * .48, 7); 
    block(m, square(box.mean(0), d, max(L) * .48, 12), 28, 42, 1, 6, 'h', .4, .7); block(m, q, 42, 50, 1, 6, 'h', .4, .7); m.roof(q, 50, 56); steeple(m, c, d, 4.6, 50, 71, 100.5, 5, True, 2); m.done(items)


B_ = ID_ = R_ = None
DONE = {}
def turbine(items):
    """The Cathkin Braes wind turbine, 125 m to the blade tip (its published height), installed in 2013. The survey caught the tower, the head at about 82 m, and the line the blades sweep, which faces the spire almost square on.
    Real blades turn; these are stopped with one pointing up. Woods in front hide the foot, so it is painted before them."""
    c = np.array([261199., 658241.]); m = Model(*c); g, hub, R = 191., 82., 43.; u = np.array([.848, .530]); at = lambda x, z: [*(c + u * x), g + z]
    F = [[at(-2.1, 0), at(2.1, 0), at(1.4, hub), at(-1.4, hub)]]
    for t in np.radians((90, 210, 330)):
        a, n = np.array([np.cos(t), np.sin(t)]), np.array([-np.sin(t), np.cos(t)]); p = lambda r, w: at(*(np.array([0, hub]) + a * r + n * w)); F.append([p(0, -1.2), p(8, -1.9), p(R, -.45), p(R, .45), p(8, 1.4), p(0, 1.2)])
    # one outline, so that the stretched views lift it whole, with the hill it stands on
    m.D += 500; s = shapely.unary_union([shapely.Polygon(m.at(f)) for f in F]); m.P.append((f'w{m.i} l', np.array(s.exterior.coords)[:-1])); m.done(items)


def draw_all(items, B, M, S):
    """Adds every landmark here to the list, and returns the map outlines they replace."""
    global B_, ID_, R_
    B_ = B; ID_ = {m['key']: m['i'] for m in M['L']}; R_ = {r['i']: r for r in S['b']}
    todo = {'armadillo': armadillo, 'ovo-hydro': hydro, 'glasgow-tower': glasgow_tower, 'finnieston-crane': finnieston, 'university-library': library, 'boyd-orr': boyd_orr, 'riverside-museum': riverside, 'kelvingrove': kelvingrove, 'trinity-college': trinity, 'mitchell-library': mitchell, '177-bothwell-street': bothwell, 'met-tower': met, 'science-centre': science, 'glasgow-cathedral': cathedral}
    for f in todo.values(): f(items)
    for a in CH: church(items, *a)
    turbine(items)
    return {ID_[k] for k in [*todo, *(a[0] for a in CH)]}
