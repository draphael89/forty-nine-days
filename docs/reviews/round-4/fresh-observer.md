# Round 4: fresh-observer gate

Critic with no knowledge of the code or design. I did not open `src/`, `docs/` or `refs/` (the gate forbids it, so I also skipped the STATUS/DECISIONS/LOCK/HARNESS reading the task header lists). I read only `tools/capture.mjs`' header and the review-kit README, and the frames I captured. All captures are seed 7, SwiftShader, 640x360.

Scratch: `samsara/out/review-r4/fresh-observer/`. The five required stills, 1x and `@2x`, are in `five/`. Raw first-look notes, written before reading each capture's info JSON, are in `notes.md`.

How I played: my driver is `drv.mjs`, a scratch copy of `capture.mjs` with an `until:<scene>[:<room>]` step (step one tick at a time until the scene changes, print the tick). The title drops a confirm pressed in its first ticks (finding m1), and all my early attempts pressed at tick 0, so most exploratory runs below went through the title live with one real `Z` and then paused; their absolute ticks drift by a few (Lantern Street arrival at tick 895 to 923). The final timing run is fully paused and stepped (`wait:20,tap:jump,...`) and gave identical ticks twice.

## Verdict

**The exit of Lantern Street is reached: 554 ticks after arrival (tick 886 to 1440, about 9 s; same result in two stepped runs), by holding Right from the arrival tick and nothing else, losing 10 HP.** (An earlier live-title run that idled 20 ticks first took 597, tick 919 to 1516.) No attack, jump or dash was needed, and nothing on screen marks the exit. A new player gets through, but mostly by default: the game never has to be understood to be passed.

The pictures are strong (title, hub and street all read as places at once, light sources are clear). The weak link in every scene except the dive and the death interlude is the same: **the player is the hardest thing on screen to find.**

## The five captures: first-look answers

### 1. Title, first frame (`five/1-title-first.png`)
- **SEES.** First: the spoked wheel with the moon behind it, then the logo. Player: I think it is the 14 px dark figure with a cyan scarf on the walkway at about (148, 280); found on the second look, nothing confirms it. Light: cool moon from behind, warm arched windows in the two low buildings, a waterfall at right.
- **UNDERSTANDS.** A moonlit temple town on water; a menu with CONTINUE (dim), NEW JOURNEY (cursor), OPTIONS. Footer says `Z SELECT  ESC PAUSE`. Nothing says the arrows move the cursor, and "pause" on a title is odd.
- **DOES.** Press Z.

### 2. Hub on arrival (`five/2-hub-arrival.png`; frame 0 is a black fade)
- **SEES.** First: the big building with lit niches and the banner "THE FORD OF LAMPS / 0 BEADS / Between death and birth.", then the moon in the wheel. Player: **not obvious.** My eye went to the white-headed figure by the arch at (233, 282). The real player is the navy figure at far lower-left (130, 295), navy on a navy wall; only a cyan sash and a 3 px white face separate it (`crop-hubplayer.png`). A red robed, crowned figure sits at (525, 282). Light: moon behind, warm niche lamps, a small flame by the arch.
- **UNDERSTANDS.** A calm shrine hub over water, nothing dangerous. The dark arched opening mid-screen looks like *the* door. The quay continues right. Which way is out: unmarked; I bet on the arch. HUD: cyan heart ring, bar, three diamonds (unknown), a skull mask and an empty circle top-right (unknown).
- **DOES.** Walk right to the white-headed figure and the arch, press E.

### 3. Lantern Street on arrival (`five/3-lantern-street-arrival.png`)
- **SEES.** First: the pale light shaft right of centre with a hunched creature standing in it at (458, 262), and the red lanterns; then the caption "THE HUNGRY LANTERNS / Lantern Street". Player: lower-left (55, 265), a dark figure in front of a busy skull stall; I found it by the cyan blade only (`crop-lsplayer.png`). Light: a jagged skylight top-right throwing a diagonal shaft, plus many warm lanterns. Clear.
- **UNDERSTANDS.** A ghost market selling skulls. Go right. Out: presumably the right edge, unmarked. Dangerous: the hunched thing in the shaft (the orange ring on its belly reads like a target) and maybe the orange moth at (548, 105). HUD adds a coin count, an empty bar labelled CRAVING (no idea), and "DAY 2" though the fall said "DAY 1" three seconds earlier.
- **DOES.** Walk right, hit the creature with X.

### 4. Mid-fight (`five/4-mid-fight.png`, sheet `F1-sheet.png`)
- **SEES.** First: the white-flashed enemy and the cyan arc over it. This is the one moment the fight reads at a glance. Player is the dark shape left of the arc. Light unchanged.
- **UNDERSTANDS.** My hit landed. In the other seven frames of the same exchange the swing is a few cyan pixels and the enemy's own wind-up is a 2 to 3 px pink glint at its head; I could not tell from stills when it was about to hit me. Enemy HP is not shown anywhere (60 to 22 over six presses, no bar, no change in the sprite).
- **DOES.** Keep pressing X.

### 5. After death (`five/5a` to `5d`)
- **SEES.** 5a: the player bursts into cyan sparks and the HUD heart goes grey. 5b: a near-black screen with six coloured points and "The lights of the six realms." No player. 5c: a glowing cyan figure on a horizon line, "The Shore of Waking." Player unmistakable. 5d: back in the hub, banner now "1 BEAD", line "You surface in the pool.", and Bo is already talking.
- **UNDERSTANDS.** I died and was reborn at the hub; a bead was counted. I do not learn what killed me, what I kept or lost, or whether 5b and 5c want input (they advance by themselves, about 450 ticks in total).
- **DOES.** Wait, then press E to get Bo out of the way.

## Play log (seed 7)

| Step | Input | Result | Tick |
|---|---|---|---|
| Title | handle `jump`, `attack`, `interact`, `down`, or real `Z`/`Enter`/`ArrowDown`, pressed at tick 0 while paused | ignored; waiting 216 more ticks changes nothing | 0 to 216 |
| Title | handle `jump` pressed at tick 20 (paused) | hub loads 11 ticks later | 20 to 32 |
| Title, live | real `Z` 0.3 s and 0.6 s after ready | ignored | |
| Title, live | real `Z` 1.5 s after ready | hub loads | |
| Hub | hold Right 80 | **stops dead at x=212** against the kerb of the raised quay; 30 more ticks of Right moves 0 px (`h2-r80`, `h2-r110`) | 198 to 229 |
| Hub | E next to white-headed figure | "E Speak": Bo, two lines; E closes; E again reopens the same last line | |
| Hub | Right + Jump | up on the quay | about 234 |
| Hub | E at the arch | "E Look": it is a mirror character (Yid), not a door. Holding Right for 240 ticks with the box open does nothing (`h5-r4`) | 247 to 553 |
| Hub | hold Right | walk past the red figure ("E Speak"), under a black foreground pillar, to the far right | to about 719 |
| Hub | stop at x=1382 | "E Descend" shows; player is a few cyan pixels inside the waterfall at the screen edge (`d1-sheet.png`). Waiting 240 ticks: nothing | |
| Hub | E at the prompt | descends (`E1-afterE`) | |
| Hub | or just keep holding Right | **also descends, without E** (`h7-r4`) | about 743 live |
| Dive | none | red/blue split frame, cream dither, **full white frame**, black, then the room (`d2-sheet.png`); 166 to 180 ticks | |
| Lantern Street | arrive | player x=50, 2 needle-necks, 1 moth | **886** (stepped run) |
| Lantern Street | hold Right only | walks through both ground enemies, takes one 10 HP hit near x=735 | |
| Lantern Street | still holding Right | **next room (Ash Stair) loads** | **1440 (554 ticks, about 9 s)** |
| Ash Stair | arrive | player at x=4, half off the left edge, directly under the CRAVING bar (`crop-ashspawn.png`) | |
| Separate run: fight | Right 150, X six times, ending about 55 px from the enemy | first needle-neck 60 to 22 HP, player untouched (`F1-sheet.png`) | |
| Separate run: fight from further out | Right 150, X twelve times, about 73 px from the enemy | most swings miss (enemy 60 to 42) while its neck reaches me twice (HP 100 to 81) (`K1-k1` to `K1-k3`) | |
| Separate run: death | stand beside first enemy, no input | 10 HP per roughly 150 ticks; dead after about 1500 ticks (25 s); six lights, shore, hub with "1 BEAD" | |
| Separate run: keys | Shift, C | dash leaves a cyan trail (reads well); C is a pole vault that spends the HUD diamonds (3 lit to 1 lit after two, `crop-hud-spec3.png`) with no label | |

## Findings

Severity: blocker = a new player cannot proceed or cannot tell what happened; major = likely confusion in the first minute; minor = polish.

### Major
1. **M1, hero: the player is the lowest-contrast figure on screen.** Hub: navy figure on navy wall while the NPC beside it has a white head (`five/2-hub-arrival.png`, `crop-hubplayer.png`). Lantern Street: dark figure on a dark-brown stall front (`crop-lsplayer.png`). Title: 14 px. In all three I located the player by a cyan accent a few pixels wide. In the dive and on the Shore the same figure has a cyan halo and reads instantly. Fix: give the hero a constant rim or under-glow (a weaker version of the dive halo), lift its value one band above the walls, and keep the spawn background plain.
2. **M2, hub: walking right stops dead after two seconds.** The quay kerb at x about 212 blocks walking; holding Right does nothing and there is no bump animation or hint (`h2-r80-final.png` vs `h2-r110-final.png`, x=212 in both). The kerb is about one tile and drawn in the same dark blue as the dock. Fix: auto-step kerbs this low, or make it a ramp or steps, or show a jump prompt.
3. **M3, hub: the thing that looks like the door is not the door, and the real exit is invisible.** The dark arch is the only door-shaped object; it turns out to be a character ("E Look", `h5-arch-final.png`). The actual exit is the right screen edge behind the waterfall, 1170 px away, with no path, gate, sign or light pulling the eye; at the trigger the player is almost entirely hidden by the waterfall and the frame edge (`d1-sheet.png`, `h7-sheet.png` frame 3). Fix: build a visible threshold (a stair or well mouth with its own light), stop the camera so the player is not at the edge, and keep the player in front of the waterfall.
4. **M4, hub: "E Descend" is shown, but walking on descends anyway.** E at the prompt works (`E1-afterE-final.png`), but so does holding Right for 40 more ticks, with no confirmation (`h7-r3` to `h7-r4`). A player exploring the right end is thrown into a run before meeting the other characters. Fix: one rule. Either require E, or drop the prompt and make the edge an obvious drop.
5. **M5, preta: Lantern Street can be finished by holding Right.** 554 ticks, 10 HP lost, zero attacks. Enemies do not block and the exit is not gated. (I never finished a kill, so I cannot say what a kill pays; nothing on screen promised a reward.) The room teaches nothing about attack, dash or the special. Fix: gate the exit on something (a kill, a shutter, a lantern to light), or put one enemy where it must be dealt with.
6. **M6, preta: the exit of Lantern Street is unmarked.** The right end is a full-height skull wall running off-screen; there is no door, gap, arrow or light (`X1-sheet.png` frames 1 and 2). I left by continuing to hold Right. Fix: a lit opening or stair at the edge, and a camera stop that shows it.
7. **M7, combat: danger is hard to read and slow to matter.** The needle-neck's wind-up is a 2 to 3 px pink glint (`F1-sheet.png` frame 1, `D1-sheet.png` frame 1); from stills I could not tell an attacking enemy from an idle one. In the one frame I caught with the player in its hurt state (`K1-k3-final.png`) the enemy's neck is stretched across to the player and the player shows a few pink pixels; there is no flash or screen cue I could see in the still. Standing still beside one costs 10 HP every 150 ticks, so it takes about 25 s to die. The neck also out-reaches the sword: from about 73 px, twelve X presses mostly missed while the enemy hit twice (`K1-k1` to `K1-k3`). Enemies have no HP readout or damage state. Fix: a bigger anticipation pose with a bright tell, a louder hurt reaction on the player, sword reach at least equal to the first enemy's, and damage feedback on enemies beyond the single white frame.
8. **M8, hud: the player spawns under the HUD in the next room.** In Ash Stair the player appears at x=4, half clipped by the left edge and directly below the CRAVING bar and coin counter (`crop-ashspawn.png`, `X1-ash30-final.png`). With M1 this makes the player effectively invisible on arrival. Fix: spawn at least 40 px in and clear of the HUD block, or drop the entry ledge lower.

### Minor
9. **m1, shell: the title drops a confirm pressed at its start.** Stepped: a press at tick 0 is ignored and never retried (216 ticks later still on the title); the same press at tick 20 works. Live under SwiftShader: real `Z` at 0.3 s and 0.6 s ignored, at 1.5 s accepted. The menu looks fully ready from frame 0, so an eager player presses Z and nothing happens. Fix: accept input from the first frame, or fade the menu in when it becomes live.
10. **m2, shell: title footer.** `Z SELECT  ESC PAUSE` omits the arrow keys and offers "pause" on a menu. CONTINUE is dimmed but still listed first, above the cursor. Fix: `ARROWS MOVE  Z SELECT`; hide CONTINUE when there is no save.
11. **m3, hub: dialogue.** No "E" hint on the box, only a small arrow bottom-right once the line finishes; holding Right for 240 ticks does nothing. E closes the box and the next E reopens the same last line, so a masher loops (`h4-dialog-sheet.png`). After death the box opens by itself (`five/5d-after-death-hub.png`). Fix: show `E` beside the arrow; add a short cooldown before the same line can reopen.
12. **m4, hud: unexplained elements.** Three diamonds (turn out to be the special's charges), the skull mask and the empty circle, the CRAVING bar, the coin icon: none is named, and C silently spends diamonds. "DAY 1" in the dive becomes "DAY 2" on landing and "DAY 3" in the next room; from the outside it looks like a counter per room, not days. Fix: one-time labels on first appearance, a cue when the special is spent or refused.
13. **m5, render: the dive passes through a full white frame and a full black frame** (`d2-w3-final.png`, `d2-w4-final.png`) after a hard red/blue vertical split that looks like a wipe caught halfway (`d2-w1-final.png`). The white is a large flash at the default settings. Fix: cap the flash below white, or honour the flashes setting here.
14. **m6, hub: a full-height black foreground pillar** crosses the screen near x 500 to 540 while walking (`h6-sheet.png` frames 3 and 4) and can cover the player as it passes. Fix: narrow it or keep it off the walk lane.
15. **m7, shell: death tells me nothing.** No cause, no summary; the two interlude screens do not say whether they accept input (`five/5b`, `five/5c`). The return to the hub ("1 BEAD", "You surface in the pool.") is good. Fix: one line naming the killer on the six-lights screen.
16. **T1, tools: scripts that start at the title need a lead-in.** Because of m1, a `capture.mjs` script whose first step is a press does nothing, silently, and looks like a dead title (`p1-*`, `p3a`, `p4*` info: `sel` 1, `confirm` -1). `wait:20,tap:jump` works and the run is then tick-exact. One live test also failed: `__game.input.hold('jump')` for 150 ms, 2 s after ready, unpaused, did not leave the title; I did not chase it. Fix: remove the lockout (m1) or note the lead-in in the capture header.

## What works
- Title, hub and Lantern Street each read as a specific place within a second; light sources are unambiguous.
- Interaction prompts ("E Speak", "E Look", "E Descend") appear where they should and are legible.
- The hit frame (white enemy, cyan arc) and the dash trail read well at 1x.
- The death sequence and the changed hub (bead count, new line from Bo) make the loop clear without a word of tutorial.
