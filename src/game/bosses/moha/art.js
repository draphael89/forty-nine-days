// Moha: the procedural rigs and clips (the sleeper, the boar, the dark boar, the piglet). Owner: DEVA
// enemy + boss builder (R5). DOM-free, bake time (view.js paints each clip frame once and caches it).
//
// Reference: refs/locked/S7-moha.png (#1 the sleeping king with the golden mask, #2 the mask cracking to
// a boar snout with gold flakes, #3 the crowned boar's wind-up with tusks and hooves rimmed, #4 the near-
// black hunting boar with a fading gold ring, #5 the sleeping pearl piglet). D10 / INDEX rulings, all
// applied here: the sheet's styling is European, so NO gothic throne (the throne is the arena's, a deva-
// palace seat with upswept eaves, arena.js), NO ermine (a collar of wilting roses: the deva garlands that
// fade as a god falls), NO Western crown (a low gold diadem with two upswept roof-curl tips and a lotus
// plate); the crown jewels are rose, never magenta; the sheet faces right and so do these frames (the
// view flips them to face the hero); the P3 ring is thin and BROKEN, never a full nimbus behind the head.
// Respect (WORLD_BIBLE §13): a fat slumped sleeper in a mask, no meditation pose, no mudra, no ushnisha;
// the pig is a teaching symbol and may be fought.
//
// Palettes (LOCK 1.6, at most 3 ramps a figure):
//   sleeper     deva.dusk_rose (robe), deva.antique_gold (mask, diadem, chains, cuffs, slippers),
//               deva.marble_ivory (hands, the robe's pale lining)          outline: rose 0
//   boar        deva.decay_umber (hide), deva.dusk_rose (the robe over its back), deva.antique_gold
//               (diadem, gilded tusks, the eye, cord)                      outline: umber 0
//   dark boar   deva.decay_umber steps 0-1 only + an emissive antique_gold ring (broken) and eye glint
//   piglet      ui.pickup_pearl + deva.dusk_haze, emissive (a being of light)
// Rig space: origin on the floor under the figure's centre, +x = the way it faces, y up negative.
// Wrath rim (LOCK 2.4): the orb hand in the Golden Orb wind-up; tusks + front hooves in the scrape, the
// charge, the twitch and the hunt run.

import { MAT } from '../../../engine/art/materials.js';
import { Fig, rampOf, ik2, markRim, mixPose, D2R } from '../../enemies/art/paint.js';

const ROSE = rampOf('deva.dusk_rose'), GOLD = rampOf('deva.antique_gold'), IVO = rampOf('deva.marble_ivory');
const UMB = rampOf('deva.decay_umber'), PEARL = rampOf('ui.pickup_pearl'), HAZE = rampOf('deva.dusk_haze');

export const TAG = Object.freeze({ ROBE: 1, BELLY: 2, LEG: 3, ARM: 4, HAND: 5, HEAD: 6, MASK: 7, CROWN: 8, COLLAR: 9, CHAIN: 10, FAR: 11,
  HIDE: 12, SNOUT: 13, TUSK: 14, HOOF: 15, EAR: 16, EYE: 17, RING: 18, PIG: 19, CRACK: 20, TAIL: 21, MANE: 22 });
const RIM_KING = new Set([TAG.HAND]);
const RIM_BOAR = new Set([TAG.TUSK, TAG.HOOF, TAG.SNOUT]);
export const CANVAS = Object.freeze({ w: 176, h: 176, ax: 88, ay: 168 });

const S = (ramp, base, tag, h = 6, o = {}) => ({ ramp, base, lo: o.lo ?? 1, hi: o.hi ?? 3, mat: o.mat ?? MAT.ACTOR_CLOTH, h, tag, flat: o.flat, far: o.far });

// ---- the diadem: a low gold band, two upswept roof-curl tips, a lotus plate with a rose stone ---------
function diadem(fig, cx, cy, w, tilt, emis = 0) {
  const gs = S(GOLD, 3, TAG.CROWN, 18, { mat: MAT.ACTOR_METAL });
  const c = Math.cos(tilt * D2R), s = Math.sin(tilt * D2R);
  const P = (x, y) => [cx + x * c - y * s, cy + x * s + y * c];
  fig.poly([P(-w, 0), P(w, 0), P(w, -3), P(-w, -3)], gs, (x, y, u) => (u > 0.75 ? -1 : 0), 0.4);
  // the two upswept tips, curling outward like palace eaves
  for (const sd of [-1, 1]) {
    const a = P(sd * (w - 0.5), -2.5), b = P(sd * (w + 1.2), -5), d = P(sd * (w + 3), -5.4);
    fig.limb(a[0], a[1], b[0], b[1], 1.0, 0.8, gs);
    fig.limb(b[0], b[1], d[0], d[1], 0.8, 0.6, gs);
  }
  // the lotus plate (three petals) with a rose stone
  const t0 = P(0, -3), t1 = P(-2, -5.5), t2 = P(2, -5.5), t3 = P(0, -7.5);
  fig.poly([t0, t1, t3, t2], gs, () => 1, 0.4);
  const st = P(0, -4.6);
  fig.put(Math.floor(fig.ax + st[0]), Math.floor(fig.ay + st[1]), ROSE[3], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.CROWN }, 19, 0, 0, emis || 0.3);
}

// ---- the sleeper on the throne -------------------------------------------------------------------------
/**
 * @typedef {Object} KingPose
 * @property {number} belly 0..1 swell (snore inhale) @property {number} nod head drop px @property {number} tilt head tilt deg (+ = back)
 * @property {[number, number]} hand near hand @property {number} rise 0..1 half-risen (the wake) @property {number} [crack] 0..1 the mask cracks to the boar
 * @property {number} [glow] 0..1 the mask glows (Dreams) @property {number} [glint] 0..1 the orb hand glints
 * @property {number} [slump] 0..1 slumps forward (stagger)
 */
export function paintKing(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = ROSE[0];
  const rise = p.rise ?? 0, slump = p.slump ?? 0, b = p.belly ?? 0, crack = p.crack ?? 0;
  // seated: hips on the throne's seat (38 px above the dais), reclined, the belly forward over the lap
  const hip = [-10 + rise * 8, -42 - rise * 14];
  const chest = [hip[0] + 4 + slump * 10 + rise * 6, hip[1] - 30 + slump * 6];
  const head = [chest[0] + 4 + slump * 5, chest[1] - 22 + (p.nod ?? 0) + slump * 6];
  const knee = [hip[0] + 34 + rise * 2, hip[1] + 4 - rise * 4];
  const ankle = [knee[0] + 2, -5];
  const tmp = [0, 0, 0, 0];
  const R = (base, tag, h, o = {}) => S(ROSE, base, tag, h, { hi: 3, ...o });

  // far arm (behind the body, resting on the far armrest)
  fig.limb(chest[0] - 6, chest[1] + 4, chest[0] - 12, chest[1] + 22, 6, 5.5, R(1, TAG.FAR, 4, { far: true, lo: 0 }));
  fig.limb(chest[0] - 12, chest[1] + 22, chest[0] + 6, chest[1] + 30, 5.5, 5, R(1, TAG.FAR, 4, { far: true, lo: 0 }));
  fig.ball(chest[0] + 8, chest[1] + 30, 3.4, 2.8, S(IVO, 2, TAG.FAR, 4, { lo: 1, hi: 2, mat: MAT.ACTOR_SKIN }));
  // the far leg: a shadowed shin behind the near one
  fig.limb(knee[0] - 4, knee[1] - 2, ankle[0] - 6, ankle[1], 7, 6, R(1, TAG.FAR, 4, { far: true, lo: 0 }));
  fig.ball(ankle[0] - 3, -2.4, 6, 2.6, S(GOLD, 1, TAG.FAR, 4, { mat: MAT.ACTOR_METAL }));

  // the reclined torso: one big calm mass, lit along its upper back edge (the sun is behind him)
  fig.ball(chest[0] - 2, chest[1] + 6, 17, 20, R(2, TAG.ROBE, 9), -12, (u, v) => (u < -0.55 && v < 0.3 ? ROSE[3] : v > 0.55 ? ROSE[1] : undefined));
  // the lap: thighs forward to the knees (the robe falls over them)
  fig.limb(hip[0], hip[1], knee[0], knee[1], 14, 11, R(2, TAG.LEG, 10));
  // the robe's skirt falling from the knees to the dais, its pale lining at the open edge
  fig.poly([[knee[0] - 14, knee[1] - 4], [knee[0] + 10, knee[1] - 6], [knee[0] + 13, -4], [knee[0] + 4, -2], [knee[0] - 6, -3], [knee[0] - 16, -6]], R(2, TAG.LEG, 11), (x, y, u, v) => (u > 0.82 ? { c: IVO[2] } : u > 0.7 ? 1 : v > 0.75 ? -1 : 0), 0.4);
  fig.ball(ankle[0] + 5, -2.6, 7, 2.8, S(GOLD, 2, TAG.LEG, 12, { mat: MAT.ACTOR_METAL }));
  // the belly: the widest mass, round, stretched robe, a gold seam down its front
  const bc = [hip[0] + 16 + b * 3, hip[1] - 12 - b * 2], br = [17 + b * 5, 16 + b * 4];
  fig.ball(bc[0], bc[1], br[0], br[1], R(2, TAG.BELLY, 14), 0, (u, v) => {
    if (Math.abs(u - 0.42 + v * 0.2) < 0.06 && v > -0.8) return GOLD[2];                  // the seam
    if (u < -0.1 && v < -0.2 && u * u + v * v < 0.5) return ROSE[3];                      // lit dome
    if (v > 0.55) return ROSE[1];
    return undefined;
  });

  // gold chains across the chest
  for (let r = 0; r < 2; r++) for (let k = 0; k <= 14; k++) {
    const t = k / 14, x = chest[0] - 4 + t * 18, y = chest[1] + 8 + r * 5 + Math.sin(t * Math.PI) * (5 + r * 3);
    fig.dot(x, y, (k + r) % 3 ? GOLD[2] : GOLD[3], S(GOLD, 2, TAG.CHAIN, 15, { mat: MAT.ACTOR_METAL }), 15);
  }

  // the near arm: a wide rose sleeve, a gold cuff, the pale hand on the armrest (or lifted for the orb)
  const sh = [chest[0] + 2, chest[1] + 2];
  ik2(sh[0], sh[1], p.hand[0], p.hand[1], 18, 17, 1, tmp);
  fig.limb(sh[0], sh[1], tmp[0], tmp[1], 6.5, 6, R(2, TAG.ARM, 18));
  fig.limb(tmp[0], tmp[1], tmp[2] - (tmp[2] - tmp[0]) * 0.15, tmp[3] - (tmp[3] - tmp[1]) * 0.15, 6.4, 5.6, R(3, TAG.ARM, 19));
  const cuff = [tmp[2] - (tmp[2] - tmp[0]) * 0.2, tmp[3] - (tmp[3] - tmp[1]) * 0.2];
  fig.ball(cuff[0], cuff[1], 3.8, 4.4, S(GOLD, 2, TAG.ARM, 20, { mat: MAT.ACTOR_METAL }));
  const glint = p.glint ?? 0;
  fig.ball(p.hand[0] + 2, p.hand[1], 4.6, 3.4, S(IVO, 3, TAG.HAND, 21, { lo: 2, hi: 3, mat: MAT.ACTOR_SKIN }), 0, (u, v) => (v > 0.4 ? IVO[2] : undefined));
  if (glint > 0) for (const [gx, gy] of [[0, -6], [0, -9], [-3, -7], [3, -7]]) fig.put(Math.floor(fig.ax + p.hand[0] + 2 + gx), Math.floor(fig.ay + p.hand[1] + gy), GOLD[4], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.HAND }, 22, 0, 0, 0.9 * glint);

  // the head: a rose head-cloth falling behind, the golden sleeping mask (closed eyes), the diadem
  const glow = p.glow ?? 0, tilt = p.tilt ?? 0;
  fig.ball(head[0] - 5, head[1] + 4, 8, 10, R(1, TAG.HEAD, 16, { lo: 0, hi: 2 }), -10);
  const ms = S(GOLD, 3, TAG.MASK, 20, { mat: MAT.ACTOR_METAL });
  fig.ball(head[0] + 1, head[1], 7.5, 9, ms, tilt, (u, v, q, nx, ny, nz, x, y) => {
    const e = glow > 0 ? { c: v < -0.1 ? GOLD[4] : GOLD[3], e: 0.35 + glow * 0.5 } : undefined;
    if (v > -0.22 && v < -0.06 && u > 0.1 && u < 0.62) return GOLD[1];                   // the closed eye
    if (u > 0.78 && v > -0.12 && v < 0.3) return GOLD[2];                                // the nose
    if (v > 0.44 && v < 0.56 && u > 0.3 && u < 0.66) return GOLD[1];                     // the sleeping mouth
    if (crack > 0 && Math.abs(((Math.floor(x * 0.7 + y) % 6) + 6) % 6) < 1 && u > 0.6 - crack) return GOLD[0];   // cracks run back from the face
    if (crack > 0.6 && u > 0.3 && v > 0.05) return GOLD[1];                              // the boar's brown snout shows through
    if (e) return e;
    if (u < -0.35) return GOLD[2];
    return undefined;
  });
  // a collar of wilting roses round the throat (the deva garland; never ermine)
  for (let k = 0; k < 6; k++) {
    const t = k / 5, x = head[0] - 9 + t * 18, y = head[1] + 10 + Math.sin(t * Math.PI) * 3;
    const pale = k % 3 === 1;
    fig.ball(x, y, 3.4, 2.9, S(pale ? IVO : ROSE, pale ? 2 : 3, TAG.COLLAR, 21, { hi: 3 }), k * 40, (u, v) => (u * u + v * v < 0.16 ? (pale ? IVO[1] : ROSE[1]) : v > 0.55 ? ROSE[1] : undefined));
  }
  // the wake: the boar pushes out through the cracked mask (a brown snout, an ivory tusk, gold flakes falling)
  if (crack > 0.45) {
    const t = Math.min(1, (crack - 0.45) / 0.55), sx = head[0] + 4, sy = head[1] + 3;
    const sn = S(GOLD, 1, TAG.CRACK, 22, { lo: 0, hi: 2, mat: MAT.ACTOR });
    fig.limb(sx, sy, sx + 6 + t * 8, sy + 1 + t * 2, 4.2, 3.4, sn);
    fig.ball(sx + 7 + t * 8, sy + 1.5 + t * 2, 2.0, 3.0, { ...sn, base: 2 }, 0, (u, v) => (Math.abs(u) < 0.4 && Math.abs(Math.abs(v) - 0.35) < 0.2 ? GOLD[0] : undefined));
    const tk = S(IVO, 3, TAG.CRACK, 23, { lo: 2, hi: 3, mat: MAT.ACTOR });
    fig.limb(sx + 3 + t * 6, sy + 4, sx + 6 + t * 7, sy - 1, 1.2, 0.6, tk);
    for (let k = 0; k < 4; k++) fig.dot(head[0] + 6 + k * 3, head[1] + 10 + k * 5 + (k & 1) * 2, GOLD[3], S(GOLD, 3, TAG.CRACK, 24, { mat: MAT.ACTOR_METAL }), 24);
  }
  diadem(fig, head[0] + 0.5, head[1] - 7.5, 6, tilt * 0.6, glow > 0 ? 0.8 : 0.3);

  fig.cleanup();
  fig.separate(new Set([TAG.ARM, TAG.HAND, TAG.COLLAR, TAG.BELLY, TAG.MASK, TAG.CROWN, TAG.CHAIN, TAG.LEG]), new Set([TAG.CROWN, TAG.CHAIN]));
  fig.finishOutline();
  markRim(fig, RIM_KING);
  return { fig, head, hand: [p.hand[0] + 2, p.hand[1] - 4] };
}

// ---- the boar -------------------------------------------------------------------------------------------
/**
 * @typedef {Object} BoarPose
 * @property {number} bob body rise px @property {number} pitch body tilt deg (+ = nose down)
 * @property {[number, number][]} feet four feet [farHind, nearHind, farFore, nearFore] (rig px, y = 0 on the floor)
 * @property {number} head head drop px @property {number} [ear] 0..1 ear twitch @property {number} [mouth] 0..1
 * @property {boolean} [dark] the P3 silhouette @property {number} [ring] 0..1 the broken ring's strength
 * @property {number} [tail] tail swing @property {number} [scale] < 1 while it shrinks @property {number} [down] 0..1 knocked down (stagger)
 */
export function paintBoar(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  const dark = !!p.dark, k = p.scale ?? 1, down = p.down ?? 0;
  fig.outline = UMB[0];
  const hide = dark ? { ramp: UMB, base: 1, lo: 0, hi: 1 } : { ramp: UMB, base: 3, lo: 1, hi: 4 };
  const H = (tag, h, o = {}) => ({ ...hide, mat: MAT.ACTOR, h, tag, ...o });
  const bob = p.bob ?? 0;
  const dy = (bob + down * 18) * k;
  // body frame: small haunches behind, the great shoulder hump in front (a boar is all front)
  const hipC = [-32 * k, -46 * k + dy], shC = [12 * k, -54 * k + dy];
  const tmp = [0, 0, 0, 0];
  const leg = (top, foot, tag, far, fore) => {
    const L1 = (fore ? 15 : 16) * k, L2 = (fore ? 15 : 15) * k;
    ik2(top[0], top[1], foot[0] * k, foot[1] * k - 4 * k, L1, L2, fore ? 1 : -1, tmp);
    const st = H(far ? TAG.FAR : TAG.LEG, far ? 3 : 7, far ? { base: Math.max(0, hide.base - 1), far: true } : {});
    // the upper leg is a muscle mass that melts into the body, the lower leg a short thin shank
    fig.limb(top[0], top[1] - 4 * k, tmp[0], tmp[1], (fore ? 9.5 : 11) * k, 4.2 * k, st);
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 3.4 * k, 2.4 * k, { ...st, base: Math.max(0, st.base - (dark ? 0 : 1)) });
    // the cloven hoof: two dark toes and a dew claw
    const hs = { ...st, base: dark ? 0 : 0, lo: 0, hi: dark ? 1 : 1, tag: fore && !far ? TAG.HOOF : st.tag };
    fig.ball(foot[0] * k + 2.0 * k, foot[1] * k - 2.2 * k, 3.0 * k, 2.2 * k, hs);
    fig.dot(foot[0] * k + 4.4 * k, foot[1] * k - 1, UMB[0], hs, 4);
    fig.dot(tmp[2] - 2 * k, tmp[3] + 1 * k, UMB[dark ? 0 : 1], hs, 4);
  };
  const F = p.feet;
  leg([hipC[0] + 4 * k, hipC[1] + 8 * k], F[0], TAG.FAR, true, false);
  leg([shC[0] - 4 * k, shC[1] + 18 * k], F[2], TAG.FAR, true, true);
  // tail: a thin rope with a tuft, from the haunch
  const tb = [hipC[0] - 16 * k, hipC[1] - 6 * k], tt = [tb[0] - 7 * k, tb[1] + (9 + (p.tail ?? 0)) * k];
  fig.limb(tb[0], tb[1], tt[0], tt[1], 1.4 * k, 1.0 * k, H(TAG.TAIL, 4));
  fig.ball(tt[0], tt[1] + 1 * k, 2 * k, 2.6 * k, H(TAG.TAIL, 4, { base: Math.max(0, hide.base - 1) }));
  // the body masses: haunch, barrel, hump; the coat lit along the top, dark beneath
  const bodyS = H(TAG.HIDE, 10);
  // coat: dark belly, and long bristle strokes running back and down (clustered 3-4 px strokes, never flecks)
  const coat = (u, v, q, nx, ny, nz, x, y) => {
    if (v > 0.45) return UMB[dark ? 0 : 2];
    if (!dark && v > -0.6 && ((Math.floor(x * 0.5 + y * 0.9) % 7 + 7) % 7) === 0 && ((Math.floor(y / 3) + Math.floor(x / 5)) & 1)) return UMB[2];
    return undefined;
  };
  fig.ball(hipC[0], hipC[1], 18 * k, 18 * k, bodyS, 0, coat);
  fig.ball((hipC[0] + shC[0]) / 2, hipC[1] + 2 * k, 26 * k, 18 * k, bodyS, -6, coat);
  fig.ball(shC[0], shC[1], 24 * k, 28 * k, bodyS, -12, (u, v) => (v < -0.55 && ((Math.floor((u + 1) * 7) & 1) === 0) ? UMB[dark ? 0 : 2] : coat(u, v)));
  // the mane: a bristle ridge along the hump
  for (let i = 0; i < 10; i++) { const t = i / 9, x = shC[0] - 24 * k + t * 36 * k, y = shC[1] - 22 * k - Math.sin(t * Math.PI) * 6 * k + t * 4 * k; fig.limb(x, y + 4 * k, x - 3 * k, y - (2 + (i % 3) * 1.5) * k, 1.8 * k, 0.6 * k, H(TAG.MANE, 12, { base: Math.max(0, hide.base - 1) })); }
  if (!dark) {
    // the royal robe thrown over the back: it drapes with the body, torn along the hem, a gold border
    const rs = S(ROSE, 2, TAG.ROBE, 13);
    const top = (x) => { const t = (x - (hipC[0] - 14 * k)) / ((shC[0] + 6 * k) - (hipC[0] - 14 * k)); return hipC[1] - 15 * k + (shC[1] - 25 * k - (hipC[1] - 15 * k)) * Math.max(0, Math.min(1, t)) - Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 4 * k; };
    const x0 = Math.floor(hipC[0] - 15 * k), x1 = Math.ceil(shC[0] + 8 * k);
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const ty = top(x);
      // the hem: deeper over the barrel, torn into uneven tongues
      const tongue = ((Math.floor((x - x0) / (5 * k)) * 7) % 5) * 1.2 * k;
      const by = ty + (18 + Math.sin(t * Math.PI) * 10) * k + tongue;
      for (let y = Math.floor(ty); y <= Math.ceil(by); y++) {
        if (!fig.covered(Math.floor(fig.ax + x), Math.floor(fig.ay + y)) && y > ty + 3) continue;   // only over the body (the cloth lies on it)
        let c = y < ty + 4 * k ? ROSE[3] : ROSE[2];
        const fold = ((Math.floor((x - x0) / (7 * k)) * 5) % 3) === 0 && y > ty + 6 * k;   // hanging folds
        if (fold) c = ROSE[1];
        if (y > by - 2.2 * k) c = GOLD[2];
        else if (y > by - 4 * k) c = ROSE[1];
        if (t > 0.9 && y < by - 2 * k) c = GOLD[3];
        fig.put(Math.floor(fig.ax + x), Math.floor(fig.ay + y), c, rs, 13, 0, 0);
      }
    }
    // wilting roses at the throat where the robe is tied
    for (let i = 0; i < 4; i++) fig.ball(shC[0] + 14 * k - i * 1.5 * k, shC[1] - 10 * k + i * 6 * k, 2.8 * k, 2.6 * k, S(ROSE, 3, TAG.COLLAR, 15), i * 30, (u, v) => (u * u + v * v < 0.2 ? ROSE[1] : undefined));
  }
  leg([hipC[0] + 6 * k, hipC[1] + 10 * k], F[1], TAG.LEG, false, false);
  leg([shC[0] + 2 * k, shC[1] + 20 * k], F[3], TAG.LEG, false, true);
  // the head: a heavy wedge held low, the snout disc, gilded tusks curving up, the small eye, the ear
  const hd = [shC[0] + 30 * k, shC[1] + (12 + (p.head ?? 0)) * k];
  const headS = H(TAG.HIDE, 14);
  // the skull: a heavy wedge from the hump's front down to the snout; a deep jaw; the brow over a small eye
  const P = (x, y) => [hd[0] + x * k, hd[1] + y * k];
  fig.poly([P(-20, -18), P(-6, -17), P(8, -9), P(20, 0), P(25, 3), P(26, 11), P(16, 15), P(4, 18), P(-10, 17), P(-20, 8)], headS, (x, y, u, v) => {
    if (v < 0.2) return 1;                                                                   // the lit brow line
    if (v > 0.8) return -1;                                                                  // under the jaw
    if (!dark && ((Math.floor((x - hd[0]) * 0.6 - (y - hd[1])) % 6 + 6) % 6) === 0 && u < 0.6) return -1;   // cheek bristles
    return 0;
  }, 0.45);
  // the lower jaw and the lip line
  fig.limb(P(-4, 14)[0], P(-4, 14)[1], P(18, 13)[0], P(18, 13)[1], 3.2 * k, 2.4 * k, { ...headS, base: Math.max(0, hide.base - 1) });
  for (let x = -2; x <= 18; x++) fig.dot(hd[0] + x * k, hd[1] + (10 - x * 0.05) * k, UMB[dark ? 0 : 1], headS, 14);
  // the snout disc, end-on: a pale rim, two dark nostrils
  fig.ball(hd[0] + 25 * k, hd[1] + 7 * k, 2.6 * k, 4.6 * k, { ...headS, tag: TAG.SNOUT, base: dark ? 1 : 4, lo: dark ? 0 : 2, hi: dark ? 1 : 4 }, 0, (u, v) => (Math.abs(u) < 0.45 && Math.abs(Math.abs(v) - 0.35) < 0.18 ? UMB[0] : undefined));
  // tusks: gilded, curving up and back from the lower jaw in a crescent
  const tuskS = dark ? { ramp: UMB, base: 1, lo: 0, hi: 1, mat: MAT.ACTOR, h: 16, tag: TAG.TUSK } : S(GOLD, 3, TAG.TUSK, 16, { mat: MAT.ACTOR_METAL, hi: 4 });
  fig.limb(P(14, 13)[0], P(14, 13)[1], P(19, 8)[0], P(19, 8)[1], 1.7 * k, 1.3 * k, tuskS);
  fig.limb(P(19, 8)[0], P(19, 8)[1], P(18, 2)[0], P(18, 2)[1], 1.3 * k, 0.8 * k, tuskS);
  fig.limb(P(18, 2)[0], P(18, 2)[1], P(15, -1)[0], P(15, -1)[1], 0.8 * k, 0.5 * k, tuskS);
  const ea = (p.ear ?? 0) * 18;
  fig.poly([[hd[0] - 15 * k, hd[1] - 15 * k], [hd[0] - 6 * k, hd[1] - 16 * k], [hd[0] - 13 * k - Math.sin(ea * D2R) * 6 * k, hd[1] - (28 - ea * 0.25) * k]], H(TAG.EAR, 16, { base: Math.max(0, hide.base - 1) }), (x, y, u) => (u > 0.55 ? -1 : 0), 0.2);
  // the small eye under a heavy brow (a dark socket with a gold glint)
  fig.dot(hd[0] + 3 * k, hd[1] - 6 * k, UMB[0], headS, 15); fig.dot(hd[0] + 4 * k, hd[1] - 6 * k, UMB[0], headS, 15);
  fig.put(Math.floor(fig.ax + hd[0] + 4 * k), Math.floor(fig.ay + hd[1] - 7 * k), dark ? GOLD[2] : GOLD[3], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.EYE }, 16, 0, 0, dark ? 0.55 : 0.4);
  if (!dark && k > 0.6) diadem(fig, hd[0] - 6 * k, hd[1] - 15 * k, 5 * k, -16, 0.3);
  if (dark && (p.ring ?? 0) > 0) {
    // the broken ring: a thin arc above the hump, open in two places, emissive gold, fading with p.ring
    const cx = shC[0] - 2 * k, cy = shC[1] - 20 * k, R = 28 * k;
    for (let a = -200; a <= 20; a += 1.0) {
      if ((a > -150 && a < -128) || (a > -40 && a < -26)) continue;
      const x = cx + Math.cos(a * D2R) * R, y = cy + Math.sin(a * D2R) * R * 0.85;
      fig.put(Math.floor(fig.ax + x), Math.floor(fig.ay + y), GOLD[3], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.RING }, 18, 0, 0, 0.35 + 0.6 * p.ring);
    }
  }
  fig.clipToFloor();
  fig.cleanup();
  fig.separate(new Set([TAG.LEG, TAG.ROBE, TAG.SNOUT, TAG.TUSK, TAG.COLLAR, TAG.EAR, TAG.CROWN]), new Set([TAG.RING, TAG.EYE, TAG.CROWN]));
  fig.finishOutline();
  markRim(fig, RIM_BOAR);
  return { fig, head: hd };
}

// ---- the piglet of light -----------------------------------------------------------------------------------
export function paintPiglet(p) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = HAZE[0];
  const br = p.breath ?? 0, e = 0.25;   // a being of light, but never pure white (LOCK 3.5): its own light carries the glow
  const ps = { ramp: [HAZE[0], HAZE[1], HAZE[2], PEARL[0]], base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_EMISSIVE, h: 6, tag: TAG.PIG };
  // curled asleep: a round body, the head tucked in front, an ear, a curl of tail
  fig.ball(-2, -6 - br * 0.5, 10, 6 + br * 0.4, ps, 0, (u, v) => ({ c: v < -0.3 ? PEARL[0] : v > 0.4 ? HAZE[1] : HAZE[2], e }));
  fig.ball(8, -4.5, 5, 4, ps, 0, (u, v) => ({ c: u > 0.6 ? HAZE[1] : v < -0.2 ? PEARL[0] : HAZE[2], e }));
  fig.ball(11.5, -3.5, 1.6, 2.0, ps, 0, () => ({ c: HAZE[2], e }));                         // snout
  fig.poly([[5, -8], [8, -9], [6, -12]], ps, () => ({ c: HAZE[2], e }), 0.2);              // ear
  fig.put(Math.floor(fig.ax + 9), Math.floor(fig.ay - 6), HAZE[1], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.PIG }, 8, 0, 0, 0.3);   // closed eye
  fig.limb(-12, -7, -14, -9, 0.8, 0.6, ps);
  fig.cleanup();
  fig.finishOutline();
  return { fig, head: [8, -5] };
}

// ---- poses -----------------------------------------------------------------------------------------------------
const K0 = Object.freeze({ belly: 0, nod: 0, tilt: 8, hand: [26, -50], rise: 0, crack: 0, glow: 0, glint: 0, slump: 0 });
const K = (o) => ({ ...K0, ...o });
const stand = () => [[-36, 0], [-24, 0], [10, 0], [22, 0]];
const B0 = Object.freeze({ bob: 0, pitch: 0, feet: stand(), head: 0, ear: 0, mouth: 0, dark: false, ring: 0, tail: 0, scale: 1, down: 0 });
const Bp = (o) => ({ ...B0, ...o });
function trot(f, dark = false, ring = 0) {
  const ph = (i) => (f / 4 + [0, 0.5, 0.5, 0][i]) % 1;
  const ft = (base, i) => { const t = ph(i); const sw = t < 0.5 ? -6 + t * 24 : 6 - (t - 0.5) * 24; return [base + sw, t < 0.5 ? -Math.sin(t * Math.PI * 2) * 4 : 0]; };
  return Bp({ feet: [ft(-36, 0), ft(-24, 1), ft(16, 2), ft(28, 3)], bob: (f & 1) ? -1.5 : 0, tail: (f & 1) * 3, dark, ring });
}
function gallop(f, dark = false, ring = 0) {
  // gather / reach: hind feet under the body, then everything stretched out
  const G = [
    Bp({ feet: [[-20, 0], [-14, 0], [6, -6], [14, -10]], bob: -2, head: 4, tail: -4 }),
    Bp({ feet: [[-34, -4], [-28, 0], [26, 0], [34, -2]], bob: -6, head: 2, tail: -6 }),
    Bp({ feet: [[-44, -6], [-38, -2], [30, -6], [40, -10]], bob: -8, head: 1, tail: -8 }),
    Bp({ feet: [[-30, 0], [-22, -2], [20, 0], [30, 0]], bob: -2, head: 4, tail: -5 }),
  ];
  return { ...G[f % 4], dark, ring };
}
const SCRAPE = [Bp({ feet: [[-36, 0], [-24, 0], [16, 0], [32, -6]], head: 8, ear: 0.2 }), Bp({ feet: [[-36, 0], [-24, 0], [16, 0], [22, 0]], head: 9, ear: 0.4 }), Bp({ feet: [[-38, 0], [-26, 0], [14, 0], [34, -4]], head: 8, bob: 1 })];
const TWITCH = [Bp({ dark: true, ring: 1, ear: 1, head: 2 }), Bp({ dark: true, ring: 1, ear: 0, head: 9, bob: 2 })];

const C = (pose, ticks, extra) => ({ pose, ticks, ...extra });
/** clip -> { kind: 'king' | 'boar' | 'piglet', loop | span, frames } */
export const CLIPS = {
  sleep: { kind: 'king', loop: true, frames: [C(K({}), 40), C(K({ belly: 0.25, nod: 0.6 }), 30), C(K({ belly: 0.4, nod: 1 }), 40), C(K({ belly: 0.2, nod: 0.5 }), 30)] },
  inhale: { kind: 'king', span: true, frames: [{ pose: K({ belly: 0.5, tilt: 14 }), w: 2 }, { pose: K({ belly: 0.8, tilt: 20, nod: -1 }), w: 3 }, { pose: K({ belly: 1, tilt: 24, nod: -2 }), w: 4 }] },
  exhale: { kind: 'king', span: true, frames: [{ pose: K({ belly: 0.6, tilt: 4, nod: 1 }), w: 2 }, { pose: K({ belly: 0.1, tilt: 0, nod: 2 }), w: 5 }] },
  dream_tell: { kind: 'king', span: true, frames: [{ pose: K({ glow: 0.4, tilt: 14 }), w: 3 }, { pose: K({ glow: 1, tilt: 18, nod: -1 }), w: 3 }, { pose: K({ glow: 0.7, tilt: 16 }), w: 3 }] },
  dream_cast: { kind: 'king', span: true, frames: [{ pose: K({ glow: 1, tilt: 6 }), w: 2 }, { pose: K({ glow: 0.3, tilt: 8, nod: 1 }), w: 4 }] },
  orb_tell: { kind: 'king', span: true, frames: [{ pose: K({ hand: [26, -64] }), w: 2, rim: true }, { pose: K({ hand: [30, -74], glint: 0.6 }), w: 3, rim: true }, { pose: K({ hand: [31, -76], glint: 1 }), w: 3, rim: true }] },
  orb_cast: { kind: 'king', span: true, frames: [{ pose: K({ hand: [34, -70] }), w: 2 }, { pose: K({ hand: [26, -60] }), w: 4 }] },
  slump: { kind: 'king', loop: true, frames: [C(K({ slump: 0.8, nod: 4, tilt: -10 }), 20), C(K({ slump: 1, nod: 5, tilt: -12 }), 20)] },
  wake: { kind: 'king', span: true, frames: [{ pose: K({ crack: 0.3, tilt: 0 }), w: 2 }, { pose: K({ crack: 0.7, rise: 0.4, tilt: -4 }), w: 3 }, { pose: K({ crack: 1, rise: 0.9, tilt: -8, hand: [30, -60] }), w: 3 }] },
  land: { kind: 'boar', span: true, frames: [{ pose: Bp({ feet: [[-30, -8], [-22, -6], [20, -2], [30, 0]], bob: -6, head: 6 }), w: 2 }, { pose: Bp({ bob: 4, head: 8 }), w: 2 }, { pose: Bp({}), w: 3 }] },
  boar_idle: { kind: 'boar', loop: true, frames: [C(Bp({}), 24), C(Bp({ bob: 1, head: 1, tail: 2 }), 18), C(Bp({ bob: 0, head: 2, tail: 4 }), 24)] },
  scrape: { kind: 'boar', loop: true, frames: SCRAPE.map((p) => C(p, 6, { rim: true })) },
  charge: { kind: 'boar', loop: true, frames: [0, 1, 2, 3].map((f) => C(gallop(f), 4, { rim: true })) },
  stun: { kind: 'boar', loop: true, frames: [C(Bp({ head: 10, bob: 3, ear: 0.6 }), 10), C(Bp({ head: 11, bob: 4, ear: 0.2 }), 10)] },
  boar_down: { kind: 'boar', loop: true, frames: [C(Bp({ down: 0.8, head: 12, feet: [[-40, 0], [-28, 0], [18, 0], [32, 0]] }), 18), C(Bp({ down: 0.9, head: 13, feet: [[-40, 0], [-28, 0], [18, 0], [32, 0]] }), 18)] },
  trot: { kind: 'boar', loop: true, frames: [0, 1, 2, 3].map((f) => C(trot(f), 7)) },
  dark_shake: { kind: 'boar', span: true, frames: [{ pose: Bp({ head: 4, ear: 1 }), w: 2 }, { pose: Bp({ dark: true, ring: 0.6, head: 3 }), w: 2 }, { pose: Bp({ dark: true, ring: 1, head: 2 }), w: 3 }] },
  twitch: { kind: 'boar', span: true, frames: TWITCH.map((p, i) => ({ pose: p, w: 2 + i, rim: true })) },
  hunt_run: { kind: 'boar', loop: true, frames: [0, 1, 2, 3].map((f) => C(gallop(f, true, 1), 4, { rim: true })) },
  dark_idle: { kind: 'boar', loop: true, frames: [C(Bp({ dark: true, ring: 1 }), 24), C(Bp({ dark: true, ring: 0.8, bob: 1, head: 1 }), 20)] },
  dark_down: { kind: 'boar', loop: true, frames: [C(Bp({ dark: true, ring: 0.6, down: 0.85, head: 12, feet: [[-40, 0], [-28, 0], [18, 0], [32, 0]] }), 20)] },
  sigh: { kind: 'boar', span: true, frames: [{ pose: Bp({ dark: true, ring: 0.5, head: 6, bob: -2 }), w: 2 }, { pose: Bp({ dark: true, ring: 0.3, head: 12, bob: 4, down: 0.4 }), w: 3 }] },
  shrink: { kind: 'boar', span: true, frames: [0.8, 0.6, 0.42, 0.28].map((s, i) => ({ pose: Bp({ dark: true, ring: 0.2, head: 10, down: 0.6, scale: s }), w: 2 + i })) },
  piglet: { kind: 'piglet', loop: true, frames: [C({ breath: 0 }, 30), C({ breath: 1 }, 30)] },
};
/** P3: the boar clips the dark form uses instead */
export const DARK_OF = Object.freeze({ boar_idle: 'dark_idle', boar_down: 'dark_down', recover: 'dark_idle' });

export function paintClipFrame(clip, frame) {
  const c = CLIPS[clip];
  return c.kind === 'king' ? paintKing(frame.pose) : c.kind === 'boar' ? paintBoar(frame.pose) : paintPiglet(frame.pose);
}

export const REF = Object.freeze({ ref: 'refs/locked/S7-moha.png', refRects: { seated: [79, 367, 610, 809], wake: [728, 367, 541, 803], scrape: [1319, 636, 591, 522], hunt: [1937, 615, 490, 538], piglet: [2465, 1003, 222, 154] } });
