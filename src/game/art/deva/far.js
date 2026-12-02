// Gilded Wilt far planes: the dusk sky and its low sun (FAR0), floating isles, far pavilions and the
// giant sleeping face (FAR1), mid architecture on a cloud bank (FAR2). Painted UNLIT at final palette
// values; each plane one sky step darker and greyer than the plane behind it, every shape BACKLIT by the
// low sun (a bright rim on the sun side, a calm body), LOCK 5.2 / WORLD_BIBLE §6.3. Detail about one per
// 12 px, 2-3 tone masses per shape (LOCK 1.2, 1.4): the far planes are softer than the play layer.
// DOM-free, bake time. Owner: DEVA environment (R5).
//
// References: refs/locked/S1-terrace-garden_game.png (sky, isles with pavilions, the face at x 330-560),
// S1-gate-of-dusk_game.png (dither bands gold -> rose -> lilac, pavilion silhouettes on hazy isles),
// S1-throne_game.png (sun disc with rings, pavilion roofs in rose-lilac haze).

import { fbm } from '../../../engine/core/rng.js';
import { R, SKY, FAR, UNLIT_FAR, at, clampi, r01, bayer, dith } from './kit.js';

const M = UNLIT_FAR;
const put = (b, x, y, c, e = 0) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.set(x, y, c, M, 0, e); };

// ---- sky ---------------------------------------------------------------------------------------

/**
 * The dusk sky on FAR0 (layer px). A vertical ladder of SKY steps from the top (lilac) to the horizon
 * (cream-gold), pulled warmer around the sun, broken by long thin cloud strata; transitions are ordered
 * dither in narrow bands (S1-gate-of-dusk). `stage` 0..1 sets the sun lower and the sky cooler (Gate of
 * Dusk paints several stages for the runtime's sunset).
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} b
 * @param {{ sunX: number, sunY: number, sunR?: number, horizon?: number, stage?: number, stars?: boolean, disc?: boolean, x0?: number, x1?: number }} o
 */
export function paintSky(b, seed, o) {
  const { w, h } = b, hz = o.horizon ?? Math.round(h * 0.7), st = o.stage ?? 0, sunR = o.sunR ?? 40;
  const x0 = o.x0 ?? 0, x1 = o.x1 ?? w;
  const s0 = seed >>> 0;
  for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) {
    const v = Math.min(1, Math.max(0, y / hz));
    let t = 1.0 + v * 4.8 - st * 1.6;                                        // top pale lilac -> horizon cream
    const dx = (x - o.sunX) / (sunR * 5.5), dy = (y - o.sunY) / (sunR * 3.2), d2 = dx * dx + dy * dy;
    t += Math.exp(-d2 * 1.4) * (1.6 - st * 0.6);                             // warm bloom around the sun
    t += (fbm(s0, x, y * 7, 150, 2) - 0.5) * 1.3;                            // long strata (x-stretched)
    const strata = fbm(s0 + 41, x * 0.35, y * 3.2, 40, 2);
    if (strata > 0.7) t -= 0.9;                                              // thin rose-lilac cloud slivers
    if (y >= hz) t = 5.2 + (fbm(s0 + 5, x, y, 60, 2) - 0.5) * 0.8 - st;     // haze sea under the horizon
    put(b, x, y, dith(SKY, clampi(t, 0, SKY.length - 1), x, y));
  }
  if (o.stars !== false && st > 0.35) {
    for (let k = 0; k < Math.round(w * 0.04 * st); k++) {
      const x = Math.floor(r01(s0 + 7, k, 0) * w), y = Math.floor(r01(s0 + 8, k, 0) ** 1.6 * hz * 0.55);
      if (x >= x0 && x < x1) put(b, x, y, R.ivory[4]);
    }
  }
  if (o.disc !== false) sunDisc(b, o.sunX, o.sunY, sunR, s0, st);
}

/**
 * The low sun: a disc with crisp palette rings (LOCK 4.9 look: rings, not a soft glow). A gold body, a
 * cream core, broken by two thin cloud slivers in front of it (S1-throne sun at x 320-470).
 */
export function sunDisc(b, cx, cy, r, seed, stage = 0) {
  const ring = (d) => (d <= r * 0.62 ? R.haze[3] : d <= r ? R.gold[4] : d <= r + 3 ? R.haze[3] : d <= r + 9 ? R.haze[2] : -1);
  for (let y = Math.floor(cy - r - 10); y <= cy + r + 10; y++) for (let x = Math.floor(cx - r - 10); x <= cx + r + 10; x++) {
    const d = Math.hypot(x - cx, y - cy);
    let c = ring(d);
    if (c < 0) continue;
    if (d > r && d <= r + 9 && b.covered(x, y) && (b.colorAt(x, y) === R.haze[3])) continue;
    if (d > r + 3 && bayer(x, y) > 0.55 - (stage * 0.2)) continue;                  // the outer ring is half dithered
    // cloud slivers across the disc (sky tone), thin and long
    const sl = (y - cy) / r;
    if (d <= r && (Math.abs(sl - 0.28) < 0.05 + 0.03 * Math.sin(x * 0.2) || Math.abs(sl - 0.55) < 0.04)) c = R.haze[1];
    put(b, x, y, c);
  }
}

/**
 * High cloud strata (S1-gate-of-dusk): long thin lenticular streaks across the upper sky, a lit edge on the
 * sun side of each, painted on FAR1 so they stand in front of the runtime's dynamic sky. `y0..y1` = band.
 */
export function strata(b, y0, y1, seed, o = {}) {
  const s0 = seed >>> 0, n = o.n ?? Math.round(b.w / 60), T = o.T ?? { b: R.slil[3], l: R.haze[0], hl: R.haze[1] };
  for (let k = 0; k < n; k++) {
    const cx = Math.floor(r01(s0, k, 0) * b.w), cy = Math.floor(y0 + r01(s0, k, 1) * (y1 - y0)), len = 40 + Math.floor(r01(s0, k, 2) * 140), th = 2 + Math.floor(r01(s0, k, 3) * 4);
    for (let x = -len / 2; x <= len / 2; x++) {
      const u = (2 * x) / len, h = Math.round(th * Math.sqrt(Math.max(0, 1 - u * u)) * (0.7 + 0.6 * fbm(s0 + 5, cx + x, k, 9, 1)));
      for (let y = 0; y < h; y++) put(b, Math.round(cx + x), cy - y, y === h - 1 ? T.hl : y === 0 ? T.b : T.l);
    }
  }
}

// ---- cloud banks and isles -----------------------------------------------------------------------

/**
 * A lumpy cloud bank whose crest sits around `y` (layer px), filled down to the buffer bottom: a lit crest
 * line on the sun side, a body, a lower shade. `T` = { d, b, l, hl } (plane tones).
 */
export function cloudBank(b, y, T, seed, o = {}) {
  const amp = o.amp ?? 14, x0 = o.x0 ?? 0, x1 = o.x1 ?? b.w, s0 = seed >>> 0;
  for (let x = x0; x < x1; x++) {
    const top = Math.round(y - amp * (0.5 * fbm(s0, x, 0, 46, 2) + 0.5 * fbm(s0 + 3, x, 0, 13, 1)));
    for (let yy = Math.max(0, top); yy < b.h; yy++) {
      const dd = yy - top;
      const c = dd < 1 ? T.hl : dd < 4 + 3 * fbm(s0 + 9, x, yy, 12, 1) ? T.l : dd < 30 ? T.b : T.d;
      put(b, x, yy, c);
    }
  }
}

/**
 * A floating island (S3-deva #6, S1-terrace isles): an edge-on top (1 px lip, LOCK 5.1), a marble rim
 * course, an inverted rocky cone with hanging roots underneath. Optional pavilion and trees on top.
 * (cx, topY) = middle of the top surface in layer px.
 * @param {{ w: number, depth?: number, pav?: number, trees?: number, T?: any, sun?: number }} o  sun: +1 sun to the right, -1 left
 */
export function isle(b, cx, topY, seed, o) {
  const T = o.T ?? FAR.far1, w = o.w, depth = o.depth ?? Math.round(w * 0.55), s0 = seed >>> 0, sun = o.sun ?? 1;
  const half = w / 2;
  // the cone: half-width shrinks with depth, ragged by noise
  for (let y = 0; y < depth; y++) {
    const t = y / depth, hw = half * (1 - t ** 0.8) + (fbm(s0, y, 1, 7, 1) - 0.5) * 5 * (1 - t);
    const lean = (fbm(s0 + 2, 0, y, 30, 1) - 0.5) * 8 * t;
    for (let x = Math.round(cx - hw + lean); x <= cx + hw + lean; x++) {
      const u = (x - cx - lean) / Math.max(1, hw);
      let c = y < 3 ? (y === 0 ? T.hl : T.l) : T.b;
      if (y >= 3 && u * sun > 0.55) c = T.l;                                   // the rim toward the sun
      if (y >= 3 && u * sun < -0.4 && fbm(s0 + 4, x, y, 9, 1) > 0.45) c = T.d; // shaded flank
      if (y >= 3 && fbm(s0 + 6, x * 2, y * 0.5, 8, 1) > 0.78) c = T.d;        // rock seams (vertical streaks)
      put(b, x, topY + y, c);
    }
  }
  // roots / vines hanging off the underside
  const roots = Math.max(2, Math.round(w / 18));
  for (let k = 0; k < roots; k++) {
    const x = Math.round(cx - half * 0.7 + (k + r01(s0 + 3, k, 0)) * (w * 0.7 / roots));
    const t0 = Math.abs(x - cx) / half, y0 = Math.round(depth * (1 - t0) ** 1.2 * 0.8), len = 4 + Math.floor(r01(s0 + 5, k, 0) * 14);
    for (let i = 0; i < len; i++) put(b, x + (i > len / 2 && (k & 1) ? 1 : 0), topY + y0 + i, T.d);
  }
  if (o.trees) for (let k = 0; k < o.trees; k++) {
    const tx = Math.round(cx + (r01(s0 + 11, k, 0) - 0.5) * w * 0.7), tr = 5 + Math.floor(r01(s0 + 12, k, 0) * 6);
    farTree(b, tx, topY, tr, T, s0 + 13 + k, sun);
  }
  if (o.pav) pavilion(b, Math.round(cx + (o.pavX ?? 0)), topY, Math.round(w * (o.pavW ?? 0.42)), T, s0 + 17, { tiers: o.pav, sun });
}

/** A far wilting tree: a short trunk under a round, drooping crown with hanging racemes (backlit). */
export function farTree(b, x, baseY, r, T, seed, sun = 1) {
  for (let y = 0; y < r; y++) put(b, x, baseY - y - 1, T.d);
  const cy = baseY - r - Math.round(r * 0.6);
  for (let y = -r; y <= r; y++) for (let xx = -Math.round(r * 1.3); xx <= r * 1.3; xx++) {
    const d = (xx * xx) / (r * r * 1.69) + (y * y) / (r * r);
    if (d > 1 + (fbm(seed, xx + x, y, 4, 1) - 0.5) * 0.5) continue;
    const c = xx * sun > r * 0.7 && d > 0.45 ? T.l : y > r * 0.3 ? T.d : T.b;
    put(b, x + xx, cy + y, c);
  }
  for (let k = -2; k <= 2; k++) { const len = 3 + ((seed >>> (k + 3)) & 3) + Math.round(r * 0.4); for (let i = 0; i < len; i++) put(b, x + k * Math.round(r * 0.5), cy + Math.round(r * 0.6) + i, T.d); }
}

/**
 * A deva pavilion seen side-on (D10: East-Asian roofs, never a Western arch): a stepped plinth, slim posts,
 * one to three upswept roofs with curled eaves and a finial. `w` = plinth width. Backlit: dark body, lit
 * roof ridges and the sun-side eave tip.
 */
export function pavilion(b, cx, baseY, w, T, seed, o = {}) {
  const tiers = o.tiers ?? 1, sun = o.sun ?? 1, half = Math.round(w / 2);
  // plinth: two steps
  for (let y = 0; y < 4; y++) for (let x = -half + (y < 2 ? 2 : 0); x <= half - (y < 2 ? 2 : 0); x++) put(b, cx + x, baseY - 1 - y, y === 3 ? T.l : T.b);
  let y = baseY - 4, rw = half + 5;
  const postH = Math.max(8, Math.round(w * 0.45));
  for (let t = 0; t < tiers; t++) {
    const ph = t === 0 ? postH : Math.round(postH * 0.5), pw = Math.round(rw * 0.62);
    // posts and a dark interior
    for (let yy = 0; yy < ph; yy++) for (let x = -pw; x <= pw; x++) {
      const post = Math.abs(x) === pw || Math.abs(x) === pw - 1 || (pw > 10 && Math.abs(x) === Math.round(pw / 2));
      put(b, cx + x, y - yy, post ? T.b : T.d);
      if (yy === 2 && !post && t === 0) put(b, cx + x, y - yy, T.b);           // a low railing line
    }
    y -= ph;
    // roof: an upswept curve, thick in the middle, eaves curling up at both ends
    const rh = Math.max(4, Math.round(rw * 0.42));
    for (let x = -rw; x <= rw; x++) {
      const u = Math.abs(x) / rw, curl = Math.round((u ** 3.2) * rh * 0.9);
      const top = y - Math.round(rh * (1 - u * 0.85)) - curl, bot = y - curl + (u > 0.85 ? 0 : 1);
      for (let yy = top; yy <= bot; yy++) {
        const rim = yy === top || (x * sun > rw * 0.8);
        put(b, cx + x, yy, rim ? T.hl : yy > bot - 1 ? T.d : T.l === T.hl ? T.b : (yy - top) < 2 ? T.l : T.b);
      }
    }
    y -= Math.round(rh * 0.9);
    rw = Math.round(rw * 0.66);
  }
  // finial: a small lotus bud on a spire
  for (let k = 0; k < 6; k++) put(b, cx, y - k, k > 3 ? T.hl : T.l);
  put(b, cx - 1, y - 4, T.l); put(b, cx + 1, y - 4, T.l);
}

// ---- the sleeping face -----------------------------------------------------------------------------

/**
 * The face of the sleeping king, shared by the giant far-plane face and the fallen statue heads: a broad
 * worldly face (never a Buddha: no long lobes, no urna, no topknot), heavy closed lids under thick brows, a
 * big nose, a swooping moustache, a full beard in curled clusters, a tiered crown of rounded upswept
 * lotus-flame points with a jewel each, a wilting garland across the brow. Face space: u across (-1..1),
 * v down (-1 brow .. 1 chin), `s` = px per unit, tilted by `tilt` rad. `K` = tones:
 *   { d, b, l, hl } skin/stone dark -> light, { cd, cb, cl, chl } crown, jewel, g1 g2 garland
 * Returns nothing; writes through `put(x, y, colour, part)` (part: 0 skin, 1 beard, 2 crown, 3 garland).
 */
export function kingFace(cx, cy, s, tilt, K, sun, seed, put) {
  const ca = Math.cos(tilt), sa = Math.sin(tilt), s0 = seed >>> 0;
  const ext = Math.ceil(s * 1.9);
  const px1 = 1 / s, F = K.f ?? K.d;                                // F: the feature lines                                             // one pixel in face units
  for (let py = Math.floor(cy - ext); py <= cy + ext; py++) for (let px = Math.floor(cx - ext); px <= cx + ext; px++) {
    const dx = (px - cx) / s, dy = (py - cy) / s;
    const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
    const au = Math.abs(u), lit = u * sun;                       // lit > 0: the sun side
    // ---- head: an egg, broad at the temples, the jaw narrowing ----
    const hv = (v - 0.08) / 1.0, hw = (K.wide ?? 0.7) * Math.sqrt(Math.max(0, 1 - hv * hv)) * (1 - Math.max(0, v - 0.35) * 0.3);
    const head = au < hw;
    // ---- crown: a band hugging the skull top and five pointed lotus-flame points ----
    const k = (u + 0.8) / 0.32, fi = Math.floor(k), f = k - fi;
    const tipH = 0.42 + (fi === 2 ? 0.2 : fi === 1 || fi === 3 ? 0.08 : 0);
    const baseV = -0.7 - Math.sqrt(Math.max(0, 0.64 - u * u)) * 0.22;
    const prof = tipH * Math.pow(Math.max(0, 1 - Math.abs(f - 0.5) * 2), 1.15);
    const flame = au < 0.8 && v < baseV && baseV - v < prof;
    const band = au < 0.76 && v >= baseV && v < baseV + 0.17;
    if (flame || band) {
      let c = lit > 0.25 ? K.cl : lit < -0.4 ? K.cd : K.cb;
      const jy = flame ? (baseV - v) / Math.max(0.01, tipH) : 0;
      if (flame && Math.abs(f - 0.5) * 0.32 < 1.2 * px1 && jy > 0.2 && jy < 0.2 + 2.5 * px1 / Math.max(0.01, tipH)) c = K.jewel;
      if (flame && prof - (baseV - v) < 1.6 * px1 && lit > -0.2) c = K.chl;            // lit flame edge
      if (band && (v - baseV < 1.5 * px1 || baseV + 0.17 - v < 1.5 * px1)) c = lit > -0.2 ? K.chl : K.cb;
      if (band && Math.abs(f - 0.5) * 0.32 < 1.2 * px1 && v - baseV > 0.06 && v - baseV < 0.06 + 2 * px1) c = K.jewel;
      put(px, py, c, 2); continue;
    }
    // ---- garland across the brow (drooping petals) ----
    const gv = baseV + 0.24 + 0.05 * Math.sin(u * 13);
    if (head && Math.abs(v - gv) < 0.05 && au < hw - 0.02) { const n = fbm(s0 + 9, px, py, 3, 1); put(px, py, n > 0.55 ? K.g2 : n > 0.38 ? K.g1 : K.d, 3); continue; }
    // ---- beard: from the cheeks past the chin, a wavy curled bottom ----
    const bb = 1.42 + 0.09 * Math.sin(u * 12 + 1) - au * au * 0.9;
    const beard = v > 0.28 && v < bb && au < 0.66 - Math.max(0, v - 0.95) * 0.7;
    if (!head && !beard) continue;
    let c, part = 0;
    if (beard && (v > 0.6 || au > hw - 0.08)) {
      const n = fbm(s0 + 3, px, py * 1.4, Math.max(3, s * 0.1), 2);
      c = n > 0.6 ? K.l : n < 0.36 ? K.d : K.b;
      if (lit > 0.3) c = n > 0.45 ? K.hl : K.l;
      if (lit < -0.4 && n < 0.55) c = K.d;
      part = 1;
    } else {
      // skin: three calm bands (sun side light, base, shade side dark)
      c = lit > 0.3 ? K.l : lit < -0.36 ? K.d : K.b;
      if (lit > 0.52 && v > -0.5 && v < 0.45) c = K.hl;
      if (au > hw - 1.5 * px1) c = lit > 0 ? K.hl : K.d;                                // the cheek edge: a rim / a shade line
      const ex = au - 0.29;
      if (Math.abs(ex) < 0.2 && Math.abs(v - (-0.33 + ex * ex * 1.3)) < 1.1 * px1 + 0.012) c = F;          // brows
      if (Math.abs(ex) < 0.15 && Math.abs(v - (-0.13 + ex * ex * 1.8)) < 0.7 * px1 + 0.008) c = F;          // closed lids
      if (Math.abs(ex) < 0.13 && v > -0.27 + ex * ex && v < -0.14 && lit < 0.3) c = K.b === c ? K.d : K.b;    // the lid's shadow under the brow
      if (au < 0.09 && v > -0.15 && v < 0.32) c = u * sun > 0 ? K.l : K.b;                                    // nose ridge
      if (u * sun < -0.06 && u * sun > -0.14 && v > -0.02 && v < 0.33) c = K.d;                              // nose shade
      if (Math.abs(au - 0.09) < 0.04 && v > 0.3 && v < 0.36) c = F;                                        // nostrils
    }
    // moustache: a swoop from under the nose out to curled tips
    const mv = 0.42 + au * 0.14 - (au > 0.36 ? (au - 0.36) * 1.3 : 0);
    if (au < 0.54 && v > mv - 0.05 && v < mv + 0.05 + (0.36 - Math.abs(au - 0.18)) * 0.05) { c = lit > 0.15 ? K.l : K.b; if (v > mv + 0.03 + (0.36 - Math.abs(au - 0.18)) * 0.05) c = F; part = 1; }
    if (au < 0.12 && Math.abs(v - 0.58) < 0.8 * px1) c = F;                                                  // the mouth, half hidden
    put(px, py, c, part);
  }
}

/**
 * The giant sleeping face (WORLD_BIBLE §6.3 set piece: Moha's own face, never a Buddha head or religious
 * statue) on FAR1, soft: far1 tones for the stone, a crown in haze gold (pale, one step greyer than play
 * gold), its shoulders sinking into the cloud sea. (cx, cy) = face centre, s = face half-height in px.
 */
export function sleepingFace(b, cx, cy, s, seed, o = {}) {
  const T = o.T ?? FAR.far1, sun = o.sun ?? 1;
  const K = { d: T.d, b: T.b, l: T.l, hl: T.hl, cd: R.slil[3], cb: R.haze[2], cl: R.haze[3], chl: R.haze[3], jewel: R.rose[3], g1: R.rose[3], g2: R.lilac[4] };
  // shoulders first: a soft rounded mass under the beard, sinking into the cloud sea
  for (let py = Math.round(cy + s * 0.9); py < Math.min(b.h, cy + s * 3.2); py++) for (let px = Math.round(cx - s * 2); px <= cx + s * 2; px++) {
    const u = (px - cx) / (s * 1.9), v = (py - cy - s * 2.3) / (s * 1.25);
    if (u * u + v * v > 1) continue;
    const e = u * sun + (fbm(seed + 21 >>> 0, px, py, 14, 2) - 0.5) * 0.3;
    put(b, px, py, e > 0.62 ? T.l : e < -0.62 ? T.d : T.b);
  }
  kingFace(cx, cy, s, o.tilt ?? 0.16, K, sun, seed, (x, y, c) => put(b, x, y, c));
}

// ---- mid architecture ------------------------------------------------------------------------------

/**
 * The mid row on FAR2 (scroll 0.5): a terrace edge on a cloud bank with vedika railing runs, pavilions,
 * wilting trees and lamp posts, based at `floorY` (layer px), with gaps (`gapK` share) that show the
 * far planes. Seeded per 40 px cell by position, never by list order.
 */
export function midRow(b, floorY, seed, o = {}) {
  const T = o.T ?? FAR.near, s0 = seed >>> 0, x0 = o.x0 ?? 0, x1 = o.x1 ?? b.w, gapK = o.gapK ?? 0.3, sun = o.sun ?? 1;
  // terrace slab under everything (edge-on top, a darker face)
  for (let x = x0; x < x1; x++) {
    const cell = Math.floor(x / 120), gap = r01(s0 + 1, cell, 0) < gapK;
    if (gap) continue;
    for (let y = floorY; y < Math.min(b.h, floorY + 14 + (cell & 1) * 6); y++) put(b, x, y, y === floorY ? T.hl : y < floorY + 3 ? T.l : T.b);
    if (((x + 3) % 26) < 2 && r01(s0 + 2, cell, 1) > 0.3) for (let y = floorY - 9; y < floorY; y++) put(b, x, y, T.b);   // vedika posts
    if (r01(s0 + 2, cell, 1) > 0.3) { put(b, x, floorY - 7, T.l); put(b, x, floorY - 4, T.b); }                      // rails
  }
  for (let cell = Math.floor(x0 / 120); cell * 120 < x1; cell++) {
    if (r01(s0 + 1, cell, 0) < gapK) continue;
    const kind = r01(s0 + 3, cell, 0), cx = cell * 120 + 20 + Math.floor(r01(s0 + 4, cell, 0) * 80);
    if (kind < 0.55) pavilion(b, cx, floorY, 34 + Math.floor(r01(s0 + 5, cell, 0) * 24), T, s0 + cell, { tiers: kind < 0.15 ? 2 : 1, sun });
    else if (kind < 0.8) farTree(b, cx, floorY, 6 + Math.floor(r01(s0 + 6, cell, 0) * 5), T, s0 + 31 + cell, sun);
    else { for (let y = 0; y < 22; y++) put(b, cx, floorY - y, T.b); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 4) put(b, cx + x, floorY - 25 + y, T.hl); }
  }
}

/**
 * A waterfall of light falling UPWARD (§6.3 set piece) on a far plane: a column of bright streaks
 * rising from a cloud bank, wider at the bottom, broken into dashes (the runtime adds rising motes).
 */
export function upFall(b, cx, baseY, h, w, seed) {
  const s0 = seed >>> 0;
  for (let y = 0; y < h; y++) {
    const t = y / h, hw = Math.max(1, Math.round(w * (1 - t * 0.55) / 2));
    for (let x = -hw; x <= hw; x++) {
      const streak = fbm(s0, (cx + x) * 3, (baseY - y) * 0.15, 6, 1);
      if (streak < 0.42 + t * 0.25) continue;
      const c = Math.abs(x) < hw * 0.35 ? R.haze[3] : streak > 0.7 ? R.haze[2] : R.haze[1];
      put(b, cx + x, baseY - y, c);
    }
  }
}

export { dith };
