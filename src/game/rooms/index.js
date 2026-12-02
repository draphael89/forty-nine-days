// Room registry (INTEGRATOR, R3). createGame(deps.rooms) replaces SHELL's ROOMS with this object
// outright, so it must carry every room a scene can ask for: 'hub' (SHELL's placeholder Ford of
// Lamps until the real 120x34 hub exists) and the run rooms. Keys are room ids ("realm/id" also works
// in play.js's resolveRoom). DOM-free.

import testRoom from './test/test_room.js';
import test2Room from './test/test2_room.js';
import hubRoom from '../scenes/hub_room.js';

export const ROOMS = Object.freeze({ test: testRoom, test2: test2Room, hub: hubRoom });

/** The rooms of one connected run set (validated together by validateWorld at boot). */
export const RUN_SET = Object.freeze(['test', 'test2']);
