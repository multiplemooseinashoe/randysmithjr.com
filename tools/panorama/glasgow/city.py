"""Surface and ground from the 2021 laser survey: 1 m within the four NS56 quarters, keeping the highest of each cell's returns for the surface."""
import numpy as np,rasterio
from concurrent.futures import ProcessPoolExecutor
def q(a):
    k,qd=a
    z=rasterio.open(f'tif/NS56{qd}_50CM_{k}_PHASE5.tif').read(1); z=np.where(z<-50,np.nan,z).reshape(5000,2,5000,2)
    import warnings; warnings.simplefilter('ignore'); return k,qd,(np.nanmax if k=='DSM' else np.nanmean)(z,(1,3)).astype(np.float32)
O={k:np.empty((10000,10000),np.float32) for k in('DSM','DTM')}
with ProcessPoolExecutor(3) as ex:
    for k,qd,z in ex.map(q,[(k,d) for k in O for d in('NE','NW','SE','SW')]): r=0 if qd[0]=='N' else 5000; c=0 if qd[1]=='W' else 5000; O[k][r:r+5000,c:c+5000]=z
for k in O: np.save(f'{k.lower()}1.npy',O[k]); print(k,np.isnan(O[k]).mean(),np.nanmin(O[k]),np.nanmax(O[k]))
