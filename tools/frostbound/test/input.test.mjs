// The parts of the page that input.ts listens to, faked, so controllers and
// fingers can come and go the way they do on a real device.
import test from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
let pads = [];
Object.assign(globalThis, {
  addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
  document: { activeElement: null },
  localStorage: { getItem: () => null, setItem: () => {} },
  HTMLInputElement: class {},
  HTMLTextAreaElement: class {},
});
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const { Input } = await import('../../../games/frostbound/js/input.js');

const fire = (type, e) => listeners[type].forEach((fn) => fn(e));
const pad = (index, ...down) => ({ index, id: `pad ${index}`, connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) });
function setup() {
  for (const k of Object.keys(listeners)) delete listeners[k];
  pads = [];
  const input = new Input({ contains: () => false });
  input.listen();
  input.playing = true;
  return input;
}

test('a controller that drops out lets go of everything, and works again when it comes back', () => {
  const input = setup();
  const seen = [];
  input.onPadChange = (on) => seen.push(on);
  pads = [pad(0, 15)];
  input.poll(0);
  assert.ok(input.read().right);
  assert.equal(input.mode, 'pad');

  pads = [];
  fire('gamepaddisconnected', { gamepad: { index: 0 } });
  input.poll(16);
  assert.ok(!input.read().right, 'nothing stays held');
  assert.deepEqual(seen, [false]);

  // It often comes back in a different slot.
  pads = [pad(1)];
  fire('gamepadconnected', { gamepad: pads[0] });
  input.poll(32);
  assert.deepEqual(seen, [false, true]);
  pads = [pad(1, 0, 15)];
  input.poll(48);
  const c = input.read();
  assert.ok(c.right && c.jumpPressed);
  assert.ok(!input.read().jumpPressed, 'one press, one jump');
});

test('the top button rides, once per press, and controllers set up before riding still work', () => {
  const input = setup();
  pads = [pad(0)];
  input.poll(0);
  pads = [pad(0, 3)];
  input.poll(16);
  assert.ok(input.read().ridePressed);
  input.poll(32);
  assert.ok(!input.read().ridePressed);
  const old = Object.fromEntries(['left', 'right', 'jump', 'wand', 'pause'].map((a, button) => [a, { button }]));
  globalThis.localStorage.getItem = () => JSON.stringify({ 'pad 0': old });
  const again = setup();
  globalThis.localStorage.getItem = () => null;
  pads = [pad(0, 2)];
  again.poll(0);
  assert.ok(again.read().jumpPressed);
  pads = [pad(0, 1)];
  again.poll(16);
  const c = again.read();
  assert.ok(c.right && !c.blast, 'a button that already has a job keeps it');
});

test('down smashes once per press, from the keys, the D-pad, the stick or a finger', () => {
  const input = setup();
  fire('keydown', { code: 'ArrowDown', preventDefault() {} });
  assert.ok(input.read().downPressed);
  assert.ok(!input.read().downPressed);
  pads = [pad(0)];
  input.poll(0);
  pads = [pad(0, 13)];
  input.poll(16);
  assert.ok(input.read().downPressed);
  input.poll(32);
  assert.ok(!input.read().downPressed);
  pads = [{ ...pad(0), axes: [0.8, 0.65] }];
  input.poll(48);
  let c = input.read();
  assert.ok(c.right && !c.downPressed, 'running with the stick a little low is still running');
  pads = [{ ...pad(0), axes: [0.2, 0.9] }];
  input.poll(64);
  assert.ok(input.read().downPressed);
  input.touch(1, 'left');
  input.touch(1, 'down');
  c = input.read();
  assert.ok(c.downPressed && !c.left);
});

test('the right button charges for as long as it is held, and leaves the wand alone', () => {
  const input = setup();
  pads = [pad(0, 1)];
  input.poll(0);
  assert.ok(input.read().blast && !input.read().wandPressed);
  pads = [pad(0, 1, 2)];
  input.poll(16);
  const c = input.read();
  assert.ok(c.blast && c.wandPressed);
  pads = [pad(0, 2)];
  input.poll(32);
  const d = input.read();
  assert.ok(!d.blast && !d.wandPressed);
});

test('unplugging a spare controller changes nothing', () => {
  const input = setup();
  let changes = 0;
  input.onPadChange = () => changes++;
  pads = [pad(0, 15), pad(1)];
  input.poll(0);
  pads = [pads[0], null];
  fire('gamepaddisconnected', { gamepad: { index: 1 } });
  input.poll(16);
  assert.ok(input.read().right);
  assert.equal(changes, 0);
});

test('fingers: walk, jump and cast at once, and lifting one leaves the rest', () => {
  const input = setup();
  input.touch(1, 'right');
  input.touch(2, 'jump');
  input.touch(3, 'wand');
  let c = input.read();
  assert.ok(c.right && c.jump && c.jumpPressed && c.wandPressed);
  c = input.read();
  assert.ok(c.right && c.jump && !c.jumpPressed && !c.wandPressed);
  input.touch(2, null);
  c = input.read();
  assert.ok(c.right && !c.jump);
  // Two fingers on one button: it stays down until both are up.
  input.touch(4, 'right');
  input.touch(1, null);
  assert.ok(input.read().right);
  input.touch(4, null);
  assert.ok(!input.read().right);
});

test('sliding a thumb from one button to another, and losing focus', () => {
  const input = setup();
  input.touch(1, 'left');
  input.touch(1, 'right');
  let c = input.read();
  assert.ok(c.right && !c.left);
  input.touch(2, 'wand');
  input.touch(2, 'jump');
  c = input.read();
  assert.ok(c.jumpPressed && c.jump);
  fire('blur');
  c = input.read();
  assert.ok(!c.right && !c.jump && !c.wandPressed);
});
