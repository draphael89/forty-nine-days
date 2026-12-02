// CPU particles: SoA pool, seeded stream, typed emitters, tile collision; drawn as pixel instances
// through the renderer API (renderer.particle(x, y, layer, color, emissive, mat)). DOM-free,
// allocation-free in update/draw. Owner: PHYS.
// Technique: Emberwick engine digest §4 (particles.js): SoA capacity 4096, swap-remove kill,
// deterministic from a seed, type definitions (burst, angle, spread, speed, life, gravity, drag,
// wind, wander), stepped colour over life, collision none / die / bounce / stick.
//
//   const parts = createParticles({ seed: streams.seedFor('particles', 0) });
//   const dust = parts.define('landDust', PRESETS.landDust);
//   events.on('player:land', (x, y) => parts.emit(dust, x + 6, y + 28, 6));
//   parts.update(dt, map, tick); parts.draw(renderer);

import { createRng, vnoise } from '../core/rng.js';
import { MAT } from '../art/materials.js';
import { rampAt } from '../art/palette.js';
import { LAYER } from '../render/layers.js';
import { TK } from './tilemap.js';

/** Collision modes. */
export const PCOL = Object.freeze({ NONE: 0, DIE: 1, BOUNCE: 2, STICK: 3 });

/**
 * @typedef {Object} ParticleType
 * @property {[number, number]} life ticks (min, max)
 * @property {[number, number]} speed px/s (min, max)
 * @property {number} [angle] radians, 0 = +x, -PI/2 = up
 * @property {number} [spread] radians (full cone)
 * @property {number} [gravity] px/s^2
 * @property {number} [drag] fraction of velocity lost per second (0..1)
 * @property {number} [wind] 0..1 response to the wind field
 * @property {number} [wander] px/s sideways sine wander
 * @property {[number, number]} [area] spawn box w, h around the point
 * @property {number[]} colors 0xRRGGBB stepped over life (first = birth)
 * @property {[number, number]} [emissive] 0..255 at birth, at death
 * @property {number} [collide] PCOL
 * @property {number} [bounce] 0..1 restitution
 * @property {number} [layer] LAYER id (default FRONT)
 * @property {number} [mat] material id (default MAT.FX)
 */

/** Presets (colours are palette ramp picks; ART may restyle them with define(name, def)). */
export const PRESETS = Object.freeze({
  landDust: { life: [14, 24], speed: [20, 55], angle: -Math.PI / 2, spread: Math.PI * 0.9, gravity: 60, drag: 0.9, colors: [rampAt('hub.mist_silver', 2), rampAt('hub.wet_stone', 4), rampAt('hub.wet_stone', 3)], collide: PCOL.DIE, layer: LAYER.FRONT, mat: MAT.FX, area: [10, 1] },
  stepDust: { life: [8, 14], speed: [10, 30], angle: -Math.PI / 2, spread: Math.PI * 0.6, gravity: 40, drag: 0.9, colors: [rampAt('hub.wet_stone', 4), rampAt('hub.wet_stone', 3)], collide: PCOL.DIE, layer: LAYER.FRONT, mat: MAT.FX, area: [4, 1] },
  dashEmber: { life: [10, 22], speed: [5, 30], angle: Math.PI, spread: 0.8, gravity: -30, drag: 0.6, wind: 0.5, colors: [rampAt('hero.soul_cyan', 4), rampAt('hero.soul_cyan', 2), rampAt('hero.soul_cyan', 1)], emissive: [230, 60], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [8, 20] },
  hitSpark: { life: [6, 12], speed: [90, 200], angle: 0, spread: Math.PI * 2, gravity: 500, drag: 0.5, colors: [rampAt('hub.butter_lamp', 4), rampAt('hub.butter_lamp', 3), rampAt('hub.forge_ember', 2)], emissive: [255, 80], collide: PCOL.BOUNCE, bounce: 0.35, layer: LAYER.FRONT, mat: MAT.FX_SPARK },
  mote: { life: [90, 160], speed: [2, 10], angle: -Math.PI / 2, spread: Math.PI, gravity: -4, drag: 0.2, wind: 1, wander: 8, colors: [rampAt('hero.soul_cyan', 3), rampAt('hero.soul_cyan', 2)], emissive: [180, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [32, 16] },
  drip: { life: [40, 80], speed: [0, 4], angle: Math.PI / 2, spread: 0.1, gravity: 500, drag: 0, colors: [rampAt('hub.mirror_water', 4)], collide: PCOL.STICK, layer: LAYER.FRONT, mat: MAT.FX },
});

/**
 * @param {{ capacity?: number, seed?: number, types?: number }} [opts]
 */
export function createParticles(opts = {}) {
  const CAP = opts.capacity ?? 4096, TCAP = opts.types ?? 32;
  const x = new Float64Array(CAP), y = new Float64Array(CAP), vx = new Float64Array(CAP), vy = new Float64Array(CAP);
  const age = new Int32Array(CAP), life = new Int32Array(CAP), type = new Uint8Array(CAP), stuck = new Uint8Array(CAP), phase = new Float64Array(CAP);
  /** @type {any[]} */ const types = [];
  const names = new Map();
  let rng = createRng(opts.seed ?? 1);

  const P = {
    count: 0, capacity: CAP, seed: (opts.seed ?? 1) >>> 0,
    /** emitted but dropped because the pool was full */
    dropped: 0,
    /** wind seed + scale for the 'wind' response */
    windBase: 0, windGust: 20,
    x, y,

    /** @param {string} name @param {ParticleType} def @returns {number} type id */
    define(name, def) {
      if (names.has(name)) { types[names.get(name)] = normalise(def); return names.get(name); }
      if (types.length >= TCAP) throw new Error('particles: too many types');
      types.push(normalise(def)); names.set(name, types.length - 1);
      return types.length - 1;
    },
    typeId: (name) => names.get(name) ?? -1,

    /** Emit n particles of type t at (X, Y); dirX = -1 mirrors the angle. */
    emit(t, X, Y, n = 1, dirX = 1) {
      const d = types[t];
      if (!d) return;
      for (let k = 0; k < n; k++) {
        if (P.count >= CAP) { P.dropped++; continue; }
        const i = P.count++;
        const a = d.angle + (rng.float() - 0.5) * d.spread, s = d.speed[0] + rng.float() * (d.speed[1] - d.speed[0]);
        x[i] = X + (rng.float() - 0.5) * d.area[0]; y[i] = Y + (rng.float() - 0.5) * d.area[1];
        vx[i] = Math.cos(a) * s * dirX; vy[i] = Math.sin(a) * s;
        age[i] = 0; life[i] = d.life[0] + ((rng.float() * (d.life[1] - d.life[0] + 1)) | 0); type[i] = t; stuck[i] = 0;
        phase[i] = rng.float() * 6.283;
      }
    },

    /** @param {number} dt @param {import('./tilemap.js').Tilemap | null} [map] @param {number} [tick] */
    update(dt, map = null, tick = 0) {
      let i = 0;
      while (i < P.count) {
        const d = types[type[i]];
        if (++age[i] >= life[i]) { kill(i); continue; }
        if (stuck[i]) { i++; continue; }
        vy[i] += d.gravity * dt;
        const k = Math.max(0, 1 - d.drag * dt);
        vx[i] *= k; vy[i] *= k;
        let ax = 0;
        if (d.wind > 0) ax += d.wind * (P.windBase + P.windGust * (vnoise(P.seed, x[i] / 96 + tick * 0.02, y[i] / 96, 1) * 2 - 1));
        if (d.wander > 0) ax += d.wander * Math.sin(phase[i] + age[i] * 0.15);
        const nx = x[i] + (vx[i] + ax) * dt, ny = y[i] + vy[i] * dt;
        if (map && d.collide !== PCOL.NONE && map.kindAt(Math.floor(nx) >> 4, Math.floor(ny) >> 4) === TK.SOLID) {
          if (d.collide === PCOL.DIE) { kill(i); continue; }
          if (d.collide === PCOL.STICK) { stuck[i] = 1; i++; continue; }
          // bounce: revert the axis that entered
          if (map.kindAt(Math.floor(nx) >> 4, Math.floor(y[i]) >> 4) === TK.SOLID) vx[i] = -vx[i] * d.bounce;
          else x[i] = nx;
          if (map.kindAt(Math.floor(x[i]) >> 4, Math.floor(ny) >> 4) === TK.SOLID) { vy[i] = -vy[i] * d.bounce; vx[i] *= 0.7; }
          else y[i] = ny;
        } else { x[i] = nx; y[i] = ny; }
        i++;
      }
    },

    /**
     * Submit every live particle as a 1 px instance.
     * @param {{ particle: (x: number, y: number, layer: number, color: number, emissive?: number, mat?: number) => void }} r
     * @param {number} [ox] @param {number} [oy] offset (debug renderers)
     */
    draw(r, ox = 0, oy = 0) {
      for (let i = 0; i < P.count; i++) {
        const d = types[type[i]], t = age[i] / life[i];
        const nc = d.colors.length, c = d.colors[Math.min(nc - 1, (t * nc) | 0)];
        const e = d.emissive[0] + (d.emissive[1] - d.emissive[0]) * t;
        r.particle(Math.round(x[i]) + ox, Math.round(y[i]) + oy, d.layer, c, e / 255, d.mat); // presets are 0..255, the renderer takes 0..1 (R3 fix)
      }
    },

    /** reseed (room change keeps no particles) */
    reset(seed = P.seed) { P.count = 0; P.dropped = 0; P.seed = seed >>> 0; rng = createRng(P.seed); },
    /** FNV-style digest of the live state (determinism checks) */
    digest() {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < P.count; i++) { h = Math.imul(h ^ (Math.round(x[i] * 16) | 0), 16777619) >>> 0; h = Math.imul(h ^ (Math.round(y[i] * 16) | 0), 16777619) >>> 0; }
      return (h ^ P.count) >>> 0;
    },
  };

  function kill(i) {
    const j = --P.count;
    if (i !== j) { x[i] = x[j]; y[i] = y[j]; vx[i] = vx[j]; vy[i] = vy[j]; age[i] = age[j]; life[i] = life[j]; type[i] = type[j]; stuck[i] = stuck[j]; phase[i] = phase[j]; }
  }

  return P;
}

/** @param {ParticleType} d */
function normalise(d) {
  return {
    life: d.life, speed: d.speed, angle: d.angle ?? 0, spread: d.spread ?? 0, gravity: d.gravity ?? 0, drag: d.drag ?? 0,
    wind: d.wind ?? 0, wander: d.wander ?? 0, area: d.area ?? [0, 0], colors: d.colors, emissive: d.emissive ?? [0, 0],
    collide: d.collide ?? PCOL.NONE, bounce: d.bounce ?? 0.3, layer: d.layer ?? LAYER.FRONT, mat: d.mat ?? MAT.FX,
  };
}
