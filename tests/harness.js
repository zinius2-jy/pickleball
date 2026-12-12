const tests = [];
export function test(name, fn) { tests.push({ name, fn }); }
export function assert(cond, msg = 'assertion failed') { if (!cond) throw new Error(msg); }
export function assertEqual(a, b) { if (a !== b) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }
export function assertClose(a, b, eps = 1e-6) { if (!(Math.abs(a - b) <= eps)) throw new Error(`expected ${b} ±${eps}, got ${a}`); }
export function run() {
  let passed = 0, failed = 0; const lines = [];
  for (const t of tests) {
    try { t.fn(); passed++; lines.push(`PASS ${t.name}`); }
    catch (e) { failed++; lines.push(`FAIL ${t.name}: ${e.message}`); }
  }
  return { passed, failed, lines };
}
