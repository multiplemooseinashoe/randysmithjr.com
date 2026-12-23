import { PLAYER, SCORE, TILE, WAND } from './config.js';
import { createEnemy, stepEnemy } from './enemies.js';
import { floorAt, overlaps, solidAt } from './physics.js';
import { createPlayer, stepPlayer } from './player.js';
/** One run of the level. It knows nothing about the screen, the clock or the page. */
export class Run {
    constructor(level) {
        this.level = level;
        this.bolts = [];
        this.taken = new Set();
        this.score = 0;
        this.time = 0;
        this.phase = 'running';
        this.phaseTime = 0;
        this.checkpoint = false;
        this.bonuses = null;
        this.events = [];
        this.player = createPlayer(level.start.x, level.start.y);
        this.enemies = level.enemies.map(createEnemy);
        this.icicles = level.icicles.map((i) => ({ x: i.x, top: i.y, y: i.y, vy: 0, state: 'hanging', timer: 0 }));
    }
    get finished() {
        return this.phase === 'over' || this.phase === 'won';
    }
    /** The sign the player is standing near, if any. */
    get hint() {
        const x = this.player.x + this.player.w / 2;
        for (const s of this.level.signs)
            if (Math.abs(s.x - x) < 40 && Math.abs(s.y - this.player.y) < 72)
                return s.hint;
        return null;
    }
    step(c, dt) {
        const p = this.player;
        this.phaseTime += dt;
        if (this.finished)
            return;
        if (this.phase === 'down') {
            if (this.phaseTime > 1.1)
                this.phase = 'over';
            return;
        }
        if (this.phase === 'entering') {
            // She walks the last few steps by herself.
            const goal = this.level.gate.x - p.w / 2;
            const left = p.x > goal + 1;
            const right = p.x < goal - 1;
            stepPlayer(this.level, p, { left, right, jump: false, jumpPressed: false, wand: false }, dt);
            if (this.phaseTime > 1.8)
                this.phase = 'won';
            return;
        }
        this.time += dt;
        const feetBefore = p.y + p.h;
        const moved = stepPlayer(this.level, p, c, dt);
        if (moved)
            this.emit(moved);
        if (c.wand && p.cooldown <= 0 && p.stunned <= 0)
            this.cast();
        for (const e of this.enemies) {
            if (!e.alive)
                continue;
            const wasFrozen = e.frozen > 0;
            stepEnemy(this.level, e, p, dt);
            if (wasFrozen && e.frozen <= 0)
                this.events.push({ type: 'thaw', x: e.x + e.w / 2, y: e.y + e.h / 2 });
        }
        this.touchEnemies(feetBefore);
        this.stepBolts(dt);
        this.stepIcicles(dt);
        this.collect();
        if (!this.checkpoint && Math.abs(p.x + p.w / 2 - this.level.checkpoint.x) < 14) {
            this.checkpoint = true;
            this.events.push({ type: 'checkpoint', x: this.level.checkpoint.x, y: this.level.checkpoint.y - 24 });
        }
        if (p.y > this.level.h * TILE + 8)
            this.fall();
        if (this.phase === 'running' && p.grounded && Math.abs(p.x + p.w / 2 - this.level.gate.x) < 14)
            this.finish();
    }
    emit(type) {
        this.events.push({ type, x: this.player.x + this.player.w / 2, y: this.player.y + this.player.h });
    }
    cast() {
        const p = this.player;
        p.cooldown = WAND.cooldown;
        p.casting = 0.2;
        const bolt = { x: p.x + p.w / 2 + p.facing * 8, y: p.y + 9, dir: p.facing, travelled: 0 };
        this.bolts.push(bolt);
        this.events.push({ type: 'cast', x: bolt.x, y: bolt.y });
    }
    stepBolts(dt) {
        this.bolts = this.bolts.filter((b) => {
            const move = WAND.speed * dt;
            b.x += b.dir * move;
            b.travelled += move;
            const box = { x: b.x - 4, y: b.y - 4, w: 8, h: 8 };
            for (const e of this.enemies) {
                if (!e.alive || !overlaps(box, e))
                    continue;
                if (e.frozen > 0)
                    this.defeat(e, true);
                else {
                    e.frozen = WAND.freeze;
                    this.events.push({ type: 'freeze', x: e.x + e.w / 2, y: e.y + e.h / 2 });
                }
                return false;
            }
            if (solidAt(this.level, b.x, b.y) || b.travelled >= WAND.range) {
                this.events.push({ type: 'fizzle', x: b.x, y: b.y });
                return false;
            }
            return true;
        });
    }
    touchEnemies(feetBefore) {
        const p = this.player;
        for (const e of this.enemies) {
            if (!e.alive || !overlaps(p, e))
                continue;
            // Coming down on its head counts, with a few pixels of mercy.
            if (p.vy > 0 && feetBefore <= e.y + 8) {
                this.defeat(e, e.frozen > 0);
                p.vy = -PLAYER.stompBounce;
                p.jumping = false;
            }
            else if (e.frozen <= 0)
                this.hurt(e.x + e.w / 2);
        }
    }
    defeat(e, shattered) {
        if (!e.alive)
            return;
        e.alive = false;
        const points = SCORE[e.kind];
        this.score += points;
        this.events.push({ type: 'defeat', x: e.x + e.w / 2, y: e.y + e.h / 2, points, shattered, kind: e.kind });
    }
    hurt(fromX) {
        const p = this.player;
        if (p.invulnerable > 0 || this.phase !== 'running')
            return;
        this.emit('hurt');
        p.invulnerable = PLAYER.invulnerable;
        if (this.loseHeart())
            return;
        p.stunned = PLAYER.knockback;
        p.vx = p.x + p.w / 2 < fromX ? -70 : 70;
        p.vy = -95;
        p.jumping = false;
    }
    fall() {
        const p = this.player;
        this.emit('hurt');
        if (this.loseHeart())
            return;
        const at = this.checkpoint ? this.level.checkpoint : this.level.start;
        const fresh = createPlayer(at.x - p.w / 2, at.y);
        fresh.hearts = p.hearts;
        fresh.invulnerable = PLAYER.invulnerable;
        this.player = fresh;
        this.bolts = [];
        this.emit('respawn');
    }
    /** Takes a heart. True if it was the last one. */
    loseHeart() {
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
                if (hit || floorAt(this.level, i.x, i.y + 15)) {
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
        this.bolts = [];
        const time = Math.min(SCORE.maxTime, Math.max(0, SCORE.parTime - Math.floor(this.time)) * SCORE.perSecond);
        this.bonuses = {
            palace: SCORE.palace,
            hearts: this.player.hearts * SCORE.heart,
            flakes: this.taken.size === this.level.flakes.length ? SCORE.allFlakes : 0,
            time,
        };
        this.score += this.bonuses.palace + this.bonuses.hearts + this.bonuses.flakes + this.bonuses.time;
        this.emit('gate');
    }
}
