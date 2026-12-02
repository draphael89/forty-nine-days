# Round 4 style review: The Hungry Lanterns (Lantern Street, Ash Stair, Incense Garden)

Critic: strict style / lead environment artist. No game files were edited.
Scratch, captures and compare boards: `out/review-r4/style-preta/` (boards in `cmp/`).
All regions are `x,y,w,h` in 640x360 frame pixels. Luma is Rec.601, 0..255.

## Verdict

Lantern Street is a real, readable, on-palette pixel scene and it is clearly past programmer art: clean
lantern rings, good niche walls, a sound warm-near / cool-far split, and a calm far plane that fixes the
master's speckle. It is **not yet at the master's bar**. Three structural gaps hold it at about 6/10:

1. **The light never lands on the ground.** The boardwalk under the hero sits at luma 29-30 against 63
   (master) and 77 (S1). The hero stands dark-on-dark and there is no slat-shadow hero shape on the west screen.
2. **A plane is missing.** Between the play-layer stalls and the far teal silhouettes there is nothing, so
   the gaps between stalls open straight onto flat teal. The master fills that zone with dim mid-plane
   shelving, and its catenaries cross the upper sky; ours hang low between the poles.
3. **About 20 % of the frame is dead ink** (budget 8-15 %): a 60 px black band under the floor in which the
   foreground pots are black on black.

Plus two hard rule breaches that are cheap to fix: the street grates paint **exact soul-cyan `#7ff6ff`** and
**pure white `#ffffff`** (rules 3.2 and 3.5).

Ash Stair and Incense Garden reuse the kit correctly but are thinner (filled 58 % and 60 % against 73 % for
Lantern Street) and carry larger black masses.

## Captures

| File (in `out/review-r4/style-preta/`) | What |
|---|---|
| `ls-west-{final,albedo,light,lit,emissive,fog}.png` | Lantern Street, camera x 0 (the master's framing), hero at x 50 |
| `ls-hero270-{final,albedo,light}.png` | same camera, hero at x 264 (the master's hero position) |
| `ls-east-{...}.png` | Lantern Street, camera x 640 (the S1 framing) |
| `ls-mid-*.png` | camera x 352 |
| `ash_stair-{start,mid,low}-*.png` | Ash Stair at camera (0,0), (92,52), (128,120) |
| `incense_garden-start-*.png` | Incense Garden (one screen) |
| `cmp/west-vs-master`, `east-vs-s1`, `ash-vs-master`, `garden-vs-mirage`, `garden-vs-master`, `west-vs-craneyard` | compare.mjs boards + JSON |
| `z-*.png`, `pieces-*.png`, `sheet-*.png` | 3-5x zooms, piece crops beside S2/S3, view sheets |

Note: `kill-all` triggers the next wave, so the "clean" shots still hold 3-4 enemies. The 58 magenta pixels in
`ls-west-final` are a moth wind-up at (290,115), not environment.

## Numbers (compare.mjs)

| | west | master | east | S1 | ash start | garden | craneyard |
|---|---|---|---|---|---|---|---|
| luma p5 / p50 / p95 | 12 / 36 / 114 | 0 / 38 / 104 | 12 / 36 / 103 | 2 / 43 / 107 | 12 / 54 / 103 | 12 / 47 / 123 | 33 / 62 / 148 |
| bands ink / dark / mid / light / bright | 22.5 / 26 / 22 / 25 / 3.9 | 15 / 29 / 34.5 / 18 / 3.1 | 21 / 26 / 24 / 25 / 3.4 | 17 / 24 / 32 / 24.5 / 2.4 | 27.5 / 13 / 22 / 35 / 3.4 | 25 / 19 / 20 / 30.5 / 5.3 | 0 / 25 / 27 / 28 / 19 |
| filled % | 72.6 | 92.3 | 74.4 | 90.7 | 57.6 | 60.2 | 84.7 |
| foreground ink % | 20.2 | 13.4 | 19.5 | 16.7 | 26.9 | 23.3 | 0 |
| edge % | 33 | 58 (noisy) | 36.5 | 62 (noisy) | 26 | 24 | 38 |
| speckled area % | 7.4 | 30 | 9.3 | 31 | 7.2 | 4.7 | 6 |
| saturated % (OKLab C > 0.1) | 2.1 | 4.9 | 2.1 | 1.9 | 1.4 | 0.8 | 0.2 |
| warm share of chromatic | 99.5 | 77 | 99 | 77 | 99 | 98 | 99.8 |
| value corr 8 px / 40 px vs ref | 0.46 / 0.68 | | 0.40 / 0.52 | | 0.35 / 0.47 | 0.58 / 0.72 (mirage) | |

Reading: key and highlight range match the references (p50 and p95 within 10). The difference is the
**mid band**: 22 % against 34.5 % (master) and 32 % (S1), with the missing share sitting in ink. The frame is
dark masses plus light teal sky with too little in between, which is exactly the missing mid plane and the
unlit floor. Texture is at Emberwick's level (edge 33 vs 38, speckle 7 vs 6); do **not** chase the master's
58 % / 30 %, LOCK says that is AI noise. Saturation budget (rule 3.1) is fine.

Floor rows, mean luma per 8 px row band:

| y | west | master | east | S1 |
|---|---|---|---|---|
| 280 | 49 | 53 | 51 | 59 |
| 288 | 29 | 63 | 29 | 77 |
| 296 | 28 | 44 | 33 | 59 |
| 304 | 21 | 24 | 22 | 21 |
| 312-360 | 12-17 | 11-16 | 12-17 | 3-5 |

## Scores (strict; 10 = the master with LOCK's flaws corrected)

| Dimension | Lantern Street W | Lantern Street E | Ash Stair | Incense Garden |
|---|---|---|---|---|
| Composition | 6.5 | 7 | 5 | 6 |
| Density | 5.5 | 6 | 4.5 | 4.5 |
| Value structure | 6 | 6 | 4.5 | 5.5 |
| Palette discipline | 7 | 7 | 7 | 7 |
| Light language | 6 | 6.5 | 5.5 | 6 |
| Parallax / fog | 5.5 | 5.5 | 5.5 | 5.5 |
| Pieces vs S2 / S3 | 6.5 | 6.5 | 6 | 5.5 |
| **Overall** | **6.1** | **6.4** | **5.4** | **5.7** |

## Findings

### BLOCKER / rule breaches

**B1. The grates paint exact soul-cyan and pure white.** (rules 3.2, 3.5)
Evidence: `z-grates.png`; `ls-west-final` 513,15 to 553,15 (12 px `#7ff6ff`) and 512,2,52,11 (186 px `#ffffff`);
`ls-east-final` 160,3,72,13 (30 px `#7ff6ff`, 513 px `#ffffff` in 160,0,92,13); `incense_garden-start-final`
346,3,66,13 (54 px `#7ff6ff`, 489 px `#ffffff`); `ash_stair-start-final` 588,23 to 639,23 (15 px cyan).
The cyan is a 1 px underline on each grate cell, the white is the opening itself. Neither reference contains
a single `#ffffff` pixel (max channel sum 599 / 613). The grate is also the brightest thing in every frame
(brightest cell: west 480,40; east 160,0), out-valuing the hero's mask (rule 6.4).
Fix: grate openings step down to `#9fb3ab` with a `#c9d3cc`-class top step at most (no `#ffffff`); replace the
cyan underline with `#6b827f` or `#9fb3ab`. Add a check to `tools/check.mjs`: in a room frame with the hero
masked, zero pixels within 35 degrees of soul-cyan at chroma > 0.06, zero `#ffffff`.

### MAJOR

**M1. Warm light does not land on the walk surface; the hero is dark on dark.** (rules 4.1, 4.2, 4.4, 4.6, 6.4)
Evidence: `ls-hero270-final` hero box 262,254,16,28: hero p50 luma 27.6, surround p50 32.7, floor under the
feet (240,282,60,8) 30. Master floor at the hero (200,284,140,16) 66. `ls-west-light.png`: the stall backs
are warm, the row y 280-300 is dark teal, i.e. the lantern lights sit above and behind the boards and the
board front face gets almost nothing. The heart-light shows as a faint teal smudge at (55,262) in the light
view and lifts nothing in final.
The references get their bright floor from a visible top face, which rule 5.1 forbids, so do not copy that.
Fix, sized:
- Board front face (y 280-296, 16 px): raise its light response so that inside a lantern pool it reaches
  luma 55-65 (ramp `#6a4528` to `#946a42`, with `#a8643a` at the lip), falling to 30 between pools. Three
  pools per screen, 90-120 px wide, the strongest one where combat starts (x 230-330 west).
- 2 px lit lip on the board top edge at ramp step 4 inside pools (allowed by 5.1).
- Heart-light: must lift the floor by at least 2 palette steps over a 40-72 px radius (rule 4.6). Now: no measurable lift (30 under the feet against a 29 row mean).
- Cool rim on the hero where it stands in front of a dark stall counter (1 px `#455a5b` on the far side), or
  lift the counter front (0,250,195,30) one step. Target: 2 value steps between cloak and backdrop everywhere
  on the boardwalk.
- West screen needs its cast-shadow hero shape (rule 4.4): the big stall's swinging lantern should throw the
  post / shelf shadows as hard bands down the counter front and across the board face (the master's slat
  shadows, moved onto vertical faces). Right now the only readable cast shape in the room is the east shaft.

**M2. No mid plane; stall gaps open onto flat teal.** (rules 5.2, 1.2)
Evidence: `ls-west-final` 270,180,65,100 and 415,180,80,100; `ls-east-final` 60,150,140,130 (a 140 px wide
flat teal field behind the shaft); mid band 22 % vs 34.5 %; filled 73 % vs 92 %. Room file places only
`far0`, `far1`, `far2` pieces; nothing scrolls at 0.5. In the master the same zone (330,190,180,90) is dim
soot-brown shelving and stalls at about half the play layer's contrast.
Fix: add a `mid` plane (scroll 0.5, fog about 20 %) in the soot ramp (`#2b211d` / `#3d2f28` / `#524036`, no
emissive above 2 px lamp dots): shuttered stalls, skull-shelf racks and posts, 48-90 px tall, bases at the
floor line, covering about 60 % of each screen's width with 2-3 gaps per screen that still show the far haze.
Target mid band 30 % +/- 3, filled >= 82 %.

**M3. Far plane: three near-identical teal steps, conifer-shaped skull stacks, blank hall fronts.** (rules 5.2, 1.2, 1.4)
Evidence: `ls-west-final` skull stacks 205,30,45,110 / 385,10,50,150 / 540,30,45,130: every skull the same
radius (5-6 px) in a regular lattice with a symmetric tapered outline; they read as fir trees. Hall fronts
290,150,135,130 and 0,150,130,60 are flat `#22242c` / `#1a2326` with posts every 24 px or so. far1 and far2
share the same two or three teal values, so the stack, pagoda and hall separate by outline only. Upper sky
130,30,370,70 has edge density 22 % (the haze swirl shapes help, keep them).
Fix:
- Skull stacks: irregular slumped mound silhouette (asymmetric, 1-2 ledges), skulls in 3 sizes (r 4 / 6 / 9),
  authored as 5-8 clusters with 2 shade steps and dark gaps, 10-15 % of cells left as plain mass. One stack
  per screen at most reaches the ceiling.
- Plane separation: far2 one full palette step lighter and greyer than far1 (far1 around `#374a4c`, far2
  around `#455a5b`, haze `#566e6d` / `#6b827f`); drop `#22242c` (a blue-violet slate, 7.9k px in west) from
  the far planes, it reads as a different hue family from the incense teal ramp.
- Hall fronts: one detail per 12 px: bracket row under each eave, 2-3 window slits per bay, a hanging
  far-string of 1 px lamp dots per hall (the two east `farstring`s are the right idea; the west has one).

**M4. Dead black band under the floor; foreground frame is 20 %, pots do not read.** (rule 5.3)
Evidence: `z-west-bottom.png`; `ls-west-final` 0,300,640,60 mean luma 15, ink there = 13.7 % of the frame,
plus 6.1 % at the top. foreground.ink 20.2 % (west), 19.5 % (east), 23.3 % (garden), 26.9 % (ash) against the
master's 13.4 % and the 8-15 % budget. The foreground pots (`ls-west-light.png` shows eight or nine of them and a
rope at 430-640,330) are `#0e0b0a` on a `#0e0b0a` / `#1b1513` backdrop: only their top 10-15 px show.
In the master the pots and the sagging rope cut against a lit band.
Fix: keep the stone course under the boards readable down to y 336 (luma 22-30, cool teal bounce
`#1a2326` / `#2b3a3d` between warm pools), so silhouettes have something to cut against; then let only the
last 16-24 px go to ink. Vary the pot line (2 pots, a gap, a broken pot, the rope with 3-4 hanging charms)
instead of an even row of jars. Target foreground.ink 12-15 %, bottom-quarter foreground <= 55 %.

**M5. Catenaries do not cross planes or the upper frame.** (rule 1.3; bible: three strings)
Evidence: `ls-west-final`: every lantern string hangs between y 150 and y 230, pole to pole, inside the stall
zone; none crosses the sky (y 40-140) and none is on the foreground or mid plane. Strings are 1 px `#43291a`
on teal and nearly vanish. Master: two near-black strings span the full width through the sky, plus a
foreground rope along the bottom. East: about two strings, same issue.
Fix: per screen, one long near-black (`#0e0b0a`) string from the top-left corner sagging across the full
width through y 60-130 with 8-10 lanterns of two sizes (16 px and 10 px), one mid-plane string at 60 %
contrast with 6 px lamp dots, and the foreground rope from M4. That gives three per screen and puts warm
points over the cool far plane.

**M6. Stalls are stocked like a grid.** (rules 1.2, 1.4; S3 #5, master left stall)
Evidence: `z-west-L.png`, `pieces-s3-vs-game-stall.png`; `ls-west-final` 10,95,185,185: the same bowl about a dozen
times and the same red jar 6 times at equal spacing on three ruler-straight shelves, skull pairs at regular
intervals, flat plank back wall (`#24160e`, 6.2k px). No hanging goods at all. S3 #5 and the master heap
goods on the counter and hang 8-12 strips, bundles and tags from the awning rail, which is the
"1 detail per 4 px" the rule asks for and what breaks the shelf horizontals.
Fix: per stall, a hanging row under the awning rail (dried strips, paper tags, a bead string, 6-14 px long,
every 5-9 px, 2 shades); heap the counter (one skull pile cluster 30-40 px wide, 2 shade steps, per S3 #5);
group shelf items 3 / 1 / 2 with gaps and one collapsed-to-ash table (S3 #7); break each shelf line with a
cloth drape or a sagging board. Awning: S3's ragged hem with 3-5 px tears and patches in 3 clean steps;
remove the rectangular dither patches at 30,105,80,35 (master flaw 7).

**M7. Ash Stair: pier and wall faces are black slabs; the hero vanishes at the bottom.** (rules 6.4, 5.3)
Evidence: `ash_stair-start-final` 0,150,145,210 (one ink mass), piers at 190,225,30,135 and 300,270,30,90;
`ash_stair-low-final` hero at 455,290,30,40 is ink on ink beside the niche wall; ink band 27.5 %, filled
57.6 %, edge 26 %.
Fix: give pier and retaining-wall faces the soot-brick ramp at steps 1-2 (luma 18-30) with a 1 px cool
`#2b3a3d` rim on the side facing the haze and arches or weep holes every 48 px; one lantern pool per landing
reaching the tread front (as M1); target ink <= 18 %, filled >= 72 %. The under-stair niche wall
(40,210,75,120 in the low shot) and the lower stall are good anchors; add one per dark bay.

**M8. Incense Garden: fountains read as small stair piles; lower third is empty.** (S1-preta-miragefountain)
Evidence: `incense_garden-start-final` fountains 110,225,70,60 / 265,220,95,65 / 450,225,75,60: 45-60 px
stepped pyramids with no bowls; the mood shot's are flat stepped tiers with wide basins at roughly 2x the
hero. Floor band 280-300 luma 25; corners ratio 0.32 (ref 0.45); filled 60 % (ref 89 %).
Fix: fountains 80-96 px tall, 3 tiers with overhanging basin lips (1-2 px lit rim), dry-crack and ash
detail, the centre one under the shaft; add the mirage shimmer strip on the floor line (non-cyan: pearl
`#fff6e0` / `#9fb3ab` 1 px dashes), hanging chains from the roof, and M1's floor light.

### MINOR

**m1. Shaft landing patch reads as hazard tape.** `ls-east-final` 205,279,45,8 and `incense_garden-start-final`
290,225,70,30: high-contrast diagonal cream / black stripes. Paint the landing as a 2-step lift of the
material under it with the grate-bar shadows as 3 px on / 5 px off vertical bands, and let it also catch
actors (rule 4.4).

**m2. Shaft colour is warm grey.** Shaft body `#8c8a84` (779 px in 480,0,120,40 west). Use the
incense ramp top (`#9fb3ab`, `#6b827f`) so the cold source reads cold; keep it outside the cyan band.

**m3. Lantern halos darken the sky.** `ls-west-final` 380,150,32,36: halo ring over the far plane snaps to
`#22242c`, darker than the teal behind it (a dark disc round a light). Over far planes snap the halo to
`#6b827f` to warm grey `#8c8a84`, or draw no halo there and let the emitter light the string and neighbours.

**m4. Niche walls tile identically.** `ls-east-final` 545,30,95,250: 4 x 9 identical skull + red cloth + lamp
cells. S2 #9 is right in shape; add 25-30 % variants (empty niche, guttered lamp with no light, turned or
jawless skull, a cracked arch) and one calm unlit block per wall. The lamp points should light their own
niche interior more than the wall face.

**m5. Ceiling teeth are short and even.** `ls-west-final` 130,0,400,45: mostly 8-18 px teeth. S2 #8 and the
master use irregular 20-50 px stalactites with rope ends. Add 3-4 long ones per screen (30-50 px) off the
foreground plane, clear of the play lanes.

**m6. Dither blocks on masonry.** `z-west-bottom.png` (stone course under the boards) and niche plinth
200,235,70,45: rectangular ordered-dither patches inside single stones. Use a flat second step or a 1 px
chipped edge instead (rule 1.5: limited bands).

**m7. Cool side has no chroma.** Warm share of chromatic pixels 99.5 % (refs 77 %). After B1, give the haze
around the shaft one slightly more teal step (hue near `#455a5b`, OKLab chroma 0.035-0.05, outside the
35 degree cyan band) so the cool light reads as a colour, not grey.

## What is working (keep)

- Lantern painter: crisp 3-ring snap, right size (about 12 x 16), matches S3 #1. Lantern lights do light the
  stall backs and niche walls with falloff (`ls-west-light.png`).
- Niche wall cell matches S2 #9 (arch, dim skull, lamp point).
- Far plane is calm and softer than the play layer: this corrects master flaw 4. Keep the haze swirl shapes.
- Strict side view, no top face, no parallelogram planks (rule 5.1 held; master flaw 6 corrected).
- Palette sits on the realm ramps: a-to-b 0.012-0.014 mean, 1.3 % far from both references.
- East screen composition (tower left, walkway across, stalls right, shaft through the gap) follows S1 closely.
- Texture cleanliness is at Emberwick's level.

## Priority order

B1 (an hour), then M1 + M4 (floor light and the bottom band: the biggest single lift in read), M2 + M5 (mid
plane and crossing strings: the density gap), M3, M6, then M7 / M8 and the minors.
