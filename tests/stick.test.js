import { test, assert, assertEqual } from './harness.js';
import { stickVector, zoneOf } from '../js/stick.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;
test('stick at rest is zero', () => { const v = stickVector(0, 0); assertEqual(v.x, 0); assertEqual(v.y, 0); });
test('tiny drag inside the dead zone is zero', () => { const v = stickVector(5, -4); assertEqual(v.x, 0); assertEqual(v.y, 0); });
test('full drag right is full speed right', () => { const v = stickVector(100, 0); assert(near(v.x, 1) && near(v.y, 0), JSON.stringify(v)); });
test('half drag is part speed', () => { const v = stickVector(0, -30); assert(v.y < -0.3 && v.y > -0.9 && v.x === 0, JSON.stringify(v)); });
test('diagonal never exceeds full speed', () => { const v = stickVector(200, 200); assert(Math.hypot(v.x, v.y) <= 1 + 1e-9); });
test('left half moves, right half hits', () => { assertEqual(zoneOf(100, 390), 'move'); assertEqual(zoneOf(300, 390), 'hit'); });
