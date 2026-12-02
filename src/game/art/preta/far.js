// Hungry Lanterns far planes: the incense haze (FAR0), skull pagodas and skull stacks (FAR1) and the
// mid market roofs (FAR2). All painted UNLIT at final palette values on the incense_smoke ramp, each
// plane one step darker than the one behind it, so the play layer's dark architecture stands in
// front of a bright, calm haze (LOCK 5.2; the lead's R4 note on value structure). Far detail is
// 2-3 flat tone masses per shape, about one detail per 12 px (LOCK 1.2, 1.4): softer than the play layer.
// DOM-free, bake time. Owner: PRETA environment (R4).
//
// Reference: main-ref/PIXELGAME_640.png (skull tower x 365-425, pagoda roofs x 290-480) and
// refs/locked/S1-preta-lanternstreet_game.png (skull stacks x 190-250 / 370-420, pagoda x 290-350).

import { fbm } from '../../../engine/core/rng.js';
import { R, UNLIT_FAR, at, clampi, r01, skull } from './kit.js';

const M = UNLIT_FAR;
const put = (b, x, y, c, e = 0) => b.set(x, y, c, M, 0, e);

/** Tone tables per plane, dark -> light. */
export const FAR_TONES = Object.freeze({
  haze: R.teal,                                                        // the field picks steps 1..6 around base 3
  far: { d: R.teal[0], s: R.teal[1], b: R.teal[2], l: R.teal[3] },     // FAR1: one step under the haze base
  mid: { d: R.soot[1], s: R.teal[0], b: R.teal[1], l: R.teal[2] },     // FAR2: one step under FAR1
  mist1: R.teal[3], mist2: R.teal[2], crest1: R.teal[4], crest2: R.teal[3],
});

/**
 * FAR0: the haze. A calm field quantised to palette steps: a mid teal base, brighter banks under the
 * street grates (`glows`: [{ x, w, k }] in layer px), darker toward the cave roof, and hanging rock
 * curtains one step darker than the haze around them. Edges wobble with low-frequency noise so the
 * steps read as smoke banks, not as gradient bands.
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} b
 * @param {{ glows?: { x: number, w: number, k?: number }[], curtains?: { x: number, w: number, len: number }[] }} o
 */
export function paintHaze(b, seed, o = {}) {
  const { w, h } = b, T = FAR_TONES.haze, glows = o.glows ?? [], curtains = o.curtains ?? [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 3.1;                                                   // teal step 3 = haze_teal[1] (#374a4c)
    for (const g of glows) {
      const dx = (x - g.x) / g.w, lean = (y / h) * 0.35;        // the bank drifts down-left with the shaft
      const d = dx + lean;
      v += (g.k ?? 1) * 2.6 * Math.exp(-d * d * 1.6) * (1.05 - 0.45 * (y / h));
    }
    v += (fbm(seed >>> 0, x, y * 1.6, 130, 2) - 0.5) * 2.2;
    v -= Math.max(0, 1 - y / 80) * 1.5;                          // cave roof far above: darker
    v += Math.max(0, (y - h * 0.62) / (h * 0.38)) * 0.9;         // smoke settles low
    put(b, x, y, T[clampi(Math.round(v), 1, 6)]);
  }
  // rock curtains from the roof: big dark masses with a ragged lower edge
  for (const c of curtains) {
    for (let x = c.x - c.w; x <= c.x + c.w; x++) {
      if (x < 0 || x >= w) continue;
      const u = (x - c.x) / c.w, env = Math.max(0, 1 - u * u);
      const len = c.len * (0.35 + 0.65 * env) * (0.75 + 0.5 * fbm(seed + 31 >>> 0, x, c.x, 26, 2)) + 8 * fbm(seed + 32 >>> 0, x, 0, 7, 1);
      for (let y = 0; y < len && y < h; y++) {
        const edge = y > len - 3 - 4 * fbm(seed + 33 >>> 0, x, y, 9, 1);
        put(b, x, y, edge ? R.teal[2] : (fbm(seed + 34 >>> 0, x, y, 50, 2) > 0.6 ? R.teal[2] : R.teal[1]));
      }
    }
  }
}

/**
 * A skull stack: a tall tapering heap of skulls (the far plane's "huge pale vertical form").
 * Three tones: dark gaps, body, a light cap on each cranium's upper left.
 */
export function skullStack(b, cx, baseY, height, wBase, T, seed, o = {}) {
  const r = o.r ?? 6, wTop = o.wTop ?? r * 2.2, top = baseY - height;
  const half = (y) => { const t = clampi((y - top) / height * 1000, 0, 1000) / 1000; return (wTop + (wBase - wTop) * Math.pow(t, 0.75)) / 2 + (fbm(seed >>> 0, y * 3, cx, 14, 2) - 0.5) * r * 1.6; };
  // the dark body between the skulls
  for (let y = top + r; y < baseY; y++) { const hw = half(y) - 1; for (let x = Math.round(cx - hw); x <= cx + hw; x++) put(b, x, y, T.d); }
  const rowH = r * 1.7;
  for (let row = 0; top + r + row * rowH < baseY + r; row++) {
    const y = Math.round(top + r + row * rowH), hw = half(y), step = r * 2 + 1, n = Math.floor((hw * 2) / step) + 1;
    for (let i = 0; i < n; i++) {
      const x = Math.round(cx - ((n - 1) * step) / 2 + i * step + ((row & 1) ? r * 0.5 : -r * 0.5) + (r01(seed + 4, i, row) - 0.5) * 3);
      if (Math.abs(x - cx) > hw + r * 0.2) continue;
      const tu = r01(seed + 6, i, row), rr = r + (tu < 0.2 ? -1 : tu > 0.9 ? 1 : 0);
      skull(b, x, y + Math.round(r01(seed + 8, i, row) * 2), rr, T, { m: M, turn: tu < 0.35 ? -1 : tu > 0.65 ? 1 : 0, jaw: tu > 0.3 });
    }
  }
}

/**
 * A tiered pagoda silhouette: walls with post lines, swept roofs with upturned eave tips, a ridge
 * highlight, a finial, and a few 1 px emissive lantern dots under the eaves.
 * @param {{ tiers?: number, w?: number, tierH?: number, roofH?: number, shrink?: number, lamps?: boolean, over?: number }} o
 */
export function pagoda(b, cx, baseY, T, seed, o = {}) {
  const tiers = o.tiers ?? 3, tierH = o.tierH ?? 20, roofH = (o.roofH ?? 8) + 2, shrink = o.shrink ?? 0.72, over = o.over ?? 17;
  let bw = o.w ?? 64, y1 = baseY;
  for (let i = 0; i < tiers; i++) {
    const hw = Math.round(bw / 2), y0 = y1 - tierH;
    // wall: a calm mass with a few posts and a deep shadow band under the eave (no window grid)
    for (let y = y0; y < y1; y++) for (let x = cx - hw; x <= cx + hw; x++) {
      const post = (x - (cx - hw)) % 13 === 0 || x === cx + hw;
      put(b, x, y, y < y0 + 4 ? T.d : post ? T.s : T.b);
    }
    // a row of small lanterns under the eave (S1: every tier carries one)
    if (o.lamps !== false) for (let lx = cx - hw + 5; lx < cx + hw - 3; lx += 9 + Math.floor(r01(seed + 3, lx, i) * 6)) {
      if (r01(seed + 2, lx, i) < 0.25) continue;
      put(b, lx, y0 + 5, R.verm[3], 255); put(b, lx, y0 + 6, R.verm[2], 200);
    }
    // roof over this tier: a broad concave sweep with tile rows, a ridge highlight, tips that curl up
    const ry1 = y0, ry0 = ry1 - roofH;
    for (let y = ry0; y < ry1; y++) {
      const t = (y - ry0 + 1) / roofH, half = Math.round(hw * shrink * 0.8 + (hw + over - hw * shrink * 0.8) * Math.pow(t, 1.7));
      for (let x = cx - half; x <= cx + half; x++) put(b, x, y, y === ry0 ? T.l : y === ry1 - 1 ? T.d : ((y - ry0) % 3 === 2 ? T.d : T.s));
    }
    for (const sx of [-1, 1]) { const tip = cx + sx * (hw + over); put(b, tip + sx, ry1 - 2, T.s); put(b, tip + sx * 2, ry1 - 3, T.s); put(b, tip + sx * 3, ry1 - 4, T.s); put(b, tip + sx * 3, ry1 - 5, T.l); }
    y1 = ry0; bw *= shrink;
  }
  // finial
  for (let y = y1 - 9; y < y1; y++) put(b, cx, y, y < y1 - 7 ? T.l : T.s);
  put(b, cx - 1, y1 - 4, T.s); put(b, cx + 1, y1 - 4, T.s);
}

/**
 * A long market hall on the mid plane: a thick swept roof on posts, hanging goods under the eave and
 * a row of small lanterns. Reads as "market roofs" behind the play layer.
 */
export function marketHall(b, x0, x1, roofY, floorY, T, seed, o = {}) {
  const th = o.th ?? 11, over = o.over ?? 10, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  // roof: the darkest mass, a ridge highlight, sparse tile lines, upturned tips
  for (let y = roofY; y < roofY + th; y++) {
    const t = (y - roofY + 1) / th, half = Math.round(hw * 0.86 + (hw + over - hw * 0.86) * Math.pow(t, 1.8));
    for (let x = Math.round(cx - half); x <= cx + half; x++) put(b, x, y, y === roofY ? T.l : y >= roofY + th - 1 ? T.d : ((x + 4000) % 7 === 0 && y > roofY + 2 ? T.d : T.s));
  }
  for (const sx of [-1, 1]) { const tip = Math.round(cx + sx * (hw + over)); put(b, tip + sx, roofY + th - 3, T.d); put(b, tip + sx * 2, roofY + th - 4, T.d); put(b, tip + sx * 2, roofY + th - 5, T.l); }
  // under the roof: a frieze, then open bays between posts (dark inside), a counter line, a plinth
  const bayW = 26, y0 = roofY + th;
  // side aisles: lower lean-to roofs on both flanks, so the hall steps down instead of ending in a box
  const aisle = o.aisle ?? Math.min(26, Math.round(hw * 0.4)), ay = y0 + 20;
  for (const sx of [-1, 1]) for (let k = 0; k < aisle; k++) {
    const x = Math.round(sx < 0 ? x0 + 3 - k : x1 - 3 + k), top = ay + Math.round(k * 0.45);
    for (let y = top; y < floorY; y++) put(b, x, y, y === top ? T.l : y < top + 4 ? T.d : (k % 9 === 4 ? T.b : T.s));
  }
  for (let y = y0; y < floorY; y++) for (let x = Math.round(x0 + 3); x <= x1 - 3; x++) {
    const lxx = (x - Math.round(x0 + 3)) % bayW, post = lxx < 2, dy = y - y0;
    put(b, x, y, dy < 3 ? T.b : post ? T.b : T.s);                 // frieze, posts, dark open bays (no grid)
  }
  // hanging goods and lanterns in the bays
  for (let x = Math.round(x0 + 8); x < x1 - 6; x += 6 + Math.floor(r01(seed + 1, x, 0) * 8)) {
    const k = r01(seed + 2, x, 0);
    if ((x - Math.round(x0 + 3)) % bayW < 3) continue;
    if (k < 0.3) { const len = 4 + Math.floor(k * 30); for (let y = 0; y < len; y++) put(b, x, y0 + 3 + y, T.d); put(b, x + 1, y0 + 1 + len, T.d); }
    else if (k > 0.7 && o.lamps !== false) { put(b, x, y0 + 4, T.s); put(b, x, y0 + 5, R.verm[3], 255); put(b, x, y0 + 6, R.verm[2], 220); }
  }
}

/**
 * Ground mist on a far plane: a calm bank with a slow wobbling crest that swallows the feet of
 * whatever stands on that plane (buildings rise out of the incense instead of ending in a box).
 */
export function mistBank(b, y0, tone, crest, seed, amp = 20) {
  for (let x = 0; x < b.w; x++) {
    const top = Math.round(y0 + (fbm(seed >>> 0, x, 0, 90, 2) - 0.5) * 2 * amp + (fbm(seed + 1 >>> 0, x, 0, 23, 1) - 0.5) * 5);
    for (let y = Math.max(0, top); y < b.h; y++) put(b, x, y, y < top + 2 ? crest : tone);
  }
}

/** A static sagging string with small lantern dots (far strings never swing: they are baked). */
export function farString(b, x0, y0, x1, y1, sag, n, T, o = {}) {
  const len = Math.max(1, Math.abs(x1 - x0));
  const yAt = (x) => { const u = (x - x0) / (x1 - x0); return Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)); };
  for (let i = 0; i <= len; i++) { const x = Math.round(x0 + (x1 - x0) * (i / len)); put(b, x, yAt(x), T.d); }
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + (x1 - x0) * ((i + 0.5) / n)), y = yAt(x) + 1, big = o.big ?? false;
    put(b, x, y, T.d);
    if (big) { for (let yy = 1; yy <= 4; yy++) for (let xx = -1; xx <= 1; xx++) { if ((yy === 1 || yy === 4) && xx !== 0) continue; put(b, x + xx, y + yy, yy === 2 && xx === 0 ? R.verm[4] : xx === 0 ? R.verm[3] : R.verm[2], 235); } }
    else { put(b, x, y + 1, R.verm[3], 255); put(b, x, y + 2, R.verm[2], 210); }
  }
}

/** A plain far tower / chimney mass with a stepped cap (fills gaps between the named pieces). */
export function tower(b, cx, baseY, w, height, T, seed) {
  const hw = Math.round(w / 2), top = baseY - height;
  for (let y = top; y < baseY; y++) for (let x = cx - hw; x <= cx + hw; x++) {
    const tier = (y - top) % 26 < 2;
    put(b, x + (tier ? (x < cx ? -2 : 2) : 0), y, tier ? T.d : x === cx - hw ? T.l : (fbm(seed >>> 0, x, y, 30, 2) > 0.62 ? T.s : T.b));
    if (tier) put(b, x, y, T.s);
  }
  for (let x = cx - hw - 3; x <= cx + hw + 3; x++) { put(b, x, top - 1, T.l); put(b, x, top, T.s); put(b, x, top + 1, T.d); }
  if (r01(seed + 1, cx, 0) > 0.4) { put(b, cx, top + 9, R.verm[3], 255); put(b, cx, top + 10, R.verm[2], 200); }
}
