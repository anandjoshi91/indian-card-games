// Badam Saat ("the seven of hearts", also Badam Satti, Sevens, Fan Tan). All cards are dealt. Whoever holds the 7 of hearts
// starts with it. Every suit is laid out from its 7, down to the ace and up to the king, one card at a time, and only the 7
// opens a suit. If you can play you have to, if not you pass. A round ends when somebody has no cards left; the others
// count theirs (ace 1 … jack 11, queen 12, king 13). After the last round the lowest score wins.
// Sevens, as played in the West: createSevens(…). The 7 of diamonds starts, and jacks, queens and kings count 10 (opener, faces).
//   const g = createBadamSaat({ seed: 42 });   while (g.phase !== 'over') g.phase === 'round' ? nextRound(g)
//     : canPlay(g).length ? playCard(g, badamBot('medium')(badamView(g, g.turn))) : pass(g);
import { rankOf, suitOf, randomFrom, shuffle } from './cards.js';

export const SEVEN = 6, OPENER = 13 + SEVEN; // the 7 of hearts
export const pointsIn = (hand, faces = 13) => hand.reduce((n, c) => n + Math.min(rankOf(c) + 1, faces), 0); // faces: the most a card counts
export const createSevens = (setup = {}) => createBadamSaat({ ...setup, opener: 26 + SEVEN, faces: 10 });
export function createBadamSaat({ players = 4, seed = Math.floor(Math.random() * 1e9), rounds = 5, opener = OPENER, faces = 13 } = {}) {
  if (!(rankOf(opener) === SEVEN && opener >= 0 && opener < 52)) throw new Error('A 7 has to start'); if (faces !== 10 && faces !== 13) throw new Error('Picture cards count 10, or 11 to 13');
  if (!(players >= 3 && players <= 8)) throw new Error('Badam Saat needs 3 to 8 players'); if (!(rounds >= 1 && rounds <= 20)) throw new Error('1 to 20 rounds');
  return deal({ v: 1, kind: 'badamsaat', n: players, seed, rounds, opener, faces, round: 0, phase: 'play', hands: [], rows: [], turn: 0, lacks: [], last: null, scores: Array(players).fill(0), results: [], moves: [] });
}
function deal(g) {
  const random = randomFrom(g.seed * 101 + g.round * 7919), deck = shuffle(Array.from({ length: 52 }, (_, i) => i), random), first = Math.floor(random() * g.n); g.hands = Array.from({ length: g.n }, () => []);
  deck.forEach((c, i) => g.hands[(first + i) % g.n].push(c)); g.hands.forEach(h => h.sort((a, b) => a - b)); g.rows = [null, null, null, null]; g.lacks = Array.from({ length: g.n }, () => []); g.phase = 'play'; g.last = null; g.turn = g.hands.findIndex(h => h.includes(g.opener)); return g;
}
export function openPlaces(rows, opener = OPENER) { // the cards that fit now, whoever has them; a row is [lowest, highest] rank, or null before its 7
  if (!rows[suitOf(opener)]) return [opener]; return rows.flatMap((r, s) => (r ? [r[0] - 1, r[1] + 1].filter(k => k >= 0 && k < 13) : [SEVEN]).map(k => s * 13 + k));
}
export const canPlay = (g, seat = g.turn) => (g.phase === 'play' ? openPlaces(g.rows, g.opener).filter(c => g.hands[seat].includes(c)) : []);
export function playCard(g, card) {
  if (g.phase !== 'play') throw new Error('Not now'); if (!canPlay(g).includes(card)) throw new Error('That card doesn’t fit'); const i = g.turn, s = suitOf(card), r = rankOf(card);
  g.hands[i] = g.hands[i].filter(c => c !== card); g.rows[s] = g.rows[s] ? [Math.min(g.rows[s][0], r), Math.max(g.rows[s][1], r)] : [r, r]; g.last = { by: i, card }; g.moves.push(card);
  if (!g.hands[i].length) { const points = g.hands.map(h => pointsIn(h, g.faces)); g.results.push({ winner: i, points, left: g.hands.map(h => h.slice()) }); g.scores = g.scores.map((x, k) => x + points[k]); g.phase = g.round + 1 < g.rounds ? 'round' : 'over'; } else g.turn = (i + 1) % g.n;
  return g;
}
export function pass(g) { // only without a card that fits, and then everybody knows which ones you don't have
  if (g.phase !== 'play') throw new Error('Not now'); if (canPlay(g).length) throw new Error('You can play, so you have to'); const i = g.turn; openPlaces(g.rows, g.opener).forEach(c => { if (!g.lacks[i].includes(c)) g.lacks[i].push(c); }); g.last = { by: i, card: null }; g.moves.push('p'); g.turn = (i + 1) % g.n; return g;
}
export function nextRound(g) { if (g.phase !== 'round') throw new Error('Not now'); g.round++; g.moves.push('n'); return deal(g); }
export const badamWinners = g => (g.phase === 'over' ? g.scores.flatMap((x, i) => (x === Math.min(...g.scores) ? [i] : [])) : []);
export function badamView(g, seat) { const { moves, seed, hands, ...open } = g; return { ...open, seat, hand: hands[seat].slice(), count: hands.map(h => h.length) }; } // only what this player may know
export const saveBadamSaat = g => JSON.stringify({ v: 1, players: g.n, seed: g.seed, rounds: g.rounds, ...(g.opener !== OPENER && { opener: g.opener }), ...(g.faces !== 13 && { faces: g.faces }), moves: g.moves });
export function loadBadamSaat(text) { try { const d = JSON.parse(text), g = createBadamSaat(d); d.moves.forEach(m => (m === 'p' ? pass(g) : m === 'n' ? nextRound(g) : playCard(g, m))); return g; } catch (e) { return null; } }

// ---- The computer players ----
// easy: any card that fits, high ones first now and then. medium: by habit: open what helps your own hand, hold back what only
// helps the others. hard: imagines the hidden cards again and again, plays every choice out in its head and takes the best.
export const BADAM_LEVELS = { easy: { tries: 0, wild: 0.75 }, medium: { tries: 0, wild: 0.12 }, hard: { tries: 60 } };
const NOBODY = 255;
function worth(owner, me, c) { // what playing c does for my hand: owner[card] is its seat, NOBODY once played or not mine
  const s = suitOf(c) * 13, r = c - s; let mine = 0, theirs = 0; const side = (from, step) => { for (let k = from; k >= 0 && k < 13; k += step) if (owner[s + k] === me) mine += k + 4; else theirs += 1; };
  if (r <= SEVEN) side(r - 1, -1); if (r >= SEVEN) side(r + 1, 1); const nextMine = (r <= SEVEN && r > 0 && owner[c - 1] === me) || (r >= SEVEN && r < 12 && owner[c + 1] === me);
  return mine * 0.55 - (mine ? theirs * 0.5 : theirs * 1.5) + (nextMine ? 3 : 0) + r * 0.35;
}
function fitting(owner, me, low, high) { const out = []; for (let s = 0; s < 4; s++) { if (low[s] < 0) { if (owner[s * 13 + SEVEN] === me) out.push(s * 13 + SEVEN); continue; } if (low[s] > 0 && owner[s * 13 + low[s] - 1] === me) out.push(s * 13 + low[s] - 1); if (high[s] < 12 && owner[s * 13 + high[s] + 1] === me) out.push(s * 13 + high[s] + 1); } return out; }
const rowsOf = v => [v.rows.map(r => (r ? r[0] : -1)), v.rows.map(r => (r ? r[1] : -1))];
function imagine(v, random) { // deals the hidden cards at random, so that they agree with who had to pass
  const seen = new Uint8Array(52); v.hand.forEach(c => { seen[c] = 1; }); v.rows.forEach((r, s) => { if (r) for (let k = r[0]; k <= r[1]; k++) seen[s * 13 + k] = 1; }); const hidden = []; for (let c = 0; c < 52; c++) if (!seen[c]) hidden.push(c);
  for (let t = 0; t < 30; t++) {
    const owner = new Uint8Array(52).fill(NOBODY), room = v.count.slice(), strict = t < 25; room[v.seat] = 0; v.hand.forEach(c => { owner[c] = v.seat; });
    const may = c => { const o = []; for (let i = 0; i < v.n; i++) if (room[i] && !(strict && v.lacks[i].includes(c))) o.push(i); return o; }, order = shuffle(hidden.slice(), random).map(c => [may(c).length, c]).sort((a, b) => a[0] - b[0]); let ok = true;
    for (const [, c] of order) { const o = may(c); if (!o.length) { ok = false; break; } let sum = 0; o.forEach(i => { sum += room[i]; }); let x = random() * sum, who = o[o.length - 1]; for (const i of o) { x -= room[i]; if (x < 0) { who = i; break; } } owner[c] = who; room[who]--; }
    if (ok) return owner;
  } return null;
}
function playOut(owner, count, low, high, turn, n, random, faces) { // to the end of the round by habit; the points left in every hand
  for (let guard = 0; guard < 900; guard++) {
    const f = fitting(owner, turn, low, high); if (f.length) { let c = f[0]; if (f.length > 1) { let best = -1e9; for (const x of f) { const w = worth(owner, turn, x) + random() * 3; if (w > best) { best = w; c = x; } } } const s = suitOf(c), r = rankOf(c); owner[c] = NOBODY; if (low[s] < 0) low[s] = high[s] = r; else if (r < low[s]) low[s] = r; else high[s] = r; if (!--count[turn]) break; }
    turn = (turn + 1) % n;
  }
  const points = Array(n).fill(0); for (let c = 0; c < 52; c++) if (owner[c] !== NOBODY) points[owner[c]] += Math.min(rankOf(c) + 1, faces); return points;
}
export function badamBot(level = 'medium') {
  const how = BADAM_LEVELS[level]; if (!how) throw new Error(`Unknown level: ${level}`);
  return (v, random = Math.random) => { // the card to play; null means pass
    const [low, high] = rowsOf(v), owner = new Uint8Array(52).fill(NOBODY); v.hand.forEach(c => { owner[c] = v.seat; }); const f = v.rows[suitOf(v.opener)] ? fitting(owner, v.seat, low, high) : v.hand.includes(v.opener) ? [v.opener] : []; if (f.length < 2) return f.length ? f[0] : null;
    if (!how.tries) { if (random() < how.wild) return f[Math.floor(random() * f.length)]; return f.map(c => [worth(owner, v.seat, c), c]).sort((a, b) => b[0] - a[0])[0][1]; }
    const sum = f.map(() => 0); for (let t = 0; t < how.tries; t++) { const world = imagine(v, random); if (!world) break;
      f.forEach((c, k) => { const o = world.slice(), l = low.slice(), h = high.slice(), n = v.count.slice(), s = suitOf(c), r = rankOf(c); o[c] = NOBODY; if (l[s] < 0) l[s] = h[s] = r; else if (r < l[s]) l[s] = r; else h[s] = r; if (!--n[v.seat]) { sum[k] -= 1e6; return; } const p = playOut(o, n, l, h, (v.seat + 1) % v.n, v.n, random, v.faces); sum[k] += p[v.seat] - 0.35 * p.reduce((x, y, i) => (i === v.seat ? x : x + y), 0) / (v.n - 1); }); }
    return f[sum.indexOf(Math.min(...sum))];
  };
}
