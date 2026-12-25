// How strong are the computer players? node eval/match.js [games] [kind]: one player of a level against the others
import { createGame, play, viewOf, isOver, winners, createBot, GAMES, legalMoves, randomFrom } from '../src/index.js';
export const randomBot = (v, random) => v.legal[Math.floor(random() * v.legal.length)];
export function match(kind, one, others, games, options) {
  let won = 0, share = 0, slow = 0; const random = randomFrom(99);
  for (let s = 0; s < games; s++) { const g = createGame(kind, { seed: 1000 + s, options }), seat = s % g.n, mine = i => (kind === 'mendikot' ? i % 2 === seat % 2 : i === seat);
    while (!isOver(g)) { if (g.phase === 'round') { play(g, { next: true }); continue; } const i = g.turn, v = viewOf(g, i), t = performance.now(), m = (mine(i) ? one : others)(v, random); if (mine(i)) slow = Math.max(slow, performance.now() - t); play(g, m); }
    const w = winners(g), me = kind === 'mendikot' ? seat % 2 : seat; if (w.includes(me)) { won++; share += 1 / w.length; } }
  return { won: Math.round(1000 * share / games) / 10, slow: Math.round(slow) };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +process.argv[2] || 60, only = process.argv[3], P = { random: randomBot, easy: createBot('easy'), medium: createBot('medium'), hard: createBot('hard') };
  for (const kind of Object.keys(GAMES)) if (!only || only === kind) { const fair = kind === 'mendikot' ? 50 : 100 / GAMES[kind].players; const out = [['easy', 'random'], ['medium', 'easy'], ['hard', 'easy'], ['hard', 'medium']].map(([a, b]) => { const r = match(kind, P[a], P[b], n); return `${a} against ${b} ${r.won}% (${r.slow} ms)`; }); console.log(`${kind} (fair share ${fair.toFixed(0)}%): ${out.join(', ')}`); }
}
