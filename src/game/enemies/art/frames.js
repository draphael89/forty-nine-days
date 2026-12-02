// Frame sets: every enemy clip painted once into cropped PixelBufs, plus the variants the game
// needs (wrath rim bright / dim, elite halo, death dissolve steps). Owner: ENEMY builder (R4).
// DOM-free. Painting happens at load (first use per type), never in the tick: ARCHITECTURE §5
// allows a whole-frame cache keyed by (clip, frame, facing, flash). Facing and the hit flash are
// the renderer's flipX and flash arguments, so they cost no extra bakes.

import { rampAt } from '../../../engine/art/palette.js';
import { cropFig, withRim, withHalo, withDissolve } from './paint.js';
import { NEEDLE_NECK_ART } from './needle_neck.js';
import { LANTERN_MOTH_ART } from './lantern_moth.js';
import { BONE_BROKER_ART, BONE_BROKER_SPLIT_ART } from './bone_broker.js';

/** type -> art definition */
export const ART = { needle_neck: NEEDLE_NECK_ART, lantern_moth: LANTERN_MOTH_ART, bone_broker: BONE_BROKER_ART, 'bone_broker#split': BONE_BROKER_SPLIT_ART };
export function registerEnemyArt(def) { ART[def.type] = def; SETS.delete(def.type); }

/** elite halo colour: pearl gold, outside both reserved hues */
export const HALO = rampAt('ui.light_earth_yellow', 2);
const PEARL = rampAt('ui.pickup_pearl', 1);
export const DISSOLVE_STEPS = 6;

/**
 * @typedef {Object} Frame
 * @property {number} ticks @property {number} start cumulative ticks / weights before this frame
 * @property {boolean} rim @property {{ buf: any, tag: Uint8Array, edge: Uint8Array, ax: number, ay: number, w: number, h: number }} cr
 * @property {Map<string, any>} variants @property {[number, number]} head @property {any} meta
 */

/** @type {Map<string, any>} */
const SETS = new Map();

/** Paint every frame of a type (cached). @param {string} type */
export function getFrameSet(type) {
  let set = SETS.get(type);
  if (set) return set;
  const art = ART[type];
  if (!art) throw new Error(`no enemy art for '${type}'`);
  set = { type, art, clips: {}, frames: 0 };
  for (const [name, clip] of Object.entries(art.clips)) {
    let acc = 0;
    const frames = clip.frames.map((f, i) => {
      const out = art.paint(f.pose, f);
      const cr = cropFig(out.fig);
      const fr = { ticks: f.ticks ?? f.w ?? 1, start: acc, rim: !!f.rim, cr, variants: new Map([['plain', cr.buf]]), head: out.head ?? [0, 0], meta: out, clip: name, index: i };
      acc += fr.ticks; set.frames++;
      return fr;
    });
    set.clips[name] = { name, loop: !!clip.loop, span: !!clip.span, total: acc, frames };
  }
  SETS.set(type, set);
  return set;
}

/**
 * Which frame of a clip shows at `t` ticks into it. Loop clips wrap by ticks. Span clips stretch
 * their weights over `dur` ticks (dur 0: weights are ticks), holding the last frame afterwards.
 */
export function frameIndex(clip, t, dur = 0) {
  const n = clip.frames.length;
  let u;
  if (clip.loop) u = ((t % clip.total) + clip.total) % clip.total;
  else { u = dur > 0 ? (t / dur) * clip.total : t; if (u >= clip.total) return n - 1; if (u < 0) u = 0; }
  let k = n - 1;
  while (k > 0 && clip.frames[k].start > u) k--;
  return k;
}

/**
 * A frame's pixels for a variant key:
 *   'plain' | 'rimA' (full wrath) | 'rimB' (dim half of the pulse) | 'elite' | 'eliteRimA' | 'eliteRimB'
 *   | 'dis<k>' / 'eliteDis<k>' (k = 1..DISSOLVE_STEPS)
 * Variants are built on first use and cached on the frame.
 */
export function frameVariant(set, frame, key) {
  let b = frame.variants.get(key);
  if (b) return b;
  const art = set.art, cr = frame.cr;
  const elite = key.startsWith('elite');
  const rest = elite ? key.slice(5) : key;
  let base = cr.buf;
  if (rest === 'RimA' || rest === 'rimA') base = withRim(cr, 1, art.rimInner);
  else if (rest === 'RimB' || rest === 'rimB') base = withRim(cr, 0, art.rimInner);
  if (elite) base = withHalo(base, cr, HALO);
  const m = /[Dd]is(\d+)$/.exec(rest);
  if (m) base = withDissolve(base, Number(m[1]) / (DISSOLVE_STEPS + 1), 0x51ed + frame.index * 131, PEARL);
  frame.variants.set(key, base);
  return base;
}

const DIS = [], EDIS = [];
for (let k = 0; k <= DISSOLVE_STEPS; k++) { DIS.push('dis' + k); EDIS.push('eliteDis' + k); }

/**
 * The variant key for an enemy this tick (constant strings: nothing is built per frame).
 * @param {{ rim: boolean, elite: boolean, dissolve: number }} e @param {Frame} frame @param {number} tick @param {boolean} steady
 */
export function variantKey(e, frame, tick, steady = false) {
  if (e.dissolve > 0) { const k = Math.max(1, Math.min(DISSOLVE_STEPS, Math.ceil(e.dissolve * DISSOLVE_STEPS))); return e.elite ? EDIS[k] : DIS[k]; }
  if (e.rim && frame.rim) {
    // pulse every 4 f (WORLD_BIBLE §10); steady glow is the accessibility option
    const bright = steady || ((tick >> 2) & 1) === 0;
    return e.elite ? (bright ? 'eliteRimA' : 'eliteRimB') : (bright ? 'rimA' : 'rimB');
  }
  return e.elite ? 'elite' : 'plain';
}
