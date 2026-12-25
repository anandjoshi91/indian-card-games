// Computer players for the trick games. A player is a function (view, random) => move and sees only its view.
//   easy    plays by simple habits: go for tricks you need, duck the others, and guesses its bid from high cards
//   medium  imagines the hidden cards a few times, plays every choice out in its head and takes the best on average
//   hard    the same with many more tries, and remembers who has run out of a suit
import { suitOf, height, shuffle } from './cards.js';
import { GAMES, apply, legalMoves, playable, beats, trickWinner, deckOf, quotaOf, sizeOf } from './tricks.js';

export const LEVELS = { easy: null, medium: { tries: 14, memory: false }, hard: { tries: 70, memory: true } };
const low = cards => cards.reduce((a, c) => (height(c) < height(a) ? c : a)), high = cards => cards.reduce((a, c) => (height(c) > height(a) ? c : a));

// ---- Habits: quick and sensible, for easy players and for playing rounds out in the head ----
export function habit(g, random) {
  const i = g.turn, hand = g.hands[i];
  if (g.phase === 'bid') return { bid: guessBid(g, hand, random) };
  if (g.phase === 'trump') return { trump: [0, 1, 2, 3].map(s => [hand.filter(c => suitOf(c) === s).reduce((t, c) => t + 6 + height(c), 0), s]).sort((a, b) => b[0] - a[0])[0][1] };
  if (g.phase === 'pull') return { pull: Math.floor(random() * g.hands[g.queue[0].from].length) };
  if (g.phase === 'give') { const l = legalMoves(g).map(m => m.give), plain = l.filter(c => suitOf(c) !== g.trump); return { give: low(plain.length ? plain : l) }; }
  return { play: card(g, playable(g, hand), i) };
}
function guessBid(g, hand, random) {
  const n = sizeOf(g), rest = 52 - hand.length, share = (g.n - 1) * n / rest; let sum = 0; // share: how many of the unseen cards are in play at all
  [0, 1, 2, 3].forEach(s => { const suit = hand.filter(c => suitOf(c) === s), trump = s === g.trump; suit.forEach(c => { const above = 13 - height(c) - suit.filter(d => height(d) > height(c)).length; sum += (trump ? 1 : 0.86 - Math.max(0, suit.length - 3) * 0.13) * (1 - share / (g.n - 1)) ** above * (trump || above < 4 ? 1 : 0.5) + (trump && above > 2 ? 0.28 : 0); }); });
  if (g.kind === 'judgement') sum *= 0.42 + 0.03 * n; // measured: with few cards, most high ones are beaten by trumps
  let b = Math.round(sum + (random() - 0.5) * 0.4 - (g.kind === 'callbreak' ? 0.35 : 0)); const l = legalMoves(g).map(m => m.bid); b = Math.min(Math.max(b, l[0]), l[l.length - 1]); return l.includes(b) ? b : l.includes(b - 1) ? b - 1 : b + 1;
}
function card(g, cards, i) {
  if (cards.length === 1) return cards[0];
  const need = g.kind === 'judgement' ? g.bids[i] - g.won[i] : 1, out = suit => g.plays.filter(p => suitOf(p.card) === suit).length, plain = cards.filter(c => suitOf(c) !== g.trump);
  const safe = l => { const x = g.kind === 'mendikot' ? l.filter(c => height(c) !== 9) : l; return x.length ? x : l; }; // tens are what it's all about in Mendikot
  if (!g.trick.length) {
    if (need > 0) { const boss = cards.filter(c => height(c) === 13 || (height(c) === 12 && out(suitOf(c)) > 3)); return boss.length ? boss.find(c => suitOf(c) !== g.trump) ?? boss[0] : g.kind === 'judgement' && need >= cards.length ? high(cards) : low(safe(plain.length ? plain : cards)); }
    return low(plain.length ? plain : cards);
  }
  const w = trickWinner(g.trick, g.trump), top = g.trick.find(p => p.seat === w).card, led = suitOf(g.trick[0].card), lastOne = g.trick.length === g.n - 1, follows = suitOf(cards[0]) === led && cards.every(c => suitOf(c) === led);
  const wins = cards.filter(c => beats(c, top, g.trump)), loses = cards.filter(c => !beats(c, top, g.trump));
  if (g.kind === 'mendikot') {
    const ten = cards.filter(c => height(c) === 9), mate = w % 2 === i % 2, sure = lastOne || height(top) === 13 || (suitOf(top) === g.trump && led !== g.trump);
    if (mate && sure) return ten.length ? ten[0] : low(cards);
    if (!mate && wins.length) { const t = wins.filter(c => height(c) === 9); if (lastOne) return t[0] ?? low(wins); const rich = g.trick.some(p => height(p.card) === 9); if (follows) return height(high(wins)) >= 11 ? high(wins) : low(safe(loses.length ? loses : wins)); if (rich || random7(g)) return low(safe(wins)); }
    return low(safe(loses.length ? loses : cards));
  }
  if (need > 0) { if (!wins.length) return low(cards); if (lastOne || !follows) return low(wins); return height(high(wins)) >= 11 ? high(wins) : loses.length ? low(loses) : low(wins); }
  if (loses.length) return high(loses); return lastOne ? high(cards) : low(cards);
}
const random7 = g => g.plays.length % 7 < 4;

// ---- Imagining the hidden cards ----
// Deals the cards this player can't see to the others, so that it fits what everybody has shown
function imagine(v, memory, random) {
  const g = { ...v, hands: [], stock: [], moves: null, log: null, trick: v.trick.slice(), won: v.won.slice(), tens: v.tens.slice(), bids: v.bids.slice(), scores: v.scores.slice(), queue: v.queue.slice(), plays: v.plays.slice(), passed: v.passed.slice(), voids: v.voids.map(x => x.slice()) }, me = v.seat, known = Array.from({ length: v.n }, () => []), played = new Set(v.plays.map(p => p.card));
  const at = {}; v.passed.forEach(p => { at[p.card] = p.to; }); // a card we gave away is still there, unless it came back
  Object.keys(at).forEach(c => { const s = at[c]; if (s !== me && !played.has(+c) && known[s].length < v.count[s]) known[s].push(+c); });
  const gone = new Set([...v.hands[me], ...played, ...known.flat()]), unseen = deckOf(v.kind).filter(c => !gone.has(c));
  for (let k = 0; ; k++) {
    shuffle(unseen, random); const pool = unseen.slice(), hands = v.count.map((_, s) => (s === me ? v.hands[me].slice() : known[s].slice())); let ok = true;
    const order = v.count.map((_, s) => s).filter(s => s !== me).sort((a, b) => v.voids[b].filter(Boolean).length - v.voids[a].filter(Boolean).length);
    for (const s of order) for (let j = 0; hands[s].length < v.count[s]; ) { if (j >= pool.length) { ok = false; break; } if (memory && k < 25 && v.voids[s][suitOf(pool[j])]) { j++; continue; } hands[s].push(pool.splice(j, 1)[0]); }
    if (!ok && k < 26) continue;
    g.hands = hands; if (v.left) g.stock = v.count.map(() => pool.splice(0, v.left)); return g;
  }
}
const copy = g => ({ ...g, hands: g.hands.map(h => h.slice()), stock: g.stock.map(h => h.slice()), trick: g.trick.slice(), won: g.won.slice(), tens: g.tens.slice(), bids: g.bids.slice(), scores: g.scores.slice(), queue: g.queue.slice(), plays: g.plays.slice(), passed: g.passed.slice(), voids: g.voids.map(x => x.slice()), log: [], debt: g.debt && g.debt.slice() });
function worth(g, i) { // what the finished round is worth to a player
  const r = g.result; if (g.kind === 'mendikot') return (r.team === i % 2 ? 1 : -1) * r.gain[r.team] + 0.03 * r.tricks[i % 2] + 0.12 * (r.tens[i % 2] - r.tens[1 - i % 2]);
  if (g.kind === 'teendopaanch') return g.won[i] + (g.won[i] >= quotaOf(g, i) ? 0.6 : 0);
  return r.gain[i] - r.gain.reduce((s, x, k) => s + (k === i ? 0 : x), 0) * 0.22 / (g.n - 1);
}
function finishRound(g, random) { while (g.phase !== 'round' && g.phase !== 'over') apply(g, habit(g, random)); return g; }

export function think(v, { tries, memory }, random, ms = 700) { // [{ move, worth }], the best first
  let list = v.legal; const start = Date.now(); if (v.phase === 'pull') return [{ move: list[Math.floor(random() * list.length)], worth: 0 }]; // closed cards: it's luck
  if (v.phase === 'bid') { const b = guessBid(v, v.hands[v.seat], () => 0.5); list = list.filter(m => Math.abs(m.bid - b) <= 2); }
  if (list.length === 1) return [{ move: list[0], worth: 0 }];
  const sum = list.map(() => 0); let done = 0;
  while (done < tries && (done < 6 || Date.now() - start < ms)) { const w = imagine(v, memory, random); list.forEach((m, k) => { const g = copy(w); apply(g, m); sum[k] += worth(finishRound(g, random), v.seat); }); done++; }
  return list.map((move, k) => ({ move, worth: sum[k] / done })).sort((a, b) => b.worth - a.worth);
}
export function createBot(level = 'medium', { ms } = {}) {
  if (!(level in LEVELS)) throw new Error(`Unknown level: ${level}`); const how = LEVELS[level];
  return (view, random = Math.random) => {
    if (view.legal.length === 1) return view.legal[0];
    if (!how) return habit({ ...view, hands: view.count.map((c, s) => (s === view.seat ? view.hands[s] : Array(c).fill(0))) }, random);
    return think(view, how, random, ms)[0].move;
  };
}
