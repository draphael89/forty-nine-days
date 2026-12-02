// Figure painting kit for the enemy rigs: analytic limbs, balls and polygons with normals,
// height, palette-ramp banding and a per-pixel part tag, then cleanup, a per-part outline, the
// wrath rim, the elite halo and the death dissolve. Owner: ENEMY builder (R4). DOM-free,
// bake-time only (frames are painted once per type and cached; nothing here runs in the tick).
//
// Technique: the user's procedural-pixel-art skill (judge albedo first; parts on their own ramp
// or two steps apart; inner separations a ramp step darker, never a line; outline the silhouette
// only; round parts carry a sideways bulge so normals wrap) and src/engine/anim/rig.js's local
// shading key, so enemies band the same way the hero does.
//
// Space: painters work in RIG space: origin at the ground pivot under the body, +x = the way the
// enemy faces (frames are baked facing right; the renderer's flipX mirrors texels and normal x),
// y down, so heights above the floor are negative y.

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { stepColor } from '../../../engine/art/kit.js';

const KX = -0.45, KY = -0.55, KZ = 0.7, KL = Math.hypot(KX, KY, KZ);
/** ramp step offset from a normal against the local key (upper left, in front): +1 .. -2 */
export function band(nx, ny, nz) {
  const d = (nx * KX + ny * KY + nz * KZ) / KL;
  return d > 0.9 ? 1 : d > 0.56 ? 0 : d > 0.18 ? -1 : -2;
}

/** colours of a ramp by full name ('preta.bone_ochre') */
export function rampOf(name) { const r = RAMPS[name]; if (!r) throw new Error(`unknown ramp '${name}'`); return r; }

export const WRATH = rampOf('ui.wrath');
/**
 * Emissive scale. The light pass adds emissive x 2.2 to the light sum and its shoulder lifts anything
 * past 1.0 toward white, so a full-strength emissive would bleach the wrath rim and the ember off
 * their ramps (seen in the snapped preview: the rim went white). 0.5 keeps an emitter at about its
 * own paint, still bright in the darkest room, and still feeds the bloom extract.
 */
export const EMIS = 0.5;
export const D2R = Math.PI / 180;

/**
 * @typedef {Object} Style
 * @property {number[]} ramp colours dark -> light @property {number} base ramp index of the lit mid tone
 * @property {number} [lo] lowest index @property {number} [hi] highest index
 * @property {number} [mat] @property {number} [h] base relief px @property {number} [e] emissive 0..1
 * @property {boolean} [far] far-side limb: one step darker, 2 px lower @property {number} [tag] part id 1..250
 * @property {boolean} [flat] no banding (use base)
 */

export class Fig {
  /** @param {number} w @param {number} h @param {number} ax pivot column @param {number} ay pivot row (ground line) */
  constructor(w, h, ax, ay) {
    this.w = w; this.h = h; this.ax = ax; this.ay = ay;
    this.buf = new PixelBuf(w, h, MAT.ACTOR);
    /** part tag per pixel (0 = empty, 255 = outline) */
    this.tag = new Uint8Array(w * h);
    /** for outline pixels: the tag of the part they hug */
    this.edge = new Uint8Array(w * h);
    /** 1 where the wrath rim goes (markRim) */
    this.rim = new Uint8Array(w * h);
    /** outline colour per tag (default: `outline`) */
    this.outlineOf = new Map();
    this.outline = 0x0e0b0a;
  }

  /** one pixel in BUFFER coords */
  put(x, y, c, s, hh, nx, ny, e) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (nx === undefined) this.buf.set(x, y, c, s.mat ?? MAT.ACTOR, hh, Math.round((e ?? s.e ?? 0) * 255 * EMIS), 0, 0);
    else this.buf.set(x, y, c, s.mat ?? MAT.ACTOR, hh, Math.round((e ?? s.e ?? 0) * 255 * EMIS), nx, ny);
    this.tag[y * this.w + x] = s.tag ?? 1;
  }

  /** one pixel in RIG coords with an explicit colour */
  dot(x, y, c, s = {}, hh = 4) { this.put(Math.floor(this.ax + x), Math.floor(this.ay + y), c, s, s.h ?? hh, 0, 0); }

  idx(s, b) {
    const i = s.base + (s.flat ? 0 : b) - (s.far ? 1 : 0), lo = s.lo ?? 0, hi = s.hi ?? s.ramp.length - 1;
    return i < lo ? lo : i > hi ? hi : i;
  }

  /** tapered round limb between two RIG points */
  limb(x0, y0, x1, y1, r0, r1, s) {
    const ax = this.ax + x0, ay = this.ay + y0, bx = this.ax + x1, by = this.ay + y1;
    const pad = Math.max(r0, r1) + 1;
    const minX = Math.floor(Math.min(ax, bx) - pad), maxX = Math.ceil(Math.max(ax, bx) + pad);
    const minY = Math.floor(Math.min(ay, by) - pad), maxY = Math.ceil(Math.max(ay, by) + pad);
    const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
    const h0 = (s.h ?? 4) - (s.far ? 2 : 0);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay;
      const t = L2 > 0 ? Math.max(0, Math.min(1, (px * ex + py * ey) / L2)) : 0;
      const qx = px - ex * t, qy = py - ey * t, d = Math.sqrt(qx * qx + qy * qy), r = r0 + (r1 - r0) * t;
      if (d > r + 0.15) continue;
      const k = d > 1e-6 ? Math.min(1, d / Math.max(r, 0.5)) / d : 0, nx = qx * k, ny = qy * k, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      this.put(x, y, s.ramp[this.idx(s, band(nx, ny, nz))], s, h0 + Math.sqrt(Math.max(0, r * r - d * d)), nx, ny);
    }
  }

  /**
   * Rotated ellipse shaded as a ball. `paint(u, v, q, nx, ny, nz, x, y)` may return a colour to
   * override the banded one (or -1 to skip the pixel); u, v are unit-disc coords in the ellipse frame.
   */
  ball(cx, cy, rx, ry, s, rot = 0, paint = null) {
    const X = this.ax + cx, Y = this.ay + cy, c = Math.cos(rot * D2R), sn = Math.sin(rot * D2R), R = Math.max(rx, ry) + 1;
    const h0 = (s.h ?? 4) - (s.far ? 2 : 0);
    for (let y = Math.floor(Y - R); y <= Math.ceil(Y + R); y++) for (let x = Math.floor(X - R); x <= Math.ceil(X + R); x++) {
      const dx = x + 0.5 - X, dy = y + 0.5 - Y;
      const u = (dx * c + dy * sn) / rx, v = (-dx * sn + dy * c) / ry, q = u * u + v * v;
      if (q > 1.03) continue;
      const qq = Math.min(1, Math.sqrt(q)), sc = q > 1e-9 ? qq / Math.sqrt(q) : 0;
      const nx = (u * c - v * sn) * sc, ny = (u * sn + v * c) * sc, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let col = s.ramp[this.idx(s, band(nx, ny, nz))], e;
      if (paint) { const o = paint(u, v, qq, nx, ny, nz, x - this.ax, y - this.ay); if (o === -1) continue; if (o !== undefined && o !== null) { if (typeof o === 'number') col = o; else { col = o.c; e = o.e; } } }
      this.put(x, y, col, s, h0 + Math.min(rx, ry) * nz, nx, ny, e);
    }
  }

  /**
   * Polygon in RIG coords. `paint(x, y, u, v)` returns a ramp index offset from s.base (number),
   * or { c, e } for an explicit colour, or -1 to skip. Normal: flat, with a slight bulge across the row.
   */
  poly(pts, s, paint = null, bulgeK = 0.35) {
    const P = pts.map(([x, y]) => [this.ax + x, this.ay + y]);
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of P) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    const h0 = (s.h ?? 4) - (s.far ? 2 : 0);
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, yi] = P[i], [xj, yj] = P[j];
        if ((yi > yc) !== (yj > yc)) xs.push(xi + ((yc - yi) / (yj - yi)) * (xj - xi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.ceil(xs[k] - 0.5), b = Math.floor(xs[k + 1] - 0.5);
        for (let x = a; x <= b; x++) {
          const u = b > a ? (x - a) / (b - a) : 0.5, v = maxY > minY ? (yc - minY) / (maxY - minY) : 0.5;
          const nx = (2 * u - 1) * bulgeK, nz = Math.sqrt(1 - nx * nx);
          let col = s.ramp[this.idx(s, band(nx, 0, nz))], e;
          if (paint) {
            const o = paint(x - this.ax, y - this.ay, u, v);
            if (o === -1) continue;
            if (typeof o === 'number') col = s.ramp[this.idx(s, o)]; else if (o) { col = o.c; e = o.e; }
          }
          this.put(x, y, col, s, h0 + nz, nx, 0, e);
        }
      }
    }
  }

  /** 1 px line in RIG coords */
  line(x0, y0, x1, y1, c, s = {}, hh = 4) {
    let ax = Math.floor(this.ax + x0), ay = Math.floor(this.ay + y0);
    const bx = Math.floor(this.ax + x1), by = Math.floor(this.ay + y1);
    const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.put(ax, ay, c, s, s.h ?? hh, 0, 0);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ax += sx; }
      if (e2 <= dx) { err += dx; ay += sy; }
    }
  }

  covered(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.buf.color[(y * this.w + x) * 4 + 3] !== 0; }
  /** tag at RIG coords */
  tagAt(x, y) { const X = Math.floor(this.ax + x), Y = Math.floor(this.ay + y); return X < 0 || Y < 0 || X >= this.w || Y >= this.h ? 0 : this.tag[Y * this.w + X]; }
  clear(X, Y) { this.buf.clear(X, Y); this.tag[Y * this.w + X] = 0; }

  /** a walker never sinks into the floor: clear everything at or below the ground line (the outline then closes it one row lower) */
  clipToFloor() { for (let y = Math.max(0, this.ay); y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.tag[y * this.w + x]) this.clear(x, y); }

  /** remove orphan pixels, fill 1 px holes (tags follow) */
  cleanup() {
    const { w, h } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.covered(x, y) && !this.covered(x - 1, y) && !this.covered(x + 1, y) && !this.covered(x, y - 1) && !this.covered(x, y + 1)) this.clear(x, y);
    }
    const B = this.buf;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (!this.covered(x, y) && this.covered(x - 1, y) && this.covered(x + 1, y) && this.covered(x, y - 1) && this.covered(x, y + 1)) {
        const s = (y * w + x - 1), t = y * w + x;
        for (let k = 0; k < 4; k++) { B.color[t * 4 + k] = B.color[s * 4 + k]; B.data[t * 4 + k] = B.data[s * 4 + k]; }
        B.hf[t] = B.hf[s]; B.nlock[t] = B.nlock[s]; this.tag[t] = this.tag[s];
      }
    }
  }

  /**
   * Inner separation: where a part in `front` overlaps another part, the pixels of the part
   * behind that touch it step one ramp darker (never a line). Emissive pixels are left alone.
   * @param {Set<number>} front tags @param {Set<number>} [skip] tags never darkened
   */
  separate(front, skip = null) {
    const { w, h } = this, B = this.buf, hit = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, t = this.tag[i];
      if (!t || front.has(t) || (skip && skip.has(t)) || B.data[i * 4 + 1] > 8) continue;
      if ((x > 0 && front.has(this.tag[i - 1])) || (x < w - 1 && front.has(this.tag[i + 1])) || (y > 0 && front.has(this.tag[i - w])) || (y < h - 1 && front.has(this.tag[i + w]))) hit.push(i);
    }
    for (const i of hit) {
      const c = stepColor((B.color[i * 4] << 16) | (B.color[i * 4 + 1] << 8) | B.color[i * 4 + 2], -1);
      B.color[i * 4] = (c >> 16) & 255; B.color[i * 4 + 1] = (c >> 8) & 255; B.color[i * 4 + 2] = c & 255;
    }
  }

  /**
   * 1 px outline on the OUTER silhouette (LOCK 2.1), one step darker than the darkest fill of the
   * part it hugs. Enclosed gaps (arm against body) are left open: inner separation is a darker
   * ramp step painted by the rig, never a line.
   */
  finishOutline() {
    const { w, h } = this, B = this.buf, ext = B.exterior();
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!ext[i]) continue;
      let best = -1, tg = 0, hb = 0, m = 0;
      const look = (nx, ny) => {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
        const j = ny * w + nx;
        if (!B.color[j * 4 + 3]) return;
        // prefer the nearer (higher) part's tag
        if (B.hf[j] > best) { best = B.hf[j]; tg = this.tag[j]; hb = B.hf[j]; m = B.color[j * 4 + 3]; }
      };
      look(x - 1, y); look(x + 1, y); look(x, y - 1); look(x, y + 1);
      if (best >= 0) add.push(x, y, tg, hb, m);
    }
    for (let k = 0; k < add.length; k += 5) {
      const x = add[k], y = add[k + 1], tg = add[k + 2];
      const m = add[k + 4] === MAT.ACTOR_EMISSIVE ? MAT.ACTOR : add[k + 4];
      B.set(x, y, this.outlineOf.get(tg) ?? this.outline, m, Math.max(0, add[k + 3] - 2), 0, 0, 0);
      this.tag[y * w + x] = 255; this.edge[y * w + x] = tg;
    }
  }
}

/**
 * Mark the wrath rim: every pixel 4-adjacent to a part in `tags` that is not itself one of those
 * parts (outline pixels and whatever lies behind the part), so the rim closes round the part even
 * where it overlaps the body. Call after finishOutline(). @param {Fig} fig @param {Set<number>} tags
 */
export function markRim(fig, tags) {
  const { w, h } = fig;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!tags.has(fig.tag[y * w + x])) continue;
    if (x > 0 && !tags.has(fig.tag[y * w + x - 1])) fig.rim[y * w + x - 1] = 1;
    if (x < w - 1 && !tags.has(fig.tag[y * w + x + 1])) fig.rim[y * w + x + 1] = 1;
    if (y > 0 && !tags.has(fig.tag[(y - 1) * w + x])) fig.rim[(y - 1) * w + x] = 1;
    if (y < h - 1 && !tags.has(fig.tag[(y + 1) * w + x])) fig.rim[(y + 1) * w + x] = 1;
  }
}

/**
 * Crop a finished figure to its pixels. @returns {{ buf: PixelBuf, tag: Uint8Array, edge: Uint8Array, ax: number, ay: number, w: number, h: number }}
 *   ax, ay = the pivot in the cropped buffer (may lie outside it)
 */
export function cropFig(fig, pad = 0) {
  const b = fig.buf.bounds() ?? { x: fig.ax, y: fig.ay - 1, w: 1, h: 1 };
  // the rim may add pixels just outside the painted bounds: keep a 1 px margin
  pad = Math.max(pad, 1);
  const x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), w = Math.min(fig.w - x0, b.w + 2 * pad), h = Math.min(fig.h - y0, b.h + 2 * pad);
  const buf = new PixelBuf(w, h, MAT.ACTOR), tag = new Uint8Array(w * h), edge = new Uint8Array(w * h), rim = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y0 + y) * fig.w + x0 + x, t = y * w + x;
    for (let k = 0; k < 4; k++) { buf.color[t * 4 + k] = fig.buf.color[s * 4 + k]; buf.data[t * 4 + k] = fig.buf.data[s * 4 + k]; }
    buf.hf[t] = fig.buf.hf[s]; buf.nlock[t] = fig.buf.nlock[s]; tag[t] = fig.tag[s]; edge[t] = fig.edge[s]; rim[t] = fig.rim[s];
  }
  return { buf, tag, edge, rim, ax: fig.ax - x0, ay: fig.ay - y0, w, h };
}

/** copy of a PixelBuf */
export function cloneBuf(src) {
  const b = new PixelBuf(src.w, src.h, src.mat);
  b.color.set(src.color); b.data.set(src.data); b.hf.set(src.hf); b.nlock.set(src.nlock);
  return b;
}

const setPx = (buf, i, c, m, e) => {
  buf.color[i * 4] = (c >> 16) & 255; buf.color[i * 4 + 1] = (c >> 8) & 255; buf.color[i * 4 + 2] = c & 255; buf.color[i * 4 + 3] = m;
  buf.data[i * 4 + 1] = e; buf.data[i * 4 + 2] = 128; buf.data[i * 4 + 3] = 128;
};

/**
 * The wrath rim (LOCK 2.4): the pixels markRim() flagged turn emissive magenta, and so do pixels
 * carrying a tag in `inner` (the Broker's bead rows). level 1 = full #ff2bd6, level 0 = the dim
 * half of the 4 f pulse.
 * @param {{ buf: PixelBuf, tag: Uint8Array, rim: Uint8Array }} cr @param {number} level @param {Set<number>|null} [inner]
 */
export function withRim(cr, level, inner = null) {
  const buf = cloneBuf(cr.buf), n = buf.w * buf.h;
  const c = level ? WRATH[2] : WRATH[1], e = Math.round((level ? 255 : 170) * EMIS);
  for (let i = 0; i < n; i++) {
    if (cr.rim[i] || (inner !== null && inner.has(cr.tag[i]))) { setPx(buf, i, c, MAT.ACTOR_EMISSIVE, e); if (buf.hf[i] < 6) { buf.hf[i] = 6; buf.data[i * 4] = 6; } }
  }
  return buf;
}

/** Elite halo (WORLD_BIBLE §6): the 1 px outline becomes an emissive pearl-gold ring. */
export function withHalo(src, cr, color, e = Math.round(220 * EMIS)) {
  const buf = cloneBuf(src), n = buf.w * buf.h;
  for (let i = 0; i < n; i++) if (cr.tag[i] === 255 && buf.color[i * 4 + 3] !== MAT.ACTOR_EMISSIVE) setPx(buf, i, color, MAT.ACTOR_EMISSIVE, e);
  return buf;
}

/**
 * Death dissolve: pixels let go from the top down in ordered 2x2 clusters (never per-pixel
 * speckle), and the row that is about to go brightens to pearl so the body reads as turning to light.
 * @param {PixelBuf} src @param {number} t 0..1 @param {number} seed @param {number} pearl colour
 */
export function withDissolve(src, t, seed, pearl) {
  const buf = cloneBuf(src), { w, h } = buf;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!buf.color[i * 4 + 3]) continue;
    const cx = x >> 1, cy = y >> 1;
    let hsh = Math.imul(cx * 73856093 ^ cy * 19349663 ^ seed, 0x9e3779b1) >>> 0; hsh ^= hsh >>> 15;
    const th = 0.25 + 0.75 * (y / Math.max(1, h - 1)) * 0.6 + ((hsh & 255) / 255) * 0.4;   // top goes first
    const k = t * 1.35;
    if (k >= th) { buf.clear(x, y); continue; }
    if (k >= th - 0.16) setPx(buf, i, pearl, MAT.ACTOR_EMISSIVE, Math.round(230 * EMIS));
  }
  return buf;
}

/** two-bone IK: joint position between (ax, ay) and (tx, ty); bend = +1 / -1 picks the side */
export function ik2(ax, ay, tx, ty, l1, l2, bend, out) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01, min = Math.abs(l1 - l2) + 0.01;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; } else if (d < min) { const k = min / (d || 1); dx = (dx || 0.01) * k; dy *= k; d = min; }
  const a = Math.atan2(dy, dx), ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), aa = Math.acos(Math.max(-1, Math.min(1, ca)));
  const ja = a - bend * aa;
  out[0] = ax + Math.cos(ja) * l1; out[1] = ay + Math.sin(ja) * l1; out[2] = ax + dx; out[3] = ay + dy;
  return out;
}

/** deep lerp of pose objects (numbers and nested arrays of numbers; other values come from a, or b past t = 0.5) */
export function mixPose(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return t < 0.5 ? a : b;
    return a.map((v, i) => mixPose(v, b[i], t));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? mixPose(a[k], b[k], t) : (k in a ? a[k] : b[k]); return o; }
  return t < 0.5 ? a : b;
}

/** Catmull-Rom through points, sampled about every `step` px. Returns [x, y][] */
export function spline(pts, step = 1.2) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

/** length of a polyline */
export function polyLen(p) { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }
