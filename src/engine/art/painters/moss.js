// Moss cap: the signature top surface (Emberwick content digest §2.4, techniques only).
// Lumps every ~11 px with superellipse profiles, bald stretches from a swell noise, thickness
// scaled by sky exposure, a crown highlight, cellular clumps lit on top, the lower 2 px lip
// always darkest, side spill and sparse blades. Non-colliding: crowns rise 1-2 px above the
// tile top and spill hangs over edges, which hides the 16 px grid (D9). DOM-free. Owner: ART.

import { fbm, hash3, rand01 } from '../../core/rng.js';
import { RAMPS } from '../palette.js';
import { lump } from '../kit.js';

/**
 * Thickness of the cap at world column wx (0 = bald).
 * @param {number} seed @param {number} wx @param {number} sky 0..1 @param {number} maxT max thickness px
 * @returns {number}
 */
export function capThickness(seed, wx, sky, maxT) {
  const j0 = Math.floor(wx / 11);
  let best = 0;
  for (let j = j0 - 2; j <= j0 + 2; j++) {
    const swell = fbm(seed ^ 0x6d0f, j * 5, 0, 4, 2);
    if (swell < 0.32) continue;                                 // bald stretch
    const big = rand01(seed, j, 31) > 0.78 ? 1 : 0;
    const cx = j * 11 + 5 + (rand01(seed, j, 32) - 0.5) * 6;
    const hw = 4 + rand01(seed, j, 33) * 3.5 + 6 * big;
    const p = 1.4 + rand01(seed, j, 34) * 1.2;                  // 1.4 pointed .. 2.6 boxy
    const th = (2 + (swell - 0.32) * 9 + big * 3) * (0.35 + 0.65 * sky);
    const v = th * lump((wx + 0.5 - cx) / hw, p);
    if (v > best) best = v;
  }
  return Math.min(maxT, best);
}

/**
 * Paint a moss cap over every top run of the current material whose sky exposure is at least
 * `minSky`. Writes into solid pixels near the top and spills 1-2 px of crown into the air above.
 * @param {import('./index.js').PaintCtx} ctx
 * @param {string} rampName e.g. 'preta.grave_moss'
 * @param {{ maxT?: number, minSky?: number, blades?: boolean, spill?: boolean, h?: number }} [o]
 */
export function paintMossCap(ctx, rampName, o = {}) {
  const { buf, surf, seed, ox, oy } = ctx, R = RAMPS[rampName], top = R.length - 1;
  const maxT = o.maxT ?? 9, minSky = o.minSky ?? 0.25, H = o.h ?? 6;
  const air = (x, y) => !surf.solid(x, y);
  const put = (x, y, t, h, up) => {
    const c = R[Math.max(0, Math.min(top - 1, t))];            // play layer stops at step 4 (LOCK 1.6)
    if (up) buf.set(x, y, c, ctx.mat, h, 0, 0, -0.62); else buf.set(x, y, c, ctx.mat, h, 0);
  };
  for (const [x, y, sky] of surf.tops) {
    if (!ctx.own(x, y) || sky < minSky) continue;
    const wx = x + ox, wy = y + oy;
    const T = capThickness(seed, wx, sky, maxT);
    if (T < 1) continue;
    const shade = sky < 0.55 ? -1 : 0;                         // shaded tops a step darker (no gold ramp: 3-ramp rule)
    const ti = Math.max(1, Math.round(T));
    for (let d = 0; d < ti; d++) {
      const yy = y + d;
      if (!ctx.own(x, yy)) break;
      const f = d / ti;
      // cellular clumps 9 x 7 px: top half lit, bottom shaded, 30% dark
      const cx = Math.floor(wx / 9), cy = Math.floor((wy + d) / 7);
      const cell = hash3(seed ^ 0x2c1, cx, cy) % 100, cdy = ((wy + d) % 7 + 7) % 7;
      let t = f < 0.42 ? 2 : f < 0.8 ? 1 : 0;
      if (cell < 30) t -= 1; else if (cdy < 3 && f < 0.8) t += 1;
      if (d < 2 && ti > 2) t = 3 - (fbm(seed ^ 0x77, wx, 0, 5) < 0.35 ? 1 : 0);   // crown, with dull notches
      if (d >= ti - 2) t = 0;                                   // lower lip: always the darkest step
      put(x, yy, t + shade, H + (ti - d) * 0.5, d === 0);
    }
    // crown rises above the tile top (non-colliding)
    const rise = T >= 6 ? 2 : T >= 3.5 ? 1 : 0;
    for (let r = 1; r <= rise; r++) if (air(x, y - r) && !buf.covered(x, y - r)) put(x, y - r, 2 + shade, H + ti * 0.5 + r, true);
    // sparse blades, 1 px wide, 2-3 px tall, clustered in pairs
    if (o.blades ?? true) {
      const b = hash3(seed ^ 0xb1ade, wx, 0) % 100;
      if (b < 9 && T > 2) {
        const len = 2 + (b % 2);
        for (let r = 1; r <= len; r++) { const yy = y - rise - r; if (air(x, yy) && !buf.covered(x, yy)) put(x, yy, r === len ? 2 + shade : 1 + shade, H + ti, false); }
      }
    }
    // side spill: where the run ends, moss hangs down the face 2-6 px
    if (o.spill ?? true) {
      for (const dir of [-1, 1]) {
        if (!air(x + dir, y)) continue;
        const len = 2 + (hash3(seed ^ 0x5b, wx, dir) % 5);
        for (let d = 0; d < len; d++) {
          const yy = y + d;
          if (!air(x + dir, yy) || buf.covered(x + dir, yy)) break;
          if (d > 0 && rand01(seed ^ 0x5c, wx + dir, wy + d) < 0.18) break;
          put(x + dir, yy, d < 1 ? 1 + shade : 0, H - 1, false);
        }
      }
    }
  }
}
