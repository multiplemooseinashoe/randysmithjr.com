import numpy as np,rasterio,os
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from concurrent.futures import ThreadPoolExecutor
from region import E0,N1,W,H,C
A=np.lib.format.open_memmap('cop10.npy','w+',np.float32,(H,W)); A[:]=np.nan
def f(t):
    la,lo=t; n=f'Copernicus_DSM_COG_10_N{la:02d}_00_W{lo:03d}_00_DEM'
    try: s=rasterio.open(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif')
    except Exception as e: return n,'none'
    z=s.read(1); return n,z,s.transform,s.crs
import itertools
with ThreadPoolExecutor(8) as ex:
    R=list(ex.map(f,itertools.product(range(54,57),range(2,8))))
dst=from_origin(E0,N1,C,C)
for r in R:
    if len(r)==2: print(r); continue
    n,z,tf,crs=r; o=np.full((H,W),np.nan,np.float32)
    # bounding window of the tile
    from rasterio.warp import transform_bounds
    b=transform_bounds(crs,27700,tf.c,tf.f-1,tf.c+1,tf.f); x0=max(0,int((b[0]-E0)/C)-5); x1=min(W,int((b[2]-E0)/C)+5); y0=max(0,int((N1-b[3])/C)-5); y1=min(H,int((N1-b[1])/C)+5)
    if x1<=x0 or y1<=y0: continue
    q=np.full((y1-y0,x1-x0),np.nan,np.float32)
    reproject(z,q,src_transform=tf,src_crs=crs,dst_transform=from_origin(E0+x0*C,N1-y0*C,C,C),dst_crs=27700,resampling=Resampling.bilinear,dst_nodata=np.nan,num_threads=4)
    v=A[y0:y1,x0:x1]; m=np.isnan(v)&~np.isnan(q); v[m]=q[m]; print(n,flush=True)
print(np.isnan(A).mean())
