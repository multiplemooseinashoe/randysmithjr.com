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
  stride: number;
}

const SIZE: Record<EnemyKind, [number, number]> = { penguin: [12, 14], troll: [16, 19], walrus: [18, 14], bear: [16, 13], sprite: [12, 12] };

/** The ones that rush at her: how fast they pace and rush, how near she has to be, and how long the warning and the rush last. */
const RUSH = {
  troll: { walk: 16, reach: 68, warn: 0.5, last: 0.75, speed: 58 },
  bear: { walk: 0, reach: 86, warn: 0.7, last: 0.65, speed: 84 },
  // It flops on its belly and slides, fast at first.
  walrus: { walk: 12, reach: 90, warn: 0.7, last: 0.9, speed: 100 },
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

export const isThawing = (e: Enemy) => e.frozen > 0 && e.frozen < WAND.thawWarning;
