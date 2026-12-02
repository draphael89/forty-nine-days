// Room registry (INTEGRATOR, R3; R4 slice). createGame(deps.rooms) replaces SHELL's ROOMS with this
// object outright, so it must carry every room a scene can ask for. Keys are room ids ("realm/id"
// also works in play.js's resolveRoom). DOM-free.
//
// R4 (INTEGRATOR): `hub` is the real Ford of Lamps (src/game/rooms/hub, 88x34, room hooks) and `ford`
// stays as an alias for fixtures and old capture URLs. SHELL's 60x24 placeholder hub is still
// reachable as `hub_placeholder` (shell.mjs and a look control can ask for it by name). The run set is
// the realm I loop: lantern_street (east) -> ash_stair -> incense_garden -> lantern_street (west).
// Day 2 opens ROOMS.lantern_street (scenes/flow.js firstRoomId).

import testRoom from './test/test_room.js';
import test2Room from './test/test2_room.js';
import placeholderHub from '../scenes/hub_room.js';
import fordRoom from './hub/hub_room.js';            // HUB R4: the Ford of Lamps
import * as PRETA from './preta/index.js';          // PRETA R4: lantern_street, ash_stair, incense_garden
import * as NARAKA from './naraka/index.js';        // NARAKA R5 (realm II)
import * as DEVA from './deva/index.js';            // DEVA R5 (realm III)
import * as WHEEL from './wheel/index.js';          // HUB + FINALE R5: day 49, the Hub of the Wheel (the Knot)
// INTEGRATOR R5: the realm-boss arenas live in their boss builders' folders; they join their realm's rooms and run metadata here
import { COIL_ROOMS, COIL_TEMPLATE } from '../bosses/divided_coil/arena.js';   // realm II boss (day 32)
import throneOfSweetSleep from '../bosses/moha/arena.js';                     // realm III boss (day 48)
import { metaOf, roomsOf } from '../run/templates.js';
const { PRETA_ROOMS } = PRETA;
/** INTEGRATOR R5: a realm's metadata plus extra template rows (the boss arenas built outside the realm's own index) */
const withTemplates = (meta, realm, rows) => (meta ? Object.freeze({ ...meta, templates: Object.freeze([...meta.templates, ...rows]) }) : Object.freeze({ realm, templates: Object.freeze(rows) }));
const NARAKA_MOD = { ...NARAKA, COIL_ROOMS };
const DEVA_MOD = { ...DEVA, BOSS_ROOMS: { throne_of_sweet_sleep: throneOfSweetSleep } };
/** R5 (RUN DIRECTOR): every room a realm index exports (any *_ROOMS export), under its own id; an id another realm
 *  already uses is registered as "realm/id" only (play.js resolveRoom tries "realm/id" first). */
function realmRooms(mod, realm, taken) {
  const out = {};
  for (const [id, def] of Object.entries(roomsOf(mod))) out[taken.has(id) ? `${realm}/${id}` : id] = def;
  return out;
}
const BASE = { test: testRoom, test2: test2Room, hub: fordRoom, ford: fordRoom, hub_placeholder: placeholderHub, ...PRETA_ROOMS };
const NARAKA_R = realmRooms(NARAKA_MOD, 'naraka', new Set(Object.keys(BASE)));
const DEVA_R = realmRooms(DEVA_MOD, 'deva', new Set([...Object.keys(BASE), ...Object.keys(NARAKA_R)]));
const WHEEL_R = realmRooms(WHEEL, 'wheel', new Set([...Object.keys(BASE), ...Object.keys(NARAKA_R), ...Object.keys(DEVA_R)]));

export const ROOMS = Object.freeze({ ...BASE, ...NARAKA_R, ...DEVA_R, ...WHEEL_R });

/** The rooms of one connected run set (validated together by validateWorld at boot). */
export const RUN_SET = Object.freeze(['lantern_street', 'ash_stair', 'incense_garden']);
/**
 * R5 (RUN DIRECTOR): each realm's run metadata (contract-requests.md "R5 · RUN DIRECTOR -> REALM builders"), realm ->
 * RUN_META | null. A realm without one is read from its defs (def.realm / kind / half / run); src/game/run/templates.js.
 * A realm index is imported here only once it exists on disk (one missing import would blank the game).
 */
export const RUN_METAS = Object.freeze({
  preta: metaOf(PRETA, 'preta'),
  naraka: withTemplates(metaOf(NARAKA, 'naraka'), 'naraka', [COIL_TEMPLATE]),
  deva: withTemplates(metaOf(DEVA, 'deva'), 'deva', [{ id: 'throne_of_sweet_sleep', kind: 'boss', weight: 1, entry: 'west', exits: ['east'], mirror: false }]),
  wheel: metaOf(WHEEL, 'wheel'),
});
/** The harness test rooms: a second closed set (test <-> test2), validated at boot as well. */
export const TEST_SET = Object.freeze(['test', 'test2']);
