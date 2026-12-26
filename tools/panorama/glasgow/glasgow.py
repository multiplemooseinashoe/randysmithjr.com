"""Sightlines from the University Bell Tower. Metres throughout: British National Grid positions, heights above Ordnance Datum Newlyn, true bearings."""
import os
import numpy as np
from numba import njit, prange
from pyproj import Geod, Transformer

R, K_AIR, K_NONE = 6_371_000.0, 6 / 7, 1.0
EYE_EN, BASE, TOWER = (256895.2, 666582.9), 42.0, 84.7            # spire axis and ground from the April 2021 laser survey; height from the University
EYE = round(BASE + TOWER, 1)
OWN = 13.0                                                          # metres around the axis that are the tower itself
RANGE, NODE = 120_000.0, 500.0
GEOD = Geod(ellps='WGS84'); TO = Transformer.from_crs(4326, 27700, always_xy=True); BACK = Transformer.from_crs(27700, 4326, always_xy=True)
LON, LAT = BACK.transform(*EYE_EN)
D = os.environ.get('GLAS', './')


class Grid:
    def __init__(s, z, west, north, cell): s.z, s.w, s.n, s.c = z, west, north, cell


def load():
    m = lambda f: np.load(D + f, mmap_mode='r')
    g = dict(ground1=Grid(m('dtm1.npy'), 250000., 670000., 1.), surf1=Grid(m('dsm1.npy'), 250000., 670000., 1.), reg=Grid(m('reg10.npy'), 134000., 790000., 10.))
    if os.path.exists(D + 'dsm2.npy'): g['surf2'] = Grid(m('dsm2.npy'), 236000., 688000., 2.)
    return g


@njit(cache=True, inline='always')
def bil(z, x, y):          # x, y in cells from the centre of the first cell
    j, i = int(np.floor(x)), int(np.floor(y))
    if i < 0 or j < 0 or i + 1 >= z.shape[0] or j + 1 >= z.shape[1]: return np.nan
    u, v = y - i, x - j
    return (z[i, j] * (1 - v) + z[i, j + 1] * v) * (1 - u) + (z[i + 1, j] * (1 - v) + z[i + 1, j + 1] * v) * u


@njit(cache=True, parallel=True)
def heights(z, w, n, c, E, N, near):
    o = np.empty(len(E), np.float64)
    for q in prange(len(E)):
        x, y = (E[q] - w) / c - .5, (n - N[q]) / c - .5
        if near:           # the cell itself: a surface has edges that shouldn't be blended away
            i, j = int(np.floor(y + .5)), int(np.floor(x + .5)); o[q] = z[i, j] if 0 <= i < z.shape[0] and 0 <= j < z.shape[1] else np.nan
        else: o[q] = bil(z, x, y)
    return o


def at(g, E, N, near=False): E, N = np.atleast_1d(np.asarray(E, float)), np.atleast_1d(np.asarray(N, float)); return heights(g.z, g.w, g.n, g.c, E.ravel(), N.ravel(), near).reshape(E.shape)


def nodes(b, length=RANGE):
    b = np.atleast_1d(np.asarray(b, float)); d = np.arange(0, length + NODE * 1.5, NODE); B, L = np.meshgrid(b, d, indexing='ij')
    lo, la, _ = GEOD.fwd(np.full(B.shape, LON), np.full(B.shape, LAT), B, L); return TO.transform(lo, la)


NEAR_TO, MID_TO = 3000.0, 15000.0             # 1 m cells to 3 km, 2 m surface cells to 15 km, 10 m beyond


def steps(length):
    """Sample distances: half-cell to one-cell steps for each grid."""
    d = np.concatenate([np.arange(1, NEAR_TO, .7), np.arange(NEAR_TO, MID_TO, 1.8), np.arange(MID_TO, RANGE + 1, 7.)]); return d[d < length]


def ray(G, b, length, surface):
    d = steps(length); E, N = nodes([b], length); x = np.arange(E.shape[1]) * NODE; e, n = np.interp(d, x, E[0]), np.interp(d, x, N[0]); z = np.empty(len(d))
    k = d < NEAR_TO; m = (d >= NEAR_TO) & (d < MID_TO); f = d >= MID_TO
    z[k] = at(G['surf1' if surface else 'ground1'], e[k], n[k], surface); z[f] = at(G['reg'], e[f], n[f]); z[m] = at(G['reg'], e[m], n[m])
    if surface and 'surf2' in G: s = at(G['surf2'], e[m], n[m], True); z[m] = np.where(np.isnan(s), z[m], s)
    return d, z, e, n


def tilt(z, d, h=EYE, k=K_AIR): return np.degrees(np.arctan2(z - h - k * d * d / (2 * R), d))


def sight(G, E, N, z, surface=False, h=EYE, k=K_AIR, top=250.0, cache=None):
    """Is the point at E, N, z hidden? `top`: ground this close to a target is the target. Returns the highest blocker too."""
    lo, la = BACK.transform(E, N); b, _, L = GEOD.inv(LON, LAT, lo, la); b %= 360
    d, e, x, y = cache or ray(G, b, L, surface); m = (d < L - top) & (d > OWN)
    if np.isnan(e[m]).any(): return dict(b=b, d=L, z=z, status='missing')
    a = tilt(e[m], d[m], h, k); t = float(tilt(z, L, h, k)); i = int(a.argmax()); over = np.flatnonzero(a > t); first = None
    if len(over):
        q = over[0]; u = q
        while u < len(a) and (a[u] > t or d[m][u] - d[m][q] < 30): u += 1
        q += int(a[q:u].argmax()); first = dict(d=float(d[m][q]), z=float(e[m][q]), a=float(a[q]), E=float(x[m][q]), N=float(y[m][q]))
    return dict(b=b, d=L, z=z, a=t, margin=t - float(a[i]), block=dict(d=float(d[m][i]), z=float(e[m][i]), a=float(a[i]), E=float(x[m][i]), N=float(y[m][i])), first=first, status='blocked' if len(over) else 'clear', ray=(d, e, x, y))
