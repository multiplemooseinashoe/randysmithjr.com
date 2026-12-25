"""Writes panorama/data/breckenridge-lodge.json with the shared model: skyline, summits, sightlines and the outlines of hidden ranges.
Usage: python3 build.py DATA_FOLDER GNIS_TEXT_FILE [OUT_FOLDER]     DATA_FOLDER holds dem.npy and dem.json (USGS 1/3 arc-second, from fetch_dem.py) and near.npz (1 meter ground around the lodge)"""
import json, os, sys
import numpy as np
from shapely import LineString
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
if len(sys.argv) > 3: os.environ['OUT'] = sys.argv[3]
import build, drawing, model

VIEW = json.load(open(f'{HERE}/viewpoint.json')); LOW, HIGH = VIEW['low'], VIEW['high']; REACH = 99e3
model.RANGE = drawing.RANGE = build.RANGE = REACH; build.EYE = VIEW['eye']; build.LOW, build.HIGH = drawing.LOW, drawing.HIGH = LOW, HIGH
build.EDGES = np.array([0, .3, 1.5, 2, 4, 6, 8, 10, 12, 18, 30, 60, 99]) * 1e3          # the range is much closer than it is from Denver
NUMBER = dict(zip('One Two Three Four Five Six Seven Eight Nine Ten'.split(), range(1, 11)))


def numeral(name):
    """The official names are spelled out ("Peak Eight"). The town, the trail map and the print write "Peak 8"."""
    w = name.split(); return f'Peak {NUMBER[w[1]]}' if len(w) == 2 and w[0] == 'Peak' and w[1] in NUMBER else name


dem = model.Dem.load(sys.argv[1]); J = build.judge(dem, sys.argv[2], VIEW); J['front'] = None; build.build(dem, VIEW['id'], VIEW, J, set())
path = f'{build.OUT}/{VIEW["id"]}.json'; D = json.load(open(path)); lon, lat = VIEW['spot']
for p in D['peaks']:
    n = p['n']; p['n'] = numeral(n)
    if p['n'] != n: p['gnis'] = n; p['al'] = n.lower()
    if len(p.get('f') or []) > 3: p['f'][3] = numeral(p['f'][3])
    if n in VIEW['behind_trees'] and p['k'] in ('skyline', 'visible'): p['near_trees'] = 1; p['note'] = 'In the 2016 laser survey, trees beside the lodge stand in front of it. The drawing leaves them out.'
    if p['k'] == 'hidden' and p['f'][0] < 2000:          # the hill beside the lodge: a close-up as far as its other side
        d, e = model.ray(dem, lon, lat, p['b'], p['d']); k = d <= 270; p['near'] = [[round(a, 1), round(b / 10, 2)] for a, b in LineString(np.c_[d[k], e[k] * 10]).simplify(.8).coords]
json.dump(D, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); os.remove(path[:-4] + 'svg')          # pictures.py makes the drawing
seen = [p['n'] for p in D['peaks'] if p['k'] in ('skyline', 'visible')]; print(len(D['peaks']), 'summits; in view:', ', '.join(seen)); print({p['n']: p['f'] for p in D['peaks'] if p['n'] in ('Peak 1', 'Peak 4', 'Tenmile Peak')})
