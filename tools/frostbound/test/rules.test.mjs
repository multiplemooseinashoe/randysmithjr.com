import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { Scores } from '../../../games/frostbound/js/storage.js';
import { createBot, play } from './bot.mjs';

const none = { left: false, right: false, jump: false, jumpPressed: false, wand: false };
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
    for (let i = 0; i < 90 && !e.frozen; i++) { p.y = e.y + e.h / 2 - 9; p.facing = e.x > p.x ? 1 : -1; run.step({ ...none, wand: true }, 1 / 60); }
    assert.ok(e.frozen > 3.5 && e.alive);
    assert.equal(run.score, 0, 'freezing alone scores nothing');
    for (let i = 0; i < 90 && e.alive; i++) { p.y = e.y + e.h / 2 - 9; run.step({ ...none, wand: true }, 1 / 60); }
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
    for (const frozen of [0, 4]) {
      const { run, e, p } = near(kind, 1);
      e.frozen = frozen;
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

test('holding the wand button keeps to the cooldown', () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  let casts = 0;
  for (let i = 0; i < 120; i++) { run.step({ ...none, wand: true }, 1 / 60); casts += run.events.filter((e) => e.type === 'cast').length; run.events.length = 0; }
  assert.ok(casts >= 5 && casts <= 6, `${casts} casts in two seconds`);
});

test('a fall costs a heart, keeps progress and returns to the checkpoint', () => {
  const run = new Run(buildLevel());
  run.player.x = 146 * 16;
  run.player.y = 13 * 16 - 20;
  steps(run, 2);
  assert.ok(run.checkpoint);
  run.taken.add(3);
  run.score = 500;
  run.enemies[0].alive = false;
  run.player.y = 400;
  steps(run, 2);
  assert.equal(run.player.hearts, 2);
  assert.ok(Math.abs(run.player.x - 146 * 16) < 16);
  assert.equal(run.score, 500);
  assert.ok(!run.enemies[0].alive && run.taken.has(3));
  for (const left of [1, 0]) { run.player.y = 400; run.step(none, 1 / 60); assert.equal(run.player.hearts, left); }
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
  steps(run, 200);
  assert.equal(run.phase, 'won');
  assert.deepEqual(run.bonuses, { palace: 1000, hearts: 750, flakes: 500, time: 2010 });
  assert.equal(run.score, 4260);
});

test('a bot can finish the whole level, with the wand and by jumping', () => {
  for (const stomps of [false, true]) {
    const run = play(new Run(buildLevel()), createBot({ stomps }));
    console.log(`  ${stomps ? 'jumping' : 'wand'}: ${run.phase}, ${run.time.toFixed(1)} s, ${run.player.hearts} hearts, ${run.taken.size} snowflakes, ${run.enemies.filter((e) => !e.alive).length} enemies, score ${run.score}, x ${(run.player.x / 16).toFixed(1)}`);
    assert.equal(run.phase, 'won');
  }
});

const store = (data = {}) => ({ data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } });
const entry = (score, completed = true, seconds = 100) => ({ score, flakes: 1, seconds, completed, at: '2026-12-23T00:00:00.000Z' });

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
