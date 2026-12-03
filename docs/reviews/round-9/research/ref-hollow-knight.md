# Reference: Hollow Knight, measured frame by frame

**Source.** https://www.youtube.com/watch?v=J6TpVJ5LEgg, "Pure Hollow Knight Gameplay at 60fps – No Commentary". One 360p scout (0:00–8:00). Format 299 segments (1728x1080, H.264, 60 fps container), 50 MB in total, starting at A 2:38, B 3:27, C 4:06, D 6:34 and E 7:10. Indices are passthrough frame numbers. Source time = start + (index−1)/60.

**60 fps check: failed (30 fps capture or slower).** In seg-A, 50% of 1,384 moving frames duplicate the frame before, and 99% of those duplicates fall on odd indices. Across all segments, unique images are held for 2 frames (63%) or 4 frames (37%, i.e. 15 fps). Counts are in 60ths, good to ±2 frames (±4 at 15 fps). A freeze must outlast the cadence around it.

**Scale.** The Knight stands 117 px, horn tip to feet, in a 1080 px frame. H = 117 px. Strip: shake-scale.

## 1. Nail hit on a crawlid
| inst | frames | count | how | conf |
|---|---|---|---|---|
| 1 (2:43.4) | pose change 327 → arc and contact 329 | 2 f (arc to contact 0) | eye | high |
| | slash pose 329–332; a whiff (357–360) holds as long | 4 f, i.e. no hit stop | template residual | med |
| | Knight recoil 327→343 / crawlid pushed 327→347 | 46 px = 0.39 H / ≥80 px = ≥0.68 H | ground-tracked crops | med |
| | shake; white flash; orange spray | 0 px; 4 f; 44 f | ground track; pixel counts | med |
| 2 (6:37.1) | pose 187 → arc and contact 189 | 2 f (0) | eye | high |
| | Knight recoil 185→211 / crawlid pushed 187→205 | 47 px = 0.40 H / ≥83 px = ≥0.71 H | template track | med |
| | shake 191–206, HUD fixed | peak 4 px x, 8 px y | wall track | high |
| 3 (7:14.2) | pose 251, arc 253, contact 255 | 4 f (2) | eye | high |
| | distances | not resolvable (camera moves, target in smoke) | | |

The instances disagree on shake: none on hit 1, up to 8 px on hit 2.

## 2. Kill
| inst | frames | count | how | conf |
|---|---|---|---|---|
| 1 (2:44.5) | contact 389; sprites static 393–398; camera jolts at 395 | 6 f; 12 px x | coin and wall track | med |
| | corpse flips, flies up-right, lands about 427, at rest about 443 | about 280 px = 2.4 H across, 125 px = 1.1 H up; 54 f | world crops ±15 px | med |
| 2 (6:37.6) | contact 217; frame static 221–228 | 8 f | changed px | med |
| | corpse thrown up-left, at rest about 277; shake | about 190 px = 1.6 H, 60 f; ≤3 px | eye; wall track | low–med |
| 3 (7:15.1) | contact 305; everything frozen 307–316 | 10 f | changed px = 0 | high |
| | shake 317–331; corpse travel | ±3 px y; not resolvable | arch track | med |

What a kill adds: a freeze, about twice the orange bloom (peak 10,133 vs 5,065 px), a thrown corpse that stays, and 2–3 geo coins. Only kill 3's 10 f freeze is solid. The 6 f and 8 f readings fall in 15 fps stretches, within one cadence step.

## 3. Pogo
Not found. I checked all 136 slash onsets across the five segments (white-pixel jumps, one frame each): none has the arc below the Knight. Scout sheets: 2 s tiles cover 0:00–8:00; 4 fps sheets cover only 2:57–3:29 and 3:43–4:16. 8:00–12:14 was not scouted.

## 4. Knight takes damage (only two in 0:00–8:00)
| inst | frames | count | how | conf |
|---|---|---|---|---|
| 1 (6:48.6) | 877 white streaks; 879–900 whole screen frozen | 22 f (0.37 s) | changed px = 0 | high |
| | frozen frame 7 px down; jitter 905–913 | up to 9 px x, 6 px y | arch crops, HUD fixed | med |
| | mean brightness after release | 26 → 21 (black blobs, possibly darkening) | pixel mean | low |
| 2 (7:21.4) | 685 streaks; 689–706 frozen | 18 f (0.30 s) | changed px = 0 | high |
| | shake | not resolvable (repeating background) | | |

## What the numbers miss
- Damage looks like electric white streaks, then a frozen frame of black ink shards. On release, the blobs scatter for about a second and a mask in the HUD cracks.
- The crawlid gets no pose change from a hit: it is shoved 0.7 H back and walks back.
- The Knight recoils almost as far as the enemy is pushed (0.4 H).
- The corpse tumbles belly-up, lands, slides and stays.
