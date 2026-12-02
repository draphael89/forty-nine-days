# Round 6 critic report: performance, bugs and audio

Critic: PERF + BUG + AUDIO HUNTER. I edited no game files. Commit under test: `61bb711` (R5 content fan-out).
Scripts, JSON and logs are in `out/review-r6/perf-bugs-audio/`. Every repro below runs from `samsara/`.

Machine note: the load average was 37 at the start, 140 to 157 for most of the session (other agents), and 60 to 75
at the end. Metal frame intervals are vsync-locked and did not move. CPU-side numbers (sim ms, render CPU ms, and
above all the long transition frames in section 3) are inflated by that load.

## Verdict

R5 is fast, stable and clean. Its weak points are room-change hitches and a few missing sounds.

- **Performance.** On Metal every realm combat room, every boss and the hub hold 16.67 ms average frames at
  q=low, med and high. No frame exceeded 20 ms inside a room. Sim time is 0.2 ms and render CPU 0.4 ms.
  GPU time measured with `gl.finish` is about 1 ms.
- **Stress.** A synthetic 17 to 18 enemies per realm still holds 60 fps.
- **Gates.** The six determinism runs pass. One gate file failed only on a load timeout (section 2).
- **Full run.** A god-off scripted run went from title to day 49, through the ending and back to the hub:
  14,305 ticks with no soft-lock and no page error.
- **Other probes.** Save and continue, death, all four endings (true, ordinary, idle, rebirth), shops and 84,000 ticks of fuzz also found no
  soft-lock.
- **Audio.** Every music bed and all 279 SFX recipes are non-silent and unclipped. Music loop seams have no
  click and scene changes crossfade.

The real problems are:

- **(P1)** Every room change costs one long frame of 67 to 317 ms, even on a repeat visit. The first entry
  to the Divided Coil's arena measured 1.23 s.
- **(P2)** The JS heap creeps up slowly over 10 minutes of room changes.
- **(A1, A2)** Three of the four bosses have no intro sting, and several verbs make no sound.
- **(A3)** The shop plays its buy and denied cues twice.
- **(T1 to T4)** Harness and tooling traps.

On q=high: it is real but almost invisible. It is Medium plus contact-hardening point shadows (`pcss`). It
changes 0.1 % of the final frame in Lantern Street and Foundry Floor, and 0 px at the hub spawn. Its cost is
within noise.

## 1. Performance (Metal, real time, 1280x720, scale 2)

Tool: `node out/review-r6/perf-bugs-audio/rt.mjs`. It boots unpaused on Metal and runs
`cheat day N k`. God mode is off; the bot heals every 400 ms, because god mode opens the doors (T1). A
hunt bot walks to the nearest live enemy and attacks, and `kill-all` steps through every wave, including the
Bright door's extra wave. Bosses get 8 s per phase, with `boss-hurt` / `boss-phase` between phases.

The tool records rAF deltas in the page and samples `perf()` and `info()` every 200 ms. It then runs 60
paused rounds of `render(); gl.finish(); readPixels` to bound GPU cost. Only phases whose scene was `room`
in the intended room are counted (column "ph"). The driver is `matrix.sh`; per-run JSON is in `perf/`.

Days (seed 7) were picked for the most enemies a room puts on screen at once:

| Realm | Day and room | Most live enemies |
|---|---|---|
| Preta | d5, Bright Lantern Street | waves of 3 / 4 / 4 + a Bright wave: 4 live |
| Naraka hot | d19, Bright Foundry Floor | 3 |
| Naraka cold | d27, Ice Plain | 3 |
| Deva | d39, Bright Gate of Dusk | waves of 2 / 3 / 4: 4 |

Bosses: d16 Mother of Hunger, d32 Divided Coil, d48 Moha (3 dream enemies), d49 the Knot.

| Scene | q | live enemies (max) | frame ms min / avg / max | frames > 20 ms | sim ms avg (max) | render CPU ms avg (max) | render + gl.finish ms avg (p95) | draw calls | lights | lights dropped (max) | ph |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hub (hub) | low | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.18 (0.22) | 0.47 (0.52) | 1.14 (1.8) | 11 | 14-16 | 5 | 1 |
| hub (hub) | med | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.18 (0.22) | 0.47 (0.53) | 1.46 (2.8) | 15 | 14-21 | 0 | 1 |
| hub (hub) | high | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.19 (0.24) | 0.46 (0.49) | 1.11 (1.5) | 15 | 14-21 | 0 | 1 |
| preta-d5 (lantern_street) | low | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.19 (0.50) | 0.39 (0.47) | 1.14 (2.2) | 10 | 16-16 | 13 | 5 |
| preta-d5 (lantern_street) | med | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.20 (0.55) | 0.44 (0.57) | 1.11 (1.7) | 14 | 17-30 | 0 | 5 |
| preta-d5 (lantern_street) | high | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.20 (0.52) | 0.41 (0.49) | 1.02 (1.3) | 14 | 17-30 | 0 | 5 |
| naraka-d19 (foundry_floor) | low | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.16 (0.47) | 0.39 (0.44) | 0.94 (2.3) | 11 | 16-16 | 12 | 5 |
| naraka-d19 (foundry_floor) | med | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.18 (0.53) | 0.45 (0.50) | 0.88 (1.3) | 15 | 20-27 | 0 | 5 |
| naraka-d19 (foundry_floor) | high | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.52) | 0.43 (0.52) | 1.13 (2.9) | 15 | 20-28 | 0 | 5 |
| naraka-d27 (ice_plain) | low | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.15 (0.46) | 0.39 (0.51) | 0.76 (1.1) | 11 | 8-14 | 0 | 5 |
| naraka-d27 (ice_plain) | med | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.52) | 0.44 (0.52) | 0.88 (1.3) | 15 | 8-14 | 0 | 5 |
| naraka-d27 (ice_plain) | high | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.46) | 0.40 (0.51) | 0.99 (1.4) | 15 | 7-15 | 0 | 5 |
| deva-d39 (gate_of_dusk) | low | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.15 (0.43) | 0.39 (0.53) | 0.69 (1.1) | 10 | 7-13 | 0 | 5 |
| deva-d39 (gate_of_dusk) | med | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.50) | 0.43 (0.67) | 1.41 (3.9) | 14 | 7-13 | 0 | 5 |
| deva-d39 (gate_of_dusk) | high | 4 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.47) | 0.43 (0.55) | 0.88 (2.2) | 14 | 7-13 | 0 | 5 |
| boss-d16 (mothers_larder) | low | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.16 (0.41) | 0.37 (0.47) | 0.67 (1.0) | 10 | 16-16 | 13 | 3 |
| boss-d16 (mothers_larder) | med | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.45) | 0.37 (0.46) | 0.84 (1.3) | 14 | 22-29 | 0 | 3 |
| boss-d16 (mothers_larder) | high | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.17 (0.48) | 0.39 (0.47) | 1.01 (1.4) | 14 | 22-29 | 0 | 3 |
| boss-d32 (coil_chamber) | low | 1 | 16.5 / 16.67 / 16.8 | 0 | 0.20 (0.41) | 0.35 (0.44) | 0.83 (1.3) | 10 | 13-16 | 1 | 3 |
| boss-d32 (coil_chamber) | med | 1 | 16.5 / 16.67 / 16.8 | 0 | 0.20 (0.43) | 0.37 (0.47) | 1.12 (1.7) | 14 | 13-17 | 0 | 3 |
| boss-d32 (coil_chamber) | high | 1 | 16.5 / 16.67 / 16.8 | 0 | 0.20 (0.47) | 0.39 (0.50) | 1.06 (1.5) | 14 | 13-17 | 0 | 3 |
| boss-d48 (throne_of_sweet_sleep) | low | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.14 (0.45) | 0.39 (0.45) | 1.07 (2.8) | 11 | 10-13 | 0 | 3 |
| boss-d48 (throne_of_sweet_sleep) | med | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.13 (0.26) | 0.40 (0.46) | 0.90 (1.3) | 15 | 10-13 | 0 | 3 |
| boss-d48 (throne_of_sweet_sleep) | high | 3 | 16.5 / 16.67 / 16.8 | 0 | 0.14 (0.42) | 0.39 (0.47) | 0.88 (1.2) | 15 | 10-13 | 0 | 3 |
| boss-d49 (hub_of_the_wheel) | low | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.14 (0.40) | 0.39 (0.48) | 1.03 (2.1) | 10 | 16-16 | 6 | 2 |
| boss-d49 (hub_of_the_wheel) | med | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.14 (0.45) | 0.38 (0.46) | 0.89 (1.3) | 14 | 19-22 | 0 | 2 |
| boss-d49 (hub_of_the_wheel) | high | 0 | 16.5 / 16.67 / 16.8 | 0 | 0.14 (0.40) | 0.38 (0.45) | 0.73 (1.4) | 14 | 19-23 | 0 | 2 |

- Ticks run matched expected ticks (within 2) in every valid phase.
- Draw calls are 10 to 11 at low and 14 to 15 at med and high.
- **q=low** caps lights at 16. In Lantern Street, Foundry Floor and the Mother's Larder it drops 12 to 13
  lights a frame (`render.lightsDropped`). That is the tier working as designed.
- **Synthetic stress** (`perf/stress-*-high.json`). The setup is `cheat kill-all`, then
  `cheat spawn` of 14 realm enemies, so the waves still to come step in on top. That gives 18 live in
  preta, 17 in naraka and 17 in deva.
  - All three hold 16.5 / 16.67 / 16.8 ms with 0 frames over 20 ms.
  - Sim is 0.2 to 0.26 ms average (max 0.51). GPU with `gl.finish` is 1.0 to 1.4 ms (p95 2.2).
  - The 32-light cap is hit in preta and naraka, dropping 6 and 9 lights.
- **d49:** only P1 and P2 are counted. In P3 the six doors pull the hero, and the bot does not resist, so
  standing in a door for 40 ticks ended the run as a rebirth. That is the design (knot.js header).
- **q=high is real but marginal.** These are SwiftShader captures after `right:90,wait:30` (`qcmp/`):
  - Med and high differ in 226 px (0.1 %) of the Lantern Street final frame and 200 px (0.09 %) of Foundry
    Floor's. The light view differs in 0.5 % and 0.64 %.
  - At the hub spawn there is no shadow-casting light in view, and the frames are identical.
  - The difference is a softer contact shadow round one stall light (`qcmp/diff-room_lantern_street-final.png`).
  - Cost: no measurable difference from med.

## 2. Gates

| Gate | Result |
|---|---|
| `node tools/check.mjs` | 24 of 25 files pass, 352 PASS lines. `slice.mjs` FAILED: `spawnSync ETIMEDOUT` at the 600 s cap, with the load near 150 and my own jobs running (`check.log`) |
| `node tools/checks/slice.mjs` alone | PASS, 4 of 4 (registry, fight, determinism, death), 109 s wall at load average about 60 to 75. The FAIL above was the timeout, not the game |
| `node tools/determinism.mjs --query "scene=hub&save=0&mute=1"` | PASS (10 checkpoints x 3 views; seed 8 control caught) |
| `... "scene=room&day=5&save=0&mute=1"` (preta, Lantern Street) | PASS |
| `... "scene=room&day=19&save=0&mute=1"` (naraka hot, Foundry Floor) | PASS |
| `... "scene=room&day=39&save=0&mute=1"` (deva, Gate of Dusk) | PASS |
| `... "scene=room&day=32&save=0&mute=1"` (boss, Divided Coil) | PASS |
| `... "scene=room&day=49&save=0&mute=1"` (the Knot) | PASS |
| `capture.mjs --strict` on d16, d24, d32, d48 and d49 (walk, three swings, 60 ticks) | exit 0 on all five, 0 page errors (`strict/`) |

Logs: `det/*.log`, `strict-*.err`.

## 3. Bug hunt

### What was run

| Probe | Script | Size | Result |
|---|---|---|---|
| Full scripted run, **god off** | `node drv.mjs --js rb-full.js --query "scene=title&save=0&mute=1&seed=7"` (bot: `runbot.js`) | title, new journey, dive, days 2 to 49 through real doors, then ending and hub: 14,305 ticks, 58 scene or room changes | 0 bot problems, 0 page errors, `unknownSfx {}` |
| Seeded input fuzz with invariants | `fuzzall.sh` (port of R4 `p1-fuzz.mjs`; explicit `room=` visits, so no mirrored layouts) | 21 rooms (every R5 template and boss arena) x 4000 ticks = 84,000 ticks | 0 embedded, 0 one-way fall-through, 0 still-900, 0 transition or death soft-locks, 0 run-hp desync, 0 page errors. One violation kind, in god mode only (T1) |
| Leave a live fight | `probes.js` | d5, d16, d32, d48, d49, god off, holding into the exit for 300 ticks | every door barred (`shut: true`); the hero cannot leave a live wave or boss |
| Shops | `probes.js` | d14 Incense Garden (stand-in) and d46 Bazaar of Nectar: open, buy broke, buy rich, rebuy, close | works; A3 (double cue), T2 (cheat purse) |
| Esc with shop or boon cards open (real CDP keys) | `escshop.mjs` | shop and boon cards | the pause menu opens over the cards and a second Esc resumes with the cards intact; no lock |
| Save / continue / death | `savetest.mjs` (one browser profile, real reloads) | mid-run reload on d6, reload mid-boss on d16, reload during the kneel, death then reload | all clean (below) |
| Endings | `endings.js` | true (Links 4095 set **before** entering d49, then hold Stillness), ordinary (attack), idle (30 s), rebirth (Pull) | all four resolve and return to the hub |
| Memory and transitions, 10 min real time | `node mem.mjs 10` | 248 room changes (cheat-day cuts over all 48 days + real door walks) | P1, P2 |
| Console errors | every probe above | — | 0 exceptions, 0 console errors or warnings |

Clean results worth stating:

- **Save and continue.** A reload on day 6 of a run gives Title > CONTINUE. Continuing lands in the same room
  on the same day with the same hp, Joss, embers, boons, masks, door path and cleared count.
- **Mid-boss reload.** It restores day 16 in the Mother's Larder; the boss restarts at full hp.
- **Death during the kneel.** The death is counted at once: deaths 1, the run dropped, merit and incense
  paid, the echo recorded. A reload during the kneel cannot dodge it (R4 B4 is fixed). Continue then wakes
  at the Ford.
- **Locked rooms.** The doors of a live wave room and of every boss room stay shut with god off.
- **Endings.**

  | Ending | Trigger | Ending scene | Back at the hub | Record |
  |---|---|---|---|---|
  | true | Links 4095 + Stillness for 480 ticks | tick 666 | tick 1206 | `endings.true 1` |
  | ordinary | attack after the Reflection | tick 360 | — | — |
  | idle | no input for 30 s | tick 2046 | — | — |
  | rebirth | Pull door | through the death scene | — | counted as a death, killer "the pull of a bright door" |

- **HUD and run state.** `run.hp` and the body's hp never differed by more than 1 in 84,000 fuzz ticks.

### Findings

**P1. Major (worse than R4). Every room change has one long frame; the first entry to the Coil arena froze
for 1.23 s.**

`mem.mjs` logged every rAF delta over 25 ms for 10 minutes of room changes. There were 252 long frames in
248 changes, one per change. Median 100 ms; max 1233 ms (first `cut:d32`, coil_chamber).

| Room | First entry | Repeat entries |
|---|---|---|
| coil_chamber | 1233 ms | median 167 ms |
| breaking_floor | 317 ms | median 300 ms |
| mothers_larder | 250 ms | median 200 ms |
| ice_plain | 233 ms | median 183 ms |
| wardens_kitchen, hot_spring | 150 to 183 ms | — |
| lantern_street, foundry_floor, crucible_chain | 100 to 133 ms | — |
| incense_garden | 67 to 83 ms | — |

- Real door walks behave the same (door@foundry_floor -> breaking_floor: 300 and 317 ms).
- The Knot's rebirth -> death scene -> hub change had a 233 ms frame with a 24 ms sim tick (`perf/boss-d49-med.json`).
- Repeat visits are not much cheaper than first visits. The room bake and upload seem to be redone every time
  (`texImage2D` +4 per change, steady; GL object counts flat).
- R4 measured 50 to 117 ms per door. These are worse, but taken at load 140 to 157, so absolute values may be
  2 to 4 times high. The ranking between rooms and "one per change, repeat visits included" are not load effects.

Repro: `node out/review-r6/perf-bugs-audio/mem.mjs 3` (prints the long-frame list; `mem.json` holds the
per-room breakdown). For one hitch, from a hub boot on Metal: `await __game.cheat('day', 32, 0)` while a
rAF-delta logger runs.

Fix:
1. Cache each baked room (layers, atlas pages) by template, mirror and seed.
2. Bake the next day's options in the worker while the current room is played; the doors know them.
3. Pre-paint boss art at realm entry, not at the boss door.
4. At minimum, keep the veil black until the bake is done, so the hitch is never visible mid-fade.

**P2. Minor. The JS heap creeps slowly over many room changes.**

| Point | Room changes | Heap after forced GC (CDP `HeapProfiler.collectGarbage`) |
|---|---|---|
| boot | 0 | 7.64 MB |
| | 20 | 18.23 MB (expected warm-up) |
| | 40 | 19.29 MB |
| | 120 | 20.42 MB |
| | 200 | 20.83 MB |
| end | 248 | 21.07 MB |

- From 40 changes on it rises every sample: about +1.8 MB over 208 changes (about 8.6 KB per change), with
  no plateau yet.
- GL objects do not grow (textures +4 then flat; buffers, framebuffers, VAOs and programs 0 net). The JS side
  holds something per visit.
- Likely suspects: the art caches keyed by room/door strings (`room_run.js` `art(\`door.${set}...\`)`), the
  palette/LUT caches per realm, or the flow log.
- A 49-day run makes about 60 changes, so this costs no player anything today. Over hours of hub/run loops it
  would.

Repro: `node out/review-r6/perf-bugs-audio/mem.mjs 10`, then read `samples` in `mem.json`. Fix: cap or
key-evict the per-visit caches; take a heap snapshot diff between change 40 and 240 to name the holder.

**A1. Minor. Only the Mother of Hunger has an intro sting.**

In the full god-off run, `boss_intro` was requested on entering d16 only. The Divided Coil (d32), Moha (d48)
and the Knot (d49) entries requested none.

- Moha's fight emits `x:boss-intro` (`bosses/moha/fight.js:98`), and nothing listens to it.
- Moha's freeing `x:boss-freed` (`fight.js:373`) also has no listener.
- Death sounds do exist: `coil_die`, `moha_die`, `knot_die`.

Repro: `rb-full.json` `log` lines for d16 / d32 / d48 / d49. Or, with `mute=1`, read
`__game.info().shell.audio.requests.boss_intro` after `await __game.cheat('day',32,0); __game.step(200)`
(stays 0).

Fix: map `x:boss-intro` (and the Coil and Knot starts, `x:boss` 'start') to `boss_intro` or a per-boss
sting, and `x:boss-freed` to the freed interval.

**A2. Minor. Several verbs and events make no sound.**

Grep of every `emit` against every listener and nearby `emit('sfx')`, checked at runtime with `evsnd.js`.
These fire with no listener and no sfx:

| Event | Where emitted | Verb |
|---|---|---|
| `player:wall-slide` | `controller.js:268` | wall slide |
| `player:drop` | `controller.js:279` | drop through a one-way |
| `x:mantle` | `controller.js:322` | mantle |
| `x:shield-hit` | `systems/runtime.js:662` | a shield absorbs a blow |
| `x:lamp` | `runtime.js:272` | — |
| `x:echo` | `play.js:550` | an Echo appears |

Covered, for contrast: special (`ember_spend` + dash + slash), skills (`skill_gore`, `skill_denied`), dash,
jump, land, steps, kills, telegraphs, boons, masks, doors, day turn. `info().shell.audio.unknown` stayed `{}`
over the whole run, so every id requested resolves to a real recipe.

Repro: `node out/review-r6/perf-bugs-audio/drv.mjs --js out/review-r6/perf-bugs-audio/evsnd.js --query "scene=hub&save=0&mute=1&seed=7"`.

Fix: add listeners in `audio.attach`. The recipes exist (e.g. `slide`/`scrape`-type ids, `shield`-type ids
via the keyword fallback).

**A3. Minor. The shop plays its buy and denied cues twice.** One press asks for two voices of the same id at
the same instant (about +6 dB and a phasey doubling).

- `systems/index.js:67` emits `shop_denied`, and `room_run.js:309` emits it again.
- `systems/index.js:72` emits `shop_buy`, and `room_run.js:308` emits it again.
- Measured: `shop_denied: 2` and `shop_buy: 2` per single `ok`.

Repro: `node out/review-r6/perf-bugs-audio/drv.mjs --js out/review-r6/perf-bugs-audio/probes.js --query "scene=hub&save=0&mute=1&seed=7"`
(`shop[].buyBroke.snd`, `buyAgain.snd`). Fix: drop the emits in `room_run.onPick`.

**T1. Minor (harness). God mode opens every door, including boss doors. In the Knot arena the hero then walks
into the void.**

- `shell.play.shut` is `... && !sh.god()`. With `god=1` or `cheat god`, a bot or fuzzer leaves a boss
  room mid-fight: my first perf pass drifted from Moha into the Knot, and from the Knot into the hub.
- The Knot arena's west entry door (`hub_of_the_wheel`, x 0, rows 16 to 18) has no target. With god on, the
  hero walks out to x = -638 and beyond, with no transition: a void soft-lock.

Repro:
`node out/review-r6/perf-bugs-audio/drv.mjs --js out/review-r6/perf-bugs-audio/knotwest.js --query "scene=hub&save=0&mute=1&seed=7"`
(`d49 god`: x 27 -> -638; `d49 nogod`: stops at x 2).

Fix: let `god` affect damage only (add a separate `cheat doors open`), and wall or bar an entry door with
no pair.

**T2. Minor (harness). `cheat hud {joss}` writes `run.joss`, but a room's purse is the body's
(`systems/index.js` `purse()`).** The HUD and `info().run.joss` then show 999 while a purchase is
refused. My first "rich" buy was denied with `run.joss` 999. Fix: make the cheat write the body too.

**T3. Minor (docs). The boss and the Knot's Links are not where HARNESS.md says.**

- HARNESS.md documents `info().boss?`, but the boss lives at `info().shell.play.boss` (`{ kind, alive,
  ending, bar, mode }`, with no position).
- `cheat meta {links}` takes a 12-bit mask (12 means bits 2 and 3, not "12 links"). The Knot reads Links at
  room entry (`play.js:492`), so a `meta` cheat made inside the arena is ignored. My first true-ending probe
  got 'ordinary' for that reason.

Fix: document both, and give `info()` a boss position.

**T4. Minor (tools). `check.mjs` gives each file a fixed 10 min.** Under load `slice.mjs` hit it and the
gate reported FAIL. Fix: scale the timeout or report a timeout separately from a failure.

## 4. Audio (measured, never listened to)

### Music: 8 beds x 2 formats

Script: `node out/review-r6/perf-bugs-audio/music.mjs`, which decodes with ffmpeg at 48 kHz and writes `audio/music.json`.

| Track | Integrated LUFS (ogg / m4a) | True peak dBTP | Samples at or above 0.999 | Silences of 1.5 s or more at -50 dB | File length vs loop + xfade | Seam step / p99.9 step | Hard-cut control step | Quietest 1 s RMS |
|---|---|---|---|---|---|---|---|---|
| title | -19.9 / -20.0 | -6.9 | 0 | 0 | 80.0 >= 76.0 | 0.25 | 0.172 | -28 dB |
| hub | -19.9 / -19.9 | -8.7 | 0 | 0 | 76.0 >= 72.0 | 0.41 | 0.045 | -24.5 |
| preta | -20.0 / -20.0 | -5.3 | 0 | 0 | 80.3 >= 75.6 | 0.35 | 0.007 | -36.3 |
| naraka_hot | -20.0 / -20.1 | -5.8 | 0 | 0 | 84.0 >= 78.0 | 0.14 | 0.043 | -27.3 |
| naraka_cold | -19.9 / -19.9 | -7.0 | 0 | 0 | 88.0 >= 84.0 | 0.01 | 0.006 | **-60.4** |
| deva | -20.0 / -20.0 | -7.9 | 0 | 0 | 87.4 >= 82.2 | 0.37 | 0.112 | -25.0 |
| boss | -20.0 / -20.0 | -7.0 | 0 | 0 | 80.0 >= 74.0 | 0.18 | 0.026 | -34.9 |
| final | -20.0 / -20.0 | -7.5 | 0 | 0 | 84.8 >= 79.2 | 0.20 | 0.126 | -24.2 |

- Every bed is non-silent, unclipped, loudness-matched within 0.2 LU and long enough for its loop.
- **Loop seams.** The game's own `makeLoopChannels` wrap has its largest sample step at the wrap point under
  half of the track's own p99.9 step (ratio 0.01 to 0.41). No click.
- **Control.** A raw hard cut of the same file at L would jump by up to 0.17.
- **m4a.** It decodes with 0 to 1 samples of lag against the ogg, so the AAC priming is trimmed and the loop
  point holds in both formats.
- **naraka_cold** has one near-silent second (-60 dB RMS) in its loop body. That is shorter than 1.5 s, so it
  is not flagged. Worth one listen; it may be the intended sparseness.
- m4a has a DC offset of about 0.002 (-54 dBFS), which is harmless.

### SFX and ambience

Script: `sfx.js`, rendered in the browser on an OfflineAudioContext through the engine's own graph, dry and
with the shipped limiter; output in `audio/sfx.json`.

- **279 / 279 recipes are audible.** Peaks run from -39 dBFS (`murmur`) to -6.8 dBFS (`hit_heavy`).
- 0 samples at or above 1.0, 0 NaN, DC under 1e-4.
- All but four end before the 4 s window. `bell`, `bell_far`, `bowl_far`, `knot_unknot` and
  `clear_light` ring past it by design.
- The high onset steps flagged on `telegraph`, `crackle`, `burn_tick` and `hit_flesh` are noise-burst
  transients, not clicks.
- **Stress stack.** Ten heavy voices within 50 ms (finisher, heavy, crit, two kills, player hurt, boss phase,
  heavy slash, death, plunge) peak at -1.3 dBFS dry and -1.0 dBFS through the limiter: no clip.
- **Ambience.** All 10 beds render with sound (`silence` is silent on purpose). Isolated discontinuities in
  dive, naraka_cold and hub: 0 (`amb2.js`, any step over 8x its local mean).

### Event coverage

- Every id the game asked for in the full run resolved (`unknown {}`), and no track was missing
  (`musicMissing []`).
- Gaps: A1 (boss intros), A2 (silent verbs), A3 (doubled shop cues).

### Live crossfades on scene change

Script: `node out/review-r6/perf-bugs-audio/audiolive.mjs`, run on Metal with audio unlocked by a real CDP key.
An AnalyserNode taps the master output every 50 ms, sampled next to `audio.info()`. Scenes covered: title,
hub, then d2, d16, d17, d25, d33, d48 and d49, then death and the hub.

- Every change selected the right bed: title, hub, preta, boss, naraka_hot, naraka_cold, deva, boss, final,
  none (death), hub.
- The new deck started 100 to 175 ms after the track id changed, well inside the 1.5 s fade-out of the old deck.
- No stretch of 300 ms or more below -60 dB at the master after unlock.
- Master peak 0.48. 0 page errors.
- `audio.preload()` is never called by the game, and the 3-track cache means each realm change re-fetches
  and re-decodes. At 100 to 175 ms that is harmless today.

## Files

`out/review-r6/perf-bugs-audio/` holds the following.

| What | Files |
|---|---|
| Drivers | `rt.mjs`, `matrix.sh`, `drv.mjs`, `sess.mjs`, `fz.mjs`, `fuzzall.sh`, `mem.mjs`, `savetest.mjs`, `audiolive.mjs`, `music.mjs`, `pxdiff.mjs` |
| Page bodies | `runbot.js`, `rb-full.js`, `probes.js`, `endings.js`, `evsnd.js`, `knotwest.js`, `sfx.js`, `amb2.js` |
| Results | `perf/`, `fuzz/`, `det/`, `strict/`, `qcmp/`, `audio/`, `mem.json`, `rb-full.json`, `savetest.json`, `probes.json`, `endings2.json` |
