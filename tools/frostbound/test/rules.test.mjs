import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { SCORE_KEYS, Scores } from '../../../games/frostbound/js/storage.js';
import { Cues } from '../../../games/frostbound/js/cues.js';
import { createBot, play } from './bot.mjs';

const none = { left: false, right: false, jump: false, jumpPressed: false, wandPressed: false };
const steps = (run, n, c = none) => { for (let i = 0; i < n; i++) run.step({ ...none, ...c }, 1 / 60); };
const near = (kind, dx = -40) => {
  const run = new Run(buildLevel());
  const e = run.enemies.find((x) => x.kind === kind);
  run.enemies = [e];
  for (const f of run.level.flakes) run.taken.add(f.id);
  run.player.x = e.x + dx;
  run.player.y = e.homeY + e.h - 20;
  return { run, e, p: run.player };
};

test('a tap jumps lower than a hold', () => {
  const peak = (hold) => {
    const run = new Run(buildLevel());
    let top = 1e9;
    for (let i = 0; i < 60; i++) {
      run.step({ ...none, jump: i < hold, jumpPressed: i === 0 }, 1 / 60);
      top = Math.min(top, run.player.y);
    }
    return 14 * 16 - 20 - top;
  };
  assert.ok(peak(3) < 20, `tap ${peak(3)}`);
  assert.ok(peak(60) > 36, `hold ${peak(60)}`);
});

test('coyote time and jump buffering', () => {
  const run = new Run(buildLevel());
  run.player.grounded = false;
  run.player.coyote = 0.1;
  run.player.y -= 30;
  steps(run, 4);
  run.step({ ...none, jump: true, jumpPressed: true }, 1 / 60);
  assert.ok(run.player.vy < -150, 'late jump still counts');
  const b = new Run(buildLevel());
  b.player.y -= 2;
  b.player.grounded = false;
  b.step({ ...none, jump: true, jumpPressed: true }, 1 / 60);
  steps(b, 9, { jump: true });
  assert.ok(b.player.vy < 0, 'early jump is remembered');
});

for (const kind of ['penguin', 'troll', 'bear', 'sprite']) {
  test(`${kind}: freeze, then shatter, scored once`, () => {
    const { run, e, p } = near(kind);
    p.invulnerable = 99;
    p.y = e.y + e.h / 2 - 9;
    p.vy = 0;
    for (let i = 0; i < 90 && !e.frozen; i++) { p.y = e.y + e.h / 2 - 9; p.facing = e.x > p.x ? 1 : -1; run.step({ ...none, wandPressed: true }, 1 / 60); }
    assert.ok(e.frozen > 3.5 && e.alive);
    assert.equal(run.score, 0, 'freezing alone scores nothing');
    for (let i = 0; i < 90 && e.alive; i++) { p.y = e.y + e.h / 2 - 9; run.step({ ...none, wandPressed: true }, 1 / 60); }
    assert.ok(!e.alive);
    assert.equal(run.score, { penguin: 100, troll: 200, bear: 250, sprite: 150 }[kind]);
  });

  test(`${kind}: thaws after four seconds`, () => {
    const { run, e, p } = near(kind, -400);
    p.invulnerable = 99;
    e.frozen = 4;
    steps(run, 236);
    assert.ok(e.frozen > 0 && e.alive);
    steps(run, 8);
    assert.equal(e.frozen, 0);
    assert.ok(run.events.some((x) => x.type === 'thaw'));
  });

  test(`${kind}: stomp defeats and bounces, side contact costs a heart`, () => {
    {
      const { run, e, p } = near(kind, 1);
      p.y = e.y - 26;
      p.vy = 60;
      p.grounded = false;
      let bounced = false;
      for (let i = 0; i < 20; i++) { p.x = e.x; run.step(none, 1 / 60); if (p.vy < -80) bounced = true; }
      assert.ok(!e.alive && bounced);
      assert.equal(p.hearts, 3);
    }
    const { run, e, p } = near(kind, 6);
    if (kind === 'sprite') { p.x -= 200; steps(run, 1); p.x = e.x; p.vy = 0; }
    p.y = e.y + e.h - 20;
    steps(run, 3);
    assert.equal(p.hearts, 2);
    steps(run, 30);
    assert.equal(run.player.hearts, 2, 'invulnerable after a hit');
    const f = near(kind, 6);
    f.e.frozen = 4;
    steps(f.run, 30);
    assert.equal(f.p.hearts, 3, 'frozen enemies are harmless');
  });
}

for (const kind of ['penguin', 'troll', 'bear', 'sprite']) test(`${kind}: a frozen one is a step until it thaws`, () => {
  const { run, e, p } = near(kind, 1);
  e.frozen = 4;
  p.y = e.y - 40;
  p.x = e.x + e.w / 2 - 5;
  p.grounded = false;
  steps(run, 60);
  assert.ok(e.alive && p.perched && p.grounded);
  assert.ok(Math.abs(p.y + 20 - e.y) < 0.01);
  run.step({ ...none, jump: true, jumpPressed: true }, 1 / 60);
  assert.ok(p.vy < -150, 'she can jump from it');
  steps(run, 100);
  assert.ok(p.perched, 'and land on it again');
  p.invulnerable = 9;
  steps(run, 120);
  assert.ok(!p.perched);
});

for (const kind of ['penguin', 'troll', 'bear', 'sprite']) test(`${kind}: pressing down in the air smashes a frozen one, and only a frozen one's ice`, () => {
  const { run, e, p } = near(kind, 1);
  e.frozen = 4;
  p.y = e.y - 50;
  p.x = e.x + e.w / 2 - 5;
  p.grounded = false;
  run.step({ ...none, downPressed: true }, 1 / 60);
  assert.ok(p.smash > 0);
  for (let i = 0; i < 40 && e.alive; i++) steps(run, 1);
  assert.ok(!e.alive && p.vy < 0 && p.smash === 0, 'she breaks it and bounces');
  assert.ok(run.events.some((x) => x.type === 'defeat' && x.shattered));
  assert.equal(run.score, { penguin: 100, troll: 200, bear: 250, sprite: 150 }[kind]);
  assert.equal(p.hearts, 3);
});

test('down does nothing on the ground or on top of the ice, and a smash that misses just lands', () => {
  const { run, e, p } = near('penguin', 1);
  e.frozen = 4;
  p.y = e.y - 20;
  p.x = e.x;
  steps(run, 3);
  assert.ok(p.perched);
  run.step({ ...none, downPressed: true }, 1 / 60);
  steps(run, 20);
  assert.ok(e.alive && p.perched && p.smash === 0);
  const b = new Run(buildLevel());
  b.enemies = [];
  b.step({ ...none, downPressed: true }, 1 / 60);
  assert.equal(b.player.smash, 0);
  b.step({ ...none, jump: true, jumpPressed: true }, 1 / 60);
  steps(b, 15, { jump: true });
  b.step({ ...none, downPressed: true }, 1 / 60);
  steps(b, 40);
  assert.ok(b.player.grounded && b.player.smash === 0 && b.events.some((x) => x.type === 'thud'));
  const { x } = b.player;
  steps(b, 10, { right: true });
  assert.ok(b.player.x > x, 'and she can walk on');
});

test('one press is one spell, so holding the button never shatters what it froze', () => {
  const { run, e } = near('penguin');
  run.player.invulnerable = 99;
  run.step({ ...none, wandPressed: true }, 1 / 60);
  steps(run, 120);
  assert.ok(e.alive && e.frozen > 0);
});

test('shattering one freezes the others close by, and a creature that comes back only pays once', () => {
  const run = new Run(buildLevel());
  const [a, b, c] = run.enemies.filter((e) => e.kind === 'penguin');
  a.returns = true;
  b.x = a.x + 30; b.y = a.y;
  c.x = a.x + 90; c.y = a.y;
  run.player.x = 40;
  a.frozen = 4;
  run.bolts.push({ x: a.x + 2, y: a.y + 5, dir: 1, travelled: 0 });
  steps(run, 1);
  assert.ok(!a.alive && b.frozen > 3 && c.frozen === 0);
  assert.equal(run.score, 100);
  steps(run, 60 * 6 + 5);
  assert.ok(a.alive);
  a.frozen = 4;
  run.bolts.push({ x: a.x + 2, y: a.y + 5, dir: 1, travelled: 0 });
  steps(run, 1);
  assert.ok(!a.alive);
  assert.equal(run.score, 100);
});

test('a creature she needs comes back even if she waits right where it was, and gives her a moment', () => {
  for (const id of new Run(buildLevel()).enemies.filter((e) => e.returns).map((e) => e.id)) for (const dx of [-20, 0, 20]) {
    const run = new Run(buildLevel());
    const e = run.enemies[id];
    run.enemies = run.enemies.filter((x) => x === e);
    run.player.x = e.homeX - 5 + dx;
    run.player.y = e.homeY + e.h - 20;
    run.player.invulnerable = 0;
    e.alive = false;
    e.away = 3;
    steps(run, 60 * 3 + 5);
    assert.ok(e.alive && e.arriving > 0, `${e.kind} at ${dx}`);
    assert.ok(Math.abs(e.x + e.w / 2 - run.player.x - 5) > 16, 'not on top of her');
    steps(run, 45);
    assert.equal(run.player.hearts, 3, 'harmless while it appears');
  }
});

test('hold to charge and let go: one blast freezes everything ahead for longer and breaks nothing', () => {
  const run = new Run(buildLevel());
  const [a, b, c] = run.enemies.filter((e) => e.kind === 'penguin');
  run.enemies = [a, b, c];
  const p = run.player;
  p.x = 24 * 16;
  for (const [e, dx] of [[a, 60], [b, 110], [c, 160]]) Object.assign(e, { x: p.x + dx, y: 14 * 16 - e.h, homeX: p.x + dx, range: 0 });
  p.invulnerable = 99;
  const seen = [];
  const go = (n, x) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...x, wandPressed: !!x.wand && i === 0 }, 1 / 60); seen.push(...run.events.map((e) => e.type)); run.events.length = 0; } };
  go(60, { blast: true });
  assert.ok(!a.frozen && !seen.includes('cast'), 'charging casts nothing');
  assert.deepEqual(seen.filter((t) => t === 'charged'), ['charged']);
  assert.ok(!seen.includes('blast'));
  go(60, {});
  assert.equal(seen.filter((t) => t === 'blast').length, 1);
  for (const e of [a, b, c]) assert.ok(e.alive && e.frozen > 5, `${e.frozen}`);
  assert.equal(run.score, 0);
  seen.length = 0;
  go(30, { blast: true });
  go(60, {});
  assert.ok(!seen.includes('blast'), 'letting go early does nothing');
});

test('the wand is just the wand: holding it never blasts, and it still fires while a blast charges', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  const seen = [];
  const go = (n, x, press) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...x, wandPressed: press && i === 0 }, 1 / 60); seen.push(...run.events.map((e) => e.type)); run.events.length = 0; } };
  go(120, {}, true);
  assert.deepEqual(seen.filter((t) => t !== 'fizzle'), ['cast']);
  seen.length = 0;
  go(30, { blast: true }, false);
  go(30, { blast: true }, true);
  go(1, {}, true);
  assert.equal(seen.filter((t) => t === 'cast').length, 2);
  assert.equal(seen.filter((t) => t === 'blast').length, 1);
});

test('riding a sidekick: higher jumps, off again on the same button or a hit, and nothing to ride without one', () => {
  const top = (pet, press) => {
    const run = new Run(buildLevel());
    run.enemies = [];
    run.pet = pet;
    if (press) run.step({ ...none, ridePressed: true }, 1 / 60);
    let y = 1e9;
    for (let i = 0; i < 70; i++) { run.step({ ...none, jump: true, jumpPressed: i === 0 }, 1 / 60); y = Math.min(y, run.player.y); }
    return 14 * 16 - 20 - y;
  };
  assert.ok(top(true, true) > 60 && top(true, false) < 46 && top(false, true) < 46);
  const { run, p } = near('penguin', 6);
  run.pet = true;
  p.riding = true;
  steps(run, 3);
  assert.equal(p.hearts, 2);
  assert.ok(!p.riding);
  steps(run, 60);
  run.step({ ...none, ridePressed: true }, 1 / 60);
  assert.ok(run.player.riding);
  run.step({ ...none, ridePressed: true }, 1 / 60);
  assert.ok(!run.player.riding);
});

test('getting hurt loses the charge', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  steps(run, 60, { blast: true });
  run.player.stunned = 0.1;
  steps(run, 30, { blast: true });
  steps(run, 5);
  assert.ok(!run.bolts.some((b) => b.big));
});

test('the first penguin teaches freezing, then climbing. Shattering waits for another creature', () => {
  const run = new Run(buildLevel());
  const cues = new Cues();
  const p = run.player;
  const go = (n, c = none) => { for (let i = 0; i < n; i++) { run.step({ ...none, ...c }, 1 / 60); cues.update(run); run.events.length = 0; } return cues.now; };
  const { step, penguin, flake } = run.level.lessons;
  p.invulnerable = 999;
  assert.equal(go(1), 'move');
  assert.equal(go(40, { right: true }), null);
  p.x = step.x - 40;
  assert.equal(go(1), 'jump');
  Object.assign(p, { x: step.x + 10, y: step.y - 20 });
  assert.equal(go(2), null);
  const e = run.enemies[penguin];
  Object.assign(p, { x: e.homeX - 85, y: e.homeY + e.h - 20, facing: 1 });
  assert.equal(go(2), 'freeze');
  go(1, { wandPressed: true });
  go(40);
  assert.ok(e.frozen > 0);
  assert.equal(cues.now, 'climb');
  e.frozen = 0.01;
  Object.assign(p, { x: e.x - 40, facing: 1 });
  assert.equal(go(3), 'freeze', 'it thawed, so freeze it again');
  run.taken.add(flake);
  go(2);
  const next = run.enemies.find((x) => x.kind === 'penguin' && x !== e);
  Object.assign(p, { x: next.x - 40, y: next.y + next.h - 20, facing: 1 });
  assert.equal(go(2), null);
  next.frozen = 4;
  assert.equal(go(1), 'shatter');
  go(1, { wandPressed: true });
  assert.equal(go(40), null);
  assert.ok(!next.alive);
  const ice = run.icicles[run.level.lessons.icicle];
  Object.assign(p, { x: ice.x - 60, y: 14 * 16 - 20 });
  assert.equal(go(1), 'icicle');
});

test('being knocked into a pit costs one heart, not two', () => {
  const run = new Run(buildLevel());
  const e = run.enemies.find((x) => x.kind === 'penguin' && x.x > 110 * 16);
  run.enemies = [e];
  Object.assign(e, { x: 110 * 16 + 9, homeX: 110 * 16 + 9, range: 0 });
  Object.assign(run.player, { x: 110 * 16 + 1, y: 14 * 16 - 20, vx: 0 });
  let hurts = 0;
  for (let i = 0; i < 150; i++) { run.step(none, 1 / 60); hurts += run.events.filter((x) => x.type === 'hurt').length; run.events.length = 0; }
  assert.equal(hurts, 2, 'hit, then fell');
  assert.equal(run.player.hearts, 2);
  assert.ok(run.player.x < 60 * 16, 'back at the start');
  run.player.invulnerable = 0;
  run.player.y = 400;
  run.step(none, 1 / 60);
  assert.equal(run.player.hearts, 1, 'a plain fall still counts');
});

test('the first landing on the ice is fair', () => {
  let hurt = 0;
  for (let s = 0; s < 30; s++) {
    const run = new Run(buildLevel());
    steps(run, s * 8);
    play(run, createBot(), (r) => { if (r.events.some((e) => e.type === 'hurt' && e.x > 107 * 16 && e.x < 116 * 16)) hurt++; });
  }
  assert.equal(hurt, 0);
});

test('Adventure: no hearts lost, a lantern in every section, slower creatures and no clock in the score', () => {
  const run = new Run(buildLevel(), 'adventure');
  run.enemies = [];
  for (const [i, at] of run.level.checkpoints.entries()) {
    run.player.x = at.x - 5;
    run.player.y = at.y - 20;
    steps(run, 2);
    assert.equal(run.checkpoint, i);
    run.player.invulnerable = 0;
    run.player.y = 400;
    steps(run, 1);
    assert.equal(run.player.hearts, 3);
    assert.ok(Math.abs(run.player.x + 5 - at.x) < 2);
  }
  assert.equal(run.phase, 'running');
  const far = (mode) => { const r = new Run(buildLevel(), mode); const e = r.enemies[0]; const x = e.x; steps(r, 30); return Math.abs(e.x - x); };
  assert.ok(Math.abs(far('adventure') / far('classic') - 0.75) < 0.03);
  run.player.x = run.level.gate.x - 60;
  run.player.y = run.level.gate.y - 20;
  steps(run, 600, { right: true });
  assert.equal(run.phase, 'won');
  assert.equal(run.bonuses.time + run.bonuses.hearts, 0);
});

test('a full run can collect all 50 snowflakes', () => {
  const { chunk, moves } = JSON.parse(readFileSync(new URL('route.json', import.meta.url)));
  const run = new Run(buildLevel());
  let before = 0;
  for (const ch of moves) {
    const m = parseInt(ch, 16);
    for (let i = 0; i < chunk; i++) run.step({ left: (m & 3) === 0, right: (m & 3) === 2, jump: !!(m & 4), jumpPressed: !i && !!(m & 4) && !(before & 4), wandPressed: !i && !!(m & 8) }, 1 / 60);
    before = m;
  }
  steps(run, 540);
  assert.equal(run.phase, 'won', 'if the level changed, run find-route.mjs again');
  assert.equal(run.taken.size, 50);
  assert.equal(run.player.hearts, 3);
  assert.equal(run.bonuses.flakes, 500);
});

test('mashing the wand button keeps to the cooldown', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  let casts = 0;
  for (let i = 0; i < 120; i++) { run.step({ ...none, wandPressed: true }, 1 / 60); casts += run.events.filter((e) => e.type === 'cast').length; run.events.length = 0; }
  assert.ok(casts >= 5 && casts <= 6, `${casts} casts in two seconds`);
});

test('a fall costs a heart, keeps progress and returns to the checkpoint', () => {
  const run = new Run(buildLevel());
  run.player.x = 146 * 16;
  run.player.y = 13 * 16 - 20;
  steps(run, 2);
  assert.equal(run.level.checkpoints[run.checkpoint].x, 146 * 16 + 8);
  run.taken.add(3);
  run.score = 500;
  run.enemies[1].alive = false;
  run.player.y = 400;
  steps(run, 2);
  assert.equal(run.player.hearts, 2);
  assert.ok(Math.abs(run.player.x - 146 * 16) < 16);
  assert.equal(run.score, 500);
  assert.ok(!run.enemies[1].alive && run.taken.has(3));
  for (const left of [1, 0]) { run.player.invulnerable = 0; run.player.y = 400; run.step(none, 1 / 60); assert.equal(run.player.hearts, left); }
  steps(run, 80);
  assert.equal(run.phase, 'over');
  assert.equal(run.bonuses, null, 'no bonuses for a failed run');
  const score = run.score;
  steps(run, 200);
  assert.equal(run.score, score);
});

test('icicles warn before they fall', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  const i = run.icicles[0];
  run.player.x = i.x - 5;
  run.player.y = 14 * 16 - 20;
  steps(run, 40);
  assert.equal(i.state, 'shaking');
  assert.equal(run.player.hearts, 3);
  steps(run, 60);
  assert.equal(run.player.hearts, 2);
});

test('the finish adds its bonuses once', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  run.time = 99.5;
  for (const f of run.level.flakes) run.taken.add(f.id);
  run.player.x = run.level.gate.x - 5;
  run.player.y = run.level.gate.y - 20;
  steps(run, 540);
  assert.equal(run.phase, 'won');
  assert.deepEqual(run.bonuses, { palace: 1000, hearts: 750, flakes: 500, time: 2010 });
  assert.equal(run.score, 4260);
});

test('a bot can finish the whole level, with the wand and by jumping', () => {
  for (const stomps of [false, true]) {
    // Jumping on everything is reckless, so that one plays Adventure, where hearts don't run out.
    const run = play(new Run(buildLevel(), stomps ? 'adventure' : 'classic'), createBot({ stomps }));
    console.log(`  ${stomps ? 'jumping' : 'wand'}: ${run.phase}, ${run.time.toFixed(1)} s, ${run.player.hearts} hearts, ${run.taken.size} snowflakes, ${run.enemies.filter((e) => !e.alive).length} enemies, score ${run.score}, x ${(run.player.x / 16).toFixed(1)}`);
    assert.equal(run.phase, 'won');
  }
});

const store = (data = {}) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
const entry = (score, completed = true, seconds = 100) => ({ score, flakes: 1, seconds, completed, at: '2026-12-23T00:00:00.000Z' });

test('each mode keeps its own scores, and Classic keeps the old ones', () => {
  const s = store({ 'frostbound:v1:highScores': JSON.stringify([entry(700)]) });
  const adventure = new Scores(() => s, SCORE_KEYS.trail.adventure);
  adventure.add(entry(900));
  assert.equal(new Scores(() => s).best, 700);
  assert.equal(new Scores(() => s, SCORE_KEYS.trail.adventure).best, 900);
  adventure.clear();
  assert.equal(new Scores(() => s).best, 700);
});

test('scores: order, limit, reload, bad data and blocked storage', () => {
  const s = store();
  const scores = new Scores(() => s);
  for (let i = 0; i < 12; i++) scores.add(entry(i * 10));
  assert.equal(scores.list.length, 10);
  assert.equal(scores.best, 110);
  assert.equal(scores.add(entry(5)), 0);
  assert.equal(new Scores(() => s).best, 110);
  scores.clear();
  scores.add(entry(50, false));
  scores.add(entry(50, true, 90));
  scores.add(entry(50, true, 80));
  assert.deepEqual(scores.list.map((x) => [x.completed, x.seconds]), [[true, 80], [true, 90], [false, 100]]);
  assert.deepEqual(new Scores(() => store({ 'frostbound:v1:highScores': '{nope' })).list, []);
  assert.equal(new Scores(() => store({ 'frostbound:v1:highScores': JSON.stringify([entry(9), { score: '<b>' }, null]) })).list.length, 1);
  const blocked = new Scores(() => { throw new Error('denied'); });
  assert.equal(blocked.persistent, false);
  assert.equal(blocked.add(entry(7)), 1);
  assert.equal(blocked.best, 7);
});
