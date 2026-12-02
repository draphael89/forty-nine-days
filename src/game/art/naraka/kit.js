// The Burning and the Freezing art kit (realm II, naraka): ramps, the parallax contract of naraka rooms and
// the painters both halves share (riveted iron plate, furnace brick, chains, hooks, catenaries, lotus ice,
// icicles, frost caps, frozen figures). DOM-free, bake time only. Owner: NARAKA environment (R5).
//
// Colour rule: every colour is a step of a DESIGN_LOCK ramp (palette.js: naraka ramps, plus the hero's
// ferry_wood and implement_iron, which sit in every realm's snap set). The naraka row is at the 96-colour cap,
// so nothing is added: warm lit iron is the light's work on iron / ash, not a new ramp.
// Far planes are painted at their FINAL value with an unlit material; lit planes are large calm masses on ONE
// ramp per material with clustered +-1 steps (LOCK 1.4). No outlines (LOCK 2.2). The ice is violet-blue,
// never cyan (LOCK 3.2); no pure black (D10): the darkest value is iron 0 / abyss_ink 0.

import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, rand01 } from '../../../engine/core/rng.js';

export const R = Object.freeze({
  iron: RAMPS['naraka.iron'],               // #0a0909 #1a1716 #2e2826 #48403b #6b5f57
  molten: RAMPS['naraka.molten'],           // #2a0602 #6a1204 #b42a06 #ea5a10 #ff9a2a #ffe07a
  ash: RAMPS['naraka.ash'],                 // #151313 #2a2625 #423c3a #605856 #8a807c
  ink: RAMPS['naraka.abyss_ink'],           // #07070f #0e0e1e #17172e #232342 #33335a
  ice: RAMPS['naraka.lotus_ice'],           // #1c2050 #2c3478 #4250a4 #6474c8 #98a6e6
  frost: RAMPS['naraka.frost_lavender'],    // #4a4868 #6e6c90 #9796b6 #c2c2da #eceaf6
  coral: RAMPS['naraka.bloodlotus_coral'],  // #2e0c18 #5a1830 #8c2a46 #c0485e #ec7c84
  steel: RAMPS['naraka.moon_steel'],        // #1a1c24 #2a2e3a #40465a #5e667e #8890a8
  ferry: RAMPS['hero.ferry_wood'],          // #24160e #43291a #6a4528 #946a42 (rust and warm smoke)
  // Warm smoke of the hot half's far planes, dark -> light: iron and ash interleaved (six steps of one family).
  smoke: Object.freeze([RAMPS['naraka.iron'][2], RAMPS['naraka.ash'][2], RAMPS['naraka.iron'][3], RAMPS['naraka.ash'][3], RAMPS['naraka.iron'][4], RAMPS['naraka.ash'][4]]),
  // Cold haze of the ice cavern's far planes, dark -> light (abyss, moon steel and frost interleaved).
  haze: Object.freeze([RAMPS['naraka.abyss_ink'][4], RAMPS['naraka.moon_steel'][2], RAMPS['naraka.frost_lavender'][0], RAMPS['naraka.moon_steel'][3],
    RAMPS['naraka.frost_lavender'][1], RAMPS['naraka.moon_steel'][4], RAMPS['naraka.frost_lavender'][2], RAMPS['naraka.frost_lavender'][3]]),
});

/** The only world material with the UNLIT flag today (MAT.SKY is an open ART request). */
export const UNLIT_FAR = MAT.FG_SILHOUETTE;
/** Parallax of every naraka room (WORLD_BIBLE §10: sky 0.1, far 0.25, mid 0.5, foreground 1.3). */
export const PARALLAX = Object.freeze([[0.1, 0.1], [0.25, 0.25], [0.5, 0.5], [1, 1], [1, 1], [1, 1], [1, 1], [1.3, 1.3]]);

export const clampi = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const at = (ramp, i) => ramp[clampi(i | 0, 0, ramp.length - 1)];
export const r01 = (seed, a, b = 0) => rand01(seed >>> 0, a | 0, b | 0);
/** Clustered tone step (-1, 0, +1) from thresholded low-frequency noise: patches, never flecks. */
export function patch(seed, x, y, scale = 10, hi = 0.64, lo = 0.36) {
  const n = fbm(seed >>> 0, x, y, scale, 2, 0.5);
  return n > hi ? 1 : n < lo ? -1 : 0;
}
/** Layer-space x that shows at screen x `sx` when the play camera is at `camX` (parallax k). */
export const layerX = (k, camX, sx) => sx + Math.floor(camX * k);

// ---- iron -------------------------------------------------------------------------------------------------

/**
 * Riveted iron plate (S2-naraka-iron #1, #5, #8): big panels on ONE tone, a dark seam with a lit bevel beside
 * it, a rivet every 8 px along each seam and a few shallow hammered dents. World-anchored, so neighbouring
 * tiles continue each other's panels.
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} b
 * @param {(x: number, y: number) => boolean} inside
 * @param {{ base?: number, m?: number, h?: number, pw?: number, ph?: number, ramp?: number[], e?: number }} [o]
 */
export function plate(b, x0, y0, x1, y1, inside, seed, o = {}) {
  const ramp = o.ramp ?? R.iron, base = o.base ?? 2, m = o.m ?? MAT.METAL, hh = o.h ?? 4, PW = o.pw ?? 44, PH = o.ph ?? 26, e = o.e ?? 0;
  for (let y = y0; y < y1; y++) {
    const row = Math.floor(y / PH), ly = y - row * PH, off = Math.floor(r01(seed + 1, row, 7) * PW);
    for (let x = x0; x < x1; x++) {
      if (!inside(x, y)) continue;
      const bx = Math.floor((x + off) / PW), lx = (x + off) - bx * PW;
      const wide = r01(seed + 2, bx, row) < 0.34;                       // this panel runs on into the next one (no seam on its right)
      const seamV = lx === 0 && !(r01(seed + 2, bx - 1, row) < 0.34), seamH = ly === 0;
      let t = base, h = hh;
      if (seamV || seamH) { t = base - 1; h = hh - 2; }
      else if ((lx === 1 && !(r01(seed + 2, bx - 1, row) < 0.34)) || ly === 1) { t = base + 1; h = hh + 1; }                 // lit bevel under / right of a seam
      else if ((ly === 4 || ly === PH - 3) && lx % 8 === 4) { t = base + 2; h = hh + 2; }                                    // rivet heads along the horizontal seams
      else if ((ly === 5 || ly === PH - 2) && lx % 8 === 4) { t = base - 1; }                                                // their shadow
      else if (lx === 4 && ly % 8 === 2 && ly > 6 && ly < PH - 5 && !(r01(seed + 2, bx - 1, row) < 0.34)) { t = base + 2; h = hh + 2; }
      else {
        const dent = fbm(seed + 5 >>> 0, x, y, 17, 2);
        if (dent > 0.7) { t = base + 1; } else if (dent < 0.22) { t = base - 1; h = hh - 1; }
      }
      void wide;
      b.set(x, y, at(ramp, t), m, h, e);
    }
  }
}

/**
 * Furnace brick (S2-naraka-iron #4, #6): soot courses as a calm value mass. Bricks 14 x 7, joints one step
 * darker, groups of bricks one step off (low-frequency, never per brick), a chipped lit top edge on some.
 * `cracks`: hot cracks run along the joints as emissive molten veins (S2 #6), following `crackAt`.
 * @param {(x: number, y: number) => boolean} inside
 * @param {{ base?: number, m?: number, h?: number, ramp?: number[], hot?: (x: number, y: number) => number, bw?: number, bh?: number }} [o]
 *   hot(x, y) 0..1: how close the brick is to fire (lifts the joints to molten)
 */
export function brick(b, x0, y0, x1, y1, inside, seed, o = {}) {
  const ramp = o.ramp ?? R.ash, base = o.base ?? 1, m = o.m ?? MAT.BRICK, hh = o.h ?? 4, BW = o.bw ?? 14, BH = o.bh ?? 7;
  for (let y = y0; y < y1; y++) {
    const row = Math.floor(y / BH), ly = y - row * BH, off = (row & 1) * (BW >> 1) + Math.floor(r01(seed + 1, row, 3) * 3);
    for (let x = x0; x < x1; x++) {
      if (!inside(x, y)) continue;
      const bx = Math.floor((x + off) / BW), lx = (x + off) - bx * BW, id = r01(seed + 2, bx, row);
      const joint = lx === 0 || ly === 0;
      const grp = fbm(seed + 3 >>> 0, bx * BW, row * BH * 2, 70, 2);
      let t = base + (grp > 0.63 ? 1 : grp < 0.3 ? -1 : 0), h = hh + (id > 0.7 ? 1 : 0), e = 0, c = -1;
      if (joint) {
        t = Math.min(t, base) - 1; h = hh - 2;
        const k = o.hot ? o.hot(x, y) : 0;
        if (k > 0) {
          // a vein: joints light up where a wandering mask passes (never the whole lattice)
          const vein = fbm(seed + 9 >>> 0, x * 0.9, y * 0.9, 21, 2);
          const on = Math.abs(vein - 0.5) < 0.035 + 0.05 * k;
          if (on) { const s = k > 0.7 ? 4 : k > 0.4 ? 3 : 2; c = R.molten[s]; e = 110 + s * 22; }
        }
      } else if (ly === 1 && id > 0.55 && lx > 2 && lx < BW - 2 - Math.floor(id * 5)) t++;      // chipped lit edge
      else if (id < 0.07) t--;
      b.set(x, y, c >= 0 ? c : at(ramp, t), c >= 0 ? MAT.SLAG : m, h, e);
    }
  }
}

/**
 * A hanging chain, 3 px wide: an oval link seen face-on (4 rows) then one seen edge-on (2 rows).
 * @param {{ l: number, d: number }} T light / dark tone  @param {{ m?: number, h?: number, hook?: boolean, ring?: boolean }} [o]
 */
export function chain(b, x, y0, y1, T, o = {}) {
  const m = o.m ?? MAT.FIXTURE, h = o.h ?? 3;
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) % 6;
    if (k === 0 || k === 3) { b.set(x, y, T.l, m, h, 0); }
    else if (k === 1 || k === 2) { b.set(x - 1, y, T.l, m, h, 0); b.set(x + 1, y, T.d, m, h, 0); }
    else b.set(x, y, T.d, m, h, 0);
  }
  if (o.hook) hook(b, x, y1, T, o);
  if (o.ring) { for (let k = 0; k < 5; k++) { b.set(x - 2, y1 + k, T.l, m, h, 0); b.set(x + 2, y1 + k, T.d, m, h, 0); } for (let k = -1; k <= 1; k++) { b.set(x + k, y1 - 1 + 0, T.l, m, h, 0); b.set(x + k, y1 + 5, T.d, m, h, 0); } }
}

/** A meat hook, 5 x 8, hanging from (x, y). */
export function hook(b, x, y, T, o = {}) {
  const m = o.m ?? MAT.FIXTURE, h = o.h ?? 3;
  const P = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [0, 6], [-1, 7], [-2, 7], [-3, 6], [-3, 5]];
  for (const [dx, dy] of P) b.set(x + dx, y + dy, dy > 4 ? T.d : T.l, m, h, 0);
}

/**
 * A 1 px catenary from (x0, y0) to (x1, y1) sagging `sag` px. `link`: every 3rd pixel one tone lighter (a
 * chain seen from afar); `every`: hang a short end with a hook every n px.
 */
export function catenary(b, x0, y0, x1, y1, sag, T, o = {}) {
  const m = o.m ?? MAT.FIXTURE, h = o.h ?? 2, n = Math.max(1, Math.abs(x1 - x0));
  let py = y0;
  for (let k = 0; k <= n; k++) {
    const u = k / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    const lo = Math.min(py, y), hi = Math.max(py, y);
    for (let yy = lo; yy <= hi; yy++) b.set(x, yy, o.link && k % 3 === 0 ? T.l : T.d, m, h, 0);
    if (o.thick) b.set(x, y + 1, T.d, m, h, 0);
    if (o.every && k % o.every === (o.every >> 1) && k > 4 && k < n - 4) {
      const len = 5 + Math.floor(r01((o.seed ?? 1) + 3, x, y0) * (o.drop ?? 10));
      for (let d = 1; d <= len; d++) b.set(x, y + d, d % 3 === 0 ? T.l : T.d, m, h, 0);
      if (r01((o.seed ?? 1) + 4, x, y0) > 0.4) hook(b, x, y + len + 1, T, { m, h });
    }
    py = y;
  }
}

// ---- ice ----------------------------------------------------------------------------------------------------

/**
 * Lotus ice (S2-naraka-ice #5, S3-naraka-cold #5): a translucent violet-blue mass in flat diagonal facets.
 * Three calm steps: the body, wide darker shards where a facet turns away, and a few long 1-2 px glints that
 * all lean the same way. Cracks are dark hairlines. No per-pixel sparkle.
 * @param {(x: number, y: number) => boolean} inside
 * @param {{ base?: number, m?: number, h?: number, ramp?: number[], e?: number, glint?: boolean, dark?: (x: number, y: number) => number }} [o]
 */
export function ice(b, x0, y0, x1, y1, inside, seed, o = {}) {
  const ramp = o.ramp ?? R.ice, base = o.base ?? 1, m = o.m ?? MAT.ICE, hh = o.h ?? 4, e = o.e ?? 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!inside(x, y)) continue;
    // facets: bands along the diagonal x + y, broken into shards by a second diagonal
    const d1 = x + y * 0.8, d2 = x * 0.55 - y;
    const f1 = fbm(seed >>> 0, d1, d2 * 0.25, 46, 2), f2 = fbm(seed + 11 >>> 0, d1 * 0.3, d2, 64, 2);
    const hi = o.calm ? 0.7 : 0.62, lo = o.calm ? 0.27 : 0.36;              // calm: big back-plane masses keep fewer, larger facets (LOCK 1.4)
    let t = base + (f1 > hi ? 1 : f1 < lo ? -1 : 0);
    if (f2 > 0.7) t = Math.max(t, base + 1);
    let h = hh + (f1 > 0.62 ? 1 : 0);
    if (o.glint !== false) {
      const gl = ((Math.round(d1) % 53) + 53) % 53, gk = r01(seed + 21, Math.floor(d1 / 53), Math.floor(d2 / 37));
      const run = ((Math.round(d2) % 37) + 37) % 37;
      if (gl === 0 && gk > 0.45 && run > 6 && run < 6 + 14 * gk) { t = base + 2; h = hh + 2; }
    }
    // cracks: hairlines where a low-frequency field crosses a level
    const cr = fbm(seed + 31 >>> 0, x * 0.6, y * 1.0, 64, 2);
    if (o.cracks !== false && Math.abs(cr - 0.5) < 0.006) { t = base - 1; h = hh - 2; }
    if (o.dark) t -= Math.round(o.dark(x, y) * 2);
    b.set(x, y, at(ramp, t), m, h, e);
  }
}

/**
 * Icicles hanging from yAt(x) between x0 and x1: tapered spikes of varied length with a lit left edge and a
 * pale tip, in clusters with gaps (S2-naraka-ice #8, S3-naraka-cold #4).
 * @param {{ l: number, b: number, d: number }} T  @param {{ max?: number, m?: number, h?: number, density?: number }} [o]
 */
export function icicles(b, x0, x1, yAt, seed, T, o = {}) {
  const max = o.max ?? 22, m = o.m ?? MAT.ICE, hh = o.h ?? 4, dens = o.density ?? 0.75;
  let x = x0;
  while (x < x1) {
    const k = r01(seed + 1, x, 0), w = 2 + Math.floor(k * 4), env = fbm(seed + 2 >>> 0, x, 0, 60, 2);
    if (r01(seed + 3, x, 1) > dens || x + w > x1) { x += 2 + Math.floor(k * 5); continue; }
    const len = Math.max(3, Math.round(max * (0.2 + 0.8 * r01(seed + 4, x, 2) ** 1.6) * (0.5 + env)));
    for (let dy = 0; dy < len; dy++) {
      const t = dy / len, half = (w / 2) * (1 - t) ** 0.8, cx = x + w / 2, yb = Math.round(typeof yAt === 'function' ? yAt(Math.round(cx)) : yAt);
      for (let xx = Math.floor(cx - half); xx <= Math.floor(cx + half - 0.01); xx++) {
        const c = dy > len - 3 ? T.l : xx === Math.floor(cx - half) ? T.l : xx === Math.floor(cx + half - 0.01) && w > 2 ? T.d : T.b;
        b.set(xx, yb + dy, c, m, hh - (dy > len - 3 ? 1 : 0), 0);
      }
    }
    x += w + (r01(seed + 5, x, 3) > 0.6 ? 3 : 0);
  }
}

/**
 * A frost cap along a top edge: 2-5 px of frost_lavender with rounded bumps, a shade line under it and short
 * drips over the face (S2-naraka-ice #1, #2, #7). Returns nothing; paints over what is there.
 */
export function frostCap(b, x0, x1, y, seed, o = {}) {
  const m = o.m ?? MAT.ICE, max = o.max ?? 4, hh = o.h ?? 6, F = o.ramp ?? R.frost;
  for (let x = x0; x < x1; x++) {
    const n = fbm(seed >>> 0, x, y, 13, 2), th = 1 + Math.round(max * n);
    const up = n > 0.62 ? 1 : 0;                                      // bumps rise a pixel over the collision line (D9: painters hide the grid)
    // the top step is frost 2: under the cold key and bloom a frost-3 cap reached #ffffff (LOCK 3.5)
    for (let k = -up; k < th; k++) b.set(x, y + k, k <= 0 ? F[2] : k === th - 1 ? F[0] : F[1], m, hh, 0);
    const dk = r01(seed + 7, x, y);
    if (dk > 0.86 && o.drips !== false) { const len = 2 + Math.floor((dk - 0.86) * 60); for (let k = 0; k < len; k++) b.set(x, y + th + k, k > len - 2 ? F[1] : F[2], m, hh - 1, 0); }
  }
}

/**
 * A sinner frozen in the ice (S2-naraka-ice #6, S3-naraka-cold #5): a dark figure curled or standing, its skin
 * split like petals; the cracks glow coral (the cold half's only warmth besides the braziers). Authored as two
 * flat tones plus the crack lines; `e` is the cracks' emissive (the signature effect mixes the figure layer in
 * at about 30%: the figure itself is one step off the ice around it, the cracks carry it).
 * @param {{ body: number, shade: number, crack: number, glow: number }} T
 * @param {{ pose?: 'curl'|'stand'|'kneel', s?: number, m?: number, e?: number, flip?: boolean, cracks?: number, h?: number }} [o]
 */
export function figure(b, cx, cy, T, seed, o = {}) {
  const s = o.s ?? 1, m = o.m ?? MAT.ICE, e = o.e ?? 120, pose = o.pose ?? 'curl', f = o.flip ? -1 : 1, hh = o.h ?? 3;
  const put = (x, y, c, em = 0) => b.set(Math.round(cx + x * f * s), Math.round(cy + y * s), c, em ? MAT.GLYPH : m, hh, em);
  const blob = (x0, y0, rx, ry, c) => { for (let y = -Math.ceil(ry * s); y <= Math.ceil(ry * s); y++) for (let x = -Math.ceil(rx * s); x <= Math.ceil(rx * s); x++) if ((x / (rx * s)) ** 2 + (y / (ry * s)) ** 2 <= 1) b.set(Math.round(cx + x0 * f * s) + x, Math.round(cy + y0 * s) + y, x * f < -rx * s * 0.3 ? T.body : c, m, hh, 0); };
  const limb = (x0, y0, x1, y1, w, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * s) + 1; for (let k = 0; k <= n; k++) { const u = k / n; blob(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, w, w, c); } };
  if (pose === 'curl') {
    // curled on its side: back as an arc, head tucked to the knees
    limb(-6, -7, -8, 2, 3.2, T.shade); limb(-8, 2, -3, 8, 3.4, T.shade);          // back
    limb(-3, 8, 5, 5, 2.6, T.shade); limb(5, 5, 3, -2, 2.2, T.shade);              // thigh, shin
    blob(-1, -9, 3.2, 3.4, T.shade);                                                 // head
    limb(-3, -4, 3, -1, 1.6, T.shade);                                               // arm round the knees
  } else if (pose === 'kneel') {
    blob(0, -15, 3, 3.4, T.shade); limb(0, -11, -1, -1, 3.4, T.shade); limb(-1, -1, 5, 1, 2.6, T.shade); limb(5, 1, 0, 6, 2.2, T.shade);
    limb(-2, -9, 4, -6, 1.5, T.shade); limb(-3, 0, -5, 6, 2.2, T.shade);
  } else if (pose === 'splay') {
    // spread-eagle in a pillar (S1-ice-plain): arms up and out, legs apart, the head bowed
    blob(0, -15, 3, 3.4, T.shade); limb(0, -11, 0, 2, 3.3, T.shade); limb(0, 2, -6, 14, 2.2, T.shade); limb(0, 2, 6, 14, 2.2, T.shade);
    limb(-2, -9, -11, -18, 1.6, T.shade); limb(2, -9, 11, -18, 1.6, T.shade);
  } else {
    blob(0, -20, 3, 3.6, T.shade); limb(0, -16, 0, -4, 3.6, T.shade); limb(-1, -4, -2, 10, 2.2, T.shade); limb(1, -4, 2, 10, 2.2, T.shade);
    limb(-3, -14, -5, -3, 1.5, T.shade); limb(3, -14, 5, -4, 1.5, T.shade);
  }
  // petal cracks: a few lines radiating from the chest, each 1 px, glowing; brighter at the root
  const n = o.cracks ?? 5, ox = pose === 'curl' ? -3 : 0, oy = pose === 'stand' ? -10 : pose === 'kneel' ? -6 : pose === 'splay' ? -6 : 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + r01(seed + 3, i, 0) * 0.9, len = (7 + r01(seed + 4, i, 1) * 9) * s;
    let x = ox, y = oy, ang = a;
    for (let k = 0; k < len; k++) {
      ang += (r01(seed + 5, i, k) - 0.5) * 0.7;
      x += Math.cos(ang) / s; y += Math.sin(ang) / s;
      const root = k < len * 0.45;
      put(x, y, root ? T.glow : T.crack, root ? e : Math.round(e * 0.55));
      if (k === Math.floor(len * 0.5) && r01(seed + 6, i, 2) > 0.5) { let bx = x, by = y; const ba = ang + (r01(seed + 7, i, 3) > 0.5 ? 0.9 : -0.9); for (let j = 0; j < 4; j++) { bx += Math.cos(ba) / s; by += Math.sin(ba) / s; put(bx, by, T.crack, Math.round(e * 0.5)); } }
    }
  }
}
