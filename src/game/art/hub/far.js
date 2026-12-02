// Ford of Lamps far planes (WORLD_BIBLE §4, §10; refs S1-ford-shore, S1-ford-wheelcourt, ALT_1):
//   FAR0 (0.1)  night sky in calm banks, moon + halo rings, snow peaks sinking into horizon haze
//   FAR1 (0.25) fortress ridge, the broken Wheel (6 spokes, 12 rim segments, D10) standing in the
//               back water, its reflection directly below it (LOCK 4.8) and its long spoke shadow
//   FAR2 (0.5)  monastery ruins, flag masts and mist standing in nearer water
// Everything is painted UNLIT at final palette values: big calm masses, lighter and greyer with
// distance (LOCK 5.2), 1 detail per ~12 px (LOCK 1.2). DOM-free, seeded by position. Owner: HUB (R4).

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { fbm, rand01, hash2 } from '../../../engine/core/rng.js';
import { VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { R, G, FD, SKY, UNLIT_FAR as U, catenary, bayer } from './kit.js';

/** Layer buffer size and the layer-space offset of screen (0, 0) at the floor camera (cam.y = 184). */
export const plane = (k) => ({ w: layerExtent(G.PXW, VIEW_W, k), h: layerExtent(G.PXH, VIEW_H, k), oy: Math.floor(G.CAM_COURT.y * k), k });
/** layer x of a screen x at a mood camera */
const lx = (k, cam, sx) => sx + Math.floor(cam.x * k);

/** Horizon (far water line) on screen at the floor camera, per plane. */
export const HORIZON = Object.freeze({ far1: 250, far2: 266 });
/** Wheel centre in FAR1 space and moon centre in FAR0 space (aligned at the Wheel Court framing). */
// R4-fix (style-hub D2): the hub sits 16 px further left (screen 166 at the court framing), so the moon rides in the
// open sector under the broken rim instead of behind the hub
export const WHEEL = Object.freeze({ x: lx(G.K1, G.CAM_COURT, 166), y: 150 + Math.floor(184 * G.K1), r: G.WHEEL_R });
export const MOON = Object.freeze({ x: lx(G.K0, G.CAM_COURT, 214), y: 112 + Math.floor(184 * G.K0), r: 38 });

// ------------------------------------------------------------------------------------------ FAR0
export function paintSky(seed) {
  const P = plane(G.K0), b = new PixelBuf(P.w, P.h, U), M = R.mist, K = SKY;
  const hz = HORIZON.far1 + P.oy;
  const up = (c) => { const i = K.indexOf(c); return i < 0 ? c : i === 3 ? M[2] : K[i + 1]; };
  // sky banks: wavy, wide cloud-bank edges (never straight, never dithered)
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
    const w1 = (fbm(seed + 1, x, y * 3, 90, 3) - 0.5) * 46, w2 = (fbm(seed + 2, x, y * 2.5, 60, 2) - 0.5) * 30;
    const sy = y - P.oy;
    let c = K[0];
    if (sy + w1 > 40) c = K[1];
    if (sy + w2 > 118) c = K[2];
    if (sy + w1 * 0.6 > 196) c = K[3];
    b.set(x, y, c, U, 0, 0);
  }
  // stars: sparse single pixels in the two dark banks, a few brighter ones
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rand01(seed + 3, i, 0) * P.w), y = Math.floor(rand01(seed + 4, i, 0) * 120) + P.oy - 10;
    if (b.colorAt(x, y) !== K[0] && b.colorAt(x, y) !== K[1]) continue;
    b.set(x, y, rand01(seed + 5, i, 0) > 0.8 ? M[3] : M[1], U, 0, 0);
  }
  // moon halo rings (crisp palette rings, irregular edge), then the disc with two mare patches
  const { x: mx, y: my, r } = MOON;
  for (let y = my - r - 60; y <= my + r + 60; y++) for (let x = mx - r - 80; x <= mx + r + 80; x++) {
    if (!b.inside(x, y)) continue;
    const d = Math.hypot(x - mx, (y - my) * 1.15) + (fbm(seed + 6, x, y, 16, 2) - 0.5) * 12;
    const cur = b.colorAt(x, y);
    // R4-fix (style-hub V2): two rings out to about 60 px (were three out to ~90): the halo was the largest bright
    // shape in the court frame and out-pulled the play plane
    if (d < r + 8) b.set(x, y, M[1], U, 0, 0);
    else if (d < r + 22 && K.indexOf(cur) >= 0 && K.indexOf(cur) < 3) b.set(x, y, K[3], U, 0, 0);
  }
  for (let y = my - r; y <= my + r; y++) for (let x = mx - r; x <= mx + r; x++) {
    const d = Math.hypot(x + 0.5 - mx, y + 0.5 - my);
    if (d > r) continue;
    const mare = fbm(seed + 7, x, y, 13, 2) > 0.6 && d < r - 4;
    // painted at its final value with no emissive (R4-fix C1): at 70 the disc bloomed past mist 4 and snapped to
    // #efeaf5, so the sliver behind the roof was the brightest thing in the Shore framing
    b.set(x, y, d > r - 1.5 ? M[3] : mare ? M[3] : M[4], U, 0, 0);
  }
  // thin moonlit cloud streaks (long clusters, 2-4 px tall)
  for (let i = 0; i < 5; i++) {
    const cx = Math.floor(rand01(seed + 8, i, 1) * P.w), cy = P.oy + 50 + Math.floor(rand01(seed + 8, i, 2) * 120), len = 40 + Math.floor(rand01(seed + 8, i, 3) * 60);
    for (let x = cx - len; x <= cx + len; x++) {
      const t = 1 - Math.abs(x - cx) / len, th = Math.round(Math.sqrt(t) * (3 + fbm(seed + 9, x, i * 40, 26, 2) * 6));
      for (let k = 0; k < th; k++) {
        const y = cy + k - (th >> 1) + Math.round((fbm(seed + 10, x, i, 40, 1) - 0.5) * 6), cur = b.colorAt(x, y);
        if (K.indexOf(cur) >= 0 && (k === 0 || K.indexOf(cur) < 3)) b.set(x, y, up(cur), U, 0, 0);
      }
    }
  }
  // snow peaks: two clean tones per flank + snow (no rock speckle), low under the moon so it rides open sky
  const PK = [[40, 150, 0.9, 0.7], [128, 84, 1.05, 0.8], [196, 166, 0.8, 0.9], [392, 172, 0.9, 0.6], [448, 58, 0.8, 1.0], [530, 118, 0.9, 0.75], [628, 44, 0.85, 1.1], [704, 128, 0.9, 0.8]];
  const top = new Float32Array(P.w + 16);
  for (let x = -8; x < P.w + 8; x++) {
    let t = 1e9;
    for (const [px, py, sl, sr] of PK) { const yy = P.oy + py + Math.abs(x - px) * (x < px ? sl : sr); if (yy < t) t = yy; }
    top[x + 8] = t + (fbm(seed + 14, x, 0, 8, 2) - 0.5) * 8 + (fbm(seed + 15, x, 0, 34, 2) - 0.5) * 22;
  }
  const topAt = (x) => top[Math.max(0, Math.min(P.w + 15, Math.round(x) + 8))];
  const smooth = new Float32Array(P.w + 16);                                    // facets read the big shape, not the 8 px jitter
  for (let i = 0; i < smooth.length; i++) { let a = 0, n = 0; for (let k = -9; k <= 9; k++) { const j = i + k; if (j >= 0 && j < smooth.length) { a += top[j]; n++; } } smooth[i] = a / n; }
  const smAt = (x) => smooth[Math.max(0, Math.min(P.w + 15, Math.round(x) + 8))];
  for (let x = 0; x < P.w; x++) {
    const t0 = Math.round(topAt(x));
    for (let y = t0; y < hz + 6; y++) {
      if (!b.inside(x, y)) continue;
      const depth = y - t0;
      // facet shading: the skyline's slope, read along a diagonal so flanks become leaning facets
      const xs = x + depth * (x < mx ? -0.5 : 0.5) + (fbm(seed + 16, x, y, 34, 2) - 0.5) * 18;
      const g = smAt(xs + 7) - smAt(xs - 7);
      const lit = x < mx ? g > 1 : g < -1;
      const snowLine = (hz - t0) * 0.5 - 22 + (fbm(seed + 17, x, y * 0.4, 12, 2) - 0.5) * 26;
      const snow = depth < snowLine - (lit ? 0 : 10);
      // R4-fix (style-hub V2): the peaks sit one mist step down (lit 3 -> 2, shade 2 -> 1, rock 2 / 1 -> 1 / 0); only
      // the top 7 px of a lit summit keeps mist 3. p95 of the court backdrop was 44 luma over the reference
      b.set(x, y, snow ? (lit ? (depth < 7 ? M[3] : M[2]) : M[1]) : (lit ? M[1] : M[0]), U, 0, 0);
    }
  }
  // horizon haze swallows the mountain feet: two pale banks with soft scalloped tops
  for (let x = 0; x < P.w; x++) {
    const t1 = hz - 34 + (fbm(seed + 20, x, 0, 70, 3) - 0.5) * 30, t2 = hz - 14 + (fbm(seed + 21, x, 0, 46, 2) - 0.5) * 16;
    for (let y = Math.round(t1); y < P.h; y++) b.set(x, y, y > t2 ? M[1] : (b.colorAt(x, y) === M[3] || b.colorAt(x, y) === M[2] ? M[1] : M[0]), U, 0, 0);
  }
  return b;
}

// ------------------------------------------------------------------------------------------ the Wheel
/** Paint the broken Wheel into its own buffer (size 2r+3). Returns it; pixels are UNLIT palette steps. */
export function paintWheel(seed, r = G.WHEEL_R) {
  const N = 2 * r + 3, c0 = r + 1, b = new PixelBuf(N, N, U), M = R.mist, S = FD;
  const rimIn = r * 0.83, hubOut = r * 0.2, hubIn = r * 0.085, spokeW = Math.max(4, r * 0.055);
  const TAU = Math.PI * 2, segA = TAU / G.WHEEL_SEGS, spA = TAU / G.WHEEL_SPOKES;
  // the break: rim missing from -78 deg to -41 deg (upper right), jagged ends; the spoke at -30 deg snapped
  const gap0 = -78 * Math.PI / 180, gap1 = -41 * Math.PI / 180;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + 0.5 - c0, dy = y + 0.5 - c0, d = Math.hypot(dx, dy);
    if (d > r) continue;
    const a = Math.atan2(dy, dx);
    let part = 0;                                   // 1 rim, 2 spoke, 3 hub
    if (d >= rimIn) {
      const dq = Math.floor(d / 5), j0 = gap0 + (rand01(seed + 1, dq, 1) - 0.5) * 0.1, j1 = gap1 + (rand01(seed + 2, dq, 2) - 0.5) * 0.12;
      if (!(a > j0 && a < j1)) part = 1;
    } else if (d <= hubOut) { if (d >= hubIn) part = 3; }
    else {
      // six spokes, the first at 30 deg (two of them vertical-ish reads badly; 30 deg offsets give \ | / pairs)
      const k = Math.round((a - Math.PI / 6) / spA), sa = k * spA + Math.PI / 6;
      const perp = Math.abs(Math.sin(a - sa)) * d, w = spokeW * (1 + 0.35 * (1 - d / rimIn));
      const broken = Math.abs(((sa + Math.PI) % TAU + TAU) % TAU - Math.PI - (-Math.PI / 6)) < 0.01;
      const cut = broken ? r * (0.5 + (rand01(seed + 3, Math.floor(Math.sin(a - sa) * d / 3), 0) - 0.5) * 0.09) : 1e9;
      if (perp <= w && d < cut) part = 2;
    }
    if (!part) continue;
    // tone: a calm mid mass; moon-side (upper) edges one step lighter; joints and undersides darker
    let c = M[0];
    const stain = fbm(seed + 4, x, y, 15, 2);
    if (stain > 0.62) c = S[2];
    if (part === 1) {
      const seg = ((a + TAU) % TAU) / segA, fr = seg - Math.floor(seg);
      if (Math.min(fr, 1 - fr) * segA * d < 0.9) c = S[1];                       // 12 segment joints
      else if (d > r - 2.2 && dy < r * 0.55) c = M[1];                          // lit outer edge (upper arc)
      else if (d < rimIn + 2.2 && dy > -r * 0.4) c = M[1];                       // inner edge catches light on the lower arc
      else if (d < rimIn + 2.2) c = S[1];
      else if (Math.abs(d - (r + rimIn) / 2) < 0.8 && fr > 0.12 && fr < 0.88) c = S[2];   // carved groove
    } else if (part === 2) {
      const k = Math.round((a - Math.PI / 6) / spA), sa = k * spA + Math.PI / 6;
      const side = Math.sin(a - sa) * d;                                          // signed distance across the spoke
      const upper = side * Math.cos(sa) < 0 ? 1 : -1;                             // which edge faces up
      if (Math.abs(side) > spokeW * 0.55 && upper > 0) c = M[1];
      else if (Math.abs(side) > spokeW * 0.6) c = S[1];
    } else {
      if (d > hubOut - 2) c = dy < 0 ? M[1] : S[1];
      else if (d < hubIn + 1.6) c = dy > 0 ? M[1] : S[1];
      else if (Math.abs(d - (hubOut + hubIn) / 2) < 0.8) c = S[2];
    }
    b.set(x, y, c, U, 0, 0);
  }
  return b;
}

// ------------------------------------------------------------------------------------------ FAR1
/** The Wheel's tones, dark -> light: a fogged pixel moves up this ladder. */
const FOG_LADDER = [FD[1], FD[2], R.mist[0], R.mist[1], R.mist[2]];

export function paintFar1(seed) {
  const P = plane(G.K1), b = new PixelBuf(P.w, P.h, U), S = FD, M = R.mist, hz = HORIZON.far1 + P.oy;
  // distant ridge: a long hazy hill line with stacked fortress-monastery blocks (battered walls, flat
  // roofs, dark cornices), one step darker than the peaks' feet and far paler than the Wheel
  for (let x = 0; x < P.w; x++) {
    const t = hz - 12 - fbm(seed + 1, x, 0, 120, 3) * 30;
    for (let y = Math.round(t); y < hz; y++) b.set(x, y, y < t + 2 ? M[1] : M[0], U, 0, 0);
  }
  const block = (x0, w, h, y1) => {
    for (let yy = y1 - h; yy < y1; yy++) {
      const batter = Math.round((yy - (y1 - h)) * 0.1);
      for (let xx = x0 - batter; xx < x0 + w + batter; xx++) b.set(xx, yy, yy === y1 - h ? S[3] : yy < y1 - h + 3 ? M[1] : xx > x0 + w * 0.72 ? S[2] : M[0], U, 0, 0);
    }
    for (let k = 3; k < w - 3; k += 5) if ((hash2(seed + 4, x0 * 31 + k) & 3) !== 0) { b.set(x0 + k, y1 - h + 7, S[3], U, 0, 0); b.set(x0 + k, y1 - h + 8, S[3], U, 0, 0); }
  };
  for (const [cx, n] of [[86, 4], [560, 5], [742, 3]]) {
    for (let k = 0; k < n; k++) {
      const w = 26 + (hash2(seed + 2, cx + k) % 22), h = 22 + (hash2(seed + 3, cx + k) % 30) + (k === (n >> 1) ? 22 : 0);
      block(cx + (k - n / 2) * 24, w, h, hz - 6);
      if (k === (n >> 1)) { const rx = cx + (k - n / 2) * 24 + (w >> 1), ry = hz - 6 - h; for (let t = 0; t < 2; t++) { const hw = (w >> 1) + 5 - t * 7; for (let q = -hw; q <= hw; q++) { const lift = Math.abs(q) > hw - 3 ? -1 : 0; b.set(rx + q, ry - 3 - t * 7 + lift, S[3], U, 0, 0); b.set(rx + q, ry - 2 - t * 7 + lift, S[3], U, 0, 0); if (Math.abs(q) < hw - 5) for (let j = 0; j < 4; j++) b.set(rx + q, ry - 7 - t * 7 + j, M[0], U, 0, 0); } } }
    }
  }
  // back water: pale at the horizon, sinking to deep indigo toward the viewer, in calm wavy bands
  for (let y = hz; y < P.h; y++) for (let xx = 0; xx < P.w; xx++) {
    const d = y - hz + (fbm(seed + 7, xx, y * 4, 50, 2) - 0.5) * 7;
    b.set(xx, y, d < 3 ? M[2] : d < 10 ? M[1] : d < 24 ? S[3] : d < 46 ? M[0] : d < 74 ? S[2] : S[1], U, 0, 0);
  }
  // the Wheel, sunk a little into the water, with a fallen rim block beside it
  const wb = paintWheel(seed + 20, WHEEL.r), n = wb.w, ox = WHEEL.x - WHEEL.r - 1, oy = WHEEL.y - WHEEL.r - 1;
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const c = wb.colorAt(xx, y); if (c < 0) continue;
    const wy = oy + y;
    // R4-fix (style-hub D1): the Wheel dissolves into the mist over its lower 40%: two flat steps toward mist 1-2 with
    // an 8 px ordered-Bayer band at each boundary (LOCK 1.5, 5.2: far silhouettes are fogged, never as hard as the play layer)
    if (wy < hz) {
      const t = (wy - (WHEEL.y - WHEEL.r)) / (hz - (WHEEL.y - WHEEL.r)), th = bayer(ox + xx, wy);
      const up = (t > 0.6 + (th - 0.5) * 0.038 ? 1 : 0) + (t > 0.81 + (th - 0.5) * 0.038 ? 1 : 0);
      b.set(ox + xx, wy, up ? FOG_LADDER[Math.min(FOG_LADDER.length - 1, Math.max(0, FOG_LADDER.indexOf(c)) + up)] : c, U, 0, 0);
    }
    // reflection: directly below, mirrored about the waterline, one step into the dark, broken by ripple rows
    const ry = 2 * hz - wy - 1 + 0;
    if (wy < hz && ry < P.h) {
      const depth = ry - hz, rip = Math.round(fbm(seed + 8, ry * 9, 0, 3, 1) * 2 - 1 + Math.sin(ry * 0.9) * (1 + depth * 0.04));
      const skip = ((ry * 7 + (hash2(seed + 9, ry) & 3)) % 5 === 0) && ((xx + ry * 3) % 11 < 4 + depth * 0.1);
      if (!skip) b.set(ox + xx + rip, ry, depth < 8 ? S[2] : depth < 40 ? S[1] : S[0], U, 0, 0);
    }
  }
  // a mist bank 16-24 px tall lying on the waterline across the court (screen x 40-480 at the court framing): the
  // Wheel's foot and the far shore stand in it
  const mb0 = lx(G.K1, G.CAM_COURT, 30), mb1 = lx(G.K1, G.CAM_COURT, 490);
  for (let xx = mb0; xx < mb1; xx++) {
    const env = Math.min(1, (xx - mb0) / 40, (mb1 - xx) / 40), th = Math.round((16 + 8 * fbm(seed + 31, xx, 0, 46, 2)) * env);
    const base = hz + 3 + Math.round((fbm(seed + 32, xx, 0, 70, 2) - 0.5) * 4);
    for (let k = 0; k < th; k++) { const y = base - k, scal = k > th - 4 && fbm(seed + 33, xx, 0, 11, 1) > 0.55; if (!scal) b.set(xx, y, k > th - 3 ? M[2] : k < 3 ? M[0] : M[1], U, 0, 0); }
  }
  const fb = [[WHEEL.x + WHEEL.r * 0.55, 30, 12], [WHEEL.x + WHEEL.r * 0.55 + 36, 14, 7]];
  for (const [fx, fw, fh] of fb) for (let yy = hz - fh; yy < hz; yy++) for (let xx = Math.round(fx); xx < fx + fw; xx++) {
    const k = (xx - fx) / fw, topY = hz - fh + Math.round(Math.abs(k - 0.4) * 5);
    if (yy >= topY) b.set(xx, yy, yy === topY ? M[1] : M[0], U, 0, 0);
  }
  // moon glint: broken pale dashes on the water under the moon (court framing), widening with distance
  const gx = MOON.x - Math.floor(G.CAM_COURT.x * G.K0) + Math.floor(G.CAM_COURT.x * G.K1) + 46;
  for (let y = hz + 1; y < P.h; y += 2) {
    const d = y - hz, hw = 3 + d * 0.22, n2 = fbm(seed + 11, y * 5, 0, 4, 1);
    if (n2 < 0.38) continue;
    const off = Math.round((n2 - 0.5) * hw * 1.6);
    for (let xx = Math.round(gx + off - hw * 0.5); xx <= gx + off + hw * 0.5; xx++) b.set(xx, y, d < 10 ? M[4] : d < 34 ? M[3] : M[2], U, 0, d < 34 ? 70 : 0);
  }
  // long thin ripple lines on the open water (1 px, sparse; calm zones stay calm)
  for (let k = 0; k < 20; k++) {
    const y = hz + 5 + Math.floor(rand01(seed + 12, k, 0) * (P.h - hz - 8)), x0 = Math.floor(rand01(seed + 13, k, 0) * P.w), len = 10 + Math.floor(rand01(seed + 14, k, 0) * 40);
    for (let xx = x0; xx < x0 + len; xx++) { const cur = b.colorAt(xx, y); if (cur === S[2]) b.set(xx, y, M[0], U, 0, 0); else if (cur === M[0]) b.set(xx, y, S[3], U, 0, 0); else if (cur === S[3]) b.set(xx, y, M[1], U, 0, 0); }
  }
  return b;
}

// ------------------------------------------------------------------------------------------ FAR2
export function paintFar2(seed) {
  const P = plane(G.K2), b = new PixelBuf(P.w, P.h, U), S = FD, M = R.mist, base = HORIZON.far2 + P.oy;
  // one step paler than the play-plane ruins and hazed at the foot: the mid plane sits in moonlit mist
  const body = M[0], dark = S[2], edge = M[1];
  const wall = (x0, x1, top, o = {}) => {
    for (let x = x0; x < x1; x++) {
      const ruin = o.ruin ? Math.round(((fbm(seed + 1, Math.floor(x / 7) * 7, top, 20, 2) - 0.35) * o.ruin) / 4) * 4 : 0;
      const t = top + Math.max(0, ruin) + (o.step ? Math.floor((x - x0) / o.step) * 0 : 0);
      for (let y = t; y < base; y++) {
        let c = body;
        if (y > base - 7) c = M[1]; else if (y > base - 16 && fbm(seed + 6, x, 0, 30, 2) > 0.45 - (y - (base - 16)) * 0.03) c = S[3];   // haze eats the foot
        else if (y < t + 2) c = edge;                                                   // moonlit coping
        else if (fbm(seed + 2, x * 1.6, y * 0.22, 9, 2) > 0.7) c = dark;              // damp streaks run down the wall
        b.set(x, y, c, U, 0, 0);
      }
    }
  };
  const roof = (cx, y, hw, lit = true) => {                                         // one upswept tier, 7 px tall
    for (let k = -hw - 5; k <= hw + 5; k++) {
      const out = Math.abs(k) - hw, lift = out > 2 ? -2 : out > 0 ? -1 : 0;
      b.set(cx + k, y + 5 + lift, S[1], U, 0, 0); b.set(cx + k, y + 6 + lift, S[1], U, 0, 0);
      if (out <= 0) for (let j = 0; j < 5; j++) if (Math.abs(k) <= hw - (4 - j) * 2) b.set(cx + k, y + j, j === 0 && lit ? edge : body, U, 0, 0);
    }
  };
  const tower = (cx, w, h, tiers) => {
    wall(cx - (w >> 1), cx + (w >> 1), base - h);
    for (let t = 0; t < tiers; t++) {
      const tw = Math.round(w * (0.5 - t * 0.14)), ty = base - h - 16 - t * 15;
      wall(cx - tw + 3, cx + tw - 3, ty + 7);
      roof(cx, ty, tw + 3);
    }
    roof(cx, base - h - 2, (w >> 1) + 2);
  };
  const windowLit = (x, y) => { b.set(x, y, R.lamp[3], U, 0, 220); b.set(x, y + 1, R.lamp[2], U, 0, 140); b.set(x, y + 2, R.warm[2], U, 0, 0); };
  const slit = (x, y) => { b.set(x, y, dark, U, 0, 0); b.set(x, y + 1, dark, U, 0, 0); b.set(x, y + 2, dark, U, 0, 0); };
  // Shore side (shore framing shows FAR2 x 20..660): the fortress-monastery gatehouse and its walls
  wall(0, 96, base - 44, { ruin: 18 });
  tower(170, 112, 96, 2);
  wall(226, 330, base - 58, { ruin: 10 });
  wall(330, 470, base - 30, { ruin: 22 });
  for (const [x, y] of [[150, base - 60], [188, base - 74], [262, base - 40]]) slit(x, y);
  windowLit(172, base - 52); windowLit(290, base - 30);
  // Court side (court framing shows 384..1024): keep the Wheel's sky clear, low broken wall, then a far pagoda
  wall(470, 560, base - 12, { ruin: 14 });
  wall(742, 800, base - 24, { ruin: 16 });
  tower(852, 70, 84, 3);
  wall(900, 1024, base - 50, { ruin: 20 });
  windowLit(852, base - 46); slit(940, base - 34); slit(968, base - 30);
  // flag masts with one sagging pennant line between them (1 px catenaries cross every plane, LOCK 1.3)
  const mast = (x, h) => { for (let y = base - h; y < base; y++) b.set(x, y, dark, U, 0, 0); };
  mast(106, 92); mast(352, 70); mast(590, 40); mast(730, 62);
  const line = (x0, y0, x1, y1, sag) => catenary(x0, y0, x1, y1, sag, (x, y, t) => {
    b.set(x, y, dark, U, 0, 0);
    const k = Math.round(t * Math.abs(x1 - x0) / 9);
    if (Math.round(t * Math.abs(x1 - x0)) % 9 === 3 && k % 3 !== 2) for (let j = 1; j <= 5; j++) { b.set(x, y + j, k & 1 ? R.maroon[1] : body, U, 0, 0); b.set(x + 1, y + j, k & 1 ? R.maroon[1] : body, U, 0, 0); if (j < 4) b.set(x + 2, y + j, k & 1 ? R.maroon[1] : body, U, 0, 0); }
  });
  line(106, base - 90, 352, base - 68, 22); line(590, base - 38, 730, base - 60, 14);
  // reflections of the ruins: short, darker, broken; open water elsewhere stays transparent (FAR1 shows)
  for (let x = 0; x < P.w; x++) {
    let top = -1;
    for (let y = base - 130; y < base; y++) if (b.covered(x, y)) { top = y; break; }
    if (top < 0) continue;
    const len = Math.min(34, Math.round((base - top) * 0.55));
    for (let d = 0; d < len; d++) {
      const y = base + d;
      if (fbm(seed + 3, x, d * 13, 9, 1) > 0.56 + (d < 4 ? 0.3 : 0)) continue;                 // ripple rows: long horizontal breaks
      b.set(x + Math.round(Math.sin(d * 0.9) * (d > 8 ? 1 : 0)), y, d < len * 0.5 ? S[2] : S[1], U, 0, 0);
    }
  }
  // low mist banks lying on the water in front of the ruins (calm pale clusters)
  for (let x = 0; x < P.w; x++) {
    const n = fbm(seed + 4, x, 0, 80, 3), th = Math.round((n - 0.42) * 30);
    for (let k = 0; k < th; k++) {
      const y = base - 3 + Math.round((fbm(seed + 5, x, 0, 30, 2) - 0.5) * 8) - k + (th >> 1);
      b.set(x, y, k > th - 3 || k < 1 ? M[1] : M[2], U, 0, 0);
    }
  }
  return b;
}
