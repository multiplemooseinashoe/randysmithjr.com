// Where you can play: Camden Yards and the full-size fields in Denver.
// Denver measurements come from ../../diamonds/fields.js, the same file the Baseball in Denver map uses.
import {fence,ground,inPitch,outline,offBoard} from './park.js';
import data from './park-data.js';
const R2D=180/Math.PI;
export const inside=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[u,v]=p[j];if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c}return c};
// Air density against sea level, from the standard atmosphere
const thin=feet=>(1-6.87535e-6*feet)**4.2559;
const HOME=17;                     // feet above sea level at Camden Yards
export const FENCE=8,OPEN=350;     // assumed fence height, and the home run line where there's no fence
const COORS=[347,390,415,375,350]; // published distances

export const camden={id:'camden',u:'camden-yards',name:'Camden Yards',place:'Baltimore',e:HOME,air:1,d:[333,363,410,373,318],fence,ground,inPitch,outline,hits:(x,y,z)=>offBoard(x,y,z)?'board':z<119&&inside(data.ware,x,y),wall:'warehouse'};

const steps=a=>{const p=[];let x=0,y=0;for(let i=0;i<a.length;i+=2)p.push([x+=a[i],y+=a[i+1]]);return p};
function denver(f){
  const open=!f.f,arc=[];for(let a=-45;a<=45;a+=5)arc.push([OPEN*Math.sin(a/R2D),OPEN*Math.cos(a/R2D)]);
  const edge=open?arc:f.f,q=Math.SQRT1_2,l=edge[0],r=edge[edge.length-1],lim=[l,r].map(p=>Math.atan2(p[0],p[1])*R2D+45);
  // foul ground is a plain 35-foot apron: the real ones weren't measured
  const pole=[f.d?f.d[0]:OPEN,f.d?f.d[4]:OPEN],pitch=[...edge,[pole[1]*q+22,pole[1]*q-26],[72,10],[30,-40],[-30,-40],[-72,10],[-pole[0]*q-22,pole[0]*q-26]].reverse();
  const range=a=>{a=Math.min(lim[1]-.2,Math.max(lim[0]+.2,a));const dx=Math.sin((a-45)/R2D),dy=Math.cos((a-45)/R2D);let b=1e9;for(let i=0;i<edge.length-1;i++){const [x,y]=edge[i],[u,v]=edge[i+1],ex=u-x,ey=v-y,k=dx*ey-dy*ex,t=(x*ey-y*ex)/k,s=(x*dy-y*dx)/k;if(t>0&&s>=-.001&&s<=1.001)b=Math.min(b,t)}return b};
  const name=f.n+(f.id===87?', east field':f.id===88?', south field':'');
  return{id:f.id,u:f.u,name,place:f.h,e:f.e,air:thin(f.e)/thin(HOME),field:f,open,coors:f.id===149,d:f.id===149?COORS:f.d&&f.d.map(v=>5*Math.round(v/5)),edge,outline:pitch,
    fence:a=>({d:range(a),h:open?0:FENCE}),inPitch:(x,y)=>inside(pitch,x,y),ground:()=>0,hits:()=>false,wall:'building'};
}
const list=typeof FIELDS==='undefined'?[]:FIELDS.filter(f=>f.full&&f.u).map(denver).sort((a,b)=>b.e-a.e);
export const parks=[camden,...list];
export const find=u=>parks.find(p=>p.u===u);

// Buildings and trees are only needed once someone plays a Denver field
export async function surroundings(p){
  if(p.near)return p.near;
  const m=await import('./denver-data.js'),n=m.default[p.id],b=n.b.map(a=>({h:a[0],p:steps(a.slice(1))}));
  for(const x of b){const xs=x.p.map(v=>v[0]),ys=x.p.map(v=>v[1]);x.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]}
  const at=(x,y)=>b.find(c=>x>c.box[0]&&x<c.box[2]&&y>c.box[1]&&y<c.box[3]&&inside(c.p,x,y));
  p.near={b,r:n.r.map(a=>({local:a[0],p:steps(a.slice(1))})),t:n.t,m:Uint8Array.from(atob(n.m),c=>c.charCodeAt(0)),shell:p.coors?steps(m.coors):null};
  if(!p.coors){p.hits=(x,y,z)=>{const c=at(x,y);return!!c&&z<c.h}}
  return p.near;
}
