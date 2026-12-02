# Pause and Options

`Esc` or `P` stops the game and opens the pause menu: `Resume`, `Options`, `Give up this life`. `Options` is the
same panel the title offers: five volume sliders, Screen shake, Flashes, Telegraphs, Scale, Quality and Back.
Every change is saved at once and is still there after a reload.

## Sub-features

- `pause-open` pauses the game and shows the menu anywhere except the title.
- `pause-resume` closes the menu and the game runs again.
- `options-pause` opens Options from the pause menu and returns to it.
- `options-title` opens Options from the title menu and returns to it.
- `options-saved` changes a setting, stores it, and keeps it across a reload.
- `pause-give-up` ends the life and returns to the title.

## How to get to it (user POV)

- Press `Esc` or `P` in the hub, the dive, a room or a crossing. Press it again to resume.
- In the menu: arrows or `W` `S` move; `Enter`, `Space`, `Z`, `K`, `E`, `F`, `X`, `J` or a left click confirm;
  `Backspace`, `C` or a right click go back.
- On the title, choose `OPTIONS`.
- In Options: up and down choose a row, left and right change it, `Back` or a back key closes it.
- Gamepad: Start is bound to the pause action, but the game toggles its pause from key events only, so a pad may
  not open the menu at all. Not drivable from here; report it as not verified.

## Driving it with fnd

Preconditions:

- Baseline, then for the pause menu be in the hub: `fnd press KeyZ` and
  `fnd until 'i.scene === "hub" && !i.shell.transition'`.
- The pause menu needs real time: `fnd rt on`. The title's Options panel does not.

- **Options from the title.** On a fresh title run `fnd press ArrowDown` (`item: "OPTIONS"`), then
  `fnd press Space`. `fnd info shell.menu` shows `settings: true`, `sel: 0`. `fnd shot options` shows the panel
  with the heart on `Master volume`.
- **Change a slider.** Run `fnd info shell.settings.volumes.master` (0.8 by default) and
  `fnd storage fortynine.settings` (`null`: nothing is stored until the first change). Run `fnd press ArrowLeft`.
  The value reads 0.7 and `fnd storage fortynine.settings` now shows `volumes.master: 0.7`.
- **Change a choice.** Run `fnd press ArrowDown --times 5` (`shell.menu.sel: 5`, the `Screen shake` row), then
  `fnd press ArrowRight`. `fnd info shell.settings.screenShake` goes from 1 to 0 (Full wraps to Off), and
  `fnd storage fortynine.settings` shows `screenShake: 0`.
- **Close.** Run `fnd press KeyC`. `fnd info shell.title` shows `settings: false` and the scene is still `title`.
- **Saved across a reload.** Run `fnd open`, then `fnd info shell.settings` and `fnd storage fortynine.settings`.
  Both still show `master: 0.7` and `screenShake: 0`. Open Options again and `fnd shot options-reloaded`: the
  slider is one notch shorter and Screen shake reads `Off`.
- **Open the pause menu.** In the hub run `fnd rt on`, then `fnd press Escape`. `fnd info shell.menu` shows
  `pause: true`, `sel: 0`, `items: ["Resume", "Options", "Give up this life"]`, and `fnd info paused` is `true`.
  `fnd shot pause` shows `PAUSED` over the dimmed hub.
- **Options from the pause menu.** Run `fnd press ArrowDown` (`sel: 1`), then `fnd press Enter`.
  `shell.menu.settings` is `true`. `fnd press ArrowRight` raises `shell.settings.volumes.master` by 0.1.
  `fnd press Escape` returns to the pause list (`settings: false`, `pause: true`).
- **Resume.** Run `fnd press Escape`. `shell.menu.pause` is `false`, `fnd info paused` is `false`, and
  `fnd info tick` grows between two reads a second apart. Finish with `fnd rt off`.
- **Give up this life.** Open the pause menu, run `fnd press ArrowUp` (`sel: 2`, the list wraps), then
  `fnd press Enter` and `fnd until 'i.scene === "title"'`. The title is back; in a run, the saved run is gone
  (`fnd info shell.save.run` is `null`). Finish with `fnd rt off`.
- **Proof.** Shots of the menu and of Options before and after the change, the two `fnd storage` reads, and the
  values after `fnd open`.

## Gotchas

- `fnd press Escape` on a stepped page is refused: there it would start real time, not open the menu. Always
  `fnd rt on` first, and `fnd rt off` once the menu is closed, or later `fnd step` and `fnd hold` refuse to run.
- While Options is open from the pause menu, `shell.menu.sel` keeps showing the pause list's row, not the Options
  row. Count your presses and assert the value in `shell.settings` instead.
- The pause menu does not open on the title, and a harness pause (`paused=1`, `fnd rt off`) never shows it.
- The menu's cursor blinks on a frame counter, so two shots of the same menu can have different hashes. Judge
  pause shots by eye and by `shell.menu`, not by hash.
- `Quality` applies on the next load, not live. Reload with `fnd open` before judging it, and note that
  `paused=1&mute=1` leaves the URL silent on quality, so the saved value is used.
- `Scale` resizes the canvas; `fnd shot` always captures the 640 x 360 internal frame, so use `--page` to see it.
- Settings are stored apart from the save (`fortynine.settings`), so `Begin again` on the title keeps them.
- Sound cannot be heard here. A volume change is proven as a stored and displayed value only.
