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
import { PRETA_ROOMS } from './preta/index.js';      // PRETA R4: lantern_street, ash_stair, incense_garden

export const ROOMS = Object.freeze({ test: testRoom, test2: test2Room, hub: fordRoom, ford: fordRoom, hub_placeholder: placeholderHub, ...PRETA_ROOMS });

/** The rooms of one connected run set (validated together by validateWorld at boot). */
export const RUN_SET = Object.freeze(['lantern_street', 'ash_stair', 'incense_garden']);
/** The harness test rooms: a second closed set (test <-> test2), validated at boot as well. */
export const TEST_SET = Object.freeze(['test', 'test2']);
