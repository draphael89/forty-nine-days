// The hero puppet: one rig + clip player + procedural layers + runtime IK, with no renderer and no
// controller. hero_view.js drives it from gameplay; the fixture page, the sheets and the checks
// drive it directly, so they all show exactly what the game draws. DOM-free; update() and raster()
// allocate nothing. Owner: HERO ANIMATOR + RIGGER (R4).
//
// Per tick (update):
//   1. sample the clip at its tick (crossfading from the previous clip), fire the clip's events
//   2. remember where the clip put the ankles and the near hand (unquantised FK)
//   3. procedural layers: breathing (idle, stillness), lean into velocity, landing squash when no
//      land clip plays, run bob scaled by speed, hurt recoil spring
//   4. IK: planted feet go back where the clip put them (so the layers move the body over the
//      feet, never the feet); in the run a contact foot is locked to its WORLD x for the whole
//      contact, whatever the body's real speed; a planted pole hand holds; the far hand closes on
//      the pole's socket. Limbs solved at full weight are drawn unquantised (pose.exact).
//   5. FK, then the secondary motion (scarf chain, cloak / hood lag springs) at the feet's world position
// Per frame (raster): paint the pose into a PixelBuf.

import { createRig, createPose, copyPose, blendPose, rasterize, rigBuffer } from '../../../engine/anim/rig.js';
import { clipEvents, frameAt, ikWeight } from '../../../engine/anim/clips.js';
import { HERO } from './rig.js';
import { HERO_CLIPS, RUN } from './clips.js';

/** crossfade ticks INTO each clip (locomotion 3, into strikes 0, out of recovery 4: animation-motion §3.4) */
export const BLEND_IN = Object.freeze({
  idle: 4, stillness: 8, run: 3, skid: 2, run_start: 2, turn: 0, land_run: 0, double_jump: 0, takeoff: 0, rise: 2, apex: 3, fall: 4, land: 0, land_heavy: 0, dash: 0, dash_out: 0,
  wall_slide: 3, wall_jump: 0, atk1: 0, atk2: 0, atk3: 0, air_atk: 0, vault: 0, vault_fly: 2, plunge_hang: 0,   // plunge_hang 0 (R4-fix, motion 12): a 2-tick blend swung the pole across the face plunge_fall: 0, plunge_land: 0,
  hurt: 0, death: 2, skill_cast: 2,
});
const BREATH = new Set(['idle', 'stillness']);
const NO_LEAN = new Set(['turn', 'land_run', 'double_jump', 'dash', 'dash_out', 'atk1', 'atk2', 'atk3', 'air_atk', 'vault', 'plunge_hang', 'plunge_fall', 'plunge_land', 'hurt', 'death', 'skill_cast', 'wall_slide', 'stillness', 'land', 'land_heavy', 'takeoff']);
const SQUASH = new Set(['run', 'skid', 'idle']);

/**
 * @typedef {Object} PuppetCtx  what the body is doing this tick (all optional)
 * @property {number} [vx] world px/s @property {number} [vy] @property {number} [facing] 1 | -1
 * @property {number} [worldX] feet x in world px @property {number} [worldY] feet y
 * @property {number} [landTicks] ticks since touching down (>= 8: none) @property {number} [tick] sim tick (breath phase)
 * @property {boolean} [grounded] the body stands on something (the scarf then rests on that floor)
 */

/** @param {{ seed?: number, footLock?: boolean }} [opts] footLock false exists only for a check's negative control */
export function createPuppet(opts = {}) {
  const rig = createRig(HERO, { seed: opts.seed ?? 1 });
  const ji = rig.jointIndex;
  const pose = createPose(rig), tmp = createPose(rig);
  const layers = { vx: 0, facing: 1, landTicks: 99, breath: 0, lean: 1, tick: 0 };
  // IK targets, reused: [x, y, weight, footAngle, exact, bend]
  const T = { foot_n: [0, 0, 0, 0, 1, 0], foot_f: [0, 0, 0, 0, 1, 0], hand_n: [0, 0, 0, NaN, 1, 0], hand_f: [0, 0, 0, NaN, 1, 0] };
  const TF = { hand_f: T.hand_f };
  const lock = { n: false, f: false, nx: 0, fx: 0 };
  const useLock = opts.footLock ?? true;
  const rasterOpts = { facing: 1, flash: 0, rim: 0 };
  /** @type {((e: any, clipName: string) => void) | undefined} */ let cb;
  let cbName = 'idle';
  const fire = (e) => { if (cb) cb(e, cbName); };

  const pup = {
    rig, pose,
    name: 'idle', clip: HERO_CLIPS.idle, tick: 0, prev: /** @type {any} */ (null), prevTick: 0, blendTotal: 0, blendLeft: 0, lastFired: -1,
    facing: 1, done: false,
    /** restart everything deterministically (a new room, a respawn) */
    reset() {
      rig.reset(); pup.name = 'idle'; pup.clip = HERO_CLIPS.idle; pup.tick = 0; pup.prev = null; pup.blendLeft = 0; pup.lastFired = -1; pup.done = false;
      lock.n = lock.f = false; pup.facing = 1;
    },
    /**
     * Switch clips. @param {string} name @param {number} [blend] crossfade ticks (default BLEND_IN)
     * @param {boolean} [restart] restart the clip even if it is already playing
     */
    play(name, blend, restart = false) {
      if (name === pup.name && !restart) return;
      const c = HERO_CLIPS[name]; if (!c) throw new Error(`hero: no clip '${name}'`);
      const b = blend ?? BLEND_IN[name] ?? 3;
      if (b > 0) { pup.prev = pup.clip; pup.prevTick = pup.tick; pup.blendTotal = b; pup.blendLeft = b; } else { pup.prev = null; pup.blendLeft = 0; }
      pup.name = name; pup.clip = c; pup.tick = 0; pup.lastFired = -1; pup.done = false;
      lock.n = lock.f = false;
    },
    /** Put the clip on a gameplay tick (one-shots driven by the controller's or combat's own counter). */
    setTick(t) { pup.tick = t < 0 ? 0 : t; if (pup.tick < pup.lastFired) pup.lastFired = pup.tick - 1; },   // a counter that restarts fires its events again
    /**
     * One sim tick. @param {PuppetCtx} [ctx] @param {(e: any, clipName: string) => void} [onEvent]
     * @returns {import('../../../engine/anim/rig.js').Pose}
     */
    update(ctx, onEvent) {
      const c = pup.clip, f = (ctx?.facing ?? pup.facing) < 0 ? -1 : 1;
      pup.facing = f;
      let t = pup.tick;
      if (!c.loop && t >= c.length) { t = c.length - 1; pup.done = true; }
      // 1. events for every clip tick not fired yet (a gameplay counter may skip or repeat ticks)
      if (onEvent && !pup.done && t > pup.lastFired) { cb = onEvent; cbName = pup.name; clipEvents(c, pup.lastFired + 1, t + 1, fire); }
      pup.lastFired = Math.max(pup.lastFired, t);
      rig.sample(c, t, pose);
      if (pup.blendLeft > 0 && pup.prev) {
        rig.sample(pup.prev, pup.prevTick, tmp);
        blendPose(tmp, pose, 1 - pup.blendLeft / pup.blendTotal, pose);
        pup.blendLeft--;
      }
      // 2. where the clip puts the planted limbs
      rig.rawFK(pose);
      const wn = ikWeight(c, 'foot_n', t), wf = ikWeight(c, 'foot_f', t), wh = ikWeight(c, 'hand_n', t), wp = ikWeight(c, 'hand_f', t);
      const keyY = pose.root[1];
      T.foot_n[0] = rig.rx[ji.ankle_n]; T.foot_n[1] = rig.ry[ji.ankle_n]; T.foot_n[2] = wn; T.foot_n[3] = rig.rw[ji.ankle_n];
      T.foot_f[0] = rig.rx[ji.ankle_f]; T.foot_f[1] = rig.ry[ji.ankle_f]; T.foot_f[2] = wf; T.foot_f[3] = rig.rw[ji.ankle_f];
      T.hand_n[0] = rig.rx[ji.hand_n]; T.hand_n[1] = rig.ry[ji.hand_n]; T.hand_n[2] = wh;
      const handW = rig.rw[ji.hand_n];
      // 3. layers
      const vx = ctx?.vx ?? 0, name = pup.name;
      layers.vx = vx; layers.facing = f; layers.tick = ctx?.tick ?? rig.tick;
      layers.breath = BREATH.has(name) ? 1 : 0;
      layers.lean = NO_LEAN.has(name) ? 0 : name === 'run' ? 0.6 : 1;
      layers.landTicks = SQUASH.has(name) ? (ctx?.landTicks ?? 99) : 99;
      rig.applyLayers(pose, layers);
      if (name === 'run') {
        // run bob: the keyed pelvis height scales with the real speed (no bounce while still accelerating)
        const k = Math.min(1, Math.abs(vx) / RUN.speed);
        pose.root[1] += (RUN.baseY - keyY) * (1 - k);
        // 4a. world foot lock: a contact foot keeps its world x from touchdown to lift-off
        const wx = ctx?.worldX ?? 0;
        if (useLock && k > 0.2) {
          if (wn > 0) { if (!lock.n) { lock.n = true; lock.nx = wx + f * T.foot_n[0]; } const tx = (lock.nx - wx) * f; if (Math.abs(tx - T.foot_n[0]) <= 5) T.foot_n[0] = tx; else lock.nx = wx + f * T.foot_n[0]; } else lock.n = false;
          if (wf > 0) { if (!lock.f) { lock.f = true; lock.fx = wx + f * T.foot_f[0]; } const tx = (lock.fx - wx) * f; if (Math.abs(tx - T.foot_f[0]) <= 5) T.foot_f[0] = tx; else lock.fx = wx + f * T.foot_f[0]; } else lock.f = false;
        } else lock.n = lock.f = false;
      }
      // 4b. planted feet and pole hand hold, then the weapon keeps its world angle, then the far hand closes on it
      if (wn > 0 || wf > 0 || wh > 0) {
        T.hand_f[2] = 0;
        rig.solveIK(pose, T);
        if (wh > 0) { rig.rawFK(pose); pose.rot[ji.weapon] += handW - rig.rw[ji.hand_n]; }
      }
      if (wp > 0) {
        rig.rawFK(pose);
        T.hand_f[0] = rig.rx[ji.grip_f]; T.hand_f[1] = rig.ry[ji.grip_f]; T.hand_f[2] = 1;
        rig.solveIK(pose, TF);
      }
      // 5. FK + secondary
      rig.lagScale = name === 'stillness' ? 0.3 : 1;
      // R4-fix (motion critic 9): in stillness the scarf floats UP and barely drifts, so the state has its own silhouette
      rig.chainLift = name === 'stillness' ? 2.6 : 1; rig.chainDrift = name === 'stillness' ? 0.25 : 1;
      // the scarf lies on the ground it stands on (never through it)
      const onFloor = wn > 0 || wf > 0 || !!ctx?.grounded || name === 'death';
      if (rig.chain) rig.chain.floorY = onFloor ? (ctx?.worldY ?? 0) - 2 : Infinity;
      rig.clothFloor = onFloor ? -2.2 : Infinity;                 // the hem pools on the floor in a crouch, it never sinks into it
      rig.fk(pose, f);
      rig.stepSecondary(1 / 60, ctx?.worldX ?? 0, ctx?.worldY ?? 0);
      pup.tick = t + 1;
      return pose;
    },
    /** current frame index of the clip */
    frame() { return frameAt(pup.clip, Math.max(0, pup.tick - 1)); },
    /** Paint the current pose. @param {import('../../../engine/art/pixelbuf.js').PixelBuf} buf @param {number} [flash] 0..1 */
    raster(buf, flash = 0, rim = 0) { rasterOpts.facing = pup.facing; rasterOpts.flash = flash; rasterOpts.rim = rim; return rasterize(rig, pose, buf, rasterOpts); },
    /** A buffer of the rig's size (112 x 96, ground pivot at HERO.buf.ax / ay). */
    buffer: () => rigBuffer(rig),
    /** World position of a joint after the last update (heart, hands, pole tip): rig px -> world via the feet. */
    jointX(name, feetX) { return feetX + pup.facing * rig.jx[ji[name]]; },
    jointY(name, feetY) { return feetY + rig.jy[ji[name]]; },
  };
  void copyPose;
  return pup;
}

/**
 * A still of one clip tick on a fresh puppet with its cloth settled: the 60 ticks before it are
 * simulated with the body travelling at (vx, vy). Deterministic. Sheets, checks, the fixture.
 * @param {string} name @param {number} tick @param {{ facing?: number, vx?: number, vy?: number, flash?: number, seed?: number, settle?: number }} [o]
 * @returns {{ pup: ReturnType<typeof createPuppet>, buf: import('../../../engine/art/pixelbuf.js').PixelBuf }}
 */
export function heroStill(name, tick, o = {}) {
  const pup = createPuppet({ seed: o.seed ?? 1 }), buf = pup.buffer();
  const f = (o.facing ?? 1) < 0 ? -1 : 1, vx = o.vx ?? HERO_CLIPS[name].source?.speed ?? 0, vy = o.vy ?? HERO_CLIPS[name].source?.vy ?? 0, n = o.settle ?? 60;
  const c = HERO_CLIPS[name];
  pup.play(name, 0, true);
  pup.rig.tick = tick - n;                                      // the cloth's own clock ends on this tick: stills show its phase
  const ctx = { vx: f * vx, vy, facing: f, worldX: 0, worldY: 0, landTicks: 99, tick: 0 };
  for (let k = n; k >= 0; k--) {
    const tk = tick - k;
    pup.setTick(c.loop ? ((tk % c.length) + c.length) % c.length : Math.max(0, tk));
    pup.lastFired = Infinity;                                   // stills fire no events
    ctx.worldX = Math.round(f * vx * (-k) / 60); ctx.worldY = Math.round(vy * (-k) / 60); ctx.tick = 0;   // breath at its neutral point
    pup.update(ctx, undefined);
  }
  pup.raster(buf, o.flash ?? 0);
  return { pup, buf };
}
