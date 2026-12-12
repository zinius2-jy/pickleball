// Screen feedback that works without sound: hit-stop, flash, trail, shake, score pop.
// Vibration only where the browser supports it. Sound lives in audio.js.
export function createFx(getSettings) {
  let frozen = 0, flash = 0, trail = 0, shake = 0, pop = 0;

  function vibrate(ms) {
    if (getSettings().vibrate && navigator.vibrate) { try { navigator.vibrate(ms); } catch {} }
  }

  return {
    onEvents(events) {
      for (const e of events) {
        if (e === 'hit') { frozen = 0.03; flash = 1; vibrate(15); }
        if (e === 'drive') trail = 0.35;
        if (e === 'point' || e === 'fault') { shake = 0.25; pop = 0.45; vibrate(40); }
      }
    },
    update(dt) {
      frozen = Math.max(0, frozen - dt); flash = Math.max(0, flash - dt * 6);
      trail = Math.max(0, trail - dt); shake = Math.max(0, shake - dt); pop = Math.max(0, pop - dt);
    },
    get frozen() { return frozen > 0; },
    get flash() { return flash; },
    get trail() { return trail; },
    get pop() { return pop; },
    shakeOffset() {
      if (shake <= 0) return { dx: 0, dy: 0 };
      const a = shake * 24;
      return { dx: (Math.random() - 0.5) * a, dy: (Math.random() - 0.5) * a };
    },
  };
}
