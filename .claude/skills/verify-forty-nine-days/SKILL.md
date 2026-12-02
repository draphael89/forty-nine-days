---
name: verify-forty-nine-days
description: Launch, drive and capture proof from Forty-Nine Days, the browser pixel-art action roguelike in this repo (canvas + WebGL2, no build step). Use when a change needs to be shown working in the real game (title menu, the Ford of Lamps hub, a run day's fight / reward / door, combat moves, death and rebirth, pause and Options, the save), when asked to run, play, screenshot or verify the game, or when a headless capture of it looks wrong.
---

# Verify Forty-Nine Days

The game is static files: `index.html` loads `src/main.js`, which draws into `<canvas id="game">`. A player touches
nothing else, so every proof goes through that page: real key and mouse events in, `window.__game.info()` and
frame captures out. One helper does all of it:

```bash
node .claude/skills/verify-forty-nine-days/scripts/fnd.mjs help
```

Below, `fnd` means that command, run from the repo root. It needs Node 22 or later and Playwright's
`chrome-headless-shell` (`npx playwright install chromium-headless-shell`). It never uses the system Google Chrome,
and neither should you: headless system Chrome hijacks the user's real browser window on macOS.

The repo's own tools answer a different question. `node tools/check.mjs` runs the gates in `tools/checks/`, and
`node tools/capture.mjs` takes scripted captures (see the README and `docs/HARNESS.md`). About half the gates
boot a headless browser, and each throws it away afterwards. They drive the game through the debug handle's
scripted input (`__game.input.*`), `goto`, cheats and URL flags; one section of `tools/checks/shell.mjs` sends
real key events, for the pause menu only. That shows the simulation behaves. For everything but that pause check
it does not show that a key press or a click reaches the game, or that a save survives a reload. `fnd` is for
that: real key and mouse events into one browser that stays up between commands, on a profile that keeps the save. It carries its own static server, and nothing in the game or
in `tools/` imports it. Run the gates as well when a change touches what they cover; a green gate is not a proof
that a player can do the thing.

`docs/HARNESS.md` describes the debug handle and its URL flags. Where it and the source disagree
(`src/engine/core/debug.js`, `src/game/game.js`), the source wins.

Other surfaces, not covered here: the deployed site (https://draphael89.github.io/forty-nine-days/, see the
`github-pages-game-deploy` skill), the art and boss preview pages (`src/game/**/*-test.html`,
`tools/fixtures/*.html`), the Node art tools (`src/game/**/dev/*.mjs`, `assets/audio/build-music.mjs`) and the
reference-image tools (`tools/fal.mjs`, `tools/review/`).

## Launch

```bash
fnd launch
```

It starts a static server for this checkout on a free port and a headless browser with a new, empty profile, loads
`index.html?paused=1&mute=1`, and returns when the game is usable. Ready looks like this (one line of JSON, exit 0):

```
{"ok":true,"run":"default","url":"http://127.0.0.1:<port>/index.html?paused=1&mute=1","rev":"<git rev>","runDir":"...","evidence":"...","after":{"ready":true,"scene":"title","tick":0,"paused":true,...}}
```

`after.ready` is `window.__game.ready`, which the game sets after its first frame, with rooms validated and
palettes built. A new profile means an empty save: the title offers `NEW JOURNEY` and `OPTIONS`, and
`fnd info shell.save` shows `"lastLoad": "empty"`. There is nothing to seed or migrate.

If launch fails it prints why (the game's own boot error text included), exits 1 and keeps the run directory.
Run `fnd stop` before trying again. `fnd stop` is also the teardown when you are done (see Cleanup).

- **Isolation.** A run belongs to one checkout and one name (`--run NAME`, default `default`). Each run has its own
  ports and its own browser profile, so its save and settings are its own. Start a second instance with
  `fnd launch --run b` and pass `--run b` to every command for it. `fnd runs` lists this checkout's runs. Drive
  only a run you launched in this task.
- **Reload.** `fnd open` reloads the page on the same profile (the save survives); `fnd open 'paused=1&mute=1&seed=11'`
  changes the URL flags. Reload after every source edit: modules are read when the page loads.
- **URL flags** (the table in `docs/HARNESS.md`; `parseFlags` in `src/engine/core/debug.js`, and `src/main.js`):
  `paused=1` boots with the loop paused for stepping, `mute=1` silences audio, `seed=N` sets the root seed (7
  when absent), `save=0` keeps the save in memory only. `scene=`, `room=`, `day=`, `option=`, `x=`, `y=`, `god=1`, `nohud=1`, `view=`, `q=` and the
  look keys are capture shortcuts: a journey that uses one has not followed the player's path.

## Doctor

```bash
fnd doctor
```

Read-only. Exit 0 and `"ok": true` only when every check passes; run it first whenever anything looks off. It
checks that the server and browser processes are this run's, that the port answers with this run's token and
serves this checkout's `index.html`, that the page is this run's game with `__game.ready`, no boot error, a live
graphics context, no page errors and no failed scene change, that saves go to the profile's localStorage, that no
source file changed since the page loaded (`fnd open` fixes that), and that the page asked for no missing file.
`game.stubs` in the output lists contract pieces the game itself declares unfinished.

## Drive

The loop is paused after launch, and time moves only when you step it, so runs are repeatable. Three timing modes
exist and `fnd press` picks the right one:

- **step** (loop paused by the harness): keydown, `--hold` ticks (default 2), keyup, `--after` ticks (default 1).
- **live** (after `fnd rt on`): the loop runs in real time; keys are held for wall-clock milliseconds.
- **menu** (the game's pause menu is open): keys go to the menu through DOM events and the simulation does not move.

Keys are `KeyboardEvent.code` names. Defaults from `src/engine/core/input.js`:

| Action | Keys | Mouse | In menus |
| --- | --- | --- | --- |
| move / aim | `ArrowLeft` `ArrowRight` `ArrowUp` `ArrowDown`, `KeyA` `KeyD` `KeyW` `KeyS` | | move the cursor |
| jump | `Space`, `KeyZ`, `KeyK` | | confirm |
| attack | `KeyX`, `KeyJ` | left | confirm |
| special | `KeyC`, `KeyI` | right | back |
| dash | `ShiftLeft`, `ShiftRight`, `KeyL` | back, forward | back |
| interact | `KeyE`, `KeyF` (`ArrowUp` also works in a zone) | | confirm |
| pause | `Escape`, `KeyP` | | resume / back |

Some keys mean another move when held together or pressed in the air: up + attack is the launcher, down + attack in
the air is the plunge, special in the air is the flip kick, jump during a ground dash is the dash-jump. The recipes
are in `features/combat.md`.

The commands you will use (each prints one JSON line with the state after it):

```bash
fnd press ArrowDown                       # one key press
fnd press KeyX --times 4 --after 14       # four attacks, 14 ticks apart
fnd hold ArrowRight --until 'i.shell.play.zone === "gate"'    # walk until a condition; the key is always released
fnd until 'i.scene === "hub" && !i.shell.transition'          # let time pass until a condition
fnd click left                            # a real mouse click on the canvas
fnd step 30                               # 30 ticks (half a second of game time)
fnd info shell.title                      # read state: all of __game.info(), or one dotted part
fnd fight                                 # keys-only bot for a room's waves (see Helpers)
fnd rt on                                 # real time; `fnd rt off` pauses again
```

In `--until` and `fnd until`, `i` is `__game.info()`. The handles that matter:

- `i.scene`: `title`, `hub`, `dive`, `room`, `death`, `crossing`, `ending`. `i.room`: the room id.
- `i.shell.transition`: `null`, or `{ phase: 'out' | 'hold' | 'in' }` while a scene change runs.
- `i.shell.title`: `{ item, sel, confirm, canContinue, settings }`.
- `i.shell.menu`: `{ pause, settings, sel, items }`. `i.shell.settings`: the live Options values.
- `i.player`: `{ x, y, hp, maxHp, state, facing, grounded }` (x, y is the top-left of a 12 x 28 body).
- `i.enemies`: `[{ type, x, y, hp, state }]`.
- `i.shell.play`: `zone` (the interact zone the hero stands in), `dialogue`, `stations`, `wave`, `run` (today's
  phase, reward, orb and doors), `choice` (the boon cards), `dead`.
- `i.shell.play.combat`: `atk` (the attack running now: `c1` `c2` `c3`, `launch`, `air` `air2` `air3`,
  `air_vault`, or `""`), `phase` (`startup`, `active`, `recovery`), `ember`, and `stats` (`hits`, `damage`,
  `kills`, `blocks`).
- `i.run`: the run (day, hp, joss, boons, plan). `i.shell.save`: the save's counters and where it is stored.
- `i.shell.toast`: the line on screen, if any. `i.shell.audio`: what the audio engine did (`music`,
  `musicLoaded`, `musicMissing`, `last`, `requests` per sound name).

Rules that keep a run honest and unstuck:

- Wait on state, never on a guessed tick count. A scene change is over when `i.scene` is the new scene and
  `i.shell.transition` is `null`; a room bake can hold the change open while it finishes.
- `Escape` and `KeyP` toggle the loop's pause from outside the simulation. On a stepped page they would start real
  time, so `fnd press` refuses them there. To open the pause menu: `fnd rt on`, then `fnd press Escape`.
- While the pause menu is open, `fnd step`, `fnd hold` and `fnd fight` refuse to run.
- A held attack key swings again after 9 ticks. `fnd press KeyX` (2 ticks) is one swing; `--hold 9` or more is
  several. A hit can freeze the room for up to 20 ticks (hitstop): the tick counter runs on, so after a press wait
  on `i.shell.play.combat.atk` or on the enemy's `hp`, not on a few ticks.
- `__game.goto`, `__game.cheat`, `__game.input.*` and the capture URL flags are test-only. Use them (through
  `fnd eval`) only to set up a precondition, and say so in the report. The action under test must be a real key or
  click. `fnd eval` is written to the action log, so a shortcut is visible in the evidence.
- Gamepads work in the game but cannot be driven from here. Report gamepad entry points as not verified.

The per-feature recipes are in [features/README.md](features/README.md). Read the index, then the feature's file.
A proof that drives one entry point is incomplete when the file lists others.

## Evidence

Evidence goes to the directory `fnd launch` prints as `evidence`, outside the repo:
`<base>/<checkout>/evidence/<run>-<UTC timestamp>/`, where `<base>` is `$FND_VERIFY_DIR` or
`<os tmp>/forty-nine-days-verify`. `fnd launch --evidence DIR` puts it somewhere else. Keep it out of the
checkout: pushing `main` publishes every committed file on GitHub Pages, and only `out/` (where the repo's own
tools write) is ignored.

- `actions.jsonl`: every driving command, with scene, tick and transition before and after it. Written for you.
- `fnd shot NAME`: `NN-NAME.png` (the 640 x 360 game frame, straight from the renderer) and `NN-NAME.json` (the
  full `__game.info()`, the frame hash, the URL, the git rev and the page's error log). `--page` adds a browser
  screenshot of the whole page. `--view` picks a render view (`fnd eval '__game.views()'` lists them). In real
  time and under the pause menu it waits for the game to draw a frame first, so the shot shows what just opened.

What a proof needs:

- The player's path: real keys or clicks from the title (or from a state reached that way), not `goto` or cheats.
- The action and the state it produced: a shot before, the command, a shot after. Not only the final screen.
- The stored side effect, read a second way: `fnd storage fortynine.save` or `fnd storage fortynine.settings`
  (the raw localStorage), and for anything that must persist, `fnd open` and read it again after the reload.
- `fnd errors` empty and `fnd doctor` passing at the end.
- Your own eyes on the PNGs. A capture nobody looked at proves only that something rendered.
- For a visual claim, a control that must fail: the same check on a state where the claim is false (the frame
  hash before the action, a second seed, the feature switched off). If the control passes, the check is wrong.

This is a stand-in for a player's machine. It does not cover: rendering on a real GPU (the browser uses
SwiftShader, software GL), audible sound (the browser is muted; with `fnd open 'paused=1'` the music loads and
`i.shell.audio` reports it, but nobody hears it), gamepads, real-time pacing and frame rate (real time here is
software-rendered, so its speed says nothing about a player's machine; the repo measures frame rate on the real
GPU with `node tools/perf.mjs --gpu metal`), or window scaling. Say so when a claim depends on one of them.

## Cleanup

```bash
fnd stop
```

It closes the browser, kills only processes whose command line names this run's directory, removes the run
directory (profile, ports, logs) and keeps the evidence; the output names the evidence directory and counts its
files. Never kill a browser or a node process by name: other sessions on this machine have their own. Run
`fnd stop` after a failed launch or an abandoned attempt too, then `fnd runs` to confirm nothing is left. After
it, `fnd doctor` exits 1 with `run exists: false`.

## Helpers

One script, executable: `.claude/skills/verify-forty-nine-days/scripts/fnd.mjs`. `fnd help` prints every command.

- `fnd storage [key]` prints the page's localStorage, parsed: `fortynine.save` and `fortynine.settings`.
- `fnd errors` prints page exceptions, failed loads and console errors and warnings since the last `open`.
- `fnd fight [--max-ticks N]` plays one room's waves with real key events: walk to the nearest enemy, face it and
  strike; jump first when it is overhead; for one higher still (up to a double jump above), get under it, double
  jump and swing three times in the air. It returns `why` it stopped (`room cleared`, `the hero died`, `a choice
  opened`, `left the room`, an enemy out of reach, or `max-ticks`) with kills and hp. It is a crude player, not a
  cheat: it does not dodge, cannot climb, and gives up on a target that four leaps in a row did not hurt (one on
  a ledge, or behind a shield). When it stops short, finish the room by hand with real keys or report the fight as
  not verified; see `features/run-day.md`.
- `fnd eval 'JS'` runs an expression in the page. Reading is fine; calling `__game.cheat` or `__game.goto` is a
  precondition shortcut and must be reported as one.
- `FND_VERIFY_DIR` moves the base directory for runs and evidence; `CHROME_HEADLESS` names another headless
  browser binary (never the system Google Chrome).

Keep the feature map current as the game changes with `/pstack:maintain-verification-skill`.
