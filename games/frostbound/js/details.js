// The small things that make each section its own place. None of it affects play.
import { ENDING, TILE, VIEW_H, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { hash, wave } from './noise.js';
import { ICE } from './level.js';
import { isSolid, tileAt } from './physics.js';
/** The y of the first solid tile at or below row `from`, or null over a gap. */
export function surface(level, x, from = 6) {
    const col = Math.floor(x / TILE);
    for (let row = from; row < level.h; row++)
        if (isSolid(tileAt(level, col, row)))
            return row * TILE;
    return null;
}
/** True if the ground is level for `r` pixels either side of x. */
function flat(level, x, r) {
    const y = surface(level, x);
    return y !== null && surface(level, x - r) === y && surface(level, x + r) === y;
}
export const LAMPS = [-24, 24];
/** Every window in the palace, from the bottom up, measured from the foot of the gate. */
export const WINDOWS = [[-49, -34], [43, -34], [-28, -40], [23, -40], [-49, -62], [43, -62], [-3, -86]];
const STATUES = [222, 248, 269, 278];
const BANNERS = [226, 236, 256, 271, 275];
/** Big crystals on the grotto wall: column, row of the foot, height, and which colour. */
const CRYSTALS = [[164.6, 13.6, 34, 0], [170.4, 13.7, 26, 1], [175.6, 13.6, 38, 1], [181.6, 12.6, 30, 0], [189.6, 13.5, 40, 0], [194.2, 13.4, 28, 1], [198.4, 11.6, 32, 1], [204, 12.5, 36, 0], [211, 12.6, 30, 1]];
const DRIPS = [165, 171, 175, 179, 183, 190, 194, 200, 206, 211];
/** Drawn once, behind the ground tiles. */
export function behind(g, level, art) {
    for (const col of STATUES) {
        const x = col * TILE + 8;
        const y = surface(level, x);
        if (y === null)
            continue;
        const s = art.statues[STATUES.indexOf(col) % art.statues.length];
        statue(g, s, x, y);
    }
    for (const col of BANNERS) {
        const x = col * TILE + 8;
        const y = surface(level, x);
        if (y === null)
            continue;
        g.fillStyle = '#141d31';
        g.fillRect(x - 2, y - 64, 5, 65);
        g.fillRect(x - 2, y - 61, 22, 4);
        g.fillStyle = '#b98a45';
        g.fillRect(x - 1, y - 63, 3, 63);
        g.fillRect(x, y - 60, 19, 2);
        g.fillStyle = '#e3cd92';
        g.fillRect(x - 1, y - 63, 1, 63);
        g.fillRect(x - 2, y - 67, 5, 4);
    }
}
function statue(g, s, x, y) {
    const w = 30;
    g.fillStyle = '#141d31';
    g.fillRect(x - w / 2 - 1, y - 21, w + 2, 22);
    for (let r = 0; r < 20; r++) {
        const wide = r < 4 || r > 15 ? 0 : 2;
        g.fillStyle = r < 2 ? '#c4e4ef' : r === 4 || r === 15 ? '#4d6f96' : '#7fa3c4';
        g.fillRect(x - w / 2 + wide, y - 20 + r, w - wide * 2, 1);
        g.fillStyle = '#4d6f96';
        g.fillRect(x + w / 2 - wide - 4, y - 20 + r, 4, 1);
    }
    // A small carved diamond.
    g.fillStyle = '#c4e4ef';
    for (let i = -3; i <= 3; i++)
        g.fillRect(x - 2 + i, y - 10 - (3 - Math.abs(i)), 1, (3 - Math.abs(i)) * 2 + 1);
    g.drawImage(s.right, Math.round(x - s.w / 2), y - 20 - s.h);
}
/** Drawn once, on top of the ground tiles. */
export function onGround(g, level) {
    const start = (id) => level.sections.find((s) => s.id === id).x;
    const free = (x, r = 34) => level.signs.every((s) => Math.abs(s.x - x) > r);
    // Meadow and woods: dry grass, berry shrubs and the tracks of something small.
    for (let x = 10; x < start('stream') - 20; x += 7 + Math.floor(hash(x, 700) * 16)) {
        const meadow = x < start('woods');
        if (hash(x, 701) > (meadow ? 0.72 : 0.4) || !flat(level, x, 5))
            continue;
        const y = surface(level, x);
        for (let i = 0; i < 5; i++) {
            const h = 3 + Math.floor(hash(x + i, 702) * 6);
            const lean = Math.round((i - 2) * 0.8);
            g.fillStyle = ['#a98f4f', '#c9b16a', '#7f7a48'][i % 3];
            g.fillRect(x + i * 2 - 4, y - h + 2, 1, h);
            g.fillRect(x + i * 2 - 4 + Math.sign(lean), y - h + 1, 1, 2);
        }
    }
    for (let x = 60; x < start('woods') + 700; x += 90 + Math.floor(hash(x, 710) * 130)) {
        if (!flat(level, x, 12) || !free(x, 46))
            continue;
        shrub(g, x, surface(level, x) + 2, 9 + Math.floor(hash(x, 711) * 5));
    }
    for (const [from, n] of [[26, 11], [380, 12], [830, 14], [1490, 12], [2170, 9]]) {
        for (let i = 0; i < n; i++) {
            const x = from + i * 9;
            const y = surface(level, x);
            if (y === null || !flat(level, x, 4))
                continue;
            g.fillStyle = '#7fa9c6';
            g.fillRect(x, y + 1, 2, 1);
            g.fillRect(x + 3, y + 2, 2, 1);
        }
    }
    // Stream: old cracks in the ice.
    for (let col = 100; col < 133; col++) {
        if (tileAt(level, col, surface(level, col * TILE + 8) === null ? 0 : surface(level, col * TILE + 8) / TILE) !== ICE || hash(col, 720) > 0.55)
            continue;
        let x = col * TILE + hash(col, 721) * 14;
        let y = surface(level, col * TILE + 8) + 1;
        let dir = hash(col, 722) > 0.5 ? 1 : -1;
        const n = 9 + Math.floor(hash(col, 723) * 20);
        for (let i = 0; i < n; i++) {
            if (tileAt(level, Math.floor(x / TILE), Math.floor(y / TILE)) !== ICE)
                break;
            g.fillStyle = '#2f6fa0';
            g.fillRect(Math.floor(x), Math.floor(y), 1, 1);
            g.fillStyle = '#e6fafd';
            g.fillRect(Math.floor(x) + 1, Math.floor(y), 1, 1);
            if (hash(i, col + 730) > 0.72)
                dir = -dir;
            x += dir * (hash(i, col + 740) > 0.35 ? 1 : 0);
            if (i === 5)
                for (let k = 1; k < 6; k++)
                    if (tileAt(level, Math.floor((x - dir * k) / TILE), Math.floor((y + k * 0.6) / TILE)) === ICE)
                        g.fillRect(Math.floor(x - dir * k), Math.floor(y + k * 0.6), 1, 1);
            y += hash(i, col + 750) > 0.25 ? 1 : 0;
        }
    }
}
function shrub(g, x, y, r) {
    for (let dy = 0; dy < r; dy++) {
        const half = Math.round(Math.sqrt(1 - ((dy + 1) / r) ** 2) * r * 1.15 + hash(dy, x) * 2);
        g.fillStyle = '#141d31';
        g.fillRect(x - half - 1, y - dy - 1, half * 2 + 2, 1);
        for (let dx = -half; dx < half; dx++) {
            const n = hash(x + dx, dy + 40);
            g.fillStyle = dy > r * 0.62 && n > 0.2 ? (dx > half * 0.3 ? '#c4e4ef' : '#f3f8fa') : n > 0.93 ? '#d2555f' : n > 0.55 ? '#3b7072' : '#28535c';
            g.fillRect(x + dx, y - dy - 1, 1, 1);
        }
    }
}
/** Drawn once: the tall crystals at the back of the cave. */
export function crystals(g, solid) {
    for (const [col, row, h, kind] of CRYSTALS) {
        const [dark, mid, light] = kind ? ['#4b3f86', '#7d68c4', '#b7a2ee'] : ['#2b5f8c', '#4697bd', '#92dbe8'];
        for (const [ox, k, lean] of [[-9, 0.55, -0.25], [9, 0.66, 0.22], [0, 1, 0.05]]) {
            const tall = Math.round(h * k);
            const half = Math.max(2, Math.round(tall / 8));
            for (let i = 0; i < tall; i++) {
                const w = Math.min(half, Math.ceil(i / 1.6));
                const cx = Math.round(col * TILE + ox + lean * (tall - i));
                const y = Math.round(row * TILE) - tall + i;
                for (let dx = -w; dx <= w; dx++) {
                    if (solid(cx + dx, y))
                        continue;
                    g.fillStyle = Math.abs(dx) === w ? dark : dx < 0 ? (dx === -w + 1 ? light : mid) : dx === 0 ? light : dark;
                    g.fillRect(cx + dx, y, 1, 1);
                }
            }
        }
    }
}
const FOX = ['.......................', '..............k...k....', '...kkkkkkk....kJkkJk...', '..kJJJJJJJkkkkkJJJJk...', '.kJJJJJJJJJJJJJJJkJwk..', 'kJJJJJJJJJJJJJJJJJwwwk.', 'kwwJJJJJJJJJJJJjjjjwk..', '.kwwwwjjjjjjjjjjjkkk...', '..kkkkkkkkkkkkkkk......'];
const FOX_COLORS = { k: '#141d31', J: '#d07a45', j: '#a3563a', w: '#f3f8fa' };
function halo(r, color) {
    const [c, g] = canvas(r * 2, r * 2);
    g.fillStyle = color;
    for (let y = 0; y < r * 2; y++)
        for (let x = 0; x < r * 2; x++) {
            const d = Math.hypot(x - r + 0.5, y - r + 0.5) / r;
            if (d >= 1)
                continue;
            g.globalAlpha = Math.ceil((1 - d) * 5) / 5 * 0.42;
            g.fillRect(x, y, 1, 1);
        }
    return c;
}
/** Everything small that moves by itself. */
export class Details {
    constructor(level) {
        this.level = level;
        this.glows = [halo(38, '#5fc3e0'), halo(38, '#9a7fe6')];
        this.warm = halo(20, '#f6c46a');
        this.ice = [];
        // Runs of ice at the surface, for the light that slides across them.
        let run = null;
        for (let col = 0; col <= level.w; col++) {
            const y = surface(level, col * TILE + 8);
            const ice = y !== null && tileAt(level, col, y / TILE) === ICE;
            if (run && (!ice || run[2] !== y)) {
                this.ice.push(run);
                run = null;
            }
            if (ice)
                run ? (run[1] = (col + 1) * TILE) : (run = [col * TILE, (col + 1) * TILE, y]);
        }
    }
    /** The surface of the ice she's standing on, if she is. */
    iceAt(x, feet) {
        return this.ice.some(([l, r, y]) => x > l + 6 && x < r - 6 && Math.abs(feet - y) < 1);
    }
    draw(g, X, Y, t, calm) {
        const seen = (x, m) => x > X - m && x < X + VIEW_W + m;
        const still = calm ? 0 : t;
        for (const [l, r, y] of this.ice) {
            if (r < X || l > X + VIEW_W)
                continue;
            // Slanted light passing over, and a few glints that come and go.
            const sweep = l - 40 + ((still * 34 + l * 0.7) % (r - l + 160));
            g.fillStyle = '#e6fafd';
            for (let i = 0; i < 24; i++)
                for (const [at, w] of [[0, 4], [9, 2]]) {
                    const x0 = Math.max(l + 1, Math.round(sweep + at - i * 0.7));
                    const x1 = Math.min(r - 1, Math.round(sweep + at + w - i * 0.7));
                    if (x1 > x0 && (i < 12 || i % 2))
                        g.fillRect(x0 - X, y + 2 + i - Y, x1 - x0, 1);
                }
            for (let x = l + 12, i = 0; x < r - 6; x += 23, i++) {
                const on = Math.sin(still * 1.7 + x) > 0.75;
                if (!on)
                    continue;
                g.fillStyle = '#ffffff';
                const gy = y + 5 + Math.floor(hash(x, 5) * 16) - Y;
                g.fillRect(x - X - 2, gy, 5, 1);
                g.fillRect(x - X, gy - 2, 1, 5);
            }
        }
        const h = this.level.hut;
        if (seen(h.x + 40, 120)) {
            // Firelight in the window.
            const f = calm ? 0.5 : hash(Math.floor(t * 9), 3) * 0.5 + hash(Math.floor(t * 3.3), 4) * 0.5;
            const wx = h.x + 36 - X;
            const wy = h.y - 22 - Y;
            g.globalAlpha = 0.55 + f * 0.45;
            g.drawImage(this.warm, wx - 10, wy - 13);
            g.globalAlpha = 1;
            g.fillStyle = f > 0.62 ? '#fff3cf' : f > 0.35 ? '#f6dc98' : '#eebd74';
            for (const [dx, dy, w, hh] of [[0, 0, 9, 6], [10, 0, 9, 6], [0, 7, 9, 6], [10, 7, 9, 6]])
                g.fillRect(wx + dx, wy + dy, w, hh);
            g.fillStyle = '#e59a4f';
            const flame = 2 + Math.floor(f * 4);
            g.fillRect(wx + 12, wy + 13 - flame, 5, flame);
            // A fox asleep by the wall.
            const fx = h.x + 74 - X;
            const fy = h.y - FOX.length + 1 - Y;
            const breath = !calm && Math.sin(t * 1.8) > 0.2 ? 1 : 0;
            FOX.forEach((row, y) => {
                for (let x = 0; x < row.length; x++)
                    if (row[x] !== '.') {
                        g.fillStyle = FOX_COLORS[row[x]];
                        g.fillRect(fx + x, fy + y - (y < 5 && x < 13 ? breath : 0), 1, 1 + (y === 4 && x < 13 ? breath : 0));
                    }
            });
            if (!calm)
                for (let i = 0; i < 2; i++) {
                    const k = (t * 0.32 + i / 2) % 1;
                    if (k > 0.85)
                        continue;
                    const zx = Math.round(fx + 20 + k * 8 + Math.sin(k * 7) * 2);
                    const zy = Math.round(fy - 2 - k * 18);
                    const s = k > 0.4 ? 4 : 3;
                    g.fillStyle = '#c4e4ef';
                    g.fillRect(zx, zy, s, 1);
                    g.fillRect(zx, zy + s, s, 1);
                    for (let d = 1; d < s; d++)
                        g.fillRect(zx + s - d, zy + d, 1, 1);
                }
        }
        CRYSTALS.forEach(([col, row, tall, kind], i) => {
            const x = col * TILE;
            if (!seen(x, 50))
                return;
            g.globalAlpha = 0.5 + Math.sin(still * 1.3 + i * 2) * 0.22;
            g.drawImage(this.glows[kind], Math.round(x - 38 - X), Math.round(row * TILE - tall * 0.55 - 38 - Y));
            g.globalAlpha = 1;
            const k = (still * 0.4 + i * 0.37) % 1;
            g.fillStyle = '#ffffff';
            if (k < 0.12) {
                const sx = Math.round(x - 3 - X);
                const sy = Math.round(row * TILE - tall * 0.7 - Y);
                g.fillRect(sx - 2, sy, 5, 1);
                g.fillRect(sx, sy - 2, 1, 5);
            }
        });
        if (!calm)
            for (const [i, col] of DRIPS.entries()) {
                const x = col * TILE + 4;
                if (!seen(x, 8))
                    continue;
                let top = 0;
                while (isSolid(tileAt(this.level, col, top / TILE)))
                    top += TILE;
                const floor = surface(this.level, x, top / TILE);
                if (floor === null)
                    continue;
                const k = (t + i * 1.31) % (3.2 + (i % 3));
                g.fillStyle = '#8fd3e8';
                if (k < 1)
                    g.fillRect(x - X, top - Y, 1, 1 + Math.floor(k * 3));
                else {
                    const y = top + 230 * (k - 1) ** 2;
                    if (y < floor)
                        g.fillRect(x - X, Math.round(y - Y), 1, 3);
                    else {
                        const s = k - 1 - Math.sqrt((floor - top) / 230);
                        if (s < 0.25)
                            for (const d of [-1, 1])
                                g.fillRect(Math.round(x + d * (2 + s * 22) - X), Math.round(floor - 2 - Math.sin(s * 12.5) * 5 - Y), 1, 1);
                    }
                }
            }
        for (const col of BANNERS) {
            const x = col * TILE + 8;
            const y = surface(this.level, x);
            if (!seen(x, 30) || y === null)
                continue;
            for (let i = 0; i < 16; i++) {
                const sway = calm ? 0 : Math.round(Math.sin(t * 2.2 - i * 0.32 + col) * 1.4);
                const len = 30 - Math.abs(i - 7.5) * 0.9 + (i > 4 && i < 11 ? 3 : 0);
                for (let r = 0; r < len; r++) {
                    const edge = i === 0 || i === 15 || r > len - 2;
                    const dx = Math.abs(i - 7.5);
                    const dy = Math.abs(r - 13);
                    const flake = dy + dx < 7.6 && (dx < 1 || dy < 1 || Math.abs(dx - dy) < 0.8);
                    g.fillStyle = edge ? '#e3cd92' : flake ? '#f3f8fa' : i % 8 < 4 ? '#3d5f9a' : '#345189';
                    g.fillRect(x + 3 + i - X, y - 58 + r + (r > 3 ? sway : 0) - Y, 1, 1);
                }
            }
        }
        const gate = this.level.gate;
        if (seen(gate.x, 120))
            for (const dx of LAMPS) {
                g.globalAlpha = 0.65 + Math.sin(still * 5 + dx) * 0.08;
                g.drawImage(this.warm, gate.x + dx - 20 - X, gate.y - 48 - Y);
                g.globalAlpha = 1;
                g.fillStyle = '#141d31';
                g.fillRect(gate.x + dx - 3 - X, gate.y - 32 - Y, 6, 9);
                g.fillStyle = '#fff3cf';
                g.fillRect(gate.x + dx - 2 - X, gate.y - 31 - Y, 4, 7);
                g.fillStyle = '#b98a45';
                g.fillRect(gate.x + dx - 3 - X, gate.y - 33 - Y, 6, 2);
            }
    }
    // ---- The ending. `t` counts from the moment she reaches the gate.
    /** Which window has just lit up at this moment, for its bell, or -1. */
    static lit(t) {
        return Math.min(WINDOWS.length, Math.floor((t - ENDING.windows) / 0.38) + 1) - 1;
    }
    /** The doors swing back and the windows come on, one floor at a time. */
    palace(g, X, Y, t) {
        const { x, y } = this.level.gate;
        const open = Math.min(1, Math.max(0, t / 0.9));
        for (let i = 0; i < 40; i++) {
            const half = i < 14 ? Math.round(Math.sqrt(1 - ((14 - i) / 14) ** 2) * 14) : 14;
            const gap = Math.min(half, Math.round(open * 12));
            if (gap < 1)
                continue;
            const sy = y - 41 + i - Y;
            g.fillStyle = '#f6dc98';
            g.fillRect(x - gap - X, sy, gap * 2, 1);
            g.fillStyle = '#fff3cf';
            const inner = Math.floor(gap * 0.6);
            g.fillRect(x - inner - X, sy, inner * 2, 1);
        }
        for (let i = 0; i <= Details.lit(t); i++) {
            const [dx, dy] = WINDOWS[i];
            const age = t - ENDING.windows - i * 0.38;
            const sx = x + dx - X;
            const sy = y + dy - Y;
            g.globalAlpha = age < 0.25 ? 1 : 0.7;
            g.drawImage(this.warm, sx - 18, sy - 16);
            g.globalAlpha = 1;
            g.fillStyle = '#f6dc98';
            g.fillRect(sx, sy, 5, 9);
            g.fillStyle = age < 0.25 ? '#ffffff' : '#fff3cf';
            g.fillRect(sx + 1, sy + 1, age < 0.25 ? 3 : 1, 6);
        }
    }
    /** Her snowflakes wind up around the tallest tower and into the sky. */
    spiral(g, art, X, Y, t, count, gold) {
        const { x, y } = this.level.gate;
        const s = art.flake[1];
        for (let i = 0; i < count; i++) {
            const k = (t - ENDING.spiral - i * 0.05) / 3.4;
            if (k <= 0 || k >= 1)
                continue;
            const a = k * 9 + i * 2.4;
            const r = 14 + k * 74;
            const sx = Math.round(x + Math.cos(a) * r - X);
            const sy = Math.round(y - 20 - k * 190 + Math.sin(a) * r * 0.24 - Y);
            if (k < 0.72)
                g.drawImage(s.right, sx - 4, sy - 4);
            else {
                g.fillStyle = gold ? '#ffe9a8' : '#ffffff';
                g.fillRect(sx - 1, sy, 3, 1);
                g.fillRect(sx, sy - 1, 1, 3);
            }
        }
    }
}
/** Curtains of light behind the palace. Gold for anyone who found every snowflake. */
export function aurora(g, t, strength, gold) {
    if (strength <= 0)
        return;
    g.globalCompositeOperation = 'lighter';
    const colors = gold ? ['#fff0b8', '#ffd25e', '#f0a03c', '#b85a7a'] : ['#d6fff0', '#66dcb8', '#3a9ab0', '#5f5fae'];
    for (const [n, base, tall, speed] of [[0, 62, 50, 0.22], [1, 88, 58, -0.16]])
        for (let x = 0; x < VIEW_W; x += 2) {
            let foot = Math.round(base + Math.sin(x / 41 + t * speed * 2 + n * 2) * 13 + Math.sin(x / 17 - t * speed) * 4);
            const h = (tall * 0.5 + wave(x / 7 + t * speed * 5, 95 + n) * tall) * strength;
            for (let c = 0; c < 4; c++) {
                g.globalAlpha = [0.6, 0.5, 0.38, 0.22][c] * strength;
                g.fillStyle = colors[c];
                const part = Math.max(1, Math.round(h * [0.08, 0.27, 0.33, 0.32][c]));
                foot -= part;
                g.fillRect(x, foot, 2, part);
            }
        }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (!gold)
        return;
    g.fillStyle = '#fff3cf';
    for (let i = 0; i < 34 * strength; i++)
        if (Math.sin(t * 2 + i * 1.9) > 0.2)
            g.fillRect(Math.floor(hash(i, 81) * VIEW_W), Math.floor(hash(i, 82) * VIEW_H * 0.5), 1, 1);
}
