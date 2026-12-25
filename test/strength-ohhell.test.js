import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
// 25% would be the fair share. One file for each game, so they are tested side by side
test('ohhell: easy beats chance, and more thought beats less', () => { assert.ok(match('ohhell', createBot('easy'), randomBot, 60).won > 50); assert.ok(match('ohhell', createBot('medium'), createBot('easy'), 30).won > 30); });
