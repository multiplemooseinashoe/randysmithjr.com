// Every sound is made here from plain waves, so there are no audio files to load.
const KEY = 'frostbound:v1:sound';
/** The tune, one character per beat: a music-box waltz of 24 bars. Dots hold the last note. */
const TUNE = 'BdgE.BceaF.dgfdb.fEcE.d.EgbagEd.BA.dEcgfEdg.....e.bg.ea.gE..cEgf.dgbad..';
const CHORDS = ['G', 'e', 'C', 'D', 'G', 'b', 'C', 'D', 'e', 'C', 'G', 'D', 'C', 'D', 'G', 'G', 'e', 'G', 'C', 'e', 'C', 'D', 'G', 'D'];
// Semitones from the G below middle C.
const NOTE = { G: 12, A: 14, B: 16, c: 17, d: 19, E: 21, e: 21, f: 23, F: 23, g: 24, a: 26, b: 28 };
const CHORD = { G: [0, 7, 16], e: [-3, 9, 12], C: [5, 9, 12], D: [7, 11, 14], b: [4, 11, 14] };
const BEAT = 60 / 116;
/** The mountain has its own, slow and open, four beats to a bar over 16 bars. */
const CALM = 'd..Bg...e..dA...B.d.g.f.e.......g..ed...B.d.G...e.g.d.A.B.A.G...';
const CALM_CHORDS = ['G', 'e', 'C', 'D', 'G', 'e', 'C', 'D', 'C', 'b', 'e', 'C', 'C', 'b', 'D', 'G'];
/** Low note first, then three that ripple above it. */
const WIDE = { G: [-12, 7, 16, 19], e: [-15, 9, 12, 19], C: [-7, 9, 12, 16], D: [-5, 7, 14, 21], b: [-8, 11, 14, 19] };
const CALM_BEAT = 60 / 66;
/** The tower's is for bells, like a carillon: four beats to a bar over 16 bars. */
const PEAL = 'g.d.e.B.c.e.d...B.d.g.e.e.c.A...c.egd.B.c.egA.d.g.fec.e.d.A.G...';
const PEAL_CHORDS = ['G', 'e', 'C', 'D', 'G', 'e', 'C', 'D', 'C', 'G', 'C', 'D', 'e', 'C', 'D', 'G'];
const PEAL_BEAT = 60 / 104;
/** The mill's is a brisk waltz of 16 bars, like something turning. */
const MILL = 'Bdgd.Bcege.cAdfd.ABgfd..egbg.eceag.efedA.fgdBG..';
const MILL_CHORDS = ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G', 'e', 'e', 'C', 'C', 'D', 'D', 'G', 'G'];
const MILL_BEAT = 60 / 138;
const hertz = (semi) => 196 * 2 ** (semi / 12);
export class Sound {
    constructor() {
        this.choice = { effects: true, music: true };
        this.ctx = null;
        this.playing = false;
        this.beat = 0;
        this.nextBeat = 0;
        this.shift = 0;
        this.pace = BEAT;
        this.tune = 'waltz';
        this.streak = 0;
        this.lastFlake = 0;
        try {
            const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
            if (saved && typeof saved === 'object')
                for (const k of ['effects', 'music'])
                    if (saved[k] === false)
                        this.choice[k] = false;
        }
        catch {
            // Both stay on.
        }
    }
    toggle(k) {
        this.choice[k] = !this.choice[k];
        try {
            localStorage.setItem(KEY, JSON.stringify(this.choice));
        }
        catch {
            // The choice still holds until the page closes.
        }
        this.wake();
        this.level();
        if (k === 'effects' && this.choice.effects)
            this.chime(0);
    }
    /** Browsers only allow sound after a tap or a key, so this runs on every one of them. */
    wake(always = false) {
        if (!always && !this.choice.effects && !this.choice.music)
            return;
        if (!this.ctx) {
            const Audio = window.AudioContext ?? window.webkitAudioContext;
            if (!Audio)
                return;
            try {
                this.ctx = new Audio();
            }
            catch {
                return;
            }
            const out = this.ctx.createDynamicsCompressor();
            out.connect(this.ctx.destination);
            this.out = out;
            this.effects = this.ctx.createGain();
            this.music = this.ctx.createGain();
            this.effects.connect(out);
            this.music.connect(out);
            this.hiss = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
            const data = this.hiss.getChannelData(0);
            for (let i = 0; i < data.length; i++)
                data[i] = Math.random() * 2 - 1;
            this.music.gain.value = 0;
            this.level();
        }
        if (this.ctx.state !== 'running')
            void this.ctx.resume().catch(() => { });
    }
    /** Sound is wanted, but the browser is holding it back. */
    get blocked() {
        return (this.choice.effects || this.choice.music) && this.ctx?.state !== 'running';
    }
    /** Plays a short tune whatever the switches say. False if the browser won't let it. */
    async test() {
        this.wake(true);
        if (!(await this.started())) {
            // iOS can leave a sound system stuck after a call or another app. A new one usually works.
            void this.ctx?.close().catch(() => { });
            this.ctx = null;
            this.wake(true);
            if (!(await this.started()))
                return false;
        }
        const t = this.ctx.currentTime + 0.02;
        [12, 16, 19, 24].forEach((n, i) => this.tone(hertz(n), t + i * 0.14, i === 3 ? 0.9 : 0.3, 'triangle', 0.3, undefined, this.out));
        return true;
    }
    async started() {
        for (let i = 0; i < 10 && this.ctx?.state !== 'running'; i++)
            await new Promise((r) => setTimeout(r, 60));
        return this.ctx?.state === 'running';
    }
    sleep() {
        if (this.ctx?.state === 'running')
            void this.ctx.suspend().catch(() => { });
    }
    /** Music runs while the game does, and fades out for menus. */
    play(on) {
        if (on && !this.playing)
            this.nextBeat = 0;
        this.playing = on;
        this.level();
    }
    /** The second level plays the first one's tune, lower and slower. The others have their own. */
    restart(level = 'trail') {
        [this.shift, this.pace] = ({ trail: [0, BEAT], sea: [-5, BEAT * 1.22], peak: [0, CALM_BEAT], tower: [0, PEAL_BEAT], mill: [0, MILL_BEAT] })[level];
        this.tune = level === 'peak' ? 'calm' : level === 'tower' ? 'peal' : level === 'mill' ? 'mill' : 'waltz';
        this.beat = 0;
        this.streak = 0;
    }
    level() {
        if (!this.ctx)
            return;
        const t = this.ctx.currentTime;
        this.effects.gain.setTargetAtTime(this.choice.effects ? 0.5 : 0, t, 0.02);
        this.music.gain.setTargetAtTime(this.choice.music && this.playing ? 0.2 : 0, t, 0.12);
    }
    /** Once per frame: writes the next few notes a moment before they're due. */
    tick() {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running' || !this.playing || !this.choice.music)
            return;
        if (this.nextBeat < ctx.currentTime)
            this.nextBeat = ctx.currentTime + 0.05;
        while (this.nextBeat < ctx.currentTime + 0.25) {
            const t = this.nextBeat;
            if (this.tune === 'calm' || this.tune === 'peal') {
                if (this.tune === 'calm')
                    this.calmBeat(t);
                else
                    this.pealBeat(t);
                this.beat++;
                this.nextBeat += this.pace;
                continue;
            }
            const [tune, chords] = this.tune === 'mill' ? [MILL, MILL_CHORDS] : [TUNE, CHORDS];
            const note = tune[this.beat % tune.length];
            if (note !== '.') {
                this.tone(hertz(NOTE[note] + this.shift), t, 1.1, 'triangle', 0.5, undefined, this.music);
                this.tone(hertz(NOTE[note] + 12 + this.shift), t, 0.5, 'sine', 0.16, undefined, this.music);
            }
            const chord = CHORD[chords[Math.floor(this.beat / 3) % chords.length]];
            const n = this.beat % 3;
            this.tone(hertz(chord[n] - (n ? 0 : 12) + this.shift), t, n ? 0.45 : 1.2, 'sine', n ? 0.22 : 0.5, undefined, this.music);
            this.beat++;
            this.nextBeat += this.pace;
        }
    }
    /** One beat of the calm tune: a soft voice, a ripple under it, and a long chord at the top of each bar. */
    calmBeat(t) {
        const note = CALM[this.beat % CALM.length];
        const n = this.beat % 4;
        const chord = WIDE[CALM_CHORDS[Math.floor(this.beat / 4) % CALM_CHORDS.length]];
        if (note !== '.') {
            this.tone(hertz(NOTE[note]), t, 3.2, 'sine', 0.42, undefined, this.music, 0.07);
            this.tone(hertz(NOTE[note] + 12), t, 1.8, 'sine', 0.07, undefined, this.music, 0.05);
        }
        this.tone(hertz(chord[1 + (n % 3)]), t, 1.6, 'sine', 0.13, undefined, this.music, 0.03);
        this.tone(hertz(chord[1 + ((n + 1) % 3)] + 12), t + this.pace / 2, 1.4, 'sine', 0.07, undefined, this.music, 0.03);
        if (n)
            return;
        this.tone(hertz(chord[0]), t, 4.4, 'triangle', 0.3, undefined, this.music, 0.35);
        for (const c of chord.slice(1))
            this.tone(hertz(c), t, 4.4, 'sine', 0.1, undefined, this.music, 0.9);
    }
    /** One beat of the bells: a struck note with a bell's overtones, over a low one at the top of each bar and a light one off the beat. */
    pealBeat(t) {
        const note = PEAL[this.beat % PEAL.length];
        const n = this.beat % 4;
        const chord = WIDE[PEAL_CHORDS[Math.floor(this.beat / 4) % PEAL_CHORDS.length]];
        if (note !== '.')
            this.bell(hertz(NOTE[note]), t, 1.9, 0.4, this.music);
        if (n % 2)
            this.tone(hertz(chord[1 + (n >> 1)] + 12), t, 0.6, 'sine', 0.1, undefined, this.music);
        if (n === 0)
            this.bell(hertz(chord[0]), t, 2.6, 0.42, this.music);
        if (n === 2)
            this.tone(hertz(chord[2]), t, 1.1, 'sine', 0.15, undefined, this.music);
    }
    /** A struck bell: the note and three overtones that fade sooner. */
    bell(freq, at, length, loud, out = this.effects) {
        for (const [times, share, last] of [[1, 1, 1], [2, 0.4, 0.7], [2.76, 0.22, 0.45], [5.4, 0.07, 0.2]])
            this.tone(freq * times, at, length * last, 'sine', loud * share, undefined, out);
    }
    tone(freq, at, length, type, loud, to, out = this.effects, attack = 0.008) {
        const ctx = this.ctx;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, at);
        if (to)
            o.frequency.exponentialRampToValueAtTime(to, at + length);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(loud, at + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length);
        o.connect(g).connect(out);
        o.start(at);
        o.stop(at + length + 0.02);
    }
    noise(at, length, freq, loud, to = freq) {
        const ctx = this.ctx;
        const s = ctx.createBufferSource();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        s.buffer = this.hiss;
        f.type = 'bandpass';
        f.Q.value = 1.2;
        f.frequency.setValueAtTime(freq, at);
        f.frequency.exponentialRampToValueAtTime(to, at + length);
        g.gain.setValueAtTime(loud, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length);
        s.connect(f).connect(g).connect(this.effects);
        s.start(at, Math.random() * 0.4, length + 0.02);
    }
    /** Snowflakes picked up close together climb a scale. */
    chime(step) {
        if (!this.ctx)
            return;
        const t = this.ctx.currentTime;
        const semi = 24 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(step, 7)];
        this.tone(hertz(semi), t, 0.35, 'sine', 0.3);
        this.tone(hertz(semi + 7), t + 0.06, 0.45, 'sine', 0.2);
    }
    squeak(t) {
        this.tone(980, t, 0.07, 'triangle', 0.28, 1500);
        this.tone(1250, t + 0.09, 0.1, 'triangle', 0.24, 820);
    }
    handle(e) {
        const ctx = this.ctx;
        if (!ctx || ctx.state !== 'running' || !this.choice.effects)
            return;
        const t = ctx.currentTime;
        switch (e.type) {
            case 'flake':
                this.streak = t - this.lastFlake < 1.6 ? this.streak + 1 : 0;
                this.lastFlake = t;
                return this.chime(this.streak);
            case 'jump':
                return this.tone(330, t, 0.13, 'triangle', 0.24, 640);
            case 'cast':
                return this.tone(1400, t, 0.16, 'sine', 0.1, 2300);
            case 'charged':
                [36, 43].forEach((n, i) => this.tone(hertz(n), t + i * 0.07, 0.4, 'sine', 0.14));
                return;
            case 'blast':
                this.noise(t, 0.6, 900, 0.4, 5200);
                this.tone(190, t, 0.5, 'triangle', 0.34, 760);
                return;
            case 'mount':
                return this.tone(hertz(12), t, 0.16, 'triangle', 0.26, hertz(21));
            case 'dismount':
                return this.tone(hertz(21), t, 0.16, 'triangle', 0.2, hertz(12));
            case 'gust':
                return this.noise(t, 0.8, 380, 0.34, 1500);
            case 'ring':
                return this.bell(hertz(16), t, 1.8, 0.4);
            case 'poof':
                return this.noise(t, 0.5, 900, 0.3, 260);
            case 'smash':
                return this.tone(720, t, 0.2, 'triangle', 0.2, 180);
            case 'thud':
                this.noise(t, 0.14, 700, 0.3, 200);
                return this.tone(110, t, 0.14, 'triangle', 0.3, 60);
            case 'blastEnd':
                return this.noise(t, 0.3, 5000, 0.2, 1800);
            case 'freeze':
                this.noise(t, 0.28, 3200, 0.22, 7000);
                [31, 35, 38, 43].forEach((n, i) => this.tone(hertz(n), t + i * 0.035, 0.4, 'sine', 0.11));
                if (e.kind === 'penguin')
                    this.squeak(t);
                return;
            case 'thaw':
                return this.tone(700, t, 0.18, 'sine', 0.12, 380);
            case 'return':
                return this.tone(300, t, 0.2, 'sine', 0.1, 520);
            case 'splash':
                this.noise(t, 0.45, 1500, 0.4, 420);
                return this.tone(240, t, 0.25, 'sine', 0.2, 90);
            case 'icicle':
                return this.noise(t, 0.2, 4200, 0.25, 1800);
            case 'defeat':
                if (e.shattered) {
                    this.noise(t, 0.38, 5200, 0.5, 1500);
                    [47, 42, 50, 38, 45].forEach((n, i) => this.tone(hertz(n), t + 0.02 + i * 0.045, 0.22, 'sine', 0.12));
                }
                else {
                    this.tone(260, t, 0.14, 'triangle', 0.35, 130);
                    if (e.kind === 'penguin')
                        this.squeak(t + 0.03);
                }
                return;
            case 'hurt':
                return this.tone(300, t, 0.26, 'triangle', 0.35, 140);
            case 'checkpoint':
                for (const [n, loud] of [[12, 0.4], [24, 0.22], [31, 0.13], [40, 0.07]])
                    this.tone(hertz(n), t, 1.8, 'sine', loud);
                this.tone(hertz(19), t + 0.28, 1.6, 'sine', 0.28);
                return;
            case 'down':
                [16, 12, 9, 4].forEach((n, i) => this.tone(hertz(n), t + i * 0.16, 0.35, 'triangle', 0.24));
                return;
            case 'gate':
                [[12, 0], [16, 0.16], [19, 0.32], [24, 0.48], [19, 0.72], [24, 0.88]].forEach(([n, at], i) => {
                    const long = i === 5 ? 1.6 : 0.28;
                    this.tone(hertz(n), t + at, long, 'triangle', 0.32);
                    this.tone(hertz(n - 5), t + at, long, 'triangle', 0.15);
                    this.tone(hertz(n + 12), t + at, long, 'sine', 0.1);
                });
        }
    }
    /** The great bell at the end of the tower. */
    toll() {
        if (this.ctx?.state === 'running' && this.choice.effects)
            this.bell(hertz(0), this.ctx.currentTime, 3.2, 0.6);
    }
    /** Water rushes in and the mill wheel creaks round. */
    mill() {
        if (this.ctx?.state !== 'running' || !this.choice.effects)
            return;
        const t = this.ctx.currentTime;
        this.noise(t, 0.95, 500, 0.4, 1600);
        [0, 0.7, 1.4].forEach((at) => this.tone(92, t + at, 0.4, 'triangle', 0.26, 128));
    }
    /** One soft bell per palace window. */
    window(i) {
        if (this.ctx?.state === 'running')
            this.tone(hertz([12, 16, 19, 24, 28, 31, 36][i % 7]), this.ctx.currentTime, 0.9, 'sine', 0.16);
    }
}
