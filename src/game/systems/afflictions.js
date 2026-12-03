// Realm afflictions (DESIGN_LOCK run.realm_afflictions; WORLD_BIBLE §5.2): one rule per realm, driven by room and
// enemy events, answered by Stillness. Pure functions on the player body's meters, DOM-free, no randomness except
// integer hashes of (room seed, id). Owner: SYSTEMS (R5).
//
//   which(realm, half)        -> 'craving' | 'ire' | 'frost' | 'drowsiness' | ''   (naraka's cold half carries Ire AND Frost)
//   CRAVING (preta)  falseJoss(seed, dropId, k): 25 % of Joss motes are false (a 3 x 3 vermilion flicker, 12 f of every 24,
//                    and a rising smoke pixel; they never fly to the hero, touching one burns 6: combat/joss.js). trueWater(seed, poolId): half the mirage pools are true water (heal 5),
//                    the other half slag (8 per half second up close). greedy(joss): over 300 Joss carried the
//                    Needle-Necks hunt the hero first at x1.2 (body.greed; the enemies read it).
//   IRE (naraka, the Knot fight)  +12 per hit taken (max 100). At 50+: damage dealt x1.3, and enemies killed revive
//                    once after 240 f with a 60 f cold-wind tell (the runtime queues them; the enemy system spawns).
//                    Decays 10/s after 60 f without attacking, 40/s in Stillness.
//   FROST (naraka cold half)  standing still outside warm light builds 10/s; at 100 the hero is Frozen 60 f (sysLock);
//                    moving decays it 20/s, warm light 50/s. Stillness inside warm light is safe.
//   DROWSINESS (deva)  +20 per pollen / garland touch (event); at 100 the hero sleeps 90 f (sysLock) and takes x1.5;
//                    decays 8/s, 40/s in Stillness; no build inside the Lamp-Bearer's light.
// Meters live on the body: p.ire, p.frost, p.drowsy (0..max), p.asleepT, p.frozenT, p.greed.

import { AFFLICTIONS } from './data.js';
import { hash3 } from '../../engine/core/rng.js';

const A = AFFLICTIONS, CR = A.preta_craving, IR = A.naraka_ire, FR = A.naraka_frost, DR = A.deva_drowsiness;
const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`afflictions: cannot read ${what} from "${text}"`); return Number(m[1]); };
/** "12 f vermilion flicker every 24 f, ..." (the two numbers; combat/joss.js draws with them) */
export const FALSE_TELL = Object.freeze({ onF: num(CR.false_joss_tell, /^(\d+) f/, 'tell length'), everyF: num(CR.false_joss_tell, /every (\d+) f/, 'tell period') });
/** the affliction meters' caps (Frost gives frozen_at, not max) */
export const METER_MAX = Object.freeze({ ire: IR.max, frost: FR.frozen_at, drowsy: DR.max });

/** @param {string | null | undefined} realm @param {string | null | undefined} half @returns {string[]} active rules */
export function which(realm, half) {
  if (realm === 'preta') return ['craving'];
  if (realm === 'naraka') return half === FR.half ? ['ire', 'frost'] : ['ire'];
  if (realm === 'deva') return ['drowsiness'];
  if (realm === 'wheel' || realm === 'knot') return IR.live_in.includes('the_knot fight') ? ['ire'] : [];
  return [];
}

// ---- Craving ---------------------------------------------------------------------------------------------------------
/** is this Joss mote false @param {number} seed room seed @param {number} dropId @param {number} k mote index */
export const falseJoss = (seed, dropId, k) => hash3(seed >>> 0, dropId | 0, (k | 0) + 0x51) % 100 < CR.false_joss_pct;
/** does a false mote flicker vermilion on this tick (its own phase) */
export const falseTellOn = (tick, phase) => ((tick + phase) % FALSE_TELL.everyF) < FALSE_TELL.onF;
/** is this mirage pool true water @param {number} seed @param {number} poolId */
export const trueWater = (seed, poolId) => hash3(seed >>> 0, poolId | 0, 0x7a7e) % 100 < CR.true_water_pct;
/** @param {number} joss */ export const greedy = (joss) => joss > CR.greed_threshold_joss;
export const CRAVING = CR;

// ---- Ire / Frost / Drowsiness (one tick each) ---------------------------------------------------------------------
/** a hit was taken @param {any} p */
export function ireOnHurt(p) { p.ire = Math.min(IR.max, (p.ire ?? 0) + IR.per_hit_taken); }
/** @param {any} p */ export const ireHot = (p) => (p.ire ?? 0) >= IR.threshold;
/** damage multiplier Ire gives the hero's hits @param {any} p */
export const ireMult = (p) => (ireHot(p) ? IR.damage_mult_at_threshold : 1);
export const IRE = IR;

/**
 * One tick of Ire. @param {any} p @param {boolean} still in Stillness @param {number} sinceAttack ticks since the hero last attacked
 */
export function tickIre(p, still, sinceAttack) {
  if (!(p.ire > 0)) return;
  const d = still ? IR.stillness_decay_per_s : sinceAttack > IR.decay_delay_f ? IR.decay_per_s_when_not_attacking : 0;
  if (d > 0) p.ire = Math.max(0, p.ire - d / 60);
}

/**
 * One tick of Frost. @param {any} p @param {boolean} standing standing still (Stillness included) @param {boolean} warm inside warm light
 * @returns {boolean} true on the tick the hero freezes
 */
export function tickFrost(p, standing, warm) {
  if (p.frozenT > 0) { p.frozenT--; return false; }
  let f = p.frost ?? 0;
  if (warm) f -= FR.decay_per_s_in_warm_light / 60;
  else if (standing) f += FR.build_per_s_still_outside_warm_light / 60;
  else f -= FR.decay_per_s_moving / 60;
  f = Math.max(0, f);
  if (f >= FR.frozen_at) { p.frost = 0; p.frozenT = FR.frozen_f; return true; }
  p.frost = f;
  return false;
}
export const FROST = FR;

/** pollen / garland touch @param {any} p @param {boolean} lit inside the Lamp-Bearer's light @returns {boolean} fell asleep */
export function drowsyTouch(p, lit) {
  if (lit && DR.lamp_light_blocks) return false;
  if (p.asleepT > 0) return false;
  p.drowsy = Math.min(DR.max, (p.drowsy ?? 0) + DR.per_pollen_touch);
  if (p.drowsy >= DR.max) { p.drowsy = 0; p.asleepT = DR.asleep_f; return true; }
  return false;
}
/** @param {any} p @param {boolean} still */
export function tickDrowsy(p, still) {
  if (p.asleepT > 0) p.asleepT--;
  if (p.drowsy > 0) p.drowsy = Math.max(0, p.drowsy - (still ? DR.stillness_decay_per_s : DR.decay_per_s) / 60);
}
/** damage-taken multiplier of sleep @param {any} p */
export const sleepMult = (p) => (p.asleepT > 0 ? DR.asleep_damage_taken_mult : 1);
export const DROWSY = DR;
