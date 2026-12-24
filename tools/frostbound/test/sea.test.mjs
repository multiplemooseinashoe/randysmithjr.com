import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { floorAt, solidAt } from '../../../games/frostbound/js/physics.js';
import { KINDS, Sidekick } from '../../../games/frostbound/js/sidekick.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { Cues } from '../../../games/frostbound/js/cues.js';
import { openSecondLevel, SCORE_KEYS, Scores, secondLevelOpen } from '../../../games/frostbound/js/storage.js';

const none = { left: false, right: false, jump: false, jumpPressed: false, wandPressed: false };
const steps = (run, n, c = none, each = () => {}) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...c, jumpPressed: !!c.jump && i === 0 }, 1 / 60); each(run); } };
/** Standing in the middle of floating block `i`, with nobody around. */
const aboard = (i, mode) => {
  const run = new Run(buildLevel('sea'), mode);
  run.enemies = [];
  const f = run.floes[i];
  Object.assign(run.player, { x: f.x + f.w / 2 - 5, y: f.y - 20, floe: i });
  return { run, f, p: run.player };
};

test('the blocks stay out of the ground and above the water all the way up and down', () => {
  const level = buildLevel('sea');
  assert.ok(level.floes.length > 15);
  for (const f of level.floes) {
    const [top, low] = [f.y - f.rise, f.y + f.rise + 3];
    assert.ok(low < level.sea - 4, `block at ${f.x / 16} goes under`);
    for (let x = f.x; x < f.x + f.w; x += 4) for (let y = top - 20; y < level.sea; y += 8) assert.ok(!solidAt(level, x, y), `block at ${f.x / 16} runs into something`);
  }
});

test('a floating block carries her up and down, and she can walk and jump on it', () => {
  for (const mode of ['classic', 'adventure']) {
    const { run, f, p } = aboard(5, mode);
    const seen = [];
    steps(run, 400, none, () => {
      assert.ok(p.grounded && p.floe === 5 && !p.onIce);
      assert.ok(Math.abs(p.y + 20 - f.y) < 0.01);
      seen.push(f.y);
    });
    assert.ok(Math.max(...seen) - Math.min(...seen) > 30, 'it moves a good way');
    const { x, stride } = p;
    steps(run, 10, { right: true });
    assert.ok(p.x > x && p.stride > stride && p.grounded);
    steps(run, 5, { jump: true });
    assert.ok(!p.grounded && p.floe === -1 && p.vy < 0);
    steps(run, 90);
    assert.equal(p.floe, 5, 'lands on it again');
  }
});

test('the first high snowflake is in reach from the top of its block, not from the bottom', () => {
  const reach = (wait) => {
    const { run, f } = aboard(0);
    const flake = run.level.flakes.find((s) => s.x === 25 * 16 + 8 && s.y === 8 * 16 + 8);
    steps(run, 400);
    for (let i = 0; i < 600 && !wait(f); i++) steps(run, 1);
    steps(run, 40, { jump: true });
    return run.taken.has(flake.id);
  };
  assert.ok(reach((f) => f.y < 205), 'top');
  assert.ok(!reach((f) => f.y > 225), 'bottom');
});

test('the shallow water on the shore is harmless, and the deep water costs a heart', () => {
  const run = new Run(buildLevel('sea'));
  run.enemies = [];
  Object.assign(run.player, { x: 27.3 * 16, y: 14 * 16 });
  steps(run, 60);
  assert.ok(run.player.grounded && run.player.hearts === 3);
  run.checkpoint = 0;
  Object.assign(run.player, { x: 48.4 * 16, y: 12 * 16, vy: 0, grounded: false });
  const heard = [];
  steps(run, 60, none, () => { heard.push(...run.events.map((e) => e.type)); run.events.length = 0; });
  assert.ok(heard.includes('splash') && heard.includes('respawn'));
  assert.equal(run.player.hearts, 2);
  assert.equal(run.player.floe, -1);
  assert.ok(Math.abs(run.player.x - run.level.checkpoints[0].x) < 10);
});

test('an icicle over the water breaks on a block or sinks, and grows back', () => {
  const run = new Run(buildLevel('sea'));
  run.enemies = [];
  run.player.x = 158 * 16;
  run.player.y = 14 * 16 - 20;
  for (const i of run.icicles) i.state = 'falling';
  steps(run, 120);
  for (const i of run.icicles) assert.equal(i.state, 'gone', `icicle at ${i.x / 16}`);
  steps(run, 240);
  for (const i of run.icicles) assert.equal(i.state, 'hanging');
});

const { chunk, moves } = JSON.parse(readFileSync(new URL('route-sea.json', import.meta.url)));
/** Plays the recorded run. */
function replay(each = () => {}) {
  const run = new Run(buildLevel('sea'));
  const cues = new Cues();
  let before = 0;
  for (const ch of moves) {
    const m = parseInt(ch, 16);
    for (let i = 0; i < chunk && run.phase === 'running'; i++) {
      run.step({ left: (m & 3) === 0, right: (m & 3) === 2, jump: !!(m & 4), jumpPressed: i === 0 && !!(m & 4) && !(before & 4), wandPressed: i === 0 && !!(m & 8) }, 1 / 60);
      cues.update(run);
      assert.equal(cues.now, null, 'only the first level teaches');
      each(run);
      run.events.length = 0;
    }
    before = m;
  }
  return run;
}

test('walruses took the trolls\' places, and one rears up before it slides', () => {
  const level = buildLevel('sea');
  assert.deepEqual([...new Set(level.enemies.map((e) => e.kind))].sort(), ['bear', 'penguin', 'sprite', 'walrus']);
  assert.equal(level.enemies.filter((e) => e.kind === 'walrus').length, 4);
  for (const [i, spawn] of level.enemies.entries()) {
    if (spawn.kind !== 'walrus') continue;
    const run = new Run(buildLevel('sea'));
    const e = run.enemies[i];
    run.enemies = [e];
    const seen = [];
    const p = run.player;
    steps(run, 900, none, () => {
      Object.assign(p, { x: e.homeX + 40, y: e.homeY + e.h - 20, vx: 0, vy: 0, invulnerable: 9 });
      if (seen.at(-1) !== e.mode) seen.push(e.mode);
      assert.ok(floorAt(run.level, e.x + e.w / 2, e.y + e.h + 2), 'stays on its ledge');
    });
    assert.deepEqual(seen.slice(0, 4), ['walk', 'warn', 'charge', 'walk']);
  }
});

test('a frozen walrus can be shattered, stood on or smashed', () => {
  const at = (drop) => {
    const run = new Run(buildLevel('sea'));
    const e = run.enemies.find((x) => x.kind === 'walrus');
    run.enemies = [e];
    e.frozen = 4;
    Object.assign(run.player, { x: e.x + 4, y: e.y - 50, grounded: false });
    run.step({ ...none, downPressed: drop }, 1 / 60);
    steps(run, 45);
    return { run, e };
  };
  assert.ok(at(false).run.player.perched);
  const { run, e } = at(true);
  assert.ok(!e.alive);
  assert.equal(run.score, 200);
});

test('a full run can collect all 50 snowflakes and reach the lighthouse', () => {
  const run = replay();
  assert.equal(run.taken.size, 50, 'if the level changed, run find-route.mjs sea again');
  assert.equal(run.player.hearts, 3);
  steps(run, 600);
  assert.equal(run.phase, 'won');
});

for (const kind of KINDS) test(`${kind}: follows her over the floating ice`, () => {
  const alone = replay();
  let pet;
  let far = 0;
  let rode = 0;
  let last;
  const run = replay((r) => {
    if (!pet) (pet = new Sidekick(kind, r.level)).place(r.player);
    pet.update(r.player, 1 / 60, r.floes);
    far = Math.max(far, Math.hypot(pet.x - r.player.x - 5, pet.feet - r.player.y - 20));
    if (last) assert.ok(Math.abs(pet.feet - last) < 8, `skipped ${pet.feet - last} px at ${pet.x / 16}`);
    last = pet.feet;
    if (pet.flies) return;
    assert.ok(!solidAt(r.level, pet.x, pet.feet - 4), `inside a wall at ${pet.x / 16}`);
    if (!pet.grounded) return;
    const block = r.floes.some((f) => pet.x > f.x - 6 && pet.x < f.x + f.w + 6 && Math.abs(f.y - pet.feet) < 0.5);
    if (block) rode++;
    // It may pass over a frozen creature she climbed, but it never waits on thin air.
    assert.ok(block || pet.moving || pet.idle < 0.5 || [-6, 0, 6].some((d) => floorAt(r.level, pet.x + d, pet.feet + 2)), `standing on air at ${pet.x / 16}, ${pet.feet}`);
  });
  assert.ok(far < 95, `fell ${far} px behind`);
  if (kind !== 'bat') assert.ok(rode > 100);
  assert.deepEqual([run.score, run.time], [alone.score, alone.time]);
});

test('a sidekick waiting on a floating block goes up and down with it', () => {
  const { run, f, p } = aboard(2);
  const pet = new Sidekick('dog', run.level);
  pet.place(p);
  pet.x = f.x + 8;
  steps(run, 300, none, () => pet.update(p, 1 / 60, run.floes));
  assert.ok(pet.grounded && !pet.moving);
  assert.ok(Math.abs(pet.feet - f.y) < 0.01);
});

test('finishing the first level opens the second for good, for earlier winners too', () => {
  const store = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
  const boards = (s) => Object.values(SCORE_KEYS.trail).map((k) => new Scores(() => s, k));
  const entry = (completed) => ({ score: 9, flakes: 1, seconds: 100, completed, at: '2026-12-23T00:00:00.000Z' });
  const s = store();
  assert.equal(secondLevelOpen(() => s, boards(s)), false);
  const [classic, adventure] = boards(s);
  classic.add(entry(false));
  assert.equal(secondLevelOpen(() => s, boards(s)), false, 'trying is not finishing');
  adventure.add(entry(true));
  assert.equal(secondLevelOpen(() => s, boards(s)), true);
  openSecondLevel(() => s);
  adventure.clear();
  assert.equal(secondLevelOpen(() => s, boards(s)), true, 'clearing scores keeps it');
  assert.equal(secondLevelOpen(() => { throw new Error('denied'); }, []), false);
  assert.equal(new Set(Object.values(SCORE_KEYS).flatMap(Object.values)).size, 4);
});
