# Round 6: strict style critic for the Ford of Lamps hub and the day-49 Hub of the Wheel

I am a critic and did not touch any game files. Coordinates are 640x360 game px, and the captures are stored at 1x.
Scratch and evidence are in `out/review-r6/style-hub-finale/`.

## Captures

| File | What |
|---|---|
| `shore-end-{final,albedo,light,emissive}.png` | `scene=hub&x=328&nohud=1&save=0`, wait 60, cam 37.8,184 (the CAM_SHORE framing, vs S1-ford-shore_game) |
| `court-end-{final,albedo,light,emissive}.png` | `scene=hub&x=1130`, cam 768,184 = CAM_COURT (vs S1-ford-wheelcourt_game) |
| `wheel-end-*.png` | `scene=room&day=49&god=1`, wait 90, hero at spawn x 95 (Knot P1: rooster, snake, pig) |
| `wheelc-{mid,p2,p3}-{final,albedo,light}.png` | same room with `x=310` so the hero stands in the beam like the reference (`mid`), then `boss-phase 2` / `3` |
| `cmp-{shore,court,wheel}-board.png` (+ `.json`, split panels) | `tools/review/compare.mjs` against the three `_game.png` references |
| `z-shore-wall.png`, `z-shore-left.png`, `z-court-smithy.png`, `z-court-quay.png`, `z-court-water.png`, `z-wheel-top.png`, `z-wheel-mid.png`, `z-wheel-floor.png`, `z-lightviews.png` | zoomed crops, game on the left and reference on the right (`crop.py`) |
| `measure.py` | reserved colours, luma <= 20 share, warm-lit share |

## Numbers (game / reference; R4 values in brackets)

| | Shore / S1-ford-shore | Court / S1-ford-wheelcourt | Wheel / S1-hub-of-the-wheel |
|---|---|---|---|
| luma p5 / p50 / p95 | 13 / 36 / **75** [17/42/112] vs 5 / 40 / 116 | 17 / 47 / 112 [17/48/156] vs 6 / 41 / 112 | 10 / 33 / 112 vs 7 / 27 / 127 |
| light + bright bands | **12.0 %** [17.0] vs 26.7 % | 28.8 % [30.0] vs 22.2 % | 14.3 % vs 14.5 % (bright 2.1 vs 7.3) |
| pixels luma <= 20 (measure.py) | **26.1 %** [14.0] vs 24.4 % | **10.3 %** [13.2] vs 19.9 % | 25.4 % |
| largest single-band mass | 37 % mid [46 mid] vs 19 % dark | 38 % mid [37 mid] vs 24 % dark | 15 % ink (under-floor void) vs 16 % dark |
| filled blocks | 76 % [78] vs 92 % | 71 % [70] vs 88 % | 66 % vs 79 % |
| corners / centre | **0.76** [0.64] vs 0.53 | **0.49** [0.39] vs 0.39 | 0.46 vs 0.24 |
| brightest 40 px cell | 200,160 luma **86** (Wheel rim + moon) vs 440,40 luma 182 | 200,80 luma 180 (moon) [215] vs 160,120 | 320,240 luma 123 (beam foot) vs 280,120 |
| value corr 8 px / 40 px | 0.11 / 0.15 [0.12/0.17] | 0.41 / 0.60 [0.44/0.61] | 0.60 / 0.77 |
| warm share of chromatic | 11.1 % [11.6] vs 12.1 % | **10.1 %** [2.3] vs 7.0 % | 55.7 % vs 85.1 % |
| warm-lit px (r > b+25, luma > 50) | 3.4 % [5.8] | 6.5 % [1.4] | 6.8 % |
| palette a->b mean / far | 0.017 / 0.4 % | 0.016 / 0.6 % | 0.015 / 2.4 % |
| speckled area | 5.8 % vs 32 % | 8.2 % vs 19.6 % | 4.3 % vs 13.2 % |
| `#ffffff` px | 0 | 0 [9] | **27** (310-336, 194: beam lintel) |
| soul-cyan outside the hero | 4 (inside Yid: the hero's reflection, allowed) | 0 | 0 |

## Scores (1-10, strict; the bar is the mood shots and Emberwick)

| Dimension | Ford of Lamps (R4) | Hub of the Wheel | One line |
|---|---|---|---|
| Composition | 6 (5) | 6 | The court gained its second subject (the smithy). The shore is still a different picture (corr 0.11). The arena's stage layout matches (corr 0.77), but its signature shapes are wrong |
| Value structure | 5 (5) | 5 | The shore now has its darks but has lost its lights (p95 75). The court lost its darks (luma <= 20 at 10 %). The arena's top half is a flat maroon field and its bottom 30 % is a void |
| Palette discipline (LOCK 3) | 7.5 (7) | 6 | Hub: warm is fixed, the white foam is fixed, and cyan and magenta are clean. Arena: 27 `#ffffff` px, cool blue-grey fingers, saturated vermilion door strips |
| Light language (LOCK 4) | 5.5 (5) | 3 | The forge falloff is real, and spoke shadows now cross the water. The slats miss the walkway, and stray wedges are still there. The arena's beam is painted geometry, its light view is nearly flat, and the doors light nothing |
| Parallax (LOCK 5) | 6 (6) | 4 | The broken pier fixed the walk occlusion. The Wheel is still crisp and lit. The arena has no plane separation at all |
| Piece exactness | 6 (4) | 3 | Smithy, Kaal, Tsel and the lift now exist. Yid, the waterfall and the quay lip are still under their crops. The arena misses fingers, spokes, the lamp row, lit dioramas and the floor's front face |
| **Overall** | **6.0 (5.3)** | **4.5** | |

## What improved since round 4

- **C3, X1, P2 fixed.** The court has its warm second subject: the forge (falloff on the brick, see `z-lightviews.png` middle), the anvil, a 6-step stair at 400-460, 8 masks, a rack, Kaal at 505-540 x 238-296 and Tsel in the boat. The warm share rose from 2.3 % to 10.1 % and warm-lit px from 1.4 % to 6.5 %.
- **V2 fixed.** Court p95 fell from 156 to 112, exactly the reference's. The peaks are a step darker.
- **C4 fixed.** The pier is broken, and the hero band is open.
- **L2 partly fixed.** Two spoke shadows run as dark diagonals through the court water (`z-court-quay.png` 30-60 and 180-200 x 310-350). A moon glint now sits at 175-185 x 318-322, but it is about 8 px and broken. The reference reads a 16 px disc.
- **P3 fixed.** No `#ffffff` in either hub frame.
- **X2 partly fixed.** The niches are arched 16x22 recesses with a sill and a lamp dish (`z-shore-wall.png`).
- **C5 fixed.** The bollards and the rope read against lifted water.
- **D2 fixed.** The Wheel has 6 spokes at about 220 px (D10).

## What regressed

- **Shore lost its highlight structure.** p95 went from 112 to 75, light + bright from 17 % to 12 % (the reference has 26.7 %), and the brightest cell is only luma 86. The frame now has no place for the eye to land. Corners / centre got worse (0.64 to 0.76) because the centre went dark rather than the corners. Unlit-wall darkening (V1) was done without lifting the pools.
- **Court lost its darks.** Luma <= 20 fell from 13.2 % to 10.3 % (the reference has 19.9 %), and corners / centre went from 0.39 to 0.49. The bottom-right corner box is luma 49, against 31 in the reference: the forge wash and the bright waterfall fill the frame's corner.

## Findings: the Ford of Lamps

### H1 (major): the shore has no focal light pool and no warm walkway
`shore-end-final.png` 300-640 x 170-300, `z-shore-wall.png`, `cmp-shore-board.png` (diff panel: game is blue, meaning darker, across the whole cloister).
In the reference, the lit niches glow pale butter-yellow (luma 180+) and throw orange slat bands across the walkway at 380-560 x 285-300. In the game, the 7 lit niches hold small vermilion flames (about 3x4 px, hue near `#e04020`) whose glow dies inside the recess. The walkway at y 296-303 measures 89-132 in the light view, flat across the frame. The slat stripes do exist in the light buffer, but they fall at y 300-345 on the water and the foreground (`z-lightviews.png`, left panel), not on the walk line, so the final shows no slats at all.
Change:
- Flame core to butter_lamp 4 (pale yellow), 1x2 px, with emissive about 1.0. Put a 2-step warm ramp on the recess back (radius 10 px).
- Raise each lit niche light from its current value so the light view at the niche mouth reaches about 150. Target shore p95 at 105-115.
- Move the slat pattern's y range to the walkway top, 4 px dark / 10 px lit bands over x 330-600 and y 294-304, so 5-6 warm slats show on the quay lip.

### H2 (major): shore composition is still a different picture (C1 not landed)
`shore-end-final.png` 0-300 x 150-310, `z-shore-left.png`. Corr 0.11 / 0.15 (round 4: 0.12 / 0.17).
The left half is a flat lilac-grey ruin, a pale arch and grey slab steps, at luma 40-60 with almost no drawing (filled 76 % vs 92 %). It has no dark left frame: the left 40 px column is mid-grey below y 150. Yid is a 40 px arched doorway with a cyan glint. The reference's Yid is a full-height (about 90 px at 1x, 64 px by the D10 spec) bronze-framed standing mirror, the second subject of the shot.
Change:
- Show the broken pier's lower stump at the shore framing as well: a 30-40 px wide near-black mass at x 0-40, y 200-360. The hero never walks there at this framing.
- Repaint Yid at 64 px tall: a rectangular bronze frame (3 px, 2-step bronze plus 1 px highlight), cloud-scroll feet on a 6 px plinth, and dark glass on hero_ink 0-1 holding the cyan reflection (S5 #1).
- Drop the ruin wall at 100-300 x 180-290 one mist step and give it 2-3 stone courses of detail (1 detail per 12 px, LOCK 1.2).

### H3 (major): the court corners are too bright, and the moon is still the focal point
`court-end-final.png`: bottom-right corner box luma 49 (reference 31); brightest cell is the moon at 200,80 (luma 180); the top-5 % centroid at 361,166 sits on the masks and the waterfall.
Change:
- Paint the waterfall's body on mist 1-2 with a 1 px mist 3 streak. Now it is a pale near-white bar at 608-628 x 40-296. Restrict the light vertical to at most 2 px.
- Add a 24-32 px near-black hanging chain or eave in the top-right corner, from x 590 and y 0-90 (the reference hangs a chain there).
- Drop the moon disc's face one mist step (it is still the brightest non-emissive shape in frame) so the forge mouth (about 560,280) becomes the brightest cell.
- Lower the bottom-right water reflection of the forge by one step (round 4's L5, still open: the forge reflection is near source value).

### H4 (major): the masks on the smithy wall out-value the hero's mask (LOCK 6.4)
`z-court-smithy.png`, eight masks at 515-560 x 205-235: bone-white ovals at luma about 200, unlit by the forge geometry. They are the brightest non-emissive shapes near the hero's path. The reference masks are mid-value brown-bone, luma about 90-110, lit warm from below.
Change: masks to bone 2 (lit side) and bone 1 (shadow side), with a 1 px dark eye and mouth so each reads as a carved face (S1-ford-wheelcourt). Hang them at 8-10 px in two staggered rows, not a grid.

### H5 (major): the smithy wall's light is drawn as hard tonal quads
`court-end-final.png` 470-600 x 120-290 and `z-court-smithy.png`: the gate wall has large flat ochre rectangles at two or three brightness levels with straight vertical and horizontal edges (for example around 600,200 and 470,150). These look like painted panels rather than distance falloff. In the light view (`z-lightviews.png` middle) the forge falloff is smooth, so the blocks come from albedo stains or block-tint fills.
Change: cap per-block tint variation at one ramp step and at most 16x8 px per stone. Let the forge falloff alone make the gradient (round 4's X5, still open on this wall).

### H6 (minor): stray light wedges remain on the shore (L4 still open)
`shore-end-light.png` 520-640 x 130-220: a hard diagonal wedge with no painted cause. Beneath it, the upper storey sits inside a black-edged polygon of shadow with a ruler-straight lower edge at y about 190.
Change: give the wedge a cause (a roof gap) or drop that moon pool's intensity from 1.0 to 0.6. Soften the cloister's upper shadow edge with a 6-8 px stepped penumbra.

### H7 (minor): the quay lip is still one straight band (X3 partly)
`z-court-quay.png`: two courses of stone now, but the top edge is ruler-straight for 640 px, with no moss lip and no drips or roots.
Change: 1 px chips every 12-30 px, 6-8 moss patches of 2-3 px per screen, and drips of 4-10 px under the lip every 40-80 px (LOCK 1.3).

### H8 (minor): the moon reflection is too small
`z-court-water.png` 175-185 x 318-322: about 8 px, broken into 2-3 dashes.
Change: a 14-16 px disc on mist 2-3 at 40 % strength, centred under the moon at x about 215, broken by ripple rows as now.

### H9 (minor): the Wheel is still crisp and lit at the shore (D1 partial)
`shore-end-final.png` 230-330 x 40-210: the Wheel's rim reads mid-light grey with hard dark edges. With the moon behind it, it is the brightest cell of the shore frame.
Change: fog the Wheel 1 more mist step at the shore's plane offset, or let the shore framing see only the top of the rim behind the roof.

## Findings: the Hub of the Wheel (day 49)

### W1 (blocker): the stone fingers read as hanging blue pipes
`z-wheel-top.png` 40-160 and 330-420 x 0-75 (half-scale crop): 8 vertical slabs about 16 px wide and 65-75 px tall in cool blue-grey with 1 px highlights. They have no knuckles, no nails and no rim block under them, and they hang free in front of a maroon wall. The reference (and S3-wheel #7) shows two hands whose fingertips curl over the top rim bar, with knuckle segments, and which are dark and fogged.
Change:
- Paint each finger as 3 phalanx segments (lengths 20/16/12 px) with 2 px knuckle creases and a nail cap. Curl the last segment over a 12 px rim bar spanning x 40-600 at y 40-52.
- Use 4 fingers per hand plus a thumb stub, in the room's stone ramp (warm grey, not blue). Fog them about 50 % toward the back wall (they are the far plane, LOCK 5.2).
- Spread is about 150 px per hand, centred at x 180 and x 460.

### W2 (major): the vermilion spokes, the arena's signature, are missing
`wheelc-mid-final.png` 0-640 x 0-110, `z-wheel-top.png`: only a 70 px red fan behind the snake at 250-370 x 70-110 is visible. The rest of the back wall is a flat maroon field (the largest flat area of the frame, with filled blocks of 66 % vs 79 %).
Change: 6 spokes (D10) about 14 px wide on vermilion 1-2, radiating from the hub behind the beam at (320, 120) out to the frame's top edge and sides. Lay them over a dark lacquer back wall (not maroon mid-value). Corners / centre should come down from 0.46 toward 0.25-0.30.

### W3 (major): the butter-lamp row and the lit dioramas are absent
`z-wheel-mid.png`: 12 gold-rimmed arches with flat two-tone interiors (dark navy over maroon) and 8-10 px grey silhouette dioramas. No lamps, and only sparks at about 1 px. The reference has a lamp on every pier (about 24 butter lamps at 4x8 px with a 2 px flame) and dioramas lit warm from inside. Bright band is 2.1 % vs 7.3 % here.
Change:
- A butter lamp (S3-wheel #4 at game size, 8 px) on the ledge between each arch, at y about 108, each a real point light with radius 24 and intensity 0.6.
- Alcove interiors as a 3-step warm gradient.
- Dioramas at 14-18 px in clay ochre with 2-3 shade steps (S3-wheel #6 lit).

### W4 (major): the beam is painted geometry and lights nothing; the doors spill no pools
`z-wheel-mid.png` 280-420 x 100-300, and `wheelc-mid-light.png` (third panel of `z-lightviews.png`).
The beam is a stack of flat translucent trapezoids with hard straight edges, plus a pale blue-white bar at 310-336 x 194-200 that carries 27 `#ffffff` px (LOCK 3.5). The light view is nearly uniform grey above the floor: the beam lights (0.9 and 1.0 at `hub_of_the_wheel.js:35-36`) and the door lights (0.35, radius 64, lines 37-40) leave no visible shape. Each door shows a hard three-band fill (dark, brown, a saturated vermilion strip at the floor) rather than an amber pool spilling onto the floor.
Change:
- Beam edges as a 6-8 px ordered-Bayer falloff band (LOCK 1.5), with no `#ffffff` (top it at mist 4 `#c4cad8`). Remove the bright lintel bar.
- A lit floor patch about 90 px wide under the beam at the floor line (LOCK 4.4).
- Door lights from 0.35 to about 0.8 so each casts a 40-60 px amber pool on the floor in front of it. Repaint the door interior as a 3-step amber gradient with no saturated vermilion strip.
- The two rim-lamp fills (0.35) should become the 24 small lamps from W3.

### W5 (major): the floor is a gold line over a near-black void
`z-wheel-floor.png`: the floor is a 1 px gold line at y 296. Below it is a band about 60 px tall of near-black (luma 10) with faint 1 px verticals, which reads as a letterbox (LOCK 5.5) and is the largest mass in the frame (15 % ink). The reference shows the disc as an edge-on band: a 12-16 px front face with gold inlay, riveted panels, side steps at both ends, then the underside.
Change:
- A 14 px front face on the room's stone/lacquer ramp, with a 2 px gold inlay line and studs every 32 px.
- Side steps of 3 treads at each end (x 0-48 and 592-640).
- Underside below that on step 0-1 with 1 px rib lines every 24 px.
- Take the bottom dark band to at most 15 % of the frame (5.3).

### W6 (minor): the boss's magenta covers the whole ring at P2 (LOCK 2.4 / 3.4)
`wheelc-p2-final.png` 265-420 x 110-290: a 1 px magenta outline runs round the whole ring, and a magenta line is drawn from the ceiling to the floor. This may be a wind-up frame; if so, keep the rim to the attacking parts (beak and jaws, S7-knot deviation note).
Change: refer to the boss critic. Outside of wind-ups, no magenta.

### W7 (minor): there is no plane separation
`wheelc-mid-final.png`: the fingers, the spoke fan, the alcove row and the play wall are all equally crisp, and the camera is fixed (the 640 px room), so depth must come from fog and value.
Change: fingers and spokes at FAR (45-70 % fog, LOCK 5.2), alcove row at MID (about 20 %), and the side pillars x 0-24 / 616-640 as near-black foreground.

## Verdict

**The Ford of Lamps is 6.0 / 10, up from 5.3.** The court now holds its two subjects and its warm/cool split, with the right p95 and warm share. The shore went the other way: it was darkened without lighting, it has no focal pool, and it is still a different composition from S1-ford-shore. The top three changes are H1 (butter-yellow niche glows and slats on the walkway), H2 (the left frame and a full-height Yid) and H3 / H4 (calm the waterfall, moon and masks so the forge is the court's brightest place).

**The Hub of the Wheel is 4.5 / 10.** The stage layout matches the reference (40 px value correlation 0.77). Every signature is missing or wrong: fingers that read as pipes, no spokes, no lamp row, a painted beam that lights nothing with `#ffffff` in it, and a void instead of the disc's front face. The top three changes are W1 / W2 (fingers on a rim bar, 6 vermilion spokes over a dark lacquer wall), W4 (the beam and the doors as real light with floor pools) and W5 (the disc's edge-on front face).
