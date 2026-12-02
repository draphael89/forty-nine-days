// Small sprite pieces the naraka runtime moves every frame (painted once, uploaded once): the swinging crucible, the
// brazier flame frames, an ember. Also registered as art ids (naraka.*) so tools/sheets.mjs can show them.
// DOM-free. Owner: NARAKA environment (R5).

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { registerArt, hasArt } from '../../../engine/art/registry.js';
import { R, r01 } from './kit.js';
import { crucible } from './hot.js';

/** A small hanging crucible, 22 x 24, the bail's hook at (11, 0); molten rim glowing (S3-naraka-hot #1 at mid size). */
export function swingCrucibleBuf() {
  const b = new PixelBuf(26, 26, MAT.FIXTURE);
  crucible(b, 13, 1, 77, { w: 18, h: 16, m: MAT.FIXTURE });
  b.deriveNormals({ strength: 0.6 });
  return b;
}

/**
 * Brazier flame frame f (0..3), 18 x 22: a tongue of fire in three molten rings, flickering by frame; the base sits
 * at the bottom row. The core never uses the ramp's pale top except a 2 px heart (LOCK 3.5).
 */
export function flameBuf(f) {
  const W = 18, H = 22, b = new PixelBuf(W, H, MAT.FLAME), cx = W / 2;
  const lean = [0, 1, 0, -1][f & 3], tall = [1, 0.9, 1.06, 0.95][f & 3];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (H - 1 - y) / (H * tall);                                     // 0 at the base .. 1 at the tip
    if (v > 1) continue;
    const off = lean * v * v * 3 + Math.sin(v * 7 + f * 1.7) * v * 1.4;
    const half = (W * 0.42) * Math.pow(1 - v, 0.75) * (v < 0.15 ? 0.7 + v * 2 : 1);
    const dx = Math.abs(x + 0.5 - cx - off);
    if (dx > half) continue;
    const k = dx / Math.max(0.5, half);
    let s = k > 0.72 || v > 0.78 ? 2 : k > 0.42 || v > 0.55 ? 3 : 4;
    if (s === 4 && v < 0.22 && k < 0.2) s = 5;
    b.set(x, y, R.molten[s], MAT.FLAME, 2, [0, 0, 170, 210, 240, 255][s]);
  }
  // two tongues licking off the top
  for (let k = 0; k < 2; k++) {
    const tx = Math.round(cx + (k ? 4 : -4) + lean), ty = Math.round(H * (1 - tall) + 2 + ((f + k) & 1) * 2);
    if (r01(91, f, k) > 0.3) for (let y = ty; y < ty + 4; y++) b.set(tx, y, R.molten[y === ty ? 2 : 3], MAT.FLAME, 2, 170);
  }
  return b;
}

/** A frozen brazier's cold embers (no flame): unused braziers in the cold half are 'out' (S3-naraka-cold #3). */
export const FLAME_FRAMES = 4;

if (!hasArt('naraka.swing_crucible')) {
  registerArt({ id: 'naraka.swing_crucible', kind: 'prop', size: { w: 26, h: 26 }, ref: 'S3-naraka-hot #1', bake: () => swingCrucibleBuf() });
  registerArt({ id: 'naraka.flame', kind: 'fx', size: { w: 18, h: 22 }, variants: FLAME_FRAMES, ref: 'S3-naraka-cold #1', params: { f: 0 }, bake: (p) => flameBuf(p?.f ?? 0) });
}
