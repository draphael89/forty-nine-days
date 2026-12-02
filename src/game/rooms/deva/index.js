// The Gilded Wilt rooms (realm III, deva; WORLD_BIBLE §6.3). DOM-free. Owner: DEVA environment (R5).
//   terrace_garden    combat    56 x 23  archetype 1: wilting trees, garlands, the sleeping face
//   sky_pool          combat    60 x 23  archetype 5: lotus-pad combat over the mirror
//   bell_tower        vertical  40 x 46  archetype 3: tiers and silk canopies under a gilt bell
//   gate_of_dusk      gauntlet 100 x 23  archetype 6: the sun sets as you cross (the realm's signature)
//   bazaar_of_nectar  shop      40 x 23  archetype 8: nectar stalls, trigger `shop`
//   sleeping_chamber  rest      40 x 23  archetype 9: the daybed, trigger `rest:censer`
// Doors chain one closed loop: bazaar -> terrace -> sky pool -> bell tower -> gate of dusk -> chamber -> bazaar.
// RUN_META is the run director's template list (docs/contract-requests.md "R5 · RUN DIRECTOR -> REALM builders").
import terraceGarden from './terrace_garden.js';
import skyPool from './sky_pool.js';
import bellTower from './bell_tower.js';
import gateOfDusk from './gate_of_dusk.js';
import bazaarOfNectar from './bazaar_of_nectar.js';
import sleepingChamber from './sleeping_chamber.js';

export const DEVA_ROOMS = Object.freeze({
  terrace_garden: terraceGarden, sky_pool: skyPool, bell_tower: bellTower,
  gate_of_dusk: gateOfDusk, bazaar_of_nectar: bazaarOfNectar, sleeping_chamber: sleepingChamber,
});
/** The six rooms as one connected set (every door pairs inside it; tools/checks/deva.mjs validates it). */
export const DEVA_SET = Object.freeze(Object.keys(DEVA_ROOMS));

export const RUN_META = Object.freeze({
  realm: 'deva',
  templates: Object.freeze([
    Object.freeze({ id: 'terrace_garden', kind: 'combat', weight: 2, entry: 'west', exits: ['east'], first: true }),
    Object.freeze({ id: 'sky_pool', kind: 'combat', weight: 2, entry: 'west', exits: ['east'] }),
    Object.freeze({ id: 'bell_tower', kind: 'vertical', weight: 1, entry: 'west', exits: ['east'], doorSpots: [[35, 9]], rewardSpot: [35, 9] }),
    Object.freeze({ id: 'gate_of_dusk', kind: 'gauntlet', weight: 1, entry: 'west', exits: ['east'], doorSpots: [[94, 18]], rewardSpot: [90, 18] }),
    Object.freeze({ id: 'bazaar_of_nectar', kind: 'shop', weight: 1, entry: 'west', exits: ['east'], rewardSpot: [20, 17] }),
    Object.freeze({ id: 'sleeping_chamber', kind: 'rest', weight: 1, entry: 'west', exits: ['east'], rewardSpot: [20, 17] }),
  ]),
});
export const DEVA_META = RUN_META;
