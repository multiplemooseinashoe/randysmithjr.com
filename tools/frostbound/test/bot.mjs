// A simple player that runs right, hops gaps and steps, and uses the wand. It
// plays by the same controls as a person, so finishing shows the level can be won.
import { isSolid, floorAt, tileAt } from '../../../games/frostbound/js/physics.js';
import { TILE } from '../../../games/frostbound/js/config.js';

export function createBot({ stomps = false } = {}) {
  let held = 0;
  let last = false;
  return (run) => {
    const p = run.player;
    const L = run.level;
    const feet = p.y + p.h;
    const front = p.x + p.w;
    const row = Math.floor((feet - 2) / TILE);
    const wall = [4, 14].some((d) => isSolid(tileAt(L, Math.floor((front + d) / TILE), row)));
    let gap = false;
    if (p.grounded) {
      gap = true;
      for (let y = 2; y < 40; y += 8) if (floorAt(L, front + 5, feet + y)) gap = false;
    }
    const mid = p.x + p.w / 2;
    const threat = run.enemies.find((e) => e.alive && e.x + e.w > mid - 4 && e.x - front < 90 && Math.abs(e.y + e.h - feet) < 40);
    const near = threat && threat.x - front < 26 && threat.frozen <= 0;
    const drop = run.icicles.find((i) => i.state !== 'hanging' && i.state !== 'gone' && i.x > front - 4 && i.x - front < 14);
    let jump = false;
    if (held > 0) { held--; jump = !p.grounded || held > 20; }
    else if (p.grounded && !last && (wall || gap || (near && stomps))) { jump = true; held = 34; }
    last = jump;
    const wait = p.grounded && (drop || (near && !stomps));
    return { left: false, right: !wait, jump, wandPressed: !stomps && !!threat && threat.x - front < 80 && p.cooldown <= 0, jumpPressed: false };
  };
}

/** Plays a whole run. Returns it once it is over, or after ten minutes of game time. */
export function play(run, bot, onStep = () => {}) {
  let before = false;
  for (let i = 0; i < 36000 && !run.finished; i++) {
    const c = bot(run);
    c.jumpPressed = c.jump && !before;
    before = c.jump;
    run.step(c, 1 / 60);
    onStep(run);
    run.events.length = 0;
  }
  return run;
}
