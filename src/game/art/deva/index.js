// Gilded Wilt (realm III, deva) environment art: the room hooks every deva room def carries.
//   hooks.bake(room, baked, seed)                          bake time: paints all planes, appends lights
//   hooks.runtime({ renderer, events, room, baked, seed }) -> { update, draw, exit, info }
// Same shape as the HUB's and PRETA's hooks. DOM-free. Owner: DEVA environment (R5).

import { dressDeva } from './dress.js';
import { createDevaRuntime } from './runtime.js';

export const DEVA_HOOKS = Object.freeze({ bake: dressDeva, runtime: createDevaRuntime });
export { dressDeva, createDevaRuntime };
export { PARALLAX, R as DEVA_RAMPS, layerX } from './kit.js';
