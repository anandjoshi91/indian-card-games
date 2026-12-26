import test from 'node:test'; import assert from 'node:assert/strict';
import { createGame, legalMoves, isLegal, play, viewOf, isOver, createBot, GAMES, randomFrom, LEVELS } from '../src/index.js';
const KINDS = Object.keys(GAMES);
for (const kind of KINDS) test(`every player only makes moves that are allowed, through whole games: ${kind}`, () => { // one test for each game, so they can run side by side with --test-name-pattern
  for (const level of Object.keys(LEVELS)) for (let s = 0; s < (level === 'hard' ? 2 : 6); s++) { const g = createGame(kind, { seed: s + 50 }), bot = createBot(level, { ms: 40 }), r = randomFrom(s); while (!isOver(g)) { const m = g.phase === 'round' ? { next: true } : bot(viewOf(g, g.turn), r); assert.ok(isLegal(g, m), `${kind} ${level} ${JSON.stringify(m)}`); play(g, m); } }
});
test('no cheating: the choice is the same whatever the others hold', () => {
  for (const kind of KINDS) { const r = randomFrom(8), g = createGame(kind, { seed: 31 }); let checked = 0; for (let i = 0; i < 60 && !isOver(g); i++) { if (g.phase !== 'round' && g.phase !== 'pull') { const swapped = JSON.parse(JSON.stringify(g)), a = (g.turn + 1) % g.n, b = (g.turn + 2) % g.n; if (g.hands[a].length === g.hands[b].length && !g.passed.length && JSON.stringify(g.voids[a]) === JSON.stringify(g.voids[b])) { [swapped.hands[a], swapped.hands[b]] = [g.hands[b], g.hands[a]]; const bot = createBot('medium', { ms: 1e9 }); assert.deepEqual(bot(viewOf(g, g.turn), randomFrom(5)), bot(viewOf(swapped, g.turn), randomFrom(5))); checked++; } } const l = legalMoves(g); play(g, l[Math.floor(r() * l.length)]); } assert.ok(checked > 5, `${kind} ${checked}`); }
});
test('thinking does not change the view', () => { const g = createGame('callbreak', { seed: 2 }), v = viewOf(g, g.turn), before = JSON.stringify(v); createBot('hard', { ms: 50 })(v, randomFrom(1)); assert.equal(JSON.stringify(v), before); });
