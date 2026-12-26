// Go Fish, the family classic from the USA. Everybody gets 7 cards (5 with four or more players), the rest lie face down in the
// pond. On your turn you ask one player for a rank that you have in your hand. They have to give you all their cards of that
// rank, and you go again. If they have none you "go fish": you take any card out of the pond, and only if it is the rank you
// asked for do you go again. Four cards of a rank are a book and go down at once. Whoever runs out of cards takes five new ones
// from the pond. When all 13 books are made, the player with the most of them wins.
//   const g = createGoFish({ players: 4, seed: 42 });   while (g.phase !== 'over') g.phase === 'fish' ? fish(g, index)
//     : ask(g, ...goFishBot('medium')(goFishView(g, g.turn)));   index: a place in g.pond; g.last says what happened
import { rankOf, randomFrom, shuffle } from './cards.js';

const RANKS13 = Array.from({ length: 13 }, (_, r) => r), copies = (hand, r) => hand.filter(c => rankOf(c) === r);
export const handSize = players => (players < 4 ? 7 : 5), NEW_HAND = 5;
export function createGoFish({ players = 4, seed = Math.floor(Math.random() * 1e9) } = {}) {
  if (!(Number.isInteger(players) && players >= 2 && players <= 6)) throw new Error('Go Fish needs 2 to 6 players');
  const random = randomFrom(seed), pond = shuffle(Array.from({ length: 52 }, (_, c) => c), random), first = Math.floor(random() * players);
  const g = { v: 1, kind: 'gofish', n: players, seed, phase: 'ask', hands: Array.from({ length: players }, () => []), pond, books: Array.from({ length: players }, () => []), turn: first, wish: null, last: null, known: Array.from({ length: players }, () => Array(13).fill(0)), maybe: Array.from({ length: players }, () => Array(13).fill(handSize(players))), moves: [] };
  for (let k = 0; k < handSize(players) * players; k++) g.hands[(first + k) % players].push(pond.pop());
  g.last = { type: 'deal', ...tidy(g, RANKS13.map((_, i) => i).filter(i => i < players)) }; settle(g); return g;
}
// known[seat][rank]: how many cards of a rank everybody knows a player has; maybe[seat][rank]: how many of their other cards could
// be of that rank as well. It is 0 after a "go fish" and grows by one with every card they take that nobody has seen
function tidy(g, seats) { // books go down, and an empty hand is filled again; what happened: { books: [{ by, rank }], filled: [{ by, cards }] }
  const books = [], filled = [];
  for (const i of seats) for (;;) {
    const r = RANKS13.find(x => copies(g.hands[i], x).length === 4);
    if (r !== undefined) { g.hands[i] = g.hands[i].filter(c => rankOf(c) !== r); g.books[i].push(r); books.push({ by: i, rank: r }); g.known.forEach(k => { k[r] = 0; }); g.maybe.forEach(k => { k[r] = 0; }); continue; }
    if (g.hands[i].length || !g.pond.length) break;
    const cards = g.pond.splice(-NEW_HAND); g.hands[i].push(...cards); filled.push({ by: i, cards }); g.known[i].fill(0); g.maybe[i].fill(0); hidden(g, i, cards.length);
  }
  return { books, filled };
}
const out = (g, r) => g.books.some(b => b.includes(r)), hidden = (g, i, n, but) => { g.maybe[i] = g.maybe[i].map((x, r) => (out(g, r) ? 0 : r === but ? x : x + n)); }; // new cards nobody has seen, and not of the rank `but`
function settle(g) { // is it over? otherwise the turn goes past players who are out of cards
  if (g.books.reduce((n, b) => n + b.length, 0) === 13) { g.phase = 'over'; return; } while (!g.hands[g.turn].length) g.turn = (g.turn + 1) % g.n;
}
const pass = g => { g.turn = (g.turn + 1) % g.n; };
export const askable = (g, seat = g.turn) => (g.phase === 'ask' ? { ranks: RANKS13.filter(r => copies(g.hands[seat], r).length), players: g.hands.flatMap((h, i) => (i !== seat && h.length ? [i] : [])) } : { ranks: [], players: [] });
export function ask(g, to, rank) { // changes g; g.last: { type: 'ask', by, to, rank, cards, books, filled }
  if (g.phase !== 'ask') throw new Error('Not now'); const by = g.turn, can = askable(g); if (!can.players.includes(to)) throw new Error('You can’t ask that player'); if (!can.ranks.includes(rank)) throw new Error('You need a card of that rank yourself');
  const cards = copies(g.hands[to], rank), k = g.known; g.moves.push(['a', to, rank]); g.hands[to] = g.hands[to].filter(c => !cards.includes(c)); g.hands[by].push(...cards);
  k[by][rank] = Math.max(k[by][rank], 1) + cards.length; k[to][rank] = 0; g.maybe[to][rank] = 0;
  if (!cards.length && g.pond.length) { g.phase = 'fish'; g.wish = rank; g.last = { type: 'ask', by, to, rank, cards, books: [], filled: [] }; return g; }
  g.last = { type: 'ask', by, to, rank, cards, ...tidy(g, [by, to]) }; if (!cards.length) pass(g); settle(g); return g;
}
export function fish(g, index) { // g.last: { type: 'fish', by, rank, card, index, lucky, books, filled }
  if (g.phase !== 'fish') throw new Error('Not now'); if (!Number.isInteger(index) || index < 0 || index >= g.pond.length) throw new Error('No such card');
  const by = g.turn, rank = g.wish, [card] = g.pond.splice(index, 1), lucky = rankOf(card) === rank; g.moves.push(['f', index]); g.hands[by].push(card); g.wish = null; g.phase = 'ask';
  if (lucky) g.known[by][rank]++; else hidden(g, by, 1, rank);
  g.last = { type: 'fish', by, rank, card, index, lucky, ...tidy(g, [by]) }; if (!lucky) pass(g); settle(g); return g;
}
export const goFishWinners = g => (g.phase === 'over' ? g.books.flatMap((b, i) => (b.length === Math.max(...g.books.map(x => x.length)) ? [i] : [])) : []);
export function goFishView(g, seat) { // only what this player may know
  const { moves, seed, hands, pond, last, ...open } = g; return JSON.parse(JSON.stringify({ ...open, seat, hand: hands[seat], count: hands.map(h => h.length), pond: pond.length }));
}
export const saveGoFish = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, moves: g.moves });
export function loadGoFish(text) { try { const d = JSON.parse(text), g = createGoFish(d); d.moves.forEach(([m, ...x]) => ({ a: ask, f: fish })[m](g, ...x)); return g; } catch (e) { return null; } }

// ---- The computer players ----
// easy: asks anybody for anything it has. medium: remembers a third of what was said. hard: remembers everything, and
// works out how likely the rest is.
export const GO_FISH_LEVELS = { easy: { memory: 0.12, wild: 0.6 }, medium: { memory: 0.3, wild: 0.1 }, hard: { memory: 1, wild: 0 } };
export function goFishOdds(v, to, rank, known = v.known, maybe = v.maybe) { // how likely it is that a player has a card of a rank, from 0 to 1
  if (known[to][rank]) return 1; const free = i => Math.min(maybe[i][rank], Math.max(0, v.count[i] - known[i].reduce((a, b) => a + b, 0)));
  let left = 4 - v.hand.filter(c => rankOf(c) === rank).length, places = v.pond; for (let i = 0; i < v.n; i++) if (i !== v.seat) { left -= known[i][rank]; places += free(i); }
  const mine = free(to); if (!mine) return 0; let miss = 1; for (let k = 0; k < left; k++) miss *= Math.max(0, places - mine - k) / Math.max(1, places - k); return 1 - miss;
}
export function goFishBot(level = 'medium') {
  const how = GO_FISH_LEVELS[level]; if (!how) throw new Error(`Unknown level: ${level}`);
  return (v, random = Math.random) => { // [player, rank]
    const ranks = [...new Set(v.hand.map(rankOf))], players = v.count.flatMap((n, i) => (i !== v.seat && n ? [i] : [])), any = x => x[Math.floor(random() * x.length)]; if (random() < how.wild) return [any(players), any(ranks)];
    const sure = () => how.memory === 1 || random() < how.memory, known = v.known.map(row => row.map(x => (x && !sure() ? 0 : x))), maybe = v.maybe.map((row, i) => row.map(x => (sure() ? x : v.count[i]))); let best = null, top = -1;
    for (const r of ranks) { const have = v.hand.filter(c => rankOf(c) === r).length; for (const p of players) {
      const odds = goFishOdds(v, p, r, known, maybe), full = have + known[p][r] >= 4; // sure cards first, then a book; and don't tell the others about a new rank for nothing
      const x = odds * (1 + have * 0.3) + (full ? 0.5 : 0) - (v.known[v.seat][r] || odds === 1 ? 0 : 0.15) + random() * 0.02; if (x > top) { top = x; best = [p, r]; } } }
    return best;
  };
}
