# Dead Cells: measured frame counts

**Source.** https://www.youtube.com/watch?v=9oIxPSbgyrA, "Dead Cells - Prisoners Quarters - Gameplay Walkthrough - No Commentary".

**Downloaded.** A 360p scout of 0:00-8:00, and two 1080p60 VP9 segments (format 303, 22.9 MB in total).

**Frame indices.** `aN` is source time 0:55.73 + N/60; `bN` is 3:22.67 + N/60. Only these two windows (about 75 s) were searched.

**Weapon.** Rusty Sword throughout.

**Scale.** H = 160 px, the player's idle height at a301.

**60 fps check.** On a560-1000 (camera moving), 5 of 440 frames are duplicates, not alternating: genuine 60 fps. The only duplicates in counted windows are b1761 (Z2 C3-to-C4 is ±1) and b653-654 (before roll B).

**Targets** (ID by eye)
- **Z (zombie):** green, with a yellow glow.
- **P:** blue-grey, with a pink aura.
- **Archer:** carries a bow.

## 1. Melee string
P is the first attack pose and C is contact. Hit stop is judged by the player-box frame difference after C.

| instance | src | frames | startup | C-to-C | hit stop | conf |
|---|---|---|---|---|---|---|
| Z1 hits 1/2 | 1:14.9 | P a1143/C a1149, a1157/a1162 | 6 / 5 | 13 | 0 (diff 25, 25, 8) | high |
| Z1 hit 3 | 1:15.5 | a1170, a1185 | 15 | 23 | thrust held a1186-88 (diff 1.7, 3.5, 6.3; a1186 changes only in the hit area) | med |
| Z1 kill | 1:15.9 | C a1209 | n/r | 24 | 0 | high |
| Z2 hits 1/2 | 3:51.2 | b1710/b1714, b1721/b1726 | 4 (from a landing) / 5 | 12 | 0 | med |
| Z2 hit 3 | 3:51.75 | b1730, b1745 | 15 | 19 | held b1746-48 (diff 2.0, 2.0, 3.7) | med |
| Z2 hits 4/5 | 3:52.1 | b1763/b1769, kill b1775 | 6 / n/r | 24 / **6 (disagrees with 12-13)** | 0 | med |
| P hits 1/2/3 | 1:01.6 | a348/353, a363/369, a376/391 | 5 / 6 / 15 | 16 / 22 | 0 | high |
| Archer hit 3 | 1:10.2 | C a870 | – | – | thrust a870-871 (diff 8.5) | med |

**Hit 3 has two outcomes.**

| targets | what the target shows | hold | sweep starts | target after |
|---|---|---|---|---|
| Z1, Z2 | yellow icon overhead and a cyan ring at contact | 3 frames | C+4 | lifted |
| P, archer | neither | none | C+1 to C+2 | not lifted |

## 2. Kill versus hit
| instance | C | contact to debris | conf |
|---|---|---|---|
| Z1 | a1209 | 0: in chunks at C, intact at a1208 | high |
| Z2 | b1775 | 2: red silhouette until b1776, debris at b1777 | high |
| Archer | a629 | 0 | high |
| P | a412 | 0 | high |

**What a kill adds**
- The body bursts into dark chunks with a large blood spray.
- The spray leaves a permanent splat on the wall (a1236).
- A cyan cell orb pops out at +8 frames (a1217) and +10 (a639), with gold and blue gem streaks.

**What a kill does not add:** a longer freeze, slow motion or a different number style.

## 3. Reaction to a non-killing hit (Z1)
Push is the world-x centroid, with the camera tracked on the tile layer.

| instance | flash: red, then orange | pose | push | conf |
|---|---|---|---|---|
| a1149 | a1149-1153, 5 frames | upright recoil a1149-1157 | −3 px (0.02 H) | high |
| a1162 | a1163-1167, 5 frames | recoil | −3 px (0.02 H) | high |
| a1185 (hit 3) | a1185-1190, at least 6 frames | lifted 40 px (0.25 H), airborne to a1208 | −40 px (0.25 H) | med |

## 4. Dodge roll
Distance is measured on the head, with the camera checked by tile tracking.

| instance | src | frames | total | distance | conf |
|---|---|---|---|---|---|
| A | 1:19.9 | a1449 to a1468, running a1469 | 20 | 194 px = 1.21 H; 232 px = 1.45 H from a1448, which includes a facing flip | high |
| B | 3:33.6 | b656 to b676, standing b677 | 21 (no input followed: upper bound) | 224 px = 1.40 H | med |

No third roll was found in segments a and b.

## 5. Crit, stomp, roll-cancel
None was found in segments a and b. No number is styled as a crit, and "Go down" is a platform drop.

## Screen shake and damage numbers
**Screen shake.** None that oscillates. Camera steps on contact frames are +5 px (a1185, a1209), +11 px (b1726) and +6 px (b1769), against normal follow steps of 0-4 px (a) and 4-8 px (b). Cause not resolved.

**Damage numbers.** White, rising and fading. "24" runs from a1149 and is legible to a1180. "36" runs from a1185 to about a1216. Kill "24" runs from a1209 to about a1234. The ends are not resolvable to the frame.

## Not captured by the numbers
- **Hits 1 and 2:** a whole-body red silhouette and a 9-frame recoil carry the weight; time does not stop.
- **Hit 3:** a full-screen yellow sweep.
- **Kills:** the body shatters and the blood stays.
- **The roll:** a long, low dive with a blue trail.

**Strips:** `frames/ref/dead-cells-{string,kill,reaction,roll,camera-numbers}.png`.
