# Rendering and lighting research (R1)

Scope: a zero-library WebGL2 renderer for a side-view pixel roguelite at 640×360, 16 px tiles,
whole-number upscale, art painted in code as per-pixel elements. This document picks formats,
passes and algorithms, prices them, and ends with the module list and a first-milestone subset.

Priors used, in order of weight: the user's skills `pixel-lighting-pipeline` (and its
`gl-pitfalls.md`, `radiance-cascades.md`, `look-decisions.md`), `procedural-pixel-art`,
`procedural-pixel-game`; the public top-down starter `pixel-arpg-starter/src/engine/renderer.js`;
the five Emberwick captures in `main-ref/quality-bar/`; web sources listed at the end.

Number labels: **[S]** = sourced (URL in the Sources list, by key), **[E]** = estimate (method
given inline). Look settings quoted from the skills (dead zone 0.45, wrap 0.35, shoulder 1.6, etc.)
are the starter's values on another game's frames; they are starting points to A/B, not rules.

---

## 0. What the quality bar actually shows

Measured from the four in-game captures (node + the skill's PNG decoder):

| Capture | Size | Upscale check | Unique colours at 1× | Mean luma per 60-px band, top→bottom |
|---|---|---|---|---|
| craneyard | 1280×720 | exactly 2× (0.0% of 2×2 blocks non-uniform) | 88 | 73, 89, 86, 74, 64, 56 |
| glowgarden | 1280×720 | exactly 2× | 89 | 15, 34, 46, 40, 47, 17 |
| heartroot | 1280×720 | exactly 2× | 88 | 13, 15, 16, 24, 37, 14 |
| mosswake_start | 1280×720 | exactly 2× | 89 | 85, 102, 91, 72, 63, 57 |

[S: measured locally from `main-ref/quality-bar/*.png`.]

What that means for the renderer, from looking at them:

1. **It is a palette-snapped image.** ~88 colours per frame including HUD, perfectly 2×-blocked:
   640×360 internal, whole-number upscale, no filtering anywhere in the present pass.
2. **Atmosphere does most of the work, not shadows.** Craneyard and mosswake read through four to
   five parallax bands, each lighter and lower-contrast than the one in front (olive haze), with
   pale diagonal light shafts behind the mid layer. Hard cast shadows are almost absent.
3. **Light pools are small and local.** Lamps and mushrooms light a radius of roughly 15–40
   internal px [E: eyeballed against the 16 px tile grid in the 2× captures]. Glow halos are
   soft but stepped (they snap to palette rings).
4. **Dark scenes are very dark.** Heartroot's mean luma is 13–37/255; it reads because of
   emissive accents (lantern, eyes, mushrooms) and a dim cool ambient, not because of fill light.
5. **Foreground silhouettes frame the shot** (near-black canopy at the top, fern silhouettes at the
   bottom): a foreground parallax layer that is not lit, only fogged darker. That does the job a
   vignette usually does.

Consequence for priorities: depth fog per layer, emissive glow and the palette snap must be
excellent on the low tier; shadows and bounce light are upgrades.

---

## 1. Pixel-element representation

### 1.1 Per-pixel channels

Keep the skill's two-RGBA8 pixel contract (it is what `PixelBuf` already paints, and every painter
tool, preview and check depends on it), with one side-view reinterpretation and one repurposed byte:

| Texture | R | G | B | A |
|---|---|---|---|---|
| `color` (RGBA8) | albedo r | albedo g | albedo b | **material id** (0 = empty, 1..255 = solid + material) |
| `data` (RGBA8) | relief height (px toward camera, 0–255) | emissive 0–255 | normal x (128 = 0) | normal y (128 = 0) |

- Coverage is binary in pixel art, so alpha only needs "0 or not". Using the 255 values as a
  material id frees a whole channel at zero cost. Painters that write `a = 255` still work (id 255 =
  "default solid").
- **Material table**: a 256×1 RGBA8 texture, one row per id: R = specular strength, G = gloss
  (exponent index), B = rim strength, A = flags bitfield (bit0 occluder/casts shadow, bit1 receives
  shadow, bit2 water, bit3 fog-exempt/unlit (foreground silhouettes), bit4 foliage-wrap
  (translucent: lit from behind), bit5 metal (spec takes albedo colour)). Lookup:
  `texelFetch(u_mat, ivec2(int(c.a*255.+.5),0),0)`.
- **Side-view meaning of height and normal.** In a top-down game height is "up off the floor". In a
  side view the viewer looks along −z; *relief height* is how far a pixel stands out of its layer
  plane toward the camera. `deriveNormals` from relief gives bevelled bricks and rounded trunks
  exactly as in the skill; `bulge(u, amp)` across a column still makes it read round. Normal y
  points **down the screen** (skill convention); the light shader flips into y-up math once.
- Per-instance (not per-pixel) data: layer id, flip-x, flash/tint, emissive multiplier, palette-ramp
  shift (for enemy variants), dissolve threshold.

### 1.2 Packing into atlases

- Art is baked on the CPU (or a worker) into `PixelBuf`s, then packed by a **shelf packer** into two
  parallel atlas textures of the same layout: `atlasColor` and `atlasData`, each RGBA8 2048×2048
  (16 MB total). WebGL2 guarantees `MAX_TEXTURE_SIZE ≥ 2048` [S: WebGL2/ES 3.0 minimum]; nearly
  every desktop reports 16384 [E: common knowledge of desktop GL limits].
- 1 px transparent gutter between entries (we only `texelFetch`, so no bleed, but the gutter makes
  debug views legible and protects against off-by-one rect bugs).
- Animated actors: every frame of every facing is baked into the atlas once (cache key
  `(id, variant, anim, frame, facing)`); per-frame `texSubImage2D` is a fallback for procedural
  effects only. Budget: a 32×32 actor with 60 frames = 240 KB per atlas texture [E: 32·32·4 B·60 = 245 760 B].
- **Level geometry is not drawn tile by tile.** A room is baked (in a worker, transferable
  buffers, per `seeded-dungeon-floors`) into per-layer **chunks** of 256×256 px (16×16 tiles), each
  chunk a pair of textures (or a region of a "chunk atlas" 4096×4096). At 640×360 at most 4×3 = 12
  chunks per layer are on screen [E: ceil(642/256)+1 by ceil(362/256)+1].

### 1.3 One instanced draw for thousands of elements

All world elements are quads with the same shader:

```
per-instance attributes (divisor 1), packed into one interleaved VBO, 24 bytes/instance:
  i_dst   : ivec2  (world px, top-left; int16 x2)           — via vertexAttribIPointer
  i_size  : uvec2  (w, h px; uint16 x2)
  i_src   : uvec2  (atlas x, y; uint16 x2)
  i_layer : uint8   layer id (0 far … 7 fg)
  i_z     : uint8   sort key inside the layer
  i_flags : uint16  flipX, flash, emissiveMul(4 bits), rampShift(4 bits), page
  i_tint  : uint32  RGBA8 flash/dissolve colour
VS: corner = vec2[6](…)[gl_VertexID]; screenPx = i_dst - layerCamInt[i_layer] + corner*i_size;
    gl_Position.xy = (screenPx / vec2(TW,TH))*2-1 with y flip;   gl_Position.z = depth(i_layer,i_z)
FS: local = ivec2(gl_FragCoord.xy) → top-down screen → minus dst; flipX mirrors local.x;
    c = texelFetch(atlasColor, src+local); if (c.a == 0) discard; write MRT.
```

- `drawArraysInstanced(TRIANGLES, 0, 6, n)` with `gl_VertexID` corners and one empty-ish VAO.
  One call for chunks + props + actors + particles if they share the two atlases (a second call
  per extra atlas page). Target **≤ 12 draw calls per frame** total for the whole renderer.
- **Depth instead of sorting.** Coverage is binary and every fragment either writes or discards,
  so a depth buffer (`DEPTH_COMPONENT16` is enough: 8 layers × 256 keys = 2048 levels) gives exact
  painter's order with zero CPU sort and no ordering constraint inside the batch. Use
  `depth = 1 − (layer*256 + z + 0.5)/2048`, `LESS` test. `discard` disables early-z on most GPUs,
  so overdraw is paid in full; at our fill sizes that's fine (see §8).
- Instance upload: one `bufferSubData` per frame from a preallocated `ArrayBuffer`
  (orphan with `bufferData(size, STREAM_DRAW)` first). 5 000 instances = 120 KB/frame [E: 5000×24 B].

### 1.4 Layers and depth in a side view

| id | layer | parallax k | lit by | fogged |
|---|---|---|---|---|
| 0–2 | far backdrop bands (sky, distant ruins, far trees) | 0.15 / 0.3 / 0.5 | ambient + sky + coarse light | heavy |
| 3 | back wall (walls behind the play plane, 1.0 parallax) | 1.0 | all lights, receives shadows | light |
| 4 | play: terrain, props, actors, pickups | 1.0 | all lights, **casts** shadows | none |
| 5 | play-front: grass tufts, vines in front of actors | 1.0 | all lights | none |
| 6 | foreground silhouettes | 1.25–1.6 | not lit (flag `unlit`), fogged toward near-black | inverse |
| 7 | HUD | — | separate target | — |

- Each layer has an integer camera offset `layerCamInt[l] = floor(cam * k[l]) - 1` (the −1 is the
  1 px margin, §7). Layer id is written to the G-buffer so later passes can recover **layer-world
  coordinates** (`screen + layerCamInt[layer]`), which is what fog, dither anchoring and noise use.
- Far layers change only when their integer offset changes: cache their lit+fogged result (§8).

---

## 2. G-buffer with MRT in WebGL2

### 2.1 Targets

At 642×362 (640×360 + 1 px margin on every side, §7):

| Attachment | Format | Contents | Why this format |
|---|---|---|---|
| G0 | RGBA8 | albedo.rgb, material id | colour-renderable in core WebGL2 |
| G1 | RGBA8 | relief height, emissive, nx, ny | as painted |
| G2 | RGBA8 | layer id, instance flags (flash), tint/dissolve, spare | per-instance data the light pass needs |
| depth | DEPTH_COMPONENT16 | layer/z order | §1.3 |

Clear values (per attachment via `clearBufferfv`/`clearBufferuiv`): G0 `(0,0,0,0)` = empty,
G1 `(0,0,.5,.5)` = flat, G2 `(0,0,0,0)`, depth 1. WebGL2 guarantees `MAX_DRAW_BUFFERS ≥ 4` and
`MAX_COLOR_ATTACHMENTS ≥ 4` [S: ES 3.0 minimums], so three colour targets are portable.

### 2.2 Which formats render everywhere

- **Always renderable in WebGL2 core:** `RGBA8`, `RGB10_A2`, `R8`, `RG8`, `R8UI…RGBA32UI`,
  `R8I…RGBA32I` (all the integer formats), `SRGB8_ALPHA8`, depth formats.
- **Needs `EXT_color_buffer_float`:** rendering to `R16F/RG16F/RGBA16F/R32F/…/R11F_G11F_B10F`.
  Reported on ~99.95% of WebGL2 devices in web3dsurvey's sample, and Baseline "widely available"
  on MDN [S: web3dsurvey-ecbf, mdn-ecbf]. Historical gap: iOS could render 16F but not 32F, so
  some WebKit builds exposed `EXT_color_buffer_half_float` on WebGL2 instead [S: webkit-216010].
  **Rule: request `EXT_color_buffer_float`, then `EXT_color_buffer_half_float`; treat either as
  "16F renderable"; never require 32F render targets.**
- **Linear filtering of 32F** needs `OES_texture_float_linear`; 16F is filterable in core. Integer
  textures are never filterable (use `texelFetch`).
- **Blending into 32F** needs `EXT_float_blend` [S: mdn-float-blend]. Design every pass so it
  never blends into a float target (accumulate in-shader instead); then the question disappears.

### 2.3 Precision pitfalls

- **Lit colour exceeds 1** (shoulder to ~1.6, emissive, bloom). Use RGBA16F; fallback RGBA8 that
  stores `lit × 0.5` and is multiplied by 2 in the snap pass (starter's `u_store`/`u_load`). The
  fallback halves precision to 7 bits; acceptable because the palette snap quantises to 6 bits.
- **Normals in 8 bits**: 128 = 0, decode `(v*255−128)/127`, rebuild `z = sqrt(max(0,1−x²−y²))`.
  Painters should never write x,y with length > 1.
- **Integer recovery from UNORM**: `int(v*255.0 + 0.5)`; never compare floats to `k/255.`.
- **Shader precision**: declare `precision highp float; precision highp int;` and
  `precision highp sampler3D; precision highp usampler2D; precision highp isampler2D;` in every
  fragment shader. Fragment shaders have no default float precision and mobile drivers honour mediump: a mediump
  float is only exact for integers up to 2048 (10-bit mantissa), so world coordinates beyond that
  break dither, noise and texel math [S: GLSL ES 3.00 precision minimums].
- **JFA coordinates**: storing seed offsets in RGBA8 saturates at about 64 px (Emberwick's RC
  path did this and treated out-of-range as blocked) [S: skill radiance-cascades.md]. Use
  **RG16I** (core-renderable) for seed coordinates instead: exact, no saturation, no extension.
- **Orientation**: framebuffers are bottom-up; convert once with `screenY = TH−1−int(gl_FragCoord.y)`
  whenever going into world space. `readPixels` rows are bottom-up [S: skill gl-pitfalls.md].

---

## 3. Direct lighting

### 3.1 Light model

All lights live in a uniform block (UBO, std140), up to 32 per frame after CPU culling:

```glsl
struct Light {            // 3 × vec4 = 48 bytes; 32 lights = 1.5 KB
  vec4 posRad;            // screen x, y (px, y down), z (px toward camera), radius
  vec4 colInt;            // linear colour × intensity, w = shadow slot (−1 none)
  vec4 dirCone;           // spot: dir.xy (y down), cos(inner), cos(outer); point: (0,0,−2,−2)
};
layout(std140) uniform Lights { Light L[32]; int nLights; vec3 ambient; vec4 sunDirCol; … };
```

Per pixel (play, back-wall and play-front layers):

```glsl
vec3 N = decodeNormal(g1.ba); N.y = -N.y;            // to y-up math
vec3 P = vec3(px.x, -px.y, h);                       // h = relief height
vec3 L = ambient * ambientOcc + emissive * kE;
for (int i = 0; i < 32; i++) { if (i >= nLights) break;
  vec3 d = vec3(lp.x - P.x, -lp.y - P.y, lp.z - P.z);
  float r2 = lp.w*lp.w, d2 = dot(d.xy, d.xy);        // falloff in the 2D plane (reads better)
  if (d2 >= r2) continue;
  vec3 l = d * inversesqrt(max(dot(d,d), 1e-4));
  float att  = falloff(d2 / r2);
  float ndl  = max((dot(N,l) + WRAP) / (1. + WRAP), 0.);          // wrap ≈ 0.35 (skill prior)
  float cone = spot(dirCone, -l.xy);                               // 1 for point lights
  float sh   = shadow(i, px);                                      // §4, 1 when no slot
  vec3  H    = normalize(l + vec3(0,0,1));                         // viewer at +z
  float spec = specK * pow(max(dot(N,H),0.), gloss) * ndl;         // material table
  float rim  = rimK * pow(1. - N.z, 2.) * max(dot(N.xy, l.xy), 0.);// edge catch-light
  L += colInt.rgb * att * cone * sh * (ndl + rim) + colInt.rgb * att * cone * sh * spec * specTint;
}
vec3 lit = albedo * shoulderHue(L);
```

- **Light z.** A side-view light hangs *in front of* the layer plane. z ≈ 16–32 px for torches and
  the player's lantern (skill prior: 24–34 for top-down; a light at z≈0 only grazes walls and
  rooms go black [S: skill]). Back-wall pixels (layer 3) get an extra `+layerDepth` added to the
  light's z (e.g. +24 px) so torches light the wall behind them more softly than the terrain they
  sit on, which sells depth for free.
- **Falloff that reads as pixel art.** Use the starter's "even" curve `att = (1 − d²/r²)²`
  (a flat-topped disc with a soft rim) as default and keep "focused" `(1 − d/r)²` behind a URL
  option [S: skill look-decisions pairs 6–7]. Optionally **band the falloff**:
  `att = floor(att*B + ditherBias)/B` with B = 4–6, where `ditherBias` is the world-anchored Bayer
  value × 0.5 — this produces the stepped concentric pools typical of hand-lit pixel art (and of
  the Emberwick lamp halos) without relying solely on the snap. Banding vs not is a look setting:
  blind A/B.
- **Spot / cone lights** (window light, lanterns with hoods, boss eye beams):
  `spot = smoothstep(cosOuter, cosInner, dot(normalize(-l.xy), dir))`, evaluated in the 2D plane.
- **Directional sky light** (one per room): `L += sunCol * sunVis(px) * max(dot(N, sunDir), 0)`,
  with `sunVis` from the directional shadow map (§4.4). No falloff.
- **Specular**: keep it rare and small. Gloss from a 4-entry table (4, 8, 16, 32); `specK` from the
  material. Wet stone, metal and water get it; cloth, moss and earth get 0. A pixel-art specular is
  a 1–2 px highlight that snaps to the top of its ramp, not a smooth lobe.
- **Rim**: lights behind a silhouette (`dot(N.xy, l.xy) > 0` while N faces sideways) add a thin
  catch-light on edges: this is what separates a dark hero from a dark wall in heartroot-type rooms.
  Also give the **player** a faint view-locked rim (fixed key from upper left) on the low tier.
- **Foliage wrap**: material flag 4 uses `ndl = 0.5 + 0.5*dot(N,l)` (translucency) so leaves and
  moss glow when backlit.

### 3.2 Tone: shoulder with hue-preserving roll-off

From the skill (and the starter shader): keep light linear up to 1 so a fully lit pixel equals its
painted colour and snaps back to the same palette entry; above 1 roll off toward ~1.6; roll off
**by hue**: compress the max channel, scale the others by the same factor:

```glsl
vec3 shoulderHue(vec3 L) {
  float m = max(L.r, max(L.g, L.b));
  return m <= 1. ? L : L * ((1. + S*(1. - exp(-(m-1.)*1.5))) / m);   // S ≈ 0.6
}
```

Per-channel roll-off bleached warm light toward grey on cool stone; hue roll-off won a blind A/B
(low confidence) [S: skill look-decisions pair 1].

### 3.3 Light management (CPU)

- Cull to lights whose radius intersects the 642×362 view (+ guard band if shadows use it), sort by
  distance to view centre × 1/intensity, keep 32. Fade a light's intensity over 8 frames when it
  enters/leaves the kept set so the cap never pops.
- Flicker per light on the CPU from the deterministic frame counter: smooth sum of two sines with a
  hashed phase (never `Math.random`). Flicker must not change radius by fractional pixels every
  frame if pools are banded (it makes the band edges crawl): flicker intensity, quantise radius to
  whole px.
- Light positions are rounded to whole world pixels, like sprites.

---

## 4. 2D shadows

### 4.1 Occluder mask

One `R8` target (or reuse G0.a + material flag) at shadow resolution: 1 where the play layer's
material has the occluder flag. **Terrain occluders are static per room**, so the mask, the SDF
and the shadow maps of static lights are computed once on room load and on destruction events, not
per frame. Actors are excluded from the occluder set by default (small shadows from a 16×24 hero
are visual noise and cost a rebuild per frame); a boss may opt in.

The occluder test needs a **skin**: terrain pixels are themselves occluders, and their lit faces
must not shadow themselves. A pixel is lit if `distToPixel ≤ firstHit + SKIN` with SKIN ≈ 3–4 px
(the lit surface band of a wall). This applies to all three methods below.

### 4.2 The three candidates

**(a) 1D polar shadow maps per light** [S: mattdesl-2dshadows, gamedev-1dshadow].
For each shadowed light, one row of an atlas texture: A angles (texels), each storing the distance
along that ray to the first occluder.
- Build: one draw over a `A × nShadowLights` target; each fragment marches its ray at 1 px steps
  through the occluder mask up to the light radius, `break` on first hit.
  Cost = A × radius taps per light worst case.
- Lookup: `θ = atan(dy, dx)`; `u = θ/2π·A`; `lit = step(dist, firstHit + SKIN)`. Soft edge: 3–5
  taps across neighbouring angles with a width that grows with `dist` (PCF), giving a penumbra that
  widens away from the occluder edge. Wrap-around at θ = ±π: fetch with `(u mod A)`.
- Quality: crisp, pixel-exact hard shadows; straight edges stay straight if A ≥ 2πr (one texel
  per px of circumference at the radius) — A = 512 covers r ≤ 81 px exactly and r ≤ 160 with
  ≤ 2 px error at the rim [E: arc length 2πr/A]. Use A = 1024 for the room's big lights.
- Cost at 640×360, 32 lights, A = 512, mean radius 128: build 32×512×128 = 2.1 M mask taps
  worst case (early exit typically halves it); lookup ≈ 3 taps × lights touching the pixel.
  [E: arithmetic.] Static lights cache their row → per-frame build is only moving lights (1–4).
- Limits: point/spot lights only; no bounce; penumbra is faked.

**(b) Occluder SDF via jump flooding + sphere-traced soft shadows**
[S: rong-tan-jfa, demofox-jfa, wiki-jfa, jason-gi, iq-softshadow].
- JFA: seed pass writes the pixel's own coordinate where occluder, else (−1,−1); then
  `ceil(log2(max(W,H)))` passes with offsets W/2, W/4 … 1, each taking the 3×3 neighbourhood at that
  offset and keeping the nearest seed; final pass writes `distance = length(seed − p)` to an R16F
  (or R8 normalised over 64 px if float targets are missing). JFA+1 (one extra pass at offset 1)
  removes most errors [S: wiki-jfa].
- Shadow per pixel per light: march from pixel to light; `t += max(sdf(p+dir*t), 1)`;
  `res = min(res, k * sdf / t)` (k ≈ 8–16 for pixel-sharp penumbrae); terminate at the light.
- Cost: JFA on a 704×424 guarded target = 10 passes × 9 taps × 298 k px ≈ 27 M taps, **once per
  room** (static). Per frame: ~16–24 march steps × ~6 lights affecting an average pixel ×
  232 k px ≈ 22–33 M taps [E: arithmetic; 6 lights/pixel assumes CPU-culled light radii ~128].
- Quality: true soft shadows, accurate everywhere, handles spot and area lights, and the same SDF
  serves RC (c) and light-shaft marching (§5). Costs 10–15× the polar lookup per frame.

**(c) Radiance cascades 2D GI** [S: skill radiance-cascades.md, sannikov-rc, holo-rc, jason-rc, otavio-rc].
- Emission target (albedo·emissive + analytic lights injected as small discs) + occluder SDF from
  (b). Cascade c has probe spacing `s·2^c`, `4^(c+1)` directions per probe, and ray interval
  `[a·4^(c−1), a·4^c]` (overlap ~1.5× per Emberwick's notes). Merge top-down; use the **bilinear
  fix** (trace from the lower interval start to each of the four upper probes' interval start) or
  light leaks through thin walls. Gather cascade 0 weighted by the normal.
- Cost: each cascade traces ≈ 4 × (pixels / s²) intervals (probes ÷4 per level, rays ×4), so
  5 cascades at s = 1 px on 704×424 ≈ 6 M intervals × ~6 SDF taps ≈ 36 M taps + bilinear-fix
  traces ×4 ≈ 150 M taps per full update [E: arithmetic]. At s = 2 px: ÷4 ≈ 37 M; with Emberwick's
  staggered refresh `[1,1,2,4,4]` frames ≈ 0.6× ≈ 22 M taps/frame [E].
- Quality: bounce light, coloured spill from emissive mushrooms and lava, soft shadows from every
  emitter including area lights, sky as a light. It is what Emberwick's high tier used.
- Limits: noise/ringing at low ray counts, precision clipping in RGBA8 fallback, complexity
  (~600 lines of GLSL+JS [E: from Emberwick's structure as described in the skill]).

### 4.3 Throughput assumption and the comparison

[E] Assumed effective dependent-fetch throughput for full-screen passes: low-end integrated
(Intel UHD 620 class, old MacBook Air) ≈ 3–5 G taps/s; Apple M1-class ≈ 15–25 G taps/s; mid
discrete ≈ 50+ G taps/s. Derived from typical peak texel rates divided by ~3 for dependent,
cache-unfriendly access. Treat every ms figure below as ±2×; measure with the governor.

| Method | Per-frame taps (32 lights) | Low-end integrated | M1-class | Look |
|---|---|---|---|---|
| none | 0 | 0 | 0 | pools leak through walls (arcs outside rooms [S: skill look-decisions case 2]) |
| (a) polar, cached static lights | ~2–4 M | ~0.6–1 ms | ~0.15 ms | crisp hard shadows, PCF fake penumbra |
| (b) JFA SDF + sphere trace | ~25–35 M | ~6–10 ms | ~1.5–2 ms | correct soft shadows |
| (c) RC, s = 2 px, staggered | ~22 M + gather | ~5–8 ms | ~1–1.5 ms | bounce + soft shadows from all emitters |
| (c) RC, s = 1 px, every frame | ~150 M | unusable | ~7–10 ms | best |

### 4.4 Directional (sky) shadow map

Same idea as (a) but with parallel rays: rotate into light space and store, per light-space column
(width W + H·|tanθ| ≈ 900 texels), the first occluder depth along the sun direction. Lookup is one
tap: `sunVis = step(depthAlongSun(px), firstHit + SKIN)`, softened with 3 taps. Static per room.
This single texture also drives the light shafts (§5.1).

### 4.5 Recommendation: tiered

| Tier | Direct lights | Shadows | Indirect | Notes |
|---|---|---|---|---|
| **Low** | ≤ 16 analytic | none for points; sky map on (1 tap, static) | emissive glow mip (bloom) as fake bounce | must already match the bar's look |
| **Medium (default)** | ≤ 32 analytic | **polar 1D maps for up to 16 shadow-casting lights** + sky map | glow mip | cached static rows; rebuild moving lights |
| **High** | ≤ 32 analytic | polar maps (crisp contact) | **RC at s = 2 px, staggered, frozen when static**, normal-weighted gather | Emberwick-class; add last |

Why polar is the workhorse rather than SDF tracing: our occluders are static terrain, the art is
pixel-crisp so hard-ish shadows match it, and with cached rows the per-frame cost is a few taps per
pixel. SDF soft shadows (b) are not a tier of their own: the SDF is built on High for RC and shafts,
and RC already provides soft occlusion for bounce.

**Exact specification of the polar path (Medium/High):**

```
Textures
  occ      R8      704×424   occluder mask (guard band 32 px), rebuilt on room load / destruction
  polar    R16UI   A×16      A = 1024; row i = shadow slot i; value = first-hit distance × 8 (1/8 px)
Pass P1 (per dirty row only; scissor to that row)
  fragment (a, slot): θ = (a + .5)/A·2π;  dir = (cos θ, sin θ);  o = lightPos[slot] + guard
  for (int s = 0; s < 512; s++) { if (float(s) >= radius) break;
     ivec2 q = ivec2(floor(o + dir*float(s))); if (texelFetch(occ,q,0).r > .5) { out = s*8; return; } }
  out = 65535
Light pass lookup for slot ≥ 0
  vec2 d = px - lightPos; float r = length(d); float a = (atan(d.y,d.x)/6.2831853 + .5)*A;
  float w = clamp(r * PENUMBRA / radius, 0., 3.);       // PCF half-width in texels, grows with r
  float acc = 0.; for (k=-2..2) { float hit = float(texelFetch(polar, ivec2(mod(a+k*w*.5, A), slot),0).r)/8.;
     acc += step(r, hit + SKIN); }
  sh = acc / 5.;   // optionally quantise sh to {0, .5, 1} so the penumbra is one dithered band
Cache: a row is dirty when its light moved ≥ 1 px, its radius changed, or occ changed.
```

**High tier RC**: follow `references/radiance-cascades.md` as the description to reimplement:
JFA SDF in RG16I→R16F, 5 cascades, `4^(c+1)` rays, bilinear fix, stagger `[1,1,2,4,4]`, freeze
after ~12 static frames (hash of instance buffer + light set), 48 px guard band (the brief's other
docs use 32; pick one when the target sizes are fixed), sky baked once per room. Inject analytic
lights into the emission target **only for their bounce**, and keep their direct term analytic,
otherwise the direct light double-counts.

---

## 5. Atmosphere

All atmosphere terms are computed in a single **composite pass** that runs after the light pass and
before the snap, reading lit colour, G-buffer layer ids, the sky shadow map and bloom. Everything is
added in linear lit space so the snap turns it into palette steps.

### 5.1 Light shafts (god rays)

Screen-space radial blur (the 3D-game approach) is wrong for us: it smears pixel-art edges and needs
the light on screen. In a side view an **analytic shaft is one tap**: an air pixel at `p` is lit by
the sun iff `p` is closer along the sun direction than the first occluder (§4.4). So:

```glsl
float inAir  = (layer <= 3) ? airDepth[layer] : 0.;           // air between camera plane and this layer
float vis    = sunVisSoft(px);                                 // 3 taps of the sky map
float n      = valueNoise(worldPx.x*0.02 + t*0.05, worldPx.y*0.01); // slow drifting density
float shaft  = shaftK * vis * inAir * (0.6 + 0.4*n);
lit += sunCol * shaft;
```

Shafts then start exactly at gaps in the canopy and stop at ledges, like the pale diagonals in the
craneyard capture. Quantise `shaft` into 3–4 bands before adding (world-anchored dither between
bands) so it reads as painted bands rather than a gradient. Point-light halos use the same idea with
the polar map: air within a light's radius gets `haloK * att^3 * sh`. Cost: ≤ 4 taps/px.

### 5.2 Depth fog per parallax layer and haze

Per layer l (from G2.r): `lit = mix(lit, fogCol(l, y), fogAmt[l])`, with `fogCol` a vertical
gradient (lighter near the horizon band, darker at top/bottom) and `fogAmt` rising with distance
(e.g. far bands 0.65/0.45/0.3, back wall 0.12, play 0, foreground: mix toward near-black 0.7).
Matches the bar's atmospheric perspective: each band lighter and lower-contrast. Add a **contrast
squash** for far layers `lit = mix(vec3(luma), lit, satK[l])` before fog, so far layers lose
saturation too. Haze in the play layer: a low-amplitude `fogAmt` that grows below a "mist line"
(flooded floors, Bardo threshold). Cost: 0 extra taps.

### 5.3 Dust motes and embers

Particles are pixel elements in the instance batch (1–2 px, layer 3–5), positions simulated in the
deterministic sim and rounded to whole world px. Two kinds: **emissive** (embers, spirit wisps: G1
emissive set, they light themselves) and **scattering** (dust: material flag `mote`; the light pass
gives them `brightness = Σ lights + sunVis` with no N·L, so they are invisible in shadow and sparkle
inside shafts and pools). Cap ~2 000 motes per screen [E: 2 000 instances = 48 KB/frame].

### 5.4 Bloom and emissive glow that stay pixel-crisp

1. Extract at half res (321×181): `max(lit − 1, 0) + albedo·emissive·kGlow`.
2. Dual-Kawase down 4 levels (181→90→45→23), up 4 levels (each level 4–5 bilinear taps; 16F).
3. In the composite pass, add `bloom * kBloom` to lit **before the snap**. The snap and the
   world-anchored dither turn the soft halo into 2–4 concentric palette rings with dithered
   boundaries: crisp, on-palette and stable as the camera moves.
4. Never add bloom after the snap or in the present pass: that produces off-palette smears at the
   output resolution (the most common way this kind of renderer stops looking like pixel art).
Cost: ~0.12 M fragments total [E: sum of mip areas] — negligible. On Low, the glow mip doubles as
fake bounce (`lit += albedo * bloomMip3 * kBounce` on surfaces).

### 5.5 Water: reflection and refraction for flooded floors

Water is a material flag on painted pixels (surface line + body). In the composite pass (needs the
previous lit target as a separate texture, so composite reads `litTex` and writes `compTex`):
- **Reflection** (pixels above nothing, i.e. in the water body, sampling above the waterline `yw`):
  `src.y = 2*yw − y − 1`; horizontal wobble `dx = round(sin(worldY*0.7 + t*2.)*A)` with A ∈ {0,1}
  px — **integer** offsets only; fade by depth below the surface; tint toward water colour;
  sample is pre-snap lit colour so the reflection re-snaps cleanly.
- **Refraction** of things under water: same integer `dx` applied to the body's own lit colour,
  darkened by depth.
- Surface line: 1 px highlight row that catches the sun/sky (`spec` from the material table).
Cost: 1–2 taps on water pixels only.

### 5.6 Heat shimmer

A shimmer region (lava realm, forge boss) is a screen-space rect list in a UBO; inside it, read lit
colour at `px + ivec2(round(sin(worldY*0.9 + t*6.)*mask), 0)` with `mask ∈ {0,1}` from a world
anchored noise. Again integer offsets so no new colours are invented before the snap.

---

## 6. Palette and finish

### 6.1 Snap through an OKLab LUT

From the skill, unchanged in principle: lit (+atmosphere) colour → clamp → 6 bits/channel → fetch
a 64³ RGBA8 3D texture (`texelFetch(lut, ivec3(b,g,r))`, NEAREST) → R = nearest palette index,
G = second index (dither partner), B = dither weight (0–0.5 scale), A = flags → choose by Bayer
threshold → `texelFetch(paletteTex, ivec2(idx, realmRow))`.
- Distances in **OKLab** (nearest in RGB picks perceptually wrong neighbours).
- **Dither partner rule** `'nearest'` vs `'ramp'`: palette-size dependent (large palettes lean
  `'nearest'`, ~16 colours lean `'ramp'`) — blind A/B on our frames [S: skill]. The bar uses ~88
  colours, so `'nearest'` with OKLab-distance gating (no dither when partners are > ~0.22 apart) is
  the prior.
- LUT build: 262 144 cells × P palette colours; for P = 96 that is 25 M OKLab distance evaluations
  ≈ 100–250 ms in JS [E: ~5–10 ns per evaluation in V8] → build in a worker at boot and per realm,
  cache by palette hash. Memory 1 MB per LUT [64³×4 B].
- **Emberwick's alternative** (dead zone 0.08 + chroma-weighted pair gating ×4 + 3×3×3 swatch
  pinning around each palette colour) is an untested candidate against the starter's 0.45 [S: skill
  look-decisions case 1]. Build both behind URL options and A/B blind on Samsara frames.

### 6.2 Ordered dithering anchored to world pixels, with a dead zone

```glsl
ivec2 w = screenTopDown + layerCamInt[layer] + ivec2(4096);     // per-LAYER world anchor
float thr = (BAYER4[(w.y & 3)*4 + (w.x & 3)] + .5) / 16.;
float wt  = lut.b * .5;  wt = wt < DEADZONE ? 0. : wt;           // exact palette colours never flip
int idx   = wt > thr ? partner : nearest;
```

- Anchor per layer (parallax layers each have their own world), not per screen: a screen-anchored
  pattern crawls on every camera move. The +4096 keeps `&` away from negative numbers.
- The dead zone is required for correctness (6-bit quantisation nudges an exact palette colour
  toward its neighbour) and its width is a look decision. Gate: every palette colour must snap to
  itself at all 16 Bayer positions; `lutStats().ditherPct` > 0 [S: skill].
- With the present-pass sub-pixel shift (§7) the dither moves *with* the world, so it never crawls.

### 6.3 Tone curve, grading per realm, vignette

Order inside the composite pass, before the snap:
`lit (shoulder already applied) → fog/shafts/bloom/water → grade → vignette → snap`.
- **Grade per realm** as a 3×3 colour matrix + per-channel lift/gain (12 floats in a UBO) — not a
  second 3D LUT, since the palette LUT already defines the colour world. Realm palettes are rows of
  `paletteTex` (realm row index uniform); each realm has its own snap LUT (1 MB each, built lazily).
  Crossfades between realms (Bardo → underworld) blend grades, never palettes: palettes swap on a
  black frame or behind a full-screen effect.
- **Vignette** in lit space: `lit *= mix(1., 1. − V, smoothstep(.55, 1.05, length(uv−.5)*1.6))`
  then quantised into 2–3 bands by the snap. Keep V ≤ 0.35: the bar frames its shots with
  foreground silhouettes (layer 6), which the vignette should support, not replace.
- Death/rebirth effects (Samsara's loop): a desaturate-to-palette-ramp grade, a radial "pull" with
  integer pixel offsets, and palette-row swaps are all cheap here.

---

## 7. Presentation

### 7.1 Whole-number upscale

Canvas backing store = `clientSize × devicePixelRatio`; scale `k = max(1, floor(min(cw/640, ch/360)))`;
centre; letterbox colour = realm void colour × 0.5. Sample with `texelFetch` only. 1280×720 → 2×,
1920×1080 → 3×, 2560×1440 → 4×, 3840×2160 → 6× [arithmetic]. HUD is drawn into its own 640×360
RGBA8 target (no margin, no camera offset) and composited in the present pass at the same k.

### 7.2 Smooth sub-pixel scrolling with a crisp grid

The camera position is a float (smoothed follow, look-ahead, shake). Each frame:

```
camI   = floor(cam)                    // per layer: floor(cam * k_l)
frac   = cam − camI                    // in [0,1)
render G-buffer/light/snap at origin camI − 1, size 642×362   (1 px margin on all sides)
present: shift = round(frac * k) output px                    // quantised to the output grid
         src  = floor((outPx + shift) / k) + 1                // +1 skips the margin
```

At k = 3 the world scrolls in 1/3-pixel steps while every internal pixel stays a crisp k×k block.
For parallax layers with their own fraction, the Medium/High path renders far layers (0–2) to their
own cached RGBA8 targets (already lit, fogged and snapped; they change only when their integer
offset changes) and the present pass composites them with **their** quantised fractions, then the
main frame (with coverage alpha = layer > 2) on top. Low tier and milestone 1: one shared fraction;
far layers step at whole pixels (slight stepping on slow layers, acceptable). This is the technique
Emberwick uses per layer [S: skill pixel-lighting-pipeline "Keep the camera on whole pixels"].

### 7.3 Pixel-locked particles and screen shake

- Particles and actors: positions in sim are floats; drawn at `round(pos)`; they ride the same
  present shift, so they move in lockstep with the world (no swimming against tiles).
- Screen shake: add a deterministic offset to `cam` **before** the floor/fraction split. Small
  shakes (< 1 internal px) become output-pixel shakes for free; large shakes move whole pixels.
  Quantise shake to the output grid (it is, via `round(frac*k)`).
- HUD is never shaken (separate target).

---

## 8. Performance and robustness

### 8.1 Frame budget

16.67 ms at 60 Hz. Target split [E: typical for a JS game with this sim size]: sim + JS render
prep ≤ 4 ms, GPU ≤ 8 ms on the low-end tier target, ≥ 4 ms headroom for GC and the compositor.

### 8.2 Per-pass cost at 642×362 (232 404 px)

| Pass | Fragments | Taps/frag | Total taps | Notes |
|---|---|---|---|---|
| G-buffer (overdraw ~3) | ~0.7 M | 2–3 | ~2 M | discard, 3 MRT writes |
| Light (32 lights) | 0.23 M | 3 + 1 mat + ~3 per shadowed light touching | ~3–6 M | ALU: 7.4 M light iterations |
| Polar rebuild (moving lights only) | 1024×4 | ≤ 512 | ≤ 2 M | cached rows otherwise |
| Bloom chain | ~0.12 M | 4–5 | ~0.6 M | 16F |
| Composite (fog, shafts, water, grade) | 0.23 M | 3–6 | ~1.4 M | |
| Snap | 0.23 M | 3 | ~0.7 M | 3D LUT + palette |
| Present @1080p | 2.07 M | 1–3 | ~2–6 M | output-res; scales with display |
| **Medium total** | | | **~12–19 M** | ≈ 3–5 ms low-end, < 1 ms M1 [E: §4.3 rates] |
| + RC (High) | | | +22 M | ≈ +5–8 ms low-end → High is not for low-end |

[All E: arithmetic from the formats and pass structure above.] Draw calls: ~10–14 per frame
(G-buffer 1–3, light 1, polar 0–1, bloom 8, composite 1, snap 1, far-layer caches 0–3, present 1).
Fill rate is not the constraint at 640×360; the present pass at 4K (8.3 M px) is the largest single
pass on big displays — keep it one tap per pixel.

### 8.3 Quality governor

From the skill's description of Emberwick's governor [S: skill radiance-cascades.md]: measure frame
time; step down a tier after two windows where > 10% of frames exceed ~18.5 ms; if stepping down
did not cut frame time ~15%, step back up (vsync cap, not GPU bound); probe upward only on room
change after a run of good frames; calibrate once at boot against ~13 ms. Add: honour
`?quality=low|medium|high` to pin a tier for captures and tests (the governor must never change
tier inside a deterministic capture). Optional GPU timing: `EXT_disjoint_timer_query_webgl2` where
exposed (often unavailable/blocked; treat as debug-only).

### 8.4 Context loss

Listen for `webglcontextlost` (call `preventDefault()`, pause the render loop, keep the sim paused
too, show a "restoring" overlay) and `webglcontextrestored` (rebuild every program, texture,
framebuffer, VBO, UBO; re-upload atlases from the CPU `PixelBuf` caches or re-bake from seeds;
rebuild LUTs from cache; mark all polar rows/SDF/RC dirty). Test path: `WEBGL_lose_context`
`loseContext()/restoreContext()` behind a debug key, checked by the harness. If rebuild throws,
show an error, never a silent black canvas [S: skill gl-pitfalls].

### 8.5 ANGLE / Metal on macOS

- Chrome and Safari on macOS run WebGL over ANGLE's Metal backend. A 2025 report describes a WebGL
  game stuttering on Metal but not on GL/D3D, still under investigation [S: angle-metal-thread];
  a WebKit engineer noted non-constant global variables are costly in the Metal backend
  [S: webkit-metal-perf, via search summary]. Practice: no mutable globals in shaders, constant
  loop bounds with `if (i >= n) break`, keep shaders small and specialised (one program per pass,
  variants via `#define` rather than uniform branches where the branch is per-frame constant).
- Shader compile/link can take tens to hundreds of ms per program on first use [E: typical ANGLE
  translation cost]; compile all programs at boot behind the title screen, check status only after
  `KHR_parallel_shader_compile`'s `COMPLETION_STATUS_KHR` reports done, never on the first
  gameplay frame. `ANGLE_METAL_PRINT_MSL_ENABLE=1` dumps translated shaders when debugging
  [S: angle-msl-doc].
- Apple GPUs are tile-based: call `invalidateFramebuffer` on transient targets after their last read
  (bloom mips, G-buffer after the light pass on Low) and clear rather than load at pass start.
- Never sample a texture attached to the bound framebuffer (feedback loop → error on ANGLE):
  composite reads `litTex`, writes `compTex`.
- `readPixels`, `getError`, `finish` force a CPU–GPU sync [S: mdn-webgl-bp]; only in debug/capture.

### 8.6 Headless capture and determinism

- `preserveDrawingBuffer: false` (faster); captures read the **internal** 640×360 snapped target
  (`readFrame()`), not the canvas, inside the same frame, rows flipped to top-down [S: skill].
- Headless: Playwright's `chrome-headless-shell` with `--use-angle=swiftshader
  --enable-unsafe-swiftshader` (never the system Chrome). SwiftShader is CPU: High tier will be slow,
  so captures pin `?quality=medium` unless testing RC.
- Debug handle: `window.__samsara.render.view = 'final'|'lit'|'albedo'|'normal'|'height'|'emissive'|
  'material'|'layer'|'light'|'shadow'|'occluder'|'sdf'|'polar'|'sky'|'fog'|'bloom'|'gi'|'overdraw'`.
  `capture({views:[…]})` returns one PNG per view at 640×360 from the same simulated frame.
- Light pass and snap must be deterministic for a given frame (no time-of-day, no `performance.now`
  inside the renderer; time comes from the sim frame counter).

---

## 9. Recommended architecture

### 9.1 Pass list (Medium tier; High adds the bracketed passes)

| # | Pass | Reads | Writes (format, size) | When |
|---|---|---|---|---|
| 0 | Room bake upload | CPU chunk buffers | chunk atlas color/data (RGBA8 4096²) | room load |
| 1 | Occluder mask | chunk instances (play layer) | `occ` R8 704×424 | room load / destruction |
| 2 | Sky shadow map | `occ` | `sky` R16UI 1024×1 | room load / destruction |
| 3 | Polar shadow rows | `occ`, light UBO | `polar` R16UI 1024×16 | dirty rows only |
| [3a] | JFA seed + 10 passes + dist | `occ` | `jfa` RG16I ping-pong ×2, `sdf` R16F 704×424 | room load |
| 4 | G-buffer (instanced) | atlases, chunk atlas, instance VBO | G0/G1/G2 RGBA8 642×362 + depth16 | every frame |
| [4a] | Emission extract | G0, G1, lights | `emit` RGBA16F 704×424 (guard) | every frame |
| [4b] | Cascades 4→0 + merge | `emit`, `sdf` | `rc[c]` RGBA16F (direction-first layout) | staggered |
| 5 | Light | G0–G2, material, Lights UBO, `polar`, `sky`, [rc0] | `lit` RGBA16F 642×362 (RGBA8 ÷2 fallback) | every frame |
| 6 | Bloom down/up | `lit`, G0/G1 | `bloom[0..3]` RGBA16F 321×181 … 41×23 | every frame |
| 7 | Composite | `lit`, G2, `sky`, `bloom`, water/shimmer UBO, grade UBO | `comp` RGBA16F 642×362 | every frame |
| 8 | Snap | `comp`, `lut` RGBA8 64³ 3D, `palette` RGBA8 256×R | `out` RGBA8 642×362 | every frame |
| 9 | Far-layer cache (layers 0–2) | same chain, restricted | `far[l]` RGBA8 642×362 | when integer offset changes |
| 10 | HUD | HUD instances | `hud` RGBA8 640×360 | when HUD changes |
| 11 | Present | `far[]`, `out`, `hud` | canvas | every frame |

Low tier: skip 3 (no point-light shadows), 9 (single fraction), cap 16 lights.

### 9.2 Uniforms (UBOs)

- `Frame` (std140): view size, `layerCamInt[8]` (ivec2), frame counter, time, debug view id,
  store factor, dither dead zone, tier.
- `Lights`: `Light L[32]` (48 B each), `nLights`, ambient, sun dir/colour, shadow slot map.
- `Look`: wrap, shoulder, emissive k, falloff mode, band count, spec table, rim k, bloom k,
  fog colours/amounts per layer[8], sat per layer, shaft k/air depth per layer, vignette, grade
  matrix + lift/gain, realm palette row.
- `Fx`: water rects + waterline y, shimmer rects, flash list.
Every look value is a URL-overridable default with a comment recording its blind-A/B verdict or
"no verdict yet" (skill locked practice).

### 9.3 Module breakdown

```
samsara/src/render/
  gl.js            context creation, extension probe, program/texture/FBO/UBO helpers, context loss
  formats.js       capability table (float targets? half-float only?), target descriptors per tier
  atlas.js         shelf packer, PixelBuf → atlasColor/atlasData upload, frame cache keys
  chunks.js        room chunk textures from baked layers (worker output), chunk instances
  batch.js         instance VBO writer (24 B/instance), layer/z depth keys, draw submission
  materials.js     material id table → 256×1 texture; flag constants shared with art painters
  lights.js        CPU cull/sort/cap-32, deterministic flicker, enter/exit fades, UBO packing
  shadows.js       occluder mask, sky map, polar rows (dirty tracking)
  sdf.js           JFA (High tier only)
  cascades.js      radiance cascades (High tier only)
  atmosphere.js    bloom chain, composite pass (fog, shafts, motes, water, shimmer, grade, vignette)
  palette-lut.js   OKLab LUT build (worker-safe, DOM-free), lutStats(), self-snap check
  snap.js          snap pass
  present.js       layer caches, fractional shift, HUD composite, letterbox, fade
  governor.js      tier selection and probing
  debug-views.js   view ids + per-view shader branches, overdraw counter
  capture.js       readFrame(), multi-view capture for the harness
  renderer.js      orchestrates passes per tier; the only module game code imports
  shaders/*.glsl.js  one exported template string per pass (shared chunks: decode, bayer, noise, oklab)
```

DOM-free (Node-checkable): `materials.js`, `lights.js` (CPU part), `palette-lut.js`, the packer in
`atlas.js`, and pure-math helpers. GL modules take a `gl` handle.

### 9.4 First milestone subset (renderer for the vertical-slice room)

Build this and nothing else first; it must already pass a fresh-observer gate against the bar:

1. `gl.js`, `atlas.js`, `batch.js`, `materials.js`: instanced G-buffer with G0/G1/G2 + depth16,
   layers 0–6, one atlas page, one room baked into chunks.
2. Light pass: ≤ 32 point lights with z, wrap Lambert, "even" falloff, hue shoulder, emissive,
   ambient, rim; spec and spots stubbed to 0.
3. Composite: per-layer fog + saturation squash, foreground darkening, vignette. **No** shafts,
   water, shimmer, bloom yet — except one cheap glow: emissive extract at half res with two
   blur levels, added pre-snap (the bar depends on emissive halos).
4. Snap: OKLab LUT built in a worker, world-anchored Bayer with dead zone, self-snap gate.
5. Present: 642×362 margin, one shared fraction, HUD target, letterbox; integer scale only.
6. Debug views `final/lit/albedo/normal/height/emissive/layer/light/fog` and `readFrame()`;
   `?quality=`, `?view=`, plus URL overrides for dead zone, falloff, gain, radius, fog amounts.
7. Context loss handling (it is cheap to add while the resource list is small).

Milestone 2: sky shadow map + analytic shafts, polar shadows (Medium), full bloom chain, per-layer
fractions, water. Milestone 3 (after the game looks right on Medium): JFA + radiance cascades (High),
governor probing, heat shimmer.

---

## 10. Transfer from the top-down starter

What `pixel-arpg-starter/src/engine/renderer.js` gives us directly: the four-pass skeleton
(G-buffer MRT → light → snap → present), the `gl_VertexID` quad VS with top-left rects, the
float-or-halved lit target, the hue shoulder, wrap lighting, the LUT layout and Bayer table, the
present-pass integer scaling and `readFrame()` flip, the program/uniform-location proxy pattern.
What changes for side view: one draw per sprite → **instanced batch + atlas + depth keys** (the
starter does `drawArrays` per sprite with y-sorting on the CPU); y-sort → **layer/z depth**;
single camera → **per-layer integer offsets + present-pass fraction**; floor-height normals →
**relief toward the camera**; no occlusion → **polar + sky shadow maps**; no atmosphere →
**composite pass**; one baked floor layer → **chunked multi-layer rooms**; G-buffer gains a
material id and a third target for layer/instance data; lights move into a UBO.

---

## Sources

- **[skill]** `~/.claude/skills/pixel-lighting-pipeline/SKILL.md`, `references/gl-pitfalls.md`,
  `references/radiance-cascades.md`, `references/look-decisions.md`;
  `~/.claude/skills/procedural-pixel-art/SKILL.md`; `~/.claude/skills/procedural-pixel-game/SKILL.md`.
- **[starter]** `~/ghq/github.com/draphael89/pixel-arpg-starter/src/engine/renderer.js` (345 lines, read in full).
- **web3dsurvey-ecbf** https://web3dsurvey.com/webgl2/extensions/EXT_color_buffer_float (~99.95% of reports)
- **mdn-ecbf** https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float (Baseline widely available)
- **webkit-216010** https://www2.webkit.org/show_bug.cgi?id=216010 (iOS 16F-only, via search summary)
- **mdn-float-blend** https://developer.mozilla.org/docs/Web/API/EXT_float_blend
- **mattdesl-2dshadows** https://github.com/mattdesl/lwjgl-basics/wiki/2D-Pixel-Perfect-Shadows ; gist https://gist.github.com/mattdesl/5286905
- **gamedev-1dshadow** https://gamedeveloper.com/programming/fast-2d-shadows-in-unity-using-1d-shadow-mapping
- **rong-tan-jfa** https://www.comp.nus.edu.sg/~tants/jfa.html ; https://www.comp.nus.edu.sg/~tants/jfa/i3d06.pdf
- **demofox-jfa** https://blog.demofox.org/2016/02/29/fast-voronoi-diagrams-and-distance-dield-textures-on-the-gpu-with-the-jump-flooding-algorithm/
- **wiki-jfa** https://en.wikipedia.org/wiki/Jump_flooding_algorithm (log2 N passes; JFA+1/+2 error reduction)
- **jason-gi** https://jason.today/gi (naive GI, JFA pass count `ceil(log2(max(w,h)))`, fetched with curl)
- **jason-rc** https://jason.today/rc (RC walkthrough; probe spacing / rcScale knobs, bilinear upper-cascade filtering; fetched with curl)
- **otavio-rc** https://otaviopeixoto1.github.io/portfolio/2DRadianceCascades
- **sannikov-rc** https://arxiv.org/abs/2408.14425 (Osborne & Sannikov, penumbra criterion)
- **holo-rc** https://arxiv.org/abs/2505.02041 (Holographic Radiance Cascades, 2025)
- **iq-softshadow** Inigo Quilez, "soft shadows in raymarched SDFs", https://iquilezles.org/articles/rmshadows/ (the `k·h/t` estimator; from prior knowledge, not fetched this session)
- **deadcells-3d** https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-dead-cells (repost: https://www.jikguard.com/news/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-dead-cells). Relevance: Dead Cells renders 3D models through a pixel-art shader (no AA, low-res render) to get consistent lit sprites — the same idea we get by painting per-pixel normals in code; nothing to copy technically.
- **angle-metal-thread** https://groups.google.com/g/angleproject/c/fzOgBCPtpnU (Metal backend stutter report)
- **webkit-metal-perf** https://bugs.webkit.org/show_bug.cgi?id=255987 (Metal globals cost; via search summary, not read in full)
- **angle-msl-doc** https://chromium.googlesource.com/angle/angle/+/main/doc/MetalBackendShaders.md
- **mdn-webgl-bp** https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices

Not found: no public technical write-up on Astral Ascent's or Blasphemous's lighting pipelines
turned up (searches returned only general normal-mapped-pixel-art material, e.g. The Siege and the
Sandfox's hand-painted normals). Nothing in this document depends on them.
