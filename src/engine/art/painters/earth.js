// Wet dark earth with a moss cap (MAT.EARTH). DOM-free. Owner: ART.
// Recipe: Emberwick content digest §2.5 + §2.4 (techniques only): sides erode 0-3 px and the
// underside 0-6 px by noise; four depth bands from distance-to-air step from the lit skin into
// dark dirt; pebbles as small domed clusters; massive interiors (over 23 px from air) show a
// buried masonry lattice in places (old ruins); a moss cap on sky-open tops; below the eroded
// underside, roots: fat tapering tongues on thick bodies, 2-3 px roots or 1 px strands elsewhere,
// shaded across the strand (lit edge, body, shadow edge) with explicit normals.
//
// Ramps (3 per material, LOCK 1.6):
//   preta soot (dirt) + grave_moss (cap) + rust_copper (roots)
//   hub   wet_stone (dirt, roots) + mist_silver (lichen cap)

import { fbm, hash3, rand01 } from '../../core/rng.js';
import { MAT } from '../materials.js';
import { RAMPS } from '../palette.js';
import { toneStep } from '../kit.js';
import { registerMaterialPainter } from './index.js';
import { paintMossCap } from './moss.js';
import { masonryCell } from './masonry.js';

export const EARTH_RAMPS = {
  preta: { dirt: 'preta.soot', moss: 'preta.grave_moss', root: 'preta.rust_copper' },
  hub: { dirt: 'hub.wet_stone', moss: 'hub.mist_silver', root: 'hub.wet_stone' },
};
const rampsFor = (set) => EARTH_RAMPS[set] ?? EARTH_RAMPS.preta;

/** @param {import('./index.js').PaintCtx} ctx */
export function paintEarth(ctx) {
  const { buf, surf, seed, ox, oy, x0, y0, x1, y1 } = ctx;
  const RS = rampsFor(ctx.set), D = RAMPS[RS.dirt], RT = RAMPS[RS.root];
  const w = surf.w, cell = new Int32Array(7);
  const erodeU = (wx) => Math.floor(fbm(seed ^ 0xe2, wx, 0, 9, 2) * 7);   // 0..6 px off the underside
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!ctx.own(x, y)) continue;
    const i = y * w + x, wx = x + ox, wy = y + oy;
    const up = surf.up[i], dn = surf.dn[i], lf = surf.lf[i], rt = surf.rt[i];
    if (lf <= Math.floor(fbm(seed ^ 0xe1, 0, wy, 6, 2) * 4) - 0) { if (lf <= 3 && up > 2) continue; }
    if (rt <= Math.floor(fbm(seed ^ 0xe3, 0, wy, 6, 2) * 4)) { if (rt <= 3 && up > 2) continue; }
    const realUnder = y + dn - 1 < surf.h - 1;
    if (realUnder && dn <= erodeU(wx)) continue;

    const d = surf.dist[i] + (fbm(seed ^ 0xe4, wx, wy, 11, 2) - 0.5) * 12;
    const band = d < 4 ? 0 : d < 10 ? 1 : d < 19 ? 2 : 3;
    let t = [2, 2, 1, 1][band], h = 3 - band * 0.5;
    if (band <= 1) t += toneStep(seed ^ 0xe5, wx, wy, 6, 0.7, 0.3);
    // pebbles: domed clusters in cells of 7 x 6 px
    const pcx = Math.floor(wx / 7), pcy = Math.floor(wy / 6);
    if (band <= 2 && hash3(seed ^ 0xe6, pcx, pcy) % 100 < 30) {
      const cx = pcx * 7 + 1.5 + rand01(seed ^ 0xe7, pcx, pcy) * 4, cy = pcy * 6 + 1.5 + rand01(seed ^ 0xe8, pcx, pcy) * 3;
      const r = 1.2 + rand01(seed ^ 0xe9, pcx, pcy) * 0.9;
      const dx = (wx + 0.5 - cx) / r, dy = (wy + 0.5 - cy) / (r * 0.8), q = dx * dx + dy * dy;
      if (q <= 1) { t = Math.min(3, t + 1 + (dy < -0.3 && dx < 0.3 ? 1 : 0)) - (band === 2 ? 1 : 0); h += 1.5 * (1 - q); }
    }
    // buried masonry in massive interiors
    if (surf.dist[i] > 23 && fbm(seed ^ 0xea, wx, wy, 28, 2) > 0.5) {
      masonryCell(seed ^ 0xeb, wx, wy, cell);
      const mo = cell[2] === 0 || cell[3] === 0; t = mo ? 0 : 1 + (cell[0] + cell[1]) % 2; h = mo ? 1 : 2.5;
    }
    buf.set(x, y, D[Math.max(0, Math.min(D.length - 2, t))], ctx.mat, h, 0);
  }
  paintMossCap(ctx, RS.moss, { maxT: 11, minSky: 0.25 });

  // roots below the eroded underside
  const air = (x, y) => !surf.solid(x, y) && !buf.covered(x, y) && x >= 0 && y >= 0 && x < surf.w && y < surf.h;
  const strand = (sx, sy, len, r0, sway, k) => {
    for (let s = 0; s < len; s++) {
      const f = s / len, r = Math.max(0.5, r0 * (1 - f * 0.85));
      const cx = sx + 0.5 + Math.sin((s + k * 13) * 0.33) * sway * f;
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
        const v = (x + 0.5 - cx) / r;
        if (Math.abs(v) > 1 || !air(x, sy + s)) continue;
        const tone = v < -0.6 && r0 > 1.5 ? 2 : v > 0.35 ? 0 : 1;
        buf.set(x, sy + s, RT[tone], ctx.mat, 3 + (1 - Math.abs(v)) * r, 0, v * 0.75, 0);
      }
    }
  };
  for (const [x, y] of surf.undersides) {
    if (!ctx.own(x, y)) continue;
    const wx = x + ox;
    // lowest painted pixel of this column (after erosion)
    let by = y; while (by > 0 && !buf.covered(x, by) && surf.up[by * w + x] > 1) by--;
    if (!buf.covered(x, by)) continue;
    const thick = surf.up[y * w + x];
    const r = rand01(seed ^ 0xec, wx, 0);
    if (thick >= 22 && r < 0.035) strand(x, by + 1, 9 + Math.floor(rand01(seed ^ 0xed, wx, 1) * 15), 2 + rand01(seed ^ 0xee, wx, 2), 2, wx);
    else if (r > 0.94) strand(x, by + 1, 4 + Math.floor(rand01(seed ^ 0xef, wx, 3) * 7), 1.1, 1.5, wx);
    else if (r > 0.88) strand(x, by + 1, 3 + Math.floor(rand01(seed ^ 0xf0, wx, 4) ** 2 * 12), 0.5, 1, wx);
  }
}

registerMaterialPainter(MAT.EARTH, paintEarth);
