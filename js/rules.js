import { CFG } from './config.js';
import { isIn, sideOf, inKitchen } from './court.js';

const other = (who) => (who === 'player' ? 'ai' : 'player');

export function createMatch() {
  return { score: { player: 0, ai: 0 }, server: 'player', pointsPlayed: 0, winner: null };
}

export function awardPoint(m, who) {
  const score = { ...m.score, [who]: m.score[who] + 1 };
  const pointsPlayed = m.pointsPlayed + 1;
  const server = pointsPlayed % CFG.SERVE_EVERY === 0 ? other(m.server) : m.server;
  const winner = score[who] >= CFG.WIN_SCORE ? who : null;
  return { score, server, pointsPlayed, winner };
}

export function serve(who) {
  return { lastHitter: who, isServe: true, bouncesSinceHit: 0 };
}

export function hit(r, who) {
  return { lastHitter: who, isServe: false, bouncesSinceHit: 0 };
}

export function resolveBounce(r, x, y) {
  const hitter = r.lastHitter, receiver = other(hitter);
  if (r.bouncesSinceHit >= 1) return { winner: hitter, reason: 'double-bounce' };
  if (!isIn(x, y)) return { winner: receiver, reason: 'out' };
  if (sideOf(y) === hitter) return { winner: receiver, reason: 'own-side' };
  if (r.isServe && inKitchen(y)) return { winner: receiver, reason: 'serve-fault' };
  return { rally: { ...r, bouncesSinceHit: r.bouncesSinceHit + 1 } };
}

export function resolveNet(r) {
  return { winner: other(r.lastHitter), reason: 'net' };
}

export function resolveMiss(r) {
  return { winner: r.lastHitter, reason: 'miss' };
}

export function mustBounceFirst(r, predictedLandingY) {
  return r.bouncesSinceHit === 0 && (r.isServe || inKitchen(predictedLandingY));
}
