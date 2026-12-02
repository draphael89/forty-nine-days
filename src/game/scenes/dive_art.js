// The dive (day 1, the Wheel Well): what the soul falls past. Three silhouette bands, one per
// realm in the order of the run (the Hungry Lanterns, the Burning and the Freezing, the Gilded
// Wilt), each a dim glow in that realm's light with its architecture cut out of it in ink. Only
// ui ramp colours are used, so the cut-scene is on-palette whatever realm palette is set.
// Respect rules (WORLD_BIBLE §13): architecture and lights only, no figures of any being.
//
// Owner: SHELL. DOM-free.

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt } from '../../engine/art/palette.js';
import { rand01, fbm } from '../../engine/core/rng.js';

const U = MAT.UI;
const INK = [0, 1, 2, 3].map((i) => rampAt('ui.panel_ink', i));
const FIRE = [0, 1, 2].map((i) => rampAt('ui.light_fire_red', i)), SKYB = [0, 1, 2].map((i) => rampAt('ui.light_sky_blue', i)),
  GOLD = [0, 1, 2].map((i) => rampAt('ui.light_earth_yellow', i)), PEARL = [rampAt('ui.pickup_pearl', 0), rampAt('ui.pickup_pearl', 1)];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const px = (b, x, y, c) => b.set(x, y, c, U, 0, 0, 0, 0);
export const BAND_W = 640, BAND_H = 230;
export const DIVE_REALMS = Object.freeze(['preta', 'naraka', 'deva']);

/** the glow a band's silhouettes are cut from: a flat core, dithered away above and below
 *  (R4-fix: and toward a side over `fadeL` / `fadeR` px, so two glows in one band never meet on a hard seam) */
function glow(b, col, x0, x1, seed, fadeL = 0, fadeR = 0) {
  for (let y = 0; y < BAND_H; y++) for (let x = x0; x < x1; x++) {
    let t = 1 - Math.abs(y - BAND_H * 0.55) / (BAND_H * 0.5) + (fbm(seed, x, 0, 90, 2) - 0.5) * 0.3;
    if (fadeL > 0 && x - x0 < fadeL) t = Math.min(t, 0.55) - (1 - (x - x0) / fadeL) * 0.5;
    if (fadeR > 0 && x1 - 1 - x < fadeR) t = Math.min(t, 0.55) - (1 - (x1 - 1 - x) / fadeR) * 0.5;
    if (t > 0.55 || (t > 0.12 && bayer(x, y) < (t - 0.12) / 0.43)) px(b, x, y, col);
  }
}
function roof(b, cx, y, half, c) {
  for (let yy = 0; yy < 5; yy++) { const h = Math.round(half * (0.5 + 0.5 * (yy / 4))); for (let x = -h; x <= h; x++) px(b, cx + x, y + yy, c); }
  px(b, cx - half - 1, y + 3, c); px(b, cx + half + 1, y + 3, c); px(b, cx - half - 2, y + 2, c); px(b, cx + half + 2, y + 2, c);
}
function tower(b, cx, base, tiers, w, c, lamp) {
  let y = base;
  for (let t = 0; t < tiers; t++) {
    const tw = w - t * 5, th = 20 - t;
    y -= th;
    for (let yy = 0; yy < th; yy++) for (let x = -(tw >> 1); x <= tw >> 1; x++) px(b, cx + x, y + yy, c);
    if (lamp) { px(b, cx, y + 8, lamp[2]); px(b, cx, y + 9, lamp[1]); px(b, cx - 1, y + 9, lamp[0]); px(b, cx + 1, y + 9, lamp[0]); }
    y -= 5; roof(b, cx, y, (tw >> 1) + 6, c);
  }
  return y;
}

/**
 * One realm's band, 640x230, transparent outside its glow.
 * @param {'preta'|'naraka'|'deva'} realm @param {number} [seed]
 */
export function paintDiveBand(realm, seed = 49) {
  const b = new PixelBuf(BAND_W, BAND_H, U), base = BAND_H - 14;
  if (realm === 'preta') {
    // the hungry-ghost market: shelf towers, strings of paper lanterns
    glow(b, FIRE[0], 0, BAND_W, seed + 1);
    for (let i = 0; i < 7; i++) tower(b, 40 + i * 92 + Math.floor(rand01(seed + 2, i, 0) * 30), base + 10, 3 + (i % 3), 44 - (i % 2) * 8, INK[i % 2 ? 1 : 0], FIRE);
    for (let s = 0; s < 3; s++) {
      const y0 = 30 + s * 36, sag = 22 + s * 5;
      for (let x = 0; x < BAND_W; x++) {
        const t = ((x + s * 70) % 210) / 210, y = Math.round(y0 + Math.sin(t * Math.PI) * sag);
        px(b, x, y, INK[0]);
        if ((x + s * 70) % 42 === 21) { for (let yy = 1; yy < 8; yy++) for (let xx = -2; xx <= 2; xx++) if (Math.abs(xx) + Math.abs(yy - 4) < 5) px(b, x + xx, y + yy, yy < 3 ? FIRE[2] : FIRE[1]); px(b, x, y + 8, INK[0]); }
      }
    }
  } else if (realm === 'naraka') {
    // the burning half (stacks and chains over a red glow) and the freezing half (ice teeth over a blue one)
    // R4-fix (fresh-observer): the two glows met on a hard vertical line at x = 310-330, which read as a screen wipe
    // caught halfway. Each now thins out over 70 px toward a dark gulf between them (x 290-350), where a chain hangs.
    glow(b, FIRE[0], 0, 296, seed + 3, 0, 70);
    glow(b, SKYB[0], 344, BAND_W, seed + 4, 70, 0);
    for (let y = 0; y < 150; y++) if (y % 4 < 3) px(b, 320 + ((y >> 2) & 1), y, INK[2]);
    for (let i = 0; i < 5; i++) {
      const cx = 30 + i * 64, w = 14 + (i % 2) * 8, top = 40 + Math.floor(rand01(seed + 5, i, 0) * 60);
      for (let y = top; y < BAND_H; y++) for (let x = -(w >> 1) - (y > base - 30 ? 6 : 0); x <= (w >> 1) + (y > base - 30 ? 6 : 0); x++) px(b, cx + x, y, INK[i % 2]);
      for (let x = -(w >> 1); x <= w >> 1; x++) { px(b, cx + x, top, FIRE[2]); px(b, cx + x, top + 1, FIRE[1]); }
    }
    for (let i = 0; i < 6; i++) { const x = 12 + i * 55 + Math.floor(rand01(seed + 6, i, 0) * 20), len = 70 + Math.floor(rand01(seed + 7, i, 0) * 100); for (let y = 0; y < len; y++) if (y % 4 < 3) px(b, x + ((y >> 2) & 1), y, INK[0]); }
    for (let i = 0; i < 16; i++) {
      const cx = 336 + i * 20 + Math.floor(rand01(seed + 8, i, 0) * 10), len = 40 + Math.floor(rand01(seed + 9, i, 0) * 120), up = i % 3 === 0;
      for (let y = 0; y < len; y++) { const half = Math.round((1 - y / len) * (5 + (i % 2) * 3)); for (let x = -half; x <= half; x++) px(b, cx + x, up ? BAND_H - 1 - y : y, x === -half && half > 1 ? SKYB[1] : INK[i % 2]); }
    }
  } else {
    // the gilded heaven: pavilion roofs, parasols, garlands letting go of their petals
    glow(b, GOLD[0], 0, BAND_W, seed + 10);
    for (let i = 0; i < 5; i++) {
      const cx = 70 + i * 130 + Math.floor(rand01(seed + 11, i, 0) * 30), top = tower(b, cx, base + 10, 2, 78 - (i % 2) * 20, INK[i % 2 ? 0 : 1], GOLD);
      for (let y = 1; y < 14; y++) px(b, cx, top - y, INK[0]);
      for (let x = -9; x <= 9; x++) for (let y = 0; y < 4; y++) if (Math.abs(x) <= 9 - (3 - y) * 2) px(b, cx + x, top - 18 + y, INK[0]);   // a parasol
    }
    for (let x = 0; x < BAND_W; x++) {
      const t = (x % 160) / 160, y = Math.round(16 + Math.sin(t * Math.PI) * 30);
      px(b, x, y, INK[0]);
      if (x % 9 === 4) { px(b, x, y + 1, GOLD[1]); px(b, x, y + 2, GOLD[2]); }
      if (x % 37 === 11) px(b, x + 2, y + 9 + Math.floor(rand01(seed + 12, x, 0) * 40), PEARL[0]);
    }
  }
  return b;
}

/** A 64x64 Bayer veil tile of one colour at a level 1..15 (the clear light's dawn). */
export function paintVeilTile(color, level) {
  const b = new PixelBuf(64, 64, U);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (BAYER[(y & 3) * 4 + (x & 3)] < level) px(b, x, y, color);
  return b;
}
