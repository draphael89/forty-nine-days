# R3 render-correctness review (verifier, rendering engineer lens)

Scope: `tools/fixtures/render-test.html` and the game's test room (`scene=room&room=test`), every
debug view (final, lit, albedo, normal, height, emissive, light, shadow, fog, layer) at `--scale 2`,
all looked at. Scratch tools and every capture: `samsara/out/verify/` (`render-probe.mjs`,
`render-analyze.py`, `diff.py`, `sheet.py`; images in `out/verify/render/`). No engine file edited.

## Verdict

The renderer works: normals, cast shadows, sky shafts, fog order, chunk joins, upscale and margin
are correct. But the *final* frame has two systematic defects that a player sees all the time:

1. **Every torch has a dark hole around its flame on back walls.** This is a sign bug.
2. **The vignette and the horizon fog gradient are computed in screen space before the palette
   snap.** They draw a fixed ellipse of hard palette edges across the scene, and that ellipse
   crawls whenever the camera moves.

Fix those two first. Next is the light language: the frames are low-key, with no highlights, and
read far darker and flatter than the Emberwick bar (numbers in F5).

## Findings

### F1. BLOCKER: point lights make a dark donut on the back wall (sign bug)
- **Views:** light, final, lit. Fixture: the torch at world (409, 207), screen (259, 187), and the
  rune glow. Test room: all three torches and the heart glyph. See `out/verify/render/crop-fix-left-light.png`,
  `zoom-torch-column.png` and `sheet-room-light-shadow.png`.
- **What is seen:** a dark disc about 20 px in radius sits around each light on layer 3. The light
  only shows up as a ring further out. A brick-face luminance profile leftward from the fixture
  torch (light view): 101 at d=2 and d=6 (the same as the ambient level 160 px away), peak 215 at d=50.
  The INTEGRATOR's R3 note about the dark ring around the flame is this bug.
- **Cause:** `src/engine/render/shaders.js:299`
  `vec3 dv = vec3(lp.xy - sp, lp.z - zoff - h);` with `zoff = u_backZ = 24` (look.js) on layer 3.
  rendering.md §3.1 says back-wall pixels get `+layerDepth` *added* to the light's z, because the
  wall lies behind the play plane. The shader subtracts it instead. Every game light has z between
  10 and 20, which is below 24 (test_room torches 18, hub torches 20, the play.js heart 18, fx.js
  lamps 16, the rune glow 10). So the light ends up *behind* the wall, `dot(N, l) < 0` near the
  light, and only the wrap term (0.35) lets some light through beyond about 21 px.
- **Fix:** `lp.z + zoff - h`. One character. Then check the light view again. The brightest wall
  pixel should be next to the flame, and the wall should be lit more softly than terrain. A
  negative control for the check: with the old sign, the luminance profile must have its minimum
  at d < 10.

### F2. MAJOR: the vignette (and the horizon fog band) sit in screen space before the snap, which gives a fixed contour ring and crawl when the camera pans
- **Views:** final (fixture: the whole left half; room: everywhere). Images: `cmp-fix-ellipse.png`
  (final against lit, left), `anchor-x-lights.png`, `anchor-y-lights.png`, `pan-room-anchor.png`.
- **What is seen:** a hard ellipse centred on the screen crosses the fixture. Inside it the
  column and bricks snap to dark brown; outside they snap to teal-dithered slate. The ellipse is
  the vignette iso-line `smoothstep(0.55, 1.05, length(uv-0.5)*1.6)` (`shaders.js:458`), and the
  snap turns it into a palette edge. It is not the torch radius: the centre is (320, 180) and the
  aspect ratio is 16:9.
- **Measured (fixture, camera moved 1 px, same tick, parallax-1 layers only, frame shifted back
  by the same amount):**

  | variant | x-pan mismatches | y-pan mismatches |
  |---|---|---|
  | default | 705 / 175 814 px | 1 787 / 175 519 px |
  | `vignette=0` | **0** | 658 (straight horizontal lines: the fog band, `fy` at `shaders.js:427`) |
  | `vignette=0&foggrad=0` | **0** | **0** |

  - Controls, which must fail: the unshifted comparison gives 27 198 mismatches, and a wrong
    2 px shift gives 27 993.
  - In the real test room, running right moved the camera 2 px between two ticks (57.48 to 59.82).
    1 797 px flipped in final where the 8-bit lit image did not change, all of them on
    vignette rings.
  - So the Bayer dither itself **is** world-anchored. The rest of the frame is not, because these
    two screen-space terms are added before the snap.
- **Fix, choose one:**
  - (a) Move the vignette and the screen-height fog band after the snap. Apply them as a
    palette-ramp step-down: stepping 0, 1 or 2 ramp indices toward dark, chosen by a
    world-anchored Bayer threshold. This needs ramp membership in the LUT (the 'ramp' partner
    mode lut.js mentions).
  - (b) Compute both from world coordinates: the fog band from world y relative to the room
    (`u_layerCam[4]`), and the vignette dropped or made far weaker (≤ 0.08).
  - (c) As a stop-gap, set `vignette: 0` and `fogGrad: 0` in look.js until (a) exists. This is
    measured to give 0 mismatches.

### F3. MAJOR: in dark values the snap changes hue and posterises. Ochre stone reads as slate, and dark gradients turn into hard bands
- **Views:** final against lit. Fixture columns and arch (ochre `bone_ochre` albedo); the
  rune-glow halo (concentric hard rings); the left torch lobe on the column (hard lens with an
  olive outline). See `cmp-fix-ellipse.png` and `p-novig-c150_20_t31-final.png`.
- **What is seen:**
  - With the vignette off (`p-novig-...-final.png`) the columns are uniformly slate-teal. In lit
    they are dark olive, so the material identity is gone.
  - Dark warm and dark cool inputs land on palette entries of different hue (fixture back wall:
    lit (16, 19, 19) snaps to (24, 20, 17); lit (14, 17, 17) snaps to (15, 12, 11)).
  - Dither almost never fires. `deadZone 0.45` means only the last 10 % of each nearest-to-second
    segment dithers, and `maxDist 0.22` rejects far partners, so most gradients step solidly.
  - I tried `deadzone=0.15` (`cmp-deadzone.png`). It widens the dithered band slightly but does
    **not** remove the contours, so the main cause is missing dark entries and hue-blind
    partners, not the dead zone.
- **Fix:**
  - Give the snap ramp awareness. Choose the partner within the pixel's own material ramp
    (material id is in G0.a), or weight hue/chroma more heavily below OKLab L ≈ 0.3.
  - Extend each realm palette with one or two darker steps per ramp (ochre, moss), so dark lit
    stone has a same-hue target.
  - Then run a blind A/B of deadZone (≈0.15–0.25) on Samsara frames. lut.js already says 0.45 has
    no Samsara verdict.

### F4. MINOR: torch flicker below 1 LSB still flips palette bands
- **View:** final, two consecutive ticks with the camera still (`tick-lights.png`, `diffmask-room.png`).
- **Fixture with lights:** 446 px changed in final, 5 649 in lit, 188 changed in final where the
  8-bit lit image was identical.
- **Fixture with `nolights=1`:** 11 / 124 / 1. So painted colours are stable. Re-rendering the
  same tick gives 0 px difference in every variant.
- The flips are whole brick-segment contours inside each torch radius, which looks like a band
  edge crawling at the flicker rate.
- **Fix (optional):** quantise flicker to a few steps held for at least 4 ticks, or let it scale
  the radius rather than the intensity. A dead zone tuned after F3 will also absorb more of it.

### F5. MAJOR (light language against the quality bar): low-key frames with no highlight structure
- **Final view against `main-ref/quality-bar/*`.** Luminance (0–255, p5 / p50 / p95):

  | frame | p5 | p50 | p95 |
  |---|---|---|---|
  | Emberwick mosswake | 31 | 70 | 161 |
  | Emberwick craneyard | 33 | 62 | 148 |
  | Emberwick glowgarden (dark scene) | 3 | 20 | **78** |
  | Emberwick heartroot | 3 | 14 | 45 |
  | fixture | 12 | 23 | 54 |
  | test room | 8 | 17 | **29** |
  | test room, right side | 8 | 17 | 55 |

- **What differs:**
  - Even Emberwick's dark scenes build depth by lightening haze behind dark silhouettes, with
    small saturated light pools that bounce onto the ground.
  - The test room is one flat navy back wall from edge to edge, with no light pools (F1 makes
    this worse). Its only bright things are the rune and the sun shafts.
  - The fog colour (#22284a hub, #2b3a3d preta) is darker than the lit far art, so aerial
    perspective darkens toward distance where Emberwick lightens.
- **Fix, after F1:**
  - Re-judge torch intensity and radius.
  - Make the fog colour lighter than the mid layer's lit value, with fogGrad in world space (F2).
  - Give back walls a darker value band than the haze behind them, so silhouettes read.
  - Add ground bounce under lamps.
  - These are look values, so they need a blind A/B rather than a verdict here.

## Checks that passed (with controls)

| Question | Evidence | Control that fails |
|---|---|---|
| Normals consistent, lit side faces the light | Normal view: column drums have cyan (−x) on the left and magenta (+x) on the right. The torch sits on the left face of the right column, and light view and final light only that face, in a lens shape at torch height (`zoom-torch-column.png`). Room: the right pillar's left face is warm toward the torch at (475, 275). | n/a (visual) |
| Shadows fall away from lights and stop at occluders | Shadow view (R=G is point-light visibility, B is sun): the black region lies behind the fixture column and away from the torch. The spot lamp's shadow is under the ledge. In the room, the ledge throws a wedge up and left away from the torch below-right of it, and the one-way plank throws its wedge down and right. A solid-interior soak band of about 15 px shows as olive. | Outside the light radius, shadow view is yellow (no weight), not black |
| Shafts come from sky openings | Fixture: the shaft starts at the ceiling gap at x 600–648 and runs down-left. Room right side (`sheet-right.png`): two shafts come from two ceiling gaps, and the narrow one **ends on the one-way plank** (shadow view white strip ends there). | Light view: no shaft under solid ceiling |
| Fog layers ordered by depth | Fog view, fixture opening: FAR0 is the lightest, then FAR1, then FAR2, then back wall, then play (amounts 0.7 / 0.45 / 0.2 / 0.12 / 0). Layer view confirms which layer is which. | n/a |
| Palette snap keeps painted colours exact | Same tick re-rendered: 0 px. tick+1 with `nolights`: 1 px flipped where lit did not change (particles account for the rest). | Camera +1 px unshifted: 13 778 px differ |
| Dither world-anchored | With vignette and fogGrad at 0: 0 mismatches over 175 k px for both 1 px pans (F2). | Unshifted 27 198, wrong shift 27 993 |
| Upscale crisp | Page screenshot at 1280×720 against `capture('final')`: 0 mismatches at offset (0, 0), and 31 614 to 53 161 at every ±1 offset. Non-uniform 2×2 blocks: 2 394, **all on far layers** 0, 1 and 2 (designed half-pixel parallax). At camera x+0.5 the whole frame shifts by 1 output px, with 600 non-uniform blocks at the shifted alignment (far-layer edges only). | ±1 offsets, as listed |
| No chunk seams (CHUNK 256) | Column-difference and row-difference means at world 256 and 512 match those at every other 16 px brick boundary in the normal, height, albedo and final views (room normal 64.8 / 69.2 against a median of about 66 for the others). | The floor edge row (room 336) spikes to 138.7, so the metric does detect real edges |
| No off-by-one at the 642×362 margin | Present matches the capture exactly. At camera x+0.5 the last screen column shows margin pixel 641 with real content (mean equal to its neighbours), and there is no void line. Rows 0 and 719 equal their neighbours. | n/a |

## Notes for the builders
- **RENDER:** F1 is one line in `shaders.js:299`. F2 and F3 are design changes in composite, snap
  and LUT, and F2(c) is a two-value look change available now.
  `render-test.html`'s rune glow (z 10) and torch (z 18) will look right only after F1.
- **INTEGRATOR / ART:** do not raise torch intensity to compensate for the donut. Fix F1 first,
  then judge.
- **To reproduce:**
  1. From `samsara/`, run `node out/verify/render-probe.mjs`, then run
     `tools/py ../render-analyze.py` from `out/verify/render/`.
  2. For the vignette and fogGrad variants, run `VARIANTS=novig,novigfog node out/verify/render-probe.mjs`,
     then `tools/py ../render-analyze2.py lights novig novigfog`.
