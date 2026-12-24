"""OS Terrain 50 (50 m posts) onto the 10 m array, by straight interpolation. Squares with no tile are sea."""
import zipfile,io,re,numpy as np
from scipy.ndimage import map_coordinates
E0,N1,W,H=134000,790000,24600,24600
Z=zipfile.ZipFile('os/t50.zip'); w0,n1=130000,800000; S=np.zeros((5100,5100),np.float32); have=np.zeros((51//2+1,51//2+1),bool); cnt=0
for n in Z.namelist():
    m=re.search(r'/([a-z]{2})(\d\d)_.*\.zip$',n)
    if not m: continue
    if m[1] not in('ns','nn','no','nt','nr','nm','nx','ny'): continue
    I=zipfile.ZipFile(io.BytesIO(Z.read(n))); a=[x for x in I.namelist() if x.endswith('.asc')][0]; t=I.read(a).decode().split('\n',5); h=dict((l.split()[0].lower(),float(l.split()[1])) for l in t[:5])
    z=np.array(t[5].split(),np.float32).reshape(200,200); c=int((h['xllcorner']-w0)/50); r=int((n1-h['yllcorner'])/50)-200
    if c<0 or r<0 or c+200>5100 or r+200>5100: continue
    S[r:r+200,c:c+200]=z; cnt+=1
print(cnt,h,S.max())
O=np.lib.format.open_memmap('os10.npy','w+',np.float32,(H,W))
x=(E0+(np.arange(W)+.5)*10-w0)/50-.5
for r in range(0,H,1000):
    y=(n1-(N1-(np.arange(r,min(H,r+1000))+.5)*10))/50-.5; O[r:r+1000]=map_coordinates(S,np.meshgrid(y,x,indexing='ij'),order=1,mode='nearest')
L=np.load('lidar10.npy',mmap_mode='r'); C=np.load('cop10.npy',mmap_mode='r'); G=np.lib.format.open_memmap('reg10.npy','r+'); d1=[];d2=[]
for r in range(0,H,2000):
    l,o,c=np.array(L[r:r+2000]),np.array(O[r:r+2000]),np.array(C[r:r+2000]); m=np.isnan(l); G[r:r+2000]=np.where(m,o,l); k=~m&(o>100); d1.append((o-l)[k][::50]); k=o>100; d2.append((c+.6-o)[k][::50])
G.flush()
for n,d in(('OS minus lidar',d1),('radar minus OS',d2)): print(n,np.nanpercentile(np.concatenate(d),[5,25,50,75,95]).round(2))
