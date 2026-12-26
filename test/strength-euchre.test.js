import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
test('euchre: easy beats chance, and more thought beats less', () => { const e = match('euchre', createBot('easy'), randomBot, 60).won, m = match('euchre', createBot('medium'), createBot('easy'), 40).won; console.log(`easy against chance ${e}%, medium against easy ${m}%`); assert.ok(e > 85); assert.ok(m > 52); });
