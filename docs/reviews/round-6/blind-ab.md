# Round 6: blind A/B against the quality bar

Critic: blind-ab. Scratch is in `out/review-r6/blind-ab/`:
- `cap/`: our captures
- `ref/`: Emberwick, pixelized to 640x360 with `--colors 0`
- `pairs/`: 22 images, plus `key.json` and `answers.json`
- `sheets/`: 2x2 contact sheets for each room and boss
- `crops/`: `heroes.png` and `detail.png`
- `cmp/`: compare boards

## Verdict

**No improvement against Emberwick on the like-for-like pairs.** The three pairs that repeat round 4 come out the same:
- Lantern Street beats glowgarden, narrowly.
- Lantern Street in a fight loses to craneyard.
- The hub loses to mosswake.

That is 1 of 3 again. The hub scores slightly lower than in round 4 because the frame got darker (p95 112 -> 75) and the niche grid is unchanged.

Round 5 did widen the range:
- The Mother of Hunger fight is our first frame that beats an Emberwick frame clearly (heartroot, 70 %).
- The Foundry Floor comes close against craneyard (lost at 55 %).

Across all six Emberwick pairs we win 2 and lose 4. Every pair against a locked S1 mood shot is lost (5 of 5). The deva Terrace Garden is the weakest frame of the set. It reads as a washed-out flat illustration, not a lit pixel scene.

| # | Ours | Comparator | Better screenshot | Conf. | Ours /10 | R4 |
|---|---|---|---|---|---|---|
| 1 | hub, Ford of Lamps (`hub-a`) | Emberwick mosswake_start | Emberwick | 75 % | 6 | 6.5 (lost 75 %) |
| 2 | Lantern Street (`lantern_street-b`) | Emberwick glowgarden | **ours** | 60 % | 7 | 7 (won 55 %) |
| 3 | Lantern Street fight (`lantern_street-c`) | Emberwick craneyard | Emberwick | 60 % | 6.5 | 6.5 (lost 65 %) |
| 4 | Naraka Foundry Floor (`foundry_floor-b`) | Emberwick craneyard | Emberwick | 55 % | 6.5 | new |
| 5 | Deva Terrace Garden (`terrace_garden-a`) | Emberwick mosswake_start | Emberwick | 75 % | 5.5 | new |
| 6 | Boss d16, Mother of Hunger (`boss16-d`) | Emberwick heartroot | **ours** | 70 % | 7 | new |
| 7 | hub (`hub-a`) | S1-ford-shore_game | S1 | 85 % | 5.5 | new |
| 8 | Lantern Street (`lantern_street-b`) | S1-preta-lanternstreet_game | S1 | 85 % | 6 | (vs master: lost 90 %) |
| 9 | Foundry Floor (`foundry_floor-b`) | S1-foundry-floor_game | S1 | 70 % | 6.5 | new |
| 10 | Terrace Garden (`terrace_garden-a`) | S1-terrace-garden_game | S1 | 85 % | 5 | new |
| 11 | Boss d16 (`boss16-d`) | S1-mothers-larder_game | S1 | 60 % | 6.5 | new |

`blind-ab.mjs score`: every pair got the same answer in both left/right orders (pairs 2 and 6 A/A; the rest B/B). No side-following.

**Limit of the method (unchanged from R4).** There was one judge, and the judge built the pairs and knew which frame was ours. Only the side-following check is real. A win counts once a second judge who has not seen the key agrees.

## Method

- **Ours.** `tools/capture.mjs --gpu metal` with `seed=7&save=0&mute=1&nohud=1`. Script: `wait:60,shot:a,right:50,shot:b,tap:attack,wait:6,tap:attack,wait:8,shot:c,right:60,wait:30,shot:d`.
  - Rooms: `scene=room&realm=<r>&room=<id>`.
  - Bosses: `scene=room&day=16|32|48|49&god=1`, with a longer wait.
  - The best frame of each realm was picked from these 2x2 sheets (all in `sheets/`):
    - preta: lantern_street, mirage_fountain_court
    - naraka: foundry_floor, ice_plain, breaking_floor
    - deva: terrace_garden, gate_of_dusk, sky_pool
    - hub
    - boss16/32/48/49
- **Emberwick.** `tools/py tools/pixelize.py <png> --size 640x360 --colors 0`. Emberwick frames keep their HUD; ours have none. This slightly favours ours on clean framing.
- **Pairs.** `tools/blind-ab.mjs make --scale 1 --seed 6060`, 11 pairs x 2 orders.

### Numbers

All from `tools/review/compare.mjs`. Emberwick values are from R4.

| Frame | luma p5/p50/p95 | bright % | filled % | largest mass | fg ink / rel | speckled |
|---|---|---|---|---|---|---|
| hub-a | 13 / 36 / 75 | 1.7 | 75 | 37 % dark | 3 / 19 | 5.8 |
| lantern_street-b | 12 / 44 / 103 | 3.2 | 79 | 21 % mid | 15 / 20 | 6.3 |
| foundry_floor-b | 9 / 42 / 171 | 9.4 | 75 | 33 % mid | 13 / 50 | 3.0 |
| terrace_garden-a | 15 / 163 / 224 | **68** | 82 | **67 % bright** | 0 / 8 | **21** |
| boss16-d | 12 / 47 / 114 | 3.9 | 76 | 17 % light | 12 / 21 | 9.5 |
| (R4) mosswake | 31 / 70 / 161 | 22 | 85 | 20 % mid | 0 / 13 | 6.8 |
| (R4) craneyard | 33 / 62 / 149 | 19 | 85 | 21 % light | 0 / 21 | 6.0 |
| (R4) glowgarden | 3 / 20 / 78 | 0.6 | 80 | 46 % dark | 11 / 15 | 2.6 |

Lantern Street's `filled` went from 74 % to 79 %, and its largest mass shrank from 24 % to 21 %. That is real progress in density, but it does not show up as a win yet.

Terrace is the outlier on three counts:
- Two thirds of the frame is one bright mass.
- Speckle is 21 %, three times the other frames, and LOCK 1.4 is at risk.
- There is no foreground framing.

## Pair by pair

### 1. Hub vs mosswake: Emberwick, 75 %

What has improved since round 4:
- The hero now reads: a cyan scarf and a pale mask against the dark wall (`crops/heroes.png`, right).
- The water reflections of the lamps and the hero are a genuine strength.

What it still lacks:
- **The niche grid is unchanged.** It fills about 35 % of the frame (the right half). The bays are identical, nothing breaks the repeat, and the lamps sit inside them as dots.
- **The frame got darker.** p95 dropped from 112 to 75 and the bright band from 3.2 % to 1.7 %. The moon is the only highlight, so the hub now reads as murk, not night.
- **A black hanging slab** at x 40-80, y 0-200 reads as a dead vertical bar. Round 4's dead left column has moved, not gone.
- **Hard-cut depth.** The mountains are still flat three-tone shapes with no fog steps between the planes.
- **One walk line**, with no sign of traversal. Mosswake shows four levels.

### 2. Lantern Street vs glowgarden: ours, 60 %

Ours has a subject, a threat and a lit stage. Glowgarden is a third black.

Ours is slightly better than in round 4:
- The cyan hero is readable.
- The stalls glow warm.
- The density number is up.

What it still lacks against glowgarden: emitter falloff on the surroundings. The lanterns still read as stickers with small halos. The awnings, posts and planks next to them barely change value.

### 3. Lantern Street fight vs craneyard: Emberwick, 60 %

Craneyard is space: four platform heights, chains, ladders and haze. Ours has one floor line.

What ours lacks:
- **Repeated stamps.** The skull shelves are the same unit in every cell. The same skull pagoda silhouette appears twice.
- **A floor that reads as a 2.5D wall.** About 15 % of the frame below the walk line is a uniform stone block, with a black band of pot silhouettes at the very bottom.
- **The shaft landing** still reads as diagonal stripes on the floor (x 420-480), not a pool of light.

### 4. Foundry Floor vs craneyard: Emberwick, 55 % (close)

This is our strongest new frame:
- The furnace is a clear focal point.
- The hero reads against the left glow.
- The lava gives a warm uplight.

What it lacks against craneyard:
- **The backdrop is flat grey cutouts** (`crops/detail.png`, top left). The smoke is two or three grey polygon tones with hard edges. The chimneys, hood and crucible bases are flat silhouettes with no texture or bounce light. Craneyard paints every square.
- **Banding instead of falloff.** The furnace mouths and the lava are concentric posterized rings with no dithered transition. They read as targets more than heat.
- **The enemy is lost.** The boar sits inside the furnace mouth, dark on the brightest spot in the frame.
- **A 2 px glowing vertical line** at the right edge (the pour stream, x 630) looks like a UI bar.
- **No verticality.** There is one conveyor line, and the upper shelf is empty.

### 5. Terrace Garden vs mosswake: Emberwick, 75 %

What ours lacks:
- **Value structure.** p50 is 163 and 68 % of the frame is bright. With no darks except the black grass tufts and the ceiling canopy, the frame is a pale lavender wash.
- **The Moha head** is a geometric slab with a toothed crown and a simple face. It is far below the S1 carved face. As a far-plane element it is also as crisp as the play layer.
- **The tree canopy** is a dot pattern of red and pink cells. It reads as noise and drives the 21 % speckle.
- **The foreground** is clip-art spiky black grass tufts and pot silhouettes along the bottom edge.
- **A 1 px magenta ring**, about 150 px across, sweeps the sky in shots b, c and d (`crops/detail.png`, bottom left). It is an enemy telegraph or attack arc, and it reads as a debug circle.
- **A white light pillar** stands right beside the hero at spawn.

### 6. Boss d16 vs heartroot: ours, 70 %

What ours has:
- A real boss face with a magenta eye and mouth.
- Hands, a light shaft, lanterns on catenaries, and a hero mid-slash.

Heartroot is mostly black with one creature and its eyes. As a screenshot ours wins easily.

What ours lacks (from pairs 6 and 11):
- **The belly glow** is three concentric flat bands (orange, red, pink). The ember cracks are thin orange scribbles drawn over the bands and read as lightning (`crops/detail.png`, top right).
- **The skull shelves** are a stamped grid, identical on both sides.
- **The exit door** at the right is a white rectangle. It is the brightest thing in the frame and competes with the boss.
- **Scale.** The hero is about 26 px against a 300 px belly. The skull reads; the "Mother" body does not, since the arms are sticks.

### 7-11. Against the locked S1 mood shots: all lost

| S1 pair | Conf. | What the S1 shot has that ours lacks |
|---|---|---|
| hub vs ford-shore | 85 % | fog between the planes; a pool of lamp light on the walkway with slat shadows; a framed mirror as the focal point; varied ruin geometry. Ours is darker and flatter |
| Lantern Street | 85 % | a raised skull walkway across the frame; incense ribbons; lanterns lighting the planks (warm pool at the hero); clutter in the stalls; skull pagodas fogged in steps. Ours has short lantern strings, a teal blob background and uniform shelves |
| Foundry | 70 % | tipped crucibles pouring; hooks and chains with weight; a textured brick hood; smoke with internal structure; a warm light wedge across the floor. Ours has flat grey backdrop cutouts |
| Terrace | 85 % | soft backlit rims; drifting petals; a carved king face that is softer than the play layer; marble with gold trim; a clean value ramp. Ours is pale and flat with speckled trees |
| Mother's Larder | 60 % | a cracked belly whose ember light falls off onto the floor and shelves; offering bowls and coins in the foreground; a bell with weight. Ours wins on having a creature, and loses on finish |

## Other frames seen (not paired)

- **Ice Plain and Breaking Floor** (naraka cold) are the weakest environments in the game. They are large flat lilac and grey polygons, with sinners drawn as stick-figure crosses with pink scribbles. The Breaking Floor has a big empty grey middle. Neither would beat any Emberwick frame.
- **Boss d32 (Divided Coil).** The arena is split at x 320 with a hard vertical seam: foundry on the left, ice on the right. The ice half is flat blue slabs (`crops/detail.png`, bottom right).
- **Boss d48 (Moha)** is readable and well staged: throne, sun disc, dais shadow. It is flat, with low texture density.
- **Gate of Dusk** is the better deva room: the floating pavilions are better than the terrace's. It has the same pale wash and black grass foreground.

## Findings, ranked

1. **(major, deva) Terrace Garden is washed out.** 68 % bright, p50 163, no dark structure. The canopy is a speckle pattern (21 % speckled). The Moha head is crude and as crisp as the play layer. Black clip-art grass tufts sit in the foreground. Gate of Dusk shares the wash and the tufts.
2. **(major, naraka) Backdrops are flat grey or lilac polygons with no texture.** This covers the foundry smoke and chimneys, all of Ice Plain and Breaking Floor, and the ice half of d32.
3. **(major, render) Emitters are posterized concentric rings.** This covers the furnace mouths, lava and the Mother's belly. The light does not fall off onto the surroundings, and the lanterns still light nothing (unchanged from R4 #1).
4. **(major, hub) The hub is darker than in R4 and the niche grid is unchanged.** p95 is 75. The grid covers about 35 % of the frame as one repeated bay. A black hanging slab sits at the left.
5. **(major, preta/hub) Kit repetition persists** (unchanged from R4 #5): identical skull-shelf cells, stall shelves and pagodas.
6. **(major, bosses) The d32 arena has a hard vertical seam** at x 320 between the foundry and ice halves.
7. **(minor, enemies) The foundry boar disappears** inside the furnace mouth, the brightest region in the frame.
8. **(minor, combat) The deva enemy telegraph** is a 1 px magenta ring about 150 px wide across the sky. It reads as a debug circle.
9. **(minor, bosses) The d16 exit door** is a white rectangle that outshines the boss. The belly cracks read as lightning scribbles.
10. **(minor, naraka) A 2 px glowing pour line** runs at the foundry's right edge and reads as a UI bar.
11. **(minor, preta) The Lantern Street shaft landing** still reads as diagonal stripes (unchanged from R4 #8).

Improved since R4:
- The hero now reads in every frame (R4 #3 fixed: cyan scarf and pale mask).
- Lantern Street density is up (`filled` 74 -> 79 %).
