# Round 6 style review: realm I, The Hungry Lanterns (all 8 preta templates + Mother's Larder)

Critic: strict style / lead environment artist. No game files were edited. Tree: commit 61bb711 (R5 integrated).
Scratch: `out/review-r6/style-preta/` — captures `cap/<room>-end-{final,albedo,light}.png` (+ `-info.json`),
compare boards `cmp/<pair>-board.png` + `.json`, zooms and contact sheets `z/` (`sheet-final|albedo|light.png`).
All regions `x,y,w,h` in 640x360 frame px; luma Rec.601 0..255. Captures: `scene=room&realm=preta&room=<id>&seed=7&nohud=1&save=0&mute=1&god=1&x=&y=`, 60 ticks, swiftshader.

Reference per room (nearest mood shot): Lantern Street W -> `PIXELGAME_640.png`; Lantern Street E -> `S1-preta-lanternstreet_game`;
Incense Garden, Mirage Fountain Court, Light Shrine, Mask Hall -> `S1-preta-miragefountain_game` (shaft on a centre piece);
Mother's Larder -> `S1-mothers-larder_game`. **Ash Stair and Bone Market have no S1**; they are compared to the master
(bone-top also to S1 lanternstreet). Pieces judged against `S2-preta` / `S3-preta` crops.

Frames with actors: ls-west (moth wind-up, magenta at 560,80), ash-* (2 brokers, needle-necks, moth; broker abacus magenta
at 360,80 in ash-mid), mirage (2 needle-necks, moth; a bite rim on the hero box 326,249), bone-* (moths/needle-neck, moth
magenta 200,120 in bone-mid), larder (the Mother's phase head lies across the floor centre). These move brightest cell and saturation a little.

## Verdict

Round 4's cheap fixes landed: **no `#ffffff`, no environment soul-cyan in any of 13 frames** (B1 closed), the hero now
reads in every room (cloak p50 25 against a surround of 43-90), the Lantern Street plank front is lit (row 280: luma 70),
and the bottom ink band is inside budget in most rooms (fg ink 10-15 %). Lantern Street is still the best room and holds about
6.3-6.5.

The R5 rooms did not inherit the master's bar; they inherited the kit. Five structural faults now repeat realm-wide:

1. **The far haze owns the top of the value range.** p95 is exactly 103 in 10 of 13 frames: that is the haze colour
   `#566e6d`, and `#455a5b` (luma 84) alone covers 10-14 % of each frame. The light band is 28-51 % against 18 % (master),
   and it is sky, not lit play layer. The mid band is 21-28 % against 34.5 % — **unchanged from round 4 (22 %)**.
2. **Play-layer masonry is painted in the far-plane teal ramp** (`#374a4c` / `#455a5b` / `#2b3a3d`; see `z/sheet-albedo.png`).
   Ash Stair, Bone Market and every floor course use the incense-haze colours, so stone and fog fuse; S2-preta's soot
   floor/wall (#1, #5) are soot brown. This is the biggest plane-separation fault in the realm (rule 5.2, palette 3.1).
3. **The substructure under the floor is brighter than the walk** (Lantern Street rows 296-328 luma 50-61, master 16-44,
   S1 4-21): round 4's M4 was over-applied. The horizon of the play line no longer reads.
4. **Catenary lanterns light nothing in the R5 rooms** (`z/sheet-light.png`: white points, no warm pools on garden, mirage,
   bone market strings; rule 4.1), and the **cold shafts in Light Shrine, Mask Hall and Bone Market do not land** in the light
   buffer (4.4). Shafts that do land (garden, mirage) land as high-contrast diagonal stripes that erase the centre fountain.
5. **Mother's Larder inverts its reference.** S1's focal mass is a light-band belly (centre luma 83, corners ratio 0.31);
   ours is a dark dome (centre 48, ratio 0.71) with the skull shelves out-valuing it; value corr 0.29 / 0.38.

## Numbers (compare.mjs, `cmp/*.json`)

| frame | p5/p50/p95 | ink/dark/mid/light/bright % | filled | fg ink | edge | speckle | warm % chromatic | corner ratio | corr 8/40 vs ref |
|---|---|---|---|---|---|---|---|---|---|
| ls-west | 12/44/103 | 17/29/22/29/3.2 | 79 | 14.1 | 36 | 7 | 99 | 0.88 | 0.37/0.60 |
| master | 0/38/104 | 15/29/34/18/3.1 | 92 | 13.4 | 58 | 30 | 77 | 0.66 | |
| ls-east | 12/44/103 | 18/29/23/28/3.2 | 81 | 14.8 | 39 | 7 | 99 | 0.62 | 0.37/0.52 |
| S1 lanternstreet | 2/43/107 | 17/24/32/24/2.4 | 91 | 16.7 | 62 | 31 | 77 | 0.53 | |
| ash-start | 12/54/103 | 13/20/23/40/3.3 | 77 | 12.2 | 32 | 5 | 98 | 0.70 | 0.32/0.45 |
| ash-mid | 23/54/103 | 4/19/28/46/3.2 | 78 | 2.9 | 34 | 5 | 99 | 0.86 | 0.35/0.53 |
| ash-low | 12/54/103 | 13/20/26/39/1.9 | 75 | 10.4 | 34 | 5 | 99 | 0.93 | 0.41/0.58 |
| garden | 12/50/114 | 18/21/22/35/4.4 | 70 | 16.0 | 29 | 4 | 99 | 0.47 | 0.57/0.73 |
| mirage | 12/50/103 | 16/24/23/34/1.9 | 68 | 13.4 | 28 | 3 | 98 | 0.54 | 0.46/0.58 |
| S1 miragefountain | 1/46/118 | 9/30/38/18/5.5 | 89 | 8.2 | 43 | 11 | 56 | 0.45 | |
| bone-bot | 12/44/103 | 19/26/25/29/1.3 | 66 | 17.9 | 25 | 3 | 98 | 0.70 | 0.34/0.47 |
| bone-mid | 12/54/103 | 11/22/27/38/2.1 | 69 | 9.9 | 27 | 4 | 99 | 0.68 | 0.26/0.37 |
| bone-top | 12/68/103 | 11/20/15/51/2.9 | 62 | 9.8 | 22 | 4 | 99 | 0.48 | 0.33/0.45 |
| shrine | 12/33/103 | 27/31/16/22/3.2 | 69 | 20.4 | 31 | 7 | 99 | 0.41 | 0.40/0.58 |
| maskhall | 12/33/103 | 27/33/16/20/4.2 | 72 | 18.3 | 31 | 7 | 98 | 0.41 | 0.39/0.55 |
| larder | 12/44/103 | 22/26/21/28/2.4 | 75 | 15.4 | 34 | 10 | 99 | 0.71 | 0.29/0.38 |
| S1 mothers-larder | 1/42/113 | 13/28/34/22/3.5 | 94 | 9.0 | 51 | 17 | 89 | 0.31 | |

Palette a-to-b mean 0.012-0.016, far 0.5-1.1 % everywhere: every frame sits on the realm ramps. Texture is clean (speckle 3-10 %,
Emberwick 3-6 %); do not chase the references' AI noise. Density is the gap: filled 62-81 % vs 89-94 %, edge 22-39 % vs 43-62 %
(Emberwick craneyard 38 %). The R5 rooms (bone 22-27, mirage 28, garden 29) are the thinnest.

Floor zone, mean luma per 8 px row (y 240..352):

| y | 272 | 280 | 288 | 296 | 304 | 312 | 320 | 328 | 336 |
|---|---|---|---|---|---|---|---|---|---|
| ls-west | 54 | 70 | 44 | 61 | 56 | 53 | 43 | 35 | 14 |
| ls-east | 55 | 70 | 43 | 54 | 51 | 50 | 42 | 36 | 15 |
| garden | 56 | 44 | 39 | 42 | 39 | 39 | 35 | 29 | 12 |
| mirage | 54 | 43 | 38 | 38 | 35 | 36 | 33 | 30 | 12 |
| shrine | 38 | 39 | 38 | 37 | 34 | 33 | 30 | 27 | 12 |
| larder | 46 | 45 | 39 | 39 | 36 | 38 | 33 | 30 | 12 |
| master | 46 | 53 | 63 | 44 | 24 | 16 | 15 | 11 | 11 |
| S1 lanternstreet | 58 | 59 | 77 | 59 | 21 | 4 | 5 | 3 | 3 |
| S1 miragefountain | 52 | 49 | 87 | 81 | 31 | 20 | 21 | 23 | 24 |

Every reference has one bright walk line followed by a drop. Ours: Lantern Street has the lit plank then a *brighter* stone
course; the R5 rooms have no lit walk line at all (38-44) and a flat 30-40 slab of teal masonry under it.

Hero (dual value, rule 6.4): cloak p50 25 everywhere; surround p50 43 (bone-mid) to 90 (ls-east); floor under feet 43-100. **Pass in all 13 frames.**

Reserved colours: zero `#ffffff`. Cyan outside a 40x44 hero box: shrine 8 px `#14a0b0` (310-319, 231-236: the scarf streamer
just outside the box), mirage 2 px `#7ff6ff` (374,279, hero strike/reflection), bone-bot / maskhall 2-3 px `#0a5a66` 18 px under
the feet (heart-light floor pool). All hero-owned: **pass**. Magenta only on enemy wind-ups/bites: pass, but the broker's
wind-up abacus (ash-mid 370,85, ~108 px) is a filled magenta block, not a 1 px rim (2.4).

## Scores (strict; 10 = the master with LOCK's flaws corrected; same 7 dimensions as round 4)

| Dimension | LS West | LS East | Ash Stair | Incense Garden | Mirage Court | Bone Market | Light Shrine | Mask Hall | Mother's Larder |
|---|---|---|---|---|---|---|---|---|---|
| Composition | 6.5 | 7 | 5.5 | 5 | 6 | 5.5 | 6 | 6 | 5 |
| Density | 6 | 6.5 | 5.5 | 5 | 5 | 4.5 | 5 | 5 | 6 |
| Value structure | 5.5 | 6 | 5 | 5.5 | 5.5 | 5 | 4.5 | 4.5 | 3.5 |
| Palette discipline | 7 | 7 | 6 | 6.5 | 6.5 | 6.5 | 6.5 | 6.5 | 6 |
| Light language | 6.5 | 6.5 | 5.5 | 5 | 4.5 | 4.5 | 4.5 | 4.5 | 5 |
| Parallax / fog | 6 | 6 | 5 | 5.5 | 5.5 | 5.5 | 5 | 5 | 5 |
| Pieces vs S2/S3 | 6.5 | 6.5 | 5 | 5.5 | 6 | 5.5 | 5.5 | 5.5 | 4.5 |
| **Overall** | **6.3** | **6.5** | **5.4** | **5.4** | **5.6** | **5.3** | **5.3** | **5.3** | **5.0** |
| Round 4 | 6.1 | 6.4 | 5.4 | 5.7 | first | first | first | first | first |
| Delta | +0.2 | +0.1 | 0 | -0.3 | | | | | |

Realm I environment average: **5.6** (round 4, three rooms: 5.9). The rise in the fixed rooms is small because the fixes
closed rule breaches and readability, not the value architecture; the garden dropped because its centre fountain is now
lost under the shaft stripes.

## Round-4 findings: status

| R4 | Status | Evidence |
|---|---|---|
| B1 cyan/white grates | **Closed** | 0 `#ffffff`, 0 env cyan in 13 frames |
| M1 light on the walk, hero dark on dark | **Mostly closed (LS only)** | LS plank row 280 = 70 (was 29-30); hero 2+ steps off backdrop everywhere. R5 rooms: walk row 38-44, no pools |
| M2 no mid plane | **Partial** | far2 (0.5) + `midrow` now in every room except the larder; mid band still 22 % (target 30 +/- 3) |
| M3 far plane / skull stacks | **Open** | stacks still a regular one-size skull lattice (`z/bone-stack.png`); Bone Market's is an S-curved column that reads as a tentacle |
| M4 bottom ink band | **Over-corrected** | fg ink 14.1 (was 20.2) but stone course now 50-61, brighter than the walk |
| M5 catenaries | **Partial** | LS strings now cross y 120-170 and a fg string hangs under the boards; nothing through y 40-100; R5 strings light nothing |
| M6 stalls stocked like a grid | **Partial** | hanging row added (`z/ls-west-stall.png`); shelves still ruler-straight, back wall still flat planks |
| M7 Ash Stair black slabs | **Closed, replaced by a new fault** | ink 13 % (was 27.5), filled 77 (was 58); but the slabs are now haze-teal (see N2) |
| M8 garden fountains | **Regressed in final** | tiered fountains exist in albedo; in final the centre one is a striped box |
| m1 hazard-tape shaft landing | **Open, realm-wide** | garden, mirage, shrine, mask hall, larder |
| m2 shaft colour | Closed | shaft body on `#6b827f`/`#9fb3ab` |
| m3 halos darken sky | Closed | no dark disc seen |
| m4 identical niche walls | Open | shrine / mask hall walls 5x4 identical cells; larder shelves one skull per cubby |
| m5 ceiling teeth | Partial | longer teeth in LS/larder; R5 shrine ceiling still an even fringe |
| m6 dither blocks on masonry | Open | stone course under LS boards, garden lower course |
| m7 cool side has no chroma | **Open** | warm share 98-99 % in all 13 frames (refs 56-89 %) |

## Findings

### MAJOR (realm-wide)

**N1. The far haze carries the frame's brightest large values; mid band missing.** (rules 5.2, 6.4 spirit, LOCK value architecture)
Evidence: p95 = 103 = `#566e6d` in 10 of 13 frames; `#455a5b` 10-14 % of every frame; light band 28-51 % vs 18 % (master);
mid 21-28 % vs 34.5 %. Boards `cmp/ls-west-vs-master-board.png`, `cmp/bone-top-vs-s1-board.png` (bone-top: 42 % single light mass
= the sky, 0,0,640,200).
Fix: drop far0/far1 haze one ramp step (haze body `#374a4c`, glows `#455a5b`, `#566e6d` only inside the shaft and within
24 px of a glow), so far planes sit in mid. Put the top light band on the walk line, lantern pools and the shaft landing.
Target per frame: light 18-24 %, mid 30-35 %, p95 reached on the play layer (check the brightest 40 px cell is not sky).

**N2. Play-layer masonry uses the incense-haze ramp, so stone and fog fuse.** (5.2, 3.1, S2-preta #1/#5)
Evidence: `z/sheet-albedo.png`: Ash Stair slabs and piers, Bone Market walls (0,0,60,360 / 545,0,95,360), every floor course,
are `#374a4c`/`#455a5b`/`#2b3a3d` — the same colours as far1/far2. `z/ash-mid.png`: slab at 390,215,380,140 equals the haze
behind it in value. S2 #1 soot floor and #5 soot rubble wall are soot brown (`#1b1513`/`#2b211d`/`#3d2f28`, lifted one step per
the S2 note).
Fix: move play-layer stone to the soot ramp lifted to steps 2-3 (`#2b211d`/`#3d2f28`/`#524036`), cool `#2b3a3d` only as a 1 px
rim on haze-facing edges and as bounce in unlit gaps. Replace the even brick bond with S2 #5's rubble clusters (3-4 shapes per
16 px tile, 2 steps), and drop the repeated "/" scratch that sits on every brick (`z/ls-west-hero.png`, `z/ash-mid.png`).

**N3. Under-floor course brighter than the walk; no walk line in R5 rooms.** (5.3, 4.4)
Evidence: floor table above. LS rows 296-328 = 50-61 vs walk 288 = 44; garden/mirage/shrine/larder walk 38-44, course 30-40.
Fix: one bright walk line (rows 280-292) at 60-80 inside pools, a 1-2 px lit lip; the course below falls to 22-30 by y 304 and to
ink by y 336. In the R5 rooms put a warm pool on the walk under every stall/gate lantern and a cold lit patch where the shaft lands.

**N4. Catenary lanterns are unlit emitters.** (4.1)
Evidence: `z/sheet-light.png` garden 0,120,640,60; mirage 20,150,420,60; bone-bot 80,110,480,80: white lamp points, flat
ambient grey around them. Only stall/gate lanterns light. `cap/mirage-end-final.png` vs `-albedo.png` are nearly identical
over 100,150,440,130.
Fix: every string lamp a small point light (radius 24-40 px, low k) or at least 1 in 3; the dominant warm source of each R5 room
where combat starts (mirage: x 120-260; bone market: each landing).

**N5. Cold shafts that do not land, and shafts that land as stripes.** (4.4, m1 escalated)
Evidence: light view: Light Shrine / Mask Hall shaft exists only inside the niche box at 320,130,80,70; the floor under it
(280,270,100,20) gets only the hero's heart pool. Bone Market's "ray that lands on the lowest landing" is absent in
`bone-bot` light. Garden 285,195,95,90 and mirage 215,190,95,95 (`z/mirage-mid.png`, `z/garden-mid.png`): 4 px dark / 4 px
light diagonal bars over the centre fountain; in final the garden fountain reads as a striped box.
Fix: shafts as dithered soft-edged beams with 1-2 grate-bar shadows at most, each ending in a 2-step lit patch on the floor
(and on the fountain bowl / hero). The striped overlay belongs only on the floor patch as 3 px on / 5 px off vertical bands.

**N6. Mother's Larder: focal mass inverted, bell lost, belly painterly.** (LOCK value architecture, 1.5, 4.1, S1-mothers-larder, S7-mother)
Evidence: `cmp/larder-vs-s1-board.png`, `z/larder-belly.png`. Belly 140,50,370,250 is a dark brown dome (p50 ~40) with soft red
airbrush blobs (230,130 / 300,250) and pale straw-like rib strokes; cracks are 1 px branching "lightning" (200-480, 220-280).
The bell (310,95,30,40) is dark on dark with no shadow band. Skull shelves (0,90,115,215 / 525,90,115,215) are the light band and
out-value the centre. Dome outline is a perfect parabola. No midrow / mid plane placed in the room file.
Fix: belly to the bone/ash ramp at light band (luma 90-120) with 4-6 thick ember fissures (3-5 px, emissive, lighting the floor
in front: 2-step warm pools at their feet), stretched-skin folds and 3-4 ribs as clean 2-step bands, warm 2 px rim along the
whole silhouette; flatten the dome top and sag one side. Bell 2x larger, lit by the shaft, with its shadow as a flat band on
the floor. Shelves drop one value step and lose the one-skull-per-cubby grid (S2 #6 heap). Target corner ratio <= 0.45.

### MAJOR (per room)

**N7. Bone Market: big empty sky, thinnest room.** filled 62-69, edge 22-27; bone-top 0,0,640,200 one flat haze mass; skull
stack 300,80,80,240 an S-curved column. Fix: shaft walls of niches/skull heaps reaching in from both edges at the far2 plane
(cover >= 50 % of each screen's sky), a second crossing string per landing, the climbing ray landing on P1.

**N8. Light Shrine / Mask Hall: dark, frontal, foreground over budget.** ink 27 %, fg ink 18-20 %, p50 33. Side rock curtains
(0,40,60,280 / 585,40,55,280) and the ceiling arch are flat ink. Fix: lift the side rock to soot steps 1-2 with a cool rim; the
shaft lands on the altar and floor (N5) as the room's brightest patch; vary the 5x4 niche walls (m4). The reward/mask altar is the
only reason to be here: it must be the focal value.

**N9. Mirage pools do not read.** The Craving pools on the floor line are 1 px pale dashes (`z/mirage-mid.png` bottom). S1 shows a
flat shimmer strip 6-10 px tall with reflections. Fix: an edge-on pool strip per pool (3-4 px), lamps and fountains reflected
directly under their source with ripple rings (4.8), pearl/`#9fb3ab` shimmer, never cyan.

### MINOR

- **n1.** Broker wind-up abacus is a filled magenta block (ash-mid 365,80,25,25): rim only, 1 px (2.4).
- **n2.** LS foreground lanterns under the boards (265,290 / 340,305 / 425,295) float on invisible strings over the stone course;
  draw the rope at `#0e0b0a` and sag it.
- **n3.** Lantern halos are square/diamond ordered-dither patches (`z/ls-west-stall.png` 130,195): use 1-2 crisp palette rings.
- **n4.** Stalls: shelves still straight with spaced items; the S3 #5 cloth awning with a ragged hem is still replaced by rust planks everywhere.
- **n5.** m7 still open: warm share 98-99 %; give the shaft haze one cooler step (OKLab chroma 0.035-0.05, outside the cyan band).

## What is working (keep)

- Reserved-colour discipline is now clean in every frame; palette sits on the realm ramps (a-to-b <= 0.016).
- Hero readability fixed realm-wide (cloak 25 vs surround 43-90).
- LS plank front lit; LS east composition still follows S1 closely; hanging goods under the awnings.
- Ash Stair viaduct with haze through the arches and dark teeth under each slab is a good idea; ink budget fixed.
- Lantern painter, niche cell (S2 #9) and side fountains (S1 mirage) are on model; texture cleanliness at Emberwick level.
- Mirage, garden and larder compositions place the right parts in the right places (corr 40 px 0.58-0.73 for the fountain rooms).

## Priority order

N2 + N1 (one palette pass: play stone to soot, haze down a step; biggest lift for every room), N3, N5, N4, then N6 (larder),
N8, N7, N9, minors.
