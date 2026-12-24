"""Puts the two corrected landmark heights into panorama/data/glasgow-tower.json and its sightline files, without rebuilding everything else.
177 Bothwell Street was measured to the top of a tower crane, and Glasgow Tower without its mast. marks.py now has both right, so a full rebuild through targets.py and scene.py gives the same."""
import json, os, pickle
import numpy as np
from glasgow import *
import targets
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../panorama/data/') if 'OUT' not in os.environ else os.environ['OUT']
D = json.load(open(OUT + 'glasgow-tower.json')); by = {p['id']: p for p in D['peaks']}; M = {m['key']: m for m in pickle.load(open('marks.pkl', 'rb'))['L']}; G = load(); i1 = np.load('id1.npy', mmap_mode='r')
for key, i in (('glasgow-tower', 'glasgow-tower'), ('177-bothwell-street', '177-bothwell-street')):
    m, p = M[key], by[i]; t = targets.judge(dict(kind='landmark', key=key, n=m['n'], E=m['E'], N=m['N'], z=m['z'], ok=True, foot=min(300, float(np.radians(m['wide']) * m['d']) * .75))); was = p['z'], p['b'], p['a']; prof = {}
    p.update(z=round(t['z'], 1), b=round(t['b'], 3), d=round(t['d']), a=round(t['a'], 3)); near = lambda L: np.cumsum(D['sky'][L]['angle'])[int(round(t['b'] / D['sky']['step'])) % 3600] / 1000
    for L in 'gs':
        v = t['r'][L]; assert v['k'] == 'clear' and not v['unsure'], (i, v); w = v['w']; gr = at(G['ground1'], w['E'], w['N']).item(); what = 'g' if L == 'g' or w['z'] - gr <= 2.2 else 'b' if at(Grid(i1, 250000., 670000., 1.), w['E'], w['N'], True).item() > 0 else 't'
        p[L] = dict(k='skyline' if t['a'] > near(L) - .02 else 'visible', m=v['margin'], w=[round(w['d']), round(w['z'], 1), round(w['a'], 3), None, what])
        if 0 < v['show'] < t['z'] * 1.2: p[L]['up'] = v['show']
        q = v['p']; c = q[0] < t['d']; prof[L] = targets.section(q[0][c], q[1][c], 42.0, t['d'], t['z'])
    json.dump(prof, open(OUT + f'glasgow-tower/lines/{i}.json', 'w'), separators=(',', ':')); print(i, was, '->', p['z'], p['b'], p['a'], p['g'], p['s'])
json.dump(D, open(OUT + 'glasgow-tower.json', 'w'), separators=(',', ':'), ensure_ascii=False)
