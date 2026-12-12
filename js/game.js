import { CFG } from './config.js';
import { stepBall, predictLanding } from './physics.js';
import { shotVelocity } from './shot.js';
import { createMatch, awardPoint, serve, hit, resolveBounce, resolveNet, resolveMiss, mustBounceFirst } from './rules.js';
import { isIn } from './court.js';
import { aiParams, aiSwipe, aiServe } from './ai.js';

const PLAYER_HOME = { x: 0, y: 5.0 };
const AI_HOME = { x: 0, y: -5.0 };
const SERVE_Y = 6.0;
const POINT_PAUSE = 0.9;
const AI_SERVE_WAIT = 0.6;
const EXIT_Y = 8.5;
const EXIT_X = 6.0;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function moveToward(pos, target, maxStep) {
  const dx = target.x - pos.x, dy = target.y - pos.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxStep || d === 0) return { x: target.x, y: target.y };
  return { x: pos.x + (dx / d) * maxStep, y: pos.y + (dy / d) * maxStep };
}

function setupServe(s) {
  const server = s.match.server;
  const player = { x: 0, y: server === 'player' ? SERVE_Y : PLAYER_HOME.y };
  const ai = { x: 0, y: server === 'ai' ? -SERVE_Y : AI_HOME.y };
  const at = server === 'player' ? player : ai;
  const toNet = server === 'player' ? -0.3 : 0.3;
  return {
    ...s, phase: 'serve', rally: null, timer: 0, aiTimer: 0, pendingSwipe: null, player, ai,
    ball: { x: at.x, y: at.y + toNet, z: 1.0, vx: 0, vy: 0, vz: 0 },
  };
}

export function createState({ level, rng, tutorialSeen, manual = false }) {
  const base = {
    phase: 'title', match: createMatch(), rally: null,
    ball: { x: 0, y: SERVE_Y - 0.3, z: 1.0, vx: 0, vy: 0, vz: 0 },
    player: { ...PLAYER_HOME }, ai: { ...AI_HOME },
    level, time: 0, timer: 0, aiTimer: 0, lastResult: null, events: [], rng,
    tutorialSeen, prevPhase: null, pendingSwipe: null, manual,
  };
  return { ...setupServe(base), phase: 'title' };
}

export function pause(s) {
  if (s.phase === 'title' || s.phase === 'paused') return s;
  return { ...s, phase: 'paused', prevPhase: s.phase };
}

function endPoint(s, result) {
  const events = [...s.events, result.reason === 'kitchen' || result.reason === 'serve-fault' || result.reason === 'return-volley' ? 'fault' : 'point'];
  return { ...s, match: awardPoint(s.match, result.winner), lastResult: result, phase: 'pointEnd', timer: 0, events };
}

function strike(s, who, swipe, timing) {
  const v = shotVelocity(s.ball, who, swipe, timing, s.rng);
  const events = [...s.events, 'hit'];
  if (swipe.shot === 'drive') events.push('drive');
  return { ...s, ball: { ...s.ball, ...v }, events };
}

function inReach(ball, pos) {
  return Math.hypot(ball.x - pos.x, ball.y - pos.y) <= CFG.REACH && ball.z <= CFG.REACH_Z;
}

function updateServe(s, dt, input) {
  s = { ...s, timer: s.timer + dt };
  if (s.match.server === 'player') {
    if (input.swipe && input.swipe.kind === 'hit') {
      // Any upward swipe serves deep: a casual player should not fault on a soft serve.
      const deep = { ...input.swipe, shot: 'drive', strength: 0.6 + 0.4 * clamp(input.swipe.strength / 1.5, 0, 1) };
      s = strike(s, 'player', deep, 1);
      return { ...s, phase: 'rally', rally: serve('player') };
    }
    return s;
  }
  if (s.timer >= AI_SERVE_WAIT + aiParams(s.level).reaction) {
    s = strike(s, 'ai', aiServe(s.level, s.rng), 1);
    return { ...s, phase: 'rally', rally: serve('ai') };
  }
  return s;
}

// Where a receiver should stand: behind the landing spot, or with the ball once it has bounced.
function receiveTarget(s, sign) {
  const b = s.ball;
  if (s.rally.bouncesSinceHit >= 1) {
    return { x: b.x + b.vx * 0.15, y: clampSide(b.y + b.vy * 0.15, sign) };
  }
  const land = predictLanding(b);
  return { x: land.x, y: clampSide(land.y + sign * 0.6, sign) };
}

function clampSide(y, sign) {
  return sign > 0 ? clamp(y, 2.3, 6.5) : clamp(y, -6.5, -2.3);
}

// Manual mode: the left-thumb stick (screen right = +x, screen down = +y) steers the player.
function stickMove(s, move, dt) {
  if (!move) return s.player;
  const step = CFG.PLAYER_SPEED * dt;
  return {
    x: clamp(s.player.x + move.x * step, -CFG.COURT_HALF_W - 1, CFG.COURT_HALF_W + 1),
    y: clamp(s.player.y + move.y * step, 0.5, 7.5),
  };
}

function movePlayers(s, dt, move) {
  const toPlayer = s.ball.vy > 0 && s.rally.lastHitter === 'ai';
  const toAi = s.ball.vy < 0 && s.rally.lastHitter === 'player';
  // The AI only starts moving once it has "read" the shot (its reaction time).
  const aiReady = toAi && s.aiTimer >= aiParams(s.level).reaction;
  const pTarget = toPlayer ? fixTarget(receiveTarget(s, 1), 1) : PLAYER_HOME;
  const aTarget = aiReady ? fixTarget(receiveTarget(s, -1), -1) : toAi ? s.ai : AI_HOME;
  return {
    ...s,
    player: s.manual ? stickMove(s, move, dt) : moveToward(s.player, pTarget, CFG.PLAYER_SPEED * dt),
    ai: moveToward(s.ai, aTarget, aiParams(s.level).speed * dt),
  };
}

function fixTarget(t, sign) {
  return { x: clamp(t.x, -CFG.COURT_HALF_W - 0.5, CFG.COURT_HALF_W + 0.5), y: clampSide(t.y, sign) };
}

const timingOf = (ball) => 1 - Math.min(1, Math.abs(ball.z - 0.8) / 1.2);

function updateRally(s, dt, input) {
  s = { ...s, time: s.time + dt };

  // Ball flight and judging.
  const { ball, events } = stepBall(s.ball, dt);
  s = { ...s, ball };
  if (!s.rally) return s;
  for (const e of events) {
    if (e.type === 'net') return endPoint(s, resolveNet(s.rally));
    if (e.type === 'bounce') {
      s = { ...s, events: [...s.events, 'bounce'] };
      const r = resolveBounce(s.rally, e.x, e.y);
      if (r.winner) return endPoint(s, r);
      s = { ...s, rally: r.rally };
    }
  }
  if (Math.abs(s.ball.y) > EXIT_Y || Math.abs(s.ball.x) > EXIT_X) {
    // Left the screen without bouncing: it was going out. After a bounce: the receiver missed it.
    const r = s.rally.bouncesSinceHit === 0 ? resolveBounce(s.rally, s.ball.x, s.ball.y) : resolveMiss(s.rally);
    return endPoint(s, r);
  }

  const toAi = s.ball.vy < 0 && s.rally.lastHitter === 'player';
  s = { ...s, aiTimer: toAi ? s.aiTimer + dt : 0 };
  s = movePlayers(s, dt, input.move);

  // Player strike. A swipe made slightly early is held for SWIPE_BUFFER seconds.
  let pending = s.pendingSwipe ? { ...s.pendingSwipe, age: s.pendingSwipe.age + dt } : null;
  if (input.swipe && input.swipe.kind === 'hit') pending = { swipe: input.swipe, age: 0 };
  if (pending && pending.age > CFG.SWIPE_BUFFER) pending = null;
  s = { ...s, pendingSwipe: pending };
  const comingToPlayer = s.ball.y > 0 && s.ball.vy > 0 && s.rally.lastHitter === 'ai';
  if (pending && comingToPlayer && inReach(s.ball, s.player)) {
    if (!mustBounceFirst(s.rally, predictLanding(s.ball).y)) {
      s = strike({ ...s, pendingSwipe: null }, 'player', pending.swipe, timingOf(s.ball));
      return { ...s, rally: hit(s.rally, 'player') };
    }
    // Only a swipe made right now, at a ball that must bounce first, is a fault.
    // A buffered early swipe keeps waiting (and may expire as a whiff).
    if (pending.age === 0) {
      return endPoint({ ...s, pendingSwipe: null }, { winner: 'ai', reason: s.rally.isServe ? 'return-volley' : 'kitchen' });
    }
  }

  // AI strike as soon as the ball is in its reach and allowed; it lets balls that will land out go.
  const comingToAi = s.ball.y < 0 && toAi;
  const landing = predictLanding(s.ball);
  const willLandOut = s.rally.bouncesSinceHit === 0 && !isIn(landing.x, landing.y);
  if (comingToAi && !willLandOut && inReach(s.ball, s.ai) && !mustBounceFirst(s.rally, landing.y)) {
    s = strike({ ...s, aiTimer: 0 }, 'ai', aiSwipe(s.level, s.rng), timingOf(s.ball));
    return { ...s, rally: hit(s.rally, 'ai') };
  }
  return s;
}

export function update(s, dt, input) {
  dt = Math.max(0, Math.min(dt, CFG.MAX_DT));
  s = { ...s, events: [] };
  switch (s.phase) {
    case 'title':
      if (!input.tap) return s;
      return s.tutorialSeen ? setupServe(s) : { ...s, phase: 'tutorial' };
    case 'tutorial':
      if (input.tap || (input.swipe && input.swipe.kind === 'hit')) return setupServe({ ...s, tutorialSeen: true });
      return s;
    case 'serve':
      return updateServe(s, dt, input);
    case 'rally':
      return updateRally(s, dt, input);
    case 'pointEnd': {
      const timer = s.timer + dt;
      if (timer < POINT_PAUSE) return { ...s, timer };
      return s.match.winner ? { ...s, phase: 'matchEnd', timer: 0 } : setupServe(s);
    }
    case 'matchEnd':
      if (!input.tap) return s;
      return setupServe({
        ...s, level: s.match.winner === 'player' ? s.level + 1 : s.level,
        match: createMatch(), time: 0, lastResult: null,
      });
    case 'paused':
      return input.tap ? { ...s, phase: s.prevPhase, prevPhase: null } : s;
    default:
      return s;
  }
}
