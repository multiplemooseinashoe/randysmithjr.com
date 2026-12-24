"""The city file: far roofs and trees as layered outlines, then every nearer building, chimney and tree crown, back to front."""
from draw import *
LIGHT=np.radians(200)
RINGS=np.concatenate([np.geomspace(1500,3300,15),np.geomspace(3300,15000,34)[1:]])
SPLIT=3300
@njit(cache=True,parallel=True)
def rings(EN,NN,node,s1,g1,i1,s2,i2,reg,D,h,k,own,low,edges):
    A=EN.shape[0]; n=len(edges)-1; top=np.full((2,n,A),-99.); foot=np.full((2,n,A),99.)
    for a in prange(A):
        m=low
        for q in range(len(D)):
            d=D[q]
            if d>=edges[-1]: break
            u=d/node; i=int(u); u-=i; e=EN[a,i]*(1-u)+EN[a,i+1]*u; nn=NN[a,i]*(1-u)+NN[a,i+1]*u; dr=k*d*d/(2*6371000.)
            if d<3000: r,c=int(670000-nn),int(e-250000); z=s1[r,c]; g=g1[r,c]; b=i1[r,c]
            else:
                r,c=int((688000-nn)/2),int((e-236000)/2); z=s2[r,c]; b=i2[r,c]; g=bil(reg,(e-134000)/10-.5,(790000-nn)/10-.5)
                if np.isnan(z): z=g
            if d<=own: continue
            x=np.degrees(np.arctan2(z-h-dr,d))
            if x>m:
                m=x
                if d>edges[0] and z-g>2.2 and z-g<150:
                    j=0
                    while d>edges[j+1]: j+=1
                    t=0 if b else 1; f=np.degrees(np.arctan2(g-h-dr,d))
                    if x>top[t,j,a]: top[t,j,a]=x
                    if f<foot[t,j,a]: foot[t,j,a]=f
    return top,foot
# nine depths; each fades toward the hills behind it
DEP=np.array([0,500,750,1050,1500,2100,3300,5200,8000,15001])
def styles():
    s=''
    for i in range(len(DEP)-1):
        km=(DEP[i]+DEP[i+1])/2000; f=min(.86,.085*i+.028*km); T=lambda c:css(mix(rgb(c),tone(km),f)); ink=css(mix(INK,tone(km),min(.75,.05+.085*i)))
        s+=f'.w{i}{{stroke:{ink}}}'+''.join(f'.w{i}.{n}{{fill:{T(c)}}}' for n,c in(('p','#d3d8cc'),('q','#a5b2a8'),('s','#74867c'),('j','#5d7268'),('k','#455b51'),('l','#33483e'),('m','#bac4b9'),('h','#3d5247')))+f'.t{i}{{fill:{T("#2f5040")};stroke:{ink}}}'
    return s+'path{stroke-width:.35}.c{stroke-width:.3}'
dep=lambda d:int(np.searchsorted(DEP,d,side='right'))-1
def ringpts(g,z,ref):
    b,d=conv(g[:,0],g[:,1]); return around(b,ref),d
def building(T,r,g,ref,items):
    """walls, and a roof whose eaves and ridge are the survey's"""
    q=np.array(shapely.geometry.polygon.orient(g,1).exterior.coords)[:-1]; n=len(q)          # anticlockwise from above
    b,d=conv(q[:,0],q[:,1]); b=around(b,ref); D=float(np.hypot(*(np.array(g.representative_point().coords)[0]-[CX,CY]))); i=dep(D); z0,lo,hi,mid=r['z'],r['lo'],r['hi'],r['mid']
    pitched=1.6<hi-lo<8 and g.area/g.length<8.5; eave=(max(z0+2,min(lo+.2,hi-.8)) if pitched else mid if g.area<6000 else r['mid']); ridge=hi+.3
    P=[]; e=np.roll(q,-1,0)-q; ln=np.hypot(*e.T)+1e-9; out=np.c_[e[:,1],-e[:,0]]/ln[:,None]; sun=out[:,0]*np.sin(LIGHT)+out[:,1]*np.cos(LIGHT); facing=(out*(q-[CX,CY])).sum(1)<0; j=np.roll(np.arange(n),-1)
    A0,A1=tilt(np.full(n,z0),d),tilt(np.full(n,eave),d)
    tn=lambda s,k:k[0] if s>.35 else k[1] if s>-.35 else k[2]
    if not pitched and eave<EYE: P.append((1e9,'m',np.c_[b,A1]))
    if pitched:
        w=min(g.area/g.length*.96,(ridge-eave)/.45); bis=out+np.roll(out,1,0); L=(bis**2).sum(1); L=np.where(L<.5,.5,L); ins=q-bis*(2*w/L)[:,None]/1.0*.5*1.0
        b2,d2=conv(ins[:,0],ins[:,1]); b2=around(b2,ref); A2=tilt(np.full(n,ridge),d2)
        for k in range(n):
            f=np.array([[b[k],A1[k]],[b[j[k]],A1[j[k]]],[b2[j[k]],A2[j[k]]],[b2[k],A2[k]]]); P.append((d[k]+d[j[k]]+(0 if facing[k] else 60),tn(sun[k],'jkl'),f))
        P.sort(key=lambda p:-p[0])
        cap=np.c_[b2,A2]; h=len(P)//2
        if g.area/g.length*.96>w*1.15: P.insert(sum(p[0]>1e8 or p[0]>2*d.mean()+30 for p in P),(0,'j',cap))
    for k in np.argsort(-d):
        if facing[k]: P.append((0,tn(sun[k],'pqs'),np.array([[b[k],A0[k]],[b[k],A1[k]],[b[j[k]],A1[j[k]]],[b[j[k]],A0[j[k]]]])))
    items.append((D,[(f'w{i} {c}',f) for _,c,f in P if f[:,1].max()>LOW]))
def terraces(i,g,ref,items,S1,ID,step=None,fine=False):
    """A building the outline alone can't describe: slabs cut from the laser surface itself, one above another."""
    from rasterio.features import shapes; from rasterio.transform import from_origin; from scipy import ndimage as nd
    x0,y0,x1,y1=[int(v) for v in g.bounds]; x0-=2;y0-=2;x1+=3;y1+=3; w=slice(670000-y1,670000-y0),slice(x0-250000,x1-250000); s=np.array(S1[0][w]); gr=np.array(S1[1][w]); m=ID[w]==i+1
    if fine: m=nd.binary_dilation(m,iterations=1)
    if m.sum()<20: return False
    z0=float(np.percentile(gr[m],20)); top=float(np.percentile(s[m],99.8)); D=float(np.hypot(*(np.array(g.representative_point().coords)[0]-[CX,CY]))); dp=dep(D); step=step or max(2.5,(top-z0)/14)
    if not fine: s=np.where(m,nd.median_filter(np.where(m,s,z0),3),z0)
    else: s=np.where(m,s,z0)
    lev=[z0]+list(np.arange(z0+max(3,step*.8),top,step)); P=[]; tr=from_origin(x0,y1,1,1)
    if fine:
        import contourpy; x2=np.arange(x0,x1,1)+.5; y2=y1-(np.arange(y1-y0)+.5); up=nd.zoom(np.where(m,s,z0-3),1); C=contourpy.contour_generator(x2,y2,nd.gaussian_filter(up,.45),fill_type='OuterOffset')
    def regions(z,first):
        if fine:
            for pt,of in zip(*C.filled(z,1e4)):
                p=shapely.Polygon(pt[of[0]:of[1]]).simplify(.35).buffer(0)
                yield from (q for q in getattr(p,'geoms',[p]) if q.area>1.5)
            return
        a=(s>z+(.5 if first else 0))&m
        for sh,v in shapes(a.astype(np.uint8),a,transform=tr):
            p=shapely.geometry.shape(sh)
            if p.area<14: continue
            p=p.buffer(1.1,join_style=2).buffer(-1.1,join_style=2).simplify(1.1)
            if p.geom_type=='Polygon' and p.area>4: yield p
    from rasterio.features import geometry_mask
    for n,z in enumerate(lev):
        hi=lev[n+1] if n+1<len(lev) else top
        for p in regions(z,n==0):
            inside=~geometry_mask([p],s.shape,tr)&m; v=s[inside]; t=hi if (v>hi).sum()>(3 if fine else 6) else float(np.percentile(v,95 if fine else 90)) if len(v) else hi
            q=np.array(shapely.geometry.polygon.orient(p,1).exterior.coords)[:-1]; L=len(q); b,d=conv(q[:,0],q[:,1]); b=around(b,ref); j=np.roll(np.arange(L),-1); e=q[j]-q; ln=np.hypot(*e.T)+1e-9; out=np.c_[e[:,1],-e[:,0]]/ln[:,None]; sun=out[:,0]*np.sin(LIGHT)+out[:,1]*np.cos(LIGHT); face=(out*(q-[CX,CY])).sum(1)<0
            z_,t_=tilt(np.full(L,z),d),tilt(np.full(L,t),d); tn=['p' if u>.35 else 'q' if u>-.35 else 's' for u in sun]; same=[face[k] and face[k-1] and tn[k]==tn[k-1] and (out[k]*out[k-1]).sum()>.8 for k in range(L)]; go=[k for k in range(L) if face[k] and not same[k]]; W=[]
            for k in go:
                r=[k]; c=(k+1)%L
                while same[c] and c!=k: r.append(c); c=(c+1)%L
                r.append((r[-1]+1)%L); W.append((d[r].mean(),f'w{dp} '+tn[k],np.r_[np.c_[b[r],z_[r]],np.c_[b[r],t_[r]][::-1]]))
            P+=[(c,f) for _,c,f in sorted(W,key=lambda w:-w[0])]
            if t<EYE: P.append((f'w{dp} m',np.c_[b,t_]))
    items.append((D,[x for x in P if x[1][:,1].max()>LOW])); return True
def crane(i,m,items):
    """Finnieston Crane: its side view as the laser found it, because looking down hides the gap under the jib. Metres along the jib from the middle, and above sea level."""
    u=np.array([.9127,-.4085]); v=np.array([.4085,.9127]); c=np.array([m['cE'],m['cN']]); D=float(np.hypot(*(c-[CX,CY]))); dp=dep(D); P=[]
    def face(side,t,cls):
        q=np.array([c+a*u+t*v for a,_ in side]); b,d=conv(q[:,0],q[:,1]); P.append((f'w{dp} {cls}',np.c_[around(b,b[0]),tilt(np.array([z for _,z in side]),d)]))
    leg=lambda a,b:[(a,6),(a,44),(a+1.6,44),(a+1.6,6)]; brace=lambda z0,z1:[(-10.5,z0),(3.2,z1),(3.2,z1+.8),(-10.5,z0+.8)]; back=lambda z0,z1:[(-10.5,z1),(3.2,z0),(3.2,z0+.8),(-10.5,z1+.8)]
    jib=[(-32,50),(-12,47),(4,47),(47,52.5),(47,56.3),(6,57.5),(-9,58),(-17,62),(-32,62)]
    for t,k in((-6.5,'s'),(7.5,'q')):
        for a in(-10.8,2): face(leg(a,0),t,k)
        for z in(6,18.5,31): face(brace(z,z+12.5),t,k); face(back(z,z+12.5),t,k)
        face([(-11,43),(-11,47),(3.6,47),(3.6,43)],t,k)
    face(jib,-3.5,'s'); face(jib,3.5,'q'); items.append((D,P))
def city():
    t=time.time(); G=load(); i1=np.load('id1.npy'); i2=np.load('id2.npy'); be=np.arange(18000)*.02; E,N=nodes(be,16000); top,foot=rings(E,N,NODE,np.array(G['surf1'].z),np.array(G['ground1'].z),i1,np.array(G['surf2'].z),i2,np.array(G['reg'].z),steps(16000),EYE,K_AIR,OWN,LOW,RINGS)
    print('rings',time.time()-t); T=Tiles(); items=[]
    for r in range(len(RINGS)-1):
        for k in(0,1):
            if k==0 and RINGS[r]<SPLIT-1: continue
            m=top[k,r]>foot[k,r]+.012
            if k==1 or r>14: # close one-sample gaps so that a hedge isn't a comb
                pass
            e=np.flatnonzero(np.diff(np.r_[0,m.astype(int),0])); D=RINGS[r+1]-1; i=dep(D)
            for a,b in zip(e[::2],e[1::2]):
                if b-a<2 and (top[k,r,a:b]-foot[k,r,a:b]).max()<.05: continue
                x=(np.arange(a,b)+.5)*.02; u=top[k,r,a:b]; f=foot[k,r,a:b]; w=.011
                poly=np.r_[[[x[0]-w,f[0]]],[[x[0]-w,u[0]]],np.c_[x,u],[[x[-1]+w,u[-1]]],[[x[-1]+w,f[-1]]],np.c_[x,f][::-1][::max(1,(b-a)//12)]]
                items.append((D+(0 if k else .5),[(f't{i}' if k else f'w{i} h',poly)]))
    B=pickle.load(open('bld.pkl','rb')); S=pickle.load(open('solids.pkl','rb')); hits=np.load('vis.npz')['hits']; own=shapely.Point(CX,CY); done=set(); n=0
    S1=(np.load('dsm1.npy',mmap_mode='r'),np.load('dtm1.npy',mmap_mode='r')); M=pickle.load(open('marks.pkl','rb')) if os.path.exists('marks.pkl') else dict(ids={}); thin=set(); nt=0; m_={m['i']:m['key'] for m in M.get('L',[])}
    for r in S['b']:
        g=B['g'][r['i']]; d=B['d'][r['i']]
        if hits[r['i']+1]<(3 if d<1500 else 6) or g.distance(own)<20: continue
        fine=r['i'] in M['ids']; big=g.area/g.length>=8.5 or r['hi']-r['lo']>=8
        if m_.get(r['i'])=='finnieston-crane': crane(r['i'],next(m for m in M['L'] if m['i']==r['i']),items); continue
        if fine or big and r['top']-r['lo']>5 and g.area>250 and d<2900:
            c=g.centroid
            if terraces(r['i'],g,conv(c.x,c.y)[0][0],items,S1,i1,M['ids'].get(r['i']),fine): nt+=1; continue
        if 1.6<r['hi']-r['lo']<8 and g.area/g.length<8.5: thin.add(r['i'])
        g=g.simplify(.35 if d<900 else .7 if d<1700 else 1.3)
        if g.geom_type!='Polygon' or g.area<12: continue
        c=g.centroid; ref=conv(c.x,c.y)[0][0]; building(T,r,g,ref,items); done.add(r['i']); n+=1
    m=0; R_={r['i']:r for r in S['b']}
    for i,w,z0,z1 in S['ch']:
        c=w.mean(0); D=np.hypot(*(c-[CX,CY]))
        if i not in thin or z1-z0<1.0 or D>1400 or z1<R_[i]['hi']+.3 or z0<R_[i]['lo']: continue
        b,d=conv(w[:,0],w[:,1]); b=around(b,b[0]); lo,hi=b.argmin(),b.argmax(); a1=tilt(np.full(4,z1),d); a0=tilt(np.full(4,z0-.6),d)
        if a1.max()<LOW: continue
        nr=d.argmin(); o=[lo,hi] if nr in(lo,hi) else [lo,nr,hi]
        face=np.r_[np.c_[b[o],a0[o]],np.c_[b[o],a1[o]][::-1]]; items.append((np.hypot(*(np.array(B['g'][i].representative_point().coords)[0]-[CX,CY]))-.01-m*1e-7,[(f'w{dep(D)} h',face)])); m+=1
    print('terraced',nt,'buildings',n,'chimneys',m,time.time()-t)
    tr=S['trees']; D=np.hypot(tr[:,0]-CX,tr[:,1]-CY); o=np.argsort(D); tr,D=tr[o],D[o]; edge=[40.]
    while edge[-1]<1500: edge.append(edge[-1]*1.028+1.5)
    edge=np.array([e for e in edge if e<1500]+[1500.]); cnt=0
    for u,v in zip(edge,edge[1:]):
        q=tr[(D>=u)&(D<v)]
        if not len(q): continue
        b,d=conv(q[:,0],q[:,1]); rb=np.degrees(q[:,4]/d); a=tilt(q[:,2],d); f=tilt(q[:,3],d); keep=a>LOW; b,d,rb,a,f=(x[keep] for x in(b,d,rb,a,f))
        if not len(b): continue
        rg=np.random.default_rng(int(u)); th=np.linspace(0,2*np.pi,9 if u>900 else 12)[:-1]; ry=np.clip((a-f)*.43,rb*.6,rb*1.35)
        blobs=shapely.polygons([np.c_[x+r*np.cos(th)*(J:=rg.uniform(.78,1.12,len(th))),y-s+s*np.sin(th)*J] for x,y,r,s in zip(b,a,rb,ry)]); un=shapely.unary_union(blobs)
        P=[]
        for p in getattr(un,'geoms',[un]): P.append((f't{dep((u+v)/2)}',np.array(p.simplify(.012).exterior.coords)[:-1])); cnt+=1
        items.append(((u+v)/2,P))
    print('tree clumps',cnt)
    items.sort(key=lambda i:-i[0])
    for _,P in items:
        for c,q in P: T.add(c,q,True,.6 if c[0]=='t' or c.endswith('h') else 0)
    save('city',T,styles()); print(time.time()-t); return T
if __name__=='__main__': city()
