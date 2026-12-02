// Gilded Wilt pieces: the terrain painter and every back / play / front / foreground piece of a deva room.
// DOM-free, bake time, deterministic (seeded by the marker's position). Owner: DEVA environment (R5).
//
// Pieces answer refs/locked/S2-deva (tiles) and S3-deva (props), read through D10 (no Western balusters,
// crowns or arches: vedika railings, upswept roofs, lotus finials):
//   terrain     marble terrace: a 1 px lip, a cap course, a gold inlay band, dressed courses going lilac with
//               depth (the face toward the camera is in the sun's shade: the sun is BEHIND the far plane)
//   slab        one-way marble slab (S2 #1) with chipped underside and hanging gold drips
//   vedika      stupa-style railing (S2 #7): posts with medallions, three cross-bars
//   post        lotus-finial post (S1-terrace pillars)
//   tree        wilting wisteria tree: twisting umber trunk, drooping crown, long rose / lilac racemes
//   lamp        halo lamp stand (S1-throne): gold pole, lotus cup, emissive flame, a thin gold halo ring
//   planter     lotus planter with a wilting sapling (S3 #5)
//   head        fallen crowned statue head (S3 #1/#2; an East-Asian crown of upswept flames, never Western)
//   canopy      silk canopy on two gold poles (S3 #3): a bounce platform
//   table       nectar table with glowing bowls (S3 #8)
//   pool        sky pool: WATER body under a broken bright surface, lotus pads edge-on (S2 #3, S3 #4)
//   window      pierced lotus window (S2 #9): gold light through a marble lattice (emissive)
//   wallmass    marble wall piece with peeling gold leaf (S2 #6)
//   gate        deva-palace gate: two posts and an upswept two-tier roof (S1-gate-of-dusk, repainted per D10)
//   bell        a gilt bell on a beam (the Bell Tower)
//   bed         a low daybed under a rose canopy (the Sleeping Chamber)
//   fg          near-black frame: drapery swags and wisteria at the top corners, urns and leaves at the bottom

import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, MARBLE, at, clampi, r01, marble, goldBand, goldLeaf, bloom, raceme } from './kit.js';
import { kingFace } from './far.js';

const T16 = 16;
const iround = Math.round;
const set = (b, x, y, c, m, h = 4, e = 0) => { if (b.inside(x, y)) b.set(x, y, c, m, h, e); };

// ---- terrain -------------------------------------------------------------------------------------

/**
 * Paint the play plane from the room's tile map. Solid 'marble' tiles become a terrace (top lip, cap, gold
 * band, courses that go lilac with depth); a solid run that starts at row 0 is a ceiling slab (a dark
 * coffered underside). One-way runs become marble slabs; 'cloth' one-ways become silk canopies (painted by
 * the canopy marker). Hazard tiles: a bed of thorny dead garland (the spike half only).
 */
export function paintTerrain(play, room, seed, o = {}) {
  const { map, w, h } = room;
  const K = (tx, ty) => (tx < 0 || tx >= w || ty < 0 || ty >= h ? -1 : map.kinds[ty * w + tx]);
  const solid = (tx, ty) => K(tx, ty) === 1;
  const pxW = w * T16, pxH = h * T16;
  // per pixel: depth below the exposed top of the run (px), and the distance to the side air (px)
  const topY = (tx, ty) => { let t = ty; while (t > 0 && solid(tx, t - 1)) t--; return t; };
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!solid(tx, ty)) continue;
    const t0 = topY(tx, ty), ceiling = t0 === 0 && !o.noCeiling;
    let bot = ty; while (solid(tx, bot + 1)) bot++;
    const openL = !solid(tx - 1, ty), openR = !solid(tx + 1, ty);
    const x0 = tx * T16, y0 = ty * T16;
    if (ceiling) {
      marble(play, x0, y0, x0 + T16, y0 + T16, () => true, (x, y) => (y > (bot + 1) * T16 - 4 ? 2 : 1), seed + 11, { bw: 40, bh: 18, veins: false });
      continue;
    }
    const topPx = t0 * T16;
    marble(play, x0, y0, x0 + T16, y0 + T16, () => true, (x, y) => {
      const d = y - topPx;
      // warm ivory in the upper courses (the dusk bounce off the terrace), lilac shade going down (S1-terrace face)
      let t = d < 28 ? 5 : d < 52 ? 4 : 3;
      if (d >= 52 && fbm(seed + 21 >>> 0, x, y, 30, 2) > 0.6) t = 2;
      if (d >= 28 && d < 52 && fbm(seed + 22 >>> 0, x, y, 26, 2) > 0.66) t = 5;
      if (openL && x - x0 < 2) t += 1;
      if (openR && x0 + T16 - 1 - x < 2) t -= 1;
      return t;
    }, seed + 3, { bw: 34, bh: 14 });
  }
  // tops: the lip, the cap course and the gold band
  for (let tx = 0; tx < w; tx++) for (let ty = 0; ty < h; ty++) {
    if (!solid(tx, ty) || solid(tx, ty - 1) || ty === 0) continue;
    const x0 = tx * T16, y0 = ty * T16;
    for (let x = x0; x < x0 + T16; x++) {
      const chip = fbm(seed + 31 >>> 0, x, y0, 6, 1) > 0.74;
      set(play, x, y0, chip ? MARBLE[4] : MARBLE[5], MAT.MARBLE, 6);
      for (let y = y0 + 1; y < y0 + 6; y++) set(play, x, y, y === y0 + 5 ? MARBLE[3] : y === y0 + 1 ? MARBLE[5] : MARBLE[4], MAT.MARBLE, 5);
      // petals and dead leaves resting on the lip (non-colliding pixels, LOCK 1.3)
      if (fbm(seed + 33 >>> 0, x, y0, 11, 2) > 0.66 && r01(seed + 34, x, y0) < 0.5) set(play, x, y0 - 1, r01(seed + 35, x, 0) < 0.4 ? R.umber[3] : R.rose[2], MAT.FOLIAGE, 7);
    }
    if (solid(tx, ty + 1) || o.thinBands) goldBand(play, x0, x0 + T16, y0 + 6, 5, seed + 41 + ty * 7);
  }
  // undersides of floating slabs (solid, air below): a broken rim with chips and gold drips (S2 #1)
  for (let tx = 0; tx < w; tx++) for (let ty = 0; ty < h - 1; ty++) {
    if (!solid(tx, ty) || K(tx, ty + 1) !== 0 || topY(tx, ty) === 0) continue;
    underside(play, tx * T16, (ty + 1) * T16, T16, seed + tx * 13 + ty);
  }
  // hazard tiles: thorny dead garland in the lower half (tilemap.hazardTouch reads the spike half)
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (K(tx, ty) !== 3) continue;
    const x0 = tx * T16, y0 = ty * T16;
    for (let x = 0; x < T16; x++) {
      const hh = 4 + iround(4 * fbm(seed + 55 >>> 0, x0 + x, y0, 5, 2));
      for (let y = 0; y < hh; y++) set(play, x0 + x, y0 + T16 - 1 - y, y === hh - 1 ? R.umber[3] : (x + y) % 5 === 0 ? R.rose[1] : R.umber[2], MAT.SPIKES, 3);
    }
  }
  // one-way runs
  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (K(tx, ty) !== 2) { tx++; continue; }
      const mat = map.mats[ty * w + tx]; let e = tx;
      while (K(e + 1, ty) === 2 && map.mats[ty * w + e + 1] === mat) e++;
      if (mat === MAT.FOLIAGE) lotusPads(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 7 + ty * 131);
      else if (mat !== MAT.CLOTH) slab(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 7 + ty * 131, { gold: mat === MAT.GOLD });
      tx = e + 1;
    }
  }
  void pxW; void pxH;
}

/** A broken underside: a ragged rim of chipped marble with a few gold drips and dangling roots. */
export function underside(b, x0, y, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const n = fbm(seed >>> 0, x, y, 7, 2), d = Math.max(0, iround((n - 0.42) * 12));
    for (let k = 0; k < d; k++) set(b, x, y + k, k === d - 1 ? MARBLE[1] : MARBLE[2], MAT.MARBLE, 3);
    if (r01(seed + 3, x, 0) < 0.035) { const len = 3 + Math.floor(r01(seed + 4, x, 0) * 8); for (let k = 0; k < len; k++) set(b, x, y + d + k, k === len - 1 ? R.gold[3] : R.gold[2], MAT.GOLD, 3); }
    else if (r01(seed + 5, x, 0) < 0.03) { const len = 4 + Math.floor(r01(seed + 6, x, 0) * 10); for (let k = 0; k < len; k++) set(b, x + (k > len / 2 ? 1 : 0), y + d + k, R.umber[2], MAT.FOLIAGE, 2); }
  }
}

/** Lotus pads edge-on (S3-deva #4) as a one-way row: overlapping flat pads (a lit jade top, a dark rim), buds. */
export function lotusPads(b, x0, y0, w, seed) {
  let x = x0;
  while (x < x0 + w) {
    const pw = 12 + Math.floor(r01(seed, x, 0) * 10), e = Math.min(x0 + w, x + pw);
    for (let xx = x; xx < e; xx++) {
      const end = xx === x || xx === e - 1;
      // wilting pads: a dull jade top edge, browning bodies (lit jade under the violet uplight snapped into the
      // hero's cyan band: LOCK 3.2, measured on the R5 sky-pool capture)
      const brown = fbm(seed + 4 >>> 0, xx, y0, 14, 1) > 0.45;
      set(b, xx, y0, end ? R.umber[3] : brown ? R.gold[2] : R.jade[2], MAT.FOLIAGE, 3);
      set(b, xx, y0 + 1, end ? R.umber[2] : brown ? R.umber[3] : R.jade[1], MAT.FOLIAGE, 2);
      if (!end) set(b, xx, y0 + 2, R.umber[2], MAT.FOLIAGE, 1);
    }
    if (r01(seed + 1, x, 0) < 0.5) { const bx = x + Math.floor(pw / 2); set(b, bx, y0 - 1, R.umber[3], MAT.FOLIAGE, 2); bloom(b, bx, y0 - 4, 2, r01(seed + 2, x, 0) < 0.4 ? 2 : 0, seed + x); }
    x = Math.max(x + 6, e - (r01(seed + 3, x, 0) < 0.5 ? 2 : 0) + 1);   // always advances (an overlap of 1 px could stall)
  }
}

/** One-way marble slab (S2-deva #1): 7 px edge-on, lip, a thin gold band, a chipped underside. */
export function slab(b, x0, y0, w, seed, o = {}) {
  for (let x = x0; x < x0 + w; x++) {
    const end = x === x0 || x === x0 + w - 1;
    set(b, x, y0, end ? MARBLE[4] : MARBLE[5], MAT.MARBLE, 6);
    set(b, x, y0 + 1, MARBLE[4], MAT.MARBLE, 5);
    set(b, x, y0 + 2, MARBLE[4], MAT.MARBLE, 5);
  }
  goldBand(b, x0 + 1, x0 + w - 1, y0 + 3, 3, seed, { peel: o.gold ? 0 : 0.3 });
  for (let x = x0; x < x0 + w; x++) set(b, x, y0 + 6, MARBLE[2], MAT.MARBLE, 3);
  underside(b, x0 + 2, y0 + 7, w - 4, seed + 9);
}

// ---- railings, posts ----------------------------------------------------------------------------

/**
 * A vedika railing (S2-deva #7, the stupa-style railing that replaced the balusters): square posts every
 * `span` px with a round medallion, three lens-section cross-bars between them, a coping on top.
 * Base at baseY, height h (24-40). Lit marble; plane = the buffer given (back or play).
 */
export function vedika(b, x0, x1, baseY, h, seed, o = {}) {
  const span = o.span ?? 30, m = o.m ?? MAT.MARBLE, top = baseY - h;
  const broken = o.broken ?? 0;
  for (let x = x0; x < x1; x++) {
    const rel = (x - x0) % span, post = rel < 6;
    const cell = Math.floor((x - x0) / span), gone = r01(seed + 7, cell, 0) < broken;
    // coping
    if (!gone || post) { set(b, x, top, MARBLE[5], m, 6); set(b, x, top + 1, MARBLE[4], m, 5); set(b, x, top + 2, MARBLE[3], m, 4); }
    if (post) {
      for (let y = top + 3; y < baseY; y++) {
        const edge = rel === 0 ? 5 : rel === 5 ? 3 : 4;
        set(b, x, y, at(MARBLE, edge), m, 5);
      }
      // medallion
      const my = top + Math.round(h * 0.38), dx = rel - 2.5;
      for (let y = -2; y <= 2; y++) if (dx * dx + y * y <= 5.5) set(b, x, my + y, dx * dx + y * y > 2.5 ? MARBLE[3] : MARBLE[5], m, 6);
    } else if (!gone) {
      for (let k = 0; k < 3; k++) {
        const by = top + 5 + Math.round(((h - 9) * (k + 0.5)) / 3);
        set(b, x, by - 1, MARBLE[5], m, 4); set(b, x, by, MARBLE[4], m, 4); set(b, x, by + 1, MARBLE[3], m, 3);
      }
    }
    set(b, x, baseY - 1, MARBLE[3], m, 3);
  }
}

/**
 * A lotus-finial post (S1-terrace pillars at x 100 / 270): a square marble shaft with a sunk panel, a
 * stepped capital and a lotus bud finial; gold ring at the neck. (x = left edge, baseY = foot, h = height).
 */
export function post(b, x, baseY, h, seed, o = {}) {
  const w = o.w ?? 12, m = o.m ?? MAT.MARBLE, top = baseY - h;
  for (let y = top + 10; y < baseY; y++) for (let xx = 0; xx < w; xx++) {
    let t = xx === 0 ? 5 : xx === w - 1 ? 3 : 4;
    if (xx >= 3 && xx <= w - 4 && y > top + 18 && y < baseY - 12) t = xx === 3 ? 3 : xx === w - 4 ? 5 : 4;   // sunk panel
    if (y >= baseY - 4) t = y === baseY - 4 ? 5 : 3;                                                         // plinth
    set(b, x + xx, y, at(MARBLE, t), m, 5);
  }
  // capital: two steps wider than the shaft, a gold ring under it
  for (let y = top + 6; y < top + 10; y++) for (let xx = -1; xx <= w; xx++) set(b, x + xx, y, y === top + 6 ? MARBLE[5] : y === top + 9 ? R.gold[2] : MARBLE[4], y === top + 9 ? MAT.GOLD : m, 6);
  // lotus bud: petals fanning up
  const cx = x + w / 2 - 0.5;
  for (let y = 0; y < 7; y++) for (let xx = -4; xx <= 4; xx++) {
    const hw = y < 3 ? 4 - y * 0.3 : 3.2 - (y - 3) * 0.8;
    if (Math.abs(xx) > hw) continue;
    const petal = (Math.abs(xx) + y) % 3 === 0;
    set(b, iround(cx + xx), top + 5 - y, petal ? MARBLE[3] : xx < 0 ? MARBLE[5] : MARBLE[4], m, 6);
  }
  if (o.leaf) goldLeaf(b, x, top, x + w, baseY, seed + 5, { k: 0.72 });
}

// ---- trees, flowers ----------------------------------------------------------------------------

/**
 * A wilting wisteria tree (S1-terrace trees at x 0-80 and 540-620): a twisting umber trunk that leans
 * `dir`, a drooping crown of dark rose / lilac masses, long hanging racemes, browning petals at its foot.
 * (x = trunk foot, baseY = ground line). Painted on the BACK plane (lit, FOLIAGE wrap lighting).
 */
export function tree(b, x, baseY, seed, o = {}) {
  const h = o.h ?? 120, cw = o.w ?? 110, dir = o.dir ?? 1, s0 = seed >>> 0;
  // trunk: a quadratic lean, tapering 7 -> 3 px, with one branch fork
  const topX = x + dir * Math.round(h * 0.22), topY = baseY - h;
  for (let y = baseY; y > topY + 12; y--) {
    const t = (baseY - y) / h, cx = x + (topX - x) * t * t + Math.sin(t * 6 + (s0 & 7)) * 2;
    const hw = 5.2 - t * 3 + (t < 0.08 ? (0.08 - t) * 40 : 0);
    // bleached, wilting bark (LOCK 6.4: a trunk stands right behind the play band, so it stays >= 2 value bands
    // above the hero's ink cloak): silver-lilac with an umber seam on the shade side, a lit ivory edge
    for (let xx = -Math.ceil(hw); xx <= hw; xx++) {
      const seam = fbm(s0 + 13, cx + xx, y * 0.3, 6, 1) > 0.7;
      set(b, iround(cx + xx), y, xx < -hw * 0.45 ? R.ivory[3] : xx > hw * 0.45 ? R.slil[2] : seam ? R.umber[4] : R.slil[3], MAT.WOOD, 4 + (hw - Math.abs(xx)));
    }
    if (t > 0.5 && t < 0.56) for (let k = 0; k < 18; k++) set(b, iround(cx - dir * k), y - Math.round(k * 0.7), k < 4 ? R.slil[3] : R.slil[2], MAT.WOOD, 3);
  }
  // crown: a drooping dome of overlapping clumps (centres on an arc), shaded by height in the dome
  const clumps = 7 + Math.floor(cw / 22), crown = new Map();
  for (let k = 0; k < clumps; k++) {
    const u = (k + 0.5) / clumps - 0.5, inner = k % 3 === 1;
    const ccx = topX + u * cw * (inner ? 0.55 : 0.92), ccy = topY + 10 + (1 - Math.cos(u * Math.PI)) * cw * 0.2 + (inner ? -cw * 0.12 : 0) + (r01(s0 + 1, k, 0) - 0.5) * 8;
    const rx = 15 + r01(s0 + 2, k, 0) * 9, ry = 15 + r01(s0 + 3, k, 0) * 9;
    for (let y = -ry; y <= ry; y++) for (let xx = -rx; xx <= rx; xx++) {
      const d = (xx * xx) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1 + (fbm(s0 + 4, ccx + xx, ccy + y, 5, 2) - 0.5) * 0.6) continue;
      const px = iround(ccx + xx), py = iround(ccy + y), key = py * 65536 + px;
      if (!crown.has(key)) crown.set(key, [px, py]);
    }
  }
  let cTop = Infinity, cBot = -Infinity;
  for (const [, py] of crown.values()) { cTop = Math.min(cTop, py); cBot = Math.max(cBot, py); }
  const bottomAt = new Map();
  for (const [px, py] of crown.values()) {
    const t = (py - cTop) / Math.max(1, cBot - cTop), n = fbm(s0 + 5, px, py, 8, 2);
    // backlit dome: lit rose rim on the top and on the sun side, rose body, lilac shade toward the bottom
    let c = t > 0.6 ? (n > 0.62 ? R.rose[1] : R.lilac[1]) : n > 0.64 ? R.rose[2] : n < 0.42 ? R.lilac[1] : R.lilac[2];
    const edgeUp = !crown.has((py - 2) * 65536 + px), edgeSun = !crown.has(py * 65536 + px + dir * -2) && t < 0.6;
    if (edgeUp && n > 0.35) c = n > 0.55 ? R.rose[3] : R.lilac[3]; else if (edgeSun) c = R.lilac[3];
    if (t < 0.3 && n > 0.7) c = R.rose[2];
    set(b, px, py, c, MAT.FOLIAGE, 6 + (1 - t) * 3);
    if (!bottomAt.has(px) || bottomAt.get(px) < py) bottomAt.set(px, py);
  }
  // racemes: a curtain hanging from the crown's lower edge
  for (const [rx, ry] of bottomAt) {
    if (r01(s0 + 6, rx, 0) > 0.26) continue;
    const len = 8 + Math.floor(r01(s0 + 8, rx, 0) * (o.long ?? 30)), wl = r01(s0 + 9, rx, 0), wilt = wl < 0.25 ? 2 : wl < 0.7 ? 1 : 0;
    raceme(b, rx, ry - 2, len, wilt, s0 + 10 + rx, { h: 5 });
  }
  // fallen petals at the foot
  for (let k = 0; k < 26; k++) {
    const px = iround(x + (r01(s0 + 11, k, 0) - 0.5) * cw * 1.2), wilt = r01(s0 + 12, k, 0) < 0.5 ? 2 : 0;
    set(b, px, baseY - 1, wilt === 2 ? R.umber[3] : R.rose[2], MAT.FOLIAGE, 2); if (k & 1) set(b, px + 1, baseY - 1, R.rose[1], MAT.FOLIAGE, 2);
  }
}

/** A sagging static garland (back plane) between two points: rose and lilac clusters on a dark cord. */
export function garland(b, x0, y0, x1, y1, sag, seed, o = {}) {
  const n = Math.max(2, Math.ceil(Math.abs(x1 - x0))), every = o.every ?? 7, s0 = seed >>> 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = iround(x0 + (x1 - x0) * t), y = iround(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
    set(b, x, y, R.umber[2], MAT.ROPE, 4);
    if (i % every === 0 && i > 0 && i < n) {
      const wilt = r01(s0, i, 0) < (o.wilt ?? 0.35) ? 2 : r01(s0, i, 1) < 0.5 ? 1 : 0;
      bloom(b, x, y + 1, 2 + (r01(s0, i, 2) < 0.3 ? 1 : 0), wilt, s0 + i);
      if (r01(s0, i, 3) < 0.35) raceme(b, x + 1, y + 3, 4 + Math.floor(r01(s0, i, 4) * 6), wilt === 2 ? 2 : 1, s0 + i * 3, { h: 4 });
    }
  }
}

// ---- lamps, windows, planters ------------------------------------------------------------------------

/**
 * A halo lamp stand (S1-throne lamps at x 100 / 150 / 550): a slim gold pole on a lotus foot, a lotus cup
 * with an emissive flame and a thin gold halo ring around it. Returns the flame position (the light).
 */
export function lamp(b, x, baseY, h, seed, o = {}) {
  const top = baseY - h;
  for (let y = top + 8; y < baseY; y++) { set(b, x, y, R.gold[3], MAT.GOLD, 4); set(b, x + 1, y, R.gold[1], MAT.GOLD, 3); }
  for (let xx = -3; xx <= 4; xx++) { set(b, x + xx, baseY - 1, xx < 0 ? R.gold[3] : R.gold[2], MAT.GOLD, 4); if (Math.abs(xx - 0.5) < 3) set(b, x + xx, baseY - 2, R.gold[3], MAT.GOLD, 4); }
  for (let k = 0; k < 3; k++) set(b, x - 1 + k, top + 22 + k * 0, R.gold[2], MAT.GOLD, 4);   // a knot on the pole
  // lotus cup
  for (let y = 0; y < 4; y++) for (let xx = -3 + y; xx <= 4 - y; xx++) set(b, x + xx, top + 8 - y + 3, y === 0 ? R.gold[2] : (xx + y) % 2 ? R.gold[3] : R.gold[4], MAT.GOLD, 5);
  // flame (emissive)
  const fx = x, fy = top + 6;
  for (let y = 0; y < 5; y++) for (let xx = -1; xx <= 1; xx++) {
    if (y > 2 && xx !== 0) continue;
    set(b, fx + xx + (y > 3 ? 1 : 0), fy - y + 3, y === 0 || xx !== 0 ? R.gold[3] : R.gold[4], MAT.LAMP, 6, 110);
  }
  // halo ring (gold, thin, broken at the bottom): emissive 1 px
  if (o.halo !== false) {
    const rr = o.ring ?? 8;
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      if (Math.sin(ang) > 0.82) continue;
      set(b, iround(fx + Math.cos(ang) * rr), iround(fy + 1 + Math.sin(ang) * rr), R.gold[3], MAT.GLYPH, 5, 120);
    }
  }
  return { x: fx, y: fy };
}

/**
 * A pierced lotus window (S2-deva #9): a gold frame, a marble border, and a marble lattice of lotus petals
 * fanning up from a seed pod at the bottom (a central petal and three pairs; never a wheel of spokes: the
 * 8-spoke wheel is the dharmachakra, D10), gold light behind (emissive, kept off white: LOCK 3.5).
 */
export function lotusWindow(b, x0, y0, w, h, seed) {
  const ox = x0 + w / 2, oy = y0 + h * 0.86, petals = [[0, 0.74, 0.15], [0.55, 0.64, 0.13], [-0.55, 0.64, 0.13], [1.05, 0.5, 0.11], [-1.05, 0.5, 0.11], [1.45, 0.34, 0.08], [-1.45, 0.34, 0.08]];
  const inPetal = (x, y, [ang, L, W], grow = 0) => {
    const dx = (x - ox) / w, dy = (oy - y) / h, ca = Math.cos(ang), sa = Math.sin(ang);
    const a = dx * sa + dy * ca, c = dx * ca - dy * sa;                       // along / across the petal
    if (a < -grow || a > L + grow) return false;
    const t = Math.max(0, a) / L, half = W * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.75) * (1 - t * 0.35) + grow;
    return Math.abs(c) <= half;
  };
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const fx = Math.min(x - x0, x0 + w - 1 - x), fy = Math.min(y - y0, y0 + h - 1 - y);
    if (fx < 3 || fy < 3) { set(b, x, y, fx === 0 || fy === 0 ? R.gold[2] : (fx === 1 || fy === 1) ? R.gold[3] : (fx + fy + x) % 5 === 0 ? R.gold[4] : R.gold[3], MAT.GOLD, 5); continue; }
    if (fx < 5 || fy < 5) { set(b, x, y, fx === 4 || fy === 4 ? MARBLE[3] : MARBLE[5], MAT.MARBLE, 5); continue; }   // marble border
    let inside = false, edge = false;
    for (const p of petals) if (inPetal(x, y, p)) { inside = true; if (!inPetal(x - 2, y, p) || !inPetal(x + 2, y, p) || !inPetal(x, y - 2, p) || !inPetal(x, y + 2, p) || !inPetal(x - 1, y - 1, p) || !inPetal(x + 1, y - 1, p)) edge = true; }
    const pod = Math.hypot((x - ox) / w, (y - oy) / h) < 0.1, podEdge = Math.abs(Math.hypot((x - ox) / w, (y - oy) / h) - 0.1) < 0.03;
    const bar = Math.abs(y - (y0 + h - 7)) < 1.2;
    if (edge || podEdge || bar) set(b, x, y, y > oy - 2 ? MARBLE[4] : MARBLE[5], MAT.MARBLE, 6);
    else if (pod) set(b, x, y, R.gold[3], MAT.LAMP, 0, 70);
    else if (inside) { const k = (oy - y) / h; set(b, x, y, k > 0.5 ? R.gold[4] : R.gold[3], MAT.LAMP, 0, 80); }
    else set(b, x, y, (oy - y) / h > 0.62 ? R.gold[2] : R.gold[3], MAT.LAMP, 0, 45);
  }
  return { x: iround(ox), y: iround(y0 + h / 2) };
}

/** A lotus planter (S3 #5): a marble bowl with carved petals, a wilting sapling of rose blossom. */
export function planter(b, cx, baseY, seed, o = {}) {
  const w = o.w ?? 26, hh = o.h ?? 14, s0 = seed >>> 0;
  for (let y = 0; y < hh; y++) {
    const t = y / hh, hw = w / 2 * (0.62 + 0.38 * Math.sin(t * Math.PI * 0.9 + 0.2));
    for (let x = -Math.round(hw); x <= hw; x++) {
      const petal = ((x + 40) % 6 === 0 && y > 3) || (y === 4);
      const c = petal ? MARBLE[3] : x < -hw * 0.4 ? MARBLE[5] : x > hw * 0.55 ? MARBLE[3] : MARBLE[4];
      set(b, iround(cx + x), baseY - 1 - y, y === hh - 1 ? MARBLE[5] : c, MAT.MARBLE, 5 + (hw - Math.abs(x)) * 0.2);
    }
  }
  // sapling
  const th = o.tree ?? 26;
  for (let y = 0; y < th; y++) set(b, iround(cx + Math.sin(y * 0.25) * 2), baseY - hh - y, y > th * 0.6 ? R.umber[2] : R.umber[3], MAT.WOOD, 4);
  for (let k = 0; k < 7; k++) bloom(b, cx + (r01(s0, k, 0) - 0.5) * 22, baseY - hh - th + 2 + r01(s0, k, 1) * 10, 2 + (k & 1), r01(s0, k, 2) < 0.35 ? 2 : 0, s0 + k);
  for (let k = 0; k < 4; k++) raceme(b, iround(cx - 8 + k * 6), baseY - hh - th + 10, 4 + (k * 3) % 7, k === 2 ? 2 : 0, s0 + 40 + k, { h: 4 });
}

/**
 * A fallen crowned head (S3 #1 / #2) lying on the floor: the sleeping king's face (far.js kingFace) in lit
 * marble with a gilt crown and a wilting garland, tipped onto its side; `cracked` adds gold-seamed cracks
 * (S3 #2). (cx, baseY) = where it rests; r = face half-height (12-30).
 */
export function head(b, cx, baseY, r, seed, o = {}) {
  const s0 = seed >>> 0, tilt = o.tilt ?? -0.42, cy = baseY - Math.round(r * 1.2);
  const K = { d: MARBLE[4], b: MARBLE[5], l: MARBLE[5], hl: MARBLE[6], f: MARBLE[2], cd: R.gold[1], cb: R.gold[2], cl: R.gold[3], chl: R.gold[4], jewel: R.rose[2], g1: R.rose[2], g2: R.lilac[3], wide: 0.82 };
  kingFace(cx, cy, r, tilt, K, -1, s0, (x, y, c, part) => {
    if (y >= baseY) return;
    const m = part === 2 ? MAT.GOLD : part === 3 ? MAT.FOLIAGE : MAT.MARBLE;
    set(b, x, y, c, m, 4 + (part === 2 ? 2 : 0));
  });
  if (o.cracked) for (let k = 0; k < 3; k++) {
    let x = cx + (r01(s0 + 5, k, 0) - 0.5) * r, y = cy - r * 0.7;
    for (let i = 0; i < r * 1.6; i++) {
      x += (r01(s0 + 6, k, i) - 0.5) * 2.2; y += 1;
      if (b.materialAt(iround(x), iround(y)) === MAT.MARBLE) set(b, iround(x), iround(y), i % 3 ? R.gold[2] : MARBLE[1], MAT.GOLD, 2);
    }
  }
}

/** A silk canopy (S3 #3) on two gold poles: a rose swag that the hero bounces on (cloth one-way row). */
export function canopy(b, x0, y0, w, baseY, seed, o = {}) {
  const sag = o.sag ?? 6, s0 = seed >>> 0;
  for (const px of [x0, x0 + w - 2]) {
    for (let y = y0 - 4; y < baseY; y++) { set(b, px, y, R.gold[3], MAT.GOLD, 4); set(b, px + 1, y, R.gold[1], MAT.GOLD, 3); }
    for (let k = 0; k < 4; k++) set(b, px + (k === 3 ? 0 : k === 0 ? 0 : 1) - (k === 1 ? 1 : 0), y0 - 5 - k, R.gold[k > 1 ? 4 : 3], MAT.GOLD, 5);
  }
  for (let x = x0 + 2; x < x0 + w - 2; x++) {
    const t = (x - x0) / w, dip = Math.round(sag * Math.sin(t * Math.PI));
    const fold = Math.sin((x - x0) * 0.55) > 0.4;
    for (let y = y0; y < y0 + 4 + dip; y++) set(b, x, y, y === y0 ? R.rose[3] : fold ? R.rose[1] : y > y0 + 2 + dip ? R.rose[1] : R.rose[2], MAT.CLOTH, 3);
    if (x % 9 === 0) for (let k = 0; k < 3; k++) set(b, x, y0 + 4 + dip + k, R.gold[k === 2 ? 3 : 2], MAT.GOLD, 2);   // tassels
  }
  // side drapes
  for (const [px, d] of [[x0 + 2, 1], [x0 + w - 3, -1]]) for (let y = y0; y < y0 + 22; y++) for (let k = 0; k < 3 - Math.floor((y - y0) / 9); k++) set(b, px + d * k, y, k === 0 ? R.rose[1] : R.rose[2], MAT.CLOTH, 3);
  void s0;
}

/** A nectar table (S3 #8): marble top on carved feet, three gold bowls; the nectar glows (emissive). */
export function nectarTable(b, x0, baseY, w, seed) {
  const top = baseY - 14, s0 = seed >>> 0, glows = [];
  for (let x = x0; x < x0 + w; x++) { set(b, x, top, MARBLE[5], MAT.MARBLE, 6); set(b, x, top + 1, MARBLE[4], MAT.MARBLE, 5); set(b, x, top + 2, MARBLE[3], MAT.MARBLE, 4); }
  for (const fx of [x0 + 3, x0 + w - 7]) for (let y = top + 3; y < baseY; y++) for (let k = 0; k < 4; k++) set(b, fx + k, y, k === 0 ? MARBLE[5] : k === 3 ? MARBLE[2] : MARBLE[4], MAT.MARBLE, 5);
  const n = Math.max(2, Math.floor(w / 18));
  for (let i = 0; i < n; i++) {
    const cx = x0 + Math.round(((i + 0.5) * w) / n), bw = 4 + (i & 1);
    for (let y = 0; y < 4; y++) for (let x = -bw + y; x <= bw - y; x++) set(b, cx + x, top - 1 - (3 - y), y === 3 ? R.gold[2] : x < 0 ? R.gold[4] : R.gold[3], MAT.GOLD, 5);
    for (let x = -bw + 1; x < bw; x++) set(b, cx + x, top - 5, r01(s0, i, x) < 0.5 ? R.haze[3] : R.gold[4], MAT.LAMP, 6, 170);
    glows.push({ x: cx, y: top - 6 });
  }
  return glows;
}

// ---- water ----------------------------------------------------------------------------------------

/**
 * A sky pool (S2-deva #3, S1-throne mirror strip): from `y` (the surface line) down to y1, a WATER body
 * (wilt_lilac, darkening with depth, kept calm: the renderer mirrors the sky into it), a broken bright
 * surface line, sparse ripple dashes, and lotus pads edge-on (S3 #4: a thin jade line with a rose bud).
 * Returns pad positions. Small self-light (`e`) keeps the body at its painted value.
 */
export function pool(b, x0, x1, y, y1, seed, o = {}) {
  const s0 = seed >>> 0, e = o.e ?? 50, pads = [];
  for (let x = x0; x < x1; x++) for (let yy = y; yy < y1; yy++) {
    if (b.covered(x, yy) && b.materialAt(x, yy) !== MAT.WATER) continue;
    const d = yy - y + Math.round((fbm(s0 + 8, x, yy * 5, 60, 2) - 0.5) * 6);
    const c = d < 2 ? R.lilac[3] : d < 10 ? R.lilac[2] : d < 26 ? R.lilac[1] : R.lilac[0];
    b.set(x, yy, c, MAT.WATER, 0, e, 0, 0);
  }
  for (let x = x0; x < x1; x++) if (fbm(s0 + 9, x, 0, 9, 2) > 0.45) b.set(x, y, fbm(s0 + 9, x, 0, 9, 2) > 0.62 ? R.haze[1] : R.lilac[4], MAT.WATER, 0, e, 0, 0);
  for (let k = 0; k < Math.round((x1 - x0) / 9); k++) {
    const yy = y + 3 + Math.floor(r01(s0 + 10, k, 0) ** 1.6 * Math.max(1, y1 - y - 5)), xs = x0 + Math.floor(r01(s0 + 11, k, 0) * (x1 - x0)), len = 4 + Math.floor(r01(s0 + 12, k, 0) * 16);
    for (let x = xs; x < Math.min(x1, xs + len); x++) if (b.materialAt(x, yy) === MAT.WATER) b.set(x, yy, yy - y < 12 ? R.lilac[3] : R.lilac[2], MAT.WATER, 0, e, 0, 0);
  }
  const np = o.pads ?? Math.round((x1 - x0) / 46);
  for (let k = 0; k < np; k++) {
    const px = x0 + 10 + Math.floor(r01(s0 + 13, k, 0) * Math.max(1, x1 - x0 - 30)), pw = 10 + Math.floor(r01(s0 + 14, k, 0) * 10);
    for (let x = px; x < px + pw; x++) { set(b, x, y - 1, x === px || x === px + pw - 1 ? R.umber[3] : (x & 3) ? R.gold[2] : R.jade[2], MAT.FOLIAGE, 2); set(b, x, y, R.umber[2], MAT.FOLIAGE, 1); }
    if (k % 2 === 0) { const bx = px + Math.floor(pw / 2); bloom(b, bx, y - 4, 2, r01(s0 + 15, k, 0) < 0.4 ? 2 : 0, s0 + k); set(b, bx, y - 2, R.umber[3], MAT.FOLIAGE, 2); }
    pads.push({ x: px + pw / 2, y });
  }
  return pads;
}

// ---- wall pieces, gates, bells, beds -------------------------------------------------------------

/** A marble wall mass (back plane) with peeling gold leaf; one tone, the edges chipped, never a whole wall. */
export function wallMass(b, x0, y0, w, h, seed, o = {}) {
  const t0 = o.tone ?? 4;
  marble(b, x0, y0, x0 + w, y0 + h, (x, y) => {
    const top = y0 + (o.ragTop ? Math.round(fbm(seed + 1 >>> 0, x, 0, 12, 2) * o.ragTop) : 0);
    return y >= top;
  }, (x, y) => t0 - (y > y0 + h - 18 ? 1 : 0) + (x - x0 < 2 ? 1 : 0) - (x0 + w - 1 - x < 2 ? 1 : 0), seed, { m: o.m ?? MAT.BACKWALL, bw: 32, bh: 16 });
  if (o.leaf !== false) goldLeaf(b, x0, y0, x0 + w, y0 + h, seed + 3, { k: o.leafK ?? 0.7, m: o.m ?? MAT.BACKWALL });
}

/**
 * A deva-palace gate (repaint of S1-gate-of-dusk's arch per D10): two square marble posts with gold capitals,
 * a lintel beam with a gold band, and a two-tier upswept roof with curled eaves and a lotus finial.
 * (x0 = left edge, baseY = foot, w = outer width, h = post height). Painted on `b` (back or play).
 */
export function gate(b, x0, baseY, w, h, seed, o = {}) {
  const pw = o.pw ?? 14, m = o.m ?? MAT.MARBLE;
  post(b, x0, baseY, h, seed, { w: pw, m, leaf: true });
  post(b, x0 + w - pw, baseY, h, seed + 1, { w: pw, m, leaf: true });
  const ly = baseY - h - 2;
  for (let y = ly; y < ly + 10; y++) for (let x = x0 - 6; x < x0 + w + 6; x++) set(b, x, y, y === ly ? MARBLE[5] : y < ly + 3 ? MARBLE[4] : MARBLE[3], m, 6);
  goldBand(b, x0 - 4, x0 + w + 4, ly + 3, 5, seed + 2, { peel: 0.1 });
  // roofs: thin sweeping tile layers with upturned eaves, a dark eave underside with brackets (S1-throne
  // pavilions), a lit ridge; two tiers, the upper one over a short marble drum
  let rw = Math.round(w / 2) + 20, ry = ly;
  const cx = x0 + w / 2;
  for (let t = 0; t < 2; t++) {
    const rh = Math.max(8, Math.round(rw * 0.26));
    for (let x = -rw; x <= rw; x++) {
      const u = Math.abs(x) / rw, curl = Math.round(u ** 4 * rh * 0.9);
      const top = ry - Math.round(rh * (1 - u * u) * 0.85) - curl, bot = ry - curl + 1;
      const thick = Math.max(2, Math.round(4 - u * 2));
      for (let y = top; y <= bot; y++) {
        const d = y - top;
        let c, mm = MAT.GOLD;
        if (d === 0) c = R.gold[4];
        else if (d < thick) c = ((x + 64) % 5 === 0) ? R.gold[2] : x < 0 ? R.gold[3] : R.gold[2];
        else if (y >= bot - 1) { c = (x + 64) % 6 < 2 ? R.gold[1] : R.umber[2]; mm = MAT.WOOD; }   // eave underside with bracket ends
        else { c = (x + 64) % 5 === 0 ? R.gold[1] : R.gold[2]; }
        set(b, iround(cx + x), y, c, mm, 6 + d * 0.2);
      }
      if (u > 0.95) for (let k = 0; k < 3; k++) set(b, iround(cx + x), ry - curl - rh * 0.05 - k - 1, R.gold[3], MAT.GOLD, 6);   // eave tip ornament
    }
    // the dark gap under the eave line (the shade the roof casts on the posts / drum)
    for (let x = -Math.round(rw * 0.8); x <= rw * 0.8; x++) for (let k = 2; k < 5; k++) if (b.materialAt(iround(cx + x), ry + k) !== MAT.GOLD) set(b, iround(cx + x), ry + k, k < 4 ? R.umber[2] : R.umber[3], MAT.WOOD, 3);
    if (t === 0) for (let y = ry - rh - 12; y < ry - Math.round(rh * 0.7); y++) for (let x = -Math.round(rw * 0.42); x <= rw * 0.42; x++) set(b, iround(cx + x), y, (x + 64) % 9 === 0 ? MARBLE[3] : x < -rw * 0.3 ? MARBLE[5] : MARBLE[4], m, 5);
    ry -= rh + 12; rw = Math.round(rw * 0.62);
  }
  for (let k = 0; k < 9; k++) set(b, iround(cx), ry + 6 - k, k > 6 ? R.gold[4] : R.gold[3], MAT.GOLD, 6);
  bloom(b, cx, ry - 4, 2, 0, seed + 9);
}

/** A gilt bell on a beam (the Bell Tower): a flared bronze-gold body, a lit band, a dark mouth. */
export function bell(b, cx, topY, r, seed) {
  for (let x = -r - 10; x <= r + 10; x++) { set(b, cx + x, topY - 4, MARBLE[5], MAT.MARBLE, 6); set(b, cx + x, topY - 3, MARBLE[4], MAT.MARBLE, 5); set(b, cx + x, topY - 2, MARBLE[3], MAT.MARBLE, 4); }
  for (let y = 0; y < r * 2.2; y++) {
    const t = y / (r * 2.2), hw = r * (0.45 + 0.55 * t ** 1.6) + (t > 0.9 ? 2 : 0);
    for (let x = -Math.round(hw); x <= hw; x++) {
      let c = x < -hw * 0.45 ? R.gold[3] : x > hw * 0.5 ? R.gold[1] : R.gold[2];
      if (Math.abs(y - r * 1.2) < 1.5) c = R.gold[3];
      if (y > r * 2.2 - 2) c = R.gold[1];
      set(b, cx + x, topY + y, c, MAT.GOLD, 5 + (hw - Math.abs(x)) * 0.3);
    }
  }
  void seed;
}

/** A low daybed under a rose canopy (the Sleeping Chamber). */
export function bed(b, x0, baseY, w, seed) {
  const top = baseY - 12;
  for (let x = x0; x < x0 + w; x++) for (let y = top; y < baseY; y++) set(b, x, y, y === top ? MARBLE[5] : y < top + 3 ? R.rose[2] : y > baseY - 3 ? MARBLE[2] : MARBLE[4], y < top + 3 && y > top ? MAT.CLOTH : MAT.MARBLE, 5);
  for (let k = 0; k < 3; k++) for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) if ((x - 5) ** 2 / 25 + (y - 2.5) ** 2 / 6 <= 1) set(b, x0 + 6 + k * 13 + x, top - 4 + y, y < 2 ? R.rose[3] : R.rose[2], MAT.CLOTH, 6);
  canopy(b, x0 - 4, top - 54, w + 8, baseY, seed + 3, { sag: 8 });
}

// ---- foreground ------------------------------------------------------------------------------------

/**
 * The near-black frame on FG (parallax 1.3, layer px): drapery swags and hanging wisteria from the top
 * corners (S1-throne curtains, S1-terrace vines), urns, leaves and broken railing at the bottom. Two tones
 * (wilt_lilac 0 / decay_umber 1), unlit, no outline. `band`: { top, bottom } max depths in px; `keep`:
 * [x0, x1] layer-x ranges left empty.
 * @param {{ swags?: { x: number, w: number, d: number }[], vines?: { x: number, len: number }[], urns?: { x: number, s: number, kind?: string }[], leaves?: { x: number, w: number, d: number }[], bottomY: number }} o
 */
export function paintFg(fg, seed, o) {
  const D0 = R.umber[0], D1 = R.lilac[0], M = MAT.FG_SILHOUETTE, s0 = seed >>> 0;   // the realm's darkest ink, a lilac edge
  const put = (x, y, c) => { if (fg.inside(x, y)) fg.set(x, y, c, M, 0, 0); };
  const top0 = o.topY ?? 0;
  for (const s of o.swags ?? []) {
    // a heavy curtain swag: a deep sag between x and x + w, folds as vertical streaks, tassels hanging
    for (let x = s.x; x < s.x + s.w; x++) {
      const t = (x - s.x) / s.w, depth = Math.round(s.d * (0.35 + 0.65 * Math.sin(t * Math.PI) ** 0.7) + (s.side ? (s.side < 0 ? (1 - t) : t) * s.d * 1.4 : 0));
      for (let y = top0; y < top0 + depth; y++) put(x, y, Math.sin(x * 0.4) > 0.6 && y < top0 + depth - 2 ? D1 : D0);
      if ((x - s.x) % 23 === 11) for (let k = 0; k < 10; k++) put(x + (k > 6 ? 0 : 0), top0 + depth + k, k > 6 ? D1 : D0);
    }
  }
  for (const v of o.vines ?? []) {
    let x = v.x;
    for (let y = top0; y < top0 + v.len; y++) {
      x += Math.round(Math.sin((y + v.x) * 0.15) * 0.6);
      put(x, y, D0); if (y % 5 === 0) { put(x - 1, y, D0); put(x + 1, y + 1, D0); }
      if (y % 11 === 4 && y > top0 + 6) for (let k = 0; k < 6; k++) { put(x - 2 + (k & 1), y + k, D0); put(x - 1, y + k, D0); put(x + 1, y + k, D1); }
    }
  }
  for (const br of o.branches ?? []) {
    // an overhanging bough along the top edge: a leafy mass thinning inward, a gnarled limb under it,
    // drooping leaf clumps and hanging strands (S1-terrace top edge)
    const n = br.len, dir = br.dir ?? 1, th0 = br.th ?? 10, y0 = top0 + (br.y ?? 0), drop = (br.drop ?? 0.12) * n;
    for (let i = 0; i < n; i++) {
      const t = i / n, x = br.x + dir * i;
      const yl0 = y0 + drop * t * t + Math.sin(t * 7 + (br.x & 7)) * 2, massT = Math.max(0, Math.round(th0 * (1 - t) ** 0.8 + (fbm(s0 + 26, x, 0, 9, 2) - 0.5) * 8)), yl = Math.max(yl0, top0 + massT * 0.85 - 1);
      const mass = Math.max(0, Math.round(th0 * (1 - t) ** 0.8 + (fbm(s0 + 26, x, 0, 9, 2) - 0.5) * 8));
      for (let y = 0; y < top0 + mass * 0.85; y++) put(x, y, D0);
      const yb = top0 + mass * 0.85;
      const lt = Math.max(1, Math.round(4 * (1 - t) + 1));
      for (let k = 0; k < lt; k++) put(x, iround(yl) + k, k === 0 ? D1 : D0);
      if (i % 11 === 5) {
        const rx = 7 + Math.floor(r01(s0 + 21, br.x, i) * 8 * (1 - t * 0.5)), ry = 4 + Math.floor(r01(s0 + 22, br.x, i) * 4);
        for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) if ((xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) <= 1 + (r01(s0 + 23, xx + i, yy) - 0.5) * 0.5) put(x + xx, iround(yl + 4 + yy), yy < -ry / 2 ? D1 : D0);
      }
      if (i % 6 === 2 && r01(s0 + 24, br.x, i) < 0.75) {
        const len = 6 + Math.floor(r01(s0 + 25, br.x, i) * (br.hang ?? 34) * (1 - t * 0.6));
        for (let k = 0; k < len; k++) { const hx = iround(x + Math.sin(k * 0.3 + i) * 0.7); put(hx, iround(yl) + 2 + k, D0); if (k % 6 === 3) { put(hx - 1, iround(yl) + 2 + k, D0); put(hx + 1, iround(yl) + 3 + k, D0); } }
      }
    }
  }
  for (const pl of o.pillars ?? []) {
    // a lacquered pillar seen up close at the frame edge: a dark shaft, bracket blocks every 180 px, vines
    for (let y = 0; y < fg.h; y++) for (let x = pl.x; x < pl.x + pl.w; x++) {
      const bracket = (y % 180) < 14 && x >= pl.x - 4;
      put(x, y, x === pl.x + (pl.side < 0 ? pl.w - 1 : 0) ? D1 : D0);
      if (bracket) for (let k = 1; k <= 5; k++) put(pl.side < 0 ? pl.x + pl.w - 1 + k : pl.x - k, y, D0);
    }
    for (let k = 0; k < Math.round(fg.h / (pl.clumps ?? 70)); k++) {   // leaf clumps on the inner face
      const cy = Math.floor(r01(s0 + 33, pl.x, k) * fg.h), rx = 6 + Math.floor(r01(s0 + 34, pl.x, k) * 5), ry = 8 + Math.floor(r01(s0 + 35, pl.x, k) * 10);
      const ccx = pl.side < 0 ? pl.x + pl.w : pl.x - 1;
      for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) if ((xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) <= 1) put(ccx + xx, cy + yy, yy < -ry / 2 ? D1 : D0);
    }
    for (let k = 0; k < Math.round(fg.h / 90); k++) {
      const y0 = Math.floor(r01(s0 + 31, pl.x, k) * fg.h), len = 20 + Math.floor(r01(s0 + 32, pl.x, k) * 60);
      const vx = pl.side < 0 ? pl.x + pl.w + 1 : pl.x - 2;
      for (let i = 0; i < len; i++) { put(vx + Math.round(Math.sin((i + k * 7) * 0.2) * 1.5), y0 + i, D0); if (i % 7 === 3) put(vx + (pl.side < 0 ? 1 : -1) * 2, y0 + i, D0); }
    }
  }
  const by = o.bottomY;
  for (const l of o.leaves ?? []) {
    // a clump of broad leaves rising from the bottom edge
    for (let k = 0; k < Math.round(l.w / 8); k++) {
      const lx = l.x + k * 8 + Math.floor(r01(s0 + 3, l.x, k) * 4), lh = Math.round(l.d * (0.5 + r01(s0 + 4, l.x, k) * 0.6)), lean = (r01(s0 + 5, l.x, k) - 0.5) * 1.6;
      for (let y = 0; y < lh; y++) { const hw = Math.round(3 * Math.sin((y / lh) * Math.PI)); for (let x = -hw; x <= hw; x++) put(iround(lx + x + lean * y), fg.h - 1 - y, x === 0 ? D1 : D0); }
    }
  }
  for (const u of o.urns ?? []) {
    const s = u.s ?? 1, w = Math.round(22 * s), h = Math.round(30 * s), cx = u.x;
    for (let y = 0; y < h; y++) {
      const t = y / h, hw = u.kind === 'broken' && t > 0.6 ? w * 0.4 * (1 - (t - 0.6) * 1.5) : w / 2 * (t < 0.15 ? 0.55 : t > 0.8 ? 0.42 + (t - 0.8) * 1.2 : 0.55 + 0.45 * Math.sin(((t - 0.15) / 0.65) * Math.PI));
      for (let x = -Math.round(hw); x <= hw; x++) put(cx + x, fg.h - 1 - y - Math.max(0, by - fg.h + 0), Math.abs(x) > hw - 1.5 && x > 0 ? D1 : D0);
    }
  }
  // a continuous low base under the bottom band so the frame reads as one mass
  if (by !== undefined) for (let x = 0; x < fg.w; x++) {
    const lift = Math.round(fbm(s0 + 11, x, 0, 40, 2) * (o.baseLift ?? 10));
    if (lift < (o.baseMin ?? 6)) continue;
    for (let y = fg.h - lift; y < fg.h; y++) put(x, y, D0);
  }
}
