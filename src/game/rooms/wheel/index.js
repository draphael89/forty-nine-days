// Day 49 (the Wheel): the Hub of the Wheel arena. DOM-free. Owner: HUB + FINALE builder (R5).
// The run director reads RUN_META (docs/contract-requests.md "R5 · RUN DIRECTOR -> REALM builders"): wheel
// `final_boss` on day 49.
import hubOfTheWheel from './hub_of_the_wheel.js';

export const WHEEL_ROOMS = Object.freeze({ hub_of_the_wheel: hubOfTheWheel });
export const WHEEL_SET = Object.freeze(['hub_of_the_wheel']);
export const RUN_META = Object.freeze({
  realm: 'wheel',
  templates: Object.freeze([
    Object.freeze({ id: 'hub_of_the_wheel', kind: 'final_boss', weight: 1, entry: 'west', exits: Object.freeze([]), mirror: false, rewardSpot: Object.freeze([20, 19]) }),
  ]),
});
/** the framing critics capture: [camX, camY, heroFeetX, heroFeetY] */
export const MOOD_CAMS = Object.freeze({ hub_of_the_wheel: Object.freeze([Object.freeze([0, 8, 300, 304])]) });
