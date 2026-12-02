// Verlet chains for scarf, hood tip, hair and beads (animation-motion.md §2.5). Fixed 60 Hz step,
// deterministic (wind from a hash of tick + entity, never Math.random), allocation-free after
// creation. Node 0 is pinned to a socket the caller moves; velocity enters through it. Owner: ART.

import { hash2 } from '../core/rng.js';

/**
 * @typedef {Object} Chain
 * @property {number} n @property {number} seg  segment length px
 * @property {Float64Array} x @property {Float64Array} y @property {Float64Array} px @property {Float64Array} py
 * @property {number} gravity px/s^2 @property {number} damping per tick @property {number} iters
 * @property {number} maxBend  max angle between segments (radians): the soft angle constraint
 * @property {number} wind     gust strength px/s^2 @property {number} seed
 * @property {number} [driftX]  steady horizontal acceleration px/s^2 (R4; the rig sets it away from the facing)
 */

/** @param {{ n?: number, seg?: number, gravity?: number, damping?: number, iters?: number, maxBend?: number, wind?: number, seed?: number, wave?: number, wavePeriod?: number, waveLen?: number, taut?: boolean, lift?: number }} [o] @returns {Chain} */
export function createChain(o = {}) {
  const n = o.n ?? 6;
  return { n, seg: o.seg ?? 4, x: new Float64Array(n), y: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n),
    gravity: o.gravity ?? 400, damping: o.damping ?? 0.92, iters: o.iters ?? 3, maxBend: o.maxBend ?? 0.9, wind: o.wind ?? 60, seed: o.seed ?? 1,
    driftX: 0, floorY: Infinity, wave: o.wave ?? 0, wavePeriod: o.wavePeriod ?? 48, waveLen: o.waveLen ?? 4.5, taut: !!o.taut, lift: o.lift ?? 0 };
}

/** Lay the chain out straight from (ax, ay) in direction (dx, dy), at rest. */
export function resetChain(c, ax, ay, dx = -1, dy = 0.35) {
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i < c.n; i++) { c.x[i] = c.px[i] = ax + (dx / l) * c.seg * i; c.y[i] = c.py[i] = ay + (dy / l) * c.seg * i; }
}

/**
 * One fixed step. Node 0 is moved to the socket (ax, ay); the rest integrate with gravity,
 * damping and a deterministic gust, then satisfy distance + soft angle constraints.
 * @param {Chain} c @param {number} dt @param {number} ax @param {number} ay @param {number} tick
 */
export function stepChain(c, dt, ax, ay, tick) {
  const g = c.gravity * dt * dt;
  const gust = c.wind ? ((hash2(c.seed, tick >> 4) & 1023) / 1023 - 0.5) * c.wind * dt * dt : 0;
  const wave = (c.wave ?? 0) * dt * dt;
  const drift = (c.driftX ?? 0) * dt * dt;                  // R4: a steady sideways pull (a scarf that floats behind its wearer)
  const lift = (c.lift ?? 0) * dt * dt;                     // R4-fix: buoyancy that grows toward the tip, so the streamer never hangs dead straight
  c.px[0] = c.x[0]; c.py[0] = c.y[0]; c.x[0] = ax; c.y[0] = ay;
  for (let i = 1; i < c.n; i++) {
    const vx = (c.x[i] - c.px[i]) * c.damping, vy = (c.y[i] - c.py[i]) * c.damping;
    c.px[i] = c.x[i]; c.py[i] = c.y[i];
    // R4: a travelling wave down the chain (a flag's flutter), phase from the tick: deterministic
    const wv = wave ? wave * Math.sin(6.283185307179586 * (tick / c.wavePeriod - i / c.waveLen)) * (i / c.n) : 0;
    c.x[i] += vx + gust * (i / c.n) + drift; c.y[i] += vy + g + wv - lift * (i / (c.n - 1));
  }
  for (let k = 0; k < c.iters; k++) {
    for (let i = 1; i < c.n; i++) {
      const dx = c.x[i] - c.x[i - 1], dy = c.y[i] - c.y[i - 1], d = Math.hypot(dx, dy) || 1e-6, f = (d - c.seg) / d;
      if (i === 1) { c.x[i] -= dx * f; c.y[i] -= dy * f; }
      else { c.x[i] -= dx * f * 0.5; c.y[i] -= dy * f * 0.5; c.x[i - 1] += dx * f * 0.5; c.y[i - 1] += dy * f * 0.5; }
    }
    // R4: an optional floor (world y) the chain rests on
    if (c.floorY !== Infinity) for (let i = 1; i < c.n; i++) if (c.y[i] > c.floorY) c.y[i] = c.floorY;
    // R4-fix: inextensible from the root outward (follow the leader). The relaxation above shares the error
    // between neighbours, so at run speed every segment stayed stretched and a 20 px scarf drew 30 px long.
    if (c.taut) for (let i = 1; i < c.n; i++) {
      const dx = c.x[i] - c.x[i - 1], dy = c.y[i] - c.y[i - 1], d = Math.hypot(dx, dy);
      if (d > c.seg) { const f = c.seg / d; c.x[i] = c.x[i - 1] + dx * f; c.y[i] = c.y[i - 1] + dy * f; }
    }
    // soft angle constraint: never fold into a knot
    for (let i = 2; i < c.n; i++) {
      const ax1 = c.x[i - 1] - c.x[i - 2], ay1 = c.y[i - 1] - c.y[i - 2], bx = c.x[i] - c.x[i - 1], by = c.y[i] - c.y[i - 1];
      const a1 = Math.atan2(ay1, ax1), a2 = Math.atan2(by, bx);
      let da = a2 - a1; if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
      if (Math.abs(da) > c.maxBend) {
        const a = a1 + Math.sign(da) * c.maxBend, l = Math.min(Math.hypot(bx, by), c.seg * 1.25);   // R4: never carry a stretched segment over
        c.x[i] = c.x[i - 1] + Math.cos(a) * l; c.y[i] = c.y[i - 1] + Math.sin(a) * l;
      }
    }
  }
  if (c.floorY !== Infinity) for (let i = 1; i < c.n; i++) if (c.y[i] > c.floorY) { c.y[i] = c.floorY; if (c.py[i] > c.floorY) c.py[i] = c.floorY; }
}

/** FNV-style hash of the chain rounded to whole px (frame-cache key part). */
export function chainHash(c, ox = 0, oy = 0) {
  let h = 0x811c9dc5;
  for (let i = 0; i < c.n; i++) { h = Math.imul(h ^ (Math.round(c.x[i] - ox) & 0xffff), 0x01000193); h = Math.imul(h ^ (Math.round(c.y[i] - oy) & 0xffff), 0x01000193); }
  return h >>> 0;
}
