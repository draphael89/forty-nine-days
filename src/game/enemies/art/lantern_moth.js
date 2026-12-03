// Lantern Moth: the procedural rig and its clips. Owner: ENEMY builder (R4). DOM-free, bake time.
//
// Reference: refs/locked/S6-preta.png row 2 (crops #4 idle hover, #5 wind-up with folded wings and
// the wrath rim, #11 the ignite dive; #6-#10 are the burning paper of the dive). INDEX.md rulings:
// the idle moth's soft orange halo is NOT painted (it is the moth's own real light, radius 40,
// added by the system); wings are torn lantern paper on thin ribs.
// No hurt or death reference exists for the moth: both are the builder's (crumple, then burn away).
//
// A moth made of lantern paper, drawn to every light and burning for it (respect rules: a
// suffering thing, not a monster): torn wings, holes, a small dark body.
//
// Palette (3 ramps + emissive): preta.lantern_vermilion (paper, lit from inside), preta.incense_smoke
// (body and the wing base: R9 change 4's cool accent; it was rust copper), preta.bone_ochre (ribs, the pale rim). Pivot = the body centre (a flyer has no feet).

import { MAT } from '../../../engine/art/materials.js';
import { Fig, rampOf, markRim, mixPose, D2R } from './paint.js';
import { litRim } from './props.js';

const EMB = rampOf('preta.lantern_vermilion'), SMOKE = rampOf('preta.incense_smoke'), BONE = rampOf('preta.bone_ochre');

export const TAG = Object.freeze({ WING_F: 1, WING_N: 2, BODY: 3, RIB: 4, FLAME: 5 });
/** the whole moth rims: "wings fold, its own light doubles, wrath rim" (DESIGN_LOCK) */
export const RIM_TAGS = new Set([TAG.WING_F, TAG.WING_N, TAG.BODY, TAG.RIB, TAG.FLAME]);
export const CANVAS = Object.freeze({ w: 56, h: 52, ax: 28, ay: 26 });

/** wing outlines in wing space: x out from the shoulder, y up negative; [x, y] */
// R4-fix (characters critic 14, S6 #4): the trailing edges are TORN (2 px notches, it had 1 px ripples)
// R9 change 4: torn deeper (3-4 px notches) to hooked points, so at 1x the wing is a ragged moth's, never a round lantern
const UPPER = [[0, 0.8], [0.6, -1.6], [4.4, -7.4], [9.2, -11.2], [12.2, -12.0], [10.6, -8.6], [7.4, -6.6], [12.0, -5.4], [7.6, -3.6], [10.8, -0.8], [6.6, -1.0], [6.2, 1.2], [3.0, 1.6]];
const LOWER = [[0, -0.4], [3.4, 0.4], [6.6, 1.8], [8.8, 4.2], [5.2, 4.0], [7.6, 8.4], [4.0, 5.6], [3.6, 9.4], [1.8, 5.6], [0.6, 7.4], [0.4, 3.2]];
const HOLES_U = [[6.2, -5.4], [8.2, -3.6]], HOLES_L = [[5.2, 3.6]];

/**
 * @typedef {Object} MothPose
 * @property {number} flap -1 (wings down) .. 1 (wings up) @property {number} fold 0..1 wings pressed together overhead
 * @property {number} glow 0..1.5 lantern brightness @property {number} tilt body tilt deg (0 = head up, 90 = head toward +x)
 * @property {number} [dive] 0 | 1 wings swept back along the body @property {number} [burn] 0..1 wings burnt away
 * @property {number} [crumple] 0..1 @property {number} [bob] px @property {number} [stretch] px the dive stretches along its line
 */

/** one wing: rotate its outline about the shoulder by `ang` (deg, + = tip up), scale the span by `sq`, mirror by `side` */
function wing(fig, sx, sy, upper, side, ang, sq, far, glow, burn) {
  const pts = upper ? UPPER : LOWER, tag = far ? TAG.WING_F : TAG.WING_N;
  const c = Math.cos(-ang * D2R), s = Math.sin(-ang * D2R);
  const T = ([x, y]) => { const X = x * sq, rx = X * c - y * s, ry = X * s + y * c; return [sx + side * rx, sy + ry]; };
  const reachMax = (upper ? 13.5 : 9.5) * (0.5 + 0.5 * sq);
  const st = { ramp: EMB, base: 2, lo: 0, hi: 4, mat: MAT.PAPER, h: far ? 3 : upper ? 7 : 5, tag };
  fig.poly(pts.map(T), st, (x, y) => {
    const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy) / reachMax;
    if (burn > 0 && d > 1 - burn * 0.95) return -1;                              // burnt away from the tips inward
    if (burn > 0 && d > 1 - burn * 0.95 - 0.16) return { c: EMB[4], e: 1 };       // the burning edge
    // R9 change 4: the wing base is bone-white paper (bone ochre 4, barely emissive), not a glowing orange core: an
    // orange core with darker edges is exactly a lantern. The orange starts further out.
    if (d < 0.26 && burn < 0.3) return { c: far ? BONE[3] : BONE[4], e: 0.08 };
    // paper lit from the body outward: bright core, deep red rim
    let i = d < 0.42 ? 4 : d < 0.62 ? 3 : d < 0.84 ? 2 : 1;
    if (far) i = Math.max(1, i - 1);
    if (!upper && i > 1) i--;
    if (glow < 0.5) i = Math.max(1, i - 1);
    if (glow > 1.2 && i < 4) i++;
    const e = (i === 4 ? 0.95 : i === 3 ? 0.6 : i === 2 ? 0.22 : 0.05) * Math.min(1.3, glow);
    return { c: EMB[i], e: Math.min(1, e) };
  }, 0.2);
  // one thin bamboo rib along the leading edge of each upper wing
  if (upper && burn < 0.6) {
    const rib = far ? BONE[1] : BONE[2], ribS = { mat: MAT.ACTOR, tag: TAG.RIB };
    const R = [[0.6, -0.6], [2.2, -2.6], [5.6, -6.6], [9.4, -9.0]].map(T);
    for (let k = 0; k + 1 < R.length; k++) {
      const n = Math.ceil(Math.hypot(R[k + 1][0] - R[k][0], R[k + 1][1] - R[k][1]) * 1.5);
      for (let j = 0; j <= n; j++) { const x = R[k][0] + (R[k + 1][0] - R[k][0]) * j / n, y = R[k][1] + (R[k + 1][1] - R[k][1]) * j / n; if (fig.tagAt(x, y) === tag) fig.dot(x, y, rib, ribS, far ? 3 : 7); }
    }
    // torn holes
    if (sq > 0.6 && !far) for (const hpt of HOLES_U) { const q = T(hpt); if (fig.tagAt(q[0], q[1]) === tag) fig.clear(Math.floor(fig.ax + q[0]), Math.floor(fig.ay + q[1])); }
  }
}

/** @param {MothPose} p */
export function paintLanternMoth(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = EMB[0];                                              // R9 change 4: rust left the moth (its body is smoke now)
  const bob = p.bob ?? 0, fold = p.fold ?? 0, dive = p.dive ?? 0, burn = p.burn ?? 0, cr = p.crumple ?? 0, glow = p.glow ?? 1, st = p.stretch ?? 0;
  const tilt = (p.tilt ?? 0) * D2R, tc = Math.cos(tilt), ts = Math.sin(tilt);
  const bx = (u, v) => [u * ts + v * tc, bob - u * tc + v * ts];   // u along the body toward the head, v to its right
  const sh = bx(1.0, 0);
  if (dive > 0.5) {
    // side view: a fan of wings swept back behind the nose like a flame
    // R4-fix (motion critic 17): the dive stretches along its line (longer, narrower wings; a longer body)
    const sk = 1 + st * 0.09;
    wing(fig, sh[0], sh[1], true, -1, 44 + p.flap * 8 - st * 3, 0.8 * sk, true, glow, burn);
    wing(fig, sh[0], sh[1], false, -1, 62 + p.flap * 6 - st * 2, 1.15 * sk, false, glow, burn);
    wing(fig, sh[0], sh[1], true, -1, 8 + p.flap * 10, 1.0 * sk, false, glow, burn);
  } else {
    // three-quarter view: the near pair (left) large, the far pair narrower and a step darker
    const up = p.flap * 30 + fold * 34 - cr * 34, lo = -p.flap * 14 - fold * 18 + cr * 26;
    const sqN = (1 - fold * 0.25) * (1 - cr * 0.3), sqF = (0.72 - fold * 0.3) * (1 - cr * 0.3);
    wing(fig, sh[0], sh[1], false, 1, lo, sqF, true, glow, burn);
    wing(fig, sh[0], sh[1], true, 1, up + fold * 8, sqF, true, glow, burn);
    wing(fig, sh[0], sh[1], false, -1, lo, sqN, false, glow, burn);
    wing(fig, sh[0], sh[1], true, -1, up, sqN, false, glow, burn);
  }
  // body: a small dark segmented thing with a lit thorax
  // R9 change 4: on preta.incense_smoke (cool teal-grey), the moth's non-orange accent; it was rust copper, the street's own colour
  const a = bx(3.2 + st * 0.5, 0), b = bx(-4.6 - st * 0.5, 0);
  const bodyS = { ramp: SMOKE, base: 3, lo: 2, hi: 4, mat: MAT.ACTOR, h: 9, tag: TAG.BODY };
  fig.limb(a[0], a[1], b[0], b[1], 1.3, 0.8, bodyS);
  // R4-fix (characters critic 14): a 3 px thorax between the wing roots and two hanging legs, so the open-wing
  // frames are an insect seen from the side, not a symmetric butterfly
  const tx0 = bx(1.4, 0); fig.ball(tx0[0], tx0[1], 1.7, 1.9, { ...bodyS, base: 4, h: 10 });
  for (const u of [0.6, -0.8]) { const q = bx(u, 1.9), q2 = bx(u - 0.5, 2.9); fig.dot(q[0], q[1], SMOKE[2], bodyS, 8); fig.dot(q2[0], q2[1], SMOKE[2], bodyS, 8); }
  for (const u of [-1.6, -3.2]) { const q = bx(u, 0.3); fig.dot(q[0], q[1], SMOKE[1], bodyS, 9); }
  const th = bx(1.2, -0.2); fig.dot(th[0], th[1], glow > 0.4 ? EMB[4] : SMOKE[3], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.BODY, e: Math.min(1, glow) }, 10);
  // head and antennae
  const hd = bx(4.2 + st * 0.5, 0);
  fig.limb(hd[0], hd[1], hd[0], hd[1], 1.15, 1.15, { ...bodyS, base: 1 });
  for (const sgn of [-1, 1]) { const r1 = bx(5.8, sgn * 1.2), r2 = bx(7.0, sgn * 2.2); fig.dot(r1[0], r1[1], SMOKE[2], bodyS, 8); fig.dot(r2[0], r2[1], SMOKE[2], bodyS, 8); }

  fig.cleanup();
  fig.finishOutline();
  if (!p.noRim) litRim(fig);                                         // R9 change 4: the pale lit-side rim (props.js); a burnt scrap has none
  markRim(fig, RIM_TAGS);
  return { fig, head: [hd[0], hd[1]] };
}

// ---- poses and clips ------------------------------------------------------------------------------

const M = (o) => ({ flap: 0, fold: 0, glow: 1, tilt: 14, dive: 0, burn: 0, crumple: 0, bob: 0, ...o });
const FLAP = [1, 0.5, -0.2, -0.9, -0.3, 0.5];
const FOLD_1 = M({ flap: 0.8, fold: 0.5, glow: 1.2, tilt: 30 }), FOLD_2 = M({ flap: 1, fold: 1, glow: 1.5, tilt: 46 }), FOLD_3 = M({ flap: 1, fold: 0.9, glow: 1.5, tilt: 46, bob: -1 });
const DIVE_A = M({ flap: 0, dive: 1, tilt: 128, glow: 1.5, stretch: 2 }), DIVE_B = M({ flap: 1, dive: 1, tilt: 128, glow: 1.5, stretch: 2 });
// R4-fix (motion critic 17): the fold trembles (2-weight frames, 1 px bob, the body rocking) instead of holding
const FOLD_T1 = M({ flap: 1, fold: 1, glow: 1.5, tilt: 52, bob: 1 }), FOLD_T2 = M({ flap: 1, fold: 0.85, glow: 1.5, tilt: 40, bob: -1 });
const HURT_A = M({ flap: -0.6, crumple: 1, tilt: -24, glow: 0.4 }), HURT_B = M({ flap: 0.2, crumple: 0.5, tilt: -6, glow: 0.7 });

export const CLIPS = {
  idle: { loop: true, frames: FLAP.map((f, i) => ({ pose: M({ flap: f, bob: i === 3 ? 1 : i === 0 ? -1 : 0, glow: 1 }), ticks: 3 })) },
  walk: { loop: true, frames: FLAP.map((f) => ({ pose: M({ flap: f, tilt: 26 }), ticks: 3 })) },
  notice: { span: true, frames: [{ pose: M({ flap: 1, glow: 1.2, bob: -1 }), w: 6 }, { pose: M({ flap: 0.2, glow: 1.2 }), w: 8 }] },
  windup: { span: true, frames: [{ pose: FOLD_1, w: 4, rim: true }, { pose: FOLD_2, w: 3, rim: true }, { pose: FOLD_T1, w: 2, rim: true }, { pose: FOLD_3, w: 2, rim: true }, { pose: FOLD_T2, w: 2, rim: true }, { pose: FOLD_2, w: 2, rim: true }, { pose: FOLD_T1, w: 2, rim: true }, { pose: FOLD_3, w: 2, rim: true }, { pose: FOLD_T2, w: 2, rim: true }] },
  dive: { loop: true, frames: [{ pose: DIVE_A, ticks: 3, rim: true }, { pose: DIVE_B, ticks: 3, rim: true }] },
  hurt: { span: true, frames: [{ pose: HURT_A, w: 4 }, { pose: mixPose(HURT_A, HURT_B, 0.5), w: 4 }, { pose: HURT_B, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: HURT_A, ticks: 8 }, { pose: HURT_B, ticks: 8 }] },
  // death: the paper catches; the wings burn back to the ribs and it falls as a scrap
  death: { span: true, frames: [
    { pose: M({ flap: -0.4, crumple: 0.8, tilt: -30, glow: 1.5, burn: 0.12 }), w: 5 }, { pose: M({ flap: 0.3, crumple: 0.6, tilt: 40, glow: 1.5, burn: 0.3 }), w: 8 },
    { pose: M({ flap: -0.5, crumple: 0.8, tilt: 110, glow: 1.2, burn: 0.52 }), w: 9 }, { pose: M({ flap: 0.2, crumple: 1, tilt: 170, glow: 0.8, burn: 0.74 }), w: 10 },
    { pose: M({ flap: -0.2, crumple: 1, tilt: 200, glow: 0.3, burn: 0.92, noRim: true }), w: 14 },
  ] },
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

export const LANTERN_MOTH_ART = Object.freeze({
  type: 'lantern_moth', paint: (pose) => paintLanternMoth(pose), clips: CLIPS, rimTags: RIM_TAGS, rimInner: null,
  ref: 'refs/locked/S6-preta.png', refRects: { idle: [210, 752, 353, 288], windup: [1037, 721, 229, 337], attack: [1866, 757, 270, 337] },
  strips: { idle: ['idle', [0, 1, 2, 3]], windup: ['windup', [0, 1, 2]], attack: ['dive', [0, 1]], hurt: ['hurt', [0, 1, 2]], death: ['death', [0, 1, 2, 3, 4]] },
  refFrames: { idle: ['idle', 2, 'plain'], windup: ['windup', 1, 'rimA'], attack: ['dive', 0, 'plain'] },
});
