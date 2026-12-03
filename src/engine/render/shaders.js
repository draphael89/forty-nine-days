// GLSL ES 3.00 sources, one exported template string per pass (rendering.md §9.1, §9.4).
// Owner: RENDER (R3; spine file deepened to milestone 1 + the milestone-2 items in the R3 brief).
//
// Orientation: offscreen targets are written in GL orientation; world / screen maths converts
// once per pass with screenY = TH - 1 - int(gl_FragCoord.y) (gl-pitfalls.md). Exceptions, both
// internal: polar rows are indexed (angle, slot) with no flip, and the bloom levels store TOP-DOWN
// rows (level texel row j = top-down row j), because they are only ever read by these shaders.
//
// Pass structure adapted from the user's pixel-arpg-starter (src/engine/renderer.js): G-buffer
// MRT -> light -> snap -> present. Added here: instanced atlas batch with layer/z depth keys,
// material table (spec/gloss/rim/flags), Lights UBO (point + spot + sun), 1D polar shadow rows,
// directional sky map + analytic shafts with dust, bloom chain before the snap, composite
// (saturation squash, per-layer fog with a horizon gradient, foreground darkening, grade,
// vignette), per-layer world-anchored dither, per-layer present fractions.
// R4: shaft landing patches in the light pass (the beam's first hit, from the sky map), per-layer
// fog colours and a per-room shaft colour in composite, and a POST pass between composite and snap
// (mirror water with ripple rings and light glints, heat shimmer; whole-pixel offsets only).
// The shadow and sky formulas are mirrored by shading.js (CPU twins); keep them identical.

import { MAX_LIGHTS } from './lights.js';

export { MAX_LIGHTS };

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp usampler2D;
`;

/** View codes shared by the passes (renderer.js VIEW_CODE). */
export const VIEW = Object.freeze({
  final: 0, lit: 1, albedo: 2, normal: 3, height: 4, emissive: 5, light: 6, layer: 7, material: 8,
  shadow: 9, fog: 10, occluder: 11, depth: 12, bloom: 13, layerid: 14, water: 15, waterid: 16,
});

/** Instance layout (6 x uint32, 24 B): see renderer.js writeInst(). */
export const VS_INSTANCE = `${HEAD}
layout(location = 0) in uvec4 i_a;   // dst(x,y +32768) | size(w,h) | src(x,y) | layer, z, flags
layout(location = 1) in uvec2 i_b;   // sprite: flash rgba, tint rgba   solid: colour rgba(a = material), data rgba
uniform ivec2 u_layerCam[8];         // world px shown at target pixel (0,0), per layer
uniform vec2 u_target;               // target size in px
flat out ivec2 v_off;                // local = screen + v_off
flat out ivec2 v_size;
flat out ivec2 v_src;
flat out uint v_flags;
flat out uvec2 v_b;
flat out int v_layer;
flat out int v_z;
void main() {
  const vec2 C[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
  vec2 corner = C[gl_VertexID];
  ivec2 dst = ivec2(int(i_a.x & 0xFFFFu) - 32768, int(i_a.x >> 16u) - 32768);
  ivec2 size = ivec2(int(i_a.y & 0xFFFFu), int(i_a.y >> 16u));
  int layer = int(i_a.w & 0xFFu), z = int((i_a.w >> 8u) & 0xFFu);
  ivec2 cam = u_layerCam[layer];
  vec2 p = vec2(dst - cam) + corner * vec2(size);
  float depth = 1.0 - (float(layer * 256 + z) + 0.5) / 2048.0;
  gl_Position = vec4(p.x / u_target.x * 2.0 - 1.0, 1.0 - p.y / u_target.y * 2.0, depth * 2.0 - 1.0, 1.0);
  v_off = cam - dst; v_size = size;
  v_src = ivec2(int(i_a.z & 0xFFFFu), int(i_a.z >> 16u));
  v_flags = i_a.w >> 16u; v_b = i_b; v_layer = layer; v_z = z;
}`;

const UNPACK = `
vec4 unpack8(uint w) { return vec4(float(w & 255u), float((w >> 8u) & 255u), float((w >> 16u) & 255u), float(w >> 24u)) / 255.0; }
`;

/** G-buffer: G0 albedo + material, G1 height/emissive/normal, G2 (layer, 0, z, 1). */
export const FS_GBUFFER = `${HEAD}
uniform sampler2D u_color, u_data;
uniform int u_th;
flat in ivec2 v_off; flat in ivec2 v_size; flat in ivec2 v_src; flat in uint v_flags; flat in uvec2 v_b; flat in int v_layer; flat in int v_z;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
${UNPACK}
void main() {
  ivec2 screen = ivec2(int(gl_FragCoord.x), u_th - 1 - int(gl_FragCoord.y));
  ivec2 local = screen + v_off;
  if (any(lessThan(local, ivec2(0))) || any(greaterThanEqual(local, v_size))) discard;
  vec4 c, d;
  float fl = 0.0;
  if ((v_flags & 2u) != 0u) {            // solid colour (particles, rects)
    c = unpack8(v_b.x); d = unpack8(v_b.y);
    if (c.a == 0.0) discard;
  } else {
    if ((v_flags & 1u) != 0u) local.x = v_size.x - 1 - local.x;   // flipX
    c = texelFetch(u_color, v_src + local, 0);
    if (c.a == 0.0) discard;
    d = texelFetch(u_data, v_src + local, 0);
    if ((v_flags & 1u) != 0u) d.b = min(256.0 - d.b * 255.0, 255.0) / 255.0;  // mirror normal x
    vec4 flash = unpack8(v_b.x), tint = unpack8(v_b.y);
    c.rgb *= tint.rgb;
    d.g = min(1.0, d.g + tint.a);                    // emissive add
    c.rgb = mix(c.rgb, flash.rgb, flash.a);          // hit flash keeps height/normal (shape)
    // R4-fix (combat-feel): the flash used to RAISE emissive (max(e, 0.6 a)), so a struck enemy fed the bloom
    // and read as a white slab with a wide glow. It now LOWERS emissive by its amount and the light pass
    // draws the flashed share flat (G2.g low 7 bits), so the flash is the actor's silhouette and nothing more.
    d.g *= 1.0 - flash.a;
    fl = flash.a;
  }
  o0 = c; o1 = d;
  // G2: layer, tag (bit 7 = hero-tagged instance, IF.HERO; low 7 bits = flash amount), z
  float tag = ((v_flags & 4u) != 0u ? 128.0 : 0.0) + floor(fl * 127.0 + 0.5);
  o2 = vec4(float(v_layer) / 255.0, tag / 255.0, float(v_z) / 255.0, 1.0);
}`;

/** HUD: unlit, written as painted (no snap; HUD art uses the ui ramps). */
export const FS_HUD = `${HEAD}
uniform sampler2D u_color;
uniform int u_th;
flat in ivec2 v_off; flat in ivec2 v_size; flat in ivec2 v_src; flat in uint v_flags; flat in uvec2 v_b; flat in int v_layer; flat in int v_z;
out vec4 o;
${UNPACK}
void main() {
  ivec2 screen = ivec2(int(gl_FragCoord.x), u_th - 1 - int(gl_FragCoord.y));
  ivec2 local = screen + v_off;
  if (any(lessThan(local, ivec2(0))) || any(greaterThanEqual(local, v_size))) discard;
  vec4 c;
  if ((v_flags & 2u) != 0u) { c = unpack8(v_b.x); if (c.a == 0.0) discard; }
  else {
    if ((v_flags & 1u) != 0u) local.x = v_size.x - 1 - local.x;
    c = texelFetch(u_color, v_src + local, 0);
    if (c.a == 0.0) discard;
    c.rgb *= unpack8(v_b.y).rgb;
  }
  o = vec4(c.rgb, 1.0);
}`;

/** Full-screen quad from gl_VertexID (no buffers). */
export const VS_QUAD = `${HEAD}
uniform vec4 u_rect;    // x, y, w, h in target px, top-left origin
uniform vec2 u_target;
void main() {
  const vec2 C[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
  vec2 p = u_rect.xy + C[gl_VertexID] * u_rect.zw;
  gl_Position = vec4(p.x / u_target.x * 2.0 - 1.0, 1.0 - p.y / u_target.y * 2.0, 0.0, 1.0);
}`;

/**
 * Polar shadow rows (rendering.md §4.5). Target R16UI A x 16, texel (angle a, row = slot).
 * Rows whose light is not dirty discard, so their cached distances stay. CPU twin: shading.js polarRow.
 */
export const FS_POLAR = `${HEAD}
uniform sampler2D u_occ;
uniform ivec4 u_occRect;     // world origin x, y, size w, h
uniform vec4 u_pl[16];       // light centre world x, y (+0.5), radius, dirty
uniform int u_A;
out uvec4 o;
float occAt(ivec2 w) {
  ivec2 q = w - u_occRect.xy;
  if (q.x < 0 || q.y < 0 || q.x >= u_occRect.z || q.y >= u_occRect.w) return 0.0;
  return texelFetch(u_occ, q, 0).r;
}
void main() {
  int a = int(gl_FragCoord.x), slot = int(gl_FragCoord.y);
  vec4 L = u_pl[slot];
  if (L.w < 0.5) discard;
  float th = (float(a) + 0.5) / float(u_A) * 6.283185307179586;
  vec2 dir = vec2(cos(th), sin(th));
  float maxS = min(L.z, 768.0);
  bool escaping = occAt(ivec2(floor(L.xy))) > 0.5;
  uint v = 65535u;
  for (int s = 0; s < 768; s++) {
    if (float(s) >= maxS) break;
    float oc = occAt(ivec2(floor(L.xy + dir * float(s))));
    if (escaping) { if (oc < 0.5 || s >= 8) escaping = false; else continue; }
    if (oc > 0.5) { v = uint(min(65534, s * 8)); break; }
  }
  o = uvec4(v, 0u, 0u, 1u);
}`;

/** Sky-map visibility (shared by light + composite). CPU twin: shading.js skyVisibility. */
const SUNVIS = `
uniform sampler2D u_sky;
uniform int u_skyOn, u_skyW, u_skyCols;
uniform vec4 u_skyBasis;     // travel dir x, y (y down), sMin, 0
uniform float u_skin, u_shadowLevels, u_sunSoak;
float soakVis(float depth, bool solid, float soak) {
  if (depth <= u_skin) return 1.0;
  if (!solid || soak <= 0.0) return 0.0;
  return clamp(1.0 - (depth - u_skin) / soak, 0.0, 1.0);
}
float skyHit(int c) {
  if (c < 0 || c >= u_skyCols) return 1e9;
  return texelFetch(u_sky, ivec2(c % u_skyW, c / u_skyW), 0).r;
}
float quantVis(float v) { return u_shadowLevels > 0.5 ? floor(v * u_shadowLevels + 0.5) / u_shadowLevels : v; }
float sunVis(vec2 wc, bool solid) {   // wc = world pixel centre (play layer)
  if (u_skyOn == 0) return 1.0;
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float acc = 0.0;
  for (int k = -1; k <= 1; k++) acc += soakVis(t - skyHit(c + k), solid, u_sunSoak);
  return quantVis(acc / 3.0);
}
// R4-fix (style-preta, blind-ab): the same visibility averaged over five columns 4 px apart (17 px across the beam).
// Thin grate bars high above cannot throw a full umbra; mixing this in turns black bar stripes into a soft band.
float sunVisWide(vec2 wc, bool solid) {
  if (u_skyOn == 0) return 1.0;
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float acc = 0.0;
  for (int k = -2; k <= 2; k++) acc += soakVis(t - skyHit(c + k * 4), solid, u_sunSoak);
  return acc / 5.0;
}
// R9: the air shaft's own visibility, averaged over nine columns 3 px apart (25 px across the beam): thin bars far
// above leave no stripes in the air and the beam's sides fall off over ~12 px. Unquantised; the snap dithers it.
// (columns past the map's edge reuse the edge column: skyHit calls them open sky, which drew a pale bar down the room's side)
float skyHitIn(int c) { return skyHit(clamp(c, 0, u_skyCols - 1)); }
float sunVisSoft(vec2 wc) {
  if (u_skyOn == 0) return 1.0;
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float acc = 0.0;
  for (int k = -4; k <= 4; k++) acc += soakVis(t - skyHitIn(c + k * 3), false, 0.0);
  return acc / 9.0;
}
// R9: what a RECEIVER takes from the soft shaft, averaged over the same nine columns: x = sun visibility (bar
// shadows blur into one band), y = the landing patch (the per-column patch of sunDepth, so a thin bar's shadow no
// longer cuts the patch into stripes). solid: the pixel is an occluder (glows landDepth px in); else wall / actor.
vec2 sunLandSoft(vec2 wc, bool solid, float landDepth, float landReach) {
  if (u_skyOn == 0) return vec2(1.0, 0.0);
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float v = 0.0, land = 0.0;
  for (int k = -4; k <= 4; k++) {
    float hit = skyHitIn(c + k * 3);
    float dp = hit > 1e8 ? -1e9 : t - hit;
    v += soakVis(dp, solid, u_sunSoak);
    if (hit < 1e8) land += solid ? (dp > -2.0 ? 1.0 - clamp((dp - u_skin) / landDepth, 0.0, 1.0) : 0.0)
                                 : (dp <= u_skin ? 1.0 - clamp(-dp / landReach, 0.0, 1.0) : 0.0);
  }
  return vec2(v, land) / 9.0;
}
// signed px past the beam's first occluder at wc: < 0 still in the beam, 0 at the hit, > 0 behind it
// (nearest hit of the 3 columns, like sunVis; -1e9 when the beam never lands)
float sunDepth(vec2 wc) {
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float hit = min(skyHit(c), min(skyHit(c - 1), skyHit(c + 1)));
  return hit > 1e8 ? -1e9 : t - hit;
}
// how much of a BEAM the light at wc is: 0 under open sky, 1 inside a shaft. Counts columns up to
// u_shaftWide px to either side across the beam whose first occluder is in front of wc (six taps; two in
// shadow = a full beam). Lets a room keep shafts under a broken roof and drop them under open sky.
float sunBeam(vec2 wc, float wide) {
  vec2 d = u_skyBasis.xy, uu = vec2(-d.y, d.x);
  float s = dot(wc, uu) - u_skyBasis.z, t = dot(wc, d);
  int c = int(floor(s));
  float sh = 0.0;
  for (int k = 1; k <= 3; k++) {
    int o = max(1, int(wide * float(k) / 3.0));
    sh += step(u_skin, t - skyHit(c + o)) + step(u_skin, t - skyHit(c - o));
  }
  return min(1.0, sh * 0.5);
}
`;

const NOISE = `
uint hash3(uint x, uint y, uint z) {
  uint h = (x * 0x8da6b343u) ^ (y * 0xd8163841u) ^ (z * 0xcb1ab31fu);
  h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;
  return h;
}
float h01(ivec2 p) { return float(hash3(uint(p.x + 65536), uint(p.y + 65536), 17u) & 0xffffu) / 65535.0; }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  ivec2 I = ivec2(i);
  return mix(mix(h01(I), h01(I + ivec2(1, 0)), f.x), mix(h01(I + ivec2(0, 1)), h01(I + ivec2(1, 1)), f.x), f.y);
}
`;

/**
 * Light pass: ambient + emissive + sun (sky-map shadowed) + up to 32 point/spot lights from the
 * Lights UBO (polar-shadowed when they hold a slot), with wrap Lambert, even/focused falloff, rim
 * and specular from the material table, hue shoulder. Writes lit colour (no fog: composite does
 * atmosphere) or a debug view.
 */
export const FS_LIGHT = `${HEAD}
layout(std140) uniform Lights { vec4 lpos[${MAX_LIGHTS}]; vec4 lcol[${MAX_LIGHTS}]; vec4 ldir[${MAX_LIGHTS}]; vec4 lhdr; vec4 lfx[${MAX_LIGHTS}]; };
uniform sampler2D u_g0, u_g1, u_g2, u_mat, u_occ;
uniform vec4 u_heroRim;      // R4-fix: rim colour (rgb, lit units) and strength (0 = off) for hero-tagged pixels
uniform ivec2 u_heroRimDir;  // screen-space direction TO the room's cool light, each -1 / 0 / 1 (y down)
uniform vec2 u_heroL;        // lowest / highest light (max channel) a hero-tagged, non-emissive pixel may take (y <= 0: off)
uniform highp usampler2D u_polar;
uniform int u_th, u_view, u_A, u_pcf, u_shadowOn, u_pcss;
uniform float u_lightSize, u_shadowLevelsHi;
uniform ivec2 u_playCam;
uniform ivec4 u_occRect;
uniform vec3 u_ambient, u_void, u_sunCol, u_shaftCol;
uniform vec4 u_sun;          // to-light x, y (y down), z, on
uniform float u_emissive, u_shoulder, u_store, u_wrap, u_backZ, u_farAmbient, u_rimK, u_specK, u_penumbra, u_sunFar, u_falloff, u_soak;
uniform float u_landK, u_landDepth, u_landReach, u_landBands, u_barSoft, u_lightK, u_shaftSoftL;
out vec4 o;
${SUNVIS}
const int OCCLUDER = 1, RECEIVES = 2, UNLIT = 8, FOLIAGE = 16, METAL = 32, MOTE = 64, EMITTER = 128;
vec3 shoulder(vec3 L) {
  float m = max(max(L.r, L.g), L.b);
  return m <= 1.0 ? L : L * ((1.0 + u_shoulder * (1.0 - exp(-(m - 1.0) * 1.5))) / m);
}
vec3 hueOf(int i) { return 0.5 + 0.5 * cos(6.2831853 * (float(i) * 0.137 + vec3(0.0, 0.33, 0.67))); }
float occAt(ivec2 w) {
  ivec2 q = w - u_occRect.xy;
  if (q.x < 0 || q.y < 0 || q.x >= u_occRect.z || q.y >= u_occRect.w) return 0.0;
  return texelFetch(u_occ, q, 0).r;
}
float polarVis(int slot, vec2 d, float r, float radius, bool solid) {
  if (r < 0.5) return 1.0;
  float th = atan(d.y, d.x);
  if (th < 0.0) th += 6.283185307179586;
  int A = u_A;
  int a = int(floor(th / 6.283185307179586 * float(A))) % A;
  float w = clamp(r * u_penumbra / radius, 0.0, 3.0);
  int hw = u_pcf >= 5 ? 2 : 0;
  float acc = 0.0;
  for (int k = -2; k <= 2; k++) {
    if (k < -hw || k > hw) continue;
    int t = (a + int(floor(float(k) * w * 0.5 + 0.5)) + A * 4) % A;
    uint v = texelFetch(u_polar, ivec2(t, slot), 0).r;
    float hit = v == 65535u ? 1e9 : float(v) / 8.0;
    acc += soakVis(r - hit, solid, u_soak);
  }
  return quantVis(acc / float(2 * hw + 1));
}
// R5, q=high: contact-hardening polar shadows. 7 taps search +-12 texels round the pixel's angle for blockers nearer than
// it; their mean distance dB sizes the penumbra as an area light of radius u_lightSize would (half-width on the receiver
// lightSize * (r - dB) / dB px, turned into texels at distance r), and 9 taps filter over it. Posterised to flat steps.
float polarVisSoft(int slot, vec2 d, float r, float radius, bool solid) {
  if (r < 0.5) return 1.0;
  float th = atan(d.y, d.x);
  if (th < 0.0) th += 6.283185307179586;
  int A = u_A;
  int a = int(floor(th / 6.283185307179586 * float(A))) % A;
  float sum = 0.0, nb = 0.0;
  for (int k = -3; k <= 3; k++) {
    uint v = texelFetch(u_polar, ivec2((a + k * 4 + A * 4) % A, slot), 0).r;
    float hit = v == 65535u ? 1e9 : float(v) / 8.0;
    if (hit < r - 1.0) { sum += hit; nb += 1.0; }
  }
  if (nb == 0.0) return 1.0;
  float dB = max(sum / nb, 2.0);
  float w = clamp(u_lightSize * (r - dB) / (dB * r) * float(A) / 6.283185307179586, 0.5, 12.0);
  float acc = 0.0;
  for (int k = -4; k <= 4; k++) {
    int t = (a + int(floor(float(k) * w * 0.25 + 0.5)) + A * 4) % A;
    uint v = texelFetch(u_polar, ivec2(t, slot), 0).r;
    float hit = v == 65535u ? 1e9 : float(v) / 8.0;
    acc += soakVis(r - hit, solid, u_soak);
  }
  float vis = acc / 9.0;
  return u_shadowLevelsHi > 0.5 ? floor(vis * u_shadowLevelsHi + 0.5) / u_shadowLevelsHi : vis;
}
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 c = texelFetch(u_g0, q, 0), d = texelFetch(u_g1, q, 0), g2 = texelFetch(u_g2, q, 0);
  int mat = int(c.a * 255.0 + 0.5);
  vec2 sp = vec2(float(q.x), float(u_th - 1 - q.y)) + 0.5;   // top-down target pixel centre
  vec2 wc = sp + vec2(u_playCam);                              // play-world pixel centre
  if (u_view == ${VIEW.occluder}) {
    float oc = occAt(ivec2(floor(wc)));
    o = vec4((oc > 0.5 ? vec3(1.0) : c.rgb * 0.25) * u_store, 1.0); return;
  }
  if (mat == 0) {
    vec3 v = (u_view <= 1 || u_view == ${VIEW.fog} || u_view == ${VIEW.bloom}) ? u_void : vec3(0.0);
    if (u_view == ${VIEW.layerid}) v = vec3(1.0, 0.0, 0.0);
    o = vec4(v * u_store, 1.0); return;
  }
  int layer = int(g2.r * 255.0 + 0.5);
  int z = int(g2.b * 255.0 + 0.5);
  vec4 mt = texelFetch(u_mat, ivec2(mat, 0), 0);
  int flags = int(mt.a * 255.0 + 0.5);
  float mSpec = mt.r * u_specK, mGloss = pow(2.0, 2.0 + floor(mt.g * 255.0 + 0.5)), mRim = mt.b * u_rimK;
  float h = d.r * 255.0, e = d.g;
  vec2 nxy = (d.ba * 255.0 - 128.0) / 127.0;
  vec3 N = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
  vec3 L = vec3(0.0), Ls = vec3(0.0);
  float shW = 0.0, shA = 0.0, sunV = 1.0;
  bool unlit = (flags & UNLIT) != 0 || layer == 7;
  bool receives = (flags & RECEIVES) != 0 || (flags & OCCLUDER) != 0;
  bool mote = (flags & MOTE) != 0;
  bool solid = (flags & OCCLUDER) != 0;
  if (unlit) L = vec3(1.0);
  else if (layer < 3) {
    L = u_ambient * u_farAmbient + vec3(e * u_emissive);
    if (u_sun.w > 0.5) L += u_sunCol * u_sunFar;
  } else {
    L = u_ambient + vec3(e * u_emissive);
    float zoff = layer == 3 ? u_backZ : 0.0;
    bool wrapAll = (flags & FOLIAGE) != 0;
    if (u_sun.w > 0.5) {
      sunV = receives ? sunVis(wc, solid) : 1.0;
      if (u_barSoft > 0.0 && receives) sunV = mix(sunV, sunVisWide(wc, solid), u_barSoft);
      float rimX = min(wc.x - float(u_occRect.x), float(u_occRect.x + u_occRect.z) - wc.x);
      bool softOn = u_shaftSoftL > 0.0 && receives && rimX > 28.0;   // not at the map's rim (open to the outside sky)
      vec2 soft = softOn ? sunLandSoft(wc, solid, u_landDepth, u_landReach) : vec2(sunV, 0.0);
      if (softOn) sunV = mix(sunV, soft.x, u_shaftSoftL);
      vec3 l = u_sun.xyz;
      float ndl = mote ? 1.0 : wrapAll ? 0.5 + 0.5 * dot(N, l) : max((dot(N, l) + u_wrap) / (1.0 + u_wrap), 0.0);
      float rim = mRim * (1.0 - N.z) * (1.0 - N.z) * max(dot(N.xy, l.xy), 0.0);
      L += u_sunCol * sunV * (ndl + rim);
      vec3 H = normalize(l + vec3(0.0, 0.0, 1.0));
      Ls += u_sunCol * sunV * mSpec * pow(max(dot(N, H), 0.0), mGloss) * max(dot(N, l), 0.0);
      // shaft landing (R4, LOCK 4.4): where the beam meets its first occluder it leaves a lit patch.
      // Keyed on depth along the BEAM (sky map), so it works for any key angle: the solid glows
      // u_landDepth px into its face, and back wall / actors standing in the beam brighten over the
      // last u_landReach px before the hit. Posterised like the shafts; u_landK 0 = off (the control).
      // Not on the room's outer rim (top / left / right of the occluder map): the sun's first hit there is
      // the outside of the shell, not a landing. Not past the hit for wall / actors either: at a beam's
      // edge the neighbouring column is already blocked (dp > skin), which would draw a bright line down
      // the whole beam (R4 review of the first version; shaft-landing checks a beam edge far from the foot).
      vec2 rimRel = wc - vec2(u_occRect.xy);
      float rimM = u_landDepth + 2.0;
      bool onRim = rimRel.x < rimM || rimRel.y < rimM || rimRel.x > float(u_occRect.z) - rimM;
      if (u_landK > 0.0 && receives && u_skyOn == 1 && !onRim) {
        float dp = sunDepth(wc);
        float land = solid ? (dp > -2.0 ? 1.0 - clamp((dp - u_skin) / u_landDepth, 0.0, 1.0) : 0.0)
                           : (dp <= u_skin ? sunV * (1.0 - clamp(-dp / u_landReach, 0.0, 1.0)) : 0.0);
        if (softOn) land = mix(land, soft.y, u_shaftSoftL);   // R9: one patch, not one per gap between bars
        if (u_landBands > 0.5) land = floor(land * u_landBands + 0.5) / u_landBands;
        L += u_shaftCol * (u_landK * land);
      }
    }
    int n = int(lhdr.x + 0.5);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= n) break;
      vec4 lp = lpos[i];
      vec3 dv = vec3(lp.xy - sp, lp.z + zoff - h);   // y down, z toward the camera; back wall (layer 3) sits backZ further from the light (rendering.md §3.1, R3 fix)
      float r2 = lp.w * lp.w, d2 = dot(dv.xy, dv.xy);
      if (d2 >= r2) continue;
      float att;
      if (u_falloff > 0.5) { float k = 1.0 - sqrt(d2) / lp.w; att = k * k; }
      else { att = 1.0 - d2 / r2; att *= att; }
      vec4 ld = ldir[i];
      if (ld.w > -1.5 && d2 > 0.25) att *= smoothstep(ld.w, ld.z, dot(normalize(-dv.xy), ld.xy));
      // R4-fix slat cookie (LOCK 4.4): the light falling below this lamp is cut into hard bands that fan out
      // from it, as a rail's posts or a shelf's slats would cut it (lfx: spacing rad, dark share, darkness, phase)
      // spacing > 0: bands that many rad apart fanning out below the light (phase lf.w);
      // spacing < 0: upright bands every |spacing| px, from lf.w px above the light downward (a low floor pool)
      vec4 lf = lfx[i];
      if (lf.x > 0.0 && sp.y - lp.y > 3.0) {
        float th = atan(sp.x - lp.x, sp.y - lp.y);                   // 0 = straight down
        if (fract(th / lf.x + 0.5 + lf.w) < lf.y) att *= 1.0 - lf.z;
      } else if (lf.x < 0.0 && sp.y - lp.y > -lf.w) {
        if (fract((sp.x - lp.x) / -lf.x + 0.5) < lf.y) att *= 1.0 - lf.z;
      }
      if (att <= 0.0) continue;
      vec4 lc = lcol[i];
      int slot = int(lc.w + 0.5);
      float sh = 1.0;
      if (lc.w > -0.5 && u_shadowOn == 1 && receives) {
        sh = u_pcss == 1 ? polarVisSoft(slot, sp - lp.xy, sqrt(d2), lp.w, solid) : polarVis(slot, sp - lp.xy, sqrt(d2), lp.w, solid);
        shW += att; shA += att * sh;
      }
      if (sh <= 0.0) continue;
      vec3 l = dv * inversesqrt(max(dot(dv, dv), 1e-4));
      float ndl = mote ? 1.0 : wrapAll ? 0.5 + 0.5 * dot(N, l) : max((dot(N, l) + u_wrap) / (1.0 + u_wrap), 0.0);
      float rim = mRim * (1.0 - N.z) * (1.0 - N.z) * max(dot(N.xy, l.xy), 0.0);
      L += lc.rgb * (u_lightK * att * sh * (ndl + rim));
      vec3 H = normalize(l + vec3(0.0, 0.0, 1.0));
      Ls += lc.rgb * (u_lightK * att * sh * mSpec * pow(max(dot(N, H), 0.0), mGloss) * max(dot(N, l), 0.0));
    }
  }
  // R4-fix (LOCK 6.4, characters / motion / style critics): the hero's own pixels.
  //  - light on its non-emissive pixels is held between u_heroL.x and u_heroL.y (max channel, tint kept): the ink
  //    cloak never rides up the ramp onto the wall's values under a lantern, the bone mask never sinks in a dark room
  //  - the outermost pixel on the side facing the room's cool light takes the rim colour (hero_ink step 3)
  //  - the hit flash (any actor) is drawn flat: the flashed share of the pixel ignores light and bloom
  int tag = int(g2.g * 255.0 + 0.5);
  bool hero = tag >= 128 && !unlit;
  float flashA = float(tag & 127) / 127.0;
  if (hero && u_heroL.y > 0.0 && e < 0.05) {
    float m = max(max(L.r, L.g), L.b);
    // two thirds of the light's tint is taken out first: the heart's own cyan on the brown pole read green, and on
    // the ink cloak it pulled the snap onto the water blues (style-hub V3)
    L = mix(vec3(m), L, 0.35);
    // dark paint (the ink cloak, albedo luma under ~0.2) is held to u_heroL.y, so after the snap it sits on hero_ink
    // steps 0-1 whatever lantern it passes; light paint (the bone mask) may take full light and never sinks under
    // u_heroL.x, so the mask stays the brightest thing on the hero in a dark room
    float pale = smoothstep(0.2, 0.5, dot(c.rgb, vec3(0.299, 0.587, 0.114)));
    float hi = mix(u_heroL.y, 1.15, pale), lo = mix(u_heroL.y * 0.6, u_heroL.x, pale);
    if (m > hi) { L *= hi / m; Ls *= hi / m; }
    else if (m < lo) L *= lo / max(m, 1e-3);
  }
  vec3 spec = (flags & METAL) != 0 ? Ls * c.rgb * 2.0 : Ls;
  vec3 lit = c.rgb * shoulder(L) + spec;
  if ((flags & EMITTER) != 0) lit = max(lit, c.rgb);   // emitters never sink below their paint
  if (hero && u_heroRim.a > 0.0 && e < 0.05) {
    bool edge = false;
    if (u_heroRimDir.x != 0) { ivec2 p = q + ivec2(u_heroRimDir.x, 0); edge = edge || !(texelFetch(u_g0, p, 0).a > 0.0 && texelFetch(u_g2, p, 0).g > 0.49); }
    if (u_heroRimDir.y != 0) { ivec2 p = q - ivec2(0, u_heroRimDir.y); edge = edge || !(texelFetch(u_g0, p, 0).a > 0.0 && texelFetch(u_g2, p, 0).g > 0.49); }
    if (edge) lit = max(lit, u_heroRim.rgb * u_heroRim.a);
  }
  if (flashA > 0.0) lit = mix(lit, c.rgb, flashA);
  vec3 col = lit;
  if (u_view == ${VIEW.albedo}) col = c.rgb;
  else if (u_view == ${VIEW.normal}) col = vec3(N.xy * 0.5 + 0.5, N.z);
  else if (u_view == ${VIEW.height}) col = vec3(h / 32.0);
  else if (u_view == ${VIEW.emissive}) col = c.rgb * e;
  else if (u_view == ${VIEW.light}) col = shoulder(L) * 0.5 + spec * 0.5;
  else if (u_view == ${VIEW.layer}) col = hueOf(layer);
  else if (u_view == ${VIEW.material}) col = hueOf(mat);
  else if (u_view == ${VIEW.shadow}) { float pv = shW > 0.0 ? shA / shW : 1.0; col = vec3(pv, pv, sunV); }
  else if (u_view == ${VIEW.depth}) col = vec3(1.0 - float(layer * 256 + z) / 2048.0);
  else if (u_view == ${VIEW.layerid}) col = vec3(float(layer) / 255.0, float(z) / 255.0, 0.0);
  o = vec4(col * u_store, 1.0);
}`;

/** Bloom extract into level 1 (half res, anchored to world px mod 16; top-down rows). */
export const FS_BLOOM_EXTRACT = `${HEAD}
uniform sampler2D u_lit, u_g0, u_g1;
uniform ivec2 u_off;          // play camera & 15
uniform ivec2 u_tsize;        // target size
uniform float u_load, u_thresh, u_glow;
out vec4 o;
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 sp = t * 2 - u_off + ivec2(k & 1, k >> 1);
    if (sp.x < 0 || sp.y < 0 || sp.x >= u_tsize.x || sp.y >= u_tsize.y) continue;
    ivec2 g = ivec2(sp.x, u_tsize.y - 1 - sp.y);
    vec4 c = texelFetch(u_g0, g, 0);
    if (c.a == 0.0) continue;
    vec3 lit = texelFetch(u_lit, g, 0).rgb * u_load;
    float e = texelFetch(u_g1, g, 0).g;
    acc += max(lit - vec3(u_thresh), vec3(0.0)) + c.rgb * e * u_glow;
  }
  o = vec4(acc * 0.25, 1.0);
}`;

/** Dual-Kawase down: dst texel j samples src around texel centre 2j+1. */
export const FS_BLOOM_DOWN = `${HEAD}
uniform sampler2D u_src;
uniform vec2 u_srcSize;
out vec4 o;
void main() {
  vec2 hp = 1.0 / u_srcSize;
  vec2 uv = (floor(gl_FragCoord.xy) * 2.0 + 1.0) * hp;
  vec3 s = texture(u_src, uv).rgb * 4.0;
  s += texture(u_src, uv + vec2(-hp.x, -hp.y)).rgb;
  s += texture(u_src, uv + vec2( hp.x, -hp.y)).rgb;
  s += texture(u_src, uv + vec2(-hp.x,  hp.y)).rgb;
  s += texture(u_src, uv + vec2( hp.x,  hp.y)).rgb;
  o = vec4(s / 8.0, 1.0);
}`;

/** Dual-Kawase up from level k+1, plus this level's own down result (tight + wide glow). */
export const FS_BLOOM_UP = `${HEAD}
uniform sampler2D u_src, u_base;
uniform vec2 u_srcSize;
uniform float u_baseK;
out vec4 o;
void main() {
  vec2 hp = 1.0 / u_srcSize;
  vec2 uv = (floor(gl_FragCoord.xy) + 0.5) * 0.5 * hp;
  vec3 s = texture(u_src, uv + vec2(-hp.x * 2.0, 0.0)).rgb + texture(u_src, uv + vec2(hp.x * 2.0, 0.0)).rgb
         + texture(u_src, uv + vec2(0.0, -hp.y * 2.0)).rgb + texture(u_src, uv + vec2(0.0, hp.y * 2.0)).rgb;
  s += (texture(u_src, uv + vec2(-hp.x, -hp.y)).rgb + texture(u_src, uv + vec2(hp.x, -hp.y)).rgb
      + texture(u_src, uv + vec2(-hp.x, hp.y)).rgb + texture(u_src, uv + vec2(hp.x, hp.y)).rgb) * 2.0;
  o = vec4(s / 12.0 + texelFetch(u_base, ivec2(gl_FragCoord.xy), 0).rgb * u_baseK, 1.0);
}`;

/**
 * Composite (rendering.md §5, §6.3), before the snap, in lit space:
 * saturation squash (far) -> per-layer fog (horizon gradient behind the play plane; foreground
 * darkening) -> shafts + dust in air -> bloom -> realm grade -> vignette.
 */
export const FS_COMPOSITE = `${HEAD}
uniform sampler2D u_lit, u_g0, u_g2, u_bloom, u_mat;
uniform int u_th, u_view, u_bloomOn, u_tick;
uniform ivec2 u_layerCam[8];
uniform ivec2 u_bloomOff;
uniform vec2 u_bloomSize;
uniform float u_load, u_store;
uniform vec3 u_fgCol, u_shaftCol, u_gain, u_lift;
uniform vec3 u_fogCols[8];    // fog colour per layer (R4: a room may give each far plane its own haze)
uniform vec4 u_sun;
uniform float u_fogAmt[8];
uniform float u_sat[3];
uniform float u_air[5];
uniform float u_shaftK, u_shaftBands, u_shaftNoise, u_dustK, u_dustDensity, u_bloomK, u_fogGrad, u_horizon, u_vignette, u_fogAnchor;
uniform float u_shaftOpen, u_shaftWide, u_bloomFar, u_shaftSoft, u_glowLit;
uniform ivec4 u_occRect;      // R9: the occluder map's rect in play-world px (0 size = none)
uniform float u_bandY[8];     // per layer: layer-world y that maps to screen y 0 when the camera is mid-room (R3 FIXER)
out vec4 o;
${SUNVIS}
${NOISE}
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec3 c = texelFetch(u_lit, q, 0).rgb * u_load;
  if (!(u_view == ${VIEW.final} || u_view == ${VIEW.lit} || u_view == ${VIEW.fog} || u_view == ${VIEW.bloom} || u_view == ${VIEW.water})) { o = vec4(c * u_store, 1.0); return; }
  vec4 g0 = texelFetch(u_g0, q, 0), g2 = texelFetch(u_g2, q, 0);
  bool empty = g0.a == 0.0;
  int layer = empty ? 4 : int(g2.r * 255.0 + 0.5);
  ivec2 sp = ivec2(q.x, u_th - 1 - q.y);
  vec2 wc = vec2(sp + u_layerCam[4]) + 0.5;
  if (!empty && layer < 3) { float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(lum), c, u_sat[layer]); }
  // horizon fog band: anchored to each layer's OWN world pixels (like the Bayer), so it moves with the
  // content and never crawls across palette edges when the camera pans (review F2). u_fogAnchor 0 = the
  // old screen-space band (A/B and the check's negative control).
  float ly = (u_fogAnchor > 0.5 && !empty && layer <= 3) ? float(sp.y + u_layerCam[layer].y) - u_bandY[layer] : float(sp.y);
  float fy = (ly - 0.5) / 360.0;
  float hz = 1.0 - clamp(abs(fy - u_horizon) * 2.0, 0.0, 1.0);
  vec3 fogBase = u_fogCols[empty ? 4 : layer];
  vec3 fogC = fogBase * (1.0 + u_fogGrad * hz);
  float fogF = 0.0;
  if (!empty) {
    if (layer == 7) c = mix(c, u_fgCol, u_fogAmt[7]);
    else { fogF = u_fogAmt[layer]; c = mix(c, layer <= 3 ? fogC : fogBase, fogF); }
  }
  vec3 shaft = vec3(0.0);
  if (u_sun.w > 0.5 && (empty || layer <= 3)) {
    float vis = sunVis(wc, false);
    if (u_shaftSoft > 0.0) vis = mix(vis, sunVisSoft(wc), u_shaftSoft);   // R9: bars blur out in the air, soft beam edges
    // the map's outermost columns are open to the sky outside the room's shell; the wide average would smear that
    // sliver into a pale bar down the room's side (seen by a blind judge), so the soft shaft fades out over the map's last 40 px
    if (u_shaftSoft > 0.0 && u_occRect.z > 0) {
      float rx = min(wc.x - float(u_occRect.x), float(u_occRect.x + u_occRect.z) - wc.x);
      vis *= mix(1.0, smoothstep(14.0, 40.0, rx), u_shaftSoft);   // the average reaches 12 px, so nothing inside 14 px of the rim
    }
    if (vis > 0.0 && u_shaftOpen < 1.0) vis *= mix(u_shaftOpen, 1.0, sunBeam(wc, u_shaftWide));   // open sky is not a shaft
    if (vis > 0.0) {
      float air = u_air[empty ? 4 : layer];
      float tq = float(u_tick / 15) * 0.25;
      float n = vnoise(vec2(wc.x * 0.035 + tq * 0.6, wc.y * 0.012 - tq * 0.1));
      float s = vis * air * (1.0 - u_shaftNoise + u_shaftNoise * n);
      if (u_shaftBands > 0.5) s = floor(s * u_shaftBands + 0.5) / u_shaftBands;
      shaft = u_shaftCol * u_shaftK * s;
      uint hh = hash3(uint(int(wc.x) + 65536), uint(int(wc.y) - u_tick / 6 + 65536), 0x5eedu);
      if (float(hh & 0xffffu) / 65535.0 < u_dustDensity) shaft += u_shaftCol * u_dustK * vis;
    }
  }
  c += shaft;
  vec3 bl = vec3(0.0);
  if (u_bloomOn == 1) {
    vec2 uv = (vec2(sp + u_bloomOff) + 0.5) * 0.5 / u_bloomSize;
    vec3 glow = texture(u_bloom, uv).rgb;
    // R9 (LOCK 4.1: every emitter lights its neighbours): the wide glow field falls on play-side surfaces as light,
    // multiplied by their own paint, so lamps with no light of their own still warm what is next to them
    // (what is already bright takes none: emitter cores and a boss's ember belly must not get hotter; nor does the
    // hero, whose light is held by the clamp in the light pass: g2.g >= 128 is the hero tag)
    // Only the WARM share of the glow lights anything: a lantern's orange passes whole, a white or blue glow (a reward
    // orb, a door, the grate's sky) passes none, so it can never push stone to #ffffff or into the soul-cyan band
    // (LOCK 3.2, 3.5; found by run-reserved).
    // Backdrop painted at its final value (unlit material, flag 8, on the back and play planes) takes none. Unlit
    // accents in FRONT of the actors (mirage dashes on the pools) keep it: that is the look that was judged.
    if (u_glowLit > 0.0 && !empty && layer >= 3 && layer != 7 && g2.g < 0.5
        && !(layer <= 4 && (int(texelFetch(u_mat, ivec2(int(g0.a * 255.0 + 0.5), 0), 0).a * 255.0 + 0.5) & 8) != 0)) {
      float warm = clamp((glow.r - glow.b) / max(glow.r, 1e-3) * 2.0, 0.0, 1.0);
      c += g0.rgb * glow * (u_glowLit * warm * (1.0 - smoothstep(0.5, 1.0, max(max(c.r, c.g), c.b))));
    }
    bl = glow * u_bloomK;
    // R4-fix (style-preta, blind-ab; LOCK 4.1): a warm halo ADDED over a cool far plane lands between the two hues
    // and snapped to a dark slate disc round the lantern. Over far planes and open air the halo now lifts the
    // backdrop along the backdrop's OWN hue (a lighter step of the same haze), scaled by u_bloomFar.
    if (u_bloomFar < 1.0 && (empty || layer < 3)) {
      float bm = dot(bl, vec3(0.2126, 0.7152, 0.0722)), cl = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 own = cl > 0.004 ? c / cl : vec3(1.0);
      bl = mix(own * bm * 0.6, bl, u_bloomFar);
    }
  }
  c += bl;
  c = c * u_gain + u_lift;
  // vignette: screen space and BEFORE the snap, so any non-zero amount draws a fixed palette-edge ellipse
  // that crawls over the scene when the camera pans (review F2). Default 0 (look.js); kept for A/B only.
  if (u_vignette > 0.0) {
    vec2 uv = (vec2(sp) - 0.5) / vec2(640.0, 360.0);
    float vg = smoothstep(0.55, 1.05, length(uv - 0.5) * 1.6);
    c *= mix(1.0, 1.0 - u_vignette, vg);
  }
  vec3 col = c;
  if (u_view == ${VIEW.fog}) col = fogC * fogF + shaft;
  else if (u_view == ${VIEW.bloom}) col = bl;
  o = vec4(col * u_store, 1.0);
}`;

/**
 * Post (R4): between composite and snap, in lit space. Reads the composited scene (fog, shafts and
 * bloom included) and writes it back with
 *   - mirror water (rendering.md §5.5, LOCK 4.8): a pixel `d` px below its waterline shows the scene
 *     row `1 + d * u_wScale` above it, in the SAME column (reflections sit directly under their
 *     source), tinted and darkened in flat depth bands; calm rows slide 1 px (never mirror-perfect);
 *     ripple rings are 1 px flattened ellipses that also slide the reflection behind their front;
 *     every point light leaves a broken streak directly under itself;
 *   - heat shimmer (§5.6): inside a region, pixels read their left / right neighbour in rising bands.
 * Every sample is a texelFetch at a WHOLE pixel offset, so nothing is filtered and the snap that
 * follows puts every reflection pixel on the palette. Patterns are anchored to world px and held for
 * several ticks. The waterline comes from the room-static water map (shading.js buildWaterMap).
 */
export const FS_POST = `${HEAD}
layout(std140) uniform Lights { vec4 lpos[${MAX_LIGHTS}]; vec4 lcol[${MAX_LIGHTS}]; vec4 ldir[${MAX_LIGHTS}]; vec4 lhdr; vec4 lfx[${MAX_LIGHTS}]; };
uniform sampler2D u_comp, u_g0, u_g2, u_mat, u_wmap;
// R4-fix (style-hub L2 / L5): far planes in the water, cast-shadow bands across it, reflections never at source value
uniform float u_wFar, u_wFarScale, u_wFarSkip, u_wRefMax;
uniform int u_nWSh;
uniform vec4 u_wSh[4];        // shadow band: x at the waterline (target px), dx per px of depth, half width, darkness
uniform vec3 u_wShCol;
uniform int u_th, u_view, u_tick, u_waterOn, u_nRip, u_nShim, u_wScale, u_wHold, u_shimHold;
uniform ivec2 u_playCam, u_tsize;
uniform ivec4 u_wRect;        // water map: world origin x, y, size w, h
uniform vec4 u_rip[16];       // ripple: centre world x, y, age in ticks, strength
uniform vec4 u_shim[8];       // shimmer region: world x, y, w, h
uniform float u_shimK[8];
uniform vec3 u_wTint, u_wRing;
uniform float u_wReflect, u_wTintAmt, u_wDark, u_wDeep, u_wFade, u_wBands, u_wWobble, u_wGlint, u_wGlintMax, u_wRingK, u_ripSpeed, u_ripLife, u_wAnchor, u_store;
out vec4 o;
${NOISE}
const float RIP_FLAT = 0.3;   // a ring on a surface seen side-on is a flattened ellipse
int waterDepth(ivec2 w) {     // -1 = not water, 0 = the surface row
  ivec2 p = w - u_wRect.xy;
  if (p.x < 0 || p.y < 0 || p.x >= u_wRect.z || p.y >= u_wRect.w) return -1;
  return int(texelFetch(u_wmap, p, 0).r * 255.0 + 0.5) - 1;
}
float ringF(vec2 dp, float rad) { return length(vec2(dp.x, dp.y / RIP_FLAT)) - rad; }
int layerAt(ivec2 q) { return texelFetch(u_g0, q, 0).a == 0.0 ? 4 : int(texelFetch(u_g2, q, 0).r * 255.0 + 0.5); }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  ivec2 sp = ivec2(q.x, u_th - 1 - q.y);            // top-down target px
  ivec2 w = sp + u_playCam;                          // play-layer world px
  vec4 g0 = texelFetch(u_g0, q, 0);
  int mat = int(g0.a * 255.0 + 0.5);
  int layer = mat == 0 ? 4 : int(texelFetch(u_g2, q, 0).r * 255.0 + 0.5);
  vec3 own = texelFetch(u_comp, q, 0).rgb;
  vec3 c = own;
  vec3 dbg = own * 0.22;
  float srcLayer = 255.0, kind = 0.0;                // waterid view: reflection source layer, pixel kind

  int d = -1;
  if (u_waterOn == 1 && mat != 0 && layer >= 3 && layer <= 6
      && (int(texelFetch(u_mat, ivec2(mat, 0), 0).a * 255.0 + 0.5) & 4) != 0) d = waterDepth(w);

  if (d >= 0) {
    // ---- mirror water ----
    int yw = w.y - d;                                // world row of the surface line
    int hold = u_tick / u_wHold;
    ivec2 a = u_wAnchor > 0.5 ? w : sp;              // pattern anchor (screen px only as the crawl control)
    // calm wobble: a few rows, in 16 px runs, slide 1 px; the pattern drifts slowly down the strip
    float ws = sin(float(a.y) * 0.71 + float(a.x >> 4) * 1.9 - float(hold) * 0.4);
    float wt = cos(3.14159265 * u_wWobble);
    int wob = (d > 0 && u_wWobble > 0.0) ? (ws > wt ? 1 : ws < -wt ? -1 : 0) : 0;
    // ripple rings
    float ring = 0.0; int rdx = 0;
    for (int i = 0; i < 16; i++) {
      if (i >= u_nRip) break;
      vec4 R = u_rip[i];
      float life = 1.0 - R.z / u_ripLife;
      vec2 dp = vec2(w) + 0.5 - R.xy;
      for (int k = 0; k < 2; k++) {
        float rad = 2.0 + (R.z - float(k) * 16.0) * u_ripSpeed;
        if (rad < 2.0) continue;                     // the second ring starts 16 ticks later
        float f0 = ringF(dp, rad);
        if (f0 > 0.0 || f0 < -5.0) continue;
        float s = R.w * life * (k == 0 ? 1.0 : 0.6);
        if (f0 > -3.5 && d > 0) rdx = dp.x > 0.0 ? 1 : -1;        // the reflection breaks just behind the front
        bool edge = ringF(dp + vec2(1.0, 0.0), rad) > 0.0 || ringF(dp - vec2(1.0, 0.0), rad) > 0.0
                 || ringF(dp + vec2(0.0, 1.0), rad) > 0.0 || ringF(dp - vec2(0.0, 1.0), rad) > 0.0;
        if (!edge) continue;
        // a dying ring breaks into dashes (sector gate), then goes
        int sector = int(floor(atan(dp.y / RIP_FLAT, dp.x) * 4.0)) + 16;
        float gate = h01(ivec2(sector + i * 37 + k * 11, int(R.x) + int(R.y) * 7));
        if (s > 0.55 || gate < s * 1.8) ring = max(ring, floor(clamp(s, 0.0, 1.0) * 3.0 + 0.999) / 3.0);
      }
    }
    // the mirrored scene pixel: same column (+ the 1 px slides), u_wScale rows per px of depth
    ivec2 rs = ivec2(sp.x + wob + rdx, yw - 1 - d * u_wScale - u_playCam.y);
    vec3 ref = vec3(0.0); float valid = 0.0, strength = u_wReflect;
    bool nearFar = true;                              // the near mirror row shows sky or a far plane (or nothing)
    if (rs.y >= 0 && rs.x >= 0 && rs.x < u_tsize.x) {
      ivec2 rq = ivec2(rs.x, u_th - 1 - rs.y);
      int sl = layerAt(rq);
      nearFar = texelFetch(u_g0, rq, 0).a == 0.0 || sl < 3;
      if (sl != 7) { ref = texelFetch(u_comp, rq, 0).rgb; valid = 1.0; srcLayer = float(sl); }   // foreground silhouettes are in front of the water
    }
    // far planes (R4-fix, LOCK 4.4 / 4.8): where the near mirror row holds only sky or a far plane, the water shows
    // the far planes instead, in the SAME column: u_wFarScale scene rows per px of depth, starting u_wFarSkip px
    // above the waterline (what the quay's own reflection hides), at u_wFar strength. So a moon and a wheel high in
    // the far sky lie as a flattened disc and arc directly under themselves, broken by the same ripple slides.
    if (u_wFar > 0.0 && nearFar && d > 0) {
      ivec2 fs = ivec2(rs.x, yw - 1 - u_playCam.y - int(u_wFarSkip) - int(float(d) * u_wFarScale));
      if (fs.y >= 0 && fs.x >= 0 && fs.x < u_tsize.x) {
        ivec2 fq = ivec2(fs.x, u_th - 1 - fs.y);
        bool fe = texelFetch(u_g0, fq, 0).a == 0.0;
        int fl = layerAt(fq);
        if (fe || fl < 3) { ref = texelFetch(u_comp, fq, 0).rgb; valid = 1.0; strength = u_wFar; srcLayer = fe ? 254.0 : float(fl); }
      }
    }
    float df = clamp(float(d) / u_wFade, 0.0, 1.0);
    if (u_wBands > 0.5) df = floor(df * u_wBands + 0.5) / u_wBands;
    // LOCK 4.8: a reflection is never at source value. The composite is HDR, so an emitter's core (above 1) used to
    // survive the darkening and snap to the same colour as its source: clamp to u_wRefMax first, then darken.
    if (u_wRefMax > 0.0) ref = min(ref, vec3(u_wRefMax * u_store));
    ref = mix(ref, ref * u_wTint, u_wTintAmt) * (1.0 - u_wDark) * (1.0 - u_wDeep * df);
    c = mix(own, ref, strength * valid * (d == 0 ? 0.4 : 1.0));   // the surface row keeps its painted line
    // cast-shadow bands across the water (the hub Wheel's spoke shadows): flat bands of the room's darkest water,
    // widening toward the viewer, slid by the same ripple rows as the reflections
    for (int i = 0; i < 4; i++) {
      if (i >= u_nWSh || d == 0) break;
      vec4 S = u_wSh[i];
      float bx = S.x + float(d) * S.y;
      if (abs(float(sp.x + wob + rdx) + 0.5 - bx) < S.z + float(d) * 0.06) { c = mix(c, u_wShCol * u_store, S.w); kind = 5.0; }
    }
    // glints: a short streak directly under each light, broken row by row
    vec3 gl = vec3(0.0);
    if (u_wGlint > 0.0 && d > 0) {
      int n = int(lhdr.x + 0.5);
      float fy = float(yw - u_playCam.y);
      bool broken = h01(ivec2(a.y * 3 + 11, hold >> 1)) < 0.3;
      float px = float(sp.x + wob + rdx) + 0.5;
      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        if (i >= n || broken) break;
        vec4 lp = lpos[i];
        float hy = fy - lp.y, dxl = abs(px - lp.x);
        if (hy <= 0.0 || dxl > 2.0) continue;
        float reach = clamp(1.0 - hy / (lp.w * 2.0), 0.0, 1.0);
        float dc = clamp(hy / float(u_wScale), 1.0, u_wGlintMax), hl = 2.0 + lp.w * 0.02;
        float v = clamp(1.0 - abs(float(d) - dc) / hl, 0.0, 1.0);
        gl += lcol[i].rgb * (v * reach * (dxl < 1.0 ? 1.0 : 0.5));
      }
    }
    c += (gl * u_wGlint + u_wRing * (ring * u_wRingK)) * u_store;
    kind = ring > 0.0 ? 3.0 : (dot(gl, vec3(1.0)) > 0.02 ? 2.0 : (kind > 4.5 ? 5.0 : 1.0));
    dbg = mix(vec3(0.05, 0.16, 0.42), vec3(0.02, 0.05, 0.16), df) + (valid > 0.5 ? vec3(0.0) : vec3(0.45, 0.0, 0.0));
    if (wob != 0 || rdx != 0) dbg += vec3(0.0, 0.22, 0.2);
    dbg += gl * u_wGlint + vec3(ring);
    dbg *= u_store;
  } else if (u_nShim > 0 && layer != 7) {
    // ---- heat shimmer ----
    int ph = u_tick / u_shimHold;
    int sdx = 0; float inside = 0.0;
    for (int i = 0; i < 8; i++) {
      if (i >= u_nShim) break;
      vec4 R = u_shim[i];
      vec2 rel = (vec2(w) + 0.5 - R.xy) / R.zw;
      if (rel.x <= 0.0 || rel.x >= 1.0 || rel.y <= 0.0 || rel.y >= 1.0) continue;
      inside = 1.0;
      // strongest low in the region, thinning toward its top and its sides
      float cover = u_shimK[i] * min(1.0, min(rel.x, 1.0 - rel.x) * R.z / 8.0) * smoothstep(0.0, 0.45, rel.y);
      float n = h01(ivec2((w.x >> 1) + i * 131, (w.y + ph * 2) >> 1));      // 2x2 world blocks drifting up
      if (n >= cover * 0.45) continue;
      float sv = sin(float(w.y) * 0.9 + float(ph) * 1.7);                    // bands of rows rising
      sdx = sv > 0.3 ? 1 : (sv < -0.3 ? -1 : 0);
    }
    if (sdx != 0) {
      ivec2 q2 = ivec2(clamp(q.x + sdx, 0, u_tsize.x - 1), q.y);
      if (layerAt(q2) != 7) { c = texelFetch(u_comp, q2, 0).rgb; kind = 4.0; }
    }
    if (inside > 0.5) dbg += vec3(0.16, 0.03, 0.0) * u_store;
    if (kind > 3.5) dbg = vec3(1.0, 0.3, 0.85) * u_store;
  }
  if (u_view == ${VIEW.water}) c = dbg;
  else if (u_view == ${VIEW.waterid}) c = vec3(d >= 0 ? float(min(d, 254) + 1) / 255.0 : 0.0, srcLayer / 255.0, kind / 255.0) * u_store;
  o = vec4(c, 1.0);
}`;

/** Snap: OKLab LUT + 4x4 Bayer anchored to each layer's world pixels, with the LUT's dead zone.
 *  Output alpha = layer id (255 empty) for the present pass's per-layer fractions. */
export const FS_SNAP = `${HEAD}
uniform sampler2D u_comp, u_pal, u_g2, u_g0, u_mat;
uniform sampler3D u_lut;
uniform ivec2 u_layerCam[8];
uniform int u_th, u_snap, u_cyanGuard;
uniform float u_load;
// R5 (style-hub / characters: the cloak came out navy at the hub spawn): the hero's own ramps, sRGB 0..1, ramp r holds
// entries u_heroOff[r] .. u_heroOff[r + 1] - 1, darkest first. u_heroRamp 0 = off (the check's control).
uniform vec3 u_heroPal[28];
uniform int u_heroOff[7];
uniform int u_heroRamp, u_heroRamps;
out vec4 o;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float srgbLin(float v) { return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4); }
/** OKLab lightness of an sRGB colour */
float okL(vec3 c) {
  vec3 l = vec3(srgbLin(c.r), srgbLin(c.g), srgbLin(c.b));
  float a = 0.4122214708 * l.r + 0.5363325363 * l.g + 0.0514459929 * l.b;
  float b = 0.2119034982 * l.r + 0.6806995451 * l.g + 0.1073969566 * l.b;
  float d = 0.0883024619 * l.r + 0.2817188376 * l.g + 0.6299787005 * l.b;
  return 0.2104542553 * pow(a, 1.0 / 3.0) + 0.7936177850 * pow(b, 1.0 / 3.0) - 0.0040720468 * pow(d, 1.0 / 3.0);
}
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec3 c = clamp(texelFetch(u_comp, q, 0).rgb * u_load, 0.0, 1.0);
  bool empty = texelFetch(u_g0, q, 0).a == 0.0;
  int layer = empty ? 255 : int(texelFetch(u_g2, q, 0).r * 255.0 + 0.5);
  float la = float(layer) / 255.0;
  if (u_snap == 0) { o = vec4(c, la); return; }
  int al = layer > 7 ? 4 : layer;                  // empty pixels anchor to the play layer
  ivec3 cell = ivec3(round(c * 63.0));
  vec4 l = texelFetch(u_lut, ivec3(cell.b, cell.g, cell.r), 0);
  ivec2 w = ivec2(q.x, u_th - 1 - q.y) + u_layerCam[al] + ivec2(4096);
  float thr = (BAYER[(w.y & 3) * 4 + (w.x & 3)] + 0.5) / 16.0;
  float wt = l.b * 0.5;
  int idx = int(round((wt > thr ? l.g : l.r) * 255.0));
  vec4 pc = texelFetch(u_pal, ivec2(idx, 0), 0);
  // R4-fix (characters; LOCK 3.2): soul-cyan is the hero's. The palette texture marks the reserved cyan steps
  // (alpha < 0.75). A pixel that is not on the actor / effect layers, not painted in an actor or effect material
  // (ids 128..191: the hero's reflection in Yid's glass) and not water (its reflection there) may not land on one:
  // its colour is re-snapped with most, then all, of its chroma removed, so a cold white grate highlight lands on a
  // neutral top step instead of #7ff6ff.
  if (u_cyanGuard == 1 && pc.a < 0.75 && layer != 5 && layer != 6) {
    bool water = false;
    if (!empty) { int mat = int(texelFetch(u_g0, q, 0).a * 255.0 + 0.5); water = (mat >= 128 && mat < 192) || (int(texelFetch(u_mat, ivec2(mat, 0), 0).a * 255.0 + 0.5) & 4) != 0; }
    if (!water) {
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      for (int k = 0; k < 2; k++) {
        ivec3 c2 = ivec3(round(clamp(k == 0 ? mix(vec3(lum), c, 0.3) : vec3(lum), 0.0, 1.0) * 63.0));
        vec4 p2 = texelFetch(u_pal, ivec2(int(round(texelFetch(u_lut, ivec3(c2.b, c2.g, c2.r), 0).r * 255.0)), 0), 0);
        if (p2.a >= 0.75) { pc = p2; break; }
      }
    }
  }
  // R5: a hero-tagged pixel (not mid-flash) snaps to a step of the ramp its own paint is on, by lightness alone. The lit
  // cloak keeps the ink hue whatever light it stands in: the room's blues (or a lantern's oranges) can no longer win the
  // nearest-colour search. Paint that is on no hero ramp (a flash rim, a reflection) keeps the normal snap.
  if (u_heroRamp == 1 && !empty && layer == 5) {
    int tag = int(texelFetch(u_g2, q, 0).g * 255.0 + 0.5);
    if (tag >= 128 && (tag & 127) == 0) {
      vec3 alb = texelFetch(u_g0, q, 0).rgb;
      int r0 = -1, r1 = -1;
      for (int r = 0; r < 6; r++) {
        if (r >= u_heroRamps) break;
        for (int i = u_heroOff[r]; i < u_heroOff[r + 1]; i++) if (all(lessThan(abs(u_heroPal[i] - alb), vec3(0.75 / 255.0)))) { r0 = u_heroOff[r]; r1 = u_heroOff[r + 1]; }
        if (r0 >= 0) break;
      }
      if (r0 >= 0) {
        float L = okL(c), best = 9.0;
        for (int i = r0; i < r1; i++) { float dL = abs(okL(u_heroPal[i]) - L); if (dL < best) { best = dL; pc = vec4(u_heroPal[i], 1.0); } }
      }
    }
  }
  o = vec4(pc.rgb, la);
}`;

/**
 * Present: whole-number scale, 1 px margin + per-layer fractional camera shifts (nearest layer
 * first; a pixel shows the first layer whose own shifted sample holds that layer), HUD on top,
 * letterbox outside. u_perLayer 0 = one shared shift (the play layer's).
 */
export const FS_PRESENT = `${HEAD}
uniform sampler2D u_src, u_hud;
uniform vec4 u_dst;          // dest x, y, w, h in canvas px (top-left origin)
uniform ivec2 u_srcSize;     // 642 x 362
uniform ivec2 u_hudSize;     // 640 x 360
uniform ivec2 u_shift[8];    // output-px shift per layer from that layer's camera fraction
uniform int u_ch, u_k, u_hudOn, u_perLayer;
uniform float u_fade;
out vec4 o;
vec4 at(ivec2 rel, ivec2 sh) {
  ivec2 s = clamp((rel + sh) / u_k + 1, ivec2(0), u_srcSize - 1);
  return texelFetch(u_src, ivec2(s.x, u_srcSize.y - 1 - s.y), 0);
}
void main() {
  ivec2 pc = ivec2(int(gl_FragCoord.x), u_ch - 1 - int(gl_FragCoord.y));
  ivec2 rel = pc - ivec2(u_dst.xy);
  vec3 col;
  if (u_perLayer == 1) {
    bool found = false;
    ivec2 lastSh = ivec2(-99999);
    vec4 t = vec4(0.0);
    for (int l = 7; l >= 0; l--) {
      if (u_shift[l] != lastSh) { t = at(rel, u_shift[l]); lastSh = u_shift[l]; }
      if (int(t.a * 255.0 + 0.5) == l) { col = t.rgb; found = true; break; }
    }
    if (!found) col = at(rel, u_shift[4]).rgb;
  } else col = at(rel, u_shift[4]).rgb;
  if (u_hudOn == 1) {
    ivec2 hs = clamp(rel / u_k, ivec2(0), u_hudSize - 1);
    vec4 hc = texelFetch(u_hud, ivec2(hs.x, u_hudSize.y - 1 - hs.y), 0);
    if (hc.a > 0.5) col = hc.rgb;
  }
  o = vec4(col * (1.0 - u_fade), 1.0);
}`;
