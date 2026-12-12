import { test, assert, assertEqual } from './harness.js';
import { createMatch, awardPoint, resolveBounce, resolveNet, resolveMiss, mustBounceFirst, hit, serve } from '../js/rules.js';

test('first to 5 wins', () => { let m = createMatch(); for (let i = 0; i < 5; i++) m = awardPoint(m, 'ai'); assertEqual(m.winner, 'ai'); });
test('4 points is not a win', () => { let m = createMatch(); for (let i = 0; i < 4; i++) m = awardPoint(m, 'player'); assertEqual(m.winner, null); });
test('serve changes every 2 points', () => { let m = createMatch(); m = awardPoint(m, 'player'); assertEqual(m.server, 'player'); m = awardPoint(m, 'player'); assertEqual(m.server, 'ai'); });
test('out bounce loses for hitter', () => assertEqual(resolveBounce(hit(serve('ai'), 'player'), 0, -6.9).winner, 'ai'));
test('serve into kitchen is fault', () => assertEqual(resolveBounce(serve('player'), 0, -1).reason, 'serve-fault'));
test('good serve continues', () => assert(resolveBounce(serve('player'), 0, -4).rally));
test('double bounce loses for receiver', () => { const r = resolveBounce(hit(serve('ai'), 'player'), 0, -3).rally; assertEqual(resolveBounce(r, 0, -2).winner, 'player'); });
test('net loses for hitter', () => assertEqual(resolveNet(hit(serve('ai'), 'player')).winner, 'ai'));
test('miss loses for receiver', () => assertEqual(resolveMiss(hit(serve('ai'), 'player')).winner, 'player'));
test('bounce on own side loses for hitter', () => assertEqual(resolveBounce(hit(serve('ai'), 'player'), 0, 2).reason, 'own-side'));
test('kitchen ball must bounce first', () => assert(mustBounceFirst(hit(serve('ai'), 'ai'), 1.5)));
test('deep ball can be volleyed', () => assert(!mustBounceFirst(hit(serve('ai'), 'ai'), 5)));
test('serve must bounce', () => assert(mustBounceFirst(serve('ai'), 5)));
test('awardPoint does not mutate', () => { const m = createMatch(); awardPoint(m, 'ai'); assertEqual(m.score.ai, 0); });
