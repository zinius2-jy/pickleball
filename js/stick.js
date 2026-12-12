// Left-thumb virtual joystick: drag offset in CSS px -> move vector, length 0..1.
const DEAD = 8;    // px of wobble ignored
const RADIUS = 50; // px for full speed

export function stickVector(dx, dy, radius = RADIUS, dead = DEAD) {
  const d = Math.hypot(dx, dy);
  if (d <= dead) return { x: 0, y: 0 };
  const k = Math.min(1, (d - dead) / (radius - dead)) / d;
  return { x: dx * k, y: dy * k };
}

// Which thumb a touch belongs to: left half steers, right half hits.
export function zoneOf(x, width) {
  return x < width / 2 ? 'move' : 'hit';
}

export const STICK_RADIUS = RADIUS;
