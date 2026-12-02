// The Hungry Lanterns rooms (realm I, preta). DOM-free. Owner: PRETA environment (R4), PRETA BOSS + ROOMS (R5).
//   lantern_street        combat, 80 x 23    the master's realm: stalls, niche walls, the skull walkway, two grates
//   ash_stair             traversal, 48 x 30 a stepped descent over ash, brokers on the shelves above
//   incense_garden        rest, 40 x 23      three dry fountains, the healing censer under the grate
//   mirage_fountain_court combat, 48 x 23    (R5) dry fountains, the Craving's mirage pools, Stillness shows true water
//   bone_market           vertical, 40 x 46  (R5) a market stacked up an ossuary shaft: stalls on landings, smoke vents
//   preta_light_shrine    light_shrine, 40 x 23 (R5) the free boon under a cold shaft; the same hall is the Mask Hall
//   preta_mask_hall       mask_hall, 40 x 23  (R5) (one painter, two defs: the reward and its altar differ)
//   mothers_larder        boss, 40 x 23      (R5) the Mother of Hunger's arena
// PRETA_SET is the R4 loop the shell walks (r4fix / slice checks): lantern_street -> ash_stair -> incense_garden ->
// lantern_street. It is unchanged. The R5 rooms join the run through RUN_META (src/game/run/templates.js reads it);
// their doors lead into the set by spawn id, so validateWorld accepts them without re-pairing the loop.
import lanternStreet from './lantern_street.js';
import ashStair from './ash_stair.js';
import incenseGarden from './incense_garden.js';
import mirageFountainCourt from './mirage_fountain_court.js';
import boneMarket from './bone_market.js';
import { lightShrine, maskHall } from './shrine_hall.js';
import mothersLarder from './mothers_larder.js';

export const PRETA_ROOMS = Object.freeze({
  lantern_street: lanternStreet, ash_stair: ashStair, incense_garden: incenseGarden,
  mirage_fountain_court: mirageFountainCourt, bone_market: boneMarket,
  preta_light_shrine: lightShrine, preta_mask_hall: maskHall, mothers_larder: mothersLarder,
});
/** The three R4 rooms as one connected set (every door pairs inside it; tools/checks/preta.mjs validates it). */
export const PRETA_SET = Object.freeze(['lantern_street', 'ash_stair', 'incense_garden']);
/** Every preta template (the R4 set + R5), for checks and sheets. */
export const PRETA_ALL = Object.freeze(Object.keys(PRETA_ROOMS));

/**
 * The run director's metadata (docs/contract-requests.md "R5 · RUN DIRECTOR -> REALM builders"). kind carries the
 * role; mirror stays false (the painters place by world x and have not been checked mirrored).
 */
export const RUN_META = Object.freeze({
  realm: 'preta',
  templates: Object.freeze([
    Object.freeze({ id: 'lantern_street', kind: 'combat', weight: 2, entry: 'west', exits: ['east'], first: true }),
    Object.freeze({ id: 'mirage_fountain_court', kind: 'combat', weight: 2, entry: 'west', exits: ['east'] }),
    Object.freeze({ id: 'bone_market', kind: 'vertical', weight: 1, entry: 'west', exits: ['east'] }),
    Object.freeze({ id: 'ash_stair', kind: 'traversal', weight: 1, entry: 'west', exits: ['east'] }),
    Object.freeze({ id: 'incense_garden', kind: 'rest', weight: 1, entry: 'west', exits: ['east'] }),
    Object.freeze({ id: 'preta_light_shrine', kind: 'light_shrine', weight: 1, entry: 'west', exits: ['east'], rewardSpot: [20, 18] }),
    Object.freeze({ id: 'preta_mask_hall', kind: 'mask_hall', weight: 1, entry: 'west', exits: ['east'], rewardSpot: [20, 18] }),
    Object.freeze({ id: 'mothers_larder', kind: 'boss', weight: 1, entry: 'west', exits: ['east'] }),
  ]),
});
export { lanternStreet, ashStair, incenseGarden, mirageFountainCourt, boneMarket, lightShrine, maskHall, mothersLarder };
