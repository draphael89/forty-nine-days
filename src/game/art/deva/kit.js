// Gilded Wilt art kit (realm III, deva): ramps, the parallax contract of deva rooms, and the small
// painters every deva piece shares (marble masses, gold inlay, peeling gold leaf, flowers). DOM-free,
// bake time only. Owner: DEVA environment (R5).
//
// Value design (the one realm where warm is FAR and the frame is HIGH-KEY, WORLD_BIBLE §6.3 / §10 rule 11):
//   sky      the brightest plane: lilac at the top, dusk_haze cream and gold toward the low sun
//   far1     isles, the sleeping face: one step darker and greyer than the sky around them
//   far2     mid architecture (pavilion roofs, vedika rows, wilting trees): shade_lilac 1-2
//   back/play lit marble (ivory 2-3 under the lilac ambient, gold rims from the sun), dark masses only as
//            tree crowns, drapery and the terrace's shaded underside
//   fg       wilt_lilac 0 / decay_umber 0-1 silhouettes, 8-15 % of the frame, never over the play band
// The hero's ink cloak stays the darkest thing in the play band: behind the band sit the sky, the hazy far
// planes and lit marble (>= 2 value steps above the cloak), never a near-black mass.
//
// Colour rule: every colour is a step of a DESIGN_LOCK deva ramp (palette.js). No pure black, nothing in the
// soul-cyan band (celestial_jade is used only at its darkest, desaturated steps), no outlines on environment.

import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, rand01, hash2 } from '../../../engine/core/rng.js';

export const R = Object.freeze({
  ivory: RAMPS['deva.marble_ivory'],     // #3a332e #6a5f55 #a0958a #d2c8bb #f4ede2
  gold: RAMPS['deva.antique_gold'],      // #2e2008 #5e4210 #9a7018 #d4a62e #ffe27a
  rose: RAMPS['deva.dusk_rose'],         // #2a1424 #4e2440 #7e3a5a #b45a78 #e898a6
  lilac: RAMPS['deva.wilt_lilac'],       // #241a36 #3c2c58 #5c4682 #8468ac #b49ad4
  umber: RAMPS['deva.decay_umber'],      // #140e0a #241812 #3a281c #54402c #6e5a40
  jade: RAMPS['deva.celestial_jade'],    // #0e1e18 #1a3428 #2a5040 #3e705a #5c9478
  slil: RAMPS['deva.shade_lilac'],       // #453a56 #62557a #84769a #a89cba
  haze: RAMPS['deva.dusk_haze'],         // #c4a8c0 #dcbcc4 #f0d2b4 #fbe6a2
});

/**
 * The sky ladder, top (cool, far from the sun) -> bottom (warm, at the sun's horizon). Every far tone of
 * the realm is a step of it.
 */
export const SKY = Object.freeze([R.lilac[3], R.slil[3], R.lilac[4], R.haze[0], R.haze[1], R.haze[2], R.haze[3]]);

/**
 * Marble on a lilac shade path: dark -> light. Lit marble reads ivory, shaded marble reads lilac (the realm's
 * rule "shadows are Wilt Lilac"): the shade steps come from shade_lilac, not from a grey.
 *   0 #3c2c58  1 #453a56  2 #62557a  3 #84769a  4 #a0958a  5 #d2c8bb  6 #f4ede2
 */
export const MARBLE = Object.freeze([R.lilac[1], R.slil[0], R.slil[1], R.slil[2], R.ivory[2], R.ivory[3], R.ivory[4]]);

/** Far-plane tones (unlit, final values), one sky step apart per plane (LOCK 5.2). */
export const FAR = Object.freeze({
  far1: { d: R.slil[2], b: R.slil[3], l: R.haze[0], hl: R.haze[1] },     // isles, the face, far pavilions
  far2: { d: R.slil[1], b: R.slil[2], l: R.slil[3], hl: R.haze[0] },     // mid architecture
  near: { d: R.slil[0], b: R.slil[1], l: R.slil[2], hl: R.slil[3] },     // the nearest far row (trees, vedika)
});

/** The only world material with the UNLIT flag (far planes painted at final values). */
export const UNLIT_FAR = MAT.FG_SILHOUETTE;

/** Parallax of every deva room (WORLD_BIBLE §10: sky 0.1, far 0.25, mid 0.5, foreground 1.3). */
export const PARALLAX = Object.freeze([[0.1, 0.1], [0.25, 0.25], [0.5, 0.5], [1, 1], [1, 1], [1, 1], [1, 1], [1.3, 1.3]]);

export const clampi = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const at = (ramp, i) => ramp[clampi(i | 0, 0, ramp.length - 1)];
export const r01 = (seed, a, b = 0) => rand01(seed >>> 0, a | 0, b | 0);
export const hs = (seed, a) => hash2(seed >>> 0, a | 0);

/** Clustered tone step (-1, 0, +1) from thresholded low-frequency noise: patches, never flecks. */
export function patch(seed, x, y, scale = 10, hi = 0.64, lo = 0.36) {
  const n = fbm(seed >>> 0, x, y, scale, 2, 0.5);
  return n > hi ? 1 : n < lo ? -1 : 0;
}

/** Layer-space x that shows at screen x `sx` when the play camera is at `camX` (parallax k). */
export const layerX = (k, camX, sx) => sx + Math.floor(camX * k);

/** 4x4 Bayer threshold 0..1 (world-anchored ordered dither for authored bands, LOCK 1.5). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

/**
 * A continuous tone index t into a ramp: solid steps, with a Bayer-dithered transition only within
 * `band` of each half-step boundary (LOCK 1.5: ordered dither in limited bands, never a smooth gradient).
 */
export function dith(ramp, t, x, y, band = 0.12) {
  const lo = Math.floor(t), f = t - lo;
  if (f < 0.5 - band) return at(ramp, lo);
  if (f > 0.5 + band) return at(ramp, lo + 1);
  return at(ramp, (f - (0.5 - band)) / (2 * band) > bayer(x, y) ? lo + 1 : lo);
}

// ---- marble -------------------------------------------------------------------------------------

/**
 * Dressed marble as a calm value mass (LOCK 1.4): large blocks in courses, ONE tone per course band,
 * joints one lilac step down, a chipped lit edge on some blocks, sparse soft veins (2-3 px long, one step).
 * `tone(x, y)` returns the MARBLE index for the mass (0..6); `inside(x, y)` the mask.
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} buf
 * @param {{ m?: number, bw?: number, bh?: number, h?: number, veins?: boolean, gold?: boolean }} [o]
 */
export function marble(buf, x0, y0, x1, y1, inside, tone, seed, o = {}) {
  const m = o.m ?? MAT.MARBLE, bw = o.bw ?? 30, bh = o.bh ?? 12, hh = o.h ?? 4, veins = o.veins ?? true;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!inside(x, y)) continue;
    const row = Math.floor(y / bh), off = Math.floor(r01(seed + 1, row, 0) * bw);
    const bx = Math.floor((x + off) / bw), lx = (x + off) % bw, ly = ((y % bh) + bh) % bh;
    const joint = lx === 0 || ly === 0;
    const nud = r01(seed + 2, bx, row);
    let t = tone(x, y);
    if (joint) t -= 1;
    else if (ly === 1 && nud > 0.45 && lx > 2 + Math.floor(nud * 9) && lx < bw - 4) t += 1;   // chipped lit upper edge
    else if (veins && fbm(seed + 7 >>> 0, x * 0.7 + y * 0.9, y * 0.4 - x * 0.2, 9, 2) > 0.78) t -= 1;   // soft lilac vein
    buf.set(x, y, at(MARBLE, t), m, joint ? hh - 2 : hh + (nud > 0.7 ? 1 : 0), 0);
  }
}

/**
 * A gold inlay band (S2-deva #1): a horizontal strip of `h` px, a dark bed with a repeating gold
 * lotus-scroll (invented geometry, LOCK rule 9), a lit top line. Peeled spans (seeded) show the bed.
 */
export function goldBand(buf, x0, x1, y, h, seed, o = {}) {
  const m = o.m ?? MAT.GOLD, peel = o.peel ?? 0.18;
  for (let x = x0; x < x1; x++) {
    const span = Math.floor(x / 23), peeled = r01(seed + 3, span, 0) < peel;
    for (let yy = 0; yy < h; yy++) {
      const py = y + yy;
      let c;
      if (yy === 0) c = peeled ? R.umber[3] : R.gold[3];
      else if (yy === h - 1) c = R.gold[1];
      else {
        // scroll: a sine wave crossed by small diamonds every 12 px
        const u = (x + 6) % 12, wave = Math.round((h - 3) / 2 + Math.sin((x / 12) * Math.PI * 2) * ((h - 3) / 2));
        const on = yy - 1 === wave || (u === 6 && yy > 0 && yy < h - 1) || (Math.abs(u - 6) === 1 && yy === Math.floor(h / 2));
        c = peeled ? (on ? R.umber[2] : R.umber[1]) : on ? R.gold[3] : R.gold[1];
        if (!peeled && on && yy === 1) c = R.gold[4];
      }
      buf.set(x, py, c, m, 5 - (yy === h - 1 ? 1 : 0), 0);
    }
  }
}

/**
 * Peeling gold leaf over marble (S2-deva #6): irregular flakes painted where low-frequency noise is high,
 * each flake a lit top-left edge and a body on antique_gold 2-3; tiny curled flakes hang under some.
 */
export function goldLeaf(buf, x0, y0, x1, y1, seed, o = {}) {
  const k = o.k ?? 0.74, m = o.m ?? MAT.GOLD;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!buf.covered(x, y)) continue;
    const sc = o.scale ?? 20, n = fbm(seed >>> 0, x, y * 1.25, sc, 2);
    if (n < k) continue;
    const edge = fbm(seed >>> 0, x - 1, (y - 1) * 1.25, sc, 2) < k;
    buf.set(x, y, edge ? R.gold[4] : n > k + 0.08 ? R.gold[3] : R.gold[2], m, buf.heightAt(x, y) + 1, 0);
  }
}

// ---- flowers -----------------------------------------------------------------------------------

/** Flower tones by wilt (0 fresh rose, 1 lilac, 2 browning). Each: [shade, body, light]. */
export const BLOOM = Object.freeze([
  [R.rose[1], R.rose[2], R.rose[3]],
  [R.lilac[1], R.lilac[2], R.lilac[3]],
  [R.umber[2], R.rose[1], R.rose[2]],
]);

/**
 * One small flower cluster (rose / lilac / wilting), 3-7 px across: a rounded clump with a lit top-left
 * and a shaded bottom; wilting ones droop (taller than wide) and brown. Lit, FOLIAGE material.
 */
export function bloom(buf, cx, cy, r, wilt, seed, o = {}) {
  const T = BLOOM[clampi(wilt, 0, 2)], m = o.m ?? MAT.FOLIAGE, h0 = o.h ?? 3, droop = wilt >= 2 ? 1.5 : 1;
  for (let y = -r; y <= Math.ceil(r * droop); y++) for (let x = -r; x <= r; x++) {
    const d = (x * x) / (r * r + 0.3) + (y * y) / ((y > 0 ? r * droop : r) ** 2 + 0.3);
    if (d > 1) continue;
    if (d > 0.7 && r01(seed, x + 9, y + 9) < 0.35) continue;      // ragged rim (clustered: only on the edge)
    const k = x * 0.6 + y;
    const c = k < -r * 0.45 ? T[2] : k > r * 0.55 ? T[0] : T[1];
    buf.set(Math.round(cx + x), Math.round(cy + y), c, m, h0 + (1 - d) * 2, 0);
  }
}

/** Wisteria-like hanging raceme (S1-terrace trees, S2-deva #6): a tapering drip of small clusters. */
export function raceme(buf, x, y, len, wilt, seed, o = {}) {
  const T = BLOOM[clampi(wilt, 0, 2)], m = o.m ?? MAT.FOLIAGE, h0 = o.h ?? 3;
  for (let i = 0; i < len; i++) {
    const w = Math.max(0, Math.round((1 - i / len) * 2.2 + (r01(seed, i, 1) < 0.3 ? 1 : 0))), sx = Math.round(Math.sin((i + (seed & 7)) * 0.5) * 0.8);
    for (let dx = -w; dx <= w; dx++) {
      if (Math.abs(dx) === w && w > 0 && r01(seed, i, dx + 5) < 0.4) continue;
      const c = dx < 0 ? T[2] : dx > 0 && w > 0 ? T[0] : T[1];
      buf.set(x + dx + sx, y + i, (i & 3) === 3 && dx === 0 ? T[0] : c, m, h0 + (w - Math.abs(dx)), 0);
    }
  }
}
