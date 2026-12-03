// The colours a body is drawn in right now. Owner: R10 (KILL; docs/reviews/round-10/KILL.md). DOM-free.
//
// bodyColours(e, tick, out) fills `out` with samples of the enemy's CURRENT frame (art/view.js pickFrame: the same
// frame the view draws this tick), spread evenly over its painted pixels, and returns how many it wrote. The kill
// burst (src/game/fx/fx.js) throws chips in these colours, so every enemy type, in every realm, sheds its own paint
// and no table of colours per enemy exists anywhere. A body its layer draws itself (its shared frames are empty: the
// Garland Swarm's flowers) says which sprites it is made of with `e.lookBufs()`. Ink and shadow pixels are skipped
// while there are enough brighter ones: a near-black chip does not show on a dark room.
// Reads only; runs on a death, not every tick; no randomness (the samples are a fixed stride over the pixels).

import { pickFrame } from './art/view.js';

const DARK = 70;   // 0..255 luma under which a pixel counts as ink and shadow: a chip that dark is lost on a dark wall
const ONE = [null];
const luma = (c, o) => (c[o] * 3 + c[o + 1] * 6 + c[o + 2]) / 10;

/** the sprite buffers a body is made of this tick @returns {any[]} */
export function bodyBufs(e, tick) {
  if (typeof e.lookBufs === 'function') return e.lookBufs();
  ONE[0] = pickFrame(e, tick).frame.cr.buf;
  return ONE;
}

/**
 * @param {any} e an Enemy (type, anim, facing ... as the view reads them) @param {number} tick
 * @param {Int32Array | number[]} out 0xRRGGBB samples @returns {number} samples written (0: no art for this body)
 */
export function bodyColours(e, tick, out) {
  let bufs;
  try { bufs = bodyBufs(e, tick); } catch { return 0; }
  const want = out.length;
  let lit = 0, any = 0;
  for (let b = 0; b < bufs.length; b++) {
    const c = bufs[b].color;
    for (let o = 0; o < c.length; o += 4) if (c[o + 3] !== 0) { any++; if (luma(c, o) >= DARK) lit++; }
  }
  const useLit = lit >= want, pool = useLit ? lit : any;
  if (pool === 0) return 0;
  const n = Math.min(want, pool);
  let seen = 0, k = 0;
  for (let b = 0; b < bufs.length && k < n; b++) {
    const c = bufs[b].color;
    for (let o = 0; o < c.length && k < n; o += 4) {
      if (c[o + 3] === 0 || (useLit && luma(c, o) < DARK)) continue;
      // the k-th sample sits in the middle of the k-th of n equal runs of the pool
      if (seen === Math.floor(((k + 0.5) * pool) / n)) out[k++] = (c[o] << 16) | (c[o + 1] << 8) | c[o + 2];
      seen++;
    }
  }
  return k;
}
