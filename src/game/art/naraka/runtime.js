// The Burning and the Freezing runtime hook: everything in a naraka room that moves or breathes.
//   rt = def.hooks.runtime({ renderer, events, room, baked, seed })
//   rt.update(dt, tick, player) once per sim tick · rt.draw(renderer, tick, cam, player) once per frame · rt.exit() · rt.info()
// It reads what the bake handed over in baked.naraka (dress.js). update() and draw() allocate nothing.
// DOM-free and deterministic: particles and verlet come from the room seed; pulses are functions of the tick.
// Owner: NARAKA environment (R5).
//
// Hot half
//   furnaces  the foundry mouths: a strong orange point that pulses on a 2 s sine and casts hard shadows (DESIGN_LOCK
//             naraka.lights foundry_mouth: radius 128, pulse_s 2)
//   pours     a molten stream from each tipped crucible's lip to the floor: 3 px of scrolling molten, a splash of
//             sparks where it lands, its own light half way down
//   sparks    embers rising off slag (FX_SPARK: emissive, cooling through the molten ramp)
//   steam     from vents (MOTE: takes the colour of every light it crosses)
//   swings    small crucibles on chains, driven at the pivot (verlet), each with a glow: the room's moving light
//   shimmer   the signature: heat shimmer over every slag and fire region in view, at most 8 per frame (renderer cap)
// Cold half
//   braziers  four-frame flames + a flickering warm light that casts shadows: the only warm light, the Frost refuge
//             (DESIGN_LOCK naraka.lights brazier: radius 96, casts shadows)
//   caustics  the signature: the coral cracks of the sinners frozen in the ice brighten as a slow caustic band sweeps
//             across the ice (the renderer has no caustic cookie; docs/contract-requests.md)
//   frost     motes drifting down through the cold key's shafts

import { createVerlet, makeChain } from '../../../engine/phys/verlet.js';
import { createParticles, PCOL } from '../../../engine/phys/particles.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { R } from './kit.js';
import { swingCrucibleBuf, flameBuf, FLAME_FRAMES } from './pieces.js';

const TAU = 6.283185307179586;
const MAX_SWING = 6;
/** DESIGN_LOCK naraka.lights foundry_mouth pulse_s 2 -> 120 ticks */
export const PULSE_TICKS = 120;

/**
 * @param {{ renderer?: any, events?: any, room: any, baked?: any, seed: number }} ctx
 */
export function createNarakaRuntime(ctx) {
  const { renderer, room } = ctx, seed = ctx.seed >>> 0;
  const nk = ctx.baked?.naraka ?? { furnaces: [], pours: [], vents: [], sparks: [], shimmer: [], braziers: [], figures: [], caustics: [], swings: [], drips: [] };
  const reg = (key, buf) => (renderer ? renderer.atlas.add(key, buf, 'static') : { w: buf.w, h: buf.h, buf });
  const parts = createParticles({ capacity: 700, seed: seed ^ 0x2b1d });
  const EMBER = parts.define('ember', { life: [40, 90], speed: [8, 26], angle: -Math.PI / 2, spread: 0.9, gravity: -18, drag: 0.4, wind: 0.6, wander: 6,
    colors: [R.molten[4], R.molten[3], R.molten[3], R.molten[2], R.molten[1]], emissive: [230, 40], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [8, 2] });
  const SPLASH = parts.define('splash', { life: [10, 24], speed: [30, 80], angle: -Math.PI / 2, spread: 2.2, gravity: 340, drag: 0.4,
    colors: [R.molten[4], R.molten[3], R.molten[2]], emissive: [240, 80], collide: PCOL.DIE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [4, 1] });
  const STEAM = parts.define('steam', { life: [50, 100], speed: [16, 34], angle: -Math.PI / 2, spread: 0.35, gravity: -10, drag: 0.5, wind: 1, wander: 6,
    colors: [R.ash[4], R.ash[3], R.ash[3], R.ash[2]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [5, 1] });
  const BRAZE = parts.define('brazier_ember', { life: [30, 70], speed: [10, 30], angle: -Math.PI / 2, spread: 0.7, gravity: -24, drag: 0.4, wind: 0.8, wander: 5,
    colors: [R.molten[4], R.molten[3], R.molten[2]], emissive: [220, 40], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [8, 2] });
  const FROST = parts.define('frost', { life: [120, 220], speed: [4, 10], angle: Math.PI / 2 + 0.25, spread: 0.6, gravity: 4, drag: 0.2, wind: 1, wander: 9,
    colors: [R.frost[3], R.frost[2], R.frost[2]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [40, 8] });
  const FSTEAM = parts.define('cold_steam', { life: [60, 120], speed: [8, 18], angle: -Math.PI / 2, spread: 0.5, gravity: -6, drag: 0.5, wind: 1, wander: 7,
    colors: [R.frost[3], R.frost[2], R.frost[2], R.frost[1]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [6, 1] });
  const DRIP = parts.define('slag_drip', { life: [60, 140], speed: [0, 6], angle: Math.PI / 2, spread: 0.2, gravity: 420, drag: 0.02,
    colors: [R.molten[4], R.molten[3], R.molten[3], R.molten[2]], emissive: [240, 120], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_SPARK, area: [1, 1] });
  parts.windGust = 12;

  // swinging crucibles (verlet chains driven at the pivot, like the preta censer)
  const v = createVerlet({ capacity: 160, sticks: 200, iterations: 5, gravity: 520, damping: 0.993, seed: seed ^ 0x51ed, wind: { base: 0, gust: 10, scale: 160, speed: 0.01, response: 1.2 } });
  const sw = new Int32Array(MAX_SWING * 3), swA = new Float64Array(MAX_SWING), swX = new Float64Array(MAX_SWING), swY = new Float64Array(MAX_SWING);
  let nSw = 0;
  for (const s of nk.swings) {
    if (nSw >= MAX_SWING) break;
    const links = Math.max(4, Math.round(s.len / 6)), c = makeChain(v, s.x, s.y, s.x + 0.01, s.y + s.len, links, { collide: false, invMass: 0.6 });
    sw[nSw * 3] = c.first; sw[nSw * 3 + 1] = c.count; sw[nSw * 3 + 2] = Math.round(TAU * Math.sqrt(s.len / v.gravity) * 60);
    swA[nSw] = s.amp; swX[nSw] = s.x; swY[nSw] = s.y; nSw++;
  }
  const crucReg = reg('naraka.swing_crucible', swingCrucibleBuf());
  const flameRegs = [];
  for (let f = 0; f < FLAME_FRAMES; f++) flameRegs.push(reg(`naraka.flame|${f}`, flameBuf(f)));

  function stepSim(dt, tick) {
    for (let c = 0; c < nSw; c++) v.setPin(sw[c * 3], swX[c] + swA[c] * Math.sin((tick / sw[c * 3 + 2]) * TAU + c * 1.7), swY[c]);
    if (nSw) v.step(dt, null, tick);
  }
  for (let t = -150; t < 0; t++) stepSim(1 / 60, t);

  let active = true, lastLights = 0, lastShimmer = 0, lastRects = 0;
  const inView = (x0, x1, cam) => !cam || (x1 > cam.x - 32 && x0 < cam.x + 672);

  const rt = {
    parts, verlet: v,
    /** @param {number} dt @param {number} tick @param {any} [player] */
    update(dt, tick, player) {
      if (!active) return;
      stepSim(dt, tick);
      // embers off the slag: one emit every few ticks per region, position walks along it (deterministic)
      for (let i = 0; i < nk.sparks.length; i++) {
        const s = nk.sparks[i], span = s.x1 - s.x0, every = s.rate ?? Math.max(2, Math.round(900 / Math.max(40, span)));
        if ((tick + i * 3) % every !== 0) continue;
        const k = ((tick * 37 + i * 101) % 997) / 997;
        parts.emit(EMBER, s.x0 + k * span, s.y - 2, 1);
      }
      for (let i = 0; i < nk.pours.length; i++) { const p = nk.pours[i]; if ((tick + i) % 3 === 0) parts.emit(SPLASH, p.x, p.yEnd - 2, 2); }
      for (let i = 0; i < nk.vents.length; i++) { const p = nk.vents[i]; const burst = !p.soft && ((tick + i * 53) % 240) < 70; if (burst ? tick % 2 === 0 : (tick + i * 5) % (p.soft ? 7 : 9) === 0) parts.emit(p.cold ? FSTEAM : STEAM, p.x, p.y, 1); }
      for (let i = 0; i < nk.braziers.length; i++) { const p = nk.braziers[i]; if (p.lit !== false && (tick + i * 7) % 6 === 0) parts.emit(BRAZE, p.x, p.y - 14, 1); }
      for (let i = 0; i < nk.drips.length; i++) { const p = nk.drips[i]; if ((tick + i * 37) % (p.every ?? 50) === 0) parts.emit(DRIP, p.x, p.y, 1); }
      for (let i = 0; i < nk.caustics.length; i++) {
        const c = nk.caustics[i];
        if (!c.frost || (tick + i * 11) % 7 !== 0) continue;
        const k = ((tick * 53 + i * 211) % 1009) / 1009;
        parts.emit(FROST, c.x + (k - 0.5) * c.w, c.y, 1);
      }
      parts.update(dt, null, tick);
      void player;
    },
    /** @param {any} r renderer @param {number} tick @param {{ x: number, y: number }} [cam] @param {any} [player] */
    draw(r, tick, cam, player) {
      if (!active) return;
      lastLights = 0; lastShimmer = 0; lastRects = 0;
      // furnace mouths: the 2 s pulse
      for (const f of nk.furnaces) {
        if (!inView(f.x - f.radius, f.x + f.radius, cam)) continue;
        const k = 0.86 + 0.14 * Math.sin(((tick + f.phase) / PULSE_TICKS) * TAU);
        r.light(f.x, f.y, 30, f.radius, 0xff9a2a, f.intensity * k, 0.04, true);
        lastLights++;
      }
      // pours: a scrolling molten column, a light half way down
      for (const p of nk.pours) {
        if (!inView(p.x - 40, p.x + 40, cam)) continue;
        const len = p.yEnd - p.y;
        for (let y = 0; y < len; y++) {
          const band = ((y - tick * 2) % 9 + 9) % 9, wob = ((y + (tick >> 2)) % 23) < 2 ? 1 : 0;
          const c = band < 2 ? R.molten[5] : band < 6 ? R.molten[4] : R.molten[3];
          r.rect(p.x - 1 + wob, p.y + y, p.w - (y > len - 6 ? 0 : 0), 1, LAYER.PLAY, 160, c, MAT.FX, band < 2 ? 0.95 : 0.8, 2);
          r.rect(p.x - 2 + wob, p.y + y, 1, 1, LAYER.PLAY, 160, R.molten[2], MAT.FX, 0.6, 2);
          lastRects += 2;
        }
        r.light(p.x, p.y + (len >> 1), 20, 90, 0xff9a2a, 0.75, 0.08, false); lastLights++;
      }
      // swinging crucibles
      const X = v.x, Y = v.y;
      for (let c = 0; c < nSw; c++) {
        const first = sw[c * 3], n = sw[c * 3 + 1], e = first + n - 1;
        if (!inView(X[e] - 30, X[e] + 30, cam)) continue;
        for (let i = first; i < e; i++) { r.rect(Math.round(X[i]), Math.round(Y[i]), 1, Math.max(1, Math.round(Y[i + 1] - Y[i])), LAYER.PLAY, 142, (i & 1) ? R.iron[1] : R.iron[2], MAT.FIXTURE, 0, 3); lastRects++; }
        r.sprite(crucReg, Math.round(X[e]) - 13, Math.round(Y[e]) - 1, LAYER.PLAY, 151);
        r.light(Math.round(X[e]), Math.round(Y[e]) + 12, 18, 70, 0xff9a2a, 0.7, 0.1, false); lastLights++;
      }
      // braziers: flame frames and the warm refuge light
      for (let i = 0; i < nk.braziers.length; i++) {
        const b = nk.braziers[i];
        if (!inView(b.x - b.radius, b.x + b.radius, cam)) continue;
        const f = ((tick >> 3) + i) % FLAME_FRAMES;
        if (b.lit !== false) {
          r.sprite(flameRegs[f], b.x - 9, b.y - 22, LAYER.PLAY, 152);
          const k = 0.92 + 0.08 * Math.sin(tick * 0.31 + i * 2.1) * Math.sin(tick * 0.17 + i);
          r.light(b.x, b.y - 10, 26, b.radius, 0xff9a2a, b.intensity * k, 0.06, b.shadow !== false); lastLights++;
        }
      }
      // caustics: the coral cracks of the frozen sinners brighten under a slow sweeping band
      for (const fig of nk.figures) {
        if (!inView(fig.x - 40, fig.x + 40, cam)) continue;
        const band = 0.5 + 0.5 * Math.sin((fig.x * 0.021 + fig.y * 0.013) - tick * 0.025);
        if (band < 0.55) continue;
        const s = band > 0.85 ? 4 : 3, e = band > 0.85 ? 0.5 : 0.3;
        const runs = fig.runs;
        for (let k = 0; k < runs.length; k += 3) { r.rect(runs[k], runs[k + 1], runs[k + 2], 1, fig.layer, 100, R.coral[s], MAT.GLYPH, e, 3); lastRects++; }
      }
      // shimmer: the regions in view, nearest the view centre first is not needed (at most 8 are kept by the renderer)
      if (r.shimmer) for (const s of nk.shimmer) {
        if (lastShimmer >= 8) break;
        if (!inView(s.x, s.x + s.w, cam) || (cam && (s.y + s.h < cam.y || s.y > cam.y + 360))) continue;
        r.shimmer(s.x, s.y, s.w, s.h, s.k ?? 1); lastShimmer++;
      }
      parts.draw(r);
      void player;
    },
    exit() { active = false; },
    info: () => ({ furnaces: nk.furnaces.length, pours: nk.pours.length, swings: nSw, braziers: nk.braziers.length, figures: nk.figures.length, particles: parts.count, lights: lastLights, shimmer: lastShimmer, rects: lastRects }),
  };
  void room;
  return rt;
}
