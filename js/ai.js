const lerp = (a, b, t) => a + (b - a) * t;

export function aiParams(level) {
  return {
    errorChance: Math.max(0.04, 0.25 - 0.03 * (level - 1)),
    reaction: Math.max(0.08, 0.3 - 0.03 * (level - 1)),
    speed: Math.min(5.5, 3.0 + 0.3 * level),
    driveChance: Math.min(0.5, 0.3 + 0.03 * level),
  };
}

export function aiSwipe(level, rng) {
  const p = aiParams(level);
  if (rng() < p.errorChance) return { kind: 'hit', dirX: rng() * 1.6 - 0.8, shot: 'drive', strength: 1.35 };
  const drive = rng() < p.driveChance;
  const strength = drive ? lerp(0.6, 1.0, rng()) : lerp(0.15, 0.5, rng());
  return { kind: 'hit', dirX: rng() * 1.6 - 0.8, shot: drive ? 'drive' : 'dink', strength };
}

export function aiServe(level, rng) {
  return { kind: 'hit', dirX: rng() * 1.2 - 0.6, shot: 'drive', strength: lerp(0.6, 0.9, rng()) };
}
