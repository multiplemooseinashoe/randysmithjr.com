"""Save what trees and buildings cover, as front.npz beside dem.npy, for the viewpoints that have "front": true.
Uses the USGS lidar point cloud (2020) out to 6 km west. Needs laspy and lazrs.
Usage: python3 surface.py DEM_FOLDER      (the points stay in DEM_FOLDER/points.npy)"""
import io, json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import laspy, numpy as np
from pyproj import Transformer
from build import stand, EYE
from model import Dem, C_STD, R, UTM

B = 'https://usgs-lidar-public.s3.amazonaws.com/CO_DRCOG_2_2020/'; CENTRE = (-104.9438, 39.7476); WEST, EAST, SIDE, DEEP = 6000, 60, 3500, 9   # metres, and the octree level that is fine enough far away
CLOSE = 700    # metres, inside which every point is read
LEAF = .4      # metres to each side that a point covers, so a tree doesn't turn into a picket fence
TOWN = 2500    # metres, past which it's downtown and not the park
TALL = 1655    # metres above sea level, higher than any tree in or near the park, so whatever reaches it is a building
SKIP = 14      # metres around you that don't count: your own railing or the wall behind you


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


def outline(P, lon, lat, h):
    """Highest angle, and how far away it is, for every twentieth of a degree from 180 to 360: first the park, then downtown and the towers nearer than that."""
    X, Y = UTM.transform(lon, lat); dx, dy = P[:, 0] - X, P[:, 1] - Y; d = np.hypot(dx, dy)
    b = (np.degrees(np.arctan2(dx, dy)) + (lon + 105) * np.sin(np.radians(lat))) % 360      # grid north to true north
    m0 = (d > SKIP) & (b > 180); d, b, z = d[m0], b[m0], P[m0, 2]
    a = np.degrees(np.arctan2(z - h - C_STD * d * d / (2 * R), d)); out = []
    cell = (P[m0, 0] // 8).astype(np.int64) * 1000003 + (P[m0, 1] // 8).astype(np.int64); town = (d > TOWN) | (d > 300) & np.isin(cell, np.unique(cell[z > TALL]))
    for m in (~town, town):
        o = np.flatnonzero(m); o = o[np.argsort(a[o])]; top, far = np.full(3600, -9.), np.zeros(3600)
        c = (b[o] - 180) * 20; w = np.degrees(LEAF / d[o]) * 20; best = np.full(3600, -1)
        for n in range(-int(w.max()) - 1, int(w.max()) + 2):
            i = np.floor(c).astype(int) + n; k = (i >= 0) & (i < 3600) & ((n == 0) | (np.abs(i + .5 - c) <= w)); r = np.full(3600, -1); r[i[k]] = np.flatnonzero(k); best = np.maximum(best, r)
        k = best >= 0; top[k] = a[o[best[k]]]; far[k] = d[o[best[k]]]; out.append([top, far])
    return np.array(out)


if __name__ == '__main__':
    D = sys.argv[1]; p = os.path.join(D, 'points.npy'); V = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'viewpoints.json')))
    if not os.path.exists(p): np.save(p, points())
    P = np.load(p); dem = Dem.load(D)
    np.savez(os.path.join(D, 'front.npz'), **{k: outline(P, *stand(v), (v.get('deck') or dem.ground(*stand(v))) + EYE) for k, v in V.items() if v.get('front')})
