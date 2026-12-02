// The Burning and the Freezing (realm II, naraka) environment art: the room hooks every naraka room def carries.
//   hooks.bake(room, baked, seed)                          bake time: paints all planes, appends lights, fills baked.naraka
//   hooks.runtime({ renderer, events, room, baked, seed }) -> { update(dt, tick, player), draw(renderer, tick, cam, player), exit(), info() }
// Same shape as the preta and hub hooks (docs/contract-requests.md "R4 · HUB -> SHELL/INTEGRATOR · room hooks").
// DOM-free. Owner: NARAKA environment (R5).

import { dressNaraka } from './dress.js';
import { createNarakaRuntime } from './runtime.js';
import './pieces.js';

export const NARAKA_HOOKS = Object.freeze({ bake: dressNaraka, runtime: createNarakaRuntime });
export { dressNaraka, createNarakaRuntime };
export { PARALLAX, R as NARAKA_RAMPS, layerX } from './kit.js';
