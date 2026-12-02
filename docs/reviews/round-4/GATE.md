# Round 4 gate, after the fixes

Gate runner, 2026-12-02. Tree under test: commit `5d716f4` plus the four fixers' uncommitted work (85 tracked files
changed, 5 new: `light_rig.js`, `envframe.mjs`, `r4fix.mjs`, `blind-kit.mjs`, this folder). The last source edit was at
04:27:18; every gate below started after 04:32 and no file under `src/`, `tools/` or `index.html` changed while they ran.

**Verdict: green. Nothing was red, so no file was edited and nothing was reverted.**

Scratch, logs and every capture: `out/review-r4/gate/`.

## Gates

| Gate | Command | Result |
|---|---|---|
| Checks | `node tools/check.mjs` | **16 of 16 files PASS** (`check.log`). anim, art, combat, core, enemies, envframe (new), hero, hub, phys, preta, r4fix (new, 13 gates), render, shell, slice, tools, world |
| Slice again | `node tools/check.mjs slice` | PASS a second time (`slice-rerun.log`). `slice-determinism` ends on `5c5834c9` at tick 584 in both runs. The characters fixer saw this check fail once while other fixers were still editing; it does not fail on the finished tree |
| Determinism, test room | `node tools/determinism.mjs` | PASS: 10 checkpoints x 3 views identical across two fresh boots, seed 8 differs, 0 off-palette colours in `final` (`det-default.log`) |
| Determinism, hub | `... --query "scene=hub&save=0&mute=1"` | PASS, same terms; end frame `46874e41` (`det-hub.log`) |
| Determinism, Lantern Street | `... --query "scene=room&room=lantern_street&save=0&mute=1"` | PASS, same terms; end frame `3e3e319b` (`det-ls.log`) |
| Playthrough | `node tools/capture.mjs --query "seed=7&save=0&mute=1" --script "$(cat playthrough-script.txt)" --strict`, run twice | **exit 0 both times, 0 page errors, 2328 ticks.** 26 PNGs byte-identical across the two runs (`play.sha` = `play2.sha`); `info()` identical at all 21 shots outside `fps` (`infodiff.mjs`) |
| Perf, Metal, combat | `node tools/perf.mjs --gpu metal --seconds 14 --walk 2.5 --mash attack --query "scene=room&room=lantern_street&god=1&save=0&mute=1"`, run twice | **60 fps, 840 of 840 ticks, 0 ms dropped** in both (`perf-metal-1.json`, `-2.json`) |

### Perf numbers

| | run 1 | run 2 | R4 before the fixes (`out/r4-int/perf-metal.json`) |
|---|---|---|---|
| fps / frame ms | 60 / 16.66 | 60 / 16.67 | 60 / 16.67 |
| sim ms / render ms | 0.15 / 0.44 | 0.16 / 0.40 | 0.16 / 0.40 |
| draw calls, lights at the end | 14, 19 | 14, 20 | 14, 19 |
| peak lights / instances / enemies | 28 / 676 / 3 | 28 / 676 / 3 | 28 / 715 / 3 |
| hits / kills / hitstops (frozen ticks) | 5 / 1 / 5 (21) | 6 / 1 / 6 (24) | 5 / 1 / 5 (21) |

The fixes cost nothing measurable. The machine's load average was 38 to 45 during both runs (other agents), so these
are numbers under load. The fight is a light one: three enemies at most. The 11-enemy stress case from the perf critic
was not re-run here.

## The playthrough

Script: `out/review-r4/gate/playthrough-script.txt` (the integrator's R4 script with the death shots re-timed and the two
dive shots renamed). Frames: `out/review-r4/gate/play/`. The bot plays without god mode and without cheats until the one
`cheat('hp', 15)` that sets up the death.

| Tick | Shot | What the state says (`info()`) | What the frame shows |
|---|---|---|---|
| 20 | `01-title` | scene title | Wheel and moon, logo, NEW JOURNEY / OPTIONS (CONTINUE hidden on a fresh save), footer "ARROWS MOVE  Z SELECT" |
| 81 | `02-hub-shore` | hub, hero at 130,452, hp 100 | Ford of Lamps, "Between death and birth.", Bo and a robed figure on the quay, lamp niches lit, reflections in the water |
| 168 | `03-hub-talk-bo` | dialogue Bo `bo_first`, done | Bo's portrait and the full first line |
| 323, 523, 683 | `04-hub-cloister`, `05-hub-court`, `06-hub-gate` | hero runs 563 -> 1403 | cloister, the Wheel court with the ferry boat and the smithy, the gate with its "E Descend" prompt |
| 753 | `07-dive-fall` | dive, day 1 | the soul falling between the red and the blue glow, "DAY 1 THE WHEEL WELL" |
| 830 | `08-dive-clear-light` | dive t 133, phase light | an even pearl dither, soul in the middle. Mean luma 204.4, 25 % `#ffffff`, never a solid frame (the fixer's claim, re-measured with `px.mjs`) |
| 853 | `09-dive-blackout` | dive phase dark | the light breaking up into ink |
| 963 | `10-street-arrive` | lantern_street, hero at 50,260, 3 enemies, wave 0 of 2, day 2 | arrival card "THE HUNGRY LANTERNS / Lantern Street, day 2 of 49", the one-time HUD labels |
| 1134-1173 | `telegraph` strip | | Needle-Neck coils, the head rims in wrath from cell 6 to cell 13 (about 22 ticks, the number `slice-fight` measures), then the lunge |
| 1181 | `11-bitten` | hp 90, hurts 1, state hurt | the neck stretched across the hero |
| 1259-1288 | `combo` strip | hits 2 | three swings with cyan arcs; the struck enemy is a flat white silhouette for 2-3 ticks with no halo; damage numbers rise |
| 1318 | `12-after-combo` | hits 2, 3 enemies | |
| 1366-1384 | `kill` strip | | the finisher arc and damage numbers on the Needle-Neck. The strip does not show the moment it dies (kills goes 0 -> 1 between ticks 1318 and 1514) |
| 1514 | `13-joss` | hits 5, kills 1, 2 enemies | Joss counter reads 2; the one-time labels are gone |
| 1708 | `14-low-hp` | hp 5 (set to 15, bitten once more) | the HP bar is down to a sliver, the ring dimmed |
| 1758-1848 | `death` strip | | bite, the hero kneels, breaks into soul-cyan chips, the room greys through a dither |
| 1868 | `15-death-taken` | death phase taken, killer "a Needle-Neck", deaths 1 | the room in grey, "TAKEN BY A NEEDLE-NECK." |
| 1938, 2028 | `16-death-lights`, `17-death-lights2` | phase lights | "Taken by a Needle-Neck. / Day 2 of 49." above six drifting lights, "The lights of the six realms." |
| 2098 | `18-death-rising` | phase rising | the soul surfacing on dark water |
| 2158 | `19-rebirth-arrive` | hub, dialogue Bo `bo_death1` | the Ford fading in, "You surface in the pool." |
| 2328 | `20-rebirth-bo` | hub, hp 100, deaths 1, runs 1 | "1 BEAD" under the title; Bo: "One bead. You came up out of the pool coughing. Was it cold, down there?" |

Looked at: all 21 stills and all five strips (`telegraph`, `combo`, `kill`, `telegraph2`, `death`), plus two zooms
(`z-hud-labels.png`, `z-dive-top.png`). No black frame, no missing layer, no stray colour block, no text overflow off
the screen.

## Seen while looking (not red, for the next round)

1. **HUD labels collide.** In a save's first room the two labels under the mask slots read "MASK WORNEMPTY": 2 px
   between them (`z-hud-labels.png`). Either shorten one or drop "EMPTY".
2. **The hero is still the hardest thing to find on arrival** in Lantern Street (`10-street-arrive`, x 50): a dark
   figure on a dark stall, found by the scarf and the rim line. The fixers report this as fixed in part; this frame
   agrees with "in part".
3. **Talking to Bo, the hero stands on top of him** (`03-hub-talk-bo`): the script walks 40 ticks and presses E, and
   nothing keeps the two apart. Pre-existing.
4. **The dive says "DAY 1", the first room says "DAY 2".** This is what HARNESS.md documents (the dive plays day 1),
   but a first-time player sees the day turn before having done anything.
5. A dive shot at t 116 shows a darker band over the top 33 rows. It is the last step of the light's climbing front
   (complete at t 120), present before the fixes too. Not a fault.

## Fixes made by the gate runner

None.

## Not verified

- **No critic has seen the fixed tree.** Every critic report in this folder judges commit `5d716f4`. Whether the fixes
  moved the blind A/B, the fresh-observer result or the style scores is unknown until the critics run again.
- Nothing was played by hand or heard: the playthrough is a bot, audio was muted.
- Ash Stair and Incense Garden are covered by `check.mjs` (r4fix, shell, envframe, preta) only; the playthrough dies in
  Lantern Street and never walks through a door. The new door lock (exits shut while a wave lives) is covered by
  `r4fix door-lock` only.
- Perf was measured at the default tier (`med`; `high` renders the same) with three enemies, on a loaded machine.
- The advisor tool was rate-limited for this run, so the gate had no second read.
