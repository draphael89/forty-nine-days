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

/**
 * Tone tables per plane, dark -> light. R4-fix (style-preta, far planes): every plane sits ONE teal step
 * from the next (LOCK 5.2), lighter and greyer with distance:
 *   haze (FAR0)      teal 3..6 around base 4   (#374a4c .. #6b827f, base #455a5b; step 6 only in a grate's glow)
 *   far  (FAR1)      body teal 3 (#374a4c), shade and gaps teal 2, light teal 4
 *   mid  (FAR2 halls) body teal 1 (#222f32), shade and gaps teal 0, light teal 2 (the two planes share one step only)
 *   near (FAR2 stall row, midRow) soot 2 / 3 / 4 (#2b211d #3d2f28 #524036): the dim mid architecture of the master
 * The blue-violet #22242c the R4 critic measured was teal 0 after the far saturation squash; preta rooms now
 * set look.sat = [1, 1, 1] (the planes are painted at final values) and no far tone sits on a squashed step.
 */
export const FAR_TONES = Object.freeze({
  haze: R.teal,                                                        // the field picks steps 3..6 around base 4
  // R5: FAR1 one step down (body teal 2 #2b3a3d, a mid value) and the mist banks with it, so the far planes carry the
  // master's mid band instead of a flat light one; the haze behind (teal 3) stays one step lighter than them
  far: { d: R.teal[0], s: R.teal[1], b: R.teal[2], l: R.teal[2] },   // the lit step stays under the haze's teal 3 (no fused outline)
  far_dim: { d: R.teal[0], s: R.teal[1], b: R.teal[1], l: R.teal[2] }, // the second shade step of a skull cluster
  mid: { d: R.teal[0], s: R.teal[0], b: R.teal[1], l: R.teal[2] },
  near: { d: R.soot[2], s: R.soot[2], b: R.soot[3], l: R.soot[4] },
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
    // R5 (style-preta: the mid band was 22-25% against the master's 34.5%, the haze sat entirely in the light band):
    // the field rests on teal 3 (#374a4c) away from the grates; the mid band comes from FAR1 and the mist banks one step down
    let v = 3.45;
    for (const g of glows) {
      const dx = (x - g.x) / g.w, lean = (y / h) * 0.35;        // the bank drifts down-left with the shaft
      const d = dx + lean;
      v += (g.k ?? 1) * 2.0 * Math.exp(-d * d * 1.6) * (1.05 - 0.45 * (y / h));
    }
    v += (fbm(seed >>> 0, x, y * 1.6, 130, 2) - 0.5) * 2.2;
    // R5: drifting smoke ribbons inside the banks (long, thin, sloped with the shaft): more step edges at the 8 px
    // scale for the eye to read as moving incense, still flat palette steps (no per-pixel speckle, LOCK 1.4)
    v += (fbm(seed + 77 >>> 0, x + y * 0.6, y * 4.5, 46, 2) - 0.5) * 1.3;
    v -= Math.max(0, 1 - y / 80) * 1.5;                          // cave roof far above: darker
    v += Math.max(0, (y - h * 0.62) / (h * 0.38)) * 0.9;         // smoke settles low
    put(b, x, y, T[clampi(Math.round(v), 3, 6)]);   // never teal 2: that is FAR1's body, and the silhouettes would fuse
  }
  // rock curtains from the roof: big dark masses with a ragged lower edge
  for (const c of curtains) {
    for (let x = c.x - c.w; x <= c.x + c.w; x++) {
      if (x < 0 || x >= w) continue;
      const u = (x - c.x) / c.w, env = Math.max(0, 1 - u * u);
      const len = c.len * (0.35 + 0.65 * env) * (0.75 + 0.5 * fbm(seed + 31 >>> 0, x, c.x, 26, 2)) + 8 * fbm(seed + 32 >>> 0, x, 0, 7, 1);
      for (let y = 0; y < len && y < h; y++) {
        const edge = y > len - 3 - 4 * fbm(seed + 33 >>> 0, x, y, 9, 1);
        put(b, x, y, edge ? R.teal[3] : (fbm(seed + 34 >>> 0, x, y, 50, 2) > 0.6 ? R.teal[3] : R.teal[2]));
      }
    }
  }
}

/**
 * A skull stack: the far plane's "huge pale vertical form". R4-fix (style-preta): an irregular SLUMPED mound,
 * not a symmetric taper (which read as a fir tree): the two flanks wander independently, the heap leans and
 * carries shoulders. Skulls come in three sizes (r 4 / 6 / 9) as a few authored clusters in two shade steps
 * (LOCK 1.4), and 10-15% of the mass stays plain (strata of packed bone dust) where the eye rests.
 */
export function skullStack(b, cx, baseY, height, wBase, T, seed, o = {}) {
  const top = baseY - height, Td = o.dim ?? FAR_TONES.far_dim;
  const lean = (r01(seed + 1, 0, 0) - 0.5) * wBase * 0.34, s0 = seed >>> 0;
  const tt = (y) => clampi(((y - top) / height) * 1000, 0, 1000) / 1000;
  const mid = (y) => cx + lean * Math.pow(1 - tt(y), 1.25);
  const flank = (y, side) => {
    const t = tt(y), taper = 4 + (wBase / 2 - 4) * Math.pow(t, 0.58);
    const slump = (fbm(s0 + (side < 0 ? 11 : 17), y, 0, 52, 2) - 0.5) * wBase * 0.5 * (0.3 + 0.7 * t);
    const ledge = (fbm(s0 + (side < 0 ? 23 : 29), Math.floor(y / 14) * 14, 0, 30, 1) - 0.5) * 8;      // shoulders: stepped, not smooth
    return Math.max(3, taper + slump + ledge);
  };
  const inside = (x, y) => y >= top && y < baseY && x >= mid(y) - flank(y, -1) && x <= mid(y) + flank(y, 1);
  // plain mass first: packed bone dust in two flat tones with a lit left rim
  for (let y = top; y < baseY; y++) {
    const x0 = Math.round(mid(y) - flank(y, -1)), x1 = Math.round(mid(y) + flank(y, 1));
    for (let x = x0; x <= x1; x++) put(b, x, y, x - x0 < 2 ? T.b : fbm(s0 + 41, x * 0.5, y * 2.2, 26, 2) > 0.56 ? T.s : T.d);
  }
  // clusters: a slow field says where skulls sit at all (about 86%) and which size / shade a patch takes
  const field = (x, y) => fbm(s0 + 51, x, y, 38, 2), shade = (x, y) => fbm(s0 + 61, x, y, 54, 2) > 0.5;
  for (const r of [4, 6, 9]) {
    const step = r * 2 + 1, rowH = Math.round(r * 1.7);
    for (let row = 0, y = top + r + 2; y < baseY + r; row++, y += rowH) {
      for (let x = Math.round(cx - wBase) + ((row & 1) ? r : 0); x < cx + wBase; x += step) {
        const jx = x + Math.round((r01(seed + 4 + r, x, row) - 0.5) * 4), jy = y + Math.round(r01(seed + 8 + r, x, row) * 3);
        if (!inside(jx - r * 0.7, jy) || !inside(jx + r * 0.7, jy)) continue;
        const f = field(jx, jy);
        if (f < 0.37) continue;                                             // plain mass
        const want = f > 0.62 ? 9 : f > 0.49 ? 6 : 4;
        if (want !== r) continue;
        const tu = r01(seed + 6 + r, x, row);
        skull(b, jx, jy, r, shade(jx, jy) ? T : Td, { m: M, turn: tu < 0.35 ? -1 : tu > 0.65 ? 1 : 0, jaw: tu > 0.25 });
      }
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
  const hx0 = Math.round(x0 + 3);
  for (let y = y0; y < floorY; y++) for (let x = hx0; x <= x1 - 3; x++) {
    const lxx = (x - hx0) % bayW, post = lxx < 2, dy = y - y0;
    put(b, x, y, dy < 3 ? T.b : post ? T.b : T.s);                 // frieze, posts, dark open bays (no grid)
  }
  // R4-fix (style-preta: hall fronts were under 1 detail per 12 px): a bracket row under the eave, 2-3 window
  // slits per bay, and one string of 1 px lamp dots sagging across the front
  for (let x = hx0 + 1; x <= x1 - 4; x += 6) { put(b, x, y0 + 3, T.l); put(b, x + 1, y0 + 3, T.b); put(b, x, y0 + 4, T.b); put(b, x, y0 + 5, T.d); }
  for (let bx = hx0; bx <= x1 - 3 - bayW + 6; bx += bayW) {
    const n = 2 + (r01(seed + 5, bx, 0) > 0.55 ? 1 : 0), wy = y0 + 12 + Math.floor(r01(seed + 6, bx, 0) * 5);
    if (wy + 9 >= floorY) continue;
    for (let k = 0; k < n; k++) {
      const wx = bx + 5 + Math.round(((k + 0.5) / n) * (bayW - 9));
      if (r01(seed + 7, wx, 0) < 0.18) continue;                                               // a slit boarded over
      for (let j = 0; j < 7; j++) { put(b, wx, wy + j, T.d); put(b, wx + 1, wy + j, j === 0 ? T.d : T.s); }
      put(b, wx - 1, wy + 7, T.b); put(b, wx, wy + 7, T.b); put(b, wx + 1, wy + 7, T.b); put(b, wx + 2, wy + 7, T.b);   // sill
    }
  }
  if (o.lamps !== false && x1 - x0 > 60) {
    const sx0 = hx0 + 4, sx1 = Math.round(x1 - 7), sy = y0 + 7, sag = 3 + Math.round((x1 - x0) / 40);
    for (let x = sx0; x <= sx1; x++) {
      const u = (x - sx0) / (sx1 - sx0), y = Math.round(sy + sag * 4 * u * (1 - u));
      put(b, x, y, T.d);
      if ((x - sx0) % 11 === 5 && r01(seed + 8, x, 0) > 0.2) put(b, x, y + 1, r01(seed + 9, x, 0) > 0.5 ? R.verm[3] : R.verm[2], 230);
    }
  }
  // hanging goods in the bays
  for (let x = Math.round(x0 + 8); x < x1 - 6; x += 6 + Math.floor(r01(seed + 1, x, 0) * 8)) {
    const k = r01(seed + 2, x, 0);
    if ((x - hx0) % bayW < 3) continue;
    if (k < 0.3) { const len = 4 + Math.floor(k * 30); for (let y = 0; y < len; y++) put(b, x, y0 + 10 + y, T.d); put(b, x + 1, y0 + 8 + len, T.d); }
  }
}

/**
 * The mid architecture of a preta street (LOCK 5.2 "mid architecture, scroll 0.5, about 20% fog"; R4-fix,
 * style-preta: the gaps between play-layer stalls opened straight onto flat teal). A row of dim soot-brown
 * market fronts standing on `baseY` (layer px): shuttered stalls, skull-shelf racks, posts with boards,
 * 48-90 px tall, covering about 60% of the width with seeded gaps. Three flat soot steps (#2b211d #3d2f28
 * #524036) and only 2 px lamp dots: softer than the play layer (1 detail per ~12 px), never an emitter light.
 * @param {{ gapK?: number, hMin?: number, hMax?: number, skip?: [number, number][] }} [o] skip: layer-x ranges kept open
 */
export function midRow(b, baseY, seed, o = {}) {
  const T = FAR_TONES.near, gapK = o.gapK ?? 0.4, hMin = o.hMin ?? 48, hMax = o.hMax ?? 90, skip = o.skip ?? [];
  const open = (x0, x1) => skip.some(([a, c]) => x1 > a && x0 < c);
  const lamp = (x, y) => { put(b, x, y, R.verm[3], 235); put(b, x, y + 1, R.verm[2], 190); };
  let x = -30 + Math.floor(r01(seed, 0, 1) * 30), i = 0;
  while (x < b.w + 20) {
    const k = r01(seed + 1, i, 0), w = 44 + Math.floor(r01(seed + 2, i, 0) * 50), h = hMin + Math.floor(r01(seed + 3, i, 0) * (hMax - hMin));
    const top = baseY - h, s = (seed + i * 7919) >>> 0;
    if (!open(x, x + w)) {
      if (k < 0.4) {
        // shuttered stall: plank shutters under a swept board roof, a signboard, one lamp under the eave
        for (let yy = top + 7; yy < baseY; yy++) for (let xx = x + 2; xx < x + w - 2; xx++) {
          const lxx = (xx - x - 2) % 9, rail = (yy - top) % 23 === 12;
          put(b, xx, yy, rail ? T.l : lxx === 0 ? T.d : (r01(s + 4, Math.floor((xx - x - 2) / 9), 0) > 0.78 ? T.s : T.b));
        }
        for (let k2 = 0; k2 < 7; k2++) { const ov = 5 - Math.round(k2 * 0.6); for (let xx = x - ov; xx < x + w + ov; xx++) put(b, xx, top + k2, k2 === 0 ? T.l : k2 === 6 ? T.d : T.b); }
        for (const px of [x + 2, x + w - 5]) for (let yy = top + 7; yy < baseY; yy++) { put(b, px, yy, T.l); put(b, px + 1, yy, T.b); put(b, px + 2, yy, T.d); }
        if (w > 56) { const sx = x + Math.round(w * 0.3), sw = Math.round(w * 0.36); for (let yy = top + 11; yy < top + 19; yy++) for (let xx = sx; xx < sx + sw; xx++) put(b, xx, yy, yy === top + 11 ? T.l : (xx - sx) % 5 === 2 && yy > top + 12 && yy < top + 17 ? T.s : T.b); }
        lamp(x + Math.round(w * 0.78), top + 9);
      } else if (k < 0.74) {
        // skull-shelf rack: an open frame of cells, a soft skull blob in most of them (5 px, two sockets)
        const cw = 14, ch = 15, cols = Math.max(2, Math.floor((w - 3) / cw)), rows = Math.max(2, Math.floor(h / ch)), ww = cols * cw + 3, y0 = baseY - rows * ch - 3;
        for (let yy = y0; yy < baseY; yy++) for (let xx = x; xx < x + ww; xx++) {
          const post = (xx - x) % cw < 2, board = (yy - y0) % ch < 2;
          put(b, xx, yy, board ? ((yy - y0) % ch === 0 ? T.l : T.b) : post ? T.b : T.d);
        }
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const q = r01(s + 5, c, r); if (q < 0.26) continue;
          const sx = x + 2 + c * cw + 3 + (q > 0.8 ? 2 : 0), sy = y0 + (r + 1) * ch - 7;
          for (let dy = 0; dy < 6; dy++) for (let dx = 0; dx < 6; dx++) { if ((dy === 0 || dy === 5) && (dx === 0 || dx === 5)) continue; if (dy === 5 && (dx < 1 || dx > 4)) continue; put(b, sx + dx, sy + dy, dy < 2 && dx < 3 ? T.l : T.b); }
          put(b, sx + 1, sy + 2, R.soot[1]); put(b, sx + 4, sy + 2, R.soot[1]); put(b, sx + 1, sy + 3, R.soot[1]); put(b, sx + 4, sy + 3, R.soot[1]);
          if (q > 0.9) lamp(sx + 7, sy + 3);
        }
      } else {
        // two posts with a slung board and hanging strips: the thinnest piece, sky shows through it
        const hh = Math.min(h, 70), t2 = baseY - hh;
        for (const px of [x + 4, x + w - 8]) for (let yy = t2; yy < baseY; yy++) { put(b, px, yy, T.l); put(b, px + 1, yy, T.b); put(b, px + 2, yy, T.d); }
        for (let xx = x; xx < x + w - 2; xx++) { const u = (xx - x) / (w - 2), yy = t2 + 6 + Math.round(4 * 4 * u * (1 - u)); put(b, xx, yy, T.l); put(b, xx, yy + 1, T.b); put(b, xx, yy + 2, T.d); }
        for (let xx = x + 10; xx < x + w - 12; xx += 5 + Math.floor(r01(s + 6, xx, 0) * 6)) {
          const u = (xx - x) / (w - 2), y1 = t2 + 9 + Math.round(4 * 4 * u * (1 - u)), len = 6 + Math.floor(r01(s + 7, xx, 0) * 16);
          for (let d = 0; d < len; d++) { put(b, xx, y1 + d, d % 5 === 4 ? T.d : T.b); if (len > 14 && d > 3 && d < len - 2) put(b, xx + 1, y1 + d, T.s); }
        }
        lamp(x + Math.round(w * 0.5), t2 + 12);
      }
    }
    x += w + (r01(seed + 8, i, 0) < gapK ? 26 + Math.floor(r01(seed + 9, i, 0) * 44) : 2 + Math.floor(r01(seed + 9, i, 0) * 5));
    i++;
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
    if (big) { for (let yy = 1; yy <= 6; yy++) for (let xx = -2; xx <= 2; xx++) { if ((yy === 1 || yy === 6) && Math.abs(xx) > 1) continue; put(b, x + xx, y + yy, Math.abs(xx) === 2 || yy === 1 || yy === 6 ? R.verm[1] : yy < 4 && xx <= 0 ? R.verm[3] : R.verm[2], Math.abs(xx) === 2 ? 90 : 200); } }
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
