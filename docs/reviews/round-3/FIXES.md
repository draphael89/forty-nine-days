# R3 fixes (fixer), 2026-12-01

Each review finding: what was done, how it was re-verified, and the control that must fail.
All gates were re-run after the last code edit (bottom of this file). Captures referenced here are in
`out/fix/` and were looked at.

## Blockers and majors

| # | Finding | Verdict | Change | Evidence (command -> result; control) |
|---|---|---|---|---|
| code 0 / render F1 | Back-wall light z sign: torches sat behind the wall, dark disc round every light | **fixed** | `shaders.js` FS_LIGHT: `lp.z + zoff - h` (rendering.md §3.1, ARCHITECTURE §4.6 table updated) | `render.mjs --browser` **backwall-light** (new): layer-3 luma beside the fixture torch d 3-12 px **109.2 > 81.9** at d 80-92. Control `?backz=-24` (old sign) **34.8 < 46.8** (the hole) must fail and does. Looked at `out/fix/f1/def-end-light.png` (pools centred on the flames, cyan glow pool visible) vs `neg-end-light.png` (black discs) |
| code 0b | Rising past a one-way top counted as a landing (refilled air moves, mid-air ground jump) | **fixed** | `mover.js contacts()`: `onOneWay` needs `vy >= 0` | `phys.mjs` **one-way-rise** (new): held jump under one-ways 3/4/5 rows up: 0 grounded-while-rising ticks, exactly 1 land each. Control: the old `contacts()` patched onto the body lands **2x (vy 0 / 115)**. Existing `one-way` (rise through, stand, drop) still passes. Verifier repro `out/verify/code-oneway-rise.mjs`: 1 land in all cases |
| code 1 | Menu keys latched during pause fired as gameplay after an Esc resume | **fixed** | `input.js` + `clearLatches()` (keeps held keys; §3.4 updated with the reason); `main.js` clears latches synchronously when a pause key resumes (game.js's menu sync runs a task later, after a rAF tick could already have consumed the latch; measured: clearing only in `syncPause` still jumped) | `shell.mjs` **pause-resume** (new, real CDP keys, running loop): Esc, Down, Space (Settings), Esc, Esc -> **no jump** (y 308 min 308). Control: Space in play **jumps** (308 -> 293). With the latch cleared only in syncPause the same check FAILED with "made the hero jump (y 308 -> 294)" |
| code 2 / harness | Saved Quality never applied (parseFlags defaults q to 'med') | **fixed** | `main.js` reads the raw URL `q`, else the saved setting (`auto` -> renderer default) | `shell.mjs` **saved-quality** (new): saved 'low' + reload without q -> **low**; control q=high -> **high**; `save=0` -> med. Verifier `out/verify/extra.mjs`: 3 pass, 0 fail (was 1 FAIL) |
| code 3 | Emissive passed in 0..255 to a 0..1 API: particles never faded, over-bloomed | **fixed** | `particles.js draw`: `e / 255`; `fx.js` lamp `230/255`, `1`; unit stated in ARCHITECTURE §4.6 (renderer draw calls take 0..1, buffers/presets store bytes) | `phys.mjs` **particles** (extended): emissive passed to `renderer.particle` stays in 0..1 with **207 distinct bytes** after the renderer's clamp over particle lives; control (old `e|0` units through the same clamp) gives **1** |
| render F2 | Vignette and horizon fog band in screen space before the snap: fixed ellipse of palette edges that crawls on pans | **fixed** | Fog band anchored to each layer's own world px (`u_layerCam[layer]`, band placed where it sat with the camera mid-room, `u_bandY`; look `fogAnchor` 1); vignette default **0** (pre-snap vignette cannot be crawl-free; kept as a URL A/B value) | `render.mjs --browser` **pan-no-crawl** (new): 4 px pans move every parallax-1 pixel with its content: **x 1/174903, y 0/173716** changed. Controls crawl: `foganchor=0` y **3472**, `vignette=0.22` x **2683** / y **5207**. Far layers (0-2) still change ~2% on pans: shafts, dust and bloom are play-anchored, so they move against far content (true parallax, same as a sprite passing in front); with `shaftk=0&dustk=0&bloomk=0` far layers are 0/41400 too (probe `scratchpad/pan.mjs`). Looked at `out/fix/after/fix-end-final.png` (ellipse gone) vs `fixold-end-final.png` |
| render F3 | Dark values change hue in the snap (ochre -> slate-teal), posterise | **fixed (hue); partly open (palette)** | `lut.js`: below OKLab L 0.5 the chroma axes weigh up to 1 + `hueK` (4) times L in the nearest/partner search and the dither projection; options in `LUT_DEFAULTS`, `paletteKey` and the worker path; URL `snaphue` / `snaphuel`; `lut-self-snap` still green on 5 realms x 3 option sets | `render.mjs --browser` **snap-dark-hue** (new): fixture lit -> final, 46k dark chromatic px: mean hue error **12.5°**, **7.9%** off by > 45°. Control `snaphue=0` (old LUT): **45.3°**, **46.9%**. Offline on 5 frames (`scratchpad/snapstat.mjs`): room hue error 20.9 -> 11.9°, mean OKLab error +9% (lightness traded for hue). hueK/hueL chosen by that measurement, not taste. Dither cells rose 6 -> 10%. **Open:** the palettes have no warm greys / darker same-hue steps, so torch-lit wet_stone still snaps brick by brick to grey or orange with either LUT (`out/fix/f5/crop-huea-end-final.png`, `crop-hueb-end-final.png`). Adding steps shifts every `rampAt` index, so it is a DESIGN_LOCK change: contract request filed. deadZone left at 0.45 (no verdict): blind set `out/fix/ab/dz` prepared |
| render F5 | Low-key, flat frames; fog darker than far art | **partly fixed, partly rejected, look verdicts pending** | (1) F1 restored the torch pools. (2) Fog band now world-anchored (F2). (3) Ground bounce: `bake.js` adds an unshadowed kind `'bounce'` light (z 8, 0.6 r) on the first floor under each torch; renderer scales it by `look.bounceK` 0.3 (URL `bouncek`). (4) Flicker held/quantised (F4) | Luma p5/p50/p95 after: room left **8/18/45** (was 8/17/29), room right 11/21/58 (was 8/17/55), fixture 12/24/55 (was 12/23/54). **Rejected part:** "aerial perspective darkens toward distance" is not what the frames measure: mean luma per layer, final view (`scratchpad/perlayer.mjs`, layerid masks): test2 far0 60 > far1 50 > far2 35 > back wall 20 > play 11; fixture 56 > 39 > 37 > 23; test room 41/38/42 (far2 is 0% of the frame) > 22. Each far plane is lighter than the one in front (LOCK rule 'each plane is lighter and less saturated with distance' holds). The darkness is coverage (back wall is 52-75% of each frame, far planes 2-10%) and value design: contract request to INTEGRATOR/ART. **Not done by me:** blind A/B (I cannot be my own judge). Sets ready: `out/fix/ab/{bounce,hue,dz}/` (files.txt to hand a judge, key.json kept) |

## Minors

| Finding | Verdict | Change | Evidence |
|---|---|---|---|
| code 4 coyote 5 f not 6 | **fixed** | controller sets `coyote = T.coyote + 1` while grounded (decrement happens before the jump test) | `phys.mjs` **coyote** (new): airborne ticks 1..6 ground-jump, tick 7 falls back to the double jump. Reverting the line makes it FAIL ("ground x5, double from 6"), checked |
| code 5 hitstop interpolation | **fixed** (latent, no check: no combat yet) | play.js `frozen()` sets player prev = cur and camera px/py = x/y | by reading; hitstop is never triggered in R3 |
| code 6 pit fall heals | **fixed** | respawn keeps hp/maxHp; room scenes take `PIT_DAMAGE` 10 (placeholder = hazard touch; DESIGN_LOCK names none) and the killer is 'the fall'; god mode and the hub take none | by reading; scene-flow and determinism unaffected |
| code 7 up doors unusable | **fixed (rejected in validation)** | `validateRoom` errors on an up door until Tilemap has openTop; contract request to PHYS | `world.mjs` **room-validate**: new broken case 'up door (top edge is solid)' rejected for its own reason (11/11) |
| code 8 gate fires twice in a tick | **fixed** | zone branch also requires `!sh.manager.busy()` | by reading; scene-flow still walks hub -> gate -> day 1 -> day 2 |
| code 9 atlas resize leak / stale restore | **fixed (stale src) / documented (packer space)** | resized key deletes its old `src` record; header notes the shelf space is reclaimed only by a group clear | `render.mjs --browser` context-restore still identical |
| code 10 dom-free scan too narrow | **fixed** | `core.mjs` scans all of `src/engine/world/` + render `lights/shading/look`; §2.1 updated | `core.mjs dom-free`: 44 files clean, planted control caught |
| code 11 tools hang on a dead browser | **fixed** | `cdp.mjs Page`: ws close/error rejects every pending send; per-send timeout (default 300 s, `CDP_TIMEOUT_MS`, `page.timeoutMs`) | `scratchpad/cdpcrash.mjs`: pending eval + Browser.close rejects after 764 ms; timeout path rejects at 800 ms. Control: the original cdp.mjs still hung after 8 s |
| code 12 stale async enter | **fixed** (latent) | manager transition token bumped by `cut()` | by reading; all enters are sync today |
| code 13 saved meta changes frames | **fixed** | `save=0` URL flag -> memory storage for saves and settings (main.js); HARNESS.md documents it | `shell.mjs saved-quality`: `save=0` ignores the stored 'low' |
| code 14 bind() while held | **fixed** | `input.bind()` releases held keys first (§3.4) | settings check (apply reaches key binds) passes |
| code 15 per-tick allocations | **fixed** | hero_view reuses `rasterOpts`; audio counts voices with loops, `startsWith`, reused `landOpt` | by reading; sfx-render and scene-flow pass. (WebAudio node graphs per sound remain: inherent) |
| code 16 spot cone 0 | **fixed** | `spotLight`: `cosOut = min(cosOut, cosIn - 1e-4)` | by reading |
| harness pause menu desync | **fixed** | game.js: menu closes whenever the loop runs with it open (Esc, `pause(false)`, restore); pause keys ignored while lost | `shell.mjs pause-resume`: P then `__game.pause(false)` closes the menu; P while lost opens none; after restore the loop runs, no menu |
| harness saved quality | **fixed** | (code 2) | (code 2) |
| harness capture/hash black while lost | **fixed** | `readFrame` throws while lost | `shell.mjs pause-resume`: `hash()` while lost throws "context is lost"; control: after restore it returns a hash |
| harness q=high == med | **documented** | HARNESS.md says so (perf numbers for high measure med) | — |
| harness render counters in info() | **documented** | HARNESS.md: strip `render.*`, read drawCalls only in real time | — |
| harness HARNESS.md gaps | **fixed** | full view list, extra info()/perf() fields, stubs section, save=0, lost-context behaviour | — |
| render F4 flicker flips bands | **fixed** | `flickerFactor` sampled every 4 ticks, quantised to 4 levels (`FLICKER_HOLD/STEPS`); bounce lights do not flicker | Node: `render.mjs lights` asserts <= 100 changes / 400 ticks and <= 5 levels. Browser probe (`scratchpad/flick.mjs`, 12 consecutive ticks, static camera): final-only flips (lit unchanged) now 4-33 px on most ticks and 395 on the one tick the level changed; nolights baseline 0-25. Before (review): 188 every tick |

## Gates re-run after the last code edit

| Command | Result |
|---|---|
| `node tools/check.mjs` | **all 7 check files passed** (anim, art, core, phys, render, shell 18 s incl. the 2 new browser checks, world) |
| `node tools/checks/render.mjs --browser` | **all checks passed**, incl. new backwall-light, pan-no-crawl, snap-dark-hue; fixture palette 0 off-palette; present-low/med 100% |
| `node tools/determinism.mjs` (+ `--query scene=room&room=test2`, `--query scene=hub`) | **PASS x3**: 10 checkpoints x 3 views identical across fresh boots; seed-8 control differs; final 0 off-palette, lit control 4872 / 2419 / 3385 |
| `node tools/capture.mjs --query "scene=room&room=test&seed=7&save=0" --views final,albedo,normal,light,shadow --scale 2 --script "...goto test x=1150, right:70 (east door), left:20" --strict` and `--query "scene=hub&seed=7&save=0" --strict` | exit 0, no page errors; course reaches test2 (day 2). Looked at `out/fix/course/test-run-final.png`, `test-near-door-light.png`, `test-test2-final.png`, `hub-end-final.png` |
| `node tools/perf.mjs --gpu metal --seconds 6` (test, test2) | 60 fps, frameMs 16.66, simMs 0.10, renderMs 0.18, 14 draws, 6 lights (3 bounce added), ticks 360/360 |
| `node tools/checks/render.mjs --perf` (Metal, GPU-synced) | med 0.244 ms, low 0.199, med-stress 0.289 (32 lights, 16 shadowed), med-stress 3840 0.518 ms/frame |

## Not done / for the lead
- No blind-A/B verdict on any look value added or kept here (hueK, bounceK, deadZone, vignette 0). Sets are
  prepared in `out/fix/ab/`.
- Palette extension (warm greys, darker same-hue steps) and test-room value design: contract requests.
- Two orphaned `chrome-headless-shell` processes (PIDs 40325, 40902, started 22:02, parent 1) predate my runs;
  I did not kill them (no broad pkill rule).

---

# Re-verification (second fixer session), 2026-12-02

The fixes above were already in HEAD (3f19b39) when this session started. This session changed **no engine,
game or tool code**. It re-ran every gate, looked at fresh captures (`out/fix/reverify/`), ran the verifiers'
own repro scripts, and made one bounded pass on the two rows left open (F3 palette, F5 light language).
Machine load during the runs: load average 60-83 (other sessions' ffmpeg/browser jobs, plus the two orphaned
`chrome-headless-shell` processes noted above, PIDs 40325 / 40902, still running, not mine, not killed).

## Gates, this session's output

| Command | Result |
|---|---|
| `node tools/check.mjs` | **all 7 check files passed** (anim 0.2 s, art 0.3, core 0.8, phys 0.9, render 1.2, shell 15.7, world 0.5) |
| `node tools/checks/render.mjs --browser` | **all checks passed**: backwall-light **109.2 > 81.9**, control `backz=-24` **34.8 < 46.8**; pan-no-crawl parallax-1 **x 1/174903, y 0/173716**, controls crawl (fog band y 3472, vignette 0.22 x 2683 / y 5207); snap-dark-hue **12.5°, 7.9%** vs control **45.3°, 46.9%**; fixture-palette 0 off-palette (control 217359); context-restore identical |
| `node tools/determinism.mjs` (default test room), `--query "scene=room&room=test2"`, `--query "scene=hub"` | **PASS x3**: 10 checkpoints x 3 views identical across two fresh boots; seed-8 control differs each time; final 0 off-palette, lit control 4872 / 2419 / 3385 |
| `node tools/capture.mjs --query "scene=room&room=test&seed=7&save=0" --views final,albedo,normal,light,shadow --scale 2 --out out/fix/reverify --name test --script "shot:start,right:60,shot:run,jump:14,wait:30,shot:back-left,goto:room?room=test&x=700,wait:20,shot:mid,goto:room?room=test&x=1100,shot:near-door,+right,jump:14,wait:100,-right,wait:20,shot:test2" --strict` | **exit 0**, no page errors; the last shot is in `test2` (realm preta, day 2, tick 265) |
| `node tools/capture.mjs --query "scene=hub&seed=7&save=0" --views final,light --scale 2 --out out/fix/reverify --name hub --script "right:40,shot:walk" --strict` and the same for `scene=room&room=test2` (`--name t2`, `right:60`) | **exit 0** both |
| `node tools/perf.mjs --gpu metal --seconds 6` (test), `--query "scene=room&room=test2"` | test: **60 fps**, frameMs 16.66, simMs 0.10, renderMs 0.21, 14 draws, 6 lights, **360/360 ticks**. test2: 60 fps, simMs 0.07, renderMs 0.19, 14 draws, 3 lights, 360/360 |
| `node tools/checks/render.mjs --perf` (Metal, GPU-synced) | med **0.313** ms/frame, low 0.221, med-stress (32 lights, 16 shadowed) 0.419, low-stress 0.281, med-stress 3840 0.606. Higher than the 0.244 / 0.289 / 0.518 recorded above; measured under load average ~80, so treat the difference as load, not a regression (no code changed) |
| Verifier repros: `node out/verify/code-oneway-rise.mjs`, `code-unpause-latch.mjs`, `code-coyote.mjs`, `extra.mjs` | one-way: 1 land in all 4 cases, 0 grounded-while-rising; unpause-latch: "jumped false", NOT CONFIRMED; coyote: ticks 1-6 Y, 7 n; extra: 3 pass, 0 fail |

**Captures looked at** (all in `out/fix/reverify/`): at 2x `test-run-final.png`, `test-run-light.png`,
`test-mid-final.png`, `test-test2-final.png`, `test-test2-light.png`, `hub-walk-final.png`; every other shot
through one contact sheet per view, `_sheet-{final,light,albedo,normal,shadow}.png` (1x, labelled; the
`test-end`, `hub-end` and `t2-end` shots are byte-identical to the shot before them).
- Albedo and normal sheets: both rooms paint as before; normals read the same on every brick course and on
  the pillar and block faces. Shadow sheet: each platform, ledge and pillar throws its black wedge away from
  the torch in its radius; the sun strips start at the ceiling gaps.
- Hub light view: two black rectangles top right. They are empty pixels (no art behind the back-wall
  openings of SHELL's placeholder hub, `info().stubs['room:hub']`), dark navy in final. Not a round-3
  finding; noted for whoever builds the real hub.
- Light view: the brightest back-wall pixels sit beside each flame, no dark disc; the cyan rune pool is there;
  platform and ledge shadows fall away from the torches.
- Final view: no elliptical palette edge anywhere.
- Final view, hub palette (test room, hub): torch pools are still a checkerboard of grey and orange bricks
  (the open F3 palette row; see below). In `test2` (preta palette) the pool is a coherent warm brown.

**Controls read in code, not only in comments:** `backwall-light` (`render.mjs` 370-373: fails with
"CONTROL PASSED" unless the `backz=-24` run is darker by the torch than at half radius) and `one-way-rise`
(`phys.mjs` 248-250: fails with "CONTROL PASSED" unless the old `contacts()` lands mid-rise).

**Correction to a row above:** the capture-course script summarised as "goto test x=1150, right:70" does not
reach the door when taken literally: a 2-tile block at columns 71-73 stands before it and `x=1150` is clamped
to 1124 against that block. The hero has to jump it. The script in the table here is the literal one that works.

## Open rows: what one more bounded pass found

| Row | Verdict now | Evidence |
|---|---|---|
| F5 "re-judge torch intensity and radius" | **tried and rejected (reverted)** | Test-room torches x1.5 intensity and +20% radius (2.1/2.4/2.25, r 170/180), `out/fix/reverify/scripts/luma.mjs`, final view, no HUD, tick 30: p95 luma left **43 -> 47**, mid 55 -> 55, right **59 -> 66** (target ~78). Looked at `out/fix/reverify/f5/base-test-left.png` vs `hot-test-left.png`: the brighter torches only turn more bricks orange in the same checkerboard; no coherent pool appears. The limit is the palette, not the lights. Blind pair kept in `out/fix/ab/torch/` |
| F3 "add steps per ramp" (palette) | **still open, now with a measured proposal; DESIGN_LOCK change, not made here** | Offline snap of the game's own `lit` frames through the CPU twin (`lut.js buildLut/snapColor`, `out/fix/reverify/scripts/palsim.mjs`): with the current 89-colour hub palette the twin reproduces the GPU checkerboard (`out/fix/reverify/palsim/cmp-test-left-r.png`, top = GPU final, middle = twin). **The twin is indicative, not exact:** it snaps the 8-bit `lit` capture with a screen-anchored dither, and matches the GPU final on 81-86% of pixels (whole bricks near a cell edge flip), so read the numbers as direction. Adding five warm stone steps `#2a2220 #3d2f28 #524036 #6e5540 #8f6f4c` (94 colours, under the 96 limit, no LUT-cell merges, all five used) turns the same pool into a graded warm one (bottom strip). Dark-pixel hue error > 45°: 0.3% -> 0.0% (test left), 0.6% -> 0.0% (hub); mean OKLab error 0.0133 -> 0.0127. p95 does not rise (43 -> 42; hub 42 -> 36), so this fixes the blotch, not the low key. **Where the new steps take pixels from** (`scripts/palwho.mjs`, 3 frames, 3-6% of the frame changes): 61-70% from `hub.wet_stone`, 17-24% from `hero.implement_iron` and 12-15% from `hero.ferry_wood` (the 'orange bricks' are lit stone borrowing the hero's wood ramp; 0.0-0.1% came from `butter_lamp`); 93-94% of those pixels are back wall, 5-7% play layer (floor stone and wood decks not told apart: no material view was read), 0% far layers. **Hub caveat, looked at** (`palsim/base-hub.png` vs `warmA-hub.png`, `base-test-right.png` vs `warmA-test-right.png`): the pools become coherent but in the hub they also get quieter (p95 42 -> 36), because bright borrowed-wood bricks become dim warm greys; the test-room pool reads better. So the ramp is a proposal for a blind judge, not a settled value. Blind set `out/fix/ab/pal/` (3 pairs, both orders) |
| F5 low-key frames (p95 43-66 vs ~78) | **still open** | Baseline this session, final, no HUD: test left 8/18/43, mid 11/18/55, right 11/22/59, test2 11/12/66, hub 8/18/42 (p5/p50/p95). Neither brighter torches nor the warm steps move p95 to the target. What is left is value design of the rooms (back wall is 52-75% of each frame) and the palette's stone ramp ceiling (`wet_stone` tops out at luma ~97): the two contract requests above stand |

No look value has a blind verdict yet (hueK 4, bounceK 0.3, vignette 0, deadZone 0.45, the palette proposal).
Sets to hand a judge: `out/fix/ab/{bounce,hue,dz,pal,torch}/files.txt`; keys beside them.
