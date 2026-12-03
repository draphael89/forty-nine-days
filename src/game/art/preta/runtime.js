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
//   { kind: 'vent', x, y, w, lift }   R5: a smoke vent in the floor (x, y = its left end on the floor line): the hero
//            inside its column is lifted `lift` tiles (WORLD_BIBLE §6.1 terrain "smoke vents that lift you 6 tiles")
//   { kind: 'pool', x, y, w }         R5: a Craving mirage pool on the floor line (DESIGN_LOCK run.realm_afflictions
//            .preta_craving): from more than 64 px it shimmers like water; within 64 px it shows what it is. Half are
//            slag (8 damage per 0.5 s, through the body's own onHit), half true water (heal 5 in Stillness), by a hash
//            of the pool's position. The hero standing still (Stillness) sees which half is true water.

import { createVerlet, makeRope, makeChain, STICK } from '../../../engine/phys/verlet.js';
import { createParticles, PCOL } from '../../../engine/phys/particles.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { R } from './kit.js';
import { STAGE_BAND } from './stage.js';
import { lanternBuf, censerBuf, bigCenserBuf, LANTERN } from './pieces.js';
import { rand01 } from '../../../engine/core/rng.js';

/** DESIGN_LOCK run.realm_afflictions.preta_craving (mirrored: the browser cannot import JSON) */
export const CRAVING = Object.freeze({ mirage_flip_radius_px: 64, mirage_damage_per_half_s: 8, true_water_pct: 50, true_water_heal: 5 });
const VENT_V = 300, MAX_POOLS = 12, MAX_VENTS = 6;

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
  const TIE = STAGE_BAND.on && !!room.def?.stageBand;   // R9: strings hold their authored sag (see the string tethers below)
  const v = createVerlet({ capacity: 1400, sticks: 2800, iterations: 5, gravity: 520, damping: 0.992, seed: seed ^ 0x51ed, wind: { base: 0, gust: 26, scale: 150, speed: 0.011, response: 2.2 } });
  const parts = createParticles({ capacity: 600, seed: seed ^ 0x77a1 });
  const SMOKE = parts.define('incense', { life: [80, 150], speed: [3, 9], angle: -Math.PI / 2, spread: 0.7, gravity: -5, drag: 0.35, wind: 0.9, wander: 7,
    colors: [R.smoke[4], R.smoke[4], R.smoke[3], R.smoke[2]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [3, 1] });
  parts.windGust = 14;

  // sprites
  const regs = [], regsDark = [], half = new Int32Array(4);
  for (let i = 0; i < SIZE_IDS.length; i++) {
    const buf = lanternBuf(SIZE_IDS[i]);
    regs.push(renderer ? renderer.atlas.add(`preta.lantern|${SIZE_IDS[i]}`, buf, 'static') : { w: buf.w, h: buf.h });
    half[i] = LANTERN[SIZE_IDS[i]][0];
    if (!TIE) continue;
    const db = lanternBuf(SIZE_IDS[i], false, true);
    regsDark.push(renderer ? renderer.atlas.add(`preta.lantern|${SIZE_IDS[i]}|dark`, db, 'static') : { w: db.w, h: db.h });
  }
  const cb = censerBuf();
  const censerReg = renderer ? renderer.atlas.add('preta.censer', cb, 'static') : { w: cb.w, h: cb.h };
  const cbb = bigCenserBuf();
  const bigCenserReg = renderer ? renderer.atlas.add('preta.censer|big', cbb, 'static') : { w: cbb.w, h: cbb.h };

  // ropes: first point, point count
  const rope = new Int32Array(MAX_STRINGS * 2);
  // lanterns: point they hang from, their own point, size id
  const lan = new Int32Array(MAX_LANTERNS * 3);
  // R9: 1 = this lantern's flame is out (it hangs in the stage band or beside a moth's hover spot; see below)
  const lanDark = new Uint8Array(MAX_LANTERNS);
  // light groups: first lantern, lantern count, radius, shadow flag; intensity
  const grp = new Int32Array(MAX_GROUPS * 4), grpI = new Float32Array(MAX_GROUPS);
  // censers: first chain point, count, pivot x (px * 16), period ticks; amplitude
  const cenDark = new Uint8Array(MAX_CENSERS);   // R9: 1 = its ember light is out (baked.stageLamps)
  const cen = new Int32Array(MAX_CENSERS * 4), cenA = new Float32Array(MAX_CENSERS), cenX = new Float64Array(MAX_CENSERS), cenY = new Float64Array(MAX_CENSERS);
  let nRope = 0, nLan = 0, nGrp = 0, nCen = 0, lastLights = 0, lastRects = 0, active = true;
  // R5: vents [x, floorY, w, topY] and mirage pools [x0, x1, floorY, true?, near?, burnT, healed?]
  const vents = new Float64Array(MAX_VENTS * 4), pools = new Float64Array(MAX_POOLS * 7);
  let nVent = 0, nPool = 0, lifted = 0, burns = 0, heals = 0;
  const VSMOKE = parts.define('vent', { life: [40, 70], speed: [60, 110], angle: -Math.PI / 2, spread: 0.25, gravity: -20, drag: 0.6, wind: 0.6, wander: 4,
    colors: [R.smoke[3], R.smoke[2], R.smoke[2], R.smoke[1]], emissive: [0, 0], collide: PCOL.NONE, layer: LAYER.FRONT, mat: MAT.FX_MOTE, area: [6, 1] });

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
      // R9 (change 4, stage band): the verlet rope does not hold its authored sag. Five iterations stretch a 70-segment
      // string under its lanterns until, after about 300 ticks, the sky strings hang 80-100 px lower than authored, right
      // across the street behind the fighters (Lantern Street: lanterns at y 250-279 over a floor at 288). Tethers
      // (pull-only sticks) from both pinned ends to every rope point, as long as the authored catenary allows, keep each
      // point from falling below its authored place; the string still swings and lifts in the wind.
      if (TIE) for (let i = 1; i < segs; i++) {
        const u = i / segs, ax = x0 + (x1 - x0) * u, ay = y0 + (y1 - y0) * u + sag * 4 * u * (1 - u);
        v.addStick(rp.first, rp.first + i, Math.hypot(ax - x0, ay - y0) * 1.01, 1, STICK.PULL);
        v.addStick(rp.first + segs, rp.first + i, Math.hypot(ax - x1, ay - y1) * 1.01, 1, STICK.PULL);
      }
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
    } else if (m.kind === 'vent' && nVent < MAX_VENTS) {
      const w = m.w ?? 24; vents[nVent * 4] = m.x; vents[nVent * 4 + 1] = m.y; vents[nVent * 4 + 2] = w; vents[nVent * 4 + 3] = m.y - (m.lift ?? 6) * 16; nVent++;
    } else if (m.kind === 'pool' && nPool < MAX_POOLS) {
      const o = nPool * 7; pools[o] = m.x; pools[o + 1] = m.x + (m.w ?? 60); pools[o + 2] = m.y;
      pools[o + 3] = rand01(seed ^ 0xc4a7, Math.round(m.x), Math.round(m.y)); pools[o + 4] = 0; pools[o + 5] = 0; pools[o + 6] = 0; nPool++;   // a hash; ranked below
    } else if (m.kind === 'censer' && nCen < MAX_CENSERS) {
      const len = m.len ?? 56, links = Math.max(4, Math.round(len / 6));
      const c = makeChain(v, m.x, m.y, m.x + 0.01, m.y + len, links, { collide: false, invMass: 0.6 });
      cen[nCen * 4] = c.first; cen[nCen * 4 + 1] = c.count; cen[nCen * 4 + 3] = Math.round(2 * Math.PI * Math.sqrt(len / v.gravity) * 60);
      cenA[nCen] = m.amp ?? 1.6; cenX[nCen] = m.x; cenY[nCen] = m.y; cen[nCen * 4 + 2] = m.big ? 1 : 0; nCen++;
    }
  }
  // the Craving: EXACTLY true_water_pct of the room's pools are true water, the ones whose position hash ranks lowest (an independent
  // 50% roll could make every pool slag)
  if (nPool) {
    const order = Array.from({ length: nPool }, (_, k) => k).sort((a, b) => pools[a * 7 + 3] - pools[b * 7 + 3] || a - b);
    const nTrue = Math.round(nPool * CRAVING.true_water_pct / 100);
    order.forEach((k, r) => { pools[k * 7 + 3] = r < nTrue ? 1 : 0; });
  }
  // settle before the first frame (fixed tick count, no input: deterministic)
  for (let t = -150; t < 0; t++) stepSim(1 / 60, t);
  // R9 (change 4, stage band): which lanterns and censer embers are out is decided ONCE at bake time (stage.js
  // stageLamps, called by dress.js, from the authored positions the string tethers hold), so a floor pool fed only by
  // lanterns that went out can leave with them. Lanterns and censers are listed in the order this loop meets them.
  if (TIE) {
    const out = ctx.baked?.stageLamps;
    if (out) { for (let l = 0; l < nLan; l++) lanDark[l] = out.lanterns[l] ? 1 : 0; for (let c = 0; c < nCen; c++) cenDark[c] = out.censers[c] ? 1 : 0; }
  }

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
      // R5 vents: smoke always; the hero inside a vent's column is carried up to its top
      for (let k = 0; k < nVent; k++) {
        const vx = vents[k * 4], vy = vents[k * 4 + 1], vw = vents[k * 4 + 2], top = vents[k * 4 + 3];
        if ((tick + k * 3) % 4 === 0) parts.emit(VSMOKE, vx + vw / 2, vy - 2, 1);
        if (player && !player.dead && player.x + player.w > vx + 2 && player.x < vx + vw - 2 && player.y + player.h <= vy + 1 && player.y + player.h > top) {
          if (player.vy > -VENT_V) { player.vy = -VENT_V; if (player.grounded !== undefined) player.grounded = false; lifted++; }
        }
      }
      // R5 mirage pools: what they are shows within the flip radius; slag burns, true water heals in Stillness
      for (let k = 0; k < nPool; k++) {
        const o = k * 7, x0 = pools[o], x1 = pools[o + 1], fy = pools[o + 2];
        if (!player || player.dead) { pools[o + 4] = 0; continue; }
        const cx = player.x + player.w / 2, feet = player.y + player.h;
        const dx = cx < x0 ? x0 - cx : cx > x1 ? cx - x1 : 0, near = dx <= CRAVING.mirage_flip_radius_px && Math.abs(feet - fy) < 40;
        if (near && !pools[o + 4] && events) events.emit('sfx', pools[o + 3] ? 'true_water' : 'mirage', Math.round((x0 + x1) / 2), Math.round(fy));
        pools[o + 4] = near ? 1 : 0;
        const on = cx > x0 + 2 && cx < x1 - 2 && Math.abs(feet - fy) <= 1;
        if (!on) { pools[o + 5] = 0; continue; }
        if (!pools[o + 3]) {
          if (pools[o + 5] <= 0 && typeof player.onHit === 'function') {
            player.onHit({ attackId: 0, attackerId: 0, targetId: player.id ?? 1, target: player, damage: CRAVING.mirage_damage_per_half_s, flags: 0, knockX: 0, knockY: 0, hitstop: 0, x: cx, y: fy - 4, blocked: false });
            burns++; pools[o + 5] = 30;
          }
          pools[o + 5]--;
        } else if (!pools[o + 6] && (player.state === 'stillness' || player.stillness > 0) && player.hp < player.maxHp) {
          player.hp = Math.min(player.maxHp, player.hp + CRAVING.true_water_heal); pools[o + 6] = 1; heals++;
          if (events) events.emit('player:heal', CRAVING.true_water_heal);
        }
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
        r.sprite(lanDark[l] ? regsDark[sz] : regs[sz], Math.round(X[p]) - half[sz], Math.round(Y[p]), LAYER.PLAY, 150);
      }
      for (let g = 0; g < nGrp; g++) {
        const a = grp[g * 4], n = grp[g * 4 + 1];
        let sx = 0, sy = 0, lit = 0;
        for (let k = a; k < a + n; k++) { if (lanDark[k]) continue; const p = lan[k * 3 + 1]; sx += X[p]; sy += Y[p] + 2 + LANTERN[SIZE_IDS[lan[k * 3 + 2]]][1]; lit++; }
        if (!lit) continue;                     // R9: every lantern of this group is out
        sx /= lit; sy /= lit;
        const rad = grp[g * 4 + 2];
        if (sx + rad < cx0 || sx - rad > cx1) continue;
        r.light(Math.round(sx), Math.round(sy), LIGHT_Z, rad, LANTERN_LIGHT, grpI[g] * (lit / n), 0.07, grp[g * 4 + 3] === 1);
        lastLights++;
      }
      for (let c = 0; c < nCen; c++) {
        const first = cen[c * 4], n = cen[c * 4 + 1], e = first + n - 1;
        if (X[e] < cx0 || X[e] > cx1) continue;
        for (let i = first; i < e; i++) seg(r, X[i], Y[i], X[i + 1], Y[i + 1], (i & 1) ? CHAIN_A : CHAIN_B, MAT.FIXTURE, 142);
        const big = cen[c * 4 + 2] === 1;
        if (big) r.sprite(bigCenserReg, Math.round(X[e]) - 10, Math.round(Y[e]) - 1, LAYER.PLAY, 151);
        else r.sprite(censerReg, Math.round(X[e]) - 6, Math.round(Y[e]) - 1, LAYER.PLAY, 151);
        if (cenDark[c]) continue;
        r.light(Math.round(X[e]), Math.round(Y[e]) + (big ? 9 : 5), 12, big ? 64 : 34, 0xf2662b, big ? 0.8 : 0.55, 0.2, false);
        lastLights++;
      }
      // R5 mirage pools: far away a cool shimmer of water; near, slag (dark crust, ember seams) or clear true water.
      // The hero in Stillness sees the true half as pearl-glinting water from any distance.
      for (let k = 0; k < nPool; k++) {
        const o = k * 7, x0 = pools[o], x1 = pools[o + 1], fy = pools[o + 2], tw = pools[o + 3] === 1;
        if (x1 < cx0 || x0 > cx1) continue;
        const still = !!player && (player.state === 'stillness' || player.stillness > 0);
        const show = pools[o + 4] === 1 || (still && tw);
        for (let x = Math.round(x0) + 2; x < x1 - 2; x += 3) {
          const ph = (x * 7 + (tick >> 3)) & 7;
          if (!show) { if (ph < 4) { r.rect(x, fy - 1, 2, 1, LAYER.FRONT, 60, ph < 2 ? R.silver[4] : R.smoke[3], MAT.FX_MOTE, 0, 1); lastRects++; } }
          else if (tw) { if (ph < 5) { r.rect(x, fy - 1, 2, 1, LAYER.FRONT, 60, ph === 0 && still ? 0xfff6e0 : R.smoke[ph < 2 ? 4 : 3], MAT.FX_MOTE, 0, 1); lastRects++; } }
          else { r.rect(x, fy - 2, 3, 2, LAYER.FRONT, 60, R.soot[1], MAT.STONE, 0, 2); if (ph < 2) r.rect(x + 1, fy - 1, 1, 1, LAYER.FRONT, 61, R.verm[ph === 0 ? 3 : 2], MAT.FX_MOTE, 0.6, 1); lastRects += 2; }
        }
        if (!show && r.shimmer) r.shimmer(Math.round(x0), Math.round(fy) - 10, Math.round(x1 - x0), 10, 0.6);
      }
      parts.draw(r);
      void tick; void player;
    },
    exit() { active = false; if (typeof off === 'function') off(); },
    /** R9 debug (checks and the stage-band audit, never per tick): every lantern's body box now [x, y, w, h], world px */
    lanterns: () => Array.from({ length: nLan }, (_, l) => { const p = lan[l * 3 + 1], sz = SIZE_IDS[lan[l * 3 + 2]]; return [Math.round(v.x[p]) - half[lan[l * 3 + 2]], Math.round(v.y[p]), LANTERN[sz][0] * 2 + 1, LANTERN[sz][1] * 2 + 4, lanDark[l]]; }),
    info: () => ({ vents: nVent, pools: nPool, lifted, burns, heals, strings: nRope, lanterns: nLan, lightGroups: nGrp, censers: nCen, verletPoints: v.points, particles: parts.count, lights: lastLights, rects: lastRects }),
  };
  return rt;
}
