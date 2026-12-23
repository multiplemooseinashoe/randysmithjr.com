// Draws the labels, compass and cross-sections over the terrain artwork in data/. Everything shown comes from
// the per-viewpoint files that tools/panorama/build.py writes. Angles and visibility are never stretched.
{
const $=id=>document.getElementById(id),stage=$('stage'),range=$('range'),over=$('over'),art=$('art');
const HERE=document.body.dataset.here||'',DIAMOND=document.body.dataset.place!=='museum';
const FT=.3048,MI=1609.344,R=6371000,C=6/7,HIGH=2.6,LOW=-.6,FOOT=46,SPANS=[180,90,60,30],T=52*Math.PI/180;
const VIEWS=[...document.querySelectorAll('#view [data-view]')].map(b=>b.dataset.view),narrow=()=>stage.clientWidth<700;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const NAMES=JSON.parse($('names').textContent);   // reviewed peaks that may carry a permanent label, most important first
const start={view:VIEWS[0],bearing:()=>narrow()?256:271,span:()=>narrow()?30:60};
const cache={};let S={},D,shown=[],focusId=0,K=1,V=3,quiet=0,turn=0,back=null,panned=false;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const feet=m=>(Math.round(m/FT/10)*10).toLocaleString('en-US'),miles=m=>{const v=m/MI;return v<.2?`${Math.round(m/FT/10)*10} feet`:`${v.toFixed(1)} miles`};
const compass=b=>['S','SSW','SW','WSW','W','WNW','NW','NNW','N'][Math.round((b-180)/22.5)];
const plain=s=>s.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu,'').toLowerCase().trim();
const also={204716:'mount evans mt blue sky mt evans'};
const peak=id=>D.peaks.find(p=>p.id===id);
const land=p=>p.k==='skyline'||p.k==='visible',clear=p=>land(p)&&!(S.town&&p.t);   // p.t: how far away the tree or building in front of it is
// Hidden ranges show on their own from home plate, and when the chosen peak is hidden, until someone decides otherwise
const ghosts=()=>S.ghost??(!!D.note||peak(S.peak)?.k==='hidden');

// ---- address
function read(){
  const q=new URLSearchParams(location.search),n=(k,lo,hi)=>{const v=q.get(k);return v!==null&&v.trim()!==''&&+v>=lo&&+v<=hi?+v:null};
  const v=VIEWS.includes(q.get('view'))?q.get('view'):start.view,id=q.get('peak');
  return{view:v,bearing:n('bearing',180,360)??start.bearing(),span:n('span',20,180)??start.span(),peak:/^\d{1,9}$/.test(id||'')?+id:null,tall:q.get('scale')!=='true',names:q.get('names')!=='false',ghost:{true:true,false:false}[q.get('hidden')]??null,town:q.get('town')!=='false'};
}
let later;function write(){clearTimeout(later);later=setTimeout(()=>{const q=new URLSearchParams({view:S.view,bearing:Math.round(S.bearing*10)/10,span:S.span});if(S.peak)q.set('peak',S.peak);if(!S.tall)q.set('scale','true');if(!S.names)q.set('names','false');if(S.ghost!==null)q.set('hidden',S.ghost);if(!S.town)q.set('town','false');try{history.replaceState(null,'','?'+q)}catch{}},150)}

// ---- the drawing
const X=b=>(b-180)*K;let base=0;const Y=a=>base-a*V;
function labels(){
  const small=narrow(),gap=small?26:28,on=peak(S.peak),picks=[],g=ghosts(),may=p=>clear(p)||p===on&&land(p)||g&&p.k==='hidden'&&p.a>LOW;
  if(!S.names){shown=[];return''}
  const add=p=>{if(!p||!may(p)||picks.includes(p))return;
    const want=picks.concat(p).sort((a,b)=>a.b-b.b),i=want.indexOf(p),far=(n,k)=>want[n]?Math.abs(X(want[n].b)-X(p.b))/k:9e9;
    if(p!==on&&(far(i-1,1)<gap*.42||far(i+1,1)<gap*.42||far(i-2,2)<gap*.8||far(i+2,2)<gap*.8||Math.abs((X((want[i+1]||p).b)-X((want[i-1]||p).b)))<gap*1.3&&want[i-1]&&want[i+1]))return;picks.push(p)};
  add(on);NAMES.forEach(id=>add(peak(id)));
  picks.sort((a,b)=>a.b-b.b);
  let x=picks.map(p=>X(p.b));const home=x.slice();
  for(let n=0;n<300;n++){for(let i=0;i<x.length-1;i++){const d=gap-(x[i+1]-x[i]);if(d>0){x[i]-=d/2;x[i+1]+=d/2}}x=x.map((v,i)=>v+(home[i]-v)*.02)}
  shown=picks;if(!picks.some(p=>p.id===focusId))focusId=(picks.includes(on)?on:picks[0])?.id;
  const top=Y(D.front?2.7:D.note?2.6:2.3)-(small?18:22);
  return picks.map((p,i)=>{const ax=X(p.b),ay=Y(p.a),L=i%2?16:small?56:72,tx=x[i]+L*Math.cos(T),ty=top-L*Math.sin(T),long=(p.n.length*7.4+(small?0:52));
    return`<g class="name${p.id===S.peak?' on':''}${clear(p)?'':' gone'}" data-l="${Math.min(ax,x[i]).toFixed(1)}" role="button" tabindex="${p.id===focusId?0:-1}" data-id="${p.id}" aria-pressed="${p.id===S.peak}" aria-label="${esc(p.n)}, about ${feet(p.z)} feet, ${miles(p.d)} away${clear(p)?'':land(p)?', behind trees or buildings':', hidden'}"><path class="hit" d="M${x[i].toFixed(1)} ${top}L${(tx+long*Math.cos(T)).toFixed(1)} ${(ty-long*Math.sin(T)).toFixed(1)}"/><path class="lead" d="M${ax.toFixed(1)} ${(ay-2).toFixed(1)}L${x[i].toFixed(1)} ${top.toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}"/>${p.k!=='skyline'||p.id===S.peak?`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${p.id===S.peak?5:2.6}"/>`:''}<text transform="translate(${(tx+3).toFixed(1)} ${(ty-3).toFixed(1)}) rotate(-52)" y="4"><tspan class="n">${esc(p.n)}</tspan>${small?'':`<tspan class="e" dx="7">${feet(p.z)}</tspan>`}</text></g>`}).join('');
}
function ruler(H){
  const y=H-FOOT+6,major=K>9?10:K>5?20:45;let s='',t='';
  for(let b=180;b<=360;b+=K<3?10:5){s+=`M${X(b).toFixed(1)} ${y}v${b%45?b%10?5:8:11}`;if(b%45&&b%major===0&&(major<20||b%45>12&&b%45<33))t+=`<text x="${X(b).toFixed(1)}" y="${y+25}">${b}°</text>`}
  [['S',180],['SW',225],['W',270],['NW',315],['N',360]].forEach(([n,b])=>t+=`<text class="c" x="${(b===180?X(b)+12:b===360?X(b)-12:X(b)).toFixed(1)}" y="${y+30}">${n}</text>`);
  let h='';const p=peak(S.peak);
  if(p&&!land(p)&&!(S.names&&ghosts()&&p.k==='hidden'&&p.a>LOW)){const x=X(p.b),w=p.n.length*8+70,r=x+w>X(360);h=`<g class="behind"><path d="M${x-6} ${y-19}h12l-6 10z"/><text x="${r?x-12:x+12}" y="${y-9}" text-anchor="${r?'end':'start'}">${esc(p.n)}, ${p.k==='hidden'?'hidden':'uncertain'}</text></g>`}
  return`<g class="ruler" aria-hidden="true"><path d="M0 ${y}H${X(360)}"/><path d="${s}"/>${t}</g>${h}`;
}
function draw(){
  const w=stage.clientWidth;if(!w||!D)return;
  K=w/S.span;V=K*(S.tall?3:1);const W=180*K,relief=(HIGH-LOW)*V,H=Math.round(Math.max(narrow()?300:425,relief+FOOT+(D.front?.1*V+(narrow()?220:288):narrow()?205:270)));
  range.style.width=W+'px';range.style.height=H+'px';art.style.aspectRatio='auto';art.style.height=relief+1+'px';art.style.bottom=FOOT-1+'px';
  base=H-FOOT+LOW*V;over.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const had=document.activeElement?.closest?.('.name');
  const g=ghosts(),hid=g?`<g class="ghost" transform="scale(${K/100} ${V/300}) translate(0 ${(base-HIGH*V)/V*300})">${D.hidden.lines.map(d=>`<path d="${d}"/>`).join('')}<path class="fine" d="${D.hidden.fine}"/></g>`:'';
  over.classList.add('still');requestAnimationFrame(()=>requestAnimationFrame(()=>over.classList.remove('still')));   // no fading while redrawing
  const front=D.front&&S.town?`<defs><linearGradient id="rise" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-90" y2="60"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="fade" maskUnits="userSpaceOnUse" x="0" y="-1100" width="18000" height="2100"><rect y="-1100" width="18000" height="2100" fill="url(#rise)"/></mask></defs><g class="front" transform="scale(${K/100} ${V/300}) translate(0 ${(base-HIGH*V)/V*300})">${D.front.replaceAll('class="tr','mask="url(#fade)" class="tr')}</g>`:'';
  over.innerHTML=front+hid+(D.note?`<text class="note" id="bank" visibility="hidden">${esc(D.note.text)}</text>`:'')+ruler(H)+labels();
  over.querySelectorAll('.name').forEach(e=>{const t=e.querySelector('text').getBBox().width,m=e.querySelector('text').transform.baseVal.consolidate().matrix;e.dataset.r=(m.e+t*Math.cos(T)+9).toFixed(1)});if(had)over.querySelector(`[data-id="${focusId}"]`)?.focus({preventScroll:true});
  if(!panned)$('read').textContent=hint();
  spots();quiet=performance.now()+120;stage.scrollLeft=X(S.bearing)-w/2;trim();
  document.querySelectorAll('[data-span]').forEach(b=>b.disabled=b.dataset.span==='in'?S.span<=30:S.span>=180);
  $('whole').textContent=S.span===180?'Return to previous view':'Whole range';$('labels').checked=S.names;$('ghost').checked=ghosts();$('dashes').hidden=!ghosts();$('true').checked=!S.tall;if($('town'))$('town').checked=S.town;
  $('scale').textContent=S.tall?'Heights are drawn three times taller than life.':'Heights and widths are at the same scale.';
}
// The bank's own name goes in clear ground inside the bank: above the dashed lines and between the leader lines, or else below them all
let bank=[];
function spots(){
  bank=[];const t=$('bank');if(!t)return;
  t.style.fontSize=V<50?'14px':'';const w=t.getBBox().width,at=b=>D.up[Math.max(0,Math.min(9000,Math.round((b-180)/.02)))],dash=ghosts()?D.ridge:null,foot=ghosts()?D.foot:null,home=X(D.note.bearing);
  const lines=[...over.querySelectorAll('.name')].map(e=>{const p=peak(+e.dataset.id),x=[...e.querySelector('.lead').getAttribute('d').matchAll(/[ML](-?[\d.]+)/g)].map(m=>+m[1]);return p.a<at(p.b)-.02?[Math.min(x[0],x[1])-7,Math.max(x[0],x[1])+7]:null}).filter(Boolean);
  for(let x=X(290);x+w<X(360)-8;x+=6){
    const crossed=lines.some(l=>l[1]>x&&l[0]<x+w),off=Math.abs(x+w/2-home);
    let top=9,low=-.35,under=9;for(let b=180+(x-6)/K;b<=180+(x+w+6)/K;b+=.1){const i=Math.round((b-180)*10);top=Math.min(top,at(b));if(dash){low=Math.max(low,dash[i]??-9);under=Math.min(under,foot[i]??9)}}
    if(!crossed&&(top-low)*V>25)bank.push({x,y:Math.min(Y(low)-7,Math.max(Y(top)+20,Y((top+low)/2)+5)),off,w});
    else if(under<9&&(under-LOW)*V>27)bank.push({x,y:(Y(under)+Y(LOW))/2+5,off:off+1e4,w});
  }
  bank.sort((a,b)=>a.off-b.off);
}
function place(){const t=$('bank');if(!t)return;const l=stage.scrollLeft,w=stage.clientWidth,s=bank.find(s=>s.x>l+10&&s.x+s.w<l+w-10);t.setAttribute('visibility',s?'visible':'hidden');if(s){t.setAttribute('x',s.x);t.setAttribute('y',s.y)}}
// Names that would be cut off at the edge fade out until there is room for them
function trim(){place();const l=stage.scrollLeft,w=stage.clientWidth;over.querySelectorAll('.name').forEach(e=>e.classList.toggle('cut',+e.dataset.l<l+2||+e.dataset.r>l+w-2))}
stage.addEventListener('scroll',()=>{trim();if(performance.now()<quiet)return;const was=S.bearing;S.bearing=Math.min(360,Math.max(180,180+(stage.scrollLeft+stage.clientWidth/2)/K));if(!panned&&Math.abs(S.bearing-was)>.05){panned=true;$('read').textContent=''}write()},{passive:true});
const go=b=>{const w=stage.clientWidth;stage.scrollTo({left:X(b)-w/2,behavior:calm.matches?'auto':'smooth'})};
const inView=p=>{const x=X(p.b)-stage.scrollLeft,e=over.querySelector(`[data-id="${p.id}"]`);return x>20&&x<stage.clientWidth-20&&!e?.classList.contains('cut')};
const hint=()=>panned||S.span===180?'':matchMedia('(pointer:coarse)').matches?'Swipe the drawing to look around.':'Drag the drawing to look around.';

// ---- what the pointer is over
function readout(b){const i=Math.round((b-180)/.02);if(i<0||i>9000)return;$('read').textContent=`${b.toFixed(1)}° ${compass(b)}. The skyline is ${D.up[i].toFixed(2)}° ${D.up[i]<0?'below':'above'} level, ${miles(D.out[i])} away.`.replace('-','')}
stage.addEventListener('pointermove',e=>{const n=e.target.closest?.('.name');if(n&&!drag){const p=peak(+n.dataset.id);$('read').textContent=`${p.n}: about ${feet(p.z)} ft, ${miles(p.d)}, ${p.b.toFixed(1)}° ${compass(p.b)}`}else if(e.pointerType==='mouse')readout(180+(e.clientX-range.getBoundingClientRect().left)/K)});
stage.addEventListener('pointerleave',()=>$('read').textContent=hint());$('read').textContent=hint();

// ---- drag with a mouse; touch uses the browser's own scrolling
let drag=null,moved=false;
stage.addEventListener('pointerdown',e=>{moved=false;if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,l:stage.scrollLeft}});
addEventListener('pointermove',e=>{if(drag){const d=e.clientX-drag.x;if(Math.abs(d)>4){moved=true;stage.classList.add('held')}if(moved)stage.scrollLeft=drag.l-d}});
addEventListener('pointerup',()=>{drag=null;stage.classList.remove('held')});
over.addEventListener('click',e=>{const n=e.target.closest('.name');if(n&&!moved)pick(+n.dataset.id)});
stage.addEventListener('keydown',e=>{
  const n=e.target.closest?.('.name');
  if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(+n.dataset.id);return}
  const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
  if(n&&d){e.preventDefault();const p=shown[shown.findIndex(p=>p.id===focusId)+d];if(p){focusId=p.id;over.querySelectorAll('.name').forEach(g=>g.tabIndex=+g.dataset.id===focusId?0:-1);if(!inView(p))go(p.b);over.querySelector(`[data-id="${p.id}"]`).focus({preventScroll:true})}}
  else if(d){e.preventDefault();stage.scrollBy({left:d*stage.clientWidth/5,behavior:calm.matches?'auto':'smooth'})}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?180:360)}
});

// ---- the chosen peak
function tell(p){
  const from=D.stand;
  if(land(p)&&p.t&&S.town)return p.t>2500?`Downtown is in front of it from ${from}. The land in between would let you see it.`:`A tree or a building ${miles(p.t)} away is in front of it from ${from}. The land in between would let you see it.`;
  if(p.k==='skyline')return`You can see it from ${from}. Its top is on the skyline.`;
  if(p.k==='visible')return`You can see it from ${from}, with higher ground behind it.`;
  if(p.k==='unknown')return'Some of the terrain in between is missing from the model, so I can’t say.';
  if(p.k==='uncertain')return p.vague?'The published spot for this one isn’t on a clear high point, so I haven’t called it either way.':'Too close to call. A small change in the air, the exact spot of the top or the ground nearby flips the answer.';
  const f=p.f;return f[0]<2000?'Hidden. The bank behind home plate blocks your view.':`Hidden behind ${f[3]?esc(f[3]):'a ridge'}, ${miles(f[0])} away.`;
}
function panel(){
  const p=peak(S.peak),box=$('peak');$('why').hidden=true;$('why').innerHTML='';
  if(!p){const g=peak(205084)||D.peaks.find(q=>q.n==='Grays Peak');box.innerHTML=S.peak?`<h2>Not in this view</h2><p>That summit is outside the area I modeled from ${esc(D.stand)}, or it isn’t in my list.</p>`:`<h2>Pick a peak</h2><p>Choose a name on the drawing, or search the list below.</p>`;
    $('say').innerHTML=g?`<p>${esc(g.n)} is about ${feet(g.z)} feet tall, and you can’t see it from here.</p><p><button type="button" class="solid" data-go="${g.id}">Why can’t I see it?</button></p>`:'';if(DIAMOND&&!S.peak&&S.view===VIEWS[0])$('say').innerHTML+='<p>You can see Longs Peak from the top of the seats. Walk 85 feet down to home plate and it’s gone.</p><p><button type="button" class="link" data-longs>Show me from home plate</button></p>';return}
  const twin=D.peaks.filter(q=>q.n===p.n).length>1;
  box.innerHTML=`<h2>${esc(p.n)}</h2><dl class="facts"><dt>Elevation</dt><dd>about ${feet(p.z)} ft</dd><dt>Distance</dt><dd>${miles(p.d)}</dd><dt>Bearing</dt><dd>${p.b.toFixed(1)}° ${compass(p.b)}</dd><dt>Angle</dt><dd>${Math.abs(p.a).toFixed(2)}° ${p.a<0?'below':'above'} level</dd>${twin?`<dt>County</dt><dd>${esc(p.c)}</dd>`:''}</dl><div class="steps"><button type="button" class="link" data-step="-1">Previous peak</button><button type="button" class="link" data-step="1">Next peak</button></div>`;
  $('say').innerHTML=`<p>${tell(p)}${p.note?' '+esc(p.note):''}</p>`+(p.p&&p.k!=='unknown'?`<p><button type="button" class="solid" id="ask" aria-expanded="false" aria-controls="why">${p.k==='hidden'?'Why can’t I see it?':'Show the sightline'}</button></p>`:'');
}
function pick(id,o={}){
  S.peak=id;const p=peak(id);if(p&&clear(p))focusId=id;
  draw();panel();mark();write();
  if(p&&!inView(p)){quiet=0;go(Math.max(180,Math.min(360,p.b+(narrow()?S.span*.2:0))))}
  if(p)$('live').textContent=`${p.n}. ${$('say').querySelector('p').textContent}`;
  if(o.why&&p)why(p);
}
function step(d){const L=D.peaks.filter(clear).filter(p=>NAMES.includes(p.id)||p.id===S.peak).sort((a,b)=>a.b-b.b),me=peak(S.peak);let i=L.findIndex(p=>p.id===S.peak);if(i<0)i=d>0?L.findIndex(p=>p.b>me.b)-1:L.findIndex(p=>p.b>me.b);const n=L[(i+d+L.length)%L.length];pick(n.id);$('peak').querySelector(`[data-step="${d}"]`)?.focus({preventScroll:true})}

// ---- cross-section. The ground is lowered with distance (curve of the earth, less refraction), so the sightline is straight.
function why(p){
  const box=$('why'),btn=$('ask'),near=p.near&&p.k==='hidden',src=near?p.near:p.p,W=Math.max(320,Math.min(1240,box.clientWidth||$('pick').clientWidth)),small=W<640,H=small?300:360,m={l:4,r:4,t:small?84:74,b:34};
  const eye=D.ground+D.eye,low=(d,z)=>z-C*d*d/(2*R),end=src.at(-1)[0],top=eye+p.d*Math.tan(p.a*Math.PI/180),line=d=>eye+(top-eye)*d/p.d;
  const zs=src.map(([d,z])=>low(d,z)).concat(eye,line(end)),lo=Math.min(...zs),hi=Math.max(...zs),pad=(hi-lo)*.12;
  const x=d=>m.l+d/end*(W-m.l-m.r),y=z=>m.t+(hi-z)/(hi-lo+pad)*(H-m.t-m.b),P=(d,z)=>`${x(d).toFixed(1)} ${y(z).toFixed(1)}`;
  const ground=src.map(([d,z])=>P(d,low(d,z))).join('L'),f=p.f,hid=p.k==='hidden';
  const unit=near?FT:MI,all=end/unit,st=[1,2,5,10,20,50,100,200].find(s=>all/s<=(small?4:8)),ticks=[];for(let v=st;v<all*.96;v+=st)ticks.push(v);
  let g=`<path d="M${P(0,low(0,src[0][1]))}L${ground}V${H-m.b}H${x(0)}Z" fill="#708A88"/><path d="M${ground}" fill="none" stroke="#16301F" stroke-width="1.2" stroke-linejoin="round"/>`;
  const stop=hid?f[0]:end;
  g+=`<path d="M${P(0,eye)}L${P(stop,line(stop))}" stroke="#A94F28" stroke-width="2.5" fill="none"/>`;
  if(hid)g+=`<path d="M${P(stop,line(stop))}L${P(end,line(end))}" stroke="#A94F28" stroke-width="2" stroke-dasharray="3 6" fill="none"/>`;
  g+=`<circle cx="${x(0)+3}" cy="${y(eye)}" r="4.5" fill="#A94F28"/><text x="${x(0)}" y="${y(eye)-14}">You</text>`;
  const words=(X0,Y0,big,sub,cls='')=>{const e=X0>W*.6?'end':X0<W*.12?'start':'middle';return`<text class="s ${cls}" x="${X0}" y="${Y0}" text-anchor="${e}">${esc(big)}</text><text class="m" x="${X0}" y="${Y0+18}" text-anchor="${e}">${sub}</text>`};
  if(hid){const X0=x(f[0]),Y0=y(low(f[0],f[1])),n=near?'The bank':f[3]||'First ridge in the way';g+=`<path d="M${X0} ${Y0-3}V${near?Y0-16:small?64:46}" stroke="#16301F"/><circle cx="${X0}" cy="${Y0}" r="4" fill="#16301F"/>`+words(X0,near?Y0-40:small?40:22,n,`${near?Math.round(f[0]/FT)+' feet away':miles(f[0])+', about '+feet(f[1])+' ft'}`)}
  if(near)g+=words(W-2,y(line(end))-46<16?16:y(line(end))-30,`To ${p.n}`,miles(p.d),'clay');
  else{const X0=x(end),Y0=y(line(end)),close=hid&&W-x(f[0])<340;g+=`<circle cx="${X0-3}" cy="${Y0}" r="5" fill="#F5F2E8" stroke="#A94F28" stroke-width="2.5"/>`+(hid&&close?`<path d="M${X0-3} ${Y0+7}V${H-m.b-46}" stroke="#F5F2E8"/><g style="--c:#fff">${words(W-10,H-m.b-28,p.n,`about ${feet(p.z)} ft`).replace(/<text /g,'<text style="fill:#fff" ')}</g>`:words(W-2,Math.max(16,Y0-40),p.n,`about ${feet(p.z)} ft`,'clay'))}
  g+=ticks.map(v=>`<path d="M${x(v*unit)} ${H-m.b}v6" stroke="#16301F"/><text class="m" x="${x(v*unit)}" y="${H-m.b+22}" text-anchor="middle">${v}${v===ticks[0]?near?' ft':' mi':''}</text>`).join('')+`<path d="M0 ${H-m.b}H${W}" stroke="#16301F"/>`;
  const times=Math.round(((H-m.t-m.b)/(hi-lo+pad))/((W-m.l-m.r)/end)),short=hid?(Math.tan(f[2]*Math.PI/180)-Math.tan(p.a*Math.PI/180))*p.d/FT:0,rnd=v=>v>200?Math.round(v/50)*50:Math.round(v/10)*10;
  const who=near?'this bank':f?.[3]?`${f[3]}’s ridge`:'this ridge';
  const text=hid?near?`The ground behind home plate rises about ${Math.round((f[1]-D.ground)/FT)} feet, and that’s enough. ${p.n} is far taller, but it’s ${miles(p.d)} off, so it only reaches ${p.a.toFixed(1)}° above level. The top of the bank reaches ${f[2].toFixed(1)}°.`
    :`${p.n} is ${p.z>f[1]?`about ${rnd((p.z-f[1])/FT).toLocaleString('en-US')} feet higher than`:'lower than'} the ridge in front of it${p.z>f[1]?', but it’s farther away':''}. If you look just over ${who}, your line of sight passes about ${rnd(short).toLocaleString('en-US')} feet above ${p.n}.`
    :p.k==='uncertain'?`The line to ${p.n} only just clears, or only just misses, the ground in between.`:`Nothing between you and ${p.n} reaches the line.`;
  box.innerHTML=`<figure><h3>${hid?`Why you can’t see ${esc(p.n)}`:`The line to ${esc(p.n)}`}</h3><p>${esc(text)}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Side view of the ground between you and ${esc(p.n)}. ${esc(text)}">${g}</svg><figcaption class="caption">${near?`About the first ${Math.round(end/FT/10)*10} feet behind home plate. `:''}Heights are drawn ${times>1?`about ${times} times taller than life`:'at the same scale as distances'}${near?'.':', and distant ground sits lower because the earth curves.'}</figcaption></figure>`;
  box.hidden=false;if(btn){btn.setAttribute('aria-expanded',true);btn.textContent=hid?'Hide the explanation':'Hide the sightline'}
}

// ---- the list
let all=false;
function list(){
  const q=plain($('q').value),k=$('kind').value,w=q.split(/\s+/);
  let L=D.peaks.filter(p=>(k==='all'||(k==='seen'?clear(p):!clear(p)))&&w.every(t=>(plain(p.n)+' '+(also[p.id]||'')).includes(t)));
  const rank=p=>{const i=NAMES.indexOf(p.id);return i<0?1e3:i};L.sort((a,b)=>q?plain(a.n).localeCompare(plain(b.n)):rank(a)-rank(b)||b.z-a.z);
  const n=L.length,cut=all||q?n:Math.min(n,30);
  $('count').textContent=n?`${n} ${n===1?'summit':'summits'}`:'No match. The list has every summit in view, plus hidden ones that are over 13,000 feet or within 28 miles.';
  const w2={skyline:'on the skyline',visible:'in view',hidden:'hidden',covered:'behind trees or buildings',uncertain:'uncertain',unknown:'not enough data'};
  $('list').innerHTML=L.slice(0,cut).map(p=>`<li><button type="button" data-id="${p.id}"><b>${esc(p.n)}</b><span>${feet(p.z)} ft</span><small>${miles(p.d)}, ${w2[land(p)&&!clear(p)?'covered':p.k]}${D.twins.has(p.n)?`, ${esc(p.c)} County`:''}</small></button></li>`).join('');
  $('more').hidden=cut>=n;$('more').textContent=`Show all ${n}`;mark();
}
const mark=()=>$('list').querySelectorAll('button').forEach(b=>+b.dataset.id===S.peak?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));

// ---- viewpoints
async function load(v){
  return cache[v]||=(async()=>{const[d,s]=await Promise.all([fetch(`${HERE}data/${v}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}),fetch(`${HERE}data/${v}.svg`).then(r=>{if(!r.ok)throw 0;return r.text()})]);
    let a=0,h=0;d.up=d.sky.angle.map(q=>(a+=q)/1000);d.out=d.sky.hm.map(q=>(h+=q)*100);const c={};d.peaks.forEach(p=>c[p.n]=(c[p.n]||0)+1);d.twins=new Set(Object.keys(c).filter(n=>c[n]>1));d.svg=s;
    // the highest and lowest dashed line at every tenth of a degree
    d.ridge=[];d.foot=[];for(const line of (d.hidden.lines.join('')+d.hidden.fine).split('M').slice(1)){const n=line.match(/-?\d+/g).map(Number);let x=n[0],y=n[1];for(let i=2;i<n.length;i+=2){const u=x+n[i],v=y+n[i+1];for(let q=Math.floor(x/10);q<=Math.ceil(u/10);q++)d.ridge[q]=Math.max(d.ridge[q]??-9,HIGH-Math.min(y,v)/300),d.foot[q]=Math.min(d.foot[q]??9,HIGH-Math.max(y,v)/300);x=u;y=v}}
    return d})().catch(e=>{delete cache[v];throw e});
}
// The print matches the drawing: with the trees and buildings turned off, it's the one of the mountains alone
const prints=()=>document.querySelectorAll('[data-print]').forEach(a=>a[a.src?'src':'href']=`${HERE}prints/${S.view}${D.front&&!S.town?'-mountains':''}${a.dataset.print}`);
async function show(v){
  const me=++turn,open=!$('why').hidden;let d;
  try{d=await load(v)}catch{if(me===turn){$('live').textContent='';$('read').textContent='That view didn’t load. Try again.'}return}
  if(me!==turn)return;
  const old=D&&D!==d&&!calm.matches?art.firstElementChild:null;D=d;S.view=v;art.innerHTML=d.svg;
  if(old){old.classList.add('going');art.append(old);setTimeout(()=>old.remove(),700)}
  document.querySelectorAll('#view [data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));
  $('park').classList.toggle('back',v===VIEWS[0]);$('park').setAttribute('aria-label',`${DIAMOND?'The diamond from above':'The museum from the side'}. You’re at ${d.stand}.`);
  prints();
  draw();panel();list();write();const p=peak(S.peak);if(p&&open)why(p);
}

document.querySelectorAll('#view [data-view]').forEach(b=>b.onclick=()=>show(b.dataset.view));
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.go)pick(+b.dataset.go,{why:1});
  else if('longs'in b.dataset){S.peak=204979;S.bearing=peak(204979).b+(narrow()?S.span*.15:0);keep();show('city-park-home-plate').then(()=>{why(peak(S.peak));stage.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'})})}
  else if(b.dataset.step)step(+b.dataset.step);
  else if(b.id==='ask'){if($('why').hidden)why(peak(S.peak));else{$('why').hidden=true;b.setAttribute('aria-expanded',false);b.textContent=peak(S.peak).k==='hidden'?'Why can’t I see it?':'Show the sightline'}}
  else if(b.closest('#list')){pick(+b.dataset.id);$('pick').scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'});const r=range.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||r.top<-r.height/2)stage.scrollIntoView({block:'start',behavior:calm.matches?'auto':'smooth'})}
  else if(b.dataset.span){const i=SPANS.reduce((m,s,i)=>Math.abs(s-S.span)<Math.abs(SPANS[m]-S.span)?i:m,0);S.span=SPANS[Math.max(0,Math.min(3,i+(b.dataset.span==='in'?1:-1)))];const p=peak(S.peak);if(p&&b.dataset.span==='in')S.bearing=p.b;keep();draw();write()}
});
const keep=()=>S.bearing=Math.max(180+S.span/2,Math.min(360-S.span/2,S.bearing));
$('whole').onclick=()=>{if(S.span===180){S.span=back?.span??start.span();S.bearing=back?.bearing??start.bearing()}else{back={span:S.span,bearing:S.bearing};S.span=180}keep();draw();write()};
$('labels').onchange=()=>{S.names=!S.names;draw();write()};
$('ghost').onchange=()=>{S.ghost=!ghosts();draw();write()};
if($('town'))$('town').onchange=()=>{S.town=!S.town;draw();prints();panel();list();write()};
$('true').onchange=()=>{S.tall=!S.tall;draw();write()};
$('reset').onclick=()=>{S={view:start.view,bearing:start.bearing(),span:start.span(),peak:null,tall:true,names:true,ghost:null,town:true};$('q').value='';$('kind').value='all';all=false;$('why').hidden=true;show(S.view)};
$('copy').onclick=async()=>{clearTimeout(later);write();await new Promise(r=>setTimeout(r,170));let ok=true;try{await navigator.clipboard.writeText(location.href)}catch{ok=false}$('copy').textContent=ok?'Link copied':'Copy it from the address bar';setTimeout(()=>$('copy').textContent='Copy link',2500)};
$('q').addEventListener('input',list);$('kind').addEventListener('change',list);$('more').onclick=()=>{all=true;list()};
new ResizeObserver(()=>{if(D&&stage.clientWidth!==S.w){S.w=stage.clientWidth;const o=!$('why').hidden;draw();if(o)why(peak(S.peak))}}).observe(stage);

document.fonts?.addEventListener?.('loadingdone',()=>{if(D)draw()});   // name widths change when the typeface arrives
S=read();keep();document.querySelectorAll('.js').forEach(e=>e.removeAttribute('hidden'));
show(S.view).then(()=>{const p=peak(S.peak);if(p?.k==='hidden')why(p)});
}
