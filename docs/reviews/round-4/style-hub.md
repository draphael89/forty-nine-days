# Round 4 — strict style critic: the Ford of Lamps (hub)

Critic only; no game files touched. All coordinates are 640x360 game px (captures are stored at 2x; halve what you read off the PNG).
Scratch and evidence: `out/review-r4/style-hub/`.

## Captures

| File (out/review-r4/style-hub/) | What |
|---|---|
| `shore-end-{final,albedo,light,lit,emissive,water}.png` | `scene=hub&x=328`, camera 39.66,184 = `G.CAM_SHORE` (framing of S1-ford-shore) |
| `court-end-{final,albedo,light,lit,emissive,water}.png` | `scene=hub&x=1130`, camera 768,184 = `G.CAM_COURT` (framing of S1-ford-wheelcourt) |
| `hx{120,340,620,900,1010,1250}-end-{final,albedo,light}.png`, `z-walk-montage.png`, `z-walk-light-montage.png` | walk across the room at 1x (parallax, foreground pillar) |
| `mv-{t0,t7,t30}-{light,final}.png` | moving-light check, court framing |
| `cmp-shore-board.png`, `cmp-court-board.png`, `cmp-court-alt-board.png` (+ `.json`, split panels) | `tools/review/compare.mjs` vs S1-ford-shore_game, S1-ford-wheelcourt_game, ALT_1 |
| `z-shore-npcs.png`, `z-shore-wall.png`, `z-court-forge.png`, `z-court-quay.png`, `z-ref-quay.png`, `z-water-emissive.png`, `z-lit-mv-montage.png` | zoomed crops, game left / reference right |
| `measure.py`, `m2.py`, `crop.py` | the scripts behind the numbers not printed by compare.mjs |

## Numbers (game / reference)

| | shore / S1-ford-shore | court / S1-ford-wheelcourt | court / ALT_1 |
|---|---|---|---|
| luma p5 / p50 / p95 | 17 / 42 / 112 vs 5 / 40 / 116 | 17 / 48 / 156 vs 6 / 41 / 112 | vs 0 / 42 / 148 |
| ink band (<16) | 2.4 % vs 20.6 % | 0.8 % vs 15.4 % | vs 18.5 % |
| light + bright bands | 17.0 % vs 26.7 % | 30.0 % vs 22.2 % | vs 23.8 % |
| largest single-band mass | 46 % mid vs 19 % dark | 37 % mid vs 24 % dark | vs 15 % dark |
| filled blocks | 78 % vs 92 % | 70 % vs 88 % | vs 85 % |
| corners / centre | 0.64 vs 0.53 | 0.39 vs 0.39 | vs 0.36 |
| brightest 40 px cell | 240,120 (moon behind the rim) vs 440,40 | 200,80 (moon, luma 215) vs 160,120 (luma 149) | |
| value structure corr 8 px / 40 px | 0.12 / 0.17 | 0.44 / 0.61 | 0.24 / 0.37 |
| warm share of chromatic px | 11.6 % vs 12.1 % | 2.3 % vs 7.0 % | vs 4.4 % |
| warm lit px (r > b+25, luma > 50), x centroid | 5.8 % @ x456 vs 3.7 % @ x441 | 1.4 % @ x432 vs 2.8 % @ x521 | |
| palette a→b mean dE / far | 0.018 / 0.8 % | 0.017 / 1.0 % | |
| pixels at luma <= 20 | 14.0 % vs 24.4 % | 13.2 % vs 19.9 % | |
| foreground.rel_pct (compare.mjs) | 20.1 % vs 24.5 % | 28.9 % vs 29.4 % | |
| HSV saturation > 0.6 (all / above luma 36) | 14.6 % / 3.1 % vs 12.4 % / 0.7 % | 16.0 % / 2.0 % vs 12.1 % / 1.0 % | |
| mean OKLab chroma, sky vs play wall | 0.056 vs 0.026 | 0.056 vs 0.026 | |
| soul-cyan zone px outside the hero and its reflection | 0 | 0 | |
| wrath-magenta zone px | 0 | 0 | |

Moving light (mv-*): forge region changes 13 391 px between t0 and t30 in the light view, waterfall 5 047, boat lantern 861. LOCK 4.2's moving light is present.
Parallax: the Wheel hub moves 12 px for 46.3 px of camera travel (hx1010 vs hx1250) = 0.26, matching the 0.25 far rate.

## Scores (1-10, strict; the bar is the two mood shots and Emberwick)

| Dimension | Score | One line |
|---|---|---|
| Composition | 5 | Court framing is recognisably the reference; shore framing is a different picture (corr 0.12): no left frame, the cloister is a flat facade, the eye lands on the moon and not on the hero |
| Value structure | 5 | The darks live only in the foreground strips (luma <= 20: 13-14 % vs 20-24 %); the architecture is one mid-grey slab of 37-46 % of the frame; court backdrop is 44 luma too bright at p95 |
| Palette discipline | 7 | Best dimension: on-ramp, cyan and magenta exclusions clean; warm is starved in the court and the hero's cloak snaps onto the mirror-water blues |
| Light language | 5 | Emitters, flicker and prop reflections are real; but nothing lands on the floor, the wall shadows are hard bay-sized rectangles, and the hub's signature (Wheel + moon in the water, spoke shadow) is missing |
| Parallax planes | 6 | Five planes exist and scroll right; far planes are unfogged and as hard as the play layer; a 43 px full-height foreground pillar walks across the hero |
| Piece exactness | 4 | Yid, Bo, Wen and the boat match S5/S3; the smithy (stair, forge body, anvil, rack, masks), Kaal and Tsel are absent; niches, quay stone, waterfall and pennants are well under their crops |

Overall 5.3. It is a clean, coherent night scene and it is clearly the Ford of Lamps, which is real progress on the R3 placeholder. It is not yet at the mood shots: it reads as flat mid-grey architecture in front of a bright postcard, where the references are dark masses around small pools of light.

## Findings (in judging order)

### Composition

**C1 (major) — Shore framing has no left frame and the wrong focal point.** `shore-end-final.png`, whole frame; `cmp-shore-board.png` value panel; `hx120-end-final.png`.
Left 40 px column is 14 % dark (reference 79 %); top-right corner luma 37 (reference 23.5); corners/centre 0.64 (reference 0.53). Brightest cell is the moon sliver at 240,120 and the top-5 % centroid sits at 284,135 on the roofline, not on the walkway. A left pier already exists: at camera 0 (`hx120`) it fills x 0-45, but on the 1.3 plane it has slid ~52 px off-screen by `CAM_SHORE`.
Change: (a) shift that existing pier ~52 px right in foreground-layer space (or widen it to ~95 px) so it shows at x 0-40 at camera 40; (b) hang the top-right foreground fringe lower between x 520 and 640 (now 24 px, make it 40-48 px with 3 drips of 12-20 px); (c) drop the visible moon sliver behind the roof corner one mist step (#efeaf5 -> #c4cad8) so the brightest cell becomes the lit niches + hero pool around 300-460, 240-296. Do not move the moon: the court shot depends on it.

**C2 (major) — The cloister is a full-width flat facade.** `shore-end-final.png` 296-640 x 56-296; `shore-end-albedo.png` same region.
In the reference the niche wall is a deep, dark timber cage (largest mass 19 % dark, its interior near-black) that occupies the right half and stops at the roof with sky above. In game it is a 345 px wide, 240 px tall evenly mid-grey wall (largest mass 46 % mid) with a ruler-straight roof, deck and base. Nothing overlaps it.
Change: drop the unlit wall field one ramp step (wet_stone 2 -> 1, lamplit_stone 2 -> 1) and keep step 2-3 only inside a 40 px radius of each lit niche; break the roofline with 3 missing-tile gaps (8-16 px) and the deck rail with one 24 px collapsed span; add 2 hanging items (rope + counterweight, a pennant tail) crossing the wall face.

**C3 (major) — Court framing: the right third is an empty wall where the reference has its second subject.** `court-end-final.png` 480-640 x 50-300; `z-court-forge.png`.
Reference right third: stair, mask wall, rack, anvil, forge (dominant warm, 2.8 % warm lit px centred at x 521). Game: a blank block wall with one niche and a 19x10 px forge mouth at 533-551, 276-285 (1.4 % warm lit px, centroid x 432 because the quay lamps outweigh the forge). The frame has one subject (Wheel + moon) and a blank.
Change: build the Smithy Under the Stair as the mood shot shows: a stair of 6-7 steps (16 px treads) rising left to right from about x 400 to the gate wall, the forge as a 64 px prop with a 28x28 px mouth, anvil 22 px, rack 48 px, 8 masks at 8 px. Until then at minimum make the forge mouth 28 px wide and 24 px tall and raise it 8 px off the floor.

**C4 (major) — The full-height foreground pier crosses the play area mid-walk.** `hx620-end-final.png` x 565-608, `hx900-end-final.png` x 202-245 (hero at 282), `hx1010-end-final.png` x 60-100; `z-walk-montage.png`.
At `CAM_COURT` this pier sits at x 0-40 and is the court's left frame (it is why corners/centre matches the reference at 0.39): keep that. But it is opaque from y 0 to 360 and 43 px wide, so on the way there it passes over the Wheel hub, the boat and, at camera ~611, stands 37 px from the hero.
Change: make it a broken pier: keep the top as a hanging mass down to y ~200 and a stump from y 316 down, open the hero band y 200-316 (or narrow that band to a 6 px rope/chain). This keeps roughly 60 % of its dark mass for the court frame and removes the occlusion.

**C5 (minor) — Bottom band is a flat slab; the rope and bollards do not read.** `court-end-final.png` and `shore-end-final.png` rows 332-360; `z-court-quay.png` vs `z-ref-quay.png`.
Rows 348-360 are one colour (mean luma 17.2 on every row), which reads as a letterbox strip (LOCK 5.5). Bollards and rope are luma 17 and the water behind them alternates between 17, 28 and 48-62 in horizontal dashes (row 340 sample), so each bollard is cut into pieces and the rope disappears wherever it crosses a dark dash; in the reference they are near-black against an even 35-45.
Change: lift the water behind the bollards by one mirror-water step between y 318 and 348 (see L2: the reflections do this for free), end the solid band at 6 px (y 354-360) with an irregular top edge (2-3 px bumps every 20-40 px), thicken the rope from 1 to 2 px.

### Value structure

**V1 (major) — The darks are only in the foreground strips; the architecture is one mid slab.** Both finals; `cmp-*-board.png` 8 px block panels.
Pixels at luma <= 20: 14.0 % / 13.2 % against 24.4 % / 19.9 % in the references. (compare.mjs's ink band reads 2.4 % / 0.8 % vs 20.6 % / 15.4 %, but that overstates it: the game's darkest mass sits at luma 17.2, just above the band's cut at 16, because D10 bans pure black.) Largest single-band mass is 46 % / 37 % mid against 19 % / 24 % dark. ALT_1's architecture is "big flat dark masses at the edges, one mid-value play plane"; here nearly everything behind the hero is the mid plane, and the only darks are the top fringe, bottom band and pier.
Change: raise the luma <= 20 share to 20-24 % from the world, not the frame: unlit architecture one ramp step down (C2), niche interiors to step 0, the gate wall above y 150 to wet_stone 1, water below y 330 to mirror_water 0-1.

**V2 (major) — Court backdrop out-values the play plane by too much.** `court-end-final.png` 40-480 x 40-250; `cmp-court-board.png` diff panel (orange = game brighter).
p95 156 vs 112 (+44), centre box luma 88 vs 67, light band 24.4 % vs 17.7 %. The snow peaks (mist 3-4, luma 157-202) and the three-ring moon halo (roughly 120-300 x 40-200) are the largest bright shape; the quay under the hero is luma ~60-65. The eye goes to the mountains.
Change: peaks one mist step darker everywhere (lit faces mist 3 -> 2, shadow faces mist 2 -> 1), keep mist 4 only on the top 6-8 px of each summit; shrink the moon halo from 3 rings to 2 and from ~90 px radius to ~60 px; then lift the quay top lip under the moon by one step (see L1).

**V3 (major) — The hero is not the darkest shape and the mask does not read (LOCK 6.4).** `court-end-final.png` 330-390 x 255-299, isolated by differencing against `hx1250-end-final.png` (same camera and tick, hero 120 px away; 1 083 changed px); `z-shore-npcs.png`.
In albedo the hero's pixels hold 206 px of hero ink (#0d0b14, #1a1626) and 8 bone px. In the final only 33 px of ink survive (#16141f); the rest of the cloak lands on #22242c (306 px, implement_iron 0, luma ~36), #2a3040, #121e33 and #1c2d4a, and 1 bone px is left. Median luma of the hero's pixels is 43 against 48 for the backdrop it covers: under one step, the rule asks for two. So the cause is light + snap lifting the ink by 1-2 steps, and a mask that is only 8 px to begin with.
Change: cap the light the hero's own cloak receives so it stays on hero_ink steps 0-1 (luma <= 24) after the snap; give the mask an emissive floor (~0.5) so bone step 3-4 survives; paint the mask at 12+ px in the idle pose; put the lift on a 1 px cool rim on the moon side instead of the whole body.

### Palette (LOCK 3)

**P1 (pass, keep)** — Zero non-hero pixels inside the soul-cyan exclusion and zero in the magenta zone in both finals (`measure.py`). Palette distance to the references is 0.017-0.018 mean with <= 1 % far. Frames are snapped (77-85 colours). Do not disturb this.

**P2 (major) — The court has almost no warm.** `court-end-final.png`; warm share of chromatic pixels 2.3 % (reference 7.0 %, ALT_1 4.4 %).
LOCK 4.2 asks for one dominant warm source where the action is; here warm is a 19 px mouth and one niche on the far right edge.
Change: follows C3; additionally give the forge light radius 160 -> 200 and let it reach the quay top between x 470 and 600 (now the floor stays neutral, see L1). Target warm share 5-7 %.

**P5 (minor) — LOCK 3.1's saturation rule is inverted between planes.** Both finals: mean OKLab chroma of the sky is 0.056 against 0.026 for the play wall and 0.035 for the quay; the rule wants the play layer most saturated and a 20 % drop per plane. (The 10 % cap on pixels past 60 % saturation reads 14.6 % / 16.0 % in HSV, but that is nearly all dark navy: 3.1 % / 2.0 % above luma 36, and compare.mjs's OKLab `saturated_pct` is 0.5-0.6 %. The references read 12.4 % / 12.1 % the same way, so the cap itself is not the problem.)
Change: this is mostly a play-layer deficit: the warm work in C2/C3/P2/L1 should take play-wall chroma to ~0.045; then pull night_indigo sky bands 2-3 about 15 % toward mist_silver so the sky lands at ~0.045 or under.

**P3 (minor) — Pure white on the waterfall foam.** `court-end-final.png`, 9 px at 617-632 x 292-296 are #ffffff (LOCK 3.5 reserves it for the hit flash and the clear light).
Change: foam to mist_silver 4 (#c4cad8) or pearl.

**P4 (minor) — Saturated blue stripe on the Shore pool.** `shore-end-final.png` 0-185 x 305-318: a mirror_water 4 band at full width reads as the most saturated shape in the lower left.
Change: one step down (#2a4266 -> #1c2d4a) and break it into 3-4 ripple dashes of 20-60 px.

### Light language (LOCK 4)

**L1 (major) — Light reaches the floor but never forms a shape on it.** `court-end-light.png` and `shore-end-light.png`, quay top y 296-302 (mean light-view luma per 40 px: shore 70-131, court 61-114; the lit niche wall reads 142-153).
The floor pools peak 20-30 below the wall they come from, and after the snap the lip shows a faint tint only. There is no slat pattern in front of the cloister (the reference's strongest read is the orange slat light on the walkway at 380-560 x 285-300) and no moon patch under the Wheel: the court profile for x 40-280 is 113, 100, 90, 89, 114, 102 with no peak. LOCK 4.4: shafts must land as a lit patch.
Change: raise the three bounce lights from intensity 0.8 to ~1.4 so each pool reaches the wall's level (about one ramp step on the lip) over ~70 px; add 4-5 slat shadows (4 px dark / 10 px lit) inside each pool from the gallery rail; add one moon patch on the court quay ~120 px wide centred under the Wheel hub, one step above the surrounding lip.

**L2 (major) — The hub's signature effect is missing: no Wheel or moon in the water, no spoke shadow.** `court-end-final.png` 40-480 x 304-350; `court-end-water.png`; compare `z-court-quay.png` with `z-ref-quay.png`.
The water reflects play-layer props only. The reference and ALT_1 both put the moon disc and the Wheel's lower arc directly under their sources, and LOCK 4.4 names the spoke shadow across the water as the hub's hero shadow.
Change: reflect FAR1 (Wheel + moon) into the strip at about 40 % strength, broken by the existing 1 px ripple rows: a moon disc ~16 px at x ~215, y ~325, and two spoke shadows as 6-8 px wide mirror_water 0 bands running from the waterline toward the bottom edge.

**L3 (major) — The cloister shadow is a bay-sized rectangle, not a shape.** `shore-end-light.png` 398-492 x 190-296; `z-shore-wall.png`.
The two shadow-casting warm lights leave the whole middle bay unlit with hard vertical seams at x ~398 and ~492, so the wall reads as two orange panels and one grey one (close to the screen-space seam LOCK 4.7 forbids). Lit niches inside the dark bay light nothing around them.
Change: add a third warm fill mid-bay (about tile 30.3, 27.2, same radius, no shadow) or drop `castsShadow` on one of the two; the result to check for is post shadows 6-10 px wide fanning across the wall, never a full 94 px bay, and light-view luma in the middle bay of at least 120 (now 76-92 at 400-460 x 250-290).

**L4 (minor) — Stray light wedges.** `shore-end-light.png` 585-640 x 205-222 (a hard diagonal streak ending on nothing) and `court-end-light.png` 490-640 x 130-300 (a hard diagonal split across the gate wall with a second wedge at the forge floor).
Change: either give each a painted cause (a roof gap for the streak; the roof slab edge drawn where the shadow starts) or soften by lowering the moon pool at tile 80.5 from intensity 1.0 to 0.6.

**L5 (minor) — Two reflections are at source value (LOCK 4.8).** `court-end-final.png`: forge peak luma 223 above and 223 below the waterline (520-565); boat lantern 246 above and 246 below (222-236). The hero's cyan and the quay lamps already drop a step in the water (#7ff6ff 31 px above / 10 below, #2fd3e0 3 above / 17 below; lamp 246 -> 223): that is right.
Change: bring the forge and boat-lantern reflections one ramp step down like the others, and a further step below y 340.

**L6 (pass)** — Every warm emitter is painted and lights its surroundings (niches 40 px, stands 64 px, forge, gate lamp, boat lantern, Wen's crown); forge flicker, waterfall and boat lantern move; prop reflections sit directly under their sources with ripple rings.

### Parallax planes (LOCK 5)

**D1 (major) — Far planes are as hard and as contrasty as the play layer.** `court-end-final.png` 40-480 x 40-250.
The Wheel (FAR1, 0.25) is drawn in the same dark iron/stone values as the mid fortress (0.5) and darker than most of the play wall, with no fog; rule 5.2 asks for 45-70 % fog on far silhouettes and "lighter and less saturated with distance". The reference Wheel dissolves into mist in its lower third.
Change: fog the Wheel toward mist_silver 1-2 over its lower 40 % (two flat steps, Bayer band of 8 px between them), and put a horizontal mist bank 16-24 px tall across the waterline from x 40 to 480.

**D2 (minor) — Wheel scale.** `court-end-final.png`: rim spans x ~52-312, about 260 px, against ~185 px in the mood shot. With the 43 px pillar it fills 45 % of the frame width and crowds the moon.
Change: 220 px diameter, hub moved 16 px left so the moon sits in one open sector.

**D3 (pass)** — Scroll rates measured right (0.26 at FAR1); floor is a strict side-view line with no top face; foreground total 13-14 % is inside the 8-15 % budget (but see C4, C5 for how it is spent).

### Piece-level exactness

**X1 (major) — Missing set pieces and people.** `court-end-final.png`, `court-end-albedo.png`.
Absent against S1-ford-wheelcourt / S3-hub / S5: the stair, forge body (S3 #4, 64 px), anvil (#5), rack with pole (#6), mask wall, Kaal (S5 #4), and Tsel (S5 #3; the boat at 218-286 x 280-296 is empty). `struct.js:204` says so itself ("Kaal's smithy lies beyond this slice"); the hub hooks place only Bo, Yid and Wen. The rope lift (S3 #7) is two bare lines at 250-290 x 112-250 in the shore frame with no pulley or platform.
Change: paint them at the sizes in S3-hub.crops.txt's map (forge 64, anvil 22, rack 48, lift 48 with a 10 px pulley block) and DESIGN_LOCK's NPC sizes.

**X2 (major) — Lamp niche vs S2-hub #9.** `z-shore-wall.png`.
Game niche: a ~14x16 px arched hole on a flat wall at 28 px pitch, with a 7 px orange disc and a cross highlight for the lamp. Crop: a 32x32 cell, 16x22 arch with a 2 px carved surround and sill, a brass lamp (bowl + stem, 6x7 px) with a 2 px flame, and a warm gradient inside the recess.
Change: arch to 16x22 with a 2 px lamplit_stone 3 surround and a 2 px sill; replace the disc with the brass lamp (butter_lamp 1-2 body, 1x2 px flame at step 4); interior back wall 3 steps (lamp 0-1-2) falling off from the flame.

**X3 (major) — Quay stone vs S2-hub #1/#3.** `z-court-quay.png`.
The walkway lip is one 6 px band with vertical joints every 22-40 px and a ruler-straight top and bottom edge for 600 px (LOCK 1.3: micro-detail breaks every horizontal edge). The crop has irregular stones in 2-3 courses, a moss lip and roots or drips hanging 4-10 px below.
Change: two courses (6 px + 8 px) with staggered joints, 1 px chips on the top edge every 12-30 px, a moss lip of 2-3 px in 6-8 patches per screen, and drips/roots of 4-10 px under the edge every 40-80 px.

**X4 (major) — Waterfall reads as a stone column.** `court-end-final.png` 608-628 x 50-296; `z-court-forge.png`.
A 20 px wide two-tone flat bar with straight edges and ~10 short highlight ticks. Reference: translucent, tapered, three values, a mist burst at the foot.
Change: ragged edges (1-2 px in/out every 6-10 px), three mist steps in vertical streaks 2-3 px wide, a 28x10 px foam/mist cluster at the foot (no #ffffff, P3), and a cool point light of radius ~60 there.

**X5 (minor) — Wall stains are soft blobs.** `court-end-albedo.png` 495-560 x 150-250 and 545-600 x 160-290; `shore-end-albedo.png` on the cloister wall.
Large rounded dark patches (40-90 px) on the gate and cloister walls read as painterly smudges, and after lighting their edges pick up Bayer fringes (speckled area 8.7 % in the shore frame).
Change: cap stains at 12-20 px, follow block joints, one ramp step only; use S2-hub #6 (cracks, moss fringe, vertical water streaks 1-2 px wide) instead.

**X6 (minor) — Pennants are half size.** Both finals; flags are ~4x6 px. S3-hub #3 at 96 px string length gives ~9x13 px with ragged hems; the mood shots show 10x12.
Change: 7x10 px with a 2-3 px ragged hem and a 3x3 invented mark; keep the maroon / slate alternation.

**X7 (pass)** — Yid (arched bronze frame, dark glass, the hero's cyan reflection inside) matches S5 #1 as accepted in INDEX.md; Bo and Wen match S5 #2 and #5 in silhouette and colour and Wen is ~30 px; the reed boat matches S3 #9 at ~68 px with its lantern.

## Verdict

Not at the reference bar yet: 5.3 / 10. The hub is on-palette, deterministic-clean and recognisable, with real emitters and reflections. The three changes that move it most: (1) put darks into the architecture, not just the frame (V1, C1, C2) so each framing is dark masses around lit pools; (2) land light on the floor and put the Wheel, moon and spoke shadow in the water (L1, L2); (3) build the smithy corner and its people so the court has its warm second subject (C3, X1, P2).
