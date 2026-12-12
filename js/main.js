import { createState, update, pause } from './game.js';
import { createSwipeTracker } from './swipe.js';
import { computeLayout } from './layout.js';
import { render } from './render.js';
import { createFx } from './fx.js';
import { createAudio, soundsFor } from './audio.js';
import { createStorage } from './storage.js';
import { stickVector, zoneOf } from './stick.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const storage = createStorage();
let settings = storage.getSettings();
const fx = createFx(() => settings);
const audio = createAudio(() => settings);
const tracker = createSwipeTracker();

let best = storage.getBest();
let state = createState({ level: best, rng: Math.random, tutorialSeen: settings.tutorialSeen, manual: !settings.autoMove });
let layout = computeLayout(window.innerWidth, window.innerHeight);
let input = { swipe: null, tap: false };
const trail = [];
let t = 0, last = performance.now();
let hintDismissed = false; // a tap on the rotate hint lets the player continue anyway
let lastW = 0, lastH = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const insetTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0;
  const wasLandscape = lastW > lastH;
  lastW = w; lastH = h;
  if ((w > h) !== wasLandscape) hintDismissed = false;
  layout = computeLayout(w, h, insetTop);
  if (hintDismissed) layout.rotateHint = false;
  if (layout.rotateHint) state = pause(state);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

// --- touch input ---
// Manual mode: a touch on the left half during play is the movement stick; the right half swipes to hit.
// Everything else (menus, auto mode) goes to the swipe tracker: first finger only.
const downs = new Map();
let stick = null; // { id, ox, oy, x, y }
const STICK_PHASES = ['serve', 'rally', 'pointEnd'];
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  if (state.manual && !stick && STICK_PHASES.includes(state.phase) && !layout.rotateHint && zoneOf(e.clientX, layout.w) === 'move') {
    stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    return;
  }
  downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  tracker.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
});
canvas.addEventListener('pointerup', (e) => {
  e.preventDefault();
  if (stick && e.pointerId === stick.id) { stick = null; return; }
  const d = downs.get(e.pointerId); downs.delete(e.pointerId);
  const swipe = tracker.up(e.pointerId, e.clientX, e.clientY, e.timeStamp);
  if (layout.rotateHint) { hintDismissed = true; layout.rotateHint = false; return; }
  if (!swipe) return;
  const menuPhase = state.phase === 'title' || state.phase === 'matchEnd' || state.phase === 'paused';
  const isTap = d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 20 && e.timeStamp - d.t < 300;
  if (swipe.kind === 'hit') input.swipe = swipe;
  if (isTap || menuPhase) input.tap = true;
});
canvas.addEventListener('pointermove', (e) => {
  if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; return; }
  tracker.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
});
canvas.addEventListener('pointercancel', (e) => {
  if (stick && e.pointerId === stick.id) { stick = null; return; }
  downs.delete(e.pointerId); tracker.cancel(e.pointerId);
});
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('visibilitychange', () => { if (document.hidden) { state = pause(state); stick = null; } });

// --- settings menu (DOM) ---
const menu = document.getElementById('menu');
const vib = document.getElementById('opt-vibrate');
const snd = document.getElementById('opt-sound');
const mus = document.getElementById('opt-music');
const mov = document.getElementById('opt-move');
const gru = document.getElementById('opt-grunt');
const sndBtn = document.getElementById('snd');
function syncMenu() {
  vib.textContent = `진동 ${settings.vibrate ? '켬' : '끔'}`;
  snd.textContent = `소리 ${settings.sound ? '켬' : '끔'}`;
  // mus/sndBtn may be missing if an older cached index.html is paired with this script.
  if (mov) mov.textContent = `이동: ${settings.autoMove ? '자동' : '직접'}`;
  if (gru) gru.textContent = `기합 ${settings.grunt ? '켬' : '끔'}`;
  if (mus) mus.textContent = `음악 ${settings.music ? '켬' : '끔'}`;
  if (sndBtn) { sndBtn.textContent = settings.sound ? '🔊' : '🔇'; sndBtn.setAttribute('aria-label', settings.sound ? '소리 끄기' : '소리 켜기'); }
}
function toggleSound() { storage.setSettings({ sound: !settings.sound }); settings = storage.getSettings(); syncMenu(); audio.unlock(); }
document.getElementById('gear').addEventListener('click', () => {
  menu.hidden = !menu.hidden;
  if (!menu.hidden) state = pause(state);
  syncMenu();
});
vib.addEventListener('click', () => { storage.setSettings({ vibrate: !settings.vibrate }); settings = storage.getSettings(); syncMenu(); });
snd.addEventListener('click', toggleSound);
if (sndBtn) sndBtn.addEventListener('click', toggleSound);
if (mov) mov.addEventListener('click', () => {
  storage.setSettings({ autoMove: !settings.autoMove }); settings = storage.getSettings();
  state = { ...state, manual: !settings.autoMove }; stick = null; syncMenu();
});
if (gru) gru.addEventListener('click', () => { storage.setSettings({ grunt: !settings.grunt }); settings = storage.getSettings(); syncMenu(); audio.unlock(); if (settings.grunt) audio.play('grunt-me-drive'); });
if (mus) mus.addEventListener('click', () => { storage.setSettings({ music: !settings.music }); settings = storage.getSettings(); syncMenu(); audio.unlock(); });
if (!navigator.vibrate) vib.hidden = true;
syncMenu();

// --- main loop ---
function frame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; t += dt;
  // Some browsers report a wrong size at load and never fire resize: re-check every frame.
  if (window.innerWidth !== lastW || window.innerHeight !== lastH) resize();
  fx.update(dt);
  if (!layout.rotateHint && menu.hidden && !fx.frozen) {
    input.move = stick ? stickVector(stick.x - stick.ox, stick.y - stick.oy) : null;
    state = update(state, dt, input);
    input = { swipe: null, tap: false };
    fx.onEvents(state.events);
    for (const name of soundsFor(state.events, state, settings)) audio.play(name);
  }
  if (state.events.includes('drive')) trail.length = 0;
  trail.push({ x: state.ball.x, y: state.ball.y, z: state.ball.z });
  if (trail.length > 8) trail.shift();

  if (state.level > best) { best = state.level; storage.setBest(best); }
  if (state.tutorialSeen && !settings.tutorialSeen) { storage.setSettings({ tutorialSeen: true }); settings = storage.getSettings(); }

  audio.update(state.phase, !menu.hidden || layout.rotateHint, document.hidden);
  render(ctx, layout, state, fx, { best, t, trail, stick });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Offline support. If registration fails the game still runs online.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // When a new version takes over an already-controlled page, reload once so the new code runs.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Read-only hook for automated checks.
window.__pb = { get state() { return state; }, get t() { return t; }, get input() { return input; } };
