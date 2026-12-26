import { TILE } from './config.js';
import { EMPTY, ICE, LOG, SHELF, type Level } from './level.js';

/** A moving box. x and y are its top left corner. */
export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  grounded: boolean;
}

export function tileAt(level: Level, col: number, row: number): number {
  if (row < 0 || row >= level.h || col < 0 || col >= level.w) return EMPTY;
  return level.tiles[row * level.w + col];
}

export const isSolid = (kind: number) => kind !== EMPTY && kind !== LOG && kind !== SHELF;
export const isOneWay = (kind: number) => kind === LOG || kind === SHELF;
export const isSlippery = (kind: number) => kind === ICE || kind === SHELF;

export function solidAt(level: Level, x: number, y: number): boolean {
  return isSolid(tileAt(level, Math.floor(x / TILE), Math.floor(y / TILE)));
}

/** Something to stand on at this point, one-way platforms included. */
export function floorAt(level: Level, x: number, y: number): boolean {
  return tileAt(level, Math.floor(x / TILE), Math.floor(y / TILE)) !== EMPTY;
}

export function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const EPS = 0.001;

/**
 * Move a body one step, one axis at a time. Speeds are capped well below one
 * tile per step, so nothing can pass through a wall. Returns true on hitting a wall.
 */
export function moveBody(level: Level, b: Body, dt: number): boolean {
  let hitWall = false;
  b.x += b.vx * dt;
  const top = Math.floor(b.y / TILE);
  const bottom = Math.floor((b.y + b.h - EPS) / TILE);
  if (b.vx > 0) {
    const col = Math.floor((b.x + b.w - EPS) / TILE);
    for (let r = top; r <= bottom; r++)
      if (isSolid(tileAt(level, col, r))) {
        b.x = col * TILE - b.w;
        b.vx = 0;
        hitWall = true;
        break;
      }
  } else if (b.vx < 0) {
    const col = Math.floor(b.x / TILE);
    for (let r = top; r <= bottom; r++)
      if (isSolid(tileAt(level, col, r))) {
        b.x = (col + 1) * TILE;
        b.vx = 0;
        hitWall = true;
        break;
      }
  }
  const maxX = level.w * TILE - b.w;
  if (b.x < 0 || b.x > maxX) {
    b.x = Math.max(0, Math.min(maxX, b.x));
    b.vx = 0;
    hitWall = true;
  }

  const oldBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.grounded = false;
  const left = Math.floor(b.x / TILE);
  const right = Math.floor((b.x + b.w - EPS) / TILE);
  if (b.vy >= 0) {
    const row = Math.floor((b.y + b.h) / TILE);
    for (let c = left; c <= right; c++) {
      const kind = tileAt(level, c, row);
      if (isSolid(kind) || (isOneWay(kind) && oldBottom <= row * TILE + EPS)) {
        b.y = row * TILE - b.h;
        b.vy = 0;
        b.grounded = true;
        break;
      }
    }
  } else {
    const row = Math.floor(b.y / TILE);
    for (let c = left; c <= right; c++)
      if (isSolid(tileAt(level, c, row))) {
        b.y = (row + 1) * TILE;
        b.vy = 0;
        break;
      }
  }
  return hitWall;
}

/** The tile kind a grounded body stands on. Snow wins over ice if it touches both. */
export function footing(level: Level, b: Body): number {
  const row = Math.floor((b.y + b.h + 1) / TILE);
  let found = EMPTY;
  for (let c = Math.floor(b.x / TILE); c <= Math.floor((b.x + b.w - EPS) / TILE); c++) {
    const kind = tileAt(level, c, row);
    if (kind === EMPTY) continue;
    if (!isSlippery(kind)) return kind;
    found = kind;
  }
  return found;
}
