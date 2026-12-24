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
                    if d<3300 and (b or z-g>32): continue          # buildings are drawn one by one; anything else this tall is the edge of one
                    t=0 if b or z-g>32 else 1; f=np.degrees(np.arctan2(g-h-dr,d))
                    if x>top[t,j,a]: top[t,j,a]=x
                    if f<foot[t,j,a]: foot[t,j,a]=f
    return top,foot
# nine depths; each fades toward the hills behind it
DEP=np.array([0,500,750,1050,1500,2100,3300,5200,8000,15001])
def styles():
    s=''
    for i in range(len(DEP)-1):
        km=(DEP[i]+DEP[i+1])/2000; f=min(.86,.085*i+.028*km); T=lambda c:css(mix(rgb(c),tone(km),f)); ink=css(mix(INK,tone(km),min(.75,.05+.085*i)))
        s+=f'.w{i}{{stroke:{ink}}}'+''.join(f'.w{i}.{n}{{fill:{T(c)}}}' for n,c in(('p','#d3d8cc'),('q','#a5b2a8'),('s','#74867c'),('j','#5d7268'),('k','#455b51'),('l','#33483e'),('m','#bac4b9'),('h','#3d5247')))+f'.t{i},.u{i},.k{i}{{stroke:{ink}}}.t{i}{{fill:{T("#2f5040")}}}.u{i}{{fill:{T("#395c49")}}}.v{i}{{fill:{T("#54775f")}}}.k{i}{{fill:{T("#4b5548")}}}.y{i}{{stroke:{T("#1c3527")}}}'
        # landmarks fade half as fast as what stands around them, so that they can be picked out without their names
        f*=.5; ink=css(mix(INK,tone(km),min(.6,.02+.045*i))); s+=f'.e{i},.x{i},.z{i}{{stroke:{ink}}}'+','.join(f'.{k}{i}' for k in 'no')+f'{{fill:{T("#3f564b")}}}'+''.join(f'.e{i}.{n},.g{i}.{n}{{fill:{T(c)}}}' for n,c in(('p','#dde1d5'),('q','#c3ccc0'),('r','#a3b1a6'),('s','#80938a'),('c','#eceee4'),('m','#cfd6ca'),('d','#4e665b'),('j','#6d8177'),('k','#566b61'),('l','#42584d'),('h','#4a6056')))
    return s+'[class^=x],[class^=z]{fill:none;stroke-width:.35}[class^=z]{stroke-width:.25;opacity:.7}[class^=n],[class^=o],[class^=g]{stroke:none}[class^=o]{display:none}path{stroke-width:.35}[class^=v]{stroke:none}[class^=y]{fill:none;stroke-width:.4}'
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
def lights(b,z,t,tall,long,dp):
    """small plain windows on a tall wall: rows only, no pattern the survey can't vouch for. n is for the screen, o is coarser, for paper"""
    o=[]; wide=b[-1]-b[0]; h=(t-z).mean()
    for k,pitch in(('n',.034),('o',.125)):
        c,r=min(int(long/3.6),int(abs(wide)/pitch)),min(int(tall/3.4),int(h/pitch/1.05))
        if c<2 or r<2: continue
        at=lambda u:(np.interp(u,np.linspace(0,1,len(b)),b),np.interp(u,np.linspace(0,1,len(b)),z),np.interp(u,np.linspace(0,1,len(b)),t))
        for i in range(c):
            (b0,z0,t0),(b1,z1,t1)=at((i+.27)/c),at((i+.73)/c)
            for j in range(r): f,g=(j+.3)/r,(j+.72)/r; o.append((f'{k}{dp}',np.array([[b0,z0+(t0-z0)*f],[b1,z1+(t1-z1)*f],[b1,z1+(t1-z1)*g],[b0,z0+(t0-z0)*g]])))
    return o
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
    slab=[]          # levels of the same shape are one wall, not a stack
    for n,z in enumerate(lev):
        R=list(regions(z,n==0)); u=shapely.unary_union(R) if R else shapely.Polygon()
        if slab and slab[-1][2].symmetric_difference(u).area<.16*max(1,slab[-1][2].area): slab[-1][1]=lev[n+1] if n+1<len(lev) else top; continue
        slab.append([z,lev[n+1] if n+1<len(lev) else top,u,R])
    for z,hi,_,R in slab:
        for p in R:
            inside=~geometry_mask([p],s.shape,tr)&m; v=s[inside]; t=hi if (v>hi).sum()>(3 if fine else 6) else float(np.percentile(v,95 if fine else 90)) if len(v) else hi
            q=np.array(shapely.geometry.polygon.orient(p,1).exterior.coords)[:-1]; L=len(q); b,d=conv(q[:,0],q[:,1]); b=around(b,ref); j=np.roll(np.arange(L),-1); e=q[j]-q; ln=np.hypot(*e.T)+1e-9; out=np.c_[e[:,1],-e[:,0]]/ln[:,None]; sun=out[:,0]*np.sin(LIGHT)+out[:,1]*np.cos(LIGHT); face=(out*(q-[CX,CY])).sum(1)<0
            z_,t_=tilt(np.full(L,z),d),tilt(np.full(L,t),d); tn=['p' if u>.35 else 'q' if u>-.35 else 's' for u in sun]; same=[face[k] and face[k-1] and tn[k]==tn[k-1] and (out[k]*out[k-1]).sum()>.8 for k in range(L)]; go=[k for k in range(L) if face[k] and not same[k]]; W=[]
            for k in go:
                r=[k]; c=(k+1)%L
                while same[c] and c!=k: r.append(c); c=(c+1)%L
                r.append((r[-1]+1)%L); W.append((d[r].mean(),f'w{dp} '+tn[k],np.r_[np.c_[b[r],z_[r]],np.c_[b[r],t_[r]][::-1]]))
                if hi-z>9 and D<2900: W+=[(d[r].mean()-.01,c_,f_) for c_,f_ in lights(b[r],z_[r],t_[r],hi-z,float(ln[k])*(len(r)-1),dp)]
            P+=[(c,f) for _,c,f in sorted(W,key=lambda w:-w[0])]
            if t<EYE: P.append((f'w{dp} m',np.c_[b,t_]))
    items.append((D,[x for x in P if x[1][:,1].max()>LOW])); return True
def lobes(x,y,rx,ry,n,rg,flat=True):
    """A leafy outline: n rounded clumps of leaves around a crown, uneven, and flatter underneath."""
    th=(np.arange(n)+rg.uniform(-.2,.2,n))*2*np.pi/n+rg.uniform(0,6.28); th=np.sort(th%(2*np.pi)); gap=np.diff(np.r_[th,th[0]+2*np.pi]); mid=th+gap/2; r=1-np.minimum(.24,1.35/n)*rg.uniform(.7,1.2,n)
    c=(2.03-(r+np.roll(r,-1))/2*np.cos(gap/2))*rg.uniform(.95,1.05,n)          # each clump swells to about the measured edge
    if flat: r=np.where(np.sin(th)<-.4,r*.93,r); c=np.where(np.sin(mid)<-.4,c*.88,c)
    p=np.c_[x+rx*r*np.cos(th),y+ry*r*np.sin(th)]; q=np.c_[x+rx*c*np.cos(mid),y+ry*c*np.sin(mid)]; return p[0],np.c_[q,np.roll(p,-1,0)]
def tree(b,top,foot,rb,i,rg):
    """One tree at its measured place, height and width. The leaves are drawn; the survey doesn't know them."""
    h=top-foot; rb=rb*1.16; ry=float(np.clip(h*rg.uniform(.38,.44),rb*.72,rb*1.75)); rx=rb*rg.uniform(.92,1.14); y=top-ry*.98; size=rb*KU; P=[]; s=np.sin(LIGHT-np.radians(b)); s=np.sign(s)*max(.35,abs(s)); tone='tu'[int(rg.random()<.42)]
    if size>16 and y-ry*.8>foot+.02:
        w=max(rb*.075,.004); P.append((f'k{i}',((b-w*1.25,foot),[(b-w,foot+h*.1,b-w*.8,y-ry*.6),(b,y,b+w*.8,y-ry*.6),(b+w,foot+h*.1,b+w*1.25,foot)])))
    n=15 if size>110 else 13 if size>70 else 10 if size>42 else 8 if size>20 else 6; P.append((f'{tone}{i}',lobes(b,y,rx,ry,n+int(rg.integers(-1,2)),rg)))
    if size>17: P.append((f'v{i}',lobes(b+s*rx*.24,y+ry*.27,rx*rg.uniform(.5,.62),ry*rg.uniform(.42,.54),max(5,n-4),rg,False)))
    if size>75: P.append((f'v{i}',lobes(b-s*rx*.3,y-ry*rg.uniform(.05,.25),rx*.26,ry*.2,5,rg,False)))
    if size>38:                                       # edges of leaf clumps inside the crown
        for _ in range(3 if size<90 else 7):
            t=rg.uniform(0,6.28); q=rg.uniform(.15,.62); x0,y0=b+rx*q*np.cos(t),y+ry*q*np.sin(t)-ry*.08; w=rx*rg.uniform(.16,.26); e=ry*.02; P.append((f'y{i}',((x0-w,y0),[(x0-w*.75,y0+ry*.17,x0-w*.1,y0+e),(x0+w*.5,y0+ry*.15,x0+w,y0-ry*.05)])))
    return P
def treeline(j,u,f,D,rg):
    """Trees too far off to count: a row of rounded tops, each as wide as a crown there and as high as the survey says."""
    w=max(3,np.degrees(10/D)/.02); n=max(1,int(round(len(j)/w))); cut=np.linspace(0,len(j),n+1).astype(int); x0,x1=j[0]*.02,(j[-1]+1)*.02
    T_=np.array([u[a:max(a+1,b)].max() for a,b in zip(cut,cut[1:])]); F_=np.array([f[a:max(a+1,b)].min() for a,b in zip(cut,cut[1:])]); X_=np.linspace(x0,x1,n+1); low=np.minimum(F_,T_-.01); H_=T_-low
    c=(x1-x0)/n; X_[1:-1]+=rg.uniform(-.2,.2,n-1)*c; deep=lambda k:min(H_[k]*.4,c*rg.uniform(.35,.6)); dip=[T_[0]-deep(0)*1.3]+[min(T_[k],T_[k+1])-deep(k if T_[k]<T_[k+1] else k+1) for k in range(n-1)]+[T_[-1]-deep(-1)*1.3]; q=[]
    for k in range(n): xm=(X_[k]+X_[k+1])/2+rg.uniform(-.12,.12)*c; q+=[(X_[k]+c*.02,T_[k],xm,T_[k]),(X_[k+1]-c*.02,T_[k],X_[k+1],dip[k+1])]        # round shoulders, not points
    m=max(1,n//5); g=np.linspace(n,0,m+1).astype(int); base=np.r_[low,low[-1]]
    q.append((x1+.004,(dip[-1]+base[-1])/2,x1,base[-1])); q+=[((X_[a]+X_[b])/2,(base[a]+base[b])/2,X_[b],base[b]) for a,b in zip(g,g[1:])]; return (x0,dip[0]),q
def city():
    t=time.time(); G=load(); i1=np.load('id1.npy'); i2=np.load('id2.npy'); be=np.arange(18000)*.02; E,N=nodes(be,16000); top,foot=rings(E,N,NODE,np.array(G['surf1'].z),np.array(G['ground1'].z),i1,np.array(G['surf2'].z),i2,np.array(G['reg'].z),steps(16000),EYE,K_AIR,OWN,LOW,RINGS)
    print('rings',time.time()-t); T=Tiles(); items=[]; rg=np.random.default_rng(5)
    for r in range(len(RINGS)-1):
        for k in(0,1):
            m=top[k,r]>foot[k,r]+.012
            if k==1 or r>14: # close one-sample gaps so that a hedge isn't a comb
                pass
            e=np.flatnonzero(np.diff(np.r_[0,m.astype(int),0])); D=RINGS[r+1]-1; i=dep(D)
            for a,b in zip(e[::2],e[1::2]):
                if b-a<2 and (top[k,r,a:b]-foot[k,r,a:b]).max()<.05: continue
                if k:
                    P=treeline(np.arange(a,b),top[k,r,a:b],foot[k,r,a:b],D,rg)
                    if P: items.append((D+.5,[(('*tu'[1+int(rg.random()<.45)]+str(i)),P)]))
                    continue
                x=(np.arange(a,b)+.5)*.02; u=top[k,r,a:b]; f=foot[k,r,a:b]; w=.011
                poly=np.r_[[[x[0]-w,f[0]]],[[x[0]-w,u[0]]],np.c_[x,u],[[x[-1]+w,u[-1]]],[[x[-1]+w,f[-1]]],np.c_[x,f][::-1][::max(1,(b-a)//12)]]
                items.append((D+(0 if k else .5),[(f'w{i} q' if RINGS[r]<SPLIT-1 else f'w{i} h',poly)]))
    B=pickle.load(open('bld.pkl','rb')); S=pickle.load(open('solids.pkl','rb')); hits=np.load('vis.npz')['hits']; own=shapely.Point(CX,CY); done=set(); n=0
    S1=(np.load('dsm1.npy',mmap_mode='r'),np.load('dtm1.npy',mmap_mode='r')); M=pickle.load(open('marks.pkl','rb')) if os.path.exists('marks.pkl') else dict(ids={}); thin=set(); nt=0; m_={m['i']:m['key'] for m in M.get('L',[])}
    import landmarks; drawn=landmarks.draw_all(items,B,M,S)          # one by one; the map outlines they replace are left out below
    for r in S['b']:
        g=B['g'][r['i']]; d=B['d'][r['i']]
        if r['i'] in drawn: continue
        if hits[r['i']+1]<(3 if d<1500 else 6) or g.distance(own)<20: continue
        fine=r['i'] in M['ids']; big=g.area/g.length>=8.5 or r['hi']-r['lo']>=8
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
    tr=S['trees']; D=np.hypot(tr[:,0]-CX,tr[:,1]-CY); tr,D=tr[(D>=40)&(D<1500)],D[(D>=40)&(D<1500)]; b,d=conv(tr[:,0],tr[:,1]); rb=np.degrees(tr[:,4]/d); a=tilt(tr[:,2],d); f=tilt(tr[:,3],d)
    for k in np.flatnonzero(a>LOW): items.append((d[k],tree(b[k],a[k],f[k],rb[k],dep(d[k]),rg)))
    print('trees',int((a>LOW).sum()))
    items.sort(key=lambda i:-i[0])
    for _,P in items:
        for c,q in P:
            if isinstance(q,tuple): T.curve(c,*q); continue
            T.add(c,q,c[0] not in 'xz',.6 if c[0]=='t' or c[0]=='w' and c.endswith('h') else 0)
    save('city',T,styles()); print(time.time()-t); return T
if __name__=='__main__': city()
