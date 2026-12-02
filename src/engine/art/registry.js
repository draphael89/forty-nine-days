// Every piece of art is registered here with the reference it is meant to match. The gallery,
// tools/sheets.mjs and the checks walk this registry, so a new piece shows up everywhere the
// moment it is registered. DOM-free.
// Adapted from the user's pixel-arpg-starter (src/art/registry.js) / procedural-pixel-art skill
// (assets/registry.js). Changes: hash2 seeding, a bake cache, `layer`/`material` hints.
//
// Spine (R3). The ART builder owns this file next; keep the exported names.

import { createRng, hash2, hashString } from '../core/rng.js';
import { PixelBuf } from './pixelbuf.js';

/**
 * @typedef {Object} ArtLight  a light the placed piece emits (offsets from its anchor)
 * @property {number} dx @property {number} dy @property {number} [z]
 * @property {number} radius @property {number} color 0xRRGGBB @property {number} intensity
 * @property {number} [flicker] 0..1 @property {boolean} [castsShadow] @property {string} [kind]
 */

/**
 * @typedef {Object} ArtDef
 * @property {string} id               'family.name', e.g. 'preta.lantern'; also seeds the RNG
 * @property {'tile'|'prop'|'actor'|'decal'|'fixture'|'fx'|'ui'|'backdrop'} [kind]
 * @property {{ w: number, h: number }} size        nominal size, for gallery layout
 * @property {{ x: number, y: number }} [anchor]     base point (feet) used for placement
 * @property {number} [layer]                        default render layer (render/layers.js LAYER)
 * @property {Record<string, any>} [params]          defaults merged under every bake
 * @property {Array<Record<string, any>>} [variants] param sets the gallery and sheets show
 * @property {string} [ref]            locked reference image path, from samsara/
 * @property {[number, number, number, number] | ((params: Record<string, any>) => [number, number, number, number])} [refRect]
 *   crop of that image (x, y, w, h), or a function of the params (each frame/facing has its own cell)
 * @property {string} [notes]          what to match in the reference (read by people and agents)
 * @property {(params: Record<string, any>) => (ArtLight | null)} [light]
 * @property {(params: Record<string, any>, rng: import('../core/rng.js').Rng) => PixelBuf} bake
 */

/** @type {Map<string, ArtDef>} */
const ART = new Map();
/** @type {Map<string, PixelBuf>} */
const CACHE = new Map();

/** @param {ArtDef} def */
export function registerArt(def) {
  if (!def || typeof def.id !== 'string' || typeof def.bake !== 'function') throw new Error('registerArt needs { id, bake }');
  if (ART.has(def.id)) throw new Error(`art '${def.id}' registered twice`);
  ART.set(def.id, { kind: 'prop', params: {}, variants: [{}], ...def });
}

/** @param {string} id @returns {ArtDef} */
export function getArt(id) {
  const a = ART.get(id);
  if (!a) throw new Error(`unknown art '${id}'`);
  return a;
}

export const hasArt = (id) => ART.has(id);
export const artIds = () => [...ART.keys()];

/**
 * Bake a piece. The RNG is seeded from the art id plus the caller's seed (for a placed prop:
 * the room seed and its tile position), never from list order, so adding or removing other
 * pieces never changes this one.
 * @param {string} id @param {Record<string, any>} [params] @param {number} [seed]
 * @returns {PixelBuf}
 */
export function bakeArt(id, params = {}, seed = 1) {
  const def = getArt(id);
  const p = { ...def.params, ...params };
  const buf = def.bake(p, createRng(hash2(hashString(id), seed >>> 0)));
  if (!(buf instanceof PixelBuf)) throw new Error(`art '${id}' bake() must return a PixelBuf`);
  return buf;
}

/** bakeArt with a cache keyed by (id, params, seed). Do not mutate the returned buffer. */
export function bakeArtCached(id, params = {}, seed = 1) {
  const key = `${id}|${seed >>> 0}|${JSON.stringify(params)}`;
  let b = CACHE.get(key);
  if (!b) { b = bakeArt(id, params, seed); CACHE.set(key, b); }
  return b;
}

export function clearArtCache() { CACHE.clear(); }

/** the reference crop for one set of params */
export function refRectFor(def, params = {}) {
  if (typeof def.refRect !== 'function') return def.refRect;
  return def.refRect({ ...def.params, ...params });
}

/** The light a placed piece emits, or null. */
export function artLight(id, params = {}) {
  const def = getArt(id);
  return def.light ? def.light({ ...def.params, ...params }) : null;
}
