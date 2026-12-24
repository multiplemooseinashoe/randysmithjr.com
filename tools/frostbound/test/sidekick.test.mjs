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
