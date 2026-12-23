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
    json.dump(out, open(os.path.join(D, 'buildings.json'), 'w')); print(len(out), 'parts')
