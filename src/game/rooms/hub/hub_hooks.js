// Ford of Lamps room hooks (docs/contract-requests.md, R4 HUB -> SHELL):
//   dressHub(room, baked, seed)         hooks.bake: replaces every baked layer with the hub painters
//   createHubRuntime({ renderer, ... })  hooks.runtime: per-tick / per-frame art
// Runtime art (all whole-pixel, all seeded from the room seed and the sim tick, no allocation per frame):
//   lamp flames   each lit lamp's 1-2 px flame changes shape on its own seeded 3-7 Hz clock
//   pennants      two verlet strings (ruin -> cloister eave, cloister roof -> gate tower) carrying
//                 repainted sway frames of the prayer flags
//   mist          a 1.5-tile band drifting 4 px/s on the back water (far plane 2, behind the walls)
//   waterfall     falling highlights on the Descent Gate's curtain, foam and a cool light at the floor slot
//   boat          Tsel's reed boat bobbing behind the quay, its lantern a moving light, Tsel standing in it
//   NPCs          Wen (4 frames, lamp-crown light), Bo (3), Yid (4, + the hero's cyan reflection, 2 ticks late),
//                 Tsel (3) and Kaal (4): bodies only (R4-fix)
// DOM-free. Owner: HUB (R4).

import { MAT } from '../../../engine/art/materials.js';
import { LAYER } from '../../../engine/render/layers.js';
import { bakeArt } from '../../../engine/art/registry.js';
import { hash2 } from '../../../engine/core/rng.js';
import { createVerlet, makeRope } from '../../../engine/phys/verlet.js';
import { paintSky, paintFar1, paintFar2, HORIZON } from '../../art/hub/far.js';
import { paintBack, paintPlay, paintFront, paintFg, nicheList, nicheFlame, FALL } from '../../art/hub/struct.js';
import { R, G } from '../../art/hub/kit.js';
import '../../art/hub/props.js';
// R5 (HUB STATIONS): the Rim Walk, what the hub shows of progress, the freed animals, the true ending's dark-out
import { paintRimBack, paintRimPlay } from '../../art/hub/rim.js';
import { WHEEL } from '../../art/hub/far.js';
import { LIGHT_ORDER } from '../../art/hub/struct.js';
import { hubView } from '../../hub/view.js';
import { paintLight } from '../../bosses/knot/art.js';

/** Free-standing butter lamps on the quay (feet centre x; they stand on the walkway). */
const STANDS = Object.freeze([246, 824, 1126]);
const BOAT = Object.freeze({ x: 984, y: G.FLOOR - 30 });
const NPC = Object.freeze({ bo: { x: 14 * 16 + 9, y: G.FLOOR - 3 }, yid: { x: 18 * 16, y: G.FLOOR }, wen: { x: 33 * 16, y: G.FLOOR },
  // R4-fix (style-hub X1): Tsel stands in his boat, Kaal at his anvil. Bodies only: their lines and talk zones are the
  // shell's (no npc: trigger yet, so no prompt promises a conversation that does not exist)
  tsel: { x: BOAT.x + 38, y: BOAT.y + 27 }, kaal: { x: G.KAAL_X, y: G.FLOOR } });

/** Every lit flame in the room: [x, baseY (the flame's lower pixel), layer]. Stable order by id. */
function flameList(seed) {
  const out = [];
  for (const n of nicheList(seed)) if (n.lit) { const [fx, fy] = nicheFlame(n); out.push([fx, fy, LAYER.BACK]); }
  for (const sx of STANDS) out.push([sx, G.FLOOR - 20, LAYER.BACK]);
  return out;
}

/**
 * hooks.bake: paint the hub. Replaces bakeRoom's layers (its default masonry, the placeholder FAR1
 * band and any dressing) in place; lights from the room's markers are kept and the small per-lamp
 * lights are appended (every emitter casts a real light, LOCK 4.1).
 * @param {import('../../../engine/world/room.js').ParsedRoom} room
 * @param {{ layers: { layer: number, buf: any, x: number, y: number }[], lights: any[] }} baked
 * @param {number} seed room seed
 */
export function dressHub(room, baked, seed) {
  seed >>>= 0;
  const back = paintBack(seed ^ 0xb4c), play = paintPlay(seed ^ 0x91a), front = paintFront(seed ^ 0xf0), fg = paintFg(seed ^ 0xf6);
  paintRimBack(back, seed ^ 0x51a, hubView().links); paintRimPlay(play, seed ^ 0x51b);
  // free-standing lamps are static: baked into the back plane (the hero walks in front of them)
  const stand = bakeArt('hub.lampstand', { lit: true }, 1);
  for (const sx of STANDS) back.blit(stand, sx - 5, G.FLOOR - 24);
  // (R4-fix X4 / fresh-observer) the waterfall's body is paintBack's now: on the BACK plane, so the hero is never
  // hidden behind it at the Descent
  play.deriveNormals({ strength: 0.5 }); back.deriveNormals({ strength: 0.4 }); front.deriveNormals({ strength: 0.4 });
  baked.layers.length = 0;
  baked.layers.push(
    { layer: LAYER.FAR0, buf: paintSky(seed ^ 0x5c1), x: 0, y: 0 },
    { layer: LAYER.FAR1, buf: paintFar1(seed ^ 0x5c2), x: 0, y: 0 },
    { layer: LAYER.FAR2, buf: paintFar2(seed ^ 0x5c3), x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 },
    { layer: LAYER.PLAY, buf: play, x: 0, y: 0 },
    { layer: LAYER.FRONT, buf: front, x: 0, y: 0 },
    { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  );
  const fl = flameList(seed);
  // R5: past 12 burning niches the cloister's lamps light as one light per bay and storey (the renderer keeps 32 lights
  // a frame; one per niche at 30 lamps would evict the forge and the heart-light)
  const nWall = fl.length - STANDS.length;
  if (nWall > 12) {
    const groups = new Map();
    for (let i = 0; i < nWall; i++) { const k = `${Math.floor((fl[i][0] - G.CLO_X0) / 96)}|${fl[i][1] < 340 ? 1 : 0}`; /* bay x storey (lower wall / gallery) */ const g = groups.get(k) ?? { x: 0, y: 0, n: 0 }; g.x += fl[i][0]; g.y += fl[i][1]; g.n++; groups.set(k, g); }
    let id = 100;
    for (const g of groups.values()) baked.lights.push({ id: id++, x: g.x / g.n + 0.5, y: g.y / g.n - 1, z: 10, radius: 70 + g.n * 10, color: 0xf0a93a, intensity: Math.min(1.2, 0.5 + g.n * 0.12), flicker: 0.18, castsShadow: false, kind: 'lamp' });
    for (let i = nWall; i < fl.length; i++) baked.lights.push({ id: 200 + i, x: fl[i][0] + 0.5, y: fl[i][1] - 1, z: 10, radius: 64, color: 0xf0a93a, intensity: 0.95, flicker: 0.22, castsShadow: false, kind: 'lamp' });
  } else for (let i = 0; i < fl.length; i++) {
    // R4-fix (blind-ab hub wall): each burning niche lights its own neighbourhood (radius 40 -> 76), so the warm on the
    // cloister wall falls off radially from the flames; the two bay-wide shadow-casting fills are gone (hub_room.js)
    baked.lights.push({ id: 100 + i, x: fl[i][0] + 0.5, y: fl[i][1] - 1, z: 10, radius: i < fl.length - STANDS.length ? 76 : 64, color: 0xf0a93a, intensity: i < fl.length - STANDS.length ? 0.72 : 0.95, flicker: 0.22, castsShadow: false, kind: 'lamp' });
  }
  // resolveEnv (world/room.js) keeps only the R3 env fields: hand the renderer the R4 ones (look, water, grade, fogColors)
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'water', 'grade', 'fogColors']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];
  return baked;
}

/**
 * hooks.runtime.
 * @param {{ renderer: any, events?: any, room: any, baked: any, seed: number }} deps
 */
export function createHubRuntime(deps) {
  const { renderer, room } = deps, seed = deps.seed >>> 0, atlas = renderer.atlas;
  const add = (id, p, key) => atlas.add(`hub|${key}`, bakeArt(id, p, 1), 'static');
  const yid = [0, 1, 2, 3].map((f) => add('hub.yid', { frame: f }, `yid${f}`));
  const wen = [0, 1, 2, 3].map((f) => add('hub.wen', { frame: f }, `wen${f}`));
  const bo = [0, 1, 2].map((f) => add('hub.bo', { frame: f }, `bo${f}`));
  const boat = add('hub.boat', {}, 'boat'), mist = add('hub.mist', { variant: 0 }, 'mist');
  const tsel = [0, 1, 2].map((f) => add('hub.tsel', { frame: f }, `tsel${f}`));
  const kaal = [0, 1, 2, 3].map((f) => add('hub.kaal', { frame: f }, `kaal${f}`));
  /** pennant regions: [colour * 3 + sway] */
  const pen = [];
  for (let c = 0; c < 3; c++) for (let s = 0; s < 3; s++) pen.push(add('hub.pennant', { colour: c, sway: s }, `pen${c}${s}`));

  // R5: the freed animals of light perch on the Wheel's hub (FAR1); the true ending's dark-out (view.ending)
  const view = hubView();
  const freedReg = ['rooster', 'snake', 'pig'].map((k) => { const f = paintLight(k, 0); return { reg: atlas.add(`hub|freed-${k}`, f.buf, 'static'), ax: f.ax, ay: f.ay }; });
  const ENDING = view.ending === 'true', LAMP_OUT_F = 40, LEAVE = Object.freeze({ wen: 300, kaal: 700, yid: 1100, tsel: 1500 });
  let t0 = -1, out = 0;
  const lampLights = (deps.baked?.lights ?? []).filter((l) => l.kind === 'lamp' || l.kind === 'bounce'), lampI = lampLights.map((l) => l.intensity);
  /** flame index order for the dark-out: last to catch fire goes out first, the quay stands last */
  const OUT_ORDER = [];
  // flames: x, baseY, layer, period (ticks, 9-20 = 7-3 Hz), phase
  const fl = flameList(seed), nF = fl.length, F = new Int32Array(nF * 5);
  { const NL = nicheList(seed).filter((n) => n.lit), rank = (n) => (n.id === 48 ? 99 : LIGHT_ORDER.indexOf(n.id)); const idx = NL.map((n, i) => [rank(n), i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]); OUT_ORDER.push(...idx, ...fl.map((_, i) => i).slice(NL.length)); }
  const dark = new Uint8Array(nF);
  for (let i = 0; i < nF; i++) { F[i * 5] = fl[i][0]; F[i * 5 + 1] = fl[i][1]; F[i * 5 + 2] = fl[i][2]; F[i * 5 + 3] = 9 + (hash2(seed ^ 0xf1a, i) % 12); F[i * 5 + 4] = hash2(seed ^ 0xf1b, i) % 64; }

  // pennant strings: pinned at both ends, a few percent of slack, settled before the first frame
  const v = createVerlet({ capacity: 96, sticks: 128, iterations: 48, gravity: 500, seed: seed ^ 0x9e37, wind: { base: 6, gust: 26, scale: 140, speed: 0.012, response: 2.5 } });
  const nS = G.STRINGS.length, SR = new Int32Array(nS * 2);
  for (let s = 0; s < nS; s++) {
    const [x0, y0, x1, y1, sag] = G.STRINGS[s], len = Math.hypot(x1 - x0, y1 - y0), segs = Math.max(6, Math.round(len / 13));
    const rope = makeRope(v, x0, y0, x1, y1, segs, 1 + 2.67 * (sag / len) ** 2, { pinEnd: true, collide: false });
    SR[s * 2] = rope.first; SR[s * 2 + 1] = rope.count;
  }
  for (let t = 0; t < 180; t++) v.step(1 / 60, null, t - 180);

  // waterfall highlights: column, speed (px/tick), phase, length
  const NW = 16, WF = new Int32Array(NW * 4), fallH = G.FLOOR - FALL.top;
  for (let i = 0; i < NW; i++) { WF[i * 4] = 4 + (hash2(seed ^ 0xa1, i) % (FALL.w - 8)); WF[i * 4 + 1] = 2 + (hash2(seed ^ 0xa2, i) % 3); WF[i * 4 + 2] = hash2(seed ^ 0xa3, i) % fallH; WF[i * 4 + 3] = 4 + (hash2(seed ^ 0xa4, i) % 7); }

  const lagX = new Float64Array(3);       // the hero's x, 0-2 ticks ago (Yid's reflection lags two frames)
  let tick = 0, hasHero = false;
  const CY = [0x14a0b0, 0x2fd3e0];        // hero.soul_cyan 1, 2: only on the hero and its reflection (LOCK 3.2)
  const stats = { flames: nF, pennants: 0, strings: nS };
  const LAMP = R.lamp, ROPE = R.wood[1];

  return {
    /** @param {number} dt @param {number} t sim tick @param {any} player */
    update(dt, t, player) {
      tick = t;
      if (ENDING) {
        if (t0 < 0) t0 = t;
        const n = Math.min(nF, Math.floor((t - t0) / LAMP_OUT_F));
        while (out < n) { dark[OUT_ORDER[out]] = 1; out++; }
        const k = 1 - out / Math.max(1, nF);
        for (let i = 0; i < lampLights.length; i++) lampLights[i].intensity = lampI[i] * k;
      }
      v.step(dt, null, t);
      hasHero = !!player && player.x > -1e6;
      if (hasHero) { lagX[2] = lagX[1]; lagX[1] = lagX[0]; lagX[0] = player.x + 6; }
    },
    /** @param {any} r renderer @param {number} t sim tick @param {{ x: number, y: number }} cam @param {any} player */
    draw(r, t, cam, player) {
      // ---- mist band on the back water (far plane 2 space; 4 px/s = 1 px every 15 ticks) ----
      const k2 = room.env.parallax[LAYER.FAR2], lx0 = Math.floor(cam.x * k2[0]), my = Math.floor(G.CAM_COURT.y * k2[1]) + HORIZON.far2 + 4;
      const scroll = Math.floor(t / 15) % 320;
      for (let x = Math.floor((lx0 - scroll) / 320) * 320 + scroll - 320; x < lx0 + 642; x += 320) {
        r.sprite(mist, x, my, LAYER.FAR2, 250);
        r.sprite(mist, x + 147, my + 8, LAYER.FAR2, 251, true);
      }
      // ---- lamp flames: one of four shapes per lamp, held for that lamp's own period ----
      for (let i = 0; i < nF; i++) {
        if (dark[i]) { r.rect(F[i * 5] - 1, F[i * 5 + 1] - 2, 3, 3, F[i * 5 + 2], 61, R.lamp[0], MAT.BACKWALL, 0, 6); continue; }   // gone out: the cup is cold
        const o = i * 5, x = F[o], y = F[o + 1], L = F[o + 2], s = hash2(seed ^ (i * 977), ((t + F[o + 4]) / F[o + 3]) | 0) & 3;
        if (s === 1) r.rect(x, y - 2, 1, 1, L, 60, LAMP[3], MAT.FLAME, 0.9, 8);                    // tall
        else if (s === 2) { r.rect(x, y - 1, 1, 1, L, 60, LAMP[3], MAT.FLAME, 0.9, 8); r.rect(x + 1, y - 1, 1, 1, L, 60, LAMP[4], MAT.FLAME, 1, 8); }   // leans right
        else if (s === 3) { r.rect(x, y - 1, 1, 1, L, 60, LAMP[3], MAT.FLAME, 0.9, 8); r.rect(x - 1, y - 1, 1, 1, L, 60, LAMP[4], MAT.FLAME, 1, 8); }   // leans left
      }
      // ---- pennant strings ----
      const X = v.x, Y = v.y, PX = v.px;
      let np = 0;
      for (let s = 0; s < nS; s++) {
        const first = SR[s * 2], count = SR[s * 2 + 1];
        for (let i = first; i < first + count - 1; i++) {
          const dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i], n = Math.max(1, Math.ceil(Math.abs(dx)));
          for (let q = 0; q < n; q++) r.rect(Math.round(X[i] + (dx * q) / n), Math.round(Y[i] + (dy * q) / n), 1, 1, LAYER.BACK, 220, ROPE, MAT.ROPE, 0, 3);
          if (i > first && (i - first) % 2 === 1) {
            // maroon / slate in turn, the second maroon every fourth flag (R4-fix X6: keep the alternation readable)
            const vx = X[i] - PX[i], sway = vx > 0.035 ? 2 : vx < -0.035 ? 1 : 0, q = (i - first) >> 1, col = q % 2 === 1 ? 2 : q % 4 === 2 ? 1 : 0;
            r.sprite(pen[col * 3 + sway], Math.round(X[i]) - 6, Math.round(Y[i]) + 1, LAYER.BACK, 221);
            np++;
          }
        }
      }
      stats.pennants = np;
      // ---- waterfall: falling highlights and foam where it enters the floor. On the BACK plane with the curtain
      // (the hero stands in front); mist 2-3 at low emissive, so nothing here snaps to #ffffff (R4-fix P3, LOCK 3.5) ----
      for (let i = 0; i < NW; i++) {
        const o = i * 4, y = FALL.top + ((t * WF[o + 1] + WF[o + 2]) % fallH), len = Math.min(WF[o + 3], G.FLOOR - y);
        r.rect(FALL.x + WF[o], y, 1, len, LAYER.BACK, 230, i & 1 ? R.mist[3] : R.mist[2], MAT.FX_MOTE, 0.2, 3);
      }
      for (let i = 0; i < 9; i++) {
        const hsh = hash2(seed ^ 0xf0a, i * 131 + ((t / 5) | 0));
        r.rect(FALL.x - 4 + (hsh % (FALL.w + 8)), G.FLOOR - 1 - ((hsh >> 8) % 9), 1 + ((hsh >> 12) & 1), 1, LAYER.BACK, 231, (hsh >> 14) & 1 ? R.mist[3] : R.mist[2], MAT.FX_MOTE, 0.2, 3);
      }
      // the foam's cool light on the threshold (moving: it breathes with the fall)
      r.light(FALL.x + 11, G.FLOOR - 8, 14, 60, 0x939cb2, 0.75, 0.2, false);
      // ---- R5: the freed animals of light on the Wheel's hub (FAR1 space), each realm boss's first defeat ----
      for (let k = 0; k < 3; k++) if ((view.freed >> k) & 1) { const f = freedReg[k]; r.sprite(f.reg, WHEEL.x - 14 + k * 12 - f.ax, WHEEL.y - 4 - f.ay + (((t + k * 30) >> 5) & 1), LAYER.FAR1, 240); }
      if (view.freed) r.light(WHEEL.x, WHEEL.y - 8, 10, 30, 0xd8c8a0, 0.4, 0, false);
      // ---- the true ending: each NPC walks into the light in turn (flickers out), Tsel last, poling across the water ----
      const et = ENDING && t0 >= 0 ? t - t0 : -1;
      const gone = (id) => et >= 0 && et >= LEAVE[id] + 30;
      const fading = (id) => et >= LEAVE[id] && et < LEAVE[id] + 30 && ((et >> 1) & 1) === 1;
      // ---- Tsel's boat behind the quay: a slow 1 px bob, the lantern is a moving light ----
      const bob = ((t / 48) | 0) & 1, bx = BOAT.x + (et >= LEAVE.tsel ? Math.round((et - LEAVE.tsel) * 0.2) : 0);
      if (bx < G.PXW) {
        r.sprite(boat, bx, BOAT.y + bob, LAYER.BACK, 200);
        r.light(bx + 13, BOAT.y + 10 + bob, 14, 76, LAMP[3], 0.85, 0.12, false);
        // Tsel in the boat (he bobs with it and turns his lantern face to the hero), Kaal at the anvil facing the forge
        r.sprite(tsel[((t / 40) | 0) % 3], bx + 38 - 15, NPC.tsel.y - 44 + bob, LAYER.BACK, 201, player ? player.x + 6 < bx + 38 : false);
      }
      if (!gone('kaal') && !fading('kaal')) r.sprite(kaal[((t / 26) | 0) & 3], NPC.kaal.x - 22, NPC.kaal.y - 58, LAYER.BACK, 210, false);
      // ---- NPCs (face the hero) ----
      const hx = player ? player.x + 6 : -1e9;
      const wf = ((t / 22) | 0) & 3, up = wf === 1 || wf === 2 ? 1 : 0;
      if (!gone('wen') && !fading('wen')) {
        r.sprite(wen[wf], NPC.wen.x - 11, NPC.wen.y - 31, LAYER.ACTORS, 110, player ? hx < NPC.wen.x : false);
        r.light(NPC.wen.x + (player && hx < NPC.wen.x ? -2 : 2), NPC.wen.y - 27 - up, 14, 56, LAMP[4], 0.6, 0.1, false);   // wen_lamp_crown (DESIGN_LOCK)
      }
      r.sprite(bo[((t / 34) | 0) % 3], NPC.bo.x - 21, NPC.bo.y - 23, LAYER.ACTORS, 110, false);
      r.sprite(yid[((t / 46) | 0) & 3], NPC.yid.x - 28, NPC.yid.y - 69, LAYER.PLAY, 90);
      if (!gone('yid')) r.light(NPC.yid.x, NPC.yid.y - 40, 20, 46, 0x939cb2, 0.35, 0, false);                         // mirror_glint (dark once the ledger is blank)
      // the hero's reflection in Yid: cyan slits and heart, where the hero stood two ticks ago
      if (hasHero) {
        const d = lagX[2] - NPC.yid.x;
        if (d > -90 && d < 90) {
          const rx = Math.round(NPC.yid.x + Math.max(-15, Math.min(15, -d * 0.2)));
          r.rect(rx - 1, NPC.yid.y - 36, 1, 1, LAYER.PLAY, 95, CY[1], MAT.ACTOR_EMISSIVE, 0.8, 2);
          r.rect(rx + 1, NPC.yid.y - 36, 1, 1, LAYER.PLAY, 95, CY[1], MAT.ACTOR_EMISSIVE, 0.8, 2);
          r.rect(rx, NPC.yid.y - 29, 1, 2, LAYER.PLAY, 95, CY[0], MAT.ACTOR_EMISSIVE, 0.6, 2);
        }
      }
    },
    exit() {},
    info: () => ({ ...stats, verletPoints: v.points, tick, freed: view.freed, ending: ENDING ? { lampsOut: out, lamps: nF, gone: Object.keys(LEAVE).filter((k) => t0 >= 0 && tick - t0 >= LEAVE[k] + 30), done: out >= nF && t0 >= 0 && tick - t0 >= LEAVE.tsel + 1200 } : null }),
  };
}
