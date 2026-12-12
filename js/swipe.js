import { CFG } from './config.js';

const MIN_DIST = 20;      // px: shorter is a tap or a jostle
const MIN_UP_RATIO = 0.5; // upward part must be at least half the length
const FULL_SPEED = 1.5;   // px/ms that counts as strength 1

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function classifySwipe({ x0, y0, t0, x1, y1, t1 }) {
  const dx = x1 - x0, up = -(y1 - y0);
  const dist = Math.hypot(dx, up);
  if (dist < MIN_DIST || up < MIN_UP_RATIO * dist) return { kind: 'ignore' };
  const speed = dist / Math.max(t1 - t0, 1);
  const strength = clamp(speed / FULL_SPEED, 0, 1.5);
  return {
    kind: 'hit',
    dirX: clamp(dx / up, -1, 1),
    shot: strength >= CFG.DRIVE_MIN_STRENGTH ? 'drive' : 'dink',
    strength,
  };
}

// Tracks only the first finger down; other fingers are ignored until it lifts.
export function createSwipeTracker() {
  let active = null;
  return {
    down(id, x, y, t) { if (active === null) active = { id, x, y, t }; },
    up(id, x, y, t) {
      if (!active || active.id !== id) return null;
      const a = active; active = null;
      return classifySwipe({ x0: a.x, y0: a.y, t0: a.t, x1: x, y1: y, t1: t });
    },
    cancel(id) { if (active && active.id === id) active = null; },
  };
}
