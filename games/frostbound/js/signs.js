// The trail signs: small animated pictures, so nobody has to stop and read.
const W = 58;
/** Inside height of each picture, and how long it takes to play. */
const BOARDS = {
    move: { h: 42, loop: 2.4, still: 0.3 },
    jump: { h: 56, loop: 2.4, still: 1 },
    wand: { h: 40, loop: 3.6, still: 3.2 },
    perch: { h: 58, loop: 3.4, still: 1.6 },
    troll: { h: 34, loop: 2.8, still: 1.2 },
    ice: { h: 40, loop: 2.8, still: 1.6 },
    hut: { h: 40, loop: 3, still: 2 },
    icicle: { h: 40, loop: 2.8, still: 1 },
    sprite: { h: 40, loop: 3, still: 0.75 },
    bear: { h: 34, loop: 2.8, still: 1.2 },
};
// 3 by 5 letters, one octal digit per row.
const LETTERS = { A: '25755', C: '34443', D: '65556', E: '74647', J: '11152', M: '57755', N: '65555', P: '65644', S: '34216', U: '55557', W: '55775', X: '55255' };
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
function button(g, mode, what, cx, y, down) {
    if (mode === 'pad') {
        const dpad = what === 'left' || what === 'right';
        for (const [name, dx, dy] of [['up', 0, 0], ['left', -4, 4], ['right', 4, 4], ['jump', 0, 8]]) {
            const lit = name === (what === 'wand' ? 'left' : what);
            g.fillStyle = lit ? (down ? '#ffffff' : '#e3cd92') : '#55718f';
            g.fillRect(cx + dx - 1, y + dy, 3, 3);
        }
        if (dpad) {
            g.fillStyle = '#55718f';
            g.fillRect(cx - 1, y + 3, 3, 5);
        }
        return;
    }
    const text = mode === 'touch' ? (what === 'jump' ? 'JUMP' : 'WAND') : what === 'jump' ? 'SPACE' : 'X';
    const arrows = what === 'left' || what === 'right';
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
    if (arrows)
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
function shards(g, x, y, t) {
    for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        const d = 2 + Math.min(1, t * 3) * (4 + (i % 4) * 2);
        const s = 1 + (i % 3);
        g.fillStyle = ['#f3f8fa', '#a4dcee', '#579fc7'][i % 3];
        g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d + t * t * 6), s, s);
    }
}
function scene(g, art, hint, t, mode) {
    const p = art.princess;
    const run = (x, feet, dir = 1) => put(g, p.run[Math.floor(t * 11) % 6], x, feet, dir);
    switch (hint) {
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
        case 'troll':
        case 'bear': {
            floor(g, 28, 6);
            const set = art[hint];
            const warn = t > 0.9 && t < 1.6;
            const x = t < 0.9 ? 8 + t * 6 : warn ? 13 : 13 + (t - 1.6) * (hint === 'bear' ? 62 : 44);
            const s = warn && hint === 'bear' ? set.extra.up : set.walk[Math.floor(t * (t > 1.6 ? 12 : 5)) % 2];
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
/** Draws a sign with its feet at (x, y) on the screen. */
export function drawSign(g, art, hint, x, y, t, mode, calm) {
    const b = BOARDS[hint];
    const left = x - W / 2;
    const top = y - 13 - b.h;
    for (const dx of [-20, 17]) {
        g.fillStyle = '#141d31';
        g.fillRect(x + dx - 1, y - 14, 5, 15);
        g.fillStyle = '#7a5140';
        g.fillRect(x + dx, y - 14, 3, 14);
        g.fillStyle = '#f3f8fa';
        g.fillRect(x + dx - 1, y - 1, 5, 2);
    }
    g.fillStyle = '#141d31';
    g.fillRect(left - 4, top - 4, W + 8, b.h + 8);
    g.fillStyle = '#a3714f';
    g.fillRect(left - 3, top - 3, W + 6, b.h + 6);
    g.fillStyle = '#7a5140';
    g.fillRect(left - 3, top + b.h + 1, W + 6, 2);
    g.fillStyle = '#182b46';
    g.fillRect(left, top, W, b.h);
    g.save();
    g.beginPath();
    g.rect(left, top, W, b.h);
    g.clip();
    g.translate(left, top);
    scene(g, art, hint, calm ? b.still : t % b.loop, mode);
    g.restore();
    // Snow along the top edge.
    g.fillStyle = '#f3f8fa';
    for (let i = 0; i < W + 8; i++)
        g.fillRect(left - 4 + i, top - 6, 1, 3 + ((i * 7) % 11 < 4 ? 1 : 0));
}
