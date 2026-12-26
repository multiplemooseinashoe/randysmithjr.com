// The ballplayer: one skinned body, dressed as a hitter or a pitcher, with motion-captured movement.
import * as THREE from '../lib/three.module.min.js';
import {meta,data} from './player-data.js';
const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer;
const T={int16:Int16Array,int8:Int8Array,uint8:Uint8Array,uint16:Uint16Array};
const view=([o,n,t])=>new T[t](bytes,o,n);
const names=meta.bones.map(b=>b.n);
const clip=a=>({f:a.f,hz:a.hz,m:a.marks,q:view(a.q),r:view(a.r),x:view(a.x)});
export const swing=clip(meta.anim.swing),pitch=clip(meta.anim.pitch);
const geo=new Map;
function geometry(part,heavy){
  const key=meta.parts.indexOf(part)+':'+heavy;if(geo.has(key))return geo.get(key);
  const g=new THREE.BufferGeometry,p=view(part.p),h=view(part.h),P=new Float32Array(p.length);
  for(let i=0;i<p.length;i++)P[i]=(p[i]+h[i]*heavy)/4000;
  g.setAttribute('position',new THREE.BufferAttribute(P,3));
  const c=view(part.c),C=new Float32Array(c.length),k=new THREE.Color;
  for(let i=0;i<c.length;i+=3){k.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,THREE.SRGBColorSpace);C[i]=k.r;C[i+1]=k.g;C[i+2]=k.b}
  g.setAttribute('color',new THREE.BufferAttribute(C,3));
  g.setAttribute('uv',new THREE.BufferAttribute(view(part.uv),2,true));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(view(part.j),4));
  g.setAttribute('skinWeight',new THREE.BufferAttribute(view(part.w),4,true));
  g.setIndex(new THREE.BufferAttribute(view(part.i),1));
  if(heavy)g.computeVertexNormals();else g.setAttribute('normal',new THREE.BufferAttribute(view(part.nr),3,true));
  geo.set(key,g);return g;
}
const q0=new THREE.Quaternion,q1=new THREE.Quaternion;
export class Player{
  constructor(kind,mats){ // kind: 'bat' or 'pit'
    this.group=new THREE.Group;this.kind=kind;this.mats=mats;
    this.bones=meta.bones.map(b=>{const o=new THREE.Bone;o.name=b.n;return o});
    meta.bones.forEach((b,i)=>{const p=b.p<0?null:meta.bones[b.p].x;this.bones[i].position.set(...b.x.map((v,k)=>v-(p?p[k]:0)));if(p)this.bones[b.p].add(this.bones[i]);else this.group.add(this.bones[i])});
    this.group.updateMatrixWorld(true);
    this.skeleton=new THREE.Skeleton(this.bones);
    this.bind=new THREE.Matrix4;this.meshes=[];this.dress(0);
  }
  dress(heavy){
    this.meshes.forEach(m=>this.group.remove(m));this.meshes=[];
    for(const part of meta.parts){if(part.s&&part.s!==this.kind)continue;
      const m=new THREE.SkinnedMesh(geometry(part,heavy),this.mats[part.m]);m.bind(this.skeleton,this.bind);m.frustumCulled=false;this.meshes.push(m);this.group.add(m)}
  }
  pose(a,frame,blendTo=null,frame2=0,k=0){ // a clip at a frame, optionally blended to a second frame
    const put=(clip,f,w)=>{f=Math.min(clip.f-1.001,Math.max(0,f));const i=Math.floor(f),t=f-i,n=names.length*4;
      for(let b=0;b<names.length;b++){const o=i*n+b*4;q0.set(clip.q[o]/32767,clip.q[o+1]/32767,clip.q[o+2]/32767,clip.q[o+3]/32767).normalize();q1.set(clip.q[o+n]/32767,clip.q[o+n+1]/32767,clip.q[o+n+2]/32767,clip.q[o+n+3]/32767).normalize();q0.slerp(q1,t);
        if(w===1)this.bones[b].quaternion.copy(q0);else this.bones[b].quaternion.slerp(q0,w)}
      const r=j=>((1-t)*clip.r[i*3+j]+t*clip.r[i*3+3+j])/4000,R=this.bones[0].position;if(w===1)R.set(r(0),r(1),r(2));else R.lerp(new THREE.Vector3(r(0),r(1),r(2)),w);
      const s=clip.x.length/clip.f,x=[];for(let j=0;j<s;j++)x.push(((1-t)*clip.x[i*s+j]+t*clip.x[i*s+s+j])/4000);
      this.extra=w===1?x:this.extra.map((v,j)=>v+(x[j]-v)*w)};
    put(a,frame,1);if(blendTo&&k>0)put(blendTo,frame2,k);
  }
}
