// Indian Rummy with 13 cards. Two packs and two printed jokers; one card is turned up, and all cards of its rank are jokers too.
// On your turn you take a card, from the closed pile or the open one, and throw one. You win the round with a hand that is all
// sequences and sets, with at least two sequences, one of them pure (without a joker). Then you declare. The others count
// their loose cards: all cards (80 at most) without a pure sequence, all but the pure one without a second sequence. Whoever
// gives up before their first card pays 20 points, later 40. After the last round the lowest score wins.
//   const g = createIndianRummy({ players: 3, seed: 42 });   while (g.phase !== 'over') g.phase === 'round' ? nextRummyRound(g)
//     : rummyPlay(g, rummyBot('medium')(rummyView(g, g.turn)));   g.last says what happened
// A card is 0 to 51 in the first pack, 52 to 103 in the second (c % 52 is its face, as in cards.js), 104 and 105 are the jokers.
import { randomFrom, shuffle } from './cards.js';

export const JOKERS = [104, 105], FIRST_DROP = 20, LATE_DROP = 40, MOST = 80;
const suit = c => Math.floor((c % 52) / 13), rank = c => c % 13;
export const isPrintedJoker = c => c > 103, isRummyJoker = (c, wild) => c > 103 || c % 13 === wild;
export const rummyValue = (c, wild) => (isRummyJoker(c, wild) ? 0 : rank(c) && rank(c) < 9 ? rank(c) + 1 : 10); // ace, 10 and pictures 10
const sum = (cards, wild) => cards.reduce((n, c) => n + rummyValue(c, wild), 0);

// ---- Sequences and sets ----
const inRow = ranks => { const span = r => Math.max(...r) - Math.min(...r); return Math.min(span(ranks), span(ranks.map(r => r || 13))); }; // the ace before the 2 or after the king
export function meldKind(cards, wild) { // 'pure', 'sequence', 'set' or null
  const n = cards.length; if (n < 3) return null; const plain = cards.filter(c => !isRummyJoker(c, wild)), one = l => l.every(c => suit(c) === suit(l[0])) && new Set(l.map(rank)).size === l.length;
  if (!cards.some(isPrintedJoker) && one(cards) && inRow(cards.map(rank)) === n - 1) return 'pure'; if (!plain.length) return null;
  if (one(plain) && n < 14 && inRow(plain.map(rank)) < n) return 'sequence';
  return n < 5 && plain.every(c => rank(c) === rank(plain[0])) && new Set(plain.map(suit)).size === plain.length ? 'set' : null;
}
// The best way to lay a hand out: all melds of 3 to 5 cards (longer ones are two of those), then the cheapest way to cover the hand.
// State: 0 no sequence yet, 1 only with jokers, 2 one pure, 3 a pure one and another. LACK: what a missing sequence is worth
const LACK = [34, 26, 13, 0], NEXT = { set: [0, 1, 2, 3], sequence: [1, 1, 3, 3], pure: [2, 3, 3, 3] }, BIG = 30000;
const cost = new Int16Array(4 << 15), from = new Int32Array(4 << 15);
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; }, wide = m => 31 - Math.clz32(m) - (31 - Math.clz32(m & -m)), spanOf = m => (m & 1 ? Math.min(wide(m), wide((m & ~1) | 1 << 13)) : wide(m)); // the same as inRow, for ranks as bits
function findMelds(h, wild, withLast) { // every subset of 3 to 5 cards that is a meld, by its lowest card: [mask, kind]; the same answers as meldKind, but quick. withLast: only those with the last card
  const n = h.length, end = withLast ? n - 1 : n, out = Array.from({ length: n }, () => []), R = h.map(c => 1 << rank(c)), Q = h.map(c => 1 << suit(c)), J = h.map(c => isRummyJoker(c, wild)), P = h.map(isPrintedJoker);
  const grow = (i, mask, k, plain, ranks, suits, allRanks, allSuits, printed) => { // k cards so far; ranks and suits of those that are no jokers, and of all
    if (k > 2) {
      const row = !plain || (bits(suits) === 1 && bits(ranks) === plain); let kind = null;
      if (!printed && bits(allSuits) === 1 && bits(allRanks) === k && spanOf(allRanks) === k - 1) kind = 'pure'; else if (plain && row && spanOf(ranks) < k) kind = 'sequence'; else if (plain && k < 5 && bits(ranks) === 1 && bits(suits) === plain) kind = 'set'; if (kind) out[31 - Math.clz32(mask & -mask)].push([mask, kind]);
    }
    if (k === 5) return;
    for (let c = i; c < end; c++) { const p = J[c] ? plain : plain + 1, r = J[c] ? ranks : ranks | R[c], q = J[c] ? suits : suits | Q[c]; if (p > 1 && !(bits(q) === 1 ? bits(r) === p && spanOf(r) < 5 : bits(r) === 1 && bits(q) === p)) continue; grow(c + 1, mask | 1 << c, k + 1, p, r, q, allRanks | R[c], allSuits | Q[c], printed || P[c]); }
  };
  if (withLast) grow(0, 1 << end, 1, J[end] ? 0 : 1, J[end] ? 0 : R[end], J[end] ? 0 : Q[end], R[end], Q[end], P[end]); else grow(0, 0, 0, 0, 0, 0, 0, 0, false); return out;
}
const reached = new Uint8Array(1 << 15);
function solve(h, wild, value, melds = findMelds(h, wild), without = -1) { // fills cost[] and from[] for every set of cards that are dealt with; value(card): what it costs loose; without: a card that is thrown
  const n = h.length, full = (1 << n) - 1, v = h.map(value), start = without < 0 ? 0 : 1 << without; cost.fill(BIG, 0, (full + 1) * 4); reached.fill(0, 0, full + 1); cost[start * 4] = 0; reached[start] = 1;
  for (let mask = start; mask < full; mask++) {
    if (!reached[mask]) continue; const i = 31 - Math.clz32(~mask & -~mask), next = mask | 1 << i, list = melds[i];
    for (let s = 0; s < 4; s++) { const at = mask * 4 + s, c = cost[at]; if (c === BIG) continue; const to = next * 4 + s; reached[next] = 1; if (c + v[i] < cost[to]) { cost[to] = c + v[i]; from[to] = at; } for (let k = 0; k < list.length; k++) { const m = list[k][0]; if (m & mask) continue; const t = (mask | m) * 4 + NEXT[list[k][1]][s]; reached[mask | m] = 1; if (c < cost[t]) { cost[t] = c; from[t] = at; } } }
  }
  return [cost[full * 4], cost[full * 4 + 1], cost[full * 4 + 2], cost[full * 4 + 3]];
}
function trace(h, wild, s, without = -1) { // the layout that ended in state s
  const melds = [], loose = [], start = without < 0 ? 0 : 1 << without; let at = ((1 << h.length) - 1) * 4 + s; while (at >> 2 !== start) { const was = from[at], part = (at >> 2) & ~(was >> 2), cards = h.filter((_, i) => part >> i & 1); if (cards.length === 1) loose.push(cards[0]); else melds.push({ kind: meldKind(cards, wild), cards: inOrder(cards, wild) }); at = was; }
  const order = { pure: 0, sequence: 1, set: 2 }; melds.sort((a, b) => order[a.kind] - order[b.kind]); return { melds, loose: loose.reverse() };
}
function inOrder(cards, wild) { // as it lies on the table: jokers stand where a card is missing
  const kind = meldKind(cards, wild), plain = cards.filter(c => kind === 'pure' || !isRummyJoker(c, wild)), jokers = cards.filter(c => !plain.includes(c)); if (kind === 'set') return [...plain.sort((a, b) => suit(a) - suit(b)), ...jokers];
  const low = plain.map(rank), high = low.map(r => r || 13), span = r => Math.max(...r) - Math.min(...r), at = span(low) <= span(high) ? c => rank(c) : c => rank(c) || 13, out = []; plain.sort((a, b) => at(a) - at(b)); plain.forEach((c, i) => { if (i) for (let k = at(plain[i - 1]) + 1; k < at(c); k++) out.push(jokers.shift()); out.push(c); });
  let top = at(plain[plain.length - 1]); while (jokers.length) { if (top < 13) { out.push(jokers.shift()); top++; } else out.unshift(jokers.shift()); } return out;
}
export function rummyLayout(hand, wild) { // how to lay a hand out so that the least is missing: { melds: [{ kind, cards }], loose, valid }
  const c = solve(hand, wild, x => rummyValue(x, wild)).map((x, s) => x + LACK[s]), s = c.indexOf(Math.min(...c)), l = trace(hand, wild, s), jokers = l.loose.filter(x => isRummyJoker(x, wild)); l.loose = l.loose.filter(x => !jokers.includes(x));
  if (s === 3) for (const j of jokers.slice()) { // spare jokers go along with a meld that stays what it has to be
    const pure = l.melds.filter(m => m.kind === 'pure').length, m = l.melds.slice().reverse().find(x => (x.kind !== 'pure' || pure > 1) && meldKind([...x.cards, j], wild)); if (!m) continue; m.cards = inOrder([...m.cards, j], wild); m.kind = meldKind(m.cards, wild); jokers.splice(jokers.indexOf(j), 1);
  }
  l.loose.push(...jokers); return { ...l, valid: s === 3 && !l.loose.length };
}
export function rummyPoints(hand, wild) { // what a hand costs when somebody else has declared
  const all = sum(hand, wild), c = solve(hand, wild, x => rummyValue(x, wild)); if (c[3] < BIG) return Math.min(MOST, c[3]); if (c[2] === BIG) return Math.min(MOST, all);
  let best = 0; findMelds(hand, wild).flat().forEach(([m, k]) => { if (k === 'pure') best = Math.max(best, sum(hand.filter((_, i) => m >> i & 1), wild)); }); return Math.min(MOST, all - best);
}
export const canDeclare = (hand, wild) => hand.length === 14 && solve(hand, wild, c => (isRummyJoker(c, wild) ? 0 : 1))[3] < 2 ? hand.filter((c, i) => hand.indexOf(c) === i && rummyLayout(hand.filter(x => x !== c), wild).valid) : []; // the cards you could put down to finish

// ---- The game ----
export function createIndianRummy({ players = 3, seed = Math.floor(Math.random() * 1e9), rounds = 3 } = {}) {
  if (!(Number.isInteger(players) && players >= 2 && players <= 4)) throw new Error('Indian Rummy needs 2 to 4 players'); if (!(Number.isInteger(rounds) && rounds >= 1 && rounds <= 20)) throw new Error('1 to 20 rounds');
  return deal({ v: 1, kind: 'indianrummy', n: players, seed, rounds, round: 0, phase: 'draw', hands: [], stock: [], open: [], shown: 0, wild: 0, turn: 0, fresh: true, drawn: [], out: [], taken: null, picks: [], mixed: 0, last: null, scores: Array(players).fill(0), results: [], moves: [] });
}
function deal(g) {
  const random = randomFrom(g.seed * 101 + g.round * 7919), pack = shuffle(Array.from({ length: 106 }, (_, c) => c), random), first = (Math.floor(randomFrom(g.seed)() * g.n) + g.round) % g.n; g.hands = Array.from({ length: g.n }, () => []);
  for (let k = 0; k < 13 * g.n; k++) g.hands[(first + k) % g.n].push(pack.pop()); g.shown = pack.splice(pack.findLastIndex ? pack.findLastIndex(c => c < 104) : pack.map(c => c < 104).lastIndexOf(true), 1)[0]; g.wild = rank(g.shown); g.open = [pack.pop()]; g.stock = pack;
  g.phase = 'draw'; g.turn = first; g.fresh = true; g.drawn = Array(g.n).fill(false); g.out = Array(g.n).fill(null); g.taken = null; g.picks = []; g.last = null; return g;
}
export const canTakeOpen = g => g.phase === 'draw' && g.open.length > 0 && (g.fresh || !isRummyJoker(g.open[g.open.length - 1], g.wild)); // a joker only as the very first card
const pass = g => { do g.turn = (g.turn + 1) % g.n; while (g.out[g.turn] !== null); };
function finish(g, winner, kind, card) { // the round is over; whoever dropped pays that, the others their loose cards
  const points = g.hands.map((h, i) => (i === winner ? 0 : g.out[i] !== null ? g.out[i] : rummyPoints(h, g.wild))); g.results.push({ winner, kind, points, dropped: g.out.map(x => x !== null), hands: g.hands.map(h => h.slice()), wild: g.wild, card }); g.scores = g.scores.map((x, i) => x + points[i]); g.phase = g.round + 1 < g.rounds ? 'round' : 'over';
}
export function rummyPlay(g, move) { // { take: 'closed' | 'open' }, { throw: card }, { declare: card } or { drop: true }; changes g
  const i = g.turn, h = g.hands[i]; if (g.phase !== 'draw' && g.phase !== 'throw') throw new Error('Not now');
  if (move.drop) { if (g.phase !== 'draw') throw new Error('You can only drop before you take a card'); g.out[i] = g.drawn[i] ? LATE_DROP : FIRST_DROP; g.moves.push('x'); g.last = { type: 'drop', by: i, points: g.out[i] }; pass(g); if (g.out.filter(x => x === null).length === 1) finish(g, g.turn, 'last'); return g; }
  if (move.take) {
    if (g.phase !== 'draw') throw new Error('You have taken a card'); const open = move.take === 'open'; if (open && !canTakeOpen(g)) throw new Error('You can’t take that card'); if (!open && move.take !== 'closed') throw new Error('No such pile');
    const card = open ? g.open.pop() : g.stock.pop(); h.push(card); g.drawn[i] = true; g.fresh = false; g.taken = open ? card : null; if (open) g.picks.push({ by: i, card }); g.phase = 'throw'; g.moves.push(open ? 'o' : 'c'); g.last = { type: 'take', by: i, open, card }; let mixed = false;
    if (!g.stock.length) { const top = g.open.pop(); g.stock = shuffle(g.open, randomFrom(g.seed * 31 + 7 * ++g.mixed)); g.open = top === undefined ? [] : [top]; mixed = true; } g.last.mixed = mixed; return g; // the open pile becomes the closed one
  }
  const card = move.throw ?? move.declare; if (g.phase !== 'throw' || !h.includes(card)) throw new Error('You don’t have that card'); if (move.throw !== undefined && card === g.taken) throw new Error('You have just taken that card');
  const rest = h.filter(c => c !== card); if (move.declare !== undefined && !rummyLayout(rest, g.wild).valid) throw new Error('That hand isn’t finished');
  g.hands[i] = rest; g.open.push(card); g.taken = null; g.picks = g.picks.filter(p => p.card !== card); g.moves.push(move.throw !== undefined ? card : -1 - card); g.last = { type: move.throw !== undefined ? 'throw' : 'declare', by: i, card }; if (move.throw === undefined) { finish(g, i, 'declare', card); return g; } g.phase = 'draw'; pass(g); return g;
}
export function nextRummyRound(g) { if (g.phase !== 'round') throw new Error('Not now'); g.round++; g.moves.push('n'); return deal(g); }
export const rummyWinners = g => (g.phase === 'over' ? g.scores.flatMap((x, i) => (x === Math.min(...g.scores) ? [i] : [])) : []);
export function rummyView(g, seat) { // only what this player may know
  const { moves, seed, hands, stock, last, ...open } = g; return JSON.parse(JSON.stringify({ ...open, seat, hand: hands[seat], count: hands.map(h => h.length), stock: stock.length, mayTakeOpen: canTakeOpen(g) }));
}
export const saveIndianRummy = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, rounds: g.rounds, moves: g.moves });
export function loadIndianRummy(text) { try { const d = JSON.parse(text), g = createIndianRummy(d); d.moves.forEach(m => (m === 'n' ? nextRummyRound(g) : rummyPlay(g, m === 'x' ? { drop: true } : m === 'c' ? { take: 'closed' } : m === 'o' ? { take: 'open' } : m < 0 ? { declare: -1 - m } : { throw: m }))); return g; } catch (e) { return null; } }

// ---- The computer players ----
// easy: keeps what fits and throws its highest loose card, not always the best one. medium: also keeps cards that nearly fit,
// and gives up a hopeless hand. hard: goes through the cards that may still come, and doesn't feed the next player.
// by: what a loose card counts, so much for being loose and so much of its points. drop: how bad a first hand has to be to give
// up, about one in twelve, and never in a game of one round. All found by playing thousands of rounds; giving up more often
// would save points, but makes dull rounds.
export const RUMMY_LEVELS = { easy: { slip: 0.5 }, medium: { near: true, drop: 95 }, hard: { near: true, ahead: 4, drop: 102, by: [7, 0.2] } };
const valueFor = (how, wild) => { const [a, b] = how.by || [0, 1]; return c => (isRummyJoker(c, wild) ? 0 : a + b * rummyValue(c, wild)); };
function hopes(h, l, wild, value) { // how good the loose cards l go together: every card counts its best neighbour
  let n = 0; for (const c of l) { let best = 0; for (const d of h) { if (d === c || isPrintedJoker(d) || c % 52 === d % 52) continue; const gap = suit(c) === suit(d) ? inRow([rank(c), rank(d)]) : 9; best = Math.max(best, (gap === 1 ? (rank(c) % 12 && rank(d) % 12 ? 0.5 : 0.34) : gap === 2 ? 0.3 : 0) * (l.includes(d) ? 1 : 0.6), rank(c) === rank(d) ? 0.32 : 0); } n += best * value(c); }
  return n;
}
function worth(h, wild, how, melds, without = -1) { // the lower, the closer to a finished hand
  const c = solve(h, wild, valueFor(how, wild), melds, without).map((x, s) => x + LACK[s]), best = Math.min(...c); if (!how.near) return best;
  const rest = without < 0 ? h : h.filter((_, i) => i !== without); return best - hopes(rest, looseOf(h, wild, c.indexOf(best), without).filter(x => !isRummyJoker(x, wild)), wild, valueFor(how, wild));
}
function looseOf(h, wild, s, without = -1) { // only the loose cards of that layout, which is quicker than trace
  const out = [], start = without < 0 ? 0 : 1 << without; let at = ((1 << h.length) - 1) * 4 + s; while (at >> 2 !== start) { const was = from[at], part = (at >> 2) & ~(was >> 2); if (!(part & part - 1)) out.push(h[31 - Math.clz32(part)]); at = was; } return out;
}
function unseen(v) { // how many of every face may still come
  const n = Array(53).fill(2), off = c => { n[c > 103 ? 52 : c % 52]--; }; v.hand.forEach(off); v.open.forEach(off); off(v.shown); v.picks.forEach(p => { if (p.by !== v.seat) off(p.card); }); return n;
}
function ahead(h, wild, left, how) { // the average hand after one more card and the best throw
  let all = 0, total = 0; const value = valueFor(how, wild); const base = findMelds(h, wild); for (let f = 0; f < 53; f++) { if (left[f] <= 0) continue; const c = f === 52 ? 104 : f, x = h.includes(c) ? (f === 52 ? 105 : f + 52) : c, w = [...h, x]; const more = findMelds(w, wild, true), costs = solve(w, wild, value, more.map((x, i) => (base[i] && base[i].length ? (x.length ? base[i].concat(x) : base[i]) : x))); // the throw: the dearest loose card
    let best = BIG; for (let s = 0; s < 4; s++) { if (costs[s] >= BIG) continue; let c2 = costs[s] + LACK[s]; if (c2 - 10 < best) { let most = 0; for (const y of looseOf(w, wild, s)) most = Math.max(most, value(y)); c2 -= most; best = Math.min(best, c2); } } all += best * left[f]; total += left[f]; }
  return total ? all / total : worth(h, wild, {});
}
const uses = (picks, c, wild) => picks.some(p => !isRummyJoker(p, wild) && (rank(p) === rank(c) || (suit(p) === suit(c) && inRow([rank(p), rank(c)]) < 3))); // could the next player want it?
export function rummyBot(level = 'medium') {
  const how = RUMMY_LEVELS[level]; if (!how) throw new Error(`Unknown level: ${level}`);
  return (v, random = Math.random) => {
    const w = v.wild, h = v.hand, score = x => worth(x, w, how), throws = (hand, not) => { const melds = findMelds(hand, w); return hand.flatMap((c, i) => (c !== not && !isRummyJoker(c, w) && hand.findIndex(x => x % 52 === c % 52 && x !== not) === i ? [[worth(hand, w, how, melds, i) - rummyValue(c, w) * 0.01, c]] : [])).sort((a, b) => a[0] - b[0]); };
    if (v.phase === 'draw') {
      const now = score(h), top = v.open[v.open.length - 1]; if (v.rounds > 1 && !v.drawn[v.seat] && now > how.drop) return { drop: true }; if (!v.mayTakeOpen) return { take: 'closed' }; if (isRummyJoker(top, w)) return { take: 'open' };
      const best = throws([...h, top], top)[0]; if (!best) return { take: 'closed' }; if (how.ahead) { const left = unseen(v); return { take: ahead([...h, top].filter(c => c !== best[1]), w, left, how) < ahead(h, w, left, how) - 5 ? 'open' : 'closed' }; } return { take: worth([...h, top].filter(c => c !== best[1]), w, {}) < worth(h, w, {}) - 4 ? 'open' : 'closed' };
    }
    const done = canDeclare(h, w); if (done.length) return { declare: done.sort((a, b) => rummyValue(b, w) - rummyValue(a, w))[0] };
    const list = throws(h, v.taken); if (!list.length) return { throw: h.find(c => c !== v.taken) }; if (how.slip && random() < how.slip) return { throw: list[Math.floor(random() * Math.min(5, list.length))][1] }; if (!how.ahead) return { throw: list[0][1] };
    const left = unseen(v); let next = v.seat; do next = (next + 1) % v.n; while (v.out[next] !== null); const wants = v.picks.filter(p => p.by === next).map(p => p.card);
    return { throw: list.slice(0, how.ahead).map(([x, c]) => [ahead(h.filter(y => y !== c), w, left, how) + x * 2 + (uses(wants, c, w) ? 2 : 0), c]).sort((a, b) => a[0] - b[0])[0][1] };
  };
}
