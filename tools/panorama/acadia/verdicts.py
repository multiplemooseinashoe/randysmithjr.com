"""Writes panorama/data/acadia-cranberry.json: the skyline, the summits, their sightlines and the outlines of hidden ridges. The website and the print both read it.
Usage: python3 verdicts.py WORK_FOLDER     the folder has data/ from acadia/model/ in the private print kit, whose README says how to fill it. Run it with that folder's polar.py and sight.py on PYTHONPATH.
Bearings are stored running on from 260 to 440, so that north is 360 and nothing jumps in the middle of the picture. The page and its addresses show them as 0 to 360."""
import json, os, sys
import numpy as np
from shapely import LineString
HERE = os.path.dirname(os.path.abspath(__file__)); VIEW = json.load(open(f'{HERE}/viewpoint.json')); os.chdir(sys.argv[1])
import sight as S
from polar import *
FT, HIGH = .3048, VIEW['high']; ONE = np.arange(9001) * .02 + FROM; EDGES = np.array([0, 3300, 5200, 7600, 9800, 13000, 99000.])
assert (LON, LAT, SEA, FROM, SWEEP) == (*VIEW['spot'], VIEW['sea'], VIEW['from'], VIEW['sweep']) and abs(EYE - SEA - VIEW['eye']) < 1e-9


@nb.njit(parallel=True, cache=True)
def bands(n, f, z, rr, cc, xx, yy, eye, edges, NX0, NY1, FX0, FY1):
    A = rr.shape[0]; T = np.full((len(edges) - 1, A), -9.); U = np.zeros((len(edges) - 1, A))
    for a in nb.prange(A):
        d = 5.; b = 0
        while d < edges[-1]:
            while d >= edges[b + 1]: b += 1
            t = d / 1000.; i = int(t); u = t - i; g = ground(n, f, z, xx[a, i] * (1 - u) + xx[a, i + 1] * u, yy[a, i] * (1 - u) + yy[a, i + 1] * u, rr[a, i] * (1 - u) + rr[a, i + 1] * u, cc[a, i] * (1 - u) + cc[a, i + 1] * u, NX0, NY1, FX0, FY1)
            if g != g: break
            q = np.degrees(np.arctan2(g - eye - d * d * (6 / 7) / 12742000., d))
            if q > T[b, a]: T[b, a] = q; U[b, a] = d
            d += stepat(d)
    return T, U


def path(b, a):
    q = np.rint(np.array(LineString(np.c_[(b - FROM) * 100, (HIGH - a) * 300]).simplify(.8).coords)).astype(int); d = np.diff(q, axis=0); d = d[(d != 0).any(1)]
    return f'M{q[0][0]} {q[0][1]}l' + ' '.join(f'{x} {y}' for x, y in d).replace(' -', '-') if len(d) else ''


V = S.V; rr, cc, x, y = nodes(V.d, 100e3, ONE); T, U = bands(V.n, V.f, V.z, rr, cc, x, y, EYE, EDGES, NX0, NY1, FX0, FY1); w = T.argmax(0); sky, far = T[w, np.arange(9001)], U[w, np.arange(9001)]
hidden = []
for k in range(2, len(T)):
    ok = (T[k] < T[:k].max(0) - .02) & (T[k] > .02); e = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0])); hidden.append(''.join(path(ONE[a:b], T[k][a:b]) for a, b in zip(e[::2], e[1::2]) if b - a > 14))
P = json.load(open('data/verdicts.json')); out = []
for p in P:
    if p['name'] == 'Western Mountain' or p['k'] == 'hidden' and not (p['d'] < 45000 or p['z'] > 300): continue        # Western Mountain is an older name for the same top as Bernard
    d, o = S.profile(p['b'] % 360, p['d']); d = np.r_[0, d, p['d']]; z = np.r_[SEA, o[:, 0], p['z']]; L = p['d']; drop = C * d * d / 2 / R
    q = np.array(LineString(np.c_[d / L * 1000, (z - drop) / 700 * 400]).simplify(1.6).coords); i = np.unique(np.r_[np.searchsorted(d / L * 1000, q[:, 0] - 1e-9), 0, len(d) - 1, *([np.argmin(abs(d - p['first'][0]))] if p.get('first') else [])]).astype(int).clip(0, len(d) - 1)
    k = p['k']; j = int(round((p['b'] - FROM) / .02))
    if k == 'visible' and p['a'] > sky[max(0, j - 2):j + 3].max() - .02: k = 'skyline'
    r = dict(id=p['id'], n=p['name'], c=p['county'], k=k, ll=[p['lon'], p['lat']], z=round(p['z'], 1), b=round(p['b'], 3), d=round(p['d']), a=round(p['a'], 3), p=[[int(round(d[m])), int(round(z[m]))] for m in i])
    if p.get('first'): r['f'] = [round(p['first'][0], 1), round(p['first'][1], 1), round(p['first'][2], 3)]
    if p.get('tree') and k in ('skyline', 'visible'): r['t'] = round(p['tree'][0]); r['by'] = 't'
    out.append(r)
for r in out:           # a ridge in the way gets a name only when a named summit stands on it
    if r['k'] == 'hidden':
        X_, Y_, _ = G.fwd(LON, LAT, r['b'], r['f'][0]); c = [(G.inv(X_, Y_, *q['ll'])[2], q) for q in out if q is not r]; c = [(m, q) for m, q in c if m < 500 and -10 < q['z'] - r['f'][1] < 60]
        if c: r['f'].append(min(c, key=lambda t: t[0])[1]['n'])
        if r['n'] == 'Sargent Mountain': r['note'] = 'It’s almost exactly in line with Penobscot Mountain, which is closer.'
sk, fa = np.rint(sky * 1000).astype(int), np.rint(far / 100).astype(int); L = VIEW['landmark']; b, _, dist = G.inv(LON, LAT, *L['spot'])
D = dict(view=VIEW['id'], field=None, title=VIEW['title'], short=VIEW['short'], stand=VIEW['stand'], note=None, lon=LON, lat=LAT, ground=SEA, eye=VIEW['eye'], edges=EDGES.tolist(), hidden=dict(lines=hidden, fine=''), front=None, trees=None,
         sky=dict(start=FROM, step=.02, angle=[int(sk[0]), *map(int, np.diff(sk))], hm=[int(fa[0]), *map(int, np.diff(fa))]), peaks=out,
         landmark=dict(L, b=round((b - FROM) % 360 + FROM, 3), d=round(dist), a=round(float(S.ang(L['top'], dist)), 3)))
to = f'{HERE}/../../../panorama/data/{VIEW["id"]}.json'; json.dump(D, open(to, 'w'), separators=(',', ':'), ensure_ascii=False); from collections import Counter
print(len(out), Counter(r['k'] for r in out), os.path.getsize(to) // 1024, 'KB'); by = {r['n']: r for r in out}
for n in VIEW['labels']: r = by[n]; assert r['k'] in ('skyline', 'visible') and 't' not in r, (n, r['k'], r.get('t')); print(f"{n:24}{r['b'] % 360:7.2f} {(r['b'] - 260) / 1.8:5.1f}%  {r['a']:.2f}  {r['k']}  {r['z'] / FT:.0f} ft")
print(by['Sargent Mountain'], D['landmark'])
