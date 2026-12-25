// Draws the labels, compass and cross-sections over the terrain artwork in data/. Everything shown comes from
// the per-viewpoint files that tools/panorama/ writes. Heights can be stretched, the land more than the city, but angles and visibility never are.
// Each page says what kind of view it is in <script id="scene">: how far round it goes, whether it wraps through north,
// its units, zoom steps, opening frame and wording. A page can also bring its own sentences in window.WORDS.
{
const $=id=>document.getElementById(id),stage=$('stage'),range=$('range'),over=$('over'),art=$('art');
const HERE=document.body.dataset.here||'',SCENE=JSON.parse($('scene').textContent);
const FT=.3048,MI=1609.344,R=6371000,C=6/7,{high:HIGH,low:LOW,spans:SPANS,wrap:WRAP}=SCENE,FOOT=46,T=52*Math.PI/180,METRIC=SCENE.units==='metres';
// A view that goes all the way round is laid out three times, side by side, and moved back to the middle copy whenever scrolling stops
const FROM=WRAP?-360:SCENE.from,TO=WRAP?720:SCENE.to,TURNS=WRAP?[-1,0,1]:[0],round=b=>(b%360+360)%360,OVER=!WRAP&&SCENE.to>360,mod=b=>WRAP||OVER?round(b):b,WIDE=SPANS[0];
// A view that stops at its edges but looks across north (SCENE.to past 360) keeps its bearings running on, 260 to 440, so nothing jumps in the middle. OVER says so.
// Everything a reader sees, and the address, still says 0 to 360: `into` takes such a bearing to its place in the view, and `deg` writes one down
const into=b=>OVER?FROM+round(b-FROM):mod(b),deg=b=>OVER?(+round(b).toFixed(1)%360).toFixed(1):b.toFixed(1);
const VIEWS=SCENE.views,narrow=()=>stage.clientWidth<700;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const NAMES=JSON.parse($('names').textContent);   // reviewed peaks that may carry a permanent label, most important first
const start={view:VIEWS[0],bearing:()=>SCENE.start.bearing[+narrow()],span:()=>SCENE.start.span[+narrow()]};
const cache={};let S={},D,shown=[],focusId=0,K=1,V=1,U=1,quiet=0,turn=0,back=null,panned=false,deep=LOW;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const feet=m=>METRIC?Math.round(m).toLocaleString('en-US'):(Math.round(m/FT/10)*10).toLocaleString('en-US'),tall=m=>METRIC?`${feet(m)} m`:`about ${feet(m)} ft`,spoken=m=>METRIC?`${feet(m)} metres`:`about ${feet(m)} feet`;
const miles=m=>{const v=m/MI;return METRIC&&m<995?`${Math.round(m/10)*10} metres`:!METRIC&&v<.2?`${Math.round(m/FT/10)*10} feet`:`${v.toFixed(1)} miles`};
const compass=b=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(b/22.5)%16];
const plain=s=>s.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu,'').toLowerCase().trim();
const also=SCENE.also||{};
// Rising ground close to the viewer. At City Park it’s the bank behind home plate; a page can name its own in SCENE.bank
const BANK=SCENE.bank||{is:'The bank',by:'The bank behind home plate',ground:'The ground behind home plate',top:'the bank',where:'behind home plate'};
const height=p=>SCENE.heights?.[p.id]*FT||p.z;   // a measured height where there is one, for show only
const peak=id=>D.peaks.find(p=>p.id===id),key=e=>SCENE.lines?e.dataset.id:+e.dataset.id;   // Denver’s ids are numbers, Glasgow’s are names
// p.t: how far away the tree or building in front of it is. A view with its own answers for the ground alone (g) and with the city on it (s) says so in those instead.
const of=p=>p.g?S.town||p.y==='h'?S.town?p.s:p.g:{k:'off'}:p,land=p=>of(p).k==='skyline'||of(p).k==='visible',clear=p=>land(p)&&!(S.town&&p.t);
// Hidden ranges show on their own from home plate, and when the chosen peak is hidden, until someone decides otherwise
const ghosts=()=>{const p=peak(S.peak);return S.ghost??(!!D.note||!!p&&of(p).k==='hidden')};

// ---- address
function read(){
  const q=new URLSearchParams(location.search),n=(k,lo,hi)=>{const v=q.get(k);return v!==null&&v.trim()!==''&&+v>=lo&&+v<=hi?+v:null};
  const v=VIEWS.includes(q.get('view'))?q.get('view'):start.view,id=q.get('peak');
  return{view:v,bearing:(b=>b===null||OVER&&into(b)>TO?start.bearing():into(b))(n('bearing',WRAP||OVER?0:180,360)),span:n('span',SCENE.least,WIDE)??start.span(),peak:/^\d{1,9}$/.test(id||'')?+id:SCENE.lines&&/^[a-z0-9-]{1,60}$/.test(id||'')?id:null,open:!!SCENE.lines&&q.get('profile')==='1',tall:SCENE.relief?q.get('scale')!=='true':q.get('scale')==='relief',names:q.get('names')!=='false',ghost:{true:true,false:false}[q.get('hidden')]??null,town:q.get('town')!=='false'};
}
let later;function write(){clearTimeout(later);later=setTimeout(()=>{const q=new URLSearchParams({view:S.view,bearing:WRAP||OVER?Math.round(mod(S.bearing)*10)/10%360:Math.round(S.bearing*10)/10,span:Math.round(S.span*10)/10});if(S.peak)q.set('peak',S.peak);if(S.tall!==SCENE.relief)q.set('scale',S.tall?'relief':'true');if(!S.names)q.set('names','false');if(S.ghost!==null)q.set('hidden',S.ghost);if(!S.town)q.set('town','false');if(SCENE.lines&&!$('why').hidden)q.set('profile','1');try{history.replaceState(null,'','?'+q)}catch{}},150)}

// ---- the drawing
// Two vertical scales, as on the prints: V for the land, and U for the city and trees, which would look like needles at the land's scale.
// A page can bring its own pair in SCENE.scale. They meet at HINGE: the foot of the drawing, or for a high tower the angle where the hills end and the city begins. With true proportions both equal K
const HINGE=SCENE.hinge??LOW,[LAND,CITY]=SCENE.scale||[4,1.5],down=(a,v=V,u=U)=>a>=HINGE?(HIGH-a)*v:(HIGH-HINGE)*v+(HINGE-a)*u;   // down: pixels from the top of the drawing to an angle
// From the ground the point is how much the trees and towers cover, so there everything keeps one scale, three times life
const EVEN=()=>!!SCENE.even?.includes(S.view);
const X=b=>(b-FROM)*K;let base=0;const Y=a=>base-HIGH*V+down(a),Yc=a=>Y(HINGE)-(a-HINGE)*U,Yp=p=>p.y&&p.y!=='h'?Yc(p.a):Y(p.a);
const middle=()=>FROM+(stage.scrollLeft+stage.clientWidth/2)/K,near=b=>WRAP?b+360*Math.round((middle()-b)/360):b;   // near: the copy of a bearing closest to the middle of the screen
const apart=(a,b)=>{const d=Math.abs(X(a.b)-X(b.b));return WRAP?Math.min(d,360*K-d):d};
const tag=id=>over.querySelector(`[data-id="${id}"]:not([aria-hidden])`);
function labels(){
  const small=narrow(),gap=small?26:28,on=peak(S.peak),picks=[],g=ghosts(),may=p=>clear(p)&&(!WRAP||p.a>deep+.3)||p===on&&land(p)||g&&of(p).k==='hidden'&&p.a>LOW&&(!WRAP||p===on||p.a>-.35);
  if(!S.names){shown=[];return''}
  const add=p=>{if(!p||!may(p)||picks.includes(p))return;
    const want=picks.concat(p).sort((a,b)=>a.b-b.b),i=want.indexOf(p),N=want.length,by=n=>WRAP?(n+2*N)%N===i?undefined:want[(n+2*N)%N]:want[n],far=(n,k)=>by(n)?apart(by(n),p)/k:9e9;
    if(p!==on&&(far(i-1,1)<gap*.42||far(i+1,1)<gap*.42||far(i-2,2)<gap*.8||far(i+2,2)<gap*.8||by(i-1)&&by(i+1)&&by(i-1)!==by(i+1)&&apart(by(i+1),by(i-1))<gap*1.3))return;picks.push(p)};
  add(on);NAMES.forEach(id=>add(peak(id)));if(K>=SCENE.more?.from)SCENE.more.names.forEach(id=>add(peak(id)));
  picks.sort((a,b)=>a.b-b.b);
  let x=picks.map(p=>X(p.b));const home=x.slice();
  for(let n=0;n<300;n++){for(let i=0;i<x.length-1;i++){const d=gap-(x[i+1]-x[i]);if(d>0){x[i]-=d/2;x[i+1]+=d/2}}if(WRAP&&x.length>1){const e=x.length-1,d=gap-(x[0]+360*K-x[e]);if(d>0){x[e]-=d/2;x[0]+=d/2}}x=x.map((v,i)=>v+(home[i]-v)*.02)}
  shown=picks;if(!picks.some(p=>p.id===focusId))focusId=(picks.includes(on)?on:picks[0])?.id;
  const top=Y(SCENE.names??(D.front?2.7:D.note?2.6:2.3))-(small?18:22);
  return TURNS.map(t=>picks.map((p,i)=>{const o=t*360*K,at=x[i]+o,ax=X(p.b)+o,ay=Yp(p),L=i%2?16:small?WRAP?36:56:72,tx=at+L*Math.cos(T),ty=top-L*Math.sin(T),name=p.short||p.n,high=!small&&(!p.y||p.y==='h'),long=(name.length*7.4+(high?52:0)),k=of(p).k;
    return`<g class="name${p.id===S.peak?' on':''}${clear(p)?'':' gone'}" data-l="${Math.min(ax,at).toFixed(1)}" role="button" tabindex="${p.id===focusId&&!t?0:-1}"${t?' aria-hidden="true"':''} data-id="${p.id}"${WRAP?` data-turn="${t}"`:''} aria-pressed="${p.id===S.peak}" aria-label="${esc(p.n)}, ${p.y==='l'?'landmark':p.y==='p'?'district':spoken(height(p))}, ${miles(p.d)} away${clear(p)?'':land(p)?', behind trees or buildings':', hidden'}"><path class="hit" d="M${at.toFixed(1)} ${top}L${(tx+long*Math.cos(T)).toFixed(1)} ${(ty-long*Math.sin(T)).toFixed(1)}"/><path class="lead" d="M${ax.toFixed(1)} ${(ay-2).toFixed(1)}L${at.toFixed(1)} ${top.toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}"/>${k!=='skyline'||p.id===S.peak?`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${p.id===S.peak?5:2.6}"/>`:''}<text transform="translate(${(tx+3).toFixed(1)} ${(ty-3).toFixed(1)}) rotate(-52)" y="4"><tspan class="n">${esc(name)}</tspan>${!high?'':`<tspan class="e" dx="7">${feet(height(p))}</tspan>`}</text></g>`}).join('')).join('');
}
function ruler(H){
  const y=H-FOOT+6,major=K>9?10:K>5?20:45;let s='',t='';
  for(let b=FROM;b<=TO;b+=K<3?10:5){s+=`M${X(b).toFixed(1)} ${y}v${b%45?b%10?5:8:11}`;if(b%45&&b%major===0&&(major<20||b%45>12&&b%45<33))t+=`<text x="${X(b).toFixed(1)}" y="${y+25}">${OVER?String(mod(b)).padStart(3,'0'):mod(b)}°</text>`}
  for(let b=Math.ceil(FROM/45)*45;b<=TO;b+=45){const n=compass(mod(b));t+=`<text class="c" x="${(b===FROM?X(b)+12:b===TO?X(b)-12:X(b)).toFixed(1)}" y="${y+30}">${n}</text>`}
  let h='';const p=peak(S.peak);
  if(p&&!land(p)&&!(S.names&&ghosts()&&of(p).k==='hidden'&&p.a>LOW)&&of(p).k!=='off')TURNS.forEach(t=>{const x=X(p.b+360*t),w=p.n.length*8+70,r=!WRAP&&x+w>X(TO);h+=`<g class="behind"><path d="M${x-6} ${y-19}h12l-6 10z"/><text x="${r?x-12:x+12}" y="${y-9}" text-anchor="${r?'end':'start'}">${esc(p.n)}, ${of(p).k==='hidden'?'hidden':'uncertain'}</text></g>`});
  return`<g class="ruler" aria-hidden="true"><path d="M0 ${y}H${X(TO)}"/><path d="${s}"/>${t}</g>${h}`;
}
// How far below level the drawing goes. From a tower that's a long way down, so it shows what fits the screen, and more when the chosen place is lower
const TALLEST=780,need=p=>p&&p.y&&p.y!=='h'&&land(p)?Math.max(LOW,p.a-1.2):HIGH,fits=(p,span)=>!SCENE.tiles||down(need(p),...(S.tall?[LAND,CITY]:[1,1]).map(n=>n*stage.clientWidth/span))<=TALLEST;
function floor(room){if(!SCENE.tiles)return LOW;const most=Math.max(narrow()?500:600,Math.min(780,innerHeight*.72)),px=most-FOOT-room,far=down(HINGE);return Math.max(LOW,Math.min(px>far?HINGE-(px-far)/U:HIGH-px/V,need(peak(S.peak))))}
function draw(){
  const w=stage.clientWidth;if(!w||!D)return;
  K=w/S.span;V=K*(S.tall?EVEN()?3:LAND:1);U=S.tall&&!EVEN()?K*CITY:V;const W=(TO-FROM)*K,room=D.front?.1*V+(narrow()?220:288):(narrow()?WRAP?188:205:270)-(SCENE.names<HIGH&&!WRAP?Math.min(150,(HIGH-SCENE.names)*V):0);
  if(SCENE.tall_art)swap();
  deep=floor(room);const relief=down(deep),H=Math.round(Math.max(narrow()?300:425,relief+FOOT+room));
  range.style.width=W+'px';range.style.height=H+'px';art.style.aspectRatio='auto';if(WRAP)art.style.top='auto';art.style.height=relief+1+'px';art.style.bottom=FOOT-1+'px';
  base=H-FOOT-relief+HIGH*V;over.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const had=document.activeElement?.closest?.('.name');
  const g=ghosts(),[ux,uy]=SCENE.unit,hid=g?TURNS.map(t=>`<g class="ghost" transform="${WRAP?`translate(${X(360*t)} 0) `:''}scale(${K/ux} ${V/uy}) translate(0 ${(base-HIGH*V)/V*uy})">${D.hidden.lines.map(d=>`<path d="${d}"/>`).join('')}<path class="fine" d="${D.hidden.fine}"/></g>`).join(''):'';
  over.classList.add('still');requestAnimationFrame(()=>requestAnimationFrame(()=>over.classList.remove('still')));   // no fading while redrawing
  // From the ground the closest trees stand far taller than the drawing, so they're one see-through shape that thins out toward the top
  const veil=D.see,tops=veil?[-600,260]:[-90,60];
  const front=D.front&&S.town?`<defs><linearGradient id="rise" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${tops[0]}" y2="${tops[1]}"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="fade" maskUnits="userSpaceOnUse" x="0" y="-1100" width="18000" height="2100"><rect y="-1100" width="18000" height="2100" fill="url(#rise)"/></mask></defs><g class="front" transform="scale(${K/100} ${U/300}) translate(0 ${Yc(HIGH)/U*300})">${veil?D.front.replace(/<path class="tr"[^>]*>/g,'')+`<path mask="url(#fade)" class="veil" d="${D.trees}"/>`:D.front.replaceAll('class="tr','mask="url(#fade)" class="tr')}</g>`:'';
  over.innerHTML=front+hid+(D.note?`<text class="note" id="bank" visibility="hidden">${esc(D.note.text)}</text>`:'')+ruler(H)+landmark()+labels();
  over.querySelectorAll('.name').forEach(e=>{const t=e.querySelector('text').getBBox().width,m=e.querySelector('text').transform.baseVal.consolidate().matrix;e.dataset.r=(m.e+t*Math.cos(T)+9).toFixed(1)});
  if(!panned)$('read').textContent=hint();
  spots();quiet=performance.now()+120;stage.scrollLeft=X(S.bearing)-w/2;trim();if(had)tag(focusId)?.focus({preventScroll:true});
  document.querySelectorAll('[data-span]').forEach(b=>b.disabled=b.dataset.span==='in'?S.span<=SPANS.at(-1)||!fits(held(),SPANS.find(s=>s<S.span)):S.span>=WIDE);
  $('whole').textContent=S.span===WIDE?'Return to previous view':SCENE.whole;$('labels').checked=S.names;$('ghost').checked=ghosts();$('dashes').hidden=!ghosts();$('true').checked=!S.tall;if($('stretch'))$('stretch').checked=S.tall;if($('town'))$('town').checked=S.town;
  $('scale').textContent=!S.tall?'Heights and widths are at the same scale.':SCENE.taller||(S.town&&(D.front||SIZES.length)&&!EVEN()?SCENE.stretched||'The mountains are drawn four times taller than life, and the city and trees 1.5 times.':SCENE.scale?`The hills are drawn ${LAND===2?'twice as tall as':LAND+' times taller than'} life.`:`Heights are drawn ${EVEN()?'three':'four'} times taller than life.`);
  if($('asprint'))$('asprint').hidden=S.tall&&(S.town||!SIZES.length);
}
// A landmark that isn't a summit, such as a sea mark, keeps its own height, and its name sits just above it
function landmark(){const m=D.landmark;if(!m||!S.names||K<5)return'';const foot=Math.atan2(m.foot-D.ground-D.eye-C*m.d*m.d/(2*R),m.d)*180/Math.PI,x=X(m.b),y=Y(foot)-(m.a-foot)*U;return`<g class="mark" data-l="${x-m.name.length*3.7}" data-r="${x+m.name.length*3.7}"><path d="M${x} ${y-4}v-22"/><text x="${x}" y="${y-32}">${esc(m.name)}</text></g>`}
// Where the land is stretched and the trees aren't, stretching one picture won't do, so the taller view has a drawing of its own
function swap(){const d=D,want=S.tall?'tall':'svg';if(art.dataset.now===want+d.view)return;
  if(S.tall&&!d.tall){d.tall=fetch(`${HERE}data/${d.view}-tall.svg`).then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{d.tall=t;if(D===d)swap()}).catch(()=>{d.tall=null});return}
  if(typeof d[want]!=='string')return;art.dataset.now=want+d.view;art.innerHTML=d[want]}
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
function trim(){place();tiles();alive();const l=stage.scrollLeft,w=stage.clientWidth;over.querySelectorAll('.name,.mark').forEach(e=>e.classList.toggle('cut',+e.dataset.l<l+2||+e.dataset.r>l+w-2))}
// Of the three copies of each name, only the one nearest the middle can be reached with the keyboard or a screen reader
function alive(){
  if(!WRAP)return;const m=X(middle()),half=180*K,on=document.activeElement?.closest?.('.name');
  over.querySelectorAll('.name').forEach(e=>{const x=X(peak(e.dataset.id).b),live=Math.round((m-x)/(2*half))===+e.dataset.turn;
    if(live===e.hasAttribute('aria-hidden')){live?e.removeAttribute('aria-hidden'):e.setAttribute('aria-hidden','true');e.tabIndex=live&&e.dataset.id===focusId?0:-1}});
  if(on&&on.hasAttribute('aria-hidden'))tag(on.dataset.id)?.focus({preventScroll:true});
}
// A drawing in pieces, ready-made at several sizes. The smallest is a stand-in for the whole circle, so there is always something to see.
// Sharper pieces go on top once they're decoded, and nothing is taken away until what replaces it is showing.
const SIZES=SCENE.sizes||[],pieces=new Map();let seenAt=[0,0],soon;
// The stretched view has pictures of its own, tall-city and tall-land, because its two scales can't be had by stretching the others
const layerNow=(n,t=S.tall)=>(t?'tall-':'')+n;
const pieceName=(l,layer,i)=>`${HERE}data/${S.view||VIEWS[0]}/${SIZES[l].px}/${layer}-${String(Math.round(mod(i*SIZES[l].wide)*10)).padStart(4,'0')}.webp`;
function level(){const need=K*Math.min(3,devicePixelRatio||1)*.75;let l=SIZES.findIndex(s=>s.px>=need);if(l<0)l=SIZES.length-1;while(l&&SIZES[l].tall<HIGH-deep)l--;return l}
function tiles(){
  if(!SIZES.length)return;
  const m=middle(),now=performance.now(),fast=Math.abs(m-seenAt[0])/Math.max(8,now-seenAt[1])*1000>S.span*1.5&&now-seenAt[1]<200&&now>quiet;seenAt=[m,now];
  const top=level(),want=new Map(),add=(l,reach,layer)=>{const w=SIZES[l].wide;for(let i=Math.floor((m-reach)/w);i*w<m+reach;i++)want.set(`${l} ${layer} ${i}`,[l,layer,i])};
  for(const[k,e]of pieces)if(e.layer.startsWith('tall-')!==S.tall){e.el.remove();pieces.delete(k)}          // the other scale's pieces would be in the wrong place
  const CTY=layerNow('city'),LND=layerNow('land'),layers=S.town?[CTY]:[LND,CTY];art.classList.toggle('bare',!S.town&&[...pieces.values()].some(e=>e.layer===LND&&e.on));
  for(const y of layers){add(0,Math.min(180,S.span/2+60),y);if(top&&(y===LND||S.town))add(top,S.span/2+Math.min(15,S.span/4),y)}
  for(const[k,[l,layer,i]]of want){
    if(pieces.has(k))continue;
    if(l&&fast){clearTimeout(soon);soon=setTimeout(tiles,130);continue}                        // while it's turning quickly the stand-in is enough
    const src=pieceName(l,layer,i),old=[...pieces].find(([q,e])=>e.src===src&&!want.has(q));     // the same piece, one turn round
    if(old){pieces.delete(old[0]);old[1].i=i;pieces.set(k,old[1]);continue}
    const had=stock.get(src),el=had||new Image(),e={el,src,l,layer,i,on:!!had};stock.delete(src);el.classList.remove('beneath');el.alt='';el.draggable=false;el.className=layer.replace('tall-','')+(had?' on':'');el.style.zIndex=l+(layer===CTY?10:0);if(!had)el.src=src;pieces.set(k,e);art.append(el);if(had)continue;
    el.decode().catch(()=>{}).then(()=>{e.on=true;el.classList.add('on');if(layer===layerNow('land')&&!S.town)tiles();sweep()});
  }
  tiles.want=want;sweep();
  for(const e of pieces.values()){const s=SIZES[e.l],css=`${X(e.i*s.wide)} ${s.wide*K} ${down(HIGH-s.tall)}`;if(e.css!==css){e.css=css;Object.assign(e.el.style,{left:X(e.i*s.wide)+'px',width:s.wide*K+'px',height:down(HIGH-s.tall)+'px'})}}
  cover();
}
function sweep(){const want=tiles.want,full=[...want.keys()].every(k=>pieces.get(k)?.on);for(const[k,e]of pieces)if(!want.has(k)&&(full||!e.on)){e.el.remove();pieces.delete(k);if(!e.l&&e.on)stock.set(e.src,e.el)}cover()}
// A blurry piece would show as a halo along the skyline, so it steps back wherever sharper ones fill the part in view
function cover(){const m=middle(),l=m-S.span/2-1,r=m+S.span/2+1,on=[...pieces.values()].filter(e=>e.on);for(const e of on){const w=SIZES[e.l].wide,b=Math.min(r,(e.i+1)*w);let x=Math.max(l,e.i*w);const near=x<b;if(near)for(const q of on.filter(q=>q.l>e.l&&q.layer===e.layer).sort((a,b)=>a.i*SIZES[a.l].wide-b.i*SIZES[b.l].wide)){const u=SIZES[q.l].wide;if(q.i*u<=x+.001)x=Math.max(x,(q.i+1)*u)}const under=near&&x>=b;if(e.under!==under){e.under=under;e.el.classList.toggle('beneath',under)}}}
// The stand-ins for the opening view, so that the first thing drawn is the whole picture
const stock=new Map(),lay=src=>{const e=new Image();e.src=src;return e.decode().then(()=>{if(![...pieces.values()].some(q=>q.src===src))stock.set(src,e)}).catch(()=>{})};
const first=(t=S.tall)=>{const n=[];for(let i=Math.floor((S.bearing-S.span/2)/SIZES[0].wide);i*SIZES[0].wide<S.bearing+S.span/2;i++)n.push(lay(pieceName(0,layerNow(S.town?'city':'land',t),i)));return Promise.race([Promise.all([...n,document.fonts?.ready]),new Promise(r=>setTimeout(r,1500))])};
const ahead=()=>{if(navigator.connection?.saveData)return;for(let i=0;i*SIZES[0].wide<360;i++){const src=pieceName(0,layerNow('city'),i);if(!stock.has(src)&&![...pieces.values()].some(e=>e.src===src))lay(src)}};
let rest;function settle(){const n=Math.floor(middle()/360);if(n){const by=n*360*K;quiet=performance.now()+60;stage.scrollLeft-=by;if(drag)drag.l-=by;trim()}if(!drag)frame()}
stage.addEventListener('scroll',()=>{trim();if(performance.now()<quiet)return;const was=S.bearing;S.bearing=WRAP?mod(middle()):Math.min(TO,Math.max(FROM,middle()));if(!panned&&Math.abs(S.bearing-was)>.05){panned=true;$('read').textContent=''}write();if(WRAP){clearTimeout(rest);if(drag)settle();else rest=setTimeout(settle,160)}},{passive:true});
// The chosen place steers the zoom only while it's on screen
const held=()=>{const p=peak(S.peak);return p&&Math.abs((p.b-S.bearing+540)%360-180)<=S.span/2?p:null};
const go=b=>{const w=stage.clientWidth;stage.scrollTo({left:X(near(b))-w/2,behavior:calm.matches?'auto':'smooth'})};
const inView=p=>{const x=X(near(p.b))-stage.scrollLeft,e=tag(p.id);return x>20&&x<stage.clientWidth-20&&!e?.classList.contains('cut')};
const hint=()=>panned||S.span===WIDE?'':matchMedia('(pointer:coarse)').matches?'Swipe the drawing to look around.':'Drag the drawing to look around.';

// ---- what the pointer is over
function readout(b){const at=b;b=mod(b);const{up,out}=D.layers?D.layers[S.town?'s':'g']:D,i=WRAP?Math.round(b*10)%3600:Math.round((at-FROM)/.02);if(i<0||i>=up.length)return;$('read').textContent=`${deg(b)}° ${compass(b)}. The skyline is ${up[i].toFixed(2)}° ${up[i]<0?'below':'above'} level, ${miles(out[i])} away.`.replace('-','')}
stage.addEventListener('pointermove',e=>{const n=e.target.closest?.('.name');if(n&&!drag){const p=peak(key(n));$('read').textContent=`${p.n}: ${p.y&&p.y!=='h'?'':tall(height(p))+', '}${miles(p.d)}, ${deg(p.b)}° ${compass(p.b)}`}else if(e.pointerType==='mouse')readout(FROM+(e.clientX-range.getBoundingClientRect().left)/K)});
stage.addEventListener('pointerleave',()=>$('read').textContent=hint());$('read').textContent=hint();

// ---- drag with a mouse; touch uses the browser's own scrolling
let drag=null,moved=false,facing=null;   // facing: where a turn is heading, so that zooming halfway through it still gets there
stage.addEventListener('pointerdown',e=>{moved=false;facing=null;if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,l:stage.scrollLeft}});
addEventListener('pointermove',e=>{if(drag){const d=e.clientX-drag.x;if(Math.abs(d)>4){moved=true;stage.classList.add('held')}if(moved)stage.scrollLeft=drag.l-d}});
addEventListener('pointerup',()=>{const was=drag;drag=null;stage.classList.remove('held');if(was&&WRAP)settle()});
over.addEventListener('click',e=>{const n=e.target.closest('.name');if(n&&!moved)pick(key(n))});
stage.addEventListener('keydown',e=>{
  const n=e.target.closest?.('.name');
  if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pick(key(n));return}
  const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
  if(n&&d){e.preventDefault();const i=shown.findIndex(p=>p.id===focusId)+d,p=shown[WRAP?(i+shown.length)%shown.length:i];if(p){focusId=p.id;over.querySelectorAll('.name').forEach(g=>g.tabIndex=key(g)===focusId&&!g.hasAttribute('aria-hidden')?0:-1);if(!inView(p))go(p.b);tag(p.id).focus({preventScroll:true})}}
  else if(d){e.preventDefault();stage.scrollBy({left:d*stage.clientWidth/5,behavior:calm.matches?'auto':'smooth'})}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?SCENE.from:SCENE.to)}
});

// ---- the chosen peak
const WORDS=window.WORDS?.({esc,miles,feet,compass,of,land,town:()=>S.town});
// A place that only opens part of the way round, such as the museum's terrace: the bearings it opens between
const walled=p=>{const w=SCENE.opens?.[S.view];return!!w&&(p.b<w[0]||p.b>w[1])};
function tell(p){
  if(WORDS)return WORDS.tell(p);const from=D.stand;
  if(land(p)&&p.t&&S.town)return(walled(p)?'The museum’s own walls block this direction from the terrace. ':'')+(p.t>2500?`Downtown is in front of it from ${from}. The land in between would let you see it.`:p.by==='t'&&p.t<=D.trim?`A tree ${miles(p.t)} away or closer is in front of it from ${from}. The drawing leaves the closest trees out, so you can see it here.`:`A tree or a building ${miles(p.t)} away is in front of it from ${from}. The land in between would let you see it.`);
  // The model knows the ground. What else stands in the way is only known where trees and buildings were measured, and only claimed while they're drawn
  if(land(p)){const top=p.k==='skyline'?'Its top is on the skyline.':'Higher ground stands behind it.';
    if(walled(p))return`${S.town?'Nothing outside blocks it':'The ground in between would let you see it'}, but the museum’s own walls are in the way: the terrace doesn’t open this far ${p.b<270?'south':'north'}. The drawing leaves the walls out.`;
    if(D.front&&S.town)return`You can see it from ${from}. ${top}`;
    return`It clears all the ground between here and there. ${top}`+(p.t?` ${p.by==='b'?'A building':p.by==='t'?'A tree':'A tree or a building'} ${miles(p.t)} away blocks the real view from ${from}.`:D.front?'':' '+(SCENE.trees??'Trees aren’t part of this drawing, and they can block the view.'))}
  if(p.k==='unknown')return'Some of the terrain in between is missing from the model, so I can’t say.';
  if(p.k==='uncertain')return p.vague?'The published spot for this one isn’t on a clear high point, so I haven’t called it either way.':'Too close to call. A small change in the air, the exact spot of the top or the ground nearby flips the answer.';
  const f=p.f;return f[0]<2000?`Hidden. ${BANK.by} blocks your view.`:`Hidden behind ${f[3]?esc(f[3]):'a ridge'}, ${miles(f[0])} away.`;
}
function panel(){
  const p=peak(S.peak),box=$('peak');$('why').hidden=true;$('why').innerHTML='';
  if(!p&&WORDS){box.innerHTML=WORDS.none(S.peak);$('say').innerHTML='';return}
  if(!p){const g=peak(SCENE.ask.id)||D.peaks.find(q=>q.n===SCENE.ask.name);box.innerHTML=S.peak?`<h2>Not in this view</h2><p>That summit is outside the area I modeled from ${esc(D.stand)}, or it isn’t in my list.</p>`:`<h2>Pick a peak</h2><p>Choose a name on the drawing, or search the list below.</p>`;
    $('say').innerHTML=g?`<p>${esc(g.n)} is about ${feet(height(g))} feet tall, and you can’t see it from here.</p><p><button type="button" class="solid" data-go="${g.id}">Why can’t I see it?</button></p>`:'';if(SCENE.also_try&&!S.peak&&S.view===VIEWS[0])$('say').innerHTML+=`<p>${esc(SCENE.also_try.text)}</p><p><button type="button" class="link" data-try>${esc(SCENE.also_try.button)}</button></p>`;return}
  const twin=p.c&&D.peaks.filter(q=>q.n===p.n).length>1;
  box.innerHTML=`<h2>${esc(p.n)}</h2><dl class="facts">${p.gd?`<dt>Gaelic</dt><dd lang="gd">${esc(p.gd)}</dd>`:''}${p.y==='p'?'':`<dt>${p.y==='l'?'Top':'Elevation'}</dt><dd>${tall(height(p))}${METRIC?' above sea level':''}</dd>`}<dt>Distance</dt><dd>${miles(p.d)}</dd><dt>Bearing</dt><dd>${deg(p.b)}° ${compass(p.b)}</dd><dt>Angle</dt><dd>${Math.abs(p.a).toFixed(2)}° ${p.a<0?'below':'above'} level</dd>${twin?`<dt>County</dt><dd>${esc(p.c)}</dd>`:''}</dl><div class="steps"><button type="button" class="link" data-step="-1">${SCENE.step?.[0]||'Previous peak'}</button><button type="button" class="link" data-step="1">${SCENE.step?.[1]||'Next peak'}</button></div>`;
  $('say').innerHTML=`<p>${tell(p)}${p.note?' '+esc(p.note):''}</p>`+((p.p||SCENE.lines&&p.y!=='p'&&of(p).k!=='off')&&of(p).k!=='unknown'?`<p><button type="button" class="solid" id="ask" aria-expanded="false" aria-controls="why">${of(p).k==='hidden'?'Why can’t I see it?':'Show the sightline'}</button></p>`:'');
}
function pick(id,o={}){
  S.peak=id;facing=null;const p=peak(id);if(p&&clear(p))focusId=id;
  if(WRAP)S.bearing=mod(middle());while(p&&!fits(p,S.span)&&S.span<WIDE)S.span=SPANS.findLast(s=>s>S.span);
  draw();panel();mark();write();
  if(p&&(o.centre||!inView(p))){quiet=0;const b=p.b+(narrow()?S.span*.2:0);go(WRAP?b:Math.max(FROM,Math.min(TO,b)))}else frame();
  if(p)$('live').textContent=`${p.n}. ${$('say').querySelector('p').textContent}`;
  if(o.why&&p)why(p);
}
function step(d){const L=D.peaks.filter(clear).filter(p=>NAMES.includes(p.id)||SCENE.more?.names.includes(p.id)||p.id===S.peak).sort((a,b)=>a.b-b.b),me=peak(S.peak);let i=L.findIndex(p=>p.id===S.peak);if(i<0)i=d>0?L.findIndex(p=>p.b>me.b)-1:L.findIndex(p=>p.b>me.b);const n=L[(i+d+L.length)%L.length];pick(n.id);$('peak').querySelector(`[data-step="${d}"]`)?.focus({preventScroll:true})}

// ---- cross-section. The ground is lowered with distance (curve of the earth, less refraction), so the sightline is straight.
async function why(p){
  if(!p||p.y==='p'||of(p).k==='off'||of(p).k==='unknown')return;
  if(SCENE.lines&&!p.lines){try{const q=await fetch(`${HERE}data/${S.view}/lines/${p.id}.json`);if(!q.ok)throw 0;p.lines=await q.json()}catch{$('live').textContent='That sightline didn’t load. Try again.';return}if(S.peak!==p.id)return}
  const q=of(p),box=$('why'),btn=$('ask'),near=p.near&&p.k==='hidden',src=near?p.near:p.lines?p.lines[S.town?'s':'g']:p.p,W=Math.max(320,Math.min(1240,box.clientWidth||$('pick').clientWidth)),small=W<640,H=small?300:360,m={l:4,r:4,t:small?84:74,b:34};
  const eye=D.ground+D.eye,low=(d,z)=>z-C*d*d/(2*R),end=src.at(-1)[0],top=eye+p.d*Math.tan(p.a*Math.PI/180),line=d=>eye+(top-eye)*d/p.d;
  const zs=src.map(([d,z])=>low(d,z)).concat(eye,line(end)),lo=Math.min(...zs),hi=Math.max(...zs),pad=(hi-lo)*.12;
  const x=d=>m.l+d/end*(W-m.l-m.r),y=z=>m.t+(hi-z)/(hi-lo+pad)*(H-m.t-m.b),P=(d,z)=>`${x(d).toFixed(1)} ${y(z).toFixed(1)}`;
  const ground=src.map(([d,z])=>P(d,low(d,z))).join('L'),f=q.f,hid=q.k==='hidden';
  const walk=METRIC&&end<3000,unit=near?FT:walk?1:MI,all=end/unit,st=[1,2,5,10,20,50,100,200,...METRIC?[500]:[]].find(s=>all/s<=(small?4:8)),ticks=[];for(let v=st;v<all*.96;v+=st)ticks.push(v);
  let g=`<path d="M${P(0,low(0,src[0][1]))}L${ground}V${H-m.b}H${x(0)}Z" fill="#708A88"/><path d="M${ground}" fill="none" stroke="#16301F" stroke-width="1.2" stroke-linejoin="round"/>`;
  // What stands on the ground, in the darker green of the drawing, with the ground itself in front
  if(p.lines&&S.town)g=g.replace('#708A88','#2B4A3B')+`<path d="M${p.lines.g.map(([d,z])=>P(d,low(d,z))).join('L')}V${H-m.b}H${x(0)}Z" fill="#708A88"/>`;
  const stop=hid?f[0]:end;
  g+=`<path d="M${P(0,eye)}L${P(stop,line(stop))}" stroke="#A94F28" stroke-width="2.5" fill="none"/>`;
  if(hid)g+=`<path d="M${P(stop,line(stop))}L${P(end,line(end))}" stroke="#A94F28" stroke-width="2" stroke-dasharray="3 6" fill="none"/>`;
  g+=`<circle cx="${x(0)+3}" cy="${y(eye)}" r="4.5" fill="#A94F28"/><text x="${x(0)}" y="${y(eye)-14}">${SCENE.you||'You'}</text>`;
  const words=(X0,Y0,big,sub,cls='')=>{const e=X0>W*.6?'end':X0<W*.12?'start':'middle';return`<text class="s ${cls}" x="${X0}" y="${Y0}" text-anchor="${e}">${esc(big)}</text><text class="m" x="${X0}" y="${Y0+18}" text-anchor="${e}">${sub}</text>`};
  if(hid){const X0=x(f[0]),Y0=y(low(f[0],f[1])),n=near?BANK.is:WORDS?WORDS.block(f):f[3]||'First ridge in the way';g+=`<path d="M${X0} ${Y0-3}V${near?Y0-16:small?64:46}" stroke="#16301F"/><circle cx="${X0}" cy="${Y0}" r="4" fill="#16301F"/>`+words(X0,near?Y0-40:small?40:22,n,`${near?Math.round(f[0]/FT)+' feet away':miles(f[0])+', '+tall(f[1])}`)}
  if(near)g+=words(W-2,y(line(end))-46<16?16:y(line(end))-30,`To ${p.n}`,miles(p.d),'clay');
  else{const X0=x(end),Y0=y(line(end)),close=hid&&W-x(f[0])<340;g+=`<circle cx="${X0-3}" cy="${Y0}" r="5" fill="#F5F2E8" stroke="#A94F28" stroke-width="2.5"/>`+(hid&&close?`<path d="M${X0-3} ${Y0+7}V${H-m.b-46}" stroke="#F5F2E8"/><g style="--c:#fff">${words(W-10,H-m.b-28,p.n,tall(height(p))).replace(/<text /g,'<text style="fill:#fff" ')}</g>`:words(W-2,Math.max(16,Y0-40),p.n,tall(height(p)),'clay'))}
  g+=ticks.map(v=>`<path d="M${x(v*unit)} ${H-m.b}v6" stroke="#16301F"/><text class="m" x="${x(v*unit)}" y="${H-m.b+22}" text-anchor="middle">${v}${v===ticks[0]?near?' ft':walk?' m':' mi':''}</text>`).join('')+`<path d="M0 ${H-m.b}H${W}" stroke="#16301F"/>`;
  const times=Math.round(((H-m.t-m.b)/(hi-lo+pad))/((W-m.l-m.r)/end)),short=hid?(Math.tan(f[2]*Math.PI/180)-Math.tan(p.a*Math.PI/180))*p.d/FT:0,rnd=v=>v>200?Math.round(v/50)*50:Math.round(v/10)*10;
  const who=near?'this bank':f?.[3]?`${f[3]}’s ridge`:'this ridge';
  const text=WORDS?WORDS.line(p):hid?near?`${BANK.ground} rises about ${Math.round((f[1]-D.ground)/FT)} feet, and that’s enough. ${p.n} is far taller, but it’s ${miles(p.d)} off, so it only reaches ${p.a.toFixed(1)}° above level. The top of ${BANK.top} reaches ${f[2].toFixed(1)}°.`
    :`${p.n} is ${p.z>f[1]?`about ${rnd((p.z-f[1])/FT).toLocaleString('en-US')} feet higher than`:'lower than'} the ridge in front of it${p.z>f[1]?', but it’s farther away':''}. If you look just over ${who}, your line of sight passes about ${rnd(short).toLocaleString('en-US')} feet above ${p.n}.`
    :p.k==='uncertain'?`The line to ${p.n} only just clears, or only just misses, the ground in between.`:`Nothing between you and ${p.n} reaches the line.`;
  box.innerHTML=`<figure><h3>${hid?`Why you can’t see ${esc(p.n)}`:`The line to ${esc(p.n)}`}</h3><p>${esc(text)}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Side view of the ground between you and ${esc(p.n)}. ${esc(text)}">${g}</svg><figcaption class="caption">${near?`About the first ${Math.round(end/FT/10)*10} feet ${BANK.where}. `:''}Heights are drawn ${times>1?`about ${times} times taller than life`:'at the same scale as distances'}${near?'.':', and distant ground sits lower because the earth curves.'}</figcaption></figure>${SCENE.tiles?closeup(p):''}`;
  box.hidden=false;if(btn){btn.setAttribute('aria-expanded',true);btn.textContent=hid?'Hide the explanation':'Hide the sightline'}
  if(SCENE.lines)write();
}
// A few degrees of the same drawing, enlarged, because a far summit is only a few pixels tall at the scale of the page
function closeup(p){
  const[ux,uy]=SCENE.unit,w=p.y==='h'?4:8,h=w*(narrow()?.62:.34),l=p.b-w/2,t=Math.max(-HIGH,-p.a-h*.42),step=SCENE.tiles,y=HIGH+t;let im='';
  if(SIZES.length){const n=SIZES.length-1,s=SIZES[n];for(let i=Math.floor(l/s.wide);i*s.wide<l+w;i++)im+=`<img alt="" src="${pieceName(n,S.town?'city':'land',i)}" style="left:${(i*s.wide-l)/w*100}%;width:${s.wide/w*100}%;top:${-y/h*100}%;height:${s.tall/h*100}%">`}
  for(let i=Math.floor(l/step);i<=Math.floor((l+w)/step);i++){const a=Math.max(l,i*step),b=Math.min(l+w,(i+1)*step),box=[(a-i*step)*ux,y*uy,(b-a)*ux,h*uy].map(v=>v.toFixed(2)).join(',');
    for(const layer of S.town?['land','city']:['land'])im+=`<img alt="" src="${HERE}data/${S.view}/${layer}-${String(mod(i*step)).padStart(3,'0')}.svg#svgView(viewBox(${box})preserveAspectRatio(none))" style="left:${(a-l)/w*100}%;width:${(b-a)/w*100}%">`}
  const cx=w/2*ux,cy=(-p.a-t)*uy,r=w*2.2,hid=of(p).k==='hidden',lines=hid?[0,1].map(n=>`<g transform="translate(${(360*(Math.floor(l/360)+n)-l)*ux} ${-y*uy})">${D.hidden.lines.map(d=>`<path d="${d}"/>`).join('')}</g>`).join(''):'';
  return`<figure class="close"><h3>Closer</h3><div style="aspect-ratio:${w}/${h}">${im}<svg viewBox="0 0 ${w*ux} ${h*uy}" aria-hidden="true"><g class="ghost">${lines}</g><path class="ring" d="M${cx-r*2} ${cy-r*2.6}L${cx} ${cy-r*.5}L${cx+r*2} ${cy-r*2.6}"/></svg></div><figcaption class="caption">${esc(WORDS.close(p,w))}</figcaption></figure>`;
}

// ---- the list
const framed=p=>clear(p)&&Math.abs((p.b-S.bearing+540)%360-180)<=S.span/2;
// What the drawing shows at the moment, in words
function frame(){if(!WORDS)return;const L=D.peaks.filter(framed).sort((a,b)=>(a.b-S.bearing+540)%360-(b.b-S.bearing+540)%360),t=WORDS.frame(L,D.peaks.filter(clear),mod(S.bearing-S.span/2),mod(S.bearing+S.span/2),S.span,NAMES);$('seen').textContent=t.short;$('sum').textContent=t.long;if($('kind').value==='frame')list()}
let all=false;
function list(){
  const q=plain($('q').value),k=$('kind').value,w=q.split(/\s+/);
  let L=D.peaks.filter(p=>(k==='all'||(k==='frame'?framed(p):(clear(p)&&!walled(p))===(k==='seen')))&&w.every(t=>(plain(p.n)+' '+(also[p.id]||'')+(p.al?' '+plain(p.al+' '+(p.gd||'')):'')).includes(t)));
  const rank=p=>{const i=NAMES.indexOf(p.id);return i<0?1e3:i};L.sort((a,b)=>q?plain(a.n).localeCompare(plain(b.n)):rank(a)-rank(b)||b.z-a.z);
  const n=L.length,cut=all||q?n:Math.min(n,30);
  $('count').textContent=WORDS?WORDS.count(n,q,k):n?`${n} ${n===1?'summit':'summits'}`:'No match. The list has every summit in view, plus hidden ones that are over 13,000 feet or within 28 miles.';
  const w2={walls:'behind the museum’s walls',skyline:'on the skyline',visible:'in view',hidden:'hidden',covered:'behind trees or buildings',off:'trees and buildings are off',uncertain:'uncertain',unknown:'not enough data'};
  $('list').innerHTML=L.slice(0,cut).map(p=>`<li><button type="button" data-id="${p.id}"><b>${esc(p.n)}</b><span>${p.y&&p.y!=='h'?p.y==='l'?'landmark':'district':feet(height(p))+(METRIC?' m':' ft')}</span><small>${miles(p.d)}, ${w2[land(p)&&!clear(p)?'covered':land(p)&&walled(p)?'walls':of(p).k]}${p.c&&D.twins.has(p.n)?`, ${esc(p.c)} County`:''}</small></button></li>`).join('');
  $('more').hidden=cut>=n;$('more').textContent=`Show all ${n}`;mark();
}
const mark=()=>$('list').querySelectorAll('button').forEach(b=>key(b)===S.peak?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));

// ---- viewpoints
async function load(v){
  return cache[v]||=(async()=>{const[d,s]=await Promise.all([fetch(`${HERE}data/${v}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}),SCENE.tiles?'':fetch(`${HERE}data/${v}.svg`).then(r=>{if(!r.ok)throw 0;return r.text()})]);
    const run=s=>{let a=0,h=0;return{up:s.angle.map(q=>(a+=q)/1000),out:s.hm.map(q=>(h+=q)*100)}};if(d.sky.s){d.layers={s:run(d.sky.s),g:run(d.sky.g)};d.hidden={lines:d.hidden,fine:''};d.ground=d.observer.base;d.eye=d.observer.tower}else Object.assign(d,run(d.sky));const c={};d.peaks.forEach(p=>c[p.n]=(c[p.n]||0)+1);d.twins=new Set(Object.keys(c).filter(n=>c[n]>1));d.svg=s;
    // the highest and lowest dashed line at every tenth of a degree, for placing the bank's name
    d.ridge=[];d.foot=[];if(d.note)for(const line of (d.hidden.lines.join('')+d.hidden.fine).split('M').slice(1)){const n=line.match(/-?\d+/g).map(Number);let x=n[0],y=n[1];for(let i=2;i<n.length;i+=2){const u=x+n[i],v=y+n[i+1];for(let q=Math.floor(x/10);q<=Math.ceil(u/10);q++)d.ridge[q]=Math.max(d.ridge[q]??-9,HIGH-Math.min(y,v)/300),d.foot[q]=Math.min(d.foot[q]??9,HIGH-Math.max(y,v)/300);x=u;y=v}}
    return d})().catch(e=>{delete cache[v];throw e});
}
// The print matches the drawing: with the trees and buildings turned off, it's the one of the mountains alone
const prints=()=>{if(SCENE.print===false)return;const bare=D.front&&!S.town;if($('which')&&SCENE.printed)$('which').textContent=SCENE.printed[S.view]+(bare?' Trees and buildings are left off, like the drawing.':'');const id=(SCENE.prints?.[S.view]||S.view)+(bare?'-mountains':'');document.querySelectorAll('[data-print]').forEach(a=>a[a.src?'src':'href']=`${HERE}prints/${id}${a.dataset.print}`);
  // The email says which print it's about. When one goes on sale, its address in SCENE.shop takes the email's place
  const ask=$('buy'),e=SCENE.editions?.[id];if(ask&&e){const shop=SCENE.shop?.[id];ask.textContent=shop?'Buy the print':'Interested in a print?';ask.href=shop||`mailto:multiplemooseinashoe@gmail.com?subject=${encodeURIComponent(`Print: ${SCENE.name}, ${e}`)}&body=${encodeURIComponent(`I’m interested in the 36 × 12 inch print of ${SCENE.name}, ${e}.`)}`}};
async function show(v){
  const me=++turn,open=!$('why').hidden;let d;
  try{d=await load(v)}catch{if(me===turn){$('live').textContent='';$('read').textContent='That view didn’t load. Try again.'}return}
  if(me!==turn)return;
  if(SIZES.length&&!pieces.size){await first();if(me!==turn)return;(window.requestIdleCallback||setTimeout)(ahead)}
  const old=D&&D!==d&&!calm.matches?art.firstElementChild:null;D=d;S.view=v;if(!SCENE.tiles&&!SCENE.tall_art)art.innerHTML=d.svg;else if(!SIZES.length&&!pieces.size)art.replaceChildren();
  if(old){old.classList.add('going');art.append(old);setTimeout(()=>old.remove(),700)}
  document.querySelectorAll('#view [data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));
  if(SCENE.inset){$('park').classList.toggle('back',v===VIEWS[0]);$('park').setAttribute('aria-label',`${SCENE.inset}. You’re at ${d.stand}.`)}
  prints();
  draw();panel();list();write();frame();const p=peak(S.peak);if(p&&open)why(p);
}

document.querySelectorAll('#view [data-view]').forEach(b=>b.onclick=()=>show(b.dataset.view));
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.go){pick(key({dataset:{id:b.dataset.go}}),{why:1,centre:WRAP});if(b.closest('.bar'))stage.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})}
  else if(b.dataset.face){const to=+(narrow()&&b.dataset.phone||b.dataset.face);
    if(S.peak){S.peak=null;draw();panel();mark();write()}          // a new direction lets go of the chosen place
    quiet=0;facing={to,till:performance.now()+1500};go(to);if(b.closest('#peak'))stage.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})}
  else if('try'in b.dataset){const{peak:id,view}=SCENE.also_try;S.peak=id;S.bearing=peak(id).b+(narrow()?S.span*.15:0);keep();show(view).then(()=>{why(peak(S.peak));stage.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'})})}
  else if(b.dataset.find){const[l,r]=b.dataset.find.split(',').map(Number);S.peak=null;S.tall=false;S.span=r-l;S.bearing=(l+r)/2;keep();draw();panel();mark();write();frame();stage.scrollIntoView({block:'center',behavior:calm.matches?'auto':'smooth'});stage.focus({preventScroll:true});$('live').textContent=`Showing ${b.dataset.says}.`}
  else if('all'in b.dataset){S.span=WIDE;S.bearing=(FROM+TO)/2;keep();draw();write();frame();$('live').textContent='Showing the whole view.'}
  else if(b.dataset.step)step(+b.dataset.step);
  else if(b.id==='ask'){if($('why').hidden)why(peak(S.peak));else{$('why').hidden=true;b.setAttribute('aria-expanded',false);b.textContent=of(peak(S.peak)).k==='hidden'?'Why can’t I see it?':'Show the sightline';write()}}
  else if(b.closest('#list')){pick(key(b));$('pick').scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'});const r=range.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||r.top<-r.height/2)stage.scrollIntoView({block:'start',behavior:calm.matches?'auto':'smooth'})}
  else if(b.dataset.span){const i=SPANS.reduce((m,s,i)=>Math.abs(s-S.span)<Math.abs(SPANS[m]-S.span)?i:m,0);S.span=SPANS[Math.max(0,Math.min(SPANS.length-1,i+(b.dataset.span==='in'?1:-1)))];const p=held();if(facing&&performance.now()<facing.till)S.bearing=facing.to;else if(p&&b.dataset.span==='in')S.bearing=p.b;facing=null;keep();draw();write();frame()}
});
const keep=()=>S.bearing=WRAP?mod(S.bearing):Math.max(FROM+S.span/2,Math.min(TO-S.span/2,S.bearing));
$('whole').onclick=()=>{if(S.span===WIDE){S.span=back?.span??start.span();S.bearing=back?.bearing??start.bearing()}else{back={span:S.span,bearing:S.bearing};S.span=WIDE}keep();draw();write();frame()};
// a link to a bigger picture opens it here, to scroll sideways; without a script it's a plain link
document.querySelectorAll('a.enlarge').forEach(a=>a.onclick=e=>{if(!window.HTMLDialogElement||e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();
  const d=document.createElement('dialog'),im=new Image(),s=a.querySelector('img');d.className='large';d.setAttribute('aria-label','The modern skyline, enlarged');
  d.innerHTML='<header><span>Scroll sideways to see all of it</span><button type="button" class="link">Close</button></header><div class="scroll" tabindex="0" role="region" aria-label="Enlarged drawing. Scroll sideways."></div>';
  const box=d.querySelector('.scroll'),middle=()=>{box.scrollLeft=(box.scrollWidth-box.clientWidth)/2};im.alt=s.alt;im.width=s.naturalWidth;im.height=s.naturalHeight;im.onload=middle;im.src=a.href;box.append(im);
  d.querySelector('button').onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>{d.remove();a.focus({preventScroll:true})};document.body.append(d);d.showModal();box.focus();middle()});
$('labels').onchange=()=>{S.names=!S.names;draw();write()};
$('ghost').onchange=()=>{S.ghost=!ghosts();draw();write()};
if($('town'))$('town').onchange=()=>{art.classList.add('fade');setTimeout(()=>art.classList.remove('fade'),1500);S.town=!S.town;const p=peak(S.peak),open=SCENE.lines&&!$('why').hidden;draw();prints();panel();list();write();frame();if(p&&open)why(p);if(p&&WORDS)$('live').textContent=`${p.n}. ${$('say').querySelector('p').textContent}`};
if($('asprint'))$('asprint').onclick=()=>{if(!S.town)$('town').click();if(!S.tall)$('true').click();$('true').focus({preventScroll:true})};
$('true').onchange=()=>{const turn=()=>{S.tall=!$('true').checked;draw();write()};if(SIZES.length)first(!$('true').checked).then(turn);else turn()};if($('stretch'))$('stretch').onchange=$('true').onchange;
$('reset').onclick=()=>{S={view:start.view,bearing:start.bearing(),span:start.span(),peak:null,tall:SCENE.relief,names:true,ghost:null,town:true};$('q').value='';$('kind').value='all';all=false;$('why').hidden=true;show(S.view)};
$('copy').onclick=async()=>{clearTimeout(later);write();await new Promise(r=>setTimeout(r,170));let ok=true;try{await navigator.clipboard.writeText(location.href)}catch{ok=false}$('copy').textContent=ok?'Link copied':'Copy it from the address bar';setTimeout(()=>$('copy').textContent='Copy link',2500)};
$('q').addEventListener('input',list);$('kind').addEventListener('change',list);$('more').onclick=()=>{all=true;list()};
new ResizeObserver(()=>{if(D&&stage.clientWidth!==S.w){S.w=stage.clientWidth;const o=!$('why').hidden;draw();if(o)why(peak(S.peak))}}).observe(stage);

document.fonts?.addEventListener?.('loadingdone',()=>{if(D)draw()});   // name widths change when the typeface arrives
const asked=location.search;S=read();keep();document.querySelectorAll('.js').forEach(e=>e.removeAttribute('hidden'));
show(S.view).then(()=>{const p=peak(S.peak);if(p&&(of(p).k==='hidden'&&!WRAP||S.open))why(p);if(p&&WRAP&&!/[?&]bearing=/.test(asked)){S.bearing=mod(p.b+(narrow()?S.span*.2:0));draw();write();frame()}});
}
