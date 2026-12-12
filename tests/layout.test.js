import { test, assert } from './harness.js';
import { computeLayout, project } from '../js/layout.js';

test('layout landscape', () => assert(computeLayout(800, 400).rotateHint));
test('layout portrait', () => assert(!computeLayout(390, 844).rotateHint));
test('far side projects higher and smaller', () => { const L = computeLayout(390, 844); const near = project(L, 0, 5, 0), far = project(L, 0, -5, 0); assert(far.sy < near.sy && far.r < near.r); });
test('court fits on screen', () => { const L = computeLayout(390, 844); for (const [x, y] of [[-3.05, -6.705], [3.05, 6.705]]) { const p = project(L, x, y, 0); assert(p.sx >= 0 && p.sx <= 390 && p.sy >= 0 && p.sy <= 844, JSON.stringify(p)); } });
test('height lifts ball up the screen', () => { const L = computeLayout(390, 844); assert(project(L, 0, 3, 1).sy < project(L, 0, 3, 0).sy); });
test('hud clears the notch', () => { const L = computeLayout(390, 844, 47); assert(L.hudY - 20 >= 47, 'hudY ' + L.hudY); const far = project(L, 0, -7.4, 0); assert(far.sy > L.hudY + 20); });
test('bogus zero height does not trap on rotate hint', () => assert(!computeLayout(390, 0).rotateHint));
test('near-square portrait-ish size shows no rotate hint', () => assert(!computeLayout(420, 400).rotateHint));
test('far baseline is drawn about half as wide as the near one', () => {
  const L = computeLayout(390, 844);
  const w = (y) => project(L, 3.05, y, 0).sx - project(L, -3.05, y, 0).sx;
  const k = w(-6.705) / w(6.705);
  assert(k > 0.45 && k < 0.62, 'ratio ' + k);
});
test('far half is foreshortened: shorter on screen than the near half', () => {
  const L = computeLayout(390, 844);
  const far = project(L, 0, -6.705, 0).sy, net = project(L, 0, 0, 0).sy, near = project(L, 0, 6.705, 0).sy;
  assert(net - far < 0.75 * (near - net), `far ${net - far} near ${near - net}`);
});
