import { test, assert, assertEqual } from './harness.js';
import { soundsFor, MUSIC, musicShouldPlay } from '../js/audio.js';

const st = (winner, matchWinner = null) => ({ phase: 'pointEnd', lastResult: winner ? { winner } : null, match: { winner: matchWinner } });

test('dink hit makes the soft pok', () => assertEqual(soundsFor(['hit'], st(), { grunt: false }).join(), 'dink'));
test('drive replaces the soft pok with the hard one', () => assertEqual(soundsFor(['hit', 'drive'], st(), { grunt: false }).join(), 'drive'));
const hitBy = (who) => ({ ...st(), ball: { vy: who === 'me' ? -8 : 8 } });
test('my drive comes with a big grunt from me', () => assertEqual(soundsFor(['hit', 'drive'], hitBy('me'), { grunt: true }).join(), 'drive,grunt-me-drive'));
test('opponent dink comes with a light grunt from the opponent', () => assertEqual(soundsFor(['hit'], hitBy('ai'), { grunt: true }).join(), 'dink,grunt-ai-dink'));
test('grunts are on unless switched off', () => assertEqual(soundsFor(['hit'], hitBy('me')).join(), 'dink,grunt-me-dink'));
test('bounce sound', () => assertEqual(soundsFor(['bounce'], st()).join(), 'bounce'));
test('point sound depends on who won', () => {
  assertEqual(soundsFor(['point'], st('player')).join(), 'win-point');
  assertEqual(soundsFor(['fault'], st('ai')).join(), 'lose-point');
});
test('last point plays the match sound instead', () => {
  assertEqual(soundsFor(['point'], st('player', 'player')).join(), 'win-match');
  assertEqual(soundsFor(['point'], st('ai', 'ai')).join(), 'lose-match');
});
test('music loop is 32 steps of C-major notes', () => {
  assertEqual(MUSIC.steps, 32);
  for (const part of [MUSIC.melody, MUSIC.bass]) {
    assertEqual(part.length, 32);
    for (const n of part) if (n !== null) assert(Number.isInteger(n) && n >= 28 && n <= 96 && [0, 2, 4, 5, 7, 9, 11].includes(n % 12), 'note ' + n);
  }
});
test('music plays only when sound and music are on and the game is in front', () => {
  const on = { sound: true, music: true };
  assert(musicShouldPlay(on, 'rally', false, false));
  assert(musicShouldPlay(on, 'title', false, false));
  assert(!musicShouldPlay({ sound: false, music: true }, 'rally', false, false));
  assert(!musicShouldPlay({ sound: true, music: false }, 'rally', false, false));
  assert(!musicShouldPlay(on, 'paused', false, false));
  assert(!musicShouldPlay(on, 'rally', true, false));
  assert(!musicShouldPlay(on, 'rally', false, true));
});
