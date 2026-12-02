// Halo Singer: the procedural rig and its clips. Owner: DEVA enemy + boss builder (R5). DOM-free, bake time.
//
// Reference: refs/locked/S6-deva.png row 2 (crops #4 idle with the hoop held low, #5 the hoop lifted
// with the wrath outline, #7 singing with pale gold sound rings; #6 is the left arc of a ring). INDEX.md
// rulings: faceless ivory-rose ribbons; the sheet rims the whole body in the wind-up, DESIGN_LOCK asks
// for "a 1 px wrath ring outline grows while the halo is raised": here the HOOP and the hands carry the
// rim, and the deva layer draws the growing 1 px wrath outline round the hoop. The sheet's singer is
// about 40 px at its scale; DESIGN_LOCK size_px 24 x 28 wins (D10).
// Respect: an original being (WORLD_BIBLE §13 rule 7), a court singer with no face, never a celestial
// musician of a living tradition; the hoop is a plain gold ring, not a ritual object.
// No hurt, grounded or death reference exists: those are the builder's.
//
// Palette (3 ramps): deva.marble_ivory (mask, robe, pale ribbons), deva.dusk_rose (hood, sash, sleeves,
// dark ribbons, the 1 px outline from its step 0), deva.antique_gold (the hoop). Emissive weak point at
// rest (LOCK 2.4): the hoop's top arc holds a faint gold glow. Pivot = the body centre (a flyer).

import { MAT } from '../../../../engine/art/materials.js';
import { Fig, rampOf, markRim, mixPose, spline, D2R } from '../../art/paint.js';

const IVO = rampOf('deva.marble_ivory'), ROSE = rampOf('deva.dusk_rose'), GOLD = rampOf('deva.antique_gold');

export const TAG = Object.freeze({ RIB_F: 1, ROBE: 2, RIB_N: 3, SLEEVE_F: 4, HOOD: 5, MASK: 6, SASH: 7, SLEEVE: 8, HAND: 9, HOOP: 10 });
export const RIM_TAGS = new Set([TAG.HOOP, TAG.HAND]);
const SEP_FRONT = new Set([TAG.SLEEVE, TAG.HAND, TAG.HOOP, TAG.SASH, TAG.MASK]);
const SEP_SKIP = new Set([TAG.HOOP]);
export const CANVAS = Object.freeze({ w: 72, h: 64, ax: 34, ay: 28 });

/**
 * @typedef {Object} SingerPose
 * @property {number} tilt body lean deg (+ = forward) @property {[number, number]} hoop hoop centre from the pivot
 * @property {number} wave ribbon phase 0..1 @property {number} [mouth] 0..1 the mask's mouth opens
 * @property {number} [stream] 0..1 how far back the ribbons blow (1 = straight back) @property {number} [slack] 0..1 ribbons hang limp
 * @property {number} [lie] 0..1 lying on the floor (grounded / death) @property {number} [head] head drop px
 */

/** @param {SingerPose} p */
export function paintSinger(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = ROSE[0];
  const lie = p.lie ?? 0, slack = p.slack ?? 0, stream = p.stream ?? 0.5, wave = p.wave ?? 0;
  // body axis: a line from the waist (0, 4) up to the neck, tilted; lying rotates it toward the floor
  const tilt = (p.tilt + lie * 80) * D2R;
  const up = [Math.sin(tilt), -Math.cos(tilt)];
  const W = [lie * -4, 3 + lie * 10];                                   // waist
  const N = [W[0] + up[0] * 11, W[1] + up[1] * 11];                     // neck
  const Hd = [N[0] + up[0] * 3.6 + 0.6, N[1] + up[1] * 3.6 + (p.head ?? 0)];

  // ---- ribbons: two far, three near, from the hem streaming back and down ---------------------------
  const ribbon = (k, far) => {
    const n = 7, pts = [];
    // each ribbon leaves the hem at its own point and angle, then waves (an S, not a straight finger)
    const back = -1 * (0.25 + (k % 3) * 0.22 + stream * 0.45), down = 0.92 - (k % 3) * 0.12 + slack * 0.4 - stream * 0.3;
    const len = [11, 15, 9, 13, 7][k % 5] * (1 - slack * 0.15);
    const ox = W[0] + 2.5 - k * 1.6 - stream * 2, oy = W[1] + 8 - k * 0.6;
    for (let i = 0; i <= n; i++) {
      const t = i / n, ph = (wave + k * 0.29) * Math.PI * 2 - t * 5.0;
      const amp = (1.2 + t * 2.4) * (1 - slack * 0.7);
      pts.push([ox + back * len * t + Math.sin(ph) * amp * 0.5, oy + down * len * t + Math.cos(ph) * amp * 0.35]);
    }
    const pl = spline(pts, 1.0);
    const pale = (k & 1) === 0;
    const s = { ramp: pale ? IVO : ROSE, base: pale ? (far ? 2 : 3) : (far ? 1 : 2), lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: far ? 3 : 6, tag: far ? TAG.RIB_F : TAG.RIB_N, far, flat: true };
    for (let i = 1; i < pl.length; i++) {
      const t = i / pl.length, r = 1.25 - t * 0.6;
      fig.limb(pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1], r, r, s);
    }
  };
  ribbon(1, true); ribbon(3, true);

  // ---- far sleeve (hangs behind the robe) ------------------------------------------------------------
  const hp = p.hoop, raise = Math.max(0, Math.min(1, (-(hp[1]) - 2) / 12));
  fig.limb(N[0] - 1, N[1] + 2, hp[0] - 3, hp[1] + 3, 1.8, 2.4, { ramp: ROSE, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_CLOTH, h: 4, tag: TAG.SLEEVE_F });

  // ---- the robe: ivory, narrow at the chest, flaring into the hem ------------------------------------
  const side = [up[1] * -1, up[0]];   // perpendicular (forward)
  const P = (a, b) => [W[0] + up[0] * a + side[0] * b, W[1] + up[1] * a + side[1] * b];
  const robe = [P(11, -2.6), P(11, 2.6), P(5.5, 3.8), P(0, 3.6), P(-6, 3.0), P(-10, 1.0), P(-9, -1.2), P(-11, -3.8), P(-6, -5.0), P(0, -4.4), P(5.5, -3.4)];
  fig.poly(robe, { ramp: IVO, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 7, tag: TAG.ROBE, flat: true }, (x, y) => {
    // one rose fold down the back, the hem one step darker
    const dx = x + 0.5 - W[0], dy = y + 0.5 - W[1], a = dx * up[0] + dy * up[1], b = dx * side[0] + dy * side[1];
    if (b < -2.6 && a < 7 && a > -6) return { c: ROSE[2] };
    if (a < -4 || b < -1.2) return -1;
    return 0;
  }, 0.4);
  // rose sash crossing the chest
  fig.limb(P(9, -2)[0], P(9, -2)[1], P(4.5, 3)[0], P(4.5, 3)[1], 0.9, 0.9, { ramp: ROSE, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 8, tag: TAG.SASH });
  ribbon(0, false); ribbon(2, false); ribbon(4, false);

  // ---- head: a rose hood behind, the faceless ivory mask -------------------------------------------
  fig.ball(Hd[0] - 1.2, Hd[1] + 0.4, 2.8, 3.6, { ramp: ROSE, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_CLOTH, h: 8, tag: TAG.HOOD });
  fig.limb(Hd[0] - 2.4, Hd[1] + 2, N[0] - 2.6, N[1] + 3, 1.4, 1.2, { ramp: ROSE, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_CLOTH, h: 7, tag: TAG.HOOD });
  const mouth = p.mouth ?? 0.4;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -1; dx <= 3; dx++) {
    const ex = (dx - 1) / 2.4, ey = dy / 4.3;
    if (ex * ex + ey * ey > 1) continue;
    let c = dy < 0 ? IVO[4] : IVO[3];
    if (dx <= -1) c = IVO[2];
    if (dx === 2 && dy === -1) c = ROSE[0];                                    // the eye hole
    if (dx >= 1 && dx <= 2 && dy >= 1 && dy <= 1 + Math.round(mouth * 1.5)) c = ROSE[0];   // the singing mouth
    fig.put(Math.floor(fig.ax + Hd[0] + dx), Math.floor(fig.ay + Hd[1] + dy), c, { mat: MAT.ACTOR_SKIN, tag: TAG.MASK }, 10, 0, 0);
  }

  // ---- the hoop: a gold ring held in both hands -------------------------------------------------------
  const R = p.hoopR ?? 4.2;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const d = Math.hypot(dx + 0.5 - 0.5, dy);
    if (d < R - 0.8 || d > R + 0.6) continue;
    const top = dy < 0;
    fig.put(Math.floor(fig.ax + hp[0] + dx), Math.floor(fig.ay + hp[1] + dy), top ? GOLD[3] : GOLD[2], { mat: top ? MAT.ACTOR_EMISSIVE : MAT.ACTOR_METAL, tag: TAG.HOOP }, 11, 0, 0, top ? 0.3 : 0);
  }
  // ---- near sleeve and the two hands on the hoop ---------------------------------------------------------
  const hand1 = [hp[0] - R * 0.7, hp[1] + R * 0.6], hand2 = [hp[0] + R * 0.2, hp[1] - R * 0.95 * raise + R * 0.9 * (1 - raise)];
  // near arm: shoulder -> elbow (down the side) -> hand on the hoop; a wide ivory sleeve with a rose cuff
  const sh = P(9.4, 0.6), el = [sh[0] - 1.2 + raise * 2, sh[1] + 5.5 - raise * 6];
  const slS = { ramp: IVO, base: 3, lo: 2, hi: 3, mat: MAT.ACTOR_CLOTH, h: 9, tag: TAG.SLEEVE };
  fig.limb(sh[0], sh[1], el[0], el[1], 1.5, 1.8, slS);
  fig.limb(el[0], el[1], hand1[0] - 0.6, hand1[1], 1.8, 1.6, slS);
  fig.limb(hand1[0] - 1.8, hand1[1] + 0.2, hand1[0] - 0.8, hand1[1] + 0.1, 1.5, 1.5, { ramp: ROSE, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 10, tag: TAG.SLEEVE });
  // the wide cuff hanging from the near sleeve
  fig.limb(el[0] - 0.5, el[1] + 1, el[0] - 1.6, el[1] + 4.6 - raise * 2, 1.5, 0.9, { ramp: ROSE, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 8, tag: TAG.SLEEVE });
  const hS = { ramp: IVO, base: 3, lo: 2, hi: 3, mat: MAT.ACTOR_SKIN, h: 12, tag: TAG.HAND };
  fig.ball(hand1[0], hand1[1], 1.2, 1.2, hS);
  fig.ball(hand2[0], hand2[1], 1.1, 1.1, hS);

  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  return { fig, head: [Hd[0], Hd[1]], hoop: [hp[0], hp[1]] };
}

// ---- poses ----------------------------------------------------------------------------------------------
const BASE = Object.freeze({ tilt: 4, hoop: [5.5, 2], hoopR: 4.2, wave: 0, mouth: 0.3, stream: 0.5, slack: 0, lie: 0, head: 0 });
const B = (o) => ({ ...BASE, ...o });
const idle = (k) => B({ wave: k / 4, hoop: [5.5, 2 + (k === 1 || k === 2 ? 0.6 : 0)], tilt: 4 + (k & 1) });
const LIFT_0 = B({ tilt: 0, hoop: [6.5, -6], wave: 0.1, mouth: 0.6, stream: 0.4 });
const LIFT_1 = B({ tilt: -3, hoop: [7, -11], wave: 0.3, mouth: 0.9, stream: 0.35 });
const LIFT_2 = B({ tilt: -4, hoop: [7.5, -12.5], wave: 0.5, mouth: 1, stream: 0.3, hoopR: 4.6 });
const SING_0 = B({ tilt: 8, hoop: [10, -3], wave: 0.7, mouth: 1, stream: 0.9, hoopR: 4.6 });
const SING_1 = B({ tilt: 6, hoop: [8.5, -1], wave: 0.9, mouth: 0.8, stream: 0.7 });
const HURT_0 = B({ tilt: -14, hoop: [3, 4], wave: 0.2, mouth: 0, stream: 0.1, head: -0.6 });
const HURT_1 = B({ tilt: -6, hoop: [4.5, 3], wave: 0.35, mouth: 0.2, stream: 0.3 });
const STAG_A = B({ tilt: 16, hoop: [4, 6], wave: 0.1, mouth: 0, stream: 0.1, slack: 0.6, head: 1 });
const STAG_B = B({ ...STAG_A, tilt: 12, wave: 0.5, head: 1.6 });
// grounded / death end: lying on its side on the floor (the pivot is the body centre: lie shifts it down)
const LIE_A = B({ lie: 1, tilt: 6, hoop: [8, 12], wave: 0.2, mouth: 0, slack: 1, stream: 0 });
const LIE_B = B({ ...LIE_A, wave: 0.6, hoop: [8, 12.4] });
const D_1 = B({ tilt: -18, hoop: [2, 5], wave: 0.3, mouth: 1, slack: 0.4, stream: 0.1 });
const D_2 = B({ tilt: 30, hoop: [6, 9], wave: 0.5, mouth: 0.5, slack: 0.8, lie: 0.35, head: 1 });

export const CLIPS = {
  idle: { loop: true, frames: [0, 1, 2, 3].map((k) => ({ pose: idle(k), ticks: 9 })) },
  notice: { span: true, frames: [{ pose: idle(0), w: 4 }, { pose: B({ tilt: 0, hoop: [5.5, 0], mouth: 0.6 }), w: 10 }] },
  windup: { span: true, frames: [{ pose: LIFT_0, w: 3, rim: true }, { pose: LIFT_1, w: 4, rim: true }, { pose: LIFT_2, w: 5, rim: true }, { pose: mixPose(LIFT_2, LIFT_1, 0.4), w: 2, rim: true }, { pose: LIFT_2, w: 3, rim: true }] },
  sing: { span: true, frames: [{ pose: SING_0, w: 4 }, { pose: SING_1, w: 6 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 5 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: STAG_B, ticks: 12 }] },
  grounded: { loop: true, frames: [{ pose: LIE_A, ticks: 16 }, { pose: LIE_B, ticks: 16 }] },
  death: { span: true, frames: [{ pose: D_1, w: 8 }, { pose: D_2, w: 12 }, { pose: LIE_A, w: 40 }] },
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);
export const REF = Object.freeze({ ref: 'refs/locked/S6-deva.png', refRects: { idle: [261, 739, 329, 465], windup: [1008, 737, 389, 464], attack: [1762, 679, 492, 517] } });
export const STRIPS = Object.freeze({ idle: ['idle', [0, 1, 2, 3]], windup: ['windup', [0, 1, 2]], attack: ['sing', [0, 1]], hurt: ['hurt', [0, 1]], grounded: ['grounded', [0]], death: ['death', [0, 1, 2]] });
