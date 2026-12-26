// The home run on the ballpark map. The career text lives only in index.html: this
// script moves the runner and marks the matching entry in the list under the map.
{
const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion: reduce)');
const map=$('map'),plan=$('plan'),play=$('play'),readout=$('readout');
// Home, first, second, third and home again, in feet on the map (x east, y south)
const bases=[[-62,145],[25.5,124.1],[4.7,36.6],[-82.9,57.5],[-62,145]],mound=[-30.3,93.5],landing=[334,-70];
const marks=[...document.querySelectorAll('.stop,.pin')];
// Seconds: the hit, the landing, the first step, one base path, the wait at each base, the end
const HIT=1.3,LAND=3.3,GO=2.2,RUN=1.15,WAIT=1.2,END=GO+4*RUN+3*WAIT+.8;
const at=k=>k?GO+k*RUN+(k-1)*WAIT:0;
const clamp=v=>Math.min(1,Math.max(0,v)),part=(t,a,b)=>clamp((t-a)/(b-a)),ease=p=>p*p*(3-2*p);
const mix=(a,b,p)=>a+(b-a)*p;
const put=(e,x,y,more='')=>e.setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)}) ${more}`);
const reach=(id,x,y,u,v)=>$(id).setAttribute('d',`M${x} ${y}L${u.toFixed(1)} ${v.toFixed(1)}`);
const before=leg=>leg?Math.atan2(bases[leg][1]-bases[leg-1][1],bases[leg][0]-bases[leg-1][0])*180/Math.PI:-61;
const flight=f=>{const h=Math.sin(f*Math.PI);return[mix(bases[0][0],landing[0],f),mix(bases[0][1],landing[1],f),h]};
const names=['Home plate','First base','Second base','Third base'];
let over=false,shown=-1,time=0,last=0,frame=0;

function mark(k){
  if(k===shown)return;
  shown=k;
  // Phones only: the current stop, copied from the list, which is further down the screen
  $('now').innerHTML=document.querySelector(`.stop[data-k="${k}"]`).innerHTML;
  marks.forEach(e=>+e.dataset.k===k?e.setAttribute('aria-current','true'):e.removeAttribute('aria-current'));
}
function draw(t){
  let k=0;while(k<4&&t>=at(k+1))k++;
  mark(k);
  // runner
  const leg=Math.min(3,k),from=leg?at(leg)+WAIT:GO,p=k===4?1:part(t,from,from+RUN),moving=p>0&&p<1&&t>GO;
  const q=ease(p)*.5+p*.5,a=bases[leg],b=bases[leg+1],off=k===0?-12*(1-part(t,GO-.4,GO)):0;
  const hop=k===4?Math.abs(Math.sin(part(t,at(4),END)*Math.PI*2))*12:0;
  const x0=mix(a[0],b[0],q)+off,y0=mix(a[1],b[1],q),face=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  put($('runner'),x0,y0);
  // Seen from above: the runner faces along the base path, or the mound while batting
  const turn=k===4?-60:k===0?mix(-61,face,part(t,GO-.4,GO)):p===0?mix(before(leg),face,part(t,from-.35,from)):face;
  put($('body'),0,0,`rotate(${turn.toFixed(1)}) scale(${(1.35+hop*.02).toFixed(3)})`);
  const w=moving?Math.sin(t*15):0,cheer=k===4?part(t,at(4),at(4)+.2):0,swing=t<GO-.3;
  reach('legA',0,-2.6,w*8,-2.6);reach('legB',0,2.6,-w*8,2.6);
  if(swing){reach('armA',1,-6,8,-9);reach('armB',1,6,7,-7)}
  else{reach('armA',0,-7,mix(-w*8+1,3,cheer),mix(-8.5,-15,cheer));reach('armB',0,7,mix(w*8+1,3,cheer),mix(8.5,15,cheer))}
  $('bat').style.display=swing?'':'none';put($('bat'),8,-8,`rotate(${-150+185*ease(part(t,HIT-.16,HIT+.14))})`);
  if(!over)where(x0-off,y0);
  // ball: pitched, then hit onto Eutaw Street
  const pitch=part(t,.75,HIT),f=part(t,HIT,LAND),[fx,fy,h]=flight(f);
  const x=f?fx:mix(mound[0],bases[0][0],pitch),y=f?fy:mix(mound[1],bases[0][1]-14,pitch);
  put($('ball'),x,y-h*150,`scale(${(1+h*1.3).toFixed(2)}) rotate(${(t*540)%360|0})`);put($('shade'),x,y+(f?0:8));
  $('ball').style.display=$('shade').style.display=t<LAND+.1?'':'none';
  let trail='';for(let i=0;f&&i<=f+.001;i+=.02){const[u,v,z]=flight(i);trail+=`${trail?'L':'M'}${u.toFixed(1)} ${(v-z*150).toFixed(1)}`}
  $('arc').setAttribute('d',trail);
  $('gone').setAttribute('opacity',part(t,LAND-.05,LAND+.2));
}
function tick(now){
  time+=Math.min(.05,(now-last)/1000);last=now;
  if(time>=END){time=END;draw(time);return pause('Replay')}
  draw(time);frame=requestAnimationFrame(tick);
}
function pause(label='Play'){cancelAnimationFrame(frame);frame=0;play.textContent=label}
function run(){if(time>=END)time=0;last=performance.now();play.textContent='Pause';frame=requestAnimationFrame(tick)}
function jump(k){pause(k===4?'Replay':'Play');time=k===4?END:at(k)+.01;draw(time);where(...bases[k])}

// Latitude, longitude and distance from home plate: of the runner, or of the pointer while it is on the map
const geo=Object.fromEntries(Object.entries(readout.dataset).map(([k,v])=>[k,+v]));
function where(x,y){
  const feet=Math.hypot(x-bases[0][0],y-bases[0][1]),base=names.findIndex((_,i)=>Math.hypot(x-bases[i][0],y-bases[i][1])<8);
  const place=base===0?names[0]:`${base>0?names[base]+', ':''}${Math.round(base>0?Math.hypot(bases[base][0]-bases[0][0],bases[base][1]-bases[0][1]):feet)} ft from home`;
  readout.textContent=`${(geo.lat-y/geo.ky).toFixed(5)}° N, ${Math.abs(geo.lon+x/geo.kx).toFixed(5)}° W. ${place}`;
}

let seen;
function setup(){
  pause();seen?.disconnect();
  $('show').removeAttribute('hidden');play.hidden=calm.matches;
  if(calm.matches)return jump(4);
  time=0;draw(0);
  seen=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){seen.disconnect();if(!frame&&time===0)run()}},{threshold:.5});
  seen.observe(plan);
}
play.addEventListener('click',()=>frame?pause():run());
marks.forEach(e=>e.addEventListener('click',()=>{seen?.disconnect();jump(+e.dataset.k)}));
// Pointing at a base or a career entry marks its partner
marks.forEach(e=>{
  const near=on=>marks.forEach(m=>m.classList.toggle('near',on&&m!==e&&m.dataset.k===e.dataset.k));
  for(const v of['pointerenter','focus'])e.addEventListener(v,()=>near(true));
  for(const v of['pointerleave','blur'])e.addEventListener(v,()=>near(false));
});
calm.addEventListener('change',setup);setup();
const point=e=>{const r=map.getBoundingClientRect(),v=map.viewBox.baseVal;where(v.x+(e.clientX-r.left)/r.width*v.width,v.y+(e.clientY-r.top)/r.height*v.height)};
plan.addEventListener('pointermove',e=>{over=e.pointerType==='mouse';point(e)});
plan.addEventListener('pointerleave',()=>{over=false;draw(time)});
}
