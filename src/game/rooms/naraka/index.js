// The Burning and the Freezing rooms (realm II, naraka). DOM-free. Owner: NARAKA environment (R5).
//   foundry_floor    hot   combat      56 x 23   conveyor catwalk over the slag river, the great furnace, the Ire showcase
//   crucible_chain   hot   vertical    40 x 46   a furnace shaft climbed on crucibles hung from chains, a pour into the pool
//   breaking_floor   both  transition  40 x 46   day 24: the iron floor of the hot hell breaks; the fall into Utpala's ice
//   ice_plain        cold  combat      60 x 23   colossal ice pillars with sinners inside, braziers, mirror ice, the Coil
//   hot_spring       cold  rest        40 x 23   a steaming spring under the ice dome's one opening (rest:censer)
//   wardens_kitchen  cold  shop        40 x 23   the wardens' cauldron kitchen cut into the ice (shop)
// Doors chain west -> east in that order and close the loop (validateWorld runs on the set alone). The run director
// reads RUN_META (docs/contract-requests.md "R5 · RUN DIRECTOR -> REALM builders"); it never reads the painters.
// Sizes: crucible_chain, hot_spring and wardens_kitchen are 40 wide (DESIGN_LOCK lists 28 / 32): parseRoom's minimum.
import foundryFloor from './foundry_floor.js';
import crucibleChain from './crucible_chain.js';
import breakingFloor from './breaking_floor.js';
import icePlain from './ice_plain.js';
import hotSpring from './hot_spring.js';
import wardensKitchen from './wardens_kitchen.js';

export const NARAKA_ROOMS = Object.freeze({
  foundry_floor: foundryFloor, crucible_chain: crucibleChain, breaking_floor: breakingFloor,
  ice_plain: icePlain, hot_spring: hotSpring, wardens_kitchen: wardensKitchen,
});
/** The rooms as one connected set (every door pairs inside it; tools/checks/naraka.mjs validates it). */
export const NARAKA_SET = Object.freeze(['foundry_floor', 'crucible_chain', 'breaking_floor', 'ice_plain', 'hot_spring', 'wardens_kitchen']);

/** Template metadata for the 49-day run (src/game/run/templates.js reads RUN_META). Door spots / reward spots are feet tiles. */
export const RUN_META = Object.freeze({
  realm: 'naraka',
  templates: Object.freeze([
    { id: 'foundry_floor', kind: 'combat', half: 'hot', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[52, 18], [47, 18]], rewardSpot: [30, 16] },
    { id: 'crucible_chain', kind: 'vertical', half: 'hot', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[36, 8], [31, 8]], rewardSpot: [35, 41] },
    { id: 'breaking_floor', kind: 'transition', half: 'both', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[35, 41], [30, 41]], rewardSpot: [20, 41] },
    { id: 'ice_plain', kind: 'combat', half: 'cold', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[54, 18], [49, 18]], rewardSpot: [30, 18] },
    { id: 'hot_spring', kind: 'rest', half: 'cold', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[35, 18], [30, 18]], rewardSpot: [20, 18] },
    { id: 'wardens_kitchen', kind: 'shop', half: 'cold', weight: 1, entry: 'west', exits: ['east'], mirror: false, doorSpots: [[35, 18], [30, 18]], rewardSpot: [19, 18] },
  ]),
});

/** The framings the checks and critics capture: [camX, camY, heroFeetX, heroFeetY] (world px). */
export const MOOD_CAMS = Object.freeze({
  foundry_floor: [[0, 8, 260, 288], [256, 8, 760, 288]],
  crucible_chain: [[0, 376, 60, 656], [0, 180, 504, 384], [0, 0, 560, 128]],
  breaking_floor: [[0, 0, 60, 144], [0, 132, 100, 288], [0, 376, 230, 656]],
  ice_plain: [[0, 8, 244, 288], [320, 8, 620, 288]],
  hot_spring: [[0, 8, 320, 288]],
  wardens_kitchen: [[0, 8, 250, 288]],
});

/**
 * Warm zones of a naraka room (the Frost affliction's refuge: DESIGN_LOCK run.realm_afflictions naraka_frost, "Stillness
 * inside brazier light"). [{ x, y, r }] in world px from the lit braziers and fires. Nothing consumes it yet; offered in
 * docs/contract-requests.md to whoever builds Frost.
 * @param {any} def a naraka room def
 */
export function warmZonesOf(def) {
  const out = [];
  for (const m of def.markers ?? []) if (m.type === 'decor' && ((m.kind === 'brazier' && m.lit !== false) || m.kind === 'cauldron')) out.push({ x: m.x * 16, y: m.y * 16 - 16, r: m.radius ?? 96 });
  return out;
}
