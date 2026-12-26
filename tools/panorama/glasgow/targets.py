"""Every named hill, landmark and district, each traced twice: over bare ground, and over trees and buildings."""
import os
os.environ['NUMBA_NUM_THREADS']='1'
import json,pickle,re,unicodedata,time,sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from glasgow import *
P=json.load(open('peaks.json')); O=json.load(open('osnames.json')); M=pickle.load(open('marks.pkl','rb'))['L']
plain=lambda s:re.sub(r'[^a-z0-9 ]','',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower()).strip()
nice=lambda s:s.replace("'",'’')
def climb(g,E,N,reach):
    j,i=int((E-134000)//10),int((790000-N)//10); r=int(reach//10); w=np.array(g.z[i-r:i+r+1,j-r:j+r+1]); a,b=np.unravel_index(w.argmax(),w.shape); return 134000+(j-r+b+.5)*10,790000-(i-r+a+.5)*10,float(w[a,b]),a in(0,2*r) or b in(0,2*r)
def hills():
    G=load(); H=[o for o in O if o['t'] in('Hill Or Mountain','Hill Or Mountain Ranges')]; X=np.array([[o['E'],o['N']] for o in H]); used=set(); out=[]
    for p in P:
        if p['cls'] not in('peak','hill') or not p['n'] or not p['ele'] or p['t']!='Point': continue
        E,N=TO.transform(*p['ll']); d=np.hypot(E-EYE_EN[0],N-EYE_EN[1])
        if not 1500<d<119000: continue
        e,n,z,edge=climb(G['reg'],E,N,80); near=np.flatnonzero(np.hypot(X[:,0]-E,X[:,1]-N)<450)
        names=[p['n']]+[v for _,v in (p['alt'] or [])if _ in('gd','en')]+[r['value'] for r in(p['rules'] or [])]; pl={plain(x) for n_ in names for x in re.split(r'[()\[\]/;]',n_) if plain(x)}
        m=[H[k] for k in near if plain(H[k]['n']) in pl or H[k]['n2'] and plain(H[k]['n2']) in pl or any(plain(H[k]['n']) in q or q in plain(H[k]['n']) for q in pl if len(q)>5)]
        o=min(m,key=lambda q:np.hypot(q['E']-E,q['N']-N)) if m else None
        if not o: continue                                  # both sources have to agree on what's there
        if o['id'] in used: continue
        used.add(o['id']); ele=float(p['ele']); ok=-6<ele-z<(22 if d>70000 else 16) and not edge
        gd=[v for l,v in(p['alt'] or []) if l=='gd']; al=' '.join(dict.fromkeys([*names,o['n2'] or '',*gd]))
        out.append(dict(kind='hill',key=o['id'].replace('osgb4000000',''),n=nice(o['n']),al=al,E=E,N=N,z=ele,grid=z,ok=bool(ok),gd=gd[0] if gd and plain(gd[0])!=plain(o['n']) else None,big=(p['tags'] or {}).get('munro')=='yes'))
    return out
def section(d,e,eye_ground,L,z):
    from shapely import LineString
    d=np.r_[0,d,L]; e=np.r_[eye_ground,e,z]; drop=K_AIR*d*d/(2*R); q=np.array(LineString(np.c_[d/L*1000,(e-drop)/max(60,np.ptp(e-drop))*330]).simplify(1.6).coords); k=np.unique(np.searchsorted(d/L*1000,q[:,0]-1e-9)); return [[int(round(d[i])),round(float(e[i]),1) if d[i]<3000 else int(round(e[i]))] for i in k]
G=None
def judge(t):
    global G
    G=G or load(); r={}; top={'hill':250.,'landmark':max(60.,t.get('foot',60)),'place':60.}[t['kind']]
    for name,surf in(('g',False),('s',True)):
        s=sight(G,t['E'],t['N'],t['z'],surf,top=top); 
        if s['status']=='missing': r[name]=dict(k='unknown'); continue
        flips=[]
        if abs(s['margin'])<.45:
         for h,k,dz,de in((EYE-2,K_AIR,0,0),(EYE+2,K_AIR,0,0),(EYE,K_NONE,0,0),(EYE,K_AIR,-5 if t['kind']=='hill' else -2,0)):
             q=sight(G,t['E'],t['N'],t['z']+dz,surf,h,k,top=top,cache=s['ray']); flips.append(q['status']!=s['status'])
        if t['kind']=='hill' and abs(s['margin'])<.2:       # move the top by one source cell each way
            for a,b in((50,0),(-50,0),(0,50),(0,-50)): flips.append(sight(G,t['E']+a,t['N']+b,t['z'],surf,top=top)['status']!=s['status'])
        d,e,X,Y=s['ray']; a=tilt(e,d); m=(d>OWN)&(d<s['d']-top); far=(d<min(s['d']*.93,s['d']-600)); w=float(a[m&far].max()) if (m&far).any() else -89.
        r[name]=dict(k='blocked' if s['status']=='blocked' else 'clear',unsure=any(flips),why=[i for i,f in enumerate(flips) if f],margin=round(s['margin'],3),show=0 if w<-80 else round(float(np.tan(np.radians(s['a']))-np.tan(np.radians(w)))*s['d']),f=s['block'] if s['status']=='blocked' else None,w=(lambda i:dict(E=float(X[i]),N=float(Y[i]),d=round(float(d[i])),z=round(float(e[i]),1),a=round(float(a[i]),3)))(int(np.flatnonzero(m&far)[a[m&far].argmax()])) if (m&far).any() else None)
        if s['first'] or t.get('sec'): pass
        r[name]['p']=(d,e)
    t=dict(t,b=s['b'],d=s['d'],a=s['a'],r=r); return t
if __name__=='__main__':
    t0=time.time(); H=hills(); print('hills',len(H),sum(h['ok'] for h in H),time.time()-t0)
    T=H+[dict(kind='landmark',key=m['key'],n=m['n'],al=m['al'],E=m['E'],N=m['N'],z=m['z'],ok=True,foot=min(300,float(np.radians(m['wide'])*m['d'])*.75),hits=m['hits'],cE=m['cE'],cN=m['cN']) for m in M]
    out=[]
    with ProcessPoolExecutor(4,mp_context=__import__('multiprocessing').get_context('spawn')) as ex:
        for r in ex.map(judge,T,chunksize=20):
            c=any(v.get('k')=='clear' or v.get('unsure') for v in r['r'].values()); r['keep']=c or r['kind']!='hill' or r['z']>=880 or r['d']<20000 and r['z']>200 or r['d']<70000 and r['z']>700 or r['n'] in ('Conic Hill','Loudoun Hill','Arthur’s Seat','Ben Vrackie','Ailsa Craig')
            for v in r['r'].values():
                if 'p' in v:
                    d,e=v.pop('p')
                    if r['keep']: m=d<r['d']; v['p']=section(d[m],e[m],42.0,r['d'],r['z'])
            out.append(r)
    pickle.dump(out,open('targets.pkl','wb')); print(len(out),time.time()-t0)
    from collections import Counter
    print(Counter((r['kind'],r['r']['g']['k'],r['r']['g'].get('unsure'),r['r']['s']['k'],r['r']['s'].get('unsure')) for r in out))
    for r in sorted(out,key=lambda r:r['b']):
        if r['kind']=='landmark' or r['r']['g']['k']=='clear': print(r['kind'][0],r['n'],round(r['b'],1),round(r['d']/1000,1),round(r['z']),round(r['a'],2),'ok' if r['ok'] else 'CHECK',*[f"{k}:{v['k'][:2]}{'?' if v.get('unsure') else ''} show{v.get('show')}" for k,v in r['r'].items()])
