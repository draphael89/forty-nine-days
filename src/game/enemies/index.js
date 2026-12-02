// Enemies for realm I (the Hungry Lanterns): public API. Owner: ENEMY builder (R4).
// See system.js for how a scene uses it, and docs/CHANGELOG.md (R4 enemies) for the contract notes.
export { createEnemySystem, BEHAVIOURS, ENEMY_TYPES, ID_BASE } from './system.js';
export { Enemy, AHEAD } from './enemy.js';
export { createDirector, createTelegraph, TG } from './director.js';
export { ENEMY_DATA, ELITE, VERB, ROOM, TUNING, STATES, HITF_PLUNGE, TELEGRAPH_MIN_TICKS, telegraphTicks, HZ } from './data.js';
export { PK } from './projectiles.js';
export { getFrameSet, frameIndex, frameVariant, variantKey, ART, HALO, DISSOLVE_STEPS } from './art/frames.js';
export { createEnemyView, pickFrame, artKeyOf } from './art/view.js';
export { PROPS } from './art/props.js';
