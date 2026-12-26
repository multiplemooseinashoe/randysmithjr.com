// Every number worth tuning. Lengths are logical pixels, times are seconds.
export const TILE = 16;
export const VIEW_W = 320;
export const VIEW_H = 180;
export const STEP = 1 / 60;
export const PLAYER = {
    w: 10,
    h: 20,
    speed: 80,
    accel: 520,
    decel: 640,
    iceAccel: 230,
    iceDecel: 85,
    airAccel: 420,
    airDecel: 220,
    gravity: 460,
    maxFall: 235,
    // The first draft of the spec had 165, which can't clear a two-tile step.
    jump: 200,
    /** On her sidekick's back: a bit over four tiles, up from two and a half. */
    rideJump: 245,
    jumpCut: 70,
    stompBounce: 130,
    coyote: 0.1,
    buffer: 0.12,
    hearts: 3,
    invulnerable: 1.25,
    knockback: 0.28,
};
export const WAND = { speed: 180, cooldown: 0.35, range: 96, freeze: 4, thawWarning: 1.2, shards: 46 };
/** Holding the blast button for `charge` seconds and letting go. It freezes everything it passes and never breaks ice. */
export const BLAST = { charge: 0.8, speed: 210, range: 190, size: 22, freeze: 7 };
/** Adventure Mode: nobody loses, and everything that chases you is slower. */
export const ADVENTURE = { enemySpeed: 0.75 };
/** Seconds a creature that serves as a step takes to come back. */
export const RETURN_AFTER = 3;
/** Once it's back, seconds before it moves or can touch anyone. */
export const ARRIVE = 1;
/** The palace ending, in seconds after she reaches the gate. */
export const ENDING = { walk: 1.1, windows: 2.7, spiral: 3.8, total: 8.4 };
/** Pressing down in the air: she hangs for a moment, then drops and breaks whatever frozen thing she lands on. */
export const SMASH = { hang: 0.1, speed: 300 };
/** Rising wind: how fast it lifts her, how quickly it takes hold, and how far below its top it starts to ease off. */
export const WIND = { rise: 125, push: 1300, ease: 40 };
/** A bell on a rope. Its box hangs from its top, where she can stand once it's frozen. Landing on a moving one rings it and throws her up at `bounce`. The wand holds one for `freeze` seconds and a blast for `blast`, longer than a creature, so there's time to climb. */
export const BELL = { w: 22, h: 20, clapperW: 26, clapperH: 24, bounce: 200, ring: 1.6, freeze: 8, blast: 12 };
/** A waterfall turns into ice stairs for `freeze` seconds, or `blast` after an ice blast. Another spell starts the time again. */
export const FALL = { freeze: 12, blast: 16 };
/** A mill wheel, its boards, and how long a spell stops it. */
export const WHEEL = { r: 48, boards: 4, boardW: 28, freeze: 6, blast: 9 };
export const SCORE = {
    flake: 25,
    penguin: 100,
    troll: 200,
    walrus: 200,
    owl: 200,
    wolf: 250,
    bear: 250,
    hedgehog: 150,
    sprite: 150,
    palace: 1000,
    heart: 250,
    allFlakes: 500,
    perSecond: 10,
    parTime: 300,
    maxTime: 3000,
};
export const DEAD_ZONE = 0.25;
