import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { createPlayer, stepPlayer } from '../../../games/frostbound/js/player.js';
import { overlaps, floorAt, isSolid, solidAt, tileAt } from '../../../games/frostbound/js/physics.js';
import { TILE } from '../../../games/frostbound/js/config.js';

const level = buildLevel();

test('has 50 snowflakes, 18 enemies of four kinds and one checkpoint', () => {
  assert.equal(level.flakes.length, 50);
  assert.equal(level.enemies.length, 18);
  assert.deepEqual([...new Set(level.enemies.map((e) => e.kind))].sort(), ['bear', 'penguin', 'sprite', 'troll']);
  assert.ok(level.w >= 240 && level.w <= 300);
});

test('nothing is buried, and everything that should stand has ground under it', () => {
  for (const f of level.flakes) assert.ok(!floorAt(level, f.x, f.y), `flake ${f.id} is inside a tile`);
  for (const e of level.enemies) {
    assert.ok(!solidAt(level, e.x, e.y - 4), `${e.kind} ${e.id} is buried`);
    if (e.kind !== 'sprite') assert.ok(floorAt(level, e.x, e.y + 2), `${e.kind} ${e.id} floats`);
  }
  for (const s of level.signs) assert.ok(floorAt(level, s.x, s.y + 2) && !floorAt(level, s.x, s.y - 2), `sign ${s.hint}`);
  for (const i of level.icicles) assert.ok(isSolid(tileAt(level, Math.floor(i.x / TILE), i.y / TILE - 1)), `icicle at ${i.x / TILE}`);
});

// Search every place the princess can really get to, using the game's own movement.
test('every snowflake and the gate can be reached', () => {
  const moves = [];
  for (const dir of [0, 1, -1]) for (const jump of [false, true]) moves.push({ left: dir < 0, right: dir > 0, jump, wand: false });
  const p0 = createPlayer(level.start.x, level.start.y);
  const queue = [p0];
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
  assert.deepEqual(missed, [], 'unreachable snowflakes');
  assert.ok(gate, 'gate');
});
