// Screen feedback that works without sound: hit-stop, flash, trail, shake, score pop.
// Vibration only where the browser supports it; sound only when switched on.
export function createFx(getSettings) {
  let frozen = 0, flash = 0, trail = 0, shake = 0, pop = 0;
  let audio = null;

  function vibrate(ms) {
    if (getSettings().vibrate && navigator.vibrate) { try { navigator.vibrate(ms); } catch {} }
  }

  function tick(freq) {
    if (!getSettings().sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.type = 'triangle';
      g.gain.setValueAtTime(0.25, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.06);
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.07);
    } catch {}
  }

  return {
    onEvents(events) {
      for (const e of events) {
        if (e === 'hit') { frozen = 0.03; flash = 1; vibrate(15); tick(620); }
        if (e === 'drive') trail = 0.35;
        if (e === 'bounce') tick(420);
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
    unlockAudio() { if (getSettings().sound && !audio) tick(1); },
  };
}
