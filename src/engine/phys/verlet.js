// Verlet points and sticks: ropes, chains, banners / cloth strips with pins, wind, optional tile
// collision. Fixed iterations, deterministic (wind from seeded value noise of position + tick, never
// Math.random), allocation-free per step (SoA typed arrays sized at creation). DOM-free. Owner: PHYS.
// Technique: Emberwick engine digest §4 (verlet.js): SoA points, stick modes both / pull / push,
// damping^(60 dt), wind response, gravity dt^2, k = stiff (d - len) / (d Σw), tile collision that
// reverts the entering axis and keeps (1 - friction) of the tangential motion.
//
//   const v = createVerlet({ capacity: 256, sticks: 512, seed });
//   const rope = makeRope(v, x0, y0, x1, y1, 12, 1.05);     // pinned at the start
//   const flag = makeBanner(v, x, y, 4, 8, 3);              // cols x rows, top row pinned
//   v.setPin(rope.first, hx, hy);                           // move a pin (follows a body)
//   v.step(1 / 60, map, tick);                              // once per tick
//   for (let i = 0; i < v.sticks; i++) draw(v.ax(i), v.ay(i), v.bx(i), v.by(i));

import { vnoise } from '../core/rng.js';

/** Stick modes. */
export const STICK = Object.freeze({ BOTH: 0, PULL: 1, PUSH: 2 });
/** Point flags. */
export const VPF = Object.freeze({ COLLIDE: 1 });

/**
 * @param {{ capacity?: number, sticks?: number, gravity?: number, damping?: number, iterations?: number,
 *           seed?: number, friction?: number,
 *           wind?: { base?: number, gust?: number, scale?: number, speed?: number, response?: number } }} [opts]
 */
export function createVerlet(opts = {}) {
  const CAP = opts.capacity ?? 256, SCAP = opts.sticks ?? 512;
  const x = new Float64Array(CAP), y = new Float64Array(CAP), px = new Float64Array(CAP), py = new Float64Array(CAP);
  const inv = new Float64Array(CAP), flags = new Uint8Array(CAP), pinX = new Float64Array(CAP), pinY = new Float64Array(CAP);
  const wv = new Float64Array(CAP); // per-point wind velocity state (px/s)
  const sa = new Int32Array(SCAP), sb = new Int32Array(SCAP), slen = new Float64Array(SCAP), sk = new Float64Array(SCAP), smode = new Uint8Array(SCAP);
  // radial puffs (a dash pushes the banners): x, y, radius, strength, life, age
  const PUFFS = 8, pf = new Float64Array(PUFFS * 6);

  const v = {
    points: 0, sticks: 0,
    gravity: opts.gravity ?? 600,
    damping: opts.damping ?? 0.985,
    iterations: opts.iterations ?? 4,
    friction: opts.friction ?? 0.4,
    seed: (opts.seed ?? 1) >>> 0,
    wind: { base: 0, gust: 30, scale: 96, speed: 0.02, response: 3, ...(opts.wind ?? {}) },
    x, y, px, py,

    /** @returns {number} point index */
    addPoint(X, Y, invMass = 1, f = VPF.COLLIDE) {
      if (v.points >= CAP) throw new Error(`verlet: point capacity ${CAP} reached`);
      const i = v.points++;
      x[i] = px[i] = pinX[i] = X; y[i] = py[i] = pinY[i] = Y; inv[i] = invMass; flags[i] = f; wv[i] = 0;
      return i;
    },
    /** pin a point (infinite mass) at its current position */
    pin(i) { inv[i] = 0; pinX[i] = x[i]; pinY[i] = y[i]; },
    /** move a pinned point's anchor (it is placed there on the next step) */
    setPin(i, X, Y) { pinX[i] = X; pinY[i] = Y; },
    unpin(i, invMass = 1) { inv[i] = invMass; },
    isPinned: (i) => inv[i] === 0,
    /** @returns {number} stick index; len < 0 = current distance */
    addStick(a, b, len = -1, stiff = 1, mode = STICK.BOTH) {
      if (v.sticks >= SCAP) throw new Error(`verlet: stick capacity ${SCAP} reached`);
      const s = v.sticks++;
      sa[s] = a; sb[s] = b; slen[s] = len >= 0 ? len : Math.hypot(x[b] - x[a], y[b] - y[a]); sk[s] = stiff; smode[s] = mode;
      return s;
    },
    ax: (s) => x[sa[s]], ay: (s) => y[sa[s]], bx: (s) => x[sb[s]], by: (s) => y[sb[s]],
    stickA: (s) => sa[s], stickB: (s) => sb[s], stickLen: (s) => slen[s],

    /** horizontal wind (px/s) at a point and tick: base + gusting value noise (deterministic) */
    windAt(X, Y, tick) {
      const W = v.wind;
      return W.base + W.gust * (vnoise(v.seed, X / W.scale + tick * W.speed, Y / W.scale, 1) * 2 - 1);
    },
    /** a radial wind pulse (dash, explosion) fading over `life` ticks */
    puff(X, Y, radius, strength, life = 20) {
      let k = 0, oldest = -1;
      for (let i = 0; i < PUFFS; i++) { if (pf[i * 6 + 4] <= pf[i * 6 + 5]) { k = i; oldest = -2; break; } if (pf[i * 6 + 5] > oldest) { oldest = pf[i * 6 + 5]; k = i; } }
      pf[k * 6] = X; pf[k * 6 + 1] = Y; pf[k * 6 + 2] = radius; pf[k * 6 + 3] = strength; pf[k * 6 + 4] = life; pf[k * 6 + 5] = 0;
    },

    /**
     * One fixed step.
     * @param {number} dt @param {import('./tilemap.js').Tilemap | null} [map] tile collision (points with VPF.COLLIDE)
     * @param {number} [tick] sim tick (drives the wind field)
     */
    step(dt, map = null, tick = 0) {
      const n = v.points, damp = Math.pow(v.damping, 60 * dt), g = v.gravity * dt * dt, resp = Math.min(1, v.wind.response * dt);
      for (let i = 0; i < n; i++) {
        if (inv[i] === 0) { px[i] = x[i]; py[i] = y[i]; x[i] = pinX[i]; y[i] = pinY[i]; continue; }
        let vx = (x[i] - px[i]) * damp, vy = (y[i] - py[i]) * damp;
        // wind: relax the point's wind velocity toward the field, add it as displacement
        let wx = v.windAt(x[i], y[i], tick), wy = 0;
        for (let k = 0; k < PUFFS; k++) {
          const o = k * 6, life = pf[o + 4], age = pf[o + 5];
          if (age >= life) continue;
          const dx = x[i] - pf[o], dy = y[i] - pf[o + 1], d = Math.hypot(dx, dy), r = pf[o + 2];
          if (d < r && d > 0.001) { const s = pf[o + 3] * (1 - d / r) * (1 - age / life); wx += dx / d * s; wy += dy / d * s; }
        }
        wv[i] += (wx - wv[i]) * resp;
        vx += wv[i] * dt * dt * 4; vy += wy * dt * dt * 4;
        px[i] = x[i]; py[i] = y[i];
        x[i] += vx; y[i] += vy + g;
      }
      for (let k = 0; k < PUFFS; k++) if (pf[k * 6 + 5] < pf[k * 6 + 4]) pf[k * 6 + 5]++;
      for (let it = 0; it < v.iterations; it++) {
        for (let s = 0; s < v.sticks; s++) {
          const a = sa[s], b = sb[s], wa = inv[a], wb = inv[b], W = wa + wb;
          if (W === 0) continue;
          const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy);
          if (d < 1e-9) continue;
          const diff = d - slen[s];
          if ((smode[s] === STICK.PULL && diff <= 0) || (smode[s] === STICK.PUSH && diff >= 0)) continue;
          const k = sk[s] * diff / (d * W);
          x[a] += dx * k * wa; y[a] += dy * k * wa;
          x[b] -= dx * k * wb; y[b] -= dy * k * wb;
        }
        if (map) collide(map);
      }
    },

    /** largest stick stretch ratio d / len (stability checks) */
    maxStretch() {
      let m = 0;
      for (let s = 0; s < v.sticks; s++) { if (slen[s] <= 0) continue; const r = Math.hypot(x[sb[s]] - x[sa[s]], y[sb[s]] - y[sa[s]]) / slen[s]; if (r > m) m = r; }
      return m;
    },
    /** all coordinates finite */
    finite() { for (let i = 0; i < v.points; i++) if (!Number.isFinite(x[i]) || !Number.isFinite(y[i])) return false; return true; },
    clear() { v.points = 0; v.sticks = 0; pf.fill(0); },
  };

  function collide(map) {
    const f = 1 - v.friction;
    for (let i = 0; i < v.points; i++) {
      if (inv[i] === 0 || !(flags[i] & VPF.COLLIDE)) continue;
      if (!map.solidAt(x[i], y[i])) continue;
      if (!map.solidAt(px[i], y[i])) { x[i] = px[i]; y[i] = py[i] + (y[i] - py[i]) * f; }       // entered along x
      else if (!map.solidAt(x[i], py[i])) { y[i] = py[i]; x[i] = px[i] + (x[i] - px[i]) * f; } // entered along y
      else { x[i] = px[i]; y[i] = py[i]; }
      if (map.solidAt(x[i], y[i])) { x[i] = px[i]; y[i] = py[i]; } // previous position is always outside
    }
  }

  return v;
}

/**
 * A rope (pull-only sticks, so it can go slack) from (x0, y0) to (x1, y1), pinned at the start.
 * @param {ReturnType<typeof createVerlet>} v @param {number} segments @param {number} [slack] length factor
 * @param {{ pinEnd?: boolean, stiff?: number, mode?: number, invMass?: number, collide?: boolean }} [o]
 * @returns {{ first: number, count: number, firstStick: number, sticks: number }}
 */
export function makeRope(v, x0, y0, x1, y1, segments, slack = 1, o = {}) {
  const first = v.points, firstStick = v.sticks;
  const len = Math.hypot(x1 - x0, y1 - y0) * slack / segments;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    v.addPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, o.invMass ?? 1, o.collide === false ? 0 : VPF.COLLIDE);
    if (i > 0) v.addStick(first + i - 1, first + i, len, o.stiff ?? 1, o.mode ?? STICK.PULL);
  }
  v.pin(first);
  if (o.pinEnd) v.pin(first + segments);
  return { first, count: segments + 1, firstStick, sticks: v.sticks - firstStick };
}

/**
 * A chain: like a rope but rigid links (both-way sticks) and heavier links.
 * @param {ReturnType<typeof createVerlet>} v
 */
export function makeChain(v, x0, y0, x1, y1, links, o = {}) {
  return makeRope(v, x0, y0, x1, y1, links, 1, { ...o, mode: STICK.BOTH, invMass: o.invMass ?? 0.5 });
}

/**
 * A banner / cloth strip: cols x rows points `spacing` px apart hanging from (x, y); the top row
 * is pinned. Structural sticks plus shear sticks (soft) keep it from collapsing sideways.
 * @param {ReturnType<typeof createVerlet>} v
 * @returns {{ first: number, cols: number, rows: number, firstStick: number, sticks: number }}
 */
export function makeBanner(v, x, y, cols, rows, spacing = 3, o = {}) {
  const first = v.points, firstStick = v.sticks;
  const id = (c, r) => first + r * cols + c;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) v.addPoint(x + c * spacing, y + r * spacing, 1, o.collide ? VPF.COLLIDE : 0);
  for (let c = 0; c < cols; c++) v.pin(id(c, 0));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (c + 1 < cols) v.addStick(id(c, r), id(c + 1, r), spacing, 1, STICK.BOTH);
    if (r + 1 < rows) v.addStick(id(c, r), id(c, r + 1), spacing, 1, STICK.BOTH);
    if (c + 1 < cols && r + 1 < rows) {
      v.addStick(id(c, r), id(c + 1, r + 1), spacing * Math.SQRT2, o.shear ?? 0.4, STICK.BOTH);
      v.addStick(id(c + 1, r), id(c, r + 1), spacing * Math.SQRT2, o.shear ?? 0.4, STICK.BOTH);
    }
  }
  return { first, cols, rows, firstStick, sticks: v.sticks - firstStick };
}
