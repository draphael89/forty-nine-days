// The Divided Coil (realm II boss, day 32): numbers. Owner: NARAKA enemy + boss builder (R5). DOM-free.
//
// COIL_DATA mirrors docs/design/DESIGN_LOCK.json `bosses.divided_coil` field by field (the JSON wins);
// tools/checks/naraka_foes.mjs `coil-data-matches-lock` diffs it against the JSON (control: a mutated copy must
// fail) and `coil-verbs-match-lock` greps the JSON's prose for every number in COIL_VERB. The browser cannot
// import JSON without a build step, which is why the numbers are mirrored.
//
// Everything in COIL_TUNING is NOT LOCKED: the builder's numbers, with no playtest verdict yet. The boss
// skeleton (scripted opening, weighted picker with no third repeat, a stagger after 10 hits, 90-tick phase
// changes, a boss light that changes by phase) follows the Emberwick content digest §4.5; no Emberwick code read.

import { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ } from '../../enemies/data.js';

export { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ };
const F = Object.freeze;

/** DESIGN_LOCK bosses.divided_coil (numbers and names; the prose strings are not mirrored). */
export const COIL_DATA = F({
  realm: 'naraka', day: 32, arena: 'coil_chamber', arena_tiles: F([40, 23]), camera: 'locked',
  size_px: F({ head: F([40, 32]), body_length: 320, segment: 16 }),
  hp: 2800,
  phases: F([
    F({ hp_pct: F([100, 66]), attacks: F([F({ name: 'Breach Strike', telegraph_ms: 400, damage: 24 }), F({ name: 'Tail Sweep', telegraph_ms: 600, damage: 20 })]) }),
    F({ hp_pct: F([66, 33]), attacks: F([F({ name: 'Grudge', telegraph_ms: 1000, damage: 16 }), F({ name: 'Ice Spit', telegraph_ms: 400, damage: 10, count: 5 })]) }),
    F({ hp_pct: F([33, 0]), attacks: F([F({ name: 'Bite Its Own Tail', telegraph_ms: 667, damage: 26 }), F({ name: 'Shed Skin', telegraph_ms: 1000, damage: 0 })]) }),
  ]),
  phase_transition_f: 90,
  drops: F({ merit: 60, beads: 1, incense: 1, first_kill_memory: true }),
});

/** Numbers read out of the lock's prose (tell / effect / rule / arena_note strings). Grepped by the check. */
export const COIL_VERB = F({
  burn_ground_s: 3,          // "a hot-side strike leaves burning ground 3 s"
  grudge_window_s: 10,       // "every hit you landed in the last 10 s is replayed as a black line"
  walls_close_tiles: 2,      // "the walls close in 2 tiles"
  ire_reattach: 50,          // "broken scale segments re-attach if the hero's Ire is 50+"
  dash_window_f: 12,         // "pass through its centre in a 12 f dash window"
  shed_delay_ms: 1000,       // "the hollow skin repeats every attack 1000 ms later"
});

/** move id -> the lock's attack name (the picker, the info rows and the check speak these ids) */
export const MOVE_NAMES = F({ breach: 'Breach Strike', sweep: 'Tail Sweep', grudge: 'Grudge', spit: 'Ice Spit', bite: 'Bite Its Own Tail', shed: 'Shed Skin' });
/** move id -> [phase index, attack index] in COIL_DATA.phases */
export const MOVE_SRC = F({ breach: F([0, 0]), sweep: F([0, 1]), grudge: F([1, 0]), spit: F([1, 1]), bite: F([2, 0]), shed: F([2, 1]) });
export const lockAttack = (id) => COIL_DATA.phases[MOVE_SRC[id][0]].attacks[MOVE_SRC[id][1]];

/**
 * The arena in world px (arena.js builds its tiles from the same numbers). 40 x 23 tiles = 640 x 368.
 * The coil swims in the ice wall band (WALL_Y0..WALL_Y1) behind the play layer and breaks out of it.
 */
export const ARENA = F({
  W: 640, H: 368, FLOOR: 304, MID: 320,
  /** the ledges (one-way, row 13): [x0, x1) and their top y; a brazier stands on each */
  LEDGES: F([F([32, 144]), F([496, 608])]), LEDGE_Y: 208,
  BRAZIERS: F([F([88, 208]), F([552, 208])]),
  /** inner faces of the side walls (col 1 and col 38 are solid) and where they stand after phase 2 closes them */
  WALL_L: 16, WALL_R: 624, CLOSE_L: 48, CLOSE_R: 592,
  /** the ice band the body moves in, and the line the head breaks out of */
  WALL_Y0: 64, WALL_Y1: 262, BREACH_Y: 176,
  /** where the ice walls stand (x): the coil swims here and breaks out of here; the hot half has none */
  ICE_X0: 290, ICE_X1: 610, SWIM_X: 450, SWIM_W: 150,
});

/** NOT LOCKED: the builder's numbers (ticks unless named), no playtest verdict. */
export const COIL_TUNING = F({
  /** first entity in the room: walk-in grace before the opening move (the intro) */
  intro_f: 150,
  /** gap between moves by phase (digest: the gap shrinks every phase) */
  gap_f: F([62, 50, 38]),
  /** the picker: scripted opening per phase, weights, a forced cadence move in phase 3 */
  opening: F([F(['breach', 'sweep']), F(['grudge', 'spit']), F(['shed', 'bite'])]),
  weights: F([
    F({ breach: 60, sweep: 40 }),
    F({ breach: 30, sweep: 20, grudge: 22, spit: 34 }),
    F({ breach: 30, sweep: 20, grudge: 16, spit: 34 }),            // the ring comes only on its cadence (bite_every)
  ]),
  bite_every: 4,             // phase 3: the ring every 4th move
  /** stagger (digest §4.5): 10 hits without one stun it for 1.5 s, head on the floor */
  stagger_hits: 10, stagger_f: 90, stagger_mult: 1.25,
  /** scale segments: every 4th hit on the head breaks one (+5 % damage each, at most 6); Ire 50+ re-attaches one per second */
  break_every: 4, broken_max: 6, broken_mult: 0.05, reattach_f: 60,
  /** Breach Strike */
  lunge_f: 10, embed_f: F([50, 40, 30]), retract_f: 14, lock_frac: 0.7,
  slick_f: 240, burn_tick_f: 30, burn_dmg: 6, zone_half: 34,
  /** Tail Sweep */
  sweep_f: 40, sweep_h: 14, sweep_w: 24,
  /** Grudge: at most 8 lines; with fewer than 2 remembered hits, lines through the hero make up the rest */
  grudge_max: 8, grudge_min: 2, grudge_cut_f: 5,
  /** Ice Spit: 5 shards in a fan */
  spit_speed: 230, spit_gravity: 240, spit_spread_deg: 26, spit_life_f: 80, spit_out_f: 40,
  /** Bite Its Own Tail: ring outer radius, band, rolling speed (px/s); the hole lets a 12 x 28 hero through for ~12 f */
  ring_r: 46, ring_band: 16, ring_speed: 200, ring_letgo_f: 24, ring_boxes: 16,
  /** Shed Skin: the skin repeats every move this many ticks later (1000 ms) */
  shed_after_f: 20,
  /** hurt boxes */
  head_box: F([30, 22]), tail_box: F([22, 14]),
  /** swimming behind the ice */
  swim_speed: 2.4,           // px per tick toward the swim target
  steer_speed: 7,            // px per tick toward a breach point during a tell
  /** defeat: lets go of the tail and uncoils into a line of light, then the small snake leaves */
  uncoil_f: 90, pale_f: 100, snake_f: 90,
  /** the boss light (molten eye) radius by phase: the foundry burns brighter as it gets angrier */
  light_r: F([56, 80, 104]),
  /** phase change: hitstop / trauma (digest: hitstop 12, trauma 0.7) */
  phase_stop: 12, phase_trauma: 0.7, kill_stop: 20,
});
