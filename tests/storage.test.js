import { test, assertEqual } from './harness.js';
import { createStorage } from '../js/storage.js';

test('storage survives throwing localStorage', () => { const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }; const st = createStorage(bad); st.setBest(4); assertEqual(st.getBest(), 4); assertEqual(st.getSettings().sound, false); });
test('storage persists', () => { const m = new Map(); const ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; createStorage(ls).setBest(3); assertEqual(createStorage(ls).getBest(), 3); });
test('storage defaults', () => { const st = createStorage({ getItem: () => null, setItem() {} }); assertEqual(st.getBest(), 1); const d = st.getSettings(); assertEqual(d.vibrate, true); assertEqual(d.music, true); assertEqual(d.autoMove, false); assertEqual(d.grunt, true); assertEqual(d.tutorialSeen, false); });
test('storage ignores corrupt json', () => { const st = createStorage({ getItem: () => '{oops', setItem() {} }); assertEqual(st.getSettings().vibrate, true); });
test('storage survives a localStorage getter that throws', () => { const desc = Object.getOwnPropertyDescriptor(window, 'localStorage'); Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } }); try { const st = createStorage(); st.setBest(2); assertEqual(st.getBest(), 2); } finally { Object.defineProperty(window, 'localStorage', desc); } });
