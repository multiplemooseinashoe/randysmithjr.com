// The full-size map viewer, shared by the home page and places/. Each .pic link with a data-w points at
// its largest image, so the links still work without this script. The title, caption and any article
// link are copied from the page. A link with data-metres (the ground width) also gets a live scale bar.
{
const $=id=>document.getElementById(id),box=$('viewer'),stage=$('stage'),img=$('viewer-img'),bar=$('viewer-scale');
let w=1,h=1,scale=1,fit=1,x=0,y=0,metres=0,opener;
const held=new Map();
const most=()=>Math.max(fit*3,Math.min(1.5,fit*12));

function place(){
  const W=stage.clientWidth,H=stage.clientHeight,keep=(v,size,room)=>size<=room?(room-size)/2:Math.min(0,Math.max(room-size,v));
  x=keep(x,w*scale,W);y=keep(y,h*scale,H);
  img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  if(metres&&bar){
    const px=w*scale/metres,len=[500,200,100,50,20].find(m=>m*px<=280)||20;
    bar.firstElementChild.style.width=len*px+'px';bar.lastElementChild.textContent=len+' m';
  }
}
// Zoom while keeping one point of the stage still
function zoom(by,cx=stage.clientWidth/2,cy=stage.clientHeight/2){
  const next=Math.min(most(),Math.max(fit,scale*by)),k=next/scale;
  x=cx-(cx-x)*k;y=cy-(cy-y)*k;scale=next;place();
}
function reset(){fit=Math.min(stage.clientWidth/w,stage.clientHeight/h);scale=fit;place()}
function open(link,button){
  const from=link.closest('article,figure'),small=link.querySelector('img');
  opener=button;w=+link.dataset.w;h=+link.dataset.h;metres=+link.dataset.metres||0;
  // The small image is already loaded, so it stands in until the large one arrives
  img.style.width=w+'px';img.style.height=h+'px';img.alt=small.alt;
  img.style.background=`url("${small.currentSrc||small.src}") 0 0/100% 100%`;
  img.src=link.href;
  $('viewer-title').textContent=from.querySelector('h2,h3,h4').textContent;
  $('viewer-caption').textContent=from.querySelector('.caption').textContent;
  const story=from.querySelector('p>a[href^="http"]');
  $('viewer-link').replaceChildren(...story?[story.cloneNode(true)]:[]);
  document.documentElement.style.overflow='hidden';
  box.showModal();reset();stage.focus({preventScroll:true});
}
document.querySelectorAll('.pic[data-w]').forEach(link=>{
  link.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;
    e.preventDefault();open(link,link);
  });
  link.closest('article,figure').querySelector('.open')?.addEventListener('click',e=>open(link,e.currentTarget));
});
box.addEventListener('close',()=>{
  document.documentElement.style.overflow='';held.clear();stage.classList.remove('held');
  img.removeAttribute('src');opener?.focus({preventScroll:true});
});
$('viewer-close').addEventListener('click',()=>box.close());
const act={in:()=>zoom(1.5),out:()=>zoom(1/1.5),fit:reset};
box.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',act[b.dataset.zoom]));

box.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const step=80,move={ArrowLeft:[step,0],ArrowRight:[-step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
  if(move){x+=move[0];y+=move[1];place()}
  else if(e.key==='+'||e.key==='=')act.in();
  else if(e.key==='-'||e.key==='_')act.out();
  else if(e.key==='0')reset();
  else return;
  e.preventDefault();
});
const at=e=>{const r=stage.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
stage.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*(e.deltaMode?.05:e.ctrlKey?.01:.002)),...at(e))},{passive:false});
stage.addEventListener('dblclick',e=>scale>fit*1.01?reset():zoom(4,...at(e)));
stage.addEventListener('pointerdown',e=>{if(e.button)return;stage.setPointerCapture(e.pointerId);held.set(e.pointerId,at(e));stage.classList.add('held')});
// One pointer drags; two pinch
stage.addEventListener('pointermove',e=>{
  if(!held.has(e.pointerId))return;
  const old=[...held.values()].slice(0,2);held.set(e.pointerId,at(e));
  const now=[...held.values()].slice(0,2),mid=p=>[(p[0][0]+p.at(-1)[0])/2,(p[0][1]+p.at(-1)[1])/2],a=mid(old),b=mid(now);
  x+=b[0]-a[0];y+=b[1]-a[1];
  const gap=p=>Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);
  if(now.length>1&&gap(old))zoom(gap(now)/gap(old),...b);else place();
});
const drop=e=>{held.delete(e.pointerId);if(!held.size)stage.classList.remove('held')};
stage.addEventListener('pointerup',drop);stage.addEventListener('pointercancel',drop);
addEventListener('resize',()=>{if(box.open)reset()});
}
