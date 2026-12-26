import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ADVENTURE, FALL, TILE, WHEEL } from '../../../games/frostbound/js/config.js';
import { Cues } from '../../../games/frostbound/js/cues.js';
import { buildLevel, LEVELS } from '../../../games/frostbound/js/level.js';
import { solidAt } from '../../../games/frostbound/js/physics.js';
import { KINDS, Sidekick } from '../../../games/frostbound/js/sidekick.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { levelOpen, openLevel, SCORE_KEYS, Scores } from '../../../games/frostbound/js/storage.js';

const none = { left: false, right: false, jump: false, jumpPressed: false, wandPressed: false };
const steps = (run, n, c = none, each = () => {}) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...c, jumpPressed: !!c.jump && i === 0, wandPressed: !!c.wandPressed && i === 0 }, 1 / 60); each(run); } };
const empty = (mode) => {
  const run = new Run(buildLevel('mill'), mode);
  run.enemies = [];
  return run;
};
/** The ground or bank a waterfall is climbed from. */
const bank = (level, f) => {
  let x = f.x - 1;
  while (!solidAt(level, x, f.steps[0].y + 34)) x--;
  let y = f.steps[0].y;
  while (!solidAt(level, x, y)) y++;
  return { x: Math.floor(x / TILE + 1) * TILE, y };
};
const at = (run, i, dx = 60) => {
  const f = run.level.falls[i];
  const b = bank(run.level, f);
  Object.assign(run.player, { x: Math.min(b.x - 10, f.x - dx), y: b.y - 20, vx: 0, vy: 0, grounded: true });
  return { f, p: run.player, bank: b };
};

test('only the mill has waterfalls and wheels', () => {
  for (const id of LEVELS) {
    assert.equal(buildLevel(id).falls.length > 0, id === 'mill');
    assert.equal(buildLevel(id).wheels.length > 0, id === 'mill');
  }
});

test('a running waterfall holds nobody up, and a frozen one does until it thaws', () => {
  const run = empty();
  const { f, p } = at(run, 0);
  const s = f.steps[1];
  const drop = () => Object.assign(p, { x: s.x + 8, y: s.y - 40, vx: 0, vy: 0, grounded: false });
  drop();
  steps(run, 60);
  assert.ok(p.grounded && p.y + 20 > s.y + 20);
  run.falls[0] = 3;
  drop();
  steps(run, 60);
  assert.ok(p.perched && p.y + 20 === s.y);
  steps(run, 150);
  assert.ok(!p.perched && p.hearts === 3 && p.y + 20 > s.y + 20);
});

test('one spell freezes a waterfall, another starts the time again, and a blast lasts longer', () => {
  const run = empty();
  at(run, 0);
  steps(run, 40, { wandPressed: true });
  assert.ok(run.falls[0] > FALL.freeze - 0.7);
  steps(run, 120);
  steps(run, 40, { wandPressed: true });
  assert.ok(run.falls[0] > FALL.freeze - 0.7);
  const heard = [];
  run.events.length = 0;
  steps(run, 60, { blast: true });
  steps(run, 60, none, () => { heard.push(...run.events.filter((e) => e.type === 'freeze')); run.events.length = 0; });
  assert.ok(run.falls[0] > FALL.blast - 1.2);
  assert.equal(heard.length, 1);
});

test('every step is a short hop from the one before, all the way up', () => {
  const run = empty();
  for (const [i, f] of run.level.falls.entries()) {
    const b = bank(run.level, f);
    let feet = b.y;
    let edge = b.x;
    for (const s of f.steps) {
      assert.ok(feet - s.y <= 26, `fall ${i} rises ${feet - s.y}`);
      assert.ok(s.x - edge <= 1.6 * TILE, `fall ${i} has a gap of ${s.x - edge}`);
      assert.ok(s.w >= 32);
      [feet, edge] = [s.y, s.x + s.w];
    }
    let x = edge + 1;
    while (!solidAt(run.level, x, feet + 34)) x++;
    let top = feet + 34;
    while (solidAt(run.level, x, top)) top--;
    assert.ok(feet - top <= 26 && x - edge <= 1.6 * TILE + 2, `fall ${i} ends ${feet - top} px below its ledge`);
  }
});

test('there is time to climb every waterfall while stopping for a second and a half on each step', () => {
  for (const mode of ['classic', 'adventure']) for (let i = 0; i < buildLevel('mill').falls.length; i++) {
    const run = empty(mode);
    const { f, p } = at(run, i, 88);
    steps(run, 40, { wandPressed: true });
    assert.ok(run.falls[i] > 0, `fall ${i} missed`);
    const goals = [...f.steps.map((s) => s.x + s.w / 2), f.x + f.w + 30];
    for (const [n, goal] of goals.entries()) {
      // Walk up to the edge before jumping.
      const from = n ? f.steps[n - 1].x + f.steps[n - 1].w - 8 : Math.max(f.steps[0].x - 14, 0);
      const b = bank(run.level, f);
      const edge = n ? from : Math.min(from, b.x - 4);
      for (let k = 0; k < 200 && p.x + 5 < edge; k++) run.step({ ...none, right: true }, 1 / 60);
      for (let k = 0; k < 90 && (k < 5 || !p.grounded); k++) run.step({ ...none, right: p.x + 5 < goal, jump: true, jumpPressed: k === 0 }, 1 / 60);
      steps(run, 90);
      assert.ok(p.grounded && p.hearts === 3, `fall ${i}, step ${n}`);
    }
    assert.ok(p.x + 5 > f.x + f.w && !p.perched, `fall ${i} not climbed`);
    assert.ok(run.falls[i] > 1, `only ${run.falls[i]} s left on fall ${i}`);
  }
});

test('missing a step over water costs one heart and goes back to a lantern', () => {
  const run = empty();
  const { f, p } = at(run, 1);
  run.checkpoint = 0;
  Object.assign(p, { x: f.x + 10, y: f.steps[0].y - 30, grounded: false });
  steps(run, 120);
  assert.equal(run.player.hearts, 2);
  assert.equal(run.player.x + 5, run.level.checkpoints[0].x);
  const safe = empty('adventure');
  Object.assign(safe.player, { x: f.x + 10, y: f.steps[0].y - 30, grounded: false });
  steps(safe, 120);
  assert.equal(safe.player.hearts, 3);
});

test('a wheel carries her round, and a spell stops it for a moment', () => {
  const run = empty();
  const w = run.level.wheels[0];
  const i = run.level.floes.findIndex((f) => f.wheel === 0);
  const b = run.floes[i];
  Object.assign(run.player, { x: b.x + 9, y: b.y - 24, vx: 0, vy: 0, grounded: false });
  let top = 1e9;
  steps(run, 60 * 6, none, () => { if (run.player.floe === i) top = Math.min(top, run.player.y + 20); });
  assert.equal(run.player.floe, i);
  assert.ok(Math.abs(top - (w.y - WHEEL.r)) < 1);
  assert.ok(run.player.x > w.x);
  run.wheels[0] = 1;
  const { x, y } = b;
  steps(run, 50);
  assert.deepEqual([b.x, b.y], [x, y]);
  steps(run, 60);
  assert.notEqual(b.x, x);
  const slow = empty('adventure');
  const fast = empty();
  steps(slow, 40);
  steps(fast, 30);
  assert.ok(Math.abs(slow.floes[i].phase - fast.floes[i].phase) < 1e-6 && ADVENTURE.enemySpeed === 0.75);
});

test('hopping on whenever a board comes by gets her off the far side of each wheel', () => {
  for (const mode of ['classic', 'adventure']) for (const [n, w] of buildLevel('mill').wheels.entries()) for (let start = 0; start < 6; start++) {
    const run = empty(mode);
    const p = run.player;
    const mine = run.floes.filter((_, i) => run.level.floes[i].wheel === n);
    const bankX = n ? 172 * TILE - 12 : w.x - WHEEL.r - 24;
    const feet = n ? w.y + 12 : w.foot;
    Object.assign(p, { x: bankX, y: feet - 20, vx: 0, vy: 0, grounded: true });
    const across = w.x + 4 * TILE;
    let held = false;
    let aim = null;
    for (let k = 0; k < 60 * 40 && run.player === p && !(p.grounded && p.floe < 0 && p.x > across); k++) {
      let c = none;
      if (k < start * 40) c = none;
      else if (p.floe >= 0) {
        // Ride to the top, then walk off the right end and jump.
        const f = run.floes[p.floe];
        aim = null;
        if (p.x + 5 > w.x + 6) c = { right: true, jump: p.x + 10 > f.x + f.w - 6 };
      } else if (p.x > w.x) c = { right: true, jump: true };
      else if (!p.grounded) c = { right: !!aim && p.x + 5 < aim.x + aim.w / 2, jump: true };
      else if (p.x < bankX - 2) c = { right: true };
      else {
        aim = mine.find((f) => f.x + f.w / 2 < w.x - 24 && f.y > feet - 30 && f.y < feet + 4 && Math.cos(f.phase) > 0);
        c = { right: !!aim, jump: !!aim };
      }
      run.step({ ...none, ...c, jumpPressed: !!c.jump && !held }, 1 / 60);
      held = !!c.jump;
    }
    assert.ok(run.player === p && p.x > across && p.hearts === 3, `wheel ${n}, ${mode}, start ${start}: ${p.x / TILE}`);
  }
});

test('the first waterfall asks for the wand once', () => {
  const run = empty();
  const cues = new Cues();
  cues.update(run);
  assert.equal(cues.now, null);
  at(run, 0);
  cues.update(run);
  assert.equal(cues.now, 'fall');
  steps(run, 40, { wandPressed: true }, () => cues.update(run));
  assert.equal(cues.now, null);
});

const { chunk, moves } = JSON.parse(readFileSync(new URL('route-mill.json', import.meta.url)));
/** Plays the recorded run. */
function replay(each = () => {}) {
  const run = new Run(buildLevel('mill'));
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

test('a full run on foot can collect all 50 snowflakes and start the mill', () => {
  const run = replay();
  assert.equal(run.taken.size, 50, 'if the level changed, run find-route.mjs mill again');
  assert.equal(run.player.hearts, 3);
  steps(run, 600);
  assert.equal(run.phase, 'won');
});

for (const kind of KINDS) test(`${kind}: follows her to the mill`, () => {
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

test('finishing the fourth level opens the fifth, and finishing the third does not', () => {
  const store = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
  const boards = (s, id) => Object.values(SCORE_KEYS[id]).map((k) => new Scores(() => s, k));
  const s = store();
  const done = { score: 9, flakes: 1, seconds: 100, completed: true, at: '2026-12-26T00:00:00.000Z' };
  boards(s, 'peak')[0].add(done);
  assert.equal(levelOpen(() => s, 'mill', boards(s, 'tower')), false);
  boards(s, 'tower')[1].add(done);
  assert.equal(levelOpen(() => s, 'mill', boards(s, 'tower')), true);
  const t = store();
  openLevel(() => t, 'mill');
  assert.equal(levelOpen(() => t, 'mill', boards(t, 'tower')), true);
});
