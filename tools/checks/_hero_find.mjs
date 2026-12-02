// Hero findability in a real frame (R5, HERO ANIMATOR; fresh-observer M1 scored it 3/10, LOCK 6.4 dual-value rule).
// DOM-free: takes two decoded 640x360 captures (the 'final' view and the 'layerid' view) and measures how the hero's
// pixels separate from what is right behind them. Used by tools/checks/hero.mjs (browser part); the leading '_' keeps tools/check.mjs from running it as a check.
//
//   edge    share of the backdrop pixels touching the hero's silhouette (4-ring at 1 px) that some hero pixel within
//           2 px of them out-contrasts by OKLab dE >= EDGE_DE (the eye can trace the outline there)
//   dark    hero pixels darker than the ring's 25th-percentile luma by >= STEP (the ink cloak under the wall)
//   light   hero pixels lighter than the ring's 75th-percentile luma by >= STEP or on the reserved soul-cyan hue
//           (the mask, the scarf, the lit edges)
//   camouflage (the negative control): every hero pixel repainted with the ring's median colour (the hero painted in
//           wall tone) -> must fail
export const FIND = Object.freeze({ EDGE_DE: 0.10, STEP: 18, MIN_EDGE: 0.7, MIN_DARK: 60, MIN_LIGHT: 40 });

function oklab(r8, g8, b8) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const r = lin(r8), g = lin(g8), b = lin(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const luma = (p, i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
/** soul-cyan family: blue-green hue, saturated (the LOCK reserves it for the hero) */
const cyanish = (p, i) => p[i + 2] > p[i] + 40 && p[i + 1] > p[i] + 40 && p[i + 1] >= 0.82 * p[i + 2];   // not the water blues (g well under b)

/**
 * @param {{ width?: number, w?: number, rgba: Uint8Array }} A final view @param {{ rgba: Uint8Array }} L layerid view
 * @param {{ camouflage?: boolean }} [o]
 */
export function findability(A, L, o = {}) {
  const W = A.width ?? A.w ?? 640, H = A.height ?? A.h ?? 360, px = Uint8Array.from(A.rgba);
  const hero = new Uint8Array(W * H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
  for (let i = 0; i < W * H; i++) if (L.rgba[i * 4] === 5 && L.rgba[i * 4 + 1] === 128 && A.rgba[i * 4 + 3]) { hero[i] = 1; n++; const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const ring = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (hero[i]) continue; if (hero[i - 1] || hero[i + 1] || hero[i - W] || hero[i + W]) ring.push(i); }
  const rl = ring.map((i) => luma(px, i * 4)).sort((a, b) => a - b), q = (f) => rl[Math.min(rl.length - 1, Math.floor(rl.length * f))] ?? 0;
  if (o.camouflage) {                                        // the negative control: the hero painted in the wall's tone
    const med = ring.map((i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]).sort((a, b) => luma(a, 0) - luma(b, 0))[ring.length >> 1] ?? [0, 0, 0];
    for (let i = 0; i < W * H; i++) if (hero[i]) { px[i * 4] = med[0]; px[i * 4 + 1] = med[1]; px[i * 4 + 2] = med[2]; }
  }
  const lab = new Float32Array(W * H * 3);
  const labAt = (i) => { if (lab[i * 3] === 0 && lab[i * 3 + 1] === 0) { const v = oklab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); lab[i * 3] = v[0] + 1e-6; lab[i * 3 + 1] = v[1]; lab[i * 3 + 2] = v[2]; } return i * 3; };
  let good = 0;
  for (const i of ring) {
    const x = i % W, y = (i / W) | 0, a = labAt(i); let best = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!hero[j]) continue; const b = labAt(j); const d = Math.hypot(lab[a] - lab[b], lab[a + 1] - lab[b + 1], lab[a + 2] - lab[b + 2]); if (d > best) best = d; }
    if (best >= FIND.EDGE_DE) good++;
  }
  let dark = 0, light = 0;
  const lo = q(0.25) - FIND.STEP, hi = q(0.75) + FIND.STEP;
  for (let i = 0; i < W * H; i++) if (hero[i]) { const l = luma(px, i * 4); if (l <= lo) dark++; if (l >= hi || cyanish(px, i * 4)) light++; }
  const edge = ring.length ? good / ring.length : 0;
  const ok = n > 60 && edge >= FIND.MIN_EDGE && dark >= FIND.MIN_DARK && light >= FIND.MIN_LIGHT;
  // a 4x crop round the hero for looking at (final view, with the control's repaint when asked)
  const cx0 = Math.max(0, x0 - 24), cy0 = Math.max(0, y0 - 16), cw = Math.min(W - cx0, x1 - x0 + 48), ch = Math.min(H - cy0, y1 - y0 + 32), S = 4;
  const crop = { w: Math.max(1, cw * S), h: Math.max(1, ch * S), rgba: new Uint8Array(Math.max(1, cw * S) * Math.max(1, ch * S) * 4) };
  for (let y = 0; y < ch * S; y++) for (let x = 0; x < cw * S; x++) { const s = ((cy0 + ((y / S) | 0)) * W + cx0 + ((x / S) | 0)) * 4, d = (y * cw * S + x) * 4; crop.rgba[d] = px[s]; crop.rgba[d + 1] = px[s + 1]; crop.rgba[d + 2] = px[s + 2]; crop.rgba[d + 3] = 255; }
  return { ok, summary: { n, edge: Math.round(edge * 100) / 100, dark, light, ringLo: Math.round(q(0.25)), ringHi: Math.round(q(0.75)) }, crop };
}
