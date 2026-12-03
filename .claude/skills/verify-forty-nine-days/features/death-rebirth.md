# Death and rebirth

When the hero's health reaches zero the body kneels and dissolves, a screen names what took it, six lights pass,
and the soul wakes on the Shore of the Ford of Lamps, where Bo speaks and moves a bead. The save counts the
death at the moment it happens, remembers the killer and where the run ended, and drops the run. From then on the
title offers `CONTINUE` and shows the bead count.

## Sub-features

- `death-real` dies to an enemy's attack in a run room.
- `death-screens` plays the death scene: taken, the six lights, rising.
- `death-reborn` wakes at the Ford with Bo's line for this death.
- `death-bead` stores the death (count, killer, day, the Echo) and shows it on the title after a reload.

## How to get to it (user POV)

- Lose all health in any run room: stand in reach of enemies, or fight and lose.
- There is no menu path to a death. `Give up this life` in the pause menu returns to the title without one.

## Driving it with fnd

Preconditions:

- Baseline, then the `hub-gate` steps of `hub.md`: the hero is in `lantern_street` on day 2 with enemies alive.
- Note `fnd info shell.save` first: `deaths: 0`.

- **Die.** Walk up to an enemy on the street and stop a few steps short of it:
  `fnd hold ArrowRight --until 'i.enemies.some(e => e.hp > 0 && e.y > 250 && e.x - i.player.x > 0 && e.x - i.player.x < 80)' --max-ticks 900`,
  then `fnd until 'i.shell.play.dead' --max-ticks 7200`. `fnd info player.hp` is 0 and `fnd shot kneel` shows the
  kneeling body. Losing a `fnd fight` (`why: "the hero died"`) is the same entry point.
- **Counted at once.** Before the death scene starts, `fnd info shell.save` already shows `deaths: 1`, a
  `lastKiller`, `echo: { day: 2, room: "lantern_street" }` and `run: null`.
- **Death screens.** Run `fnd until 'i.scene === "death" && !i.shell.transition' --max-ticks 900`.
  `fnd info shell.death` shows `phase: "taken"` and a `line` such as "Taken by a Bone Broker's coin."
  (`fnd shot taken`). `fnd until 'i.shell.death.phase === "lights"'` and `fnd shot lights` show the second part.
- **Reborn.** Run `fnd until 'i.scene === "hub" && !i.shell.transition' --max-ticks 1500`. The hero is on the
  Shore, `fnd info shell.play.dialogue` shows `speaker: "Bo"`, `line: "bo_death1"` on a first death, and
  `fnd info run` is `null`. Close the line with `fnd press KeyE` twice.
- **The bead is kept.** Run `fnd storage fortynine.save`: `meta.deaths: 1`, `meta.lastKiller`, `meta.lastDay: 2`,
  `meta.bestDay: 2`, `meta.echo.day: 2`, and `run: null`. Run `fnd open`, then `fnd info shell.title`:
  `item: "CONTINUE"`, `canContinue: true`. `fnd shot title-bead` shows `1 BEAD ON BO'S STRING`.
- **Proof.** Shots of the kneel, the taken screen, the Shore with Bo's line and the title after the reload; the
  `fnd info shell.save` reads before the death and right after it; the `fnd storage fortynine.save` read.

## Gotchas

- Do not stand on top of the enemy. A Needle-Neck bites over a hero who is inside it and its neck sticks in the
  ground: standing 10 px from one, the hero lost 10 health in 7200 ticks. A few steps in front of it every bite
  lands. That is why the command above stops 80 px short and only counts enemies on the street.
- Waiting to be killed is slow and not constant: enemies have cooldowns and a cap on how many attack at once. It
  took 1040 ticks from 94 health here (seed 7, killed by a Needle-Neck). Raise `--max-ticks` instead of
  reaching for a cheat.
- `__game.cheat("kill")` and `__game.cheat("hurt", n)` are shortcuts. A death they cause proves the screens, not
  `death-real`; say which one you used.
- The death scene takes no input: 132 ticks pass from the death to the scene, and about 290 more until the hub
  is back. Wait on `i.scene === "death"` and `i.scene === "hub"`, not on a tick count.
- `shell.death.line` depends on what dealt the last hit, so assert that it starts with "Taken by", not the
  exact killer.
- After rebirth Bo's line is already open. An interact pressed to "talk to Bo" only skips or closes it.
- The Echo (`meta.echo`) should wait in the next run where the soul fell. That was not driven when this map was
  written.
- On a save that has died before, Bo's line id and the bead label differ (`2 BEADS ON BO'S STRING`).
