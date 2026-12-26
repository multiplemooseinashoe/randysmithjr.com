import { PLAYER, SMASH, WIND } from './config.js';
import { footing, isSlippery, moveBody } from './physics.js';
export function createPlayer(x, feet) {
    return {
        x,
        y: feet - PLAYER.h,
        w: PLAYER.w,
        h: PLAYER.h,
        vx: 0,
        vy: 0,
        grounded: true,
        facing: 1,
        hearts: PLAYER.hearts,
        coyote: 0,
        buffer: 0,
        jumping: false,
        onIce: false,
        invulnerable: 0,
        stunned: 0,
        cooldown: 0,
        casting: 0,
        charge: 0,
        smash: 0,
        wind: null,
        perched: false,
        floe: -1,
        riding: false,
        stride: 0,
    };
}
const toward = (v, target, by) => (v < target ? Math.min(target, v + by) : Math.max(target, v - by));
/** Movement only: walking, jumping and falling. Returns 'jump' or 'land' when one happened. */
export function stepPlayer(level, p, c, dt) {
    let event = null;
    for (const t of ['invulnerable', 'stunned', 'cooldown', 'casting', 'coyote', 'buffer'])
        p[t] = Math.max(0, p[t] - dt);
    if (c.jumpPressed)
        p.buffer = PLAYER.buffer;
    const dir = p.stunned > 0 || p.smash > 0 ? 0 : (c.right ? 1 : 0) - (c.left ? 1 : 0);
    if (dir)
        p.facing = dir > 0 ? 1 : -1;
    if (p.smash > 0)
        p.vx = toward(p.vx, 0, PLAYER.speed * 12 * dt);
    else if (p.stunned <= 0) {
        const rate = dir
            ? p.grounded ? (p.onIce ? PLAYER.iceAccel : PLAYER.accel) : PLAYER.airAccel
            : p.grounded ? (p.onIce ? PLAYER.iceDecel : PLAYER.decel) : PLAYER.airDecel;
        p.vx = toward(p.vx, dir * PLAYER.speed, rate * dt);
    }
    if (p.buffer > 0 && p.stunned <= 0 && (p.grounded || p.coyote > 0)) {
        p.vy = -(p.riding ? PLAYER.rideJump : PLAYER.jump);
        p.buffer = 0;
        p.coyote = 0;
        p.jumping = true;
        p.grounded = false;
        event = 'jump';
    }
    // Letting go early cuts the jump short.
    if (p.jumping && !c.jump && p.vy < -PLAYER.jumpCut)
        p.vy = -PLAYER.jumpCut;
    if (p.vy >= 0)
        p.jumping = false;
    const wasGrounded = p.grounded;
    const floating = p.floe >= 0 && event !== 'jump';
    const before = p.x;
    if (p.smash > 0) {
        p.smash += dt;
        p.vy = p.smash < SMASH.hang ? 0 : SMASH.speed;
    }
    else if (p.wind !== null) {
        // Pushes less the nearer she is to the top, so she comes to rest there.
        const left = Math.max(-1, Math.min(1, (p.y + p.h - p.wind) / WIND.ease));
        p.vy = toward(p.vy, -left * WIND.rise, WIND.push * dt);
        p.jumping = false;
    }
    else
        p.vy = Math.min(PLAYER.maxFall, p.vy + PLAYER.gravity * dt);
    moveBody(level, p, dt);
    if (p.grounded) {
        p.onIce = isSlippery(footing(level, p));
        p.stride += Math.abs(p.x - before);
        if (!wasGrounded && event !== 'jump')
            event = 'land';
    }
    else if (wasGrounded) {
        p.coyote = PLAYER.coyote;
        if (floating)
            p.stride += Math.abs(p.x - before);
    }
    return event;
}
