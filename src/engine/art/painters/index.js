// Material painters: one painter per material id (optionally per theme), run over a SURFACE
// (kit.surfaceOf: distance to air / edges / sky exposure per pixel), so blocks, moss caps and
// roots span tiles and hide the 16 px grid (D9). DOM-free, bake time. Owner: ART (R3).
//
//   registerMaterialPainter(mat, fn, { theme = '*' })
//   paintSurface(buf, surf, { seed, set, theme, plane, ox, oy })   paint every material present
//   installTilePainters(registerTilePainter)                      adapter for world/bake.js (opt-in)
//
// Technique source: Emberwick content digest §2.2-2.5 (surface inputs, theme:MAT lookup with a
// '*:MAT' fallback, masonry / moss cap / ground recipes). No Emberwick code was read.

import { PixelBuf } from '../pixelbuf.js';
import { MAT } from '../materials.js';
import { surfaceOf } from '../kit.js';

/**
 * @typedef {Object} PaintCtx
 * @property {PixelBuf} buf
 * @property {import('../kit.js').Surface} surf   same size as buf
 * @property {number} mat      material id being painted
 * @property {number} seed     room / piece seed (uint32)
 * @property {string} set      palette set ('hub', 'preta', ...); painters fall back to 'hub' ramps
 * @property {string} theme    room theme ('*' = default)
 * @property {'play'|'back'} plane
 * @property {number} ox @property {number} oy   world px of buf (0, 0): lattices and noise use world px
 * @property {number} x0 @property {number} y0 @property {number} x1 @property {number} y1  bbox of this material (inclusive-exclusive)
 * @property {(x: number, y: number) => boolean} own   pixel is this material in the surface
 */
/** @typedef {(ctx: PaintCtx) => void} MaterialPainter */

/** @type {Map<string, MaterialPainter>} key `${theme}:${mat}` */
const PAINTERS = new Map();

/** @param {number} mat @param {MaterialPainter} fn @param {{ theme?: string }} [o] */
export function registerMaterialPainter(mat, fn, o = {}) { PAINTERS.set(`${o.theme ?? '*'}:${mat}`, fn); }

/** @param {number} mat @param {string} [theme] @returns {MaterialPainter | undefined} */
export const materialPainter = (mat, theme = '*') => PAINTERS.get(`${theme}:${mat}`) ?? PAINTERS.get(`*:${mat}`);

export const paintedMaterials = () => [...new Set([...PAINTERS.keys()].map((k) => Number(k.split(':')[1])))];

/**
 * Paint every material present in `surf` into `buf` with its registered painter, then derive
 * normals (side view: relief toward the camera, strength 0.5 play / 0.4 back).
 * @param {PixelBuf} buf
 * @param {import('../kit.js').Surface} surf
 * @param {{ seed?: number, set?: string, theme?: string, plane?: 'play'|'back', ox?: number, oy?: number, normals?: boolean, bbox?: number[] }} [o]
 *   bbox: [x0, y0, x1, y1] limit the per-pixel pass (the tile adapter paints only the centre tile)
 * @returns {{ painted: number[], missing: number[] }}
 */
export function paintSurface(buf, surf, o = {}) {
  const { w, h, mat } = surf;
  /** @type {Map<number, number[]>} */
  const boxes = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = mat[y * w + x];
    if (!m) continue;
    let b = boxes.get(m);
    if (!b) { b = [x, y, x + 1, y + 1]; boxes.set(m, b); }
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x + 1 > b[2]) b[2] = x + 1; if (y + 1 > b[3]) b[3] = y + 1;
  }
  const painted = [], missing = [];
  // stable order: by material id, so adding a material never reorders the others' writes
  for (const m of [...boxes.keys()].sort((a, b) => a - b)) {
    const fn = materialPainter(m, o.theme ?? '*');
    if (!fn) { missing.push(m); continue; }
    let [x0, y0, x1, y1] = boxes.get(m);
    if (o.bbox) { x0 = Math.max(x0, o.bbox[0]); y0 = Math.max(y0, o.bbox[1]); x1 = Math.min(x1, o.bbox[2]); y1 = Math.min(y1, o.bbox[3]); if (x1 <= x0 || y1 <= y0) continue; }
    fn({ buf, surf, mat: m, seed: (o.seed ?? 1) >>> 0, set: o.set ?? 'hub', theme: o.theme ?? '*', plane: o.plane ?? 'play',
      ox: o.ox ?? 0, oy: o.oy ?? 0, x0, y0, x1, y1, own: (x, y) => x >= 0 && y >= 0 && x < w && y < h && mat[y * w + x] === m });
    painted.push(m);
  }
  if (o.normals ?? true) buf.deriveNormals({ strength: (o.plane ?? 'play') === 'back' ? 0.4 : 0.5 });
  return { painted, missing };
}

/**
 * Adapter for world/bake.js (PHYS). Opt-in: the INTEGRATOR calls
 * `installTilePainters(registerTilePainter)` once at boot. TileCtx carries no map, only the four
 * `open` flags, so each tile is painted from a 3x3-tile local surface built from those flags
 * (corners assumed solid when both adjacent edges are). Lattices and noise use world px and the
 * room seed, so blocks still span tiles. Distances beyond one tile and sky exposure are
 * approximations: see docs/contract-requests.md (R3 ART -> PHYS: a surface on TileCtx).
 * Spill (drips, moss crowns, roots) is written only into pixels that are open air and still empty.
 * @param {(plane: 'play'|'back', mat: number, fn: (ctx: any) => void) => void} register
 * @param {{ mats?: number[] }} [o]
 */
export function installTilePainters(register, o = {}) {
  const T = 16, S = T * 3;
  const mats = o.mats ?? paintedMaterials();
  const tmp = new PixelBuf(S, S), mask = new Uint8Array(S * S);
  for (const plane of /** @type {Array<'play'|'back'>} */ (['play', 'back'])) {
    for (const m of mats) {
      if (plane === 'back' && m !== MAT.BACKWALL) continue;
      if (plane === 'play' && m === MAT.BACKWALL) continue;
      register(plane, m, (ctx) => {
        const op = ctx.open;
        const solidN = [!op.left && !op.up, !op.up, !op.right && !op.up, !op.left, true, !op.right, !op.left && !op.down, !op.down, !op.right && !op.down];
        mask.fill(0);
        // one-way ledges (TK.ONEWAY = 2) are a 6 px deck on the tile top, joined only sideways
        const deck = ctx.kind === 2 ? 6 : T;
        if (deck < T) { solidN[0] = solidN[1] = solidN[2] = solidN[6] = solidN[7] = solidN[8] = false; }
        for (let k = 0; k < 9; k++) if (solidN[k]) { const tx = k % 3, ty = (k / 3) | 0; for (let y = 0; y < deck; y++) mask.fill(ctx.mat, (ty * T + y) * S + tx * T, (ty * T + y) * S + tx * T + T); }
        tmp.reset();
        const surf = surfaceOf(mask, S, S, { skyDist: 32, edgeSolid: 'all', noLists: true });
        // only the centre tile's columns get top / underside work (cap, blades, spill, drips, roots)
        for (let y = 0; y < S; y++) for (let x = T; x < 2 * T; x++) {
          const i = y * S + x;
          if (!mask[i]) continue;
          if (surf.up[i] === 1 && y >= T && y < 2 * T) surf.tops.push([x, y, surf.sky(x, y)]);
          if (surf.dn[i] === 1 && y >= T && y < 2 * T && y < S - 1) surf.undersides.push([x, y]);
        }
        paintSurface(tmp, surf, { seed: ctx.roomSeed, set: ctx.palette, plane, ox: ctx.px - T, oy: ctx.py - T, normals: false, bbox: [T, T, 2 * T, 2 * T] });
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const i = y * S + x;
          if (!tmp.color[i * 4 + 3]) continue;
          const inTile = x >= T && x < 2 * T && y >= T && y < 2 * T;
          const wx = ctx.px - T + x, wy = ctx.py - T + y;
          if (!inTile && (mask[i] || ctx.buf.covered(wx, wy))) continue;
          if (!ctx.buf.inside(wx, wy)) continue;
          const o4 = i * 4, t4 = (wy * ctx.buf.w + wx) * 4;
          for (let c = 0; c < 4; c++) { ctx.buf.color[t4 + c] = tmp.color[o4 + c]; ctx.buf.data[t4 + c] = tmp.data[o4 + c]; }
          ctx.buf.hf[wy * ctx.buf.w + wx] = tmp.hf[i]; ctx.buf.nlock[wy * ctx.buf.w + wx] = tmp.nlock[i];
        }
      });
    }
  }
}
