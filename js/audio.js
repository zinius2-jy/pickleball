// All sound is synthesised with WebAudio: no files to download, works offline.
import { synthGrunt } from './voice.js';

// Which sounds a frame's game events should make.
// After a hit the ball heads away from the hitter: towards y<0 means I hit it.
export function soundsFor(events, s, settings = {}) {
  const out = [];
  if (events.includes('hit')) {
    const shot = events.includes('drive') ? 'drive' : 'dink';
    out.push(shot);
    if (settings.grunt !== false && s.ball) out.push(`grunt-${s.ball.vy < 0 ? 'me' : 'ai'}-${shot}`);
  }
  if (events.includes('bounce')) out.push('bounce');
  if (events.includes('point') || events.includes('fault')) {
    const mine = s.lastResult && s.lastResult.winner === 'player';
    if (s.match && s.match.winner) out.push(s.match.winner === 'player' ? 'win-match' : 'lose-match');
    else out.push(mine ? 'win-point' : 'lose-point');
  }
  return out;
}

export function musicShouldPlay(settings, phase, menuOpen, hidden) {
  return !!(settings.sound && settings.music) && phase !== 'paused' && !menuOpen && !hidden;
}

// A bright 4-bar loop in C major (C - Am - F - G), eighth-note steps. MIDI numbers, null = rest.
const _ = null;
const bassBar = (r) => [r, _, r + 12, _, r, _, r + 12, r + 7];
export const MUSIC = {
  bpm: 124,
  steps: 32,
  melody: [
    76, _, 79, _, 84, _, 79, 76,
    74, _, 72, _, 69, _, 72, _,
    77, _, 81, _, 84, _, 81, 77,
    79, _, 74, _, 71, 74, 79, _,
  ],
  bass: [...bassBar(36), ...bassBar(33), ...bassBar(29), ...bassBar(31)],
};

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

export function createAudio(getSettings) {
  let ctx = null, master = null, musicBus = null, noise = null;
  let nextT = 0, step = 0, musicOn = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
    return ctx;
  }

  // A pitched blip with a fast decay. f1 → f2 is a pitch slide.
  function tone(t, f1, f2, dur, type, gain, dest = master) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // A short filtered noise burst: the "click" of paddle on ball, or a shaker in the music.
  function hiss(t, dur, gain, freq, dest = master) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // A tennis-style grunt: a synthesized voice (voice.js) with a short court reverb.
  // Me: close and dry. Opponent: farther away, so quieter and more reverb.
  let room = null;
  function roomVerb() {
    if (room) return room;
    const len = Math.floor(ctx.sampleRate * 0.35), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * 0.5;
    }
    room = ctx.createConvolver(); room.buffer = ir; room.connect(master);
    return room;
  }
  function grunt(voice, shot, dry, wet) {
    const samples = synthGrunt(voice, shot, ctx.sampleRate);
    const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.getChannelData(0).set(samples);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = dry;
    const w = ctx.createGain(); w.gain.value = wet;
    src.connect(g).connect(master);
    src.connect(w).connect(roomVerb());
    src.start(ctx.currentTime + 0.01);
  }

  function notes(seq, gap, type, gain, lastLen) {
    const t0 = ctx.currentTime + 0.02;
    seq.forEach((n, i) => tone(t0 + i * gap, hz(n), hz(n), i === seq.length - 1 ? lastLen : gap * 1.1, type, gain));
  }

  const SFX = {
    // The hollow "pok" of a pickleball paddle.
    dink() { const t = ctx.currentTime; tone(t, 1050, 640, 0.07, 'sine', 0.5); hiss(t, 0.02, 0.25, 2500); },
    drive() { const t = ctx.currentTime; tone(t, 1300, 700, 0.09, 'triangle', 0.6); tone(t, 650, 380, 0.06, 'sine', 0.35); hiss(t, 0.035, 0.45, 3000); },
    bounce() { const t = ctx.currentTime; tone(t, 260, 120, 0.08, 'sine', 0.45); hiss(t, 0.015, 0.1, 800); },
    // Me: lower voice, close by. Opponent: higher voice, farther away (quieter).
    'grunt-me-drive'() { grunt('me', 'drive', 0.55, 0.12); },
    'grunt-me-dink'() { grunt('me', 'dink', 0.3, 0.06); },
    'grunt-ai-drive'() { grunt('ai', 'drive', 0.28, 0.16); },
    'grunt-ai-dink'() { grunt('ai', 'dink', 0.15, 0.08); },
    'win-point'() { notes([84, 91], 0.09, 'square', 0.08, 0.22); },
    'lose-point'() { notes([76, 71], 0.11, 'triangle', 0.2, 0.25); },
    'win-match'() { notes([72, 76, 79, 84], 0.12, 'square', 0.09, 0.5); },
    'lose-match'() { notes([79, 76, 72, 67], 0.16, 'triangle', 0.22, 0.5); },
  };

  function scheduleMusic() {
    const stepLen = 60 / MUSIC.bpm / 2;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.25) {
      const m = MUSIC.melody[step], b = MUSIC.bass[step];
      if (m !== null) tone(nextT, hz(m), hz(m), stepLen * 1.6, 'square', 0.035, musicBus);
      if (b !== null) tone(nextT, hz(b), hz(b), stepLen * 1.8, 'triangle', 0.16, musicBus);
      if (step % 2 === 1) hiss(nextT, 0.03, 0.04, 7000, musicBus);
      step = (step + 1) % MUSIC.steps;
      nextT += stepLen;
    }
  }

  return {
    // Call from a touch handler: browsers only allow sound to start after a user gesture.
    unlock() {
      if (!getSettings().sound) return;
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    play(name) {
      if (!getSettings().sound || !ctx || ctx.state !== 'running' || !SFX[name]) return;
      try { SFX[name](); } catch {}
    },
    // Call every frame.
    update(phase, menuOpen, hidden) {
      if (!ctx) return;
      try {
        if (hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); return; }
        if (ctx.state !== 'running') return;
        const want = musicShouldPlay(getSettings(), phase, menuOpen, hidden);
        if (want !== musicOn) {
          musicOn = want;
          const t = ctx.currentTime;
          musicBus.gain.cancelScheduledValues(t);
          musicBus.gain.setValueAtTime(musicBus.gain.value, t);
          musicBus.gain.linearRampToValueAtTime(want ? 1 : 0, t + 0.3);
        }
        if (musicOn) scheduleMusic();
      } catch {}
    },
  };
}
