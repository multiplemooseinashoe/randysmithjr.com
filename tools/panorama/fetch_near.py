"""Save the USGS 1 m lidar terrain within 800 m of the City Park diamond, which also covers the museum, as near.npz, beside dem.npy.
The 10 m terrain rounds off the bank behind home plate, and that bank decides what you can see.
Usage: python3 fetch_near.py DEM_FOLDER"""
import json, os, sys
import numpy as np, rasterio
from pyproj import Transformer
from rasterio.merge import merge

B = '/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/CO_DRCOG_2020_B20/TIFF/USGS_1M_13_x50y{}_CO_DRCOG_2020_B20.tif'
lon, lat = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'viewpoints.json')))['city-park']['home_plate']
x, y = Transformer.from_crs(4269, 26913, always_xy=True).transform(lon, lat)
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
    src = [rasterio.open(B.format(n)) for n in (440, 441)]
    a, t = merge(src, bounds=(round(x) - 800, round(y) - 800, round(x) + 800, round(y) + 800), nodata=np.nan)
a = np.where(a[0] < -1000, np.nan, a[0]); assert not np.isnan(a).any()
np.savez(os.path.join(sys.argv[1], 'near.npz'), z=a.astype(np.float32), west=t.c, north=t.f)
print(a.shape, a.min(), a.max())
