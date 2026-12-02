// Linewright: the procedural rig and its clips. Owner: NARAKA enemy builder (R5). DOM-free, bake time.
//
// Reference: refs/locked/S6-naraka.png row 2 (crops #4 idle: ink-line cord coiled in the hand, the cleaver low;
// #5 wind-up: the arm thrown forward, the line snapped out from the hand, the cleaver held level at the hip;
// #6 attack: a deep forward stance, the cleaver driven down along the line). INDEX.md ruling: the sheet's wind-up
// rims the arm and the body edge as well as the line and blade; here only the throwing arm and the blade rim
// (LOCK 2.4: the LINE is the telegraph, the rim says which hand will cut). The anchor of the sheet is this figure
// at 42 px (DESIGN_LOCK size_px 28 x 42).
//
// Reading (WORLD_BIBLE §6.2 Kalasutta, §13 rule 7): a tradesman of the place, gaunt and masked, carrying the
// cord reel of its trade on its back. Impersonal machinery, no named being: an iron plate for a face, no horns.
//
// Palette (3 ramps + emissive, rule 7): naraka.ash (the grey gaunt body, the loincloth), hero.ferry_wood (the
// wooden reel, the straps: the brown the hero's pole is cut from, so the reel reads as the TARGET), naraka.moon_steel
// (the mask plate and the cleaver). Emissive: one dim molten slit in the mask (its weak point is the reel, its
// light is the eye; LOCK 2.4 one emissive point at rest).
//
// Reel cut (the weakness): every clip has a `_cut` twin painted with the reel smashed (a split half-disc and
// the bare hub); the behaviour asks for `<clip>_cut` once the reel is gone.

import { MAT } from '../../../../engine/art/materials.js';
import { RAMPS } from '../../../../engine/art/palette.js';
import { Fig, ik2, markRim, mixPose, D2R } from '../../art/paint.js';

const ASH = RAMPS['naraka.ash'], WOOD = RAMPS['hero.ferry_wood'], STEEL = RAMPS['naraka.moon_steel'], MOLT = RAMPS['naraka.molten'];
// the body sits on the three lighter ash steps so the figure stands a band off an iron wall (R4 critic finding 6)
const SKIN = Object.freeze([ASH[1], ASH[2], ASH[3], ASH[4]]);

export const TAG = Object.freeze({ BODY: 1, LEGN: 2, LEGF: 3, ARMN: 4, ARMF: 5, HEAD: 6, MASK: 7, REEL: 8, DRUM: 9, STRAP: 10, CLOTH: 11, BLADE: 12, CORD: 13, EYE: 14 });
/** the wind-up rims the arms (the far one holds the line, the near one the cleaver) and the cleaver: never the body */
export const RIM_TAGS = new Set([TAG.ARMN, TAG.ARMF, TAG.BLADE]);
export const RIM_INNER = null;
const SEP_FRONT = new Set([TAG.ARMN, TAG.LEGN, TAG.STRAP, TAG.CLOTH, TAG.BLADE, TAG.MASK]), SEP_SKIP = new Set([TAG.EYE, TAG.CORD]);
export const CANVAS = Object.freeze({ w: 88, h: 64, ax: 40, ay: 58 });
const L = Object.freeze({ thigh: 8.2, shin: 8.6, upper: 7.6, fore: 7.4, spine: 14 });

/**
 * @typedef {Object} LinePose
 * @property {[number, number]} hip pelvis @property {number} lean deg, + = forward
 * @property {[number, number]} fn near foot @property {[number, number]} ff far foot
 * @property {[number, number]} hn near hand (from the shoulder) @property {[number, number]} hf far hand
 * @property {number} head deg, + = looking down @property {number} blade cleaver angle deg (0 = edge forward, 90 = edge down)
 * @property {number} [coil] 0..1 cord coil in the far hand @property {number} [eye] 0..1 slit glow @property {number} [sag] 0..1 collapse
 * @property {number} [reelTilt] deg
 */

/** @param {LinePose} p @param {{ reel?: boolean }} [o] */
export function paintLinewright(p, o = {}) {
  const reel = o.reel !== false;
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = ASH[0]; fig.outlineOf.set(TAG.REEL, WOOD[0]); fig.outlineOf.set(TAG.DRUM, WOOD[0]); fig.outlineOf.set(TAG.STRAP, WOOD[0]);
  const la = p.lean * D2R, ux = Math.sin(la), uy = -Math.cos(la), fx = Math.cos(la), fy = Math.sin(la);
  const [rx, ry] = p.hip;
  const at = (u, f) => [rx + ux * u + fx * f, ry + uy * u + fy * f];
  const tmp = [0, 0, 0, 0];
  const body = { ramp: SKIN, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_SKIN, h: 6, tag: TAG.BODY };
  const far = { ramp: SKIN, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_SKIN, h: 3, tag: TAG.LEGF, far: true };
  const SH = at(L.spine - 1.5, 1.2), SHf = at(L.spine - 2, 3.4), NK = at(L.spine + 0.8, 2.2);

  const leg = (H, foot, isFar) => {
    ik2(H[0], H[1], foot[0], foot[1] - 1.2, L.thigh, L.shin, 1, tmp);
    const s = isFar ? far : { ...body, tag: TAG.LEGN, h: 7 };
    fig.limb(H[0], H[1], tmp[0], tmp[1], 2.0, 1.5, s);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.5, 1.15, s);
    fig.limb(tmp[2] - 0.6, tmp[3] + 0.4, tmp[2] + 2.8, tmp[3] + 0.6, 1.1, 0.9, { ...s, base: s.base - 1 });     // a bare foot
  };
  const arm = (S, hand, isFar) => {
    ik2(S[0], S[1], S[0] + hand[0], S[1] + hand[1], L.upper, L.fore, -1, tmp);
    const s = isFar ? { ...far, tag: TAG.ARMF } : { ...body, tag: TAG.ARMN, h: 9 };
    fig.limb(S[0], S[1], tmp[0], tmp[1], 1.55, 1.25, s);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.25, 1.05, s);
    fig.ball(tmp[2], tmp[3], 1.5, 1.4, { ...s, base: s.base });                   // a knotted fist
    return [tmp[2], tmp[3]];
  };

  // far side: leg, arm (with the cord coil), the drum behind the reel
  leg([rx - 1, ry], p.ff, true);
  const handF = arm(SHf, p.hf, true);
  if (reel) {
    const RC = at(L.spine - 3.5, -6.2), tilt = (p.reelTilt ?? 0) * D2R;
    // the cord drum: a dark cylinder poking out past the reel's rim (S6 #4: the coils show to its right)
    fig.ball(RC[0] + 3.2, RC[1] - 0.4, 4.6, 6.2, { ramp: WOOD, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR, h: 4, tag: TAG.DRUM }, tilt / D2R, (u, v) => (Math.abs(((v + 1) * 4.5) % 1.5) < 0.45 ? WOOD[0] : undefined));
  }

  // torso: a gaunt barrel leaning forward, ribs one step darker
  fig.limb(rx, ry - 1, NK[0], NK[1] + 1, 3.6, 3.2, { ...body, h: 6 });
  for (let k = 0; k < 3; k++) { const a = at(L.spine - 5 - k * 2.2, 2.8), b = at(L.spine - 5.6 - k * 2.2, 4.2); fig.line(a[0], a[1], b[0], b[1], SKIN[1], { mat: MAT.ACTOR_SKIN, tag: TAG.BODY }, 8); }
  // the loincloth: an ash rag from the hips to the knees, ragged hem (S6 #4)
  const C0 = at(1.5, -3.2), C1 = at(1.2, 4.2);
  const hemY = Math.max(C0[1], C1[1]) + 7.5 - (p.sag ?? 0) * 3;
  fig.poly([[C0[0] - 0.5, C0[1]], [C1[0] + 0.5, C1[1]], [C1[0] + 1.4, hemY], [C0[0] - 1.2, hemY + 0.5]], { ramp: ASH, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_CLOTH, h: 8, tag: TAG.CLOTH },
    (x, y, u, v) => (v > 0.82 && ((Math.floor(x) * 7 + 3) % 5) < 2 ? -1 : u < 0.25 ? -1 : v < 0.18 ? 1 : 0), 0.3);

  // the near leg over the cloth
  leg([rx + 1, ry], p.fn, false);

  if (reel) {
    // the reel on its back: a wooden disc with a lighter rim, a spoke cross and an iron hub (S6 #4: the big round shape)
    const RC = at(L.spine - 3.5, -6.2), R = 7.4;
    const reelS = { ramp: WOOD, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR, h: 9, tag: TAG.REEL };
    fig.ball(RC[0], RC[1], R * 0.78, R, reelS, p.reelTilt ?? 0, (u, v, q) => {
      if (q > 0.86) return WOOD[3];                                                // the lit rim
      if (q > 0.74) return WOOD[1];
      if (Math.abs(u) < 0.13 || Math.abs(v) < 0.13) return WOOD[1];                // spokes
      if (q < 0.2) return STEEL[3];                                                // the hub
      return undefined;
    });
  } else {
    // smashed: half the disc hangs off the strap, the hub bare
    const RC = at(L.spine - 3.5, -6.2), R = 7.4;
    fig.ball(RC[0] - 1, RC[1] + 2.5, R * 0.6, R * 0.55, { ramp: WOOD, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR, h: 8, tag: TAG.REEL }, 28, (u, v) => (u > 0.15 + v * 0.3 ? -1 : v > 0.55 ? WOOD[0] : undefined));
    fig.ball(RC[0] + 1, RC[1], 1.6, 1.6, { ramp: STEEL, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_METAL, h: 9, tag: TAG.REEL });
    for (const [dx, dy] of [[3, 1], [4, -2], [2, -4]]) fig.dot(RC[0] + dx, RC[1] + dy, WOOD[3], { mat: MAT.ACTOR, tag: TAG.REEL }, 9);   // splinters
  }
  // straps over the shoulder and across the chest
  const strap = { ramp: WOOD, base: 0, lo: 0, hi: 1, mat: MAT.ACTOR, h: 10, tag: TAG.STRAP, flat: true };
  { const a = at(L.spine - 0.5, -2), b = at(L.spine - 6, 3.6); fig.limb(a[0], a[1], b[0], b[1], 0.7, 0.7, strap); const c = at(2.5, -3.4), d = at(3, 3.4); fig.limb(c[0], c[1], d[0], d[1], 0.75, 0.75, { ...strap, base: 1 }); }

  // head: hunched forward under the reel; the mask is an iron plate with one slit (S6 #4: a flat face, no features)
  const hr = p.head * D2R, hc = Math.cos(hr), hs = Math.sin(hr);
  const HC = [NK[0] + 2.4, NK[1] - 2.6];
  const Hh = (x, y) => [HC[0] + x * hc - y * hs, HC[1] + x * hs + y * hc];
  const hd = Hh(-0.6, -0.4); fig.ball(hd[0], hd[1], 3.2, 3.6, { ...body, base: 1, tag: TAG.HEAD, h: 9 });
  const mask = { ramp: STEEL, base: 3, lo: 1, hi: 4, mat: MAT.ACTOR_METAL, h: 12, tag: TAG.MASK };
  fig.poly([Hh(0.4, -4.4), Hh(3.4, -4.0), Hh(3.9, 3.2), Hh(1.4, 4.4), Hh(0.2, 3.6)], mask, (x, y, u, v) => (u > 0.78 ? 1 : u < 0.22 ? -1 : v > 0.85 ? -1 : 0), 0.2);
  const eye = p.eye ?? 0.4;
  for (const k of [0, 1, 2]) { const e = Hh(2.0 + k * 0.7, -1.2); fig.dot(e[0], e[1], eye > 0.6 ? MOLT[4] : MOLT[3], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.EYE, e: 0.35 + eye * 0.45 }, 13); }

  // near arm, the cleaver in the near hand
  const handN = arm(SH, p.hn, false);
  const ba = p.blade * D2R, bc = Math.cos(ba), bs = Math.sin(ba);
  const B = (x, y) => [handN[0] + x * bc - y * bs, handN[1] + x * bs + y * bc];
  fig.limb(B(-1.6, 0)[0], B(-1.6, 0)[1], B(1.4, 0)[0], B(1.4, 0)[1], 0.8, 0.8, { ramp: WOOD, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR, h: 11, tag: TAG.BLADE, flat: true });
  fig.poly([B(1.2, -1.6), B(8.6, -1.6), B(9.2, 3.4), B(2.6, 3.4), B(1.2, 1.6)], { ramp: STEEL, base: 3, lo: 1, hi: 4, mat: MAT.ACTOR_METAL, h: 12, tag: TAG.BLADE },
    (x, y, u, v) => (v > 0.8 ? 1 : v < 0.2 ? -1 : 0), 0.15);

  // the cord: from the reel over the shoulder to the far hand, a coil hanging from it (idle)
  if (reel && (p.coil ?? 0) > 0) {
    const cs = { mat: MAT.ACTOR, tag: TAG.CORD, h: 5 };
    const r0 = at(L.spine - 2, -1);
    fig.line(r0[0], r0[1], handF[0], handF[1], ASH[0], cs, 5);
    const n = Math.round(9 * p.coil);
    for (let k = 0; k < n; k++) fig.dot(handF[0] + Math.sin(k * 0.9) * 2.2, handF[1] + 1 + k, ASH[0], cs, 5);
  }

  fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  return { fig, head: HC, hand: handN };
}

// ---- poses and clips ------------------------------------------------------------------------------------------

const BASE = Object.freeze({ hip: [0, -17], lean: 18, fn: [4.5, 0], ff: [-4.5, 0], hn: [4, 9.5], hf: [7.2, 6], head: 22, blade: 70, coil: 1, eye: 0.4, sag: 0, reelTilt: 0 });
const P = (o) => ({ ...BASE, ...o });
const IDLE_A = P({}), IDLE_B = P({ hip: [0, -16.6], lean: 20, head: 26, hn: [4.4, 10], hf: [7, 6.6], eye: 0.5 });
function walkPose(f) {
  // a hunched shuffle: short steps, the reel bobbing
  const ph = (f / 6) * Math.PI * 2, s = Math.sin(ph), c = Math.cos(ph);
  return P({ hip: [0, -17 + Math.abs(c) * 0.8], lean: 20 + s * 1.5, fn: [1 + s * 4.5, c > 0 ? -1.4 * c : 0], ff: [-1 - s * 4.5, c < 0 ? 1.4 * c : 0], hn: [3.6 - s * 1.5, 9.6], hf: [6.8 + s, 6.2], head: 24 - s, reelTilt: s * 4 });
}
const NOTICE = P({ lean: 10, head: 4, hn: [5, 8], hf: [9, 2], eye: 0.8, coil: 0.8 });
// measure: the cord arm thrown straight out (it holds the line), the cleaver level at the hip (S6 #5)
const MEAS_0 = P({ lean: 6, head: 8, hf: [3, -3], hn: [2.5, 8], blade: 0, fn: [6.5, 0], ff: [-6, 0], eye: 0.9, coil: 0.4 });
const MEAS_1 = P({ lean: 2, head: 2, hip: [-0.6, -16.6], hf: [13, -2.4], hn: [3.5, 7.5], blade: -4, fn: [8, 0], ff: [-7, 0], eye: 1, coil: 0 });
const MEAS_2 = P({ ...MEAS_1, hf: [13.6, -2.8], hn: [3.8, 7.2], head: 0 });
// the cut: the cleaver comes over and down along the line (S6 #6: deep stance, blade to the ground in front)
const CUT_0 = P({ lean: 8, head: 6, hn: [3, -7], blade: -110, hf: [10, 0], fn: [8, 0], ff: [-7, 0], eye: 1, coil: 0 });
const CUT_1 = P({ lean: 34, head: 26, hip: [1, -14], hn: [12, 4], blade: 40, hf: [6, 6], fn: [10, 0], ff: [-8, 0], eye: 1, coil: 0 });
const CUT_2 = P({ lean: 40, head: 30, hip: [1.4, -13.4], hn: [13, 9.5], blade: 62, hf: [5, 7], fn: [10.5, 0], ff: [-8.5, 0], eye: 0.8, coil: 0 });
const HURT_0 = P({ lean: -6, head: -16, hip: [-1.2, -17], hn: [-2, 9], hf: [3, 7], eye: 0.2 });
const HURT_1 = P({ lean: 6, head: 6, hip: [-0.6, -17], hn: [2, 9.5], hf: [5, 6.5], eye: 0.3 });
const STAG_A = P({ lean: 32, head: 40, hip: [0, -14.5], fn: [5, 0], ff: [-5, 0], hn: [4, 12], hf: [6, 10], eye: 0.15, reelTilt: -8 });
const STAG_B = P({ ...STAG_A, lean: 28, head: 34, hip: [0.4, -15], reelTilt: 6 });
const D_1 = P({ lean: -8, head: -20, hip: [-1.5, -16.5], hn: [-3, 8], hf: [2, 6], eye: 0.2, coil: 0 });
const D_2 = P({ lean: 20, head: 30, hip: [-0.5, -11], fn: [6, 0], ff: [-3, 0], hn: [5, 10], hf: [8, 9], eye: 0.1, coil: 0, reelTilt: -10 });
const D_3 = P({ lean: 46, head: 44, hip: [0.5, -8], fn: [7, 0], ff: [-2, 0], hn: [9, 8], hf: [11, 7], eye: 0, coil: 0, sag: 0.6, reelTilt: -20 });
const D_4 = P({ lean: 66, head: 54, hip: [1, -6], fn: [6, 0], ff: [-3, 0], hn: [13, 6], hf: [14, 6], eye: 0, coil: 0, sag: 1, reelTilt: -30 });

const CLIPS0 = {
  idle: { loop: true, frames: [{ pose: IDLE_A, ticks: 28 }, { pose: mixPose(IDLE_A, IDLE_B, 0.5), ticks: 10 }, { pose: IDLE_B, ticks: 28 }, { pose: mixPose(IDLE_B, IDLE_A, 0.5), ticks: 10 }] },
  walk: { loop: true, frames: [0, 1, 2, 3, 4, 5].map((f) => ({ pose: walkPose(f), ticks: 8 })) },
  notice: { span: true, frames: [{ pose: mixPose(IDLE_A, NOTICE, 0.6), w: 4 }, { pose: NOTICE, w: 10 }] },
  // the measure: settle, throw (the line snaps on the throw), hold the line taut
  windup: { span: true, frames: [{ pose: MEAS_0, w: 4, rim: true }, { pose: mixPose(MEAS_0, MEAS_1, 0.6), w: 2, rim: true }, { pose: MEAS_1, w: 10, rim: true }, { pose: MEAS_2, w: 10, rim: true }, { pose: MEAS_1, w: 10, rim: true }] },
  cut: { span: true, frames: [{ pose: CUT_0, w: 3, rim: true }, { pose: CUT_1, w: 2, rim: true }, { pose: CUT_2, w: 4, rim: true }, { pose: mixPose(CUT_2, IDLE_A, 0.4), w: 4 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 4 }, { pose: mixPose(HURT_0, HURT_1, 0.6), w: 4 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: mixPose(STAG_A, STAG_B, 0.5), ticks: 8 }, { pose: STAG_B, ticks: 12 }, { pose: mixPose(STAG_B, STAG_A, 0.5), ticks: 8 }] },
  death: { span: true, frames: [{ pose: D_1, w: 6 }, { pose: D_2, w: 10 }, { pose: D_3, w: 10 }, { pose: D_4, w: 36 }] },
};
/** every clip twice: with the reel, and `<clip>_cut` with the reel smashed (the frame painter reads f.reel) */
export const CLIPS = {};
for (const [name, c] of Object.entries(CLIPS0)) {
  CLIPS[name] = c;
  CLIPS[name + '_cut'] = { ...c, frames: c.frames.map((f) => ({ ...f, pose: { ...f.pose, coil: 0 }, reel: false })) };
}
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

const REF = { ref: 'refs/locked/S6-naraka.png', refRects: { idle: [210, 622, 379, 550], windup: [840, 631, 859, 541], attack: [1688, 656, 629, 516] } };
export const LINEWRIGHT_ART = Object.freeze({
  type: 'linewright', paint: (pose, f) => paintLinewright(pose, { reel: f?.reel !== false }), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER, ...REF,
  strips: { idle: ['idle', [0, 2]], windup: ['windup', [0, 2, 3]], attack: ['cut', [0, 1, 2]], hurt: ['hurt', [0, 2]], death: ['death', [0, 1, 2, 3]], cut: ['idle_cut', [0, 2]] },
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 2, 'rimA'], attack: ['cut', 2, 'rimA'] },
});
