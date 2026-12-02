// Combat FX painters: every frame of every effect, painted in code into PixelBufs (D9 channels).
// DOM-free; no randomness beyond integer hashes of (effect, frame, pixel). Owner: COMBAT (R4).
//
// Reference: refs/locked/S8.png (S8.crops.txt): #1 dash afterimages (checker-dithered silhouettes,
// the scarf kept as a dim cyan line), #2 double-jump ring (flattened edge-on here, LOCK 5.1),
// #3 hit sparks: light = a small pearl 4-point star with cyan flecks, heavy = a cyan starburst with
// a pale ring, a dark centre and thin broken rays; #24 death dissolve (square cyan motes, dense at
// the body, sparse above). S8 has no slash smear: the arcs follow WORLD_BIBLE / KEYART ("leaves a
// short cyan arc") and the R4 brief (pixel clusters with a dithered falloff, never a soft glow).
//
// Rules these painters keep (main-ref/LOCK.md):
//   3.2 soul-cyan is the hero's: every strike, ring and afterimage is on hero.soul_cyan
//   3.5 pure white is only the 2 f hit flash: the brightest fx pixel is soul_cyan[4] or ui.pickup_pearl[1]
//   hard pixels only: coverage is solid or an ordered dither (4x4 Bayer, in 2 px clusters for
//   dissolves), colours are whole ramp steps, emissive is per step. No alpha, no gradients.
// Every colour is in every realm's snap palette (hero.* and ui.* ramps are appended to each set).
//
// A frame is { buf, ox, oy }: the buffer cropped to its pixels and its top-left relative to the
// effect's origin, painted FACING RIGHT (the drawer mirrors: x = originX - ox - buf.w, flipX).

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt } from '../../engine/art/palette.js';
import { hash3 } from '../../engine/core/rng.js';
import { extrasOf, HAND, FERRY_POLE } from '../combat/weapons.js';

/** soul-cyan steps dark -> light, and their emissive (0..255) */
export const CY = Object.freeze([0, 1, 2, 3, 4].map((i) => rampAt('hero.soul_cyan', i)));
// Kept LOW on purpose: MAT.FX is an emitter (never darker than its paint), and the light pass adds
// emissive x 2.2 on top, so anything above about 0.3 washes every step to white and feeds the bloom
// a blob (seen in out/r4-combat/z: the first pass at 70..255 turned the crescent into a soft halo).
const CY_E = Object.freeze([0, 0, 6, 12, 20]);
export const PEARL = Object.freeze([rampAt('ui.pickup_pearl', 0), rampAt('ui.pickup_pearl', 1)]);
/** default dust: prayer-flag white (in every palette); rooms pass their own ramp to the drawer as a tint */
export const DUST = Object.freeze([rampAt('ui.light_wind_white', 0), rampAt('ui.light_wind_white', 1)]);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** ordered-dither threshold 0..1 at a pixel; `cluster` = cell size in px (2 = chunky dissolve) */
export const bayer = (x, y, cluster = 1) => (BAYER[(((y / cluster) | 0) & 3) * 4 + (((x / cluster) | 0) & 3)] + 0.5) / 16;

const cy = (b, x, y, i) => b.set(x, y, CY[i], MAT.FX, 6, CY_E[i], 0, 0);
const pearl = (b, x, y, i) => b.set(x, y, PEARL[i], MAT.FX_SPARK, 6, i ? 20 : 8, 0, 0);

/** Crop a painted canvas to its pixels. @param {PixelBuf} b @param {number} ox origin x in the canvas @param {number} oy */
function crop(b, ox, oy) {
  const r = b.bounds();
  if (!r) { const e = new PixelBuf(1, 1, MAT.FX); return { buf: e, ox: 0, oy: 0, empty: true }; }
  const out = new PixelBuf(r.w, r.h, MAT.FX);
  out.blit(b, -r.x, -r.y);
  return { buf: out, ox: r.x - ox, oy: r.y - oy, empty: false };
}

// ---- slash smears -----------------------------------------------------------------------------------
/** ticks a smear lingers after the last active frame */
export const SLASH_LINGER = 4;

/**
 * One frame of an attack's smear. Frames 0..active-1 are the active frames (the head is at the
 * pole's angle on that tick, the tail trails back toward the start); the next SLASH_LINGER frames
 * are the dissolve after the swing (tail catches up, colours cool one step per frame, 2 px
 * clusters drop out).
 * @param {import('../combat/weapons.js').AttackDef} def @param {number} frame
 */
export function paintSlash(def, frame) {
  const A = def.arc, n = def.active, CW = 104, OX = 52, OY = 70;
  const b = new PixelBuf(CW, CW, MAT.FX);
  const dir = Math.sign(A.a1 - A.a0), span = Math.abs(A.a1 - A.a0);
  const linger = Math.max(0, frame - (n - 1));                     // 0 while active
  const headP = Math.min(1, (frame + 1) / n);                       // sweep progress of the head
  const tailP = linger > 0 ? 0.3 + 0.6 * (linger / (SLASH_LINGER + 1)) : Math.max(0, headP - 0.78);
  const fade = linger / (SLASH_LINGER + 1);                          // 0 .. <1
  const hx = OX + HAND[0], hy = OY + HAND[1];
  const salt = def.kind * 16 + frame;
  for (let y = 0; y < CW; y++) for (let x = 0; x < CW; x++) {
    const dx = x + 0.5 - hx, dy = y + 0.5 - hy, r = Math.hypot(dx, dy);
    if (r > A.tip + 0.5 || r < A.inner - 2) continue;
    // angle as sweep progress 0..1 from a0 toward a1
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    let p = ((deg - A.a0) * dir) / span;
    if (p < -0.2) p += 360 / span; else if (p > 1.2) p -= 360 / span;
    if (p < tailP || p > headP) continue;
    const u = (p - tailP) / Math.max(1e-6, headP - tailP);          // 0 tail .. 1 head
    // crescent: a blade of `thick` px at the head tapering to a point at the tail, hugging the tip path;
    // the leading edge is cut on a slant so the head is a wedge, not a wall
    const w = A.thick * Math.pow(u, 0.75) * (linger ? 1 - 0.45 * fade : 1);
    const v = (A.tip - r) / Math.max(0.75, w);                      // 0 outer edge .. 1 inner edge
    if (v < -0.35 / Math.max(0.75, w)) continue;
    if (u > 1 - Math.min(v, 1.6) * 0.16) continue;
    if (v > 1) {
      // the falloff behind the blade (the shaft's blur): an ordered-dither skirt, 50% then 25%, two dark steps
      const s = (v - 1) / 0.75;                                      // 0 at the blade's inner edge .. 1
      if (s > 1 || u < 0.3 || linger > 1) continue;
      if ((s < 0.45 ? 0.5 : 0.25) * (linger ? 0.6 : 1) <= bayer(x, y)) continue;
      cy(b, x, y, s < 0.45 && !linger ? 1 : 0);
      continue;
    }
    // ordered dither: the tail third breaks up, the inner edge is a 1 px checker, the dissolve drops 2 px clusters
    let cov = 0.25 + u * 2.4 - Math.max(0, v - 0.7) * 1.4;
    if (linger) cov -= fade * 1.5 - 0.15;
    if (cov < 1 && cov <= bayer(x, y, linger ? 2 : 1)) continue;
    if (linger >= 2 && hash3(salt, x >> 1, y >> 1) % 100 < 18 * (linger - 1)) continue;
    // colour: white-cyan core on the outer leading edge, stepping down toward the tail and the inside
    let i = 2;
    if (u > 0.5 && v < 0.42) i = 4; else if (u > 0.26 && v < 0.75) i = 3; else if (u < 0.14) i = 1;
    if (v > 0.85 && i > 1) i--;
    i = Math.max(0, i - linger);
    cy(b, x, y, i);
  }
  // a few detached chips ahead of the dissolve front (pixel clusters breaking off the tail)
  if (frame >= 1) {
    const chips = linger ? 5 : 3;
    for (let k = 0; k < chips; k++) {
      const h = hash3(salt, k, 77), pp = tailP - 0.02 - ((h & 63) / 63) * 0.22, rr = A.tip - 1 - ((h >>> 6) & 7) * (A.thick / 9);
      if (pp < 0) continue;
      const a = ((A.a0 + dir * pp * span) * Math.PI) / 180, px = Math.round(hx + Math.cos(a) * rr), py = Math.round(hy + Math.sin(a) * rr);
      const big = ((h >>> 9) & 3) === 0, i = Math.max(0, 1 - (linger > 2 ? 1 : 0));
      cy(b, px, py, i); if (big) { cy(b, px + 1, py, i); cy(b, px, py + 1, Math.max(0, i - 1)); }
    }
  }
  return crop(b, OX, OY);
}

/** every frame of every Ferry Pole smear: { c1: Frame[], c2, c3, air } */
export function paintSlashes(weapon = FERRY_POLE) {
  const out = {};
  for (const def of [...weapon.combo, weapon.air, ...extrasOf(weapon).all]) {
    out[def.id] = [];
    for (let f = 0; f < def.active + SLASH_LINGER; f++) out[def.id].push(paintSlash(def, f));
  }
  return out;
}

// ---- hit sparks ----------------------------------------------------------------------------------------
const DIR8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
function ray(b, cx, cy_, d, r0, r1, col, gapEvery = 0) {
  for (let r = r0; r <= r1; r++) {
    if (gapEvery && (r - r0) % gapEvery === gapEvery - 1) continue;
    col(b, cx + d[0] * r, cy_ + d[1] * r, r);
  }
}

/** Light hit: a pearl 4-point star with cyan flecks (S8 #3 left). 4 frames x 2 ticks. Origin = centre. */
export function paintSparkLight(frame) {
  const S = 17, c = 8, b = new PixelBuf(S, S, MAT.FX_SPARK);
  if (frame === 0) {
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) pearl(b, c + x, c + y, 1);
    for (let k = 0; k < 4; k++) ray(b, c, c, DIR8[k], 2, 3, (bb, x, y, r) => pearl(bb, x, y, r === 2 ? 1 : 0));
  } else if (frame === 1) {
    // S8 #3 left: a fat pearl heart (5 x 5 less its corners), short arms, cyan only at the tips
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) <= 3) pearl(b, c + x, c + y, Math.abs(x) + Math.abs(y) <= 2 ? 1 : 0);
    for (let k = 0; k < 4; k++) ray(b, c, c, DIR8[k], 3, 5, (bb, x, y, r) => (r < 4 ? pearl(bb, x, y, 1) : cy(bb, x, y, r === 4 ? 3 : 2)));
    for (let k = 4; k < 8; k++) cy(b, c + DIR8[k][0] * 3, c + DIR8[k][1] * 3, 3);
  } else if (frame === 2) {
    pearl(b, c, c, 1);
    for (let k = 0; k < 4; k++) ray(b, c, c, DIR8[k], 4, 7, (bb, x, y, r) => (r < 6 ? pearl(bb, x, y, 0) : cy(bb, x, y, 2)));
    for (let k = 4; k < 8; k++) cy(b, c + DIR8[k][0] * 4, c + DIR8[k][1] * 4, 2);
  } else {
    for (let k = 0; k < 4; k++) cy(b, c + DIR8[k][0] * 7, c + DIR8[k][1] * 7, 1);
    for (let k = 4; k < 8; k += 2) cy(b, c + DIR8[k][0] * 5, c + DIR8[k][1] * 5, 1);
  }
  return crop(b, c, c);
}
export const SPARK_LIGHT_FRAMES = 4;

/** Heavy hit: a cyan starburst, pale ring, dark centre with a pearl plus, thin broken rays (S8 #3 right). 5 frames x 2 ticks. */
export function paintSparkHeavy(frame) {
  const S = 41, c = 20, b = new PixelBuf(S, S, MAT.FX_SPARK);
  const ring = (r0, r1, i, dither = 0) => {
    for (let y = -r1 - 1; y <= r1 + 1; y++) for (let x = -r1 - 1; x <= r1 + 1; x++) {
      const d = Math.hypot(x, y);
      if (d < r0 - 0.5 || d > r1 + 0.35) continue;
      if (dither && bayer(c + x, c + y) < dither) continue;
      cy(b, c + x, c + y, d > r1 - 0.6 && i > 2 ? i - 1 : i);
    }
  };
  // the 8 minor rays sit between the main ones (knight's-move slopes keep them on the pixel grid)
  const MINOR = [[2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];
  // a main ray: 2 px thick near the ring, then 1 px, with the colour stepping down toward the tip
  const thick = (k, r0, r1, split, col) => {
    const d = DIR8[k], n = [-d[1], d[0]];
    for (let r = r0; r <= r1; r++) { col(b, c + d[0] * r, c + d[1] * r, r); if (r < split) col(b, c + d[0] * r + n[0], c + d[1] * r + n[1], r); }
  };
  // a diagonal ray: 2 x 2 blocks stepping outward with gaps (S8's chunky diagonals)
  const blocks = (k, list, i) => { const d = DIR8[k]; for (const r of list) for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 2; xx++) cy(b, c + d[0] * r + xx - (d[0] < 0 ? 1 : 0), c + d[1] * r + yy - (d[1] < 0 ? 1 : 0), i); };
  if (frame === 0) {
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.3) cy(b, c + x, c + y, Math.hypot(x, y) < 2 ? 4 : 3);
    ring(4, 5, 2);
    for (let k = 0; k < 4; k++) thick(k, 6, 10, 9, (bb, x, y, r) => cy(bb, x, y, r < 9 ? 3 : 2));
    for (let k = 4; k < 8; k++) blocks(k, [4], 2);
  } else if (frame === 1) {
    ring(3, 4, 3); ring(5, 6, 2); ring(7, 7, 1, 0.5);
    for (let k = 0; k < 4; k++) pearl(b, c + DIR8[k][0], c + DIR8[k][1], 1);
    pearl(b, c, c, 1);
    for (let k = 0; k < 4; k++) thick(k, 7, 18, 12, (bb, x, y, r) => cy(bb, x, y, r < 11 ? 3 : r < 16 ? 2 : 1));
    for (let k = 4; k < 8; k++) { ray(b, c, c, DIR8[k], 5, 10, (bb, x, y, r) => cy(bb, x, y, r < 8 ? 2 : 1)); blocks(k, [6], 2); }
    for (const m of MINOR) { cy(b, c + m[0] * 4, c + m[1] * 4, 2); cy(b, c + m[0] * 5, c + m[1] * 5, 1); }
  } else if (frame === 2) {
    ring(5, 6, 2, 0.4); ring(7, 7, 1, 0.6);
    pearl(b, c, c, 1); pearl(b, c - 1, c, 0); pearl(b, c + 1, c, 0); pearl(b, c, c - 1, 0); pearl(b, c, c + 1, 0);
    for (let k = 0; k < 4; k++) thick(k, 10, 19, 13, (bb, x, y, r) => cy(bb, x, y, r < 14 ? 2 : 1), 5);
    for (let k = 4; k < 8; k++) { ray(b, c, c, DIR8[k], 7, 12, (bb, x, y, r) => cy(bb, x, y, r < 10 ? 1 : 0), 3); blocks(k, [9], 1); }
    for (const m of MINOR) { cy(b, c + m[0] * 5, c + m[1] * 5, 1); cy(b, c + m[0] * 7, c + m[1] * 7, 0); }
  } else if (frame === 3) {
    pearl(b, c, c, 0);
    for (let k = 0; k < 4; k++) ray(b, c, c, DIR8[k], 15, 19, (bb, x, y, r) => cy(bb, x, y, r < 18 ? 1 : 0), 3);
    for (let k = 4; k < 8; k++) ray(b, c, c, DIR8[k], 11, 13, (bb, x, y) => cy(bb, x, y, 0), 2);
    for (const m of MINOR) cy(b, c + m[0] * 8, c + m[1] * 8, 0);
  } else {
    for (let k = 0; k < 4; k++) { cy(b, c + DIR8[k][0] * 19, c + DIR8[k][1] * 19, 0); }
    for (let k = 4; k < 8; k++) cy(b, c + DIR8[k][0] * 13, c + DIR8[k][1] * 13, 0);
  }
  return crop(b, c, c);
}
export const SPARK_HEAVY_FRAMES = 5;

// ---- rings (edge-on) ----------------------------------------------------------------------------------------
/**
 * An expanding ring seen from the side: a thin bright line along its plane with a hot cap at each
 * end (where the ring turns toward the viewer) and splash teeth standing off it (S8 #2, flattened
 * to the side view per LOCK 5.1 / INDEX S8 note). Origin = the centre, on the floor line.
 * @param {number} R final half-width px @param {number} frame @param {number} frames @param {boolean} [teethUp] teeth only upward (on a floor)
 */
export function paintRing(R, frame, frames, teethUp = true) {
  const W = R * 2 + 16, H = 34, ox = W >> 1, oy = 22, b = new PixelBuf(W, H, MAT.FX);
  const t = frame / (frames - 1), r = Math.max(2, Math.round(R * (1 - (1 - t) * (1 - t)))), fade = Math.max(0, (t - 0.45) / 0.55);
  const salt = R * 64 + frame;
  for (let x = -r; x <= r; x++) {
    const e = Math.abs(x) / r;                                  // 0 centre .. 1 the ends
    const cap = r - Math.abs(x) < Math.max(2, 4 - frame);
    // the line: 2 px at the caps, 1 px between; the middle thins out first as the ring ages
    let i = cap ? 4 : e > 0.6 ? 3 : 2;
    i = Math.max(0, i - Math.round(fade * 3));
    const keep = cap ? 1.2 - fade : 0.95 - fade * 1.3 + e * 0.5;
    if (keep < 1 && keep <= bayer(x + ox, oy)) continue;
    cy(b, ox + x, oy, i);
    // the band: a core line with a darker line above and below while the ring is young (the two rims seen edge-on)
    if (fade < 0.8 && (cap || e > 0.2)) { cy(b, ox + x, oy - 1, Math.max(0, i - 1)); if (frame <= 3 && (cap || ((x + ox) & 1) === 0)) cy(b, ox + x, oy + 1, Math.max(0, i - 2)); }
    if (cap && frame <= 2) cy(b, ox + x, oy - 2, Math.max(0, i - 2));
  }
  // teeth: 1 px spikes; tallest near the caps on the early frames, leaning outward
  const teeth = Math.round(6 + R / 3);
  for (let k = 0; k < teeth; k++) {
    const h = hash3(salt >> 6, k, 91), side = k & 1 ? 1 : -1;
    const pos = 0.3 + ((h & 255) / 255) * 0.72, x = Math.round(side * pos * r);
    const tall = Math.round((3 + ((h >>> 8) & 3) + (pos > 0.75 ? 4 : 0)) * (1 - t * 0.85) * (R > 16 ? 1.5 : 0.9));
    for (let y = 1; y <= tall; y++) {
      const lean = pos > 0.6 && y > 2 ? side : 0;
      const i = Math.max(0, (y === tall ? 2 : 3) - Math.round(fade * 3));
      cy(b, ox + x + lean, oy - y, i);
      if (y <= tall >> 1 && (k % 3) === 0) cy(b, ox + x + lean + side, oy - y, Math.max(0, i - 1));       // every third tooth has a 2 px root
      if (!teethUp && y <= tall - 1 && (k & 2)) cy(b, ox + x + lean, oy + y, Math.max(0, i - 1));
    }
    // a droplet thrown off the tooth
    if (frame >= 1 && frame < frames - 1 && (h >>> 12) % 2 === 0) {
      const dx2 = ox + x + side * (1 + frame), dy2 = oy - tall - 2 - frame, i2 = Math.max(0, 2 - Math.round(fade * 2));
      cy(b, dx2, dy2, i2); if ((h >>> 14) & 1) { cy(b, dx2 + 1, dy2, i2); cy(b, dx2, dy2 + 1, Math.max(0, i2 - 1)); }
    }
  }
  return crop(b, ox, oy);
}

// ---- dust ---------------------------------------------------------------------------------------------------
/**
 * A puff of floor dust: a few round lobes that swell, drift and break into dithered clusters.
 * Lit material (takes the room's light; no emissive), two tones of one ramp. Origin = the floor
 * point it rises from. kind 'land': two lobes sliding apart; 'dash': one lobe trailing back (-x).
 * @param {'land'|'dash'} kind @param {number} frame @param {number} frames
 */
export function paintDust(kind, frame, frames) {
  const W = 44, H = 18, ox = 22, oy = 15, b = new PixelBuf(W, H, MAT.CLOTH);
  const t = frame / (frames - 1), fade = Math.max(0, (t - 0.5) / 0.5);
  const lobes = kind === 'land'
    ? [[-4 - 9 * t, -2 - 2 * t, 3.4 - 1.2 * t], [4 + 9 * t, -2 - 2 * t, 3.4 - 1.2 * t], [-8 - 6 * t, -1 - t, 2.4 - t], [8 + 6 * t, -1 - t, 2.4 - t], [-1 - 3 * t, -1 - 4 * t, 2.2 - 1.4 * t], [2 + 3 * t, -1 - 4 * t, 2 - 1.4 * t]]
    : [[-3 - 8 * t, -3 - 2 * t, 3.6 - 1.4 * t], [-8 - 9 * t, -2 - t, 2.8 - 1.2 * t], [-1 - 4 * t, -1.5 - 3 * t, 2.4 - 1.5 * t], [-12 - 8 * t, -1, 1.6 - 0.8 * t]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = 9, top = false;
    for (const [lx, ly, lr] of lobes) {
      if (lr <= 0.4) continue;
      const dx = x + 0.5 - (ox + lx), dy = y + 0.5 - (oy + ly), d = Math.hypot(dx, dy) / lr;
      if (d < best) { best = d; top = dy < -lr * 0.2 && dx < lr * 0.5; }
    }
    if (best > 1) continue;
    if (y > oy) continue;
    const cov = 1.3 - fade * 1.1 - Math.max(0, best - 0.7) * (0.4 + fade);
    if (cov < 1 && cov <= bayer(x, y)) continue;
    b.set(x, y, DUST[top && fade < 0.7 ? 1 : 0], MAT.CLOTH, 3, 0, top ? -0.25 : 0.1, top ? -0.45 : 0.15);
  }
  return crop(b, ox, oy);
}
export const DUST_FRAMES = 5;

// ---- afterimages and the death dissolve work on a copy of the hero's own buffer -------------------------------------
/** per-stage coverage of an afterimage (12 f fade = 3 stages of 4 ticks) */
const GHOST_COV = [0.62, 0.36, 0.14];
/**
 * Turn a copy of the hero's frame into an afterimage (S8 #1): the body becomes a checker-dithered
 * dark soul-cyan silhouette that thins toward the trailing side; the scarf / slit / heart (the hero's
 * emissive pixels) stay as a dimmer cyan line that thins the same way. Stages nest, so a later stage
 * only removes pixels.
 * R4-fix (motion #11, ENGINE-SHELL's request): the pixels are UNLIT. As lit emitters the dark cyan body took
 * the room's warm light and snapped to grey and green, and the scarf's emissive bloomed into white specks,
 * so three ghosts read as one noisy mass. Unlit, each ghost is two flat steps of hero.soul_cyan, whatever
 * the room's light, and the trailing scarf is dithered so one ghost does not run into the next.
 * @param {PixelBuf} dst same size as src (overwritten) @param {PixelBuf} src @param {number} stage 0..2
 * @param {number} facing 1 | -1 (the trailing side is -facing)
 */
export function ghostInto(dst, src, stage, facing = 1) {
  const { w, h } = src, sc = src.color;
  const r = src.bounds() ?? { x: 0, y: 0, w, h };
  dst.reset();
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const o = (y * w + x) * 4, m = sc[o + 3];
    if (!m) continue;
    const front = (x - r.x + 0.5) / r.w, f = facing >= 0 ? front : 1 - front;       // 0 trailing .. 1 leading
    const glow = m === MAT.ACTOR_EMISSIVE;
    const cov = GHOST_COV[stage] + f * 0.42 + (glow ? 0.12 : 0);
    if (cov < 1 && cov <= bayer(x, y)) continue;
    dst.set(x, y, glow ? CY[Math.max(0, 2 - stage)] : CY[0], MAT.UI, 3, 0, 0, 0);
  }
  return dst;
}
export const GHOST_STAGES = 3, GHOST_STAGE_F = 4;

/**
 * Erode a body buffer from the top for the death dissolve (S8 #24): every pixel above a ragged
 * line is removed; `onMote(x, y, emissive)` is called for the removed ones.
 * @param {PixelBuf} buf edited in place @param {number} lineY rows above this go (buffer px)
 * @param {(x: number, y: number, glow: boolean) => void} onMote @returns {number} pixels removed
 */
export function erodeTop(buf, lineY, onMote) {
  let n = 0;
  const top = Math.max(0, Math.floor(lineY) - 8), bot = Math.min(buf.h, Math.ceil(lineY) + 4);
  for (let y = top; y < bot; y++) for (let x = 0; x < buf.w; x++) {
    const o = (y * buf.w + x) * 4, m = buf.color[o + 3];
    if (!m) continue;
    if (y >= lineY + (hash3(51, x >> 1, y >> 1) % 7) - 3) continue;       // 2 px clusters let go together
    onMote(x, y, m === MAT.ACTOR_EMISSIVE);
    buf.clear(x, y); n++;
  }
  // rows far above the line (missed when the line jumps): clear without motes
  for (let y = 0; y < top; y++) for (let x = 0; x < buf.w; x++) if (buf.color[(y * buf.w + x) * 4 + 3]) { buf.clear(x, y); n++; }
  return n;
}

// ---- damage numbers (R4-fix; DESIGN_LOCK palettes.ui.font: "damage numbers 3x5 white, crits in wrath") -----
// LOCK 3.5 keeps pure white for the 2 f hit flash, so "white" is the top of ui.light_wind_white (#f4f1e8).
// Each glyph is 3 x 5 inside a 1 px ui.panel_ink edge (5 x 7), so it reads over lanterns and over soot alike.
const NUM_INK = rampAt('ui.panel_ink', 0);
const NUM_COL = Object.freeze([rampAt('ui.light_wind_white', 2), rampAt('ui.wrath', 3)]);
const NUM_LOW = Object.freeze([rampAt('ui.light_wind_white', 1), rampAt('ui.wrath', 2)]);
/** 3 x 5 digits, rows top to bottom, 3 bits per row (bit 2 = left) */
const DIGIT_ROWS = Object.freeze([
  [7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7],
]);
/** glyph size and the advance between two digits (their ink edges share a column) */
export const DIGIT_W = 5, DIGIT_H = 7, DIGIT_ADV = 4;
/**
 * One digit. @param {number} d 0..9 @param {boolean} crit wrath instead of white
 * @returns {{ buf: PixelBuf, ox: number, oy: number, empty: boolean, region?: any }} origin = the glyph's top-left
 */
export function paintDigit(d, crit = false) {
  const b = new PixelBuf(DIGIT_W, DIGIT_H, MAT.FX_SPARK), rows = DIGIT_ROWS[d], k = crit ? 1 : 0;
  const on = (x, y) => x >= 0 && x < 3 && y >= 0 && y < 5 && ((rows[y] >> (2 - x)) & 1) === 1;
  for (let y = -1; y <= 5; y++) for (let x = -1; x <= 3; x++) {
    if (on(x, y)) b.set(x + 1, y + 1, y >= 3 ? NUM_LOW[k] : NUM_COL[k], MAT.FX_SPARK, 7, crit ? 26 : 10, 0, 0);     // the lower two rows one step down: a lit top
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1)) b.set(x + 1, y + 1, NUM_INK, MAT.FX, 6, 0, 0, 0);
  }
  return { buf: b, ox: 0, oy: 0, empty: false };
}

// ---- the hero in i-frames (R4-fix) -----------------------------------------------------------------------------
/**
 * The hero dimmed for the i-frame blink: a copy with every second pixel removed (a 1 px checker, the 50 %
 * ordered step). Its own colours, materials and relief, so it is lit like the hero and reads as the hero.
 * @param {PixelBuf} dst same size as src (overwritten) @param {PixelBuf} src @returns {PixelBuf}
 */
export function dimInto(dst, src) {
  const { w } = src, r = src.bounds();
  dst.reset();
  if (!r) return dst;
  dst.blit(src, 0, 0);
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (((x + y) & 1) === 1 && dst.color[(y * w + x) * 4 + 3]) dst.clear(x, y);
  return dst;
}
