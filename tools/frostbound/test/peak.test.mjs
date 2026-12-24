import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WIND } from '../../../games/frostbound/js/config.js';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { blowing } from '../../../games/frostbound/js/peak.js';
import { floorAt, solidAt } from '../../../games/frostbound/js/physics.js';
import { KINDS, Sidekick } from '../../../games/frostbound/js/sidekick.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { levelOpen, openLevel, SCORE_KEYS, Scores } from '../../../games/frostbound/js/storage.js';

const none = { left: false, right: false, jump: false, jumpPressed: false, wandPressed: false };
const steps = (run, n, c = none, each = () => {}) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...c, jumpPressed: !!c.jump && i === 0 }, 1 / 60); each(run); } };
/** Nobody around, standing at the foot of wind `i`. */
const inWind = (i, mode) => {
  const run = new Run(buildLevel('peak'), mode);
  run.enemies = [];
  const w = run.level.winds[i];
  Object.assign(run.player, { x: w.x + w.w / 2 - 5, y: w.bottom - 24, vy: 0, grounded: false });
  return { run, w, p: run.player };
};

test('steady wind lifts her to its top and holds her there', () => {
  const { winds } = buildLevel('peak');
  assert.ok(winds.length >= 8);
  for (const [i, wind] of winds.entries()) {
    if (wind.period) continue;
    for (const mode of ['classic', 'adventure']) {
      const { run, w, p } = inWind(i, mode);
      steps(run, 300);
      steps(run, 120, none, () => assert.ok(Math.abs(p.y + p.h - w.top) < 6, `wind ${i}: ${p.y + p.h} instead of ${w.top}`));
      assert.equal(p.hearts, 3);
    }
  }
});

test('from the top of every wind she can steer off to the right onto the next ledge', () => {
  const { winds } = buildLevel('peak');
  for (const [i, wind] of winds.entries()) {
    const { run, w, p } = inWind(i);
    if (wind.period) while (blowing(w, run.time) !== 1 || blowing(w, run.time - 0.1) === 1) run.time += 1 / 60;
    p.y = w.top - p.h;
    let landed = false;
    for (let n = 0; n < 200 && !landed; n++) steps(run, 1, { right: true }, () => { landed = p.grounded && p.x > w.x + w.w - 12; });
    assert.ok(landed && p.hearts === 3, `wind ${i}`);
  }
});

test('gusts blow, stop, and flutter before they start again', () => {
  const gusts = buildLevel('peak').winds.filter((w) => w.period);
  assert.ok(gusts.length);
  for (const w of gusts) {
    const seen = [];
    for (let t = 0; t < w.period * 2; t += 0.02) if (seen.at(-1) !== blowing(w, t)) seen.push(blowing(w, t));
    assert.match(seen.join(), /1,0,0.25,1/);
    const { run, p } = inWind(buildLevel('peak').winds.findIndex((o) => o.x === w.x));
    let top = Infinity;
    steps(run, 600, none, () => { top = Math.min(top, p.y); });
    assert.ok(top < w.bottom - WIND.ease);
  }
});

test('the cloud in a gap costs a heart and puts her back', () => {
  for (const m of buildLevel('peak').mist) {
    const run = new Run(buildLevel('peak'));
    run.enemies = [];
    run.level.winds = [];
    run.checkpoint = 0;
    const heard = [];
    Object.assign(run.player, { x: m.x + m.w / 2 - 5, y: m.y - 14, vy: 60, grounded: false });
    steps(run, 90, none, () => { heard.push(...run.events.map((e) => e.type)); run.events.length = 0; });
    assert.ok(heard.includes('poof') && heard.includes('respawn'), `gap at ${m.x / 16}`);
    assert.equal(run.player.hearts, 2);
    assert.ok(Math.abs(run.player.x - run.level.checkpoints[0].x) < 10);
  }
});

test('the wolves and owls are new, and only here', () => {
  const kinds = (id) => new Set(buildLevel(id).enemies.map((e) => e.kind));
  const count = (k) => buildLevel('peak').enemies.filter((e) => e.kind === k).length;
  assert.ok(count('wolf') >= 3 && count('owl') >= 3);
  for (const id of ['trail', 'sea']) assert.ok(!kinds(id).has('wolf') && !kinds(id).has('owl'));
});

test('a wolf crouches, leaps, and comes down on its own ledge', () => {
  for (const [i, spawn] of buildLevel('peak').enemies.entries()) {
    if (spawn.kind !== 'wolf') continue;
    for (const side of [-60, 60]) {
      const run = new Run(buildLevel('peak'));
      const e = run.enemies[i];
      run.enemies = [e];
      const seen = [];
      let up = 0;
      steps(run, 900, none, () => {
        Object.assign(run.player, { x: e.homeX + side, y: e.homeY + e.h - 20, vx: 0, vy: 0, invulnerable: 9 });
        if (seen.at(-1) !== e.mode) seen.push(e.mode);
        up = Math.max(up, e.homeY - e.y);
        if (e.grounded) assert.ok(Math.abs(e.y - e.homeY) < 1 && floorAt(run.level, e.x + e.w / 2, e.y + e.h + 2), 'stays on its ledge');
      });
      assert.deepEqual(seen.slice(0, 4), ['walk', 'warn', 'charge', 'walk']);
      assert.ok(up > 20, 'it really leaps');
    }
  }
});

test('an owl warns, swoops to her height, and goes back up', () => {
  for (const [i, spawn] of buildLevel('peak').enemies.entries()) {
    if (spawn.kind !== 'owl') continue;
    const run = new Run(buildLevel('peak'));
    const e = run.enemies[i];
    run.enemies = [e];
    const seen = [];
    let ground = e.homeY;
    while (!solidAt(run.level, e.homeX, ground)) ground++;
    let low = 0;
    steps(run, 900, none, () => {
      Object.assign(run.player, { x: e.homeX - 5, y: ground - 20, vx: 0, vy: 0, invulnerable: 9 });
      if (seen.at(-1) !== e.mode) seen.push(e.mode);
      low = Math.max(low, e.y + e.h);
      assert.ok(!solidAt(run.level, e.x + e.w / 2, e.y + e.h - 1), 'stays out of the ground');
    });
    assert.deepEqual(seen.slice(0, 5), ['walk', 'warn', 'charge', 'walk', 'warn']);
    assert.ok(low > ground - 16, `gets down to ${ground - low} px above the ground`);
  }
});

test('frozen wolves and owls can be stood on or smashed, and an owl thaws back into the air', () => {
  for (const kind of ['wolf', 'owl']) {
    const at = (drop) => {
      const run = new Run(buildLevel('peak'));
      const e = run.enemies.find((x) => x.kind === kind);
      run.enemies = [e];
      e.frozen = 5;
      steps(run, 60);
      Object.assign(run.player, { x: e.x + e.w / 2 - 5, y: e.y - 50, vy: 0, grounded: false });
      run.step({ ...none, downPressed: drop }, 1 / 60);
      steps(run, 45);
      return { run, e };
    };
    const { run, e } = at(false);
    assert.ok(run.player.perched, kind);
    run.player.x = 20;
    steps(run, 500);
    assert.ok(e.alive && e.frozen === 0);
    if (kind === 'owl') assert.ok(Math.abs(e.y - e.homeY) < 6);
    assert.ok(!at(true).e.alive);
  }
});

const { chunk, moves } = JSON.parse(readFileSync(new URL('route-peak.json', import.meta.url)));
/** Plays the recorded run. */
function replay(each = () => {}) {
  const run = new Run(buildLevel('peak'));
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

test('a full run can collect all 50 snowflakes and reach the observatory', () => {
  const run = replay();
  assert.equal(run.taken.size, 50, 'if the level changed, run find-route.mjs peak again');
  assert.equal(run.player.hearts, 3);
  steps(run, 600);
  assert.equal(run.phase, 'won');
});

for (const kind of KINDS) test(`${kind}: follows her up the wind`, () => {
  const alone = replay();
  let pet;
  let far = 0;
  let last;
  const run = replay((r) => {
    if (!pet) (pet = new Sidekick(kind, r.level)).place(r.player);
    pet.update(r.player, 1 / 60, r.floes);
    far = Math.max(far, Math.hypot(pet.x - r.player.x - 5, pet.feet - r.player.y - 20));
    if (last) assert.ok(Math.abs(pet.feet - last) < 9, `skipped ${pet.feet - last} px at ${pet.x / 16}`);
    last = pet.feet;
    if (!pet.flies) assert.ok(!solidAt(r.level, pet.x, pet.feet - 4), `inside a wall at ${pet.x / 16}`);
  });
  assert.ok(far < 110, `fell ${far} px behind`);
  assert.deepEqual([run.score, run.time], [alone.score, alone.time]);
});

test('finishing the second level opens the third, and finishing the first does not', () => {
  const store = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
  const boards = (s, id) => Object.values(SCORE_KEYS[id]).map((k) => new Scores(() => s, k));
  const s = store();
  const done = { score: 9, flakes: 1, seconds: 100, completed: true, at: '2026-12-24T00:00:00.000Z' };
  boards(s, 'trail')[0].add(done);
  assert.equal(levelOpen(() => s, 'peak', boards(s, 'sea')), false);
  boards(s, 'sea')[1].add(done);
  assert.equal(levelOpen(() => s, 'peak', boards(s, 'sea')), true);
  const t = store();
  openLevel(() => t, 'peak');
  assert.equal(levelOpen(() => t, 'peak', boards(t, 'sea')), true);
  assert.equal(levelOpen(() => t, 'sea', boards(t, 'trail')), false);
});
