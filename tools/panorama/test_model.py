"""Synthetic terrain with known answers. Run: python3 test_model.py"""
import numpy as np
from model import Dem, horizon, sightline, angle, GEOD, C_STD, C_NONE

LON, LAT, N = -105.0, 39.7, 1200


def world(ridges, base=1600.0, gap=None):
    """Flat ground with north-south walls: (km west, height above base)."""
    z = np.full((600, 1800), base, np.float32); w, n = -106.2, 39.95
    lon = w + (np.arange(1800) + .5) / N
    for km, up in ridges:
        x = GEOD.fwd(LON, LAT, 270, km * 1000)[0]
        z[:, np.argmin(abs(lon - x))] = base + up
    if gap:
        a, b = (GEOD.fwd(LON, LAT, 270, k * 1000)[0] for k in gap)
        z[:, (lon < a) & (lon > b)] = np.nan
    return Dem(z, w, n, N)


def summit(km):  # the centre of the wall's own cell
    x = GEOD.fwd(LON, LAT, 270, km * 1000)[0]; lon = -106.2 + (np.arange(1800) + .5) / N
    return lon[np.argmin(abs(lon - x))], LAT


H = 1601.7
near_wall = world([(20, 900), (50, 1000)])
r = sightline(near_wall, LON, LAT, H, *summit(50))
assert r['status'] == 'blocked' and abs(r['first']['distance'] - 20000) < 250, r
r = sightline(world([(20, 600), (50, 3000)]), LON, LAT, H, *summit(20))
assert r['status'] == 'clear', r                       # a taller, farther ridge does not block a nearer summit
r = sightline(world([(20, 300), (50, 3000)]), LON, LAT, H, *summit(50))
assert r['status'] == 'clear', r
r = sightline(world([(50, 3000)], gap=(10, 12)), LON, LAT, H, *summit(50))
assert r['status'] == 'insufficient data', r           # missing ground is never read as zero
a, d, e, miss = horizon(world([(50, 3000)], gap=(10, 12)), LON, LAT, H, [270], bands=(0, 25e3, 60e3))
assert miss[0, 0] > 0 and miss[1, 0] == 0
a, d, e, miss = horizon(world([(20, 600), (50, 3000)]), LON, LAT, H, [265, 270, 275], bands=(0, 25e3, 60e3))
assert abs(d[0, 1] - 20000) < 250 and abs(d[1, 1] - 50000) < 250
want = np.degrees(np.arctan2(e[1, 1] - H - 6 / 7 * d[1, 1] ** 2 / 12742000, d[1, 1]))
assert abs(np.degrees(a[1, 1]) - want) < 1e-6 and e[1, 1] > 4400
assert angle(4000, H, 1e5, C_STD) > angle(4000, H, 1e5, C_NONE)   # refraction lifts distant ground
# bearings: a wall to the west shows at 270 and not at 180 or 360
a, *_ = horizon(world([(20, 600)]), LON, LAT, H, [180, 270, 360], bands=(0, 25e3))
assert a[0, 1] > a[0, 0] and a[0, 1] > a[0, 2]
print('ok: 9 terrain checks')
