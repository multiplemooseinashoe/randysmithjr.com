// Everything only The Bell Tower has: its bells, the houses, the inside of the tower, and the bell keeper.
import { BELL, ENDING, TILE, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { hash, wave } from './noise.js';
import { EMPTY } from './level.js';
import { isSolid, tileAt } from './physics.js';
const LINE = '#141d31';
const GOLD = ['#fff0bd', '#e9c36a', '#c8923f', '#8a5a2c'];
function box(g, x, y, w, h, color) {
    g.fillStyle = LINE;
    g.fillRect(x - 1, y - 1, w + 2, h + 1);
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
}
// ---- Far away
/** The tower, small on its peak. */
export function farTower(g, cx, y, m) {
    g.fillStyle = m.snowMid;
    g.fillRect(cx - 4, y - 20, 9, 24);
    g.fillStyle = m.snowShade;
    g.fillRect(cx + 2, y - 20, 3, 24);
    g.fillStyle = m.rock;
    g.fillRect(cx - 2, y - 17, 5, 6);
    for (let i = 0; i < 9; i++)
        g.fillRect(cx - Math.floor(i * 0.7), y - 29 + i, Math.floor(i * 0.7) * 2 + 1, 1);
    g.fillStyle = m.snow;
    for (let i = 1; i < 9; i++)
        g.fillRect(cx - Math.floor(i * 0.7), y - 29 + i, Math.ceil(i * 0.6), 1);
    g.fillStyle = m.window;
    g.fillRect(cx - 1, y - 15, 3, 3);
    g.fillRect(cx - 1, y - 6, 2, 3);
}
// ---- The bells
/** Half the width of a bell at `k` of the way down, from 0 to 1. */
const profile = (k) => (k < 0.16 ? Math.sqrt(k / 0.16) * 0.5 : k < 0.7 ? 0.5 + ((k - 0.16) / 0.54) ** 1.5 * 0.2 : 0.7 + ((k - 0.7) / 0.3) ** 1.4 * 0.3);
/** Paints a bell row by row, leaning by sliding each row across, which keeps the pixels square. */
function paintBell(g, cx, top, w, h, lean, color) {
    for (let i = -1; i <= h; i++) {
        const k = Math.max(0, Math.min(1, (i + 0.5) / h));
        const half = Math.max(1, Math.round((profile(k) * w) / 2));
        const x = Math.round(cx + lean * i);
        g.fillStyle = LINE;
        g.fillRect(x - half - 1, top + i, half * 2 + 2, 1);
        if (i < 0 || i === h)
            continue;
        for (let dx = -half; dx < half; dx++) {
            g.fillStyle = color(k, (dx + 0.5) / half);
            g.fillRect(x + dx, top + i, 1, 1);
        }
    }
}
const brass = (k, side) => {
    const band = (k > 0.62 && k < 0.68) || k > 0.93;
    return GOLD[Math.min(3, (side < -0.55 ? 1 : side < -0.1 ? 0 : side < 0.5 ? 1 : 2) + (band ? 1 : 0))];
};
const LEANS = 4;
let made = null;
function pictures() {
    if (made)
        return made;
    const pad = 10;
    const bells = Array.from({ length: LEANS * 2 + 1 }, (_, n) => {
        const [c, g] = canvas(BELL.w + pad * 2, BELL.h + 6);
        const lean = (-(n - LEANS) / LEANS) * 0.42;
        const cx = c.width / 2;
        box(g, Math.round(cx + lean * BELL.h) - 2, BELL.h - 1, 5, 5, '#5b5470');
        paintBell(g, cx, 1, BELL.w, BELL.h, lean, brass);
        return c;
    });
    const [ball, bg] = canvas(BELL.clapperW + 2, BELL.clapperH + 2);
    const r = BELL.clapperW / 2;
    for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y * 1.08);
            if (d > r)
                continue;
            const light = Math.hypot(x + 4, y + 5);
            bg.fillStyle = d > r - 1.2 ? LINE : light < 3 ? '#c9c6dc' : light < 8 ? '#8b86a8' : light < 13 ? '#6b6588' : '#4d4869';
            bg.fillRect(Math.round(x + r), Math.round(y + BELL.clapperH / 2), 1, 1);
        }
    const ice = (w, h, inside) => {
        const [c, g] = canvas(w + 6, h + 5);
        g.fillStyle = '#579fc7';
        g.fillRect(1, 0, w + 4, h + 5);
        g.fillRect(0, 2, w + 6, h + 1);
        g.fillStyle = '#a4dcee';
        g.fillRect(1, 1, w + 4, h + 2);
        g.fillStyle = '#c4ebf5';
        for (let y = 2; y < h + 3; y++)
            for (let x = 2; x < w + 4; x++)
                if ((x + y) % 11 > 3)
                    g.fillRect(x, y, 1, 1);
        g.globalAlpha = 0.72;
        inside(g);
        g.globalAlpha = 1;
        // Snow on top, where she can stand.
        g.fillStyle = '#ffffff';
        g.fillRect(1, 0, w + 4, 2);
        g.fillRect(2, 3, 1, Math.floor(h / 3));
        g.fillRect(w + 2, h - 5, 1, 3);
        return c;
    };
    const cold = (k, side) => (k > 0.9 || side > 0.5 ? '#579fc7' : side < -0.1 ? '#e6fafd' : '#8fcbe4');
    made = {
        bells,
        ball,
        iced: ice(BELL.w, BELL.h, (g) => paintBell(g, BELL.w / 2 + 3, 3, BELL.w - 2, BELL.h - 1, 0, cold)),
        icedBall: ice(BELL.clapperW, BELL.clapperH, (g) => g.drawImage(ball, 2, 2)),
    };
    return made;
}
/** How far up from its rope's end to whatever it hangs from, or null if it hangs from a frame. */
function ceiling(level, x, y) {
    for (let d = 0; d <= 40; d += 2)
        if (tileAt(level, Math.floor(x / TILE), Math.floor((y - d) / TILE)) !== EMPTY)
            return d;
    return null;
}
function rope(g, x0, y0, x1, y1, iron) {
    const n = Math.max(1, Math.round(Math.abs(y1 - y0)));
    for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n);
        const y = Math.round(y0 + ((y1 - y0) * i) / n);
        g.fillStyle = LINE;
        g.fillRect(x - (iron ? 3 : 2), y, iron ? 6 : 4, 1);
        g.fillStyle = iron ? (i % 2 ? '#6b6588' : '#77719a') : i % 4 < 2 ? '#e0c493' : '#a37f55';
        g.fillRect(x - (iron ? 2 : 1), y, iron ? 4 : 2, 1);
    }
}
export function drawBells(g, level, bells, X, Y, t, calm) {
    bells.forEach((b, i) => {
        const spec = level.bells[i];
        if (b.x > X + VIEW_W + 60 || b.x + b.w < X - 60)
            return;
        const pic = pictures();
        const px = spec.x - X;
        const py = spec.y - Y;
        const cx = b.x + b.w / 2 - X;
        const top = Math.round(b.y - Y);
        const up = ceiling(level, spec.x, spec.y);
        if (up)
            rope(g, px, py - up, px, py, spec.clapper);
        rope(g, px, py, cx, top, spec.clapper);
        // It flickers and shivers before it thaws, like the creatures.
        const thaw = b.frozen > 0 && b.frozen < 1.2;
        const cold = b.frozen > 0 && !(thaw && Math.floor(b.frozen * 12) % 2 === 0);
        const shake = !calm && (thaw || b.ringing > 1.1) ? Math.floor(t * 24) % 2 : 0;
        if (cold) {
            const s = spec.clapper ? pic.icedBall : pic.iced;
            g.drawImage(s, Math.round(cx - s.width / 2) + shake, top);
        }
        else if (spec.clapper)
            g.drawImage(pic.ball, Math.round(cx - pic.ball.width / 2) + shake, top - 1);
        else {
            const s = pic.bells[LEANS + Math.round((b.lean / Math.max(0.01, spec.swing)) * LEANS)];
            g.drawImage(s, Math.round(cx - s.width / 2) + shake, top - 1);
        }
        if (b.ringing > 0)
            chimes(g, cx, top + b.h / 2, 1 - b.ringing / BELL.ring);
    });
}
/** One on a short rope, for How to play. */
export function demoBell(g, x, y, lean, frozen) {
    const pic = pictures();
    const cx = x + Math.sin(lean) * 27;
    const top = Math.round(y + Math.cos(lean) * 27);
    rope(g, x, y, cx, top, false);
    const s = frozen ? pic.iced : pic.bells[LEANS + Math.round(lean * 5)];
    g.drawImage(s, Math.round(cx - s.width / 2), top - (frozen ? 0 : 1));
}
/** Rings of sound spreading out. `k` runs from 0 to 1. */
function chimes(g, x, y, k, size = 34) {
    g.fillStyle = '#fff0bd';
    for (const late of [0, 0.22]) {
        const part = (k - late) / (1 - late);
        if (part <= 0 || part >= 1)
            continue;
        const r = 14 + part * size;
        g.globalAlpha = (1 - part) * 0.9;
        for (const side of [0, Math.PI])
            for (let a = -0.6; a <= 0.6; a += 1.6 / r)
                g.fillRect(Math.round(x + Math.cos(a + side) * r), Math.round(y + Math.sin(a + side) * r), 1, 1);
    }
    g.globalAlpha = 1;
}
// ---- Drawn once, behind the ground tiles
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
export function towerBehind(g, level) {
    for (const [i, h] of level.houses.entries())
        house(g, h.x, h.w, h.roof, h.y, i);
    /** The first level ground outward from here, for a post to stand on. */
    const foot = (x, y, dir) => {
        for (let d = 58; d < 260; d += 2)
            for (let row = Math.floor(y / TILE) + 3; row < y / TILE + 9; row++)
                if (isSolid(tileAt(level, Math.floor((x + dir * d) / TILE), row)))
                    return [x + dir * (d + 4), row * TILE];
        return [x + dir * 58, y + 100];
    };
    // Bells over the same gap share one beam.
    const beams = [];
    for (const b of level.bells) {
        if (b.clapper || ceiling(level, b.x, b.y) !== null)
            continue;
        const [l, r] = [foot(b.x, b.y, -1), foot(b.x, b.y, 1)];
        const same = beams.find((o) => l[0] < o.r[0] - 8 && r[0] > o.l[0] + 8);
        if (same) {
            same.y = Math.min(same.y, b.y);
            same.at.push(b);
            if (r[0] > same.r[0])
                same.r = r;
        }
        else
            beams.push({ l, r, y: b.y, at: [b] });
    }
    for (const { l, r, y, at } of beams) {
        const top = y - 9;
        for (const [x, floor] of [l, r])
            timber(g, Math.round(x) - 2, top, 5, floor - top + 2);
        for (const [x, , dir] of [[l[0], 0, 1], [r[0], 0, -1]])
            for (let i = 0; i < 16; i++) {
                g.fillStyle = LINE;
                g.fillRect(Math.round(x + dir * i) - 1, top + 20 - i, 3, 5);
                g.fillStyle = '#643f33';
                g.fillRect(Math.round(x + dir * i) - 1, top + 21 - i, 3, 3);
            }
        timber(g, Math.round(l[0]) - 7, top, Math.round(r[0] - l[0]) + 14, 6);
        for (const b of at) {
            box(g, Math.round(b.x) - 1, top + 6, 3, b.y - top - 6, '#5b5470');
            box(g, Math.round(b.x) - 3, b.y - 2, 7, 4, '#77719a');
        }
        for (let x = Math.round(l[0]) - 8; x < r[0] + 8; x++) {
            g.fillStyle = '#f3f8fa';
            g.fillRect(x, top - 2 - Math.floor(wave(x / 6, 960) * 2), 1, 3 + Math.floor(wave(x / 4, 961) * 2));
        }
    }
}
function house(g, x, w, roof, y, i) {
    const top = roof + 9;
    const color = ['#8b6a78', '#6f7a9c'][i % 2];
    box(g, x + 7, top, w - 14, y - top + 1, color);
    g.fillStyle = ['#7d5e6d', '#64708f'][i % 2];
    for (let r = top + 7; r < y; r += 8)
        g.fillRect(x + 7, r, w - 14, 1);
    // Corner posts and a beam at each floor
    for (const px of [x + 7, x + w - 11])
        timber(g, px, top, 4, y - top + 1);
    const door = x + 15 + (i % 2) * 44;
    box(g, door, y - 23, 14, 24, '#54362f');
    g.fillStyle = '#e3cd92';
    g.fillRect(door + 10, y - 12, 2, 2);
    const pane = (px, py) => {
        box(g, px, py, 15, 13, '#2b3a63');
        g.fillStyle = '#465a8c';
        g.fillRect(px + 1, py + 1, 5, 4);
        g.fillStyle = color;
        g.fillRect(px + 7, py, 1, 13);
        g.fillRect(px, py + 6, 15, 1);
        g.fillStyle = '#f3f8fa';
        g.fillRect(px - 2, py + 13, 19, 3);
    };
    pane(x + 58 - (i % 2) * 43, y - 27);
    if (y - top > 60)
        for (const px of [x + 18, x + w - 34])
            pane(px, y - 62);
}
// ---- Drawn once, on top of the ground tiles
/** Tall windows on the tower's back wall: column, and height in tiles above the street. */
const SLITS = [[97.6, 6], [105.6, 5.6], [119.4, 12], [98.4, 17.6], [118.8, 24], [101.5, 32.2], [115.4, 32.2]];
export function towerGround(g, level) {
    const street = level.start.y;
    for (const [col, up] of SLITS) {
        const x = Math.round(col * TILE);
        const y = Math.round(street - up * TILE);
        const wide = (i) => (i < 5 ? 2 + Math.floor(i * 0.7) : 5);
        g.fillStyle = '#5b548a';
        for (let i = 0; i < 28; i++)
            g.fillRect(x - wide(i) - 3, y + i - 3, wide(i) * 2 + 6, 3);
        for (let i = 0; i < 28; i++) {
            const half = wide(i);
            g.fillStyle = LINE;
            g.fillRect(x - half - 1, y + i, half * 2 + 2, 1);
            g.fillStyle = i < 9 ? '#8fa6d8' : i < 18 ? '#d9b1c6' : '#fbd3ad';
            g.fillRect(x - half, y + i, half * 2, 1);
        }
        g.fillStyle = LINE;
        g.fillRect(x - 1, y, 2, 28);
        g.fillRect(x - 5, y + 14, 10, 1);
        g.fillStyle = '#5b548a';
        g.fillRect(x - 8, y + 28, 16, 3);
    }
    const great = level.bells.find((b) => b.clapper);
    if (great) {
        const top = great.y - 12;
        for (const dx of [-60, 56])
            timber(g, great.x + dx, top - 6, 7, level.gate.y - top + 7);
        timber(g, great.x - 72, top - 8, 144, 8);
        g.fillStyle = '#f3f8fa';
        g.fillRect(great.x - 73, top - 11, 146, 4);
        g.fillStyle = '#c4e4ef';
        g.fillRect(great.x - 73, top - 8, 146, 1);
    }
    cottage(g, level.gate.x, level.gate.y);
}
/** Windows of the keeper's cottage, measured from the foot of the door. */
export const COTTAGE_WINDOWS = [[-39, -30], [34, -30], [-26, -62], [21, -62]];
function cottage(g, cx, y) {
    box(g, cx + 26, y - 104, 12, 34, '#6b6588');
    g.fillStyle = '#f3f8fa';
    g.fillRect(cx + 25, y - 107, 14, 4);
    for (let r = 0; r < 70; r++) {
        const half = r < 5 ? 52 : 50;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, y - 1 - r, half * 2 + 3, 1);
        for (let dx = -half; dx <= half; dx++) {
            const row = Math.floor(r / 8);
            const joint = r % 8 === 0 || (dx + 200 + (row % 2) * 9) % 18 === 0;
            const tone = dx > half * 0.7 ? 2 : dx < -half * 0.8 ? 0 : 1;
            g.fillStyle = (joint ? ['#c9b3bd', '#9c8aa2', '#6f6488'] : ['#eadbd9', hash(Math.floor((dx + 200 + (row % 2) * 9) / 18), row + 40) > 0.5 ? '#c4aebb' : '#b8a2b3', '#8a7a9b'])[tone];
            g.fillRect(cx + dx, y - 1 - r, 1, 1);
        }
    }
    // A steep roof under deep snow
    for (let i = 0; i < 40; i++) {
        const half = Math.round(12 + i * 1.22);
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, y - 104 + i, half * 2 + 3, 1);
        g.fillStyle = i > 35 ? '#8a4048' : '#f3f8fa';
        g.fillRect(cx - half, y - 104 + i, half * 2 + 1, 1);
        g.fillStyle = i > 35 ? '#6d3340' : '#c4dcec';
        const from = Math.round(half * 0.3 + wave(i / 4, 970) * 6);
        g.fillRect(cx + from, y - 104 + i, half - from + 1, 1);
    }
    g.fillStyle = LINE;
    g.fillRect(cx - 13, y - 105, 27, 1);
    for (const [dx, dy] of COTTAGE_WINDOWS) {
        box(g, cx + dx, y + dy, 5, 9, '#2f4d74');
        g.fillStyle = '#55789f';
        g.fillRect(cx + dx + 1, y + dy + 1, 1, 6);
        g.fillStyle = '#f3f8fa';
        g.fillRect(cx + dx - 1, y + dy + 9, 7, 2);
    }
    for (let i = 0; i < 40; i++) {
        const half = i < 14 ? Math.round(Math.sqrt(1 - ((14 - i) / 14) ** 2) * 14) : 14;
        if (half < 1)
            continue;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 3, y - 41 + i, half * 2 + 6, 1);
        g.fillStyle = '#e3cd92';
        g.fillRect(cx - half - 2, y - 41 + i, half * 2 + 4, 1);
        for (let dx = -half; dx < half; dx++) {
            g.fillStyle = dx === 0 || dx === -1 ? '#4a1f2b' : i % 13 === 4 ? '#e3cd92' : (dx + 60) % 5 === 0 ? '#7c3340' : '#a34a53';
            g.fillRect(cx + dx, y - 41 + i, 1, 1);
        }
    }
}
// ---- The great bell
/** When it starts to ring at the end, once she's inside and the windows are lit. */
const TOLL = ENDING.windows + COTTAGE_WINDOWS.length * 0.38 + 0.3;
const TOLL_EVERY = 0.95;
/** How many times it has rung `t` seconds into the ending. */
export const tolls = (t) => Math.max(0, Math.floor((t - TOLL) / TOLL_EVERY + 1));
let great = null;
/** Drawn over the clapper, which hangs out below. `t` counts from the gate, or is -1. */
export function drawGreatBell(g, level, X, Y, t, calm) {
    const b = level.bells.find((o) => o.clapper);
    if (!b || b.x < X - 90 || b.x > X + VIEW_W + 90)
        return;
    const cx = b.x - X;
    const top = b.y - Y - 12;
    great ?? (great = [-2, -1, 0, 1, 2].map((n) => {
        const [c, p] = canvas(120, 62);
        paintBell(p, 60, 1, 82, 58, n * 0.12, (k, side) => (k > 0.74 && k < 0.86 && Math.abs(((side * 5 + 10) % 1) - 0.5) + Math.abs(k - 0.8) * 8 < 0.42 ? GOLD[0] : brass(k, side)));
        return c;
    }));
    const since = t - TOLL;
    const ringing = since > 0;
    const lean = ringing && !calm ? Math.round(Math.sin((since / TOLL_EVERY) * Math.PI) * 2) : 0;
    g.drawImage(great[lean + 2], cx - 60, top);
    if (ringing)
        chimes(g, cx, top + 34, (since % TOLL_EVERY) / TOLL_EVERY, 90);
}
// ---- The bell keeper
const KW = 62;
const KH = 62;
let keepers = null;
/** A great woolly creature in a nightcap: asleep, breathing in, and awake. */
function keeperPictures() {
    return (keepers ?? (keepers = ['out', 'in', 'awake'].map((pose) => {
        const [c, g] = canvas(KW, KH);
        const awake = pose === 'awake';
        const cx = 31;
        const tall = awake ? 51 : pose === 'in' ? 49 : 48;
        const foot = KH - 1;
        const half = (up) => Math.round(25 * (1 - Math.max(0, up / tall) ** 3.4) ** (1 / 2.6));
        for (let up = tall; up >= 0; up--) {
            const h = up === tall ? 0 : half(up) + (up < 40 && Math.floor(up / 3) % 2 ? 1 : 0);
            if (h < 1)
                continue;
            g.fillStyle = LINE;
            g.fillRect(cx - h - 1, foot - up, h * 2 + 2, 1);
            for (let dx = -h; dx < h; dx++) {
                // Long wool, in locks that hang down.
                const lock = wave((dx + 60) / 3.2, 980) * 9 + up;
                const tone = lock % 11 < 1.6 ? 2 : dx > h * 0.55 || up < 5 ? 2 : dx < -h * 0.35 && up > 12 ? 0 : 1;
                g.fillStyle = ['#c99a78', '#ab7a60', '#87594d'][tone];
                g.fillRect(cx + dx, foot - up, 1, 1);
            }
        }
        // Everything on the face is measured up from the floor.
        const at = (dx, up, w, h, color) => {
            g.fillStyle = color;
            g.fillRect(cx + dx, foot - up, w, h);
        };
        const rise = tall - 48;
        // Face
        for (let i = 0; i < 17; i++) {
            const f = Math.round(Math.sqrt(1 - ((i - 8) / 9) ** 2) * 15);
            at(-f - 3, 35 + rise - i, f * 2, 1, i > 12 ? '#dcbb9b' : '#f0d8b8');
        }
        at(-7, 28 + rise, 8, 5, LINE);
        at(-6, 28 + rise, 6, 4, '#6b3f45');
        at(-5, 28 + rise, 2, 1, '#c98f8a');
        for (const ex of [-14, 4]) {
            if (awake) {
                at(ex, 33 + rise, 4, 5, LINE);
                at(ex + 1, 32 + rise, 1, 2, '#ffffff');
            }
            else {
                at(ex - 1, 30 + rise, 6, 1, LINE);
                at(ex - 1, 31 + rise, 1, 1, LINE);
                at(ex + 4, 31 + rise, 1, 1, LINE);
            }
            at(ex - 1, 27 + rise, 4, 2, '#e8a894');
        }
        if (awake) {
            at(-7, 22 + rise, 8, 3, LINE);
            at(-6, 21 + rise, 6, 1, '#d2555f');
        }
        else
            at(-5, 21 + rise, 4, 1, LINE);
        // Paws folded on its front, or one up to wave
        for (const [px, pu] of awake ? [[2, 14], [-29, 42]] : [[-13, 14], [2, 14]]) {
            at(px - 1, pu + 1, 11, 9, LINE);
            at(px, pu, 9, 7, '#c99a78');
            for (const d of [2, 5])
                at(px + d, pu - 5, 1, 3, '#87594d');
        }
        // The nightcap: a white band, then red flopping to one side with a small bell on the end
        const brim = tall;
        for (let i = 0; i < 9; i++) {
            const w = 34 - i * 3;
            at(-17 + i * 2, brim + 3 + i, w - i + 2, 1, LINE);
            at(-16 + i * 2, brim + 3 + i, w - i, 1, i % 4 < 2 ? '#d2555f' : '#97394a');
        }
        at(-20, brim + 1, 40, 6, LINE);
        at(-19, brim, 38, 4, '#f3f8fa');
        at(-19, brim - 3, 38, 1, '#c4e4ef');
        for (let i = 0; i < 14; i++) {
            at(12 + Math.floor(i / 2), brim + 5 - i, 8, 1, LINE);
            at(13 + Math.floor(i / 2), brim + 5 - i, 6, 1, i % 4 < 2 ? '#d2555f' : '#97394a');
        }
        at(18, brim - 7, 7, 7, LINE);
        at(19, brim - 8, 5, 5, GOLD[1]);
        at(20, brim - 8, 2, 2, GOLD[0]);
        return c;
    })));
}
/** `t` is the clock, and `ending` counts from the gate, or is -1. The first ring wakes it. */
export function drawKeeper(g, level, X, Y, t, ending, calm) {
    const k = level.keeper;
    if (!k || k.x < X - 60 || k.x > X + VIEW_W + 60)
        return;
    const [out, breath, awake] = keeperPictures();
    const up = ending > TOLL + 0.35;
    const hop = up && !calm ? Math.round(Math.abs(Math.sin((ending - TOLL) * 5)) * 2) : 0;
    const x = Math.round(k.x - KW / 2 - X);
    const y = Math.round(k.y + 1 - KH - Y);
    g.drawImage(up ? awake : !calm && Math.sin(t * 1.5) > 0.1 ? breath : out, x, y - hop);
    if (up || calm)
        return;
    for (let i = 0; i < 2; i++) {
        const p = (t * 0.26 + i / 2) % 1;
        if (p > 0.85)
            continue;
        const zx = Math.round(k.x - X - 22 - p * 12 + Math.sin(p * 7) * 3);
        const zy = Math.round(k.y - Y - 48 - p * 24);
        const s = p > 0.4 ? 6 : 4;
        for (const [color, o] of [[LINE, 1], ['#ffffff', 0]]) {
            g.fillStyle = color;
            g.fillRect(zx + o, zy + o, s, 1);
            g.fillRect(zx + o, zy + s + o, s, 1);
            for (let d = 1; d < s; d++)
                g.fillRect(zx + s - d + o, zy + d + o, 1, 1);
        }
    }
}
