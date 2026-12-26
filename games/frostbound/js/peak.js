// Everything only The Windy Peak has: its clouds, the wind, the pinwheels and the observatory.
import { ENDING, VIEW_H, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { hash, wave } from './noise.js';
const LINE = '#141d31';
function box(g, x, y, w, h, color) {
    g.fillStyle = LINE;
    g.fillRect(x - 1, y - 1, w + 2, h + 1);
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
}
// ---- Far away
/** Banks of cloud, seen from above. Each one repeats across `width`. */
export function cloudBank(g, i, width, colors) {
    const base = [146, 160, 182][i];
    const size = [15, 22, 32][i];
    const n = Math.round(width / (size * 1.25));
    const tops = new Float64Array(width).fill(base);
    for (let k = 0; k < n; k++) {
        const cx = ((k + hash(k, 900 + i) * 0.7) / n) * width;
        const r = size * (0.55 + hash(k, 910 + i) * 0.6);
        for (let dx = -Math.floor(r); dx <= r; dx++) {
            const x = (((Math.round(cx + dx) % width) + width) % width);
            tops[x] = Math.min(tops[x], base - Math.sqrt(r * r - dx * dx) * 0.72);
        }
    }
    for (let x = 0; x < width; x++) {
        const top = Math.round(tops[x]);
        g.fillStyle = colors.trees[i];
        g.fillRect(x, top, 1, 240 - top);
        g.fillStyle = colors.snowMid;
        g.fillRect(x, top, 1, 3 + i + Math.floor(wave(x / 6, 920 + i) * 3));
        g.fillStyle = colors.snow;
        g.fillRect(x, top, 1, 1 + (i > 0 ? 1 : 0));
    }
}
/** The observatory, small on its peak, the whole way up. */
export function farDome(g, cx, y, m) {
    g.fillStyle = m.snowMid;
    g.fillRect(cx - 7, y - 8, 14, 12);
    g.fillStyle = m.snowShade;
    g.fillRect(cx + 4, y - 8, 3, 12);
    for (let i = 0; i < 7; i++) {
        const half = Math.round(Math.sqrt(1 - ((6 - i) / 7) ** 2) * 8);
        g.fillStyle = m.rock;
        g.fillRect(cx - half, y - 15 + i, half * 2, 1);
        g.fillStyle = m.snow;
        g.fillRect(cx - half, y - 15 + i, Math.ceil(half * 0.8), 1);
    }
    g.fillStyle = m.window;
    g.fillRect(cx - 4, y - 5, 2, 2);
    g.fillRect(cx + 1, y - 5, 2, 2);
}
// ---- The wind
const CYCLE_ON = 0.64;
/** How hard a column of wind is blowing, from 0 to 1. The ones that come and go flutter before they start. */
export function blowing(w, time) {
    if (!w.period)
        return 1;
    const k = (time / w.period + w.start) % 1;
    return k < CYCLE_ON ? 1 : k > 0.86 ? 0.25 : 0;
}
/** Streaks and snow rushing upward. */
export function drawWind(g, w, time, X, Y, t, calm) {
    if (w.x > X + VIEW_W || w.x + w.w < X)
        return;
    const k = blowing(w, time);
    const tall = w.bottom - w.top + 14;
    const n = Math.round(w.w / 3);
    const now = calm ? 0 : t;
    for (let i = 0; i < n * Math.max(1, Math.round(tall / 70)); i++) {
        const fast = 95 + hash(i, 931) * 70;
        const up = (hash(i, 932) * tall + now * fast) % tall;
        if (k < 1 && (k === 0 || up > 26))
            continue;
        const x = Math.round(w.x + 2 + hash(i, 933) * (w.w - 5) + Math.sin(up / 17 + i) * 2 - X);
        const y = Math.round(w.bottom - up - Y);
        const long = 7 + Math.floor(hash(i, 934) * 12);
        // Thins out toward the top, where it can only just hold her.
        g.globalAlpha = Math.min(1, (tall - up) / 40) * (i % 3 ? 0.65 : 1);
        g.fillStyle = i % 3 ? '#d9f1f8' : '#ffffff';
        if (i % 4 === 3) {
            g.fillRect(x, y, 2, 2);
            continue;
        }
        const top = Math.max(w.top - 14 - Y, y - long);
        g.fillRect(x, top, 1, Math.max(0, y - top));
        // A curl at the head of some of them.
        if (i % 4 === 0) {
            g.fillRect(x + 1, top - 1, 2, 1);
            g.fillRect(x + 3, top, 1, 2);
        }
    }
    g.globalAlpha = 1;
}
/** A pinwheel stuck in the snow beside the wind. It turns when the wind blows. */
export function pinwheel(g, x, y, k, t, calm) {
    g.fillStyle = LINE;
    g.fillRect(x - 1, y - 17, 3, 18);
    g.fillStyle = '#a3714f';
    g.fillRect(x, y - 16, 1, 17);
    const turn = calm ? 0.4 : k === 1 ? t * 11 : k ? t * 3 : 0.4;
    const spots = [];
    for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 2;
        for (let r = 1; r < 7; r++)
            for (const s of [0, 0.32, 0.6])
                if (r > 2 || s === 0)
                    spots.push([Math.round(x + Math.cos(a + s) * r), Math.round(y - 18 + Math.sin(a + s) * r), i % 2 ? '#d2555f' : '#ffe08a']);
    }
    g.fillStyle = LINE;
    for (const [sx, sy] of spots)
        g.fillRect(sx - 1, sy - 1, 3, 3);
    for (const [sx, sy, color] of spots) {
        g.fillStyle = color;
        g.fillRect(sx, sy, 1, 1);
    }
    g.fillStyle = '#f3f8fa';
    g.fillRect(x, y - 18, 1, 1);
}
// ---- Cloud in the gaps
/** Cloud filling a gap, in front of anything that falls in. */
export function drawMist(g, level, X, Y, t, colors) {
    for (const m of level.mist) {
        const l = Math.max(0, m.x - X);
        const r = Math.min(VIEW_W, m.x + m.w - X);
        if (r <= l || m.y - 14 > Y + VIEW_H)
            continue;
        const [light, mid, deep] = colors(m.x + m.w / 2);
        for (let sx = l; sx < r; sx++) {
            const wx = sx + X;
            const puff = Math.abs(Math.sin((wx + t * 5) / 15)) * 7 + Math.abs(Math.sin((wx - t * 3) / 9 + 1)) * 4;
            const top = Math.round(m.y - puff - Y);
            g.fillStyle = deep;
            g.fillRect(sx, top, 1, VIEW_H - top + 1);
            g.fillStyle = mid;
            g.fillRect(sx, top, 1, 6);
            g.fillStyle = light;
            g.fillRect(sx, top, 1, 2);
        }
    }
}
// ---- Along the way
/** A snow leopard cub, asleep outside the cave. */
export const CUB = ['.......................', '..............k...k....', '...kkkkkkk....kskksk...', '..kswsaswskkkkkswssk...', '.kwsaswswaswswswskwk...', 'kswswaswsswaswsaswwwk..', 'kaswswsawswswswsawwk...', '.kasaswwwwwwwwwwkkk....', '..kkkkkkkkkkkkkkk......'];
/** Rope handrails and flags on the plank bridges. Drawn once, behind the ground tiles. */
export function peakBehind(g, level) {
    for (const b of level.bridges) {
        const post = (x) => {
            box(g, x - 1, b.y - 22, 3, 24, '#7a5140');
            g.fillStyle = '#f3f8fa';
            g.fillRect(x - 2, b.y - 24, 5, 2);
        };
        const sag = (x) => Math.round(Math.sin(((x - b.x) / b.w) * Math.PI) * 7);
        for (let x = b.x; x < b.x + b.w; x++) {
            g.fillStyle = '#3c2f3a';
            g.fillRect(x, b.y - 19 + sag(x), 1, 2);
            if ((x - b.x) % 14 === 7)
                g.fillRect(x, b.y - 18 + sag(x), 1, 19 - sag(x));
        }
        for (let i = 0; (i + 1) * 14 < b.w - 2; i++) {
            const x = b.x + 12 + i * 14;
            g.fillStyle = ['#d2555f', '#ffe08a', '#579fc7', '#f3f8fa'][i % 4];
            for (let r = 0; r < 5; r++)
                g.fillRect(x + Math.floor(r / 2), b.y - 17 + sag(x) + r, 6 - Math.floor(r / 2) * 2, 1);
        }
        post(b.x + 2);
        post(b.x + b.w - 3);
    }
}
/** Piles of stones that mark the way. Drawn once, on top of the ground tiles. */
export function peakGround(g, level) {
    for (const { x, y } of level.cairns) {
        let at = y + 2;
        for (const [w, h, c] of [[17, 6, '#7d8db0'], [13, 5, '#91a2c2'], [9, 5, '#7d8db0'], [5, 4, '#a5b6d2']]) {
            at -= h;
            const l = x - (w >> 1) + (w === 13 ? 1 : 0);
            box(g, l, at, w, h, c);
            g.fillStyle = '#5b6a93';
            g.fillRect(l, at + h - 1, w, 1);
            g.fillStyle = '#dbe6f2';
            g.fillRect(l + 1, at, w >> 1, 1);
        }
        g.fillStyle = '#f3f8fa';
        g.fillRect(x - 2, at - 1, 5, 2);
    }
}
// ---- The observatory
/** Windows from the ground up, measured from the foot of the door. The last is in the dome. */
export const DOME_WINDOWS = [[-38, -28], [33, -28], [62, -22], [-38, -52], [33, -52], [-3, -56]];
const WALL = 60;
const DOME = 44;
export function observatory(g, cx, y) {
    // A side room under its own small dome
    box(g, cx + 46, y - 34, 38, 34, '#8fa3c6');
    for (let r = 0; r < 34; r += 7) {
        g.fillStyle = '#7488b0';
        g.fillRect(cx + 46, y - 34 + r, 38, 1);
    }
    dome(g, cx + 65, y - 34, 20);
    // The main drum
    for (let r = 0; r < WALL; r++) {
        const half = r < 5 ? 47 : 45;
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, y - 1 - r, half * 2 + 3, 1);
        for (let dx = -half; dx <= half; dx++) {
            const row = Math.floor(r / 8);
            const joint = r % 8 === 0 || (dx + 200 + (row % 2) * 9) % 18 === 0;
            const tone = dx > half * 0.6 ? 2 : dx < -half * 0.75 ? 0 : 1;
            g.fillStyle = (joint ? ['#c3cfe4', '#8fa3c6', '#6478a4'] : ['#e6edf7', hash(Math.floor((dx + 200 + (row % 2) * 9) / 18), row) > 0.5 ? '#b3c2dc' : '#a8b9d6', '#7c90b8'])[tone];
            g.fillRect(cx + dx, y - 1 - r, 1, 1);
        }
    }
    box(g, cx - 49, y - WALL - 6, 98, 6, '#6478a4');
    g.fillStyle = '#e3cd92';
    g.fillRect(cx - 49, y - WALL - 3, 98, 1);
    dome(g, cx, y - WALL - 6, DOME);
    // Where the dome will open
    for (let i = 0; i < DOME - 6; i++) {
        g.fillStyle = '#3d5580';
        g.fillRect(cx - 7, y - WALL - 7 - i, 1, 1);
        g.fillRect(cx + 7, y - WALL - 7 - i, 1, 1);
    }
    for (const [dx, dy] of DOME_WINDOWS) {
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
            const star = Math.abs(Math.abs(dx + 0.5) - 7) + Math.abs(i - 20);
            g.fillStyle = dx === 0 || dx === -1 ? '#2a2350' : star < 3 ? '#e3cd92' : (dx + 60) % 5 === 0 ? '#41376f' : '#544a8c';
            g.fillRect(cx + dx, y - 41 + i, 1, 1);
        }
    }
}
function dome(g, cx, base, r) {
    for (let i = 0; i < r; i++) {
        const half = Math.round(Math.sqrt(r * r - i * i));
        g.fillStyle = LINE;
        g.fillRect(cx - half - 1, base - 1 - i, half * 2 + 3, 1);
        for (let dx = -half; dx <= half; dx++) {
            const k = dx / Math.max(1, half);
            const rib = Math.abs(((k + 1) * 4) % 1) < 1.1 / Math.max(6, half);
            const snow = i > r * 0.62 + (wave((cx + dx) / 6, 940) - 0.5) * 9 && k < 0.7;
            g.fillStyle = snow ? (k > 0.2 ? '#c4e4ef' : '#f3f8fa') : rib ? '#4b6494' : k > 0.45 ? '#5a75a6' : k < -0.55 ? '#93b0d8' : '#7592c2';
            g.fillRect(cx + dx, base - 1 - i, 1, 1);
        }
    }
    g.fillStyle = '#e3cd92';
    g.fillRect(cx - 1, base - r - 4, 3, 4);
}
/** The dome slides open and a telescope looks out. */
export function domeOpen(g, x, y, t) {
    const k = Math.min(1, Math.max(0, (t - ENDING.windows - (DOME_WINDOWS.length - 1) * 0.38) / 0.8));
    if (k <= 0)
        return;
    const gap = Math.round(k * 7);
    const base = y - WALL - 7;
    for (let i = 0; i < DOME - 5; i++) {
        g.fillStyle = i < 14 ? '#f6dc98' : i < 26 ? '#c98f5a' : '#4a3560';
        g.fillRect(x - gap, base - i, gap * 2 + 1, 1);
    }
    if (k < 1)
        return;
    const out = Math.min(1, (t - ENDING.windows - (DOME_WINDOWS.length - 1) * 0.38 - 0.8) / 0.7);
    const long = Math.round(18 + out * 20);
    for (const [grow, color] of [[1, LINE], [0, '#e3cd92']])
        for (let i = 0; i < long + grow; i++) {
            const half = (i > long - 8 ? 5 : i > long - 24 ? 4 : 3) + grow;
            g.fillStyle = grow ? color : i > long - 3 || i === long - 8 || i === long - 24 ? '#fff3cf' : color;
            g.fillRect(Math.round(x - 2 + i * 0.32 - half), base - 8 - i, half * 2, 1);
            if (!grow) {
                g.fillStyle = '#b98a45';
                g.fillRect(Math.round(x - 2 + i * 0.32 + half - 2), base - 8 - i, 2, 1);
            }
        }
}
const streak = canvasStreaks();
function canvasStreaks() {
    let made = null;
    return () => {
        made ?? (made = [['#ffffff', '#c4ebf5', '#7fa3c4'], ['#ffffff', '#ffe9a8', '#d99a2b']].map((colors) => {
            const [c, g] = canvas(46, 24);
            for (let i = 0; i < 44; i++) {
                g.globalAlpha = 1 - i / 46;
                g.fillStyle = colors[i < 5 ? 0 : i < 20 ? 1 : 2];
                g.fillRect(i, 22 - Math.floor(i / 2), i < 5 ? 3 : 2, i < 5 ? 2 : 1);
            }
            return c;
        }));
        return made;
    };
}
/** Falling stars, more and more of them. All gold for anyone who found every snowflake. */
export function starfall(g, t, gold) {
    const since = t - ENDING.windows;
    if (since < 0)
        return;
    const pic = streak()[gold ? 1 : 0];
    const n = Math.min(gold ? 16 : 10, 2 + Math.floor(since * 2));
    for (let i = 0; i < n; i++) {
        const beat = 1.5 + hash(i, 950) * 1.6;
        const k = (since / beat + hash(i, 951)) % 1;
        const round = Math.floor(since / beat + hash(i, 951));
        if (k > 0.6)
            continue;
        const x = 40 + hash(i * 7 + round, 952) * (VIEW_W + 60) - k * 190;
        const y = -26 + hash(i * 7 + round, 953) * 60 + k * 95;
        g.globalAlpha = k > 0.42 ? (0.6 - k) / 0.18 : 1;
        g.drawImage(pic, Math.round(x), Math.round(y));
    }
    g.globalAlpha = 1;
    g.fillStyle = gold ? '#fff3cf' : '#ffffff';
    for (let i = 0; i < 40; i++)
        if (Math.sin(t * 2.4 + i * 1.9) > 0.35) {
            const x = Math.floor(hash(i, 954) * VIEW_W);
            const y = Math.floor(hash(i, 955) * 80);
            g.fillRect(x, y, 1, 1);
            if (gold && i % 3 === 0) {
                g.fillRect(x - 1, y, 3, 1);
                g.fillRect(x, y - 1, 1, 3);
            }
        }
}
