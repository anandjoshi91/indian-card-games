import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
// 50% would be the fair share. One file for each game, so they are tested side by side
test('mendikot: easy beats chance, and more thought beats less', () => { assert.ok(match('mendikot', createBot('easy'), randomBot, 60).won > 68); assert.ok(match('mendikot', createBot('medium'), createBot('easy'), 60).won > 52); });
