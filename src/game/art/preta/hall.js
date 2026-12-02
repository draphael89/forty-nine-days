// Hungry Lanterns painters added in R5: the Lamp Hall's altar and mask rack, and the smoke vents of the vertical
// rooms. DOM-free, bake time only. Owner: PRETA BOSS + ROOMS builder (R5). Same colour rules as kit.js: every
// colour a DESIGN_LOCK ramp step, three ramps per piece, no outlines on environment art, no cyan.
//
//   altar { w, form: 'bare' | 'remains' }   PLAY (an occluder: the shaft lands on its top)   x = centre, y = its top
//   maskwall { cols, rows }                 BACK: arched niches, each holding one past life's mask (S4d's six)
//   vent { w }                              PLAY floor grate + BACK soot plume stain; the runtime lifts the hero

import { MAT } from '../../../engine/art/materials.js';
import { R, at, r01, sootStone, wood } from './kit.js';

/** A stone altar on the dais: a dressed block with a lit top edge, a carved band, a bowl or a bundle of remains. */
export function altar(play, cx, top, floorY, seed, o = {}) {
  const w = o.w ?? 80, x0 = Math.round(cx - w / 2), x1 = x0 + w;
  // body: two stacked blocks, the upper one narrower
  const block = (a, b, y0, y1) => {
    for (let y = y0; y < y1; y++) for (let x = a; x < b; x++) {
      const u = (x - a) / Math.max(1, b - a - 1);
      let t = y === y0 ? 5 : y === y0 + 1 ? 4 : 3 + (u < 0.15 ? 1 : u > 0.85 ? -1 : 0);
      if (y > y0 + 2 && (y - y0) % 9 === 0) t = 1;                                       // a course joint
      if (y === y1 - 1) t = 1;
      play.set(x, y, t >= 5 ? R.lamplit[0] : at(R.soot, t), MAT.STONE, y === y0 ? 7 : 6, 0);   // the altar is dressed stone a step above the hall's soot
    }
  };
  const mid = top + Math.round((floorY - top) * 0.45);
  block(x0, x1, mid, floorY);
  block(x0 + 8, x1 - 8, top, mid);
  // the carved band: a row of lozenges (invented, no script) and two lamp sockets
  for (let k = 0; k < 6; k++) {
    const lx = x0 + 10 + k * ((w - 20) / 5);
    for (let d = -2; d <= 2; d++) for (let e = -(2 - Math.abs(d)); e <= 2 - Math.abs(d); e++) if (Math.abs(d) + Math.abs(e) === 2) play.set(Math.round(lx + d), mid + Math.round((floorY - mid) / 2) + e, R.soot[1], MAT.STONE, 4, 0);
  }
  for (const sx of [x0 + 3, x1 - 4]) { play.set(sx, mid - 1, R.rust[3], MAT.STONE, 6, 60); play.set(sx, mid - 2, R.verm[3], MAT.FLAME, 7, 200, 0, 0); play.set(sx, mid - 3, R.verm[2], MAT.FLAME, 7, 180, 0, 0); }
  if (o.form === 'remains') {
    // a bundle of grave cloth with a mask resting on it: a past life's remains (bone ramp cloth, one mask)
    for (let y = 0; y < 9; y++) for (let x = -14; x <= 14; x++) {
      const e = (x / 15) ** 2 + ((y - 9) / 9) ** 2; if (e > 1) continue;
      const fold = ((x + y * 2 + 40) % 7) === 0;
      play.set(Math.round(cx) + x, top - 1 - (8 - y), fold ? R.bone[1] : at(R.bone, y < 3 ? 3 : 2), MAT.CLOTH ?? MAT.STONE, 5, 0);
    }
    mask(play, Math.round(cx) + 2, top - 14, 1, seed, MAT.STONE);
  } else {
    // a bare offering bowl, empty
    for (let x = -7; x <= 7; x++) { play.set(Math.round(cx) + x, top - 1, at(R.rust, Math.abs(x) > 5 ? 1 : 2), MAT.STONE, 6, 0); if (Math.abs(x) < 6) play.set(Math.round(cx) + x, top - 2, R.rust[3], MAT.STONE, 7, 0); }
    for (let x = -5; x <= 5; x++) play.set(Math.round(cx) + x, top - 3, x < -2 ? R.rust[4] : R.rust[3], MAT.STONE, 7, 0);
  }
}

/**
 * One mask, 11 x 13, face-on, on its own small set of shapes per kind (S4d: Ox, Lamp-Bearer, Monkey, Hawk, Closed
 * Lotus, Fisher). They are a past life's faces, worn and cracked, never deities (WORLD_BIBLE §13).
 */
export function mask(b, cx, top, kind, seed, m = MAT.BACKWALL) {
  const K = kind % 6, put = (x, y, c, h = 4) => b.set(cx + x, top + y, c, m, h, 0);
  const face = (x, y) => { const e = (x / 5.5) ** 2 + ((y - 6) / 6.5) ** 2; return e <= 1; };
  for (let y = 0; y < 13; y++) for (let x = -6; x <= 6; x++) {
    if (!face(x, y)) continue;
    put(x, y, x < -2 ? R.bone[3] : x > 3 ? R.bone[1] : R.bone[2], 4);
  }
  for (const ex of [-2, 2]) { put(ex, 5, R.soot[1], 2); if (K === 4) put(ex, 5, R.bone[1], 3); }   // eyes (the Closed Lotus keeps them shut)
  if (K === 0) { put(-6, 1, R.bone[3]); put(-7, 0, R.bone[3]); put(6, 1, R.bone[2]); put(7, 0, R.bone[2]); put(0, 9, R.soot[1]); put(-1, 9, R.soot[1]); }   // ox: short horns, nostrils
  if (K === 1) { for (let y = -3; y < 0; y++) put(0, y, y === -3 ? R.verm[2] : R.rust[2]); put(0, -4, R.verm[3]); }                                          // lamp-bearer: a little lamp on the brow
  if (K === 2) { for (let x = -3; x <= 3; x++) put(x, 8, R.rust[1]); put(-4, 4, R.rust[2]); put(4, 4, R.rust[2]); }                                          // monkey: brow and muzzle ring
  if (K === 3) { for (let y = 6; y < 11; y++) put(0, y, y > 8 ? R.soot[2] : R.bone[3]); put(1, 10, R.soot[2]); }                                           // hawk: a hooked beak
  if (K === 4) { for (let x = -4; x <= 4; x += 2) put(x, 1, R.rust[2]); }                                                                                   // closed lotus: petal marks on the brow
  if (K === 5) { for (let x = -5; x <= 5; x++) put(x, 0, R.rust[1]); put(-6, 1, R.rust[1]); put(6, 1, R.rust[1]); }                                          // fisher: a hat brim
  if (r01(seed, cx, top) > 0.5) for (let y = 2; y < 8; y++) put(3 - (y >> 2), y, R.bone[0], 4);                                                             // a crack
}

/** A rack of arched niches on the back wall, each holding a mask, with a dim lamp under every other one. */
export function maskWall(b, x, y, cols, rows, seed) {
  const CW = 28, CH = 32;
  const lamps = [];
  sootStone(b, x - 4, y - 4, x + cols * CW + 4, y + rows * CH + 4, () => true, seed, { m: MAT.BACKWALL, base: 2, bw: 26, bh: 13, h: 3, flat: true });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const nx = x + c * CW + 3, ny = y + r * CH + 3, nw = CW - 6, nh = CH - 6;
    for (let yy = 0; yy < nh; yy++) for (let xx = 0; xx < nw; xx++) {
      const arch = yy < 8 ? ((xx - nw / 2) / (nw / 2)) ** 2 + ((yy - 8) / 8) ** 2 <= 1 : true;
      if (!arch) continue;
      b.set(nx + xx, ny + yy, yy > nh - 3 ? R.soot[2] : xx < 2 ? R.soot[2] : R.soot[1], MAT.BACKWALL, 1, 0);
    }
    mask(b, nx + Math.round(nw / 2), ny + 6, c + r * cols + Math.floor(r01(seed, c, r) * 2), seed + c * 7 + r);
    if ((c + r) % 2 === 0) { const fx = nx + nw - 4, fy = ny + nh - 3; b.set(fx, fy, R.rust[3], MAT.BACKWALL, 3, 50); b.set(fx, fy - 1, R.verm[3], MAT.FLAME, 4, 170, 0, 0); lamps.push({ x: fx, y: fy - 1 }); }
  }
  return lamps;
}

/** A smoke vent in the floor: an iron grate flush with the floor top and a soot plume stain on the wall above it. */
export function vent(play, back, x, floorY, w, seed) {
  for (let xx = x; xx < x + w; xx++) {
    const bar = (xx - x) % 4 === 0;
    play.set(xx, floorY, bar ? R.iron[2] : R.soot[0], MAT.FIXTURE, bar ? 6 : 1, bar ? 0 : 30);
    play.set(xx, floorY + 1, bar ? R.iron[1] : R.verm[0], MAT.FIXTURE, 2, bar ? 0 : 50);
  }
  for (let yy = 1; yy < 90; yy++) for (let xx = -8; xx < w + 8; xx++) {
    const u = (xx - w / 2) / (w / 2 + 8 + yy * 0.12), k = 1 - yy / 90;
    if (Math.abs(u) > 1 || back.covered(x + xx, floorY - yy) === false) continue;
    if (r01(seed, (xx + 99) >> 2, yy >> 3) < 0.35 * k + 0.25 * (1 - Math.abs(u))) back.set(x + xx, floorY - yy, R.soot[1], MAT.BACKWALL, 2, 0);
  }
  wood(play, x - 3, floorY - 4, 3, 4, 'v', seed, { h: 5 });
  wood(play, x + w, floorY - 4, 3, 4, 'v', seed + 1, { h: 5 });
}
