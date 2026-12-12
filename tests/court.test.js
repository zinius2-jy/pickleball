import { test, assert, assertEqual } from './harness.js';
import { isIn, sideOf, inKitchen } from '../js/court.js';

test('center is in', () => assert(isIn(0, 3)));
test('sideline is in', () => assert(isIn(3.05, 3)));
test('past baseline is out', () => assert(!isIn(0, 6.8)));
test('sideOf', () => { assertEqual(sideOf(1), 'player'); assertEqual(sideOf(-1), 'ai'); });
test('kitchen line is kitchen', () => assert(inKitchen(-2.13)));
test('beyond kitchen', () => assert(!inKitchen(2.2)));
