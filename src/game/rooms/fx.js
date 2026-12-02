// Runtime room FX (INTEGRATOR, R3): wires PHYS's particles and verlet into a play scene.
//   - particles: landing dust (player:land), footstep dust (player:step), dash embers while dashing,
//     torch embers rising from every 'torch' light, motes drifting off 'rune' decor
//   - verlet: 'banner' decor (cloth strip pinned at its top row) and 'chain' decor (hanging chain;
//     lamp: true hangs a lantern on its end with a light that follows it); a dash puffs them
// One instance per play scene. Listeners stay registered for the scene's lifetime but only act
// while the scene is entered (createPlayScene runs twice: hub and room).
// Per-tick update() and per-frame draw() allocate nothing. DOM-free; seeds come from the room seed.

import { createParticles, PRESETS, PCOL } from '../../engine/phys/particles.js';
import { createVerlet, makeBanner, makeChain } from '../../engine/phys/verlet.js';
import { PALETTE_SETS } from '../../engine/art/palette.js';
import { MAT } from '../../engine/art/materials.js';
import { LAYER } from '../../engine/render/layers.js';

const LAMP_RAMP = { hub: PALETTE_SETS.hub.butter_lamp, preta: PALETTE_SETS.preta.lantern_vermilion };
const CLOTH_RAMP = { hub: PALETTE_SETS.hub.faded_maroon, preta: PALETTE_SETS.preta.lantern_vermilion };
const IRON = PALETTE_SETS.hub.wet_stone;
const MAX_BANNERS = 4, MAX_CHAINS = 4, MAX_EMITTERS = 16;

/**
 * @param {{ events: { on: (t: string, fn: (...a: any[]) => void) => any }, land?: boolean }} deps
 */
export function createRoomFx(deps) {
  const parts = createParticles({ capacity: 2048 });
  const T = {
    land: parts.define('landDust', PRESETS.landDust),
    step: parts.define('stepDust', PRESETS.stepDust),
    dash: parts.define('dashEmber', PRESETS.dashEmber),
    mote: parts.define('mote', PRESETS.mote),
    ember: parts.define('torchEmber', emberDef(LAMP_RAMP.hub)),
  };
  const verlet = createVerlet({ capacity: 512, sticks: 1536, iterations: 6, gravity: 600 });
  // banners: first point, cols, rows; chains: first point, count, lamp flag
  const banners = new Int32Array(MAX_BANNERS * 3), chains = new Int32Array(MAX_CHAINS * 3);
  const emit = new Float64Array(MAX_EMITTERS * 3); // x, y, kind (0 torch, 1 rune)
  let nBanners = 0, nChains = 0, nEmit = 0, active = false, map = /** @type {any} */ (null);
  let cloth = CLOTH_RAMP.hub, lamp = LAMP_RAMP.hub;
  const stats = { landBursts: 0, stepPuffs: 0, dashTicks: 0 };

  // INTEGRATOR R4: deps.land === false leaves the landing puff to the combat FX's painted dust (src/game/fx), so dust never doubles
  deps.events.on('player:land', (x, y, vy) => { if (!active || deps.land === false) return; stats.landBursts++; parts.emit(T.land, x + 6, y + 27, (vy ?? 0) > 380 ? 12 : 6); });
  deps.events.on('player:step', (x, y) => { if (!active) return; stats.stepPuffs++; parts.emit(T.step, x, y - 1, 2); });
  deps.events.on('player:dash', (x, y, dir) => { if (!active) return; verlet.puff(x + 6, y + 14, 64, 900, 24); void dir; });

  const fx = {
    parts, verlet,
    /**
     * Build the room's FX from its markers. @param {import('../../engine/world/room.js').ParsedRoom} room
     * @param {number} seed room seed
     */
    enter(room, seed) {
      active = true; map = room.map;
      parts.reset((seed ^ 0x9e3779b9) >>> 0);
      verlet.clear(); verlet.seed = (seed ^ 0x85ebca6b) >>> 0;
      lamp = LAMP_RAMP[room.env.palette] ?? LAMP_RAMP.hub; cloth = CLOTH_RAMP[room.env.palette] ?? CLOTH_RAMP.hub;
      parts.define('torchEmber', emberDef(lamp));
      nBanners = 0; nChains = 0; nEmit = 0;
      for (const m of room.decor) {
        if (m.kind === 'banner' && nBanners < MAX_BANNERS) {
          const sp = m.spacing ?? 3, cols = m.cols ?? 5, rows = m.rows ?? 8;
          const b = makeBanner(verlet, Math.round(m.x - ((cols - 1) * sp) / 2), Math.round(m.y), cols, rows, sp, { shear: 0.4 });
          banners[nBanners * 3] = b.first; banners[nBanners * 3 + 1] = cols; banners[nBanners * 3 + 2] = rows; nBanners++;
        } else if (m.kind === 'chain' && nChains < MAX_CHAINS) {
          const links = m.links ?? 10, len = (m.length ?? 4) * 16;
          const c = makeChain(verlet, m.x, m.y, m.x + 0.01, m.y + len, links);
          chains[nChains * 3] = c.first; chains[nChains * 3 + 1] = c.count; chains[nChains * 3 + 2] = m.lamp ? 1 : 0; nChains++;
        } else if (m.kind === 'rune' && nEmit < MAX_EMITTERS) { emit[nEmit * 3] = m.x; emit[nEmit * 3 + 1] = m.y; emit[nEmit * 3 + 2] = 1; nEmit++; }
      }
      for (const l of room.lights) if ((l.kind ?? 'point') === 'torch' && nEmit < MAX_EMITTERS) { emit[nEmit * 3] = l.x; emit[nEmit * 3 + 1] = l.y - 2; emit[nEmit * 3 + 2] = 0; nEmit++; }
      // settle the cloth before the first frame (deterministic: fixed tick count, no input)
      for (let t = 0; t < 90; t++) verlet.step(1 / 60, map, t - 90);
    },
    exit() { active = false; },
    /** @param {number} dt @param {number} tick @param {any} player */
    update(dt, tick, player) {
      if (!active) return;
      for (let i = 0; i < nEmit; i++) {
        const k = emit[i * 3 + 2];
        if (k === 0 && (tick + i * 3) % 5 === 0) parts.emit(T.ember, emit[i * 3], emit[i * 3 + 1], 1);
        else if (k === 1 && (tick + i * 7) % 23 === 0) parts.emit(T.mote, emit[i * 3], emit[i * 3 + 1], 1);
      }
      if (player && player.state === 'dash') { stats.dashTicks++; parts.emit(T.dash, player.x + 6, player.y + 14, 2, -player.facing); }
      parts.update(dt, map, tick);
      verlet.step(dt, map, tick);
    },
    /** Submit particles, cloth, chains and chain lamps (lights included). @param {any} r renderer */
    draw(r) {
      if (!active) return;
      const X = verlet.x, Y = verlet.y;
      for (let b = 0; b < nBanners; b++) {
        const first = banners[b * 3], cols = banners[b * 3 + 1], rows = banners[b * 3 + 2];
        for (let rr = 0; rr < rows - 1; rr++) for (let c = 0; c < cols - 1; c++) {
          const i00 = first + rr * cols + c, i10 = i00 + 1, i01 = i00 + cols, i11 = i01 + 1;
          // shade by how far the cell leans from vertical (light from above-left) + a hem stripe
          const lean = (X[i01] - X[i00]) * 0.6, tone = Math.max(0, Math.min(4, 2 + (lean < -0.6 ? 1 : lean > 0.6 ? -1 : 0) + (rr === rows - 2 ? -1 : 0) + (c === 0 || c === cols - 2 ? 0 : 0)));
          const stripe = rr === 1 || rr === rows - 3;
          const col = stripe ? lamp[2] : cloth[tone];
          for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
            const u = sx / 3, v = sy / 3;
            const x = (X[i00] * (1 - u) + X[i10] * u) * (1 - v) + (X[i01] * (1 - u) + X[i11] * u) * v;
            const y = (Y[i00] * (1 - u) + Y[i10] * u) * (1 - v) + (Y[i01] * (1 - u) + Y[i11] * u) * v;
            r.rect(Math.round(x), Math.round(y), 1, 1, LAYER.PLAY, 150, col, MAT.CLOTH, 0, 2);
          }
        }
      }
      for (let c = 0; c < nChains; c++) {
        const first = chains[c * 3], count = chains[c * 3 + 1];
        for (let i = first; i < first + count - 1; i++) {
          const dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i], n = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
          for (let s = 0; s < n; s++) r.rect(Math.round(X[i] + (dx * s) / n), Math.round(Y[i] + (dy * s) / n), 1, 1, LAYER.PLAY, 150, IRON[(i + s) & 1 ? 3 : 4], MAT.METAL, 0, 2);
        }
        if (chains[c * 3 + 2]) {
          const e = first + count - 1, lx = Math.round(X[e]), ly = Math.round(Y[e]);
          r.rect(lx - 2, ly, 5, 1, LAYER.PLAY, 151, IRON[3], MAT.METAL, 0, 3);
          r.rect(lx - 2, ly + 1, 5, 4, LAYER.PLAY, 151, lamp[3], MAT.LAMP, 230 / 255, 3);
          r.rect(lx - 1, ly + 2, 3, 2, LAYER.PLAY, 152, lamp[4], MAT.LAMP, 1, 3);
          r.rect(lx - 2, ly + 5, 5, 1, LAYER.PLAY, 151, IRON[3], MAT.METAL, 0, 3);
          r.light(lx, ly + 3, 16, 110, lamp[3], 1.1, 0.08, false);
        }
      }
      parts.draw(r);
    },
    info: () => ({ particles: parts.count, dropped: parts.dropped, verletPoints: verlet.points, banners: nBanners, chains: nChains, emitters: nEmit, digest: parts.digest(), ...stats }),
  };
  return fx;
}

/** Torch embers: rise, drift with the wind, fade through the lamp ramp. @param {number[]} ramp */
function emberDef(ramp) {
  return { life: [30, 60], speed: [12, 30], angle: -Math.PI / 2, spread: 0.7, gravity: -25, drag: 0.6, wind: 0.5, wander: 6,
    colors: [ramp[4], ramp[3], ramp[2]], emissive: [255, 60], collide: PCOL.DIE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [4, 2] };
}
