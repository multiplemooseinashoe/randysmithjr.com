"""Landmarks: which mapped building each one is, its highest measured point, and other names people use."""
import pickle,numpy as np,shapely,json
from glasgow import *
B=pickle.load(open('bld.pkl','rb')); hits=np.load('vis.npz')['hits']; s1=np.load('dsm1.npy',mmap_mode='r'); s2=np.load('dsm2.npy',mmap_mode='r'); lab1=np.load('id1.npy',mmap_mode='r'); lab2=np.load('id2.npy',mmap_mode='r'); g1=np.load('dtm1.npy',mmap_mode='r'); G=load()
# key, label, aliases, name in the map, step in metres for the drawing (None leaves the ordinary drawing)
L=[('university-library','University Library','library','University of Glasgow Library',2.5),('boyd-orr','Boyd Orr Building','boyd orr','Boyd Orr Building',2.5),('oran-mor','Òran Mór','oran mor kelvinside parish church','Òran Mór',1.5),
('kibble-palace','Kibble Palace','botanic gardens glasshouse','Kibble Palace',1),('lansdowne-church','Lansdowne Church','websters theatre websters kelvinbridge spire','Websters Theatre',1.5),('st-marys-cathedral','St Mary’s Cathedral','saint marys episcopal cathedral',"St Mary's Episcopal Cathedral",1.5),
('ruchill-water-tower','Ruchill Water Tower','ruchill hospital tower','Ruchill Water Tower',2),('firhill','Firhill Stadium','partick thistle football ground jackie husband stand','Jackie Husband Stand',2),('trinity-college','Trinity College towers','park circus towers trinity','Trinity',2),
('mitchell-library','Mitchell Library','mitchell library dome','Mitchell Library',1.5),('177-bothwell-street','177 Bothwell Street','bothwell street office','177 Bothwell Street',4),('met-tower','Met Tower','college of building and printing metropolitan college people make glasgow','Met Tower',3),
('city-chambers','City Chambers','george square council','City Chambers',2),('glasgow-cathedral','Glasgow Cathedral','st mungo cathedral high kirk','Glasgow Cathedral',None),('finnieston-crane','Finnieston Crane','stobcross crane clyde crane','Finnieston Crane',1.5),
('ovo-hydro','OVO Hydro','hydro sse hydro arena','OVO Hydro',1.5),('armadillo','SEC Armadillo','armadillo clyde auditorium','SEC Armadillo',1.5),('science-centre','Glasgow Science Centre','science centre mall','Glasgow Science Centre',1.5),('glasgow-tower','Glasgow Tower','science centre tower millennium tower','Glasgow Tower',3),
('kelvingrove','Kelvingrove Art Gallery and Museum','kelvingrove museum art gallery','Kelvingrove Art Gallery and Museum',1.5),('kelvin-hall','Kelvin Hall','hunterian transport museum sports arena','Kelvin Hall',2),('bbc-scotland','BBC Scotland','pacific quay bbc','BBC Scotland',2.5),('ibrox','Ibrox Stadium','rangers football ground bill struth main stand','Bill Struth Main Stand',2),
('riverside-museum','Riverside Museum','transport museum zaha hadid','Riverside Museum',1.2),('govan-old','Govan Old Parish Church','govan stones','Govan Old Parish Church',1.5),('qeuh','Queen Elizabeth University Hospital','southern general hospital queen elizabeth','Queen Elizabeth University Hospital',None),
('titan-crane','Titan Crane','clydebank titan crane shipyard john brown','Titan Crane',None),('cottiers','Cottiers','dowanhill church cottier theatre','Cottiers',1.5),('st-lukes','St Luke’s Cathedral','greek orthodox cathedral dowanhill','Greek Orthodox Cathedral of St Luke',1.5),('hyndland-church','Hyndland Parish Church','hyndland church','Hyndland Parish Church',1.5),('st-georges-tron','Tron Church Kelvingrove','kelvingrove church','The Tron Church Kelvingrove',1.5),
('hampden','Hampden Park','national stadium queens park football',None,None),('celtic-park','Celtic Park','parkhead celtic football ground',None,None)]
# The mast top is one return beside the map outline, 127 m above the ground, which is the height the Science Centre gives.
FIXED={'glasgow-tower':(256391.1,665279.4,131.8)}
out=[];ids={}
for key,n,al,m,step in L:
    c=[i for i,x in enumerate(B['name']) if (x==m if m else x and n.lower() in x.lower())]
    if not c: print('none',n); continue
    i=max(c,key=lambda i:(hits[i+1],B['g'][i].area)); g=B['g'][i]; d0=B['d'][i]; x0,y0,x1,y1=g.bounds
    if d0<3000: E,N=np.meshgrid(np.arange(int(x0)-1,x1+2)+.5,np.arange(int(y0)-1,y1+2)+.5); Z=at(G['surf1'],E,N,True); I=at(Grid(lab1,250000.,670000.,1.),E,N,True)==i+1
    else: E,N=np.meshgrid(np.arange(int(x0)-2,x1+3,2)+.5,np.arange(int(y0)-2,y1+3,2)+.5); Z=at(G['surf2'],E,N,True); I=at(Grid(lab2,236000.,688000.,2.),E,N,True)==i+1
    if not I.any(): I=np.ones_like(I)
    q=np.where(I,Z,-99); k=np.unravel_index(q.argmax(),q.shape); r=g.centroid; b,_,_=GEOD.inv(LON,LAT,*BACK.transform(r.x,r.y))
    if key in FIXED: E_,N_,z_=FIXED[key]
    else: E_,N_,z_=float(E[k]),float(N[k]),float(q[k])
    out.append(dict(key=key,n=n,al=al,i=i,E=E_,N=N_,z=z_,cE=r.x,cN=r.y,hits=int(hits[i+1]),d=float(d0),wide=float(np.degrees(np.hypot(x1-x0,y1-y0)/d0))))
    if step: ids[i]=step
    print(n,round(b%360,1),round(d0),'top',round(z_,1),'hits',hits[i+1],'wide',round(out[-1]['wide'],2))
pickle.dump(dict(L=out,ids=ids),open('marks.pkl','wb'))
