// The Hungry Lanterns rooms (realm I, preta). DOM-free. Owner: PRETA environment (R4).
//   lantern_street  combat, 80 x 23   the master's realm: stalls, niche walls, the skull walkway, two grates
//   ash_stair       traversal, 48 x 30  a stepped descent over ash, brokers on the shelves above
//   incense_garden  rest, 40 x 23     three dry fountains, the healing censer under the grate
// Doors chain west -> east: lantern_street -> ash_stair -> incense_garden -> lantern_street.
import lanternStreet from './lantern_street.js';
import ashStair from './ash_stair.js';
import incenseGarden from './incense_garden.js';

export const PRETA_ROOMS = Object.freeze({ lantern_street: lanternStreet, ash_stair: ashStair, incense_garden: incenseGarden });
/** The three rooms as one connected set (every door pairs inside it; tools/checks/preta.mjs validates it). */
export const PRETA_SET = Object.freeze(['lantern_street', 'ash_stair', 'incense_garden']);
export { lanternStreet, ashStair, incenseGarden };
