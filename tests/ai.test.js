import { test, assert, assertEqual, assertClose } from './harness.js';
import { aiParams, aiSwipe, aiServe } from '../js/ai.js';
import { shotTarget } from '../js/shot.js';
import { isIn, inKitchen } from '../js/court.js';

test('higher level makes fewer errors', () => assert(aiParams(5).errorChance < aiParams(1).errorChance));
test('error floor', () => assertClose(aiParams(50).errorChance, 0.04));
test('error swipe is out', () => { const s = aiSwipe(1, () => 0.0); assertEqual(s.shot, 'drive'); assert(s.strength > 1.1); });
test('normal swipe in range', () => { const s = aiSwipe(1, () => 0.9); assert(s.dirX >= -0.8 && s.dirX <= 0.8 && s.strength <= 1.0); });
test('serve not into kitchen', () => { for (const v of [0, 0.5, 0.999]) { const t = shotTarget('ai', aiServe(1, () => v)); assert(!inKitchen(t.y) && isIn(t.x, t.y)); } });
