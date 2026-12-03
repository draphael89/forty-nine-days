# Skul: The Hero Slayer — frame counts

Source: https://www.youtube.com/watch?v=yjOkY_9XlJs, "Skul: The Hero Slayer v1.0 PC Gameplay | 60 FPS Steam". Format: VP9 1080p60. Segments: A 4:59.0–5:48, B 5:44.6–6:25, C 7:50–8:30 (60 MB). Times: A frame i = 4:58.95 + (i−1)/60; B frame i = 5:44.55 + (i−1)/60.

**60 fps check: real 60 fps.** In moving stretches 3.7–4.0% of frames repeat, and the repeats do not alternate. Most exact repeats fall on a 60-frame capture cadence. Repeats inside counted spans (A739, A991, B361, B388) are capture artefacts, not freezes.

**Scale:** Skul is 90 px tall (y 712–802) in a 1080-px frame (8.3%). The knight is 120 px. Strip: `skul-scale`.

## 1. Basic string (Skul vs first-area knight)
| inst | time | frames | count | how | conf |
|---|---|---|---|---|---|
| startup | 5:50.2 | front idle 337 → slash + "9" at 338 | 0 f | eye, `skul-string` | high |
| startup | 5:50.9 | front idle 380 → slash + "8" at 381 | 0 f | eye | high |
| startup | 5:11.2 | back-turned, bone-raised pose 721–733 → contact 734 | 13 f if that pose is a wind-up, 0 f if not: not resolvable | `skul-hitA` | — |
| contact→contact | 5:50.2 / 5:50.9 | B338→344, B381→387 | 6 f, 6 f | eye; new spark and number | med/high |
| third interval | — | — | not found | — | — |
| hit stop | A734, B362, B381 | the knight moves on every frame after contact (diff 45/34/18, 49/33/14, 53/31/13); B362 HP-bar x 1068→1080→1091 | **0 f, no freeze** | diff + tracker | high |
| attacker hold | | slash pose held 5 f (A734, not counting the A739 repeat), 7 f (B362), 6 f (B381); whiff A754: 5 f | no consistent difference | diff | med |

## 2. Kill vs non-kill
| inst | frames | count | conf |
|---|---|---|---|
| K1, 5:51.3 | contact 407 (coin pops out); black disc 408–410; white disc 411–413; core + ring 414–416; ring breaks 418; sword and armour thrown at 421, at rest about 434–442 | 3+3+3 f; 11 f to ring break | high |
| K2, 5:49.9 | contact 319; black 320–323; white 324–325; ring from 326 | 4+2 f (disagrees with K1's 3+3) | med |
| K3 | B432–440, three discs at once | not counted | — |

The HP bar that survives K2 belongs to a second knight (two numbers appear at 319). The body never flies: the disc covers it from the contact frame and it never reappears. The sword, armour heap and coin stay on the ground. No freeze or shake: the camera keeps moving and dy stays 0.

## 3. Non-killing hit reaction
| inst | push | flash | conf |
|---|---|---|---|
| A734 | 50 px (helmet x 571→621, 733→746, static camera) = 0.56 Skul | solid white 734–737 = **4 f** | med |
| B362 | 42 px (HP-bar edge, camera-corrected, 362→369) = 0.47 | white 362–366 = **5 f** | med |
| B381+387 | 63 px for two hits = 0.70 | hidden by the slash | low |

The knight flinches back on its first non-white frame. No squash or stretch.

## 4. Dash (`skul-dash`, ruler every 25 px, static camera)
| inst | frames | to next action | distance | conf |
|---|---|---|---|---|
| A976, 5:15.2 | 976 → stops ~993 → stand 1001 | 25 f (±1, repeat at A991) | ~525→~800 = 275 px = **3.1 Skul** | med |
| A792, 5:12.2 | 792 → stops ~812 → stand 818 | 26 f | ~374→~660 = 286 px = **3.2 Skul** (passes through the knight) | med |
| third | — | not measured | — | — |

Behind Skul: a black-violet silhouette smear up to about 200 px long, plus white dust puffs.

## 5. Swap
**Not found.** Searched the scout HUD over 0–8:00 and segment C (7:50–8:30). In C, frame 138 is a skull pickup and 1765 is a skill-icon flash. Not searched: 8:30–11:49 (about 20 MB of budget left).

## Screen shake
None. In A (726–775) the ground-band offset is (0, 0) on every frame, through contacts 734, 740 and 754.

## What numbers miss
- No visible wind-up from the front idle: the first changed frame is a slash as big as Skul.
- On a hit the enemy is replaced by a flat white cut-out, not tinted.
- A kill is a black disc, then a white disc, then a ring, drawn over the enemy instead of a death animation.
- Loot and armour fly out, and the armour stays on the floor.
- Nothing freezes. Weight comes from the flash and the disc.
