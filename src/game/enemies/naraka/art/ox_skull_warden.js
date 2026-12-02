// Ox-Skull Warden: the procedural rig and its clips. Owner: NARAKA enemy builder (R5). DOM-free, bake time.
//
// Reference: refs/locked/S6-naraka.png row 1 (crops #1 idle with dragging shackle chains, #2 wind-up:
// head down, a fore hoof pawing, #3 the charge at full stretch). INDEX.md rulings: the wind-up frame
// of the sheet lost the skull mask (a plain bull head): the skull is painted from #1 / #3 in every
// frame; the sheet's ox is ~1.5:1, DESIGN_LOCK's box is 44 x 40 (the JSON wins on size).
// No hurt, stun or death reference exists: those are the builder's.
//
// Reading (LOCK 3.7, 6.6): a beast of burden, not a devil. Low head, heavy shoulders, the yoke plates
// strapped over the hump, broken shackles still on its legs. The skull is lashed over its face.
//
// Palette (3 ramps + emissive): naraka.iron (hide, straps, hooves), naraka.ash (plates, horns, shackles), naraka.frost_lavender
// (the bleached skull: R5 repaint, the ash skull read as a grey hook at 1x),
// naraka.molten (the cracks between the plates: the one emissive weak point at rest, rule 2.4).
// The hide sits on iron 2-3 with an iron 4 top light so the bulk never sinks into a dark foundry wall.

import { MAT } from '../../../../engine/art/materials.js';
import { Fig, rampOf, ik2, markRim, mixPose, D2R } from '../../art/paint.js';

const IRON = rampOf('naraka.iron'), ASH = rampOf('naraka.ash'), MOLT = rampOf('naraka.molten'), FROST = rampOf('naraka.frost_lavender');
/** the skull: bleached bone on the pale frost steps (the palest non-emissive values the realm has), so it reads at 1x */
const BONE = Object.freeze([ASH[2], ASH[3], FROST[1], FROST[2], FROST[3]]);

export const TAG = Object.freeze({ BODY: 1, LEGN: 2, LEGF: 3, HEAD: 4, SKULL: 5, HORN: 6, PLATE: 7, CRACK: 8, TAIL: 9, HOOF: 10, NOSTRIL: 11, CHAIN: 12, FLAME: 13, PAW: 14 });
/** "paws the ground, nostrils glow wrath": the rim hugs the skull, the horns and the pawing hoof */
export const RIM_TAGS = new Set([TAG.SKULL, TAG.HORN, TAG.NOSTRIL, TAG.PAW]);
export const RIM_INNER = new Set([TAG.NOSTRIL]);
const SEP_FRONT = new Set([TAG.LEGN, TAG.PLATE, TAG.SKULL, TAG.HORN, TAG.HOOF, TAG.PAW]), SEP_SKIP = new Set([TAG.CRACK, TAG.FLAME, TAG.NOSTRIL]);
export const CANVAS = Object.freeze({ w: 96, h: 64, ax: 44, ay: 58 });

/**
 * @typedef {Object} OxPose
 * @property {[number, number]} root body centre offset from (0, -20) @property {number} pitch deg, + = shoulders down
 * @property {[number, number]} head skull offset from the neck @property {number} hrot deg, + = snout down
 * @property {[number, number]} fn fore near foot @property {[number, number]} ff fore far @property {[number, number]} hn hind near @property {[number, number]} hf hind far
 * @property {[number, number]} tail tail tip offset from the rump @property {number} flare 0..1 molten brightness
 * @property {number} [paw] 1 = the near fore hoof is the pawing one (rim) @property {number} [chain] 0..1 dragging chain shown
 * @property {number} [flick] flame flicker phase @property {number} [sag] 0..1 collapsed onto its side
 */

/** @param {OxPose} p */
export function paintOx(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = IRON[0];
  const cx = p.root[0] - 3, cy = p.root[1] - 20, sag = p.sag ?? 0;
  const c = Math.cos(p.pitch * D2R), s = Math.sin(p.pitch * D2R);
  /** body-local -> rig */
  const B = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
  const tmp = [0, 0, 0, 0];
  const hide = { ramp: IRON, base: 2, lo: 1, hi: 4, mat: MAT.ACTOR, h: 6, tag: TAG.BODY };
  const hideF = { ramp: IRON, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR, h: 3, tag: TAG.LEGF, far: true };

  // a leg: thick thigh, thin cannon, a hoof and (hind legs) a broken shackle
  const leg = (jx, jy, foot, far, hind, paw) => {
    const st = far ? hideF : { ...hide, tag: TAG.LEGN, h: 8 };
    const fy = Math.min(-1.4, foot[1] - 1.4);
    ik2(jx, jy, foot[0], fy, 7.6, 7.8, hind ? -1 : 1, tmp);
    fig.limb(jx, jy, tmp[0], tmp[1], hind ? 4.2 : 3.6, 2.2, st);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 2.0, 1.5, st);
    const hoof = { ramp: IRON, base: far ? 1 : 2, lo: 0, hi: 2, mat: MAT.ACTOR, h: far ? 3 : 8, tag: paw ? TAG.PAW : far ? TAG.LEGF : TAG.HOOF, flat: true };
    fig.limb(tmp[2] - 1.2, tmp[3] + 0.6, tmp[2] + 1.9, tmp[3] + 0.7, 1.5, 1.3, hoof);
    if (hind && !far) {
      const sh = { ramp: ASH, base: 3, lo: 2, hi: 4, mat: MAT.ACTOR_METAL, h: 9, tag: TAG.CHAIN };
      const mx = tmp[0] + (tmp[2] - tmp[0]) * 0.62, my = tmp[1] + (tmp[3] - tmp[1]) * 0.62;
      fig.limb(mx - 1.8, my, mx + 1.8, my + 0.3, 1.25, 1.25, sh);
    }
    return [tmp[2], tmp[3]];
  };
  const SH = B(9.5, 4), HP = B(-11.5, 3.5);

  // far legs first
  leg(SH[0] + 2.5, SH[1] - 0.5, p.ff, true, false, false);
  leg(HP[0] + 2.5, HP[1] - 0.5, p.hf, true, true, false);

  // tail: a rope with a tuft
  const R0 = B(-17.5, -3), tx = R0[0] + p.tail[0], ty = R0[1] + p.tail[1];
  const tailS = { ramp: IRON, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR, h: 4, tag: TAG.TAIL };
  fig.limb(R0[0], R0[1], (R0[0] + tx) / 2 - 1.5, (R0[1] + ty) / 2 - 1, 1.3, 1.0, tailS);
  fig.limb((R0[0] + tx) / 2 - 1.5, (R0[1] + ty) / 2 - 1, tx, ty, 1.0, 0.9, tailS);
  fig.limb(tx, ty, tx - 0.6, ty + 2.4, 1.3, 0.7, { ...tailS, base: 1 });

  // the barrel: rump, belly, the big shoulder hump
  const rump = B(-10.5, -1), mid = B(-1, 1), hump = B(7, -3.5);
  fig.ball(rump[0], rump[1], 8.2, 8.4 - sag * 2, hide, p.pitch);
  fig.ball(mid[0], mid[1], 11.5, 7.6 - sag * 2, hide, p.pitch);
  fig.ball(hump[0], hump[1], 9.0, 9.6 - sag * 2, hide, p.pitch);
  // neck down to the head
  const NK = B(14, -1.5), HD = [NK[0] + 5.5 + p.head[0], NK[1] + 6.5 + p.head[1]];
  fig.limb(hump[0] + 3, hump[1] + 1, HD[0] - 2, HD[1] - 3, 6.2, 4.4, { ...hide, h: 7 });

  // near legs over the barrel
  leg(HP[0], HP[1], p.hn, false, true, false);
  leg(SH[0], SH[1], p.fn, false, false, !!p.paw);

  // yoke plates over the hump and withers: three overlapping iron plates, straps under the belly
  const plate = { ramp: ASH, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR_METAL, h: 10, tag: TAG.PLATE };
  const strap = { ramp: IRON, base: 1, lo: 0, hi: 1, mat: MAT.ACTOR, h: 9, tag: TAG.PLATE, flat: true };
  for (const [sx, sw] of [[-5.5, 1], [5.5, 1]]) { const a = B(sx, -8), b = B(sx + 1.5, 8.2); fig.limb(a[0], a[1], b[0], b[1], sw, sw, strap); }
  const PL = [[-9.5, -9.2, 6.4, 5.6, 1], [-2.6, -11.2, 6.8, 6.6, 2], [4.6, -12.2, 6.6, 7.2, 2], [11.2, -9.4, 5.6, 6.4, 1]];
  for (const [px, py, pw, ph, bs] of PL) {
    const a = B(px, py), b = B(px + pw, py), cc = B(px + pw + 1.2, py + ph), d = B(px + 0.6, py + ph + 0.6);
    fig.poly([a, b, cc, d], { ...plate, base: bs }, (x, y, u, v) => (v < 0.22 ? 1 : v > 0.82 ? -1 : u > 0.86 ? -1 : 0), 0.2);
    // one rivet
    const r = B(px + pw * 0.5, py + ph * 0.72); fig.dot(r[0], r[1], ASH[4], plate, 11);
  }
  // molten cracks in the gaps between the plates and across the hump (the weak point)
  const fl = Math.max(0, Math.min(1, p.flare));
  const crack = { mat: MAT.ACTOR_EMISSIVE, tag: TAG.CRACK, h: 10 };
  const CR = [[[-3.2, -11.4], [-2.8, -7.6], [-3.6, -4.8]], [[4.0, -12.4], [4.4, -8.4], [3.4, -5.2]], [[10.6, -9.6], [10.9, -5.6]], [[0.4, -9.4], [1.8, -8.2]], [[6.6, -8.6], [8.2, -7.4]]];
  CR.forEach((seg, k) => {
    for (let i = 0; i + 1 < seg.length; i++) {
      const a = B(seg[i][0], seg[i][1]), b = B(seg[i + 1][0], seg[i + 1][1]);
      fig.line(a[0], a[1], b[0], b[1], k < 3 ? (fl > 0.6 ? MOLT[4] : MOLT[3]) : MOLT[2], { ...crack, e: 0.55 + 0.45 * fl }, 10);
    }
  });
  // small flames licking off the cracks along the hump: short, leaning back, clustered (S6 #1), never candles
  const fk = p.flick ?? 0;
  if (sag < 0.6) for (const [bx, by, fh] of [[-6, -11.6, 1], [-2.6, -12.6, 2], [0.8, -13.2, 2 + Math.round(fl)], [4.6, -13.4, 2], [8, -11.8, 1]]) {
    const f0 = B(bx, by), lean = fk ? -0.8 : -0.4;
    for (let i = 0; i < fh; i++) fig.dot(f0[0] + i * lean, f0[1] - 1 - i, i === fh - 1 ? MOLT[3] : MOLT[4], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.FLAME, e: 0.9 }, 9);
  }

  // head: the hide muzzle, then the ox skull lashed over it (S6 #1 / #3). Head space: origin at the poll (the
  // top back of the skull), x forward, y down, turned snout-down by hrot. A long pale skull, a dark socket, a
  // nostril pit, two horns sweeping up and forward from the poll: the read is "skull", even at 1x.
  const hr = p.hrot * D2R, hc = Math.cos(hr), hs = Math.sin(hr);
  const Hh = (x, y) => [HD[0] - 2 + x * hc - y * hs, HD[1] - 3 + x * hs + y * hc];
  const muz = Hh(7, 5.5), jw = Hh(1.5, 4.5);
  fig.limb(jw[0], jw[1], muz[0], muz[1], 3.0, 2.2, { ...hide, tag: TAG.HEAD, h: 9 });
  const hornS = { ramp: ASH, base: 2, lo: 1, hi: 3, mat: MAT.ACTOR, h: 8, tag: TAG.HORN };
  const horn = (o, far) => {
    const st = far ? { ...hornS, base: 1, lo: 0, hi: 2, h: 5 } : hornS;
    const a = Hh(1 + o, -1.2), b = Hh(-0.4 + o, -5), c = Hh(2.4 + o, -8.6), t = Hh(6 + o, -9.8);
    fig.limb(a[0], a[1], b[0], b[1], 1.9, 1.5, st);
    fig.limb(b[0], b[1], c[0], c[1], 1.5, 1.1, st);
    fig.limb(c[0], c[1], t[0], t[1], 1.1, 0.55, { ...st, base: st.base + 1 });
  };
  horn(2.2, true);
  const skull = { ramp: BONE, base: 3, lo: 1, hi: 4, mat: MAT.ACTOR, h: 12, tag: TAG.SKULL };
  const cr = Hh(2, 1.4);
  fig.ball(cr[0], cr[1], 3.6, 3.3, skull, p.hrot);
  fig.poly([Hh(1, -1.6), Hh(5, -1.2), Hh(10.5, 3.4), Hh(12.2, 6.2), Hh(10.8, 7.8), Hh(7, 6.8), Hh(2, 4.6)], skull, (x, y, u, v) => (v < 0.25 ? 1 : v > 0.8 ? -1 : 0), 0.3);
  const eye = Hh(3.6, 1.4); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) fig.dot(eye[0] + dx, eye[1] + dy, IRON[0], skull, 13); fig.dot(eye[0] + 1, eye[1] + 1, IRON[1], skull, 13);
  const no = Hh(11, 6.2); fig.dot(no[0], no[1], IRON[0], { mat: MAT.ACTOR, tag: TAG.NOSTRIL }, 13); fig.dot(no[0] - 0.9, no[1] + 0.3, IRON[0], { mat: MAT.ACTOR, tag: TAG.NOSTRIL }, 13);
  const sut = Hh(6.5, 2.2); fig.dot(sut[0], sut[1], BONE[1], skull, 13); fig.dot(sut[0] + 1, sut[1] + 1, BONE[1], skull, 13);   // a crack down the nasal bone
  // the lashing: a dark strap across the skull behind the eye
  { const s0 = Hh(1.2, -1.6), s1 = Hh(0.4, 4.6); fig.line(s0[0], s0[1], s1[0], s1[1], IRON[1], { mat: MAT.ACTOR, tag: TAG.SKULL }, 13); }
  horn(0, false);
  const Hn = (x, y) => Hh(x, y);
  void Hn;

  // the broken chain dragging behind the hind shackle (idle and walk only)
  if ((p.chain ?? 0) > 0) {
    const ch = { ramp: ASH, base: 2, mat: MAT.ACTOR_METAL, tag: TAG.CHAIN, flat: true, h: 3 };
    const x0 = p.hn[0] - 3, n = Math.round(5 * p.chain);
    for (let i = 0; i < n; i++) { fig.dot(x0 - i * 2, -1.5 + (i & 1 ? 0 : -0.9), i & 1 ? ASH[3] : ASH[2], ch, 3); fig.dot(x0 - i * 2 - 1, -1.5, ASH[1], ch, 3); }
  }

  fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  return { fig, head: [HD[0], HD[1]], nose: Hh(11, 6), hump: B(1.5, -13) };
}

// ---- poses and clips --------------------------------------------------------------------------------

const BASE = Object.freeze({ root: [0, 0], pitch: 4, head: [0, 0], hrot: 18, fn: [8, 0], ff: [12, 0], hn: [-15, 0], hf: [-11, 0], tail: [-3, 9], flare: 0.25, paw: 0, chain: 1, flick: 0, sag: 0 });
const P = (o) => ({ ...BASE, ...o });
const IDLE_A = P({}), IDLE_B = P({ root: [0, 0.8], head: [0.4, 1.2], hrot: 22, tail: [-4.5, 8], flick: 1, flare: 0.35 });
const IDLE_C = P({ root: [0, 0.4], head: [0.8, -1.4], hrot: 10, tail: [-1.5, 9.5], flare: 0.2 });            // a tired lift of the head
function walkPose(f) {
  // a plodding four-beat walk: hind near, fore near, hind far, fore far
  const st = (k, x0, span) => { const c = ((k % 8) + 8) % 8; if (c < 5) return [x0 + span / 2 - (c / 5) * span, 0]; const t = (c - 5) / 3; return [x0 - span / 2 + t * span, -(c === 6 ? 2.6 : 1.4)]; };
  const bob = f % 4 === 1 ? 0.8 : 0;
  return P({ root: [0, bob], pitch: 4 + (f % 4 < 2 ? 1 : -1), head: [0, bob + (f % 4 === 2 ? 0.8 : 0)], hrot: 18 + (f & 1) * 3, hn: st(f, -15, 8), fn: st(f + 2, 8, 8), hf: st(f + 4, -11, 8), ff: st(f + 6, 12, 8), tail: [-3 - (f % 4 < 2 ? 1 : 0), 9], flick: f & 1, chain: 1 });
}
const NOTICE = P({ root: [-0.6, -0.6], pitch: -2, head: [-0.6, -5.0], hrot: -6, tail: [-5, 4], flare: 0.45, chain: 0.6 });
// wind-up: the weight goes back onto the haunches, the head drops, the near fore hoof scrapes
const PAW_SET = P({ root: [-2.4, 1.2], pitch: 9, head: [0.6, 3.6], hrot: 34, fn: [10, -5.5], ff: [11.5, 0], hn: [-16.5, 0], hf: [-12.5, 0], tail: [-6, 1], flare: 0.6, paw: 1, chain: 0 });
const PAW_FWD = P({ ...PAW_SET, fn: [13.5, -2.2], head: [0.8, 4.2], hrot: 38, flick: 1, flare: 0.75 });
const PAW_SCR = P({ ...PAW_SET, fn: [6.5, -0.4], root: [-2.8, 1.5], head: [1.0, 4.6], hrot: 40, flare: 0.9 });
const PAW_UP = P({ ...PAW_SET, fn: [9.5, -6.4], root: [-3.2, 1.2], head: [0.8, 3.8], hrot: 36, flick: 1, flare: 1 });
const COIL = P({ root: [-4.4, 2.2], pitch: 12, head: [0.4, 4.8], hrot: 42, fn: [7.5, 0], ff: [10.5, 0], hn: [-15.5, 0], hf: [-12, 0], tail: [-7, -3], flare: 1, paw: 1, chain: 0 });
// charge: a gallop. gather (legs under), reach (full stretch, S6 #3), land
const RUN_REACH = P({ root: [1.5, -2.6], pitch: 5, head: [1.4, 3.6], hrot: 30, fn: [19, -5], ff: [22, -2.5], hn: [-24, -3.2], hf: [-21, -5.4], tail: [-9, -4], flare: 1, flick: 0, chain: 0 });
const RUN_LAND = P({ root: [1.0, -0.6], pitch: 9, head: [1.2, 4.6], hrot: 34, fn: [14, 0], ff: [18, -1.4], hn: [-19, -4.4], hf: [-15, -6.2], tail: [-8, -5], flare: 1, flick: 1, chain: 0 });
const RUN_GATH = P({ root: [0.6, 0.6], pitch: 2, head: [1.0, 3.2], hrot: 28, fn: [4, -2.2], ff: [8, -4.4], hn: [-6, 0], hf: [-3, -1.2], tail: [-8, -2], flare: 1, flick: 0, chain: 0 });
const RUN_PUSH = P({ root: [1.2, -1.4], pitch: -2, head: [1.4, 2.6], hrot: 26, fn: [12, -6.4], ff: [15, -7.2], hn: [-13, 0], hf: [-9, 0], tail: [-9, -3], flare: 1, flick: 1, chain: 0 });
// skid: hooves locked ahead, the haunches drop
const SKID_A = P({ root: [-2.6, 2.0], pitch: -10, head: [-0.6, -1.6], hrot: 6, fn: [15, 0], ff: [18, 0], hn: [-10, 0], hf: [-7, 0], tail: [-2, -6], flare: 0.7, chain: 0 });
const SKID_B = P({ root: [-1.4, 1.2], pitch: -4, head: [0, 0.6], hrot: 14, fn: [12, 0], ff: [15, 0], hn: [-13, 0], hf: [-10, 0], tail: [-3, 4], flare: 0.45, chain: 0 });
// stun: it rammed the wall. The skull is knocked askew, the fore legs splay, the head hangs and sways
const STUN_HIT = P({ root: [-3.6, 0.6], pitch: -12, head: [-3.4, -4.8], hrot: -24, fn: [9, 0], ff: [14, -2.5], hn: [-17, 0], hf: [-12, 0], tail: [-1, -7], flare: 0.9, chain: 0 });
const STUN_A = P({ root: [-1.2, 3.4], pitch: 14, head: [-0.6, 7.2], hrot: 52, fn: [13, 0], ff: [16.5, 0], hn: [-15, 0], hf: [-10, 0], tail: [-2, 10], flare: 0.15, chain: 0 });
const STUN_B = P({ ...STUN_A, root: [0.2, 3.0], head: [0.6, 6.4], hrot: 44, pitch: 12, tail: [-4, 9.5], flick: 1 });
const HURT_0 = P({ root: [-1.8, 0.4], pitch: -5, head: [-1.6, -2.6], hrot: 2, tail: [-6, 2], flare: 0.8, chain: 0.6 });
const HURT_1 = P({ root: [-0.8, 0.4], pitch: 1, head: [-0.4, -0.6], hrot: 12, tail: [-4, 7], flare: 0.5, chain: 0.8 });
const STAG_A = P({ root: [-2.2, 2.8], pitch: 10, head: [-0.4, 5.6], hrot: 44, fn: [11, 0], ff: [15.5, 0], hn: [-16.5, 0], hf: [-11, 0], tail: [-2, 10], flare: 0.2, chain: 0.5 });
const STAG_B = P({ ...STAG_A, root: [-0.8, 3.4], pitch: 13, head: [0.8, 6.6], hrot: 50, flick: 1 });
// death: the fore legs fold, it settles onto its chest, the fire goes out
const D_1 = P({ root: [-1.6, 0.6], pitch: -6, head: [-2.0, -3.4], hrot: -4, tail: [-6, 0], flare: 0.9, chain: 0 });
const D_2 = P({ root: [0.4, 3.6], pitch: 14, head: [0.6, 5.0], hrot: 40, fn: [12, 0], ff: [16, 0], hn: [-15, 0], hf: [-11, 0], tail: [-3, 9], flare: 0.5, chain: 0 });
const D_3 = P({ root: [1.0, 7.4], pitch: 16, head: [1.4, 5.8], hrot: 48, fn: [14, 0], ff: [18, 0], hn: [-16, 0], hf: [-10.5, 0], tail: [-3, 7], flare: 0.25, chain: 0, sag: 0.3 });
const D_4 = P({ root: [1.2, 10.2], pitch: 9, head: [2.2, 5.2], hrot: 56, fn: [15.5, 0], ff: [19, 0], hn: [-17.5, 0], hf: [-9.5, 0], tail: [-3, 4.6], flare: 0.08, chain: 0, sag: 0.7 });
const D_5 = P({ root: [1.2, 11.6], pitch: 4, head: [2.8, 4.6], hrot: 62, fn: [16.5, 0], ff: [20, 0], hn: [-18.5, 0], hf: [-9, 0], tail: [-3, 3.4], flare: 0, chain: 0, sag: 1 });

export const CLIPS = {
  idle: { loop: true, frames: [{ pose: IDLE_A, ticks: 24 }, { pose: mixPose(IDLE_A, IDLE_B, 0.5), ticks: 10 }, { pose: IDLE_B, ticks: 26 }, { pose: mixPose(IDLE_B, IDLE_C, 0.5), ticks: 8 }, { pose: IDLE_C, ticks: 16 }, { pose: mixPose(IDLE_C, IDLE_A, 0.5), ticks: 8 }] },
  walk: { loop: true, frames: [0, 1, 2, 3, 4, 5, 6, 7].map((f) => ({ pose: walkPose(f), ticks: 7 })) },
  notice: { span: true, frames: [{ pose: mixPose(IDLE_A, NOTICE, 0.6), w: 4 }, { pose: NOTICE, w: 10 }] },
  // 36 ticks: settle back, three scrapes of the hoof (forward, scrape, up), then the coil
  windup: { span: true, frames: [{ pose: mixPose(NOTICE, PAW_SET, 0.6), w: 3, rim: true }, { pose: PAW_SET, w: 3, rim: true }, { pose: PAW_FWD, w: 3, rim: true }, { pose: PAW_SCR, w: 4, rim: true }, { pose: PAW_UP, w: 3, rim: true }, { pose: PAW_FWD, w: 3, rim: true }, { pose: PAW_SCR, w: 4, rim: true }, { pose: PAW_UP, w: 3, rim: true }, { pose: PAW_FWD, w: 2, rim: true }, { pose: PAW_SCR, w: 3, rim: true }, { pose: COIL, w: 5, rim: true }] },
  charge: { loop: true, frames: [{ pose: RUN_PUSH, ticks: 3, rim: true }, { pose: RUN_REACH, ticks: 4, rim: true }, { pose: RUN_LAND, ticks: 3, rim: true }, { pose: RUN_GATH, ticks: 3, rim: true }] },
  skid: { span: true, frames: [{ pose: SKID_A, w: 12 }, { pose: mixPose(SKID_A, SKID_B, 0.5), w: 8 }, { pose: SKID_B, w: 14 }] },
  stun: { loop: true, frames: [{ pose: STUN_HIT, ticks: 6 }, { pose: mixPose(STUN_HIT, STUN_A, 0.6), ticks: 5 }, { pose: STUN_A, ticks: 16 }, { pose: mixPose(STUN_A, STUN_B, 0.5), ticks: 8 }, { pose: STUN_B, ticks: 16 }, { pose: mixPose(STUN_B, STUN_A, 0.5), ticks: 8 }, { pose: STUN_A, ticks: 16 }, { pose: mixPose(STUN_A, STUN_B, 0.5), ticks: 8 }, { pose: STUN_B, ticks: 16 }, { pose: mixPose(STUN_B, STUN_A, 0.5), ticks: 8 }, { pose: STUN_A, ticks: 13 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 4 }, { pose: mixPose(HURT_0, HURT_1, 0.6), w: 4 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: mixPose(STAG_A, STAG_B, 0.5), ticks: 8 }, { pose: STAG_B, ticks: 12 }, { pose: mixPose(STAG_B, STAG_A, 0.5), ticks: 8 }] },
  death: { span: true, frames: [{ pose: D_1, w: 5 }, { pose: D_2, w: 8 }, { pose: D_3, w: 9 }, { pose: D_4, w: 10 }, { pose: D_5, w: 38 }] },
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

const REF = { ref: 'refs/locked/S6-naraka.png', refRects: { idle: [47, 85, 697, 451], windup: [828, 79, 709, 456], attack: [1591, 73, 756, 462] } };
export const OX_SKULL_WARDEN_ART = Object.freeze({
  type: 'ox_skull_warden', paint: (pose) => paintOx(pose), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER, ...REF,
  strips: { idle: ['idle', [0, 2, 4]], windup: ['windup', [1, 3, 4, 10]], attack: ['charge', [0, 1, 2, 3]], hurt: ['stun', [0, 2, 4]], death: ['death', [0, 1, 2, 3, 4]] },
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 3, 'rimA'], attack: ['charge', 1, 'rimA'] },
});
