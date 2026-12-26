import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
test('whist: easy beats chance, and more thought beats less', () => { const e = match('whist', createBot('easy'), randomBot, 40).won, m = match('whist', createBot('medium'), createBot('easy'), 24).won; console.log(`easy against chance ${e}%, medium against easy ${m}%`); assert.ok(e > 75); assert.ok(m > 52); });
