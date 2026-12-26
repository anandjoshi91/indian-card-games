// Rummy, the basic Western game. Two players get 10 cards, three or four 7. On your turn you take a card from the closed or the
// open pile, lay down sets (three or four of a rank) and runs (three or more in a row in one suit, the ace low), add cards to
// anything that lies on the table, and throw one card. Whoever has no cards left wins the round and gets the points of all
// cards the others still hold, twice if they had laid nothing down before ("going rummy"). The first to reach the target wins.
//   const g = createRummy({ players: 3, seed: 42, target: 100 });   while (g.phase !== 'over') g.phase === 'round' ? nextDeal(g)
//     : playRummy(g, westernBot('medium')(westernView(g, g.turn)));   g.last says what happened
import { rankOf, suitOf, randomFrom, shuffle } from './cards.js';

export const cardPoints = c => Math.min(rankOf(c) + 1, 10), handPoints = hand => hand.reduce((n, c) => n + cardPoints(c), 0), MOST_TURNOVERS = 3;
export function setOrRun(cards) { // 'set', 'run' or null
  const n = cards.length; if (n < 3) return null; if (n < 5 && cards.every(c => rankOf(c) === rankOf(cards[0])) && new Set(cards).size === n) return 'set';
  const r = cards.map(rankOf).sort((a, b) => a - b); return cards.every(c => suitOf(c) === suitOf(cards[0])) && r.every((x, i) => !i || x === r[i - 1] + 1) ? 'run' : null;
}
export const fitsOn = (melds, card) => melds.flatMap((m, i) => (setOrRun([...m.cards, card]) ? [i] : [])); // the places on the table where a card can be added
function inHand(hand) { // all sets and runs in a hand
  const out = [], has = new Set(hand); for (let r = 0; r < 13; r++) { const s = hand.filter(c => rankOf(c) === r); if (s.length > 2) out.push(s); if (s.length === 4) s.forEach(x => out.push(s.filter(c => c !== x))); }
  hand.forEach(c => { const run = [c]; while (rankOf(run[run.length - 1]) < 12 && has.has(run[run.length - 1] + 1)) { run.push(run[run.length - 1] + 1); if (run.length > 2) out.push(run.slice()); } }); return out;
}
export function bestMelds(hand, value = cardPoints) { // the sets and runs that leave the fewest points loose: { melds, loose }
  const all = inHand(hand); let best = null, top = -1; const go = (i, used, picked, sum) => { if (sum > top) { top = sum; best = picked; } for (let k = i; k < all.length; k++) if (!all[k].some(c => used.has(c))) go(k + 1, new Set([...used, ...all[k]]), [...picked, all[k]], sum + all[k].reduce((n, c) => n + value(c) + 0.01, 0)); }; go(0, new Set(), [], 0);
  const flat = new Set(best.flat()); return { melds: best.map(m => m.slice().sort((a, b) => a - b)), loose: hand.filter(c => !flat.has(c)) };
}

export function createRummy({ players = 3, seed = Math.floor(Math.random() * 1e9), target = 100 } = {}) { // target 0: a single round
  if (!(Number.isInteger(players) && players >= 2 && players <= 4)) throw new Error('Rummy needs 2 to 4 players'); if (!(Number.isInteger(target) && target >= 0 && target <= 1000)) throw new Error('No such target');
  return deal({ v: 1, kind: 'rummy', n: players, seed, target, round: 0, phase: 'draw', hands: [], stock: [], open: [], melds: [], turn: 0, taken: null, laid: [], before: false, picks: [], turnovers: 0, last: null, scores: Array(players).fill(0), results: [], moves: [] });
}
function deal(g) {
  const pack = shuffle(Array.from({ length: 52 }, (_, c) => c), randomFrom(g.seed * 101 + g.round * 7919)), first = (Math.floor(randomFrom(g.seed)() * g.n) + g.round) % g.n; g.hands = Array.from({ length: g.n }, () => []);
  for (let k = 0; k < (g.n === 2 ? 10 : 7) * g.n; k++) g.hands[(first + k) % g.n].push(pack.pop()); g.open = [pack.pop()]; g.stock = pack; Object.assign(g, { melds: [], turn: first, phase: 'draw', taken: null, laid: Array(g.n).fill(false), before: false, picks: [], turnovers: 0, last: null }); return g;
}
function finish(g, winner) { // winner -1: the piles ran out too often, and the lowest hand gets the difference to each of the others
  const left = g.hands.map(handPoints), low = Math.min(...left), kind = winner < 0 ? 'blocked' : g.before ? 'out' : 'rummy', got = winner < 0 ? (left.filter(x => x === low).length > 1 ? null : left.indexOf(low)) : winner, points = got === null ? 0 : kind === 'blocked' ? left.reduce((n, x) => n + x - low, 0) : left.reduce((n, x) => n + x, 0) * (kind === 'rummy' ? 2 : 1);
  if (got !== null) g.scores = g.scores.map((x, i) => (i === got ? x + points : x)); g.results.push({ winner: got, kind, points, left, hands: g.hands.map(h => h.slice()) }); const top = Math.max(...g.scores); g.phase = !g.target || (top >= g.target && g.scores.filter(x => x === top).length === 1) ? 'over' : 'round';
}
export function playRummy(g, move) { // { take: 'closed' | 'open' }, { lay: [cards] }, { add: card, to: place }, { throw: card }; changes g
  const i = g.turn, h = g.hands[i]; if (g.phase !== 'draw' && g.phase !== 'play') throw new Error('Not now');
  if (move.take) {
    if (g.phase !== 'draw') throw new Error('You have taken a card'); const open = move.take === 'open'; if (!open && move.take !== 'closed') throw new Error('No such pile'); if (open && !g.open.length) throw new Error('No open card'); g.before = g.laid[i];
    let mixed = false; if (!open && !g.stock.length) { const top = g.open.pop(); g.stock = shuffle(g.open, randomFrom(g.seed * 31 + g.round * 13 + 7 * ++g.turnovers)); g.open = [top]; mixed = true; }
    const card = open ? g.open.pop() : g.stock.pop(); h.push(card); g.taken = open ? card : null; if (open) g.picks.push({ by: i, card }); g.phase = 'play'; g.moves.push(open ? 'o' : 'c'); g.last = { type: 'take', by: i, open, card, mixed }; return g;
  }
  if (g.phase !== 'play') throw new Error('First take a card');
  if (move.lay) { const c = move.lay; if (new Set(c).size !== c.length || !c.every(x => h.includes(x))) throw new Error('Not your cards'); const kind = setOrRun(c); if (!kind) throw new Error('That is no set and no run'); g.hands[i] = h.filter(x => !c.includes(x)); g.melds.push({ by: i, kind, cards: c.slice().sort((a, b) => a - b) }); g.laid[i] = true; g.moves.push(c.slice()); g.last = { type: 'lay', by: i, cards: c.slice(), to: g.melds.length - 1 }; } else if (move.add !== undefined) {
    if (!h.includes(move.add)) throw new Error('Not your card'); if (!fitsOn(g.melds, move.add).includes(move.to)) throw new Error('It doesn’t fit there'); g.hands[i] = h.filter(x => x !== move.add); const m = g.melds[move.to]; m.cards = [...m.cards, move.add].sort((a, b) => a - b); g.laid[i] = true; g.moves.push([move.add, move.to]); g.last = { type: 'add', by: i, card: move.add, to: move.to };
  } else {
    const c = move.throw; if (!h.includes(c)) throw new Error('Not your card'); if (c === g.taken && h.length > 1) throw new Error('You have just taken that card'); g.hands[i] = h.filter(x => x !== c); g.open.push(c); g.picks = g.picks.filter(p => p.card !== c); g.moves.push(c); g.last = { type: 'throw', by: i, card: c }; g.taken = null; if (!g.hands[i].length) { finish(g, i); return g; }
    if (!g.stock.length && g.turnovers >= MOST_TURNOVERS) { finish(g, -1); return g; } g.phase = 'draw'; g.turn = (i + 1) % g.n; return g;
  }
  g.picks = g.picks.filter(p => g.hands[p.by].includes(p.card)); if (!g.hands[i].length) finish(g, i); return g;
}
export function nextDeal(g) { if (g.phase !== 'round') throw new Error('Not now'); g.round++; g.moves.push('n'); return deal(g); }
export const westernWinners = g => (g.phase === 'over' ? g.scores.flatMap((x, i) => (x === Math.max(...g.scores) ? [i] : [])) : []);
export function westernView(g, seat) { const { moves, seed, hands, stock, last, ...open } = g; return JSON.parse(JSON.stringify({ ...open, seat, hand: hands[seat], count: hands.map(h => h.length), stock: stock.length })); } // only what this player may know
export const saveRummy = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, target: g.target, moves: g.moves });
export function loadRummy(text) { // a move of two numbers adds a card, of three or more lays them down
  try { const d = JSON.parse(text), g = createRummy(d); d.moves.forEach(m => (m === 'n' ? nextDeal(g) : playRummy(g, m === 'c' ? { take: 'closed' } : m === 'o' ? { take: 'open' } : Array.isArray(m) ? (m.length === 2 ? { add: m[0], to: m[1] } : { lay: m }) : { throw: m }))); return g; } catch (e) { return null; }
}

// ---- The computer players ----
// easy: throws its highest loose card, and overlooks some that fit on the table. medium: keeps cards that may still find a
// partner, and seldom slips. hard: counts which partners can still come, and doesn't throw what the next player collects or can add.
export const WESTERN_LEVELS = { easy: { miss: 0.5, slip: 0.35 }, medium: { near: 1, miss: 0.2, slip: 0.12 }, hard: { near: 1, count: true } };
export function westernBot(level = 'medium') {
  const how = WESTERN_LEVELS[level]; if (!how) throw new Error(`Unknown level: ${level}`);
  return (v, random = Math.random) => {
    const h = v.hand, gone = new Set([...h, ...v.open, ...v.melds.flatMap(m => m.cards), ...v.picks.filter(p => p.by !== v.seat).map(p => p.card)]);
    const hope = (c, l) => { // how likely a loose card finds partners: the cards that would complete a set or run with one it already has
      let n = 0; const can = x => (how.count ? !gone.has(x) : true); for (const d of l) { if (d === c) continue; if (rankOf(d) === rankOf(c)) { for (let s = 0; s < 4; s++) { const x = s * 13 + rankOf(c); if (x !== c && x !== d && !h.includes(x) && can(x)) n += 1; } } else if (suitOf(d) === suitOf(c) && Math.abs(d - c) < 3) { const lo = Math.min(c, d), hi = Math.max(c, d); if (hi - lo === 2) { if (can(lo + 1)) n += 1; } else { if (rankOf(lo) > 0 && can(lo - 1)) n += 1; if (rankOf(hi) < 12 && can(hi + 1)) n += 1; } } } return n; };
    const loose = hand => bestMelds(hand).loose.filter(c => !fitsOn(v.melds, c).length);
    if (v.phase === 'draw') {
      const top = v.open[v.open.length - 1]; if (top === undefined) return { take: 'closed' }; if (fitsOn(v.melds, top).length && random() >= (how.miss || 0) && h.length > 1) return { take: 'open' };
      const now = bestMelds(h).loose.length, then = bestMelds([...h, top]); return { take: then.loose.length < now + 1 && then.melds.flat().includes(top) ? 'open' : 'closed' };
    }
    const b = bestMelds(h); if (b.melds.length) return { lay: b.melds[0] }; for (const c of h) { const to = fitsOn(v.melds, c); if (to.length && random() >= (how.miss || 0)) return { add: c, to: to[0] }; }
    const may = h.filter(c => c !== v.taken || h.length === 1); if (how.slip && random() < how.slip) return { throw: may[Math.floor(random() * may.length)] }; const next = (v.seat + 1) % v.n, wants = v.picks.filter(p => p.by === next).map(p => p.card), rest = loose(h);
    const score = c => cardPoints(c) * (how.count ? 0.2 : how.near ? 0.55 : 1) - (how.near ? hope(c, rest) * 2.2 : 0) - (how.count ? (fitsOn(v.melds, c).length ? 2 : 0) + (wants.some(w => rankOf(w) === rankOf(c) || (suitOf(w) === suitOf(c) && Math.abs(w - c) < 3)) ? 2 : 0) : 0);
    return { throw: may.slice().sort((x, y) => score(y) - score(x))[0] };
  };
}
