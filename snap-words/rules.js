// The rules of a Snap Words session. Nothing here touches the page or the browser's storage.

export const BAG_SIZE = 10;
// What a session starts from, and the most it can be set to.
export const ROUNDS = 4;
export const PASSES = 3;
export const MOST_ROUNDS = 8;
export const MOST_PASSES = 10;
export const EXTRA_MS = 2 * 60 * 1000;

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

export const draw = (words, count, random) => shuffle(words, random).slice(0, count);

/* Sessions
   rounds  how many rounds, one candy each
   passes  how many times each word is read in a round
   words   the selected words, in the order of round 1
   orders  one list per round so far, of positions in words
   scores  one [round, pass, word, good] per card, all counted from 0, good being 1 or 0
   phase   'play', 'break' or 'done'
*/

export function startSession({ bagId, bagName, bagWords, words, limitMinutes, rounds = ROUNDS, passes = PASSES }, now = Date.now()) {
  return {
    id: id(), bagId, bagName, bagWords: [...bagWords], words: [...words], rounds, passes,
    startedAt: now, finishedAt: null,
    orders: [words.map((_, i) => i)], scores: [],
    phase: 'play', paused: false,
    activeMs: 0, limitMs: limitMinutes ? limitMinutes * 60000 : null,
  };
}

// Sessions saved before rounds and passes could be changed don't say how many they had.
export const roundsOf = (s) => s.rounds ?? ROUNDS;
export const passesOf = (s) => s.passes ?? PASSES;
export const roundSize = (s) => s.words.length * passesOf(s);
export const planned = (s) => roundSize(s) * roundsOf(s);
export const candies = (s) => Math.floor(s.scores.length / roundSize(s));
export const isPartial = (s) => s.scores.length < planned(s);
export const overLimit = (s) => s.limitMs !== null && s.activeMs >= s.limitMs;

// The card on the table while phase is 'play'.
export function card(s) {
  const n = s.scores.length;
  const round = Math.floor(n / roundSize(s));
  const inRound = n % roundSize(s);
  const pass = Math.floor(inRound / s.words.length);
  const place = inRound % s.words.length;
  const word = s.orders[round][place];
  return { round, pass, place, word, text: s.words[word] };
}

export function score(s, good) {
  if (s.phase !== 'play' || s.paused) return false;
  const c = card(s);
  s.scores.push([c.round, c.pass, c.word, good ? 1 : 0]);
  if (s.scores.length === planned(s)) s.phase = 'done';
  else if (s.scores.length % roundSize(s) === 0) s.phase = 'break';
  return true;
}

export function undo(s) {
  if (s.paused || !s.scores.length) return false;
  s.scores.pop();
  s.phase = 'play';
  return true;
}

export function startRound(s, random) {
  if (s.phase !== 'break') return false;
  const round = candies(s);
  // After an undo across a break, the round keeps the order it was already dealt.
  if (!s.orders[round]) s.orders[round] = reshuffle(s.orders[round - 1], random);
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

const blankRow = (word, count) => ({ word, good: 0, tries: 0, missed: 0, rounds: Array.from({ length: count }, () => ({ good: 0, tries: 0 })) });

export function results(s) {
  const rows = s.words.map((word) => blankRow(word, roundsOf(s)));
  const total = blankRow('Total', roundsOf(s));
  for (const [round, , word, good] of s.scores) {
    for (const row of [rows[word], total]) {
      for (const cell of [row, row.rounds[round]]) { cell.good += good; cell.tries += 1; }
      row.missed += 1 - good;
    }
  }
  // Most missed first. The sort is stable, so ties stay in the order of round 1.
  rows.sort((a, b) => b.missed - a.missed || a.good - b.good);
  return { rows, total, missed: rows.filter((r) => r.missed).map((r) => r.word) };
}

// What to offer for the next session: the bag as it is now, plus any missed word since edited out of it.
export function missedSelection(s, bag) {
  const pool = [...(bag && bagReady(bag) ? bag.words : s.bagWords)];
  const picked = results(s).missed.map((word) => {
    const match = pool.find((w) => keyOf(w) === keyOf(word));
    if (match === undefined) pool.push(word);
    return match ?? word;
  });
  return { pool, picked };
}
