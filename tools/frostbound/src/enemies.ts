import { PLAYER, TILE, WAND } from './config.js';
import type { EnemyKind, Level } from './level.js';
import { floorAt, moveBody, solidAt, type Body } from './physics.js';

export type EnemyMode = 'walk' | 'slide' | 'warn' | 'charge' | 'rest';

export interface Enemy extends Body {
  id: number;
  kind: EnemyKind;
  alive: boolean;
  facing: 1 | -1;
  mode: EnemyMode;
  timer: number;
  frozen: number;
  homeX: number;
  homeY: number;
  range: number;
  returns: boolean;
  /** Seconds until a defeated creature comes back, if it does. */
  away: number;
  /** Seconds left of appearing again, when it can't move or touch anyone. */
  arriving: number;
  /** Points are paid once, however often it returns. */
  paid: boolean;
  /** Position in the ice sprite's loop. */
  phase: number;
  /** How fast a wolf crosses the ground in this leap. */
  leap: number;
  /** An owl's dive: across from x0 to x1, down by `dip`, lowest at `low` of the way. */
  dive: { x0: number; x1: number; dip: number; low: number } | null;
  stride: number;
}

const SIZE: Record<EnemyKind, [number, number]> = { penguin: [12, 14], troll: [16, 19], walrus: [18, 14], owl: [14, 13], wolf: [18, 14], bear: [16, 13], sprite: [12, 12], hedgehog: [14, 11] };

/** An arctic wolf trots, crouches, then leaps: up at `up`, and as far as `far` if there's ground to land on. */
const WOLF = { walk: 28, reach: 104, warn: 0.6, up: 165, far: 74 };

/** How long an owl's warning and dive last, how fast it flies otherwise, and how far down it goes. */
const OWL = { warn: 0.65, dive: 1.4, speed: 60, depth: 5 * TILE };

/** The ones that rush at her: how fast they pace and rush, how near she has to be, and how long the warning and the rush last. */
const RUSH = {
  troll: { walk: 16, reach: 68, warn: 0.5, last: 0.75, speed: 58 },
  bear: { walk: 0, reach: 86, warn: 0.7, last: 0.65, speed: 84 },
  // It flops on its belly and slides, fast at first.
  walrus: { walk: 12, reach: 90, warn: 0.7, last: 0.9, speed: 100 },
  // It curls up, then rolls.
  hedgehog: { walk: 14, reach: 92, warn: 0.6, last: 0.95, speed: 88 },
};

export function createEnemy(spawn: Level['enemies'][number]): Enemy {
  const [w, h] = SIZE[spawn.kind];
  return {
    id: spawn.id,
    kind: spawn.kind,
    alive: true,
    x: spawn.x - w / 2,
    y: spawn.y - h,
    w,
    h,
    vx: 0,
    vy: 0,
    grounded: true,
    facing: -1,
    mode: spawn.kind === 'bear' ? 'rest' : 'walk',
    timer: 1 + (spawn.id % 3) * 0.5,
    frozen: 0,
    homeX: spawn.x,
    homeY: spawn.y - h,
    range: spawn.range,
    returns: spawn.returns,
    away: 0,
    arriving: 0,
    paid: false,
    phase: spawn.id,
    leap: 0,
    dive: null,
    stride: 0,
  };
}

/** True when the ice sprite is about to turn around. It glows just before. */
export function spriteTurning(e: Enemy): boolean {
  const c = Math.cos(e.phase);
  return Math.abs(c) > 0.8 && Math.sin(e.phase) * c < 0;
}

/** Can this enemy take another step forward without walking off a ledge or into a wall? */
function pathClear(level: Level, e: Enemy): boolean {
  const ahead = e.facing > 0 ? e.x + e.w + 2 : e.x - 2;
  return floorAt(level, ahead, e.y + e.h + 2) && !solidAt(level, ahead, e.y + e.h - 4);
}

/** The longest leap up to `far` that comes down on ground at the same height. */
function landing(level: Level, e: Enemy, far: number): number {
  let good = 0;
  for (let d = 8; d <= far; d += 8) {
    const x = e.x + e.w / 2 + e.facing * d;
    if (solidAt(level, x + e.facing * (e.w / 2), e.y + e.h - 4)) break;
    if (floorAt(level, x - e.w / 2, e.y + e.h + 2) && floorAt(level, x + e.w / 2, e.y + e.h + 2)) good = d;
  }
  return good;
}

function sees(e: Enemy, target: Body, reach: number): boolean {
  const dx = target.x + target.w / 2 - (e.x + e.w / 2);
  const dy = target.y + target.h - (e.y + e.h);
  return Math.abs(dx) < reach && Math.abs(dy) < 28;
}

/** `speed` slows a creature down without shortening how long it stays frozen. */
export function stepEnemy(level: Level, e: Enemy, target: Body, dt: number, speed = 1): void {
  if (e.frozen > 0) {
    e.frozen = Math.max(0, e.frozen - dt);
    if (e.kind !== 'sprite') {
      e.vx = 0;
      e.vy = Math.min(PLAYER.maxFall, e.vy + PLAYER.gravity * dt);
      moveBody(level, e, dt);
    }
    if (e.kind === 'wolf') Object.assign(e, { mode: 'walk', timer: 1 });
    if (e.kind === 'owl') {
      Object.assign(e, { mode: 'walk', timer: 1.4, dive: null });
      // Dropped into the clouds: it turns up at home again.
      if (e.y > e.homeY + 14 * TILE) Object.assign(e, { frozen: 0, arriving: 1, x: e.homeX - e.w / 2, y: e.homeY, vy: 0 });
    }
    return;
  }
  if (e.arriving > 0) {
    e.arriving = Math.max(0, e.arriving - dt);
    return;
  }
  dt *= speed;
  e.timer -= dt;
  if (e.kind === 'sprite') {
    // Side to side, dipping through the middle of each pass.
    e.phase += dt * 1.25;
    const oldX = e.x;
    e.x = e.homeX - e.w / 2 + Math.cos(e.phase) * e.range;
    e.y = e.homeY + Math.sin(e.phase) ** 2 * TILE * 0.65;
    if (Math.abs(e.x - oldX) > 0.05) e.facing = e.x > oldX ? 1 : -1;
    return;
  }

  if (e.kind === 'owl') return stepOwl(e, target, dt);

  let pace = 0;
  const past = (e.x + e.w / 2 - e.homeX) * e.facing > e.range;
  const face = () => (e.facing = target.x + target.w / 2 > e.x + e.w / 2 ? 1 : -1);

  if (e.kind === 'penguin') {
    if (e.timer <= 0) {
      e.mode = e.mode === 'walk' ? 'slide' : 'walk';
      e.timer = e.mode === 'slide' ? 0.6 : 2.6;
    }
    pace = e.mode === 'slide' ? 52 : 22;
    if (past || !pathClear(level, e)) e.facing = e.facing > 0 ? -1 : 1;
  } else if (e.kind === 'wolf') {
    if (e.mode === 'walk') {
      pace = WOLF.walk;
      if (past || !pathClear(level, e)) e.facing = e.facing > 0 ? -1 : 1;
      if (e.timer <= 0 && e.grounded && sees(e, target, WOLF.reach)) {
        face();
        e.mode = 'warn';
        e.timer = WOLF.warn;
        pace = 0;
      }
    } else if (e.mode === 'warn') {
      if (e.timer <= 0) {
        face();
        e.mode = 'charge';
        e.vy = -WOLF.up;
        e.leap = landing(level, e, WOLF.far) / ((2 * WOLF.up) / PLAYER.gravity);
        pace = e.leap;
      }
    } else if (e.grounded) {
      e.mode = 'walk';
      e.timer = 1.7;
    } else pace = e.leap;
  } else {
    const own = RUSH[e.kind];
    if (e.mode === 'walk' || e.mode === 'rest') {
      if (own.walk) {
        pace = own.walk;
        if (past || !pathClear(level, e)) e.facing = e.facing > 0 ? -1 : 1;
      } else if (sees(e, target, 150)) face();
      if (e.timer <= 0 && sees(e, target, own.reach)) {
        face();
        e.mode = 'warn';
        e.timer = own.warn;
        pace = 0;
      }
    } else if (e.mode === 'warn') {
      if (e.timer <= 0) {
        e.mode = 'charge';
        e.timer = own.last;
      }
    } else {
      pace = own.speed * (e.kind === 'walrus' ? 0.25 + 0.75 * Math.max(0, e.timer / own.last) : 1);
      if (e.timer <= 0 || !pathClear(level, e)) {
        pace = 0;
        e.mode = own.walk ? 'walk' : 'rest';
        e.timer = 1.6;
      }
    }
  }
  e.vx = pace * e.facing;
  e.stride += pace * dt;
  e.vy = Math.min(PLAYER.maxFall, e.vy + PLAYER.gravity * dt);
  moveBody(level, e, dt);
}

/** Hovers at one end of its patch, then dives across at her and up to the other end. */
function stepOwl(e: Enemy, target: Body, dt: number): void {
  const end = (dir: number) => e.homeX + dir * e.range - e.w / 2;
  e.phase += dt;
  if (e.mode === 'charge' && e.dive) {
    const { x0, x1, dip, low } = e.dive;
    const k = 1 - Math.max(0, e.timer) / OWL.dive;
    e.x = x0 + (x1 - x0) * k;
    e.y = e.homeY + Math.sin((k < low ? k / low : 1 + (k - low) / (1 - low)) * (Math.PI / 2)) * dip;
    if (k < 1) return;
    Object.assign(e, { mode: 'walk', timer: 1.9, dive: null, facing: e.facing > 0 ? -1 : 1 });
    return;
  }
  const dx = end(-e.facing) - e.x;
  const dy = e.homeY + Math.sin(e.phase * 2.4) * 2 - e.y;
  const far = Math.hypot(dx, dy);
  const go = Math.min(1, (OWL.speed * dt) / Math.max(far, 0.001));
  e.x += dx * go;
  e.y += dy * go;
  const mid = target.x + target.w / 2;
  if (e.mode === 'warn') {
    if (e.timer > 0) return;
    const x1 = end(e.facing);
    const low = Math.max(0.3, Math.min(0.7, (mid - e.w / 2 - e.x) / (x1 - e.x)));
    e.dive = { x0: e.x, x1, low, dip: Math.max(TILE, Math.min(OWL.depth, target.y + target.h - e.h - 1 - e.homeY)) };
    e.mode = 'charge';
    e.timer = OWL.dive;
  } else if (e.timer <= 0 && far < 5 && Math.abs(mid - e.homeX) < e.range + 20 && target.y + target.h > e.homeY + e.h && target.y - e.homeY < OWL.depth + 8) {
    e.mode = 'warn';
    e.timer = OWL.warn;
  }
}

export const isThawing = (e: Enemy) => e.frozen > 0 && e.frozen < WAND.thawWarning;
