"""Mosaic the USGS 1/3 arc-second DEM for the panorama, in its native NAD83 grid (no resampling)."""
import numpy as np, rasterio, json, concurrent.futures as cf, sys
from rasterio.windows import Window
N=10800; W0,N0,W1,S1=-107.25,41.45,-104.80,38.00
B='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{t}/USGS_13_{t}.tif'
H,W=round((N0-S1)*N),round((W1-W0)*N)
D=np.lib.format.open_memmap('data/dem.npy','w+',np.float32,(H,W)); D[:]=np.nan
meta=[]
def job(t):
    out=[]
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=5,GDAL_HTTP_RETRY_DELAY=2,CPL_VSIL_CURL_CHUNK_SIZE=4194304):
        with rasterio.open(B.format(t=t)) as s:
            tf=s.transform; r0=round((N0-tf.f)*N); c0=round((tf.c-W0)*N)   # tile's top-left in mosaic cells
            off=((N0-tf.f)*N-r0,(tf.c-W0)*N-c0)
            a0,a1=max(0,-r0),min(s.height,H-r0); b0,b1=max(0,-c0),min(s.width,W-c0)
            for r in range(a0,a1,2048):
                h=min(2048,a1-r); a=s.read(1,window=Window(b0,r,b1-b0,h)); a=np.where(a==s.nodata,np.nan,a)
                v=D[r0+r:r0+r+h,c0+b0:c0+b1]; m=np.isnan(v); v[m]=a[m]
            return dict(tile=t,crs=str(s.crs),wkt=s.crs.to_wkt()[:60],nodata=s.nodata,cell_offset=off,tags=s.tags(),area=[b1-b0,a1-a0])
T=[f'n{a}w{o}' for a in(39,40,41,42) for o in(105,106,107,108)]
with cf.ThreadPoolExecutor(8) as e:
    for m in e.map(job,T): meta.append(m); print(m,flush=True)
D.flush(); json.dump(dict(west=W0,north=N0,cells_per_degree=N,shape=[H,W],tiles=meta),open('data/dem.json','w'),indent=1)
print('missing cells',int(np.isnan(D).sum()),np.nanmin(D),np.nanmax(D))
