// Hero view (INTEGRATOR, R3): drives ART's placeholder rig (src/engine/anim) from PHYS's controller
// state (src/game/player/controller.js STATES) and draws it through the renderer.
//
//   state machine: body.state -> clip (CLIP_OF below) -> animator.play(clip, blend) -> pose
//   layers: breath (idle), lean into vx, landing squash (ticks since body.landed), hurt kick
//   per TICK (update): animator.update (footstep events -> 'player:step'), applyLayers, fk,
//                      stepSecondary (scarf chain + hem) at the SIM feet position
//   per FRAME (draw):  rasterize once per sim tick into one reused 64x48 PixelBuf, re-upload it under
//                      a fixed atlas key, draw at (feetX - 32, feetY - 44); the rig mirrors itself, so flipX = false
//
// ART authored idle and run only. The airborne / dash / wall / hurt clips here are PLACEHOLDER
// single-pose clips built the way hero.js builds its keys (foot targets + the rig's own IK), so the
// state machine has a distinct pose per state until ART authors real clips. Not final animation.
// DOM-free apart from the renderer passed in; update() and draw() allocate nothing.

import { createRig, createPose, poseFromJSON, poseToJSON, rasterize, rigBuffer, createAnimator, loadClip, HERO_RIG, HERO_CLIPS } from '../engine/anim/index.js';
import { LAYER } from '../engine/render/layers.js';

/** Single-pose placeholder keys: root (rig px), ankle targets near/far [x, y, footAngle], joint offsets (deg). */
const POSE_KEYS = {
  rise: { root: [0, -15.5], feet: [[3.5, -7, 20], [-2.5, -4.5, 10]], rot: { spine: 4, neck: -3, shoulder_n: -35, elbow_n: -70, shoulder_f: 30, elbow_f: -50 } },
  apex: { root: [0, -15], feet: [[4, -5, 10], [-3, -6, 20]], rot: { spine: 2, shoulder_n: -55, elbow_n: -40, shoulder_f: 45, elbow_f: -30 } },
  fall: { root: [0, -14.5], feet: [[3, -2.5, -10], [-4, -4, 15]], rot: { spine: -3, neck: 4, shoulder_n: -80, elbow_n: -30, shoulder_f: -60, elbow_f: -40 } },
  dash: { root: [0, -12.5], feet: [[6, -2.5, 0], [-7, -3.5, 40]], rot: { spine: 22, neck: -10, shoulder_n: 70, elbow_n: -15, shoulder_f: 60, elbow_f: -25 } },
  wallslide: { root: [0, -14.5], feet: [[3, -3.5, 0], [0, -1.5, 0]], rot: { spine: -6, shoulder_n: -150, elbow_n: -20, shoulder_f: -40, elbow_f: -30 } },
  hurt: { root: [0, -13.5], feet: [[-2.5, -1.5, 0], [3, -2.5, 0]], rot: { spine: -16, neck: 10, shoulder_n: 40, elbow_n: -60, shoulder_f: 50, elbow_f: -60 } },
};

function buildPoseClips() {
  const rig = createRig(HERO_RIG), out = /** @type {Record<string, any>} */ ({});
  for (const [name, k] of Object.entries(POSE_KEYS)) {
    const p = poseFromJSON(rig, { root: k.root, rot: k.rot }, createPose(rig));
    const t = { foot_n: [k.feet[0][0], k.feet[0][1], 1, k.feet[0][2]], foot_f: [k.feet[1][0], k.feet[1][1], 1, k.feet[1][2]] };
    for (let it = 0; it < 2; it++) rig.solveIK(p, t);
    out[name] = loadClip({ id: `hero.${name}`, rig: 'humanoid.v1', loop: true, poses: { p: poseToJSON(rig, p) }, frames: [{ pose: 'p', ticks: 1, ease: 'step' }], events: [], source: { authored: 'INTEGRATOR placeholder pose (foot keys + IK)' } });
  }
  return out;
}

/** Every clip the state machine can select. */
export const HERO_STATE_CLIPS = Object.freeze({ idle: HERO_CLIPS.idle, run: HERO_CLIPS.run, ...buildPoseClips() });

/** controller state -> clip name (controller.js STATES, plus play.js's 'dead'). */
export const CLIP_OF = Object.freeze({
  idle: 'idle', stillness: 'idle', let_go: 'idle', land: 'idle', land_heavy: 'idle', plunge_land: 'idle', dead: 'hurt',
  run: 'run', skid: 'run',
  rise: 'rise', doublejump: 'rise', walljump: 'rise',
  apex: 'apex', fall: 'fall', plunge: 'fall',
  dash: 'dash', wallslide: 'wallslide', hurt: 'hurt',
});
/** crossfade ticks into each clip */
const BLEND = { idle: 4, run: 3, rise: 2, apex: 3, fall: 4, dash: 1, wallslide: 3, hurt: 1 };

/**
 * @param {{ renderer: any, events: { emit: (t: string, ...a: any[]) => void }, key?: string }} deps
 */
export function createHeroView(deps) {
  const { renderer, events } = deps;
  const key = deps.key ?? 'hero.rig';
  const rig = createRig(HERO_RIG), anim = createAnimator(rig), buf = rigBuffer(rig);
  const layers = { vx: 0, facing: 1, landTicks: 99, breath: 0, lean: 1, tick: 0, grounded: true };
  let region = renderer.atlas.add(key, buf);
  let clipName = 'idle', sinceLand = 99, dirty = true, facing = 1, flash = 0;
  const rasterOpts = { facing: 1, flash: 0 }; // reused every rasterize (R3 FIXER: no literal per tick)
  /** @type {any} */ let body = null;
  /** @type {any} */ let map = null;
  let steps = 0;

  /** footstep clip events -> 'player:step' at the feet (audio picks the surface sound) */
  function onEvent(e) {
    // a clip restart fires its tick-0 footstep: pushing into a wall flickers run/idle, so require real speed
    if (e.type !== 'footstep' || !body || !body.grounded || Math.abs(body.vx) < 40) return;
    const fx = body.x + 6, fy = body.y + 28;
    steps++;
    events.emit('player:step', fx, fy, map ? map.matAt(((fx) / 16) | 0, ((fy) / 16) | 0) : 0);
  }

  const view = {
    /** a new body / room: restart the animator and the secondary motion deterministically */
    reset(b, m) {
      body = b; map = m; rig.reset(); clipName = 'idle'; anim.play(HERO_STATE_CLIPS.idle, 0, true); sinceLand = 99; dirty = true; steps = 0;
    },
    /** one sim tick (after the controller). @param {any} b body @param {number} tick */
    update(b, tick) {
      body = b;
      const want = CLIP_OF[b.state] ?? 'idle';
      if (want !== clipName) { clipName = want; anim.play(HERO_STATE_CLIPS[want], BLEND[want] ?? 3); }
      const pose = anim.update(onEvent);
      sinceLand = b.landed ? 0 : Math.min(99, sinceLand + 1);
      facing = b.facing < 0 ? -1 : 1;
      layers.vx = b.vx; layers.facing = facing; layers.landTicks = sinceLand; layers.tick = tick; layers.grounded = b.grounded;
      layers.breath = clipName === 'idle' ? 1 : 0; layers.lean = clipName === 'dash' ? 0 : 1;
      rig.applyLayers(pose, layers);
      rig.fk(pose, facing);
      rig.stepSecondary(1 / 60, b.x + 6, b.y + 28);
      flash = b.state === 'hurt' && b.stateTicks < 4 ? 1 : 0;
      dirty = true;
    },
    /** @param {number} feetX @param {number} feetY interpolated, whole px */
    draw(feetX, feetY) {
      if (dirty) { rasterOpts.facing = facing; rasterOpts.flash = flash; rasterize(rig, anim.pose, buf, rasterOpts); region = renderer.atlas.add(key, buf); dirty = false; }
      renderer.sprite(region, feetX - HERO_RIG.buf.ax, feetY - HERO_RIG.buf.ay, LAYER.ACTORS, 128, false);
    },
    info: () => ({ anim: clipName, frame: anim.frame(), clipTick: anim.tick, steps }),
    rig, anim,
  };
  return view;
}
