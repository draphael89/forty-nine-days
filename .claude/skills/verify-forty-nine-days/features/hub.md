# The Ford of Lamps

The hub is where every life starts: a long room the hero walks through from the Shore on the left to the Descent
Gate on the right. People stand along it (Bo, Yid, Wen, Tsel, Kaal). Standing by one shows a prompt; the first
interact plays their line, a second opens their station (Lamps, Forge, Vows, Shelf, Ledger). Interacting under the
gate starts a run.

## Sub-features

- `hub-walk` moves the hero along the Ford and stops at its edges.
- `hub-talk` plays a person's line, lets the player skip the typing, and closes it.
- `hub-station` opens a person's station panel after their line and closes it.
- `hub-buy` spends Merit at a station and stores the purchase.
- `hub-rim` opens the Links panel from the Rim Walk, the high walkway.
- `hub-gate` descends: the dive plays and the run lands in its first room on day 2.

## How to get to it (user POV)

- Start a new journey or continue from the title (see `title-menu.md`).
- Die in a run: the soul wakes on the Shore and Bo speaks first (see `death-rebirth.md`).
- Walk with the arrows or `A` `D`; jump with `Space`, `Z` or `K`; dash with `Shift` or `L`.
- Interact with `E`, `F` or up while a prompt (`Speak`, `Look`, `Descend`) shows.
- In a station: up and down choose a row, `Tab`, `M`, `R` or `O` change the tab, confirm keys buy or choose, back
  keys close.
- Gamepad: d-pad up interacts. Not drivable from here.

## Driving it with fnd

Preconditions:

- Baseline, then `fnd press KeyZ` and `fnd until 'i.scene === "hub" && !i.shell.transition'`. The hero stands at
  `x: 130`, `y: 452`.
- `hub-buy` needs Merit, which a new save does not have. Earn it in runs, or set it as a labelled precondition:
  `fnd eval '__game.cheat("meta", { merit: 200 })'`.

- **Walk.** Run `fnd hold ArrowRight --until 'i.player.x > 180'`. `fnd info player` shows a larger `x`,
  `facing: 1`, and the state goes through `run` back to `idle` once the key is up.
- **Reach a person.** Run `fnd hold ArrowRight --until 'i.shell.play.zone === "npc:bo"'`. The zones from left to
  right are `npc:bo`, `npc:yid`, `npc:wen`, `npc:tsel`, `npc:kaal`, `gate`. `fnd shot bo-prompt` shows the
  `Speak` prompt over Bo.
- **Talk.** Run `fnd press KeyE`. `fnd info shell.play.dialogue` shows `speaker: "Bo"`, `line: "bo_first"`,
  `done: false`. Run `fnd press KeyE` again: `done: true` and the whole line is on screen (`fnd shot bo-line`).
  Run `fnd press KeyE` a third time: `dialogue` is `null`.
- **The line is remembered.** After the talk, `fnd storage fortynine.save` holds `bo_first` in `meta.seenLines`.
- **Open a station.** Walk to Wen: `fnd hold ArrowRight --until 'i.shell.play.zone === "npc:wen"'`. Hear the
  line (`fnd press KeyE --times 3`: open, skip, close), run `fnd step 30`, then `fnd press KeyE`.
  `fnd info shell.play.stations` shows `open: true`, `npc: "wen"`, `tab: "Lamps"`, `rows: 9`.
  `fnd shot wen-lamps` shows the panel. Run `fnd press KeyC`: `stations` is `null`.
- **Buy.** With Merit in the save and Wen's Lamps open, run `fnd press KeyZ` on the first row (Steady Flame, 20
  Merit). `fnd info shell.play.stations.toast` reads "Steady Flame 1 of 5. A niche takes the flame.",
  `fnd info shell.save.merit` drops by 20, and `fnd storage fortynine.save` shows `meta.merit` lower,
  `meta.lampsLit: 8` and `meta.hub.lamps.steady_flame: 1`.
- **Descend.** Run `fnd hold ArrowRight --until 'i.shell.play.zone === "gate"'` (about 500 ticks from the Shore),
  then `fnd press KeyE` and `fnd until 'i.scene === "dive" && !i.shell.transition'`. `fnd info run` shows
  `day: 1`, `realm: "wheel"`. Then `fnd until 'i.scene === "room" && !i.shell.transition' --max-ticks 600`: the
  room is `lantern_street`, `run.day` is 2, and `fnd info shell.save.runs` is 1.
- **Proof.** Shots at the prompt, with the line shown, with the station open and in the first room; the
  `fnd storage fortynine.save` read after a talk or a purchase.

## Gotchas

- A station opens only on an interact after that person's line was heard in the same visit to their zone, and
  only once 24 ticks have passed since the line closed. Walking out of the zone forgets the line.
- Walking into the right edge does not descend. The hero is held there and a toast says to press E under the
  gate. Assert `i.shell.play.zone === "gate"` before pressing.
- `hub-rim` was not driven when this map was written. Its zone (`station:rim`) is on the high walkway above the
  cloister, between Yid and Wen horizontally, and needs jumps to reach. Report it as not verified until someone
  finds the route with real keys.
- `hub-buy` was driven with Merit set by the `meta` cheat, a precondition shortcut. Say so in the report, and
  set the Merit before the station is opened.
- Interact also fires on `ArrowUp`, so holding up while walking past a person starts a talk.
- The dive is a cut-scene of 172 ticks and takes no input. With Flashes set to Reduced it looks different.
- Which line a person says depends on the save (deaths, talks, runs). `bo_first` and `wen_first` are the lines of
  a new save only.
