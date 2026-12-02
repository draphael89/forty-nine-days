// Combat FX (COMBAT, R4): painted frames + the runtime that draws them. See ./fx.js for the wiring.
export { createCombatFx, FXK } from './fx.js';
export {
  CY, PEARL, DUST, bayer, paintSlash, paintSlashes, paintSparkLight, paintSparkHeavy, paintRing, paintDust, ghostInto, erodeTop,
  SLASH_LINGER, SPARK_LIGHT_FRAMES, SPARK_HEAVY_FRAMES, DUST_FRAMES, GHOST_STAGES, GHOST_STAGE_F,
} from './paint.js';
