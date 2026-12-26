// Everything only The Frozen Sea has: its horizon, the floating blocks, the stuck ship and the lighthouse.
import { ENDING, TILE, VIEW_H, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { hash, wave } from './noise.js';
const LINE = '#141d31';
function box(g, x, y, w, h, color) {
    g.fillStyle = LINE;
    g.fillRect(x - 1, y - 1, w + 2, h + 1);
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
}
/** An iceberg: lit on one side, with a broken reflection underneath. */
function berg(g, cx, base, w, h, seed, m) {
    const peak = 0.3 + hash(seed, 1) * 0.4;
    for (let i = 0; i < w; i++) {
        const t = i / w;
        const side = t < peak ? t / peak : (1 - t) / (1 - peak);
        const tall = Math.round(h * Math.min(1, side * 1.5) * (0.62 + side * 0.3 + (wave(i / 6, seed) - 0.5) * 0.3));
        const x = Math.round(cx - w / 2 + i);
        for (let y = 0; y < tall; y++) {
            const lit = t < peak + (wave(y / 4, seed + 7) - 0.5) * 0.25;
            g.fillStyle = y > tall - 2 ? m.snow : lit ? (y < 2 ? m.snowMid : m.snow) : y > tall - 4 ? m.snowMid : m.snowShade;
            g.fillRect(x, base - 1 - y, 1, 1);
        }
    }
    g.fillStyle = m.snowShade;
    for (let r = 0; r < Math.min(5, h / 4); r++) {
        const half = Math.round((w / 2) * (0.8 - r * 0.15));
        g.fillRect(Math.round(cx - half + hash(r, seed) * 6), base + 1 + r * 2, half, 1);
    }
}
/** The far shore, and the lighthouse she's heading for, still dark. */
export function coast(g, width, m) {
    const horizon = 118;
    g.fillStyle = m.trees[0];
    g.fillRect(0, horizon, width, VIEW_H - horizon);
    for (const [cx, w, h] of [[60, 90, 15], [170, 60, 9], [300, 150, 21], [440, 70, 10], [560, 120, 18], [690, 80, 12]])
        for (let i = 0; i < w; i++) {
            const tall = Math.round(Math.sin((i / w) * Math.PI) ** 0.7 * h * (0.75 + wave(i / 9, cx) * 0.4));
            const x = cx - w / 2 + i;
            g.fillStyle = m.snowShade;
            g.fillRect(x, horizon - tall, 1, tall);
            g.fillStyle = wave(i / 5, cx + 1) > 0.4 ? m.snow : m.snowMid;
            g.fillRect(x, horizon - tall, 1, Math.ceil(tall * 0.35));
        }
    const [x, y] = [306, horizon - 20];
    for (let i = 0; i < 24; i++) {
        const half = i < 5 ? 1 : 2;
        g.fillStyle = Math.floor(i / 5) % 2 ? m.rock : m.snow;
        g.fillRect(x - half, y - 22 + i, half * 2 + 1, 1);
        g.fillStyle = m.snowShade;
        g.fillRect(x + half, y - 22 + i, 1, 1);
    }
    g.fillStyle = m.rock;
    g.fillRect(x - 2, y - 27, 5, 1);
    g.fillRect(x - 1, y - 26, 3, 3);
    g.fillRect(x - 3, y - 23, 7, 1);
}
/** One of three bands of sea, nearer each time, with ice drifting on it. */
export function seaBand(g, i, width, m) {
    const top = [128, 146, 170][i];
    g.fillStyle = m.trees[i];
    g.fillRect(0, top, width, 240 - top);
    const wrapped = (x, fn) => [-width, 0, width].forEach((o) => fn(x + o));
    g.fillStyle = m.trees[Math.max(0, i - 1)];
    for (let n = 0; n < 40; n++) {
        const y = top + 3 + Math.floor(hash(n, 40 + i) * 40);
        wrapped(Math.floor(hash(n, 50 + i) * width), (x) => g.fillRect(x, y, 5 + Math.floor(hash(n, 60 + i) * 12), 1));
    }
    const n = [5, 4, 4][i];
    for (let k = 0; k < n; k++) {
        const w = [34, 54, 62][i] * (0.6 + hash(k, 70 + i) * 0.7);
        const h = [15, 23, 11][i] * (0.6 + hash(k, 80 + i) * 0.7);
        wrapped(((k + 0.2 + hash(k, 90 + i) * 0.6) / n) * width, (x) => berg(g, x, top + 3, Math.round(w), h, 100 + i * 10 + k, m));
    }
}
export function sun(g, x, y) {
    for (const [r, color] of [[30, '#ffd9a0'], [22, '#ffe7b0'], [15, '#fff7dc']])
        for (let dy = -r; dy <= r; dy++) {
            const half = Math.round(Math.sqrt(r * r - dy * dy));
            g.fillStyle = color;
            // The outer rings are broken lines, like the edges of the sky's bands.
            if (r === 15 || dy % (r === 30 ? 4 : 2) === 0)
                g.fillRect(x - half, y + dy, half * 2 + 1, 1);
        }
}
// ---- The floating blocks
const FLOE_H = 72;
const blocks = new Map();
/** Snow on top, ice below, and most of it under the water. */
function block(w) {
    let c = blocks.get(w);
    if (c)
        return c;
    let g;
    [c, g] = canvas(w, FLOE_H);
    for (let y = 0; y < FLOE_H; y++) {
        const cut = (seed) => Math.round((y < 2 ? 2 - y : 0) + Math.max(0, y - 44) ** 1.35 * 0.13 + (y > 8 ? wave(y / 7, seed) * 3 : 0));
        const l = cut(w);
        const r = w - 1 - cut(w + 1);
        for (let x = l; x <= r; x++) {
            const cap = 5 + Math.floor(wave(x / 5, w + 2) * 4);
            const edge = x === l || x === r || y === FLOE_H - 1;
            const facet = (x + Math.floor(y * 0.6) + Math.floor(y / 18) * 7) % 21;
            g.fillStyle = edge ? '#2f6490' : y < cap - 1 ? '#ffffff' : y < cap ? '#c4e4ef' : y === cap ? '#5fb0d2' : x < l + 3 ? '#d4f3f8' : x > r - 4 ? '#5fb0d2' : facet < 3 ? '#c4ecf4' : facet === 3 ? '#79c3dd' : '#97d8ea';
            g.fillRect(x, y, 1, 1);
        }
    }
    blocks.set(w, c);
    return c;
}
export function drawFloe(g, f, X, Y) {
    g.drawImage(block(Math.round(f.w)), Math.round(f.x) - X, Math.round(f.y) - Y);
}
/** The water in front, so whatever is in it looks wet. */
export function frontWater(g, level, floes, X, Y, t) {
    const swell = (x) => Math.round(Math.sin(x / 7 + t * 2) * 1.2);
    for (const w of level.water) {
        const l = Math.max(0, w.x - X);
        const r = Math.min(VIEW_W, w.x + w.w - X);
        const y = w.y ?? level.sea;
        if (r <= l || y === null)
            continue;
        const top = Math.round(y) - Y;
        g.globalAlpha = 0.72;
        g.fillStyle = '#23507c';
        for (let sx = l; sx < r; sx++)
            g.fillRect(sx, top + swell(sx + X) + 1, 1, VIEW_H);
        g.globalAlpha = 1;
        g.fillStyle = '#c4ebf5';
        for (let sx = l; sx < r; sx++)
            g.fillRect(sx, top + swell(sx + X), 1, 1);
    }
    if (level.sea === null)
        return;
    const top = Math.round(level.sea) - Y;
    // A little foam where each block meets the water.
    g.fillStyle = '#ffffff';
    for (const f of floes) {
        if (f.x + f.w < X - 8 || f.x > X + VIEW_W + 8)
            continue;
        const reach = 3 + Math.round(Math.sin(t * 3 + f.x) * 1.5);
        for (const [x, w] of [[f.x - reach, reach + 3], [f.x + f.w - 3, reach + 3]])
            g.fillRect(Math.round(x) - X, top + swell(Math.round(x)) + 1, w, 1);
    }
}
// ---- The shore and the ship
const SHIP = { stern: 113 * TILE, deck: 11 * TILE, high: 10 * TILE, bow: 138 * TILE };
export const CABIN = { x: SHIP.stern + 8, y: SHIP.high, w: 48, h: 30 };
/** Where the seal pup sleeps, on the ice past the bow. */
export const SEAL_AT = { x: 139 * TILE + 6, y: 14 * TILE + 1 };
export const SEAL = ['..........................', '....kkkkk.................', '..kksssssk................', '.ksssssssskkkkkk......kkk.', '.kskksskksssassakkk..kssk.', 'kkssssssssasssssssskkssk..', 'kkawwsssssssssasssssssk...', '.kwwwassssassssssssssskkk.', '..kkwwwaassssssassaassssk.', '....kkwwwwwwwwaaaaakkkkk..', '......kkkkkkkkkkkkk.......'];
function line(g, x0, y0, x1, y1, color) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    g.fillStyle = color;
    for (let i = 0; i <= n; i++)
        g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
}
/** Drawn once, behind the ground tiles. */
export function seaBehind(g) {
    const { stern, deck, high, bow } = SHIP;
    // Bowsprit
    for (let i = 0; i < 46; i++) {
        g.fillStyle = LINE;
        g.fillRect(bow - 6 + i, high + 6 - Math.floor(i * 0.42), 1, 6);
        g.fillStyle = i % 9 === 0 ? '#c4e4ef' : '#7a5140';
        g.fillRect(bow - 6 + i, high + 7 - Math.floor(i * 0.42), 1, 4);
    }
    // Two masts, with the yards to climb drawn as tiles.
    for (const [x, top] of [[1960, 50], [2096, 84]]) {
        for (const [tx, ty] of x === 1960 ? [[stern + 6, high - 2], [2096, 84]] : [[bow + 36, high - 10]])
            line(g, x, top + 3, tx, ty, '#4a5a7c');
        g.fillStyle = LINE;
        g.fillRect(x - 3, top, 7, deck - top);
        g.fillStyle = '#7a5140';
        g.fillRect(x - 2, top + 1, 5, deck - top);
        g.fillStyle = '#a3714f';
        g.fillRect(x - 2, top + 1, 1, deck - top);
        g.fillStyle = '#f3f8fa';
        g.fillRect(x - 3, top - 1, 7, 3);
        // A flag, frozen stiff.
        const w = x === 1960 ? 22 : 14;
        for (let i = 0; i < w; i++) {
            const dy = Math.round(Math.sin(i / 4) * 1.5);
            g.fillStyle = LINE;
            g.fillRect(x + 4 + i, top + 3 + dy, 1, 11 - Math.floor(i / 5));
            g.fillStyle = i > w - 3 ? '#8a4048' : '#d2555f';
            g.fillRect(x + 4 + i, top + 4 + dy, 1, 9 - Math.floor(i / 5));
            g.fillStyle = '#f3f8fa';
            g.fillRect(x + 4 + i, top + 4 + dy, 1, 1);
        }
    }
    // Rails
    for (const [l, r, y] of [[stern, 119 * TILE, high], [119 * TILE, 134 * TILE, deck], [134 * TILE, bow - 4, high]]) {
        for (let x = l + 2; x < r - 2; x += 12)
            box(g, x, y - 9, 2, 10, '#643f33');
        box(g, l, y - 11, r - l, 2, '#7a5140');
        g.fillStyle = '#f3f8fa';
        g.fillRect(l, y - 12, r - l, 1);
    }
    // The captain's cabin
    const c = CABIN;
    box(g, c.x, c.y - c.h, c.w, c.h, '#7a5140');
    for (let i = 0; i < c.h; i += 6) {
        g.fillStyle = '#54362f';
        g.fillRect(c.x, c.y - c.h + i + 5, c.w, 1);
    }
    box(g, c.x + 5, c.y - 20, 12, 20, '#54362f');
    g.fillStyle = '#e3cd92';
    g.fillRect(c.x + 14, c.y - 10, 2, 2);
    box(g, c.x + 25, c.y - 21, 15, 11, '#f6dc98');
    for (let i = -4; i < c.w + 4; i++) {
        const drop = 4 + Math.floor(wave(i / 4, 410) * 4);
        g.fillStyle = LINE;
        g.fillRect(c.x + i, c.y - c.h - 7, 1, drop + 5);
        g.fillStyle = i > c.w * 0.75 ? '#c4e4ef' : '#f3f8fa';
        g.fillRect(c.x + i, c.y - c.h - 6, 1, drop + 3);
    }
}
/** Drawn once, on top of the ground tiles. */
export function seaGround(g) {
    // An upturned rowboat on the beach.
    const [bx, by] = [9 * TILE + 8, 14 * TILE + 2];
    for (let i = 0; i < 38; i++) {
        const h = Math.round(Math.sqrt(1 - ((i - 18.5) / 19.5) ** 2) * 13);
        for (let y = 0; y < h; y++) {
            g.fillStyle = y === h - 1 || i === 0 || i === 37 ? LINE : y > h - 5 + wave(i / 4, 420) * 2 ? '#f3f8fa' : y % 4 === 3 ? '#54362f' : i % 13 === 6 ? '#643f33' : '#8d5d48';
            g.fillRect(bx + i, by - 1 - y, 1, 1);
        }
    }
    // Portholes, and snow drifted against the hull.
    for (const col of [120.5, 124.5, 128.5]) {
        const x = col * TILE;
        const y = 12 * TILE + 8;
        for (const [r, color] of [[5, LINE], [4, '#b98a45'], [3, '#24476b']])
            for (let dy = -r; dy <= r; dy++) {
                const half = Math.round(Math.sqrt(r * r - dy * dy));
                g.fillStyle = color;
                g.fillRect(x - half, y + dy, half * 2 + 1, 1);
            }
        g.fillStyle = '#a4dcee';
        g.fillRect(x - 1, y - 2, 2, 1);
    }
    const floor = 14 * TILE;
    for (let x = SHIP.stern; x < SHIP.bow + 14; x++) {
        const tall = 3 + Math.floor(wave(x / 13, 430) * 9) - Math.max(0, x - SHIP.bow);
        if (tall < 1)
            continue;
        g.fillStyle = '#f3f8fa';
        g.fillRect(x, floor - tall, 1, tall + 1);
        g.fillStyle = '#c4e4ef';
        g.fillRect(x, floor - Math.floor(tall / 2), 1, Math.floor(tall / 2) + 1);
    }
}
// ---- The lighthouse
/** Windows from the ground up, measured from the foot of the door. The last is the lamp. */
export const LIGHT_WINDOWS = [[33, -24], [49, -24], [-3, -58], [-3, -78], [-3, -98], [-3, -123]];
const TOWER = 108;
export function lighthouse(g, cx, y) {
    // The keeper's house
    box(g, cx + 20, y - 34, 44, 34, '#a4c3d6');
    for (let r = 0; r < 34; r += 6) {
        g.fillStyle = '#7fa3c4';
        g.fillRect(cx + 20, y - 34 + r, 44, 1);
    }
    box(g, cx + 50, y - 58, 8, 16, '#8a4048');
    g.fillStyle = '#f3f8fa';
    g.fillRect(cx + 49, y - 60, 10, 3);
    for (let i = 0; i < 16; i++) {
        const half = 12 + i;
        g.fillStyle = LINE;
        g.fillRect(cx + 42 - half - 1, y - 49 + i, half * 2 + 3, 1);
        g.fillStyle = i > 12 ? '#8fb9d3' : '#f3f8fa';
        g.fillRect(cx + 42 - half, y - 49 + i, half * 2 + 1, 1);
    }
    // The tower, in red and white bands
    for (let i = 0; i < TOWER; i++) {
        const half = Math.round(25 - (i / TOWER) * 10);
        const red = Math.floor(i / 22) % 2 === 1;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, y - 1 - i, half * 2 + 3, 1);
        for (let dx = -half; dx <= half; dx++) {
            const k = dx / half;
            const joint = i % 7 === 0 || (dx + 60 + (Math.floor(i / 7) % 2) * 6) % 12 === 0;
            const tone = k > 0.62 ? 2 : k < -0.7 ? 0 : 1;
            g.fillStyle = red ? (joint ? ['#c4565e', '#a8444d', '#6d3340'] : ['#e07a7d', '#c4505a', '#8a4048'])[tone] : (joint ? ['#e2eef4', '#c3d9e5', '#7fa3c4'] : ['#ffffff', '#e9f3f7', '#a9c6da'])[tone];
            g.fillRect(cx + dx, y - 1 - i, 1, 1);
        }
    }
    // Gallery, lamp room and dome
    const top = y - TOWER;
    box(g, cx - 20, top - 5, 41, 5, '#3b4a66');
    g.fillStyle = '#f3f8fa';
    g.fillRect(cx - 20, top - 6, 41, 2);
    for (let x = -19; x <= 19; x += 6) {
        g.fillStyle = LINE;
        g.fillRect(cx + x, top - 13, 1, 8);
    }
    g.fillRect(cx - 19, top - 13, 38, 1);
    box(g, cx - 10, top - 24, 21, 19, '#2f4d74');
    g.fillStyle = '#55789f';
    g.fillRect(cx - 8, top - 22, 3, 13);
    g.fillStyle = LINE;
    for (const x of [-4, 4])
        g.fillRect(cx + x, top - 24, 1, 19);
    for (let i = 0; i < 12; i++) {
        const half = Math.round(Math.sqrt(1 - ((11 - i) / 12) ** 2) * 13);
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, top - 36 + i, half * 2 + 3, 1);
        g.fillStyle = i < 5 ? '#f3f8fa' : '#8a4048';
        g.fillRect(cx - half, top - 36 + i, half * 2 + 1, 1);
    }
    g.fillStyle = '#e3cd92';
    g.fillRect(cx - 1, top - 42, 3, 6);
    for (const [dx, dy] of LIGHT_WINDOWS.slice(0, -1)) {
        box(g, cx + dx, y + dy, 5, 9, '#2f4d74');
        g.fillStyle = '#f3f8fa';
        g.fillRect(cx + dx - 1, y + dy + 9, 7, 2);
    }
    // The door
    for (let i = 0; i < 40; i++) {
        const half = i < 14 ? Math.round(Math.sqrt(1 - ((14 - i) / 14) ** 2) * 14) : 14;
        if (half < 1)
            continue;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 3, y - 41 + i, half * 2 + 6, 1);
        g.fillStyle = '#c4e4ef';
        g.fillRect(cx - half - 2, y - 41 + i, half * 2 + 4, 1);
        for (let dx = -half; dx < half; dx++) {
            g.fillStyle = dx === 0 || dx === -1 ? '#1c3450' : i % 13 === 4 ? '#e3cd92' : (dx + 60) % 5 === 0 ? '#2b4a6e' : '#3d6a96';
            g.fillRect(cx + dx, y - 41 + i, 1, 1);
        }
    }
}
/** The lamp once it's lit, turning slowly. */
export function beam(g, x, y, t, calm) {
    const age = t - ENDING.windows - (LIGHT_WINDOWS.length - 1) * 0.38;
    if (age < 0)
        return;
    const turn = calm ? 0.5 : age * 0.9;
    const cy = y - TOWER - 15;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const side of [0, Math.PI]) {
        const c = Math.cos(turn + side);
        const long = Math.round(Math.abs(c) * 230 * Math.min(1, age * 1.5));
        const dir = c > 0 ? 1 : -1;
        g.fillStyle = '#ffe9a8';
        for (let i = 8; i < long; i += 2) {
            g.globalAlpha = 0.34 * (1 - i / (long + 30));
            const half = 4 + i * 0.13;
            g.fillRect(x + dir * i - (dir < 0 ? 2 : 0), Math.round(cy - half), 2, Math.round(half * 2));
        }
    }
    g.restore();
    g.fillStyle = '#fff3cf';
    g.fillRect(x - 8, cy - 8, 17, 15);
    g.fillStyle = '#ffffff';
    g.fillRect(x - 4, cy - 5, 9, 9);
}
/** A few birds heading out for the day, and golden snow for anyone who found every snowflake. */
export function daybreak(g, t, gold) {
    if (gold)
        for (let i = 0; i < 70; i++) {
            const x = Math.round(hash(i, 450) * VIEW_W + Math.sin(t + i) * 6);
            const y = Math.round((hash(i, 451) * 160 + t * (10 + hash(i, 452) * 14)) % 160);
            const big = i % 5 === 0;
            g.fillStyle = Math.sin(t * 3 + i * 1.9) > 0.3 ? '#fffbe8' : '#d99a2b';
            g.fillRect(x, y, big ? 3 : 2, big ? 1 : 2);
            if (big)
                g.fillRect(x + 1, y - 1, 1, 3);
        }
    for (let i = 0; i < 6; i++) {
        const x = Math.round(-20 + (t * 20 + i * 47) % (VIEW_W + 40));
        const y = Math.round(34 + hash(i, 440) * 44 + Math.sin(t + i) * 3);
        const up = Math.floor(t * 5 + i) % 2;
        g.fillStyle = '#f3f8fa';
        g.fillRect(x, y, 2, 1);
        for (const d of [-1, 1]) {
            g.fillRect(x + (d < 0 ? -2 : 2), y - 1 + (up ? 0 : 1), 2, 1);
            g.fillRect(x + (d < 0 ? -4 : 4), y - (up ? 2 : 0) + (up ? 0 : 1), 2, 1);
        }
    }
}
