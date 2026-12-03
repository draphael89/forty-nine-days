# Test harness contract

Every agent tests the game without a person, through one debug handle on `window.__game`
and the headless tools in `tools/`. The engine must implement this contract exactly; the tools
depend on it.

## URL flags (index.html)

| Flag | Meaning |
|---|---|
| `seed=<int>` | run seed (default: fixed constant in dev, random from the clock only in shipped play) |
| `paused=1` | boot paused: nothing advances until `__game.step(n)` or `__game.pause(false)` |
| `scene=title\|hub\|dive\|room\|death\|boss\|gallery` | start scene (default `title`). R4: `dive` plays day 1 and lands in the first room by itself; `room` starts on day 2 unless `day=` is given; `boss` / `gallery` still fall back to the test room |
| `realm=<id>&room=<id>` | which room for `scene=room` (R4 rooms: `lantern_street`, `ash_stair`, `incense_garden`, `test`, `test2`; `scene=hub` takes `room=hub` (default, the Ford of Lamps) or `room=hub_placeholder`) |
| `x=<px>&y=<px>` | spawn position override |
| `view=final\|lit\|albedo\|normal\|height\|emissive\|light\|shadow\|fog\|layer\|material\|occluder\|depth\|bloom\|water` | debug view shown on screen (`__game.views()` is authoritative; `lit` = composite before the palette snap) |
| `nohud=1` | hide HUD |
| `day=<n>&option=<k>` | R5: with `scene=room` and no `room=`, start a director run on itinerary day n through door k (INTEGRATOR R5 passes `option` through main.js) |
| `q=low\|med\|high` | quality tier. R5: `high` adds contact-hardening point shadows (render.mjs `q-high`); the radiance-cascades stub is gone. With no `q`, the saved Quality setting applies |
| `save=0` | saves and settings live in memory only (R3). Use it whenever a browser profile is reused: saved deaths, seen lines and settings change hub HUD text and dialogue, so frames differ across loads otherwise. The gate tools use fresh profiles |
| `mute=1` | no audio |
| `god=1` | player takes no damage |

## `window.__game`

```
ready: boolean                       true once the first frame has rendered
pause(on: boolean): void             stop/resume the real-time loop. Handled OUTSIDE the sim tick
                                     (a pause key read inside the tick can never unpause).
paused(): boolean
step(n = 1): void                    run exactly n fixed 60 Hz ticks synchronously, then render once
render(): void                       render the current state without advancing
capture(view = 'final'): string      PNG data URL of the 640x360 internal frame for that view
hash(view = 'final'): string         FNV-1a hex of that frame's RGBA bytes (determinism checks)
views(): string[]                    available debug views
setView(view: string): void          what the canvas shows
input.hold(action) / input.release(action) / input.tap(action) / input.releaseAll()
actions(): string[]                  left right up down jump attack special dash interact skill1 skill2 heal pause map
info(): object                       JSON-safe: { scene, realm, room, seed, tick, fps, cam:{x,y},
                                     player:{ x, y, vx, vy, state, hp, maxHp, facing, grounded, anim, frame },
                                     enemies:[{ id, type, x, y, hp, state }], boss?:{...}, run?:{...} }
goto(scene, opts?): Promise<void>    e.g. goto('room', { realm: 'ossuary', room: 'r03', seed: 7 })
cheat(cmd, ...args): any             'god' | 'kill-all' | 'hp' n | 'boon' id | 'heal' | 'teleport' x y
                                     R5: 'day' n k (a run day) | 'itinerary' | 'warp' reward|door0|door1|<trigger> | 'boss-hurt' n
                                     (damage through the room boss's own path) | 'boss-phase' n (the Knot) | 'knot-release' (Knot P3:
                                     every segment let go -> clear light, Reflection, ending) | 'meta' {merit,beads,incense,links,lamps}
perf(): object                       { fps, frameMs, simMs, renderMs, drawCalls, lights, quality }
```

**Extra `info()` fields (R3):** `paused` (loop pause flag), `requestedScene` (what `goto`/the URL asked for;
`scene` is what is shown), `stubs` (see below), `shell` (transition, menus, toast, save, settings, audio, ui),
`render` (renderer stats: lost, restores, palette, view, polar counters, ...). Extra `perf()` fields: droppedMs,
chunks, instances, scale, rooms, roomSetValid.

**Render counters are not sim state.** `info().render.polarRebuildsTotal` and `perf().drawCalls` grow with every
render, including the re-renders inside `capture()` / `hash()`. A step(1)-per-call run and a bulk step(n) run
with identical frames differ there. Tools that compare `info()` JSON must drop `render.*` (and `fps`, `paused`);
read `drawCalls` only in a real-time session.

**Context loss:** while the WebGL context is lost, `capture()` and `hash()` THROW ("cannot read a frame while the
WebGL context is lost") instead of returning a black frame; `info().render.lost` says so. `step()` still advances
the sim. Pause keys are ignored while lost, and the pause menu follows the loop: any resume (Esc/P,
`pause(false)`, context restore) closes it; harness pauses never open it.

**Stubs.** Contract members that exist but are not backed yet announce themselves ONLY in `info().stubs`
(name -> why), never on the console. At R3: `scene=boss` and `scene=gallery` (and `goto` of either) fall back to
the test room; `cheat('kill-all')` returns `{ killed: 0 }`; `cheat('boon')` returns an error object; `player`
(placeholder rig), `enemies` (always `[]`), `music`, `npcs`, `room:hub`. Check `info().stubs` before trusting
a result that touches one of these.

## R4 additions (slice integration)

**Cheats:** `warp <trigger id | door id | spawn id | 'exit'>` (stand at a named place of the current room; `'exit'` = the exit
door, right side first; returns `{ x, y, kind, side?, id? }`), `flow <from> <event> [to]` (reroute one flow edge, `''` restores;
returns `{ log, reroutes }`), `hud { joss, embers, emberT, swapCd, masks, activeMask, affliction, day }`, `boon-offer [light]`,
`hurt [n]` (damage through the Fading-health path, ignores i-frames and god), `kill` (the hero dies through the combat kit:
kneel, dissolve, then the death scene 88 ticks later), `kill-all` (live: kills every enemy in the room, `{ killed }`),
`menu pause|settings|close`. `hp 0` also kills through the kit. `god` makes enemy boxes and hazards miss the hero.

**info():** `enemies: [{ id, type, x, y, hp, state, sub, facing, elite, trait, rim, token }]` (live),
`run { day, realm, hp, joss, embers, masks, swapCd }`, `shell.flow { log, reroutes }`, `shell.dive { t, phase, reduced }`,
`shell.death { phase, ... }`, `shell.title { sel, item, confirm, canContinue }`, `shell.play { fading, combat (kit.info: atk,
phase, frame, comboNext, ember, joss, dead, deadTicks, stats { hits, damage, crits, kills, lastStop, lastTrauma, hurts }),
cfx, wave { now, last, alive, cleared }, feel { stops, frames, lastStop, lastTrauma, hitstopLeft }, zone, dialogue, card,
heartRadius, dead }`, `render.{ water, ripples, shimmer, post, lookDropped }`.

**Stubs left at R4:** `scene=boss|gallery`, `cheat:boon`, `music`, `hud:run` (masks, swap, affliction and boon cards are
display-only). `player`, `enemies`, `npcs`, `room:hub` and `room:lantern_street` are no longer stubs.

**Hitstop and step(n):** frozen ticks count as ticks (`info().tick` advances, the sim does not). A scripted press made
during a stop is kept (the kit widens its buffers by the gap). Presses during an attack's startup are dropped: a bot that
wants a full combo taps `attack` every 5-6 ticks instead of timing each press.

**Enemies in gates:** rooms with enemy markers fight back. A gate that tests flow rather than combat should set
`cheat('god', true)` for the walk (shell.mjs scene-flow does) or call `cheat('kill-all')`. Doors do not lock.

**determinism.mjs --query scene=title:** frames are identical across boots, but the seed control cannot pass there (the
title is one fixed painting). Use a room or `scene=hub` query for the seed control.

Determinism: with the same URL and the same scripted input, `hash()` after `step(n)` must be
identical across fresh page loads. Every random choice goes through the seeded RNG; nothing in
simulation or art reads `Math.random`, `Date.now` or `performance.now`.

## Tools

| Command | What it does |
|---|---|
| `node tools/serve.mjs --port 5173` | static server for `samsara/` (no cache) |
| `node tools/capture.mjs --query "scene=room&realm=ossuary&room=r01" --script "right:40,jump:1,wait:20,shot:a,strip:12:4:run" --views final,light --scale 2` | headless captures through the handle; see the header of the file for the script grammar |
| `node tools/fal.mjs ...` | the only gateway to fal.ai (ledger + cap); see `tools/README-fal.md` |
| `node tools/determinism.mjs --query "scene=hub&save=0&mute=1"` | two fresh boots, same script, hashes of 3 views at 10 checkpoints + a seed control |
| `node tools/perf.mjs --gpu metal --seconds 14 --walk 2.5 --mash attack --query "scene=room&room=lantern_street&god=1&save=0&mute=1"` | real-time perf; `--walk` / `--mash` (R4) put it in a fight and the report carries enemies / hits / kills / hitstops |
| `node tools/review/compare.mjs --a <capture> --b <reference>` | same-size pair: value maps, palette distance, framing numbers (tools/review/README.md) |
| `node tools/review/strip.mjs --script "right:36" --frames 12 --every 3` | motion strip locked on the hero, plus a world-fixed strip with the camera taken out (`--pre` runs an uncaptured lead-in) |
| `node tools/sheets.mjs --stats` | ramp hops and snapped speckle per painted piece |

Headless browser rules: only Playwright's `chrome-headless-shell` (never the system Chrome),
`--gpu swiftshader` for deterministic captures, `--gpu metal` for performance numbers, and never
broad `pkill`; `tools/cdp.mjs` kills only the browser it started. Critics capture with `nohud=1` (or pass
`--hud-a samsara` to tools/review/compare.mjs) before measuring a frame: the HUD moves the brightest cell, the corner
numbers and p95.

## R4-fix additions (ENGINE-SHELL fixer)

**URL flags:** `day=<n>` now reaches the room scene at boot (it was dropped in main.js). Look keys added (lower-cased in the
URL like every look key): `herohi herolo herorimk` (the hero's light clamp and rim; `herohi=0&herorimk=0` is the R4 look),
`cyanguard` (0 lets environment pixels snap to the reserved soul-cyan steps again), `bloomfar` (1 = the old additive halo over
far planes), `barsoft`, `poolk`, `waterfar waterfarscale waterfarskip waterrefmax watershadowk`.

**Cheats:** `spawn <type> [n] [x] [y]` puts n enemies (`needle_neck | lantern_moth | bone_broker`) round a point (default 60 px
ahead of the hero), for stress and light-cap tests; returns `{ spawned, alive }`.

**info():** `run.hp` and `run.fading` are live (mirrored every tick, not only at doors). `shell.play.leaving` is true from the
tick a door fires until the next room is entered (the hero cannot be hit then). `shell.play.labels` = ticks the one-time HUD
labels have left. `shell.menu.items` lists the pause menu's items while it is open. `shell.failed / lastError` appear after a
scene failed to enter (the manager fell back to the hub). `render.lightsDropped` = in-view lights that lost their place to the
tier's cap this frame; the order is `lights.js select()`: squared distance from the view centre over summed intensity, ties by
insertion order, so far, dim lights at the frame's edge go first. `render.shrunk` is true while the window is smaller than
640x360 (the frame is then shrunk to fit instead of cropped).

**Title:** input is live from the first tick; `tap:jump` as a capture script's first step starts the journey. Esc does not
pause on the title.

**Days:** a door turns the day only into a room the run has not entered yet; with the slice's three rooms the counter ends at 4.
Day 49 is the cap (`DAY_LAST`); there is no ending behind it yet.

**Death:** the death is counted and saved on the tick hp reaches 0 (`info().shell.save.deaths`), 88 ticks before the death scene.

**Gate:** `node tools/checks/r4fix.mjs` (also run by `tools/check.mjs`). **Blind A/B hand-off:** `tools/review/blind-kit.mjs`
(tools/review/README.md §3).

## R9 additions (art audit follow-up)

**Look keys** (lower-cased in the URL): `shaftsoft` (1 = the soft grate shaft the preta rooms use; 0 = the hard-edged
shaft), `glowlit` (warm emitter light on play-side paint; 2 in the preta rooms, 0 elsewhere) and `lightk` (multiplier on every point light; 1 in
every room). The preta rooms' old look: `shaftsoft=0&shaftbands=3&landbands=3&barsoft=0.6&shaftk=0.35&landk=0.9&shaftnoise=0.4&glowlit=0`
(`barsoft=0` outside Lantern Street, Ash Stair and Incense Garden). Verdicts: `docs/reviews/round-9/LIGHT-BUILD.md`.

**Gate:** `env-shaft-rim` in `tools/checks/envframe.mjs` (no shaft light along a room's rim).
