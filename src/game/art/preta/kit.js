// Hungry Lanterns art kit (realm I, preta): ramps, the parallax contract of preta rooms, and the small
// painters every preta piece shares (skulls, skull piles, wood grain, masonry masses). DOM-free, bake
// time only. Owner: PRETA environment (R4).
//
// Colour rule: every colour is a step of a DESIGN_LOCK ramp (palette.js). Far planes are painted at
// their FINAL value on palette entries with an unlit material (UNLIT_FAR), so large surfaces snap
// clean instead of dithering through fog; depth is a choice of ramp step per plane (lighter and
// greyer with distance, LOCK 5.2). Lit planes (back, play, front) are painted as large calm masses
// on ONE ramp per material with clustered +-1 steps, never per-pixel flecks (LOCK 1.4).
// No outlines on environment art (LOCK 2.2); cyan is the hero's (LOCK 3.2): nothing here uses it.

import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, rand01 } from '../../../engine/core/rng.js';

export const R = Object.freeze({
  soot: RAMPS['preta.soot'],                // #0e0b0a #1b1513 #2b211d #3d2f28 #524036
  bone: RAMPS['preta.bone_ochre'],          // #3b2f20 #5e4b31 #8a7148 #b79e6c #e0cfa0
  verm: RAMPS['preta.lantern_vermilion'],   // #3d0a08 #7a1610 #c0321a #f2662b #ffb070
  smoke: RAMPS['preta.incense_smoke'],      // #1a2326 #2b3a3d #455a5b #6b827f #9fb3ab
  rust: RAMPS['preta.rust_copper'],         // #2a140c #4f2616 #7d4124 #a8643a #d29458
  moss: RAMPS['preta.grave_moss'],          // #141a10 #222c18 #344223 #4c5e30 #6d7f43
  silver: RAMPS['preta.mirage_silver'],     // #161c28 #26304a #3e4c6e #66749a #a2acc8
  haze: RAMPS['preta.haze_teal'],           // #222f32 #374a4c #566e6d #84998f (R4: the steps between incense_smoke's)
  ferry: RAMPS['hero.ferry_wood'],          // #24160e #43291a #6a4528 #946a42
  iron: RAMPS['hero.implement_iron'],       // #22242c #3e424e #646a78 #9aa0ac
  // Soot-stained timber: joint, shade, body, light. A NEUTRAL brown built from soot + bone steps, so it
  // takes the colour of whatever lights it (vermilion lanterns: orange; the grate: grey-teal). The
  // saturated ferry_wood ramp turned blood red under lantern light.
  lamplit: RAMPS['preta.lamplit_soot'],     // #6e5540 #8f6f4c (R4: the warm-grey lit steps above soot; approved R3 fixer proposal)
  wood: Object.freeze([RAMPS['preta.soot'][1], RAMPS['preta.soot'][3], RAMPS['preta.soot'][4], RAMPS['preta.lamplit_soot'][0]]),
  // The nine teal steps of the far planes, dark -> light (incense_smoke interleaved with haze_teal).
  teal: Object.freeze([RAMPS['preta.incense_smoke'][0], RAMPS['preta.haze_teal'][0], RAMPS['preta.incense_smoke'][1], RAMPS['preta.haze_teal'][1],
    RAMPS['preta.incense_smoke'][2], RAMPS['preta.haze_teal'][2], RAMPS['preta.incense_smoke'][3], RAMPS['preta.haze_teal'][3], RAMPS['preta.incense_smoke'][4]]),
});

/** The only world material with the UNLIT flag today (HUB's R4 contract request asks for MAT.SKY). */
export const UNLIT_FAR = MAT.FG_SILHOUETTE;

/** Parallax of every preta room (WORLD_BIBLE §10: sky 0.1, far 0.25, mid 0.5, foreground 1.3). */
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

// ---- skulls ------------------------------------------------------------------------------------

/**
 * @typedef {{ d: number, s: number, b: number, l: number }} SkullTones  socket, shade, base, light (0xRRGGBB)
 */

/**
 * One skull, seen front-on or three-quarter, cranium radius `r` (3..12 px). Authored as three flat
 * tone masses plus dark sockets (LOCK 1.4), no outline. Lit versions get a round height bulge.
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} buf
 * @param {number} cx @param {number} cy cranium centre @param {number} r
 * @param {SkullTones} T
 * @param {{ m?: number, h?: number, e?: number, turn?: number, jaw?: boolean, only?: (x: number, y: number) => boolean }} [o]
 *   turn: -1 looks left, 0 front, 1 right (sockets shift); jaw: false = cranium only (buried skulls)
 */
export function skull(buf, cx, cy, r, T, o = {}) {
  const m = o.m ?? MAT.BONE, h0 = o.h ?? 0, e = Math.round((o.e ?? 0) * 255), turn = o.turn ?? 0, jaw = o.jaw ?? true;
  cx = Math.round(cx); cy = Math.round(cy);
  // cranium: a dome slightly wider than tall; face: a block that tapers from the cheekbones to the chin
  const ry = r * 0.9, jh = jaw ? Math.max(2, Math.round(r * 0.62)) : 0, fy0 = Math.round(r * 0.3), fy1 = Math.round(ry) + jh;
  const fw = (y) => { const t = (y - fy0) / Math.max(1, fy1 - fy0); return r * (0.9 - 0.36 * t) - (y === fy1 ? 1 : 0); };
  const off = Math.round(turn * r * 0.22);
  const sx = r * 0.46, sy = Math.round(r * 0.24), srx = Math.max(1, r * 0.27), sry = Math.max(1, r * 0.34);
  const noseY = Math.round(r * 0.72), teethY = Math.round(ry) + Math.max(1, Math.round(jh * 0.3));
  const lit = h0 > 0;
  for (let y = -Math.ceil(ry); y <= fy1; y++) for (let x = -r; x <= r; x++) {
    const dx = x / (r + 0.35), dy = y / (ry + 0.35);
    const inCr = dx * dx + dy * dy <= 1;
    const inFace = jaw && y >= fy0 && y <= fy1 && Math.abs(x) <= fw(y);
    if (!inCr && !inFace) continue;
    const px = cx + x, py = cy + y;
    if (o.only && !o.only(px, py)) continue;
    const k = x * 0.75 + y;
    let c = k < -r * 0.55 ? T.l : (k > r * 0.95 || x > r * 0.62 || (inFace && !inCr && x > fw(y) - 1.2)) ? T.s : T.b;
    const ex = Math.abs(x - off) - sx, ey = y - sy;
    if ((ex / srx) ** 2 + (ey / sry) ** 2 <= 1 && (r < 5 || x !== off)) c = T.d;                       // eye sockets (a 1 px bridge between them)
    else if (r >= 4 && y >= noseY && y <= noseY + (r >= 6 ? 1 : 0) && Math.abs(x - off) <= (y > noseY && r >= 8 ? 1 : 0)) c = T.d;   // nose
    else if (jaw && r >= 5 && y === teethY && Math.abs(x) < fw(y) - 0.5) c = ((x + 64) & 1) ? T.d : T.l;       // teeth
    else if (jaw && r >= 6 && y === teethY - 1 && Math.abs(x) < fw(y) - 0.5) c = T.s;                 // the upper jaw line
    else if (r >= 6 && y === sy - Math.ceil(sry) - 1 && Math.abs(Math.abs(x - off) - sx) <= srx && c !== T.l) c = T.b;   // brow
    const hh = lit ? h0 + Math.sqrt(Math.max(0, 1 - dx * dx - Math.min(1, dy * dy) * 0.6)) * Math.min(6, r * 0.7) : 0;
    buf.set(px, py, c, m, hh, c === T.d ? 0 : e);
  }
}

/**
 * A mound of skulls resting on y = baseY between x0 and x1 (height up to maxH). Back rows first so
 * nearer skulls overlap them; skull sizes vary +-1 by position hash.
 * @param {SkullTones} T  @param {SkullTones} [Tback] tones of the rear rows (one step darker reads as depth)
 */
export function skullPile(buf, x0, x1, baseY, maxH, r, T, seed, o = {}) {
  const Tb = o.back ?? T, w = x1 - x0, rows = Math.max(1, Math.round(maxH / (r * 1.7)));
  const prof = o.profile ?? ((u) => Math.sin(Math.PI * clampi(u * 1000, 0, 1000) / 1000) ** 0.6);
  for (let row = rows - 1; row >= 0; row--) {
    const step = r * 2 + 1, n = Math.ceil(w / step) + 1, shift = (row & 1) * r;
    for (let i = 0; i < n; i++) {
      const sx = x0 + i * step + shift + Math.round((r01(seed + 3, i, row) - 0.5) * r * 0.8);
      const u = (sx - x0) / Math.max(1, w), top = prof(u) * maxH;
      const yy = baseY - Math.round(r * 1.5) - 1 - row * Math.round(r * 1.7) + Math.round(r01(seed + 5, i, row) * 2);
      if (baseY - yy > top + r * 0.4 || sx - r < x0 - 1 || sx + r > x1 + 1) continue;
      const rr = r + (r01(seed + 7, i, row) < 0.25 ? -1 : r01(seed + 7, i, row) > 0.85 ? 1 : 0);
      const tu = r01(seed + 9, i, row);
      skull(buf, sx, yy, Math.max(3, rr), row > 0 ? Tb : T, { ...o, turn: tu < 0.3 ? -1 : tu > 0.7 ? 1 : 0, jaw: true });
    }
  }
}

// ---- wood --------------------------------------------------------------------------------------

/**
 * A wooden member (post, beam, plank face): flat mass on the wood ramp with a lit edge, a shade
 * edge, sparse grain streaks along its axis and a few knots. `axis` 'v' or 'h'.
 * @param {{ base?: number, m?: number, h?: number, lit?: 'l'|'t'|'r'|'b', joints?: number, ramp?: number[] }} [o]
 */
export function wood(buf, x, y, w, h, axis, seed, o = {}) {
  const ramp = o.ramp ?? R.wood, base = o.base ?? 2, m = o.m ?? MAT.WOOD, hh = o.h ?? 4, joints = o.joints ?? 0;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const along = axis === 'v' ? yy : xx, across = axis === 'v' ? xx : yy, span = axis === 'v' ? w : h;
    const wx = x + xx, wy = y + yy;
    let t = base;
    // grain: long streaks, quantised across the member (never per-pixel)
    const g = fbm(seed >>> 0, axis === 'v' ? wx * 3 : wx * 0.22, axis === 'v' ? wy * 0.22 : wy * 3, 5, 2);
    if (g > 0.68) t++; else if (g < 0.3) t--;
    if (span >= 3) { if (across === 0) t = base + 1; else if (across === span - 1) t = base - 1; }
    if (joints > 0 && (along + ((seed >>> 3) % joints)) % joints === 0) t = base - 1;
    buf.set(wx, wy, at(ramp, t), m, hh - (across === span - 1 ? 1 : 0), 0);
  }
}

// ---- stone masses --------------------------------------------------------------------------------

/**
 * Soot masonry as a calm value mass: big blocks (per-block tone from a low-frequency patch, joints one
 * step darker), all on the soot ramp. `depth(x, y)` 0..1 darkens toward the interior.
 * @param {(x: number, y: number) => boolean} inside
 */
export function sootStone(buf, x0, y0, x1, y1, inside, seed, o = {}) {
  const m = o.m ?? MAT.STONE, base = o.base ?? 2, bw = o.bw ?? 26, bh = o.bh ?? 13, hh = o.h ?? 4;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!inside(x, y)) continue;
    const row = Math.floor(y / bh), off = Math.floor(r01(seed + 1, row, 0) * bw);
    const bx = Math.floor((x + off) / bw), lx = (x + off) % bw, ly = y % bh;
    const joint = lx === 0 || ly === 0;
    const big = o.flat ? 0 : fbm(seed >>> 0, bx * bw, row * bh, 140, 2) > 0.6 ? 1 : 0;      // one calm value mass, a few lighter fields
    const nud = r01(seed + 2, bx, row);
    // o.flat (R4-fix): every stone on ONE tone, variety only as a chipped lit edge per stone. Per-stone tones made
    // single stones snap to rectangular dither patches under the lanterns (style-preta, masonry)
    let t = o.flat ? base - 1 + (ly === 1 && nud > 0.4 && lx > 2 + Math.floor(nud * 7) && lx < bw - 3 ? 1 : 0) : base - 1 + big + (nud > 0.93 ? 1 : nud < 0.06 ? -1 : 0);
    if (joint) t = Math.min(t, base - 1) - 1;
    const d = o.depth ? o.depth(x, y) : 0;
    t -= d > 0.66 ? 2 : d > 0.33 ? 1 : 0;
    buf.set(x, y, at(R.soot, t), m, joint ? hh - 2 : hh + (nud > 0.6 ? 1 : 0), 0);
  }
}
