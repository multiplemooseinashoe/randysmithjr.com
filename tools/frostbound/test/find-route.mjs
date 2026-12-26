// Looks for a way to collect all 50 snowflakes in one unhurt Classic run, using
// the real rules, and saves the buttons it pressed. Run it again after changing
// a level or the physics: node tools/frostbound/test/find-route.mjs trail (or sea, peak, tower or mill)
import { writeFileSync } from 'node:fs';
import { buildLevel, LEVELS } from '../../../games/frostbound/js/level.js';
import { TILE } from '../../../games/frostbound/js/config.js';
import { Run } from '../../../games/frostbound/js/sim.js';

const CHUNK = 8;
const MOVES = [];
for (const dir of [1, 0, -1]) for (const jump of [0, 1]) for (const wand of [0, 1]) MOVES.push((dir + 1) | (jump << 2) | (wand << 3));

function copy(run) {
  const r = Object.assign(Object.create(Run.prototype), run);
  r.player = { ...run.player };
  r.enemies = run.enemies.map((e) => ({ ...e }));
  r.bolts = run.bolts.map((b) => ({ ...b }));
  r.icicles = run.icicles.map((i) => ({ ...i }));
  r.floes = run.floes.map((f) => ({ ...f }));
  r.bells = run.bells.map((b) => ({ ...b }));
  r.falls = [...run.falls];
  r.wheels = [...run.wheels];
  r.taken = new Set(run.taken);
  r.events = [];
  return r;
}
/** Plays one chunk. False if it hurt. */
function press(run, m, before) {
  for (let i = 0; i < CHUNK; i++) {
    run.step({ left: (m & 3) === 0, right: (m & 3) === 2, jump: !!(m & 4), jumpPressed: i === 0 && !!(m & 4) && !(before & 4), wandPressed: i === 0 && !!(m & 8) }, 1 / 60);
    if (run.events.some((e) => e.type === 'hurt')) return false;
    run.events.length = 0;
  }
  return true;
}
/** Whether she could stop here for a moment, so the route never ends up cornered. */
function safe(run) {
  const r = copy(run);
  for (let i = 0; i < 5; i++) if (!press(r, 1, 1)) return false;
  return true;
}
class Heap {
  a = [];
  push(k, v) {
    const a = this.a;
    let i = a.push([k, v]) - 1;
    while (i && a[(i - 1) >> 1][0] > k) (a[i] = a[(i - 1) >> 1]), (i = (i - 1) >> 1);
    a[i] = [k, v];
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= a.length) break;
        if (a[c + 1]?.[0] < a[c][0]) c++;
        if (a[c][0] >= last[0]) break;
        a[i] = a[c];
        i = c;
      }
      a[i] = last;
    }
    return top[1];
  }
}
function search(start, target, done) {
  const heap = new Heap();
  const seen = new Set();
  heap.push(0, { run: start, m: 0, n: 0, from: null });
  for (let tries = 0; heap.a.length && tries < 400000; tries++) {
    const node = heap.pop();
    for (const m of MOVES) {
      if (m & 8 && node.run.player.cooldown > 0) continue;
      const run = copy(node.run);
      if (!press(run, m, node.m)) continue;
      const next = { run, m, n: node.n + 1, from: node };
      if (done(run) && safe(run)) return next;
      const p = run.player;
      const ice = run.enemies.filter((e) => Math.abs(e.x - p.x) < 130).map((e) => (e.alive ? Math.ceil(e.frozen) : 'x')).join('') + run.bells.map((b) => (Math.abs(b.x - p.x) < 130 ? Math.ceil(b.frozen) : '')).join() + run.falls.map((s) => Math.ceil(s / 2)).join() + run.wheels.map((s) => Math.ceil(s)).join();
      const key = `${Math.round(p.x / 6)},${Math.round(p.y / 6)},${Math.round(p.vx / 40)},${Math.round(p.vy / 60)},${m & 4},${ice},${next.n >> 3}`;
      if (seen.has(key)) continue;
      seen.add(key);
      heap.push(next.n * CHUNK + (Math.hypot(target.x - p.x, target.y - p.y) / 80) * 60 * 1.3, next);
    }
  }
  return null;
}

const id = process.argv[2] ?? 'trail';
if (!LEVELS.includes(id)) throw new Error(`Pick a level: ${LEVELS.join(' or ')}`);
const level = buildLevel(id);
let run = new Run(level);
let route = [];
// The tower goes back and forth, so there the order is the one they were placed in.
const order = id === 'tower' ? level.flakes : [...level.flakes].sort((a, b) => a.x - b.x);
const goals = [...order.map((f) => [f, (r) => r.taken.has(f.id) && r.player.grounded]), [level.gate, (r) => r.phase === 'entering']];
for (const [target, done] of goals) {
  if (done(run)) continue;
  const end = search(run, target, done);
  if (!end) {
    console.error(`No way to ${(target.x - 8) / TILE}, ${(target.y - 8) / TILE}`);
    process.exit(1);
  }
  const moves = [];
  for (let n = end; n.from; n = n.from) moves.unshift(n.m);
  route = route.concat(moves);
  run = end.run;
}
writeFileSync(new URL(id === 'trail' ? 'route.json' : `route-${id}.json`, import.meta.url), JSON.stringify({ chunk: CHUNK, moves: route.map((m) => m.toString(16)).join('') }) + '\n');
console.log(`${run.taken.size} snowflakes, ${run.player.hearts} hearts, ${run.time.toFixed(1)} s`);
