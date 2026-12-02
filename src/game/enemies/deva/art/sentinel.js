// Gilded Sentinel: the procedural rig and its clips. Owner: DEVA enemy + boss builder (R5). DOM-free,
// bake time only (frames are painted once per type and cached by ../../art/frames.js).
//
// Reference: refs/locked/S6-deva.png row 1 (crops #1 idle with the glaive upright, #2 the guard with the
// crest-ring glint and the blade rimmed, #3 the sweeping counter slash). INDEX.md / D10 rulings: the
// body is painted in strict PROFILE (the sheet's body is 3/4 front); East-Asian gold lamellar with rose
// cords and cloud-curl pauldrons; a gold mask helm with a small ring ornament and a tall gold crest curl
// (not a plume); never a Western plate knight, a saint's halo or a hoplite (LOCK 6.6).
// No hurt, death or peeled reference exists: those are the builder's. Below 50 % HP the gold has
// peeled (`peeled: true`): plates are missing over the chest and skirt, the umber quilting shows, and the
// crest curl is broken.
//
// Palette (3 ramps, LOCK 1.6): deva.antique_gold (lamellar, crest, crown band, bracers; its two dark
// steps are the boots, gloves, the shaft and the 1 px outline), deva.marble_ivory (helm, face mask,
// cloud-curl pauldrons, quilted sleeves and trousers, the steel of the blade), deva.dusk_rose (garland,
// sash, cords, plate trims, the blade tassel). One emissive weak point at rest (2.4): the crest ring
// holds a faint gold glow; in the 6 f glint it flares. The wrath rim is the glaive (blade + shaft +
// tassel) only, in the counter wind-up and the slash.

import { MAT } from '../../../../engine/art/materials.js';
import { Fig, rampOf, ik2, markRim, mixPose, D2R } from '../../art/paint.js';

const GOLD = rampOf('deva.antique_gold'), ROSE = rampOf('deva.dusk_rose'), IVO = rampOf('deva.marble_ivory');

export const TAG = Object.freeze({ LEG: 1, FAR: 2, SKIRT: 3, TORSO: 4, SASH: 5, ARM: 6, HAND: 7, PAUL: 8, HEAD: 9, CREST: 10, RING: 11, GARLAND: 12, SHAFT: 13, BLADE: 14, TASSEL: 15, FARARM: 16, MASK: 17 });
export const RIM_TAGS = new Set([TAG.BLADE, TAG.SHAFT, TAG.TASSEL]);
const SEP_FRONT = new Set([TAG.ARM, TAG.HAND, TAG.PAUL, TAG.GARLAND, TAG.SHAFT, TAG.BLADE, TAG.HEAD, TAG.SASH, TAG.MASK]);
const SEP_SKIP = new Set([TAG.RING, TAG.CREST]);
export const CANVAS = Object.freeze({ w: 132, h: 84, ax: 54, ay: 76 });

/**
 * @typedef {Object} SentinelPose
 * @property {[number, number]} root hip @property {number} lean shoulders forward of the hip (px)
 * @property {[number, number]} footN @property {[number, number]} footF
 * @property {[number, number]} head offset of the head from its rest place
 * @property {[number, number]} grip near-hand grip on the shaft @property {number} ang glaive angle, deg (0 = blade forward, -90 = blade up)
 * @property {number} farGrip far hand along the shaft from the grip (px, + toward the blade; null = far hand at the hip)
 * @property {number} back shaft behind the grip (px) @property {number} front shaft from the grip to the blade (px)
 * @property {number} [glint] 0..1 the crest ring flares @property {number} [sway] skirt sway px
 * @property {number} [kneel] 0..1 sinks down (death)
 */

/** the curved guandao blade along direction (ux, uy) from its base (bx, by) */
function blade(fig, bx, by, ux, uy, len, peeled) {
  const nx = uy, ny = -ux; // the side the blade's back faces (up when the blade points forward)
  const s = { ramp: IVO, base: 3, lo: 1, hi: 4, mat: MAT.ACTOR_METAL, h: 12, tag: TAG.BLADE };
  const pts = [];
  for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([bx + ux * len * t + nx * 1.0, by + uy * len * t + ny * 1.0]); }
  pts.push([bx + ux * (len + 2.6) + nx * 2.6, by + uy * (len + 2.6) + ny * 2.6]);           // the point, curling back
  for (let k = 8; k >= 0; k--) { const t = k / 8, belly = Math.sin(Math.PI * Math.min(1, t * 1.05)) * 2.2 + 1.0; pts.push([bx + ux * len * t - nx * belly, by + uy * len * t - ny * belly]); }
  fig.poly(pts, s, (x, y) => {
    const px = x + 0.5 - bx, py = y + 0.5 - by, across = px * nx + py * ny;
    if (across > 0.2) return 1;                                                         // the polished back
    if (across < -2.0) return -1;                                                       // the edge
    return peeled ? -1 : 0;
  }, 0.1);
  // the gold guard collar (the tassel hangs from it, painted by the caller)
  fig.ball(bx - ux * 0.6, by - uy * 0.6, 1.6, 1.6, { ramp: GOLD, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_METAL, h: 11, tag: TAG.BLADE });
}

/** a 4-connected 1 px line (cleanup never eats it), its upper side one step lighter */
export function line4(fig, x0, y0, x1, y1, c, cLit, s) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
  let px = Math.floor(fig.ax + x0), py = Math.floor(fig.ay + y0);
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(fig.ax + x0 + (x1 - x0) * (k / n)), y = Math.floor(fig.ay + y0 + (y1 - y0) * (k / n));
    if (x !== px && y !== py) fig.put(x, py, c, s, s.h ?? 10, 0, 0);
    fig.put(x, y, k % 5 === 0 && cLit ? cLit : c, s, s.h ?? 10, 0, 0);
    px = x; py = y;
  }
}

/** @param {SentinelPose} p @param {{ peeled?: boolean, noFloorClip?: boolean }} [o] */
export function paintSentinel(p, o = {}) {
  const peeled = !!o.peeled;
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = GOLD[0];
  const kneel = p.kneel ?? 0, sway = p.sway ?? 0;
  const [rx, ry0] = p.root, ry = ry0 + kneel * 10;
  const S = [rx + 1 + p.lean, ry - 16 + kneel * 2];                  // shoulder (near)
  const Hc = [S[0] + 0.5 + p.head[0], S[1] - 7.5 + p.head[1]];       // head centre
  const tmp = [0, 0, 0, 0];

  const goldS = (tag, base = 2, h = 6, far = false) => ({ ramp: GOLD, base: far ? base - 1 : base, lo: 1, hi: 3, mat: MAT.ACTOR_METAL, h: far ? h - 2 : h, tag });
  const ivoS = (tag, base = 2, h = 5, far = false) => ({ ramp: IVO, base: far ? base - 1 : base, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: far ? h - 2 : h, tag });
  const darkS = (tag, base = 1, h = 6, far = false) => ({ ramp: GOLD, base: far ? Math.max(0, base - 1) : base, lo: 0, hi: 2, mat: MAT.ACTOR, h: far ? h - 2 : h, tag });

  const ga = p.ang * D2R, ux = Math.cos(ga), uy = Math.sin(ga);
  const butt = [p.grip[0] - ux * p.back, p.grip[1] - uy * p.back], bbase = [p.grip[0] + ux * p.front, p.grip[1] + uy * p.front];
  const farHand = p.farGrip === null || p.farGrip === undefined ? [rx - 3, ry - 2] : [p.grip[0] + ux * p.farGrip, p.grip[1] + uy * p.farGrip];

  // ---- legs: baggy ivory trousers bound at the shin, dark boots with upturned toes and a gold cuff ----
  const leg = (hx, foot, far) => {
    ik2(hx, ry + 1, foot[0], foot[1] - 3, 10.5, 10, 1, tmp);
    const tr = ivoS(far ? TAG.FAR : TAG.LEG, 2, 5, far);
    fig.limb(hx, ry + 1, tmp[0], tmp[1], 3.6, 3.2, tr);                                   // thigh (baggy)
    fig.limb(tmp[0], tmp[1], tmp[0] + (tmp[2] - tmp[0]) * 0.5, tmp[1] + (tmp[3] - tmp[1]) * 0.5, 3.2, 2.4, tr);
    const boot = darkS(far ? TAG.FAR : TAG.LEG, 1, 6, far);
    fig.limb(tmp[0] + (tmp[2] - tmp[0]) * 0.45, tmp[1] + (tmp[3] - tmp[1]) * 0.45, tmp[2], tmp[3], 2.3, 2.1, boot);   // boot shaft
    fig.limb(tmp[0] + (tmp[2] - tmp[0]) * 0.42, tmp[1] + (tmp[3] - tmp[1]) * 0.42, tmp[0] + (tmp[2] - tmp[0]) * 0.47, tmp[1] + (tmp[3] - tmp[1]) * 0.47, 2.3, 2.3, goldS(far ? TAG.FAR : TAG.LEG, 2, 7, far));
    fig.limb(foot[0] - 2.4, foot[1] - 1.4, foot[0] + 2.8, foot[1] - 1.3, 1.8, 1.5, boot);
    fig.dot(foot[0] + 4.0, foot[1] - 2.6, GOLD[far ? 1 : 2], boot);                       // the upturned toe
  };
  leg(rx - 3, p.footF, true);

  // far arm (behind the torso): to the far hand
  {
    const sx = S[0] - 3, sy = S[1] + 2;
    ik2(sx, sy, farHand[0], farHand[1], 7.5, 7.5, -1, tmp);
    fig.limb(sx, sy, tmp[0], tmp[1], 2.2, 2.0, goldS(TAG.FARARM, 2, 4, true));
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.9, 1.8, ivoS(TAG.FARARM, 2, 4, true));
    fig.ball(tmp[2], tmp[3], 1.7, 1.7, darkS(TAG.FARARM, 1, 5, true));
  }

  // ---- skirt of lamellar (tassets) over an ivory under-skirt ---------------------------------------
  const hem = ry + 10 - kneel * 3;
  fig.poly([[rx - 6, ry - 3], [rx + 5, ry - 3], [rx + 5 + sway * 0.4, hem + 2], [rx - 7 + sway, hem + 2]], ivoS(TAG.SKIRT, 1, 5), (x, y) => (y > hem ? 0 : -1), 0.3);
  // lamellar: 4 px rows (lit top row, two plate rows, one dark lacing row), plates 4 px wide, staggered
  const lam = (yy, xx) => {
    const row = Math.floor(yy / 4), ry4 = ((yy % 4) + 4) % 4, cx = ((xx + (row & 1) * 2) % 4 + 4) % 4;
    if (ry4 >= 3) return { c: GOLD[1] };
    if (cx < 0.9 && ry4 > 0) return -1;
    return ry4 === 0 && yy < 7 && (row & 1) === 0 ? 1 : 0;
  };
  const skirtPaint = (x0, front) => (x, y, u) => {
    if (y >= hem - 1.5) return { c: ROSE[front ? 3 : 2] };                              // rose hem binding
    if (u < 0.12 || u > 0.9) return { c: ROSE[front ? 2 : 1] };                         // rose cord laced down the panel edges
    const yy = y - (ry - 3), xx = x - x0;
    if (peeled && ((Math.floor(xx / 4) * 7 + Math.floor(yy / 4) * 3) % 5 === 0)) return { c: (Math.floor(yy / 4) & 1) ? IVO[1] : IVO[2] };   // plates gone: the quilting shows
    return lam(yy, xx);
  };
  fig.poly([[rx - 8, ry - 3], [rx + 1, ry - 3], [rx + 1.5 + sway * 0.4, hem], [rx - 11 + sway, hem + 0.5]], goldS(TAG.SKIRT, 1, 6), skirtPaint(rx - 11, false), 0.3);
  leg(rx + 2.5, p.footN, false);
  fig.poly([[rx - 2, ry - 3], [rx + 8.5, ry - 3], [rx + 10.5 + sway * 0.5, hem - 1], [rx - 1.5 + sway * 0.6, hem]], goldS(TAG.SKIRT, 2, 8), skirtPaint(rx - 2, true), 0.3);

  // ---- torso: lamellar cuirass on a quilted ivory coat ---------------------------------------------------
  const chest = [[S[0] - 7.5, S[1] - 0.5], [S[0] + 5.5, S[1] - 1], [S[0] + 8.6, S[1] + 5], [rx + 8.6, ry - 8], [rx + 8.2, ry - 3], [rx - 7.5, ry - 3], [rx - 8.6, ry - 8], [S[0] - 9, S[1] + 4]];
  fig.poly(chest, goldS(TAG.TORSO, 2, 8), (x, y, u) => {
    const yy = y - S[1] - 1, xx = x - S[0] + 9;
    if (peeled && (Math.floor(xx / 4) * 5 + Math.floor(yy / 4) * 3) % 4 === 0 && yy > 4) return { c: (Math.floor(yy / 4) & 1) ? IVO[1] : IVO[2] };
    if (u > 0.84) return { c: GOLD[1] };                                                // the back of the cuirass turns away
    if (u > 0.74) return { c: ROSE[2] };                                                // the rose-laced front edge
    return lam(yy, xx);
  }, 0.35);
  // rose sash and its knot with two hanging cords
  const sashS = { ramp: ROSE, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 9, tag: TAG.SASH };
  fig.poly([[rx - 7.5, ry - 8.5], [rx + 8, ry - 7.5], [rx + 8, ry - 5], [rx - 7.5, ry - 5.5]], sashS, (x, y) => (y > ry - 6.3 ? -1 : 0), 0.3);
  fig.ball(rx + 4.5, ry - 6.5, 2.0, 1.7, sashS);
  fig.limb(rx + 4.2, ry - 5, rx + 3.4 + sway * 0.5, ry + 3, 1.0, 0.9, { ...sashS, base: 2 });
  fig.limb(rx + 5.6, ry - 5, rx + 6.2 + sway * 0.5, ry + 2, 0.9, 0.8, { ...sashS, base: 2 });

  // ---- head: ivory helm with a gold brow band, an ivory face mask, the crest curl and the ring -------------
  fig.ball(Hc[0] - 2.2, Hc[1] + 3.2, 2.6, 2.2, goldS(TAG.HEAD, 1, 9));                   // the neck curtain of the helm
  fig.ball(Hc[0], Hc[1], 4.9, 5.3, goldS(TAG.HEAD, 2, 12), 0, (u, v) => (v < -0.3 && u < 0.3 ? GOLD[3] : u < -0.55 && v > 0 ? GOLD[1] : undefined));
  for (let dx = -4; dx <= 4; dx++) fig.dot(Hc[0] + dx, Hc[1] - 2.8 + (dx < -2 ? 0.6 : 0), ROSE[dx < 0 ? 3 : 2], goldS(TAG.HEAD, 3, 13), 13);   // the rose brow cord
  // the mask: a flat face plate on the front, one dark eye slit, a mouth line
  const maskS = { mat: MAT.ACTOR_METAL, tag: TAG.MASK };
  for (let dy = -2; dy <= 5; dy++) for (let dx = -1; dx <= 6; dx++) {
    const ex = (dx - 2.2) / 3.9, ey = (dy - 1.4) / 4.0;
    if (ex * ex + ey * ey > 1 || (dx < 1 && dy < 1)) continue;
    let c = dy <= 1 ? IVO[3] : IVO[2];
    if (dx <= 0) c = IVO[1];                                                             // the cheek turns into shadow
    if (dx >= 2 && dx <= 5 && dy === 0) c = GOLD[0];                                     // eye slit
    if (dx >= 3 && dx <= 5 && dy === 3) c = IVO[1];                                      // mouth line
    fig.put(Math.floor(fig.ax + Hc[0] + dx), Math.floor(fig.ay + Hc[1] + dy), c, maskS, 13, 0, 0);
  }
  // crest: a tall thin gold curl rising from the crown and rolling forward (snapped short once peeled)
  const crestS = goldS(TAG.CREST, 3, 13);
  const cb = [Hc[0] - 0.6, Hc[1] - 4.8];
  if (!peeled) {
    fig.limb(cb[0], cb[1], cb[0] - 1.0, cb[1] - 3.4, 1.2, 1.1, crestS);
    fig.limb(cb[0] - 1.0, cb[1] - 3.4, cb[0] + 0.8, cb[1] - 5.6, 1.1, 1.1, crestS);
    fig.limb(cb[0] + 0.8, cb[1] - 5.6, cb[0] + 3.0, cb[1] - 4.8, 1.1, 0.9, crestS);
    fig.dot(cb[0] + 3.2, cb[1] - 3.6, GOLD[2], crestS, 13);
  } else {
    fig.limb(cb[0], cb[1], cb[0] - 0.6, cb[1] - 3.2, 1.2, 1.0, crestS);
  }
  // the ring ornament at the back of the helm: a small hollow gold ring, the at-rest emissive weak point
  const glint = p.glint ?? 0, rcx = Hc[0] - 5.6, rcy = Hc[1] - 1.4;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.hypot(dx, dy);
    if (d < 1.3 || d > 2.6) continue;
    const lit = glint > 0 ? (glint > 0.5 ? GOLD[4] : GOLD[3]) : (dy < 0 ? GOLD[3] : GOLD[2]);
    fig.put(Math.floor(fig.ax + rcx + dx), Math.floor(fig.ay + rcy + dy), lit, { mat: MAT.ACTOR_EMISSIVE, tag: TAG.RING }, 12, 0, 0, glint > 0 ? 0.5 + glint * 0.5 : 0.3);
  }
  if (glint > 0.5) for (const [gx, gy] of [[0, -4], [0, 4], [-4, 0], [4, 0], [0, -5], [5, 0]]) fig.put(Math.floor(fig.ax + rcx + gx), Math.floor(fig.ay + rcy + gy), GOLD[4], { mat: MAT.ACTOR_EMISSIVE, tag: TAG.RING }, 12, 0, 0, 0.9);

  // ---- rose garland round the neck: a ring of small wilting flowers ------------------------------------
  const gS = { ramp: ROSE, base: 3, lo: 1, hi: 4, mat: MAT.FOLIAGE, h: 11, tag: TAG.GARLAND };
  const gy0 = S[1] - 0.6;
  for (let k = 0; k <= 5; k++) {
    const t = k / 5, gx = S[0] - 5.5 + t * 12, gy = gy0 + Math.sin(t * Math.PI) * 2.4;
    fig.ball(gx, gy, 2.1, 1.9, { ...gS, base: k === 3 ? 4 : 3 - (k & 1) }, 0, (u, v) => (u * u + v * v < 0.12 ? ROSE[1] : undefined));
  }

  // ---- near pauldron: an ivory cloud curl over a gold plate flap with a rose trim ----------------------
  const flapS = goldS(TAG.PAUL, 2, 12);
  fig.poly([[S[0] - 5.4, S[1] + 2], [S[0] + 5.0, S[1] + 1.4], [S[0] + 5.8, S[1] + 8.4], [S[0] - 4.6, S[1] + 9]], flapS, (x, y) => (y > S[1] + 7.6 ? { c: ROSE[3] } : ((((y - S[1] - 2) % 3) + 3) % 3 < 0.9 ? { c: GOLD[1] } : 1)), 0.3);
  const pS = ivoS(TAG.PAUL, 3, 14);
  fig.ball(S[0] - 3.4, S[1] + 1.8, 4.6, 3.0, pS, -20, (u, v) => {
    const a = Math.atan2(v, u), r = Math.hypot(u, v);
    if (Math.abs(r - (0.42 + 0.14 * Math.sin(a))) < 0.14 && v > -0.5) return IVO[1];   // the cloud curl's groove
    if (peeled && u > 0.2 && v > 0.2) return GOLD[1];
    return undefined;
  });

  // ---- the glaive: a dark shaft with a gold butt cap, the curved blade, the rose tassel ------------------
  const shS = { ramp: GOLD, base: 1, lo: 0, hi: 2, mat: MAT.WOOD, h: 10, tag: TAG.SHAFT };
  line4(fig, butt[0], butt[1], bbase[0], bbase[1], GOLD[1], GOLD[2], shS);
  fig.ball(butt[0], butt[1], 1.0, 1.0, goldS(TAG.SHAFT, 3, 10));
  blade(fig, bbase[0], bbase[1], ux, uy, 13, peeled);
  const tx = bbase[0] - ux * 1.2, ty = bbase[1] - uy * 1.2;
  fig.limb(tx, ty, tx + 0.8, ty + 4.5, 1.0, 0.6, { ramp: ROSE, base: 3, lo: 1, hi: 3, mat: MAT.ACTOR_CLOTH, h: 12, tag: TAG.TASSEL });

  // ---- near arm to the grip (in front of the shaft) ---------------------------------------------------------
  {
    const sx = S[0] + 0.5, sy = S[1] + 3.5;
    ik2(sx, sy, p.grip[0], p.grip[1], 7.5, 7.5, -1, tmp);
    fig.limb(sx, sy, tmp[0], tmp[1], 2.0, 1.8, goldS(TAG.ARM, 2, 13));                 // arm plates
    fig.limb(tmp[0], tmp[1], tmp[2], tmp[3], 1.8, 1.7, ivoS(TAG.ARM, 2, 14));          // quilted sleeve
    fig.limb(tmp[0] + (tmp[2] - tmp[0]) * 0.55, tmp[1] + (tmp[3] - tmp[1]) * 0.55, tmp[2], tmp[3], 1.9, 1.9, goldS(TAG.ARM, 3, 15));   // bracer
    fig.ball(tmp[2], tmp[3], 1.9, 1.9, darkS(TAG.HAND, 1, 15));
  }

  if (!o.noFloorClip) fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  return { fig, head: [Hc[0], Hc[1]], blade: [bbase[0] + ux * 13, bbase[1] + uy * 13], ring: [rcx, rcy] };
}

// ---- poses ----------------------------------------------------------------------------------------------
const BASE = Object.freeze({ root: [-2, -22], lean: 0.5, footN: [5, 0], footF: [-8, 0], head: [0, 0], grip: [11, -27], ang: -90, back: 24, front: 36, farGrip: null, glint: 0, sway: 0, kneel: 0, lie: 0 });
const B = (o) => ({ ...BASE, ...o });
const IDLE_A = B({});
const IDLE_B = B({ root: [-2, -21.5], head: [0, 0.6], grip: [9, -25.5], sway: 0.4 });
const NOTICE = B({ root: [-2, -22], head: [0.6, -0.4], grip: [10, -27], ang: -84, lean: 1.6 });
// glint: the glaive comes down level, two hands; the crest ring flares (6 f)
const GUARD_A = B({ root: [-3, -20], lean: 2.5, footN: [7, 0], footF: [-9, 0], head: [0.4, 0.4], grip: [8, -27], ang: -32, back: 26, front: 28, farGrip: -11, sway: -0.6 });
const GLINT_0 = B({ ...GUARD_A, glint: 1, grip: [8.5, -27.5], ang: -40 });
const GLINT_1 = B({ ...GUARD_A, glint: 0.4 });
const GUARD_B = B({ ...GUARD_A, root: [-3, -19.6], grip: [8, -26.6], ang: -31, head: [0.4, 0.8] });
// counter wind-up: the blade swung back high over the near shoulder, weight on the back foot
const WIND = B({ root: [-4.5, -20.5], lean: -1.5, footN: [7, 0], footF: [-10, 0], head: [-0.4, 0], grip: [1, -33], ang: -150, back: 24, front: 30, farGrip: -10, sway: 1 });
const WIND_B = B({ ...WIND, grip: [0.5, -33.6], ang: -153, root: [-4.8, -20.3] });
// the slash: a sweeping low arc forward (ref #3): mid-swing, full extension low, follow-through
const SL_0 = B({ root: [-1, -20], lean: 3.5, footN: [9, 0], footF: [-9, 0], head: [0.6, 0.6], grip: [10, -28], ang: -60, back: 24, front: 30, farGrip: -9, sway: -1 });
const SL_1 = B({ root: [1, -17], lean: 6, footN: [12, 0], footF: [-11, 0], head: [1.2, 1.4], grip: [16, -21], ang: 8, back: 26, front: 28, farGrip: -10, sway: -1.6 });
const SL_2 = B({ root: [1.4, -16.6], lean: 6.5, footN: [12, 0], footF: [-11, 0], head: [1.4, 1.8], grip: [15, -17], ang: 30, back: 26, front: 28, farGrip: -10, sway: -0.8 });
// open (30 f recovery): the blade dragged low behind the lunge, chest exposed
const OPEN_A = B({ root: [1, -17.5], lean: 5, footN: [12, 0], footF: [-11, 0], head: [1.2, 1.6], grip: [13, -15], ang: 36, back: 26, front: 28, farGrip: null, sway: 0.4 });
const OPEN_B = B({ ...OPEN_A, root: [0.4, -18.4], head: [1.0, 1.0], grip: [12.5, -15.6], ang: 30 });
const HURT_0 = B({ root: [-4, -21], lean: -2.5, head: [-1.4, -0.8], grip: [6, -25], ang: -100, sway: 1.4 });
const HURT_1 = B({ root: [-3, -21.6], lean: -0.8, head: [-0.6, 0], grip: [8, -25.5], ang: -94, sway: 0.8 });
const STAG_A = B({ root: [-3, -19], lean: 2, head: [1, 2.2], grip: [8, -18], ang: -70, back: 26, front: 30, sway: 1, footN: [6, 0], footF: [-8, 0] });
const STAG_B = B({ ...STAG_A, root: [-2.4, -18.6], head: [1.4, 2.8], grip: [8.6, -17.4], ang: -66, sway: -0.6 });
function walkPose(f) {
  const foot = (k) => { const c = ((k % 6) + 6) % 6; if (c < 3) return [5 - c * 4, 0]; const t = (c - 2) / 3; return [-5 + t * 10, -(c === 4 ? 2.5 : 1.2)]; };
  const n = foot(f), fr = foot(f + 3), bob = f % 3 === 1 ? -0.8 : 0;
  return B({ root: [-2, -22 + bob], footN: [n[0] + 1.5, n[1]], footF: [fr[0] - 3, fr[1]], sway: Math.sin((f / 6) * Math.PI * 2) * 1.2, grip: [9, -26 + bob], ang: -90 + (f % 2), head: [0, bob < 0 ? 0.4 : 0] });
}
// death: drops to one knee leaning on the glaive, then folds forward; the gold flakes away (dissolve)
const D_1 = B({ root: [-3, -20], lean: -1, head: [-1, 0.6], grip: [8, -24], ang: -96, sway: 1 });
const D_2 = B({ root: [-1, -15], lean: 3, head: [1, 2], footN: [7, 0], footF: [-6, -1], grip: [9, -18], ang: -84, kneel: 0.3 });
const D_3 = B({ root: [0, -11], lean: 6, head: [2.4, 4], footN: [8, 0], footF: [-5, 0], grip: [10, -12], ang: -60, kneel: 0.6, sway: -1 });
const D_4 = B({ root: [1, -8], lean: 9, head: [3.4, 6.4], footN: [9, 0], footF: [-6, 0], grip: [14, -5], ang: -12, kneel: 0.8, sway: -1 });

const C = (pose, ticks, extra) => ({ pose, ticks, ...extra });
export const CLIPS = {
  idle: { loop: true, frames: [C(IDLE_A, 30), C(mixPose(IDLE_A, IDLE_B, 0.5), 10), C(IDLE_B, 30), C(mixPose(IDLE_B, IDLE_A, 0.5), 10)] },
  walk: { loop: true, frames: [0, 1, 2, 3, 4, 5].map((f) => ({ pose: walkPose(f), ticks: 8 })) },
  notice: { span: true, frames: [{ pose: mixPose(IDLE_A, NOTICE, 0.5), w: 4 }, { pose: NOTICE, w: 10 }] },
  glint: { span: true, frames: [{ pose: mixPose(NOTICE, GUARD_A, 0.6), w: 2 }, { pose: GLINT_0, w: 2 }, { pose: GLINT_1, w: 2 }] },
  guard: { loop: true, frames: [C(GUARD_A, 14), C(GUARD_B, 12)] },
  counter_wind: { loop: true, frames: [C(mixPose(GUARD_A, WIND, 0.6), 3, { rim: true }), C(WIND, 4, { rim: true }), C(WIND_B, 4, { rim: true })] },
  slash: { span: true, frames: [{ pose: SL_0, w: 1, rim: true }, { pose: SL_1, w: 3, rim: true }, { pose: SL_2, w: 3, rim: true }] },
  open: { loop: true, frames: [C(OPEN_A, 16), C(OPEN_B, 14)] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 5 }, { pose: HURT_1, w: 6 }] },
  stagger: { loop: true, frames: [C(STAG_A, 12), C(mixPose(STAG_A, STAG_B, 0.5), 8), C(STAG_B, 12), C(mixPose(STAG_B, STAG_A, 0.5), 8)] },
  death: { span: true, frames: [{ pose: D_1, w: 6 }, { pose: D_2, w: 8 }, { pose: D_3, w: 10 }, { pose: D_4, w: 46 }] },
};
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

export const REF = Object.freeze({ ref: 'refs/locked/S6-deva.png', refRects: { idle: [332, 20, 279, 621], windup: [936, 80, 617, 561], attack: [1629, 110, 715, 531] } });
export const STRIPS = Object.freeze({ idle: ['idle', [0, 2]], windup: ['glint', [1, 2]], guard: ['guard', [0, 1]], counter: ['counter_wind', [1, 2]], attack: ['slash', [0, 1, 2]], open: ['open', [0]], hurt: ['hurt', [0, 1]], death: ['death', [0, 1, 2, 3]] });
