// The rules and the physics: how a swing turns into a ball in flight. Feet, home plate at 0,0, center field along +y.
import {camden} from './parks.js';
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,p)=>a+(b-a)*p,ease=p=>p*p*(3-2*p),D=Math.PI/180;
export const STEP=.02; // seconds between points on a path

// Exit speed in mph, launch and spray in degrees; spray 0 is center field
export function flight(ev,la,sp,x=0,z=3,park=camden){
  const {fence,ground,inPitch,air}=park,swing={ev,la,sp,x,z};
  const v=ev*1.4667,vh=v*Math.cos(la*D),lift=(la>5?.00092:.0003)*air; // thinner air drags less and lifts less
  let y=1.5,vx=vh*Math.sin(sp*D),vy=vh*Math.cos(sp*D),vz=v*Math.sin(la*D),kind='',brick=false,top=0,off=0,hit=null;const path=[],angle=()=>Math.atan2(x,y)/D+45;
  for(let i=0;i<700;i++){
    if(!hit)path.push([x,y,z]);
    const s=Math.hypot(vx,vy,vz),h=Math.hypot(vx,vy)||1,k=.00176*air*s;
    vx+=(-k*vx-lift*s*vz*vx/h)*STEP;vy+=(-k*vy-lift*s*vz*vy/h)*STEP;vz+=(-32.17-k*vz+lift*s*h)*STEP;
    x+=vx*STEP;y+=vy*STEP;z+=vz*STEP;top=Math.max(top,z);
    if(!hit){
      const a=angle(),fair=a>=0&&a<=90&&y>0;
      if(!inPitch(x,y)&&Math.hypot(x,y)>30){
        if(!kind){if(!fair)kind='foul';else if(z>fence(a).h)kind='hr';else{kind='wall';off=Math.hypot(x,y);hit={bounce:-.25,vx,vy,vz}}}
        if(kind!=='wall'){
          const wall=park.hits(x,y,z);if(wall){brick=kind==='hr'&&wall;hit={bounce:-.3,vx,vy,vz}}
          else if(z<=ground(x,y))hit={bounce:.35,vx,vy,vz:Math.abs(vz)}
        }
      }else if(z<=.12){z=.12;hit={bounce:.62,vx,vy,vz:Math.abs(vz)};if(!kind)kind=fair?'field':'foul'}
      if(hit)hit.at=[x,y,z];
    }
    if(z<=0)break;
  }
  const dist=Math.hypot(x,y),land=path.length;
  // a couple of seconds of bouncing and rolling after it lands
  if(hit){let [a,b,c]=hit.at,u=hit.vx*hit.bounce,w=hit.vy*hit.bounce,q=hit.vz*(hit.bounce>0?.42:.6);
    for(let i=0;i<110;i++){path.push([a,b,c]);q-=32.17*STEP;const na=a+u*STEP,nb=b+w*STEP;if(inPitch(a,b)&&!inPitch(na,nb)){u*=-.3;w*=-.3}else{a=na;b=nb}c+=q*STEP;const f=(kind==='hr'||kind==='foul')&&!inPitch(a,b)?ground(a,b)+.12:.12;if(c<f){c=f;q=Math.abs(q)<4?0:-q*.42;u*=.8;w*=.8}}}
  const p=path[Math.min(land,path.length-1)],a=Math.atan2(p[0],p[1])/D+45;
  return{swing,kind:kind||'field',dist:Math.round(kind==='wall'?off:dist),path,land,brick,top,a,street:park===camden&&kind==='hr'&&!brick&&a>=67,ev:Math.round(ev),la:Math.round(la)};
}

// dt seconds (early is negative), ex and ez aim error in feet (ez above the ball is positive)
export function swingAt(p,side,dt,ex,ez,r=Math.random,x=0,z=3,park){
  const win=.125+.07*p.contact/100,err=Math.hypot(ex*.8,ez),reach=1+.35*p.contact/100;
  if(Math.abs(dt)>win||err>reach)return null;
  const tq=1-(Math.abs(dt)/win)**1.25,aq=1-(err/reach)**1.25,max=103+.105*p.power;
  const ev=max*(.69+.31*tq*(.35+.65*aq))-r()*3,la=25-ez*30+(r()-.5)*9,pull=side==='R'?-1:1;
  return flight(ev,clamp(la,-15,75),pull*(9-dt*330)+(r()-.5)*8,x,z,park);
}
// The same swing somewhere else
export const again=(h,park)=>flight(h.swing.ev,h.swing.la,h.swing.sp,h.swing.x,h.swing.z,park);
