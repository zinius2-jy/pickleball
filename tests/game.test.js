import { test, assert, assertEqual } from './harness.js';
import { createState, update, pause } from '../js/game.js';
import { hit, serve, mustBounceFirst } from '../js/rules.js';
import { predictLanding } from '../js/physics.js';
import { aiSwipe } from '../js/ai.js';

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const none = { swipe: null, tap: false };
const drive = { kind: 'hit', dirX: 0, shot: 'drive', strength: 0.8 };

test('dt clamp', () => { const s = { ...createState({ level: 1, rng: seeded(1), tutorialSeen: true }), phase: 'rally', ball: { x: 0, y: 3, z: 1, vx: 0, vy: -10, vz: 0 } }; const n = update(s, 5.0, none); assert(Math.hypot(n.ball.x - s.ball.x, n.ball.y - s.ball.y) < 1); });
test('early swipe whiffs', () => { let s = createState({ level: 1, rng: seeded(2), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: hit(serve('player'), 'ai'), ball: { x: 0, y: -3, z: 1, vx: 0, vy: 8, vz: 2 } }; const n = update(s, 0.016, { swipe: drive, tap: false }); assertEqual(n.phase, 'rally'); assertEqual(n.match.score.ai, 0); });
test('volleying kitchen ball is fault', () => { let s = createState({ level: 1, rng: seeded(3), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: hit(serve('player'), 'ai'), player: { x: 0, y: 2.3 }, ball: { x: 0, y: 1.8, z: 0.6, vx: 0, vy: 1, vz: -1 } }; const n = update(s, 0.016, { swipe: { kind: 'hit', dirX: 0, shot: 'dink', strength: 0.3 }, tap: false }); assertEqual(n.lastResult.reason, 'kitchen'); assertEqual(n.match.score.ai, 1); });
test('swipe in reach returns the ball', () => { let s = createState({ level: 1, rng: seeded(7), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: { ...hit(serve('player'), 'ai'), bouncesSinceHit: 1 }, player: { x: 0, y: 5 }, ball: { x: 0, y: 4.6, z: 0.8, vx: 0, vy: 6, vz: 0.5 } }; const n = update(s, 0.016, { swipe: drive, tap: false }); assertEqual(n.rally.lastHitter, 'player'); assert(n.ball.vy < 0); assert(n.events.includes('hit')); });
test('simulated match ends within 3 minutes', () => {
  let s = createState({ level: 1, rng: seeded(4), tutorialSeen: true });
  s = update(s, 0.016, { swipe: null, tap: true });
  let t = 0; const bot = seeded(9);
  while (s.phase !== 'matchEnd' && t < 600) {
    const reach = s.ball.y > 0 && Math.hypot(s.ball.x - s.player.x, s.ball.y - s.player.y) < 0.9 && !(s.rally && mustBounceFirst(s.rally, predictLanding(s.ball).y));
    const swipe = (s.phase === 'serve' && s.match.server === 'player') || (s.phase === 'rally' && reach) ? aiSwipe(3, bot) : null;
    s = update(s, 1 / 60, { swipe, tap: false }); t += 1 / 60;
  }
  assertEqual(s.phase, 'matchEnd'); assert(s.time < 180, 'took ' + s.time);
});
test('title tap goes to tutorial first time', () => assertEqual(update(createState({ level: 1, rng: seeded(5), tutorialSeen: false }), 0.016, { swipe: null, tap: true }).phase, 'tutorial'));
test('win raises level', () => { let s = { ...createState({ level: 2, rng: seeded(6), tutorialSeen: true }), phase: 'matchEnd' }; s = { ...s, match: { ...s.match, winner: 'player' } }; assertEqual(update(s, 0.016, { swipe: null, tap: true }).level, 3); });
test('loss keeps level', () => { let s = { ...createState({ level: 2, rng: seeded(6), tutorialSeen: true }), phase: 'matchEnd' }; s = { ...s, match: { ...s.match, winner: 'ai' } }; assertEqual(update(s, 0.016, { swipe: null, tap: true }).level, 2); });
test('pause and resume', () => { let s = { ...createState({ level: 1, rng: seeded(8), tutorialSeen: true }), phase: 'rally' }; s = pause(s); assertEqual(s.phase, 'paused'); const still = update(s, 0.05, none); assertEqual(still.ball.y, s.ball.y); assertEqual(update(s, 0.016, { swipe: null, tap: true }).phase, 'rally'); });
test('soft serve swipe still serves deep', () => { let s = { ...createState({ level: 1, rng: seeded(10), tutorialSeen: true }) }; s = update(s, 0.016, { swipe: null, tap: true }); assertEqual(s.match.server, 'player'); s = update(s, 0.016, { swipe: { kind: 'hit', dirX: 0, shot: 'dink', strength: 0.1 }, tap: false }); for (let i = 0; i < 200 && s.phase === 'rally' && s.rally.bouncesSinceHit === 0; i++) s = update(s, 1 / 60, none); assertEqual(s.phase, 'rally'); assertEqual(s.rally.bouncesSinceHit, 1); });
test('ai returns a fast ball that passes through it', () => { let s = createState({ level: 1, rng: seeded(12), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: { ...hit(serve('ai'), 'player'), bouncesSinceHit: 1 }, ai: { x: 0, y: -5 }, ball: { x: 0, y: -3.5, z: 0.8, vx: 0, vy: -16, vz: 0 } }; for (let i = 0; i < 60 && s.phase === 'rally' && s.rally.lastHitter === 'player'; i++) s = update(s, 1 / 60, none); assertEqual(s.rally && s.rally.lastHitter, 'ai'); });
test('slightly early swipe is buffered and hits', () => { let s = createState({ level: 1, rng: seeded(13), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: { ...hit(serve('player'), 'ai'), bouncesSinceHit: 1 }, player: { x: 0, y: 5 }, ball: { x: 0, y: 2.6, z: 0.8, vx: 0, vy: 10, vz: 1 } }; s = update(s, 1 / 60, { swipe: drive, tap: false }); for (let i = 0; i < 30 && s.rally.lastHitter === 'ai' && s.phase === 'rally'; i++) s = update(s, 1 / 60, none); assertEqual(s.rally.lastHitter, 'player'); });
test('ai lets a ball that will land out go', () => { let s = createState({ level: 1, rng: seeded(14), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: hit(serve('ai'), 'player'), ai: { x: 0, y: -5.6 }, ball: { x: 0, y: -4.8, z: 1.4, vx: 0, vy: -9, vz: 1 } }; for (let i = 0; i < 90 && s.phase === 'rally'; i++) s = update(s, 1 / 60, none); assertEqual(s.lastResult && s.lastResult.reason, 'out'); assertEqual(s.match.score.ai, 1); });
test('negative dt does not run time backwards', () => { const s = { ...createState({ level: 1, rng: seeded(15), tutorialSeen: true }), phase: 'pointEnd', timer: 0.5, lastResult: { winner: 'ai', reason: 'out' } }; const n = update(s, -0.2, none); assert(n.timer >= 0.5, 'timer ' + n.timer); });
test('buffered early swipe never causes a kitchen fault', () => { let s = createState({ level: 1, rng: seeded(16), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: serve('ai'), player: { x: 0, y: 4.5 }, ball: { x: 0, y: 2.9, z: 0.9, vx: 0, vy: 8, vz: -1 } }; s = update(s, 1 / 60, { swipe: drive, tap: false }); for (let i = 0; i < 40 && s.phase === 'rally'; i++) s = update(s, 1 / 60, none); assert(!(s.lastResult && s.lastResult.reason === 'kitchen'), 'faulted: ' + JSON.stringify(s.lastResult)); });
test('fresh swipe on unbounced serve is a serve-return fault', () => { let s = createState({ level: 1, rng: seeded(17), tutorialSeen: true }); s = { ...s, phase: 'rally', rally: serve('ai'), player: { x: 0, y: 5 }, ball: { x: 0, y: 4.6, z: 0.6, vx: 0, vy: 8, vz: -1 } }; const n = update(s, 1 / 60, { swipe: drive, tap: false }); assertEqual(n.lastResult.reason, 'return-volley'); });
const manualRally = (seed, extra) => ({ ...createState({ level: 1, rng: seeded(seed), tutorialSeen: true, manual: true }), phase: 'rally', rally: hit(serve('ai'), 'player'), player: { x: 0, y: 5 }, ai: { x: 0, y: -5 }, ball: { x: 0, y: -2, z: 1.5, vx: 0, vy: -6, vz: 1 }, ...extra });
test('manual: stick moves the player', () => { const s = manualRally(20); const n = update(s, 0.05, { swipe: null, tap: false, move: { x: 1, y: 0 } }); assert(Math.abs(n.player.x - 4.5 * 0.05) < 1e-6, 'x ' + n.player.x); });
test('manual: player stays put without the stick, even when the ball comes', () => { const s = manualRally(21, { rally: hit(serve('player'), 'ai'), ball: { x: 2, y: -2, z: 1.5, vx: 0, vy: 6, vz: 1 } }); let n = s; for (let i = 0; i < 10; i++) n = update(n, 0.016, none); assertEqual(n.player.x, 0); assertEqual(n.player.y, 5); });
test('manual: player cannot cross the net', () => { let s = manualRally(22); for (let i = 0; i < 100 && s.phase === 'rally'; i++) s = update(s, 0.05, { swipe: null, tap: false, move: { x: 0, y: -1 } }); assert(s.player.y >= 0.5, 'y ' + s.player.y); });
test('manual: a bot steering the stick finishes a match', () => {
  let s = createState({ level: 1, rng: seeded(23), tutorialSeen: true, manual: true });
  s = update(s, 0.016, { swipe: null, tap: true });
  let t = 0; const bot = seeded(24);
  while (s.phase !== 'matchEnd' && t < 600) {
    let move = null;
    if (s.phase === 'rally' && s.ball.vy > 0 && s.rally.lastHitter === 'ai') {
      const land = predictLanding(s.ball); const ty = Math.max(2.3, Math.min(6.5, land.y + 0.6));
      const dx = land.x - s.player.x, dy = ty - s.player.y, d = Math.hypot(dx, dy);
      if (d > 0.05) move = { x: dx / Math.max(d, 0.3), y: dy / Math.max(d, 0.3) };
    }
    const reach = s.ball.y > 0 && Math.hypot(s.ball.x - s.player.x, s.ball.y - s.player.y) < 0.9 && !(s.rally && mustBounceFirst(s.rally, predictLanding(s.ball).y));
    const swipe = (s.phase === 'serve' && s.match.server === 'player') || (s.phase === 'rally' && reach) ? aiSwipe(3, bot) : null;
    s = update(s, 1 / 60, { swipe, tap: false, move }); t += 1 / 60;
  }
  assertEqual(s.phase, 'matchEnd'); assert(s.time < 180, 'took ' + s.time);
});
