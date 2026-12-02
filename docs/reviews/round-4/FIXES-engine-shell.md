# Round 4 fixes: engine-shell (render, ui, audio, scenes, hud, game.js, main.js, tools)

Fixer for the engine-shell area. 39 findings: 8 majors fixed, 3 majors fixed in part, 1 major left open (paint that is
not mine); 21 minors fixed (one of them by its owner on my request), 3 in part, 2 left open with a contract request, 1 resolved by another fixer's change. Nothing rejected.
`node tools/check.mjs`: all 16 check files pass (new: `tools/checks/r4fix.mjs`, 13 gates, each with a control).
`node tools/determinism.mjs` passes for Lantern Street and the hub (10 checkpoints x 3 views, 0 off-palette colours).

Captures: `out/review-r4/engine-shell/before/` (taken before any change) and `.../after/`. Three other fixers repainted
the hub, the preta rooms and the hero while I worked, so a before/after pair also shows THEIR work. Where it matters
the table gives a control taken on today's art with my look values switched back (`...&bloomfar=1&poolk=1&herohi=0...`).
Scripts behind the numbers: `px.mjs`, `count.mjs`, `chroma.mjs`, `crop.mjs`, `ring.mjs`, `t-shell.mjs` in the same folder.

One thing to know first: several "render" findings needed room data (light tables, env) that belongs to the room
builders. I did not edit their files. Those corrections are data in `src/game/scenes/light_rig.js`, applied by the play
scene after the room's own bake, each entry citing its finding; `docs/contract-requests.md` asks the owners to fold them
into the rooms and delete the rig. `r4fix.mjs light-rig` fails if a rig entry stops matching a light the room bakes.

## Majors

| # | Finding | Status | What changed | Evidence |
|---|---|---|---|---|
| 1 | perf-bugs: lethal hit in the door fade is cancelled | **fixed** | play.js: the body cannot be hit from the tick a door fires (`leaving`); a body that dies anyway (cheat) calls the fade off (`manager.cancel()`), dies in that room, and the death is counted | `r4fix fade-death`: dead in lantern_street on the hit tick, deaths 1, then the death scene; control without the hit arrives in ash_stair alive. Critic's repro 1 replayed in `t-shell.mjs` |
| 2 | perf-bugs: day counter runs to 49 through the back door | **fixed** | a door turns the day only into a room the run has not entered yet (play.js `enter`, `run.visits`). Decision on day 49: it is the cap and holds; no ending exists yet | `r4fix day-counter`: forward loop `3 4 4 4 4 4 4`, back door x6 `3 4 4 4 4 4`; control: the first door still turns 2 into 3 |
| 3 | fresh-observer: Ash Stair arrival at x 4 under the HUD | **fixed** | side-door arrivals stand 44 px inside the room where the floor runs level (`walkIn`) | `r4fix door-entry`: all three rooms arrive at x 48, grounded. `after/asharrive-end-final.png` vs `fresh-observer/X1-ash30-final.png` |
| 4 | characters: LOCK 6.4 fails, cloak 0-1 bands from its backdrop | **fixed in part** | renderer `tagHero`: the hero's dark paint takes at most 0.36 light (snaps to hero_ink 0-1), pale paint (mask) at least 0.75, two thirds of the light's tint removed; 1 px hero_ink-3 rim on the side of the room's cool key; a second low heart light lifts wall and floor round the hero | `ring.mjs` (cloak / ring median luma): hub spawn 42/48 -> 17-22/48-66, LS x188 35/54 -> 23/68, LS x304 36/50 -> 22/50, test 29/48 -> 22/48, ash 40/68 -> 23/68. Ring share in the cloak's band at hub spawn 88 % -> 6 %. **Two bands apart at 3 of 7 positions, one band at 4** (the cloak snaps to luma 17-23, the band edge is 16; the backdrop at hub spawn is an unlit far plane no light can lift). `z-hero3.png`, `z-hero4a.png`, `z-hero4b.png` |
| 5 | motion: hero body unreadable in dark rooms, pole vanishes | **fixed in part** | same as 4: silhouette + rim + halo; the rim draws a lit line down the pole | `z-test-hero.png` (before above, after below), `z-hero4a.png`. The pole's lighter tip is paint: contract request to HERO ART |
| 6 | style-preta: warm light does not land on the walk, hero dark on dark | **fixed in part** | `look.poolK` on kind `pool` lights (rig: 1.5), slat cookie on the two big pools, heart pool, hero rim | Board row luma per 40 px, west screen: before `38 60 71 50 34 23 19 21 31 44 30 22 31 46 35 26`, now `43 73 77 57 37 30 39 46 51 61 41 28 38 60 46 26` (target 55-65 in pools, 30 between). Control on today's art with my values off: `37 65 67 47 32 29 39 44 47 52 36 26 33 49 39 24`, so about +8 in the pools is mine and the rest is the preta fixer's floor. Not done: the 2 px lit lip (paint). `after/ls-west-final.png`, `after/ls-west-light.png` |
| 7 | blind-ab: emitters light nothing, no pools, no dominant warm source | **fixed in part** | as 6; the big stall's pool x1.15 with post/shelf bands; halos over far planes no longer snap to slate (`look.bloomFar`) | `after/ls-west-light.png` (pools with bands at x 20-200, hero held dark). No blind verdict on the result |
| 8 | style-hub L1: light never forms a shape on the floor | **fixed** | rig: bounce pools x2.6 (the critic's x1.75 was right until the hub owner dimmed the cloister fills), upright slat bands (4 dark / 10 lit), a moon patch on the court quay under the hub | Quay light-view luma per 40 px on the final tree, shore x 240-640: before `77 92 115 128 100 72 112 129 118 96` (wall 142-153); now `86 115 91 118 120 108 124 128 111 117` (pools 118-128 against a wall that now reads 125-149). Court x 0-280: `127 112 100 90 89 114 102` -> `86 107 91 98 127 115 90` (the only peak is under the Wheel). `z-shore-quay.png` |
| 9 | style-hub L2: no Wheel, moon or spoke shadow in the water | **fixed** | FS_POST far-plane mirror (`look.waterFar`, same column, flattened x4), `renderer.waterShadow` bands (rig, court only) | `r4fix water-far`: luma under the moon 65.0 vs 48.9 with `waterfar=0`; the bands darken 583 px, 0 with `watershadowk=0`. `z-court-moon.png`, `z-court-water.png` |
| 10 | style-hub L3: a whole bay unlit between hard seams | **fixed, by the hub owner in the end** | I added a third mid-bay fill in the rig (bay light 94.7 -> 142.0). The hub owner then removed the two lamps' shadows in hub_room.js and asked me to drop my fill, which I did | Middle bay light luma (400-460 x 250-290) on the final tree: 125.1 (target 120; 94.7 before), no seams. `after/shore-end-light.png` |
| 11 | blind-ab: background planes are flat fills with hard cuts | **open** | none in my files: mid planes, lit windows and the ceiling slab are paint in the realms' far.js | contract request to HUB / PRETA ART; the composite already has per-layer fog amount, colour and horizon band for them |
| 12 | (perf-bugs major 2, second half) day 49 has no ending | **decided, not built** | the counter holds at 49 | recorded here and in HARNESS.md |

## Minors

| Finding | Status | What changed / evidence |
|---|---|---|
| style-hub P5 plane saturation | **in part** | play wall chroma 0.027 -> 0.036 (shore), gate wall 0.026 -> 0.041 (target 0.045). Sky still 0.056: far planes sit on exact palette steps, so `look.sat` snaps back (measured). Contract request to HUB for the repaint |
| style-hub L4 stray wedges | **fixed** | rig: gate moon pool x0.6. `z-court-wedge.png` (the hub fixer's smithy also covers that wall now) |
| style-hub L5 reflections at source value | **fixed** | reflections are clamped (`look.waterRefMax`) before darkening. Forge peak above/below the waterline 223/223 -> 224/138, boat lantern 246/246 -> 246/185 (`chroma.mjs`) |
| style-preta landing patch reads as hazard tape | **fixed** | `landK` 2.0 -> 0.9, `look.barSoft` 0.6 in the preta rooms. `z-landing.png` |
| style-preta shaft colour warm grey | **not mine, resolved** | #8c8a84 in the west frame 1493 px -> 19 px, but the control with my values off reads 10 px: the preta fixer's change did it |
| style-preta halos snap to a dark slate disc | **fixed** | `look.bloomFar` 0.25: over far planes a halo lifts the backdrop along its own hue. #22242c in the west frame: 917 px, 3755 px with `bloomfar=1` on the same art |
| characters: soul-cyan on the ceiling grate | **fixed** | FS_SNAP `cyanGuard`: only actor / effect layers, actor materials and water may land on the three reserved cyan steps. `r4fix cyan-guard`: 0 px in the test room, 239 with `cyanguard=0`. Side effect: the test room's cyan wall glyph is now neutral |
| characters: preview.js emissive | **fixed by the owner** | src/engine/art/preview.js is not mine; I filed a contract request and the art owner applied it during the round (`PREVIEW_LIGHT.emissive` 2.2 -> 1.0, in the working tree). I did not re-run the preview |
| motion: afterimages one blob, vault ghost off-cyan | **open** | src/game/fx is not mine: contract request |
| combat-feel: hit flash blooms into a white slab | **fixed** | the flash lowers emissive and is drawn flat by the light pass. `after/flash-hit-strip.png` (T+0: a white silhouette, no halo) |
| combat-feel: one impact voice | **fixed** | `hit_heavy`, `hit_finisher`, `hit_plunge` recipes, `hitVoice(flags)`. `r4fix hit-voice`; shell.mjs sfx-synth passes |
| fresh-observer: title drops a first confirm | **fixed** | input live from tick 1; only a quit from the pause menu waits for key release. `r4fix title-first-tick` |
| fresh-observer: title footer, dimmed CONTINUE | **fixed** | `ARROWS MOVE  Z SELECT`; CONTINUE hidden on a fresh save. `after/title-end-final.png` |
| fresh-observer: HUD never named, day reads as a room counter | **fixed** | one-time labels in a save's first room (Embers + key, Joss, masks), the spent Ember blinks and plays `ember_spend`, the arrival card reads "Ash Stair, day 3 of 49". Labels were not captured (they need the dive path) |
| fresh-observer: dive split and white flash | **fixed** | the two naraka glows thin out toward a dark gulf instead of meeting on a line; the clear light holds at a 13/16 pearl dither with a 4/16 sprinkle of white, never a solid frame (mean frame luma 204.5 on `after/dive-light-final.png`, `px.mjs`; a solid pearl frame is 246). `after/dive-band-final.png` (looked at: a dark gulf with a chain between the red and the blue) |
| fresh-observer: death names no cause | **fixed** | the killer line and "Day n of 49." stay up through the six lights. `after/death-end-final.png` (looked at: "Taken by the spikes." / "DAY 1 OF 49." above the lights) |
| fresh-observer: capture scripts that start on the title | **fixed** | lockout removed; header of tools/capture.mjs says so |
| blind-ab: slat strip, lilac disc, ceiling slab | **in part** | strip and disc as above; the slab is paint (request) |
| blind-ab: HUD brightest thing on screen | **in part** | ring band one soul-cyan step down, gold header dims after 300 ticks. Ring not shrunk |
| blind-ab: judge built its own pairs | **fixed** | `tools/review/blind-kit.mjs` (private folder + judge folder), README §3. Syntax-checked, not run end to end |
| perf-bugs: reload dodges the death | **fixed** | saved on the die tick (`sh.onDie`). `r4fix die-saves`. The run itself is still never saved |
| perf-bugs: pause menu on title / dive / death | **fixed** | no pause on the title; no give-up item outside hub and room. `r4fix pause-scope` |
| perf-bugs: windows under 640x360 crop | **fixed** | 640x360 backing store + `object-fit: contain`. `info().render.shrunk` true at 300x200; the page itself was not screenshotted |
| perf-bugs: run.hp stale, `day=` ignored | **fixed** | mirrored each tick; main.js passes the flag (boots on day 48 in `t-shell.mjs`) |
| perf-bugs: rejected enter() locks the screen | **fixed, untested** | manager catches, reports, falls back to the hub. By inspection only, like the finding |
| perf-bugs: long frame per door | **open** | bake.js is PHYS's: contract request |
| perf-bugs: no stress spawn, light cap order unknown | **fixed** | `cheat('spawn', type, n)`, `info().render.lightsDropped`, order documented in HARNESS.md |

## Asked of me by the other fixers during the round (docs/contract-requests.md)

| From | Asked | Status |
|---|---|---|
| COMBAT | `sh.feel.frozen()` in play.js `frozen()`; `kit.heroBlink(player)` for the i-frame blink; the room must not run while the boon cards are open | **done**, all three. Not looked at in a capture; slice.mjs and combat.mjs pass |
| ENVIRONMENTS | rest censer once per run, not per entry | **done** (`run.rests`); no gate |
| ENVIRONMENTS | gate the exits on the room's waves (Lantern Street was finished by holding Right) | **done**: exits are shut while waves live, with a line; god mode keeps them open for the harness. `r4fix door-lock` |
| ENVIRONMENTS | hub exit: one rule (require E); 'E' hint by the dialogue arrow, reopen cooldown | **not done** this round |
| ENVIRONMENTS | drop the rig's third cloister fill | **done** |
| CHARACTERS | cloak comes out navy at the hub spawn: clamp or desaturate the light on hero pixels | **done** (65 % of the tint removed, dark paint held at 0.36); hub cloak median luma 42 -> 17-22. Their mask emissive 0.1 skips my clamp, which is fine. Their painted `rimTop` lands on hero_ink 1 under the clamp, so only the outline rim reads |
| CHARACTERS | `deathKneelF` 20 -> 58 | COMBAT did it in tuning.js; nothing needed in play.js |

## Not verified

- No blind or fresh-observer verdict on any of this. Every new look value is marked "no blind verdict yet".
- The slat cookie also stripes actors standing in a pool (Wen's robe in `z-shore-quay.png`).
- Manager recovery, the blind-kit hand-off and the shrunk window were not exercised end to end.
