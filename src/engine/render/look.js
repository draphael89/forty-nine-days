// Look values and quality tiers for the renderer. DOM-free (Node checks import it).
// Owner: RENDER (R3). rendering.md §9.2 "Look" UBO, §4.5 tiers.
//
// EVERY look value here is a default with NO blind-A/B verdict on Samsara frames yet
// (pixel-lighting-pipeline locked practice). They are priors from rendering.md, the starter
// and the Emberwick digest. Each is URL-overridable: the URL key is the lower-cased name
// (e.g. ?bloomk=0.5&vignette=0&skin=4); array values take comma lists (?sat=0.4,0.6,0.8).
// The renderer merges, in order: LOOK_DEFAULTS < the room's env.look (per-room overrides, R4) <
// URL (lookFromSearch) < createRenderer opts.look. The URL beats the room on purpose: a blind A/B
// varies one value on the same room. Room-level colours (fog per layer, water tint, shaft colour,
// grade) have their own URL keys in envFromSearch below.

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
  poolK: 1.0,           // R4-fix: intensity multiplier on kind 'pool' lights (the floor pool under a lantern); no verdict
  lightK: 1.0,          // R9: multiplier on every point light's contribution in the light pass (pools, lanterns, the heart).
                        // No room uses it (no blind verdict yet for a default). Tried at 1.5 with glowLit 2 on the Lantern
                        // rooms: one judge for, one saw nothing, and the gates failed (reward orbs reached #ffffff and
                        // the soul-cyan band): docs/reviews/round-9/LIGHT-BUILD.md
  // -- the hero's own pixels (R4-fix, LOCK 6.4; instances tagged IF.HERO; no blind verdict yet) --
  heroLo: 0.75,         // least light (max channel) the hero's PALE paint takes: the bone mask survives a dark room
  heroHi: 0.36,         // most light the hero's DARK paint takes: the ink cloak snaps to hero_ink steps 0-1 under any
                        // lantern, so it stays the darkest shape in the frame (0 = no clamp, the check's control)
  heroRimK: 1.0,        // strength of the 1 px rim on the side facing the room's cool light (0 = off, the check's control)
  heroRamp: 1,          // R5 (style-hub V3, characters fixer's request): 1 = a hero pixel snaps to a step of the hero ramp its own
                        // paint is on, by OKLab lightness (the cloak stays ink in a blue room); 0 = the plain snap (the check's control).
                        // Only while heroHi > 0: heroHi 0 switches the hero's whole light treatment off
  // -- shadows (no blind verdict yet) --
  skin: 3,              // px of a wall's own lit face that never self-shadows (rendering.md §4.1: 3-4)
  soak: 20,             // point lights: solid pixels past the skin fade to dark over this many px (Emberwick soak 28)
  sunSoak: 3,           // sun: solid pixels lit within skin, fading over 3 more px (Emberwick lip: 2.5 lit / 6 half)
  penumbra: 2.0,        // polar PCF width growth with distance (texels at the radius)
  shadowLevels: 2,      // point-shadow visibility quantised to {0, .5, 1} (2 steps); 0 = smooth
  lightSize: 5,         // R5, q=high only: radius in px of a point light as an area light (contact-hardening penumbra; no blind verdict yet)
  shadowLevelsHi: 4,    // R5, q=high only: the soft penumbra posterised to this many flat steps (no blind verdict yet)
  // -- sun / sky key (no blind verdict yet) --
  sunK: 1.0,            // multiplier on env.key.intensity
  sunZ: 0.45,           // z of the sun's to-light vector before normalising (flat back walls catch it)
  sunFar: 0.25,         // share of sun light on far layers 0..2 (unshadowed)
  // -- atmosphere / composite (no blind verdict yet) --
  shaftK: 0.35,         // god-ray strength in air pixels
  shaftBands: 3,        // shafts posterised to this many flat levels (Emberwick ships 3)
  shaftNoise: 0.4,      // share of the shaft modulated by slow drifting density noise
  shaftSoft: 0,         // R9 (round-9 art audit): share of the air shaft read through a 25 px wide average across the beam,
                        // so a grate's bars blur out in the air and the beam's edges are soft. 0 = the hard-edged shaft
                        // (default until a room opts in; no blind verdict yet)
  glowLit: 0,           // R9: emitter light. The WARM share of the bloom field (lantern orange passes, white and blue
                        // pass nothing) lights the ALBEDO of play-side pixels (layers 3-6) by this much, so a painted
                        // lamp warms the wood, shelf and floor beside it without a light of its own; bright pixels, the
                        // hero and unlit backdrop (back and play planes) take none. 0 = off (default). The preta rooms set 2 (rooms/preta/grid.js PRETA_WARM,
                        // with its verdict; no verdict for any other realm)
  shaftOpen: 1.0,       // R4: shaft + dust strength under OPEN sky (no occluder within shaftWide px across the beam);
                        // 1 = shafts everywhere the sun reaches, 0 = only real beams (a moonlit court keeps a clean sky)
  shaftWide: 32,        // R4: px across the beam searched for a shadow edge when shaftOpen < 1
  air: [0.45, 0.6, 0.8, 1.0, 1.0],  // air depth in front of layers 0,1,2,3 and empty pixels
  dustK: 0.5,           // dust mote sparkle inside shafts
  dustDensity: 0.004,   // share of air pixels that hold a mote
  bloomK: 0.35,         // DESIGN_LOCK renderer_limits.bloom_k_default (deva 0.5 via setEnv)
  bloomThreshold: 0.9,  // lit brightness above which the bright-pass extracts
  bloomFar: 0.25,       // R4-fix: share of a halo ADDED as its own colour over far planes / open air; the rest lifts the
                        // backdrop along the backdrop's hue (1 = the old additive halo: the check's control). No verdict
  glowK: 0.8,           // albedo x emissive fed into the bloom extract
  sat: [0.45, 0.6, 0.8],// saturation kept on far layers 0,1,2 (squash before fog)
  fogGrad: 0.35,        // fog colour lighter by this much at the horizon band
  horizon: 0.55,        // horizon band height as a share of the view (camera mid-room)
  fogAnchor: 1,         // R3 FIXER: 1 = band fixed in each layer's world px (no crawl), 0 = old screen-space band
  cyanGuard: 1,         // R4-fix (LOCK 3.2): 1 = environment pixels never snap to the three reserved soul-cyan steps
                        // (actors, effects in front of them and water keep them); 0 = off (the check's control)
  vignette: 0,          // R3 FIXER (review F2): was 0.22. A pre-snap screen-space vignette draws a crawling
                        // palette-edge ellipse; 0 until a post-snap ramp step-down exists (rendering.md §6.3)
  gradeK: 0.12,         // per-realm gain toward the key light colour
  liftK: 0.03,          // per-realm lift toward the fog colour
  // -- per-room env multipliers (R4; no blind verdict yet) --
  ambientK: 1.0,        // multiplier on the room's ambient colour (no blind verdict yet)
  fogK: 1.0,            // multiplier on every layer's fog amount (no blind verdict yet)
  // -- shaft landing: where a sun beam meets its first occluder (R4, LOCK 4.4; no blind verdict yet) --
  landK: 0.9,           // extra beam light on the landing patch, x the shaft colour. R4-fix (style-preta, blind-ab): was 2.0,
                        // which lit the patch to cream between black bar shadows ("hazard tape"); 0.9 is a two-step
                        // lift of the material under it (no blind verdict yet)
  barSoft: 0,           // R4-fix: share of the sun's shadow taken from a 17 px wide average across the beam. 0 = hard
                        // bar shadows (default, the CPU twin in shading.js); the preta rooms set 0.6 so a grate's bars
                        // band the landing patch softly instead of striping it black and cream (no blind verdict yet)
  landDepth: 10,        // px the patch glows into the solid it lands on (no blind verdict yet)
  landReach: 26,        // px before the hit in which back wall / actors inside the beam brighten (no blind verdict yet)
  landBands: 3,         // patch fall-off posterised to this many flat levels; 0 = smooth (no blind verdict yet)
  // -- mirror water (R4, rendering.md §5.5, LOCK 4.8; no blind verdict yet) --
  waterK: 1,            // 0 switches the water pass off: water shows as painted (the checks' control)
  waterReflect: 0.88,   // share of the mirrored scene in a water pixel (no blind verdict yet)
  waterScale: 1,        // scene rows mirrored per px of water depth, whole number: 1 = the true mirror of the locked
                        // S1-ford-shore sheet; a shallow strip under tall lights may want 2-3 (no blind verdict yet)
  waterTintAmt: 0.5,    // how far the reflection is multiplied toward the room's water tint (no blind verdict yet)
  waterDark: 0.22,      // darkening of every reflection (no blind verdict yet)
  waterDeep: 0.5,       // further darkening at waterFade px of depth (no blind verdict yet)
  waterFade: 40,        // px of depth over which waterDeep is reached (no blind verdict yet)
  waterBands: 5,        // depth darkening posterised to this many flat levels; 0 = smooth (no blind verdict yet)
  waterWobble: 0.07,    // share of water rows that slide 1 px each way (calm water is never mirror-perfect; no blind verdict yet)
  waterHold: 8,         // ticks a wobble / glint-break pattern is held (no blind verdict yet)
  waterGlint: 0.55,     // light streak directly under each point light, x light colour (no blind verdict yet)
  waterGlintMax: 36,    // deepest px below the surface a glint is centred at (no blind verdict yet)
  waterRing: 0.5,       // ripple-ring highlight, x the room's ring colour (no blind verdict yet)
  rippleSpeed: 0.3,     // ring radius growth in px per tick (no blind verdict yet)
  rippleLife: 84,       // ticks a ripple lives (no blind verdict yet)
  waterAnchor: 1,       // 1 = wobble anchored to world px; 0 = screen px (crawls on pans: the check's control)
  // R4-fix (style-hub L2 / L5; no blind verdict yet). The far-plane mirror is OFF by default: a room turns it on.
  waterFar: 0,          // strength of the far planes (sky, far silhouettes) mirrored in water; 0 = off
  waterFarScale: 4,     // scene rows per px of water depth for that mirror (a far plane lies flattened)
  waterFarSkip: 0,      // px above the waterline where that mirror starts (what the near bank hides)
  waterRefMax: 1.0,     // reflections are clamped to this (lit units) BEFORE darkening, so an emitter's HDR core never
                        // reflects at source value (LOCK 4.8); 0 = no clamp (the check's control)
  waterShadowK: 0.8,    // darkness of cast-shadow bands across water (renderer.waterShadow); 0 = off
  // -- heat shimmer (R4, rendering.md §5.6; no blind verdict yet) --
  shimmerK: 1.0,        // multiplier on every shimmer region's strength; 0 = off (no blind verdict yet)
  shimmerHold: 4,       // ticks a shimmer pattern is held (15 Hz; no blind verdict yet)
});

/** Look keys that are whole numbers in the shaders (rounded when merged). */
const INT_KEYS = Object.freeze(['waterScale', 'waterHold', 'shimmerHold', 'shadowLevels', 'shadowLevelsHi', 'shaftBands', 'landBands', 'waterBands']);

/**
 * Quality tiers (rendering.md §4.5). R5: High is Medium plus CONTACT-HARDENING point shadows (pcss): the polar map is
 * searched for the blockers round each shadowed pixel and the penumbra is sized by the light's own size and the gap
 * between blocker and receiver (crisp where a post meets the floor, soft far behind it), filtered with 9 taps and
 * posterised to look.shadowLevelsHi flat steps. The radiance-cascades stub is gone (rc false everywhere).
 */
export const QUALITY = Object.freeze({
  low: Object.freeze({ name: 'low', maxLights: 16, pointShadows: false, shadowRows: 0, polarA: 512, pcf: 1, sky: true, bloomLevels: 2, perLayerFrac: false, rc: false, pcss: false }),
  med: Object.freeze({ name: 'med', maxLights: 32, pointShadows: true, shadowRows: 16, polarA: 1024, pcf: 5, sky: true, bloomLevels: 4, perLayerFrac: true, rc: false, pcss: false }),
  high: Object.freeze({ name: 'high', maxLights: 32, pointShadows: true, shadowRows: 16, polarA: 1024, pcf: 5, sky: true, bloomLevels: 4, perLayerFrac: true, rc: false, pcss: true }),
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
  for (const k of INT_KEYS) if (typeof out[k] === 'number') out[k] = Math.round(out[k]);
  return out;
}

/**
 * Keep only the entries of a room's `env.look` that are real look values of the right shape
 * (finite numbers; arrays of the default's length). Unknown keys and bad values are dropped, so a
 * typo in a room file can never poison the look; `dropped` lists them for the caller to report.
 * @param {Record<string, any> | null | undefined} obj
 * @returns {{ look: Record<string, number | number[]>, dropped: string[] }}
 */
export function sanitizeLook(obj) {
  /** @type {Record<string, number | number[]>} */
  const look = {};
  const dropped = [];
  for (const [k, v] of Object.entries(obj ?? {})) {
    const def = LOOK_DEFAULTS[k];
    if (def === undefined) { dropped.push(k); continue; }
    if (Array.isArray(def)) {
      if (Array.isArray(v) && v.length === def.length && v.every(Number.isFinite)) look[k] = v.slice(); else dropped.push(k);
    } else if (typeof v === 'number' && Number.isFinite(v)) look[k] = v; else dropped.push(k);
  }
  return { look, dropped };
}

/** URL keys of room-env overrides (blind A/B on one room): colours are rrggbb, lists are comma separated. */
export const ENV_URL_KEYS = Object.freeze({
  ambient: 'vec3',      // ?ambient=0.3,0.3,0.4   replaces the room's ambient (before ambientK)
  fogcolor: 'color',    // ?fogcolor=2b3a3d       every layer's fog colour
  fogamt: 'vec8',       // ?fogamt=.7,.45,.2,.12,0,0,0,.7
  gain: 'vec3',         // ?gain=1,0.98,0.94      grade gain (replaces the key-colour grade)
  lift: 'vec3',         // ?lift=0.01,0.01,0.02   grade lift
  watertint: 'color',   // ?watertint=1c2d4a
  waterring: 'color',   // ?waterring=9fb3ab
  shaftcolor: 'color',  // ?shaftcolor=ffb070     beam + landing patch colour
});

/**
 * Parse room-env overrides from a URL query string (see ENV_URL_KEYS). Bad values are ignored.
 * @param {string} search
 * @returns {{ ambient?: number[], fogcolor?: number, fogamt?: number[], gain?: number[], lift?: number[], watertint?: number, waterring?: number, shaftcolor?: number }}
 */
export function envFromSearch(search) {
  /** @type {Record<string, any>} */
  const out = {};
  const params = new URLSearchParams(search || '');
  for (const [key, kind] of Object.entries(ENV_URL_KEYS)) {
    const raw = params.get(key);
    if (raw === null || raw === '') continue;
    if (kind === 'color') {
      const m = /^#?([0-9a-fA-F]{6})$/.exec(raw);
      if (m) out[key] = parseInt(m[1], 16);
    } else {
      const n = kind === 'vec8' ? 8 : 3, v = raw.split(',').map(Number);
      if (v.length === n && v.every(Number.isFinite)) out[key] = v;
    }
  }
  return out;
}
