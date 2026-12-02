# Run-clip model bake-off (R2c)

This is the test that animation-motion.md §6.4 calls for before committing to a route.
It answers one question: which video route makes the run reference the motion tools can read best?

- **Date:** 2026-12-01.
- **Spend:** $2.62 of the $5 cap (table at the end).
- **Paths:** every path is relative to `samsara/`.
- **Files that stay local:**
  - Videos are gitignored, at `refs/video/run/*.mp4`, with tracked sidecars `*.meta.json` beside them.
  - The scripts in `out/motion/bakeoff/` are also gitignored (the whole `out/` tree is).

## Verdict

**Production route for cycles (run, walk, idle-like loops):** the colour-coded mannequin on
`blackforestlabs/flux-3-max/keyframes-to-video`.

- **Keyframes:** pin contact A, passing and contact B every 5–10 frames.
- **Extraction:** run through `canon.py` and the geodesic pose pass (`pose2.py`), then `tools/motion retarget`.

**Cheap fallback and second opinion:** `minimax/h3-max/image-to-video` with start = end on the same
mannequin still. It has the more natural body mechanics: vertical bob and arm pump.

**Costume clips:** run them on H3 Max only as a cloak, scarf and pole reference, never for pose.

**Hunyuan Motion:** a cheap extra source for generic locomotion timing and bob. It is not usable as a
run-in-place source as prompted.

**Why FLUX: control, not better motion.** On the brief's six criteria FLUX leads only on loop found
and camera static, and that lead comes from the pins.

- **The pins drive it.** I pinned the same contact-A still at frames 0/20/40/60/80. The class-aware
  lag-20 score inside the pinned span is 0.90 (s101) and 0.76 (s202). In the unpinned tail (frames
  81–120) it falls to 0.19 and 0.36, which is H3's level (0.25–0.37 away from its end pin).
- **Zero bob and tight framing** also come from the stills: every keyframe has the head at one height.
- **What FLUX buys:** guaranteed phase positions (contact, passing, contact) at a stride period you
  choose, and a loop window as long as the pins last. That suits a rig whose animator owns the keys.
- **Colour:** level with H3.
- **Profile:** all routes held it.
- **Bone lengths:** the check could not tell the routes apart (see the bone-length section).
- **Extraction:** quality is equal once the pose pass is fixed.

Its costs and weaknesses:

- **Three stills per action** instead of one.
- **Price:** $0.55 per 5 s clip until 2026-12-07, then $0.85 at $0.17/s.
- **Interpolation:** the in-betweens are interpolated between my stills more than "found" motion.
  The body mechanics (bob, arm pump, knee lift) are only as good as the stills. H3 invents them.
- **Pins needed throughout:** periodicity does not outlast them. Keep the loop inside the pinned
  span, or pin the whole clip.

If the lead prefers found motion over control, H3 Max start = end is the close second. Its loop
windows are 0.90–0.94 and it is cheaper.

## What was made

### Start stills (`refs/motion/run/stills/`)

All four were made with `google/nano-banana-2.1/edit` at 1K 16:9 and looked at before use.

| File | Refs attached | Result |
|---|---|---|
| `costume-contact-0.png` | PIXELGAME.jpg, S4a, S4b | Strict profile facing right, run contact pose, S4a/S4b identity held (hood, mask, cyan eye, scarf, heart, pole). Figure is about 77% of frame height. Background is about #c7c6c8, not #d4d4d4. |
| `mannequin-contact-0.png` | the costume still | Same pose and placement. Flat colours measured within OKLab 0.06 of the tools/motion classes for 5 of 6; far leg drawn about #2038c8 (0.06–0.12 away). Contact A: red near leg forward, orange near arm back. |
| `mannequin-contactb-0.png` | mannequin A | Contact B: blue far leg forward. **Flaw:** the blue thigh is drawn over the red one. |
| `mannequin-passing-0.png` | mannequin A | Reads more as a down/early-passing pose (blue foot trailing high behind) than a knee-high passing pose. Used only as the FLUX key at frame 5. |

`_keyframes-A-P-B.png` shows the three mannequin keys side by side.

### Clips (frames, sheets and JSON in `refs/motion/run/<route>/`)

| Route | Model and settings | Frames |
|---|---|---|
| `h3max-mq-s101`, `h3max-mq-s202` | H3 Max, 768P, 5 s, `prompt_expansion_mode: disabled`, seeds 101/202, start = end = mannequin A, §4.3 template (`out/motion/bakeoff/prompt-mq.txt`) | 124 frames at 24 fps, 1344×768 |
| `h3max-costume-s101` | Same settings, costume still, costume prompt (`prompt-costume.txt`) | 124 frames at 24 fps |
| `flux3max-kf-mq-s101`, `flux3max-kf-mq-s202` | FLUX 3 Max keyframes, 720p, 5 s, `generate_audio: false`, `reasoning_level: low`, 16:9, seeds 101/202 | 121 frames at 24 fps, 1280×704 |
| `hunyuan-proj-s101` | `fal-ai/hunyuan-motion`, `output_format: dict`, 4 s, seed 101. Raw output in `refs/motion/run/hunyuan/hunyuan-run-s101-0.json` | 120 frames at 30 fps |

- **FLUX keyframes:** `A@0 P@5 B@10 A@20 B@30 A@40 B@50 A@60 B@70 A@80`, with frames 81–120 left
  free. The full request body, with the prompt and the uploaded key URLs, is recorded in the tracked
  sidecar `refs/video/run/flux3max-kf-mq-s101.meta.json`.
- **Exact prompts:** every prompt is recorded in full in the tracked sidecars
  (`refs/video/run/*.meta.json`, `refs/motion/run/stills/*.meta.json`). The two video prompt patterns
  are given below.

**Mannequin video prompt** (H3 Max; §4.3 template). This is the full text:

```text
Side view, strict profile facing right, full body visible head to feet at all times, the figure fills about 70% of the frame height and stays centred. Static locked-off camera: no camera movement, no pan, no zoom, no tracking, no cuts. Orthographic-looking flat framing at the character's hip height. Plain flat solid light grey background (#d4d4d4), no floor texture, no scenery, no shadows, no particles, no motion blur. Even neutral studio light.
Action: the plain colour-coded mannequin (white head, grey torso, orange near arm, red near leg, light blue far arm, dark blue far leg, flat colours that never change) runs in place on the spot like on a treadmill, a fast energetic run, arms pumping, two full strides, knees high, body leaning slightly forward.
The motion is a seamless loop: it ends in exactly the starting pose.
The limbs keep their colours and lengths. Nothing else moves.
```

**FLUX variant:** the same prompt, with the loop sentence replaced by this one: "The keyframes are the
contact, passing and opposite contact poses of one running stride; move smoothly between them at a
steady running tempo."

**Costume variant:** two sentences change.
- **Action:** "the small hooded pixel-art wanderer with the pale mask, dark cloak and long wooden pole
  runs in place on the spot like on a treadmill, a fast energetic run, the free arm pumping, the pole
  carried in the near hand, two full strides, knees high, body leaning slightly forward."
- **Last line:** "The cyan scarf and the cloak hem trail behind and react to the motion. Nothing else
  moves."
- **FLUX upload:** the keyframe images were uploaded with `fal.mjs upload`. The `run` auto-upload only handles top-level `*_url` fields, and these are nested.
- **Hunyuan rendering:** the motion was projected to a side-view mannequin video by `out/motion/bakeoff/hunyuan_proj.py`.

**Hunyuan raw format (open question 5 in animation-motion.md, now settled):**

| Field | Shape | Contents |
|---|---|---|
| `keypoints3d` | [1, F, 52, 3] | Root-relative joints in metres, y up, the body faces +z. SMPL-H order: 0 pelvis, 1/2 L/R hip, 4/5 knees, 7/8 ankles, 10/11 feet, 12 neck, 15 head, 16/17 shoulders, 18/19 elbows, 20/21 wrists, 22–51 fingers |
| `transl` | [1, F, 3] | Root translation |
| `rot6d` | [1, F, 22, 6] | Joint rotations |
| `root_rotations_mat` | — | Root rotation matrices |
| `latent_denorm` | [1, F, 201] | Model latent |
| `text` | — | The prompt |

F is 30 fps × duration.

- **No in-place running:** "runs in place" was ignored. The root travelled 9.13 m in 4 s (a jog), and the projection drops that travel.
- **No fixed camera:** there is no camera, so near and far come from true 3D. The right limbs are near.

## Results

Each tools/motion step ran on every clip: probe, extract, sheet, segment, loop, pose, retarget and
overlay. I looked at every sheet and overlay.

Two independent measures came from `out/motion/bakeoff/analyze.py`; its output is in each route's
`metrics.json`:
- class-aware loop scores;
- camera and colour drift.

| | H3 s101 | H3 s202 | FLUX s101 | FLUX s202 | Hunyuan | H3 costume |
|---|---|---|---|---|---|---|
| Profile held (by eye: sheet, crops) | yes | yes | yes | yes | yes (by construction) | yes. Mask, hood and scarf held; style softens slightly in motion |
| Camera: border luma drift (max) | 0.76 | 0.72 | 0.97 | 0.69 | 0 | 0.99 |
| Camera: centroid x range, px | 20 | 16 | 9 | 17 | 23 | 15 |
| Camera: head-top range, px (bob) | 36 | 32 | **0** | **0** | 68 | 40 |
| Colour: unmatched foreground, median / max | 3.0% / 4.4% | 2.9% / 7.7% | 2.6% / 4.0% | 2.2% / 3.3% | 1.9% / 2.4% | n/a |
| Colour: class dropouts (<35% of median) | far arm 23, far leg 4 | far arm 18, far leg 2 | far arm 22 | far arm 21, far leg 1 | far arm 31, far leg 12 | n/a |
| Loop: silhouette lag (`motion.py loop`) | 20 | **10 (half stride)** | 20 | 20 | **12 (half stride)** | 19 |
| Loop: class-aware best lag, mean IoU | 20, 0.34 | 20, 0.39 | 20, **0.70** | 20, **0.60** | 23, 0.34 | n/a |
| Loop: best window [a, b), IoU | 103–123, 0.94 | 100–120, 0.90 | 23–43, **0.98** | 84–104, **0.99** | 55–78, 0.66 | 84–103, 0.94 (silhouette) |
| Pose frames flagged, tool pose / pose2 | 31 / 6 | 24 / 7 | 28 / 12 | 26 / 4 | 47 / 9 | n/a |

How to read the camera and colour rows:

- **Border drift:** a drift under 1 grey level is compression noise.
- **Camera static:** every route is static. None panned or zoomed.
- **Head-top range:** this is body bob, not zoom.
- **No bob in FLUX:** FLUX has zero bob because all three keyframe stills put the head at one height. Fix that in the stills (passing pose 1–2 % higher).
- **Dropouts:** far-arm dropouts are the arm passing behind the torso, which is real occlusion and the same on every route.

### Loop

- **Half-stride trap, confirmed twice.** Silhouette IoU picked the half stride (lag 10 or 12) on H3 s202 and on Hunyuan. The class-aware score separates near and far legs: at the half lag it falls to 0.06–0.14. It found the full 20-frame stride (0.83 s at 24 fps) on every mannequin clip.
- **FLUX is periodic only where pinned.** These are the class-aware lag-20 means:

  | Clip | Pinned span (frames 1–80) | Unpinned tail (frames 81–120) |
  |---|---|---|
  | FLUX s101 | 0.90 | 0.19 |
  | FLUX s202 | 0.76 | 0.36 |

  The s202 best window (84–104) starts 4 frames after the last pin.
- **H3 varies stride to stride.** Its means are 0.35–0.37 over frames 1–80, so its clean windows sit at
  the end, where the end pin pulls the cycle back. s202's tail scored 0.65.
- **Hunyuan never repeats cleanly** (0.66). It starts with about 0.5 s of standing up from a crouch, then jogs with a heavy forward lean.

### Bone-length sanity

This check is weak evidence, for two reasons:

- **The tool's pose pass hides it.** It places knees and elbows as circle intersections with fixed rig-profile lengths. Its bone-length flags are therefore near zero by construction, not because the video kept its limbs: 0, 1, 4 and 4 flags across the four mannequin clips.
- **The independent pass is noisy everywhere.** With `pose2.py`, which reads joints from the mask, 20–60 % of window frames differ by more than 20 % from the median on most bones, on every route (`out/motion/bakeoff/bones.py`). That is mostly occlusion and the shared-hip estimate, not limb morphing.

Two observations by eye on the crop sheets:

- **Limbs:** no route grew or lost a limb.
- **H3 motion blur:** H3 s101 frames 41–45 smear the legs heavily (motion blur against the prompt).
- **FLUX ghosting:** FLUX ghosts lightly on passing frames. The far arm fades half-transparent on s101
  frames 6 and 26, with a slight leg ghost on 7. Compare them in
  `refs/motion/run/blur-check-flux6-7-26-h3-43-42.png`.

### Extraction quality (the main tooling finding)

**1. Segmenting raw frames fails.** `segment --classes mannequin` on the raw frames classifies
anti-aliased red/blue edge pixels blended with the grey background as orange or sky-blue. `pose`
then takes a stray edge pixel as the hand: `refs/motion/run/stills/_still-pose-raw-overlay.png` shows
the hands at the feet.

- **Fix used here:** `out/motion/bakeoff/canon.py` snaps each pixel to its nearest class in OKLab, opens each class mask by 2 px, and writes flat canonical frames.
- **Result:** the hands are then right (`refs/motion/run/stills/_still-pose-canon-overlay.png`).
- **The run:** all mannequin clips went through `canon.py` before `segment`.

**2. `pose --from mannequin` misplaces knees and elbows** on the generated mannequins. They land off
the limb, often outside the mask: see `overlay-crop.png` in each route.

The cause is a mismatch, and either side can be fixed. The tool places joints from the fixed
rig-profile bone lengths, scaled by head-top-to-ground. The generated mannequin does not have the
rig's proportions: legs are about 0.35 H (hip about y 497 to sole y 683 in a 531 px figure), against
about 0.47 H in the profile, and the head is big. On the human-proportioned Hunyuan projection the
tool did visibly better.

There are two remedies:
- **(a) Better stills.** Make the stills in rig proportions: about 4 heads tall, legs about half the
  height, head no bigger than the rig's. Untested here; it would cost one still reroll (about $0.06)
  and a free segment/pose test.
- **(b) Mask-geometry pose.** `out/motion/bakeoff/pose2.py` builds a geodesic centreline per limb
  mask. The knee and elbow go at the bend, and the ankle at 14/17 of the leg path. It puts the joints
  on the limbs in about 8 of 10 keys (`overlay2-crop.png`).

pose2 still fails on passing frames where the near and far legs overlap: about 2 misses per 10 keys.

**3. Measured against truth on the Hunyuan projection**, where the exact 2D joints are known
(`hunyuan-proj-s101/truth2d.json`, `kperr1.json`, `kperr2.json`). Errors are median and p90 joint
error as a share of figure height:

| Pose pass | Median | p90 |
|---|---|---|
| Tool | 4.6 % | 17.3 % |
| pose2 | 3.4 % | 15.6 % |

- **Per joint:** pose2's elbows are 6 % against the tool's 9–12 %, and its near knee is 2.0 % against 4.1 %.
- **At game scale:** for the 32 px hero, 3.4 % is about 1 px.
- **Caveat:** the projection's thin stick limbs suit the tool's profile better than the generated mannequins do. On generated clips the gap is larger, by eye.

**4. Retarget and render.** `retarget --keys 10 --cycle --ticks 20 --speed 140` (DESIGN_LOCK run:
10 × 2 ticks at 140 px/s) reports stride 23.3 against a limit of 24.0, which is OK.

- **Rig render check:** every clip rendered through the engine rig (`render-clip.mjs`) reads as a run. The comparison image is `refs/motion/run/BAKEOFF-rig-strips.png`: the hand-keyed run, then H3, FLUX and Hunyuan with both pose passes.
- **Magenta sticks:** on overlapping-leg frames the magenta retargeted sticks diverge from the green detections (`overlay2-crop.png`, frames 3/4/9 on H3 s101). That needs a look by the motion-tool owner.

## Per-route notes

**H3 Max mannequin (start = end).**
- **Strengths:**
  - Natural run: bob, arm pump, high knees.
  - Fast: about 8 s per call.
  - Cheapest: $0.40.
- **Seeds:** 101 and 202 are nearly identical for the first second, because the start image dominates. Use different start stills, not seeds, for variety.
- **Loop quality:** the cycle varies stride to stride, and blur shows on fast leg swings.

**FLUX 3 Max keyframes (mannequin).**
- **Strengths:**
  - Best loop inside the pinned span: 0.98–0.99 windows, both seeds. It drops to H3 level once the pins end.
  - Tightest framing.
  - Lowest unmatched colour.
- **Weaknesses:**
  - Inherits the stills' faults: the far thigh is over the near one in contact B, there is no vertical bob, and the passing key is weak.
  - About 25–30 s per call.
- **Production rule:** the keyframe stills are where quality is won. Make them from the locked S4b/S4c poses with explicit body heights.

**H3 Max costume.**
- **What held:** profile, S4a identity, scarf trailing and the cloak hem reacting. The pole stays a single pole, carried level like a lance.
- **Small sheets mislead here:** at sheet size the pole plus the trailing leg read as two poles. Zoom: `h3max-costume-s101/zoom-1-9-21-61.png`.
- **Pose:** not extractable with tools/motion (the mannequin route only). Use it for the cloak and scarf secondary-motion reference and side-by-side checks.

**Hunyuan Motion.**
- **Strengths:**
  - $0.08 and 12 s.
  - Exact near and far.
  - No colour, camera or blur problems.
- **Weaknesses:**
  - Ignores "in place", ignores facing (the projection fixes both), adds a standing start, leans hard forward, and its cycle doesn't repeat cleanly.
- **When to use it:** a cheap parallel source for generic human locomotion and bob, combined in the animator pass. It is not a run reference on its own.

## Production pattern (run and other cycles)

1. **Keyframe stills.** Make the stills with nano-banana-2.1/edit, chaining mannequin A → B and passing from one start still.
   - **Order:** make the costume still first, from PIXELGAME.jpg, S4a and S4b (S4c for the run), then the mannequin from the costume still.
   - **Colours:** give the exact class hexes.
   - **Layering:** say "the far leg is behind the near leg" in contact B.
   - **Heights:** give each pose its body height.
2. **FLUX 3 Max keyframes-to-video**, 720p, 5 s, `generate_audio:false`, `reasoning_level:low`, `aspect_ratio:16:9`, §4.3 prompt.
   - **Prompt:** use the loop sentence replaced by "the keyframes are the contact, passing and opposite contact poses of one stride".
   - **Pins:** A/P/B every 5–10 frames at the stride period you want. 20 frames, or 0.83 s, matched H3's natural run.
   - **Uploads:** upload the keyframe images first (`fal.mjs upload`).
3. **Extraction chain:** `probe → extract → sheet → canon.py → segment --classes mannequin --bg '#d4d4d4' → analyze.py (class-aware loop) → pose2.py → retarget --window a,b --keys N --cycle --ticks T --speed v --events contacts → overlay → render-clip`.
4. **Fallback when FLUX fails:** H3 Max, same mannequin still, start = end, 768P, 5 s,
   `prompt_expansion_mode: disabled`. For one-shot actions (attacks, hurt, death), H3 start → end pose
   is the obvious candidate, but it is **untested**: this bake-off covered the run only.

## Spend (actual, from the sidecars)

| Item | Cost |
|---|---|
| 4 stills, nano-banana-2.1/edit | $0.2302 |
| 3 × H3 Max 5 s 768P (8 units × $0.05) | $1.2000 |
| 2 × FLUX 3 Max keyframes 5 s 720p (10 units × $0.05525) | $1.1050 |
| Hunyuan Motion | $0.0800 |
| **Total** | **$2.6152** |

- **Ledger:** it went from $17.5321 to $20.1473 of $75, a difference of exactly $2.6152, so no other agent spent during this step.
- **FLUX price:** it billed $0.1105/s (promo). From 2026-12-08 it is $0.17/s, so a 5 s clip goes from $0.55 to $0.85.
