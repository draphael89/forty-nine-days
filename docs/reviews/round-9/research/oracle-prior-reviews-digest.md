# Prior reviews on combat feel: digest

Keys:
- `CS` combat-systems
- `FO` fresh-observer
- `CM` characters-motion
- `BO` bosses
- `PBA` perf-bugs-audio
- `SP` style-preta
- `SND` style-naraka-deva
- `BAB` blind-ab
- `FXC` / `FXE` FIXES-characters / FIXES-environments (all of these are round-6)
- `FEEL` round-7
- `JUG` round-8
- `GF` gameplay-feel

In CS, "k" means loop ticks, hitstop included.

**Caveat (STATUS.md § Current round).** The round-6 fixers were cut off. Their "partial, unreviewed edits are parked on branch `claude/r6-partial-fixes`", so FIXES "fixed" claims may not be on main. The lead fixed CS B1 inline (status timer collision). CS B2 "did not reproduce".

## 1. Findings by topic

**Hit feedback**
- CS §2: the pole finisher "reads well (smear, spark, knock, lift)".
- CS m5: the struck enemy is "a solid white silhouette for 2 frames" (R4 F12, unchanged).
- Hit weight scored 5 → 6 (CS Scores).
- FO: needle-necks "die well, with clear hit sparks and damage numbers".
- FEEL: light shake 0 → 0.18. Finisher stop 6 → 7, knock 250/150, kick 7. The room's last kill stops 12 ticks.
- BO shared #2: the lock sets `boss_phase_break` 20 f and `boss_slam` trauma 0.9. Measured:
  - Mother: slam 0.55; phase break no hitstop, trauma 0.6.
  - Coil and Knot: 12 f / 0.7.
  - Moha: 0 / 0.
  - Verdict: "a quiet swap, not an event".
- BO § Mother: the phase flash is 8 f of pure white over about 7000 px; LOCK allows 2 f.
- **Camera kick: never mentioned.**

**Enemy reactions and knockback**
- CS §1, finisher (F3): 15 px of knock over 14 ticks, 3 px of lift, hurt 30.
- CS §1, string (F2): hurt holds through the whole string.
- CS M1: the sickle's knock of 40 px/s pushes the neck 6–8 px, against a 4 px lunge, so "every second hit whiffs" when mashed.
- Enemy reactions scored 4 → 6, and **1 with status boons** (B1: `hurt` for 600+ ticks).
- CM: 8 of 9 enemies have a staged death collapse, checked on sheets only. Hurt and death in a room were "not verified".

**Kill and finisher**
- No kill-specific feedback beyond the above.
- CM #11: atk3 "pops out of its crouch". FXC #13 adds a half-rise.
- FEEL: the finisher loops into hit 1 from recovery f9 on a hit (f15 on a whiff), and can jump-cancel from f5 on a hit.
- FO § Boss: "There is no victory moment."

**Dash**
- CS F4: the dodge punish is 20 + 20 + 36.
- CS §3: a dash-on-windup bot beat the Sentinel and lost 32 HP.
- CS m3: dashing past the broker did 0 damage (PLAUSIBLE).
- BO: Tail Sweep is "dash no, jump yes". Breach Strike's ±34 px zone hits a dodger.
- FEEL: dash-jump 163 → 252 px. A landed swing can be dash-cancelled from its active frames.
- **No one measured the dash's i-frames, length or visuals.**

**Buffering and cancels**
- CS, time to the first active frame: pole 100 ms, sickle 67 ms, millstone 217 ms. A mashed string "locks horizontal input".
- CS M7: skill and swap presses are dropped during Gore and after the swap strike. It asks for an 8-tick buffer.
- FEEL: every attack press is buffered. A landed hit chains from recovery f2/f3, a whiff from f7/f8.

**Launcher, juggle, air, plunge, vault**
- JUG: up + attack launches. A juggled enemy rides 0.55 gravity for up to 9 hits. Heavies never launch; flyers only bob.
- JUG, spike: x1.6 damage, plus 12 slam damage, a bounce and a stun.
- FEEL: 3 air swings per airtime. The air vault costs 1 Ember and gives a 3-tick hang, 58 px up and 64 px forward.
- CS: a plunge on the broker did 0 damage.
- **Pogo appears only in FEEL's refill rule. It was never measured.**

**Masks and the swap strike**
- CS §5, Gore: 96 px over 18 f, 28 damage, about 55 ticks from press to idle, cooldown 480.
- CS §5, swap strike: 25 per target, cooldown 300, i-frames.
- CM #2: lit masks go "flat white" (FXC #1 says fixed).

**Bosses**
- BO #3: the pole does 30 DPS. Pure-uptime floors are Mother 59 s, Coil 92 s, Moha 125 s and Knot 117 s.
- BO #3: bot DPS was 6.9–18.8. The Coil and the Knot "likely run 4-6 min", against the lock's 120–180 s.
- Mother's Gulp: the bot dealt 607 damage, but she lost 162.
- FO: ground hits on the belly do "0 damage and give no feedback". The boss healed 1,399 → 1,531 with no cue.
- FEEL: the Knot ring is "staggered out of every Mirror wind-up".

**Readability, especially preta**
- FO #2, Lantern Moth: camouflaged, 6 HP was lost before it was noticed.
- FO #1, scaffold broker: about 3,200 ticks stuck. The double jump reaches 88 px; the scaffold is 144 px.
- FO: magenta tells are "the most readable danger language".
- SP: the hero cloak at 25 passes against a 43–90 surround. The haze owns p95 and the warm share is 98–99%. The broker's abacus fills magenta.
- CM §1: Lantern Street at x 234 has a ring median of 33.
- BAB: the foundry boar is lost in the glow. The deva ring "reads as a debug circle".
- Tells:
  - CS M3: the Sentinel tell is 10 ticks and should be 18.
  - BO: Coin Rain is invisible, the Pull door is weak, and Knot P3 has "no cue at all".
- FXC claims the moth, broker and Sentinel fixes.

**Joss and Craving**
- CS §6: `falseJoss` drops 1 per room entry. Greed (300) was never reached.
- CS m1: Let Go's bait is re-collected.
- FO: Craving is "never explained". SP N9: the Craving pools are 1 px dashes.
- **No one judged whether the false Joss reads as false.**

**Sound**
- PBA §4: "measured, never listened to".
- A2: wall-slide, drop, mantle, shield-hit, lamp and echo are silent. A1: only the Mother has an intro sting. A3: shop cues play twice.
- CS, FEEL and JUG did not check audio.

**Death to next run**
- FO: there is "no button prompt". It advances by itself after about 6 s. There is no run summary and Merit is hidden. Bo's lines are "excellent reactive writing".
- CM: the death collapse passes.
- PBA P1: every room change has one long frame of 67–317 ms.

**Room clear and rewards**
- FO, good: "A light hangs where they fell." and the door preview.
- FO, missing: no wave-2 announcement, no enemy count, and no feedback from a locked door.
- BO #1: the reward orb is wrath magenta.

**Boons**
- CS: boons scored 2 and Unions 1.
- CS: only Stone Fist changes the clear time (170 → 129). The status builds sit at 184 with 0 status damage.
- CS M5 target: at most 136 ticks after the B1 fix. Picks per run vary 12–23 by seed.

## 2. gameplay-feel.md

**Labels.** [S] sourced, [E] estimate, [D] derived by simulation. The doc states that no Hollow Knight, Hades, Skul or Astral Ascent frame data came from a primary source.

**Reference numbers by game**
- **Celeste [S] (`Player.cs`).** Run 90 px/s, gravity 900, coyote 0.10 s, dash 240 px/s for 0.15 s, corner correction 4 px. [D]: full jump 3.56 t with apex at f21; 5.4 f to full speed. [E]: the 0.08 s jump buffer.
- **Dead Cells [S].** Roll 0.4 s with 0.37 s cooldown. Air stall. Plunge 35 / 90. Breach above 100, decaying 20/s, stun 1.4 s.
- **Hollow Knight [E].** Run 8.3 u/s, dash about 0.25 s with about 0.6 s cooldown. [S]: freeze on player damage.
- **Hades [S].** HP 50, Death Defiance 50%.
- **Skul.** Quintessence 7–60 s [S]. Dash i-frames [E].
- **Astral Ascent [S].** Attacks reset the dash.
- **Street Fighter V [S].** Hitstop 8 / 12 / 15.
- **All startup and recovery frame data [E].**

**Targets for this game (§8)**

| Item | Target |
|---|---|
| Hitstop | light 3 f · finisher 6 · heavy/plunge 8 · crit/elite kill 10 · hurt 8 · boss phase 20 + 0.5 s slow-mo |
| Shake | light 0 · finisher 0.5 · heavy 0.65 · hurt 0.7 · boss 0.9 |
| Flash | 2 f white + 6 f fade |
| Knockback | hits 1–2: 60 px/s, hitstun 14 · finisher: 180 + 80 up, hitstun 24 |
| Buffer | from the first active frame; next hit until 12 f into recovery |
| Coyote / jump buffer | 6 f / 6 f |
| Dash | 64 px / 10 f, i-frames f1–8, cooldown 24 f |
| Hurt | 54 f i-frames |
| Telegraph | fodder 24 f · heavy 36 f |
| Run | 25–35 min · early death 8–15 min |

## 3. Rounds 7 and 8

**FEEL**
- **Method.** `tools/checks/feel.mjs` counts frames in the real loop. A mash taps attack every 4 ticks. The control, `CLASSIC_TUNING`, fails every target.
- **Results.** Chased 3rd hit 40 → 35 (target ≤ 36). 6th hit 113 → 92 (≤ 95). Whiffed 3rd 48 → 39 (≤ 40). Held swings 1 → 7 (≥ 6). Early press kept. Jump 68 px, landing 39 → 43.
- **Not judged.** "no blind A/B or playtest"; balance; the air vault has no clip; the checks run on `CLASSIC_TUNING`. The weapon tested is never named.

**JUGGLE**
- **Method.** `juggle.mjs` against one Lantern Street neck. Frames and pixels, plus the lead's look at a sheet.
- **Results.** Lift 46 px (target ≥ 40). Airtime 48 (≥ 40). Hits 5 (≥ 4). HP 60 (≥ 55).
- **Open.** No new clips. Only the pole's launcher has its own arc; the other weapons are "data only". Bosses and elites were not tested. No balance pass and no playtest.

## 4. Raised but not shown fixed

- **Hit and boss feedback:**
  - CS m5 white flash;
  - BO #2 boss hitstop and shake;
  - BO #3 boss length and the Gulp heal;
  - boss tells and cues: Coin Rain, the Breach zone, Knot P3, the Pull, the no-damage cue, a victory banner.
- **Combat systems:**
  - CS M1 sickle mash (FEEL silent);
  - CS M7 skill and swap buffer (FEEL covers attack only);
  - CS M2 Ire, M6 pacing, m1, m2, m4.
- **Audio:** A1–A3, and no one has listened.
- **Hitches:** PBA P1.
- **First-hour flow (FO):** the death prompt, the run summary, wave and door feedback, the scaffold step.
- **Not re-measured:** M4 pressure and the broker flank.
- **Contested:** CS B2.
- **New debts from FEEL and JUG:** balance, the Knot stagger-lock, the launcher against bosses, missing clips.
