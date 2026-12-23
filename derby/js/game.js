// The derby itself: rounds, input, scorekeeping and the page around the park
import * as THREE from '../lib/three.module.min.js';
import {players} from './roster.js';
import {clamp,lerp,ease,D,STEP,swingAt,flight} from './play.js';
import {createScene,PLATE} from './scene.js';
import {ground,inPitch,outline} from './park.js';
import {sound} from './sound.js';
import park from './park-data.js';
const $=id=>document.getElementById(id),calm=matchMedia('(prefers-reduced-motion: reduce)'),test=location.hash==='#test';
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const OUTS=10,WIND=1.3,PACE=1.5; // outs in a round, seconds from first move to release, how much faster than life the ball flies
const stage=$('stage'),cv=$('cv');
let S,me=players.find(p=>p.name===store.get('derby-batter',''))||players[0],side='R';
const g={mode:'idle',hr:0,outs:0,far:0,hits:[],t:0,pitch:null,tap:null,hit:null,joy:0,wait:0,cut:false,from:0};
const aim={x:0,z:2.6,keys:false,touch:matchMedia('(pointer: coarse)').matches},held=new Set;
const pose={frame:20,back:0,batT:0,pitch:23};
let clock=0,last=0,raf=0,seen=true,release=null;
sound.muted=store.get('derby-mute',false);

// ---------- A round
function newPitch(first){
  const T=Math.max(.7,1.18-g.hr*.018)+(Math.random()-.5)*.12;
  g.pitch={x:(Math.random()-.5)*1.5,z:1.9+Math.random()*1.5,T,arc:.9+Math.random()*.9};
  Object.assign(g,{mode:'pitch',t:first?-1.5:-.25,tap:null,hit:null,done:false,cut:false});pose.old=pose.pitch;if(aim.keys){aim.x=0;aim.z=2.65}
  $('shout').hidden=true;S.placeTrail(null);
}
const END=()=>WIND+g.pitch.T;
function ballAt(u){const q=g.pitch,a=release;return new THREE.Vector3(lerp(a.x,q.x,u),lerp(a.y,q.z,u)+q.arc*4*u*(1-u)*(u<1?1:.3),lerp(a.z,PLATE,u))}
function hitIt(now){
  if(g.mode!=='pitch'||g.tap||g.t<WIND-.15)return;
  const t=g.t+clamp((now-last)/1000,0,.05),dt=t-END(),soft=aim.touch?.7:aim.keys?.5:1;if(dt<-.55)return;
  const ex=(aim.x-g.pitch.x)*soft,ez=(aim.z-g.pitch.z)*soft;
  g.tap={t,dt,ex,ez};g.hit=swingAt(me,side,dt,ex,ez,Math.random,g.pitch.x,g.pitch.z);g.launch=Math.max(END(),t+.075);g.from=pose.frame;
}
function call(big,small,hr){const s=$('shout');s.className=hr?'hr':'';s.children[0].textContent=big;s.children[1].textContent=small;s.hidden=false;$('say').textContent=`${big}. ${small}. ${g.hr} home runs, ${g.outs} outs.`;S.board({name:me.name,...g,note:hr?`${big} ${small.split(',')[0]}`:big})}
function missNote(){const {dt,ex,ez}=g.tap;return Math.abs(dt)>.11?(dt<0?'Too early':'Too late'):Math.abs(ez)>Math.abs(ex)?(ez>0?'Swung over it':'Swung under it'):'Missed the spot'}
function hitNote(h){const {dt}=g.tap;return h.la>43?'Too far under it':h.la<14?'Aim a little lower on the ball':dt<-.07?'A bit early':dt>.07?'A bit late':'Not quite enough'}
function settle(){
  if(g.done)return;g.done=true;const h=g.hit,hr=h?.kind==='hr';
  if(hr){g.hr++;g.joy=1.25;g.far=Math.max(g.far,h.dist);
    call(h.brick?'Off the warehouse!':h.street?'Onto Eutaw Street!':h.dist>=450?'Way gone!':'Gone!',`${h.dist} feet, ${h.ev} mph`,true);sound.roar(1);
    if(!calm.matches){S.fireworks();for(let i=0;i<4;i++)sound.burst(.16,.5,false,.5+i*.3)}
  }else{g.outs++;
    if(!h)call('Swing and a miss',missNote());
    else call(h.kind==='foul'?'Foul ball':h.kind==='wall'?'Off the wall!':h.la>43?'Popped up':h.la<8?'On the ground':'In the park',h.kind==='foul'?(g.tap.dt<0?'Too early':'Too late'):h.kind==='wall'?`${h.dist} feet. So close.`:`${h.dist} feet. ${hitNote(h)}.`);
    if(h?.kind==='wall')g.joy=.5;sound.roar(h?.kind==='wall'?.5:.15);
  }
  if(h)g.hits.push(h);score();drawMap();g.wait=hr?2.5:h?1.35:1.1;
}
function finish(){
  g.mode='over';g.t=0;stage.classList.remove('on');S.placeBall(null);S.placeTrail(null);
  const b=store.get('derby-best',{}),o=b[me.name],better=g.hr>0&&(!o||g.hr>o.hr||(g.hr===o.hr&&g.far>o.far));
  if(better){b[me.name]={hr:g.hr,far:g.far};store.set('derby-best',b)}
  best();call(`${g.hr} home run${g.hr===1?'':'s'}`,g.hr?`Longest ${g.far} feet.${better?' A new best.':''}`:'Try that again.',g.hr>0);card();
}
function begin(){Object.assign(g,{hr:0,outs:0,far:0,hits:[],joy:0,hit:null,pitch:null});sound.start();stage.classList.add('on');newPitch(true);score();drawMap();card();scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});cv.focus({preventScroll:true})}

// ---------- One step of the clock
const three=(p)=>new THREE.Vector3(p[0],p[2],-p[1]);
function along(path,i){i=clamp(i,0,path.length-1.001);const j=Math.floor(i),f=i-j;return three(path[j].map((v,n)=>lerp(v,path[j+1][n],f)))}
const floorAt=p=>inPitch(p.x,-p.z)?0:ground(p.x,-p.z);
function step(dt){
  clock+=dt;g.t+=dt;g.joy=Math.max(0,g.joy-dt*.42);
  const v=2.4*dt;if(held.has('ArrowLeft'))aim.x-=v;if(held.has('ArrowRight'))aim.x+=v;if(held.has('ArrowUp'))aim.z+=v;if(held.has('ArrowDown'))aim.z-=v;
  if(g.mode==='pitch'){
    if(g.hit&&g.t>=g.launch){g.over=g.t-g.launch;g.mode='fly';g.t=g.over;sound.crack(g.hit.ev);if(g.hit.kind==='hr')g.joy=.45}
    else if(g.tap&&!g.hit&&g.t>g.launch+.35){g.mode='rest';g.t=0;settle()}
    else if(!g.tap&&g.t>END()+.75)newPitch();
  }else if(g.mode==='fly'){if(g.t*PACE/STEP>=g.hit.land){g.mode='rest';g.land=g.t;g.t=0;settle()}}
  else if(g.mode==='rest'&&g.t>g.wait){if(g.outs>=OUTS)finish();else newPitch()}
  animate(dt);camera(dt);
}
function animate(dt){
  const m=S.swing.m,pm=S.pitch.m,idle=25+22*Math.sin(clock*.55),breath=Math.sin(clock*2)*.006;
  // pitcher
  if(g.mode==='pitch'){const f=pm.release+(g.t-WIND)*60,start=pm.release-WIND*60;pose.pitch=clamp(f,start,pm.end);
    if(g.t<0&&pose.old>start+5)S.posePitcher(pose.old,start,ease(clamp(1+g.t*4)));else{const h=S.posePitcher(pose.pitch);if(g.t<WIND){release=null;pose.hand=h}else release??=S.posePitcher(pm.release),S.posePitcher(pose.pitch)}
  }else if(g.mode==='idle'||g.mode==='over'){pose.pitch=30;S.posePitcher(30)}
  else{pose.pitch=Math.min(pm.end,pose.pitch+dt*60);S.posePitcher(pose.pitch)}
  // batter: sway, load as the pitch comes, then either take it or swing through the ball
  let meet=null;
  if(g.mode==='pitch'){
    const left=END()-g.t;
    if(g.tap){const c=g.launch;if(g.t<c)pose.frame=lerp(g.from,m.contact,clamp((g.t-g.tap.t)/(c-g.tap.t))**1.15);else pose.frame=Math.min(S.swing.f-2,m.contact+(g.t-c)*60);if(g.hit)meet=new THREE.Vector3(g.pitch.x,g.pitch.z,PLATE);pose.back=0}
    else if(left>-.12){const k=ease(clamp((.62-left)/.5));pose.frame=lerp(idle,m.load,k);pose.back=0}
    else pose.back=clamp(pose.back+dt*2.2);
    S.poseBatter(pose.frame,meet,breath,ease(pose.back));
  }else if(g.mode==='fly'||g.mode==='rest'){pose.frame=Math.min(S.swing.f-2,pose.frame+dt*60);S.poseBatter(pose.frame,g.hit&&new THREE.Vector3(g.pitch.x,g.pitch.z,PLATE))}
  else{pose.frame=idle;S.poseBatter(idle,null,breath)}
  // ball
  if(g.mode==='pitch'){
    if(g.t<WIND){S.placeBall(g.t<0&&pose.old>60?null:pose.hand,null)}
    else{const u=(g.t-WIND)/g.pitch.T,p=ballAt(g.hit?Math.min(1,u):u);S.placeBall(p.z>9?null:p,0)}
  }else if((g.mode==='fly'||g.mode==='rest')&&g.hit){
    const t=(g.mode==='fly'?g.t:g.land+g.t)*PACE/STEP,i=Math.min(t,g.hit.path.length-1.001),p=along(g.hit.path,i);S.placeBall(p,floorAt(p));S.placeTrail(g.hit.path,Math.min(i,g.hit.land+6))
  }else S.placeBall(null);
  S.cheer(clamp(g.joy));
}
function camera(dt){
  const still=calm.matches;S.makeRoom(playing()?0:1,still||!playing()?1:1-Math.exp(-dt*5));
  if(g.mode==='idle'||g.mode==='over'){
    const c=still?1:clock%36;let s='hero';if(g.mode==='over'?g.t%36<14:c>14)s='air';if((g.mode==='over'?(g.t%36):c)>26)s='back';
    if(pose.show>0){pose.show-=dt;s='hero'}
    S.aimCam(S.shots[s](still?0:clock),1);
  }else if(g.mode==='pitch'){
    const to=S.shots.hit();S.aimCam(to,still||g.t>.1||g.hits.length+g.outs>0?1:1-Math.exp(-dt*(2.2+Math.max(0,g.t+1.5)*5)));
  }else if(g.hit){
    if(still)return S.aimCam(S.shots.flat(),1);
    const h=g.hit,t=(g.mode==='fly'?g.t:g.land+g.t),p=along(h.path,t*PACE/STEP);
    if(h.kind==='hr'&&t*PACE/STEP>h.land*.56){
      // cut to a seat out where it lands, with the whole park behind the ball
      if(!g.cut){g.cut=S.catchCam(h);g.cut.look=p.clone().lerp(new THREE.Vector3(0,45,0),.55)}
      const w=new THREE.Vector3(0,40,0);g.cut.look.lerp(g.mode==='fly'?p.clone().lerp(w,.5):w,1-Math.exp(-dt*3));S.aimCam({p:g.cut.p,l:g.cut.look,f:g.cut.f},1);
    }else S.aimCam(S.chase(p),1-Math.exp(-dt*(t<.35?3:5.5)));
  }
}

// ---------- The ring that closes on the pitch, drawn over the park
const ring=$('ring'),[spotC,closing,cross]=ring.children;
function marks(){
  const on=g.mode==='pitch'&&g.t>WIND*.6&&!g.done;ring.style.display=on?'':'none';if(!on)return;
  const s=S.screen(new THREE.Vector3(g.pitch.x,g.pitch.z,PLATE)),left=(END()-g.t)/g.pitch.T,show=!g.tap&&left>-.2,r=Math.max(20,.42*s.s);
  for(const c of[spotC,closing]){c.style.display=show?'':'none';c.setAttribute('cx',s.x);c.setAttribute('cy',s.y)}
  spotC.setAttribute('r',r);spotC.classList.toggle('now',Math.abs(left)<.09);closing.setAttribute('r',r*(1+Math.max(0,left)*2.6));
  const c=!aim.touch||g.tap;cross.style.display=c?'':'none';if(c){const q=S.screen(new THREE.Vector3(aim.x,aim.z,PLATE));cross.setAttribute('transform',`translate(${q.x} ${q.y})`)}
}
function draw(dt=0){marks();S.draw(clock,dt)}
function loop(now){raf=requestAnimationFrame(loop);const ms=now-last;last=now;if(!seen)return;const dt=clamp(ms/1000,0,.05);step(dt);draw(dt);S.pace(ms)}

// ---------- The page
function score(){$('hr').textContent=g.hr;$('far').textContent=`${g.far} ft`;$('outs').innerHTML=Array.from({length:OUTS},(_,i)=>`<i class="${i<g.outs?'x':''}"></i>`).join('');$('outs').setAttribute('aria-label',`${g.outs} of ${OUTS} outs`)}
const playing=()=>!['idle','over'].includes(g.mode);
function card(){
  const busy=playing();$('card').hidden=busy;$('stop').hidden=!busy;
  $('name').textContent=me.name;$('line').textContent=`${me.pos==='P'?'Pitcher':me.pos}, bats ${{L:'left',R:'right',S:'both ways'}[me.bats]}. ${me.line}.`;
  $('side').hidden=me.bats!=='S';document.querySelectorAll('#side button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===side));
  $('bars').innerHTML=[['Power',me.power],['Contact',me.contact]].map(([n,v])=>`<b>${n}</b><span><i style="width:${v}%"></i></span><b>${v}</b>`).join('');
  $('start').textContent=g.mode==='over'?'Play again':'Start the derby';
}
function choose(p,s){me=p;side=s||(p.bats==='S'?'L':p.bats);store.set('derby-batter',p.name);if(g.mode==='over'){Object.assign(g,{mode:'idle',hr:0,outs:0,far:0,hit:null,t:0});$('shout').hidden=true;score()}S.dress(me,side);pose.show=9;S.board({name:me.name,...g,note:me.line.length<34?me.line:'Camden Yards'});card()}
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f’']/g,'').toLowerCase();
function list(){const q=plain($('find').value.trim()),el=$('list');el.textContent='';let n=0;
  [['Hitters, by 2026 home runs',p=>p.pos!=='P'],['Pitchers, by 2026 innings',p=>p.pos==='P']].forEach(([h,f])=>{const r=players.filter(p=>f(p)&&(!q||plain(p.name).includes(q)||p.pos.toLowerCase()===q));if(!r.length)return;n+=r.length;
    const t=document.createElement('h3'),d=document.createElement('div');t.textContent=h;
    r.forEach(p=>{const b=document.createElement('button');b.type='button';b.innerHTML=`<span>${p.name}</span><small>${p.pos}. ${p.line}</small><em>${p.power}<small>power</small></em>`;b.setAttribute('aria-current',p===me);b.setAttribute('aria-label',`${p.name}, ${p.pos}, ${p.line}, power ${p.power}`);b.onclick=()=>{choose(p);$('dlg').close();$('start').focus({preventScroll:true})};d.append(b)});el.append(t,d)});
  if(!n){const p=document.createElement('p');p.style.paddingTop='20px';p.textContent='No player by that name. Try a last name, or a position such as SS.';el.append(p)}}
// The spray chart, from the real outlines: field, warehouse and Eutaw Street
function drawMap(){
  const P=p=>p.map(([x,y])=>`${x.toFixed(0)} ${(-y).toFixed(0)}`).join('L'),at=(a,d)=>[d*Math.sin((a-45)*D),d*Math.cos((a-45)*D)],sq=(a,b)=>P([[0,a*1.414],[(b-a)*.707,(a+b)*.707],[0,b*1.414],[-(b-a)*.707,(a+b)*.707]]);
  const lab=[[4,333],[17.5,363],[28,376],[38.6,410],[66,373],[86,318]].map(([a,n])=>{const [x,y]=at(a,n-34);return`<text x="${x}" y="${-y+6}">${n}</text>`}).join('');
  $('map').innerHTML=`<path class="seats" d="M${P(park.bowl)}Z"/><path class="brick" d="M${P(park.ware)}Z"/><text class="tag" transform="translate(${(park.ware[0][0]*.45+park.ware[1][0]*.55+14).toFixed(0)} ${(-(park.ware[0][1]*.45+park.ware[1][1]*.55)-14).toFixed(0)}) rotate(55.5)">Warehouse</text><path class="track" d="M${P(outline)}Z"/><clipPath id="in"><path d="M${P(outline)}Z"/></clipPath><path class="grass" clip-path="url(#in)" d="M${P(outline)}Z"/><g clip-path="url(#in)"><path class="track" d="M0 9L-116 -107A95 95 0 0 1 116 -107Z"/></g><path class="grass2" d="M${sq(4,86)}Z"/><circle class="track" cy="-59" r="9"/><circle class="track" r="13"/><path class="chalk" d="M${P([at(0,333),[0,0],at(90,318)])}"/><g>${lab}</g>`+
  g.hits.map(h=>{const [x,y]=at(h.a,h.dist).map(v=>v.toFixed(0)),k=h.kind==='hr';return k?`<path class="ray" d="M0 0L${x} ${-y}"/><circle class="gone" cx="${x}" cy="${-y}" r="8"/>`:`<circle class="kept" cx="${x}" cy="${-y}" r="5"/>`}).join('');
  const n=g.hits.filter(h=>h.kind==='hr').length;$('mapnote').textContent=g.hits.length?`Orange dots are home runs (${n}). White dots stayed in the park or went foul.`:'Every ball you hit shows up here, drawn to scale.';
}
function best(){const b=store.get('derby-best',{}),r=players.filter(p=>b[p.name]).map(p=>[p.name,+b[p.name].hr||0,+b[p.name].far||0]).sort((a,c)=>c[1]-a[1]||c[2]-a[2]).slice(0,10);$('best').innerHTML=r.length?r.map(([n,h,f])=>`<li><b>${n}</b><span>${f} ft</span><strong>${h} HR</strong></li>`).join(''):'<li><b>No rounds yet. Go hit one.</b></li>';S.wall(r)}
function muteLabel(){$('mute').textContent=sound.muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',sound.muted)}

// ---------- Input
function point(e){const r=cv.getBoundingClientRect();[aim.x,aim.z]=S.aimAt(e.clientX-r.left,e.clientY-r.top);aim.keys=false;aim.touch=e.pointerType==='touch'}
cv.addEventListener('pointermove',e=>{if(g.mode==='pitch'&&!g.tap&&e.pointerType!=='touch')point(e)});
cv.addEventListener('pointerdown',e=>{if(e.button||!S)return;if(g.mode==='pitch'&&!g.tap){point(e);hitIt(performance.now())}});
cv.addEventListener('keydown',e=>{
  if(e.key.startsWith('Arrow')&&g.mode==='pitch'){e.preventDefault();held.add(e.key);aim.keys=true;aim.touch=false}
  if(e.key===' '||e.key==='Enter'){e.preventDefault();if(e.repeat)return;if(g.mode==='pitch'){if(!aim.keys){aim.keys=true;aim.touch=false;aim.x=0;aim.z=2.65}hitIt(performance.now())}else if(S&&g.mode==='idle')begin()}
});
addEventListener('keyup',e=>held.delete(e.key));addEventListener('blur',()=>held.clear());
$('start').onclick=begin;$('stop').onclick=()=>{finish();$('start').focus({preventScroll:true})};
$('pick').onclick=()=>{$('find').value='';list();$('dlg').showModal();$('list').scrollTop=0};
$('shut').onclick=()=>$('dlg').close();$('dlg').onclick=e=>{if(e.target===$('dlg'))$('dlg').close()};
$('find').oninput=list;
$('mute').onclick=()=>{sound.muted=!sound.muted;store.set('derby-mute',sound.muted);sound.muted?sound.stop():g.mode!=='idle'&&sound.start();muteLabel()};
document.querySelectorAll('#side button').forEach(b=>b.onclick=()=>choose(me,b.dataset.s));
document.addEventListener('visibilitychange',()=>sound.pause(document.hidden));

// ---------- Open the gates
async function open(){
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30))); // let the loading picture paint first
  const phone=matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<900;
  try{S=createScene(cv,{phone,calm:()=>calm.matches})}catch(e){console.error(e);$('wait').textContent='This game needs 3D graphics (WebGL), and this browser has them turned off. Try another browser.';return}
  const fit=()=>{const r=stage.getBoundingClientRect();if(r.width&&r.height){S.size(r.width,r.height);ring.setAttribute('viewBox',`0 0 ${r.width} ${r.height}`);if(raf)draw()}};
  await Promise.race([Promise.all(['400 40px Graduate','800 40px Overpass'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1500))]).catch(()=>{});
  fit();choose(me);score();drawMap();best();muteLabel();animate(0);camera(0);S.bake();draw();
  new ResizeObserver(fit).observe(stage);new IntersectionObserver(e=>{seen=e[0].isIntersecting}).observe(stage);
  cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>S.bake());
  stage.classList.add('ready');$('card').inert=false;
  raf=requestAnimationFrame(t=>{last=t;loop(t)});
  // For tests: step the game without waiting for the clock
  if(test)globalThis.derby={players,swingAt,flight,g,S,aim,pose,step,draw,hitIt,begin,choose,finish,END,stop(){cancelAnimationFrame(raf)},side:()=>side,T:THREE};
}
open();
