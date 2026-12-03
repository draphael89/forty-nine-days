# R10 (lead): make the kill a kill, and stop the coins from punishing it

Change 1 of the round-9 oracle report, sections 5.1 and 6. Nothing else from that report. No sound changes, no new
poses, no art files. The report and its measuring tools are not on `main`: they are `docs/reviews/round-9/ORACLE.md` and
`docs/reviews/round-9/tools/` on branch `claude/magical-torvalds-088183` (pull request 5).

Really for: you know each kill without looking at a health bar, and you step toward the next enemy by choice.

## Before, target, after

Before is `main` at 8709e4d; after is this branch. Same recipes as the report's "Reproduce" table (R1 first fight, R9
fire build, R14 coin sweep), recorded tick by tick with its `rec.mjs` and `coins.js` on the metal renderer (the sim is
the same on both renderers).

| Measure | Before | Target | After |
|---|---|---|---|
| Times the hero is hurt in 80 stand-still kills (R14, four seeds) | 25 (150 HP; 32 false coins arrived) | 0 | 0 (0 HP; no false coin arrived) |
| Control: true coins that flew to him and paid, same sweep | 94 | unchanged | 94 |
| Stop on the light kill (R1, tick 425) | 3 | 6 | 6 |
| Control: stop on the two non-killing light hits before it (367, 380) | 3, 3 | 3 | 3, 3 |
| Stop on the triple kill (R9, tick 2763) | 3 (trauma 0.18) | 12 | 12 (trauma 0.7) |
| Ticks the hero sprite overlaps the dying body (R1) | 24 (report: "about 17") | 0 | **4: missed** |
| Ticks the dying body is inside the hero's 12 x 28 body box (R1) | 14 | not a stated target | 0 |
| Corpse distance from where it died (R1) | 7 px (report: "about 10") | 35 to 45 px | 43 px, with a 9 px hop |
| The hero is burned by a false coin after that kill (R1, R9) | tick 454; tick 2802 | not at all | neither happens |

How the overlap rows were measured: a probe added to two scratch copies (main and this branch, identical patch, not
committed) counted, each loop tick, the opaque pixels of the dying body's current frame that fall on an opaque pixel of
the hero's sprite, and those that fall inside his body box. The window runs from the kill to the first tick the R1
script walks him forward (453 before, 456 after).

The four ticks left are 432 to 435, the first four after the kill's stop: the killing swing is still out (active, then
recovery) and the body is only starting to fly. They share 42, 24, 13 and 1 pixels, none of them inside his body box.

R14 per seed (7, 11, 23, 101): hurts 4, 9, 9, 3 before and 0, 0, 0, 0 after; true coins 18, 30, 22, 24 before and
17, 21, 21, 35 after (burns used to knock him back, which moved the later spawns and so their drops).

Clips, 60 fps, 1280 x 720, two seconds each:

| | before | after |
|---|---|---|
| R1 the light kill (ticks 390 to 509) | [clips/r1-kill-before-60fps.mp4](clips/r1-kill-before-60fps.mp4) | [clips/r1-kill-after-60fps.mp4](clips/r1-kill-after-60fps.mp4) |
| R9 the triple kill (ticks 2740 to 2859) | [clips/r9-triple-kill-before-60fps.mp4](clips/r9-triple-kill-before-60fps.mp4) | [clips/r9-triple-kill-after-60fps.mp4](clips/r9-triple-kill-after-60fps.mp4) |

## One thing to decide: a false coin can lie on the reward light

False coins now stay where they fall, and a day's reward light hangs at a fixed spot in each room, so now and then one
rests on it. A sweep of 29 cleared reward rooms (days 2 to 15, both doors, run seeds 7, 11 and 23; enemies removed by
cheat, so the coins fell where the enemies spawned) found a false coin resting within 9 px of the light in **5**, and
between 9 and 27 px in 5 more. Walking onto such a light burns him for 6 and swallows that press. It can be avoided:
the prompt reaches 18 px, the burn 9, the tell is visible, and coins go out after 20 s. `tools/checks/run.mjs` ran into
it on its day-4 walk.

This follows the rule as asked (it stays, it burns on contact), so it is **not** changed. The small fix, if you want it:
false coins burn out when the day's light appears.

## Rules

Numbers: `src/game/player/tuning.js` `combat.kill`, `src/game/enemies/data.js` `TUNING.death_throw`,
`src/game/combat/joss.js`. Gate: `tools/checks/kill.mjs` (seven claims, each with a control that must fail).

- **False Joss never homes.** It pops, falls, settles and stays (20 s, as any coin). True coins are unchanged.
- **When a false coin burns (a decision to veto).** A resting coin lies 14 px under the centre of the hero's body, so
  the old test (9 px from that centre) could never touch it again. Now: it *arms* on the first tick it lies at rest
  with the hero not on it, and an armed one burns when it is within 9 px of his centre line and inside his height. In
  the air it is harmless, you can jump over it, and one that settles under a standing hero stays cold until he steps
  off and comes back. The burn itself (6 damage, its freeze and knockback) is unchanged.
- **The false tell:** a 3 x 3 vermilion square for 12 ticks of every 24, and one grey smoke pixel rising off it while it
  lies. The timing is read from the lock text in one place (`systems/afflictions.js` `FALSE_TELL`); `joss.js` no longer
  keeps its own copy.
- **A killing blow stops for its tier + 3, at most 10:** light 6, finisher 10, heavy and plunge 10, crit and elite 10.
  A death no swing dealt (a blast, a chime, a Burn tick, a dash through the Garland Swarm) asks for 3.
- **Deaths within 6 sim ticks of the first are one event:** one stop of 8 + 2 per extra death, at most 14, trauma 0.7.
  When they fall on different ticks the later ones freeze only what the group is still owed (three deaths two ticks
  apart: 3 + 7 + 2 = 12), so the total never passes 14. The room's last kill still adds its 12-tick `room:clear` stop
  when the last body is gone.
- **The body is thrown clear:** about 40 px away from the blow over 12 ticks, front-loaded, with a hop of about 10 px.
  Light and medium walkers (Needle-Neck, Linewright, Lotus Penitent) go the whole way. **Heavy** ones (Bone Broker,
  Ox-Skull Warden, Gilded Sentinel) slide 17 px and never leave the floor. **Flyers** (Lantern Moth, Halo Singer,
  Garland Swarm) are thrown the whole way without a hop and fall as before. A body killed in the air is thrown without
  a hop. A walker is never thrown off its ledge. Existing hurt and death frames only.
- **The swing after a kill does not walk him onto the body:** if his own swing killed, the next swing skips its forward
  step, held direction included. One swing only; a dash or a string left to drop forgets it. Plunge, proc and clone
  kills do not set it.
- **The burst:** 9 chips (three 3 x 3 and six 2 x 2, glowing, shrinking) in colours sampled from the dead body's current
  frame (the swarm: from its flower sprites), thrown along the blow, and one pearl cross with a short tail that rises
  34 px with a small light. All three realms already raise a freed body's motes in pearl, so that is the colour. No table of colours
  per enemy. It uses the existing 320-particle pool and at most four freed lights.
- **Nobody struck it, nothing happens:** deaths with no side (cheats, Moha's dreams being cleared away) are not thrown
  and add no stop; their chips go straight up. Bosses and training dummies have no burst and no throw, and a boss's own
  death adds no kill stop.

## Locked values touched

`docs/design/DESIGN_LOCK.json` `run.realm_afflictions.preta_craving.false_joss_tell`, mirrored in
`src/game/systems/data.js` and restated in `docs/design/WORLD_BIBLE.md`:

- old: `6 f vermilion flicker every 60 f`
- new: `12 f vermilion flicker every 24 f, 3 x 3 px, one rising smoke pixel; a false mote never flies to the hero and
  burns only on touch`

No hit-stop, shake, damage or movement value in the lock changed. The kill tiers, group rule and throw are new numbers
outside it.

## Checks changed on purpose

- `tools/checks/systems.mjs` `prose-numbers`: the tell pin `[6, 60]` is now `[12, 24]`.
- `tools/checks/systems.mjs` `affliction-thresholds`: the false mote used to be dropped on the hero and left to burn
  him. It now lies 60 px away, must cost nothing while he stands, and burns 6 when he walks onto it.
- `tools/checks/run.mjs` `run-save-resume`: on day 4 a false coin lies on the reward light. The walk now waits out the
  burn and takes the light again, and its pass line says that happened.
- New `tools/checks/kill.mjs`.

Gates on this change: `node tools/check.mjs` all 28 check files pass; `node tools/determinism.mjs --query
"scene=room&room=lantern_street&save=0&mute=1"` passes (10 checkpoints x 3 views over two boots; the other seed differs).
That script never attacks, so the fights were compared too: R1 and R9, each recorded twice from the final code, match
on every recorded tick (1700 and 780: hero, enemies, feel, combat counters).

## Not done / known

- Not heard and not played at real speed. The judge is frame counts, a pixel probe, contact sheets and the clips.
- The corpse is not solid: holding a direction, he still walks through it after that one swing. In R1 the script does
  exactly that from tick 456.
- The skipped step also applies if he turns to swing the other way.
- Suppressing the step and adding frozen ticks both change the rhythm of a string after a kill, and rooms now spend more
  time frozen. No balance or damage-per-second pass.
- A body killed by the juggle's slam is thrown like any other; its upright death pose is the juggle change's job.
- The Lotus Penitent's last bloom takes the tier stop on the lethal blow, then 3 more, the throw and the burst when it
  actually dies.
- A false coin under a hero who never moves never burns him.
- The `verify-forty-nine-days` skill's recipes were written before this and were not re-run. Its walk onto the reward
  light (`features/run-day.md`) can now meet a false coin, and its fight numbers may move.
- R9 is a bot run: it is the same fight up to the triple kill, and differs after it because the longer stops shift the
  bot's rhythm.
- The report's change 1 also suggests the coin burn become a sting (2-tick stop, no knockback). Left as it was, as asked.
- The burst reads well in Lantern Street. One kill each was also looked at in a Naraka and a Deva room: it is there, but
  weaker. Chips are in the body's own colours, so the Linewright's orange ones nearly vanish against the furnace, and the
  pearl light is faint against the Deva sky.
