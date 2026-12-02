// Collision tilemap: 16 px tiles, kinds SOLID / ONEWAY / HAZARD (D9: no slopes in v1). DOM-free.
// Technique notes from the Emberwick engine digest §4 (translated from 8 px to 16 px tiles).
//
// PHYS owns this file (R3 spine API kept). Added: hazardTouch().

export const TILE = 16;
const SHIFT = 4; // log2(TILE)

/** Tile kinds (collision behaviour). Material ids live in a parallel array. */
export const TK = Object.freeze({ EMPTY: 0, SOLID: 1, ONEWAY: 2, HAZARD: 3 });

/**
 * What lies beyond the map edges. Default: walls at the sides and ceiling, an open pit below
 * (falling out is the room's business: respawn or death).
 * @typedef {{ left: number, right: number, top: number, bottom: number }} Edges  TK values
 */

export class Tilemap {
  /**
   * @param {number} w tiles @param {number} h tiles
   * @param {Partial<Edges>} [edges]
   */
  constructor(w, h, edges = {}) {
    this.w = w | 0; this.h = h | 0;
    this.tile = TILE;
    this.kinds = new Uint8Array(this.w * this.h);
    this.mats = new Uint8Array(this.w * this.h);
    /** @type {Edges} */
    this.edges = { left: TK.SOLID, right: TK.SOLID, top: TK.SOLID, bottom: TK.EMPTY, ...edges };
    /** rows (tile y) where the left / right edge is open (doors leading out) */
    this.openLeft = new Uint8Array(this.h);
    this.openRight = new Uint8Array(this.h);
    /** bumps on every change (renderers / shadow masks re-upload when it changes) */
    this.version = 0;
    /** @type {null | ((tx: number, ty: number) => void)} */
    this.onChange = null;
  }

  get pxW() { return this.w * TILE; }
  get pxH() { return this.h * TILE; }

  /** @param {number} tx @param {number} ty */
  kindAt(tx, ty) {
    if (tx < 0) return ty >= 0 && ty < this.h && this.openLeft[ty] ? TK.EMPTY : (ty < 0 ? this.edges.top : ty >= this.h ? this.edges.bottom : this.edges.left);
    if (tx >= this.w) return ty >= 0 && ty < this.h && this.openRight[ty] ? TK.EMPTY : (ty < 0 ? this.edges.top : ty >= this.h ? this.edges.bottom : this.edges.right);
    if (ty < 0) return this.edges.top;
    if (ty >= this.h) return this.edges.bottom;
    return this.kinds[ty * this.w + tx];
  }

  matAt(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h ? this.mats[ty * this.w + tx] : 0; }

  /** @param {number} tx @param {number} ty @param {number} kind TK @param {number} [mat] */
  set(tx, ty, kind, mat = 0) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return;
    const i = ty * this.w + tx;
    if (this.kinds[i] === kind && this.mats[i] === mat) return;
    this.kinds[i] = kind; this.mats[i] = mat;
    this.version++;
    if (this.onChange) this.onChange(tx, ty);
  }

  /** is the world pixel (px, py) inside a SOLID tile */
  solidAt(px, py) { return this.kindAt(Math.floor(px) >> SHIFT, Math.floor(py) >> SHIFT) === TK.SOLID; }

  /** does the box [x, x+w) x [y, y+h) (integer px) overlap any SOLID tile */
  rectSolid(x, y, w, h) {
    const tx0 = x >> SHIFT, tx1 = (x + w - 1) >> SHIFT, ty0 = y >> SHIFT, ty1 = (y + h - 1) >> SHIFT;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (this.kindAt(tx, ty) === TK.SOLID) return true;
    return false;
  }

  /** does the box overlap any tile of `kind` */
  rectHas(x, y, w, h, kind) {
    const tx0 = x >> SHIFT, tx1 = (x + w - 1) >> SHIFT, ty0 = y >> SHIFT, ty1 = (y + h - 1) >> SHIFT;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (this.kindAt(tx, ty) === kind) return true;
    return false;
  }

  /** a box overlaps a hazard tile */
  hazardIn(x, y, w, h) { return this.rectHas(x, y, w, h, TK.HAZARD); }

  /**
   * A box touches the dangerous part of a hazard tile: the `depth` px of the tile on the side
   * facing away from its supporting solid (floor spikes: bottom `depth` px; ceiling spikes: top;
   * wall spikes: the side away from the wall). Default depth 8 matches the spike painter (spikes
   * fill the tile's bottom half). Technique: Emberwick digest §4 ("a 5 px-deep box facing away
   * from the supporting solid"), deepened to 8 px for 16 px tiles.
   * @returns {boolean}
   */
  hazardTouch(x, y, w, h, depth = 8) {
    const tx0 = x >> SHIFT, tx1 = (x + w - 1) >> SHIFT, ty0 = y >> SHIFT, ty1 = (y + h - 1) >> SHIFT;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (this.kindAt(tx, ty) !== TK.HAZARD) continue;
      let hx = tx << SHIFT, hy = ty << SHIFT, hw = TILE, hh = TILE;
      if (this.kindAt(tx, ty + 1) === TK.SOLID) { hy += TILE - depth; hh = depth; }
      else if (this.kindAt(tx, ty - 1) === TK.SOLID) { hh = depth; }
      else if (this.kindAt(tx - 1, ty) === TK.SOLID) { hw = depth; }
      else if (this.kindAt(tx + 1, ty) === TK.SOLID) { hx += TILE - depth; hw = depth; }
      if (x < hx + hw && x + w > hx && y < hy + hh && y + h > hy) return true;
    }
    return false;
  }

  /**
   * One-way support: feet (bottom edge, exclusive) exactly on the top of a ONEWAY tile under
   * any column of [x, x+w).
   * @param {number} x @param {number} w @param {number} feetY = y + h
   */
  oneWayTopAt(x, w, feetY) {
    if ((feetY & (TILE - 1)) !== 0) return false;
    const ty = feetY >> SHIFT, tx0 = x >> SHIFT, tx1 = (x + w - 1) >> SHIFT;
    for (let tx = tx0; tx <= tx1; tx++) if (this.kindAt(tx, ty) === TK.ONEWAY) return true;
    return false;
  }

  /**
   * First solid (or one-way top, if `oneWay`) surface at or below pixel row y in column x, within maxDown px.
   * @returns {number} the surface y (top edge of the tile), or -1
   */
  groundBelow(x, y, maxDown = 256, oneWay = true) {
    const tx = Math.floor(x) >> SHIFT;
    let ty = Math.floor(y) >> SHIFT;
    const last = (Math.floor(y) + maxDown) >> SHIFT;
    for (; ty <= last; ty++) {
      const k = this.kindAt(tx, ty);
      if (k === TK.SOLID || (oneWay && k === TK.ONEWAY)) { const top = ty << SHIFT; if (top >= y) return top; }
    }
    return -1;
  }

  /**
   * Tile-DDA raycast against SOLID tiles. Returns the hit distance in px (Infinity if none within maxDist).
   * @param {number} x0 @param {number} y0 @param {number} dx @param {number} dy unit-ish direction @param {number} maxDist
   */
  raycast(x0, y0, dx, dy, maxDist) {
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    let tx = Math.floor(x0) >> SHIFT, ty = Math.floor(y0) >> SHIFT;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(TILE / dx) : Infinity, tdy = dy !== 0 ? Math.abs(TILE / dy) : Infinity;
    let tmx = dx !== 0 ? ((dx > 0 ? (tx + 1) * TILE - x0 : x0 - tx * TILE) / Math.abs(dx)) : Infinity;
    let tmy = dy !== 0 ? ((dy > 0 ? (ty + 1) * TILE - y0 : y0 - ty * TILE) / Math.abs(dy)) : Infinity;
    let t = 0;
    while (t <= maxDist) {
      if (this.kindAt(tx, ty) === TK.SOLID) return t;
      if (tmx < tmy) { t = tmx; tmx += tdx; tx += sx; } else { t = tmy; tmy += tdy; ty += sy; }
    }
    return Infinity;
  }
}
