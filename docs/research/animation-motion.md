# Animation and motion extraction (R1 research)

Scope: how Samsara's characters move. It covers the craft targets (frame counts and timing), the
runtime rig that paints each frame into a pixel buffer, the clip data model, the AI-video-to-motion
pipeline on fal.ai, the offline tools, and a recommendation section that can be acted on directly.

**Labels.** Every number is either **SOURCED** (with a link or local path) or an **ESTIMATE** (with
how it was estimated). The local fal reference (`~/dev docs/Fal`) is a snapshot dated 2026-11-04.
Prices for the two models recommended first were re-read live from `fal.ai/models/<id>/llms.txt` on
2026-12-01. Nothing in this document was run against a paid endpoint. Model picks are
**inference**, and section 6 proposes the test that confirms or replaces them.

**How this squares with "references only".** The `reference-art-loop` skill says video clips are
for timing and are never traced. This pipeline keeps to that. The only things that leave a video
are **numbers**: joint angles, root offsets, contact ticks and durations. No video pixel reaches the
game, and no frame is traced into a sprite. The extracted numbers are a **first draft**. An
animator (agent or human) then cleans them pose to pose, in the same way Dead Cells' animator
re-keyed 3D motion (section 1.1). The pixels the player sees are painted by the rig code every
frame.

---

## 0. What the quality bar shows

A 1:1 crop of `main-ref/quality-bar/emberwick_mosswake_start.png` (1280×720, so 2 screen px per
internal px) shows the Emberwick hero as a dark hooded figure with a two-pixel glowing eye, a
pointed hood tip trailing behind, and a thin dark staff.

| Measurement | Value | Label |
|---|---|---|
| Hero height | about 19 px internal | **ESTIMATE**: counted on an 8× nearest-neighbour crop |
| Hero width, including hood tip | about 17 px | **ESTIMATE**: same crop |

What Emberwick's hero teaches:
- The read comes from silhouette plus one emissive accent, not from interior detail.
- The trailing hood tip does the secondary-motion work that a scarf would.

The brief asks for 32–48 px characters. That is 1.7–2.5× Emberwick's hero. The extra height is
what lets limbs, weapon arcs and smears read in combat, but it also means the outline and value
structure have to hold at a size Emberwick never tested. **Open question for the lead:** lock the
player height. This document works its example at **36 px** (2.25 tiles) and gives every bone
length as a fraction of height, so the choice is one constant.

---

## 1. Craft: frame counts, timing and readability

### 1.1 What the sources say

- **Dead Cells**, the closest analogue to this project. **SOURCED**: Thomas Vasseur, "Art Design
  Deep Dive: Using a 3D pipeline for 2D animation in Dead Cells", Game Developer,
  https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-
  - Characters are skinned 3D models, rendered "in a very small size and without antialiasing" with
    cel shading.
  - Animation is keyed like 2D. Once the animation reads "with the least amount of frames
    possible", interpolation frames are added "before or after the key frames. Never in-between."
    So attacks are pose-to-pose, and VFX carry the sense of speed.
  - Each frame is exported with its **normal map** and lit by a toon shader.
  - Unsolved: "flickering pixels" from rendering a moving model at low resolution.

  **Samsara is the runtime version of this pipeline:**
  - a skeleton posed pose-to-pose;
  - parts rasterised small with no anti-aliasing;
  - normals emitted per pixel;
  - lit by our shader.

  The flicker problem is the one this rig design must solve (section 2.3).
- **Run-cycle timing.** **SOURCED**: Raymond Schlitter (Slynyrd), "Pixelblog 8: Intro to
  Animation", https://www.slynyrd.com/blog/2018/8/19/pixelblog-8-intro-to-animation
  - An 8-frame run at 80 ms per pose, against a 4-frame run at 160 ms per pose.
  - More frames give smoothness, not energy.
- **Combat clocks.** **SOURCED** (local): `~/.claude/skills/aseprite-character-animation/references/combat.md`.
  - At 60 Hz, a 4/3/10-tick quick strike (windup/active/recovery) lasts 17 ticks, or about 283 ms
    before hitstop.
  - Put the decisive body-and-blade silhouette on the **first tick that can register a hit**.
  - Hitstop holds that pose.
  - Durations are integer ticks taken from game data.
  - For preview, round cumulative tick boundaries to milliseconds.
- **Saint11 (Pedro Medeiros), MortMort, Skul, Astral Ascent.** Searches turned up no primary page
  that states frame counts. The Saint11 tutorial index exists (https://saint11.art/blog/pixel-art-tutorials/)
  but is image-only. Everything below that echoes their conventions is labelled **ESTIMATE
  (recalled convention, unverified)**:
  - anticipation that is longer than the action;
  - one smear frame on the fastest transition;
  - holds on the impact frame;
  - squash and stretch done by pose rather than by scaling;
  - secondary motion lagging by 1–2 frames.

### 1.2 Rules that apply at 32–48 px

The labels in this section are **ESTIMATE**: they come from the sources above, plus the
`procedural-pixel-art` locked practice and common pixel-art convention.

1. **Silhouette first.** Judge every key pose as a flat black silhouette at 1×. If the pose can't be
   named from the silhouette alone (run, slash, hurt), change the pose, not the shading. This is the
   skill's "parts merge in albedo" layer.
2. **Limbs at least 2 px thick.** Only weapon shafts and the scarf tip may be 1 px.
3. **Squash and stretch by pose, not by scale.** Non-uniform scaling of a pixel figure resamples it
   and breaks clusters. Express squash as:
   - bent knees;
   - the torso lowered 1–2 px;
   - arms out;
   - the head sunk 1 px into the shoulders.
   
   Express stretch by straightening the legs, raising the arms and lifting the head 1 px. The rig
   does this through joint angles and root offset, never through a scale transform.
4. **Anticipation.** It reads at 2–3 frames (6–12 ticks) for heavy actions and 1 frame (2–4 ticks)
   for light ones. Movement inputs (jump, dash) get **no** anticipation delay: physics starts on the
   input tick, and the "crouch" frame is visual only, overlapping the first 2–3 ticks of the rise.
5. **Smears.** Use one frame on the active transition of each swing, drawn as an emissive or
   high-value arc on its own part (section 2.6), never as a blurred limb. The arc lives for the
   active window and is thinnest at the trailing edge. Keep negative space between the arc and the
   face (combat.md).
6. **Impact holds.** Hitstop of 3–5 ticks for light hits and 8–10 for a finisher (**ESTIMATE**,
   common convention). The attacker freezes on the contact pose and the victim on the hurt key.
   Particle VFX keep their own clock.
7. **Secondary motion.** Scarf, hood tip, hair and prayer beads trail the body by 1–2 frames and
   overshoot once on stops and reversals. They are simulated, not keyed (section 2.5), so they come
   free in every clip.
8. **Planted feet don't slide.** With run speed v px/s and loop duration T s, the root covers v·T px
   per cycle, so each stride is v·T/2. The contact foot must move backwards at exactly v in the
   rig's local frame. Tooling enforces this with foot IK on contact ticks (section 3.3).

### 1.3 Player animation table (the target)

Ticks are 60 Hz simulation ticks. "Frames" are distinct poses (keys plus authored in-betweens).
Everything here is **ESTIMATE** unless marked otherwise:
- run timing is derived from Slynyrd's 80 ms per pose, which is 4.8 ticks, rounded to 5 then
  tightened to 4 for a fast action game;
- combat timing is scaled from combat.md's 4/3/10;
- the rest is common platformer convention.

Gameplay owns every window; these numbers are art defaults the game-feel research may override.

| Clip | Frames | Ticks per frame | Total | Loop | Notes and events |
|---|---|---|---|---|---|
| idle | 4 | 10,10,10,10 | 40 | yes | Breathing is a procedural layer on top (section 3.4). Scarf idles on its sim. |
| idle_fidget | 6 | 6–12 | about 60 | no | Rare (every 8–12 s from the seeded RNG). Looks at a bead, adjusts the scarf. |
| run_start | 2 | 3,3 | 6 | no | Lean forward. Cancellable. |
| run | 8 | 4 each | 32 (0.53 s) | yes | Contact, down, pass, up, then mirrored. `footstep` on frames 0 and 4. |
| run_stop (skid) | 3 | 3,4,5 | 12 | no | Lean back and dust event on frame 0. Cancellable after frame 1. |
| turn | 2 | 2,2 | 4 | no | Optional. Facing flips at tick 2. |
| jump_takeoff | 1 | 2–3 | 3 | no | Visual crouch overlapping the rise. Physics already moving. |
| jump_rise | 2 | 4,4 | — | yes | While vy < −60 px/s. Stretch pose. |
| jump_apex | 2 | 4,4 | — | no | While abs(vy) < 60. Tuck, scarf floats up. |
| jump_fall | 2 | 5,5 | — | yes | While vy > 60. Arms up, legs reaching. |
| land | 3 | 4,3,3 | 10 | no | Squash, recover, settle. Any input cancels after frame 0. `land` event drives dust and camera kick. |
| dash | 3 (+hold) | 2, hold, 3+3 | dash length | no | Lean, a stretched hold for the dash duration (afterimage event every 3 ticks), two recovery frames. |
| wall_slide | 2 | 6,6 | — | yes | Hand and foot on the wall, dust every 6 ticks. |
| wall_jump | 2 | 3,4 | 7 | no | Push-off, then hands over to jump_rise. |
| atk1 | 5 | 2,2 \| 2,2 \| 10 | 4+4+10 = 18 | no | Windup, smear and contact, recovery. Active ticks 4–7. Cancel into atk2 from tick 8. |
| atk2 | 5 | 3,2 \| 2,2 \| 12 | 5+4+12 = 21 | no | Reverse swing. z-swap of the far arm on frame 2. |
| atk3 (finisher) | 7 | 4,3,2 \| 3,3 \| 8,10 | 9+6+18 = 33 | no | Lunge (root +6 px), hitstop 8, camera shake. |
| air_atk | 4 | 3 \| 2,2 \| 8 | 3+4+8 = 15 | no | No landing lock. Can repeat once per jump. |
| plunge | 4 | 8 \| loop 4 \| 1+hold \| 14 | — | no | Hang 8 ticks, a falling pose loop, impact squash with hitstop 4, recovery 14. |
| skill_cast | 6 | 4,3,3 \| 3,3 \| 16 | 10+6+16 = 32 | no | Emissive hands ramp up over the windup. `spawn` event on the first active tick. |
| hurt | 2 | 3 (flash) + hitstop, 8 | about 16 | no | Recoil away from the source. Scarf continues toward the hit for 2 ticks (combat.md). I-frames come from gameplay. |
| death | 9 | 4,4,6,6,8,8,10,12,30 | about 88 (1.5 s) | no | Buckle, kneel, fall. Then the soul-release VFX takes over, which matches the Samsara theme. |
| respawn (Bardo) | 8 | 4–10 | about 60 | no | The death clip in reverse, shape for shape, plus a rising emissive. |

Run speed ties to stride. At an **example** run speed of 150 px/s (**ESTIMATE**, placeholder until
the game-feel doc), one 32-tick cycle covers 80 px, so the stride is 40 px. That is too long for a
36 px figure, whose leg is about 17 px, and the figure would skate. Either speed up the cycle to
6 frames × 4 ticks (24 ticks, so a 30 px stride) or accept a sprint-like 8×3. Retiming tools must
check stride = v·T/2 against leg length × about 1.6 (**ESTIMATE**: a runner's stride is roughly
1.5–1.8 leg lengths) and warn.

---

## 2. A procedural 2D rig that renders into pixels

### 2.1 Skeleton (side view)

There is one rig for every humanoid. Monsters get their own rigs, built from the same part types.
The skill's 8-facing slice stack is **not** used: the camera is side-on, so there are two facings,
produced by a mirror (section 2.7).

| Joint | Parent | Bone length as a fraction of height H | At H = 36 (px) |
|---|---|---|---|
| root (pelvis) | — | 0 | 0 |
| spine | root | 0.14 | 5 |
| chest | spine | 0.11 | 4 |
| neck | chest | 0.04 | 1.5 |
| head (centre) | neck | 0.11 | 4 (head about 9×9) |
| shoulder_n / shoulder_f | chest | offset (±1, −1) | — |
| elbow_n / elbow_f | shoulder | 0.15 | 5.5 |
| hand_n / hand_f | elbow | 0.14 | 5 |
| hip_n / hip_f | root | offset (±1, +1) | — |
| knee_n / knee_f | hip | 0.24 | 8.5 |
| ankle_n / ankle_f | knee | 0.22 | 8 |
| toe_n / toe_f | ankle | 0.08 | 3 |
| weapon | hand_n (socket) | per weapon | — |
| scarf[0..5] | neck | 6 verlet nodes, segment 0.07H | 2.5 each |

Proportions are about 4 heads tall: heroic and chibi-leaning, which reads at small size. This is
**ESTIMATE**: it was chosen so that legs, about 0.47H, are long enough to carry a readable stride,
and the head is large enough for a 2 px emissive eye.

`_n` marks the near limbs (toward the camera) and `_f` the far limbs. Bone lengths are stored as
floats. Joint positions are computed in float, then **snapped to integer pixels after FK, once per
frame**, so every part of one frame agrees on the same pixel grid.

### 2.2 Body parts as painted shapes

Each part is a small analytic shape attached to a bone, with a material ramp:

- **capsule**(a, b, r0, r1): limbs, torso and neck. A tapered capsule along the bone.
- **ellipse**(c, rx, ry, angle): head, hands, beads.
- **poly**(points in bone space): hood, cape panels, weapon blades. Convex or simple polygons.
- **stamp**(tiny hand-painted pixel grid): the face, eye glints, belt buckle and runes. Stamps never
  rotate. They translate with their bone and have at most 2–4 authored angle variants. This is how
  1-pixel detail survives.

Per pixel, the rasteriser writes the skill's pixel contract
(`~/.claude/skills/procedural-pixel-art/SKILL.md`, "The pixel contract"):
- **colour:** RGB plus coverage. The albedo is a ramp index chosen from shading, not raw hex.
- **height:** analytic for a capsule. For a pixel at distance d from the capsule axis with radius
  r, `h = base + sqrt(r² − d²)`. This is the side-view counterpart of the skill's `bulge()`, so limbs
  read round.
- **normal:** analytic. `n = normalize(perp_offset.x, perp_offset.y, sqrt(r² − d²))`. It is never
  derived from finite differences on a moving part, because derived normals shimmer.
- **emissive:** a per-part constant or mask (eyes, runes, cast hands, smear arcs).

**Gap: the material channel.** The brief names a **material channel**, but the skill's contract has
four data bytes already used (height, emissive, normal x, normal y). Options:
- (a) a third RGBA8 target;
- (b) pack material id into albedo alpha (coverage is binary for characters);
- (c) steal low bits of height.

This is for the rendering research and lead to decide. The rig writes `materialId` per part either
way.

Shading for albedo uses a fixed **local** key, the upper-left preview key, quantised to the part's
ramp in 3–4 bands. Only a gentle form shade is baked in; the real light comes from the G-buffer.
Draw order between overlapping near-side parts separates them with a ramp step one or two darker
at the overlap, not a black line. The outer silhouette gets the near-black outline after all parts
(skill convention).

### 2.3 Rasterising clean clusters every frame

This is the "flickering pixels" problem Dead Cells left unsolved. There are four options:

| Approach | Result | Verdict |
|---|---|---|
| A. Rotate a painted part at high resolution, then downsample | Mixed edge pixels, which then snap to random palette entries. Flicker every frame. | Reject |
| B. Pre-rotated part variants (RotSprite-style: upscale ×8, rotate nearest, downsample by mode) | Clean, but needs a painted source per part, and the caches multiply | Use only for **stamps**, if ever |
| C. Analytic shapes rasterised directly at 1× with a pixel-centre test | No resampling. Edges are exact staircases. Normals and height are analytic. | **Use** |
| D. Integer-snapped offsets only (no rotation, sprite-swap per angle) | Cleanest, but it is sprite playback by another name | Use for stamps only |

Choose **C**, plus three stabilisers:

1. **Angle quantisation per part.** Each part's world angle is quantised to 16 steps (22.5°), or 32
   for long parts such as the weapon, with **hysteresis**: change step only when the raw angle passes
   the boundary by more than 4°. The same angle then always produces the same staircase. Stepped
   poses don't shimmer, and slow procedural motion such as breathing or lean doesn't crawl.
   **ESTIMATE**: 16 steps is the coarsest at which a 5 px forearm still shows distinct angles.
2. **Pixel-centre coverage with a bias.** A pixel is in if its centre is inside the shape offset by
   +0.15 px. This avoids 1 px gaps at capsule joins and drops single orphan pixels.
3. **Cluster cleanup pass.** On the finished coverage mask:
   - remove isolated single pixels;
   - remove "L-corner" doubles on 1 px-wide lines (the pixel-perfect line rule);
   - fill 1-pixel holes.
   
   It is about 3 cheap neighbourhood passes over a buffer of about 48×48.

**Where the cache line sits.** The rule is "no sprite playback". The runtime still paints every
frame from the skeleton; nothing is loaded. Two caches are allowed, and both are generated by the
rig code at runtime:
- a **part-stamp cache** keyed by (part, quantised angle, flash state);
- a **whole-frame cache** keyed by (clip, frame, facing, flash, scarf-hash).

The whole-frame cache only hits when the secondary sim is at rest. In practice the scarf moves, so
the character buffer is re-rasterised every tick. That is cheap: about 1.5k covered pixels and
about 20 parts. **ESTIMATE**: under 0.1 ms in JS, from the buffer size; benchmark it in P4.

### 2.4 IK

- **Two-bone analytic IK** (law of cosines) for legs and arms, with a **bend sign** per limb: knees
  bend forward, elbows bend back. Each solution is clamped to the joint's limits.
- **Uses:**
  - foot planting on contact ticks (pins the ankle to its world position from the contact tick);
  - ground-slope adaptation (ankle to ground height under each toe);
  - hand on the wall in wall_slide;
  - the off-hand on two-handed weapons.
- IK runs after FK and blends in with a per-clip weight track (0–1). Its result is then angle-
  quantised like everything else.

### 2.5 Secondary motion: springs and verlet chains

These run on the fixed 60 Hz step, inside the simulation and deterministic, with no `Math.random`.
Any noise (such as wind gusts) comes from the one seeded RNG, or from a hash of tick and entity id.

- **Scarf, hood tip and hair: a verlet chain**, with 4–6 nodes, segment 0.07H, and:
  - gravity of 400 px/s² (**ESTIMATE**: lighter than the player's, so it floats);
  - damping 0.92 per tick;
  - 3 distance-constraint iterations;
  - node 0 pinned to the neck socket;
  - a soft angle constraint between segments, so it never folds into a knot.
  
  Character velocity enters implicitly through the pinned node. The chain is drawn as a 2 px strip
  tapering to 1 px, with emissive optional on the tip.
- **Beads and charms: a damped spring** on a hanging point. Use k = 180, c = 14 (**ESTIMATE**,
  critically damped is c = 2√k ≈ 27; under-damped here so it overshoots once).
- **Body springs (procedural layer):** head lag and torso lag on stops use a spring on a 1-pixel
  offset, so a stop reads as weight.
- **Render-time snap:** sim positions are float, and rendering rounds to integer pixels. Sim state
  must be part of the save and replay state, or it must be reset deterministically at room load.

### 2.6 Layering, hit flash, emissive

- **Default z-order back to front:**
  1. far arm;
  2. far leg;
  3. scarf (back part);
  4. torso;
  5. head;
  6. near leg;
  7. near arm;
  8. weapon;
  9. smear;
  10. scarf (front part, only when blowing forward).
- **Swaps are keyed.** Each key can override z for any part, for example the far arm coming
  forward across the chest in atk2. Swaps happen only on key frames, never mid-interpolation.
- **Far-side limbs** use their ramp shifted one step darker. This is the cheapest depth cue in side
  view, and it separates near and far legs where they cross.
- **Hit flash:** for N ticks (3 by default), albedo becomes the palette's near-white ramp entry and
  emissive is set to about 160. Normals and height are kept, so the flash still has shape. Flash is
  part of the frame cache key.
- **Emissive parts:** eyes, runes and cast hands have a per-key emissive multiplier, so a skill
  windup can ramp the glow.
- **The smear part:** a poly arc between the weapon tip's previous and current positions, emissive,
  1–3 px thick, alive only on ticks the clip marks `smear: true`.

### 2.7 Facing flip

A facing flip mirrors the skeleton's x in rig space (negate x offsets and reflect angles,
θ → π − θ) **before** rasterising. It never mirrors the finished buffer. That keeps:
- **normals correct.** Normal x is computed after mirroring, so a light on the left still lights
  the left side.
- **near and far semantics.** In a true side view the near limb is the one toward the camera
  regardless of facing. If the weapon is held in the right hand, the weapon hand is the **near**
  hand when facing right and the **far** hand when facing left. Rule: the weapon socket follows the
  near hand in both facings, as most side-view games do (**ESTIMATE**: convention). That avoids the
  weapon disappearing behind the body when facing left. Asymmetric costume details (a shoulder
  pauldron) mirror with the body.
- **stamps.** They have explicit left and right variants when they contain text-like or
  directional detail.

---

## 3. Keyframe data model

### 3.1 Pose

A pose is joint **angles** relative to the parent, in degrees, plus a root offset in pixels (the
pelvis relative to the actor's ground pivot), and optional per-part overrides:

```json
{ "root": [0, -17], "rot": { "spine": -4, "chest": 2, "neck": 0, "head": 3,
  "shoulder_n": 160, "elbow_n": -30, "shoulder_f": 200, "elbow_f": -20,
  "hip_n": 15, "knee_n": 40, "ankle_n": -10, "hip_f": -25, "knee_f": 10, "ankle_f": 5 },
  "z": { "shoulder_f": 7 }, "emis": { "hand_n": 0.6 }, "stamp": { "face": "grit" } }
```

Angles, not positions, are the stored truth. They retarget across body sizes, mirror trivially and
interpolate without bone stretch.

### 3.2 Clip

```json
{ "id": "player.atk1", "rig": "humanoid.v1", "loop": false,
  "frames": [
    { "pose": "p0", "ticks": 2, "ease": "step" },
    { "pose": "p1", "ticks": 2, "ease": "step" },
    { "pose": "p2", "ticks": 2, "ease": "step", "smear": true },
    { "pose": "p3", "ticks": 2, "ease": "step" },
    { "pose": "p4", "ticks": 10, "ease": "out2" }
  ],
  "events": [
    { "tick": 4, "type": "hitbox_on", "box": [6, -22, 18, 14], "id": "h1" },
    { "tick": 8, "type": "hitbox_off", "id": "h1" },
    { "tick": 4, "type": "sfx", "id": "swing_light" },
    { "tick": 8, "type": "cancel_window_open", "into": ["atk2", "dash", "jump"] }
  ],
  "ik": { "foot_n": [[0, 1]], "foot_f": [[0, 1]] },
  "rootMotion": [[0, 0], [4, 2], [8, 3]],
  "source": { "video": "refs/motion/atk1/clip.mp4", "frames": [12, 15, 17, 19, 28], "cleaned": true }
}
```

- **Ticks are integers.** The cumulative tick index is the event clock.
  - Hitbox ticks must match the gameplay data. The clip carries art events.
  - Gameplay windows live in combat data that the game validates against the clip (combat.md:
    contact pose on the first active tick).
- **`ease`** controls how frame k blends to frame k+1 *inside* its ticks:
  - `step` (the default for pixel art) holds the pose;
  - `linear`, `in2`, `out2` interpolate angles and are then quantised.
  
  Following Dead Cells, interpolation is used only next to keys (ease out of a hold, ease into a
  key), never to manufacture smooth in-betweens across a whole action.
- **`source`** records provenance: which video and which source frames became which keys, and
  whether a human or agent cleaned it. The video itself never ships.

### 3.3 Foot contacts and root motion

- Contact intervals per foot come from extraction (section 4.6) or are authored.
- During a contact, IK pins the ankle in **world** space, and the root moves by physics.
- `rootMotion` is used only by actions whose displacement is animation-authored (the atk3 lunge,
  the plunge hang). Physics owns locomotion.

### 3.4 Blending and procedural layers

- **Clip transitions.** Blend by angle crossfade over 0–4 ticks, defined per transition pair. The
  defaults are:
  - locomotion↔locomotion: 3 ticks;
  - anything → attack: 0 ticks (snap; attacks must feel instant);
  - attack recovery → idle or run: 4 ticks.
  
  Blends are quantised like everything else, so a blend is one or two "in-between" poses, not
  mush.
- **Procedural layers**, applied in order after the clip sample and before IK:
  1. **Breathing:** chest +1 px / spine angle ±2° on a 2.4 s sine. It only runs in idle and its
     weight fades out within 6 ticks of any other clip.
  2. **Lean into velocity:** spine += clamp(vx · 0.04°, ±10°), and the head counter-rotates by half.
  3. **Landing squash:** on the `land` event, an additive pose (knees +25°, root +2 px, arms out
     10°) decays over 8 ticks. This is pose, not scale (section 1.2, rule 3).
  4. **Aim offset:** for skills cast toward the stick direction, shoulder_n += aim, limited to ±35°.
  5. **Hurt recoil:** a spring kick on spine and head away from the damage source.
- Each layer has a weight track per clip. For example, lean is 0 during attacks.

---

## 4. Video-to-motion pipeline

### 4.1 Which fal endpoints

None of these were run, so the picks are **inference**. The capability fields come from the local
schemas (`~/dev docs/Fal/models/llms/...`, snapshot 2026-11-04). The prices marked **live** were
re-read on 2026-12-01.

| Model ID | Start/end frame | Duration | Price | Why |
|---|---|---|---|---|
| `minimax/h3-max/image-to-video` | `image_url` + `end_image_url` | 0.92–15 s, float (may run about 0.7 s long) | **SOURCED live**: $0.05/s at 480p, $0.08/s at 768p, $0.16/s at 1080p from 2026-11-16 | Cheapest high-quality route with first and last frame. `prompt_expansion_mode: "disabled"` stops the expander adding camera moves. **First pick.** |
| `minimax/h3-max-turbo/image-to-video` | same | same | **SOURCED** (snapshot): $0.025/s at 480p, $0.04/s at 768p after the promo | Drafts and volume (enemy clips) |
| `blackforestlabs/flux-3-max/keyframes-to-video` | **up to 10 keyframes** at `frame_index` (24 fps per schema example) | 5–20 s | **SOURCED live**: $0.1105/s at 720p until 2026-12-07, then $0.17/s | Pins contact *and* passing poses inside the clip. Best for loops and for attacks with a required contact pose. Set `generate_audio: false` and `reasoning_level: "low"`. **Second pick.** |
| `kling/v4/image-to-video` | `start_image_url` + `end_image_url` | 3–30 s | **SOURCED** (snapshot): $0.157/s at 720p. **Defaults to 1080p**, so always set it. | Strong motion quality per fal marketing (not independent) |
| `alibaba/wan-3.0/image-to-video` | `start_image_url` + `end_image_url` | 2–30 s | **SOURCED** (snapshot): $0.10/s at 720p, defaults to 1080p | Fallback with no fal stake |
| `bytedance/seedance-2.5/us/image-to-video` | `image_url` + `end_image_url` | 4–30 s, defaults to `auto` | **SOURCED** (snapshot): about $0.473/s at 720p | Too expensive for this use |
| `xai/grok-imagine-video/image-to-video` | **no end frame** | — | $0.07/s | No loops, so skip |

Prices **SOURCED** from `~/dev docs/Fal/guides/models-and-prompting.md` §2 and
`models/INDEX.md`, unless marked live.

Related endpoints:
- **Video background removal:**
  - `veed/video-background-removal/fast`: $0.008 per 30 frames with edge refinement off, $0.012
    with it on. Set `output_codec: "h264"`, which returns separate RGB and alpha H.264 videos that
    ffmpeg decodes simply. Its default VP9-with-alpha output is awkward to decode.
  - `bria/video/background-removal/v3`: $0.05/s.
  - `fal-ai/birefnet/v2/video`: compute-billed.
  - `fal-ai/sam-3/video`: $0.005 per 16 frames.
  
  All **SOURCED** from INDEX.md. **We probably don't need any of them**: a flat #d4d4d4 or
  saturated-green background colour-keys cleanly with numpy. Use matting only if a model insists on
  a textured floor or shadow.
- **Pose:**
  - `fal-ai/dwpose` and `fal-ai/dwpose/video`: $0.0006 per compute second (**SOURCED**).
    **Important:** both output schemas return **only a rendered image or video**
    (`DwposeOutput.image`, `DwposeVideoOutput.video`). There is **no keypoint JSON** (verified in the
    local openapi files). Keypoints must be decoded from the drawn skeleton (section 4.5).
  - A grep of INDEX.md for `vitpose`, `sapiens`, `openpose` and `keypoint` found no keypoint-JSON
    pose endpoint. The `keypoint` hits are Bria video-eraser inputs.
- **Depth:** `fal-ai/depth-anything-video` at $0.04/s, and `fal-ai/imageutils/marigold-depth`. Not
  needed for side view, where near and far are known from the rig.
- **Text-to-motion, skipping video:**
  - `fal-ai/hunyuan-motion`: $0.08 per generation, 0.5–12 s, `output_format: "dict"` returns
    `motion_json` (**SOURCED**: schema).
  - The JSON's structure is **undocumented** in the local reference. It is presumably 3D joint
    rotations or positions for a human skeleton.
  - If it holds 3D joints, an orthographic side projection gives clean profile motion with
    **true near and far depth and no left/right ambiguity**, which video pose estimation can't
    give.
  - It is a cheap parallel experiment (8 cents) for locomotion and generic human motion. Stylised
    sword combat is less likely to come out well.
- **Not useful here:**
  - `fal-ai/kling-video/v3/*/motion-control`;
  - `moonvalley/marey/pose-transfer`;
  - `fal-ai/wan-vace-14b/pose`.
  
  They drive video *from* motion, which is the wrong direction.

### 4.2 The start frame

Image-to-video needs a start image of the character in profile on a flat background. Make it from
the locked character design with the image model the art pipeline already uses (about $0.05 with
GPT Image 2.5 at 1024², **SOURCED**: models-and-prompting §2).

**Recommendation (inference; test it):** generate **two** start images per action.

1. **Costume pass.** The real Samsara character design. Use its clip for silhouette, cloth and
   scarf behaviour and for eye-judging.
2. **Extraction pass: a colour-coded mannequin.**
   - Same proportions and pose.
   - A plain figure with near-side arm and leg in **red-orange**, far-side arm and leg in
     **blue**, torso grey, and head white.
   - The background is flat #d4d4d4 or saturated green.

   This turns segmentation into colour-keying. It also solves the biggest failure of side-view pose
   estimation: near and far limbs swapping when they cross. If the model keeps the colours stable,
   no ML pose model is needed at all.

### 4.3 Prompt template (image-to-video, profile, locked camera)

The same rules as the skill's image prompts apply: self-contained, no text, flat background. The
template:

```text
Side view, strict profile facing right, full body visible head to feet at all times, the figure
fills about 70% of the frame height and stays centred. Static locked-off camera: no camera
movement, no pan, no zoom, no tracking, no cuts. Orthographic-looking flat framing at the
character's hip height. Plain flat solid light grey background (#d4d4d4), no floor texture, no
scenery, no shadows, no particles, no motion blur. Even neutral studio light.
Action: the <character description> <ACTION SENTENCE: one action, with its phases in order>.
<LOOP SENTENCE if looping: "The motion is a seamless loop: it ends in exactly the starting pose.">
The <scarf/hood tip> trails behind and reacts to the motion. Nothing else moves.
```

Action sentences, written as phases because models follow ordered verbs:
- **run (in place):** "runs in place on the spot like on a treadmill, a fast energetic run, arms
  pumping, two full strides, knees high, body leaning slightly forward."
- **atk1:** "pulls the curved blade back over the shoulder, then whips it forward in one fast
  horizontal slash at chest height, holds the follow-through for a moment, then returns to a ready
  stance."
- **hurt:** "is struck in the chest from the front, recoils backwards with head and shoulders
  thrown back while the back heel stays planted, staggers, then recovers to a ready stance."

Parameters to set on every call:
- **H3 Max:** `resolution: "768P"`, `duration: 4–6`, `prompt_expansion_mode: "disabled"`, plus a
  fixed `seed` for reruns. H3 has no `generate_audio` field in its schema.
- **FLUX 3 Max:** `generate_audio: false`, `reasoning_level: "low"`, `duration: 5`,
  `aspect_ratio: "16:9"`.
- **Kling and Wan:** `resolution: "720p"`.

Pitfalls (**ESTIMATE**: common failures of video models):
- The model "tracks" a runner with a moving camera. That is fine on a flat background (it becomes a
  treadmill), but fatal on a textured floor.
- It rotates the figure toward camera. The "strict profile" phrase plus a profile start frame both
  help.
- It changes the number or length of limbs mid-clip. Detect this with a bone-length sanity check
  (section 4.6).

### 4.4 Loops

There are three methods, in order of preference:
1. **Find the loop in a longer clip (no model feature needed).** Generate 5–6 s of "running in
   place". In the extracted silhouettes, compute the frame-to-frame mask IoU matrix and pick the
   window [a, b] with b−a in the expected period range that maximises IoU(a, b) plus pose similarity.
   Cut there. This is the most robust method, because forcing identical start and end frames often
   makes models produce a near-static clip (**ESTIMATE**: commonly reported behaviour, untested
   here).
2. **Start = end frame** (`end_image_url` = `image_url`) on H3 Max, Kling or Wan, with the loop
   sentence in the prompt. Then still find the period inside, as in method 1; the clip may contain
   2–3 cycles.
3. **FLUX 3 Max keyframes.** Pin the contact pose at frame 0, the opposite contact at frame 12 and
   the contact again at frame 24 (one cycle per second at 24 fps), plus repeats. This guarantees
   phase positions. It needs pose start images for both contacts, which the image model can make
   from the mannequin.

### 4.5 Frame extraction and pose

- **Probe every clip.** H3 Max documents no fps and may run about 0.7 s long (**SOURCED**: schema),
  so never assume 24 fps:
  ```bash
  /opt/homebrew/bin/ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=r_frame_rate,nb_read_frames,width,height -of json clip.mp4
  ```
- **Extract all frames losslessly:**
  ```bash
  /opt/homebrew/bin/ffmpeg -v error -i clip.mp4 -vsync 0 frames/f_%04d.png
  ```
- **VEED alpha in H.264 mode:** extract the RGB and alpha videos separately, then combine them in
  numpy.
- **Pose route A: the colour-coded mannequin** (no ML). Classify each pixel in OKLab into
  near-limb, far-limb, torso, head or background. Then:
  - **Endpoints:** for each limb class, take its connected components (labelled with a numpy
    union-find; there is no scipy). The extreme points along the limb's principal axis (numpy SVD)
    give the shoulder end and the hand end.
  - **The elbow:** the point of maximum distance from the shoulder–hand chord inside the mask.
  - **Legs:** the same method gives hip, knee and ankle, plus toe (the lowest and most forward
    pixels).
- **Pose route B: DWPose render decoding** (ML, for costume clips).
  - Send the clip to `fal-ai/dwpose/video` with `draw_mode: "body-pose"`.
  - The render uses the OpenPose convention of 18 COCO keypoints, each drawn as a dot in a fixed
    colour on a black canvas, with limbs as blended coloured sticks. **Unverified (from recall of
    the controlnet-aux renderer):** the exact colours, dot radius and whether dots draw over limbs.
  - So the decoder needs a **calibration step**. Run it once on a frame with a known pose, read the
    dot colours actually present (the histogram of saturated colours), and save
    `tools/motion/dwpose-palette.json`.
  - Then decode each frame by nearest-colour match with connected components, taking each
    component's centroid as the keypoint.
  - In profile, the left and right keypoints of occluded limbs are unreliable. Treat a keypoint as
    near or far by continuity over time, not by its label, and flag frames where both wrists or both
    ankles come within 3 px of each other.
- **Pose route C: agent annotation** (no ML, always available).
  - The `sheet --annotate` tool renders each selected frame:
    - cropped to the silhouette bbox plus 10%;
    - scaled to 512 px tall;
    - with a labelled 16 px coordinate grid and the frame number.
  - A vision-capable agent writes joint positions into `annotations.json` for 12 joints per key
    frame, only for the 6–10 key frames, not every frame.
  - The overlay tool then draws the result back on the frame for a second agent to verify.
  - Accuracy needed is low: a 540 px figure maps to 36 px, so a 15 px annotation error is 1 game
    pixel. That is an **ESTIMATE**, from the scale ratio.

### 4.6 From keypoints to a clip

1. **Normalise.**
   - Ground line = the median lowest silhouette row over contact frames.
   - Scale = the rig height H divided by the median standing figure height in the clip.
   - Facing = right: mirror the clip if needed.
2. **Sanity check bone lengths** against their own median. If a bone changes by more than 20%,
   flag the frame: the model morphed a limb, or the decode swapped joints. Interpolate it from its
   neighbours or drop it.
3. **Angles.**
   - Each bone's angle is `atan2(child − parent)` in image space, minus the parent's angle.
   - Unwrap over time.
   - Retarget by **angles only**: rig bone lengths are fixed, so a long-legged video figure becomes
     our proportions automatically.
4. **Root.** Root = the pelvis offset from the ground pivot, which is the mean of the ankles when
   both are planted, else the planted one.
5. **Contacts.** A foot is in contact while its lowest pixel is within 2 source px × scale of the
   ground line and its horizontal speed matches the treadmill speed (about 0 for a locked camera
   with run-in-place, or the median ground speed otherwise).
6. **Smooth.** Centred 3-tap moving average on unwrapped angles. Never smooth across a contact
   boundary or across the active frames of an attack, because snap is the point there.
7. **Choose keys.**
   - **Structured:** for cycles, pick the phase frames directly (contact, down, pass, up for each
     foot) from the contact events and root-height extrema.
   - **Unstructured:** for attacks, choose the N source frames that minimise reconstruction error
     when the others are linearly interpolated. This is dynamic programming over frame indices, O(N
     × F²) with F ≤ 150 frames, which is trivial in numpy. Always force-include the frame with peak
     weapon-tip speed (the smear or contact) and the frame where the tip velocity reverses (the
     follow-through hold).
8. **Retime to ticks.** Duration of key k = (source time to key k+1) × (game tempo factor) × 60,
   rounded with **cumulative rounding**, so the total is exact. Then override with the design table
   in section 1.3: the video supplies pose and relative spacing, and gameplay supplies absolute
   time. Video models play actions at roughly real-world speed, which is usually too slow for an
   action game. **ESTIMATE**: expect tempo factors of 0.4–0.7 for attacks.
9. **Emit** `clips/<id>.json` with `source` provenance and `cleaned: false`. An animator pass sets
   `cleaned: true` after a side-by-side and an in-engine review (section 5, `render`).

Enemies and objects: humanoid enemies reuse this path. For non-humanoids (quadrupeds, floaters,
blobs), skip pose models and use route C on silhouettes. Objects (doors, chests, lanterns) are better
animated as procedural curves directly. Use video there only to read timing.

---

## 5. Tooling spec: `tools/motion/`

The tools use Python 3 with **PIL and numpy only** (no scipy, cv2 or skimage on this Mac, checked),
plus `/opt/homebrew/bin/ffmpeg` and ffprobe 9.0.2. They **never call fal**. Under D4, every
generation goes through `tools/fal.mjs`, which downloads results to
`refs/motion/<clip>/source.mp4` plus a `request.json` holding the prompt, model, seed and cost. The
motion tools only read local files.

There is one entry point with subcommands, plus one Node renderer, so the preview uses the
engine's real rasteriser:

```
python3 tools/motion/motion.py probe    <video>                        -> prints fps, frames, w, h, duration (JSON)
python3 tools/motion/motion.py extract  <video> --out <dir> [--start s] [--end s] [--alpha <alpha.mp4>]
        -> <dir>/f_0001.png ... ; meta.json {fps, n, w, h, src_sha256}
python3 tools/motion/motion.py sheet    <frames_dir> --out sheet.png [--cols 8] [--every 1] [--height 160]
        [--grid 16] [--annotate] [--frames 3,7,12]
        -> contact sheet with frame numbers; --annotate = per-frame tight crop, 512px tall, labelled grid
python3 tools/motion/motion.py segment  <frames_dir> --out <masks_dir> [--bg auto|#d4d4d4] [--tol 0.06]
        [--classes mannequin]   # OKLab distance key; 'mannequin' writes per-class masks
        -> masks + track.json {per frame: bbox, area, centroid, lowest_row, per-class bboxes}
python3 tools/motion/motion.py loop     <masks_dir> --min 12 --max 60  -> best [a,b] windows with IoU scores
python3 tools/motion/motion.py pose     <frames_dir|masks_dir> --from mannequin|dwpose|annot
        [--dwpose-video <render.mp4>] [--palette tools/motion/dwpose-palette.json] [--annot annotations.json]
        --out keypoints.json   # {fps, joints:[...], frames:[{i, kp:{name:[x,y,conf]}, flags:[...]}]}
python3 tools/motion/motion.py calibrate-dwpose <render.png> --out tools/motion/dwpose-palette.json
python3 tools/motion/motion.py retarget keypoints.json --rig rigs/humanoid.v1.json --clip-id player.run
        --keys 8 [--cycle] [--ticks 32] [--tempo 0.6] [--events contacts] --out clips/player.run.json
        -> clip JSON (section 3.2) + report: bone-length flags, stride check v*T/2 vs leg*1.6
python3 tools/motion/motion.py overlay  <frames_dir> keypoints.json [--clip clips/x.json --rig ...]
        --out overlay.png   # source frame + detected joints (dots, labels) + retargeted rig sticks, per key
node    tools/motion/render-clip.mjs clips/player.run.json --rig rigs/humanoid.v1.json
        --scale 4 --strip --shifted --gif --out out/run   # engine rasteriser, albedo + snapped, world-shifted strip
```

Implementation notes:
- **Connected components:** a two-pass union-find over numpy arrays (a 320×180 working downscale is
  plenty).
- **Principal axis:** `numpy.linalg.svd` on the mask coordinates.
- **OKLab:** a numpy port of the palette module's conversion.
- **GIF and strip writing:** PIL.
- **Determinism:** every output is deterministic for the same input, and `meta.json` records input
  hashes.
- **`render-clip.mjs`:**
  - imports the game's DOM-free rig and rasteriser modules, so there is one source of truth;
  - writes the skill's three judging views (albedo at 1×, snapped, and the walk strip shifted by
    root travel; see `procedural-pixel-art`, "locked practice");
  - writes a 4× copy for counting pixels.
- **Critic packet per clip** (what a reviewer opens):
  - `sheet.png`;
  - `overlay.png`;
  - `render-clip` strip and GIF;
  - the retarget report;
  - a side-by-side of key k against source frame k, from `reference-art-loop/scripts/side-by-side.mjs`
    with the **same phase** (that skill's locked practice).

---

## 6. Recommendations

### 6.1 Decisions to lock

1. **Rig, not sprites.** One `humanoid.v1` rig, with bone lengths as fractions of H. Parts are
   analytic capsules, ellipses and polys rasterised at 1× (section 2.3, option C), with per-part angle
   quantisation (16 steps, 32 for weapons, 4° hysteresis) and a cluster-cleanup pass. Stamps carry
   all 1-pixel detail.
2. **Player height.** 36 px is this document's working figure. Lead decision, because Emberwick's
   hero is about 19 px.
3. **Timing.** Pose-to-pose, `step` by default, integer ticks, with the section 1.3 table as the
   starting point. Interpolation only next to keys (the Dead Cells rule).
4. **Secondary motion.** Simulated scarf, hood tip and beads, never keyed, at 60 Hz with
   deterministic state.
5. **Video is a draft source of angles, contacts and spacing.** Gameplay owns absolute timing. Every
   clip passes an animator clean-up before `cleaned: true`.

### 6.2 Player clip list and priority

- **P5 vertical-slice set (12 clips):**
  - idle;
  - run (8×4);
  - jump rise, apex and fall;
  - land;
  - dash;
  - atk1, atk2 and atk3;
  - hurt;
  - death.
- **P6:**
  - wall_slide and wall_jump;
  - air_atk;
  - plunge;
  - skill_cast;
  - run_start, run_stop and turn;
  - idle_fidget;
  - respawn.

Video is worth generating for:
- run;
- atk1–3;
- hurt;
- death;
- plunge;
- skill_cast;
- wall_jump.

**ESTIMATE**: these are the clips whose body mechanics are hard to invent. Idle, jump phases, land,
dash and wall_slide are 1–3 poses each, faster to key by hand from a single generated still.

### 6.3 Pipeline, step by step

1. Lock the character design (P3), and generate a **profile start still** for both the costume and
   the colour-coded mannequin (2 × $0.05).
2. `fal.mjs` → `minimax/h3-max/image-to-video` at 768P, 5 s, expansion disabled, with the section
   4.3 prompt. For loops, end = start image. Generate the mannequin clip first.
3. `probe` → `extract` → `sheet` → look at the sheet. Reject clips with camera motion, a turn toward
   camera or a limb morph before spending more.
4. `segment --classes mannequin` → `loop` (cycles) → `pose --from mannequin`. Use DWPose (route B)
   or annotation (route C) only if the colour classes fail.
5. `retarget` → `overlay` → `render-clip`. The critic checks the overlay (does the extraction match
   the video?) and the shifted strip (planted feet, stride).
6. Animator pass: fix poses in clip JSON, set events from combat data, then mark `cleaned: true`.
7. In-engine review at 1× in the real room, against an enemy (combat.md's contact and miss checks).

### 6.4 First model and cost

**First pick:** `minimax/h3-max/image-to-video` at 768P. This is inference: it is the cheapest route
with a start and end frame, an explicit switch to disable prompt expansion, and a resolution that
gives a figure of about 540 px.

| Item | Cost |
|---|---|
| 5 s clip at $0.08/s (**SOURCED live**), plus up to 0.7 s overrun | about $0.40–0.46 |
| Start stills | 2 × about $0.05 |
| Optional DWPose | **ESTIMATE**: about $0.02, assuming 30 s of compute at $0.0006/s |
| Optional VEED fast matte | **ESTIMATE**: about $0.04, for 120 frames at $0.008 per 30 |

That makes about **$0.55–0.65 per action for the costume plus mannequin pair** (ESTIMATE, sum of
the above).

**Test before committing:** generate the **run** mannequin clip on H3 Max, on
`blackforestlabs/flux-3-max/keyframes-to-video` (contact and passing keyframes, 5 s at 720p,
$0.1105/s until 2026-12-07 then $0.17/s, **SOURCED live**) and on `fal-ai/hunyuan-motion` (text to
motion JSON). Judge the three on:
- profile held;
- camera static;
- colour classes stable;
- loop found;
- bone-length flags.

| Test | Cost |
|---|---|
| Two seeds on H3 Max | about $0.90 |
| Two seeds on FLUX 3 Max | about $1.10–1.70 |
| Hunyuan Motion | about $0.08 |
| Stills | about $0.20 |
| **Total** | **about $3**, about 4% of the $75 cap |

**Full player set:** 9 video actions × 2 passes × about $0.55, plus about 30% rerolls, comes to
about **$13** (ESTIMATE, arithmetic from the figures above).

---

## Open questions for the lead

1. **Player height.** This document uses 36 px. The brief says 32–48, and Emberwick's hero is about
   19 px. This sets every bone length and the run stride.
2. **Material channel.** The brief requires one, the skill's pixel contract has no free byte, and the
   choice belongs to the rendering research (section 2.2).
3. **`tools/fal.mjs` must support:**
   - uploading a local start image (and a video, for DWPose and VEED) to get a URL;
   - FLUX 3 Max's `keyframes` array;
   - recording `seed`, the actual output duration and the cost per call.
4. **Video models and lore-styled characters.** Do the models keep a stylised soul character in
   strict profile? Unknown until the run test. If they don't, the mannequin route carries the
   pipeline and the costume clip is reference only.
5. **Hunyuan Motion's `motion_json` format** is undocumented. One $0.08 call settles it.
6. **Weapon hand.** The weapon socket follows the near hand in both facings (section 2.7). Confirm
   this convention with the design doc, since it decides how asymmetric gear is painted.
