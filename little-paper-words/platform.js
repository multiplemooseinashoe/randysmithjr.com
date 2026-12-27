// Everything that depends on where Little Paper Words is running. This is the web version. The iPhone app
// swaps in its own file with the same exports, so nothing else here knows which one it's in.

const PREFIX = 'snap-words:v1:';

/* Saving. Values are text, and null means nothing there. write does its work before it returns,
   so a save made as the page closes still lands. A failure throws. */

export const storage = {
  read: async (name) => localStorage.getItem(PREFIX + name),
  async write(name, text) {
    if (text === null) localStorage.removeItem(PREFIX + name);
    else localStorage.setItem(PREFIX + name, text);
  },
  async setAside(name, text) {
    localStorage.setItem(`${PREFIX}damaged:${name}:${Date.now()}`, text);
    localStorage.removeItem(PREFIX + name);
  },
  async clear() {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  },
  // Runs when another tab has saved something.
  onChange: (fn) => addEventListener('storage', (e) => { if (e.key === null || e.key.startsWith(PREFIX)) fn(); }),
};

/* Full screen. iPhone browsers don't offer it to web pages, so there the way in is
   the Home Screen: app.webmanifest makes the page open with no browser bars. */

export const canFill = Boolean(document.fullscreenEnabled);
const fromHomeScreen = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
export const askHomeScreen = !canFill && !fromHomeScreen && window === window.top && /iPhone|iPod/.test(navigator.userAgent);

/* Wording that names the place things are saved */

export const SAYS = {
  notSaving: 'This browser isn’t saving, so what you do now will be gone when you close the page.',
  savedHere: 'Saved in this browser, on this device only.',
  here: 'this browser',
  cantSave: 'This browser couldn’t save that, so nothing was added. Keep the backup.',
  atRisk: `Clearing this browser’s data erases these${fromHomeScreen ? '' : ', and Safari may do it after a week or so of not opening the page'}.`,
};
export const footerLink = '<a href="https://randysmithjr.com/">randysmithjr.com</a>';

/* Backups. Returns what to tell the person, if anything. */

export async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  // On a phone or tablet the share sheet is the dependable way to a file.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'If no file shows up, use Copy as text.';
}
export const copyText = (text) => navigator.clipboard.writeText(text);

/* During practice */

export function onLeave(fn) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) fn(); });
  addEventListener('pagehide', fn);
}

// Keeps the screen on while a word is up, in browsers that can. They let go whenever the page is hidden.
let wanted = false;
let held = null;
let asking = false;
export async function stayAwake(on) {
  wanted = on;
  if (!on) { held?.release().catch(() => {}); held = null; return; }
  if (held || asking || !navigator.wakeLock) return;
  asking = true;
  try {
    const got = await navigator.wakeLock.request('screen');
    got.addEventListener('release', () => { if (held === got) held = null; });
    held = got;
  } catch { /* the screen dims as usual */ }
  asking = false;
  if (!wanted) stayAwake(false);
}

// The iPhone app gives a small tap back when a word is scored.
export const scored = () => {};
