// Side-view procedural rig that paints every frame into a PixelBuf (animation-motion.md §2-3,
// ARCHITECTURE §5). DOM-free. Owner: ART (R3), HERO ANIMATOR + RIGGER (R4).
//
// R4 additions (the R3 API is unchanged; everything here is opt-in per rig def / pose):
// - pose.tr: per-joint translation in the parent's frame (pole grip slide, keyed cloak corners);
//   pose.hide: per-part visibility (JSON `hide` / `show`, parts may default to `hidden`);
//   pose.exact: joints solved by IK at full weight skip angle quantisation, so a planted foot or a
//   hand on the pole lands on its target pixel. blendPose / copyPose reset it every sample.
// - joints may carry `lag: [wx, wy]`: the joint is displaced by the rig's lag springs (px, rig
//   space), which follow the anchor's world velocity (cloak hem, hood tip). World-space, so a turn
//   swings the cloth through instead of snapping it.
// - part kinds 'line' (1 px Bresenham between two joints: pole shafts) and 'jpoly' (a polygon whose
//   vertices are joints: the cloak); capsules may be `even` (endpoints on pixel corners: clean
//   2 px limbs); poly/jpoly parts may give `tone(u, t) -> ramp step delta` for authored folds.
// - part flags: `thin` (1 px parts survive the orphan cleanup), `noOutline` (no outer outline is
//   grown from this part: streamers, thin weapons), `hidden`.
// - rig.rawFK(pose): unquantised joint positions into rig.rx / rig.ry (IK targets at runtime).
// R4-fix: part flag `rimTop: idx`: a pixel of the part that sits directly under the OUTER outline takes ramp
//   step idx (the lit top edge of a dark figure: LOCK 6.4's cool rim, painted, so it holds in any room).
//   pose.z never changes it. rasterize's `o.noRim` leaves it out (the checks' negative control).
// R5 (HERO ANIMATOR, findability: fresh-observer 3/10, characters critic 1, LOCK 6.4 dual-value rule):
//   part flag `rimBack: { idx, e }`: a pixel of the part whose 4-neighbour BEHIND it (screen x - facing) or ABOVE it is an
//     outer-outline pixel takes ramp step idx and emissive e (0..1). Emissive pixels skip the renderer's hero light
//     clamp, so this lit back / top edge survives any room: the ink figure keeps a light contour against a dark wall.
//   part flag `soulEdge: { parts, from, ramp, near, far, rNear, rFar, e }`: a pixel of the part 4-adjacent to a pixel of
//     one of `parts` (the inner body under the cloak's opening) within rFar px of joint `from` (the heart) takes
//     `ramp` step `near` (inside rNear) or `far`, emissive e: the cloak's lining lit by the heart (a 1 px soul edge).
//   Both run after the outline and before the hurt rim; `o.noRim` leaves them out too.
//
// - Skeleton: joints with a parent, an offset in the parent's frame and a rest angle. Angles are
//   DEGREES, 0 = forward (+x when facing right), 90 = down (y-down). A pose stores per-joint
//   rotations relative to rest, plus a root offset (pelvis relative to the ground pivot).
// - FK: every joint's WORLD angle is quantised (16 steps, 32 for legs and weapons) with 4 deg
//   hysteresis, and positions are built from the quantised angles, so joints stay connected and the
//   same angle always produces the same staircase. Joint positions snap to pixel centres once per frame.
// - Parts: analytic capsules / ellipses / polygons / stamps / chains rasterised at 1x with a
//   pixel-centre test (+0.15 px bias for capsules), analytic height and normals (never derived on a
//   moving part), albedo banded from a fixed local key on the part's ramp, far limbs one step darker.
// - After the parts: inner separations (the part behind steps one ramp darker where a part in front
//   touches it), cluster cleanup (orphans, 1 px holes), the outer outline, then hit flash.
// - Facing: the SKELETON is mirrored (positions x -> -x) before rasterising, never the buffer, so
//   normals stay correct and near/far stay near/far; the weapon socket follows the near hand in both
//   facings (animation-motion.md §2.7).
// - Secondary: a verlet chain (scarf), a hem-lag spring and a hurt-recoil spring, stepped at 60 Hz.
//
// Per-frame paths (fk, sample, applyLayers, solveIK, stepSecondary, rasterize) allocate nothing:
// scratch arrays live on the rig and are sized once per target buffer size.

import { PixelBuf } from '../art/pixelbuf.js';
import { RAMPS, HERO_OUTLINE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { createChain, resetChain, stepChain } from './chain.js';
import { createSpring, springStep } from './springs.js';
import { solveTwoBone } from './ik.js';

const D2R = Math.PI / 180;
const wrap180 = (a) => { a %= 360; if (a > 180) a -= 360; else if (a <= -180) a += 360; return a; };

/** Local shading key (upper left, in front of the viewer): bakes a gentle form shade into albedo. */
const KX = -0.45 / 1.0, KY = -0.55 / 1.0, KZ = 0.7 / 1.0, KL = Math.hypot(KX, KY, KZ);

/**
 * @typedef {Object} JointDef
 * @property {string} name @property {string|null} parent
 * @property {[number, number]} off  offset in the parent's frame: x along the parent's angle, y along angle+90
 * @property {number} rest  local rest angle (deg) @property {number} [steps] quantisation steps (default 16)
 * @property {[number, number]} [lag]  weights of the rig's lag springs on this joint's position (rig px)
 */
/**
 * @typedef {Object} PartDef
 * @property {string} name
 * @property {'capsule'|'ellipse'|'poly'|'stamp'|'chain'|'line'|'jpoly'} kind
 * @property {string[]} [joints]                        jpoly vertices (joint names, any winding)
 * @property {boolean} [even] capsule endpoints on pixel corners (2 px limbs) @property {boolean} [thin] @property {boolean} [noOutline] @property {boolean} [hidden]
 * @property {number} [under]  line: colour of a 1 px shade drawn on the line's under side, only on empty pixels
 * @property {(u: number, t: number) => number} [tone]  poly / jpoly: ramp step delta from u (0..1 across the row, rig space back->front) and t (0..1 top->bottom)
 * @property {string} [a] @property {string} [b]       capsule endpoints (joints)
 * @property {number} [r0] @property {number} [r1]      capsule radii
 * @property {string} [frame]                           joint whose frame holds poly points / ellipse centre / stamp
 * @property {Array<number[]>} [pts]                    poly points [u, v, lagWeight?] in the frame (u along, v across)
 * @property {[number, number]} [c] @property {number} [rx] @property {number} [ry]   ellipse in the frame
 * @property {{ w: number, h: number, cells: any[] }} [stamp] @property {[number, number]} [at]  stamp top-left offset (u, v) in the frame, facing right
 * @property {[number, number]} [pin]  stamp top-left as an unrotated px offset from the joint (instead of `at`)
 * @property {string} ramp  ramp name @property {number} base  base ramp index @property {number} [minIdx]
 * @property {number} [mat] @property {number} [h] base height px @property {number} [emis] 0..1
 * @property {boolean} [far] one ramp step darker, lower height @property {boolean} [unshaded]
 */
/**
 * @typedef {Object} RigDef
 * @property {string} id @property {number} H
 * @property {JointDef[]} joints @property {PartDef[]} parts
 * @property {{ w: number, h: number, ax: number, ay: number }} buf   default raster buffer and ground pivot
 * @property {Record<string, any>} [rest]   rest pose JSON
 * @property {{ socket: string, off: [number, number], n: number, seg: number, r0: number, r1: number }} [chain]
 * @property {number} [outline]  outline colour (default HERO_OUTLINE), false for none
 */

/**
 * @typedef {Object} Pose
 * @property {Float64Array} root [x, y] px @property {Float64Array} rot per joint (deg, from rest)
 * @property {Float64Array} emis per part multiplier (default 1) @property {Float64Array} z per part order override (NaN = default)
 * @property {Float64Array} tr per joint [dx, dy] in the parent's frame @property {Uint8Array} hide per part 1 = not drawn
 * @property {Uint8Array} exact per joint 1 = skip angle quantisation this sample (set by solveIK)
 * @property {number} smear
 */

/** @param {Rig|RigDef} rigOrDef @returns {Pose} */
export function createPose(rigOrDef) {
  const def = /** @type {any} */ (rigOrDef).def ?? rigOrDef;
  const p = { root: new Float64Array(2), rot: new Float64Array(def.joints.length), emis: new Float64Array(def.parts.length).fill(1), z: new Float64Array(def.parts.length).fill(NaN),
    tr: new Float64Array(def.joints.length * 2), hide: Uint8Array.from(def.parts.map((q) => (q.hidden ? 1 : 0))), exact: new Uint8Array(def.joints.length), smear: 0 };
  return p;
}

/** Copy pose a into out. */
export function copyPose(a, out) { out.root.set(a.root); out.rot.set(a.rot); out.emis.set(a.emis); out.z.set(a.z); out.tr.set(a.tr); out.hide.set(a.hide); out.exact.fill(0); out.smear = a.smear; return out; }

/**
 * Blend two poses: angles by shortest arc, root and emissive linearly, z and smear from the
 * nearer key. Allocation-free. @param {Pose} a @param {Pose} b @param {number} t @param {Pose} out
 */
export function blendPose(a, b, t, out) {
  for (let i = 0; i < a.rot.length; i++) out.rot[i] = a.rot[i] + wrap180(b.rot[i] - a.rot[i]) * t;
  out.root[0] = a.root[0] + (b.root[0] - a.root[0]) * t; out.root[1] = a.root[1] + (b.root[1] - a.root[1]) * t;
  for (let i = 0; i < a.emis.length; i++) out.emis[i] = a.emis[i] + (b.emis[i] - a.emis[i]) * t;
  for (let i = 0; i < a.tr.length; i++) out.tr[i] = a.tr[i] + (b.tr[i] - a.tr[i]) * t;
  const src = t < 0.5 ? a : b;
  if (src !== out) { out.z.set(src.z); out.hide.set(src.hide); }
  out.exact.fill(0);
  out.smear = src.smear;
  return out;
}

/**
 * Resolve pose JSON ({ root, rot, z, emis }) against a rig into `out` (load time).
 * Unknown joint or part names throw, so a typo in a clip fails at load.
 */
export function poseFromJSON(rig, json, out = createPose(rig)) {
  const def = rig.def ?? rig;
  const rest = def.rest ?? {};
  out.root[0] = (json.root ?? rest.root ?? [0, 0])[0]; out.root[1] = (json.root ?? rest.root ?? [0, 0])[1];
  out.rot.fill(0); out.emis.fill(1); out.z.fill(NaN); out.tr.fill(0); out.exact.fill(0); out.smear = json.smear ? 1 : 0;
  def.parts.forEach((q, i) => { out.hide[i] = q.hidden ? 1 : 0; });
  const jIdx = rig.jointIndex ?? Object.fromEntries(def.joints.map((j, i) => [j.name, i]));
  const pIdx = rig.partIndex ?? Object.fromEntries(def.parts.map((p, i) => [p.name, i]));
  for (const [k, v] of Object.entries({ ...(rest.rot ?? {}), ...(json.rot ?? {}) })) { if (!(k in jIdx)) throw new Error(`pose: unknown joint '${k}'`); out.rot[jIdx[k]] = v; }
  for (const [k, v] of Object.entries(json.emis ?? {})) { if (!(k in pIdx)) throw new Error(`pose: unknown part '${k}'`); out.emis[pIdx[k]] = v; }
  for (const [k, v] of Object.entries(json.z ?? {})) { if (!(k in pIdx)) throw new Error(`pose: unknown part '${k}'`); out.z[pIdx[k]] = v; }
  for (const [k, v] of Object.entries({ ...(rest.tr ?? {}), ...(json.tr ?? {}) })) { if (!(k in jIdx)) throw new Error(`pose: unknown joint '${k}'`); out.tr[jIdx[k] * 2] = v[0]; out.tr[jIdx[k] * 2 + 1] = v[1]; }
  for (const k of json.hide ?? []) { if (!(k in pIdx)) throw new Error(`pose: unknown part '${k}'`); out.hide[pIdx[k]] = 1; }
  for (const k of json.show ?? []) { if (!(k in pIdx)) throw new Error(`pose: unknown part '${k}'`); out.hide[pIdx[k]] = 0; }
  return out;
}

/** Pose back to JSON (tools, retarget round trips). */
export function poseToJSON(rig, p) {
  const rot = {};
  rig.def.joints.forEach((j, i) => { if (Math.abs(p.rot[i]) > 1e-9) rot[j.name] = Math.round(p.rot[i] * 100) / 100; });
  const out = /** @type {any} */ ({ root: [Math.round(p.root[0] * 100) / 100, Math.round(p.root[1] * 100) / 100], rot });
  // R4 channels, written only when used (so R3 clips round-trip unchanged)
  const tr = {}, z = {}, emis = {}, hide = [], show = [];
  rig.def.joints.forEach((j, i) => { if (Math.abs(p.tr[i * 2]) > 1e-9 || Math.abs(p.tr[i * 2 + 1]) > 1e-9) tr[j.name] = [Math.round(p.tr[i * 2] * 100) / 100, Math.round(p.tr[i * 2 + 1] * 100) / 100]; });
  rig.def.parts.forEach((q, i) => {
    if (!Number.isNaN(p.z[i])) z[q.name] = p.z[i];
    if (Math.abs(p.emis[i] - 1) > 1e-9) emis[q.name] = Math.round(p.emis[i] * 1000) / 1000;
    if (p.hide[i] && !q.hidden) hide.push(q.name); else if (!p.hide[i] && q.hidden) show.push(q.name);
  });
  if (Object.keys(tr).length) out.tr = tr;
  if (Object.keys(z).length) out.z = z;
  if (Object.keys(emis).length) out.emis = emis;
  if (hide.length) out.hide = hide;
  if (show.length) out.show = show;
  if (p.smear) out.smear = true;
  return out;
}

/**
 * @typedef {ReturnType<typeof createRig>} Rig
 */

/**
 * @param {RigDef} def
 * @param {{ seed?: number, quantise?: boolean, hysteresis?: number }} [opts]
 *   quantise: false and hysteresis: 0 exist only for the checks' negative controls.
 */
export function createRig(def, opts = {}) {
  const J = def.joints.length, P = def.parts.length;
  const jointIndex = Object.fromEntries(def.joints.map((j, i) => [j.name, i]));
  const partIndex = Object.fromEntries(def.parts.map((p, i) => [p.name, i]));
  const parent = Int32Array.from(def.joints.map((j) => (j.parent == null ? -1 : jointIndex[j.parent])));
  def.joints.forEach((j, i) => { if (parent[i] >= i) throw new Error(`rig ${def.id}: joint '${j.name}' must come after its parent`); });
  const offX = Float64Array.from(def.joints.map((j) => j.off?.[0] ?? 0)), offY = Float64Array.from(def.joints.map((j) => j.off?.[1] ?? 0));
  const rest = Float64Array.from(def.joints.map((j) => j.rest ?? 0));
  const steps = Int32Array.from(def.joints.map((j) => j.steps ?? 16));
  const lagWX = Float64Array.from(def.joints.map((j) => j.lag?.[0] ?? 0)), lagWY = Float64Array.from(def.joints.map((j) => j.lag?.[1] ?? 0));
  const quant = opts.quantise ?? true, hyst = opts.hysteresis ?? 4;
  const LG = def.lag ?? {};

  // part tables (resolved once)
  const parts = def.parts.map((p, i) => {
    const r = RAMPS[p.ramp]; if (!r) throw new Error(`rig ${def.id}: part '${p.name}' unknown ramp '${p.ramp}'`);
    const ref = (n) => { if (n == null) return -1; if (!(n in jointIndex)) throw new Error(`rig ${def.id}: part '${p.name}' unknown joint '${n}'`); return jointIndex[n]; };
    return { ...p, i, ja: ref(p.a), jb: ref(p.b), jf: ref(p.frame ?? p.a), colors: Int32Array.from(r), mat: p.mat ?? MAT.ACTOR, h: p.h ?? 4, minIdx: p.minIdx ?? 0, emis: p.emis ?? 0,
      pts: p.pts ? Float64Array.from(p.pts.flatMap((q) => [q[0], q[1], q[2] ?? 0])) : null,
      jv: p.joints ? Int32Array.from(p.joints.map(ref)) : null, tone: p.tone ?? null,
      soul: p.soulEdge ? { ...p.soulEdge, ids: new Set(p.soulEdge.parts.map((n) => { if (!(n in partIndex)) throw new Error(`rig ${def.id}: part '${p.name}' soulEdge unknown part '${n}'`); return partIndex[n] + 1; })),
        jf: ref(p.soulEdge.from), cols: Int32Array.from(RAMPS[p.soulEdge.ramp] ?? (() => { throw new Error(`rig ${def.id}: soulEdge ramp '${p.soulEdge.ramp}'`); })()) } : null };
  });

  const rig = {
    def, J, P, jointIndex, partIndex, parent, rest, steps,
    /** current pose (callers may sample into it) */
    pose: /** @type {Pose} */ (null),
    // FK state
    rawW: new Float64Array(J), qW: new Float64Array(J), qStep: new Int32Array(J), qInit: new Uint8Array(J),
    jx: new Float64Array(J), jy: new Float64Array(J), sx: new Float64Array(J), sy: new Float64Array(J),
    rx: new Float64Array(J), ry: new Float64Array(J), rw: new Float64Array(J),
    lagWX, lagWY, hasLag: lagWX.some((v) => v !== 0) || lagWY.some((v) => v !== 0), hasRim: def.parts.some((p) => p.rimTop != null), hasEdge: def.parts.some((p) => p.rimBack || p.soulEdge),
    facing: 1, quant, hyst,
    // secondary
    chain: def.chain ? createChain({ n: def.chain.n, seg: def.chain.seg, seed: opts.seed ?? 1, gravity: def.chain.gravity ?? 300, damping: def.chain.damping ?? 0.9, wind: def.chain.wind ?? 80, wave: def.chain.wave, wavePeriod: def.chain.wavePeriod, waveLen: def.chain.waveLen, maxBend: def.chain.maxBend, iters: def.chain.iters, taut: def.chain.taut, lift: def.chain.lift }) : null,
    chainLive: false, wax: 0, way: 0, pwax: NaN, pway: NaN, pvy0: NaN, tick: 0, chainLift: 1, chainDrift: 1,   // R4-fix: per-state scarf buoyancy / drift scales (the puppet sets them)
    hem: createSpring(5, 0.5), hurt: createSpring(6, 0.45),
    // world-space lag springs (px): x follows -vx, y follows -vy of the anchor; hem.x mirrors lagW.x into rig space
    lagW: createSpring(LG.hz ?? 5, LG.zeta ?? 0.5), lift: createSpring(LG.hzY ?? 4, LG.zetaY ?? 0.45),
    clothFloor: Infinity, lagK: LG.kx ?? 0.03, lagMax: LG.maxX ?? 3, liftK: LG.ky ?? 0, liftUp: LG.maxUp ?? 0, liftDown: LG.maxDown ?? 0, lagScale: 1,
    // raster scratch
    _w: 0, _h: 0, partId: new Uint8Array(0), queue: new Int32Array(0), mark: new Uint8Array(0), order: new Int32Array(P), orderKey: new Float64Array(P),
    xs: new Float64Array(32), ik: new Float64Array(3),
    out: { anchorX: 0, anchorY: 0 },
    _parts: parts,
  };
  rig.pose = createPose(rig);
  poseFromJSON(rig, def.rest ?? {}, rig.pose);
  return Object.assign(rig, {
    /** reset hysteresis + secondary state (deterministic restart, e.g. on room load) */
    reset() { rig.qInit.fill(0); rig.chainLive = false; rig.hem.x = rig.hem.v = rig.hem.target = 0; rig.hurt.x = rig.hurt.v = rig.hurt.target = 0; rig.lagW.x = rig.lagW.v = rig.lagW.target = 0; rig.lift.x = rig.lift.v = rig.lift.target = 0; rig.pwax = rig.pway = rig.pvy0 = NaN; rig.tick = 0; },
    rawFK: (pose) => rawFK(rig, pose),
    fk: (pose, facing = 1) => fk(rig, pose, facing),
    sample: (clip, tick, out) => sampleClipInto(rig, clip, tick, out),
    applyLayers: (pose, o) => applyLayers(rig, pose, o),
    solveIK: (pose, targets) => solveIK(rig, pose, targets),
    stepSecondary: (dt, anchorX, anchorY) => stepSecondary(rig, dt, anchorX, anchorY),
    hurtKick: (dir) => { rig.hurt.v += 220 * (dir || 1); },
  });
}

// ---- quantisation with hysteresis --------------------------------------------------------------

function quantise(rig, j, raw) {
  if (!rig.quant) return raw;
  const n = rig.steps[j], st = 360 / n;
  if (!rig.qInit[j]) { rig.qStep[j] = Math.round(raw / st); rig.qInit[j] = 1; return rig.qStep[j] * st; }
  const cur = rig.qStep[j] * st, diff = wrap180(raw - cur);
  if (Math.abs(diff) > st / 2 + rig.hyst) rig.qStep[j] = Math.round((cur + diff) / st);
  return rig.qStep[j] * st;
}

/** Forward kinematics into rig.jx/jy (float) and rig.sx/sy (pixel centres), rig-space (facing right). */
function fk(rig, pose, facing) {
  rig.facing = facing < 0 ? -1 : 1;
  const { J, parent, rest } = rig, offX = rig.def.joints, rot = pose.rot, tr = pose.tr, ex = pose.exact;
  const lagX = rig.hasLag ? rig.lagW.x * rig.facing * rig.lagScale : 0, lagY = rig.hasLag ? rig.lift.x * rig.lagScale : 0;
  for (let j = 0; j < J; j++) {
    const p = parent[j];
    if (p < 0) { rig.jx[j] = pose.root[0]; rig.jy[j] = pose.root[1]; rig.rawW[j] = rest[j] + rot[j]; }
    else {
      const a = rig.qW[p] * D2R, c = Math.cos(a), s = Math.sin(a), o = offX[j].off;
      const ox = (o ? o[0] : 0) + tr[j * 2], oy = (o ? o[1] : 0) + tr[j * 2 + 1];
      rig.jx[j] = rig.jx[p] + ox * c - oy * s + lagX * rig.lagWX[j]; rig.jy[j] = rig.jy[p] + ox * s + oy * c + lagY * rig.lagWY[j];
      // cloth corners (lag joints) rest on the floor the caller set (rig.clothFloor, rig-space y), never below it
      if (rig.jy[j] > rig.clothFloor && (rig.lagWX[j] !== 0 || rig.lagWY[j] !== 0)) rig.jy[j] = rig.clothFloor;
      rig.rawW[j] = rig.rawW[p] + rest[j] + rot[j];
    }
    if (ex[j]) { rig.qW[j] = rig.rawW[j]; rig.qInit[j] = 0; } else rig.qW[j] = quantise(rig, j, rig.rawW[j]);
    rig.sx[j] = Math.floor(rig.jx[j]) + 0.5; rig.sy[j] = Math.floor(rig.jy[j]) + 0.5;
  }
  return rig;
}

/** Unquantised FK (no lag) into rig.rx / rig.ry / rig.rw: where the pose's joints truly are (IK targets). */
function rawFK(rig, pose) {
  const { J, parent, rest } = rig, defs = rig.def.joints, rot = pose.rot, tr = pose.tr;
  for (let j = 0; j < J; j++) {
    const p = parent[j];
    if (p < 0) { rig.rx[j] = pose.root[0]; rig.ry[j] = pose.root[1]; rig.rw[j] = rest[j] + rot[j]; continue; }
    const a = rig.rw[p] * D2R, c = Math.cos(a), s = Math.sin(a), o = defs[j].off;
    const ox = (o ? o[0] : 0) + tr[j * 2], oy = (o ? o[1] : 0) + tr[j * 2 + 1];
    rig.rx[j] = rig.rx[p] + ox * c - oy * s; rig.ry[j] = rig.ry[p] + ox * s + oy * c;
    rig.rw[j] = rig.rw[p] + rest[j] + rot[j];
  }
  return rig;
}

// ---- clip sampling (clips.js owns the format; this is the hot path) ------------------------------

function resolved(rig, clip) {
  let r = clip._res?.get(rig.def.id);
  if (r) return r;
  if (!clip._res) clip._res = new Map();
  r = clip.frames.map((f) => poseFromJSON(rig, typeof f.pose === 'string' ? clip.poses?.[f.pose] ?? (() => { throw new Error(`clip ${clip.id}: unknown pose '${f.pose}'`); })() : f.pose ?? {}));
  r.forEach((p, i) => { p.smear = clip.frames[i].smear ? 1 : p.smear; });
  clip._res.set(rig.def.id, r);
  return r;
}

/** @param {any} clip loaded clip @param {number} tick @param {Pose} out */
function sampleClipInto(rig, clip, tick, out) {
  const poses = resolved(rig, clip), n = clip.frames.length, len = clip.length;
  let t = Math.floor(tick);
  t = clip.loop ? ((t % len) + len) % len : Math.max(0, Math.min(len - 1, t));
  let k = n - 1;
  while (k > 0 && clip.starts[k] > t) k--;
  const f = clip.frames[k];
  if (!f.ease || f.ease === 'step' || (!clip.loop && k === n - 1)) return copyPose(poses[k], out);
  const u = (tick - clip.starts[k]) / f.ticks;
  const e = f.ease === 'in2' ? u * u : f.ease === 'out2' ? 1 - (1 - u) * (1 - u) : f.ease === 'in4' ? u * u * u * u : u;
  return blendPose(poses[k], poses[(k + 1) % n], Math.max(0, Math.min(1, e)), out);
}

// ---- procedural layers (animation-motion.md §3.4) -------------------------------------------------

/**
 * Additive procedural layers, in order: breathing, lean into velocity, landing squash, aim, hurt
 * recoil. All inputs are optional; `o` can be one object the caller reuses every tick.
 * @param {Pose} pose
 * @param {{ vx?: number, facing?: number, grounded?: boolean, landTicks?: number, aim?: number, tick?: number, breath?: number, lean?: number }} o
 *   vx px/s (world), facing (default rig.facing), landTicks: ticks since landing (>= 8 = none),
 *   breath: weight 0..1 (idle 1, fades out elsewhere), lean: weight (0 in attacks, default 1)
 */
function applyLayers(rig, pose, o) {
  const ji = rig.jointIndex, r = pose.rot;
  const tick = o.tick ?? rig.tick;
  const bw = o.breath ?? 0;
  if (bw > 0) {
    const s = Math.sin((tick / 144) * 2 * Math.PI);             // 2.4 s at 60 Hz
    r[ji.chest] += 2 * s * bw; r[ji.neck] -= 1 * s * bw;
    pose.root[1] += (s > 0.6 ? 1 : 0) * bw;                       // 1 px chest drop at the bottom of the breath
    // R4-fix (motion critic 10): the breath shows on the head. It settles 1 px into the shoulders on the out-breath
    // (before and after the chest drop), so an idle figure changes about 60 px four times per breath instead of 0-18.
    if (s > 0.2 && bw >= 0.5) pose.tr[ji.neck * 2] -= 1;
  }
  const lw = o.lean ?? 1;
  if (lw > 0 && o.vx) {
    const f = o.facing ?? rig.facing, lean = Math.max(-10, Math.min(10, o.vx * f * 0.04)) * lw;
    r[ji.spine] += lean; r[ji.neck] -= lean / 2;
  }
  const lt = o.landTicks ?? 99;
  if (lt < 8) {
    const k = 1 - lt / 8;
    pose.root[1] += 2 * k;
    r[ji.hip_n] -= 12 * k; r[ji.hip_f] -= 12 * k; r[ji.knee_n] += 25 * k; r[ji.knee_f] += 25 * k; r[ji.ankle_n] -= 13 * k; r[ji.ankle_f] -= 13 * k;
    r[ji.shoulder_n] -= 10 * k; r[ji.shoulder_f] += 10 * k;
  }
  if (o.aim) r[ji.shoulder_n] += Math.max(-35, Math.min(35, o.aim));
  if (rig.hurt.x) { r[ji.spine] -= rig.hurt.x * 0.6; r[ji.neck] -= rig.hurt.x * 0.4; }
  return pose;
}

// ---- IK --------------------------------------------------------------------------------------------

const LIMBS = { foot_n: ['hip_n', 'knee_n', 'ankle_n', 1], foot_f: ['hip_f', 'knee_f', 'ankle_f', 1], hand_n: ['shoulder_n', 'elbow_n', 'hand_n', -1], hand_f: ['shoulder_f', 'elbow_f', 'hand_f', -1] };
const LIMB_NAMES = Object.keys(LIMBS);
const ARM_CHAIN = ['spine', 'chest'];

/**
 * Two-bone IK for feet (knees bend forward) and hands (elbows bend back), blended by weight.
 * targets: { foot_n?: [x, y, w, footAngle?, exact?, bend?], ... } in rig space (ground pivot origin, facing right),
 * x/y = the ANKLE / HAND position. footAngle (deg world, default 0 = flat) sets the ankle rotation
 * for feet; pass NaN to keep the clip's. Writes local rotations into `pose`. Allocation-free.
 * R4: at weight 1 the limb's joints are marked pose.exact (drawn unquantised) unless exact === 0;
 * bend (+1 / -1) overrides the limb's default bend side (an elbow that must point up).
 */
function solveIK(rig, pose, targets) {
  if (!targets) return pose;
  const ji = rig.jointIndex, P = rig.parent, rest = rig.rest, J = rig.def.joints;
  for (let li = 0; li < LIMB_NAMES.length; li++) {
    const name = LIMB_NAMES[li], t = targets[name];
    if (!t || !(t[2] > 0)) continue;
    const L = LIMBS[name], a = ji[L[0]], b = ji[L[1]], c = ji[L[2]], bend = t[5] || L[3];   // t[5]: bend sign override (R4)
    // raw FK up to the limb root (unquantised, so IK aims at the true position)
    let x = pose.root[0], y = pose.root[1], wAng = rest[0] + pose.rot[0];
    const chain = a === ji.hip_n || a === ji.hip_f ? 0 : 1;
    if (chain === 1) {
      for (let q = 0; q < 2; q++) { const jn = ARM_CHAIN[q]; const j = ji[jn], o = J[j].off; const ar = wAng * D2R; x += o[0] * Math.cos(ar) - o[1] * Math.sin(ar); y += o[0] * Math.sin(ar) + o[1] * Math.cos(ar); wAng += rest[j] + pose.rot[j]; }
    }
    const o = J[a].off, ar = wAng * D2R;
    x += o[0] * Math.cos(ar) - o[1] * Math.sin(ar); y += o[0] * Math.sin(ar) + o[1] * Math.cos(ar);
    const l1 = Math.hypot(J[b].off[0], J[b].off[1]), l2 = Math.hypot(J[c].off[0], J[c].off[1]);
    solveTwoBone(x, y, l1, l2, t[0], t[1], bend, rig.ik);
    const w = Math.min(1, t[2]);
    const rA = rig.ik[0] - wAng - rest[a], rB = rig.ik[1] - rig.ik[0] - rest[b];
    pose.rot[a] += wrap180(rA - pose.rot[a]) * w;
    pose.rot[b] += wrap180(rB - pose.rot[b]) * w;
    // R4: a limb solved at full weight is drawn at its exact angles (no quantisation), so the end
    // effector lands on the target pixel; targets[4] === 0 opts out
    if (w >= 1 && t[4] !== 0) { pose.exact[a] = 1; pose.exact[b] = 1; }
    if (chain === 0 && t.length > 3 && !Number.isNaN(t[3])) {
      const shin = wAng + rest[a] + pose.rot[a] + rest[b] + pose.rot[b];
      pose.rot[c] += wrap180((t[3] ?? 0) - shin - rest[c] - pose.rot[c]) * w;
      if (w >= 1 && t[4] !== 0) pose.exact[c] = 1;
    }
    void P;
  }
  return pose;
}

// ---- secondary motion ------------------------------------------------------------------------------

/**
 * Step the scarf chain and the hem / hurt springs one fixed tick. anchorX/Y = the ground pivot in
 * WORLD px (where the feet are). Uses the joints from the last fk()/rasterize() call.
 */
function stepSecondary(rig, dt, anchorX, anchorY) {
  const ch = rig.def.chain;
  const vx = Number.isNaN(rig.pwax) ? 0 : (anchorX - rig.pwax) / dt;
  rig.pwax = anchorX; rig.pway = anchorY; rig.wax = anchorX; rig.way = anchorY;
  const vy = Number.isNaN(rig.pvy0) ? 0 : (anchorY - rig.pvy0) / dt; rig.pvy0 = anchorY;
  // world-space lag (R4): the cloth keeps streaming where it was when the body turns round
  rig.lagW.target = Math.max(-rig.lagMax, Math.min(rig.lagMax, -rig.lagK * vx));
  rig.lift.target = Math.max(-rig.liftUp, Math.min(rig.liftDown, -rig.liftK * vy));
  springStep(rig.lagW, dt); springStep(rig.lift, dt); springStep(rig.hurt, dt);
  rig.hem.x = rig.lagW.x * rig.facing * rig.lagScale; rig.hem.v = rig.lagW.v * rig.facing; rig.hem.target = rig.lagW.target * rig.facing;
  if (ch && rig.chain) {
    rig.chain.lift = (ch.lift ?? 0) * rig.chainLift;
    const s = rig.jointIndex[ch.socket], a = rig.qW[s] * D2R;
    const lx = rig.jx[s] + ch.off[0] * Math.cos(a) - ch.off[1] * Math.sin(a), ly = rig.jy[s] + ch.off[0] * Math.sin(a) + ch.off[1] * Math.cos(a);
    const sx = anchorX + rig.facing * lx, sy = anchorY + ly;
    if (!rig.chainLive) { resetChain(rig.chain, sx, sy, -rig.facing, 0.6); rig.chainLive = true; }
    if (ch.drift) rig.chain.driftX = -rig.facing * ch.drift * rig.chainDrift;
    stepChain(rig.chain, dt, sx, sy, rig.tick);
  }
  rig.tick++;
}

// ---- rasteriser ------------------------------------------------------------------------------------

function ensureScratch(rig, w, h) {
  if (rig._w === w && rig._h === h) return;
  rig._w = w; rig._h = h; rig.partId = new Uint8Array(w * h); rig.queue = new Int32Array(w * h); rig.mark = new Uint8Array(w * h);
}

/** shade index from a normal (local key), -1 / 0 / +1 */
const band = (nx, ny, nz) => { const d = (nx * KX + ny * KY + nz * KZ) / KL; return d > 0.86 ? 1 : d > 0.5 ? 0 : -1; };

function writePx(rig, buf, part, x, y, nx, ny, nz, h, emis, ramps, dTone = 0) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return;
  const cols = ramps && ramps[part.name] ? ramps[part.name] : part.colors;
  let idx = part.base + dTone + (part.unshaded ? 0 : band(nx, ny, nz)) - (part.far ? 1 : 0);
  idx = idx < part.minIdx ? part.minIdx : idx > cols.length - 1 ? cols.length - 1 : idx;
  buf.set(x, y, cols[idx], part.mat, h - (part.far ? 2 : 0), emis, nx, ny);
  rig.partId[y * buf.w + x] = part.i + 1;
}

function rasterCapsule(rig, buf, part, ax, ay, bx, by, r0, r1, emis, ramps) {
  const pad = Math.max(r0, r1) + 1;
  const minX = Math.floor(Math.min(ax, bx) - pad), maxX = Math.ceil(Math.max(ax, bx) + pad);
  const minY = Math.floor(Math.min(ay, by) - pad), maxY = Math.ceil(Math.max(ay, by) + pad);
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const px = x + 0.5 - ax, py = y + 0.5 - ay;
    const t = L2 > 0 ? Math.max(0, Math.min(1, (px * ex + py * ey) / L2)) : 0;
    const qx = px - ex * t, qy = py - ey * t, d = Math.sqrt(qx * qx + qy * qy), r = r0 + (r1 - r0) * t;
    if (d > r + 0.15) continue;
    const k = d > 1e-6 ? Math.min(1, d / r) / d : 0, nx = qx * k, ny = qy * k, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    writePx(rig, buf, part, x, y, nx, ny, nz, part.h + Math.sqrt(Math.max(0, r * r - d * d)), emis, ramps);
  }
}

function rasterize_(rig, pose, buf, o) {
  const facing = (o?.facing ?? 1) < 0 ? -1 : 1, flash = o?.flash ?? 0, ramps = o?.ramps ?? null;
  const AX = o?.anchorX ?? rig.def.buf.ax, AY = o?.anchorY ?? rig.def.buf.ay;
  fk(rig, pose, facing);
  ensureScratch(rig, buf.w, buf.h);
  buf.reset(); rig.partId.fill(0);
  const P = rig.P, parts = rig._parts, f = facing;
  // draw order: default part order, overridden per key by pose.z (insertion sort, no allocation)
  for (let i = 0; i < P; i++) { rig.order[i] = i; rig.orderKey[i] = Number.isNaN(pose.z[i]) ? i : pose.z[i]; }
  for (let i = 1; i < P; i++) { const v = rig.order[i], k = rig.orderKey[v]; let j = i - 1; while (j >= 0 && rig.orderKey[rig.order[j]] > k) { rig.order[j + 1] = rig.order[j]; j--; } rig.order[j + 1] = v; }

  const skip = o?.skip ?? null, show = o?.show ?? null;
  for (let oi = 0; oi < P; oi++) {
    const part = parts[rig.order[oi]];
    // R5: `show` (per part 1) draws a part its definition hides by default (the worn weapon, the worn mask); `skip` wins
    if ((skip && skip[part.i]) || (pose.hide[part.i] && !(show && show[part.i] && part.hidden))) continue;
    const e255 = Math.round(part.emis * pose.emis[part.i] * 255);
    if (part.kind === 'capsule') {
      // `even`: endpoints on pixel corners (rig space, so both facings mirror exactly): r ~1 gives a clean 2 px limb
      const k = part.even ? 0.5 : 0;
      rasterCapsule(rig, buf, part, AX + f * (rig.sx[part.ja] - k), AY + rig.sy[part.ja] - k, AX + f * (rig.sx[part.jb] - k), AY + rig.sy[part.jb] - k, part.r0, part.r1 ?? part.r0, e255, ramps);
    } else if (part.kind === 'line') {
      rasterLine(rig, buf, part, Math.floor(AX + f * rig.sx[part.ja]), Math.floor(AY + rig.sy[part.ja]), Math.floor(AX + f * rig.sx[part.jb]), Math.floor(AY + rig.sy[part.jb]), e255, ramps);
    } else if (part.kind === 'jpoly') {
      rasterPoly(rig, buf, part, AX, AY, f, e255, ramps);
    } else if (part.kind === 'ellipse') {
      const j = part.jf, a = rig.qW[j] * D2R, c = Math.cos(a), s = Math.sin(a);
      const cu = part.c[0], cv = part.c[1];
      const cx = AX + f * (rig.sx[j] + cu * c - cv * s), cy = AY + rig.sy[j] + cu * s + cv * c;
      const R = Math.max(part.rx, part.ry) + 1;
      for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
        const dx = (x + 0.5 - cx) * f, dy = y + 0.5 - cy;               // back into rig orientation
        const u = (dx * c + dy * s) / part.rx, v = (-dx * s + dy * c) / part.ry, q = u * u + v * v;
        if (q > 1.04) continue;
        const qq = Math.min(1, Math.sqrt(q)), sc = q > 1e-9 ? qq / Math.sqrt(q) : 0;
        // normal in rig space (u along, v across) -> world, then mirror x
        let nx = (u * c - v * s) * sc, ny = (u * s + v * c) * sc;
        nx *= f;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        writePx(rig, buf, part, x, y, nx, ny, nz, part.h + Math.max(part.rx, part.ry) * nz, e255, ramps);
      }
    } else if (part.kind === 'poly') {
      rasterPoly(rig, buf, part, AX, AY, f, e255, ramps);
    } else if (part.kind === 'stamp') {
      const j = part.jf, a = rig.qW[j] * D2R, c = Math.cos(a), s = Math.sin(a), at = part.at, pin = part.pin;
      // `pin`: an unrotated pixel offset from the joint (a glove centred on the pole at any angle)
      // R5 `nudge` [dx, dy]: an unrotated rig-space px offset after the rotated `at` (an overlay locked to another stamp)
      const nd = part.nudge;
      const lx = (pin ? rig.sx[j] + pin[0] : rig.sx[j] + at[0] * c - at[1] * s) + (nd ? nd[0] : 0), ly = (pin ? rig.sy[j] + pin[1] : rig.sy[j] + at[0] * s + at[1] * c) + (nd ? nd[1] : 0);
      const st = part.stamp, x0 = f > 0 ? Math.floor(AX + lx) : 2 * AX - 1 - Math.floor(AX + lx) - (st.w - 1), y0 = Math.floor(AY + ly);
      for (let jj = 0; jj < st.h; jj++) for (let ii = 0; ii < st.w; ii++) {
        const cell = st.cells[jj * st.w + ii];
        if (!cell) continue;
        const x = x0 + (f > 0 ? ii : st.w - 1 - ii), y = y0 + jj;
        if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) continue;
        const n = cell.n;
        buf.set(x, y, cell.c, cell.m ?? part.mat, (cell.h ?? 0) + part.h, Math.round((cell.e ?? 0) * 255 * pose.emis[part.i]), n ? n[0] * f : 0, n ? n[1] : 0);
        rig.partId[y * buf.w + x] = part.i + 1;
      }
    } else if (part.kind === 'chain' && rig.chain) {
      const ch = rig.chain, n = ch.n;
      let ox, oy;
      if (rig.chainLive) { ox = AX - rig.wax; oy = AY - rig.way; }
      else {                                                   // never stepped (stills): hang at rest from the socket
        const sj = rig.jointIndex[rig.def.chain.socket], a = rig.qW[sj] * D2R, so = rig.def.chain.off;
        const lx = rig.jx[sj] + so[0] * Math.cos(a) - so[1] * Math.sin(a), ly = rig.jy[sj] + so[0] * Math.sin(a) + so[1] * Math.cos(a);
        resetChain(ch, AX + f * lx, AY + ly, -f, 0.75); ox = 0; oy = 0;
      }
      for (let i = 0; i + 1 < n; i++) {
        const t0 = i / (n - 1), t1 = (i + 1) / (n - 1);
        rasterCapsule(rig, buf, part, ch.x[i] + ox, ch.y[i] + oy, ch.x[i + 1] + ox, ch.y[i + 1] + oy, part.r0 + (part.r1 - part.r0) * t0, part.r0 + (part.r1 - part.r0) * t1, e255, ramps);
      }
    }
  }
  separateParts(rig, buf);
  cleanupMask(rig, buf);
  const oc = o?.outline === false ? -1 : (o?.outline ?? rig.def.outline ?? HERO_OUTLINE);
  if (oc >= 0) outlineOuter(rig, buf, oc);
  if (oc >= 0 && rig.hasRim && !o?.noRim) rimTop(rig, buf, ramps);
  if (oc >= 0 && rig.hasEdge && !o?.noRim) edgeLight(rig, buf, ramps, AX, AY, f);
  // R4-fix: the hurt rim (DESIGN_LOCK hit_flash.player_red_rim_f): the OUTLINE turns to o.rim (an emissive colour)
  if (o?.rim) {
    const rc = o.rim, C = buf.color;
    for (let i = 0; i < buf.w * buf.h; i++) if (rig.partId[i] === 255) { C[i * 4] = (rc >> 16) & 255; C[i * 4 + 1] = (rc >> 8) & 255; C[i * 4 + 2] = rc & 255; buf.data[i * 4 + 1] = 150; }
  }
  if (flash > 0) {
    const fe = Math.round(160 * Math.min(1, flash));
    for (let i = 0; i < buf.w * buf.h; i++) {
      if (!buf.color[i * 4 + 3] || rig.partId[i] === 255) continue;
      buf.color[i * 4] = 255; buf.color[i * 4 + 1] = 255; buf.color[i * 4 + 2] = 255; buf.data[i * 4 + 1] = Math.max(buf.data[i * 4 + 1], fe);
    }
  }
  rig.out.anchorX = AX; rig.out.anchorY = AY;
  return rig.out;
}

/** 1 px Bresenham line between two pixel cells (pole shafts, strings). `part.tone(u, t)` gets t = 0..1 along the line. */
function rasterLine(rig, buf, part, x0, y0, x1, y1, e255, ramps) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, len = Math.max(dx, dy) || 1;
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * 0.3, ny = (x1 - x0) / l * 0.3;   // a slight tilt across the shaft
  const ux = ny < 0 ? nx : -nx, uy = ny < 0 ? ny : -ny, nz = Math.sqrt(1 - ux * ux - uy * uy);          // always the upper side
  let err = dx - dy, x = x0, y = y0;
  if (part.under != null) {                                  // 1 px of shade on the under side (steep lines: the forward side), behind the line
    const ox = dy > dx ? rig.facing : 0, oy = dy > dx ? 0 : 1;
    for (let i = 0; i <= len; i++) {
      const px = x + ox, py = y + oy;
      if (px >= 0 && py >= 0 && px < buf.w && py < buf.h && !buf.color[(py * buf.w + px) * 4 + 3]) { buf.set(px, py, part.under, part.mat, Math.max(0, part.h - 1), 0, 0, 0); rig.partId[py * buf.w + px] = part.i + 1; }
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
    err = dx - dy; x = x0; y = y0;
  }
  for (let i = 0; i <= len; i++) {
    writePx(rig, buf, part, x, y, ux, uy, nz, part.h, e255, ramps, part.tone ? part.tone(0.5, i / len) : 0);
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

function rasterPoly(rig, buf, part, AX, AY, f, e255, ramps) {
  const xs = rig.xs, jv = part.jv, tone = part.tone;
  let n, minY = Infinity, maxY = -Infinity;
  // transform into buffer space in place of a temp: reuse rig.xs tail for the transformed points
  const T = rig._polyT ?? (rig._polyT = new Float64Array(64));
  if (jv) {                                                  // jpoly: the vertices are joints (pixel-centre snapped)
    n = jv.length;
    for (let k = 0; k < n; k++) {
      T[k * 2] = AX + f * rig.sx[jv[k]]; T[k * 2 + 1] = AY + rig.sy[jv[k]];
      if (T[k * 2 + 1] < minY) minY = T[k * 2 + 1]; if (T[k * 2 + 1] > maxY) maxY = T[k * 2 + 1];
    }
  } else {
    const j = part.jf, a = rig.qW[j] * D2R, c = Math.cos(a), s = Math.sin(a), pts = part.pts, lagV = rig.hem.x;
    n = pts.length / 3;
    for (let k = 0; k < n; k++) {
      const u = pts[k * 3], v = pts[k * 3 + 1] + pts[k * 3 + 2] * lagV;
      const x = rig.sx[j] + u * c - v * s, y = rig.sy[j] + u * s + v * c;
      T[k * 2] = AX + f * x; T[k * 2 + 1] = AY + y;
      if (T[k * 2 + 1] < minY) minY = T[k * 2 + 1]; if (T[k * 2 + 1] > maxY) maxY = T[k * 2 + 1];
    }
  }
  const spanY = Math.max(1, maxY - minY);
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const yc = y + 0.5;
    let m = 0;
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const yi = T[i * 2 + 1], yk = T[k * 2 + 1];
      if ((yi > yc) !== (yk > yc) && m < xs.length) xs[m++] = T[i * 2] + ((yc - yi) / (yk - yi)) * (T[k * 2] - T[i * 2]);
    }
    for (let i = 1; i < m; i++) { const v = xs[i]; let k = i - 1; while (k >= 0 && xs[k] > v) { xs[k + 1] = xs[k]; k--; } xs[k + 1] = v; }
    for (let k = 0; k + 1 < m; k += 2) {
      const xa = xs[k], xb = xs[k + 1], x0 = Math.ceil(xa - 0.5), x1 = Math.floor(xb - 0.5);
      for (let x = x0; x <= x1; x++) {
        const u = xb > xa ? (x + 0.5 - xa) / (xb - xa) : 0.5, sx = 2 * u - 1;           // across the row: a rounded section
        const nx = sx * 0.75, nz = Math.sqrt(Math.max(0, 1 - nx * nx));
        // tone(u, t): u runs back -> front in RIG space (so folds mirror with the facing), t top -> bottom
        const dT = tone ? tone(f > 0 ? u : 1 - u, (yc - minY) / spanY) : 0;
        writePx(rig, buf, part, x, y, nx, 0, nz, part.h + (xb - xa) * 0.5 * nz, e255, ramps, dT);
      }
    }
  }
}

/** behind-part pixels touching a part drawn in front step one ramp darker (never a line) */
function separateParts(rig, buf) {
  const { w, h } = buf, id = rig.partId, parts = rig._parts, ok = rig.orderKey;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = id[i];
    if (!a) continue;
    const pa = parts[a - 1];
    if (pa.noSeparate) continue;
    let front = false;
    for (let d = 0; d < 4 && !front; d++) {
      const nx = x + (d === 0 ? -1 : d === 1 ? 1 : 0), ny = y + (d === 2 ? -1 : d === 3 ? 1 : 0);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const b = id[ny * w + nx];
      if (b && b !== a && ok[b - 1] > ok[a - 1] && !parts[b - 1].noSeparate && parts[b - 1].ramp === pa.ramp) front = true;
    }
    if (!front) continue;
    const o4 = i * 4, c = (buf.color[o4] << 16) | (buf.color[o4 + 1] << 8) | buf.color[o4 + 2];
    const cols = pa.colors;
    for (let k = 0; k < cols.length; k++) if (cols[k] === c) { const nc = cols[Math.max(pa.minIdx, k - 1)]; buf.color[o4] = (nc >> 16) & 255; buf.color[o4 + 1] = (nc >> 8) & 255; buf.color[o4 + 2] = nc & 255; break; }
  }
}

/** orphans (no 4-neighbour) cleared, 1 px holes filled from the left neighbour */
function cleanupMask(rig, buf) {
  const { w, h } = buf, C = buf.color;
  const cov = (x, y) => x >= 0 && y >= 0 && x < w && y < h && C[(y * w + x) * 4 + 3] !== 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (cov(x, y) && !cov(x - 1, y) && !cov(x + 1, y) && !cov(x, y - 1) && !cov(x, y + 1)) {
      const id = rig.partId[y * w + x];
      if (id && rig._parts[id - 1].thin) continue;            // 1 px parts (pole, scarf tip) are meant to be thin
      buf.clear(x, y); rig.partId[y * w + x] = 0;
    }
  }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!cov(x, y) && cov(x - 1, y) && cov(x + 1, y) && cov(x, y - 1) && cov(x, y + 1)) {
      const s = (y * w + x - 1) * 4, t = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) { C[t + k] = C[s + k]; buf.data[t + k] = buf.data[s + k]; }
      buf.hf[y * w + x] = buf.hf[y * w + x - 1]; rig.partId[y * w + x] = rig.partId[y * w + x - 1];
    }
  }
}

/** R4-fix: the lit top edge. A `rimTop` part's pixel directly under an outer-outline pixel takes the part's rim step. */
function rimTop(rig, buf, ramps) {
  const { w, h } = buf, pid = rig.partId, parts = rig._parts, C = buf.color;
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, id = pid[i];
    if (!id || id === 255 || pid[i - w] !== 255) continue;
    const p = parts[id - 1];
    if (p.rimTop == null) continue;
    const cols = ramps && ramps[p.name] ? ramps[p.name] : p.colors, c = cols[Math.min(cols.length - 1, p.rimTop)];
    C[i * 4] = (c >> 16) & 255; C[i * 4 + 1] = (c >> 8) & 255; C[i * 4 + 2] = c & 255;
  }
}

/**
 * R5: the emissive edge lights (`rimBack`, `soulEdge`, see the header). Reads partId BEFORE any write of this pass
 * (a recoloured pixel keeps its part id), so the result does not depend on scan order.
 */
function edgeLight(rig, buf, ramps, AX, AY, f) {
  const { w, h } = buf, pid = rig.partId, parts = rig._parts, C = buf.color, D = buf.data, mk = rig.mark;
  const lum = (i) => C[i * 4] * 0.299 + C[i * 4 + 1] * 0.587 + C[i * 4 + 2] * 0.114;
  mk.fill(0);
  // pass 1: decide (reads the colours as rasterised), 1 = back / top rim, 2 = soul edge near, 3 = soul edge far
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, id = pid[i];
    if (!id || id === 255) continue;
    const p = parts[id - 1], sl = p.soul;
    if (sl) {
      const hx = AX + f * rig.sx[sl.jf], hy = AY + rig.sy[sl.jf], d = Math.hypot(x + 0.5 - hx, y + 0.5 - hy);
      if (d <= sl.rFar) {
        const l0 = lum(i);
        let hit = false;
        for (let k = 0; k < 4 && !hit; k++) {
          const j = k === 0 ? i - 1 : k === 1 ? i + 1 : k === 2 ? i - w : i + w, q = pid[j];
          // a listed part, or (selfDarker) the part's own darker paint: the cloak's dark front opening
          if (sl.ids.has(q) || (sl.selfDarker && q === id && lum(j) < l0 - 6)) hit = true;
        }
        if (hit) { mk[i] = d <= sl.rNear ? 2 : 3; continue; }
      }
    }
    if (p.rimBack && (pid[i - f] === 255 || pid[i - w] === 255)) mk[i] = 1;
  }
  // pass 2: paint
  for (let i = 0; i < w * h; i++) {
    const m = mk[i];
    if (!m) continue;
    const p = parts[pid[i] - 1];
    let c, e;
    if (m === 1) { const cols = ramps && ramps[p.name] ? ramps[p.name] : p.colors; c = cols[Math.min(cols.length - 1, p.rimBack.idx)]; e = p.rimBack.e; }
    else { const sl = p.soul; c = sl.cols[m === 2 ? sl.near : sl.far]; e = sl.e * (m === 2 ? 1 : 0.7); }
    C[i * 4] = (c >> 16) & 255; C[i * 4 + 1] = (c >> 8) & 255; C[i * 4 + 2] = c & 255; D[i * 4 + 1] = Math.max(D[i * 4 + 1], Math.round(e * 255));
  }
}

/** does covered pixel k grow an outline? (not an outline pixel itself, not a noOutline part) */
function outlineSrc(C, mk, pid, parts, k) { return C[k * 4 + 3] !== 0 && mk[k] !== 2 && !(pid[k] !== 0 && pid[k] !== 255 && parts[pid[k] - 1].noOutline); }

/** 1 px outline on exterior empty pixels only (flood fill from the border), no allocation */
function outlineOuter(rig, buf, color) {
  const { w, h } = buf, C = buf.color, q = rig.queue, mk = rig.mark;
  mk.fill(0);
  let n = 0;
  const push = (i) => { if (!mk[i] && !C[i * 4 + 3]) { mk[i] = 1; q[n++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  for (let k = 0; k < n; k++) {
    const i = q[k], x = i % w;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < (h - 1) * w) push(i + w);
  }
  // mark = 1: exterior. Outline exterior pixels with a covered 4-neighbour (mark 2 = outline).
  // Parts flagged noOutline (streamers, thin weapons) grow no outline of their own.
  const pid = rig.partId, parts = rig._parts;
  for (let i = 0; i < w * h; i++) {
    if (mk[i] !== 1) continue;
    const x = i % w;
    let hb = -1, m = 0;
    if (x > 0 && outlineSrc(C, mk, pid, parts, i - 1)) { hb = Math.max(hb, buf.hf[i - 1]); m = C[(i - 1) * 4 + 3]; }
    if (x < w - 1 && outlineSrc(C, mk, pid, parts, i + 1)) { hb = Math.max(hb, buf.hf[i + 1]); m = C[(i + 1) * 4 + 3]; }
    if (i >= w && outlineSrc(C, mk, pid, parts, i - w)) { hb = Math.max(hb, buf.hf[i - w]); m = C[(i - w) * 4 + 3]; }
    if (i < (h - 1) * w && outlineSrc(C, mk, pid, parts, i + w)) { hb = Math.max(hb, buf.hf[i + w]); m = C[(i + w) * 4 + 3]; }
    if (hb < 0) continue;
    mk[i] = 2;
    buf.set(x, (i / w) | 0, color, m === MAT.ACTOR_EMISSIVE ? MAT.ACTOR : m, Math.max(0, hb - 2), 0);
    rig.partId[i] = 255;
  }
}

/**
 * Rasterise a pose into `buf` (reset first). ARCHITECTURE §5 signature.
 * @param {Rig} rig @param {Pose} pose @param {PixelBuf} buf
 * @param {{ facing?: 1|-1, flash?: number, ramps?: Record<string, Int32Array|number[]>, outline?: number|false, anchorX?: number, anchorY?: number, skip?: Uint8Array, show?: Uint8Array, noRim?: boolean }} [o]
 *   ramps: per-part colour overrides (palette swaps, the mannequin); anchorX/Y: ground pivot in the
 *   buffer (default def.buf); skip: per-part 1 = not drawn (make it once with partMask()); show (R5): per-part 1 = drawn
 *   although the part is `hidden` by default (the worn weapon / mask)
 * @returns {{ anchorX: number, anchorY: number }} the ground pivot in buffer px (reused object)
 */
export function rasterize(rig, pose, buf, o) { return rasterize_(rig, pose, buf, o); }

/** Per-part flags from names (load time): rasterize's `skip`. */
export function partMask(rig, names) {
  const m = new Uint8Array(rig.P);
  for (const n of names) { if (!(n in rig.partIndex)) throw new Error(`unknown part '${n}'`); m[rig.partIndex[n]] = 1; }
  return m;
}

/** A buffer sized for this rig's default raster. */
export const rigBuffer = (rig) => new PixelBuf(rig.def.buf.w, rig.def.buf.h, MAT.ACTOR);
