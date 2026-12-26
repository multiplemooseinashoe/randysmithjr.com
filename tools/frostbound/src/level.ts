import { BELL, TILE, WHEEL } from './config.js';

// Tile kinds
export const EMPTY = 0;
export const SNOW = 1; // solid ground
export const ICE = 2; // solid and slippery
export const ROCK = 3; // solid cave rock
export const LOG = 4; // one-way platform
export const SHELF = 5; // one-way platform, slippery
export const HULL = 6; // solid ship's timber
export const BRICK = 7; // solid tower wall
export const KEEPER = 8; // solid, and drawn as the sleeping bell keeper

export type EnemyKind = 'penguin' | 'troll' | 'walrus' | 'owl' | 'wolf' | 'bear' | 'sprite' | 'hedgehog';
export type SectionId = 'meadow' | 'woods' | 'stream' | 'hut' | 'grotto' | 'palace' | 'shore' | 'floes' | 'ship' | 'berg' | 'light' | 'slope' | 'bridge' | 'hollow' | 'ridge' | 'summit' | 'village' | 'square' | 'stair' | 'roofs' | 'belfry' | 'thaw' | 'brook' | 'cascade' | 'wheels' | 'mill';
/** In the order they're played. Finishing one opens the next. */
export const LEVELS = ['trail', 'sea', 'peak', 'tower', 'mill'] as const;
export type LevelId = (typeof LEVELS)[number];

/** A block of ice that floats up and down. `y` is the middle of its travel and `rise` how far it goes each way. */
export interface FloeSpec {
  x: number;
  w: number;
  y: number;
  rise: number;
  /** Seconds to go down and up again, and where in that it starts, from 0 to 1. */
  period: number;
  start: number;
  /** The mill wheel it's a board of, which carries it round instead. */
  wheel?: number;
}

/** A waterfall. All in pixels. Frozen, it has steps she can land on from above. */
export interface FallSpec {
  x: number;
  w: number;
  top: number;
  bottom: number;
  steps: { x: number; y: number; w: number }[];
}

/** A mill wheel, from its middle. It turns so that its left side rises. `foot` is what its frame stands on. */
export interface WheelSpec {
  x: number;
  y: number;
  foot: number;
}

/** A column of rising wind. Her feet settle at `top`. All in pixels. */
export interface Wind {
  x: number;
  w: number;
  top: number;
  bottom: number;
  /** Seconds for it to blow, drop and start again, or 0 if it never stops. */
  period: number;
  /** Where in that it starts, from 0 to 1. */
  start: number;
}

/** A bell swinging on a rope. All in pixels, except `swing`, in radians each way. */
export interface BellSpec {
  /** What the rope is tied to. */
  x: number;
  y: number;
  long: number;
  swing: number;
  /** Seconds to swing there and back, and where in that it starts, from 0 to 1. */
  period: number;
  start: number;
  /** The great bell's clapper, which is wider. */
  clapper: boolean;
}

export interface Level {
  id: LevelId;
  w: number;
  h: number;
  tiles: Uint8Array;
  start: { x: number; y: number };
  /** One lantern per section. Classic lights only one, about halfway. */
  checkpoints: { x: number; y: number; classic: boolean }[];
  gate: { x: number; y: number };
  hut: { x: number; y: number } | null;
  flakes: { id: number; x: number; y: number }[];
  enemies: { id: number; kind: EnemyKind; x: number; y: number; range: number; returns: boolean }[];
  icicles: { x: number; y: number }[];
  /** What the first prompts point at: the first step up, a penguin to climb, its snowflake and an icicle. */
  lessons?: { step: { x: number; y: number }; penguin: number; flake: number; icicle: number; ride: { from: number; to: number } };
  trees: { x: number; y: number; h: number }[];
  sections: { id: SectionId; name: string; x: number }[];
  /** `y` is the surface of a pool. Going under it counts as a fall. Without one, the water is where the first two levels have it. */
  water: { x: number; w: number; y?: number }[];
  /** Indoors: the back wall is drawn here, from `y` down, and it doesn't snow. */
  cave: { x: number; w: number; y?: number };
  /** Blocks floating in the water, if there's water deep enough. */
  floes: FloeSpec[];
  /** The y of deep water's surface. Going under it counts as a fall. */
  sea: number | null;
  winds: Wind[];
  /** Cloud in the gaps of a level too tall to fall to the bottom of. Sinking into it counts as a fall. */
  mist: { x: number; w: number; y: number }[];
  bells: BellSpec[];
  falls: FallSpec[];
  wheels: WheelSpec[];
  /** Asleep in the way, three tiles tall. `x` is the middle and `y` the floor. */
  keeper: { x: number; y: number } | null;
  /** Houses in the village. The roof is a ledge at `roof`. */
  houses: { x: number; w: number; roof: number; y: number }[];
  /** Plank bridges with a rope along them, and piles of stones. */
  bridges: { x: number; w: number; y: number }[];
  cairns: { x: number; y: number }[];
  /** How far left of the gate the ending looks. Half the view if it isn't given. */
  lookBack?: number;
  /** Where the paved road to the gate begins. */
  paved: number;
}

/** An empty level, and the tools to fill it in. Everything is given in tiles. */
function sketch(W: number, H: number) {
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
  const trees: Level['trees'] = [];
  const tree = (top: number, ...at: [number, number][]) => {
    for (const [x, h] of at) trees.push({ x: x * TILE + 8, y: top * TILE, h });
  };
  const floes: FloeSpec[] = [];
  /** `y` and `rise` are in pixels, because they're about how far she can jump. */
  const floe = (x: number, w: number, y: number, rise: number, period: number, start = 0) => floes.push({ x: x * TILE, w: w * TILE, y, rise, period, start });
  const icicle = (x: number, y: number) => icicles.push({ x: x * TILE + 8, y: y * TILE });
  const winds: Wind[] = [];
  const mist: Level['mist'] = [];
  const bridges: Level['bridges'] = [];
  const cairns: Level['cairns'] = [];
  const bells: BellSpec[] = [];
  const houses: Level['houses'] = [];
  return { fill, ground, platform, flake, enemy, checkpoint, icicle, tree, floe, done: { w: W, h: H, tiles, flakes, enemies, checkpoints, icicles, trees, floes, winds, mist, bridges, cairns, bells, houses, falls: [] as FallSpec[], wheels: [] as WheelSpec[], keeper: null as Level['keeper'] } };
}

export const buildLevel = (id: LevelId = 'trail'): Level => ({ trail: buildTrail, sea: buildSea, peak: buildPeak, tower: buildTower, mill: buildMill })[id]();

/** Level 1, The Snowflake Trail: from the meadow to the palace. */
function buildTrail(): Level {
  const W = 290;
  const { fill, ground, platform, flake, enemy, checkpoint, icicle, tree, done } = sketch(W, 18);
  const { flakes, enemies } = done;

  // 1. Snowy Meadow: walk, hop, meet a penguin, cross a dip that can't hurt you.
  ground(0, 13, 14);
  ground(14, 17, 13);
  ground(18, 21, 12);
  ground(22, 38, 14);
  ground(39, 41, 16);
  ground(42, 60, 14);
  flake([8, 13], [9, 13]);
  flake([15, 11], [19, 10]);
  // Too high to reach from the ground: freeze the penguin and hop up.
  enemy('penguin', 33, 14, 2, true);
  const lessons = { step: { x: 14 * TILE, y: 13 * TILE }, penguin: enemies.length - 1, flake: flakes.length, icicle: 0, ride: { from: 46 * TILE, to: 51 * TILE } };
  flake([34, 9]);
  flake([39, 13], [40, 12], [41, 13]);
  platform(44, 12, 3);
  flake([45, 11]);
  tree(14, [1, 64], [29, 56], [37, 44], [48, 58]);

  // 2. Evergreen Woods: logs overhead, and the first trolls.
  checkpoint(48, 14);
  enemy('penguin', 55, 14, 3);
  platform(48, 10, 3);
  platform(52, 8, 4);
  flake([49, 9], [53, 7], [54, 7]);
  ground(61, 66, 13);
  platform(58, 8, 3);
  flake([59, 7]);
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
  checkpoint(146, 13, true);
  flake([144, 12], [154, 12]);
  tree(13, [155, 48]);

  // 5. Crystal Grotto: shelves, floating sprites and icicles that shake before they drop.
  ground(158, 176, 14, ROCK);
  fill(160, 212, 0, 4, ROCK);
  fill(160, 163, 5, 7, ROCK);
  // Low enough that the first icicle hangs in plain sight.
  fill(164, 166, 5, 8, ROCK);
  fill(167, 167, 5, 5, ROCK);
  fill(178, 184, 5, 5, ROCK);
  fill(196, 201, 5, 5, ROCK);
  fill(208, 212, 5, 7, ROCK);
  checkpoint(159, 14);
  icicle(166, 9);
  flake([166, 13]);
  enemy('sprite', 174, 13, 1.6);
  platform(167, 12, 3, SHELF);
  platform(171, 10, 3, SHELF);
  flake([172, 9]);
  flake([177, 11]);
  ground(179, 184, 13, ICE);
  icicle(182, 6);
  platform(180, 11, 2, SHELF);
  platform(183, 9, 3, SHELF);
  flake([184, 8]);
  flake([185, 10], [186, 10]);
  ground(187, 194, 14, ICE);
  enemy('sprite', 191, 13, 1.6);
  icicle(188, 5);
  platform(188, 9, 3, SHELF);
  platform(192, 8, 3, SHELF);
  flake([193, 7]);
  enemy('sprite', 198, 11, 1.4);
  ground(195, 196, 13, ROCK);
  ground(197, 200, 12, ROCK);
  icicle(199, 6);
  flake([201, 9], [202, 9]);
  ground(203, 212, 13, ROCK);
  icicle(210, 8);
  // The high shelf needs a frozen sprite to climb from.
  enemy('sprite', 208, 12, 1.4, true);
  platform(205, 9, 2, SHELF);
  flake([205, 8], [206, 8]);

  // 6. Palace Approach: everything at once, then one last climb.
  ground(213, 224, 13);
  checkpoint(213, 13);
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
    ...done,
    id: 'trail',
    sea: null,
    paved: 263 * TILE,
    start: { x: 3 * TILE, y: 14 * TILE },
    hut: { x: 148 * TILE, y: 13 * TILE },
    gate: { x: 283 * TILE, y: 12 * TILE },
    lessons,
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

/** Level 2, The Frozen Sea: from a night shore, over floating ice and past a stuck ship, to a lighthouse at sunrise. */
function buildSea(): Level {
  const W = 278;
  const { fill, ground, platform, flake, enemy, checkpoint, icicle, tree, floe, done } = sketch(W, 18);

  // 1. Moonlit Shore: the first two floating blocks are in water too shallow to hurt.
  ground(0, 12, 14);
  ground(13, 17, 13);
  ground(18, 22, 14);
  ground(23, 32, 16);
  ground(33, 47, 14);
  flake([7, 13], [8, 13]);
  flake([15, 10]);
  flake([20, 13]);
  floe(24, 3, 216, 16, 4.4);
  floe(28.7, 3, 216, 16, 4.4, 0.5);
  // From the ground this one is out of reach. From the block, wait for the top.
  flake([25, 8]);
  flake([30, 10]);
  enemy('penguin', 38, 14, 3);
  flake([36, 13]);
  platform(41, 12, 3);
  flake([42, 11]);
  platform(45, 10, 3);
  flake([46, 9]);
  tree(14, [2, 60], [35, 54], [39, 70]);

  // 2. Floating Ice: deep water. Small rises first, then a lift up onto the big berg.
  checkpoint(46, 14);
  floe(49.5, 3, 222, 8, 4);
  flake([53, 11]);
  floe(55, 3, 218, 12, 4.4, 0.3);
  flake([56, 10]);
  floe(60, 3, 222, 10, 4, 0.6);
  flake([64, 11]);
  floe(65, 3, 214, 16, 4.6, 0.1);
  flake([66, 8]);
  ground(70, 77, 13);
  enemy('walrus', 74, 13, 2.4);
  platform(74, 10, 3);
  flake([75, 9]);
  floe(79.5, 3, 216, 14, 4.4, 0.2);
  flake([82, 10]);
  floe(84.5, 3, 212, 18, 5, 0.7);
  flake([86, 8]);
  ground(90, 97, 11, ICE);
  enemy('penguin', 94, 11, 1.6);
  flake([91, 10]);
  platform(94, 9, 3, SHELF);
  flake([95, 8]);
  ground(98, 100, 13, ICE);
  flake([99, 10]);
  tree(13, [71, 50]);

  // 3. Stuck Ship: over the stern, along the deck and up the rigging.
  ground(101, 151, 14);
  checkpoint(102, 14);
  enemy('penguin', 106, 14, 1.6);
  ground(109, 112, 12);
  flake([111, 9]);
  fill(113, 118, 10, 13, HULL);
  fill(119, 133, 11, 13, HULL);
  fill(134, 137, 10, 13, HULL);
  checkpoint(118, 10, true);
  platform(120, 9, 2);
  platform(123, 7, 3);
  platform(120, 5, 3);
  flake([124, 6], [121, 4]);
  enemy('walrus', 127, 11, 3);
  platform(129, 9, 2);
  platform(131, 7, 3);
  flake([129, 8], [132, 6]);
  flake([136, 9]);
  flake([141, 13]);
  enemy('bear', 146, 14, 2);
  flake([148, 12]);
  tree(14, [103, 44], [144, 62], [150, 48]);

  // 4. Blue Cave: inside an iceberg, with the sea underneath.
  fill(152, 200, 0, 4, ROCK);
  fill(152, 156, 5, 7, ROCK);
  ground(152, 160, 14, ROCK);
  checkpoint(152, 14);
  flake([155, 13]);
  flake([158, 11]);
  floe(162.5, 3, 218, 12, 4.4);
  icicle(163, 5);
  flake([164, 9]);
  flake([166, 10]);
  floe(167.5, 3, 216, 14, 4.6, 0.5);
  flake([169, 8]);
  ground(172, 177, 13, ROCK);
  enemy('sprite', 175, 12, 1.6);
  platform(173, 10, 3, SHELF);
  flake([174, 9]);
  icicle(177, 5);
  floe(179, 3, 216, 14, 4.4, 0.25);
  flake([182, 10]);
  floe(183.5, 3, 212, 18, 5, 0.75);
  flake([185, 8]);
  // The shelf is over the next block, so a high ride on this one is the way up.
  platform(187, 10, 3, SHELF);
  flake([188, 9], [189, 9]);
  floe(188.5, 3, 222, 8, 4, 0.4);
  ground(193, 200, 13, ROCK);
  enemy('sprite', 196, 12, 1.6);
  fill(197, 200, 5, 7, ROCK);
  icicle(198, 8);
  flake([198, 12]);

  // 5. Lighthouse Point: smaller blocks, one last lift, and the pier.
  ground(201, 210, 13);
  checkpoint(202, 13);
  enemy('bear', 207, 13, 2);
  flake([209, 10]);
  floe(212.5, 3, 216, 12, 4.4);
  flake([216, 10]);
  floe(217.5, 2, 214, 14, 4.4, 0.4);
  flake([218, 9]);
  floe(221.5, 3, 212, 18, 5, 0.8);
  flake([223, 8]);
  floe(226.5, 2.5, 214, 14, 4.4, 0.2);
  flake([229, 10]);
  ground(231, 240, 12);
  enemy('penguin', 236, 12, 3);
  flake([234, 11]);
  flake([241, 9], [242, 9]);
  ground(243, 250, 11);
  enemy('walrus', 247, 11, 2.4);
  platform(246, 8, 3);
  flake([247, 7]);
  flake([251, 8]);
  ground(253, W - 1, 12);
  enemy('walrus', 259, 12, 3);
  flake([256, 11], [263, 11]);
  tree(13, [204, 58]);
  tree(12, [232, 62], [239, 46]);
  tree(11, [244, 54]);

  return {
    ...done,
    id: 'sea',
    sea: 15 * TILE + 6,
    paved: 253 * TILE,
    start: { x: 3 * TILE, y: 14 * TILE },
    hut: null,
    gate: { x: 268 * TILE, y: 12 * TILE },
    sections: [
      { id: 'shore', name: 'Moonlit Shore', x: 0 },
      { id: 'floes', name: 'Floating Ice', x: 46 * TILE },
      { id: 'ship', name: 'Stuck Ship', x: 100 * TILE },
      { id: 'berg', name: 'Blue Cave', x: 152 * TILE },
      { id: 'light', name: 'Lighthouse Point', x: 201 * TILE },
    ],
    water: [[23, 10], [48, 22], [78, 12], [161, 11], [178, 15], [211, 20], [241, 2], [251, 2]].map(([x, w]) => ({ x: x * TILE, w: w * TILE })),
    cave: { x: 152 * TILE, w: 49 * TILE },
  };
}

/** Level 3, The Windy Peak: up a mountain on the wind, through a hollow in the rock, to an observatory under the stars. */
function buildPeak(): Level {
  const W = 252;
  const H = 57;
  const { fill, ground: raw, platform: shelf, flake: spot, enemy: put, checkpoint: lantern, icicle: hang, tree: plant, done } = sketch(W, H);
  // Heights here count up from the start of the trail, in tiles, because that's how the climb goes.
  const row = (up: number) => 52 - up;
  const ground = (x0: number, x1: number, up: number, kind = SNOW) => raw(x0, x1, row(up), kind);
  const platform = (x: number, up: number, w: number, kind = LOG) => shelf(x, row(up), w, kind);
  /** A snowflake in the `over`th tile above height `up`. */
  const flake = (x: number, up: number, over = 1) => spot([x, row(up + over)]);
  const enemy = (kind: EnemyKind, x: number, up: number, range?: number) => put(kind, x, row(up), range);
  const checkpoint = (x: number, up: number, classic = false) => lantern(x, row(up), classic);
  const tree = (up: number, ...at: [number, number][]) => plant(row(up), ...at);
  /** Solid rock from the top of the level down to height `up`. */
  const roof = (x0: number, x1: number, up: number) => fill(x0, x1, 0, row(up) - 1, ROCK);
  const icicle = (x: number, up: number) => hang(x, row(up));
  const mist = (x: number, w: number, up: number) => done.mist.push({ x: x * TILE, w: w * TILE, y: row(up) * TILE + 50 });
  /** Wind from height `from`, or out of the cloud in a gap, strong enough to step off at height `to`. */
  const wind = (x: number, w: number, from: number | null, to: number, period = 0, start = 0) => {
    const bottom = from === null ? done.mist[done.mist.length - 1].y : row(from) * TILE;
    done.winds.push({ x: x * TILE, w: w * TILE, top: row(to) * TILE - 8, bottom, period, start });
  };
  const bridge = (x: number, up: number, w: number) => {
    platform(x, up, w);
    done.bridges.push({ x: x * TILE, w: w * TILE, y: row(up) * TILE });
  };
  const cairn = (x: number, up: number) => done.cairns.push({ x: x * TILE + 8, y: row(up) * TILE });

  // 1. Pine Slope: the first wind has solid ground under it.
  ground(0, 11, 0);
  ground(12, 16, 1);
  ground(17, 31, 2);
  flake(7, 0);
  flake(8, 0);
  flake(14, 1, 2);
  enemy('penguin', 23, 2, 2.6);
  flake(23, 2, 3);
  wind(29, 3, 2, 8);
  flake(30, 4);
  flake(30, 6);
  flake(30, 8, 2);
  ground(32, 47, 8);
  enemy('wolf', 38, 8, 3);
  flake(36, 8);
  platform(39, 10, 3);
  flake(40, 10);
  platform(43, 12, 3);
  flake(44, 12);
  tree(0, [1, 66], [6, 44], [10, 54]);
  tree(2, [19, 70], [26, 50]);
  tree(8, [34, 58], [37, 44], [46, 62]);

  // 2. Rope Bridges: wind that comes straight out of the clouds.
  checkpoint(46, 8);
  mist(48, 10, 8);
  bridge(48, 8, 6);
  flake(51, 8);
  wind(54, 4, null, 11);
  flake(55, 9);
  flake(56, 11, 2);
  ground(58, 67, 11);
  enemy('owl', 62, 15, 3.4);
  flake(62, 11);
  flake(66, 11, 3);
  cairn(59, 11);
  mist(68, 12, 11);
  bridge(68, 11, 4);
  flake(70, 11);
  platform(73, 13, 3);
  flake(74, 13);
  platform(77, 14, 2);
  ground(80, 92, 15);
  flake(78, 14, 3);
  enemy('wolf', 86, 15, 3);
  flake(84, 15);
  wind(90, 3, 15, 20);
  flake(91, 17);
  flake(91, 20, 2);
  ground(93, 104, 20);
  tree(11, [65, 50]);
  tree(15, [82, 60], [86, 46]);
  flake(97, 20);
  tree(20, [95, 56]);

  // 3. Echo Hollow: shafts of wind inside the mountain. The second one stops to catch its breath.
  checkpoint(99, 20);
  ground(105, 116, 20, ROCK);
  roof(102, 111, 25);
  icicle(107, 25);
  flake(107, 20);
  wind(113, 4, 20, 26);
  flake(114, 22);
  flake(115, 24);
  flake(114, 26, 2);
  ground(117, 126, 26, ROCK);
  roof(112, 129, 32);
  checkpoint(118, 26, true);
  enemy('sprite', 122, 27, 1.6);
  platform(120, 29, 3, SHELF);
  flake(121, 29);
  icicle(125, 32);
  mist(127, 5, 25);
  platform(129, 26, 1, SHELF);
  flake(129, 26, 2);
  ground(132, 139, 25, ROCK);
  roof(130, 148, 36);
  flake(134, 25);
  wind(136, 4, 25, 30, 4.4);
  flake(137, 27);
  flake(138, 30, 2);
  ground(140, 148, 30, ROCK);
  enemy('sprite', 144, 31, 1.6);
  flake(141, 30);
  flake(147, 30);

  // 4. Owl Ridge: a river of wind to float across, then gusts to time.
  ground(149, 157, 30);
  checkpoint(150, 30);
  enemy('owl', 154, 34, 3.2);
  flake(154, 30);
  mist(158, 9, 30);
  wind(158, 9, null, 30);
  flake(160, 30, 2);
  flake(162, 30);
  flake(164, 30, 2);
  ground(167, 175, 30, ICE);
  enemy('penguin', 171, 30, 2);
  platform(171, 32, 3, SHELF);
  flake(172, 32);
  mist(176, 9, 30);
  bridge(176, 30, 4);
  flake(178, 30);
  wind(181, 4, null, 34, 4.2, 0.3);
  flake(182, 32);
  flake(183, 34, 2);
  ground(185, 194, 34);
  enemy('owl', 189, 38, 3.4);
  flake(189, 34);
  mist(195, 7, 34);
  platform(196, 35, 2, SHELF);
  platform(199, 36, 2, SHELF);
  flake(197, 35, 2);
  tree(30, [152, 48], [156, 60]);
  tree(34, [187, 52], [192, 44]);

  // 5. Summit: one last lift, and the road to the observatory.
  ground(202, 212, 36);
  checkpoint(203, 36);
  enemy('wolf', 207, 36, 2);
  flake(206, 36, 3);
  wind(210, 3, 36, 41);
  flake(211, 38);
  flake(211, 41, 2);
  ground(213, 223, 41);
  enemy('owl', 218, 45, 3.4);
  flake(218, 41);
  cairn(215, 41);
  mist(224, 3, 41);
  flake(225, 41, 3);
  ground(227, W - 1, 41);
  enemy('wolf', 232, 41, 3);
  flake(229, 41);
  flake(233, 41);
  tree(36, [205, 46]);
  tree(41, [220, 54], [229, 62]);

  return {
    ...done,
    id: 'peak',
    sea: null,
    paved: 227 * TILE,
    start: { x: 3 * TILE, y: row(0) * TILE },
    hut: null,
    gate: { x: 241 * TILE, y: row(41) * TILE },
    sections: [
      { id: 'slope', name: 'Pine Slope', x: 0 },
      { id: 'bridge', name: 'Rope Bridges', x: 47 * TILE },
      { id: 'hollow', name: 'Echo Hollow', x: 102 * TILE },
      { id: 'ridge', name: 'Owl Ridge', x: 149 * TILE },
      { id: 'summit', name: 'Summit', x: 201 * TILE },
    ],
    water: [],
    cave: { x: 102 * TILE, w: 47 * TILE },
  };
}

/** Level 4, The Bell Tower: across a sleeping village, up inside the tower and over the roofs, to wake everyone with the great bell. */
function buildTower(): Level {
  const W = 224;
  const H = 52;
  const { fill, ground: raw, platform: shelf, flake: spot, enemy: put, checkpoint: lantern, tree: plant, done } = sketch(W, H);
  // Heights count up from the village street, in tiles.
  const row = (up: number) => 47 - up;
  const ground = (x0: number, x1: number, up: number, kind = SNOW) => raw(x0, x1, row(up), kind);
  const platform = (x: number, up: number, w: number, kind = LOG) => shelf(x, row(up), w, kind);
  /** A tower floor, one tile thick. */
  const storey = (x0: number, x1: number, up: number) => fill(x0, x1, row(up), row(up), BRICK);
  const wall = (x0: number, x1: number, from: number, to: number) => fill(x0, x1, row(to), row(from) - 1, BRICK);
  /** A snowflake in the `over`th tile above height `up`. */
  const flake = (x: number, up: number, over = 1) => spot([x, row(up + over)]);
  const enemy = (kind: EnemyKind, x: number, up: number, range?: number) => put(kind, x, row(up), range);
  /** Every lantern here works in Classic too: it's a long way up. */
  const checkpoint = (x: number, up: number) => lantern(x, row(up), true);
  const tree = (up: number, ...at: [number, number][]) => plant(row(up), ...at);
  const mist = (x: number, w: number, up: number) => done.mist.push({ x: x * TILE, w: w * TILE, y: row(up) * TILE + 50 });
  /** `over` is how far the top of the bell passes above height `up` at its lowest, in pixels: low enough to freeze from there, high enough to be a step. */
  const bell = (x: number, up: number, start = 0, over = 30, swing = 0.5) => done.bells.push({ x: x * TILE, y: row(up) * TILE - over - 60, long: 60, swing, period: 4.4, start, clapper: false });
  const house = (x: number, w: number, up: number, roof: number) => {
    platform(x, roof, w);
    done.houses.push({ x: x * TILE, w: w * TILE, roof: row(roof) * TILE, y: row(up) * TILE });
  };

  // 1. Sleepy Village: the first bell swings over flat ground, with a snowflake that needs it.
  ground(0, 19, 0);
  flake(6, 0);
  flake(7, 0);
  bell(14.5, 0);
  flake(14, 0, 5);
  ground(20, 48, 1);
  enemy('hedgehog', 24, 1, 2.4);
  flake(24, 1, 3);
  platform(27, 3, 2);
  flake(28, 3);
  house(30, 6, 1, 5);
  flake(32, 5);
  flake(34, 5);
  house(38, 6, 1, 7);
  flake(40, 7);
  flake(42, 7);
  enemy('penguin', 40, 1, 3);
  flake(37, 1);
  tree(0, [2, 58], [10, 44], [18, 50]);
  tree(1, [22, 62], [36, 40], [45, 56]);

  // 2. Foggy Square: bells as stepping stones. Wherever a bell stops, both sides of its gap are in reach.
  checkpoint(46, 1);
  mist(49, 5, 1);
  bell(51.5, 1, 0.2, 26, 0.35);
  flake(51, 1, 5);
  ground(54, 66, 1);
  enemy('hedgehog', 60, 1, 3);
  flake(58, 1);
  platform(62, 3, 3);
  flake(63, 3);
  flake(65, 1);
  mist(67, 11, 1);
  bell(69.5, 1, 0, 26, 0.35);
  flake(70, 1, 5);
  platform(72, 1, 3);
  ground(78, 90, 2);
  checkpoint(79, 2);
  flake(81, 2);
  enemy('bear', 85, 2, 2);
  flake(85, 2, 3);
  flake(88, 2);
  tree(1, [57, 60], [65, 46]);
  tree(2, [79, 52], [82, 40], [88, 64]);

  // 3. Winding Stair: up through the floors of the tower, back and forth, with one bell at the bottom. A slip only drops her a floor.
  ground(91, 124, 2, BRICK);
  wall(91, 93, 6, 36);
  wall(122, 124, 2, 28);
  wall(122, 124, 33, 36);
  wall(94, 121, 35, 36);
  checkpoint(95, 2);
  flake(98, 2);
  bell(110, 2);
  flake(110, 2, 5);
  platform(119, 4, 3);
  platform(116, 6, 3);
  flake(117, 6);
  platform(119, 8, 3);
  flake(120, 8);
  storey(99, 115, 9);
  flake(111, 9);
  enemy('penguin', 108, 9, 3);
  platform(98, 11, 3);
  storey(94, 97, 13);
  flake(95, 13);
  platform(100, 15, 3);
  flake(101, 15);
  storey(104, 117, 16);
  checkpoint(105, 16);
  enemy('sprite', 110, 17, 1.6);
  flake(108, 16);
  flake(113, 16, 3);
  platform(119, 18, 3);
  platform(115, 20, 3);
  flake(116, 20);
  storey(98, 112, 22);
  checkpoint(111, 22);
  flake(108, 22);
  flake(100, 22);
  platform(94, 24, 3);
  flake(95, 24);
  platform(97, 26, 3);
  platform(101, 28, 6);
  flake(104, 28);
  flake(108, 28, 3);
  platform(110, 28, 12);
  flake(118, 28);

  // 4. Tower Roofs: high above the fog.
  ground(125, 134, 28, BRICK);
  checkpoint(126, 28);
  flake(129, 28);
  flake(131, 28, 3);
  mist(135, 5, 28);
  bell(137.5, 28, 0.7, 26, 0.35);
  flake(137, 28, 5);
  ground(140, 147, 29, BRICK);
  checkpoint(141, 29);
  enemy('penguin', 144, 29, 2);
  flake(144, 29, 3);
  mist(148, 12, 29);
  bell(150.5, 29, 0.1, 26, 0.35);
  flake(150, 29, 5);
  platform(153, 30, 4);
  flake(158, 30, 3);
  ground(160, 171, 31, BRICK);
  checkpoint(161, 31);
  enemy('penguin', 165, 31, 2);
  flake(163, 31);
  bell(166, 31, 0.3);
  flake(166, 31, 5);
  platform(170, 33, 2);

  // 5. The Belfry: a bell in the way, then the great bell's clapper and the sleeper under it.
  ground(172, W - 1, 35, BRICK);
  checkpoint(173, 35);
  flake(175, 35);
  enemy('hedgehog', 180, 35, 3);
  flake(180, 35, 3);
  flake(183, 35);
  bell(187, 35, 0.4);
  flake(187, 35, 5);
  flake(191, 35);
  checkpoint(193, 35);
  done.bells.push({ x: 200 * TILE, y: row(35) * TILE - 32 - 84, long: 84, swing: 0.3, period: 4.8, start: 0, clapper: true });
  flake(196, 35);
  fill(203, 205, row(38), row(35) - 1, KEEPER);
  flake(204, 35, 5);
  flake(207, 35);

  return {
    ...done,
    id: 'tower',
    sea: null,
    paved: W * TILE,
    start: { x: 3 * TILE, y: row(0) * TILE },
    hut: null,
    lookBack: 262,
    keeper: { x: 204.5 * TILE, y: row(35) * TILE },
    gate: { x: 213 * TILE, y: row(35) * TILE },
    sections: [
      { id: 'village', name: 'Sleepy Village', x: 0 },
      { id: 'square', name: 'Foggy Square', x: 47 * TILE },
      { id: 'stair', name: 'Winding Stair', x: 91 * TILE },
      { id: 'roofs', name: 'Tower Roofs', x: 125 * TILE },
      { id: 'belfry', name: 'The Belfry', x: 172 * TILE },
    ],
    water: [],
    cave: { x: 91 * TILE, w: 34 * TILE, y: row(36) * TILE },
  };
}

/** Level 5, The Meltwater Mill: up a thawing valley, over waterfalls that freeze into stairs and round on the old wheels, to start the mill again. */
function buildMill(): Level {
  const W = 257;
  const H = 46;
  const { fill, ground: raw, platform: shelf, flake: spot, enemy: put, checkpoint: lantern, icicle: hang, tree: plant, floe, done } = sketch(W, H);
  // Heights count up from the start of the valley, in tiles.
  const row = (up: number) => 41 - up;
  const ground = (x0: number, x1: number, up: number, kind = SNOW) => raw(x0, x1, row(up), kind);
  const platform = (x: number, up: number, w: number, kind = LOG) => shelf(x, row(up), w, kind);
  /** A snowflake in the `over`th tile above height `up`. */
  const flake = (x: number, up: number, over = 1) => spot([x, row(up + over)]);
  const enemy = (kind: EnemyKind, x: number, up: number, range?: number) => put(kind, x, row(up), range);
  /** Every lantern works in Classic too, as in the tower. */
  const checkpoint = (x: number, up: number) => lantern(x, row(up), true);
  const tree = (up: number, ...at: [number, number][]) => plant(row(up), ...at);
  const roof = (x0: number, x1: number, up: number) => fill(x0, x1, 0, row(up) - 1, ROCK);
  /** Cold water in a gap whose lower bank is at height `up`. */
  const water: Level['water'] = [];
  const pool = (x: number, w: number, up: number) => water.push({ x: x * TILE, w: w * TILE, y: row(up) * TILE + 30 });
  /** `over` is how far the spout is above height `up`, in tiles. Steps are given in tiles across and pixels above `up`. */
  const fall = (x: number, w: number, up: number, over: number, steps: [number, number, number][], deep = false) => {
    const y = row(up) * TILE;
    done.falls.push({ x: x * TILE, w: w * TILE, top: y - over * TILE, bottom: deep ? y + 30 : y, steps: steps.map(([sx, sw, h]) => ({ x: sx * TILE, w: sw * TILE, y: y - h })) });
  };
  const wheel = (x: number, y: number, foot: number) => {
    done.wheels.push({ x: x * TILE, y, foot });
    for (let i = 0; i < WHEEL.boards; i++) done.floes.push({ x: x * TILE, w: WHEEL.boardW, y, rise: 0, period: 14, start: i / WHEEL.boards, wheel: done.wheels.length - 1 });
  };

  // 1. Thawing Valley: the first waterfall lands on flat ground, so a slip costs nothing.
  ground(0, 12, 0);
  flake(6, 0);
  flake(7, 0);
  flake(10, 0);
  ground(13, 23, 1);
  flake(15, 1, 2);
  fall(19.5, 4.5, 1, 6, [[19.5, 2.2, 22], [21.7, 2.3, 44]]);
  flake(22, 1, 5);
  ground(24, 35, 5);
  enemy('penguin', 30, 5, 3);
  flake(27, 5);
  flake(33, 5, 3);
  ground(36, 50, 3);
  flake(37, 3);
  enemy('hedgehog', 42, 3, 2.6);
  platform(40, 5, 3);
  flake(41, 5);
  flake(45, 3);
  tree(0, [2, 58], [10, 46]);
  tree(1, [17, 40]);
  tree(5, [26, 52], [34, 64]);
  tree(3, [39, 48], [48, 60]);

  // 2. Mill Brook: the same ice, now over water.
  checkpoint(47, 3);
  flake(49, 3);
  pool(51, 6, 3);
  fall(52.4, 3.2, 3, 5, [[52.4, 3.2, 6]], true);
  flake(53, 3, 3);
  ground(57, 66, 3);
  enemy('penguin', 62, 3, 2.6);
  flake(59, 3);
  platform(61, 5, 3);
  flake(62, 5);
  pool(67, 9, 3);
  floe(68, 3, row(3) * TILE + 8, 10, 4.6);
  flake(69, 3, 3);
  floe(72, 3, row(3) * TILE + 6, 12, 4.6, 0.5);
  flake(73, 3, 3);
  ground(76, 84, 3);
  checkpoint(77, 3);
  flake(80, 3);
  pool(85, 8, 3);
  fall(86, 7, 3, 7, [[86, 2.3, 8], [88.3, 2.3, 28], [90.6, 2.4, 48]], true);
  flake(89, 3, 4);
  flake(91, 3, 5);
  ground(93, 104, 7);
  enemy('bear', 100, 7, 2);
  flake(95, 7);
  flake(100, 7, 3);
  flake(103, 7);
  tree(3, [58, 52], [65, 44], [79, 56], [83, 44]);
  tree(7, [95, 60], [98, 42]);

  // 3. Behind the Falls: a cave the water has cut, with one climb and one crossing.
  ground(105, 122, 7, ROCK);
  roof(105, 115, 13);
  checkpoint(106, 7);
  flake(108, 7);
  enemy('sprite', 111, 8, 1.6);
  flake(114, 7);
  fall(116.5, 6.5, 7, 12, [[116.5, 2.2, 24], [118.7, 2.2, 48], [120.9, 2.1, 72]]);
  flake(119, 7, 5);
  flake(121, 7, 7);
  roof(116, 141, 19);
  ground(123, 132, 13, ROCK);
  checkpoint(124, 13);
  platform(126, 15, 3, SHELF);
  flake(127, 15);
  hang(130, row(19));
  flake(130, 13);
  pool(133, 6, 13);
  fall(134.4, 3.2, 13, 6, [[134.4, 3.2, 6]], true);
  flake(135, 13, 3);
  ground(139, 141, 13, ROCK);
  flake(140, 13);

  // 4. The Old Wheels: the first turns over solid ground, the second over water.
  ground(142, 159, 13);
  checkpoint(144, 13);
  flake(148, 13);
  flake(151, 13);
  wheel(156, row(13) * TILE - WHEEL.r - 6, row(13) * TILE);
  flake(155, 13, 8);
  ground(160, 171, 18);
  enemy('penguin', 165, 18, 3);
  flake(162, 18);
  flake(165, 18, 3);
  checkpoint(169, 18);
  pool(172, 8, 18);
  wheel(176, row(18) * TILE - 12, row(18) * TILE + 60);
  flake(174, 18, 5);
  flake(177, 18, 5);
  ground(180, 201, 18);
  flake(182, 18);
  enemy('hedgehog', 186, 18, 2.6);
  flake(186, 18, 3);
  tree(13, [146, 58], [150, 44]);
  tree(18, [163, 50], [183, 62], [189, 46]);

  // 5. The Meltwater Mill: a tall climb over solid ground, a last one over water, and the road to the mill.
  checkpoint(191, 18);
  flake(193, 18);
  fall(195.5, 6.5, 18, 8, [[195.5, 2.2, 24], [197.7, 2.2, 48], [199.9, 2.1, 72]]);
  flake(198, 18, 5);
  flake(200, 18, 7);
  ground(202, 210, 24);
  checkpoint(205, 24);
  enemy('penguin', 207, 24, 2);
  flake(207, 24, 3);
  flake(209, 24);
  pool(211, 8, 24);
  fall(212, 7, 24, 7, [[212, 2.3, 8], [214.3, 2.3, 28], [216.6, 2.4, 48]], true);
  flake(215, 24, 4);
  flake(217, 24, 5);
  ground(219, W - 1, 28);
  checkpoint(222, 28);
  flake(220, 28);
  enemy('bear', 227, 28, 2);
  flake(227, 28, 3);
  flake(231, 28);
  flake(233, 28);
  tree(24, [208, 48]);
  tree(28, [224, 54], [230, 66]);

  return {
    ...done,
    id: 'mill',
    sea: null,
    paved: 229 * TILE,
    start: { x: 3 * TILE, y: row(0) * TILE },
    hut: null,
    lookBack: 136,
    gate: { x: 242 * TILE, y: row(28) * TILE },
    sections: [
      { id: 'thaw', name: 'Thawing Valley', x: 0 },
      { id: 'brook', name: 'Mill Brook', x: 47 * TILE },
      { id: 'cascade', name: 'Behind the Falls', x: 105 * TILE },
      { id: 'wheels', name: 'The Old Wheels', x: 142 * TILE },
      { id: 'mill', name: 'The Mill', x: 191 * TILE },
    ],
    water,
    cave: { x: 105 * TILE, w: 37 * TILE },
  };
}

/** Where a wheel's board is, `phase` radians round from its left side. `y` is its top. */
export function boardAt(w: WheelSpec, phase: number): { x: number; y: number } {
  return { x: w.x - Math.cos(phase) * WHEEL.r - WHEEL.boardW / 2, y: w.y - Math.sin(phase) * WHEEL.r };
}

/** Where a bell is, `phase` radians into its swing. */
export function bellAt(b: BellSpec, phase: number): { x: number; y: number; w: number; h: number; lean: number } {
  const lean = Math.sin(phase) * b.swing;
  const [w, h] = b.clapper ? [BELL.clapperW, BELL.clapperH] : [BELL.w, BELL.h];
  return { x: b.x + Math.sin(lean) * b.long - w / 2, y: b.y + Math.cos(lean) * b.long, w, h, lean };
}
