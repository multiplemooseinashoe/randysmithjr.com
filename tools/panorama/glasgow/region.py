"""10 m ground from the public lidar terrain tiles, and Copernicus GLO-30, on one British National Grid array each."""
import re,os,sys,math,numpy as np,rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',GDAL_HTTP_RETRY_DELAY='2',CPL_VSIL_CURL_CHUNK_SIZE='524288',GDAL_CACHEMAX='512')
E0,N1,W,H=134000,790000,24600,24600; C=10
OFF={'NS':(200,600),'NN':(200,700),'NO':(300,700),'NT':(300,600),'NR':(100,600),'NM':(100,700),'NX':(200,500),'NY':(300,500)}
def tiles(kind,far):
    out=[]
    for p,lim in (('nat',far),('p1',far),('p2',far),('p3',far),('p4',far),('p6',far),('p5',far)):
        for l in open(f'{p}.{kind}'):
            k,s=l.split(); m=re.search(r'/([A-Z]{2})(\d+)(N[EW]|S[EW])?_',k)
            if not m or m[1] not in OFF or not k.endswith('.tif'): continue
            n=len(m[2])//2; c=100/10**n; e=OFF[m[1]][0]+int(m[2][:n])*c+c/2; nn=OFF[m[1]][1]+int(m[2][n:])*c+c/2
            d=math.hypot(e-256.9,nn-666.6)
            if d<lim and int(s)>30000: out.append((p,k,d))
    return out
def one(a):
    p,k=a
    for t in range(3):
        try:
            u='https://srsp-open-data.s3.eu-west-2.amazonaws.com/'+k; whole=p in('p1','p2','nat')
            if whole:
                import urllib.request
                mem=rasterio.MemoryFile(urllib.request.urlopen(u,timeout=60).read()); src=mem.open()
            else: src=rasterio.open('/vsicurl/'+u)
            with src as s:
                b=s.bounds; x0=round(b.left/C); y1=round(b.top/C); w=round((b.right-b.left)/C); h=round((b.top-b.bottom)/C)
                # over a read at 2-4 m so that the 10 m mean is a real mean
                f=5 if whole else 2
                if s.overviews(1): z=s.read(1,out_shape=(h*f,w*f),masked=True,resampling=Resampling.nearest)
                else: z=s.read(1,masked=True); z=z[:h*10,:w*10]; f=10
                z=np.where(np.ma.getmaskarray(z)|(z.data<-50)|(z.data>1400),np.nan,z.data).astype(np.float32)
                if z.shape!=(h*f,w*f): q=np.full((h*f,w*f),np.nan,np.float32); q[:z.shape[0],:z.shape[1]]=z; z=q
                z=z.reshape(h,f,w,f); n=(~np.isnan(z)).sum((1,3)); m=np.nansum(z,(1,3))/np.maximum(n,1)
                return p,k,x0-E0//C,N1//C-y1,np.where(n>=f*f*.5,m,np.nan).astype(np.float32)
        except Exception as e: err=e
    return p,k,0,0,str(err)
if __name__=='__main__':
    T=[t for t in tiles('dtm',float(sys.argv[1]))]; print(len(T),flush=True)
    L=np.lib.format.open_memmap('lidar10.npy','w+',np.float32,(H,W)); L[:]=np.nan
    S=np.zeros((H,W),np.uint8); num={'nat':7,'p1':1,'p2':2,'p3':3,'p4':4,'p5':5,'p6':6}
    with ThreadPoolExecutor(int(sys.argv[2])) as ex:
        for i,(p,k,x,y,z) in enumerate(ex.map(one,[(p,k) for p,k,_ in T])):
            if isinstance(z,str): print('FAIL',k,z,flush=True); continue
            y0,x0=max(0,-y),max(0,-x); z=z[y0:,x0:]; y,x=max(y,0),max(x,0)
            v=L[y:y+z.shape[0],x:x+z.shape[1]]; z=z[:v.shape[0],:v.shape[1]]; m=~np.isnan(z); v[m]=z[m]; S[y:y+z.shape[0],x:x+z.shape[1]][m]=num[p]
            if i%50==0: print(i,flush=True)
    L.flush(); np.save('lidar10src.npy',S); print('done',np.mean(S>0))
