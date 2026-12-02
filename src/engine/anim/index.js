// ANIM entry point (DOM-free). Importing it registers the placeholder hero rig piece. Owner: ART (R3).
export { createRig, createPose, copyPose, blendPose, poseFromJSON, poseToJSON, rasterize, rigBuffer, partMask } from './rig.js';
export { loadClip, clipLength, clipEvents, frameAt, ikWeight, createAnimator } from './clips.js';
export { solveTwoBone } from './ik.js';
export { createSpring, springStep, springKick } from './springs.js';
export { createChain, resetChain, stepChain, chainHash } from './chain.js';
export { HERO_RIG, HERO_CLIPS, heroClipJSON, RUN_KEYS, MANNEQUIN, stillPose } from './hero.js';
