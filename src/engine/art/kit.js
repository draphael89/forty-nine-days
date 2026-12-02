// Painting kit: the helpers every painter shares, on top of PixelBuf. DOM-free (bake time; most
// helpers allocate and are NOT for per-frame code, except toneStep/blockTone/stepColorFast).
// Owner: ART (R3).
//
//   ramp painting with cluster texture   toneStep(), blockTone(), rampTone()
//   colour stepping along a ramp         stepColor(), rampIndexOf()
//   stamps (1-px detail that never rotates)  defineStamp()
//   distance fields for material painters    surfaceOf() (+ maskFromBuf, maskFromTiles)
//
// Sources: the user's procedural-pixel-art skill (cluster rule: "threshold fbm so patches are
// 3 px or more across, or pick one tone per brick"), and the Emberwick content digest §2.2 (the
// per-pixel surface a material painter receives: solid, up/dn/lf/rt run lengths, dist to air,
// distOut, sky exposure, roofed, top/underside runs). Techniques only; no Emberwick code was read.

import { fbm, hash3, rand01 } from '../core/rng.js';
import { RAMPS } from './palette.js';

// ---- cluster texture ---------------------------------------------------------------------------

/**
 * -1, 0 or +1 ramp step for pixel (x, y) from thresholded fbm: patches, never per-pixel flecks.
 * With scale >= 4 the patches are >= 3 px across in practice; `PixelBuf.cleanup({minCluster: 3})`
 * removes the rare smaller islands. tools/checks/art.mjs measures it (control: rand01 per pixel).
 * @param {number} seed @param {number} x world px @param {number} y world px
 * @param {number} [scale] patch size px @param {number} [hi] threshold for +1 @param {number} [lo] threshold for -1
 */
export function toneStep(seed, x, y, scale = 6, hi = 0.66, lo = 0.32) {
  const n = fbm(seed, x, y, scale, 2, 0.5);
  return n > hi ? 1 : n < lo ? -1 : 0;
}

/**
 * Tone of a whole block / brick / plank: a property of the block, not the pixel (digest §2.3).
 * Low-frequency patch noise sampled at the block centre picks the base, the block id nudges ±1.
 * @param {number} seed @param {number} bx block id x (or centre px) @param {number} by block id y
 * @param {number} base ramp index @param {number} [spread] max nudge
 */
export function blockTone(seed, bx, by, base, spread = 1) {
  const patch = fbm(seed ^ 0x51ed27, bx * 3, by * 3, 24, 2) > 0.55 ? 1 : 0;
  const r = rand01(seed, bx, by);
  const nudge = r < 0.22 ? -1 : r > 0.82 ? 1 : 0;
  return base + patch + Math.max(-spread, Math.min(spread, nudge));
}

/** Clamp a tone into a ramp's index range. @param {string} rampName @param {number} t */
export const rampTone = (rampName, t) => RAMPS[rampName][Math.max(0, Math.min(RAMPS[rampName].length - 1, t | 0))];

// ---- colour stepping ---------------------------------------------------------------------------

/** @type {Map<number, [string, number]>} colour -> [ramp, index] (first ramp that holds it) */
let INDEX = null;
function index() {
  if (INDEX) return INDEX;
  INDEX = new Map();
  for (const [name, cols] of Object.entries(RAMPS)) cols.forEach((c, i) => { if (!INDEX.has(c)) INDEX.set(c, [name, i]); });
  return INDEX;
}

/** [ramp name, index] of a palette colour, or null when the colour is on no ramp. */
export const rampIndexOf = (c) => index().get(c) ?? null;

/**
 * The colour `d` steps along the ramp that holds `c` (clamped to the ramp). Colours on no ramp
 * come back unchanged. Inner separations use stepColor(c, -1) (one ramp step darker).
 * @param {number} c 0xRRGGBB @param {number} d steps (+ lighter, - darker)
 */
export function stepColor(c, d) {
  const hit = index().get(c);
  if (!hit) return c;
  const r = RAMPS[hit[0]];
  return r[Math.max(0, Math.min(r.length - 1, hit[1] + d))];
}

// ---- stamps ------------------------------------------------------------------------------------

/**
 * A tiny hand-painted grid. Each row is a string; each character maps through `key` to a Spec
 * (or null / '.' / ' ' for empty). Stamps are painted with `PixelBuf.stamp(st, x, y, {flipX})`.
 * @param {string[]} rows
 * @param {Record<string, import('./pixelbuf.js').Spec | null>} key
 * @returns {{ w: number, h: number, cells: Array<import('./pixelbuf.js').Spec | null> }}
 */
export function defineStamp(rows, key) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const cells = new Array(w * h).fill(null);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.' || ch === ' ') continue; if (!(ch in key)) throw new Error(`stamp char '${ch}' not in key`); cells[y * w + x] = key[ch]; } });
  return { w, h, cells };
}

// ---- surfaces: distance fields for material painters ---------------------------------------------

/**
 * @typedef {Object} Surface
 * @property {number} w @property {number} h
 * @property {Uint8Array} mat    material id per pixel (0 = air)
 * @property {Uint16Array} up    distance to the solid run's end going up: 1 = top row of the run
 * @property {Uint16Array} dn    ... going down (1 = bottom row / underside)
 * @property {Uint16Array} lf    ... going left (1 = left face)
 * @property {Uint16Array} rt    ... going right (1 = right face)
 * @property {Float32Array} dist     solid pixels: Euclidean-ish distance to the nearest air pixel (air: 0)
 * @property {Float32Array} distOut  air pixels: distance to the nearest solid (solid: 0)
 * @property {(x: number, y: number) => number} sky    0..1 openness to the sky above the run top over (x, y)
 * @property {(x: number, y: number) => boolean} roofed  solid somewhere above the run top within `roofDist`
 * @property {Array<[number, number, number]>} tops        [x, y, sky] of every top-row pixel
 * @property {Array<[number, number]>} undersides          [x, y] of every underside pixel
 * @property {(x: number, y: number) => boolean} solid
 */

/**
 * Build the surface for a mask. Pixels outside the mask are air unless `edgeSolid` (rooms: the
 * sides and ceiling beyond the map are solid, ARCHITECTURE §6.1 "Edges").
 * @param {Uint8Array} mat material id per pixel, w*h
 * @param {number} w @param {number} h
 * @param {{ edgeSolid?: boolean | 'all', skyRays?: number, skyDist?: number, roofDist?: number, noLists?: boolean }} [o]
 *   noLists: skip building tops/undersides (the caller fills them for the region it paints)
 *   edgeSolid: true = sides and ceiling beyond the mask are solid (a room); 'all' = every side (a tile's local surface)
 * @returns {Surface}
 */
export function surfaceOf(mat, w, h, o = {}) {
  const all = o.edgeSolid === 'all', edgeSolid = !!o.edgeSolid, N = w * h;
  const S = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? edgeSolid && (all || y < h) : mat[y * w + x] !== 0);
  const up = new Uint16Array(N), dn = new Uint16Array(N), lf = new Uint16Array(N), rt = new Uint16Array(N);
  for (let x = 0; x < w; x++) {
    let run = edgeSolid ? 4096 : 0;
    for (let y = 0; y < h; y++) { const i = y * w + x; run = mat[i] ? Math.min(65535, run + 1) : 0; up[i] = run; }
    run = all ? 4096 : 0;
    for (let y = h - 1; y >= 0; y--) { const i = y * w + x; run = mat[i] ? Math.min(65535, run + 1) : 0; dn[i] = run; }
  }
  for (let y = 0; y < h; y++) {
    let run = edgeSolid ? 4096 : 0;
    for (let x = 0; x < w; x++) { const i = y * w + x; run = mat[i] ? Math.min(65535, run + 1) : 0; lf[i] = run; }
    run = edgeSolid ? 4096 : 0;
    for (let x = w - 1; x >= 0; x--) { const i = y * w + x; run = mat[i] ? Math.min(65535, run + 1) : 0; rt[i] = run; }
  }
  const dist = chamfer(mat, w, h, true, edgeSolid, all);
  const distOut = chamfer(mat, w, h, false, edgeSolid, all);

  const rays = o.skyRays ?? 9, maxD = o.skyDist ?? 128, roofD = o.roofDist ?? 160;
  /** @type {Map<number, number>} */
  const skyMemo = new Map();
  const topOf = (x, y) => (mat[y * w + x] ? y - up[y * w + x] + 1 : y + 1); // first solid row of the run (air: the row below)
  const sky = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    const ty = topOf(x, y), key = ty * w + x;
    const m = skyMemo.get(key);
    if (m !== undefined) return m;
    let open = 0;
    for (let k = 0; k < rays; k++) {
      const a = (-90 + (k / (rays - 1) - 0.5) * 120) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
      let px = x + 0.5, py = ty - 0.5, hit = false;
      for (let s = 0; s < maxD; s++) {
        px += dx; py += dy;
        if (py < 0) break;
        const ix = Math.floor(px), iy = Math.floor(py);
        if (S(ix, iy)) { hit = true; break; }
      }
      if (!hit) open++;
    }
    const v = open / rays;
    skyMemo.set(key, v);
    return v;
  };
  const roofed = (x, y) => { for (let yy = topOf(x, y) - 1, n = 0; yy >= -1 && n < roofD; yy--, n++) if (S(x, yy)) return true; return false; };
  const tops = [], undersides = [];
  if (!o.noLists) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!mat[i]) continue;
    if (up[i] === 1) tops.push([x, y, sky(x, y)]);
    if (dn[i] === 1 && y < h - 1) undersides.push([x, y]);
  }
  return { w, h, mat, up, dn, lf, rt, dist, distOut, sky, roofed, tops, undersides, solid: S };
}

/**
 * Two-pass 3-4 chamfer distance (divided by 3: within ~8% of Euclidean). `inside`: distance
 * from solid pixels to the nearest air; else from air pixels to the nearest solid.
 */
function chamfer(mat, w, h, inside, edgeSolid, all) {
  // padded grid: a 1 px border holds what lies beyond the buffer (air, or solid sides/ceiling with
  // edgeSolid, everywhere with 'all'), so the two passes run without bounds checks
  const INF = 1e9, W = w + 2, H = h + 2, g = new Float64Array(W * H);
  const edgeVal = (x, y) => ((edgeSolid && (all || y <= h)) === inside ? INF : 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    g[y * W + x] = border ? edgeVal(x, y) : ((mat[(y - 1) * w + x - 1] !== 0) === inside ? INF : 0);
  }
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) {
    const i = y * W + x; let v = g[i]; if (v === 0) continue;
    const a = g[i - 1] + 3, b = g[i - W] + 3, c = g[i - W - 1] + 4, d = g[i - W + 1] + 4;
    if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (d < v) v = d; g[i] = v;
  }
  for (let y = h; y >= 1; y--) for (let x = w; x >= 1; x--) {
    const i = y * W + x; let v = g[i]; if (v === 0) continue;
    const a = g[i + 1] + 3, b = g[i + W] + 3, c = g[i + W + 1] + 4, d = g[i + W - 1] + 4;
    if (a < v) v = a; if (b < v) v = b; if (c < v) v = c; if (d < v) v = d; g[i] = v;
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = g[(y + 1) * W + x + 1]; out[y * w + x] = v >= INF ? 999 : v / 3; }
  return out;
}

/** Material mask of a buffer's covered pixels. @param {import('./pixelbuf.js').PixelBuf} buf */
export function maskFromBuf(buf) {
  const m = new Uint8Array(buf.w * buf.h);
  for (let i = 0; i < m.length; i++) m[i] = buf.color[i * 4 + 3];
  return m;
}

/**
 * Pixel mask from a tile grid (e.g. a Tilemap's `kinds`/`mats`).
 * @param {(tx: number, ty: number) => number} matAt material id of a tile (0 = air)
 * @param {number} wT @param {number} hT @param {number} [tile]
 */
export function maskFromTiles(matAt, wT, hT, tile = 16) {
  const w = wT * tile, h = hT * tile, m = new Uint8Array(w * h);
  for (let ty = 0; ty < hT; ty++) for (let tx = 0; tx < wT; tx++) {
    const id = matAt(tx, ty);
    if (!id) continue;
    for (let y = 0; y < tile; y++) m.fill(id, (ty * tile + y) * w + tx * tile, (ty * tile + y) * w + tx * tile + tile);
  }
  return { mask: m, w, h };
}

/** Superellipse lump profile 0..1 (1 at the centre) for moss caps / mounds: |t|^p + y^p = 1. */
export const lump = (t, p = 2) => (Math.abs(t) >= 1 ? 0 : Math.pow(1 - Math.pow(Math.abs(t), p), 1 / p));

/** Deterministic per-cell value in 0..1 (shorthand used by painters). */
export const cell01 = (seed, a, b) => hash3(seed, a, b) / 4294967296;
