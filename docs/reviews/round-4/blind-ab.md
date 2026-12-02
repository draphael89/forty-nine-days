# Round 4 — blind A/B against the quality bar

Critic: blind-ab. Scratch: `out/review-r4/blind-ab/` (captures `cap/`, pixelized Emberwick `ref/`,
pairs `pairs/` + `key.json` + `answers.json`, compare boards `cmp/`, zoom crops `crops/`).

## Verdict

**Not a clear loss to Emberwick, but still a loss in 2 of 3 Emberwick pairs.** Lantern Street holds
its own against Emberwick's dark emitter-lit room (narrow win) and loses moderately to the bright
craneyard. The hub loses moderately to Mosswake. Against the locked master, Lantern Street is a
clear loss as a picture (expected: the master is a painted target), and that pair is the most useful
list of what is still missing.

| Pair | Ours | Comparator | Better screenshot | Confidence | Our score /10 |
|---|---|---|---|---|---|
| 1 | hub, Ford of Lamps (`hub-a`) | Emberwick mosswake_start | Emberwick | 75 % | 6.5 |
| 2 | Lantern Street, mid-swing (`ls-c`) | Emberwick glowgarden | ours, narrowly | 55 % | 7 |
| 3 | Lantern Street, no HUD (`lsnh-c`) | PIXELGAME_640 (master) | master | 90 % | 5.5 |
| 4 (extra) | Lantern Street, fight (`ls-d`) | Emberwick craneyard | Emberwick | 65 % | 6.5 |

Both left/right orders of every pair got the same answer (`blind-ab.mjs score`: pair 1 B/B, 2 A/A, 3 B/B, 4 B/B).

**Limit of the method.** One judge, and the judge built the pairs, so this is side-randomised but not
truly blind: I knew which frame was ours. Only the side-following check is real. Treat the scores as
one art director's opinion; a win counts only once a second judge who has not seen the key agrees.

## Method

- Ours: `tools/capture.mjs --gpu metal`, seed 7, `save=0&mute=1`, HUD on (Emberwick frames carry their
  HUD); the master pair uses `nohud=1` because the master has none.
  - hub: `scene=hub`, `wait:90,shot:a`.
  - Lantern Street: `scene=room&room=lantern_street`, shot `c` after two swings (tick 205), shot `d` in
    the first fight (tick 306).
- Emberwick: `tools/py tools/pixelize.py <png> --size 640x360 --colors 0` for all five quality-bar
  frames. Mosswake (calm start room) was paired with the hub, glowgarden (dark, emitter-lit) and
  craneyard (bright) with Lantern Street.
- Pairs: `tools/blind-ab.mjs make --scale 1 --seed 4242`, 4 pairs x 2 orders. Every frame was also read at
  2x and in 4x crops.
- Numbers: `tools/review/compare.mjs` with the HUD presets masked.

| Frame | luma p5/p50/p95 | bright band | largest mass | fg ink / rel | speckled | filled |
|---|---|---|---|---|---|---|
| hub-a | 17 / 42 / 112 | 3.2 % | 43 % mid | 0 / 23 % | 7.8 % | 77 % |
| mosswake_start | 31 / 70 / 161 | 22 % | 20 % mid | 0 / 13 % | 6.8 % | 85 % |
| ls-c | 12 / 36 / 114 | 4.0 % | 24 % mid | 18 / 27 % | 7.8 % | 74 % |
| glowgarden | 3 / 20 / 78 | 0.6 % | 46 % dark | 11 / 15 % | 2.6 % | 80 % |
| ls-d | 12 / 44 / 103 | 2.2 % | 26 % mid | 19 / 27 % | 8.2 % | 72 % |
| craneyard | 33 / 62 / 149 | 19 % | 21 % light | 0 / 21 % | 6.0 % | 85 % |
| lsnh-c | 12 / 36 / 114 | 3.8 % | 24 % mid | 20 / 30 % | 7.6 % | 72 % |
| master | 0 / 38 / 104 | 3.1 % | 12 % mid | 13 / 22 % | 30 % | 92 % |

Our frames are on key with the master and are clean (speckle 8 % against the master's noisy 30 %). The two
numbers that agree with the eye: `filled` is 72-77 % against 80-92 % (more of our frame is flat fill), and
our near-black foreground is 18-20 % against the master's 13 %.

## Pair 1 — hub against Emberwick mosswake_start: Emberwick, 75 %

As a player: the hub has the better single idea (moon framed in the broken wheel, lamps mirrored in the
water, a readable place name). Mosswake is the better screenshot: every part of the frame is drawn,
there are five or six depth planes melting into fog, and the layout shows where I can go.

What the hub lacks:
- **The reliquary hall is a tiled grid.** About 45 % of the frame is some 40 identical arched niches in
  rows. Nothing breaks the repeat (no collapsed bay, cloth, damage, size change).
  `crops/hub-wall.png`.
- **The light on that wall reads as camouflage.** Hard-edged warm and grey polygons sit on the stone
  around the lamps, unrelated to distance from the flame. Mosswake's light is one soft fog gradient.
- **Dead left edge.** x 0-50 is a near-black column with a dithered edge, top to bottom.
- **The hero disappears.** A navy figure on navy ruins; only the cyan scarf reads (`crops/hub-hero.png`).
  Emberwick's hero is as small but is a clean black shape against pale fog with one bright eye.
- **Three depth planes, hard-cut.** Flat three-tone mountains, one pagoda silhouette, then the play layer;
  no haze between them. The sky clouds are large flat blobs.
- **One walk line.** Nothing in the frame suggests traversal; Mosswake shows four levels and ladders.
- **HUD weight.** The saturated cyan ring and the large gold title are the brightest, most saturated
  things on screen and pull the eye from the moon. Emberwick's HUD is small and muted.

## Pair 2 — Lantern Street against Emberwick glowgarden: ours, 55 %

As a player: ours tells me more in one glance (a market of skulls, an enemy, a scythe swing, a shaft of
light) and has the stronger colour idea, red lanterns on teal. Glowgarden is the more unified painting:
organic shapes, soft falloff from every mushroom, no repeats. It gives up readability; a third of it is
black.

What glowgarden lacks (the weaker image here): a focal subject, visible threat or action, value range
(p95 78), a hero that can be found at all.

What ours still lacks against it:
- **Emitters that light things.** Glowgarden's mushrooms tint the ground and trunks around them
  (`crops/glow.png`). Our lanterns are bright sprites with a small halo; the awnings, posts and floor near
  them barely change.
- **Organic variation.** Our frame is visibly assembled from a kit: the same skull tower three times, the
  same niche shelf with the same skull and candle in every cell.

## Pair 3 — Lantern Street against the locked master: master, 90 %

The master is a dramatic fight; ours is a tidy street with a small figure in it. Ours is the cleaner
pixel art (the master's speckle would fail LOCK 1.4), and that is the only axis we win.

What ours lacks:
- **Scale and presence of actors.** Master hero about 45 px tall with a 100 px scarf-and-blade line; ours
  about 26 px. Master enemy about 110 px and pale against dark; our needle-neck is about 28 px and brown
  on brown. `crops/ls-hero.png` against `crops/master-hero.png`.
- **A lit floor.** The master's floor carries warm pools under the stalls, a cool pool under the shaft
  and long slat shadows (LOCK 4.4). Ours is one evenly lit plank strip.
- **Warm/cool staging from emitters.** Master: warm left third lit by its stall, cool right two thirds
  lit by the shaft. Ours: warm stalls are stamped evenly across the width, so there is no dominant warm
  source where the action is (LOCK 4.2).
- **A foreground that frames.** The master's pots, post and sagging rope overlap the play space with
  varied shapes. Ours is a straight black band under the floor, the bottom 20 % of the frame, with a few
  blocky trapezoid pots (`crops/ls-floor.png`). It reads as a letterbox.
- **Lantern strings across the frame.** The master hangs one long catenary of lanterns over everything;
  ours has short strings between stalls.
- **Background depth.** Master: skull tower, pagodas, cave wall, each a step hazier with small lit
  windows. Ours: flat teal blobs and three flat pagoda silhouettes.
- **Stall clutter.** Hanging charms, banners, bone piles; ours has shelves with evenly spaced bowls.

## Pair 4 (extra) — Lantern Street fight against Emberwick craneyard: Emberwick, 65 %

Ours has action and colour; craneyard has space: platforms at four heights, chains, ladders, luminous
fog behind everything, and no repeated stamp anywhere. Three faults specific to this frame:
- **The hero is lost in the fight.** Hero, needle-neck and a bench overlap in the light shaft as one dark
  knot; the only readable marks are the magenta ring and the ember disc (`crops/ls-fight.png`).
- **Hazard stripes where the shaft hits the floor** (x 530-590, y 283-290): the slat shadow reads as
  a painted warning strip, not shadow. `crops/ls-d-right.png`.
- **A flat lilac disc behind the right-hand lantern** (x 560, y 100): a painted halo that lights nothing,
  the thing LOCK 4.1 rejects. A dark ceiling slab also sits on top of the skull stack as one flat mass.

## Findings, ranked

1. (major, render) Lanterns and lamps do not light their neighbours; no floor pools, no warm/cool staging.
2. (major, preta) Lantern Street foreground is a 20 % black letterbox band with blocky pots.
3. (major, hero) Hero is dark-on-dark and unreadable in the hub and inside a fight.
4. (major, hub) Reliquary hall: 45 % of the frame is one tiled niche grid with camouflage-like light.
5. (major, preta) Kit repetition: skull towers, niche shelves, stalls are identical stamps.
6. (major, render) Background planes are flat fills with hard cuts; no atmospheric steps.
7. (minor, enemies) Enemies are small and close to backdrop value; no large pale threat as in the master.
8. (minor, render) Shaft landing reads as hazard stripes; lilac halo disc; flat ceiling slab (ls-d).
9. (minor, shell) HUD ring and gold title outshine the scene.
10. (minor, hub) Dead dark column on the hub's left edge.
11. (minor, preta) One flat walk line per frame; no traversal visible.
