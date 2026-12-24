import * as R from './rules.js';
import { data, load, save, clear, failed, onOtherTab } from './store.js';

const app = document.getElementById('app');
const $ = (sel, root = app) => root.querySelector(sel);
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const bagOf = (bagId) => data.bags.find((b) => b.id === bagId);

const LATE_MS = 15 * 60 * 1000; // when the timer changes color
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
const when = (ms) => new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const candy = (on, extra = '') => `<svg class="candy ${on ? 'on' : ''} ${extra}" viewBox="0 0 100 60" aria-hidden="true"><use href="#candy"/></svg>`;
const candyRow = (s, fresh, count = R.candies(s)) => `<div class="candies" style="--n:${R.roundsOf(s)};--m:${Math.min(R.roundsOf(s), 4)}" role="img" aria-label="${count} of ${R.roundsOf(s)} candies earned">${Array.from({ length: R.roundsOf(s) }, (_, i) => candy(i < count, fresh && i === count - 1 ? 'fresh' : '')).join('')}</div>`;

/* Full screen. iPhone browsers don't offer it to web pages, so there the way in is
   the Home Screen: app.webmanifest makes the page open with no browser bars. */

const canFill = Boolean(document.fullscreenEnabled);
const fromHomeScreen = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const askHomeScreen = !canFill && !fromHomeScreen && window === window.top && /iPhone|iPod/.test(navigator.userAgent);
const FILL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="in" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="out" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
const fillButton = (small) => (canFill ? `<button type="button" class="soft fill ${small ? 'pill' : ''}" data-fullscreen>${FILL}<span${small ? ' class="sr"' : ''}></span></button>` : '');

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
const screens = { home, edit, setup, history: historyScreen, results };

function go(name, args = {}, replace = false) {
  view = { name, ...args };
  try { history[replace ? 'replaceState' : 'pushState'](view, ''); } catch { /* the page works without the back button */ }
  render();
}

function render() {
  const s = data.current;
  document.body.classList.toggle('reading', Boolean(s));
  if (s) return renderSession();
  shown = null;
  if (['setup', 'edit'].includes(view.name) && view.bagId && !bagOf(view.bagId) && !view.pool) view = { name: 'home' };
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
    const last = data.sessions.findLast((s) => s.bagId === bag.id);
    return `<li class="bag"><h2>${esc(bag.name)}</h2>
<p class="words">${bag.words.filter(Boolean).map(esc).join(', ') || 'No words yet'}</p>
<p class="quiet">${ready ? (last ? `Last practiced ${when(last.startedAt)}` : 'Not practiced yet') : `${count} of 10 different words. Add the rest to practice.`}</p>
<div class="row"><button type="button" class="main" data-practice="${bag.id}" ${ready ? '' : 'disabled'} aria-label="Practice ${esc(bag.name)}">Practice</button><button type="button" class="soft" data-edit="${bag.id}" aria-label="Edit ${esc(bag.name)}">Edit</button><button type="button" class="text danger" data-delete="${bag.id}" aria-label="Delete ${esc(bag.name)}">Delete</button></div></li>`;
  }).join('');
  page(`<header class="hero">${candy(true, 'big')}<div><h1 tabindex="-1">Snap Words</h1><p>A child reads one word aloud. A grown-up taps once to score it. After each round, they take a candy break together.</p></div></header>
${bags ? `<ul class="bags">${bags}</ul>` : '<section class="empty"><h2>Start with a bag of 10 words</h2><p>Give it a name, type or paste the words, and it’s saved here for next time.</p></section>'}
<div class="row"><button type="button" class="${bags ? 'soft' : 'main'}" data-new>New bag</button>${bags ? '' : '<button type="button" class="soft" data-sample>Try a sample bag</button>'}${data.sessions.length ? '<button type="button" class="soft" data-history>Past results</button>' : ''}${fillButton()}</div>
${askHomeScreen ? '<section class="empty"><h2>Full screen on iPhone</h2><p>In Safari, tap Share, then Add to Home Screen, and open Snap Words from its icon. Do this before you make your bags, because the Home Screen version keeps its own and won’t see the ones saved here.</p></section>' : ''}
<footer><p>Bags and results are saved in this browser, on this device only.</p><p><a href="https://randysmithjr.com/">randysmithjr.com</a></p>${bags || data.sessions.length ? '<button type="button" class="text danger" data-clear>Clear all data</button>' : ''}</footer>`);
  on('[data-clear]', () => ask({
    title: 'Clear all data?',
    text: `This erases ${plural(data.bags.length, 'bag')} and ${plural(data.sessions.length, 'past result')} from this browser. There’s no way to get them back.`,
    yes: 'Clear everything', typed: true,
  }, () => { clear(); go('home', {}, true); }));
  on('[data-practice]', (el) => go('setup', { bagId: el.dataset.practice }));
  on('[data-edit]', (el) => go('edit', { bagId: el.dataset.edit }));
  on('[data-new]', () => go('edit'));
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
<label class="field" for="bag-name">Bag name<input id="bag-name" maxlength="60" placeholder="Winter words" value="${esc(from.name)}"></label>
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
    const begun = c.count > 0;
    inputs.forEach((el, i) => {
      const twin = c.repeats.get(i);
      const flag = twin !== undefined ? `Same as word ${twin + 1}` : begun && c.blanks.includes(i) ? 'Blank' : '';
      el.toggleAttribute('data-flag', Boolean(flag));
      el.setAttribute('aria-invalid', String(twin !== undefined));
      $(`#flag-${i}`).textContent = flag;
    });
    const say = [note];
    if (!c.ok) say.push(`${c.count} of 10 different words.`);
    if (!R.tidy(bag.name)) say.push('The bag needs a name.');
    if (c.ok && R.tidy(bag.name)) say.push('Ready to practice.');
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

function setup() {
  const bag = bagOf(view.bagId);
  const pool = view.pool ?? bag.words;
  const bagName = bag?.name ?? view.bagName;
  let mode = view.picked ? 'pick' : 'all';
  let picked = new Set(view.picked ?? []);
  let count = 4;
  let drawn = [];
  const amount = { rounds: R.ROUNDS, passes: R.PASSES, ...data.amount };
  const most = { rounds: R.MOST_ROUNDS, passes: R.MOST_PASSES };
  const label = pool.length === 10 ? 'All 10' : `All ${pool.length}`;

  page(`${back()}<h1 tabindex="-1">${esc(bagName)}</h1>
<fieldset class="modes"><legend>Today’s words</legend>${[['all', label], ['pick', 'Pick words'], ['draw', 'Pick a number']].map(([v, text]) => `<label><input type="radio" name="mode" value="${v}" ${v === mode ? 'checked' : ''}><span>${text}</span></label>`).join('')}</fieldset>
<div id="choose"></div>
<fieldset class="amounts"><legend>How much</legend>${[['rounds', 'Rounds'], ['passes', 'Reads of each word, per round']].map(([k, text]) => `<div role="group" aria-label="${text}"><span>${text}</span><button type="button" class="soft step" data-amount="${k}" data-by="-1" aria-label="Fewer">−</button><output id="${k}" aria-live="polite"></output><button type="button" class="soft step" data-amount="${k}" data-by="1" aria-label="More">+</button></div>`).join('')}</fieldset>
<section class="preview"><h2>Round 1 order</h2><ol id="order"></ol><p id="total" role="status"></p></section>
<label class="field limit" for="limit">Time limit in minutes<input id="limit" type="number" inputmode="numeric" min="1" max="180" step="1" placeholder="Off"></label>
<p class="quiet" id="limit-note">Leave it blank for no limit. Candy breaks don’t count.</p>
<div class="row"><button type="button" class="main large" data-begin>Start</button>${bag ? '<button type="button" class="soft" data-edit>Edit bag</button>' : ''}</div>`);

  const chosen = () => (mode === 'all' ? pool : mode === 'draw' ? drawn : pool.filter((w) => picked.has(w)));
  const limit = $('#limit');
  const limitOk = () => limit.validity.valid;

  function choose() {
    const el = $('#choose');
    if (mode === 'all') el.innerHTML = '';
    if (mode === 'pick') {
      el.innerHTML = `<p class="quiet">${view.picked ? 'These are the words missed last time. Tap to add or remove any.' : 'Tap the words to practice.'}</p><div class="chips">${pool.map((w) => `<button type="button" class="chip" aria-pressed="${picked.has(w)}">${esc(w)}</button>`).join('')}</div>`;
      on('.chip', (chip) => {
        const word = pool[[...chip.parentNode.children].indexOf(chip)];
        if (!picked.delete(word)) picked.add(word);
        chip.setAttribute('aria-pressed', picked.has(word));
        preview();
      });
    }
    if (mode === 'draw') {
      el.innerHTML = `<div class="row draw"><button type="button" class="soft step" data-step="-1" aria-label="One fewer">−</button><output id="count" aria-live="polite">${plural(count, 'word')}</output><button type="button" class="soft step" data-step="1" aria-label="One more">+</button><button type="button" class="soft" data-redraw>Draw again</button><button type="button" class="soft" data-tweak>Edit these words</button></div>`;
      const limits = () => { $('[data-step="-1"]').disabled = count === 1; $('[data-step="1"]').disabled = count === pool.length; };
      const redraw = () => { drawn = R.draw(pool, count); $('#count').textContent = plural(count, 'word'); limits(); preview(); };
      on('[data-step]', (b) => { count += Number(b.dataset.step); redraw(); });
      on('[data-redraw]', redraw);
      on('[data-tweak]', () => { picked = new Set(drawn); $('[value=pick]').checked = true; setMode('pick'); });
      limits();
    }
    preview();
  }
  function preview() {
    const words = chosen();
    const { rounds, passes } = amount;
    const each = words.length * passes;
    app.querySelectorAll('[data-amount]').forEach((b) => {
      const next = amount[b.dataset.amount] + Number(b.dataset.by);
      b.disabled = next < 1 || next > most[b.dataset.amount];
    });
    for (const k in amount) $(`#${k}`).textContent = amount[k];
    $('#order').innerHTML = words.map((w) => `<li>${esc(w)}</li>`).join('');
    $('#total').textContent = words.length ? `${plural(words.length, 'word')}, ${plural(each, 'read')} a round, ${plural(each * rounds, 'read')} in all, ${plural(rounds, 'candy', 'candies')}.` : 'Pick at least one word.';
    ready();
  }
  function ready() {
    $('#limit-note').classList.toggle('danger', !limitOk());
    $('#limit-note').textContent = limitOk() ? 'Leave it blank for no limit. Candy breaks don’t count.' : 'Use a whole number from 1 to 180, or leave it blank.';
    $('[data-begin]').disabled = !chosen().length || !limitOk();
  }
  function setMode(next) {
    mode = next;
    if (mode === 'draw') drawn = R.draw(pool, count);
    choose();
  }

  on('[name=mode]', (el) => setMode(el.value), 'change');
  on('[data-amount]', (b) => { amount[b.dataset.amount] += Number(b.dataset.by); preview(); });
  limit.addEventListener('input', ready);
  on('[data-edit]', () => go('edit', { bagId: bag.id }));
  on('[data-begin]', () => {
    data.current = R.startSession({ bagId: view.bagId, bagName, bagWords: pool, words: chosen(), limitMinutes: Number(limit.value) || null, ...amount });
    data.amount = amount;
    save('current', 'amount');
    lock();
    render();
  });
  wireHome();
  choose();
}

/* The session: cards, breaks and pauses */

let shown = null; // which session screen is up
let lockedUntil = 0;
let lastTick = 0;
let lastSave = 0;
const lock = () => { lockedUntil = performance.now() + LOCK_MS; };

// Marking the session with this tab makes every save a change that other open tabs hear about.
const TAB = Math.random().toString(36).slice(2);
const keep = () => { lastSave = performance.now(); data.current.tab = TAB; save('current'); };

// Every session button and key comes through here, so one tap can never count twice.
function act(fn) {
  if (performance.now() < lockedUntil || box.open) return;
  clock();
  if (!fn(data.current)) { renderSession(); return; }
  lock();
  keep();
  renderSession();
}
const actions = {
  good: () => act((s) => R.score(s, true)),
  missed: () => act((s) => R.score(s, false)),
  undo: () => act(R.undo),
  pause: () => act(R.pause),
  resume: () => act(R.resume),
  more: () => act(R.addTime),
  next: () => act((s) => R.startRound(s)),
  results: () => { if (performance.now() >= lockedUntil) close(); },
  finish: () => {
    if (performance.now() < lockedUntil) return;
    const s = data.current;
    ask({ title: 'Finish now?', text: `${s.scores.length} of ${R.planned(s)} reads are scored. You’ll see the results, and this session can’t be picked up again.`, yes: 'Finish', no: 'Keep going' }, close);
  },
};

function close() {
  const s = R.finish(data.current);
  data.sessions.push(s);
  data.current = null;
  save('sessions', 'current');
  go('results', { id: s.id }, true);
}

function clock() {
  const now = performance.now();
  const gap = now - lastTick;
  lastTick = now;
  const s = data.current;
  if (!s || s.phase !== 'play' || s.paused) return;
  if (gap > SLEEP_MS) { R.pause(s); keep(); renderSession(); return; }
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
  el.classList.toggle('late', s.activeMs >= LATE_MS);
}

function leaveTab() {
  const s = data.current;
  if (!s) return;
  clock();
  if (R.pause(s)) renderSession();
  keep();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) leaveTab(); });
addEventListener('pagehide', leaveTab);

function renderSession() {
  const s = data.current;
  const screen = s.phase === 'play' ? (s.paused ? (R.overLimit(s) ? 'limit' : 'pause') : 'card') : s.phase;
  if (screen !== shown) {
    shown = screen;
    lastTick = performance.now();
    ({ card: cardScreen, pause: pauseScreen, limit: pauseScreen, break: breakScreen, done: breakScreen })[screen](s);
    on('[data-do]', (el) => actions[el.dataset.do]());
    showTime(s);
  }
  if (screen === 'card') deal(s);
}

const bar = (s, round, button = '') => `<header class="bar"><div class="round"><p>Round ${round} of ${R.roundsOf(s)}</p><p class="time" role="timer" aria-label="Reading time"></p></div>${fillButton(true)}${button}</header>`;
const top = (s, round, button) => bar(s, round, button) + candyRow(s);

function cardScreen(s) {
  app.innerHTML = `<div class="session"><h1 class="sr">Practice</h1>${top(s, R.card(s).round + 1, '<button type="button" class="soft pill" data-do="pause">Pause</button>')}
<div class="card" id="card"><p id="word" aria-live="assertive"></p></div>
<div class="place"><p id="place"></p><div class="marks" aria-hidden="true">${'<i></i>'.repeat(s.words.length)}</div></div>
<div class="score"><button type="button" class="missed" data-do="missed">Missed</button><button type="button" class="good" data-do="good">Good</button></div>
<button type="button" class="text undo" data-do="undo">Undo last word</button></div>`;
  sizer.disconnect();
  sizer.observe($('#card'));
}

function deal(s) {
  const c = R.card(s);
  const word = $('#word');
  word.textContent = c.text;
  $('#place').textContent = `Pass ${c.pass + 1} of ${R.passesOf(s)} • Word ${c.place + 1} of ${s.words.length}`;
  [...$('.marks').children].forEach((el, i) => el.classList.toggle('on', i < c.place));
  $('[data-do=undo]').disabled = !s.scores.length;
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
  const size = Math.min((width / word.offsetWidth) * 100, height / 1.3, 200);
  word.style.fontSize = `${Math.max(size, 12)}px`;
}
const sizer = new ResizeObserver(fit);
document.fonts?.ready.then(fit);
document.fonts?.addEventListener?.('loadingdone', fit);

function pauseScreen(s) {
  const limit = R.overLimit(s);
  app.innerHTML = `<div class="session still">${top(s, R.card(s).round + 1)}
<div class="card note"><h1 tabindex="-1">${limit ? 'Time’s up' : 'Paused'}</h1><p>${limit ? 'That’s the time you set for today.' : 'The word is hidden until you’re ready.'}</p><p>Active time ${duration(s.activeMs)}</p></div>
<div class="stack">${limit ? '<button type="button" class="main large" data-do="more">Add 2 minutes</button>' : '<button type="button" class="main large" data-do="resume">Resume</button>'}<button type="button" class="soft large" data-do="finish">Finish now</button></div></div>`;
  $('.main').focus({ preventScroll: true });
}

function breakScreen(s) {
  const count = R.candies(s);
  const done = s.phase === 'done';
  const allDone = count === 1 ? 'All done!' : count === 2 ? 'Both rounds done!' : `All ${inWords(count)} rounds done!`;
  app.innerHTML = `<div class="session still">${bar(s, count)}
<div class="card note">${candyRow(s, true)}<h1 tabindex="-1">${done ? allDone : `Round ${count} done!`}</h1><p>${done ? `That’s ${inWords(count)} ${count === 1 ? 'candy' : 'candies'}.` : 'Time for a candy.'}</p></div>
<div class="stack">${done ? '<button type="button" class="main large" data-do="results">View results</button>' : `<button type="button" class="main large" data-do="next">Start round ${count + 1}</button><button type="button" class="soft large" data-do="finish">Finish now</button>`}<button type="button" class="text undo" data-do="undo">Undo last word</button></div></div>`;
  $('h1').focus({ preventScroll: true });
}

const KEYS = { g: 'good', m: 'missed', u: 'undo' };
document.addEventListener('keydown', (e) => {
  if (!data.current || box.open || e.target.closest?.('input, textarea, select')) return;
  if (e.repeat) { if (e.key === 'Enter' || e.key === ' ' || KEYS[e.key.toLowerCase()]) e.preventDefault(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const does = KEYS[e.key.toLowerCase()];
  const paused = shown === 'pause';
  if (does && $(`[data-do=${does}]`)) { e.preventDefault(); actions[does](); }
  // Space pauses even when Good still has focus from a click. While paused, it works a focused button as usual.
  if (e.key === ' ' && (shown === 'card' || (paused && !e.target.closest?.('button')))) { e.preventDefault(); swallow = true; actions[paused ? 'resume' : 'pause'](); }
});
// Firefox clicks a focused button when Space comes up, unless that is stopped too.
let swallow = false;
document.addEventListener('keyup', (e) => { if (e.key === ' ' && swallow) { e.preventDefault(); swallow = false; } });

/* Results */

function results() {
  const s = data.sessions.find((x) => x.id === view.id);
  const { rows, total, missed } = R.results(s);
  const partial = R.isPartial(s);
  const cell = (c) => (c.tries ? `${c.good}/${c.tries}` : '–');
  const row = (r, isTotal) => `<tr role="row" ${isTotal ? 'class="total"' : ''}><th role="rowheader" scope="row">${esc(r.word)}</th>${r.rounds.map((c, i) => `<td role="cell" data-l="R${i + 1}">${cell(c)}</td>`).join('')}<td role="cell" data-l="Good">${cell(r)}</td><td role="cell" data-l="Missed">${r.tries ? r.missed : '–'}</td><td role="cell" class="pct">${R.accuracy(r.good, r.tries)}</td></tr>`;
  page(`${back()}<h1 tabindex="-1">Results</h1>
<p class="quiet">${esc(s.bagName)}, ${when(s.startedAt)}</p>
${partial ? `<p class="partial"><b>Partial</b> ${s.scores.length} of ${R.planned(s)} planned reads scored</p>` : ''}
<dl class="sums"><div class="lead"><dt>Accuracy</dt><dd>${R.accuracy(total.good, total.tries)}</dd></div><div><dt>Good reads</dt><dd>${cell(total)}</dd></div><div><dt>Rounds finished</dt><dd>${R.candies(s)} of ${R.roundsOf(s)}</dd></div><div><dt>Candies</dt><dd>${R.candies(s)}</dd></div><div><dt>Active time</dt><dd>${duration(s.activeMs)}</dd></div></dl>
<div class="row">${missed.length ? '<button type="button" class="main" data-missed>Practice missed</button>' : ''}<button type="button" class="soft" data-history>Past results</button></div>
<h2>Word by word</h2>
<table role="table"><thead role="rowgroup"><tr role="row">${['Word', ...total.rounds.map((_, i) => `R${i + 1}`), 'Good', 'Missed', 'Accuracy'].map((h) => `<th role="columnheader" scope="col">${h}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows.map((r) => row(r)).join('')}${row(total, true)}</tbody></table>
<p class="quiet">Each round shows good reads out of tries. The most missed words come first.</p>`);
  wireHome();
  on('[data-history]', () => go('history'));
  on('[data-missed]', () => {
    const { pool, picked } = R.missedSelection(s, bagOf(s.bagId));
    go('setup', { bagId: s.bagId, bagName: s.bagName, pool, picked });
  });
}

/* Past results */

function historyScreen() {
  const groups = new Map();
  for (const s of [...data.sessions].sort((a, b) => b.startedAt - a.startedAt)) {
    if (!groups.has(s.bagId)) groups.set(s.bagId, []);
    groups.get(s.bagId).push(s);
  }
  page(`${back()}<h1 tabindex="-1">Past results</h1>
${groups.size ? '' : '<p>Nothing yet. Results show up here after a session.</p>'}
${[...groups].map(([bagId, list]) => {
    const bag = bagOf(bagId);
    const name = bag?.name ?? list[0].bagName;
    return `<section class="past"><h2>${esc(name)}${bag ? '' : ' <small>(deleted bag)</small>'}</h2><ul>${list.map((s) => {
      const { total } = R.results(s);
      const words = s.words.length === 10 ? 'All 10 words' : s.words.map(esc).join(', ');
      return `<li><button type="button" class="open" data-open="${s.id}"><b>${when(s.startedAt)}</b><span>${words}</span><span>${plural(R.candies(s), 'candy', 'candies')}, ${duration(s.activeMs)}${R.isPartial(s) ? ', partial' : ''}${s.bagName === name ? '' : `, as “${esc(s.bagName)}”`}</span><strong>${R.accuracy(total.good, total.tries)}</strong></button><button type="button" class="text danger" data-delete="${s.id}" aria-label="Delete results from ${when(s.startedAt)}">Delete</button></li>`;
    }).join('')}</ul></section>`;
  }).join('')}
<p class="warn">Results live only in this browser. Clearing its history or website data erases them, and Safari may clear them after a week or so of not opening this page.</p>`);
  wireHome();
  on('[data-open]', (el) => go('results', { id: el.dataset.open }));
  on('[data-delete]', (el) => ask({ title: 'Delete these results?', text: 'This session will be gone from your history for good.', yes: 'Delete results' }, () => {
    data.sessions = data.sessions.filter((s) => s.id !== el.dataset.delete);
    save('sessions');
    render();
  }));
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

load();
if (failed) save();
document.getElementById('store-note').hidden = !failed;
if (data.current) R.pause(data.current);
if (data.draft) view = data.draft.bagId ? { name: 'edit', bagId: data.draft.bagId } : { name: 'edit' };
try { history.replaceState(view, ''); } catch { /* as above */ }
render();
