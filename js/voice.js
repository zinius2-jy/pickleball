// Effort grunts by formant synthesis (Klatt-style), rendered to samples:
// a glottal pulse train with jitter, shimmer and breath noise, sent through five
// resonators (the vocal tract) whose frequencies glide from vowel to vowel.

// Adult male formants [frequency Hz, bandwidth Hz]; the opponent's voice scales them up.
const VOWEL = {
  ae: [[660, 80], [1700, 100], [2400, 150], [3400, 250], [4200, 300]], // "ha" as in "hat"
  a: [[750, 90], [1150, 110], [2450, 170], [3400, 250], [4300, 300]],  // "ah"
  uh: [[620, 90], [1200, 110], [2400, 170], [3400, 250], [4300, 300]], // "uh"
  p: [[300, 140], [900, 160], [2200, 220], [3300, 260], [4200, 300]],   // lips closing: "hup"
};

export const VOICES = {
  me: { f0: 128, fScale: 1.0, breath: 0.22 }, // low voice
  ai: { f0: 225, fScale: 1.17, breath: 0.3 }, // higher voice, shorter vocal tract
};

// path: [time fraction, vowel]; pitch: [time fraction, f0 multiplier]; fry: when the voice breaks into creak.
const SHOTS = {
  drive: { dur: 0.38, voiceOn: 0.03, fry: 0.7, effort: 1,
    path: [[0, 'ae'], [0.3, 'a'], [1, 'uh']], pitch: [[0, 1.15], [0.15, 1.3], [0.45, 1.15], [1, 0.75]] },
  dink: { dur: 0.17, voiceOn: 0.02, fry: 2, effort: 0.6,
    path: [[0, 'uh'], [0.65, 'uh'], [1, 'p']], pitch: [[0, 1.15], [0.4, 1.2], [1, 0.95]] },
};

function along(points, u) {
  for (let i = 1; i < points.length; i++) {
    if (u <= points[i][0]) {
      const [u0, a] = points[i - 1], [u1, b] = points[i];
      return [a, b, (u - u0) / Math.max(1e-9, u1 - u0)];
    }
  }
  const last = points[points.length - 1][1];
  return [last, last, 0];
}

function pitchAt(S, u) { const [a, b, k] = along(S.pitch, u); return a + (b - a) * k; }

function formantsAt(S, V, u) {
  const [a, b, k] = along(S.path, u);
  return VOWEL[a].map(([f, bw], i) => [(f + (VOWEL[b][i][0] - f) * k) * V.fScale, bw + (VOWEL[b][i][1] - bw) * k]);
}

// Rosenberg glottal flow over one period, phase 0..1.
const OPEN = 0.5, RISE = OPEN * 0.68, FALL = OPEN - RISE;
function flow(ph) {
  if (ph < RISE) return 0.5 * (1 - Math.cos(Math.PI * ph / RISE));
  if (ph < OPEN) return Math.cos((Math.PI / 2) * (ph - RISE) / FALL);
  return 0;
}

export function synthGrunt(voice, shot, sr, rng = Math.random) {
  const V = VOICES[voice], S = SHOTS[shot];
  const n = Math.round(S.dur * sr);
  const out = new Float32Array(n);
  const randn = () => { let s = 0; for (let i = 0; i < 6; i++) s += rng(); return (s - 3) / 0.707; };

  const who = 1 + 0.04 * Math.max(-2, Math.min(2, randn())); // this grunt's overall pitch
  let ph = 0, f0 = V.f0 * pitchAt(S, 0) * who, shimmer = 1, prevFlow = 0;
  const res = VOWEL.a.map(() => ({ a: 0, b: 0, c: 0, y1: 0, y2: 0 }));
  const voiceOn = Math.floor(S.voiceOn * sr), attack = Math.floor(0.015 * sr);

  for (let i = 0; i < n; i++) {
    const u = i / n;
    // Update the vocal tract every 32 samples.
    if ((i & 31) === 0) {
      formantsAt(S, V, u).forEach(([f, bw], k) => {
        const r = res[k], c = -Math.exp(-2 * Math.PI * bw / sr), b = 2 * Math.exp(-Math.PI * bw / sr) * Math.cos(2 * Math.PI * f / sr);
        r.a = 1 - b - c; r.b = b; r.c = c;
      });
    }
    // Glottal source: a new period draws its own jitter and shimmer; past `fry` the voice creaks.
    ph += f0 / sr;
    if (ph >= 1) {
      ph -= 1;
      const creak = u > S.fry;
      f0 = V.f0 * pitchAt(S, u) * who * (1 + (creak ? 0.12 : 0.015) * randn()) * (creak ? 0.5 : 1);
      shimmer = 1 + (creak ? 0.3 : 0.08) * randn();
    }
    const fl = flow(ph), src = (fl - prevFlow) * (sr / f0) * 0.1; prevFlow = fl;

    // Loudness of voice and breath over time.
    let voiceAmp = 0;
    if (i >= voiceOn) {
      const v = i - voiceOn;
      voiceAmp = Math.min(1, v / attack) * (u < 0.5 ? 1 : Math.pow(1 - (u - 0.5) / 0.5, 1.6)) * S.effort;
    }
    const hAmp = i < voiceOn ? i / voiceOn : Math.max(0, 1 - (i - voiceOn) / (0.05 * sr));
    const breath = (rng() * 2 - 1) * (0.35 * hAmp + V.breath * voiceAmp * (ph < OPEN ? 1 : 0.4));

    let x = src * voiceAmp * shimmer + breath;
    for (const r of res) { const y = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = y; x = y; }
    out[i] = x;
  }

  // Normalise, add a little effort saturation, and fade the ends so there are no clicks.
  let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(out[i]));
  const fadeIn = Math.floor(0.004 * sr), fadeOut = Math.floor(0.012 * sr), drive = 1.6, norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    let v = Math.tanh((out[i] / (p || 1)) * drive) / norm * 0.9;
    if (i < fadeIn) v *= i / fadeIn;
    if (i > n - fadeOut) v *= (n - i) / fadeOut;
    out[i] = v;
  }
  return out;
}
