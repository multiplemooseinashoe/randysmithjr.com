// Everything on screen in 3D: the park, the two players, the ball, fireworks and the cameras
import * as THREE from '../lib/three.module.min.js';
import {buildPark,light} from './park.js';
import {Player,swing,pitch} from './player.js';
import {clamp,lerp,ease,STEP} from './play.js';
import data from './park-data.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),UP=V(0,1,0),A=V(),B=V(),C=V(),Q=new THREE.Quaternion;
export const PLATE=-1.5;            // where bat meets ball, in front of home plate
const MOUND=V(0,.72,-59.6);

export function createScene(canvas,{phone,calm}){
  const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'}),S=new THREE.Scene,cam=new THREE.PerspectiveCamera(44,1,.4,12000);
  const park=buildPark(R,phone?0:1);S.add(park.group);const rig=light(S,R,park,phone?0:1);
  // The park's shadows are drawn once. The players' shadows are redrawn each frame from the stadium lights.
  const casters=[];park.group.traverse(o=>{if(o.castShadow)casters.push(o)});
  R.shadowMap.autoUpdate=true;rig.sun.shadow.autoUpdate=false;
  { const l=rig.lamps,c=l.shadow.camera;l.target.position.set(0,0,-28);l.position.set(-14,95,14);S.add(l.target);l.castShadow=true;l.shadow.mapSize.set(1024,phone?2048:4096);c.left=-10;c.right=10;c.top=44;c.bottom=-44;c.near=20;c.far=160;l.shadow.bias=-.0006;l.shadow.normalBias=.03;l.shadow.radius=2.5;l.shadow.autoUpdate=false }
  const bake=()=>{casters.forEach(o=>o.castShadow=true);rig.sun.shadow.needsUpdate=true;rig.lamps.shadow.needsUpdate=false;R.render(S,cam);casters.forEach(o=>o.castShadow=false);rig.lamps.shadow.needsUpdate=true;rig.lamps.shadow.autoUpdate=true};

  // ---- players
  const cloth=o=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,...o}),skin=cloth({roughness:.62}),fabric=cloth(),gloss=cloth({roughness:.28});
  const nameCanvas=document.createElement('canvas');nameCanvas.width=nameCanvas.height=512;const nameTex=new THREE.CanvasTexture(nameCanvas);nameTex.colorSpace=THREE.SRGBColorSpace;nameTex.anisotropy=8;
  const bat=new Player('bat',{skin,cloth:fabric,jersey:cloth({map:nameTex}),gloss}),pit=new Player('pit',{skin,cloth:fabric,jersey:cloth(),gloss});
  const batGeo=(()=>{const p=[[0,0],[.075,.005],[.085,.03],[.06,.075],[.04,.13],[.04,.9],[.052,1.3],[.078,1.75],[.103,2.1],[.108,2.45],[.106,2.66],[.085,2.74],[0,2.76]].map(v=>new THREE.Vector2(...v));return new THREE.LatheGeometry(p,18).translate(0,-.35,0)})();
  const batTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#c99a62';x.fillRect(0,0,64,256);for(let i=0;i<70;i++){x.fillStyle=`rgba(90,50,18,${Math.random()*.16})`;x.fillRect(Math.random()*64,0,1+Math.random()*2,256)}x.fillStyle='#2a211a';x.fillRect(0,172,64,84);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const stick=new THREE.Mesh(batGeo,new THREE.MeshStandardMaterial({map:batTex,roughness:.38}));bat.group.add(stick);
  for(const p of[bat,pit]){p.group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});S.add(p.group)}
  pit.group.position.copy(MOUND);
  let hand=1,size=1;
  function dress(player,side){
    hand=side==='R'?1:-1;size=clamp(player.ht/73.5,.92,1.1);bat.dress(clamp((player.wt/player.ht-2.45)/.95));bat.meshes.forEach(m=>{m.castShadow=m.receiveShadow=true});
    bat.group.scale.set(hand*size,size,size);bat.group.position.set(-2.45*hand,.02,.95);
    const c=nameCanvas.getContext('2d'),n=player.name.replace(/ Jr\.$/,'').split(' ').slice(player.name.startsWith('Luis De')?1:-1).join(' ').toUpperCase();
    c.setTransform(1,0,0,1,0,0);c.fillStyle='#fff';c.fillRect(0,0,512,512);if(hand>0){c.translate(512,0);c.scale(-1,1)}
    c.fillStyle='#1a1614';c.textAlign='center';c.textBaseline='middle';let f=64;do{c.font=`800 ${f}px Overpass,Arial,sans-serif`;f-=3}while(c.measureText(n).width>330);
    // letters follow a shallow arc across the shoulders
    const w=c.measureText(n).width;let x=-w/2;for(const ch of n){const k=c.measureText(ch).width,u=x+k/2;c.save();c.translate(256+u,150+u*u*.00055);c.rotate(u*.0011);c.fillText(ch,0,0);c.restore();x+=k}
    nameTex.needsUpdate=true;
  }
  // frame: place in the swing clip. meet: where the ball is, so the barrel really gets there
  function poseBatter(frame,meet,breath=0,back=0){ // back: how far to settle toward the stance
    bat.pose(swing,frame,back?swing:null,40,back);const x=bat.extra;stick.position.set(x[0],x[1],x[2]);A.set(x[3],x[4],x[5]).normalize();
    if(meet){const k=ease(clamp(1-Math.abs(frame-swing.m.contact)/9));bat.group.updateMatrixWorld();B.copy(meet);bat.group.worldToLocal(B).sub(stick.position).normalize();if(B.dot(A)>.6)A.lerp(B,k).normalize()}
    stick.quaternion.setFromUnitVectors(UP,A);bat.group.position.y=.02+breath;
  }
  function posePitcher(frame,next,k){pit.pose(pitch,frame,next==null?null:pitch,next,k);return A.set(pit.extra[0],pit.extra[1],pit.extra[2]).add(MOUND).clone()}

  // ---- ball, its trail and its shadow
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.121,20,14),new THREE.MeshBasicMaterial({color:'#fffdf4',toneMapped:false}));S.add(ball);
  const soft=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.35,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,color:'#ffe2b0',transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));S.add(halo);
  const spot=new THREE.Mesh(new THREE.CircleGeometry(1,20).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:soft,color:'#04100a',transparent:true,opacity:.75,depthWrite:false}));S.add(spot);
  const TN=48,tg=new THREE.BufferGeometry,tp=new Float32Array(TN*6),ta=new Float32Array(TN*8);for(let i=0;i<TN;i++)for(let j=0;j<2;j++)ta.set([1,.93,.8,(i/(TN-1))**1.6*.8],(i*2+j)*4);
  tg.setAttribute('position',new THREE.BufferAttribute(tp,3));tg.setAttribute('color',new THREE.BufferAttribute(ta,4));{const ix=[];for(let i=0;i<TN-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);tg.setIndex(ix)}
  const trail=new THREE.Mesh(tg,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2,fog:false,toneMapped:false}));trail.frustumCulled=false;S.add(trail);
  const perPixel=d=>2*d*Math.tan(cam.fov*Math.PI/360)/view.h;
  function placeBall(p,floor){ // p in three.js coordinates, or null to hide it
    ball.visible=halo.visible=spot.visible=!!p;if(!p)return;ball.position.copy(p);const d=p.distanceTo(cam.position),s=Math.max(1,perPixel(d)*2.6/.121);ball.scale.setScalar(s);halo.position.copy(p);halo.scale.setScalar(s*.95);halo.visible=d>40;
    if(floor==null)spot.visible=false;else{const h=p.y-floor;spot.position.set(p.x,floor+.07,p.z);spot.scale.setScalar(Math.max(.24+h*.01,perPixel(d)*3));spot.material.opacity=.75*clamp(1.2-h/140,.2,1)}
  }
  function placeTrail(path,i){trail.visible=!!path;if(!path)return;const a=Math.max(0,i-56),d=(i-a)/(TN-1);let last=null;
    for(let k=0;k<TN;k++){const f=a+d*k,j=Math.min(path.length-2,Math.floor(f)),u=f-j,p=path[j],q=path[j+1];A.set(lerp(p[0],q[0],u),lerp(p[2],q[2],u),-lerp(p[1],q[1],u));B.set(q[0]-p[0],q[2]-p[2],-(q[1]-p[1]));if(B.lengthSq()<1e-6&&last)B.copy(last);last=B.clone();C.copy(cam.position).sub(A);const w=Math.max(.09,perPixel(C.length())*1.7)*(.25+.75*k/(TN-1));B.cross(C).normalize().multiplyScalar(w);tp.set([A.x+B.x,A.y+B.y,A.z+B.z,A.x-B.x,A.y-B.y,A.z-B.z],k*6)}tg.attributes.position.needsUpdate=true}

  // ---- fireworks
  const FN=phone?110:170,shells=[];
  for(let i=0;i<5;i++){const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(FN*3),3));const dir=[];for(let k=0;k<FN;k++){const y=1-2*(k+.5)/FN,r=Math.sqrt(1-y*y),t=k*2.39996;dir.push(r*Math.cos(t)*(.82+Math.random()*.3),y*(.82+Math.random()*.3),r*Math.sin(t))}
    const m=new THREE.Points(g,new THREE.PointsMaterial({map:soft,size:9,transparent:true,depthWrite:false,fog:false,toneMapped:false}));m.visible=false;m.frustumCulled=false;S.add(m);shells.push({m,dir,t:9,at:V(),size:60})}
  function fireworks(){const f=cam.getWorldDirection(V()),yaw=Math.atan2(f.x,-f.z);shells.forEach((s,i)=>{const a=yaw+(i-2)*.17*Math.min(1,view.w/view.h)+(Math.random()-.5)*.08,d=640+Math.random()*200;s.at.set(cam.position.x+Math.sin(a)*d,190+Math.random()*110,cam.position.z-Math.cos(a)*d);s.t=-i*.3-.1;s.size=80+Math.random()*40;s.m.material.color.set(['#ff6a1a','#fff4d8','#ffb43c','#ff5410','#ffffff'][i])})}
  const boom=dt=>shells.forEach(s=>{if(s.t>2)return void(s.m.visible=false);s.t+=dt;if(s.t<0)return;s.m.visible=true;const k=1-Math.exp(-s.t*3.1),p=s.m.geometry.attributes.position;for(let i=0;i<FN;i++)p.setXYZ(i,s.at.x+s.dir[i*3]*s.size*k,s.at.y+s.dir[i*3+1]*s.size*k-s.t*s.t*13,s.at.z+s.dir[i*3+2]*s.size*k);p.needsUpdate=true;s.m.material.opacity=clamp(1.15-s.t/1.7);s.m.material.size=lerp(15,8,clamp(s.t))});

  // ---- the big board and the wall
  const G='Graduate,Overpass,serif';
  function board({name,hr,outs,far,note}){
    const c=park.board.canvas.getContext('2d'),w=1024,h=468;const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0c2a1c');g.addColorStop(1,'#071a12');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#e8541a';c.fillRect(0,0,w,104);c.textBaseline='middle';c.textAlign='center';c.fillStyle='#160d07';let f=74;do{c.font=`400 ${f}px ${G}`;f-=3}while(c.measureText(name).width>960);c.fillText(name,w/2,56);
    [['Home runs',hr,190],['Outs',outs,512],['Longest',far||'0',834]].forEach(([t,v,x])=>{c.fillStyle='#ffb27a';c.font='700 36px Overpass,sans-serif';c.fillText(t,x,148);c.fillStyle='#fff';c.font=`400 150px ${G}`;c.fillText(v,x,256)});
    c.fillStyle='#0f3b27';c.fillRect(0,360,w,108);c.fillStyle='#ffe7bd';c.font='800 62px Overpass,sans-serif';c.fillText(note,w/2,420,980);park.board.texture.needsUpdate=true;
  }
  function wall(rows){const c=park.wall.canvas.getContext('2d'),w=1536,h=256;c.fillStyle='#17402d';c.fillRect(0,0,w,h);c.strokeStyle='#e9e2cf';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16);c.textBaseline='middle';c.fillStyle='#f4eedd';c.textAlign='center';c.font=`400 52px ${G}`;c.fillText('BEST ROUNDS',w/2,48);c.fillRect(8,84,w-16,4);
    for(let i=0;i<4;i++){const r=rows[i],x=(i%2)*(w/2)+34,y=130+(i>>1)*76;c.fillStyle='#0f2f20';c.fillRect(x+w/2-190,y-31,124,62);c.fillStyle='#f4eedd';c.textAlign='left';c.font='700 46px Overpass,sans-serif';c.fillText(r?r[0]:'',x,y+3,540);c.textAlign='center';c.font=`400 50px ${G}`;c.fillText(r?r[1]:'',x+w/2-128,y+2)}park.wall.texture.needsUpdate=true}

  // ---- cameras: each returns where it is, what it looks at and its field of view
  const view={w:1,h:1,ratio:1},tall=()=>view.w/view.h<1;
  const wide=(half,dist,min)=>Math.max(min,Math.atan(half/dist/(view.w/view.h))*360/Math.PI); // vertical angle that keeps this much width in view
  const shots={
    hit:()=>({p:V(.75*hand,5.5,13.6),l:V(.1*hand,tall()?4.4:3.4,-30),f:clamp(wide(4.5,13,44),44,66)}),
    hero:t=>({p:V((-9.4+Math.sin(t*.12)*1.2)*hand,2.7,7.4),l:V(.4*hand,tall()?4.2:5.1,-3.2),f:wide(4.3,11,46)}),
    air:t=>{const a=2.5+t*.045;return{p:V(40+Math.sin(a)*620,330+Math.sin(t*.1)*20,-150+Math.cos(a)*560),l:V(50,30,-170),f:wide(230,560,44)}},
    back:t=>({p:V(-70+t*2.2,54,-455),l:V(0,36,0),f:wide(170,460,42)}),
    flat:()=>({p:V(0,62,72),l:V(0,34,-300),f:wide(190,400,46)}),
  };
  const now={p:V(0,200,300),l:V(),f:44};
  function aimCam(to,k=1){now.p.lerp(to.p,k);now.l.lerp(to.l,k);now.f=lerp(now.f,to.f,k);cam.position.copy(now.p);cam.up.copy(UP);cam.lookAt(now.l);if(cam.fov!==now.f){cam.fov=now.f;cam.updateProjectionMatrix()}}
  // leave room for the batter's card: slide the picture up on a tall screen, to the right on a wide one
  let room=0;function makeRoom(to,k){room=lerp(room,to,k);if(room<.004){room=0;cam.clearViewOffset();return}const t=tall();cam.setViewOffset(view.w,view.h,t?0:-view.w*(view.h<480?.2:.13)*room,t?view.h*.2*room:0,view.w,view.h)}
  const wareAt=a=>{const w=data.ware,dx=Math.sin(a),dy=Math.cos(a);let b=1e9;for(let i=0;i<4;i++){const [x,y]=w[i],[u,v]=w[(i+1)%4],ex=u-x,ey=v-y,k=dx*ey-dy*ex,t=(x*ey-y*ex)/k,s=(x*dy-y*dx)/k;if(t>0&&s>=0&&s<=1)b=Math.min(b,t)}return b};
  function chase(b){const x=-b.x*.05,f=Math.hypot(b.x-x,b.z-20);return{p:V(x,13+clamp(f/300)*9,24),l:V(b.x*.94,Math.max(8,b.y*.86),b.z),f:lerp(tall()?64:52,tall()?40:27,ease(clamp((f-60)/330)))}}
  function catchCam(h){const e=h.path[h.land],a=Math.atan2(e[0],e[1]),d=Math.min(Math.hypot(e[0],e[1])+34,wareAt(a)-9),s=a>0?-.07:.07;return{p:V(Math.sin(a+s)*d,Math.max(e[2]+20,a>.38?70:40),-Math.cos(a+s)*d),f:wide(75,150,56)}}

  let level=0,ratios=[2],slow=0,fast=0;
  return{
    THREE,scene:S,cam,renderer:R,park,shots,now,view,bake,dress,poseBatter,posePitcher,placeBall,placeTrail,fireworks,board,wall,aimCam,makeRoom,chase,catchCam,swing,pitch,STEP,
    size(w,h){const d=Math.min(2,devicePixelRatio||1);ratios=[d,...[1.6,1.3,1].filter(x=>x<d)];level=Math.min(level,ratios.length-1);view.w=w;view.h=h;R.setPixelRatio(ratios[level]);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()},
    // drop the resolution a step if this device can't keep up
    pace(ms){if(ms>200)return;slow=ms>24?slow+1:Math.max(0,slow-.5);if(slow>45&&level<ratios.length-1){level++;slow=0;R.setPixelRatio(ratios[level]);R.setSize(view.w,view.h,false)}},
    screen(v){A.copy(v).project(cam);return{x:(A.x+1)/2*view.w,y:(1-A.y)/2*view.h,s:1/perPixel(v.distanceTo(cam.position))}},
    aimAt(x,y){A.set(x/view.w*2-1,1-y/view.h*2,.5).unproject(cam).sub(cam.position);const t=(PLATE-cam.position.z)/A.z;return[cam.position.x+A.x*t,cam.position.y+A.y*t]},
    cheer(v){park.crowd.uniforms.cheer.value=v},
    draw(t,dt){park.time.value=calm()?0:t;boom(dt);R.render(S,cam)},
  };
}
