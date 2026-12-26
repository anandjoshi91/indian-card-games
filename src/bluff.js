// Bluff, also Cheat or I Doubt It. All cards are dealt. You put cards face down on the pile and say what they are, true or not.
// Anybody may doubt you: then your cards are turned over, and whoever was wrong takes the whole pile. The first without cards wins.
// rule 'same' (Bluff, as in India): the leader names any rank, the others add cards "of that rank" or pass. When everybody else has
//   passed, the pile is put aside and the last one who played leads again. After a doubt, whoever was right leads.
// rule 'up' (Cheat): the rank moves on with every turn, played or passed: aces, 2s, 3s … kings, aces.
//   const g = createBluff({ players: 4, seed: 42, rule: 'same' });   while (g.phase !== 'over') playBluff(g, bluffBot('medium')(bluffView(g)));
// After cards are played the others are asked one after the other, the next player last: { doubt: true } or { trust: true }.
import { rankOf, randomFrom, shuffle } from './cards.js';

export const MOST_CARDS = 4;
export function createBluff({ players = 4, seed = Math.floor(Math.random() * 1e9), rule = 'same' } = {}) {
  if (!(Number.isInteger(players) && players >= 2 && players <= 6)) throw new Error('Bluff needs 2 to 6 players'); if (rule !== 'same' && rule !== 'up') throw new Error('No such rule');
  const random = randomFrom(seed), pack = shuffle(Array.from({ length: 52 }, (_, c) => c), random), first = Math.floor(random() * players), g = { v: 1, kind: 'bluff', n: players, seed, rule, phase: 'play', turn: first, hands: Array.from({ length: players }, () => []), pile: [], aside: 0, rank: rule === 'up' ? 0 : null, asked: null, passed: 0, last: null, seen: [], winner: null, moves: [] };
  pack.forEach((c, i) => g.hands[(first + i) % players].push(c)); g.hands.forEach(h => h.sort((a, b) => rankOf(a) - rankOf(b) || a - b)); return g;
}
export const isLeading = g => g.phase === 'play' && g.rule === 'same' && !g.pile.length;
export const mayPass = g => g.phase === 'play' && (g.rule === 'up' || g.pile.length > 0);
export const actor = g => (g.phase === 'doubt' ? g.asked : g.turn); // who has to do something now
const next = (g, i) => (i + 1) % g.n, top = g => g.pile[g.pile.length - 1];
export function playBluff(g, move) { // { play: [cards], as: rank } (as only for the leader), { pass: true }, { doubt: true }, { trust: true }; g.last says what happened
  if (g.phase === 'over') throw new Error('Not now');
  if (g.phase === 'doubt') {
    const i = g.asked, by = top(g).by; if (move.trust) { g.moves.push('t'); g.last = { type: 'trust', by: i }; if (i !== next(g, by)) { g.asked = next(g, i) === by ? next(g, by) : next(g, i); return g; } g.asked = null; if (!g.hands[by].length) { g.winner = by; g.phase = 'over'; } else g.phase = 'play'; return g; }
    if (!move.doubt) throw new Error('Doubt or trust?'); const p = top(g), lie = p.cards.some(c => rankOf(c) !== p.rank), taker = lie ? by : i, all = g.pile.flatMap(x => x.cards); g.moves.push('d'); g.hands[taker].push(...all); g.hands[taker].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
    g.last = { type: 'doubt', by: i, whom: by, lie, cards: p.cards.slice(), rank: p.rank, taker, count: all.length, pile: g.pile }; g.seen.push({ taker, open: p.cards.slice(), plays: g.pile.map(x => ({ by: x.by, cards: x.cards.slice() })) }); if (g.seen.length > 12) g.seen.shift(); g.pile = []; g.asked = null; g.passed = 0; g.phase = 'play';
    if (!g.hands[by].length) { g.winner = by; g.phase = 'over'; return g; } if (g.rule === 'same') { g.rank = null; g.turn = lie ? i : by; } return g; // with rule 'up' it is the turn of the player after the one who played
  }
  const i = g.turn; if (move.pass) { if (!mayPass(g)) throw new Error('You have to play'); g.moves.push('p'); g.passed++; g.last = { type: 'pass', by: i, end: false }; g.turn = next(g, i); if (g.rule === 'up') { g.rank = (g.rank + 1) % 13; return g; } if (g.turn === top(g).by) { g.last.end = true; g.last.count = g.pile.reduce((n, p) => n + p.cards.length, 0); g.aside += g.last.count; g.pile = []; g.rank = null; g.passed = 0; } return g; }
  const c = move.play; if (!Array.isArray(c) || !c.length || c.length > MOST_CARDS || new Set(c).size !== c.length || !c.every(x => g.hands[i].includes(x))) throw new Error('One to four of your own cards'); if (isLeading(g)) { if (!Number.isInteger(move.as) || move.as < 0 || move.as > 12) throw new Error('Say a rank'); g.rank = move.as; } const lead = isLeading(g), rank = g.rank;
  const gone = x => rankOf(x) !== rank; g.seen.forEach(s => { if (s.taker === i) { s.open = s.open.filter(gone); s.plays.forEach(p => { p.cards = p.cards.filter(gone); }); } }); // what they say they play, they no longer have
  g.hands[i] = g.hands[i].filter(x => !c.includes(x)); g.pile.push({ by: i, rank, cards: c.slice() }); g.passed = 0; g.moves.push(lead ? [rank, ...c] : ['', ...c]); g.last = { type: 'play', by: i, count: c.length, rank, lead }; g.turn = next(g, i); if (g.rule === 'up') g.rank = (rank + 1) % 13; g.phase = 'doubt'; g.asked = g.n > 2 ? next(g, next(g, i)) : next(g, i); return g;
}
export function bluffView(g, seat = actor(g)) { // only what this player may know: their own cards, how many the others have, and cards that were turned over or that they put on a pile themselves
  const { moves, seed, hands, pile, last, seen, ...open } = g, known = Array.from({ length: g.n }, () => []);
  seen.forEach(s => { [...s.open, ...s.plays.filter(p => p.by === seat).flatMap(p => p.cards)].forEach(c => { if (s.taker !== seat && !known[s.taker].includes(c)) { known.forEach(k => { const x = k.indexOf(c); if (x >= 0) k.splice(x, 1); }); known[s.taker].push(c); } }); });
  return JSON.parse(JSON.stringify({ ...open, seat, hand: hands[seat], count: hands.map(h => h.length), known: known.map(k => k.filter(c => !hands[seat].includes(c))), pile: pile.map(p => ({ by: p.by, rank: p.rank, count: p.cards.length, ...(p.by === seat && { cards: p.cards }) })), leading: isLeading(g), mayPass: mayPass(g) }));
}
export const saveBluff = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, rule: g.rule, moves: g.moves });
export function loadBluff(text) { try { const d = JSON.parse(text), g = createBluff(d); d.moves.forEach(m => playBluff(g, m === 't' ? { trust: true } : m === 'd' ? { doubt: true } : m === 'p' ? { pass: true } : { play: m.slice(1), as: m[0] === '' ? undefined : m[0] })); return g; } catch (e) { return null; } }

// ---- The computer players ----
// easy: doubts by feeling. medium: works out how likely a claim is from its own cards. hard: also remembers who took which cards.
export const BLUFF_LEVELS = { // bold: how often a bluff, at: how sure to be before doubting, feel: how much that wavers. Measured: bluffing pays with one rank, honesty when the ranks move on
  easy: { same: { bold: 0.5, at: 0.68, feel: 0.3 }, up: { bold: 0.6, at: 0.68, feel: 0.3 } },
  medium: { same: { bold: 0.85, at: 0.57, feel: 0.1 }, up: { bold: 0.4, at: 0.8, feel: 0.08 } },
  hard: { same: { bold: 1.2, at: 0.5, feel: 0.02, memory: true }, up: { bold: 0.2, at: 0.9, feel: 0.02, memory: true } },
};
export function lieOdds(v, memory = true) { // how likely the last claim is a lie, from 0 to 1
  const p = v.pile[v.pile.length - 1], of = l => l.filter(c => rankOf(c) === p.rank).length, before = v.pile.slice(0, -1), mine = of(v.hand) + of(before.flatMap(x => x.cards || [])), elsewhere = memory ? v.known.reduce((n, k, i) => n + (i === p.by ? 0 : of(k)), 0) : 0, his = memory ? of(v.known[p.by]) : 0, left = 4 - mine - elsewhere; if (p.count > left) return 1; if (his >= p.count) return 0.04;
  if (v.rule === 'same' && !before.length) return p.count === left ? 0.35 : 0.12; // the leader says what there is most of
  const hand = v.count[p.by] + p.count - his, pool = 52 - v.hand.length - before.flatMap(x => x.cards || []).length - his, free = left - his, choose = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r *= (n - i) / (i + 1); return r; }, exactly = k => { const x = choose(free, k) * choose(pool - free, hand - k) / choose(pool, hand); return Number.isFinite(x) ? x : 0.3; };
  const claimed = before.reduce((n, x) => n + (x.rank === p.rank && !x.cards ? x.count : 0), 0), fits = claimed <= left - p.count ? 1 : 0.45; // the others have said they had some of them too
  const lie = exactly(0) * (v.rule === 'up' ? 0.5 : 0.35) * [0, 0.9, 0.3, 0.12, 0.08][p.count], truth = exactly(p.count - his) * fits; return Math.min(0.97, Math.max(0.03, lie / (lie + truth))); // liars slip in one card, seldom more; and without the rank you may also pass
}
export function bluffBot(level = 'medium') {
  const levels = BLUFF_LEVELS[level]; if (!levels) throw new Error(`Unknown level: ${level}`);
  return (v, random = Math.random) => {
    const how = levels[v.rule];
    if (v.phase === 'doubt') {
      const p = v.pile[v.pile.length - 1], size = v.pile.reduce((n, x) => n + x.count, 0), odds = lieOdds(v, !!how.memory) + (random() - 0.5) * how.feel * 2, out = !v.count[p.by], near = v.count[p.by] < 3, isNext = v.seat === (p.by + 1) % v.n;
      if (out) return odds > (isNext ? 0.05 : 0.5) ? { doubt: true } : { trust: true }; // if it's true the game is over anyway
      return odds > how.at - (near ? 0.1 : 0) + Math.min(0.1, size * 0.004) ? { doubt: true } : { trust: true };
    }
    const h = v.hand, by = r => h.filter(c => rankOf(c) === r), counts = Array.from({ length: 13 }, (_, r) => by(r).length), junk = not => h.filter(c => rankOf(c) !== not).sort((a, b) => (v.rule === 'up' ? (rankOf(b) - not + 13) % 13 - (rankOf(a) - not + 13) % 13 : counts[rankOf(a)] - counts[rankOf(b)]) || a - b); // what to get rid of first
    if (v.leading) { const best = Math.max(...counts), rank = counts.indexOf(best), true4 = by(rank); if (h.length <= MOST_CARDS && best === h.length) return { play: h.slice(), as: rank }; if (best < 4 && random() < how.bold * 0.45) return { play: [...true4, junk(rank)[0]].filter(c => c !== undefined).slice(0, MOST_CARDS), as: rank }; return { play: true4, as: rank }; }
    const mine = by(v.rank); if (mine.length) { const more = mine.length < 3 && random() < how.bold * 0.3 && h.length > mine.length ? [junk(v.rank)[0]] : []; return { play: [...mine, ...more] }; }
    if (v.rule === 'up') return h.length > 1 && random() < how.bold * (v.pile.length < 2 ? 0.75 : 0.45) ? { play: [junk(v.rank)[0]] } : { pass: true }; { const said = v.pile.reduce((n, x) => n + x.count, 0); return random() < how.bold * (said < 3 ? 0.75 : said < 5 ? 0.4 : 0.12) ? { play: [junk(v.rank)[0]] } : { pass: true }; }
  };
}
