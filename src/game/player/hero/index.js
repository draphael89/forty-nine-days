// The hero's public surface: rig, clips, puppet. DOM-free. Owner: HERO ANIMATOR + RIGGER (R4).
//
//   import { createPuppet, HERO, HERO_CLIPS } from './player/hero/index.js';
//   const pup = createPuppet(); pup.play('run'); pup.update({ vx, facing, worldX, worldY, tick }, onEvent); pup.raster(buf);
// The game does this through src/game/hero_view.js.

export { HERO, HERO_PARTS, POLE, MASK_ART, MILL, SICKLE, EDGE_RIM } from './rig.js';
export { HERO_CLIPS, HERO_CLIP_NAMES, heroClipJSON, CLEAN_FILES, LOCK_ANIMS, RUN, WEAPON_CLIPS, CARRY } from './clips.js';
export { createPuppet, heroStill, BLEND_IN, POLE_PLANT } from './puppet.js';
export { key, jointsOf, ANKLE_Y, STAND_Y } from './poses.js';

/**
 * The hero's own light (DESIGN_LOCK palettes.hero.heart_light; stillness x0.3 from
 * player.tuning.stillness.heart_light_mult). tools/checks/hero.mjs compares these with the JSON.
 */
export const HEART_LIGHT = Object.freeze({ color: 0x2fd3e0, radiusFull: 72, radiusLow: 32, intensity: 0.6, stillnessMult: 0.3 });
