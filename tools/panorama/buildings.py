"""Save the buildings between the museum and downtown as buildings.json in DEM_FOLDER, with a height for every part of each one.
Outlines, parts and roof shapes are OpenStreetMap's, by way of Overture Maps. Run surface.py once first: its points check the heights. Needs pyarrow.
Usage: python3 buildings.py DEM_FOLDER"""
import json, os, sys
import numpy as np, pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, shapely
from model import Dem
from pyproj import Transformer

RELEASE = 'overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/type='; BOX = (-105.016, 39.716, -104.943, 39.779)
USE = ['id', 'height', 'min_height', 'num_floors', 'roof_shape', 'roof_height', 'roof_direction', 'geometry', 'is_underground']
REGISTER = {(39.74357, 213), (39.74369, 203)}      # Wells Fargo Center, the "cash register": (north edge, height) of its two halves in the map, drawn here as one tower
# Its side view as the laser measured it: metres north of the south wall, and height. A tall curve, a step down, then a lower curve.
CROWN = [(0, 184), (.4, 189), (1, 193), (2, 196.3), (3, 198.2), (4, 199.6), (5, 200.8), (6, 201.7), (7, 202.4), (8, 203.1), (10, 204.2), (12, 205.1), (14, 205.6), (16, 206), (18.6, 206.1),
         (18.6, 195.4), (21, 195), (23, 194.4), (25, 193.6), (27, 192.5), (29, 190.9), (31, 188.5), (32.5, 185.5), (33.5, 181.5)]
FLOOR = 3.6      # metres to a floor, when that's all we have
# The Pinnacle at City Park South. The map gives it three more tall blocks (54.6, 42.7 and 40 metres) between and behind its two towers, where the laser finds roofs at about 18.
# Its towers step in toward the top, so they are built here from the laser: (x0, y0, x1, y1, bottom, top, rounded cap), in metres from HERE_ and above 1610 m.
HERE_ = 504026.9, 4399247.74, 1610.
PINNACLE = {'north': [(-7.6, 8.3, 33.6, 34.2, 0, 80, 0), (-5, 11, 34, 28.5, 80, 88.5, 0), (4, 9.5, 28, 33.5, 80, 94.2, .8)],
            'south': [(-35.7, -36, 1.5, -9.9, 0, 69, 0), (-34, -30.5, 2.5, -16, 69, 75.8, 0), (-27, -35.5, -5, -10.5, 69, 81.5, .8)]}
FALSE_BLOCKS = {54.6: 18., 42.7: 18., 40.0: 15.}


def correct(B):
    """The map's outlines, with the Pinnacle's towers as the laser measured them."""
    x, y, z = HERE_; out = []
    for b in B:
        c = np.array(b['g'], float).mean(0) - (x, y); near = np.hypot(*c) < 45 and not b.get('art')
        if near and b['h'] in FALSE_BLOCKS: b = dict(b, h=FALSE_BLOCKS[b['h']])
        if near and b['h'] in (91.7, 76.9):                                            # one box each on the map
            for x0, y0, x1, y1, m, h, cap in PINNACLE['north' if b['h'] > 90 else 'south']:
                out.append(dict(z=z, h=float(h), m=m, s='round' if cap else None, r=cap or None, d=None, art='pinnacle ' + ('north' if b['h'] > 90 else 'south'), g=[[round(x + u, 2), round(y + w, 2)] for u, w in ((x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0))]))
            continue
        out.append(b)
    return out


def fetch(kind, extra):
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'), tls_ca_file_path=os.environ.get('SSL_CERT_FILE')); f = pc.field
    q = (f('bbox', 'xmin') < BOX[2]) & (f('bbox', 'xmax') > BOX[0]) & (f('bbox', 'ymin') < BOX[3]) & (f('bbox', 'ymax') > BOX[1])
    return ds.dataset(RELEASE + kind + '/', filesystem=s3, format='parquet').to_table(filter=q, columns=USE + [extra]).to_pylist()


if __name__ == '__main__':
    D = sys.argv[1]; dem = Dem.load(D); P = np.load(os.path.join(D, 'points.npy')); to = Transformer.from_crs(4326, 26913, always_xy=True)
    P = P[P[:, 2] < 1900]; cell = lambda x, y: (np.floor(x / 10).astype(np.int64) * 1000003 + np.floor(y / 10).astype(np.int64)); c = cell(P[:, 0], P[:, 1]); o = np.argsort(c, kind='stable'); P, c = P[o], c[o]

    def roof(g):
        """The height of the points inside an outline, leaving out the odd mast."""
        x0, y0, x1, y1 = g.bounds; xs, ys = np.meshgrid(np.arange(x0 // 10, x1 // 10 + 1), np.arange(y0 // 10, y1 // 10 + 1)); k = (xs.astype(np.int64) * 1000003 + ys.astype(np.int64)).ravel()
        a, b = np.searchsorted(c, k), np.searchsorted(c, k + 1); i = np.concatenate([np.arange(s, e) for s, e in zip(a, b)]) if len(a) else np.array([], int); q = P[i]; q = q[shapely.contains_xy(g, q[:, 0], q[:, 1])]
        if len(q) < 4: return None
        mid, high = np.percentile(q[:, 2], (50, 90)); return float(mid if g.area < 400 and high - mid > 4 else high)      # a tree hangs over many a shed

    B, parts = fetch('building', 'has_parts'), {}
    for p in fetch('building_part', 'building_id'): parts.setdefault(p['building_id'], []).append(p)
    out, tower = [], []
    for b in B:
        if b['is_underground']: continue
        kids = [p for p in parts.get(b['id'], []) if p['height'] or p['num_floors']]; tall = max([p['height'] or p['num_floors'] * FLOOR for p in kids], default=0)
        if tall < .8 * (b['height'] or 0): kids = kids + [b]      # some towers have only their lower parts mapped
        for p in (kids if b['has_parts'] and tall else [b]):
            whole = shapely.from_wkb(p['geometry']); lon, lat = whole.centroid.coords[0]; z = dem.ground(lon, lat)
            if (round(whole.bounds[3], 5), p['height']) in REGISTER: tower.append((z, shapely.transform(whole, to.transform, interleaved=False))); continue
            for g in getattr(whole, 'geoms', [whole]):
                g = shapely.transform(g, to.transform, interleaved=False)
                if g.area < 4: continue
                h = p['height'] or (p['num_floors'] or 0) * FLOOR
                if p is b:                       # the laser's height, unless it says far less: dark glass roofs hardly show in it
                    r = roof(g); h = r - z if r and r - z > .6 * h and r - z > 2.5 else h or 5
                out.append(dict(z=round(z, 1), h=round(h, 1), m=p['min_height'] or 0, s=p['roof_shape'], r=p['roof_height'], d=p['roof_direction'], g=[[round(x, 2), round(y, 2)] for x, y in shapely.get_coordinates(g.simplify(.3).exterior)]))
    if tower:
        x0, _, x1, _ = shapely.unary_union([g for _, g in tower]).bounds; y0 = min(g.bounds[1] for _, g in tower) - 1
        out.append(dict(z=round(tower[0][0], 1), h=max(h for _, h in CROWN), m=0, s='side view', r=None, d=None, side=CROWN, g=[[round(x, 2), round(y, 2)] for x, y in ((x0, y0), (x1, y0), (x1, y0 + CROWN[-1][0]), (x0, y0 + CROWN[-1][0]))]))
    out = correct(out); json.dump(out, open(os.path.join(D, 'buildings.json'), 'w')); print(len(out), 'parts')
