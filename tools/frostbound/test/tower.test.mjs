import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ADVENTURE, BELL, TILE } from '../../../games/frostbound/js/config.js';
import { Cues } from '../../../games/frostbound/js/cues.js';
import { bellAt, buildLevel, KEEPER, LEVELS } from '../../../games/frostbound/js/level.js';
import { solidAt, tileAt } from '../../../games/frostbound/js/physics.js';
import { KINDS, Sidekick } from '../../../games/frostbound/js/sidekick.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { levelOpen, openLevel, SCORE_KEYS, Scores } from '../../../games/frostbound/js/storage.js';

const none = { left: false, right: false, jump: false, jumpPressed: false, wandPressed: false };
const steps = (run, n, c = none, each = () => {}) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...c, jumpPressed: !!c.jump && i === 0, wandPressed: !!c.wandPressed && i === 0 }, 1 / 60); each(run); } };
const empty = (mode) => {
  const run = new Run(buildLevel('tower'), mode);
  run.enemies = [];
  return run;
};
/** The first bell, stopped at the bottom of its swing, with her standing `dx` to its left. */
const atBell = (dx = 50, mode) => {
  const run = empty(mode);
  const b = run.bells[0];
  b.phase = 0;
  Object.assign(b, bellAt(run.level.bells[0], 0));
  Object.assign(run.player, { x: b.x - dx, y: run.level.start.y - 20 });
  return { run, b, p: run.player };
};
const above = (run, b, up) => Object.assign(run.player, { x: b.x + b.w / 2 - 5, y: b.y - 20 - up, vy: 0, grounded: false });

test('only the tower has bells, and they swing out and back', () => {
  for (const id of LEVELS) assert.equal(buildLevel(id).bells.length > 0, id === 'tower');
  const { run, b } = atBell(500);
  const seen = [];
  steps(run, 60 * run.level.bells[0].period, none, () => seen.push(b.x + b.w / 2 - run.level.bells[0].x));
  assert.ok(Math.max(...seen) > 25 && Math.min(...seen) < -25);
  assert.ok(Math.abs(seen.at(-1)) < 3);
  const slow = atBell(500, 'adventure');
  const fast = atBell(500);
  steps(slow.run, 40);
  steps(fast.run, 30);
  assert.ok(Math.abs(slow.b.phase - fast.b.phase) < 1e-6 && ADVENTURE.enemySpeed === 0.75);
});

test('a spell from the ground stops a bell where it is, and it starts again from there', () => {
  const { run, b } = atBell();
  steps(run, 40, { wandPressed: true });
  assert.ok(b.frozen > 0);
  const { x, y, phase } = b;
  steps(run, 60 * (BELL.freeze - 1));
  assert.deepEqual([b.x, b.y, b.phase], [x, y, phase]);
  steps(run, 90);
  assert.equal(b.frozen, 0);
  assert.notEqual(b.x, x);
});

test('another spell keeps a bell frozen instead of breaking it, and a blast lasts longer', () => {
  const { run, b } = atBell();
  steps(run, 40, { wandPressed: true });
  steps(run, 60);
  steps(run, 40, { wandPressed: true });
  assert.ok(b.frozen > BELL.freeze - 0.7);
  assert.equal(run.bells.length, run.level.bells.length);
  const big = atBell();
  steps(big.run, 55, { blast: true });
  Object.assign(big.b, bellAt(big.run.level.bells[0], 0), { phase: 0 });
  steps(big.run, 40);
  assert.ok(big.b.frozen > BELL.blast - 1);
});

test('a frozen bell holds her up and puts the snowflake above it in reach', () => {
  const { run, b, p } = atBell();
  b.frozen = 4;
  above(run, b, 20);
  steps(run, 60);
  assert.ok(p.grounded && p.perched && Math.abs(p.y + p.h - b.y) < 0.01);
  steps(run, 60, { jump: true });
  assert.ok(run.taken.size === 1);
});

test('landing on a moving bell bounces her, and running into it knocks her back without costing a heart', () => {
  const { run, b, p } = atBell();
  above(run, b, 10);
  let rang = 0;
  let up = 0;
  steps(run, 20, none, () => { rang += run.events.filter((e) => e.type === 'ring').length; run.events.length = 0; up = Math.min(up, p.vy); });
  assert.equal(rang, 1);
  assert.ok(up < -BELL.bounce * 0.9);
  assert.equal(p.hearts, 3);
  // Coming the other way, so they meet.
  const walk = atBell(30);
  walk.b.phase = Math.PI;
  steps(walk.run, 40, { right: true });
  assert.ok(walk.p.hearts === 3 && walk.p.invulnerable > 0);
  const safe = atBell(30, 'adventure');
  safe.b.phase = Math.PI;
  steps(safe.run, 40, { right: true });
  assert.equal(safe.p.hearts, 3);
});

test('a smash rings a frozen bell without breaking it, and she can walk past one', () => {
  const { run, b, p } = atBell();
  b.frozen = 4;
  above(run, b, 40);
  run.step({ ...none, downPressed: true }, 1 / 60);
  const heard = [];
  steps(run, 40, none, () => { heard.push(...run.events.map((e) => e.type)); run.events.length = 0; });
  assert.ok(heard.includes('ring') && heard.includes('thud'));
  assert.ok(p.perched && b.frozen > 0);
  const past = atBell(20);
  past.b.frozen = 4;
  steps(past.run, 60, { right: true });
  assert.ok(past.p.x > past.b.x + past.b.w && past.p.hearts === 3);
});

test('every bell can be frozen from where she stands and is high enough to be a step', () => {
  const { bells } = buildLevel('tower');
  assert.ok(bells.length >= 8);
  for (const [i, spec] of bells.entries()) {
    const run = empty();
    let floor = null;
    // The nearest ground on her way in: under the bell, or the edge of the gap before it.
    for (let x = spec.x; x > spec.x - 110 && floor === null; x -= 4) for (let y = spec.y + spec.long + 10; y < spec.y + spec.long + 60; y += 2) if (solidAt(run.level, x, y) || tileAt(run.level, Math.floor(x / TILE), Math.floor(y / TILE))) { floor = Math.floor(y / TILE) * TILE; break; }
    const before = bells[i - 1];
    if (before && Math.abs(spec.x - before.x) < 6 * TILE && Math.abs(spec.y - before.y) < 40) {
      // Reached from the bell before it, not from the ground.
      const rise = before.y - spec.y;
      assert.ok(rise > 0 && rise < 40, `bell ${i} is ${rise} px above the last one`);
      continue;
    }
    assert.ok(floor !== null, `bell ${i} has nowhere to stand before it`);
    const low = floor - spec.y - spec.long;
    assert.ok(low >= 24 && low <= 43, `bell ${i} is ${low} px up`);
  }
});

test('a spell cast at any moment stops the first bell more often than not', () => {
  let hits = 0;
  for (let i = 0; i < 40; i++) {
    const { run, b } = atBell(60);
    b.phase = (i / 40) * Math.PI * 2;
    steps(run, 40, { wandPressed: true });
    if (b.frozen > 0) hits++;
  }
  assert.ok(hits > 20, `${hits} of 40`);
});

test('wherever a bell stops, it is a way across its gap', () => {
  const level = buildLevel('tower');
  const gaps = level.bells.filter((b) => level.mist.some((m) => b.x > m.x && b.x < m.x + m.w));
  assert.equal(gaps.length, 4);
  // Never two in a row with nowhere to stand between them.
  for (const [i, b] of gaps.entries()) if (i) assert.ok(b.x - gaps[i - 1].x > 10 * TILE);
  for (const spec of gaps) {
    const i = level.bells.indexOf(spec);
    const top = spec.y + spec.long;
    let edge = Math.floor(spec.x / TILE);
    while (!solidAt(level, edge * TILE + 8, top + 40)) edge--;
    for (let k = 0; k < 24; k++) {
      let across = 0;
      // Jump from somewhere near the edge, then from somewhere on the bell.
      for (let from = 0; from <= 40; from += 4) for (const ride of [0, 5, 10, 15]) {
        const run = empty();
        const b = run.bells[i];
        Object.assign(b, bellAt(spec, (k / 24) * Math.PI * 2), { frozen: BELL.freeze });
        const floor = Math.floor((top + 40) / TILE) * TILE;
        Object.assign(run.player, { x: (edge + 1) * TILE - 4 - from, y: floor - 20, grounded: true, vx: 0 });
        let on = 0;
        for (let n = 0; n < 150; n++) {
          const p = run.player;
          if (p.perched) on++;
          const go = n === 0 || on === ride + 1;
          const aim = on ? true : p.x + 5 < b.x + b.w / 2;
          run.step({ ...none, right: aim && !(on && on <= ride), jump: true, jumpPressed: go }, 1 / 60);
          if (run.player.hearts < 3) break;
          if (on && run.player.grounded && !run.player.perched && run.player.x > spec.x + 20) { across++; break; }
        }
      }
      assert.ok(across >= 3, `bell ${i} stopped at ${k}/24 gives ${across} ways across`);
    }
  }
});

test('the bell keeper is too tall to jump, and the clapper is the way over', () => {
  const run = empty();
  run.bells = [];
  const { keeper } = run.level;
  assert.equal(tileAt(run.level, Math.floor(keeper.x / TILE), keeper.y / TILE - 1), KEEPER);
  Object.assign(run.player, { x: keeper.x - 60, y: keeper.y - 20 });
  for (let i = 0; i < 6; i++) steps(run, 60, { right: true, jump: true });
  assert.ok(run.player.x < keeper.x - 24);
  assert.equal(run.phase, 'running');
  const last = buildLevel('tower').bells.at(-1);
  assert.ok(last.clapper && last.x < keeper.x);
  // It never swings into the sleeper.
  assert.ok(bellAt(last, Math.PI / 2).x + BELL.clapperW <= keeper.x - 24);
});

test('a hedgehog curls up, then rolls', () => {
  const run = new Run(buildLevel('tower'));
  const e = run.enemies.find((x) => x.kind === 'hedgehog');
  run.enemies = [e];
  const seen = [];
  steps(run, 500, none, () => {
    Object.assign(run.player, { x: e.homeX - 60, y: e.homeY + e.h - 20, vx: 0, vy: 0, invulnerable: 9 });
    if (seen.at(-1) !== e.mode) seen.push(e.mode);
  });
  assert.deepEqual(seen.slice(0, 4), ['walk', 'warn', 'charge', 'walk']);
  for (const id of ['trail', 'sea', 'peak']) assert.ok(!buildLevel(id).enemies.some((x) => x.kind === 'hedgehog'));
});

test('the first bell asks for the wand once', () => {
  const { run } = atBell();
  const cues = new Cues();
  cues.update(run);
  assert.equal(cues.now, 'bell');
  steps(run, 40, { wandPressed: true }, () => { cues.update(run); run.events.length = 0; });
  assert.equal(cues.now, null);
});

const { chunk, moves } = JSON.parse(readFileSync(new URL('route-tower.json', import.meta.url)));
/** Plays the recorded run. */
function replay(each = () => {}) {
  const run = new Run(buildLevel('tower'));
  let before = 0;
  for (const ch of moves) {
    const m = parseInt(ch, 16);
    for (let i = 0; i < chunk && run.phase === 'running'; i++) {
      run.step({ left: (m & 3) === 0, right: (m & 3) === 2, jump: !!(m & 4), jumpPressed: i === 0 && !!(m & 4) && !(before & 4), wandPressed: i === 0 && !!(m & 8) }, 1 / 60);
      each(run);
      run.events.length = 0;
    }
    before = m;
  }
  return run;
}

test('a full run on foot can collect all 50 snowflakes and ring the bell', () => {
  const run = replay();
  assert.equal(run.taken.size, 50, 'if the level changed, run find-route.mjs tower again');
  assert.equal(run.player.hearts, 3);
  steps(run, 600);
  assert.equal(run.phase, 'won');
});

for (const kind of KINDS) test(`${kind}: follows her up the tower`, () => {
  const alone = replay();
  let pet;
  let far = 0;
  const run = replay((r) => {
    if (!pet) (pet = new Sidekick(kind, r.level)).place(r.player);
    pet.update(r.player, 1 / 60, r.floes);
    far = Math.max(far, Math.hypot(pet.x - r.player.x - 5, pet.feet - r.player.y - 20));
    if (!pet.flies) assert.ok(!solidAt(r.level, pet.x, pet.feet - 4), `inside a wall at ${pet.x / 16}`);
  });
  assert.ok(far < 110, `fell ${far} px behind`);
  assert.deepEqual([run.score, run.time], [alone.score, alone.time]);
});

test('finishing the third level opens the fourth, and finishing the second does not', () => {
  const store = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
  const boards = (s, id) => Object.values(SCORE_KEYS[id]).map((k) => new Scores(() => s, k));
  const s = store();
  const done = { score: 9, flakes: 1, seconds: 100, completed: true, at: '2026-12-26T00:00:00.000Z' };
  boards(s, 'sea')[0].add(done);
  assert.equal(levelOpen(() => s, 'tower', boards(s, 'peak')), false);
  boards(s, 'peak')[1].add(done);
  assert.equal(levelOpen(() => s, 'tower', boards(s, 'peak')), true);
  const t = store();
  openLevel(() => t, 'tower');
  assert.equal(levelOpen(() => t, 'tower', boards(t, 'peak')), true);
  assert.equal(levelOpen(() => t, 'peak', boards(t, 'sea')), false);
});
