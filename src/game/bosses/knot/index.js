// The Knot (day 49): public API. Owner: HUB + FINALE builder (R5).
export { createKnot, MODE } from './knot.js';
export { KNOT_DATA, VERB, ARENA, TUNING, HP_P2, HP_P3, SPOKES } from './data.js';
export { paintPoison, paintRing, paintLight, paintSoul, P1_FRAMES } from './art.js';
// view.js needs a renderer: import it from './view.js' in browser code (createKnotView)
