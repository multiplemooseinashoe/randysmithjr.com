"""Bare ground: distance bands, ridgelines and slope strokes, all the way round."""
import sys,numpy as np,pickle,time
from numba import njit,prange
sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from glasgow import *
LOW,HIGH,ROW=-18.,2.,.01
EDGES=np.array([0,3.5,6,8.5,11,13.5,16.5,20,25,31,38,46,56,70,90,120])*1e3
@njit(cache=True,parallel=True)
def walk(EN,NN,node,g1,reg,D,h,k,own,edges,low,row,rows,ms):
    A=EN.shape[0]; nb=len(edges)-1; band=np.full((nb,A),np.nan); surf=np.full((rows,A),np.nan,np.float32); sil=np.full((A,ms,3),np.nan); cnt=np.zeros(A,np.int32); miss=np.zeros(A,np.int32)
    for a in prange(A):
        m=-90.; dv=0.; q=0; b=0
        for s in range(len(D)):
            d=D[s]
            if d<own: continue
            u=d/node; i=int(u); u-=i; e=EN[a,i]*(1-u)+EN[a,i+1]*u; n=NN[a,i]*(1-u)+NN[a,i+1]*u
            z=bil(g1,e-250000-.5,670000-n-.5) if d<3000 else bil(reg,(e-134000)/10-.5,(790000-n)/10-.5)
            if np.isnan(z): miss[a]+=1; continue
            x=np.degrees(np.arctan2(z-h-k*d*d/(2*6371000.),d))
            while d>edges[b+1] and b<nb-1: b+=1
            if not x<=band[b,a]: band[b,a]=x
            if x>m:
                if d>3000 and d-dv>25 and d-dv>.004*d and q<ms: sil[a,q,0]=m; sil[a,q,1]=dv; sil[a,q,2]=d-dv; q+=1
                for r in range(max(0,int(np.ceil((m-low)/row))),min(rows,int(np.floor((x-low)/row))+1)): surf[r,a]=d
                m=x; dv=d
        if q<ms: sil[a,q,0]=m; sil[a,q,1]=dv; sil[a,q,2]=1e9; q+=1
        cnt[a]=q
    return band,surf,sil,cnt,miss
if __name__=='__main__':
    t=time.time(); G=load(); b=np.arange(18000)*.02; E,N=nodes(b); band,surf,sil,cnt,miss=walk(E,N,NODE,np.array(G['ground1'].z),np.array(G['reg'].z),steps(RANGE),EYE,K_AIR,OWN,EDGES,LOW,ROW,int((HIGH-LOW)/ROW),160)
    print(time.time()-t,'missing',miss.sum(),'max',np.nanmax(band),'lines per bearing',cnt.max())
    import drawing as D; L=D.ridgelines(b,sil,cnt,.12); L=[l for l in L if np.median(l[:,2])>3400]; print(len(L),time.time()-t)
    np.savez('land.npz',band=band,surf=surf[int((-1.5-LOW)/ROW):]); pickle.dump(L,open('ridges.pkl','wb'))
