// Naraka foreground frame (FG, parallax 1.3): unlit near-black silhouettes at the edges of the frame, the realm's
// darkest ink, never #000000 (D10), no outlines (LOCK 2.2), 8-15 % of the view (LOCK 5.3, checked by naraka.mjs).
// Everything is authored in FG layer px. DOM-free, bake time only. Owner: NARAKA environment (R5).
//
//   paintHotFg(b, seed, o)   girders and hanging chains with hooks along the top; a broken stair rail, slag heaps and
//                            a fallen crucible along the bottom (S1-foundry-floor's frame)
//   paintColdFg(b, seed, o)  an icicle fringe along the top; ice rubble, frozen stumps and a broken fence along the
//                            bottom (S1-ice-plain, S1-breaking-floor)

import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, r01 } from './kit.js';

const M = MAT.FG_SILHOUETTE;

function putter(b, ink) {
  return (x, y) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.set(x, y, ink, M, 0, 0); };
}

/** a 3 px chain silhouette with an optional hook (links: 4 rows open, 2 rows edge-on) */
function fgChain(put, x, y0, y1, hookEnd) {
  for (let y = y0; y < y1; y++) { const k = (y - y0) % 6; if (k === 1 || k === 2) { put(x - 1, y); put(x + 1, y); } else put(x, y); if (k === 0 || k === 3) { put(x - 1, y); put(x + 1, y); } }
  if (hookEnd) { const P = [[0, 0], [0, 1], [0, 2], [1, 3], [1, 4], [1, 5], [0, 6], [-1, 7], [-2, 7], [-3, 6], [-3, 5], [-3, 4]]; for (const [dx, dy] of P) { put(x + dx, y1 + dy); put(x + dx + 1, y1 + dy); } }
}

/**
 * @param {{ topMax?: number, chains?: { x: number, len: number, hook?: boolean }[], girders?: { x: number, w: number, d: number }[],
 *           stairs?: { x0: number, x1: number, y0: number, y1: number }[], heaps?: { x: number, w: number, h: number }[],
 *           pots?: { x: number, s?: number }[], keepOut?: number[][] }} [o]
 */
export function paintHotFg(b, seed, o = {}) {
  const { w, h } = b, put = putter(b, R.iron[0]);
  // the camera rests at y 8 in a 23-tile room, so the FG layer's top ~10 rows sit above the view: depths start there
  const top0 = o.top0 ?? 10;
  const quiet = (x) => (o.keepOut ?? []).some(([a, c]) => x >= a && x <= c);
  // top: a thin iron edge with girders dropping at chosen places
  const girders = o.girders ?? [];
  if (o.noTop !== true) for (let x = 0; x < w; x++) {
    let d = top0 + 4 + Math.round(5 * fbm(seed + 1 >>> 0, x, 0, 50, 2));
    for (const g of girders) if (x >= g.x && x < g.x + g.w && !quiet(x)) d = Math.max(d, top0 + g.d - (x === g.x || x === g.x + g.w - 1 ? 2 : 0));
    for (let y = 0; y < d; y++) put(x, y);
    // rivet notches along a girder's lower edge
    for (const g of girders) if (x >= g.x && x < g.x + g.w && (x - g.x) % 9 === 4) put(x, d);
  }
  for (const c of o.chains ?? []) if (!quiet(c.x)) fgChain(put, c.x, 0, top0 + c.len, c.hook !== false);
  // bottom: a broken stair stringer with balusters (S1's lower left), heaps, a fallen crucible
  for (const s of o.stairs ?? []) {
    const n = Math.abs(s.x1 - s.x0);
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = Math.round(s.x0 + (s.x1 - s.x0) * u), y = Math.round(s.y0 + (s.y1 - s.y0) * u);
      for (let t = 0; t < 7; t++) put(x, y + t);                                    // the stringer
      for (let yy = y + 7; yy < h; yy++) if ((k % 40) < 3) put(x, yy);              // its legs
      if (k % 14 < 2) for (let t = 1; t < 22; t++) put(x, y - t);                   // balusters
      put(x, y - 22); put(x, y - 23);                                               // the hand rail
      if (k % 18 === 0) for (let t = 0; t < 6; t++) put(x + t, y + 7 + t);           // tread ends
    }
  }
  for (const p of o.heaps ?? []) {
    for (let xx = -p.w; xx <= p.w; xx++) {
      const t = xx / p.w, top = p.h * Math.pow(Math.max(0, 1 - t * t), 0.6) + 3 * fbm(seed + 31 >>> 0, p.x + xx, 0, 7, 1);
      for (let yy = 0; yy < top; yy++) put(p.x + xx, h - 1 - yy);
    }
  }
  for (const p of o.pots ?? []) {
    // a crucible on its side: a tapered drum and a bail
    const s = p.s ?? 1, W = Math.round(30 * s), H = Math.round(22 * s), by = h - 3;
    for (let yy = 0; yy < H; yy++) { const half = (H / 2) * (1 - 0.15 * (yy / H)) ; for (let xx = 0; xx < W; xx++) if (Math.abs(yy - H / 2) <= half * (1 - 0.15 * xx / W)) put(p.x + xx, by - H + yy); }
    for (let k = 0; k < 18; k++) { const a = Math.PI * 0.5 + Math.PI * k / 17; put(p.x - 2 + Math.round(Math.cos(a) * 6), by - H / 2 + Math.round(Math.sin(a) * (H / 2 + 3))); }
  }
  // a sill so the bottom edge is never a clean line (2-6 px)
  if (o.noBottom !== true) for (let x = 0; x < w; x++) { if (quiet(x)) continue; const l = 2 + Math.round(4 * fbm(seed + 6 >>> 0, x, 0, 40, 2)); for (let y = h - l; y < h; y++) put(x, y); }
  sides(put, seed, o.sides);
  for (const c of o.hang ?? []) fgChain(put, c.x, c.y, c.y + c.len, c.hook !== false);
}

/** vertical edge masses for tall rooms (layer px rects [x0, x1, y0, y1], ragged on the inner side) */
function sides(put, seed, list) {
  for (const [x0, x1, y0, y1] of list ?? []) {
    const left = x0 <= 0;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0), taper = Math.sin(Math.PI * t) ** 0.4;
      const e = Math.round((x1 - x0) * taper * (0.6 + 0.4 * fbm(seed + 41 >>> 0, 0, y, 26, 2)));
      if (left) for (let x = x0; x < x0 + e; x++) put(x, y); else for (let x = x1 - e; x < x1; x++) put(x, y);
    }
  }
}

/**
 * @param {{ topMax?: number, icicles?: number, masses?: { x: number, w: number, d: number }[], blocks?: { x: number, w: number, h: number }[],
 *           fences?: { x0: number, x1: number, y: number }[], stumps?: { x: number, h: number }[], chains?: { x: number, len: number, hook?: boolean }[], keepOut?: number[][] }} [o]
 */
export function paintColdFg(b, seed, o = {}) {
  const { w, h } = b, put = putter(b, R.ink[0]);
  const top0 = o.top0 ?? 10;
  const quiet = (x) => (o.keepOut ?? []).some(([a, c]) => x >= a && x <= c);
  const masses = o.masses ?? [], topMax = o.topMax ?? 34;
  const body = (x) => { let d = top0 + 2; for (const m of masses) { const u = (x - m.x) / m.w; d += m.d * Math.exp(-u * u * 2.4); } return d + 4 * fbm(seed + 9 >>> 0, x, 0, 36, 2); };
  // top: an ice lip with icicles of clustered lengths (runs of long ones, runs of stubs), each a tapered spike
  if (o.noTop !== true) for (let x = 0; x < w; x++) { const d = Math.round(body(x)); for (let y = 0; y < d; y++) put(x, y); }
  let x = o.noTop === true ? w : -3;
  while (x < w) {
    const k = r01(seed + 1, x, 0), tw = 3 + Math.floor(r01(seed + 2, x, 0) * 6), env = fbm(seed + 3 >>> 0, x, 0, 110, 2);
    let len = 2 + Math.round(topMax * Math.max(0, env - 0.18) * 1.5 * (0.15 + 0.85 * k * k));
    if (quiet(x)) len = Math.min(len, 6);
    const y0 = Math.round(body(x + tw / 2)) - 1;
    for (let dx = 0; dx < tw; dx++) { const u = (dx + 0.5) / tw, l = Math.round(len * Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) * 2), 0.7)); for (let y = 0; y < l; y++) put(x + dx, y0 + y); }
    x += tw + (r01(seed + 4, x, 0) > 0.7 ? 2 : 0);
  }
  for (const c of o.chains ?? []) if (!quiet(c.x)) fgChain(put, c.x, 0, top0 + c.len, c.hook !== false);
  // bottom: ice blocks (rounded rubble with a lean), frozen stumps (a figure's legs and hips, cut off), a broken fence
  for (const bl of o.blocks ?? []) {
    for (let xx = 0; xx < bl.w; xx++) {
      const t = xx / bl.w, top = bl.h * (0.75 + 0.25 * Math.sin(t * Math.PI)) - Math.abs(t - 0.3) * 6 + 2 * fbm(seed + 21 >>> 0, bl.x + xx, 0, 9, 1);
      for (let yy = 0; yy < top; yy++) put(bl.x + xx, h - 1 - yy);
    }
  }
  for (const s of o.stumps ?? []) {
    for (let yy = 0; yy < s.h; yy++) { const half = 5 + (yy > s.h * 0.55 ? 2 : 0); for (let xx = -half; xx <= half; xx++) if (!(yy < s.h * 0.5 && Math.abs(xx) < 1)) put(s.x + xx, h - 1 - yy); }
  }
  for (const f of o.fences ?? []) {
    const n = f.x1 - f.x0;
    for (let k = 0; k <= n; k++) {
      const xx = f.x0 + k, sag = Math.round(3 * Math.sin((k / n) * Math.PI));
      put(xx, f.y + sag); put(xx, f.y + sag + 1); put(xx, f.y + 12 + sag);
      if (k % 13 === 0) { const lean = (r01(seed + 5, k, f.x0) - 0.5) * 6, ph = 30 + Math.floor(r01(seed + 6, k, f.x0) * 14); for (let yy = 0; yy < ph; yy++) { put(Math.round(xx + lean * yy / ph), f.y - 8 + yy); put(Math.round(xx + 1 + lean * yy / ph), f.y - 8 + yy); } }
    }
  }
  if (o.noBottom !== true) for (let xx = 0; xx < w; xx++) { if (quiet(xx)) continue; const l = 2 + Math.round(3 * fbm(seed + 7 >>> 0, xx, 0, 44, 2)); for (let y = h - l; y < h; y++) put(xx, y); }
  sides(put, seed, o.sides);
  // hanging things in mid-air for tall rooms: chains from a y (layer px)
  for (const c of o.hang ?? []) fgChain(put, c.x, c.y, c.y + c.len, c.hook !== false);
}
