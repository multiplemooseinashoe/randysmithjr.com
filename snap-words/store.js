// Everything Snap Words remembers, in this browser only.
//   snap-words:v1:bags      saved bags
//   snap-words:v1:sessions  finished sessions, oldest first
//   snap-words:v1:current   the session in progress, saved after every action
//   snap-words:v1:draft     a bag being edited, so a reload doesn't lose the typing

const PREFIX = 'snap-words:v1:';
const EMPTY = { bags: [], sessions: [], current: null, draft: null };

export const data = structuredClone(EMPTY);
export let failed = false;

export function load() {
  for (const name of Object.keys(EMPTY)) {
    let raw = null;
    try {
      raw = localStorage.getItem(PREFIX + name);
      data[name] = (raw && JSON.parse(raw)) || structuredClone(EMPTY[name]);
    } catch {
      if (raw === null) failed = true;
      else data[name] = structuredClone(EMPTY[name]);
    }
  }
}

export function save(...names) {
  try {
    for (const name of names) {
      if (data[name] === null) localStorage.removeItem(PREFIX + name);
      else localStorage.setItem(PREFIX + name, JSON.stringify(data[name]));
    }
    failed = false;
  } catch {
    failed = true;
  }
  document.getElementById('store-note').hidden = !failed;
}

export const onOtherTab = (fn) => addEventListener('storage', (e) => {
  if (e.key === null || e.key.startsWith(PREFIX)) { load(); fn(); }
});
