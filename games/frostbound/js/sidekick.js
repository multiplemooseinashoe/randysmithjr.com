// A companion that follows, and carries her when she gets on. The riding rules are in sim.ts.
import { floorAt, solidAt } from './physics.js';
/** Every animal there is. Each needs a matching set of sprites in art.ts and a button in the picker. */
export const KINDS = ['dog', 'cheetah', 'moose', 'bison', 'kangaroo', 'bat'];
const KEY = 'frostbound:v1:sidekick';
export function loadSidekick() {
    try {
        const saved = localStorage.getItem(KEY);
        return KINDS.find((k) => k === saved) ?? null;
    }
    catch {
        return null;
    }
}
export function saveSidekick(kind) {
    try {
        if (kind)
            localStorage.setItem(KEY, kind);
        else
            localStorage.removeItem(KEY);
    }
    catch {
        // The choice still holds until the page closes.
    }
}
/** How far behind each one likes to be, in pixels along the path. */
const GAPS = { dog: 23, cheetah: 27, moose: 26, bison: 25, kangaroo: 26, bat: 23 };
/** From the ground to where she sits. The bat holds on to her hood instead, and the kangaroo carries her in its pouch. */
export const SEAT = { dog: 5, cheetah: 6, moose: 9, bison: 9, kangaroo: 0, bat: 0 };
/** How high above her feet the bat flies. */
const HOVER = 17;
/** A little faster than the princess, so it catches up. */
const SPEED = 118;
/** Seconds a backflip takes, and how high it has to get first. Together they leave time to land upright. */
const FLIP = 0.45;
const FLIP_FROM = 26;
export class Sidekick {
    constructor(kind, level) {
        this.kind = kind;
        this.level = level;
        this.x = 0;
        this.feet = 0;
        this.grounded = true;
        this.facing = 1;
        this.moving = false;
        this.idle = 0;
        this.stride = 0;
        /** How far through a backflip it is, from 0 to 1. 0 is upright. */
        this.flip = 0;
        /** Jumps left before the next one. */
        this.untilFlip = 2;
        this.herJump = false;
        /** Where it took off from, until this jump has had its chance to be a flip. */
        this.launch = null;
        /** Her footsteps, oldest first. Retracing them means it can go anywhere she can. */
        this.trail = [];
        /** The floating block it's on, or -1, and where they all are now. */
        this.floe = -1;
        this.floes = [];
        this.left = null;
        this.gap = GAPS[kind];
        this.flies = kind === 'bat';
    }
    /** Puts it right behind her, for a new run or after a fall. */
    place(p) {
        this.x = Math.max(9, p.x + p.w / 2 - p.facing * (this.gap - 1));
        this.feet = p.y + p.h - (this.flies ? HOVER : 0);
        this.facing = p.facing;
        this.grounded = true;
        this.moving = false;
        this.trail = [];
        this.flip = 0;
        this.floe = p.floe;
    }
    /** Every second to fourth good jump turns into a backflip. */
    jumped() {
        if (--this.untilFlip > 0)
            return;
        this.untilFlip = 2 + Math.floor(Math.random() * 3);
        this.flip = 0.001;
    }
    turn(dt) {
        if (this.flip > 0)
            this.flip += dt / FLIP;
        if (this.flip >= 1)
            this.flip = 0;
    }
    update(p, dt, floes = []) {
        this.floes = floes;
        if (p.riding) {
            this.x = p.x + p.w / 2;
            this.feet = p.y + p.h - (this.flies ? 22 : 0);
            this.facing = p.facing;
            this.grounded = p.grounded;
            this.moving = Math.abs(p.vx) > 8;
            this.stride = p.stride;
            this.idle = 0;
            this.trail = [];
            this.flip = 0;
            this.floe = p.floe;
            return;
        }
        if (this.flies)
            return this.fly(p, dt);
        // A floating block takes along whoever is on it, and the footsteps she left there.
        if (this.floe >= 0)
            this.feet = floes[this.floe].y;
        for (const s of this.trail) {
            if (s.floe >= 0)
                s.feet = floes[s.floe].y;
            else if (s.bends.length)
                s.feet = s.was + s.bends.reduce((sum, b) => sum + (floes[b.floe].y - b.y) * b.share, 0);
        }
        const GAP = this.gap;
        const here = { x: p.x + p.w / 2, feet: p.y + p.h, grounded: p.grounded, facing: p.facing, floe: p.floe, was: p.y + p.h, bends: [] };
        const last = this.trail[this.trail.length - 1];
        if (!last || last.x !== here.x || Math.abs(last.feet - here.feet) > 0.01) {
            this.trail.push(here);
            this.bend(here, last);
        }
        else
            [last.grounded, last.floe] = [here.grounded, here.floe];
        const near = Math.abs(here.x - this.x) < GAP;
        const level = Math.abs(here.feet - this.feet) < 1;
        // On the same flat ground it goes straight to her, not back along every loop she made.
        if (this.grounded && here.grounded && level && this.openGround(here.x))
            this.trail = [here];
        if (this.grounded && near) {
            // She's beside it. Wait there instead of retracing a hop on the spot.
            if (level || !here.grounded)
                return this.rest(here, dt);
        }
        let behind = 0;
        let from = this;
        for (const s of this.trail) {
            behind += Math.hypot(s.x - from.x, s.feet - from.feet);
            from = s;
        }
        const startX = this.x;
        if (this.grounded)
            this.launch = this.feet;
        let budget = (behind > GAP * 2 ? 1.6 : 1) * SPEED * dt;
        // In the air it moves as fast as she did, so its jump looks like hers.
        if (!this.grounded)
            budget = Math.max(budget, 1);
        let taken = 0;
        while (this.trail.length && (behind > GAP || !this.grounded)) {
            const next = this.trail[0];
            const d = Math.hypot(next.x - this.x, next.feet - this.feet);
            const airborne = !next.grounded || !this.grounded;
            if (airborne ? taken >= (behind > GAP * 2 ? 2 : 1) : d > budget) {
                if (!airborne) {
                    this.x += ((next.x - this.x) / d) * budget;
                    this.feet += ((next.feet - this.feet) / d) * budget;
                }
                break;
            }
            this.x = next.x;
            this.feet = next.feet;
            this.grounded = next.grounded;
            this.floe = next.floe;
            this.trail.shift();
            behind -= d;
            budget -= d;
            taken++;
        }
        if (this.grounded)
            this.flip = 0;
        else {
            // Only a real jump leaves room to go all the way round, not a hop or a drop off a ledge.
            if (this.launch !== null && this.feet < this.launch - FLIP_FROM) {
                this.launch = null;
                this.jumped();
            }
            // Hanging in the wind beside her, it still finishes its flip.
            this.turn(dt * (this.trail.length ? taken : Math.max(1, taken)));
        }
        const moved = this.x - startX;
        this.moving = Math.abs(moved) > 0.05;
        if (!this.moving && this.grounded)
            return this.rest(here, dt);
        if (this.moving)
            this.facing = moved > 0 ? 1 : -1;
        this.idle = 0;
        this.stride += Math.abs(moved);
    }
    /** Notes the block she just left or landed on, so its own jump starts and ends where that block is by then. */
    bend(here, last) {
        if (last && last.floe >= 0 && !here.grounded)
            this.left = { floe: last.floe, y: this.floes[last.floe].y, share: 1 };
        if (here.grounded) {
            this.left = null;
            if (here.floe < 0)
                return;
            let n = this.trail.length - 1;
            while (n > 0 && !this.trail[n - 1].grounded)
                n--;
            const jump = this.trail.slice(n, -1);
            jump.forEach((s, i) => s.bends.push({ floe: here.floe, y: here.feet, share: (i + 1) / (jump.length + 1) }));
        }
        else if (this.left && this.left.share > 0) {
            here.bends.push({ ...this.left });
            this.left.share -= 0.04;
        }
    }
    /** Something to stand on here at its own height, with nothing in the way. */
    footing(x) {
        if (this.floes.some((f) => x > f.x && x < f.x + f.w && Math.abs(f.y - this.feet) < 1.5))
            return true;
        return floorAt(this.level, x, this.feet + 2) && !solidAt(this.level, x, this.feet - 4);
    }
    openGround(to) {
        const dir = to > this.x ? 1 : -1;
        for (let x = this.x; (to - x) * dir > 0; x += dir * 8)
            if (!this.footing(x))
                return false;
        return true;
    }
    /** After landing on top of her it backs off a little, if there's ground to stand on. */
    stepAside(dx, facing, dt) {
        const side = dx || -facing;
        for (const dir of side > 0 ? [1, -1] : [-1, 1]) {
            const ahead = this.x + dir * 9;
            if (!this.footing(ahead) || ahead < 0)
                continue;
            this.x += dir * 55 * dt;
            this.stride += 55 * dt;
            this.moving = true;
            this.facing = dir;
            return true;
        }
        return false;
    }
    /** Drifts toward a spot behind her shoulder. Nothing is in the way of a bat. */
    fly(p, dt) {
        const up = !p.grounded && p.y + p.h < this.feet + HOVER - 14;
        if (up && !this.herJump)
            this.jumped();
        this.herJump = p.grounded ? false : this.herJump || up;
        this.turn(dt);
        const ease = Math.min(1, dt * 5);
        const dx = p.x + p.w / 2 - p.facing * this.gap - this.x;
        this.x += dx * ease;
        this.feet += (p.y + p.h - HOVER - this.feet) * ease;
        this.moving = Math.abs(dx) > 6;
        this.facing = this.moving ? (dx > 0 ? 1 : -1) : p.facing;
    }
    rest(leader, dt) {
        this.moving = false;
        this.idle += dt;
        const dx = this.x - leader.x;
        if (this.idle > 0.25 && Math.abs(dx) < this.gap - 8 && this.stepAside(dx, leader.facing, dt))
            return;
        if (Math.abs(dx) > 4)
            this.facing = leader.x > this.x ? 1 : -1;
    }
}
