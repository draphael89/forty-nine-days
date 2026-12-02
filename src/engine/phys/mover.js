// Integer-pixel AABB mover against a Tilemap and moving Solids (Celeste/TowerFall style;
// technique from the Emberwick engine digest §4). DOM-free.
//
// - Position is integer px (x, y = top-left of the collision box) plus sub-pixel remainders
//   rx, ry. moveX/moveY add an amount, take the whole pixels with symmetric rounding, then
//   step one pixel at a time so nothing tunnels at any speed. moveExactX/Y step whole pixels
//   without touching the remainders (pushes and carries from moving solids).
// - Axes are resolved separately (X then Y is the caller's choice).
// - ONEWAY tiles (and one-way Solids) block only downward motion, only when the feet are
//   exactly on the top, and never while `dropThrough > 0` (down + jump) or `noOneWay`.
// - Corner handling while stepping:
//     moveY(..., cornerNudge, prefer): moving UP into a ceiling corner slides sideways up to
//       cornerNudge px (corner correction, DESIGN_LOCK player.tuning.corner_correction).
//     moveX(..., nudgeUp, nudgeDown): moving sideways into a ledge lip steps up to nudgeUp px
//       (auto-mantle while rising / dash corner correction) or down up to nudgeDown px.
// - The mover never ends a call inside a SOLID tile or collidable Solid it did not start inside.
// - `solids` (optional, shared array of Solid from ./solids.js) adds moving blockers and
//   one-way platforms; `riding` is the solid the mover stands on after contacts().
//
// PHYS owns this file (R3 spine API kept: collideAt, oneWayUnder, moveX, moveY, contacts,
// depenetrate, embedded, and every field listed in docs/ARCHITECTURE.md §6.3).

import { roundSym } from '../core/math.js';

export class Mover {
  /** @param {{ x: number, y: number, w: number, h: number }} o */
  constructor(o) {
    this.x = Math.round(o.x); this.y = Math.round(o.y);
    this.w = o.w | 0; this.h = o.h | 0;
    this.rx = 0; this.ry = 0;
    /** velocity in px/s (owned by the controller; the mover only zeroes it on impact) */
    this.vx = 0; this.vy = 0;
    /** ticks during which one-way platforms are ignored (drop-through) */
    this.dropThrough = 0;
    /** ignore one-ways entirely (flyers) */
    this.noOneWay = false;
    /** collision off (debug / negative control in checks). Never set by gameplay. */
    this.noclip = false;
    // contacts, refreshed by contacts()
    this.grounded = false; this.onOneWay = false; this.wallL = false; this.wallR = false; this.ceiling = false;
    /** -1 / 0 / 1: which side the last moveX hit */
    this.hitX = 0;
    /** -1 / 0 / 1: last moveY hit (1 = landed, -1 = bonked) */
    this.hitY = 0;
    /** px the last moveX stepped up (+) or down (-) to get around a lip (0 = none) */
    this.nudgedY = 0;
    /** px the last moveY slid sideways around a ceiling corner (0 = none) */
    this.nudgedX = 0;
    /** @type {import('./solids.js').Solid[] | null} moving solids / platforms this mover collides with */
    this.solids = null;
    /** @type {import('./solids.js').Solid | null} solid stood on (after contacts) */
    this.riding = null;
    /** velocity inherited from the solid last ridden (px/s), for jumping off moving platforms */
    this.liftVx = 0; this.liftVy = 0;
    /** ticks the lift velocity stays valid after leaving the solid */
    this.liftTicks = 0;
    /** @type {null | ((solid: any) => void)} called when a moving solid crushes this mover */
    this.onSquish = null;
  }

  get cx() { return this.x + this.w / 2; }
  get feetY() { return this.y + this.h; }

  /** @param {import('./tilemap.js').Tilemap} map */
  collideAt(map, x, y) {
    if (this.noclip) return false;
    if (map.rectSolid(x, y, this.w, this.h)) return true;
    const S = this.solids;
    if (S) for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.collidable && !s.oneWay && s.overlaps(x, y, this.w, this.h)) return true; }
    return false;
  }

  /** one-way support directly under the box at (x, y) (tiles or one-way solids) */
  oneWayUnder(map, x, y) {
    if (this.noclip || this.noOneWay || this.dropThrough > 0) return false;
    if (map.oneWayTopAt(x, this.w, y + this.h)) return true;
    const S = this.solids;
    if (S) for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.collidable && s.oneWay && s.y === y + this.h && x + this.w > s.x && x < s.x + s.w) return true; }
    return false;
  }

  /**
   * @param {import('./tilemap.js').Tilemap} map @param {number} amount px (may be fractional)
   * @param {number} [nudgeUp] on a block, try stepping up to this many px (lip / mantle)
   * @param {number} [nudgeDown] on a block, try stepping down to this many px (dash corner)
   * @returns {boolean} blocked
   */
  moveX(map, amount, nudgeUp = 0, nudgeDown = 0) {
    this.hitX = 0; this.nudgedY = 0;
    if (amount === 0) return false;
    this.rx += amount;
    const n = roundSym(this.rx);
    if (n === 0) return false;
    this.rx -= n;
    const blocked = this.moveExactX(map, n, nudgeUp, nudgeDown);
    if (blocked) this.rx = 0;
    return blocked;
  }

  /**
   * Step n whole px sideways; remainders untouched.
   * @param {import('./tilemap.js').Tilemap} map @param {number} n integer px
   * @returns {boolean} blocked
   */
  moveExactX(map, n, nudgeUp = 0, nudgeDown = 0) {
    this.hitX = 0;
    const s = n > 0 ? 1 : -1;
    let up = nudgeUp, down = nudgeDown; // budget for the whole call, so a staircase cannot climb further
    while (n !== 0) {
      if (this.collideAt(map, this.x + s, this.y)) {
        let k = 0;
        for (let d = 1; d <= up; d++) if (!this.collideAt(map, this.x, this.y - d) && !this.collideAt(map, this.x + s, this.y - d)) { k = -d; break; }
        if (k === 0) for (let d = 1; d <= down; d++) if (!this.collideAt(map, this.x, this.y + d) && !this.collideAt(map, this.x + s, this.y + d)) { k = d; break; }
        if (k === 0) { this.hitX = s; return true; }
        if (k < 0) up += k; else down -= k;
        this.y += k; this.nudgedY -= k; this.ry = 0;
      }
      this.x += s; n -= s;
    }
    return false;
  }

  /**
   * @param {import('./tilemap.js').Tilemap} map @param {number} amount px
   * @param {number} [cornerNudge] when moving up into a ceiling, try sliding up to this many px sideways
   * @param {number} [prefer] -1 / 1: side to try first for the nudge
   * @returns {boolean} blocked
   */
  moveY(map, amount, cornerNudge = 0, prefer = 1) {
    this.hitY = 0; this.nudgedX = 0;
    if (amount === 0) return false;
    this.ry += amount;
    const n = roundSym(this.ry);
    if (n === 0) return false;
    this.ry -= n;
    const blocked = this.moveExactY(map, n, cornerNudge, prefer);
    if (blocked) this.ry = 0;
    return blocked;
  }

  /**
   * Step n whole px vertically; remainders untouched.
   * @param {import('./tilemap.js').Tilemap} map @param {number} n integer px
   * @returns {boolean} blocked
   */
  moveExactY(map, n, cornerNudge = 0, prefer = 1) {
    this.hitY = 0;
    const s = n > 0 ? 1 : -1;
    const p = prefer < 0 ? -1 : 1;
    while (n !== 0) {
      if (s > 0) {
        if (this.collideAt(map, this.x, this.y + 1) || this.oneWayUnder(map, this.x, this.y)) { this.hitY = 1; return true; }
      } else if (this.collideAt(map, this.x, this.y - 1)) {
        let dx = 0;
        for (let k = 1; k <= cornerNudge && dx === 0; k++) {
          if (!this.collideAt(map, this.x + p * k, this.y - 1) && !this.collideAt(map, this.x + p * k, this.y)) dx = p * k;
          else if (!this.collideAt(map, this.x - p * k, this.y - 1) && !this.collideAt(map, this.x - p * k, this.y)) dx = -p * k;
        }
        if (dx === 0) { this.hitY = -1; return true; }
        this.x += dx; this.nudgedX += dx;
      }
      this.y += s; n -= s;
    }
    return false;
  }

  /** is this mover standing exactly on top of `solid` (x-overlap, feet on its top) */
  isRiding(solid) { return this.y + this.h === solid.y && this.x + this.w > solid.x && this.x < solid.x + solid.w; }

  /** Refresh grounded / wall / ceiling / riding contacts. @param {import('./tilemap.js').Tilemap} map */
  contacts(map) {
    const solidBelow = this.collideAt(map, this.x, this.y + 1);
    // a body RISING past a one-way top is not standing on it (R3 fix: feet aligned with the top
    // mid-rise used to count as a landing and refill air moves)
    this.onOneWay = !solidBelow && this.vy >= 0 && this.oneWayUnder(map, this.x, this.y);
    this.grounded = solidBelow || this.onOneWay;
    this.wallL = this.collideAt(map, this.x - 1, this.y);
    this.wallR = this.collideAt(map, this.x + 1, this.y);
    this.ceiling = this.collideAt(map, this.x, this.y - 1);
    this.riding = null;
    const S = this.solids;
    if (S && this.grounded && !this.noclip) for (let i = 0; i < S.length; i++) {
      const s = S[i];
      if (s.collidable && this.isRiding(s) && (!s.oneWay || (this.dropThrough <= 0 && !this.noOneWay))) { this.riding = s; break; }
    }
    if (this.riding) { this.liftVx = this.riding.vx; this.liftVy = this.riding.vy; this.liftTicks = 6; }
    else if (this.liftTicks > 0 && --this.liftTicks === 0) { this.liftVx = 0; this.liftVy = 0; }
  }

  /**
   * Wall sensor: a solid within `dist` px on side `dir` (-1 left, 1 right), tested along the body
   * but not its bottom `dist + 1` px, so a ledge lip at the feet does not count as a wall (digest §4).
   * @param {import('./tilemap.js').Tilemap} map @param {number} dir @param {number} [dist]
   */
  wallAt(map, dir, dist = 1) {
    if (this.noclip) return false;
    const sx = dir > 0 ? this.x + this.w : this.x - dist, sh = this.h - (dist + 1);
    if (sh <= 0) return false;
    if (map.rectSolid(sx, this.y, dist, sh)) return true;
    const S = this.solids;
    if (S) for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.collidable && !s.oneWay && s.overlaps(sx, this.y, dist, sh)) return true; }
    return false;
  }

  /** Push the box out of solids (spawn, teleport). Searches up, left, right, down up to maxDist px. */
  depenetrate(map, maxDist = 16) {
    if (!this.collideAt(map, this.x, this.y)) return true;
    for (let d = 1; d <= maxDist; d++) {
      if (!this.collideAt(map, this.x, this.y - d)) { this.y -= d; this.rx = this.ry = 0; return true; }
      if (!this.collideAt(map, this.x - d, this.y)) { this.x -= d; this.rx = this.ry = 0; return true; }
      if (!this.collideAt(map, this.x + d, this.y)) { this.x += d; this.rx = this.ry = 0; return true; }
      if (!this.collideAt(map, this.x, this.y + d)) { this.y += d; this.rx = this.ry = 0; return true; }
    }
    return false;
  }

  /** inside a solid tile right now (checks / assertions; tiles only, like the R3 spine) */
  embedded(map) { return map.rectSolid(this.x, this.y, this.w, this.h); }

  /** inside a solid tile or collidable non-one-way Solid right now */
  embeddedAny(map) {
    if (map.rectSolid(this.x, this.y, this.w, this.h)) return true;
    const S = this.solids;
    if (S) for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.collidable && !s.oneWay && s.overlaps(this.x, this.y, this.w, this.h)) return true; }
    return false;
  }
}
