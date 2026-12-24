import { DEAD_ZONE } from './config.js';
import type { Controls } from './player.js';

export type Mode = 'keys' | 'pad' | 'touch';
export type Action = 'left' | 'right' | 'down' | 'jump' | 'wand' | 'ride' | 'blast' | 'pause';
export type MenuMove = 'next' | 'prev' | 'confirm' | 'back';
type Source = { button: number } | { axis: number; value: number; exact: boolean };
/** Maps saved before there was riding, the blast or the smash don't have buttons for them. These are the usual ones. */
const LATER = { ride: 3, blast: 1, down: 13 };
type Later = keyof typeof LATER;
const isLater = (a: Action): a is Later => a in LATER;
export type PadMap = Record<Exclude<Action, Later>, Source> & Partial<Record<Later, Source>>;

export const ACTIONS: Action[] = ['left', 'right', 'down', 'jump', 'wand', 'ride', 'blast', 'pause'];
const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyX: 'wand', KeyJ: 'wand', KeyC: 'ride', KeyK: 'ride', KeyV: 'blast', KeyL: 'blast', Escape: 'pause', KeyP: 'pause',
};
const MAPS_KEY = 'frostbound:v1:padMaps';
const down = (p: Gamepad, i: number) => !!p.buttons[i]?.pressed;

/** Turns keys, touches and gamepads into the same few actions. */
export class Input {
  mode: Mode = 'keys';
  /** Set by the page: whether the game is being played, or a menu is open. */
  playing = false;
  onMode: (mode: Mode) => void = () => {};
  onPause: () => void = () => {};
  /** F was pressed, in a menu or not. */
  onFull: () => void = () => {};
  onMenu: (move: MenuMove) => void = () => {};
  onPadChange: (connected: boolean) => void = () => {};
  /** While set, the next button or stick push goes here instead of the game. */
  capture: ((source: Source) => void) | null = null;

  private keys = new Set<Action>();
  private touches = new Map<number, Action>();
  private pad = new Set<Action>();
  private latched = false;
  private wandLatched = false;
  private rideLatched = false;
  private downLatched = false;
  private padIndex: number | null = null;
  private lastButtons = new Map<number, string>();
  private lastMenu = new Set<string>();
  private lastPause = false;
  /** Where the sticks rest, noted when setup begins. */
  private restAxes: number[] | null = null;
  private captureReady = false;
  private repeatAt = 0;
  private maps: Record<string, PadMap> = {};

  constructor(private readonly root: HTMLElement) {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(MAPS_KEY) ?? '{}');
      if (saved && typeof saved === 'object')
        for (const [id, map] of Object.entries(saved)) if (map && ACTIONS.every((a) => (isLater(a) && !map[a]) || (map[a] && ('button' in map[a] || 'axis' in map[a])))) this.maps[id] = map as PadMap;
    } catch {
      // A broken or blocked store only means the default buttons.
    }
  }

  /** Attaches every listener. Returns a function that removes them all. */
  listen(): () => void {
    const stop = new AbortController();
    const opt = { signal: stop.signal };
    addEventListener('keydown', (e) => this.keydown(e), opt);
    addEventListener('keyup', (e) => {
      const a = KEYS[e.code];
      if (a) this.keys.delete(a);
      // A key held through "Play" shouldn't click the button it lands on later.
      if (e.code === 'Space' && this.root.contains(document.activeElement) && !this.typing()) e.preventDefault();
    }, opt);
    addEventListener('blur', () => this.clear(), opt);
    addEventListener('gamepadconnected', () => this.onPadChange(true), opt);
    addEventListener('gamepaddisconnected', (e) => {
      if (this.padIndex !== e.gamepad.index) return;
      this.padIndex = null;
      this.pad.clear();
      this.onPadChange(false);
    }, opt);
    return () => stop.abort();
  }

  private typing(): boolean {
    const el = document.activeElement;
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
  }

  private setMode(mode: Mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.onMode(mode);
  }

  private keydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyF' && !e.repeat && !this.capture && (this.playing || this.root.contains(document.activeElement) || document.activeElement === document.body)) {
      e.preventDefault();
      return this.onFull();
    }
    if (this.playing) {
      const a = KEYS[e.code];
      if (!a) return;
      e.preventDefault();
      if (e.repeat) return;
      this.setMode('keys');
      if (a === 'pause') return this.onPause();
      if (a === 'jump' && !this.keys.has('jump')) this.latched = true;
      if (a === 'wand' && !this.keys.has('wand')) this.wandLatched = true;
      if (a === 'ride') this.rideLatched = true;
      if (a === 'down') this.downLatched = true;
      this.keys.add(a);
      return;
    }
    // Menus: only when the reader is in the game, so the rest of the page scrolls as usual.
    const here = this.root.contains(document.activeElement);
    if (!here && !(document.activeElement === document.body && e.code === 'Enter')) return;
    const move: MenuMove | null =
      e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space' ? 'confirm'
      : e.code === 'Escape' ? 'back'
      : e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'KeyD' ? 'next'
      : e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'KeyW' || e.code === 'KeyA' ? 'prev'
      : null;
    if (!move) return;
    e.preventDefault();
    if (e.repeat && (move === 'confirm' || move === 'back')) return;
    this.setMode('keys');
    this.onMenu(move);
  }

  /** A touch button went down, moved to another button, or lifted (null). */
  touch(pointer: number, action: Action | null) {
    if (action) {
      this.setMode('touch');
      if (action === 'jump' && this.touches.get(pointer) !== 'jump') this.latched = true;
      if (action === 'wand' && this.touches.get(pointer) !== 'wand') this.wandLatched = true;
      if (action === 'ride' && this.touches.get(pointer) !== 'ride') this.rideLatched = true;
      if (action === 'down' && this.touches.get(pointer) !== 'down') this.downLatched = true;
      this.touches.set(pointer, action);
    } else this.touches.delete(pointer);
  }

  clear() {
    this.keys.clear();
    this.touches.clear();
    this.flush();
  }
  /** Forget a press that belonged to a menu. */
  flush() {
    this.latched = false;
    this.wandLatched = false;
    this.rideLatched = false;
    this.downLatched = false;
  }

  private has(a: Action): boolean {
    if (this.keys.has(a) || this.pad.has(a)) return true;
    for (const t of this.touches.values()) if (t === a) return true;
    return false;
  }

  /** The controls for one simulation step. Each press is handed over exactly once. */
  read(): Controls {
    const c = { left: this.has('left'), right: this.has('right'), jump: this.has('jump') || this.latched, jumpPressed: this.latched, wandPressed: this.wandLatched, blast: this.has('blast'), ridePressed: this.rideLatched, downPressed: this.downLatched };
    this.flush();
    return c;
  }

  private pads(): Gamepad[] {
    try {
      return Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
    } catch {
      return []; // Not allowed inside some embedded frames.
    }
  }

  get activePad(): Gamepad | null {
    const pads = this.pads();
    return pads.find((p) => p.index === this.padIndex) ?? pads[0] ?? null;
  }
  isMapped(p: Gamepad): boolean {
    return p.mapping === 'standard' || p.id in this.maps;
  }
  hasCustomMap(p: Gamepad): boolean {
    return p.id in this.maps;
  }
  saveMap(p: Gamepad, map: PadMap | null) {
    if (map) this.maps[p.id] = map;
    else delete this.maps[p.id];
    try {
      localStorage.setItem(MAPS_KEY, JSON.stringify(this.maps));
    } catch {
      // Still works until the page closes.
    }
  }

  /** Once per frame, in menus too. */
  poll(now: number) {
    const pads = this.pads();
    for (const p of pads) {
      // The pad someone touched last is the one that counts.
      const state = p.buttons.map((b) => (b.pressed ? 1 : 0)).join('') + p.axes.map((a) => (Math.abs(a) > 0.5 && Math.abs(a) <= 1 ? Math.sign(a) : 0)).join('');
      const before = this.lastButtons.get(p.index);
      this.lastButtons.set(p.index, state);
      if (before !== undefined ? before !== state : p.buttons.some((b) => b.pressed)) {
        this.padIndex = p.index;
        if (/1/.test(state)) this.setMode('pad');
      }
    }
    const p = pads.find((q) => q.index === this.padIndex);
    if (this.capture) return this.pollCapture(this.activePad);
    if (!p) {
      this.pad.clear();
      return;
    }
    const hadJump = this.pad.has('jump');
    const hadWand = this.pad.has('wand');
    const hadRide = this.pad.has('ride');
    const hadDown = this.pad.has('down');
    this.pad = this.readPad(p);
    const pause = this.pad.has('pause');
    if (this.playing) {
      if (this.pad.has('jump') && !hadJump) this.latched = true;
      if (this.pad.has('wand') && !hadWand) this.wandLatched = true;
      if (this.pad.has('ride') && !hadRide) this.rideLatched = true;
      if (this.pad.has('down') && !hadDown) this.downLatched = true;
      if (pause && !this.lastPause) this.onPause();
      // Buttons already down when a menu opens shouldn't act in it.
      this.lastMenu = this.menuButtons(p);
    } else this.pollMenu(p, now, pause && !this.lastPause);
    this.lastPause = pause;
  }

  private readPad(p: Gamepad): Set<Action> {
    const out = new Set<Action>();
    const map = this.maps[p.id];
    if (map) {
      for (const a of ACTIONS) {
        const s = map[a];
        if (!s) {
          // An older setup: use the usual button, unless it was given another job.
          const usual = LATER[a as Later];
          if (p.mapping === 'standard' && !Object.values(map).some((o) => 'button' in o && o.button === usual) && down(p, usual)) out.add(a);
          continue;
        }
        if ('button' in s ? down(p, s.button) : s.exact ? Math.abs((p.axes[s.axis] ?? 9) - s.value) < 0.12 : (p.axes[s.axis] ?? 0) * s.value > DEAD_ZONE) out.add(a);
      }
      return out;
    }
    const x = p.axes[0] ?? 0;
    if (down(p, 14) || x < -DEAD_ZONE) out.add('left');
    if (down(p, 15) || x > DEAD_ZONE) out.add('right');
    // The stick has to point mostly down, so running with it a little low doesn't count.
    const y = p.axes[1] ?? 0;
    if (down(p, 13) || (y > 0.6 && y > Math.abs(x))) out.add('down');
    if (down(p, 0)) out.add('jump');
    if (down(p, 2)) out.add('wand');
    if (down(p, 3)) out.add('ride');
    if (down(p, 1)) out.add('blast');
    if (down(p, 9)) out.add('pause');
    return out;
  }

  private menuButtons(p: Gamepad): Set<string> {
    const out = new Set<string>();
    if (this.pad.has('left')) out.add('prev');
    if (this.pad.has('right')) out.add('next');
    if (this.pad.has('jump')) out.add('confirm');
    if (!this.maps[p.id]) {
      const y = p.axes[1] ?? 0;
      if (down(p, 12) || y < -0.5) out.add('prev');
      if (down(p, 13) || y > 0.5) out.add('next');
      if (down(p, 1)) out.add('back');
    } else {
      if (this.pad.has('down')) out.add('next');
      if (this.pad.has('wand')) out.add('back');
    }
    return out;
  }

  private pollMenu(p: Gamepad, now: number, start: boolean) {
    const cur = this.menuButtons(p);
    if (start) this.onMenu('confirm');
    for (const m of cur) {
      const fresh = !this.lastMenu.has(m);
      const repeat = (m === 'next' || m === 'prev') && now > this.repeatAt;
      if (!fresh && !repeat) continue;
      this.repeatAt = now + (fresh ? 420 : 160);
      this.onMenu(m as MenuMove);
      break;
    }
    this.lastMenu = cur;
  }

  private pollCapture(p: Gamepad | null) {
    if (!p) return;
    const pressed = new Set(p.buttons.flatMap((b, i) => (b.pressed ? [i] : [])));
    this.restAxes ??= [...p.axes];
    const rests = this.restAxes;
    // Wait until the last button or direction is let go.
    if (!this.captureReady) {
      this.captureReady = !pressed.size && p.axes.every((v, i) => Math.abs(v - (rests[i] ?? 0)) < 0.3);
      return;
    }
    let found: Source | null = null;
    for (const b of pressed) found ??= { button: b };
    p.axes.forEach((v, i) => {
      const rest = rests[i] ?? 0;
      if (found || Math.abs(v - rest) < 0.6) return;
      // Some pads report the D-pad as one axis with odd resting values.
      const exact = i >= 9 || Math.abs(rest) > 1.01;
      found = { axis: i, value: exact ? v : Math.sign(v), exact };
    });
    if (!found) return;
    this.capture?.(found);
  }
  startCapture(fn: ((s: Source) => void) | null) {
    if (!this.capture) this.restAxes = null;
    this.capture = fn;
    this.captureReady = false;
    this.lastMenu = new Set(['confirm', 'back', 'next', 'prev']);
    this.lastPause = true;
  }
}
