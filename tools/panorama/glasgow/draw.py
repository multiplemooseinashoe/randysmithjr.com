"""The artwork: 12 tiles of 30 degrees, each a land file and a city file. 200 units to the degree both ways, so nothing is stretched."""
import numpy as np,pickle,shapely,os,time,sys,warnings
from numba import njit,prange
from glasgow import *
warnings.simplefilter('ignore')
KU,LOW,HIGH=200,-18.,2.; OUT=os.environ.get('OUT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../panorama/data/glasgow-tower/'))
EDGES=np.array([0,3.5,6,8.5,11,13.5,16.5,20,25,31,38,46,56,70,90,120])
rgb=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],float); css=lambda c:'#%02x%02x%02x'%tuple(int(round(v)) for v in c); mix=lambda p,q,t:p+(q-p)*t
INK,PAPER=rgb('#16301F'),rgb('#F5F2E8')
TONES=[(0,rgb('#b3c0b1')),(4,rgb('#a9b8ab')),(7,rgb('#9bafa4')),(10,rgb('#7b958a')),(17,rgb('#7f9894')),(26,rgb('#8ca2a8')),(40,rgb('#a1b2bb')),(60,rgb('#b5c2c8')),(120,rgb('#cfd7d6'))]
def tone(km):
    for(x,c),(y,e) in zip(TONES,TONES[1:]):
        if km<=y: return mix(c,e,(km-x)/(y-x))
    return TONES[-1][1]
def pts(q,closed=False,tol=0):
    """q in units, as a compact path"""
    q=np.asarray(q)
    if tol and len(q)>2: q=np.array(shapely.LineString(q).simplify(tol).coords)
    q=np.rint(q).astype(int); d=np.diff(q,axis=0); d=d[(d!=0).any(1)]
    if not len(d) or closed and len(d)<2: return ''
    return f'M{q[0][0]} {q[0][1]}l'.replace(' -','-')+' '.join(f'{a} {b}' for a,b in d).replace(' -','-')+('z' if closed else '')
U=lambda b,a:np.c_[np.asarray(b)*KU,(HIGH-np.asarray(a))*KU]
LO0=LON
CX,CY=EYE_EN
# bearing from the spire to a grid position: grid north to true north. Exact at the nodes, and linear between
_b=np.arange(0,360.5,.5); 
def conv(E,N):
    """true bearing and distance of grid points"""
    E,N=np.atleast_1d(E),np.atleast_1d(N); lo,la=BACK.transform(E,N); b,_,d=GEOD.inv(np.full(len(lo),LON),np.full(len(lo),LAT),lo,la); return b%360,d
def around(b,ref): return ref+(b-ref+180)%360-180
class Tiles:
    def __init__(s): s.t=[[] for _ in range(12)]
    def add(s,cls,q,closed=True,tol=0,wrap=True):
        """q: array of bearing, angle; bearings may run past 0 or 360"""
        q=np.asarray(q); lo,hi=q[:,0].min(),q[:,0].max()
        for k in range(int(np.floor((lo-.05)/30)),int(np.floor((hi+.05)/30))+1):
            p=pts(np.c_[(q[:,0]-k*30)*KU,(HIGH-q[:,1])*KU],closed,tol)
            if p: s.t[k%12].append((cls,p))
    def curve(s,cls,start,q):
        """a closed outline of quadratic curves: q is rows of control point and end point, all bearing and angle"""
        q=np.asarray(q,float); X=np.r_[start[0],q[:,0],q[:,2]]; f=lambda b,a,k:(int(round((b-k*30)*KU)),int(round((HIGH-a)*KU)))
        for k in range(int(np.floor((X.min()-.05)/30)),int(np.floor((X.max()+.05)/30))+1):
            x,y=f(*start,k); o=[f'M{x} {y}q']
            for cx,cy,ex,ey in q:
                (c,d),(e,g)=f(cx,cy,k),f(ex,ey,k); o.append(f'{c-x} {d-y} {e-x} {g-y}'); x,y=e,g
            s.t[k%12].append((cls,(o[0]+' '.join(o[1:])).replace(' -','-')+('' if cls[0]=='y' else 'z')))
    def text(s,k):
        """neighbours of one class share a path when nothing sits between them"""
        o=[];last=None
        for c,p in s.t[k]:
            if c==last and c[0] not in 'wtuvkeg': o[-1].append(p)
            else: o.append([c,p]); last=c
        return ''.join(f'<path class="{x[0]}" d="{"".join(x[1:])}"/>' for x in o)
def save(name,tiles,style,defs=''):
    os.makedirs(OUT,exist_ok=True); tot=0
    for k in range(12):
        s=f'<svg xmlns="http://www.w3.org/2000/svg" width="6000" height="{int((HIGH-LOW)*KU)}" viewBox="0 0 6000 {int((HIGH-LOW)*KU)}" preserveAspectRatio="none"><style>path{{vector-effect:non-scaling-stroke;stroke-linejoin:round}}{style}</style>{defs}{tiles.text(k)}</svg>'
        open(f'{OUT}{name}-{k*30:03d}.svg','w').write(s); tot+=len(s)
    print(name,tot//1024,'KB')

def land():
    Z=np.load('land.npz'); band=Z['band']; surf=Z['surf']; ridges=pickle.load(open('ridges.pkl','rb')); n=len(EDGES)-1; b=np.arange(18001)*.02; T=Tiles(); G=load(); st=[]
    which=lambda d:min(n-1,max(0,int(np.searchsorted(EDGES,d/1e3))-1)); by=[[] for _ in range(n)]
    for l in ridges: by[which(np.median(l[:,2]))].append(l)
    # strokes down the shaded slopes
    rng=np.random.default_rng(7); reg=G['reg']; step=.09; nx,ny=int(360/step),int(3.4/(step/2.2)); S=[[] for _ in range(n)]
    x=(np.repeat(np.arange(nx),ny)+rng.random(nx*ny))*step; y=-1.5+(np.tile(np.arange(ny),nx)+rng.random(nx*ny))*step/2.2
    d=surf[np.clip(((y+1.5)/.01).astype(int),0,surf.shape[0]-1),np.minimum((x/.02).astype(int),17999)]; ok=~np.isnan(d)&(d>9000)&(d<75000); x,y,d=x[ok],y[ok],d[ok]
    lo,la,_=GEOD.fwd(np.full(len(x),LON),np.full(len(x),LAT),x,d); E,N=TO.transform(lo,la); w=np.clip(d*.0012,25,90)
    zx=(at(reg,E+w,N)-at(reg,E-w,N))/(2*w); zy=(at(reg,E,N+w)-at(reg,E,N-w))/(2*w); sl=np.hypot(zx,zy)+1e-9; se=np.radians(38); sa=np.radians(190); lit=(-zx*np.sin(sa)*np.cos(se)-zy*np.cos(sa)*np.cos(se)+np.sin(se))/np.sqrt(1+sl**2)
    s=np.clip((.66-lit)/.5,0,1)*np.clip((sl-.10)/.25,0,1); k=rng.random(len(s))<s*1.1; L=d*np.radians(.07+.12*s); e2,n2=E-zx/sl*L,N-zy/sl*L; z2=at(reg,e2,n2); b2,d2=conv(e2,n2); a2=tilt(z2,d2)
    b2=around(b2,x); m=k&(abs(b2-x)<.4)&(abs(d2-d)<.2*d)
    # the end must be visible too
    r2=((a2+1.5)/.01).astype(int); good=(r2>0)&(r2<surf.shape[0]); g=np.zeros(len(m),bool); g[good]=np.abs(surf[r2[good],((b2[good]%360)/.02).astype(int)%18000]-d2[good])<.08*d2[good]; m&=g
    for i in np.flatnonzero(m): S[which(d[i])].append(np.array([[x[i],y[i]],[b2[i],a2[i]]]))
    print('strokes',m.sum())
    for i in reversed(range(n)):
        v=np.where(np.isnan(band[i]),LOW-1,np.maximum(band[i],LOW-1)); v=np.r_[v,v[0]]; T.t[0]
        for k in range(12):
            j=slice(k*1500,k*1500+1501); q=np.r_[[[k*30-.1,LOW-.5]],[[k*30-.1,v[j][0]]],np.c_[b[j],v[j]],[[k*30+30.1,v[j][-1]]],[[k*30+30.1,LOW-.5]]]
            T.t[k].append((f'f{i}',pts(np.c_[(q[:,0]-k*30)*KU,(HIGH-q[:,1])*KU],True,.7)))
        c=tone((EDGES[i]+EDGES[i+1])/2); st.append(f'.f{i}{{fill:{css(c)}}}.r{i}{{stroke:{css(mix(c,INK,.42))}}}.a{i}{{stroke:{css(mix(c,INK,.38))}}}.b{i}{{stroke:{css(mix(c,INK,.72 if i<9 else .55))}}}')
        for p in S[i]: T.add(f'r r{i}',p,False)
        for big in(0,1):
            for l in by[i]:
                if (np.median(l[:,3])>.05*np.median(l[:,2]))==bool(big): T.add(f'{"b" if big else "a"} {"b" if big else "a"}{i}',l[:,:2],False,.8)
        if i==0: water(T)
    save('land',T,'.r,.a,.b{fill:none}.r{stroke-width:.4;opacity:.8}.a{stroke-width:.5;opacity:.8}.b{stroke-width:.8}.wa{fill:#c9d6d6;stroke:#5d7a7c;stroke-width:.4}'+''.join(st)); return T

def water(T):
    G=load(); n=0
    for name,sub,cls,g in pickle.load(open('water.pkl','rb')):
        p=shapely.from_wkb(g)
        if 'Polygon' not in p.geom_type or sub in('spring',): continue
        for q in getattr(p,'geoms',[p]):
            q=shapely.transform(q,lambda c:np.c_[TO.transform(c[:,0],c[:,1])]); c=q.representative_point(); 
            if q.area<400 or q.distance(shapely.Point(CX,CY))>9000: continue
            q=q.intersection(shapely.Point(CX,CY).buffer(9000)); 
            for w in getattr(q,'geoms',[q]):
                if w.geom_type!='Polygon' or w.area<400: continue
                R=[]
                for ring in[w.exterior,*w.interiors]:
                    xy=np.array(ring.segmentize(25).coords); z=np.where(np.hypot(xy[:,0]-CX,xy[:,1]-CY)<3000,at(G['ground1'],xy[:,0],xy[:,1]),at(G['reg'],xy[:,0],xy[:,1])); R.append((xy,z))
                lev=float(np.percentile(R[0][1],15)); b,d=conv(*R[0][0].T); b=around(b,b[0])
                if np.ptp(b)>170: continue
                flat=np.ptp(np.percentile(R[0][1],(10,60)))<2.5; zz=np.full(len(d),lev) if flat else R[0][1]; a=tilt(zz,d)
                if a.max()<LOW: continue
                T.add('wa',np.c_[b,np.maximum(a,LOW-1)],True,.6); n+=1
    print('water',n)
if __name__=='__main__': t=time.time(); land(); print(time.time()-t)
