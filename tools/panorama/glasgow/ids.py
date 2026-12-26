"""Buildings on the survey grids: an id for every footprint, then its ground, eaves and ridge from the laser heights."""
import numpy as np,pyarrow.parquet as pq,shapely,pickle
from rasterio.features import rasterize
from rasterio.transform import from_origin
from glasgow import TO,EYE_EN
import sys
B=[]
for typ in('building','building_part'):
    t=pq.read_table(typ+'.pq').to_pylist()
    for r in t:
        if r['is_underground']: continue
        B.append((r,typ))
g=shapely.from_wkb([r['geometry'] for r,_ in B]); g=shapely.transform(g,lambda c:np.c_[TO.transform(c[:,0],c[:,1])]); 
g=np.array([max(x.geoms,key=lambda p:p.area) if x.geom_type=='MultiPolygon' else x for x in g],object)
c=shapely.centroid(g); d=np.hypot(shapely.get_x(c)-EYE_EN[0],shapely.get_y(c)-EYE_EN[1]); a=shapely.area(g)
k=(d<15000)&(a>8)&np.array([ty=='building' for _,ty in B]); print(k.sum())
G=g[k]; R=[r for (r,_),q in zip(B,k) if q]; pickle.dump(dict(g=G,d=d[k],name=[r['names'] and r['names']['primary'] for r in R],cls=[r.get('class') for r in R],shape=[r['roof_shape'] for r in R],h=[r['height'] for r in R],parts=[(r['building_id'],x) for (r,ty),x in zip(B,g) if ty=='building_part']),open('bld.pkl','wb'))
sh=lambda q:((x,i+1) for i,x in zip(np.flatnonzero(q),G[q]))
dd=d[k]; I1=rasterize(sh(dd<4500),(10000,10000),transform=from_origin(250000,670000,1,1),dtype=np.int32); np.save('id1.npy',I1)
I2=rasterize(sh(dd<15000),(21000,21000),transform=from_origin(236000,688000,2,2),dtype=np.int32); np.save('id2.npy',I2)
print((I1>0).mean(),(I2>0).mean())
