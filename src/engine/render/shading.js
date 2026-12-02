// CPU twins of the renderer's shader math: material-table decode, occluder mask, 1D polar shadow
// rows, the directional (sky) shadow map, and their lookups. DOM-free: the renderer uses the
// mask and sky builders at room load (static per room), and tools/checks/render.mjs uses the
// polar functions as the reference the GPU pass must match. Owner: RENDER (R3).
// rendering.md §4.1 (skin), §4.4 (sky map), §4.5 (polar spec). Formulas here and in shaders.js
// (FS_POLAR, polarVis, sunVis) must stay identical; the browser check compares GPU rows to these.

import { MATF } from '../art/materials.js';

/** polar texel value when the ray reaches its radius without a hit */
export const POLAR_NO_HIT = 65535;
/** polar distances are stored x8 (1/8 px) in R16UI */
export const POLAR_SCALE = 8;
/** longest ray marched (px); lights with a larger radius are clamped for shadows */
export const POLAR_MAX_MARCH = 768;
/** px a ray may travel inside solid when the light itself sits in an occluder */
export const POLAR_ESCAPE = 8;
/** sky-map value for a column with no occluder */
export const SKY_NO_HIT = 1e9;
/** sky map texture width (columns wrap into rows) */
export const SKY_TEX_W = 2048;

/** gloss index (0..3) -> specular exponent */
export const GLOSS_EXP = Object.freeze([4, 8, 16, 32]);

/**
 * Decode one material-table entry the way the light pass does (R spec, G gloss, B rim, A flags).
 * @param {Uint8Array} table 256*4 bytes @param {number} id
 */
export function decodeMaterial(table, id) {
  const o = (id & 255) * 4;
  return { spec: table[o] / 255, glossExp: GLOSS_EXP[table[o + 1] & 3], rim: table[o + 2] / 255, flags: table[o + 3] };
}

/**
 * @typedef {{ mask: Uint8Array, w: number, h: number, ox: number, oy: number }} OccMask
 *   world px (ox, oy) is mask texel (0, 0); 1 = occluder
 */

/**
 * Occluder mask from the play-layer buffers of a room: every pixel whose material has the
 * OCCLUDER flag. Actors never occlude (D9).
 * @param {{ layer: number, buf: { w: number, h: number, color: Uint8Array }, x: number, y: number }[]} layers
 * @param {Uint8Array} table material table (256*4) @param {number} [playLayer] @param {number} [maxSize]
 * @returns {OccMask | null}
 */
export function buildOccluderMask(layers, table, playLayer = 4, maxSize = 8192) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of layers) {
    if (L.layer !== playLayer) continue;
    x0 = Math.min(x0, L.x); y0 = Math.min(y0, L.y); x1 = Math.max(x1, L.x + L.buf.w); y1 = Math.max(y1, L.y + L.buf.h);
  }
  if (!(x1 > x0 && y1 > y0)) return null;
  const w = Math.min(maxSize, x1 - x0), h = Math.min(maxSize, y1 - y0);
  const mask = new Uint8Array(w * h);
  for (const L of layers) {
    if (L.layer !== playLayer) continue;
    const b = L.buf, c = b.color;
    for (let y = 0; y < b.h; y++) {
      const my = L.y + y - y0;
      if (my < 0 || my >= h) continue;
      for (let x = 0; x < b.w; x++) {
        const m = c[(y * b.w + x) * 4 + 3];
        if (!m || !(table[m * 4 + 3] & MATF.OCCLUDER)) continue;
        const mx = L.x + x - x0;
        if (mx >= 0 && mx < w) mask[my * w + mx] = 1;
      }
    }
  }
  return { mask, w, h, ox: x0, oy: y0 };
}

/** @param {OccMask} occ @param {number} wx @param {number} wy world px */
export const occAt = (occ, wx, wy) => {
  const x = wx - occ.ox, y = wy - occ.oy;
  return x >= 0 && y >= 0 && x < occ.w && y < occ.h ? occ.mask[y * occ.w + x] : 0;
};

/**
 * One polar row: for each of A angles, the distance (x8) along the ray from the light's pixel
 * centre to the first occluder pixel, or POLAR_NO_HIT. Angle a covers theta in [a, a+1) * 2pi/A,
 * the ray is cast at its centre. A light inside solid escapes up to POLAR_ESCAPE px first.
 * @param {OccMask} occ @param {number} A @param {number} lx @param {number} ly world px (whole) @param {number} radius
 * @param {Uint16Array} [out]
 */
export function polarRow(occ, A, lx, ly, radius, out = new Uint16Array(A)) {
  const ox = lx + 0.5, oy = ly + 0.5, maxS = Math.min(radius, POLAR_MAX_MARCH);
  const startSolid = occAt(occ, Math.floor(ox), Math.floor(oy)) > 0;
  for (let a = 0; a < A; a++) {
    const th = ((a + 0.5) / A) * 6.283185307179586, dx = Math.cos(th), dy = Math.sin(th);
    let v = POLAR_NO_HIT, escaping = startSolid;
    for (let s = 0; s < maxS; s++) {
      const o = occAt(occ, Math.floor(ox + dx * s), Math.floor(oy + dy * s));
      if (escaping) { if (!o || s >= POLAR_ESCAPE) escaping = false; else continue; }
      if (o) { v = Math.min(POLAR_NO_HIT - 1, s * POLAR_SCALE); break; }
    }
    out[a] = v;
  }
  return out;
}

/** angle texel index of a direction (same as the shader) @param {number} dx @param {number} dy @param {number} A */
export function polarIndex(dx, dy, A) {
  let th = Math.atan2(dy, dx);
  if (th < 0) th += 6.283185307179586;
  return Math.floor((th / 6.283185307179586) * A) % A;
}

/**
 * Visibility of a point `depth` px past the first occluder along its ray. Within `skin` it is
 * lit (a wall never shadows its own lit face). Past that, a non-solid pixel (back wall, actor,
 * air) is in shadow; a SOLID occluder pixel is the camera-facing surface of the body the ray
 * entered, so light soaks into it and fades to 0 over `soak` px (Emberwick digest §3.3/§3.6
 * 'soak'; 0 = hard). Same formula as soakVis() in shaders.js.
 * @param {number} depth @param {number} skin @param {boolean} solid @param {number} soak
 */
export function soakVis(depth, skin, solid, soak) {
  if (depth <= skin) return 1;
  if (!solid || soak <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - (depth - skin) / soak));
}

/**
 * Point-light visibility of world pixel (px, py) from a polar row (the light-pass lookup).
 * @param {Uint16Array} row @param {number} A @param {number} lx @param {number} ly light world px
 * @param {number} radius @param {number} px @param {number} py pixel @param {number} skin px
 * @param {number} [taps] 1 or 5 @param {number} [penumbra] @param {number} [levels] 0 = smooth
 * @param {boolean} [solid] the pixel is itself an occluder @param {number} [soak] px
 */
export function polarVisibility(row, A, lx, ly, radius, px, py, skin, taps = 5, penumbra = 2, levels = 2, solid = false, soak = 0) {
  const dx = px - lx, dy = py - ly, r = Math.hypot(dx, dy);
  if (r < 0.5) return 1;
  const a = polarIndex(dx, dy, A);
  const w = Math.min(3, Math.max(0, (r * penumbra) / radius));
  const half = taps >= 5 ? 2 : 0;
  let acc = 0;
  for (let k = -half; k <= half; k++) {
    const t = (a + Math.floor(k * w * 0.5 + 0.5) + A * 4) % A;
    const v = row[t];
    const hit = v === POLAR_NO_HIT ? 1e9 : v / POLAR_SCALE;
    acc += soakVis(r - hit, skin, solid, soak);
  }
  const vis = acc / (2 * half + 1);
  return levels > 0 ? Math.floor(vis * levels + 0.5) / levels : vis;
}

/**
 * Directional (sky) shadow map: parallel rays along `dir` (unit, y down = direction the light
 * travels). Column = position across the beam; value = depth along the beam where the first
 * occluder pixel's footprint starts. Each occluder pixel stamps every column its unit square
 * covers, so diagonal 1 px walls never leak.
 * @param {OccMask} occ @param {number} dirX @param {number} dirY
 */
export function buildSkyMap(occ, dirX, dirY) {
  const L = Math.hypot(dirX, dirY) || 1, dx = dirX / L, dy = dirY / L, ux = -dy, uy = dx;
  const hs = (Math.abs(ux) + Math.abs(uy)) / 2, ht = (Math.abs(dx) + Math.abs(dy)) / 2;
  const cx = [occ.ox, occ.ox + occ.w], cy = [occ.oy, occ.oy + occ.h];
  let sMin = Infinity, sMax = -Infinity;
  for (const X of cx) for (const Y of cy) { const s = X * ux + Y * uy; sMin = Math.min(sMin, s); sMax = Math.max(sMax, s); }
  sMin = Math.floor(sMin) - 2;
  const cols = Math.ceil(sMax - sMin) + 4;
  const data = new Float32Array(cols).fill(SKY_NO_HIT);
  for (let y = 0; y < occ.h; y++) for (let x = 0; x < occ.w; x++) {
    if (!occ.mask[y * occ.w + x]) continue;
    const wx = occ.ox + x + 0.5, wy = occ.oy + y + 0.5;
    const s = wx * ux + wy * uy - sMin, t = wx * dx + wy * dy - ht;
    const c0 = Math.floor(s - hs), c1 = Math.floor(s + hs);
    for (let c = c0; c <= c1; c++) if (c >= 0 && c < cols && t < data[c]) data[c] = t;
  }
  return { data, cols, sMin, dx, dy, ux, uy };
}

/**
 * Sun visibility of world pixel (px, py): lit when its depth along the beam is within `skin` of
 * the column's first occluder. 3 taps across neighbouring columns, quantised to {0, .5, 1}.
 * @param {ReturnType<typeof buildSkyMap>} sky @param {number} px @param {number} py @param {number} skin
 * @param {number} [levels] @param {boolean} [solid] @param {number} [soak]
 */
export function skyVisibility(sky, px, py, skin, levels = 2, solid = false, soak = 0) {
  const wx = px + 0.5, wy = py + 0.5;
  const s = wx * sky.ux + wy * sky.uy - sky.sMin, t = wx * sky.dx + wy * sky.dy;
  const c = Math.floor(s);
  let acc = 0;
  for (let k = -1; k <= 1; k++) {
    const cc = c + k;
    const hit = cc >= 0 && cc < sky.cols ? sky.data[cc] : SKY_NO_HIT;
    acc += soakVis(t - hit, skin, solid, soak);
  }
  const vis = acc / 3;
  return levels > 0 ? Math.floor(vis * levels + 0.5) / levels : vis;
}

/**
 * Sun direction (unit, y down: the way light travels) from a DESIGN_LOCK key angle.
 * angle_deg is read in y-up maths (270 = straight down, 250 = down and to the left).
 * @param {number} angleDeg
 */
export function sunDirFromAngle(angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return [Math.cos(a), -Math.sin(a)];
}

// ---- water (R4 RENDER; rendering.md §5.5, LOCK 4.8) ---------------------------------------------

/** deepest water depth the map stores (the byte holds depth + 1; 0 = not water) */
export const WATER_MAX_DEPTH = 254;
/** px searched below a ripple's y for a water surface */
export const RIPPLE_SEARCH = 64;

/**
 * @typedef {{ map: Uint8Array, w: number, h: number, ox: number, oy: number, count: number }} WaterMap
 *   world px (ox, oy) is texel (0, 0); texel = 0 (not water) or 1 + px below the surface row of its
 *   vertical run (the surface row itself holds 1), saturating at 255
 */

/**
 * Room-static water map from the parallax-1 layers of a room (back wall .. front): every pixel
 * whose material has the WATER flag, with its depth below the top of its own vertical run of
 * water. The post pass reads the waterline of a water pixel from it with one tap, so reflections
 * mirror about a WORLD row and never crawl. Returns null when the room has no water.
 * @param {{ layer: number, buf: { w: number, h: number, color: Uint8Array }, x: number, y: number }[]} layers
 * @param {Uint8Array} table material table (256*4) @param {number} [minLayer] @param {number} [maxLayer] @param {number} [maxSize]
 * @returns {WaterMap | null}
 */
export function buildWaterMap(layers, table, minLayer = 3, maxLayer = 6, maxSize = 8192) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const water = (L) => L.layer >= minLayer && L.layer <= maxLayer;
  for (const L of layers) {
    if (!water(L)) continue;
    const b = L.buf, c = b.color;
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const m = c[(y * b.w + x) * 4 + 3];
      if (!m || !(table[m * 4 + 3] & MATF.WATER)) continue;
      const wx = L.x + x, wy = L.y + y;
      if (wx < x0) x0 = wx; if (wx + 1 > x1) x1 = wx + 1; if (wy < y0) y0 = wy; if (wy + 1 > y1) y1 = wy + 1;
    }
  }
  if (!(x1 > x0 && y1 > y0)) return null;
  const w = Math.min(maxSize, x1 - x0), h = Math.min(maxSize, y1 - y0);
  const map = new Uint8Array(w * h);
  let count = 0;
  for (const L of layers) {
    if (!water(L)) continue;
    const b = L.buf, c = b.color;
    for (let y = 0; y < b.h; y++) {
      const my = L.y + y - y0;
      if (my < 0 || my >= h) continue;
      for (let x = 0; x < b.w; x++) {
        const m = c[(y * b.w + x) * 4 + 3];
        if (!m || !(table[m * 4 + 3] & MATF.WATER)) continue;
        const mx = L.x + x - x0;
        if (mx >= 0 && mx < w && !map[my * w + mx]) { map[my * w + mx] = 1; count++; }
      }
    }
  }
  // 1 = water -> 1 + depth below the top of the vertical run
  for (let x = 0; x < w; x++) {
    let run = 0;
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (map[i]) { map[i] = Math.min(255, run + 1); run++; } else run = 0;
    }
  }
  return { map, w, h, ox: x0, oy: y0, count };
}

/** Depth of world pixel (wx, wy) below its water surface: 0 on the surface row, -1 when not water. */
export const waterDepthAt = (wm, wx, wy) => {
  const x = wx - wm.ox, y = wy - wm.oy;
  return x >= 0 && y >= 0 && x < wm.w && y < wm.h ? wm.map[y * wm.w + x] - 1 : -1;
};

/**
 * The water surface a ripple belongs to: the first water pixel at or below (wx, wy - 4) in that
 * column, within RIPPLE_SEARCH px. Returns the surface row, the run's depth (capped) and the ring
 * centre a few px below the surface (so the flattened ring lies inside the strip), or null.
 * @param {WaterMap | null} wm @param {number} wx @param {number} wy world px
 * @returns {{ surfaceY: number, depth: number, cx: number, cy: number } | null}
 */
export function rippleAnchor(wm, wx, wy) {
  if (!wm) return null;
  const x = Math.round(wx), y = Math.round(wy);
  for (let py = y - 4; py <= y + RIPPLE_SEARCH; py++) {
    const d = waterDepthAt(wm, x, py);
    if (d < 0) continue;
    const surfaceY = py - d;
    let depth = 0;
    while (depth < RIPPLE_SEARCH && waterDepthAt(wm, x, surfaceY + depth) >= 0) depth++;
    return { surfaceY, depth, cx: x, cy: surfaceY + Math.max(1, Math.min(6, Math.floor(depth * 0.3))) };
  }
  return null;
}

/**
 * World row a water pixel `depth` px below the surface row `surfaceY` mirrors (the post pass's
 * mapping): the row just above the surface for depth 0, then `scale` rows per px of depth
 * (whole rows only, so a reflection never invents a colour).
 * @param {number} surfaceY @param {number} depth @param {number} scale
 */
export const reflectSourceY = (surfaceY, depth, scale) => surfaceY - 1 - Math.floor(depth * scale);
