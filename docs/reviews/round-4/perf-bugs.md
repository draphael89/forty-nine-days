# Round 4 critic report: performance and bugs

Critic: PERF + BUG HUNTER. No game files were edited. Scratch scripts, logs and JSON are in
`out/review-r4/perf-bugs/`. Commit under test: `5d716f4` (R4 vertical slice).

## Verdict

The slice is fast and hard to break. On Metal it holds a locked 60 fps in every scene and tier with
about 0.5 ms of CPU and 1-2 ms of GPU per frame, the gates are green, about 103,000 ticks of seeded
input fuzz found no geometry, one-way, stuck or soft-lock failure, there were no console errors or
warnings anywhere, and neither the JS heap nor the GL object count grows over 192 room changes.

It is not clean. One real state bug was found (a lethal hit during the door fade-out is cancelled and
the hero arrives in the next room alive on 1 HP; reproduced with a real Needle-Neck bite), plus two
flow exploits that follow from the already-known unlocked doors (free repeatable rest heal, days
advancing with no combat), and a handful of minor items. The shipped rooms never hold more than 5
live enemies, so the 6+ load was measured on a synthetic 11-enemy Lantern Street (all three waves
at once): still a locked 60 fps.

Machine note: every number below was taken while other agents loaded the machine (load average
55-88 on this Mac). Metal numbers were stable across two runs anyway; the SwiftShader numbers are
inflated by that load.

## 1. Performance (Metal, real time, 1280x720, scale 2)

Tool: `out/review-r4/perf-bugs/rt-perf.mjs` (rAF deltas collected in the page, `__game.perf()` and
`info()` sampled every 200 ms, then 120 paused `render(); gl.finish(); readPixels` rounds to bound the
GPU cost, which the vsync-capped frame interval cannot show). Each row was run twice; averages of the
two runs agreed within 0.05 ms on sim and render CPU (the table shows the worse run).

| Scene | q | enemies (live) | frame ms min / avg / max | frames > 20 ms | sim ms avg (max) | render CPU ms avg (max) | render + gl.finish ms avg (p95) | draw calls | lights | shadow lights | instances |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Hub, walking 8 s | low | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.16 (0.22) | 0.37 (0.51) | 1.2 (1.8) | 11 | 16 | 0 | 1056-1066 |
| Hub, walking 8 s | med | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.16 (0.22) | 0.36 (0.40) | 1.3 (2.1) | 15 | 18 | 2 | 1056-1064 |
| Hub, walking 8 s | high | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.16 (0.20) | 0.37 (0.41) | 1.5 (2.2) | 15 | 18 | 2 | 1056-1065 |
| Lantern Street, wave 0, standing in the fight 7 s | low | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.12 (0.17) | 0.33 (0.37) | 1.1 (1.6) | 10 | 16 | 0 | 664-689 |
| same | med | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.16) | 0.33 (0.37) | 1.4 (2.0) | 14 | 22-26 | 1 | 664-689 |
| same | high | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.16) | 0.33 (0.39) | 1.4 (2.1) | 14 | 22-26 | 1 | 667-689 |
| Lantern Street, wave 1, standing 7 s | low | 4 (list shows 6) | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.15) | 0.32 (0.36) | 1.1 (1.6) | 10 | 16 | 0 | 683-742 |
| same | med | 4 (6) | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.23) | 0.33 (0.36) | 1.4 (2.0) | 14 | 21-29 | 1 | 682-744 |
| same | high | 4 (6) | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.17) | 0.33 (0.36) | 1.4 (2.0) | 14 | 21-29 | 1 | 683-740 |
| Lantern Street, wave 1, mashing attack 6 s | med | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.17) | 0.33 (0.37) | n/a | 14 | 21-31 | 1 | 670-695 |
| Ash Stair, wave 0, standing 7 s | low | 5 | 16.5 / 16.67 / 16.8 | 0 | 0.12 (0.16) | 0.33 (0.36) | 1.0 (1.5) | 10 | 16 | 0 | 493-521 |
| same | med | 5 | 16.5 / 16.67 / 16.8 | 0 | 0.12 (0.15) | 0.32 (0.36) | 1.4 (2.0) | 14 | 25-29 | 0 | 493-521 |
| same | high | 5 | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.16) | 0.33 (0.37) | 1.1 (1.9) | 14 | 25-29 | 0 | 493-521 |
| **Synthetic stress: Lantern Street, all 11 enemies in wave 0**, standing among them 8 s | low | 11 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.23) | 0.43 (0.46) | 1.2 (1.7) | 10 | 16 | 0 | 550-574 |
| same | med | 11 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.20) | 0.43 (0.47) | 1.5 (2.2) | 14 | 30-32 | 0 | 550-574 |
| same | high | 11 | 16.5 / 16.67 / 16.8 | 0 | 0.18 (0.22) | 0.43 (0.48) | 1.5 (2.1) | 14 | 30-32 | 0 | 550-574 |
| same, mashing attack 5 s | med | 10-11 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.22) | 0.40 (0.45) | n/a | 14 | 27-32 | 0 | 530-573 |

- Ticks run equalled ticks expected (±1) and `droppedMs` was 0 in every phase.
- `drawCalls` is per frame (reset each `endFrame`), 10 at low and 14-15 at med/high.
- q=low clamps lights to 16 and turns point shadows off; med and high are the same renderer
  (`q=high` frame is byte-identical to `q=med` at tick 60 in Lantern Street, md5 `023d8e93...` for
  both; low differs). A `high` number is a `med` number, as HARNESS.md says.
- Bigger windows cost nothing measurable: Ash Stair, 5 enemies, q=high at 2560x1440 (scale 4) and
  3840x2160 (scale 6): 16.5 / 16.67 / 16.8 ms, 0 long frames, render + finish 1.7-1.8 ms avg.
- Note, not a finding: on software rendering (`--gpu swiftshader`) Ash Stair ran at 115-160 ms per
  frame at med and low alike, with the sim at about 2/3 speed. That was CPU rasterising at load
  average 88, so it says only that q=low does not rescue a machine with no GPU.
- Room changes: every door entry has one 50-117 ms frame while the veil is black (192 doors in a
  row, one long frame each). The likely cause is the room re-bake and re-upload (`texImage2D` count
  rises by 4 per door, `p6-gpu.mjs`), but I did not profile it and the figure was taken under the
  same machine load.

**How the 6+ enemy load was reached.** The shipped rooms cannot do it: Lantern Street's waves are
3, 4 and 4 and a wave only steps in when `alive() === 0`; Ash Stair has one wave of 5; no cheat
spawns enemies. `info().enemies` showed 6 during wave 1 only because two dead Needle-Necks (`state
dead, hp 0`) stay listed while they dissolve (`perf-dump.json`). So the stress rows set `wave = 0`
on all 11 enemy markers of Lantern Street inside the page (the room objects are not deep-frozen) and
re-entered the room: `wave.alive` 11, 4 Needle-Necks, 4 moths, 3 brokers (`rt-perf.mjs` phase
`stress:lantern_street`, files `perf-stress-*.json`). No game file was edited. At med and high the
light count sat at 30-32, which looks like the cap of 32; with more emitters than that, some enemy
or projectile lights will be dropped, which nobody has looked at yet.

## 2. Gates

| Gate | Result |
|---|---|
| `node tools/check.mjs` | 14 of 14 files pass (133 s wall; slice.mjs 75 s, shell.mjs 25 s, tools.mjs 23 s) |
| `node tools/determinism.mjs --query "scene=room&room=test"` | PASS, 10 checkpoints x 3 views, seed control caught |
| `... --query "scene=hub&save=0&mute=1"` | PASS |
| `... --query "scene=room&room=lantern_street&save=0&mute=1"` | PASS |
| `... --query "scene=room&room=ash_stair&save=0&mute=1"` | PASS |
| `... --query "scene=room&room=incense_garden&save=0&mute=1"` | PASS |

Logs: `out/review-r4/perf-bugs/check.log`, `det-*.log`.

## 3. Bug hunt

### What was run

| Probe | Script | Size | Result |
|---|---|---|---|
| Seeded input fuzz with invariants (embedded in a solid, out of the room, fell through a one-way without down held, no movement for 900 ticks, transition longer than 400 ticks, dead longer than 400 ticks, a non-play scene longer than 3000 ticks, NaN, hp out of range) | `p1-fuzz.mjs` | 7 runs, 103,000 ticks, 161 scene or room changes, all three realm rooms, hub, title, dive, death | 0 geometry, one-way, stuck or soft-lock violations; 0 console errors. Longest transition 25 ticks, longest death 107 ticks |
| Real keys in real time, audio on (CDP `Input.dispatchKeyEvent`) | `p2-live.mjs` | full loop title to rebirth, 3 reloads, Esc in 7 places, blur, corrupt saves, 5 window sizes, 4 context losses | 0 console errors or warnings; findings B4, B6, B7, B9 below |
| Deterministic targeted cases | `p4-targeted.mjs`, `p5-follow.mjs`, `p7b-natural.mjs` | death in fade-out and fade-in, one-ways (stand, attack, drop, jump up, fast fall, plunge, dash), spikes, pit, rest, day cap, boon choice under fire | findings B1, B2, B3, B5, B8 |
| Memory, 200 s of real-time door walks | `p3-mem.mjs` | 192 room changes | heap after forced GC 7.6 MB at 6 doors, 8.00 MB at 18, 8.26 MB at 192 (samples wander between 8.15 and 8.36); no leak |
| GL object count | `p6-gpu.mjs` | 30 doors, 3 full death loops, title and back | textures 26, buffers 2, framebuffers 14, VAOs 2, programs 11 at boot and at the end; no shader recompiles |

Clean results worth stating: one-ways hold under fast fall with down held, plunge, attacks and dashes;
drop-through and jumping up through work; spikes and the pit kill through the normal death path;
save data survives death and reload (deaths, runs, last killer, seen lines); an unparseable save is
quarantined to `fortynine.save.corrupt` and a hand-edited one is clamped; window blur releases held
keys; WebGL context loss and restore recover four times in a row with the room re-uploaded; audio
unlocks on the first key, voices stayed at 4 or fewer, and no audio error was logged (the browser
runs with `--mute-audio`, so this proves no exceptions, not that it sounds right).

### Findings

**B1. Major (new). A lethal hit during the door fade-out is cancelled; the hero arrives alive on 1 HP.**
The scene keeps updating for the 11 ticks of the fade-out (`manager.update`, phase `out`), so the
hero can still be hit. The death handoff waits for `!manager.busy()`, the swap happens first, and
`play.exit()` writes `run.hp = Math.max(1, player.hp)`; the next room then builds a live body from
it. No death is counted.
Repro (run twice, same result: tick 13 `hp 0, state dead, transition out`; tick 53 `ash_stair, hp 1,
state idle, deaths 0`):
`node tools/capture.mjs --strict --query "scene=room&room=lantern_street&save=0&mute=1&seed=7" --script "eval:__game.cheat('god'),eval:__game.cheat('warp'),right:12,eval:__game.cheat(...['god'].concat(false)),eval:__game.cheat(...['hurt'].concat(999)),shot:hit,wait:40"`
Also `node out/review-r4/perf-bugs/p4-targeted.mjs deathInFade`. Those two use the `hurt` cheat.
With a real enemy: `node out/review-r4/perf-bugs/p7b-natural.mjs` moves one Needle-Neck marker to
tile 76.5 beside the east door (in-page edit), puts the hero on 5 HP at x 1256 and walks right after
d ticks. At d = 36 and d = 37 the bite lands with the transition in phase `out`, the body is `dead`
in Lantern Street, and 23 ticks later the hero stands in Ash Stair with hp 1, `dead false`, deaths 0
(`natural-b1.png`: empty HP bar, hero alive). A lethal hit during the fade-in of the new room dies
correctly (`p5-follow.mjs`).
Fix: make the body invulnerable from the tick a door fires, or in `play.exit()` / `manager.update`
route a dead body to the death scene instead of swapping rooms.

**B2. Major (new consequence of a known open item). The rest heal repeats without limit.**
The code comment says "once per visit" and `REST_HEAL_PCT` is marked NOT LOCKED in CHANGELOG.md; the
repeat through re-entry is not written down anywhere I found.
`rested` is reset on every entry to Incense Garden, and doors are free to walk back through.
Repro: `node out/review-r4/perf-bugs/p4-targeted.mjs restExploit` gives hp 10 -> 50 -> 90 -> 100 by
resting, stepping out of the west door to Ash Stair and straight back in, three times, 35 ticks per
trip. Each trip also adds 2 days. Fix: remember the rest per run (or per day), not per visit.

**B3. Known (STATUS.md "doors do not lock on live enemies", CHANGELOG.md "a new player can run
past every fight"); the day counter consequence is new. Days advance with no combat, in either
direction.** The back door counts as a
day, and the three rooms form a closed loop. From the Lantern Street spawn, holding left for 100
ticks puts the hero in Incense Garden on day 3 with all three enemies alive. The fuzz runs drifted to
day 34 this way. Day 49 is reachable in under a minute by stepping in and out of doors and then sticks at 49 forever
with no ending. Repro: `node out/review-r4/perf-bugs/p4-targeted.mjs dayCap` and `p5-follow.mjs` (day 48 ->
49 -> 49 -> 49). Fix: lock exits until `room:clear`, make the entry door one-way, or do not turn the
day on a room already visited.

**B4. Minor. Reloading during the 88-tick kneel and dissolve avoids the death.** The save is written
only when the death scene starts. Repro: `p2-live.mjs loop` (step `reload-mid-kneel`: deaths stays 1,
runs 2). By inspection only, "Give up this life" in that window does the same (`onQuit` drops the run
without touching `meta.deaths`). The run itself is never saved (`save.run` is
always null), so closing the tab mid-run also returns to the hub with no death counted. Fix: write
the death when hp reaches 0.

**B5. Minor (latent). The boon choice does not stop the room.** With the choice open the hero is
input-locked while enemies keep attacking: 100 -> 50 HP in 600 ticks, then death, with the cards
still on screen. Only `cheat('boon-offer')` opens it today. Repro: `p4-targeted.mjs choiceUnderFire`.
Death does close it and the death scene follows, so it is not a soft-lock. Fix: freeze the sim (or
make the hero invulnerable) while `choice.open`.

**B6. Minor. Esc opens the run's pause menu on the title, in the dive and on the death screen.**
On the title "Give up this life" is offered and logs `title.quit>title`. Repro: `p2-live.mjs
escTitleDive` and `escDeath`. Nothing breaks. Fix: no pause menu outside hub and room, or a menu
without the give-up item.

**B7. Minor. Windows smaller than 640x360 crop the frame.** At 300x200 the canvas is 300x200 showing
the centre of the 640x360 frame; the HUD and the hero are off screen
(`out/review-r4/perf-bugs/size-300x200.png`). Repro: `p2-live.mjs resizeLoss`. Fix: a minimum size
message or a fractional downscale below scale 1.

**B8. Minor (harness). `info().run.hp` is stale inside a room, and the `day=` URL flag is ignored.**
`run.hp` is written only in `play.exit()`, so it reads 100 while the body is on 10 or dead (the fuzz
flagged 10 cases; the HUD itself reads the body and is correct). `scene=room&room=incense_garden&day=48`
boots on day 2 because `main.js` does not pass `flags.day` to `goto`; `__game.goto('room', { day: 48 })`
works. HARNESS.md documents both as working. Fix: mirror hp each tick with joss and embers; pass
`day` through.

**B9. Minor (by inspection, not reproduced). A rejected `enter()` leaves the transition in `hold`
forever.** `manager.update` does `r.then(...)` with no rejection handler, so a room that fails to
bake would leave a black screen with input locked. Fix: catch, log, and fall back to the previous
scene or the hub.

**P1. Minor. One 50-117 ms frame per door** (measured under load; cause inferred, see section 1). It
is hidden under the black veil today. Fix when rooms grow: cache the last baked rooms, or bake in the
worker the LUT already uses.

**P2. Minor (harness gap). No supported way to put 6 or more enemies in a room.** I had to edit room
markers in the page. Add a `spawn <type> [n]` cheat or a stress room, and decide what happens when
emitters exceed the 32-light cap.

### Not found

No stuck-in-geometry, no one-way fall-through, no door or transition soft-lock, no audio exception,
no console error or warning in any run, no heap or GL growth. No HUD value disagreed with the body:
checked by eye on HUD crops against `info()` at hp 1, 1.5, 61.5 and 100, Embers 1 to 3, Joss 0 and 7,
days 2 to 49 and the hub bead count (`hud-crops.png`, `sheet1.png` to `sheet5.png`). One visual note
for the HUD owner: in Incense Garden the day label sits on top of the bright ceiling grate
(`day49.png`).
