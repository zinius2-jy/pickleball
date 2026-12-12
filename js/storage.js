const DEFAULTS = { vibrate: true, sound: false, music: true, autoMove: false, grunt: true, tutorialSeen: false };

// Wraps localStorage; if it is blocked (e.g. private browsing) values live in memory only.
export function createStorage(ls) {
  if (ls === undefined) { try { ls = globalThis.localStorage; } catch { ls = null; } }
  const mem = new Map();
  const get = (k) => { try { const v = ls.getItem(k); if (v !== null) return v; } catch {} return mem.has(k) ? mem.get(k) : null; };
  const set = (k, v) => { mem.set(k, v); try { ls.setItem(k, v); } catch {} };
  return {
    getBest() { const n = parseInt(get('pb.best'), 10); return Number.isFinite(n) && n > 0 ? n : 1; },
    setBest(n) { set('pb.best', String(n)); },
    getSettings() { try { return { ...DEFAULTS, ...JSON.parse(get('pb.settings') || '{}') }; } catch { return { ...DEFAULTS }; } },
    setSettings(obj) { set('pb.settings', JSON.stringify({ ...this.getSettings(), ...obj })); },
  };
}
