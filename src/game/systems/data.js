// Systems data: a MIRROR of docs/design/DESIGN_LOCK.json (the browser cannot import JSON without a build step).
// GENERATED text, then kept by hand: every table below is deep-compared with its JSON section by
// tools/checks/systems.mjs `data-matches-design-lock` (control: one changed number must fail), so a design change
// that is not mirrored here turns the gate red. The JSON wins on numbers (D7). DOM-free. Owner: SYSTEMS (R5).
//
// Nothing here is behaviour. What each number DOES is in the module that reads it (status.js, boons.js, masks.js,
// afflictions.js, currencies.js, loadout.js, echo.js); numbers the lock gives only as prose are parsed out in those
// modules next to a comment quoting the prose, and the same check greps the JSON string for each of them.

const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };

/** export name -> DESIGN_LOCK path (the check walks this) */
export const DATA_SOURCE = Object.freeze({ STATUS: 'status_effects', BOONS: 'boons', BOON_RULES: 'boon_rules', MASKS: 'masks', SKILLS: 'skills', MASK_RULES: 'mask_rules', CURRENCIES: 'currencies', META_UPGRADES: 'meta_upgrades', META_RULES: 'meta_rules', VOWS: 'vows', VOW_RULES: 'vow_rules', KEEPSAKES: 'keepsakes', AFFLICTIONS: 'run.realm_afflictions', ECHO: 'run.echo', DOOR_LIGHTS: 'run.door_lights' });

/** DESIGN_LOCK `status_effects` */
export const STATUS = deepFreeze({
  burn: { light: 'fire', damage: 2, tick_f: 30, duration_f: 180, max_stacks: 5 },
  chill: { light: 'water', slow_pct_per_stack: 10, max_stacks: 5, frozen_f: 120, shatter_mult: 2.5, shatter_trigger: 'finisher, heavy, plunge or swap strike on a Frozen enemy' },
  resonance: { light: 'wind', per_hit: 1, chime_at: 6, chime_damage: 15, chime_targets: 3, chime_radius_px: 64 },
  mark: { light: 'sky', crit_chance_bonus: 0.5, jumps_on_death_radius_px: 128 },
  weight: { light: 'earth', poise_damage_bonus_per_stack: 0.25, max_stacks: 4, grounded: 'at 4 stacks flyers crash and are stunned 90 f, walkers are knocked down 60 f; then 240 f immunity' },
});

/** DESIGN_LOCK `boons` */
export const BOONS = deepFreeze([
  { id: 'kindling_strike', source: 'fire', slot: 'attack', rarity: ['common', 'rare', 'radiant'], effect: 'attacks apply Burn', numbers: { burn_stacks_per_hit: [1, 1, 2], burn_damage_mult: [1, 1.5, 2] } },
  { id: 'pyre_step', source: 'fire', slot: 'dash', rarity: ['common', 'rare', 'radiant'], effect: 'the dash leaves a fire trail for 120 f that applies Burn', numbers: { burn_per_half_s: [1, 2, 3] } },
  { id: 'ember_vault', source: 'fire', slot: 'special', rarity: ['common', 'rare', 'radiant'], effect: 'the weapon special applies Burn to everything it hits', numbers: { burn_stacks: [3, 4, 5] } },
  { id: 'lamp_oil', source: 'fire', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'an enemy that dies Burning explodes', numbers: { damage: [20, 30, 40], radius_px: 48 } },
  { id: 'frostbite_edge', source: 'water', slot: 'attack', rarity: ['common', 'rare', 'radiant'], effect: 'attacks apply Chill', numbers: { chill_per_hit: [1, 1, 2], frozen_f: [120, 150, 180] } },
  { id: 'hail_swap', source: 'water', slot: 'swap', rarity: ['common', 'rare', 'radiant'], effect: 'the swap strike Freezes what it hits', numbers: { frozen_f: [90, 120, 150] } },
  { id: 'rime_skin', source: 'water', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'when hit: Chill the attacker and take less damage briefly', numbers: { chill_on_attacker: [2, 3, 4], damage_reduction_pct: [20, 30, 40], duration_f: 120 } },
  { id: 'glacier_heart', source: 'water', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'Shatter deals more', numbers: { shatter_mult: [3.5, 4.25, 5] } },
  { id: 'temple_chime', source: 'wind', slot: 'attack', rarity: ['common', 'rare', 'radiant'], effect: 'hits add extra Resonance', numbers: { resonance_per_hit: [2, 2, 3], chime_damage_mult: [1, 1.5, 2] } },
  { id: 'flag_step', source: 'wind', slot: 'dash', rarity: ['common', 'rare', 'radiant'], effect: 'the first attack after a dash deals more and adds Resonance', numbers: { damage_bonus_pct: [50, 75, 100], resonance: 2 } },
  { id: 'ringing_vault', source: 'wind', slot: 'special', rarity: ['common', 'rare', 'radiant'], effect: 'the weapon special triggers a chime on everything it hits', numbers: { chime_damage: [15, 22, 30] } },
  { id: 'echo_toll', source: 'wind', slot: 'skill', rarity: ['common', 'rare', 'radiant'], effect: 'mask skills add Resonance to everything they hit', numbers: { resonance: [6, 6, 6], skill_damage_mult: [1, 1.25, 1.5] } },
  { id: 'open_sky', source: 'sky', slot: 'dash', rarity: ['common', 'rare', 'radiant'], effect: 'the dash damages and Marks everything passed through', numbers: { damage: [12, 18, 24] } },
  { id: 'empty_hand', source: 'sky', slot: 'attack', rarity: ['common', 'rare', 'radiant'], effect: 'every 4th hit Marks; crits deal more', numbers: { crit_mult: [2.5, 2.75, 3] } },
  { id: 'last_rites', source: 'sky', slot: 'special', rarity: ['common', 'rare', 'radiant'], effect: 'the special deals bonus damage to enemies below 30% HP', numbers: { damage_mult: [2, 2.5, 3] } },
  { id: 'vast_mind', source: 'sky', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'Ember regenerates faster', numbers: { ember_regen_f: [180, 150, 120] } },
  { id: 'stone_fist', source: 'earth', slot: 'attack', rarity: ['common', 'rare', 'radiant'], effect: 'finishers and heavy hits deal more and add Weight', numbers: { damage_bonus_pct: [60, 90, 120], weight_stacks: 2 } },
  { id: 'landslide_swap', source: 'earth', slot: 'swap', rarity: ['common', 'rare', 'radiant'], effect: 'the swap strike pulls enemies in and adds Weight', numbers: { pull_px: 64, weight_stacks: [2, 3, 4] } },
  { id: 'grounding', source: 'earth', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'plunge landings quake', numbers: { damage: [24, 36, 48], radius_px: 64, weight_stacks: 1 } },
  { id: 'mountain_seat', source: 'earth', slot: 'passive', rarity: ['common', 'rare', 'radiant'], effect: 'take less damage while standing still or in Stillness', numbers: { damage_reduction_pct: [20, 30, 40] } },
  { id: 'steam_wake', source: 'fire+water', slot: 'union', rarity: ['union'], effect: 'Burn on a Chilled enemy makes a steam cloud that blocks projectiles', numbers: { damage_per_half_s: 5, duration_f: 180, radius_px: 40 } },
  { id: 'funeral_sky', source: 'fire+sky', slot: 'union', rarity: ['union'], effect: 'crits ignite; Burning enemies take more crit damage', numbers: { burn_stacks_on_crit: 2, crit_damage_bonus_pct: 25 } },
  { id: 'thunder_of_bells', source: 'wind+sky', slot: 'union', rarity: ['union'], effect: 'chimes always crit on Marked enemies', numbers: { chime_crit: true } },
  { id: 'monsoon_field', source: 'water+earth', slot: 'union', rarity: ['union'], effect: 'each second of standing still adds a shield', numbers: { shield_per_s: 10, shield_max: 30 } },
]);

/** DESIGN_LOCK `boon_rules` */
export const BOON_RULES = deepFreeze({
  offer: 'choose 1 of 3 from one Light',
  rarity_odds_pct: { common: 70, rare: 25, radiant: 5 },
  rarity_scale: [1, 1.5, 2],
  slots_exclusive: ['attack', 'special', 'dash', 'skill', 'swap'],
  passives: 'stack',
  union_requires: 'one boon from each parent Light',
  picks_per_full_run: [12, 16],
});

/** DESIGN_LOCK `masks` */
export const MASKS = deepFreeze([
  { id: 'ox', name: 'Mask of the Ox', unlock: 'default', skill: 'gore' },
  { id: 'lamp', name: 'Mask of the Lamp-Bearer', unlock: 'default', skill: 'wayside_lamp' },
  { id: 'monkey', name: 'Mask of the Monkey', unlock: 'Link 3', skill: 'mimic' },
  { id: 'hawk', name: 'Mask of the Hawk', unlock: 'first Divided Coil kill', skill: 'stoop' },
  { id: 'lotus', name: 'Mask of the Closed Lotus', unlock: 'reach the Gilded Wilt', skill: 'closed_lotus' },
  { id: 'fisher', name: 'Mask of the Fisher', unlock: 'Tsel relationship 5', skill: 'gaff' },
]);

/** DESIGN_LOCK `skills` */
export const SKILLS = deepFreeze([
  { id: 'gore', mask: 'ox', cooldown_f: 480, effect: 'charge 96 px over 18 f with super armour', damage: 28 },
  { id: 'wayside_lamp', mask: 'lamp', cooldown_f: 720, effect: 'place a real light (radius 80 px) for 480 f; enemies inside take damage; drowsiness cannot build in it; it counts as warm light for Frost; it attracts Lantern Moths', damage_per_half_s: 3 },
  { id: 'mimic', mask: 'monkey', cooldown_f: 600, effect: 'a clone copies the next 3 attacks at 60% damage' },
  { id: 'stoop', mask: 'hawk', cooldown_f: 540, effect: 'leap 3 tiles up, then dive-kick; adds 1 Weight', damage: 36 },
  { id: 'closed_lotus', mask: 'lotus', cooldown_f: 960, effect: '120 f invulnerable and rooted; heals 4; opening pushes enemies 32 px' },
  { id: 'gaff', mask: 'fisher', cooldown_f: 360, effect: 'a hook to 128 px pulls light enemies in or the hero to heavy ones', damage: 12 },
]);

/** DESIGN_LOCK `mask_rules` */
export const MASK_RULES = deepFreeze({
  carried: 2,
  start: 'one mask chosen at the hub',
  second: "found at the realm's Mask Hall (a past life's remains)",
  swap: 'swap strike on change, 300 f cooldown',
});

/** DESIGN_LOCK `currencies` */
export const CURRENCIES = deepFreeze([
  { id: 'joss', name: 'Joss', scope: 'run (lost on death)', earn: 'kills 1-3, Joss rooms 60-100, Echo', spend: 'shops: boon 120-180, heal 60, mask skill reroll 40' },
  { id: 'merit', name: 'Merit', scope: 'persistent', earn: '3 per room cleared, elites 5, bosses 40/60/80/150, Echo payback, new-Weight bonus 20 x Weight', spend: "Wen's Lamps, Kaal's weapons and Aspects, Link cuts" },
  { id: 'beads', name: 'Beads', scope: 'persistent, rare', earn: 'realm bosses 1 each, the Knot 2, NPC relationship 5 and 10 (1 each), elites 10%', spend: 'Link cuts (1 each), weapon unlocks' },
  { id: 'incense', name: 'Incense', scope: 'persistent', earn: '1 per realm boss, 2 for the Knot, Dull offering rooms 1', spend: "gifts to NPCs; each gift also unlocks the next keepsake on Bo's shelf" },
]);

/** DESIGN_LOCK `meta_upgrades` */
export const META_UPGRADES = deepFreeze([
  { id: 'steady_flame', station: 'wen_lamps', per_rank: '+10 max HP', ranks: 5, cost_merit: [20, 40, 80, 120, 160] },
  { id: 'second_breath', station: 'wen_lamps', per_rank: '+1 Bardo Breath per run', ranks: 2, cost_merit: [120, 240] },
  { id: 'swift_wick', station: 'wen_lamps', per_rank: '+1 air dash', ranks: 1, cost_merit: [150] },
  { id: 'fortune', station: 'wen_lamps', per_rank: '+25 starting Joss', ranks: 4, cost_merit: [20, 40, 60, 80] },
  { id: 'clear_sight', station: 'wen_lamps', per_rank: '+1 boon reroll per run', ranks: 3, cost_merit: [60, 120, 180] },
  { id: 'resolve', station: 'wen_lamps', per_rank: '+5% damage while above 80% HP', ranks: 4, cost_merit: [30, 60, 90, 120] },
  { id: 'long_wick', station: 'wen_lamps', per_rank: '+15% heart-light radius', ranks: 2, cost_merit: [60, 120] },
  { id: 'kinship', station: 'wen_lamps', per_rank: 'the Echo returns +25% more', ranks: 2, cost_merit: [50, 100] },
  { id: 'link_01_ignorance', station: 'rim_walk', image: 'a blind person', effect: 'Stillness reveal radius and speed +50%', cost: { beads: 1, merit: 40 } },
  { id: 'link_02_formations', station: 'rim_walk', image: 'a potter', effect: 'Kaal can forge Aspects', cost: { beads: 1, merit: 60 } },
  { id: 'link_03_consciousness', station: 'rim_walk', image: 'a monkey in a tree', effect: 'Mask of the Monkey joins the pool', cost: { beads: 1, merit: 80 } },
  { id: 'link_04_name_and_form', station: 'rim_walk', image: 'people in a boat', effect: '+20 max HP', cost: { beads: 1, merit: 100 } },
  { id: 'link_05_six_senses', station: 'rim_walk', image: 'a house with six windows', effect: 'door lights also show the room after next', cost: { beads: 1, merit: 130 } },
  { id: 'link_06_contact', station: 'rim_walk', image: 'an embracing couple', effect: 'Union boons can be offered', cost: { beads: 1, merit: 160 } },
  { id: 'link_07_feeling', station: 'rim_walk', image: 'an arrow in the eye', effect: '+4 f hurt i-frames; Fading converts 90% instead of 80%', cost: { beads: 1, merit: 200 } },
  { id: 'link_08_craving', station: 'rim_walk', image: 'a drinker', effect: 'Let Go refunds 20% as Merit; mirages flicker visibly at 96 px', cost: { beads: 1, merit: 240 } },
  { id: 'link_09_grasping', station: 'rim_walk', image: 'a fruit-picker', effect: 'Mask Halls offer 2 masks to choose from', cost: { beads: 1, merit: 280 } },
  { id: 'link_10_becoming', station: 'rim_walk', image: 'a pregnant woman', effect: '+1 Bardo Breath per run', cost: { beads: 1, merit: 320 } },
  { id: 'link_11_birth', station: 'rim_walk', image: 'a birth', effect: 'start each run with a random Common boon', cost: { beads: 1, merit: 360 } },
  { id: 'link_12_old_age_and_death', station: 'rim_walk', image: 'a corpse being carried', effect: "the twelfth memory (the soul's name); unlocks the true ending's Stillness hold", cost: { beads: 1, merit: 400 } },
]);

/** DESIGN_LOCK `meta_rules` */
export const META_RULES = deepFreeze({
  lamps_relight: "Wen's Lamps can be refunded and re-spent for free",
  each_lamp_rank_lights_a_hub_niche: true,
  each_link_lights_its_alcove_and_returns_one_memory: true,
});

/** DESIGN_LOCK `vows` */
export const VOWS = deepFreeze([
  { id: 'hunger', effect: 'enemy HP +15% per rank', ranks: 3, weight_per_rank: 1 },
  { id: 'haste', effect: 'enemy attack speed +10% per rank', ranks: 2, weight_per_rank: 1 },
  { id: 'many', effect: '+1 enemy per wave per rank', ranks: 2, weight_per_rank: 2 },
  { id: 'darkness', effect: 'every light radius -25%, the heart-light included', ranks: 1, weight_per_rank: 2 },
  { id: 'sharp_lines', effect: 'telegraphs 15% shorter', ranks: 2, weight_per_rank: 2 },
  { id: 'thin_throat', effect: 'Joss income -20% per rank', ranks: 2, weight_per_rank: 1 },
  { id: 'no_breath', effect: 'no Bardo Breath', ranks: 1, weight_per_rank: 2 },
  { id: 'pull', effect: 'start each run with 5 Pull', ranks: 1, weight_per_rank: 1 },
  { id: 'haunted', effect: 'an Echo waits in every realm', ranks: 1, weight_per_rank: 1 },
  { id: 'judged', effect: 'each boss gains one extra move', ranks: 1, weight_per_rank: 3 },
]);

/** DESIGN_LOCK `vow_rules` */
export const VOW_RULES = deepFreeze({
  station: "Tsel's boat",
  unlock: 'after the first clear',
  max_weight: 24,
  reward: 'first clear at a new highest Weight pays 20 x Weight Merit',
});

/** DESIGN_LOCK `keepsakes` */
export const KEEPSAKES = deepFreeze([
  { id: 'cracked_bowl', effect: '+25 max HP' },
  { id: 'paper_boat', effect: 'the Light Shrine in each realm offers Rare or better' },
  { id: 'salt_knot', effect: 'heal 50% on entering a boss arena' },
  { id: 'red_thread', effect: 'the first boon offer is from Fire' },
  { id: 'green_pebble', effect: 'the first boon offer is from Water' },
  { id: 'white_feather', effect: 'the first boon offer is from Wind' },
  { id: 'blue_bead', effect: 'the first boon offer is from Sky' },
  { id: 'yellow_clay', effect: 'the first boon offer is from Earth' },
  { id: 'bos_counting_stone', effect: '+1 Joss per kill' },
  { id: 'wen_wick_end', effect: '+30% heart-light radius; Lantern Moths prefer the hero' },
]);

/** DESIGN_LOCK `run.realm_afflictions` */
export const AFFLICTIONS = deepFreeze({
  preta_craving: { false_joss_pct: 25, false_joss_tell: '12 f vermilion flicker every 24 f, 3 x 3 px, one rising smoke pixel; a false mote never flies to the hero and burns only on touch', false_joss_damage: 6, mirage_flip_radius_px: 64, mirage_damage_per_half_s: 8, true_water_pct: 50, true_water_heal: 5, greed_threshold_joss: 300, greed_enemy_speed_mult: 1.2 },
  naraka_ire: { live_in: ['naraka', 'the_knot fight'], per_hit_taken: 12, max: 100, threshold: 50, damage_mult_at_threshold: 1.3, revive_after_f: 240, revive_hp_pct: 50, wind_tell_f: 60, decay_per_s_when_not_attacking: 10, decay_delay_f: 60, stillness_decay_per_s: 40 },
  naraka_frost: { half: 'cold', build_per_s_still_outside_warm_light: 10, frozen_at: 100, frozen_f: 60, decay_per_s_moving: 20, decay_per_s_in_warm_light: 50 },
  deva_drowsiness: { per_pollen_touch: 20, max: 100, asleep_f: 90, asleep_damage_taken_mult: 1.5, decay_per_s: 8, stillness_decay_per_s: 40, lamp_light_blocks: true },
});

/** DESIGN_LOCK `run.echo` */
export const ECHO = deepFreeze({
  spawn: 'the room and day where the soul last died',
  hp_pct_of_last_max: 60,
  boons_carried: 2,
  reward: '50% of the Joss lost at that death as Merit, plus pick 1 of its 2 boons',
});

/** DESIGN_LOCK `run.door_lights` */
export const DOOR_LIGHTS = deepFreeze({
  bright: { rewards: ['boon', 'elite', 'union_boon_or_merit', 'bead_chance'], extra_waves: 1, look: 'dazzling HDR emissive doorway with an edge flare' },
  dull: { rewards: ['heal', 'joss', 'shop', 'rest', 'incense_offering'], pull_per_room: 1, look: 'soft low-saturation glow' },
  pull_effect: "each Pull point makes the Knot's rebirth doors pull 3% harder",
});

/** The Five Lights in offer order, their status and their palette ramp (DESIGN_LOCK palettes.ui.ramps light_*). */
export const LIGHTS = Object.freeze(['fire', 'water', 'wind', 'sky', 'earth']);
export const LIGHT_STATUS = Object.freeze({ fire: 'burn', water: 'chill', wind: 'resonance', sky: 'mark', earth: 'weight' });
export const LIGHT_RAMP = Object.freeze({ fire: 'ui.light_fire_red', water: 'ui.light_water_green', wind: 'ui.light_wind_white', sky: 'ui.light_sky_blue', earth: 'ui.light_earth_yellow' });
export const RARITIES = Object.freeze(['common', 'rare', 'radiant']);

/** id -> row lookups */
const byId = (list) => Object.freeze(Object.fromEntries(list.map((r) => [r.id, r])));
export const BOON = byId(BOONS), MASK = byId(MASKS), SKILL = byId(SKILLS), VOW = byId(VOWS), KEEPSAKE = byId(KEEPSAKES), META = byId(META_UPGRADES), CURRENCY = byId(CURRENCIES);
