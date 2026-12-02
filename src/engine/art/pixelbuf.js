// CPU pixel buffer every piece of art is painted into. DOM-free: the same painter runs in the
// page, in a bake worker and in Node (tools/sheets.mjs, tools/checks/*).
// Adapted from the user's pixel-arpg-starter (src/engine/pixelbuf.js) / procedural-pixel-art
// skill (assets/pixelbuf.js). Changes: colour alpha is a MATERIAL ID (D9), a fast positional
// set(), capsule(), fill(), emissive helpers, bounds()/isEmpty() for chunking, flipped blit.
//
// Channels, one RGBA8 pair per pixel (D9, rendering.md §1.1):
//   color: r, g, b = albedo (pick from palette ramps), a = material id (0 empty, 1..255 solid)
//   data:  r = relief height toward the camera (0..255 px)
//          g = emissive (0..255)
//          b = normal x, a = normal y (128 = flat; x right, y DOWN the screen, z toward camera)
//
// Spine (R3); deepened by the ART builder in R3: thickLine(), arc(), stamp(), cleanup(), and
// outline() now traces the OUTER silhouette only (inner holes stay open; pass {inner:true} for the
// old behaviour). Keep every exported name and the channel layout.

import { MAT } from './materials.js';

/**
 * @typedef {{ c: number, m?: number, h?: number, e?: number, n?: [number, number] }} Spec
 *   c: 0xRRGGBB albedo; m: material id (default: the buffer's `mat`); h: relief height px;
 *   e: emissive 0..1; n: explicit normal [x, y] in -1..1 (y down)
 * @typedef {Spec | null | ((x: number, y: number, u: number, v: number) => Spec | null)} Paint
 *   A constant spec, or a function of the pixel (x, y) and its shape coordinates (u, v):
 *   rect/ellipse/poly: u, v in 0..1 across the bounding box (poly: u across the row span);
 *   line: u 0..1 along the line; capsule: u 0..1 along the axis, v -1..1 across it.
 *   Returning null leaves the pixel untouched.
 */

/**
 * Height to add across a round part so derived normals wrap from left to right.
 * `u` runs 0..1 across the part; `amp` is the bulge in px (about half the part's width).
 */
export const bulge = (u, amp) => amp * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const encN = (v) => clamp255(Math.round(128 + v * 127));

export class PixelBuf {
  /** @param {number} w @param {number} h @param {number} [mat] default material id for put() */
  constructor(w, h, mat = MAT.DEFAULT) {
    this.w = w | 0;
    this.h = h | 0;
    /** default material id written when a Spec has no `m` */
    this.mat = mat;
    this.color = new Uint8Array(this.w * this.h * 4);
    this.data = new Uint8Array(this.w * this.h * 4);
    for (let i = 0; i < this.w * this.h; i++) { this.data[i * 4 + 2] = 128; this.data[i * 4 + 3] = 128; }
    /** 1 where a painter set the normal explicitly; deriveNormals leaves those alone */
    this.nlock = new Uint8Array(this.w * this.h);
    /** exact painted heights (data.r is the rounded byte); normals derive from these */
    this.hf = new Float32Array(this.w * this.h);
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  covered(x, y) { return this.inside(x, y) && this.color[(y * this.w + x) * 4 + 3] > 0; }
  heightAt(x, y) { return this.inside(x, y) ? this.hf[y * this.w + x] : 0; }
  materialAt(x, y) { return this.inside(x, y) ? this.color[(y * this.w + x) * 4 + 3] : 0; }
  /** 0xRRGGBB at (x, y), or -1 if empty */
  colorAt(x, y) {
    if (!this.covered(x, y)) return -1;
    const o = (y * this.w + x) * 4;
    return (this.color[o] << 16) | (this.color[o + 1] << 8) | this.color[o + 2];
  }

  /**
   * Fast positional write (no Spec object; safe in per-frame rasterisers).
   * @param {number} x @param {number} y @param {number} c 0xRRGGBB @param {number} m material id 1..255
   * @param {number} h height px @param {number} e emissive 0..255 @param {number} [nx] -1..1 @param {number} [ny] -1..1
   * Passing nx/ny locks the normal; omitting them leaves it flat and derivable.
   */
  set(x, y, c, m, h, e, nx, ny) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, o = i * 4;
    this.color[o] = (c >> 16) & 255; this.color[o + 1] = (c >> 8) & 255; this.color[o + 2] = c & 255;
    this.color[o + 3] = m & 255 || MAT.DEFAULT;
    const hh = h < 0 ? 0 : h > 255 ? 255 : h;
    this.hf[i] = hh; this.data[o] = clamp255(Math.round(hh));
    this.data[o + 1] = clamp255(e);
    if (nx !== undefined) { this.data[o + 2] = encN(nx); this.data[o + 3] = encN(ny ?? 0); this.nlock[i] = 1; }
    else { this.data[o + 2] = 128; this.data[o + 3] = 128; this.nlock[i] = 0; }
  }

  /** Write one pixel from a spec. @param {number} x @param {number} y @param {Spec} s */
  put(x, y, s) {
    if (!s) return;
    if (s.n) this.set(x, y, s.c, s.m ?? this.mat, s.h ?? 0, Math.round((s.e ?? 0) * 255), s.n[0], s.n[1]);
    else this.set(x, y, s.c, s.m ?? this.mat, s.h ?? 0, Math.round((s.e ?? 0) * 255));
  }

  /** Make a pixel empty. */
  clear(x, y) {
    if (!this.inside(x, y)) return;
    const i = y * this.w + x, o = i * 4;
    this.color[o] = 0; this.color[o + 1] = 0; this.color[o + 2] = 0; this.color[o + 3] = 0;
    this.data[o] = 0; this.data[o + 1] = 0; this.data[o + 2] = 128; this.data[o + 3] = 128;
    this.nlock[i] = 0; this.hf[i] = 0;
  }

  /** Empty the whole buffer (reuse for per-frame rasterising). */
  reset() {
    this.color.fill(0); this.hf.fill(0); this.nlock.fill(0);
    for (let i = 0; i < this.w * this.h; i++) { const o = i * 4; this.data[o] = 0; this.data[o + 1] = 0; this.data[o + 2] = 128; this.data[o + 3] = 128; }
  }

  /** Set emissive (0..1) on covered pixels where `mask(x, y)` is true (or all if omitted). */
  emissive(e, mask) {
    const v = clamp255(Math.round(e * 255));
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const o = (y * this.w + x) * 4;
      if (this.color[o + 3] && (!mask || mask(x, y))) this.data[o + 1] = v;
    }
  }

  /** @param {Paint} paint */
  _apply(x, y, paint, u, v) {
    const s = typeof paint === 'function' ? paint(x, y, u, v) : paint;
    if (s) this.put(x, y, s);
  }

  /** Paint every pixel of the buffer. @param {Paint} paint */
  fill(paint) { this.rect(0, 0, this.w, this.h, paint); }

  /** @param {number} x0 @param {number} y0 @param {number} w @param {number} h @param {Paint} paint */
  rect(x0, y0, w, h, paint) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      this._apply(x, y, paint, w > 1 ? (x - x0) / (w - 1) : 0.5, h > 1 ? (y - y0) / (h - 1) : 0.5);
    }
  }

  /** Filled ellipse centred on (cx, cy); pixel centres inside count. @param {Paint} paint */
  ellipse(cx, cy, rx, ry, paint) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this._apply(x, y, paint, (dx + 1) / 2, (dy + 1) / 2);
    }
  }

  /** 1-px line (Bresenham). u runs 0..1 along the line. @param {Paint} paint */
  line(x0, y0, x1, y1, paint) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    const n = Math.max(dx, -dy) || 1;
    let err = dx + dy, x = x0, y = y0, k = 0;
    for (;;) {
      this._apply(x, y, paint, k / n, 0.5);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
      k++;
    }
  }

  /**
   * Tapered capsule from (x0, y0) radius r0 to (x1, y1) radius r1; pixel centres inside
   * (+0.15 px bias, animation-motion.md §2.3) count. u runs 0..1 along the axis, v -1..1 across it
   * (signed, left of the direction of travel negative), so `h: base + r*sqrt(1 - v*v)` gives
   * an analytic round limb. @param {Paint} paint
   */
  capsule(x0, y0, x1, y1, r0, r1, paint) {
    const pad = Math.max(r0, r1) + 1;
    const minX = Math.floor(Math.min(x0, x1) - pad), maxX = Math.ceil(Math.max(x0, x1) + pad);
    const minY = Math.floor(Math.min(y0, y1) - pad), maxY = Math.ceil(Math.max(y0, y1) + pad);
    const ex = x1 - x0, ey = y1 - y0, L2 = ex * ex + ey * ey, L = Math.sqrt(L2) || 1;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5 - x0, py = y + 0.5 - y0;
      const t = L2 > 0 ? Math.max(0, Math.min(1, (px * ex + py * ey) / L2)) : 0;
      const qx = px - ex * t, qy = py - ey * t, d = Math.hypot(qx, qy), r = r0 + (r1 - r0) * t;
      if (d <= r + 0.15) {
        const side = (ex * py - ey * px) / L; // signed perpendicular distance
        this._apply(x, y, paint, t, r > 0 ? Math.max(-1, Math.min(1, side / r)) : 0);
      }
    }
  }

  /** Even-odd polygon fill. @param {Array<[number, number]>} pts @param {Paint} paint */
  poly(pts, paint) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > yc) !== (yj > yc)) xs.push(xi + ((yc - yi) / (yj - yi)) * (xj - xi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.ceil(xs[k] - 0.5), b = Math.floor(xs[k + 1] - 0.5);
        for (let x = a; x <= b; x++) this._apply(x, y, paint, b > a ? (x - a) / (b - a) : 0.5, maxY > minY ? (y - minY) / (maxY - minY) : 0.5);
      }
    }
  }

  /**
   * Normals from the height field (bevel at silhouette edges). Explicit normals are kept.
   * @param {{ strength?: number, edgeDrop?: number, region?: [number, number, number, number] }} [o]
   */
  deriveNormals(o = {}) {
    const k = o.strength ?? 0.35, drop = o.edgeDrop ?? 3;
    const [rx, ry, rw, rh] = o.region ?? [0, 0, this.w, this.h];
    const H = (x, y, own) => (this.covered(x, y) ? this.hf[y * this.w + x] : own - drop);
    const out = [];
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
      if (!this.covered(x, y)) continue;
      const i = y * this.w + x;
      if (this.nlock[i]) continue;
      const h = this.hf[i];
      const dx = (H(x + 1, y, h) - H(x - 1, y, h)) * 0.5, dy = (H(x, y + 1, h) - H(x, y - 1, h)) * 0.5;
      const nx = -dx * k, ny = -dy * k, len = Math.hypot(nx, ny, 1);
      out.push(i, nx / len, ny / len);
    }
    for (let j = 0; j < out.length; j += 3) {
      const o4 = out[j] * 4;
      this.data[o4 + 2] = encN(out[j + 1]);
      this.data[o4 + 3] = encN(out[j + 2]);
    }
  }

  /**
   * 1-px outline just outside the OUTER silhouette (actors only; tiles never get outlines,
   * WORLD_BIBLE §10 / LOCK 2.2). Empty pixels enclosed by the figure (the gap between an arm and
   * the body) are not outlined: inner separations are a ramp step darker, never a line
   * (procedural-pixel-art locked practice). `inner: true` restores outlining every hole.
   * @param {number} c 0xRRGGBB @param {{ sides?: string, h?: number, m?: number, inner?: boolean }} [o] sides: any of 'tblr'
   */
  outline(c, o = {}) {
    const sides = o.sides ?? 'tblr', add = [];
    const outside = o.inner ? null : this.exterior();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.covered(x, y)) continue;
      if (outside && !outside[y * this.w + x]) continue;
      let hit = -1;
      if (sides.includes('b') && this.covered(x, y - 1)) hit = this.heightAt(x, y - 1);
      if (sides.includes('t') && this.covered(x, y + 1)) hit = Math.max(hit, this.heightAt(x, y + 1));
      if (sides.includes('r') && this.covered(x - 1, y)) hit = Math.max(hit, this.heightAt(x - 1, y));
      if (sides.includes('l') && this.covered(x + 1, y)) hit = Math.max(hit, this.heightAt(x + 1, y));
      if (hit >= 0) add.push(x, y, o.h ?? hit, this.materialAt(x, y - 1) || this.materialAt(x, y + 1) || this.materialAt(x - 1, y) || this.materialAt(x + 1, y));
    }
    for (let j = 0; j < add.length; j += 4) this.set(add[j], add[j + 1], c, o.m ?? add[j + 3], add[j + 2], 0);
  }

  /**
   * Mask of empty pixels connected (4-way) to the buffer border: the outside of the figure.
   * Pixels beyond the buffer count as outside. Bake-time helper (allocates).
   * @returns {Uint8Array} 1 = exterior empty pixel
   */
  exterior() {
    const { w, h } = this, out = new Uint8Array(w * h), q = new Int32Array(w * h);
    let n = 0;
    const push = (x, y) => { const i = y * w + x; if (!out[i] && !this.color[i * 4 + 3]) { out[i] = 1; q[n++] = i; } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    for (let k = 0; k < n; k++) {
      const i = q[k], x = i % w, y = (i / w) | 0;
      if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
    }
    return out;
  }

  /**
   * Thick line: every pixel whose centre lies within w/2 of the segment between the centres of
   * pixels (x0, y0) and (x1, y1). u runs 0..1 along, v -1..1 across. w <= 1 falls back to line().
   * @param {Paint} paint
   */
  thickLine(x0, y0, x1, y1, w, paint) {
    if (w <= 1) { this.line(x0, y0, x1, y1, paint); return; }
    const ax = x0 + 0.5, ay = y0 + 0.5, ex = x1 - x0, ey = y1 - y0, L2 = ex * ex + ey * ey, L = Math.sqrt(L2) || 1, r = w / 2;
    const minX = Math.floor(Math.min(x0, x1) - r - 1), maxX = Math.ceil(Math.max(x0, x1) + r + 1);
    const minY = Math.floor(Math.min(y0, y1) - r - 1), maxY = Math.ceil(Math.max(y0, y1) + r + 1);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay;
      const t = L2 > 0 ? Math.max(0, Math.min(1, (px * ex + py * ey) / L2)) : 0;
      const qx = px - ex * t, qy = py - ey * t;
      if (qx * qx + qy * qy <= r * r) this._apply(x, y, paint, t, Math.max(-1, Math.min(1, (ex * py - ey * px) / L / r)));
    }
  }

  /**
   * Arc band: pixels whose centre is between radius r - thick/2 and r + thick/2 from (cx, cy)
   * and whose angle (radians, 0 = +x, y down so positive is clockwise) runs from a0 to a1
   * (a1 > a0; spans over 2π wrap). u runs 0..1 from a0 to a1, v -1 (inner) .. 1 (outer).
   * Slash crescents, rings, halos, moss domes. @param {Paint} paint
   */
  arc(cx, cy, r, a0, a1, thick, paint) {
    const ro = r + thick / 2, ri = Math.max(0, r - thick / 2), span = a1 - a0, TAU = Math.PI * 2;
    for (let y = Math.floor(cy - ro - 1); y <= Math.ceil(cy + ro + 1); y++) for (let x = Math.floor(cx - ro - 1); x <= Math.ceil(cx + ro + 1); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      if (d < ri || d > ro) continue;
      let a = Math.atan2(dy, dx) - a0;
      a = ((a % TAU) + TAU) % TAU;
      if (a > span + 1e-9) continue;
      this._apply(x, y, paint, span > 0 ? a / span : 0, thick > 0 ? Math.max(-1, Math.min(1, (d - r) / (thick / 2))) : 0);
    }
  }

  /**
   * Stamp a tiny hand-painted grid (made by `defineStamp` in kit.js) at (x, y) = its top-left.
   * Stamps never rotate; flipX mirrors them (and their normal x). This is how 1-px detail
   * (eye slits, buckles, glyphs) survives (animation-motion.md §2.2).
   * @param {{ w: number, h: number, cells: Array<Spec | null> }} st
   * @param {number} x @param {number} y @param {{ flipX?: boolean, h?: number, m?: number }} [o]
   *   h: added to every cell's height (place the stamp on top of a surface)
   */
  stamp(st, x, y, o = {}) {
    const flip = !!o.flipX, dh = o.h ?? 0;
    for (let j = 0; j < st.h; j++) for (let i = 0; i < st.w; i++) {
      const s = st.cells[j * st.w + i];
      if (!s) continue;
      const tx = x + (flip ? st.w - 1 - i : i), ty = y + j, e = Math.round((s.e ?? 0) * 255), m = o.m ?? s.m ?? this.mat;
      if (s.n) this.set(tx, ty, s.c, m, (s.h ?? 0) + dh, e, flip ? -s.n[0] : s.n[0], s.n[1]);
      else this.set(tx, ty, s.c, m, (s.h ?? 0) + dh, e);
    }
  }

  /**
   * Cluster cleanup (animation-motion.md §2.3, procedural-pixel-art "no single-pixel flecks"):
   * - orphans: covered pixels with no covered 4-neighbour are cleared;
   * - holes: empty pixels whose 4 neighbours are all covered take the left (else upper) neighbour;
   * - specks: (minCluster > 1) same-material colour clusters (4-connected) smaller than minCluster
   *   px take the most common colour among their 4-neighbours of the same material.
   * Bake-time (allocates). Returns counts so checks can prove it ran.
   * @param {{ orphans?: boolean, holes?: boolean, minCluster?: number }} [o]
   * @returns {{ orphans: number, holes: number, specks: number }}
   */
  cleanup(o = {}) {
    const { w, h, color } = this, res = { orphans: 0, holes: 0, specks: 0 };
    const cov = (x, y) => x >= 0 && y >= 0 && x < w && y < h && color[(y * w + x) * 4 + 3] > 0;
    if (o.orphans ?? true) {
      const kill = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cov(x, y) && !cov(x - 1, y) && !cov(x + 1, y) && !cov(x, y - 1) && !cov(x, y + 1)) kill.push(x, y);
      for (let k = 0; k < kill.length; k += 2) this.clear(kill[k], kill[k + 1]);
      res.orphans = kill.length / 2;
    }
    if (o.holes ?? true) {
      const fill = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!cov(x, y) && cov(x - 1, y) && cov(x + 1, y) && cov(x, y - 1) && cov(x, y + 1)) fill.push(x, y);
      for (let k = 0; k < fill.length; k += 2) {
        const x = fill[k], y = fill[k + 1], si = (y * w + x - 1), ti = y * w + x;
        for (let c = 0; c < 4; c++) { this.color[ti * 4 + c] = this.color[si * 4 + c]; this.data[ti * 4 + c] = this.data[si * 4 + c]; }
        this.hf[ti] = this.hf[si]; this.nlock[ti] = this.nlock[si];
      }
      res.holes = fill.length / 2;
    }
    const minC = o.minCluster ?? 1;
    if (minC > 1) {
      const lab = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h);
      const key = (i) => (color[i * 4] << 16) | (color[i * 4 + 1] << 8) | color[i * 4 + 2];
      for (let s = 0; s < w * h; s++) {
        if (lab[s] >= 0 || !color[s * 4 + 3]) continue;
        const k0 = key(s), m0 = color[s * 4 + 3];
        let n = 0; q[n++] = s; lab[s] = s;
        for (let j = 0; j < n; j++) {
          const i = q[j], x = i % w, y = (i / w) | 0;
          for (let d = 0; d < 4; d++) {
            const nx = x + (d === 0 ? -1 : d === 1 ? 1 : 0), ny = y + (d === 2 ? -1 : d === 3 ? 1 : 0);
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = ny * w + nx;
            if (lab[ni] >= 0 || !color[ni * 4 + 3] || color[ni * 4 + 3] !== m0 || key(ni) !== k0) continue;
            lab[ni] = s; q[n++] = ni;
          }
        }
        if (n >= minC) continue;
        /** @type {Map<number, number>} */
        const votes = new Map();
        for (let j = 0; j < n; j++) {
          const i = q[j], x = i % w, y = (i / w) | 0;
          for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = ny * w + nx;
            if (lab[ni] === s || !color[ni * 4 + 3] || color[ni * 4 + 3] !== m0) continue;
            const kk = key(ni); votes.set(kk, (votes.get(kk) ?? 0) + 1);
          }
        }
        let best = -1, bv = 0;
        for (const [kk, v] of votes) if (v > bv || (v === bv && kk < best)) { best = kk; bv = v; }
        if (best < 0) continue;
        for (let j = 0; j < n; j++) { const o4 = q[j] * 4; color[o4] = (best >> 16) & 255; color[o4 + 1] = (best >> 8) & 255; color[o4 + 2] = best & 255; }
        res.specks += n;
      }
    }
    return res;
  }

  /**
   * Copy covered pixels of `src` onto this buffer at (dx, dy). flipX mirrors the source and
   * negates normal x (so a mirrored piece is still lit from the correct side).
   * @param {PixelBuf} src @param {number} dx @param {number} dy @param {{ flipX?: boolean }} [o]
   */
  blit(src, dx, dy, o = {}) {
    const flip = !!o.flipX;
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const sx = flip ? src.w - 1 - x : x;
      const si = y * src.w + sx;
      if (!src.color[si * 4 + 3]) continue;
      const tx = x + dx, ty = y + dy;
      if (!this.inside(tx, ty)) continue;
      const ti = ty * this.w + tx;
      for (let k = 0; k < 4; k++) { this.color[ti * 4 + k] = src.color[si * 4 + k]; this.data[ti * 4 + k] = src.data[si * 4 + k]; }
      if (flip) this.data[ti * 4 + 2] = Math.min(255, 256 - src.data[si * 4 + 2]);
      this.nlock[ti] = src.nlock[si];
      this.hf[ti] = src.hf[si];
    }
  }

  /** Bounding box of covered pixels in a region, or null if empty. */
  bounds(x0 = 0, y0 = 0, w = this.w, h = this.h) {
    let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
    const x1 = Math.min(this.w, x0 + w), y1 = Math.min(this.h, y0 + h);
    for (let y = Math.max(0, y0); y < y1; y++) for (let x = Math.max(0, x0); x < x1; x++) {
      if (!this.color[(y * this.w + x) * 4 + 3]) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  isEmpty(x0 = 0, y0 = 0, w = this.w, h = this.h) { return this.bounds(x0, y0, w, h) === null; }

  /** Plain-object form for postMessage (buffers can be transferred). */
  toTransfer() { return { w: this.w, h: this.h, color: this.color, data: this.data }; }

  /** @param {{ w: number, h: number, color: Uint8Array, data: Uint8Array }} t */
  static fromTransfer(t) {
    const b = Object.create(PixelBuf.prototype);
    b.w = t.w; b.h = t.h; b.mat = MAT.DEFAULT; b.color = t.color; b.data = t.data; b.nlock = new Uint8Array(t.w * t.h);
    b.hf = new Float32Array(t.w * t.h); for (let i = 0; i < t.w * t.h; i++) b.hf[i] = t.data[i * 4];
    return b;
  }
}
