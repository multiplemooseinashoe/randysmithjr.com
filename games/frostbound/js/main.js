import { STEP, VIEW_H, VIEW_W } from './config.js';
import { buildArt } from './art.js';
import { ACTIONS, Input } from './input.js';
import { Cues } from './cues.js';
import { DEMOS, drawDemo } from './demos.js';
import { buildLevel, LEVELS } from './level.js';
import { loadCrown, saveCrown } from './crown.js';
import { KINDS, loadSidekick, saveSidekick, Sidekick } from './sidekick.js';
import { Run } from './sim.js';
import { Sound } from './sound.js';
import { levelOpen, openLevel, SCORE_KEYS, Scores } from './storage.js';
import { View } from './view.js';
const $ = (id) => {
    const el = document.getElementById(id);
    if (!el)
        throw new Error(`Missing #${id}`);
    return el;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const points = (n) => n.toLocaleString('en-US');
const PRESS = (m, what) => (what === 'jump' ? { keys: 'Press Space', pad: 'Press the bottom button', touch: 'Tap Jump' } : { keys: 'Press X', pad: 'Press the left button', touch: 'Tap Wand' })[m];
const WALK = { keys: 'Use the arrow keys, or A and D.', pad: 'Use the D-pad or the left stick.', touch: 'Use the arrows on the left.' };
/** Read out by screen readers when a prompt appears. */
const CUES = {
    move: (m) => `To walk: ${WALK[m]}`,
    jump: (m) => `${PRESS(m, 'jump')} to jump up the step.`,
    freeze: (m) => `${PRESS(m, 'wand')} to freeze the creature.`,
    climb: (m) => `It’s frozen. ${PRESS(m, 'jump')} to hop on top, then again to reach the snowflake.`,
    shatter: (m) => `${PRESS(m, 'wand')} again to shatter it.`,
    icicle: () => 'Watch out for the icicle.',
    ride: (m) => `${{ keys: 'Press C', pad: 'Press the top button', touch: 'Tap Ride' }[m]} to ride your sidekick and jump higher.`,
    bell: (m) => `${PRESS(m, 'wand')} to freeze the bell. Then you can stand on it.`,
    fall: (m) => `${PRESS(m, 'wand')} to freeze the waterfall. Then you can climb it.`,
};
const HELP = {
    move: ['Walk', (m) => WALK[m]],
    jump: ['Jump', (m) => `${PRESS(m, 'jump')}. Hold it to jump higher.`],
    wand: ['Freeze and shatter', (m) => `${PRESS(m, 'wand')} once to freeze a creature, and again to shatter it.`],
    perch: ['Climb on the ice', () => 'A frozen creature is a step. Hop on top of it to reach high snowflakes.'],
    blast: ['Giant ice blast', (m) => `${{ keys: 'Hold V', pad: 'Hold the right button', touch: 'Hold Blast' }[m]} until it glows, then let go. It freezes everything in its way, and for longer.`],
    ride: ['Ride your sidekick', (m) => `Pick one on the title screen, then ${{ keys: 'press C', pad: 'press the top button', touch: 'tap Ride' }[m]} to get on or off. You’ll jump much higher.`],
    smash: ['Smash the ice', (m) => `When a creature is frozen, jump above it and ${{ keys: 'press Down', pad: 'press down on the D-pad', touch: 'tap the down arrow' }[m]} in the air. You’ll drop straight through the ice.`],
    hut: ['Lanterns', () => 'Walk past a lantern to light it. If you fall, you’ll come back there.'],
    troll: ['Frost troll', () => 'Slow until you get close. The yellow mark means it’s about to run.'],
    walrus: ['Walrus', () => 'It rears up, then flops down and slides at you. It’s fast at first and slows down.'],
    floe: ['Floating ice', () => 'These blocks go up and down. Jump at the top to reach higher. Don’t fall in, because the water is cold.'],
    ice: ['Slippery ice', () => 'Let go early, because you’ll slide before you stop.'],
    icicle: ['Icicles', () => 'They shake before they drop. Keep moving or wait them out.'],
    sprite: ['Ice sprite', () => 'It flashes white just before it turns around.'],
    wind: ['Rising wind', () => 'Step into it and it lifts you, then steer off at the top. Some gusts stop and start, so watch the pinwheel. Smashing drops you straight through.'],
    wolf: ['Arctic wolf', () => 'It crouches, then leaps at you. Freeze it while it’s crouching, or run underneath.'],
    owl: ['Snowy owl', () => 'It hovers, then swoops down and up again. Jump on its head when it’s low.'],
    bell: ['Swinging bell', () => 'Freeze it and it stops, so you can climb on top. A moving one knocks you back, but land on top and you’ll bounce.'],
    hedgehog: ['Hedgehog', () => 'It curls into a ball, then rolls at you. Freeze it or hop over.'],
    fall: ['Waterfall', () => 'Freeze it and it turns into stairs. They last a good while, and another spell keeps them frozen for longer.'],
    wheel: ['Mill wheel', () => 'Hop on a board as it comes up, and off at the top. A spell stops the wheel for a moment.'],
    bear: ['Bear cub', () => 'It stands up before it rushes. That’s your chance to freeze it.'],
};
const STEP_TEXT = {
    left: 'Press left on the D-pad',
    right: 'Press right on the D-pad',
    down: 'Press down on the D-pad',
    jump: 'Press the button for jump',
    wand: 'Press the button for the wand',
    ride: 'Press the button to ride your sidekick',
    blast: 'Press the button for the ice blast',
    pause: 'Press the button for pause',
};
/** What the page says about each level. */
const PLACES = {
    trail: { name: 'The Snowflake Trail', won: 'You reached the palace', reached: 'Reached the palace', sum: 'level 1' },
    sea: { name: 'The Frozen Sea', won: 'You lit the lighthouse', reached: 'Reached the lighthouse', sum: 'level 2' },
    peak: { name: 'The Windy Peak', won: 'You opened the observatory', reached: 'Reached the observatory', sum: 'level 3' },
    tower: { name: 'The Bell Tower', won: 'You rang the great bell', reached: 'Rang the great bell', sum: 'level 4' },
    mill: { name: 'The Meltwater Mill', won: 'You started the mill', reached: 'Started the mill', sum: 'level 5' },
};
/** iPhones have no full screen for web pages, only for ones opened from the Home Screen. */
const canFill = document.fullscreenEnabled;
const onPhone = /iPhone|iPod/.test(navigator.userAgent);
const fromHome = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const after = (id) => LEVELS[LEVELS.indexOf(id) + 1];
class Game {
    boardsFor(id) {
        const board = (m) => new Scores(() => localStorage, SCORE_KEYS[id][m]);
        return { classic: board('classic'), adventure: board('adventure') };
    }
    find(id) {
        var _a;
        return ((_a = this.levels)[id] ?? (_a[id] = buildLevel(id)));
    }
    constructor(art) {
        this.art = art;
        this.root = $('game');
        this.canvas = $('screen');
        this.levels = {};
        /** The level being played, or picked last. */
        this.level = this.find('trail');
        /** Finishing a level opens the next. */
        this.opened = new Set(['trail']);
        this.input = new Input(this.root);
        this.boards = {
            trail: this.boardsFor('trail'),
            sea: this.boardsFor('sea'),
            peak: this.boardsFor('peak'),
            tower: this.boardsFor('tower'),
            mill: this.boardsFor('mill'),
        };
        this.sound = new Sound();
        /** The mode played last, or picked in High Scores. */
        this.mode = 'classic';
        this.showing = 'classic';
        this.showingLevel = 'trail';
        this.cues = new Cues();
        /** Which demonstration How to play is on. */
        this.demo = 0;
        /** Seconds of play with the sound held back by the browser. */
        this.silent = 0;
        this.panel = 'title';
        /** Where Back goes from High Scores, Controls and the questions. */
        this.trail = [];
        this.frame = 0;
        this.last = 0;
        this.spare = 0;
        this.openedAt = 0;
        this.saved = false;
        this.touchWanted = matchMedia('(pointer: coarse)').matches;
        this.touchForced = false;
        this.hudText = '';
        /** Set while the game itself is turning full screen off. */
        this.leaving = false;
        this.noteTimer = 0;
        this.onYes = () => { };
        this.cleanup = [];
        // ---- The loop: one for the life of the page, however many runs are played.
        this.tick = (now) => {
            this.frame = requestAnimationFrame(this.tick);
            // A long gap means the tab was asleep. Don't try to catch up.
            const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
            this.last = now;
            this.input.poll(now);
            this.sound.tick();
            if (this.panel === null) {
                this.spare += dt;
                while (this.spare >= STEP) {
                    this.spare -= STEP;
                    this.run.step(this.input.read(), STEP);
                    this.cues.update(this.run);
                    for (const e of this.run.events) {
                        this.view.handle(e, this.run);
                        this.sound.handle(e);
                    }
                    this.run.events.length = 0;
                    this.view.update(this.run, STEP);
                }
                this.hud();
                this.soundNote(dt);
                if (this.run.finished)
                    this.end();
            }
            else if (this.panel === 'title' || this.trail[0] === 'title' || this.view.ending >= 0)
                this.view.update(this.run, Math.min(dt, 0.05));
            this.view.cue = this.panel === null ? this.cues.now : null;
            if (this.panel === 'help')
                drawDemo($('help-pic'), this.art, DEMOS[this.demo], Math.max(0, now - this.openedAt) / 1000, this.input.mode, this.view.calm);
            this.view.draw(this.run);
            if (this.trail[0] === 'title' || this.panel === 'title')
                this.view.drawTitle();
        };
        for (const id of LEVELS) {
            const next = after(id);
            if (next && levelOpen(() => localStorage, next, Object.values(this.boards[id])))
                this.opened.add(next);
        }
        this.view = new View(this.canvas, this.level, art);
        this.run = new Run(this.level);
        this.view.reset(this.run);
        this.view.onWindow = (i) => this.sound.window(i);
        this.view.onMill = () => this.sound.mill();
        this.view.onToll = () => this.sound.toll();
        const calm = matchMedia('(prefers-reduced-motion: reduce)');
        this.view.calm = calm.matches;
        const stop = new AbortController();
        const opt = { signal: stop.signal };
        calm.addEventListener('change', () => (this.view.calm = calm.matches), opt);
        this.cleanup.push(() => stop.abort(), this.input.listen());
        this.input.onMode = () => this.showControls();
        this.input.onPause = () => this.pause();
        this.input.onMenu = (m) => this.menu(m);
        this.input.onFull = () => void this.fill();
        document.addEventListener('fullscreenchange', () => {
            // Esc leaves full screen without the game hearing about it, so stop there too.
            if (!document.fullscreenElement && !this.leaving)
                this.pause();
            this.leaving = false;
            this.showFull();
        }, opt);
        this.input.onPadChange = (on) => {
            if (!on && this.input.playing)
                this.pause('The controller disconnected. Reconnect it, or carry on with the keyboard or touch buttons.');
            this.showControls();
        };
        for (const type of ['pointerup', 'keydown', 'click'])
            addEventListener(type, () => this.sound.wake(), opt);
        this.root.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-do]');
            if (b?.dataset.pet !== undefined) {
                const kind = KINDS.find((k) => k === b.dataset.pet) ?? null;
                saveSidekick(kind);
                this.pickSidekick(kind);
            }
            if (b?.dataset.crown !== undefined)
                this.wearCrown(b.dataset.crown === 'frost');
            if (b?.dataset.level)
                this.goTo(b.dataset.level);
            if (b?.dataset.mode)
                this.mode = b.dataset.mode;
            if (b)
                this.act(b.dataset.do);
        }, opt);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden)
                return;
            this.pause();
            this.sound.sleep();
        }, opt);
        addEventListener('blur', () => this.pause(), opt);
        addEventListener('resize', () => this.fit(), opt);
        addEventListener('pagehide', (e) => !e.persisted && this.destroy(), opt);
        // A touch anywhere on the game brings the touch buttons back.
        this.root.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch')
                return;
            this.touchWanted = true;
            if (this.input.mode === 'keys' || (this.input.mode === 'pad' && this.input.playing)) {
                this.input.mode = 'touch';
                this.showControls();
            }
        }, opt);
        if (this.touchWanted)
            this.input.mode = 'touch';
        this.touchPads(opt);
        this.decorate();
        this.pickSidekick(loadSidekick());
        this.showCrown();
        this.showSound();
        this.showFull();
        this.open('title');
        this.showControls();
        this.root.classList.add('ready');
        this.last = performance.now();
        this.frame = requestAnimationFrame(this.tick);
    }
    destroy() {
        cancelAnimationFrame(this.frame);
        for (const fn of this.cleanup)
            fn();
        document.documentElement.classList.remove('frostbound-playing');
    }
    // ---- Runs
    goTo(id) {
        if (this.level.id === id)
            return;
        this.level = this.find(id);
        this.view.show(this.level);
        this.pickSidekick(this.view.sidekick?.kind ?? null);
        this.run = new Run(this.level);
        this.view.reset(this.run);
    }
    start() {
        this.run = new Run(this.level, this.mode);
        this.run.pet = !!this.view.sidekick;
        this.cues = new Cues();
        this.silent = 0;
        this.sound.restart(this.level.id);
        this.view.reset(this.run);
        this.saved = false;
        this.resume();
    }
    resume() {
        this.panel = null;
        this.trail = [];
        this.spare = 0;
        this.input.clear();
        this.input.flush();
        this.input.playing = true;
        this.sound.wake();
        this.sound.play(true);
        this.showPanel();
        this.canvas.focus({ preventScroll: true });
    }
    pause(notice = '') {
        if (!this.input.playing)
            return;
        // Nothing to pause once the run is decided.
        if (this.run.phase !== 'running')
            return;
        // A blast she was holding shouldn't go off when play resumes.
        this.run.player.charge = 0;
        $('pause-note').textContent = notice;
        $('pause-note').hidden = !notice;
        this.open('pause');
    }
    end() {
        if (this.saved)
            return;
        this.saved = true;
        const r = this.run;
        const won = r.phase === 'won';
        const scores = this.boards[r.level.id][r.mode];
        const before = scores.best;
        const entry = { score: r.score, flakes: r.taken.size, seconds: Math.floor(r.time), completed: won, at: new Date().toISOString() };
        const place = scores.add(entry);
        const status = r.score > before ? (before ? `A new personal best. The old one was ${points(before)}.` : 'Your first score on the board.') : place ? `Number ${place} on your list. Your best is ${points(before)}.` : `Your best is ${points(before)}.`;
        const id = won ? 'won' : 'over';
        $(`${id}-score`).textContent = points(r.score);
        $(`${id}-best`).textContent = status;
        if (won && r.bonuses) {
            const b = r.bonuses;
            const played = r.score - b.palace - b.hearts - b.flakes - b.time;
            const all = r.taken.size === this.level.flakes.length;
            const rows = [
                ['Snowflakes and creatures', played],
                [PLACES[r.level.id].reached, b.palace],
                [all ? 'Every snowflake' : `Snowflake bonus: ${r.taken.size} of ${this.level.flakes.length}`, b.flakes],
            ];
            if (!r.adventure)
                rows.splice(2, 0, [`Hearts left: ${r.player.hearts}`, b.hearts]);
            if (!r.adventure)
                rows.push([`Time: ${clock(r.time)}`, b.time]);
            this.rows($('won-rows'), rows);
            $('won-crown').hidden = !all;
            if (all && loadCrown() === null)
                this.wearCrown(true);
            const onward = after(r.level.id);
            const fresh = !!onward && !this.opened.has(onward);
            if (onward) {
                this.opened.add(onward);
                openLevel(() => localStorage, onward);
                $('won-new').textContent = `${PLACES[onward].sum.replace('l', 'L')}, ${PLACES[onward].name}, is open.`;
            }
            $('won-name').textContent = PLACES[r.level.id].won;
            $('won').setAttribute('aria-label', PLACES[r.level.id].won);
            $('won-new').hidden = !fresh;
            // The next thing to do is the next level. After the last one, it's another go or a pick of any.
            const next = $('won-other');
            next.dataset.do = onward ? 'start' : 'play';
            if (onward)
                next.dataset.level = onward;
            else
                delete next.dataset.level;
            next.textContent = onward ? `Play ${PLACES[onward].sum}` : 'Pick a level';
            for (const [b, first] of [[next, !!onward], [$('won-again'), !onward]]) {
                b.classList.toggle('main', first);
                b.toggleAttribute('data-first', first);
            }
        }
        else
            $('over-flakes').textContent = `You collected ${r.taken.size} of ${this.level.flakes.length} snowflakes in ${clock(r.time)}.`;
        this.open(id);
    }
    rows(el, rows) {
        el.replaceChildren(...rows.map(([name, n]) => {
            const row = document.createElement('div');
            const dt = document.createElement('dt');
            const dd = document.createElement('dd');
            dt.textContent = name;
            dd.textContent = points(n);
            row.append(dt, dd);
            return row;
        }));
    }
    // ---- Menus
    open(panel, trail = []) {
        this.trail = trail;
        this.panel = panel;
        this.openedAt = performance.now();
        this.input.playing = false;
        this.sound.play(panel === 'won');
        this.input.clear();
        if (panel === 'title') {
            this.run = new Run(this.level);
            this.view.reset(this.run);
            const best = this.boards[this.level.id][this.mode].best;
            $('title-best').textContent = best ? `Best ${this.mode === 'classic' ? 'Classic' : 'Adventure'} score${this.opened.size > 1 ? ` on ${PLACES[this.level.id].sum}` : ''}: ${points(best)}.` : '';
        }
        if (panel === 'scores')
            this.listScores();
        if (panel === 'level')
            for (const b of this.root.querySelectorAll('#level [data-level]')) {
                const id = b.dataset.level;
                b.toggleAttribute('data-first', id === this.level.id);
                b.disabled = !this.opened.has(id);
                if (id === 'peak')
                    $('peak-about').textContent = this.opened.has(id) ? 'Up a mountain on the wind, past wolves and owls, to an observatory under the stars.' : 'Reach the lighthouse in The Frozen Sea to open this one.';
                if (id === 'tower')
                    $('tower-about').textContent = this.opened.has(id) ? 'Up the tower, using its bells as steps, to wake a sleeping village.' : 'Reach the observatory on The Windy Peak to open this one.';
                if (id === 'mill')
                    $('mill-about').textContent = this.opened.has(id) ? 'Up a thawing valley, freezing waterfalls into stairs, to start an old mill.' : 'Ring the great bell in The Bell Tower to open this one.';
            }
        if (panel === 'mode')
            for (const b of this.root.querySelectorAll('[data-mode]'))
                b.toggleAttribute('data-first', b.dataset.mode === this.mode);
        if (panel === 'setup')
            this.setupController();
        if (panel === 'help')
            this.showDemo(0);
        if (panel === 'sound')
            $('sound-result').textContent = '';
        $('sound-note').hidden = true;
        this.showPanel();
        this.root.querySelector(`#${panel} [data-first], #${panel} [aria-pressed=true]`)?.focus({ preventScroll: true });
    }
    back() {
        this.input.startCapture(null);
        const to = this.trail[this.trail.length - 1];
        if (to)
            this.open(to, this.trail.slice(0, -1));
    }
    showPanel() {
        for (const el of this.root.querySelectorAll('.panel'))
            el.hidden = el.id !== this.panel;
        const inGame = this.panel === null || (this.panel !== 'title' && this.trail[0] !== 'title');
        this.root.classList.toggle('in-game', inGame);
        this.root.classList.toggle('menu-open', this.panel !== null);
        document.documentElement.classList.toggle('frostbound-playing', inGame);
        $('store-note').hidden = this.boards.trail.classic.persistent;
        this.fit();
        this.hud();
    }
    menu(move) {
        if (!this.panel || this.input.capture) {
            if (move === 'back' && this.input.capture)
                this.back();
            return;
        }
        // A button mashed at the end of a run shouldn't skip the results.
        if ((this.panel === 'over' || this.panel === 'won') && performance.now() - this.openedAt < 600)
            return;
        const items = [...this.root.querySelectorAll(`#${this.panel} button`)].filter((b) => b.offsetParent && !b.disabled);
        const at = items.indexOf(document.activeElement);
        if (move === 'confirm')
            (items[at] ?? items.find((b) => 'first' in b.dataset) ?? items[0])?.click();
        else if (move === 'back') {
            if (this.trail.length)
                this.back();
            else if (this.panel === 'pause')
                this.resume();
            else if (this.panel !== 'title')
                this.open('title');
        }
        else {
            const n = items.length;
            const to = items[at < 0 ? 0 : (at + (move === 'next' ? 1 : n - 1)) % n];
            to?.focus();
            to?.scrollIntoView({ block: 'nearest' });
        }
    }
    ask(question, yes, fn) {
        $('confirm-text').textContent = question;
        $('confirm-yes').textContent = yes;
        this.onYes = fn;
        this.open('confirm', this.panel ? [...this.trail, this.panel] : []);
    }
    act(what) {
        const deeper = this.panel ? [...this.trail, this.panel] : [];
        switch (what) {
            case 'play':
                return this.open(this.opened.size > 1 ? 'level' : 'mode', deeper);
            case 'level':
                return this.open('mode', deeper);
            case 'start':
            case 'retry':
                return this.start();
            case 'resume':
                return this.resume();
            case 'pause':
                return this.pause();
            case 'restart':
                return this.ask('Start over? This run’s score won’t be saved.', 'Start over', () => this.start());
            case 'title':
                if (this.panel === 'pause')
                    return this.ask('Leave this run? Its score won’t be saved.', 'Leave', () => this.open('title'));
                return this.open('title');
            case 'full':
                return canFill ? void this.fill() : this.open('home', deeper);
            case 'sound':
                return this.open('sound', deeper);
            case 'effects':
            case 'music':
                this.sound.toggle(what);
                return this.showSound();
            case 'test-sound':
                return void this.testSound();
            case 'help':
                return this.open('help', deeper);
            case 'help-next':
                return this.showDemo(this.demo + 1);
            case 'help-prev':
                return this.showDemo(this.demo - 1);
            case 'crown':
                return;
            case 'board-classic':
            case 'board-adventure':
                this.showing = what === 'board-classic' ? 'classic' : 'adventure';
                return this.listScores();
            case 'board-trail':
            case 'board-sea':
            case 'board-peak':
            case 'board-tower':
            case 'board-mill':
                this.showingLevel = what.slice(6);
                return this.listScores();
            case 'scores':
                this.showing = this.mode;
                this.showingLevel = this.level.id;
                return this.open('scores', deeper);
            case 'sidekick':
                return this.open('sidekick', deeper);
            case 'controls':
                return this.open('controls', deeper);
            case 'setup':
                return this.open('setup', deeper);
            case 'back':
                return this.back();
            case 'yes':
                return this.onYes();
            case 'clear':
                return this.ask(`Clear all of your ${this.showing === 'classic' ? 'Classic' : 'Adventure'} scores${this.opened.size > 1 ? ` for ${PLACES[this.showingLevel].sum}` : ''}?`, 'Clear scores', () => {
                    this.boards[this.showingLevel][this.showing].clear();
                    this.back();
                });
            case 'reset-pad': {
                const p = this.input.activePad;
                if (p)
                    this.input.saveMap(p, null);
                return this.back();
            }
            case 'touch':
                this.touchForced = !this.touchForced;
                return this.showControls();
        }
    }
    pickSidekick(kind) {
        this.view.sidekick = kind ? new Sidekick(kind, this.level) : null;
        this.view.sidekick?.place(this.run.player);
        this.root.classList.toggle('has-pet', !!kind);
        for (const b of this.root.querySelectorAll('[data-pet]'))
            b.setAttribute('aria-pressed', String(b.dataset.pet === (kind ?? '')));
    }
    wearCrown(frost) {
        saveCrown(frost);
        this.showCrown();
    }
    /** The choice of crown only shows up once the second one has been won. */
    showCrown() {
        const crown = loadCrown();
        this.view.frostCrown = !!crown;
        $('crowns').hidden = crown === null;
        for (const b of this.root.querySelectorAll('[data-crown]'))
            b.setAttribute('aria-pressed', String((b.dataset.crown === 'frost') === !!crown));
    }
    async fill() {
        if (!canFill)
            return;
        try {
            if (document.fullscreenElement) {
                this.leaving = true;
                await document.exitFullscreen();
            }
            else
                await this.root.requestFullscreen({ navigationUI: 'hide' });
        }
        catch {
            // Browsers only allow it right after a key, a click or a tap, and a controller button doesn't count.
            this.leaving = false;
            const note = $('full-note');
            note.hidden = false;
            clearTimeout(this.noteTimer);
            this.noteTimer = setTimeout(() => (note.hidden = true), 5000);
        }
    }
    showFull() {
        if (document.fullscreenElement)
            $('full-note').hidden = true;
        for (const b of this.root.querySelectorAll('[data-do=full]')) {
            b.hidden = !canFill && (!onPhone || fromHome);
            b.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
        }
        $('full-key').hidden = !canFill;
    }
    showSound() {
        for (const k of ['effects', 'music']) {
            const b = $(`sound-${k}`);
            const on = this.sound.choice[k];
            b.setAttribute('aria-pressed', String(on));
            b.textContent = `${k === 'effects' ? 'Sound effects' : 'Music'}: ${on ? 'on' : 'off'}`;
        }
    }
    async testSound() {
        const say = $('sound-result');
        say.textContent = '';
        say.textContent = (await this.sound.test())
            ? 'You should hear four notes. If you don’t, turn up the volume. On an iPhone or iPad, check that silent mode is off.'
            : `Your browser is holding the sound back. ${this.input.mode === 'pad' ? 'Tap the screen, click or press a key once' : 'Tap Test sound once more, or reload the page'}.`;
    }
    /** A controller can start the game without the tap some browsers want before they allow sound. */
    soundNote(dt) {
        this.silent = this.sound.blocked ? this.silent + dt : 0;
        $('sound-note').hidden = this.silent < 1 || this.silent > 9;
    }
    showDemo(n) {
        this.demo = (n + DEMOS.length) % DEMOS.length;
        this.openedAt = performance.now();
        const [name, text] = HELP[DEMOS[this.demo]];
        $('help-name').textContent = name;
        $('help-text').textContent = text(this.input.mode);
        $('help-count').textContent = `${this.demo + 1} of ${DEMOS.length}`;
    }
    listScores() {
        const list = this.boards[this.showingLevel][this.showing].list;
        const timed = this.showing === 'classic';
        for (const m of ['classic', 'adventure'])
            $(`board-${m}`).setAttribute('aria-pressed', String(m === this.showing));
        for (const l of LEVELS) {
            $(`board-${l}`).setAttribute('aria-pressed', String(l === this.showingLevel));
            $(`board-${l}`).hidden = !this.opened.has(l);
        }
        $('scores-levels').hidden = this.opened.size < 2;
        $('scores-time').hidden = !timed;
        $('scores-none').hidden = list.length > 0;
        $('scores-table').hidden = !list.length;
        $('scores-clear').hidden = !list.length;
        $('scores-body').replaceChildren(...list.map((s, i) => {
            const tr = document.createElement('tr');
            const date = new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            for (const text of [String(i + 1), points(s.score), String(s.flakes), ...(timed ? [clock(s.seconds)] : []), s.completed ? 'Yes' : 'No', date]) {
                const td = document.createElement('td');
                td.textContent = text;
                tr.append(td);
            }
            return tr;
        }));
    }
    setupController() {
        const p = this.input.activePad;
        const text = $('setup-text');
        $('setup-reset').hidden = !p || !this.input.hasCustomMap(p);
        $('setup-steps').hidden = !p;
        if (!p) {
            text.textContent = 'No controller found yet. Pair it in your device’s Bluetooth settings, press any button on it, then open this screen again.';
            return;
        }
        const map = {};
        const next = (i) => {
            const a = ACTIONS[i];
            if (!a) {
                this.input.saveMap(p, map);
                this.input.startCapture(null);
                text.textContent = 'All set. This controller’s buttons are saved in this browser.';
                $('setup-steps').textContent = '';
                $('setup-reset').hidden = false;
                return;
            }
            text.textContent = STEP_TEXT[a];
            $('setup-steps').textContent = `Step ${i + 1} of ${ACTIONS.length}`;
            this.input.startCapture((s) => {
                map[a] = s;
                next(i + 1);
            });
        };
        next(0);
    }
    // ---- Screen, status bar and touch buttons
    showControls() {
        const pad = this.input.mode === 'pad' && !!this.input.activePad;
        const touch = this.touchForced || (this.touchWanted && !pad);
        this.root.classList.toggle('touch', touch);
        this.root.dataset.input = this.input.mode;
        this.view.mode = this.input.mode;
        $('touch-toggle').hidden = !(this.touchWanted && pad) && !this.touchForced;
        $('touch-toggle').textContent = this.touchForced ? 'Hide touch buttons' : 'Show touch buttons';
        const p = this.input.activePad;
        $('pad-note').textContent = !p ? 'Controller connected? Press any button.' : this.input.isMapped(p) ? 'Controller ready.' : 'Controller found. Set up its buttons under Controls.';
        this.hudText = '';
        this.fit();
    }
    fit() {
        const portrait = this.root.clientHeight > this.root.clientWidth;
        this.root.classList.toggle('tall', portrait);
        const stage = $('stage');
        const w = stage.clientWidth;
        const h = portrait ? Math.min(stage.clientHeight || 1e4, (w * VIEW_H) / VIEW_W) : stage.clientHeight;
        const dpr = window.devicePixelRatio || 1;
        const exact = Math.min((w * dpr) / VIEW_W, (h * dpr) / VIEW_H);
        // Whole multiples keep every pixel the same size. Skip that if it would waste a lot of room.
        const whole = Math.floor(exact);
        const k = whole >= 2 && (dpr < 2 || whole / exact > 0.86) ? whole : exact;
        this.canvas.style.width = `${(VIEW_W * k) / dpr}px`;
        this.canvas.style.height = `${(VIEW_H * k) / dpr}px`;
        this.root.style.setProperty('--gap', `${Math.max(0, (stage.clientHeight - (VIEW_H * k) / dpr) / 2)}px`);
        this.root.style.setProperty('--w', `${(VIEW_W * k) / dpr}px`);
    }
    hud() {
        const r = this.run;
        const hint = this.panel === null ? this.cues.now : null;
        const best = this.boards[r.level.id][r.mode].best;
        const text = [r.mode, r.score, r.taken.size, r.player.hearts, Math.floor(r.time), hint, this.input.mode, best].join();
        if (text === this.hudText)
            return;
        this.hudText = text;
        $('hud-score').textContent = points(r.score);
        $('hud-flakes').textContent = `${r.taken.size}/${this.level.flakes.length}`;
        $('hud-time').textContent = clock(r.time);
        $('hud-best').textContent = points(Math.max(best, r.score));
        // Adventure has no clock and no hearts to lose.
        $('hud-time-box').hidden = $('hud-hearts-box').hidden = r.adventure;
        const hearts = $('hud-hearts');
        hearts.setAttribute('aria-label', `${r.player.hearts} of 3 hearts`);
        [...hearts.children].forEach((h, i) => h.classList.toggle('lost', i >= r.player.hearts));
        // The touch button to press gets a gold edge.
        this.root.dataset.cue = hint ?? '';
        $('hint').textContent = hint ? CUES[hint](this.input.mode) : '';
    }
    touchPads(opt) {
        const wire = (pad, pick) => {
            const buttons = [...pad.querySelectorAll('[data-act]')];
            const live = new Map();
            const paint = () => buttons.forEach((b) => b.classList.toggle('on', [...live.values()].includes(b.dataset.act)));
            const set = (e, a) => {
                if (a)
                    live.set(e.pointerId, a);
                else
                    live.delete(e.pointerId);
                this.input.touch(e.pointerId, a);
                paint();
            };
            pad.addEventListener('pointerdown', (e) => {
                const a = pick(e);
                if (!a)
                    return;
                e.preventDefault();
                try {
                    pad.setPointerCapture(e.pointerId);
                }
                catch {
                    // The pointer has already gone.
                }
                set(e, a);
            }, opt);
            pad.addEventListener('pointermove', (e) => {
                if (!live.has(e.pointerId))
                    return;
                const a = pick(e);
                // A thumb sliding between wand and jump shouldn't bump her off or let a blast go.
                const fixed = (x) => x === 'ride' || x === 'blast';
                if (a && !fixed(a) && !fixed(live.get(e.pointerId)) && a !== live.get(e.pointerId))
                    set(e, a);
            }, opt);
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
                pad.addEventListener(type, (e) => live.has(e.pointerId) && set(e, null), opt);
            pad.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
            // iOS still zooms on a fast double tap unless the touch itself is refused.
            pad.addEventListener('touchstart', (e) => e.preventDefault(), { ...opt, passive: false });
            addEventListener('blur', () => {
                live.clear();
                paint();
            }, opt);
        };
        // Sliding a thumb across the middle switches direction, and down onto the lower button smashes.
        wire($('pad-move'), (e) => {
            const box = $('pad-move').getBoundingClientRect();
            const low = $('pad-move').querySelector('[data-act=down]').getBoundingClientRect();
            if (e.clientY > low.top)
                return 'down';
            return e.clientX < box.left + box.width / 2 ? 'left' : 'right';
        });
        wire($('pad-act'), (e) => {
            let best = null;
            let near = 1e9;
            for (const b of $('pad-act').querySelectorAll('[data-act]')) {
                const box = b.getBoundingClientRect();
                if (!box.width)
                    continue;
                const d = Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
                if (d < near)
                    [near, best] = [d, b.dataset.act];
            }
            return best;
        });
    }
    /** Puts the game's own sprites into the page around it. */
    decorate() {
        const a = this.art;
        const use = { crownGold: a.princess.idle[0], crownFrost: a.princessFrost.idle[0], flake: a.flake[0], heart: a.heart, penguin: a.penguin.walk[0], troll: a.troll.walk[0], walrus: a.walrus.walk[0], bear: a.bear.walk[0], wolf: a.wolf.walk[0], owl: a.owl.walk[0], hedgehog: a.hedgehog.walk[0], sprite: a.sprite.walk[0], dog: a.dog.sit[0], cheetah: a.cheetah.sit[0], moose: a.moose.stand[0], bison: a.bison.stand[0], kangaroo: a.kangaroo.stand[0], bat: a.bat.run[0], pause: a.pause };
        for (const el of document.querySelectorAll('[data-pic]')) {
            const s = use[el.dataset.pic];
            if (s)
                el.append(View.picture(s, 4));
        }
    }
    /** For scripted checks: open the page at #test. */
    get inspect() {
        return { sidekick: this.view.sidekick, run: this.run, level: this.level, view: this.view, sound: this.sound, cues: this.cues, input: this.input, panel: this.panel, frame: this.frame, setRun: (r) => (this.run = r) };
    }
}
function boot() {
    const wait = $('loading');
    try {
        const game = new Game(buildArt());
        wait.hidden = true;
        if (location.hash === '#test')
            Object.defineProperty(window, 'frostbound', { get: () => game.inspect });
    }
    catch (err) {
        console.error(err);
        wait.textContent = 'The game couldn’t start in this browser. Try reloading the page, or open it in an up-to-date Safari, Chrome or Edge.';
    }
}
boot();
