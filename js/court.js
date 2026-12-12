import { CFG } from './config.js';

export function isIn(x, y) {
  return Math.abs(x) <= CFG.COURT_HALF_W && Math.abs(y) <= CFG.COURT_HALF_L;
}

export function sideOf(y) {
  return y > 0 ? 'player' : 'ai';
}

export function inKitchen(y) {
  return Math.abs(y) <= CFG.KITCHEN;
}
