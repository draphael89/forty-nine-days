# Forty-Nine Days: engine architecture (binding contract)

Written by the R3 engine architect from the code that exists and passes its gates. DECISIONS
D1–D9 bind this document. Where it disagrees with a research doc, this document wins. Where it
disagrees with `HARNESS.md`, `HARNESS.md` wins.

**Status labels**
- **IMPLEMENTED**: the code exists in the R3 spine and runs in the gated build. Not every
  behaviour has its own check: §11 lists the ones that run but are ungated.
- **SPEC**: the API is fixed here, and the owning builder implements it.
- **PLACEHOLDER**: the code exists only so the spine runs. The owner replaces it behind the same API.

Changing a contract: append a note to `docs/contract-requests.md` (who, what, why, which files).
Never edit another builder's file.

---

## 1. Directory layout and file ownership

Four builders work in parallel in one checkout, so no file may have two owners. A builder may
rewrite any spine file it inherits, as long as it keeps every exported name and signature that
this document lists. Additions are free.

```
samsara/
  index.html                      INTEGRATOR (R3 spine: boot page, boot-error overlay)
  src/main.js                     INTEGRATOR (R3 spine: flags -> systems -> window.__game)
  src/engine/
    core/   loop rng math input events debug            FROZEN after R3 (contract-requests only)
    art/    pixelbuf palette(gen) registry materials    ART
    anim/   rig, clips, IK, springs, chains             ART (SPEC)
    render/ renderer shaders atlas lut layers           RENDER
    phys/   tilemap mover (+ verlet, particles later)   PHYS
    world/  room bake camera (+ entity, triggers)       PHYS
    audio/                                              SHELL (SPEC)
    ui/                                                 SHELL (SPEC)
  src/game/
    game.js                       SHELL (R3 PLACEHOLDER: room scene, placeholder player and controller inline)
    scenes/**                     SHELL (SPEC)
    save.js, settings.js          SHELL (SPEC)
    player/controller.js, tuning.js  PHYS (SPEC; replaces placeholderController() in game.js)
    rooms/**                      INTEGRATOR (R3: index.js registry, test/test_room.js + test/test2_room.js,
                                  dressing.js bake-time dressing, fx.js runtime particles + verlet)
    hero_view.js                  INTEGRATOR (R3: controller state -> rig clips -> renderer)
  tools/
    check.mjs                     R3 (runs every tools/checks/*.mjs; do not edit, add files instead)
    checks/core.mjs               R3 (frozen with core)
    checks/render.mjs             RENDER        tools/fixtures/render-test.html  RENDER
    checks/phys.mjs, world.mjs    PHYS          tools/fixtures/phys-test.html    PHYS
    checks/art.mjs, anim.mjs      ART           tools/fixtures/rig-test.html     ART
    checks/shell.mjs              SHELL         tools/fixtures/ui-test.html      SHELL
    sheets.mjs, motion/**         ART
    determinism.mjs, perf.mjs, gen-palette.mjs   R3 (shared; contract-requests for changes)
    capture.mjs, cdp.mjs, serve.mjs, png.mjs, image.mjs, fal.mjs, ...   lead (pre-existing)
  docs/ARCHITECTURE.md (this file), contract-requests.md (append-only), CHANGELOG.md (append one entry per task)
```

| Builder | Owns next | Inherits from the R3 spine (may rewrite, keep the API) |
|---|---|---|
| **RENDER** | `src/engine/render/**`, `tools/checks/render.mjs`, `tools/fixtures/render-test.html` | `renderer.js`, `shaders.js`, `atlas.js`, `lut.js`, `layers.js` |
| **PHYS** | `src/engine/phys/**`, `src/engine/world/**`, `src/game/player/controller.js` + `tuning.js`, `tools/checks/phys.mjs`, `tools/checks/world.mjs`, `tools/fixtures/phys-test.html` | `tilemap.js`, `mover.js`, `room.js`, `bake.js`, `camera.js`; the placeholder controller in `game.js` is the signature to implement |
| **ART** | `src/engine/art/**`, `src/engine/anim/**`, `tools/sheets.mjs`, `tools/motion/**`, `tools/checks/art.mjs`, `tools/checks/anim.mjs`, `tools/fixtures/rig-test.html` | `pixelbuf.js`, `registry.js`, `materials.js`, `palette.js` (generated: edit `DESIGN_LOCK.json` + run `tools/gen-palette.mjs`; the generator is R3's, so request changes); the placeholder painters in `world/bake.js` are replaced by calling `registerTilePainter()` from ART modules (do not edit `bake.js`) |
| **SHELL** | `src/engine/audio/**`, `src/engine/ui/**`, `src/game/game.js`, `src/game/scenes/**`, `src/game/save.js`, `src/game/settings.js`, `tools/checks/shell.mjs`, `tools/fixtures/ui-test.html` | `game.js` (keep `createGame()` and its debug registrations) |
| **INTEGRATOR** (later) | `src/main.js`, `index.html`, `src/game/rooms/**`, wiring | `main.js`, `index.html`, `rooms/test/test_room.js` |

**Seams between builders, and who calls whom**
- `game.js` (SHELL) imports `player/controller.js` (PHYS) once it exists. Until the INTEGRATOR
  wires it, SHELL keeps the placeholder controller.
- ART's tile painters register into `world/bake.js` (PHYS) through `registerTilePainter`.
- Art registers itself in `art/registry.js`, and the renderer only sees `Region`s. ART never imports `render/`.
- Engine code never imports `src/game/**`. `core/` imports nothing outside `core/`.
- `render/layers.js` and `render/lut.js` are DOM-free, and art, world and checks may import them.

---

## 2. Rules every file follows

### 2.1 DOM-free modules (Node tools and checks must run them)
These import nothing from the DOM or WebGL, and never read a clock or `Math.random`:
`src/engine/core/{rng,math,events}.js`, `src/engine/art/**`, `src/engine/anim/**`, `src/engine/phys/**`,
`src/engine/world/{room,bake,camera}.js` (and any later world module except a worker wrapper),
`src/engine/render/{lut,layers,lights,shading,look}.js` and the packer class in `atlas.js`, and `src/game/rooms/**`.
(R3 FIXER: the `dom-free` check now scans all of `src/engine/world/` and render `lights/shading/look`.)

There is one exception: a rig rasteriser in `anim/` may live in a DOM-free file as long as it only writes
`PixelBuf`s. A line that genuinely needs a browser API there carries the comment `// dom-ok`. The
`dom-free` check in `tools/checks/core.mjs` enforces this list. It strips comments, flags
`document|window|navigator|localStorage|requestAnimationFrame|fetch(|performance.now|Date.now|Math.random|new Date`,
and a planted-`Math.random` control must fail it.

### 2.2 Determinism
- One root seed per run, and every subsystem draws from its **own keyed stream**:
  `createStreams(root).stream('particles')`, `rng.fork('salt')`. Forks never draw from the parent
  (D9), so adding a particle never changes the next room. The `rng-fork-independence` check covers this.
- The simulation gets a fixed `dt` and the integer tick. No `Math.random`, `Date.now`,
  `performance.now` or `new Date` in the sim, art, bake or render-look code. Flicker and animated
  looks read the **sim tick** that `beginFrame` receives.
- When the game is paused or stepped, async work (bakes, LUT builds) runs synchronously, so results never depend on timing.
- `step(n)` pauses first, runs exactly n ticks and renders once. Captures re-render the same lists.
- A new check that stands for something seen needs a **negative control that must fail**, kept
  in the check (game-agent-harness locked practice). A capture you didn't look at proves nothing.

### 2.3 Performance
- **No allocation in per-frame hot paths.** That means no object or array literals, closures,
  `map/filter/forEach`, spread or rest args inside the tick, draw submission, particle loops or rasterisers.
  - Use typed arrays, preallocated pools and positional APIs (`renderer.sprite(...)`, not
    `drawSprite({...})`; `hash2/hash3/hash4`, not `hashInts(...)`).
  - Allocation is fine at load time: room bake, art bake, scene enter.
- Budget at 60 Hz: sim + JS render prep ≤ 4 ms, GPU ≤ 8 ms on a low-end target, ≤ 12 draw calls per frame for the world.
- Calls that force a CPU–GPU sync (`readPixels`, `getError`, `finish`) only appear in capture and debug paths.
- R3 measurement (`node tools/perf.mjs --gpu metal`, M-series, headless) shows 60 fps,
  frameMs 16.67, simMs 0.03, renderMs 0.07 (CPU submit time only), 6 draw calls, 240/240 ticks in 4 s.

### 2.4 Coding standards
- Plain ES modules with **JSDoc types**, no build step. Files are served exactly as written.
- Zero external libraries. Code adapted from the user's skills or `pixel-arpg-starter` names its source in its header comment.
- Never read Emberwick's source; the two digests are the only channel.
- Every module starts with a header saying what it is, who owns it, and whether it is DOM-free.
- **No `console.warn` or `console.error` in normal operation.** `capture.mjs --strict` fails on both.
  Stubs announce themselves through `__game.info().stubs` (`debug.provide.stub`).
- Coordinates:
  - world px are y-down, integers for anything drawn;
  - tiles are 16 px;
  - the view's top-left is the camera position;
  - GL targets are bottom-up, so the code converts exactly once per pass with `TH − 1 − gl_FragCoord.y`.
- Colours are `0xRRGGBB` integers in JS and `"#rrggbb"` in data files. Painters pick colours from
  palette ramps, never raw hex (see `palette.js`).
- Look values (dead zone, wrap, shoulder, ambient, fog, falloff and so on) are URL-overridable defaults.
  Each carries a comment with its blind-A/B verdict, or "no verdict yet". None has a Samsara verdict in R3.

---

## 3. Core (FROZEN after R3, all IMPLEMENTED)

### 3.1 `core/rng.js` (DOM-free)
```js
hashString(s: string): uint32                 // FNV-1a
hash2(a,b) / hash3(a,b,c) / hash4(a,b,c,d): uint32   // allocation-free integer mixing
hashInts(...v): uint32                        // allocates; not for hot loops
saltOf(salt: string|number): uint32
rand01(seed, x, y = 0): number                // [0,1) from integer coords
vnoise(seed, x, y, scale = 8): number         // smooth value noise [0,1)
fbm(seed, x, y, scale = 8, octaves = 2, gain = 0.5): number
createRng(seed): Rng   // sfc32: { seed, next(): uint32, float(), range(lo,hi), int(lo,hi), chance(p), pick(arr),
                       //          shuffle(arr), fork(salt): Rng /* KEYED */, getState(): number[4], setState(s) }
createStreams(root): { root, stream(name): Rng /* cached per name */, fresh(name, index): Rng, seedFor(name, index): uint32 }
```
Stream names in use: `room:<id>` (through `seedFor`, which seeds the bake). Reserve
`particles`, `ai`, `loot`, `audio`, `camera`, `boons`, `waves` for their systems.

### 3.2 `core/math.js` (DOM-free)
`clamp, clamp01, lerp, invLerp, smoothstep, sign, approach(v, target, step), roundSym, dampK(k, dt), wrapAngle, DEG, overlaps(ax,ay,aw,ah, bx,by,bw,bh), hexToInt, intToHex, rgbOf, rgb01, packRGBA, oklab(r,g,b,out?), oklch(c), fnv1aHex(bytes)`.

### 3.3 `core/loop.js`
```js
HZ = 60; STEP = 1/60
createLoop({ update(dt, tick), frozen?(dt, tick), render(alpha), maxSteps = 5, now?, raf?, caf? }) -> loop
loop.start() / stop()
loop.pause(on = true)        // outside the tick; resets the accumulator
loop.paused, loop.tick, loop.timeScale (sim dt scale, deterministic under step), loop.perf {fps, frameMs, simMs, renderMs, droppedMs}
loop.step(n)                 // pause, run exactly n ticks, render once with alpha 1
loop.render()                // render the current state without advancing
loop.hitstop(n)              // next n ticks call frozen() instead of update(); max(current, n)
loop.resetAccumulator()      // after a long synchronous bake
```
- **Accumulator.** It is capped at `maxSteps` per animation frame, and the backlog past that is dropped and counted in `droppedMs`.
- **Vsync jitter.** A frame within 1.5 ms of one step counts as exactly one step.
- **Interpolation.** `render(alpha)` blends the previous tick into the current one; position is the only thing interpolated.

### 3.4 `core/input.js`

**R7 (lead):** mouse buttons are bindable codes `Mouse0`..`Mouse4` (MouseEvent.button) on the keyboard path: left click = attack, right click = special, side buttons = dash. Bound releases are cancelled (side buttons would navigate history) and the context menu is suppressed. While paused, left click = ok and right click = back in the pause menu (game.js, `mouseCommand` in menus.js).

```js
ACTIONS = ['left','right','up','down','jump','attack','special','dash','interact','skill1','skill2','heal','pause','map']
DEFAULT_KEYS, DEFAULT_PAD     // keyboard codes / standard-mapping gamepad buttons per action
createInput({ target?: EventTarget|null, pads?: () => Gamepad[] }) -> input
input.update()                // exactly once at the start of every tick (main.js does it before game.update)
input.down(a) / pressed(a) / released(a) / age(a) / buffered(a, ticks = 6) / consume(a)
input.axisX() / axisY()       // -1 | 0 | 1
input.mask()                  // bitmask of held actions (replays)
input.anyKey()
input.script.hold(a, ticks = -1) / release(a) / tap(a, ticks = 1) / releaseAll()   // bots, captures, __game.input
input.bind(a, codes[]) / bindPad(a, buttons[]) / bindings() / releaseAll()
input.clearLatches()          // R3 FIXER: forget presses latched since the last tick, keep held keys
```
- **Keys.** Move: arrows / WASD. Jump: Space / Z / K. Attack: X / J. Special: C / I. Dash: Shift / L.
  Interact: E / F. Skill1: Q / U. Skill2: R / O. Heal: H. Pause: Esc / P. Map: Tab / M.
- **Gamepad.** A jump, B/RT dash, X attack, Y special, LB skill1, RB skill2, LT heal, Start pause,
  Back map, d-pad and left stick to move (deadzones x 0.35, y 0.55). `interact` has no pad
  binding yet: SHELL picks one in settings.
- **Taps.** A tap shorter than a tick is latched, so it is never lost. `tools/checks/core.mjs input`
  gates this in Node with real `EventTarget` key events; a no-key control must fail it. It was
  also verified once in the browser with `KeyboardEvent`s.
- **The pause toggle is not read inside the tick.** `main.js` listens for Esc and P on `window` and calls
  `loop.pause(!loop.paused)`. The `pause` action still exists, for menus.
- **R3 FIXER additions (reason: review round 3, code finding 1 and 14).** Keydowns latch while the
  loop is paused, so menu keys pressed in the pause menu used to fire as gameplay on the first tick
  after an Esc resume. `clearLatches()` drops those latches but keeps keys still held; game.js calls
  it whenever the loop leaves pause with the menu open. `bind()` now releases held keys first,
  because a keyup is mapped through the NEW table and would leave the old action stuck held.

### 3.5 `core/events.js` (DOM-free)
```js
createEvents({ strict = true }) -> bus
bus.on(type, fn) -> off;  bus.off(type, fn);  bus.once(type, fn);  bus.emit(type, a?, b?, c?, d?)  // sync, allocation-free
bus.clear();  bus.count(type)
```
Names outside `EVENTS` throw in strict mode. A name prefixed `x:` is free-form, for experiments;
make a contract request to promote one. Arguments are positional:

| Event | Args | Emitted by |
|---|---|---|
| `scene:enter` / `scene:exit` | name | SHELL scenes |
| `room:enter` / `room:exit` / `room:clear` | roomId | game (`room:enter` is emitted in R3) |
| `door:open` | doorId | rooms |
| `player:jump` / `player:double-jump` | x, y | controller (`jump` is emitted in R3) |
| `player:land` | x, y, vyAtImpact | controller (emitted in R3) |
| `player:step` | x, y, material id | anim foot events |
| `player:dash` / `player:wall-slide` / `player:wall-jump` / `player:drop` | x, y, dir | controller (`drop` is emitted in R3) |
| `player:hurt` | damage, sourceX, sourceY | combat (emitted in R3 by hazards) |
| `player:die` / `player:heal` | amount | combat |
| `hit` | attackerId, targetId, damage, flags (bit0 crit, bit1 finisher, bit2 heavy) | combat |
| `kill` | targetId, x, y | combat |
| `telegraph` | entityId, kind, ticks | enemies (always paired with an sfx on its first frame) |
| `projectile:spawn` / `boss:phase` | id, ... | combat |
| `hitstop` | frames | feel bridge, which calls `loop.hitstop` |
| `shake` / `kick` / `flash` / `slowmo` | trauma / dx, dy / colour, frames / scale, frames | feel bridge, which calls the camera, renderer and `loop.timeScale` |
| `sfx` / `music` / `ambience` | name, x, y / trackId / id | anything; audio listens |
| `ui:toast` / `pickup` | text / kind, amount | anything; UI listens |

Feel rule (Emberwick digest §6): when several events fire in one tick, the bridge applies only
the **largest** trauma and the **longest** hitstop.

### 3.6 `core/debug.js`: the `window.__game` handle
The handle is exactly the `HARNESS.md` contract. `capture.mjs`, `determinism.mjs` and `perf.mjs` depend on it.
```js
parseFlags(search) -> { seed, paused, scene, realm, room, x, y, view, nohud, q, mute, god, ...raw }
DEV_SEED = 7
createDebugHandle({ loop, input, renderer, flags }) -> handle  // main.js sets window.__game = handle
handle.ready, pause(on), paused(), step(n), render(), capture(view), hash(view), views(), setView(v),
handle.input.{hold,release,tap,releaseAll}, actions(), info(), goto(scene, opts) -> Promise, cheat(cmd, ...args), perf()
handle.provide.info(fn) / goto(fn) / cheat(name, fn) / perf(fn) / stub(name, why) / unstub(name) / renderer(r)
```
- Game code registers through `provide` and never edits `debug.js`.
- `info()` merges every info provider, then adds `tick`, `paused` and `stubs`.
- Registered cheats: `god`, `hp n`, `heal`, `teleport x y`, `kill-all` (returns `{killed: 0}`) and `boon`
  (a stub). An unknown cheat returns `{error, known}`.
- Stubs currently listed in `info().stubs`: `player`, `enemies`, `cheat:boon`,
  `views:shadow,depth,occluder`, `audio`, and `scene:<name>` for scenes that are not built yet.

**URL flags** (`HARNESS.md`): `seed paused scene realm room x y view nohud q mute god`.
- **Look overrides** (R3, all "no verdict yet"): `deadzone ditherdist emissive shoulder wrap backz farambient rimk`, plus `scale` to force the upscale.
  Every `look.js` key works lower-cased in the URL; R3 FIXER added `foganchor` (1 world-anchored fog band, 0 the old
  screen-space one), `bouncek` (torch ground bounce), `vignette` now defaults to 0, and the LUT keys `snaphue` / `snaphuel`.
- **Unknown scenes.** `title`, `hub`, `boss` and `gallery` are not built, so `goto` shows the room
  scene with room `test`. `info().requestedScene` holds the request.
- **Room lookup.** It works without `realm`: `room=test` finds `ROOMS.test`, and `realm/id` is tried first when `realm` is given.

---

## 4. Art and rendering

### 4.1 Pixel contract (D9, IMPLEMENTED)
| Texture | R | G | B | A |
|---|---|---|---|---|
| colour RGBA8 | albedo r | albedo g | albedo b | **material id** (0 empty, 1..255) |
| data RGBA8 | relief height toward the camera (px) | emissive 0..255 | normal x (128 = 0) | normal y (128 = 0, y **down**) |

Layer and z come from the draw, not the pixel.

### 4.2 `art/pixelbuf.js` (DOM-free, IMPLEMENTED)
```js
new PixelBuf(w, h, mat = MAT.DEFAULT)   // .w .h .mat .color .data .nlock .hf
inside(x,y) covered(x,y) heightAt(x,y) materialAt(x,y) colorAt(x,y)
set(x, y, c, m, h, e255, nx?, ny?)      // FAST positional write; nx/ny given => locked normal
put(x, y, {c, m?, h?, e?(0..1), n?:[x,y]})
clear(x,y)  reset()  emissive(e01, mask?)
fill(paint)  rect(x,y,w,h,paint)  ellipse(cx,cy,rx,ry,paint)  line(x0,y0,x1,y1,paint)
capsule(x0,y0,x1,y1,r0,r1,paint)        // u along 0..1, v across -1..1 (analytic round limbs)
poly(points,paint)
deriveNormals({strength=0.35, edgeDrop=3, region?})
outline(c, {sides='tblr', h?, m?})      // actors only; tiles never get outlines
blit(src, dx, dy, {flipX?})             // flipX negates normal x
bounds(x0,y0,w,h) -> {x,y,w,h}|null  isEmpty(...)  toTransfer()  PixelBuf.fromTransfer(t)
bulge(u, amp)                           // sideways height for round parts
// paint = Spec | (x, y, u, v) => Spec | null
```

### 4.3 `art/palette.js` (GENERATED from `DESIGN_LOCK.json` by `tools/gen-palette.mjs`, IMPLEMENTED)
```js
PALETTE_SETS: { hub, preta, naraka, deva, wheel, hero, ui } -> { rampName: number[] (dark -> light) }
RAMPS: { "<set>.<ramp>": number[] }      e.g. 'hub.wet_stone', 'hero.soul_cyan', 'ui.wrath'
LIGHT_RECIPES, FOG_RECIPES, RESERVED_HUES, HERO_OUTLINE, REALM_SETS
ramp(name, t01)  rampAt(name, i)  rampColors(name)
paletteFor(set) -> number[]              // the set's ramps + hero + ui, de-duplicated (hub 90, preta 90, naraka 96, deva 85, wheel 83)
hex('#rrggbb') -> int
```
- The snap uses `runtimePalette(paletteFor(set))` from `render/lut.js`. It merges colours that
  fall into the same 6-bit LUT cell. One merge is known: `ui.panel_text #8a8496` and
  `ui.fading_grey #8a8494`, 0.003 apart in OKLab, which is invisible. A merge larger than OKLab 0.01 fails the check.
- `tools/checks/core.mjs palette-generated` fails if the module is stale.

### 4.4 `art/materials.js` (DOM-free, IMPLEMENTED; ART adds ids and never renumbers)
```js
MATF = { OCCLUDER:1, RECEIVES_SHADOW:2, WATER:4, UNLIT:8, FOLIAGE:16, METAL:32, MOTE:64, EMITTER:128 }
MAT  = { EMPTY:0, STONE:1, BRICK:2, EARTH:3, WOOD:4, METAL:5, BONE:6, CLOTH:7, FOLIAGE:8, WATER:9, ICE:10, SLAG:11,
         GOLD:12, MARBLE:13, PAPER:14, ROPE:15, BACKWALL:20, FAR:21, FG_SILHOUETTE:22, SPIKES:23, FLAME:40, LAMP:41,
         GLYPH:42, ACTOR:128, ACTOR_CLOTH:129, ACTOR_METAL:130, ACTOR_SKIN:131, ACTOR_EMISSIVE:132, FX:160,
         FX_MOTE:161, FX_SPARK:162, UI:200, DEFAULT:255 }
defineMaterial(id, { name, spec, gloss(0..3), rim, flags, footstep })  materialDef(id)
materialTable() -> Uint8Array(256*4)     // R spec, G gloss index, B rim, A flags (uploaded as a 256x1 texture)
```
- Id ranges: 1–127 world, 128–191 actors and fx, 192–254 UI and special, 255 the default solid.
- In R3 the light pass reads `UNLIT`, `FOLIAGE` (wrap lighting) and `EMITTER` (never darker than its paint).
  Spec, gloss and rim per material are SPEC for RENDER.

### 4.5 `art/registry.js` (DOM-free, IMPLEMENTED)
```js
registerArt({ id:'family.name', kind:'tile'|'prop'|'actor'|'decal'|'fixture'|'fx'|'ui'|'backdrop', size:{w,h},
              anchor?:{x,y}, layer?, params?, variants?, ref?, refRect?: [x,y,w,h] | (params)=>[x,y,w,h], notes?,
              light?: (params) => ({dx,dy,z?,radius,color,intensity,flicker?,castsShadow?,kind?}) | null,
              bake: (params, rng) => PixelBuf })
bakeArt(id, params = {}, seed = 1) -> PixelBuf     // rng = createRng(hash2(hashString(id), seed)): never list order
bakeArtCached(id, params, seed)  clearArtCache()  getArt(id)  hasArt(id)  artIds()  refRectFor(def, params)  artLight(id, params)
```
Upload: `renderer.atlas.add(key, buf, 'static') -> Region`. The key convention is `id|variant|frame|facing`.

### 4.6 Renderer (`render/renderer.js`; R3 milestone-1 subset IMPLEMENTED, RENDER deepens it)
> R4 additions (mirror water, ripples, shimmer, shaft landing, per-room look, `setScale`): see §12.6.

**Layer model** (`render/layers.js`, DOM-free):

| id | name | parallax k (default) | lit by | fog (env.fogAmt default) |
|---|---|---|---|---|
| 0 | FAR0 far backdrop | 0.25 | ambient × farAmbient + emissive | 0.7 (recipe `far`) |
| 1 | FAR1 far silhouettes | 0.5 | ambient × farAmbient + emissive | 0.45 (recipe `back`) |
| 2 | FAR2 mid architecture | 0.75 | ambient × farAmbient + emissive | 0.2 (recipe `mid`) |
| 3 | BACK back wall | 1 | all lights, light z + `backZ` (24): the wall sits backZ further from the light (R3 FIXER: the shader subtracted it, which put every torch behind the wall) | 0.12 |
| 4 | PLAY terrain, props | 1 | all lights | 0 |
| 5 | ACTORS player, enemies, pickups | 1 | all lights | 0 |
| 6 | FRONT grass, vines, fx in front of actors | 1 | all lights | 0 |
| 7 | FG foreground silhouettes | 1.3 | unlit | mixed toward `fgColor` by 0.7 |

- **Depth key.** It is `layer*256 + z` (z 0..255 within the layer), giving exact order with no CPU sort.
- **Layer camera.** A layer's integer camera is `floor(cam*k) − 1` (the 1 px margin). Content of
  a parallax layer is authored in **layer space**. A layer buffer that covers a room is
  `layerExtent(roomPx, viewPx, k)` px.
- **Sizes.** The internal frame is 640×360, the target is 642×362 (`TARGET_W/H`), and tiles are 16 px.
- **Bible mismatch.** WORLD_BIBLE §10 lists sky 0.1 / far 0.25 / mid 0.5 / fg 1.3. Rooms may set
  `env.parallax` per layer to follow it; the defaults follow the R3 brief.

**Frame API** (the only render module game code imports):
```js
createRenderer(canvas, { look?, lut?: {deadZone, maxDist}, quality?, scale?, onContextLost? }) -> r
r.setPalette(colors)                 // realm snap palette; LUT cached per palette + options (~70-170 ms build)
r.setEnv(env: RoomEnv)               // ambient, void, fog colour/amounts, fg colour, parallax
r.setRoom([{ layer, buf: PixelBuf, x, y }])   // chunk 256 px, skip empty, pack into 'room' atlas pages
r.beginFrame(camera: {x, y}, simTick)          // camera = float world px of the view's top-left
r.drawChunks()                                  // visible room chunks
r.sprite(region, x, y, layer, z = 128, flipX = false, flash = 0xffffff, flashAmt = 0, tint = 0xffffff, emissive = 0)  // allocation-free
r.drawSprite({ region, x, y, layer, z, flipX, flash, flashAmt, tint, emissive })                           // object form
r.rect(x, y, w, h, layer, z, color, mat, emissive = 0, height = 0)   // solid, lit
r.particle(x, y, layer, color, emissive = 0, mat = MAT.FX)
// EMISSIVE UNIT (R3 FIXER, review code finding 3): every renderer draw call takes emissive in 0..1
// (sprite, rect, particle). Pixel buffers store it as a byte (0..255) and particle presets list it as
// 0..255; their callers divide by 255 (phys/particles.js draw, rooms/fx.js lamps).
r.addLight({ x, y, z = 24, radius, color, intensity, flicker = 0, castsShadow?, kind?, id? })   // world px; culled + capped at 32 by score
r.hud.sprite(region, x, y, flipX = false, tint = 0xffffff);  r.hud.rect(x, y, w, h, color)      // 640x360 screen px, painter's order
r.endFrame()                          // gbuffer -> light -> snap -> hud -> present
r.setView(v) / r.view / r.views()     // final lit albedo normal height emissive light layer material
r.setHud(on) / r.setFade(f01)
r.readFrame(view = 'final') -> { w: 640, h: 360, rgba }   // re-runs passes from the same lists; 'final' includes the HUD
r.capture(view) -> PNG data URL;  r.hash(view) -> FNV-1a hex
r.atlas.add(key, buf, group = 'static') -> Region;  atlas.get(key);  atlas.addRect(buf, sx, sy, w, h, 'room');  atlas.clearGroup(g);  atlas.stats()
r.stats { drawCalls, lights, instances, chunks, quality, scale, floatTargets, lost };  r.paletteInfo()
```
`Region = { page, x, y, w, h, key? }`. Sprite positions are the world px of the region's
top-left, and the renderer rounds them. Sprites are drawn at whole pixels, and only the camera has a fraction.

**Instance layout** (24 B, `uvec4` + `uvec2`, divisor 1, one draw per atlas page):
`w0 = (x+32768) | (y+32768)<<16`, `w1 = w | h<<16`, `w2 = srcX | srcY<<16`,
`w3 = layer | z<<8 | flags<<16` (bit0 flipX, bit1 solid), and then:
- sprite: `w4` is flash RGBA (the a byte is the amount) and `w5` is tint RGB plus an emissive-add byte;
- solid: `w4` is colour RGB plus the material byte and `w5` is the data RGBA.

flipX mirrors texels and negates normal x. Flash keeps height and normals, so a flashed sprite still has its shape.

**Passes in R3:**
1. **G-buffer.** G0 = albedo + material, G1 = data, G2 = (layer, flags), plus depth16 with LEQUAL.
2. **Light.** Ambient, then for layers ≥ 3 up to 32 point lights:
   - `att = (1 − d²/r²)²` ("even");
   - wrap Lambert, wrap 0.35;
   - rim, 0.25 × (1 − Nz)² × max(N·l, 0);
   - emissive × 2.2;
   - hue shoulder, 0.6;
   - then fog per layer.
   Lights are in play-layer screen space with z toward the camera. The target is RGBA16F, or RGBA8 storing lit ÷ 2.
3. **Snap.** OKLab 64³ LUT with self-pinning, dead zone 0.45 and partner gate 0.22 (starter priors,
   no Samsara verdict). R3 FIXER: below OKLab L 0.5 the chroma axes weigh up to 1 + `hueK` (4) times
   the lightness axis (`lut.js` `hueK`/`hueL`, URL `snaphue`/`snaphuel`), so dark lit stone keeps its hue;
   chosen by measured hue error, no blind verdict. The 4×4 Bayer is anchored per layer: `(screen + layerCam[layer] + 4096) & 3`.
4. **HUD.** Into its own 640×360 RGBA8 target.
5. **Present.** Largest whole-number k. The source is `floor((out + round(frac·k))/k) + 1` within the 642×362 target, there is one shared fraction, and the HUD is drawn unshifted on top.

**What RENDER builds next, behind the same API** (rendering.md §9, WORLD_BIBLE §10):
- occluder mask, sky shadow map + analytic shafts, polar shadow maps for 16 lights (`castsShadow`);
- spec, gloss and rim from the material table;
- the bloom chain before the snap, and a composite pass (fog gradient, saturation squash, vignette, water, shimmer, grade);
  R3 FIXER (review F2): anything added before the snap must be anchored to world (layer) pixels or it
  crawls across palette edges when the camera pans. The horizon fog band is now fixed in each layer's
  world px (`fogAnchor` 1; `u_bandY` = where it sits with the camera mid-room) and the screen-space
  vignette defaults to 0 until a post-snap ramp step-down exists. `render.mjs --browser pan-no-crawl`
  gates this (4 px pans move every parallax-1 pixel byte for byte);
- R3 FIXER (review F5/F4): `bake.js` adds a kind `'bounce'` light on the floor under each torch
  (unshadowed, z 8, 0.6 r), scaled by `look.bounceK` (0.3, URL `bouncek`); torch flicker is sampled every
  4 ticks and quantised to 4 steps (`lights.js` FLICKER_HOLD/STEPS);
- R3 FIXER: `readFrame` / `capture` / `hash` throw while the context is lost (they used to return black);
- per-layer fractions with far-layer caches;
- debug views `shadow / depth / occluder` (then remove the stub);
- the quality governor with `q=` pinning;
- context restore (R3 only shows an error overlay on loss);
- an LUT worker, and a `ramp` partner mode if blind A/B wants it;
- a directional key light from `env.key`.

---

## 5. Animation (SPEC, ART; data model from animation-motion.md §2–3)

The rig is side-view, with two facings made by mirroring the **skeleton** before rasterising,
never the finished buffer. Parts are analytic shapes rasterised at 1× into a `PixelBuf`. Angles
are quantised to 16 steps (32 for weapons) with 4° hysteresis, there is a +0.15 px coverage bias,
and a cluster cleanup pass runs afterwards. Normals and height are analytic.

**Shipped in R3 (ART), differences from this draft:** the hero rig is `HERO_RIG` (`anim/hero.js`, PLACEHOLDER,
`buf` 64×48 with the ground pivot at 32,44) with clips `HERO_CLIPS.idle` and `.run` only; there is no `scarf[0..5]` joint
(the scarf is a `chain` part driven by `stepSecondary`); `applyLayers(pose, { vx, facing, landTicks, breath, lean, aim, tick })`
(no `hurtDir`); quantisation is per joint (`steps`: 16 default, 32 legs/neck/head/weapon, 64 spine/chest). Per tick:
`anim = createAnimator(rig)`, `anim.play(clip, blendTicks)`, `pose = anim.update(cb)` (clip events), `rig.applyLayers`,
`rig.fk(pose, facing)`, `rig.stepSecondary(1/60, feetX, feetY)`; per frame `rasterize(rig, pose, buf, { facing, flash })`
(it runs fk itself). Index: `anim/index.js`. The game's state machine is `src/game/hero_view.js` (INTEGRATOR): `CLIP_OF`
maps the 17 controller states (+ `dead`) to `idle`, `run` and six single-pose placeholder clips (`rise apex fall dash
wallslide hurt`, built from foot keys + IK); footsteps come from the run clip's events (`player:step`).

```js
// src/engine/anim/rig.js (DOM-free)
createRig(def: RigDef, opts?: { seed }) -> Rig         // joints: root spine chest neck head shoulder_n/f elbow_n/f hand_n/f
                                                       // hip_n/f knee_n/f ankle_n/f toe_n/f weapon scarf[0..5]
rig.pose: Pose  rig.sample(clip: Clip, tickInClip: number, out: Pose): Pose      // allocation-free into `out`
rig.applyLayers(pose, { vx, grounded, landTicks, aim, hurtDir })                // breathing, lean, land squash, aim, recoil
rig.solveIK(pose, targets)  rig.stepSecondary(dt, anchorX, anchorY)             // verlet scarf, springs (deterministic)
rasterize(rig, pose, buf: PixelBuf, { facing: 1|-1, flash: 0..1, ramps, outline }) -> { anchorX, anchorY }  // dom-ok exception only for buffers
// src/engine/anim/clips.js
loadClip(json) -> Clip   clipLength(clip) -> ticks   clipEvents(clip, fromTick, toTick, cb)
```
**Pose JSON:** `{ root:[x,y], rot:{joint:deg}, z?:{part:order}, emis?:{part:0..1}, stamp?:{name:variant} }`.

**Clip JSON:**
```json
{ "id":"player.atk1", "rig":"humanoid.v1", "loop":false,
  "frames":[{"pose":"p0","ticks":2,"ease":"step"}, {"pose":"p2","ticks":2,"ease":"step","smear":true}],
  "events":[{"tick":4,"type":"hitbox_on","box":[6,-22,18,14],"id":"h1"},{"tick":4,"type":"sfx","id":"swing_light"}],
  "ik":{"foot_n":[[0,1]]}, "rootMotion":[[0,0],[4,2]],
  "source":{"video":"refs/motion/atk1/clip.mp4","frames":[12,15],"cleaned":true} }
```
- Ticks are integers. Gameplay windows are validated against the clip, but gameplay data owns them.
- Frame counts and ticks per clip follow `DESIGN_LOCK player.animations`.
- Caches allowed: a part stamp keyed by (part, quantised angle, flash), and a whole frame keyed by (clip, frame, facing, flash, scarf hash).
- `tools/motion/**` follows animation-motion.md §5.

---

## 6. World

### 6.1 Room format v1 (IMPLEMENTED: `world/room.js` `parseRoom(def)`)
> R4 additions (room `hooks`, the R4 env keys, enemy waves, the `rest:censer` trigger): see §12.2 and §12.3.
```js
export default {
  format: 1, id: 'lantern_street', realm: 'preta', kind: 'combat'|'vertical'|'traversal'|'gauntlet'|'elite'|'shop'|'rest'|'boss'|...,
  placeholder?: true,
  legend: {                                   // '.' and ' ' are always empty
    '#': { kind: 'solid',  mat: 'stone' },    // kinds: empty | solid | oneway | hazard; mat = MAT name (lower-case)
    '=': { kind: 'oneway', mat: 'wood' },
    '^': { kind: 'hazard', mat: 'spikes' },
    'B': { kind: 'solid',  mat: 'backwall' }, // used in the back grid: painted back wall, never collides
    'P': { mark: 'spawn', id: 'start' },      // marker entry: placed at the tile's bottom-centre; cell stays empty
  },
  tiles: [ '####...', ... ],                  // play layer, 16 px tiles, all rows equal length
  back?: [ ... ],                             // back-wall grid, same size; any non-empty legend kind paints back wall
  markers?: [                                 // x, y in TILES (fractions ok); parsed to px
    { type: 'spawn', id: 'start', x, y },     // y = feet
    { type: 'door', id: 'east', x, y, h: 3, side: 'left'|'right'|'up'|'down', to: { room, door } },   // opens the edge rows
    { type: 'light', kind: 'torch'|'lamp'|'point'|..., x, y, z, radius, color: '#rrggbb', intensity, flicker, castsShadow },
    { type: 'enemy', enemy: 'needle_neck', x, y, wave?: 0 },
    { type: 'decor', x, y, w, h, theme },     // zone for ART auto-dressing
    { type: 'decor', kind: 'banner', x, y, cols, rows, spacing },   // R3 INTEGRATOR (rooms/fx.js): verlet cloth, top row pinned at (x, y)
    { type: 'decor', kind: 'chain', x, y, links, length, lamp? },   // hanging chain (length in tiles); lamp: a lantern + light on its end
    { type: 'decor', kind: 'rune', x, y, r },                       // rooms/dressing.js paints a 6-spoke emissive glyph on the back wall
    { type: 'prop', art: 'preta.lantern', params?, x, y },
    { type: 'camera', mode: 'lock'|'offset'|'vista', x, y, w, h, ... },
    { type: 'trigger', id, x, y, w, h },
  ],
  env?: { palette?: 'preta', ambient?: [r,g,b], voidColor?, fogColor?, fogAmt?: number[8], fgColor?, parallax?: [kx,ky][8],
          key?, sun?: { angle, color, intensity } | null, bloomK? },   // R3: key overrides the recipe key; sun = per-room
                                                                       // renderer.setSun (null = no sun); bloomK -> setEnv
  dress?: { far?, front?, fg? },              // R3 INTEGRATOR: rooms/dressing.js adds FAR0 sky + FAR2 towers, FRONT tufts, FG silhouettes
};
```
**Rules** (WORLD_BIBLE §5, DESIGN_LOCK `resolution.min_room_tiles`, all enforced):
- rooms are ≥ 40 × 23 tiles; boss rooms are exactly 40 × 23;
- there is a `start` spawn, and it is not inside a solid;
- every char is in the legend, and marker types are known;
- materials exist;
- `env.fogAmt` has 8 entries.

**Edges.** Beyond the map, the sides and ceiling are solid and the bottom is an open pit. A side
door opens its `h` rows above its y.

`parseRoom(def) -> ParsedRoom { id, realm, kind, w, h, pxW, pxH, map: Tilemap, back: Uint8Array, markers, spawns{id}, doors, lights, enemies, decor, props, env: RoomEnv, errors[], def }`.

`resolveEnv(e, realm)` fills the env from `LIGHT_RECIPES` and `FOG_RECIPES`. Ambient is the recipe
colour normalised to its brightest channel × intensity, unless the room overrides it. (The hub
recipe is near-black, so the test room overrides it; there is no verdict.)

### 6.2 Bake (IMPLEMENTED placeholder painters, `world/bake.js`)
```js
bakeRoom(room: ParsedRoom, seed) -> { layers: [{ layer, buf, x, y }], lights: BakedLight[], seed, stats,
                                     collision, markers, planes, chunks }            // R3 PHYS additions
registerTilePainter(plane: 'play'|'back', mat: number, fn: (ctx: TileCtx) => void)   // later wins
registerSurfacePainter(plane, fn(buf, { room, map, mask, kinds, w, h, seed, palette, plane }) | null)   // R3 PHYS: once per plane
// TileCtx = { buf, tx, ty, px, py, mat, kind, seed: hash3(roomSeed, tx, ty), roomSeed, open:{up,down,left,right}, plane, palette, map, room }
```
- **Seeds.** The room seed is `streams.seedFor('room:' + id, visitIndex)`, so a different run seed gives different stone.
- **Torches.** A light of `kind: 'torch'` also paints its sconce and flame (every light has a
  painted emitter, WORLD_BIBLE §10).
- **Far layer.** A placeholder FAR1 silhouette band is added.
- **R3 wiring.** `main.js` calls ART's `installTilePainters(registerTilePainter)` once at module load (stone, brick,
  earth, wood, back wall; spikes keep bake's placeholder). The torch sconce is `MAT.FIXTURE` (24, non-occluding metal,
  added R3) so a `castsShadow` torch is not shadowed by its own bracket. The play scene runs
  `dressRoom(room, baked, roomSeed)` (rooms/dressing.js) after the bake, before `renderer.setRoom`.
- **Future work.** PHYS adds time slicing or a worker (it stays synchronous when paused). ART adds the
  real painters, surface analysis, dressing and the fringe.

### 6.3 Collision (IMPLEMENTED, `phys/`)
```js
TILE = 16;  TK = { EMPTY:0, SOLID:1, ONEWAY:2, HAZARD:3 }
new Tilemap(wTiles, hTiles, edges?)  .kinds .mats .edges .openLeft .openRight .version .onChange
kindAt(tx,ty) matAt(tx,ty) set(tx,ty,kind,mat) solidAt(px,py) rectSolid(x,y,w,h) rectHas(x,y,w,h,kind) hazardIn(x,y,w,h)
hazardTouch(x,y,w,h, depth = 8)                       // R3: only the spike half of a hazard tile (the game uses this)
oneWayTopAt(x, w, feetY) groundBelow(x, y, maxDown, oneWay) raycast(x0,y0,dx,dy,maxDist) -> distance | Infinity
new Mover({x,y,w,h})  .x .y (int px, top-left) .rx .ry .vx .vy .dropThrough .noOneWay .noclip
  .grounded .onOneWay .wallL .wallR .ceiling .hitX .hitY
moveX(map, px) -> blocked;  moveY(map, px, cornerNudge = 0, prefer = 1) -> blocked;  contacts(map);  depenetrate(map, max);  embedded(map)
```
- Movement is integer px with sub-pixel remainders and symmetric rounding, stepped 1 px at a time, with axes resolved separately.
- One-ways block only downward motion with the feet exactly on the tile top, and never while `dropThrough > 0`.
- The `mover-random-walk` check (5000 ticks) gates this, with a no-collision control.
- R3 PHYS additions (all DOM-free): mover `moveX(map, px, nudgeUp, nudgeDown)`, `moveExactX/Y`, `wallAt`, `isRiding`,
  `embeddedAny`; `phys/solids.js` `Solid`; `phys/hitbox.js` `createHitSystem, TEAM, HITF`; `phys/verlet.js`
  `createVerlet, makeRope, makeChain, makeBanner, STICK, VPF`; `phys/particles.js` `createParticles, PRESETS, PCOL`;
  `world/validate.js` `validateRoom, validateWorld, REACH_DEFAULTS`; `world/transition.js` `createTransition, findExit, doorEntry`.

### 6.4 Camera (IMPLEMENTED, `world/camera.js`)
```js
createCamera({ lookahead:48, flipAfter:24, lerpX:0.12, deadzone:16, groundOffset:-40, vWindow:[-48,64], lerpY:0.08, lerpYLanding:0.15, maxShake:8, shakeDecay:1.6, seed })
cam.setBounds(x,y,w,h)  cam.snapTo(cx,cy)  cam.follow({ cx, feetY, vx, facing, grounded, landed })  // once per tick
cam.shake(trauma01)     cam.view(alpha) -> {x,y} (reused; interpolated + deterministic shake)
```
- The view is clamped to the room, and a room smaller than the view is centred. There is never zoom.
- R3 PHYS shipped the rest: `follow()` also reads `vy`, `lookY`, `idle`; `setZones(cameraZones(room))`, `lockArena`,
  `unlockArena`, `kick`, `shakeOffset`, `clampAxis`. The play scene passes `lookY` (input axis) and `idle` and sets zones on enter.

### 6.5 Entities and world queries (SPEC, PHYS)
```js
// src/engine/world/entity.js (DOM-free)
class Entity { id; type; x; y; w; h; vx; vy; hp; facing; dead; hittable; update(dt, world); draw(r, alpha); hurtbox(out); hitbox(out); onHit(hit); onRemove() }
createEntityList() -> { add(e) /* deferred during update */, update(dt, world), draw(r, alpha), sweep(),
                         query(x, y, w, h, out[]) /* spatial hash 32 px, results sorted by id */, byId(id), count }
world = { map: Tilemap, entities, player, events, rng: streams, tick }
```
Hit order is by entity id, so it is deterministic. Each entity's sub-pixel state lives on the entity, never in globals.

---

## 7. Game layer

### 7.1 `createGame(deps)` (R3 PLACEHOLDER; SHELL keeps the shape)
> R4: scenes are `title, hub, dive, room, death`; every in-game scene change goes through the flow table; the play scene runs
> the combat kit and the enemies. See §12.1, §12.4 and §12.5.
```js
createGame({ renderer, input, loop, events, debug, flags, createController?, rooms?, storage? }) -> { update(dt, tick), frozen(dt, tick), render(alpha), goto(scene, opts) -> Promise, info() }
// main.js (R3) passes createController: (t) => createPlayerController(resolveTuning(t)) and rooms: ROOMS (src/game/rooms/index.js,
// which must include 'hub'); it validates RUN_SET with validateWorld at boot (errors -> info().stubs.rooms + console).
```
- `main.js` calls `input.update()` and then `game.update()` every tick. During hitstop it calls `game.frozen()` instead.
- `goto` re-seeds the streams when `opts.seed` is given.
- Info fields follow `HARNESS.md`, plus `requestedScene` and `render{...}`.

**Scenes** (SPEC, SHELL): `{ name, enter(opts) -> Promise|void, exit(), update(dt, tick), frozen?(dt, tick), render(alpha), info() }`,
registered by name (`title`, `hub`, `room`, `boss`, `gallery`). A transition fades over 11 ticks,
bakes behind black, then fades in over 14 ticks. **Shipped:** the fade is SHELL's Bayer-dithered panel-ink veil drawn
in the HUD (palette-safe, visible to `capture`/`hash`), not `renderer.setFade` (used only with `nohud=1`). Doors use
PHYS's `findExit(room, body)`; arriving through a door id spawns at `doorEntry(room, id)` facing into the room. PHYS's
`createTransition` is not used by the game (its `setFade` would be invisible to captures).

### 7.2 Player controller (IMPLEMENTED R3, PHYS; wired by main.js)
**Shipped:** `createPlayerController(tuning?, { plunge? })` -> `{ T, update, hurt(p, srcX), hitLanded(p), plungeBounce(p),
invulnerable(p) }`; `createPlayerBody`, `initPlayerFields`, `resolveTuning`, `STATES` (17 names: idle run skid rise apex fall
land land_heavy wallslide walljump doublejump dash plunge plunge_land hurt stillness let_go). The game keeps play.js's partial
`TUNING` (phys.mjs controller-drop-in depends on it being partial) and `resolveTuning` completes it. Hazards:
`map.hazardTouch` -> `controller.hurt(player, player.x + 6 + facing * 8)` (knockback away from the facing) + 10 damage.
```js
// src/game/player/tuning.js: every number from DESIGN_LOCK player.tuning (the JSON wins); a check compares them.
// src/game/player/controller.js
createPlayerController(tuning) -> { update(body: Mover & PlayerFields, input, map: Tilemap, dt, events) }
// PlayerFields: facing, coyote, jumping, landed, state, hp, maxHp, iframes, prevX, prevY (+ PHYS adds dash/wall/plunge state)
```
- The R3 placeholder covers: run at 140 px/s, ground accel 1400 and decel 2100, air control 0.65,
  jump v0 390, gravity 1070 rising and 1700 falling, cut ×0.4 on release while rising, max fall
  420 (fast fall 560 holding down), coyote 6, buffer 6, corner nudge 6, and drop-through 12 on
  down + jump while on a one-way.
- Measured in the gate run, a 1-tick jump tap is back on the ground by the time `shot:air` is
  taken, 21 ticks later, so that shot shows the player grounded. A held jump is airborne at +16 ticks (`out/r3-spine/held-held-*.png`).

### 7.3 Save and settings (SPEC, SHELL)
`save.js`: `load() -> SaveV1 | null`, `save(state)`, `wipe()`, versioned (`{v:1, meta, run?}`), localStorage with
try/catch, and never read inside the sim. `settings.js`: `{ volumes{master,music,sfx,ui}, bindings, screenShake, flashes,
steadyTelegraphs, scale }`, applied through `input.bind`, the audio buses and `renderer` options.

---

## 8. Audio (SPEC, SHELL)
WebAudio only. SFX are synthesised in code (D9). Music and ambience may be decoded files played by our own engine.
```js
createAudio({ mute }) -> audio
audio.unlock()                                  // on the first pointerdown / keydown
audio.sfx(name, { x?, y?, pitch?, gain?, listenerX? })   // voice pool 24 (+6 ui), per-id token bucket, pan = dx/340
audio.music(trackId, { fade = 1.5 })  audio.ambience(id, { fade })  audio.duck(amount, hold, attack, release)
audio.setVolume(bus: 'master'|'music'|'sfx'|'ui'|'ambience', v01)  audio.stopAll()
audio.attach(events)                            // listens to 'sfx', 'music', 'ambience', 'hit', 'player:*', 'telegraph', ...
```
- Pitch and gain variation come from `streams.stream('audio')`, never `Math.random`.
- `mute=1` creates a silent graph, so captures never depend on audio.
- Audio runs outside the sim and never feeds back into it.

## 9. UI (SPEC, SHELL)
> R4: the HUD moved to `src/game/hud`; kit changes are listed in §12.8.
All UI draws through `renderer.hud`, in 640×360 screen px. Fonts are ASCII-art glyphs painted
into `PixelBuf`s and added to the atlas `'static'` group: 3×5 and 5×7 per DESIGN_LOCK `palettes.ui.font`.
```js
createUI(renderer) -> ui
ui.text(str, x, y, { font: 'small'|'body', color = 0xefeaf5, align: 'left'|'center'|'right', shadow = 0x0b0a12, maxW? }) -> width
ui.measure(str, font) -> { w, h }
ui.panel(x, y, w, h, style = 'ink')            // ui.panel_ink ramps, 1 px frame, corner ornaments
ui.bar(x, y, w, h, value, max, { fill = 'ui.hp_red', fading?: number })   // fading-health segment
ui.icon(id, x, y, { tint })                     // icons registered as art 'ui.<id>'
ui.typewriter(id, str, { cps: 42 })             // advanced by the sim tick, not the clock
```

## 10. Testing contract
- **One command, no browser:** `node tools/check.mjs` runs every `tools/checks/*.mjs` as a child
  process. Each check file prints `PASS`/`FAIL name — detail` lines and exits non-zero on failure.
  Add a check by adding a file.
- **Browser gates:**
  - `node tools/determinism.mjs`: two fresh boots give the same hashes at 10 checkpoints for
    final/albedo/light, and seed 8 differs.
  - `node tools/capture.mjs ... --strict`: then **look** at the PNGs.
  - `node tools/perf.mjs --gpu metal`: real time, unpaused, reads `__game.perf()`.
- **Fixtures.** Each builder's `tools/fixtures/*-test.html` is a page that boots only that builder's
  module and installs a `window.__game`-compatible handle, so `capture.mjs --entry tools/fixtures/x.html`
  works (see `tools/fixtures/stub.html`).
- **Headless.** Use only Playwright's `chrome-headless-shell` (`tools/cdp.mjs`), with
  `--gpu swiftshader` for deterministic captures and `--gpu metal` for timing. Under SwiftShader,
  rAF fires only a few times a second when idle, so test logic with `step(n)` and never with wall-clock waits.

**What each R3 gate covers**
- `core.mjs`:
  - rng determinism and keyed forks;
  - palette self-snap, the generated palette and art/room bake determinism;
  - the mover random walk with one-ways;
  - room format rules and DOM-free scanning;
  - loop (`step` exactness, pause, hitch cap, hitstop, timeScale);
  - input (tap, hold, buffer/consume, key latch);
  - events;
  - every export name in this document.
- `determinism.mjs`:
  - frame hashes for final/albedo/light at 10 checkpoints;
  - player state equality;
  - the seed-8 control;
  - all 19 `__game` members;
  - every `final` pixel on the runtime palette (the unsnapped `lit` control must fail).
- `perf.mjs`: real-time tick rate on Metal.
- `capture.mjs --strict`: no page errors. The PNGs are looked at by a person or agent.

**Note on core.mjs imports.** `tools/checks/core.mjs` imports PHYS's `world/room.js` and
`world/bake.js` and the INTEGRATOR's `rooms/test/test_room.js`. Keep their exported names, or the
core check fails: make a contract request to move it.

## 11. Known gaps at R3 (for the lead)
> The R4 state (what the slice closed, what is open now) is §12.10.
- **These run in the build but have no automated check:**
  - the world-anchored dither (crawl-free motion);
  - flipX normal mirroring;
  - drop-through and hazard damage in the game;
  - gamepad input;
  - parallax offsets (seen in the `layer` view captures: the far plane moves about half as far as the play plane);
  - the present pass.

  The present pass was verified once, ad hoc. `capture --page` was taken mid-scroll
  (cam.x 81.95, so k = 2 and shift = round(0.95·2) = 2 output px) and compared with
  `capture('final')`. With that 1-internal-px shift, 99.99% of pixels match. The unshifted mapping
  matched only 81.9% and served as the control. The page has 2×2 blocks, is upright, and has the HUD at top-left.
  RENDER should turn this into `checks/render.mjs`.
- The test-room look is placeholder only: wet_stone is very dark, the snap's 'nearest' partner
  mixes dark greys with the indigo and maroon ramps, and the torch pool is faint at the raised
  ambient. No look value has a verdict.
- (fixed R3 INTEGRATOR) Context restore is wired in main.js (overlay `#ctx-lost`, loop paused while lost, hash identical
  after restore); the hub and preta LUTs are prefetched in the worker before the first goto.
- (fixed R3 INTEGRATOR) `cdp.mjs` profile cleanup retries (`maxRetries: 5`) and never throws.
- R3 integration gaps: the hero is ART's PLACEHOLDER rig (idle + run; other states are single INTEGRATOR poses); HP resets
  on every room enter (play.js `spawnPlayer`); hub masonry and back wall share tones, so platforms barely read in albedo;
  look values (ambient, sun, bloom) in the test rooms have no verdict.

---

## 12. R4 slice: the contract as built (INTEGRATOR, 2026-12-02)

What the eight R4 builders and the slice integrator added on top of §1-§11. Where this section and an
earlier one disagree, this one is what the code does.

### 12.1 Registry, run set, flow
- `src/game/rooms/index.js`: `ROOMS` = `test`, `test2`, `hub` (the Ford of Lamps, `rooms/hub/hub_room.js`; `ford` is an
  alias), `hub_placeholder` (SHELL's 60x24 R3 hub), `lantern_street`, `ash_stair`, `incense_garden` (`rooms/preta`).
  `RUN_SET` = the three preta rooms (one closed loop); `TEST_SET` = `test`, `test2`. `main.js` validates both with
  `validateWorld` at boot (errors -> `info().stubs.rooms` + console).
- Scenes: `title`, `hub`, `dive`, `room`, `death`. Scene changes in play go ONLY through `sh.flowGo(event, opts)` against
  `src/game/scenes/flow.js` (`FLOW`, `walkFlow`, `firstRoomId`, `newRun`): `title --continue|new--> hub --descend--> dive
  (day 1) --land--> room (day 2 = `lantern_street`) --door--> room (day + 1) ...; room --die--> death --reborn--> hub
  (deaths + 1); hub | dive | room --quit--> title`. A door whose `to.room` is not registered leads back into the same room.
- A hub needs: spawn `shore` (falls back to `start`), trigger `gate`, one door with `to` (right side preferred).

### 12.2 Room hooks and env (format v1 additions)
```js
def.hooks = { bake?(room, baked, seed), runtime?({ renderer, events, room, baked, seed }) -> { update(dt, tick, player), draw(renderer, loopTick, cam, player), exit?() }, npcs?: true }
```
- `hooks.bake` runs after `bakeRoom` + `dressRoom`, before `renderer.setRoom`: it may repaint or replace `baked.layers` and
  append `baked.lights`. `hooks.runtime` is built after the room fx; `npcs: true` means the runtime draws the NPC bodies.
  Decor vocabularies of the two realms: headers of `src/game/art/hub/*.js` and `src/game/art/preta/dress.js`, `runtime.js`.
- `resolveEnv` passes `look`, `fogColors`, `grade`, `shaft`, `water`, `shimmer` through verbatim (renderer validates).
- Triggers the play scene knows: `npc:<id>` (Speak / Look), `gate` (Descend), `rest:censer` (Rest: once per visit,
  +40% max HP, Fading cleared; the amount is NOT LOCKED).
- Enemy markers: `{ type: 'enemy', enemy: 'needle_neck' | 'lantern_moth' | 'bone_broker', x, y, wave?, elite?, trait?, facing? }`
  (tiles; walkers snap to the ground within 36 px, a moth marker is its hover row).

### 12.3 Play scene: one sim tick (src/game/scenes/play.js)
```
kit.update(player, input | NULL_INPUT, map, dt, tick)      // REPLACES controller.update: attacks + movement, Fading, Ember regen, Joss motes
enemies.update(dt, tick, { map, player, lights: baked.lights, wallet: player })
kit.submit(player); enemies.submit(kit.hits); kit.resolve(player); enemies.afterResolve(kit.hits)
player.iframes--                                            // the scene still counts hurt i-frames down
hazards -> kit.hurtPlayer(player, 10, srcX, srcY)           // pits: a fresh body at 'start', numbers carried, 10 damage
waves: next wave WAVE_GAP_F (50, NOT LOCKED) ticks after enemies.alive() === 0; 'room:clear' after the last
sh.run mirror (joss, embers, emberT); hero.update(player, tick); cfx.tick(player, tick); room fx; room runtime
death: 'player:die' once at the blow; sh.onDeath after TUNING.combat.deathF (88) ticks of player.deadTicks
```
- **Authority.** While a play scene runs, the BODY holds `hp, fading, fadeDelay, ember, emberT, joss, dead, deadTicks`
  (src/game/player/combat.js fields). `sh.run` mirrors them each tick and carries them across doors; a value written into
  `sh.run.joss` / `.embers` from outside (cheat `hud`) is taken over by the body on the next tick.
- **Frozen ticks** (hitstop): nothing in the sim runs. The scene holds interpolation, draws enemies at alpha 1 and counts
  the enemies' `flashT` down (2 loop ticks of white, then the tint: DESIGN_LOCK hit_flash). Impact FX run on the loop clock.
- **One per bus:** `sh.feel = attachFeel({ events, loop, camera: () => sh.camera, shakeScale: () => settings.screenShake })`
  and the audio bridges (below). Everything else (kit, enemy system, combat FX, room FX, hero view) is one per play scene.
- **Draw order:** chunks, room lights, placeholder NPCs (only without `hooks.npcs`), enemy lights + enemies, hero (skipped
  while blinking or while `cfx.heroHidden()`), room fx, combat fx, `kit.joss.draw`, room runtime, heart-light, HUD.
- **Doors do not lock** while enemies live (R4 ruling pending; shell.mjs walks the door leg under `cheat god`).
- Scene object extras for cheats: `player()`, `room()`, `talk(npc)`, `hurt(n, by)`, `place(name)`, `teleport(x, y)`,
  `enemies()`, `kit()`.

### 12.4 Combat, enemies, FX (game layer; details in each module's header)
- `src/game/combat/index.js` `createCombatKit({ events, controller, seed, god, beforePlayerHurt })` -> `{ T, hits, joss,
  player, update, submit, resolve, hurtPlayer, killPlayer, reset(seed), initPlayer(p), heartLight, flash, playerFlash, info(p) }`;
  `attachFeel`, `takeDamage`, `FERRY_POLE`, `ATK`, `HITX` are re-exported. The hit system is `phys/hitbox.js`
  (`HITF` gained `PLUNGE: 16` in R4; bits 32+ are the game's `HITX`).
- `src/game/enemies/index.js` `createEnemySystem({ events, hits, onDropJoss, steadyTelegraphs })` -> `reset(map, { seed, tick,
  fallIn })`, `spawn`, `spawnFromRoom(room, { wave })`, `update`, `submit`, `afterResolve`, `lights(r)`, `draw(r, alpha)`,
  `view(r).prewarm(type)`, `alive()`, `count()`, `cleared()`, `killAll()`, `info()`, `attackInfo(id)`, `beforePlayerHurt`.
- `src/game/fx/index.js` `createCombatFx({ events, seed, kneelF, deathF })` -> `setHero(getBuf, ax, ay)`, `enter`, `exit`,
  `tick(player, loopTick)`, `draw(r, loopTick, player)`, `heroHidden()`. `rooms/fx.js` `createRoomFx({ events, land: false })`
  leaves the landing puff to it.
- `src/game/hero_view.js` (API unchanged) + R4: `draw(feetX, feetY, loopTick?)` (flash timed on the loop clock), `buf()`
  (current pose, for the FX), `heart` (the heart-light record). The rig is `src/game/player/hero` (`hero.v2`, 112x96 buffer,
  ground pivot 56, 68; `heroStill(clip, tick, opts)` is the DOM-free still renderer).
- Engine anim additions the hero uses (opt-in; the R3 rig still works): pose channels `tr / hide / exact`, lag joints,
  `line` and `jpoly` parts, `even` capsules, `rig.rawFK`, chain `drift / wave / floor` (src/engine/anim/rig.js, chain.js).

### 12.5 Events added in R4 (all positional)
| Event | Args | Emitted by |
|---|---|---|
| `hitstop` / `shake` | frames / trauma | combat kit: ONE of each per tick, the largest |
| `hit` | attackerId, targetId, damage, flags | combat kit |
| `kill` | id, x, y | enemies, kit targets |
| `telegraph` | id, kind (`bite` \| `fold` \| `rattle`), ticks | enemies |
| `projectile:spawn` | id, `coin` \| `paper`, x, y | enemies |
| `pickup` | `joss` \| `boon`, n | kit Joss motes, bait, boon choice |
| `room:clear` | roomId | play scene, after the last wave |
| `player:heal` | hp | play scene (rest censer) |
| `x:swing` (kind, feetX, feetY, facing), `x:hit-fx` (x, y, flags, dir), `x:vault`, `x:plunge`, `x:plunge-land`, `x:stagger`, `x:player-dead`, `x:recover`, `x:hero-anim` (type, clip, event, facing), `x:mantle` | | PROVISIONAL (`x:` prefix; promotion is the lead's call) |

Audio bridges (play.js, one per bus): `x:swing` -> `slash_light` / `slash_heavy`, `x:vault` and `x:plunge` -> `dash`,
`x:plunge-land` and `x:stagger` -> `hit_stone`, `player:wall-jump` -> `jump`, `x:recover` -> `lamp_light`,
`projectile:spawn` -> `coin_ricochet` / `paper_burn`, `room:clear` -> `bell`. `audio.js` maps `telegraph` kinds to
`preta_bite` / `moth_fold` / `abacus_rattle`. Ambience follows `room.env.palette` (`hub`, `preta`); the title has its own.

### 12.6 Renderer additions (RENDER R4)
- **View** `water`: dimmed scene + water depth (blue), slid rows (teal), glints, ripple rings (white), mirror pixels with no
  on-screen source (red), shimmer regions (dark red), displaced pixels (magenta).
- **Pass 4b `post`** between composite and snap: mirror water, ripple rings, light glints, heat shimmer; whole-pixel texel
  fetches only; skipped when the room has no WATER pixel and the frame has no shimmer region.
- **API:** `r.ripple(x, y, strength = 1, simTick)` (call from the sim tick), `r.waterAt(x, y)`, `r.waterBelow(x, y)`,
  `r.shimmer(x, y, w, h, strength = 1)` (per frame, at most 8), `r.setScale(k)`, `r.lookDropped()`. `r.setEnv` also reads
  `look`, `fogColors`, `grade`, `shaft`, `water`, `shimmer`.
- **Look order:** `LOOK_DEFAULTS` < room `env.look` < URL < `createRenderer({ look })`. `env.bloomK` is a room look value
  (the URL beats it).
- **Light pass:** shaft landing patch (`landK`, `landDepth`, `landReach`, `landBands`) where a sun beam meets its first
  occluder, coloured by `env.shaft.color`. **Composite:** fog colour per layer (`env.fogColors`), `shaftOpen` / `shaftWide`.
- **Snap:** `LUT_DEFAULTS.deadZone` 0.45 -> 0.48 (measured, no blind verdict).
- **Stats** (`info().render`): `water`, `ripples`, `shimmer`, `post`, `lookDropped`.
- **Water rule for painters:** paint the surface line + body with a WATER-flag material on layers 3..6; the waterline of a
  pixel is the top of its own vertical run of water; keep the body dark. Far planes painted at final values use
  `MAT.FG_SILHOUETTE` as "unlit far" (a `MAT.SKY` is an open ART request).
- **Lights:** 32 per frame; selection favours lights near the frame centre and bright ones (`lights.js select`).

### 12.7 Harness additions
See HARNESS.md (R4 block): scenes `dive`, `death`; cheats `warp`, `flow`, `hud`, `boon-offer`, `hurt`, `kill`, `menu`,
live `kill-all`; `info().enemies`, `info().shell.play.{combat, cfx, wave, feel}`, `info().shell.{flow, dive, title}`.

### 12.8 UI kit (SHELL R4)
`ui.heartLight`, `ui.card`, `ui.makeCard` are gone. The HUD is `src/game/hud`: `createHud(renderer, ui)` -> `draw(state,
tick)`, `drawVitals`, `portrait(id)`; `hudState()`; `createBoonChoice(renderer, ui)`. Added: `ui.frame(x, y, w, h, rim, fill)`,
`panel(..., 'bright')`, `ui.menu(items, x, y, sel, align, tick, disabled, lineH, face)`, display styles `pearl sky water dim
off`, icon `cursor_heart`. The title, the dive and the death sequence are HUD-space paintings (`scenes/title_art.js`,
`dive_art.js`), not lit world layers.

### 12.9 Ownership of files added in R4
`src/game/player/hero/**`, `src/game/hero_view.js` HERO · `src/game/combat/**`, `src/game/player/combat.js`,
`src/game/fx/**` COMBAT · `src/game/enemies/**` ENEMY · `src/game/rooms/hub/**`, `src/game/art/hub/**` HUB ·
`src/game/rooms/preta/**`, `src/game/art/preta/**` PRETA · `src/game/hud/**`, `src/game/scenes/{flow,dive,dive_art,title_art}.js`
SHELL · `tools/review/**`, `tools/checks/tools.mjs`, `tools/sheets.mjs`, `tools/motion/**` TOOLS · `src/game/rooms/index.js`,
`src/game/rooms/fx.js`, `src/main.js`, the INTEGRATOR-marked wiring in `src/game/scenes/play.js` INTEGRATOR.

### 12.10 State at the end of R4, and what is open
- Closed since §11: the hero is the real rig with 26 clips; HP, Fading, Embers and Joss carry across doors; the hub and
  the first realm have value-designed rooms; enemies exist; the test-room look is no longer on the shipped path.
- Open (each also in contract-requests.md): doors do not lock on live enemies; Let Go, Bardo Breath, parry, masks, boons,
  shop are not built; the hero's hurt flash is white where LOCK asks for a red rim; emitters and the hit flash bloom
  (RENDER asks deferred); the heart-light tints pale albedo near the hero; `MAT.SKY` / `MAT.FX_DUST` (ART); `entity.js`
  and up doors (PHYS); every NOT LOCKED number (COMBAT's list, `WAVE_GAP_F`, `REST_HEAL_PCT`) and every R4 look value
  still has no playtest or blind verdict; the enemy sounds were never listened to (captures are muted).


## 13. R5 integration: the contract as built (INTEGRATOR, 2026-12-02)

### 13.1 Registry (src/game/rooms/index.js)
- `ROOMS` = test rooms + hub + every `*_ROOMS` export of the realm indexes (preta, naraka, deva, wheel), each under its own id
  (`realm/id` when the id is taken). The realm-boss arenas live with their bosses and join here: `coil_chamber`
  (bosses/divided_coil/arena.js, realm II) and `throne_of_sweet_sleep` (bosses/moha/arena.js, realm III); `mothers_larder` is in
  preta's index; `hub_of_the_wheel` in rooms/wheel.
- `RUN_METAS` = realm -> metadata; naraka and deva get their boss rows appended here (`withTemplates`). 23 run templates.

### 13.2 Play scene additions (src/game/scenes/play.js; R4 order of §12.3 kept)
- Enemies: `createNarakaEnemySystem(opts)` (superset of the realm I system + the Divided Coil) decorated by `attachDeva(enemies)`;
  `enemies.knows(type)` tells the run composer which types exist (no stand-ins in realms II/III); `isFlyer` reads all three realms' data.
- Bosses: `createBossHost` (src/game/scenes/boss_host.js) gives one surface for four seams: the Mother (arena runtime `rt.combat`),
  the Coil (inside the enemy system), Moha (`createMohaFight`, built BEFORE the room runtime because the arena reads `room.boss`)
  and the Knot (`createKnot`). One tick:
  `kit.update -> enemies.update -> boss.update -> kit.submit -> enemies.submit -> boss.submit -> kit.resolve -> enemies.afterResolve -> boss.afterResolve`.
  The kit's `beforePlayerHurt` asks the boss first. The room clears (doors, `room:clear`, the run day's reward) only when
  `enemies.alive() + boss.alive() === 0`; the Knot holds the room until `x:knot-ending`. `boss.hud(ui, t)` draws the one boss bar
  (name, HP, 66 / 33 marks) after the HUD. A realm boss's end emits `x:boss-down` (kind, animal): the hub frees the animal once
  (`freeAnimal`), the Coil sets `flags.coil_killed`.
- Day 49: `x:knot-ending` 'ordinary' | 'true' pays the Knot's drops into the run and calls `sh.onVictory({ ending })` (game.js:
  ledger, `endings[kind]++`, first clear); after the credits a 'true' ending enters the hub with `setHubView({ ending: 'true' })`
  (the dark-out). 'rebirth' goes through `sh.onDeath` (killer "the pull of a bright door").
- Systems: after `spawnPlayer`, `kit.systems.enterRoom({ run, meta: systemsMeta(save.meta), room, baked, seed, dropBait })` and
  `kit.setWeapon(player, run.weapon)`; `cfx.setSystems(kit.systems)` once. `systemsMeta(meta)` (exported) = `{ lamps, links: [ids],
  echo, flags }` from the hub state. The body owns the swap cooldown (play.js no longer decrements `run.swapCd`).
- Room runtime ctx gains `hits: kit.hits` and `steadyTelegraphs` (a boss arena then runs its boss on the shared hit system).
- Deva room hazards: `x:room-hazard` (kind, dmg, x, y) -> `kit.hurtPlayer`; `x:affliction` ('deva_drowsiness', n) and
  `enemies.deva.onDrowsy(n)` -> `kit.systems.pollen(player)` per 20.
- Hub: dialogue from src/game/hub/dialogue.js with `talkState(meta, hub, npc, rebirth)`; `hub.talks[npc]++` per line. A second
  Interact in an NPC's zone after their line opens their station panel (`sh.stations`, hosted like `sh.choice`: while open only it
  steps; commands from menus.js `inputCommand` with 'ok' -> 'confirm', map / skill2 -> 'tab'); trigger `station:rim` opens the Links.
  `setHubView(hubViewOf(meta))` before baking the hub or the wheel arena; `scene.relight()` re-bakes the hub after a purchase.
- Audio: `sh.audio.setHeart(hp / maxHp)` every tick; ambience 'naraka_cold' on cold-half days. The heart's floor pool is lavender-grey
  (0xb8b0d0) on the cold half (LOCK 3.2), NOT LOCKED.
- Hub arrival after a death: `hero.cue('resurface')`.

### 13.3 Shell (src/game/game.js, save.js, main.js)
- `registerSystems(SYSTEMS)` at load (src/game/systems/index.js replaces run/systems.js fallbacks except `raiseOffer`).
- A hub descent: `newRunState(..., { weapon, mask } from the hub loadout)`, then `keepsake`, `vows` from `runModifiers`, then
  `SYSTEMS.startRun(run, systemsMeta(meta), { rng })` (seeded from the run seed).
- `onDie` appends to the hub ledger (`recordRun`); `onVictory(o)` takes `{ ending }`.
- save.js: `meta.hub` (sanitizeHub; default `defaultHub()`; a save without it reads the `hub~NN~` pieces in seenLines).
- main.js passes `option` to `goto` (run day door).
- Cheats: `boss-hurt n`, `boss-phase n`, `knot-release`, `meta {...}` (HARNESS.md). `info().shell.play.boss` = `{ kind, alive, ending,
  bar, mode }`; `info().shell.play.stations` = the open panel.

### 13.4 Ownership added in R5 integration
- src/game/scenes/boss_host.js (INTEGRATOR). The marked one-line fixes outside the integrator's files: save.js (meta.hub),
  rooms/hub/hub_room.js (Kaal's trigger), game.js (systems, hub modifiers, ending kind, cheats, music stub removed), main.js (option).

### 13.5 Flow, scenes and engine API added by the R5 builders (merged here by the INTEGRATOR from their contract notes)
- Flow table (scenes/flow.js): `title --resume--> room` (a saved run on its saved day); `room --cross--> crossing --land--> room` (realm
  boundaries: days 17, 33, 49); `room --victory--> ending --reborn--> hub`. Scenes `crossing` (scenes/crossing.js) and `ending`
  (scenes/ending.js: light 60, reflection 140, record + credits 320 ticks) are the run director's.
- `goto('room', { day, option })` with no room starts a director run on that day; an explicit `room` keeps the R4 behaviour.
  `info().run` carries `{ seed, option, room, pull, merit, beads, incense, cleared, boons, path, today, plan, systems }`.
- Save v2: `{ v: 2, meta: { ..., echo, hub }, run: RunState | null }`; the run is saved at every room entry and every reward;
  v1 migrates (run dropped). The hub's Descent Gate is taken with E only.
- Audio (AUDIO DIRECTOR): `audio.setHeart(hp01)`, `audio.setCombat(v01)`, `audio.preload(id)`, `audio.whenMusicReady()`,
  `audio.pump(horizon)`, `music(id, { fade, at })`; `createAudio({ context, noLimiter, format })` for offline renders; tracks.js
  `musicFor(room)`, `resolveTrack`, `MUSIC_ALIAS` (TRACKS entries are objects: files, loop, xfade, lufs, bpm, adaptive); synth.js
  `resolveSfxFull`, `pitchVar`. 8 music beds ship in assets/audio/music (.ogg + .m4a).
- Renderer (RENDER R5): `r.prepareRoom(layers)` (CPU half of setRoom; `setRoom` accepts its result), stats `setRoomMs`,
  `prepareRoomMs`; look keys `heroRamp`, `lightSize`, `shadowLevelsHi`; QUALITY tiers carry `pcss` (q=high: contact-hardening point
  shadows). A hero-tagged pixel snaps inside its own hero ramp (heroRamp, while look.heroHi > 0).
