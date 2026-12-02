# Round 6 — Boss critic (Mother of Hunger, Divided Coil, Moha, the Knot)

Tree: `61bb711` (R5 integrated, unmodified during this review). Lens: boss designer + pixel artist for action roguelites.
I am a critic: no game file was edited.

## Method

- Driver `out/review-r6/bosses/fight.mjs` boots `scene=room&day=16|32|48|49` (swiftshader, seed 7), steps tick by tick,
  logs every boss sfx (each telegraph sounds on its first tick, so a sfx = a wind-up start), boss bar hp/phase, hero hp,
  Coil row, and grabs 12-14 frame strips after each new tell, each phase change and each mode change. Phases were reached
  with `cheat('boss-hurt', n)` (the boss's own damage path); the Knot also with `boss-phase` + `knot-release`.
- God mode for observation (`god=1`), then **no god**: a stand-and-swing melee bot (3600 ticks per boss, `*-melee/`) and a
  scripted dodger that dashes/runs on the tell (`avoid.mjs`, Mother and Coil P1).
- Hitstop / trauma probed from `info().shell.play.feel` across a slam and a real phase break (`feel.mjs`).
- Looks: `tools/review/compare.mjs` on each arena vs its S1 sheet, `tools/side-by-side.mjs --diff` on each boss vs its
  S7 crop (`out/review-r6/bosses/sbs/`), 3-6x crops of tells, magenta / pure-white pixel counts per frame.
- All evidence lives in `out/review-r6/bosses/` (paths below are relative to `samsara/`).

Caveat: the knot ending's clear light is drawn in the HUD layer, so `nohud=1` captures hide it; I re-ran with the HUD on.
The Coil arena has no dedicated S1 sheet; it was judged against the bible note (hot left / black ice right).

## Scores (out of 10)

| Boss | Silhouette / read | Telegraphs | Fairness | Escalation | Arena use | Spectacle | Ref match | **Overall** |
|---|---|---|---|---|---|---|---|---|
| Mother of Hunger | 6 | 7 | 6 | 6 | 6 | 6 | 5 | **6.0** |
| Divided Coil | 4 | 6 | 4 | 6 | 7 | 5 | 3 | **4.5** |
| Moha | 6 | 6 | 6 (unverified P3) | 7 | 6 | 7 | 5 | **6.0** |
| The Knot | 5 | 6 (P1/P2) / 2 (P3) | 4 | 6 | 5 | 6 | 5 | **5.0** |

Verdict: all four are built, wired and play end to end, each has a real phase structure and a defeat sequence that
matches the bible, and Wrath magenta is used correctly on the bosses' own wind-ups. They are not yet at the Emberwick
bar: two bosses lose their key read against S7 (the Coil is not "divided"; the Knot's three animals do not read), the
Knot's phase 3 gives the player no cue at all, the reward light and Moha's exit door spend Wrath magenta at rest, and
the slam / phase-break feel numbers sit well under DESIGN_LOCK. Respect rules hold: no deity is fought; the animals are
teaching symbols; the Wheel shows 6 spokes; Moha wears a low diadem, not a Western crown.

## Shared findings (all bosses)

1. **Wrath magenta at rest: the boss reward light and the door into the Knot.** (major) After each defeat the reward orb
   is `#ff2bd6` (174 px, `m-def/periodic-34-T1211.png`; same in `c-def`, `h-def`). Moha's east door (to the Knot) glows
   `#ff2bd6`/`#a8128e` from the first frame (`h-p1/mode-intro-to-idle-00-T120.png`, 602 px at x 544-600), and in P3's
   darkness it is the brightest thing on screen, competing with the boar's magenta tell (`h-p3/strip-moha_hunt_1.png`).
   One root: `src/game/run/director.js:51-52` give `boss` and `knot` looks `ramp: 'ui.wrath'`. LOCK 2.4 / 3.4 reserve
   the hue for wind-ups and hitboxes. Fix: a gold / pearl "keeper" ramp for both looks.
2. **Feel under the lock.** (major) DESIGN_LOCK `feel.hitstop_f.boss_phase_break = 20`, `shake_trauma.boss_slam = 0.9`.
   Measured: Mother hand slam trauma 0.55, her phase break no hitstop (trauma 0.6); Coil and Knot phase break 12 f /
   0.7; Moha phase break **0 hitstop, 0 trauma**. Phase changes read as a quiet swap, not an event.
3. **Time-to-kill well over the lock's 120-180 s with the starting kit.** (major, balance risk) Ferry Pole full combo =
   38 dmg / 75 f = 30 DPS at 100% uptime, no boons. Pure-uptime floors: Mother 59 s, Coil 92 s, Moha 125 s, Knot 117 s
   (3564 damageable hp; P3 is a puzzle). Measured bot DPS: Mother 10.2 (most hits land on hands at x0.6), Coil 6.9 (the
   head is exposed only during moves), Moha 18.8, Knot P1 10.8. A skilled player with boons will do far better, but the
   Coil and the Knot look likely to run 4-6 min. Mother's mote heal (below) adds to it.

## Mother of Hunger (day 16) — 6.0

Strengths
- Big, readable profile head (~110 px) with a hand slab per side; the belly fills the far plane and breathes. Tells are
  clean: hand rimmed magenta for 41 f (667 ms) while its floor shadow grows (`m-hand-4x.png`); mouth/eye magenta on
  Coin Rain / Gulp / Gorge; belly cracks turn magenta for Furnace Arc (`m-arc-3x.png`); P3 bites show a magenta floor
  bulge under the hero (`m-bites-2x.png`). No magenta at rest (0 px in the idle frames).
- Scripted dodger (dash/run away 20 f after each tell, no attacks): 14 tells, only one 8-dmg coin hit. The slams are fair.
- P3 drops the room to lamplight (mean luma 50 -> 38) and Gorge darkens it to 34.5: real escalation.
- Defeat matches the bible: white silhouette, dissolve, rooster flies off, a pearl preta eats a grain and fades
  (`m-def-1x.png`, `m-def-4x.png`).

Findings
- **Coin Rain's tell is invisible.** (major) The "ceiling shimmer above each landing spot" is a 1 px pearl dot plus a
  5x1 rust line at world y 12-17 (`mother_of_hunger/view.js:158-162`), inside the dark ceiling band, ~280 px above the
  hero. Coins are 6 px dark-brown sprites on the teal-grey wall (`m-coin-3x.png`). Fix: a floor mark (1 px magenta tick
  or lit dust) under each landing spot for the wind-up, and lit coins.
- **Gulp heals faster than the player hurts her.** (major) The melee bot dealt 607 but she lost 162: each swallowed Joss
  mote heals 1% (18 hp) and a Coin Rain leaves 12 motes (`m-melee/log.json`, e.g. T547-631: 1720 -> 1799 hp; T1406-1519:
  1661 -> 1800). Lock-conformant, but a full Coin Rain + Gulp undoes ~11 pole hits, and the motes are 4 px. Make motes
  readable and magnetised to the hero, or cap heal per gulp.
- **Head is a skull, not a starving mother.** (minor) Side-by-side vs S7 #1 (`sbs/sbs-mother-head.png`, IoU 0.45):
  ours is a bald skull with a grinning tooth row; the reference has an ear, sunken lidded eye, hollow gaping mouth and
  long hair: a living, suffering preta (respect rule: hungry ghosts are shown suffering). The hands read as wooden
  planks with small fingers, not the S7 claw. Hands float with no arm.
- **Arena vs S1-mothers-larder** (`mother-arena-board.png`): luma matches (p50 47 vs 42, p95 114 vs 113), but the
  belly is a dark dome with a banded saturated crimson core (`#a8323a`, concentric rings) where S1 has a pale cracked
  dome lit from inside; the brightest 40 px cell is the **exit door** (560,240), not the boss; corner ratio 0.75 vs 0.31
  (weak framing); the bell is a dark shape lost against the dome. Bell Drop lands *behind* the hero (z-order,
  `m-bell-3x.png`).
- Phase flash: 8 f of pure white over ~7000 px (`flashT = 8`, brain.js:166); LOCK 3.5 allows 2 f. (minor)
- Cadence barely quickens: tell-to-tell ~150 f in P1, ~170 f in P2, ~150 f in P3 (`events.txt`). (minor)

## The Divided Coil (day 32) — 4.5

Strengths
- Arena does the job: hot foundry left, violet ice right, walls close in P2 (blue pillars at x 48/592), the body
  swims inside the ice and breaks out. Ring roll (Bite Its Own Tail) is the best set piece of the four: the tail rises,
  the ring forms and rolls with a visible hole (`c-p3/strip-coil_tell_1.png`). Shed Skin repeats as a grey hollow copy
  1 s later. Tail Sweep: frost line on the floor, then a full-width magenta floor band (jump it).
- Breach tell: jaw and eye magenta for 24 f, crack star in the ice (`c-head-4x.png`). Defeat: uncoils straight, turns
  to a dotted line of light, small snake leaves (`c-def-1x.png`).

Findings
- **It is not divided.** (major) S7-coil's whole idea is a head and body split lengthwise, molten orange above,
  violet ice below, eye on the split. Ours is a uniform dark-maroon tube with an orange-scaled head
  (`sbs/sbs-coil-head.png`, IoU 0.23, colour dE 0.26). At game scale the body is an 8-10 px rod, and its dark maroon
  disappears against both the ice and the soot. Repaint the segment strip in two lengthwise halves (molten / violet ice).
- **Breach Strike's ground zone hits a hero who dodged the head.** (major) Scripted dodger (dash away 14 f after the
  tell): the lunge misses, but on the impact tick (tell + 23 f) the hero still takes 6 every time
  (T640, T1260, T1734, T2208 in the avoid run), then more ticks of 6 while standing in it. The burning-ground /
  slick zone is +-34 px (`COIL_TUNING.zone_half`), wider than the head box, and nothing in the tell shows its extent.
  Either telegraph the zone on the floor during the wind-up or spawn it after a short delay.
- **Head hard to reach**: no-god melee bot did 121 damage in 1047 f (6.9 DPS) and died. The head is exposed only
  during moves and often 60-150 px up the ice wall; the player's verbs are mostly ground melee. Consider longer
  `embed_f` in P1 or lower breach points.
- Grudge's wind-up is a 1 px grey line (barely visible on the ice) before the magenta lines; the lock asks for black
  lines (`coil-moves.png`, top row). Ice Spit shards are 2-3 px. (minor)
- The hero spawns in the darkest corner (x 48, against the left wall): ink cloak on near-black, against LOCK 6.4.
  (minor, shared with the Mother arena's spawn)
- Phase break 12 f / 0.7 trauma (see shared #2).

## Moha, the Sleeping Sovereign (day 48) — 6.0

Strengths
- Arena is the closest to its sheet: value-structure correlation 0.60 (8 px) / 0.69 (40 px) vs S1-throne
  (`moha-arena-board.png`); sun, pavilion roofs, dais, lilac sky, curtain framing all land.
- Clear story through the phases: the gold mask cracks to a boar snout (`moha-moves.png`, bottom row), the boar leaps
  off the throne, the sun sets, and P3 goes dark with only his halo ring and the heart-light (`h-p3/strip-moha_hunt_1.png`)
  — the strongest light change of the four. Dreams are readable translucent copies of realm I foes.
- D10 respected: a low gold diadem with upswept curl tips (`moha-head-6x.png`), lotus/pavilion vocabulary, no ermine.
- Defeat: lights return, the boar shrinks, a small pearl piglet rises (`h-def-1x.png`).

Findings
- **Single-move phases.** (major, design) P2 is Waking Charge every 192 f, eight times running; P3 is Hunt every 92 f
  (`h-p2/events.txt`, `h-p3/events.txt`). Lock-conformant, but the second half of the fight has no variety.
  `judged` Vow adds one move; consider bringing Golden Orb into P2 and Dreams into P3.
- **The king's face is gone.** (minor) S7 #1 shows a sleeping golden face mask; ours is a gold urn shape whose top reads
  as a vase, gold-on-gold against the throne (`sbs/sbs-moha-king.png`, IoU 0.58). The sleeping-face read is the
  character. Add a darker face plane with closed-eye lines and separate the mask from the throne back.
- Snore's tell (belly swell) is invisible at 1x; the exhale wave is two 14 px white wisps (`h-moha-3x.png`). (minor)
- Hunt in darkness: tell is a 21 f (0.35 s floor) magenta snout mark on a near-black boar. Not verified avoidable by a
  scripted dodge (the ledges at y 208 are the intended answer). Phase break: no hitstop and no trauma.
- The recurring -9 damage in P1 in the no-god run (every ~200 f) comes from the dream copies' attacks, not from Moha.

## The Knot (day 49) — 5.0

Strengths
- Arena composition follows S1-hub-of-the-wheel: correlation 0.61 / 0.79 (`knot-arena-board.png`); cold beam centred,
  six doors with ember sills, twelve alcoves in a row.
- P1: three painted animals chase each other round the rim, front and back pass, reusing their realm tells
  (`k-p1/strip-periodic.png`). P2 Spoke Slam is the clearest telegraph in the game: magenta spokes from the hub land in
  each lane in sequence, 0 magenta px between slams (`k-p2/strip-knot_spoke_slam_1.png`). The ring-beast is a real
  160 px set piece.
- Ending: release darkens through a dither, then the clear light (255 mean luma, exactly 120 f: T293-T403,
  `k-endhud/periodic-*`), then the cyan Reflection strikes through the hero. Matches the lock.

Findings
- **Phase 3 gives the player no cue.** (blocker for a first-time player) The lock's answers (Stillness 2 s beside the pig,
  hold Let Go 3 s beside the rooster, 5 s calm beside the snake) have no visual: the ring-beast stays a ring hanging over
  the centre, the three answer spots at x 240 / 320 / 400 are unmarked, nothing on the HUD says what to do
  (`k-p3hud-1x.png`), and an idle hero is pulled into a door and reborn in ~1.3 s (`k-p3`, run ended T278). Only the pig's
  segment paling (`k-p3b-1x.png`, T383) shows progress. Put each animal on its spot as the lock says, give each a small
  emissive cue (a closed lotus / open hand / still water glyph), and a one-line HUD prompt the first time.
- **The Pull's door telegraph is weak.** (major) For The Pull (1000 ms, then 60 px/s; entering ends the run) the chosen
  door only warms slightly (`k-door-2x.png`); no magenta, no light change. A run-ending hazard needs the loudest tell
  in the fight.
- **The three animals do not read inside the ring.** (major) Side-by-side vs S7-knot #4 (`sbs/sbs-knot-ring.png`):
  ours is a violet/orange striped tube with a small rooster head and a red bulb; the reference shows a full rooster
  biting the snake, the snake's open jaws, and a pig gripping the body. The hero is drawn behind the ring when they
  overlap (`k-ring-3x.png`).
- Arena gaps vs S1: no candles in the twelve alcoves; the Wheel-Holder's fingers read as hanging blue pipes; the red
  spoke fan is faint; the bottom quarter is an empty ink band where S1 has the disc's railing face. (minor)
- The clear light is a hard cut 0 -> 255 -> scene with no ramp (after a dither in). Lock-conformant; consider 6-8 f
  ramps. (minor)
- Not covered: Mirror of Karma / Echoes and the P3 spoke sweeps never fired in my runs (the pull ended P2/P3 first).
  Phase changes here were reached with `boss-phase` (`skipTo` shortens the shift), so the 90-tick transition was not
  seen on the Knot.

## Fairness summary

| Attack | Tell (f) | Avoided by script? | Note |
|---|---|---|---|
| Hand Slam | 41 | yes (14/14 tells, 0 slam hits) | shadow + magenta hand |
| Coin Rain | 30 | mostly (1 x 8 dmg) | landing spots unmarked |
| Breach Strike | 24 | head yes, zone **no** | +-34 px ground zone hits on impact |
| Tail Sweep | 36 | dash no, jump yes | full-width floor band; dash bot took 20 |
| Waking Charge / Hunt | 45 / 21 | not verified | ledges are the answer |
| Spoke Slam | 30 per lane | not verified | very clear lanes |
| The Pull | 60 | n/a | weak door tell; run ends |
| Unknotting (P3) | — | n/a | no cue at all |

## Evidence index (under `samsara/out/review-r6/bosses/`)

`m-p1-god/`, `m-p2/`, `m-p3/`, `m-def/`, `m-coin/`, `m-melee/`; `c-p1/`, `c-p2/`, `c-p3/`, `c-def/`, `c-melee/`;
`h-p1/`, `h-p2/`, `h-p3/`, `h-def/`, `h-melee/`; `k-p1/`, `k-p2/`, `k-p3/`, `k-p3b/`, `k-p3hud/`, `k-end/`,
`k-endhud/`, `k-melee/`; boards `mother-arena-board.png`, `moha-arena-board.png`, `knot-arena-board.png`; S7 diffs in
`sbs/`; crops `m-hand-4x.png`, `m-coin-3x.png`, `m-bell-3x.png`, `m-arc-3x.png`, `m-bites-2x.png`, `m-def-4x.png`,
`c-head-4x.png`, `coil-moves.png`, `c-def-1x.png`, `h-moha-3x.png`, `moha-moves.png`, `moha-head-6x.png`,
`h-def-1x.png`, `k-ring-3x.png`, `k-door-2x.png`, `k-p3b-1x.png`, `k-p3hud-1x.png`, `k-end-1x.png`. Tools:
`fight.mjs`, `avoid.mjs`, `feel.mjs`, `crop.mjs`, `px.mjs`, `luma.mjs`, `white.mjs`, `ana.mjs`.
