import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, legalMoves, isLegal, play, viewOf, isOver, winners, save, load, playable, trickWinner, quotaOf, sizeOf, deckOf, GAMES, parseCard, label, suitOf, rankOf, height, randomFrom } from '../src/index.js';
const cards = t => t.split(' ').map(parseCard), KINDS = Object.keys(GAMES), names = l => l.map(label).sort().join(' ');
const random = seed => { const r = randomFrom(seed); return l => l[Math.floor(r() * l.length)]; };
// A game set up by hand: whose cards, who leads
const table = (kind, hands, extra = {}) => Object.assign(createGame(kind, { seed: 1 }), { phase: 'play', hands: hands.map(cards), turn: 0, stock: [] }, extra);

test('cards: names there and back, the ace is high', () => { for (let c = 0; c < 52; c++) assert.equal(parseCard(label(c)), c); assert.ok(height(parseCard('As')) > height(parseCard('Ks'))); assert.ok(height(parseCard('3d')) > height(parseCard('2d'))); });
test('2-3-5 uses 30 cards: from the 8 up, and the 7 of spades and hearts', () => { const d = deckOf('teendopaanch'); assert.equal(d.length, 30); assert.ok(d.includes(parseCard('7s')) && d.includes(parseCard('7h')) && !d.includes(parseCard('7d')) && !d.includes(parseCard('7c')) && d.includes(parseCard('8c')) && d.includes(parseCard('Ad'))); });

test('every card is dealt once and lies in exactly one place, in every game and at every moment', () => {
  for (const kind of KINDS) for (let s = 0; s < 40; s++) { const g = createGame(kind, { seed: s }), pick = random(s); while (!isOver(g)) { if (g.phase !== 'round') { const all = [...g.hands.flat(), ...g.stock.flat(), ...g.plays.map(p => p.card)]; assert.equal(new Set(all).size, all.length); assert.equal(all.length, g.n * sizeOf(g)); } play(g, pick(legalMoves(g))); } }
});
test('the same number deals the same cards in every round, whatever is played', () => {
  for (const kind of KINDS) { const deals = k => { const g = createGame(kind, { seed: 77, options: kind === 'mendikot' ? { to: 9 } : {} }), pick = random(k), out = []; while (!isOver(g) && out.length < 4) { if (g.phase !== 'round' && !g.plays.length && !g.passed.length && out.length === g.round) out.push([...g.hands.flat(), ...g.stock.flat()].length + ':' + names([...g.hands[0], ...(g.stock[0] || [])])); play(g, pick(legalMoves(g))); } return out; }; assert.deepEqual(deals(1), deals(2)); }
});
test('a saved game comes back exactly, a damaged one is refused', () => {
  for (const kind of KINDS) for (let s = 0; s < 12; s++) { const g = createGame(kind, { seed: s }), pick = random(s + 5); for (let i = 0; i < 20 + s * 9 && !isOver(g); i++) play(g, pick(legalMoves(g))); const b = load(save(g)); assert.deepEqual(b, g); assert.deepEqual(JSON.parse(JSON.stringify(g)), g); }
  assert.equal(load('nonsense'), null); assert.equal(load('{"kind":"poker"}'), null); assert.equal(load('{"kind":"callbreak","seed":3,"moves":[{"bid":99}]}'), null);
});
test('moves that are not allowed throw and change nothing', () => { const g = createGame('callbreak', { seed: 5 }), before = JSON.stringify(g); for (const m of [{ play: 3 }, { bid: 0 }, { bid: 14 }, { next: true }, {}, null, { bid: '3' }]) assert.throws(() => play(g, m)); assert.equal(JSON.stringify(g), before); });

test('a trick: highest trump, or else highest of the suit led', () => {
  const t = l => cards(l).map((card, seat) => ({ seat, card }));
  assert.equal(trickWinner(t('9h Kh Ad 2h'), 0), 1); assert.equal(trickWinner(t('9h Kh 2s Ah'), 0), 2); assert.equal(trickWinner(t('9h 3s 2s Ah'), 0), 1); assert.equal(trickWinner(t('2c Ad Kd Qd'), null), 0);
});
test('following suit', () => { const g = table('judgement', ['9h', 'Kh 2h As', '3c', '4c'], { bids: [0, 0, 0, 0], trump: 0 }); play(g, { play: parseCard('9h') }); assert.equal(names(playable(g)), '2h Kh'); assert.ok(!isLegal(g, { play: parseCard('As') })); });

test('Judgement: trumps go round spades, diamonds, clubs, hearts; 7 cards down to 1; the dealer may not make it even', () => {
  const g = createGame('judgement', { seed: 3 }), seen = [], sizes = [], pick = random(1); while (!isOver(g)) { if (g.phase === 'bid' && g.bids.every(b => b === null)) { seen.push(g.trump); sizes.push(g.hands[0].length); assert.equal(g.turn, (g.dealer + 1) % 4); } if (g.phase === 'bid' && g.bids.filter(b => b !== null).length === 3) { assert.equal(g.turn, g.dealer); const sum = g.bids.reduce((a, b) => a + (b || 0), 0), even = sizeOf(g) - sum; if (even >= 0) assert.ok(!isLegal(g, { bid: even })); } play(g, pick(legalMoves(g))); if (g.result) { assert.notEqual(g.bids.reduce((a, b) => a + b, 0), g.won.reduce((a, b) => a + b, 0)); g.result.gain.forEach((x, i) => assert.equal(x, g.won[i] === g.bids[i] ? 10 + g.bids[i] : 0)); } }
  assert.deepEqual(seen, [0, 2, 3, 1, 0, 2, 3]); assert.deepEqual(sizes, [7, 6, 5, 4, 3, 2, 1]);
  const b = createGame('judgement', { seed: 3, options: { back: true, cards: 3, players: 5 } }); assert.deepEqual([0, 1, 2, 3, 4].map(r => sizeOf(b, r)), [3, 2, 1, 2, 3]);
});
test('Call Break: go higher if you can, then trump, then anything', () => {
  const g = (hand, trick) => table('callbreak', ['2c', hand, '2c', '2c'], { bids: [1, 1, 1, 1], trump: 0, turn: 1, trick: cards(trick).map((card, k) => ({ seat: [0, 3, 2][k], card })) });
  assert.equal(names(playable(g('Kh 3h 5s', '9h'))), 'Kh'); assert.equal(names(playable(g('8h 3h 5s', '9h'))), '3h 8h'); // can't go higher: any heart
  assert.equal(names(playable(g('Kh 3h 5s', '9h 2s'))), '3h Kh'); // already trumped: following is enough
  assert.equal(names(playable(g('5s 9s Kd', '9h'))), '5s 9s'); assert.equal(names(playable(g('5s 9s Kd', '9h 7s'))), '9s'); assert.equal(names(playable(g('5s 6s Kd', '9h 7s'))), '5s 6s Kd'); assert.equal(names(playable(g('5d 6c', '9h'))), '5d 6c');
});
test('Call Break: everybody has a spade, five rounds, a call that fails counts against you, extra tricks a tenth', () => {
  for (let s = 0; s < 150; s++) assert.ok(createGame('callbreak', { seed: s }).hands.every(h => h.some(c => suitOf(c) === 0)));
  const g = createGame('callbreak', { seed: 9 }), pick = random(4); let rounds = 0; while (!isOver(g)) { play(g, pick(legalMoves(g))); if (g.result && g.log.length > rounds) { rounds++; g.result.gain.forEach((x, i) => assert.equal(x, g.won[i] < g.bids[i] ? -g.bids[i] : Math.round(g.bids[i] * 10 + g.won[i] - g.bids[i]) / 10)); assert.equal(g.won.reduce((a, b) => a + b), 13); } } assert.equal(rounds, 5);
});
test('2-3-5: the dealer needs 2, the next player 5 and names trumps from five cards, the third 3', () => {
  const g = createGame('teendopaanch', { seed: 8 }); assert.equal(g.phase, 'trump'); assert.equal(g.turn, (g.dealer + 1) % 3); assert.deepEqual(g.hands.map(h => h.length), [5, 5, 5]); assert.deepEqual([0, 1, 2].map(k => quotaOf(g, (g.dealer + k) % 3)), [2, 5, 3]); play(g, { trump: 1 }); assert.deepEqual(g.hands.map(h => h.length), [10, 10, 10]); assert.equal(g.trump, 1); assert.equal(g.phase, 'play'); assert.equal(g.turn, (g.dealer + 1) % 3);
});
test('2-3-5: who won too many takes that many cards from who won too few, and gives others back', () => {
  let pulls = 0; for (let s = 0; s < 60; s++) { const g = createGame('teendopaanch', { seed: s }), pick = random(s); while (!isOver(g)) {
    if (g.phase === 'pull') { pulls++; const { by, from } = g.queue[0]; assert.equal(g.turn, by); assert.ok(g.debt[by] > 0 && g.debt[from] < 0); const mine = g.hands[by].slice(); assert.equal(legalMoves(g).length, 10); play(g, pick(legalMoves(g))); assert.equal(g.phase, 'give'); assert.equal(g.hands[by].length, 11); assert.ok(!mine.includes(g.pulled)); const got = g.pulled; assert.ok(!legalMoves(g).some(m => m.give === got)); // not the same card back
      const many = g.hands[by].filter(c => c !== got && g.hands[by].filter(d => suitOf(d) === suitOf(c)).length >= 3); if (many.length) assert.equal(names(legalMoves(g).map(m => m.give)), names(many)); play(g, pick(legalMoves(g))); assert.deepEqual(g.hands.map(h => h.length), [10, 10, 10]); continue; }
    if (g.phase === 'play' && !g.plays.length && g.debt) assert.equal(g.passed.length, 2 * g.debt.filter(d => d > 0).reduce((a, b) => a + b, 0)); // every debt was paid
    play(g, pick(legalMoves(g))); if (g.result) assert.equal(g.result.gain.reduce((a, b) => a + b), 10); } } assert.ok(pulls > 200);
});
test('Mendikot: the first card thrown on another suit makes trumps and counts as one at once', () => {
  const g = table('mendikot', ['9h 2c', '3d 4c', 'Kh 5c', 'Ah 6c'], { trump: null }); play(g, { play: parseCard('9h') }); assert.equal(g.trump, null); play(g, { play: parseCard('3d') }); assert.equal(g.trump, 2); play(g, { play: parseCard('Kh') }); play(g, { play: parseCard('Ah') }); assert.equal(g.last.winner, 1);
});
test('Mendikot: tens decide, then tricks; all four tens are worth 2 and all tricks 3; the losing side deals', () => {
  const how = {}; for (let s = 0; s < 400; s++) { const g = createGame('mendikot', { seed: s, options: { to: 3, trump: s % 2 ? 'cut' : 'choose' } }), pick = random(s); while (!isOver(g)) { const dealer = g.dealer; play(g, pick(legalMoves(g))); if (g.phase === 'round' || g.phase === 'over') { const r = g.result, o = 1 - r.team; if (how[r.how] !== r) { how[r.how] = (how[r.how] || 0) + 1; } assert.equal(r.tens[0] + r.tens[1], 4); assert.equal(r.tricks[0] + r.tricks[1], 13); assert.ok(r.tens[r.team] > r.tens[o] || (r.tens[r.team] === 2 && r.tricks[r.team] >= 7)); assert.equal(r.gain[r.team], r.tricks[r.team] === 13 ? 3 : r.tens[r.team] === 4 ? 2 : 1); assert.equal(r.gain[o], 0); assert.equal(r.dealer, dealer % 2 === r.team ? (dealer + 1) % 4 : r.tricks[r.team] === 13 ? (dealer + 2) % 4 : dealer); } } assert.ok(Math.max(...g.scores) >= 3); assert.equal(winners(g).length, 1); }
  assert.ok(how.tens && how.tricks && how.mendikot);
});
test('a view shows nothing that is hidden', () => {
  for (const kind of KINDS) { const g = createGame(kind, { seed: 21 }), pick = random(3); for (let i = 0; i < 90 && !isOver(g); i++) { for (let s = 0; s < g.n; s++) { const v = viewOf(g, s), text = JSON.stringify(v); assert.ok(v.hands.every((h, k) => (k === s ? !!h : h === null))); assert.ok(!('seed' in v) && !('stock' in v) && !('moves' in v) && !('log' in v)); assert.ok(v.passed.every(p => p.from === s || p.to === s)); if (g.turn !== s) assert.equal(v.pulled, null); assert.ok(text.length > 10); } play(g, pick(legalMoves(g))); } }
});
