// Pose authoring for the hero: keys are written as TARGETS (pelvis, ankles, hands, the pole's
// world angle) and turned into joint angles by the rig's own IK once at load. The stored truth is
// joint angles (pose JSON, what refs/motion/<clip>/<clip>.clean.json holds). DOM-free.
// Owner: HERO ANIMATOR + RIGGER (R4).
//
// Rig space: origin at the ground pivot (between the feet), +x forward (the facing), y down, so a
// standing head is at y = -31. Angles are degrees, 0 = forward, 90 = down, -90 = up.
//
// Key fields (all optional):
//   root [x, y]          pelvis (default [0, -15])
//   spine chest neck head   lean, degrees (+ = forward / nod)
//   fn, ff [x, y, a]     near / far ANKLE target and the sole's world angle (0 flat, + toe down)
//   hn [x, y]            near hand target; or an [shoulder, elbow] raw-angle pair in `an`
//   hf [x, y] | 'pole'   far hand target, or 'pole' = closes on the pole's far-hand socket; `af` raw
//   bn, bf               elbow bend side override (+1 / -1)
//   pole                 the pole's world angle butt -> tip (-90 = upright, 0 = levelled forward)
//   slide                px the pole slides forward through the near hand (+ = more reach)
//   grip                 px from the near hand to the far-hand socket along the pole (default -7 = toward the butt)
//   z, tr, emis, hide, show, smear   passed through to the pose JSON
//   two                  true = show the far glove on the pole (implied by hf: 'pole')
//   rootRot              degrees the whole figure turns about the pelvis (+ = a forward roll), applied after the IK
//   fang                 R5: world angle of the FAR hand's implement (the second sickle), like `pole` for the near one

import { createRig, createPose, poseFromJSON, poseToJSON } from '../../../engine/anim/rig.js';
import { HERO } from './rig.js';

/** Contact height of an ankle: the 2 px boot then fills the two rows above the outline row. */
export const ANKLE_Y = -1.5;
export const STAND_Y = -15;

const rig = createRig(HERO);
const ji = rig.jointIndex;
const wrap180 = (a) => { a %= 360; if (a > 180) a -= 360; else if (a <= -180) a += 360; return a; };

/**
 * Turn one key into pose JSON (joint angles). Load time only.
 * @param {Record<string, any>} k @returns {Record<string, any>}
 */
export function key(k) {
  const rot = {};
  for (const n of ['spine', 'chest', 'neck', 'head']) if (k[n]) rot[n] = k[n];
  if (k.an) { rot.shoulder_n = k.an[0]; rot.elbow_n = k.an[1]; if (k.an[2] != null) rot.hand_n = k.an[2]; }
  if (k.af) { rot.shoulder_f = k.af[0]; rot.elbow_f = k.af[1]; }
  const tr = { ...(k.tr ?? {}) };
  if (k.slide) tr.pole = [k.slide, 0];
  if (k.grip != null) tr.grip_f = [k.grip - HERO.joints[ji.grip_f].off[0], 0];
  const p = poseFromJSON(rig, { root: k.root ?? [0, STAND_Y], rot, tr }, createPose(rig));
  const t = {};
  if (k.fn) t.foot_n = [k.fn[0], k.fn[1], 1, k.fn[2] ?? 0, 1];
  if (k.ff) t.foot_f = [k.ff[0], k.ff[1], 1, k.ff[2] ?? 0, 1];
  if (k.hn) t.hand_n = [k.hn[0], k.hn[1], 1, NaN, 1, k.bn ?? 0];
  if (Array.isArray(k.hf)) t.hand_f = [k.hf[0], k.hf[1], 1, NaN, 1, k.bf ?? 0];
  for (let it = 0; it < 2; it++) rig.solveIK(p, t);
  // the pole's world angle -> the weapon joint's local rotation
  rig.rawFK(p);
  const poleW = k.pole ?? -90;
  p.rot[ji.weapon] = wrap180(poleW - rig.rw[ji.hand_n] - rig.rest[ji.weapon]);
  if (k.hf === 'pole') {
    for (let it = 0; it < 2; it++) { rig.rawFK(p); rig.solveIK(p, { hand_f: [rig.rx[ji.grip_f], rig.ry[ji.grip_f], 1, NaN, 1, k.bf ?? 0] }); }
  }
  // R5: the far hand's implement (weapon_f) keeps its keyed world angle
  if (k.fang != null) { rig.rawFK(p); p.rot[ji.weapon_f] = wrap180(k.fang - rig.rw[ji.hand_f] - rig.rest[ji.weapon_f]); }
  // R4-fix: rootRot turns the whole solved figure about its pelvis (the double jump's tuck-flip). Applied after
  // the IK, so targets are written for the upright figure.
  if (k.rootRot) p.rot[ji.root] = k.rootRot;
  const out = poseToJSON(rig, p);
  if (k.z) out.z = { ...k.z };
  if (k.emis) out.emis = { ...k.emis };
  const show = [...(k.show ?? [])], hide = [...(k.hide ?? [])];
  if ((k.hf === 'pole' || k.two) && !show.includes('glove_f')) show.push('glove_f');
  if (k.shut) { show.push('mask_shut'); hide.push('mask'); }
  if (show.length) out.show = show;
  if (hide.length) out.hide = hide;
  if (k.smear) out.smear = true;
  return out;
}

/** z override that brings the far arm in front of the cloak (two-handed strikes; critiques' far-limb swap). */
const partIdx = rig.partIndex;
export const FAR_ARM_FRONT = Object.freeze({ arm_f_up: partIdx.pole_shaft - 0.6, arm_f_lo: partIdx.pole_shaft - 0.5 });
/** R5: the far arm AND its sickle in front of the body (the far hand's strikes) */
export const FAR_BLADE_FRONT = Object.freeze({ ...FAR_ARM_FRONT, skf_handle: partIdx.pole_shaft - 0.45, skf_blade: partIdx.pole_shaft - 0.44 });
/** z override that puts the near arm behind the head (hands at chin height must not cover the mask). */
export const NEAR_ARM_UNDER_HEAD = Object.freeze({ arm_n_up: partIdx.cloak + 0.3, arm_n_lo: partIdx.cloak + 0.4, pole_shaft: partIdx.cloak + 0.2, pole_ferrule: partIdx.cloak + 0.25 });

/** Rig-space joint positions of a pose JSON (tools, checks): { name: [x, y] } unquantised. */
export function jointsOf(poseJSON) {
  const p = poseFromJSON(rig, poseJSON, createPose(rig));
  rig.rawFK(p);
  const o = {};
  HERO.joints.forEach((j, i) => { o[j.name] = [rig.rx[i], rig.ry[i]]; });
  return o;
}
/** z override that carries the pole and its arm behind the body (the free hand works in front: skill_cast). */
export const POLE_BEHIND = Object.freeze({ pole_shaft: partIdx.scarf - 0.4, pole_ferrule: partIdx.scarf - 0.3, arm_n_up: partIdx.scarf - 0.2, arm_n_lo: partIdx.scarf - 0.1 });
