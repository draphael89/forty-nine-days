// Hub station numbers: Wen's Lamps, the Twelve Links, Tsel's Vows, Bo's keepsakes, Kaal's weapons and masks,
// the NPC rules. Owner: HUB STATIONS (R5). DOM-free.
//
// LOCK mirrors docs/design/DESIGN_LOCK.json (`meta_upgrades`, `meta_rules`, `vows`, `vow_rules`, `keepsakes`,
// `npcs`, `npc_rules`, `currencies`, weapon unlocks, `masks`) field by field: the JSON wins.
// tools/checks/hub.mjs `stations-data-match-lock` diffs this module against the JSON (control: a mutated copy
// must fail). The browser cannot import JSON without a build step, which is why the numbers are mirrored.
//
// Numbers the lock does not give live in HUB_TUNING, each marked NOT LOCKED (the builder's, no playtest verdict).

const F = Object.freeze;

/** DESIGN_LOCK meta_upgrades with station 'wen_lamps', in lock order (that order is also the niche order). */
export const LAMPS = F([
  F({ id: 'steady_flame', name: 'Steady Flame', per_rank: '+10 max HP', ranks: 5, cost_merit: F([20, 40, 80, 120, 160]) }),
  F({ id: 'second_breath', name: 'Second Breath', per_rank: '+1 Bardo Breath per run', ranks: 2, cost_merit: F([120, 240]) }),
  F({ id: 'swift_wick', name: 'Swift Wick', per_rank: '+1 air dash', ranks: 1, cost_merit: F([150]) }),
  F({ id: 'fortune', name: 'Fortune', per_rank: '+25 starting Joss', ranks: 4, cost_merit: F([20, 40, 60, 80]) }),
  F({ id: 'clear_sight', name: 'Clear Sight', per_rank: '+1 boon reroll per run', ranks: 3, cost_merit: F([60, 120, 180]) }),
  F({ id: 'resolve', name: 'Resolve', per_rank: '+5% damage while above 80% HP', ranks: 4, cost_merit: F([30, 60, 90, 120]) }),
  F({ id: 'long_wick', name: 'Long Wick', per_rank: '+15% heart-light radius', ranks: 2, cost_merit: F([60, 120]) }),
  F({ id: 'kinship', name: 'Kinship', per_rank: 'the Echo returns +25% more', ranks: 2, cost_merit: F([50, 100]) }),
]);

/** DESIGN_LOCK meta_upgrades with station 'rim_walk' (the Twelve Links), in rim order. */
export const LINKS = F([
  F({ id: 'link_01_ignorance', name: 'Ignorance', image: 'a blind person', effect: 'Stillness reveal radius and speed +50%', cost: F({ beads: 1, merit: 40 }) }),
  F({ id: 'link_02_formations', name: 'Formations', image: 'a potter', effect: 'Kaal can forge Aspects', cost: F({ beads: 1, merit: 60 }) }),
  F({ id: 'link_03_consciousness', name: 'Consciousness', image: 'a monkey in a tree', effect: 'Mask of the Monkey joins the pool', cost: F({ beads: 1, merit: 80 }) }),
  F({ id: 'link_04_name_and_form', name: 'Name and Form', image: 'people in a boat', effect: '+20 max HP', cost: F({ beads: 1, merit: 100 }) }),
  F({ id: 'link_05_six_senses', name: 'Six Senses', image: 'a house with six windows', effect: 'door lights also show the room after next', cost: F({ beads: 1, merit: 130 }) }),
  F({ id: 'link_06_contact', name: 'Contact', image: 'an embracing couple', effect: 'Union boons can be offered', cost: F({ beads: 1, merit: 160 }) }),
  F({ id: 'link_07_feeling', name: 'Feeling', image: 'an arrow in the eye', effect: '+4 f hurt i-frames; Fading converts 90% instead of 80%', cost: F({ beads: 1, merit: 200 }) }),
  F({ id: 'link_08_craving', name: 'Craving', image: 'a drinker', effect: 'Let Go refunds 20% as Merit; mirages flicker visibly at 96 px', cost: F({ beads: 1, merit: 240 }) }),
  F({ id: 'link_09_grasping', name: 'Grasping', image: 'a fruit-picker', effect: 'Mask Halls offer 2 masks to choose from', cost: F({ beads: 1, merit: 280 }) }),
  F({ id: 'link_10_becoming', name: 'Becoming', image: 'a pregnant woman', effect: '+1 Bardo Breath per run', cost: F({ beads: 1, merit: 320 }) }),
  F({ id: 'link_11_birth', name: 'Birth', image: 'a birth', effect: 'start each run with a random Common boon', cost: F({ beads: 1, merit: 360 }) }),
  F({ id: 'link_12_old_age_and_death', name: 'Old Age and Death', image: 'a corpse being carried', effect: "the twelfth memory (the soul's name); unlocks the true ending's Stillness hold", cost: F({ beads: 1, merit: 400 }) }),
]);

/** DESIGN_LOCK meta_rules */
export const META_RULES = F({ lamps_relight: true, each_lamp_rank_lights_a_hub_niche: true, each_link_lights_its_alcove_and_returns_one_memory: true });

/** DESIGN_LOCK vows (Tsel's wagers), in lock order. */
export const VOWS = F([
  F({ id: 'hunger', name: 'Hunger', effect: 'enemy HP +15% per rank', ranks: 3, weight_per_rank: 1 }),
  F({ id: 'haste', name: 'Haste', effect: 'enemy attack speed +10% per rank', ranks: 2, weight_per_rank: 1 }),
  F({ id: 'many', name: 'Many', effect: '+1 enemy per wave per rank', ranks: 2, weight_per_rank: 2 }),
  F({ id: 'darkness', name: 'Darkness', effect: 'every light radius -25%, the heart-light included', ranks: 1, weight_per_rank: 2 }),
  F({ id: 'sharp_lines', name: 'Sharp Lines', effect: 'telegraphs 15% shorter', ranks: 2, weight_per_rank: 2 }),
  F({ id: 'thin_throat', name: 'Thin Throat', effect: 'Joss income -20% per rank', ranks: 2, weight_per_rank: 1 }),
  F({ id: 'no_breath', name: 'No Breath', effect: 'no Bardo Breath', ranks: 1, weight_per_rank: 2 }),
  F({ id: 'pull', name: 'Pull', effect: 'start each run with 5 Pull', ranks: 1, weight_per_rank: 1 }),
  F({ id: 'haunted', name: 'Haunted', effect: 'an Echo waits in every realm', ranks: 1, weight_per_rank: 1 }),
  F({ id: 'judged', name: 'Judged', effect: 'each boss gains one extra move', ranks: 1, weight_per_rank: 3 }),
]);
/** DESIGN_LOCK vow_rules */
export const VOW_RULES = F({ station: "Tsel's boat", unlock: 'after the first clear', max_weight: 24, reward: 'first clear at a new highest Weight pays 20 x Weight Merit' });
/** read out of VOW_RULES.reward (the check greps the prose) */
export const VOW_MERIT_PER_WEIGHT = 20;

/** DESIGN_LOCK keepsakes (Bo's shelf), in shelf order: each gift unlocks the next one. */
export const KEEPSAKES = F([
  F({ id: 'cracked_bowl', name: 'Cracked Bowl', effect: '+25 max HP' }),
  F({ id: 'paper_boat', name: 'Paper Boat', effect: 'the Light Shrine in each realm offers Rare or better' }),
  F({ id: 'salt_knot', name: 'Salt Knot', effect: 'heal 50% on entering a boss arena' }),
  F({ id: 'red_thread', name: 'Red Thread', effect: 'the first boon offer is from Fire' }),
  F({ id: 'green_pebble', name: 'Green Pebble', effect: 'the first boon offer is from Water' }),
  F({ id: 'white_feather', name: 'White Feather', effect: 'the first boon offer is from Wind' }),
  F({ id: 'blue_bead', name: 'Blue Bead', effect: 'the first boon offer is from Sky' }),
  F({ id: 'yellow_clay', name: 'Yellow Clay', effect: 'the first boon offer is from Earth' }),
  F({ id: 'bos_counting_stone', name: "Bo's Counting Stone", effect: '+1 Joss per kill' }),
  F({ id: 'wen_wick_end', name: "Wen's Wick-End", effect: '+30% heart-light radius; Lantern Moths prefer the hero' }),
]);

/** DESIGN_LOCK npcs (the five stations) */
export const NPCS = F([
  F({ id: 'wen', name: 'Wen the Lampwright', station: 'lamp_cloister', size_px: F([18, 30]), arc_memory: 'link_01_ignorance' }),
  F({ id: 'kaal', name: 'Kaal the Smith', station: 'smithy_under_stair', size_px: F([40, 56]), arc_memory: 'link_02_formations' }),
  F({ id: 'tsel', name: 'Tsel the Ferryman', station: 'wheel_court', size_px: F([20, 38]), arc_memory: 'link_04_name_and_form' }),
  F({ id: 'bo', name: 'Bo, the Counting Child', station: 'shore_of_waking', size_px: F([14, 20]), arc_memory: 'link_11_birth' }),
  F({ id: 'yid', name: 'Yid, the Mirror', station: 'shore_of_waking', size_px: F([48, 64]), kind: 'station' }),
]);
/** DESIGN_LOCK npc_rules */
export const NPC_RULES = F({ relationship_max: 10, gift: '1 Incense = +1 relationship (one gift per NPC per run)', bead_at: F([5, 10]) });
/** the four that take gifts (Yid is a station, not a person: no relationship in the lock or in save.js) */
export const GIFTABLE = F(['wen', 'kaal', 'tsel', 'bo']);

/** DESIGN_LOCK weapons: Kaal's rack (unlock costs; the Kite-Line is 'cut-first' and not offered) */
export const WEAPONS = F([
  F({ id: 'ferry_pole', name: 'Ferry Pole', default: true, aspects: F(['of the Ford (vault twice)', 'of the Drowned (finisher pulls enemies 32 px)', 'of the Fare (kills drop +1 Joss)']) }),
  F({ id: 'sickle_moons', name: 'Twin Sickle-Moons', unlock: F({ beads: 1, merit: 100 }), aspects: F(['of the Waxing (+1 hit per string)', 'of the New Moon (crescents Mark)', 'of the Tide (throw returns to the hero\'s position)']) }),
  F({ id: 'millstone', name: 'Millstone', unlock: F({ beads: 1, merit: 150 }), aspects: F(['of the Quern (slam adds 2 Weight)', 'of the Mill-Race (second hit launches)', 'of Patience (charged hits +50% after 0.5 s still)']) }),
]);

/** DESIGN_LOCK masks + what unlocks each (the lock's `unlock` strings, mapped to a test below) */
export const MASKS = F([
  F({ id: 'ox', name: 'Mask of the Ox', unlock: 'default' }),
  F({ id: 'lamp', name: 'Mask of the Lamp-Bearer', unlock: 'default' }),
  F({ id: 'monkey', name: 'Mask of the Monkey', unlock: 'Link 3' }),
  F({ id: 'hawk', name: 'Mask of the Hawk', unlock: 'first Divided Coil kill' }),
  F({ id: 'lotus', name: 'Mask of the Closed Lotus', unlock: 'reach the Gilded Wilt' }),
  F({ id: 'fisher', name: 'Mask of the Fisher', unlock: 'Tsel relationship 5' }),
]);
/** save flags the mask unlocks read (set by the run / boss code that sees the event; see contract notes) */
export const MASK_FLAGS = F({ hawk: 'coil_killed', lotus: 'reached_deva' });

/**
 * Builder numbers. NOT LOCKED: none has a DESIGN_LOCK source or a playtest verdict.
 * - aspect_merit: what Kaal charges to forge an Aspect (the lock says Merit pays "Kaal's weapons and Aspects"
 *   and gives no number). Rank 1-3 of a weapon's aspects, in order.
 * - ledger_max: run ledger rows Yid keeps.
 */
export const HUB_TUNING = F({ aspect_merit: F([60, 120, 180]), ledger_max: 12, lamps_at_start: 7, niches: 49 });

/** Every lamp rank in niche order: niche k (k >= 7) burns when the k-7-th rank in this list is bought. */
export const LAMP_RANKS_TOTAL = LAMPS.reduce((n, l) => n + l.ranks, 0);
