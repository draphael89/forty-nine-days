// The cold half's painters (realm II, the Freezing: Utpala, the blue-lotus hell). DOM-free, bake time only.
// Owner: NARAKA environment (R5).
//
// References: S2-naraka-ice (#1 lotus-ice floor, #2 frost ledge, #3 slick ice, #4 frosted rock, #5 ice wall, #6 ice wall
// with a frozen figure, #7 frost one-way ledge, #8 icicle ceiling, #9 chain anchor), S3-naraka-cold (#1 brazier lit,
// #3 brazier out, #4 frozen fall, #5 icicle overhang, #6 figure in an ice block, #7 chain on a ring, #8 edge-on hot
// spring), S1-ice-plain and S1-breaking-floor (composition).
//
// The ice is violet-blue, never cyan (LOCK 3.2; checked on every painted colour). The cold half's only warmth is the
// coral of the sinners' cracks and the wardens' braziers. Floors are edge-on with a 2-4 px frost cap (LOCK 5.1: the
// references' snowy top faces are not copied). Mirror ice is a band of WATER-flag pixels in the floor's face: the
// renderer's mirror pass puts the hero, the braziers and the pillars upside down in it (the realm's mirror-ice).
//
// Decor kinds painted here (COLD_KINDS, called by dress.js with (L, m, seed, ctx)):
//   icepillar { w, top, figure, flare, plane }   a column of lotus ice from `top` to the floor y, a sinner splayed in it
//   icewall { w, h, figures: [[dx, dy, pose, s]], plane }   a ragged ice mass with sinners curled inside (S2 #6)
//   figure { pose, s, flip, plane }               one sinner in whatever ice is there
//   frozenfall { w, h, plane }                    S3 #4 (y = the floor it stands on)
//   icicles { w, max, plane }                     a cluster hanging from y
//   anchor { len, plane }                         S2 #9 + S3 #7: a ring plate with two chains
//   brazier { lit, radius, intensity, shadow }    S3 #1/#3 (y = floor): the Frost refuge, its flame and light are the runtime's
//   mirror { w, h }                               a mirror-ice band in a floor face (y = its top, under the frost cap)
//   spring { w, depth }                           S3 #8: an edge-on hot spring in the floor (y = floor top)
//   cauldron { w }                                the wardens' pot on its fire (y = floor)
//   shelf { w, rows }                             ice-cut shelf with pots and bowls (y = its bottom)
//   rail { ... }                                  (hot.js handrail; not used cold)
//   frost { w }                                   a frost-mote emitter region (runtime)

import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, at, clampi, r01, ice, icicles, frostCap, figure, chain } from './kit.js';
import { molten, crucible } from './hot.js';

const T16 = 16;
export const ICICLE_T = Object.freeze({ l: R.frost[2], b: R.ice[2], d: R.ice[1] });
export const ICICLE_BACK = Object.freeze({ l: R.ice[3], b: R.ice[1], d: R.ice[0] });
export const STEEL_CHAIN = Object.freeze({ l: R.steel[3], d: R.steel[1] });
export const FIG_T = Object.freeze({ body: R.ink[3], shade: R.ink[2], crack: R.coral[2], glow: R.coral[3] });
/** sinners inside the pale back-plane ice: the body one step under the ice, the cracks carry it */
export const FIG_PALE = Object.freeze({ body: R.ice[3], shade: R.ice[2], crack: R.coral[2], glow: R.coral[3] });
/** pale back-plane ice (S1-ice-plain's pillars): blue in the shade, lavender in the light */
export const PALE_ICE = Object.freeze([R.ice[1], R.ice[2], R.ice[3], R.frost[1], R.frost[2]]);
export const FIG_FAINT = Object.freeze({ body: R.ice[0], shade: R.ink[3], crack: R.coral[1], glow: R.coral[2] });

/** cold tile materials */
const isCold = (m) => m === MAT.ICE || m === MAT.STONE;

/**
 * Ice and frosted-rock terrain from the tile map. ICE solids: lotus ice (S2 #1 / #5) with a frost cap on every exposed
 * top and icicles under every exposed underside (#8). STONE solids: frosted rock (#4). One-way ICE / STONE runs: frost
 * ledges (#7). Returns the test of the tiles it owns so the hot painter skips them.
 */
export function paintColdTerrain(L, room, seed, nk) {
  const { map, w, h } = room, play = L.play;
  const K = (tx, ty) => (tx < 0 || tx >= w || ty < 0 || ty >= h ? -1 : map.kinds[ty * w + tx]);
  const M = (tx, ty) => (tx < 0 || tx >= w || ty < 0 || ty >= h ? 0 : map.mats[ty * w + tx]);
  const own = (tx, ty) => isCold(M(tx, ty));
  const solid = (tx, ty) => K(tx, ty) === 1;
  void nk;
  const topOf = new Int16Array(w * h).fill(-1);
  for (let tx = 0; tx < w; tx++) { let run = -1; for (let ty = 0; ty < h; ty++) { if (solid(tx, ty)) { if (run < 0) run = ty; topOf[ty * w + tx] = run; } else run = -1; } }
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!solid(tx, ty) || !own(tx, ty)) continue;
    const x0 = tx * T16, y0 = ty * T16, top = topOf[ty * w + tx], d = ty - top, floorish = top > 0;
    if (M(tx, ty) === MAT.STONE) frostRock(play, x0, y0, x0 + T16, y0 + T16, seed + 5, { base: floorish && d < 2 ? 2 : 1 });
    else ice(play, x0, y0, x0 + T16, y0 + T16, () => true, seed + 9, { base: floorish ? (d < 1 ? 3 : d < 3 ? 2 : 1) : 1, ramp: floorish ? PALE_ICE : R.ice, m: MAT.ICE, h: 4, dark: floorish ? null : (x, y) => clampi((y - y0) / 64, 0, 0.5) });
  }
  // frost caps on tops
  for (let tx = 0; tx < w; tx++) for (let ty = 1; ty < h; ty++) {
    if (!solid(tx, ty) || solid(tx, ty - 1) || !own(tx, ty)) continue;
    frostCap(play, tx * T16, tx * T16 + T16, ty * T16, seed + 13, { max: 3, h: 7 });
  }
  // icicles under undersides
  for (let ty = 0; ty < h - 1; ty++) {
    let tx = 0;
    while (tx < w) {
      if (!solid(tx, ty) || K(tx, ty + 1) !== 0 || !own(tx, ty)) { tx++; continue; }
      let e = tx; while (solid(e + 1, ty) && K(e + 1, ty + 1) === 0 && own(e + 1, ty)) e++;
      icicles(play, tx * T16, (e + 1) * T16, (ty + 1) * T16, seed + tx * 7 + ty, ICICLE_T, { max: 18, density: 0.7 });
      tx = e + 1;
    }
  }
  // one-way frost ledges
  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (K(tx, ty) !== 2 || !own(tx, ty)) { tx++; continue; }
      let e = tx; while (K(e + 1, ty) === 2 && own(e + 1, ty)) e++;
      frostLedge(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 31 + ty);
      tx = e + 1;
    }
  }
  return own;
}

/** Frosted rock (S2-naraka-ice #4): rounded stones in a jittered grid, lit upper-left, frost in the joints. */
export function frostRock(b, x0, y0, x1, y1, seed, o = {}) {
  const CW = 15, CH = 11, base = o.base ?? 1, m = o.m ?? MAT.STONE;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const row = Math.floor(y / CH), off = (row & 1) * 7, col = Math.floor((x + off) / CW);
    let best = 1e9, second = 1e9, bid = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const r = row + dr, c = col + dc, oo = (r & 1) * 7;
      const cx = c * CW - oo + CW / 2 + (r01(seed, c, r) - 0.5) * 6, cy = r * CH + CH / 2 + (r01(seed + 1, c, r) - 0.5) * 4;
      const dd = ((x - cx) / CW) ** 2 + ((y - cy) / CH) ** 2;
      if (dd < best) { second = best; best = dd; bid = (c * 73856093) ^ (r * 19349663); } else if (dd < second) second = dd;
    }
    const edge = second - best < 0.06, id = r01(seed + 2, bid, 0);
    let c;
    if (edge) c = R.frost[0];
    else { const lit = second - best < 0.22 && best < second; c = at(R.steel, base + (id > 0.7 ? 1 : id < 0.2 ? -1 : 0) + (lit && id > 0.5 ? 1 : 0)); }
    b.set(x, y, c, m, edge ? 2 : 5, 0);
  }
}

/** Frost one-way ledge (S2 #7): a dark rock slab under a frost cap, rounded ends, icicles under it. */
export function frostLedge(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const u = (x - x0) / w, endK = Math.min(u, 1 - u) * w, th = Math.min(9, 3 + Math.round(endK * 0.8));
    for (let y = 2; y < 2 + th; y++) b.set(x, y0 + y, y < 4 ? R.steel[2] : y > th ? R.steel[0] : R.steel[1], MAT.STONE, 5, 0);
  }
  frostCap(b, x0, x0 + w, y0, seed, { max: 3, h: 7 });
  icicles(b, x0 + 3, x0 + w - 3, (x) => y0 + Math.min(10, 4 + Math.round(Math.min(x - x0, x0 + w - x) * 0.8)), seed + 3, ICICLE_T, { max: 12, density: 0.6 });
}

// ---- big ice --------------------------------------------------------------------------------------------------

/** record GLYPH pixels painted through this proxy as horizontal runs (the runtime's caustic crack glow) */
function crackRecorder(b) {
  const pts = new Map();
  const proxy = { w: b.w, h: b.h, set(x, y, c, m, h, e) { b.set(x, y, c, m, h, e); if (m === MAT.GLYPH) pts.set(((y | 0) << 16) | (x & 0xffff), 1); } };
  const runs = () => {
    const keys = [...pts.keys()].sort((a, c) => a - c), out = [];
    let i = 0;
    while (i < keys.length) { const y = keys[i] >> 16; let x = keys[i] & 0xffff, len = 1; while (i + len < keys.length && keys[i + len] === ((y << 16) | (x + len))) len++; out.push(x, y, len); i += len; }
    return out;
  };
  return { proxy, runs };
}

function addFigure(ctx, layer, b, cx, cy, seed, o, T = FIG_T) {
  const rec = crackRecorder(b);
  figure(rec.proxy, cx, cy, T, seed, { ...o, m: layer === LAYER.PLAY ? MAT.ICE : MAT.BACKWALL });
  const runs = rec.runs();
  if (runs.length) ctx.nk.figures.push({ x: cx, y: cy, layer, runs });
}

/**
 * A column of lotus ice (S1-ice-plain's ice trees): flares into the ceiling and the floor, long vertical flow facets,
 * a lit flank, and optionally a sinner splayed inside it with coral cracks (the signature: translucent ice).
 */
export function icePillar(b, cx, topY, floorY, w, seed, o = {}) {
  const h = floorY - topY, flare = o.flare ?? 0.7, m = o.m ?? MAT.BACKWALL;
  const half = (y) => { const u = (y - topY) / h; return (w / 2) * (1 + flare * (Math.max(0, 1 - u / 0.18) ** 2 + 0.6 * Math.max(0, (u - 0.85) / 0.15) ** 2)) + (fbm(seed >>> 0, y * 0.5, 0, 21, 2) - 0.5) * w * 0.14; };
  ice(b, Math.round(cx - w * 1.6), topY, Math.round(cx + w * 1.6), floorY, (x, y) => Math.abs(x - cx) <= half(y), seed, {
    m, base: o.base ?? 3, h: 4, ramp: o.ramp ?? PALE_ICE, cracks: false, calm: true,
    dark: (x, y) => { const v = (x - cx) / half(y); return v > 0.55 ? 0.5 : v < -0.7 ? -0.5 : 0; },
  });
  // flow streaks: long 1 px lighter facets that run down the column
  for (let k = 0; k < Math.max(2, Math.round(w / 14)); k++) {
    const sx = cx + (r01(seed + 3, k, 0) - 0.5) * w * 0.8, y0 = topY + Math.floor(r01(seed + 4, k, 0) * h * 0.3), len = Math.floor(h * (0.3 + 0.5 * r01(seed + 5, k, 0)));
    for (let y = y0; y < y0 + len; y++) { const x = Math.round(sx + Math.sin(y * 0.03 + k) * 2); if (Math.abs(x - cx) < half(y) - 2) b.set(x, y, (o.ramp ?? PALE_ICE)[4], m, 6, 0); }
  }
}

export function iceMass(b, x0, y0, w, h, seed, o = {}) {
  const m = o.m ?? MAT.BACKWALL, rag = o.rag ?? 10;
  // a wall anchored on one side bulges out in big lobes on its free side (S1-breaking-floor's walls), never a slab
  const lobe = (y) => 0.55 + 0.45 * fbm(seed + 3 >>> 0, 0, y, o.lobe ?? 70, 2);
  const inside = (x, y) => {
    const u = (x - x0) / w, v = (y - y0) / h;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const e = rag * fbm(seed + 1 >>> 0, x * 0.5, y * 0.5, 18, 2);
    if (o.left === false && x - x0 > w * lobe(y) - e) return false;
    if (o.right === false && x0 + w - x > w * lobe(y) - e) return false;
    return x - x0 > e * (o.left === false ? 0 : 1) && x0 + w - x > e * (o.right === false ? 0 : 1) && y - y0 > e * (o.top === false ? 0 : 0.8);
  };
  ice(b, x0, y0, x0 + w, y0 + h, inside, seed, { m, base: o.base ?? 2, h: 4, ramp: o.ramp ?? PALE_ICE, calm: true, cracks: false });
  // a 2 px backlit rim where the mass meets the haze (soft edge against the bright far plane, never a hard cut)
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1), edge2 = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2);
    if ((o.left === false && x === x0) || (o.right === false && x === x0 + w - 1)) continue;
    if (edge) b.set(x, y, R.frost[2], m, 5, 0); else if (edge2) b.set(x, y, R.frost[1], m, 5, 0);
  }
}

/**
 * Frozen fall (S3-naraka-cold #4): a column of ice that froze while pouring: vertical draped lobes (light crests, blue
 * troughs) that bulge into two or three rounded lips down its height, under a dark rock lip it pours from, spreading
 * at its foot. No grid, no bands across it.
 */
export function frozenFall(b, cx, floorY, w, h, seed, o = {}) {
  const m = o.m ?? MAT.BACKWALL, top = floorY - h, lips = [0.34, 0.68].map((t) => t + (r01(seed, t * 100, 0) - 0.5) * 0.1);
  for (let y = top + 6; y < floorY; y++) {
    const u = (y - top) / h;
    let bulge = 0; for (const t of lips) { const dd = (u - t) / 0.05; bulge += 0.12 * Math.exp(-dd * dd); }
    const hw = (w / 2) * (0.8 + 0.12 * u + bulge + (u > 0.9 ? (u - 0.9) * 4 : 0));
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const lx = (x - cx + hw) / (2 * hw), lobe = fbm(seed + 1 >>> 0, x * 1.4, y * 0.06, 7, 2);
      let c = lx < 0.1 ? R.frost[2] : lx > 0.88 ? R.ice[1] : lobe > 0.62 ? R.frost[1] : lobe < 0.32 ? R.ice[2] : R.ice[3];
      // a lip's crest catches the light only where it bulges out (its edges), never as a bar across the column
      if (bulge > 0.06 && (lx < 0.22 || lx > 0.78) && lobe > 0.45) c = R.frost[2];
      b.set(x, y, c, m, 5 + Math.round(lobe * 3), 0);
    }
  }
  // the rock it pours from: a clump of rounded frosted boulders, never a flat capital
  for (let k = 0; k < 4; k++) {
    const bx = cx + (k - 1.5) * w * 0.32 + (r01(seed + 7, k, 0) - 0.5) * 6, br = w * (0.22 + 0.14 * r01(seed + 8, k, 0)), by = top + 4 + (k & 1) * 3;
    for (let y = Math.round(by - br); y <= Math.round(by + br); y++) for (let x = Math.round(bx - br); x <= Math.round(bx + br); x++) {
      const dd = ((x - bx) ** 2 + (y - by) ** 2) / (br * br);
      if (dd > 1) continue;
      b.set(x, y, y < by - br * 0.55 ? R.frost[1] : x < bx - br * 0.3 ? R.steel[2] : dd > 0.6 ? R.steel[0] : R.steel[1], m, 5, 0);
    }
  }
}

/** A chain anchor (S2 #9, S3 #7): a riveted plate with a ring, two chains hanging from it, frosted. */
export function anchor(b, cx, y, len, seed, o = {}) {
  const m = o.m ?? MAT.FIXTURE;
  for (let yy = -9; yy <= 9; yy++) for (let xx = -9; xx <= 9; xx++) b.set(cx + xx, y + yy, Math.abs(xx) === 9 || Math.abs(yy) === 9 ? R.steel[0] : (Math.abs(xx) === 6 && Math.abs(yy) === 6) ? R.steel[3] : xx < -4 ? R.steel[2] : R.steel[1], m, 4, 0);
  for (let a = 0; a < 40; a++) { const t = (a / 40) * 6.283; b.set(Math.round(cx + Math.cos(t) * 5), Math.round(y + 3 + Math.sin(t) * 5), Math.sin(t) < 0 ? R.steel[3] : R.steel[2], m, 6, 0); }
  for (const dx of [-3, 3]) chain(b, cx + dx, y + 8, y + 8 + len + (dx > 0 ? 6 : 0), STEEL_CHAIN, { m });
  for (let xx = -9; xx <= 9; xx++) if (r01(seed, xx, 0) > 0.4) b.set(cx + xx, y - 10, R.frost[2], m, 6, 0);
}

/**
 * A brazier (S3-naraka-cold #1 / S3-naraka-hot #9): an iron basket on three legs, glowing coals in it; the flame and
 * the warm light are the runtime's. `lit: false` paints the dead brazier (S3-cold #3): grey coals under frost.
 */
export function brazier(b, cx, floorY, seed, o = {}) {
  const lit = o.lit !== false, m = MAT.FIXTURE;
  // legs: three iron legs splaying to the floor
  for (let k = 0; k < 15; k++) {
    const y = floorY - 1 - k;
    b.set(cx - 7 - Math.round((15 - k) * 0.25), y, R.iron[2], m, 5, 0);
    b.set(cx + 7 + Math.round((15 - k) * 0.25), y, R.iron[1], m, 5, 0);
    b.set(cx, y, R.iron[1], m, 4, 0);
  }
  for (const dx of [-11, 0, 11]) { b.set(cx + dx, floorY - 1, R.iron[2], m, 5, 0); b.set(cx + dx + 1, floorY - 1, R.iron[1], m, 5, 0); }
  // basket: a bowl of straps, coals inside
  const by = floorY - 16;
  for (let yy = 0; yy < 9; yy++) {
    const hw = 11 - Math.round(yy * 0.6);
    for (let xx = -hw; xx <= hw; xx++) {
      const strap = yy === 0 || yy === 4 || Math.abs(xx) === hw || xx % 4 === 0;
      if (strap) b.set(cx + xx, by - 8 + yy + 8, yy === 0 ? R.iron[3] : xx < 0 ? R.iron[2] : R.iron[1], m, 6, 0);
      else if (lit) molten(b, cx + xx, by + yy, yy < 3 ? 4 : 3, 3);
      else b.set(cx + xx, by + yy, yy < 2 ? R.frost[1] : R.ash[1], MAT.STONE, 3, 0);
    }
  }
  // coal crown over the rim
  for (let xx = -9; xx <= 9; xx++) { const hh = Math.round(2 * fbm(seed >>> 0, xx, 0, 4, 1)); for (let k = 1; k <= hh; k++) { if (lit) molten(b, cx + xx, by - k, k === hh ? 3 : 4, 3); else b.set(cx + xx, by - k, R.frost[2], MAT.STONE, 3, 0); } }
  // a frost ring on the floor around a dead one, a scorched ring around a lit one
  for (let xx = -14; xx <= 14; xx++) b.set(cx + xx, floorY - 1, lit ? (Math.abs(xx) < 9 ? R.ash[2] : R.ash[1]) : R.frost[2], MAT.STONE, 3, 0);
  return { x: cx, y: by };
}

/** A mirror-ice band in a floor face: WATER-flag pixels the renderer mirrors (dark, banded with depth). */
export function mirrorIce(b, x0, y0, w, h, seed) {
  for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) {
    const d = y - y0, crack = Math.abs(fbm(seed >>> 0, x * 0.6, y * 1.2, 22, 2) - 0.5) < 0.012;
    const c = d === 0 ? R.ice[2] : crack ? R.ice[1] : d < h * 0.4 ? R.ink[3] : d < h * 0.75 ? R.ink[2] : R.ink[1];
    b.set(x, y, c, MAT.WATER, 2, 0);
  }
}

/** An edge-on hot spring in the floor (S3-naraka-cold #8): a rock basin, warm dark water (WATER), a scum line. */
export function hotSpring(b, x0, floorY, w, depth, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const u = (x - x0) / w, rim = u < 0.1 || u > 0.9;
    const bot = floorY + Math.round(depth * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.06) / 0.88))) ** 0.5);
    for (let y = floorY - (rim ? 6 : 0); y < floorY + depth + 4; y++) {
      if (rim || y >= bot) { frostRock(b, x, y, x + 1, y + 1, seed + 3, { base: 1 }); continue; }
      const d = y - (floorY + 2);
      if (d < 0) continue;
      const c = d === 0 ? R.ferry[3] : d < 3 ? R.ferry[2] : d < 8 ? R.ferry[1] : R.ferry[0];
      b.set(x, y, c, MAT.WATER, 2, 0);
    }
  }
}

/** The wardens' cauldron on its fire: a big pot (the crucible painter, no tilt) on a ring of stones with coals. */
export function cauldron(b, cx, floorY, w, seed) {
  for (let xx = -w * 0.6; xx <= w * 0.6; xx++) for (let k = 0; k < 6; k++) { const sx = Math.round(cx + xx); if (fbm(seed >>> 0, sx, k, 5, 1) > 0.55) molten(b, sx, floorY - 1 - k, k < 2 ? 4 : 3, 3); else b.set(sx, floorY - 1 - k, k === 5 ? R.steel[2] : R.steel[1], MAT.STONE, 4, 0); }
  crucible(b, cx, floorY - 6 - Math.round(w * 0.9) - Math.round(w * 0.5), seed, { w, h: Math.round(w * 0.82), m: MAT.METAL });
}

/** An ice-cut shelf with iron pots and bowls, grouped 3 / 1 / 2 with gaps (never stocked like a grid). */
export function shelf(b, x0, botY, w, rows, seed) {
  const m = MAT.BACKWALL;
  for (let r = 0; r < rows; r++) {
    const sy = botY - r * 26;
    for (let x = x0; x < x0 + w; x++) { b.set(x, sy, R.frost[1], m, 6, 0); b.set(x, sy + 1, R.ice[1], m, 5, 0); b.set(x, sy + 2, R.ink[3], m, 4, 0); }
    let x = x0 + 3 + Math.floor(r01(seed, r, 0) * 6);
    while (x < x0 + w - 10) {
      const k = r01(seed + 1, x, r), pw = 6 + Math.floor(k * 6), ph = 7 + Math.floor(r01(seed + 2, x, r) * 9);
      for (let yy = 0; yy < ph; yy++) { const hw = Math.round((pw / 2) * (yy < 2 ? 0.7 : yy > ph - 3 ? 0.85 : 1)); for (let xx = -hw; xx <= hw; xx++) b.set(x + pw / 2 + xx, sy - 1 - yy, yy === ph - 1 ? R.steel[3] : xx < -hw + 2 ? R.steel[2] : R.steel[1], MAT.FIXTURE, 5, 0); }
      x += pw + 2 + (k > 0.6 ? 10 + Math.floor(r01(seed + 3, x, r) * 12) : 1);
    }
  }
}

/**
 * The ice roof along the top of a cold room: occluding dark lotus ice (non-colliding play pixels; the map's top edge
 * is the collision ceiling) with an icicle fringe; gaps [[x0, x1]] are the openings the moon falls through, their
 * edges ragged and frosted.
 */
export function iceRoof(play, pxW, gaps, seed, o = {}) {
  const th = o.th ?? 12, inGap = (x) => gaps.some(([a, c]) => x >= a && x < c);
  const thick = (x) => th + Math.round(5 * fbm(seed + 5 >>> 0, x, 0, 46, 2));
  for (let x = 0; x < pxW; x++) {
    if (inGap(x)) continue;
    const t = thick(x);
    ice(play, x, 0, x + 1, t, () => true, seed + 3, { m: MAT.ICE, base: 0, h: 4, glint: false });
    play.set(x, t - 1, R.ice[1], MAT.ICE, 4, 0);
    if (inGap(x - 1) || inGap(x + 1) || inGap(x - 2) || inGap(x + 2)) for (let y = 0; y < t; y++) play.set(x, y, R.frost[1], MAT.ICE, 5, 0);
  }
  let x = 0;
  while (x < pxW) {
    if (inGap(x)) { x++; continue; }
    let e = x; while (e + 1 < pxW && !inGap(e + 1)) e++;
    icicles(play, x, e + 1, (xx) => thick(xx) - 1, seed + 9, ICICLE_T, { max: o.max ?? 22, density: 0.8 });
    x = e + 1;
  }
}

/** Decor kinds of the cold half (dress.js calls COLD_KINDS[kind](L, m, seed, ctx)). */
export const COLD_KINDS = Object.freeze({
  icepillar(L, m, seed, ctx) {
    const b = ctx.planeOf(m), x = Math.round(m.x), floor = Math.round(m.y), top = m.top ?? 0;
    icePillar(b, x, top, floor, m.w ?? 70, seed, { flare: m.flare, m: m.plane === 'play' ? MAT.ICE : MAT.BACKWALL, base: m.base });
    if (m.figure) addFigure(ctx, m.plane === 'play' ? LAYER.PLAY : LAYER.BACK, b, x + (m.figure.dx ?? 0), top + (m.figure.dy ?? Math.round((floor - top) * 0.45)), seed + 7, { pose: m.figure.pose ?? 'splay', s: m.figure.s ?? 1.4, cracks: m.figure.cracks ?? 7, e: 70 }, FIG_PALE);
  },
  icewall(L, m, seed, ctx) {
    const b = ctx.planeOf(m), x = Math.round(m.x), y = Math.round(m.y);
    iceMass(b, x, y, m.w ?? 100, m.h ?? 120, seed, { base: m.base, rag: m.rag, left: m.left, right: m.right, top: m.top });
    for (const [dx, dy, pose, s] of m.figures ?? []) addFigure(ctx, m.plane === 'play' ? LAYER.PLAY : LAYER.BACK, b, x + dx, y + dy, seed + dx * 7 + dy, { pose, s: s ?? 1, cracks: 6, e: 70, flip: dx > (m.w ?? 100) / 2 }, m.deep ? FIG_T : FIG_PALE);
  },
  figure(L, m, seed, ctx) {
    const b = ctx.planeOf(m);
    addFigure(ctx, m.plane === 'play' ? LAYER.PLAY : LAYER.BACK, b, Math.round(m.x), Math.round(m.y), seed, { pose: m.pose ?? 'curl', s: m.s ?? 1, flip: m.flip, cracks: m.cracks ?? 6, e: 70 }, m.faint ? FIG_FAINT : FIG_T);
  },
  frozenfall(L, m, seed, ctx) { frozenFall(ctx.planeOf(m), Math.round(m.x), Math.round(m.y), m.w ?? 40, m.h ?? 120, seed); },
  icicles(L, m, seed, ctx) { const b = ctx.planeOf(m); icicles(b, Math.round(m.x), Math.round(m.x) + (m.w ?? 60), Math.round(m.y), seed, m.plane === 'play' ? ICICLE_T : ICICLE_BACK, { max: m.max ?? 26, density: m.density ?? 0.75, m: m.plane === 'play' ? MAT.ICE : MAT.BACKWALL }); },
  anchor(L, m, seed, ctx) { anchor(ctx.planeOf(m), Math.round(m.x), Math.round(m.y), m.len ?? 30, seed); },
  brazier(L, m, seed, ctx) {
    const p = brazier(L.play, Math.round(m.x), Math.round(m.y), seed, { lit: m.lit });
    ctx.nk.braziers.push({ x: p.x, y: p.y, radius: m.radius ?? 96, intensity: m.intensity ?? 0.9, lit: m.lit !== false, shadow: m.shadow !== false });
    if (m.lit !== false) ctx.lights.push({ x: p.x, y: Math.round(m.y) - 6, z: 20, radius: m.pool ?? 110, color: 0xff9a2a, intensity: 0.75, flicker: 0.12, castsShadow: false, kind: 'pool' });
  },
  mirror(L, m, seed) { mirrorIce(L.play, Math.round(m.x), Math.round(m.y), m.w ?? 64, m.h ?? 12, seed); },
  spring(L, m, seed, ctx) {
    hotSpring(L.play, Math.round(m.x), Math.round(m.y), m.w ?? 96, m.depth ?? 14, seed);
    for (let x = Math.round(m.x) + 16; x < Math.round(m.x) + (m.w ?? 96) - 10; x += 26) ctx.nk.vents.push({ x, y: Math.round(m.y) + 1, soft: true, cold: true });
  },
  cauldron(L, m, seed, ctx) {
    cauldron(L.play, Math.round(m.x), Math.round(m.y), m.w ?? 40, seed);
    ctx.nk.vents.push({ x: Math.round(m.x), y: Math.round(m.y) - Math.round((m.w ?? 40) * 1.5) - 4, soft: true, cold: true });
    ctx.lights.push({ x: Math.round(m.x), y: Math.round(m.y) - 6, z: 16, radius: 110, color: 0xff9a2a, intensity: 0.85, flicker: 0.14, castsShadow: false, kind: 'fire' });
  },
  shelf(L, m, seed, ctx) { shelf(ctx.planeOf(m), Math.round(m.x), Math.round(m.y), m.w ?? 80, m.rows ?? 2, seed); },
  rockmass(L, m, seed, ctx) {
    // a frosted rock outcrop on the back plane (the ledges' bodies in S1-ice-plain): ragged sides, a frost cap, a
    // beard of icicles under its overhang
    const b = ctx.planeOf(m), x0 = Math.round(m.x), y0 = Math.round(m.y), w = m.w ?? 120, y1 = m.bot ?? L.play.h, rag = m.rag ?? 14;
    const inside = (x, y) => { const e = rag * fbm(seed + 1 >>> 0, x * 0.4, y * 0.6, 16, 2) * Math.min(1, (y - y0) / 40 + 0.3); return x - x0 > (m.left === false ? -1 : e) && x0 + w - x > (m.right === false ? -1 : e); };
    for (let y = y0; y < y1; y++) for (let x = x0; x < x0 + w; x++) if (inside(x, y)) frostRock(b, x, y, x + 1, y + 1, seed + 3, { base: y < y0 + 30 ? 1 : 0, m: MAT.BACKWALL });
    frostCap(b, x0 + 2, x0 + w - 2, y0, seed + 5, { max: 4, h: 6, m: MAT.BACKWALL });
  },
  iceroof(L, m, seed) { iceRoof(L.play, L.play.w, m.gaps ?? [], seed, { th: m.th, max: m.max }); },
  frost(L, m, seed, ctx) { ctx.nk.caustics.push({ x: Math.round(m.x) + (m.w ?? 80) / 2, y: Math.round(m.y), w: m.w ?? 80, frost: true }); },
});
