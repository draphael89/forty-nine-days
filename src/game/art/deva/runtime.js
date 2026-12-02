// Gilded Wilt runtime hook: everything in a deva room that moves, and the realm's hazards.
//   rt = def.hooks.runtime({ renderer, events, room, baked, seed })
//   rt.update(dt, tick, player) once per tick · rt.draw(renderer, tick, cam, player) once per frame · rt.exit() · rt.info()
// update() and draw() allocate nothing. DOM-free and deterministic: petals, pollen and gold leaf are
// STATELESS functions of (seed, index, tick) and garlands are verlet (seeded wind), so a replay is exact.
// Owner: DEVA environment (R5).
//
//   petals     the signature: three planes of falling petals that BROWN as they fall (rose -> lilac -> umber),
//              far (FAR2, 1 px), near (FRONT, 2 px, lit motes) and a few big dark ones on FG. Petals that
//              cross a sky pool's surface start a ripple there (renderer.ripple, on the sim tick).
//   rgarland   wilting garlands on a sagging verlet rope, flower clusters swinging on it; one may carry a gilt
//              lamp: the room's MOVING light (WORLD_BIBLE §10 rule 2).
//   halos      the halo lamps' lights (baked flame positions) pulse slowly (DESIGN_LOCK accent halo pulse).
//   leaf       gold leaf shed from the sleeping face like slow snow (FAR1), and motes rising in the upward fall.
//   sunset     Gate of Dusk: the sun sinks and the key light goes gold -> rose -> lilac as the hero crosses
//              (renderer.setSun; the sky on FAR0 is drawn here from 8 baked gradient stages + a sun sprite).
//   hazards    pollen (Drowsiness: +20 per touch while a puff is thick), falling statue heads (a wrath floor
//              line, then the head drops: 20 damage), sunbeam lines (a wrath line, then a beam that burns
//              4 per 0.5 s). The runtime cannot hurt the body, so it EMITS:
//                events.emit('x:room-hazard', kind, damage, x, y)            kind 'falling_head' | 'sunbeam'
//                events.emit('x:affliction', 'deva_drowsiness', amount, x, y)
//              and the play scene applies them (docs/contract-requests.md "R5 · DEVA -> PLAY SCENE"). Every
//              telegraph also emits 'telegraph' (id, kind, ticks) so it sounds on its first frame.
//
// Decor markers (type 'decor', x / y in tiles, other numbers px):
//   { kind: 'rgarland', x, y, to: [x1, y1], sag, n, lamp?, wilt? }
//   { kind: 'pollen', x, y, w, h, period?, phase? }                  (x, y = top-left in tiles; w, h px)
//   { kind: 'heads', x, y, floor, period?, phase?, r? }              (x = drop column, y = top in tiles, floor = feet y px)
//   { kind: 'beam', x, y, len, period?, phase?, on?, slant? }        (x, y = top in tiles)
//   room-level: def.petals = { far, near, fg, wind }, def.sunset = { x0, x1 } (world px of hero progress)

import { createVerlet, makeRope, STICK } from '../../../engine/phys/verlet.js';
import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H } from '../../../engine/render/layers.js';
import { hash3 } from '../../../engine/core/rng.js';
import { R, SKY, bloom, at, clampi, dith } from './kit.js';
import { sunDisc } from './far.js';
import { head as paintHead } from './pieces.js';

const U = (seed, i, k) => hash3(seed, i, k) / 4294967296;
/** petal colour over its fall: fresh -> wilting -> brown (the "browning" of WORLD_BIBLE §6.3) */
const PETAL = Object.freeze([R.rose[3], R.rose[2], R.lilac[3], R.lilac[2], R.rose[1], R.umber[3], R.umber[2]]);
const PETAL_FAR = Object.freeze([R.haze[0], R.slil[3], R.slil[2]]);
const WRATH = 0xff2bd6;
const MAX_GARLANDS = 12, MAX_FLOWERS = 96, MAX_HAZ = 24, STAGES = 8;
/** pulse period of the halo lamps (ticks) */
const HALO_PERIOD = 150;

/** Sunset key colours, stage 0 (gold) -> 1 (lilac). */
const SUN_COLS = [0xffe27a, 0xfbe6a2, 0xf0d2b4, 0xe898a6, 0xb45a78, 0x8468ac];
const lerpCol = (a, b, t) => {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t, bb = (a & 255) + ((b & 255) - (a & 255)) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bb);
};
export const sunsetColor = (p) => { const f = clampi(p, 0, 1) * (SUN_COLS.length - 1), i = Math.min(SUN_COLS.length - 2, Math.floor(f)); return lerpCol(SUN_COLS[i], SUN_COLS[i + 1], f - i); };

/** A flower-cluster sprite for garlands (3 wilts x 2 sizes). */
function flowerBuf(wilt, big) {
  const b = new PixelBuf(9, 12, MAT.FOLIAGE);
  bloom(b, 4, 3, big ? 3 : 2, wilt, 11 + wilt * 3 + (big ? 1 : 0), { h: 3 });
  if (big) for (let i = 0; i < 6; i++) b.set(4 + (i > 3 ? 1 : 0), 6 + i, i === 5 ? R.lilac[2] : wilt === 2 ? R.umber[3] : R.lilac[2], MAT.FOLIAGE, 2, 0);
  b.deriveNormals({ strength: 0.5 });
  return b;
}
/** The gilt hanging lamp (moving light) on a garland. */
function hangLampBuf() {
  const b = new PixelBuf(9, 13, MAT.GOLD);
  for (let y = 0; y < 3; y++) b.set(4, y, R.gold[2], MAT.GOLD, 3, 0);
  for (let y = 3; y < 11; y++) { const hw = y < 5 ? y - 2 : y > 8 ? 11 - y : 3; for (let x = -hw; x <= hw; x++) { const glass = Math.abs(x) < hw && y > 4 && y < 9; b.set(4 + x, y, glass ? (y < 6 ? R.gold[4] : R.gold[3]) : x < 0 ? R.gold[3] : R.gold[1], glass ? MAT.LAMP : MAT.GOLD, 4, glass ? 110 : 0); } }
  b.set(4, 11, R.gold[2], MAT.GOLD, 3, 0); b.set(4, 12, R.gold[3], MAT.GOLD, 3, 0);
  b.deriveNormals({ strength: 0.5 });
  return b;
}
/** One sky gradient column (8 x h) for a sunset stage: SKY ladder shifted cooler with the stage. */
function skyColumn(h, horizon, stage) {
  const b = new PixelBuf(8, h, MAT.FG_SILHOUETTE);
  const ladder = [R.lilac[2], R.lilac[3], R.slil[3], R.lilac[4], ...SKY.slice(3)];
  for (let y = 0; y < h; y++) {
    const v = Math.min(1, y / horizon), t = (y >= horizon ? 0.82 : v) * (ladder.length - 1.2) + 1.1 - stage * 3.2;
    for (let x = 0; x < 8; x++) b.set(x, y, dith(ladder, clampi(t, 0, ladder.length - 1), x, y, 0.14), MAT.FG_SILHOUETTE, 0, 0);
  }
  return b;
}

/**
 * @param {{ renderer?: any, events?: any, room: import('../../../engine/world/room.js').ParsedRoom, baked?: any, seed: number }} ctx
 */
export function createDevaRuntime(ctx) {
  const { renderer, events, room, baked } = ctx, seed = ctx.seed >>> 0, def = room.def;
  const reg = (key, buf) => (renderer ? renderer.atlas.add(key, buf, 'static') : { w: buf.w, h: buf.h, buf });
  const v = createVerlet({ capacity: 900, sticks: 1800, iterations: 4, gravity: 420, damping: 0.99, seed: seed ^ 0xde7a, wind: { base: 6, gust: 22, scale: 180, speed: 0.008, response: 2.0 } });

  const flowerRegs = [];
  for (let w = 0; w < 3; w++) for (let big = 0; big < 2; big++) flowerRegs.push(reg(`deva.flower|${w}|${big}`, flowerBuf(w, !!big)));
  const lampReg = reg('deva.hanglamp', hangLampBuf());

  // ---- garlands --------------------------------------------------------------------------------
  const rope = new Int32Array(MAX_GARLANDS * 3);        // first point, count, lamp point (-1)
  const flo = new Int32Array(MAX_FLOWERS * 2);          // point, sprite index
  let nRope = 0, nFlo = 0;
  for (const m of room.decor) {
    if (m.kind !== 'rgarland' || nRope >= MAX_GARLANDS) continue;
    const x0 = m.x, y0 = m.y, x1 = m.to[0], y1 = m.to[1], span = Math.hypot(x1 - x0, y1 - y0), sag = m.sag ?? span * 0.1;
    const segs = Math.max(4, Math.round(span / 8)), slack = 1 + (8 / 3) * (sag / span) ** 2;
    const rp = makeRope(v, x0, y0, x1, y1, segs, slack, { pinEnd: true, collide: false });
    rope[nRope * 3] = rp.first; rope[nRope * 3 + 1] = rp.count; rope[nRope * 3 + 2] = -1;
    const n = m.n ?? Math.round(segs / 2), wiltK = m.wilt ?? 0.4;
    for (let k = 0; k < n && nFlo < MAX_FLOWERS; k++) {
      const at_ = Math.max(1, Math.min(segs - 1, Math.round(((k + 0.5) / n) * segs)));
      const u = U(seed + 3, nRope, k), wilt = u < wiltK * 0.5 ? 2 : u < wiltK + 0.2 ? 1 : 0;
      flo[nFlo * 2] = rp.first + at_; flo[nFlo * 2 + 1] = wilt * 2 + (U(seed + 4, nRope, k) < 0.4 ? 1 : 0); nFlo++;
    }
    if (m.lamp) {
      const mid = rp.first + Math.round(segs / 2), p = v.addPoint(v.x[mid], v.y[mid] + 6, 0.4, 0);
      v.addStick(mid, p, 6, 1, STICK.BOTH); rope[nRope * 3 + 2] = p;
    }
    nRope++;
  }

  // ---- halos (baked flame positions) ------------------------------------------------------------
  // the halo lamps' lights are NOT in baked.lights (the scene would draw them steady): dress.js leaves them in
  // baked.devaHalos and they pulse here
  const halos = baked?.devaHalos ?? [];
  const haloX = Float32Array.from(halos.map((l) => l.x)), haloY = Float32Array.from(halos.map((l) => l.y)), haloR = Float32Array.from(halos.map((l) => l.radius));
  const HALO_I = 0.75;

  // ---- petals / leaf / motes -------------------------------------------------------------------
  const pc = def.petals ?? {};
  const NEAR = pc.near ?? 26, FARN = pc.far ?? 40, FGN = pc.fg ?? 4, WIND = pc.wind ?? 14;
  const faces = room.decor.filter((m) => m.kind === 'face' && m.plane === 'far1');
  const falls = room.decor.filter((m) => m.kind === 'upfall');
  const pools = room.decor.filter((m) => m.kind === 'pool').map((m) => [m.x, m.x + (m.w ?? 160), m.y]);
  const poolsF = new Float32Array(pools.flat());

  // ---- hazards --------------------------------------------------------------------------------
  // kind 1 pollen, 2 head, 3 beam: x, y, w, h, period, phase, floor, r
  const hz = new Float32Array(MAX_HAZ * 8), hk = new Uint8Array(MAX_HAZ), hCool = new Int32Array(MAX_HAZ);
  let nHz = 0;
  const headRegs = [];
  for (const m of room.decor) {
    if (nHz >= MAX_HAZ) break;
    const k = m.kind === 'pollen' ? 1 : m.kind === 'heads' ? 2 : m.kind === 'beam' ? 3 : 0;
    if (!k) continue;
    const o = nHz * 8;
    hk[nHz] = k; hz[o] = m.x; hz[o + 1] = m.y; hz[o + 2] = m.w ?? (k === 3 ? 6 : 64); hz[o + 3] = m.h ?? m.len ?? 48;
    hz[o + 4] = m.period ?? (k === 1 ? 210 : k === 2 ? 300 : 240); hz[o + 5] = m.phase ?? 0; hz[o + 6] = m.floor ?? (m.y + 200); hz[o + 7] = m.r ?? 12;
    if (k === 2) {
      const r = m.r ?? 12, b = new PixelBuf(r * 4, r * 4, MAT.MARBLE);
      paintHead(b, r * 2, r * 4 - 1, r, seed + nHz, { cracked: true, tilt: 0.3 }); b.deriveNormals({ strength: 0.5 });
      headRegs[nHz] = reg(`deva.fallhead|${r}`, b);
    }
    nHz++;
  }
  const HEAD_TELL = 40, HEAD_FALL = 24, HEAD_REST = 40, BEAM_TELL = 36, BEAM_ON = 96;
  let hits = 0, drows = 0;

  // ---- sunset ---------------------------------------------------------------------------------
  const ss = def.sunset ?? null;
  const skyMarker = room.decor.find((m) => m.kind === 'sky');
  const dynSky = !!(skyMarker && skyMarker.dynamic);
  const skyRegs = [], far0H = baked?.layers?.find?.((L) => L.layer === LAYER.FAR0)?.buf?.h ?? (VIEW_H + 8);
  const horizon = skyMarker?.horizon ?? Math.round(far0H * 0.7);
  let sunReg = null, sunRegs = [];
  if (dynSky) {
    for (let s = 0; s < STAGES; s++) skyRegs.push(reg(`deva.sky|${room.id}|${s}`, skyColumn(far0H, horizon, s / (STAGES - 1))));
    const sr = skyMarker.sunR ?? 40;
    for (let s = 0; s < 3; s++) { const b = new PixelBuf(sr * 2 + 24, sr * 2 + 24, MAT.FG_SILHOUETTE); sunDisc(b, sr + 12, sr + 12, sr, seed + 5, s * 0.5); sunRegs.push(reg(`deva.sun|${sr}|${s}`, b)); }
    sunReg = sunRegs[0];
  }
  let progress = 0, lastSunStep = -1;
  const KEY = def.env?.sun ?? null;
  const setSunset = (p) => {
    const step = Math.round(clampi(p, 0, 1) * 24);
    if (step === lastSunStep || !renderer || !KEY) return;
    lastSunStep = step;
    const q = step / 24;
    renderer.setSun({ angle: KEY.angle + q * 12, color: sunsetColor(q), intensity: KEY.intensity * (1 - q * 0.45) });
  };

  for (let t = -120; t < 0; t++) v.step(1 / 60, null, t);

  const rt = {
    verlet: v,
    /** @param {number} dt @param {number} tick @param {any} [player] */
    update(dt, tick, player) {
      v.step(dt, null, tick);
      // petals and pollen settling on a sky pool: a small ripple every ~40 ticks at a seeded spot (sim tick)
      if (renderer && poolsF.length && tick % 40 === 0) {
        const p = (Math.floor(U(seed + 24, tick, 0) * (poolsF.length / 3)) * 3), x = poolsF[p] + 8 + U(seed + 25, tick, 0) * Math.max(1, poolsF[p + 1] - poolsF[p] - 16);
        renderer.ripple(Math.round(x), poolsF[p + 2] - 2, 0.3, tick);
      }
      // hazards
      const px0 = player ? player.x : -1e9, py0 = player ? player.y : -1e9, pw = player ? player.w : 0, ph_ = player ? player.h : 0;
      for (let i = 0; i < nHz; i++) {
        const o = i * 8, per = hz[o + 4], t = (tick + hz[o + 5]) % per;
        if (hCool[i] > 0) hCool[i]--;
        if (hk[i] === 1) {   // pollen: thick for the first 70 ticks of each period
          const thick = t < 70;
          if (thick && player && !player.dead && hCool[i] === 0 && px0 + pw > hz[o] && px0 < hz[o] + hz[o + 2] && py0 + ph_ > hz[o + 1] && py0 < hz[o + 1] + hz[o + 3]) {
            hCool[i] = 70; drows++;
            if (events) events.emit('x:affliction', 'deva_drowsiness', 20, px0 + pw / 2, py0 + ph_ / 2);
          }
          if (t === 0 && events) events.emit('sfx', 'drowsy', hz[o] + hz[o + 2] / 2, hz[o + 1]);
        } else if (hk[i] === 2) {   // falling head: tell, fall, land
          const x = hz[o], floor = hz[o + 6], r = hz[o + 7];
          if (t === 0 && events) events.emit('telegraph', -100 - i, 'telegraph', HEAD_TELL);
          if (t === HEAD_TELL + HEAD_FALL) {
            if (events) { events.emit('shake', 0.35); events.emit('sfx', 'hit_stone', x, floor); }
            if (player && !player.dead && px0 + pw > x - r * 1.4 && px0 < x + r * 1.4 && py0 + ph_ > floor - r * 2.5) { hits++; if (events) events.emit('x:room-hazard', 'falling_head', 20, x, floor); }
          }
        } else if (hk[i] === 3) {   // sunbeam: tell, then burn 4 per 30 ticks while on
          const x = hz[o], y = hz[o + 1], len = hz[o + 3];
          if (t === 0 && events) events.emit('telegraph', -200 - i, 'telegraph', BEAM_TELL);
          if (t >= BEAM_TELL && t < BEAM_TELL + BEAM_ON && (t - BEAM_TELL) % 30 === 0 && player && !player.dead && px0 + pw > x - 4 && px0 < x + 4 + hz[o + 2] && py0 + ph_ > y && py0 < y + len) {
            hits++; if (events) events.emit('x:room-hazard', 'sunbeam', 4, x, py0 + ph_ / 2);
          }
        }
      }
      // sunset driven by the hero's progress
      if (ss) { progress = clampi(((player ? player.x : progress * (ss.x1 - ss.x0) + ss.x0) - ss.x0) / (ss.x1 - ss.x0), 0, 1); setSunset(progress); }
    },
    /** @param {any} r renderer @param {number} tick @param {{ x: number, y: number }} [cam] @param {any} [player] */
    draw(r, tick, cam, player) {
      const cx = cam ? cam.x : 0, cy = cam ? cam.y : 0, X = v.x, Y = v.y;
      // ---- dynamic sky (Gate of Dusk) ----
      if (dynSky) {
        if (!ss) progress = 0;
        else if (!player && cam) progress = clampi((cx + 320 - ss.x0) / (ss.x1 - ss.x0), 0, 1);
        const k0 = room.env.parallax[0][0], lcx = Math.floor(cx * k0), lcy = Math.floor(cy * room.env.parallax[0][1]);
        const stage = Math.min(STAGES - 1, Math.round(progress * (STAGES - 1))), sr = skyRegs[stage];
        for (let x = (lcx & ~7) - 8; x < lcx + VIEW_W + 8; x += 8) r.sprite(sr, x, 0, LAYER.FAR0, 4);
        const sr_ = skyMarker.sunR ?? 40, sx = (skyMarker.sunX ?? 480), sy = (skyMarker.sunY ?? 150) + progress * (skyMarker.sink ?? 90);
        sunReg = sunRegs[Math.min(2, Math.floor(progress * 3))];
        r.sprite(sunReg, Math.round(sx - sr_ - 12), Math.round(sy - sr_ - 12), LAYER.FAR0, 8);
        void lcy;
      }
      // ---- garlands ----
      for (let s = 0; s < nRope; s++) {
        const first = rope[s * 3], n = rope[s * 3 + 1];
        for (let i = first; i < first + n - 1; i++) {
          if ((X[i] < cx - 20 && X[i + 1] < cx - 20) || (X[i] > cx + 660 && X[i + 1] > cx + 660)) continue;
          seg(r, X[i], Y[i], X[i + 1], Y[i + 1], R.umber[2], MAT.ROPE, 140);
        }
        const lp = rope[s * 3 + 2];
        if (lp >= 0 && X[lp] > cx - 40 && X[lp] < cx + 680) {
          r.sprite(lampReg, Math.round(X[lp]) - 4, Math.round(Y[lp]) - 1, LAYER.PLAY, 150);
          r.light(Math.round(X[lp]), Math.round(Y[lp]) + 7, 24, 90, 0xffe27a, 0.85, 0.06, false);
        }
      }
      for (let f = 0; f < nFlo; f++) {
        const p = flo[f * 2];
        if (X[p] < cx - 12 || X[p] > cx + 652) continue;
        r.sprite(flowerRegs[flo[f * 2 + 1]], Math.round(X[p]) - 4, Math.round(Y[p]) - 1, LAYER.PLAY, 145);
      }
      // ---- halo pulse ----
      for (let i = 0; i < haloX.length; i++) {
        if (haloX[i] + haloR[i] < cx || haloX[i] - haloR[i] > cx + VIEW_W) continue;
        const pulse = 0.82 + 0.18 * Math.sin(((tick + i * 37) / HALO_PERIOD) * 6.2831853);
        r.light(haloX[i], haloY[i], 22, haloR[i] * (0.92 + 0.08 * pulse), 0xffe27a, HALO_I * pulse, 0, false);
      }
      // ---- far petals (FAR2, 1 px) ----
      const k2 = room.env.parallax[2][0], l2x = Math.floor(cx * k2), l2y = Math.floor(cy * room.env.parallax[2][1]);
      for (let i = 0; i < FARN; i++) {
        const per = 700 + Math.floor(U(seed + 31, i, 0) * 500), ph = (tick + Math.floor(U(seed + 32, i, 0) * per)) % per, f = ph / per;
        let x = (U(seed + 33, i, 0) * 680 + f * WIND * 6 + Math.sin((tick + i * 50) * 0.02) * 6) % 680; x = l2x + ((x - l2x % 680 + 1360) % 680) - 20;
        const y = l2y - 10 + f * (VIEW_H + 20);
        r.rect(Math.round(x), Math.round(y), 1, 1, LAYER.FAR2, 200, PETAL_FAR[Math.min(2, Math.floor(f * 3))], MAT.FG_SILHOUETTE, 0, 0);
      }
      // ---- gold leaf from the face (FAR1) ----
      for (const fm of faces) {
        const k1 = room.env.parallax[1][0], fx = fm.x, fy = fm.y, s = fm.s ?? 80;
        for (let i = 0; i < 18; i++) {
          const per = 400 + Math.floor(U(seed + 41, i, 0) * 300), f = ((tick + Math.floor(U(seed + 42, i, 0) * per)) % per) / per;
          const x = fx + (U(seed + 43, i, 0) - 0.5) * s * 2 - f * 30 + Math.sin(tick * 0.03 + i) * 3, y = fy - s * 0.6 + f * s * 2.6;
          if (x < Math.floor(cx * k1) - 2 || x > Math.floor(cx * k1) + VIEW_W + 2) continue;
          r.rect(Math.round(x), Math.round(y), (tick + i) % 20 < 10 ? 2 : 1, 1, LAYER.FAR1, 200, f < 0.5 ? R.gold[4] : R.gold[3], MAT.FG_SILHOUETTE, 0, 0);
        }
      }
      // ---- motes rising in the upward falls (FAR2) ----
      for (const fm of falls) {
        const fx = fm.x, fy = fm.y, h = fm.h ?? 120;
        for (let i = 0; i < 14; i++) {
          const per = 90 + Math.floor(U(seed + 51, i, 0) * 80), f = ((tick + Math.floor(U(seed + 52, i, 0) * per)) % per) / per;
          r.rect(Math.round(fx + (U(seed + 53, i, 0) - 0.5) * (fm.w ?? 16)), Math.round(fy - f * h), 1, 2, LAYER.FAR2, 201, f < 0.6 ? R.haze[3] : R.haze[2], MAT.FG_SILHOUETTE, 0, 0);
        }
      }
      // ---- near petals (FRONT, lit motes, 2 px) ----
      for (let i = 0; i < NEAR; i++) {
        const wx = petalX(i, tick, cx), per = 520 + Math.floor(U(seed + 21, i, 0) * 300), f = ((tick + Math.floor(U(seed + 22, i, 0) * per)) % per) / per;
        const y = cy - 12 + f * (VIEW_H + 24), col = PETAL[Math.min(PETAL.length - 1, Math.floor(f * PETAL.length))];
        const flip = ((tick >> 3) + i) & 3;
        r.rect(Math.round(wx), Math.round(y), flip === 0 ? 1 : 2, flip === 2 ? 2 : 1, LAYER.FRONT, 190, col, MAT.FX_MOTE, 0, 1);
      }
      // ---- big foreground petals (FG, dark, parallax 1.3) ----
      const kf = room.env.parallax[7][0], lfx = Math.floor(cx * kf), lfy = Math.floor(cy * room.env.parallax[7][1]);
      for (let i = 0; i < FGN; i++) {
        const per = 300 + Math.floor(U(seed + 61, i, 0) * 200), f = ((tick + Math.floor(U(seed + 62, i, 0) * per)) % per) / per;
        const x = lfx + ((U(seed + 63, i, 0) * 700 + f * WIND * 9) % 700) - 30, y = lfy - 10 + f * (VIEW_H + 20), flip = ((tick >> 2) + i) & 3;
        r.rect(Math.round(x), Math.round(y), flip === 1 ? 2 : 4, flip === 1 ? 3 : 2, LAYER.FG, 210, R.umber[0], MAT.FG_SILHOUETTE, 0, 0);
      }
      // ---- hazards ----
      for (let i = 0; i < nHz; i++) {
        const o = i * 8, per = hz[o + 4], t = (tick + hz[o + 5]) % per;
        if (hk[i] === 1) {
          const thick = t < 70, n = thick ? 26 : 8;
          for (let k = 0; k < n; k++) {
            const a = U(seed + 71, i, k) * 6.283 + tick * 0.01 * (k & 1 ? 1 : -1), rr = U(seed + 72, i, k);
            const x = hz[o] + hz[o + 2] / 2 + Math.cos(a) * rr * hz[o + 2] * 0.5, y = hz[o + 1] + hz[o + 3] / 2 + Math.sin(a * 1.3) * rr * hz[o + 3] * 0.5 - ((tick + k * 9) % 60) * 0.1;
            r.rect(Math.round(x), Math.round(y), 1, 1, LAYER.FRONT, 195, k % 3 ? R.gold[4] : R.haze[3], MAT.FX, thick ? 0.55 : 0.3, 1);
          }
        } else if (hk[i] === 2) {
          const x = hz[o], floor = hz[o + 6], r_ = hz[o + 7], top = hz[o + 1];
          if (t < HEAD_TELL) {   // the wrath floor line: jump or leave
            const w = Math.round(r_ * 2.6 * (0.5 + 0.5 * t / HEAD_TELL));
            r.rect(Math.round(x - w / 2), floor - 1, w, 1, LAYER.FRONT, 220, WRATH, MAT.FX, 0.8, 0);
          } else if (t < HEAD_TELL + HEAD_FALL + HEAD_REST) {
            const ft = Math.min(1, (t - HEAD_TELL) / HEAD_FALL), y = top + (floor - top) * ft * ft;
            const hr = headRegs[i];
            if (hr) r.sprite(hr, Math.round(x - hr.w / 2), Math.round(y - hr.h), LAYER.PLAY, 160);
          }
        } else if (hk[i] === 3) {
          const x = hz[o], y = hz[o + 1], len = hz[o + 3], w = hz[o + 2];
          if (t < BEAM_TELL) r.rect(Math.round(x + w / 2), Math.round(y), 1, Math.round(len), LAYER.FRONT, 220, WRATH, MAT.FX, 0.7, 0);
          else if (t < BEAM_TELL + BEAM_ON) {
            // a shaft of the low sun: a gold core with dithered cream edges, posterised flicker (no white: LOCK 3.5)
            const flick = ((t >> 3) & 1) === 0;
            r.rect(Math.round(x + 1), Math.round(y), Math.max(1, Math.round(w) - 2), Math.round(len), LAYER.FRONT, 205, flick ? R.gold[4] : R.haze[3], MAT.FX, 0.18, 0);
            for (let yy = 0; yy < len; yy += 2) { r.rect(Math.round(x), Math.round(y + yy + ((yy >> 1) & 1)), 1, 1, LAYER.FRONT, 204, R.haze[2], MAT.FX, 0.1, 0); r.rect(Math.round(x + w - 1), Math.round(y + yy + (((yy >> 1) + 1) & 1)), 1, 1, LAYER.FRONT, 204, R.haze[2], MAT.FX, 0.1, 0); }
            r.light(Math.round(x + w / 2), Math.round(y + len - 8), 16, 56, 0xffe27a, 0.55, 0, false);
          }
        }
      }
    },
    exit() { },
    info: () => ({ garlands: nRope, flowers: nFlo, halos: haloX.length, hazards: nHz, hazardHits: hits, drowsiness: drows, progress, dynamicSky: dynSky, verletPoints: v.points }),
  };

  /** world x of near petal i at `tick` (tiled every 680 px around the camera) */
  function petalX(i, tick, cx) {
    const per = 520 + Math.floor(U(seed + 21, i, 0) * 300), f = ((tick + Math.floor(U(seed + 22, i, 0) * per)) % per) / per;
    const base = U(seed + 23, i, 0) * 680 + f * WIND * 8 + Math.sin(tick * 0.025 + i * 1.7) * 5;
    return cx - 20 + (((base - cx) % 680) + 680) % 680;
  }
  return rt;
}

/** 1 px line as runs of solid rects. */
function seg(r, x0, y0, x1, y1, col, mat, z) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy));
  if (n === 0) { r.rect(x0, y0, 1, 1, LAYER.PLAY, z, col, mat, 0, 2); return; }
  if (Math.abs(dx) >= Math.abs(dy)) {
    const sx = dx < 0 ? -1 : 1; let runX = x0, runY = y0, len = 1;
    for (let i = 1; i <= Math.abs(dx); i++) {
      const x = x0 + sx * i, y = y0 + Math.round((dy * i) / Math.abs(dx));
      if (y === runY) { len++; continue; }
      r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, LAYER.PLAY, z, col, mat, 0, 2); runX = x; runY = y; len = 1;
    }
    r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, LAYER.PLAY, z, col, mat, 0, 2);
  } else {
    for (let i = 0; i <= n; i++) r.rect(x0 + Math.round((dx * i) / n), y0 + Math.round((dy * i) / n), 1, 1, LAYER.PLAY, z, col, mat, 0, 2);
  }
}
void at;
