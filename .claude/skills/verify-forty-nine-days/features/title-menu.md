# Title menu

The title is the first screen: the Ford of Lamps at night, the logo, and a menu with a heart cursor. A new player
sees `NEW JOURNEY` and `OPTIONS`. A player with a death, a run or a saved run behind them also sees `CONTINUE`
above those, and choosing `NEW JOURNEY` then asks before it forgets the old save.

## Sub-features

- `title-boot` shows the title with the right menu for the save.
- `title-move` moves the cursor and wraps.
- `title-new` starts a new journey on an empty save and arrives at the Ford of Lamps.
- `title-continue` continues an existing save: at the Ford, or in the saved run's room (see `run-resume`).
- `title-again` asks "Begin again?" over an existing save and wipes it on `Begin again`.
- `title-click` confirms the selected item with a left click.

## How to get to it (user POV)

- Open the game: the title is the first screen.
- Choose `Give up this life` in the pause menu (see `pause-options.md`).
- Move with the arrow keys or `W` `S`; confirm with `Z`, `Space`, `K`, `X`, `J`, `E`, `F` or a left click; go back
  with `C`, `I`, `Shift`, `L`, a right click or `Esc`.
- Gamepad: d-pad or left stick, A to confirm. Not drivable from here.

## Driving it with fnd

Preconditions:

- Baseline: `fnd launch`, `fnd doctor` exits 0.
- `title-continue` and `title-again` need a save with a death or a run. Reach it the player's way (die once, see
  `death-rebirth.md`), then `fnd open`.

- **Boot.** Read the menu. Run `fnd info shell.title`. On a new profile: `item: "NEW JOURNEY"`, `sel: 1`,
  `canContinue: false`, `confirm: -1`. `fnd shot title` shows the logo and two items, no `CONTINUE`.
- **Move.** Press down. Run `fnd press ArrowDown`, then `fnd info shell.title.item`. It reads `"OPTIONS"`. Press
  down again: it wraps to `"NEW JOURNEY"` (`CONTINUE` is skipped while `canContinue` is false).
- **New journey.** With `NEW JOURNEY` selected, confirm. Run `fnd press KeyZ`, then
  `fnd until 'i.scene === "hub" && !i.shell.transition'`. The scene is `hub`, `i.room` is `hub`, and
  `fnd info player` shows the hero standing (`state: "idle"`, `grounded: true`) on the Shore.
- **Click.** From a fresh title, left-click instead of pressing a key. Run `fnd click left`, then the same
  `fnd until`. The scene is `hub`. The click confirms the selected item wherever it lands; it does not pick the
  item under the pointer.
- **Continue.** With a save that has `deaths: 1`, run `fnd open`, then `fnd info shell.title`. It reads
  `item: "CONTINUE"`, `sel: 0`, `canContinue: true`, and `fnd shot title-continue` shows `1 BEAD ON BO'S STRING`
  under the menu. Run `fnd press Space` and the `fnd until` above. The scene is `hub` and `fnd info shell.save`
  still shows `deaths: 1`.
- **Begin again.** On that same title, run `fnd press ArrowDown` then `fnd press KeyZ`. `fnd info shell.title`
  shows `confirm: 0` and the shot shows "Begin again? Every bead is forgotten." with `Keep my beads` selected.
  Run `fnd press ArrowDown` (`confirm: 1`), `fnd press KeyZ`, and the `fnd until`. The scene is `hub`,
  `fnd info shell.save` shows `deaths: 0`, `runs: 0`, and `fnd storage fortynine.save` shows the same zeros.
- **Keep my beads.** In the confirm box, run `fnd press KeyZ` with `confirm: 0`, or `fnd press KeyC`. The box
  closes (`confirm: -1`), the scene stays `title`, and the save is unchanged.
- **Proof.** `fnd shot` the title before the press and the hub after it, and keep `fnd storage fortynine.save`
  for `title-again`.

## Gotchas

- `Escape` and `KeyP` are refused by `fnd press` on a stepped page. On the title they only mean "back", so use
  `KeyC` for back.
- A new journey writes nothing to localStorage until something worth saving happens: `fnd storage fortynine.save`
  is `null` right after `title-new`. Talking to anyone at the Ford writes it.
- `Give up this life` lands on a title that ignores input until every menu key is released. `fnd press` releases
  its key, so the next press works; a `fnd key down` left held would block the menu.
- `shell.title.sel` counts `CONTINUE` as 0 even when it is not drawn. Assert `item`, not `sel`.
- The title art animates on the tick counter, so two shots taken at different ticks have different hashes. Compare
  hashes only at the same tick after the same inputs.
