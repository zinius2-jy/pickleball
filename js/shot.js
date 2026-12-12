import { CFG } from './config.js';

export function shotTarget(hitter, swipe) {
  const s = hitter === 'player' ? -1 : 1;
  const x = swipe.dirX * 2.6;
  const depth = swipe.shot === 'dink'
    ? 0.8 + 1.4 * swipe.strength / CFG.DRIVE_MIN_STRENGTH
    : 4.5 + 2.0 * swipe.strength;
  return { x, y: s * depth };
}

export function shotVelocity(from, hitter, swipe, timing, rng) {
  const t = shotTarget(hitter, swipe);
  const tx = t.x + (1 - timing) * 1.2 * (rng() * 2 - 1);
  const T = flightTime(from, t.y, swipe.shot === 'dink' ? CFG.DINK_T : CFG.DRIVE_T);
  return {
    vx: (tx - from.x) / T,
    vy: (t.y - from.y) / T,
    vz: (-from.z + 0.5 * CFG.GRAVITY * T * T) / T,
  };
}

const NET_MARGIN = 0.2;

// Longest-needed flight time so the ball is above the net (plus margin) when it crosses.
function flightTime(from, ty, baseT) {
  const g = CFG.GRAVITY;
  const f = from.y / (from.y - ty); // fraction of the flight at which y = 0
  let T = baseT;
  for (; T < 2.5; T += 0.05) {
    const vz = (-from.z + 0.5 * g * T * T) / T;
    const tn = f * T;
    if (from.z + vz * tn - 0.5 * g * tn * tn >= CFG.NET_H + NET_MARGIN) break;
  }
  return T;
}
