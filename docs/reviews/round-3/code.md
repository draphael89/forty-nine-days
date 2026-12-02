# R3 code review: correctness (verifier)

Scope: `src/**` and `tools/**` at the R3 working tree (uncommitted R3 files included). Read in full: core
(loop, input, rng, events, debug), render (renderer, shaders, lights, atlas, shading head, lut indexing),
phys (tilemap, mover, particles, verlet step), world (camera, room door code, transition exit/entry),
game (main, game, play, manager, menus, controller, hero_view, rooms/fx, save), audio, tools (cdp, capture,
check, determinism head, serve, perf head). Skimmed: ui.js, rig.js hot paths, clips.js animator.
No engine file was edited. Scratch scripts are in `out/verify/code-*.mjs`.

## Gates run

| Command | Result |
|---|---|
| `node tools/check.mjs` | all 7 check files PASS (anim, art, core, phys, render, shell, world), 11.4 s; core notes the known `#8a8494 -> #8a8496` merge |
| `node out/verify/code-unpause-latch.mjs` | finding 1 CONFIRMED in the real game (headless, real CDP key events): case A jumps (minY 294 from 308, states rise/apex/fall/land); control B (Esc, Esc) does not (minY 308, idle only) |
| `node out/verify/code-particle-emissive.mjs` | finding 3 CONFIRMED: a dash ember passes e = 230..68 over its life, the renderer writes byte 255 every frame (1 distinct value); the e/255 control writes 21 distinct values |
| `node out/verify/code-coyote.mjs` | finding 4 measured: ground jump allowed on airborne ticks 1-5, refused from tick 6 (coyote 6); jump buffer fires for presses 0-5 ticks before the landing tick |
| `node -e parseFlags('?seed=7')` | finding 2 CONFIRMED: `flags.q === 'med'` with no `q` in the URL, so a saved `quality: 'low'` resolves to `med` |
| `node tools/capture.mjs --query "scene=room&room=test&seed=7&nohud=1[&backz=-24]" --views light,final --out out/verify/backz --script wait:2 --strict` | finding 0 CONFIRMED, both PNGs looked at. With the default, each torch sits in a black disc on the back wall, and the cyan glow light is nearly invisible. With `backz=-24` (the control, which flips the sign), the same lights make warm and cyan pools. Exit 0, no page errors |
| `node out/verify/code-oneway-rise.mjs` | finding 0b CONFIRMED. With a one-way 4 rows above the floor, a held jump reports `grounded` while vy < 0 and fires `player:land` at vy -104, then lands normally later (2 lands). With 3 or 5 rows, or no platform (the control), there is 1 land and 0 grounded-while-rising ticks |

## Findings (most severe first)

### 0. BLOCKER: the back-wall light z has the wrong sign, so torches leave a black hole on the back wall
- **Where:** `src/engine/render/shaders.js:284,299` (`zoff = layer == 3 ? u_backZ : 0.0; dv = vec3(lp.xy - sp, lp.z - zoff - h)`), with `look.js:16` `backZ: 24`.
- **What:** ARCHITECTURE §4.6 says layer 3 is lit with "light z + backZ (24)": the wall sits further behind
  the light. The shader subtracts instead. A torch (z 18) ends up 6 px behind the back-wall plane, so
  `l.z < 0` and flat back-wall pixels get N·l ≈ 0. Near the light, where `dv.xy` → 0, they go black.
  This is the "dark ring around its flame in the light view" that the INTEGRATOR reported. Every
  back-wall pool in the game is wrong, so no look A/B on light falloff, ambient or torch strength means
  anything until this is fixed.
- **Evidence:** `out/verify/backz/def-end-light.png` (black discs at both torches, no cyan pool) vs
  `out/verify/backz/neg-end-light.png` (`backz=-24`: correct pools).
- **Fix (RENDER):** `vec3(lp.xy - sp, lp.z + zoff - h)`. Re-run `tools/checks/render.mjs --browser` and
  update any pinned light-view numbers. Add a check: back-wall luminance directly under a torch must be
  higher than at half its radius, with this sign flipped as the control.

### 0b. MAJOR: rising through a one-way platform counts as a landing (refills double jump and air dash)
- **Where:** `src/engine/phys/mover.js:171-174` (`contacts()`: `onOneWay` has no velocity test);
  `src/game/player/controller.js:313-314` (`finish()` runs `landOn` when `grounded` turns true).
- **What:** when the feet land exactly on a one-way top during a rise, `contacts()` sets `grounded`. The
  controller then fires `player:land` (dust, land sound, the `land` state), refills `doubleJumps`,
  `airDashes` and `airStallUsed`, and on the next tick `wasGrounded` resets coyote to 6. The player keeps
  rising (vy is only zeroed when > 0). A second jump inside that coyote window is a ground jump in
  mid-air, so stacked one-ways can be climbed forever with refilled air moves.
- **Fix (PHYS):** `this.onOneWay = !solidBelow && this.vy >= 0 && this.oneWayUnder(map, this.x, this.y);`
  (Mover has `vy`). Add a phys check: a held jump under a one-way 4 rows up gives no
  grounded-while-rising ticks and exactly 1 land, with the old contacts as the control.

### 1. MAJOR: keys pressed in the pause menu fire as gameplay input after an Esc resume
- **Where:** `src/game/game.js:144-147` (`syncPause`), with `src/engine/core/input.js:76-83` and `:125`.
- **What:** `input.js` latches every keydown (`latched[a] = 1`) whether or not the loop is paused, and only
  `update()` (a tick) clears latches. While the pause menu is open, no ticks run, so menu keys (Space / Z /
  X / E = "ok", arrows) stay latched. The menu's "Resume" row calls `input.releaseAll()` (`onResume`), but
  resuming with Esc / P goes through main.js's toggle plus `syncPause()`, which only hides the menu. The
  first tick after the resume then sees `jump` (or `attack`, `down`) as pressed.
- **Failure:** Esc, ArrowDown, Space (opens Settings), Esc (back), Esc (resume): the hero jumps on resume
  (measured). Once attacks exist, X / J used as "ok" will swing on resume.
- **Fix:** in `syncPause()`'s unpause branch call `input.releaseAll()`, as `onResume` does
  (`else if (!loop.paused && pause.open) { pause.hide(); audio.setPaused(false); input.releaseAll(); }`).
  Better still, add `input.clearLatches()` to core (contract request) so a key the player is still holding
  is not dropped. Owner: SHELL (game.js).

### 2. MAJOR: the saved Quality setting never applies
- **Where:** `src/engine/core/debug.js:137` (`f.q = q.get('q') ?? 'med'`) and `src/main.js:54`
  (`const quality = flags.q || (saved.quality === 'auto' ? undefined : saved.quality)`).
- **What:** `parseFlags` fills `q` with `'med'` when the URL has none, so `flags.q` is always truthy and
  the saved setting is dead code. The settings panel row "Quality (on reload)" changes nothing.
- **Failure:** save `quality: 'low'`, reload without `?q=`: the renderer runs `med` (confirmed in Node).
- **Fix (INTEGRATOR, core stays frozen):** read the raw flag in main.js:
  `const urlQ = new URLSearchParams(location.search).get('q'); const quality = urlQ || (saved.quality === 'auto' ? undefined : saved.quality);`.
  The same pattern applies to any other flag that `parseFlags` defaults.

### 3. MAJOR: particle and chain-lamp emissive is passed in 0..255 to an API that takes 0..1
- **Where:** `src/engine/phys/particles.js:130-131` (`r.particle(..., e | 0, ...)` with `e` from
  `def.emissive` in 0..255); `src/game/rooms/fx.js:115-116` (`r.rect(..., MAT.LAMP, 230, 3)` and `255`).
  The renderer clamps: `src/engine/render/renderer.js:793` `Math.round(Math.max(0, Math.min(1, emissive)) * 255)`.
- **What:** every particle with e >= 1 renders at full emissive for its whole life; the emissive fade in
  every preset (dashEmber 230 -> 60, mote 180 -> 0, hitSpark 255 -> 80, torch embers) never happens, and
  the chain lamp's body and core are both 255. Bloom extract adds `albedo * e * glowK`, so these pixels
  also over-bloom. Look A/B verdicts on embers and motes would be judged on wrong data.
- **Fix:** `particles.js:131` pass `e / 255`; `fx.js:115-116` pass `230 / 255` and `1`. Or make the unit
  explicit in `renderer.particle` (take a byte) and document it in ARCHITECTURE §4.6, but pick one unit.
  Owners: PHYS (particles.js), INTEGRATOR (fx.js).

### 4. MINOR: coyote window is 5 airborne ticks, not 6
- **Where:** `src/game/player/controller.js:123-124` (decrement) before `:210-211` (the jump test).
- **Convention:** airborne tick 1 is the first tick that starts with `grounded` false (the leave tick,
  where the body walks off, is tick 0). If DESIGN_LOCK's "6 f" counts the leave tick, the window is
  correct. The jump buffer measured 0-5 ticks before the landing tick, and the jump fires on the tick
  after landing, so its age is ≤ 6 and it matches spec.
- **What:** on the first airborne tick `coyote` goes 6 -> 5 before the jump check, so a ground jump is
  allowed on airborne ticks 1-5 and refused on tick 6. DESIGN_LOCK `coyote_time` is 6 f. `phys.mjs` has no
  coyote check, so nothing gates this.
- **Fix:** set `p.coyote = T.coyote + 1` while grounded, or decrement after the jump block. Add a phys
  check: press on airborne tick 6 must jump, tick 7 must not (the control).

### 5. MINOR (latent until combat): hitstop leaves interpolation between two ticks
- **Where:** `src/game/scenes/play.js:349` (`frozen() {}`), `src/engine/core/loop.js:113`.
- **What:** during hitstop `frozen()` runs instead of `update()`, but `player.prevX/prevY` and
  `camera.px/py` are not set to the current values, while `render(alpha)` keeps blending prev -> cur with
  a varying alpha. At 60 Hz vsync alpha is nearly constant, so the frame shows a half-way blend; on a
  120 Hz display alpha alternates (about 0.5 / 0), so the hero and the camera shimmer by up to one tick
  of motion during every freeze. Captures do not show it (step renders at alpha 1).
- **Fix:** in play.js `frozen()`: `player.prevX = player.x; player.prevY = player.y; camera.px = camera.x; camera.py = camera.y;` (or expose `camera.hold()`).

### 6. MINOR: falling out of the room restores full HP
- **Where:** `src/game/scenes/play.js:307` -> `spawnPlayer()` (`:194` sets `hp: TUNING.maxHp`).
- **What:** a pit fall in a run room respawns at `start` with full health and no damage: a free heal.
  (Separate from the known "HP resets on room enter" gap.)
- **Fix:** keep `hp`/`maxHp` across the respawn and apply pit damage (or death) per the design.

### 7. MINOR: 'up' doors can never be used
- **Where:** `src/engine/world/room.js:120-130` (only `openLeft`/`openRight` are set),
  `src/engine/phys/tilemap.js:29,46` (top edge is SOLID), `src/engine/world/transition.js:85`.
- **What:** `findExit` needs `b.y + b.h <= 0` for an up door, but the ceiling beyond the map is solid, so
  the body cannot get there. `validate.js:152` pairs up/down doors, so a room set can validate and still be
  unplayable. No current room uses an up door.
- **Fix:** add `openTop` columns to Tilemap (set from up doors, checked in `kindAt` for `ty < 0`), or make
  `validateRoom` reject up doors until it exists. Owner: PHYS.

### 8. MINOR: the Descent Gate can fire twice in one tick
- **Where:** `src/game/scenes/play.js:317-340`.
- **What:** `locked` is computed at the top of the tick. If `findExit` fires (`onDoor` -> manager busy)
  and interact is pressed on that same tick inside the `gate` zone, the zone branch still runs and calls
  `sh.onDoor` again: `save.meta.runs` is incremented and saved twice, and `sh.run` is rebuilt (the second
  `manager.go` is refused).
- **Fix:** guard the zone branch with `!sh.manager.busy()` as well (`else if (!locked && !sh.manager.busy() && zone && ...)`).

### 9. MINOR: re-adding an atlas key with a new size leaks its old region and re-uploads stale pixels on restore
- **Where:** `src/engine/render/atlas.js:100-101` and `:75`.
- **What:** `add(key, buf)` with a different size allocates a new region but leaves the old one allocated
  in the shelf packer (no free) and its entry in `p.src`, so `restore()` re-uploads it. Static pages only
  grow. Harmless today (the hero rig keeps one size); it bites when a resizable buffer (UI, animated
  props, rigs with variable bounds) is re-added each frame.
- **Fix:** when replacing, `pages[old.page].src.delete(old)`; document that size changes leak packer space
  until a group clear, or give static keys a fixed max size.

### 10. MINOR: the dom-free gate does not scan every module ARCHITECTURE §2.1 lists
- **Where:** `tools/checks/core.mjs:178-181`.
- **What:** §2.1 covers "any later world module", but the scan lists only `world/{room,bake,camera}.js`.
  `world/validate.js` and `world/transition.js` are not scanned, nor `render/{lights,shading,look}.js`,
  which their headers call DOM-free and which Node checks import. They are clean today, so nothing fails
  yet. A clock or DOM read added there would pass the gate.
- **Fix (lead, core is frozen):** add `...list('src/engine/world')` minus any worker wrapper, plus
  `render/lights.js`, `render/shading.js`, `render/look.js`.

### 11. MINOR: tools hang instead of failing when the headless browser dies
- **Where:** `tools/cdp.mjs:58-59, 93-95`.
- **What:** there is no `ws.onclose` / `ws.onerror` after open and no timeout on `send()`. If the browser
  crashes (SwiftShader OOM, GPU process death) every pending `eval` waits forever, so `capture`,
  `determinism` and `perf` hang until something external kills them (check.mjs's 10-minute timeout for
  checks that use it).
- **Fix:** on `ws.onclose`, reject every pending promise with "browser disconnected"; give `send()` an
  optional timeout (say 120 s). Owner: lead.

### 12. MINOR (latent): a cut during an async transition is later overridden
- **Where:** `src/game/scenes/manager.js:97` and `:76-79`.
- **What:** if a scene's `enter()` returns a promise, `go()` sets `phase = 'hold'` and the `.then` sets
  `phase = 'in'` later. A `cut()` (harness goto) in the meantime sets `phase = 'none'`, then the old
  promise resolves and starts a 14-tick fade-in on the new scene, which locks input (`busy()`). Every
  `enter` is synchronous today.
- **Fix:** keep a transition token: `const id = ++seq; r.then(() => { if (id === seq) { phase = 'in'; t = 0; } })`, and bump `seq` in `cut()`.

### 13. MINOR: saved meta state feeds the frame, so hashes depend on browser storage
- **Where:** `src/game/game.js:59-61` (the save is loaded at boot), `play.js:409` (the hub HUD shows
  "Deaths N"), `play.js:227-235` (dialogue line choice reads `seenLines`, `deaths`, `relationship`).
- **What:** HARNESS.md promises the same `hash()` across fresh page loads for the same URL and input. In
  a normal browser profile, a hub frame after a death differs from one before it. The gate tools use a
  fresh temporary profile, so they pass. An agent driving a long-lived browser (claude-in-chrome, the
  preview pane) will see "non-determinism".
- **Fix:** use memory storage when `paused=1` (harness boots), or add a `save=0` flag that main.js passes
  as `deps.storage = memoryStorage()`. Document it in HARNESS.md.

### 14. MINOR: rebinding a key while it is held leaves an action stuck
- **Where:** `src/engine/core/input.js:163` (`bind` -> `rebuild`) with the keyup lookup at `:86-88`.
- **What:** keyup maps the code through the new table, so the old action's `keyHeld` count never
  decrements, and the action stays held until blur or `releaseAll`.
- **Fix:** call `releaseKeys()` inside `bind()` (core is frozen: contract request), or have the settings
  screen call `input.releaseAll()` after a rebind.

### 15. MINOR: per-tick allocations in paths that claim to allocate nothing
- **Where:** `src/game/hero_view.js:100` (`rasterize(rig, anim.pose, buf, { facing, flash })`, one object
  per sim tick; the header says draw allocates nothing); `src/engine/audio/audio.js:130,132`
  (`voices.filter` twice per sfx) and `:151` (`id.slice`), `:353` (an option literal per landing).
- **Fix:** hoist a reused `rasterOpts` object in hero_view; in audio, count same-id and per-pool voices
  with a loop. Small, but §2.3 forbids literals in the tick.

### 16. MINOR (nit): a spot light with cone 0 hits undefined GLSL behaviour
- **Where:** `src/engine/render/renderer.js:816-817`, `src/engine/render/shaders.js:306`.
- **What:** `cone = 0` gives `cosIn = cosOut = 1`, and `smoothstep(e0, e1, x)` with `e0 >= e1` is
  undefined in GLSL ES 3.00.
- **Fix:** clamp `cone >= soft + 0.5` or `cosOut = min(cosOut, cosIn - 1e-4)` in `spotLight`.

## Checked and found correct (no finding; by reading unless a gate above says otherwise)
- **G-buffer and depth.** Depth key `1 - (layer*256 + z + 0.5)/2048` with LEQUAL gives exact layer/z
  order. The flipX texel mirror and normal-x mirror (`256 - v`, clamped) map 255 <-> 1 and 128 -> 128.
- **Light pass** (apart from finding 0). UBO light positions are `x - cam + 0.5` and polar rows start at `keyX + 0.5`, so the
  shadow ray origin and the shading vector agree. The angle bins of `FS_POLAR` (centre `(a+0.5)/A`) and
  `polarVis` (`floor(th/2pi*A)`) match. Spot direction: `-dv.xy` is pixel minus light, compared with
  `(cos a, sin a)` in y-down; correct. Point lights get `POINT_CONE = -2`, so the cone test is skipped.
- **Bloom.** Extract texel t covers screen `2t - off`, and composite reads `(sp + off)/2`, so they are
  consistent. Level sizes fit `(641 + 15)/2`. Down/up UVs are correct for exact halving.
- **Snap and present.** The LUT is laid out `((r*N + g)*N + b)` and the snap fetches `ivec3(b, g, r)`:
  consistent. The per-layer Bayer anchor `+4096` stays positive. Present samples
  `(rel + shift)/k + 1` into the 1 px margin, and the HUD alpha threshold matches `readFrame` (>127).
- **Tiles and movement.** Tilemap negative coordinates floor correctly (`>>` on integers). One-way
  collision in `moveExactY` blocks only downward steps with the feet exactly on a tile top, is ignored
  while `dropThrough > 0`, and falling from inside a one-way tile does not catch. `contacts()` does not
  follow the same rule (finding 0b). `roundSym` is symmetric.
- **Determinism.** No `Math.random` / `Date.now` / `performance.now` in sim, art or render-look code
  (the loop clock and the tools only). Forks are keyed. Event listeners run in subscription order with
  copy-on-write. Particle, verlet and camera shake streams are seeded from the room seed and the sim tick.
  Audio consumes its own stream only after unlock and never feeds the sim.
- **Context loss.** `initGpu` rebuilds every target, `atlas.restore` re-uploads from CPU sources (the hero
  rig's buffer included), the LUT, palette, occluder and sky are re-uploaded, polar rows are recreated
  and invalidated, and `endFrame` / `readFrame` are no-ops while lost.
- **Loop.** `step(n)` pauses and runs exactly n ticks. Pause resets the accumulator. Hitstop takes the
  max. The backlog past `maxSteps` is dropped.

## Not reviewed (the lead should not count these as covered)
- **`render/shading.js`:** only the head and the mask builder were read. `buildSkyMap`, `polarRow` and
  `skyVisibility` (the sun-shadow and CPU-twin math) were not.
- **`render/look.js`:** only `backZ`, `qualityOf` and `lookFromSearch` were read.
- **`render/lut.js`:** only the indexing.
- **Not opened:** `world/bake.js`, `world/validate.js` (only the door pairing line), `phys/hitbox.js`,
  `phys/solids.js`, `art/pixelbuf.js`, `art/**` painters, `game/rooms/dressing.js`, `scenes/title.js`,
  `scenes/death.js`, `game/settings.js`.
- **Skimmed only:** most of `ui/ui.js` and `anim/rig.js`.
- **Tools:** every `tools/checks/*.mjs` (only the dom-free and loop sections of `core.mjs`), the fixtures,
  `fal.mjs`, `png.mjs`, `image.mjs`, `tools/motion/**`, `sheets.mjs` and `find-crops.mjs`.

**Other observations, not verified:**
- `capture.mjs:106`: `<action>:<n>` advances n + 1 ticks (a trailing `step(1)`), and the header does not
  document it.
- `game.js:164,173`: a seeded `goto('room')` re-seeds the streams but keeps `sh.run.visits`, so two
  identical gotos may bake different rooms (visit index 0 then 1).
