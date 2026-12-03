// Needle-Neck preta: the procedural rig and its clips. Owner: ENEMY builder (R4). DOM-free, bake time.
//
// Reference: refs/locked/S6-preta.png row 1 (crops #1 idle, #2 wind-up, #3 attack; game grid
// S6-preta_game.png, needle-neck idle = 38 px). Motion: refs/motion/preta-{idle,lunge,death}
// (beats and timing from each CRITIQUE.md; the drafts' joint angles were not usable as extracted).
// Hurt was REJECTED by the motion critic (it read as a grab), so it is hand-keyed here: torso
// knocked back, head snapped up and back, arms trailing BEHIND.
//
// The far-leg fault the critiques describe (far leg extracted one bone down, knee bending the
// wrong way, flipping sign between keys) cannot occur in this rig: both legs are two-bone IK from
// their own hip to a keyed ankle, with the same forward knee bend, and the far leg is the near
// leg's twin drawn one ramp step darker. Feet are keyed in world space, so a planted foot stays
// on its pixel through a stance change (no skating); steps lift the foot.
//
// A suffering being, not a demon (respect rules): starved limbs, a belly it can never fill with
// a coal in it, a hanging head. No horns, no claws beyond thin fingers, no snarl at rest.
//
// Palette (LOCK 1.6, at most 3 ramps + emissive): preta.bone_ochre (body), preta.soot (sockets,
// mouth, coal), preta.lantern_vermilion (the ember, emissive). Wrath magenta only in rim variants.

import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { Fig, rampOf, band, ik2, spline, mixPose, markRim, D2R } from './paint.js';
import { litRim } from './props.js';

const BONE_R = rampOf('preta.bone_ochre'), EMB = rampOf('preta.lantern_vermilion'), SOOT = rampOf('preta.soot');
/**
 * R4-fix (characters critic 8, LOCK 3.7): the preta is painted on the three PALEST bone steps and its shadows
 * are soot. On the full bone ramp its skull was one more shelf skull (same ramp, same size as the stall dressing)
 * and its #3b2f20 outline sank into warm wood. Index 0 is now the outline (soot #1b1513), 1 the deep crease.
 */
const BONE = Object.freeze([SOOT[1], SOOT[3], BONE_R[2], BONE_R[3], BONE_R[4]]);

export const TAG = Object.freeze({ BODY: 1, BELLY: 2, LEG: 3, ARM: 4, NECK: 5, HEAD: 6, JAW: 7, MOUTH: 8, TEETH: 9, EMBER: 10, FAR: 11 });
/** parts whose outline carries the wrath rim: "mouth rim pulses wrath" (DESIGN_LOCK) */
export const RIM_TAGS = new Set([TAG.JAW, TAG.MOUTH, TAG.TEETH, TAG.HEAD]);   // R4-fix (combat-feel): the whole head rims, so the telegraph reads at 1x (it was 19 px round the mouth)
export const RIM_INNER = null;
/** R9 change 4: parts whose outline keeps the dark line (the emitter, the open mouth) */
const RIM_SKIP = new Set([TAG.EMBER, TAG.MOUTH]);
const SEP_FRONT = new Set([TAG.ARM, TAG.LEG, TAG.HEAD, TAG.JAW]), SEP_SKIP = new Set([TAG.MOUTH, TAG.TEETH, TAG.EMBER, TAG.FAR]);

/** canvas and pivot: wide enough for the 64 px neck */
export const CANVAS = Object.freeze({ w: 132, h: 72, ax: 46, ay: 68 });
/** bone lengths (px) */
const L = Object.freeze({ spine: 13.5, thigh: 6.4, shin: 6.8, foot: 4.0, upper: 9.5, fore: 10, neckR: 1.35 });   // R4-fix (motion critic 6): the neck is 3 px (it was a 1-2 px line)

const SKIN = { ramp: BONE, base: 3, lo: 2, hi: 3, mat: MAT.ACTOR_SKIN, h: 6 };
const st = (o) => ({ ...SKIN, ...o });

/**
 * @typedef {Object} NeedlePose
 * @property {[number, number]} root pelvis @property {number} spine deg from vertical, + = forward
 * @property {[number, number]} footN ankle @property {[number, number]} footF
 * @property {number} [toeN] foot angle deg (0 flat forward) @property {number} [toeF]
 * @property {[number, number]} armN [upper, fore] absolute deg (90 = down, 0 = forward, 180 = back)
 * @property {[number, number]} armF
 * @property {Array<[number, number]>} neck control points from the neck base; the last is the head joint
 * @property {number} head skull angle deg (0 = looking forward, + = looking down) @property {number} jaw 0..1
 * @property {number} ember 0..1 @property {number} [emberPhase] @property {number} [belly] sag px
 */

/** Paint one pose. @param {NeedlePose} p @param {{ noFloorClip?: boolean, noRim?: boolean }} [o] (noFloorClip: checks' control only; noRim: a corpse frame) @returns {{ fig: Fig, head: [number, number], mouth: [number, number] }} */
export function paintNeedleNeck(p, o = {}) {
  const fig = new Fig(CANVAS.w, CANVAS.h, CANVAS.ax, CANVAS.ay);
  fig.outline = BONE[0];                                          // soot #1b1513 since R4-fix
  const sa = p.spine * D2R, ux = Math.sin(sa), uy = -Math.cos(sa), fx = Math.cos(sa), fy = Math.sin(sa);
  const [rx, ry] = p.root;
  const at = (u, f) => [rx + ux * u + fx * f, ry + uy * u + fy * f];
  const N = at(L.spine + 0.4, 1.6);
  // near arm hangs from the back of the shoulder (it stays behind the coal); the far arm from the chest front
  const Sn = at(L.spine - 1.9, -1.9), Sf = at(L.spine - 2.4, 2.6);
  const Hn = [rx + 2.0, ry + 1.4], Hf = [rx - 2.4, ry + 0.9];
  const tmp = [0, 0, 0, 0];

  const leg = (H, foot, toe, far) => {
    ik2(H[0], H[1], foot[0], foot[1], L.thigh, L.shin, 1, tmp);
    const kx = tmp[0], ky = tmp[1], axx = tmp[2], ayy = tmp[3];
    const s = st({ tag: far ? TAG.FAR : TAG.LEG, far, h: far ? 3 : 7 });
    fig.limb(H[0], H[1], kx, ky, 1.75, 1.3, s);                     // R4-fix (characters critic 10): 3 px thighs tapering to a 2 px shin
    fig.limb(kx, ky, axx, ayy, 1.2, 0.95, s);
    // knobby knee
    fig.dot(kx + 0.6, ky - 0.2, far ? BONE[2] : BONE[3], s, s.h + 1);
    const ta = (toe ?? 0) * D2R;
    fig.limb(axx - 0.9 * Math.cos(ta), ayy + 0.35, axx + L.foot * Math.cos(ta), ayy + 0.45 + L.foot * Math.sin(ta), 0.95, 0.7, s);
  };
  const arm = (S, a, far) => {
    const a1 = a[0] * D2R, a2 = a[1] * D2R;
    const ex = S[0] + Math.cos(a1) * L.upper, ey = S[1] + Math.sin(a1) * L.upper;
    const hx = ex + Math.cos(a2) * L.fore, hy = ey + Math.sin(a2) * L.fore;
    const s = st({ tag: far ? TAG.FAR : TAG.ARM, far, h: far ? 2 : 11 });
    fig.limb(S[0], S[1], ex, ey, 1.3, 1.0, s);
    fig.limb(ex, ey, hx, hy, 1.0, 0.85, s);
    // hand: a knot and a three-finger claw (R4-fix, characters critic 10: it had no hands)
    fig.limb(hx, hy, hx + Math.cos(a2) * 1.0, hy + Math.sin(a2) * 1.0, 1.2, 1.0, s);
    const c = far ? BONE[2] : BONE[4];
    for (const da of [-0.7, 0, 0.7]) { const fa = a2 + da; for (const r of [2.2, 3.2, da === 0 ? 4.0 : 3.2]) fig.dot(hx + Math.cos(fa) * r, hy + Math.sin(fa) * r, c, s, s.h); }
  };

  // ---- back to front -----------------------------------------------------------------------
  arm(Sf, p.armF, true);
  leg(Hf, p.footF, p.toeF, true);

  // pelvis, a narrow ribcage and the hunched shoulders
  const body = st({ tag: TAG.BODY, h: 5 });
  fig.ball(rx, ry, 3.0, 2.8, st({ tag: TAG.BODY, h: 4, base: 2, lo: 2 }));
  const r0 = at(4.5, -0.8), r1 = at(L.spine - 2.4, -0.5);
  fig.limb(r0[0], r0[1], r1[0], r1[1], 2.7, 3.2, body);
  const hump = at(L.spine - 1.3, -1.6);
  fig.ball(hump[0], hump[1], 3.7, 2.9, body, p.spine - 8);
  // ribs: short darker strokes on the flank (cluster detail, about 1 per 4 px)
  for (let k = 0; k < 3; k++) {
    const a = at(L.spine - 4.4 - k * 2.0, 0.2), b = at(L.spine - 5.0 - k * 2.0, 2.4);
    if (fig.tagAt(a[0], a[1]) === TAG.BODY && fig.tagAt(b[0], b[1]) === TAG.BODY) fig.line(a[0], a[1], b[0], b[1], BONE[1], body, 5);
  }
  // spine knuckles along the back
  for (let k = 0; k < 4; k++) { const q = at(L.spine - 2.2 - k * 2.5, -3.0); if (fig.tagAt(q[0], q[1]) === TAG.BODY) fig.dot(q[0], q[1], BONE[1], body, 5); }

  // the belly it can never fill, with the coal inside
  const B = at(4.9, 3.4); B[1] += p.belly ?? 0;
  const ember = Math.max(0, Math.min(1, p.ember ?? 1)), ph = p.emberPhase ?? 0;
  // R4-fix (characters critic 9, S6 #1): the belly is the widest mass of the body and its glow is 11 px across in
  // three rings: pale taut skin, an orange ring (the emitter, twice as bright as before), and dark coal CLUMPS
  // split by a few glowing cracks. It was an 8 px red disc with one diagonal slash: a no-entry sign.
  const BRX = 8.2, BRY = 7.6, ER = 5.3;
  const ecx = B[0] + 0.9, ecy = B[1] + 0.6;                       // the coal sits low and forward
  const bellyS = st({ tag: TAG.BELLY, h: 8, lo: 2, hi: 3 });
  fig.ball(B[0], B[1], BRX, BRY, bellyS, 0, (u, v, q, nx, ny, nz, x, y) => {
    const dx = x + 0.5 - ecx, dy = y + 0.5 - ecy, r = Math.hypot(dx, dy);
    if (r > ER + 1.6 || ember <= 0.04) {
      // taut skin: a pale highlight on the upper left
      if (u < -0.25 && v < -0.45 && q < 0.86 && q > 0.55) return BONE[4];
      return undefined;
    }
    // ring 1: skin lit from inside, palest under and in front of the coal (never a full ring: the top stays skin)
    if (r > ER + 0.6) return ember > 0.5 && dy > -2.2 && q < 0.95 ? { c: EMB[4], e: 0.5 * ember } : undefined;
    // ring 2: the orange ring, the belly's light. Redder across its top.
    if (r > ER - 1.1) return ember > 0.3 ? { c: dy < -2.6 ? EMB[2] : EMB[3], e: (dy < -2.6 ? 1.0 : 1.5) * ember } : { c: BONE[2], e: 0 };
    // ring 3: coal. Dark clumps (fbm thresholded: clusters, never speckle), dim red between them, and cracks that
    // glow where the field is lowest; the hottest crack sits near the middle and crawls with the phase.
    const clump = fbm(977, x + 40 + ph * 0.5, y + 60 - ph * 0.3, 2.6, 2, 0.5);
    const hot = Math.hypot(dx - Math.sin(ph) * 0.9, dy - 0.4 - Math.cos(ph * 0.7) * 0.6);
    let i, e;
    if (clump > 0.57) { i = -1; e = 0; }
    else if (clump > 0.5) { i = 1; e = 0.4; }
    else if (clump > 0.43) { i = 2; e = 0.8; }
    else { i = hot < 1.8 ? 4 : 3; e = 1.5; }
    if (hot < 1.1 && i < 3) { i = 3; e = 1.3; }
    if (ember < 0.6 && i > 0) { i = Math.max(0, i - (ember < 0.3 ? 2 : 1)); e *= 0.6; }
    return { c: i < 0 ? SOOT[1] : EMB[i], e: e * ember };
  });
  // the ember is an emitter: its own material and tag (its outline never rims)
  for (let i = 0; i < fig.w * fig.h; i++) {
    if (fig.tag[i] === TAG.BELLY && fig.buf.data[i * 4 + 1] > 10) { fig.tag[i] = TAG.EMBER; fig.buf.color[i * 4 + 3] = MAT.ACTOR_EMISSIVE; }
  }

  leg(Hn, p.footN, p.toeN, false);

  // neck: a needle. Thin vertebrae from the shoulders to the skull, a little thicker at the root.
  const pts = [N, ...p.neck.map(([x, y]) => [N[0] + x, N[1] + y])];
  const path = spline(pts, 1.1);
  const neckS = st({ tag: TAG.NECK, h: 10, base: 3, lo: 2 });
  for (let i = 0; i + 1 < path.length; i++) {
    const t0 = i / (path.length - 1), t1 = (i + 1) / (path.length - 1);
    fig.limb(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], L.neckR + 0.45 * Math.max(0, 1 - t0 * 5), L.neckR + 0.45 * Math.max(0, 1 - t1 * 5), neckS);
  }
  // R4-fix (motion critic 6): a lit top edge. The stuck neck is the punish window and must read on brown stalls.
  for (let y = 1; y < fig.h; y++) for (let x = 0; x < fig.w; x++) {
    const k = y * fig.w + x;
    if (fig.tag[k] === TAG.NECK && fig.tag[k - fig.w] !== TAG.NECK) { const c = BONE[4]; fig.buf.color[k * 4] = (c >> 16) & 255; fig.buf.color[k * 4 + 1] = (c >> 8) & 255; fig.buf.color[k * 4 + 2] = c & 255; }
  }
  // vertebra ticks: every ~3.5 px a darker pixel on the shaded side
  let acc = 1.5;
  for (let i = 1; i < path.length; i++) {
    const dx = path[i][0] - path[i - 1][0], dy = path[i][1] - path[i - 1][1], d = Math.hypot(dx, dy);
    acc += d;
    if (acc >= 3.4 && d > 0) { acc = 0; const nx = -dy / d, ny = dx / d, sgn = ny >= 0 ? 1 : -1; const qx = path[i][0] + nx * sgn * 0.6, qy = path[i][1] + ny * sgn * 0.6; if (fig.tagAt(qx, qy) === TAG.NECK) fig.dot(qx, qy, BONE[1], neckS, 10); }
  }

  const H = pts[pts.length - 1];
  const mouth = skull(fig, H[0], H[1], p.head ?? 0, p.jaw ?? 0);

  arm(Sn, p.armN, false);

  if (!o.noFloorClip) fig.clipToFloor();
  fig.cleanup();
  fig.separate(SEP_FRONT, SEP_SKIP);
  fig.finishOutline();
  if (!o.noRim) litRim(fig, RIM_SKIP);                             // R9 change 4: the pale lit-side rim (props.js)
  markRim(fig, RIM_TAGS);
  return { fig, head: [H[0], H[1]], mouth };
}

/** The skull, rotated about its joint. Returns the mouth centre (rig px). */
function skull(fig, hx, hy, ang, jaw) {
  const c = Math.cos(ang * D2R), s = Math.sin(ang * D2R);
  const X = fig.ax + hx, Y = fig.ay + hy;
  const ja = jaw * 62 * D2R, jc = Math.cos(ja), js = Math.sin(ja), JL = 4.5 + jaw * 2.2;
  const head = { ramp: BONE, base: 3, lo: 1, hi: 4, mat: MAT.BONE, h: 12, tag: TAG.HEAD };
  // skull centre sits forward of the joint
  const ox = 2.6, oy = -0.4;
  for (let y = Math.floor(Y - 12); y <= Math.ceil(Y + 12); y++) for (let x = Math.floor(X - 12); x <= Math.ceil(X + 12); x++) {
    const dx = x + 0.5 - X, dy = y + 0.5 - Y;
    const lx = dx * c + dy * s - ox, ly = -dx * s + dy * c - oy;
    // cranium + face
    const cr = ((lx + 0.7) / 4.5) ** 2 + ((ly + 0.9) / 4.1) ** 2;
    const face = lx >= -0.4 && lx <= 4.5 && ly >= -1.2 && ly <= 3.4 && !(lx > 3.5 && ly < -0.2);
    // lower jaw, hinged behind the teeth
    const qx = lx + 0.2, qy = ly - 3.0;
    const jx = qx * jc + qy * js, jy = -qx * js + qy * jc;
    const jawBone = jx >= -0.3 && jx <= JL && jy >= 0.9 + (jx > JL - 0.9 ? 0.35 : 0) && jy <= 2.35 - (jx > JL - 1.3 ? 0.4 : 0) - (jx < 0.8 ? 0.3 : 0);
    const jawTeeth = jaw > 0.25 && jx >= 1.6 && jx <= JL - 0.2 && jy >= 0.15 && jy < 0.9;
    const upTeeth = lx >= 1.5 && lx <= 4.5 && ly > 3.4 && ly <= 4.25;
    // the gape: between the upper teeth and the jaw
    const gape = jaw > 0.12 && lx >= 0.2 && ly > 3.4 && jy < 0.9 && jx >= -0.2 && jx <= JL + 0.1 && lx <= 4.9 + jaw * 0.8;
    let col = -1, tag = TAG.HEAD, hh = 12;
    const nx0 = (lx + 0.7) / 4.5, ny0 = (ly + 0.9) / 4.1, nl = Math.hypot(nx0, ny0) || 1;
    const k = Math.min(1, nl) / nl;
    let nxl = nx0 * k, nyl = ny0 * k;
    const nx = nxl * c - nyl * s, ny = nxl * s + nyl * c, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    if (cr <= 1.02 || face) {
      col = BONE[Math.max(1, Math.min(4, 3 + band(nx, ny, nz)))];
      // eye socket: the dark that says "skull" at 1x
      const ex = lx - 1.5, ey = ly - 0.2, ed = ex * ex + ey * ey;
      if (ed < 1.7) col = ed < 0.5 ? SOOT[0] : SOOT[1];
      else if (lx > 3.3 && lx < 4.4 && ly > 1.1 && ly < 2.2) col = BONE[1];                 // nose pit
      else if (ly > 2.2 && lx > 0.2 && lx < 3.2) col = BONE[2];                               // sunken cheek
      else if (lx < -3.4 && ly > 0.5) col = BONE[2];                                          // back of the skull in shade
    }
    if (upTeeth && col === -1) { col = (Math.floor(lx * 1.0 + 0.5) & 1) ? BONE[4] : BONE[2]; tag = TAG.TEETH; }
    if (gape && col === -1) { col = (jy > 0.2 || ly < 4.4) ? SOOT[0] : EMB[0]; if (ly > 4.2 && jy < 0.15) col = EMB[0]; tag = TAG.MOUTH; hh = 9; }
    if (jawTeeth) { col = (Math.floor(jx + 0.5) & 1) ? BONE[4] : BONE[2]; tag = TAG.TEETH; hh = 12; }
    if (jawBone) { col = jy > 1.7 ? BONE[2] : BONE[3]; tag = TAG.JAW; hh = 12; }
    if (col === -1) continue;
    fig.put(x, y, col, { mat: tag === TAG.MOUTH ? MAT.ACTOR : MAT.BONE, tag }, hh, tag === TAG.MOUTH ? 0 : nx, tag === TAG.MOUTH ? 0 : ny);
  }
  const mx = 3.0 + ox, my = 4.4 + oy;
  return [hx + mx * c - my * s, hy + mx * s + my * c];
}

// ---- poses ---------------------------------------------------------------------------------------

const ANK = -1.4;
/** the standing pose every clip leaves from and returns to */
const STAND = Object.freeze({
  // R4-fix (characters critic 10): a forward hunch (spine 9 -> 16) with the arms hanging in front
  root: [-2.8, -11.6], spine: 16, footN: [3.6, ANK], footF: [-6.8, ANK], toeN: 0, toeF: 0,
  armN: [94, 84], armF: [62, 90],
  neck: [[2.2, -1.6], [4.2, -3.6]], head: 14, jaw: 0.1, ember: 1, emberPhase: 0, belly: 0,
});
const P = (o) => ({ ...STAND, ...o });

/** idle: a slow starving sway (source period 39 frames at 24 fps = 1.63 s; CRITIQUE: 80+ ticks) */
const IDLE_A = P({ root: [-3.2, -11.8], spine: 13, armN: [98, 88], armF: [58, 86], neck: [[2.2, -1.6], [4.0, -3.6]], head: 12, ember: 0.9 });
const IDLE_B = P({ root: [-2.4, -11.2], spine: 21, armN: [88, 80], armF: [68, 94], neck: [[2.6, -0.9], [5.0, -2.2]], head: 24, jaw: 0.16, ember: 1, belly: 0.5 });

/** wind-up (DESIGN_LOCK: "neck coils into an S, mouth rim pulses wrath"): stance widens, the neck rises and coils, the head hangs forward with the jaw dropped */
const WIDE = { footN: [5.2, ANK], footF: [-8.0, ANK] };
const WIND_1 = P({ ...WIDE, root: [-2.6, -10.6], spine: 2, armN: [104, 96], armF: [70, 92], neck: [[0.6, -3.2], [-0.4, -7.0], [3.0, -9.8], [7.4, -7.8]], head: 24, jaw: 0.45 });
const WIND_2 = P({ ...WIDE, root: [-3.0, -10.2], spine: -6, armN: [114, 102], armF: [84, 98],
  // the S: forward out of the shoulders, back up over them, forward again, down to the hanging head
  neck: [[1.8, -1.2], [0.0, -4.6], [-3.8, -8.4], [-2.6, -13.4], [3.0, -15.2], [8.6, -13.4], [11.6, -9.6]], head: 26, jaw: 0.85 });
const WIND_3 = P({ ...WIND_2, root: [-3.4, -10.0], spine: -9, neck: [[1.8, -1.0], [-0.2, -4.4], [-4.2, -8.2], [-3.2, -13.6], [2.6, -15.8], [8.8, -14.0], [12.0, -10.0]], head: 30, jaw: 1 });
const WIND_4 = P({ ...WIND_3, root: [-3.6, -9.8], spine: -11, neck: [[1.9, -0.9], [-0.4, -4.2], [-4.6, -8.0], [-3.6, -13.8], [2.4, -16.2], [9.0, -14.4], [12.4, -10.4]], head: 34, jaw: 1 });

/** strike: the body pitches forward, the back leg locks, arms fling back, the neck shoots */
const LUNGE = { root: [1.6, -10.4], spine: 34, footN: [6.4, ANK], footF: [-9.2, ANK], toeF: 12, armN: [152, 168], armF: [168, 150] };
const reach = (len, y = 0, sag = 0) => { const n = Math.max(2, Math.round(len / 9)); const o = []; for (let i = 1; i <= n; i++) { const t = i / n; o.push([len * t, y * t + Math.sin(t * Math.PI) * sag]); } return o; };
const STRIKE_SMEAR = P({ ...LUNGE, root: [0.2, -10.6], spine: 22, neck: reach(33, -1.5, -1.0), head: -24, jaw: 1 });
const STRIKE_FULL = P({ ...LUNGE, neck: reach(46.5, -2.6, 0.6), head: -26, jaw: 1 });
const STRIKE_OVER = P({ ...LUNGE, root: [2.2, -10.2], spine: 37, neck: reach(49, -2.2, 0.2), head: -30, jaw: 0.9 });
const HOLD_A = P({ ...LUNGE, neck: reach(46.5, -2.6, 1.0), head: -2, jaw: 0.25 });
const HOLD_B = P({ ...LUNGE, root: [1.6, -10.2], neck: reach(46.5, -2.0, 1.4), head: 3, jaw: 0.15 });
/** the miss: the body pulls back to standing but the head stays pinned (lunge CRITIQUE f68-84) */
const STUCK_A = P({ root: [-3.0, -11.4], spine: 2, footN: [4.6, ANK], footF: [-7.2, ANK], armN: [118, 96], armF: [134, 104], neck: reach(56.6, 2.2, 0.4), head: 4, jaw: 0.35 });
const STUCK_B = P({ ...STUCK_A, root: [-3.6, -11.2], spine: -2, armN: [128, 100], armF: [140, 110], neck: reach(57.2, 2.0, -0.8), head: 0, jaw: 0.5 });
// R4-fix (motion critic 6, preta-lunge CRITIQUE): the pinned head jitters 1 px and the body tugs against it, so
// the 40-tick punish window moves (it was motionless)
const STUCK_UP = P({ ...STUCK_A, neck: reach(56.6, 1.2, -0.6), head: -4, jaw: 0.6 });
const STUCK_TUG = P({ ...STUCK_B, root: [-4.6, -11.0], spine: -6, neck: reach(58.2, 3.0, 1.4), head: 6, jaw: 0.3 });
/** retract: the head comes home first, the body second (CRITIQUE item 2) */
const RETRACT_1 = P({ ...LUNGE, spine: 26, neck: reach(30, -2.0, 2.4), head: 12, jaw: 0.3 });
const RETRACT_2 = P({ ...LUNGE, root: [0.4, -10.8], spine: 18, neck: reach(15, -2.4, 1.6), head: 14, jaw: 0.2, armN: [120, 130], armF: [140, 120] });
const RETRACT_3 = P({ root: [-1.2, -11.2], spine: 12, footN: [4.4, ANK], footF: [-7.0, ANK], armN: [104, 92], armF: [72, 92], neck: [[2.2, -1.4], [4.0, -3.0]], head: 16, jaw: 0.15 });

/** hurt (hand-keyed): knocked BACK. Spine behind vertical, head snapped up and back on a short neck, arms yanked behind, knees deeper. */
const HURT_0 = P({ root: [-4.4, -10.4], spine: -16, armN: [150, 196], armF: [164, 206], neck: [[-0.4, -2.4], [-1.6, -4.6]], head: -34, jaw: 0.75, ember: 1 });
const HURT_1 = P({ root: [-3.4, -10.9], spine: -6, armN: [116, 138], armF: [134, 150], neck: [[0.8, -2.2], [1.4, -4.4]], head: -8, jaw: 0.3 });
/** stagger: reeling, head lolling */
const STAG_A = P({ root: [-3.4, -10.6], spine: -8, armN: [104, 120], armF: [124, 132], neck: [[0.6, -2.4], [0.6, -4.8]], head: -18, jaw: 0.5 });
const STAG_B = P({ root: [-1.6, -10.8], spine: 16, armN: [92, 84], armF: [70, 96], neck: [[2.6, -0.6], [5.0, -0.8]], head: 44, jaw: 0.4 });

/** eat (weakness, 120 f): it folds down to the dropped Joss and mouths at it */
const EAT_A = P({ root: [-1.4, -8.6], spine: 46, footN: [3.6, ANK], footF: [-6.4, ANK], armN: [84, 60], armF: [58, 96], neck: [[2.6, 1.4], [4.6, 4.4]], head: 64, jaw: 0.6, belly: 0.6 });
const EAT_B = P({ ...EAT_A, root: [-1.2, -8.2], spine: 50, neck: [[2.6, 1.8], [4.4, 5.2]], head: 72, jaw: 0.1 });

/** notice: the head lifts toward the thing it wants */
const NOTICE = P({ root: [-2.4, -12.0], spine: 4, armN: [100, 84], armF: [52, 70], neck: [[1.8, -2.6], [3.4, -5.4]], head: -6, jaw: 0.3 });

/** walk: a shamble. Feet keyed in body space; the planted foot travels back at the body's speed. */
function walkPose(f) {
  // 8 frames; near foot planted 0-3 (moving back), swinging 4-7; far foot half a cycle later
  const foot = (k) => {
    const c = ((k % 8) + 8) % 8;
    if (c < 4) return [4.6 - c * 3.33, ANK, 0];                               // planted: slides back with the ground
    const t = (c - 4 + 1) / 4; return [-5.4 + t * 10, ANK - (c === 5 ? 2.4 : c === 6 ? 1.6 : 0.6), c === 4 ? 18 : -8];   // swing: lifted
  };
  const n = foot(f), fr = foot(f + 4);
  const bob = (f % 4 === 1 || f % 4 === 2) ? -0.6 : 0;
  const sw = Math.sin((f / 8) * Math.PI * 2);
  return P({ root: [-1.2, -11.4 + bob], spine: 15 + sw * 2, footN: [n[0] - 1, n[1]], toeN: n[2], footF: [fr[0] - 2.6, fr[1]], toeF: fr[2],
    armN: [97 - sw * 10, 87 - sw * 8], armF: [60 + sw * 10, 88 + sw * 8], neck: [[2.2, -1.3 + bob * 0.5], [4.2, -2.8]], head: 18 + sw * 3, jaw: 0.12, ember: 1 });
}

/** death (CRITIQUE timing [3,4,5,6,20,6,3,2,4,30] = 83): recoil, buckle, knees down, kneel, slump (the beat; ember dims), tip, fall, impact, settle, prone */
const KNEE = { footN: [-4.6, -1.0], footF: [-8.4, -1.0], toeN: 170, toeF: 170 };
const D_RECOIL = HURT_0;
const D_BUCKLE = P({ root: [-3.8, -9.2], spine: -8, armN: [128, 150], armF: [146, 160], neck: [[0.2, -2.4], [0.2, -4.6]], head: -14, jaw: 0.6 });
const D_KNEES = P({ ...KNEE, root: [-2.4, -6.6], spine: 6, armN: [100, 92], armF: [70, 92], neck: [[1.6, -1.8], [3.0, -3.2]], head: 20, jaw: 0.4, ember: 0.9 });
const D_KNEEL = P({ ...KNEE, root: [-2.0, -6.0], spine: 20, armN: [96, 90], armF: [64, 90], neck: [[2.6, -0.6], [4.6, -0.4]], head: 48, jaw: 0.3, ember: 0.75, belly: 0.6 });
const D_SLUMP = P({ ...KNEE, root: [-1.8, -5.8], spine: 30, armN: [94, 92], armF: [60, 88], neck: [[2.8, 0.4], [4.6, 2.0]], head: 70, jaw: 0.2, ember: 0.45, belly: 1.0 });
const D_TIP = P({ ...KNEE, footN: [-6.4, -1.0], footF: [-9.6, -1.0], root: [-0.6, -5.6], spine: 48, armN: [84, 70], armF: [46, 80], neck: [[3.0, 1.4], [5.2, 3.6]], head: 76, jaw: 0.2, ember: 0.35, belly: 1.0 });
const PRONE_LEGS = { footN: [-12.6, -1.0], footF: [-14.4, -1.0], toeN: 176, toeF: 176 };
const D_FALL = P({ ...PRONE_LEGS, footN: [-9.6, -1.0], footF: [-11.6, -1.0], root: [0.4, -5.2], spine: 68, armN: [30, 62], armF: [40, 70], neck: [[3.2, 1.6], [6.4, 3.2]], head: 60, jaw: 0.3, ember: 0.3, belly: 0.6 });
const D_IMPACT = P({ ...PRONE_LEGS, root: [0.8, -3.6], spine: 86, armN: [14, 30], armF: [24, 36], neck: [[3.4, 0.8], [7.0, 1.6]], head: 34, jaw: 0.4, ember: 0.25, belly: -0.6 });
const D_SETTLE = P({ ...PRONE_LEGS, root: [0.8, -4.0], spine: 84, armN: [10, 24], armF: [20, 30], neck: [[3.6, 0.9], [7.4, 1.5], [10.4, 1.7]], head: 24, jaw: 0.2, ember: 0.18, belly: 0 });
const D_PRONE = P({ ...PRONE_LEGS, root: [0.8, -3.8], spine: 85, armN: [8, 20], armF: [18, 26], neck: [[3.8, 1.0], [7.8, 1.5], [11.8, 1.7]], head: 20, jaw: 0.15, ember: 0.08, belly: 0 });

const tw = (a, b, n) => { const o = []; for (let i = 1; i <= n; i++) o.push(mixPose(a, b, i / (n + 1))); return o; };

/** emberPhase per frame gives the coal a slow crawl */
const withPhase = (frames) => frames.map((f, i) => ({ ...f, pose: { ...f.pose, emberPhase: i * 0.7 } }));

/**
 * Clips. loop clips advance by `ticks`; span clips map their weights `w` onto the state's length
 * (so a 24-tick or a 21-tick telegraph plays the same poses). rim: the frame has wrath variants.
 */
export const CLIPS = {
  idle: { loop: true, frames: withPhase([
    { pose: IDLE_A, ticks: 14 }, { pose: mixPose(IDLE_A, IDLE_B, 0.3), ticks: 10 }, { pose: mixPose(IDLE_A, IDLE_B, 0.72), ticks: 10 }, { pose: IDLE_B, ticks: 14 },
    { pose: mixPose(IDLE_B, IDLE_A, 0.3), ticks: 10 }, { pose: mixPose(IDLE_B, IDLE_A, 0.72), ticks: 10 }, { pose: { ...IDLE_A, ember: 0.8 }, ticks: 14 }, { pose: { ...mixPose(IDLE_A, IDLE_B, 0.12), ember: 0.95 }, ticks: 14 },
  ]) },
  walk: { loop: true, frames: withPhase([0, 1, 2, 3, 4, 5, 6, 7].map((f) => ({ pose: walkPose(f), ticks: 4 }))) },
  notice: { span: true, frames: [{ pose: mixPose(STAND, NOTICE, 0.5), w: 3 }, { pose: NOTICE, w: 11 }] },
  windup: { span: true, frames: [
    { pose: WIND_1, w: 4, rim: true }, { pose: mixPose(WIND_1, WIND_2, 0.55), w: 3, rim: true }, { pose: WIND_2, w: 4, rim: true },
    // R4-fix (motion critic 17): the coil hold trembles (2-tick frames, the head 1 px up and down) instead of
    // holding one pose under a constant rim
    { pose: WIND_3, w: 3, rim: true }, { pose: WIND_4, w: 2, rim: true }, { pose: WIND_3, w: 2, rim: true }, { pose: WIND_4, w: 2, rim: true },
    { pose: WIND_3, w: 2, rim: true }, { pose: { ...WIND_4, jaw: 1, head: 38 }, w: 2, rim: true },
  ] },
  strike: { span: true, frames: [{ pose: STRIKE_SMEAR, w: 2, rim: true }, { pose: STRIKE_OVER, w: 2, rim: true }, { pose: STRIKE_FULL, w: 2, rim: true }] },
  hold: { loop: true, frames: [{ pose: HOLD_A, ticks: 4 }, { pose: HOLD_B, ticks: 4 }] },
  stuck: { loop: true, frames: [{ pose: STUCK_A, ticks: 4 }, { pose: STUCK_UP, ticks: 3 }, { pose: STUCK_B, ticks: 4 }, { pose: STUCK_TUG, ticks: 4 }, { pose: STUCK_A, ticks: 3 }, { pose: STUCK_UP, ticks: 2 }] },
  retract: { span: true, frames: [{ pose: RETRACT_1, w: 4 }, { pose: RETRACT_2, w: 4 }, { pose: RETRACT_3, w: 6 }] },
  hurt: { span: true, frames: [{ pose: HURT_0, w: 3 }, { pose: mixPose(HURT_0, HURT_1, 0.6), w: 4 }, { pose: HURT_1, w: 7 }] },
  stagger: { loop: true, frames: [{ pose: STAG_A, ticks: 12 }, { pose: mixPose(STAG_A, STAG_B, 0.5), ticks: 8 }, { pose: STAG_B, ticks: 12 }, { pose: mixPose(STAG_B, STAG_A, 0.5), ticks: 8 }] },
  eat: { loop: true, frames: [{ pose: EAT_A, ticks: 9 }, { pose: EAT_B, ticks: 7 }, { pose: mixPose(EAT_A, EAT_B, 0.5), ticks: 6 }] },
  death: { span: true, frames: [
    { pose: D_RECOIL, w: 3 }, { pose: D_BUCKLE, w: 4 }, { pose: D_KNEES, w: 5 }, { pose: D_KNEEL, w: 6 }, { pose: D_SLUMP, w: 20 },
    // R9 change 4: once it is down the pale rim goes (noRim): a corpse must not outshine the living
    { pose: D_TIP, w: 6 }, { pose: D_FALL, w: 3, noRim: true }, { pose: D_IMPACT, w: 2, noRim: true }, { pose: D_SETTLE, w: 4, noRim: true }, { pose: D_PRONE, w: 30, noRim: true },
  ] },
};
/** sum of the death weights (needle_neck.js deathTicks must equal this) */
export const DEATH_TICKS = CLIPS.death.frames.reduce((a, f) => a + f.w, 0);

export const NEEDLE_NECK_ART = Object.freeze({
  type: 'needle_neck', paint: (pose, o) => paintNeedleNeck(pose, o && (o.noFloorClip || o.noRim) ? o : undefined), clips: CLIPS, rimTags: RIM_TAGS, rimInner: RIM_INNER,
  ref: 'refs/locked/S6-preta.png', refRects: { idle: [198, 92, 402, 535], windup: [846, 74, 540, 553], attack: [1507, 116, 785, 511] },
  /** strips the fixture and the sheets show: label -> [clip, frame indices] */
  strips: { idle: ['idle', [0, 2, 3, 5]], windup: ['windup', [0, 1, 2, 4]], attack: ['strike', [0, 1, 2]], hurt: ['hurt', [0, 1, 2]], death: ['death', [1, 3, 4, 6, 9]] },
  /** which frame answers which S6 crop: [clip, frame, variant] */
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 3, 'rimA'], attack: ['strike', 2, 'plain'] },
});
void tw;
