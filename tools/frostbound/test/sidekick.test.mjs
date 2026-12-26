import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../../../games/frostbound/js/level.js';
import { floorAt, solidAt } from '../../../games/frostbound/js/physics.js';
import { Run } from '../../../games/frostbound/js/sim.js';
import { KINDS, Sidekick } from '../../../games/frostbound/js/sidekick.js';
import { createBot, play } from './bot.mjs';

for (const kind of KINDS) test(`${kind}: keeps up for a whole run and changes nothing`, () => {
  for (const stomps of [false, true]) {
    const alone = play(new Run(buildLevel()), createBot({ stomps }));
    const run = new Run(buildLevel());
    const pet = new Sidekick(kind, run.level);
    pet.place(run.player);
    let far = 0;
    play(run, createBot({ stomps }), (r) => {
      if (r.events.some((e) => e.type === 'respawn')) pet.place(r.player);
      pet.update(r.player, 1 / 60);
      far = Math.max(far, Math.abs(pet.x - r.player.x - 5));
      if (pet.flies) return;
      assert.ok(!solidAt(r.level, pet.x, pet.feet - 4), `inside a wall at ${pet.x / 16}`);
      if (pet.grounded && !pet.moving) assert.ok([-6, 0, 6].some((d) => floorAt(r.level, pet.x + d, pet.feet + 2)), `resting on air at ${pet.x / 16}`);
    });
    assert.ok(far < 80, `fell ${far} px behind`);
    assert.deepEqual([run.score, run.time, run.phase], [alone.score, alone.time, alone.phase]);
  }
});

for (const kind of KINDS.filter((k) => k !== 'bat')) test(`${kind}: stays put when she hops on the spot, and lands after a jump`, () => {
  const run = new Run(buildLevel());
  const pet = new Sidekick(kind, run.level);
  pet.place(run.player);
  const x = pet.x;
  const go = (n, c) => { for (let i = 0; i < n; i++) { run.step({ left: false, right: false, jump: false, jumpPressed: false, wandPressed: false, ...c, ...(c.jump ? { jumpPressed: i === 0 } : {}) }, 1 / 60); pet.update(run.player, 1 / 60); } };
  go(90, { jump: true });
  assert.equal(pet.x, x);
  go(20, { right: true });
  go(35, { right: true, jump: true });
  go(120, {});
  assert.ok(pet.grounded && !pet.moving);
  assert.equal(pet.feet, run.player.y + 20);
  const gap = run.player.x + 5 - pet.x;
  assert.ok(gap > 6 && gap < 30, `gap ${gap}`);
});

for (const kind of KINDS) test(`${kind}: backflips every few jumps, always lands upright, and never on the ground`, () => {
  const run = new Run(buildLevel());
  run.enemies = [];
  const pet = new Sidekick(kind, run.level);
  pet.place(run.player);
  const go = (n, c) => {
    let turned = 0;
    for (let i = 0; i < n; i++) {
      run.step({ left: false, right: false, jump: false, wandPressed: false, ...c, jumpPressed: !!c.jump && i === 0 }, 1 / 60);
      pet.update(run.player, 1 / 60);
      turned = Math.max(turned, pet.flip);
      if (!pet.flies && pet.grounded) assert.equal(pet.flip, 0);
    }
    return turned;
  };
  // Back and forth across the flat stretch in the meadow, two jumps each way.
  run.player.x = 23 * 16;
  pet.place(run.player);
  let flips = 0;
  for (let i = 0; i < 24; i++) {
    const way = i % 4 > 1 ? { left: true } : { right: true };
    go(i % 2 ? 6 : 30, way);
    const turned = Math.max(go(55, { ...way, jump: true }), go(40, {}));
    if (turned > 0) {
      flips++;
      assert.ok(turned > 0.9, `stopped at ${turned}`);
    }
    assert.equal(pet.flip, 0);
  }
  assert.ok(flips >= 4 && flips <= 12, `${flips} flips in 24 jumps`);
});
