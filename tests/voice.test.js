import { test, assert } from './harness.js';
import { synthGrunt } from '../js/voice.js';

const SR = 44100;
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
// Fundamental by autocorrelation over 70-500 Hz.
function f0(x) {
  let best = 0, bestLag = 0;
  for (let lag = Math.floor(SR / 500); lag <= Math.floor(SR / 70); lag++) {
    let c = 0; for (let i = 0; i + lag < x.length; i++) c += x[i] * x[i + lag];
    if (c > best) { best = c; bestLag = lag; }
  }
  return SR / bestLag;
}
const mid = (x) => x.slice(Math.floor(0.09 * SR), Math.floor(0.15 * SR));

test('drive grunt is about 0.38 s, dink is shorter', () => {
  const d = synthGrunt('me', 'drive', SR, seeded(1)), k = synthGrunt('me', 'dink', SR, seeded(1));
  assert(Math.abs(d.length / SR - 0.38) < 0.02, 'drive ' + d.length / SR);
  assert(k.length < d.length * 0.6, 'dink ' + k.length / SR);
});
test('grunt is loud but never clips', () => { const p = peak(synthGrunt('ai', 'drive', SR, seeded(2))); assert(p > 0.5 && p <= 1, 'peak ' + p); });
test('grunt fades in and out without clicks', () => {
  const x = synthGrunt('me', 'drive', SR, seeded(3)), p = peak(x);
  assert(peak(x.slice(0, 88)) < 0.1 * p, 'start'); assert(peak(x.slice(x.length - 220)) < 0.1 * p, 'end');
});
test('my voice is low, the opponent\'s is high', () => {
  const me = f0(mid(synthGrunt('me', 'drive', SR, seeded(4)))), ai = f0(mid(synthGrunt('ai', 'drive', SR, seeded(4))));
  assert(me > 110 && me < 200, 'me ' + me); assert(ai > 200 && ai < 340, 'ai ' + ai);
});
test('every grunt is a little different', () => {
  const a = synthGrunt('me', 'drive', SR, seeded(5)), b = synthGrunt('me', 'drive', SR, seeded(6));
  let diff = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) diff += Math.abs(a[i] - b[i]);
  assert(diff / a.length > 0.01, 'diff ' + diff / a.length);
});
test('grunt has breath in it, not a pure tone', () => {
  // The "h" onset: before voicing starts there is already noise energy.
  const x = synthGrunt('me', 'drive', SR, seeded(7));
  assert(rms(x.slice(Math.floor(0.008 * SR), Math.floor(0.022 * SR))) > 0.01, 'no breath at onset');
});
