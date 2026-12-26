// Oriole Park at Camden Yards, built from its real outlines. Units are feet: x to the right of
// home plate, y up, and center field toward -z. Heights and seating details are estimates.
import * as THREE from '../lib/three.module.min.js';
import D from './park-data.js';

export const STREET=16; // the field sits below the street outside
const D2R=Math.PI/180,lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
let seed=11;export const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const at=(a,d)=>[d*Math.sin((a-45)*D2R),d*Math.cos((a-45)*D2R)]; // angle from the left field line, distance

// ---------- The fence. Angles run from 0 at the left field pole to 90 at the right field pole.
const P=D.pitch.flatMap((p,i,all)=>{ // the long right field edge is cut where the tall wall begins
  const q=all[(i+1)%all.length],A=v=>Math.atan2(v[0],v[1])/D2R+45,lo=Math.min(A(p),A(q)),hi=Math.max(A(p),A(q));if(!(lo>60&&lo<70&&hi>80&&hi<92))return[p];
  const m=[Math.sin(29.2*D2R),Math.cos(29.2*D2R)],e=[q[0]-p[0],q[1]-p[1]],t=(p[0]*m[1]-p[1]*m[0])/(e[1]*m[0]-e[0]*m[1]);return[p,[p[0]+e[0]*t,p[1]+e[1]*t]]});
export function fence(a){
  const dx=Math.sin((a-45)*D2R),dy=Math.cos((a-45)*D2R);let best=1e9;
  for(let i=0;i<P.length;i++){const [x,y]=P[i],[u,v]=P[(i+1)%P.length],ex=u-x,ey=v-y,k=dx*ey-dy*ex;if(Math.abs(k)<1e-9)continue;const t=(x*ey-y*ex)/k,s=(x*dy-y*dx)/k;if(t>0&&s>=0&&s<=1)best=Math.min(best,t)}
  return{d:best,h:a>74.2?21:a<29?8:7}; // the tall wall starts where the right field scoreboard does
}

// ---------- Small mesh builder: flat quads with color and texture coordinates
export class Build{
  constructor(){this.p=[];this.n=[];this.c=[];this.u=[]}
  quad(a,b,c,d,col,uv,shade=[1,1,1,1]){ // counterclockwise from the outside
    uv=uv||[0,0,1,0,1,1,0,1];
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);
    if(l<1e-6){const wx=c[0]-a[0],wy=c[1]-a[1],wz=c[2]-a[2];nx=uy*wz-uz*wy;ny=uz*wx-ux*wz;nz=ux*wy-uy*wx;l=Math.hypot(nx,ny,nz)||1}
    const v=[a,b,c,d];for(const i of[0,1,2,0,2,3]){this.p.push(...v[i]);this.n.push(nx/l,ny/l,nz/l);this.c.push(col.r*shade[i],col.g*shade[i],col.b*shade[i]);this.u.push(uv[i*2],uv[i*2+1])}
  }
  box(cx,cy,cz,w,h,d,col,rot=0){const s=Math.sin(rot),k=Math.cos(rot),q=(x,y,z)=>[cx+x*k+z*s,cy+y,cz-x*s+z*k];w/=2;h/=2;d/=2;
    const A=q(-w,-h,d),B=q(w,-h,d),C=q(w,h,d),E=q(-w,h,d),F=q(-w,-h,-d),G=q(w,-h,-d),H=q(w,h,-d),I=q(-w,h,-d);
    this.quad(A,B,C,E,col);this.quad(G,F,I,H,col);this.quad(B,G,H,C,col);this.quad(F,A,E,I,col);this.quad(E,C,H,I,col);this.quad(F,G,B,A,col)}
  bar(a,b,r,col){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize(),s=Math.abs(d.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),u=s.clone().cross(d).normalize().multiplyScalar(r),v=d.clone().cross(u).normalize().multiplyScalar(r);
    const o=(P,i,j)=>[P.x+u.x*i+v.x*j,P.y+u.y*i+v.y*j,P.z+u.z*i+v.z*j],k=[[1,1],[-1,1],[-1,-1],[1,-1]];for(let i=0;i<4;i++){const m=k[i],n=k[(i+1)%4];this.quad(o(A,...n),o(A,...m),o(B,...m),o(B,...n),col)}}
  mesh(mat,cast=true,receive=true){const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));const m=new THREE.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=receive;m.matrixAutoUpdate=false;return m}
}
const col=h=>new THREE.Color(h);
export function canvas(w,h,draw,{repeat=false,srgb=true,aniso=8}={}){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;return t}
export const speckle=(c,w,h,n,a)=>{for(let i=0;i<n;i++){c.fillStyle=rnd()<.5?`rgba(0,0,0,${rnd()*a})`:`rgba(255,255,255,${rnd()*a})`;c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2)}};

// ---------- Seating tiers: which path, offsets from the field edge, heights, rows
const S3=(s,o,y)=>[s[0]+s[2]*o,y,-(s[1]+s[3]*o)];
// The outfield, placed from photos of the park: the decks turn the corner at the left field pole and stop at the
// bullpens, then the batter's eye, then the bleachers under the scoreboard. Each point is [x, y, outward x, outward y].
const FP=a=>at(a,fence(a).d),run=(a,b,n,m,f=0)=>Array.from({length:m+1},(_,i)=>[lerp(a[0],b[0],i/m),lerp(a[1],b[1],i/m),...n,f]);
const turn=(c,n1,n2,m,f=0)=>{const a=Math.atan2(n1[1],n1[0]);let d=Math.atan2(n2[1],n2[0])-a;d=Math.atan2(Math.sin(d),Math.cos(d));return Array.from({length:m-1},(_,i)=>{const t=a+d*(i+1)/m;return[...c,Math.cos(t),Math.sin(t),f]})};
const LN=[-.56,.8285],LE=[-90.7,356],BN=[.247,.969],BC=[129,369],RN=[.823,.568];
const PATHS=(()=>{
  const q=D.paths.upper,u=q[q.length-1],n=[u[2],u[3]],d=[u[3],-u[2]],e=[-LN[1],LN[0]],k=d[0]*e[1]-d[1]*e[0],w=[LE[0]-u[0],LE[1]-u[1]],t=(w[0]*e[1]-w[1]*e[0])/k,C=[u[0]+d[0]*t,u[1]+d[1]*t];
  const foul=[...D.paths.foul,...run([-172,328],[-104,363],LN,6,3.5)],A=FP(51.5);
  return{...D.paths,foul,corner:C,foulside:foul.filter(p=>p[0]>0||p[1]<262),left:foul.filter(p=>p[0]<0&&p[1]>258),
    upper:[...q,[...C,...n,0],...turn(C,n,LN,7),...run(C,LE,LN,14)],
    pen:run(FP(29.6),[-58,392],[-.565,.825],6),right:[...run(A,BC,BN,7,3.5),...turn(BC,BN,RN,4,3.5),...run(BC,FP(73.4),RN,6,3.5)]};
})();
const cwise=(a,b)=>{const A=S3(a,60,0),B=S3(b,60,0);return(B[0]-A[0])*a[3]+(B[2]-A[2])*a[2]<0};
const inFair=s=>{const a=Math.atan2(s[0],s[1])/D2R+45;return a>-1.5&&a<91};
const dugout=s=>s[1]<30&&Math.abs(s[0])>47&&Math.abs(s[0])<90;
const TIERS=[
  {k:'low',path:'foul',front:s=>dugout(s)?13.5:s[4],o1:34,z0:s=>inFair(s)?9:dugout(s)?6.4:4.2,z1:16,rows:13,fill:.93},
  {k:'terrace',path:'foulside',front:()=>40,o1:80,z0:()=>18,z1:37,rows:15,fill:.9},
  {k:'terrace',path:'left',front:()=>40,o1:70,z0:()=>18,z1:33,rows:11,fill:.9},
  {k:'club',path:'upper',front:()=>86,o1:105,z0:()=>50,z1:58,rows:7,fill:.88},
  {k:'up1',path:'upper',front:()=>112,o1:131,z0:()=>76,z1:86,rows:7,fill:.86},
  {k:'up2',path:'upper',front:()=>136,o1:190,z0:()=>91,z1:124,rows:19,fill:.8},
  {k:'rf1',path:'right',front:()=>5,o1:50,z0:()=>8,z1:29,rows:17,fill:.93},
];
export function ground(x,y){ // height of whatever a ball would land on beyond the field
  let z=null;
  for(const t of TIERS){const p=PATHS[t.path];for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<.5){const X=x-a[0],Y=y-a[1],o=Math.hypot(X,Y),f=t.front(a);if(o>f-6&&o<t.o1+4&&X*a[2]+Y*a[3]>0&&(a[2]*Y-a[3]*X)*(X*b[3]-Y*b[2])>=0)z=Math.max(z??0,lerp(t.z0(a),t.z1,clamp((o-f)/(t.o1-f))));continue}const u=((x-a[0])*dx+(y-a[1])*dy)/(l*l);if(u<-.25||u>1.25)continue;const n=[(a[2]+b[2])/2,(a[3]+b[3])/2],o=(x-a[0]-dx*u)*n[0]+(y-a[1]-dy*u)*n[1],f=t.front(a);if(o<f-6||o>t.o1+4)continue;const h=lerp(t.z0(a),t.z1,clamp((o-f)/(t.o1-f)));z=Math.max(z??0,h)}}
  if(z===null&&y>404&&y<456&&x>-55&&x<150)return x<43?36:30; // the roof deck, then the patio by the scoreboard
  return z??(inPitch(x,y)?0:x>130||y>300?STREET:4);
}
// the scoreboard's face, for a ball that would reach it
export const offBoard=(x,y,z)=>x>46&&x<162&&z>40&&z<104&&Math.abs(y-449-(x-104)*-.176)<7;
export function inPitch(x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [a,b]=P[i],[u,v]=P[j];if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c}return c}

// ---------- Ground textures
const GX=-254,GY=-60,GS=512; // the square of ground the field texture covers
const TX=-66,TY=-26,TS=150;  // the sharper square around the infield
function paintField(c,w,x0,y0,s,fine){
  const k=w/s,X=x=>(x-x0)*k,Y=y=>(y0+s-y)*k,poly=pts=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y)));c.closePath()};
  const disc=(x,y,r)=>{c.beginPath();c.arc(X(x),Y(y),r*k,0,7)};
  const dirt='#9a6a48',track='#8f684c';
  c.fillStyle=track;c.fillRect(0,0,w,w);
  // grass inside the warning track, mown in two directions
  c.save();poly(P);c.clip();c.fillStyle='#4c7f3a';poly(P);c.fill();
  c.save();c.translate(X(0),Y(0));c.rotate(-Math.PI/4+Math.PI/4);
  for(let i=-30;i<30;i++){if(i%2)continue;c.fillStyle='rgba(178,206,120,.17)';c.save();c.rotate(Math.PI/4);c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore();c.fillStyle='rgba(16,54,22,.15)';c.save();c.rotate(-Math.PI/4);c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore()}
  c.restore();
  c.lineJoin='round';c.lineWidth=15*2*k;c.strokeStyle=track;poly(P);c.stroke();c.restore();
  // skinned infield
  const fairClip=()=>{c.beginPath();c.moveTo(X(0),Y(-7));[[-52,-7],[-320,310],[-100,700],[100,700],[320,310],[52,-7]];c.moveTo(X(0),Y(-9));c.lineTo(X(-330),Y(321));c.lineTo(X(-330),Y(800));c.lineTo(X(330),Y(800));c.lineTo(X(330),Y(321));c.closePath()};
  c.save();fairClip();c.clip();c.fillStyle=dirt;disc(0,60.5,95);c.fill();c.restore();
  c.fillStyle='#4c7f3a';const sq=(a,b)=>poly([[0,a*1.414],[-(b-a)*.7071,(a+b)*.7071],[0,b*1.414],[(b-a)*.7071,(a+b)*.7071]]);
  sq(3.6,86.4);c.save();c.fill();c.clip();
  for(let i=-10;i<10;i++){if(i%2)continue;c.fillStyle='rgba(178,206,120,.17)';c.save();c.translate(X(0),Y(0));c.rotate(Math.PI/4);c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore();c.fillStyle='rgba(16,54,22,.15)';c.save();c.translate(X(0),Y(0));c.rotate(-Math.PI/4);c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore()}
  c.restore();
  c.fillStyle=dirt;disc(0,0,13);c.fill();for(const[x,y]of[[63.64,63.64],[0,127.3],[-63.64,63.64]]){c.save();sq(0,90);c.clip();disc(x,y,13);c.fill();c.restore()}
  disc(0,59,9);c.fill();
  c.fillStyle='rgba(255,226,190,.14)';disc(0,59,5);c.fill();disc(0,0,9);c.fill();
  for(const s of[-1,1]){c.fillStyle=dirt;disc(s*26,-29,2.8);c.fill()}
  if(fine){speckle(c,w,w,26000,.10);
    // rake marks and scuffs in the batter's boxes
    c.lineWidth=.05*k;for(let i=0;i<900;i++){const a=rnd()*6.28,r=3+rnd()*10;c.strokeStyle=`rgba(${rnd()<.5?'70,36,16':'225,170,120'},${.05+rnd()*.12})`;c.beginPath();c.arc(X(0),Y(0),r*k,a,a+.25+rnd()*.5);c.stroke()}
    for(const s of[-1,1])for(let i=0;i<70;i++){c.fillStyle=`rgba(70,36,16,${.05+rnd()*.1})`;c.beginPath();c.ellipse(X(s*(2.7+rnd()*1.6-.8)),Y(rnd()*4.4-2.2),(.2+rnd()*.35)*k,(.1+rnd()*.2)*k,rnd()*3,0,7);c.fill()}}
  // chalk
  c.strokeStyle='#f4f1e8';c.lineCap='butt';const line=(x,y,u,v,t=.33)=>{c.lineWidth=t*k;c.beginPath();c.moveTo(X(x),Y(y));c.lineTo(X(u),Y(v));c.stroke()};
  const L=at(0,fence(.2).d),R=at(90,fence(89.8).d);line(-4,4,...L);line(4,4,...R);
  for(const s of[-1,1]){c.lineWidth=.33*k;c.strokeRect(X(s>0?1.42:-5.42),Y(3),4*k,6*k);const u=(a,b)=>[s*(a+b)*.7071,(a-b)*.7071];line(...u(45,-3),...u(90,-3));line(...u(64,-8),...u(64,-14));line(...u(64,-14),...u(84,-14));line(...u(84,-14),...u(84,-8))}
  line(-1.8,-3,-1.8,-8);line(1.8,-3,1.8,-8);line(-1.8,-8,1.8,-8);
  if(fine||1){c.fillStyle='#fffdf6';poly([[0,0],[-.71,.71],[-.71,1.42],[.71,1.42],[.71,.71]]);c.fill();c.fillRect(X(-1),Y(60.75),2*k,.5*k)}
}
const GRAIN=`
  float g1=texture2D(grain,vWorld.xz*.21).r,g2=texture2D(grain,vWorld.xz*.031).g,g3=texture2D(grain,vWorld.xz*1.3).r;float near=1.-smoothstep(20.,170.,distance(vWorld,cameraPosition));
  float isGrass=smoothstep(.0,.06,diffuseColor.g-diffuseColor.r);
  diffuseColor.rgb*=mix(1.,.62+.76*g1,.35+.35*near)*mix(1.,.55+.9*g3,near*mix(.45,.85,isGrass))*(.88+.24*g2);`;
export function groundMat(map,grain,opt={}){
  const m=new THREE.MeshLambertMaterial({map,...opt});
  m.onBeforeCompile=s=>{s.uniforms.grain={value:grain};s.vertexShader='varying vec3 vWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 vWorld;uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+GRAIN)};
  return m;
}

// Fine noise that keeps grass and dirt from looking flat up close
export const grainTexture=()=>canvas(256,256,(c,w)=>{const d=c.createImageData(w,w);for(let i=0;i<w*w;i++){d.data[i*4]=120+(rnd()-.5)*230;d.data[i*4+3]=255}
    const n=(f,s)=>(x,y)=>Math.sin((x*f+s)*2*Math.PI/w)*Math.sin((y*f+s*2)*2*Math.PI/w),a=n(2,9),b=n(5,40),e=n(3,77);for(let y=0;y<w;y++)for(let x=0;x<w;x++)d.data[(y*w+x)*4+1]=128+a(x,y)*45+b(y,x)*30+e(x+y,y)*40;c.putImageData(d,0,0)},{repeat:true,srgb:false});

// ---------- Build everything
export function buildPark(renderer,quality){
  const G=new THREE.Group,big=quality>0,maxA=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const lam=o=>new THREE.MeshLambertMaterial({vertexColors:true,...o});
  const solid=new Build,seats=new Build,brick=new Build,trim=new Build,glass=new Build;
  const CONC=col('#a8a294'),STEEL=col('#2f5f4a'),DARK=col('#26302b'),PAD=col('#2a6a4c'),WHITE=col('#ffffff'),DECK=col('#7d7a70');
  // field
  const grain=grainTexture();
  const size=Math.min(big?4096:2048,renderer.capabilities.maxTextureSize);
  const flat=(tex,x0,y0,s,lift,opt)=>{const g=new THREE.PlaneGeometry(s,s).rotateX(-Math.PI/2),m=new THREE.Mesh(g,groundMat(tex,grain,opt));m.position.set(x0+s/2,lift,-(y0+s/2));m.receiveShadow=true;return m};
  G.add(flat(canvas(size,size,(c,w)=>paintField(c,w,GX,GY,GS,false),{aniso:maxA}),GX,GY,GS,0));
  const infield=flat(canvas(2048,2048,(c,w)=>paintField(c,w,TX,TY,TS,true),{aniso:maxA}),TX,TY,TS,.03,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});G.add(infield);
  // mound and bases
  const mound=new THREE.Mesh(new THREE.SphereGeometry(40,28,6,0,7,0,.226).translate(0,-38.98,0),groundMat(canvas(64,64,(c,w)=>{c.fillStyle='#9a6a48';c.fillRect(0,0,w,w)}),grain));mound.scale.y=.95;mound.position.set(0,-.05,-59);mound.receiveShadow=true;G.add(mound);
  solid.box(0,1.02,-60.5,2,.12,.5,WHITE);
  for(const[a,d]of[[90,90],[45,127.3],[0,90]]){const[x,y]=at(a,d);solid.box(x,.12,-y,1.3,.26,1.3,WHITE,Math.PI/4)}
  // ---- fence and field walls
  const pads=new Build;let len=0;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],ang=Math.atan2(mid[0],mid[1])/D2R+45,l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const fair=ang>-.5&&ang<90.4&&Math.hypot(...mid)>250,h=fair?fence(clamp(ang,.3,89.7)).h:Math.abs(mid[0])>60&&Math.abs(mid[0])<80&&mid[1]<12?.1:3.6;
    // the field is on the left of a counterclockwise edge, so the pads face that way
    pads.quad([b[0],0,-b[1]],[a[0],0,-a[1]],[a[0],h,-a[1]],[b[0],h,-b[1]],fair?PAD:PAD,[(len+l)/8,0,len/8,0,len/8,1,(len+l)/8,1],[.75,.75,1.1,1.1]);
    const nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,t=1.1,c=fair?col('#f2c230'):col('#1d5a40'),hh=fair?.45:.2;
    trim.quad([b[0],h,-b[1]],[a[0],h,-a[1]],[a[0],h+hh,-a[1]],[b[0],h+hh,-b[1]],c);trim.quad([a[0],h+hh,-a[1]],[a[0]+nx*t,h+hh,-(a[1]+ny*t)],[b[0]+nx*t,h+hh,-(b[1]+ny*t)],[b[0],h+hh,-b[1]],c);
    if(fair)solid.quad([a[0]+nx*t,0,-(a[1]+ny*t)],[b[0]+nx*t,0,-(b[1]+ny*t)],[b[0]+nx*t,h+hh,-(b[1]+ny*t)],[a[0]+nx*t,h+hh,-(a[1]+ny*t)],PAD);
    len+=l}
  const padTex=canvas(128,128,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(.04,'rgba(255,255,255,.15)');g.addColorStop(.1,'rgba(0,0,0,0)');g.addColorStop(.94,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=g;c.fillRect(0,0,w,h);speckle(c,w,h,600,.05)},{repeat:true,aniso:maxA});
  G.add(pads.mesh(lam({map:padTex})));
  const both=(B,a,b,c,d,k,uv,s)=>{B.quad(a,b,c,d,k,uv,s);B.quad(b,a,d,c,k,uv&&[uv[2],uv[3],uv[0],uv[1],uv[6],uv[7],uv[4],uv[5]],s)};
  // ---- seats
  const seatMat=canvas(1024,64,(c,w,h)=>{c.fillStyle='#8f8a7e';c.fillRect(0,0,w,h);const n=13,s=w*.9/n;for(let i=0;i<n;i++){const x=w*.05+i*s;c.fillStyle='#17543c';c.fillRect(x+4,4,s-8,h);c.fillStyle='#0c3324';c.fillRect(x+4,h*.42,s-8,4);for(let j=1;j<6;j++){c.fillStyle='rgba(4,30,20,.55)';c.fillRect(x+4+(s-8)*j/6,4,2,h)}c.fillStyle='#2b7a59';c.fillRect(x+4,4,s-8,4)}},{repeat:true,aniso:maxA});
  const spots=[];
  for(const t of TIERS){const p=PATHS[t.path];
    for(let r=0;r<t.rows;r++){let L=0,next=2+rnd();
      for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],f0=t.front(a),f1=t.front(b),e=k=>(s,f,z)=>[lerp(f,t.o1,k/t.rows),lerp(z,t.z1,k/t.rows)],seatsOr=(w,x,y,z,c,uv,s)=>(uv?seats:solid).quad(w,x,y,z,c,uv,s);
        const [oa,za]=e(r)(a,f0,t.z0(a)),[ob,zb]=e(r)(b,f1,t.z0(b)),[oa1,za1]=e(r+1)(a,f0,t.z0(a)),[ob1,zb1]=e(r+1)(b,f1,t.z0(b));
        const A=S3(a,oa,za),B=S3(b,ob,zb),A1=S3(a,oa1,za),B1=S3(b,ob1,zb),A2=S3(a,oa1,za1),B2=S3(b,ob1,zb1),l=Math.hypot(B[0]-A[0],B[2]-A[2]);
        const roofed=t.k==='terrace'?1-.62*clamp((r-6)/8):t.k==='up2'?1-.35*clamp((r-9)/9):t.k==='club'?.62:1;
        // paths run clockwise seen from above when the normal points out to the right of travel
        const cw=cwise(a,b),Q=(w,x,y,z,c,uv,s)=>cw?seatsOr(w,x,y,z,c,uv,s):seatsOr(x,w,z,y,c,uv&&[uv[2],uv[3],uv[0],uv[1],uv[6],uv[7],uv[4],uv[5]],s);
        const sh=[.55*roofed,.55*roofed,roofed,roofed],flat=[roofed*.8,roofed*.8,roofed*.6,roofed*.6];
        Q(A,B,B1,A1,CONC,null,flat);Q(A1,B1,B2,A2,CONC,null,[.5*roofed,.5*roofed,.9*roofed,.9*roofed]);
        const back=.62,sa=S3(a,lerp(oa,oa1,back),za+.5),sb=S3(b,lerp(ob,ob1,back),zb+.5),sa2=S3(a,lerp(oa,oa1,back+.12),za+2.5),sb2=S3(b,lerp(ob,ob1,back+.12),zb+2.5);
        Q(sa,sb,sb2,sa2,new THREE.Color(1,1,1),[L/27,0,(L+l)/27,0,(L+l)/27,1,L/27,1],sh);
        // people
        while(next<L+l){const k=(next-L)/l,sec=(next/27)%1;if(sec>.055&&sec<.945&&rnd()<t.fill){const o=lerp(lerp(oa,ob,k),lerp(oa1,ob1,k),.52),x=lerp(a[0],b[0],k)+lerp(a[2],b[2],k)*o,y=lerp(a[1],b[1],k)+lerp(a[3],b[3],k)*o;spots.push([x,lerp(za,zb,k)+.35,-y,roofed])}next+=27*.9/13}
        L+=l}}
    // front edge of each tier
    for(let i=0;i<p.length-1;i++)if(t.k==='low'&&dugout(p[i])!==dugout(p[i+1])){const a=p[i],b=p[i+1];both(solid,S3(a,t.front(a),0),S3(b,t.front(b),0),S3(b,t.front(b),t.z0(b)),S3(a,t.front(a),t.z0(a)),PAD)}
    if(t.k!=='low')for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],o=t.front(a)-.6,z=t.z0(a),drop=t.k==='up1'||t.k==='club'?5.5:t.k==='up2'?5:t.k==='terrace'?3:9,q=[S3(a,o,z-drop),S3(b,o,z-drop),S3(b,o,z+2.6),S3(a,o,z+2.6)],cw=cwise(a,b);const w=cw?q:[q[1],q[0],q[3],q[2]];trim.quad(...w,t.k==='terrace'?DECK:STEEL)}
    // close the ends
    for(const e of[0,p.length-1]){const s=p[e],f=t.front(s),base=t.k==='club'?44:t.k==='up1'||t.k==='up2'?66:0;const A=S3(s,f,base),B=S3(s,t.o1,base),C=S3(s,t.o1,t.z1),E=S3(s,f,t.z0(s));solid.quad(A,B,C,E,DECK);solid.quad(B,A,E,C,DECK)}
  }
  // ---- structure behind and above the seats
  const up=PATHS.upper;
  let U=0;
  for(let i=0;i<up.length-1;i++){const a=up[i],b=up[i+1],l=Math.hypot(S3(a,100,0)[0]-S3(b,100,0)[0],S3(a,100,0)[2]-S3(b,100,0)[2]),l2=Math.hypot(S3(a,198,0)[0]-S3(b,198,0)[0],S3(a,198,0)[2]-S3(b,198,0)[2]);
    const w=(o,z0,z1,B,k,uv,s)=>both(B,S3(a,o,z0),S3(b,o,z0),S3(b,o,z1),S3(a,o,z1),k,uv,s),f=(o0,o1,z0,z1,B,k,s)=>both(B,S3(a,o0,z0),S3(b,o0,z0),S3(b,o1,z1),S3(a,o1,z1),k,undefined,s);
    w(83,16,44,solid,col('#5d5346'),undefined,[.35,.35,.25,.25]);         // concourse wall
    f(82,108,44,44,solid,DECK,[.4,.4,.25,.25]);f(108,134,66,66,solid,DECK,[.45,.45,.3,.3]);
    w(107,58,67,glass,WHITE,[U/24,0,(U+l)/24,0,(U+l)/24,1,U/24,1]);         // suites
    f(105,112,70.4,70.4,solid,STEEL,[.6,.6,.6,.6]);
    f(131,136,86,88,solid,CONC,[.7,.7,.7,.7]);
    const v=U*1.0;w(196,98,134,trim,STEEL,undefined,[.6,.6,.8,.8]);
    w(196.5,STREET-2,100,brick,WHITE,[v/28,0,(v+l2)/28,0,(v+l2)/28,3,v/28,3]);
    f(152,199,141,137,solid,STEEL,[.75,.75,.55,.55]);f(152,199,141.8,137.8,trim,col('#2e6a50'));w(151.8,140.2,142.6,trim,STEEL);
    if(i%2===0){trim.bar(S3(a,197,98),S3(a,197,137),.9,col('#3d7a5e'));solid.bar(S3(a,176,113),S3(a,168,140),.6,STEEL);solid.bar(S3(a,190,124),S3(a,190,138),.6,STEEL);solid.bar(S3(a,154,140.6),S3(a,190,126),.4,STEEL)}
    if(i%3===0)solid.bar(S3(a,84,18),S3(a,84,46),1.1,CONC);
    U+=l}
  // outer brick wall around the lower bowl where there is no upper deck, and behind center field
  const bowl=D.bowl;let V=0;for(let i=0;i<bowl.length;i++){const a=bowl[i],b=bowl[(i+1)%bowl.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);const h=a[1]>250||a[0]>330?30:44;if(l>4)brick.quad([a[0],STREET-2,-a[1]],[b[0],STREET-2,-b[1]],[b[0],h,-b[1]],[a[0],h,-a[1]],WHITE,[V/28,0,(V+l)/28,0,(V+l)/28,1,V/28,1]);V+=l}
  // ---- plaza between the seats and the street: everything in the bowl outline outside the field
  const shape=pts=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
  const slab=(pts,holes,y,m)=>{const s=shape(pts);holes.forEach(h=>s.holes.push(new THREE.Path(h.map(p=>new THREE.Vector2(...p)))));const g=new THREE.ShapeGeometry(s).rotateX(-Math.PI/2),e=new THREE.Mesh(g,m);e.position.y=y;e.receiveShadow=true;return e};
  const hole=[...P].reverse(),grown=(()=>{let x=0,y=0;P.forEach(p=>{x+=p[0];y+=p[1]});x/=P.length;y/=P.length;return hole.map(p=>[p[0]+(p[0]-x)*.012,p[1]+(p[1]-y)*.012])})();
  const pave=canvas(256,256,(c,w)=>{c.fillStyle='#8a7467';c.fillRect(0,0,w,w);for(let y=0;y<16;y++)for(let x=0;x<8;x++){c.fillStyle=`hsl(${12+rnd()*10} ${22+rnd()*12}% ${36+rnd()*12}%)`;c.fillRect(x*32+(y%2)*16+1,y*16+1,30,14)}},{repeat:true,aniso:maxA});pave.repeat.set(1/14,1/14);
  // the flag court and center field plaza sit level with the street; foul ground slab stays low
  const plaza=[...bowl];G.add(slab(plaza,[grown],2.4,new THREE.MeshLambertMaterial({map:pave,color:'#c9c0b4'})));
  G.add(slab([[-56,430],[-56,466],[25,520],[100,505],[109,493],[103,491],[113,477],[120,481],[158,423],[154,421],[110,440],[48,452],[43,410]].reverse(),[],STREET-3,new THREE.MeshLambertMaterial({map:pave,color:'#c9c0b4'})));
  const fc=[[236,205],[223.5,236],[180,303],[252,330],[330,170],[262,130]];G.add(slab(fc,[],STREET+3.2,new THREE.MeshLambertMaterial({map:pave})));
  for(let i=0;i<fc.length;i++){const a=fc[i],b=fc[(i+1)%fc.length];both(brick,[a[0],0,-a[1]],[b[0],0,-b[1]],[b[0],STREET+3.2,-b[1]],[a[0],STREET+3.2,-a[1]],WHITE,[0,0,1,0,1,.6,0,.6])}
  // ---- bullpens, batter's eye
  const pen=PATHS.pen,strip=(p,o0,o1,z0,z1,k,B=solid)=>{for(let i=0;i<p.length-1;i++)both(B,S3(p[i],o0,z0),S3(p[i+1],o0,z0),S3(p[i+1],o1,z1),S3(p[i],o1,z1),k)};
  const TURF=col('#3f7d33');strip(pen,2,24,5,5,TURF);strip(pen,24,24,5,12,PAD);strip(pen,24,50,12,12,TURF);strip(pen,50,50,12,26,PAD);strip(pen,50,95,26,28,DECK);strip(pen,3,3,0,5,PAD);strip(pen,24.1,24.1,12,15,col('#1d5a40'));strip(pen,11,12.2,5.1,5.1,col('#9a6a48'));strip(pen,37,38.2,12.1,12.1,col('#9a6a48'));
  for(const e of[pen[0],pen[6]]){both(solid,S3(e,2,0),S3(e,24,0),S3(e,24,8),S3(e,2,8),PAD);both(solid,S3(e,24,0),S3(e,50,0),S3(e,50,15),S3(e,24,15),PAD);both(solid,S3(e,50,0),S3(e,95,0),S3(e,95,28),S3(e,50,26),PAD)}
  // the batter's eye is a plain dark green wall with a roof deck on top
  const EY=[[-55,415],[43,407]],eh=36,ed=(p,o)=>[p[0]+.082*o,p[1]+.997*o],EG=col('#1f4a3a'),v3=(p,z)=>[p[0],z,-p[1]],[ea,eb]=EY,fa=ed(ea,44),fb=ed(eb,44);
  solid.quad(v3(ea,0),v3(eb,0),v3(eb,eh),v3(ea,eh),EG);both(solid,v3(ea,0),v3(fa,0),v3(fa,eh),v3(ea,eh),EG);both(solid,v3(eb,0),v3(fb,0),v3(fb,eh),v3(eb,eh),EG);both(solid,v3(fa,0),v3(fb,0),v3(fb,eh),v3(fa,eh),EG);solid.quad(v3(ea,eh),v3(eb,eh),v3(fb,eh),v3(fa,eh),DECK);
  for(let z=3;z<eh;z+=3){const g1=ed(ea,-.12),g2=ed(eb,-.12);solid.quad(v3(g1,z),v3(g2,z),v3(g2,z+.35),v3(g1,z+.35),col('#173a2d'))}
  { const g=[FP(37),FP(40.6),FP(50.8)];solid.quad(v3(g[0],6),v3(g[1],6),v3(ed(ea,60*0),9),v3(ea,9),TURF);solid.quad(v3(g[1],6),v3(g[2],6),v3(eb,9),v3(ea,9),TURF)}
  { const a=S3(pen[6],30,0),b=v3(fa,0);both(solid,a,b,[b[0],30,b[2]],[a[0],30,a[2]],EG)}
  const shade=(x,y,z,k='#ef7a2a')=>{solid.bar([x,z,-y],[x,z+8.6,-y],.16,DARK);const t=[x,z+10.4,-y],m=6,c=col(k);for(let i=0;i<m;i++){const a=i/m*6.283,b=(i+1)/m*6.283,q=[x+Math.cos(a)*5.2,z+7.8,-y+Math.sin(a)*5.2],w=[x+Math.cos(b)*5.2,z+7.8,-y+Math.sin(b)*5.2];trim.quad(w,q,t,t,c);trim.quad(q,w,t,t,c,undefined,[.6,.6,.6,.6])}};
  const rail=(a,b,z)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6);for(let i=0;i<=n;i++){const x=lerp(a[0],b[0],i/n),y=lerp(a[1],b[1],i/n);solid.bar([x,z,-y],[x,z+3.6,-y],.09,DARK)}for(const h of[1.4,2.5,3.6])solid.bar([a[0],z+h,-a[1]],[b[0],z+h,-b[1]],.08,DARK)};
  rail(ed(ea,.5),ed(eb,.5),eh);for(let i=0;i<8;i++){const p=ed([lerp(-50,38,i/7),lerp(414.6,407.4,i/7)],9);shade(p[0],p[1],eh)}for(let i=0;i<110;i++){const p=ed([lerp(-53,41,rnd()),411],2+rnd()*26-(rnd()<.5?1:0));spots.push([p[0],eh,-p[1],1])}
  { const c=ed([-6,411],38);solid.box(c[0],eh+5,-c[1],76,10,9,DARK,.082);const m=new THREE.Mesh(new THREE.PlaneGeometry(52,6.5),new THREE.MeshBasicMaterial({toneMapped:false,map:canvas(1024,128,(c,w,h)=>{c.fillStyle='#16251d';c.fillRect(0,0,w,h);c.fillStyle='#fff3dc';c.font='800 104px Overpass,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('ROOF DECK',w/2,h/2+8)},{aniso:maxA})}));m.position.set(c[0]-.4,eh+13.6,-c[1]+4.7);m.rotation.y=.082;G.add(m)}
  // the picnic area above the bullpens, and the covered patio between the bleachers and the scoreboard
  for(let i=0;i<9;i++)for(const o of[62,80]){const p=S3([lerp(pen[0][0],pen[6][0],i/8),lerp(pen[0][1],pen[6][1],i/8),...pen[0].slice(2)],o,0);if(p[0]>-132)shade(p[0],-p[2],27)}
  for(let i=0;i<150;i++){const a=pen[Math.floor(rnd()*6)],p=S3(a,53+rnd()*40,27);if(p[0]>-132)spots.push([p[0]+rnd()*7,27,p[2],1])}
  const RP=PATHS.right,pav=RP.slice(0,8);strip(pav,50,80,30,30,DECK);strip(pav,80,80,12,46,DARK);strip(pav,50,50,8,30,PAD);strip(pav,51,51,33.4,33.7,DARK);strip(pav,51,51,31.8,32,DARK);strip(RP.slice(7),50,50,8,33,PAD);
  for(let i=0;i<8;i++){const p=S3(pav[i],58,0);shade(p[0],-p[2],30)}for(let i=0;i<120;i++){const a=pav[Math.floor(rnd()*7)],p=S3(a,52+rnd()*14,30);spots.push([p[0]+rnd()*13,30,p[2]+rnd()*3,.9])}
  // ---- dugouts
  { const p=PATHS.foul,run=(B,o0,o1,z0,z1,k,sh)=>{for(let i=0;i<p.length-1;i++)if(dugout(p[i])&&dugout(p[i+1]))both(B,S3(p[i],o0,z0),S3(p[i+1],o0,z0),S3(p[i+1],o1,z1),S3(p[i],o1,z1),k,undefined,sh)};
    run(solid,.6,13.5,5.6,5.9,col('#2f7a57'));run(trim,.6,.6,4.7,5.9,col('#e8541a'));run(solid,12,12,-1,5.6,col('#5a4a3a'),[.5,.5,.7,.7]);run(solid,.6,12,-.6,-.6,col('#6b665b'),[.5,.5,.4,.4]);run(solid,8.5,11.5,1.2,1.2,col('#8a5a34'));run(trim,.5,.5,3.2,3.45,col('#1d5a40'));
    for(let i=0;i<p.length-1;i++)if(dugout(p[i])){solid.bar(S3(p[i],.6,0),S3(p[i],.6,5),.16,STEEL);if(dugout(p[i+1]))for(let k=0;k<5;k++){const t=(k+.5+rnd()*.4)/5,o=2+rnd()*2.4,a=S3(p[i],o,0),b=S3(p[i+1],o,0);spots.push([lerp(a[0],b[0],t),.4,lerp(a[2],b[2],t),.75])}}}
  // ---- foul poles
  const YEL=col('#ffd21f');for(const a of[0,90]){const[x,y]=at(a,fence(a?89.8:.2).d+.6);trim.bar([x,0,-y],[x,86,-y],.42,YEL);const k=a?-1:1,[tx,ty]=at(a+k*.62,fence(a?89.8:.2).d+.6);trim.bar([tx,22,-ty],[tx,84,-ty],.14,YEL);for(let z=22;z<86;z+=6.2)trim.bar([x,z,-y],[tx,z,-ty],.12,YEL)}
  // ---- warehouse
  const w=D.ware,H0=STREET-1,H1=STREET+103,ware=new Build;
  w.forEach((a,i)=>{const b=w[(i+1)%w.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/47.5)||1;ware.quad([a[0],H0,-a[1]],[b[0],H0,-b[1]],[b[0],H1,-b[1]],[a[0],H1,-a[1]],WHITE,[0,0,n/2,0,n/2,1,0,1]);
    const nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,o=1.6;const A=[a[0]+nx*o,a[1]+ny*o],B=[b[0]+nx*o,b[1]+ny*o];const CR=col('#8f5a45');solid.quad([A[0],H1-5,-A[1]],[B[0],H1-5,-B[1]],[B[0],H1+2,-B[1]],[A[0],H1+2,-A[1]],CR);solid.quad([a[0],H1-7,-a[1]],[b[0],H1-7,-b[1]],[B[0],H1-5,-B[1]],[A[0],H1-5,-A[1]],CR,undefined,[.5,.5,.6,.6]);
    if(l>300){const m=Math.round(l/47.5);for(let j=0;j<=m;j++){const x=lerp(a[0],b[0],j/m)+nx*.9,y=lerp(a[1],b[1],j/m)+ny*.9;solid.box(x,(H0+H1)/2,-y,3,H1-H0-4,1.8,col('#7d4a38'),Math.atan2(b[1]-a[1],b[0]-a[0]))}}});
  G.add(slab(w,[],H1+1.5,new THREE.MeshLambertMaterial({color:'#4a4743'})));
  { const [a,b,c,d]=w,m=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t)],e1=m(a,d,.5),e2=m(b,c,.5),R=H1+11;
    solid.quad([a[0],H1+1.6,-a[1]],[b[0],H1+1.6,-b[1]],[e2[0],R,-e2[1]],[e1[0],R,-e1[1]],col('#6a625a'));solid.quad([c[0],H1+1.6,-c[1]],[d[0],H1+1.6,-d[1]],[e1[0],R,-e1[1]],[e2[0],R,-e2[1]],col('#6a625a'));
    for(const t of[.18,.4,.62,.84]){const p=m(e1,e2,t);solid.box(p[0],H1+10,-p[1],26,20,22,col('#7d4a38'),Math.atan2(b[1]-a[1],b[0]-a[0]));solid.box(p[0],H1+20.6,-p[1],28,1.2,24,col('#4a4743'),Math.atan2(b[1]-a[1],b[0]-a[0]))}}
  const NB=8,FL=8,bays=(lit)=>(c,W,H)=>{const bw=W/NB,fh=H/FL;if(!lit){c.fillStyle='#8c5642';c.fillRect(0,0,W,H);for(let i=0;i<9000;i++){c.fillStyle=`rgba(${rnd()<.5?'60,20,8':'205,150,120'},${rnd()*.16})`;c.fillRect(rnd()*W,rnd()*H,5,2)}for(let y=0;y<H;y+=4){c.fillStyle='rgba(50,18,8,.12)';c.fillRect(0,y,W,1)}}else{c.fillStyle='#000';c.fillRect(0,0,W,H)}
    let k=5;const r=()=>(k=(k*7919+17)%10007)/10007;
    for(let f=0;f<FL;f++)for(let b=0;b<NB;b++)for(let j=0;j<2;j++){const x=b*bw+bw*(.17+j*.37),ww=bw*.27,y=H-(f+1)*fh+fh*.2,hh=fh*.6,on=r()<.34,arch=()=>{c.beginPath();c.moveTo(x,y+hh);c.lineTo(x,y+ww*.35);c.quadraticCurveTo(x+ww/2,y-ww*.18,x+ww,y+ww*.35);c.lineTo(x+ww,y+hh);c.closePath()};
      if(lit){if(on){const g=c.createLinearGradient(0,y,0,y+hh);g.addColorStop(0,'#ffcf86');g.addColorStop(1,'#c9772e');c.fillStyle=g;c.globalAlpha=.55+r()*.45;arch();c.fill();c.globalAlpha=1;c.fillStyle='#000';c.fillRect(x+ww/2-1,y,2,hh);c.fillRect(x,y+hh*.5,ww,2)}else r()}
      else{r();c.strokeStyle='#6d2f18';c.lineWidth=4;arch();c.stroke();const g=c.createLinearGradient(x,y,x+ww,y+hh);g.addColorStop(0,'#4d5a63');g.addColorStop(.5,'#232b31');g.addColorStop(1,'#39434a');c.fillStyle=g;arch();c.fill();c.fillStyle='#d8cdb8';c.fillRect(x+ww/2-1,y+3,2,hh-3);c.fillRect(x,y+hh*.5,ww,2);c.fillRect(x-3,y+hh,ww+6,5)}}};
  G.add(ware.mesh(new THREE.MeshLambertMaterial({map:canvas(1024,1024,bays(false),{repeat:true,aniso:maxA}),emissiveMap:canvas(1024,1024,bays(true),{repeat:true,aniso:maxA}),emissive:'#ffffff',emissiveIntensity:.85})));
  // ---- the skyline
  const city=[0,1,2].map(()=>new Build),roofs=new Build,tint=['#b9a48f','#a39a92','#8f7566','#c4b8a6','#9aa3a8','#9a7460','#d0c6b4','#7f8a92'].map(col);
  for(const b of D.town){const h=b[0]+STREET,p=[];for(let i=1;i<b.length;i+=2)p.push([b[i],b[i+1]]);const k=b[0]>260?2:rnd()<.45?0:1,C=k===2?tint[4+Math.floor(rnd()*4)]:tint[Math.floor(rnd()*8)],q=Math.floor(rnd()*4)/4;let s=0;
    p.forEach((a,i)=>{const e=p[(i+1)%p.length],l=Math.hypot(e[0]-a[0],e[1]-a[1]);city[k].quad([a[0],STREET-2,-a[1]],[e[0],STREET-2,-e[1]],[e[0],h,-e[1]],[a[0],h,-a[1]],C,[s/96+q,0,(s+l)/96+q,0,(s+l)/96+q,b[0]/96,s/96+q,b[0]/96]);s+=l});
    try{const f=THREE.ShapeUtils.triangulateShape(p.map(v=>new THREE.Vector2(...v)),[]);f.forEach(t=>{const v=t.map(i=>[p[i][0],h,-p[i][1]]);roofs.quad(v[0],v[1],v[2],v[2],col('#6d6a66'))})}catch{}
    if(b[0]>150){let x=0,y=0;p.forEach(v=>{x+=v[0];y+=v[1]});roofs.box(x/p.length,h+7,-y/p.length,34,14,28,col('#77716a'))}}
  const facade=(kind,lit)=>(c,W)=>{let k=23+kind*7;const r=()=>(k=(k*7919+17)%10007)/10007;c.fillStyle=lit?'#000':kind===2?'#7d8790':'#e6ded2';c.fillRect(0,0,W,W);const nx=[8,10,16][kind],ny=8,cw=W/nx,ch=W/ny;for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const on=r()<[.22,.28,.3][kind],v=r();const m=kind===2?.06:.24,X=x*cw+cw*m,Y=y*ch+ch*(kind===2?.12:.25),ww=cw*(1-2*m),hh=ch*(kind===2?.7:.5);if(lit){if(on){c.fillStyle=v<.7?'#ffc67a':'#ffe9c4';c.globalAlpha=.35+v*.5;c.fillRect(X,Y,ww,hh);c.globalAlpha=1}}else{c.fillStyle=`rgb(${50+v*30},${60+v*34},${74+v*40})`;c.fillRect(X,Y,ww,hh)}}};
  city.forEach((b,k)=>{if(b.p.length)G.add(b.mesh(lam({map:canvas(256,256,facade(k,false),{repeat:true,aniso:4}),emissiveMap:canvas(256,256,facade(k,true),{repeat:true,aniso:4}),emissive:'#fff',emissiveIntensity:.75}),false,false))});
  // Bromo Seltzer clock tower
  { const b=D.bromo,cx=(b[0][0]+b[2][0])/2,cy=(b[0][1]+b[2][1])/2,ry=Math.atan2(b[1][1]-b[0][1],b[1][0]-b[0][0]),T=col('#cdb491');roofs.box(cx,STREET+118,-cy,31,236,31,T,ry);roofs.box(cx,STREET+243,-cy,38,14,38,T,ry);roofs.box(cx,STREET+262,-cy,33,26,33,T,ry);roofs.box(cx,STREET+278,-cy,38,6,38,T,ry);
    const clock=canvas(256,256,(c,w)=>{c.fillStyle='#fff3d6';c.beginPath();c.arc(128,128,124,0,7);c.fill();c.strokeStyle='#3a3026';c.lineWidth=8;c.stroke();c.lineCap='round';for(let i=0;i<12;i++){const a=i*Math.PI/6;c.lineWidth=7;c.beginPath();c.moveTo(128+Math.cos(a)*96,128+Math.sin(a)*96);c.lineTo(128+Math.cos(a)*112,128+Math.sin(a)*112);c.stroke()}c.lineWidth=11;c.beginPath();c.moveTo(128,128);c.lineTo(66,96);c.stroke();c.lineWidth=7;c.beginPath();c.moveTo(128,128);c.lineTo(134,38);c.stroke()});
    for(let i=0;i<4;i++){const a=ry+i*Math.PI/2,m=new THREE.Mesh(new THREE.CircleGeometry(13,32),new THREE.MeshBasicMaterial({map:clock,color:'#ffe9c0'}));m.position.set(cx+Math.sin(a)*15.8,STREET+215,-cy+Math.cos(a)*15.8);m.rotation.y=a;G.add(m)}}
  // the football stadium to the south
  if(D.m.length){D.m.forEach((a,i)=>{const e=D.m[(i+1)%D.m.length];both(roofs,[a[0],STREET,-a[1]],[e[0],STREET,-e[1]],[e[0],STREET+145,-e[1]],[a[0],STREET+145,-a[1]],col('#8a7f78'))})}
  // ---- city ground, Eutaw Street and trees
  const land=new THREE.Mesh(new THREE.RingGeometry(1,7000,48,1).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:canvas(512,512,(c,w)=>{c.fillStyle='#6b6c66';c.fillRect(0,0,w,w);for(let y=0;y<4;y++)for(let x=0;x<4;x++){const k=rnd();c.fillStyle=k<.25?'#59694a':k<.6?'#7b786f':'#6f6a63';c.fillRect(x*128+10,y*128+10,108,108);for(let i=0;i<9;i++){c.fillStyle=['#8d8a83','#5c5a57','#7f6a5e','#4e5d42'][i%4];c.fillRect(x*128+14+rnd()*80,y*128+14+rnd()*80,8+rnd()*22,8+rnd()*22)}}},{repeat:true,aniso:maxA})}));land.geometry.dispose();land.geometry=(()=>{const s=new THREE.Shape;s.absarc(0,0,9000,0,Math.PI*2);s.holes.push(new THREE.Path(bowl.map(p=>new THREE.Vector2(...p))));return new THREE.ShapeGeometry(s,24).rotateX(-Math.PI/2)})();{const uv=land.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/1300,uv.getY(i)/1300)}land.position.y=STREET-2.2;G.add(land);
  { const[a,b]=w,l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,ny=-(b[0]-a[0])/l,o=62;const g=new Build;g.quad([a[0]+nx*o,0,-(a[1]+ny*o)].map((v,i)=>i===1?STREET:v),[a[0],STREET,-a[1]],[b[0],STREET,-b[1]],[b[0]+nx*o,STREET,-(b[1]+ny*o)],WHITE,[0,0,o/14,0,o/14,l/14,0,l/14]);const pv=pave.clone();pv.repeat.set(1,1);pv.needsUpdate=true;G.add(g.mesh(lam({map:pv,side:2}),false))
    // lamps and people on Eutaw Street
    for(let t=.02;t<1;t+=.035){const x=lerp(a[0],b[0],t)+nx*20,y=lerp(a[1],b[1],t)+ny*20;solid.bar([x,STREET,-y],[x,STREET+13,-y],.22,DARK)}
    for(let i=0;i<500;i++){const t=rnd(),d=6+rnd()*48;spots.push([lerp(a[0],b[0],t)+nx*d,STREET,-(lerp(a[1],b[1],t)+ny*d),1])}
    for(let i=0;i<260;i++){const u=rnd(),v=rnd();const x=lerp(lerp(226,186,u),lerp(320,250,u),v*.96),y=lerp(lerp(238,300,u),lerp(178,322,u),v*.96);spots.push([x,STREET+3.2,-y,1])}}
  const trees=[];for(let i=0;i<150;i++){const a=rnd()*6.28,d=640+rnd()*900,x=Math.sin(a)*d+40,y=Math.cos(a)*d+100;trees.push([x,STREET-2,-y,.8+rnd()*.7])}
  for(let i=0;i<7;i++){const t=i/6;trees.push([lerp(-168,-78,t),STREET-1,-(lerp(462,500,t)+rnd()*16),.9+rnd()*.35])}
  { const g=new THREE.IcosahedronGeometry(11,2),q=g.attributes.position;for(let i=0;i<q.count;i++){const n=1+.2*Math.sin(q.getX(i)*1.3+q.getY(i)*.9)+.14*Math.sin(q.getZ(i)*1.9+q.getX(i));const v=new THREE.Vector3(q.getX(i),q.getY(i),q.getZ(i));g.attributes.normal.setXYZ(i,...v.clone().normalize().toArray());q.setXYZ(i,v.x*n,v.y*n*1.15+19,v.z*n)}const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:'#ffffff'}),trees.length),M=new THREE.Matrix4,C=new THREE.Color;trees.forEach((t,i)=>{M.makeScale(t[3],t[3],t[3]).setPosition(t[0],t[1],t[2]);m.setMatrixAt(i,M);m.setColorAt(i,C.set('#3f5c2e').multiplyScalar(.75+rnd()*.5))});m.castShadow=true;G.add(m)}
  // ---- scoreboard in center field
  // The board that went up for 2026: one screen of about 7,466 square feet, with the old clock back on top.
  // The width and height are read off a photo, since only the area is published.
  const board=new THREE.Group,BW=116,BH=64,bx=104,by=449,bz=40,bry=-10*D2R;board.position.set(bx,0,-by);board.rotation.y=bry;const bb=new Build,mid=bz+BH/2,GREEN=col('#1d4b3a');
  bb.box(0,mid,-3,BW+3,BH+3,5.6,GREEN);bb.box(0,mid,-9,BW-8,BH-6,7,DARK);for(const x of[-52,-26,0,26,52]){bb.bar([x,STREET,-9],[x,bz+4,-9],1.3,STEEL);bb.bar([x,STREET,-22],[x,bz+BH,-13],1,STEEL)}
  for(const z of[0,5]){bb.bar([-54,bz+BH+2+z,-6],[54,bz+BH+2+z,-6],.45,DARK)}for(let x=-54;x<54;x+=6){bb.bar([x,bz+BH+2,-6],[x+3,bz+BH+7,-6],.3,DARK);bb.bar([x+3,bz+BH+7,-6],[x+6,bz+BH+2,-6],.3,DARK)}
  board.add(bb.mesh(lam()));
  const bc=document.createElement('canvas');bc.width=1160;bc.height=640;const bt=new THREE.CanvasTexture(bc);bt.colorSpace=THREE.SRGBColorSpace;bt.anisotropy=maxA;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(BW,BH),new THREE.MeshBasicMaterial({map:bt,toneMapped:false}));face.position.set(0,mid,.1);board.add(face);
  const ck=new THREE.Mesh(new THREE.PlaneGeometry(32,24),new THREE.MeshBasicMaterial({alphaTest:.4,side:2,map:canvas(1024,768,(c,w)=>{const X=512,Y=470,R=216;c.lineCap='round';c.strokeStyle='#b9c6bd';
      for(const s of[-1,1])for(const[x,y,q]of[[300,130,74],[372,196,50],[262,214,42],[440,224,34]]){c.lineWidth=20;c.beginPath();for(let i=0;i<=40;i++){const a=i/40*8.4,k=q*(1-i/52);const u=X+s*(x+Math.cos(a)*k),v=Y+y+Math.sin(a)*k-40;i?c.lineTo(u,v):c.moveTo(u,v)}c.stroke()}
      c.fillStyle='#b9c6bd';c.fillRect(16,Y+R+38,w-32,22);c.beginPath();c.arc(X,Y,R+24,0,7);c.fill();c.fillStyle='#d9a42c';c.beginPath();c.arc(X,Y,R+6,0,7);c.fill();c.fillStyle='#fff5d8';c.beginPath();c.arc(X,Y,R-10,0,7);c.fill();
      c.strokeStyle='#1c2a22';for(let i=0;i<12;i++){const a=i*Math.PI/6;c.lineWidth=i%3?14:24;c.beginPath();c.moveTo(X+Math.cos(a)*150,Y+Math.sin(a)*150);c.lineTo(X+Math.cos(a)*188,Y+Math.sin(a)*188);c.stroke()}
      c.strokeStyle='#e0592a';c.lineWidth=24;c.beginPath();c.moveTo(X,Y);c.lineTo(X+96,Y+22);c.stroke();c.lineWidth=17;c.beginPath();c.moveTo(X,Y);c.lineTo(X-14,Y-160);c.stroke();
      c.font='400 118px Graduate,Georgia,serif';c.textAlign='center';c.textBaseline='alphabetic';[...'ORIOLES'].forEach((t,i)=>{const a=(i-3)*.36;c.save();c.translate(X+Math.sin(a)*(R+46),Y-Math.cos(a)*(R+46));c.rotate(a);c.lineWidth=16;c.strokeStyle='#5b1d0a';c.strokeText(t,0,0);c.fillStyle='#ff7a3d';c.fillText(t,0,0);c.restore()})},{aniso:maxA})}));ck.position.set(0,bz+BH+13.6,-1);board.add(ck);G.add(board);
  // ---- hand-operated style board on the right field wall
  const rc=document.createElement('canvas');rc.width=1536;rc.height=256;const rt=new THREE.CanvasTexture(rc);rt.colorSpace=THREE.SRGBColorSpace;rt.anisotropy=maxA;
  { const A=at(75.2,fence(75.2).d-.5),B=at(87.4,fence(87.4).d-.5),h0=6.4,h1=20,g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute([A[0],h0,-A[1],B[0],h0,-B[1],B[0],h1,-B[1],A[0],h1,-A[1]],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();G.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:rt,emissiveMap:rt,emissive:'#fff',emissiveIntensity:.35,side:2})))}
  // distances on the fence
  for(const[a,n,s]of[[1.2,333,1],[17.5,363,1],[27.6,376,1],[38.6,410,1],[67.6,373,1.5],[88.7,318,1.3]]){const f=fence(a),e=.4,g1=at(a-e,fence(a-e).d-.35),g2=at(a+e,fence(a+e).d-.35),t=canvas(128,64,c=>{c.fillStyle='#ffe9a8';c.font='800 58px Overpass,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(n,64,35)}),m=new THREE.Mesh(new THREE.PlaneGeometry(8.4*s,4.2*s),new THREE.MeshBasicMaterial({map:t,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set((g1[0]+g2[0])/2,f.h>10?15.5:4.2,-(g1[1]+g2[1])/2);m.rotation.y=Math.atan2(-(g2[1]-g1[1])*-1,g2[0]-g1[0]);G.add(m)}
  // ---- light banks on the roof line
  const lamps=[],bank=(x,y,z,face,n=9,rows=4)=>{const s=Math.sin(face),k=Math.cos(face);for(let r=0;r<rows;r++)for(let i=0;i<n;i++){const u=(i-(n-1)/2)*3.6;lamps.push([x+u*k,y+r*3.8,z-u*s,face])}solid.box(x-s*1.1,y+5.7,z-k*1.1,n*3.6+1.5,17,.8,DARK,face);for(const u of[-10,10])solid.bar([x+u*k-s*2,y-13,z-u*s-k*2],[x+u*k-s*2,y+12,z-u*s-k*2],.6,STEEL)};
  for(const i of[3,11,17,30,37,45]){const s=up[Math.min(i,up.length-1)],p=S3(s,176,150);bank(...p,Math.atan2(-s[2],s[3]))}
  // one long rack over the left field deck and one on the warehouse roof
  for(const k of[-1,1]){const s=up[up.length-8+k*3],p=S3(s,176,160);bank(...p,Math.atan2(-LN[0],LN[1]),14,4)}
  for(const k of[-1,1]){const d=[-.566,.825],x=284+d[0]*k*31,y=384+d[1]*k*31;bank(x,150,-y,Math.atan2(-.825,.566),15,4)}
  const lg=new THREE.CircleGeometry(1.5,12),lm=new THREE.InstancedMesh(lg,new THREE.MeshBasicMaterial({color:new THREE.Color(3,2.9,2.6),toneMapped:false}),lamps.length),LM=new THREE.Matrix4;lamps.forEach((l,i)=>{LM.makeRotationY(l[3]).setPosition(l[0],l[1],l[2]);lm.setMatrixAt(i,LM)});G.add(lm);
  // one soft glow for each bank
  const glow=canvas(128,128,(c,w)=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,247,226,.95)');g.addColorStop(.18,'rgba(255,236,200,.42)');g.addColorStop(.5,'rgba(255,220,170,.1)');g.addColorStop(1,'rgba(255,214,160,0)');c.fillStyle=g;c.fillRect(0,0,w,w)});
  for(let i=0,j=0;i<lamps.length;i+=j){j=0;const f=lamps[i][3];let x=0,y=0,z=0;while(i+j<lamps.length&&lamps[i+j][3]===f){x+=lamps[i+j][0];y+=lamps[i+j][1];z+=lamps[i+j][2];j++}const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));s.scale.set(110,78,1);s.position.set(x/j+Math.sin(f)*4,y/j,z/j+Math.cos(f)*4);s.renderOrder=5;G.add(s)}
  // ---- flags over the right field court
  const flags=new Build,fcol=['#e8541a','#17181a','#f4efe2'],time={value:0};
  for(let i=0;i<9;i++){const t=i/8,x=lerp(236,190,t),y=lerp(226,304,t),z=STREET+3;solid.bar([x,z,-y],[x,z+38,-y],.25,col('#d8d4c8'));const k=col(fcol[i%3]);for(let j=0;j<8;j++)flags.quad([x+j*1.2,z+29,-y],[x+(j+1)*1.2,z+29,-y],[x+(j+1)*1.2,z+36.5,-y],[x+j*1.2,z+36.5,-y],k,[j/8,i,(j+1)/8,i,(j+1)/8,i+.9,j/8,i+.9])}
  const fm=lam({side:2});fm.onBeforeCompile=s=>{s.uniforms.t=time;s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;float k=uv.x;transformed.z+=sin(k*7.-t*5.+floor(uv.y)*1.7)*k*1.7;transformed.y-=k*k*1.6+sin(k*5.-t*4.)*k*.4;')};G.add(flags.mesh(fm,false,false));
  // ---- hand the static pieces over
  const archTex=canvas(512,512,(c,W,H)=>{c.fillStyle='#8a5441';c.fillRect(0,0,W,H);for(let i=0;i<5000;i++){c.fillStyle=`rgba(${rnd()<.5?'60,20,8':'205,150,120'},${rnd()*.18})`;c.fillRect(rnd()*W,rnd()*H,6,3)}c.fillStyle='#c9b79c';c.fillRect(0,40,W,14);c.fillRect(0,H-26,W,26);for(const x of[0]){c.fillStyle='#241712';c.beginPath();c.moveTo(110,H-26);c.lineTo(110,250);c.arc(256,250,146,Math.PI,0);c.lineTo(402,H-26);c.fill();c.strokeStyle='#c9b79c';c.lineWidth=14;c.beginPath();c.arc(256,250,153,Math.PI,0);c.stroke();c.fillStyle='rgba(255,190,110,.35)';c.fillRect(120,330,272,150);c.fillStyle='#1c3a2c';for(let i=0;i<5;i++)c.fillRect(120+i*66,110,8,376);void x}},{repeat:true,aniso:maxA});
  G.add(solid.mesh(lam()),trim.mesh(lam()),seats.mesh(lam({map:seatMat})),brick.mesh(lam({map:archTex,side:2})),roofs.mesh(lam(),false,false));
  const suite=(lit)=>(c,W,H)=>{c.fillStyle=lit?'#000':'#1b2b25';c.fillRect(0,0,W,H);for(let i=0;i<4;i++){const x=i*W/4;const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,lit?'#ffd89a':'#6f5a3e');g.addColorStop(1,lit?'#8a5426':'#2c2a26');c.fillStyle=g;c.fillRect(x+6,12,W/4-12,H-34);c.fillStyle=lit?'#000':'#16342a';c.fillRect(x+W/8-1,12,3,H-34);if(lit){c.fillStyle='rgba(20,12,6,.75)';for(let j=0;j<3;j++){const px=x+14+rnd()*(W/4-34);c.beginPath();c.arc(px+5,H*.55,5,0,7);c.fill();c.fillRect(px,H*.6,11,H*.3)}}}};
  G.add(glass.mesh(lam({map:canvas(512,128,suite(false),{repeat:true,aniso:maxA}),emissiveMap:canvas(512,128,suite(true),{repeat:true,aniso:maxA}),emissive:'#fff',emissiveIntensity:.9}),false,false));
  // LED ribbon along the upper deck
  const rib=canvas(2048,32,(c,w)=>{c.fillStyle='#0a0d0b';c.fillRect(0,0,w,32);c.font='800 25px Overpass,Arial,sans-serif';c.textBaseline='middle';for(let i=0;i<4;i++){c.fillStyle='#ff7a33';c.fillText('HOME RUN DERBY',i*512+20,18);c.fillStyle='#fff0d0';c.fillText('CAMDEN YARDS',i*512+275,18)}},{repeat:true}),ribbon=new Build;let q=0;for(let i=0;i<up.length-1;i++){const a=up[i],b=up[i+1],A=S3(a,111.1,71.3),B=S3(b,111.1,71.3),l=Math.hypot(A[0]-B[0],A[2]-B[2]),cw=cwise(a,b),A2=S3(a,111.1,75.6),B2=S3(b,111.1,75.6),u0=q/290,u1=(q+l)/290;cw?ribbon.quad(B,A,A2,B2,WHITE,[-u1,0,-u0,0,-u0,1,-u1,1]):ribbon.quad(A,B,B2,A2,WHITE,[u0,0,u1,0,u1,1,u0,1]);q+=l}
  G.add(ribbon.mesh(new THREE.MeshBasicMaterial({map:rib,toneMapped:false}),false,false));
  const crowd=makeCrowd(spots,quality,time);G.add(crowd.mesh);
  return{group:G,time,crowd,board:{canvas:bc,texture:bt,edge:[bx-Math.cos(bry)*(BW/2+2),-by+Math.sin(bry)*(BW/2+2)]},wall:{canvas:rc,texture:rt},ribbon:rib};
}

// ---------- The crowd: one quad each, drawn from a sheet of painted fans
export function makeCrowd(spots,quality,time){
  const N=16,cw=64,ch=96,sheet=document.createElement('canvas');sheet.width=N*cw;sheet.height=2*ch;const c=sheet.getContext('2d');
  const tops=['#e8541a','#f0e9da','#1d1e20','#e8541a','#d9632b','#8b9299','#f0e9da','#e8541a','#2b2c2f','#c9c2b4','#e8541a','#3c5a7a','#f0e9da','#17181a','#e8541a','#7a2f2a'],skins=['#e0b08c','#8a5a3c','#c98f68','#f0c8a6','#6b4329','#b57a54'],hats=['#17181a','#e8541a',null,'#17181a','#17181a',null,'#e8541a',null];
  for(let p=0;p<2;p++)for(let i=0;i<N;i++){const x=i*cw+cw/2,y=p*ch,s=skins[(i*5+2)%skins.length],t=tops[i],h=hats[i%hats.length];c.save();c.lineCap='round';
    const up=p?-8:0;c.fillStyle=i%3?'#3b4250':'#8d8471';c.fillRect(x-14,y+72+up,28,24-up);
    c.strokeStyle=t;c.lineWidth=10;if(p){c.beginPath();c.moveTo(x-15,y+48+up);c.lineTo(x-23,y+22);c.moveTo(x+15,y+48+up);c.lineTo(x+22,y+(i%2?18:26));c.stroke();c.fillStyle=s;c.beginPath();c.arc(x-24,y+15,5,0,7);c.arc(x+23,y+(i%2?11:19),5,0,7);c.fill()}else{c.beginPath();c.moveTo(x-16,y+50);c.lineTo(x-18,y+72);c.moveTo(x+16,y+50);c.lineTo(x+17,y+72);c.stroke()}
    c.fillStyle=t;c.beginPath();c.roundRect(x-18,y+40+up,36,38,9);c.fill();c.fillStyle='rgba(0,0,0,.16)';c.fillRect(x+6,y+44+up,11,32);
    c.fillStyle=s;c.fillRect(x-5,y+34+up,10,10);c.beginPath();c.ellipse(x,y+27+up,10,12,0,0,7);c.fill();
    c.fillStyle=h||['#2a1d14','#6b4a2a','#17130f','#b08a52'][i%4];c.beginPath();c.ellipse(x,y+21+up,11,9,0,Math.PI,0);c.fill();if(h)c.fillRect(x-13,y+20+up,26,3);else c.fillRect(x-11,y+20+up,3,i%2?14:5),c.fillRect(x+8,y+20+up,3,i%2?14:5);c.restore()}
  const tex=new THREE.CanvasTexture(sheet);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  for(let i=spots.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[spots[i],spots[j]]=[spots[j],spots[i]]}
  const n=spots.length,g=new THREE.InstancedBufferGeometry,off=new Float32Array(n*4),inf=new Float32Array(n*3);
  spots.forEach((s,i)=>{off.set(s,i*4);inf.set([Math.floor(rnd()*N),rnd(),.86+rnd()*.28],i*3)});
  g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('off',new THREE.InstancedBufferAttribute(off,4));g.setAttribute('inf',new THREE.InstancedBufferAttribute(inf,3));g.instanceCount=n;
  const u={map:{value:tex},t:time,cheer:{value:0},light:{value:new THREE.Color(1,1,1)},sun:{value:new THREE.Vector3},sunMap:{value:null},sunMatrix:{value:new THREE.Matrix4},fogColor:{value:new THREE.Color},fogNear:{value:1},fogFar:{value:1}};
  const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:`attribute vec4 off;attribute vec3 inf;uniform float t,cheer;varying vec2 vUv;varying float vL;varying float vD;
  void main(){float ph=inf.y*6.2832,on=step(inf.y*.92+.04,cheer),hop=on*abs(sin(t*(5.5+inf.y*2.5)+ph))*.75;
    vec3 p=off.xyz;p.y+=hop+on*.75;vec2 look=normalize(cameraPosition.xz-p.xz);float w=2.25,h=3.5+on*.25;
    p.xz+=vec2(look.y,-look.x)*position.x*w*(inf.z>1.?1.:-1.)*(1.+.03*sin(t*1.3+ph));p.y+=position.y*h;
    p.xz+=vec2(look.y,-look.x)*sin(t*.9+ph)*.05*position.y;
    vUv=vec2((inf.x+position.x*.94+.5)/16.,(position.y*.98+.01+(on>.5?0.:1.))/2.);vL=off.w*inf.z;vec4 e=viewMatrix*vec4(p,1.);vD=-e.z;gl_Position=projectionMatrix*e;}`,
  fragmentShader:`uniform sampler2D map;uniform vec3 light,fogColor;uniform float fogNear,fogFar;varying vec2 vUv;varying float vL;varying float vD;
  void main(){vec4 c=texture2D(map,vUv);if(c.a<.45)discard;vec3 k=c.rgb*light*vL;k=mix(k,fogColor,smoothstep(fogNear,fogFar,vD));gl_FragColor=vec4(k,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,side:2});
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;
  return{mesh,count:n,uniforms:u,limit(k){g.instanceCount=Math.round(n*k)}};
}

// ---------- Sky: painted once from the sun's position, then only a textured dome
export function buildSky(sun,look){
  const W=1024,H=512,t=canvas(W,H,(c)=>{const im=c.createImageData(W,H),h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)},ns=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=x-i,g=y-j,e=z-k,s=v=>v*v*(3-2*v),q=(a,b,d)=>h2(a+d*57,b+d*113),l=d=>lerp(lerp(q(i,j,d),q(i+1,j,d),s(f)),lerp(q(i,j+1,d),q(i+1,j+1,d),s(f)),s(g));return lerp(l(k),l(k+1),s(e))},fb=(x,y,z)=>{let a=.5,v=0;for(let i=0;i<5;i++){v+=a*ns(x,y,z);x*=2.03;y*=2.03;z*=2.03;a*=.5}return v};
    const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),stops=look?.stops||[[0,[238,170,128]],[.05,[232,160,138]],[.13,[196,152,166]],[.26,[128,140,182]],[.5,[72,104,160]],[1,[38,66,118]]],warm=look?.warm||[[0,[255,196,116]],[.05,[255,178,104]],[.13,[246,160,112]],[.26,[190,156,152]],[.5,[92,118,166]],[1,[40,68,120]]];
    const ramp=(s,v)=>{for(let i=1;i<s.length;i++)if(v<=s[i][0])return mix(s[i-1][1],s[i][1],(v-s[i-1][0])/(s[i][0]-s[i-1][0]));return s[s.length-1][1]};
    for(let y=0;y<H;y++){const el=Math.PI*(.5-(y+.5)/H),sy=Math.sin(el),ce=Math.cos(el);for(let x=0;x<W;x++){const az=(x/W)*2*Math.PI-Math.PI,dx=Math.cos(az)*ce,dz=Math.sin(az)*ce,s=dx*sun.x+sy*sun.y+dz*sun.z,v=Math.max(0,sy);
      let k=mix(ramp(stops,v),ramp(warm,v),clamp((s+.35)/1.25)**1.4);const gl=Math.pow(clamp(s),60)*.7+Math.pow(clamp(s),600)*2;k=[k[0]+255*gl,k[1]+215*gl,k[2]+150*gl];
      if(sy>.015){const q=1/(sy+.16),cx=dx*q*1.5,cz=dz*q*1.5,n=fb(cx+3,cz*1.8+7,1.3),cov=clamp((n-.5)*4.6)*clamp(sy*9)*clamp(1.5-sy*1.1),n2=fb(cx+3+sun.x*.16,cz*1.8+7+sun.z*.16,1.3),lit=clamp((n-n2)*5+.55),cl=mix(look?.shade||[126,112,142],mix(look?.cloud||[255,196,160],[255,214,150],clamp(s)),lit);k=mix(k,cl,cov*.86)}
      if(sy<0)k=mix(k,look?.below||[120,112,104],clamp(-sy*14));const o=(y*W+x)*4;im.data[o]=k[0];im.data[o+1]=k[1];im.data[o+2]=k[2];im.data[o+3]=255}}c.putImageData(im,0,0)});
  const m=new THREE.Mesh(new THREE.SphereGeometry(9500,48,24),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false}));
  // match the painted azimuth to the sphere's own mapping
  m.geometry.attributes.uv.array.forEach((_,i,a)=>{if(i%2)return;const p=m.geometry.attributes.position,j=i/2,X=p.getX(j),Z=p.getZ(j);void X;void Z;a[i]=1-a[i]});
  m.scale.x=-1;m.renderOrder=-1;return m;
}
export const outline=P;
export const SUN=(()=>{const e=13*D2R,a=-107*D2R;return new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e))})();

// ---------- Dusk light: low sun with one shadow map drawn a single time, sky light, and the ballpark lights
export function light(scene,renderer,park,quality,look={}){
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const dir=look.sun||SUN,dome=buildSky(dir,look.sky);scene.add(dome);scene.fog=new THREE.Fog(...(look.fog||['#c4a49c',700,8200]));
  const sky=new THREE.HemisphereLight(...(look.hemi||['#b4c0ea','#8a7a62',2.1])),lamps=new THREE.DirectionalLight(...(look.lamps||['#fff1dc',1.7])),sun=new THREE.DirectionalLight(...(look.light||['#ffb673',3.4])),c=sun.shadow.camera,mid=new THREE.Vector3(...(look.mid||[60,0,-150]));
  lamps.position.set(-.15,1,.42);sun.position.copy(dir).multiplyScalar(1500).add(mid);sun.target.position.copy(mid);
  c.left=-700;c.right=700;c.top=400;c.bottom=-400;c.near=100;c.far=2900;const n=quality>0?4096:2048;sun.castShadow=true;sun.shadow.mapSize.set(n,n);sun.shadow.bias=-.0008;sun.shadow.normalBias=1.2;
  scene.add(sky,lamps,sun,sun.target);
  const u=park.crowd.uniforms;u.light.value.set(...(look.crowd||[.98,.92,.92]));u.fogColor.value.copy(scene.fog.color);u.fogNear.value=scene.fog.near;u.fogFar.value=scene.fog.far;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;return{sky,lamps,sun,dome};
}
