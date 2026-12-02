# Test harness contract

Every agent tests the game without a person, through one debug handle on `window.__game`
and the headless tools in `tools/`. The engine must implement this contract exactly; the tools
depend on it.

## URL flags (index.html)

| Flag | Meaning |
|---|---|
| `seed=<int>` | run seed (default: fixed constant in dev, random from the clock only in shipped play) |
| `paused=1` | boot paused: nothing advances until `__game.step(n)` or `__game.pause(false)` |
| `scene=title\|hub\|room\|boss\|gallery` | start scene (default `title`) |
| `realm=<id>&room=<id>` | which room for `scene=room` |
| `x=<px>&y=<px>` | spawn position override |
| `view=final\|albedo\|normal\|height\|emissive\|light\|shadow\|depth\|occluder` | debug view shown on screen |
| `nohud=1` | hide HUD |
| `q=low\|med\|high` | quality tier |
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
perf(): object                       { fps, frameMs, simMs, renderMs, drawCalls, lights, quality }
```

Determinism: with the same URL and the same scripted input, `hash()` after `step(n)` must be
identical across fresh page loads. Every random choice goes through the seeded RNG; nothing in
simulation or art reads `Math.random`, `Date.now` or `performance.now`.

## Tools

| Command | What it does |
|---|---|
| `node tools/serve.mjs --port 5173` | static server for `samsara/` (no cache) |
| `node tools/capture.mjs --query "scene=room&realm=ossuary&room=r01" --script "right:40,jump:1,wait:20,shot:a,strip:12:4:run" --views final,light --scale 2` | headless captures through the handle; see the header of the file for the script grammar |
| `node tools/fal.mjs ...` | the only gateway to fal.ai (ledger + cap); see `tools/README-fal.md` |

Headless browser rules: only Playwright's `chrome-headless-shell` (never the system Chrome),
`--gpu swiftshader` for deterministic captures, `--gpu metal` for performance numbers, and never
broad `pkill`; `tools/cdp.mjs` kills only the browser it started.
