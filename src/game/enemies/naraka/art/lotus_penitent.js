// Lotus Penitent: the procedural rig and its clips. Owner: NARAKA enemy builder (R5). DOM-free, bake time.
//
// Reference: refs/locked/S6-naraka.png row 3 (crops #7 idle: a hunched figure of violet-blue ice, coral cracks
// in the skin, a crown of ice petals off its back; #8 wind-up: the petals open wide, the cracks brighten and
// spread over the whole body; #14 attack: the bloom, the body thrown open, a coral heart). INDEX.md rulings: the
// sheet's bloom flings ~12 shards, the lock says 8 (the hazard system flies 8); its 1x noise (12.5 % isolated
// pixels) is NOT copied: the ice is painted as calm 2-3 step facets, the cracks as connected 1 px lines.
//
// Reading (WORLD_BIBLE §6.2, §13 rule 3): a soul of Utpala, the blue-lotus cold hell, frozen until its skin split
// like petals. It suffers; the bloom is its body coming apart. No claws, no fangs, a face bowed in pain.
//
// Palette (3 ramps + emissive): naraka.lotus_ice (body and petals; violet-blue, never cyan, LOCK 3.2),
// naraka.frost_lavender (the petals' lit edges and tips), naraka.bloodlotus_coral (the cracks: the emissive weak
// point that also IS the tell, WORLD_BIBLE §10 rule 10). Outline: abyss ink (one step under the darkest ice).
// Thawed (inside warm light): the body one step paler, the cracks dull, the petals droop and drip.

import { MAT } from '../../../../engine/art/materials.js';
import { RAMPS } from '../../../../engine/art/palette.js';
import { Fig, ik2, markRim, mixPose, D2R } from '../../art/paint.js';

const ICE = RAMPS['naraka.lotus_ice'], FROST = RAMPS['naraka.frost_lavender'], CORAL = RAMPS['naraka.bloodlotus_coral'], INK = RAMPS['naraka.abyss_ink'];

export const TAG = Object.freeze({ BODY: 1, LEGN: 2, LEGF: 3, ARMN: 4, ARMF: 5, HEAD: 6, PETAL: 7, PETALF: 8, CRACK: 9, HEART: 10, FACE: 11 });
/** the wind-up rims the petal crown and the head (S6 #8): the body that is about to break */
export const RIM_TAGS = new Set([TAG.PETAL, TAG.PETALF, TAG.HEAD]);
export const RIM_INNER = null;
const SEP_FRONT = new Set([TAG.ARMN, TAG.LEGN, TAG.HEAD, TAG.PETAL]), SEP_SKIP = new Set([TAG.CRACK, TAG.HEART, TAG.FACE]);
export const CANVAS = Object.freeze({ w: 84, h: 66, ax: 40, ay: 60 });
const L = Object.freeze({ thigh: 7.2, shin: 7.6, upper: 6.8, fore: 6.8, spine: 13 });

/**
 * @typedef {Object} LotusPose
 * @property {[number, number]} hip @property {number} lean deg, + = forward @property {[number, number]} fn @property {[number, number]} ff
 * @property {[number, number]} hn hand from the shoulder @property {[number, number]} hf @property {number} head deg, + = bowed
 * @property {number} open 0..1 petal spread @property {number} crack 0..1 crack spread and glow @property {number} [thaw] 0..1
 * @property {number} [spent] 0..1 the petals are gone (after the bloom) @property {number} [heart] 0..1 the chest thrown open
 */

/** @param {LotusPose} p */
export function paintLotus(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = INK[0];
  const thaw = p.thaw ?? 0, spent = p.spent ?? 0;
  const la = p.lean * D2R, ux = Math.sin(la), uy = -Math.cos(la), fx = Math.cos(la), fy = Math.sin(la);
  const [rx, ry] = p.hip;
  const at = (u, f) => [rx + ux * u + fx * f, ry + uy * u + fy * f];
  const tmp = [0, 0, 0, 0];
  const lift = thaw > 0.5 ? 1 : 0;                                                 // thawed: one step paler
  const body = { ramp: ICE, base: 3, lo: 1, hi: 4, mat: MAT.ACTOR, h: 6, tag: TAG.BODY };
  const far = { ramp: ICE, base: 2, lo: 0, hi: 3, mat: MAT.ACTOR, h: 3, tag: TAG.LEGF, far: true };
  const SH = at(L.spine - 1.6, 1.4), SHf = at(L.spine - 2.2, 3.4), NK = at(L.spine + 0.6, 2.8);

  const leg = (H, foot, isFar) => {
    ik2(H[0], H[1], foot[0], foot[1] - 1.1, L.thigh, L.shin, 1, tmp);
    const s = isFar ? far : { ...body, tag: TAG.LEGN, h: 7 };
    fig.limb(H[0], H[1], tmp[0], tmp[1], 2.3, 1.7, s);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.7, 1.3, s);
    fig.limb(tmp[2] - 0.8, tmp[3] + 0.4, tmp[2] + 2.4, tmp[3] + 0.6, 1.2, 1.0, { ...s, base: s.base - 1 });
    return [tmp[0], tmp[1], tmp[2], tmp[3]];
  };
  const arm = (S, hand, isFar) => {
    ik2(S[0], S[1], S[0] + hand[0], S[1] + hand[1], L.upper, L.fore, -1, tmp);
    const s = isFar ? { ...far, tag: TAG.ARMF } : { ...body, tag: TAG.ARMN, h: 9 };
    fig.limb(S[0], S[1], tmp[0], tmp[1], 1.9, 1.5, s);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.5, 1.3, s);
    fig.ball(tmp[2] + 0.3, tmp[3] + 0.6, 1.6, 1.9, s);                              // a heavy frozen hand
    return [tmp[0], tmp[1], tmp[2], tmp[3]];
  };

  // the petal crown: shards fanning up and back from the shoulders (far ones first, a step darker)
  const P0 = at(L.spine - 2.5, -3.2), open = p.open * (1 - spent);
  const petal = (k, n, isFar) => {
    // fanned up and BACK from behind the shoulders (S6 #7), so the bowed head stays in front of the crown
    // far shards fan all round the back and over the crown (S6 #7: a lotus behind the bowed head); near ones stay
    // on the back half so the face stays clear; the bloom's tell opens them wider
    const span = isFar ? 150 + open * 60 : 80 + open * 50, a0 = isFar ? -200 - open * 20 : -196 - open * 16;
    const a = (a0 + (k / (n - 1)) * span) * D2R + (thaw * 0.6);
    const len = (isFar ? 10 : 13) * (0.75 + 0.35 * ((k * 37) % 7) / 6) * (1 + open * 0.25) * (1 - spent * 0.7);
    const w = isFar ? 1.8 : 2.2, ca = Math.cos(a), sa = Math.sin(a);
    const bx = P0[0] + ca * 2, by = P0[1] + sa * 2, tx = bx + ca * len, ty = by + sa * len + thaw * 3, px = -sa * w, py = ca * w;
    const alt = (Math.round(k * 2) & 1) ? -1 : 0;                                // neighbouring shards one step apart
    const s = { ramp: ICE, base: (isFar ? 2 : 3) + alt, lo: isFar ? 1 : 2, hi: 4, mat: MAT.ACTOR, h: isFar ? 4 : 10, tag: isFar ? TAG.PETALF : TAG.PETAL };
    fig.poly([[bx + px, by + py], [bx + (tx - bx) * 0.55 + px * 1.2, by + (ty - by) * 0.55 + py * 1.2], [tx, ty], [bx + (tx - bx) * 0.55 - px * 0.9, by + (ty - by) * 0.55 - py * 0.9], [bx - px, by - py]], s,
      (x, y, u, v) => {
        // a lit edge on the side toward the light, a frost tip; one dark spine down the middle
        const along = ((x - bx) * ca + (y - by) * sa) / len, side = (x - bx) * -sa + (y - by) * ca;
        if (along > 0.82) return { c: isFar ? FROST[1] : FROST[3] };
        if (Math.abs(side) < 0.45) return { c: ICE[isFar ? 1 : 2] };                  // spine
        return side < 0 ? 1 : 0;
      }, 0.2);
  };
  const nF = 7, nN = 5;
  for (let k = 0; k < nF; k++) petal(k, nF, true);

  // far leg and arm
  leg([rx - 1.2, ry], p.ff, true);
  arm(SHf, p.hf, true);

  // torso: a bowed barrel of ice
  fig.limb(rx, ry - 1, NK[0], NK[1] + 1.4, 4.2, 3.7, { ...body, h: 6 });
  // near leg
  const ln = leg([rx + 1.2, ry], p.fn, false);
  // the near petals over the shoulder
  for (let k = 0; k < nN; k++) petal(k + 0.5, nN + 0.5, false);

  // head: bowed forward and down, a face of ice with coral slits for eyes and mouth (pain, not menace)
  const hr = p.head * D2R, hc = Math.cos(hr), hs = Math.sin(hr);
  const HC = [NK[0] + 2.6, NK[1] - 2.2];
  const Hh = (x, y) => [HC[0] + x * hc - y * hs, HC[1] + x * hs + y * hc];
  const hd = Hh(0.4, 0);
  fig.ball(hd[0], hd[1], 3.4, 3.9, { ...body, base: 3, tag: TAG.HEAD, h: 12 }, p.head * 0.5);
  const cr = Math.min(1, p.crack * (1 - thaw * 0.6));
  const ce = (k) => ({ mat: MAT.ACTOR_EMISSIVE, tag: TAG.FACE, e: 0.3 + 0.6 * k });
  { const e = Hh(2.2, -0.8); fig.dot(e[0], e[1], cr > 0.6 ? CORAL[4] : CORAL[3], ce(cr), 12); const m = Hh(2.4, 1.8); fig.dot(m[0], m[1], CORAL[2], ce(cr * 0.6), 12); fig.dot(m[0] - 0.8, m[1] + 0.4, CORAL[2], ce(cr * 0.6), 12); }

  // near arm hanging in front
  const an = arm(SH, p.hn, false);

  // the cracks: connected 1 px coral lines over the torso and limbs; they lengthen with `crack` (the tell)
  const cs = (k) => ({ mat: MAT.ACTOR_EMISSIVE, tag: TAG.CRACK, e: 0.25 + 0.65 * k });
  const crackLine = (pts, k0) => {
    const n = pts.length - 1, upto = Math.max(1, Math.round(n * Math.min(1, 0.35 + cr * 0.8)));
    for (let i = 0; i < upto; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const hot = i < 1 + cr * 2 ? 1 : 0;
      fig.line(x0, y0, x1, y1, hot && cr > 0.5 ? CORAL[4] : hot ? CORAL[3] : CORAL[2], cs(cr * (hot ? 1 : 0.6) * k0), 11);
    }
  };
  const c0 = at(L.spine - 6, 2.2);
  crackLine([c0, at(L.spine - 3.5, 3.6), at(L.spine - 1, 2.8), at(L.spine + 0.6, 3.4)], 1);
  crackLine([c0, at(L.spine - 8.5, 3.8), at(L.spine - 11, 2.6), at(2, 3.4)], 1);
  crackLine([c0, at(L.spine - 6.5, 0), at(L.spine - 4, -1.6)], 0.8);
  crackLine([[ln[0], ln[1]], [ln[0] + 0.8, ln[1] + 3], [ln[2] - 0.4, ln[3] - 2]], 0.7);
  crackLine([[an[0], an[1]], [an[0] + 0.6, an[1] + 2.5], [an[2], an[3] - 1]], 0.7);
  // the bloom: the chest thrown open round a coral heart (S6 #14)
  if ((p.heart ?? 0) > 0) {
    // a small coral heart with its cracks thrown out over the chest like the veins of a petal
    const hc0 = at(L.spine - 5.5, 2.6), r = 1.2 + p.heart * 1.3;
    fig.ball(hc0[0], hc0[1], r, r * 1.1, { ramp: CORAL, base: 3, lo: 2, hi: 4, mat: MAT.ACTOR_EMISSIVE, tag: TAG.HEART, h: 12, e: 0.85 }, 0, (u, v, q) => (q < 0.5 ? CORAL[4] : undefined));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.4, l = 3 + p.heart * 3 + (k & 1) * 1.5; fig.line(hc0[0], hc0[1], hc0[0] + Math.cos(a) * l, hc0[1] + Math.sin(a) * l, k & 1 ? CORAL[3] : CORAL[4], cs(1), 12); }
  }
  fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  return { fig, head: HC, heart: at(L.spine - 5.5, 2.6) };
}

// ---- poses and clips ------------------------------------------------------------------------------------------

const BASE = Object.freeze({ hip: [0, -15], lean: 22, fn: [4, 0], ff: [-4.5, 0], hn: [2, 10.5], hf: [4, 10], head: 30, open: 0.25, crack: 0.25, thaw: 0, spent: 0, heart: 0 });
const P = (o) => ({ ...BASE, ...o });
const IDLE_A = P({}), IDLE_B = P({ hip: [0, -14.6], lean: 25, head: 36, hn: [2.4, 11], hf: [4.2, 10.4], crack: 0.32, open: 0.3 });
function walkPose(f, thaw = 0) {
  // a shamble: the near foot drags, the body lurches over it
  const ph = (f / 6) * Math.PI * 2, s = Math.sin(ph), c = Math.cos(ph);
  return P({ hip: [0, -15 + Math.abs(s) * 1.1 + thaw * 1.5], lean: 24 + c * 3, fn: [s * 4.5, c > 0.2 ? -1.2 : 0], ff: [-s * 4, c < -0.2 ? -1 : 0], hn: [2 + c * 1.5, 10.5 + thaw], hf: [4 - c, 10], head: 32 + s * 3 + thaw * 8, thaw, open: 0.25 - thaw * 0.2, crack: 0.25 - thaw * 0.15 });
}
const NOTICE = P({ lean: 12, head: 12, crack: 0.45, open: 0.4, hn: [3, 8], hf: [5, 8] });
// the tell: the petals open and the cracks run over the whole body (600 ms, S6 #8)
const WIND = (k) => P({ lean: 8 - k * 4, head: 6 - k * 6, hip: [-0.5 * k, -15.4], open: 0.45 + k * 0.55, crack: 0.45 + k * 0.55, hn: [5 + k, 2 - k * 3], hf: [7, 1 - k * 2], fn: [5.5, 0], ff: [-5.5, 0] });
// the bloom: the crown flung off, the body thrown open
const BLOOM_0 = P({ lean: -6, head: -10, hip: [-1, -15.8], open: 1, crack: 1, spent: 0.8, heart: 1, hn: [6, -5], hf: [8, -4], fn: [6, 0], ff: [-6, 0] });
const BLOOM_1 = P({ lean: 10, head: 18, hip: [0, -14.8], open: 0, crack: 0.6, spent: 1, heart: 0.5, hn: [4, 6], hf: [5, 6], fn: [5, 0], ff: [-5, 0] });
const HURT_0 = P({ lean: 4, head: 4, hip: [-1.2, -15.2], crack: 0.6, hn: [0, 9], hf: [2, 9] });
const HURT_1 = P({ lean: 18, head: 24, crack: 0.4 });
const STAG_A = P({ lean: 40, head: 50, hip: [0.4, -12.5], crack: 0.15, hn: [4, 12], hf: [5, 12], open: 0.1 });
const STAG_B = P({ ...STAG_A, lean: 36, head: 44, hip: [0, -13] });
const THAW_A = P({ thaw: 1, lean: 30, head: 46, hip: [0, -13.6], open: 0, crack: 0.08, hn: [3, 12], hf: [4, 12] });
const THAW_B = P({ ...THAW_A, hip: [0, -13.2], head: 50 });
const D_1 = P({ lean: -4, head: -6, hip: [-1, -15.4], crack: 0.9, open: 0.6 });
const D_2 = P({ lean: 30, head: 40, hip: [0, -10.5], fn: [5, 0], ff: [-2, 0], crack: 0.5, open: 0.4, spent: 0.4, hn: [6, 9], hf: [7, 8] });
const D_3 = P({ lean: 58, head: 54, hip: [0.5, -7], fn: [5, 0], ff: [-1, 0], crack: 0.2, open: 0.2, spent: 0.8, hn: [10, 6], hf: [11, 5] });
const D_4 = P({ lean: 74, head: 60, hip: [1, -5.5], fn: [4, 0], ff: [-2, 0], crack: 0, open: 0, spent: 1, hn: [12, 4], hf: [12, 4] });

export const CLIPS = {
  idle: { loop: true, frames: [{ pose: IDLE_A, ticks: 30 }, { pose: mixPose(IDLE_A, IDLE_B, 0.5), ticks: 10 }, { pose: IDLE_B, ticks: 30 }, { pose: mixPose(IDLE_B, IDLE_A, 0.5), ticks: 10 }] },
  walk: { loop: true, frames: [0, 1, 2, 3, 4, 5].map((f) => ({ pose: walkPose(f), ticks: 9 })) },
  walk_thaw: { loop: true, frames: [0, 1, 2, 3, 4, 5].map((f) => ({ pose: walkPose(f, 1), ticks: 12 })) },
  thaw: { loop: true, frames: [{ pose: THAW_A, ticks: 22 }, { pose: THAW_B, ticks: 22 }] },
  notice: { span: true, frames: [{ pose: mixPose(IDLE_A, NOTICE, 0.6), w: 4 }, { pose: NOTICE, w: 10 }] },
  windup: { span: true, frames: [{ pose: WIND(0), w: 4, rim: true }, { pose: WIND(0.35), w: 4, rim: true }, { pose: WIND(0.7), w: 4, rim: true }, { pose: WIND(1), w: 6, rim: true }] },
  bloom: { span: true, frames: [{ pose: BLOOM_0, w: 5 }, { pose: mixPose(BLOOM_0, BLOOM_1, 0.5), w: 3 }, { pose: BLOOM_1, w: 4 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 4 }, { pose: mixPose(HURT_0, HURT_1, 0.6), w: 4 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: mixPose(STAG_A, STAG_B, 0.5), ticks: 8 }, { pose: STAG_B, ticks: 12 }, { pose: mixPose(STAG_B, STAG_A, 0.5), ticks: 8 }] },
  death: { span: true, frames: [{ pose: D_1, w: 6 }, { pose: D_2, w: 10 }, { pose: D_3, w: 10 }, { pose: D_4, w: 32 }] },
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

const REF = { ref: 'refs/locked/S6-naraka.png', refRects: { idle: [192, 1274, 348, 483], windup: [948, 1219, 409, 538], attack: [1758, 1232, 372, 525] } };
export const LOTUS_PENITENT_ART = Object.freeze({
  type: 'lotus_penitent', paint: (pose) => paintLotus(pose), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER, ...REF,
  strips: { idle: ['idle', [0, 2]], windup: ['windup', [0, 2, 3]], attack: ['bloom', [0, 1, 2]], thaw: ['thaw', [0, 1]], death: ['death', [0, 1, 2, 3]] },
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 3, 'rimA'], attack: ['bloom', 0, 'plain'] },
});
