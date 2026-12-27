import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../little-paper-words/rules.js';

const TEN = ['snow', 'mitten', 'sled', 'ice', 'cold', 'hat', 'scarf', 'boots', 'cocoa', 'frost'];
const start = (words, more) => R.startSession({ bagId: 'b', bagName: 'Winter words', bagWords: TEN, words, ...more });
const read = (s, n, good = true) => { while (n--) { if (s.phase === 'break') R.startRound(s); assert.ok(R.score(s, good)); } };

test('a full bag awards candies on reads 30, 60, 90 and 120, even when every word is missed', () => {
  const s = start(TEN);
  const at = [];
  for (let i = 1, had = 0; i <= 120; i++) { read(s, 1, false); if (R.candies(s) > had) { had++; at.push(i); } }
  assert.deepEqual(at, [30, 60, 90, 120]);
  assert.equal(s.phase, 'done');
  assert.equal(R.score(s, true), false);
});

test('one word is 12 reads, and undo after read 3 reopens it and takes back the candy', () => {
  const s = start(['ice']);
  assert.equal(R.planned(s), 12);
  read(s, 3);
  assert.equal(s.phase, 'break'); assert.equal(R.candies(s), 1);
  R.undo(s);
  assert.equal(s.phase, 'play'); assert.equal(R.candies(s), 0);
  assert.deepEqual([R.card(s).pass, R.card(s).text], [2, 'ice']);
  read(s, 10);
  assert.equal(s.phase, 'done'); assert.equal(R.candies(s), 4);
  R.undo(s);
  assert.equal(R.candies(s), 3);
});

test('stopping after 5 good and 2 missed gives 71%, seven tries and no other misses', () => {
  const s = start(TEN.slice(0, 4));
  read(s, 5); read(s, 2, false); R.pause(s); R.finish(s);
  const { total } = R.results(s);
  assert.deepEqual([total.good, total.tries, total.missed, R.accuracy(total.good, total.tries)], [5, 7, 2, '71%']);
  assert.ok(R.isPartial(s));
  assert.equal(R.accuracy(0, 0), '–');
});

test('a round repeats one order three times, and the next round has another', () => {
  for (const n of [2, 3, 10]) for (let k = 0; k < 200; k++) {
    const s = start(TEN.slice(0, n));
    const rounds = [];
    while (s.phase !== 'done') { if (s.phase === 'break') R.startRound(s); const c = R.card(s); (rounds[c.round] ??= []).push(c.text); R.score(s, k % 2); }
    assert.deepEqual(rounds[0].slice(0, n), TEN.slice(0, n));
    rounds.forEach((r, i) => {
      const order = r.slice(0, n).join();
      assert.equal(r.slice(n, 2 * n).join(), order); assert.equal(r.slice(2 * n).join(), order);
      assert.equal(new Set(r).size, n);
      if (i) assert.notEqual(order, rounds[i - 1].slice(0, n).join());
    });
  }
});

test('undo across a break keeps the order already dealt', () => {
  const s = start(TEN); read(s, 30); R.startRound(s);
  const dealt = s.orders[1].join();
  R.undo(s); assert.equal(R.candies(s), 0); R.score(s, true); R.startRound(s);
  assert.equal(s.orders[1].join(), dealt);
});

test('the clock stops on breaks and pauses, and at the limit it holds the same word', () => {
  const s = start(TEN.slice(0, 1), { limitMinutes: 1 });
  R.tick(s, 1000); R.pause(s); R.tick(s, 9000); assert.equal(s.activeMs, 1000);
  assert.equal(R.score(s, true), false); assert.equal(R.undo(s), false);
  R.resume(s); read(s, 3); R.tick(s, 9000); assert.equal(s.activeMs, 1000);
  R.startRound(s);
  const before = R.card(s);
  assert.equal(R.tick(s, 60000), true);
  assert.ok(s.paused); assert.equal(R.resume(s), false); assert.deepEqual(R.card(s), before);
  R.addTime(s); assert.equal(s.paused, false); assert.equal(s.limitMs, 180000);
});

test('blanks and repeats are flagged whatever their case', () => {
  assert.deepEqual(R.splitList(' snow, Ice\r\n\nhat ,,'), ['snow', 'Ice', 'hat']);
  const c = R.checkWords(['Snow', 'snow ', '', ...TEN.slice(3)]);
  assert.deepEqual([c.blanks, [...c.repeats], c.ok], [[2], [[1, 0]], false]);
  assert.ok(R.checkWords(TEN).ok);
  assert.equal(R.bagReady({ name: ' ', words: TEN }), false);
});

test('results put the most missed first, and practice missed leaves out words edited out of the bag', () => {
  const s = start(['snow', 'ice', 'hat']);
  for (let i = 0; i < 9; i++) { const { text } = R.card(s); R.score(s, text === 'snow' || (text === 'ice' && i > 3)); }
  assert.deepEqual(R.results(s).missed, ['hat', 'ice']);
  const edited = R.missedSelection(s, { name: 'x', words: TEN.map((w) => (w === 'hat' ? 'cap' : w === 'ice' ? 'Ice' : w)) });
  assert.deepEqual([edited.picked, edited.gone], [['Ice'], 1]);
  assert.equal(R.missedSelection(s, null).pool.length, 10);
});

test('rounds and reads can change per session, and older results keep the ones they had', () => {
  const s = start(TEN.slice(0, 2), { rounds: 2, passes: 5 });
  assert.deepEqual([R.roundSize(s), R.planned(s)], [10, 20]);
  read(s, 20);
  assert.deepEqual([s.phase, R.candies(s), R.isPartial(s), R.results(s).rows[0].rounds], ['done', 2, false, Array(2).fill({ good: 5, tries: 5, marks: [1, 1, 1, 1, 1] })]);
  const old = start(['ice']); read(old, 12); delete old.rounds; delete old.passes;
  assert.deepEqual([R.planned(old), R.isPartial(old), R.candies(old), R.results(old).total.rounds.length], [12, false, 4, 4]);
});

/* Mixing bags */

const bagOfTen = (n) => ({ id: `bag${n}`, name: `Bag ${n}`, words: Array.from({ length: 10 }, (_, i) => `w${n}x${i}`) });
const BAGS = Array.from({ length: 10 }, (_, n) => bagOfTen(n));
const mixOf = (bags, words, more) => { const all = R.mixWords(bags); return R.startSession({ bagId: R.MIX, bagName: 'Mixed bags', bagWords: all, words: words ?? all, rounds: 1, passes: 1, ...more }); };

test('ten bags mix into 100 words, each read once for one candy, and the result survives a backup', () => {
  const s = mixOf(BAGS);
  assert.equal(R.planned(s), 100);
  const seen = new Set();
  while (s.phase === 'play') { seen.add(R.card(s).text); R.score(s, R.card(s).text !== 'w3x4'); }
  assert.deepEqual([seen.size, R.candies(s), R.results(s).missed], [100, 1, ['w3x4']]);
  R.finish(s);
  const got = R.unpack(R.pack({ bags: BAGS, sessions: [s] }));
  assert.deepEqual([got.skipped, got.bags.length, got.sessions[0].words.length, got.sessions[0].scores.length], [0, 10, 100, 100]);
  assert.deepEqual(R.missedSelection(s, undefined, BAGS), { bags: ['bag3'], picked: ['w3x4'], extra: [], gone: 0 });
  assert.equal(R.missedSelection(s, undefined, BAGS.slice(0, 2)).gone, 1);
});

test('a word in two bags comes up once in a mix, whatever its case', () => {
  const twin = { ...BAGS[1], words: ['W0X0', ...BAGS[1].words.slice(1)] };
  const words = R.mixWords([BAGS[0], twin]);
  assert.equal(words.length, 19);
  assert.ok(words.includes('w0x0') && !words.includes('W0X0'));
});

test('mixed reads count for the bag each word is in, and never show up as another bag\'s words', () => {
  const [a, b, c] = BAGS;
  const mix = mixOf([a, b]); read(mix, 20, false); R.finish(mix);
  const own = R.startSession({ bagId: a.id, bagName: a.name, bagWords: a.words, words: [...a.words, b.words[0]], rounds: 1, passes: 1 });
  read(own, 11, false); R.finish(own);
  assert.deepEqual(R.addedWords(own), [b.words[0]]);
  const all = [mix, own];
  assert.deepEqual([a, b, c].map((x) => R.sessionsWith(x, all).length), [2, 2, 0]);
  assert.ok(R.trickyWords(R.sessionsWith(b, all), b).every((w) => b.words.includes(w)));
  // Gone, the bag still has its own words and not the added one.
  assert.deepEqual([...R.bagKeys([own], undefined)], a.words);
  assert.equal(R.trickySelection([own], undefined).gone, 0);
});

test('missed words added from other bags come back as extra words', () => {
  const [a, b] = BAGS;
  const s = R.startSession({ bagId: a.id, bagName: a.name, bagWords: a.words, words: [a.words[2], b.words[5]], rounds: 1, passes: 1 });
  read(s, 2, false);
  const got = R.missedSelection(s, a, BAGS);
  assert.deepEqual([got.picked, got.extra, got.gone], [[a.words[2]], [b.words[5]], 0]);
});

test('counts of words step by ones to ten, then by fives, and stop at the ends', () => {
  assert.deepEqual([[4, 1, 10], [10, 1, 100], [23, 1, 100], [95, 1, 97], [97, -1, 97], [15, -1, 97], [10, -1, 97], [0, -1, 9]].map((x) => R.stepCount(...x)), [5, 15, 25, 97, 95, 10, 9, 0]);
});
