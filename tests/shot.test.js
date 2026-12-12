import { test, assert, assertEqual, assertClose } from './harness.js';
import { shotTarget, shotVelocity } from '../js/shot.js';
import { stepBall } from '../js/physics.js';
import { isIn, inKitchen } from '../js/court.js';

const rng0 = () => 0.5;
const fly = (b) => { let s = b; for (let i = 0; i < 3000; i++) { const r = stepBall(s, 0.002); s = r.ball; if (r.events.length) return r.events[0]; } };
test('baseline drive clears net and lands in', () => { const v = shotVelocity({ x: 0, y: 6, z: 0.8 }, 'player', { kind: 'hit', dirX: 0, shot: 'drive', strength: 0.8 }, 1, rng0); const e = fly({ x: 0, y: 6, z: 0.8, ...v }); assertEqual(e.type, 'bounce'); assert(e.y < 0 && isIn(e.x, e.y)); });
test('dink from kitchen line lands in opponent kitchen', () => { const v = shotVelocity({ x: 0, y: 2.3, z: 0.5 }, 'player', { kind: 'hit', dirX: 0, shot: 'dink', strength: 0.3 }, 1, rng0); const e = fly({ x: 0, y: 2.3, z: 0.5, ...v }); assertEqual(e.type, 'bounce'); assert(e.y < 0 && inKitchen(e.y)); });
test('overhit drive goes out', () => { const t = shotTarget('player', { kind: 'hit', dirX: 0, shot: 'drive', strength: 1.4 }); assert(!isIn(t.x, t.y)); });
test('ai hits toward player side', () => assert(shotTarget('ai', { kind: 'hit', dirX: 0, shot: 'dink', strength: 0.3 }).y > 0));
test('perfect timing has no error', () => { const sw = { kind: 'hit', dirX: 0.5, shot: 'drive', strength: 0.8 }; const a = shotVelocity({ x: 0, y: 6, z: 0.8 }, 'player', sw, 1, () => 0.99); const b = shotVelocity({ x: 0, y: 6, z: 0.8 }, 'player', sw, 1, () => 0.01); assertClose(a.vx, b.vx); });
test('low dink from deep still clears net', () => { const v = shotVelocity({ x: 0, y: 5, z: 0.3 }, 'player', { kind: 'hit', dirX: 0, shot: 'dink', strength: 0.3 }, 1, rng0); const e = fly({ x: 0, y: 5, z: 0.3, ...v }); assertEqual(e.type, 'bounce'); assert(e.y < 0); });
test('low drive still clears net', () => { const v = shotVelocity({ x: 0, y: 3, z: 0.2 }, 'player', { kind: 'hit', dirX: 0.5, shot: 'drive', strength: 0.9 }, 1, rng0); const e = fly({ x: 0, y: 3, z: 0.2, ...v }); assertEqual(e.type, 'bounce'); });
