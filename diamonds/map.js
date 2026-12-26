// Baseball in Denver. Everything is in feet: the sheet has north up, and field drawings have center field up with home plate at 0, 0.

// Add the id of each field Randy has played on (ids are in fields.js). They get a ring on the map and a line on the card.
const PLAYED = [];

{
const $ = id => document.getElementById(id);
const INK = '#16301f', CLAY = '#a94f28', DIRT = '#c98a5e', GRASS = '#7fae78', PAPER = '#f5f2e8';
const RAYS = [-45, -22.5, 0, 22.5, 45], SPOTS = ['Left', 'Left-center', 'Center', 'Right-center', 'Right'];
const COORS = 149, COORS_PUBLISHED = [347, 390, 415, 375, 350];

const rad = a => a * Math.PI / 180;
const by5 = n => 5 * Math.round(n / 5);
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt() + ';');
const compass = b => ['north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast', 'south-southeast', 'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest'][Math.round(b / 22.5) % 16];
const byId = new Map(FIELDS.map(f => [f.id, f]));
// The big-league park to compare with (parks.js). Coors Field is one of the Denver fields, so it borrows that outline.
{ const f = byId.get(COORS); Object.assign(PARKS.find(p => p.n === 'Coors Field'), { w: f.f, d: COORS_PUBLISHED, id: COORS }); }
const CAMDEN = PARKS.find(p => p.n === 'Camden Yards');
const full = FIELDS.filter(f => f.full).sort((a, b) => b.e - a.e);
const small = FIELDS.filter(f => !f.full);
// Tell apart the smaller diamonds that share a name, numbered in the order of the list below the map
const which = new Map();
{
  const n = {}, big = new Set(full.map(f => f.n)); for (const f of small) (n[f.n] = n[f.n] || []).push(f);
  for (const l of Object.values(n)) l.forEach((f, i) => { if (l.length > 1 || big.has(f.n)) which.set(f, (big.has(f.n) ? 'smaller field' : 'field') + (l.length > 1 ? ' ' + (i + 1) : '')); });
}
const title = f => f.s && f.id !== COORS ? f.n + ', ' + f.s.toLowerCase() : which.has(f) ? f.n + ', ' + which.get(f) : f.n;
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const distances = f => f.d && (f.id === COORS ? COORS_PUBLISHED : f.d.map(by5));
// What a field is compared with: a big-league park or another Denver diamond
const rivals = new Map(PARKS.map(p => [slug(p.n), p]));
for (const f of FIELDS) if (f.id !== COORS) rivals.set(f.u, { id: f.id, n: title(f), w: f.f, d: distances(f), e: f.e, b: f.b, a: f.a, k: f.k, local: true });
let park = CAMDEN;
const comparing = f => $('compare').checked && park.id !== f.id;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Coordinates are stored as steps from the point before, in units of s feet
function decode(a, s) {
  const p = []; let x = 0, y = 0;
  for (let i = 0; i < a.length; i += 2) p.push([(x += a[i]) * s, (y += a[i + 1]) * s]);
  return p;
}
function trace(path, pts, close) {
  pts.forEach(([x, y], i) => i ? path.lineTo(x, -y) : path.moveTo(x, -y));
  if (close) path.closePath();
}
function pathOf(list, s, close) { const p = new Path2D(); for (const a of list) trace(p, decode(a, s), close); return p; }

/* The base map */
const city = pathOf(BASE.city.flat(), 10, true);
const parks = pathOf(BASE.parks, 10, true), water = pathOf(BASE.water, 5, true);
const streams = pathOf(BASE.streams.flatMap(s => s[1]), 5);
const roads = Object.fromEntries(Object.entries(BASE.roads).map(([k, v]) => [k, pathOf(v, 5)]));
const contour = new Path2D(), index = new Path2D();
for (const [z, lines] of BASE.contours) for (const l of lines) trace(z % 100 ? contour : index, decode(l, 10));

/* Streets and buildings around the fields, loaded on the first close look */
let near = null, asked = false;
const TILE = 3000;
window.nearReady = () => {
  near = { tiles: new Map(), streets: [new Path2D(), new Path2D()], names: [] };
  for (const b of NEAR.b) {
    const k = Math.floor(b[0] / TILE) + ',' + Math.floor(b[1] / TILE);
    if (!near.tiles.has(k)) near.tiles.set(k, new Path2D());
    trace(near.tiles.get(k), decode(b, 1), true);
  }
  for (const [name, local, lines] of NEAR.r) for (const l of lines) {
    const p = decode(l, 1); trace(near.streets[local], p);
    if (!name) continue;
    let best = 0, at;
    for (let i = 1; i < p.length; i++) {
      const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (d > best) { best = d; at = [(p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2, Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; }
    }
    if (best > 160) near.names.push([name, best, ...at]);
  }
  draw();
};
function askNear() { if (asked) return; asked = true; const s = document.createElement('script'); s.src = 'near.js'; document.body.append(s); }

/* The view: k is pixels per foot, x and y are the sheet position at the middle */
const canvas = $('map'), ctx = canvas.getContext('2d'), sheet = BASE.sheet;
let W = 0, H = 0, view = null, chosen = null, over = null, queued = false, flight = 0, hits = [];
const narrow = () => W < 560;
const all = () => {
  const xs = FIELDS.map(f => f.x), ys = FIELDS.map(f => f.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
  return { k: Math.min(W / (b - a + 9000), H / (d - c + 11000)), x: (a + b) / 2, y: (c + d) / 2 };
};
const least = () => Math.max(W / (sheet[2] - sheet[0]), H / (sheet[3] - sheet[1]));
function settle(v) {
  v.k = Math.min(3, Math.max(least(), v.k));
  const w = W / v.k / 2, h = H / v.k / 2;
  v.x = Math.min(sheet[2] - w, Math.max(sheet[0] + w, v.x));
  v.y = Math.min(sheet[3] - h, Math.max(sheet[1] + h, v.y));
  return v;
}
const toX = x => (x - view.x) * view.k + W / 2, toY = y => (view.y - y) * view.k + H / 2;
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
function resize() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), fresh = !view || Math.abs(view.k - all().k) < 1e-6;
  W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  view = settle(fresh ? all() : view); paint();
}
function fly(to) {
  cancelAnimationFrame(flight); settle(to);
  if (still) { view = to; return draw(); }
  const from = { ...view }, t0 = performance.now(), ms = 900, r = to.k / from.k;
  const step = t => {
    const p = Math.min(1, (t - t0) / ms), e = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    // Moving in step with the zoom keeps the target from racing across the screen
    const k = from.k * r ** e, m = Math.abs(r - 1) < .01 ? e : (1 - from.k / k) / (1 - from.k / to.k);
    view = { k, x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m };
    if (p < 1) flight = requestAnimationFrame(step); else view = to;
    paint();
  };
  flight = requestAnimationFrame(step);
}

/* A field, drawn in feet with center field up. s is the drawing scale, for line widths. */
function drawField(c, f, s, plain) {
  const px = 1 / s;
  if (f.d || plain) {
    const p = f.f || [-45, -30, -15, 0, 15, 30, 45].map(a => [330 * Math.sin(rad(a)), 330 * Math.cos(rad(a))]);
    c.beginPath(); c.moveTo(0, 0); p.forEach(q => c.lineTo(q[0], -q[1])); c.closePath();
    c.fillStyle = GRASS; c.fill();
    const h = Math.SQRT1_2, [u, v] = f.d ? [f.d[0], f.d[4]] : [330, 330]; c.beginPath(); c.moveTo(-u * h, -u * h); c.lineTo(0, 0); c.lineTo(v * h, -v * h);
    c.strokeStyle = GRASS; c.lineWidth = 44; c.lineCap = 'butt'; c.lineJoin = 'round'; c.stroke();
  }
  if (f.k) { c.fillStyle = DIRT; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); return; }
  const deep = f.full ? 155 : 110, a = f.a || (f.full ? [0, 60, 95] : [0, deep - 62, 62]);
  c.fillStyle = DIRT;
  if (f.id === 35) { for (const [x, y] of [[0, 0], [63.6, 63.6], [0, 127], [-63.6, 63.6], [0, 60]]) { c.beginPath(); c.arc(x, -y, 13, 0, 7); c.fill(); } }
  else {
    c.save(); c.beginPath(); c.moveTo(0, 22); c.lineTo(-240, -218); c.lineTo(-240, -400); c.lineTo(240, -400); c.lineTo(240, -218); c.closePath(); c.clip();
    c.beginPath(); c.arc(a[0], -a[1], a[2], 0, 7); c.fill(); c.restore();
    c.beginPath(); c.moveTo(0, 22); c.lineTo(-a[2] * .72, -a[1]); c.lineTo(a[2] * .72, -a[1]); c.closePath(); c.fill();
    if (f.g) {
      const g = f.full ? 57 : 38, m = f.full ? 62 : 44; c.fillStyle = GRASS; c.beginPath(); c.moveTo(0, -(m - g)); c.lineTo(g, -m); c.lineTo(0, -(m + g * .88)); c.lineTo(-g, -m); c.closePath(); c.fill();
      c.fillStyle = DIRT; c.beginPath(); c.arc(0, f.full ? -60 : -46, 9, 0, 7); c.fill();
    }
  }
  c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.6, px * 1.1); c.beginPath();
  const l = f.d ? [f.d[0], f.d[4]] : f.full ? [300, 300] : [170, 170], q = Math.SQRT1_2;
  c.moveTo(-l[0] * q, -l[0] * q); c.lineTo(0, 0); c.lineTo(l[1] * q, -l[1] * q); c.stroke();
  if (f.f) { c.strokeStyle = INK; c.lineWidth = Math.max(3, px * 1.8); c.lineJoin = 'round'; c.beginPath(); f.f.forEach((p, i) => i ? c.lineTo(p[0], -p[1]) : c.moveTo(p[0], -p[1])); c.stroke(); }
}
// The fence and foul lines of the rival. One without a fence shows only its infield.
function outline() {
  if (park.w) return `M0 0L${park.w.map(p => p[0] + ' ' + -p[1]).join('L')}Z`;
  const [x, y, R] = park.a || [0, 48, 62], q = Math.SQRT1_2;
  const hit = s => { const m = q * (s * x + y); return m + Math.sqrt(Math.max(0, m * m - x * x - y * y + R * R)); }, l = hit(-1), r = hit(1);
  return `M0 0L${-l * q} ${-l * q}A${R} ${R} 0 0 1 ${r * q} ${-r * q}Z`;
}
function drawPark(c, s) {
  const p = new Path2D(outline()); ctx.lineJoin = 'round';
  c.fillStyle = '#a94f281c'; c.fill(p);
  c.strokeStyle = '#fff'; c.lineWidth = 5 / s; c.stroke(p);
  c.strokeStyle = CLAY; c.lineWidth = 2.6 / s; c.setLineDash([9 / s, 5 / s]); c.stroke(p); c.setLineDash([]);
}
// The city-scale symbol: a small ballpark that opens the way the field faces
function symbol(c, f, r, hot) {
  c.beginPath(); c.moveTo(0, r * .5); c.arc(0, r * .5, r, rad(-135), rad(-45)); c.closePath();
  c.lineJoin = 'round'; c.strokeStyle = PAPER; c.lineWidth = f.full ? 3.6 : 2.4; c.stroke();
  c.fillStyle = f.full ? (hot ? '#c8622f' : CLAY) : f.k ? PAPER : '#6f8f6b'; c.fill();
  c.strokeStyle = f.full ? '#4a1f0d' : '#3e5a40'; c.lineWidth = f.full ? 1 : .9; c.stroke();
  if (f.full) { const d = r * .27; c.fillStyle = PAPER; c.beginPath(); c.moveTo(0, r * .42); c.lineTo(d, r * .42 - d); c.lineTo(0, r * .42 - 2 * d); c.lineTo(-d, r * .42 - d); c.closePath(); c.fill(); }
}

function text(t, x, y, o) {
  ctx.save(); ctx.translate(x, y); if (o.turn) ctx.rotate(o.turn);
  ctx.font = o.font; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = o.space || '0px';
  ctx.lineJoin = 'round'; ctx.strokeStyle = o.halo || '#f5f2e8e6'; ctx.lineWidth = o.ring || 3.5; ctx.strokeText(t, 0, 0); ctx.fillStyle = o.fill; ctx.fillText(t, 0, 0); ctx.restore();
}
const SERIF = '"Source Serif 4",Georgia,serif', SANS = 'Overpass,sans-serif';

function paint() {
  const dpr = canvas.width / W, { k, x, y } = view, close = k > .08;
  if (close) askNear();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#ebe7d8'; ctx.fillRect(0, 0, W, H);
  const world = () => ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (W / 2 - x * k), dpr * (H / 2 + y * k));
  const line = (p, color, px, dash) => { ctx.strokeStyle = color; ctx.lineWidth = px / k; ctx.setLineDash(dash ? dash.map(d => d / k) : []); ctx.stroke(p); };
  world(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = PAPER; ctx.fill(city, 'evenodd');
  ctx.fillStyle = '#d5dfc6'; ctx.fill(parks);
  const near1 = Math.min(1, k / .03);
  if (k < .1) { if (k > .0045) line(contour, '#a9805a', .55); line(index, '#a9805a', .55 + .5 * near1); }
  line(streams, '#7da5ab', Math.max(1, Math.min(3, 30 * k)));
  ctx.fillStyle = '#b4cfd0'; ctx.fill(water); line(water, '#6f979d', .7);
  const g = Math.max(1, k / .012) ** .55;
  if (k > .012) line(roads.tertiary, '#b9ae95', .5 * g);
  line(roads.secondary, '#aa9f86', .6 * g); line(roads.primary, '#94886f', .9 * g);
  line(roads.trunk, '#7e6f55', 1.3 * g); line(roads.motorway, '#7e6f55', 1.7 * g);
  if (close) {
    if (near) {
      for (const [i, w] of [[1, 26], [0, 40]]) { line(near.streets[i], '#b9ae95', w * k + 1.4); line(near.streets[i], '#fffdf6', w * k); }
      ctx.fillStyle = '#d8ccb2'; ctx.strokeStyle = '#a3957a'; ctx.lineWidth = .7 / k; ctx.setLineDash([]);
      const a = Math.floor((x - W / 2 / k) / TILE) - 1, b = Math.floor((x + W / 2 / k) / TILE) + 1, c = Math.floor((y - H / 2 / k) / TILE) - 1, d = Math.floor((y + H / 2 / k) / TILE) + 1;
      for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const t = near.tiles.get(i + ',' + j); if (t) { ctx.fill(t); if (k > .1) ctx.stroke(t); } }
    }
  }
  line(city, '#5c4a35', 1.5, [10, 4, 2, 4]); ctx.setLineDash([]);

  const showSmall = $('small').checked, list = [...(showSmall ? small : small.filter(f => f === chosen)), ...full];
  const inView = f => { const a = toX(f.x), b = toY(f.y), m = 460 * k + 30; return a > -m && b > -m && a < W + m && b < H + m; };
  hits = [];
  if (k > .05) {
    world();
    for (const f of list) if (f.o && inView(f)) { const p = new Path2D(); trace(p, decode(f.o, 2), true); f.path = f.path || p; ctx.fillStyle = '#a9c79a'; ctx.fill(f.path); }
  }
  for (const f of list) {
    if (!inView(f)) continue;
    const a = toX(f.x), b = toY(f.y), min = f.full ? (narrow() ? 13 : 17) : (narrow() ? 6 : 7.5), size = 330 * k;
    ctx.setTransform(dpr, 0, 0, dpr, dpr * a, dpr * b); ctx.rotate(rad(f.b));
    if (k > .05) { ctx.scale(k, k); drawField(ctx, f, k); hits.push([f, a + Math.sin(rad(f.b)) * 120 * k, b - Math.cos(rad(f.b)) * 120 * k, Math.max(24, 170 * k)]); }
    else { const r = Math.max(min, size); symbol(ctx, f, r, f === over); hits.push([f, a, b, f.full ? Math.max(r, 15) : 11]); }
    if (PLAYED.includes(f.id)) { ctx.setTransform(dpr, 0, 0, dpr, dpr * a, dpr * b); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, k > .05 ? 24 : 15, 0, 7); ctx.stroke(); }
  }
  if (chosen && comparing(chosen) && k > .05) { ctx.setTransform(dpr, 0, 0, dpr, dpr * toX(chosen.x), dpr * toY(chosen.y)); ctx.rotate(rad(chosen.b)); ctx.scale(k, k); drawPark(ctx, k); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); labels(k, close);
  $('home').hidden = view.k < all().k * 1.15;
  scaleBar();
}

function labels(k, close) {
  const taken = hits.filter(h => h[0].full && !close).map(([, a, b]) => [a - 12, b - 12, a + 12, b + 12]);
  const fits = (a, b, w, h) => { const q = [a - w / 2, b - h / 2, a + w / 2, b + h / 2]; if (q[0] < 4 || q[1] < 4 || q[2] > W - 4 || q[3] > H - 4) return false; for (const t of taken) if (q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]) return false; taken.push(q); return true; };
  const measure = (t, font, space) => { ctx.font = font; if ('letterSpacing' in ctx) ctx.letterSpacing = space || '0px'; const w = ctx.measureText(t).width; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; return w; };
  taken.push([W - 64, 0, W, 108]); if (!$('home').hidden) taken.push([0, 0, 130, 62]);
  if (close && near && k > .16) {
    const seen = {}, font = 'italic 400 14px ' + SERIF;
    for (const [n, len, x, y, t] of near.names) {
      const a = toX(x), b = toY(y); if (a < 0 || b < 0 || a > W || b > H) continue;
      const w = measure(n, font); if (len * k < w + 8 || (seen[n] || []).some(p => Math.hypot(p[0] - a, p[1] - b) < 340)) continue;
      let turn = -t; if (turn > Math.PI / 2) turn -= Math.PI; if (turn <= -Math.PI / 2) turn += Math.PI;
      const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)); if (!fits(a, b, w * c + 14 * s, w * s + 14 * c)) continue;
      (seen[n] = seen[n] || []).push([a, b]); text(n, a, b, { font, turn, fill: '#5c4a35', halo: '#fffdf6e6' });
    }
  }
  const size = narrow() ? 12.5 : 14, bold = `700 ${size}px ${SANS}`, done = new Set();
  const order = [...hits].filter(h => h[0].full).sort((a, b) => (b[0] === chosen) - (a[0] === chosen) || (b[0].id === COORS) - (a[0].id === COORS));
  if (!narrow() || k > .006) for (const [f, a, b, r] of order) {
    if (done.has(f.n) || (close && f === chosen)) continue;
    const t = f.n.replace(' High School', ' High').replace('James A. ', '').replace(' Elementary School', ' Elementary').replace('John F. ', ''), w = measure(t, bold), g = close ? r + 14 : 17;
    for (const [dx, dy] of [[w / 2 + g, 0], [-w / 2 - g, 0], [0, g + 4], [0, -g - 4]]) if (fits(a + dx, b + dy, w + 6, size + 4)) { text(t, a + dx, b + dy + 1, { font: bold, fill: INK }); done.add(f.n); break; }
  }
  if (!close) {
    const s = k > .012 ? 15 : 13, font = `italic 400 ${s}px ${SERIF}`;
    if (!narrow() || k > .007) for (const [n, [x, y]] of BASE.hoods) { const a = toX(x), b = toY(y), w = measure(n, font, '.6px'); if (fits(a, b, w, s + 2)) text(n, a, b, { font, fill: '#75684f', space: '.6px' }); }
  }
}
function scaleBar() {
  const box = $('scale').clientWidth || 150; let n = 1;
  for (const c of [50, 100, 200, 500, 1000, 2640, 5280, 10560, 21120, 31680]) if (c * view.k <= 150) n = c;
  const w = n * view.k, label = n < 2640 ? n.toLocaleString('en-US') + ' ft' : n === 2640 ? '½ mile' : n / 5280 + (n === 5280 ? ' mile' : ' miles');
  $('scale').style.width = Math.max(40, w) + 'px'; if ($('scaleEnd').textContent !== label) { $('scaleEnd').textContent = label; $('scale').setAttribute('aria-label', 'Scale bar, ' + label); }
}

/* Moving the map */
const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function zoomAt(px, py, by) {
  cancelAnimationFrame(flight); const wx = view.x + (px - W / 2) / view.k, wy = view.y - (py - H / 2) / view.k, k = Math.min(3, Math.max(least(), view.k * by));
  view = settle({ k, x: wx - (px - W / 2) / k, y: wy + (py - H / 2) / k }); draw();
}
const find = (px, py) => { let best = null, d = 1e9; for (const [f, a, b, r] of hits) { const e = Math.hypot(a - px, b - py) - (f.full ? 5 : 0); if (e < r && e < d) { d = e; best = f; } } return best; };
let drag = null;
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button) return; cancelAnimationFrame(flight); drag = { at: spot(e), view: { ...view }, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const [a, b] = spot(e);
  if (drag) {
    const dx = a - drag.at[0], dy = b - drag.at[1]; if (Math.hypot(dx, dy) > 4) { drag.moved = true; canvas.classList.add('held'); }
    if (drag.moved) { view = settle({ k: view.k, x: drag.view.x - dx / view.k, y: drag.view.y + dy / view.k }); $('tip').hidden = true; draw(); }
    return;
  }
  const f = find(a, b); if (f !== over) { over = f; canvas.classList.toggle('over', !!f); draw(); }
  const t = $('tip'); t.hidden = !f; if (f) { t.textContent = title(f); t.style.transform = `translate(${Math.min(a + 14, W - t.offsetWidth - 6)}px,${Math.max(6, b - 38)}px)`; }
});
canvas.addEventListener('pointerup', e => { if (!drag) return; const was = drag; drag = null; canvas.classList.remove('held'); if (!was.moved) { const f = find(...spot(e)); if (f) choose(f, true); } });
canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('held'); });
canvas.addEventListener('pointerleave', () => { $('tip').hidden = true; if (over) { over = null; draw(); } });
canvas.addEventListener('dblclick', e => zoomAt(...spot(e), 2));
// A plain scroll moves the page until the map has been clicked, so the map never traps it
canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey && document.activeElement !== canvas) return; e.preventDefault(); zoomAt(...spot(e), Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? .012 : .005))); }, { passive: false });
// Touch: one finger scrolls the page or taps a field, two fingers move the map
let pinch = null, tap = null, timer = 0;
const mid = t => { const r = canvas.getBoundingClientRect(), [a, b] = t; return { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; };
canvas.addEventListener('touchstart', e => { if (e.touches.length === 2) { e.preventDefault(); cancelAnimationFrame(flight); pinch = mid(e.touches); tap = null; $('nudge').hidden = true; } else tap = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: false });
canvas.addEventListener('touchmove', e => {
  if (pinch && e.touches.length === 2) {
    e.preventDefault(); const m = mid(e.touches); zoomAt(pinch.x, pinch.y, m.d / pinch.d); view = settle({ k: view.k, x: view.x - (m.x - pinch.x) / view.k, y: view.y + (m.y - pinch.y) / view.k }); pinch = m; draw();
  } else if (tap && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) {
    if (Math.abs(e.touches[0].clientX - tap.x) > 24) { $('nudge').hidden = false; clearTimeout(timer); timer = setTimeout(() => $('nudge').hidden = true, 1800); tap = null; }
  }
}, { passive: false });
canvas.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; if (tap && !e.touches.length) { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - tap.x, t.clientY - tap.y) < 10) { const f = find(...spot(t)); if (f) { e.preventDefault(); choose(f, true); } } } if (!e.touches.length) tap = null; });
canvas.addEventListener('keydown', e => {
  const s = 70 / view.k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
  if (m) view = settle({ k: view.k, x: view.x + m[0], y: view.y + m[1] }); else if (e.key === '+' || e.key === '=') zoomAt(W / 2, H / 2, 1.5); else if (e.key === '-') zoomAt(W / 2, H / 2, 1 / 1.5); else return;
  e.preventDefault(); draw();
});
$('in').onclick = () => zoomAt(W / 2, H / 2, 1.8); $('out').onclick = () => zoomAt(W / 2, H / 2, 1 / 1.8);
$('home').onclick = () => { fly(all()); canvas.focus({ preventScroll: true }); };
$('small').onchange = draw; $('compare').onchange = () => { draw(); card(); address(); };
{
  const option = ([u, p]) => `<option value="${u}">${esc(p.t ? p.t + ', ' + p.n : p.n)}</option>`, by = (a, b) => a[1].n.localeCompare(b[1].n, 'en', { numeric: true });
  const local = [...rivals].filter(([, p]) => p.local), is = p => byId.get(p.id).full;
  $('park').innerHTML = `<optgroup label="Big-league parks">${[...rivals].filter(([, p]) => !p.local).map(option).join('')}</optgroup><optgroup label="Full-size Denver fields">${local.filter(([, p]) => is(p)).sort(by).map(option).join('')}</optgroup><optgroup label="Smaller Denver diamonds">${local.filter(([, p]) => !is(p)).sort(by).map(option).join('')}</optgroup>`;
}
$('park').onchange = () => { park = rivals.get($('park').value); $('compare').checked = true; draw(); card(); address(); };

/* Search */
{
  const box = $('find'), list = $('found'), plain = t => t.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase();
  const index = [...full, ...small].map(f => ({ f, name: ' ' + plain(title(f)), all: ' ' + plain([title(f), f.s, f.h, f.full ? 'full-size' : ''].join(' ')).replace(/[-–/]/g, ' ') }));
  let found = [], at = -1;
  const mark = i => { at = i; [...list.children].forEach((l, j) => l.setAttribute('aria-selected', j === i)); if (i > -1) { box.setAttribute('aria-activedescendant', 'found' + i); list.children[i].scrollIntoView({ block: 'nearest' }); } else box.removeAttribute('aria-activedescendant'); };
  const close = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); mark(-1); };
  const look = () => {
    const words = plain(box.value).replace(/[-–/,]/g, ' ').split(/\s+/).filter(Boolean); if (!words.length) return close();
    const rank = o => words.every(w => o.name.includes(' ' + w)) ? 0 : 1;
    found = index.filter(o => words.every(w => o.all.includes(' ' + w))).sort((a, b) => rank(a) - rank(b)).map(o => o.f);
    list.innerHTML = found.length ? found.map((f, i) => `<li role="option" id="found${i}" aria-selected="false"><b>${esc(title(f))}</b><span>${esc([f.full ? 'Full-size' : '', f.h].filter(Boolean).join(', '))}</span></li>`).join('') : '<li class="none">No field matches that.</li>';
    list.hidden = false; list.scrollTop = 0; box.setAttribute('aria-expanded', 'true'); mark(found.length ? 0 : -1);
  };
  const pick = i => { const f = found[i]; if (!f) return; box.value = title(f); close(); box.blur(); choose(f, true); };
  box.oninput = look; box.onfocus = () => { box.select(); if (box.value && !chosen) look(); }; box.onblur = close;
  box.onkeydown = e => {
    if (e.key === 'Escape') { if (list.hidden) box.value = ''; close(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (list.hidden) look(); else pick(at); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && found.length) { e.preventDefault(); if (list.hidden) look(); else mark((at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length); }
  };
  list.onpointerdown = e => e.preventDefault(); // Keep the box focused until the click lands
  list.onclick = e => { const l = e.target.closest('[role=option]'); if (l) pick([...list.children].indexOf(l)); };
}

/* Field drawings for the card and the list */
function svgField(f) {
  const q = Math.SQRT1_2, l = f.d ? [f.d[0], f.d[4]] : f.full ? [330, 330] : [190, 190], pt = p => p[0] + ' ' + -p[1];
  const a = f.a || (f.full ? [0, 60, 95] : [0, 48, 62]), grass = f.f ? `M0 0L${f.f.map(pt).join('L')}Z` : `M0 0L${-l[0] * q} ${-l[0] * q}A${l[0]} ${l[0]} 0 0 1 ${l[1] * q} ${-l[1] * q}Z`;
  let s = `<path d="${grass}" fill="${GRASS}"/><path d="M${-l[0] * q} ${-l[0] * q}L0 0L${l[1] * q} ${-l[1] * q}" fill="none" stroke="${GRASS}" stroke-width="44" stroke-linejoin="round"/>`;
  if (f.k) return s + `<circle r="9" fill="${DIRT}"/>`;
  if (f.id === 35) s += [[0, 0], [63.6, 63.6], [0, 127], [-63.6, 63.6], [0, 60]].map(([x, y]) => `<circle cx="${x}" cy="${-y}" r="13" fill="${DIRT}"/>`).join('');
  else {
    s += `<clipPath id="w${f.id}"><path d="M0 22L-240 -218V-400H240V-218Z"/></clipPath><circle cx="${a[0]}" cy="${-a[1]}" r="${a[2]}" fill="${DIRT}" clip-path="url(#w${f.id})"/><path d="M0 22L${-a[2] * .72} ${-a[1]}H${a[2] * .72}Z" fill="${DIRT}"/>`;
    if (f.g) { const g = f.full ? 57 : 38, m = f.full ? 62 : 44; s += `<path d="M0 ${-(m - g)}L${g} ${-m}L0 ${-(m + g * .88)}L${-g} ${-m}Z" fill="${GRASS}"/><circle cy="${f.full ? -60 : -46}" r="9" fill="${DIRT}"/>`; }
  }
  s += `<path d="M${-l[0] * q} ${-l[0] * q}L0 0L${l[1] * q} ${-l[1] * q}" fill="none" stroke="#fff" stroke-width="2.4"/>`;
  if (f.f) s += `<path d="M${f.f.map(pt).join('L')}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  return s;
}
// The last round from the home run derby, when its link (?round=1) brought the visitor here.
// land: for each full-size field, every ball as [x, y, home run or not, feet], already worked out for that field's fence and elevation
let round = null;
try {
  const r = new URLSearchParams(location.search).has('round') && JSON.parse(localStorage.getItem('derby-round'));
  if (r && r.v === 1 && r.land) round = r;
} catch { /* Nothing saved, or saving is turned off */ }
const landed = f => { const l = round && f.full && round.land[f.id]; return Array.isArray(l) && l.length ? l.filter(p => p.slice(0, 2).every(Number.isFinite)) : null; };
let photo = false;
function plan(f) {
  const on = comparing(f), d = distances(f), at = (r, a) => [r * Math.sin(rad(a)), -r * Math.cos(rad(a))];
  let s = photo && f.full ? `<image href="photo/${f.id}.webp" x="-300" y="-450" width="600" height="520"/>` + (f.f ? `<path d="M${f.f.map(p => p[0] + ' ' + -p[1]).join('L')}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>` : '') : svgField(f);
  if (on) s += `<path d="${outline()}" fill="${CLAY}1c" stroke="#fff" stroke-width="6"/><path d="${outline()}" fill="none" stroke="${photo ? '#ff9a5e' : CLAY}" stroke-width="3.4" stroke-dasharray="12 7"/>`;
  if (d) s += RAYS.map((a, i) => { const [x, y] = at(Math.min(f.d[i], 400) - 36, a * .93); return `<text x="${x}" y="${y + 7}">${d[i]}</text>`; }).join('');
  const balls = landed(f);
  if (balls) s += balls.map(([x, y, hr]) => `<circle cx="${+x}" cy="${-y}" r="${hr ? 9 : 7}" fill="${hr ? '#f26a21' : '#fff'}" stroke="${INK}" stroke-width="2"/>`).join('');
  return `<svg viewBox="${balls ? '-360 -540 720 624' : '-300 -450 600 520'}" role="img" aria-label="${esc(title(f))}, drawn with center field at the top${on ? ' and ' + esc(park.n) + ' outlined over it' : ''}">${s}</svg>`;
}
const signed = n => n ? (n > 0 ? '+' : '−') + Math.abs(n) : '0';
function card() {
  const f = chosen || byId.get(COORS), on = comparing(f), d = distances(f), i = full.indexOf(f), versus = on && park.d;
  const where = [f.id === COORS ? f.s : f.s && f.s !== f.n ? f.s : which.has(f) ? which.get(f)[0].toUpperCase() + which.get(f).slice(1) : '', f.h].filter(Boolean).join(', ');
  const kind = f.full ? '' : f.k ? 'A backstop on grass, with no dirt infield.' : 'A smaller infield, for softball or youth baseball.';
  let h = `<h2>${esc(f.n)}</h2>${where ? `<p class="where">${esc(where)}</p>` : ''}<figure class="${photo && f.full ? 'photo' : ''}">${plan(f)}</figure>`;
  const balls = landed(f), out = balls && balls.filter(b => b[2]).length;
  if (balls) h += `<p class="plain">${esc(round.who)} hit ${+round.hr} home run${+round.hr === 1 ? '' : 's'} at ${esc(round.park)} in the derby. The same swings would hit ${out} here. Orange dots are the home runs.</p>`;
  if (f.full) h += `<button type="button" class="swap" id="swap">${photo ? 'Show the drawing' : 'Show the 2022 photo'}</button>`;
  if (d) h += `<table><thead><tr><th scope="col">Feet to the fence</th><th scope="col">Here</th>${versus ? `<th scope="col">${esc(park.n)}</th><th scope="col">Differ&shy;ence</th>` : ''}</tr></thead><tbody>${SPOTS.map((s, j) => { const c = versus && park.d[j]; return `<tr><th scope="row">${s}</th><td class="here">${d[j]}</td>${versus ? `<td>${c}</td><td>${signed(d[j] - c)}</td>` : ''}</tr>`; }).join('')}</tbody></table>`;
  else if (f.full) h += '<p class="plain">There was no outfield fence of its own to measure in the 2022 photo.</p>';
  if (on && !park.d && d) h += `<p class="plain">${esc(park.n)} has no outfield fence to compare.</p>`;
  if (kind) h += `<p class="plain">${kind}</p>`;
  h += `<dl><dt>Batter looks</dt><dd>${compass(f.b)}, ${f.b}°</dd>${on && park.local ? `<dt>At ${esc(park.n)}</dt><dd>${compass(park.b)}, ${park.b}°</dd>` : ''}<dt>Elevation</dt><dd>${f.e.toLocaleString('en-US')} ft</dd>${on ? `<dt>${f.e < park.e ? 'Below' : 'Above'} ${esc(park.n)}</dt><dd>${Math.abs(f.e - park.e).toLocaleString('en-US')} ft</dd>` : ''}${f.c ? `<dt>Longest bases allowed</dt><dd>${f.c} ft</dd>` : ''}${PLAYED.includes(f.id) ? '<dt>Played here</dt><dd>Yes</dd>' : ''}</dl>`;
  if (f.z) h += '<p class="caption" style="margin:12px 0 0">The city lists this field as closed for all of 2026.</p>';
  if (f.id === COORS) h += '<p class="caption" style="margin:12px 0 0">These are the published distances.</p>';
  h += `<p class="links">${f.full ? `<a class="swap" href="../derby/?field=${f.u}">Hit here in the derby</a>` : ''}<button type="button" class="swap" id="share">Share this field</button></p>`;
  if (i > -1) h += `<div class="steps"><button type="button" id="prev"${i ? '' : ' disabled'}>← Higher field</button><button type="button" id="next"${i < full.length - 1 ? '' : ' disabled'}>Lower field →</button></div>`;
  $('card').innerHTML = h;
  if ($('swap')) $('swap').onclick = () => { photo = !photo; card(); $('swap').focus(); };
  $('share').onclick = () => share(f);
  if (i > -1) for (const [id, by] of [['prev', -1], ['next', 1]]) $(id).onclick = () => { const to = full[i + by]; choose(to, true); const b = $(id).disabled ? $(id === 'prev' ? 'next' : 'prev') : $(id); b.focus({ preventScroll: true }); };
  for (const b of $('many').querySelectorAll('button')) b.toggleAttribute('aria-current', +b.dataset.id === f.id);
}
// Every field has its own address, such as ?field=east-high-school&with=fenway-park
function query(f) {
  const q = new URLSearchParams(); if (f) q.set('field', f.u);
  if (park !== CAMDEN && $('compare').checked) q.set('with', [...rivals].find(([, p]) => p === park)[0]);
  return String(q) && '?' + q;
}
function address() {
  document.title = (chosen ? title(chosen) + ' · ' : '') + 'Baseball in Denver';
  try { history.replaceState(null, '', (query(chosen) || location.pathname) + location.hash); } catch { /* Some embedded previews don't allow it */ }
}
async function share(f) {
  const url = document.querySelector('link[rel=canonical]').href + query(f), b = $('share');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { return await navigator.share({ title: title(f), url }); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; setTimeout(() => { b.textContent = 'Share this field'; }, 2000); }
  catch { const i = document.createElement('input'); i.readOnly = true; i.value = url; i.className = 'link'; i.setAttribute('aria-label', 'Link to this field'); b.replaceWith(i); i.select(); }
}
function choose(f, go) {
  chosen = f; card(); address(); $('tip').hidden = true;
  // Leave room for the longest outfield, and put the middle of the field in the middle of the map
  if (go) { const r = f.full ? 215 : 110; fly({ k: Math.min(W, H) / (f.full ? 640 : 480), x: f.x + r * Math.sin(rad(f.b)), y: f.y + r * Math.cos(rad(f.b)) }); }
}
const show = id => { choose(byId.get(id), true); $('frame').scrollIntoView({ block: W < 900 ? 'start' : 'center', behavior: still ? 'auto' : 'smooth' }); };

$('many').innerHTML = full.map(f => {
  const t = -f.b; // Turn it back so that north is up
  return `<li><button type="button" data-id="${f.id}"><svg viewBox="-255 -255 510 510" aria-hidden="true"><g transform="rotate(${-t}) translate(0 175)">${svgField(f).replaceAll('id="w', 'id="m').replaceAll('url(#w', 'url(#m')}</g></svg><b>${esc(f.n)}</b>${f.s && f.id !== COORS ? `<i>${esc(f.s)}</i>` : ''}<span>${f.e.toLocaleString('en-US')} ft</span></button></li>`;
}).join('');
const places = new Map(); for (const f of [...small].sort((a, b) => a.n.localeCompare(b.n, 'en', { numeric: true }))) places.set(f.n, [...(places.get(f.n) || []), f]);
$('restCount').textContent = small.length;
$('others').innerHTML = [...places].map(([n, l]) => `<li>${l.length === 1 ? `<button type="button" data-id="${l[0].id}">${esc(n)}</button>` : `${esc(n)}: ${l.map((f, i) => `<button type="button" data-id="${f.id}" aria-label="${esc(n)}, field ${i + 1}">&nbsp;${i + 1}&nbsp;</button>`).join('')}`}</li>`).join('');
for (const id of ['many', 'others']) $(id).onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.id); };

$('key').innerHTML = [['Full-size infield', { full: 1 }], ['Smaller infield', {}], ['Backstop only', { k: 1 }]].map(([t, f]) => `<li><svg viewBox="-10 -9 20 18" aria-hidden="true"><path d="M0 7L-9 -2A12.7 12.7 0 0 1 9 -2Z" transform="scale(${f.full ? 1.05 : .75})" fill="${f.full ? CLAY : f.k ? PAPER : '#6f8f6b'}" stroke="${f.full ? '#4a1f0d' : '#3e5a40'}"/>${f.full ? `<path d="M0 6l3 -3l-3 -3l-3 3z" fill="${PAPER}"/>` : ''}</svg>${t}</li>`).join('') + (PLAYED.length ? `<li><svg viewBox="-10 -9 20 18" aria-hidden="true"><circle r="7.5" fill="none" stroke="${INK}" stroke-width="2"/></svg>Played here</li>` : '');

/* Which way the full-size fields face, in sixteen directions */
{
  const n = Array(16).fill(0); for (const f of full) n[Math.round(f.b / 22.5) % 16]++;
  const most = Math.max(...n), R = v => 128 * Math.sqrt(v / most), at = (r, a) => `${(r * Math.sin(rad(a))).toFixed(1)} ${(-r * Math.cos(rad(a))).toFixed(1)}`;
  let s = `<path d="M0 0L${at(140, 56.25)}A140 140 0 0 1 ${at(140, 78.75)}Z" fill="#dce5d3"/><circle r="140" fill="none" stroke="${INK}"/><circle r="144" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
  s += n.map((v, i) => v ? `<path d="M0 0L${at(R(v), i * 22.5 - 10)}A${R(v)} ${R(v)} 0 0 1 ${at(R(v), i * 22.5 + 10)}Z" fill="${CLAY}" stroke="${PAPER}"/>` + (v < 2 ? '' : `<text x="${((R(v) - 13) * Math.sin(rad(i * 22.5))).toFixed(1)}" y="${(-(R(v) - 13) * Math.cos(rad(i * 22.5)) + 5).toFixed(1)}" style="fill:#fff">${v}</text>`) : '').join('');
  s += ['N', 'E', 'S', 'W'].map((c, i) => `<text x="${[0, 158, 0, -158][i]}" y="${[-152, 5, 163, 5][i]}">${c}</text>`).join('');
  $('rose').innerHTML = s; $('rose').setAttribute('aria-label', 'Directions the full-size fields face: ' + n.map((v, i) => v ? `${compass(i * 22.5)} ${v}` : '').filter(Boolean).join(', ') + '. The rulebook direction, east-northeast, is shaded.');
}

new ResizeObserver(resize).observe(canvas); resize();
{
  const q = new URLSearchParams(location.search), f = FIELDS.find(f => f.u === q.get('field'));
  park = rivals.get(q.get('with')) || CAMDEN; $('park').value = [...rivals].find(([, p]) => p === park)[0];
  if (f) { choose(f); const r = f.full ? 215 : 110; view = settle({ k: Math.min(W, H) / (f.full ? 640 : 480), x: f.x + r * Math.sin(rad(f.b)), y: f.y + r * Math.cos(rad(f.b)) }); draw(); } else card();
}
document.fonts?.ready.then(draw);
}
