// The small prompts along the trail. One shows at a time, and each goes away
// for good once she has done what it asks.
import { TILE, WAND } from './config.js';
import { button, mark } from './demos.js';
const centre = (b) => b.x + b.w / 2;
export class Cues {
    constructor() {
        this.now = null;
        this.done = new Set();
    }
    /** Call after every step, before the run's events are cleared. */
    update(run) {
        const { level, player: p } = run;
        // Past the first level, only the first bell and the first waterfall need a prompt.
        if (!level.lessons)
            return level.falls.length ? this.waterfall(run) : this.bell(run);
        const { step, penguin, flake, icicle, ride } = level.lessons;
        const x = centre(p);
        const feet = p.y + p.h;
        if (Math.abs(x - level.start.x) > 24)
            this.done.add('move');
        if (p.grounded && x > step.x && feet <= step.y)
            this.done.add('jump');
        if (run.taken.has(flake))
            this.done.add('climb');
        if (!run.pet || p.riding || x > ride.to)
            this.done.add('ride');
        for (const e of run.events) {
            if (e.type === 'freeze')
                this.done.add('freeze');
            if (e.type === 'defeat' && e.shattered)
                this.done.add('shatter');
        }
        const ice = run.icicles[icicle];
        if (ice.state === 'falling' || ice.state === 'gone' || x > ice.x + 24)
            this.done.add('icicle');
        this.now = run.phase === 'running' ? this.pick(run, x, feet, run.enemies[penguin], ice.x) : null;
    }
    /** Shows when a spell cast right now would hit the first bell. */
    bell(run) {
        const b = run.bells[0];
        if (!b)
            return;
        const p = run.player;
        const away = (centre(b) - centre(p)) * p.facing;
        if (run.events.some((e) => e.type === 'freeze' && e.kind === 'bell') || centre(p) > run.level.bells[0].x + 90)
            this.done.add('bell');
        this.now = run.phase === 'running' && !this.done.has('bell') && away > 0 && away < WAND.range ? 'bell' : null;
    }
    /** Shows when a spell cast right now would hit the first waterfall. */
    waterfall(run) {
        const f = run.level.falls[0];
        const p = run.player;
        const away = f.x - centre(p);
        if (run.falls[0] > 0 || centre(p) > f.x + f.w + TILE)
            this.done.add('fall');
        this.now = run.phase === 'running' && !this.done.has('fall') && p.facing > 0 && away > -f.w && away < WAND.range ? 'fall' : null;
    }
    pick(run, x, feet, penguin, iceX) {
        const has = (c) => this.done.has(c);
        const { step, ride } = run.level.lessons;
        const p = run.player;
        if (!has('move'))
            return 'move';
        if (!has('jump') && x > step.x - 60 && x < step.x + 4)
            return 'jump';
        const climbing = !has('climb') && penguin.alive && Math.abs(centre(penguin) - x) < 110;
        if (climbing && penguin.frozen > 0)
            return 'climb';
        // Only when a spell cast right now would land.
        const ahead = (e) => e.alive && !e.arriving && (centre(e) - x) * p.facing > 0 && Math.abs(centre(e) - x) < WAND.range && Math.abs(e.y + e.h - feet) < 10;
        if ((!has('freeze') || (climbing && !p.perched)) && run.enemies.some((e) => e.frozen <= 0 && ahead(e) && (!has('freeze') ? true : e === penguin)))
            return 'freeze';
        // The first penguin is a step, so breaking one waits for the next.
        if (!has('shatter') && run.enemies.some((e) => e !== penguin && e.frozen > 0 && ahead(e)))
            return 'shatter';
        if (!has('ride') && x > ride.from)
            return 'ride';
        if (!has('icicle') && x > iceX - 76)
            return 'icicle';
        return null;
    }
}
/** A dotted path in level coordinates, with one bright dot moving along it. */
function hop(g, X, Y, from, to, rise, t, calm) {
    const n = Math.max(5, Math.round((Math.hypot(to[0] - from[0], to[1] - from[1]) + rise) / 6));
    const lit = calm ? -1 : Math.floor(t * 9) % (n + 4);
    for (let i = 0; i <= n; i++) {
        const k = i / n;
        const x = Math.round(from[0] + (to[0] - from[0]) * k - X);
        const y = Math.round(from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * rise - Y);
        g.fillStyle = '#141d31';
        g.fillRect(x - 1, y - 1, 4, 4);
        g.fillStyle = i === lit ? '#ffffff' : '#ffe08a';
        g.fillRect(x, y, 2, 2);
    }
}
/** Draws the prompt over her head, and the path to jump when there is one. */
export function drawCue(g, art, cue, run, X, Y, t, mode, calm) {
    const p = run.player;
    const { step, penguin, flake } = run.level.lessons ?? { step: { x: 0, y: 0 }, penguin: 0, flake: 0 };
    if (cue === 'jump')
        hop(g, X, Y, [step.x - 20, step.y + TILE - 9], [step.x + 12, step.y - 9], 20, t, calm);
    if (cue === 'climb') {
        const e = run.enemies[penguin];
        const f = run.level.flakes.find((s) => s.id === flake);
        const cx = centre(e);
        const side = centre(p) < cx ? -1 : 1;
        if (!p.perched && p.y + p.h > e.y + 4)
            hop(g, X, Y, [cx + side * 30, e.y + e.h - 9], [cx, e.y - 6], 16, t, calm);
        else
            hop(g, X, Y, [cx, e.y - 24], [f.x - Math.sign(f.x - cx) * 9, f.y + 6], 4, t, calm);
    }
    const pad = mode === 'pad';
    const w = cue === 'move' ? (pad ? 21 : 33) : cue === 'icicle' ? 25 : cue === 'shatter' || cue === 'ride' ? 37 : pad ? 21 : mode === 'touch' ? 27 : cue === 'jump' || cue === 'climb' ? 31 : 19;
    const h = 17;
    const cx = Math.round(centre(p) - X);
    const left = Math.max(3, Math.min(317 - w, Math.round(cx - w / 2)));
    const top = Math.max(22, Math.round(p.y - Y) - 28);
    g.fillStyle = '#141d31';
    g.fillRect(left - 2, top - 2, w + 4, h + 4);
    for (let i = 0; i < 4; i++)
        g.fillRect(cx - 4 + i, top + h + 2 + i, 9 - i * 2, 1);
    g.fillStyle = '#a4dcee';
    g.fillRect(left - 1, top - 1, w + 2, h + 2);
    g.fillStyle = '#182b46';
    g.fillRect(left, top, w, h);
    const mid = left + Math.floor(w / 2);
    const down = !calm && t % 1.4 < 0.35;
    switch (cue) {
        case 'move':
            if (pad)
                return button(g, mode, 'right', mid, top + 3, down);
            button(g, mode, 'left', mid - 7, top + 3, false);
            return button(g, mode, 'right', mid + 8, top + 3, down);
        case 'jump':
        case 'climb':
            return button(g, mode, 'jump', mid, top + 3, down);
        case 'freeze':
        case 'bell':
        case 'fall':
            return button(g, mode, 'wand', mid, top + 3, down);
        case 'shatter': {
            button(g, mode, 'wand', left + (mode === 'touch' ? 12 : 9), top + 3, down);
            // Ice coming apart.
            const ex = left + w - 8;
            for (const [dx, dy, s] of [[-4, -4, 3], [1, -5, 3], [-5, 1, 2], [0, 0, 3], [4, 1, 2], [-2, 4, 2], [3, 5, 1]]) {
                g.fillStyle = s === 3 ? '#a4dcee' : '#f3f8fa';
                g.fillRect(ex + dx - 1, top + 8 + dy - 1, s, s);
            }
            return;
        }
        case 'ride': {
            button(g, mode, 'ride', left + (mode === 'touch' ? 12 : 9), top + 3, down);
            // A paw print.
            const px = left + w - 9;
            g.fillStyle = '#ffe08a';
            for (const [dx, dy, pw, ph] of [[-2, 1, 5, 4], [-1, 0, 3, 1], [-5, -1, 2, 2], [-2, -4, 2, 3], [1, -4, 2, 3], [4, -1, 2, 2]])
                g.fillRect(px + dx, top + 8 + dy, pw, ph);
            return;
        }
        case 'icicle':
            g.drawImage(art.icicle.right, left + 4, top + 1);
            return mark(g, left + 18, top + 4);
    }
}
