// Gulam Chor ("the jack is the thief"), the Indian Old Maid. One jack stays out of the pack, so three are in it. Everybody
// puts down their pairs (two cards of the same rank, any suits). Then the players take turns drawing a hidden card from
// the player before them, and put it down if it makes a pair. Without cards you are safe; whoever is left with the last
// jack is the chor.
// Old Maid is the same game with a queen: createOldMaid(…), or { out: card } for any other card that stays out (g.odd is its rank).
//   const g = createGulamChor({ players: 4, seed: 42 });   putPair(g, seat, a, b) or putAllPairs(g, seat) for everybody,
//   then while (!hasChor(g)) draw(g, index)   index: a place in the hand of sourceOf(g); g.last says what happened
import { rankOf, randomFrom, shuffle } from './cards.js';

export const OUT = 49, JACK = 10, OUT_QUEEN = 50; // the jack of clubs stays out; in Old Maid the queen of clubs
export const createOldMaid = (setup = {}) => createGulamChor({ ...setup, out: OUT_QUEEN });
export function createGulamChor({ players = 4, seed = Math.floor(Math.random() * 1e9), out = OUT } = {}) {
  if (!Number.isInteger(out) || out < 0 || out > 51) throw new Error('No such card');
  if (!(players >= 2 && players <= 8)) throw new Error('Gulam Chor needs 2 to 8 players');
  const random = randomFrom(seed), deck = shuffle(Array.from({ length: 52 }, (_, c) => c).filter(c => c !== out), random), first = Math.floor(random() * players);
  const g = { v: 1, kind: 'gulamchor', n: players, seed, out, odd: rankOf(out), phase: 'pairs', hands: Array.from({ length: players }, () => []), pile: [], safe: [], turn: first, last: null, chor: null, mixed: 0, moves: [] };
  deck.forEach((c, i) => g.hands[(first + i) % players].push(c)); return g;
}
export const hasChor = g => g.chor !== null;
export function pairsIn(hand) { // as many pairs as there are, in the order of the hand; of three equal cards one is left
  const seen = {}, out = []; hand.forEach(c => { const r = rankOf(c); if (seen[r] === undefined) seen[r] = c; else { out.push([seen[r], c]); delete seen[r]; } }); return out;
}
const after = (g, i, step) => { for (let k = 1; k <= g.n; k++) { const s = (i + step * k + g.n * k) % g.n; if (g.hands[s].length) return s; } return i; };
export const sourceOf = g => after(g, g.turn, -1); // the player whose cards g.turn draws from: the last one before them who still has any
const random = g => randomFrom(g.seed * 31 + 7 * ++g.mixed); // for the places of cards, the same again when a game is loaded
function down(g, seat, a, b) { g.hands[seat] = g.hands[seat].filter(c => c !== a && c !== b); g.pile.push([a, b]); }
function settle(g) { // who is safe now, and is there only the last jack left?
  const now = g.hands.map((h, i) => i).filter(i => !g.hands[i].length && !g.safe.includes(i)); g.safe.push(...now);
  if (g.hands.reduce((n, h) => n + h.length, 0) === 1) { g.chor = g.hands.findIndex(h => h.length); g.phase = 'over'; } return now;
}
function start(g) { if (g.hands.some(h => pairsIn(h).length)) return; g.phase = 'draw'; settle(g); if (!g.hands[g.turn].length) g.turn = after(g, g.turn, 1); }
export function putPair(g, seat, a, b) {
  if (g.phase !== 'pairs') throw new Error('Not now'); const h = g.hands[seat]; if (a === b || !h.includes(a) || !h.includes(b)) throw new Error('Not your cards'); if (rankOf(a) !== rankOf(b)) throw new Error('Not a pair');
  down(g, seat, a, b); g.moves.push(['p', seat, a, b]); start(g); return g;
}
export function putAllPairs(g, seat) { if (g.phase !== 'pairs') throw new Error('Not now'); const p = pairsIn(g.hands[seat]); p.forEach(([a, b]) => down(g, seat, a, b)); if (p.length) { g.moves.push(['a', seat]); start(g); } return p; }
export function mixHand(g, seat) { shuffle(g.hands[seat], random(g)); g.moves.push(['m', seat]); return g; } // before somebody draws from it
export function draw(g, index) { // changes g; g.last: { by, from, card, index, pair, safe }
  if (g.phase !== 'draw') throw new Error('Not now'); const by = g.turn, from = sourceOf(g), hand = g.hands[from]; if (!Number.isInteger(index) || index < 0 || index >= hand.length) throw new Error('No such card');
  const [card] = hand.splice(index, 1), mate = g.hands[by].find(c => rankOf(c) === rankOf(card)); g.moves.push(['d', index]);
  if (mate !== undefined) down(g, by, mate, card); else g.hands[by].splice(Math.floor(random(g)() * (g.hands[by].length + 1)), 0, card);
  g.last = { by, from, card, index, pair: mate === undefined ? null : [mate, card], safe: settle(g) }; if (!hasChor(g)) g.turn = after(g, by, 1); return g;
}
export const saveGulamChor = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, ...(g.out === OUT ? {} : { out: g.out }), moves: g.moves });
export function loadGulamChor(text) {
  try { const d = JSON.parse(text), g = createGulamChor(d); d.moves.forEach(([m, ...x]) => ({ p: putPair, a: putAllPairs, m: mixHand, d: draw })[m](g, ...x)); return g; } catch (e) { return null; }
}
