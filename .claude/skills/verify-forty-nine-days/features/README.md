# Forty-Nine Days verification map

This directory is the maintained source for verifying what a player can do in Forty-Nine Days. Read this index
before driving the game, then use the matching feature file as the recipe. `fnd` is
`node .claude/skills/verify-forty-nine-days/scripts/fnd.mjs`, run from the repo root (see `../SKILL.md`).

## Baseline preconditions

- `fnd launch` succeeded in this task, on this checkout, and `fnd doctor` exits 0.
- The page is `index.html?paused=1&mute=1`: seed 7, loop paused, stepped by the harness.
- The profile is new: `fnd info shell.save` shows `deaths: 0`, `runs: 0`, `lastLoad: "empty"`, and
  `fnd info shell.title` shows `item: "NEW JOURNEY"`, `canContinue: false`.
- Never drive a run that this task did not launch. `fnd runs` lists the runs of this checkout.

## Driving conventions

- Start every recipe from the baseline unless its preconditions say otherwise. `fnd stop` then `fnd launch` is
  the way back to it; `fnd open` keeps the save.
- Act with real keys and clicks (`fnd press`, `fnd hold`, `fnd click`). Read with `fnd info`, `fnd storage`,
  `fnd shot`. Let time pass with `fnd until` and `fnd step`.
- Wait on state. A scene change is over when `i.scene` is the new scene and `i.shell.transition` is `null`.
- Treat every command as literal. Keep key codes, quoted expressions and flags unchanged.
- `__game.cheat`, `__game.goto`, `__game.input.*` and the URL flags `scene=`, `room=`, `day=`, `god=1` are
  test-only. A recipe uses one only under `Preconditions:`, and the report names it.
- The pause menu runs in real time: `fnd rt on` before `fnd press Escape`, `fnd rt off` after the menu closes.

## Proof and skip reporting

- Capture the action and the state it produced: `fnd shot` before and after, with the command between them in
  `actions.jsonl`.
- A stored change is proven by a second view: `fnd storage <key>`, and after `fnd open`, the same value again.
- Look at every PNG you cite. Record the feature ID and the entry point used with each artifact.
- End with `fnd errors` (expect `[]`) and `fnd doctor` (expect exit 0).
- Report an entry point you could not reach with the command you tried and what stopped it. Gamepad entry
  points cannot be driven from here: report them as not verified.
- Do not report a sub-feature as verified through a shortcut, and do not report a skipped entry point as verified
  through a different one.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing what the player sees. It then uses exactly
four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every entry point a player has.
3. `Driving it with fnd` starts with `Preconditions:` and uses labeled bullets that pair each player action with
   an exact command and the observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run, and journeys that did not complete.

Keep implementation details out of the map. Name only player paths, stable handles, required state, commands and
observable proof.

## Features

- [Title menu](./title-menu.md) covers the first screen: moving the cursor, a new journey, Continue, and
  beginning again over an old save.
- [Pause and Options](./pause-options.md) covers the pause menu, the Options panel from both entry points, saved
  settings, and giving up a life.
- [The Ford of Lamps](./hub.md) covers the hub: walking, talking, opening a station, and the Descent Gate.
- [A run day](./run-day.md) covers landing in a room, fighting, the reward, the boon cards, the door to tomorrow,
  and resuming a saved run.
- [Combat moves](./combat.md) covers holding attack, the launcher, the air string and its spike, the plunge, the
  flip kick and the dash-jump.
- [Death and rebirth](./death-rebirth.md) covers dying to an enemy, the death screens, waking at the Ford, and the
  bead the save keeps.

## What was driven, and when

Last full pass: 2026-12-02 against rev `1188fa6` with seed 7 (the map was first written the same day against
`de39dab`). "Driven" means the sub-feature's recipe was run with real input and its result observed at that rev.
Anything else is read from the code and waits for its first run. When you re-drive a row at a newer rev, change
the rev on that row only.

| Feature | Driven at `1188fa6` | Not driven yet |
| --- | --- | --- |
| Title menu | `title-boot` `title-move` `title-new` `title-continue` `title-again` `title-click` | gamepad |
| Pause and Options | `pause-open` `pause-resume` `options-pause` `options-title` `options-saved` `pause-give-up` (from the hub, with no run saved) | every Options row except Master volume and Screen shake; giving up during a run; mouse in the pause menu; gamepad |
| The Ford of Lamps | `hub-walk` `hub-talk` `hub-station` `hub-gate`, `hub-buy` (Merit set by the `meta` cheat) | `hub-rim`; the stations of Bo, Yid, Tsel and Kaal; the Gift tabs |
| A run day | `run-land` `run-hit` `run-reward` `run-boon` `run-door` `run-resume`; `run-clear` (six of seven enemies by the bot, the walkway enemy by hand, no cheat) | shops, rest rooms, realm crossings, bosses, the ending |
| Combat moves | `combat-hold` `combat-launch` `combat-air` `combat-plunge` `combat-kick` `combat-dashjump` | the vault (special on the ground); the other two weapons; launching a flyer or a heavy enemy |
| Death and rebirth | `death-real` `death-screens` `death-reborn` `death-bead` | the Echo on the next run |
