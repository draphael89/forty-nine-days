# Round 4 fixes: combat area

Fixer: COMBAT. Files touched: `src/game/combat/{index,feel,target}.js`,
`src/game/player/{combat,controller,tuning}.js`, `src/game/fx/{fx,paint}.js`, `tools/checks/combat.mjs`, and one file
outside the literal list in the brief: `tools/fixtures/combat-test.html` (its header names COMBAT as owner; it is the
kit's wiring example and what `combat.mjs --browser` runs). Nothing in `play.js`, `camera.js`, `hero_view.js`,
`src/game/enemies/**` or `DESIGN_LOCK.json` was edited by me. Three calls COMBAT needed in `play.js` were requested
in `docs/contract-requests.md` and **landed during the round** (the SHELL fixer's edit, lines 425, 570, 589); the two
DESIGN_LOCK edits are still **OPEN** with the lead.

Scratch, drivers and every capture: `out/review-r4/fix-combat/` (`drv.mjs <before|after> [case]`, `det.mjs`,
`rim.mjs`, `choice.mjs`; `before/` was measured on the committed tree before any edit, `after/` on the final code,
re-run after the play.js calls landed; `control-lunge448/` is today's tree with the old lunge step).
All in-game numbers are Lantern Street, seed 7, SwiftShader, stepped tick by tick; "k" is loop ticks after the
first press, hitstop included.

Status words: **fixed** = in the game now and measured there. **OPEN** = waits on a file COMBAT may not edit.
**rejected** = evidence says no change is needed.

## Summary

| # | Finding | Status |
|---|---|---|
| 1 | motion: hero flash 1 tick, 4-tick blink, enemy white through the stop | flash and blink fixed; enemy white rejected (already 2 ticks) |
| 2 | combat-feel F1: buffered hit waits for the whole recovery | fixed; the DESIGN_LOCK note is OPEN (lead) |
| 3 | combat-feel F6: shake frozen during hitstop, no kick, finisher trauma | kick and stop-shake fixed; trauma 0.6 OPEN (lead) |
| 4 | combat-feel F9: plunge pogo | confirmed and fixed |
| 5 | combat-feel F15: the killing blow has no weight | fixed |
| 6 | fresh-observer M7: danger hard to read, slow to matter | four of six parts fixed; the enemy tell and bite cadence are the enemies owner's |
| 7 | perf-bugs B5: boon choice does not stop the room | fixed by the SHELL fixer on COMBAT's request; verified |

Also done because another fixer asked and the line was COMBAT's: dash hold during attacks (combat-feel F5), blocked
swings (F8, kit half), the death collapse (motion #1, `deathKneelF`).

## 1. motion (minor): hurt flash, i-frame blink, enemy hit flash

**Hero flash: fixed (root cause was a stamp, not the length).** The loop counts its tick up before it renders, so a
frame drawn after update tick T reads `loop.tick = T + 1`. `body.hurtTick` was stamped T, and every window of the form
`loopTick - hurtTick < n` showed n - 1 frames: the 2-tick flash showed 1 (`before/drv-all.log`: hero white 264 px on
k+0, 0 from k+1). `hurtTick` is now the first DRAWN tick (T + 1) (`player/combat.js`), and kit targets' `hitTick`
likewise (`combat/target.js`). During this round the CHARACTERS fixer replaced the hero's white flash with the locked
4 f red rim (`hero_view.js`, DESIGN_LOCK `hit_flash.player_red_rim_f`); with the new stamp that rim is on for exactly
4 drawn ticks: `rim.mjs` -> 71 warm rim px on k+0, k+1, k+2, k+3 and 0 on k+4 (it would be 3 with the old stamp).
Gate: `combat.mjs flash-stamps-blink` (control: the update-tick stamp shows 1 and 3 frames).
Not mine, noted: the rim snaps to `#ffb070 / #d29458` (lantern vermilion), not to `ui.hp_red`, in the preta palette.

**Blink: fixed (2 on / 2 dimmed).** Two parts. (a) `kit.heroBlink(player)` hides the sprite on 2 of every 4 i-frame
ticks (DESIGN_LOCK `blink_every_f` 4), never in the knockback lock, never dead; `play.js` line 589 uses it now.
(b) While i-frames run after the lock, the combat FX draw a 50 % dithered copy of the hero's current frame BEHIND the
sprite (`fx/paint.js dimInto`, `fx.js`), so a tick where the sprite is off shows the character dimmed.
Measured hero cyan px per tick (`hurt` case): before `0 0 0 0` for four ticks at a time (k+22..25, k+30..33, ...);
after `52 51 21 20 37 43 20 20 38 39 14 19 ...` from k+24: two full, two dimmed, never 0. Strips:
`before/hurt-strip.png` vs `after/hurt-strip.png`; `after/zoom-blink.png` shows the dimmed copy at 1x (taken while
play.js still blinked 4 / 4).

**Enemy white outlasting 2 f: rejected with evidence.** On the committed tree a struck Needle-Neck is pure white on
exactly 2 drawn ticks (552 / 547 px of a 48 x 48 box), then tinted: `before/drv-all.log`, lines `STRING c1/c2/c3 hit`.
What the critic saw as white on ticks 3-4 was the pale tint (353 and 212 near-white px). On the current tree (the
enemies' owner changed the tint this round) ticks 3-4 are 94 and 78 px. The dying moth's long near-white fall is
enemy art; passed to the enemies owner in the request.

## 2. combat-feel F1 (major): the string has no flow. **Fixed.**

`TUNING.combat.chainFromRecoveryF = [4, 5]` (`tuning.js`, the not-locked block). In `player/combat.js update()`, when
a press is kept AND the hit dealt damage, hits 1 and 2 end early: the next hit's startup f1 falls on recovery f4 / f5.
Whiffs and blocked hits (0 damage) play the whole recovery; the finisher never chains; a press that only arrives late
in a landed hit's recovery chains on its own tick.

| Mashing every 5 ticks into the first Needle-Neck | before | after |
|---|---|---|
| contact hit 1 / hit 2 / finisher | k6 / k27 / k56 | k6 / k20 / k41 |
| first kill (60 HP, 6 hits) | k143 | k113 |

Logs: `before/string.log`, `after/string.log`. Strips: `before/string-fin-strip.png`, `after/string-fin-strip.png`.
Gates: `combat.mjs chain-on-hit` (landed gaps 9 / 13 sim ticks, whiff and blocked 16 / 21, finisher recovery 22;
control: chain tuned away measures 16 / 21) and `combo-frames` (the locked 5/3/10, 6/3/12, 9/5/22 are now measured on
a whiffed string, which is the only one that plays them in full).
Time-to-kill is still 6 hits because the fodder has 60 HP; that number is the lock's.
**OPEN:** the DESIGN_LOCK `combo_window` note (request to the lead, with the JSON text).

## 3. combat-feel F6 (major): shake frozen during hitstop, no kick

**Kick: fixed.** The kit emits ONE `'kick' (dx, dy)` per tick (the largest), on the hit tick: light 2 px along the
blow, finisher / crit / vault 4 px, a plunge's direct hit 3 px down, being hurt 3 px away from the blow (6 on the
lethal one). `feel.js` scales it by the screen-shake setting. Measured by frame registration on the floor band
(same method as the critic): impact-frame shift before `0,0` (hit 1), `0,0` (hit 2), `1,0` (finisher); after
`-2,0`, `-2,0`, `-3,1` (`after/drv-string-hurt-lethal-pogo-reach73.log`). Hurt: before `-1,0`, after `+1,0` (the 3 px
push against a -1 shake); lethal `+4,0`.

**Shake through the stop: fixed.** The camera's shake clock, trauma decay and kick decay all live in
`camera.follow()`, which a play scene does not call on frozen ticks. `feel.frozen()` (`combat/feel.js`) steps those
three for the active camera; `play.js frozen()` calls it once per frozen tick (line 570, landed on COMBAT's request).
Frame shift per frozen tick in Lantern Street, same registration method as the critic:

| Stop | before (all frozen ticks) | after |
|---|---|---|
| finisher, 6 ticks | `1,0` held | `-3,2  -3,1  -2,0  -2,1  1,1  0,0` |
| player hurt, 8 ticks | `-1,0` held | `1,0  0,0  1,1  -2,0  -2,1  -2,2  1,0  1,0` |
| lethal hit, 20 ticks | (8 ticks) `-1,0` held | `4,0  2,0  3,3  -3,0  -2,1  -4,4  2,0  3,0  -3,2  3,0 ...` settling to `-1,0` |

Gate: `combat.mjs kick-and-stop-shake` (a real camera in the rig; its control, a scene that never calls
`feel.frozen()`, holds one offset for the whole stop: the round-4 behaviour). Looked at: `after/fixture-fin-strip.png`
(the room shifts frame to frame while the HUD row stands), `after/lethal-to-dissolve-strip.png`.

**`shake_trauma.finisher` 0.5 -> 0.6: OPEN (lead).** `TUNING.shake.finisher` mirrors the JSON; changing the code alone
fails the gate (`FAIL tuning-json — shake_trauma.finisher = 0.5 but TUNING.shake.finisher = 0.6`, tried and reverted).

## 4. combat-feel F9 (minor): plunge pogo. **Confirmed, fixed.**

Confirmed: `before/pogo.log`, direct dive hits on k6 and k21, the re-dive pressed on the first sim tick after the
bounce; in the Node rig with the lock off, 18 dives 14 ticks apart = 74.8 dmg/s against the ground string's 36.8.
Fix: `TUNING.combat.replungeLockF = 20` (`controller.js`: `plungeLock` set by the bounce; a down + attack press made
inside the lock is kept and dives when it ends). After: dives 34-37 ticks apart in the game (`after/pogo.log`), 29.1
dmg/s in the rig. Gate: `combat.mjs pogo-lock` (control: lock 0 -> 14 ticks apart, caught).
Dive damage stays 18.

## 5. combat-feel F15 (minor): the killing blow. **Fixed.**

`TUNING.combat.lethal { hitstopF: 20, trauma: 0.9, knockKeep: 0.35 }`. Measured (`lethal` case, hp 6, one bite):
before stop 8, trauma 0.7, the body slid x400 -> x377; after stop 20 (21 frozen frames incl. the hit frame), trauma
0.9, x400 -> x400. Strips: `before/lethal-strip.png`, `after/lethal-strip.png`. Gate: `combat.mjs lethal-blow`
(control: full knockback slides 23 px). The death scene arrives 12 ticks later than before; `shell.mjs scene-flow`
and `slice.mjs slice-death` still pass (their windows are 260 ticks).

## 6. fresh-observer M7 (major): danger is hard to read and slow to matter

| Part of the finding | Status | Evidence |
|---|---|---|
| "sword reach at least equal to the first enemy's" | **improved by the step; reach itself is locked** | Reach is LOCKED at 44 (`weapon-lock` gate) and the 64 px neck is the enemy's verb, so the hero still cannot out-range it. The Needle-Neck stands off at 50-56 px; a first swing reached 52. `lungePx` 4/4/8 -> 8/8/12 (not locked): the first swing covers 60 px and the string follows the knockback. From 73 px, twelve presses, never moving, one per 20 ticks: committed tree 3 landed, first contact k53, bitten twice (`before/reach73-20.log`); today's tree with the OLD step 4 landed, first contact k53, bitten once (`control-lunge448/`); today's tree with the new step 5 landed, first contact k27, bitten 0, enemy dead (`after/reach73-20.log`). So the step buys the early first contact and one landed swing; the rest of the gain is the enemy owner's (hitstun, cadence). In the mashed string the old step also dropped hit 2 of the second string (contacts k79, k118); with the new step every swing connects (k78, k92, k113). A whiffed string now travels 8 + 8 + 12 px (`after/whiff-string-strip.png`); see "Not verified". |
| "damage feedback on enemies beyond one white frame" | **fixed** | Damage numbers (DESIGN_LOCK `ui.font`: 3x5, crits in wrath): `'x:dmg'` from the kit, drawn by the combat FX from the struck body's top, 12 px up in 30 loop ticks, hits on one body within 6 ticks merge. Colour `ui.light_wind_white[2]` on a `ui.panel_ink` edge (LOCK 3.5 keeps `#ffffff` for the flash). `after/zoom-numbers.png`, `after/string-fin-strip.png` ("10", "10", "18"). Gate: `fx-numbers-hurt-dim`. |
| "louder player hurt reaction" | **fixed** | The 4 f rim now shows 4 frames (stamp, section 1), a 3 px camera push away from the blow on the hit frame, the shake running through the 8 f stop (section 3), 10 soul-cyan chips knocked out of the body, the dimmed blink instead of a vanishing hero. `after/zoom-hurt.png`, `after/hurt-strip.png`. |
| "enemies show no HP or damage state" | **partly** | The numbers show each hit's damage; there is no HP bar and no damaged sprite state (enemy art, not COMBAT's; not requested as a bar: the lock has none). |
| "bigger anticipation pose with a bright tell" | **not COMBAT's** | Enemy art and behaviour. CHARACTERS reports the wrath rim is now on the whole head (39 px, was 19); the aim-lock pulse is not done (their answer in contract-requests.md). |
| "25 s to die standing still" | **not COMBAT's** | Enemy data: CHARACTERS changed `cooldown_f` 50 -> 20, `recover_f` 26 -> 18 this round. Not re-measured by me. |

## 7. perf-bugs B5 (minor, latent): the boon choice does not stop the room. **Fixed (not by me).**

The overlay is opened by `sh.choice.show()` in `game.js` and tested in `play.js update()`; `boon_choice.js` emits no
event and the kit cannot stop the enemies, so COMBAT could only ask. The SHELL fixer added the early return
(`play.js` 425-431: while the cards are open only the cards step). Verified in the game (`choice.mjs`): cards open for
720 ticks beside a Needle-Neck in wind-up, hp 100 -> 100, 0 hurts, the enemy does not move; control, the same 720 ticks
with no cards: hp 100 -> 30.

## Done for other fixers' requests (the line was COMBAT's)

- **combat-feel F5, dash eaten by the finisher (asked by CHARACTERS).** `controller.js`: a dash pressed while an attack
  sets `noDash` is held (`dashWant`, `dashHoldF` 6) and fires on the first frame the dash is allowed. A dash pressed on
  finisher ticks 3, 5, 8, 10 or 13 starts on recovery f1 (ticks 3-8 were dropped). Gate: `dash-hold` (control: hold off
  -> no dash).
- **combat-feel F8, kit half (asked by CHARACTERS).** A hit flagged `hit.blocked` runs the target's `hit.hitstop`, ends
  the string and recoils a grounded attacker 3 px. Gate: `blocked-swing` (control: unflagged 0 damage is ignored).
  Only checked in the Node rig; not looked at against the Bone Broker in the game.
- **motion #1, the death collapse (asked by CHARACTERS).** `TUNING.combat.deathKneelF` 20 -> 58: the live rig plays the
  fold and the falling pole, the FX take the body at the clip's `dissolve` event and erode it in 24 ticks.
  `after/death-strip.png` (every 4th tick).
- `'x:hero-anim' dust` from the `skid` and `turn` clips spawns the painted low dust puff. Not looked at in a capture.
- **motion #11, afterimages (asked by ENGINE-SHELL).** The dash and vault ghosts were a lit dark-cyan checker that the
  room's warm light turned grey and green, three of them 22 px apart merging into one mass. `ghostInto` now paints
  unlit soul-cyan (body step 0, scarf steps 2 -> 0, no emissive) and the dash leaves two ghosts 29 px apart.
  `before-ghosts/ghost-dash-strip.png`, `before-ghosts/ghost-vault-strip.png` vs `after/ghost-dash-strip.png`,
  `after/ghost-vault-strip.png`; reference `refs/locked/S8.png` #1 (`ref-S8-afterimage.png`). Differs from the
  reference: S8's bodies are hero ink, these are soul-cyan step 0 (LOCK 3.2); DESIGN_LOCK's note says three ghosts.

## Gates

- `node tools/checks/combat.mjs`: all pass. New or changed: `combo-frames` (whiff), `chain-on-hit`,
  `kick-and-stop-shake`, `lethal-blow`, `pogo-lock`, `flash-stamps-blink`, `blocked-swing`, `dash-hold`,
  `fx-numbers-hurt-dim`; each has a control that fails.
- `out/review-r4/fix-combat/det.mjs`: two fresh boots, a 420-tick scripted fight (string, kills, plunges, a hurt):
  21 checkpoints identical (frame hash, player, enemies, combat stats, FX counters).
- `node tools/check.mjs`: 16 of 16 files pass after my last code edit (`out/review-r4/fix-combat/check-final.log`).
  Other fixers were still editing; an earlier run failed `shell.mjs sfx-synth` (audio, not mine) and
  `slice-determinism` once while files were changing under it (`check-mid.log`), and both passed on the next two runs.

## Not verified

- Nothing was played in real time by hand or by ear; the kick, the lunge step and the 20 f lethal stop have no
  human verdict.
- The larger lunge step (8 / 8 / 12): the body travels 8 px during hit 1's active frames
  (`after/whiff-string-strip.png`, travel per 2 ticks `3 4 1`, `5 3`, `6 4 2`). At 2x I could not resolve whether the
  attack clips' feet plant or slide over that distance; not checked near ledges or against the Bone Broker.
- The i-frame dim copy is placed at the tick position while the sprite is interpolated, so on a display faster than
  60 Hz it can show a 1-2 px fringe beside a moving hero. Its z (126) is inside the enemies' 96-127 range, so it can
  sort either side of an enemy that overlaps the hero.
- The death was looked at from `cheat kill` and from one real lethal bite (`after/lethal-to-dissolve-strip.png`); the
  24-tick dissolve has no critic verdict.
- Crit numbers in the game (none rolled; the wrath digits are gated in the rig only).
- The vault's kick and the plunge kick in the game (rig only).
