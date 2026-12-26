import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel, LEVELS } from '../../../games/frostbound/js/level.js';
import { createPlayer, stepPlayer } from '../../../games/frostbound/js/player.js';
import { createEnemy } from '../../../games/frostbound/js/enemies.js';
import { overlaps, floorAt, isSolid, solidAt, tileAt } from '../../../games/frostbound/js/physics.js';
import { plantTrees } from '../../../games/frostbound/js/scenery.js';
import { BANNERS } from '../../../games/frostbound/js/details.js';
import { TILE } from '../../../games/frostbound/js/config.js';

const level = buildLevel();

test('has 50 snowflakes, 18 enemies of four kinds, and a lantern in every section after the first', () => {
  assert.equal(level.flakes.length, 50);
  assert.equal(level.enemies.length, 18);
  assert.deepEqual([...new Set(level.enemies.map((e) => e.kind))].sort(), ['bear', 'penguin', 'sprite', 'troll']);
  assert.equal(level.checkpoints.length, 5);
  assert.equal(level.checkpoints.filter((c) => c.classic).length, 1);
  for (const c of level.checkpoints) assert.ok(floorAt(level, c.x, c.y + 2) && !floorAt(level, c.x, c.y - 2), `lantern at ${c.x / TILE}`);
  assert.ok(level.w >= 240 && level.w <= 300);
});

for (const id of LEVELS) test(`${id}: nothing is buried, and everything that should stand has ground under it`, () => {
  const level = buildLevel(id);
  assert.equal(level.flakes.length, 50);
  for (const c of level.checkpoints) assert.ok(floorAt(level, c.x, c.y + 2) && !floorAt(level, c.x, c.y - 2), `lantern at ${c.x / TILE}`);
  for (const f of level.flakes) assert.ok(!floorAt(level, f.x, f.y), `flake ${f.id} is inside a tile`);
  for (const e of level.enemies) {
    assert.ok(!solidAt(level, e.x, e.y - 4), `${e.kind} ${e.id} is buried`);
    if (e.kind !== 'sprite' && e.kind !== 'owl') assert.ok(floorAt(level, e.x, e.y + 2), `${e.kind} ${e.id} floats`);
  }
  for (const i of level.icicles) assert.ok(isSolid(tileAt(level, Math.floor(i.x / TILE), i.y / TILE - 1)), `icicle at ${i.x / TILE}`);
});

for (const id of LEVELS) test(`${id}: no tree or banner stands behind a snowflake, and no tree runs into a ledge`, () => {
  const level = buildLevel(id);
  const trees = plantTrees(level);
  assert.ok(trees.length > (id === 'trail' ? 15 : 8), `${trees.length} trees`);
  for (const f of level.flakes) {
    for (const t of trees) assert.ok(Math.abs(f.x - t.x) > t.h * 0.3 + 7 || f.y < t.y - t.h - 5 || f.y > t.y, `tree at ${t.x / TILE} behind ${f.x / TILE}`);
    if (id === 'trail') for (const b of BANNERS) assert.ok(f.x < b * TILE - 2 || f.x > b * TILE + 38, `banner at ${b}`);
  }
  for (const t of trees) for (let y = t.y - t.h; y < t.y; y += 4) assert.equal(tileAt(level, Math.floor(t.x / TILE), Math.floor(y / TILE)), 0);
});

// Search every place the princess can really get to, using the game's own movement.
// Some snowflakes need a frozen creature to stand on, so it also tries starting from the top of one.
function explore(starts) {
  const moves = [];
  for (const dir of [0, 1, -1]) for (const jump of [false, true]) moves.push({ left: dir < 0, right: dir > 0, jump });
  const queue = starts.map(([x, y]) => createPlayer(x, y));
  const seen = new Set();
  const got = new Set();
  let gate = false;
  const bottom = level.h * TILE;
  while (queue.length) {
    const from = queue.pop();
    for (const m of moves) {
      const p = { ...from };
      for (let i = 0; i < 6; i++) {
        stepPlayer(level, p, { ...m, jumpPressed: m.jump && i === 0 && from.grounded }, 1 / 60);
        for (const f of level.flakes) if (!got.has(f.id) && Math.abs(f.x - p.x) < 30 && overlaps(p, { x: f.x - 7, y: f.y - 7, w: 14, h: 14 })) got.add(f.id);
        if (p.grounded && Math.abs(p.x + p.w / 2 - level.gate.x) < 14) gate = true;
      }
      if (p.y > bottom) continue;
      const key = `${Math.round(p.x / 5)},${Math.round(p.y / 5)},${Math.round(p.vx / 40)},${Math.round(p.vy / 50)},${p.jumping && m.jump}`;
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(p);
      }
    }
  }
  const missed = level.flakes.filter((f) => !got.has(f.id)).map((f) => `${(f.x - 8) / TILE},${(f.y - 8) / TILE}`);
  return { missed, gate };
}
const start = [level.start.x, level.start.y];

test('the gate can be reached without freezing anything, and five snowflakes need the wand', () => {
  const { missed, gate } = explore([start]);
  assert.ok(gate, 'gate');
  assert.deepEqual(missed, ['34,9', '77,6', '78,6', '205,8', '206,8']);
});

test('every snowflake can be reached by standing on a frozen creature, and those creatures come back', () => {
  const steps = level.enemies.filter((e) => e.returns).map((e) => {
    const { h } = createEnemy(e);
    return [e.x - 5, (e.kind === 'sprite' ? createEnemy(e).y : e.y - h)];
  });
  assert.equal(steps.length, 3);
  assert.deepEqual(explore([start, ...steps]).missed, []);
});
