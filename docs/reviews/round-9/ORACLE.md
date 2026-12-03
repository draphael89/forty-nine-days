# Round 9: the oracle's report on how Forty-Nine Days feels

Reviewed 2026-12-02 at commit `0cd9f91`. No game code was changed. Nothing is committed.

## How to read this

I have no hands and no ears, and I cannot watch video. Every judgment below carries one of these tags:

| Tag | Meaning |
|---|---|
| **[frames]** | Seen in stepped footage: every 60 Hz tick captured through `window.__game` and read as contact sheets. This is not real-speed viewing. |
| **[measured]** | A number from the running game (state log, frame pixels, offline audio render). |
| **[code]** | Read from the source. |
| **[blind]** | Something I could not perceive (real-speed feel, sound as heard, hands). |

Reference-game numbers are tagged **sourced** (a developer or a named third party said it), **estimated**, or **footage** (counted by frame in third-party 60 fps gameplay uploads, which you approved fetching after the first version of this report). The footage section near the end says which uploads were true 60 fps, and what the counts changed.

Reproduction: every finding names a recipe (R1 to R13) from the last section, which gives the URL query, seed, input script and tick. Recordings were made on the GPU renderer with `tools/rec.mjs` in this folder. Two of them (R1, R2) were replayed through the repo's own `tools/capture.mjs` on the software renderer and matched on tick, hero x, HP, hit count and hurt count, so the scripts replay there.

Frames are in `frames/`, real-speed and slowed clips in `clips/`, my tools in `tools/`.

### What the reference footage changed (added the same day)

Eight reference games were then measured frame by frame. Four things in the first version moved:

1. **Ordinary hits do not freeze in the side-view references.** Dead Cells, Skul, Astral Ascent, Dunjungle and Hollow Knight all show no hit stop on a basic hit. This game freezes 3 ticks on every light hit. Change 5 is now stronger and its numbers are lower.
2. **Withdrawn: "the finisher moves nothing".** In character heights this game's knockback is in line with the references. Section 5.3 and change 4 are corrected.
3. **Revised: where the spike's emphasis goes.** Smash puts its long freeze at the hit, as this game does. What the references add is a victim that flashes during the freeze and a floor that erupts. Change 2 is adjusted.
4. **Withdrawn: "one number per hit".** In the Hades footage every hit makes its own number.

The kill finding, the standing-in-the-air finding and the first-realm contrast finding stand, and the footage supports the first two directly.

---

## 1. The verdict

Forty-Nine Days looks like a finished game and fights like a well-built prototype. The world, the light and the hero's scarf are at the level of its references. The combat has the right verbs and honest frame data, and the vault is a real signature move. But almost all of the game's "weight" is one technique used at one volume: freeze the whole simulation and draw a cyan crescent. Bodies do not stretch, shake or get thrown. Kills are not events. The first realm paints its enemies in the colours of its own lanterns. And in the first realm about four kills in ten drop a coin that flies into the player and burns them, with a warning two pixels wide.

Distance from the references, by my reading of frames: a short step in looks, and a long one in hit feel, mostly because the enemy does not sell the hit. Most of that gap sits in a handful of moments, listed in section 6. Section 8 says what your hands could overturn.

## 2. Cold notes

The complete notes, unedited, are in the appendix at the end of this file (and in [cold-notes.md](cold-notes.md)). They were written in three passes before I read any code, design doc or review. The ten lines that mattered most:

1. The hero is found by the white mask dot and the cyan scarf; the body is a dark hole.
2. First fight: the enemy is tan and orange on a tan and orange room.
3. The hit: the enemy "blinks", it doesn't "take" the hit. (Close crops later showed a real recoil pose; at play size I missed it.)
4. "I did not notice the kill as a kill. I had to read the log to know it died."
5. "I take 6 damage ... Nothing on screen is touching me." Three times in three recordings. (Correction: that was one sample, not three. All three killed the same enemy on the same seed, and its coins are fixed by seed and enemy. Section 5.1 has the real rate.)
6. Deva: "Best the character has looked."
7. Air string: three swings I can tell apart with no labels.
8. Launcher: "the launched enemy is STANDING in the air ... as if on a glass shelf."
9. Spike: "The full stop is there; the downstroke isn't."
10. Vault: "THIS is the character. It uses the pole as a pole."

One cold note was wrong: I wrote that the dash has no after-image. It has one (`frames/12-dash.png`). It is a dark teal dither that I did not see at play size, which is its own finding.

## 3. What a master would notice in the first thirty seconds

Each of these is tied to something that person said or shipped. Sources, with URLs and quotes, are in `research/` beside this file.

1. **The enemy and the room are the same colour.** Louis Denizet (Astral Ascent) said readability "was one of the biggest challenges" and that they tuned it for years. [measured] Outline separation of a needle-neck from Lantern Street is 0.106, with 22% of its outline lost; the lantern moth is 0.08 with 47% lost. In the deva bell tower the same measure is 0.66 to 0.71 with 0% lost. (R12; OKLab difference across each outline pixel, median, and the share under 0.06.)
2. **Every freeze frame is a photograph.** Masahiro Sakurai's eight hit-stop techniques are about what moves during the stop: shake the struck character, sideways on the ground and up-down in the air, fade the shake, keep the attacker moving a little. [code] Here the stop is a full simulation freeze; only the camera and the spark animate. [code] A light hit's shake is 0.18² × 8 px = 0.26 px, which rounds to no shake at all. [frames] `frames/01-first-fight-string.png`, ticks 398 to 407.
3. **The launched enemy stands in the air.** Hideki Kamiya built Devil May Cry's juggle from wanting to "slash enemies and launch them into the air" (my translation, sourced). [frames] Here the airborne needle-neck holds its ground hurt pose, upright, feet down. `frames/05-launcher-juggle.png`, ticks 384 to 418.
4. **"Why did I just take damage?"** Sébastien Bénard: "You need to know why it was your fault." [measured] In the first realm a quarter of dropped coins are false (32 of 126 over four seeds), they home on the hero like true ones, and collecting one costs 6 HP with the same 8-tick freeze as an enemy hit. `frames/07-false-joss-closeup.png`.
5. **The hero finishes every kill standing on the corpse.** [frames] Each swing steps him 8 to 12 px forward, so the death collapse plays under his cloak. `frames/04-kill-closeup.png`, ticks 435 to 452.
6. **The dash whispers.** Supergiant made the dash the centre of Hades. [measured] Here its sound is the quietest action in the kit (dry peak 0.10, against 0.22 for a jump and 0.46 for a light hit), and its trail is dark teal on dark stone. [blind] I have not heard it.
7. **The numbers pile up.** (Weakened by the footage: Hades also gives each hit its own number, lasting about 42 frames. What remains is only that the numbers here are small and sit in front of lanterns.) [frames]

## 4. What is already great

Protect these.

- **The world.** Title, hub, Lantern Street, the bell tower, the Mother of Hunger. [frames] The boss room is the best single image in the game (`frames/14-boss-overview.png`).
- **The scarf.** It is the hero's silhouette, his motion line and his colour identity at once. [frames] `clips/hub-dash-string-dashjump-60fps.mp4`.
- **The vault.** Plant, strike, pole-vault over the target with an after-image. It is the only move where the body itself carries the action. [frames] `frames/10-vault.png` (R3, ticks 371 to 410).
- **Three air swings that read as three moves.** A thrust, a tall crescent and an overhead. [frames] `frames/09-air-string-deva.png` (R6, ticks 96 to 140).
- **The telegraph language.** Magenta is reserved for danger: an outline on the part that will strike, a full magenta dither on the swarm, a growing ring for the singer. It was the one thing I could always read, even in an eleven-enemy crowd. [frames] `frames/17-crowd-preta.png`.
- **Hits interrupt.** A light hit cancels a needle-neck's wind-up and its magenta tell disappears on the same tick. [measured] R1, tick 367.
- **The launcher is forgiving.** Up + attack, hold up, three presses about 9 ticks apart: the whole launcher, juggle, spike and slam worked on my first scripted try. [measured] R2.
- **The string is fluid.** [measured] A press during startup is kept; a landed hit chains from recovery frame 2 to 3; held attack repeats. Round 7 did what it said.
- **The plunge's hang.** Five ticks of hover before the drop is real anticipation. [frames] `frames/11-plunge.png`.
- **The sound grammar.** [code] Impact voices are tiered, the music ducks on a kill, and a dead enemy resolves to a major third. That last one is the best idea in the audio design. [blind]
- **The death scene.** Sparks, "Taken by the dark", six lights, a figure rising from water, Bo saying "One bead." [frames] `frames/20-death-sequence.png`.
- **Corpses stay.** Jan Willem Nijman calls this permanence. Keep it; change how they look (section 7).
- **The harness.** Every number in this report exists because the game is deterministic and scriptable.

## 5. What is dead, weak or muddy

### 5.1 The kill is not a moment, and then the game hurts you for it

**The moment.** R1, ticks 425 to 454. The fourth hit takes a needle-neck from 4 HP to 0.

**What the player gets.** [frames] The same white flash, the same 3-tick stop and the same small "10" as any light hit. The body dims and folds down while the hero's next swing walks him on top of it. 29 ticks later the hero flinches, freezes for 8 ticks and loses 6 HP, with no enemy near.

**Why.**
- [code] A kill adds nothing to the hit. Only an elite's death raises the stop (to 10). The last kill of a room gets a 12-tick stop; every other kill gets the hit's own tier.
- [code] `src/game/combat/joss.js`: coins wait 22 ticks, then fly to the hero from up to 56 px. A false coin does the same. Its only tell is a 6-tick vermilion flicker every 60 ticks on a 2 × 2 px square.
- [code] 1 to 3 coins per kill at 25% each: by arithmetic, about 42% of kills drop at least one false coin. A melee player is always inside 56 px.
- [measured] R14: 80 needle-necks killed next to a hero who then stands still, 20 on each of four seeds. 126 coins arrived, 32 of them false (25%). The hero was hurt 25 times, about one kill in three (some false coins land inside the 54 ticks of invulnerability from the last one), and lost 150 HP in total with no enemy alive.
- [measured] In my crowd fight (R8) coins caused 2 of the hero's 3 damage events. In the fire-build fight (R9) they caused 3 of 4. Bots played both, so treat that ratio as a sign, not a rate.
- [code] The world bible's answer to an affliction is Stillness (hold down). Nothing outside the systems runtime reads its reveal radius, so as far as the code shows it does nothing to coins. I did not test it in play.
- Round 6 recorded false Joss as "drops 1 per room entry". [code] `falseJoss(seed, enemy id, coin index)` is a 25% roll on every coin, and the sweep agrees.

**What a player feels.** The best half second in an action game is the kill. Here it is neutral, then sometimes negative. In the first realm of every run.

Hades cut a Chaos curse with the note that it "decided not to punish you simply for dashing". This rule punishes you simply for killing.

### 5.2 The juggle is a trick the game tolerates

**The moment.** R2, ticks 371 to 473. `frames/05-launcher-juggle.png`, `frames/06-spike-slam-hang.png`, `clips/launcher-juggle-spike-falsejoss-60fps.mp4`.

| What | Value | Tag |
|---|---|---|
| Launch lift | 46 px, about 1.6 hero heights | measured |
| Airborne enemy pose | the ground hurt pose, upright | frames |
| Ticks from launcher contact to slam | 65 | measured |
| Of those, frozen | 29 (45%). Without the crit: about 22 of 58 (38%) | measured; the no-crit figure is derived |
| Stops in order | 7, 3, 10 (a crit), 8, 5 | measured |
| Spike travel | 49 px in 6 frames, no trail | measured, frames |
| Stop at the spike hit / at the floor | 8 / 5 | code |
| What moves during the 8-tick stop at the spike hit | nothing but the spark | code, frames |
| Floor impact | a small splash about as wide as the body, trauma 0.5 (2 px) | frames, code |
| After the slam kills it | the body stands in its hurt pose for 8 ticks, then collapses | frames (`frames/07-false-joss-closeup.png`, ticks 446 to 453) |
| Hero after the spike | hangs 19 ticks, falls, lands: 33 ticks from slam to control | measured |

**Why it reads as tolerated.** The enemy never looks thrown. The pair hovers low. Nearly half the sequence is still frames. The freeze at the spike hit is a still: the victim neither flashes on and off nor shakes. The floor impact is a small splash. [footage] In Smash Ultimate both fighters hold 15 and 17 frames at a meteor smash while the victim flashes white on alternate frames, then it leaves at about one character height per frame. In Guacamelee a slammed body raises a dust cloud about 1.9 character heights wide with 27 frames of vertical-only shake. Then the game holds the hero in the air after his best move. The hang can be escaped with a dash or a double jump from about recovery frame 7 [measured, R2 variants], but nothing invites it.

Round 8 set four targets (lift ≥ 40 px, airtime ≥ 40 ticks, ≥ 4 hits, ≥ 55 HP) and met all four. They measure that the juggle exists. None measures how it reads.

### 5.3 The finisher holds you in it

**The moment.** R1, ticks 388 to 418.

- [measured] Hits one and two each push the needle-neck 10 px (0.36 of the hero's height). The finisher, on a crit, pushed it 21 px (0.75). **Correction:** the first version called this small. [footage] It is not: Dead Cells' first two hits move a zombie about 0.02 of the player's height and its third about 0.25 with a lift; Skul about 0.5; Astral Ascent 0.15 to 0.59; Dunjungle 0.19 to 0.69. Distance is not what the finisher lacks.
- [measured] 9 ticks of wind-up, 5 active, 22 of recovery. On a whiff the recovery cannot be jump-cancelled at all.
- [measured] A dash pressed on the finisher's startup frames 5 to 9 waits up to 10 ticks on a whiff (R11).
- [measured] On a finisher that lands as a crit (R15), a dash pressed on startup frame 6 came out 16 ticks later (267 ms); 10 of those ticks were the freeze. Pressed on frame 8: 14 ticks. On the first active frame: 12. The dash does come out on the first tick after the stop, as round 7 says. A landed finisher that is not a crit would be 3 ticks shorter (derived).
- [measured] A jump pressed during an attack's startup is dropped, not buffered, whether the swing whiffs (R11) or lands (R15: first hit, startup frames 3 and 5; finisher, startup frame 6).
- [measured] A finisher that sweeps several enemies stops once per target: 7 then 10, so 17 of 19 consecutive ticks frozen in one swing (R9, ticks 2728 to 2746).

Bénard described the controls as "responsive as hell" and called the ability to cancel an attack "very important" (the second quote is reported through a translation). The finisher is where this game is furthest from that. [footage] For scale: Dead Cells' third hit has 15 frames of startup against 9 here, so the wind-up is not the problem either. The wait to get out is.

### 5.4 The first realm hides its own fight

[measured] R12. Outline separation (higher is better) and share of outline lost:

| Room | Hero | Enemies |
|---|---|---|
| Lantern Street (preta) | 0.142, 5% lost | needle-neck 0.106, 22%; moth 0.080, 47% |
| Mirage court (preta) | 0.159, 6% | needle-necks 0.117 to 0.138, 13 to 18%; moth 0.363, 0% |
| Mother's Larder (boss) | 0.129, 15% | skull 0.253, 2%; hands 0.106 to 0.179, up to 31% |
| Foundry (naraka hot) | 0.085, 12% | warden 0.243, 6% |
| Ice plain (naraka cold) | 0.181, 17% | penitents 0.522, 0% |
| Bell tower (deva) | 0.374, 3% | singer 0.655, swarm 0.712, 0% |
| Hub | 0.095, 36% | none |

The 0.06 cut-off for "lost" is mine and arbitrary, and each row is one frame: Lantern Street mid-fight at tick 366 of R1, the others at tick 40 to 150 with the hero still at the spawn point. The comparison between rooms is the finding; the third decimal is not.

[frames] In the crowd (`frames/17-crowd-preta.png`) the brightest things on screen are paper lanterns. A lantern moth is the size, hue and brightness of a lantern. Dead needle-necks keep their orange belly glow for at least 45 ticks, so a heap of corpses reads like a group of live enemies (`frames/18-fire-build-chain.png`, ticks 2783 to 2808). The fire boon's explosion is orange too.

### 5.5 Your strongest moment is quieter than a coin

**The moment.** R9, tick 2763. With four fire boons, one light hit kills a burning needle-neck and the explosion kills two more. Three enemies die on one tick.

- [measured] Stop: 3 ticks, the light-hit tier. Eleven sounds are requested on that tick.
- [measured] 39 ticks later a false coin lands: 8-tick stop, hurt flash, knockback.

The punishment got more than twice the emphasis of the build's peak. I only saw a common-tier, four-boon kit. A full build may celebrate more; I could not check.

### 5.6 The boss does not feel hit

[frames] R7. A hit on a hand turns the whole hand solid white; a hit on the head turns a 6,800-pixel skull solid white for two ticks and pale for six (`frames/15-boss-hand-flash.png`, `frames/16-boss-air-string.png`). The part does not recoil, and a hand I had just hit with a finisher began its own attack on the next beat. The numbers are small and appear away from the contact point.

[measured] A pacing bot in god mode landed 90 hits in 50 seconds and removed 393 of 1,800 HP; 16% of that time was frozen. That bot does not dodge, aim or build, so I make no claim about fight length. Round 6 already projected long boss fights; I can neither confirm nor refute it.

### 5.7 Sound, as far as I can measure it

[blind] I heard nothing. [measured] from the event log and dry offline renders (R13):

| Finding | Evidence |
|---|---|
| Swing and impact start on the same tick, so a landed light hit has no "whoosh, then hit" | R1 tick 367: `slash_light` and `hit_flesh` together |
| A crit on a light hit is quieter than a plain light hit, under the game's longest stop | `hit_crit` peak 0.21, `hit_flesh` 0.46 |
| The tiers otherwise step up as they should | light 0.46, heavy 0.53, finisher 0.60 |
| The dash is the quietest action | 0.10 |
| The launcher and the spike have no voices of their own | launcher plays `hit_heavy`; the slam plays `hit_stone` and `land` |
| No sound marks an attack's wind-up | nothing requested during startup |

### 5.8 Merely fine

The run, the jump (variable height, apex hang), coyote and buffer at 6 ticks each, the dash's reach and i-frames, the camera. I found nothing wrong and nothing special. The plunge's 14 ticks of landing recovery cannot be dash-cancelled, the one recovery in the kit that can't; it is a fair cost for a 24-damage hit.

## 6. The changes that would transform combat

Ranked. Starting values are places to begin tuning.

### 1. Make the kill a kill, and stop the coins from punishing it

*Lenses: Bénard (fault), Supergiant (cut punishments for core verbs; "updated visual effects when foes are slain"), Nijman (hit animation, knockback, permanence).*

- **False coins do not home.** True coins fly to you as now. False ones settle and stay, and burn only if you walk within 9 px. Make the tell 3 × 3 px, vermilion for 12 ticks of every 24, with one rising smoke pixel. Greed becomes a choice you can see.
- **A killing blow has its own tier.** Stop = the hit's tier + 3, capped at 10 (light kill 6, finisher kill 10).
- **Throw the body away from the blow.** On death, 40 px over 10 ticks with a 10 px hop (now about 10 px), so it dies beside the hero and not under him. Suppress the forward step on the swing that follows a kill.
- **A burst.** 6 to 10 chips in the enemy's own colours plus one rising light in the realm's "freed" colour, starting on the kill tick. Keep the chime.
- **Several deaths within 6 ticks get one stop of 8 + 2 per extra death, capped at 14, and trauma 0.7.**
- **If the coin burn stays, it is a sting, not a hit:** 2-tick stop, no knockback, no input lock.

How it should feel: you know each kill without looking at a health bar, and you step toward the next enemy by choice.

[footage] Every reference measured makes the kill a different event from the hit:

| Game | What a kill adds over a hit |
|---|---|
| Dead Cells | the body shatters into chunks within 2 frames; blood stays on the wall; an orb pops out 8 to 10 frames later. No extra freeze. |
| Skul | a black disc, a white disc, then a ring, about 3 frames each, larger than the character; armour and a coin fly out and stay |
| Hollow Knight | a 6 to 10 frame freeze (ordinary hits have none), an orange burst, and the corpse thrown 1.6 to 2.4 character heights |
| Guacamelee | a starburst over 2 character heights wide, a shockwave ring, coins; the bones stay about 4 seconds |
| Hades | the slow-down grows from 2 frames to 3 or 4; the body crumbles into rising chunks |
| Astral Ascent | an orb-to-bubble bloom over 24 frames (one instance) |
| Dunjungle | the body dissolves in place into a particle cloud over about 77 frames |
| Forty-Nine Days | nothing; the collapse plays under the hero |

Measure before and after:

| Number | Now | Target |
|---|---|---|
| Times the hero is hurt in 80 kills while standing still (R14) | 25 | 0 |
| Stop on a light kill / on a triple kill | 3 / 3 | 6 / 12 |
| Ticks the hero sprite overlaps the dying body (R1) | about 17 | 0 |
| Corpse distance from the kill point | about 10 px | 35 to 45 px |

### 2. Give the spike a downstroke and pay for it out of the stops

*Lenses: Sakurai ("Stop for Big Moments"; shake up-down in the air), Kamiya, and two games measured from footage: Smash Ultimate's meteor smash and Guacamelee's launches and slams (a launched skeleton tumbles and is never upright; `frames/ref/guacamelee-air.png`).*

- **Cut the stops on the way up.** Launcher 7 → 4. Air hits 3 → 0 or 1. No crit bonus inside a juggle.
- **Keep the freeze at the spike hit, and make it move.** 8 → 6 ticks, with the victim flashing white on alternate ticks and shaking 2 px up and down. (Revised after the footage: Smash holds 15 to 17 frames at the hit, so the hit is the right place for the freeze.)
- **Make the floor erupt.** Slam stop 5 → 3, but vertical-only shake at trauma 0.8 for about 24 ticks, a dust cloud at least 48 px wide (1.7 hero heights; Guacamelee's is 1.9), six debris pixels. If the slam does not kill, the body bounces as now.
- **Show the travel.** Draw the vault's dither ghost on the falling enemy (three ghosts, 2 ticks apart). Slow the spike from 520 to 420 px/s so it has 7 frames.
- **A thrown pose.** [footage] In Guacamelee no airborne enemy stays upright. One new airborne key for each launchable enemy: back arched, limbs trailing, rotated a few degrees more with each pop. When the slam kills, go straight to the collapsed pose; never stand up first.
- **Lift.** 46 → 64 px (launch speed 330 → 390 px/s).
- **Release the hero.** Air-string recovery 19 → 8 ticks after a spike that connected, and give him a 200 px/s downward nudge so he lands about 6 ticks after the body.

How it should feel: up, tap, tap, DOWN, and you are standing next to what you did.

| Number | Now | Target |
|---|---|---|
| Frozen share of the juggle (R2, launcher contact to slam) | 45% | ≤ 25% |
| Frames of downward travel with a trail | 6, none | 7, three ghosts |
| What moves during the stop at the spike hit | nothing | the victim: flash on alternate ticks, 2 px shake |
| Floor impact: dust width / shake | about a body wide / 2 px for a few ticks | ≥ 48 px / up to 5 px, vertical, about 24 ticks |
| Ticks from slam to hero control | 33 | ≤ 14 |

### 3. Let the fight win the frame in the first realm

*Lenses: Denizet and Magnat (readability over years), Supergiant ("easier to parse without compromising the oomph"), Thomas Vasseur (favour animation and read over detail).*

- **Dim the stage while enemies live.** Darken and desaturate the back layer in the play band by about 20% lightness and ease it back on room clear. The lanterns in the upper band drop about 30%.
- **A rim for enemies.** One pixel, pale bone, on the side facing the hero. Not magenta (danger) and not cyan (the hero).
- **Move the moth off the lantern hue.** A cold white or sick green glow.
- **Corpses go dark within 10 ticks.** No belly glow on the dead.
- **Fire effects in this realm shift toward white-gold cores** so an explosion is not the wall's colour.

How it should feel: the room is a stage that lowers its lights when the fight starts. You find every enemy without hunting, and the lanterns go back to being scenery.

| Number (R12) | Now | Target |
|---|---|---|
| Needle-neck outline separation / lost | 0.106 / 22% | ≥ 0.20 / ≤ 10% |
| Lantern moth | 0.080 / 47% | ≥ 0.25 / ≤ 10% |
| Hero in the hub | 0.095 / 36% | ≥ 0.15 / ≤ 15% |

### 4. Let me out of the finisher

*Lenses: Bénard (cancel), Supergiant (input buffering fixes across Early Access).*

- (Withdrawn after the footage: a longer knockback. At 0.75 hero heights it already matches or beats the references.)
- Recovery after a hit that landed 22 → 14. Leave the whiff at 22.
- Dash cancels every startup frame of the finisher at once. Pressed after contact, it comes out on the first tick after the stop.
- A jump pressed during any startup is buffered like an attack press.
- One stop per swing, the largest, however many targets it hits.

How it should feel: the third swing is a commitment you chose, not a room you are locked in. The moment you decide to go, you go.

| Number | Now | Target |
|---|---|---|
| Dash pressed on finisher startup frame 6: whiff (R11) / landed crit (R15) | up to 10 / 16 ticks | ≤ 2 / ≤ 2 |
| Dash pressed on the contact tick of a landed finisher | 12 ticks | ≤ 6 |
| Jump pressed in startup | dropped | kept |
| Frozen ticks in one three-target finisher (R9) | 17 | ≤ 8 |

### 5. Make the stop alive, and make the crit a slow-down

*Lenses: Sakurai's eight techniques; Bénard and Steve Filby: "The critical hits freeze the game for one frame", then a slow-down (sourced; the two articles disagree on which of them said it).*

- **Light hits stop 0 or 1 tick, not 3.** [footage] None of the five side-view references freezes on a basic hit (table in the footage section). They sell it on the body: a 4 to 6 frame colour flash, a recoil pose, blood or sparks.
- Lengthen the struck enemy's solid flash from 2 ticks to 4 (Skul 4 to 5, Dunjungle 4, Dead Cells 5 to 6 in red and orange).
- During any stop of 4 ticks or more: the struck body jitters ± 2 px, sideways on the ground and up-down in the air, fading to 0; the attacker creeps 1 px every 2 ticks.
- Crit: 3-tick stop, then 8 ticks at half speed, in place of the 10-tick freeze.
- Give `hit_crit` a body at least as loud as `hit_heavy` (dry peak 0.53; it is 0.21 now), with its bright top kept.
- Fire the swing sound on startup frame 1, so a landed hit is two sounds 5 ticks apart.
- Centre the big hit spark on the target, 6 to 10 px further out. On the finisher it sits on the hero's own mask and chest and hides his contact pose (`frames/22-finisher-spark-on-hero.png`, ticks 398 to 402; found by the second eye, confirmed by me).
- Light-hit trauma 0.18 → 0.36, which is 1 px. Or accept that lights do not shake and delete the number.

How it should feel: a stop is the blow still happening, not the game waiting. A crit is a breath of slow motion you could pick out with your eyes shut.

| Number | Now | Target |
|---|---|---|
| Frozen share of the eleven-enemy fight (R8) | 17.7% | ≤ 6% |
| Stop on a light hit | 3 ticks | 0 or 1 |
| Pixels the struck body moves during a 7-tick stop | 0 | 2, fading |
| `hit_crit` dry peak | 0.21 | ≥ 0.53 |

### 6. Bosses: hit a place, not a silhouette

*Lenses: Supergiant ("updated on-hit visual effects (they are cleaner and now have directionality)"; separate feedback for armoured foes), Sakurai (a hit mark matters most when the camera is pulled back).*

Flash only a 24 px disc at the contact point. Jerk the struck part 6 px back for 6 ticks. Put the number at the contact point.

How it should feel: you are chipping at a specific hand or jaw and it flinches from you, in place of a house blinking.

Target: the white-flash area on a head hit falls from about 6,800 px to under 500.

### 7. One more run: let the second death be fast

[measured] R10. From the killing blow to control in the hub: 404 ticks (6.7 s). Mashing jump, attack, interact and dash through it changed nothing. Hub to control in the next fight: 751 ticks walking (12.5 s) or 488 dash-jumping (8.1 s), of which the dive is 197 ticks that mashing jump did not shorten. Total 15 to 19 seconds.

Two lenses disagree here and I take both, in order. Greg Kasavin: "We focused a lot on that moment of death, and sequencing the events that followed." The first death of a session should play in full. Bruno Bombardi's store page for Dunjungle: "Quick game loop. Permadeath. Easy to start over." From the second death on, let a held button end the death scene after one second and the dive after half a second, and put a lamp that starts the dive within 100 px of where the hero wakes. How it should feel: the first death is a ceremony. Every death after it is a blink and a shrug, and you are swinging again before the annoyance arrives.

Target: 6 seconds from the second death to a fight.

## 7. What to remove

1. **The homing of false coins.** (Change 1.)
2. **The 10-tick crit freeze.** (Change 5.)
3. **A stop per target on one swing.** (Change 4.)
4. **Crescents that outlive the swing.** [frames] They float for 6 to 8 ticks after the active frames and overlap the next wind-up (`frames/01-first-fight-string.png`, ticks 386 to 390). End them 2 ticks after the last active frame.
5. (Withdrawn after the footage: "one number per hit". Hades shows a number per hit too.)
6. **Whole-part white flashes on bosses.** (Change 6.)
7. **The belly glow on corpses.** (Change 3.)
8. **The forward step on the swing after a kill.** (Change 1.)
9. **The upright death after a slam.** (Change 2.)
10. **The 8-tick freeze for a 6-damage coin.** A coin now stops the game longer than your finisher does.

What I would not remove: the light shafts. They cross the fight plane and I expected them to hurt. In the frames they are how I find the hero in Lantern Street.

## 8. What only you can settle: ten minutes

Use `?seed=7&save=0` so we are looking at the same room.

| # | Minutes | Do this | Attend to | An answer that changes my ranking |
|---|---|---|---|---|
| 1 | 2 | Sound off. Lantern Street. Kill three needle-necks with plain strings and stand still after each. | Did you know each kill without the health bar? Did anything hurt you that you can't name? | If you step clear of coins without thinking and never get burned, the coin half of change 1 drops to a footnote. |
| 2 | 2 | Sound on, look away from the screen. Hit, hit, finisher, repeat until a crit and a kill. | Can you name light, finisher, crit and kill by ear? | If the crit sounds bigger than a light hit, my crit-sound finding is an artefact of dry renders. Delete it. |
| 3 | 2 | Ten launcher loops: up + attack, hold up, three presses. Then ten more, dashing out the moment the spike lands. | Do the stops feel like impact or like lag? Do you feel held after the spike? | If the stops feel punchy at real speed, halve my cuts and change 2 falls below change 3. If the hang feels like an earned pose, keep it. |
| 4 | 1 | Twenty dashes through enemies in Lantern Street, then twenty in the bell tower (`?scene=room&day=40&option=0&seed=7&save=0`). | Can you see your own trail? Can you hear the dash under a fight? | If the dash is clear in both rooms, drop finding 6 in section 3. |
| 5 | 2 | Land the finisher ten times while a second enemy is winding up. | Count the times you wanted out and didn't get out. | Zero: change 4 keeps only the knockback. Three or more: change 4 moves above change 3. |
| 6 | 1 | Die on purpose, twice. Stopwatch from the killing blow to your first swing. | The second where you reached for a button. | If you never reached, change 7 can wait. |

## 9. The one thing

**The half second after the killing blow.** Throw the body clear, give the kill its own stop and burst, and stop false coins from flying into the player. It touches every fight in the game, it turns the most common event in a run from neutral-or-negative into a reward, and it is small: one tier in the hitstop table, one push on death, one burst, and one `if` in `joss.js`.

## 10. What I could not check

- **Real speed, hands and ears.** Everything is stepped frames and logs. All sound findings come from request logs and dry offline renders through `tools/fixtures/audio-test.html`.
- **Reference footage, what is still missing.** Eight games are now measured (see the footage section). Not found in the footage examined: a Dead Cells crit, stomp or roll-cancel; a Skul swap; an Astral Ascent dash; a Hollow Knight pogo; a Smash meteor that ends on a floor; a Hades death and a third sword hit. Devil May Cry and Muramasa were not fetched (3D, and no native 60 fps footage found). Astral Ascent and Hollow Knight were captured at 30 fps or less, and the Guacamelee upload has a mixed cadence, so their counts carry ±2 to ±4 frames.
- **The pogo.** Two plunges onto a needle-neck landed without a bounce (R4 and a second try from higher). [code] says a direct hit before the floor bounces. Not verified.
- **Masks beyond the Ox, and the swap strike.** The hero starts with one mask; `skill2` did nothing. I saw Gore once and it missed. Park Sang-woo said of Skul's weak spots, "we hope skills and swap will solve this" (translated). I could not hold this game to that.
- **The other two weapons, elites, bosses two to four, the Knot, any boss phase change.**
- **A real late build.** Four common fire boons only.
- **The launched pose and spike on other enemies.** One needle-neck.
- **How it looks on your GPU and screen.** Contrast numbers are from the software renderer at 640 × 360.
- **Frame pacing and hitches.**
- **Research gaps.** No transcript of Bénard's GDC 2019 talk or Sakurai's two hit-stop videos (I used write-ups). Steve Swink's 100 ms and 240 ms thresholds reached me only through secondary sources, so I did not lean on them. No developer statement anywhere on how a launched enemy should look; that part of the air-game lens is my inference from what those games do.
- **Whether round 6's fixes are on `main`.** The digest of `STATUS.md` says some sit on a parked branch.

---

## Measured from reference footage

Counted frame by frame in third-party gameplay uploads, by five background readers working to one written method (`research/ref-METHOD.md`). I opened strips from every batch and confirmed the claims I lean on: the Dead Cells kill and reaction, both Skul strips, the Hades hit, the Hollow Knight and Dunjungle kills, the Smash hold and the Guacamelee airborne pose. Per-game notes with every frame index are in `research/ref-<game>.md`; strips are in `frames/ref/`.

**Do not publish `frames/ref/`.** It holds crops of other studios' games from other people's uploads. A local ignore file keeps it out of git. The video itself is outside the repo, in `~/dev docs/Forty-Nine Days refs/` (549 MB).

| Game (upload checked for true 60 fps) | Basic hit: freeze | Enemy flash | Push, in character heights | Dodge or dash | Character height, share of frame |
|---|---|---|---|---|---|
| Dead Cells (true 60) | none on hits 1 and 2; about 3 frames on hit 3 against zombies | red to orange, 5 to 6 frames, with a 9-frame recoil pose | 0.02; hit 3: 0.25 plus a 0.25 lift | roll 20 to 21 frames, 1.2 to 1.45 heights (2 instances) | 15% |
| Skul (true 60) | none | flat white cut-out, 4 to 5 frames | about 0.5 | dash 25 to 26 frames to the next action, 3.1 to 3.2 heights | 8.3% |
| Astral Ascent (30 fps inside a 60 fps file, ±2) | none | white, 2 to 4 frames | 0.15 to 0.59 | not found | about 13% |
| Dunjungle (true 60; shake switched off by the uploader) | none | solid grey-white, 4 frames | 0.19 to 0.69 | roll 24 frames, about 2 heights (1 instance) | 14% |
| Hollow Knight (30 fps or less, ±2 to ±4) | none | white flash, 4 frames, with an orange spray | enemy ≥ 0.7; the Knight recoils 0.4 | not measured | 11% |
| Hades (true 60; isometric) | a 2-frame slow-down, not a freeze | whole body flat red, 1 frame | 0.12 (1 instance) | dash 13 frames at most, about 2.5 heights | not comparable |
| Forty-Nine Days [measured] | 3-tick full freeze; 7 on the finisher; 10 on a crit | white 2 ticks, pale 6 | 0.36; finisher 0.75 | dash 10 ticks, 2.6 heights | 7.8% |

Other counts:

| What | Footage | Here |
|---|---|---|
| Startup of a basic swing | Dead Cells 5 to 6 frames (hit 3: 15); Dunjungle 7; Hollow Knight 2 to 4; Skul contact on the first attack frame | 5, 6, 9 ticks |
| Freeze when the PLAYER is hurt | Hollow Knight 18 and 22 frames | 8 ticks |
| Enemy warning before an attack | Astral Ascent: a red "!!" 38 frames before the attack is dangerous (one instance) | not compared |
| Meteor smash hold (Smash Ultimate, true 60) | 15 and 17 frames, both fighters held, victim flashing on alternate frames; two more at 12 and 22 came with finisher camera effects | spike: 8-tick still |
| Launched enemy (Guacamelee) | tumbles; lifted about 1 to 1.1 character heights; airborne 26 frames or more | upright; 1.6 heights; about 60 ticks with the juggle |
| Slam (Guacamelee) | no freeze; dust about 1.9 heights wide; 27 frames of vertical shake up to 14 px at 1080p | 5-tick freeze; small splash; 2 px |
| Room clear to reward (Hades) | 55 to 57 frames in four rooms | not measured |
| Damage number lifetime (Hades) | about 42 frames, one number per hit | about 30 ticks, one per hit |

What I take from it:

- **The freeze is this game's house style, and none of its side-view relatives uses it on ordinary hits.** They put the weight in the enemy's body and save any freeze for a kill, a third hit, a slam or the player being hurt. That is the strongest new fact in this report.
- **The hero is the smallest character of the lot** as a share of the frame, with Skul close behind. Skul compensates with a slash and a kill disc larger than the character. Here the effects are large too, but the largest sits on the hero's own face.
- **Every one of them marks the kill.** The table is under change 1.
- **This game's dash is the fastest measured.** Its reach and speed are not the problem; how it looks and sounds is (section 3, item 6).

Limits: one upload per game; one or two rooms each; players I did not choose; "true 60" means few duplicate frames, not that the game ran without drops. Counts marked ± are coarse.

## Whose eyes, corrected

You asked me to check the names.

| Game | Correction or confirmation | Source tag |
|---|---|---|
| Dead Cells | Bénard: "lead dev and game-designer" (confirmed). Vasseur did art direction, characters, monsters, animation and effects, and was the only artist for a year. Steve Filby (producer) is the third voice on weapon feel. | sourced |
| Skul | Park Sang-woo is CEO and director. The team came out of a game club, PIMM, at Chonnam National University. | sourced, translated |
| Astral Ascent | Denizet and Magnat: both roles confirmed (Magnat secondhand). | sourced |
| Dunjungle | Bruno Bombardi, solo, Unity and Aseprite, published by Astrolabe Games. | sourced |
| Hades | Roles confirmed. Add Eduardo Gorinstein, combat designer for most enemies and bosses. I found nothing on feel from Simon, Barnett or Ngo. | sourced |
| The air game | Kamiya (the juggle), Sakurai (the meteor and hit lag), DrinkBox (Guacamelee's uppercut and slam), Vanillaware (Muramasa's up + attack), Yacht Club (the down-thrust). | partly sourced; see section 10 |

No studio has published frame counts for these games that I could find. The only developer-stated timing is Dead Cells' crit (one frame of freeze, then a slow-down). The footage section below replaces some of the repo's estimates with counts.

## Where the lenses disagree, and whose side I take

- **Sakurai against Bénard on the stop.** Sakurai scales the stop with damage and animates it; Dead Cells freezes one frame and slows down. For strings and crits I side with Bénard: this game's pleasure is flow. [footage] So do all five side-view references, none of which freezes on a basic hit. For the three true big moments (the slam, a finisher kill, a boss phase) I side with Sakurai, with his techniques and not only his durations.
- **Nijman against Supergiant on quantity.** Nijman adds; Supergiant's patch 040 subtracts. The stage here is already at Nijman's density. The fight layer needs Supergiant's edit.
- **Kasavin against Bombardi on death.** Both, in order: the first death plays in full, later ones in six seconds.

## Earlier rounds

From my own reading of rounds 7 and 8 and a digest of round 6 and `docs/research/gameplay-feel.md` (`research/oracle-prior-reviews-digest.md`). I read these only after everything above was measured.

**Agree.**
- Round 6, fresh observer: the moth is camouflaged. Still true by measurement (47% of its outline lost).
- Round 6, combat: the struck enemy is a solid white silhouette. Still true, and worst on the boss, as round 6's boss review said.
- Round 6: Craving is never explained; the death scene has no prompt and runs about 6 seconds (I measured 6.7 and found no skip).
- Round 6, audio: "measured, never listened to". Still true, me included.
- Round 7: every attack press is kept and strings chain as claimed.

**Disagree.**
- "Needle-necks die well" (round 6). The collapse is drawn; in play the hero stands on it and I did not register kills.
- (Withdrawn: I first disputed round 6's "the pole finisher reads well (smear, spark, knock, lift)" on the knock distance. The footage shows the distance is in line with the references.)
- "Every press answers at once" (round 7's aim). True for attack. Not for a jump in startup, and not for a dash in the finisher's later startup.
- Round 8's targets. All met, and the juggle still reads as tolerated.
- The research doc's hitstop table (3 frames on a light hit) is not what the side-view references do: in footage they do not freeze on a basic hit at all. It was also adopted as durations only. Its Street Fighter source is a game where the struck body shakes during the stop.

**Missed.**
- False coins as the player meets them: homing, a 2 px tell, and more hero damage events than the enemies caused in two of my fights.
- The share of combat spent frozen (21% of a ground exchange, 45% of a juggle, 18% of a crowd).
- That a stop here is a still image.
- The standing airborne pose, the unseen spike travel, the smaller stop at the floor, the upright death after a slam, the hang.
- A triple kill gets a 3-tick stop.
- The crit's sound is the quietest impact; swing and impact share a tick; the dash is the quietest action.
- Corpses glow like the living; the hero's step carries him onto each corpse.
- A measured comparison of realms: deva's enemies separate five to seven times better than preta's.

## A second eye

I sent two labelled, slowed clips (`clips/slow-launcher-spike.mp4`, `clips/slow-ground-kill.mp4`) to an outside model (Gemini 4 Neon, the `look` role) with a neutral brief that held none of my conclusions. The trigger was "judged by eye". It sampled every fourth tick and could not open the strips, so it is a second reading of half the same frames, not a real-speed view. Its full answer, the brief, and my check of each remark are in [second-eye.md](second-eye.md).

- **It agrees, independently, on the three main moments.** It counts the enemy as "standing or crouching on an invisible floor" in 12 of the 13 airborne frames it saw. It says the spike has one visible travel frame and no trail, and that the air hit is drawn far bigger than the floor impact when it should be the reverse. It says the kill is indistinguishable from a light hit and that the hero "lunges directly over the corpse".
- **It added one thing I had missed, which I confirmed:** the big starburst on the finisher is centred on the hero's mask and chest, not on the enemy (`frames/01-first-fight-string.png`, ticks 398 to 402). It hides the hero's contact pose on his heaviest hit. Move it 6 to 10 px onto the target.
- **Three of its remarks are wrong, all from the frames it could not see.** The kill does flash white (ticks 425 to 426). The floor burst starts on the slam tick, 440, not four ticks late. The magenta ring at ticks 371 to 375 is the enemy's own tell, not a launcher charge on the hero.

---

## Reproduce

Run from the repo root. `Q1 = scene=dive&seed=7&save=0&mute=1` (URL seed 7; run seed 1002702602; the dive lands in `lantern_street`, day 2). Ticks are `info().tick`. Any recipe with a script replays through the repo's tool:

```bash
node tools/capture.mjs --query "<query>" --script "<script>,strip:12:2:label" --views final --scale 2
```

| # | Query | Script | Key ticks |
|---|---|---|---|
| R1 first fight | Q1 | `frames/inputs-fight1.txt` | 367 hit; 398 finisher crit; 425 kill; 454 false coin |
| R2 launcher | Q1 | `wait:200,+right,wait:168,-right,wait:2,+up,tap:attack,wait:16,tap:attack,wait:9,tap:attack,wait:9,tap:attack,wait:60,-up,wait:60` | 376 launch; 392, 404, 426 air hits; 434 to 440 spike travel; 440 slam and death; 488 false coin. Hang variants: replace the tail with `wait:33,-up,tap:dash,wait:50` (or `tap:jump`, `tap:attack`) |
| R3 vault, air vault, Gore | Q1 | `frames/inputs-specials.txt` | 371 vault; 437 air vault; 508 Gore |
| R4 plunge | Q1 | `frames/inputs-plunge.txt` | 388 plunge; 400 landing |
| R5 hub movement | `scene=hub&seed=7&save=0&mute=1` | `frames/inputs-hub2.txt` | 209 dash; 270 string; 354 dash-jump |
| R6 deva air string | `scene=room&day=40&option=0&seed=7&save=0&mute=1` | `frames/inputs-late1.txt` | 96 to 140; kill at 199 |
| R7 boss | `scene=room&day=16&option=0&seed=7&save=0&mute=1&god=1` | `frames/inputs-boss2.txt` | 162 hand hit; 227 launcher; 318 head hit |
| R8 crowd | `scene=dive&seed=7&save=0&mute=1&nohud=1` | `frames/inputs-crowd.txt` (adds 4 needle-necks, 3 moths and 1 broker by cheat to the room's own 3) | 300 to 960 |
| R9 fire build | same as R8 | the command below the table. Shortcut: the kit is built with `cheat('day')`, `kill-all` and `warp`; the boons are picked through the real cards. Not replayable through `capture.mjs` alone. | 2728 to 2746 double stop; 2763 triple kill; 2802 false coin |
| R10 death loop | Q1 | `node docs/reviews/round-9/tools/ev.mjs --query "Q1" --js "$(cat docs/reviews/round-9/tools/loop3.js)"` | prints the tick counts |
| R11 cancel sweep | `scene=hub&seed=7&save=0&mute=1` | same, with `tools/cancel2.js` | prints press-to-response ticks per move and delay |
| R12 contrast | six rooms with `&nohud=1`, software renderer | `node tools/capture.mjs --query "<room>&nohud=1" --script "wait:80,shot:a" --views final,layer`, then `python3 docs/reviews/round-9/tools/contrast.py <dir> <name>:a` | Lantern Street was captured at tick 366 of R1 |
| R13 sound | none | `node docs/reviews/round-9/tools/aud.mjs "$PWD"` | dry peak, RMS and length per sound |
| R14 coin sweep | `scene=room&room=lantern_street&seed=7&save=0` (the script then loads seeds 7, 11, 23, 101) | as R10, with `tools/coins.js`. Shortcut: enemies are spawned and killed by cheat; the coins and the burns are the game's own. | prints kills, coins, false coins, hurts and HP per seed |
| R15 dash and jump inside landed swings | Q1 | `frames/inputs-finisher-dash-f6.txt` (dash on finisher startup frame 6) and `frames/inputs-jump-in-startup.txt` (jump on the first hit's startup frame 3). Other frames: move the press. | dash pressed 393, out 409; jump pressed 364, never out |

R9, in full:

```bash
node docs/reviews/round-9/tools/rec.mjs --gpu metal --bots docs/reviews/round-9/tools/allbots.js \
  --query "scene=dive&seed=7&save=0&mute=1&nohud=1" --out /tmp/fire \
  --script "wait:200,eval:__rec.setupKit(5),wait:30,eval:__game.cheat('kill-all'),wait:10,eval:__game.cheat(...'spawn|needle_neck|3'.split('|').map(v=>isNaN(v)?v:+v)),wait:20,bot:fire:520"
```

---

## Appendix: cold notes, complete and unedited

Written while looking, before reading any code, design doc or review. Headings below are demoted one level; nothing else is changed.

Method: I cannot watch video or hear. "Footage" here = every 60 Hz tick captured as a frame through
`window.__game`, read as contact sheets (every tick or every 2nd tick). Inputs were scripted or played
by a simple in-page bot that only reads positions and states. So everything below is "seen in stepped
frames", not felt.

### Title and hub (scene=title, scene=hub, seed 7)
- Title is a real painting. Wheel, moon, lamps, water. I'd stop and look. Confident.
- Hub: same. Warm lamps on the right, cold stone on the left. The place has a mood before anything moves.
- The hero is very small and very dark. Navy-black cloak on navy-grey stone. I find him by two things only:
  the white mask dot and the cyan scarf. The body itself is a hole. Legs in the run are dark on dark;
  I read the run from the scarf streaming, not from the legs.
- Scarf is the best thing on the character. It trails, it whips on the skid. It's the "ribbon".
- Run starts instantly at 23 px/s on the first tick and is at 140 a few ticks later. Stop has a 3-tick skid
  with a little dust puff. Feels (looks) tight.
- A 1-tick jump tap is a tiny hop, 17 ticks in the air. So jump height is variable. Good.
- Dash: 432 px/s for ~9 ticks, covers ~65 px, then drops straight back to run speed. In the crops I see
  no after-image, no stretch, no streak that I can pick out. Need a closer look. First worry: the dash does
  not LOOK like the best button.
- Dash into jump carries speed (354 px/s in the air, bleeding slowly). That's a real move. 
- Ground string in empty air: c1 press->arc 5 ticks, c2 the same, c3 has a 9-tick raised wind-up and a big
  overhead arc. The first two swings: I cannot see a wind-up pose at all at this size; the body barely
  changes, then a thin crescent appears out at the tip, far from the body. The crescents are the attack.
  The body is not.
- After c3 there are ~22 ticks of recovery where he just stands back up. Long. In empty air that reads as
  the string "ending with a sigh".

### First fight (scene=dive, seed 7 -> lantern_street, day 2), bot mashes the ground string
- Room is gorgeous. Skull shelves, paper lanterns, light shafts, wet stone floor.
- FIRST PROBLEM, immediately: the enemy (long-necked thing with a glowing orange belly) is tan/orange on
  a tan/orange room. Its belly glow is the same orange as the lanterns and the skulls behind it. The hero
  is the only cold thing on screen so I can find him; the enemy I find by the white flash when I hit it.
- There is a small magenta outline (a loop/ring) near the enemy's head before it attacks. I think it is a
  telegraph. It's the only magenta on screen so it does read. But it's small, and I don't know what it
  promises (a bite? where?).
- Hit: the whole enemy turns solid white for ~2 ticks, a white number "10" pops above it. Light hits freeze
  for 2-3 ticks. The enemy does not seem to move when hit. Same place, same pose after the flash, as far
  as I can tell at this size. It "blinks", it doesn't "take" the hit.
- c3 crit: 10 ticks of freeze, a cyan starburst at contact, pink boxed "35". This one I notice. During
  the freeze the frame is almost a still photograph, nothing in it moves except the starburst growing.
  Long. Maybe too long for how often c3 lands? Don't know yet.
- Damage numbers hang for a long time (the first "10" is still up ~30 ticks later) and stack in a column
  above the enemy. They're small and white, and float in front of lanterns.
- The slash crescents stay in the world after the swing is over. The c2 crescent is still floating above
  the enemy while c3 is winding up. Reads as litter, a bit. Pretty though.
- THE KILL: the enemy died to a c1 (4 hp left). Same white flash, same 2 tick stop as any light hit, then
  it sort of sinks into a dark crouched shape and stays as a lump while my hero keeps swinging through it
  (c1 -> c2 whiffed over the corpse). No pop, no burst, no drop that I can see. I did not notice the kill
  as a kill. I had to read the log to know it died at tick 425.
- Then the moth dived and hit me from above (tick 454): 8 tick freeze, a pale outline on the hero, -6 hp.
  I didn't see the moth coming in the crop at all.
- The bot then lost track and hopped in place for 10 seconds under a moth it could not reach. (Bot
  problem, but also: a ground player has no answer to the moth except waiting for the dive?)

### Late fight (scene=room&day=40&option=0, seed 7 -> bell_tower, deva realm), bot uses jumps + air swings
- Completely different palette: lavender, gold, pink sky. Here the dark hero reads perfectly. Best the
  character has looked. So the hero design is fine; the first realm's palette is what eats the fight.
- The swarm enemy turns solid magenta dither while winding up. Whole-body telegraph. Reads at a glance.
- The singer's attack is a huge thin magenta ring that grows across half the screen. Clear, elegant.
- AIR STRING. This is the good stuff. Three swings, three different poses and three different arcs:
  a down-forward thrust, a tall vertical crescent, an overhead with a starburst. The hero hangs in the
  air for the whole string (y barely moves for ~30 ticks). It looks like a deliberate "air stall".
  I can tell the swings apart with no labels. 
- Third air swing: 7 tick stop, cyan starburst, enemy white. It's a punctuation mark. But what did it
  DO to the enemy? The swarm stays exactly where it was. If this is the "spike", nothing went down.
  (Maybe swarms don't get spiked. Have to test on a ground enemy.)
- After the third swing the hero hangs in recovery for a long time (about 14 ticks floating, doing
  nothing) before he drops. Looks like the game holding him by the collar.
- Swarm death: it comes apart into flowers that fall under gravity and bounce off the platform edge.
  That is a death. Better than the first-realm enemy's.
- Numbers: "10" "10" "16" in little dark boxes, stacked sideways. Small. On the pastel sky they read;
  in the lantern room they didn't.
- The slash crescents all share one look (thick cyan-white crescent, dithered inner edge) and they linger
  and drift after the weapon has stopped. One brush for every hit.

### Boss (scene=room&day=16&option=0 -> mothers_larder, "Mother of Hunger")
- Jaw on the floor. A skull the size of a house on a neck, hands coming out of the shelving, a belly dome
  glowing behind. This is the best single image in the game so far.
- And the hero is a 12 px smudge at the bottom of it. I lose him against the shelf of skulls bottom-left.
- The boss is brown/orange on brown/orange. Its hands are the same colour as the shelves they come out
  of. Magenta outline on the skull jaw and on a hand before they strike: that reads. The un-telegraphed
  parts of the boss don't separate from the room.
- My bot never touched the boss (it didn't know where to hit). I don't know yet what part is hittable.
  A new player wouldn't either: nothing on the boss says "hit me here". (Check: is there a tell?)
- Took 5 hits. The stops on being hit are long (the log says 20 ticks on one). Didn't see them yet.

### Second pass at the same footage, closer crops (still before reading anything)
- First-realm enemy up close (ticks 365-376 of the first fight): it DOES react. Two ticks solid white, two
  ticks washed pale, then a lean-back pose with arms thrown out, and it slides a few pixels away. The hit
  also cancels its wind-up (the magenta ring on its head disappears). So the reaction exists. I missed it
  at normal size because white flash -> pale -> pose all happen on a brown thing in a brown room, and
  the pose change is small. I corrected nothing above; that first read is what a player gets.
- The kill up close (ticks 423-452): flash, pale, then the body dims and folds down behind the hero, who
  has stepped forward on top of it (each swing walks him ~5-9 px forward). The corpse fades under his
  cloak. The hero literally stands on the death animation.
- Tick 454: I take 6 damage, 8 tick freeze, orange outline on the hero. The moth is 200 px away up in
  the rafters. Nothing on screen is touching me. I do not know what hit me. (Find out.)
- Boss with a bot that just paces and swings (god mode): hands and head are both hittable. When a hand
  is hit the WHOLE hand goes solid white; when the head is hit the whole house-sized skull goes solid
  white, then pale. On something that big it's a camera flash. Numbers are tiny white "6" "11" "16"
  drifting somewhere off to the side of the hit.
- Hitting the boss does not seem to do anything to it. The hand keeps doing what it was doing; right
  after my finisher lands on a hand, the same hand gets its magenta outline and starts its attack.
- 90 hits in 50 seconds took 393 of its 1800 hp. 471 of those 3000 ticks were freeze frames. At that
  rate the first boss is about a four-minute fight of this, with no boons. Feels like chopping a tree.
- The launcher (up+attack) on the boss hand: 8 tick stop, starburst, then I rise and can swing three
  times in the air against the hand/head. The air string against the boss reads fine, hero is lit by
  his own little light bubble there. Nice touch: the hero carries a light.

### Things I expected to see and did not, anywhere
- Any stretch, smear or after-image on the hero's own body. All motion emphasis is the crescent FX and
  the scarf.
- Any difference in the freeze frame between "big hit" and "kill". Kills on small enemies are just hits.
- The enemy being knocked anywhere by the finisher. c3 looks like the heaviest thing the hero does
  (long wind-up, biggest arc, 7-10 tick stop) and the target stays put.
- Blood, chips, sparks that are proportional to the hit. There is a small spark and a few motes.
- Anything celebrating a room clear. (Bot never cleared one; check.)

### Third pass: the moves the last two rounds built, hand-scripted on one first-realm enemy
(scene=dive seed 7, walk up to the first needle-neck, then the inputs. Still nothing read.)

- LAUNCHER (up+attack): 5 ticks to contact, 7 tick stop, a big cyan starburst low at the feet, "12".
  Then the enemy lifts about 40 px (a body and a half) and I rise beside it because I'm holding up.
  We both hang there. It works first time with sloppy timing, which is right.
- But the launched enemy is STANDING in the air. Same lean-back arms-out pose as a ground hit, upright,
  feet down, as if on a glass shelf. It doesn't tumble, flail, or go limp. That is the single biggest
  reason the juggle reads as "the game tolerating a trick" rather than "I threw it".
- And the launch is low and slow-looking. 40 px up. No streak under it, nothing that says "up".
- Air 1 / air 2 / air 3 on it: three distinct swings again; air 2 was a crit (10 tick stop).
  Three hits = stop 3 + 10 + 8 ticks. In a 50 tick juggle, 21 ticks are freeze. It's a lot of stopping
  for something that should feel airy.
- THE SPIKE: third swing, 8 tick stop + starburst, then the enemy is on the floor two ticks later.
  Two ticks. I never see it travel. There's a white pop where it lands, a "12", a 5 tick stop, and it's
  dead. As a sentence: "...and then it was on the floor." The full stop is there; the downstroke isn't.
- After the spike I hang in the air for 18 ticks doing nothing, then drop, then a 10 tick landing.
  About half a second with my hands tied after my best moment.
- VAULT (right click on the ground, 1 ember): the hero plants the pole in the enemy and pole-vaults
  over it, up and across, with a dithered cyan after-image behind him. THIS is the character. It uses
  the pole as a pole. It has an after-image (so the game can draw one). Most "designed" move I've seen.
- Air vault / flip kick in empty air: a small hop with the same trail. Fine.
- skill1 with the ox mask ("gore"): a low forward charge. I'd never guess "ox" from it. No horn, no
  mask flash, no colour change. Looked like a slower dash. (It missed; I can't judge the hit.)
- skill2, heal: nothing happened, nothing told me why.
- PLUNGE (down+attack in air): hangs for ~5 ticks, drops with speed lines, lands with a white burst,
  8 tick stop, "24". The hang before the drop is good anticipation. Then 22 ticks of landing recovery.
  It did not bounce off the enemy. I don't know how to pogo.
- I finally saw the needle-neck's own attack because I stopped interrupting it: its neck shoots out
  ~100 px flat along the ground. Great idea, and I couldn't have predicted the reach from the magenta
  ring on its head.
- THE CORPSE HURTS. Three times in three recordings I took 6-10 damage ~40-48 ticks after killing a
  needle-neck while standing next to its body. Nothing visible happens. I thought the first one was the
  moth. It wasn't. As a player I would call this a bug or cheap.
- Death (cheat 'kill'): the hero breaks into cyan sparks, the world dithers to grey, "TAKEN BY THE
  DARK.", six coloured lights on black, a cyan figure stands up out of water, "The Shore of Waking",
  and I'm in the hub with a man saying "One bead." It's lovely and it's quiet. 6.7 seconds from the
  killing blow to control with no input. I'd watch it the first three times.
- Wave 2 spawns ~50 ticks after wave 1 dies. I saw no spawn-in effect in the frames I pulled.
