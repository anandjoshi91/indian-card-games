// Mongoose, an Indian family game. Everybody turns cards over from a closed pile and has to play them wherever they fit:
// on the stacks in the middle (one for each suit, from the ace up to the king) or on another player's open pile (one
// higher or one lower than its top card, any suit). If a card fits nowhere, it goes on your own open pile and your turn
// ends. Put it there although it did fit, and the table shouts "Mongoose!": everybody else gives you a closed card.
//   const g = createMongoose({ players: 4, seed: 42 });   turnOver(g)   put(g, 'middle' | seat)   isDone(g)
import { suitOf, rankOf, randomFrom, shuffle } from './cards.js';

export function createMongoose({ players = 4, seed = Math.floor(Math.random() * 1e9) } = {}) {
  if (!(players >= 2 && players <= 6)) throw new Error('Mongoose needs 2 to 6 players');
  const random = randomFrom(seed), deck = shuffle(Array.from({ length: 52 }, (_, i) => i), random), g = { v: 1, kind: 'mongoose', n: players, seed, closed: Array.from({ length: players }, () => []), open: Array.from({ length: players }, () => []), middle: [0, 0, 0, 0], card: null, turn: Math.floor(random() * players), run: 0, calls: Array(players).fill(0), last: null, winner: null, moves: [] };
  deck.forEach((c, i) => g.closed[(g.turn + i) % players].push(c)); return g;
}
export const isDone = g => g.winner !== null;
export const left = (g, seat) => g.closed[seat].length + g.open[seat].length;
const top = pile => pile[pile.length - 1];
export function placesFor(g, card = g.card) { // where this card fits, the middle first
  if (card === null) return []; const out = g.middle[suitOf(card)] === rankOf(card) ? ['middle'] : [];
  for (let k = 1; k < g.n; k++) { const s = (g.turn + k) % g.n, t = top(g.open[s]); if (t !== undefined && Math.abs(rankOf(t) - rankOf(card)) === 1) out.push(s); }
  return out;
}
export function turnOver(g) { // the next card of the closed pile; an empty one is filled with the open pile, turned over
  if (isDone(g) || g.card !== null) throw new Error('Not now'); const i = g.turn;
  if (!g.closed[i].length) { g.closed[i] = g.open[i].reverse(); g.open[i] = []; }
  g.card = g.closed[i].pop(); g.last = null; g.moves.push('t'); return g.card;
}
export function put(g, where) { // changes g; g.last says what happened: { card, by, to, mongoose, gave }
  if (g.card === null) throw new Error('Turn over a card first'); const i = g.turn, card = g.card, fits = placesFor(g), end = () => { g.turn = (i + 1) % g.n; g.run = 0; };
  if (where !== i && !fits.includes(where)) throw new Error('That doesn’t fit there');
  g.card = null; g.moves.push(where === 'middle' ? 'm' : where); g.last = { card, by: i, to: where, mongoose: false, gave: [] };
  if (where !== i) { if (where === 'middle') g.middle[suitOf(card)]++; else g.open[where].push(card); g.run++; if (!left(g, i)) g.winner = i; return g; }
  g.open[i].push(card);
  if (fits.length) { // Mongoose! A closed card from everybody else, under your own pile; nobody gives away their last card
    g.last.mongoose = true; g.last.missed = fits; g.calls[i]++;
    for (let k = 1; k < g.n; k++) { const s = (i + k) % g.n; if (g.closed[s].length && left(g, s) > 1) { g.closed[i].unshift(g.closed[s].pop()); g.last.gave.push(s); } }
  }
  end(); return g;
}
// A computer player: { easy, medium, hard } overlook a card that fits now and then, more so on somebody's pile than in the middle
export const OVERLOOKS = { easy: 0.2, medium: 0.09, hard: 0.02 };
export function mongooseBot(level = 'medium') {
  const miss = OVERLOOKS[level]; if (miss === undefined) throw new Error(`Unknown level: ${level}`);
  return (g, random = Math.random) => { // where to put the open card
    const fits = placesFor(g), r = random(); if (!fits.length || r < (fits.includes('middle') ? miss / 2 : miss)) return g.turn;
    if (fits[0] === 'middle' && level !== 'hard') return 'middle'; // it's gone for good there
    const rivals = fits.filter(f => f !== 'middle'); return fits[0] === 'middle' ? 'middle' : level === 'easy' ? rivals[0] : rivals.sort((a, b) => left(g, a) - left(g, b))[0]; // give it to whoever is closest to winning
  };
}
export const saveMongoose = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, moves: g.moves });
export function loadMongoose(text) { try { const d = JSON.parse(text), g = createMongoose(d); d.moves.forEach(m => (m === 't' ? turnOver(g) : put(g, m === 'm' ? 'middle' : m))); return g; } catch (e) { return null; } }
