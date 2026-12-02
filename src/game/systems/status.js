// Status effects, one per Light (DESIGN_LOCK status_effects; WORLD_BIBLE §9.3): Burn, Chill (-> Frozen, Shatter),
// Resonance (-> chime), Mark, Weight (-> Grounded). Pure functions on a record kept on the target (`target.status`),
// DOM-free, no randomness, no clock: a status moves only when apply*() or tickStatus() is called, so two runs that
// make the same calls in the same order end in the same state. Owner: SYSTEMS (R5).
//
// What each number does (all from STATUS in ./data.js, the DESIGN_LOCK mirror):
//   burn       each application adds stacks (cap max_stacks 5) and refreshes the 180 f duration; every tick_f (30)
//              the target takes damage x stacks (x the Burn multiplier of the boon that lit it). When the duration
//              runs out every stack goes at once.
//   chill      each application adds stacks (cap 5); each stack slows the target slow_pct_per_stack (10 %). Reaching
//              the cap FREEZES it for frozen_f (or the boon's frozen_f) and clears the stacks. A Frozen target hit by a
//              finisher, heavy, plunge or swap strike is SHATTERED: that hit x shatter_mult (2.5, Glacier Heart more),
//              and the Freeze ends. NOT LOCKED: chill stacks fade after CHILL_HOLD_F without a new application.
//   resonance  per_hit (1) a hit by default; at chime_at (6) the target rings: a chime of chime_damage (15) hits up to
//              chime_targets (3) enemies within chime_radius_px (64), nearest first. The count goes back to 0.
//   mark       +crit_chance_bonus (0.5) crit chance against the target. When it dies the Mark jumps to the nearest
//              enemy within jumps_on_death_radius_px (128). It does not expire (NOT LOCKED: the lock gives no time).
//   weight     +poise_damage_bonus_per_stack (25 %) poise damage per stack, cap 4. At 4 the target is GROUNDED:
//              a flyer crashes and is stunned 90 f, a walker is knocked down 60 f; then 240 f immune to Grounding,
//              and the stacks clear. (Numbers from the lock's prose, parsed below and checked by systems.mjs.)
//
// A target honours what the record says through two fields it reads every tick (contract request SYSTEMS -> ENEMIES):
//   target.stSlow  speed multiplier 0..1 (1 - 0.1 x chill stacks; 0 while Frozen or Grounded)
//   target.stHold  ticks it may not act (Frozen, crashed, knocked down)
// The kit's own targets (combat/target.js) honour both already.

import { STATUS } from './data.js';

const S = STATUS;
/** "at 4 stacks flyers crash and are stunned 90 f, walkers are knocked down 60 f; then 240 f immunity" */
const G = parseGrounded(S.weight.grounded);
export const GROUNDED = G;
/** NOT LOCKED: chill stacks fade this long after the last application (the lock gives no time; = Burn's duration) */
export const CHILL_HOLD_F = S.burn.duration_f;

/** @param {string} text @returns {{ flyerF: number, walkerF: number, immuneF: number }} */
function parseGrounded(text) {
  const n = (re) => { const m = re.exec(text); if (!m) throw new Error(`status: cannot read '${re}' from weight.grounded "${text}"`); return Number(m[1]); };
  return Object.freeze({ flyerF: n(/stunned (\d+) f/), walkerF: n(/knocked down (\d+) f/), immuneF: n(/(\d+) f immunity/) });
}

/** Result bits of an apply / tick (what the runtime turns into FX, sounds and procs). */
export const ST = Object.freeze({ BURN: 1, CHILL: 2, FREEZE: 4, RES: 8, CHIME: 16, MARK: 32, WEIGHT: 64, GROUND: 128, SHATTER: 256, BURN_END: 512, THAW: 1024, STEAM: 2048 });

/** The status record on a target (made once per target). @param {any} t */
export function stOf(t) {
  let st = t.status;
  if (!st) {
    st = t.status = {
      burn: 0, burnT: 0, burnTick: 0, burnMult: 1,
      chill: 0, chillT: 0, frozen: 0,
      res: 0,
      mark: 0,
      weight: 0, grounded: 0, groundImm: 0,
      /** last tick count this record was touched (the runtime's registry) */
      seen: 0, done: false, dealt: 0,
    };
  }
  return st;
}

/** @param {any} t @returns {boolean} the target is a flyer (enemies say so; kit targets may set it) */
const isFlyer = (t) => !!(t.flyer);

/**
 * Burn. @param {any} t @param {number} stacks @param {number} [mult] damage multiplier for this application (Kindling
 * Strike Rare x1.5): the record keeps the largest multiplier seen while it burns @returns {number} ST bits
 */
export function applyBurn(t, stacks, mult = 1) {
  if (!(stacks > 0)) return 0;
  const st = stOf(t), was = st.burn;
  st.burn = Math.min(S.burn.max_stacks, st.burn + stacks);
  st.burnT = S.burn.duration_f;
  if (was === 0) { st.burnTick = 0; st.burnMult = mult; } else if (mult > st.burnMult) st.burnMult = mult;
  return ST.BURN;
}

/**
 * Chill. @param {any} t @param {number} stacks @param {number} [frozenF] ticks a Freeze lasts (the boon's frozen_f)
 * @returns {number} ST bits (FREEZE when the cap was reached)
 */
export function applyChill(t, stacks, frozenF = S.chill.frozen_f) {
  if (!(stacks > 0)) return 0;
  const st = stOf(t);
  if (st.frozen > 0) return 0;                       // already Frozen: the ice holds, nothing to add
  st.chill = Math.min(S.chill.max_stacks, st.chill + stacks);
  st.chillT = CHILL_HOLD_F;
  if (st.chill >= S.chill.max_stacks) return freeze(t, frozenF) | ST.CHILL;
  slowOf(t, st);
  return ST.CHILL;
}

/** Freeze outright (Hail Swap). @param {any} t @param {number} f @returns {number} ST bits */
export function freeze(t, f) {
  if (!(f > 0)) return 0;
  const st = stOf(t);
  st.frozen = Math.max(st.frozen, f); st.chill = 0; st.chillT = 0;
  slowOf(t, st);
  return ST.FREEZE;
}

/**
 * A hit on a Frozen target by a shattering move: returns the damage multiplier (1 = not shattered) and ends the Freeze.
 * @param {any} t @param {boolean} shatters the hit is a finisher, heavy, plunge or swap strike @param {number} mult shatter mult
 */
export function shatter(t, shatters, mult = S.chill.shatter_mult) {
  const st = t.status;
  if (!st || !(st.frozen > 0) || !shatters) return 1;
  st.frozen = 0; slowOf(t, st);
  return mult;
}

/**
 * Resonance. @param {any} t @param {number} n @returns {number} ST bits (CHIME when it reached chime_at; the count resets)
 */
export function applyResonance(t, n) {
  if (!(n > 0)) return 0;
  const st = stOf(t);
  st.res += n;
  if (st.res >= S.resonance.chime_at) { st.res = 0; return ST.RES | ST.CHIME; }
  return ST.RES;
}

/** Mark. @param {any} t @returns {number} ST bits */
export function applyMark(t) { const st = stOf(t); if (st.mark) return 0; st.mark = 1; return ST.MARK; }

/**
 * Weight. @param {any} t @param {number} n @returns {number} ST bits (GROUND when it reached max_stacks and the target was not immune)
 */
export function applyWeight(t, n) {
  if (!(n > 0)) return 0;
  const st = stOf(t);
  if (st.grounded > 0) return 0;
  st.weight = Math.min(S.weight.max_stacks, st.weight + n);
  if (st.weight >= S.weight.max_stacks && st.groundImm === 0) {
    st.weight = 0;
    st.grounded = isFlyer(t) ? G.flyerF : G.walkerF;
    st.groundImm = st.grounded + G.immuneF;
    slowOf(t, st);
    return ST.WEIGHT | ST.GROUND;
  }
  return ST.WEIGHT;
}

/** poise-damage multiplier the target's Weight gives a hit @param {any} t */
export const weightPoiseMult = (t) => 1 + (t.status ? t.status.weight : 0) * S.weight.poise_damage_bonus_per_stack;
/** crit-chance bonus a Mark gives @param {any} t */
export const markCritBonus = (t) => (t.status && t.status.mark ? S.mark.crit_chance_bonus : 0);
/** @param {any} t */ export const isBurning = (t) => !!(t.status && t.status.burn > 0);
/** @param {any} t */ export const isChilled = (t) => !!(t.status && (t.status.chill > 0 || t.status.frozen > 0));
/** @param {any} t */ export const isFrozen = (t) => !!(t.status && t.status.frozen > 0);

/** write the two fields a target reads (stSlow, stHold) @param {any} t @param {any} st */
function slowOf(t, st) {
  const hold = Math.max(st.frozen, st.grounded);
  t.stHold = hold;
  t.stSlow = hold > 0 ? 0 : 1 - st.chill * S.chill.slow_pct_per_stack / 100;
}

/**
 * One sim tick of a target's statuses. Returns the Burn damage due this tick (0 most ticks) in `out.burn` and ST bits.
 * @param {any} t @param {{ burn: number, bits: number }} out reused
 */
export function tickStatus(t, out) {
  out.burn = 0; out.bits = 0;
  const st = t.status;
  if (!st) return out;
  if (st.burn > 0) {
    if (++st.burnTick >= S.burn.tick_f) { st.burnTick = 0; out.burn = S.burn.damage * st.burn * st.burnMult; }
    if (--st.burnT <= 0) { st.burn = 0; st.burnT = 0; st.burnTick = 0; st.burnMult = 1; out.bits |= ST.BURN_END; }
  }
  if (st.chillT > 0 && --st.chillT === 0) st.chill = 0;
  if (st.frozen > 0 && --st.frozen === 0) out.bits |= ST.THAW;
  if (st.grounded > 0) st.grounded--;
  if (st.groundImm > 0) st.groundImm--;
  slowOf(t, st);
  return out;
}

/** JSON-safe @param {any} t */
export function statusInfo(t) {
  const st = t.status;
  if (!st) return null;
  return { burn: st.burn, burnT: st.burnT, chill: st.chill, frozen: st.frozen, res: st.res, mark: st.mark, weight: st.weight, grounded: st.grounded, immune: st.groundImm, slow: t.stSlow ?? 1, hold: t.stHold ?? 0 };
}
