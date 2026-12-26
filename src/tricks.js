// Trick games: 'judgement' (Kachuful), 'callbreak', 'teendopaanch' (2-3-5) and 'mendikot' from India, and 'ohhell', 'spades', 'whist' and
// 'euchre' from the USA and Britain. The rules, with their sources, are in RULES.md. A game is plain data: JSON.stringify saves it. Seats go round from 0; you decide on
// which side of the table seat 1 sits (at home it's usually the right).
//
//   const g = createGame('callbreak', { seed: 42 });   legalMoves(g)   play(g, move)   viewOf(g, seat)   isOver(g)   winners(g)
//   moves: { bid: 3 }  { trump: 1 }  { pull: 4 } (which card of a closed hand)  { give: card }  { play: card }  { next: true }
//   Euchre: { pass: true }  { order: 'up' or 'alone' }  { call: suit }  { alone: suit }  { discard: card }
//
// After the last trick the game waits with phase 'round' and `result`, until { next: true } deals the next round.
import { suitOf, height, randomFrom, shuffle, sortHand } from './cards.js';

const FULL = Array.from({ length: 52 }, (_, i) => i), SHORT = FULL.filter(c => height(c) >= 7 || c === 6 || c === 19), NINES = FULL.filter(c => height(c) >= 8); // 2-3-5: from the 8 up, and the 7 of spades and hearts
export const GAMES = {
  judgement: { players: 4, options: { players: 4, cards: 7, back: false }, bids: true, exact: true, cycle: [0, 2, 3, 1] }, // kari, chukat, falli, lal
  ohhell: { players: 4, options: { players: 4, cards: 7, back: true }, bids: true, exact: true, turn: true }, // turn: a card turned up makes trumps
  callbreak: { players: 4, options: { rounds: 5 }, bids: true, beat: true },
  teendopaanch: { players: 3, options: { rounds: 6 }, choose: true },
  mendikot: { players: 4, options: { to: 5, trump: 'cut' }, teams: true }, // trump: 'cut' or 'choose'
  spades: { players: 4, options: { to: 500 }, bids: true, teams: true }, // a bid of 0 is a nil
  whist: { players: 4, options: { to: 5 }, teams: true }, // the dealer's last card makes trumps
  euchre: { players: 4, options: { to: 10 }, teams: true }, // 24 cards; the jack of trumps and the other one of its colour are the highest
};
export const quotaOf = (g, seat) => [2, 5, 3][(seat - g.dealer + 3) % 3];
export const partnerOf = seat => (seat + 2) % 4;
// Euchre: the jack of the trumps' colour is a trump too, so there a card's suit and height depend on the trumps
export const isLeft = (kind, c, trump) => kind === 'euchre' && trump !== null && c === (3 - trump) * 13 + 10;
export const suitIn = (kind, c, trump) => (isLeft(kind, c, trump) ? trump : suitOf(c));
export const heightIn = (kind, c, trump) => (isLeft(kind, c, trump) ? 14 : kind === 'euchre' && c === trump * 13 + 10 && trump !== null ? 15 : height(c));

export function createGame(kind, { seed = Math.floor(Math.random() * 1e9), options = {} } = {}) {
  const rule = GAMES[kind]; if (!rule) throw new Error(`Unknown game: ${kind}`);
  const opt = { ...rule.options, ...options }, n = rule.exact ? opt.players : rule.players;
  if (rule.exact && !(n >= 3 && n <= 6 && opt.cards >= 1 && opt.cards * n <= 52)) throw new Error('This game needs 3 to 6 players and enough cards for all');
  const g = { v: 1, kind, n, seed, opt, round: 0, dealer: Math.floor(randomFrom(seed ^ 0x5bd1e995)() * n), phase: '', turn: 0, hands: [], stock: [], trick: [], trump: null, won: [], tens: [], bids: [], scores: Array(n).fill(0), debt: null, queue: [], pulled: null, passed: [], plays: [], voids: [], last: null, result: null, log: [], moves: [] };
  if (rule.teams) g.scores = [0, 0]; if (kind === 'spades') g.bags = [0, 0]; if (rule.turn || kind === 'whist') g.up = null; if (kind === 'euchre') Object.assign(g, { up: null, maker: null, out: null, aside: [], buried: null });
  deal(g); return g;
}
export const sizeOf = (g, round = g.round) => (GAMES[g.kind].exact ? (round < g.opt.cards ? g.opt.cards - round : round - g.opt.cards + 2) : g.kind === 'teendopaanch' ? 10 : g.kind === 'euchre' ? 5 : 13);
export const roundsOf = g => (GAMES[g.kind].exact ? (g.opt.back ? g.opt.cards * 2 - 1 : g.opt.cards) : g.opt.rounds || Infinity);

function deal(g) {
  const { kind, n } = g, size = sizeOf(g), first = (g.dealer + 1) % n; let deck;
  for (let k = 0; ; k++) {
    deck = shuffle(deckOf(kind).slice(), randomFrom(g.seed + g.round * 7919 + k * 104729));
    g.hands = Array.from({ length: n }, (_, s) => deck.slice(s * size, (s + 1) * size));
    if (kind !== 'callbreak' || g.hands.every(h => h.some(c => c < 13))) break; // Call Break: everybody needs a spade, or the cards are dealt again
  }
  g.stock = [];
  g.trick = []; g.won = Array(n).fill(0); g.tens = [0, 0]; g.bids = Array(n).fill(null); g.queue = []; g.pulled = null; g.passed = []; g.plays = []; g.voids = Array.from({ length: n }, () => [false, false, false, false]); g.last = null; g.result = null;
  g.turn = first; g.trump = kind === 'judgement' ? GAMES.judgement.cycle[g.round % 4] : kind === 'callbreak' || kind === 'spades' ? 0 : null;
  if (GAMES[kind].turn) { g.up = deck[n * size] ?? null; g.trump = g.up === null ? null : suitOf(g.up); } // no card left: no trumps
  if (kind === 'teendopaanch' || (kind === 'mendikot' && g.opt.trump === 'choose')) { g.phase = 'trump'; g.stock = g.hands.map(h => h.splice(5)); } else g.phase = GAMES[kind].bids ? 'bid' : 'play';
  if (kind === 'whist') { g.up = g.hands[g.dealer][size - 1]; g.trump = suitOf(g.up); } // it stays in the dealer's hand
  if (kind === 'euchre') { Object.assign(g, { up: deck[20], maker: null, out: null, aside: [], buried: null }); g.phase = 'order'; }
  g.hands.forEach(sortHand);
}
const sortFor = g => g.hands.forEach(h => h.sort((a, b) => { const k = c => { const s = suitIn(g.kind, c, g.trump); return s === g.trump ? -1 : [0, 1, 3, 2][s]; }; return k(a) - k(b) || heightIn(g.kind, b, g.trump) - heightIn(g.kind, a, g.trump); })); // Euchre: trumps first, the bowers with them
function makeTrumps(g, i, suit, alone) { // Euchre: somebody has decided; the partner of a lone player puts the cards away
  g.trump = suit; g.maker = i; if (alone) { g.out = partnerOf(i); g.aside = g.hands[g.out]; g.hands[g.out] = []; }
  if (suit === suitOf(g.up) && g.phase === 'order' && g.out !== g.dealer) { g.hands[g.dealer].push(g.up); g.phase = 'discard'; g.turn = g.dealer; } else begin(g); sortFor(g);
}
const after = (g, i) => { const s = (i + 1) % g.n; return s === g.out ? (s + 1) % g.n : s; }, begin = g => { g.phase = 'play'; g.turn = after(g, g.dealer); };

export function trickWinner(trick, trump, kind = '') {
  const led = suitIn(kind, trick[0].card, trump), worth = c => (suitIn(kind, c, trump) === trump ? 100 : suitIn(kind, c, trump) === led ? 0 : -100) + heightIn(kind, c, trump);
  return trick.reduce((best, p) => (worth(p.card) > worth(best.card) ? p : best)).seat;
}
const best = g => g.trick.find(p => p.seat === trickWinner(g.trick, g.trump, g.kind)).card;
export const beats = (card, top, trump, kind = '') => (suitIn(kind, card, trump) === suitIn(kind, top, trump) ? heightIn(kind, card, trump) > heightIn(kind, top, trump) : suitIn(kind, card, trump) === trump);

export const isBroken = g => g.plays.some(p => suitOf(p.card) === 0); // Spades: may a spade be led?
export function playable(g, hand = g.hands[g.turn]) {
  if (!g.trick.length) { const plain = g.kind === 'spades' && !isBroken(g) ? hand.filter(c => suitOf(c)) : []; return plain.length ? plain : hand.slice(); }
  const of = c => suitIn(g.kind, c, g.trump), led = of(g.trick[0].card), same = hand.filter(c => of(c) === led);
  if (!GAMES[g.kind].beat) return same.length ? same : hand.slice();
  // Call Break: go higher if you can; without the suit, a spade that wins; otherwise anything
  const top = best(g), up = (same.length ? same : hand).filter(c => beats(c, top, g.trump));
  return up.length ? up : same.length ? same : hand.slice();
}
const giveable = g => { const h = g.hands[g.turn].filter(c => c !== g.pulled), ok = h.filter(c => g.hands[g.turn].filter(d => suitOf(d) === suitOf(c)).length >= 3); return ok.length ? ok : h; };

export function legalMoves(g) {
  if (g.phase === 'over') return [];
  if (g.phase === 'round') return [{ next: true }];
  if (g.phase === 'trump') return [0, 1, 2, 3].map(trump => ({ trump }));
  if (g.phase === 'pull') return g.hands[g.queue[0].from].map((_, pull) => ({ pull }));
  if (g.phase === 'give') return giveable(g).map(give => ({ give }));
  if (g.phase === 'play') return playable(g).map(card => ({ play: card }));
  if (g.phase === 'order') return [{ pass: true }, { order: 'up' }, { order: 'alone' }];
  if (g.phase === 'call') { const s = [0, 1, 2, 3].filter(x => x !== suitOf(g.up)); return [...(g.turn === g.dealer ? [] : [{ pass: true }]), ...s.map(call => ({ call })), ...s.map(alone => ({ alone }))]; } // the dealer has to choose
  if (g.phase === 'discard') return g.hands[g.turn].map(discard => ({ discard }));
  const size = sizeOf(g), out = []; // bids
  if (g.kind === 'spades') { for (let bid = 0; bid <= 13; bid++) out.push({ bid }); return out; }
  if (g.kind === 'callbreak') { for (let bid = 1; bid <= 13; bid++) out.push({ bid }); return out; }
  const others = g.bids.reduce((s, b) => s + (b || 0), 0), lastOne = g.bids.filter(b => b !== null).length === g.n - 1;
  for (let bid = 0; bid <= size; bid++) if (!(lastOne && others + bid === size)) out.push({ bid }); // the dealer may not make it come out even
  return out;
}
const same = (a, b) => { const k = Object.keys(a); return k.length === 1 && a[k[0]] === b[k[0]]; };
export const isLegal = (g, m) => !!m && legalMoves(g).some(x => same(x, m));

export function play(g, m) { // changes g
  if (!isLegal(g, m)) throw new Error(`Not allowed now: ${JSON.stringify(m)}`);
  apply(g, m); g.moves.push(m); return g;
}
export function apply(g, m) { // for the computer players' trial games: no checks and no record
  const { n } = g, i = g.turn;
  if (m.next) { g.round++; if (g.kind === 'mendikot') g.dealer = g.result.dealer; else g.dealer = (g.dealer + 1) % n; deal(g); return; }
  if (m.bid !== undefined) { g.bids[i] = m.bid; g.turn = (i + 1) % n; if (g.bids.every(b => b !== null)) { g.phase = 'play'; g.turn = (g.dealer + 1) % n; } return; }
  if (m.trump !== undefined) {
    g.trump = m.trump; g.hands.forEach((h, s) => { h.push(...g.stock[s]); sortHand(h); }); g.stock = []; g.phase = 'play';
    if (g.debt) { // 2-3-5: who won too many tricks last time takes a card from those who won too few
      const order = [1, 2, 0].map(k => (g.dealer + k) % n), from = [0, 2, 1].map(k => (g.dealer + k) % n), left = g.debt.slice();
      order.forEach(by => from.forEach(f => { while (left[by] > 0 && left[f] < 0) { g.queue.push({ by, from: f }); left[by]--; left[f]++; } }));
      if (g.queue.length) { g.phase = 'pull'; g.turn = g.queue[0].by; }
    }
    return;
  }
  if (m.pull !== undefined) { const f = g.queue[0].from, order = shuffle(g.hands[f].map((_, k) => k), randomFrom(g.seed + g.round * 31 + g.passed.length)); const card = g.hands[f].splice(order[m.pull], 1)[0]; g.pulled = card; g.hands[i].push(card); sortHand(g.hands[i]); g.passed.push({ card, from: f, to: i }); g.phase = 'give'; return; }
  if (m.give !== undefined) {
    const f = g.queue.shift().from; g.hands[i].splice(g.hands[i].indexOf(m.give), 1); g.hands[f].push(m.give); sortHand(g.hands[f]); g.passed.push({ card: m.give, from: i, to: f }); g.pulled = null;
    if (g.queue.length) { g.phase = 'pull'; g.turn = g.queue[0].by; } else { g.phase = 'play'; g.turn = (g.dealer + 1) % n; }
    return;
  }
  if (m.pass) { if (i === g.dealer) { g.phase = 'call'; g.turn = (g.dealer + 1) % n; } else g.turn = (i + 1) % n; return; }
  if (m.order) { makeTrumps(g, i, suitOf(g.up), m.order === 'alone'); return; }
  if (m.call !== undefined || m.alone !== undefined) { makeTrumps(g, i, m.call ?? m.alone, m.alone !== undefined); return; }
  if (m.discard !== undefined) { g.hands[i].splice(g.hands[i].indexOf(m.discard), 1); g.buried = m.discard; begin(g); return; }
  const of = x => suitIn(g.kind, x, g.trump), c = m.play, led = g.trick.length ? of(g.trick[0].card) : of(c); g.hands[i].splice(g.hands[i].indexOf(c), 1);
  if (of(c) !== led) { g.voids[i][led] = true; if (g.kind === 'mendikot' && g.trump === null) g.trump = suitOf(c); } // cut hukum: the first card thrown on another suit makes trumps
  g.trick.push({ seat: i, card: c }); g.plays.push({ seat: i, card: c });
  if (g.trick.length < (g.out == null ? n : n - 1)) { g.turn = after(g, i); return; }
  const w = trickWinner(g.trick, g.trump, g.kind); g.won[w]++; if (g.kind === 'mendikot') g.tens[w % 2] += g.trick.filter(p => height(p.card) === 9).length;
  g.last = { trick: g.trick, winner: w }; g.trick = []; g.turn = w;
  if (!g.hands[w].length) finish(g);
}

function finish(g) { // the round is over: points, and whether that was the game
  const { kind, n } = g; let gain;
  if (kind === 'judgement') gain = g.bids.map((b, i) => (g.won[i] === b ? 10 + b : 0));
  else if (kind === 'ohhell') gain = g.bids.map((b, i) => g.won[i] + (g.won[i] === b ? 10 : 0));
  else if (kind === 'callbreak') gain = g.bids.map((b, i) => (g.won[i] < b ? -b : Math.round(b * 10 + (g.won[i] - b)) / 10));
  else if (kind === 'teendopaanch') { gain = g.won.slice(); g.debt = g.won.map((w, i) => w - quotaOf(g, i)); }
  const r = { gain, won: g.won.slice() };
  if (kind === 'spades') Object.assign(r, spadesPoints(g));
  if (kind === 'whist' || kind === 'euchre') { const tricks = [g.won[0] + g.won[2], g.won[1] + g.won[3]]; Object.assign(r, { tricks, ...(kind === 'whist' ? whistPoints(tricks) : euchrePoints(g, tricks)) }); }
  if (kind === 'mendikot') {
    const tricks = [g.won[0] + g.won[2], g.won[1] + g.won[3]], team = g.tens[0] !== g.tens[1] ? (g.tens[0] > g.tens[1] ? 0 : 1) : tricks[0] > tricks[1] ? 0 : 1, all = tricks[team] === 13, kot = g.tens[team] === 4, mine = g.dealer % 2 === team;
    r.gain = [0, 0]; r.gain[team] = all ? 3 : kot ? 2 : 1; Object.assign(r, { team, tens: g.tens.slice(), tricks, how: all ? 'whitewash' : kot ? 'mendikot' : g.tens[0] === g.tens[1] ? 'tricks' : 'tens', dealer: mine ? (g.dealer + 1) % n : all ? partnerOf(g.dealer) : g.dealer }); // the losing side deals
  }
  g.scores = g.scores.map((s, i) => Math.round((s + r.gain[i]) * 10) / 10); g.result = r; g.log.push({ gain: r.gain, bids: g.bids.slice(), won: r.won });
  if (kind === 'spades') { const [a, b] = g.scores, to = g.opt.to; g.phase = a !== b && (Math.max(a, b) >= to || Math.min(a, b) <= -to) ? 'over' : 'round'; return; } // or somebody is hopelessly behind
  g.phase = (GAMES[kind].teams ? Math.max(...g.scores) >= g.opt.to : g.round + 1 >= roundsOf(g)) ? 'over' : 'round';
}
const whistPoints = t => { const team = t[0] > t[1] ? 0 : 1, gain = [0, 0]; gain[team] = t[team] - 6; return { gain, team }; }; // a point for every trick above six
function euchrePoints(g, t) { // the makers need three tricks: 1 point, for all five 2, or 4 alone; if they fail the others get 2
  const m = g.maker % 2, alone = g.out !== null, made = t[m] >= 3, team = made ? m : 1 - m, gain = [0, 0]; gain[team] = !made ? 2 : t[m] < 5 ? 1 : alone ? 4 : 2; return { gain, team, maker: g.maker, alone, made, march: t[m] === 5 };
}
// Spades: 10 points for each trick you bid if the two of you make them, and as many off if you don't. Every trick too many is a
// bag: 1 point, but ten bags cost 100. A nil is 100 points or minus 100; the tricks of a failed one help nobody and are bags.
function spadesPoints(g) {
  const team = t => {
    const two = [t, t + 2], sum = l => l.reduce((n, i) => n + g.won[i], 0), nils = two.filter(i => g.bids[i] === 0), bid = g.bids[t] + g.bids[t + 2], own = sum(two.filter(i => g.bids[i])), made = own >= bid;
    const bags = (bid && made ? own - bid : 0) + sum(nils), contract = made ? bid * 10 : -bid * 10, nil = nils.reduce((n, i) => n + (g.won[i] ? -100 : 100), 0); g.bags[t] += bags; const fine = Math.floor(g.bags[t] / 10) * 100; g.bags[t] %= 10;
    return { bid, own, made, bags, contract, nil, nils: nils.map(seat => ({ seat, made: !g.won[seat] })), fine, gain: contract + nil + bags - fine };
  }, sides = [team(0), team(1)];
  return { gain: sides.map(s => s.gain), sides };
}
export const isOver = g => g.phase === 'over';
export function winners(g) { const top = Math.max(...g.scores), out = []; g.scores.forEach((s, i) => { if (s === top) out.push(i); }); return out; } // seats, or in Mendikot teams: 0 is seats 0 and 2

// What one player may know. Hidden hands are null; `count` says how many cards everybody holds
export function viewOf(g, seat) {
  const { moves, seed, stock, log, aside, buried, ...open } = g, v = JSON.parse(JSON.stringify(open)); if (g.kind === 'euchre') v.buried = seat === g.dealer ? buried : null;
  v.seat = seat; v.count = g.hands.map(h => h.length); v.left = stock.length ? stock[0].length : 0; v.hands = v.hands.map((h, i) => (i === seat ? h : null)); v.passed = v.passed.filter(p => p.from === seat || p.to === seat); if (g.turn !== seat) v.pulled = null;
  v.legal = g.turn === seat ? legalMoves(g) : []; return v;
}
// A game as its number and its moves, and back; null if they don't fit the rules
export const save = g => JSON.stringify({ v: 1, kind: g.kind, seed: g.seed, opt: g.opt, moves: g.moves });
export function load(text) { try { const d = JSON.parse(text), g = createGame(d.kind, { seed: d.seed, options: d.opt }); d.moves.forEach(m => play(g, m)); return g; } catch (e) { return null; } }
export const deckOf = kind => (kind === 'teendopaanch' ? SHORT : kind === 'euchre' ? NINES : FULL);
