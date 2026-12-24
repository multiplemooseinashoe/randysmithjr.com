"""The skyline again from a different survey: the Copernicus radar terrain."""
import numpy as np; from glasgow import *
G=load(); C=np.load('cop10.npy',mmap_mode='r'); g=Grid(C,134000.,790000.,10.); d=np.arange(5000,RANGE,10.); a=np.arange(0,360,.1); E,N=nodes(a); x=np.arange(E.shape[1])*NODE; D=[]; A=[]
for i in range(len(a)):
    e,n=np.interp(d,x,E[i]),np.interp(d,x,N[i]); p=tilt(at(G['reg'],e,n),d); q=tilt(at(g,e,n)+.6,d); D.append(np.nanmax(q)-np.nanmax(p)); A.append(d[np.nanargmax(p)])
D=np.array(D); print('radar minus model, degrees: median %.3f, 5-95%% %.3f %.3f, abs p95 %.3f max %.3f'%(np.median(D),*np.percentile(D,(5,95)),np.percentile(abs(D),95),abs(D).max())); m=(a>=310)|(a<=10); print('north view',np.percentile(D[m],(5,50,95)).round(3)); i=3290; print('near Ben Lomond',D[i-5:i+6].round(3))
