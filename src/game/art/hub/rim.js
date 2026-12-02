// The Rim Walk (WORLD_BIBLE §4: "the twelve alcoves, dim dioramas that light when their Link is cut. Cool, moonlit";
// DESIGN_LOCK hub.zones rim_walk) and the scaffold that climbs to it from the cloister gallery. R5 adds the walk
// above the Lamp Cloister (tiles 21-45, its floor on row 11), reached from the gallery deck (row 23) by two
// one-way ledges (rows 19 and 15): a rope-hung timber walk with a stone back wall holding the twelve alcoves.
// Each alcove: a 22 x 34 arched recess, a cold moonlit stone surround, its diorama (the same twelve images as the
// arena's Rim, art/wheel/arena.js DIORAMAS); a cut Link lights its recess warm (butter_lamp, low emissive).
// Painted into the hub's BACK (wall, alcoves) and PLAY (walk, ledges) buffers. DOM-free, bake time. Owner: HUB (R5).

import { MAT } from '../../../engine/art/materials.js';
import { fbm, hash2 } from '../../../engine/core/rng.js';
import { R, catenary } from './kit.js';
import { DIORAMAS } from '../wheel/arena.js';

export const RIM = Object.freeze({
  X0: 21 * 16, X1: 45 * 16, FLOOR: 11 * 16, WALL_TOP: 11 * 16 - 50, PITCH: 32, AW: 22, AH: 34, ROOF: 18 * 16,
  LEDGES: Object.freeze([Object.freeze([40, 43, 19]), Object.freeze([30, 33, 15])]),   // [tile x0, x1, row] one-way
});
/** alcove i's left edge (world px) */
export const alcoveX = (i) => RIM.X0 + 4 + i * RIM.PITCH + 5;

/** @param {import('../../../engine/art/pixelbuf.js').PixelBuf} back @param {number} seed @param {number} links 12-bit mask */
export function paintRimBack(back, seed, links) {
  const S = R.stone, M = R.mist;
  // the back wall: moonlit stone courses on wet_stone 1-2 (cool: the moon key), ragged top against the sky
  for (let x = RIM.X0; x < RIM.X1; x++) {
    const top = RIM.WALL_TOP + Math.round((fbm(seed + 1, x, 0, 30, 2) - 0.5) * 10) + (x < RIM.X0 + 10 ? 8 : 0);
    for (let y = top; y < RIM.FLOOR; y++) {
      const course = Math.floor(y / 11), j = (x + (course & 1) * 13) % 26 === 0 || y % 11 === 10;
      back.set(x, y, j ? S[0] : y < top + 2 ? M[1] : (hash2(seed + course, Math.floor((x + (course & 1) * 13) / 26)) & 7) === 0 ? S[2] : S[1], MAT.STONE, j ? 1.5 : 3, 0);
    }
  }
  for (let i = 0; i < 12; i++) {
    const x0 = alcoveX(i), y1 = RIM.FLOOR - 4, y0 = y1 - RIM.AH, cx = x0 + RIM.AW / 2, r = RIM.AW / 2, lit = ((links >> i) & 1) === 1;
    for (let y = y0 - 2; y < y1 + 2; y++) for (let x = x0 - 2; x < x0 + RIM.AW + 2; x++) {
      const ay = y - (y0 + r), d = ay < 0 ? Math.hypot(x + 0.5 - cx, ay) : Math.abs(x + 0.5 - cx);
      if (d > r + 2) continue;
      if (d > r || y >= y1) { back.set(x, y, x < cx ? M[1] : S[2], MAT.STONE, 5, 0); continue; }        // surround: moonlit on the left
      const f = (y - y0) / (y1 - y0);
      back.set(x, y, lit ? (f > 0.7 ? R.lamp[1] : f > 0.4 ? R.lamp[0] : R.warm[0]) : (f > 0.6 ? S[1] : S[0]), MAT.BACKWALL, 0, lit && f > 0.7 ? 18 : 0);
    }
    const D = DIORAMAS[i], gx = Math.round(cx - D[0].length / 2), gy = y1 - 1 - D.length;
    for (let j = 0; j < D.length; j++) for (let k = 0; k < D[j].length; k++) {
      if (D[j][k] === '#') back.set(gx + k, gy + j, lit ? R.ink[0] : M[0], MAT.BACKWALL, 2, 0);
      else if (D[j][k] === 'o') back.set(gx + k, gy + j, lit ? R.lamp[3] : S[2], MAT.BACKWALL, 2, lit ? 40 : 0);
    }
  }
}

/** the walk, its rail and the two scaffold ledges (PLAY plane: the hero stands on them) */
export function paintRimPlay(play, seed) {
  const WD = R.wood;
  const plank = (x0, x1, y) => { for (let x = x0; x < x1; x++) for (let k = 0; k < 6; k++) play.set(x, y + k, k === 0 ? WD[3] : k === 5 ? WD[0] : (fbm(seed + 3, x, k * 9, 14, 2) > 0.62 ? WD[2] : WD[1]), MAT.WOOD, k === 0 ? 4 : 3, 0); };
  plank(RIM.X0, RIM.X1, RIM.FLOOR);
  for (let x = RIM.X0; x < RIM.X1; x += 48) for (let y = RIM.FLOOR + 6; y < RIM.FLOOR + 22; y++) play.set(x, y, WD[1], MAT.WOOD, 3, 0);     // brackets under the walk
  // three timber posts carry the walk down to the cloister roof (it is scaffold over the cloister, not a floating slab)
  for (const px of [RIM.X0 + 8, RIM.X0 + 200, RIM.X1 - 12]) for (let y = RIM.FLOOR + 6; y < RIM.ROOF + 4; y++) for (let k = 0; k < 4; k++) play.set(px + k, y, k === 0 ? WD[2] : k === 3 ? WD[0] : WD[1], MAT.WOOD, 3, 0);
  for (const [t0, t1, row] of RIM.LEDGES) {
    plank(t0 * 16, (t1 + 1) * 16, row * 16);
    // each ledge hangs from two ropes tied to the walk above (catenary stand-ins, 1 px)
    for (const x of [t0 * 16 + 2, (t1 + 1) * 16 - 3]) for (let y = RIM.FLOOR + 6; y < row * 16; y++) play.set(x, y, R.wood[1], MAT.ROPE ?? MAT.WOOD, 2, 0);
  }
  void catenary;
}
