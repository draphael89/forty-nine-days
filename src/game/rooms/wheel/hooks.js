// Hub of the Wheel room hooks: the bake (every layer from src/game/art/wheel/arena.js) and the runtime (the ledge
// lamps the soul lit in the hub, their flames on seeded 3-7 Hz clocks; dust in the cold beam). The boss and its
// effects are drawn by the boss view (src/game/bosses/knot/view.js), not here. DOM-free. Owner: HUB + FINALE (R5).

import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { hash2 } from '../../../engine/core/rng.js';
import { paintBackdrop, paintRim, paintDoorWall, paintDisc, paintFrame, LEDGE_LAMPS, C, L, FLOOR } from '../../art/wheel/arena.js';
import { hubView } from '../../hub/view.js';

/** which ledge places burn for N lit niches: spread evenly over the 49 (stable by index, never by list order) */
export function ledgeLit(n) {
  const out = new Uint8Array(49), k = Math.max(0, Math.min(49, n | 0));
  for (let i = 0; i < k; i++) out[Math.floor((i * 49) / k + 49 / (2 * k)) % 49] = 1;
  return out;
}

/** hooks.bake: replace the default bake with the arena's layers; append one light per 7 burning ledge lamps */
export function bakeArena(room, baked, seed) {
  seed >>>= 0;
  const v = hubView();
  baked.layers.length = 0;
  baked.layers.push(
    { layer: LAYER.FAR0, buf: paintBackdrop(seed ^ 0x1a), x: 0, y: 0 },
    { layer: LAYER.FAR1, buf: paintRim(seed ^ 0x2b, { links: v.links }), x: 0, y: 0 },
    { layer: LAYER.BACK, buf: paintDoorWall(seed ^ 0x3c), x: 0, y: 0 },
    { layer: LAYER.PLAY, buf: paintDisc(seed ^ 0x4d), x: 0, y: 0 },
    { layer: LAYER.FG, buf: paintFrame(seed ^ 0x5e), x: 0, y: 0 },
  );
  // the ledge lamps light as one warm band: an aggregated light per group of burning lamps (32-light budget)
  const lit = ledgeLit(v.lamps);
  for (let g = 0; g < 7; g++) {
    let n = 0, sx = 0; for (let i = g * 7; i < g * 7 + 7; i++) if (lit[i]) { n++; sx += LEDGE_LAMPS[i][0]; }
    if (n) baked.lights.push({ id: 300 + g, x: sx / n, y: L.LEDGE_Y - 6, z: 16, radius: 70 + n * 8, color: C.lamp[3], intensity: 0.12 + n * 0.06, flicker: 0.1, castsShadow: false, kind: 'lamp' });
  }
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'water', 'grade', 'fogColors']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];
  return baked;
}

/** hooks.runtime */
export function createArenaRuntime(deps) {
  const seed = deps.seed >>> 0, lit = ledgeLit(hubView().lamps);
  const P = new Int32Array(49 * 2);
  for (let i = 0; i < 49; i++) { P[i * 2] = 9 + (hash2(seed ^ 0xa1, i) % 12); P[i * 2 + 1] = hash2(seed ^ 0xa2, i) % 64; }
  let tick = 0, drawn = 0;
  return {
    update(dt, t) { tick = t; },
    draw(r, t) {
      drawn = 0;
      for (let i = 0; i < 49; i++) {
        if (!lit[i]) continue;
        const x = LEDGE_LAMPS[i][0], y = LEDGE_LAMPS[i][1], s = hash2(seed ^ (i * 977), ((t + P[i * 2 + 1]) / P[i * 2]) | 0) & 3;
        r.rect(x, y - 1, 1, 1, LAYER.FAR1, 60, C.lamp[3], MAT.FLAME, 0.9, 8);
        if (s === 1) r.rect(x, y - 2, 1, 1, LAYER.FAR1, 60, C.lamp[4], MAT.FLAME, 1, 8);
        else if (s === 2) r.rect(x + 1, y - 2, 1, 1, LAYER.FAR1, 60, C.lamp[4], MAT.FLAME, 1, 8);
        else if (s === 3) r.rect(x - 1, y - 2, 1, 1, LAYER.FAR1, 60, C.lamp[4], MAT.FLAME, 1, 8);
        drawn++;
      }
      // dust turning slowly in the cold beam (mist 2-3, low emissive: never #ffffff, LOCK 3.5)
      for (let i = 0; i < 14; i++) {
        const h = hash2(seed ^ 0xd5, i), sp = 1 + (h & 3), y = 40 + ((((t * sp) >> 3) + (h >> 4)) % (FLOOR - 50)), x = 320 + (((h >> 12) % 36) - 18) + Math.round(Math.sin((t + i * 40) / 50) * 3);
        r.rect(x, y, 1, 1, LAYER.BACK, 230, i & 1 ? C.mist[3] : C.mist[2], MAT.FX_MOTE, 0.15, 2);
      }
    },
    exit() {},
    info: () => ({ tick, lamps: drawn }),
  };
}
