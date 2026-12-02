// Material table: the 256 material ids stored in the colour alpha byte of every pixel
// (D9, rendering.md §1.1). 0 = empty. Each id has look values and flags the light pass reads
// from a 256x1 RGBA8 texture (R spec, G gloss index, B rim, A flags). DOM-free.
//
// Spine (R3): ids and flags below are binding; look values are placeholders with
// "no verdict yet". The ART builder owns this file next and may add ids (never renumber).

/** Flag bits (A channel of the material texture). */
export const MATF = Object.freeze({
  OCCLUDER: 1,        // casts point-light / sky shadows (play layer terrain)
  RECEIVES_SHADOW: 2,
  WATER: 4,           // reflection / refraction in composite
  UNLIT: 8,           // skips lighting: albedo shown as painted (fog still applies)
  FOLIAGE: 16,        // wrap/translucent lighting, lit from behind
  METAL: 32,          // specular takes the albedo colour
  MOTE: 64,           // scattering particle: brightness = sum of lights, no N.L
  EMITTER: 128,       // light source pixel (flame, lamp): never darkened below its albedo
});

/** Material ids. 1..127 world, 128..191 actors/fx, 192..254 ui/special, 255 = default solid. */
export const MAT = Object.freeze({
  EMPTY: 0,
  STONE: 1, BRICK: 2, EARTH: 3, WOOD: 4, METAL: 5, BONE: 6, CLOTH: 7, FOLIAGE: 8,
  WATER: 9, ICE: 10, SLAG: 11, GOLD: 12, MARBLE: 13, PAPER: 14, ROPE: 15,
  BACKWALL: 20, FAR: 21, FG_SILHOUETTE: 22, SPIKES: 23, FIXTURE: 24,
  FLAME: 40, LAMP: 41, GLYPH: 42,
  ACTOR: 128, ACTOR_CLOTH: 129, ACTOR_METAL: 130, ACTOR_SKIN: 131, ACTOR_EMISSIVE: 132,
  FX: 160, FX_MOTE: 161, FX_SPARK: 162,
  UI: 200,
  DEFAULT: 255,
});

/**
 * @typedef {Object} MaterialDef
 * @property {string} name
 * @property {number} [spec]   specular strength 0..1
 * @property {number} [gloss]  0..3 -> exponent 4, 8, 16, 32
 * @property {number} [rim]    rim strength 0..1
 * @property {number} [flags]  MATF bits
 * @property {string} [footstep] sound family for footsteps ('stone' | 'wood' | 'metal' | ...)
 */

/** @type {(MaterialDef | undefined)[]} */
const DEFS = new Array(256);

/** @param {number} id @param {MaterialDef} def */
export function defineMaterial(id, def) {
  if (!(id >= 1 && id <= 255)) throw new Error(`material id ${id} out of 1..255`);
  DEFS[id] = { spec: 0, gloss: 0, rim: 0, flags: 0, ...def };
}

/** @param {number} id @returns {MaterialDef | undefined} */
export const materialDef = (id) => DEFS[id];

const O = MATF.OCCLUDER | MATF.RECEIVES_SHADOW;
// Look values: no verdict yet (placeholders from WORLD_BIBLE §10 material table).
defineMaterial(MAT.STONE, { name: 'stone', spec: 0.1, gloss: 1, rim: 0.1, flags: O, footstep: 'stone' });
defineMaterial(MAT.BRICK, { name: 'brick', spec: 0.05, gloss: 1, rim: 0.1, flags: O, footstep: 'stone' });
defineMaterial(MAT.EARTH, { name: 'earth', flags: O, footstep: 'earth' });
defineMaterial(MAT.WOOD, { name: 'wood', spec: 0.05, rim: 0.1, flags: O, footstep: 'wood' });
defineMaterial(MAT.METAL, { name: 'metal', spec: 0.6, gloss: 3, rim: 0.2, flags: O | MATF.METAL, footstep: 'metal' });
defineMaterial(MAT.BONE, { name: 'bone', spec: 0.1, gloss: 1, rim: 0.3, flags: O, footstep: 'bone' });
defineMaterial(MAT.CLOTH, { name: 'cloth', flags: MATF.FOLIAGE | MATF.RECEIVES_SHADOW });
defineMaterial(MAT.FOLIAGE, { name: 'foliage', flags: MATF.FOLIAGE | MATF.RECEIVES_SHADOW });
defineMaterial(MAT.WATER, { name: 'water', spec: 0.5, gloss: 2, flags: MATF.WATER });
defineMaterial(MAT.ICE, { name: 'ice', spec: 0.4, gloss: 2, rim: 0.2, flags: O, footstep: 'ice' });
defineMaterial(MAT.SLAG, { name: 'slag', flags: O | MATF.EMITTER });
defineMaterial(MAT.GOLD, { name: 'gold', spec: 0.7, gloss: 3, rim: 0.3, flags: O | MATF.METAL, footstep: 'metal' });
defineMaterial(MAT.MARBLE, { name: 'marble', spec: 0.2, gloss: 2, rim: 0.1, flags: O, footstep: 'stone' });
defineMaterial(MAT.PAPER, { name: 'paper', flags: MATF.FOLIAGE });
defineMaterial(MAT.ROPE, { name: 'rope', flags: MATF.RECEIVES_SHADOW });
defineMaterial(MAT.BACKWALL, { name: 'backwall', flags: MATF.RECEIVES_SHADOW });
defineMaterial(MAT.FAR, { name: 'far', flags: 0 });
defineMaterial(MAT.FG_SILHOUETTE, { name: 'fg-silhouette', flags: MATF.UNLIT });
defineMaterial(MAT.SPIKES, { name: 'spikes', spec: 0.4, gloss: 2, flags: O | MATF.METAL });
// INTEGRATOR R3: light fittings (torch sconces, lamp hooks): metal look but NOT an occluder, so a shadow-casting
// light is not shadowed by its own bracket (the sconce under a torch flame cast a cone of darkness to the floor).
defineMaterial(MAT.FIXTURE, { name: 'fixture', spec: 0.6, gloss: 3, rim: 0.2, flags: MATF.RECEIVES_SHADOW | MATF.METAL });
defineMaterial(MAT.FLAME, { name: 'flame', flags: MATF.EMITTER });
defineMaterial(MAT.LAMP, { name: 'lamp', flags: MATF.EMITTER });
defineMaterial(MAT.GLYPH, { name: 'glyph', flags: MATF.EMITTER });
defineMaterial(MAT.ACTOR, { name: 'actor', rim: 0.35, flags: MATF.RECEIVES_SHADOW });
defineMaterial(MAT.ACTOR_CLOTH, { name: 'actor-cloth', rim: 0.35, flags: MATF.RECEIVES_SHADOW | MATF.FOLIAGE });
defineMaterial(MAT.ACTOR_METAL, { name: 'actor-metal', spec: 0.6, gloss: 3, rim: 0.4, flags: MATF.RECEIVES_SHADOW | MATF.METAL });
defineMaterial(MAT.ACTOR_SKIN, { name: 'actor-skin', rim: 0.35, flags: MATF.RECEIVES_SHADOW });
defineMaterial(MAT.ACTOR_EMISSIVE, { name: 'actor-emissive', flags: MATF.EMITTER });
defineMaterial(MAT.FX, { name: 'fx', flags: MATF.EMITTER });
defineMaterial(MAT.FX_MOTE, { name: 'fx-mote', flags: MATF.MOTE });
defineMaterial(MAT.FX_SPARK, { name: 'fx-spark', flags: MATF.EMITTER });
defineMaterial(MAT.UI, { name: 'ui', flags: MATF.UNLIT });
defineMaterial(MAT.DEFAULT, { name: 'default', flags: O });

/**
 * The 256x1 RGBA8 table the renderer uploads (R spec, G gloss index, B rim, A flags).
 * @returns {Uint8Array}
 */
export function materialTable() {
  const t = new Uint8Array(256 * 4);
  for (let i = 1; i < 256; i++) {
    const d = DEFS[i];
    if (!d) continue;
    t[i * 4] = Math.round((d.spec ?? 0) * 255);
    t[i * 4 + 1] = (d.gloss ?? 0) & 3;
    t[i * 4 + 2] = Math.round((d.rim ?? 0) * 255);
    t[i * 4 + 3] = (d.flags ?? 0) & 255;
  }
  return t;
}
