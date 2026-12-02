// The Knot (day 49): numbers. Owner: HUB + FINALE builder (R5). DOM-free.
//
// KNOT_DATA mirrors docs/design/DESIGN_LOCK.json `bosses.the_knot` field by field (the JSON wins);
// tools/checks/finale.mjs `knot-data-matches-lock` diffs it against the JSON and `knot-verbs-match-lock`
// greps the JSON's prose for every number in VERB (controls: a mutated copy must fail both). The
// browser cannot import JSON without a build step, which is why the numbers are mirrored.
//
// Numbers the lock does not give live in TUNING, each marked NOT LOCKED: the builder's, no playtest verdict.

import { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ } from '../../enemies/data.js';

export { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ };

export const KNOT_DATA = Object.freeze({
  realm: 'wheel', day: 49, arena: 'hub_of_the_wheel', arena_tiles: Object.freeze([40, 23]), camera: 'locked',
  size_px: Object.freeze({ poison_forms: Object.freeze([56, 56]), ring_beast: Object.freeze([160, 160]) }),
  hp: 5400,
  phases: Object.freeze([
    Object.freeze({ hp_pct: Object.freeze([100, 66]), attacks: Object.freeze([Object.freeze({ name: 'Three Poisons', telegraph_ms: 500, damage: 18 })]) }),
    Object.freeze({ hp_pct: Object.freeze([66, 33]), attacks: Object.freeze([
      Object.freeze({ name: 'Spoke Slam', telegraph_ms: 500, damage: 26 }),
      Object.freeze({ name: 'The Pull', telegraph_ms: 1000, damage: 0 }),
      Object.freeze({ name: 'Mirror of Karma', telegraph_ms: 1000, damage: 0 }),
    ]) }),
    Object.freeze({ hp_pct: Object.freeze([33, 0]), attacks: Object.freeze([Object.freeze({ name: 'Unknotting', telegraph_ms: 0, damage: 0 })]) }),
  ]),
  drops: Object.freeze({ merit: 150, beads: 2, incense: 2 }),
});

/** Numbers read out of the lock's prose (arena_note, tell / effect strings, ending). Grepped by the check. */
export const VERB = Object.freeze({
  conveyor_px_s: 30,        // "the disc floor turns (conveyor 30 px/s)"
  doors: 6,                 // "six dull rebirth doors at its edge"
  speedup_pct: 10,          // "damaging one speeds the one behind it 10%"
  pull_px_s: 60,            // "one dull door brightens and pulls 60 px/s"
  pull_per_pull_pct: 3,     // "(+3% per Pull)"
  echoes: 2,                // "summons 2 Echoes"
  pig_still_s: 2,           // "Stillness 2 s beside the pig"
  rooster_letgo_s: 3,       // "hold Let Go 3 s beside the rooster"
  rooster_joss: 30,         // "(drops up to 30 Joss ...)"
  snake_calm_s: 5,          // "5 s without attacking with Ire at 0 beside the snake"
  p3_pull_px_s: 40,         // "all six doors pull 40 px/s"
  clear_light_f: 120,       // "full-screen #ffffff for 120 f"
  true_hold_f: 420,         // "hold Stillness 420 f pressing nothing else"
  links_for_true: 12,       // "all 12 Links cut"
});
/** D10: the Wheel has 6 spokes and a rim of 12 segments; the Spoke Slam uses 6 (the lock's "12 spokes" is overruled). */
export const SPOKES = 6;

/**
 * The arena in world px (rooms/wheel/hub_of_the_wheel.js builds its tiles from the same numbers).
 * 40 x 23 tiles = 640 x 368; the disc's top is row 19.
 */
export const ARENA = Object.freeze({
  W: 640, H: 368, FLOOR: 304, X0: 40, X1: 600,
  /** door centres (back plane), left to right; the cold beam falls between doors 3 and 4 */
  DOORS: Object.freeze([120, 200, 280, 360, 440, 520]), DOOR_W: 40, DOOR_H: 78,
  /** spoke-slam lanes [x0, x1): one per spoke, each under a door, the end lanes run to the walls */
  LANES: Object.freeze([[40, 160], [160, 240], [240, 320], [320, 400], [400, 480], [480, 600]].map((l) => Object.freeze(l))),
  /** where the spokes converge behind the beam (the Wheel's hub, above the frame's top third) */
  HUB_X: 320, HUB_Y: 44,
  /** ring-beast: centre x at rest, radius (160 px across), centre height above the floor (hover / at rest) */
  RING_X: 320, RING_R: 80, RING_HOVER: 90, RING_REST: 84,
});

/**
 * Builder tuning. NOT LOCKED: none of these has a DESIGN_LOCK source or a playtest verdict. Ticks unless named.
 */
export const TUNING = Object.freeze({
  intro_f: 90,                      // the three animals run in before anything may attack
  shift_f: 90,                      // phase change: invulnerable, hazards cleared (the Coil uses 90 too)
  // P1: the three run round the disc's rim: the front pass (on the floor, hittable, left to right) and the back pass
  lap_px: 1120, run_px_s: 84, speed_cap: 2.0, min_gap_u: 0.11, back_feet: 118,   // back pass: on the lamp ledge (art/wheel/arena.js L.LEDGE_Y)
  p1: Object.freeze({
    cooldown_f: 80, cooldown_jitter_f: 36, token_gap_f: 44, sense_ahead: Object.freeze([10, 120]), windup_speed: 0.2, lock_frac: 0.7,
    rooster: Object.freeze({ attack_f: 14, lunge_px_s: 300, recover_f: 30, box: Object.freeze([26, 40]), hit: Object.freeze([22, 18]), hit_y: 30, sfx: 'mother_tell' }),
    snake: Object.freeze({ attack_f: 12, reach_px: 60, recover_f: 36, box: Object.freeze([44, 22]), hit: Object.freeze([60, 12]), hit_y: 14, sfx: 'coil_tell' }),
    pig: Object.freeze({ attack_f: 26, lunge_px_s: 230, recover_f: 40, box: Object.freeze([44, 28]), hit: Object.freeze([40, 26]), hit_y: 26, sfx: 'moha_tell' }),
  }),
  poise: 150, poise_reset_f: 180, stagger_f: 60,            // the stagger rule: this much damage inside the window stops it
  flash_f: 8, kill_stop_f: 14,
  // P2
  p2: Object.freeze({
    idle_f: 70, recover_f: 50, drift_px_s: 18, drift_range: Object.freeze([220, 420]), hurt: Object.freeze([120, 44]),
    weights: Object.freeze({ slam: 5, pull: 3, mirror: 2 }), opening: Object.freeze(['slam', 'pull', 'mirror']),
    slam_gap_f: 14, slam_active_f: 6, slam_h: 56,
    pull_f: 240, capture_f: 40, capture_px: 12,
    rot_step_f: 18,                 // the ring turns one of its 12 painted steps every this many ticks
  }),
  // P3: the segments stand on the floor at the midpoints between doors (where the nearest-door pull changes side);
  // a soul answering a segment inside its zone is held by it (the doors' pull does not reach it there: builder ruling)
  p3: Object.freeze({ sweep_every_f: 300, first_sweep_f: 240, zone_px: 28, seg_x: Object.freeze({ rooster: 240, pig: 320, snake: 400 }), release_f: 60 }),
  // Echoes (Mirror of Karma): the soul's own swing, turned on it. Damage and frames from weapons.ferry_pole.combo hit 1.
  echo: Object.freeze({ hp: 60, speed: 64, reach: 40, damage: 10, enter_f: 30, windup_ms: 500, active_f: 3, recover_f: 44, cooldown_f: 50, box: Object.freeze([12, 28]) }),
  // the fallback Ire meter (used only when the hero's body carries no p.ire; DESIGN_LOCK run.realm_afflictions.naraka_ire)
  ire: Object.freeze({ per_hit_taken: 12, max: 100, decay_per_s: 10, decay_delay_f: 60, stillness_decay_per_s: 40 }),
  // ending
  unknot_f: 60, reflect_rise_f: 60, reflect_swing_f: 70, input_grace_f: 60, reflect_wait_f: 1800,
});

/** entity ids (the enemy system starts at 1024; the player and props stay below) */
export const ID = Object.freeze({ ROOSTER: 4096, SNAKE: 4097, PIG: 4098, RING: 4099, ECHO: 4100, SPOKE: 4110 });
export const KINDS = Object.freeze(['rooster', 'snake', 'pig']);
/** hp thresholds: phase 2 starts at 66%, phase 3 at 33% */
export const HP_P2 = Math.round(KNOT_DATA.hp * KNOT_DATA.phases[1].hp_pct[0] / 100);
export const HP_P3 = Math.round(KNOT_DATA.hp * KNOT_DATA.phases[2].hp_pct[0] / 100);
