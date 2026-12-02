// The Throne of Sweet Sleep: Moha's locked 40 x 23 arena (day 48). Room format v1 + R4 room hooks.
// Owner: DEVA enemy + boss builder (R5). DOM-free (the runtime only calls the renderer it is handed).
//
// Composed on refs/locked/S1-throne_game.png (640 x 360, the mood shot), with the INDEX / D10 fixes:
//   - the throne is a deva-palace seat (a pavilion crest with upswept eaves, cloud-curl finials, a lotus-
//     petal plinth), never the sheet's gothic chair; the wilting garlands on it are rose and lilac, not
//     the sheet's dark green;
//   - the throne casts its long shadow across the dais and the floor (LOCK 4.4); the sheet's stray dark
//     stepped block left of the dais is not copied;
//   - the floor is edge-on (LOCK 5.1): a 2 px lit lip, a double gold inlay, the marble front face, then the
//     sky-pool mirror strip with reflections directly below their sources (4.8);
//   - the sky and the sun's halo are flat ordered-dither bands on palette steps (no dot grain, 1.5);
//   - the violet sky-pool uplight is a real light (it was faint on the sheet).
// Value design (deva kit rule): the brightest plane is the sky toward the low sun; the far pavilions sit one
// step darker; the play band is lit marble (ivory 2-3 under the lilac ambient); near-black only in the
// foreground drapery (8-15 % of the frame) and the throne's shadow. The hero's ink is the darkest thing in
// the play band.
//
// Planes: FAR0 sky (+ the sun disc, a RUNTIME sprite so it can set in phase 2) · FAR1 far pagodas and mist
// · FAR2 the two gold-roofed pavilions, halo lamps far back · BACK the throne, the sheer dais block, the
// lamp stands, garland swags · PLAY the floor, the dais steps, the ledges · FRONT a fallen urn and its
// garland, drifted gold leaf · FG the drapery frame with tasselled cords.
//
// Runtime (hooks.runtime): gold leaf falling like snow, the lamp flames, the sun setting (phase 2), the
// darkness of the Hunt (phase 3: every lamp out, the sky covered, the ambient dropped). It reads the boss
// from `room.boss` (the fight sets it when created with { room }); without a boss it shows phase 1.

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { RAMPS, rampAt } from '../../../engine/art/palette.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { chunkDescriptors } from '../../../engine/world/bake.js';
import { fbm, rand01, createRng, hash2, hashString } from '../../../engine/core/rng.js';
import { ARENA, MOHA_TUNING } from './data.js';

const R = Object.freeze({
  ivory: RAMPS['deva.marble_ivory'], gold: RAMPS['deva.antique_gold'], rose: RAMPS['deva.dusk_rose'], lilac: RAMPS['deva.wilt_lilac'],
  umber: RAMPS['deva.decay_umber'], slil: RAMPS['deva.shade_lilac'], haze: RAMPS['deva.dusk_haze'],
});
const UNLIT = MAT.FG_SILHOUETTE;
/** the sky ladder, top -> horizon (warm toward the sun) */
const SKY = [R.lilac[3], R.slil[3], R.lilac[4], R.haze[0], R.haze[1], R.haze[2]];
/** marble on a lilac shade path, dark -> light */
const MARBLE = [R.lilac[1], R.slil[0], R.slil[1], R.slil[2], R.ivory[2], R.ivory[3], R.ivory[4]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
const PARALLAX = Object.freeze([[0.1, 0.1], [0.25, 0.25], [0.5, 0.5], [1, 1], [1, 1], [1, 1], [1, 1], [1.3, 1.3]]);
const clampi = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const at = (ramp, i) => ramp[clampi(i | 0, 0, ramp.length - 1)];

// ---- tiles ----------------------------------------------------------------------------------------------
const W = 40, H = 23;
function tiles() {
  const g = Array.from({ length: H }, () => new Array(W).fill('.'));
  const set = (ch, c0, r0, c1 = c0, r1 = r0) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r][c] = ch; };
  set('#', 0, 18, W - 1, H - 1);
  for (const [x0, x1, top] of ARENA.LEDGES) set('=', x0 >> 4, top >> 4, (x1 >> 4) - 1, top >> 4);
  for (const [x0, x1, top] of ARENA.DAIS) set('=', x0 >> 4, top >> 4, (x1 >> 4) - 1, top >> 4);
  return g.map((r) => r.join(''));
}

// ---- painters (bake time) ---------------------------------------------------------------------------------
/** sky: flat bands of the ladder joined by 4 px ordered-dither seams; a soft cloud bank low in the haze */
function paintSky(b, seed) {
  const top = 0, bot = 250;
  for (let y = 0; y < b.h; y++) {
    const t = clampi((y - top) / (bot - top), 0, 0.999) * (SKY.length - 1), i = Math.floor(t), f = t - i;
    for (let x = 0; x < b.w; x++) {
      // warmer toward the sun's column: the ladder shifts one step lighter within 150 px of it
      const ds = Math.abs(x - ARENA.SUN[0]) / 150, warm = ds < 1 ? (1 - ds) * 1.1 : 0;
      const tt = Math.min(SKY.length - 1, t + warm), ii = Math.floor(tt), ff = tt - ii;
      const k = ff > 0.8 && bay(x, y) < (ff - 0.8) * 5 ? ii + 1 : ii;
      b.set(x, y, SKY[clampi(k, 0, SKY.length - 1)], UNLIT, 0, 0, 0, 0);
    }
    void i; void f;
  }
  // haze bank: a calm band of the horizon tone with a soft scalloped top
  for (let x = 0; x < b.w; x++) {
    const h = 26 + Math.round(fbm(seed, x, 0, 40, 2) * 22);
    for (let y = 262 - h; y < b.h; y++) b.set(x, y, y > 262 - h + 3 ? R.haze[2] : R.haze[1], UNLIT, 0, 0, 0, 0);
  }
}

/** a pagoda / pavilion silhouette: stacked bodies with upswept eaves. T = { d, b, l } tones */
function pagoda(b, cx, baseY, w, tiers, tierH, T, o = {}) {
  let y = baseY, ww = w;
  for (let k = 0; k < tiers; k++) {
    const bodyH = Math.round(tierH * (k === 0 ? 1.3 : 0.8));
    for (let yy = y - bodyH; yy < y; yy++) for (let x = Math.round(cx - ww * 0.32); x <= Math.round(cx + ww * 0.32); x++) b.set(x, yy, T.b, o.mat ?? UNLIT, o.h ?? 0, 0, 0, 0);
    y -= bodyH;
    const roofH = Math.round(tierH * 0.55);
    for (let yy = 0; yy < roofH; yy++) {
      const t = yy / roofH, half = ww * (0.62 - t * 0.38) + (yy === roofH - 1 ? 2 : 0);
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) b.set(x, y - yy, yy < 2 ? T.d : T.l, o.mat ?? UNLIT, o.h ?? 0, 0, 0, 0);
    }
    // the upswept eave tips
    for (const sd of [-1, 1]) for (let s = 0; s < 4; s++) b.set(Math.round(cx + sd * (ww * 0.62 + s)), y - s - 1, T.l, o.mat ?? UNLIT, o.h ?? 0, 0, 0, 0);
    y -= roofH; ww *= 0.72;
  }
  // finial
  for (let s = 0; s < 5; s++) b.set(Math.round(cx), y - s, T.d, o.mat ?? UNLIT, o.h ?? 0, 0, 0, 0);
}

/** the near pavilion of the mood shot: a gold tiled roof with upswept corners over latticed screens */
function pavilion(b, x0, x1, eaveY, floorY, seed, flipCurl) {
  const T = { roof: [R.gold[1], R.gold[2], R.gold[3]], post: R.slil[0], screen: [R.slil[1], R.slil[2]], under: R.lilac[1] };
  const w = x1 - x0;
  // the roof: a sloped tile mass, eaves sweeping up at both ends
  for (let y = eaveY - 34; y <= eaveY; y++) {
    const t = (y - (eaveY - 34)) / 34, half = w * (0.36 + t * 0.2);
    const cx = (x0 + x1) / 2;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const rows = ((y - eaveY) % 4 + 4) % 4 === 0;
      const lit = x < cx - half * 0.2;
      const c = y > eaveY - 3 ? T.roof[0] : rows ? T.roof[0] : lit ? T.roof[2] : T.roof[1];
      b.set(x, y, c, UNLIT, 0, 0, 0, 0);
    }
  }
  const cx = (x0 + x1) / 2, half = w * 0.56;
  for (const sd of [-1, 1]) for (let s = 0; s < 9; s++) { const x = Math.round(cx + sd * (half + s * 0.8)), y = eaveY - Math.round((s * s) / 7); b.set(x, y, T.roof[1], UNLIT, 0, 0, 0, 0); b.set(x, y - 1, T.roof[2], UNLIT, 0, 0, 0, 0); }
  // the ridge and its curled ends
  for (let x = Math.round(cx - w * 0.36); x <= Math.round(cx + w * 0.36); x++) b.set(x, eaveY - 35, T.roof[0], UNLIT, 0, 0, 0, 0);
  for (const sd of [-1, 1]) for (let s = 0; s < 5; s++) b.set(Math.round(cx + sd * (w * 0.36 + s)), eaveY - 36 - (s > 2 ? s - 2 : 0), T.roof[0], UNLIT, 0, 0, 0, 0);
  // under the eave: a dark band, then posts and latticed screens fading into the floor mist
  for (let y = eaveY + 1; y < eaveY + 5; y++) for (let x = Math.round(cx - half + 4); x <= Math.round(cx + half - 4); x++) b.set(x, y, T.under, UNLIT, 0, 0, 0, 0);
  const n = Math.max(3, Math.round(w / 34));
  for (let k = 0; k <= n; k++) {
    const px = Math.round(x0 + 6 + (k * (w - 12)) / n);
    for (let y = eaveY + 5; y < floorY; y++) { b.set(px, y, T.post, UNLIT, 0, 0, 0, 0); b.set(px + 1, y, T.post, UNLIT, 0, 0, 0, 0); }
    if (k < n) {
      const sx0 = px + 3, sx1 = Math.round(x0 + 6 + ((k + 1) * (w - 12)) / n) - 2;
      for (let y = eaveY + 8; y < floorY - 6; y++) for (let x = sx0; x <= sx1; x++) {
        const frame = x === sx0 || x === sx1 || y === eaveY + 8 || ((y - eaveY) % 14 === 0);
        const mist = (y - eaveY) / (floorY - eaveY);
        b.set(x, y, frame ? (mist > 0.7 ? T.screen[1] : T.screen[0]) : (mist > 0.6 && bay(x, y) < (mist - 0.6) * 2.5 ? R.slil[3] : T.screen[1]), UNLIT, 0, 0, 0, 0);
      }
    }
  }
  void seed; void flipCurl;
}

/** marble mass (lit planes): a calm field of one tone, joints one step darker, a few long veins */
function marble(b, x0, y0, x1, y1, tone, seed, o = {}) {
  const m = o.mat ?? MAT.MARBLE, h = o.h ?? 4, bw = o.bw ?? 48, bh = o.bh ?? 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    let t = tone;
    const jx = ((x - (o.jx0 ?? 0)) % bw + bw) % bw === 0, jy = bh > 0 && ((y - y0) % bh) === 0 && y > y0;
    if (jx || jy) t = tone - 1;
    else {
      const v = fbm(seed, x * 0.6 + y * 1.4, y * 0.3, 18, 2);
      if (v > 0.66 && v < 0.69) t = tone - 1;                       // a long thin vein
    }
    b.set(x, y, at(MARBLE, t), m, h, 0);
  }
}

/** a gold band (inlay / trim) */
function goldBand(b, x0, x1, y, hgt, o = {}) {
  for (let yy = 0; yy < hgt; yy++) for (let x = x0; x < x1; x++) b.set(x, y + yy, yy === 0 ? R.gold[3] : yy === hgt - 1 ? R.gold[1] : R.gold[2], o.mat ?? MAT.GOLD, (o.h ?? 5) + (yy === 0 ? 1 : 0), 0);
}

/** a wilting garland swag (1 px cord + small rose / lilac blooms, some browned) */
function swag(b, x0, y0, x1, y1, sag, seed, o = {}) {
  const n = Math.max(8, Math.round(Math.abs(x1 - x0)));
  let prevx = -1, prevy = -1;
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
    if (prevx >= 0 && y !== prevy && x !== prevx) b.set(x, prevy, R.umber[2], o.mat ?? MAT.FOLIAGE, 3, 0);
    b.set(x, y, R.umber[2], o.mat ?? MAT.FOLIAGE, 3, 0);
    prevx = x; prevy = y;
    if (o.blooms !== false && k % 4 === 2) {
      const r = rand01(seed, k, 1), ramp = r < 0.45 ? R.rose : r < 0.75 ? R.lilac : R.umber, base = ramp === R.umber ? 3 : 3;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dy) < 2 || rand01(seed, k + dx, dy) < 0.4) b.set(x + dx, y + 1 + dy, at(ramp, base - (dy > 0 ? 1 : 0)), o.mat ?? MAT.FOLIAGE, 4, 0);
      if (rand01(seed, k, 7) < 0.4) for (let s = 1; s < 3 + Math.floor(rand01(seed, k, 9) * 4); s++) b.set(x + (s & 1), y + 2 + s, R.umber[2], o.mat ?? MAT.FOLIAGE, 3, 0);   // a drooping strand
    }
  }
}

/** the deva-palace throne (front view, centred at cx, seat on the dais top y) */
function throne(b, cx, baseY, seed) {
  const G = MAT.GOLD, g = R.gold;
  const put = (x, y, c, h = 6) => b.set(x, y, c, G, h, 0);
  const x0 = cx - 48, x1 = cx + 48;
  // lotus-petal plinth (baseY-14 .. baseY)
  for (let y = baseY - 14; y < baseY; y++) for (let x = x0 + 2; x < x1 - 2; x++) {
    const px = ((x - x0) % 12 + 12) % 12, petal = Math.abs(px - 6) < 5 - (baseY - y) * 0.25;
    put(x, y, y === baseY - 14 ? g[3] : petal ? (px < 4 ? g[3] : g[2]) : g[1], 5);
  }
  // seat box
  for (let y = baseY - 40; y < baseY - 14; y++) for (let x = x0 + 6; x < x1 - 6; x++) {
    const edge = x === x0 + 6 || x === x1 - 7 || y === baseY - 40;
    put(x, y, edge && y === baseY - 40 ? g[3] : (x - x0) < 40 ? g[2] : g[1], 6);
  }
  // rose cushion on the seat
  for (let y = baseY - 46; y < baseY - 38; y++) for (let x = x0 + 14; x < x1 - 14; x++) { const t = (y - (baseY - 46)) / 8; b.set(x, y, t < 0.35 ? R.rose[3] : R.rose[2], MAT.CLOTH, 7, 0); }
  // the back panel: a tall rectangle with an inner recessed field
  const backTop = baseY - 150;
  for (let y = backTop + 14; y < baseY - 40; y++) for (let x = x0 + 10; x < x1 - 10; x++) {
    const frame = x < x0 + 15 || x >= x1 - 15 || y < backTop + 19;
    const inner = !frame && (x === x0 + 15 || y === backTop + 19);
    put(x, y, frame ? ((x - x0) < 20 || y < backTop + 16 ? g[3] : g[2]) : inner ? g[0] : ((x - x0) < 30 ? g[2] : g[1]), frame ? 7 : 4);
  }
  // cloud-curl motif in the recessed field
  for (let k = 0; k < 3; k++) { const ccx = cx - 18 + k * 18, ccy = backTop + 50 + (k & 1) * 10; for (let a = 0; a < 6.28 * 1.4; a += 0.18) { const r = 2 + a * 0.9; put(Math.round(ccx + Math.cos(a) * r), Math.round(ccy + Math.sin(a) * r * 0.8), g[3], 5); } }
  // the crest: a little pavilion roof with upswept eaves over the back
  for (let yy = 0; yy < 14; yy++) {
    const half = 30 - yy * 1.7;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) put(x, backTop + 14 - yy, yy < 2 ? g[1] : (x < cx ? g[3] : g[2]), 8);
  }
  for (const sd of [-1, 1]) for (let s = 0; s < 8; s++) { put(Math.round(cx + sd * (30 + s)), backTop + 13 - Math.round(s * s / 6), g[3], 8); put(Math.round(cx + sd * (30 + s)), backTop + 14 - Math.round(s * s / 6), g[2], 8); }
  for (let s = 0; s < 6; s++) put(cx, backTop - s, s === 5 ? g[3] : g[2], 9);     // finial
  // side posts with cloud-curl finials, armrests with scroll ends
  for (const sd of [-1, 1]) {
    const px = sd < 0 ? x0 + 2 : x1 - 9;
    for (let y = baseY - 104; y < baseY - 14; y++) for (let x = px; x < px + 7; x++) put(x, y, x === px ? (sd < 0 ? g[3] : g[2]) : x >= px + 5 ? g[1] : g[2], 8);
    for (let a = 0; a < 6.28; a += 0.25) put(Math.round(px + 3 + Math.cos(a) * 4), Math.round(baseY - 108 + Math.sin(a) * 4), a < 3.4 ? g[3] : g[2], 9);
    // armrest
    const ax0 = sd < 0 ? x0 - 2 : x1 - 18, ax1 = ax0 + 20;
    for (let y = baseY - 54; y < baseY - 46; y++) for (let x = ax0; x < ax1; x++) put(x, y, y === baseY - 54 ? g[3] : g[2], 9);
    for (let a = 0; a < 6.28; a += 0.3) put(Math.round((sd < 0 ? ax0 : ax1) + Math.cos(a) * 4), Math.round(baseY - 50 + Math.sin(a) * 4), g[3], 10);
  }
  // wilting garlands draped over the back and down one side
  swag(b, x0 + 12, backTop + 22, x1 - 12, backTop + 28, 18, seed + 5, { mat: MAT.FOLIAGE });
  swag(b, x0 + 14, baseY - 42, x1 - 14, baseY - 40, 10, seed + 9, { mat: MAT.FOLIAGE });
  swag(b, x1 - 8, baseY - 60, x1 + 6, baseY - 2, 4, seed + 13, { mat: MAT.FOLIAGE });
}

/** a halo lamp on a stand: a gold pole, a ring at the top round a candle cup (the flame is runtime) */
function haloLamp(b, x, baseY, h, ringR, mat) {
  const g = R.gold;
  for (let y = baseY - h; y < baseY; y++) { b.set(x, y, g[2], mat, 4, 0); b.set(x + 1, y, g[1], mat, 3, 0); }
  for (let x2 = x - 4; x2 <= x + 5; x2++) { b.set(x2, baseY - 1, g[2], mat, 4, 0); b.set(x2, baseY - 2, g[3], mat, 4, 0); }
  for (const yy of [baseY - Math.round(h * 0.45), baseY - Math.round(h * 0.8)]) for (let x2 = x - 1; x2 <= x + 2; x2++) b.set(x2, yy, g[3], mat, 5, 0);
  const cy = baseY - h - ringR;
  for (let a = 0; a < 6.283; a += 0.5 / ringR) b.set(Math.round(x + 0.5 + Math.cos(a) * ringR), Math.round(cy + Math.sin(a) * ringR), a > 3.4 && a < 6 ? g[3] : g[2], mat, 6, 0);
  for (let x2 = x - 1; x2 <= x + 2; x2++) b.set(x2, cy + 3, g[3], mat, 5, 0);   // the candle cup
  for (let y = cy - 1; y <= cy + 2; y++) b.set(x, y, R.ivory[2], mat, 5, 0);
  return [x + 0.5, cy - 3];
}

/** the drapery frame: heavy dark curtains in the top corners, a sagging swag, tasselled cords */
function drapery(b, seed) {
  const c0 = R.lilac[0], c1 = R.umber[0];
  // the curtains: tall folds whose inner edge curves away
  for (const sd of [-1, 1]) {
    for (let y = 0; y < 200; y++) {
      const t = y / 200, edge = Math.round(100 - Math.sin(t * Math.PI * 0.9) * 40 - t * 70 + Math.sin(y * 0.15) * 3);
      for (let x = 0; x < edge; x++) {
        const fold = ((x + Math.round(y * 0.1)) % 22) < 3;
        const bx = sd < 0 ? x : b.w - 1 - x;
        b.set(bx, y, fold ? c1 : c0, UNLIT, 0, 0, 0, 0);
      }
    }
  }
  // the top swag across the frame: a heavy sag of cloth
  for (let x = 0; x < b.w; x++) {
    const sagL = Math.round(28 + Math.sin(((x % 330) / 330) * Math.PI) * 16);
    for (let y = 0; y < sagL; y++) b.set(x, y, (y > sagL - 3) ? c1 : c0, UNLIT, 0, 0, 0, 0);
  }
  // cords with tassels hanging into the sky (1 px catenaries, LOCK 1.3)
  const cord = (x, y0, y1) => { for (let y = y0; y < y1; y++) b.set(x, y, c1, UNLIT, 0, 0, 0, 0); for (let y = y1; y < y1 + 7; y++) for (let dx = -1; dx <= 1; dx++) if (y < y1 + 2 ? dx === 0 : true) b.set(x + dx, y, y === y1 + 6 ? c0 : c1, UNLIT, 0, 0, 0, 0); };
  cord(168, 30, 86); cord(218, 36, 58); cord(225, 38, 66); cord(428, 32, 44); cord(540, 34, 86);
  const swing = (x0, y0, x1, y1, sag) => { for (let k = 0; k <= Math.abs(x1 - x0); k++) { const t = k / Math.abs(x1 - x0); b.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag), c1, UNLIT, 0, 0, 0, 0); } };
  swing(90, 26, 222, 30, 18); swing(424, 28, 556, 30, 16);
  void seed;
}

// ---- bake hook ----------------------------------------------------------------------------------------------
export function bakeArena(room, baked, seed) {
  seed >>>= 0;
  const P = room.env.parallax, { pxW, pxH } = room;
  const mk = (layer, mat) => new PixelBuf(layerExtent(pxW, VIEW_W, P[layer][0]), layerExtent(pxH, VIEW_H, P[layer][1]), mat);
  const far0 = mk(LAYER.FAR0, UNLIT), far1 = mk(LAYER.FAR1, UNLIT), far2 = mk(LAYER.FAR2, UNLIT);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL), play = new PixelBuf(pxW, pxH, MAT.MARBLE), front = new PixelBuf(pxW, pxH, MAT.FOLIAGE);
  const fg = mk(LAYER.FG, UNLIT);
  const FL = ARENA.FLOOR;

  // FAR0: the sky
  paintSky(far0, seed + 11);
  // FAR1: far pagodas in the haze, one step darker than the sky around them
  const T1 = { d: R.slil[2], b: R.slil[3], l: R.lilac[4] };
  pagoda(far1, 150, 250, 120, 3, 26, T1); pagoda(far1, 262, 262, 86, 2, 24, T1); pagoda(far1, 600, 250, 90, 2, 24, T1);
  for (let x = 0; x < far1.w; x++) { const h = 18 + Math.round(fbm(seed + 3, x, 0, 30, 2) * 16); for (let y = 268 - h; y < 280; y++) far1.set(x, y, y < 270 - h + 2 ? R.haze[0] : R.haze[1], UNLIT, 0, 0, 0, 0); }
  // FAR2: the two near pavilions with gold roofs; far halo lamps
  pavilion(far2, 24, 172, 140, 282, seed + 21, false);
  pavilion(far2, 494, 640, 140, 282, seed + 23, true);
  for (let x = 0; x < far2.w; x++) for (let y = 262 + Math.round(fbm(seed + 5, x, 0, 24, 2) * 10); y < 290; y++) far2.set(x, y, R.haze[1], UNLIT, 0, 0, 0, 0);

  // BACK: side wall pillars under the ledges, the sheer dais block, the throne, the lamp stands, garland swags
  for (const [x0, x1, top] of ARENA.LEDGES) marble(back, x0 === 0 ? 0 : x0 + 8, top, x0 === 0 ? x1 - 8 : x1, FL, 2, seed + 31, { mat: MAT.BACKWALL, bw: 24, bh: 20, h: 2 });
  marble(back, 480, ARENA.SEAT_Y, 544, FL, 3, seed + 33, { mat: MAT.BACKWALL, bw: 32, bh: 16, h: 3 });
  throne(back, ARENA.THRONE_X, ARENA.SEAT_Y, seed + 41);
  const flames = [];
  ARENA.LAMPS.forEach((x, i) => { const near = i === 0 || i === 3; flames.push(haloLamp(back, x, FL, near ? 104 : 70, near ? 11 : 7, MAT.GOLD)); });
  swag(back, 120, 166, ARENA.THRONE_X - 44, 150, 22, seed + 51);
  swag(back, ARENA.THRONE_X + 44, 150, 548, 168, 20, seed + 53);
  back.deriveNormals({ strength: 0.4 });

  // PLAY: the floor (edge-on), the dais steps, the ledges, the sky-pool strip
  for (let x = 0; x < pxW; x++) {
    play.set(x, FL, MARBLE[5], MAT.MARBLE, 6, 0); play.set(x, FL + 1, MARBLE[4], MAT.MARBLE, 6, 0);
  }
  goldBand(play, 0, pxW, FL + 4, 2); goldBand(play, 0, pxW, FL + 8, 1);
  for (let x = 0; x < pxW; x++) { play.set(x, FL + 2, MARBLE[5], MAT.MARBLE, 5, 0); play.set(x, FL + 3, MARBLE[4], MAT.MARBLE, 5, 0); for (const y of [FL + 6, FL + 7]) play.set(x, y, MARBLE[4], MAT.MARBLE, 5, 0); }
  marble(play, 0, FL + 9, pxW, ARENA.WATER_Y - 6, 5, seed + 61, { bw: 64, jx0: 20 });
  goldBand(play, 0, pxW, ARENA.WATER_Y - 6, 2);
  for (let x = 0; x < pxW; x++) for (let y = ARENA.WATER_Y - 4; y < ARENA.WATER_Y; y++) play.set(x, y, MARBLE[y < ARENA.WATER_Y - 2 ? 2 : 1], MAT.MARBLE, 3, 0);
  // the sky-pool: a dark mirror strip (WATER), its surface line one step lighter
  for (let x = 0; x < pxW; x++) for (let y = ARENA.WATER_Y; y < pxH; y++) play.set(x, y, y === ARENA.WATER_Y ? R.lilac[1] : y < ARENA.WATER_Y + 6 ? R.lilac[0] : R.umber[0], MAT.WATER, 1, 0);
  // dais steps: marble treads with a lit lip and gold risers at the joints
  ARENA.DAIS.forEach(([x0, x1, top], i) => {
    marble(play, x0, top, x1, top + 16, 5 - (i === 2 ? 0 : 1) + (i === 0 ? 0 : 0), seed + 71 + i, { bw: 40, jx0: x0, h: 6 });
    for (let x = x0; x < x1; x++) { play.set(x, top, MARBLE[5], MAT.MARBLE, 7, 0); play.set(x, top + 15, MARBLE[3], MAT.MARBLE, 5, 0); }
    for (let k = x0 + 24; k < x1 - 8; k += 56) for (let y = top + 2; y < top + 15; y++) play.set(k, y, y === top + 2 ? R.gold[3] : R.gold[2], MAT.GOLD, 7, 0);
  });
  // the ledges: thin marble slabs, lit top, gold edge
  for (const [x0, x1, top] of ARENA.LEDGES) {
    for (let x = x0; x < x1; x++) { play.set(x, top, MARBLE[5], MAT.MARBLE, 7, 0); for (let y = top + 1; y < top + 7; y++) play.set(x, y, MARBLE[y < top + 3 ? 5 : y < top + 6 ? 4 : 2], MAT.MARBLE, 6, 0); }
    const ex = x0 === 0 ? x1 - 1 : x0;
    for (let y = top; y < top + 7; y++) play.set(ex, y, R.gold[2], MAT.GOLD, 7, 0);
  }
  // the throne's long cast shadow across the dais and the floor (the sun is behind it): one darker step
  const shadow = (x, y) => { const i = (y * pxW + x) * 4; if (!play.color[i + 3]) return; const c = (play.color[i] << 16) | (play.color[i + 1] << 8) | play.color[i + 2]; const k = MARBLE.indexOf(c); if (k > 0) { const o = MARBLE[k - 2 >= 0 ? k - 2 : 0]; play.color[i] = (o >> 16) & 255; play.color[i + 1] = (o >> 8) & 255; play.color[i + 2] = o & 255; } };
  for (let y = ARENA.SEAT_Y; y < FL + 8; y++) { const reach = Math.round((y - ARENA.SEAT_Y) * 2.6); for (let x = ARENA.THRONE_X - 46 - reach; x < ARENA.THRONE_X + 10 - reach * 0.4; x++) if (x >= 0) shadow(x, y); }
  play.deriveNormals({ strength: 0.4 });

  // FRONT: the fallen urn and its spilled garland (lower left), drifted gold leaf on the floor
  {
    const ux = 30, uy = FL - 2;
    for (let y = -10; y <= 0; y++) for (let x = -12; x <= 12; x++) { const e = (x / 12) ** 2 + ((y + 5) / 6) ** 2; if (e > 1) continue; front.set(ux + x, uy + y, x < -3 ? R.gold[3] : x > 6 ? R.gold[1] : R.gold[2], MAT.GOLD, 6, 0); }
    for (let y = -11; y <= 1; y++) for (let x = 10; x <= 12; x++) front.set(ux + x, uy + y, R.gold[1], MAT.GOLD, 6, 0);   // the open mouth
    swag(front, 42, FL - 4, 150, FL - 2, -3, seed + 81);
    swag(front, 20, FL + 1, 60, FL + 24, 6, seed + 83);
  }
  for (let k = 0; k < 26; k++) { const x = Math.floor(rand01(seed + 91, k, 0) * pxW), y = FL - 1; front.set(x, y, R.gold[3], MAT.GOLD, 4, 0); if (k & 1) front.set(x + 1, y, R.gold[2], MAT.GOLD, 4, 0); }
  front.deriveNormals({ strength: 0.5 });

  // FG: the drapery frame
  drapery(fg, seed + 101);

  baked.layers = [
    { layer: LAYER.FAR0, buf: far0, x: 0, y: 0 }, { layer: LAYER.FAR1, buf: far1, x: 0, y: 0 }, { layer: LAYER.FAR2, buf: far2, x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 },
    { layer: LAYER.FRONT, buf: front, x: 0, y: 0 }, { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  ];
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'fogColors', 'grade', 'shaft', 'water', 'shimmer']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];
  // lights: the four halo lamps (warm), the sky-pool uplight (cool); every one has its painted emitter
  let id = baked.lights.length;
  for (const [fx, fy] of flames) baked.lights.push({ id: id++, x: fx, y: fy, z: 26, radius: 86, color: 0xffe27a, intensity: 0.75, flicker: 0.08, castsShadow: false, kind: 'halo_lamp' });
  for (const x of [150, 470]) baked.lights.push({ id: id++, x, y: ARENA.WATER_Y + 6, z: 20, radius: 170, color: 0x8468ac, intensity: 0.42, flicker: 0, castsShadow: false, kind: 'pool' });
  baked.arena = { flames };
  baked.chunks = chunkDescriptors(baked.layers);
  if (baked.stats) { baked.stats.lights = baked.lights.length; baked.stats.chunks = baked.chunks.length; }
  return baked;
}

// ---- runtime hook ---------------------------------------------------------------------------------------------
const LEAF_N = 40;
const SUN_BUF = (() => {
  const [, , r] = ARENA.SUN, s = r * 2 + 2, b = new PixelBuf(s, s, UNLIT);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2);
    if (d > r) continue;
    const c = d > r - 6 && bay(x, y) < (d - (r - 6)) / 6 ? R.haze[2] : R.haze[3];
    b.set(x, y, c, UNLIT, 0, 0, 0, 0);
  }
  return b;
})();
const FLAME = [R.gold[3], R.haze[2], R.gold[2]];

export function createArenaRuntime({ renderer, events, room, baked, seed }) {
  const rng = createRng(hash2(seed >>> 0, hashString('throne-leaf')));
  const lx = new Float32Array(LEAF_N), ly = new Float32Array(LEAF_N), lv = new Float32Array(LEAF_N), lp = new Uint16Array(LEAF_N);
  for (let i = 0; i < LEAF_N; i++) { lx[i] = rng.range(0, ARENA.W); ly[i] = rng.range(-40, ARENA.FLOOR); lv[i] = rng.range(8, 18); lp[i] = rng.int(0, 999); }
  const lamps = baked.lights.filter((l) => l.kind === 'halo_lamp');
  const lampI = lamps.map((l) => l.intensity), pools = baked.lights.filter((l) => l.kind === 'pool'), poolI = pools.map((l) => l.intensity);
  const flames = baked.arena?.flames ?? [];
  const baseEnv = room.env;
  let sunRegion = null, lastDark = -1, tick = 0, sunY = ARENA.SUN[1];
  const darkEnv = { ...baseEnv, ambient: [...MOHA_TUNING.dark.ambient] };
  const boss = () => room.boss ?? null;

  return {
    update(dt, t) {
      tick = t;
      for (let i = 0; i < LEAF_N; i++) {
        ly[i] += lv[i] * dt; lx[i] += Math.sin((t + lp[i]) / 23) * 0.25;
        if (ly[i] > ARENA.FLOOR) { ly[i] = -6; lx[i] = rng.range(0, ARENA.W); }
      }
      const B = boss(), dark = B ? B.darkness() : 0;
      // the Hunt: every lamp goes out and the pool dims; the boss's halo is the only light
      for (let i = 0; i < lamps.length; i++) lamps[i].intensity = lampI[i] * (1 - dark);
      for (let i = 0; i < pools.length; i++) pools[i].intensity = poolI[i] * (1 - dark * 0.85);
      // the sun sets in phase 2 (the disc sinks behind the far planes as the key light turns lilac)
      sunY = ARENA.SUN[1];
      if (B && B.phase >= 2) { const s = B.sun(); const k = s ? (0.9 - s.intensity) / 0.4 : 1; sunY = ARENA.SUN[1] + Math.round(Math.max(0, Math.min(1, k)) * 120); }
    },
    draw(r, t, cam) {
      const B = boss(), dark = B ? B.darkness() : 0;
      // key light and ambient follow the fight (cheap: setSun every frame; setEnv only when the darkness changes)
      if (B) r.setSun(B.sun() ?? null);
      const dq = Math.round(dark * 8) / 8;
      if (dq !== lastDark) {
        lastDark = dq;
        const a = baseEnv.ambient, d = MOHA_TUNING.dark.ambient;
        darkEnv.ambient[0] = a[0] + (d[0] - a[0]) * dq; darkEnv.ambient[1] = a[1] + (d[1] - a[1]) * dq; darkEnv.ambient[2] = a[2] + (d[2] - a[2]) * dq;
        r.setEnv(dq > 0 ? darkEnv : baseEnv);
        if (B) r.setSun(B.sun() ?? null);
      }
      if (dark < 0.5) {
        if (!sunRegion) sunRegion = r.atlas.add('throne|sun', SUN_BUF, 'static');
        r.sprite(sunRegion, ARENA.SUN[0] - ARENA.SUN[2] - 1 + Math.floor(cam.x * 0.1), sunY - ARENA.SUN[2] - 1, LAYER.FAR0, 200);
        // lamp flames (painted emitters of the halo-lamp lights)
        for (let i = 0; i < flames.length; i++) {
          const [fx, fy] = flames[i], f = ((t + i * 13) >> 3) & 1;
          // emissive kept low: the lamp's own light and the bloom carry the glow (pure white is the hit flash's, LOCK 3.5)
          r.particle(Math.floor(fx), Math.round(fy), LAYER.BACK, FLAME[0], 0.35);
          r.particle(Math.floor(fx), Math.round(fy) - 1, LAYER.BACK, FLAME[f ? 1 : 2], 0.3);
          if (f) r.particle(Math.floor(fx), Math.round(fy) - 2, LAYER.BACK, FLAME[1], 0.2);
        }
        // gold leaf falling like snow
        for (let i = 0; i < LEAF_N; i++) r.particle(Math.round(lx[i]), Math.round(ly[i]), (i & 3) === 0 ? LAYER.FRONT : LAYER.BACK, ((tick + lp[i]) >> 4) & 1 ? R.gold[3] : R.gold[2], 0.1);
      } else {
        // the Hunt's darkness: the sky and the far planes go under a near-black cloth (FAR2, in front of every far plane)
        r.rect(Math.floor(cam.x) - 2, Math.floor(cam.y) - 2, VIEW_W + 4, VIEW_H + 4, LAYER.FAR2, 250, R.lilac[0], UNLIT, 0, 0);
      }
    },
    exit() { for (let i = 0; i < lamps.length; i++) lamps[i].intensity = lampI[i]; for (let i = 0; i < pools.length; i++) pools[i].intensity = poolI[i]; },
    info() { const B = boss(); return { arena: 'throne_of_sweet_sleep', darkness: B ? B.darkness() : 0, sunY, lamps: lamps.map((l) => Math.round(l.intensity * 100) / 100) }; },
  };
}

export const ARENA_HOOKS = Object.freeze({ bake: bakeArena, runtime: createArenaRuntime });

/** the room def (format v1) */
const def = {
  format: 1,
  id: 'throne_of_sweet_sleep',
  realm: 'deva',
  kind: 'boss',
  boss: 'moha',
  legend: { '#': { kind: 'solid', mat: 'marble' }, '=': { kind: 'oneway', mat: 'marble' } },
  tiles: tiles(),
  hooks: ARENA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: ARENA.SPAWN[0] / 16, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'gate_of_dusk', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'hub_of_the_wheel', door: 'west' } },
    { type: 'camera', mode: 'lock', x: 0, y: 0, w: 40, h: 23 },
  ],
  env: {
    palette: 'deva',
    ambient: [0.74, 0.66, 0.84],
    voidColor: '#241a36', fogColor: '#b49ad4', fgColor: '#241a36',
    fogAmt: [0, 0, 0, 0.06, 0, 0, 0, 0.7],
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 190, color: '#ffe27a', intensity: 0.9 },
    bloomK: 0.5,
    // the far planes are painted at their final values: no saturation squash, no air lift, no grade, no open-sky
    // shafts or dust over the sky (the mood shot's sky is calm bands; LOCK 1.5 asks for no dot grain)
    look: { sat: [1, 1, 1], air: [0, 0, 0, 0, 0], shaftOpen: 0, dustK: 0 },
    grade: { gain: [1, 1, 1], lift: [0, 0, 0] },
    water: { tint: '#5c4682', ring: '#b49ad4' },
  },
};
export default def;
export const THRONE_ROOM = def;
