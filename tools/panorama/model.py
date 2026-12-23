"""Terrain sightlines: rays, horizon bands, summit visibility. All lengths in metres, all bearings true."""
import json, os
import numpy as np
from numba import njit, prange
from pyproj import Geod, Transformer

R = 6_371_000.0          # Earth radius used in the curvature term
C_STD, C_NONE = 6 / 7, 1.0   # with standard refraction, and with none
BANDS = (0.0, 25e3, 60e3, 180e3)
RANGE = 180e3
STEP = 7.5               # under one DEM cell in either direction at 38-41.5 N (7.7 x 10.3 m)
NODE = 1000.0            # spacing of exact geodesic positions; between them positions are interpolated (error < 0.1 m)
GEOD = Geod(ellps='GRS80')
NEAR = 300               # metres of 1 m lidar at the start of each ray, where there is any
UTM = Transformer.from_crs(4269, 26913, always_xy=True)


class Dem:
    """A north-up grid in degrees. Missing cells are NaN and stay NaN."""
    def __init__(self, z, west, north, per_degree):
        self.z, self.west, self.north, self.n, self.near, self.table = z, west, north, per_degree, None, None

    @classmethod
    def load(cls, folder):
        m = json.load(open(os.path.join(folder, 'dem.json')))
        d = cls(np.load(os.path.join(folder, 'dem.npy'), mmap_mode='r'), m['west'], m['north'], m['cells_per_degree'])
        if os.path.exists(os.path.join(folder, 'near.npz')): d.near = dict(np.load(os.path.join(folder, 'near.npz')))
        return d

    def fine(self, lon, lat):
        """Ground height from the 1 m lidar, NaN outside it."""
        x, y = UTM.transform(np.atleast_1d(lon), np.atleast_1d(lat))
        return _bils(self.near['z'], float(self.near['north']) - y - .5, x - float(self.near['west']) - .5)

    def close(self, lon, lat, bearings):
        """Lidar heights at 1, 2, ... NEAR metres along each bearing, or an empty array where there is no lidar."""
        b = np.atleast_1d(np.asarray(bearings, float)); none = np.empty((len(b), 0))
        if self.near is None: return none
        if len(b) == 1:                      # single rays use a table of every 0.02 degrees
            if self.table is None or self.table[0] != (lon, lat): self.table = ((lon, lat), self.close(lon, lat, np.arange(18000) * .02))
            q = self.table[1]; return q[[int(round(b[0] / .02)) % 18000]] if len(q[0]) else none
        B, D = np.meshgrid(b, np.arange(1., NEAR + 1), indexing='ij')
        lo, la, _ = GEOD.fwd(np.full(B.shape, lon), np.full(B.shape, lat), B, D); z = self.fine(lo.ravel(), la.ravel()).reshape(B.shape)
        return none if np.isnan(z).any() else z

    def ground(self, lon, lat):
        """Where someone stands: lidar if we have it."""
        z = self.fine(lon, lat)[0] if self.near is not None else np.nan
        return self.at(lon, lat) if np.isnan(z) else float(z)

    def rc(self, lon, lat):  # fractional row, column measured from cell centres
        return (self.north - np.asarray(lat)) * self.n - .5, (np.asarray(lon) - self.west) * self.n - .5

    def at(self, lon, lat):
        r, c = self.rc(lon, lat)
        return float(_bil(self.z, float(r), float(c)))


@njit(cache=True)
def _bil(z, r, c):
    i, j = int(np.floor(r)), int(np.floor(c))
    if i < 0 or j < 0 or i + 1 >= z.shape[0] or j + 1 >= z.shape[1]:
        return np.nan
    u, v = r - i, c - j
    return (z[i, j] * (1 - v) + z[i, j + 1] * v) * (1 - u) + (z[i + 1, j] * (1 - v) + z[i + 1, j + 1] * v) * u


@njit(cache=True)
def _bils(z, r, c):
    out = np.empty(len(r))
    for i in range(len(r)):
        out[i] = _bil(z, r[i], c[i])
    return out


@njit(cache=True, parallel=True)
def _horizon(z, rr, cc, node, h, c, step, n, bands, close):
    A, nb = rr.shape[0], len(bands) - 1
    ang = np.full((nb, A), np.nan); dist = np.full((nb, A), np.nan); elev = np.full((nb, A), np.nan)
    miss = np.zeros((nb, A), np.int32)
    k = c / (2 * R)
    for a in prange(A):
        for s in range(close.shape[1]):
            d = s + 1.0; b = 0
            while b < nb - 1 and d > bands[b + 1]:
                b += 1
            g = np.arctan2(close[a, s] - h - k * d * d, d)
            if not g <= ang[b, a]:
                ang[b, a], dist[b, a], elev[b, a] = g, d, close[a, s]
        for s in range(1 + int(close.shape[1] / step), n + 1):
            d = s * step
            t = d / node; i = int(t); u = t - i
            if i + 1 >= rr.shape[1]:
                i, u = rr.shape[1] - 2, 1.0
            e = _bil(z, rr[a, i] * (1 - u) + rr[a, i + 1] * u, cc[a, i] * (1 - u) + cc[a, i + 1] * u)
            b = 0
            while b < nb - 1 and d > bands[b + 1]:
                b += 1
            if np.isnan(e):
                miss[b, a] += 1
                continue
            g = np.arctan2(e - h - k * d * d, d)
            if not g <= ang[b, a]:
                ang[b, a], dist[b, a], elev[b, a] = g, d, e
    return ang, dist, elev, miss


def geodesics(dem, lon, lat, bearings, length=RANGE):
    """Mosaic row and column of points every NODE metres along each bearing (the observer-centred
    azimuthal equidistant plane, mapped back to the DEM's own grid so elevations are sampled only once)."""
    bearings = np.asarray(bearings, float); d = np.arange(0, length + NODE * 1.5, NODE)
    B, D = np.meshgrid(bearings, d, indexing='ij')
    lo, la, _ = GEOD.fwd(np.full(B.shape, lon), np.full(B.shape, lat), B, D)
    return dem.rc(lo, la)


def horizon(dem, lon, lat, h, bearings, c=C_STD, bands=BANDS, step=STEP):
    """Highest apparent angle (radians), its distance and ground height, per depth band and bearing."""
    rr, cc = geodesics(dem, lon, lat, bearings, bands[-1])
    return _horizon(dem.z, rr, cc, NODE, h, c, step, int(bands[-1] / step), np.array(bands), dem.close(lon, lat, bearings))


def ray(dem, lon, lat, bearing, length, step=STEP):
    """Distances and ground heights along one bearing, excluding both ends."""
    n = int(np.ceil(length / step)); d = np.arange(1, n) * length / n
    rr, cc = geodesics(dem, lon, lat, [bearing], length)
    x = np.arange(rr.shape[1]) * NODE
    r, c = np.interp(d, x, rr[0]), np.interp(d, x, cc[0])
    e = _bils(dem.z, r, c); q = dem.close(lon, lat, [bearing])[0]
    if len(q) and length > 2 * NEAR:
        k = d > NEAR; d, e = np.r_[np.arange(1., NEAR + 1), d[k]], np.r_[q, e[k]]
    return d, e


def angle(z, h, d, c=C_STD):
    return np.arctan2(z - h - c * d * d / (2 * R), d)


TOP = 300.0   # ground this close to a summit is the same mountaintop, so it can't be what hides it


def sightline(dem, lon, lat, h, slon, slat, c=C_STD, z=None, top=TOP):
    """Is the summit at (slon, slat) hidden from the observer, and by what?
    `first` is the crest of the nearest stretch of ground that rises above the sightline."""
    b, _, d = GEOD.inv(lon, lat, slon, slat)
    z = dem.at(slon, slat) if z is None else z
    out = dict(bearing=b % 360, distance=d, z=z)
    s, e = ray(dem, lon, lat, b % 360, d)
    keep = s < d - top
    s, e = s[keep], e[keep]
    if np.isnan(z) or np.isnan(e).any():
        return out | dict(status='insufficient data')
    a = angle(e, h, s, c); i = int(np.argmax(a)); t = float(angle(z, h, d, c))
    out |= dict(angle=t, block_angle=float(a[i]), block_distance=float(s[i]), margin=t - float(a[i]), status='clear')
    over = np.flatnonzero(a > t)
    if len(over):
        j = k = over[0]
        while k < len(a) and a[k] > t:
            k += 1
        j = j + int(np.argmax(a[j:k]))
        out |= dict(status='blocked', first=dict(distance=float(s[j]), z=float(e[j]), angle=float(a[j])))
    return out
