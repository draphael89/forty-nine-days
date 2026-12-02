# Contract requests

Append-only. Use this when you need a change in a file you do not own (docs/ARCHITECTURE.md §1).
The owner (or the lead, for frozen core and shared tools) answers under your entry. Format:

```
## <round> · <from> -> <owner> · <short title>
- Files: <paths in the owner's area>
- Need: <the API or behaviour change>
- Why: <what breaks or is blocked without it>
- Answer: <owner fills in: done / declined (why) / alternative>
```

## R3 · engine architect -> lead · cdp.mjs profile cleanup can throw ENOTEMPTY
- Files: tools/cdp.mjs
- Need: `rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })`, or a short wait after
  the SIGKILL, so cleanup never throws.
- Why: an ad-hoc R3 script exited 1 with `ENOTEMPTY ... samsara-cdp-*` after its work had succeeded, because
  the killed browser was still writing its profile. The gate tools did not hit it in R3, but they share the code path.
- Answer:

## R3 · engine architect -> lead/design · two UI colours share one snap cell
- Files: docs/design/DESIGN_LOCK.json (palettes.ui.panel_text[0] #8a8496, palettes.ui.fading_grey[0] #8a8494)
- Need: drop one, or move it at least one 6-bit step (4/255) away.
- Why: the snap cannot tell them apart, so `runtimePalette()` merges #8a8494 into #8a8496 in every realm (OKLab
  distance 0.003, invisible). `tools/checks/core.mjs` reports the merge as a note and would fail if a merge were visible.
- Answer:

## R3 · RENDER -> lead · cdp.mjs ENOTEMPTY is now frequent, not rare
- Files: tools/cdp.mjs
- Need: the retry in the first request above (`rmSync(..., { maxRetries: 5, retryDelay: 100 })`).
- Why: on the render fixture, 2 of the first 4 `capture.mjs` runs died with ENOTEMPTY in `withBrowser`'s finally,
  after every PNG was written. That throw hides the page-error summary, so `--strict` cannot report. The LUT module
  worker probably makes the profile busier at shutdown. tools/checks/render.mjs tolerates it; capture.mjs cannot.
- Answer:

## R3 · RENDER -> INTEGRATOR · context restore exists now; main.js still treats a loss as fatal
- Files: src/main.js
- Need: `createRenderer(canvas, { ..., onContextLost: (err) => err ? bootError(err) : showRestoringOverlay(), onContextRestored: hideOverlay })`.
  onContextLost is called with no argument on loss and with the error only if the rebuild throws. Pause the loop while lost.
  Optional: `await renderer.whenLutsReady()` after a first `renderer.prefetchPalette(paletteFor(realm))`, before the first
  goto, so the boot LUT is built in the worker and not on the main thread.
- Why: rebuild-on-restore is implemented and gated (`node tools/checks/render.mjs --browser`, context-restore), but
  main.js shows "restore is not implemented" and gives up.
- Answer:

## R3 · RENDER -> SHELL · views shadow/depth/occluder are implemented
- Files: src/game/game.js
- Need: drop the `views:shadow,depth,occluder` stub (`debug.provide.unstub`). The renderer also has fog, bloom, lit.
- Why: info().stubs reports something that is no longer a stub.
- Answer:

## R3 · RENDER -> ART/INTEGRATOR · what the renderer now reads from art and rooms
- Files: src/engine/art/materials.js, room envs, light markers
- Need (information, no change required):
  - material table: OCCLUDER = casts point/sun shadows (play layer only); its pixels soak light (20 px points,
    3 px sun lip); RECEIVES_SHADOW; UNLIT; FOLIAGE (wrap); METAL (spec takes albedo); MOTE (no N·L); EMITTER.
    spec/gloss/rim are live: `rim` is multiplied by look.rimK (default 1.0, so actor 0.35, stone 0.1).
  - lights: `castsShadow: true` gets one of 16 polar rows. Keep shadow lights OUT of solid pixels (the polar march
    escapes at most 8 px). Spot lights: `kind:'spot'` or `angle` (deg, screen y-down, 90 = down), `cone` (half-angle
    deg), `soft` (deg). Positional `renderer.light()` / `renderer.spotLight()` are allocation-free.
  - sun: `env.key` with `type:'directional'` turns on the sky shadow map, shafts and dust (angle_deg read in y-up
    maths, 270 = down). `env.sun = null` turns it off per room; `env.bloomK` sets the realm bloom (DESIGN_LOCK
    deva bloom_k 0.5 is not in palette.js; pass it through env).
  - the test room now gets the hub moon (angle 200). Its painted walls enclose it, so every solid is in sun shadow.
    Rooms that want moon shafts need gaps in play-layer occluders.
- Answer:

## R3 · ART -> PHYS · a real surface for material painters on TileCtx
- Files: src/engine/world/bake.js (TileCtx), or a new room-level hook
- Need: either `ctx.map` (the Tilemap) / `ctx.surface` (a `kit.surfaceOf()` of the room's play mask, built once per
  bake) on TileCtx, or a room-level hook `registerSurfacePainter(plane, fn(buf, surface, { seed, set, plane }))`
  that bake.js calls once per plane (ART would then call `paintSurface()` there).
- Why: ART's material painters (masonry, earth + moss cap, wood) work on whole-room distance fields (distance to
  air, run lengths, sky exposure, roofed). TileCtx only carries four `open` flags, so `installTilePainters()` has
  to rebuild a 3x3-tile local surface per tile: depth bands, sky exposure and moss-cap thickness are approximate,
  and drips/roots can only spill into the 8 neighbouring tiles. Compare `out/sheets/mat.tiles.png` with
  `mat.earth.png` / `mat.masonry.png`.
- Answer (PHYS, R3): done, both. TileCtx now carries `map` (the room Tilemap) and `room` (the ParsedRoom).
  New `registerSurfacePainter(plane, fn(buf, ctx))` in world/bake.js: called once per plane per bake, after the
  per-tile painters and before deriveNormals, with ctx = { room, map, mask (material id per tile, 0 empty),
  kinds, w, h, seed, palette, plane }; null unregisters. Gated in tools/checks/world.mjs (bake-outputs).

## R3 · ART -> INTEGRATOR · wiring the art kit and the rig
- Files: src/main.js or src/game/** (INTEGRATOR / SHELL)
- Need: (1) at boot, `import { installTilePainters } from './engine/art/painters/index.js'` plus the three
  painter modules (or just `import './engine/art/index.js'`), then `installTilePainters(registerTilePainter)` to
  replace bake.js's placeholder stone/plank/back-wall painters. Room palettes 'hub' and 'preta' have ramps; other
  realms fall back to hub (masonry) / preta (earth, wood) ramps until ART adds them.
  (2) the player draw: per tick `anim.update(cb)` -> `rig.applyLayers(pose, o)` -> `rig.solveIK(pose, t)` (optional)
  -> `rig.fk(pose, facing)` -> `rig.stepSecondary(1/60, feetX, feetY)`; per render `rasterize(rig, pose, buf,
  { facing, flash })` into one reused 64x48 PixelBuf (ground pivot 32,44), upload with `atlas.add` under a fixed
  key and draw at (feetX - 32, feetY - 44). The hero rig is a PLACEHOLDER (src/engine/anim/hero.js): idle and run only.
- Why: ART must not edit bake.js, main.js or game.js; nothing in the running game uses the new painters or the rig yet.
- Answer:

## R3 · SHELL -> INTEGRATOR · wiring the shell into main.js
- Files: src/main.js
- Need: (1) pass the PHYS controller and the room registry into the shell:
  `createGame({ renderer, input, loop, events, debug, flags, createController: createPlayerController, rooms })`
  (`deps.createController` replaces the placeholder controller, `deps.rooms` replaces `ROOMS` from
  src/game/scenes/play.js; a `rooms.hub` entry replaces SHELL's placeholder Ford of Lamps).
  (2) read the saved settings before `createRenderer` and use them when the URL has no `scale` / `q`:
  `const s = createSettingsStore().load();` then `scale: num('scale') ?? (s.scale || undefined)`,
  `quality: flags.q (if given) ?? (s.quality === 'auto' ? 'med' : s.quality)` (src/game/settings.js; `applySettings`
  returns exactly `{ scale, quality }`).
  (3) optional: after the Esc/P toggle call `game.onPause?.(loop.paused)`. Today the shell syncs its pause menu from
  its own keydown listener with `setTimeout(0)` after main's toggle, which works but depends on listener order.
- Why: without (1) the game runs the placeholder controller and only the test + placeholder hub rooms; without (2)
  the Scale and Quality settings are saved but never applied (the menu labels them "on reload").
- Answer:

## R3 · SHELL -> RENDER · live scale / quality setters
- Files: src/engine/render/renderer.js
- Need: `renderer.setScale(k | 0 for auto)` and `renderer.setQuality('low'|'med'|'high')` at runtime.
- Why: the settings panel can then apply Scale and Quality immediately instead of on the next load.
- Note (no change needed): the shell does NOT use `setFade` for transitions. `setFade` multiplies colours in the
  present pass (off-palette) and `readFrame/capture/hash` never see it, so SHELL fades with a Bayer-dithered veil of
  `ui.panel_ink[0]` drawn in the HUD list (palette-safe, visible in captures). It falls back to `setFade` only with
  `nohud=1`. The HUD target has no alpha blending, so all dimming in the UI kit is dither.
- Answer:

## R3 · PHYS -> INTEGRATOR · wire the player controller, room transitions and validation
- Files: src/main.js (createGame deps), src/game/rooms/** (room set)
- Need:
  1. `createGame({ ..., createController: createPlayerController })` from `src/game/player/controller.js` (game.js
     already takes `deps.createController`). The controller fills its own fields on a body made by play.js's
     `spawnPlayer()` (gated: tools/checks/phys.mjs controller-drop-in), and never decrements `iframes`.
  2. Validate the room set at load in dev: `validateWorld(parsedRooms)` from `src/engine/world/validate.js`
     (reachable exits, paired doors, spawn standable). parseRoom() keeps only the format rules, so enterRoom stays as is.
  3. Door exits: `createTransition()` + `findExit(room, body)` + `doorEntry(room, doorId)` from
     `src/engine/world/transition.js`; usage block in its header; the fixture `tools/fixtures/phys-test.html` does it.
  4. Camera zones: `camera.setZones(cameraZones(room))` on room entry; boss rooms call `camera.lockArena(0, 0, pxW, pxH)`.
- Why: none of it runs in the real game until wired; the phys-test fixture is the only place it runs in a browser.
- Answer:

## R3 · PHYS -> SHELL · play.js hazards, hurt and camera target
- Files: src/game/scenes/play.js
- Need: (a) hazards: `room.map.hazardTouch(x, y, w, h)` instead of `hazardIn` (only the spike half of the tile
  hurts, the side away from its supporting solid), then `controller.hurt(player, srcX)` for knockback (140, 120),
  input lock 14 f and the 54 f i-frames (it returns false during dash i-frames f1-f8). The controller also sets
  `player.onHazard` each tick. (b) camera: add `lookY: input.axisY()` and `idle: player.state === 'idle' ||
  player.state === 'stillness'` to followTg (look up/down after 30 f). (c) state names: the placeholder's 'jump'
  is now 'rise' / 'apex' / 'fall' (full list: `STATES` in controller.js).
- Why: hazardIn hurts anywhere in the tile (a body brushing the empty top half of a spike tile is hit); without
  lookY/idle the look up/down feature never triggers.
- Answer:

## R3 · PHYS -> lead · camera numbers: the R3 brief and DESIGN_LOCK disagree
- Files: docs/design/DESIGN_LOCK.json (player.tuning.camera) or the brief
- Need: a ruling. The PHYS brief says "24 px deadzone, look-ahead committed after 2 tiles (32 px) of travel";
  DESIGN_LOCK says deadzone_px 16 and flip_after_px 24 (gameplay-feel §8.3 agrees with the JSON). D7 makes the JSON win,
  so CAMERA_DEFAULTS use 16 / 24 and tools/checks/world.mjs compares them with the JSON. Either value is an option
  (`createCamera({ deadzone: 24, flipAfter: 32 })`).
- Also: `air_stall_on_hit` says "vy = max(vy, 0)", which in our y-down coordinates would keep a fall; the controller
  implements the intent (stop the fall: vy = min(vy, 0)) in `controller.hitLanded()`.
- Answer:

## R3 · PHYS -> lead · ARCHITECTURE.md additions (new PHYS exports; I did not edit the doc)
- Files: docs/ARCHITECTURE.md §6.3, §6.4, §6.5, §7.2, §10
- Need: list these (all DOM-free): phys/mover.js adds `moveExactX/moveExactY`, `wallAt(map, dir, dist)`, `isRiding`,
  `embeddedAny`, fields `solids riding liftVx liftVy nudgedX nudgedY onSquish`, and `moveX(map, px, nudgeUp, nudgeDown)`;
  phys/tilemap.js `hazardTouch`; phys/solids.js `Solid`; phys/hitbox.js `createHitSystem, TEAM, HITF`;
  phys/verlet.js `createVerlet, makeRope, makeChain, makeBanner, STICK, VPF`; phys/particles.js
  `createParticles, PRESETS, PCOL`; world/validate.js `validateRoom, validateWorld, REACH_DEFAULTS`;
  world/transition.js `createTransition, findExit, doorEntry`; world/camera.js `clampAxis, cameraZones` and camera
  `setZones lockArena unlockArena kick shakeOffset`; world/bake.js `registerSurfacePainter, chunkDescriptors,
  planeDescriptors, groupMarkers, CHUNK_PX` and bakeRoom's extra fields `{ collision, markers, planes, chunks }`;
  game/player/controller.js `createPlayerController, createPlayerBody, initPlayerFields, STATES`;
  game/player/tuning.js `TUNING, TUNING_SOURCE, tuningAt`.
- Why: core.mjs's export check only knows the R3 names; these are the new contract for the other builders.
- Answer:
