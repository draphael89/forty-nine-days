// Hungry Lanterns (realm I, preta) environment art: the room hooks every preta room def carries.
//   hooks.bake(room, baked, seed)                       bake time: paints all planes, appends lights
//   hooks.runtime({ renderer, events, room, baked, seed }) -> { update(dt, tick, player), draw(renderer, tick, cam, player), exit(), info() }
// Same shape as the HUB's hooks (docs/contract-requests.md "R4 · HUB -> SHELL/INTEGRATOR · room hooks").
// DOM-free. Owner: PRETA environment (R4).

import { dressPreta } from './dress.js';
import { createPretaRuntime } from './runtime.js';
import './pieces.js';

export const PRETA_HOOKS = Object.freeze({ bake: dressPreta, runtime: createPretaRuntime });
export { dressPreta, createPretaRuntime };
export { PARALLAX, R as PRETA_RAMPS, layerX } from './kit.js';
