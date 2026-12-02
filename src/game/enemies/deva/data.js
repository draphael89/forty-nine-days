// Enemy numbers for realm III (the Gilded Wilt). Owner: DEVA enemy + boss builder (R5). DOM-free.
//
// Every number in DEVA_DATA is COPIED from docs/design/DESIGN_LOCK.json (`enemies.*` with realm 'deva');
// the JSON wins. tools/checks/deva_foes.mjs `deva-data-matches-lock` diffs this module against the JSON
// field by field (control: a mutated copy must fail). The browser cannot import JSON without a build
// step, which is why the numbers are mirrored (same rule as ../data.js for realm I).
//
// DEVA_VERB holds the numbers read out of the DESIGN_LOCK prose (verb / telegraph / weakness strings);
// the check greps the JSON strings for each. Numbers the lock does not give live in DEVA_TUNING: they
// are the builder's, NOT LOCKED, with no playtest verdict yet.

const F = Object.freeze;

/** DESIGN_LOCK `enemies` (realm deva). Keys and values mirror the JSON exactly. */
export const DEVA_DATA = F({
  gilded_sentinel: F({
    realm: 'deva', size_px: F([40, 56]), hp: 200, damage: 20, speed: 35, poise: 100,
    telegraph_ms: 333,
  }),
  halo_singer: F({
    realm: 'deva', size_px: F([24, 28]), hp: 70, damage: 12, speed: 40, poise: 0, flyer: true,
    telegraph_ms: 600,
  }),
  garland_swarm: F({
    realm: 'deva', size_px: F([40, 24]), hp: 60, damage: 4, speed: 60, poise: 0, count: 12,
    telegraph_ms: 300,
  }),
});

/** Numbers from the DESIGN_LOCK verb / telegraph / ai / weakness strings (grepped by the check). */
export const DEVA_VERB = F({
  gilded_sentinel: F({
    counter_damage: 20,      // "counters frontal hits with a 20-damage slash"
    glint_f: 6,              // "a 6 f halo glint"
    guard_f: 50,             // "then the guard is held 50 f"
    recover_f: 30,           // "in its 30 f recovery after a counter"
    peel_pct: 50,            // "below 50% HP its gold has peeled"
    peel_mult: 1.5,          // "and it takes x1.5"
  }),
  halo_singer: F({
    ring_px_f: 2,            // "an expanding ring (2 px/f)"
    ring_outline_px: 1,      // "a 1 px wrath ring outline grows while the halo is raised"
    hover_px: 160,           // "hovers 160 px away"
  }),
  garland_swarm: F({
    drowsy: 20,              // "contact adds 20 drowsiness"
    scatter_s: 2,            // "scatters it for 2 s"
    scatter_f: 120,
    scatter_kills: 3,        // "and kills 3 flowers"
    burn_mult: 2,            // "Burn deals x2"
  }),
});

/**
 * Builder tuning (NOT LOCKED: no DESIGN_LOCK source, no playtest verdict). Ticks unless named otherwise.
 * The fields the shared Enemy class reads (weight, kind, hurtbox, sense_px, lock_frac ...) keep the
 * names ../data.js TUNING uses.
 */
export const DEVA_TUNING = F({
  gilded_sentinel: F({
    weight: 'H', kind: 'melee', sense_px: 220, sense_dy: 60, lose_px: 320,
    lock_frac: 0.6,
    patrol_speed_frac: 0.6, turn_pause_f: 40,
    guard_range_px: 64,          // it raises the guard when the hero is this close (in front)
    counter_wind_f: 10,          // at least this long between the parried blow and the slash
    slash_f: 7,                  // active ticks of the sweeping slash
    slash_reach: 50, slash_h: 34, slash_y: 40,   // hitbox: from the body front out to reach px, top slash_y above the feet
    swing_f: 14,                 // the slash when no blow was parried (guard ran out with the hero in reach)
    cooldown_f: 50, turn_delay_f: 22,
    block_push: 30, block_stop_f: 2,
    hurtbox: F([22, 52]),
    halo: F([-3, -58]),          // the crest-ring glint, from the feet centre (facing right)
  }),
  halo_singer: F({
    weight: 'L', kind: 'ranged', sense_px: 280, sense_dy: 200, lose_px: 380,
    lock_frac: 1.0,              // the ring's gap is fixed when it leaves the halo
    hover_above_px: 54, hover_amp_px: 4, hover_period_f: 120, band_px: 20,
    gap_deg: 64,                 // the ring's open arc, centred on the singer's facing ...
    gap_tilt_deg: -24,           // ... tilted this far above level (screen y down: negative = up)
    ring_w: 3, ring_life_px: 420, // ring thickness px; a ring dies at this radius
    recover_f: 40, cooldown_f: 70,   // a new ring every ~1.9 s while one is still out: rings stack
    grounded_f: 90,              // a plunge Grounds it (DESIGN_LOCK status_effects.weight.grounded flyers)
    hurtbox: F([14, 22]),
    hoop: F([7, -2]),            // the hoop centre from the body centre (facing right)
  }),
  garland_swarm: F({
    weight: 'L', kind: 'melee', flyer: true, sense_px: 230, sense_dy: 120, lose_px: 360,
    lock_frac: 0.8,
    drift_amp_px: 6, drift_period_f: 150,
    lull_speed: 130,             // px/s of the lunge after the petals turn
    lull_f: 34, recover_f: 36, cooldown_f: 40,
    touch_gap_f: 30,             // a new Lull attack (and +20 drowsiness) at most this often while touching
    flower_r: 3,                 // contact radius of one flower
    hurtbox: F([36, 20]),
  }),
});

export const DEVA_TYPES = F(Object.keys(DEVA_DATA));
