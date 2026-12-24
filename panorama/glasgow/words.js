// What the Glasgow page says about the chosen place. The answers themselves come from data/glasgow-tower.json:
// g is the ground alone, s has the mapped trees and buildings on it. f is what hides a place, and w the thing that comes closest to it.
window.WORDS=({esc,miles,of,land,town})=>{
  const cap=s=>s[0].toUpperCase()+s.slice(1),metres=v=>v>=100?Math.round(v/10)*10:v>=10?Math.round(v/5)*5:Math.max(1,Math.round(v));
  const block=f=>f[4]==='b'?'Buildings':f[4]==='t'?'Trees':f[3]?cap(f[3]):'A nearer ridge';
  const what=f=>f[4]==='b'?'a building':f[4]==='t'?'trees':f[3]||'a nearer ridge',they=f=>f[4]==='t'||/s$/.test(f[3]||'')&&/^the /.test(f[3]);
  const wide=(a,b)=>`${Math.round(a)}° to ${Math.round(b)}°`,plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
  const kinds=L=>[['h','hill'],['l','landmark'],['p','district']].map(([k,w])=>[L.filter(p=>p.y===k).length,w]).filter(([n])=>n).map(([n,w])=>plural(n,w)).join(', ')||'nothing named';
  function tell(p){
    const q=of(p),on=town(),n=esc(p.n);
    if(q.k==='off')return`Trees and buildings are turned off, so ${n} isn’t drawn. Turn them back on to see it.`;
    if(p.y==='p')return land(p)?`Some of its roofs and trees are in view, though nearer ones cover the rest.`:'Hidden. Too little of it clears the roofs in front to pick out.';
    if(q.k==='unknown')return'Some of the terrain in between is missing from the model, so I can’t say.';
    if(q.k==='uncertain')return p.vague?'The published spot for this one isn’t on a clear high point, so I haven’t called it either way.'
      :`Too close to call. ${q.f?`${block(q.f)} ${miles(q.f[0])} away ${they(q.f)?'seem':'seems'} to cover it, but only just.`:'The line to it only just clears.'} A small change in the air, or in the exact spot of the top, flips the answer.`;
    if(q.k==='hidden'){
      const f=q.f,by=`${block(f)}, ${miles(f[0])} away, ${they(f)?'are':'is'} in the way.`;
      if(!on)return`No. ${by}`;
      return land({g:p.g,s:p.g,y:p.y})?`No. ${by} The land alone would let you see it, so try turning off the trees and buildings.`:p.g.k==='hidden'?`No. ${by} ${f[4]==='g'?'That’s the land itself, not the city.':'Even without them, the land would hide it.'}`:`No. ${by}`;
    }
    const w=q.w,near=w&&w[0]<p.d*.97&&q.up&&q.up<p.z*.7&&p.y==='h',part=q.up<10?'Only the last few metres':`About the top ${metres(q.up)} metres`;
    let t=near?`Yes. ${part} ${q.up<10?'clear':'clear'} ${what(w)}, ${miles(w[0])} away.`:q.k==='skyline'?'Yes. Its top is on the skyline.':p.y==='l'?'Yes. You can see it from here.':'Yes, with higher ground behind it.';
    if(p.y==='h')t+=on?' No mapped tree or building is in the way.':p.s.k==='hidden'?` With the city turned on, ${what(p.s.f)} ${miles(p.s.f[0])} away ${they(p.s.f)||p.s.f[4]==='t'?'hide':'hides'} it.`:'';
    return t;
  }
  // The sentence over the side view
  function line(p){
    const q=of(p),n=p.n,T=a=>Math.tan(a*Math.PI/180);
    if(q.k==='uncertain')return`The line to ${n} only just clears, or only just misses, what’s in between.`;
    if(q.k==='hidden'){const f=q.f,short=metres((T(f[2])-T(p.a))*p.d);return`Look just over ${what(f)}, ${miles(f[0])} away, and by the time your line of sight gets to ${n} it’s about ${short} metres above the top.`}
    const w=q.w;if(!w||w[0]>p.d*.97)return`Nothing between the tower and ${n} reaches the line.`;
    const gap=(T(p.a)-T(w[2]))*w[0];return`The line passes about ${metres(gap)} metres above ${what(w)}, ${miles(w[0])} away. Nothing else comes closer to blocking it.`;
  }
  return{tell,line,block,
    none:id=>id?'<h2>Not in this view</h2><p>That name isn’t in my list for the tower.</p>':'<h2>Can you see Ben Lomond?</h2><p>It’s 26 miles away, with the Kilpatrick Hills in between.</p><p><button type="button" class="solid" data-go="ben-lomond">Find Ben Lomond</button></p>',
    close:(p,w)=>`${p.n}, at true proportions. This piece of the drawing is ${w}° wide.${of(p).k==='hidden'?' The dashed lines are ranges behind the nearer ground.':''}`,
    count:(n,q,k)=>n?`${n} ${n===1?'name':'names'}`:k==='frame'&&!q?'Nothing named in this frame.':'No match. The list has every named hill in view, the hidden ones over 700 metres or within 12 miles, and the city’s landmarks and districts.',
    frame:(L,all,a,b,span,names)=>{const pick=L.filter(p=>names.includes(p.id)).slice(0,16).map(p=>p.n);
      return{short:`Visible from here: ${kinds(all)}. In this frame: ${kinds(L)}.`,long:`The drawing ${span===360?'shows the full circle':`runs from ${wide(a,b)}`}. In view: ${kinds(L)}.${pick.length?` From left to right, they include ${pick.join(', ')}.`:''}`}}
  };
};
