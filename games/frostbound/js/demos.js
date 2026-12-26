// The animated pictures in How to play, which opens from the pause menu and Controls.
import { demoFall, demoWheel } from './mill.js';
import { demoBell } from './tower.js';
export const DEMOS = ['move', 'jump', 'wand', 'perch', 'blast', 'smash', 'ride', 'hut', 'troll', 'ice', 'floe', 'walrus', 'icicle', 'sprite', 'bear', 'wind', 'wolf', 'owl', 'bell', 'hedgehog', 'fall', 'wheel'];
const W = 58;
const DEMO_H = 58;
/** Inside height of each picture, and how long it takes to play. */
const BOARDS = {
    move: { h: 42, loop: 2.4, still: 0.3 },
    jump: { h: 56, loop: 2.4, still: 1 },
    wand: { h: 40, loop: 3.6, still: 3.2 },
    perch: { h: 58, loop: 3.4, still: 1.6 },
    blast: { h: 48, loop: 3.6, still: 2.3 },
    ride: { h: 58, loop: 3.4, still: 1 },
    smash: { h: 58, loop: 2.8, still: 0.95 },
    troll: { h: 34, loop: 2.8, still: 1.2 },
    walrus: { h: 34, loop: 2.8, still: 1.2 },
    ice: { h: 40, loop: 2.8, still: 1.6 },
    floe: { h: 58, loop: 3.6, still: 0.9 },
    hut: { h: 40, loop: 3, still: 2 },
    icicle: { h: 40, loop: 2.8, still: 1 },
    sprite: { h: 40, loop: 3, still: 0.75 },
    bear: { h: 34, loop: 2.8, still: 1.2 },
    wind: { h: 58, loop: 3.6, still: 1.3 },
    wolf: { h: 40, loop: 2.8, still: 1.75 },
    owl: { h: 50, loop: 3, still: 1.5 },
    bell: { h: 58, loop: 4, still: 2.6 },
    hedgehog: { h: 34, loop: 2.8, still: 1.2 },
    fall: { h: 58, loop: 4, still: 2.3 },
    wheel: { h: 58, loop: 4, still: 1 },
};
// 3 by 5 letters, one octal digit per row.
const LETTERS = { A: '25755', B: '65656', L: '44447', T: '72222', V: '55552', C: '34443', D: '65556', E: '74647', J: '11152', M: '57755', N: '65555', P: '65644', R: '65655', I: '72227', S: '34216', U: '55557', W: '55775', X: '55255' };
function write(g, text, x, y, color) {
    g.fillStyle = color;
    [...text].forEach((ch, n) => [...LETTERS[ch]].forEach((row, r) => {
        for (let c = 0; c < 3; c++)
            if (Number(row) & (4 >> c))
                g.fillRect(x + n * 4 + c, y + r, 1, 1);
    }));
}
function arrow(g, dir, x, y, color) {
    g.fillStyle = color;
    for (let i = 0; i < 4; i++)
        g.fillRect(dir > 0 ? x + i : x + 3 - i, y - 3 + i, 1, 7 - i * 2);
}
/** The button to press, drawn the way it looks on whatever is being used. */
export function button(g, mode, what, cx, y, down) {
    if (mode === 'pad') {
        const dpad = what === 'left' || what === 'right' || what === 'down';
        for (const [name, dx, dy] of [['up', 0, 0], ['left', -4, 4], ['right', 4, 4], ['jump', 0, 8]]) {
            const lit = name === (what === 'wand' ? 'left' : what === 'ride' ? 'up' : what === 'blast' ? 'right' : what === 'down' ? 'jump' : what);
            g.fillStyle = lit ? (down ? '#ffffff' : '#e3cd92') : '#55718f';
            g.fillRect(cx + dx - 1, y + dy, 3, 3);
        }
        if (dpad) {
            g.fillStyle = '#55718f';
            g.fillRect(cx - 1, y + 3, 3, 5);
        }
        return;
    }
    const text = mode === 'touch' ? { jump: 'JUMP', wand: 'WAND', ride: 'RIDE', blast: 'BLAST', left: '', right: '', down: '' }[what] : { jump: 'SPACE', wand: 'X', ride: 'C', blast: 'V', left: '', right: '', down: '' }[what];
    const arrows = what === 'left' || what === 'right' || what === 'down';
    const w = arrows ? 11 : text.length * 4 + 5;
    const x = Math.round(cx - w / 2);
    const top = y + (down ? 1 : 0);
    const face = mode === 'touch' && what === 'jump' ? '#d2555f' : mode === 'touch' ? '#579fc7' : '#f3f8fa';
    const ink = mode === 'touch' ? '#ffffff' : '#141d31';
    if (!down) {
        g.fillStyle = '#6689ab';
        g.fillRect(x, y + 2, w, 9);
    }
    g.fillStyle = down ? '#fff3cf' : face;
    if (down && mode === 'touch')
        g.fillStyle = '#a4dcee';
    g.fillRect(x, top, w, 9);
    if (what === 'down') {
        g.fillStyle = ink;
        for (let i = 0; i < 4; i++)
            g.fillRect(x + 2 + i, top + 3 + i, 7 - i * 2, 1);
    }
    else if (arrows)
        arrow(g, what === 'right' ? 1 : -1, x + 4, top + 4, ink);
    else
        write(g, text, x + 3, top + 2, ink);
}
const put = (g, s, cx, feet, dir = 1) => g.drawImage(dir > 0 ? s.right : s.left, Math.round(cx - s.w / 2), Math.round(feet - s.h));
function floor(g, y, h, ice = false) {
    g.fillStyle = ice ? '#8fd3e8' : '#f3f8fa';
    g.fillRect(0, y, W, h);
    g.fillStyle = ice ? '#ffffff' : '#c4e4ef';
    if (ice)
        g.fillRect(0, y, W, 1);
    for (let x = 3; x < W; x += 13)
        g.fillRect(x, y + 3, ice ? 5 : 2, 1);
}
export function mark(g, x, y) {
    g.fillStyle = '#141d31';
    g.fillRect(x - 2, y - 1, 5, 10);
    g.fillStyle = '#ffd86b';
    g.fillRect(x - 1, y, 3, 5);
    g.fillRect(x - 1, y + 6, 3, 2);
}
/** Light gathering at the wand. `k` runs to 1, when it's ready. */
export function charging(g, x, y, k, t) {
    const full = k >= 1;
    const r = full ? 7 : 11 - k * 5;
    for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + t * (full ? 7 : 4);
        g.fillStyle = i % 2 ? '#ffffff' : '#a4dcee';
        g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
    const s = full ? 3 + (Math.floor(t * 10) % 2) : Math.round(k * 2);
    g.fillStyle = '#579fc7';
    g.fillRect(x - s, y - s + 1, s * 2 + 1, s * 2 - 1);
    g.fillRect(x - s + 1, y - s, s * 2 - 1, s * 2 + 1);
    g.fillStyle = full ? '#ffffff' : '#c4ebf5';
    g.fillRect(x - s + 1, y - s + 1, Math.max(1, s * 2 - 1), Math.max(1, s * 2 - 1));
}
function shards(g, x, y, t) {
    for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        const d = 2 + Math.min(1, t * 3) * (4 + (i % 4) * 2);
        const s = 1 + (i % 3);
        g.fillStyle = ['#f3f8fa', '#a4dcee', '#579fc7'][i % 3];
        g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d + t * t * 6), s, s);
    }
}
function scene(g, art, demo, t, mode) {
    const p = art.princess;
    const run = (x, feet, dir = 1) => put(g, p.run[Math.floor(t * 11) % 6], x, feet, dir);
    switch (demo) {
        case 'move': {
            floor(g, 28, 14);
            const right = t < 1.2;
            const x = 29 + (right ? t - 0.6 : 1.8 - t) * 12;
            run(x, 29, right ? 1 : -1);
            for (let i = 0; i < 2; i++) {
                const lit = Math.floor(t * 6) % 2 === i;
                arrow(g, -1, 8 - i * 6, 14, !right ? (lit ? '#fff3cf' : '#e3cd92') : '#55718f');
                arrow(g, 1, 46 + i * 6, 14, right ? (lit ? '#fff3cf' : '#e3cd92') : '#55718f');
            }
            if (mode === 'pad')
                return button(g, mode, right ? 'right' : 'left', 29, 30, true);
            button(g, mode, 'left', 21, 30, !right);
            return button(g, mode, 'right', 37, 30, right);
        }
        case 'jump': {
            floor(g, 41, 15);
            g.fillStyle = '#7a5140';
            g.fillRect(25, 33, 9, 8);
            g.fillStyle = '#f3f8fa';
            g.fillRect(25, 32, 9, 3);
            const arc = (k) => 41 - Math.sin(k * Math.PI) * 19;
            g.fillStyle = '#e3cd92';
            for (let i = 0; i <= 10; i++)
                g.fillRect(Math.round(13 + i * 3.2), Math.round(arc(i / 10) - 12), 2, 2);
            const k = (t - 0.7) / 0.8;
            if (k < 0)
                run(-3 + (t / 0.7) * 16, 42);
            else if (k < 1)
                put(g, k < 0.5 ? p.jump : p.fall, 13 + k * 32, arc(k) + 1);
            else
                run(45 + (t - 1.5) * 24, 42);
            return button(g, mode, 'jump', 29, 44, k > -0.05 && k < 0.55);
        }
        case 'wand': {
            const step = Math.floor(t / 1.2);
            const here = t % 1.2;
            const at = [10, 29, 48];
            g.fillStyle = '#28435b';
            g.fillRect(at[step] - 10, 0, 20, 25);
            put(g, art.penguin.walk[step ? 0 : Math.floor(t * 5) % 2], at[0], 23);
            put(g, art.penguin.frozen, at[1], 23);
            shards(g, at[2], 11, step === 2 ? here : 0.5);
            if (step === 1 && here < 0.12)
                put(g, art.penguin.white[0], at[1], 23);
            arrow(g, 1, 18, 12, '#e3cd92');
            arrow(g, 1, 37, 12, '#e3cd92');
            return button(g, mode, 'wand', 29, 28, step > 0 && here < 0.35);
        }
        case 'perch': {
            floor(g, 51, 7);
            const frozen = t > 0.5;
            put(g, frozen ? art.penguin.frozen : art.penguin.walk[Math.floor(t * 5) % 2], 35, 52, -1);
            if (t < 0.5)
                put(g, art.bolt[Math.floor(t * 12) % 2], 14 + t * 34, 42);
            const top = 33;
            const taken = t > 2.5;
            if (!taken)
                put(g, art.flake[0], 46, 14);
            if (t < 0.9)
                put(g, p.cast, 9, 52);
            else if (t < 1.5) {
                const k = (t - 0.9) / 0.6;
                put(g, k < 0.6 ? p.jump : p.fall, 9 + k * 25, 52 + (top - 52) * k - Math.sin(k * Math.PI) * 10);
            }
            else if (t < 2.1 || t > 2.9)
                put(g, p.idle[0], 34, top);
            else
                put(g, p.jump, 34 + Math.sin((t - 2.1) * 3.9) * 4, top - Math.sin((t - 2.1) * 3.9) * 9);
            if (taken && t < 2.9)
                shards(g, 46, 8, (t - 2.5) * 0.6);
            return;
        }
        case 'blast': {
            floor(g, 32, 16);
            const x = 22 + (t - 1.5) * 60;
            for (const px of [35, 50])
                put(g, x > px - 8 ? art.penguin.frozen : art.penguin.walk[Math.floor(t * 5) % 2], px, 33, -1);
            put(g, p.cast, 9, 33);
            if (t < 1.5)
                charging(g, 18, 20, t / 1.2, t);
            else if (x < 80)
                g.drawImage(art.blast[Math.floor(t * 12) % 2], Math.round(x) - 11, 9);
            return button(g, mode, 'blast', 29, 36, t < 1.5);
        }
        case 'ride': {
            floor(g, 44, 14);
            const pet = art.bison;
            const on = t > 1.1;
            const k = Math.max(0, Math.min(1, (t - 1.9) / 1.1));
            const y = 45 - Math.sin(k * Math.PI) * 9;
            const air = k > 0 && k < 1;
            if (on) {
                put(g, air ? (k < 0.5 ? p.jump : p.fall) : p.idle[0], 28, y - 9);
                put(g, air ? pet.air : pet.stand[0], 29, y);
            }
            else {
                put(g, pet.stand[Math.floor(t * 6) % 2], 36, 45);
                put(g, p.idle[0], 13, 45);
            }
            return button(g, mode, t > 1.7 ? 'jump' : 'ride', 29, 46, (t > 0.9 && t < 1.3) || (t > 1.8 && t < 2.4));
        }
        case 'ice': {
            floor(g, 29, 11, true);
            const k = Math.min(1, t / 1.9);
            const x = -2 + (1 - (1 - k) ** 2) * 44;
            // Footsteps at first, then two long skids.
            g.fillStyle = '#3c86b4';
            for (let i = 0; i < 3; i++)
                if (x > 4 + i * 6)
                    g.fillRect(2 + i * 6, 31 + (i % 2) * 3, 3, 2);
            if (x > 22) {
                g.fillRect(20, 31, Math.round(x - 22), 1);
                g.fillRect(22, 35, Math.max(0, Math.round(x - 26)), 1);
            }
            if (k < 0.35)
                run(x, 30);
            else
                put(g, k < 1 ? p.fall : p.idle[0], x, 30);
            return;
        }
        case 'floe': {
            const top = (at) => 41 - Math.sin((at / 3.6) * Math.PI * 2) * 6;
            const y = Math.round(top(t));
            g.fillStyle = '#8fd3e8';
            g.fillRect(14, y, 30, 30);
            g.fillStyle = '#5fb0d2';
            g.fillRect(41, y, 3, 30);
            g.fillStyle = '#f3f8fa';
            g.fillRect(14, y, 30, 4);
            const k = (t - 0.8) / 0.75;
            const air = k > 0 && k < 1;
            const feet = air ? top(0.8) + (top(1.55) - top(0.8)) * k - Math.sin(k * Math.PI) * 8 : y;
            if (t < 1.15)
                put(g, art.flake[0], 41, 13);
            else if (t < 1.7)
                shards(g, 41, 8, (t - 1.15) * 0.6);
            put(g, air ? (k < 0.5 ? p.jump : p.fall) : p.idle[Math.floor(t * 2) % 2], 28, feet + 1);
            g.globalAlpha = 0.8;
            g.fillStyle = '#23507c';
            g.fillRect(0, 51, W, 7);
            g.globalAlpha = 1;
            g.fillStyle = '#c4ebf5';
            for (let x = 0; x < W; x++)
                g.fillRect(x, 50 + Math.round(Math.sin(x / 4 + t * 3.5)), 1, 1);
            return;
        }
        case 'hut': {
            floor(g, 34, 6);
            const lit = t > 1.1;
            const x = 34;
            if (lit) {
                const r = Math.min(1, (t - 1.1) * 5) * (15 + Math.sin(t * 7));
                g.fillStyle = '#6d6a63';
                for (let i = 0; i < 12; i++)
                    g.fillRect(Math.round(x + Math.cos(i * 0.524) * r), Math.round(13 + Math.sin(i * 0.524) * r), 2, 2);
                g.fillStyle = '#e3cd92';
                for (let i = 0; i < 8; i++)
                    g.fillRect(Math.round(x + Math.cos(i * 0.785 + 0.3) * r * 0.7), Math.round(13 + Math.sin(i * 0.785 + 0.3) * r * 0.7), 1, 1);
            }
            g.fillStyle = '#7a5140';
            g.fillRect(x - 2, 18, 3, 17);
            put(g, lit ? art.lanternOn : art.lanternOff, x, 20);
            if (t < 1.1)
                return run(-6 + t * 18, 35);
            return put(g, p.idle[Math.floor(t * 2) % 2], 14, 35);
        }
        case 'smash': {
            floor(g, 50, 8);
            const broken = t - 1.2;
            const lift = Math.min(1, t / 0.7);
            const x = 13 + lift * 16;
            let feet = 51 - Math.sin((lift * Math.PI) / 2) * 25;
            if (t > 1.05)
                feet = 26 + Math.min(1, (t - 1.05) / 0.15) * 9;
            if (broken > 0)
                feet = broken < 0.6 ? 35 + 16 * (broken / 0.6) - Math.sin((broken / 0.6) * Math.PI) * 10 : 51;
            if (broken < 0)
                put(g, art.penguin.frozen, 29, 52);
            else if (broken < 0.8)
                shards(g, 29, 42, broken);
            const pose = t > 0.8 && broken < 0 ? p.smash : t < 0.7 ? p.jump : broken < 0.6 ? p.fall : p.idle[Math.floor(t * 2) % 2];
            put(g, pose, x, feet);
            return button(g, mode, 'down', 49, 5, t > 0.8 && t < 1.1);
        }
        case 'troll':
        case 'walrus':
        case 'hedgehog':
        case 'bear': {
            floor(g, 28, 6);
            const set = art[demo];
            const warn = t > 0.9 && t < 1.6;
            const x = t < 0.9 ? 8 + t * 6 : warn ? 13 : 13 + (t - 1.6) * (demo === 'troll' ? 44 : 62);
            const s = demo === 'hedgehog' && t > 0.9 ? (warn || Math.floor(t * 11) % 2 ? set.extra.ball : set.extra.roll) : warn && demo !== 'troll' ? set.extra.up : t > 1.6 && demo === 'walrus' ? set.extra.slide : set.walk[Math.floor(t * (t > 1.6 ? 12 : 5)) % 2];
            put(g, s, x + (warn ? Math.floor(t * 20) % 2 : 0), 29);
            if (warn)
                mark(g, 29, 9);
            if (t > 1.6) {
                g.fillStyle = '#8fb9d3';
                for (let i = 0; i < 3; i++)
                    g.fillRect(Math.round(x - 24 - i * 3), 14 + i * 5, 9, 1);
            }
            return;
        }
        case 'wind': {
            floor(g, 50, 8);
            g.fillStyle = '#5a6794';
            g.fillRect(40, 27, 18, 31);
            g.fillStyle = '#f3f8fa';
            g.fillRect(40, 27, 18, 4);
            g.fillStyle = '#7fb0cc';
            for (let i = 0; i < 9; i++)
                g.fillRect(20 + ((i * 7) % 18), Math.round(50 - ((i * 17 + t * 60) % 48)), 1, 7);
            const lift = Math.min(1, Math.max(0, (t - 0.8) / 0.9));
            const x = t < 0.8 ? 6 + t * 28 : t < 2 ? 28.5 : Math.min(49, 28.5 + (t - 2) * 28);
            const feet = 51 - lift * 26 + (t > 2.35 ? 3 : 0);
            if (t < 0.8 || t > 2.35) {
                if (x >= 49)
                    return put(g, p.idle[Math.floor(t * 2) % 2], x, feet);
                return run(x, feet);
            }
            return put(g, p.jump, x, feet);
        }
        case 'wolf': {
            floor(g, 34, 6);
            const k = Math.min(1, Math.max(0, (t - 1.5) / 0.7));
            const x = t < 0.8 ? 6 + t * 10 : 14 + k * 30;
            const s = t < 0.8 ? art.wolf.walk[Math.floor(t * 7) % 2] : t < 1.5 ? art.wolf.extra.crouch : k < 1 ? art.wolf.extra.leap : art.wolf.walk[0];
            put(g, s, x, 35 - Math.sin(k * Math.PI) * 14);
            if (t > 0.8 && t < 1.5)
                mark(g, 29, 9);
            return;
        }
        case 'owl': {
            floor(g, 44, 6);
            const k = Math.min(1, Math.max(0, (t - 1) / 1.3));
            if (k > 0 && k < 1) {
                g.fillStyle = '#6f7fa8';
                for (let i = 0; i <= 12; i++)
                    g.fillRect(12 + i * 3, Math.round(12 + Math.sin((i / 12) * Math.PI) * 22), 1, 1);
            }
            if (t > 0.4 && t < 1)
                mark(g, 34, 5);
            const flap = art.owl.walk[Math.floor(t * 7) % 2];
            put(g, k > 0 && k < 1 ? art.owl.extra.dive : flap, 14 + k * 30, 20 + Math.sin(k * Math.PI) * 22);
            return;
        }
        case 'bell': {
            floor(g, 53, 5);
            const frozen = t > 1;
            const lean = Math.sin(Math.min(t, 1) * 3.1 + 2) * 0.6;
            demoBell(g, 34, 0, lean, frozen);
            const x = 34 + Math.sin(lean) * 27;
            const top = Math.cos(lean) * 27;
            if (t > 0.65 && !frozen)
                put(g, art.bolt[Math.floor(t * 12) % 2], 14 + (t - 0.65) * 42, 44);
            const k = Math.min(1, Math.max(0, (t - 1.5) / 0.7));
            if (t < 1.5)
                put(g, t > 0.5 ? p.cast : p.idle[0], 9, 54);
            else if (k < 1)
                put(g, k < 0.6 ? p.jump : p.fall, 9 + k * (x - 9), 54 + (top + 1 - 54) * k - Math.sin(k * Math.PI) * 9);
            else
                put(g, p.idle[Math.floor(t * 2) % 2], x, top + 1);
            return;
        }
        case 'fall': {
            const frozen = t > 0.9;
            demoFall(g, t, frozen);
            floor(g, 53, 5);
            if (t > 0.5 && !frozen)
                put(g, art.bolt[Math.floor(t * 12) % 2], 14 + (t - 0.5) * 34, 44);
            // Up one step, then the next.
            const at = [[9, 54], [29, 39], [44, 28]];
            const n = t < 1.4 ? -1 : t < 2.4 ? 0 : 1;
            const k = n < 0 ? 0 : Math.min(1, (t - [1.4, 2.4][n]) / 0.6);
            if (n < 0)
                put(g, t > 0.4 ? p.cast : p.idle[0], 9, 54);
            else if (k < 1)
                put(g, k < 0.6 ? p.jump : p.fall, at[n][0] + (at[n + 1][0] - at[n][0]) * k, at[n][1] + (at[n + 1][1] - at[n][1]) * k - Math.sin(k * Math.PI) * 9);
            else
                put(g, p.idle[Math.floor(t * 2) % 2], at[n + 1][0], at[n + 1][1]);
            return;
        }
        case 'wheel': {
            const a = (t / 4) * Math.PI * 2;
            demoWheel(g, 29, 40, 20, a);
            put(g, p.idle[Math.floor(t * 2) % 2], 29 - Math.cos(a) * 20, 41 - Math.sin(a) * 20);
            return;
        }
        case 'icicle': {
            floor(g, 34, 6);
            g.fillStyle = '#4a4a7c';
            g.fillRect(0, 0, W, 4);
            const drop = Math.max(0, t - 1.3);
            const y = 18 + drop * drop * 130;
            put(g, p.idle[Math.floor(t * 2) % 2], 13, 35);
            if (y < 34)
                put(g, art.icicle, 40 + (t > 0.5 && drop === 0 ? (Math.floor(t * 24) % 2) * 2 - 1 : 0), y);
            else if (t < 2.4)
                shards(g, 40, 30, t - 1.7);
            if (t > 0.5 && drop === 0) {
                g.fillStyle = '#ffd86b';
                g.fillRect(31, 9, 2, 1);
                g.fillRect(47, 9, 2, 1);
                g.fillRect(30, 13, 3, 1);
                g.fillRect(47, 13, 3, 1);
            }
            return;
        }
        case 'sprite': {
            g.fillStyle = '#6f5fa8';
            for (let i = 0; i <= 12; i++)
                g.fillRect(12 + i * 3, Math.round(28 - Math.sin((i / 12) * Math.PI) * 9), 1, 1);
            const a = (t / 3) * Math.PI * 2;
            const c = Math.sin(a);
            const turning = Math.abs(c) > 0.86;
            const x = 29 + c * 17;
            put(g, turning && Math.floor(t * 10) % 2 ? art.sprite.white[0] : art.sprite.walk[Math.floor(t * 5) % 2], x, 35 - Math.cos(Math.asin(c)) * 9, Math.cos(a) > 0 ? 1 : -1);
        }
    }
}
/** Draws a demonstration in the middle of its own small canvas. */
export function drawDemo(c, art, demo, t, mode, calm) {
    const g = c.getContext('2d');
    const b = BOARDS[demo];
    c.width = W;
    c.height = DEMO_H;
    g.fillStyle = '#182b46';
    g.fillRect(0, 0, W, DEMO_H);
    const top = Math.floor((DEMO_H - b.h) / 2);
    g.beginPath();
    g.rect(0, top, W, b.h);
    g.clip();
    g.translate(0, top);
    scene(g, art, demo, calm ? b.still : t % b.loop, mode);
}
