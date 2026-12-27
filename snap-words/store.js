// Everything Snap Words remembers, in this browser only.
//   snap-words:v1:bags      saved bags
//   snap-words:v1:sessions  finished sessions, oldest first
//   snap-words:v1:current   the session in progress, saved after every action
//   snap-words:v1:amount    the rounds and reads picked last time
//   snap-words:v1:prefs     card order, letter shapes and reading mode
//   snap-words:v1:draft     a bag being edited, so a reload doesn't lose the typing

const PREFIX = 'snap-words:v1:';
const EMPTY = { bags: [], sessions: [], current: null, amount: null, prefs: null, draft: null };

export const data = structuredClone(EMPTY);

const unsaved = new Set(); // names whose latest value isn't in storage yet
let damaged = false;

const LISTS = ['bags', 'sessions'];
const sound = (name, value) => (LISTS.includes(name) ? Array.isArray(value) : value !== null && typeof value === 'object');

function note() {
  const el = document.getElementById('store-note');
  el.textContent = [
    unsaved.size ? 'This browser isn’t saving, so what you do now will be gone when you close the page.' : '',
    damaged ? 'Some saved data was damaged and couldn’t be read. A copy of it was set aside.' : '',
  ].filter(Boolean).join(' ');
  el.hidden = !el.textContent;
}

export function load() {
  for (const name of Object.keys(EMPTY)) {
    data[name] = structuredClone(EMPTY[name]);
    let raw;
    try { raw = localStorage.getItem(PREFIX + name); } catch { unsaved.add(name); continue; }
    if (raw === null) continue;
    let value;
    try { value = JSON.parse(raw); } catch { value = undefined; }
    if (value === null) continue;
    if (sound(name, value)) { data[name] = value; continue; }
    // Damaged isn't the same as empty. The text is moved out of the way, so saving can't write over it.
    damaged = true;
    try {
      localStorage.setItem(`${PREFIX}damaged:${name}:${Date.now()}`, raw);
      localStorage.removeItem(PREFIX + name);
    } catch { /* it stays where it is */ }
  }
  note();
}

// Returns whether everything named is now in storage. Anything that failed before is tried
// again each time, and the warning stays up until all of it is saved.
export function save(...names) {
  for (const name of new Set([...names, ...unsaved])) {
    try {
      if (data[name] === null) localStorage.removeItem(PREFIX + name);
      else localStorage.setItem(PREFIX + name, JSON.stringify(data[name]));
      unsaved.delete(name);
    } catch { unsaved.add(name); }
  }
  note();
  return names.every((name) => !unsaved.has(name));
}

export function clear() {
  Object.assign(data, structuredClone(EMPTY));
  unsaved.clear();
  damaged = false;
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch { unsaved.add('bags'); }
  note();
}

export const onOtherTab = (fn) => addEventListener('storage', (e) => {
  if (e.key === null || e.key.startsWith(PREFIX)) { load(); fn(); }
});
