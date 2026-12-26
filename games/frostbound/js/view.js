import { BLAST, ENDING, TILE, VIEW_H, VIEW_W } from './config.js';
import { canvas } from './art.js';
import { isThawing, spriteTurning } from './enemies.js';
import { aurora, Details } from './details.js';
import { hash } from './noise.js';
import { blowing, drawMist, drawWind, pinwheel, starfall } from './peak.js';
import { solidAt } from './physics.js';
import { buildGround, cloudColors, dither, Sky } from './scenery.js';
import { drawCue } from './cues.js';
import { charging, mark } from './demos.js';
import { drawFalls, drawWheels, millWheel, rainbow, turning } from './mill.js';
import { drawFloe, frontWater, daybreak } from './sea.js';
import { SEAT } from './sidekick.js';
import { drawBells, drawGreatBell, drawKeeper, tolls } from './tower.js';
// 3 by 5 numerals for points, one octal digit per row.
const DIGITS = { '0': '75557', '1': '26227', '2': '71747', '3': '71317', '4': '55711', '5': '74717', '6': '74757', '7': '71122', '8': '75757', '9': '75717', '+': '02720' };
/** Draws a run. Holds only things that don't affect play: camera, particles, snow. */
export class View {
    constructor(el, level, art) {
        this.el = el;
        this.level = level;
        this.art = art;
        this.camX = 0;
        this.camY = 60;
        this.bits = [];
        this.labels = [];
        this.flash = new Map();
        this.clock = 0;
        this.lookX = 0;
        this.iris = 0;
        this.drawn = new Map();
        this.calm = false;
        this.sidekick = null;
        /** Which buttons the prompts show. */
        this.mode = 'keys';
        /** Wearing the crown for finding every snowflake. */
        this.frostCrown = false;
        /** Seconds since she reached the gate, or -1. */
        this.ending = -1;
        /** The prompt to show, if any. */
        this.cue = null;
        /** Called as each window at the end lights up. */
        this.onWindow = () => { };
        /** Called when the mill starts turning at the end. */
        this.onMill = () => { };
        /** Called each time the great bell rings at the end. */
        this.onToll = () => { };
        this.x = 0;
        this.y = 0;
        el.width = VIEW_W;
        el.height = VIEW_H;
        const g = el.getContext('2d', { alpha: false });
        if (!g)
            throw new Error('This browser can’t draw the game.');
        this.g = g;
        this.show(level);
    }
    /** Changes level. Follow it with a reset. */
    show(level) {
        this.level = level;
        this.here = this.drawn.get(level.id) ?? { sky: new Sky(level), ground: buildGround(level, this.art), details: new Details(level) };
        this.drawn.set(level.id, this.here);
    }
    /** Jump the camera straight to the player, for a new run or a respawn. */
    snap(run) {
        this.lookX = 0;
        const [x, y] = this.target(run);
        this.camX = x;
        this.camY = y;
        this.sidekick?.place(run.player);
    }
    reset(run) {
        this.bits = [];
        this.labels = [];
        this.flash.clear();
        this.iris = 0;
        this.ending = -1;
        this.snap(run);
    }
    target(run) {
        const p = run.player;
        // The ending looks up at the whole building.
        if (run.phase === 'entering' || run.phase === 'won')
            return [Math.min(this.level.w * TILE - VIEW_W, this.level.gate.x - (this.level.lookBack ?? VIEW_W / 2)), this.level.gate.y - VIEW_H + 24];
        const x = p.x + p.w / 2 - VIEW_W * 0.42 + this.lookX;
        const y = p.y + p.h - VIEW_H * 0.66;
        return [Math.max(0, Math.min(this.level.w * TILE - VIEW_W, x)), Math.max(0, Math.min(this.level.h * TILE - VIEW_H, y))];
    }
    update(run, dt) {
        this.clock += dt;
        const p = run.player;
        if (run.phase === 'entering' || run.phase === 'won') {
            const lit = this.here.details.lit(this.ending);
            const rung = tolls(this.ending);
            const idle = turning(this.ending) <= 0;
            this.ending = Math.max(0, this.ending) + dt;
            const now = this.here.details.lit(this.ending);
            if (now !== lit && now >= 0 && now < this.here.details.windows)
                this.onWindow(now);
            if (this.level.id === 'tower' && run.phase === 'entering' && tolls(this.ending) > rung)
                this.onToll();
            if (this.level.id === 'mill' && run.phase === 'entering' && idle && turning(this.ending) > 0)
                this.onMill();
        }
        this.sidekick?.update(p, dt, run.floes);
        this.lookX += ((p.facing > 0 ? 0 : -44) - this.lookX) * Math.min(1, dt * 2);
        const [tx, ty] = this.target(run);
        const glide = this.ending >= 0 ? 1.8 : 9;
        this.camX += (tx - this.camX) * Math.min(1, dt * glide);
        // Small hops shouldn't rock the view.
        const slack = p.grounded ? 0 : 26;
        const dy = ty - this.camY;
        if (Math.abs(dy) > slack)
            this.camY += (dy - Math.sign(dy) * slack) * Math.min(1, dt * (this.ending >= 0 ? 1.8 : p.grounded ? 5 : 9));
        this.camY = Math.max(0, Math.min(this.level.h * TILE - VIEW_H, this.camY));
        this.iris = Math.max(0, this.iris - dt * 1.6);
        for (const [id, t] of this.flash)
            t <= dt ? this.flash.delete(id) : this.flash.set(id, t - dt);
        for (const b of this.bits) {
            b.vy += b.gravity * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
        }
        this.bits = this.bits.filter((b) => b.life > 0);
        for (const l of this.labels) {
            l.y -= 22 * dt;
            l.life -= dt;
        }
        this.labels = this.labels.filter((l) => l.life > 0);
        for (const b of run.bolts)
            if (b.big || Math.random() < 0.5)
                this.bit(b.x - b.dir * (b.big ? 10 : 5), b.y + (b.big ? (Math.random() - 0.5) * 18 : 0), 8, '#a4dcee', b.big ? 0.5 : 0.3, 0, b.big ? 2 : 1);
    }
    bit(x, y, speed, color, life, gravity = 220, size = 1) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.6);
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.4), color, size, gravity });
    }
    burst(n, x, y, speed, colors, life, gravity = 220, big = 1) {
        if (this.calm)
            n = Math.ceil(n / 3);
        for (let i = 0; i < n; i++)
            this.bit(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8, speed, colors[i % colors.length], life, gravity, 1 + Math.floor(Math.random() * big));
    }
    handle(e, run) {
        const ice = ['#f3f8fa', '#c4ebf5', '#a4dcee', '#579fc7'];
        switch (e.type) {
            case 'jump':
            case 'land':
            case 'mount':
            case 'dismount':
                this.burst(4, e.x, e.y, 26, ['#f3f8fa', '#c4e4ef'], 0.3, 60);
                break;
            case 'cast':
                this.burst(4, e.x, e.y, 30, ['#fff3cf', '#e3cd92'], 0.25, 0);
                break;
            case 'fizzle':
                this.burst(5, e.x, e.y, 34, ice, 0.3, 60);
                break;
            case 'freeze':
                this.burst(12, e.x, e.y, 60, ice, 0.4, 40);
                for (const n of run.enemies)
                    if (Math.abs(n.x + n.w / 2 - e.x) < 1)
                        this.flash.set(n.id, 0.12);
                break;
            case 'charged':
                this.burst(8, e.x, e.y, 46, ['#ffffff', '#a4dcee'], 0.35, 0);
                break;
            case 'blast':
                this.burst(14, e.x, e.y, 70, ice, 0.4, 20);
                break;
            case 'blastEnd':
                this.burst(26, e.x, e.y, 90, ice, 0.6, 160, 3);
                break;
            case 'return':
            case 'thaw':
                this.burst(6, e.x, e.y, 30, ['#a4dcee', '#579fc7'], 0.4);
                break;
            case 'gust':
                this.burst(8, e.x, e.y, 40, ['#ffffff', '#d9f1f8'], 0.4, -120);
                break;
            case 'poof':
                this.burst(22, e.x, e.y, 60, ['#ffffff', '#e6f3f8', '#c4dbea'], 0.6, 20, 3);
                break;
            case 'ring':
                this.burst(8, e.x, e.y, 60, ['#fff0bd', '#e9c36a'], 0.4, 0);
                break;
            case 'smash':
                this.burst(6, e.x, e.y - 10, 30, ice, 0.3, 0);
                break;
            case 'thud':
                this.burst(12, e.x, e.y, 60, ['#f3f8fa', '#c4e4ef'], 0.4, 160, 2);
                break;
            case 'defeat': {
                const fur = { penguin: ['#25313f', '#f3f8fa', '#d2555f'], troll: ['#5f9088', '#96c0ac', '#f3f8fa'], walrus: ['#a8705c', '#d3a68c', '#f3f8fa'], owl: ['#f3f8fa', '#cfd3d6', '#e3cd92'], bear: ['#a26d42', '#74492f', '#f3f8fa'], wolf: ['#dfe9f1', '#9db1c6', '#f3f8fa'], sprite: ['#cbb0f0', '#8a6bc8', '#f3f8fa'], hedgehog: ['#92674b', '#6b4635', '#f3f8fa'] }[e.kind];
                this.burst(e.shattered ? 30 : 16, e.x, e.y, e.shattered ? 120 : 80, e.shattered ? ice : fur, 0.75, 260, 3);
                this.labels.push({ x: e.x, y: e.y - 12, text: `+${e.points}`, life: 0.9 });
                if (!e.points)
                    this.labels.pop();
                break;
            }
            case 'flake':
                this.burst(7, e.x, e.y, 44, ['#ffffff', '#e3cd92', '#a4dcee'], 0.4, 0);
                break;
            case 'hurt':
                this.burst(10, e.x, e.y - 10, 70, ['#d2555f', '#f3f8fa'], 0.4);
                break;
            case 'icicle':
                this.burst(12, e.x, e.y, 70, ice, 0.5, 260, 2);
                break;
            case 'checkpoint':
                this.burst(24, e.x, e.y, 70, ['#fff3cf', '#e3cd92', '#f3f8fa'], 0.8, 40);
                break;
            case 'splash':
                this.burst(26, e.x, e.y, 110, ['#ffffff', '#c4ebf5', '#4b93bf'], 0.6, 300, 2);
                break;
            case 'respawn':
                this.snap(run);
                this.iris = 1;
                break;
            case 'gate':
                this.burst(40, e.x, e.y - 20, 90, ['#fff3cf', '#e3cd92', '#ffffff', '#a4dcee'], 1.2, 30, 2);
        }
    }
    put(s, facing, cx, feet) {
        this.g.drawImage(facing > 0 ? s.right : s.left, Math.round(cx - s.w / 2 - this.x), Math.round(feet - s.h - this.y));
    }
    draw(run) {
        const g = this.g;
        const t = this.clock;
        const X = (this.x = Math.round(this.camX));
        const Y = (this.y = Math.round(this.camY));
        const { sky, ground, details } = this.here;
        const { id } = this.level;
        sky.draw(g, X, Y);
        const gold = run.taken.size === this.level.flakes.length;
        if (this.ending >= 0 && id === 'peak')
            starfall(g, this.calm ? ENDING.windows + 3 : this.ending, gold);
        if (this.ending >= 0 && (id === 'sea' || id === 'tower'))
            daybreak(g, this.calm ? 3 : t, gold && this.ending > ENDING.spiral);
        if (this.ending >= 0 && id === 'mill')
            rainbow(g, Math.min(1, Math.max(0, (this.ending - ENDING.spiral) / 2)), gold);
        if (this.ending >= 0 && id === 'trail')
            aurora(g, this.calm ? 1 : t, Math.min(1, Math.max(0, (this.ending - ENDING.spiral) / 2.6)), gold);
        if (!this.calm)
            this.snowfall(X, Y, 0.45, 17, 20, '#c4e4ef', 1);
        this.water(X, Y);
        g.drawImage(ground, X, Y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
        this.smoke(X, Y);
        details.draw(g, X, Y, t, this.calm);
        if (id === 'mill') {
            millWheel(g, this.level, X, Y, this.ending, t, this.calm);
            drawFalls(g, this.level, run.falls, X, Y, t, this.calm);
            drawWheels(g, this.level, run, X, Y);
        }
        for (const [i, f] of run.floes.entries())
            if (this.level.floes[i].wheel === undefined && f.x < X + VIEW_W && f.x + f.w > X)
                drawFloe(g, f, X, Y);
        drawBells(g, this.level, run.bells, X, Y, t, this.calm);
        drawGreatBell(g, this.level, X, Y, this.ending, this.calm);
        drawKeeper(g, this.level, X, Y, t, this.ending, this.calm);
        for (const w of this.level.winds) {
            drawWind(g, w, run.time, X, Y, t, this.calm);
            if (solidAt(this.level, w.x - 10, w.bottom + 2) && !solidAt(this.level, w.x - 10, w.bottom - 4))
                pinwheel(g, w.x - 10 - X, w.bottom + 1 - Y, blowing(w, run.time), t, this.calm);
        }
        const inView = (x, m = 40) => x > X - m && x < X + VIEW_W + m;
        this.level.checkpoints.forEach((c, i) => {
            if ((c.classic || run.adventure) && inView(c.x))
                this.lantern(c.x, c.y, i <= run.checkpoint);
        });
        const gate = this.level.gate;
        if (this.ending >= 0)
            details.opened(g, X, Y, this.ending, this.calm);
        if (inView(gate.x, 80))
            for (let i = 0; i < 5; i++) {
                const a = t * 0.7 + i * 1.3;
                g.fillStyle = '#ffffff';
                g.fillRect(Math.round(gate.x + Math.sin(a) * 11 - X), Math.round(gate.y - 4 - ((t * 9 + i * 8) % 34) - Y), 1, 1);
            }
        for (const f of this.level.flakes) {
            if (run.taken.has(f.id) || !inView(f.x))
                continue;
            const turn = this.calm ? 0 : [0, 0, 0, 1][Math.floor(t * 5 + f.id * 0.7) % 4];
            this.put(this.art.flake[turn], 1, f.x, f.y + 6 + (this.calm ? 0 : Math.round(Math.sin(t * 2.4 + f.id) * 1.5)));
        }
        for (const i of run.icicles) {
            if (i.state === 'gone' ? i.timer > 0.6 : !inView(i.x))
                continue;
            const shake = i.state === 'shaking' ? (Math.floor(t * 24) % 2 ? 1 : -1) : 0;
            this.put(this.art.icicle, 1, i.x + shake, i.y + 15);
            if (i.state === 'shaking' && Math.random() < 0.2)
                this.bit(i.x, i.y + 2, 12, '#c4ebf5', 0.4);
        }
        for (const e of run.enemies)
            if (e.alive && inView(e.x))
                this.enemy(e);
        const p = run.player;
        g.save();
        if (this.ending >= 0) {
            // Past the doorway they're indoors.
            g.beginPath();
            g.rect(0, 0, gate.x + 13 - X, VIEW_H);
            g.clip();
        }
        // Riding, the animal goes in front so she sits down into its back.
        if (this.sidekick && !p.riding)
            this.companion(this.sidekick);
        if (this.sidekick?.kind === 'kangaroo' && p.riding)
            this.inPouch(run, this.sidekick);
        else {
            this.princess(run);
            if (this.sidekick && p.riding)
                this.companion(this.sidekick);
        }
        g.restore();
        drawMist(g, this.level, X, Y, this.calm ? 0 : t, (x) => cloudColors(this.level, x));
        frontWater(g, this.level, run.floes, X, Y, this.calm ? 0 : t);
        if (this.ending >= 0)
            details.spiral(g, this.art, X, Y, this.ending, run.taken.size, gold);
        if (p.charge > 0.08)
            charging(g, Math.round(p.x + p.w / 2 + p.facing * 13 - X), Math.round(p.y + 8 - Y), p.charge / BLAST.charge, this.calm ? 0 : t);
        for (const b of run.bolts) {
            if (b.big) {
                g.drawImage(this.art.blast[this.calm ? 0 : Math.floor(t * 14) % 2], Math.round(b.x) - 11 - X, Math.round(b.y) - 11 - Y);
                continue;
            }
            const s = this.art.bolt[Math.floor(t * 16) % 2];
            g.drawImage(s.right, Math.round(b.x - s.w / 2 - X), Math.round(b.y - s.h / 2 - Y));
        }
        for (const b of this.bits) {
            g.fillStyle = b.color;
            g.fillRect(Math.round(b.x - X), Math.round(b.y - Y), b.size, b.size);
        }
        for (const l of this.labels)
            this.number(l.text, Math.round(l.x - X), Math.round(l.y - Y));
        if (!this.calm)
            this.snowfall(X, Y, 1.15, 12, 34, '#ffffff', 2);
        if (this.cue)
            drawCue(g, this.art, this.cue, run, X, Y, t, this.mode, this.calm);
        if (this.iris > 0) {
            const n = Math.min(16, Math.round(this.iris * 16));
            g.drawImage(dither(n), 0, 0);
        }
    }
    /** The title art above whatever the camera is showing. */
    drawTitle() {
        const l = this.art.logo;
        this.g.drawImage(l, Math.round((VIEW_W - l.width) / 2), 22);
    }
    number(text, cx, y) {
        const g = this.g;
        const x = Math.round(cx - text.length * 2);
        for (const pass of [0, 1]) {
            let px = x;
            for (const ch of text) {
                [...DIGITS[ch]].forEach((row, r) => {
                    for (let c = 0; c < 3; c++) {
                        if (!(Number(row) & (4 >> c)))
                            continue;
                        g.fillStyle = pass ? '#fff3cf' : '#141d31';
                        if (pass)
                            g.fillRect(px + c, y + r, 1, 1);
                        else
                            g.fillRect(px + c - 1, y + r - 1, 3, 3);
                    }
                });
                px += 4;
            }
        }
    }
    snowfall(X, Y, depth, n, speed, color, big) {
        const g = this.g;
        const cave = this.level.cave;
        g.fillStyle = color;
        for (let i = 0; i < n; i++) {
            const drift = Math.sin(this.clock * 0.8 + i) * 8;
            const sx = (((hash(i, 21) * 400 + drift - X * depth) % 360) + 360) % 360 - 20;
            const sy = (((hash(i, 22) * 220 + this.clock * speed * (0.7 + hash(i, 23) * 0.6) - Y * depth) % 200) + 200) % 200 - 10;
            if (sx + X > cave.x && sx + X < cave.x + cave.w && sy + Y > (cave.y ?? 0))
                continue; // no snow indoors
            const size = hash(i, 24) > 0.8 ? big : 1;
            g.fillRect(Math.round(sx), Math.round(sy), size, size);
        }
    }
    water(X, Y) {
        const g = this.g;
        for (const w of this.level.water) {
            const l = Math.max(0, w.x - X);
            const r = Math.min(VIEW_W, w.x + w.w - X);
            if (r <= l)
                continue;
            const top = (w.y ?? 15 * TILE + 6) - Y;
            g.fillStyle = '#23507c';
            g.fillRect(l, top, r - l, VIEW_H);
            for (let sx = Math.floor(l); sx < r; sx++) {
                const wx = sx + X;
                const y = top + Math.round(Math.sin(wx / 7 + this.clock * 2) * 1.2);
                g.fillStyle = '#c4ebf5';
                g.fillRect(sx, y, 1, 1);
                g.fillStyle = '#4b93bf';
                g.fillRect(sx, y + 1, 1, 3);
                if ((wx + Math.floor(this.clock * 6)) % 19 < 6)
                    g.fillRect(sx, top + 12, 1, 1);
                if ((wx + 9 - Math.floor(this.clock * 4)) % 23 < 5)
                    g.fillRect(sx, top + 21, 1, 1);
            }
        }
    }
    smoke(X, Y) {
        const h = this.level.hut;
        if (!h || h.x < X - 100 || h.x > X + VIEW_W + 40)
            return;
        for (let i = 0; i < 5; i++) {
            const life = (this.clock * 0.35 + i / 5) % 1;
            const s = 2 + Math.floor(life * 4);
            this.g.fillStyle = life > 0.6 ? '#3b5674' : '#55718f';
            this.g.fillRect(Math.round(h.x + 50 + Math.sin(life * 5 + i) * 3 + life * 9 - X), Math.round(h.y - 64 - life * 34 - Y), s, s);
        }
    }
    lantern(x, y, lit) {
        const g = this.g;
        const sx = Math.round(x - this.x);
        const sy = Math.round(y - this.y);
        if (lit) {
            const r = 20 + Math.round(Math.sin(this.clock * 7) * 1.2);
            g.fillStyle = '#e3cd92';
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    const d = Math.hypot(dx, dy) / r;
                    if (d < 1 && ((dx + dy) & 1) === 0 && (dx & 1) === 0 && hash(dx, dy) > d)
                        g.fillRect(sx + dx, sy - 26 + dy, 1, 1);
                }
        }
        g.fillStyle = '#141d31';
        g.fillRect(sx - 2, sy - 22, 5, 23);
        g.fillStyle = '#7a5140';
        g.fillRect(sx - 1, sy - 22, 3, 22);
        g.fillStyle = '#f3f8fa';
        g.fillRect(sx - 4, sy - 2, 9, 3);
        this.put(lit ? this.art.lanternOn : this.art.lanternOff, 1, x + 1, y - 20);
    }
    enemy(e) {
        const set = this.art[e.kind];
        const cx = e.x + e.w / 2;
        const feet = e.y + e.h + 1;
        // Flickers into place before it can touch her.
        if (e.arriving > 0 && Math.floor(e.arriving * 10) % 2)
            return;
        if (this.flash.has(e.id))
            return this.put(set.white[0], e.facing, cx, feet);
        if (e.frozen > 0) {
            // The shell flickers and shivers before it gives way.
            const thaw = isThawing(e);
            const blink = thaw && Math.floor(e.frozen * 12) % 2 === 0;
            return this.put(blink ? set.walk[0] : set.frozen, e.facing, cx + (thaw && !this.calm ? (Math.floor(e.frozen * 20) % 2) : 0), feet + (blink ? 0 : 1));
        }
        const step = Math.floor(e.stride / 6) % 2;
        let s = set.walk[step];
        let dx = 0;
        if (e.kind === 'penguin' && e.mode === 'slide')
            s = set.extra.slide;
        if (e.kind === 'owl') {
            s = e.mode === 'charge' ? set.extra.dive : set.walk[Math.floor(this.clock * (this.calm ? 3 : 7) + e.id) % 2];
            if (!(e.mode === 'warn'))
                return this.put(s, e.facing, cx, feet + 1);
        }
        if (e.kind === 'sprite')
            s = set.walk[Math.floor(this.clock * 5) % 2];
        if (e.kind === 'wolf' && !e.grounded)
            s = set.extra.leap;
        if (e.kind === 'wolf' && e.mode === 'warn')
            s = set.extra.crouch;
        if (e.kind === 'walrus' && e.mode === 'charge')
            s = set.extra.slide;
        if (e.kind === 'hedgehog' && e.mode === 'warn')
            s = set.extra.ball;
        if (e.kind === 'hedgehog' && e.mode === 'charge')
            s = Math.floor(e.stride / 7) % 2 ? set.extra.ball : set.extra.roll;
        if ((e.kind === 'bear' || e.kind === 'walrus') && e.mode === 'warn')
            s = set.extra.up;
        if (e.mode === 'warn') {
            dx = this.calm ? 0 : Math.floor(this.clock * 20) % 2;
            mark(this.g, Math.round(cx - this.x), Math.round(e.y - this.y) - 13);
        }
        if (e.kind === 'sprite') {
            const turning = spriteTurning(e);
            if (turning && Math.floor(this.clock * 10) % 2)
                s = set.white[0];
            for (let i = 0; i < 3; i++) {
                const a = this.clock * 2 + i * 2.1;
                this.g.fillStyle = turning ? '#ffffff' : '#cbb0f0';
                this.g.fillRect(Math.round(cx + Math.cos(a) * 12 - this.x), Math.round(e.y + 6 + Math.sin(a) * 9 - this.y), 1, 1);
            }
        }
        this.put(s, e.facing, cx + dx, feet);
    }
    companion(s) {
        const set = this.art[s.kind];
        if (s.flip > 0 && !this.calm)
            return this.backflip(s.flies ? set.run[0] : set.air, s);
        if (s.flies)
            return this.put(set.run[Math.floor(this.clock * (this.calm ? 3 : 9)) % 2], s.facing, s.x, s.feet + (this.calm ? 0 : Math.round(Math.sin(this.clock * 3) * 2)));
        if (s.kind === 'kangaroo') {
            const { pic, up } = this.hop(s);
            return this.put(pic, s.facing, s.x, s.feet + 1 - up);
        }
        const wag = this.calm ? 0 : Math.floor(this.clock * 7) % 2;
        let pic = set.stand[wag];
        if (!s.grounded)
            pic = set.air;
        else if (s.moving)
            pic = set.run[Math.floor(s.stride / 7) % 2];
        else if (s.idle > 1.2)
            pic = set.sit[this.calm ? 0 : Math.floor(this.clock * 4) % 2];
        this.put(pic, s.facing, s.x, s.feet + 1);
    }
    /** A kangaroo doesn't walk. It goes along in small hops, which are only for show. */
    hop(s) {
        const set = this.art.kangaroo;
        if (!s.grounded)
            return { pic: set.air, up: 0 };
        if (!s.moving)
            return { pic: set.stand[this.calm ? 0 : Math.floor(this.clock * 1.6) % 2], up: 0 };
        const along = (s.stride / 30) % 1;
        if (this.calm)
            return { pic: along < 0.5 ? set.run[0] : set.stand[0], up: 0 };
        return { pic: set.run[along < 0.2 || along > 0.85 ? 0 : 1], up: Math.round(Math.sin(along * Math.PI) * 5) };
    }
    /** The princess between the kangaroo and the front of its pouch. */
    inPouch(run, s) {
        const p = run.player;
        const { pic, up } = this.hop(s);
        const her = (this.frostCrown ? this.art.princessFrost : this.art.princess).pouch;
        const feet = s.feet + 1 - up;
        // Breathing in, the kangaroo's standing picture drops a pixel and she goes with it.
        const sunk = pic === this.art.kangaroo.stand[1] ? 1 : 0;
        this.put(pic, s.facing, s.x, feet);
        if (!(p.invulnerable > 0 && run.phase === 'running' && Math.floor(p.invulnerable * 14) % 2))
            this.put(p.casting > 0 ? her.cast : p.grounded ? her.rest : her.up, s.facing, s.x, feet + sunk);
        this.put(this.art.pouch, s.facing, s.x, feet);
    }
    /** Head over heels in eighths of a turn, which keeps the pixels looking like pixels. */
    backflip(pic, s) {
        const g = this.g;
        g.save();
        g.imageSmoothingEnabled = false;
        g.translate(Math.round(s.x - this.x), Math.round(s.feet + 1 - pic.h / 2 - this.y));
        g.rotate((-s.facing * Math.floor(s.flip * 8) * Math.PI) / 4);
        g.drawImage(s.facing > 0 ? pic.right : pic.left, -Math.round(pic.w / 2), -Math.round(pic.h / 2));
        g.restore();
    }
    princess(run) {
        const p = run.player;
        const a = this.frostCrown ? this.art.princessFrost : this.art.princess;
        // A faint reflection when she's on the ice.
        if (p.grounded && !p.perched && p.floe < 0 && this.here.details.iceAt(p.x + p.w / 2, p.y + p.h))
            this.reflect(a.idle[0], p.facing, p.x + p.w / 2 + p.facing * 3, p.y + p.h);
        if (p.invulnerable > 0 && run.phase === 'running' && Math.floor(p.invulnerable * 14) % 2)
            return;
        let s;
        const moving = Math.abs(p.vx) > 8;
        if (run.phase === 'down' || run.phase === 'over' || p.stunned > 0)
            s = a.hurt;
        else if (p.smash > 0)
            s = a.smash;
        else if (!p.grounded)
            s = p.casting > 0 ? a.castAir : p.vy < 20 ? a.jump : a.fall;
        else if (moving && !(p.riding && this.sidekick && !this.sidekick.flies))
            s = (p.casting > 0 ? a.castRun : a.run)[Math.floor(p.stride / 7) % 6];
        else
            s = p.casting > 0 ? a.cast : a.idle[Math.floor(this.clock * 1.6) % 2];
        // The wand sticks out in front, so the sprite's middle isn't hers.
        const seat = p.riding && this.sidekick ? SEAT[this.sidekick.kind] + (moving && p.grounded && !this.calm ? Math.floor(p.stride / 7) % 2 : 0) : 0;
        this.put(s, p.facing, p.x + p.w / 2 + p.facing * (seat ? 1 : 3), p.y + p.h + 1 - seat);
    }
    reflect(s, facing, cx, y) {
        const g = this.g;
        g.save();
        g.globalAlpha = 0.28;
        g.beginPath();
        g.rect(0, Math.round(y - this.y) + 2, VIEW_W, 24);
        g.clip();
        g.translate(Math.round(cx - s.w / 2 - this.x), Math.round(y - this.y) + s.h);
        g.scale(1, -1);
        g.drawImage(facing > 0 ? s.right : s.left, 0, 0);
        g.restore();
    }
    /** A small picture of a sprite, for the page around the game. */
    static picture(s, scale) {
        const [c, g] = canvas(s.w * scale, s.h * scale);
        g.imageSmoothingEnabled = false;
        g.drawImage(s.right, 0, 0, c.width, c.height);
        return c;
    }
}
