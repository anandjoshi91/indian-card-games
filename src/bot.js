// Computer players for the trick games. A player is a function (view, random) => move and sees only its view.
//   easy    plays by simple habits: go for tricks you need, duck the others, and guesses its bid from high cards
//   medium  imagines the hidden cards a few times, plays every choice out in its head and takes the best on average
//   hard    the same with many more tries, and remembers who has run out of a suit
import { suitOf, height, shuffle } from './cards.js';
import { GAMES, apply, legalMoves, playable, beats, trickWinner, deckOf, quotaOf, sizeOf, partnerOf, suitIn, heightIn } from './tricks.js';

export const LEVELS = { easy: null, medium: { tries: 14, memory: false }, hard: { tries: 70, memory: true } };
const low = cards => cards.reduce((a, c) => (height(c) < height(a) ? c : a)), high = cards => cards.reduce((a, c) => (height(c) > height(a) ? c : a));

// ---- Habits: quick and sensible, for easy players and for playing rounds out in the head ----
export function habit(g, random) {
  const i = g.turn, hand = g.hands[i];
  if (g.phase === 'bid') return { bid: guessBid(g, hand, random) };
  if (g.phase === 'trump') return { trump: [0, 1, 2, 3].map(s => [hand.filter(c => suitOf(c) === s).reduce((t, c) => t + 6 + height(c), 0), s]).sort((a, b) => b[0] - a[0])[0][1] };
  if (g.phase === 'pull') return { pull: Math.floor(random() * g.hands[g.queue[0].from].length) };
  if (g.phase === 'give') { const l = legalMoves(g).map(m => m.give), plain = l.filter(c => suitOf(c) !== g.trump); return { give: low(plain.length ? plain : l) }; }
  if (g.phase === 'order' || g.phase === 'call') return euchreCall(g, hand, random);
  if (g.phase === 'discard') return { discard: euchreDrop(hand, g.trump) };
  return { play: (g.kind === 'spades' ? spadesCard : g.kind === 'whist' || g.kind === 'euchre' ? teamCard : card)(g, playable(g, hand), i) };
}
// Euchre: how many tricks a hand is good for with these trumps (when to call is measured over 200,000 deals)
function euchreWorth(hand, trump) {
  const H = c => heightIn('euchre', c, trump), of = c => suitIn('euchre', c, trump), t = hand.filter(c => of(c) === trump); let n = 0; t.forEach(c => { n += { 15: 1, 14: 0.9, 13: 0.75, 12: 0.62, 11: 0.52 }[H(c)] ?? 0.42; });
  [0, 1, 2, 3].forEach(s => { if (s === trump) return; const l = hand.filter(c => of(c) === s); l.forEach(c => { if (H(c) === 13) n += l.length < 3 ? 0.6 : 0.4; else if (H(c) === 12 && l.length > 1) n += 0.15; }); if (!l.length && t.length) n += 0.18; }); return n;
}
function euchreDrop(hand, trump) { // the dealer's card to put away: a lonely low one, so that a suit is gone
  const of = c => suitIn('euchre', c, trump), value = c => (of(c) === trump ? 100 : 0) + heightIn('euchre', c, trump) + (height(c) === 13 ? 20 : 0) + (hand.filter(d => of(d) === of(c)).length > 1 ? 3 : 0); return hand.reduce((a, c) => (value(c) < value(a) ? c : a));
}
export const CALLS = { order: 2.15, theirs: 0.45, call: 1.9, alone: 3.3 };
function euchreCall(g, hand, random) {
  const i = g.turn, noise = (random() - 0.5) * 0.2; if (g.phase === 'order') {
    const t = suitOf(g.up); let w; if (i === g.dealer) { const six = [...hand, g.up], d = euchreDrop(six, t); w = euchreWorth(six.filter(c => c !== d), t); } else w = euchreWorth(hand, t) + (partnerOf(i) === g.dealer ? 0.3 : -CALLS.theirs); w += noise;
    return w >= CALLS.alone ? { order: 'alone' } : w >= CALLS.order ? { order: 'up' } : { pass: true };
  }
  const [w, s] = [0, 1, 2, 3].filter(x => x !== suitOf(g.up)).map(x => [euchreWorth(hand, x), x]).sort((a, b) => b[0] - a[0])[0]; return w + noise >= CALLS.alone ? { alone: s } : w + noise >= CALLS.call || i === g.dealer ? { call: s } : { pass: true };
}
// Whist and Euchre, for two: win what you can cheaply, and leave the partner's trick alone
function teamCard(g, cards, i) {
  if (cards.length === 1) return cards[0]; const K = g.kind, T = g.trump, H = c => heightIn(K, c, T), of = c => suitIn(K, c, T), lo = l => l.reduce((a, c) => (H(c) + (of(c) === T ? 20 : 0) < H(a) + (of(a) === T ? 20 : 0) ? c : a)), hi = l => l.reduce((a, c) => (H(c) > H(a) ? c : a)), hand = g.hands[i], gone = new Set([...g.plays.map(p => p.card), ...hand]);
  const boss = c => !deckOf(K).some(x => !gone.has(x) && of(x) === of(c) && H(x) > H(c)), plain = cards.filter(c => of(c) !== T);
  if (!g.trick.length) {
    const sure = plain.filter(c => boss(c) && !g.voids.some((v, s) => s % 2 !== i % 2 && v[of(c)])); if (sure.length) return sure[0]; const trumps = cards.filter(c => of(c) === T), mine = K === 'euchre' && g.maker % 2 === i % 2; if (trumps.length && (mine ? boss(hi(trumps)) || trumps.length > 2 : K === 'whist' && trumps.length > 4)) return hi(trumps);
    if (!plain.length) return hi(cards); const long = plain.reduce((a, c) => { const n = hand.filter(d => of(d) === of(c)).length, m = hand.filter(d => of(d) === of(a)).length; return n > m || (n === m && H(c) < H(a)) ? c : a; }); return K === 'whist' ? lo(plain.filter(c => of(c) === of(long))) : hi(plain);
  }
  const w = trickWinner(g.trick, T, K), top = g.trick.find(p => p.seat === w).card, led = of(g.trick[0].card), left = (g.out == null ? 4 : 3) - g.trick.length - 1, wins = cards.filter(c => beats(c, top, T, K)), loses = cards.filter(c => !beats(c, top, T, K)), follows = cards.every(c => of(c) === led);
  if (w === partnerOf(i) && (!left || boss(top) || (of(top) === T && led !== T) || H(top) > 11)) return lo(loses.length && follows ? loses : cards);
  if (!wins.length) return lo(cards); if (!left || !follows) return lo(wins); if (g.trick.length === 1 && !boss(hi(wins))) return lo(loses.length ? loses : wins); return boss(hi(wins)) || g.trick.length > 1 ? hi(wins) : lo(loses.length ? loses : wins);
}
// Spades: how many tricks this hand wins on average (fitted to 4,000 deals), and how likely a nil is to go wrong (0 is safe)
function spadesWorth(hand) {
  let sum = 0, risk = 0, shorts = 0; const trumps = hand.filter(c => !suitOf(c)).length;
  [0, 1, 2, 3].forEach(s => {
    const suit = hand.filter(c => suitOf(c) === s); suit.forEach((c, k) => { const above = 13 - height(c) - suit.filter(d => height(d) > height(c)).length; sum += (s ? 0.86 - Math.max(0, suit.length - 3) * 0.13 : 1) * (2 / 3) ** above * (!s || above < 4 ? 1 : 0.5) + (!s && above > 2 ? 0.28 : 0); });
    suit.map(height).sort((a, b) => a - b).slice(0, 4).forEach((h, k) => { risk += Math.max(0, h - (s ? 4 + 3 * k : 5 + 2 * k)) * (s ? 1 : 2); }); if (s) shorts += Math.max(0, 3 - suit.length);
  });
  return { tricks: Math.max(0, 0.97 * sum + 0.22 * trumps + 0.08 * shorts * Math.min(3, trumps) - 1.09), risk: risk + Math.max(0, trumps - 3) * 4 };
}
function guessBid(g, hand, random) {
  if (g.kind === 'spades') { // measured: with a risk below 4, more than three nils in four work out
    const w = spadesWorth(hand), said = g.bids.reduce((n, b) => n + (b || 0), 0); if (w.risk < 4 && w.tricks < 2.4 && g.bids[partnerOf(g.turn)] !== 0) return 0;
    const b = Math.max(1, Math.round(w.tricks - 0.3 + (random() - 0.5) * 0.4)); return b > 1 && said + b > 13 ? b - 1 : b;
  }
  const n = sizeOf(g), rest = 52 - hand.length, share = (g.n - 1) * n / rest; let sum = 0; // share: how many of the unseen cards are in play at all
  [0, 1, 2, 3].forEach(s => { const suit = hand.filter(c => suitOf(c) === s), trump = s === g.trump; suit.forEach(c => { const above = 13 - height(c) - suit.filter(d => height(d) > height(c)).length; sum += (trump ? 1 : 0.86 - Math.max(0, suit.length - 3) * 0.13) * (1 - share / (g.n - 1)) ** above * (trump || above < 4 ? 1 : 0.5) + (trump && above > 2 ? 0.28 : 0); }); });
  if (GAMES[g.kind].exact) sum *= 0.42 + 0.03 * n; // measured: with few cards, most high ones are beaten by trumps
  let b = Math.round(sum + (random() - 0.5) * 0.4 - (g.kind === 'callbreak' ? 0.35 : 0)); const l = legalMoves(g).map(m => m.bid); b = Math.min(Math.max(b, l[0]), l[l.length - 1]); return l.includes(b) ? b : l.includes(b - 1) ? b - 1 : b + 1;
}
// Spades, for two: win what the two of you need, then stay low, and look after a nil
function spadesCard(g, cards, i) {
  if (cards.length === 1) return cards[0];
  const mate = partnerOf(i), clean = s => g.bids[s] === 0 && !g.won[s], need = t => [t, t + 2].reduce((n, s) => n + (g.bids[s] ? g.bids[s] - g.won[s] : 0), 0), left = g.hands[i].length, them = need(1 - i % 2);
  const eager = need(i % 2) > 0 || (them > 0 && left - them <= 1), plain = cards.filter(c => suitOf(c)), lows = plain.length ? plain : cards, foeNil = clean((i + 1) % 4) || clean((i + 3) % 4);
  if (!g.trick.length) {
    if (clean(i)) return low(lows); if (clean(mate)) return high(lows); if (foeNil) return low(lows);
    if (eager) { const boss = cards.filter(c => suitOf(c) ? height(c) === 13 || (height(c) === 12 && g.plays.some(p => p.card === suitOf(c) * 13)) : !Array.from({ length: 13 - height(c) }, (_, k) => (height(c) + k + 1) % 13).some(x => !g.plays.some(p => p.card === x) && !g.hands[i].includes(x))); if (boss.length) return boss.find(c => suitOf(c)) ?? boss[0]; }
    return low(lows);
  }
  const w = trickWinner(g.trick, 0), top = g.trick.find(p => p.seat === w).card, led = suitOf(g.trick[0].card), lastOne = g.trick.length === 3, follows = suitOf(cards[0]) === led && cards.every(c => suitOf(c) === led);
  const wins = cards.filter(c => beats(c, top, 0)), loses = cards.filter(c => !beats(c, top, 0)), away = loses.length ? loses : cards;
  if (clean(i)) { const s = loses.filter(c => !suitOf(c)); return s.length ? high(s) : loses.length ? high(loses) : low(cards); }
  if (clean(mate) && w === mate) return wins.length ? (lastOne ? low(wins) : high(wins)) : low(away);
  if (foeNil && clean(w) && w !== mate) return loses.length ? high(loses) : low(cards);
  if (eager) {
    if (w === mate && (lastOne || height(top) === 13 || (!suitOf(top) && led))) return low(follows ? cards : lows); if (!wins.length) return low(follows ? cards : lows);
    if (lastOne || !follows) return low(wins); return height(high(wins)) >= 11 ? high(wins) : low(away);
  }
  return loses.length ? high(loses) : lastOne ? high(cards) : low(cards);
}
function card(g, cards, i) {
  if (cards.length === 1) return cards[0];
  const need = GAMES[g.kind].exact ? g.bids[i] - g.won[i] : 1, out = suit => g.plays.filter(p => suitOf(p.card) === suit).length, plain = cards.filter(c => suitOf(c) !== g.trump);
  const safe = l => { const x = g.kind === 'mendikot' ? l.filter(c => height(c) !== 9) : l; return x.length ? x : l; }; // tens are what it's all about in Mendikot
  if (!g.trick.length) {
    if (need > 0) { const boss = cards.filter(c => height(c) === 13 || (height(c) === 12 && out(suitOf(c)) > 3)); return boss.length ? boss.find(c => suitOf(c) !== g.trump) ?? boss[0] : GAMES[g.kind].exact && need >= cards.length ? high(cards) : low(safe(plain.length ? plain : cards)); }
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
  const g = { ...v, hands: [], stock: [], moves: null, log: null, trick: v.trick.slice(), won: v.won.slice(), tens: v.tens.slice(), bids: v.bids.slice(), scores: v.scores.slice(), queue: v.queue.slice(), ...(v.bags && { bags: v.bags.slice() }), plays: v.plays.slice(), passed: v.passed.slice(), voids: v.voids.map(x => x.slice()) }, me = v.seat, known = Array.from({ length: v.n }, () => []), played = new Set(v.plays.map(p => p.card));
  const at = {}; v.passed.forEach(p => { at[p.card] = p.to; }); // a card we gave away is still there, unless it came back
  Object.keys(at).forEach(c => { const s = at[c]; if (s !== me && !played.has(+c) && known[s].length < v.count[s]) known[s].push(+c); });
  if (v.up != null && !played.has(v.up) && v.dealer !== me && (v.kind === 'whist' || (v.kind === 'euchre' && (v.phase === 'discard' || (v.trump === suitOf(v.up) && v.out !== v.dealer)))) && known[v.dealer].length < v.count[v.dealer]) known[v.dealer].push(v.up); // everybody saw the dealer take it
  const gone = new Set([...v.hands[me], ...played, ...known.flat(), v.up ?? -1, v.buried ?? -1]), unseen = deckOf(v.kind).filter(c => !gone.has(c));
  for (let k = 0; ; k++) {
    shuffle(unseen, random); const pool = unseen.slice(), hands = v.count.map((_, s) => (s === me ? v.hands[me].slice() : known[s].slice())); let ok = true;
    const order = v.count.map((_, s) => s).filter(s => s !== me).sort((a, b) => v.voids[b].filter(Boolean).length - v.voids[a].filter(Boolean).length);
    for (const s of order) for (let j = 0; hands[s].length < v.count[s]; ) { if (j >= pool.length) { ok = false; break; } if (memory && k < 25 && v.voids[s][suitIn(v.kind, pool[j], v.trump)]) { j++; continue; } hands[s].push(pool.splice(j, 1)[0]); }
    if (!ok && k < 26) continue;
    g.hands = hands; if (v.left) g.stock = v.count.map(() => pool.splice(0, v.left)); return g;
  }
}
const copy = g => ({ ...g, hands: g.hands.map(h => h.slice()), stock: g.stock.map(h => h.slice()), trick: g.trick.slice(), won: g.won.slice(), tens: g.tens.slice(), bids: g.bids.slice(), scores: g.scores.slice(), queue: g.queue.slice(), ...(g.bags && { bags: g.bags.slice() }), plays: g.plays.slice(), passed: g.passed.slice(), voids: g.voids.map(x => x.slice()), log: [], aside: [], debt: g.debt && g.debt.slice() });
function worth(g, i) { // what the finished round is worth to a player
  const r = g.result; if (g.kind === 'mendikot') return (r.team === i % 2 ? 1 : -1) * r.gain[r.team] + 0.03 * r.tricks[i % 2] + 0.12 * (r.tens[i % 2] - r.tens[1 - i % 2]);
  if (g.kind === 'spades') { const [us, they] = [i % 2, 1 - i % 2].map(t => r.sides[t].contract + r.sides[t].nil - 6 * r.sides[t].bags); return us - 0.8 * they; } // a bag gives 1 point now and costs about 10 later
  if (g.kind === 'whist') return r.tricks[i % 2]; if (g.kind === 'euchre') return r.gain[i % 2] - r.gain[1 - i % 2] + 0.05 * r.tricks[i % 2];
  if (g.kind === 'teendopaanch') return g.won[i] + (g.won[i] >= quotaOf(g, i) ? 0.6 : 0);
  return r.gain[i] - r.gain.reduce((s, x, k) => s + (k === i ? 0 : x), 0) * 0.22 / (g.n - 1);
}
function finishRound(g, random) { while (g.phase !== 'round' && g.phase !== 'over') apply(g, habit(g, random)); return g; }

export function think(v, { tries, memory }, random, ms = 700) { // [{ move, worth }], the best first
  let list = v.legal; const start = Date.now(); if (v.phase === 'pull') return [{ move: list[Math.floor(random() * list.length)], worth: 0 }]; // closed cards: it's luck
  if (v.phase === 'bid') { const b = guessBid(v, v.hands[v.seat], () => 0.5); if (v.kind === 'spades') return [{ move: { bid: b }, worth: 0 }]; list = list.filter(m => Math.abs(m.bid - b) <= 2); } // in Spades the measured bid beats the imagined one
  if (list.length === 1) return [{ move: list[0], worth: 0 }];
  const sum = list.map(() => 0); let done = 0;
  while (done < tries && (done < 6 || Date.now() - start < ms)) { const w = imagine(v, memory, random); list.forEach((m, k) => { const g = copy(w); apply(g, m); sum[k] += worth(finishRound(g, random), v.seat); }); done++; }
  return list.map((move, k) => ({ move, worth: sum[k] / done })).sort((a, b) => b.worth - a.worth);
}
export function createBot(level = 'medium', { ms } = {}) {
  if (!(level in LEVELS)) throw new Error(`Unknown level: ${level}`); const how = LEVELS[level];
  return (view, random = Math.random) => {
    if (view.legal.length === 1) return view.legal[0];
    if (!how && view.phase === 'play' && (view.kind === 'whist' || view.kind === 'euchre') && random() < 0.18) return view.legal[Math.floor(random() * view.legal.length)]; // everybody slips now and then
    if (!how) return habit({ ...view, hands: view.count.map((c, s) => (s === view.seat ? view.hands[s] : Array(c).fill(0))) }, random);
    return think(view, view.kind === 'spades' && !how.memory ? { ...how, tries: how.tries * 2 } : how, random, ms)[0].move; // with a partner, 14 tries are no better than habits
  };
}
