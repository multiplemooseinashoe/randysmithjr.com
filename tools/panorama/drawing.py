"""Turns the terrain around one viewpoint into line work: ridgelines where ground drops out of sight,
fine strokes down the shaded slopes, and filled bands of distance. Nothing here is invented or exaggerated;
the vertical stretch is applied only when the drawing is laid out."""
import numpy as np
from numba import njit, prange
from model import R, C_STD, NODE, STEP, RANGE, _bil, geodesics

LOW, HIGH, ROW = -0.6, 2.6, 0.01     # degrees of elevation angle covered by the surface buffer


@njit(cache=True, parallel=True)
def _walk(z, rr, cc, node, h, c, step, n, low, row, rows, maxsil, close, start):
    """Per bearing: the distance seen at each elevation angle, and each edge where the ground falls out of sight."""
    A = rr.shape[0]; surf = np.full((rows, A), np.nan, np.float32); sil = np.full((A, maxsil, 3), np.nan); count = np.zeros(A, np.int32)
    k = c / (2 * R)
    for a in prange(A):
        m, dv, q = -1e9, 0.0, 0
        for s in range(close.shape[1]):
            d = s + 1.0; g = np.degrees(np.arctan2(close[a, s] - h - k * d * d, d))
            if g > m:
                for r in range(max(0, int(np.ceil((m - low) / row))), min(rows, int(np.floor((g - low) / row)) + 1)):
                    surf[r, a] = d
                m, dv = g, d
        for s in range(max(start, 1 + int(close.shape[1] / step)), n + 1):
            d = s * step; t = d / node; i = int(t); u = t - i
            if i + 1 >= rr.shape[1]:
                i, u = rr.shape[1] - 2, 1.0
            e = _bil(z, rr[a, i] * (1 - u) + rr[a, i + 1] * u, cc[a, i] * (1 - u) + cc[a, i + 1] * u)
            if np.isnan(e):
                continue
            g = np.degrees(np.arctan2(e - h - k * d * d, d))
            if g > m:
                if d - dv > 1.5 * step and d > 200 and q < maxsil and d - dv > .004 * d:
                    sil[a, q, 0], sil[a, q, 1], sil[a, q, 2] = m, dv, d - dv; q += 1
                for r in range(max(0, int(np.ceil((m - low) / row))), min(rows, int(np.floor((g - low) / row)) + 1)):
                    surf[r, a] = d
                m, dv = g, d
        if q < maxsil:
            sil[a, q, 0], sil[a, q, 1], sil[a, q, 2] = m, dv, 1e9; q += 1
        count[a] = q
    return surf, sil, count


def walk(dem, lon, lat, h, bearings, c=C_STD, beyond=0):
    """`beyond` leaves out nearer ground, to see what it hides."""
    rr, cc = geodesics(dem, lon, lat, bearings, RANGE)
    s, e, n = _walk(dem.z, rr, cc, NODE, h, c, STEP, int(RANGE / STEP), LOW, ROW, int(round((HIGH - LOW) / ROW)), 200,
                    np.empty((len(bearings), 0)) if beyond else dem.close(lon, lat, bearings), int(beyond / STEP))
    return s, e, n, rr, cc


def ridgelines(bearings, sil, count, min_len=.16):
    """Join the edges of neighbouring bearings into lines: [bearing, angle, distance, drop] arrays."""
    open_, done = [], []
    for a, b in enumerate(bearings):
        pts = [tuple(sil[a, i]) for i in range(count[a])]
        used, nxt = set(), []
        for L in open_:
            g, d = L[-1][1], L[-1][2]
            best, bi = 9, None
            for i, (g2, d2, j2) in enumerate(pts):
                if i in used: continue
                w = abs(g2 - g) / .05 + abs(d2 - d) / (.035 * d + 60)
                if abs(g2 - g) < .05 and abs(d2 - d) < .035 * d + 60 and w < best: best, bi = w, i
            if bi is None: done.append(L)
            else:
                used.add(bi); L.append((b, *pts[bi])); nxt.append(L)
        for i, p in enumerate(pts):
            if i not in used: nxt.append([(b, *p)])
        open_ = nxt
    done += open_
    return [np.array(L) for L in done if L[-1][0] - L[0][0] >= min_len]


def slopes(dem, bearings, surf, rr, cc, h, c=C_STD):
    """For each visible point: downhill direction on the picture (degrees per degree) and how shaded it is."""
    rows, A = surf.shape; ok = ~np.isnan(surf); r, a = np.nonzero(ok); d = surf[r, a].astype(float)
    t = d / NODE; i = np.minimum(t.astype(int), rr.shape[1] - 2); u = t - i
    y = rr[a, i] * (1 - u) + rr[a, i + 1] * u; x = cc[a, i] * (1 - u) + cc[a, i + 1] * u
    my = 111_320 / dem.n; lat = np.radians(dem.north - y / dem.n); mx = my * np.cos(lat)
    w = np.clip(d * .0012, 25, 110)                       # look at the slope over a width that suits the distance
    yi = lambda v: np.clip(np.rint(v).astype(int), 0, dem.z.shape[0] - 1); xi = lambda v: np.clip(np.rint(v).astype(int), 0, dem.z.shape[1] - 1)
    zx = (dem.z[yi(y), xi(x + w / mx)] - dem.z[yi(y), xi(x - w / mx)]) / (2 * w)   # rise to the east
    zy = (dem.z[yi(y - w / my), xi(x)] - dem.z[yi(y + w / my), xi(x)]) / (2 * w)   # rise to the north
    B = np.radians(bearings[a]); slope = np.hypot(zx, zy) + 1e-9
    # one metre downhill, split into away-from-viewer and rightward parts
    dx, dy = -zx / slope, -zy / slope; away = dx * np.sin(B) + dy * np.cos(B); right = dx * np.cos(B) - dy * np.sin(B)
    e = dem.z[yi(y), xi(x)]; ang = e - h - c * d * d / (2 * R)
    U = np.degrees(right / d); V = np.degrees((-slope) / d - away * ang / d ** 2)
    # light from the south, high: the left of the picture is lit, as on a winter midday
    sa, se = np.radians(170), np.radians(38); L = (np.sin(sa) * np.cos(se), np.cos(sa) * np.cos(se), np.sin(se))
    n = np.sqrt(1 + slope ** 2); lit = (-zx * L[0] - zy * L[1] + L[2]) / n
    out = [np.full(surf.shape, np.nan) for _ in range(4)]
    for o, v in zip(out, (U, V, lit, slope)): o[r, a] = v
    return out


def strokes(bearings, surf, U, V, lit, slope, stretch=3, spacing=.075, seed=7, reach=(6000, 1e9), shade=.60, soft=.5, size=(.10, .22)):
    """Short lines down the shaded slopes. Density follows shade and steepness; lit and gentle ground stays blank."""
    rng = np.random.default_rng(seed); rows, A = surf.shape; db = bearings[1] - bearings[0]; out = []
    taken = {}
    nx, ny = int(180 / spacing), int((HIGH - LOW) * stretch / spacing)
    order = rng.permutation(nx * ny)
    for q in order:
        ix, iy = q % nx, q // nx
        x = bearings[0] + (ix + rng.random()) * spacing; y = LOW + (iy + rng.random()) * spacing / stretch
        a, r = int((x - bearings[0]) / db), int((y - LOW) / ROW)
        if not (0 <= a < A and 0 <= r < rows) or np.isnan(surf[r, a]): continue
        s = np.clip((shade - lit[r, a]) / soft, 0, 1) * np.clip((slope[r, a] - .10) / .25, 0, 1)
        if not reach[0] < surf[r, a] < reach[1] or rng.random() > s * 1.15: continue
        P = [(x, y)]; d0 = surf[r, a]; L = size[0] + size[1] * s; h = .03
        for _ in range(int(L / h)):
            u, v = U[r, a], V[r, a] * stretch; m = np.hypot(u, v)
            if not m > 0: break
            x += h * u / m; y += h * v / m / stretch
            a, r = int((x - bearings[0]) / db), int((y - LOW) / ROW)
            if not (0 <= a < A and 0 <= r < rows) or np.isnan(surf[r, a]) or abs(surf[r, a] - d0) > .05 * d0: break
            d0 = surf[r, a]; P.append((x, y))
        if len(P) > 2: out.append((np.array(P), float(surf[int((P[0][1] - LOW) / ROW), int((P[0][0] - bearings[0]) / db)]), float(s)))
    return out
