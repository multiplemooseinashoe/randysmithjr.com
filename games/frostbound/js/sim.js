import { ADVENTURE, ARRIVE, BELL, BLAST, ENDING, FALL, PLAYER, RETURN_AFTER, SCORE, TILE, WAND, WHEEL } from './config.js';
import { createEnemy, stepEnemy } from './enemies.js';
import { bellAt, boardAt } from './level.js';
import { blowing } from './peak.js';
import { floorAt, overlaps, solidAt } from './physics.js';
import { createPlayer, stepPlayer } from './player.js';
/** What a spell has to touch to freeze a bell. It reaches below the bell, so one on its way up can still be hit from the ground. */
const target = (b) => ({ x: b.x - 3, y: b.y, w: b.w + 6, h: b.h + 10 });
/** A waterfall is easy to hit: anywhere from its spout to the ground will do. */
const curtain = (f) => ({ x: f.x, y: f.top, w: f.w, h: f.bottom - f.top });
/** One run of the level. It knows nothing about the screen, the clock or the page. */
export class Run {
    constructor(level, mode = 'classic') {
        this.level = level;
        this.mode = mode;
        this.bolts = [];
        this.taken = new Set();
        this.score = 0;
        this.time = 0;
        this.phase = 'running';
        this.phaseTime = 0;
        /** Which lantern is lit, or -1. */
        this.checkpoint = -1;
        this.bonuses = null;
        this.events = [];
        /** Whether a sidekick came along, so there's something to ride. */
        this.pet = false;
        /** Remembers a wand press that came a moment before the cooldown ended. */
        this.wish = 0;
        /** Whether she was already standing on something frozen. */
        this.onBell = false;
        this.onStairs = false;
        /** Seconds since the wind last had her, so stepping in and out is one gust. */
        this.lull = 9;
        this.player = createPlayer(level.start.x, level.start.y);
        this.enemies = level.enemies.map(createEnemy);
        this.icicles = level.icicles.map((i) => ({ x: i.x, top: i.y, y: i.y, vy: 0, state: 'hanging', timer: 0 }));
        this.floes = level.floes.map((f) => ({ x: f.x, w: f.w, y: 0, phase: f.start * Math.PI * 2, dip: 0 }));
        this.falls = level.falls.map(() => 0);
        this.wheels = level.wheels.map(() => 0);
        this.stepFloes(0);
        this.bells = level.bells.map((b) => {
            const phase = b.start * Math.PI * 2;
            return { ...bellAt(b, phase), phase, frozen: 0, ringing: 0 };
        });
    }
    get adventure() {
        return this.mode === 'adventure';
    }
    get finished() {
        return this.phase === 'over' || this.phase === 'won';
    }
    step(c, dt) {
        const p = this.player;
        this.phaseTime += dt;
        if (this.finished)
            return;
        this.thaw(dt);
        this.stepFloes(this.adventure ? dt * ADVENTURE.enemySpeed : dt);
        this.stepBells(dt);
        if (this.phase === 'down') {
            if (this.phaseTime > 1.1)
                this.phase = 'over';
            return;
        }
        if (this.phase === 'entering') {
            // The gate swings open and she walks in by herself, on past the arch so her sidekick makes it too.
            const right = this.phaseTime > ENDING.walk && p.x < this.level.gate.x + 52;
            stepPlayer(this.level, p, { left: false, right, jump: false, jumpPressed: false, wandPressed: false }, dt);
            const skip = this.phaseTime > ENDING.windows && c.jumpPressed;
            if (skip || this.phaseTime > ENDING.total)
                this.phase = 'won';
            return;
        }
        this.time += dt;
        if (c.ridePressed)
            this.ride();
        if (c.downPressed)
            this.smash(dt);
        this.feelWind(dt);
        const feetBefore = p.y + p.h;
        const moved = stepPlayer(this.level, p, c, dt);
        if (moved)
            this.emit(moved);
        // One press, one spell: holding the button down can't break what it just froze.
        if (c.wandPressed)
            this.wish = 0.15;
        this.wish -= dt;
        if (this.wish > 0 && p.cooldown <= 0 && p.stunned <= 0)
            this.cast();
        this.charge(c, dt);
        for (const e of this.enemies) {
            if (!e.alive) {
                this.bringBack(e, dt);
                continue;
            }
            const wasFrozen = e.frozen > 0;
            stepEnemy(this.level, e, p, dt, this.adventure ? ADVENTURE.enemySpeed : 1);
            if (wasFrozen && e.frozen <= 0)
                this.events.push({ type: 'thaw', x: e.x + e.w / 2, y: e.y + e.h / 2 });
        }
        this.board(feetBefore);
        if (p.smash > 0 && p.grounded) {
            p.smash = 0;
            this.events.push({ type: 'thud', x: p.x + p.w / 2, y: p.y + p.h });
        }
        this.perch(feetBefore);
        this.touchBells(feetBefore);
        this.climb(feetBefore);
        this.touchEnemies(feetBefore);
        this.stepBolts(dt);
        this.stepIcicles(this.adventure ? dt * ADVENTURE.enemySpeed : dt);
        this.collect();
        this.level.checkpoints.forEach((at, i) => {
            if (i <= this.checkpoint || !(at.classic || this.adventure) || Math.abs(p.x + p.w / 2 - at.x) > 14)
                return;
            this.checkpoint = i;
            this.events.push({ type: 'checkpoint', x: at.x, y: at.y - 24 });
        });
        if (this.level.sea !== null && p.y > this.level.sea) {
            this.events.push({ type: 'splash', x: p.x + p.w / 2, y: this.level.sea });
            this.fall();
        }
        else if (this.level.water.some((w) => w.y !== undefined && p.x + p.w > w.x && p.x < w.x + w.w && p.y > w.y)) {
            this.events.push({ type: 'splash', x: p.x + p.w / 2, y: p.y });
            this.fall();
        }
        else if (this.level.mist.some((m) => p.x + p.w > m.x && p.x < m.x + m.w && p.y > m.y)) {
            this.events.push({ type: 'poof', x: p.x + p.w / 2, y: p.y });
            this.fall();
        }
        else if (p.y > this.level.h * TILE + 8)
            this.fall();
        if (this.phase === 'running' && p.grounded && p.x + p.w / 2 > this.level.gate.x - 44)
            this.finish();
    }
    feelWind(dt) {
        const p = this.player;
        const mid = p.x + p.w / 2;
        const feet = p.y + p.h;
        const w = this.level.winds.find((w) => mid > w.x && mid < w.x + w.w && feet > w.top - 10 && feet < w.bottom + 8 && blowing(w, this.time) === 1);
        p.wind = w ? w.top : null;
        if (w && this.lull > 0.5)
            this.events.push({ type: 'gust', x: mid, y: feet });
        this.lull = w ? 0 : this.lull + dt;
    }
    emit(type) {
        this.events.push({ type, x: this.player.x + this.player.w / 2, y: this.player.y + this.player.h });
    }
    cast() {
        const p = this.player;
        this.wish = 0;
        p.cooldown = WAND.cooldown;
        p.casting = 0.2;
        const bolt = { x: p.x + p.w / 2 + p.facing * 8, y: p.y + 9, dir: p.facing, travelled: 0, big: false };
        this.bolts.push(bolt);
        this.events.push({ type: 'cast', x: bolt.x, y: bolt.y });
    }
    /** She can get on when she's standing, and off at any time. */
    ride() {
        const p = this.player;
        if (p.stunned > 0 || (!p.riding && !(this.pet && p.grounded)))
            return;
        p.riding = !p.riding;
        this.events.push({ type: p.riding ? 'mount' : 'dismount', x: p.x + p.w / 2, y: p.y + p.h });
    }
    /** Only from the air. Until she lands she can't steer. */
    smash(dt) {
        const p = this.player;
        if (p.grounded || p.smash > 0 || p.stunned > 0)
            return;
        p.smash = dt;
        p.jumping = false;
        p.coyote = 0;
        this.events.push({ type: 'smash', x: p.x + p.w / 2, y: p.y + p.h });
    }
    /** Builds up while its button is held and goes off when she lets go. The wand works as usual meanwhile. */
    charge(c, dt) {
        const p = this.player;
        if (p.stunned > 0)
            p.charge = 0;
        else if (c.blast) {
            const before = p.charge;
            p.charge += dt;
            if (before < BLAST.charge && p.charge >= BLAST.charge)
                this.events.push({ type: 'charged', x: p.x + p.w / 2, y: p.y + 9 });
        }
        else if (p.charge > 0) {
            if (p.charge >= BLAST.charge)
                this.blast();
            p.charge = 0;
        }
    }
    blast() {
        const p = this.player;
        p.casting = 0.3;
        const bolt = { x: p.x + p.w / 2 + p.facing * 10, y: p.y + 9, dir: p.facing, travelled: 0, big: true };
        this.bolts.push(bolt);
        this.events.push({ type: 'blast', x: bolt.x, y: bolt.y });
    }
    /** Freezes everything it touches for longer, and carries on through. */
    stepBlast(b) {
        const box = { x: b.x - BLAST.size / 2, y: b.y - BLAST.size / 2, w: BLAST.size, h: BLAST.size };
        for (const e of this.enemies) {
            if (!e.alive || !overlaps(box, e) || e.frozen > BLAST.freeze - 0.5)
                continue;
            e.frozen = BLAST.freeze;
            e.arriving = 0;
            this.events.push({ type: 'freeze', x: e.x + e.w / 2, y: e.y + e.h / 2, kind: e.kind });
        }
        for (const l of this.bells)
            if (overlaps(box, target(l)) && l.frozen <= BELL.blast - 0.5)
                this.freezeBell(l, BELL.blast);
        this.freezeWater(box, FALL.blast, WHEEL.blast);
        if (b.travelled < BLAST.range && !solidAt(this.level, b.x, b.y))
            return true;
        this.events.push({ type: 'blastEnd', x: b.x, y: b.y });
        return false;
    }
    stepBolts(dt) {
        this.bolts = this.bolts.filter((b) => {
            const move = (b.big ? BLAST.speed : WAND.speed) * dt;
            b.x += b.dir * move;
            b.travelled += move;
            if (b.big)
                return this.stepBlast(b);
            const box = { x: b.x - 4, y: b.y - 4, w: 8, h: 8 };
            for (const e of this.enemies) {
                if (!e.alive || !overlaps(box, e))
                    continue;
                if (e.frozen > 0)
                    this.defeat(e, true);
                else {
                    e.frozen = WAND.freeze;
                    e.arriving = 0;
                    this.events.push({ type: 'freeze', x: e.x + e.w / 2, y: e.y + e.h / 2, kind: e.kind });
                }
                return false;
            }
            const bell = this.bells.find((l) => overlaps(box, target(l)));
            if (bell) {
                this.freezeBell(bell, BELL.freeze);
                return false;
            }
            if (this.freezeWater(box, FALL.freeze, WHEEL.freeze))
                return false;
            if (solidAt(this.level, b.x, b.y) || b.travelled >= WAND.range) {
                this.events.push({ type: 'fizzle', x: b.x, y: b.y });
                return false;
            }
            return true;
        });
    }
    /** Freezes any waterfall or wheel a spell touches, or keeps it frozen for longer. */
    freezeWater(box, fall, wheel) {
        let hit = false;
        const freeze = (left, i, seconds, kind) => {
            hit = true;
            // A blast touches it for many steps, but that's one freeze.
            if (left[i] > seconds - 0.5)
                return;
            left[i] = seconds;
            this.events.push({ type: 'freeze', x: box.x + box.w / 2, y: box.y + box.h / 2, kind });
        };
        this.level.falls.forEach((f, i) => overlaps(box, curtain(f)) && freeze(this.falls, i, fall, 'fall'));
        this.level.wheels.forEach((w, i) => Math.hypot(box.x + box.w / 2 - w.x, box.y + box.h / 2 - w.y) < WHEEL.r + 6 && freeze(this.wheels, i, wheel, 'wheel'));
        return hit;
    }
    thaw(dt) {
        const melt = (left, at) => left.forEach((s, i) => {
            if (s <= 0)
                return;
            left[i] = Math.max(0, s - dt);
            if (left[i] <= 0)
                this.events.push({ type: 'thaw', ...at(i) });
        });
        melt(this.falls, (i) => ({ x: this.level.falls[i].x + this.level.falls[i].w / 2, y: this.level.falls[i].steps[0].y }));
        melt(this.wheels, (i) => ({ x: this.level.wheels[i].x, y: this.level.wheels[i].y }));
    }
    /** A frozen waterfall is a flight of stairs. Like logs, they only stop her from above. */
    climb(feetBefore) {
        const p = this.player;
        const was = this.onStairs;
        this.onStairs = false;
        if (p.vy < 0 || p.grounded)
            return;
        for (const [i, f] of this.level.falls.entries()) {
            if (this.falls[i] <= 0)
                continue;
            const s = f.steps.find((s) => p.x + p.w > s.x && p.x < s.x + s.w && feetBefore <= s.y + 3 && p.y + p.h >= s.y);
            if (!s)
                continue;
            if (p.smash > 0)
                this.events.push({ type: 'thud', x: p.x + p.w / 2, y: s.y });
            else if (!was)
                this.emit('land');
            Object.assign(p, { y: s.y - p.h, vy: 0, smash: 0, grounded: true, perched: true, onIce: false });
            this.onStairs = true;
            return;
        }
    }
    /** The blocks rise and sink, and take whoever is on them along. */
    stepFloes(dt) {
        const p = this.player;
        this.floes.forEach((f, i) => {
            const { y, rise, period, wheel } = this.level.floes[i];
            if (wheel !== undefined)
                return this.turn(f, i, wheel, this.wheels[wheel] > 0 ? 0 : dt);
            f.phase += (dt * Math.PI * 2) / period;
            f.dip += ((p.floe === i ? 3 : 0) - f.dip) * Math.min(1, dt * 8);
            f.y = y + Math.sin(f.phase) * rise + f.dip;
            if (p.floe === i)
                p.y = f.y - p.h;
        });
    }
    /** A wheel's boards go round and stay level, and carry her sideways too. */
    turn(f, i, wheel, dt) {
        const p = this.player;
        const was = f.x;
        f.phase += (dt * Math.PI * 2) / this.level.floes[i].period;
        Object.assign(f, boardAt(this.level.wheels[wheel], f.phase));
        if (p.floe !== i)
            return;
        p.y = f.y - p.h;
        const x = p.x + f.x - was;
        if (![x, x + p.w].some((at) => [p.y + 2, p.y + p.h - 2].some((y) => solidAt(this.level, at, y))))
            p.x = x;
    }
    /** Lands her on a floating block, or keeps her on it. Like a log, it only stops her from above. */
    board(feetBefore) {
        const p = this.player;
        const was = p.floe;
        p.floe = -1;
        if (p.vy < 0 || p.grounded)
            return;
        const at = this.floes.findIndex((f, i) => p.x + p.w > f.x && p.x < f.x + f.w && (i === was || (feetBefore <= f.y + 3 && p.y + p.h >= f.y)));
        if (at < 0)
            return;
        if (was < 0)
            this.emit('land');
        p.floe = at;
        p.y = this.floes[at].y - p.h;
        p.vy = 0;
        p.grounded = true;
        // There's snow on top, so she doesn't slide.
        p.onIce = false;
    }
    /** They swing on their ropes. A frozen one stops where it is. */
    stepBells(dt) {
        this.bells.forEach((b, i) => {
            b.ringing = Math.max(0, b.ringing - dt);
            if (b.frozen > 0) {
                b.frozen = Math.max(0, b.frozen - dt);
                if (b.frozen <= 0)
                    this.events.push({ type: 'thaw', x: b.x + b.w / 2, y: b.y + b.h / 2 });
                return;
            }
            const spec = this.level.bells[i];
            b.phase += (dt * (this.adventure ? ADVENTURE.enemySpeed : 1) * Math.PI * 2) / spec.period;
            Object.assign(b, bellAt(spec, b.phase));
        });
    }
    /** Ice doesn't break a bell. Another spell just keeps it frozen for longer. */
    freezeBell(b, seconds) {
        b.frozen = Math.max(b.frozen, seconds);
        this.events.push({ type: 'freeze', x: b.x + b.w / 2, y: b.y + b.h / 2, kind: 'bell' });
    }
    ring(b) {
        b.ringing = BELL.ring;
        this.events.push({ type: 'ring', x: b.x + b.w / 2, y: b.y + b.h / 2 });
    }
    /** Frozen, a bell is a step. Swinging, it knocks her back but costs no heart, and it bounces her if she comes down on top. */
    touchBells(feetBefore) {
        const p = this.player;
        for (const b of this.bells) {
            if (p.x + p.w <= b.x - 2 || p.x >= b.x + b.w + 2)
                continue;
            const feet = p.y + p.h;
            if (b.frozen > 0) {
                if (p.vy < 0 || p.grounded || feetBefore > b.y + 3 || feet < b.y)
                    continue;
                if (p.smash > 0) {
                    this.ring(b);
                    this.events.push({ type: 'thud', x: p.x + p.w / 2, y: b.y });
                }
                else if (!this.onBell)
                    this.emit('land');
                Object.assign(p, { y: b.y - p.h, vy: 0, smash: 0, grounded: true, perched: true, onIce: false });
            }
            else if (!p.grounded && p.vy >= 0 && feetBefore <= b.y + 8 && feet >= b.y) {
                p.y = b.y - p.h;
                this.bounce(BELL.bounce);
                this.ring(b);
            }
            else if (p.invulnerable <= 0 && overlaps(p, { x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 4 })) {
                this.ring(b);
                this.knock(b.x + b.w / 2);
            }
        }
        this.onBell = p.perched;
    }
    /** A frozen creature is a block of ice, so she can stand on it until it thaws, or smash it from above. */
    perch(feetBefore) {
        const p = this.player;
        const was = p.perched;
        p.perched = false;
        if (p.vy < 0 || p.grounded)
            return;
        for (const e of this.enemies) {
            if (!e.alive || e.frozen <= 0 || p.x + p.w <= e.x - 2 || p.x >= e.x + e.w + 2)
                continue;
            if (feetBefore > e.y + 3 || p.y + p.h < e.y)
                continue;
            if (p.smash > 0) {
                this.defeat(e, true);
                this.bounce();
                return;
            }
            if (!was)
                this.emit('land');
            p.y = e.y - p.h;
            p.vy = 0;
            p.grounded = true;
            p.perched = true;
            p.onIce = false;
            return;
        }
    }
    bringBack(e, dt) {
        if (!e.returns)
            return;
        e.away -= dt;
        if (e.away > 0)
            return;
        // At the far end of its patrol, so it can come back even while she stands there waiting.
        const side = this.player.x + this.player.w / 2 > e.homeX ? -1 : 1;
        Object.assign(e, createEnemy(this.level.enemies[e.id]), { paid: true, arriving: ARRIVE, facing: side });
        if (e.kind === 'sprite')
            e.phase = side > 0 ? 0 : Math.PI;
        e.x += side * e.range;
        this.events.push({ type: 'return', x: e.x + e.w / 2, y: e.y + e.h / 2 });
    }
    touchEnemies(feetBefore) {
        const p = this.player;
        for (const e of this.enemies) {
            if (!e.alive || e.frozen > 0 || e.arriving > 0 || !overlaps(p, e))
                continue;
            // Coming down on its head counts, with a few pixels of mercy.
            if ((p.vy > 0 || p.smash > 0) && feetBefore <= e.y + 8) {
                this.defeat(e, false);
                this.bounce();
            }
            else
                this.hurt(e.x + e.w / 2);
        }
    }
    bounce(speed = PLAYER.stompBounce) {
        this.player.vy = -speed;
        this.player.jumping = false;
        this.player.smash = 0;
    }
    defeat(e, shattered) {
        if (!e.alive)
            return;
        e.alive = false;
        e.frozen = 0;
        e.away = RETURN_AFTER;
        const points = e.paid ? 0 : SCORE[e.kind];
        e.paid = true;
        this.score += points;
        this.events.push({ type: 'defeat', x: e.x + e.w / 2, y: e.y + e.h / 2, points, shattered, kind: e.kind });
        if (!shattered)
            return;
        // The shards freeze whatever is close by.
        for (const b of this.bells)
            if (b.frozen <= 0 && Math.hypot(b.x + b.w / 2 - e.x - e.w / 2, b.y + b.h / 2 - e.y - e.h / 2) <= WAND.shards)
                this.freezeBell(b, BELL.freeze);
        for (const n of this.enemies) {
            if (!n.alive || n.frozen > 0 || Math.hypot(n.x + n.w / 2 - e.x - e.w / 2, n.y + n.h / 2 - e.y - e.h / 2) > WAND.shards)
                continue;
            n.frozen = WAND.freeze;
            n.arriving = 0;
            this.events.push({ type: 'freeze', x: n.x + n.w / 2, y: n.y + n.h / 2, kind: n.kind });
        }
    }
    hurt(fromX) {
        if (this.player.invulnerable > 0 || this.phase !== 'running')
            return;
        if (this.loseHeart()) {
            this.emit('hurt');
            this.player.invulnerable = PLAYER.invulnerable;
        }
        else
            this.knock(fromX);
    }
    /** Sends her back a step. */
    knock(fromX) {
        const p = this.player;
        if (this.phase !== 'running')
            return;
        this.emit('hurt');
        p.invulnerable = PLAYER.invulnerable;
        p.stunned = PLAYER.knockback;
        p.riding = false;
        p.smash = 0;
        p.vx = p.x + p.w / 2 < fromX ? -70 : 70;
        p.vy = -95;
        p.jumping = false;
    }
    fall() {
        const p = this.player;
        this.emit('hurt');
        // A knock that ends in a pit is one mistake, so it only costs one heart.
        if (p.invulnerable <= 0 && this.loseHeart())
            return;
        const at = this.level.checkpoints[this.checkpoint] ?? this.level.start;
        const fresh = createPlayer(at.x - p.w / 2, at.y);
        fresh.hearts = p.hearts;
        fresh.invulnerable = PLAYER.invulnerable;
        this.player = fresh;
        this.bolts = [];
        this.emit('respawn');
    }
    /** Takes a heart. True if it was the last one. */
    loseHeart() {
        if (this.adventure)
            return false;
        this.player.hearts--;
        if (this.player.hearts > 0)
            return false;
        this.phase = 'down';
        this.phaseTime = 0;
        this.emit('down');
        return true;
    }
    collect() {
        const p = this.player;
        for (const f of this.level.flakes) {
            if (this.taken.has(f.id) || !overlaps(p, { x: f.x - 7, y: f.y - 7, w: 14, h: 14 }))
                continue;
            this.taken.add(f.id);
            this.score += SCORE.flake;
            this.events.push({ type: 'flake', x: f.x, y: f.y, points: SCORE.flake });
        }
    }
    stepIcicles(dt) {
        const p = this.player;
        const px = p.x + p.w / 2;
        for (const i of this.icicles) {
            i.timer -= dt;
            if (i.state === 'hanging') {
                if (Math.abs(px - i.x) < 26 && p.y > i.y) {
                    i.state = 'shaking';
                    i.timer = 0.75;
                }
            }
            else if (i.state === 'shaking') {
                if (i.timer <= 0)
                    i.state = 'falling';
            }
            else if (i.state === 'falling') {
                i.vy = Math.min(PLAYER.maxFall, i.vy + PLAYER.gravity * dt);
                i.y += i.vy * dt;
                const hit = overlaps(p, { x: i.x - 3, y: i.y, w: 6, h: 14 });
                if (hit)
                    this.hurt(i.x);
                const floe = this.floes.some((f) => i.x > f.x && i.x < f.x + f.w && i.y + 15 > f.y);
                const wet = this.level.sea !== null && i.y + 12 > this.level.sea;
                if (hit || floe || wet || floorAt(this.level, i.x, i.y + 15)) {
                    this.events.push({ type: 'icicle', x: i.x, y: i.y + 12 });
                    i.state = 'gone';
                    i.timer = 4;
                }
            }
            else if (i.timer <= 0)
                Object.assign(i, { state: 'hanging', y: i.top, vy: 0 });
        }
    }
    finish() {
        this.phase = 'entering';
        this.phaseTime = 0;
        this.player.invulnerable = 0;
        this.player.riding = false;
        this.player.wind = null;
        this.bolts = [];
        const time = this.adventure ? 0 : Math.min(SCORE.maxTime, Math.max(0, SCORE.parTime - Math.floor(this.time)) * SCORE.perSecond);
        this.bonuses = {
            palace: SCORE.palace,
            hearts: this.adventure ? 0 : this.player.hearts * SCORE.heart,
            flakes: this.taken.size === this.level.flakes.length ? SCORE.allFlakes : 0,
            time,
        };
        this.score += this.bonuses.palace + this.bonuses.hearts + this.bonuses.flakes + this.bonuses.time;
        this.emit('gate');
    }
}
