// Moving solids and one-way platforms that push and carry Movers (Celeste "Solid" model;
// technique from the Emberwick engine digest §4). DOM-free.
//
// A Solid is an integer AABB with sub-pixel remainders. move(dx, dy) takes the whole pixels and,
// per axis:
//   1. collects the riders first (movers standing exactly on its top),
//   2. turns itself non-collidable, moves,
//   3. pushes every overlapping mover out of the way (moveExact; if the mover is blocked it is
//      squished: mover.onSquish(solid) is called and the mover is left where it was blocked),
//   4. carries the riders that were not pushed,
//   5. turns collidable again.
// One-way solids never push sideways; riders are carried, and on the way up they lift any mover
// whose feet they pass through (unless the mover is dropping through).
// vx / vy hold the last move in px/s so riders inherit momentum when they jump off (mover.liftVx).
//
// Usage: keep one array of solids per room; set mover.solids = that array; call solid.move()
// (or solid.moveTo()) once per tick BEFORE the movers update, passing the movers that can touch it.
//
// PHYS owns this file.

import { roundSym } from '../core/math.js';

export class Solid {
  /** @param {{ x: number, y: number, w: number, h: number, oneWay?: boolean, id?: number }} o */
  constructor(o) {
    this.x = Math.round(o.x); this.y = Math.round(o.y);
    this.w = o.w | 0; this.h = o.h | 0;
    this.rx = 0; this.ry = 0;
    this.oneWay = !!o.oneWay;
    this.collidable = true;
    this.id = o.id ?? 0;
    /** px/s of the last move (lift velocity for riders) */
    this.vx = 0; this.vy = 0;
    /** @type {Uint8Array} riders flags, grown at load time by reserve() */
    this._ride = new Uint8Array(16);
  }

  /** @param {number} x @param {number} y @param {number} w @param {number} h */
  overlaps(x, y, w, h) { return x < this.x + this.w && x + w > this.x && y < this.y + this.h && y + h > this.y; }

  /** make room for n movers (call at load time; move() never allocates) */
  reserve(n) { if (this._ride.length < n) this._ride = new Uint8Array(n); }

  /**
   * Move to an absolute position (float px), e.g. from a path; dt sets the lift velocity.
   * @param {number} x @param {number} y @param {import('./mover.js').Mover[]} movers @param {import('./tilemap.js').Tilemap} map @param {number} dt
   */
  moveTo(x, y, movers, map, dt) { this.move(x - (this.x + this.rx), y - (this.y + this.ry), movers, map, dt); }

  /**
   * @param {number} dx px (float) @param {number} dy px (float)
   * @param {import('./mover.js').Mover[]} movers movers that may ride or be pushed
   * @param {import('./tilemap.js').Tilemap} map
   * @param {number} [dt] tick length for the lift velocity (default 1/60)
   */
  move(dx, dy, movers, map, dt = 1 / 60) {
    this.vx = dx / dt; this.vy = dy / dt;
    this.rx += dx; this.ry += dy;
    const mx = roundSym(this.rx), my = roundSym(this.ry);
    if (mx === 0 && my === 0) return;
    if (movers.length > this._ride.length) this.reserve(movers.length * 2); // only grows if the caller skipped reserve()
    const ride = this._ride;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      ride[i] = !m.noclip && m.isRiding(this) && (!this.oneWay || (m.dropThrough <= 0 && !m.noOneWay)) ? 1 : 0;
    }
    this.collidable = false;
    if (mx !== 0) {
      this.rx -= mx; this.x += mx;
      for (let i = 0; i < movers.length; i++) {
        const m = movers[i];
        if (m.noclip) continue;
        if (!this.oneWay && this.overlaps(m.x, m.y, m.w, m.h)) {
          const push = mx > 0 ? this.x + this.w - m.x : this.x - (m.x + m.w);
          if (m.moveExactX(map, push) && m.onSquish) m.onSquish(this);
        } else if (ride[i]) m.moveExactX(map, mx);
      }
    }
    if (my !== 0) {
      this.ry -= my; this.y += my;
      for (let i = 0; i < movers.length; i++) {
        const m = movers[i];
        if (m.noclip) continue;
        if (!this.oneWay && this.overlaps(m.x, m.y, m.w, m.h)) {
          const push = my > 0 ? this.y + this.h - m.y : this.y - (m.y + m.h);
          if (m.moveExactY(map, push) && m.onSquish) m.onSquish(this);
        } else if (ride[i]) {
          m.moveExactY(map, my);
        } else if (this.oneWay && my < 0 && m.dropThrough <= 0 && !m.noOneWay) {
          // a rising one-way lifts movers whose feet it passed through this step
          const feet = m.y + m.h;
          if (feet > this.y && feet <= this.y - my && m.x + m.w > this.x && m.x < this.x + this.w) m.moveExactY(map, this.y - feet);
        }
      }
    }
    this.collidable = true;
  }
}
