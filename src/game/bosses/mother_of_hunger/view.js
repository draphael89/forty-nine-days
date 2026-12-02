// Mother of Hunger: drawing (sprites, overlays, lights) through the renderer. Owner: PRETA BOSS builder (R5).
// No DOM use; the only renderer calls are atlas.add (at creation), sprite, rect and light. draw() and
// lights() allocate nothing: every frame variant is painted and uploaded when the view is made.
//
//   const view = createMotherView(renderer, { seed });   // paints + uploads every frame (room load)
//   per frame: view.lights(renderer, boss, tick); view.draw(renderer, boss, alpha, tick)
//
// Wrath magenta shows ONLY in the rim variants of a part whose `rim` flag the brain sets during a wind-up or
// a live strike, on the floor bulge of a jaw winding up, and on the belly's cracks during the Furnace Arc's
// wind-up (LOCK 2.4). Pulse every 4 ticks unless steady telegraphs are on (accessibility).

import { LAYER } from '../../../engine/render/layers.js';
import { MAT } from '../../../engine/art/materials.js';
import { withRim, withDissolve } from '../../enemies/art/paint.js';
import { lanternBuf, LANTERN } from '../../art/preta/pieces.js';
import { paintHead, paintHand, paintBell, paintCoin, paintMote, paintEmber, paintJaw, paintRooster, paintSmall, paintGrain, bellyOverlay, HEAD_POSES, HAND_POSES, C } from './art.js';
import { ARENA, TUNING, MOTHER_DATA } from './data.js';

const A = ARENA, T = TUNING;
const DSTEPS = 6;
/** the dissolve's pearl rows at a gentle glow: at the enemy kit's emissive they bloomed past the palette to #ffffff (LOCK 3.5) */
function softDissolve(buf) { for (let i = 0; i < buf.w * buf.h; i++) if (buf.color[i * 4 + 3] && buf.data[i * 4 + 1] > 46) buf.data[i * 4 + 1] = 46; return buf; }
const BELLY_LIGHT = 0xea5a10;        // DESIGN_LOCK realms.preta.lights mother_belly
const LANTERN_LIGHT = 0xffac68;      // as the preta runtime's lanterns
const EYE_LIGHT = 0xf2662b;
const HEAD_W = MOTHER_DATA.size_px.head[0], HAND_W = MOTHER_DATA.size_px.hands[0];

/** @param {any} renderer @param {{ seed?: number }} [o] */
export function createMotherView(renderer, o = {}) {
  const seed = (o.seed ?? 7) >>> 0;
  const add = (key, buf) => (renderer ? renderer.atlas.add(`mother|${key}`, buf, 'static') : { w: buf.w, h: buf.h, buf });
  /** pose -> [plain, rimA, rimB, ...dissolve 1..6] regions */
  const head = {}, hand = {};
  const pearl = C.pearl[0];
  for (const p of HEAD_POSES) {
    const f = paintHead(p);
    const regs = [add(`head|${p}`, f.buf), add(`head|${p}|rimA`, withRim(f, 1)), add(`head|${p}|rimB`, withRim(f, 0))];
    for (let k = 1; k <= DSTEPS; k++) regs.push(add(`head|${p}|d${k}`, softDissolve(withDissolve(f.buf, k / DSTEPS, seed ^ 0x51, pearl))));
    head[p] = { regs, ox: f.ox, oy: f.oy, w: f.w };
  }
  for (const p of HAND_POSES) {
    const f = paintHand(p);
    const regs = [add(`hand|${p}`, f.buf), add(`hand|${p}|rimA`, withRim(f, 1)), add(`hand|${p}|rimB`, withRim(f, 0))];
    for (let k = 1; k <= DSTEPS; k++) regs.push(add(`hand|${p}|d${k}`, softDissolve(withDissolve(f.buf, k / DSTEPS, seed ^ 0x77, pearl))));
    hand[p] = { regs, ox: f.ox, oy: f.oy, w: f.w };
  }
  const bell = paintBell(), bellR = [add('bell', bell.buf), add('bell|rimA', withRim(bell, 1)), add('bell|rimB', withRim(bell, 0))];
  const jaw = paintJaw(), jawR = [add('jaw', jaw.buf), add('jaw|rimA', withRim(jaw, 1)), add('jaw|rimB', withRim(jaw, 0))];
  const coinR = [add('coin0', paintCoin(0)), add('coin1', paintCoin(1))];
  const moteR = [add('mote0', paintMote(0)), add('mote1', paintMote(1))];
  const emberR = [add('ember0', paintEmber(0)), add('ember1', paintEmber(1)), add('burn0', paintEmber(2)), add('burn1', paintEmber(3))];
  const roosterR = [add('rooster0', paintRooster(0).buf), add('rooster1', paintRooster(1).buf)];
  const smallF = { kneel: paintSmall('kneel'), reach: paintSmall('reach'), eat: paintSmall('eat') };
  const smallR = { kneel: add('small|kneel', smallF.kneel.buf), reach: add('small|reach', smallF.reach.buf), eat: add('small|eat', smallF.eat.buf) };
  const smallD = []; for (let k = 1; k <= DSTEPS; k++) smallD.push(add(`small|d${k}`, softDissolve(withDissolve(smallF.eat.buf, k / DSTEPS, seed ^ 0x99, pearl))));
  const grainR = add('grain', paintGrain());
  const cracks = bellyOverlay(A.BELLY, o.bellySeed ?? seed, 'cracks'), wrath = bellyOverlay(A.BELLY, o.bellySeed ?? seed, 'wrath');
  const cracksR = add('belly|cracks', cracks.buf), wrathR = add('belly|wrath', wrath.buf);
  const lanR = add('lantern|big', lanternBuf('big'));
  const LH = LANTERN.big;

  const rimKey = (on, tick, steady) => (on ? (steady || ((tick >> 2) & 1) === 0 ? 1 : 2) : 0);
  const dKey = (boss) => (boss.mode === 'defeat' && boss.dissolve > 0 ? 2 + Math.max(1, Math.min(DSTEPS, Math.ceil(boss.dissolve * DSTEPS))) : -1);

  function part(r, P, set, boss, tick, z, flipDefault) {
    const s = set[P.pose] ?? set[Object.keys(set)[0]];
    const dk = dKey(boss);
    const idx = dk >= 0 ? dk : rimKey(P.rim, tick, boss.steadyTelegraphs);
    const reg = s.regs[idx];
    const flip = flipDefault ? P.facing < 0 : P.facing > 0;
    // a struck part shudders 1 px; a part being hit flashes (2 f white, then the pale tint)
    const jx = P.slump > 0 ? ((P.slump & 2) ? 1 : -1) : 0;
    const fa = P.flashT > 6 ? 1 : P.flashT > 0 ? 0.55 * (P.flashT / 6) : 0;
    const x = Math.round(P.x) - s.ox + jx, y = Math.round(P.y) - s.oy;
    r.sprite(reg, x, y, LAYER.ACTORS, z, flip, P.flashT > 6 ? 0xffffff : C.bone[4], fa);
  }

  const view = {
    /** per frame: the belly's breath, her eyes, the gorgeable lanterns, embers, the rooster and the freed preta */
    lights(r, boss, tick) {
      const B = A.BELLY, k = boss.bellyK;
      if (k > 0.03) {
        r.light(B.cx - 40, 236, 40, 250, BELLY_LIGHT, 0.42 * k, 0.04, false);
        r.light(B.cx + 60, 210, 36, 170, BELLY_LIGHT, 0.28 * k, 0.05, false);
      }
      if (boss.mode !== 'gone' && boss.eyesK > 0.6 && boss.mode !== 'defeat') {
        const H = boss.head, ex = H.facing < 0 ? H.x + 33 : H.x + HEAD_W - 33;
        r.light(Math.round(ex), Math.round(H.y + 45), 20, 56, EYE_LIGHT, 0.9 * boss.eyesK, 0.06, false);
      }
      for (let i = 0; i < A.LANTERNS.length; i++) if (boss.lanterns[i]) {
        const [lx, ly] = A.LANTERNS[i];
        r.light(lx, ly + LH[1] + 4, 34, 120, LANTERN_LIGHT, 1.05 * Math.max(0.12, boss.lightK), 0.07, i === 0);
      }
      const E = boss.ember;
      for (let i = 0; i < E.live.length; i++) if (E.live[i]) r.light(Math.round(E.x[i]), Math.round(E.y[i]) - 4, 14, E.burn[i] > 0 ? 44 : 32, 0xf2662b, 0.8, 0.2, false);
      if (boss.rooster.live) r.light(Math.round(boss.rooster.x), Math.round(boss.rooster.y), 20, 70, 0xd29458, 0.9, 0.05, false);
      if (boss.small.live) r.light(boss.small.x, boss.small.y - 14, 18, 64, 0xd8c8a0, 0.45 * Math.max(0, 1 - Math.max(0, boss.st - T.defeat.fade_f) / (T.defeat.end_f - T.defeat.fade_f)), 0.03, false);
      void tick;
    },

    /** per frame, between the room chunks and the hero */
    draw(r, boss, alpha, tick) {
      const steady = boss.steadyTelegraphs;
      // the belly's crack overlay breathes (its emissive rides the light); the Furnace Arc's tell turns them wrath
      if (boss.mode !== 'gone') r.sprite(cracksR, cracks.x, cracks.y, LAYER.BACK, 220, false, 0xffffff, 0, 0xffffff, Math.max(0, Math.min(0.35, (boss.bellyK - 0.6) * 0.35)));
      if (boss.bellyWrath > 0 && (steady || ((tick >> 2) & 1) === 0)) r.sprite(wrathR, wrath.x, wrath.y, LAYER.BACK, 221);
      // the gorgeable lanterns on short cords from the roof
      for (let i = 0; i < A.LANTERNS.length; i++) {
        if (!boss.lanterns[i]) continue;
        const [lx, ly] = A.LANTERNS[i], sway = Math.round(Math.sin((tick + i * 37) * 0.03) * 1.2);
        r.rect(lx, 0, 1, ly, LAYER.PLAY, 140, C.soot[2], MAT.ROPE, 0, 2);
        r.sprite(lanR, lx - LH[0] + sway, ly, LAYER.PLAY, 150);
      }
      // the offering bell: hanging on its chain, carried, falling, lying
      if (boss.bell !== 'gone') {
        const bx = Math.round(boss.bellX - bell.w / 2), sway = boss.bell === 'hang' ? Math.round(Math.sin(tick * 0.021) * 1.5) : 0;
        if (boss.bell === 'hang') for (let y = 0; y < A.BELL.y + 4; y += 3) r.rect(A.BELL.x + Math.round(sway * y / A.BELL.y), y, 1, 2, LAYER.PLAY, 141, (y / 3) & 1 ? C.iron[1] : C.iron[2], MAT.FIXTURE, 0, 2);
        const live = boss.bellLive || (boss.atk === 'bell_drop' && boss.mode === 'windup');
        r.sprite(bellR[rimKey(live, tick, steady)], bx + sway, Math.round(boss.bellY) - 2, LAYER.ACTORS, 80);
      }
      // floor shadows of what is about to fall (a dark band on the floor's lip that grows through the wind-up)
      if (boss.shadowW > 0) {
        const w = Math.round(boss.shadowW), x = Math.round(boss.shadowX - w / 2);
        r.rect(x, A.FLOOR - 1, w, 3, LAYER.FRONT, 20, C.soot[0], MAT.FG_SILHOUETTE, 0, 0);
        r.rect(x + Math.round(w * 0.2), A.FLOOR - 2, Math.round(w * 0.6), 1, LAYER.FRONT, 21, C.soot[1], MAT.FG_SILHOUETTE, 0, 0);
      }
      // starving jaws: the floor bulges (their wind-up, rimmed), then the jaw rises from behind the floor's edge
      const J = boss.jaw;
      for (let i = 0; i < J.live.length; i++) {
        if (!J.live[i]) continue;
        const t = J.t[i], x = Math.round(J.x[i]);
        if (t < 0) {
          const u = Math.max(0, Math.min(1, 1 + t / 30)), h = 1 + Math.round(u * 3), w = 18 + Math.round(u * 16);
          r.rect(x - w / 2, A.FLOOR - h, w, h, LAYER.FRONT, 30, C.soot[3], MAT.STONE, 0, 4);
          if (steady || ((tick >> 2) & 1) === 0) r.rect(x - w / 2, A.FLOOR - h - 1, w, 1, LAYER.FRONT, 31, C.wrath[2], MAT.ACTOR_EMISSIVE, 0.7, 4);
          for (let k = -2; k <= 2; k++) r.rect(x + k * 5, A.FLOOR - h - 1 - ((k + i + (tick >> 3)) & 1), 1, 1, LAYER.FRONT, 32, C.soot[1], MAT.STONE, 0, 4);
        } else {
          const lift = boss.jawLift(i);
          r.sprite(jawR[rimKey(lift > 0.3, tick, steady)], x - jaw.w / 2, Math.round(A.FLOOR - (jaw.h - 4) * lift), LAYER.BACK, 230);
        }
      }
      // ground waves after the bell lands
      const Wv = boss.wave;
      for (let i = 0; i < 2; i++) if (Wv.live[i]) {
        const x = Math.round(Wv.x[i]);
        for (let k = -7; k <= 7; k++) { const h = Math.round(Math.max(0, T.bell.wave_h * Math.cos((k / 7) * Math.PI / 2))); if (h > 0) r.rect(x + k, A.FLOOR - h, 1, h, LAYER.FRONT, 40, k % 3 === 0 ? C.soot[4] : C.soot[3], MAT.STONE, 0, 4); }
        r.rect(x - 8, A.FLOOR - 2, 16, 2, LAYER.FRONT, 41, C.bone[1], MAT.EARTH, 0, 2);
      }
      // the hands, then the head in front of them
      if (boss.mode !== 'gone') {
        part(r, boss.handL, hand, boss, tick, 100, false);
        part(r, boss.handR, hand, boss, tick, 101, false);
        part(r, boss.head, head, boss, tick, 110, false);
      }
      // coins: the ceiling shimmers above each landing spot during the wind-up, then they fall
      const Cn = boss.coin;
      for (let i = 0; i < Cn.live.length; i++) {
        const st = Cn.live[i];
        if (st === 3 || st === 2) {
          const x = Math.round(Cn.spot[i]), ph = (tick + i * 5) & 15;
          if (ph < 10) r.rect(x - 1 + (ph >> 2) % 3, 14 + (ph & 3), 1, 1, LAYER.PLAY, 160, ph < 4 ? C.pearl[1] : C.pearl[0], MAT.ACTOR_EMISSIVE, 0.5, 2);
          r.rect(x - 2, 12, 5, 1, LAYER.PLAY, 159, C.rust[3], MAT.ACTOR_EMISSIVE, 0.3, 2);
          r.rect(x, 16 + ((tick + i * 11) % 40), 1, 1, LAYER.PLAY, 158, C.soot[4], MAT.EARTH, 0, 1);
        } else if (st === 1) r.sprite(coinR[(tick >> 2) & 1], Math.round(Cn.x[i]) - 3, Math.round(Cn.y[i]) - 3, LAYER.ACTORS, 120);
      }
      const M = boss.mote;
      for (let i = 0; i < M.live.length; i++) if (M.live[i]) r.sprite(moteR[((tick + i * 7) >> 4) & 1], Math.round(M.x[i]) - 2, Math.round(M.y[i]) - 2, LAYER.ACTORS, 90);
      const E = boss.ember;
      for (let i = 0; i < E.live.length; i++) if (E.live[i]) {
        if (E.burn[i] > 0) r.sprite(emberR[2 + ((tick >> 2) & 1)], Math.round(E.x[i]) - 6, A.FLOOR - 10, LAYER.ACTORS, 121);
        else r.sprite(emberR[(tick >> 2) & 1], Math.round(E.x[i]) - 3, Math.round(E.y[i]) - 3, LAYER.ACTORS, 122);
      }
      // the defeat: the brass rooster bursts out and away; the small preta kneels, eats the grain and lets go as light
      if (boss.rooster.live) r.sprite(roosterR[(boss.rooster.t >> 3) & 1], Math.round(boss.rooster.x) - 12, Math.round(boss.rooster.y) - 10, LAYER.ACTORS, 130);
      const S = boss.small;
      if (S.live) {
        const D = T.defeat, s = boss.st;
        const pose = s < D.grain_f + 20 ? 'kneel' : s < D.eat_f ? 'reach' : 'eat';
        const fade = s > D.fade_f ? Math.min(DSTEPS, Math.ceil(((s - D.fade_f) / (D.end_f - D.fade_f)) * DSTEPS)) : 0;
        r.sprite(fade > 0 ? smallD[fade - 1] : smallR[pose], S.x - 10, S.y - 26 + 2, LAYER.ACTORS, 131);
        if (S.grain >= 0 && s < D.eat_f + 10) {
          const gy = Math.min(A.FLOOR - 3, 40 + S.grain * 2.4);
          r.sprite(grainR, S.x + 10, Math.round(gy), LAYER.ACTORS, 132);
        }
      }
      void alpha; void HAND_W;
    },
    /** regions, for sheets and checks */
    regions: { head, hand, bellR, jawR, coinR, moteR, emberR, roosterR, smallR, grainR, cracksR, wrathR },
  };
  return view;
}
