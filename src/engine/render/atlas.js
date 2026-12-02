// Atlas pages: shelf packer (DOM-free) + GPU page pairs (colour + data RGBA8, same layout).
// A Region {page, x, y, w, h} is what drawSprite() takes. Pages belong to a group:
//   'static' — art baked once (actors, props, fonts); persists across rooms
//   'room'   — room chunks; the whole group is recycled on setRoom()
// Each page is one draw call per frame (rendering.md §1.2-1.3); keep pages few.
// Every region remembers its CPU source (PixelBuf + rect), so restore() can rebuild the GPU pages
// after a WebGL context loss (rendering.md §8.4). Callers that repaint a buffer in place call
// add()/addRect() again to re-upload it.
//
// Owner: RENDER (R3; spine file deepened: context restore).

/** @typedef {{ page: number, x: number, y: number, w: number, h: number, key?: string }} Region */

export class ShelfPacker {
  /** @param {number} w @param {number} h @param {number} [gutter] px of empty space around entries */
  constructor(w, h, gutter = 1) { this.w = w; this.h = h; this.g = gutter; this.reset(); }
  reset() { /** @type {{ y: number, h: number, x: number }[]} */ this.shelves = []; this.top = 0; this.used = 0; }
  /** @returns {{ x: number, y: number } | null} */
  alloc(w, h) {
    const W = w + this.g, H = h + this.g;
    if (W > this.w || H > this.h) return null;
    for (const s of this.shelves) {
      if (H <= s.h && s.x + W <= this.w) { const r = { x: s.x, y: s.y }; s.x += W; this.used += W * H; return r; }
    }
    if (this.top + H > this.h) return null;
    const s = { y: this.top, h: H, x: W };
    this.shelves.push(s); this.top += H; this.used += W * H;
    return { x: 0, y: s.y };
  }
  fill() { return this.used / (this.w * this.h); }
}

/**
 * @param {WebGL2RenderingContext} gl
 * @param {{ pageSize?: number }} [opts]
 */
export function createAtlas(gl, opts = {}) {
  const size = opts.pageSize ?? 2048;
  /** @type {{ color: WebGLTexture, data: WebGLTexture, packer: ShelfPacker, group: string, src: Map<Region, { buf: any, sx: number, sy: number }> }[]} */
  const pages = [];
  /** @type {Map<string, Region>} */
  const byKey = new Map();

  function newTex() {
    const t = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function alloc(w, h, group) {
    for (let i = 0; i < pages.length; i++) {
      if (pages[i].group !== group) continue;
      const r = pages[i].packer.alloc(w, h);
      if (r) return { page: i, ...r };
    }
    pages.push({ color: newTex(), data: newTex(), packer: new ShelfPacker(size, size), group, src: new Map() });
    const i = pages.length - 1, r = pages[i].packer.alloc(w, h);
    if (!r) throw new Error(`atlas: ${w}x${h} does not fit a ${size}px page`);
    return { page: i, ...r };
  }

  /**
   * Upload a sub-rectangle of a PixelBuf into a region.
   * @param {Region} reg @param {import('../art/pixelbuf.js').PixelBuf} buf @param {number} sx @param {number} sy
   */
  function upload(reg, buf, sx, sy) {
    const p = pages[reg.page];
    // INTEGRATOR R3: a per-frame re-upload (the hero rig) keeps its source record instead of allocating a new one
    const had = p.src.get(reg);
    if (!had || had.buf !== buf || had.sx !== sx || had.sy !== sy) p.src.set(reg, { buf, sx, sy });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, buf.w);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, sx);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, sy);
    gl.bindTexture(gl.TEXTURE_2D, p.color);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, reg.x, reg.y, reg.w, reg.h, gl.RGBA, gl.UNSIGNED_BYTE, buf.color);
    gl.bindTexture(gl.TEXTURE_2D, p.data);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, reg.x, reg.y, reg.w, reg.h, gl.RGBA, gl.UNSIGNED_BYTE, buf.data);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }

  const atlas = {
    size,
    pages,
    /**
     * Add (or replace, if the key exists with the same size) a whole PixelBuf.
     * @param {string} key @param {import('../art/pixelbuf.js').PixelBuf} buf @param {'static'|'room'} [group]
     * @returns {Region}
     */
    add(key, buf, group = 'static') {
      const old = byKey.get(key);
      let reg;
      if (old && old.w === buf.w && old.h === buf.h && pages[old.page]?.group === group) reg = old;
      else {
        // R3 FIXER: a resized key drops its old source record, so restore() never re-uploads stale pixels.
        // The old packer space is NOT reclaimed (shelf packer) until its group is cleared: give keys that
        // change size every frame a fixed maximum size instead.
        if (old) pages[old.page]?.src.delete(old);
        const a = alloc(buf.w, buf.h, group); reg = { page: a.page, x: a.x, y: a.y, w: buf.w, h: buf.h, key }; byKey.set(key, reg);
      }
      upload(reg, buf, 0, 0);
      return reg;
    },
    /** Add a sub-rectangle of a buffer (room chunks). @returns {Region} */
    addRect(buf, sx, sy, w, h, group = 'room') {
      const a = alloc(w, h, group);
      const reg = { page: a.page, x: a.x, y: a.y, w, h };
      upload(reg, buf, sx, sy);
      return reg;
    },
    /** @param {string} key @returns {Region | undefined} */
    get: (key) => byKey.get(key),
    has: (key) => byKey.has(key),
    /** Recycle every page of a group (its regions become invalid). */
    clearGroup(group) {
      for (const p of pages) if (p.group === group) { p.packer.reset(); p.src.clear(); }
      for (const [k, r] of byKey) if (pages[r.page]?.group === group) byKey.delete(k);
    },
    stats: () => pages.map((p, i) => ({ page: i, group: p.group, fill: Math.round(p.packer.fill() * 1000) / 10 })),
    /**
     * Rebuild every page texture on a (new) context and re-upload all regions from their CPU
     * sources. Region objects and page indices stay valid.
     * @param {WebGL2RenderingContext} [newGl]
     */
    restore(newGl) {
      if (newGl) gl = newGl;
      for (const p of pages) {
        p.color = newTex(); p.data = newTex();
        const list = [...p.src.entries()];
        for (const [reg, s] of list) upload(reg, s.buf, s.sx, s.sy);
      }
    },
  };
  return atlas;
}
