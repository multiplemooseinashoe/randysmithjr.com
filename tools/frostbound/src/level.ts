import { TILE } from './config.js';

// Tile kinds
export const EMPTY = 0;
export const SNOW = 1; // solid ground
export const ICE = 2; // solid and slippery
export const ROCK = 3; // solid cave rock
export const LOG = 4; // one-way platform
export const SHELF = 5; // one-way platform, slippery

export type EnemyKind = 'penguin' | 'troll' | 'bear' | 'sprite';
export type SectionId = 'meadow' | 'woods' | 'stream' | 'hut' | 'grotto' | 'palace';
export type HintId = 'move' | 'jump' | 'wand' | 'troll' | 'ice' | 'hut' | 'icicle' | 'sprite' | 'bear' | 'perch';

export interface Level {
  w: number;
  h: number;
  tiles: Uint8Array;
  start: { x: number; y: number };
  /** One lantern per section. Classic lights only the one at the hut. */
  checkpoints: { x: number; y: number; classic: boolean }[];
  gate: { x: number; y: number };
  hut: { x: number; y: number };
  flakes: { id: number; x: number; y: number }[];
  enemies: { id: number; kind: EnemyKind; x: number; y: number; range: number; returns: boolean }[];
  icicles: { x: number; y: number }[];
  signs: { x: number; y: number; hint: HintId }[];
  trees: { x: number; y: number; h: number }[];
  sections: { id: SectionId; name: string; x: number }[];
  water: { x: number; w: number }[];
  cave: { x: number; w: number };
}

const W = 290;
const H = 18;

export function buildLevel(): Level {
  const tiles = new Uint8Array(W * H);
  const fill = (x0: number, x1: number, y0: number, y1: number, kind: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles[y * W + x] = kind;
  };
  /** Ground from column x0 to x1 whose surface is the top of row `top`. */
  const ground = (x0: number, x1: number, top: number, kind = SNOW) => fill(x0, x1, top, H - 1, kind);
  const platform = (x: number, y: number, w: number, kind = LOG) => fill(x, x + w - 1, y, y, kind);

  const flakes: Level['flakes'] = [];
  /** Snowflakes in the middle of the given tiles. */
  const flake = (...at: [number, number][]) => {
    for (const [x, y] of at) flakes.push({ id: flakes.length, x: x * TILE + 8, y: y * TILE + 8 });
  };
  const enemies: Level['enemies'] = [];
  /**
   * An enemy standing on the top of row `top`, patrolling `range` tiles each way.
   * One that is needed as a step comes back after a while, so its route never closes.
   */
  const enemy = (kind: EnemyKind, x: number, top: number, range = 3, returns = false) =>
    enemies.push({ id: enemies.length, kind, x: x * TILE + 8, y: top * TILE, range: range * TILE, returns });
  const checkpoints: Level['checkpoints'] = [];
  const checkpoint = (x: number, top: number, classic = false) => checkpoints.push({ x: x * TILE + 8, y: top * TILE, classic });
  const icicles: Level['icicles'] = [];
  const signs: Level['signs'] = [];
  const sign = (hint: HintId, x: number, top: number) => signs.push({ hint, x: x * TILE + 8, y: top * TILE });
  const trees: Level['trees'] = [];
  const tree = (top: number, ...at: [number, number][]) => {
    for (const [x, h] of at) trees.push({ x: x * TILE + 8, y: top * TILE, h });
  };

  // 1. Snowy Meadow: walk, hop, meet a penguin, cross a dip that can't hurt you.
  ground(0, 13, 14);
  ground(14, 17, 13);
  ground(18, 21, 12);
  ground(22, 38, 14);
  ground(39, 41, 16);
  ground(42, 60, 14);
  sign('move', 5, 14);
  flake([8, 13], [9, 13]);
  sign('jump', 12, 14);
  flake([15, 11], [19, 10]);
  sign('wand', 25, 14);
  enemy('penguin', 33, 14, 2, true);
  // Too high to reach from the ground: freeze the penguin and hop up.
  sign('perch', 31, 14);
  flake([34, 9]);
  flake([39, 13], [40, 12], [41, 13]);
  platform(44, 12, 3);
  flake([45, 11]);
  tree(14, [1, 64], [7, 46], [29, 56], [37, 44], [48, 58]);

  // 2. Evergreen Woods: logs overhead, and the first trolls.
  checkpoint(48, 14);
  enemy('penguin', 55, 14, 3);
  platform(48, 10, 3);
  platform(52, 8, 4);
  flake([49, 9], [53, 7], [54, 7]);
  ground(61, 66, 13);
  platform(58, 8, 3);
  flake([59, 7]);
  sign('troll', 63, 13);
  ground(67, 76, 12);
  enemy('troll', 72, 12, 3, true);
  // A hidden way up for anyone who freezes the troll and climbs on.
  platform(74, 9, 2);
  platform(77, 7, 2);
  flake([75, 8], [77, 6], [78, 6]);
  flake([69, 11]);
  flake([77, 9], [78, 9]);
  ground(79, 88, 13);
  platform(80, 11, 3);
  platform(84, 9, 4);
  flake([85, 8], [86, 8]);
  enemy('troll', 85, 13, 3);
  flake([89, 10], [90, 10]);
  ground(91, 99, 14);
  enemy('penguin', 95, 14, 3);
  tree(14, [51, 74], [56, 50], [59, 66], [92, 70], [97, 52]);
  tree(13, [62, 78], [65, 54], [81, 72], [87, 60]);
  tree(12, [68, 60], [71, 82], [75, 66]);

  // 3. Frozen Stream: slippery ice, short gaps over cold water.
  checkpoint(99, 14);
  sign('ice', 96, 14);
  ground(100, 107, 14, ICE);
  flake([104, 13]);
  flake([108, 11], [109, 11]);
  ground(110, 115, 14, ICE);
  // Far enough along to leave room to land.
  enemy('penguin', 113, 14, 0.6);
  platform(111, 12, 2, SHELF);
  platform(115, 10, 3, SHELF);
  flake([116, 9], [117, 9]);
  ground(118, 121, 13, ICE);
  platform(121, 9, 3, SHELF);
  flake([122, 8]);
  ground(124, 130, 14, ICE);
  enemy('penguin', 127, 14, 2);
  flake([131, 11]);
  ground(133, 157, 13);
  enemy('troll', 137, 13, 3);
  tree(13, [134, 58], [140, 72], [156, 62]);

  // 4. Warming hut: the checkpoint. Nothing here can hurt you.
  sign('hut', 143, 13);
  checkpoint(146, 13, true);
  flake([144, 12], [154, 12]);
  tree(13, [155, 48]);

  // 5. Crystal Grotto: shelves, floating sprites and icicles that shake before they drop.
  ground(158, 176, 14, ROCK);
  fill(160, 212, 0, 4, ROCK);
  fill(160, 163, 5, 7, ROCK);
  fill(164, 167, 5, 5, ROCK);
  fill(178, 184, 5, 5, ROCK);
  fill(196, 201, 5, 5, ROCK);
  fill(208, 212, 5, 7, ROCK);
  checkpoint(159, 14);
  sign('icicle', 162, 14);
  icicles.push({ x: 166, y: 6 });
  flake([166, 13]);
  sign('sprite', 168, 12);
  enemy('sprite', 174, 13, 1.6);
  platform(167, 12, 3, SHELF);
  platform(171, 10, 3, SHELF);
  flake([172, 9]);
  flake([177, 11]);
  ground(179, 184, 13, ICE);
  icicles.push({ x: 182, y: 6 });
  platform(180, 11, 2, SHELF);
  platform(183, 9, 3, SHELF);
  flake([184, 8]);
  flake([185, 10], [186, 10]);
  ground(187, 194, 14, ICE);
  enemy('sprite', 191, 13, 1.6);
  icicles.push({ x: 188, y: 5 });
  platform(188, 9, 3, SHELF);
  platform(192, 8, 3, SHELF);
  flake([193, 7]);
  enemy('sprite', 198, 11, 1.4);
  ground(195, 196, 13, ROCK);
  ground(197, 200, 12, ROCK);
  icicles.push({ x: 199, y: 6 });
  flake([201, 9], [202, 9]);
  ground(203, 212, 13, ROCK);
  icicles.push({ x: 210, y: 8 });
  // The high shelf needs a frozen sprite to climb from.
  enemy('sprite', 208, 12, 1.4, true);
  platform(205, 9, 2, SHELF);
  flake([205, 8], [206, 8]);

  // 6. Palace Approach: everything at once, then one last climb.
  ground(213, 224, 13);
  checkpoint(213, 13);
  sign('bear', 216, 13);
  enemy('bear', 221, 13, 3);
  ground(225, 228, 12);
  flake([229, 9], [230, 9]);
  ground(231, 240, 12);
  enemy('troll', 237, 12, 3);
  platform(233, 10, 3);
  platform(237, 8, 3);
  flake([238, 7]);
  platform(242, 8, 2);
  flake([242, 7]);
  ground(243, 252, 13);
  enemy('penguin', 246, 13, 2);
  enemy('bear', 250, 13, 2);
  ground(255, 257, 12);
  flake([256, 11]);
  ground(260, 262, 11);
  flake([261, 10]);
  ground(265, W - 1, 12);
  flake([263, 8]);
  enemy('troll', 269, 12, 3);
  enemy('bear', 274, 12, 2);
  tree(13, [214, 66], [219, 54], [224, 70], [244, 74], [251, 58]);
  tree(12, [227, 52], [232, 76], [240, 60], [267, 70], [272, 56]);

  return {
    w: W,
    h: H,
    tiles,
    start: { x: 3 * TILE, y: 14 * TILE },
    checkpoints,
    hut: { x: 148 * TILE, y: 13 * TILE },
    gate: { x: 283 * TILE, y: 12 * TILE },
    flakes,
    enemies,
    icicles: icicles.map((i) => ({ x: i.x * TILE + 8, y: i.y * TILE })),
    signs,
    trees,
    sections: [
      { id: 'meadow', name: 'Snowy Meadow', x: 0 },
      { id: 'woods', name: 'Evergreen Woods', x: 47 * TILE },
      { id: 'stream', name: 'Frozen Stream', x: 98 * TILE },
      { id: 'hut', name: 'Warming Hut', x: 142 * TILE },
      { id: 'grotto', name: 'Crystal Grotto', x: 159 * TILE },
      { id: 'palace', name: 'Palace Approach', x: 213 * TILE },
    ],
    water: [{ x: 100 * TILE, w: 33 * TILE }],
    cave: { x: 160 * TILE, w: 53 * TILE },
  };
}
