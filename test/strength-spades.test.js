import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
// 50% would be the fair share. One file for each game, so they are tested side by side
test('spades: easy beats chance, and more thought beats less', () => { assert.ok(match('spades', createBot('easy'), randomBot, 40).won > 90); assert.ok(match('spades', createBot('medium'), createBot('easy'), 24).won > 52); });
