// Everything Little Paper Words remembers, on this device only. platform.js says where: in a browser
// it's localStorage, under these names.
//   snap-words:v1:bags      saved bags
//   snap-words:v1:sessions  finished sessions, oldest first
//   snap-words:v1:current   the session in progress, saved after every action
//   snap-words:v1:amount    the rounds and reads picked last time
//   snap-words:v1:prefs     card order, letter shapes, reading mode and starting over on a miss
//   snap-words:v1:draft     a bag being edited, so a reload doesn't lose the typing

import { storage, SAYS } from './platform.js';

const EMPTY = { bags: [], sessions: [], current: null, amount: null, prefs: null, draft: null };

export const data = structuredClone(EMPTY);

const unsaved = new Set(); // names whose latest value isn't in storage yet
let damaged = false;

const LISTS = ['bags', 'sessions'];
const sound = (name, value) => (LISTS.includes(name) ? Array.isArray(value) : value !== null && typeof value === 'object');

function note() {
  const el = document.getElementById('store-note');
  el.textContent = [
    unsaved.size ? SAYS.notSaving : '',
    damaged ? 'Some saved data was damaged and couldn’t be read. A copy of it was set aside.' : '',
  ].filter(Boolean).join(' ');
  el.hidden = !el.textContent;
}

export async function load() {
  const names = Object.keys(EMPTY);
  const found = await Promise.allSettled(names.map((name) => storage.read(name)));
  names.forEach((name, i) => {
    data[name] = structuredClone(EMPTY[name]);
    if (found[i].status === 'rejected') { unsaved.add(name); return; }
    const raw = found[i].value;
    if (raw === null) return;
    let value;
    try { value = JSON.parse(raw); } catch { value = undefined; }
    if (value === null) return;
    if (sound(name, value)) { data[name] = value; return; }
    // Damaged isn't the same as empty. The text is moved out of the way, so saving can't write over it.
    damaged = true;
    storage.setAside(name, raw).catch(() => { /* it stays where it is */ });
  });
  note();
}

// Resolves to whether everything named is now in storage. Anything that failed before is tried
// again each time, and the warning stays up until all of it is saved.
export async function save(...names) {
  const all = [...new Set([...names, ...unsaved])];
  const done = await Promise.allSettled(all.map((name) => storage.write(name, data[name] === null ? null : JSON.stringify(data[name]))));
  done.forEach(({ status }, i) => { if (status === 'fulfilled') unsaved.delete(all[i]); else unsaved.add(all[i]); });
  note();
  return names.every((name) => !unsaved.has(name));
}

export async function clear() {
  Object.assign(data, structuredClone(EMPTY));
  unsaved.clear();
  damaged = false;
  try { await storage.clear(); } catch { unsaved.add('bags'); }
  note();
}

export const onOtherTab = (fn) => storage.onChange(async () => { await load(); fn(); });
