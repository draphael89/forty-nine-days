# Round 4 critic report: combat feel

Critic: combat-feel (action-roguelite combat designer lens). No game file was edited.
Method: Lantern Street (`scene=room&room=lantern_street&seed=7&save=0&mute=1&nohud=1`, swiftshader), driven
tick by tick through `window.__game` with scratch scripts in `out/review-r4/combat-feel/` (`lib.mjs`, `a.mjs` .. `e.mjs`,
logs `a.log` .. `d.log`). Every number below is a measured tick count from `info()` unless marked CODE (read from source)
or EST (my estimate). Strips looked at: `b2-hit1-strip.png`, `b2-fin-strip.png`, `c1-telegraph-strip.png`,
`d3-plunge-nn-strip.png`, `e5-hurt-strip.png`.

Not checked: real-time play with a human hand, audio by ear (only the tick each cue is requested), crits (none rolled
in my runs), the Vault special, elites, Ash Stair and Incense Garden. The pogo-loop result (finding 9) comes from a
crude bot that chained only two bounces.

## Verdict

The kit is correct against DESIGN_LOCK almost number for number, and it does not yet feel good. The locked numbers
are implemented literally in three places where the literal reading kills the flow: every recovery plays in full
before a buffered hit starts, enemy hitstun is shorter than the gap between combo hits, and the finisher's launch
never reaches the enemy. The result is a 3-hit string that takes 0.93 s to land 38 damage on a 60 HP fodder enemy
that walks back toward you between hits. On the other side, enemies are too passive to create pressure: one
Needle-Neck bites every 2.35 s, the Lantern Moth dives at street lamps and never touched the hero in about 60 s of
observation, and the Bone Broker cannot be damaged from the front and turns instantly, so mashing it does nothing
and gives no feedback. Dodging is honest and generous. Impact FX (spark, white flash, hitstop tiers) are in and on
the right tick; shake is frozen during hitstop and barely visible afterwards.

## Measured against DESIGN_LOCK / gameplay-feel §8.2

| Item | Lock / §8.2 | Measured | OK? |
|---|---|---|---|
| Hit 1 press to first active tick | startup 5 | press tick = startup f1, active f1 is the 6th tick (83 ms) | yes |
| Combo frames | 5/3/10, 6/3/12, 9/5/22 | exactly that; total 75 ticks whiffed | yes |
| Press during startup | "buffered from first active frame" | dropped (confirmed) | literal, see F2 |
| Mashed string, press to finisher contact | not stated | 56 ticks incl. 6 frozen (0.93 s) | too slow, F1 |
| Hitstop light / finisher / plunge / hurt | 3 / 6 / 8 / 8 | 3 / 6 / 8 / 8 frozen ticks | yes |
| Trauma finisher / plunge / hurt | 0.5 / 0.65 / 0.7 | 0.5 / 0.65 / 0.7 requested | yes, but F6 |
| Enemy knockback light | 60 px/s, hitstun 14 | 9 px in 9 ticks, constant speed; hitstun 14 | yes |
| Enemy knockback finisher | 180 px/s + 80 up, hitstun 24 | 14 px in 9 ticks, no lift, hitstun 14 | NO, F3 |
| Dash | 72 px / 10 f, i-frames f1-8, cd 24 | 72 px, invuln on dash ticks 1-8 | yes |
| Dash cancel | any recovery frame, startup f1-2 | as locked; presses on other frames wait in a 6 f buffer | see F5 |
| Hurt i-frames / lock / knockback | 54 / 14 / 140+120 | 54, hero travels 23 px back, control back about 22 ticks after the freeze | yes |
| Needle-Neck telegraph | 400 ms | 24 ticks rim-on, hit on the 25th | yes |
| Moth telegraph | 333 ms | 21 ticks (floor) | yes |
| Broker telegraph | 500 ms | 31 ticks; coin lands 32 ticks after the throw at 110 px | yes |
| Plunge | hover 6, 600 px/s, bounce 40 | hover 6, 10 px/tick, pogo 37 px | yes |
| Air attack | 4/4/8 | hit on the 5th tick, air stall works, one-hit kills a hovering moth | yes |
| Enemy flash | 2 f white + 6 f tint | present; blooms into a white slab (F7) | partly |
| Player hit flash | red rim 4 f | hero goes full white for about 2 ticks in the strip | differs, minor |

Damage pacing (measured):

| Case | Result |
|---|---|
| Kill a Needle-Neck (60 HP) by mashing | 6 hits, 143 ticks = 2.4 s |
| Kill it after a perfect dodge ("stuck, takes x2") | 5 hits, 127 ticks from the dash; only the FIRST hit is doubled (F4) |
| Kill a Bone Broker (90 HP) from the front | impossible: 330 ticks of mashing, 0 damage, 0 hitstop |
| Plunge on Broker | 18 dmg, shield split, stagger 60 f |
| Stand still next to one Needle-Neck | first bite at tick 53, one bite every 141 ticks (4.3 DPS), dead after 10 bites at 22 s |
| Stand still 110 px from one Broker | 9 dmg per 175 ticks (one of three coins lands, i-frames eat the rest) = 3.1 DPS |
| Moth hits on a stationary hero | 0 in 1400 ticks (wave 0) and 0 from two moths in 900 ticks (wave 1) |

## Findings and exact changes

### Major

**F1. Buffered hits wait for the whole recovery, so the string has no flow.**
`src/game/player/combat.js` update(): a queued press starts the next hit only after `atkT > def.total`.
Measured: hit 1 contact k6, hit 2 contact k27, finisher contact k56. Dead Cells / Hades / Skul all let a landed hit
chain out of early recovery; recovery is the price of a whiff or of ending the string.
Change: when `atkQueued` and `atkHit` are both true, start the next hit at recovery f4 on hit 1 and f5 on hit 2
(new `TUNING.combat.chainFromRecoveryF: [4, 5]`). Whiffs keep the full 10 / 12. Mashed contact times become roughly
k6 / k20 / k41. This needs a DESIGN_LOCK note because `combo_window` does not say it.

**F2. Enemy hitstun (14) is shorter than the gap between hits, so the target recovers mid-string.**
Measured in `b2.log`: Needle-Neck leaves `hurt` at k23, hit 2 lands at k27; leaves again at k44, finisher lands at
k56, and it visibly walks 6 px back toward the hero during the finisher's recovery.
Change in `src/game/enemies/data.js`: `hitstun_f: 14 -> 20`; with F1 in place 18 is enough. Do not raise it without
also doing F3, or the finisher still reads like a light hit.

**F3. The finisher's reaction never reaches enemies.**
`Enemy.onHit` (`src/game/enemies/enemy.js`) uses `TUNING.hitstun_f` and the weight-class table for every hit and
ignores `hit.knockY` and the weapon's `hitstun: 24`. Measured: finisher knock 14 px vs light 9 px, same 9 ticks, no
lift, hitstun 14. The dummy path (`combat/target.js`) honours these numbers; real enemies do not.
Change: for hits with `HITF.FINISHER` or `HITF.HEAVY` use hitstun 24, horizontal speed 180 x weight factor (L 1.0,
M 0.75, H 0) decaying linearly over 12 ticks (about 14-18 px for M is fine, 27 px for L), and `vy = -80` for
non-H walkers. Light knock should also decay instead of running at a flat 1 px/tick.

**F4. "Stuck neck takes x2" pays out once.**
Lock: after a miss the neck sticks 40 f and takes x2. Measured (`c.log`): first punish hit 20, then the neck goes
`hurt -> approach` (poise 0, `onInterrupt` resets `dmgMult`), and hits 2 and 3 do 10 and 18. Punish string = 48,
leaving it at 12 HP. The dodge-and-punish loop, which is the enemy's whole design, does not kill.
Change in `needle_neck.js`: hits taken in `recover:stuck` do not move it to `hurt`; keep the state and its timer
(flash and a 2 px flinch only), so all hits inside the 40 f land doubled. With F1 the string then deals
20 + 20 + 36 = 76 and a clean dodge kills. Raise `stuck_f` 40 -> 48 if F1 is rejected.

**F5. The finisher eats dash presses.**
Measured (`e.mjs` E6): a dash pressed on finisher ticks 3 to 8 is dropped (the 6 f dash buffer expires before
recovery f1 at tick 15); pressed on tick 9 it comes out 6 ticks later. A player who sees a bite coming during the
9 f startup presses dash and nothing happens.
Change in `controller.js` / `combat.js`: while `p.noDash` is set by an attack, hold a dash press until the first
cancellable frame (do not age it). Also consider `dashCancelStartupF: 2 -> 4` for the finisher only.

**F6. Shake is frozen with the sim and is too small to see afterwards.**
Measured by frame registration on the floor band (`e.mjs` E2/E5): 0 px offset change on all 6 frozen ticks of a
finisher and all 8 of a player hurt; the shake starts when the freeze ends. Hurt peaks at 3 px for about 8 ticks.
Finisher shake could not be separated from normal camera follow (at most 1-2 px). `camera.kick` is never emitted
by game code (CODE), so there is no directional push on any hit.
Change: step the camera's trauma and shake offset in the loop's `frozen()` path in `play.js`. Emit
`kick(dir * 2, 0)` on light hits, `kick(dir * 4, 0)` on finisher, `kick(0, 3)` on plunge impact. Raise
`shake_trauma.finisher` 0.5 -> 0.6 (peak 3 px). Light stays 0 trauma.

**F7. The Lantern Moth does not fight the hero.**
`nearestLight` picks the closest light to the moth, and Lantern Street is full of lamps. In my runs every dive went
to a lamp. Zero pressure from one of three enemy types.
Change in `lantern_moth.js`: treat the hero's heart as half its real distance (`d * 0.5`), or always pick the hero
when within `dive_range_px` (150) and in sight.

**F8. The Bone Broker's front block gives no feedback and it can never be flanked on foot.**
Measured: 0 damage, `hitstop 0`, no recoil over 12 blocked swings; only a `hit_stone` cue and sparks. It calls
`face(player)` every approach tick, so walking or dashing behind it does nothing unless it is mid-throw or resting
(56 ticks per 175-tick cycle).
Change in `enemy.js` block branch: `hit.hitstop = 2`, push the attacker back 40 px/s, end the string
(`comboNext = 0`). In `bone_broker.js`: turn delay 18 ticks before it may re-face a hero who crossed it, and show
the shield-side clearly. Plunge-to-split works well and should be taught by the first Broker's placement.

### Minor

**F9. Plunge pogo may out-damage the ground string.** Each plunge hit is 18 dmg with a 37 px bounce; my bot landed
two direct hits 15 ticks apart (k6, k21) before losing alignment. If it chains, that is about 3x the ground DPS
from above the bite band. Check by hand; if true, add a 20 f lock on re-plunging after a bounce or drop the dive
to 14.

**F10. Needle-Neck telegraph is honest but small and static.** A 6 px magenta ring at the mouth and a coiled pose
held unchanged for 24 ticks (`c1-telegraph-strip.png`). The bite lands on strike tick 1 with no travel. Add a
brightness pulse at aim lock (tick 17) and a 2-tick flash on the last two wind-up ticks; widen the rim to the
whole head.

**F11. Needle-Neck attack cadence 141 ticks.** wind-up 24 + strike 6 + hold 12 + retract 14 + rest 26 + cooldown 50.
Change `cooldown_f: 50 -> 20`, `recover_f: 26 -> 18` for about 100 ticks per cycle. Keep the 2-token cap.

**F12. Hit flash blooms into a white rectangle.** In `b2-fin-strip.png` the struck Needle-Neck is a solid white slab
with glow for 2 ticks plus the whole freeze. Cap the flash's emissive so it does not feed bloom, or flash to the
bone highlight colour.

**F13. Impact sounds do not scale.** CODE (`audio.js` attach): light and finisher hits both request `hit_flesh`;
HEAVY hits (plunge, vault) request `slash_heavy`, a swing sound, as their impact. Give finisher and heavy their own
impact voice. Cue timing is right: swing on active f1, impact on the hit tick, telegraph cue on wind-up tick 1.

**F14. Hurt i-frames are not shown.** `e5-hurt-strip.png` (every 2nd tick for 36 ticks after a bite) shows no blink;
the lock asks for a blink every 4 f over the 54 f.

**F15. The killing blow has no weight.** Player death uses the ordinary 8 f hurt stop and 0.7 trauma, and the corpse
keeps the hurt knockback. Use 20 f stop + trauma 0.9 on the lethal hit.

## What is good and should not be touched

- Dodge honesty: against the bite, any dash pressed from 10 ticks before the strike up to the strike tick itself
  avoided it, in both directions (28 trials); a dash pressed one tick late was hit. No phantom hits seen.
- Hitstop tiers are exact, one stop per tick, input pressed during a stop is kept.
- Hit spark, slash smear and the enemy reel pose read clearly at 1x.
- Air attack: 5-tick contact, air stall, one-hit kill on a hovering moth; a double jump reaches moth height.
- Fading-health and hurt knockback numbers match the lock.

## Scores (0-10)

| Area | Score |
|---|---|
| Responsiveness (input to action) | 7 |
| Combo flow | 4 |
| Hit weight (stop, shake, flash, sound) | 5 |
| Enemy reactions | 4 |
| Telegraph readability | 6 |
| Dodge / i-frame honesty | 9 |
| Enemy pressure and pacing | 3 |
| Fidelity to DESIGN_LOCK numbers | 8 |
| Overall combat feel | 4.5 |
