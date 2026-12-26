import { TILE, VIEW_H, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { behind, crystals, onGround, surface, WINDOWS } from './details.js';
import { BRICK, EMPTY, HULL, ICE, KEEPER, LOG, ROCK, SHELF } from './level.js';
import { cloud, hash, wave } from './noise.js';
import { isSolid, tileAt } from './physics.js';
import { cloudBank, farDome, observatory, peakBehind, peakGround } from './peak.js';
import { farMill, mill, millBehind, millGround } from './mill.js';
import { farTower, towerBehind, towerGround } from './tower.js';
import { coast, lighthouse, seaBand, seaBehind, seaGround, sun } from './sea.js';
const MOODS = {
    day: { sky: ['#5ba3d6', '#79bce3', '#9ed7ec', '#c9edf4'], snow: '#f3f8fa', snowMid: '#c3e2ee', snowShade: '#86b2d3', rock: '#7d95b4', trees: ['#4c8a8b', '#2d5c69', '#203c52'], window: '#5f86ad', stars: 0 },
    gold: { sky: ['#4a7fb8', '#7fa8d2', '#d9bfc9', '#f6dcb8'], snow: '#fff0dc', snowMid: '#e8c6c0', snowShade: '#8f8fbd', rock: '#6f78a3', trees: ['#4e7484', '#33526c', '#21364f'], window: '#e3cd92', stars: 0 },
    dusk: { sky: ['#2a3468', '#55508f', '#a9709f', '#eba692'], snow: '#f3c5c8', snowMid: '#b288b5', snowShade: '#61609f', rock: '#4a4a84', trees: ['#3c4d7f', '#293a63', '#1a2745'], window: '#f6dc98', stars: 26 },
    night: { sky: ['#0f1a33', '#182b46', '#213a59', '#2d4c6b'], snow: '#a9cde2', snowMid: '#6689ab', snowShade: '#3b5c80', rock: '#2d4867', trees: ['#28435b', '#1d3249', '#121f34'], window: '#f6dc98', stars: 90, aurora: true },
    midnight: { sky: ['#0f1a33', '#172a48', '#1f3b5c', '#2d5474'], snow: '#9cc3da', snowMid: '#6a92b4', snowShade: '#41668a', rock: '#1d3350', trees: ['#234a6b', '#1b3b5a', '#142c47'], window: '#f6dc98', stars: 90, aurora: true, sea: true },
    early: { sky: ['#1b2b55', '#2c4678', '#4a6b9c', '#8a9cc0'], snow: '#c3d6ea', snowMid: '#8faacb', snowShade: '#5a78a3', rock: '#2b416b', trees: ['#456a96', '#33567f', '#254468'], window: '#f6dc98', stars: 34, sea: true },
    dawn: { sky: ['#3f5a96', '#7f82b8', '#d09fbb', '#f6c4ae'], snow: '#ffe6dc', snowMid: '#d3b0c6', snowShade: '#8786b4', rock: '#4d5588', trees: ['#8f93bd', '#6478a8', '#466090'], window: '#f6dc98', stars: 6, sea: true },
    sunrise: { sky: ['#5f9ccf', '#a5c4dc', '#f3d3b0', '#ffc98c'], snow: '#fff6e4', snowMid: '#f0cfb4', snowShade: '#a3a4c4', rock: '#6f7ba5', trees: ['#c7a9a8', '#7f9dbb', '#5686ae'], window: '#fff3cf', stars: 0, sea: true, sun: true },
    morning: { sky: ['#6fb0dc', '#93cbe8', '#bfe3ee', '#e6f3ea'], snow: '#fbfdf8', snowMid: '#cfe4ea', snowShade: '#93b6d4', rock: '#8496b6', trees: ['#6d9f96', '#3f7274', '#27505c'], window: '#5f86ad', stars: 0, dome: true },
    high: { sky: ['#3f8fcf', '#62aade', '#8fc8ea', '#c4e6f2'], snow: '#ffffff', snowMid: '#cfe6f2', snowShade: '#8db4d8', rock: '#7a90b6', trees: ['#b4d3e8', '#a3c6e0', '#93b9d8'], window: '#5f86ad', stars: 0, dome: true, clouds: true },
    late: { sky: ['#4c78b4', '#86a3cf', '#dcb9bd', '#f8d6a8'], snow: '#fff1da', snowMid: '#efcab6', snowShade: '#9a90ba', rock: '#6d709c', trees: ['#d9a9ab', '#c096ac', '#9f83a8'], window: '#e3cd92', stars: 0, dome: true, clouds: true },
    afterglow: { sky: ['#232a5c', '#4a4688', '#93609c', '#e58f86'], snow: '#f2bcc0', snowMid: '#b680ac', snowShade: '#5f5894', rock: '#46427a', trees: ['#8a5f97', '#694f8a', '#4a3f74'], window: '#f6dc98', stars: 40, dome: true, clouds: true },
    stars: { sky: ['#0b1230', '#121c42', '#1d2b58', '#33406f'], snow: '#b3c3e4', snowMid: '#7386b4', snowShade: '#45578a', rock: '#29365f', trees: ['#3d4c7c', '#303d69', '#232e54'], window: '#f6dc98', stars: 170, dome: true, clouds: true },
    still: { sky: ['#1a2350', '#2b3a70', '#4d5c94', '#9490bd'], snow: '#c9d4ec', snowMid: '#95a3cb', snowShade: '#5f6fa3', rock: '#39467a', trees: ['#46598f', '#334473', '#232f55'], window: '#f6dc98', stars: 44, tower: true },
    rosy: { sky: ['#5668b0', '#9489c4', '#dfa3b9', '#fbcdb0'], snow: '#ffe4e0', snowMid: '#dcb0c6', snowShade: '#8f82b4', rock: '#5c5c94', trees: ['#cfa5c0', '#ad8bb6', '#8a77a8'], window: '#f6dc98', stars: 8, bare: true, clouds: true },
    bright: { sky: ['#58a6dc', '#98cbe6', '#f3e0c2', '#ffd59a'], snow: '#fffaf0', snowMid: '#f0d6c4', snowShade: '#a9a6cc', rock: '#7c83ae', trees: ['#ecccc4', '#d3b2c0', '#b49cbd'], window: '#fff3cf', stars: 0, bare: true, clouds: true, sun: true },
    fresh: { sky: ['#5fb2dc', '#8acce6', '#b5e2ea', '#e4f3e2'], snow: '#fdfdf4', snowMid: '#cfe6e2', snowShade: '#8fb8c8', rock: '#7793a6', trees: ['#7fb09a', '#4c8576', '#2f5f5c'], window: '#5f86ad', stars: 0, mill: true },
    noon: { sky: ['#4a9fd8', '#73bbe4', '#a3d7ec', '#d8f0ee'], snow: '#ffffff', snowMid: '#cbe5ea', snowShade: '#88b4cc', rock: '#728fa8', trees: ['#74a894', '#437c72', '#2a5859'], window: '#5f86ad', stars: 0, mill: true },
    amber: { sky: ['#5b8fc4', '#97b6d4', '#ecd2b4', '#ffdb9c'], snow: '#fff5df', snowMid: '#ecd3b8', snowShade: '#a29fbc', rock: '#7a7f9c', trees: ['#8a9f82', '#5c7a6e', '#3c5a5c'], window: '#fff3cf', stars: 0, bare: true },
};
const MOOD_OF = { meadow: 'day', woods: 'gold', stream: 'dusk', hut: 'night', grotto: 'night', palace: 'night', shore: 'midnight', floes: 'early', ship: 'dawn', berg: 'dawn', light: 'sunrise', slope: 'morning', bridge: 'high', hollow: 'late', ridge: 'afterglow', summit: 'stars', village: 'still', square: 'still', stair: 'rosy', roofs: 'rosy', belfry: 'bright', thaw: 'fresh', brook: 'noon', cascade: 'noon', wheels: 'noon', mill: 'amber' };
function sky(g, m) {
    const edges = [0, 46, 78, 104, VIEW_H];
    m.sky.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(0, edges[i], VIEW_W, edges[i + 1] - edges[i]);
        if (!i)
            return;
        // Two broken bands soften each edge.
        g.fillRect(0, edges[i] - 3, VIEW_W, 1);
        for (let x = 0; x < VIEW_W; x += 4)
            g.fillRect(x + (i % 2) * 2, edges[i] - 6, 2, 1);
    });
    for (let i = 0; i < m.stars; i++) {
        g.fillStyle = hash(i, 7) > 0.75 ? '#f3f8fa' : '#7fa3c4';
        g.fillRect(Math.floor(hash(i, 1) * VIEW_W), Math.floor(hash(i, 2) ** 1.5 * 92), 1, 1);
    }
    if (m.sun)
        sun(g, 238, 106);
    if (m.aurora)
        for (let x = 0; x < VIEW_W; x++) {
            const y = 26 + wave(x / 44, 90) * 26;
            const len = 8 + wave(x / 9, 91) * 20;
            for (let i = 0; i < len; i++) {
                if ((x + i) % 2 || i / len > 0.4 + hash(x, i) * 0.6)
                    continue;
                g.fillStyle = i < len * 0.45 ? '#57b8a8' : '#3b7f97';
                g.fillRect(x, Math.floor(y - i), 1, 1);
            }
        }
}
const RANGE_W = 760;
function mountains(g, m) {
    const peaks = [[40, 62, 1, false], [330, 70, 0.95, false], [470, 58, 1, false], [600, 78, 0.95, false], [720, 60, 1, false], [215, 104, 1.05, true], [130, 46, 0.85, false], [300, 44, 0.8, false], [410, 46, 0.8, false], [540, 42, 0.75, false], [670, 48, 0.8, false], [10, 38, 0.8, false]];
    const base = 150;
    peaks.forEach(([cx, h, steep, far], n) => {
        for (let x = Math.max(0, cx - 150); x < Math.min(RANGE_W, cx + 150); x++) {
            const slope = Math.abs(x - cx) * steep;
            const top = Math.floor(base - h + slope + (wave(x / 5, n) - 0.5) * 7 * Math.min(1, slope / 12));
            for (let y = top; y < base + 20; y++) {
                const down = y - (base - h);
                const ridge = cx + (wave(y / 7, n + 40) - 0.5) * 16 + down * 0.12;
                const rough = wave(x / 3.2 + y / 9, n + 60) * 24 + wave(x / 9, n + 70) * 22;
                const lit = x < ridge;
                const snowline = h * (far ? 0.62 : 0.5);
                g.fillStyle = down + rough * 0.8 > snowline + 22 ? (lit ? m.snowShade : m.rock) : lit ? (down * 0.9 + rough > snowline + 12 ? m.snowMid : m.snow) : rough + down * 0.2 > 27 ? m.snowMid : m.snowShade;
                g.fillRect(x, y, 1, 1);
            }
        }
        if (far && !m.bare)
            (m.mill ? farMill : m.tower ? farTower : m.dome ? farDome : farPalace)(g, cx, base - h + 6, m);
    });
}
/** The palace, small on its peak: the thing you walk toward the whole way. */
function farPalace(g, cx, y, m) {
    const tower = (x, w, h) => {
        g.fillStyle = m.snow;
        g.fillRect(cx + x, y - h, w, h + 4);
        g.fillStyle = m.snowShade;
        g.fillRect(cx + x + w - 1, y - h, 1, h + 4);
        g.fillStyle = m.rock;
        for (let i = 0; i < w + 2; i++)
            g.fillRect(cx + x + Math.floor(w / 2) - Math.floor(i / 2), y - h - (w + 2) + i, Math.max(1, i), 1);
    };
    tower(-9, 4, 9);
    tower(5, 4, 9);
    tower(-3, 6, 16);
    g.fillStyle = m.snowMid;
    g.fillRect(cx - 6, y - 5, 12, 9);
    g.fillStyle = m.window;
    for (const [x, wy] of [[-1, -12], [-8, -6], [6, -6], [-1, -2]])
        g.fillRect(cx + x, y + wy, 1 + (x === -1 ? 1 : 0), 2);
}
/** A pine: ragged tiers, wider toward the bottom. */
function pine(g, cx, base, h, seed, color, snow, spread = 0.27) {
    const tier = Math.max(6, Math.round(h / 6));
    for (let i = 0; i < h; i++) {
        const t = (i % tier) / tier;
        const half = Math.max(0, i * spread * (0.62 + 0.45 * t) + (hash(i, seed) - 0.5) * 2.4);
        const l = Math.round(cx - half);
        const r = Math.round(cx + half);
        const y = base - h + i;
        g.fillStyle = color;
        g.fillRect(l, y, r - l + 1, 1);
        if (!snow)
            continue;
        g.fillStyle = snow.dark;
        g.fillRect(Math.round(cx + half * 0.25), y, r - Math.round(cx + half * 0.25) + 1, 1);
        if (t < 0.42 || i < 5) {
            // Snow sits on the top of each tier, heavier on the lit side.
            for (let x = l; x <= r; x++)
                if (hash(x, i + seed * 31) > 0.25 + t * 1.3) {
                    g.fillStyle = x > cx + half * 0.3 ? snow.mid : snow.light;
                    g.fillRect(x, y, 1, 1);
                }
        }
    }
}
/** A bare birch: pale trunk, dark flecks, and thin branches holding a little snow. */
function birch(g, cx, base, h, seed, soft) {
    const [bark, snow, pale, shade] = ['#54424f', '#f3f8fa', '#e2dcd6', '#a99fae'].map(soft);
    const branch = (x, y, dir, len) => {
        for (let i = 0; i < len; i++) {
            const bx = x + dir * i;
            const by = y - Math.floor(i * 0.7 + (i * i) / 60);
            g.fillStyle = bark;
            g.fillRect(bx, by, 1, i < len / 2 ? 2 : 1);
            if (hash(bx, seed) > 0.4) {
                g.fillStyle = snow;
                g.fillRect(bx, by - 1, 1, 1);
            }
        }
    };
    for (let y = Math.floor(h * 0.35), n = 0; y < h - 4; y += 6 + Math.floor(hash(y, seed) * 4), n++)
        branch(cx, base - y, n % 2 ? 1 : -1, Math.round((h - y) * 0.34) + 4);
    for (let i = 0; i < h; i++) {
        const w = i > h * 0.7 ? 1 : i > h * 0.3 ? 2 : 3;
        const x = cx - 1 + Math.round(Math.sin(i / 19 + seed) * 1.5);
        g.fillStyle = bark;
        g.fillRect(x - 1, base - i, w + 2, 1);
        g.fillStyle = hash(i, seed + 9) > 0.8 ? bark : pale;
        g.fillRect(x, base - i, w, 1);
        g.fillStyle = shade;
        if (w > 1)
            g.fillRect(x + w - 1, base - i, 1, 1);
    }
}
const TREES_W = 480;
function treeLine(g, base, min, max, gap, seed, color, fillTo) {
    for (let x = 0, i = 0; x < TREES_W; i++, x += gap * (0.6 + hash(i, seed) * 0.8)) {
        const h = min + hash(i, seed + 1) * (max - min);
        for (const o of [-TREES_W, 0, TREES_W])
            pine(g, Math.round(x + o), base + Math.round(hash(i, seed + 2) * 5), Math.round(h), seed + i, color);
    }
    g.fillStyle = color;
    g.fillRect(0, base - 2, TREES_W, fillTo - base + 2);
}
function buildBackdrops(level) {
    const out = {};
    for (const name of new Set(level.sections.map((n) => MOOD_OF[n.id]))) {
        const m = MOODS[name];
        const [s, sg] = canvas(VIEW_W, VIEW_H);
        sky(sg, m);
        const [r, rg] = canvas(RANGE_W, VIEW_H);
        if (m.sea)
            coast(rg, RANGE_W, m);
        else
            mountains(rg, m);
        const trees = m.trees.map((color, i) => {
            const [t, tg] = canvas(TREES_W, 240);
            if (m.sea)
                seaBand(tg, i, TREES_W, m);
            else if (m.clouds)
                cloudBank(tg, i, TREES_W, m);
            else
                treeLine(tg, [138, 154, 176][i], [16, 26, 40][i], [34, 54, 82][i], [11, 19, 34][i], 100 + i * 50, color, 240);
            return t;
        });
        out[name] = { sky: s, range: r, trees };
    }
    return out;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const masks = [];
/** A 4 by 4 dither pattern covering n/16 of the pixels. */
export function dither(n) {
    if (!masks[n]) {
        const [c, g] = canvas(VIEW_W, VIEW_H);
        for (let y = 0; y < VIEW_H; y++)
            for (let x = 0; x < VIEW_W; x++)
                if (BAYER[(y % 4) * 4 + (x % 4)] < n)
                    g.fillRect(x, y, 1, 1);
        masks[n] = c;
    }
    return masks[n];
}
export class Sky {
    constructor(level) {
        this.level = level;
        this.mix = canvas(VIEW_W, VIEW_H);
        this.sets = buildBackdrops(level);
    }
    layers(g, name, camX, camY) {
        const b = this.sets[name];
        g.drawImage(b.sky, 0, 0);
        const lift = Math.round((108 - camY) * 0.12);
        g.drawImage(b.range, -Math.round(camX * 0.1), lift);
        b.trees.forEach((t, i) => {
            const x = -Math.round((camX * [0.2, 0.34, 0.52][i]) % TREES_W);
            const y = Math.round((108 - camY) * [0.2, 0.34, 0.52][i]);
            g.drawImage(t, x, y);
            if (x + TREES_W < VIEW_W)
                g.drawImage(t, x + TREES_W, y);
        });
    }
    draw(g, camX, camY) {
        // On the way up a mountain the view sinks a little at a time, however tall the climb.
        if (this.level.h > 18)
            camY = 66 + (camY / (this.level.h * TILE - VIEW_H)) * 84;
        const mid = camX + VIEW_W / 2;
        const s = this.level.sections;
        let i = 0;
        while (i < s.length - 1 && s[i + 1].x <= mid)
            i++;
        const now = MOOD_OF[s[i].id];
        this.layers(g, now, camX, camY);
        // Dither into the next time of day over the last stretch of a section.
        const next = s[i + 1];
        if (!next || MOOD_OF[next.id] === now)
            return;
        const n = Math.round((1 - (next.x - mid) / 220) * 16);
        if (n <= 0)
            return;
        const [c, mg] = this.mix;
        mg.globalCompositeOperation = 'source-over';
        this.layers(mg, MOOD_OF[next.id], camX, camY);
        mg.globalCompositeOperation = 'destination-in';
        mg.drawImage(dither(Math.min(16, n)), 0, 0);
        g.drawImage(c, 0, 0);
    }
}
/** How rare bare earth is: higher is rarer. */
const EARTH = 0.84;
const rgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
};
/** Rounded stones: the distance to the two nearest cell centres gives stone and mortar. */
function stone(x, y, cw, ch, seed) {
    const cx = Math.floor(x / cw);
    const cy = Math.floor(y / ch);
    let a = 1e9;
    let b = 1e9;
    let id = 0;
    let oy = 0;
    let ox = 0;
    for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
            const px = (cx + i + 0.2 + hash(cx + i, cy + j + seed) * 0.6) * cw;
            const py = (cy + j + 0.2 + hash(cx + i + 999, cy + j + seed) * 0.6) * ch;
            const d = Math.hypot((x - px) / cw, (y - py) / ch) * 10;
            if (d < a) {
                b = a;
                a = d;
                id = hash(cx + i, cy + j + seed + 5000);
                ox = x - px;
                oy = y - py;
            }
            else if (d < b)
                b = d;
        }
    return { edge: b - a, id, high: ox + oy < -ch * 0.35 };
}
const HAZE = { day: '#8fc6e0', gold: '#b7b3cb', dusk: '#7a5f98', night: '#213a59', midnight: '#213a59', early: '#4a6b9c', dawn: '#a28fb8', sunrise: '#c9c4cf', morning: '#a9d3e4', high: '#a3cfe8', late: '#c0a9bf', afterglow: '#7a5f98', stars: '#26325c', still: '#4d5c94', rosy: '#a78dbb', bright: '#c9c2d6', fresh: '#a9d6dc', noon: '#a3d0e4', amber: '#c9c2be' };
/** The colours of the clouds in a gap, from the top down. */
export function cloudColors(level, x) {
    const m = MOODS[MOOD_OF[level.sections.filter((n) => n.x <= x).pop().id]];
    return [m.snow, m.snowMid, m.trees[0]];
}
/** Where the near trees stand. Each one steps aside, or goes, if it would be behind a snowflake or a ledge. */
export function plantTrees(level) {
    const wanted = [...level.trees];
    const [, woods, stream] = level.sections;
    // Only the forest fills in with more.
    if (woods.id === 'woods')
        for (let x = woods.x + 12; x < stream.x - 30; x += 60 + Math.floor(hash(x, 600) * 70)) {
            const y = surface(level, x, 11);
            if (y !== null)
                wanted.push({ x, y, h: 20 + Math.floor(hash(x, 601) ** 2 * 50) });
        }
    const clear = (x, y, h) => {
        const half = Math.ceil(h * 0.3) + 3;
        if ([-7, 0, 7].some((d) => surface(level, x + d, level.h > 18 ? y / TILE - 6 : 11) !== y))
            return false;
        if (level.flakes.some((f) => Math.abs(f.x - x) < half + 8 && f.y > y - h - 14 && f.y < y + 8))
            return false;
        for (let col = Math.floor((x - half) / TILE); col <= Math.floor((x + half) / TILE); col++)
            for (let row = Math.floor((y - h - 5) / TILE); row < y / TILE; row++) {
                const kind = tileAt(level, col, row);
                if (kind === LOG || kind === SHELF)
                    return false;
            }
        return !out.some((t) => Math.abs(t.x - x) < 38);
    };
    const out = [];
    for (const t of wanted)
        for (let d = 0; d <= 64; d += 8) {
            const x = [t.x + d, t.x - d].find((at) => clear(at, t.y, t.h));
            if (x === undefined)
                continue;
            out.push({ ...t, x });
            break;
        }
    return out;
}
/** Everything that never moves, drawn once at full level size. */
export function buildGround(level, art) {
    const W = level.w * TILE;
    const H = level.h * TILE;
    const [c, g] = canvas(W, H);
    for (const [i, t] of plantTrees(level).entries()) {
        // Trees fade a little into the air behind them, so nothing you can touch gets lost in front of one.
        const haze = rgb(HAZE[MOOD_OF[level.sections.filter((n) => n.x <= t.x).pop().id]]);
        const soft = (hex) => `rgb(${rgb(hex).map((v, n) => Math.round(v * 0.62 + haze[n] * 0.38)).join()})`;
        const night = level.id === 'sea' ? t.x < 100 * TILE : level.id !== 'mill' && t.x > 135 * TILE;
        const kind = hash(t.x, 602);
        if (kind > 0.8 && t.h > 40) {
            birch(g, t.x, t.y, t.h, i, soft);
            continue;
        }
        g.fillStyle = soft('#54362f');
        g.fillRect(t.x - 2, t.y - 9, 5, 10);
        pine(g, t.x, t.y - 5, t.h, i + 3, soft(night ? '#2f6068' : '#3b7a78'), { light: soft(night ? '#b9d3e0' : '#e4eef2'), mid: soft(night ? '#8fb6cf' : '#b5d9e6'), dark: soft(night ? '#21454f' : '#2a5a60') }, kind < 0.3 ? 0.17 : kind < 0.5 ? 0.34 : 0.27);
    }
    behind(g, level, art);
    if (level.id === 'sea')
        seaBehind(g);
    if (level.id === 'peak')
        peakBehind(g, level);
    if (level.id === 'tower')
        towerBehind(g, level);
    if (level.id === 'mill')
        millBehind(g, level);
    const img = g.getImageData(0, 0, W, H);
    const put = (x, y, [r, gg, b]) => {
        const i = (y * W + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = gg;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
    };
    // Inside an iceberg the rock is ice too, and the wall behind is a deep blue.
    const blue = { c1: '#4b86b4', c2: '#437ba9', c3: '#5f9cc6', c4: '#2f6490', b1: '#173a5e', b2: '#122f4f', b3: '#1f4870', v1: '#6fb0d4', v2: '#62a2c8' };
    // The mountain's stone is a little more violet than the lowlands'.
    const slate = { g1: '#5a6794', g2: '#535f8a', g3: '#66749f', g4: '#444f78', s4: '#38436c', c1: '#4a4a78', c2: '#434370', c3: '#575888' };
    // Where the snow is melting, the ground is damp and a little green.
    const damp = { g1: '#557d80', g2: '#4e7477', g3: '#5f8a8a', g4: '#42656b', s4: '#33535a', e1: '#6b6a62', e2: '#63625c', e4: '#54534f' };
    const C = Object.fromEntries(Object.entries({ line: '#141d31', white: '#f3f8fa', frost: '#c4e4ef', shade: '#8fb9d3', s4: '#3a587c', g1: '#4f7299', g2: '#4a6b91', g3: '#5579a0', g4: '#40608a', i1: '#8fd3e8', i2: '#b9e8f2', i3: '#5fb0d2', i4: '#3c86b4', c1: '#454574', c2: '#3f3f6c', c3: '#505085', c4: '#313159', b1: '#1f2142', b2: '#191a37', b3: '#282a50', e1: '#5f5a70', e2: '#575268', e4: '#4b4860', p1: '#7fa3c4', p2: '#6b90b5', p3: '#a9cde2', v1: '#4a5f96', v2: '#444f80', ...(level.id === 'sea' ? blue : level.id === 'peak' ? slate : level.id === 'mill' ? damp : {}) }).map(([k, v]) => [k, rgb(v)]));
    /** Tower stone: mortar, two shades of brick, and the light along the top of each. */
    const WALL = ['#4d4871', '#79729d', '#6e6792', '#8f88b0'].map(rgb);
    const INSIDE = ['#211e3f', '#302c55', '#2b274d', '#37325f'].map(rgb);
    const bricks = (x, y, tones) => {
        const r = Math.floor(y / 8);
        const along = x + (r % 2) * 9;
        return tones[y % 8 === 0 || along % 18 === 0 ? 0 : y % 8 === 1 ? 3 : hash(Math.floor(along / 18), r + 60) > 0.5 ? 1 : 2];
    };
    // The grotto's back wall, with a rough mouth at each end.
    const caveL = level.cave.x;
    const caveR = level.cave.x + level.cave.w;
    for (let x = caveL; x < caveR; x++)
        for (let y = level.cave.y ?? 0; y < H; y++) {
            if (level.id === 'tower') {
                put(x, y, bricks(x, y, INSIDE));
                continue;
            }
            const inset = Math.min(x - caveL, caveR - 1 - x);
            if (inset < 6 + wave(y / 6, 300) * 12 && y > 7 * TILE)
                continue;
            const st = stone(x, y, 22, 17, 40);
            put(x, y, st.edge < 0.9 ? C.b2 : st.high ? C.b3 : C.b1);
        }
    const solid = (x, y) => {
        const kind = tileAt(level, Math.floor(x / TILE), Math.floor(y / TILE));
        return isSolid(kind) && kind !== KEEPER;
    };
    /** Dressed blocks under the palace road, with a carved band along the top. */
    const masonry = (x, y) => {
        const d = y - level.gate.y;
        if (d > 12 && d < 22) {
            const k = Math.abs((x % 14) - 7) + Math.abs(d - 17);
            put(x, y, d === 13 || d === 21 ? C.s4 : k < 2 ? C.white : k < 4 ? C.p3 : k === 4 ? C.s4 : C.p1);
            return;
        }
        const r = Math.floor(y / 11);
        const mortar = y % 11 === 0 || (x + (r % 2) * 11) % 22 === 0;
        put(x, y, mortar ? C.s4 : y % 11 === 1 ? C.p3 : hash(Math.floor((x + (r % 2) * 11) / 22), r) > 0.5 ? C.p1 : C.p2);
    };
    /** Planks, with a pale rail along the top and the bow cut away in a curve. */
    const plank = (x, y, up, side) => {
        const low = Math.max(0, y - 11 * TILE);
        if (solid(x, y + 1) && !isSolid(tileAt(level, Math.floor(x / TILE) + 3, Math.floor(y / TILE))) && !solid(x + 40, y) && x > 138 * TILE - 1 - (low / 48) ** 2 * 26)
            return;
        const r = Math.floor(y / 6);
        const seam = y % 6 === 5 || (x + r * 23) % 58 === 0;
        put(x, y, side ? C.line : up < 2 ? C.white : up === 2 ? C.frost : up < 6 ? rgb('#8d5d48') : up === 6 ? C.line : rgb(seam ? '#3f2a2c' : hash(Math.floor((x + r * 23) / 58), r) > 0.5 ? '#6b4a40' : '#5d3f39'));
    };
    /** Deep inside a mountain, further from open air than the view can reach. */
    const buried = (col, row) => {
        for (let r = Math.max(0, row - 9); r <= Math.min(level.h - 1, row + 9); r++)
            for (let c = Math.max(0, col - 15); c <= Math.min(level.w - 1, col + 15); c++)
                if (!isSolid(tileAt(level, c, r)))
                    return false;
        return true;
    };
    for (let row = 0; row < level.h; row++)
        for (let col = 0; col < level.w; col++) {
            const kind = tileAt(level, col, row);
            if (kind === EMPTY || kind === KEEPER || (level.h > 18 && buried(col, row)))
                continue;
            if (kind === LOG || kind === SHELF) {
                const l = tileAt(level, col - 1, row) !== kind;
                const r = tileAt(level, col + 1, row) !== kind;
                for (let py = 0; py < 11; py++)
                    for (let px = 0; px < TILE; px++) {
                        const x = col * TILE + px;
                        const y = row * TILE + py;
                        const end = Math.min(l ? px : 99, r ? TILE - 1 - px : 99);
                        if (kind === LOG) {
                            const cap = 3 + Math.floor(wave(x / 4, row) * 3);
                            if (end < 1 && (py < 1 || py > 9))
                                continue;
                            // No snow on the shelves inside the tower.
                            if (py < cap && level.id === 'tower' && caveL <= x && x < caveR)
                                put(x, y, rgb(py === 0 ? '#e0b98a' : '#a3714f'));
                            else if (py < cap)
                                put(x, y, py > cap - 2 ? C.frost : C.white);
                            else if (py === 10 || end < 1)
                                put(x, y, C.line);
                            else if (end < 4)
                                put(x, y, rgb((end + py) % 3 ? '#a3714f' : '#cf9f6f'));
                            else
                                put(x, y, rgb((py + Math.floor(wave(x / 7, row + 9) * 3)) % 4 === 0 ? '#54362f' : py > 7 ? '#643f33' : '#7a5140'));
                        }
                        else {
                            const depth = 6 + Math.floor(wave(x / 2.6, row + 50) * 5);
                            if (py > depth || end < Math.max(0, py - 4) * 0.8)
                                continue;
                            put(x, y, py === depth ? C.i4 : py === 0 ? C.white : py < 3 ? C.i2 : (x + py) % 9 < 2 ? C.i2 : C.i1);
                        }
                    }
                continue;
            }
            for (let py = 0; py < TILE; py++)
                for (let px = 0; px < TILE; px++) {
                    const x = col * TILE + px;
                    const y = row * TILE + py;
                    const outside = caveL <= x && x < caveR ? y > 0 : true;
                    // Distance to open air above, and to each side.
                    let up = 0;
                    while (up < 12 && solid(x, y - up - 1) && y - up > 0)
                        up++;
                    const side = !solid(x - 1, y) || !solid(x + 1, y);
                    const below = !solid(x, y + 1) && y + 1 < H;
                    const depth = y - 12 * TILE;
                    if (kind === HULL)
                        plank(x, y, up, side);
                    else if (kind === BRICK) {
                        const indoors = caveL <= x && x < caveR && y > level.cave.y + TILE;
                        const cap = indoors ? 3 : 5 + Math.floor(wave(x / 6, 12) * 4 + wave(x / 2.2, 13) * 2.5);
                        if (up < cap)
                            put(x, y, indoors ? rgb(up === 0 ? '#c9c2e0' : up === 1 ? '#a49cc6' : '#4d4871') : up >= cap - 1 ? C.shade : up >= cap - 3 ? C.frost : C.white);
                        else
                            put(x, y, side || below ? C.line : bricks(x, y, WALL));
                    }
                    else if (kind === ICE) {
                        if (up === 0)
                            put(x, y, C.white);
                        else if (side)
                            put(x, y, C.i4);
                        else if (up < 3)
                            put(x, y, C.i2);
                        else {
                            const st = stone(x + y * 0.6, y, 26, 20, 80);
                            const streak = (x + y + Math.floor(y / 16) * 5) % 23;
                            put(x, y, st.edge < 0.55 ? C.i4 : streak < 3 && up < 40 ? C.i2 : depth > 60 ? C.i3 : C.i1);
                        }
                    }
                    else {
                        const cave = kind === ROCK;
                        const st = cave ? stone(x, y, 19, 14, 60) : stone(x, y, 27, 18, 20);
                        const cap = cave ? (y > 8 * TILE ? 2 + Math.floor(wave(x / 5, 11) * 3) : 0) : 5 + Math.floor(wave(x / 6, 12) * 4 + wave(x / 2.2, 13) * 2.5);
                        if (up < cap && outside && solid(x, y))
                            put(x, y, up >= cap - 1 ? C.shade : up >= cap - 3 ? C.frost : C.white);
                        else if (side || below)
                            put(x, y, C.line);
                        else if (up < cap + 1 && up < 12)
                            put(x, y, cave ? C.c4 : C.s4);
                        else if (cave) {
                            // Veins of ice run through the cave rock.
                            const vein = Math.abs(cloud(x / 34, y / 26, 850) - 0.5);
                            if (vein < 0.007)
                                put(x, y, C.v1);
                            else if (vein < 0.013)
                                put(x, y, C.v2);
                            else
                                put(x, y, st.edge < 0.9 ? C.c4 : st.high ? C.c3 : st.id > 0.5 ? C.c1 : C.c2);
                        }
                        else if (x > level.paved && y < level.gate.y + 3 * TILE + 8)
                            masonry(x, y);
                        else if (cloud(x / 46, y / 24, 800) > EARTH)
                            put(x, y, hash(x >> 1, y) > 0.9 ? C.e4 : cloud(x / 12, y / 3, 810) > 0.52 ? C.e1 : C.e2);
                        else
                            put(x, y, st.edge < 0.6 ? C.g4 : st.high ? C.g3 : st.id > 0.5 ? C.g1 : C.g2);
                    }
                }
        }
    g.putImageData(img, 0, 0);
    // Dim crystals set in the grotto's back wall, well clear of anything you can touch.
    const crystal = (x, base, h, colors) => {
        for (let i = 0; i < h; i++) {
            const half = Math.min(2, Math.ceil(i / 2.4));
            for (let dx = -half; dx <= half; dx++) {
                if (solid(x + dx, base - h + i))
                    continue;
                g.fillStyle = colors[dx < 0 ? 0 : 1];
                g.fillRect(x + dx, base - h + i, 1, 1);
            }
        }
    };
    if (level.id !== 'tower' && level.id !== 'mill')
        for (let i = 0; i < 14; i++) {
            const x = Math.floor(caveL + 90 + (i + hash(i, 500) * 0.8) * ((caveR - caveL - 120) / 14));
            const y = Math.floor(level.id === 'peak' ? 320 + hash(i, 505) * 150 : 96 + hash(i, 505) * 84);
            if (solid(x, y) || solid(x, y + 12))
                continue;
            if (level.flakes.some((f) => Math.abs(f.x - x) < 26 && Math.abs(f.y - y) < 34))
                continue;
            const cols = hash(i, 501) > 0.5 ? ['#3c6187', '#2a4a70'] : ['#544a86', '#3d386b'];
            const h = 7 + Math.floor(hash(i, 502) * 8);
            crystal(x - 5, y + 1, Math.floor(h * 0.6), cols);
            crystal(x + 4, y + 2, Math.floor(h * 0.7), cols);
            crystal(x, y, h, cols);
        }
    crystals(g, level, solid);
    onGround(g, level);
    if (level.id === 'sea')
        seaGround(g);
    if (level.id === 'peak')
        peakGround(g, level);
    if (level.id === 'mill')
        millGround(g, level);
    if (level.hut)
        hut(g, level.hut.x, level.hut.y);
    if (level.id === 'tower')
        towerGround(g, level);
    else
        ({ trail: palace, sea: lighthouse, peak: observatory, mill })[level.id](g, level.gate.x, level.gate.y);
    return c;
}
const COLORS_LINE = '#141d31';
function hut(g, x, y) {
    const w = 68;
    // Chimney
    box(g, x + 46, y - 60, 11, 24, '#6b5a6a');
    g.fillStyle = '#f3f8fa';
    g.fillRect(x + 45, y - 62, 13, 4);
    // Log walls
    box(g, x + 5, y - 32, w - 10, 33, '#7a5140');
    for (let i = 0; i < 5; i++) {
        g.fillStyle = '#54362f';
        g.fillRect(x + 6, y - 27 + i * 6, w - 12, 1);
        g.fillStyle = '#a3714f';
        g.fillRect(x + 6, y - 32 + i * 6, w - 12, 1);
    }
    // Door and window, warm inside
    box(g, x + 14, y - 22, 13, 23, '#54362f');
    g.fillStyle = '#e3cd92';
    g.fillRect(x + 23, y - 11, 2, 2);
    box(g, x + 36, y - 22, 19, 13, '#f6dc98');
    g.fillStyle = '#fff3cf';
    g.fillRect(x + 38, y - 20, 6, 4);
    g.fillStyle = '#54362f';
    g.fillRect(x + 45, y - 22, 1, 13);
    g.fillRect(x + 36, y - 16, 19, 1);
    g.fillStyle = '#f3f8fa';
    g.fillRect(x + 34, y - 9, 23, 3);
    // Roof under deep snow
    for (let i = 0; i < 24; i++) {
        const half = 6 + i * 1.35;
        const l = Math.round(x + w / 2 - half);
        const r = Math.round(x + w / 2 + half);
        const top = y - 56 + i;
        g.fillStyle = COLORS_LINE;
        g.fillRect(l - 1, top, r - l + 3, 1);
        g.fillStyle = i > 19 ? '#8fb9d3' : '#f3f8fa';
        g.fillRect(l, top, r - l + 1, 1);
        g.fillStyle = i > 19 ? '#6689ab' : '#c4e4ef';
        g.fillRect(Math.round(x + w / 2 + half * 0.35), top, r - Math.round(x + w / 2 + half * 0.35) + 1, 1);
    }
    g.fillStyle = COLORS_LINE;
    g.fillRect(x + w / 2 - 6, y - 57, 13, 1);
    for (let i = 0; i < 9; i++) {
        const ix = x + 5 + i * 7;
        const len = 2 + Math.floor(hash(i, 77) * 5);
        g.fillStyle = '#c4ebf5';
        g.fillRect(ix, y - 32, 2, len);
        g.fillRect(ix, y - 32 + len, 1, 1);
    }
}
function box(g, x, y, w, h, color) {
    g.fillStyle = COLORS_LINE;
    g.fillRect(x - 1, y - 1, w + 2, h + 1);
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
}
function palace(g, cx, y) {
    const wall = (x, w, h) => {
        box(g, x, y - h, w, h, '#8cc6df');
        for (let r = 0; r < h; r++)
            for (let c = 0; c < w; c++) {
                const brick = r % 8 === 7 || (c + (Math.floor(r / 8) % 2) * 6) % 12 === 11;
                g.fillStyle = c > w - 5 ? (brick ? '#3c6f9a' : '#579fc7') : c < 3 ? '#d9f1f8' : brick ? '#6fb0d0' : '#a4dcee';
                g.fillRect(x + c, y - h + r, 1, 1);
            }
    };
    const spire = (x, w, top, h) => {
        for (let i = 0; i < h; i++) {
            const half = ((i + 1) / h) * (w / 2 + 3);
            const l = Math.round(x + w / 2 - half);
            const r = Math.round(x + w / 2 + half);
            g.fillStyle = COLORS_LINE;
            g.fillRect(l - 1, top - h + i, r - l + 2, 1);
            g.fillStyle = '#3d5f9a';
            g.fillRect(l, top - h + i, r - l, 1);
            g.fillStyle = '#6f93cc';
            g.fillRect(l, top - h + i, Math.ceil((r - l) * 0.35), 1);
            if (i % 9 < 3) {
                g.fillStyle = '#f3f8fa';
                g.fillRect(l, top - h + i, Math.ceil((r - l) * (0.7 - (i % 9) * 0.2)), 1);
            }
        }
        g.fillStyle = '#e3cd92';
        g.fillRect(Math.round(x + w / 2) - 1, top - h - 6, 2, 6);
        g.fillRect(Math.round(x + w / 2) - 2, top - h - 4, 4, 1);
    };
    const windowAt = (x, wy) => {
        box(g, x, wy, 5, 9, '#2f4d74');
        g.fillStyle = '#55789f';
        g.fillRect(x + 1, wy + 1, 1, 6);
        g.fillStyle = '#f3f8fa';
        g.fillRect(x - 1, wy + 9, 7, 2);
    };
    const snowTop = (x, w, top) => {
        for (let i = 0; i < w; i++) {
            g.fillStyle = i > w * 0.7 ? '#c4e4ef' : '#f3f8fa';
            g.fillRect(x + i, top - 3, 1, 4 + Math.floor(wave(i / 3, x) * 4));
        }
    };
    wall(cx - 18, 36, 92);
    spire(cx - 18, 36, y - 92, 28);
    wall(cx - 58, 24, 72);
    spire(cx - 58, 24, y - 72, 24);
    wall(cx + 34, 24, 72);
    spire(cx + 34, 24, y - 72, 24);
    wall(cx - 36, 72, 56);
    snowTop(cx - 37, 74, y - 56);
    for (let i = 0; i < 6; i++) {
        box(g, cx - 35 + i * 13, y - 64, 6, 7, '#a4dcee');
        g.fillStyle = '#f3f8fa';
        g.fillRect(cx - 36 + i * 13, y - 66, 8, 3);
    }
    for (const [dx, dy] of WINDOWS)
        windowAt(cx + dx, y + dy);
    // The gate: an arch with its doors shut
    for (let i = 0; i < 40; i++) {
        const half = i < 14 ? Math.round(Math.sqrt(1 - ((14 - i) / 14) ** 2) * 14) : 14;
        if (half < 1)
            continue;
        g.fillStyle = COLORS_LINE;
        g.fillRect(cx - half - 3, y - 41 + i, half * 2 + 6, 1);
        g.fillStyle = '#e3cd92';
        g.fillRect(cx - half - 2, y - 41 + i, half * 2 + 4, 1);
        for (let dx = -half; dx < half; dx++) {
            g.fillStyle = dx === 0 || dx === -1 ? '#54362f' : i % 13 === 4 ? '#e3cd92' : (dx + 60) % 5 === 0 ? '#643f33' : '#8d5d48';
            g.fillRect(cx + dx, y - 41 + i, 1, 1);
        }
    }
    g.fillStyle = '#fff3cf';
    g.fillRect(cx - 4, y - 18, 2, 3);
    g.fillRect(cx + 2, y - 18, 2, 3);
    g.fillStyle = '#b98a45';
    g.fillRect(cx - 16, y - 1, 32, 1);
}
