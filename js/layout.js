// Maps court metres to screen pixels with a light perspective (far side smaller).
const VIEW_HALF_L = 7.4; // metres shown beyond the net on each side
const VIEW_HALF_W = 3.7;
const FAR_SCALE = 0.72;

// insetTop: the notch / status-bar height in CSS px (env(safe-area-inset-top)).
export function computeLayout(w, h, insetTop = 0) {
  // Only clearly landscape sizes; a bogus 0 height (some in-app browsers at load) never traps the player.
  const rotateHint = h > 0 && w > h * 1.2;
  const hudY = insetTop + Math.max(28, h * 0.045);
  const top = Math.max(h * 0.11, hudY + 34), bottom = h * 0.84;
  const scale = (w / 2) / VIEW_HALF_W; // px per metre at the near baseline
  return { w, h, rotateHint, scale, originX: w / 2, top, bottom, hudY };
}

export function project(L, x, y, z) {
  const t = (y + VIEW_HALF_L) / (2 * VIEW_HALF_L); // 0 far .. 1 near
  const r = FAR_SCALE + (1 - FAR_SCALE) * t;
  const groundY = L.top + t * (L.bottom - L.top);
  return { sx: L.originX + x * L.scale * r, sy: groundY - z * L.scale * r * 0.85, r };
}
