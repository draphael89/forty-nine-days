// Look values and quality tiers for the renderer. DOM-free (Node checks import it).
// Owner: RENDER (R3). rendering.md §9.2 "Look" UBO, §4.5 tiers.
//
// EVERY look value here is a default with NO blind-A/B verdict on Samsara frames yet
// (pixel-lighting-pipeline locked practice). They are priors from rendering.md, the starter
// and the Emberwick digest. Each is URL-overridable: the URL key is the lower-cased name
// (e.g. ?bloomk=0.5&vignette=0&skin=4); array values take comma lists (?sat=0.4,0.6,0.8).
// The renderer merges, in order: LOOK_DEFAULTS < URL (lookFromSearch) < createRenderer opts.look.

/** @type {Readonly<Record<string, number | number[]>>} */
export const LOOK_DEFAULTS = Object.freeze({
  // -- light pass (no blind verdict yet) --
  emissive: 2.2,        // emissive gain in the light sum (starter prior)
  shoulder: 0.6,        // hue-preserving shoulder headroom above 1 (starter prior)
  wrap: 0.35,           // wrap Lambert (starter prior)
  backZ: 24,            // back-wall pixels sit this far behind the light plane (rendering.md §3.1 estimate)
  farAmbient: 1.0,      // ambient multiplier for far layers 0..2
  rimK: 1.0,            // multiplier on the material table's rim (actors 0.35, stone 0.1, earth 0)
  specK: 1.0,           // specular multiplier (x material spec)
  falloff: 0,           // 0 'even' (1-d²/r²)², 1 'focused' (1-d/r)²
  bounceK: 0.3,         // R3 FIXER (review F5): intensity share of a torch's ground-bounce light (bake.js); no verdict
  // -- shadows (no blind verdict yet) --
  skin: 3,              // px of a wall's own lit face that never self-shadows (rendering.md §4.1: 3-4)
  soak: 20,             // point lights: solid pixels past the skin fade to dark over this many px (Emberwick soak 28)
  sunSoak: 3,           // sun: solid pixels lit within skin, fading over 3 more px (Emberwick lip: 2.5 lit / 6 half)
  penumbra: 2.0,        // polar PCF width growth with distance (texels at the radius)
  shadowLevels: 2,      // point-shadow visibility quantised to {0, .5, 1} (2 steps); 0 = smooth
  // -- sun / sky key (no blind verdict yet) --
  sunK: 1.0,            // multiplier on env.key.intensity
  sunZ: 0.45,           // z of the sun's to-light vector before normalising (flat back walls catch it)
  sunFar: 0.25,         // share of sun light on far layers 0..2 (unshadowed)
  // -- atmosphere / composite (no blind verdict yet) --
  shaftK: 0.35,         // god-ray strength in air pixels
  shaftBands: 3,        // shafts posterised to this many flat levels (Emberwick ships 3)
  shaftNoise: 0.4,      // share of the shaft modulated by slow drifting density noise
  air: [0.45, 0.6, 0.8, 1.0, 1.0],  // air depth in front of layers 0,1,2,3 and empty pixels
  dustK: 0.5,           // dust mote sparkle inside shafts
  dustDensity: 0.004,   // share of air pixels that hold a mote
  bloomK: 0.35,         // DESIGN_LOCK renderer_limits.bloom_k_default (deva 0.5 via setEnv)
  bloomThreshold: 0.9,  // lit brightness above which the bright-pass extracts
  glowK: 0.8,           // albedo x emissive fed into the bloom extract
  sat: [0.45, 0.6, 0.8],// saturation kept on far layers 0,1,2 (squash before fog)
  fogGrad: 0.35,        // fog colour lighter by this much at the horizon band
  horizon: 0.55,        // horizon band height as a share of the view (camera mid-room)
  fogAnchor: 1,         // R3 FIXER: 1 = band fixed in each layer's world px (no crawl), 0 = old screen-space band
  vignette: 0,          // R3 FIXER (review F2): was 0.22. A pre-snap screen-space vignette draws a crawling
                        // palette-edge ellipse; 0 until a post-snap ramp step-down exists (rendering.md §6.3)
  gradeK: 0.12,         // per-realm gain toward the key light colour
  liftK: 0.03,          // per-realm lift toward the fog colour
});

/** Quality tiers (rendering.md §4.5). High is Medium plus a radiance-cascades STUB. */
export const QUALITY = Object.freeze({
  low: Object.freeze({ name: 'low', maxLights: 16, pointShadows: false, shadowRows: 0, polarA: 512, pcf: 1, sky: true, bloomLevels: 2, perLayerFrac: false, rc: false }),
  med: Object.freeze({ name: 'med', maxLights: 32, pointShadows: true, shadowRows: 16, polarA: 1024, pcf: 5, sky: true, bloomLevels: 4, perLayerFrac: true, rc: false }),
  high: Object.freeze({ name: 'high', maxLights: 32, pointShadows: true, shadowRows: 16, polarA: 1024, pcf: 5, sky: true, bloomLevels: 4, perLayerFrac: true, rc: 'stub' }),
});

/** @param {string | undefined | null} q 'low' | 'med' | 'medium' | 'high' */
export function qualityOf(q) {
  const k = String(q ?? 'med').toLowerCase();
  if (k === 'low') return QUALITY.low;
  if (k === 'high') return QUALITY.high;
  return QUALITY.med;
}

/**
 * Parse look overrides from a URL query string. Unknown keys are ignored; bad numbers too.
 * @param {string} search e.g. '?bloomk=0.5&sat=0.4,0.6,0.8'
 * @returns {Record<string, number | number[]>}
 */
export function lookFromSearch(search) {
  /** @type {Record<string, number | number[]>} */
  const out = {};
  const params = new URLSearchParams(search || '');
  for (const key of Object.keys(LOOK_DEFAULTS)) {
    const raw = params.get(key.toLowerCase());
    if (raw === null || raw === '') continue;
    const def = LOOK_DEFAULTS[key];
    if (Array.isArray(def)) {
      const v = raw.split(',').map(Number);
      if (v.length === def.length && v.every(Number.isFinite)) out[key] = v;
    } else {
      const v = Number(raw);
      if (Number.isFinite(v)) out[key] = v;
    }
  }
  return out;
}

/**
 * Merge look layers into a fresh object (arrays copied).
 * @param {...(Record<string, any> | undefined)} layers
 */
export function mergeLook(...layers) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const [k, v] of Object.entries(LOOK_DEFAULTS)) out[k] = Array.isArray(v) ? v.slice() : v;
  for (const L of layers) {
    if (!L) continue;
    for (const [k, v] of Object.entries(L)) {
      if (!(k in out) || v === undefined || v === null) continue;
      out[k] = Array.isArray(v) ? v.slice() : v;
    }
  }
  return out;
}
