// Everything only The Meltwater Mill has: its waterfalls, the wheels, and the mill itself.
import { ENDING, TILE, VIEW_H, VIEW_W, WHEEL } from './config.js';
import { canvas } from './art.js';
import { hash, wave } from './noise.js';
import { isSolid, tileAt } from './physics.js';
const LINE = '#141d31';
function box(g, x, y, w, h, color) {
    g.fillStyle = LINE;
    g.fillRect(x - 1, y - 1, w + 2, h + 1);
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
}
function timber(g, x, y, w, h) {
    box(g, x, y, w, h, '#7a5140');
    g.fillStyle = '#a3714f';
    if (w > h)
        g.fillRect(x, y, w, 1);
    else
        g.fillRect(x, y, 1, h);
    g.fillStyle = '#54362f';
    if (w > h)
        for (let i = 9; i < w; i += 23)
            g.fillRect(x + i, y + 2 + (i % 2), 9, 1);
    else
        for (let i = 6; i < h; i += 19)
            g.fillRect(x + 2 + (i % 2), y + i, 1, 7);
}
function snowOn(g, x, y, w, seed) {
    g.fillStyle = '#f3f8fa';
    for (let i = 0; i < w; i++)
        g.fillRect(x + i, y - 2 - Math.floor(wave(i / 6, seed) * 2), 1, 3 + Math.floor(wave(i / 4, seed + 1) * 2));
}
// ---- Far away
/** The mill, small on its peak. */
export function farMill(g, cx, y, m) {
    g.fillStyle = m.snowMid;
    g.fillRect(cx - 12, y - 11, 19, 14);
    g.fillStyle = m.snowShade;
    g.fillRect(cx + 1, y - 11, 6, 14);
    for (let i = 0; i < 9; i++) {
        const half = 5 + i;
        g.fillStyle = m.rock;
        g.fillRect(cx - 2 - half, y - 20 + i, half * 2 + 1, 1);
        g.fillStyle = m.snow;
        if (i < 7)
            g.fillRect(cx - 2 - half, y - 20 + i, half + 2, 1);
    }
    g.fillStyle = m.window;
    for (const dx of [-9, -4])
        g.fillRect(cx + dx, y - 8, 2, 3);
    g.fillStyle = m.rock;
    for (let a = 0; a < 40; a++)
        g.fillRect(Math.round(cx + 14 + Math.cos((a * Math.PI) / 20) * 7), Math.round(y - 4 + Math.sin((a * Math.PI) / 20) * 7), 1, 1);
    g.fillRect(cx + 7, y - 4, 14, 1);
    g.fillRect(cx + 14, y - 11, 1, 14);
}
// ---- The waterfalls
/** The running water repeats after this many pixels, so it can scroll. */
const REPEAT = 48;
const water = new Map();
function running(w, h) {
    const key = `${w},${h}`;
    let c = water.get(key);
    if (c)
        return c;
    let g;
    [c, g] = canvas(w, h + REPEAT);
    for (let x = 0; x < w; x++) {
        const edge = Math.min(x, w - 1 - x);
        const lane = wave(x / 2.4, 990);
        for (let y = 0; y < c.height; y++) {
            const at = (y + Math.floor(hash(x >> 1, 991) * REPEAT)) % REPEAT;
            const gap = edge < 2 && at % 16 < 6;
            if (gap)
                continue;
            const streak = at < 9 + lane * 14;
            g.fillStyle = edge === 0 ? '#d9f1f8' : streak ? (lane > 0.62 ? '#ffffff' : '#c4ebf5') : lane < 0.3 ? '#4b93bf' : at > 34 ? '#6db9d9' : '#8fd3e8';
            g.fillRect(x, y, 1, 1);
        }
    }
    water.set(key, c);
    return c;
}
const stairs = new Map();
/** The same water stopped: a sheet of ice behind, and the stairs in front of it. */
function frozen(f) {
    let c = stairs.get(f);
    if (c)
        return c;
    let g;
    const h = f.bottom - f.top;
    [c, g] = canvas(f.w, h);
    for (let x = 0; x < f.w; x++) {
        const lane = wave(x / 3.4, 992);
        const from = Math.floor(wave(x / 5, 993) * 5);
        for (let y = from; y < h; y++) {
            g.fillStyle = lane > 0.7 ? '#8fcbe4' : lane > 0.4 ? '#6fb0d4' : '#5a9cc4';
            if ((y + Math.floor(lane * 30)) % 27 < 4)
                g.fillStyle = '#a4dcee';
            g.fillRect(x, y, 1, 1);
        }
    }
    for (const s of f.steps) {
        const l = Math.round(s.x - f.x);
        const top = Math.round(s.y - f.top);
        const w = Math.round(s.w);
        for (let y = top; y < h; y++)
            for (let x = l; x < l + w; x++) {
                const side = x === l || x === l + w - 1;
                const cap = 3 + Math.floor(wave((x + f.x) / 4, 994) * 3);
                const down = y - top;
                const facet = (x + Math.floor(down * 0.5) + Math.floor(down / 17) * 7) % 19;
                g.fillStyle = down < cap ? '#ffffff' : down === cap ? '#c4e4ef' : side ? '#3c86b4' : x < l + 3 ? '#e6fafd' : facet < 3 ? '#d4f3f8' : facet === 3 ? '#79c3dd' : '#aee2f0';
                g.fillRect(x, y, 1, 1);
            }
    }
    stairs.set(f, c);
    return c;
}
/** `left` is how long each one stays frozen. */
export function drawFalls(g, level, left, X, Y, t, calm) {
    const still = calm ? 0 : t;
    level.falls.forEach((f, i) => {
        if (f.x > X + VIEW_W + 16 || f.x + f.w < X - 16)
            return;
        const x = Math.round(f.x) - X;
        const y = Math.round(f.top) - Y;
        const [w, h] = [Math.round(f.w), Math.round(f.bottom - f.top)];
        // It flickers and shivers before it thaws, like the creatures.
        const thaw = left[i] > 0 && left[i] < 2;
        if (left[i] > 0 && !(thaw && Math.floor(left[i] * 8) % 2 === 0)) {
            g.drawImage(frozen(f), x + (thaw && !calm ? Math.floor(t * 20) % 2 : 0), y);
            return;
        }
        g.drawImage(running(w, h), 0, REPEAT - Math.floor((still * 105) % REPEAT), w, h, x, y, w, h);
        // Water parts around the rocks that will hold the stairs, so there's a hint of them.
        for (const s of f.steps) {
            const [sx, sy, sw] = [Math.round(s.x) - X, Math.round(s.y) - Y, Math.round(s.w)];
            g.fillStyle = '#ffffff';
            for (let k = 3; k < sw - 3; k += 2)
                g.fillRect(sx + k, sy + 2 - Math.round(Math.sin((k / sw) * Math.PI) * 3 + Math.sin(still * 14 + k)), 2, 2);
        }
        // Foam at the foot.
        for (let k = 0; k < w + 8; k += 3) {
            const up = 2 + Math.round((Math.sin(still * 9 + k * 1.7) + 1) * 2);
            g.fillStyle = k % 2 ? '#ffffff' : '#d9f1f8';
            g.fillRect(x - 4 + k, y + h - up, 3, up + 1);
        }
    });
}
// ---- The wheels
/** A wheel at screen position cx, cy. `turn` is in radians. */
function rim(g, cx, cy, r, turn, iced, spokes = 8) {
    const dot = (a, d, s) => g.fillRect(Math.round(cx + Math.cos(a) * d - s / 2), Math.round(cy + Math.sin(a) * d - s / 2), s, s);
    for (const pass of [0, 1]) {
        g.fillStyle = pass ? (iced ? '#a4dcee' : '#8d5d48') : LINE;
        const s = pass ? 3 : 5;
        for (let a = 0; a < Math.PI * 2; a += 2 / r)
            dot(a, r, s);
        for (let i = 0; i < spokes; i++)
            for (let d = 4; d < r - 1; d += 2)
                dot(turn + (i / spokes) * Math.PI * 2, d, s - 1);
    }
    g.fillStyle = iced ? '#e6fafd' : '#b98a5f';
    for (let a = 0; a < Math.PI * 2; a += 2 / r)
        dot(a, r + 1, 1);
    box(g, Math.round(cx) - 4, Math.round(cy) - 4, 8, 8, '#5b5470');
    g.fillStyle = '#a49cc6';
    g.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 2, 2);
}
function board(g, x, y, w, iced) {
    box(g, x, y, w, 5, iced ? '#8fd3e8' : '#a3714f');
    g.fillStyle = iced ? '#ffffff' : '#e0b98a';
    g.fillRect(x, y, w, 1);
    g.fillStyle = iced ? '#5fb0d2' : '#643f33';
    g.fillRect(x, y + 5, w, 1);
    g.fillRect(x + Math.floor(w / 2) - 1, y + 2, 2, 2);
}
export function drawWheels(g, level, run, X, Y) {
    level.wheels.forEach((w, n) => {
        if (w.x < X - 80 || w.x > X + VIEW_W + 80)
            return;
        const left = run.wheels[n];
        const iced = left > 0 && !(left < 1.2 && Math.floor(left * 12) % 2 === 0);
        const boards = run.floes.filter((_, i) => level.floes[i].wheel === n);
        rim(g, w.x - X, w.y - Y, WHEEL.r, boards[0].phase, iced);
        for (const b of boards)
            board(g, Math.round(b.x) - X, Math.round(b.y) - Y, b.w, iced);
    });
}
// ---- How to play
export function demoFall(g, t, ice) {
    const steps = [[21, 38, 16], [37, 27, 16]];
    if (!ice)
        g.drawImage(running(32, 53), 0, REPEAT - Math.floor((t * 105) % REPEAT), 32, 53, 21, 0, 32, 53);
    else {
        g.fillStyle = '#6fb0d4';
        g.fillRect(21, 0, 32, 53);
        for (const [x, y, w] of steps) {
            g.fillStyle = '#aee2f0';
            g.fillRect(x, y, w, 53 - y);
            g.fillStyle = '#ffffff';
            g.fillRect(x, y, w, 3);
        }
    }
}
export function demoWheel(g, x, y, r, turn) {
    rim(g, x, y, r, turn, false, 6);
    for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 2;
        board(g, Math.round(x - Math.cos(a) * r) - 7, Math.round(y - Math.sin(a) * r), 14, false);
    }
}
// ---- Drawn once, behind the ground tiles
/** The wooden channels that bring the water, and the frames the wheels turn on. */
export function millBehind(g, level) {
    for (const f of level.falls) {
        // Inside the mountain the water comes straight out of the rock.
        if (isSolid(tileAt(level, Math.floor(f.x / TILE), Math.floor(f.top / TILE) - 1)))
            continue;
        const right = f.x + f.w;
        const top = f.top - 4;
        const long = 5 * TILE;
        // A leg wherever there's ground to stand on.
        for (const x of [right + 26, right + long - 10])
            for (let y = top + 8; y < top + 9 * TILE; y += 2)
                if (isSolid(tileAt(level, Math.floor(x / TILE), Math.floor(y / TILE)))) {
                    timber(g, Math.round(x), top + 6, 4, y - top - 5);
                    break;
                }
        timber(g, Math.round(f.x) - 2, top, Math.round(f.w + long), 8);
        snowOn(g, Math.round(right) + 4, top, long - 8, 995);
        g.fillStyle = '#c4ebf5';
        g.fillRect(Math.round(f.x), top + 5, Math.round(f.w), 3);
    }
    for (const w of level.wheels)
        for (const side of [-1, 1])
            for (let y = w.y; y < w.foot; y++) {
                const x = Math.round(w.x + side * (y - w.y) * 0.42);
                g.fillStyle = LINE;
                g.fillRect(x - 3, y, 7, 1);
                g.fillStyle = side < 0 ? '#7a5140' : '#643f33';
                g.fillRect(x - 2, y, 5, 1);
            }
}
// ---- Drawn once, on top of the ground tiles
/** Grass and the first crocuses, where the snow has gone thin. */
export function millGround(g, level) {
    for (let x = 24; x < level.gate.x - 120; x += 34 + Math.floor(hash(x, 996) * 60)) {
        if (x > level.cave.x - 20 && x < level.cave.x + level.cave.w + 20)
            continue;
        const top = (at) => {
            for (let r = 0; r < level.h; r++)
                if (isSolid(tileAt(level, Math.floor(at / TILE), r)))
                    return r * TILE;
            return null;
        };
        const y = top(x);
        if (y === null || top(x - 9) !== y || top(x + 9) !== y || level.falls.some((f) => x > f.x - 12 && x < f.x + f.w + 12))
            continue;
        if (level.flakes.some((f) => Math.abs(f.x - x) < 16 && f.y > y - 24))
            continue;
        for (let i = 0; i < 6; i++) {
            const h = 3 + Math.floor(hash(x + i, 997) * 4);
            g.fillStyle = ['#5f9a6a', '#7fb277', '#4a8060'][i % 3];
            g.fillRect(x + i * 2 - 6, y - h + 2, 1, h);
        }
        if (hash(x, 998) > 0.45)
            continue;
        for (const dx of [-3, 3]) {
            g.fillStyle = '#4a8060';
            g.fillRect(x + dx, y - 5, 1, 6);
            g.fillStyle = '#b99be8';
            g.fillRect(x + dx - 1, y - 8, 3, 3);
            g.fillStyle = '#ffe08a';
            g.fillRect(x + dx, y - 8, 1, 1);
        }
    }
}
/** Windows of the mill, from the bottom up, measured from the foot of the door. */
export const MILL_WINDOWS = [[-38, -30], [32, -30], [-36, -66], [-3, -66], [30, -66], [-3, -92]];
/** The great wheel, from the foot of the door. */
const GREAT = { x: 92, y: -46, r: 38 };
const STONE = 46;
const TALL = 78;
export function mill(g, cx, y) {
    // The channel that feeds the wheel, on its own posts.
    for (const dx of [138, 158])
        timber(g, cx + dx, y - 92, 5, 93);
    timber(g, cx + GREAT.x - 2, y - 98, 84, 8);
    snowOn(g, cx + GREAT.x + 8, y - 98, 72, 1000);
    // A stone storey, and a timbered one that hangs out over it.
    for (let r = 0; r < STONE; r++)
        for (let dx = -49; dx <= 49; dx++) {
            const rowOf = Math.floor(r / 8);
            const along = dx + 200 + (rowOf % 2) * 9;
            const joint = r % 8 === 0 || along % 18 === 0;
            const tone = dx > 34 ? 2 : dx < -40 ? 0 : 1;
            g.fillStyle = Math.abs(dx) === 49 ? LINE : (joint ? ['#a9b3bd', '#7d8a9a', '#5a6680'] : ['#d5dde2', hash(Math.floor(along / 18), rowOf + 70) > 0.5 ? '#a3b0bc' : '#97a5b3', '#74829a'])[tone];
            g.fillRect(cx + dx, y - 1 - r, 1, 1);
        }
    box(g, cx - 53, y - TALL, 106, TALL - STONE, '#ead9c0');
    g.fillStyle = '#d3bda4';
    g.fillRect(cx + 34, y - TALL, 19, TALL - STONE);
    timber(g, cx - 53, y - STONE - 4, 106, 5);
    timber(g, cx - 53, y - TALL, 106, 4);
    for (const dx of [-53, -19, 14, 48])
        timber(g, cx + dx, y - TALL, 5, TALL - STONE);
    // A steep roof. The sun has cleared one side of it.
    for (let i = 0; i < 44; i++) {
        const half = Math.round(9 + i * 1.22);
        const top = y - TALL - 42 + i;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, top, half * 2 + 3, 1);
        g.fillStyle = i > 39 ? '#6d3340' : i % 5 === 4 ? '#7c3f45' : '#97505a';
        g.fillRect(cx - half, top, half * 2 + 1, 1);
        const clear = Math.round(half * 0.25 + wave(i / 5, 1001) * 10);
        g.fillStyle = '#f3f8fa';
        if (i < 40)
            g.fillRect(cx - half, top, half + clear, 1);
        g.fillStyle = '#c4dcec';
        if (i < 40)
            g.fillRect(cx + clear - 5, top, 5, 1);
    }
    g.fillStyle = LINE;
    g.fillRect(cx - 10, y - TALL - 43, 21, 1);
    box(g, cx - 8, y - 96, 16, 17, '#ead9c0');
    for (const [dx, dy] of MILL_WINDOWS) {
        box(g, cx + dx, y + dy, 5, 9, '#2f4d74');
        g.fillStyle = '#55789f';
        g.fillRect(cx + dx + 1, y + dy + 1, 1, 6);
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
        g.fillStyle = '#e3cd92';
        g.fillRect(cx - half - 2, y - 41 + i, half * 2 + 4, 1);
        for (let dx = -half; dx < half; dx++) {
            g.fillStyle = dx === 0 || dx === -1 ? '#26463f' : i % 13 === 4 ? '#e3cd92' : (dx + 60) % 5 === 0 ? '#38685c' : '#4c8576';
            g.fillRect(cx + dx, y - 41 + i, 1, 1);
        }
    }
    // Two sacks of flour, waiting
    for (const [dx, w, h] of [[-84, 15, 17], [-71, 13, 14]]) {
        box(g, cx + dx, y - h + 1, w, h, '#e6d7b8');
        g.fillStyle = '#bfa883';
        g.fillRect(cx + dx + w - 3, y - h + 1, 3, h);
        g.fillStyle = '#97505a';
        g.fillRect(cx + dx + 2, y - h + 4, w - 4, 1);
    }
}
// ---- The ending
/** Seconds since the mill started turning, once every window is lit, or 0. */
export const turning = (ending) => Math.max(0, ending - ENDING.windows - MILL_WINDOWS.length * 0.38 - 0.2);
/** The great wheel: held in ice until the end, when the water breaks through. */
export function millWheel(g, level, X, Y, ending, t, calm) {
    const cx = level.gate.x + GREAT.x - X;
    const cy = level.gate.y + GREAT.y - Y;
    if (cx < -90 || cx > VIEW_W + 90 || cy < -90 || cy > VIEW_H + 90)
        return;
    const on = turning(ending);
    // Slow to start.
    const turn = calm ? 0 : -(on < 1.5 ? (on * on) / 3 : on - 0.75) * 1.1;
    rim(g, cx, cy, GREAT.r, turn, on <= 0, 8);
    for (let i = 0; i < 12; i++) {
        const a = turn + (i / 12) * Math.PI * 2;
        const [px, py] = [Math.round(cx + Math.cos(a) * (GREAT.r + 3)), Math.round(cy + Math.sin(a) * (GREAT.r + 3))];
        box(g, px - 3, py - 3, 6, 6, on > 0 ? '#a3714f' : '#8fd3e8');
    }
    if (on > 0) {
        const len = Math.min(88, Math.round(on * 150));
        g.drawImage(running(12, 88), 0, REPEAT - Math.floor(((calm ? 0 : t) * 105) % REPEAT), 12, len, cx - 8, cy - 46, 12, len);
        for (let i = 0; i < 9; i++) {
            g.fillStyle = i % 2 ? '#ffffff' : '#c4ebf5';
            const up = 2 + Math.round((Math.sin(t * 9 + i * 1.7) + 1) * 2);
            if (len > 80)
                g.fillRect(cx - 22 + i * 4, level.gate.y - Y - up, 4, up + 1);
        }
        return;
    }
    for (let i = 0; i < 9; i++) {
        const long = 5 + Math.floor(hash(i, 1002) * 16);
        g.fillStyle = i % 2 ? '#e6fafd' : '#a4dcee';
        g.fillRect(cx - 12 + i * 3, cy - 44, 2, long);
        g.fillRect(cx - 12 + i * 3, cy - 44 + long, 1, 2);
    }
}
/** A rainbow over the valley, and a second one for anyone who found every snowflake. */
export function rainbow(g, strength, gold) {
    if (strength <= 0)
        return;
    const colors = ['#e8707a', '#f2a860', '#f7dc7c', '#86cf94', '#6fb4e4', '#a58ad8'];
    const arc = (r, alpha, order) => {
        g.globalAlpha = alpha * strength;
        order.forEach((color, i) => {
            g.fillStyle = color;
            for (let x = 0; x < VIEW_W; x++) {
                const dx = x - 150;
                const [far, near] = [r - i * 3, r - i * 3 - 3];
                if (Math.abs(dx) >= far)
                    continue;
                const top = Math.round(178 - Math.sqrt(far * far - dx * dx));
                const low = Math.abs(dx) >= near ? VIEW_H : Math.round(178 - Math.sqrt(near * near - dx * dx));
                g.fillRect(x, top, 1, Math.max(1, low - top));
            }
        });
        g.globalAlpha = 1;
    };
    arc(160, 0.55, colors);
    if (gold)
        arc(186, 0.32, [...colors].reverse());
}
