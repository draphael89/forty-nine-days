# Hades: measured combat timings

**Source:** https://www.youtube.com/watch?v=mClTZd2-kB8, "Hades: Escaping Tartarus (New Save File, No Commentary, All Dialogue)", uploaded 2025-07-14, after patch 040.
**Format:** 360p scout; 1080p60 (fmt 299) at 0:20–1:06 ("room 1", no boons; 46 s, 1 s over cap), 2:52–3:07, 3:49–4:04, 7:03–7:18; 720p60 at 14:04–14:49. Room-1 #n ≈ 0:20 + n/60 s.
**60 fps:** 3.3–3.5% duplicates in moving 400-frame windows: true 60 fps. Capture stalls where nothing moves, torches included: #155–166, #420–432, #917–937, #985–1002, #1835–1866. 30 fps stretches: #1925–1937, #2336–2356. Only the number tails (section 5) overlap one (±1 frame).
**How:** cam = camera shift plus frame difference (pause: 0–1 px vs 7–9; difference ≈3 vs 10–16; duplicate 0.3); px = pixel count; trk = tracking. Contact = red-flash frame with a new number. Pause count = near-zero frame steps; the held image starts at contact+1.

## 1. String and hit pause (hades-hitstop)
| hit | contact | pause | count | how | conf |
|---|---|---|---|---|---|
| 20 dmg, 0:20.7 | #44 | #46–47 | 2 | cam | H |
| 20, 0:25.7 | #340 | #342–343 | 2 | cam | H |
| 20, second thug of one swing | #601 (first #599) | #602–604 | 3 | cam | M |
| 20, 0:33.7 | #820 | #822–823 | 2 | cam | H |
| 25 overhead, 0:58.7 | #2325 | #2327–2328 | 2 | difference, eye | M |

20-damage swing to 25-damage overhead: #44→72 = **28 frames**, #2299→2325 = **26** (eye, H). No third hit found; blade numbers are all 20/25 except an unexplained 22 (#2010). The pause is a slow-down, not a freeze: outlines still change slightly.

## 2. Kill vs non-kill (hades-kill)
| kill | contact | pause | body gone | cloud gone | conf |
|---|---|---|---|---|---|
| 25 dmg | #72 | #74–77 (**4**) | #83 (+11) | #100–105 | M (difference, eye) |
| 20 | #2393 | #2396–2398 (**3**) | #2403 (+10) | #2432 (+39) | H |
| 20, smaller enemy | #1219 | #1222–1224 (**3**) | — | — | M |
| 20 | #2054 | #2057–2059 (**3**) | — | — | M |
| 28, clear C (boons) | #471 | #476–477 (**2**), from contact+5 | — | — | M |

Same flash as a non-kill. Room-1 kills hold 3–4 frames against 2; the body crumbles into rising chunks over a magenta floor cloud.

## 3. Non-kill reaction (hades-numbers-reaction)
- **Flash:** the whole sprite turns flat red, about RGB(220,40,37), for **1 frame** (#44, #340, #2299, #2325; px, H). At #601 it lasts 4 frames, inside a pause.
- **Push:** 14 px over #2329–2333 after #2325 = **0.12 of Zagreus's height** (115–119 px) (trk, M). Not resolvable at #340 or #2299.
- **Pose:** no flinch frame (eye, M).

## 4. Dash (hades-dash)
| dash | streak starts | sprite back, already running | count | distance |
|---|---|---|---|---|
| D3, 0:46.7 | #1604 | #1617 | **13** | 323 px, mostly up-screen = **2.5–2.6 heights** (M) |
| D4, 0:37.5 | #1053 | #1066 | 13 | not resolvable (zoom changed) |
| D2, 0:28.1 | #484 | #496–497 | 12–13 | not resolvable (zoom changed) |
| D1, 0:26.2 | #374 | hidden by a pillar | not resolvable | — |

Counts by eye; 13 frames is an upper bound on the time to the next action. One orange fire streak replaces the sprite, with no after-images.

## 5. Damage numbers (hades-numbers-reaction)
Every hit makes a **new** number; the older one shrinks above it, with no tick-up (same-target hits 26+ frames apart). Last faint trace: '20' #2299–2340 (42 frames), '25' #2325–2370 (46), '50' #2359–2400 (42); legible for about 37 (eye, M).

## 6. Chamber clear (hades-clear)
Lands = floor flash (room 1, B) or first bloom (C, D).

| clear | last kill | lands | count | hold |
|---|---|---|---|---|
| room 1, 1:03.8 | #2626 | #2683 | **57** | camera ≤1 px/f, #2638–2682 |
| B, 2:56.2 | #252 | #308 | **56** | run cycle steps every 2–3 frames |
| C, 3:56.8 | #471 | #528 | **57** | camera 0, difference 1–2, #481–510 |
| D, 7:13.5 | #633 | #688 | **55** | camera 0, difference about 2, #647–687 |

Eye, H. No flash at the kill: the world holds, the cloud lingers, a light falls (#2677–2682 with ±3 px camera jitter; #521–527), then a blue bloom. **Death:** not found in 0:00–8:00 or 14:04–14:49 (ends on "Fury Vanquished"); 8:00–14:04 not scouted.

**Shake:** none on 20-damage hits. On 25-damage hits (#72, #2325) opposite floor patches agree: up 5 px, held, swinging to +7 px, settled by contact+9. Vertical only (cam, H).

## Beyond the numbers
- The full-silhouette red flash makes a 1-frame hit unmistakable.
- Heavy enemies barely move; flash, pause and jolt carry the weight.
- A kill crumbles the body in place instead of throwing it.
- A clear: a second of stillness, then a loud blue bloom.
- Old numbers shrink above the newest one and stay readable.
