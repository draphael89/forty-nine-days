// The Knot's view: bakes its figures into the atlas and submits them, its lights and its effects each frame.
// Owner: HUB + FINALE builder (R5). Browser-side (needs the renderer); nothing here touches the sim.
//
//   const view = createKnotView(renderer);  view.prewarm();             // room enter (bakes ~110 frames once)
//   per frame: view.lights(knot, r, tick); view.draw(knot, r, tick, player); view.hud(knot, ui, tick)
// What it draws:
//   P1   the three animals on the disc (front pass: actors; back pass: darker, behind the door wall's lamps),
//        their run cycle from their own speed, wind-up / attack frames with the Wrath rim pulsing 4 f
//   P2   the ring-beast hovering over the disc, turning one painted step at a time, rim on its moves; the six
//        spokes light in sequence as Wrath lines from the hub to their lanes and slam (a magenta floor line =
//        "jump or leave", DESIGN_LOCK reserved_hues.wrath); the bright door's light; Echoes
//   P3   the ring held on the floor, its released segments gone to pearl; each segment's answer shown as a pearl
//        arc filling under it; all six doors bright
//   end  the three small animals of light, the clear light (full-screen #ffffff for 120 f: the only pure white,
//        LOCK 3.5), the Reflection rising and striking (its blows pass through)
// The light changes by phase: P1 warm rim lamps, P2 the doors and the beam, P3 all doors and a dimmer beam.

import { LAYER } from '../../../engine/render/layers.js';
import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { paintPoison, paintRing, paintLight, paintSoul, P1_FRAMES } from './art.js';
import { ARENA as A, TUNING as T, SPOKES, KINDS } from './data.js';
import { MODE } from './knot.js';

const WR = RAMPS['ui.wrath'], LAMP = RAMPS['wheel.butter_lamp'], PEARL = RAMPS['ui.pickup_pearl'];
const SEG = Object.freeze(['rooster', 'pig', 'snake']);

/** @param {any} renderer */
export function createKnotView(renderer) {
  const atlas = renderer.atlas;
  const P1 = new Map(), RINGS = new Map(), SOULS = new Map(), LIGHTS = new Map();
  const add = (key, f) => ({ reg: atlas.add(`knot|${key}`, f.buf, 'static'), ax: f.ax, ay: f.ay });
  const p1 = (kind, pose, rim, back) => { const k = `${kind}|${pose}|${rim}|${back ? 1 : 0}`; let v = P1.get(k); if (!v) { v = add(k, paintPoison(kind, pose, { rim, back })); P1.set(k, v); } return v; };
  const ring = (rot, rim, pose, rel) => { const k = `${rot}|${rim}|${pose}|${rel}`; let v = RINGS.get(k); if (!v) { v = add(`ring|${k}`, paintRing(rot, { rim, pose, released: rel })); RINGS.set(k, v); } return v; };
  const soul = (kind, clip, t, rim) => { const k = `${kind}|${clip}|${t}|${rim}`; let v = SOULS.get(k); if (!v) { v = add(`soul|${k}`, paintSoul(kind, clip, t, rim)); SOULS.set(k, v); } return v; };
  const light = (kind, f) => { const k = `${kind}|${f}`; let v = LIGHTS.get(k); if (!v) { v = add(`light|${k}`, paintLight(kind, f)); LIGHTS.set(k, v); } return v; };

  const view = {
    /** bake every frame the fight will ask for (room enter), so nothing is painted mid-fight */
    prewarm() {
      for (const k of KINDS) for (const p of P1_FRAMES) { p1(k, p, 0, false); if (p === 'windup' || p === 'attack') { p1(k, p, 1, false); p1(k, p, 2, false); } if (p.startsWith('run')) p1(k, p, 0, true); }
      for (let r = 0; r < 12; r++) { ring(r, 0, 'idle', 0); ring(r, 2, 'windup', 0); ring(r, 1, 'windup', 0); }
      view._rest();
      return P1.size + RINGS.size + SOULS.size + LIGHTS.size;
    },
    /** P3 frames for the rotation the ring stopped on (call on 'boss:phase' 3: 24 frames, so no sweep paints mid-fight) */
    prewarmP3(rot) { for (let m = 0; m < 8; m++) for (const rim of [0, 1, 2]) ring(rot, rim, 'idle', m); return RINGS.size; },
    _rest() {
      for (const c of [['run', 0], ['run', 5], ['run', 10], ['run', 15], ['atk1', 2], ['atk1', 8], ['hurt', 3], ['idle', 0]]) { soul('echo', c[0], c[1], 0); }
      soul('echo', 'atk1', 2, 1); soul('echo', 'atk1', 2, 2); soul('echo', 'atk1', 8, 2);
      for (const t of [0, 6, 12, 20, 30]) soul('reflection', t === 0 ? 'idle' : 'atk3', t, 0);
      for (const k of SEG) { light(k, 0); light(k, 1); }
    },

    /** per-frame lights: the phase's light change, the bright doors, the Echoes' eyes, the animals of light */
    lights(K, r, tick) {
      const fight = K.mode === MODE.FIGHT || K.mode === MODE.SHIFT || K.mode === MODE.INTRO;
      for (let i = 0; i < 6; i++) {
        const g = K.doorGlow[i];
        if (g > 0) r.light(A.DOORS[i], A.FLOOR - 30, 16, 64 + g * 60, LAMP[3], 0.5 + g * 1.1, 0.12, false);
      }
      if (fight && K.phase === 2 && K.ring.alive) r.light(K.ring.cx, A.FLOOR - A.RING_HOVER, 40, 120, K.ring.rim ? WR[2] : LAMP[2], K.ring.rim ? 0.35 : 0.25, 0.05, false);
      if (K.mode === MODE.RELEASE || K.mode === MODE.CLEAR || K.mode === MODE.REFLECT || K.mode === MODE.DONE) for (let i = 0; i < 3; i++) r.light(T.p3.seg_x[SEG[i]], A.FLOOR - 8, 10, 40, PEARL[1], 0.6, 0.05, false);
      for (const e of K.echoes) if (e.alive) r.light(e.cx, A.FLOOR - 22, 8, 22, RAMPS['hero.soul_cyan'][2], 0.25, 0, false);
      void tick;
    },

    /** @param {any} K the knot @param {any} r @param {number} tick loop tick @param {any} [player] */
    draw(K, r, tick, player) {
      const pulse = ((tick >> 2) & 1) === 0 ? 2 : 1;
      // ---- P1 animals
      for (const a of K.animals) {
        if (!a.alive) continue;
        const flip = a.dir < 0;
        let pose = 'run0';
        if (a.state === 'run' || a.state === 'bite') pose = `run${((Math.floor((a.u * 1120) / 9)) & 3)}`;
        else if (a.state === 'windup') pose = 'windup';
        else if (a.state === 'attack') pose = 'attack';
        else if (a.state === 'recover') pose = 'recover';
        else if (a.state === 'stagger' || a.state === 'hurt') pose = 'hurt';
        const back = !a.front && a.state === 'run';
        const f = p1(a.kind, pose, a.rim ? pulse : 0, back);
        const x = Math.round(a.cx) - (flip ? f.reg.w - f.ax : f.ax), y = a.feet - f.ay;
        r.sprite(f.reg, x, y, back ? LAYER.FAR1 : LAYER.ACTORS, back ? 200 : 140, flip, 0xffffff, a.flashT > T.flash_f - 2 ? 1 : 0);
      }
      // ---- the spokes: Wrath lines from the hub to each lane during its telegraph; the lane floor line when it slams
      for (let i = 0; i < SPOKES; i++) {
        if (K.laneTg[i] < 0 || K.tick < K.laneTg[i]) continue;
        const cx = (A.LANES[i][0] + A.LANES[i][1]) >> 1, active = K.tick >= K.laneAct[i];
        const col = active || pulse === 2 ? WR[2] : WR[1];
        spokeLine(r, A.HUB_X, A.HUB_Y + 20, cx, A.FLOOR - 2, col);
        if (active) r.rect(A.LANES[i][0], A.FLOOR - 1, A.LANES[i][1] - A.LANES[i][0], 1, LAYER.FRONT, 200, WR[2], MAT.ACTOR_EMISSIVE, 0.25, 2);
      }
      // ---- the ring-beast
      if (K.ring.alive) {
        const P3 = K.phase === 3, rel = (K.segDone[0] ? 1 : 0) | (K.segDone[1] ? 2 : 0) | (K.segDone[2] ? 4 : 0);
        const f = P3 ? ring(K.rot, K.ring.rim ? pulse : 0, 'idle', rel) : ring(K.rot, K.ring.rim ? pulse : 0, K.ring.rim ? 'windup' : 'idle', 0);
        const cy = K.ring.feet - A.RING_R;
        r.sprite(f.reg, Math.round(K.ring.cx) - f.ax, Math.round(cy) - f.ay, LAYER.ACTORS, 130, false, 0xffffff, K.ring.flashT > T.flash_f - 2 ? 1 : 0);
      }
      // ---- P3: each segment's answer fills a pearl arc on the floor under it
      if (K.phase === 3 && K.mode === MODE.FIGHT) {
        for (let i = 0; i < 3; i++) {
          const x = T.p3.seg_x[SEG[i]], need = SEG[i] === 'pig' ? 120 : SEG[i] === 'rooster' ? 180 : 300, k = K.segDone[i] ? 1 : K.segT[i] / need;
          const w = T.p3.zone_px * 2, n = Math.round(w * k);
          r.rect(x - T.p3.zone_px, A.FLOOR - 1, w, 1, LAYER.FRONT, 190, RAMPS['wheel.mist_silver'][1], MAT.UI, 0, 1);
          if (n > 0) r.rect(x - T.p3.zone_px, A.FLOOR - 1, n, 1, LAYER.FRONT, 191, PEARL[0], MAT.UI, 0, 1);   // unlit: never #ffffff
        }
      }
      // ---- Echoes
      for (const e of K.echoes) {
        if (!e.alive) continue;
        let clip = 'run', t = ((tick >> 2) % 4) * 5;
        if (e.state === 'enter' || e.state === 'dead') { clip = 'idle'; t = 0; }
        else if (e.state === 'windup') { clip = 'atk1'; t = 2; }
        else if (e.state === 'attack' || e.state === 'recover') { clip = 'atk1'; t = 8; }
        else if (e.state === 'hurt') { clip = 'hurt'; t = 3; }
        const rim = e.rim ? (e.state === 'attack' ? 2 : pulse) : 0;
        const f = soul('echo', clip, t, clip === 'atk1' && t === 8 ? (rim ? 2 : 0) : clip === 'atk1' ? rim : 0);
        const flip = e.dir < 0, x = Math.round(e.cx) - (flip ? f.reg.w - f.ax : f.ax);
        if (e.state === 'enter' && ((tick >> 1) & 1)) continue;          // stepping out of the door: flickers in
        r.sprite(f.reg, x, A.FLOOR - f.ay, LAYER.ACTORS, 135, flip, 0xffffff, e.flashT > T.flash_f - 2 ? 1 : 0);
      }
      // ---- the end: the three small animals of light, then the Reflection
      if (K.mode === MODE.RELEASE || K.mode === MODE.CLEAR || K.mode === MODE.REFLECT || K.mode === MODE.DONE) {
        for (let i = 0; i < 3; i++) {
          const f = light(SEG[i], ((tick + i * 20) >> 5) & 1);
          r.sprite(f.reg, T.p3.seg_x[SEG[i]] - f.ax, A.FLOOR - f.ay, LAYER.ACTORS, 150);
        }
      }
      if (K.mode === MODE.REFLECT && player) {
        const since = K.mt - T.reflect_rise_f, swing = since > 0 ? since % T.reflect_swing_f : -1;
        const t = swing < 0 ? 0 : swing < 6 ? 6 : swing < 12 ? 12 : swing < 20 ? 20 : swing < 30 ? 30 : 0;
        const f = soul('reflection', t === 0 ? 'idle' : 'atk3', t, 0);
        const px = player.x + player.w / 2, flip = true, x = Math.round(px + 34) - (flip ? f.reg.w - f.ax : f.ax);
        const rise = Math.round((1 - K.reflect01) * 30);
        r.sprite(f.reg, x, A.FLOOR - f.ay + rise, LAYER.ACTORS, 150, flip);
        r.light(px + 34, A.FLOOR - 16, 12, 48, RAMPS['hero.soul_cyan'][2], 0.5 * K.reflect01, 0, false);
      }
    },

    /** screen-space: the clear light and a minimal health bar (the HUD owner may draw its own from knot.bar()) */
    hud(K, ui, tick, o = {}) {
      if (K.mode === MODE.RELEASE) { const lv = Math.min(16, Math.floor((K.mt / T.unknot_f) * 10)); if (lv > 0) ui.dither?.(0, 0, 640, 360, lv); }
      if (K.clear01 > 0) renderer.hud.rect(0, 0, 640, 360, 0xffffff);
      if (o.bar !== false) {
        const b = K.bar();
        if (b.visible && K.mode !== MODE.INTRO) {
          ui.panel?.(160, 336, 320, 14, 'ink');
          ui.bar?.(168, 341, 304, 4, b.hp, b.maxHp, { fill: 'ui.hp_red' });
          for (const m of b.marks) renderer.hud.rect(168 + Math.round(304 * m), 340, 1, 6, 0xc9c3d4);
          ui.text?.(b.name, 320, 326, { align: 'center', font: 'small' });
        }
      }
      void tick;
    },
    info: () => ({ frames: P1.size + RINGS.size + SOULS.size + LIGHTS.size }),
  };
  return view;
}

/** a 1-2 px Wrath line on the back plane, in front of the wall (behind the actors) */
function spokeLine(r, x0, y0, x1, y1, col) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  for (let i = 0; i <= n; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    r.rect(x, y, 2, 1, LAYER.BACK, 245, col, MAT.ACTOR_EMISSIVE, 0.25, 3);
  }
}
