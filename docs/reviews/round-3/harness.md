# R3 verifier: harness and performance

Verifier: HARNESS + PERFORMANCE (R3), 2026-12-01. No engine files were edited. The scratch scripts are in
`out/verify/` (`lib.mjs`, `det.mjs`, `det-diff.mjs`, `handle.mjs`, `perf.mjs`, `tiers.mjs`, `robust.mjs`, `ctx-probe.mjs`,
`keyb.mjs`, `extra.mjs`, `freeze-probe.mjs`, `perf-tour.mjs`). Each one has a log or JSON file next to it, and every capture named below was looked at.

Machine note: the load average was **39 to 49** during every run, because other verifiers were sharing the machine. The swiftshader runs ran at about 24 fps in real time. The Metal runs held 60 fps.

## Verdict

| Area | Result |
|---|---|
| (a) Determinism | **PASS**: frames match across fresh loads, step granularities and a door round trip. Both negative controls were caught. |
| (b) Handle contract | **PASS for what is built**: all 19 members exist and behave, with 31 checks passed. 4 entries are stubs: `goto('boss')`, `goto('gallery')`, `cheat('kill-all')`, `cheat('boon')`. |
| (c) Performance | **PASS**: the frame interval was a flat 16.67 ms at every tier and size, with 0 frames over 20 ms. The GPU-synced tick plus frame took about 1.1 to 1.4 ms on average. **Caveat**: `q=high` renders byte-identically to `q=med`. |
| (d) Robustness | **PASS** (`robust.mjs` exits 0 with 18 pass; `extra.mjs` adds 2 passes). **Minor bugs**: the pause menu can get out of sync with `loop.paused`; `capture()` silently returns black while the context is lost; the saved Quality setting never applies (confirmed). |

## (a) Determinism

**The stock tool**, `node tools/determinism.mjs`, gave **PASS**. It ran 10 checkpoints × 3 views and they were identical across two boots. The seed-8 control differed (caught). The snap check found 0 off-palette colours in `final`; its control, the `lit` view, had 3480 (caught).
- The same tool with `--query "scene=room&room=test2"` gave **PASS**. Control caught; `lit` had 1925 off-palette colours.
- With `--query "scene=hub"` it gave **PASS**. Control caught; `lit` had 2477 off-palette colours.

**My variation**, `node out/verify/det.mjs` (log in `det.log`), gave **PASS** in 194 s.
- The run used seed 11 and 26 checkpoints over 683 ticks. The script used right, jump, dash, attack, left, heal, special and down. It then teleported to x 1200, walked through the **east door into test2** and walked **back through test2's west door into test**.
- At each checkpoint it hashed **all 14 `views()`** and compared `info()` with `fps` and `paused` stripped.
- **A vs B** (two fresh loads, one `step(1)` per CDP call): identical at all 26 checkpoints, in all 14 views and in `info`.
- **A vs C** (same input, one bulk `step(n)` per segment): identical in frames and in `info`.
- **Room-change ticks**: in both loads the room became test2 at tick 351 and test at tick 521. The fade is advanced by the tick, so the swap lands on the same tick.
- **Control 1**: seed 12 differs at boot and at the end (caught).
- **Control 2**: one extra jump tick at segment 2 makes the hashes differ from checkpoint 2 onward (caught).
- **`goto` vs URL boot**: booting `scene=title&seed=3` and then calling `goto('room',{room:'test',seed:7})` gives the same `final` and `albedo` hashes as a URL boot with `scene=room&room=test&seed=7`. This holds right after the goto (98fe3087/465c2067) and after 90 scripted ticks (35cf3bff/3e511074, x 220). No state leaks from the title scene through `goto`.
- **Finding (minor, fixed in my comparison)**: the first A vs C run reported 8 `info()` mismatches but no frame mismatches. `out/verify/det-diff.mjs` traced every mismatch to `info().render.polarRebuildsTotal`, which was 4 in one run and 3 in the other. That counter is a renderer diagnostic that grows with the number of `render()` calls, not with sim state. Any tool that compares `info()` JSON must strip `render.*` counters.

## (b) Handle contract: `node out/verify/handle.mjs` → PASS (31 pass, 0 fail, 9 notes)

The log is in `handle.log`; the results are in `handle-results.json`.

| Member | Evidence |
|---|---|
| `ready` | `true` after boot. |
| `paused=1` / `paused()` | The tick stayed at 0 over 600 ms of real time. After `pause(false)` it went from 0 to 29 in 700 ms (control). After `pause(true)` it stayed at 29 over 400 ms. |
| `step(n)` | n → tick delta: 1→1, 7→7, 60→60, 0→0, -3→0. On a running loop, `step` pauses it first. |
| `render()` | Hash and tick are unchanged after two `render()` calls. Control: after `step(1)` the hash differs. |
| `views()` | 14 views, a superset of HARNESS.md. The extras are `lit, fog, layer, material, bloom`, which HARNESS.md does not list. |
| `capture(v)` / `hash(v)` | Every view is a 640×360 PNG. FNV-1a computed in Node over the decoded capture equals `hash(v)` for all 14 views. Control: the albedo bytes do not match the final hash. The 14 hashes are pairwise distinct. Contact sheet: `out/verify/views-sheet.png` (looked at: each view shows the expected channel). `capture` advances nothing. |
| `setView(v)` | `extra.mjs`: page screenshots after `setView(v)` for all 14 views are pairwise distinct. The page screenshot changes after `setView('normal')` and comes back byte-identical after `setView('final')` (`screen-final.png` and `screen-normal.png` looked at). `capture('final')` is unaffected while the canvas shows `normal`. An unknown view throws `unknown view 'nope' (have ...)`. |
| `actions()` | Exactly the 14 actions in HARNESS.md, in order. |
| `input.hold/release` | Holding right for 30 ticks: x 82→146, state `run`. After release, vx is 0 and x stays at 150 over 10 more ticks. |
| `input.tap` | Tap jump: y 308→294 within 6 ticks, `grounded:false`, state `apex`. Grounded again after 60 ticks. |
| `input.releaseAll` | Hold left and dash, then `releaseAll`: x stays at 150, vx 0. An unknown action throws a clear error. |
| `info()` | All contract fields are present: scene, realm, room, seed, tick, fps, cam, player{x,y,vx,vy,state,hp,maxHp,facing,grounded,anim,frame}, enemies. It survives a JSON round trip. `boss` is absent. `stubs` lists player (placeholder rig), cheat:boon, enemies, music, npcs and room:hub. |
| `goto` | title, hub, room test2, death, and room with x/y (player lands at 394,173) all work; the captures are in `goto-sheet.png` (looked at). **boss and gallery fall back to the test room** and are declared in `stubs` (exists, not backed). |
| `cheat` | `teleport` works. **god**: 30 ticks on the spikes take hp to 90/100 without it (control) and leave it at 100/100 with it. `hp 37` and `heal` work, read back through `info()`. `kill-all` returns `{killed:0}` and `boon` returns an error; both are stubs because no enemies or boons exist yet. An unknown cheat returns `{error, known:[...]}`. |
| `perf()` | Returns fps, frameMs, simMs, renderMs, droppedMs, drawCalls, lights, quality, plus chunks, instances, scale, rooms and roomSetValid. |
| URL flags | `god=1&x=720&y=336&mute=1&q=low&view=normal&nohud=1` gives: spawn at 714,308; hp 100 on the spikes; `audio.muted` true; quality `low`; view `normal`, also on screen (`url-flags-screen.png`). `nohud=1` changes the `final` hash and leaves `albedo` identical (control). |

Page errors: none in any session.

## (c) Performance: `node out/verify/perf.mjs 3` (`--gpu metal`, `mute=1`, 10 s per run, test room, moving)

The player moves back and forth across the first bay every 1.5 s, jumping every 0.75 s and dashing every 2 s, over x 52 to 369. The room stays `test` and hp stays at 100.

- **Frame time**: an injected rAF timestamp recorder gives the frame-time min/avg/max. `perf()` is an exponential moving average, so it cannot give extremes; I sampled it every 250 ms.
- **GPU-synced time**: the game is paused and `step(1)` plus a 1-pixel `readPixels` is timed 180 times. The `readPixels` forces the GPU to finish.

| Tier, 1280×720 (scale 2) | rAF frame ms min / avg / max / p99 | frames > 20 ms | ticks run / expected | simMs avg (EMA max) | renderMs CPU avg (max) | draw calls | lights | GPU-synced tick+frame ms min / avg / max (3 reps) |
|---|---|---|---|---|---|---|---|---|
| low | 16.5 / 16.67 / 16.8 / 16.8 | 0 ×3 | 606/605, 606/606, 606/605 | 0.08–0.10 (0.14) | 0.19–0.20 (0.25) | 10 | 5 | 0.9 / 1.11–1.14 / 1.8–1.9 |
| med | 16.5 / 16.67 / 16.8 / 16.8 | 0 ×3 | 605/605, 606/605, 606/605 | 0.09 (0.13) | 0.20 (0.25) | 14 | 5 | 0.6–1.1 / 0.77–1.38 / 1.1–3.4 |
| high | 16.5 / 16.67 / 16.8 / 16.8 | 0 ×3 | 606/605, 605/605, 605/605 | 0.09–0.10 (0.14) | 0.20 (0.25) | 14 | 5 | 0.8–1.1 / 1.10–1.38 / 2.4–4.7 |

The sampled `perf()` values are the brief's min/avg/max. `perf()` is an EMA, sampled every 250 ms (40 samples per run; `perf-results.json`). Its `frameMs` was min 16.66 / avg 16.67 / max 16.67–16.68 at every tier in all 9 runs. Its `renderMs` (CPU) ranged 0.15–0.25 and `simMs` 0.05–0.14.

**Whole-room tour** (`node out/verify/perf-tour.mjs`, one 10 s run per tier, `god=1`). The run teleports through 8 stops from x 120 to x 1240, covering the moon shafts, the chain lamp, the second torch and the far bay (`tour-med-end.png`, looked at: two shafts, the lamp and the torch are visible).

| Tier | rAF frame ms min/avg/max | frames > 20 ms | `perf()` frameMs min/avg/max | renderMs CPU min/avg/max | ticks run/expected | draw calls | lights per stop | GPU-synced median per stop (max) |
|---|---|---|---|---|---|---|---|---|
| low | 16.5/16.67/16.8 | 0 | 16.66/16.67/16.68 | 0.15/0.19/0.23 | 610/609 | 10 | 5→3 | 1.0–1.1 (2.0) |
| med | 16.5/16.67/16.8 | 0 | 16.66/16.67/16.68 | 0.15/0.19/0.23 | 609/609 | 14–15 | 5→3 | 1.2–1.5 (3.0) |
| high | 16.5/16.67/16.8 | 0 | 16.65/16.67/16.68 | 0.16/0.20/0.25 | 609/609 | 14–15 | 5→3 | 0.8–1.5 (2.8) |

Cost is flat across the room. The test room has at most 5 lights on screen, so nothing here approaches the 32-light cap.

Larger windows (`node out/verify/perf.mjs 1 1920x1080,2560x1440 med,high`) gave the same result: frames at 16.67 ms with 0 over 20 ms, and ticks matched. GPU-synced averages: med 1.42 ms at scale 3 and 1.27 ms at scale 4; high 1.67 ms and 1.25 ms. droppedMs was 0 in every run, and there were no page errors.

How to read these numbers:
- Headless rAF is capped by vsync, so 16.67 ms only shows that no frames were missed. The headroom is in the synced cost: about 1.1 to 1.4 ms out of 16.7 ms. That figure includes a `readPixels` round trip on a machine at load 40, so it is an upper bound. The STATUS figure of 0.28 ms was measured differently.
- **`q=high` is not a distinct tier.** `out/verify/tiers.mjs` gives identical `final`, `light` and `shadow` hashes for med and high (5f1b0769/33f82e37/54ca257c), and the same draw calls. In `look.js` the only difference is `rc: 'stub'`. Low differs from med (no point shadows, 10 vs 14 draws).
- `perf().drawCalls` counts every render since the last frame start, including capture and hash re-renders. In a paused session after three `hash()` calls it read 45 (low) and 61 (med/high), against 10 and 14 per frame in real time. Read it only in a real-time session.
- The walking runs stay in the first bay, because the wall at columns 34–35 blocks them; the tour above covers the rest of the room. **Gap**: test2's sun room and the hub were not measured in real time.

## (d) Robustness: `node out/verify/robust.mjs` → exit 0: 18 pass, 0 fail, 4 notes; `node out/verify/extra.mjs` → 2 pass, 1 FAIL (the saved Quality bug), 1 note

The log is in `robust.log`; the screenshots are in `robust-sheet.png` (looked at).

- **Resize: PASS.** Seven sizes were set with `Emulation.setDeviceMetricsOverride`: 1920×1080@1, 800×600@1, 641×361@1, 320×200@1, 1280×720@2, 1000×700@1.5 and 1280×720@1.
  - The canvas backing store always equals CSS size × dpr. Scale is a whole number equal to floor(min(cw/640, ch/360)): 3, 1, 1, 1, 4, 2, 2.
  - The `final` hash is identical at every size, and the page screenshot changed at each of the 6 transitions.
  - Below 640×360 the frame stays at scale 1 and is centre-cropped (`resize-320x200@1.png`), so the HUD falls off-screen. Noted, not required.
- **Pause key: PASS.** Real `Input.dispatchKeyEvent` events were used.
  - KeyP: paused, menu open, tick flat over 500 ms. Pressing it again unpauses and closes the menu, and the loop then ran 29 ticks in 500 ms, so there is no burst. Escape behaves the same.
  - The control is unbound KeyB, pressed after a 2 s warm-up: the game is not paused and the tick goes 75→106. (Before the warm-up was added, a slow swiftshader start made this control fail its own threshold.)
- **Focus loss: PASS.**
  - Held a real ArrowRight key: x 88→139, so the player moves (control). After the blur, x stays at 185→185.
  - A tab switch through `Target.activateTarget` fired no `blur` in headless, so the blur was a synthetic `window` blur event.
  - The sim keeps running after blur. HARNESS.md does not require an auto-pause.
  - Scripted holds survive a blur (`input.script` is separate from keys). That is good for agents.
  - **Visibility**: a synthetic `document.hidden` plus `visibilitychange` also releases held keys (`extra.mjs`). Control: x 135→179 while held, then 182→182. A real hidden page cannot be produced in headless.
  - **Freeze and resume, no catch-up burst: PASS** (fresh session, lifecycle errors not swallowed).
    - Before the freeze the loop ran 60.2 ticks/s. The page was frozen for 1.5 s with `Page.setWebLifecycleState`.
    - The tick advanced 102→104 across the freeze. After resume it ran 60.0 ticks/s, and the largest jump between 50 ms polls was 7 ticks: one capped catch-up frame of 5 plus normal ticks.
    - droppedMs went 167→333. The resumed frame's dt is capped at 250 ms; 5 ticks run and the rest is dropped.
    - Headless caveat (`freeze-probe.mjs`): after `active`, headless leaves the page `hidden`, and rAF, including a page-independent counter, stays stopped until `Emulation.setFocusEmulationEnabled` and `Page.bringToFront` are sent. My first version swallowed this and passed vacuously with 0 ticks; it was redone.
- **Context loss (`WEBGL_lose_context`): PASS.**
  - Paused game: the 14 view hashes before the loss equal those of a run without loss. While lost, `isContextLost` is true, the overlay is shown and the loop is paused. After restore the overlay is hidden, the game is still paused and `render.restores` is 1.
  - After restore, **all 14 view hashes are identical** to the pre-loss hashes. A 50-tick continuation then matches the no-loss run (bb694708/ccdbee37, x 107).
  - A door transition after restore reaches test2 (`ctx-after-door.png`, looked at, correct).
  - Running loop (Metal): during the loss the game is paused and the tick stays flat. Pressing P while lost does not unpause it. After restore the game is unpaused and runs 30 ticks in 500 ms. A second loss and restore cycle also works (`restores: 2`).
  - On swiftshader the loop stalls for about 0.8 s after restore while shaders rebuild, then resumes (`ctx-probe.mjs`). It does not hang.
  - `step(10)` while lost advances the sim by 10 ticks without errors (note).

### Bugs found (minor)
1. **The pause menu gets out of sync with `loop.paused`.** There are two paths into pause, and the menu follows only one of them.
   - Pressing P while the context is lost opens the pause MENU. `game.js` calls `syncPause` and sees the loop paused because of the loss. After restore, the loop resumes but the menu stays open: `ctx-restored-running.png` shows "PAUSED" while the ticks advance.
   - In the same way, pausing with the P key and then calling `__game.pause(false)` resumes the loop with the menu still open.
   - Owner: SHELL/INTEGRATOR (`game.js`, `main.js`).
2. *(Unconfirmed, headless only)* **The canvas shows white while the context is lost** (`ctx-lost-screen.png`). Setting `#game`'s background to #07070c at runtime did **not** change it; pixel (100,100) stayed 255,255,255 (`extra.mjs`). The canvas compositor paints the lost canvas white in chrome-headless-shell. This needs a check in real Chrome before anyone acts on it.
3. **`capture()` and `hash()` return an all-black frame silently while the context is lost** (`ctx-capture-while-lost.png`, hash 8fc7ddc5). A determinism comparison in which both sides are lost would pass vacuously. Suggested fix: make them throw, or report `info().render.lost`, which already exists, for tools to check. Owner: RENDER.
4. **The saved Quality setting never applies (confirmed by `extra.mjs`).** I saved quality `low` through SHELL's own `createSettingsStore().save` and reloaded without `q`. `info().shell.settings.quality` is `low`, but the renderer runs `med`. Control: `q=high` in the URL gives `high`. Cause: `parseFlags` defaults `f.q` to `'med'`, so `flags.q || saved.quality` in `main.js` always takes the flag. Owner: lead (frozen `debug.js`) or INTEGRATOR (`main.js` could read `new URLSearchParams(location.search).get('q')`).
5. `info().render.polarRebuildsTotal` and `perf().drawCalls` depend on how many times the game rendered (see (a) and (c)). Document this, or move them out of `info()`.

### Doc gaps
- HARNESS.md's `view=` list lacks `lit, fog, layer, material, bloom`. The `info()` contract does not mention `paused`, `stubs`, `requestedScene`, `shell` or `render`.
- `scene=boss|gallery` are stubs that fall back to the test room. `kill-all` and `boon` are stubs.
