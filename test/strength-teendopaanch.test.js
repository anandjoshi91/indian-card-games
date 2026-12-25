import test from 'node:test'; import assert from 'node:assert/strict';
import { createBot } from '../src/index.js'; import { match, randomBot } from '../eval/match.js';
// 33% would be the fair share. One file for each game, so they are tested side by side
test('teendopaanch: easy beats chance, and more thought beats less', () => { assert.ok(match('teendopaanch', createBot('easy'), randomBot, 60).won > 45); assert.ok(match('teendopaanch', createBot('medium'), createBot('easy'), 60).won > 35); });
