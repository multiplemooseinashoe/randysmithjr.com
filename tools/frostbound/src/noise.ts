/** Repeatable noise in 0..1, so the scenery is the same on every visit. */
export function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const ease = (t: number) => t * t * (3 - 2 * t);
/** Smooth noise along a line. */
export function wave(x: number, seed: number): number {
  const i = Math.floor(x);
  const s = ease(x - i);
  return hash(i, seed) * (1 - s) + hash(i + 1, seed) * s;
}
/** Smooth noise over an area. */
export function cloud(x: number, y: number, seed: number): number {
  const i = Math.floor(y);
  const s = ease(y - i);
  return wave(x, seed + i * 57) * (1 - s) + wave(x, seed + (i + 1) * 57) * s;
}
