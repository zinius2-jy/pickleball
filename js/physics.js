import { CFG } from './config.js';

const G = () => CFG.GRAVITY;

// Time until z reaches 0 going down, from height z with vertical speed vz.
function timeToGround(z, vz) {
  const g = G();
  const disc = vz * vz + 2 * g * z;
  return (vz + Math.sqrt(Math.max(0, disc))) / g;
}

function advance(b, t) {
  const g = G();
  return { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 0.5 * g * t * t, vx: b.vx, vy: b.vy, vz: b.vz - g * t };
}

export function stepBall(ball, dt) {
  const events = [];
  let b = { ...ball };
  let remaining = dt;

  // Bounce inside this step?
  const tg = b.z <= 0 && b.vz < 0 ? 0 : timeToGround(Math.max(0, b.z), b.vz);
  if ((b.vz < 0 || b.z > 0) && tg <= remaining) {
    const hitPoint = advance(b, tg);
    // Net check before the bounce point.
    const netEv = netCrossing(b, hitPoint, tg);
    if (netEv) return netEv;
    events.push({ type: 'bounce', x: hitPoint.x, y: hitPoint.y });
    b = { ...hitPoint, z: 0, vz: -hitPoint.vz * CFG.BOUNCE_Z, vx: hitPoint.vx * CFG.BOUNCE_XY, vy: hitPoint.vy * CFG.BOUNCE_XY };
    remaining -= tg;
    const after = advance(b, remaining);
    after.z = Math.max(0, after.z);
    return { ball: after, events };
  }
  const next = advance(b, remaining);
  const netEv = netCrossing(b, next, remaining);
  if (netEv) return netEv;
  return { ball: next, events };
}

function netCrossing(from, to, t) {
  if (from.y === 0 || Math.sign(from.y) === Math.sign(to.y)) return null;
  const f = from.y / (from.y - to.y);
  const at = advance(from, f * t);
  if (at.z >= CFG.NET_H) return null;
  const side = Math.sign(from.y);
  return {
    ball: { x: at.x, y: side * 0.05, z: at.z, vx: 0, vy: 0, vz: Math.min(0, at.vz) },
    events: [{ type: 'net', x: at.x }],
  };
}

export function predictLanding(ball) {
  const t = timeToGround(Math.max(0, ball.z), ball.vz);
  return { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t, t };
}
