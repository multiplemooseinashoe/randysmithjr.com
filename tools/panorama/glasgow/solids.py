"""Heights for every visible building from the 2021 survey, chimneys and tree crowns, saved for drawing."""
import numpy as np,pickle,rasterio,shapely,time,warnings
from scipy import ndimage as nd
from glasgow import *
warnings.simplefilter('ignore'); t0=time.time()
B=pickle.load(open('bld.pkl','rb')); hits=np.load('vis.npz')['hits']; s1=np.load('dsm1.npy',mmap_mode='r'); g1=np.load('dtm1.npy',mmap_mode='r'); id1=np.load('id1.npy',mmap_mode='r')
near=np.flatnonzero((B['d']<3300)&(hits[1:]>2)); print(len(near)); lab=np.array(id1); obj=nd.find_objects(lab)
out=[]
for i in near:
    o=obj[i]
    if o is None: continue
    m=lab[o]==i+1; s=np.array(s1[o])[m]; g=np.array(g1[o])[m]
    if len(s)<6: continue
    if len(s)>40:
        inner=nd.binary_erosion(m); 
        if inner.sum()>12: s_in=np.array(s1[o])[inner]
        else: s_in=s
    else: s_in=s
    z=float(np.percentile(g,20)); lo,mid,hi,top=np.percentile(s_in,(12,50,88,99.5)); 
    if hi-z<1.8: continue
    out.append(dict(i=int(i),z=z,lo=float(lo),mid=float(mid),hi=float(hi),top=float(top)))
print(len(out),time.time()-t0)
# chimneys and small roof features from the half-metre grid, near the tower
E0,N0=EYE_EN; H=1700; ds=rasterio.open('tif/NS56NE_50CM_DSM_PHASE5.tif'); x0,y1=int(max(255000,E0-H)),int(min(670000,N0+H)); x1,y0=int(min(260000,E0+H)),int(max(665000,N0-H))
from rasterio.windows import from_bounds
z=ds.read(1,window=from_bounds(x0,y0,x1,y1,ds.transform)); idh=np.repeat(np.repeat(lab[670000-y1:670000-y0,x0-250000:x1-250000],2,0),2,1); print(z.shape,idh.shape)
r=4; yy,xx=np.mgrid[-r:r+1,-r:r+1]; disk=np.hypot(yy,xx)<=r-.4
op=nd.grey_opening(z,footprint=disk); th=(z-op>1.15)&(idh>0); L,n=nd.label(th,np.ones((3,3))); print('bumps',n)
ch=[]; O=nd.find_objects(L)
for k,o in enumerate(O):
    m=L[o]==k+1; c=m.sum()
    if c<3 or c>70: continue
    q=np.argwhere(m); y=y1-(o[0].start+q[:,0]+.5)*.5; x=x0+(o[1].start+q[:,1]+.5)*.5
    p=shapely.MultiPoint(np.c_[x,y]).buffer(.28).minimum_rotated_rectangle; w=np.array(p.exterior.coords)[:4]
    e=sorted([np.hypot(*(w[1]-w[0])),np.hypot(*(w[2]-w[1]))])
    if e[0]>2.2 or e[1]>9 or c*.25/p.area<.45: continue
    zz=z[o][m]; b=op[o][m]; ch.append((int(np.bincount(idh[o][m]).argmax())-1,w.round(2),float(np.median(b)),float(np.percentile(zz,75))))
print('chimneys',len(ch),time.time()-t0)
# tree crowns within 1700 m that can be seen
v1=np.load('v1.npy',mmap_mode='r'); R=1750; a,b,c,d=int(670000-N0-R),int(670000-N0+R),int(E0-250000-R),int(E0-250000+R); a=max(a,0)
S=np.array(s1[a:b,c:d]); Gd=np.array(g1[a:b,c:d]); I=lab[a:b,c:d]; C=np.where(I>0,0,S-Gd); C=nd.gaussian_filter(np.where(C>2.5,C,0),.7); mx=nd.maximum_filter(C,5); pk=(C==mx)&(C>3.2); seen=nd.maximum_filter((np.array(v1[a:b,c:d])==1).astype(np.uint8),5)>0
py,px=np.nonzero(pk&seen); E,N=c+px+.5+250000,670000-(a+py+.5); h=S[py,px]-Gd[py,px]; rad=np.clip(.16*h+.9,1.6,4.6); keep=(h<38)
T=np.c_[E,N,S[py,px],Gd[py,px],rad][keep]; print('crowns',len(T),time.time()-t0)
pickle.dump(dict(b=out,ch=ch,trees=T),open('solids.pkl','wb'))
