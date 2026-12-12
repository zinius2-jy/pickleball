import { test, assert, assertEqual, assertClose } from './harness.js';
import { stepBall, predictLanding } from '../js/physics.js';

test('falls under gravity', () => { const { ball } = stepBall({ x: 0, y: 3, z: 2, vx: 0, vy: 0, vz: 0 }, 0.1); assertClose(ball.z, 2 - 0.5 * 9.8 * 0.01, 0.02); });
test('bounces with event', () => { const r = stepBall({ x: 0, y: 3, z: 0.01, vx: 0, vy: -1, vz: -3 }, 0.02); assertEqual(r.events[0].type, 'bounce'); assert(r.ball.vz > 0); assertClose(r.ball.vz, 3 * 0.6, 0.3); });
test('low ball hits net', () => { const r = stepBall({ x: 0, y: 0.05, z: 0.3, vx: 0, vy: -5, vz: 0 }, 0.02); assert(r.events.some(e => e.type === 'net')); assertEqual(r.ball.vy, 0); });
test('high ball clears net', () => { const r = stepBall({ x: 0, y: 0.05, z: 1.5, vx: 0, vy: -5, vz: 0 }, 0.02); assert(!r.events.some(e => e.type === 'net')); });
test('predictLanding matches stepping', () => {
  const b = { x: 0, y: 5, z: 1, vx: 1, vy: -8, vz: 3 };
  const p = predictLanding(b);
  let s = b, t = 0;
  for (let i = 0; i < 5000; i++) { const r = stepBall(s, 0.001); t += 0.001; s = r.ball; if (r.events.length) break; }
  assertClose(p.y, s.y, 0.05); assertClose(p.t, t, 0.01);
});
test('input not mutated', () => { const b = { x: 0, y: 3, z: 1, vx: 0, vy: 0, vz: 0 }; stepBall(b, 0.1); assertEqual(b.z, 1); });
