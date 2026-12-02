// Old wood planks (MAT.WOOD): decks, one-way shelves and boarded walls. DOM-free. Owner: ART.
// Strict side view (LOCK 5.1): planks run horizontally with NO perspective stripes; a deck is one
// plank seen edge-on with a 1-2 px lit lip. Grain runs along the growth axis (noise stretched
// ~5x in x, thresholded into streaks >= 3 px long), tone per plank, a 1 px dark gap between
// planks and at butt joints, knots (dark centre, lit ring), nail heads beside joints, rounded
// worn corners at free ends, posts every ~64 px on boarded walls, the lowest course in shadow.
//
// Ramps (3 per material, LOCK 1.6):
//   preta rust_copper (wood) + soot (gaps, nails)
//   hub   faded_maroon (lacquered wood) + wet_stone (gaps, nails)

import { fbm, hash3, rand01 } from '../../core/rng.js';
import { MAT } from '../materials.js';
import { RAMPS } from '../palette.js';
import { bulge } from '../pixelbuf.js';
import { blockTone } from '../kit.js';
import { registerMaterialPainter } from './index.js';

export const WOOD_RAMPS = {
  preta: { wood: 'preta.rust_copper', dark: 'preta.soot' },
  hub: { wood: 'hub.faded_maroon', dark: 'hub.wet_stone' },
};
const rampsFor = (set) => WOOD_RAMPS[set] ?? WOOD_RAMPS.preta;

/** @param {import('./index.js').PaintCtx} ctx */
export function paintWood(ctx) {
  const { buf, surf, seed, ox, oy, x0, y0, x1, y1 } = ctx;
  const RS = rampsFor(ctx.set), W = RAMPS[RS.wood], K = RAMPS[RS.dark], lipMax = W.length - 2;
  const w = surf.w;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!ctx.own(x, y)) continue;
    const i = y * w + x, wx = x + ox, wy = y + oy;
    const up = surf.up[i], dn = surf.dn[i], lf = surf.lf[i], rt = surf.rt[i];
    const thick = up + dn - 1;
    // worn corners at free ends
    if ((lf === 1 || rt === 1) && (up === 1 || dn === 1)) continue;
    // plank courses: a deck (<= 8 px) is one plank; walls stack 5/6 px courses from the mass top
    let course, ly, ph;
    if (thick <= 8) { course = 0; ly = up - 1; ph = thick; }
    else {
      const topY = wy - (up - 1);
      let yy = topY, c = 0;
      for (;;) { const hh = 5 + (hash3(seed ^ 0x9c, c, topY) & 1); if (wy < yy + hh) { ly = wy - yy; ph = hh; break; } yy += hh; c++; }
      course = c + topY * 7;
    }
    // boards along x: butt joints every ~40 px (±12 jitter), staggered by a per-course shift
    const shift = hash3(seed ^ 0x5f, course, 1) % 40;
    const jx = (k) => k * 40 + shift + ((hash3(seed ^ 0x60, course, k) % 25) - 12);
    let bx = Math.floor((wx - shift) / 40);
    if (wx < jx(bx)) bx--; else if (wx >= jx(bx + 1)) bx++;
    const start = jx(bx), len = jx(bx + 1) - start;
    const lx = wx - start;
    const gapRow = thick > 8 && ly === 0 && up > 1;
    const joint = lx === 0;
    // posts on boarded walls
    const post = thick > 8 && ((wx % 64) + 64) % 64 < 4 && hash3(seed ^ 0x70, Math.floor(wx / 64), 0) % 3 !== 0;
    let c, h;
    if (gapRow || (joint && !post)) { c = K[0]; h = 0.5; }
    else if (post) {
      const pl = ((wx % 64) + 64) % 64;
      c = W[pl === 0 ? 2 : pl === 3 ? 0 : 1]; h = 4.5;
    } else {
      let t = Math.max(1, Math.min(2, blockTone(seed ^ 0x61, bx, course, 1, 1)));
      if (ly === 0 || up === 1) t += 1;                          // lit top edge of each plank
      if (ly === ph - 1) t -= 1;                                  // shadow row under each plank
      if (thick > 8 && dn <= ph) t -= 1;                          // lowest course in shadow
      const g = fbm(seed ^ 0x62, wx * 0.18, wy * 1.6, 3, 2);
      if (g < 0.3 && ly > 0 && ly < ph - 1) t -= 1;               // grain streaks along x
      // knots: dark centre, lit ring
      if (hash3(seed ^ 0x63, bx, course) % 4 === 0 && ph >= 4) {
        const kx = start + 4 + (hash3(seed ^ 0x64, bx, course) % Math.max(1, len - 8)), ky = Math.floor(ph / 2);
        const dx = (lx + start - kx) / 2.2, dy = (ly - ky) / 1.2, q = dx * dx + dy * dy;
        if (q < 0.35) t = 0; else if (q < 1.1) t = Math.max(t, 2);
      }
      c = W[Math.max(0, Math.min(lipMax, t))];
      h = 3 + bulge(ph > 1 ? ly / (ph - 1) : 0.5, 1);
      // nail heads two px in from each joint, mid-plank
      if ((lx === 2 || lx === len - 3) && ly === Math.floor(ph / 2) && hash3(seed ^ 0x65, bx, course) % 3 !== 0) { c = K[1]; h = 3.5; }
    }
    buf.set(x, y, c, ctx.mat, h, 0);
  }
}

registerMaterialPainter(MAT.WOOD, paintWood);
