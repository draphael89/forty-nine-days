// Ford of Lamps art kit: the hub's ramps, room geometry constants and the small helpers every hub
// painter shares. DOM-free, bake time. Owner: HUB (R4).
//
// Colour rule: every colour is a step of a DESIGN_LOCK ramp (palette.js). Far planes are painted at
// their FINAL value on palette entries (UNLIT_FAR), so large surfaces snap clean instead of dithering
// through fog; depth is a choice of ramp and step (lighter, greyer with distance, LOCK 5.2).

import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, hash2, rand01 } from '../../../engine/core/rng.js';

export const R = Object.freeze({
  sky: RAMPS['hub.night_indigo'],     // #0b0c1a #141832 #22284a #363f6b #556394
  mist: RAMPS['hub.mist_silver'],     // #2a3040 #434c5e #66708a #939cb2 #c4cad8
  stone: RAMPS['hub.wet_stone'],      // #121214 #1f1e24 #302e36 #47434d #645e68
  lamp: RAMPS['hub.butter_lamp'],     // #3a1d08 #7a3c0c #c46f17 #f0a93a #ffe08a
  water: RAMPS['hub.mirror_water'],   // #05080f #0a1220 #121e33 #1c2d4a #2a4266
  maroon: RAMPS['hub.faded_maroon'],  // #1e0d12 #3a1820 #5c2a33 #85414a #b0636a
  ember: RAMPS['hub.forge_ember'],
  warm: RAMPS['hub.lamplit_stone'],   // #2a2220 #3e3029 #534137 #6f5641 #90704d (R4: the approved warm greys, steps 1-4 one unit off the preta soot / lamplit_soot hexes so no colour sits on two ramps)
  wood: RAMPS['hero.ferry_wood'],     // #24160e #43291a #6a4528 #946a42
  iron: RAMPS['hero.implement_iron'], // #22242c #3e424e #646a78 #9aa0ac
  bone: RAMPS['hero.hero_bone'],
  ink: RAMPS['hero.hero_ink'],
});

/**
 * Far-plane ramps. The far planes are painted at final values, so the hub turns the composite's
 * saturation squash off for itself (env.look.sat = 1, RENDER R4); depth is in the paint instead:
 *   SKY bands   top -> horizon: night_indigo 1, 2, then mist 0 and mist 1 (R4-fix: the lower sky leaves the indigo ramp)
 *   FD (darks)  wet_stone 0, 1, implement_iron 0, 1 (luma 18 30 36 66): low-chroma architecture
 *   mist_silver 0-4 (luma 47 75 111 157 202): haze, peaks, the Wheel's lit edges, water sheen
 * If env.look is ignored the squash only touches the three indigo sky bands (measured with
 * out/hub/snaptable.mjs: FD and mist steps survive it and snap clean).
 */
export const FD = Object.freeze([R.stone[0], R.stone[1], R.iron[0], R.iron[1]]);
// R4-fix (style-hub P5, forwarded by ENGINE-SHELL): the third band is mist_silver 0, not night_indigo 3. The sky was twice
// as saturated as the play wall (mean OKLab chroma 0.056 against 0.026); the far planes are exact palette steps, so only
// a repaint can pull it toward the mist.
export const SKY = Object.freeze([R.sky[1], R.sky[2], R.mist[0], R.mist[1]]);

/** The only world material with the UNLIT flag today (contract request: MAT.SKY). Far planes use it. */
export const UNLIT_FAR = MAT.FG_SILHOUETTE;

// ---- room geometry (px unless noted). hub_room.js builds its tile grid from the same numbers. ----
export const G = Object.freeze({
  W: 88, H: 34, PXW: 88 * 16, PXH: 34 * 16,
  FLOOR: 30 * 16,          // walkway top (world y 480). R4-fix: the Shore is on the same level (the one-tile kerb at x 224
                           // stopped a player holding Right dead, fresh-observer); it is wet flagstones under a film now
  WATER_Y: 492,            // mirror-water surface line (under the quay's 12 px face)
  SHORE_X1: 14 * 16,       // the Shore of Waking ends, the dry quay starts
  CLO_X0: 21 * 16, CLO_X1: 45 * 16,    // Lamp Cloister niche wall
  DECK: 23 * 16,           // cloister gallery deck (one-way)
  ROOF: 18 * 16,           // gallery roof line
  COURT_X0: 46 * 16, COURT_X1: 76 * 16,
  GATE_X0: 78 * 16,        // Descent Gate structure
  // Smithy Under the Stair (R4-fix, style-hub C3 / X1): six one-way treads rising to the gate wall, then along the wall
  // the mask rows, Kaal at his anvil, the forge (64 px, 28 px mouth) and the Descent arch with the waterfall in it
  STAIR_C0: 72, STAIR_N: 6,                      // tread i: tile column 72 + i, top at FLOOR - 16 * (i + 1)
  RACK_X: 1196, KAAL_X: 1288, ANVIL_X: 1304, FORGE_X: 1344, FORGE_W: 56, FORGE_H: 64, ARCH_X: 88 * 16 - 22,
  // pennant strings (world px): Shore ruin -> cloister eave, cloister roof -> gate tower
  STRINGS: Object.freeze([Object.freeze([150, 376, 322, 262, 12]), Object.freeze([520, 246, 1264, 236, 16])]),
  // the two mood-shot framings (camera top-left)
  CAM_SHORE: Object.freeze({ x: 40, y: 184 }), CAM_COURT: Object.freeze({ x: 768, y: 184 }),
  // parallax (WORLD_BIBLE §10: sky 0.1, far 0.25, mid 0.5)
  K0: 0.1, K1: 0.25, K2: 0.5, KFG: 1.3,
  // the Wheel (FAR1 layer space): 6 spokes, 12 rim segments (D10)
  WHEEL_R: 110, WHEEL_SPOKES: 6, WHEEL_SEGS: 12,   // R4-fix (style-hub D2): 220 px across (was 264: it crowded the moon)
});

export const clampi = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const at = (ramp, i) => ramp[clampi(i | 0, 0, ramp.length - 1)];

/** Clustered tone step (-1, 0, +1) from thresholded low-frequency noise: patches, never flecks. */
export function patch(seed, x, y, scale = 9, hi = 0.64, lo = 0.36) {
  const n = fbm(seed, x, y, scale, 2, 0.5);
  return n > hi ? 1 : n < lo ? -1 : 0;
}

/** Deterministic 0..1 for an id pair (seed art by id + position, never list order). */
export const r01 = (seed, a, b = 0) => rand01(seed, a, b);
export const h2 = (seed, a) => hash2(seed, a);

/** Fill a rect of `buf` with a flat spec via set(). */
export function box(buf, x, y, w, h, c, m, hgt = 0, e = 0) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) buf.set(xx, yy, c, m, hgt, e);
}

/**
 * A sagging rope / cable: 1 px line through a parabola between two points (catenary stand-in).
 * @param {(x: number, y: number, t: number) => void} plot
 */
export function catenary(x0, y0, x1, y1, sag, plot) {
  const n = Math.max(2, Math.abs(x1 - x0) | 0);
  let py = -1e9, pxx = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
    if (py > -1e8 && y !== py) { const s = y > py ? 1 : -1; for (let yy = py + s; yy !== y && Math.abs(yy - y) < 64; yy += s) plot(pxx, yy, t); }
    plot(x, y, t); py = y; pxx = x;
  }
}
/** y of the same parabola at parameter t. */
export const catY = (y0, y1, sag, t) => y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);

/** 4 x 4 ordered Bayer threshold (0..1) at a layer position: world-anchored dither bands (LOCK 1.5). */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
