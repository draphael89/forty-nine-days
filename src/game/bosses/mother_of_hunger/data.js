// Mother of Hunger (realm I boss, day 16): numbers. Owner: PRETA BOSS builder (R5). DOM-free.
//
// MOTHER_DATA mirrors docs/design/DESIGN_LOCK.json `bosses.mother_of_hunger` field by field (the JSON
// wins). tools/checks/preta_boss.mjs `mother-data-matches-lock` diffs it against the JSON and
// `mother-verbs-match-lock` greps the lock's prose and WORLD_BIBLE §6.1 for every number in VERB
// (controls: a mutated copy must fail both). The browser cannot import JSON without a build step,
// which is why the numbers are mirrored.
//
// Numbers the lock does not give live in TUNING, each one the builder's, NOT LOCKED, no playtest verdict.
// ARENA is the room geometry the boss and src/game/rooms/preta/mothers_larder.js share.

import { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ } from '../../enemies/data.js';

export { telegraphTicks, TELEGRAPH_MIN_TICKS, HZ };

const F = Object.freeze;

export const MOTHER_DATA = F({
  realm: 'preta', day: 16, arena: 'mothers_larder', arena_tiles: F([40, 23]), camera: 'locked',
  size_px: F({ head: F([120, 100]), hands: F([64, 80]), belly: 'far-plane set piece, lit from inside' }),
  hp: 1800,
  phases: F([
    F({ hp_pct: F([100, 66]), attacks: F([
      F({ name: 'Hand Slam', telegraph_ms: 667, damage: 22, tell: "the hand's shadow grows on the floor" }),
      F({ name: 'Gulp Vortex', telegraph_ms: 500, damage: 0, effect: 'pulls 60 px/s for 90 f; every Joss mote swallowed heals her 1%', tell: 'mouth glows' }),
      F({ name: 'Coin Rain', telegraph_ms: 500, damage: 8, count: 12, tell: 'ceiling shimmer above each landing spot' }),
    ]) }),
    F({ hp_pct: F([66, 33]), attacks: F([
      F({ name: 'Bell Drop', telegraph_ms: 750, damage: 20, tell: 'bell shadow, then a ground wave: jump it' }),
      F({ name: 'Furnace Arc', telegraph_ms: 750, damage: 16, tell: 'belly glows wrath, embers sweep the room' }),
      F({ name: 'Gorge', telegraph_ms: 1000, damage: 0, effect: 'swallows a lantern; the room drops to the heart-light for 8 s' }),
    ]) }),
    F({ hp_pct: F([33, 0]), attacks: F([
      F({ name: 'Starving Bites', telegraph_ms: 500, damage: 24, tell: 'floor bulge where a jaw will rise' }),
      F({ name: 'Endless Gulp', telegraph_ms: 0, damage: 0, effect: 'constant pull 40 px/s' }),
    ]), counter: 'Let Go 50 Joss (or all you carry if less): she stops for 2 s and her hands slump (x1.5 damage)' }),
  ]),
  phase_transition_f: 90,
  defeat: 'a brass rooster (craving) flies out of her belly to the hub Wheel; she shrinks to a small preta that eats one offered grain and fades as light',
  drops: F({ merit: 40, beads: 1, incense: 1, first_kill_memory: true }),
});

/** Numbers read out of the lock's prose (effect / counter strings) and WORLD_BIBLE §6.1. Grepped by the check. */
export const VERB = F({
  gulp_pull_px_s: 60,       // "pulls 60 px/s for 90 f"
  gulp_pull_f: 90,
  gulp_heal_pct: 1,         // "every Joss mote swallowed heals her 1%"
  coin_count: 12,           // "count": 12 (also "Coin Rain: 12 coins")
  gorge_dark_s: 8,          // "the room drops to the heart-light for 8 s"
  endless_pull_px_s: 40,    // "constant pull 40 px/s"
  letgo_joss: 50,           // "Let Go 50 Joss"
  letgo_stop_s: 2,          // "she stops for 2 s"
  letgo_mult: 1.5,          // "(x1.5 damage)"
});

/** attack id -> [phase index, index in that phase's attacks] (names are the lock's) */
export const ATTACKS = F({
  hand_slam: F([0, 0]), gulp_vortex: F([0, 1]), coin_rain: F([0, 2]),
  bell_drop: F([1, 0]), furnace_arc: F([1, 1]), gorge: F([1, 2]),
  starving_bites: F([2, 0]), endless_gulp: F([2, 1]),
});
/** lock row of an attack id */
export const lockOf = (id) => { const [p, i] = ATTACKS[id]; return MOTHER_DATA.phases[p].attacks[i]; };
/** telegraph ticks of an attack (0.35 s floor; Endless Gulp is a passive pull with no wind-up and no hitbox) */
export const tgTicks = (id) => (id === 'endless_gulp' ? 0 : telegraphTicks(lockOf(id).telegraph_ms));

/** the sound ids (docs/contract-requests.md R5 AUDIO DIRECTOR): every telegraph sounds its own id on its first tick */
export const SFX = F({
  hand_slam: 'mother_hand_slam', gulp_vortex: 'mother_gulp', coin_rain: 'mother_coin_rain', bell_drop: 'mother_bell_drop',
  furnace_arc: 'mother_furnace_arc', gorge: 'mother_gorge', starving_bites: 'mother_bites', endless_gulp: 'mother_gulp',
  attack: 'mother_attack', hurt: 'mother_hurt', die: 'mother_die', tell: 'mother_tell', intro: 'boss_intro',
});

/**
 * Arena geometry in world px (40 x 23 tiles = 640 x 368). The camera is locked at y 8 (WORLD_BIBLE §5:
 * boss arenas are exactly 40 x 23, camera locked, never zoom). The floor top is row 19.
 */
export const ARENA = F({
  W: 640, H: 368, FLOOR: 304, CAM_Y: 8,
  X0: 16, X1: 624,                       // walkable span (the edge posts are 16 px)
  SHELF_Y: 208, SHELF_L: F([0, 112]), SHELF_R: F([528, 640]),   // the two skull-shelf one-ways (row 13)
  BELLY: F({ cx: 320, x0: 132, x1: 508, top: 62, base: 304 }),   // the far set piece (back plane)
  BELL: F({ x: 320, chainTop: 0, y: 92, w: 44, h: 44 }),           // the offering bell: its top hangs at y 92
  LANTERNS: F([F([88, 116]), F([196, 96]), F([444, 96]), F([552, 116])]), // the four big offering lanterns she can gorge (x, y)
  GRATE: F({ x: 228, w: 64 }),                                    // the street grate whose cold ray lands left of centre
});

/** entity ids (kept below the enemy system's 1024 and above the player / kit targets; attackId = id * 64 + seq) */
export const IDS = F({ head: 960, handL: 961, handR: 962, coins: 963, embers: 964, jaws: 965, wave: 966, bell: 967, body: 968 });

/**
 * Builder tuning: NOT LOCKED, no playtest verdict. Ticks unless named otherwise.
 */
export const TUNING = F({
  intro_f: 120,                         // the room wakes: belly brightens, head and hands rise into place (invulnerable)
  // hurtboxes inside the art boxes [dx, dy, w, h] (the head box: face and jaw, not the hair)
  head_box: F([18, 22, 84, 66]), hand_box: F([12, 20, 40, 56]),
  hand_dmg_mult: 0.6,                   // a hand is not her: glancing hits
  // stagger rule: damage taken within `window_f` of the last hit fills poise; at `poise` she staggers for
  // `stagger_f` (the head drops to the floor, x`stagger_mult`), then cannot stagger again for `immune_f`
  stagger: F({ poise: 110, window_f: 150, stagger_f: 110, stagger_mult: 1.25, immune_f: 420 }),
  // attack picker: phase openings (scripted), then weighted draws; a repeat is never drawn three times running
  opening: F([F(['hand_slam', 'coin_rain', 'gulp_vortex']), F(['bell_drop', 'furnace_arc', 'gorge']), F(['starving_bites', 'hand_slam', 'starving_bites'])]),
  weights: F({ hand_slam: 5, gulp_vortex: 3, coin_rain: 3, bell_drop: 4, furnace_arc: 4, gorge: 1, starving_bites: 6 }),
  // P2 / P3 keep drawing P1's hand slam (the bible's phases add attacks; they do not remove the hands)
  pool: F([F(['hand_slam', 'gulp_vortex', 'coin_rain']), F(['bell_drop', 'furnace_arc', 'gorge', 'hand_slam', 'coin_rain']), F(['starving_bites', 'hand_slam', 'bell_drop'])]),
  gap_f: F([46, 36, 28]),               // idle beat between attacks per phase (her hunger quickens)
  gorge_cooldown_f: 1500,
  lock_frac: 0.7,                       // aim freezes for the last 30% of a wind-up
  // Hand Slam
  slam: F({ rise_f: 14, drop_f: 7, planted_f: 40, return_f: 26, above_px: 132, shadow_min: 10, shadow_max: 58, box: F([8, 44, 48, 36]) }),
  // Gulp Vortex: the head drops to the floor on one side, the mouth is a sink at its lips
  gulp: F({ sink_f: 20, hold_f: 24, swallow_px: 14, mote_speed_mult: 1.6 }),
  // Coin Rain: landing spots spread across the floor, a third of them near the hero
  coins: F({ gap_f: 3, fall_px_s: 260, gravity: 700, mote_life_f: 420, mote_joss: 1, min_dx: 22, box: 6 }),
  // Bell Drop: a hand lifts the bell over the hero, it falls, a ground wave runs both ways
  bell: F({ carry_f: 26, drop_f: 9, lie_f: 40, wave_px_s: 190, wave_h: 12, wave_w: 14, return_f: 30 }),
  // Furnace Arc: embers arc out of the belly and land in a sweep from the far side to the near side
  arc: F({ n: 7, gap_f: 7, flight_f: 34, burn_f: 26, box: F([12, 10]) }),
  // Gorge: the head goes to a lantern and swallows it; heart-light only for gorge_dark_s
  gorge: F({ reach_f: 30, swallow_f: 24, dark_light_k: 0.06, dark_ambient_k: 0.35 }),
  // Starving Bites: three jaws in a row, each under the hero when its wind-up starts
  bites: F({ n: 3, gap_f: 22, rise_f: 6, open_f: 16, sink_f: 12, box: F([36, 44]) }),
  starving_light_k: 0.3, starving_ambient_k: 0.55,   // P3: the room drops to lamplight
  recover_f: F({ hand_slam: 30, gulp_vortex: 34, coin_rain: 30, bell_drop: 40, furnace_arc: 34, gorge: 30, starving_bites: 34 }),
  // the defeat sequence (DESIGN_LOCK defeat): ticks from the killing blow
  defeat: F({ burst_f: 70, rooster_f: 70, shrink_f: 150, preta_f: 200, grain_f: 250, eat_f: 300, fade_f: 380, end_f: 440 }),
  breath_f: 200,                        // one breath of the belly light (P1); P2 x0.75, P3 x0.55
});
