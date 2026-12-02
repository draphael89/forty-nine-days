// Dressed stone masonry (MAT.STONE, MAT.BRICK; back plane MAT.BACKWALL). DOM-free. Owner: ART.
// Recipe: Emberwick content digest §2.3 (techniques only): six courses in a 48 px period
// (8,7,9,8,7,9), joints on an 18 px period with ±5 jitter and a per-course shift, 27% of even-row
// blocks span two courses, mortar on the block's top/left edge plus a 1 px corner bevel, edge
// chipping near free sides, depth bands from distance-to-air, tone per BLOCK (patch noise + id
// nudge), a lit lip on the top course, then weathering: old render patches, diagonal cracks,
// moss stains near air, a moss cap on sky-open tops and drips from undersides.
// Back wall: same lattice, darker, low relief, blocks near the silhouette missing, vertical stains.
//
// Ramps per palette set (at most 3 per material, LOCK 1.6; play-layer stone stops at step 4):
//   hub   wet_stone (body) + mist_silver (old render / lichen)
//   preta soot (body) + bone_ochre (old render) + grave_moss (stain, cap)

import { fbm, hash3, rand01 } from '../../core/rng.js';
import { MAT } from '../materials.js';
import { RAMPS } from '../palette.js';
import { blockTone } from '../kit.js';
import { registerMaterialPainter } from './index.js';
import { paintMossCap } from './moss.js';

export const MASONRY_RAMPS = {
  hub: { stone: 'hub.wet_stone', render: 'hub.mist_silver', moss: null },
  preta: { stone: 'preta.soot', render: 'preta.bone_ochre', moss: 'preta.grave_moss' },
};
export const rampsFor = (set) => MASONRY_RAMPS[set] ?? MASONRY_RAMPS.hub;

const CH = [8, 7, 9, 8, 7, 9], CT = [0, 8, 15, 24, 32, 39], PERIOD = 48, JP = 18;

const courseOf = (wy, out) => {
  const cyc = Math.floor(wy / PERIOD), r = wy - cyc * PERIOD;
  let k = 5; while (CT[k] > r) k--;
  out[0] = cyc * 6 + k; out[1] = cyc * PERIOD + CT[k]; out[2] = CH[k];
};
const courseTop = (c) => Math.floor(c / 6) * PERIOD + CT[((c % 6) + 6) % 6];
const courseH = (c) => CH[((c % 6) + 6) % 6];
const jointX = (seed, c, j) => j * JP + (hash3(seed, c, 7) % JP) + ((hash3(seed, c, j) % 11) - 5);

/**
 * Masonry lattice cell at world px. Writes [blockX, course, lx, ly, bw, bh, tall] into `out`.
 * Exported so earth can bury masonry in massive interiors. Allocation-free.
 * @param {number} seed @param {number} wx @param {number} wy @param {Int32Array|number[]} out
 */
const CO = new Int32Array(3);
export function masonryCell(seed, wx, wy, out) {
  const co = CO;
  courseOf(wy, co);
  let c = co[0], top = co[1], ch = co[2];
  // odd course under a tall even block: belongs to the block above
  if ((c & 1) === 1) {
    const ca = c - 1, jb = findBlock(seed, ca, wx);
    if (isTall(seed, ca, jb)) { c = ca; top = courseTop(ca); ch = courseH(ca) + courseH(ca + 1); return fill(out, seed, c, jb, wx, wy, top, ch, 1); }
  }
  const j = findBlock(seed, c, wx);
  const tall = (c & 1) === 0 && isTall(seed, c, j);
  if (tall) ch += courseH(c + 1);
  return fill(out, seed, c, j, wx, wy, top, ch, tall ? 1 : 0);
}
function findBlock(seed, c, wx) {
  const j0 = Math.floor((wx - (hash3(seed, c, 7) % JP)) / JP);
  for (let j = j0 - 1; j <= j0 + 1; j++) if (jointX(seed, c, j) <= wx && wx < jointX(seed, c, j + 1)) return j;
  return j0;
}
const isTall = (seed, c, j) => (c & 1) === 0 && hash3(seed ^ 0x99, c, j) % 100 < 27;
function fill(out, seed, c, j, wx, wy, top, ch, tall) {
  const x0 = jointX(seed, c, j), x1 = jointX(seed, c, j + 1);
  out[0] = j; out[1] = c; out[2] = wx - x0; out[3] = wy - top; out[4] = x1 - x0; out[5] = ch; out[6] = tall;
  return out;
}

/** @param {import('./index.js').PaintCtx} ctx */
export function paintMasonry(ctx) {
  const { buf, surf, seed, ox, oy, x0, y0, x1, y1 } = ctx, back = ctx.plane === 'back';
  const RS = rampsFor(ctx.set), S = RAMPS[RS.stone], RR = RAMPS[RS.render], M = RS.moss ? RAMPS[RS.moss] : null;
  const w = surf.w, cell = new Int32Array(7);
  const lipMax = S.length - 2;                                   // step 4 of 5 (LOCK 1.6)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!ctx.own(x, y)) continue;
    const i = y * w + x, wx = x + ox, wy = y + oy;
    const up = surf.up[i], dn = surf.dn[i], lf = surf.lf[i], rt = surf.rt[i], dist = surf.dist[i];
    // edge chipping: mostly at corners, 0-2 px, per row (sides) / per column (top)
    const near2 = (lf <= 3 || rt <= 3) && up <= 3;
    const chipS = [0, 0, 0, 1, 2][hash3(seed ^ 0xc41, wy, 1) % 5] + (near2 ? 1 : 0);
    const chipT = [0, 0, 0, 0, 1][hash3(seed ^ 0xc42, wx, 2) % 5] + (near2 ? 1 : 0);
    if ((lf <= chipS && lf < 99) || (rt <= chipS && rt < 99) || up <= chipT) { if (!back) continue; }
    if (!back && dn <= 1 && up + dn >= 40 && hash3(seed ^ 0xc43, wx, 3) % 3 === 0) continue;

    masonryCell(seed, wx, wy, cell);
    const [bj, bc, lx, ly, bw, bh] = cell;
    const n = fbm(seed ^ 0xd3, wx, wy, 7, 2);
    const band = dist + (n - 0.5) * 6 < 9 ? 0 : dist + (n - 0.5) * 6 < 20 ? 1 : 2;
    let t = Math.max(1, Math.min(2, blockTone(seed, bj, bc, 1, 1)));
    if (band === 2) t -= 1;                                       // deep masses recede one step, never to black
    const topCourse = up - ly <= 2;                               // this block's top is the mass top
    if (topCourse) t += 1;

    if (back) {
      // back wall: missing blocks near its silhouette, 1 in 70 gone, vertical stains, a step darker
      const bd = dist - ly * 0;
      const pMiss = 0.62 - 0.10 * bd;
      const r = rand01(seed ^ 0xbac, bj, bc);
      if (r < pMiss || hash3(seed ^ 0xbad, bj, bc) % 70 === 0) continue;
      const stain = fbm(seed ^ 0x57a, wx, wy * 0.22, 6, 2) > 0.62 ? 1 : 0;
      const mortar = lx === 0 || ly === 0;
      const tt = Math.max(0, Math.min(2, t - 1 - stain - (mortar ? 1 : 0)));
      buf.set(x, y, S[tt], MAT.BACKWALL, mortar ? 0.5 : 2, 0);
      continue;
    }

    const isLip = up === 1 && !(lx === 0 && dist > 1);
    const mortar = !isLip && (lx === 0 || ly === 0);
    const corner = !mortar && bw >= 6 && bh >= 6 && (lx === 1 || lx === bw - 1) && (ly === 1 || ly === bh - 2);
    let c, h = 4, mat = ctx.mat;
    if (mortar) { c = S[Math.max(0, t - 2)]; h = 1.5; }
    else {
      let tt = t - (corner ? 1 : 0);
      if (isLip) tt = Math.max(tt, 2) + 1;
      c = S[Math.max(0, Math.min(lipMax, tt))];
      h = corner ? 3 : 4;
      // old render: flat patches over whole areas, hides the joints underneath
      const rn = fbm(seed ^ 0x4e1, wx, wy, 13, 2);
      if (rn > 0.69 && band === 0 && up > 2) { c = RR[Math.max(0, Math.min(1, (topCourse ? 1 : 0) + (rn > 0.74 ? 1 : 0)))]; h = 3.5; }
      // diagonal crack through ~20% of large blocks
      if (bw >= 10 && bh >= 7 && hash3(seed ^ 0xc7a, bj, bc) % 5 === 0) {
        const a = 2 + (hash3(seed, bj, bc + 99) % Math.max(1, bw - 4)), b = 2 + (hash3(seed, bj + 99, bc) % Math.max(1, bw - 4));
        const cxl = a + (b - a) * ((ly - 1) / Math.max(1, bh - 3));
        if (ly >= 1 && ly <= bh - 2 && Math.abs(lx - cxl) < 0.75) { c = S[0]; h = 1.5; }
      }
      // moss stain on faces within 14 px of air: whole blocks or their lower rows
      if (M && dist < 14) {
        const st = fbm(seed ^ 0x5a1, bj * 9, bc * 9, 2, 1);
        if (st > 0.66 && (st > 0.8 || ly >= bh - 3)) { c = M[Math.max(0, Math.min(2, t - 1))]; mat = ctx.mat; }
      }
    }
    // massive interiors recede: deepest band drops relief
    if (band === 2) h -= 1;
    buf.set(x, y, c, mat, h, 0);
  }
  if (back) return;
  // moss cap on sky-open tops (preta); hub stone gets a thin lichen lip in mist silver
  if (M) paintMossCap(ctx, RS.moss, { maxT: 8, minSky: 0.3 });
  else paintMossCap(ctx, RS.render, { maxT: 3, minSky: 0.45, blades: false, spill: false, h: 5 });
  // drips from undersides: 1 px strands, most short (length ~ r^2)
  const D = M ?? RR;
  for (const [x, y] of surf.undersides) {
    if (!ctx.own(x, y) || !buf.covered(x, y)) continue;
    const wx = x + ox, r = rand01(seed ^ 0xd21, wx, 0);
    if (r > 0.13) continue;
    const len = 3 + Math.floor((r / 0.13) ** 2 * 14);
    for (let d = 1; d <= len; d++) {
      const yy = y + d;
      if (surf.solid(x, yy) || buf.covered(x, yy) || yy >= surf.h) break;
      buf.set(x, yy, D[d < len * 0.5 ? 1 : 0], ctx.mat, 2, 0);
    }
  }
}

registerMaterialPainter(MAT.STONE, paintMasonry);
registerMaterialPainter(MAT.BRICK, paintMasonry);
registerMaterialPainter(MAT.BACKWALL, paintMasonry);
