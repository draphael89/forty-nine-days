// Enemy numbers for realm I (the Hungry Lanterns). Owner: ENEMY builder (R4). DOM-free.
//
// Every number in ENEMY_DATA and ELITE is COPIED from docs/design/DESIGN_LOCK.json (`enemies.*`,
// `elites`); the JSON wins. tools/checks/enemies.mjs `data-matches-design-lock` diffs this module
// against the JSON field by field (control: a mutated copy must fail), so a design change that is
// not mirrored here turns the gate red. The browser cannot import JSON without a build step, which
// is why the numbers are mirrored instead of loaded.
//
// Numbers that DESIGN_LOCK does not give (ranges, cooldowns, state lengths) live in TUNING below,
// each with its source. They are the enemy builder's, with no playtest verdict yet.

/** Sim rate. */
export const HZ = 60;

/** Emberwick content digest §4.1: every telegraph lasts at least 0.35 s. */
export const TELEGRAPH_MIN_TICKS = 21;

/** ms -> whole ticks at 60 Hz, never under the 0.35 s floor. @param {number} ms */
export const telegraphTicks = (ms) => Math.max(TELEGRAPH_MIN_TICKS, Math.ceil((ms * HZ) / 1000 - 1e-9));

/** DESIGN_LOCK `enemies` (realm preta). Keys and values mirror the JSON exactly. */
export const ENEMY_DATA = Object.freeze({
  needle_neck: Object.freeze({
    realm: 'preta', size_px: Object.freeze([24, 38]), hp: 60, damage: 10, speed: 50, poise: 0,
    telegraph_ms: 400,
  }),
  lantern_moth: Object.freeze({
    realm: 'preta', size_px: Object.freeze([20, 16]), hp: 20, damage: 8, speed: 70, dive_speed: 260, poise: 0,
    flyer: true, telegraph_ms: 333,
  }),
  bone_broker: Object.freeze({
    realm: 'preta', size_px: Object.freeze([30, 42]), hp: 90, damage: 9, speed: 40, poise: 30,
    telegraph_ms: 500,
  }),
});

/** DESIGN_LOCK `elites`. */
export const ELITE = Object.freeze({
  hp_mult: 2.5,
  traits: Object.freeze(['shielded', 'splits_on_death', 'swift', 'hazard_trail']),
});

/**
 * Numbers read out of the DESIGN_LOCK prose (verb / ai / weakness strings). The check
 * `verbs-match-design-lock` greps the JSON strings for each of these, so they cannot drift either.
 */
export const VERB = Object.freeze({
  needle_neck: Object.freeze({
    reach_px: 64,            // "the neck shoots 64 px"
    steal_joss: 10,          // "a hit steals 10 Joss, or deals 10 damage if the player carries under 10"
    bite_min_px: 32,         // "bite from 2-4 tiles"
    bite_max_px: 64,
    stuck_f: 40,             // "after a miss the neck sticks 40 f and takes x2"
    stuck_mult: 2,
    eat_f: 120,              // "it stops to eat dropped Joss for 120 f"
  }),
  lantern_moth: Object.freeze({
    paper_f: 90,             // "leaves burning paper for 90 f"
    paper_damage: 4,         // "(4 per 0.5 s)"
    paper_tick_f: 30,
    light_radius: 40,        // "it is a moving light (radius 40)"
  }),
  bone_broker: Object.freeze({
    coins: 3,                // "throws 3 coins that ricochet once"
    ricochets: 1,
    keep_px: 96,             // "keeps 96 px away"
  }),
});

/** Room-wide rules (Emberwick content digest §4.1; the R4 brief). */
export const ROOM = Object.freeze({
  melee_cap: 2,              // attackers winding up / attacking at once
  ranged_cap: 3,
  grace_f: 30,               // 0.5 s after room entry
  grace_fall_f: 120,         // 2.0 s after a fall-in
  claim_gap_f: 10,           // two enemies of one kind never start a telegraph inside this gap
});

/**
 * Builder tuning (no DESIGN_LOCK source; no playtest verdict yet). Ticks unless named otherwise.
 * weight: L / M / H knockback classes from the Emberwick digest (px/s, ticks).
 */
export const TUNING = Object.freeze({
  // R4-fix (combat-feel): 14 -> 20. The combo's hits land 21 and 29 ticks apart, so at 14 the target left 'hurt'
  // and walked back in mid-string. A FINISHER / HEAVY hit stuns for hitstun_heavy_f (weapons.js finisher hitstun 24).
  hitstun_f: 20, hitstun_heavy_f: 24,
  // finisher launch: px/s (x the weight factor), decaying linearly over launch_f ticks, with a lift for L / M walkers
  launch: Object.freeze({ vx: 180, f: 12, vy: -80, factor: Object.freeze({ L: 1, M: 0.75, H: 0 }) }),
  // R8 (lead) JUGGLE. A LAUNCH hit throws an L / M walker up (vy x the weight factor) into a held hurt state with
  // lighter gravity; every further hit while it is airborne pops it again (pop, weaker each time: decay per hit);
  // a SPIKE drives it down, and the landing deals slam damage in a small burst and bounces it once. Flyers only pop.
  juggle: Object.freeze({ vy: -330, gravity: 0.55, pop: -150, popDecay: 0.85, minPop: -70, spikeVy: 520, slamDamage: 12, slamBounce: -150, landStunF: 16, maxHits: 9,
    factor: Object.freeze({ L: 1, M: 0.8, H: 0 }) }),
  flinch: Object.freeze([60, 2]),    // a hit that does not interrupt (a stuck neck): px/s, ticks
  flash_white_f: 2,                  // DESIGN_LOCK player.tuning hit flash: 2 f white, then a pale tint
  flash_tint_f: 6,
  stagger_f: 60,
  poise_reset_f: 120,
  notice_f: 14,
  gravity: 900, max_fall: 300,       // Emberwick digest §4.1 integrate
  // [px/s, ticks]: the MEAN speed over the ticks. R4-fix: the push now starts at twice this and decays to 0
  // (same distance, front-loaded), it was a flat 1 px per tick
  knock: Object.freeze({ L: Object.freeze([120, 9]), M: Object.freeze([60, 9]), H: Object.freeze([0, 0]) }),
  joss_drop: Object.freeze([1, 3]),  // DESIGN_LOCK currencies.joss "kills 1-3"
  // R10 (KILL; docs/reviews/round-10/KILL.md): the killing blow throws the body clear, so it dies beside the hero and
  // not under him. px over f ticks, front-loaded like every push (most of it in the first 8 ticks); hop_v lifts a
  // GROUNDED walker about 10 px (v^2 / 2 g, in the air about 18 ticks). By weight: light and medium bodies fly the whole
  // way; a HEAVY body slides 0.4 of it and never leaves the floor. A flyer is thrown the whole way and falls as before.
  // A body killed in the air (a juggle) is thrown but gets no hop. Nobody struck it (from 0: a cheat, a script): no throw.
  death_throw: Object.freeze({ px: 40, f: 12, hop_v: 134, factor: Object.freeze({ L: 1, M: 1, H: 0.4 }), hop: Object.freeze({ L: 1, M: 1, H: 0 }) }),
  needle_neck: Object.freeze({
    weight: 'M', kind: 'melee', sense_px: 176, sense_dy: 56, lose_px: 260,
    lock_frac: 0.7,                  // aim frozen for the last 30% of the wind-up
    strike_f: 6, hold_f: 12, retract_f: 14, recover_f: 18, cooldown_f: 20,   // R4-fix (combat-feel via ENVIRONMENTS request 5): 26 / 50, it stood idle for over a second between bites
    patrol_speed_frac: 0.5, turn_pause_f: 30, hurtbox: Object.freeze([16, 34]),
  }),
  lantern_moth: Object.freeze({
    weight: 'L', kind: 'melee', sense_px: 200, lose_px: 300,
    hover_amp_px: 5, hover_period_f: 96, hover_above_px: 60, station_dx_px: 56,
    dive_range_px: 150, dive_overshoot_px: 24, dive_max_f: 60, lock_frac: 0.6,
    pullout_f: 22, pullout_vy: -140, recover_f: 30, cooldown_f: 70, paper_every_px: 22,
    hurtbox: Object.freeze([12, 10]),
  }),
  bone_broker: Object.freeze({
    weight: 'H', kind: 'ranged', sense_px: 220, sense_dy: 72, lose_px: 320,
    block_push: 40, block_stop_f: 2, turn_delay_f: 18,   // R4-fix (combat-feel): a block is felt (2 f stop, a 40 px/s shove), and it turns to face 18 ticks late
    lock_frac: 0.7, throw_f: 16, coin_gap_f: 4, coin_speed: 190, coin_gravity: 520, coin_life_f: 150,
    coin_spread_deg: 12, recover_f: 40, cooldown_f: 80, band_px: 16, hurtbox: Object.freeze([18, 38]),
    shield_arc: 'front',
  }),
});

/** The ten shared states (R4 brief). Type-specific behaviour is a `sub` label inside one of these. */
export const STATES = Object.freeze(['idle', 'patrol', 'notice', 'approach', 'windup', 'attack', 'recover', 'hurt', 'stagger', 'dead']);

/** Local hit flag for a plunge strike until phys/hitbox.js HITF grows one (contract request filed). */
export const HITF_PLUNGE = 16;
/** R8: src/game/combat/weapons.js HITX.LAUNCH / SPIKE */
export const HITF_LAUNCH = 32768, HITF_SPIKE = 65536;
