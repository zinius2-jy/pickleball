import { test, assert, assertEqual, assertClose } from './harness.js';
import { classifySwipe, createSwipeTracker } from '../js/swipe.js';

test('short slow upward = dink', () => { const s = classifySwipe({ x0: 200, y0: 600, t0: 0, x1: 200, y1: 540, t1: 200 }); assertEqual(s.kind, 'hit'); assertEqual(s.shot, 'dink'); assertClose(s.dirX, 0); });
test('long fast upward = drive', () => { const s = classifySwipe({ x0: 200, y0: 700, t0: 0, x1: 200, y1: 450, t1: 120 }); assertEqual(s.shot, 'drive'); });
test('up-right gives positive dirX', () => { const s = classifySwipe({ x0: 200, y0: 600, t0: 0, x1: 260, y1: 500, t1: 150 }); assert(s.dirX > 0.5); });
test('tiny touch ignored', () => assertEqual(classifySwipe({ x0: 200, y0: 600, t0: 0, x1: 205, y1: 595, t1: 30 }).kind, 'ignore'));
test('downward swipe ignored', () => assertEqual(classifySwipe({ x0: 200, y0: 500, t0: 0, x1: 200, y1: 620, t1: 100 }).kind, 'ignore'));
test('sideways swipe ignored', () => assertEqual(classifySwipe({ x0: 100, y0: 600, t0: 0, x1: 250, y1: 590, t1: 100 }).kind, 'ignore'));
test('second pointer ignored', () => { const tr = createSwipeTracker(); tr.down(1, 200, 600, 0); tr.down(2, 50, 50, 10); assertEqual(tr.up(2, 50, 0, 50), null); const s = tr.up(1, 200, 450, 120); assertEqual(s.kind, 'hit'); });
test('resting thumb then fast flick is a drive', () => { const tr = createSwipeTracker(); tr.down(1, 200, 700, 0); tr.move(1, 200, 698, 900); tr.move(1, 200, 640, 960); const s = tr.up(1, 200, 520, 1000); assertEqual(s.kind, 'hit'); assertEqual(s.shot, 'drive'); });
test('ordinary fast flick stays in the court', () => { const s = classifySwipe({ x0: 200, y0: 700, t0: 0, x1: 200, y1: 450, t1: 150 }); assert(s.strength <= 1.1, 'strength ' + s.strength); });
