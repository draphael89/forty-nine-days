// The Coil Chamber: the Divided Coil's arena (day 32), a locked 40 x 23 boss room. Room format v1 + the R4 room
// hooks. Owner: NARAKA enemy + boss builder (R5). DOM-free, deterministic (room seed + positions).
//
// WORLD_BIBLE §6.2: "the left half is a hot foundry and the right half black ice, with braziers on two ledges".
// No S1 mood shot exists for this room; the two halves answer the realm's two mood shots: the left
// refs/locked/S1-foundry-floor_game.png (warm smoke lit from below behind dark brick and iron, a furnace mouth as
// the warm key, a crucible pouring), the right refs/locked/S1-ice-plain_game.png (pale lavender haze, colossal ice
// pillars, the frozen crowd facing away, sinners in the ice with coral cracks, icicles, a brazier as the only warm
// light). The Coil itself swims in the ice behind the play layer (it is drawn by its own view, veiled).
//
// Value design: the brightest things are low and warm on the left (furnace mouth, the slag under the grate), high and
// cool on the right (the ice ceiling's opening and the haze bank under it); the back architecture leaves gaps so the
// far planes show between the furnace stack and the ice walls; the near-black frame hangs from both top corners.
//
// Painters come from the naraka environment kit (src/game/art/naraka/{kit,far,hot,fg}.js, NARAKA environment R5),
// called with their documented signatures; this file only composes them, adds the braziers and the ice walls the
// coil moves in, and runs the phase-driven light (runtime below).
//
// Phase light (boss:phase): P1 the furnace and the braziers as they are; P2 the foundry flares (the furnace burns
// hotter, a red wash rises from the slag); P3 the room goes dark (furnace and braziers dim): the coil's own molten
// eye, whose radius grows each phase, is the light the fight is read by.

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { chunkDescriptors } from '../../../engine/world/bake.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, UNLIT_FAR, PARALLAX, plate, ice, icicles, frostCap, figure, r01 } from '../../art/naraka/kit.js';
import { HOT_TONES, COLD_TONES, paintSmoke, kiln, gantry, paintIceHaze, icePillar, crowd, coil } from '../../art/naraka/far.js';
import { brickWall, furnace, crucible, hangChain, grateDeck, plateFloor } from '../../art/naraka/hot.js';
import { paintHotFg, paintColdFg } from '../../art/naraka/fg.js';
import { ARENA as A } from './data.js';

const W = 40, H = 23, PX_W = W * 16, PX_H = H * 16;
const iround = Math.round;

// ---- tiles ---------------------------------------------------------------------------------------------------
const rows = [];
for (let y = 0; y < H; y++) {
  let s = '';
  for (let x = 0; x < W; x++) {
    let c = '.';
    const hot = x < W / 2;
    if (y >= 19) c = hot ? '#' : '%';                                        // the floor
    else if (y <= 1) c = hot ? '#' : '%';                                    // the ceiling
    else if ((x === 0 || x === W - 1) && y < 16) c = x === 0 ? '#' : '%';    // the side walls (doors open rows 16-18)
    else if (y === 13 && x >= 2 && x <= 8) c = '=';                          // the hot ledge
    else if (y === 13 && x >= 31 && x <= 37) c = '-';                        // the cold ledge
    s += c;
  }
  rows.push(s);
}

// ---- bake ------------------------------------------------------------------------------------------------------

const ICE_FIG = Object.freeze({ body: R.ice[1], shade: R.ice[0], crack: R.coral[2], glow: R.coral[4] });
const BRAZIER_LIGHT = Object.freeze({ color: 0xff9a2a, radius: 96, intensity: 0.9, z: 26 });   // DESIGN_LOCK naraka brazier

/** a brazier on a ledge: an iron tripod and basket with banked coals (S3-naraka-cold #1, an iron tripod not a basket on the floor) */
function brazier(b, cx, floorY) {
  const m = MAT.FIXTURE;
  for (let k = 0; k < 10; k++) { b.set(cx - 5 + (k >> 1), floorY - 1 - k, R.iron[2], m, 5, 0); b.set(cx + 5 - (k >> 1), floorY - 1 - k, R.iron[1], m, 5, 0); }
  for (let k = 0; k < 9; k++) b.set(cx, floorY - 1 - k, R.iron[2], m, 6, 0);
  for (let x = -7; x <= 7; x++) {
    const bowl = Math.abs(x) <= 6 - 0 ? 1 : 0;
    b.set(cx + x, floorY - 11, x < -3 ? R.iron[3] : R.iron[2], m, 7, 0);
    if (bowl) b.set(cx + x, floorY - 12, (x & 1) ? R.iron[1] : R.iron[2], m, 7, 0);
    if (Math.abs(x) <= 6) for (let y = 13; y <= 14; y++) b.set(cx + x, floorY - y, (x + y) % 3 === 0 ? R.molten[4] : R.molten[3], MAT.FLAME, 8, y === 14 ? 210 : 160);
  }
  b.set(cx - 7, floorY - 12, R.iron[3], m, 7, 0); b.set(cx + 7, floorY - 12, R.iron[1], m, 7, 0);
}

/**
 * def.hooks.bake: paints every plane and appends the static lights. @param {any} room @param {any} baked @param {number} seed
 */
export function bakeCoilChamber(room, baked, seed) {
  seed >>>= 0;
  const P = room.env.parallax, { pxW, pxH } = room;
  const mk = (layer, mat) => new PixelBuf(layerExtent(pxW, VIEW_W, P[layer][0]), layerExtent(pxH, VIEW_H, P[layer][1]), mat);
  const far0 = mk(LAYER.FAR0, UNLIT_FAR), far1 = mk(LAYER.FAR1, UNLIT_FAR), far2 = mk(LAYER.FAR2, UNLIT_FAR);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL), play = new PixelBuf(pxW, pxH, MAT.METAL), fg = mk(LAYER.FG, MAT.FG_SILHOUETTE);
  const L = { back, play };
  const lights = [];
  const seam = (x, y) => x < A.MID + 18 * (fbm(seed + 3, 0, y, 60, 2) - 0.5) + (y > 260 ? 0 : 8 * Math.sin(y * 0.05));

  // ---- far planes: warm smoke left, the ice cavern's haze right; a ragged seam where the halves meet --------------
  {
    const hot = mk(LAYER.FAR0, UNLIT_FAR), cold = mk(LAYER.FAR0, UNLIT_FAR);
    paintSmoke(hot, seed + 11, { horizon: 270, glows: [{ x: 150, y: 240, w: 130, k: 1.0 }, { x: 260, y: 200, w: 70, k: 0.5 }], dark: [{ x: 20, w: 40 }] });
    paintIceHaze(cold, seed + 12, { glows: [{ x: 500, w: 70, k: 1.1, lean: 0.18 }, { x: 600, w: 40, k: 0.6 }], dark: [{ x: 630, w: 30 }] });
    for (let y = 0; y < far0.h; y++) for (let x = 0; x < far0.w; x++) { const s = seam(x, y) ? hot : cold, i = (y * far0.w + x) * 4; for (let k = 0; k < 4; k++) { far0.color[i + k] = s.color[i + k]; far0.data[i + k] = s.data[i + k]; } }
  }
  kiln(far1, 110, 296, 58, 176, HOT_TONES.far, seed + 21, { mouth: 0.3, lit: 1 });
  kiln(far1, 236, 300, 44, 122, HOT_TONES.far, seed + 22, { mouth: 0.34, lit: -1 });
  icePillar(far1, 420, 30, 300, 38, COLD_TONES.far, seed + 23, { lit: -1 });
  icePillar(far1, 612, 20, 300, 30, COLD_TONES.far, seed + 24, { lit: 1 });
  coil(far1, 520, 170, 78, 18, -2.7, 0.5, COLD_TONES.far, seed + 25);          // the Coil in the walls (§6.2 set piece), far behind
  crowd(far1, 360, 640, 300, COLD_TONES.crowdFar, seed + 26, { rows: 3, r: 3, gap: 0.3 });
  gantry(far2, 0, 300, 44, HOT_TONES.mid, seed + 31, { drop: 70, crucibles: 0.6 });
  kiln(far2, 272, 300, 40, 96, HOT_TONES.mid, seed + 32, { mouth: 0.36, lit: -1 });
  crowd(far2, 380, 640, 300, COLD_TONES.crowdMid, seed + 33, { rows: 2, r: 4, gap: 0.38 });
  icePillar(far2, 468, 40, 300, 26, COLD_TONES.mid, seed + 34, { lit: 1, flare: 0.6 });

  // ---- back plane ------------------------------------------------------------------------------------------------
  // the foundry: a brick pier at the left edge, the big furnace in the middle of the hot half, a crucible pouring
  brickWall(back, 16, 0, 54, A.FLOOR, seed + 41, { lit: 1, rag: 8 });
  const mouth = furnace(L, 176, A.FLOOR, 118, 172, seed + 42, { topY: 40, mouth: 0.56, neck: 0.42, mouthY: 0.26, lit: -1 });
  hangChain(back, 74, 32, 18, seed + 43, { hook: false });
  const pour = crucible(back, 74, 50, seed + 44, { w: 36, h: 32, tilt: 34, full: true });
  hangChain(back, 266, 32, 70, seed + 45, { hook: true });
  // the ice walls the coil moves in: two great translucent slabs with sinners frozen inside (right), one smaller
  // frozen-over sheet against the furnace stack (the meeting of the halves). Ragged tops and bottoms, gaps between.
  const slab = (x0, x1, y0, y1, s, o = {}) => {
    const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
    const inside = (x, y) => {
      const top = y0 + 14 * fbm(s, x, 0, 30, 2) + 18 * ((x - cx) / hw) ** 2, bot = y1 - 16 * fbm(s + 1, x, 0, 26, 2);
      const side = hw - Math.abs(x - cx) + 10 * (fbm(s + 2, 0, y, 24, 2) - 0.5);
      return y >= top && y <= bot && side > 0;
    };
    // volume: the slab darkens toward its flanks and its foot (a column of ice, not a flat card)
    // the signature effect (WORLD_BIBLE §6.2): the ice is translucent, the haze behind it glows through at ~30 %
    ice(back, x0 - 6, y0, x1 + 6, y1, inside, s, { m: MAT.ICE, base: o.base ?? 2, e: 34, dark: (x, y) => Math.min(1, Math.abs(x - cx) / hw * 0.8 + Math.max(0, (y - y1 + 60) / 120)) });
  };
  slab(254, 326, 70, 250, seed + 51, { base: 1 });
  slab(344, 430, 36, 290, seed + 52);
  slab(470, 532, 70, 280, seed + 53, { base: 1 });
  slab(560, 626, 30, 292, seed + 54);
  figure(back, 388, 150, ICE_FIG, seed + 55, { pose: 'stand', s: 1.6, e: 110 });
  figure(back, 400, 240, ICE_FIG, seed + 56, { pose: 'curl', s: 1.3, e: 90, flip: true });
  figure(back, 594, 130, ICE_FIG, seed + 57, { pose: 'kneel', s: 1.7, e: 120 });
  figure(back, 290, 160, ICE_FIG, seed + 58, { pose: 'curl', s: 1.1, e: 70 });
  // two chains hanging in the cold half
  hangChain(back, 450, 32, 96, seed + 59, { hook: true, dim: true });
  hangChain(back, 546, 32, 40, seed + 60, { hook: false, dim: true });

  // ---- play plane --------------------------------------------------------------------------------------------------
  const hotX = (x) => x < A.MID;
  // ceiling (rows 0-1, a ragged lower edge hides the grid): iron left, ice right with an opening the cool key falls through
  for (let x = 0; x < pxW; x++) {
    const d = 32 + Math.round(6 * fbm(seed + 61, x, 0, 44, 2)) + (hotX(x) && (x % 112) < 10 ? 6 : 0), gap = x >= 470 && x < 512;
    for (let y = 0; y < (gap ? 6 : d); y++) {
      if (hotX(x)) play.set(x, y, y >= d - 2 ? R.iron[3] : y >= d - 4 ? R.iron[2] : R.iron[1], MAT.METAL, 5, 0);
      else play.set(x, y, gap ? R.frost[4] : y >= d - 2 ? R.ice[3] : y >= d - 5 ? R.ice[2] : R.ice[1], gap ? MAT.LAMP : MAT.ICE, 5, gap ? 180 : 0);
    }
  }
  icicles(play, A.MID + 8, 624, (x) => 34 + Math.round(6 * fbm(seed + 61, x, 0, 44, 2)), seed + 62, { l: R.frost[3], b: R.ice[3], d: R.ice[1] }, { max: 24, density: 0.7 });
  // side walls (cols 0 / 39 above the doors)
  plate(play, 0, 0, 16, 256, () => true, seed + 63, { base: 1 });
  ice(play, 624, 0, 640, 256, () => true, seed + 64, { base: 1 });
  // floor: an iron plate floor with a grate strip glowing over slag (left), black ice capped with frost (right)
  plate(play, 0, A.FLOOR, A.MID, pxH, () => true, seed + 65, { base: 2 });
  plateFloor(play, 0, A.FLOOR, A.MID, seed + 66);
  for (let x = 30; x < 290; x++) { const bar = x % 5 < 2; for (let y = 6; y < 12; y++) play.set(x, A.FLOOR + y, bar ? R.iron[1] : R.molten[y > 8 ? 2 : 1], bar ? MAT.METAL : MAT.SLAG, bar ? 6 : 2, bar ? 0 : 90 + y * 8); }
  ice(play, A.MID, A.FLOOR, pxW, pxH, () => true, seed + 67, { base: 0, glint: true });
  frostCap(play, A.MID, pxW, A.FLOOR, seed + 68, { max: 3 });
  // the seam: steam-cracked ground where the halves meet
  for (let x = A.MID - 6; x < A.MID + 6; x++) for (let y = 0; y < 3; y++) if (r01(seed + 69, x, y) > 0.45) play.set(x, A.FLOOR + y, R.frost[1], MAT.STONE, 7, 0);
  // the ledges
  grateDeck(play, A.LEDGES[0][0], A.LEDGE_Y, A.LEDGES[0][1] - A.LEDGES[0][0], seed + 71);
  ice(play, A.LEDGES[1][0], A.LEDGE_Y, A.LEDGES[1][1], A.LEDGE_Y + 12, (x, y) => y < A.LEDGE_Y + 8 + 4 * fbm(seed + 72, x, 0, 20, 2), seed + 72, { base: 2 });
  frostCap(play, A.LEDGES[1][0], A.LEDGES[1][1], A.LEDGE_Y, seed + 73, { max: 3 });
  icicles(play, A.LEDGES[1][0] + 4, A.LEDGES[1][1] - 4, A.LEDGE_Y + 10, seed + 74, { l: R.frost[3], b: R.ice[3], d: R.ice[1] }, { max: 14 });
  for (const [bx, by] of A.BRAZIERS) brazier(play, bx, by);

  // ---- foreground frame: girders and chains top-left, ice masses and icicles top-right, rubble low -------------------
  paintHotFg(fg, seed + 81, { girders: [{ x: 0, w: 70, d: 16 }, { x: 230, w: 50, d: 12 }], chains: [{ x: 24, len: 84, hook: true }, { x: 214, len: 40, hook: false }], heaps: [{ x: -10, w: 70, h: 30 }], keepOut: [[330, 700]] });
  paintColdFg(fg, seed + 82, { masses: [{ x: 600, w: 70, d: 22 }, { x: 420, w: 40, d: 8 }], chains: [{ x: 640, len: 70, hook: true }], blocks: [{ x: 610, w: 60, h: 26 }], keepOut: [[-40, 330]] });

  // ---- static lights (each has its painted emitter) -------------------------------------------------------------------
  if (pour) lights.push({ x: pour.x, y: pour.y + 30, z: 18, radius: 72, color: 0xea5a10, intensity: 0.6, flicker: 0.25, castsShadow: false, kind: 'pool' });
  lights.push({ x: 160, y: A.FLOOR + 6, z: 20, radius: 150, color: 0xea5a10, intensity: 0.55, flicker: 0.15, castsShadow: false, kind: 'pool' });   // the slag glow under the grate
  lights.push({ x: 491, y: 20, z: 40, radius: 190, color: 0xc2c2da, intensity: 0.55, flicker: 0, castsShadow: false });                          // the ice ceiling's opening
  for (const [fx, fy] of [[388, 150], [594, 130], [400, 240]]) lights.push({ x: fx, y: fy, z: 12, radius: 30, color: 0xec7c84, intensity: 0.3, flicker: 0.05, castsShadow: false });

  back.deriveNormals({ strength: 0.45 });
  play.deriveNormals({ strength: 0.5 });
  baked.layers = [
    { layer: LAYER.FAR0, buf: far0, x: 0, y: 0 }, { layer: LAYER.FAR1, buf: far1, x: 0, y: 0 }, { layer: LAYER.FAR2, buf: far2, x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 }, { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  ];
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'fogColors', 'grade', 'shaft', 'water', 'shimmer']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];
  let id = baked.lights.length;
  for (const l of lights) baked.lights.push({ id: id++, ...l });
  baked.coil = { mouth };
  baked.chunks = chunkDescriptors(baked.layers);
  if (baked.stats) { baked.stats.lights = baked.lights.length; baked.stats.chunks = baked.chunks.length; }
  return baked;
}

// ---- runtime: the furnace pulse, the braziers' flames and the phase light ------------------------------------------------

/** light multipliers by phase: [furnace, braziers, slag wash] */
export const PHASE_LIGHT = Object.freeze([Object.freeze([1, 0.9, 0]), Object.freeze([1.35, 1, 0.6]), Object.freeze([0.45, 0.55, 0])]);

/** def.hooks.runtime */
export function createCoilChamberRuntime(ctx) {
  const { events } = ctx, mouth = ctx.baked?.coil?.mouth ?? { x: 176, y: 250, r: 30 };
  let phase = 0, tick = 0;
  const off = events?.on ? events.on('boss:phase', (id, ph) => { phase = Math.max(0, Math.min(2, (ph | 0) - 1)); }) : null;
  const flick = (t, k) => 0.85 + 0.15 * Math.sin(t * 0.21 + k * 1.7) * Math.sin(t * 0.047 + k);
  return {
    update(dt, t) { tick = t; },
    draw(r, t) {
      const L = PHASE_LIGHT[phase], pulse = 0.88 + 0.12 * Math.sin((t * Math.PI * 2) / 120);   // the foundry mouth pulses on a 2 s sine
      r.light(mouth.x, mouth.y, 30, 140, 0xff9a2a, 1.0 * L[0] * pulse, 0.1, true);
      if (L[2] > 0) r.light(160, A.FLOOR - 10, 16, 220, 0xb42a06, L[2] * pulse, 0.2, false);
      for (let k = 0; k < A.BRAZIERS.length; k++) {
        const bx = A.BRAZIERS[k][0], by = A.BRAZIERS[k][1];
        r.light(bx, by - 18, BRAZIER_LIGHT.z, BRAZIER_LIGHT.radius, BRAZIER_LIGHT.color, BRAZIER_LIGHT.intensity * L[1] * flick(t, k), 0.15, false);
        // the flame: three tongues, re-shaped every 4 ticks (no sub-pixel motion)
        for (let f = 0; f < 3; f++) {
          const h = 4 + (((t >> 2) * 7 + f * 5 + k * 3) % 5) * (L[1] > 0.6 ? 1 : 0.6), x = bx - 4 + f * 4 + (((t >> 3) + f) & 1);
          for (let y = 0; y < h; y++) r.rect(x + (y > h / 2 ? ((t >> 2) + f) % 2 : 0), by - 15 - y, 1 + (y < 2 ? 1 : 0), 1, LAYER.PLAY, 210, y > h - 2 ? R.molten[3] : y < 2 ? R.molten[5] : R.molten[4], MAT.FLAME, 0.9);
        }
      }
    },
    exit() { if (off) off(); },
    info() { return { phase: phase + 1, tick }; },
  };
}

export const COIL_HOOKS = Object.freeze({ bake: bakeCoilChamber, runtime: createCoilChamberRuntime });

/** The room def (format v1). Doors: the run director rewires `to` (west from the antechamber, east to the next realm). */
export const COIL_CHAMBER = Object.freeze({
  format: 1,
  id: 'coil_chamber',
  realm: 'naraka',
  kind: 'boss',
  half: 'both',
  legend: {
    '#': { kind: 'solid', mat: 'metal' },
    '%': { kind: 'solid', mat: 'ice' },
    '=': { kind: 'oneway', mat: 'metal' },
    '-': { kind: 'oneway', mat: 'ice' },
  },
  tiles: rows,
  hooks: COIL_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 3, y: 19 },
    { type: 'door', id: 'west', x: 0, y: 19, h: 3, side: 'left', to: { room: 'coil_chamber', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 19, h: 3, side: 'right', to: { room: 'coil_chamber', door: 'west' } },
    { type: 'enemy', enemy: 'divided_coil', x: 20, y: 11, wave: 0, fixed: true },
    { type: 'camera', mode: 'lock', x: 0, y: 0, w: 40, h: 23 },
  ],
  env: {
    palette: 'naraka',
    // both halves: near-black ambient (DESIGN_LOCK naraka.light 0.05 hot / 0.08 cold), a little warmer than black so
    // unlit iron still reads; the cool key falls through the ice ceiling's opening (angle 265, frost lavender)
    ambient: [0.2, 0.17, 0.2],
    voidColor: '#151313',
    fogColor: '#17172e',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#0a0909',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 265, color: '#c2c2da', intensity: 0.9 },
    shaft: { color: '#9796b6' },
  },
});

/** For the realm's RUN_META (contract-requests.md "R5 · RUN DIRECTOR -> REALM builders"): the boss template */
export const COIL_TEMPLATE = Object.freeze({ id: 'coil_chamber', kind: 'boss', half: 'both', weight: 1, entry: 'west', exits: ['east'], mirror: false });
export const COIL_ROOMS = Object.freeze({ coil_chamber: COIL_CHAMBER });
void PX_W; void PX_H;
