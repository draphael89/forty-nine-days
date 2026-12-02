// Naraka far planes (FAR0 0.1, FAR1 0.25, FAR2 0.5). Everything here is painted at its FINAL value on palette
// entries with an unlit material, so big surfaces snap clean (no fog mixing, no dither). Depth is a choice of
// tone per plane: lighter and greyer with distance (LOCK 5.2), the background never sharper than the play
// layer (LOCK 1.2: about one detail per 12 px). DOM-free, bake time only. Owner: NARAKA environment (R5).
//
// Hot half: warm foundry smoke lit from below by the slag (FAR0), bottle-kiln furnace towers with one glowing
// mouth each (FAR1), a brick arcade, gantries with hanging crucibles and hooks (FAR2).
// Cold half: pale lavender haze with light banks under the ice ceiling's openings (FAR0), colossal ice pillars,
// the serpent's coil and the frozen crowd, all facing away (FAR1), nearer pillars and a nearer crowd row (FAR2).

import { fbm } from '../../../engine/core/rng.js';
import { R, UNLIT_FAR, at, clampi, r01 } from './kit.js';

const M = UNLIT_FAR;
const put = (b, x, y, c) => b.set(x, y, c, M, 0, 0);

/** Tone tables per plane (d = gaps / deepest, s = shade, b = body, l = light). */
export const HOT_TONES = Object.freeze({
  // iron and ash interleave in near-equal pairs (ash1~iron2, ash2~iron3, ash3~iron4): a lit flank or foot is a FULL
  // band away from its body, on the ash top or the warm ferry steps (the slag light from below)
  far: { d: R.iron[1], s: R.iron[2], b: R.ash[2], l: R.ash[3], foot: R.ferry[3], foot2: R.ferry[2], glow: [R.ferry[2], R.molten[2], R.molten[3]] },
  mid: { d: R.iron[0], s: R.iron[1], b: R.iron[2], l: R.ash[2], foot: R.ferry[2], foot2: R.ferry[1], glow: [R.molten[2], R.molten[3], R.molten[4]] },
});
export const COLD_TONES = Object.freeze({
  far: { d: R.steel[3], s: R.frost[0], b: R.frost[1], l: R.frost[2] },
  // the mid plane is darker than far1 but greyer than the play ice (saturation drops with distance: LOCK 5.2)
  mid: { d: R.steel[1], s: R.steel[2], b: R.steel[3], l: R.frost[1] },
  crowdFar: { s: R.steel[2], b: R.frost[0], l: R.steel[3] },
  crowdMid: { s: R.steel[1], b: R.steel[2], l: R.steel[3] },
});

// ---- hot ------------------------------------------------------------------------------------------------

/**
 * FAR0 of a hot room: foundry smoke. A calm field on the iron / ash ladder, brighter in the open middle,
 * darker toward the roof; below `horizon` (layer y) the slag lights it from underneath and it turns to the
 * warm ferry browns. `glows`: [{ x, y, w, k }] lift it round far furnace mouths. Bank edges wobble with
 * low-frequency noise so the steps read as smoke, not gradient bands.
 * @param {{ glows?: { x: number, y?: number, w: number, k?: number }[], horizon?: number, dark?: { x: number, w: number }[] }} [o]
 */
export function paintSmoke(b, seed, o = {}) {
  const { w, h } = b, glows = o.glows ?? [], hz = o.horizon ?? h * 0.74, L = [R.iron[1], R.iron[2], R.iron[3], R.ash[3]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 1.25;
    // the smoke's underside over the slag: lit from below, brightest in the 70 px above the horizon (the play band's
    // backdrop, so the ink hero always has a lit haze behind it: LOCK 6.4)
    v += 1.3 * Math.exp(-(((y - hz + 26) / 44) ** 2));
    for (const g of glows) { const dx = (x - g.x) / g.w, dy = (y - (g.y ?? hz)) / (g.w * 0.9); v += (g.k ?? 1) * 1.5 * Math.exp(-(dx * dx + dy * dy) * 1.4); }
    for (const d of o.dark ?? []) { const dx = (x - d.x) / d.w; v -= 0.9 * Math.exp(-dx * dx * 1.6); }
    const n = fbm(seed >>> 0, x * 1.6, y * 0.55, 130, 2) - 0.5, n2 = fbm(seed + 7 >>> 0, x * 1.3, y * 0.7, 48, 2) - 0.5;
    v += n * 1.25 + n2 * 0.45;                                         // rising columns, never camouflage blobs
    v -= Math.max(0, 1 - y / 90) * 1.2;                               // the roof far above: darker
    const low = (y - hz + 26 * n) / 46;                                // 0 at the horizon, 1 a band below it
    if (low > 0) {
      // the smoke over the slag: warm, and brightest right at the river
      const k = Math.round(clampi(v - 0.6 + low * 1.2 + n2 * 1.6, 1, 4));
      put(b, x, y, k >= 4 ? R.ferry[3] : k === 3 ? R.ferry[2] : k === 2 ? R.iron[3] : R.iron[2]);
    } else put(b, x, y, L[clampi(Math.round(v), 0, 3)]);
  }
}

/**
 * A bottle kiln (S3-naraka-hot #3, S1-foundry-floor's towers): a brick furnace tower with a round shoulder,
 * a chimney neck and one arched glowing mouth. A silhouette in three tones with a few course lines.
 * @param {{ d: number, s: number, b: number, l: number, glow: number[] }} T
 * @param {{ mouth?: number, neck?: number, lit?: -1|1, mouthY?: number, straps?: boolean }} [o]
 */
export function kiln(b, cx, baseY, w, h, T, seed, o = {}) {
  const neck = o.neck ?? 0.24, lit = o.lit ?? -1, sh0 = 0.42, sh1 = 0.68;
  const half = (u) => { if (u < sh0) return w / 2; if (u > sh1) return (w / 2) * neck * (u > 0.97 ? 1.25 : 1); const t = (u - sh0) / (sh1 - sh0); return (w / 2) * (neck + (1 - neck) * Math.cos(t * Math.PI / 2) ** 0.8); };
  for (let yy = 0; yy < h; yy++) {
    const y = baseY - 1 - yy, u = yy / h, hw = half(u) + (fbm(seed >>> 0, yy, 0, 9, 1) - 0.5) * 1.6;
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const v = (x - cx) / Math.max(1, hw) * lit;                    // +1 = the lit flank
      let c = v > 0.72 ? T.l : v < -0.25 ? T.s : T.b;
      if ((o.uplit ?? true) && c !== T.l && T.foot) { const e = Math.round(4 * fbm(seed + 21 >>> 0, x, 0, 9, 1)); if (yy < 18 + e) c = T.foot; else if (yy < 34 + e) c = T.foot2; }   // the slag below lights its foot: two clean steps, a ragged edge
      const course = yy % 7 === 0 && fbm(seed + 3 >>> 0, x, yy, 30, 2) > 0.52;
      if (course && c !== T.l) c = c === T.b ? T.s : T.d;
      if ((o.straps ?? true) && (Math.abs(u - sh0) < 2.2 / h || Math.abs(u - sh1) < 2.2 / h)) c = T.d;     // iron straps
      put(b, x, y, c);
    }
  }
  // the mouth: an arch near the base, glowing; a warm spill on the bricks above it
  const mw = Math.round((o.mouth ?? 0.34) * w), mh = Math.round(mw * 0.95), my = baseY - Math.round(h * (o.mouthY ?? 0.07)) - 1;
  if (mw >= 5) for (let yy = -3; yy < mh + 4; yy++) for (let xx = -(mw >> 1) - 3; xx <= (mw >> 1) + 3; xx++) {
    const rx = mw / 2, top = mh - rx, dy = yy - top, inArch = yy >= 0 && Math.abs(xx) <= rx && (yy <= top || (xx * xx + dy * dy <= rx * rx));
    const ring = !inArch && yy >= -1 && Math.abs(xx) <= rx + 2 && (yy <= top || (xx * xx + dy * dy <= (rx + 2) * (rx + 2)));
    if (inArch) { const d = Math.hypot(xx / rx, (yy - mh * 0.3) / mh); put(b, cx + xx, my - yy, d < 0.45 ? T.glow[2] : d < 0.85 ? T.glow[1] : T.glow[0]); }
    else if (ring) put(b, cx + xx, my - yy, yy > top ? T.glow[0] : T.d);
  }
}

/** A row of brick piers with round arches between them and a walkway on top (the far bridge of S1-foundry-floor). */
export function arcade(b, x0, x1, topY, floorY, T, seed, o = {}) {
  const span = o.span ?? 46, pier = o.pier ?? 12, rail = o.rail ?? true;
  for (let x = x0; x < x1; x++) {
    const lx = ((x - x0) % span + span) % span, inPier = lx < pier;
    const ax = lx - pier - (span - pier) / 2, rx = (span - pier) / 2, archTop = topY + 9;
    for (let y = topY; y < floorY; y++) {
      let on = inPier || y < archTop;
      if (!on) { const dy = y - (archTop + rx); on = dy < 0 && ax * ax + dy * dy > rx * rx; }
      if (!on) continue;
      const c = y === topY ? T.l : y < topY + 3 ? T.b : inPier && lx < 2 ? T.l : inPier && lx > pier - 4 ? T.s : (y % 8 === 0 && fbm(seed >>> 0, x, y, 26, 2) > 0.5 ? T.s : T.b);
      put(b, x, y, c);
    }
    if (rail) { if (lx % 6 === 0) for (let k = 1; k <= 6; k++) put(b, x, topY - k, T.s); put(b, x, topY - 7, T.b); }
  }
}

/**
 * A gantry on the mid plane: a riveted beam with hanging chains; some end in a small crucible (a bucket
 * silhouette with a molten rim line), some in a hook. Hanging things cross the planes (LOCK 1.3).
 * @param {{ hang?: number, crucibles?: number, drop?: number }} [o]
 */
export function gantry(b, x0, x1, y, T, seed, o = {}) {
  for (let x = x0; x < x1; x++) { put(b, x, y, T.l); put(b, x, y + 1, T.b); put(b, x, y + 2, T.b); put(b, x, y + 3, T.b); put(b, x, y + 4, T.d); if ((x - x0) % 9 === 4) put(b, x, y + 2, T.l); }
  const n = o.hang ?? Math.max(2, Math.round((x1 - x0) / 46));
  for (let i = 0; i < n; i++) {
    const hx = Math.round(x0 + ((i + 0.5) / n) * (x1 - x0) + (r01(seed + 1, i, x0) - 0.5) * 20), len = Math.round((o.drop ?? 50) * (0.45 + 0.75 * r01(seed + 2, i, x0)));
    for (let k = 5; k < len; k++) put(b, hx, y + k, k % 3 === 0 ? T.l : T.d);
    const kind = r01(seed + 3, i, x0);
    if (kind < (o.crucibles ?? 0.5)) farCrucible(b, hx, y + len, T, kind < 0.2);
    else { const P = [[0, 0], [0, 1], [1, 2], [1, 3], [0, 4], [-1, 5], [-2, 4]]; for (const [dx, dy] of P) put(b, hx + dx, y + len + dy, T.d); }
  }
}

/** A small far crucible hanging from (x, y): bail, pot, molten rim. */
export function farCrucible(b, x, y, T, full = true) {
  for (let k = 0; k < 4; k++) { put(b, x - 1 - k, y + k, T.d); put(b, x + 1 + k, y + k, T.d); }
  for (let yy = 0; yy < 9; yy++) { const hw = yy < 1 ? 6 : yy > 6 ? 4 : 5; for (let xx = -hw; xx <= hw; xx++) put(b, x + xx, y + 4 + yy, yy === 0 ? (full ? T.glow[1] : T.l) : yy === 4 ? T.d : xx < -2 ? T.b : T.s); }
  if (full) { put(b, x - 2, y + 4, T.glow[2]); put(b, x, y + 4, T.glow[2]); put(b, x + 3, y + 4, T.glow[2]); }
}

/**
 * The hot mid plane (FAR2, scroll 0.5): a row of foundry fronts standing on `baseY` (layer px), 50-130 px tall,
 * about 60 % of the width with seeded gaps that show the lit smoke: brick piers with a round arch between them,
 * small bottle kilns, stacked crucibles under a gantry leg, chain-hung pots. Three flat tones, a warm lit foot
 * (the slag below), 1 detail per ~12 px (LOCK 1.2), softer than the play layer; mouths are 2-3 px glow, never lights.
 * @param {{ gapK?: number, hMin?: number, hMax?: number, skip?: [number, number][] }} [o]
 */
export function hotMidRow(b, baseY, seed, o = {}) {
  const T = HOT_TONES.mid, gapK = o.gapK ?? 0.42, hMin = o.hMin ?? 50, hMax = o.hMax ?? 130, skip = o.skip ?? [];
  const open = (x0, x1) => skip.some(([a, c]) => x1 > a && x0 < c);
  const fe = (x) => Math.round(4 * fbm(seed + 21 >>> 0, x, 0, 9, 1));
  const foot = (y, x = 0) => baseY - y < 18 + fe(x), foot2 = (x, y) => baseY - y < 34 + fe(x);
  let x = -20 + Math.floor(r01(seed, 0, 1) * 30), i = 0;
  while (x < b.w + 20) {
    const k = r01(seed + 1, i, 0), w = 40 + Math.floor(r01(seed + 2, i, 0) * 56), h = hMin + Math.floor(r01(seed + 3, i, 0) * (hMax - hMin));
    const top = baseY - h, s = (seed + i * 7919) >>> 0;
    if (!open(x, x + w)) {
      if (k < 0.42) {
        // two brick piers and a round arch between them, a parapet on top; the arch opens onto the smoke
        const pw = 10, rx = (w - 2 * pw) / 2, cx = x + w / 2, sp = top + 10 + rx;
        for (let yy = top; yy < baseY; yy++) for (let xx = x; xx < x + w; xx++) {
          const inArch = xx >= x + pw && xx < x + w - pw && (yy > sp || (xx - cx) ** 2 + (yy - sp) ** 2 < rx * rx) && yy > top + 8;
          if (inArch) continue;
          let c = yy === top ? T.l : (xx - x) < 2 ? T.l : (x + w - xx) <= 2 ? T.d : ((yy - top) % 8 === 0 && fbm(s >>> 0, xx, yy, 20, 2) > 0.5 ? T.s : T.b);
          if (foot(yy, xx) && c !== T.d) c = T.foot; else if (foot2(xx, yy) && c !== T.d) c = T.foot2;
          put(b, xx, yy, c);
        }
      } else if (k < 0.72) {
        kiln(b, x + w / 2, baseY, Math.min(w, 60), Math.min(h, 110), T, s, { mouth: 0.3, lit: k < 0.57 ? -1 : 1 });
      } else {
        // a gantry leg with crucibles stacked at its foot and one hanging from its arm
        const lx0 = x + Math.round(w * 0.6);
        for (let yy = top; yy < baseY; yy++) { put(b, lx0, yy, T.l); put(b, lx0 + 1, yy, T.b); put(b, lx0 + 2, yy, T.d); }
        for (let xx = x; xx < lx0 + 6; xx++) { put(b, xx, top, T.l); put(b, xx, top + 1, T.b); put(b, xx, top + 2, T.d); }
        farCrucible(b, x + 8, top + 3 + Math.floor(r01(s, 1, 0) * 20), T, k > 0.86);
        for (let j = 0; j < 2; j++) { const cx = lx0 - 12 - j * 16; for (let yy = 0; yy < 11; yy++) { const hw = yy < 1 ? 7 : yy > 8 ? 5 : 6; for (let xx = -hw; xx <= hw; xx++) put(b, cx + xx, baseY - 11 + yy, yy === 0 ? T.l : foot(baseY - 11 + yy) && xx < 2 ? T.foot : xx < -3 ? T.b : T.s); } }
      }
    }
    x += w + (r01(seed + 8, i, 0) < gapK ? 30 + Math.floor(r01(seed + 9, i, 0) * 50) : 2 + Math.floor(r01(seed + 9, i, 0) * 6));
    i++;
  }
}

// ---- cold -----------------------------------------------------------------------------------------------

/**
 * FAR0 of a cold room: the haze of the ice cavern. A calm field on the frost / moon-steel ladder: a pale
 * bank under each opening of the ice ceiling (`glows`: [{ x, w, k }]), darker toward the roof and the
 * corners. The brightest far value of the realm lives here (the reference's light shaft).
 */
export function paintIceHaze(b, seed, o = {}) {
  const { w, h } = b, glows = o.glows ?? [], H = R.haze;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 3.7;
    for (const g of glows) { const dx = (x - g.x + (y - h * 0.4) * (g.lean ?? 0.12)) / g.w; v += (g.k ?? 1) * 2.6 * Math.exp(-dx * dx * 1.5) * (1.1 - 0.5 * (y / h)); }
    for (const d of o.dark ?? []) { const dx = (x - d.x) / d.w; v -= 1.8 * Math.exp(-dx * dx * 1.6); }
    v += (fbm(seed >>> 0, x, y * 1.5, 140, 2) - 0.5) * 2.4;
    v -= Math.max(0, 1 - y / 70) * 1.6;
    v += Math.max(0, (y - h * 0.66) / (h * 0.34)) * 0.8;               // frost mist settles low
    const k = clampi(Math.round(v), 2, 7);
    put(b, x, y, H[k === 3 ? 4 : k === 5 ? 6 : k]);                      // even steps only (2, 4, 6, 7): frost lavender, one family
  }
}

/**
 * A colossal ice pillar (the far plane's "huge pale vertical form"): a column that flares into the roof and
 * the floor, with long vertical flow streaks, a lit flank and two or three ledge rings.
 * @param {{ d: number, s: number, b: number, l: number }} T  @param {{ lit?: -1|1, flare?: number, lean?: number }} [o]
 */
export function icePillar(b, cx, topY, baseY, w, T, seed, o = {}) {
  const h = baseY - topY, lit = o.lit ?? 1, flare = o.flare ?? 0.9;
  for (let yy = 0; yy < h; yy++) {
    const u = yy / h, y = topY + yy;
    const hw = (w / 2) * (1 + flare * (Math.max(0, 1 - u / 0.2) ** 2 + Math.max(0, (u - 0.8) / 0.2) ** 2)) + (fbm(seed >>> 0, yy * 0.6, 3, 19, 2) - 0.5) * w * 0.16;
    const c0 = cx + (o.lean ?? 0) * (u - 0.5) * h;
    for (let x = Math.round(c0 - hw); x <= Math.round(c0 + hw); x++) {
      const v = (x - c0) / Math.max(1, hw) * lit, streak = fbm(seed + 5 >>> 0, x * 2.2, yy * 0.18, 9, 2);
      let c = v > 0.62 ? T.l : v < -0.35 ? T.s : T.b;
      if (c === T.b && streak > 0.68) c = T.l; else if (c === T.b && streak < 0.3) c = T.s;
      const ring = (yy + Math.floor(fbm(seed + 9 >>> 0, x, 0, 12, 1) * 3)) % Math.max(40, Math.round(h * 0.3)) === 38;
      if (ring) c = T.d;
      put(b, x, y, c);
    }
  }
}

/**
 * The frozen crowd: rows of figures seen from behind (head, shoulders, body), "thousands, all facing away".
 * Authored as a few clusters with gaps, two shade steps and a lit shoulder line: never per-pixel speckle.
 * @param {{ s: number, b: number, l: number }} T  @param {{ rows?: number, r?: number, gap?: number, rise?: number }} [o]
 */
export function crowd(b, x0, x1, baseY, T, seed, o = {}) {
  const rows = o.rows ?? 3, r = o.r ?? 3, rise = o.rise ?? r * 2 + 1;
  for (let row = rows - 1; row >= 0; row--) {
    const step = r * 3 + 2, y0 = baseY - row * rise;
    for (let i = 0, x = x0 + (row & 1) * (step >> 1); x < x1; i++, x += step) {
      const k = r01(seed + 1, x, row);
      if (fbm(seed + 2 >>> 0, x, row * 31, 70, 2) < (o.gap ?? 0.34)) continue;      // clusters with calm gaps between them
      const hx = x + Math.round((k - 0.5) * 3), hh = r * 4 + Math.floor(r01(seed + 3, x, row) * (r + 1)), bow = r01(seed + 4, x, row) > 0.8 ? 2 : 0;
      const top = y0 - hh + bow, body = row > 0 ? T.b : T.s, back = row > 0 ? T.s : T.s;
      // head
      for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + 1) put(b, hx + xx, top + r + yy, yy < -r * 0.3 && xx < r * 0.4 && row > 0 ? T.l : body);
      // shoulders and body: a trapezoid, a lit shoulder line on the back rows
      for (let yy = 0; yy < hh - r * 2 + rise; yy++) {
        const hw = Math.min(r * 1.9, r * 0.8 + yy * 0.9);
        for (let xx = -Math.round(hw); xx <= Math.round(hw); xx++) put(b, hx + xx, top + r * 2 + yy, yy === 0 && row > 0 ? T.l : xx > hw * 0.4 ? back : body);
      }
    }
  }
}

/**
 * The Coil in the walls (WORLD_BIBLE §6.2 set piece): one turn of the serpent seen through the far ice. The body
 * tapers to a tail at one end; scale rows (staggered crescents) run along its back, belly scutes (short bars across the
 * body) along its inner edge, a lit upper rim. One step off the haze so it reads as a shape inside the ice, not as a
 * stone arch drawn on it.
 */
export function coil(b, cx, cy, rad, thick, a0, a1, T, seed) {
  const R2 = rad + thick;
  for (let y = Math.round(cy - R2); y <= Math.round(cy + R2); y++) for (let x = Math.round(cx - R2); x <= Math.round(cx + R2); x++) {
    const dx = x - cx, dy = (y - cy) * 1.15, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (a < a0 || a > a1) continue;
    const t = (a - a0) / (a1 - a0);                                   // 0 the tail .. 1 where it dives into the ice
    const th = thick * (0.35 + 0.65 * Math.min(1, t * 1.6));
    if (d < rad - th / 2 || d > rad + th / 2) continue;
    const u = (d - (rad - th / 2)) / th, along = a * rad;               // u 0 inner (belly) .. 1 outer (back)
    let c = u > 0.84 ? T.l : u < 0.22 ? T.s : T.b;
    if (u < 0.22 && ((Math.round(along) % 5) + 5) % 5 === 0) c = T.d;                           // belly scutes
    else if (u >= 0.3 && u <= 0.84) {
      const row = Math.floor(u * 4), off = (row & 1) * 4, sc = ((Math.round(along) + off) % 8 + 8) % 8;
      if (sc === 0 || (sc === 1 && ((u * 4) % 1) > 0.5)) c = T.s;                                 // crescent scale edges
    }
    put(b, x, y, c);
  }
  void seed;
}

/** A far chain or rope: a 1 px catenary with every third pixel lighter. */
export function farChain(b, x0, y0, x1, y1, sag, T) {
  const n = Math.max(1, Math.abs(x1 - x0)); let py = y0;
  for (let k = 0; k <= n; k++) {
    const u = k / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    for (let yy = Math.min(py, y); yy <= Math.max(py, y); yy++) put(b, x, yy, k % 3 === 0 ? T.b : T.d);
    py = y;
  }
}

/** A mist bank: a ragged-topped band from y0 down, tone with a lighter crest (the frozen breath of the plain). */
export function mistBank(b, y0, tone, crest, seed, amp = 16) {
  for (let x = 0; x < b.w; x++) {
    const top = Math.round(y0 - amp * fbm(seed >>> 0, x, 0, 90, 2) - 4 * fbm(seed + 1 >>> 0, x, 0, 17, 1));
    for (let y = Math.max(0, top); y < b.h; y++) put(b, x, y, y < top + 3 ? crest : tone);
  }
}
void at;
