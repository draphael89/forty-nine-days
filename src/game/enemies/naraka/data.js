// Enemy numbers for realm II (the Burning and the Freezing). Owner: NARAKA enemy builder (R5). DOM-free.
//
// Every number in NARAKA_DATA is COPIED from docs/design/DESIGN_LOCK.json (`enemies.*` with realm
// 'naraka'); the JSON wins. tools/checks/naraka_foes.mjs `data-matches-design-lock` diffs this module
// against the JSON field by field (control: a mutated copy must fail). The browser cannot import JSON
// without a build step, which is why the numbers are mirrored instead of loaded (same rule as
// ../data.js for realm I).
//
// NARAKA_VERB holds the numbers read out of the DESIGN_LOCK prose (verb / ai / weakness / telegraph
// strings); the check greps the JSON strings for each. Numbers DESIGN_LOCK does not give live in
// NARAKA_TUNING: they are the builder's, with no playtest verdict yet.

const F = Object.freeze;

/** DESIGN_LOCK `enemies` (realm naraka). Keys and values mirror the JSON exactly. */
export const NARAKA_DATA = F({
  ox_skull_warden: F({
    realm: 'naraka', size_px: F([44, 40]), hp: 160, damage: 18, speed: 45, charge_speed: 300, poise: 60,
    telegraph_ms: 600,
  }),
  linewright: F({
    realm: 'naraka', size_px: F([28, 42]), hp: 110, damage: 22, speed: 55, poise: 30,
    telegraph_ms: 750,
  }),
  lotus_penitent: F({
    realm: 'naraka', size_px: F([30, 40]), hp: 70, damage: 12, speed: 25, poise: 0, half: 'cold',
    telegraph_ms: 600,
  }),
});

/** Numbers from the DESIGN_LOCK verb / ai / weakness / telegraph strings. */
export const NARAKA_VERB = F({
  ox_skull_warden: F({
    stun_f: 120,             // "hitting a wall stuns it 120 f and it takes x1.5"
    stun_mult: 1.5,
  }),
  linewright: F({
    keep_px: 120,            // "keeps 120 px away"
    lines_min: 1,            // "lays 1-3 lines then cuts"
    lines_max: 3,
    draw_f: 45,              // "the black line is drawn over 45 f"
    wrath_f: 10,             // "it turns wrath for its last 10 f"
  }),
  lotus_penitent: F({
    petals: 8,               // "a ring of 8 ice petals"
    bloom_tiles: 3,          // "blooms at 3 tiles or on death"
    bloom_px: 48,
    thaw_mult: 2,            // "inside warm light it thaws: x2 damage taken and it cannot bloom"
  }),
});

/**
 * Builder tuning (no DESIGN_LOCK source; no playtest verdict yet). Ticks unless named otherwise.
 * The fields the shared Enemy class reads (weight, kind, hurtbox, sense_px, lock_frac ...) keep the
 * names ../data.js TUNING uses.
 */
export const NARAKA_TUNING = F({
  ox_skull_warden: F({
    weight: 'H', kind: 'melee', sense_px: 230, sense_dy: 30, lose_px: 320,
    lock_frac: 0.6,                    // the charge direction freezes at 60 % of the pawing
    patrol_speed_frac: 0.6, turn_pause_f: 36, leash_px: 110,
    charge_accel_f: 8,                 // ticks from the first stride to full charge_speed
    charge_max_f: 150,                 // a charge that finds no wall (a ledge, an open pit) skids out after this
    skid_f: 34, recover_f: 26, cooldown_f: 70,
    wall_bounce: 46, wall_bounce_f: 8, // px/s mean shove back off the wall it rammed
    hurtbox: F([34, 30]),
    hit_w: 16, hit_h: 26,              // the lowered skull and horns ahead of the body while charging
    light: F({ radius: 40, intensity: 0.7, z: 14 }),   // the molten cracks along its back
  }),
  linewright: F({
    weight: 'M', kind: 'ranged', sense_px: 260, sense_dy: 110, lose_px: 360,
    lock_frac: 0.0,                    // a line is fixed the tick it is snapped: the LINE is the telegraph
    band_px: 18,                       // keeps 120 +- 18 px
    line_gap_f: 16,                    // ticks between two lines of one volley
    line_reach_px: 420,                // a line runs both ways from the hand to the first solid, at most this far
    cut_f: 5,                          // ticks the cut along a line is an active hitbox
    cut_after_f: 8,                    // the blade's follow-through after the last cut
    recover_f: 34, cooldown_f: 90,
    turn_delay_f: 14,                  // it turns to face the hero this late, so the reel on its back can be reached
    // reel cut: it flails in melee with the cleaver
    flail_range_px: 30, flail_f: 10, flail_recover_f: 30, flail_cooldown_f: 36, flail_w: 28, flail_h: 30,
    hurtbox: F([16, 38]),
    hand: F([9, -25]),                 // where the cord leaves the near hand, from the feet centre (facing right)
  }),
  lotus_penitent: F({
    weight: 'L', kind: 'melee', sense_px: 220, sense_dy: 70, lose_px: 320,
    lock_frac: 1.0,
    petal_speed: 150, petal_life_f: 44, petal_r: 4,
    bloom_f: 10,                       // the burst pose after the petals leave
    recover_f: 50, cooldown_f: 110,
    warm_frac: 0.62,                   // inside this share of a warm light's radius it thaws
    thaw_speed_frac: 0.6,
    patrol_speed_frac: 0.8, turn_pause_f: 44,
    hurtbox: F([16, 34]),
    heart: F([2, -22]),                // the coral heart the petals fly from, from the feet centre
    light: F({ radius: 30, intensity: 0.45, z: 12 }),
  }),
});

export const NARAKA_TYPES = F(Object.keys(NARAKA_DATA));
