// Bone Broker: the procedural rig and its clips. Owner: ENEMY builder (R4). DOM-free, bake time.
//
// Reference: refs/locked/S6-preta.png row 3 (crops #14 idle behind the abacus shield, #15 wind-up
// with the beads lit wrath, #16 the coin toss; #17 #19 #20 are the thrown coins). INDEX.md rulings:
// rim ONLY the abacus in the wind-up (the sheet also rims the face: not copied), and keep the
// hooded skull "ragged and pitiable", not a stock grim reaper: the head hangs, the robe is torn,
// the shins are bare bone, and it clutches the abacus like the last thing it owns.
// No hurt or death reference exists for the broker: both are the builder's.
//
// Palette (3 ramps). R4-fix (characters critic 6, LOCK 3.7): the robe moved from preta.rust_copper to
// preta.incense_smoke. On rust it was painted from the stalls' and skull shelves' own colours and read as a heap
// of set dressing; the cool teal-grey robe separates by HUE from the warm street. preta.soot (hood, mantle,
// under-robe, boots, the abacus frame), preta.incense_smoke (the torn robe and sleeves), preta.bone_ochre
// (face, hands, shins, rods, beads). One emissive weak point at rest (rule 2.4): the bead row it is counting.
// The thrown coins stay copper (art/props.js).
// `split: true` paints the abacus broken in half (after a plunge: the shield is gone).

import { MAT } from '../../../engine/art/materials.js';
import { Fig, rampOf, ik2, markRim, mixPose, band, D2R } from './paint.js';
import { litRim } from './props.js';

const SOOT = rampOf('preta.soot'), ROBE = rampOf('preta.incense_smoke'), BONE = rampOf('preta.bone_ochre');
/** the lit bead row (0 = top) and its emissive at rest */
export const LIT_ROW = 2, LIT_E = 0.9;

export const TAG = Object.freeze({ CLOAK: 1, ROBE: 2, LEG: 3, HOOD: 4, FACE: 5, ARM: 6, HAND: 7, ABACUS: 8, BEAD: 9, FAR: 10, MANTLE: 11 });
export const RIM_TAGS = new Set([TAG.ABACUS, TAG.BEAD]);
/** "abacus rattles, beads light wrath": the beads themselves turn magenta */
export const RIM_INNER = new Set([TAG.BEAD]);
const SEP_FRONT = new Set([TAG.ARM, TAG.HAND, TAG.HOOD, TAG.MANTLE, TAG.ABACUS]), SEP_SKIP = new Set([TAG.BEAD, TAG.FACE]);
export const CANVAS = Object.freeze({ w: 84, h: 60, ax: 36, ay: 56 });

/**
 * @typedef {Object} BrokerPose
 * @property {[number, number]} root hip @property {number} lean px the shoulders sit forward of the hip
 * @property {[number, number]} footN @property {[number, number]} footF
 * @property {[number, number]} nod hood offset px @property {number} hem sway px
 * @property {[number, number, number] | null} abacus centre x, y and tilt deg (null: not held)
 * @property {[number, number]} handN @property {[number, number]} handF wrist targets
 * @property {number} [open] 0..1 near hand spread @property {number} [heap] 0..1 collapsed into a heap
 */

function abacus(fig, cx, cy, tilt, split) {
  const c = Math.cos(tilt * D2R), s = Math.sin(tilt * D2R);
  const X = fig.ax + cx, Y = fig.ay + cy, HW = 4.6, HH = 11.4;
  // R4-fix (characters critic 7, S6 #14): a 1 px dark frame, 1 px bone rods on a dark ground and 2 px pale beads
  // with gaps (it was six orange bars on the robe's ramp: a stack of bricks). In the wind-up only the BEADS and
  // a 1 px rim round the frame take wrath (frames.js rimInner), so the telegraph never erases the abacus.
  const wood = { mat: MAT.WOOD, tag: TAG.ABACUS }, bead = { mat: MAT.ACTOR, tag: TAG.BEAD }, lit = { mat: MAT.ACTOR_EMISSIVE, tag: TAG.BEAD };
  for (let y = Math.floor(Y - 14); y <= Math.ceil(Y + 14); y++) for (let x = Math.floor(X - 14); x <= Math.ceil(X + 14); x++) {
    const dx = x + 0.5 - X, dy = y + 0.5 - Y;
    const u = dx * c + dy * s, v = -dx * s + dy * c;
    if (Math.abs(u) > HW || Math.abs(v) > HH) continue;
    // broken in half: only the lower part survives, with a splintered top
    if (split && v < -1.5 + Math.abs(((u * 1.7) % 2.6)) - 1.2) continue;
    const frame = Math.abs(u) > HW - 1.15 || Math.abs(v) > HH - 1.15;
    if (frame) { fig.put(x, y, u < -HW + 1.15 || v < -HH + 1.15 ? SOOT[4] : SOOT[2], wood, 9, 0, 0); continue; }
    // six rods, 3.25 px apart; on each a few 2 px beads with 1 px gaps, and one wider gap where the count stands
    const row = (v + HH - 1.15) / 3.25, rf = row - Math.floor(row), onRod = rf > 0.18 && rf < 0.82;
    const ri = Math.floor(row);
    const uu = u + HW - 1.15, gap = 1 + ((ri * 5) % 3) * 2;        // each row's gap sits somewhere else: a count in progress
    const cell = Math.floor(uu), isBead = onRod && uu >= 0 && cell !== gap && cell !== gap + 1 && (cell < gap ? cell % 3 !== 2 : (cell - gap) % 3 !== 1);
    if (isBead) {
      if (ri === LIT_ROW) fig.put(x, y, BONE[4], lit, 10, 0, 0, LIT_E);
      else fig.put(x, y, rf < 0.5 ? BONE[3] : BONE[2], bead, 10, 0, 0);
      continue;
    }
    if (rf > 0.36 && rf < 0.66) { fig.put(x, y, BONE[1], wood, 8, 0, 0); continue; }
    fig.put(x, y, SOOT[0], wood, 7, 0, 0);
  }
}

/** @param {BrokerPose} p @param {{ split?: boolean, noRim?: boolean }} [o] */
export function paintBoneBroker(p, o = {}) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = SOOT[0];
  const [rx, ry] = p.root, heap = p.heap ?? 0, hem = p.hem ?? 0;
  const S = [rx + 4 + p.lean, ry - 13 + heap * 9];                       // shoulder hump
  const Hc = [S[0] + 3.6 + p.nod[0], S[1] - 4.6 + p.nod[1] + heap * 3];  // hood centre
  const tmp = [0, 0, 0, 0];

  // legs: boots, and bare bone shins under the torn hem
  const leg = (hx, foot, far) => {
    // R4-fix: the far leg is one step under the near one, no longer two (it vanished into any dark floor)
    const boot = { ramp: SOOT, base: far ? 2 : 3, lo: 1, hi: 3, mat: MAT.ACTOR, h: far ? 2 : 4, tag: far ? TAG.FAR : TAG.LEG };
    const shin = { ramp: BONE, base: far ? 2 : 3, lo: far ? 1 : 2, hi: 3, mat: MAT.BONE, h: far ? 2 : 4, tag: far ? TAG.FAR : TAG.LEG };
    ik2(hx, ry + 2, foot[0], foot[1] - 2.2, 6.4, 6.4, 1, tmp);
    fig.limb(hx, ry + 2, tmp[0], tmp[1], 1.8, 1.5, { ...boot, base: far ? 0 : 1, lo: 0 });
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.05, 0.95, shin);
    fig.limb(foot[0] - 1.6, foot[1] - 1.1, foot[0] + 3.0, foot[1] - 0.9, 1.35, 1.1, boot);
  };
  leg(rx - 2.4, p.footF, true);
  leg(rx + 2.2, p.footN, false);

  // the torn robe: one big calm mass hanging off the back, folds as clustered darker bands
  const cloakS = { ramp: ROBE, base: 2, lo: 0, hi: 3, mat: MAT.ACTOR_CLOTH, h: 5, tag: TAG.CLOAK };
  const by = ry + heap * 4, bx0 = rx - 8.6 - heap * 2 + hem;
  // hem: five long tatters of uneven length (3 px wide teeth, so they survive at 1x)
  const teeth = [];
  const TL = [3.4, 5.8, 3.0, 5.0, 3.8];                             // R4-fix (characters critic 11): the hem ends 3-6 px up, so both shins and both feet show (one peg leg showed)
  for (let k = 0; k < 5; k++) { const x0 = bx0 - 3.2 + k * 3.1; teeth.push([x0, -9.0 + (k & 1)], [x0 + 1.5, -TL[k]], [x0 + 2.9, -8.4]); }
  const cloak = [
    [S[0] - 4.5, S[1] - 0.5], [S[0] - 8.6, S[1] + 3.4], [S[0] - 11.6, S[1] + 9], [bx0 - 2.6 + hem * 0.4, by + 1], [bx0 - 3.4, by + 4],
    ...teeth,
    [rx + 3.5, by + 5], [S[0] + 3, S[1] + 6], [S[0] + 4, S[1] + 1],
  ];
  fig.poly(cloak, cloakS, (x, y) => {
    // one calm mass: lit across the shoulder where the cloth catches the light, two broad folds one
    // step darker falling from it, the tatter tips in shadow
    const t = x - (y - S[1]) * 0.3 - S[0];
    const fold = (t > -17.4 && t < -16.0 && y > S[1] + 8) || (t > -10.6 && t < -9.2 && y > S[1] + 5);
    if (fold) return -1;
    if (y > -5.4) return -1;                                          // only the tatter tips fall into shadow
    const lit = y < S[1] + 6.5 && x < S[0] - 2.5;
    return lit ? 1 : 0;
  }, 0.25);
  // moth holes in the cloth: two small dark tears
  for (const [hx, hy] of [[bx0 + 3.2, by + 3.5], [bx0 + 0.4, -10.2]]) if (fig.tagAt(hx, hy) === TAG.CLOAK) { fig.dot(hx, hy, ROBE[0], cloakS, 4); fig.dot(hx, hy + 1, ROBE[0], cloakS, 4); }

  // dark under-robe down the front
  const robeS = { ramp: SOOT, base: 1, lo: 0, hi: 2, mat: MAT.ACTOR_CLOTH, h: 6, tag: TAG.ROBE };
  fig.poly([[S[0] - 1, S[1] + 3], [S[0] + 5.5, S[1] + 5], [rx + 6.2, by + 2], [rx + 6.4, by + 8 - heap * 3], [rx + 5.0, -4.4], [rx + 3.8, -7.2], [rx + 2.2, -4.0], [rx + 0.6, -7.6], [rx - 1.2, -5.0], [rx - 3.4, by + 5]], robeS,
    (x, y) => (Math.sin(x * 1.3 + y * 0.2) > 0.6 ? -1 : y < S[1] + 9 ? 0 : -1), 0.3);

  // far arm (sleeve and hand) reaches round to the abacus
  const arm = (sx, sy, hand, far, open) => {
    ik2(sx, sy, hand[0], hand[1], 7.2, 7.2, -1, tmp);
    const sl = { ramp: ROBE, base: far ? 1 : 2, lo: 0, hi: far ? 2 : 3, mat: MAT.ACTOR_CLOTH, h: far ? 6 : 12, tag: far ? TAG.FAR : TAG.ARM };
    fig.limb(sx, sy, tmp[0], tmp[1], 2.0, 2.2, sl);
    fig.limb(tmp[0], tmp[1], tmp[2] - (tmp[2] - tmp[0]) * 0.18, tmp[3] - (tmp[3] - tmp[1]) * 0.18, 2.1, 2.5, sl);
    // ragged cuff, then a bony hand
    const dx = tmp[2] - tmp[0], dy = tmp[3] - tmp[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const hs = { ramp: BONE, base: far ? 2 : 3, lo: 1, hi: 3, mat: MAT.BONE, h: far ? 7 : 13, tag: far ? TAG.FAR : TAG.HAND };
    fig.limb(tmp[2], tmp[3], tmp[2] + ux * 1.6, tmp[3] + uy * 1.6, 1.25, 1.1, hs);
    const spread = 0.35 + (open ?? 0) * 0.55, n = open > 0.5 ? 4 : 3;
    for (let k = 0; k < n; k++) { const a = Math.atan2(uy, ux) + (k - (n - 1) / 2) * spread; for (const r of [2.6, 3.6]) fig.dot(tmp[2] + Math.cos(a) * r, tmp[3] + Math.sin(a) * r, far ? BONE[2] : BONE[3], hs, hs.h); }
  };
  arm(S[0] + 1.5, S[1] + 4.5, p.handF, true, 0);

  if (p.abacus) abacus(fig, p.abacus[0], p.abacus[1], p.abacus[2], !!o.split);

  // mantle over the shoulders, ragged along its lower edge
  const mantleS = { ramp: SOOT, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 9, tag: TAG.MANTLE };
  fig.ball(S[0] - 0.5, S[1] + 2.0, 7.4, 3.9, mantleS, 8);
  for (const [mx, my] of [[-6, 5.2], [-3.4, 6.2], [-0.6, 5.6], [2.6, 6.2], [5.2, 5.0]]) fig.limb(S[0] + mx, S[1] + my - 1.5, S[0] + mx + 0.4, S[1] + my + 1.2, 1.2, 0.6, mantleS);

  // hood: a deep cowl with a tired peak, the skull barely showing
  const hoodS = { ramp: SOOT, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 11, tag: TAG.HOOD };
  fig.ball(Hc[0], Hc[1], 5.4, 5.6, hoodS, 0);
  fig.poly([[Hc[0] - 4.6, Hc[1] - 2.6], [Hc[0] - 1.6, Hc[1] - 7.0], [Hc[0] + 0.2, Hc[1] - 6.6], [Hc[0] + 3.4, Hc[1] - 3.4]], hoodS, () => 0, 0.5);
  fig.limb(Hc[0] - 3.2, Hc[1] + 3.6, Hc[0] - 4.6, Hc[1] + 6.4, 2.4, 1.6, hoodS);       // the cowl's fall down the back of the neck
  // the opening and the face inside it
  const faceS = { mat: MAT.BONE, tag: TAG.FACE };
  for (let dy = -4; dy <= 5; dy++) for (let dx = -1; dx <= 6; dx++) {
    const ex = (dx - 2.9) / 2.9, ey = (dy - 0.9) / 3.9;
    if (ex * ex + ey * ey > 1) continue;
    const x = Hc[0] + dx, y = Hc[1] + dy;
    let c = SOOT[0];
    const fx = (dx - 3.6) / 1.9, fy = (dy - 0.8) / 3.0;
    if (fx * fx + fy * fy <= 1) {
      c = dy <= -1 ? BONE[3] : BONE[2];
      if (dx <= 2) c = BONE[1];                                         // the side of the skull falls into the hood's shadow
      if ((dx === 4 || dx === 3) && dy === 0) c = SOOT[0];              // eye socket
      if (dx === 5 && dy === 1) c = BONE[1];                            // nose pit
      if (dy === 3) c = (dx & 1) ? BONE[3] : SOOT[1];                   // teeth
    }
    fig.put(Math.floor(fig.ax + x), Math.floor(fig.ay + y), c, faceS, c === SOOT[0] ? 8 : 11, 0, 0);
  }

  arm(S[0] + 2.5, S[1] + 4.0, p.handN, false, p.open ?? 0);

  fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  if (!o.noRim) litRim(fig);                                         // R9 change 4: the pale lit-side rim (props.js); a heap has none
  markRim(fig, RIM_TAGS);
  return { fig, head: [Hc[0], Hc[1]] };
}

// ---- poses and clips ------------------------------------------------------------------------------

const BASE = Object.freeze({ root: [-3, -14], lean: 1.5, footN: [3.5, 0], footF: [-8, 0], nod: [0, 0], hem: 0, abacus: [14.5, -20.5, 9], handN: [11.2, -15.0], handF: [12.6, -24.5], open: 0, heap: 0 });
const B = (o) => ({ ...BASE, ...o });
const IDLE_A = B({}), IDLE_B = B({ root: [-3, -13.4], nod: [0.4, 0.8], abacus: [14.5, -20.0, 10], handN: [11.4, -14.4], handF: [12.6, -24.0], hem: 0.4 });
const COUNT = B({ nod: [0.6, 1.2], handN: [11.8, -18.6], abacus: [14.5, -20.4, 9] });           // a finger moves a bead: still counting what it is owed
const RATTLE_A = B({ root: [-3.4, -14.2], lean: 0.6, nod: [-0.4, -0.6], abacus: [16.0, -22.5, 4], handN: [12.2, -17.4], handF: [14.2, -27.0], hem: -0.4 });
const RATTLE_B = B({ ...RATTLE_A, abacus: [17.0, -23.4, 14], handN: [13.0, -18.2], handF: [15.4, -27.6], nod: [0, -0.2] });
const RATTLE_C = B({ ...RATTLE_A, abacus: [15.4, -21.8, -2], handN: [11.8, -16.8], handF: [13.6, -26.2] });
// the toll: the abacus drops to the far hand at the hip, the near arm sweeps the coins out
const THROW_BACK = B({ root: [-3.8, -14], lean: -0.5, nod: [-0.6, -0.4], abacus: [9.5, -13.0, 28], handF: [9.0, -17.0], handN: [-1.0, -26.0], open: 0.3 });
const THROW_OUT = B({ root: [-2.2, -13.6], lean: 3.5, nod: [1.0, 0.6], abacus: [10.5, -12.0, 34], handF: [10.0, -16.0], handN: [20.5, -27.0], open: 1, hem: -0.8 });
const THROW_FOLLOW = B({ root: [-2.0, -13.4], lean: 4.0, nod: [1.2, 1.2], abacus: [10.5, -12.0, 34], handF: [10.0, -16.0], handN: [20.0, -21.0], open: 1, hem: -0.4 });
// R4-fix (motion critic 7): the arm cocks back between coins, so each of the three coins has its own flick
const THROW_COCK = B({ root: [-2.8, -13.8], lean: 1.8, nod: [0.2, 0.2], abacus: [10.2, -12.4, 31], handF: [9.6, -16.4], handN: [11.5, -27.5], open: 0.2, hem: 0.2 });
// hurt: knocked back off its count, the abacus pulled in to the chest
const HURT_0 = B({ root: [-5.0, -13.6], lean: -3.5, nod: [-1.6, -1.2], abacus: [12.0, -21.0, -10], handN: [9.4, -16.0], handF: [10.2, -25.0], hem: 1.6, footN: [2.5, 0] });
const HURT_1 = B({ root: [-4.0, -13.8], lean: -1.0, nod: [-0.6, 0.2], abacus: [14.0, -20.8, 2], handN: [11.0, -15.4], handF: [12.2, -24.6], hem: 0.8 });
// stagger: the shield is down, the head lolls
const STAG_A = B({ root: [-4.2, -12.6], lean: -1.5, nod: [0.4, 2.2], abacus: [11.5, -11.5, 40], handN: [9.0, -12.5], handF: [12.0, -15.0], hem: 1.0 });
const STAG_B = B({ root: [-3.0, -12.2], lean: 2.5, nod: [1.4, 3.0], abacus: [12.5, -10.5, 48], handN: [10.0, -11.5], handF: [13.0, -14.0], hem: -0.6 });
const NOTICE = B({ root: [-3, -14.4], lean: 0.5, nod: [0.2, -1.4], abacus: [15.8, -21.2, 6], handN: [12.2, -15.8], handF: [13.8, -25.2] });
function walkPose(f) {
  const foot = (k) => { const c = ((k % 6) + 6) % 6; if (c < 3) return [4 - c * 4, 0]; const t = (c - 2) / 3; return [-4 + t * 8, -(c === 4 ? 2 : 1)]; };
  const n = foot(f), fr = foot(f + 3), bob = f % 3 === 1 ? -0.6 : 0;
  return B({ root: [-3, -14 + bob], footN: [n[0] + 1.5, n[1]], footF: [fr[0] - 4.5, fr[1]], hem: Math.sin((f / 6) * Math.PI * 2) * 1.2, nod: [0, bob < 0 ? 0.6 : 0], abacus: [15.5, -20.5 + bob, 9 + (f % 2)], handN: [12.0, -15.0 + bob], handF: [13.5, -24.5 + bob] });
}
// death: it folds down over the abacus, then there is only a heap of cloth
const D_1 = B({ root: [-4.6, -13.0], lean: -3, nod: [-1.4, -1.0], abacus: [12.5, -20.0, -8], handN: [9.6, -15.4], handF: [10.6, -24.2], hem: 1.4 });
const D_2 = B({ root: [-3.4, -11.0], lean: 3, nod: [1.4, 2.4], abacus: [13.5, -14.0, 30], handN: [10.6, -12.0], handF: [12.6, -17.0], footN: [4.4, 0], footF: [-7.0, 0] });
const D_3 = B({ root: [-3.0, -8.4], lean: 5.5, nod: [2.2, 4.6], abacus: [14.5, -8.6, 58], handN: [11.0, -8.0], handF: [13.6, -10.6], footN: [5.0, 0], footF: [-7.4, 0], heap: 0.3 });
const D_4 = B({ root: [-2.6, -6.0], lean: 7.5, nod: [2.6, 6.2], abacus: [15.5, -5.0, 78], handN: [11.6, -4.6], handF: [14.0, -6.4], footN: [5.4, 0], footF: [-7.6, 0], heap: 0.62 });
const D_5 = B({ root: [-2.4, -4.6], lean: 8.5, nod: [2.8, 7.2], abacus: [16.5, -3.4, 90], handN: [12.4, -2.6], handF: [14.6, -4.4], footN: [5.6, 0], footF: [-7.8, 0], heap: 0.86 });

export const CLIPS = {
  idle: { loop: true, frames: [{ pose: IDLE_A, ticks: 22 }, { pose: mixPose(IDLE_A, IDLE_B, 0.5), ticks: 10 }, { pose: IDLE_B, ticks: 22 }, { pose: COUNT, ticks: 12 }, { pose: mixPose(COUNT, IDLE_A, 0.5), ticks: 10 }] },
  walk: { loop: true, frames: [0, 1, 2, 3, 4, 5].map((f) => ({ pose: walkPose(f), ticks: 6 })) },
  notice: { span: true, frames: [{ pose: mixPose(IDLE_A, NOTICE, 0.5), w: 4 }, { pose: NOTICE, w: 10 }] },
  windup: { span: true, frames: [{ pose: mixPose(IDLE_A, RATTLE_A, 0.6), w: 3, rim: true }, { pose: RATTLE_A, w: 3, rim: true }, { pose: RATTLE_B, w: 3, rim: true }, { pose: RATTLE_C, w: 3, rim: true }, { pose: RATTLE_B, w: 3, rim: true }, { pose: RATTLE_A, w: 3, rim: true }, { pose: RATTLE_C, w: 3, rim: true }, { pose: RATTLE_B, w: 3, rim: true }, { pose: THROW_BACK, w: 6, rim: true }] },
  // 16 ticks; coins leave on ticks 1, 5 and 9 (bone_broker.js coin_gap_f 4): out, cock, out, cock, out, follow
  throw: { span: true, frames: [{ pose: THROW_OUT, w: 2 }, { pose: THROW_COCK, w: 2 }, { pose: THROW_OUT, w: 2 }, { pose: THROW_COCK, w: 2 }, { pose: THROW_OUT, w: 3 }, { pose: THROW_FOLLOW, w: 3 }, { pose: mixPose(THROW_FOLLOW, IDLE_A, 0.5), w: 2 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 4 }, { pose: mixPose(HURT_0, HURT_1, 0.6), w: 4 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: mixPose(STAG_A, STAG_B, 0.5), ticks: 8 }, { pose: STAG_B, ticks: 12 }, { pose: mixPose(STAG_B, STAG_A, 0.5), ticks: 8 }] },
  death: { span: true, frames: [{ pose: D_1, w: 5 }, { pose: D_2, w: 7 }, { pose: D_3, w: 8 }, { pose: D_4, w: 8, noRim: true }, { pose: D_5, w: 36, noRim: true }] },   // R9 change 4: the heap loses the pale rim
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

const REF = { ref: 'refs/locked/S6-preta.png', refRects: { idle: [143, 1214, 517, 516], windup: [894, 1213, 529, 517], attack: [1555, 1213, 611, 517] } };
const STRIPS = { idle: ['idle', [0, 2, 3]], windup: ['windup', [1, 2, 3, 8]], attack: ['throw', [0, 1, 4, 5]], hurt: ['hurt', [0, 1, 2]], death: ['death', [0, 1, 2, 3, 4]] };
export const BONE_BROKER_ART = Object.freeze({
  type: 'bone_broker', paint: (pose, f) => paintBoneBroker(pose, { noRim: !!(f && f.noRim) }), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER, ...REF, strips: STRIPS,
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 2, 'rimA'], attack: ['throw', 0, 'plain'] },
});
/** the same clips with the abacus split (shield gone) */
export const BONE_BROKER_SPLIT_ART = Object.freeze({
  type: 'bone_broker#split', paint: (pose, f) => paintBoneBroker(pose, { split: true, noRim: !!(f && f.noRim) }), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER, ...REF, strips: STRIPS,
  refFrames: {},
});
void band;
