# Reference: Guacamelee! STCE, launches, slams and kills (measured 2026-12-02)

- Source: https://www.youtube.com/watch?v=IrlG0h6pRAk, "Guacamelee! Super Turbo Championship Edition - Part 1 'Intro & Forest del Chivo' - Pure Gameplay".
- Downloaded: a full-length 360p scout of **82 MB, over the brief's 40 MB cap** (it pulled the stream with audio). Three 1080p60 video-only segments (format 299, 56 MB): church 5:58-6:22, upper 16:30-17:10, arena 18:00-18:28. Source time = start + (index-1)/60.
- **60 fps check: mixed cadence.** Duplicates run 25.7 %, 41.5 % and 24.9 % of 5520 pairs, irregular with runs of alternation. Counts are in 60ths but resolved only to ±1/30 s. A freeze is counted only where the fighters hold while the rest of the screen still changes; a capture duplicate is identical everywhere.
- Juan's height is about 238 px in the church (ch362) and 160 px in the arena (ar447). "Juan" means that height in the same frame.

## 1. Punch string on a basic (green) skeleton

| inst | source | contacts | gap | hit stop | push | how | conf. |
|---|---|---|---|---|---|---|---|
| arena hits 1-3 | 18:04.8 | ar288, ar293, ar307 | 5, 14 | hits 1-2: not resolvable (2 f at most). Hit 3: pose held ar308-318 while the smear fades (a slow-down) | feet ≤ about 20 px (0.13 Juan); skull snaps back 50-135 px (0.3-0.8) | box diffs, ruler | medium |
| church hits | 6:04.0 | ch362, ch368, ch372 | 6, 4 | ch363-366: **4 distinct** near-frozen frames; none on the next two | hidden by overlap | box diffs | medium |

- Hit flash: no whole-body flash. A yellow-white spark appears at the fist, about 85 px wide (0.5 Juan), and the skull switches to X-eyes.
- Strip: `guacamelee-string.png`.

## 2. Enemy in the air

| inst | source | frames | height | airborne | pose | conf. |
|---|---|---|---|---|---|---|
| A1 dash-punch knockback | 18:03.7 | ar226 to ar252 | lowest body point about 170 px (1.1 Juan) above the floor at ar234-238 | 26 f | tumbles about half a turn: tilted (230), flat on its back (234), feet up (238), then lands lying | medium |
| A2 Rooster Uppercut | 18:06.1 | flash ar362-366, lifted from ar376 | about 160 px (1.0 Juan) above the floor at ar400 | 86 f or more (leaves view at ar452) | tilted; Juan's air grab holds it, then flings it up-right | low-medium |
| A3 throw over the head | 6:03.2 | held ch318-327, arc ch328-334 | over Juan's head | 6 f of arc | rigid and horizontal, swung through about 180° | medium |

A hit or grab in the air changes the pose (A2). No airborne enemy stays upright. Strips: `guacamelee-air.png`, `guacamelee-throw-impact.png`.

## 3. Ground impact

| inst | frames | trail | impact | conf. |
|---|---|---|---|---|
| throw slam (church) | arc 328-334, impact 334 | white arc smear along the swing | Dust cloud ch334-346, 450 px or more wide (1.9 Juan). No bounce. No freeze on impact. Camera shake **vertical only**, ch333-360 (27 f), between -14 and +13 px (patch track, score 0.95 or higher) | high |
| A1 knockback landing | 252 | none | lies flat with small debris. No bounce. Camera **0 px** | medium |
| third instance | not measured | | | |

- Grab freeze before the throw: ch321-326, **6 frames**. Both fighters are still while the rest of the screen animates, so this is a real freeze and not capture duplicates.

## 4. Kill

| inst | contact | what it adds | body gone | conf. |
|---|---|---|---|---|
| K1 church | ch378 (6:04.3) | white/pink/orange starburst ch379-385, wider than the 470 px crop (2 Juan or more); shockwave ring ch386-395; coins fly out; skeleton breaks into loose bones plus a skull pickup; "Skeleton Smashed!!" text; camera 0 px | bones fade ch592-609, gone by ch612: **about 234 f** | medium |
| K2 forest | up1111 (16:48.5) | same burst and ring; diagonal camera shake ±12 px, up1111-1129 (18 f) | not followed | medium |
| third | not measured | | | |

The two kills disagree on camera shake. Strip: `guacamelee-kill.png`.

## What the numbers miss

- Jabs barely move the skeleton's feet. The hit reads through its pose: the skull snaps back, the face shows X-eyes and the poncho flares.
- Freezes go on grabs and slams, not on every jab.
- Thrown and launched bodies rotate like rigid boards. Smears, not trails, show the path.
- The slam sells hardest: a big dust cloud and 27 frames of vertical-only shake.
- A kill is an event: a burst, a ring, a coin fountain and bones that stay about 4 s before fading.
