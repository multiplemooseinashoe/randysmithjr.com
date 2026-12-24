"""panorama/data/glasgow-tower.json and its profiles, from targets.pkl."""
import json,pickle,re,unicodedata,numpy as np,os
from glasgow import *
from draw import KU,LOW,HIGH,EDGES,pts
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../panorama/data/')
T=pickle.load(open('targets.pkl','rb')); V=np.load('vis.npz'); sky={'s':V['sky'][0],'g':V['sky'][1]}; far={'s':V['far'][0],'g':V['far'][1]}; O=json.load(open('osnames.json')); G=load(); band=np.load('land.npz')['band']
slug=lambda s:re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.replace('’','')).encode('ascii','ignore').decode().lower()).strip('-')
i1,i2=np.load('id1.npy',mmap_mode='r'),np.load('id2.npy',mmap_mode='r'); HX=np.array([[t['E'],t['N'],t['z']] for t in T if t['kind']=='hill']); HN=[t for t in T if t['kind']=='hill']
def kind(t,L):
    v=t['r'][L]; i=int(round(t['b']/.02)); near=sky[L][np.arange(i-1,i+2)%18000].max()
    if v['k']=='unknown': return 'unknown'
    if v.get('unsure') or (not t['ok'] and v['k']=='clear'): return 'uncertain'
    return 'hidden' if v['k']=='blocked' else 'skyline' if t['a']>near-.02 else 'visible'
def region(E,N):
    return 'the Kilpatrick Hills' if 241000<E<253600 and 672500<N<683500 else 'the Campsie Fells' if 253600<=E<272000 and 676500<N<690000 else 'the Renfrewshire hills' if 222000<E<239000 and 655000<N<675000 else None
def blocker(t,L,f):
    """what stands at the place that hides it: ground, a building or trees, and the hill's name if it has one"""
    E,N,d=f['E'],f['N'],f['d']; by='g'
    if L=='s' and d<15000:
        gr=at(G['ground1'] if d<3000 else G['reg'],E,N).item()
        if f['z']-gr>2.2: by='b' if (at(Grid(i1,250000.,670000.,1.),E,N,True) if d<3000 else at(Grid(i2,236000.,688000.,2.),E,N,True)).item()>0 else 't'
    q=np.hypot(HX[:,0]-E,HX[:,1]-N); k=[j for j in np.flatnonzero(q<650) if HN[j]['key']!=t['key'] and -10<HX[j,2]-f['z']<70 and HX[j,2]-f['z']<70]; n=HN[min(k,key=lambda j:q[j])]['n'] if k and by=='g' else region(E,N) if by=='g' else None
    return [round(d),round(f['z'],1),round(f['a'],3),n,by]
SHORT={'Kelvingrove Art Gallery and Museum':'Kelvingrove Museum','Queen Elizabeth University Hospital':'Queen Elizabeth Hospital','Tron Church Kelvingrove':'Tron Church'}
used={}; out=[]; prof={}
for t in sorted(T,key=lambda t:(t['kind']!='landmark',-t['z'])):
    if not t['keep']: continue
    s=slug(t['n']); used[s]=used.get(s,0)+1; k=s if used[s]==1 else f'{s}-{used[s]}'
    q=dict(id=k,y=t['kind'][0],n=t['n'],z=round(t['z'],1),b=round(t['b'],3),d=round(t['d']),a=round(t['a'],3))
    al=t['al'] if t['n'] not in t['al'] else t['al'].replace(t['n'],'').strip()
    al=' '.join(dict.fromkeys(re.sub(r'[()]','',al).split()))
    if al: q['al']=al
    if SHORT.get(t['n']): q['short']=SHORT[t['n']]
    if t.get('gd'): q['gd']=t['gd']
    if t['kind']=='hill' and not t['ok']: q['vague']=1
    prof[k]={}
    for L in 'gs':
        v=t['r'][L]; w=dict(k=kind(t,L))
        if v['k']!='unknown':
            if v['f']: w['f']=blocker(t,L,v['f'])
            w['m']=v['margin']; c=v['show']
            if 0<c<t['z']*1.2: w['up']=c
            if v['w']: w['w']=blocker(t,L,v['w'])
            prof[k][L]=v['p']
        q[L]=w
    if t['kind']=='landmark' and prof[k].get('g')==prof[k].get('s'): pass
    out.append(q)
# districts: seen when enough of the roofs, trees and streets within 300 m can be
v1,v2=np.load('v1.npy',mmap_mode='r'),np.load('v2.npy',mmap_mode='r')
WANT='Hillhead,Kelvinside,Kelvindale,Dowanhill,Hyndland,Partick,Maryhill,Anniesland,Jordanhill,Govan,Finnieston,Woodlands,Anderston,Garnethill,Ruchill,Yorkhill,Ibrox,Pollokshields,Knightswood,Whiteinch,Broomhill,Cowcaddens,Bearsden,Clydebank,Paisley,Renfrew,Milngavie,Rutherglen,Bishopbriggs'.split(',')
P=[('Kelvinbridge',257486,666944),('Park Circus',257620,666300)]
for n in WANT:
    c=[o for o in O if o['n']==n and o['t'] in('Suburban Area','Town','City','Village') and np.hypot(o['E']-EYE_EN[0],o['N']-EYE_EN[1])<16000]
    if c: P.append((n,c[0]['E'],c[0]['N']))
    else: print('no',n)
for n,E,N in P:
    lo,la=BACK.transform(E,N); b,_,d=GEOD.inv(LON,LAT,lo,la); r=300 if d<3000 else 500
    if d<2700: w=np.array(v1[int(670000-N-r):int(670000-N+r),int(E-250000-r):int(E-250000+r)])
    else: w=np.array(v2[int((688000-N-r)/2):int((688000-N+r)/2),int((E-236000-r)/2):int((E-236000+r)/2)])
    y,x=np.mgrid[:w.shape[0],:w.shape[1]]; m=np.hypot(y-w.shape[0]/2,x-w.shape[1]/2)<w.shape[0]/2; sh=float((w[m]>0).mean())
    g=at(G['ground1'] if d<3000 else G['reg'],E,N).item(); a=float(tilt(g+12,d)); s=slug(n); s=s if s not in used else s+'-district'
    hid=sh<.004; out.append(dict(id=s,y='p',n=n,z=round(g,1),b=round(b%360,3),d=round(d),a=round(a,3),g=dict(k='visible'),s=dict(k='hidden' if hid else 'visible',share=round(sh,3)))); print(n,round(b%360,1),round(d),round(sh,3),round(a,2))
# ranges that nearer ground covers, within reach of the skyline
hid=[]
for lo,hi in((6,9),(9,11),(11,13),(13,16)):
    f=np.where(np.isnan(band[lo-1 if lo==6 else lo:hi]),-9,band[lo-1 if lo==6 else lo:hi]).max(0); n=np.where(np.isnan(band[:lo-1 if lo==6 else lo]),-9,band[:lo-1 if lo==6 else lo]).max(0); ok=(f<n-.015)&(f>n-.9)&(f>-.35)
    e=np.flatnonzero(np.diff(np.r_[0,ok.astype(int),0])); s=''
    for a,b in zip(e[::2],e[1::2]):
        if b-a>=12: s+=pts(np.c_[np.arange(a,b)*.02*KU,(HIGH-f[a:b])*KU],False,.8)
    hid.append(s)
dl=lambda a:[int(a[0]),*map(int,np.diff(a))]
S=lambda L:dict(angle=dl(np.rint(sky[L]*1000).astype(int)[::5]),hm=dl(np.rint(far[L]/100).astype(int)[::5]))
# angle every tenth of a degree is what the readout needs
D=dict(view='glasgow-tower',title='Glasgow from the University Tower',stand='the spire tip',observer=dict(lon=round(LON,6),lat=round(LAT,6),easting=EYE_EN[0],northing=EYE_EN[1],eye=EYE,base=BASE,tower=TOWER,laser_top=127.1,uncertainty=1),
 coverage=dict(city_survey='5 to 9 April 2021',city_detail_m=3300,surface_m=15000,terrain_m=int(RANGE),cut_off=int((far['g']>119000).sum())),low=LOW,high=HIGH,units=KU,tiles=30,sky=dict(step=.1,s=S('s'),g=S('g')),hidden=hid,peaks=out)
json.dump(D,open(OUT+'glasgow-tower.json','w'),separators=(',',':'),ensure_ascii=False); 
os.makedirs(OUT+'glasgow-tower/lines',exist_ok=True)
for f in os.listdir(OUT+'glasgow-tower/lines'): os.remove(OUT+'glasgow-tower/lines/'+f)
for k,v in prof.items(): json.dump(v,open(OUT+f'glasgow-tower/lines/{k}.json','w'),separators=(',',':'))
print(os.path.getsize(OUT+'glasgow-tower.json')//1024,'KB',len(out)); from collections import Counter
for L in 'gs': print(L,Counter((q['y'],q[L]['k']) for q in out))
for q in out:
    if q['n'] in('Ben Lomond','The Cobbler','Dumgoyne','Earl’s Seat','Goat Fell','Ben Ledi','Finnieston Crane','Glasgow Cathedral'): print(q)
