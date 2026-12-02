// PLACEHOLDER hero rig 'humanoid.v1' (32 px, NOT final art) with hand-authored idle and run clips.
// DOM-free. Owner: ART (R3).
//
// Proportions from DESIGN_LOCK player.proportions: 32 px tall, head 8, legs 15 (hip to sole),
// 4 heads tall; collision 12x28. Kit from WORLD_BIBLE §8 / LOCK 6.3, kept deliberately simple:
// ink hood + narrow ink cloak to just above the knee, bone mask with a soul-cyan slit, cyan heart,
// a 6-node cyan scarf chain. Three ramps (hero_ink, hero_bone, soul_cyan), outline #0d0b14.
//
// Clips are authored as FOOT KEYS (ankle positions per frame, pelvis height, arm swing), turned
// into joint angles by the rig's own two-bone IK once at load. The stored truth after load is
// joint angles (clip JSON); `heroClipJSON(name)` returns it for tools (render-clip, retarget).
//   idle: 4 frames x 10 ticks (DESIGN_LOCK player.animations idle)
//   run: 10 frames x 2 ticks = 20 ticks; at 140 px/s the root covers 46.7 px per cycle, so the
//        planted ankle moves back 4.67 px per frame in rig space (= still in the world): stride
//        23.3 px <= 1.6 x 15 px leg. Footsteps on frames 0 and 5 (ticks 0 and 10).

import { MAT } from '../art/materials.js';
import { rampAt } from '../art/palette.js';
import { defineStamp } from '../art/kit.js';
import { registerArt } from '../art/registry.js';
import { createRig, createPose, poseFromJSON, poseToJSON, rasterize, rigBuffer } from './rig.js';
import { loadClip } from './clips.js';

const bone = (i) => rampAt('hero.hero_bone', i), cyan = (i) => rampAt('hero.soul_cyan', i);

const MASK = defineStamp(['.BB', 'BBB', 'BBc', 'Bbb', '.b.'], {
  B: { c: bone(2), h: 3, m: MAT.ACTOR_SKIN, n: [0.3, -0.2] },
  b: { c: bone(1), h: 2, m: MAT.ACTOR_SKIN, n: [0.4, 0.3] },
  c: { c: cyan(3), h: 3, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
});

/** @type {import('./rig.js').RigDef} */
export const HERO_RIG = {
  id: 'humanoid.v1', H: 32,
  buf: { w: 64, h: 48, ax: 32, ay: 44 },
  joints: [
    { name: 'root', parent: null, off: [0, 0], rest: 0 },
    { name: 'spine', parent: 'root', off: [0, 0], rest: -90, steps: 64 },   // fine steps: lean and breath must show
    { name: 'chest', parent: 'spine', off: [4, 0], rest: 0, steps: 64 },
    { name: 'neck', parent: 'chest', off: [4.5, 0], rest: 0, steps: 32 },
    { name: 'head', parent: 'neck', off: [1.5, 0], rest: 0, steps: 32 },
    { name: 'shoulder_n', parent: 'chest', off: [3.5, 0.5], rest: 180 },
    { name: 'elbow_n', parent: 'shoulder_n', off: [5, 0], rest: 0 },
    { name: 'hand_n', parent: 'elbow_n', off: [4.5, 0], rest: 0 },
    { name: 'shoulder_f', parent: 'chest', off: [3.5, -0.5], rest: 180 },
    { name: 'elbow_f', parent: 'shoulder_f', off: [5, 0], rest: 0 },
    { name: 'hand_f', parent: 'elbow_f', off: [4.5, 0], rest: 0 },
    { name: 'hip_n', parent: 'root', off: [0.5, 0], rest: 90, steps: 32 },
    { name: 'knee_n', parent: 'hip_n', off: [7, 0], rest: 0, steps: 32 },
    { name: 'ankle_n', parent: 'knee_n', off: [7, 0], rest: -90 },
    { name: 'toe_n', parent: 'ankle_n', off: [3, 0], rest: 0 },
    { name: 'hip_f', parent: 'root', off: [-0.5, 0], rest: 90, steps: 32 },
    { name: 'knee_f', parent: 'hip_f', off: [7, 0], rest: 0, steps: 32 },
    { name: 'ankle_f', parent: 'knee_f', off: [7, 0], rest: -90 },
    { name: 'toe_f', parent: 'ankle_f', off: [3, 0], rest: 0 },
    { name: 'weapon', parent: 'hand_n', off: [0, 0], rest: 0, steps: 32 },
  ],
  // back to front (animation-motion.md §2.6): far arm, far leg, scarf, torso, near leg, cloak, head, near arm
  parts: [
    { name: 'arm_f_up', kind: 'capsule', a: 'shoulder_f', b: 'elbow_f', r0: 1.5, r1: 1.3, ramp: 'hero.hero_ink', base: 2, minIdx: 1, far: true, mat: MAT.ACTOR_CLOTH },
    { name: 'arm_f_lo', kind: 'capsule', a: 'elbow_f', b: 'hand_f', r0: 1.3, r1: 1.2, ramp: 'hero.hero_ink', base: 2, minIdx: 1, far: true, mat: MAT.ACTOR_CLOTH },
    { name: 'leg_f_up', kind: 'capsule', a: 'hip_f', b: 'knee_f', r0: 2.0, r1: 1.7, ramp: 'hero.hero_ink', base: 2, minIdx: 1, far: true, mat: MAT.ACTOR_CLOTH },
    { name: 'leg_f_lo', kind: 'capsule', a: 'knee_f', b: 'ankle_f', r0: 1.7, r1: 1.3, ramp: 'hero.hero_ink', base: 2, minIdx: 1, far: true, mat: MAT.ACTOR_CLOTH },
    { name: 'foot_f', kind: 'capsule', a: 'ankle_f', b: 'toe_f', r0: 1.25, r1: 1.0, ramp: 'hero.hero_ink', base: 2, minIdx: 1, far: true, mat: MAT.ACTOR },
    { name: 'scarf', kind: 'chain', r0: 1.5, r1: 0.6, ramp: 'hero.soul_cyan', base: 3, minIdx: 2, emis: 0.45, mat: MAT.ACTOR_EMISSIVE, h: 3, noSeparate: true },
    { name: 'torso', kind: 'capsule', a: 'root', b: 'neck', r0: 2.8, r1: 3.1, ramp: 'hero.hero_ink', base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 5 },
    { name: 'leg_n_up', kind: 'capsule', a: 'hip_n', b: 'knee_n', r0: 2.0, r1: 1.7, ramp: 'hero.hero_ink', base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 6 },
    { name: 'leg_n_lo', kind: 'capsule', a: 'knee_n', b: 'ankle_n', r0: 1.7, r1: 1.3, ramp: 'hero.hero_ink', base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 6 },
    { name: 'foot_n', kind: 'capsule', a: 'ankle_n', b: 'toe_n', r0: 1.25, r1: 1.0, ramp: 'hero.hero_ink', base: 2, minIdx: 1, mat: MAT.ACTOR, h: 6 },
    // cloak in the spine frame (u up, v forward); the 3rd number is hem-lag weight
    { name: 'cloak', kind: 'poly', frame: 'spine', pts: [[8.6, -2.8], [8.6, 2.6], [3, 3.6], [-4.2, 4.0, 0.3], [-5.6, 0.5, 0.6], [-5.0, -4.6, 1], [1.5, -3.6, 0.3]], ramp: 'hero.hero_ink', base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 7 },
    // pointed hood in the head frame (u up, v forward), tip trailing back
    { name: 'hood', kind: 'poly', frame: 'head', pts: [[-2.6, 3.8], [1.6, 4.4], [4.4, 2.6], [5.4, -0.4], [4.6, -3.2], [3.2, -6.2], [0.6, -4.4], [-2.8, -3.4]], ramp: 'hero.hero_ink', base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 8 },
    { name: 'mask', kind: 'stamp', frame: 'head', stamp: MASK, at: [4.5, 1.5], ramp: 'hero.hero_bone', base: 2, mat: MAT.ACTOR_SKIN, h: 9 },
    { name: 'heart', kind: 'ellipse', frame: 'chest', c: [2.6, 2.2], rx: 1.0, ry: 0.9, ramp: 'hero.soul_cyan', base: 2, emis: 0.9, unshaded: true, mat: MAT.ACTOR_EMISSIVE, h: 9, noSeparate: true },
    { name: 'arm_n_up', kind: 'capsule', a: 'shoulder_n', b: 'elbow_n', r0: 1.5, r1: 1.3, ramp: 'hero.hero_ink', base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 10 },
    { name: 'arm_n_lo', kind: 'capsule', a: 'elbow_n', b: 'hand_n', r0: 1.3, r1: 1.2, ramp: 'hero.hero_ink', base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 10 },
  ],
  chain: { socket: 'neck', off: [0, -1.5], n: 6, seg: 4, gravity: 400, damping: 0.92, wind: 80 },
  rest: { root: [0, -14.5], rot: {} },
};

// ---- hand-authored keys -------------------------------------------------------------------------

/** Idle: feet planted 5 px apart, a 1 px breath on frame 2, arms settle. */
const IDLE_KEYS = [
  { root: [0, -14.5], feet: [[2.5, -1.5], [-2.5, -1.5]], rot: { shoulder_n: -6, elbow_n: -18, shoulder_f: 8, elbow_f: -14 } },
  { root: [0, -14.5], feet: [[2.5, -1.5], [-2.5, -1.5]], rot: { shoulder_n: -7, elbow_n: -20, shoulder_f: 9, elbow_f: -16, neck: -2 } },
  { root: [0, -13.5], feet: [[2.5, -1.5], [-2.5, -1.5]], rot: { shoulder_n: -4, elbow_n: -22, shoulder_f: 10, elbow_f: -18, neck: -3, spine: 2 } },
  { root: [0, -14.5], feet: [[2.5, -1.5], [-2.5, -1.5]], rot: { shoulder_n: -7, elbow_n: -20, shoulder_f: 9, elbow_f: -16, neck: -2 } },
];

/** Run: near-ankle path over 10 frames (far = 5 frames later); contact on frames 0-2. */
const RUN_FOOT = [[4.67, -1.5, 0], [0, -1.5, 0], [-4.67, -1.5, 0], [-8.5, -3.5, 30], [-8, -6.5, 40], [-3.5, -9, 20], [2.5, -8.5, 0], [7, -6, -15], [8.5, -3, -10], [7, -2, -5]];
const RUN_ROOT_Y = [-14, -13, -13.5, -14.5, -15, -14, -13, -13.5, -14.5, -15];
const RUN_ARM = [35, 20, -5, -30, -45, -40, -20, 5, 25, 38];          // near shoulder swing (deg from hanging)
const RUN_ELB = [-60, -55, -65, -80, -95, -95, -85, -70, -60, -58];

/** Turn a foot-key frame into pose JSON with the rig's IK (load time). */
function poseFromFeet(rig, k) {
  const p = poseFromJSON(rig, { root: k.root, rot: k.rot ?? {} }, createPose(rig));
  const t = { foot_n: [k.feet[0][0], k.feet[0][1], 1, k.feet[0][2] ?? 0], foot_f: [k.feet[1][0], k.feet[1][1], 1, k.feet[1][2] ?? 0] };
  for (let it = 0; it < 2; it++) rig.solveIK(p, t);
  return poseToJSON(rig, p);
}

function buildClips() {
  const rig = createRig(HERO_RIG);
  const idle = { id: 'hero.idle', rig: 'humanoid.v1', loop: true, poses: {}, frames: [], events: [], source: { authored: 'hand (foot keys + IK)', cleaned: true } };
  IDLE_KEYS.forEach((k, i) => { idle.poses['i' + i] = poseFromFeet(rig, k); idle.frames.push({ pose: 'i' + i, ticks: 10, ease: 'step' }); });
  const run = { id: 'hero.run', rig: 'humanoid.v1', loop: true, poses: {}, frames: [], events: [{ tick: 0, type: 'footstep', foot: 'n' }, { tick: 10, type: 'footstep', foot: 'f' }],
    ik: { foot_n: [[0, 5]], foot_f: [[10, 15]] }, source: { authored: 'hand (foot keys + IK)', speed: 140, cleaned: true } };
  for (let i = 0; i < 10; i++) {
    const fn = RUN_FOOT[i], ff = RUN_FOOT[(i + 5) % 10];
    const rot = { spine: 8, neck: -4, shoulder_n: RUN_ARM[i], elbow_n: RUN_ELB[i], shoulder_f: RUN_ARM[(i + 5) % 10], elbow_f: RUN_ELB[(i + 5) % 10] };
    run.poses['r' + i] = poseFromFeet(rig, { root: [0, RUN_ROOT_Y[i]], feet: [fn, ff], rot });
    run.frames.push({ pose: 'r' + i, ticks: 2, ease: 'step' });
  }
  return { idle, run };
}

const SRC = buildClips();
/** Clip JSON (joint angles) as stored after load: what tools dump and retarget writes. */
export const heroClipJSON = (name) => JSON.parse(JSON.stringify(SRC[name]));
export const HERO_CLIPS = { idle: loadClip(SRC.idle), run: loadClip(SRC.run) };
/** Rig-space ankle keys of the run (for the foot-plant check). */
export const RUN_KEYS = { foot: RUN_FOOT, rootY: RUN_ROOT_Y, speed: 140, contactFrames: [0, 1, 2] };

/**
 * Mannequin colours for the motion-extraction pipeline (animation-motion.md §4.2), refined in R3:
 * arms and legs get their own colour per side (the doc's single near/far colour made near arm and
 * near leg one class, which the R3 e2e test could not separate where the hand passes the hip).
 */
export const MANNEQUIN = {
  near_arm: 0xff8c1a, near_leg: 0xe0201a, far_arm: 0x20c0ff, far_leg: 0x2040ff, torso: 0x808080, head: 0xffffff, bg: 0xd4d4d4,
  parts: { arm_n_up: 'near_arm', arm_n_lo: 'near_arm', leg_n_up: 'near_leg', leg_n_lo: 'near_leg', foot_n: 'near_leg', arm_f_up: 'far_arm', arm_f_lo: 'far_arm', leg_f_up: 'far_leg', leg_f_lo: 'far_leg', foot_f: 'far_leg', torso: 'torso', hood: 'head' },
  hide: ['cloak', 'scarf', 'mask', 'heart'],
};

/**
 * Pose a fresh rig on one frame of a clip with its secondary motion settled: the 48 ticks before
 * the frame are simulated (the anchor travels at the clip's speed), so a run still shows the scarf
 * streaming. Deterministic; used by stills (sheets, checks) and tools.
 */
export function stillPose(rig, clip, frame, facing, pose) {
  const speed = clip.source?.speed ?? 0, t1 = clip.starts[frame];
  rig.reset();
  for (let t = t1 - 48; t <= t1; t++) {
    rig.sample(clip, t, pose);
    rig.fk(pose, facing);
    rig.stepSecondary(1 / 60, facing * speed * (t - t1) / 60, 0);
  }
  rig.sample(clip, t1, pose);
  return pose;
}

// ---- registry piece: stills of every authored frame (sheets, checks) ------------------------------
const VARIANTS = [
  ...[0, 1, 2, 3].map((f) => ({ clip: 'idle', frame: f, facing: 1 })),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((f) => ({ clip: 'run', frame: f, facing: 1 })),
  { clip: 'run', frame: 0, facing: -1 }, { clip: 'run', frame: 5, facing: -1 }, { clip: 'idle', frame: 0, facing: 1, flash: 1 },
];
registerArt({
  id: 'actor.hero', kind: 'actor', seedless: true, size: { w: 64, h: 48 }, anchor: { x: 32, y: 44 }, params: { clip: 'idle', frame: 0, facing: 1, flash: 0, set: 'preta' },
  variants: VARIANTS.map((v) => ({ ...v, set: 'preta' })),
  notes: 'PLACEHOLDER rig (not final art). Judge: hooded triangle + streamer in silhouette, near/far legs apart in albedo, run contact frames 0-2 plant the near foot. Scarf at rest (stills).',
  bake(p) {
    const rig = createRig(HERO_RIG), clip = HERO_CLIPS[p.clip], pose = createPose(rig), buf = rigBuffer(rig);
    stillPose(rig, clip, p.frame, p.facing, pose);
    rasterize(rig, pose, buf, { facing: p.facing, flash: p.flash });
    return buf;
  },
});
