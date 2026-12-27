import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../little-paper-words/rules.js';

const TEN = ['snow', 'mitten', 'sled', 'ice', 'cold', 'hat', 'scarf', 'boots', 'cocoa', 'frost'];
const start = (words, more) => R.startSession({ bagId: 'b', bagName: 'Winter words', bagWords: TEN, words, rounds: 4, passes: 3, ...more });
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

test('a miss only starts the pass over when that is turned on', () => {
  const s = start(TEN);
  read(s, 3); R.score(s, false);
  assert.deepEqual([s.startOver, s.scores.length, R.card(s).place, R.startedOver(s)], [false, 4, 4, false]);
});

test('starting over goes back to the first word of the same pass, and earlier passes stay done', () => {
  const s = start(TEN.slice(0, 3), { startOver: true });
  read(s, 3); assert.ok(R.passDone(s));
  read(s, 2); R.score(s, false);
  assert.deepEqual([R.card(s).round, R.card(s).pass, R.card(s).place, R.card(s).text], [0, 1, 0, 'snow']);
  assert.ok(R.startedOver(s)); assert.equal(R.passDone(s), false);
  R.score(s, false); assert.equal(R.passDone(s), false);
  read(s, 6); assert.equal(s.phase, 'break'); assert.equal(R.candies(s), 1);
  R.startRound(s); R.score(s, false);
  assert.deepEqual([s.phase, R.card(s).round, R.card(s).place, R.candies(s)], ['play', 1, 0, 1]);
  read(s, 27); assert.equal(s.phase, 'done'); assert.equal(R.isPartial(s), false);
});

test('undo steps back through every start over, for each shuffle', () => {
  for (const shuffle of R.SHUFFLES) for (const n of [1, 2, 10]) for (let k = 0; k < 20; k++) {
    const s = start(TEN.slice(0, n), { startOver: true, rounds: 2, passes: 2, shuffle });
    const spot = () => JSON.stringify([s.phase, s.scores, s.redone]);
    const before = [];
    for (let i = 0; i < 80 && s.phase !== 'done'; i++) {
      if (s.phase === 'break') R.startRound(s);
      before.push(spot());
      R.score(s, Math.random() < 0.8);
    }
    while (before.length) { assert.ok(R.undo(s)); assert.equal(spot(), before.pop()); }
    assert.equal(R.canUndo(s), false); assert.equal(R.undo(s), false);
  }
});

test('reads from a pass that was started over count in the results and survive a backup', () => {
  const s = start(['snow', 'ice'], { startOver: true, rounds: 1, passes: 2 });
  R.score(s, false); R.score(s, true); R.score(s, false); // then two clean passes
  read(s, 4); R.finish(s);
  const { rows, total, firsts, missed } = R.results(s);
  assert.deepEqual([total.good, total.tries, firsts.good], [5, 7, 0]);
  assert.deepEqual(rows.map((r) => [r.good, r.tries, r.first, r.rounds[0].marks]), [[3, 4, 0, [0, 1]], [2, 3, 0, [0, 1]]]);
  assert.deepEqual(missed, ['ice', 'snow']);
  const pack = (x) => R.unpack(R.pack({ bags: [], sessions: [x], amount: null }));
  assert.deepEqual(R.results(pack(s).sessions[0]), R.results(s));
  assert.equal(pack({ ...s, redone: [[[0, 0, 9, 0]]] }).skipped, 1);
  const old = start(['ice']); read(old, 12); delete old.redone; delete old.startOver;
  assert.deepEqual([pack(old).sessions[0].redone, R.results(old).total.tries], [[], 12]);
});

test('a session stopped before any pass was finished still shows up by day', () => {
  const s = start(['snow', 'ice'], { startOver: true }); R.score(s, false); R.finish(s);
  assert.equal(R.byDay([s]).days.length, 1);
  assert.deepEqual(R.trickyWords([s], null), ['snow']);
});

test('practice starts from 2 rounds of 3 passes, and results from before that could change keep their 4', () => {
  const s = R.startSession({ bagId: 'b', bagName: 'Winter words', bagWords: TEN, words: TEN });
  assert.deepEqual([R.roundsOf(s), R.passesOf(s), R.planned(s)], [2, 3, 60]);
  const old = start(TEN); read(old, 120); R.finish(old);
  for (const key of ['rounds', 'passes', 'startOver', 'redone']) delete old[key];
  const [back] = R.unpack(R.pack({ bags: [], sessions: [old] })).sessions;
  for (const x of [old, back]) assert.deepEqual([R.roundsOf(x), R.passesOf(x), R.candies(x), R.isPartial(x)], [4, 3, 4, false]);
});

/* Slow words */

const slowly = (s, good = true) => { R.tick(s, R.SLOW_MS + 1); assert.ok(R.score(s, good)); };

test('a word is slow only after more than five seconds, not counting pauses, and each word starts fresh', () => {
  const s = start(TEN);
  R.tick(s, 5000); R.score(s, true);
  R.tick(s, 5001); R.score(s, true);
  R.tick(s, 3000); R.pause(s); R.tick(s, 60000); R.resume(s); R.tick(s, 1000); R.score(s, true);
  R.tick(s, 3000); R.pause(s); R.resume(s); R.tick(s, 3000); R.score(s, true);
  assert.deepEqual(s.scores.map((e) => e[4]), [0, 1, 0, 1]);
  const old = start(TEN); delete old.cardMs;
  R.score(old, true); delete old.cardMs; slowly(old);
  assert.deepEqual(old.scores.map((e) => e[4]), [0, 1]);
});

test('slow reads count as good in every number, and are marked', () => {
  const s = start(['snow', 'ice', 'hat'], { rounds: 1, passes: 2 });
  slowly(s); read(s, 1); slowly(s, false); read(s, 1); slowly(s); read(s, 1);
  const { rows, total, firsts, missed, toWorkOn } = R.results(s);
  assert.deepEqual([total.good, total.tries, total.slow, firsts.good], [5, 6, 2, 2]);
  assert.deepEqual(rows.map((r) => [r.first, r.slow, r.rounds[0].marks]), [[R.SLOW, 1, [R.SLOW, 1]], [1, 1, [1, R.SLOW]], [0, 0, [0, 1]]]);
  assert.deepEqual([missed, toWorkOn], [['hat'], ['hat', 'snow', 'ice']]);
});

test('undoing a slow word keeps it slow, and undoing a quick one does not make it slow', () => {
  for (const startOver of [false, true]) {
    const s = start(TEN, { startOver });
    read(s, 2); slowly(s, false); R.undo(s); R.score(s, true);
    assert.deepEqual(s.scores.map((e) => e[4]), [0, 0, 1]);
    read(s, 1); R.tick(s, 9000); R.undo(s); R.score(s, true);
    assert.equal(s.scores.at(-1)[4], 0);
  }
});

test('a slow good read never starts the pass over', () => {
  const s = start(TEN, { startOver: true });
  slowly(s);
  assert.deepEqual([s.scores.length, s.redone.length], [1, 0]);
});

test('slow words are picked for tricky words, after the missed ones', () => {
  const s = start(TEN, { rounds: 1, passes: 1 });
  slowly(s); read(s, 1); read(s, 1, false); read(s, 7); R.finish(s);
  const bag = { id: 'b', name: 'Winter words', words: TEN };
  assert.deepEqual(R.missedSelection(s, bag).picked, ['snow', 'sled']);
  assert.deepEqual(R.trickyWords([s], bag), ['sled', 'snow']);
  const mix = mixOf(BAGS.slice(0, 2)); slowly(mix); read(mix, 19); R.finish(mix);
  assert.deepEqual(R.missedSelection(mix, undefined, BAGS).picked, ['w0x0']);
  // Quick on a later day, it isn't tricky any more.
  const later = start(TEN, { rounds: 1, passes: 1 }); read(later, 10); later.startedAt = s.startedAt + 2 * 86400000;
  assert.deepEqual(R.trickyWords([s, later], bag), ['sled']);
});

test('slow reads survive a backup, untimed ones still load, and a bad one is turned away', () => {
  const s = start(['snow', 'ice'], { startOver: true, rounds: 1, passes: 1 });
  slowly(s); R.score(s, false); slowly(s); read(s, 1); R.finish(s);
  const pack = (x) => R.unpack(R.pack({ bags: [], sessions: [x] }));
  assert.deepEqual(R.results(pack(s).sessions[0]), R.results(s));
  assert.equal(R.results(s).total.slow, 2);
  const old = { ...s, scores: s.scores.map((e) => e.slice(0, 4)), redone: s.redone.map((l) => l.map((e) => e.slice(0, 4))) };
  assert.deepEqual([pack(old).skipped, R.results(pack(old).sessions[0]).total.slow], [0, 0]);
  for (const bad of [2, -1, 'x', null]) assert.equal(pack({ ...s, scores: s.scores.map((e) => [...e.slice(0, 4), bad]) }).skipped, 1);
});
