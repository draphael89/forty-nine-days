// Clip format (ARCHITECTURE §5, animation-motion.md §3.2): JSON-shaped objects, loaded once.
// DOM-free. Owner: ART (R3). Clips are authored as JS modules exporting JSON-shaped data (no
// fetch in anim/), or produced by tools/motion retarget as .json and passed to loadClip().
//
// { id, rig, loop, poses?: {name: PoseJSON}, frames: [{ pose: name | PoseJSON, ticks, ease?, smear? }],
//   events?: [{ tick, type, ... }], ik?: { foot_n: [[fromTick, toTick], ...] }, rootMotion?, source? }

import { createPose, blendPose } from './rig.js';

/**
 * @typedef {Object} Clip
 * @property {string} id @property {string} rig @property {boolean} loop
 * @property {Array<{ pose: any, ticks: number, ease?: string, smear?: boolean }>} frames
 * @property {Int32Array} starts  first tick of each frame
 * @property {number} length      total ticks
 * @property {Array<{ tick: number, type: string, [k: string]: any }>} events  sorted by tick
 * @property {Record<string, Array<[number, number]>>} ik
 * @property {Record<string, any>} [poses] @property {any} [source] @property {any} [rootMotion]
 */

const EASES = new Set(['step', 'linear', 'in2', 'out2', 'in4']);   // in4 (R4-fix): a hold that lets go in its last third

/** Validate and index a clip. Throws on bad data (non-integer ticks, unknown ease, events past the end). @returns {Clip} */
export function loadClip(json) {
  if (!json || !Array.isArray(json.frames) || !json.frames.length) throw new Error(`clip ${json?.id}: needs frames`);
  const frames = json.frames.map((f, i) => {
    if (!Number.isInteger(f.ticks) || f.ticks < 1) throw new Error(`clip ${json.id}: frame ${i} ticks must be a positive integer (got ${f.ticks})`);
    if (f.ease && !EASES.has(f.ease)) throw new Error(`clip ${json.id}: frame ${i} unknown ease '${f.ease}'`);
    if (typeof f.pose === 'string' && !json.poses?.[f.pose]) throw new Error(`clip ${json.id}: frame ${i} unknown pose '${f.pose}'`);
    return { ...f };
  });
  const starts = new Int32Array(frames.length);
  let t = 0;
  frames.forEach((f, i) => { starts[i] = t; t += f.ticks; });
  const events = [...(json.events ?? [])].sort((a, b) => a.tick - b.tick);
  for (const e of events) if (!Number.isInteger(e.tick) || e.tick < 0 || e.tick >= t) throw new Error(`clip ${json.id}: event ${e.type} tick ${e.tick} outside 0..${t - 1}`);
  return { ...json, loop: !!json.loop, frames, starts, length: t, events, ik: json.ik ?? {} };
}

/** @param {Clip} clip */
export const clipLength = (clip) => clip.length;

/** Frame index at a tick (wraps for loops, clamps otherwise). */
export function frameAt(clip, tick) {
  let t = Math.floor(tick);
  t = clip.loop ? ((t % clip.length) + clip.length) % clip.length : Math.max(0, Math.min(clip.length - 1, t));
  let k = clip.frames.length - 1;
  while (k > 0 && clip.starts[k] > t) k--;
  return k;
}

/**
 * Call cb(event, clip) for every event with fromTick <= tick < toTick, in tick order. Loops wrap
 * (an interval spanning the loop point fires the end then the start). Allocation-free.
 * @param {Clip} clip @param {number} fromTick @param {number} toTick @param {(e: any, clip: Clip) => void} cb
 */
export function clipEvents(clip, fromTick, toTick, cb) {
  const ev = clip.events, L = clip.length;
  if (toTick <= fromTick || !ev.length) return;
  if (!clip.loop) { for (let i = 0; i < ev.length; i++) if (ev[i].tick >= fromTick && ev[i].tick < toTick) cb(ev[i], clip); return; }
  for (let base = Math.floor(fromTick / L) * L; base < toTick; base += L) {
    for (let i = 0; i < ev.length; i++) { const t = base + ev[i].tick; if (t >= fromTick && t < toTick) cb(ev[i], clip); }
  }
}

/** Is `tick` inside one of the clip's IK windows for `limb`? (weight track: 1 inside, 0 outside) */
export function ikWeight(clip, limb, tick) {
  const win = clip.ik?.[limb];
  if (!win) return 0;
  const t = clip.loop ? ((Math.floor(tick) % clip.length) + clip.length) % clip.length : tick;
  for (let i = 0; i < win.length; i++) if (t >= win[i][0] && t <= win[i][1]) return 1;
  return 0;
}

/**
 * Plays clips on a rig with crossfades (animation-motion.md §3.4: locomotion 3 ticks, into attacks
 * 0, out of attack recovery 4). update() advances one tick and fires events; allocation-free.
 * @param {import('./rig.js').Rig} rig
 */
export function createAnimator(rig) {
  const a = {
    clip: /** @type {Clip|null} */ (null), tick: 0, prev: /** @type {Clip|null} */ (null), prevTick: 0, blendTotal: 0, blendLeft: 0,
    pose: createPose(rig), tmp: createPose(rig), done: false,
    /** @param {Clip} clip @param {number} [blend] ticks @param {boolean} [restart] */
    play(clip, blend = 0, restart = false) {
      if (clip === a.clip && !restart) return;
      if (a.clip && blend > 0) { a.prev = a.clip; a.prevTick = a.tick; a.blendTotal = blend; a.blendLeft = blend; } else { a.prev = null; a.blendLeft = 0; }
      a.clip = clip; a.tick = 0; a.done = false;
    },
    /** advance one tick; cb(event, clip) for events crossed. Returns the pose. */
    update(cb) {
      if (!a.clip) return a.pose;
      const c = a.clip;
      if (cb && !a.done) clipEvents(c, a.tick, a.tick + 1, cb);
      rig.sample(c, a.tick, a.pose);
      if (a.blendLeft > 0 && a.prev) {
        rig.sample(a.prev, a.prevTick, a.tmp);
        blendPose(a.tmp, a.pose, 1 - a.blendLeft / a.blendTotal, a.pose);
        a.blendLeft--; a.prevTick++;
      }
      a.tick++;
      if (!c.loop && a.tick >= c.length) { a.tick = c.length - 1; a.done = true; }
      return a.pose;
    },
    frame() { return a.clip ? frameAt(a.clip, a.tick) : 0; },
  };
  return a;
}
