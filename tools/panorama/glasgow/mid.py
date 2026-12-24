"""2 m surface (highest return) out to 15 km and more: E 236000-278000, N 646000-688000. Later surveys win except inside 2021's own coverage gaps."""
import re,numpy as np,rasterio,math
from concurrent.futures import ThreadPoolExecutor
from region import OFF
import warnings; warnings.simplefilter('ignore')
W0,N1,S=236000,688000,21000
A=np.lib.format.open_memmap('dsm2.npy','w+',np.float32,(S,S)); A[:]=np.nan
T=[]
for p in('p1','p2','p3','p4','p6','p5'):
    for l in open(p+'.dsm'):
        k,s=l.split(); m=re.search(r'/([A-Z]{2})(\d+)(N[EW]|S[EW])?_',k)
        if not m or m[1] not in OFF or not k.endswith('.tif'): continue
        e=(OFF[m[1]][0]+int(m[2][0])*10)*1000; n=(OFF[m[1]][1]+int(m[2][1])*10)*1000; w=10000
        if m[3]: w=5000; e+=5000*(m[3][1]=='E'); n+=5000*(m[3][0]=='N')
        # nearest and only what the 15 km circle needs
        dx=max(e-256895,256895-e-w,0); dy=max(n-666583,666583-n-w,0)
        if math.hypot(dx,dy)<15100 and int(s)>30000: T.append((p,k,int(s)))
print(len(T),sum(t[2] for t in T)/1e9,flush=True)
def one(t):
    p,k,_=t
    try:
        import urllib.request
        u='https://srsp-open-data.s3.eu-west-2.amazonaws.com/'+k
        if p in('p1','p2'):
            with rasterio.MemoryFile(urllib.request.urlopen(u,timeout=60).read()) as mem,mem.open() as s: b=s.bounds; z=s.read(1,masked=True); f=2
        else:
            with rasterio.open('/vsicurl/'+u) as s: b=s.bounds; z=s.read(1,masked=True,out_shape=(s.height//2,s.width//2)); f=2
        z=np.where(np.ma.getmaskarray(z)|(z.data<-50),np.nan,z.data).astype(np.float32); h,w=z.shape[0]//f*f,z.shape[1]//f*f
        return k,round((b.left-W0)/2),round((N1-b.top)/2),np.nanmax(z[:h,:w].reshape(h//f,f,w//f,f),(1,3))
    except Exception as e: return k,0,0,str(e)
with ThreadPoolExecutor(6) as ex:
    for i,(k,x,y,z) in enumerate(ex.map(one,T)):
        if isinstance(z,str): print('FAIL',k,z,flush=True); continue
        y0,x0=max(0,-y),max(0,-x); z=z[y0:,x0:]; y,x=max(0,y),max(0,x); v=A[y:y+z.shape[0],x:x+z.shape[1]]; z=z[:v.shape[0],:v.shape[1]]; m=~np.isnan(z); v[m]=z[m]
        if i%10==0: print(i,flush=True)
A.flush(); g=np.hypot(*np.meshgrid((np.arange(0,S,10)+.5)*2+W0-256895,N1-(np.arange(0,S,10)+.5)*2-666583))<15000; print('done, missing in 15 km',np.isnan(A[::10,::10][g]).mean())
