# Reference: Dunjungle, measured frame by frame

**Source.** https://www.youtube.com/watch?v=r-eEvq5BaY8, "Dunjungle - Gameplay Demo (4K HDR 60FPS) | PS5 Pro No Commentary". I downloaded the SDR stream (format 303, VP9, 1920x1080, 59.94 fps), not HDR. Segments start at A 0:16.5, B 1:00.569, C 2:50.674 and D 4:58 (12 MB in total), plus a 360p scout (0:00–8:00). Indices are passthrough frame numbers. Source time = start + (index−1)/59.94.

**60 fps check: passed.** I counted, for each frame, the pixels that changed by more than 20 on any channel (640x360). Among moving frames, the share with almost no changed pixels (duplicates) is 0.5% (A), 0.3% (B) and 2.5% (C). Counts are exact to 1/60 s.

**Scale.** The player stands 154 px in a 1080 px frame. P = 154 px. One art pixel is 6 px. Strip: shake-scale.

**Screen shake is off in this footage.** The uploader set Screen Shake from Yes to No at 0:04 (visible in the scout).

Enemy: the yellow spiky spear-carrier in the first hall, killed by two spear thrusts.

## 1. Basic attack string
| inst | frames | count | conf |
|---|---|---|---|
| 1 (2:55.0) | pose change 253, arc 256, contact 260 ("56"); 2nd contact 279 | 7 f to contact; 19 f between contacts | high |
| 2 (2:58.2) | pose 446, arc 449, contact 453; 2nd contact 470 | 7 f; 17 f | high |
| 3 (3:01.9) | pose 669, arc 672, contact 676; 2nd contact 693 | 7 f; 17 f | high |

**Hit stop: none on all six hits**, neither freeze nor slow-down. The player steps on his 4-frame cadence through contact (257, 261, 265, 269). The fewest changed pixels in one frame after contact, player and enemy boxes: 544 and 1,592 (string 1), 563 and 745 (string 2), 395 and 617 (string 3).

## 2. Kill versus a non-killing hit
| inst | frames | until gone | conf |
|---|---|---|---|
| 1 (2:55.3) | contact 279, breaks up from 284, debris settled 356 | 77 f | med |
| 2 (2:58.5) | contact 470, settled about 557 (the box also catches the player) | about 87 f | low |
| 3 (3:02.2) | contact 693, settled 770 | 77 f | med |

"Settled" means the change count in a box around the body falls to about 0. What a kill adds: the flash silhouette breaks into grey pixel squares drifting up and outward, thin white rings expand (296–311), and the kill-streak counter goes up. Kill 2 is blue-white with teal particles (an elemental relic). The body dissolves in place, with no travel, freeze or shake. In the tutorial hall nothing drops and the counters stay at 0. The green blade leaving kill 1 (326–360) is the player's thrown Leaf Knife. In the run (seg D), the purple counter rose 9→10 during an ambush fight, and gold came from a chest.

## 3. Reaction to a non-killing hit
| inst | frames | push | solid flash | conf |
|---|---|---|---|---|
| 1 | 259→276 | 107 px = 0.69 P (already backing away 34 px over 252–259) | 260–263, colour back by about 272 | med |
| 2 | 445→464–468 | 50–70 px = 0.32–0.45 P | 453–456, back by about 464 | low |
| 3 | 668→688–690 | 64–76 px = 0.42–0.49 P | 676–679, back by about 686 | low |

Push: 1:1 ruler crops plus template track. String 1 tracked cleanly; on 2 and 3 the spear and red wind-up outline cover the mask, hence the ranges. The flash is flat grey, RGB 179–183. The white silhouette spreads wider.

## 4. Shake and dodge
**Shake: 0 px** on every hit and kill. A background patch never moved (residual under 1), 250–300 and 441–700. This is the uploader's setting, not the default.

**Dodge roll.** One instance (B 1:19.9, tutorial dummy).
| frames | count | distance | conf |
|---|---|---|---|
| curled 1163–1186, upright 1187 | 24 f | about 305 px = 2.0 P against the static dummy (camera pans) | med |

Trail: faint oval afterimage rings (1165–1172), a semi-transparent sprite, "DODGED" text. No other roll in B 900–1405 or the D overview; A precedes the roll tutorial.

## What the numbers miss
- The enemy does not flinch in pose. It becomes a flat grey cut-out and fades back.
- Each thrust throws an orange crescent and sparks that carry past the target.
- A red outline is the enemy's wind-up, not a damage marker.
- The kill is quiet: about 1.3 s of dust and rings.
- Rhythm comes from 17–19 f spacing.
