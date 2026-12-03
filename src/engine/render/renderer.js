// WebGL2 renderer (rendering.md §9). Owner: RENDER (R3; deepens the spine behind the same API).
// Passes per frame (Medium tier):
//   0. polar    1D polar shadow rows for up to 16 shadow-casting lights, ONLY rows that are dirty
//               (new light key, moved light, occluders changed, context restored)
//   1. gbuffer  instanced atlas batch -> G0 albedo+material, G1 height/emissive/normal,
//               G2 (layer, 0, z), depth16 from the layer/z key
//   2. light    Lights UBO (32 point/spot lights + sun) with material spec/gloss/rim/flags,
//               polar shadows (skin), sky-map sun shadows, hue shoulder -> lit (RGBA16F | RGBA8 /2)
//   3. bloom    half-res extract (world-anchored mod 16) + dual-Kawase down/up chain (2-4 levels)
//   4. composite saturation squash, per-layer fog + horizon gradient, foreground darkening,
//               analytic shafts + dust in air, bloom (BEFORE the snap), realm grade, vignette
//   4b. post    (R4, only when the room has water or the frame has shimmer regions) mirror water with
//               ripple rings + light glints, heat shimmer: whole-pixel texel fetches of the composite
//   5. snap     OKLab LUT (worker-built, cached), per-layer world-anchored Bayer, dead zone
//   6. hud      own 640x360 target, never shaken, unsnapped
//   7. present  whole-number scale, 642x362 margin, per-layer fractional shifts (Medium/High)
// Room-static work (synchronous, deterministic): occluder mask (R8, world space) and the sky
// map (R32F columns) are built on the CPU in setRoom / on the first frame after setEnv; so is the
// water map (R8: depth below the waterline of every WATER-flag pixel, R4).
// Per-room look (R4): setEnv merges LOOK_DEFAULTS < env.look < URL < opts.look, so a room can set any
// look value and a blind A/B can still override it from the URL.
// capture(view) re-runs passes 1-5 from the SAME lists, so every view comes from one sim frame.
// Context loss: every GL resource is rebuilt on 'webglcontextrestored' from CPU copies.
// Pass skeleton adapted from the user's pixel-arpg-starter (src/engine/renderer.js).

import {
  VS_INSTANCE, FS_GBUFFER, FS_HUD, VS_QUAD, FS_POLAR, FS_LIGHT, FS_BLOOM_EXTRACT, FS_BLOOM_DOWN, FS_BLOOM_UP,
  FS_COMPOSITE, FS_POST, FS_SNAP, FS_PRESENT, MAX_LIGHTS, VIEW,
} from './shaders.js';
import { createAtlas } from './atlas.js';
import { buildLut, runtimePalette, paletteKey, LUT_SIZE, LUT_DEFAULTS } from './lut.js';
import { LAYER, LAYER_COUNT, TARGET_W, TARGET_H, VIEW_W, VIEW_H, MARGIN, DEFAULT_PARALLAX } from './layers.js';
import { LOOK_DEFAULTS as LOOK, lookFromSearch, mergeLook, sanitizeLook, envFromSearch, qualityOf } from './look.js';
import { createLightSet, createShadowSlots, flickerFactor, UBO_FLOATS, MAX_SHADOW_ROWS, POINT_CONE } from './lights.js';
import { buildOccluderMask, buildSkyMap, buildWaterMap, rippleAnchor, waterDepthAt, sunDirFromAngle, SKY_TEX_W, SKY_NO_HIT } from './shading.js';
import { materialTable } from '../art/materials.js';
import { paletteFor, REALM_SETS, rampColors } from '../art/palette.js';
import { fnv1aHex } from '../core/math.js';

/** Public debug views (HARNESS.md names + RENDER extras). */
export const VIEWS = Object.freeze(['final', 'lit', 'albedo', 'normal', 'height', 'emissive', 'light', 'shadow', 'fog', 'layer', 'material', 'occluder', 'depth', 'bloom', 'water']);
/** @type {Record<string, number>} includes the internal 'layerid' and 'waterid' views used by checks */
const VIEW_CODE = VIEW;

/** Look defaults (no blind verdict yet; see look.js). Re-exported for the spine's importers. */
export const LOOK_DEFAULTS = LOOK;

/** Instance flag bits (word 3, bits 16..31). HERO (R4-fix): the instance is the hero's body (rim, light clamp; see setHero). */
export const IF = Object.freeze({ FLIP_X: 1, SOLID: 2, HERO: 4 });

/** the soul-cyan steps the snap reserves for the hero (LOCK 3.2: scarf / slits #7ff6ff, heart #2fd3e0 and the step between) */
const RESERVED_CYAN = new Set(rampColors('hero.soul_cyan').slice(-3));
/** R5: the hero's ramps for the snap's hero clamp (FS_SNAP u_heroPal), darkest step first, and where each ramp starts */
const HERO_RAMPS = ['hero.hero_ink', 'hero.hero_bone', 'hero.soul_cyan', 'hero.ferry_wood', 'hero.implement_iron'];
const HERO_PAL = new Float32Array(28 * 3), HERO_OFF = new Int32Array(7);
{
  let n = 0;
  HERO_RAMPS.forEach((rk, r) => {
    HERO_OFF[r] = n;
    for (const c of rampColors(rk)) { if (n >= 28) break; HERO_PAL[n * 3] = ((c >> 16) & 255) / 255; HERO_PAL[n * 3 + 1] = ((c >> 8) & 255) / 255; HERO_PAL[n * 3 + 2] = (c & 255) / 255; n++; }
  });
  for (let r = HERO_RAMPS.length; r < 7; r++) HERO_OFF[r] = n;
}
const WORDS = 6;
const WHITE_NO_EMIT = 0x00ffffff;
const CHUNK = 256;
const BLOOM_PAD = 16;
/** ripple ring buffer and shimmer regions per frame (FS_POST array sizes) */
export const MAX_RIPPLES = 16, MAX_SHIMMER = 8;
/** cast-shadow bands across water per frame (FS_POST u_wSh) */
export const MAX_WATER_SHADOWS = 4;

/**
 * @typedef {import('./atlas.js').Region} Region
 * @typedef {{ region: Region, x: number, y: number, layer: number, z?: number, flipX?: boolean, flash?: number, flashAmt?: number, tint?: number, emissive?: number }} SpriteInst
 * @typedef {{ x: number, y: number, z?: number, radius: number, color: number, intensity: number, flicker?: number, castsShadow?: boolean, kind?: string, id?: number, angle?: number, cone?: number, soft?: number }} LightInst
 *   world px (play layer); z px toward the camera; flicker 0..1 (deterministic from the frame tick).
 *   Spot lights: kind 'spot' (or any `angle`): angle deg (screen, y down: 90 = straight down),
 *   cone = half-angle deg (default 30), soft = edge width deg (default 8).
 * @typedef {{ angle: number, color: number | string, intensity: number }} SunInst angle: DESIGN_LOCK key angle_deg (y-up maths, 270 = down)
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ look?: Record<string, any>, lut?: { deadZone?: number, maxDist?: number, hueK?: number, hueL?: number }, quality?: string, scale?: number,
 *           urlLook?: boolean, lutWorker?: boolean, onContextLost?: (err?: any) => void, onContextRestored?: () => void }} [opts]
 */
export function createRenderer(canvas, opts = {}) {
  const gl = /** @type {WebGL2RenderingContext} */ (canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }));
  if (!gl) throw new Error('This browser has no WebGL2.');
  const loseExt = gl.getExtension('WEBGL_lose_context');
  const urlOn = opts.urlLook !== false && typeof location !== 'undefined';
  const urlLook = urlOn ? lookFromSearch(location.search) : {};
  /** room-env overrides from the URL (colours / lists; look.js ENV_URL_KEYS): they beat the room, for blind A/B */
  const urlEnv = urlOn ? envFromSearch(location.search) : {};
  /** the room's env.look (sanitised); replaced on every setEnv so nothing leaks into the next room */
  let roomLook = /** @type {Record<string, number | number[]>} */ ({});
  let roomLookDropped = /** @type {string[]} */ ([]);
  // `look` is ONE object for the renderer's life (closures read it); rebuildLook() refills it
  const look = mergeLook(urlLook, opts.look);
  function rebuildLook() {
    const m = mergeLook(roomLook, urlLook, opts.look);
    for (const k of Object.keys(m)) look[k] = m[k];
  }
  const lutOpts = { ...LUT_DEFAULTS, ...(opts.lut ?? {}) };
  let quality = qualityOf(opts.quality);
  let lost = false;
  const matTable = materialTable();

  // ---- CPU state (survives context loss) -----------------------------------------------
  const layerCam = new Int32Array(LAYER_COUNT * 2);
  const zeroCam = new Int32Array(LAYER_COUNT * 2);
  const shiftArr = new Int32Array(LAYER_COUNT * 2);
  const cam = { x: 0, y: 0 };
  let tick = 0, view = 'final', hudOn = true, fade = 0;
  const env = {
    ambient: new Float32Array([0.3, 0.3, 0.4]), voidColor: new Float32Array([0.04, 0.04, 0.07]),
    fogColor: new Float32Array([0.13, 0.16, 0.29]), fgColor: new Float32Array([0.04, 0.05, 0.1]),
    fogAmt: new Float32Array([0.7, 0.45, 0.2, 0.12, 0, 0, 0, 0.7]),
    parallax: DEFAULT_PARALLAX.map((p) => [p[0], p[1]]),
    voidInt: 0x0b0c1a,
    gain: new Float32Array([1, 1, 1]), lift: new Float32Array([0, 0, 0]),
    bloomK: /** @type {number} */ (look.bloomK),
    // R4: fog colour per layer, the beam / landing colour (null = the sun's), water tint and ring colour
    fogCols: new Float32Array(LAYER_COUNT * 3),
    shaftCol: new Float32Array(3), shaftOverride: /** @type {{ color: number, intensity?: number } | null} */ (null),
    waterTint: new Float32Array([0.4, 0.6, 1]), waterRing: new Float32Array([0.3, 0.4, 0.5]),
  };
  for (let l = 0; l < LAYER_COUNT; l++) env.fogCols.set(env.fogColor, l * 3);
  /** room-static shimmer regions from env.shimmer; the per-frame list is shimData[0 .. nShim) */
  let envShimmer = /** @type {{ x: number, y: number, w: number, h: number, k?: number }[]} */ ([]);
  const shimData = new Float32Array(MAX_SHIMMER * 4), shimK = new Float32Array(MAX_SHIMMER);
  let nShim = 0;
  // R4-fix: per-frame water shadow bands, the hero tag for sprites queued between tagHero(true/false), the hero rim
  const wShData = new Float32Array(MAX_WATER_SHADOWS * 4), wShCol = new Float32Array(3);
  let nWSh = 0, instTag = 0;
  const heroRim = { r: 0, g: 0, b: 0, dx: 0, dy: 0, on: false };
  // ripples: a ring buffer of (centre x, centre y, birth tick, strength). Ages are derived from the
  // frame's sim tick, so the rings are a pure function of (birth tick, tick): capture() re-renders them
  // unchanged and a bulk step(n) draws what n single steps draw.
  const ripX = new Float32Array(MAX_RIPPLES), ripY = new Float32Array(MAX_RIPPLES), ripT = new Int32Array(MAX_RIPPLES), ripS = new Float32Array(MAX_RIPPLES);
  let ripN = 0, ripHead = 0;
  const ripData = new Float32Array(MAX_RIPPLES * 4);
  /** @type {import('./shading.js').WaterMap | null} */
  let water = null;
  const sun = { on: false, dirX: 0, dirY: 1, col: new Float32Array(3), toL: new Float32Array(3), override: /** @type {SunInst | null | undefined} */ (undefined), envKey: /** @type {any} */ (null) };
  /** @type {{ layer: number, x: number, y: number, w: number, h: number, region: Region }[]} */
  let chunks = [];
  /** @type {{ layer: number, buf: any, x: number, y: number }[]} */
  let roomLayers = [];
  /** @type {import('./shading.js').OccMask | null} */
  let occ = null;
  /** @type {ReturnType<typeof buildSkyMap> | null} */
  let sky = null;
  let skyDirty = true;
  let palette = /** @type {number[]} */ ([]);
  /** @type {{ lut: Uint8Array, palette: number[], source: string } | null} */
  let lutEntry = null;
  /** @type {Map<string, { lut: Uint8Array, palette: number[], source: string }>} */
  const lutCache = new Map();
  /** @type {Map<string, Promise<void>>} */
  const lutPending = new Map();
  /** @type {any} */
  let paletteInfo = null;
  const lights = createLightSet();
  const slots = createShadowSlots(MAX_SHADOW_ROWS);
  const uboData = new Float32Array(UBO_FLOATS);
  const plData = new Float32Array(MAX_SHADOW_ROWS * 4);
  const fogArr = new Float32Array(8), satArr = new Float32Array(3), airArr = new Float32Array(5), bandArr = new Float32Array(8);
  let roomH = 0; // play-layer room height in px (world-anchored fog band, R3 FIXER)
  const CLEAR0 = new Float32Array([0, 0, 0, 0]), CLEAR1 = new Float32Array([0, 0, 0.5, 0.5]), CLEAR2 = new Float32Array([1, 0, 0, 0]), CLEARD = new Float32Array([1]);

  const stats = {
    drawCalls: 0, lights: 0, lightsDropped: 0, instances: 0, chunks: 0, quality: quality.name, scale: 1, floatTargets: false, lost: false,
    shadowLights: 0, polarRebuilds: 0, polarRebuildsTotal: 0, sun: false, sky: false, bloomLevels: quality.bloomLevels,
    rc: quality.rc, restores: 0, lutSource: 'none', lutWorker: 'idle', occluder: /** @type {any} */ (null),
    water: /** @type {any} */ (null), ripples: 0, shimmer: 0, post: false, lookDropped: /** @type {string[]} */ ([]),
  };

  // ---- GPU resources (rebuilt on context restore) ------------------------------------------
  function program(vs, fs, name) {
    const sh = (type, src) => {
      const s = /** @type {WebGLShader} */ (gl.createShader(type));
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name} shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = /** @type {WebGLProgram} */ (gl.createProgram());
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name} link: ${gl.getProgramInfoLog(p)}`);
    /** @type {Record<string, WebGLUniformLocation | null>} */
    const cache = {};
    /** @param {string} n */
    const u = (n) => { let l = cache[n]; if (l === undefined) l = cache[n] = gl.getUniformLocation(p, n); return l; };
    return { p, u };
  }
  function tex2d(w, h, internal, format, type, data = null, filter = gl.NEAREST) {
    const t = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function fbo(textures, depth = null) {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error(`framebuffer incomplete: 0x${st.toString(16)}`);
    return fb;
  }
  const half = (n) => Math.ceil(n / 2);

  function initGpu() {
    const floatTargets = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    stats.floatTargets = floatTargets;
    const P = {
      gbuf: program(VS_INSTANCE, FS_GBUFFER, 'gbuffer'),
      hud: program(VS_INSTANCE, FS_HUD, 'hud'),
      polar: program(VS_QUAD, FS_POLAR, 'polar'),
      light: program(VS_QUAD, FS_LIGHT, 'light'),
      bex: program(VS_QUAD, FS_BLOOM_EXTRACT, 'bloom-extract'),
      bdown: program(VS_QUAD, FS_BLOOM_DOWN, 'bloom-down'),
      bup: program(VS_QUAD, FS_BLOOM_UP, 'bloom-up'),
      comp: program(VS_QUAD, FS_COMPOSITE, 'composite'),
      post: program(VS_QUAD, FS_POST, 'post'),
      snap: program(VS_QUAD, FS_SNAP, 'snap'),
      present: program(VS_QUAD, FS_PRESENT, 'present'),
    };
    const blockIdx = gl.getUniformBlockIndex(P.light.p, 'Lights');
    gl.uniformBlockBinding(P.light.p, blockIdx, 0);
    gl.uniformBlockBinding(P.post.p, gl.getUniformBlockIndex(P.post.p, 'Lights'), 0);
    const ubo = gl.createBuffer();
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, UBO_FLOATS * 4, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);

    const RGBA8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    const HDR = floatTargets ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : RGBA8;
    const g0 = tex2d(TARGET_W, TARGET_H, ...RGBA8), g1 = tex2d(TARGET_W, TARGET_H, ...RGBA8), g2 = tex2d(TARGET_W, TARGET_H, ...RGBA8);
    const depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, TARGET_W, TARGET_H);
    const fbG = fbo([g0, g1, g2], depthRb);
    const litTex = tex2d(TARGET_W, TARGET_H, ...HDR), fbLit = fbo([litTex]);
    const compTex = tex2d(TARGET_W, TARGET_H, ...HDR), fbComp = fbo([compTex]);
    const postTex = tex2d(TARGET_W, TARGET_H, ...HDR), fbPost = fbo([postTex]);
    const outTex = tex2d(TARGET_W, TARGET_H, ...RGBA8), fbOut = fbo([outTex]);
    const hudTex = tex2d(VIEW_W, VIEW_H, ...RGBA8), fbHud = fbo([hudTex]);
    const matTex = tex2d(256, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, matTable);
    // bloom levels: level 1 = half of the padded target; LINEAR for the Kawase taps
    /** @type {{ w: number, h: number, down: WebGLTexture, fbDown: WebGLFramebuffer | null, up: WebGLTexture | null, fbUp: WebGLFramebuffer | null }[]} */
    const bloom = [];
    let bw = half(TARGET_W + BLOOM_PAD), bh = half(TARGET_H + BLOOM_PAD);
    for (let i = 0; i < 4; i++) {
      const down = tex2d(bw, bh, ...HDR, null, gl.LINEAR);
      const up = i < 3 ? tex2d(bw, bh, ...HDR, null, gl.LINEAR) : null;
      bloom.push({ w: bw, h: bh, down, fbDown: fbo([down]), up, fbUp: up ? fbo([up]) : null });
      bw = half(bw); bh = half(bh);
    }
    const lutTex = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, LUT_SIZE, LUT_SIZE, LUT_SIZE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const vbo = gl.createBuffer();
    const vaoInst = gl.createVertexArray();
    gl.bindVertexArray(vaoInst);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_INT, WORDS * 4, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_INT, WORDS * 4, 16); gl.vertexAttribDivisor(1, 1);
    const vaoQuad = gl.createVertexArray();
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {
      P, ubo, g0, g1, g2, fbG, litTex, fbLit, compTex, fbComp, postTex, fbPost, outTex, fbOut, hudTex, fbHud, matTex, bloom, lutTex, vbo, vaoInst, vaoQuad,
      store: floatTargets ? 1 : 0.5,
      palTex: tex2d(1, 1, ...RGBA8),
      occTex: tex2d(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)),
      skyTex: tex2d(1, 1, gl.R32F, gl.RED, gl.FLOAT, new Float32Array([SKY_NO_HIT])),
      waterTex: tex2d(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)),
      polarTex: /** @type {WebGLTexture | null} */ (null), fbPolar: /** @type {WebGLFramebuffer | null} */ (null), polarA: 0,
    };
  }
  let G = initGpu();
  const atlas = createAtlas(gl, { pageSize: 2048 });
  const maxTex = /** @type {number} */ (gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;

  function ensurePolar() {
    if (G.polarTex && G.polarA === quality.polarA) return;
    if (G.polarTex) { gl.deleteTexture(G.polarTex); gl.deleteFramebuffer(G.fbPolar); }
    const t = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16UI, quality.polarA, MAX_SHADOW_ROWS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    G.polarTex = t; G.fbPolar = fbo([t]); G.polarA = quality.polarA;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    slots.invalidate();
  }
  ensurePolar();

  // ---- uploads of CPU state ---------------------------------------------------------------
  function uploadOcc() {
    gl.deleteTexture(G.occTex);
    G.occTex = occ ? tex2d(occ.w, occ.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, scaleMask(occ.mask)) : tex2d(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    stats.occluder = occ ? { x: occ.ox, y: occ.oy, w: occ.w, h: occ.h } : null;
  }
  /** 0/1 mask -> 0/255 bytes for the R8 texture */
  function scaleMask(m) { const o = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) o[i] = m[i] ? 255 : 0; return o; }
  function uploadSky() {
    gl.deleteTexture(G.skyTex);
    if (sky) {
      const rows = Math.ceil(sky.cols / SKY_TEX_W), d = new Float32Array(SKY_TEX_W * rows).fill(SKY_NO_HIT);
      d.set(sky.data);
      G.skyTex = tex2d(SKY_TEX_W, rows, gl.R32F, gl.RED, gl.FLOAT, d);
    } else G.skyTex = tex2d(1, 1, gl.R32F, gl.RED, gl.FLOAT, new Float32Array([SKY_NO_HIT]));
    stats.sky = !!sky;
  }
  function uploadWater() {
    gl.deleteTexture(G.waterTex);
    G.waterTex = water ? tex2d(water.w, water.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, water.map) : tex2d(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
    stats.water = water ? { x: water.ox, y: water.oy, w: water.w, h: water.h, px: water.count } : null;
  }
  function uploadPalette() {
    if (!lutEntry) return;
    const pd = new Uint8Array(palette.length * 4);
    // alpha marks the reserved soul-cyan steps (R4-fix, LOCK 3.2): the snap keeps them for the hero (FS_SNAP u_cyanGuard)
    for (let i = 0; i < palette.length; i++) { const c = palette[i]; pd[i * 4] = (c >> 16) & 255; pd[i * 4 + 1] = (c >> 8) & 255; pd[i * 4 + 2] = c & 255; pd[i * 4 + 3] = RESERVED_CYAN.has(c) ? 128 : 255; }
    gl.deleteTexture(G.palTex);
    G.palTex = tex2d(palette.length, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pd);
    gl.bindTexture(gl.TEXTURE_3D, G.lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, LUT_SIZE, LUT_SIZE, LUT_SIZE, gl.RGBA, gl.UNSIGNED_BYTE, lutEntry.lut);
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; stats.lost = true;
    opts.onContextLost?.();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      G = initGpu();
      ensurePolar();
      atlas.restore(gl);
      uploadOcc(); uploadSky(); uploadWater(); uploadPalette();
      slots.invalidate();
      lost = false; stats.lost = false; stats.restores++;
      opts.onContextRestored?.();
    } catch (err) {
      stats.lost = true;
      opts.onContextLost?.(err);
    }
  });

  // ---- LUT worker (prefetch off the main thread; cache misses build synchronously) ----------
  /** @type {Worker | null} */
  let worker = null;
  let workerId = 0;
  /** @type {Map<number, (res: any) => void>} */
  const workerWaits = new Map();
  if (opts.lutWorker !== false && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./lut-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const f = workerWaits.get(e.data.id); workerWaits.delete(e.data.id); f?.(e.data); };
      worker.onerror = () => { stats.lutWorker = 'error'; worker = null; for (const f of workerWaits.values()) f({ lut: null }); workerWaits.clear(); };
    } catch { worker = null; stats.lutWorker = 'unavailable'; }
  } else stats.lutWorker = 'off';

  /**
   * Start building the LUT for a palette off the main thread (no-op when cached or pending).
   * Deterministic either way: buildLut is pure, so worker and main-thread tables are identical.
   * @param {number[]} colors @returns {Promise<void>}
   */
  function prefetchPalette(colors) {
    const rp = runtimePalette(colors);
    const key = paletteKey(rp.palette, lutOpts);
    if (lutCache.has(key)) return Promise.resolve();
    const pend = lutPending.get(key);
    if (pend) return pend;
    const p = new Promise((resolve) => {
      if (!worker) { lutCache.set(key, { lut: buildLut(rp.palette, lutOpts).lut, palette: rp.palette, source: 'main' }); resolve(undefined); return; }
      const id = ++workerId;
      stats.lutWorker = 'busy';
      workerWaits.set(id, (res) => {
        if (res.lut && !lutCache.has(key)) lutCache.set(key, { lut: res.lut, palette: rp.palette, source: 'worker' });
        if (!res.lut && !lutCache.has(key)) lutCache.set(key, { lut: buildLut(rp.palette, lutOpts).lut, palette: rp.palette, source: 'main' });
        lutPending.delete(key);
        if (!workerWaits.size && stats.lutWorker === 'busy') stats.lutWorker = 'idle';
        resolve(undefined);
      });
      worker.postMessage({ id, palette: rp.palette, opts: lutOpts });
    });
    lutPending.set(key, /** @type {Promise<void>} */ (p));
    return /** @type {Promise<void>} */ (p);
  }
  let prefetchedRealms = false;
  function prefetchRealms() {
    if (prefetchedRealms) return;
    prefetchedRealms = true;
    for (const s of REALM_SETS) prefetchPalette(paletteFor(s));
  }

  // ---- instance batches -----------------------------------------------------------------
  /** @typedef {{ u32: Uint32Array, n: number }} Bucket */
  /** @type {Bucket[]} world instances per atlas page */
  const buckets = [];
  let hud = { u32: new Uint32Array(1024 * WORDS), page: new Int16Array(1024), n: 0 };
  const bucket = (page) => buckets[page] ?? (buckets[page] = { u32: new Uint32Array(4096 * WORDS), n: 0 });
  function grow(b) { const u = new Uint32Array(b.u32.length * 2); u.set(b.u32); b.u32 = u; }
  /** pack 0xRRGGBB + a byte into a little-endian RGBA8 word (r in the low byte) */
  const rgbaWord = (c, a) => (((a & 255) << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
  function writeInst(u, o, x, y, w, h, sx, sy, layer, z, flags, b0, b1) {
    u[o] = (((x + 32768) & 0xffff) | (((y + 32768) & 0xffff) << 16)) >>> 0;
    u[o + 1] = ((w & 0xffff) | ((h & 0xffff) << 16)) >>> 0;
    u[o + 2] = ((sx & 0xffff) | ((sy & 0xffff) << 16)) >>> 0;
    u[o + 3] = ((layer & 255) | ((z & 255) << 8) | ((flags & 0xffff) << 16)) >>> 0;
    u[o + 4] = b0 >>> 0; u[o + 5] = b1 >>> 0;
  }
  function pushWorld(page, x, y, w, h, sx, sy, layer, z, flags, b0, b1) {
    const b = bucket(page);
    if ((b.n + 1) * WORDS > b.u32.length) grow(b);
    writeInst(b.u32, b.n * WORDS, x, y, w, h, sx, sy, layer, z, flags, b0, b1);
    b.n++; stats.instances++;
  }
  function pushHud(page, x, y, w, h, sx, sy, flags, b0, b1) {
    if ((hud.n + 1) * WORDS > hud.u32.length) {
      const u = new Uint32Array(hud.u32.length * 2); u.set(hud.u32);
      const p = new Int16Array(hud.page.length * 2); p.set(hud.page);
      hud = { u32: u, page: p, n: hud.n };
    }
    writeInst(hud.u32, hud.n * WORDS, x, y, w, h, sx, sy, 0, 0, flags, b0, b1);
    hud.page[hud.n] = page; hud.n++;
  }

  const col01 = (c, out, i = 0) => { out[i] = ((c >> 16) & 255) / 255; out[i + 1] = ((c >> 8) & 255) / 255; out[i + 2] = (c & 255) / 255; };
  const toInt = (c) => (typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c >>> 0);

  /** Resolve the sun from setSun() override or the env's directional key. */
  function resolveSun() {
    const s = sun.override !== undefined ? sun.override : sun.envKey && sun.envKey.type === 'directional'
      ? { angle: sun.envKey.angle_deg, color: sun.envKey.color, intensity: sun.envKey.intensity } : null;
    const wasDir = [sun.dirX, sun.dirY];
    if (!s || !(s.intensity > 0)) { sun.on = false; stats.sun = false; env.shaftCol.fill(0); return; }
    const [dx, dy] = sunDirFromAngle(s.angle);
    sun.dirX = dx; sun.dirY = dy;
    const c = toInt(s.color), k = s.intensity * /** @type {number} */ (look.sunK);
    sun.col[0] = ((c >> 16) & 255) / 255 * k; sun.col[1] = ((c >> 8) & 255) / 255 * k; sun.col[2] = (c & 255) / 255 * k;
    const tz = /** @type {number} */ (look.sunZ), L = Math.hypot(dx, dy, tz);
    sun.toL[0] = -dx / L; sun.toL[1] = -dy / L; sun.toL[2] = tz / L;
    sun.on = true; stats.sun = true;
    // beam + landing-patch colour: the room's env.shaft (or ?shaftcolor=), else the sun's own
    const so = urlEnv.shaftcolor !== undefined ? { color: urlEnv.shaftcolor, intensity: env.shaftOverride?.intensity } : env.shaftOverride;
    if (so) { const si = (so.intensity ?? s.intensity) * /** @type {number} */ (look.sunK); col01(so.color, env.shaftCol); env.shaftCol[0] *= si; env.shaftCol[1] *= si; env.shaftCol[2] *= si; }
    else env.shaftCol.set(sun.col);
    if (wasDir[0] !== dx || wasDir[1] !== dy || !sky) skyDirty = true;
  }

  // ---- passes -----------------------------------------------------------------------------
  function bindTex(prog, unit, name, tex, kind = gl.TEXTURE_2D) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.uniform1i(prog.u(name), unit);
  }
  function quad(prog, x, y, w, h, tw, th) {
    gl.uniform4f(prog.u('u_rect'), x, y, w, h); gl.uniform2f(prog.u('u_target'), tw, th);
    gl.bindVertexArray(G.vaoQuad); gl.drawArrays(gl.TRIANGLES, 0, 6); stats.drawCalls++;
  }
  function target(fb, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); }

  function passPolar() {
    stats.polarRebuilds = 0;
    if (!quality.pointShadows || !occ) return;
    let any = 0;
    for (let s = 0; s < MAX_SHADOW_ROWS; s++) {
      const o = s * 4;
      if (slots.dirty[s] && slots.last[s] === slots.frame) {
        plData[o] = slots.keyX[s] + 0.5; plData[o + 1] = slots.keyY[s] + 0.5; plData[o + 2] = slots.keyR[s]; plData[o + 3] = 1;
        any++;
      } else plData[o + 3] = 0;
    }
    if (!any) return;
    target(G.fbPolar, G.polarA, MAX_SHADOW_ROWS);
    const pr = G.P.polar;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_occ', G.occTex);
    gl.uniform4i(pr.u('u_occRect'), occ.ox, occ.oy, occ.w, occ.h);
    gl.uniform4fv(pr.u('u_pl[0]'), plData);
    gl.uniform1i(pr.u('u_A'), G.polarA);
    quad(pr, 0, 0, G.polarA, MAX_SHADOW_ROWS, G.polarA, MAX_SHADOW_ROWS);
    for (let s = 0; s < MAX_SHADOW_ROWS; s++) if (plData[s * 4 + 3] > 0) slots.dirty[s] = 0;
    stats.polarRebuilds = any; stats.polarRebuildsTotal += any; slots.rebuilds += any;
  }

  function passGbuffer() {
    target(G.fbG, TARGET_W, TARGET_H);
    gl.clearBufferfv(gl.COLOR, 0, CLEAR0);
    gl.clearBufferfv(gl.COLOR, 1, CLEAR1);
    gl.clearBufferfv(gl.COLOR, 2, CLEAR2);
    gl.clearBufferfv(gl.DEPTH, 0, CLEARD);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    const pr = G.P.gbuf;
    gl.useProgram(pr.p);
    gl.uniform2iv(pr.u('u_layerCam[0]'), layerCam);
    gl.uniform2f(pr.u('u_target'), TARGET_W, TARGET_H);
    gl.uniform1i(pr.u('u_th'), TARGET_H);
    gl.bindVertexArray(G.vaoInst);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.vbo);
    for (let page = 0; page < buckets.length; page++) {
      const b = buckets[page];
      if (!b || b.n === 0) continue;
      const pg = atlas.pages[page] ?? atlas.pages[0];
      if (!pg) continue;
      bindTex(pr, 0, 'u_color', pg.color); bindTex(pr, 1, 'u_data', pg.data);
      gl.bufferData(gl.ARRAY_BUFFER, b.u32, gl.STREAM_DRAW, 0, b.n * WORDS);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b.n); stats.drawCalls++;
    }
    gl.disable(gl.DEPTH_TEST);
  }

  /** shared sky-map uniforms (light + composite) */
  function skyUniforms(pr, unit) {
    bindTex(pr, unit, 'u_sky', G.skyTex);
    gl.uniform1i(pr.u('u_skyOn'), sky ? 1 : 0);
    gl.uniform1i(pr.u('u_skyW'), SKY_TEX_W);
    gl.uniform1i(pr.u('u_skyCols'), sky ? sky.cols : 0);
    gl.uniform4f(pr.u('u_skyBasis'), sky ? sky.dx : 0, sky ? sky.dy : 1, sky ? sky.sMin : 0, 0);
    gl.uniform1f(pr.u('u_skin'), /** @type {number} */ (look.skin));
    gl.uniform1f(pr.u('u_shadowLevels'), /** @type {number} */ (look.shadowLevels));
    gl.uniform1f(pr.u('u_sunSoak'), /** @type {number} */ (look.sunSoak));
  }

  function passLight(code) {
    target(G.fbLit, TARGET_W, TARGET_H);
    const pr = G.P.light;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_g0', G.g0); bindTex(pr, 1, 'u_g1', G.g1); bindTex(pr, 2, 'u_g2', G.g2); bindTex(pr, 3, 'u_mat', G.matTex);
    bindTex(pr, 4, 'u_occ', G.occTex); bindTex(pr, 5, 'u_polar', G.polarTex); skyUniforms(pr, 6);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, G.ubo);
    gl.uniform1i(pr.u('u_th'), TARGET_H); gl.uniform1i(pr.u('u_view'), code);
    gl.uniform1i(pr.u('u_A'), G.polarA); gl.uniform1i(pr.u('u_pcf'), quality.pcf);
    gl.uniform1i(pr.u('u_pcss'), quality.pcss ? 1 : 0); gl.uniform1f(pr.u('u_lightSize'), look.lightSize); gl.uniform1f(pr.u('u_shadowLevelsHi'), look.shadowLevelsHi);
    gl.uniform1i(pr.u('u_shadowOn'), quality.pointShadows && occ ? 1 : 0);
    gl.uniform2i(pr.u('u_playCam'), layerCam[LAYER.PLAY * 2], layerCam[LAYER.PLAY * 2 + 1]);
    if (occ) gl.uniform4i(pr.u('u_occRect'), occ.ox, occ.oy, occ.w, occ.h); else gl.uniform4i(pr.u('u_occRect'), 0, 0, 0, 0);
    gl.uniform3fv(pr.u('u_ambient'), env.ambient); gl.uniform3fv(pr.u('u_void'), env.voidColor);
    gl.uniform3fv(pr.u('u_sunCol'), sun.col);
    gl.uniform4f(pr.u('u_sun'), sun.toL[0], sun.toL[1], sun.toL[2], sun.on ? 1 : 0);
    gl.uniform1f(pr.u('u_emissive'), look.emissive); gl.uniform1f(pr.u('u_shoulder'), look.shoulder);
    gl.uniform1f(pr.u('u_store'), G.store); gl.uniform1f(pr.u('u_wrap'), look.wrap); gl.uniform1f(pr.u('u_backZ'), look.backZ);
    gl.uniform1f(pr.u('u_farAmbient'), look.farAmbient); gl.uniform1f(pr.u('u_rimK'), look.rimK);
    gl.uniform1f(pr.u('u_specK'), look.specK); gl.uniform1f(pr.u('u_penumbra'), look.penumbra);
    gl.uniform1f(pr.u('u_sunFar'), look.sunFar); gl.uniform1f(pr.u('u_falloff'), look.falloff); gl.uniform1f(pr.u('u_soak'), look.soak);
    gl.uniform3fv(pr.u('u_shaftCol'), env.shaftCol);
    gl.uniform1f(pr.u('u_landK'), look.landK); gl.uniform1f(pr.u('u_landDepth'), Math.max(1, look.landDepth));
    gl.uniform1f(pr.u('u_landReach'), Math.max(1, look.landReach)); gl.uniform1f(pr.u('u_landBands'), look.landBands);
    gl.uniform1f(pr.u('u_barSoft'), look.barSoft);
    gl.uniform1f(pr.u('u_lightK'), look.lightK);
    gl.uniform1f(pr.u('u_shaftSoftL'), look.shaftSoft);
    const rk = heroRim.on ? /** @type {number} */ (look.heroRimK) : 0;
    gl.uniform4f(pr.u('u_heroRim'), heroRim.r, heroRim.g, heroRim.b, rk);
    gl.uniform2i(pr.u('u_heroRimDir'), heroRim.dx, heroRim.dy);
    gl.uniform2f(pr.u('u_heroL'), look.heroLo, look.heroHi);
    quad(pr, 0, 0, TARGET_W, TARGET_H, TARGET_W, TARGET_H);
  }

  const bloomOff = new Int32Array(2);
  function passBloom() {
    const levels = Math.max(2, Math.min(4, quality.bloomLevels));
    const B = G.bloom;
    bloomOff[0] = layerCam[LAYER.PLAY * 2] & 15; bloomOff[1] = layerCam[LAYER.PLAY * 2 + 1] & 15;
    // extract -> level 1 down
    let pr = G.P.bex;
    target(B[0].fbDown, B[0].w, B[0].h);
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_lit', G.litTex); bindTex(pr, 1, 'u_g0', G.g0); bindTex(pr, 2, 'u_g1', G.g1);
    gl.uniform2i(pr.u('u_off'), bloomOff[0], bloomOff[1]);
    gl.uniform2i(pr.u('u_tsize'), TARGET_W, TARGET_H);
    gl.uniform1f(pr.u('u_load'), 1 / G.store); gl.uniform1f(pr.u('u_thresh'), look.bloomThreshold); gl.uniform1f(pr.u('u_glow'), look.glowK);
    quad(pr, 0, 0, B[0].w, B[0].h, B[0].w, B[0].h);
    pr = G.P.bdown;
    gl.useProgram(pr.p);
    for (let i = 1; i < levels; i++) {
      target(B[i].fbDown, B[i].w, B[i].h);
      bindTex(pr, 0, 'u_src', B[i - 1].down);
      gl.uniform2f(pr.u('u_srcSize'), B[i - 1].w, B[i - 1].h);
      quad(pr, 0, 0, B[i].w, B[i].h, B[i].w, B[i].h);
    }
    pr = G.P.bup;
    gl.useProgram(pr.p);
    for (let i = levels - 2; i >= 0; i--) {
      const src = i === levels - 2 ? B[i + 1].down : /** @type {WebGLTexture} */ (B[i + 1].up);
      target(B[i].fbUp, B[i].w, B[i].h);
      bindTex(pr, 0, 'u_src', src); bindTex(pr, 1, 'u_base', B[i].down);
      gl.uniform2f(pr.u('u_srcSize'), B[i + 1].w, B[i + 1].h);
      gl.uniform1f(pr.u('u_baseK'), 1.0);
      quad(pr, 0, 0, B[i].w, B[i].h, B[i].w, B[i].h);
    }
  }

  function passComposite(code, bloomOn) {
    target(G.fbComp, TARGET_W, TARGET_H);
    const pr = G.P.comp;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_lit', G.litTex); bindTex(pr, 1, 'u_g0', G.g0); bindTex(pr, 2, 'u_g2', G.g2);
    bindTex(pr, 3, 'u_bloom', /** @type {WebGLTexture} */ (G.bloom[0].up)); skyUniforms(pr, 4); bindTex(pr, 5, 'u_mat', G.matTex);
    gl.uniform1i(pr.u('u_th'), TARGET_H); gl.uniform1i(pr.u('u_view'), code);
    gl.uniform1i(pr.u('u_bloomOn'), bloomOn ? 1 : 0); gl.uniform1i(pr.u('u_tick'), tick);
    gl.uniform2iv(pr.u('u_layerCam[0]'), layerCam);
    gl.uniform2i(pr.u('u_bloomOff'), bloomOff[0], bloomOff[1]);
    gl.uniform2f(pr.u('u_bloomSize'), G.bloom[0].w, G.bloom[0].h);
    gl.uniform1f(pr.u('u_load'), 1 / G.store); gl.uniform1f(pr.u('u_store'), G.store);
    gl.uniform3fv(pr.u('u_fogCols[0]'), env.fogCols); gl.uniform3fv(pr.u('u_fgCol'), env.fgColor);
    gl.uniform3fv(pr.u('u_shaftCol'), env.shaftCol); gl.uniform3fv(pr.u('u_gain'), env.gain); gl.uniform3fv(pr.u('u_lift'), env.lift);
    gl.uniform4f(pr.u('u_sun'), sun.toL[0], sun.toL[1], sun.toL[2], sun.on ? 1 : 0);
    gl.uniform1fv(pr.u('u_fogAmt[0]'), fogArr);
    gl.uniform1fv(pr.u('u_sat[0]'), satArr); gl.uniform1fv(pr.u('u_air[0]'), airArr);
    gl.uniform1f(pr.u('u_shaftK'), look.shaftK); gl.uniform1f(pr.u('u_shaftBands'), look.shaftBands);
    gl.uniform1f(pr.u('u_shaftNoise'), look.shaftNoise); gl.uniform1f(pr.u('u_dustK'), look.dustK);
    gl.uniform1f(pr.u('u_dustDensity'), look.dustDensity); gl.uniform1f(pr.u('u_bloomK'), env.bloomK);
    gl.uniform1f(pr.u('u_fogGrad'), look.fogGrad); gl.uniform1f(pr.u('u_horizon'), look.horizon); gl.uniform1f(pr.u('u_vignette'), look.vignette);
    gl.uniform1f(pr.u('u_shaftOpen'), look.shaftOpen); gl.uniform1f(pr.u('u_shaftWide'), Math.max(1, look.shaftWide));
    gl.uniform1f(pr.u('u_bloomFar'), look.bloomFar);
    gl.uniform1f(pr.u('u_shaftSoft'), look.shaftSoft); gl.uniform1f(pr.u('u_glowLit'), look.glowLit);
    if (occ) gl.uniform4i(pr.u('u_occRect'), occ.ox, occ.oy, occ.w, occ.h); else gl.uniform4i(pr.u('u_occRect'), 0, 0, 0, 0);
    // the fog band sits where it would on screen with the camera mid-room, fixed in each layer's world px
    const cMid = Math.max(0, roomH - VIEW_H) / 2;
    for (let l = 0; l < LAYER_COUNT; l++) bandArr[l] = Math.floor(cMid * env.parallax[l][1]) - MARGIN;
    gl.uniform1fv(pr.u('u_bandY[0]'), bandArr); gl.uniform1f(pr.u('u_fogAnchor'), look.fogAnchor);
    quad(pr, 0, 0, TARGET_W, TARGET_H, TARGET_W, TARGET_H);
  }

  /** does this frame need the post pass for view `code`? (no water in the room and no shimmer = no pass, no cost) */
  function postWanted(code) {
    if (code === VIEW_CODE.water || code === VIEW_CODE.waterid) return true;
    if (code !== 0 && code !== 1) return false;
    return (!!water && look.waterK > 0) || nShim > 0;
  }
  function passPost(code) {
    target(G.fbPost, TARGET_W, TARGET_H);
    const pr = G.P.post;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_comp', G.compTex); bindTex(pr, 1, 'u_g0', G.g0); bindTex(pr, 2, 'u_g2', G.g2); bindTex(pr, 3, 'u_mat', G.matTex);
    bindTex(pr, 4, 'u_wmap', G.waterTex);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, G.ubo);
    const life = Math.max(1, look.rippleLife);
    let n = 0;
    for (let i = 0; i < ripN; i++) {
      const age = tick - ripT[i];
      if (age < 0 || age >= life) continue;          // not born yet at this tick, or gone
      ripData[n * 4] = ripX[i] + 0.5; ripData[n * 4 + 1] = ripY[i] + 0.5; ripData[n * 4 + 2] = age; ripData[n * 4 + 3] = ripS[i]; n++;
    }
    stats.ripples = n;
    gl.uniform1i(pr.u('u_th'), TARGET_H); gl.uniform1i(pr.u('u_view'), code); gl.uniform1i(pr.u('u_tick'), tick);
    gl.uniform1i(pr.u('u_waterOn'), water && look.waterK > 0 ? 1 : 0);
    gl.uniform1i(pr.u('u_nRip'), n); gl.uniform1i(pr.u('u_nShim'), nShim);
    gl.uniform1i(pr.u('u_wScale'), Math.max(1, look.waterScale)); gl.uniform1i(pr.u('u_wHold'), Math.max(1, look.waterHold));
    gl.uniform1i(pr.u('u_shimHold'), Math.max(1, look.shimmerHold));
    gl.uniform2i(pr.u('u_playCam'), layerCam[LAYER.PLAY * 2], layerCam[LAYER.PLAY * 2 + 1]);
    gl.uniform2i(pr.u('u_tsize'), TARGET_W, TARGET_H);
    if (water) gl.uniform4i(pr.u('u_wRect'), water.ox, water.oy, water.w, water.h); else gl.uniform4i(pr.u('u_wRect'), 0, 0, 0, 0);
    if (n) gl.uniform4fv(pr.u('u_rip[0]'), ripData, 0, n * 4);
    if (nShim) { gl.uniform4fv(pr.u('u_shim[0]'), shimData, 0, nShim * 4); gl.uniform1fv(pr.u('u_shimK[0]'), shimK, 0, nShim); }
    gl.uniform3fv(pr.u('u_wTint'), env.waterTint); gl.uniform3fv(pr.u('u_wRing'), env.waterRing);
    gl.uniform1f(pr.u('u_wReflect'), look.waterReflect); gl.uniform1f(pr.u('u_wTintAmt'), look.waterTintAmt);
    gl.uniform1f(pr.u('u_wDark'), look.waterDark); gl.uniform1f(pr.u('u_wDeep'), look.waterDeep);
    gl.uniform1f(pr.u('u_wFade'), Math.max(1, look.waterFade)); gl.uniform1f(pr.u('u_wBands'), look.waterBands);
    gl.uniform1f(pr.u('u_wWobble'), look.waterWobble); gl.uniform1f(pr.u('u_wGlint'), look.waterGlint);
    gl.uniform1f(pr.u('u_wGlintMax'), look.waterGlintMax); gl.uniform1f(pr.u('u_wRingK'), look.waterRing);
    gl.uniform1f(pr.u('u_ripSpeed'), look.rippleSpeed); gl.uniform1f(pr.u('u_ripLife'), life);
    gl.uniform1f(pr.u('u_wAnchor'), look.waterAnchor); gl.uniform1f(pr.u('u_store'), G.store);
    gl.uniform1f(pr.u('u_wFar'), look.waterFar); gl.uniform1f(pr.u('u_wFarScale'), Math.max(1, look.waterFarScale));
    gl.uniform1f(pr.u('u_wFarSkip'), Math.max(0, Math.round(look.waterFarSkip))); gl.uniform1f(pr.u('u_wRefMax'), look.waterRefMax);
    const nws = look.waterShadowK > 0 ? nWSh : 0;
    gl.uniform1i(pr.u('u_nWSh'), nws);
    if (nws) { gl.uniform4fv(pr.u('u_wSh[0]'), wShData, 0, nws * 4); gl.uniform3fv(pr.u('u_wShCol'), wShCol); }
    quad(pr, 0, 0, TARGET_W, TARGET_H, TARGET_W, TARGET_H);
  }

  function passSnap(code, fromPost) {
    target(G.fbOut, TARGET_W, TARGET_H);
    const pr = G.P.snap;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_comp', fromPost ? G.postTex : G.compTex); bindTex(pr, 1, 'u_pal', G.palTex); bindTex(pr, 2, 'u_lut', G.lutTex, gl.TEXTURE_3D);
    bindTex(pr, 3, 'u_g2', G.g2); bindTex(pr, 4, 'u_g0', G.g0); bindTex(pr, 5, 'u_mat', G.matTex);
    gl.uniform1i(pr.u('u_cyanGuard'), look.cyanGuard > 0 ? 1 : 0);
    // the ramp snap is the snap half of the hero's light treatment: herohi=0 (the R4 look, r4fix hero-ink's control) turns both off
    gl.uniform1i(pr.u('u_heroRamp'), look.heroRamp > 0 && look.heroHi > 0 ? 1 : 0);
    gl.uniform1i(pr.u('u_heroRamps'), HERO_RAMPS.length);
    gl.uniform3fv(pr.u('u_heroPal[0]'), HERO_PAL); gl.uniform1iv(pr.u('u_heroOff[0]'), HERO_OFF);
    gl.uniform2iv(pr.u('u_layerCam[0]'), layerCam);
    gl.uniform1i(pr.u('u_th'), TARGET_H);
    gl.uniform1i(pr.u('u_snap'), code === 0 && palette.length > 0 ? 1 : 0);
    gl.uniform1f(pr.u('u_load'), 1 / G.store);
    quad(pr, 0, 0, TARGET_W, TARGET_H, TARGET_W, TARGET_H);
  }

  function passHud() {
    target(G.fbHud, VIEW_W, VIEW_H);
    gl.clearBufferfv(gl.COLOR, 0, CLEAR0);
    if (!hudOn || hud.n === 0) return;
    const pr = G.P.hud;
    gl.useProgram(pr.p);
    gl.uniform2iv(pr.u('u_layerCam[0]'), zeroCam);
    gl.uniform2f(pr.u('u_target'), VIEW_W, VIEW_H);
    gl.uniform1i(pr.u('u_th'), VIEW_H);
    gl.bindVertexArray(G.vaoInst);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, hud.u32, gl.STREAM_DRAW, 0, hud.n * WORDS);
    // runs of consecutive instances that share a page (painter's order is list order)
    let start = 0, curPage = -1;
    for (let i = 0; i <= hud.n; i++) {
      const pgi = i < hud.n ? hud.page[i] : -2;
      if (i < hud.n && (pgi < 0 || pgi === curPage || curPage < 0)) { if (curPage < 0 && pgi >= 0) curPage = pgi; continue; }
      if (i > start) {
        const pg = atlas.pages[curPage < 0 ? 0 : curPage];
        if (pg) bindTex(pr, 0, 'u_color', pg.color);
        gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_INT, WORDS * 4, start * WORDS * 4);
        gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_INT, WORDS * 4, start * WORDS * 4 + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, i - start); stats.drawCalls++;
      }
      start = i; curPage = pgi;
    }
    gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_INT, WORDS * 4, 0);
    gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_INT, WORDS * 4, 16);
  }

  /** passes 1-5 for one view code (polar rows are built once per frame in prepareFrame) */
  function runScene(code) {
    passGbuffer();
    passLight(code);
    const bloomOn = (code === 0 || code === 1 || code === VIEW_CODE.bloom || code === VIEW_CODE.water) && look.bloomK !== 0 && env.bloomK > 0;
    if (bloomOn) passBloom();
    passComposite(code, bloomOn);
    const post = postWanted(code);
    if (post) passPost(code);
    stats.post = post;
    passSnap(code, post);
  }

  function present() {
    const dpr = (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1;
    let cw = Math.max(1, Math.round((canvas.clientWidth || VIEW_W) * dpr)), ch = Math.max(1, Math.round((canvas.clientHeight || VIEW_H) * dpr));
    // R4-fix (perf-bugs): a window smaller than one 640x360 frame used to CROP it (no HUD, no hero at 300x200).
    // The backing store then stays one internal frame and the page shrinks it to fit (index.html: object-fit: contain).
    const shrunk = cw < VIEW_W || ch < VIEW_H;
    if (shrunk) { cw = VIEW_W; ch = VIEW_H; }
    stats.shrunk = shrunk;
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const k = opts.scale && opts.scale > 0 ? opts.scale | 0 : Math.max(1, Math.floor(Math.min(cw / VIEW_W, ch / VIEW_H)));
    stats.scale = k;
    const dw = VIEW_W * k, dh = VIEW_H * k, dx = Math.floor((cw - dw) / 2), dy = Math.floor((ch - dh) / 2);
    for (let l = 0; l < LAYER_COUNT; l++) {
      const kl = quality.perLayerFrac ? l : LAYER.PLAY;
      const fx = cam.x * env.parallax[kl][0], fy = cam.y * env.parallax[kl][1];
      shiftArr[l * 2] = Math.min(k, Math.round((fx - Math.floor(fx)) * k));
      shiftArr[l * 2 + 1] = Math.min(k, Math.round((fy - Math.floor(fy)) * k));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(env.voidColor[0] * 0.5, env.voidColor[1] * 0.5, env.voidColor[2] * 0.5, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const pr = G.P.present;
    gl.useProgram(pr.p);
    bindTex(pr, 0, 'u_src', G.outTex); bindTex(pr, 1, 'u_hud', G.hudTex);
    gl.uniform4f(pr.u('u_dst'), dx, dy, dw, dh);
    gl.uniform2i(pr.u('u_srcSize'), TARGET_W, TARGET_H); gl.uniform2i(pr.u('u_hudSize'), VIEW_W, VIEW_H);
    gl.uniform2iv(pr.u('u_shift[0]'), shiftArr);
    gl.uniform1i(pr.u('u_ch'), ch); gl.uniform1i(pr.u('u_k'), k); gl.uniform1i(pr.u('u_hudOn'), hudOn ? 1 : 0);
    gl.uniform1i(pr.u('u_perLayer'), quality.perLayerFrac ? 1 : 0);
    gl.uniform1f(pr.u('u_fade'), Math.max(0, Math.min(1, fade)));
    quad(pr, dx, dy, dw, dh, cw, ch);
  }

  /** once per frame: cull/sort/cap lights, shadow slots, UBO, room-static maps, dirty polar rows */
  function prepareFrame() {
    const camX = layerCam[LAYER.PLAY * 2], camY = layerCam[LAYER.PLAY * 2 + 1];
    lights.select(camX, camY, TARGET_W, TARGET_H, quality.maxLights);
    stats.shadowLights = lights.assignShadows(slots, quality.pointShadows && occ ? quality.shadowRows : 0);
    stats.lights = lights.pack(uboData, camX, camY);
    // R4-fix (perf-bugs): how many in-view lights lost their place to the tier's cap this frame. The order is
    // lights.js select(): squared distance from the view centre / summed intensity, ties by insertion order, so
    // the far, dim lights at the frame's edge go first and a light near the hero is the last to go.
    stats.lightsDropped = lights.dropped;
    gl.bindBuffer(gl.UNIFORM_BUFFER, G.ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, uboData);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    if (skyDirty) {
      sky = sun.on && occ ? buildSkyMap(occ, sun.dirX, sun.dirY) : null;
      uploadSky(); skyDirty = false;
    }
    for (let i = 0; i < 8; i++) fogArr[i] = Math.max(0, Math.min(1, env.fogAmt[i] * /** @type {number} */ (look.fogK)));
    // room-static shimmer regions join the frame's list (after the game's own, same cap)
    if (look.shimmerK > 0) for (const s of envShimmer) pushShimmer(s.x, s.y, s.w, s.h, s.k ?? 1);
    stats.shimmer = nShim;
    const sat = /** @type {number[]} */ (look.sat), air = /** @type {number[]} */ (look.air);
    for (let i = 0; i < 3; i++) satArr[i] = sat[i];
    for (let i = 0; i < 5; i++) airArr[i] = air[i];
    passPolar();
  }

  /** read the 640x360 interior of the last scene run, rows top-down */
  const readBuf = new Uint8Array(VIEW_W * VIEW_H * 4), hudBuf = new Uint8Array(VIEW_W * VIEW_H * 4);
  function readTarget(fb, x, y, into) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.readPixels(x, y, VIEW_W, VIEW_H, gl.RGBA, gl.UNSIGNED_BYTE, into);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  let capCanvas = /** @type {HTMLCanvasElement | null} */ (null);

  function pushShimmer(x, y, w, h, k) {
    const kk = k * /** @type {number} */ (look.shimmerK);
    if (nShim >= MAX_SHIMMER || !(w > 0 && h > 0) || !(kk > 0)) return false;
    const cx = layerCam[LAYER.PLAY * 2], cy = layerCam[LAYER.PLAY * 2 + 1];
    if (x >= cx + TARGET_W || y >= cy + TARGET_H || x + w <= cx || y + h <= cy) return false;   // off view
    shimData[nShim * 4] = Math.round(x); shimData[nShim * 4 + 1] = Math.round(y); shimData[nShim * 4 + 2] = Math.round(w); shimData[nShim * 4 + 3] = Math.round(h);
    shimK[nShim] = Math.min(1, kk); nShim++;
    return true;
  }

  /** queue one light (positional core of addLight) */
  function queueLight(x, y, z, radius, color, intensity, flicker, castsShadow, dirX, dirY, cosIn, cosOut, slatS = 0, slatD = 0, slatK = 0, slatP = 0) {
    const k = intensity * flickerFactor(x, y, tick, flicker);
    lights.add(x, y, z, radius, ((color >> 16) & 255) / 255 * k, ((color >> 8) & 255) / 255 * k, (color & 255) / 255 * k, castsShadow, dirX, dirY, cosIn, cosOut, slatS, slatD, slatK, slatP);
  }

  // ---- public API ---------------------------------------------------------------------------
  const r = {
    gl, atlas, stats, VIEWS, IF,
    get view() { return view; },
    get quality() { return quality.name; },
    /** the merged look values in use (read-only copy) */
    look: () => ({ ...look }),

    /**
     * Set the snap palette (a realm set's colours). LUTs are cached per palette + options; a miss
     * builds synchronously (deterministic). Realm palettes are prefetched in a worker.
     * @param {number[]} colors 0xRRGGBB
     */
    setPalette(colors) {
      const rp = runtimePalette(colors);
      const key = paletteKey(rp.palette, lutOpts);
      let entry = lutCache.get(key);
      if (!entry) { entry = { lut: buildLut(rp.palette, lutOpts).lut, palette: rp.palette, source: 'main' }; lutCache.set(key, entry); }
      else if (entry.source !== 'main') entry = { ...entry, source: `${entry.source}+cache` };
      lutEntry = entry; palette = entry.palette;
      uploadPalette();
      stats.lutSource = entry.source;
      paletteInfo = { colours: palette.length, merged: rp.merged.length, deadZone: lutOpts.deadZone, maxDist: lutOpts.maxDist, hueK: lutOpts.hueK, hueL: lutOpts.hueL, source: entry.source };
      prefetchRealms();
    },
    paletteInfo: () => paletteInfo,
    prefetchPalette,
    /** Resolves when every LUT prefetch in flight has landed in the cache. */
    whenLutsReady: () => Promise.all([...lutPending.values()]).then(() => undefined),

    /** @param {import('../world/room.js').RoomEnv & { sun?: SunInst | null, bloomK?: number }} e */
    setEnv(e) {
      const x = /** @type {any} */ (e);
      // per-room look (R4): rebuilt from the defaults on EVERY setEnv, so one room's overrides never
      // leak into the next; the URL still wins (blind A/B). Legacy env.bloomK is a room look value too.
      const rl = sanitizeLook({ ...(x.bloomK !== undefined ? { bloomK: x.bloomK } : {}), ...(x.look ?? {}) });
      roomLook = rl.look; roomLookDropped = rl.dropped; stats.lookDropped = rl.dropped;
      rebuildLook();
      const amb = urlEnv.ambient ?? e.ambient, ak = /** @type {number} */ (look.ambientK);
      env.ambient[0] = amb[0] * ak; env.ambient[1] = amb[1] * ak; env.ambient[2] = amb[2] * ak;
      col01(toInt(e.voidColor), env.voidColor); col01(urlEnv.fogcolor ?? toInt(e.fogColor), env.fogColor); col01(toInt(e.fgColor), env.fgColor);
      const fa = urlEnv.fogamt ?? e.fogAmt;
      for (let i = 0; i < LAYER_COUNT; i++) {
        env.fogAmt[i] = fa[i] ?? 0; env.parallax[i][0] = e.parallax[i][0]; env.parallax[i][1] = e.parallax[i][1];
        // fog colour per layer: env.fogColors[i] (null / missing = the room's fogColor); ?fogcolor= sets all
        const fc = urlEnv.fogcolor === undefined && Array.isArray(x.fogColors) && x.fogColors[i] != null ? toInt(x.fogColors[i]) : null;
        if (fc === null) env.fogCols.set(env.fogColor, i * 3); else col01(fc, env.fogCols, i * 3);
      }
      env.voidInt = toInt(e.voidColor);
      env.bloomK = /** @type {number} */ (look.bloomK);
      sun.envKey = x.key ?? null;
      if (x.sun !== undefined) sun.override = x.sun;
      // grade (no blind verdict yet): env.grade { gain, lift } / ?gain= ?lift= replace the derived one
      // (gain toward the key colour by gradeK, lift toward the fog colour by liftK)
      const key = sun.envKey, gk = /** @type {number} */ (look.gradeK), lk = /** @type {number} */ (look.liftK);
      const gain = urlEnv.gain ?? x.grade?.gain, lift = urlEnv.lift ?? x.grade?.lift;
      if (Array.isArray(gain) && gain.length === 3) env.gain.set(gain);
      else if (key && key.color) {
        const c = toInt(key.color), kr = ((c >> 16) & 255) / 255, kg = ((c >> 8) & 255) / 255, kb = (c & 255) / 255, m = Math.max(kr, kg, kb, 1e-3);
        env.gain[0] = 1 + (kr / m - 1) * gk; env.gain[1] = 1 + (kg / m - 1) * gk; env.gain[2] = 1 + (kb / m - 1) * gk;
      } else { env.gain[0] = 1; env.gain[1] = 1; env.gain[2] = 1; }
      if (Array.isArray(lift) && lift.length === 3) env.lift.set(lift);
      else { env.lift[0] = env.fogColor[0] * lk; env.lift[1] = env.fogColor[1] * lk; env.lift[2] = env.fogColor[2] * lk; }
      // shafts: env.shaft { color, intensity? } colours the beam AND its landing patch (default: the sun's)
      env.shaftOverride = x.shaft && x.shaft.color !== undefined ? { color: toInt(x.shaft.color), intensity: x.shaft.intensity } : null;
      // water: env.water { tint, ring } (colours). Defaults derive from the fog colour: the tint is its hue
      // at full value (a multiply), the ring a lighter haze. No blind verdict yet.
      const fm = Math.max(env.fogColor[0], env.fogColor[1], env.fogColor[2], 1e-3);
      const wt = urlEnv.watertint ?? (x.water?.tint !== undefined ? toInt(x.water.tint) : null);
      if (wt === null) { env.waterTint[0] = env.fogColor[0] / fm; env.waterTint[1] = env.fogColor[1] / fm; env.waterTint[2] = env.fogColor[2] / fm; }
      else { col01(wt, env.waterTint); const m = Math.max(env.waterTint[0], env.waterTint[1], env.waterTint[2], 1e-3); env.waterTint[0] /= m; env.waterTint[1] /= m; env.waterTint[2] /= m; }
      const wr = urlEnv.waterring ?? (x.water?.ring !== undefined ? toInt(x.water.ring) : null);
      if (wr === null) { env.waterRing[0] = Math.min(1, env.fogColor[0] * 1.6 + 0.1); env.waterRing[1] = Math.min(1, env.fogColor[1] * 1.6 + 0.1); env.waterRing[2] = Math.min(1, env.fogColor[2] * 1.6 + 0.1); }
      else col01(wr, env.waterRing);
      // room-static heat-shimmer regions: env.shimmer [{ x, y, w, h, k? }] in world px
      envShimmer = Array.isArray(x.shimmer) ? x.shimmer.filter((s) => s && s.w > 0 && s.h > 0).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, k: s.k })) : [];
      resolveSun();
    },
    /** Keys of the last setEnv's env.look that were dropped (unknown name or wrong shape). */
    lookDropped: () => roomLookDropped.slice(),
    /** Override the room's directional key (null = no sun; undefined = back to env.key). @param {SunInst | null | undefined} s */
    setSun(s) { sun.override = s; resolveSun(); },

    /**
     * Upload a room's baked layers as chunks (replaces the previous room's), and derive the
     * room-static occluder mask (play-layer OCCLUDER materials). Synchronous.
     * @param {{ layer: number, buf: import('../art/pixelbuf.js').PixelBuf, x: number, y: number }[]} layers
     */
    setRoom(layers) {
      // R5 (perf-bugs: one long frame per door): a room prepared ahead (prepareRoom, e.g. on an earlier frame of the
      // door fade) only uploads here; raw layers are prepared now, as before
      const P = /** @type {any} */ (layers).prepared ? /** @type {any} */ (layers) : r.prepareRoom(layers);
      const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
      atlas.clearGroup('room');
      chunks = [];
      roomLayers = P.layers;
      roomH = P.roomH;
      for (const c of P.boxes) {
        const region = atlas.addRect(c.buf, c.bx, c.by, c.w, c.h, 'room');
        chunks.push({ layer: c.layer, x: c.x, y: c.y, w: c.w, h: c.h, region });
      }
      stats.chunks = chunks.length;
      occ = P.occ; uploadOcc();
      water = P.water; uploadWater();
      skyDirty = true;
      slots.invalidate();
      slots.reset();
      ripN = 0; ripHead = 0;          // ripples belong to the room they were made in
      stats.setRoomMs = typeof performance !== 'undefined' ? Math.round((performance.now() - t0) * 10) / 10 : 0;
    },
    /**
     * R5: the CPU half of setRoom, with no GL call: chunk bounds, the occluder mask and the water map. Call it on an
     * earlier frame than the switch (the door fade has several) and hand the result to setRoom, which then only
     * uploads. The buffers must not be repainted in between.
     * @param {{ layer: number, buf: import('../art/pixelbuf.js').PixelBuf, x: number, y: number }[]} layers
     */
    prepareRoom(layers) {
      const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
      let rh = 0;
      for (const L of layers) if (L.layer === LAYER.PLAY) rh = Math.max(rh, L.y + L.buf.h);
      const boxes = [];
      for (const L of layers) {
        for (let cy = 0; cy < L.buf.h; cy += CHUNK) for (let cx = 0; cx < L.buf.w; cx += CHUNK) {
          const bb = L.buf.bounds(cx, cy, CHUNK, CHUNK);
          if (!bb) continue;
          boxes.push({ buf: L.buf, layer: L.layer, bx: bb.x, by: bb.y, x: L.x + bb.x, y: L.y + bb.y, w: bb.w, h: bb.h });
        }
      }
      const out = { prepared: true, layers, roomH: rh, boxes, occ: buildOccluderMask(layers, matTable, LAYER.PLAY, maxTex), water: buildWaterMap(layers, matTable, LAYER.BACK, LAYER.FRONT, maxTex) };
      stats.prepareRoomMs = typeof performance !== 'undefined' ? Math.round((performance.now() - t0) * 10) / 10 : 0;
      return out;
    },
    /** Re-derive the occluder mask from the room's buffers (after destruction painted them). */
    invalidateOccluders() {
      occ = buildOccluderMask(roomLayers, matTable, LAYER.PLAY, maxTex);
      uploadOcc();
      water = buildWaterMap(roomLayers, matTable, LAYER.BACK, LAYER.FRONT, maxTex);
      uploadWater();
      skyDirty = true;
      slots.invalidate();
    },

    /**
     * Start a frame. camera = float world px of the view's top-left (play layer); tick = sim tick
     * (flicker, shafts, dust and any time-based look read this, never a clock).
     * @param {{ x: number, y: number }} camera @param {number} simTick
     */
    beginFrame(camera, simTick) {
      if ((simTick | 0) < tick) { ripN = 0; ripHead = 0; }   // the sim clock went back (scene restart): old ripples must not replay
      tick = simTick | 0;
      cam.x = camera.x; cam.y = camera.y;
      for (let l = 0; l < LAYER_COUNT; l++) {
        layerCam[l * 2] = Math.floor(camera.x * env.parallax[l][0]) - MARGIN;
        layerCam[l * 2 + 1] = Math.floor(camera.y * env.parallax[l][1]) - MARGIN;
      }
      for (let i = 0; i < buckets.length; i++) if (buckets[i]) buckets[i].n = 0;
      hud.n = 0; lights.clear(); stats.instances = 0; nShim = 0; nWSh = 0; instTag = 0; heroRim.on = false;
    },
    /**
     * R4-fix (LOCK 6.4): sprites queued while this is on are the hero's body. The light pass holds the light on their
     * non-emissive pixels between look.heroLo and look.heroHi and, when `rim` is given, paints the outermost pixel on
     * the side facing (dx, dy) with the rim colour. Call tagHero(true, rim) before the hero's draw and tagHero(false)
     * after it; the tag ends with the frame.
     * @param {boolean} on @param {{ color: number, dx: number, dy: number } | null} [rim] colour 0xRRGGBB; (dx, dy) the
     *   screen-space direction TO the room's cool light (y down), any length
     */
    tagHero(on, rim = null) {
      instTag = on ? IF.HERO : 0;
      if (on && rim) {
        heroRim.r = ((rim.color >> 16) & 255) / 255; heroRim.g = ((rim.color >> 8) & 255) / 255; heroRim.b = (rim.color & 255) / 255;
        heroRim.dx = Math.abs(rim.dx) > 0.3 ? Math.sign(rim.dx) : 0; heroRim.dy = Math.abs(rim.dy) > 0.3 ? Math.sign(rim.dy) : 0;
        heroRim.on = true;
      }
    },
    /** The sky / moon key's screen-space direction TO the light ({ dx, dy }, y down), or null when the room has none. */
    sunToLight: () => (sun.on ? { dx: -sun.dirX, dy: -sun.dirY } : null),
    /**
     * R4-fix (LOCK 4.4): a cast-shadow band across the water for THIS frame (the hub Wheel's spoke shadows). It
     * starts at world x on the first water row under it and slides `dxPerRow` px sideways per px of depth, widening
     * toward the viewer; drawn in `color` (the room's darkest water step) at look.waterShadowK. Up to 4 per frame.
     * @param {number} x world px (play layer) @param {number} dxPerRow @param {number} halfWidth px @param {number} color 0xRRGGBB
     */
    waterShadow(x, dxPerRow, halfWidth, color) {
      if (nWSh >= MAX_WATER_SHADOWS) return false;
      wShData[nWSh * 4] = x - layerCam[LAYER.PLAY * 2]; wShData[nWSh * 4 + 1] = dxPerRow; wShData[nWSh * 4 + 2] = halfWidth; wShData[nWSh * 4 + 3] = Math.min(1, /** @type {number} */ (look.waterShadowK));
      col01(color, wShCol); nWSh++;
      return true;
    },

    /** Queue every room chunk that overlaps the view. */
    drawChunks() {
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i], cx = layerCam[c.layer * 2], cy = layerCam[c.layer * 2 + 1];
        if (c.x >= cx + TARGET_W || c.y >= cy + TARGET_H || c.x + c.w <= cx || c.y + c.h <= cy) continue;
        pushWorld(c.region.page, c.x, c.y, c.w, c.h, c.region.x, c.region.y, c.layer, 0, 0, 0, WHITE_NO_EMIT);
      }
    },

    /**
     * Queue one sprite (positional; allocation-free). x, y: world px of the region's top-left.
     * @param {Region} reg @param {number} x @param {number} y @param {number} layer @param {number} [z] 0..255 within the layer
     * @param {boolean} [flipX] @param {number} [flash] 0xRRGGBB @param {number} [flashAmt] 0..1 @param {number} [tint] 0xRRGGBB multiply @param {number} [emissive] 0..1 added
     */
    sprite(reg, x, y, layer, z = 128, flipX = false, flash = 0xffffff, flashAmt = 0, tint = 0xffffff, emissive = 0) {
      x = Math.round(x); y = Math.round(y);
      const cx = layerCam[layer * 2], cy = layerCam[layer * 2 + 1];
      if (x >= cx + TARGET_W || y >= cy + TARGET_H || x + reg.w <= cx || y + reg.h <= cy) return;
      pushWorld(reg.page, x, y, reg.w, reg.h, reg.x, reg.y, layer, z, (flipX ? IF.FLIP_X : 0) | instTag,
        rgbaWord(flash, Math.round(Math.max(0, Math.min(1, flashAmt)) * 255)), rgbaWord(tint, Math.round(Math.max(0, Math.min(1, emissive)) * 255)));
    },
    /** Object form of sprite() (allocates if the caller builds literals per frame). @param {SpriteInst} s */
    drawSprite(s) { r.sprite(s.region, s.x, s.y, s.layer, s.z ?? 128, !!s.flipX, s.flash ?? 0xffffff, s.flashAmt ?? 0, s.tint ?? 0xffffff, s.emissive ?? 0); },

    /**
     * Solid-colour rectangle in the world (particles, debug boxes, placeholder shapes). Lit like art.
     * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} layer @param {number} z
     * @param {number} color 0xRRGGBB @param {number} mat material id 1..255 @param {number} [emissive] 0..1 @param {number} [height] px
     */
    rect(x, y, w, h, layer, z, color, mat, emissive = 0, height = 0) {
      x = Math.round(x); y = Math.round(y);
      pushWorld(0, x, y, w, h, 0, 0, layer, z, IF.SOLID, rgbaWord(color, mat || 255),
        ((Math.max(0, Math.min(255, height | 0))) | (Math.round(Math.max(0, Math.min(1, emissive)) * 255) << 8) | (128 << 16) | (128 << 24)) >>> 0);
    },
    /** One-pixel particle. */
    particle(x, y, layer, color, emissive = 0, mat = 160) { r.rect(x, y, 1, 1, layer, 200, color, mat, emissive, 0); },

    /**
     * Add a light for this frame (world px). Culled to the view and capped (32 Medium, 16 Low).
     * @param {LightInst} l
     */
    addLight(l) {
      if (l.kind === 'spot' || l.angle !== undefined) {
        r.spotLight(l.x, l.y, l.z ?? 24, l.radius, l.color, l.intensity, l.angle ?? 90, l.cone ?? 30, l.soft ?? 8, l.flicker ?? 0, !!l.castsShadow);
        return;
      }
      // kind 'bounce' (bake.js ground bounce under torches) is scaled by look.bounceK (R3 FIXER, review F5);
      // kind 'pool' (the floor pool under a lantern) by look.poolK (R4-fix). A light may carry a slat cookie:
      // slats { spacing (rad between bands), duty (dark share), depth (darkness), phase }.
      const k = l.kind === 'bounce' ? look.bounceK : l.kind === 'pool' ? look.poolK : 1;
      if (k <= 0) return;
      const s = /** @type {any} */ (l).slats;
      queueLight(l.x, l.y, l.z ?? 24, l.radius, l.color, l.intensity * k, l.flicker ?? 0, !!l.castsShadow, 0, 0, POINT_CONE, POINT_CONE,
        s ? s.spacing : 0, s ? s.duty ?? 0.3 : 0, s ? s.depth ?? 0.7 : 0, s ? s.phase ?? 0 : 0);
    },
    /** Positional point light (allocation-free). */
    light(x, y, z, radius, color, intensity, flicker = 0, castsShadow = false) {
      queueLight(x, y, z, radius, color, intensity, flicker, castsShadow, 0, 0, POINT_CONE, POINT_CONE);
    },
    /** Positional spot light: angle deg (screen, y down), cone half-angle deg, soft edge deg. */
    spotLight(x, y, z, radius, color, intensity, angle, cone = 30, soft = 8, flicker = 0, castsShadow = false) {
      const a = (angle * Math.PI) / 180;
      // cosOut < cosIn always: smoothstep(e0, e1) with e0 >= e1 is undefined in GLSL ES (cone 0, review nit)
      const cosIn = Math.cos((Math.max(0, cone - soft) * Math.PI) / 180), cosOut = Math.min(Math.cos((cone * Math.PI) / 180), cosIn - 1e-4);
      queueLight(x, y, z, radius, color, intensity, flicker, castsShadow, Math.cos(a), Math.sin(a), cosIn, cosOut);
    },

    /**
     * Start a ripple on the water under (x, y) (world px; an actor's foot, a drip, a splash). The rings
     * sit on the first water surface at or below y - 4 in that column (within 64 px), so a hero on a
     * walkway ripples the strip below it. Returns false (and does nothing) when there is no water there.
     * Pass the SIM tick the ripple starts on: the rings are drawn from (tick - simTick) only, which keeps
     * captures and bulk step(n) deterministic. At most 16 live ripples; the oldest is replaced.
     * @param {number} x @param {number} y @param {number} [strength] 0..1 @param {number} [simTick] default: the last frame's tick
     */
    ripple(x, y, strength = 1, simTick = tick) {
      const a = rippleAnchor(water, x, y);
      if (!a || !(strength > 0)) return false;
      const i = ripN < MAX_RIPPLES ? ripN++ : ripHead;
      ripHead = (i + 1) % MAX_RIPPLES;
      ripX[i] = a.cx; ripY[i] = a.cy; ripT[i] = simTick | 0; ripS[i] = Math.min(1, strength);
      return true;
    },
    /**
     * Water under a world pixel: { depth, surfaceY } (depth 0 = the surface row) or null when (x, y)
     * is not water. For game code that wants footsteps to splash only where there is water.
     * @param {number} x @param {number} y
     */
    waterAt(x, y) {
      if (!water) return null;
      const d = waterDepthAt(water, Math.round(x), Math.round(y));
      return d < 0 ? null : { depth: d, surfaceY: Math.round(y) - d };
    },
    /** The water surface a ripple at (x, y) would use ({ surfaceY, depth, cx, cy }) or null. */
    waterBelow: (x, y) => rippleAnchor(water, x, y),
    /**
     * Heat-shimmer region for THIS frame (world px rect; call between beginFrame and endFrame, like
     * addLight). Inside it pixels slide 1 px left / right in rising bands. Up to 8 regions per frame
     * (room-static ones from env.shimmer included); off-view regions are dropped.
     * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} [strength] 0..1
     */
    shimmer(x, y, w, h, strength = 1) { return pushShimmer(x, y, w, h, strength); },

    /** HUD draw list (640x360 screen px, painter's order, unlit, never shaken). */
    hud: {
      /** @param {Region} reg @param {number} x @param {number} y @param {boolean} [flipX] @param {number} [tint] */
      sprite(reg, x, y, flipX = false, tint = 0xffffff) { pushHud(reg.page, Math.round(x), Math.round(y), reg.w, reg.h, reg.x, reg.y, flipX ? IF.FLIP_X : 0, 0, rgbaWord(tint, 0)); },
      /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} color 0xRRGGBB */
      rect(x, y, w, h, color) { pushHud(-1, Math.round(x), Math.round(y), w, h, 0, 0, IF.SOLID, rgbaWord(color, 255), 0); },
    },

    /** Run the passes for the current view and present to the canvas. */
    endFrame() {
      if (lost) { stats.lost = true; return; }
      stats.drawCalls = 0;
      prepareFrame();
      runScene(VIEW_CODE[view] ?? 0);
      passHud();
      present();
    },

    /** @param {string} v */
    setView(v) { if (!VIEWS.includes(v)) throw new Error(`unknown view '${v}' (have ${VIEWS.join(' ')})`); view = v; },
    views: () => [...VIEWS],
    /** @param {boolean} on */
    setHud(on) { hudOn = !!on; },
    /** 0..1 fade to black in the present pass (room transitions) */
    setFade(f) { fade = f; },
    /** Whole-number upscale at runtime (R3 SHELL request): k >= 1 pins it, 0 = the largest that fits the canvas. @param {number} k */
    setScale(k) { opts.scale = k > 0 ? Math.floor(k) : 0; },
    /** Pin a quality tier ('low' | 'med' | 'high'); never changes inside a capture by itself. @param {string} q */
    setQuality(q) {
      quality = qualityOf(q); stats.quality = quality.name; stats.bloomLevels = quality.bloomLevels; stats.rc = quality.rc;
      ensurePolar(); slots.invalidate();
    },

    /**
     * Re-run the passes for `v` from the current frame's lists and read the 640x360 frame
     * (rows top-down, RGBA). 'final' includes the HUD. Changes nothing on screen.
     * @param {string} [v] @returns {{ w: number, h: number, rgba: Uint8Array }}
     */
    readFrame(v = 'final') {
      if (!(v in VIEW_CODE)) throw new Error(`unknown view '${v}' (have ${VIEWS.join(' ')})`);
      // R3 FIXER: a lost context used to read back an all-black frame silently, so two lost sides of a
      // determinism comparison matched vacuously. Tools see a clear error instead (info().render.lost).
      if (lost) throw new Error('renderer: cannot read a frame while the WebGL context is lost (info().render.lost is true)');
      const out = new Uint8Array(VIEW_W * VIEW_H * 4);
      runScene(VIEW_CODE[v]);
      readTarget(G.fbOut, MARGIN, MARGIN, readBuf);
      const withHud = v === 'final' && hudOn;
      if (withHud) { passHud(); readTarget(G.fbHud, 0, 0, hudBuf); }
      const row = VIEW_W * 4;
      for (let y = 0; y < VIEW_H; y++) {
        const src = (VIEW_H - 1 - y) * row, dst = y * row;
        out.set(readBuf.subarray(src, src + row), dst);
        if (withHud) for (let x = 0; x < row; x += 4) if (hudBuf[src + x + 3] > 127) { out[dst + x] = hudBuf[src + x]; out[dst + x + 1] = hudBuf[src + x + 1]; out[dst + x + 2] = hudBuf[src + x + 2]; }
        for (let x = 3; x < row; x += 4) out[dst + x] = 255;
      }
      if (v !== view) runScene(VIEW_CODE[view] ?? 0);
      return { w: VIEW_W, h: VIEW_H, rgba: out };
    },
    /** PNG data URL of readFrame(v). */
    capture(v = 'final') {
      const f = r.readFrame(v);
      if (!capCanvas) { capCanvas = document.createElement('canvas'); capCanvas.width = VIEW_W; capCanvas.height = VIEW_H; }
      const ctx = /** @type {CanvasRenderingContext2D} */ (capCanvas.getContext('2d'));
      ctx.putImageData(new ImageData(new Uint8ClampedArray(f.rgba.buffer), VIEW_W, VIEW_H), 0, 0);
      return capCanvas.toDataURL('image/png');
    },
    /** FNV-1a hex of readFrame(v).rgba */
    hash: (v = 'final') => fnv1aHex(r.readFrame(v).rgba),
    isLost: () => lost,

    // ---- debug / checks (not for game code) ----
    /** WEBGL_lose_context hooks for the restore test; null when the extension is missing. */
    debugContext: () => (loseExt ? { lose: () => loseExt.loseContext(), restore: () => loseExt.restoreContext() } : null),
    /** Claimed shadow rows this frame: [{ slot, x, y, radius }]. */
    shadowSlots() {
      const out = [];
      for (let s = 0; s < MAX_SHADOW_ROWS; s++) if (slots.last[s] === slots.frame && slots.keyX[s] !== -2147483648) out.push({ slot: s, x: slots.keyX[s], y: slots.keyY[s], radius: slots.keyR[s] });
      return out;
    },
    /** Read one polar row back from the GPU (distances x8; 65535 = no hit). @param {number} slot */
    readPolarRow(slot) {
      const A = G.polarA, buf = new Uint32Array(A * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbPolar);
      gl.readPixels(0, slot, A, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, buf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const out = new Uint16Array(A);
      for (let i = 0; i < A; i++) out[i] = buf[i * 4];
      return out;
    },
    /** CPU occluder mask of the current room (shared object; do not mutate). */
    occluders: () => occ,
    /** Sky map of the current room (CPU copy) or null. */
    skyMap: () => sky,
  };
  return r;
}
