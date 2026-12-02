// Moha, the Sleeping Sovereign (day 48): numbers. Owner: DEVA enemy + boss builder (R5). DOM-free.
//
// MOHA_DATA mirrors docs/design/DESIGN_LOCK.json `bosses.moha_sleeping_sovereign` field by field (the
// JSON wins); tools/checks/deva_foes.mjs `moha-data-matches-lock` diffs it against the JSON and
// `moha-verbs-match-lock` greps the JSON's prose for every number in MOHA_VERB (controls: a mutated
// copy must fail both). Numbers the lock does not give live in MOHA_TUNING, each NOT LOCKED: the
// builder's, no playtest verdict.

import { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ } from '../../enemies/data.js';
export { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ };

const F = Object.freeze;
const A = (name, telegraph_ms, damage, extra = {}) => F({ name, telegraph_ms, damage, ...extra });

export const MOHA_DATA = F({
  realm: 'deva', day: 48, arena: 'throne_of_sweet_sleep', arena_tiles: F([40, 23]), camera: 'locked',
  size_px: F({ seated: F([96, 160]), standing_boar: F([120, 96]) }),
  hp: 3800,
  phases: F([
    F({ hp_pct: F([100, 66]), attacks: F([A('Dreams', 1000, 0), A('Snore', 667, 0), A('Golden Orb', 500, 14)]) }),
    F({ hp_pct: F([66, 33]), attacks: F([A('Waking Charge', 750, 28)]) }),
    F({ hp_pct: F([33, 0]), attacks: F([A('Hunt', 333, 30)]) }),
  ]),
  phase_transition_f: 90,
  drops: F({ merit: 80, beads: 1, incense: 1, first_kill_memory: true }),
});

/** Numbers read out of the lock's prose (effect / tell / rule strings). Grepped by the check. */
export const MOHA_VERB = F({
  dreams: 3,                 // "3 translucent dream-copies of earlier enemies"
  dream_pct: 6,              // "each dream killed deals 6% of his max HP"
  snore_drowsy: 40,          // "+40 drowsiness unless in Stillness"
  sunset_s: 60,              // "key light lerps gold to lilac over 60 s"
  sunset_f: 3600,
  still_heart_pct: 30,       // "Stillness dims the heart-light to 30% radius"
  still_mult: 2,             // "hits from Stillness deal x2"
});

/** attack keys, in lock order per phase */
export const ATTACKS = F([F(['dreams', 'snore', 'orb']), F(['charge']), F(['hunt'])]);
/** lock name -> key */
export const KEY_OF = F({ 'Dreams': 'dreams', 'Snore': 'snore', 'Golden Orb': 'orb', 'Waking Charge': 'charge', 'Hunt': 'hunt' });

/** the attack row (name, telegraph_ms, damage) for a key */
export function attackRow(key) {
  for (const ph of MOHA_DATA.phases) for (const a of ph.attacks) if (KEY_OF[a.name] === key) return a;
  throw new Error(`moha: no attack '${key}'`);
}

/** hp thresholds: phase 2 starts at 66 %, phase 3 at 33 % */
export const HP_P2 = Math.round(MOHA_DATA.hp * MOHA_DATA.phases[1].hp_pct[0] / 100);
export const HP_P3 = Math.round(MOHA_DATA.hp * MOHA_DATA.phases[2].hp_pct[0] / 100);

/**
 * The arena in world px (arena.js builds its tiles from the same numbers). 40 x 23 tiles = 640 x 368.
 * The floor's top is row 18; the dais is three one-way steps under the throne; a one-way marble ledge
 * at row 14 on each side (above the Waking Charge's tusks: the dodge).
 */
export const ARENA = F({
  W: 640, H: 368, FLOOR: 288,
  THRONE_X: 420,                      // throne centre (S1-throne_game: the throne spans x 372-468)
  // dais steps (one-way): [x0, x1, top y]; it rises from the left, the right side is a sheer marble block
  DAIS: F([F([288, 544, 272]), F([304, 544, 256]), F([320, 544, 240])]),
  SEAT_Y: 240,                        // the seated king's feet line (the dais top)
  LEDGES: F([F([0, 80, 208]), F([560, 640, 208])]),                      // [x0, x1, top y] one-way marble ledges (the charge's dodge)
  LAMPS: F([110, 152, 512, 553]),     // halo lamps on stands (x of each pole)
  WALL_L: 16, WALL_R: 624,            // the charge stops here
  SPAWN: F([72, 288]),
  BOAR_LAND: F([300, 288]),           // where the boar lands when it leaves the throne
  SUN: F([406, 146, 84]),             // the low sun behind the throne: centre x, y, radius
  WATER_Y: 336,                       // the sky-pool strip below the floor's front face
});

/** Builder tuning. NOT LOCKED: none of these has a DESIGN_LOCK source or a playtest verdict. Ticks unless named. */
export const MOHA_TUNING = F({
  intro_f: 120,                       // the king sleeps; the bar fills; nothing attacks
  shift_f: MOHA_DATA.phase_transition_f,
  // the stagger rule: this much damage inside the window stops him; then he cannot be staggered for a while
  poise: 320, poise_window_f: 180, stagger_f: 96, stagger_immune_f: 300, stagger_mult: 1.25,
  // weighted picker (no attack three times running), with a scripted opening per phase
  weights: F({ dreams: 2, snore: 3, orb: 4, charge: 1, hunt: 1 }),
  opening: F([F(['orb', 'snore', 'dreams']), F(['charge']), F(['hunt'])]),
  gap_f: F([70, 46, 30]),             // idle ticks between attacks per phase
  recover_f: F({ dreams: 70, snore: 50, orb: 40, charge: 60, hunt: 40 }),
  // P1
  orb: F({ speed: 46, r0: 3, r1: 12, grow_f: 200, life_f: 320, steer: 0.012, max: 3 }),
  snore: F({ exhale_f: 46, wave_px_s: 150, wave_h: 44, reach_px: 640 }),
  dream_types: F(['needle_neck', 'bone_broker', 'lantern_moth']),
  dream_spots: F([F([140, 288]), F([260, 288]), F([200, 220])]),
  // P2 / P3 (the boar)
  charge: F({ speed: 300, accel_f: 10, box: F([84, 56]), head: F([34, 58]), wall_stun_f: 40, trot_speed: 70 }),
  hunt: F({ speed: 330, overshoot_px: 56, max_f: 110, noise_vx: 40, still_grace_f: 30 }),
  // light
  halo: F({ radius: 70, intensity: 0.9 }),
  dark: F({ ambient: F([0.05, 0.045, 0.08]) }),
  // defeat sequence (WORLD_BIBLE §6.3: he sighs and shrinks to a sleeping piglet of light; the pig goes to the hub Wheel)
  defeat: F({ sigh_f: 50, shrink_f: 70, sleep_f: 70, rise_f: 150 }),
});

/** entity ids (the enemy system starts at 1024; the Knot uses 4096..4120) */
export const ID = F({ MOHA: 5200, ORB: 5210 });
export const BOSS_NAME = 'Moha, the Sleeping Sovereign';
