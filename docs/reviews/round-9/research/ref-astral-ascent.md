# Astral Ascent — frame counts

Source: https://www.youtube.com/watch?v=UfSrh0W0BlA, "Astral Ascent Gameplay Part I Walkthrough [60FPS PC] - No Commentary". Format: H.264 1080p60. Segments: A 2:02.0–2:47 (28.9 MB) and B 3:09.05–3:34 (17.0 MB). Times: A frame i = 2:02.0 + (i−1)/60; B frame i = 3:09.05 + (i−1)/60.

**60 fps check: the gameplay is 30 fps.** Every odd frame repeats the even frame before it (all 1,153 detected duplicates in A are on odd indices). Counts are in 60ths, read on even frames, **±2 (1/30 s)**.

**Scale:** Ayla's standing silhouette is 142 px tall (y 570–712, A1004) in a 1080-px frame (13%). Her silhouette is translucent there, with a faint top. In the arms-up pose at A964 she is 169 px, feet hidden. Treat 142 as approximate. The flying spirit is about 70 px. Strip: `astral-ascent-scale`. The camera moves constantly, so positions are camera-corrected by tracking the ground band.

## 1. Basic string (Ayla vs flying spirit, Fragmented Plains)
| inst | time | frames | count | how | conf |
|---|---|---|---|---|---|
| startup | 2:17.8 | run 942 → crouch 944 → "10" at 948 | 4 f | eye, `astral-ascent-string` | med |
| startup | 2:18.3 | run 976 → slash + "16" at 978 | 0 f | eye | med |
| startup | 2:18.5 | pose unchanged 986–988 → "22" at 990 | 0 f | eye | med |
| contact→contact | 2:18.3 | 978→990 (uninterrupted string step) | 12 f | numbers | high |
| other gaps | | 948→978 has a pause; 990→1014 spans a white-state move | 30 f, 24 f | numbers | — |
| hit stop | 948, 978, 990 | next unique frame: Ayla/enemy diffs 21/25, 18/12, 21/24 | **0 f, no freeze** | diff | high |

## 2. Kill vs non-kill
| inst | frames | count | conf |
|---|---|---|---|
| K1, 2:18.9 | contact 1014 ("36"): the spirit becomes a dark violet orb; white core 1016; ringed orb 1018; a translucent violet bubble swells and fades 1022–1034; gone by 1038 | **24 f** to gone | med |
| K2, K3 | — | not measured | — |

A non-kill hit gives a 2-unique-frame white flash and a tilt. A kill adds the orb-to-bubble bloom. There is no body flight and no freeze. Strip: `astral-ascent-kill`.

## 3. Non-killing hit reaction
| inst | push (world x) | flash | conf |
|---|---|---|---|
| 948 | not resolvable: the enemy was already moving 19–37 px per 2 frames | white 948–950 = 4–6 f | low |
| 978 | 661→639 (976→986) = **22 px = 0.15 Ayla** | glow 978–980 = **4 f** | med |
| 990 | 634→550 (988→1000) = **84 px = 0.59 Ayla** | white 990, half-white 992 = **2–4 f** | med |

The spirit tips over (986–988) and is upright again by 996.

## 4. Dash
**Not found.** Two white or ghostly states were checked and neither is a dash:
- A820–830: Ayla gains only 42 px of world x over 18 frames; she was running at about 10 px per frame before it.
- A994–1010: she stays in place, and HP holds at 248/260, so it is not a hit either. What it is was not identified.

## 5. Enemy telegraph
| inst | frames | count | conf |
|---|---|---|---|
| T1, B ≈3:29.3 | a red "!!" icon with spark marks pops in small at 1214 and is full size at 1216 over a newly spawned hooded enemy; it fades by 1236 while the enemy curls up (1232–1248); a green slash crescent appears at 1252 | **38 f** warning→dangerous | med |

Strip: `astral-ascent-telegraph`. Only one instance was found.

## Screen shake
**Not resolvable.** After 978 and 990 the vertical offset reverses sign (dy −5, +2, 0 and −2, +3, −2), which would fit a 2–5 px shake. The camera also follows Ayla vertically, and after 948 the offset is smooth.

## What numbers miss
- The violet crescent is the impact: there is no freeze and no spark.
- Damage numbers climb through the string (10, 16, 22, 36) and read like a combo counter.
- Enemies keep flying through hits, and pushes are short.
- The kill is a soft bloom that lingers about 0.4 s.
- At 30 fps every pose is held at least 2 frames.
