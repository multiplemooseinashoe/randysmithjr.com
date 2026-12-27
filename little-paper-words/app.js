import * as R from './rules.js';
import { data, load, save, clear, onOtherTab } from './store.js';
import * as here from './platform.js';

const app = document.getElementById('app');
const $ = (sel, root = app) => root.querySelector(sel);
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const bagOf = (bagId) => data.bags.find((b) => b.id === bagId);

const LOCK_MS = 400; // long enough to swallow a double tap, shorter than reading a word
const SLEEP_MS = 5000; // a gap between ticks longer than this means the device was asleep
const SAMPLE = { name: 'Sample bag', words: ['the', 'and', 'said', 'you', 'they', 'was', 'have', 'like', 'come', 'here'] };

function duration(ms) {
  const sec = Math.floor(ms / 1000);
  const min = Math.floor(sec / 60);
  return min ? `${min} min ${sec % 60} sec` : `${sec} sec`;
}
const clockFace = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const inWords = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n];
const dayName = (ms) => new Date(ms).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', ...(new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
const when = (ms) => new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

// Four candies, in turn when there are more rounds than that.
const KINDS = 4;
const candy = (i, on = true, extra = '') => `<svg class="candy ${on ? '' : 'empty'} ${extra}" viewBox="0 0 120 80" aria-hidden="true"><use href="#candy-${i % KINDS}"/></svg>`;
// A candy with only part of it colored in, from the bottom up, so it never looks finished early.
const shareStyle = (share) => `--share:${share ? 20 + share * 60 : 0}%`;
const partCandy = (i, share) => `<span class="part" style="${shareStyle(share)}">${candy(i, false)}${candy(i)}</span>`;
const candyRow = (s, count = R.candies(s)) => `<div class="candies" style="--n:${R.roundsOf(s)}" role="img" aria-label="${count} of ${R.roundsOf(s)} candies earned">${Array.from({ length: R.roundsOf(s) }, (_, i) => (i === count && s.phase === 'play' ? partCandy(i, R.candyShare(s)) : candy(i, i < count))).join('')}</div>`;

// Where each candy lands in the jar: middle x and y, and its tilt.
const FEW = [[45, 121, -10], [77, 118, 12], [46, 95, 18], [76, 91, -14]];
const MANY = [[36, 126, -8], [62, 127, 10], [87, 124, -14], [45, 108, 16], [76, 107, -12], [34, 90, 12], [61, 89, -6], [87, 89, 18]];
function jar(s, full) {
  const some = R.roundsOf(s) <= FEW.length;
  const [spots, w] = some ? [FEW, 56] : [MANY, 46];
  const inside = Array.from({ length: R.candies(s) }, (_, i) => {
    const [x, y, tilt] = spots[i];
    return `<g class="in-jar" style="--i:${i}"><use href="#candy-${i % KINDS}" x="${x - w / 2}" y="${y - w / 3}" width="${w}" height="${(w * 2) / 3}" transform="rotate(${tilt} ${x} ${y})"/></g>`;
  }).join('');
  return `<svg class="jar ${full ? 'full' : ''}" viewBox="0 0 120 150" role="img" aria-label="${plural(R.candies(s), 'candy', 'candies')} in the jar">${inside}<use href="#jar"/>${full ? '<use class="lid" href="#lid"/>' : ''}</svg>`;
}

const tick = (i = 0) => `<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><use href="#tick-${i % 3}"/></svg>`;
const clockMark = '<svg class="tick slow" viewBox="0 0 20 20" aria-hidden="true"><use href="#slow"/></svg>';
const mark = (score, i) => (score === R.SLOW ? clockMark : score ? tick(i) : '<i class="dot"></i>');
const SLOW_KEY = `Good, but over ${R.SLOW_MS / 1000} seconds`;

const PREFS = { shuffle: 'rounds', letters: 'school', reading: false, startOver: false };
const prefs = () => ({ ...PREFS, ...data.prefs });
const FACES = { school: 'Lexend', book: 'Jost' };
const face = () => `600 1em ${FACES[prefs().letters] ?? FACES.school}`;
// The reading faces ship with the page and load ahead of need: a stand-in font could bring back a curled t.
const showLetters = () => { document.body.dataset.letters = prefs().letters; document.fonts?.load(face()).catch(() => {}); };
const FACE_WAIT_MS = 3000;
function awaitFace() {
  if (!document.fonts || document.fonts.check(face())) return;
  const word = $('#word');
  word.classList.add('waiting');
  Promise.race([document.fonts.load(face()), new Promise((done) => { setTimeout(done, FACE_WAIT_MS); })])
    .catch(() => {}).then(() => { word.classList.remove('waiting'); fit(); });
}

/* Full screen, where the browser offers it */

const FILL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="in" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="out" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
const fillButton = (small) => (here.canFill ? `<button type="button" class="soft fill ${small ? 'small' : ''}" data-fullscreen>${FILL}<span${small ? ' class="sr"' : ''}></span></button>` : '');

function nameFill() {
  const text = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  document.querySelectorAll('[data-fullscreen]').forEach((el) => { el.lastChild.textContent = text; el.title = text; });
}
function toggleFill() {
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  change?.catch(() => { /* the browser said no, and the page works the same without it */ });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-fullscreen]')) toggleFill(); });
document.addEventListener('fullscreenchange', nameFill);
// Every screen is drawn into #app, so this names the button wherever it turns up.
new MutationObserver(nameFill).observe(app, { childList: true });

/* A question box, since a browser's own confirm() can't be styled or trusted on phones. */

const box = document.getElementById('ask');
let onYes = null;
// typed: the answer only counts once "delete" has been typed out.
function ask({ title, text, yes, no = 'Cancel', typed = false }, then) {
  $('#ask-title', box).textContent = title;
  $('#ask-text', box).textContent = text;
  $('#ask-yes', box).textContent = yes;
  $('#ask-no', box).textContent = no;
  onYes = then;
  $('#ask-type', box).hidden = !typed;
  $('#ask-word', box).value = '';
  $('#ask-yes', box).disabled = typed;
  $('#ask-yes', box).classList.toggle('risky', typed);
  box.showModal();
  $(typed ? '#ask-word' : '#ask-no', box).focus();
}
$('#ask-word', box).addEventListener('input', (e) => { $('#ask-yes', box).disabled = e.target.value.trim().toLowerCase() !== 'delete'; });
$('#ask-word', box).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#ask-yes', box).click(); } });
$('#ask-no', box).addEventListener('click', () => box.close());
$('#ask-yes', box).addEventListener('click', () => { const then = onYes; box.close(); then(); });

/* Moving between screens. A session in progress always has the screen. */

let view = { name: 'home' };
const screens = { home, edit, setup, history: historyScreen, results, backup };

function go(name, args = {}, replace = false) {
  view = { name, ...args };
  try { history[replace ? 'replaceState' : 'pushState'](view, ''); } catch { /* the page works without the back button */ }
  render();
}

function render() {
  const s = data.current;
  document.body.classList.toggle('reading', Boolean(s));
  showLetters();
  if (s) return renderSession();
  here.stayAwake(false);
  shown = null;
  const missing = view.bagId === R.MIX ? !data.bags.some(R.bagReady) : view.bagId && !bagOf(view.bagId) && !view.pool;
  if (['setup', 'edit'].includes(view.name) && missing) view = { name: 'home' };
  // Back can return to a bag's settings after its words have changed, so they're checked afresh.
  if (view.name === 'setup' && bagOf(view.bagId)) {
    const bag = bagOf(view.bagId);
    if (R.bagReady(bag)) {
      if (view.pool) { const has = new Set(bag.words); view = { ...view, pool: bag.words, picked: view.picked.filter((w) => has.has(w)) }; }
    } else if (!view.pool) {
      view = { name: 'edit', bagId: bag.id };
      try { history.replaceState(view, ''); } catch { /* as in go */ }
    }
  }
  if (view.name === 'results' && !data.sessions.some((x) => x.id === view.id)) view = { name: 'history' };
  screens[view.name]();
  scrollTo(0, 0);
  $('h1')?.focus({ preventScroll: true });
}

const page = (html) => { app.innerHTML = `<div class="page">${html}</div>`; };
const on = (sel, fn, type = 'click') => app.querySelectorAll(sel).forEach((el) => el.addEventListener(type, (e) => fn(el, e)));
const back = (label = 'All bags') => `<nav><button type="button" class="text" data-home>${label}</button></nav>`;
const wireHome = () => on('[data-home]', () => go('home'));

/* Home */

function home() {
  const bags = data.bags.map((bag) => {
    const { count } = R.checkWords(bag.words);
    const ready = R.bagReady(bag);
    const last = R.sessionsWith(bag, data.sessions).at(-1);
    return `<li class="bag"><h2>${esc(bag.name)}</h2>
<p class="words">${bag.words.filter(Boolean).map((w) => `<span>${esc(w)}</span>`).join(' ') || 'No words yet'}</p>
${ready ? (last ? `<p class="hand">last read ${esc(dayName(last.startedAt))}</p>` : '') : `<p class="quiet">${count} of 10 different words. Add the rest to practice.</p>`}
<div class="row"><button type="button" class="main" data-practice="${bag.id}" ${ready ? '' : 'disabled'} aria-label="Practice ${esc(bag.name)}">Practice</button><button type="button" class="soft" data-edit="${bag.id}" aria-label="Edit ${esc(bag.name)}">Edit</button><button type="button" class="text danger" data-delete="${bag.id}" aria-label="Delete ${esc(bag.name)}">Delete</button></div></li>`;
  }).join('');
  page(`<header class="lid-label"><h1 tabindex="-1">Little Paper Words</h1><div>${[0, 1, 2, 3].map((n) => candy(n)).join('')}</div></header>
${bags ? `<ul class="bags">${bags}</ul>` : '<section class="note-block"><h2>Start with a bag of 10 words</h2><p>Show one word at a time while your kindergartner reads aloud. Tap <b>Good</b> if they got it, or <b>Again</b> if it needs more practice. Every round ends with a candy.</p></section>'}
<div class="row"><button type="button" class="${bags ? 'soft' : 'main'}" data-new>New bag</button>${data.bags.filter(R.bagReady).length > 1 ? '<button type="button" class="soft" data-mix>Mix bags</button>' : ''}${bags ? '' : '<button type="button" class="soft" data-sample>Try a sample bag</button>'}${data.sessions.length ? '<button type="button" class="soft" data-history>Past results</button>' : ''}${fillButton()}</div>
${here.askHomeScreen ? '<section class="note-block"><h2>Full screen on iPhone</h2><p>In Safari, tap Share, then Add to Home Screen, and open Little Paper Words from its icon. That version keeps its own bags. Use Back up to bring over any you’ve made here.</p></section>' : ''}
<footer><p>${here.SAYS.savedHere}</p><div><button type="button" class="text" data-backup>Back up</button>${data.bags.length || data.sessions.length ? '<button type="button" class="text danger" data-clear>Clear all data</button>' : ''}${here.footerLink}</div></footer>`);
  on('[data-backup]', () => go('backup'));
  on('[data-clear]', () => ask({
    title: 'Clear all data?',
    text: `This erases ${plural(data.bags.length, 'bag')} and ${plural(data.sessions.length, 'past result')} from ${here.SAYS.here}. There’s no way to get them back.`,
    yes: 'Clear everything', typed: true,
  }, () => { clear(); go('home', {}, true); }));
  on('[data-practice]', (el) => go('setup', { bagId: el.dataset.practice }));
  on('[data-edit]', (el) => go('edit', { bagId: el.dataset.edit }));
  on('[data-new]', () => go('edit'));
  on('[data-mix]', () => go('setup', { bagId: R.MIX }));
  on('[data-sample]', () => go('edit', { sample: true }));
  on('[data-history]', () => go('history'));
  on('[data-delete]', (el) => {
    const bag = bagOf(el.dataset.delete);
    ask({ title: `Delete “${bag.name}”?`, text: 'The bag and its words will be gone. Past results stay.', yes: 'Delete bag' }, () => {
      data.bags = data.bags.filter((b) => b !== bag);
      save('bags');
      render();
    });
  });
}

/* Making and editing a bag */

function edit() {
  const saved = view.bagId ? bagOf(view.bagId) : null;
  const key = view.bagId ?? null;
  const original = saved ?? { name: '', words: [] };
  const from = data.draft && data.draft.bagId === key && !view.sample ? data.draft : view.sample ? SAMPLE : original;

  page(`${back()}<h1 tabindex="-1">${saved ? 'Edit bag' : 'New bag'}</h1>
<form novalidate autocomplete="off">
<label class="field" for="bag-name"><span>Bag name</span><input id="bag-name" maxlength="60" placeholder="Winter words" value="${esc(from.name)}"></label>
<details class="paste"><summary>Paste a list</summary><label for="paste-list">Separate words with commas or line breaks. This replaces the words below.</label><textarea id="paste-list" rows="4" autocapitalize="none" autocorrect="off" spellcheck="false"></textarea><button type="button" class="soft" data-fill>Use this list</button></details>
<fieldset><legend>10 words</legend><ol class="fields">${Array.from({ length: 10 }, (_, i) => `<li><label for="word-${i}">${i + 1}</label><div><input id="word-${i}" class="word" maxlength="30" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" aria-describedby="flag-${i}" value="${esc(from.words[i] ?? '')}"><small id="flag-${i}"></small></div></li>`).join('')}</ol></fieldset>
<p id="status" role="status"></p>
<div class="row"><button type="button" class="main" data-start>Save and practice</button><button type="submit" class="soft">Save bag</button><button type="button" class="text" data-cancel>Cancel</button></div>
</form>`);

  const name = $('#bag-name');
  const inputs = [...app.querySelectorAll('.word')];
  let note = '';
  const read = () => ({ name: name.value, words: inputs.map((el) => el.value) });

  function check() {
    const bag = read();
    const c = R.checkWords(bag.words);
    // An empty field only counts as skipped once a later one has a word in it.
    const reached = bag.words.findLastIndex((w) => R.tidy(w));
    inputs.forEach((el, i) => {
      const twin = c.repeats.get(i);
      const flag = twin !== undefined ? `Same as word ${twin + 1}` : i < reached && c.blanks.includes(i) ? 'Skipped' : '';
      el.toggleAttribute('data-flag', Boolean(flag));
      el.setAttribute('aria-invalid', String(twin !== undefined));
      $(`#flag-${i}`).textContent = flag;
    });
    const say = [note];
    const named = Boolean(R.tidy(bag.name));
    if (!named && !c.count) say.push('Give the bag a name and 10 different words.');
    else {
      if (!c.ok) say.push(`${c.count} of 10 different words so far.`);
      if (!named) say.push('Add a name to save the bag.');
    }
    $('#status').textContent = say.filter(Boolean).join(' ');
    $('[data-start]').disabled = !R.bagReady(bag);
    $('[type=submit]').disabled = !R.tidy(bag.name);
  }
  function changed() {
    data.draft = { bagId: key, ...read() };
    save('draft');
    check();
  }
  // Puts a pasted list into the fields from one position on.
  function fill(list, at) {
    const room = 10 - at;
    list.slice(0, room).forEach((word, i) => { inputs[at + i].value = word.slice(0, 30); });
    note = list.length > room ? `Your list had ${plural(list.length, 'word')}, and ${list.length - room} didn’t fit.` : '';
    changed();
  }
  function store() {
    const bag = R.makeBag(name.value, read().words, saved?.id);
    // Looked up again by id, since another tab may have changed the list meanwhile.
    const at = data.bags.findIndex((b) => b.id === bag.id);
    if (at < 0) data.bags.push(bag);
    else data.bags[at] = bag;
    data.draft = null;
    save('bags', 'draft');
    return bag;
  }

  name.addEventListener('input', changed);
  inputs.forEach((el, i) => {
    el.addEventListener('input', () => {
      note = '';
      if (el.value.includes(',')) {
        const list = R.splitList(el.value);
        // A comma after a single word just moves on to the next field.
        if (list.length < 2) { el.value = list[0] ?? ''; inputs[i + 1]?.focus(); } else return fill(list, i);
      }
      changed();
    });
    el.addEventListener('paste', (e) => {
      const list = R.splitList(e.clipboardData?.getData('text') ?? '');
      if (list.length < 2) return;
      e.preventDefault();
      fill(list, i);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      (inputs[i + 1] ?? $('[data-start]')).focus();
    });
  });
  on('[data-fill]', () => {
    const list = R.splitList($('#paste-list').value);
    if (!list.length) return;
    inputs.forEach((el) => { el.value = ''; });
    fill(list, 0);
    $('.paste').open = false;
    inputs[0].focus();
  });
  on('form', (el, e) => { e.preventDefault(); if (R.tidy(name.value)) { store(); go('home'); } }, 'submit');
  on('[data-start]', () => { const bag = store(); go('setup', { bagId: bag.id }); });
  const leave = () => {
    const now = read();
    const same = now.name === original.name && now.words.every((w, i) => w === (original.words[i] ?? ''));
    const out = () => { data.draft = null; save('draft'); go('home'); };
    if (same || view.sample) out();
    else ask({ title: 'Leave without saving?', text: 'Your changes to this bag will be lost.', yes: 'Leave', no: 'Keep editing' }, out);
  };
  on('[data-cancel]', leave);
  on('[data-home]', leave);
  check();
}

/* Choosing today's words */

// The usual way goes unsaid.
const SHUFFLE_SAYS = { rounds: '', passes: 'Shuffle between every pass', keep: 'Original order' };

const MIXED = 'Mixed bags';
const tile = (text, pressed, attrs = '') => `<button type="button" class="tile" aria-pressed="${pressed}" ${attrs}><i class="tickbox">${tick()}</i><span>${esc(text)}</span></button>`;

// Words to tap, folded up under the bag they're from. from is the words on offer, and set the ones
// picked. A word that's in two bags is offered under the first.
function bagTiles(el, bags, from, set, changed) {
  const left = new Set(from);
  const groups = bags.map((b) => ({ name: b.name, words: b.words.filter((w) => left.delete(w)) })).filter((g) => g.words.length);
  el.innerHTML = groups.map((g) => `<details class="group"><summary><b>${esc(g.name)}</b><span></span></summary><div class="tiles">${g.words.map((w) => tile(w, false)).join('')}</div><button type="button" class="text" data-all></button></details>`).join('');
  const parts = [...el.children].map((part, i) => ({ part, words: groups[i].words, tiles: [...part.querySelectorAll('.tile')], all: part.querySelector('[data-all]') }));
  const show = () => parts.forEach(({ part, words, tiles, all }) => {
    const n = words.filter((w) => set.has(w)).length;
    tiles.forEach((t, i) => t.setAttribute('aria-pressed', set.has(words[i])));
    part.querySelector('summary span').textContent = `${n} of ${words.length}`;
    all.textContent = n === words.length ? 'Clear these' : `Pick all ${words.length}`;
  });
  parts.forEach(({ words, tiles, all }) => {
    tiles.forEach((t, i) => t.addEventListener('click', () => { if (!set.delete(words[i])) set.add(words[i]); show(); changed(); }));
    all.addEventListener('click', () => { const clear = words.every((w) => set.has(w)); words.forEach((w) => (clear ? set.delete(w) : set.add(w))); show(); changed(); });
  });
  show();
  return show;
}

function setup() {
  const open = matchMedia('(min-width: 840px) and (min-height: 600px)').matches ? 'open' : ''; // room to show it all
  const asDrawn = JSON.stringify(data.bags);
  const mix = view.bagId === R.MIX;
  const bag = bagOf(view.bagId);
  const others = data.bags.filter((b) => b !== bag && R.bagReady(b));
  // In a mix, the bags to mix. Otherwise there's one bag, and words can be added from the others.
  const mixed = new Set(view.bags ?? others.map((b) => b.id));
  const bagsIn = () => others.filter((b) => mixed.has(b.id));
  let pool = mix ? R.mixWords(bagsIn()) : view.pool ?? bag.words;
  const spare = mix ? [] : R.mixWords([{ words: pool }, ...others]).slice(pool.length);
  const extra = new Set((view.extra ?? []).filter((w) => spare.includes(w)));
  const bagName = mix ? MIXED : bag?.name ?? view.bagName;
  let mode = view.picked ? 'pick' : 'all';
  let picked = new Set(view.picked ?? []);
  let count = Math.min(4, pool.length);
  let drawn = [];
  // A mix is long already, so it starts from one read of each word, and keeps its own amount.
  const amount = mix ? { rounds: 1, passes: 1, ...data.amount?.mix } : { rounds: R.ROUNDS, passes: R.PASSES, ...data.amount };
  const most = { rounds: R.MOST_ROUNDS, passes: R.MOST_PASSES };
  const pref = prefs();
  const pickNote = view.picked ? `The tricky words are picked. Tap any word to change that.${view.gone ? ` ${view.gone} more ${view.gone === 1 ? 'isn’t' : 'aren’t'} in ${mix ? 'your bags' : 'this bag'} now.` : ''}` : '';
  const options = (name, list) => list.map(([v, text]) => `<option value="${v}" ${pref[name] === v ? 'selected' : ''}>${text}</option>`).join('');

  page(`<div class="top">${back()}${bag ? '<button type="button" class="text" data-edit>Edit bag</button>' : ''}</div><h1 tabindex="-1">${esc(bagName)}</h1>
<div class="today">${mix ? `<div class="mix"><div class="tiles" role="group" aria-label="Bags to mix">${others.map((b) => tile(b.name, mixed.has(b.id), `data-bag="${b.id}"`)).join('')}</div><button type="button" class="text" data-every></button></div>` : ''}
<fieldset class="modes"><legend class="sr">Today’s words</legend>${[['all', `All ${pool.length}`], ['pick', 'Pick words'], ['draw', 'Random words']].map(([v, text]) => `<label><input type="radio" name="mode" value="${v}" ${v === mode ? 'checked' : ''}><span>${text}</span></label>`).join('')}</fieldset>
<div id="choose"></div>
${spare.length ? `<details class="extras" ${extra.size ? 'open' : ''}><summary><b>Add words from other bags</b><span id="added-words" aria-live="polite"></span></summary>
<div class="row draw"><span class="stepper"><button type="button" class="soft step" data-extra="-1" aria-label="Fewer extra words">−</button><output id="extra-count"></output><button type="button" class="soft step" data-extra="1" aria-label="More extra words">+</button></span><button type="button" class="soft" data-redeal>Draw again</button></div><div id="extra-bags"></div></details>` : ''}</div>
<details class="settings" ${open}><summary><b>Practice settings</b><span id="now"></span></summary>
${[['rounds', 'Rounds', 'Each one ends with a candy.'], ['passes', 'Passes per round', 'Times through the words.']].map(([k, text, about]) => `<div class="set" role="group" aria-label="${text}" aria-describedby="${k}-about"><span>${text}<small id="${k}-about">${about}</small></span><span class="stepper"><button type="button" class="soft step" data-amount="${k}" data-by="-1" aria-label="Fewer">−</button><output id="${k}" aria-live="polite"></output><button type="button" class="soft step" data-amount="${k}" data-by="1" aria-label="More">+</button></span></div>`).join('')}
<label class="set" for="shuffle"><span>Shuffle</span><select id="shuffle">${options('shuffle', [['rounds', 'Between rounds'], ['passes', 'Between every pass'], ['keep', 'Keep original order']])}</select></label>
<label class="set" for="limit"><span>Time limit, in minutes</span><input id="limit" type="number" inputmode="numeric" min="1" max="180" step="1" placeholder="Off" aria-describedby="limit-note"></label>
<p class="danger" id="limit-note" role="status" hidden>Use a whole number from 1 to 180, or leave it blank.</p>
<div class="set" role="radiogroup" aria-label="Letter shapes"><span>Letter shapes</span><span class="letters">${[['school', 'Handwriting a and g'], ['book', 'Book a and g']].map(([v, text]) => `<label title="${text}"><input type="radio" name="letters" value="${v}" aria-label="${text}" ${pref.letters === v ? 'checked' : ''}><span class="${v}" aria-hidden="true">a g</span></label>`).join('')}</span></div>
<label class="set" for="reading"><span>Reading mode<small>Hides the timer and counts.<span class="laptop"> The buttons fade out too: G is Good, A is Again, U is Undo and Space pauses.</span></small></span><input id="reading" type="checkbox" ${pref.reading ? 'checked' : ''}></label>
<label class="set" for="start-over"><span>Start over on a miss<small>Again goes back to the first word of the pass.</small></span><input id="start-over" type="checkbox" ${pref.startOver ? 'checked' : ''}></label>
</details>
<div class="order"><details ${mix ? '' : open}><summary><b>Card order</b><span id="first" aria-live="polite"></span></summary><ol id="order"></ol></details><button type="button" class="soft" data-shuffle>Shuffle</button></div>
<div class="start"><p id="total" role="status"></p><button type="button" class="main large" data-begin>Start practice</button></div>`);

  // The whole bag in the order the cards are dealt. Today's words are taken from it in turn, so
  // picking and unpicking doesn't disturb the rest. It comes shuffled, so that practice doesn't
  // always open the same way, unless the settings say to keep the bag's own order.
  let deal = pool;
  const chosen = () => {
    const own = new Set(mode === 'all' ? pool : mode === 'draw' ? drawn : pool.filter((w) => picked.has(w)));
    return deal.filter((w) => own.has(w) || extra.has(w));
  };
  // Never opens with the word given, as long as there's another to open with.
  function shuffleDeal(not) {
    do deal = R.shuffle([...pool, ...spare]); while (chosen().length > 1 && chosen()[0] === not);
  }
  function startDeal() {
    const last = data.sessions.findLast((s) => s.bagId === view.bagId);
    if (prefs().shuffle === 'keep') deal = [...pool, ...spare];
    else shuffleDeal(last?.words[R.reads(last)[0]?.[2]]);
  }
  const limit = $('#limit');
  const limitOk = () => limit.validity.valid;

  function choose() {
    const el = $('#choose');
    if (mode === 'all') el.innerHTML = '';
    if (mode === 'pick') {
      const note = pickNote ? `<p class="quiet">${pickNote}</p>` : '';
      if (mix) {
        el.innerHTML = `${note}<div></div>`;
        bagTiles(el.lastChild, bagsIn(), pool, picked, preview);
      } else {
        el.innerHTML = `${note}<div class="tiles">${pool.map((w) => tile(w, picked.has(w))).join('')}</div>`;
        on('#choose .tile', (one) => {
          const word = pool[[...one.parentNode.children].indexOf(one)];
          if (!picked.delete(word)) picked.add(word);
          one.setAttribute('aria-pressed', picked.has(word));
          preview();
        });
      }
    }
    if (mode === 'draw') {
      el.innerHTML = `<div class="row draw"><span class="stepper"><button type="button" class="soft step" data-step="-1" aria-label="One fewer">−</button><output id="count" aria-live="polite"></output><button type="button" class="soft step" data-step="1" aria-label="One more">+</button></span><button type="button" class="soft" data-redraw>Draw again</button><button type="button" class="text" data-tweak>Edit these</button></div><p class="drawn" id="drawn" aria-live="polite"></p>`;
      const redraw = (again) => {
        if (again) drawn = R.draw(pool, count);
        $('#count').textContent = count;
        if (again) startDeal();
        $('#drawn').innerHTML = chosen().filter((w) => drawn.includes(w)).map((w) => `<span>${esc(w)}</span>`).join(' ');
        $('[data-step="-1"]').disabled = count <= 1;
        $('[data-step="1"]').disabled = count === pool.length;
        preview();
      };
      on('[data-step]', (b) => { count = R.stepCount(count, Number(b.dataset.step), pool.length); redraw(true); });
      on('[data-redraw]', () => redraw(true));
      on('[data-tweak]', () => { picked = new Set(drawn); $('[value=pick]').checked = true; setMode('pick'); });
      redraw();
    }
    preview();
  }
  function preview() {
    const words = chosen();
    const { rounds, passes } = amount;
    app.querySelectorAll('[data-amount]').forEach((b) => {
      const next = amount[b.dataset.amount] + Number(b.dataset.by);
      b.disabled = next < 1 || next > most[b.dataset.amount];
    });
    for (const k of ['rounds', 'passes']) $(`#${k}`).textContent = amount[k];
    $('#first').textContent = words.length ? `Starts with “${words[0]}”` : '';
    $('[data-shuffle]').disabled = words.length < 2;
    $('#order').innerHTML = words.map((w) => `<li>${esc(w)}</li>`).join('');
    $('#total').textContent = words.length ? [plural(words.length, 'word'), plural(words.length * passes * rounds, 'read') + (prefs().startOver ? ' or more' : ''), plural(rounds, 'candy', 'candies')].join(' · ') : mix && !mixed.size ? 'Pick at least one bag' : 'Pick at least one word';
    ready();
  }
  function ready() {
    const { shuffle, reading, startOver } = prefs();
    $('#now').textContent = [plural(amount.rounds, 'round'), plural(amount.passes, 'pass', 'passes'), SHUFFLE_SAYS[shuffle], limit.value && limitOk() && `${limit.value} min limit`, reading && 'Reading mode', startOver && 'Start over on a miss'].filter(Boolean).join(' · ');
    $('#limit-note').hidden = limitOk();
    if (!limitOk()) $('.settings').open = true;
    $('[data-begin]').disabled = !chosen().length || !limitOk();
  }
  function setMode(next) {
    mode = next;
    if (mode === 'draw') drawn = R.draw(pool, count);
    startDeal();
    choose();
  }
  // The bags in a mix changed, so its words did too.
  function showMix() {
    pool = R.mixWords(bagsIn());
    count = Math.min(Math.max(count, 1), pool.length);
    app.querySelectorAll('[data-bag]').forEach((el) => el.setAttribute('aria-pressed', mixed.has(el.dataset.bag)));
    $('[data-every]').textContent = mixed.size === others.length ? 'Clear all' : 'Pick all bags';
    $('.modes span').textContent = `All ${pool.length}`;
    setMode(mode);
  }
  let showTiles = () => {};
  function showExtra() {
    $('#extra-count').textContent = extra.size;
    $('#added-words').textContent = extra.size ? `${extra.size} added` : '';
    $('[data-extra="-1"]').disabled = !extra.size;
    $('[data-extra="1"]').disabled = extra.size === spare.length;
    $('[data-redeal]').disabled = !extra.size || extra.size === spare.length;
    preview();
  }
  // More adds words at random and fewer takes back the latest, so words picked by hand stay.
  function setExtra(n) {
    const more = R.draw(spare.filter((w) => !extra.has(w)), Math.max(n - extra.size, 0));
    more.forEach((w) => extra.add(w));
    [...extra].slice(n).forEach((w) => extra.delete(w));
    showTiles();
    startDeal();
    showExtra();
  }
  const setPref = (name, value) => { data.prefs = { ...prefs(), [name]: value }; save('prefs'); showLetters(); ready(); };

  on('[name=mode]', (el) => setMode(el.value), 'change');
  on('[data-bag]', (el) => { if (!mixed.delete(el.dataset.bag)) mixed.add(el.dataset.bag); showMix(); });
  on('[data-every]', () => { const clear = mixed.size === others.length; others.forEach((b) => (clear ? mixed.delete(b.id) : mixed.add(b.id))); showMix(); });
  on('[data-extra]', (b) => setExtra(R.stepCount(extra.size, Number(b.dataset.extra), spare.length)));
  on('[data-redeal]', () => { const n = extra.size; extra.clear(); setExtra(n); });
  on('[data-amount]', (b) => { amount[b.dataset.amount] += Number(b.dataset.by); preview(); });
  on('#shuffle', (el) => { setPref('shuffle', el.value); startDeal(); preview(); }, 'change');
  on('[data-shuffle]', () => { shuffleDeal(chosen()[0]); preview(); });
  on('[name=letters]', (el) => setPref('letters', el.value), 'change');
  on('#reading', (el) => setPref('reading', el.checked), 'change');
  on('#start-over', (el) => { setPref('startOver', el.checked); preview(); }, 'change');
  limit.addEventListener('input', ready);
  on('[data-edit]', () => go('edit', { bagId: bag.id }));
  on('[data-begin]', () => {
    // The bag may have been changed in another tab since this screen was drawn.
    if (JSON.stringify(data.bags) !== asDrawn) { render(); return; }
    data.current = R.startSession({ bagId: view.bagId, bagName, bagWords: pool, words: chosen(), limitMinutes: Number(limit.value) || null, shuffle: prefs().shuffle, startOver: prefs().startOver, ...amount });
    data.amount = mix ? { ...data.amount, mix: amount } : amount;
    save('current', 'amount');
    lock();
    render();
  });
  wireHome();
  startDeal();
  choose();
  if (mix) showMix();
  if (spare.length) { showTiles = bagTiles($('#extra-bags'), others, spare, extra, showExtra); showExtra(); }
}

/* The session: cards, breaks and pauses */

let shown = null; // which session screen is up, and for which round
let lockedUntil = 0;
let lastTick = 0;
let lastSave = 0;
const lock = () => { lockedUntil = performance.now() + LOCK_MS; };

// Marking the session with this tab makes every save a change that other open tabs hear about.
const TAB = Math.random().toString(36).slice(2);
const keep = () => { lastSave = performance.now(); data.current.tab = TAB; save('current'); };

// A press only scores the card it began on, so one that started before the card came up doesn't count.
let dealt = 0; // goes up with every card shown
let pressed = null; // what it was when the current press began
addEventListener('pointerdown', () => { pressed = dealt; }, true);
addEventListener('pointercancel', () => { pressed = null; }, true);
addEventListener('click', () => { pressed = null; });

// Every session button and key comes through here, so one tap can never count twice.
const KEY = 'key';
const PRESS = 'press';
function act(fn, scoring = null) {
  if (performance.now() < lockedUntil || box.open || (scoring && between) || (scoring === PRESS && pressed !== null && pressed !== dealt)) return;
  clock();
  endBetween();
  if (!fn(data.current)) { renderSession(); return; }
  lock();
  keep();
  if (scoring) here.scored();
  if (scoring && R.passDone(data.current)) { startBetween(data.current); return; }
  renderSession();
}
const actions = {
  good: (by = PRESS) => act((s) => R.score(s, true), by),
  missed: (by = PRESS) => act((s) => R.score(s, false), by),
  undo: () => act(R.undo),
  pause: () => act(R.pause),
  resume: () => act(R.resume),
  more: () => act(R.addTime),
  next: () => act((s) => R.startRound(s)),
  results: () => { if (performance.now() >= lockedUntil) close(); },
  finish: () => {
    if (performance.now() < lockedUntil) return;
    const s = data.current;
    ask({ title: 'Finish now?', text: 'You’ll see the results so far. To practice more, start a new session.', yes: 'Finish', no: 'Keep going' }, close);
  },
};

// How far a session got. Reads can outnumber the plan when passes start over, so there it goes by passes.
const soFar = (s) => (s.startOver
  ? `${Math.floor(s.scores.length / s.words.length)} of ${plural(R.roundsOf(s) * R.passesOf(s), 'pass', 'passes')} done`
  : `${s.scores.length} of ${R.planned(s)} reads scored`);

function close() {
  const s = R.finish(data.current);
  const at = data.sessions.findIndex((x) => x.id === s.id);
  if (at < 0) data.sessions.push(s); else data.sessions[at] = s;
  data.current = null;
  const stored = save('sessions');
  go('results', { id: s.id }, true);
  // Until the results are safely stored, the finished session stays in storage as the copy.
  stored.then((ok) => { if (ok && !data.current) save('current'); });
}

function clock() {
  const now = performance.now();
  const gap = now - lastTick;
  lastTick = now;
  const s = data.current;
  if (!s || s.phase !== 'play' || s.paused) return;
  if (gap > SLEEP_MS) { R.pause(s); keep(); renderSession(); return; }
  if (between) return;
  const full = R.tick(s, gap);
  showTime(s);
  if (full) { keep(); renderSession(); } else if (now - lastSave > 1000) keep();
}
setInterval(clock, 200);

function showTime(s) {
  const el = $('.time');
  if (!el) return;
  const text = clockFace(s.activeMs);
  if (el.textContent !== text) el.textContent = text;
}

function leaveTab() {
  const s = data.current;
  if (!s) return;
  clock();
  if (R.pause(s)) renderSession();
  keep();
}
here.onLeave(leaveTab);

/* The end of a pass: the last box gets its check while the word stays up, then the round's candy
   colors in a little more. Then the first word comes up by itself, or sooner with a tap on the card.
   Scoring waits and the clock stops, but Undo and Pause work. The last pass of a round goes to the
   candy break instead. */

const HOLD_MS = 700;
const CANDY_MS = 1300;
let between = 0;

const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function setScoring(ready) {
  app.querySelectorAll('.score button').forEach((el) => { if (ready) el.removeAttribute('aria-disabled'); else el.setAttribute('aria-disabled', 'true'); });
}
function startBetween(s) {
  $('.session').classList.add('between');
  $('.marks > i:last-child')?.classList.add('on', 'last');
  if ($('.track')) $('.track i').style.width = '100%';
  $('[data-do=undo]').disabled = false;
  setScoring(false);
  $('#said').textContent = `Pass ${COUNT[Math.round(R.candyShare(s) * R.passesOf(s))]} complete.`;
  between = setTimeout(() => showCandy(s), HOLD_MS);
}
function showCandy(s) {
  const share = R.candyShare(s);
  const done = Math.round(share * R.passesOf(s));
  $('#card').insertAdjacentHTML('beforeend', `<button type="button" class="passed" aria-label="Go on to the next word">${partCandy(R.candies(s), (done - 1) / R.passesOf(s))}${prefs().reading ? '' : `<span class="caption">Pass ${done} done!</span>`}</button>`);
  $('.passed').addEventListener('click', nextPass);
  $('.passed').getBoundingClientRect(); // so the coloring starts from where the last pass left it
  for (const el of app.querySelectorAll('.part')) el.style = shareStyle(share);
  between = setTimeout(nextPass, CANDY_MS);
}
// The one way on from here, whether by itself or by a tap. The clock starts from this moment, and
// the same short lock as after any score keeps a stray tap off a word nobody has read yet.
function nextPass() {
  endBetween();
  if (!data.current) return;
  lastTick = performance.now();
  lock();
  renderSession();
}
function endBetween() {
  if (!between) return;
  clearTimeout(between);
  between = 0;
  $('.passed')?.remove();
  $('.session')?.classList.remove('between');
  setScoring(true);
  if ($('#said')) $('#said').textContent = '';
}

function renderSession() {
  const s = data.current;
  endBetween();
  const screen = s.phase === 'play' ? (s.paused ? (R.overLimit(s) ? 'limit' : 'pause') : 'card') : s.phase;
  // The round is part of it, since undoing the first card of a round goes back to the one before.
  const now = `${screen} ${R.candies(s)}`;
  if (now !== shown) {
    shown = now;
    lastTick = performance.now();
    ({ card: cardScreen, pause: pauseScreen, limit: pauseScreen, break: breakScreen, done: breakScreen })[screen](s);
    on('[data-do]', (el) => actions[el.dataset.do]());
    showTime(s);
  }
  here.stayAwake(screen === 'card');
  if (screen === 'card') deal(s);
}
const showing = (screen) => Boolean(shown?.startsWith(`${screen} `));

const bar = (s, round, button = '') => `<header class="bar"><div class="round"><p>Round ${round} of ${R.roundsOf(s)}</p><p class="time" role="timer" aria-label="Reading time"></p></div>${fillButton(true)}${button}</header>`;

function cardScreen(s) {
  const plain = prefs().reading;
  const pause = '<button type="button" class="soft small" data-do="pause">Pause</button>';
  app.innerHTML = `<div class="session ${plain ? 'plain' : ''}"><h1 class="sr">Practice</h1>${plain ? `<header class="bar">${candyRow(s)}${pause}</header>` : bar(s, R.card(s).round + 1, pause) + candyRow(s)}
<div class="card" id="card"><p id="word"></p></div><p id="said" class="sr" role="status"></p>
${plain ? '' : `<div class="place"><p id="place"></p>${s.words.length > R.BAG_SIZE ? '<div class="track" aria-hidden="true"><i></i></div>' : `<div class="marks" aria-hidden="true">${s.words.map((_, i) => `<i class="tickbox">${tick(i)}</i>`).join('')}</div>`}</div>`}
<div class="score"><button type="button" class="again" data-do="missed">Again</button><button type="button" class="good" data-do="good">Good</button></div>
<button type="button" class="text undo" data-do="undo">Undo last word</button>${data.sessions.length ? '' : '<p class="hint" id="hint">Good if they got it, Again if not yet.</p>'}</div>`;
  sizer.disconnect();
  sizer.observe($('#card'));
  if (plain) stir();
  awaitFace();
}

// In reading mode on a laptop the buttons fade away, and come back while the mouse is moving.
let settle = 0;
function stir() {
  document.body.classList.add('stirred');
  clearTimeout(settle);
  settle = setTimeout(() => document.body.classList.remove('stirred'), 2500);
}
document.addEventListener('pointermove', (e) => { if (data.current && e.pointerType === 'mouse' && (e.movementX || e.movementY)) stir(); });

function deal(s) {
  const c = R.card(s);
  const word = $('#word');
  dealt += 1;
  word.textContent = c.text;
  $('#said').textContent = R.startedOver(s) ? 'Back to the first word.' : '';
  if ($('#place')) {
    $('#place').textContent = `Pass ${c.pass + 1} of ${R.passesOf(s)} · ${R.startedOver(s) ? 'Back to the first word' : `Word ${c.place + 1} of ${s.words.length}`}`;
    // More than a bag of words is too many boxes, so it's a line that fills up.
    if ($('.track')) $('.track i').style.width = `${(c.place / s.words.length) * 100}%`;
    else [...$('.marks').children].forEach((el, i) => { el.classList.toggle('on', i < c.place); el.classList.remove('last'); });
  }
  const part = $('.candies .part');
  if (part) part.style = shareStyle(R.candyShare(s));
  $('[data-do=undo]').disabled = !R.canUndo(s);
  // Someone's very first card says what the buttons mean, where there's nothing to undo yet.
  if ($('#hint')) $('#hint').hidden = R.canUndo(s);
  fit();
  // The same small motion whatever the score, so a repeated word still reads as a new card.
  for (const a of word.getAnimations()) a.cancel();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) word.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
}

// Sets the word as large as the card allows, on one line.
function fit() {
  const word = $('#word');
  if (!word) return;
  const card = word.parentNode;
  const style = getComputedStyle(card);
  const width = card.clientWidth - 2 * parseFloat(style.paddingLeft);
  const height = card.clientHeight - 2 * parseFloat(style.paddingTop);
  word.style.fontSize = '100px';
  // A short word stops growing before it shouts, a little later on a bigger card.
  const most = prefs().reading ? Math.max(340, width * 0.42) : Math.max(200, width * 0.36);
  const size = Math.min((width / word.offsetWidth) * 100, height / 1.5, most);
  word.style.fontSize = `${Math.max(size, 12)}px`;
}
const sizer = new ResizeObserver(fit);
document.fonts?.ready.then(fit);
document.fonts?.addEventListener?.('loadingdone', fit);

function pauseScreen(s) {
  const limit = R.overLimit(s);
  app.innerHTML = `<div class="session still">${bar(s, R.card(s).round + 1)}${candyRow(s)}
<div class="card note"><h1 tabindex="-1">${limit ? 'Good place to stop' : 'Paused'}</h1><p>${duration(s.activeMs)} of reading so far</p></div>
<div class="stack">${limit ? '<button type="button" class="main large" data-do="more">Add 2 minutes</button>' : '<button type="button" class="main large" data-do="resume">Resume</button>'}<button type="button" class="soft large" data-do="finish">Finish now</button></div></div>`;
  $('.main').focus({ preventScroll: true });
}

function breakScreen(s) {
  const count = R.candies(s);
  const done = s.phase === 'done';
  const allDone = count === 1 ? 'All done!' : count === 2 ? 'Both rounds done!' : `All ${inWords(count)} rounds done!`;
  app.innerHTML = `<div class="session still treat">${prefs().reading ? '' : bar(s, count)}
<div class="card note">${done ? `<div class="prize">${jar(s, true)}</div>` : `<div class="prize">${candy(count - 1, true, 'fresh')}${jar(s)}</div>`}<h1 tabindex="-1">${done ? allDone : 'You earned a candy!'}</h1></div>
<div class="stack">${done ? '<button type="button" class="main large" data-do="results">View results</button>' : `<button type="button" class="main large" data-do="next">Start round ${count + 1}</button><button type="button" class="soft large" data-do="finish">Finish now</button>`}<button type="button" class="text undo" data-do="undo">Undo last word</button></div></div>`;
  $('h1').focus({ preventScroll: true });
}

// M is from when Again was called Missed.
const KEYS = { g: 'good', a: 'missed', m: 'missed', u: 'undo' };
document.addEventListener('keydown', (e) => {
  if (!data.current || box.open || e.target.closest?.('input, textarea, select')) return;
  if (e.repeat) { if (e.key === 'Enter' || e.key === ' ' || KEYS[e.key.toLowerCase()]) e.preventDefault(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const does = KEYS[e.key.toLowerCase()];
  const paused = showing('pause');
  if (does && $(`[data-do=${does}]`)) { e.preventDefault(); actions[does](KEY); }
  // Space pauses even when Good still has focus from a click. While paused, it works a focused button as usual.
  if (e.key === ' ' && (showing('card') || (paused && !e.target.closest?.('button')))) { e.preventDefault(); swallow = true; actions[paused ? 'resume' : 'pause'](); }
});
// Firefox clicks a focused button when Space comes up, unless that is stopped too.
let swallow = false;
document.addEventListener('keyup', (e) => { if (e.key === ' ' && swallow) { e.preventDefault(); swallow = false; } });

/* Results */

const practice = (bagId, bagName, choice) => go('setup', { bagId, bagName, ...choice });
const againButton = (choice, text, attrs = '') => (choice.picked.length || choice.extra.length ? `<button type="button" class="main" data-again ${attrs}>${text}</button>` : '');

function results() {
  const s = data.sessions.find((x) => x.id === view.id);
  const { rows, total, firsts, toWorkOn: tricky } = R.results(s);
  // In the bag's order, not the shuffled one, so one day's page lines up with the next. Words
  // added from other bags come after.
  const place = (r) => (s.bagWords.indexOf(r.word) + 1 || Infinity);
  rows.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)));
  const choice = R.missedSelection(s, bagOf(s.bagId), data.bags);
  // With this many words the table is long, so the ones to work on come first.
  const toWorkOn = rows.length > R.BAG_SIZE && tricky.length ? `<p><b>${plural(tricky.length, 'word')} to work on</b></p><p class="drawn">${tricky.map((w) => `<span>${esc(w)}</span>`).join(' ')}</p>` : '';
  // Marks sit in lines of five at most, so ten passes still make a narrow column.
  const slowIn = (c) => c.marks.filter((m) => m === R.SLOW).length;
  const cell = (c, i) => `<td>${c.tries ? `<span class="reads" style="--w:${Math.min(R.passesOf(s), 5)}" role="img" aria-label="Round ${i + 1}: ${c.good} of ${c.tries} good${slowIn(c) ? `, ${slowIn(c)} slow` : ''}">${c.marks.map(mark).join('')}</span>` : ''}</td>`;
  page(`${back()}<div><h1 tabindex="-1">${esc(s.bagName)}</h1><p class="hand">${esc(dayName(s.startedAt))}</p>${toWorkOn}</div>
${R.isPartial(s) ? `<p>Finished early, with ${soFar(s)}.</p>` : ''}
<div class="scroll"><table class="record"><thead><tr><th scope="col">Word</th>${total.rounds.map((_, i) => `<th scope="col"><abbr title="Round ${i + 1}">R${i + 1}</abbr></th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.word)}</th>${r.rounds.map(cell).join('')}</tr>`).join('')}</tbody></table></div>
<p class="quiet key" aria-hidden="true"><span>${mark(1)} Good</span> ${rows.some((r) => r.rounds.some(slowIn)) ? `<span>${mark(R.SLOW)} ${SLOW_KEY}</span> ` : ''}<span>${mark(0)} Again</span></p>
<div class="row">${againButton(choice, 'Practice tricky words')}<button type="button" class="soft" data-history>Past results</button></div>
<section class="numbers"><h2>By the numbers</h2>
<p>${total.tries ? `${total.good} of ${plural(total.tries, 'read')} good (${R.accuracy(total.good, total.tries)}), and ${firsts.good} of ${plural(firsts.tries, 'word')} right on the first try. ` : ''}${plural(R.candies(s), 'candy', 'candies')} in ${duration(s.activeMs)}.${R.redoneOf(s).length ? ` Started over ${plural(R.redoneOf(s).length, 'time')}.` : ''}${total.slow ? ` ${plural(total.slow, 'good read')} took over ${R.SLOW_MS / 1000} seconds.` : ''}</p>
<table><thead><tr><th scope="col">Word</th><th scope="col">First try</th><th scope="col">Overall</th><th scope="col">Last round</th></tr></thead><tbody>${R.byTrouble(rows).map((r) => `<tr><th scope="row">${esc(r.word)}</th><td>${r.tries ? (r.first === R.SLOW ? '<span class="miss">Good, slow</span>' : r.first ? 'Good' : '<span class="miss">Again</span>') : '–'}</td><td>${R.accuracy(r.good, r.tries)}</td><td>${r.last ? `${r.last.good}/${r.last.tries}` : '–'}</td></tr>`).join('')}</tbody></table></section>`);
  wireHome();
  on('[data-history]', () => go('history'));
  on('[data-again]', () => practice(s.bagId, s.bagName, choice));
}

/* Past results */

const DAYS = 7; // how many days of practice the progress table shows
const PHONE_DAYS = 3;

function progress(list, bag) {
  const { days, words } = R.byDay(list);
  const recent = days.slice(-DAYS);
  // The bag as it is now, in its own order, or every word it had if the bag is gone.
  const now = [...R.bagKeys(list, bag)];
  const names = new Map(words.map((w) => [w.key, w.word]));
  const rows = now.filter((key) => recent.some((d) => d.words.has(key)));
  if (!rows.length) return '';
  const old = (i) => (i < recent.length - PHONE_DAYS ? 'class="older"' : '');
  const head = recent.map((d, i) => `<th scope="col" ${old(i)}>${new Date(d.at).toLocaleDateString([], { weekday: 'short' })}<small>${new Date(d.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</small></th>`).join('');
  const cell = (c, i) => `<td ${old(i)}>${c ? `<span class="day">${mark(c.first, i)}<span class="sr">First read ${c.first === R.SLOW ? 'Good but slow' : c.first ? 'Good' : 'Again'}, </span>${R.accuracy(c.good, c.tries)}</span>` : ''}</td>`;
  return `<div class="scroll"><table class="days"><thead><tr><th scope="col">Word</th>${head}</tr></thead><tbody>${rows.map((key) => `<tr><th scope="row">${esc(names.get(key))}</th>${recent.map((d, i) => cell(d.words.get(key), i)).join('')}</tr>`).join('')}</tbody></table></div>
<p class="quiet key"><span>${mark(1)} or ${mark(0)} is the first read that day. The percent covers all of that day’s reads.</span>${rows.some((key) => recent.some((d) => d.words.get(key)?.first === R.SLOW)) ? ` <span>${mark(R.SLOW)} ${SLOW_KEY}.</span>` : ''}</p>`;
}

function historyScreen() {
  const groups = new Map();
  for (const s of [...data.sessions].sort((a, b) => b.startedAt - a.startedAt)) {
    if (!groups.has(s.bagId)) groups.set(s.bagId, []);
    groups.get(s.bagId).push(s);
  }
  // Reads in a mix, and of words added from other bags, count for the bag each word is in. So a
  // bag can have progress to show without a session of its own.
  const counted = new Map([...groups].filter(([bagId]) => bagId !== R.MIX));
  for (const bag of data.bags) {
    const list = R.sessionsWith(bag, data.sessions);
    if (!list.length) continue;
    if (!groups.has(bag.id)) groups.set(bag.id, []);
    if (R.bagReady(bag)) counted.set(bag.id, list);
  }
  const choices = new Map([...counted].map(([bagId, list]) => [bagId, R.trickySelection(list, bagOf(bagId))]));
  const said = (s) => {
    const n = s.words.length;
    if (s.bagId === R.MIX) return n > R.BAG_SIZE ? plural(n, 'word') : s.words.map(esc).join(', ');
    const added = R.addedWords(s).length;
    if (added) return `${plural(n, 'word')}, ${added} from other bags`;
    return n === R.BAG_SIZE ? 'All 10 words' : s.words.map(esc).join(', ');
  };
  const item = (s, name) => {
    const { total } = R.results(s);
    return `<li><button type="button" class="open" data-open="${s.id}"><b>${when(s.startedAt)}</b><span>${said(s)}</span><span>${plural(R.candies(s), 'candy', 'candies')}, ${duration(s.activeMs)}${R.isPartial(s) ? ', finished early' : ''}${s.bagName === name ? '' : `, as “${esc(s.bagName)}”`}</span><strong>${R.accuracy(total.good, total.tries)}</strong></button><button type="button" class="text danger" data-delete="${s.id}" aria-label="Delete results from ${when(s.startedAt)}">Delete</button></li>`;
  };
  const SHORT = 4;
  page(`${back()}<h1 tabindex="-1">Past results</h1>
${groups.size ? '' : '<p>Nothing yet.</p>'}
${[...groups].map(([bagId, list]) => {
    const bag = bagOf(bagId);
    const mix = bagId === R.MIX;
    const name = mix ? MIXED : bag?.name ?? list[0].bagName;
    const items = list.map((s) => item(s, name));
    const table = mix ? '' : progress(counted.get(bagId), bag);
    return `<section class="past"><h2>${esc(name)}${bag || mix ? '' : ' <small>(deleted bag)</small>'}</h2><div>${mix ? '<p class="quiet">Each word also counts in its own bag’s progress.</p>' : `${items.length ? table : `<details><summary>Words read in a mix</summary>${table}</details>`}
<div class="row">${againButton(choices.get(bagId), 'Practice tricky words', `data-bag="${bagId}" aria-label="Practice tricky words from ${esc(name)}"`)}</div>`}</div>
<div><ul>${items.slice(0, SHORT).join('')}</ul>${items.length > SHORT ? `<details><summary>${plural(items.length - SHORT, 'earlier session')}</summary><ul>${items.slice(SHORT).join('')}</ul></details>` : ''}</div></section>`;
  }).join('')}
<p class="quiet">${here.SAYS.atRisk} <button type="button" class="link" data-backup>Back up</button> to keep a copy.</p>`);
  wireHome();
  on('[data-backup]', () => go('backup'));
  on('[data-again]', (el) => practice(el.dataset.bag, counted.get(el.dataset.bag)[0].bagName, choices.get(el.dataset.bag)));
  on('[data-open]', (el) => go('results', { id: el.dataset.open }));
  on('[data-delete]', (el) => ask({ title: 'Delete these results?', text: 'This session will be gone from your history for good.', yes: 'Delete results' }, () => {
    data.sessions = data.sessions.filter((s) => s.id !== el.dataset.delete);
    save('sessions');
    render();
  }));
}

/* Backing up. As a file, or as text for browsers that won't save a file. */

function backup() {
  const has = data.bags.length || data.sessions.length;
  page(`${back()}<h1 tabindex="-1">Back up</h1>
<section class="note-block"><h2>Save a copy</h2><p>${has ? `${plural(data.bags.length, 'bag')} and ${plural(data.sessions.length, 'past result')}.` : 'There’s nothing here to save yet.'}</p>
<div class="row"><button type="button" class="main" data-export ${has ? '' : 'disabled'}>Save file</button><button type="button" class="soft" data-copy ${has ? '' : 'disabled'}>Copy as text</button></div><p id="saved" role="status"></p></section>
<section class="note-block"><h2>Bring in a backup</h2><p>This adds to what’s here. Nothing gets replaced.</p>
<div class="row"><label class="button soft" for="backup-file">Choose file<input id="backup-file" type="file" accept=".json,.txt,application/json,text/plain"></label></div>
<label class="field" for="backup-text"><span>Or paste the text</span><textarea id="backup-text" rows="4" autocapitalize="none" autocorrect="off" spellcheck="false"></textarea></label>
<div class="row"><button type="button" class="soft" data-paste disabled>Add pasted backup</button></div><p id="added" role="status"></p></section>`);
  const saved = (text) => { if ($('#saved')) $('#saved').textContent = text; };
  const bring = async (text) => {
    const got = R.unpack(text);
    if (!got) { $('#added').textContent = 'That isn’t a Little Paper Words backup, so nothing changed.'; return; }
    const { bags, sessions, added } = R.merge(data, got);
    const before = { bags: data.bags, sessions: data.sessions };
    Object.assign(data, { bags, sessions });
    if (!await save('bags', 'sessions')) {
      Object.assign(data, before);
      save('bags', 'sessions');
      $('#added').textContent = here.SAYS.cantSave;
      return;
    }
    const already = got.bags.length + got.sessions.length - added.bags - added.sessions;
    backup();
    $('#added').textContent = [`Added ${plural(added.bags, 'bag')} and ${plural(added.sessions, 'past result')}.`, already && `${already} already here.`, got.skipped && `${got.skipped} couldn’t be read.`].filter(Boolean).join(' ');
  };
  on('[data-export]', async () => {
    const d = new Date();
    const name = `little-paper-words-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    saved(await here.saveFile(name, R.pack(data)));
  });
  on('[data-copy]', async () => {
    const text = R.pack(data);
    try { await here.copyText(text); saved('Copied. Paste it into a note to keep it.'); } catch {
      $('#backup-text').value = text;
      $('#backup-text').select();
      saved('Copying was blocked, so the text is in the box below for you to copy.');
    }
  });
  on('#backup-file', async (el) => { const file = el.files[0]; el.value = ''; if (file) bring(await file.text()); }, 'change');
  on('#backup-text', (el) => { $('[data-paste]').disabled = !el.value.trim(); }, 'input');
  on('[data-paste]', () => bring($('#backup-text').value));
  wireHome();
}

/* Starting up */

addEventListener('popstate', (e) => {
  if (box.open) box.close();
  view = e.state && screens[e.state.name] ? e.state : { name: 'home' };
  if (data.current) leaveTab();
  render();
});

// Another tab changed something. Only one tab runs the clock, so a session shows here as paused.
onOtherTab(() => {
  if (data.current) {
    data.current.paused = data.current.phase === 'play';
    render();
  } else if (shown || ['home', 'history'].includes(view.name)) render();
});

await load();
// Its results were saved, but the browser closed before it was cleared away.
if (data.current && data.sessions.some((s) => s.id === data.current.id)) { data.current = null; save('current'); }
if (data.current) R.pause(data.current);
if (data.draft) view = data.draft.bagId ? { name: 'edit', bagId: data.draft.bagId } : { name: 'edit' };
try { history.replaceState(view, ''); } catch { /* as above */ }
render();
