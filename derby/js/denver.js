// A full-size field in Denver. The fence, infield, buildings, streets, trees and the mountains on the horizon follow
// measurements; the fence height, benches and backstop are the same simple ones everywhere.
import * as THREE from '../lib/three.module.min.js';
import {Build,canvas,speckle,groundMat,grainTexture,makeCrowd,rnd} from './park.js';
import {inside,FENCE,OPEN} from './parks.js';
const D=Math.PI/180,lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),Q=Math.SQRT1_2,col=h=>new THREE.Color(h);
const REACH=1300; // feet of detailed ground around home plate

function trace(c,p,X,Y,close=true){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y)));if(close)c.closePath()}
function paint(c,w,x0,y0,s,f,near,turf){
  const k=w/s,X=x=>(x-x0)*k,Y=y=>(y0+s-y)*k,disc=(x,y,r)=>{c.beginPath();c.arc(X(x),Y(y),r*k,0,7);c.fill()},g=f.field,[ax,ay,ar]=g.a||[0,62,95],dirt=f.coors?'#9a6a48':'#b57f59';
  c.save();trace(c,f.outline,X,Y);c.clip();c.fillStyle=turf;c.fillRect(0,0,w,w);
  if(f.coors)for(const t of[1,-1])for(let i=-34;i<34;i+=2){c.save();c.translate(X(0),Y(0));c.rotate(t*Math.PI/4);c.fillStyle=t>0?'rgba(170,205,110,.14)':'rgba(14,50,20,.14)';c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore()}
  else for(let i=0;i<420;i++){const x=x0+rnd()*s,y=y0+rnd()*s,r=8+rnd()*34,h=c.createRadialGradient(X(x),Y(y),0,X(x),Y(y),r*k),t=rnd()<.55?'196,178,112':'54,84,34';h.addColorStop(0,`rgba(${t},.2)`);h.addColorStop(1,`rgba(${t},0)`);c.fillStyle=h;c.fillRect(X(x-r),Y(y+r),2*r*k,2*r*k)}
  if(f.coors){c.lineJoin='round';c.lineWidth=30*k;c.strokeStyle='#8f684c';trace(c,f.outline,X,Y);c.stroke()}
  c.save();trace(c,[[0,-22],[-400,378],[-400,700],[400,700],[400,378]],X,Y);c.clip();c.fillStyle=dirt;disc(ax,ay,ar);c.restore();
  trace(c,[[0,-22],[-ar*.72,ay],[ar*.72,ay]],X,Y);c.fillStyle=dirt;c.fill();
  if(g.g){c.save();trace(c,[[0,5],[-57.5,62.5],[0,120],[57.5,62.5]],X,Y);c.clip();c.fillStyle=turf;c.fillRect(0,0,w,w);if(f.coors)for(let i=-34;i<34;i+=2){c.save();c.translate(X(0),Y(0));c.rotate(Math.PI/4);c.fillStyle='rgba(170,205,110,.16)';c.fillRect(i*17*k,-700*k,17*k,1400*k);c.restore()}c.fillStyle=dirt;for(const[x,y]of[[63.6,63.6],[0,127.3],[-63.6,63.6]])disc(x,y,13);c.restore()}
  c.fillStyle=dirt;disc(0,59,9);disc(0,0,13);
  if(near){speckle(c,w,w,24000,.1);c.lineWidth=.05*k;for(let i=0;i<700;i++){const a=rnd()*6.28,r=3+rnd()*10;c.strokeStyle=`rgba(${rnd()<.5?'80,44,22':'235,190,145'},${.05+rnd()*.12})`;c.beginPath();c.arc(X(0),Y(0),r*k,a,a+.25+rnd()*.5);c.stroke()}
    for(const q of[-1,1])for(let i=0;i<60;i++){c.fillStyle=`rgba(80,44,22,${.05+rnd()*.1})`;c.beginPath();c.ellipse(X(q*(2.7+rnd()*1.6-.8)),Y(rnd()*4.4-2.2),(.2+rnd()*.35)*k,(.1+rnd()*.2)*k,rnd()*3,0,7);c.fill()}}
  c.strokeStyle='#f4f1e8';const line=(...p)=>{c.lineWidth=.36*k;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(X(x),Y(y)):c.moveTo(X(x),Y(y)));c.stroke()},[l,,,,r]=f.d||[OPEN,0,0,0,OPEN];
  line([-3,3],[-l*Q,l*Q]);line([3,3],[r*Q,r*Q]);for(const q of[-1,1])c.strokeRect(X(q>0?1.42:-5.42),Y(3),4*k,6*k);
  if(f.open){c.setLineDash([6*k,6*k]);c.lineWidth=.8*k;trace(c,f.edge,X,Y,false);c.stroke();c.setLineDash([])}
  c.fillStyle='#fffdf6';trace(c,[[0,0],[-.71,.71],[-.71,1.42],[.71,1.42],[.71,.71]],X,Y);c.fill();c.fillRect(X(-1),Y(60.75),2*k,.5*k);c.restore();
}

export async function buildDenver(renderer,quality,f,near,photoURL){
  const G=new THREE.Group,big=quality>0,A=Math.min(8,renderer.capabilities.getMaxAnisotropy()),lam=o=>new THREE.MeshLambertMaterial({vertexColors:true,...o}),time={value:0},spots=[],turf=f.coors?'#47733a':'#71803f',WHITE=col('#ffffff');
  const grain=grainTexture(),plane=(tex,x0,y0,s,lift,opt)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(s,s).rotateX(-Math.PI/2),groundMat(tex,grain,opt));m.position.set(x0+s/2,lift,-(y0+s/2));m.receiveShadow=true;m.renderOrder=opt?.transparent?1:0;return m},over=n=>({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-n,polygonOffsetUnits:-n});
  // ---- the ground: streets out to a quarter mile, the 2022 aerial photo around the field, then the field itself
  const land='#8b8763',photo=await new Promise(r=>{const i=new Image;i.onload=()=>r(i);i.onerror=()=>r(null);i.src=photoURL});
  const far=new THREE.Mesh(new THREE.RingGeometry(REACH*.7,16000,64,1).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:canvas(512,512,(c,w)=>{c.fillStyle='#8a8a7c';c.fillRect(0,0,w,w);for(let y=0;y<8;y++)for(let x=0;x<8;x++){c.fillStyle=['#7c8158','#8b8763','#888270','#6f7a50'][Math.floor(rnd()*4)];c.fillRect(x*64+4,y*64+4,56,56);for(let i=0;i<7;i++){c.fillStyle=['#5f6d40','#a39a88','#8d7768','#b5aea0'][i%4];c.fillRect(x*64+6+rnd()*44,y*64+6+rnd()*44,4+rnd()*8,4+rnd()*8)}}},{repeat:true,aniso:A})}));
  {const p=far.geometry.attributes.position,u=far.geometry.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/2600,p.getZ(i)/2600)}far.position.set(0,-.6,-180);G.add(far);
  G.add(plane(canvas(2048,2048,(c,w)=>{const s=REACH*2,k=w/s,X=x=>(x+REACH)*k,Y=y=>(180+REACH-y)*k;c.fillStyle=land;c.fillRect(0,0,w,w);speckle(c,w,w,30000,.12);
    for(let i=0;i<500;i++){const x=rnd()*w,y=rnd()*w,r=20+rnd()*90,g=c.createRadialGradient(x,y,0,x,y,r),t=rnd()<.5?'104,116,62':'168,154,112';g.addColorStop(0,`rgba(${t},.25)`);g.addColorStop(1,`rgba(${t},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
    c.lineCap=c.lineJoin='round';for(const [ww,cc]of[[1.25,'#a9a496'],[1,'#75746f']])for(const r of near.r){trace(c,r.p,X,Y,false);c.lineWidth=(r.local?30:46)*ww*k;c.strokeStyle=cc;c.stroke()}
    c.fillStyle='rgba(30,28,20,.22)';for(const b of near.b){trace(c,b.p.map(([x,y])=>[x+2,y]),X,Y);c.fill()}
  },{aniso:A}),-REACH,180-REACH,REACH*2,-.12));
  const n=Math.min(big?4096:2048,renderer.capabilities.maxTextureSize);
  if(photo){const g=canvas(photo.width,photo.height,(c,w,h)=>{c.drawImage(photo,0,0);c.globalCompositeOperation='destination-in';for(const v of[0,1]){const m=v?h:w,q=v?c.createLinearGradient(0,0,0,m):c.createLinearGradient(0,0,m,0);q.addColorStop(0,'transparent');q.addColorStop(.06,'#000');q.addColorStop(.94,'#000');q.addColorStop(1,'transparent');c.fillStyle=q;c.fillRect(0,0,w,h)}},{aniso:A}),m=new THREE.Mesh(new THREE.PlaneGeometry(600,520).rotateX(-Math.PI/2),groundMat(g,grain,over(1)));m.position.set(0,-.06,-190);m.receiveShadow=true;m.renderOrder=1;G.add(m)}
  const field=plane(canvas(n,n,(c,w)=>paint(c,w,-300,-60,600,f,false,turf),{aniso:A}),-300,-60,600,0,over(2));field.renderOrder=2;G.add(field);
  const inner=plane(canvas(2048,2048,(c,w)=>paint(c,w,-75,-30,150,f,true,turf),{aniso:A}),-75,-30,150,.03,over(3));inner.renderOrder=3;G.add(inner);
  const mound=new THREE.Mesh(new THREE.SphereGeometry(40,28,6,0,7,0,.226).translate(0,-38.98,0),groundMat(canvas(64,64,(c,w)=>{c.fillStyle=f.coors?'#9a6a48':'#b57f59';c.fillRect(0,0,w,w)}),grain));mound.scale.y=.95;mound.position.set(0,-.05,-59);mound.receiveShadow=true;G.add(mound);
  const solid=new Build,mesh=new Build,seats=new Build,brick=new Build,city=[new Build,new Build],STEEL=col('#8b9190'),both=(B,a,b,c,d,k,u,s)=>{B.quad(a,b,c,d,k,u,s);B.quad(b,a,d,c,k,u&&[u[2],u[3],u[0],u[1],u[6],u[7],u[4],u[5]],s)};
  solid.box(0,1.02,-60.5,2,.12,.5,WHITE);for(const[x,y]of[[63.6,63.6],[0,127.3],[-63.6,63.6]])solid.box(x,.12,-y,1.3,.26,1.3,WHITE,Math.PI/4);
  // ---- fences: chain link everywhere but Coors Field
  const run=(p,h,rail,pad)=>{let L=0;for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(pad)both(solid,[a[0],0,-a[1]],[b[0],0,-b[1]],[b[0],h,-b[1]],[a[0],h,-a[1]],col('#1f5a43'));else{mesh.quad([a[0],0,-a[1]],[b[0],0,-b[1]],[b[0],h,-b[1]],[a[0],h,-a[1]],WHITE,[L/4,0,(L+l)/4,0,(L+l)/4,h/4,L/4,h/4]);for(let t=0;t<l;t+=10){const x=lerp(a[0],b[0],t/l),y=lerp(a[1],b[1],t/l);solid.bar([x,0,-y],[x,h,-y],.11,STEEL)}}
      solid.bar([a[0],h,-a[1]],[b[0],h,-b[1]],rail?.24:.1,rail?col('#f2c230'):STEEL);L+=l}};
  const o=f.outline,ends=[f.edge[0],f.edge[f.edge.length-1]];
  if(!f.open)run(f.edge,FENCE,true,f.coors);else f.edge.forEach(([x,y],i)=>{solid.bar([x,0,-y],[x,5,-y],.09,STEEL);solid.quad([x,3.4,-y],[x+2.2,3.4,-y],[x+2.2,5,-y],[x,5,-y],col('#e8541a'));solid.quad([x+2.2,3.4,-y],[x,3.4,-y],[x,5,-y],[x+2.2,5,-y],col('#e8541a'));void i});
  if(!f.coors){const m=o.length,sideR=[[72,10],[30,-40]],sideL=[[-30,-40],[-72,10]];
    if(f.open){run([[88,26],...sideR],4);run([...sideL,[-88,26]],4)}else{run([ends[1],o[m-1-f.edge.length],...sideR],4);run([...sideL,o[0],ends[0]],4)}
    run([[-30,-40],[30,-40]],22);run([[-30,-40],[-44,-22]],16);run([[30,-40],[44,-22]],16);
    for(const s of[-1,1]){const x=s*62,y=16,r=s*-.87;for(const t of[-13,0,13])for(const q of[-3,3])solid.bar([x+t*Math.cos(r)+q*Math.sin(r),0,-y-t*Math.sin(r)*-1+q*Math.cos(r)*1],[x+t*Math.cos(r)+q*Math.sin(r),7.4,-y+t*Math.sin(r)+q*Math.cos(r)],.12,STEEL);solid.box(x,7.6,-y,30,.35,8,col('#3f6b56'),-r);solid.box(x,1.5,-y,26,.25,1.2,col('#b9bfbe'),-r)}
  }
  const YEL=col('#ffd21f');for(const s of[-1,1]){const d=f.d?(s<0?f.d[0]:f.d[4]):OPEN;if(f.coors||!f.open)solid.bar([s*d*Q,0,-d*Q],[s*d*Q,f.coors?60:22,-d*Q],.26,YEL)}
  if(f.d&&!f.open)[[1.5,0],[22.5,1],[45,2],[67.5,3],[88.5,4]].forEach(([a,i])=>{const g=q=>{const d=f.fence(q).d-.4;return[d*Math.sin((q-45)*D),d*Math.cos((q-45)*D)]},p=g(a-.6),q=g(a+.6),t=canvas(128,64,c=>{c.fillStyle='#1c4a36';c.fillRect(0,0,128,64);c.fillStyle='#ffe9a8';c.font='800 50px Overpass,Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(f.d[i],64,35)}),m=new THREE.Mesh(new THREE.PlaneGeometry(9,4.5),new THREE.MeshBasicMaterial({map:t}));m.position.set((p[0]+q[0])/2,4.6,-(p[1]+q[1])/2);m.rotation.y=Math.atan2(q[1]-p[1],q[0]-p[0]);G.add(m)});
  // ---- people
  if(!f.coors){for(let i=0;i<150;i++){const s=rnd()<.5?-1:1,t=rnd();if(rnd()<.35)spots.push([(rnd()-.5)*70,0,46+rnd()*16,1]);else{const u=18+t*150,q=52+rnd()*14;spots.push([s*(u*Q+q*Q),0,-(u*Q-q*Q),1])}}
    for(let i=0;i<46;i++){const e=f.edge,j=Math.floor(rnd()*(e.length-1)),t=rnd(),x=lerp(e[j][0],e[j+1][0],t),y=lerp(e[j][1],e[j+1][1],t),r=1+(6+rnd()*22)/Math.hypot(x,y);if(!near.b.some(b=>inside(b.p,x*r,y*r)))spots.push([x*r,0,-y*r,1])}}
  // ---- buildings with their real footprints
  const tint=['#b98f78','#a9785f','#cbbda6','#c7c0b2','#9f8a7a','#8f6a58','#d3c8b6','#a7a49c'].map(col),roof=['#6f675f','#7d766c','#5c5651','#86796a'].map(col);
  for(const b of near.b){const tall=b.h>42?1:0,k=tint[Math.floor(rnd()*tint.length)],q=Math.floor(rnd()*4)/4;let s=0;b.p.forEach((a,i)=>{const e=b.p[(i+1)%b.p.length],l=Math.hypot(e[0]-a[0],e[1]-a[1]);city[tall].quad([a[0],-1,-a[1]],[e[0],-1,-e[1]],[e[0],b.h,-e[1]],[a[0],b.h,-a[1]],k,[s/96+q,0,(s+l)/96+q,0,(s+l)/96+q,b.h/96,s/96+q,b.h/96]);s+=l});
    const c=roof[Math.floor(rnd()*4)];try{THREE.ShapeUtils.triangulateShape(b.p.map(v=>new THREE.Vector2(...v)),[]).forEach(t=>{const v=t.map(i=>[b.p[i][0],b.h,-b.p[i][1]]);solid.quad(v[0],v[1],v[2],v[2],c)})}catch{}}
  const facade=(rows,cols)=>canvas(256,256,(c,w)=>{let k=31;const r=()=>(k=(k*7919+17)%10007)/10007;c.fillStyle='#ece6db';c.fillRect(0,0,w,w);const a=w/cols,b=w/rows;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const v=r();c.fillStyle=`rgb(${66+v*46},${80+v*50},${96+v*56})`;c.fillRect(x*a+a*.24,y*b+b*.24,a*.52,b*.5)}},{repeat:true,aniso:4});
  city.forEach((b,i)=>b.p.length&&G.add(b.mesh(lam({map:i?facade(8,9):facade(9,7)}))));
  // ---- trees where they're mapped
  if(near.t.length){const t=near.t,N=t.length/2,g=new THREE.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),m=1+.16*Math.sin(v.x*7+v.y*5)+.12*Math.sin(v.z*9+v.x*4);g.attributes.normal.setXYZ(i,v.x,v.y,v.z);p.setXYZ(i,v.x*m,v.y*m,v.z*m)}
    const leaf=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial,N),trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.6,1,1,6).translate(0,.5,0),new THREE.MeshLambertMaterial({color:'#6b5642'}),N),M=new THREE.Matrix4,C=new THREE.Color;
    for(let i=0;i<N;i++){const h=20+rnd()*24,w=h*(.3+rnd()*.1),x=t[i*2],z=-t[i*2+1];M.makeScale(w,h*.38,w).setPosition(x,h*.66,z);leaf.setMatrixAt(i,M);leaf.setColorAt(i,C.set(rnd()<.2?'#3f5a35':'#5d7538').multiplyScalar(.8+rnd()*.45));M.makeScale(1,h*.4,1).setPosition(x,0,z);trunk.setMatrixAt(i,M)}leaf.castShadow=true;G.add(leaf,trunk)}
  // ---- the mountains: the real horizon from this field, in three layers of haze
  const hills=new Build,rowsN=360;for(let L=2;L>=0;L--){const R=9000-(2-L)*350,base=[col('#66758f'),col('#7f8fab'),col('#a3b0c8')][L],snow=col('#f1f3f7'),at=i=>{const az=(180+i*.5-f.field.b)*D,h=Math.tan(near.m[L*rowsN+i]/50*D)*R;return{x:Math.sin(az)*R,z:-Math.cos(az)*R,h}};
    for(let i=0;i<rowsN-1;i++){const a=at(i),b=at(i+1);if(a.h<8&&b.h<8)continue;const top=L===0?250:L===1?265:215,ca=base.clone().lerp(snow,clamp((a.h-top)/70)*(L?.85:.35)),cb=base.clone().lerp(snow,clamp((b.h-top)/70)*(L?.85:.35)),foot=base.clone().lerp(col('#c9cdd6'),.55);
      const s=hills.c.length;hills.quad([b.x,-20,b.z],[a.x,-20,a.z],[a.x,a.h,a.z],[b.x,b.h,b.z],WHITE);[foot,foot,ca,foot,ca,cb].forEach((k,j)=>{hills.c[s+j*3]=k.r;hills.c[s+j*3+1]=k.g;hills.c[s+j*3+2]=k.b})}}
  if(hills.p.length){const m=hills.mesh(new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:2,toneMapped:false}),false,false);m.renderOrder=-.5;G.add(m)}
  let board=null;
  if(f.coors)board=stands(G,f,near.shell,solid,seats,brick,spots,A,lam);
  G.add(solid.mesh(lam()));if(seats.p.length)G.add(seats.mesh(lam({map:board.seat,side:2})),brick.mesh(lam({map:board.arch,side:2})));
  if(mesh.p.length){const t=canvas(128,128,(c,w)=>{c.clearRect(0,0,w,w);c.strokeStyle='rgba(205,210,208,.95)';c.lineWidth=2.2;for(let i=-w;i<2*w;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i+w,w);c.moveTo(i+w,0);c.lineTo(i,w);c.stroke()}},{repeat:true,aniso:A}),m=mesh.mesh(new THREE.MeshLambertMaterial({map:t,transparent:true,side:2,depthWrite:false}),false,false);m.renderOrder=4;G.add(m)}
  const crowd=makeCrowd(spots,quality,time);G.add(crowd.mesh);
  // late afternoon: the sun stands in the west, wherever that is for this field
  const az=(268-f.field.b)*D,el=24*D,sun=new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
  return{group:G,time,crowd,board:board&&board.face,wall:null,look:{sun,mid:[0,0,-200],fog:['#c3cbd6',1500,15000],hemi:['#bcd2f5','#9a9068',2.3],lamps:['#ffe6bf',1.3],light:['#ffe0b0',2.5],day:true,crowd:[1.12,1.08,1],
    sky:{stops:[[0,[214,222,232]],[.05,[196,212,232]],[.13,[160,190,226]],[.26,[118,162,214]],[.5,[74,126,192]],[1,[44,92,162]]],warm:[[0,[255,236,206]],[.05,[250,230,204]],[.13,[226,220,214]],[.26,[168,190,218]],[.5,[92,138,196]],[1,[48,96,164]]],shade:[168,178,198],cloud:[250,248,244],below:[176,180,170]}}};
}

// ---------- Coors Field: a simplified bowl between the measured field and the stadium's real outline.
// The purple row marks 5,280 feet, as it does in the real upper deck.
function stands(G,f,shell,solid,seats,brick,spots,A,lam){
  const mid=[0,190],ray=(poly,a)=>{const dx=Math.sin(a),dy=Math.cos(a);let b=0;for(let i=0;i<poly.length;i++){const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],ex=u-x,ey=v-y,k=dx*ey-dy*ex;if(Math.abs(k)<1e-9)continue;const X=x-mid[0],Y=y-mid[1],t=(X*ey-Y*ex)/k,s=(X*dy-Y*dx)/k;if(t>0&&s>=0&&s<=1)b=Math.max(b,t)}return b};
  const N=144,P=(i,o,z)=>{const s=S[(i+N)%N];return[s.x*(s.r+o)+mid[0],z,-(s.y*(s.r+o)+mid[1])]},S=[];
  for(let i=0;i<N;i++){const a=i/N*2*Math.PI,az=i/N*360,r=ray(f.outline,a),R=Math.min(ray(shell,a),r+265);S.push({x:Math.sin(a),y:Math.cos(a),r,R,az,room:R-r})}
  const mile=5280-f.e,seat=col('#ffffff'),purple=col('#b48ae8'),CON=col('#b3aa9a'),STEEL=col('#2f5f4a');
  const deck=(i,o0,o1,z0,z1,rows,fill,shade)=>{for(let r=0;r<rows;r++){const a=lerp(o0,o1,r/rows),b=lerp(o0,o1,(r+1)/rows),z=lerp(z0,z1,r/rows),Z=lerp(z0,z1,(r+1)/rows),L=S[i].r*2*Math.PI/N;
      solid.quad(P(i+1,a,z),P(i,a,z),P(i,b,z),P(i+1,b,z),CON,undefined,[.6*shade,.6*shade,.5*shade,.5*shade]);solid.quad(P(i+1,b,z),P(i,b,z),P(i,b,Z),P(i+1,b,Z),CON,undefined,[.5*shade,.5*shade,.8*shade,.8*shade]);
      const pr=z<=mile-f.gap&&Z>mile-f.gap;seats.quad(P(i+1,lerp(a,b,.62),z+.4),P(i,lerp(a,b,.62),z+.4),P(i,lerp(a,b,.74),z+2.4),P(i+1,lerp(a,b,.74),z+2.4),pr?purple:seat,[i*L/27,0,(i+1)*L/27,0,(i+1)*L/27,1,i*L/27,1],[.6*shade,.6*shade,shade,shade]);
      if(pr)solid.quad(P(i+1,lerp(a,b,.5),z+1.3),P(i,lerp(a,b,.5),z+1.3),P(i,lerp(a,b,.62),z+2.5),P(i+1,lerp(a,b,.62),z+2.5),col('#6a3fb0'));
      for(let t=.04;t<1;t+=2.05/L)if(!pr&&rnd()<fill){const p=P(i,lerp(a,b,.5),z+.3),q=P(i+1,lerp(a,b,.5),z+.3);spots.push([lerp(p[0],q[0],t),p[1],lerp(p[2],q[2],t),shade])}}};
  f.gap=0;const upper=s=>s.az>38&&s.az<318,eye=s=>s.az<16||s.az>352;
  for(let i=0;i<N;i++){const s=S[i],w=s.room,k=1;if(eye(s)){solid.quad(P(i+1,3,0),P(i,3,0),P(i,60,34),P(i+1,60,34),col('#28543a'));continue}
    const fair=s.az<52||s.az>308,lo=Math.min(w*.46,105);deck(i,4,lo,fair?9:4.5,fair?38:34,Math.round(lo/2.75),.72,k);
    solid.quad(P(i+1,lo,20),P(i,lo,20),P(i,lo,50),P(i+1,lo,50),col('#4a423a'));
    if(upper(s)&&w>150){const a=lo-12,b=Math.min(w-14,lo+128);solid.quad(P(i+1,a,46),P(i,a,46),P(i,a,54),P(i+1,a,54),STEEL);solid.quad(P(i,a,46),P(i+1,a,46),P(i+1,b,46),P(i,b,46),CON,undefined,[.4,.4,.3,.3]);deck(i,a,a+34,52,62,8,.6,k);solid.quad(P(i+1,a+34,62),P(i,a+34,62),P(i,a+34,74),P(i+1,a+34,74),STEEL);deck(i,a+34,b,74,118,Math.round((b-a-34)/2.9),.5,k);
      brick.quad(P(i,w,0),P(i+1,w,0),P(i+1,w,104),P(i,w,104),seat,[i/2,0,(i+1)/2,0,(i+1)/2,3,i/2,3]);solid.quad(P(i,b,104),P(i+1,b,104),P(i+1,b,120),P(i,b,120),STEEL)}
    else brick.quad(P(i,Math.max(w,lo+4),0),P(i+1,Math.max(w,lo+4),0),P(i+1,Math.max(w,lo+4),46),P(i,Math.max(w,lo+4),46),seat,[i/2,0,(i+1)/2,0,(i+1)/2,1.4,i/2,1.4])}
  // big board above the left field seats
  const c=document.createElement('canvas');c.width=1024;c.height=468;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=A;const a=-27*D,d=500,x=Math.sin(a)*d,y=Math.cos(a)*d,g=new THREE.Group,m=new THREE.Mesh(new THREE.PlaneGeometry(122,55.8),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));m.position.set(0,82,.2);const B=new Build;B.box(0,82,-2.6,128,62,5,STEEL);for(const q of[-44,0,44])B.bar([q,0,-4],[q,54,-4],1.6,STEEL);g.add(m,B.mesh(lam()));g.position.set(x,0,-y);g.rotation.y=-a;G.add(g);
  // light towers
  const lamp=canvas(128,96,(q,w,h)=>{q.fillStyle='#2a332f';q.fillRect(0,0,w,h);q.fillStyle='#e9ecea';for(let j=0;j<5;j++)for(let i=0;i<8;i++){q.beginPath();q.arc(9+i*15.7,11+j*18.5,5.6,0,7);q.fill()}});
  for(const z of[60,100,150,210,260,300]){const s=S[Math.round(z/360*N)],p=P(Math.round(z/360*N),Math.min(s.room-6,190),0);solid.bar([p[0],60,p[2]],[p[0],168,p[2]],1.1,col('#8b9190'));const q=new THREE.Mesh(new THREE.PlaneGeometry(34,24),new THREE.MeshLambertMaterial({map:lamp,side:2}));q.position.set(p[0],172,p[2]);q.lookAt(0,172,-190);G.add(q)}
  // balls land on the lower seats
  f.ground=(px,py)=>{const dx=px-mid[0],dy=py-mid[1],i=((Math.round(Math.atan2(dx,dy)/(2*Math.PI)*N)%N)+N)%N,s=S[i],o=Math.hypot(dx,dy)-s.r;if(o<4)return 0;if(eye(s))return Math.min(34,o*.58);const lo=Math.min(s.room*.46,105);return o<lo?lerp(9,38,(o-4)/(lo-4)):upper(s)&&o<s.room?52+clamp((o-lo)/110)*62:20};
  return{face:{canvas:c,texture:t},
    seat:canvas(1024,64,(c,w,h)=>{c.fillStyle='#8f8a7e';c.fillRect(0,0,w,h);const n=13,s=w*.9/n;for(let i=0;i<n;i++){const x=w*.05+i*s;c.fillStyle='#23604a';c.fillRect(x+4,4,s-8,h);c.fillStyle='#2f7a5e';c.fillRect(x+4,4,s-8,5)}},{repeat:true,aniso:A}),
    arch:canvas(256,256,(c,w)=>{c.fillStyle='#9a5a44';c.fillRect(0,0,w,w);speckle(c,w,w,2500,.12);c.fillStyle='#d8c8ae';c.fillRect(0,16,w,8);c.fillStyle='#2b201b';c.beginPath();c.moveTo(56,w);c.lineTo(56,128);c.arc(128,128,72,Math.PI,0);c.lineTo(200,w);c.fill()},{repeat:true,aniso:A})};
}
