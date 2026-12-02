# Round 4 motion review (pixel animator)

Critic only; no game file was edited. Every strip below was captured from the real game through
`window.__game` with a scratch tool (`out/review-r4/motion/mstrip.mjs`: per-tick capture, subject-locked
cells at 4x in the final and albedo views, a 1x row, and world-fixed rows with 8/16 px rules). All
images and per-tick JSON are in `out/review-r4/motion/` (`<name>-4x.png`, `-alb.png`, `-1x.png`,
`-world.png`, `<name>.json`). Hero clips were shot in `room=test`, enemies and hits in
`room=lantern_street`.

**Verdict: the combat core is animated to a good standard (anticipation, smear, hold, follow-through
and hitstop are all there and on the locked frame data); the frame around it is not finished.** The
death collapse never shows, several locked clips do not exist in play (run_start, turn, double_jump
flip, skill cast), the scarf is off-model and knots itself, and the hero body is close to invisible in
the dark test room.

## What was captured

| Clip | Capture | Ticks seen (lock) |
|---|---|---|
| idle, stillness | `idle`, `idlelong`, `still`, `stilllong` | 4x10 loop (ok), 6x8 loop (ok) |
| run, start, stop, turn | `run`, `runstart` | 10x2 (ok); skid 2 ticks; no run_start, no turn |
| jump, double jump, land | `jump`, `djump` | takeoff 3, rise 4/4, apex, fall 5/5, land 4/3/3 (ok) |
| dash | `dash` | 2 lean + 9 hold + dash_out 3/2 (lock: 2, hold, 6) |
| wall slide / jump | `wall` | 6/6 loop, 3/4 (ok) |
| atk1-3 | `atk1`, `combo`, `hero-hit` | 5/3/10, 6/3/12, 9/5/22 (all match) |
| air attack, plunge | `air`, `plunge` | 4/4/8; hover 5-6, fall loop 2/2, land 6/4/4 = 14 (ok) |
| vault | `vault` | startup, launch, fly loop |
| hurt, death | `hurt`, `death`, `death2` | 3+8 with an 8-tick hitstop; 88 ticks |
| skill | `skill` | never plays |
| needle-neck | `nn-a`, `nn-b`, `nn-hit`, `nn-death`, `nn-walk2` | wind-up 26, strike 6, stuck 40, retract 14 |
| lantern moth | `moth`, `moth-death` | fold 22, dive 23 |
| bone broker | `bb-atk` | rattle 31, toll 16, rest 40 (hurt and death not captured: my hits did not connect) |

## What is good (keep)

- **Frame data.** Every combo hit matches DESIGN_LOCK to the tick, hitstop is 3 / 3 / 6 on hits and 8 on
  player hurt (`hero-hit.json`, `hurt.json`), and the stop lands on a contact pose with the enemy
  flashing and a spark at the pole tip (`hero-hit-4x.png` T33-36, T54-57, T83-89).
- **atk1-3 arcs.** Wind-up, a crescent smear on the active ticks, a 3-5 tick hold on the extended
  pose, then guard. atk3 is the best clip in the game: pole trailing behind for 5 ticks, a 200 degree
  crescent, the body dropping into a deep crouch that holds 9 ticks (`combo-4x.png` T45-62). The
  CRITIQUE fixes for atk1-3 (torso commits, far arm in front, follow-through hold, six frames for the
  finisher, face not covered) are applied.
- **Run.** Feet are planted. The sole stays on world x 181 for T2-T5 while the body moves 180 to 187, and
  on 204/206 for T11-T16 (`run` capture, `--feetscan`). No skating.
- **Dash.** Lean, then a low wedge with the pole forward in both hands (the dash CRITIQUE fix), then a
  rise; the scarf overshoots forward on the stop and settles (`dash-4x.png` T12-T22).
- **Standing land, wall jump, plunge impact.** Squash with dust, a strong diagonal stretch off the
  wall, a splash with a 6-tick held squat.
- **Needle-neck.** The neck coils into an S in 6 ticks, holds, then the body pitches forward with the
  back leg locked as the neck shoots (`nn-a-4x.png` T6-T36). Stuck and retract read. Death has recoil,
  kneel, slump and topple in about 50 ticks (`nn-death-4x.png`), which follows the preta-death CRITIQUE's
  accelerating fall.
- **Lantern moth.** Wings fold, light swells, rim on, straight dive, flapping pull-out.

## Findings

### Major

1. **Hero death: the collapse never appears.** `death2-alb.png` T40-T63: the silhouette at death.7
   (T47-58) and death.8 (T59+) is the same upright kneel as death.6, and the pole stays vertical until
   the body is gone. The clip keys a fold to spine 62 then 76, the pole falling to 0 degrees and the eye
   shutting; none of it is visible. Motes start around T24 (knees down), 34 ticks before the `dissolve`
   event at tick 58, and cover the body from T48. The death CRITIQUE's kneel-height fix is applied
   (hips drop T18-T24), but the last 40 ticks are a frozen kneel under particles.
   Fix: keep the live rig drawing until tick 58 so keys 7-8 play, start the motes at the `dissolve`
   event, and let the pole fall with the fold.
2. **The scarf is off-model and collapses into knots.** LOCK 6.3 asks for one 3 px streamer and S4b
   draws a broad ribbon about half the body long. In game it is a 1-2 px line about 30 px long, longer
   than the hero is tall (`run-alb.png`), and it reads as a rigid cyan bar in the run. At low speed it
   curls into a closed loop or a hook: `air-4x.png` T21-T24, `plunge-4x.png` T27-T28, `djump-alb.png`
   T22-T24 and T40-T42, `idlelong-alb.png` T50 and T140. It is the brightest thing on the hero, so the
   eye reads the knot before the pose.
   Fix: 3 px wide, 14-18 px long, 4-5 segments, a bend limit of about 35 degrees per joint, and a little
   lift so it never hangs dead straight.
3. **Locked clips that do not exist in play.**
   - `run_start` (3,3) and `turn` (2,2): idle goes straight to run.0, and a reversal flips the whole
     sprite and the pole in one tick (`runstart-alb.png` T40 to T42; in the air `wall-alb.png` T64 to T66).
   - `run_stop` (3,4,5): the skid shows for 2 ticks (`runstart` T26).
   - `double_jump` (5 frames, flip plus ring): the double jump reuses `apex`; there is no flip and only
     a few cyan specks (`djump-alb.png` T26-T36).
   - `mask_skill`: `skill1`, `skill2`, `heal` and `interact` taps change nothing (`skill` capture stays on
     idle). The `skill_cast` clip is authored and mapped in `hero_view.js` but no state reaches it.
   Fix: add a 2-frame turn (pole crosses the body) and a 2-frame run start, hold the skid for its locked
   12 ticks when stopping from full speed, author the double-jump tuck-flip, and wire the cast or drop
   it from the R4 claim.
4. **Running landings have no landing.** `jump-alb.png` T34 to T36: fall.0 goes to run.0 with the body
   upright and the pole vertical for a frame, then the run resumes. A standing jump gets the 10-tick
   squash. Fix: a 2-3 tick squash overlay on the run (root down 2 px, cloak hem up) when landing with speed.
5. **Body readability at 32 px.** In `room=test` the cloak is ink on near-black brick; at 1x only the
   mask, the scarf and the crescents read (`run-1x.png`, `combo-4x.png`). The torso lean keyed on every
   attack (spine -6 to 14, 30 on the slam) is invisible there, and the 1 px brown pole disappears in the
   wind-ups (`combo-4x.png` T45-T49). LOCK 6.3 says never to put the ink cloak on a near-black floor
   without a rim. In Lantern Street the hero reads well (`nn-a-4x.png`). Fix: a cool 1 px rim on the hero
   in dark rooms, and a lighter cap or 2 px tip on the pole (S4b has a grey cap).
6. **Needle-neck's punish window is hard to see.** The stuck neck is a 1-2 px dark brown line over brown
   stalls for 40 ticks with no movement (`nn-b-4x.png` T0-T35), and the strike stops dead with no
   overshoot. The preta-lunge CRITIQUE asked for 2-3 px past full length for 2 ticks, then a 1 px head
   jitter on the hold. Fix: add both, and draw the neck 2-3 px thick with a lit top edge.
7. **Bone broker's telegraph is a flat magenta block.** During the rattle the whole abacus is filled
   solid wrath magenta for 31 ticks (`bb-atk-4x.png` T14-T42). LOCK 2.4 allows a 1 px rim pulse and the
   design says the beads light. The throw itself has no arm motion: the body holds one bent pose for 16
   ticks while three rings leave the head. Fix: light the beads and rim only, pulse it, and key a
   2-frame arm flick on each coin.

### Minor

8. **Hero pops out of the finisher.** atk3 goes from the deep crouch (root y -10.5, spine 30) to guard
   in one tick (`combo-4x.png` T62 to T63) and the scarf snaps to a stub. One 3-tick in-between fixes it.
   The atk1 and atk2 recoveries are a single static guard for 7-8 ticks, and atk3's first key (4 ticks) is
   almost the guard pose, so the finisher's anticipation starts late.
9. **Stillness looks like idle.** Same standing silhouette; `stilllong` shows 0-3 changed body pixels per
   4 ticks. The keyed heart pulse is hidden in profile and the scarf hangs instead of floating. Only the
   dimmed light says the state changed. Fix: lift the scarf and let the hem breathe, or show the pulse
   on the chest.
10. **Idle is nearly static.** Body change is 0-18 px per 4 ticks with a 1 px drop every 44 ticks
    (`idlelong`). It needs a visible breath on the shoulders or hood.
11. **Dash afterimage is a noise cloud.** A 50 % teal checker blob with white specks that merges into
    one mass (`dash-4x.png` T4-T16). LOCK 3.2/6.3 want 1-2 distinct dithered frames. In the vault the
    afterimage of the pole comes out green and grey (`vault-4x.png` T16-T28), which is off the hero's
    cyan.
12. **Plunge hang twitch.** The pole swings through horizontal across the face for one tick on the way
    to vertical (`plunge-4x.png` T22), and the hang does not read as a wind-up: the pole sits beside the
    body, not overhead point-down as the plunge CRITIQUE asked.
13. **Air attack wraps.** The clip shows `air_atk:0` for one tick before landing (`air` T35).
14. **Vault does not read as a vault.** The pole is planted for 2-4 ticks, then carried forward like a
    lance; the body never swings over the planted tip (`vault-4x.png` T6-T14).
15. **Hurt.** The recoil pose and the 8-tick stop are right (the hurt CRITIQUE's interim spec is
    applied). The white flash shows for 1 tick, not 2 (`hurt-4x.png` T18), and the i-frame blink removes
    the hero and scarf completely for 4 ticks at a time (T40-T43, T48+), which loses the character at the
    worst moment. Try 2 on / 2 off or a dimmed frame.
16. **White lasts longer than LOCK 3.5 allows.** Enemies stay pure white for the whole hitstop (3-6
    ticks, `hero-hit-4x.png`), and the dying moth falls near-white for about 20 ticks (`moth-death-4x.png`).
17. **Static telegraph holds.** Needle-neck's coil holds 18 ticks and the moth's fold 20 ticks with a
    constant rim. A pulse or a 1 px tremble would sell the wind-up. The dive is one rigid pose for 23
    ticks with no stretch.
18. **Wall slide.** The two frames are near-identical and no hand or foot visibly touches the wall
    (`wall-alb.png` T22-T56).
19. **First frame.** At tick 0 of a paused boot the hero is drawn about 22 px low, half in the floor
    (every `*-4x.png` T0). Harmless if a fade covers it; check room entry.
20. **A stray white 2x2 square** drifts near the needle-neck corpse for 60+ ticks (`nn-death-4x.png`
    T150-T212). If it is a drop, it needs art.

## FIX-IN-ANIMATION notes: applied or not

| Clip | Applied | Not applied |
|---|---|---|
| atk1 | chop replaces the rejected thrust, torso commits, far arm z, 3-tick hold | none |
| atk2 | mid-arc smear key, 4-tick hold, far arm z, weight shift | none seen |
| atk3 | six frames, feet not stretched, face clear | recovery in-between (new) |
| dash | pole forward in both hands, distinct rise | afterimage count |
| jump | arm damped, takeoff crouch | running land |
| plunge | two fall poses, both knees forward, hitstop left to combat | hang as overhead wind-up |
| hurt | thrown back, arms keyed | none |
| death | kneel height, both knees, feet pinned | fold and head bow never visible |
| stillness | one pose, feet together | scarf float, visible pulse |
| skill_cast | keyed per the notes | unreachable in play |
| preta-lunge | body holds, then retract | overshoot and hold jitter |
| preta-death | accelerating fall | fine |

## Not verified

- Needle-neck walk skating: `nn-walk2-world.png` shows alternating legs at about 0.85 px per tick, but I
  could not resolve the soles against the floor well enough to rule skating in or out.
- Bone broker hurt and death, and a moth killed by a hit (the moth death here came from `kill-all`).
- Hub and the other two rooms.
- The advisor tool was rate-limited for this run, so this report had no second read.
