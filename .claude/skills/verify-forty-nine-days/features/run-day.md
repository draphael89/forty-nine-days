# A run day

Each day of a run is one room. A fight room shuts its doors, sends waves of enemies, and when they are down hangs
a light where they fell. Taking the light gives the day's reward (Joss, a boon chosen from three cards, a mask,
a shop). Then the door to tomorrow opens. Calm rooms such as the Light Shrine skip the fight. The run is saved at
every room entry and reward, so Continue on the title returns to the same day.

## Sub-features

- `run-land` enters a day: the room, the day counter and the plan for today and tomorrow.
- `run-hit` damages and kills an enemy with the attack.
- `run-clear` finishes every wave of a fight room.
- `run-reward` takes the reward light and receives the reward.
- `run-boon` chooses one of three boon cards and carries it.
- `run-door` walks through the open door into the next day.
- `run-resume` continues a saved run from the title on its saved day.

## How to get to it (user POV)

- Descend through the gate at the Ford of Lamps (see `hub.md`): the dive lands on day 2.
- Choose `CONTINUE` on the title while a run is saved.
- Move with the arrows or `A` `D`, jump `Space` `Z` `K` (again in the air for a double jump), attack `X` `J` or
  left click, special `C` `I` or right click, dash `Shift` `L` or a mouse side button. The launcher, air string,
  plunge, flip kick and dash-jump have their own file, `combat.md`.
- Take a reward or a door with `E`, `F` or up while standing on it.
- On the boon cards: left and right choose, a confirm key takes the card.
- Gamepad: X attacks, A jumps, B dashes. Not drivable from here.

## Driving it with fnd

Preconditions:

- Baseline, then the `hub-gate` steps of `hub.md` until
  `fnd until 'i.scene === "room" && !i.shell.transition' --max-ticks 600` is met. With seed 7 the first room is
  `lantern_street`, day 2, and tomorrow is `preta_light_shrine`.
- `run-reward`, `run-boon` and `run-door` need the waves down. Fight them down with the **Clear** step. If the
  fight cannot be won with real input, `fnd eval '__game.cheat("kill-all")'` once per wave is a labelled
  precondition for those three only; `run-clear` then stays not verified.

- **Land.** Run `fnd info run`. It shows `day: 2`, `realm: "preta"`, `room: "lantern_street"`,
  `today.phase: "fight"`, and `plan.doors[0].room: "preta_light_shrine"`. `fnd info enemies` lists the first
  wave, `fnd info shell.play.wave` shows `now: 0`, `last: 1`, `cleared: false`, and `fnd shot day2` shows
  `DAY 2` in the HUD.
- **Hit.** Walk into reach and strike. Run
  `fnd hold ArrowRight --until 'i.enemies.some(e => e.hp > 0 && Math.abs(e.x - i.player.x) < 40)'`, then
  `fnd press KeyX --times 8 --after 14`. `fnd info shell.play.combat.stats` shows `hits` and `damage` above 0 and
  `kills: 1`; the enemy's entry in `fnd info enemies` reads `hp: 0`, `state: "dead"`.
- **Clear.** Run `fnd fight --max-ticks 9000`. A win returns `why: "room cleared"`. In `lantern_street` it
  returns `kills: 6`, `enemiesLeft: 1`, `cleared: false`: the second wave's Bone Broker is alive on the walkway.
  Finish that one by hand: climb to the walkway and plunge on it until it is down (both in Gotchas below and in
  `combat.md`), then `fnd until 'i.shell.play.wave.cleared' --max-ticks 300`. `fnd info shell.play.wave` shows
  `alive: 0`, `cleared: true`, `fnd info shell.play.run.phase` is `"reward"` and the toast reads "A light hangs
  where they fell." (`fnd shot cleared`).
- **Take the reward.** Walk onto the light:
  `fnd hold ArrowLeft --until 'Math.abs(i.player.x + 6 - i.shell.play.run.orb[0]) < 10' --chunk 1` (use
  `ArrowRight` when the hero is left of it; the orb is at x 640 in `lantern_street`). Run `fnd shot orb`, then
  `fnd press KeyE`. `fnd info shell.play.run` shows `phase: "open"`, `rewarded: true`; `fnd info run.joss` has
  grown (6 to 89 here) and the toast names the amount ("83 Joss.").
- **Door.** Run
  `fnd hold ArrowRight --until 'Math.abs(i.player.x + 6 - i.shell.play.run.doors[0].x) < 10' --chunk 1`, then
  `fnd press KeyE` and `fnd until 'i.scene === "room" && !i.shell.transition && i.run.day === 3'`. The room is
  `preta_light_shrine`, and `fnd storage fortynine.save` shows `run.day: 3`.
- **Boon.** The Light Shrine is calm (`shell.play.run.calm: true`, no enemies) and its reward is a zone, not an
  orb. Run `fnd hold ArrowRight --until 'i.shell.play.zone === "shrine"'`, then `fnd press KeyE`.
  `fnd info shell.play.choice` shows `open: true`, `light: "fire"` and three card names; `fnd shot boon-cards`
  shows them. Run `fnd press ArrowRight` (`sel: 2`), `fnd press KeyZ`, `fnd step 10`. `choice.open` is `false`,
  `fnd info run.boons` holds the chosen card (`kindling_strike:common` for the third card with seed 7), and
  `fnd storage fortynine.save` shows it under `run.boons`.
- **Resume.** With a run saved, run `fnd open`. `fnd info shell.title` shows `item: "CONTINUE"` and
  `fnd info shell.save.run` shows the saved day and room. Run `fnd press Space` and
  `fnd until 'i.scene === "room" && !i.shell.transition'`. The room and `run.day` match the save, and
  `run.boons` and `run.joss` are what they were.
- **Proof.** Shots on landing, mid-fight, at the light, at the cards and in the next room; `fnd info run` before
  and after each step; the `fnd storage fortynine.save` read after the reward and after the door.

## Gotchas

- `fnd fight` alone does not clear `lantern_street`. On day 2 with seed 7 at rev `1188fa6`, from a new save, one
  run took 2336 ticks, put down six of the seven enemies (the street enemies, and the Lantern Moths with double-
  jump leaps) and stopped with 78 of 100 health at the second wave's Bone Broker, which stands on the skull
  walkway (feet at y 144, the street is at y 288) behind a front shield. The climb and six plunge passes then
  finished the room at 72 health, with no cheat in `actions.jsonl`. Report `run-clear` as verified only when
  `shell.play.wave.cleared` is `true` with no `kill-all` in the log, and say which part the bot did and which was
  by hand.
- `wave.cleared` turns true about 56 ticks after the last enemy falls, not at once. Wait on it.
- A lamp bought at the Ford changes the numbers (Steady Flame gives 110 health). Note what the save has bought
  before comparing health with this file.
- The climb to the walkway: stand under the east booth roof (hero x 912 to 976), full jump then double jump
  (`fnd press Space --hold 21 --after 1`, `fnd press Space --hold 13 --after 1`, `fnd until 'i.player.grounded'`)
  to land on the roof at y 180, then one more full jump (`fnd press Space --hold 21 --after 1`,
  `fnd until 'i.player.grounded'`) to land on the walkway at y 116.
- The Bone Broker blocks every swing from its front (`shell.play.combat.stats.blocks` grows, `hits` does not) and
  backs away from the hero. A plunge gets through: hold the direction toward it, `fnd press Space --hold 14
  --after 0`, release the direction, `fnd key down ArrowDown`, `fnd press KeyX --hold 2 --after 2`,
  `fnd key up ArrowDown`, `fnd until 'i.player.grounded'`. Six passes of that took it from 90 health to 0: a
  plunge lands for 12 to 24, and a pass that comes out as a ground swing on the staggered broker for 10.
- A Lantern Moth out of reach of a single jump is hit with a double jump and air swings from right under it
  (`fnd press Space --hold 21 --after 1`, `fnd press Space --hold 8 --after 0`, then `fnd press KeyX --hold 2
  --after 4` three times). It moves, so a leap can miss: the first of two did here, and a single jump never
  reached it.
- `fnd fight` spends health. Check `hp` in its result before going on; at `why: "the hero died"` the run is over
  and the journey continues in `death-rebirth.md`.
- A second wave spawns about 50 ticks after the first is down. `wave.cleared` turns true only after the last.
- The doors are barred while `shell.play.run.phase` is `fight`; walking into one shows a toast and does nothing.
- An orb reward has `shell.play.run.orb` as `[x, y]`. A shrine, stall or censer reward has it as a string and is
  taken from the zone of that name (`i.shell.play.zone`).
- While the boon cards are open the room does not run and `fnd fight` stops with `why: "a choice opened"`.
- The itinerary depends on the root seed and on how many runs the save has started. Room names and card names in
  this file are for seed 7 on a save's first run; assert on the plan in `fnd info run` instead of fixed names
  when the save differs.
- Days 17, 33 and 49 cross realms through a `crossing` scene, and boss rooms add `shell.play.boss`. None of that
  was driven when this map was written.
