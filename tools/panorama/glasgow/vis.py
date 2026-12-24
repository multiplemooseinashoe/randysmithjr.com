"""Walk every bearing over the city surface once: which buildings and which tree cells can be seen, and the skyline with and without them."""
import numpy as np,time
from numba import njit,prange
from glasgow import *
LOW=-18.5
@njit(cache=True,parallel=True)
def walk(EN,NN,node,s1,g1,i1,s2,i2,reg,D,h,k,own,low,nb,v1,v2):
    A=EN.shape[0]; sky=np.full((2,A),-99.); far=np.zeros((2,A)); by=np.zeros(A,np.int8); hits=np.zeros((4,nb),np.int32)
    for a in prange(A):
        m=low; mg=-99.; t=a%4
        for q in range(len(D)):
            d=D[q]; u=d/node; i=int(u); u-=i; e=EN[a,i]*(1-u)+EN[a,i+1]*u; n=NN[a,i]*(1-u)+NN[a,i+1]*u; bid=0; dr=k*d*d/(2*6371000.); z=np.nan; g=np.nan; w=0
            if d<3000:
                r,c=int(670000-n),int(e-250000); z=s1[r,c]; g=g1[r,c]; bid=i1[r,c]; w=1
            elif d<15000:
                r,c=int((688000-n)/2),int((e-236000)/2); z=s2[r,c]; bid=i2[r,c]; g=bil(reg,(e-134000)/10-.5,(790000-n)/10-.5); w=2
                if np.isnan(z): z=g
            else: g=bil(reg,(e-134000)/10-.5,(790000-n)/10-.5); z=g
            if d>own or w==0:
                x=np.degrees(np.arctan2(z-h-dr,d))
                if x>sky[0,a]: sky[0,a]=x; far[0,a]=d; by[a]=0 if z-g<2 else (1 if bid else 2)
                if x>m:
                    m=x
                    if w==1:
                        if bid: hits[t,bid]+=1
                        elif z-g>2.5: v1[r,c]=1
                        else: v1[r,c]=2
                    elif w==2:
                        if bid: hits[t,bid]+=1
                        elif z-g>2.5: v2[r,c]=1
                        else: v2[r,c]=2
            x=np.degrees(np.arctan2(g-h-dr,d))
            if x>sky[1,a]: sky[1,a]=x; far[1,a]=d
    return sky,far,by,hits
if __name__=='__main__':
    G=load(); i1,i2=np.load('id1.npy'),np.load('id2.npy'); t=time.time(); b=np.arange(18000)*.02; E,N=nodes(b); D=steps(RANGE); print(len(D),time.time()-t)
    L=[np.array(G[x].z) for x in('surf1','ground1')]; s2=np.array(G['surf2'].z); reg=np.array(G['reg'].z); v1=np.zeros((10000,10000),np.uint8); v2=np.zeros((21000,21000),np.uint8)
    nb=int(max(i1.max(),i2.max()))+1; sky,far,by,hits=walk(E,N,NODE,L[0],L[1],i1,s2,i2,reg,D,EYE,K_AIR,OWN,LOW,nb,v1,v2); print(time.time()-t)
    # parallel += on shared rows is split four ways; good enough for "seen at all", and counts are only used to cull
    hits=hits.sum(0); np.savez('vis.npz',sky=sky,far=far,by=by,hits=hits); np.save('v1.npy',v1); np.save('v2.npy',v2)
    print('buildings seen',(hits>0).sum(),(hits>3).sum(),(hits>10).sum(),'trees',(v1==1).sum(),(v2==1).sum(),'ground',(v1==2).sum(),(v2==2).sum())
    for a in range(0,360,20): i=a*50; print(a,'surface',sky[0,i].round(2),round(far[0,i]),by[i],'ground',sky[1,i].round(2),round(far[1,i]))
    print('rim',(far[1]>119000).sum(),'surface skyline by',np.bincount(by))
