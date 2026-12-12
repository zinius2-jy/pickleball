// Maps court metres to screen pixels like a camera behind and above the near baseline:
// things shrink with distance (1/depth), so the far court is smaller and flatter.
const VIEW_HALF_L = 7.4; // metres shown beyond the net on each side
const VIEW_HALF_W = 3.7;
const FAR_SCALE = 0.55;  // far edge drawn at this fraction of the near edge's size
const D_NEAR = (2 * VIEW_HALF_L) * FAR_SCALE / (1 - FAR_SCALE); // camera distance to the near edge, metres
const HEIGHT_K = 0.85;   // heights drawn slightly squashed, as before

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
  const depth = D_NEAR + (VIEW_HALF_L - y); // distance from the camera
  const r = D_NEAR / depth;                  // 1 at the near edge, FAR_SCALE at the far edge
  // Ground rows: near edge at L.bottom, far edge at L.top, spaced like 1/depth.
  const groundY = L.bottom - (1 - r) / (1 - FAR_SCALE) * (L.bottom - L.top);
  return { sx: L.originX + x * L.scale * r, sy: groundY - z * L.scale * r * HEIGHT_K, r };
}
