// The rules of a Little Paper Words session. Nothing here touches the page or the browser's storage.

export const BAG_SIZE = 10;
// What a session starts from, and the most it can be set to.
export const ROUNDS = 2;
export const PASSES = 3;
// What every session had before the amount could be changed, and saved ones that don't say still do.
const OLD_ROUNDS = 4;
const OLD_PASSES = 3;
export const MOST_ROUNDS = 8;
export const MOST_PASSES = 10;
// The bagId of a session that mixes bags. No bag has it, since theirs are all longer.
export const MIX = 'mix';
export const EXTRA_MS = 2 * 60 * 1000;
// Teachers give a child five seconds to read a word. A good read that took longer still counts as
// good, but the results mark it as slow.
export const SLOW_MS = 5000;
// How a slow good read is marked, between good (1) and missed (0).
export const SLOW = 0.5;
// When the words change order: never, at each new round, or at every pass through them.
export const SHUFFLES = ['rounds', 'passes', 'keep'];

const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* Words and bags */

export const tidy = (text) => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

// Two spellings count as the same word if they differ only in case or in the style of apostrophe.
export const keyOf = (word) => tidy(word).replace(/[‘’]/g, "'").toLowerCase();

export const splitList = (text) => String(text).split(/[,\r\n]+/).map(tidy).filter(Boolean);

// blanks holds the empty positions; repeats maps a position to the earlier one it matches.
export function checkWords(words) {
  const blanks = [];
  const repeats = new Map();
  const seen = new Map();
  for (let i = 0; i < BAG_SIZE; i++) {
    const key = keyOf(words[i]);
    if (!key) blanks.push(i);
    else if (seen.has(key)) repeats.set(i, seen.get(key));
    else seen.set(key, i);
  }
  return { blanks, repeats, count: seen.size, ok: seen.size === BAG_SIZE && words.length === BAG_SIZE };
}

export const bagReady = (bag) => Boolean(tidy(bag.name)) && checkWords(bag.words).ok;

export const makeBag = (name, words, bagId) => ({
  id: bagId || id(),
  name: tidy(name),
  words: Array.from({ length: BAG_SIZE }, (_, i) => tidy(words[i])),
});

// The words of several bags in one list. A word that's in two bags comes up once, where it's first.
export function mixWords(bags) {
  const seen = new Set();
  return bags.flatMap((b) => b.words).filter((w) => !seen.has(keyOf(w)) && seen.add(keyOf(w)));
}

// One step up or down from a count of words: by ones to ten, then by fives.
export function stepCount(n, by, most) {
  const next = by > 0 ? (n < 10 ? n + 1 : (Math.floor(n / 5) + 1) * 5) : (n <= 10 ? n - 1 : (Math.ceil(n / 5) - 1) * 5);
  return Math.max(0, Math.min(next, most));
}

/* Dealing */

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A shuffle that never comes out the same as the order before it.
export function reshuffle(order, random = Math.random) {
  if (order.length < 2) return [...order];
  const out = shuffle(order, random);
  if (out.every((v, i) => v === order[i])) out.push(out.shift());
  return out;
}

// A round of passes, each in a new order. after is the pass read just before, if there was one.
// With three words or more, the last word of a pass is never the first word of the next.
export function shufflePasses(count, passes, after, random = Math.random) {
  const out = [];
  let last = after;
  for (let p = 0; p < passes; p++) {
    let next = last ? reshuffle(last, random) : Array.from({ length: count }, (_, i) => i);
    if (last && count > 2) while (next[0] === last.at(-1)) next = reshuffle(last, random);
    out.push(...next);
    last = next;
  }
  return out;
}

export const draw = (words, count, random) => shuffle(words, random).slice(0, count);

/* Sessions
   rounds  how many rounds, one candy each
   passes  how many times each word is read in a round
   bagId   the bag, or MIX for several bags mixed together
   bagWords every word of that bag, or of all the bags in the mix
   words   the selected words, in the order of round 1. Any that aren't in bagWords were
           added from other bags
   shuffle one of SHUFFLES
   orders  one list per round so far, of positions in words. It holds one pass, which the
           round repeats, or every pass in turn when each has its own order
   scores  one [round, pass, word, good, slow] per card, all counted from 0. good is 1 or 0, and
           slow is 1 if the card was up for more than SLOW_MS. Reads saved before words were
           timed don't have slow
   cardMs  how long the card on the table has been up, not counting pauses
   phase   'play', 'break' or 'done'
   startOver  whether a miss sends the pass back to its first word
   redone  the passes that were started over, oldest first, each a list like scores that ends
           in the miss. Their reads count in the results, but not toward finishing
*/

export function startSession({ bagId, bagName, bagWords, words, limitMinutes, rounds = ROUNDS, passes = PASSES, shuffle: mix = 'rounds', startOver = false }, now = Date.now(), random = Math.random) {
  const first = mix === 'passes' ? shufflePasses(words.length, passes, null, random) : words.map((_, i) => i);
  return {
    id: id(), bagId, bagName, bagWords: [...bagWords], words: [...words], rounds, passes, shuffle: mix, startOver,
    startedAt: now, finishedAt: null,
    orders: [first], scores: [], redone: [],
    phase: 'play', paused: false,
    activeMs: 0, cardMs: 0, limitMs: limitMinutes ? limitMinutes * 60000 : null,
  };
}

// Sessions saved before rounds and passes could be changed don't say how many they had.
export const roundsOf = (s) => s.rounds ?? OLD_ROUNDS;
export const passesOf = (s) => s.passes ?? OLD_PASSES;
export const roundSize = (s) => s.words.length * passesOf(s);
export const planned = (s) => roundSize(s) * roundsOf(s);
export const candies = (s) => Math.floor(s.scores.length / roundSize(s));
// How much of this round's candy is colored in: the share of its passes that are done, 0 to 1.
export const candyShare = (s) => Math.floor((s.scores.length % roundSize(s)) / s.words.length) / passesOf(s);
// Sessions saved before a pass could be started over don't have redone.
export const redoneOf = (s) => s.redone ?? [];
// True on the first word of a pass that was just sent back to it.
export function startedOver(s) {
  const n = s.scores.length;
  const last = redoneOf(s).at(-1);
  return Boolean(last) && n % s.words.length === 0 && (last[0][0] * passesOf(s) + last[0][1]) * s.words.length === n;
}
export const canUndo = (s) => s.scores.length > 0 || redoneOf(s).length > 0;
// Every read in the order it happened. The sort is stable, so a pass's earlier tries come first.
export const reads = (s) => [...redoneOf(s).flat(), ...s.scores].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
// True right after the last word of a pass, unless that ended the round too.
export const passDone = (s) => s.phase === 'play' && !startedOver(s) && s.scores.length % s.words.length === 0 && candyShare(s) > 0;
export const isPartial = (s) => s.scores.length < planned(s);
export const overLimit = (s) => s.limitMs !== null && s.activeMs >= s.limitMs;

// The card on the table while phase is 'play'.
export function card(s) {
  const n = s.scores.length;
  const round = Math.floor(n / roundSize(s));
  const inRound = n % roundSize(s);
  const pass = Math.floor(inRound / s.words.length);
  const place = inRound % s.words.length;
  const word = s.orders[round][inRound % s.orders[round].length];
  return { round, pass, place, word, text: s.words[word] };
}

export function score(s, good) {
  if (s.phase !== 'play' || s.paused) return false;
  const c = card(s);
  s.scores.push([c.round, c.pass, c.word, good ? 1 : 0, s.cardMs > SLOW_MS ? 1 : 0]);
  s.cardMs = 0;
  if (s.startOver && !good) { s.redone.push(s.scores.splice(-(c.place + 1))); return true; }
  if (s.scores.length === planned(s)) s.phase = 'done';
  else if (s.scores.length % roundSize(s) === 0) s.phase = 'break';
  return true;
}

export function undo(s) {
  if (s.paused || !canUndo(s)) return false;
  // Taking back a miss that started the pass over puts back the words read before it.
  if (startedOver(s)) s.scores.push(...s.redone.pop());
  const [, , , , slow] = s.scores.pop();
  // A word that was slow stays slow when a wrong tap is corrected.
  s.cardMs = slow ? SLOW_MS + 1 : 0;
  s.phase = 'play';
  return true;
}

export function startRound(s, random) {
  if (s.phase !== 'break') return false;
  const round = candies(s);
  // After an undo across a break, the round keeps the order it was already dealt.
  if (!s.orders[round]) {
    const before = s.orders[round - 1];
    if (s.shuffle === 'keep') s.orders[round] = [...before];
    else if (s.shuffle === 'passes') s.orders[round] = shufflePasses(s.words.length, passesOf(s), before.slice(-s.words.length), random);
    else s.orders[round] = reshuffle(before, random);
  }
  s.phase = 'play';
  s.paused = overLimit(s);
  return true;
}

export function pause(s) {
  if (s.phase !== 'play' || s.paused) return false;
  s.paused = true;
  return true;
}

export function resume(s) {
  if (!s.paused || overLimit(s)) return false;
  s.paused = false;
  return true;
}

export function addTime(s) {
  if (!s.paused || !overLimit(s)) return false;
  s.limitMs = s.activeMs + EXTRA_MS;
  s.paused = false;
  return true;
}

// Counts reading time only. Returns true when this tick reached the limit.
export function tick(s, ms) {
  if (s.phase !== 'play' || s.paused) return false;
  s.activeMs += ms;
  s.cardMs = (s.cardMs ?? 0) + ms; // a session begun before words were timed has none yet
  if (!overLimit(s)) return false;
  s.activeMs = s.limitMs;
  s.paused = true;
  return true;
}

export function finish(s, now = Date.now()) {
  s.finishedAt = now;
  s.paused = false;
  return s;
}

/* Results */

export const accuracy = (good, tries) => (tries ? `${Math.round((good / tries) * 100)}%` : '–');

const blankRow = (word, count) => ({ word, good: 0, tries: 0, missed: 0, slow: 0, first: null, last: null, rounds: Array.from({ length: count }, () => ({ good: 0, tries: 0, marks: [] })) });

// Rows come in the order the words were picked. In a row, first is the very first read of the
// word (1 good, SLOW good but slow, 0 missed, null not reached), slow how many good reads were
// slow, last the latest round it was read in, and marks[pass] in a round is the score of that read,
// the same way as first. If the pass was started over, all its reads are counted, and the mark is
// the worst of them. toWorkOn is the missed words and then the slow ones.
export function results(s) {
  const rows = s.words.map((word) => blankRow(word, roundsOf(s)));
  const total = blankRow('All words', roundsOf(s));
  for (const [round, pass, word, good, slow] of reads(s)) {
    const score = good && slow ? SLOW : good;
    for (const row of [rows[word], total]) {
      for (const cell of [row, row.rounds[round]]) { cell.good += good; cell.tries += 1; }
      row.missed += 1 - good;
      if (score === SLOW) row.slow += 1;
      row.last = row.rounds[round];
    }
    const { marks } = rows[word].rounds[round];
    marks[pass] = Math.min(marks[pass] ?? 1, score);
    rows[word].first ??= score;
  }
  const tried = rows.filter((r) => r.first !== null);
  const wordsWith = (test) => byTrouble(rows).filter(test).map((r) => r.word);
  return { rows, total, firsts: { good: tried.filter((r) => r.first).length, tries: tried.length }, missed: wordsWith((r) => r.missed), toWorkOn: wordsWith((r) => r.missed || r.slow) };
}

// Most missed first, then most often slow. The sort is stable, so ties keep their order.
export const byTrouble = (rows) => [...rows].sort((a, b) => b.missed - a.missed || b.slow - a.slow || a.good - b.good);

const keysOf = (words) => new Set(words.map(keyOf));

// The words read in a session that were added from other bags.
export function addedWords(s) {
  const own = keysOf(s.bagWords);
  return s.words.filter((w) => !own.has(keyOf(w)));
}

// The bag to practice from, always the ten words of one real bag, with the ones to work on
// picked. Any that are only in other bags come as extra words. Words since edited out of
// every bag are left out and counted in gone.
function pick(words, bag, spare, bags = []) {
  const pool = [...(bag && bagReady(bag) ? bag.words : spare)];
  const wanted = keysOf(words);
  const picked = pool.filter((w) => wanted.has(keyOf(w)));
  const here = keysOf(pool);
  const extra = mixWords(bags.filter(bagReady)).filter((w) => wanted.has(keyOf(w)) && !here.has(keyOf(w)));
  return { pool, picked, extra, gone: wanted.size - picked.length - extra.length };
}

// For a mix there's no one bag to go back to, so it's the bags that have the words to work on.
export function missedSelection(s, bag, bags = []) {
  const { toWorkOn } = results(s);
  if (s.bagId !== MIX) return pick(toWorkOn, bag, s.bagWords, bags);
  const wanted = keysOf(toWorkOn);
  const from = bags.filter((b) => bagReady(b) && b.words.some((w) => wanted.has(keyOf(w))));
  const picked = mixWords(from).filter((w) => wanted.has(keyOf(w)));
  return { bags: from.map((b) => b.id), picked, extra: [], gone: wanted.size - picked.length };
}

/* Across days */

const dayOf = (ms) => new Date(ms).toDateString();

// Every session that read words of this bag: its own, and any that mixed some of them in.
export function sessionsWith(bag, sessions) {
  const own = bagReady(bag) ? keysOf(bag.words) : new Set();
  return sessions.filter((s) => s.bagId === bag.id || (s.bagId === MIX ? s.words : addedWords(s)).some((w) => own.has(keyOf(w))));
}

// Which words count as a bag's: the ones in it now, or if it's gone, all it had in these sessions.
export const bagKeys = (sessions, bag) => keysOf(bag && bagReady(bag) ? bag.words : sessions.flatMap((s) => s.bagWords));

// One bag's sessions as a word by day table, oldest day first. A cell's first is the first
// read of that word that day, whichever session it was in.
export function byDay(sessions) {
  const days = new Map();
  const names = new Map();
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    if (!canUndo(s)) continue;
    const key = dayOf(s.startedAt);
    if (!days.has(key)) days.set(key, { at: s.startedAt, words: new Map() });
    const { words } = days.get(key);
    for (const r of results(s).rows) {
      if (!r.tries) continue;
      const k = keyOf(r.word);
      names.set(k, r.word);
      const cell = words.get(k) ?? { good: 0, tries: 0, first: r.first };
      cell.good += r.good;
      cell.tries += r.tries;
      words.set(k, cell);
    }
  }
  return { days: [...days.values()], words: [...names].map(([key, word]) => ({ key, word })) };
}

// A word is tricky if its first read was missed or slow on the latest day it came up, or if it was
// good less than nine times in ten over its last three days. Hardest first, five at most.
export const TRICKY_DAYS = 3;
export const MOST_TRICKY = 5;
export function trickyWords(sessions, bag) {
  const { days, words } = byDay(sessions);
  const current = bagKeys(sessions, bag);
  return words.filter(({ key }) => current.has(key)).map(({ key, word }) => {
    const cells = days.map((d) => d.words.get(key)).filter(Boolean).slice(-TRICKY_DAYS);
    const sum = (what) => cells.reduce((n, c) => n + c[what], 0);
    return { word, rate: sum('good') / sum('tries'), first: cells.at(-1).first };
  }).filter((w) => w.first < 1 || w.rate < 0.9)
    .sort((a, b) => a.rate - b.rate || a.first - b.first)
    .slice(0, MOST_TRICKY).map((w) => w.word);
}

export function trickySelection(sessions, bag) {
  const newest = sessions.reduce((a, b) => (b.startedAt > a.startedAt ? b : a));
  return pick(trickyWords(sessions, bag), bag, newest.bagWords);
}

/* Backups
   The app was called Snap Words at first. Backups, and the names things are saved under, keep
   snap-words, so nothing anyone has saved is lost.
   A backup is read as untrusted: only known fields are copied, each one checked. */

export const pack = ({ bags, sessions, amount }, now = Date.now()) => JSON.stringify({ app: 'snap-words', version: 1, savedAt: now, bags, sessions, amount });

// Far more than anyone has, but a limit all the same.
const MOST_WORDS = 1000;
const isId = (v) => typeof v === 'string' && /^[a-z0-9]{1,40}$/.test(v);
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isTime = (v) => whole(v, 0, 8.64e15);
const texts = (v, min, max) => Array.isArray(v) && v.length >= min && v.length <= max && v.every((w) => typeof w === 'string' && w.length <= 60);

function readBag(b) {
  if (!b || !isId(b.id) || typeof b.name !== 'string' || !tidy(b.name) || !texts(b.words, 0, BAG_SIZE)) return null;
  return makeBag(b.name.slice(0, 60), b.words, b.id);
}

function readSession(s) {
  if (!s || !isId(s.id) || !isId(s.bagId) || typeof s.bagName !== 'string') return null;
  // A mix of bags can have any number of words.
  if (!texts(s.bagWords, 1, MOST_WORDS) || !texts(s.words, 1, MOST_WORDS)) return null;
  const rounds = roundsOf(s);
  const passes = passesOf(s);
  if (!whole(rounds, 1, MOST_ROUNDS) || !whole(passes, 1, MOST_PASSES)) return null;
  if (!isTime(s.startedAt) || !Number.isFinite(s.activeMs) || s.activeMs < 0) return null;
  const n = s.words.length;
  if (!Array.isArray(s.scores) || s.scores.length > n * rounds * passes) return null;
  const isRead = (e) => Array.isArray(e) && whole(e[0], 0, rounds - 1) && whole(e[1], 0, passes - 1) && whole(e[2], 0, n - 1) && whole(e[3], 0, 1) && (e[4] === undefined || whole(e[4], 0, 1));
  const redone = redoneOf(s);
  if (!Array.isArray(redone) || !redone.every((list) => Array.isArray(list) && list.length >= 1 && list.length <= n && list.every(isRead))) return null;
  const seen = new Set();
  for (const e of s.scores) {
    if (!isRead(e)) return null;
    seen.add(`${e[0]} ${e[1]} ${e[2]}`);
  }
  if (seen.size !== s.scores.length) return null;
  return {
    id: s.id, bagId: s.bagId, bagName: s.bagName.slice(0, 60), bagWords: [...s.bagWords], words: [...s.words],
    rounds, passes, shuffle: SHUFFLES.includes(s.shuffle) ? s.shuffle : 'rounds', startOver: s.startOver === true,
    startedAt: s.startedAt, finishedAt: isTime(s.finishedAt) ? s.finishedAt : s.startedAt,
    scores: s.scores.map((e) => e.slice(0, 5)), redone: redone.map((list) => list.map((e) => e.slice(0, 5))), phase: 'done', paused: false, activeMs: s.activeMs, limitMs: null,
  };
}

// Returns null if the text isn't a Little Paper Words backup. skipped counts entries that didn't check out.
export function unpack(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (raw?.app !== 'snap-words' || raw.version !== 1 || !Array.isArray(raw.bags) || !Array.isArray(raw.sessions)) return null;
  const bags = raw.bags.map(readBag).filter(Boolean);
  const sessions = raw.sessions.map(readSession).filter(Boolean);
  return { bags, sessions, skipped: raw.bags.length + raw.sessions.length - bags.length - sessions.length };
}

// Adds what isn't here yet and leaves everything that is.
export function merge(mine, theirs) {
  const fresh = (list, more) => {
    const ids = new Set(list.map((x) => x.id));
    return more.filter((x) => !ids.has(x.id) && ids.add(x.id));
  };
  const bags = fresh(mine.bags, theirs.bags);
  const sessions = fresh(mine.sessions, theirs.sessions);
  return {
    bags: [...mine.bags, ...bags],
    sessions: [...mine.sessions, ...sessions].sort((a, b) => a.startedAt - b.startedAt),
    added: { bags: bags.length, sessions: sessions.length },
  };
}
