// Hungry Lanterns runtime hook: everything in a preta room that moves.
//   rt = def.hooks.runtime({ renderer, events, room, baked, seed })
//   rt.update(dt, tick, player) once per tick · rt.draw(renderer, tick, cam, player) once per frame · rt.exit()
// (the R4 room-hooks contract, docs/contract-requests.md). update() and draw() allocate nothing.
// DOM-free and deterministic: wind is seeded value noise of position and tick (phys/verlet.js).
// Owner: PRETA environment (R4).
//
//   string   red paper lanterns on a sagging catenary: a verlet rope pinned at both ends, each lantern
//            a short pendulum on it. Lanterns are emitter sprites; their light is AGGREGATED into a few
//            point lights per string that ride the lanterns' mean position (renderer limit: 32 lights).
//   lantern  one big lantern on a short cord (stall lanterns). One of them per screen may cast shadows:
//            the posts' shadows then swing with it (LOCK 4.2 "one moving light", 4.4 "one readable shadow").
//   censer   a copper censer on a chain, driven at its pivot so it keeps swinging; incense rises from it
//            as MOTE particles, which take the colour of every light they cross (the realm's signature).
//
// Decor markers (type 'decor', x / y in tiles, other numbers px):
//   { kind: 'string', x, y, to: [x1, y1], sag, n, size, lights, sizes?, radius?, intensity? }
//   { kind: 'lantern', x, y, len, size, radius?, intensity?, shadow? }
//   { kind: 'censer', x, y, len, amp?, big? }

import { createVerlet, makeRope, makeChain, STICK } from '../../../engine/phys/verlet.js';
import { createParticles, PCOL } from '../../../engine/phys/particles.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { R } from './kit.js';
import { lanternBuf, censerBuf, bigCenserBuf, LANTERN } from './pieces.js';

/** Lantern-light colour: between the vermilion paper and its butter core, so lit wood reads orange, not blood red. */
export const LANTERN_LIGHT = 0xffac68;
/** Light height toward the camera: high enough that camera-facing boards and walls catch it (N.L = z / dist). */
const LIGHT_Z = 34;
const SIZE_IDS = ['big', 'med', 'small', 'tiny'];
const MAX_STRINGS = 16, MAX_LANTERNS = 160, MAX_GROUPS = 48, MAX_CENSERS = 6;
const ROPE_COL = R.soot[2], CHAIN_A = R.iron[1], CHAIN_B = R.iron[2];

/**
 * @param {{ renderer?: any, events?: any, room: import('../../../engine/world/room.js').ParsedRoom, baked?: any, seed: number }} ctx
 */
export function createPretaRuntime(ctx) {
  const { renderer, events, room } = ctx, seed = ctx.seed >>> 0;
  const v = createVerlet({ capacity: 1400, sticks: 2800, iterations: 5, gravity: 520, damping: 0.992, seed: seed ^ 0x51ed, wind: { base: 0, gust: 26, scale: 150, speed: 0.011, response: 2.2 } });
  const parts = createParticles({ capacity: 600, seed: seed ^ 0x77a1 });
  const SMOKE = parts.define('incense', { life: [80, 150], speed: [3, 9], angle: -Math.PI / 2, spread: 0.7, gravity: -5, drag: 0.35, wind: 0.9, wander: 7,
    colors: [R.smoke[4], R.smoke[4], R.smoke[3], R.smoke[2]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [3, 1] });
  parts.windGust = 14;

  // sprites
  const regs = [], half = new Int32Array(4);
  for (let i = 0; i < SIZE_IDS.length; i++) {
    const buf = lanternBuf(SIZE_IDS[i]);
    regs.push(renderer ? renderer.atlas.add(`preta.lantern|${SIZE_IDS[i]}`, buf, 'static') : { w: buf.w, h: buf.h });
    half[i] = LANTERN[SIZE_IDS[i]][0];
  }
  const cb = censerBuf();
  const censerReg = renderer ? renderer.atlas.add('preta.censer', cb, 'static') : { w: cb.w, h: cb.h };
  const cbb = bigCenserBuf();
  const bigCenserReg = renderer ? renderer.atlas.add('preta.censer|big', cbb, 'static') : { w: cbb.w, h: cbb.h };

  // ropes: first point, point count
  const rope = new Int32Array(MAX_STRINGS * 2);
  // lanterns: point they hang from, their own point, size id
  const lan = new Int32Array(MAX_LANTERNS * 3);
  // light groups: first lantern, lantern count, radius, shadow flag; intensity
  const grp = new Int32Array(MAX_GROUPS * 4), grpI = new Float32Array(MAX_GROUPS);
  // censers: first chain point, count, pivot x (px * 16), period ticks; amplitude
  const cen = new Int32Array(MAX_CENSERS * 4), cenA = new Float32Array(MAX_CENSERS), cenX = new Float64Array(MAX_CENSERS), cenY = new Float64Array(MAX_CENSERS);
  let nRope = 0, nLan = 0, nGrp = 0, nCen = 0, lastLights = 0, lastRects = 0, active = true;

  const addLantern = (from, x, y, stem, size) => {
    const p = v.addPoint(x, y + stem, 0.3, 0);
    v.addStick(from, p, stem, 1, STICK.BOTH);
    lan[nLan * 3] = from; lan[nLan * 3 + 1] = p; lan[nLan * 3 + 2] = Math.max(0, SIZE_IDS.indexOf(size));
    return nLan++;
  };

  for (const m of room.decor) {
    if (m.kind === 'string' && nRope < MAX_STRINGS) {
      const x0 = m.x, y0 = m.y, x1 = m.to[0], y1 = m.to[1], span = Math.hypot(x1 - x0, y1 - y0), sag = m.sag ?? span * 0.12;
      const segs = Math.max(4, Math.round(span / 9)), slack = 1 + (8 / 3) * (sag / span) ** 2;
      const rp = makeRope(v, x0, y0, x1, y1, segs, slack, { pinEnd: true, collide: false });
      rope[nRope * 2] = rp.first; rope[nRope * 2 + 1] = rp.count; nRope++;
      const n = m.n ?? 5, first = nLan, sizes = m.sizes ?? null;
      for (let k = 0; k < n && nLan < MAX_LANTERNS; k++) {
        const at = Math.max(1, Math.min(segs - 1, Math.round(((k + 0.5) / n) * segs)));
        const size = sizes ? sizes[k % sizes.length] : (m.size ?? 'med');
        addLantern(rp.first + at, x0 + (x1 - x0) * (at / segs), y0 + (y1 - y0) * (at / segs), size === 'big' ? 5 : 3, size);
      }
      const g = Math.max(1, Math.min(m.lights ?? Math.ceil(n / 3), n)), per = (nLan - first) / g;
      for (let k = 0; k < g && nGrp < MAX_GROUPS; k++) {
        const a = first + Math.round(k * per), b = first + Math.round((k + 1) * per);
        grp[nGrp * 4] = a; grp[nGrp * 4 + 1] = Math.max(1, b - a); grp[nGrp * 4 + 2] = m.radius ?? 124; grp[nGrp * 4 + 3] = 0;
        grpI[nGrp] = (m.intensity ?? 1.0) * Math.min(1.5, 0.7 + 0.15 * (b - a)); nGrp++;
      }
    } else if (m.kind === 'lantern' && nLan < MAX_LANTERNS && nGrp < MAX_GROUPS) {
      const pin = v.addPoint(m.x, m.y, 0, 0); v.pin(pin);
      const i = addLantern(pin, m.x, m.y, m.len ?? 8, m.size ?? 'big');
      grp[nGrp * 4] = i; grp[nGrp * 4 + 1] = 1; grp[nGrp * 4 + 2] = m.radius ?? 120; grp[nGrp * 4 + 3] = m.shadow ? 1 : 0;
      grpI[nGrp] = m.intensity ?? 1.2; nGrp++;
    } else if (m.kind === 'censer' && nCen < MAX_CENSERS) {
      const len = m.len ?? 56, links = Math.max(4, Math.round(len / 6));
      const c = makeChain(v, m.x, m.y, m.x + 0.01, m.y + len, links, { collide: false, invMass: 0.6 });
      cen[nCen * 4] = c.first; cen[nCen * 4 + 1] = c.count; cen[nCen * 4 + 3] = Math.round(2 * Math.PI * Math.sqrt(len / v.gravity) * 60);
      cenA[nCen] = m.amp ?? 1.6; cenX[nCen] = m.x; cenY[nCen] = m.y; cen[nCen * 4 + 2] = m.big ? 1 : 0; nCen++;
    }
  }
  // settle before the first frame (fixed tick count, no input: deterministic)
  for (let t = -150; t < 0; t++) stepSim(1 / 60, t);

  const off = events && events.on ? events.on('player:dash', (x, y) => { if (active) v.puff(x + 6, y + 14, 72, 1100, 26); }) : null;

  function stepSim(dt, tick) {
    for (let c = 0; c < nCen; c++) v.setPin(cen[c * 4], cenX[c] + cenA[c] * Math.sin((tick / cen[c * 4 + 3]) * 6.2831853), cenY[c]);
    v.step(dt, null, tick);
  }

  /** 1 px line as runs of solid rects (a sagging rope is mostly horizontal: few instances). */
  function seg(r, x0, y0, x1, y1, col, mat, z) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = x1 - x0, dy = y1 - y0, adx = dx < 0 ? -dx : dx, ady = dy < 0 ? -dy : dy;
    if (adx >= ady) {
      if (adx === 0) { r.rect(x0, y0, 1, 1, LAYER.PLAY, z, col, mat, 0, 2); lastRects++; return; }
      const sx = dx < 0 ? -1 : 1;
      let runX = x0, runY = y0, len = 1;
      for (let i = 1; i <= adx; i++) {
        const x = x0 + sx * i, y = y0 + Math.round((dy * i) / adx);
        if (y === runY) { len++; continue; }
        r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, LAYER.PLAY, z, col, mat, 0, 2); lastRects++;
        runX = x; runY = y; len = 1;
      }
      r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, LAYER.PLAY, z, col, mat, 0, 2); lastRects++;
    } else {
      const sy = dy < 0 ? -1 : 1;
      let runX = x0, runY = y0, len = 1;
      for (let i = 1; i <= ady; i++) {
        const y = y0 + sy * i, x = x0 + Math.round((dx * i) / ady);
        if (x === runX) { len++; continue; }
        r.rect(runX, sy > 0 ? runY : runY - len + 1, 1, len, LAYER.PLAY, z, col, mat, 0, 2); lastRects++;
        runX = x; runY = y; len = 1;
      }
      r.rect(runX, sy > 0 ? runY : runY - len + 1, 1, len, LAYER.PLAY, z, col, mat, 0, 2); lastRects++;
    }
  }

  const rt = {
    verlet: v, parts,
    /** @param {number} dt @param {number} tick @param {any} [player] */
    update(dt, tick, player) {
      if (!active) return;
      stepSim(dt, tick);
      for (let c = 0; c < nCen; c++) {
        if ((tick + c * 5) % (cen[c * 4 + 2] === 1 ? 3 : 5) !== 0) continue;
        const e = cen[c * 4] + cen[c * 4 + 1] - 1;
        parts.emit(SMOKE, v.x[e], v.y[e] + 4, 1);
      }
      parts.update(dt, null, tick);
      void player;
    },
    /** @param {any} r renderer @param {number} tick @param {{ x: number, y: number }} [cam] @param {any} [player] */
    draw(r, tick, cam, player) {
      if (!active) return;
      const X = v.x, Y = v.y, cx0 = cam ? cam.x - 24 : -1e9, cx1 = cam ? cam.x + 664 : 1e9;
      lastLights = 0; lastRects = 0;
      for (let s = 0; s < nRope; s++) {
        const first = rope[s * 2], n = rope[s * 2 + 1];
        for (let i = first; i < first + n - 1; i++) {
          if ((X[i] < cx0 && X[i + 1] < cx0) || (X[i] > cx1 && X[i + 1] > cx1)) continue;
          seg(r, X[i], Y[i], X[i + 1], Y[i + 1], ROPE_COL, MAT.ROPE, 140);
        }
      }
      for (let l = 0; l < nLan; l++) {
        const a = lan[l * 3], p = lan[l * 3 + 1], sz = lan[l * 3 + 2];
        if (X[p] < cx0 || X[p] > cx1) continue;
        seg(r, X[a], Y[a], X[p], Y[p], ROPE_COL, MAT.ROPE, 141);
        r.sprite(regs[sz], Math.round(X[p]) - half[sz], Math.round(Y[p]), LAYER.PLAY, 150);
      }
      for (let g = 0; g < nGrp; g++) {
        const a = grp[g * 4], n = grp[g * 4 + 1];
        let sx = 0, sy = 0;
        for (let k = a; k < a + n; k++) { const p = lan[k * 3 + 1]; sx += X[p]; sy += Y[p] + 2 + LANTERN[SIZE_IDS[lan[k * 3 + 2]]][1]; }
        sx /= n; sy /= n;
        const rad = grp[g * 4 + 2];
        if (sx + rad < cx0 || sx - rad > cx1) continue;
        r.light(Math.round(sx), Math.round(sy), LIGHT_Z, rad, LANTERN_LIGHT, grpI[g], 0.07, grp[g * 4 + 3] === 1);
        lastLights++;
      }
      for (let c = 0; c < nCen; c++) {
        const first = cen[c * 4], n = cen[c * 4 + 1], e = first + n - 1;
        if (X[e] < cx0 || X[e] > cx1) continue;
        for (let i = first; i < e; i++) seg(r, X[i], Y[i], X[i + 1], Y[i + 1], (i & 1) ? CHAIN_A : CHAIN_B, MAT.FIXTURE, 142);
        const big = cen[c * 4 + 2] === 1;
        if (big) r.sprite(bigCenserReg, Math.round(X[e]) - 10, Math.round(Y[e]) - 1, LAYER.PLAY, 151);
        else r.sprite(censerReg, Math.round(X[e]) - 6, Math.round(Y[e]) - 1, LAYER.PLAY, 151);
        r.light(Math.round(X[e]), Math.round(Y[e]) + (big ? 9 : 5), 12, big ? 64 : 34, 0xf2662b, big ? 0.8 : 0.55, 0.2, false);
        lastLights++;
      }
      parts.draw(r);
      void tick; void player;
    },
    exit() { active = false; if (typeof off === 'function') off(); },
    info: () => ({ strings: nRope, lanterns: nLan, lightGroups: nGrp, censers: nCen, verletPoints: v.points, particles: parts.count, lights: lastLights, rects: lastRects }),
  };
  return rt;
}
