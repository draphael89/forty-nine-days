# FORTY-NINE DAYS: world bible

This file is the single source of truth for story, world, characters and systems. It was written
by the R1 design judge on 2026-12-01 and merges three proposals; the reasoning is in `JUDGING.md`.

- **Numbers live in `DESIGN_LOCK.json`.** This file quotes them. If the two ever disagree, the
  JSON wins for numbers and this file wins for intent.
- **Labels.** Every design number is an **ESTIMATE**: a starting value to tune in playtests.
  Jump arcs are **DERIVED** from a 60 Hz simulation of the locked constants. Mythic facts are
  **SOURCED** with a URL, or **RECALL** when they are standard iconography not re-fetched in this
  round. Quality-bar facts are **MEASURED**; four R1 agents independently measured the Emberwick
  hero at about 19 px.
- **Units.** 640×360 internal pixels, 16 px tiles (a screen is 40 × 22.5 tiles), 60 Hz frames (f).

---

## 1. Title, pitch and pillars

**Title: FORTY-NINE DAYS.** The working title "Samsara" stays the folder name.
- The bardo between death and rebirth lasts at most "seven times seven days" (**SOURCED**:
  https://en.wikipedia.org/wiki/Bardo).
- One run is those 49 days, one room per day.

**Pitch.** *A nameless soul has forty-nine days between death and rebirth. Fight down through the
hungry-ghost markets, the burning and freezing hells and a rotting golden heaven, die, wake by the
Ford of Lamps, and learn that the only way off the Wheel is to stop.*

**Pillars**
1. **Death is the progression verb.** Every death:
   - leaves something in the world (your Echo);
   - pays something forward (Merit, Beads, a line of dialogue);
   - lights something in the hub (a lamp, an alcove).
2. **Light is the language.**
   - The hero's health is the radius of its heart-light.
   - Room rewards are shown as lights.
   - Every telegraph is an emissive flash.
   - The lighting engine is both a difficulty knob and a boss mechanic.
3. **Few verbs, deep modifiers.** The verbs are run, jump, dash, attack, special, skill, swap,
   Stillness and Let Go. Every boon modifies one of them.
4. **Respect.** The cosmology is the rulebook, not a bestiary of deities (see §13).

Homage map:

| Homage | What it contributes |
|---|---|
| Hades | Hub, boons from patrons, doors that show rewards, NPC relationships, heat |
| Skul | Mask swapping with a swap strike |
| Dead Cells | Room templates with seeded fill, recovery health, plunge |
| Astral Ascent | Fixed anchor rooms, air reset on hit |
| Dunjungle | Element-status synergies |

---

## 2. Cosmology

- **The world is the Wheel of Becoming** (the Bhavacakra), held by Death.
  - Its hub holds three animals for the three poisons: the pig (ignorance), the snake (aversion)
    and the bird (attachment or craving). In some depictions the snake and bird come out of the
    pig's mouth (**SOURCED**: https://en.wikipedia.org/wiki/Bhavacakra).
  - That page's summary calls the bird a rooster, and its detail section a bird "very attached to
    its partner". We paint a **rooster** for silhouette and note the variant in the codex.
- **Death holds the Wheel and is never fought.** Yama "represents impermanence" (**SOURCED**,
  Bhavacakra page). In the game Death is architecture: the hub sits inside a wheel gripped by
  fingers too large to see whole.
- **The Wheel's rings map onto the game.**
  - The hub's three animals are the final boss, the Knot.
  - The six realms are the levels. The three realms the soul must cross are the preta and hell
    realms (two of the three lower realms) and the god realm (the highest).
    - The god realm is the "highest" rebirth and still inside the cycle (**SOURCED**, Bhavacakra
      page).
    - The **human realm** is the hub: a human birth is the precious one from which liberation is
      possible (**RECALL**). That is why the soul has a body only there.
    - The **asura realm** (jealous war) becomes the heat system: Tsel's wagers.
    - The **animal realm** is the one left out. It returns only as the beasts in the Mask of the
      Ox and the Mask of the Hawk.
  - The rim's **twelve links** are the metaprogression: the Rim Walk's twelve alcoves.
- **Poison to realm.**

  | Realm | Poison | Animal | What it does in the game |
  |---|---|---|---|
  | Preta | Craving | Rooster | Hunger that is never fed |
  | Naraka | Aversion | Snake | Rage that revives what it kills |
  | Deva | Ignorance | Pig | Bliss that is sleep |

- **The five Lights.** The 42 peaceful and 58 wrathful deities of the bardo (**SOURCED**:
  https://en.wikipedia.org/wiki/Zhitro) never appear as figures. Their place is taken by five
  abstract element-lights in the prayer-flag colours: blue sky, white wind, red fire, green
  water, yellow earth (**SOURCED**: https://en.wikipedia.org/wiki/Prayer_flag). These Lights are
  the boon patrons.
- **The dull lights.** The bardo teaching contrasts dazzling wisdom-lights with soft, comforting
  dull lights that lead back to rebirth (**RECALL**: the motif is attested by an edition heading
  that M's search found; the realm-by-realm colours vary by translation and are UNVERIFIED, so no
  mechanic depends on them). In the game:
  - room exits glow **Bright** (harder, richer) or **Dull** (easier, comforting);
  - Dull comfort accrues **Pull**, which strengthens the rebirth doors at the end.

---

## 3. The narrative loop across deaths

**Who the soul was** (told only through the twelve memories). A river ferryman with three sins:
- **Craving:** he hoarded passage money.
- **Aversion:** he let a rival drown rather than share the crossing.
- **Ignorance:** he never let himself see either act.

The rival is **Tsel**, who now poles a reed boat across the Ford and bets on everything, because
he lost everything for a fare.

**What the soul has forgotten.** Its name. Without it, it can be neither judged nor released, so it
loops.

### A run
1. **Day 1, the dive.** The soul steps through the waterfall at the Descent Gate and falls. The
   **clear light** dawns as about 2 s of near-white. The light of death follows element dissolution
   (**SOURCED**, Bardo page). The soul "blacks out", as those who do not recognise it do, and wakes
   in the first realm.
2. **Days 2–48.** The soul crosses three realms, one room per day: the Hungry Lanterns (preta),
   the Burning and the Freezing (naraka), and the Gilded Wilt (deva).
3. **Day 49.** The Hub of the Wheel and the Knot.

### At each death (the sequence, about 6 s)
1. The killer's silhouette holds for 40 f over a desaturated frame, with one line: "Taken by the
   Linewright."
2. The six dull realm-lights hang in the dark for 3 s. The one matching the killer's realm pulses
   and tugs.
3. The soul rises through black water and climbs out of its own reflection in the Shore of
   Waking's pool (60 f).
4. Bo moves one bead along its string and says something keyed to how the soul died.

### What persists
- **Lost:** unspent Joss, boons, masks, the run's weapon choice.
- **Kept:** Merit, Beads, Incense, relationships, story flags, codex entries, lamp and link
  unlocks.
- **Your Echo** waits next run in the room and on the day where you fell (§6.6).

### What the soul learns
- **Twelve memories**, one per Link cut on the Rim Walk. Each is a 6–10 line vignette painted as a
  diorama in its alcove.
- **Four NPC arcs.** Each NPC's memory link is named in the JSON (`arc_memory`), and each arc pays
  Beads at relationship 5 and 10.
- **Freed animals.** Each realm boss's first defeat frees its animal (rooster, snake, pig), which
  flies to the hub's broken Wheel and perches there. On day 49 they re-knot. That is samsara.
- **The twelfth memory is the name.** The soul recovers it only to put it down.

### How dialogue evolves
- Lines are records `{id, priority, requires, once}`.
- `requires` tests this state vector: `deaths, last_killer, last_realm, last_day, relationship,
  links_cut, flags`.
- The highest-priority matching unseen line plays. A pool of short barks covers the rest.
- Every NPC has:
  - a line for each boss death;
  - a "you came back faster" line for deaths before day 8;
  - a 10-step arc.
- Examples:
  - **Wen, death 1:** "Again. No, you don't remember. Sit; the lamp is still lit."
  - **Tsel, after the third death to the Linewright:** "He measures. You flail. I'd bet on him."
  - **Bo, after the first clear:** "You won. They gave you a heaven. You came back here anyway.
    Why?"

### The ending
1. The soul beats the Knot's first two phases, then unknots it in phase 3 (§7).
2. The **clear light** dawns: a full-screen `#ffffff`, the only pure white ever shown.
3. The soul's **Reflection** rises, a cyan-on-ink negative of the hero carrying its weapon and
   mask, and strikes. Its blows pass through: they are the soul's own past violence.
4. The outcome depends on what the player does:
   - **Ordinary ending (any run, any input other than Stillness).** The soul tips into rebirth.
     The credits roll, and the next run begins. Bo asks why.
   - **True ending (all 12 Links cut).** The player holds **Stillness for 420 f (7 s)** and
     presses nothing else.
5. On the true ending:
   - The outline dissolves into the light, the HUD fades, and Yid's ledger scrolls back to Day 1,
     blank.
   - Each NPC walks into the light in turn and their lamps go out. Tsel goes last, poling his
     boat across the water into the light.
   - Bo, the next life that no longer has to be born, takes the soul's hand.
   - The credits roll over the Ford: the water perfectly still, reflecting a whole, unbroken
     Wheel.
6. **After the true ending**, runs continue for Vows, codex completion and a post-game line pool.

---

## 4. The Bardo hub: the Ford of Lamps

A drowned monastery courtyard in endless night, built on the inner face of the Wheel's rim.
- **Floor:** ankle-deep, perfectly still water that mirrors everything.
- **Behind it:** the broken stone Wheel, 30 tiles (480 px) across, with the moon behind it.
- **Around it:** butter lamps in niches and faded prayer flags printed with invented glyphs.
- **Map:** one fixed, hand-authored map, 120 × 34 tiles (1920 × 544 px: three screens wide and
  1.5 tall). The camera locks per zone.

### Layout (side view)

```
 y 2 ┌── RIM WALK: 12 alcoves (x20–96), reached by rope lift and wall-jumps ───────────┐
     │                                                                                  │
y 12 │   LAMP CLOISTER (2 storeys)  │   WHEEL COURT: broken Wheel   │ SMITHY (sunk 3)  │ DESCENT
     │   Wen, 49 niches            │   moon, Tsel's boat           │ Kaal, forge,     │ GATE
y 26 │ SHORE ~~~~~~~~~~~~~~~~~~~~~~~~~ mirror water ~~~~~~~~~~~~~~~~~~ masks, pit  ~~~~ │ waterfall
     │ Yid, Bo                                                                          │ into floor
y 34 └──────────────────────────────────────────────────────────────────────────────────┘
       x0      18            46                              78               100     120
```

| Zone | Tiles (x) | Contents |
|---|---|---|
| Shore of Waking | 0–18 | Resurfacing pool. **Yid**, the Mirror (codex, run ledger, memories). **Bo** on the pool rim with its counting beads. |
| Lamp Cloister | 18–46, two storeys | **Wen** and the **49 lamp niches**: each Lamp rank bought lights one niche; 7 burn at the start. Rope lift to the Rim Walk. |
| Wheel Court | 46–78 | The broken Wheel in the background, with the moon behind it. **Tsel's** reed boat drifting through the Wheel's reflected shadow (Vows). The freed animals perch on the Wheel's hub. |
| Rim Walk | x 20–96, y 2–10 | The **twelve alcoves**: dim dioramas that light when their Link is cut. Cool, moonlit. |
| Smithy Under the Stair | 78–100, sunk 3 tiles | **Kaal's** forge (red-orange), weapon rack, mask wall, training pit (6 × 4 tiles; your Echo can be sparred here). |
| Descent Gate | 100–120 | A waterfall that pours *down into the floor*. Stepping through starts day 1 with a 2 s fall past silhouettes of all three realms. |

### Lighting recipe
Colours and intensities are in `palettes.hub` in the JSON.
- **Key:** a low silver-indigo moon behind the Wheel (directional). It drags long spoke shadows
  across the water.
- **Warm fill:** the Lamp Cloister, one aggregated area light for the niches. Each lamp flame is a
  1–2 px emissive pixel flickering on seeded noise at 3–7 Hz. Wen's crown of seven lamps is a
  moving light.
- **Accent:** Kaal's forge (radius 160, flickering), the hub's strongest warm source.
- **Mist:** a 1.5-tile band drifting on the water at 4 px/s.
- **Cyan:** only on the hero and its reflection, including the reflection in Yid.

### Moments of beauty
- The hero's steps leave ripple rings that break and re-form the reflection.
- A moth spirals into each newly lit lamp.
- As the campaign goes on the hub grows *brighter*: more niches, more alcoves.
- At the true ending it goes dark lamp by lamp.

### NPCs (four speaking, one station)

Each NPC gives exactly one system.
- **Relationships** run 0–10. Gifts are 1 Incense, one gift per NPC per run.
- **Beads** are paid at relationships 5 and 10.
- **Keepsakes:** each gift also unlocks the next keepsake on Bo's shelf.

| NPC | Station | Gives | Size (px) | Look | Personality and arc |
|---|---|---|---|---|---|
| **Wen the Lampwright** | Lamp Cloister | **Lamps** (stat meta) | 18 × 30 | A hunched old woman in faded maroon robes, wearing a crown of seven lit lamps | Dry, kind, counts everything. She reads the "hearing" to new arrivals, as the Bardo Thodol is read to the dead (**SOURCED**: https://en.wikipedia.org/wiki/Bardo_Thodol). She stayed because she is afraid to go. |
| **Kaal the Smith** | Smithy | **Weapons, Aspects, mask fitting** | 40 × 56 | A four-armed asura with one arm of stone, a leather apron, lit from below by the forge | Laconic and ashamed: he forged the spokes that bind the Wheel. His arc is learning to unmake. |
| **Tsel the Ferryman** | Wheel Court | **Vows** (wagers), the Fisher mask | 20 × 38 | A straw hat, a small lantern where his face should be, poling a reed boat | Sly; bets on everything. He is the rival the soul let drown. His arc ends when the soul remembers. |
| **Bo, the Counting Child** | Shore | **Keepsakes**, the death count | 14 × 20 | Small, with a too-big bone mask and a string of 108 counting beads longer than its body | Always hungry, always polite, full of questions. The twist: Bo is the soul's next life, waiting to be born. |
| **Yid, the Mirror** (station) | Shore | **Codex, run ledger, memories** | 48 × 64 | A tall bronze-framed obsidian mirror whose reflection lags two frames | Calm and unsettling. Speaks in the second person and quotes your own ledger. |

---

## 5. Run structure

| Days | Place | Notes |
|---|---|---|
| 1 | Wheel Well | The dive, with the clear-light flash. No combat. |
| 2–16 | **The Hungry Lanterns** (preta) | Boss on day 16 |
| 17–32 | **The Burning and the Freezing** (naraka) | Hot half 17–23; the floor breaks on day 24; cold half 25–32; boss on day 32 |
| 33–48 | **The Gilded Wilt** (deva) | Boss on day 48 |
| 49 | **The Hub of the Wheel** | The Knot |

- **Fixed anchors in each realm.** Realm day 1 is the realm's first day: Preta 2, Naraka 17,
  Deva 33.
  - realm day 2: a Light Shrine (a free boon);
  - realm day 6: a Mask Hall (pick up a second mask, a past life's remains). That is day 7, 22
    or 38.
  - boss day − 2: a shop (day 14, 30 or 46);
  - boss day − 1: an antechamber (rest corridor).
- **No anchor falls on Naraka's day 24**, the Breaking Floor.
- **Naraka's shop and rest rooms are both cold-half templates.** In the hot half, a Dull rest
  reward is a heal shrine pickup inside a combat template.
- **The other days** are drawn from the realm's templates, with seeded wave composition, decor,
  hazard timing, door positions and mirroring.
- **Forks.** About half of exits offer two doors. Each door glows with its reward:
  - **Bright doors** (a dazzling emissive doorway with an edge flare) lead to a boon, an elite, a
    Union boon (else Merit), or a Bead chance. Bright rooms have +1 enemy wave.
  - **Dull doors** (a soft, low-saturation glow) lead to healing, Joss, a shop, a rest room or an
    Incense offering. Each Dull room taken adds **1 Pull**. At the Knot, each Pull makes the
    rebirth doors pull 3% harder.
- **Timing.** Combat rooms take 40–60 s, reward, shop and rest rooms 10–20 s, bosses 2–3 min.
  - Full clear: **28–35 min**.
  - Early death: 8–15 min.
- **Pick cadence.** 12–16 boon picks per full clear, about one choice every 90 s.
- **Rooms are hand-authored templates**: an ASCII tile grid plus spawn, light and decor-zone
  markers, with seeded variation. Full procedural generation is cut.
- **Room sizes.** Rooms are 23 tiles tall at minimum (one screen plus half-tile slack). The camera
  clamps to room bounds. Boss arenas are exactly 40 × 23 tiles with the camera locked, and there
  is never zoom.

### 5.1 Echo of your last self
- The room and day where you last died holds your **Echo** next run. It carries:
  - your last weapon and mask;
  - 2 of your last boons;
  - 60% of your last max HP.
- **Look:** the hero painted in Mirror Water ramps, with cyan eyes.
- **Brain:** the player controller driven by AI input.
- **Reward for killing it:** 50% of the Joss you lost there, as Merit, plus a pick of 1 of its 2
  boons.

### 5.2 Realm afflictions (one rule each; Stillness answers all three)

| Realm | Rule | Numbers (JSON `run.realm_afflictions`) |
|---|---|---|
| Preta: **Craving** | 25% of Joss drops are false (a 3 x 3 px vermilion flicker, 12 f of every 24, with one rising smoke pixel). A false mote never flies to you: it lies where it fell and burns you for 6 only if you walk onto it. Mirage pools look like water from more than 64 px away and are slag up close (8 per 0.5 s). Stillness shows which half are true water (heal 5). Carry more than 300 Joss and Needle-Necks hunt you first at +20% speed. | `preta_craving` |
| Naraka: **Ire** | Each hit taken adds 12 Ire (max 100). At 50+ you deal ×1.3, but enemies you kill revive once after 240 f, telegraphed by a 60 f cold-wind gust (Sañjīva). Ire decays 10/s after 60 f without attacking, and 40/s in Stillness. | `naraka_ire` |
| Naraka cold half: **Frost** | Standing still outside warm light builds Frost 10/s. At 100 you are Frozen for 60 f. So you take Stillness *inside brazier light*. | `naraka_frost` |
| Deva: **Drowsiness** | Pollen and garlands add 20 per touch. At 100 you sleep for 90 f and take ×1.5 damage. Stillness drains 40/s (it is wakeful stillness, not sleep). The Lamp-Bearer's light blocks it. | `deva_drowsiness` |

---

## 6. The realms

Every realm has its own pieces:
- one painted tile family (Naraka shares iron across its halves);
- a palette row in `DESIGN_LOCK.json`;
- 3 enemies and a boss;
- **one signature effect** no other realm has.

Elites are a regular enemy with a 1 px emissive halo, ×2.5 HP and one seeded trait: shielded,
splits on death, swift, or hazard trail.

### 6.1 Realm I: The Hungry Lanterns (preta realm; craving; rooster)

- **Mythic basis.** Pretas suffer an insatiable hunger; where humans see clear water, pretas see a
  river of pus and filth. Tradition gives them huge bellies and needle-thin throats (**SOURCED**:
  https://en.wikipedia.org/wiki/Preta). They are shown *suffering*, not evil, and freed enemies
  rise as a mote of light.
- **Mood.** A night market built into an ossuary:
  - skulls in niches holding butter lamps;
  - sagging strings of red paper lanterns;
  - stalls selling food that turns to ash.

  Cramped, warm, smoky and greedy. Densest of the three, and closest to Emberwick's density, but
  with its own warm/cool identity.
- **Signature effect:** incense smoke that takes the colour of every light it crosses, inside
  dithered god-ray wedges.
- **Palette.** `palettes.preta`: soot, bone ochre, lantern vermilion, incense smoke, rust copper,
  grave moss, mirage silver.
- **Lighting recipe.**
  - Ambient: smoke teal at 0.10.
  - Key: cold blue-grey god-ray wedges from street grates far above, with dust and smoke in the
    beams.
  - Warm accents: swinging vermilion paper lanterns (radius 56) whose shadows swing with them, and
    aggregated skull-niche lamps.
  - Fog: toward `#2b3a3d`, so the near plane reads warm and the far plane cool.
- **Terrain.** One-way skull shelves, lantern strings to swing on, abacus-bead lifts, collapsing
  offering tables, and smoke vents that lift you 6 tiles.
- **Hazards.** Ash pits, inhaling floor-mouths, swinging censers, mirage pools, false Joss.

| # | Room archetype | Kind | Tiles |
|---|---|---|---|
| 1 | Lantern Street: a long arena under three lantern strings | combat | 64 × 23 |
| 2 | Ossuary Stack: a climb up skull shelves and smoke vents | vertical | 26 × 46 |
| 3 | Grate Well: a tall room under one god ray; enemies drop in | combat | 40 × 34 |
| 4 | Ash Stair: a diagonal descent over ash with Brokers above | traversal | 80 × 30 |
| 5 | Mouth Market: a floor-mouth gauntlet | gauntlet | 96 × 23 |
| 6 | Mirage Fountain Court: dry fountains, mirage pools, Stillness | combat | 48 × 23 |
| 7 | Bell Cistern: ring three bells to drain the ash floor mid-fight | combat/puzzle | 44 × 28 |
| 8 | Offering Hall: collapsing tables | elite | 44 × 23 |
| 9 | Pawn Shop of Bones | shop | 32 × 23 |
| 10 | Incense Garden: a healing censer | rest | 32 × 23 |
| 11 | Mother's Larder | boss | 40 × 23 |

**Set pieces**
- A seated preta statue 200 px tall whose belly is a lit furnace. You run through its ribs.
- A bridge whose lanterns light one by one as you cross, each one a real light.

**Enemies**

| Enemy | Size | HP | Verb | Telegraph | Weakness |
|---|---|---|---|---|---|
| **Needle-Neck** | 24 × 38 | 60 | **Lunge-Bite**: the neck shoots 64 px and steals 10 Joss | 400 ms: the neck S-coils and the mouth pulses Wrath | Let Go: it stops 120 f to eat dropped Joss. A missed bite sticks its neck for 40 f (×2 damage). |
| **Lantern Moth** | 20 × 16, flyer | 20 | **Ignite Dive**: a straight dive that leaves burning paper | 333 ms: wings fold and its light doubles | One hit kills it. It is a moving light, so the room darkens when it dies. It dives at the brightest light, your heart included. |
| **Bone Broker** | 30 × 42 | 90 | **Toll**: 3 coins that ricochet once | 500 ms: the abacus rattles | Its frontal abacus shield blocks. Hit it from behind, or plunge to split the abacus. |

**Boss: Mother of Hunger** (day 16, 1800 HP)
- **Form.** Only her **head (120 × 100)** and **two hands (64 × 80)** are actors. Her belly fills
  the far plane as a furnace lit from inside, so her breathing changes the room's light.
- **P1 (100–66%).**
  - **Hand Slam:** its shadow grows for 667 ms.
  - **Gulp Vortex:** the mouth glows, then pulls 60 px/s for 90 f. Each swallowed Joss mote heals
    her 1%.
  - **Coin Rain:** 12 coins, each landing spot shimmering on the ceiling first.
- **P2 (66–33%).** She tears down the hanging offering bell.
  - **Bell Drop:** the bell's shadow, then a ground wave you must *jump*.
  - **Furnace Arc:** an ember sweep.
  - **Gorge:** she swallows a lantern, and the room falls to your heart-light for 8 s.
- **P3 (below 33%), Starving.**
  - The room drops to lamplight, and her eyes are the only light.
  - **Starving Bites:** a floor bulge, then a jaw rises.
  - A constant 40 px/s pull.
  - **Counter:** Let Go 50 Joss (or all you carry, if less) and she stops for 2 s, hands slumped,
    taking ×1.5.
- **Defeat.** A brass **rooster** bursts from her belly and flies to the hub Wheel. She shrinks to
  a small preta that eats one offered grain and fades into light.

### 6.2 Realm II: The Burning and the Freezing (naraka; aversion; snake)

- **Mythic basis.** Buddhist hell-schemes pair eight hot and eight cold narakas (**SOURCED**:
  https://en.wikipedia.org/wiki/Naraka_in_Buddhism). We use four of them:
  - **Sañjīva**, the "Reviving" hell: beings tear each other apart and a cold wind restores them.
  - **Kāḷasutta**: wardens mark bodies with a black line, then cut along it.
  - **Avīci**: "without interval".
  - The cold hell named for the blue lotus, **Utpala**.

  All four are **SOURCED** on that page.
- **Mood.** The realm splits vertically.
  - **Hot half (days 17–23):** glowing iron foundries, slag rivers, chain-hung crucibles. Light
    comes from *below*.
  - **Day 24:** the floor breaks and you fall into the cold half.
  - **Cold half (days 25–32):** Utpala, a vast cavern of violet-blue translucent ice. Frozen
    sinners show inside the walls, their skin split like petals, and the cracks glow coral: the
    only warmth besides the wardens' braziers. Vast, silent, cruel.

  The swing between halves is the biggest warm/cool contrast in the game.
- **Signature effect:** translucent ice. A second paint layer of figures shows through ice tiles,
  mixed into emissive at 30% under a scrolling caustic light cookie. The hot half adds heat
  shimmer (1 px integer offsets on emissive regions only).
- **Palette.** `palettes.naraka`:
  - iron, molten and ash (hot);
  - abyss ink, lotus ice, frost lavender, bloodlotus coral and moon steel (cold).

  The ice is kept violet-blue, **never cyan**.
- **Lighting recipe.**
  - **Hot half:**
    - ambient near black (0.05);
    - slag rivers are emissive area lights that light *upward*;
    - foundry mouths are strong orange points with hard shadows thrown up onto the ceiling,
      pulsing on a 2 s sine.
  - **Cold half:**
    - a cold blue-white directional key through the ice ceiling as a caustic cookie;
    - braziers are the only warm lights (radius 96) and are both refuge and ambush point;
    - shadows are tinted Abyss Ink, warm-edged near braziers.
- **Terrain.**
  - Hot: conveyor grates, swinging crucibles, steam vents that launch you, collapsing slag crust.
  - Cold: slick ice (friction 0.15), chains to climb, frozen waterfalls you slash into 6 s
    ledges, thin ice.
- **Hazards.** Slag (25 damage and a knockback to the last safe tile), black-line cuts, revived
  enemies, Frost, black water (freezes you 1 s), and icicles (a 20 f shake, then a floor shadow).

| # | Room archetype | Half | Kind | Tiles |
|---|---|---|---|---|
| 1 | Foundry Floor: conveyor grates, Ire showcase | hot | combat | 56 × 23 |
| 2 | Crucible Chain: a climb on swinging crucibles | hot | vertical | 28 × 46 |
| 3 | Line Hall: a Linewright gauntlet | hot | combat | 48 × 23 |
| 4 | Slag Run: an escape over a rising slag river (the Avīci set piece) | hot | traversal | 100 × 23 |
| 5 | The Breaking Floor (day 24): a hot ceiling over a cold floor; the fall | both | transition | 40 × 46 |
| 6 | Ice Plain: braziers and wind | cold | combat | 60 × 23 |
| 7 | Frozen Falls: ledges you slash | cold | vertical | 28 × 46 |
| 8 | Brazier Gate: hold the brazier against waves | cold | elite | 44 × 23 |
| 9 | Warden's Kitchen: a brazier kitchen in the ice | cold | shop | 32 × 23 |
| 10 | Hot Spring Under Ice | cold | rest | 32 × 23 |
| 11 | Coil Chamber | both | boss | 40 × 23 |

**Set pieces**
- **Avīci:** in Slag Run the flames close behind you "without interval". The whole screen behind
  the player is fire.
- **Day 24:** a long fall past the underside of the hot hell into the ice.
- **The Coil in the walls:** a colossal serpent coils *inside* the cold half's walls, visible
  through the ice in every room, and its eye opens as you near its lair.
- **The far plane:** thousands of frozen figures, all facing away.

**Enemies**

| Enemy | Size | HP | Verb | Telegraph | Weakness |
|---|---|---|---|---|---|
| **Ox-Skull Warden** | 44 × 40 | 160 | **Charge** to the wall; it cannot turn mid-charge | 600 ms: it paws the ground and its nostrils glow Wrath | Hitting a wall stuns it 120 f, and it takes ×1.5 |
| **Linewright** | 28 × 42 | 110 | **Measure and Cut**: snaps a black line across the room at any angle, then cuts along it | 750 ms: the line draws in, then turns Wrath for its last 10 f. The line is the telegraph: jump or leave. | Cut its cord reel from behind: it can no longer lay lines and flails in melee |
| **Lotus Penitent** (cold half) | 30 × 40 | 70 | **Bloom**: a ring of 8 ice petals at 3 tiles, or on death | 600 ms: the coral cracks brighten and spread, with a creak | Inside warm light it thaws: it takes ×2 and cannot bloom |

**Boss: The Divided Coil** (day 32, 2800 HP)
- **Form.** A serpent 320 px long, half molten iron and half black ice, split nose to tail. Most of
  it moves *behind translucent ice walls*; only the head (40 × 32) and some coils break through.
- **Arena.** The left half is a hot foundry and the right half black ice, with braziers on two
  ledges.
- **P1.**
  - **Breach Strike:** a crack-line in the ice, then a Wrath eye rim (400 ms) and a lunge. The
    hot side leaves burning ground and the cold side an ice slick.
  - **Tail Sweep:** frost spreads along the ledge it will sweep.
- **P2 (66%), Grudge.**
  - Every hit you landed in the last 10 s is replayed as a black line at the same spot, 1 s
    later. Fight cleanly.
  - The walls close in 2 tiles.
  - **Ice Spit:** 5 shards.
  - Broken scale segments re-attach if your Ire is 50+.
- **P3 (33%), Bite Its Own Tail.**
  - The tail rises toward the mouth (667 ms), the ring rolls across the arena, and you dash
    through its centre in a 12 f window.
  - **Shed Skin:** the hollow skin repeats each attack 1 s later.
- **Defeat.** It lets go of its tail and uncoils into a thin line of light, and the **snake** goes
  to the hub.

### 6.3 Realm III: The Gilded Wilt (deva realm; ignorance; pig)

- **Mythic basis.** The god realm is the most pleasant rebirth and still inside the cycle
  (**SOURCED**, Bhavacakra page). The fading of a god's garlands as the sign of its fall is
  **RECALL**. The trap is bliss.
- **Mood.** A heaven at the end of its time: marble terraces and floating islands at endless
  golden dusk, gold halos, wilting rose-and-lilac garlands. Beautiful, drowsy and wrong. It looks
  like the safest realm and has the hardest enemies.
- **Signature effect.** A dusk-gradient sky that *sets* in two rooms (Gate of Dusk and the boss),
  driven by the key light's colour. Also three layers of petals that brown as they fall, and a
  reflecting sky-pool (mirror water reused).
- **Palette.** `palettes.deva`: marble ivory, antique gold, dusk rose, wilt lilac, decay umber,
  celestial jade. Bloom k is 0.5 here against 0.35 elsewhere, so it feels like *too much*.
- **Lighting recipe.**
  - Ambient lilac at 0.18.
  - Key: a huge low sun behind the far plane, giving golden backlit rims on every edge, with
    shadows in Wilt Lilac.
  - Accent: a pale violet uplight from the sky-pool under the lotus pads, and pulsing halos.
- **Terrain.** Marble islands that sink at 2 px/s while you stand on them, silk canopies you
  bounce on, wind lifts, lotus pads on the sky-pool, and gold chains.
- **Hazards.** Sleep pollen (drowsiness), falling statue heads, and sunbeam lines that burn 4 per
  0.5 s.

| # | Room archetype | Kind | Tiles |
|---|---|---|---|
| 1 | Terrace Garden: wilting trees | combat | 56 × 23 |
| 2 | Sinking Isles | traversal | 80 × 30 |
| 3 | Bell Tower: wind lifts and silk canopies | vertical | 28 × 46 |
| 4 | Hall of Halos: sunbeam lines | combat | 48 × 23 |
| 5 | Sky Pool: lotus-pad combat over the mirror | combat | 60 × 23 |
| 6 | Gate of Dusk: the sun sets as you cross | gauntlet | 100 × 23 |
| 7 | Banquet of Sleepers: sleeping guards wake | elite | 44 × 23 |
| 8 | Bazaar of Nectar: prices are paid in HP | shop | 32 × 23 |
| 9 | Sleeping Chamber: a full heal costs one boon | rest | 32 × 23 |
| 10 | Withered Orchard: trees drop boons | treasure (Bright) | 40 × 23 |
| 11 | Throne of Sweet Sleep | boss | 40 × 23 |

**Set pieces**
- The giant sleeping face of a crowned, garlanded king fills the far plane, shedding gold leaf like
  snow. It is Moha's own face, and never a Buddha head or religious statue.
- A waterfall of light falls *upward*.

**Enemies**

| Enemy | Size | HP | Verb | Telegraph | Weakness |
|---|---|---|---|---|---|
| **Gilded Sentinel** | 40 × 56 | 200 | **Parry**: counters frontal hits with a 20-damage slash | 333 ms: a halo glint, then the guard is held | Hit it from behind, or in its 30 f recovery after a counter. Below 50% its gold has peeled and it takes ×1.5. |
| **Halo Singer** | 24 × 28, flyer | 70 | **Song Ring**: an expanding ring with a gap on the side away from it | 600 ms: a Wrath ring outline grows while the halo is raised | Dash through the gap. A plunge Grounds it. |
| **Garland Swarm** | 40 × 24 (12 flowers) | 60 | **Lull**: +20 drowsiness per touch | 300 ms: every petal turns toward you | Dashing through scatters it and kills 3 flowers. Burn deals ×2. |

**Boss: Moha, the Sleeping Sovereign** (day 48, 3800 HP)
- **Form.** A radiant seated king, 160 px tall, on a golden throne with the sun behind him and a
  sky-pool mirror floor.
- **P1, Asleep.**
  - **Dreams:** 3 translucent dream-copies of earlier enemies fight for him. Each dream you kill
    deals 6% of his max HP.
  - **Snore:** the belly swells (667 ms), then the exhale is a fog wave (+40 drowsiness unless you
    are in Stillness).
  - **Golden Orb:** slow and growing.
- **P2 (66%).** His golden mask cracks to show a **boar**, and he stands.
  - **Waking Charge:** a hoof scrape (750 ms), then a full-room charge.
  - The **sun sets in real time**: the key light lerps from gold to lilac over 60 s.
- **P3 (33%), the Hunt.**
  - Darkness. He is a boar silhouette lit only by his fading halo, hunting your **heart-light**.
  - Stillness dims the heart to 30% radius, so he loses you and charges the last noise instead.
  - Hits from Stillness deal ×2.
- **Defeat.** He sighs and shrinks to a sleeping piglet of light, and the **pig** goes to the hub.

---

## 7. Day 49: The Hub of the Wheel and the Knot

**The arena** is 40 × 23 tiles, camera locked.
- **Place:** the Ford seen from inside the Wheel.
- **Floor:** a disc that turns, carrying the player at 30 px/s.
- **Edge:** six dull rebirth doors glow around it.
- **Behind:**
  - the twelve Rim scenes glow in parallax;
  - the vast fingers of the Wheel-Holder grip the rim, and nothing more of the figure is ever
    seen;
  - every lamp the player has lit in the hub burns at once.

**The Knot** (5400 HP; see `bosses.the_knot`). The pig, snake and bird of the Wheel's hub, the
snake and bird coming out of the pig's mouth (**SOURCED**, Bhavacakra page).

**P1, Three Poisons.**
- The rooster, the snake and the pig, in reduced 56 px forms, chase each other's tails around the
  ring.
- They reuse their realm-boss telegraphs.
- Damaging one speeds up the one behind it by 10%, so wild attacking spins the Wheel faster.

**P2 (66%), The Knot.** They bite on and become one ring-beast, 160 px across.
- **Spoke Slam:** the 12 spokes light in sequence as Wrath lines.
- **The Pull:** one dull door brightens and pulls (60 px/s, +3% per Pull). Entering it ends the
  run as a rebirth.
- **Mirror of Karma:** 2 Echoes of your own previous deaths join the fight.

**P3 (33%), Unknotting.** The disc stops turning, and attacks no longer hurt the Knot. Each
segment lets go only to its realm's answer:

| Segment | Answer |
|---|---|
| Pig | **Stillness** for 2 s beside it |
| Rooster | **Hold Let Go for 3 s** beside it. It drops up to 30 Joss, and holding it with an empty purse still counts. |
| Snake | **5 s without attacking, with Ire at 0**, beside it. Ire is live in this fight, as in Naraka. |

Meanwhile all six doors pull together and the spokes keep sweeping.

**Stillness tests the hero's own input-driven velocity.** Motion from the door pull is ignored,
so the pull cannot break a hold. The doors stop pulling when the clear light dawns. When all three let go, the
Knot falls apart into three small ordinary animals, the clear light dawns, and the ending of §3
plays.

---

## 8. The protagonist: the Nameless

### Size and body
**32 px tall, 14 px wide** (2 tiles, about 9% of screen height).
- **Collision box:** 12 × 28. **Hurtbox:** 8 × 24.
- **Proportions:** head 8 px, legs 15 px, 4 heads tall.
- **Why not Emberwick's size.** Emberwick's hero is about 19 px (MEASURED by four R1 agents).
  That suits quiet exploration, but at that size a wind-up moves 2–3 pixels.
- **Why not bigger.** At 32 px, the weapon, shoulder turn and foot plant can each be posed, and
  bosses of 96–160 px still fit one screen.
- **The environment stays at Emberwick density.** Only actors scale up.

### Look (from V)
- **Cloak:** a narrow ink cloak (`#1a1626`) flaring to a triangular hem.
- **Mask:** bone-white (`#e9e0c9`) with two **soul-cyan** eye slits (`#7ff6ff`).
- **Scarf:** a long soul-cyan scarf, 3 px wide, trailing 18–30 px as a **6-segment verlet chain**.
  It always shows the direction of motion.
- **Heart-light:** a cyan heart glowing through a gap in the cloak. It is a real point light
  (`#2fd3e0`), **radius 72 px at full HP shrinking to 32 px at 10%**. Health is how much of the
  world you can see.
- **Masks:** the equipped mask is painted over the bone mask in Hero Bone ramps, so the bright
  value stays.
- **Silhouette test:** in pure black it reads as a hooded triangle with a streamer.
- **Dual-value rule:** the hero holds both the darkest values (the ink cloak, darker than any lit
  midground) and the brightest (mask and cyan, brighter than any non-emissive environment pixel)
  in every frame.
- **Outline:** a 1 px outline in `#0d0b14`, one step darker than its darkest fill, never pure
  black.

### Moveset
All numbers are in `player.tuning`.

| Move | Spec |
|---|---|
| Run | 140 px/s; 6 f to full speed, 4 f to stop; air control ×0.65 |
| Jump | v0 390 px/s; rise gravity 1070, fall gravity 1700. Full jump **4.24 tiles, apex f21** (DERIVED). Release cuts vy ×0.4. Coyote 6 f, buffer 6 f, corner correction 6 px, silent auto-mantle of 6 px. |
| Double jump | v0 320 → +2.82 tiles from apex; a cyan ring bursts below the feet |
| Wall slide and jump | Slide at 70 px/s after a 6 f stick; jump (240, 360) px/s away, with a 9 f lock |
| Dash | 72 px over 10 f, i-frames f1–8, 24 f cooldown, one per airtime. It is refilled by landing *or by landing a hit*, and it passes through enemies. |
| Drop-through | Down + jump; one-way platforms are ignored for 12 f |
| Attack | Weapon combo (§9.1). Light hitstop 3 f, finisher 6, heavy and plunge 8, crit and elite kill 10. Dash cancels any recovery frame, and the combo index survives a dash. |
| Air attack and air stall | Hitting in the air sets vy to at least 0, once per airtime |
| Plunge | Down + attack in the air: 6 f hover, then a 600 px/s dive. A 1.5-tile shockwave, ×1.5 if the fall was over 6 tiles. It pogos 40 px off enemies. |
| Special | Weapon-specific; costs 1 Ember (max 3, one regenerates every 240 f) |
| Skill | The active mask's skill (§9.2) |
| Swap | Change masks: the incoming mask performs a **swap strike** (25 damage, 12 f invulnerable); 300 f cooldown |
| **Stillness** | Hold Down while grounded and nearly still for 30 f. Reveals illusions in a radius growing to 96 px, drains Ire and drowsiness 40/s, dims the heart-light to 30%. The ending's verb. |
| **Let Go** | Down + Interact drops 10 Joss/s. Feeds Needle-Necks, counters Mother of Hunger, unknots the rooster. |
| Interact | Doors, NPCs, pickups |

**Being hit**
- 54 f of i-frames, blinking every 4 f.
- A 14 f input lock and a (140, 120) px/s knockback.
- 3 hits within 60 f force an eject.
- 80% of each hit becomes **Fading** health. It drains at 10 HP/s after 30 f, and dealing damage
  wins back 15% of the damage dealt.
- **Bardo Breath (1 per run):** at 0 HP the world slows to 25% and turns to the Bardo grade for
  150 f. Land any hit to revive at 30%.

### Animation list
The frame and tick counts are in `player.animations`. The hero is a procedural rig rasterised at
1× (animation research §2), with secondary motion simulated: scarf, cloak hem, bead charms.

| Clip | Frames | Notes |
|---|---|---|
| idle | 4 | |
| idle_fidget | 6 | |
| stillness | 6 | Loop: the cloak settles, the scarf floats, the heart pulses |
| run_start | 2 | |
| run | **10 × 2 ticks** | Stride 23 px, at most 1.6 × leg |
| run_stop | 3 | |
| turn | 2 | |
| jump: takeoff, rise, apex, fall | 1 / 2 / 2 / 2 | |
| double_jump | 5 | |
| land | 3 | |
| land_heavy | 4 | |
| dash | 3 + hold | With 3 afterimages |
| wall_slide | 2 | |
| wall_jump | 2 | |
| air_attack | 4 | |
| plunge | 4 | |
| combos per weapon | 4–6 per hit | |
| special per weapon | 6–8 | |
| mask_skill | 6 | |
| swap_strike | 6 | |
| let_go | 4 | |
| hurt | 2 | |
| knockdown_getup | 6 | |
| bardo_breath | 4 | Loop |
| death | 9 | Kneel; the heart gutters; it dissolves to cyan motes |
| resurface | 8 | Out of its own reflection |
| interact | 4 | |
| well_dive | 6 | |

---

## 9. Systems

### 9.1 Weapons (Kaal; one per run)

| Weapon | Reach | Combo damage | Frame data (startup / active / recovery, f) | Special (1 Ember) | Unlock |
|---|---|---|---|---|---|
| **Ferry Pole** | 44 px | 10 / 10 / 18 | 5/3/10 · 6/3/12 · 9/5/22 | **Vault**: plant and vault 5 tiles, 20 damage below | Default |
| **Twin Sickle-Moons** | 26 px | 6 ×4, then 10 | 3/2/6 ×4 · 6/3/16 | **Crescent Throw**: both blades boomerang 112 px, 14 per pass | 1 Bead + 100 Merit |
| **Millstone** | 40 px arc, armoured (poise 40) | 24 / 36 | 12/5/22 · 16/6/30 | **Grind Down**: a slam with a 4-tile shockwave, 40 damage | 1 Bead + 150 Merit |
| *Kite-Line* (cut-first) | 112 px | 8 / 8 / 14 | 6/4/10 · 6/4/12 · 10/6/20 | **Kite**: a hovering kite lashes 6 per 0.5 s for 6 s | Only if time allows |

Each weapon has 3 **Aspects**: data, not art, unlocked at Kaal once Link 2 is cut. They are
listed in the JSON.

### 9.2 Masks and skills (past lives; Skul's swap)
- **Carrying.** You carry 2 masks: one chosen at the hub, the second found in the realm's Mask
  Hall (a past life's remains).
- **The skill slot.** Each mask's skill *is* the skill slot. Swap performs the swap strike.

| Mask | Skill | Cooldown | Effect | Unlock |
|---|---|---|---|---|
| Ox | **Gore** | 480 f | 96 px charge over 18 f with super armour, 28 damage | Default |
| Lamp-Bearer | **Wayside Lamp** | 720 f | Places a real light (radius 80) for 480 f. It burns enemies 3 per 0.5 s, blocks drowsiness, counts as warm light against Frost, and draws Lantern Moths. | Default |
| Monkey | **Mimic** | 600 f | A clone copies your next 3 attacks at 60% | Link 3 |
| Hawk | **Stoop** | 540 f | Leap 3 tiles, then a dive-kick for 36 damage and 1 Weight | First Coil kill |
| Closed Lotus | **Closed Lotus** | 960 f | 120 f invulnerable and rooted; heals 4; pushes enemies 32 px on opening | Reach the Gilded Wilt |
| Fisher | **Gaff** | 360 f | A 128 px hook pulls light enemies in, or you to heavy ones; 12 damage | Tsel relationship 5 |

### 9.3 Boons: the Five Lights
- A Light Shrine or Bright boon room shows **3 boons from one Light**.
- **Rarity:** Common, Rare or Radiant (70 / 25 / 5%), which scales the main number ×1 / ×1.5 / ×2.
- **Slots:** Attack, Special, Dash, Skill and Swap hold one boon each. Passives stack.
- **Union boons** need one boon from each parent Light, and only appear after Link 6.
- Every number is in `DESIGN_LOCK.json → boons`.

**Status effects** (one per Light)

| Light | Colour | Status | Rule |
|---|---|---|---|
| Fire | red | **Burn** | 2 damage every 30 f for 180 f, up to 5 stacks |
| Water | green | **Chill** | −10% speed per stack. At 5 stacks the target is **Frozen** for 120 f. A finisher, heavy, plunge or swap strike on a Frozen enemy **Shatters** it for ×2.5. |
| Wind | white | **Resonance** | +1 per hit. At 6, a chime hits up to 3 enemies within 64 px for 15. |
| Sky | blue | **Mark** | +50% crit chance against the target. When it dies, the Mark jumps to the nearest enemy within 128 px. |
| Earth | yellow | **Weight** | +25% poise damage per stack (max 4). At 4 stacks the target is **Grounded**: flyers crash for 90 f and walkers are knocked down for 60 f, then immune for 240 f. |

**The 24 boons** (Common values; see the JSON for Rare and Radiant)

| Light | Attack | Special | Dash / Swap / Skill | Passive |
|---|---|---|---|---|
| Fire | **Kindling Strike**: +1 Burn per hit | **Ember Vault**: the special applies 3 Burn | **Pyre Step** (dash): a fire trail for 120 f | **Lamp Oil**: Burning enemies explode on death, 20 damage within 48 px |
| Water | **Frostbite Edge**: +1 Chill per hit | — | **Hail Swap** (swap): the swap strike Freezes for 90 f | **Rime Skin**: when hit, 2 Chill on the attacker and −20% damage taken for 120 f. **Glacier Heart**: Shatter ×3.5. |
| Wind | **Temple Chime**: hits add 2 Resonance | **Ringing Vault**: the special chimes on hit, 15 | **Flag Step** (dash): the first attack after a dash +50% and +2 Resonance. **Echo Toll** (skill): skills add 6 Resonance. | — |
| Sky | **Empty Hand**: every 4th hit Marks; crits ×2.5 | **Last Rites**: the special deals ×2 to enemies below 30% | **Open Sky** (dash): the dash deals 12 and Marks | **Vast Mind**: Ember regenerates every 180 f |
| Earth | **Stone Fist**: finishers and heavy hits +60% and +2 Weight | — | **Landslide Swap** (swap): pulls 64 px and +2 Weight | **Grounding**: plunge quake 24 within 64 px, +1 Weight. **Mountain Seat**: −20% damage taken while still. |

**Union boons**

| Union | Lights | Effect |
|---|---|---|
| **Steam Wake** | Fire + Water | Burn on a Chilled enemy makes a steam cloud: 5 per 0.5 s for 180 f, and it blocks projectiles |
| **Funeral Sky** | Fire + Sky | Crits add 2 Burn; Burning enemies take +25% crit damage |
| **Thunder of Bells** | Wind + Sky | Chimes always crit on Marked enemies |
| **Monsoon Field** | Water + Earth | Each second of standing still adds a 10 HP shield, up to 30 |

**Example builds**
- **Millstone + Water:** Chill with the swap, then Shatter with the slam.
- **Sickle-Moons + Sky:** Mark with dashes, then crit with the flurry.
- **Ferry Pole + Wind + Fire:** the Vault chimes the room and Burn finishes it.

### 9.4 Currencies

| Currency | Kept? | Earned | Spent |
|---|---|---|---|
| **Joss** (burnt-offering paper; **SOURCED**: https://en.wikipedia.org/wiki/Joss_paper) | No (lost on death) | Kills 1–3, Joss rooms 60–100, the Echo | Shops: boon 120–180, heal 60, reroll 40 |
| **Merit** | Yes | 3 per room cleared, elites 5, bosses 40 / 60 / 80 / 150, Echo payback, new-Weight bonus | Wen's Lamps, Kaal, Link cuts |
| **Beads** | Yes (rare) | Each realm boss 1, the Knot 2, NPC relationships 5 and 10, elites 10% | Link cuts (1 each), weapon unlocks |
| **Incense** | Yes | Realm bosses 1, the Knot 2, Dull offering rooms 1 | NPC gifts; each gift also opens the next keepsake |

### 9.5 Metaprogression
**Wen's Lamps** are stats bought with Merit.
- They can be re-lit (refunded and re-spent) for free.
- Each rank lights one of the 49 hub niches.

| Lamp | Per rank | Ranks | Cost (Merit) |
|---|---|---|---|
| Steady Flame | +10 max HP | 5 | 20 / 40 / 80 / 120 / 160 |
| Second Breath | +1 Bardo Breath | 2 | 120 / 240 |
| Swift Wick | +1 air dash | 1 | 150 |
| Fortune | +25 starting Joss | 4 | 20 / 40 / 60 / 80 |
| Clear Sight | +1 boon reroll per run | 3 | 60 / 120 / 180 |
| Resolve | +5% damage above 80% HP | 4 | 30 / 60 / 90 / 120 |
| Long Wick | +15% heart-light radius | 2 | 60 / 120 |
| Kinship | The Echo returns +25% | 2 | 50 / 100 |

**The Twelve Links** are features and story, on the Rim Walk.
- Each costs 1 Bead plus 40 to 400 Merit (rising).
- Each lights its alcove's diorama and returns one memory.
- The rim images of the blind person, the potter, the monkey and the corpse are **SOURCED**
  (Bhavacakra page). The other eight link names and images are standard iconography (**RECALL**).

| # | Link (image) | Unlocks |
|---|---|---|
| 1 | Ignorance (a blind person) | Stillness reveal radius and speed +50% |
| 2 | Formations (a potter) | Kaal forges Aspects |
| 3 | Consciousness (a monkey) | The Monkey mask |
| 4 | Name and form (people in a boat) | +20 max HP. Tsel's memory. |
| 5 | Six senses (a house with six windows) | Door lights show the room after next |
| 6 | Contact (an embracing couple) | Union boons |
| 7 | Feeling (an arrow in the eye) | +4 f hurt i-frames; Fading converts 90% |
| 8 | Craving (a drinker) | Let Go refunds 20% as Merit; mirages flicker visibly |
| 9 | Grasping (a fruit-picker) | Mask Halls offer 2 masks |
| 10 | Becoming (a pregnant woman) | +1 Bardo Breath |
| 11 | Birth (a birth) | Start runs with a random Common boon. Bo's memory. |
| 12 | Old age and death (a corpse carried) | **The name**; unlocks the true ending's hold |

**Pacing (ESTIMATE).**
- An average failed run pays about 60–150 Merit; a full clear about 450.
- All Lamps cost 2,120 Merit, and the Links 2,370 plus 12 Beads (sums of the JSON costs).
- Full unlock takes about 25–35 runs, which matches the Hades-like target from G.

### 9.6 Heat: Tsel's wagers (Vows)
- Unlocked after the first clear. Weight goes up to 24.
- A clear at a new highest Weight pays 20 × Weight Merit.
- The vows: Hunger, Haste, Many, **Darkness** (every light radius −25%: the renderer as
  difficulty), Sharp Lines, Thin Throat, No Breath, Pull, Haunted, and Judged (each boss gains a
  move). Numbers are in the JSON.

### 9.7 Keepsakes (Bo's shelf, one per run)
Cracked Bowl (+25 max HP), Paper Boat, Salt Knot, five Light tokens (Red Thread, Green Pebble,
White Feather, Blue Bead, Yellow Clay), Bo's Counting Stone, and Wen's Wick-End.

### 9.8 Rewards per room

| Room | Door | Reward |
|---|---|---|
| Combat | Bright | Boon (1 of 3 from one Light) |
| Combat | Bright, gold-edged | Union boon if eligible, else 15 Merit |
| Elite | Bright, flaring | Boon at Rare or better, 5 Merit, 10% Bead |
| Combat | Dull | Joss 60–100, or heal 25 |
| Shop | Dull | Spend Joss |
| Rest | Dull | Heal 40%, or raise one boon's rarity |
| Offering | Dull | 1 Incense |
| Mask Hall | Fixed | A second mask |
| Antechamber | Fixed | Heal 20% and a Joss pile |
| Boss | — | Merit, a Bead, Incense, a memory flag (first kill) |

---

## 10. Art direction: painted in code, lit in real time

### What the quality bar teaches
These were measured or read from the five Emberwick captures.
- **Grid and palette.** The game is drawn at 640×360 and upscaled 2× (an exact grid), with 88–89
  colours per frame. Saturation is low, and only emissives are saturated.
- **Composition.**
  - A near-black **foreground frame**: ceiling teeth, drips and corner foliage cover about 10–15%
    of the frame.
  - **Three or four parallax planes**, each lighter and less saturated with distance.
  - Huge pale vertical forms in the far plane.
  - **Many small warm lights**, each with a visible halo.
  - **One-pixel catenaries** (cables, vines) crossing every plane.
- **Density.** Micro-detail breaks every horizontal edge: moss lips, drips, chains.
- **Where we go further.** The bar's hero vanishes in dark rooms (heartroot), so ours carries a
  light and owns a reserved hue. The bar has no reflective water, volumetric smoke, coloured
  shadows or moving set pieces. We add one signature effect per realm.

### Pixel elements
Per rendering.md §1.1:
- The `color` texture holds RGB plus a **material id** in alpha.
- The `data` texture holds relief height, emissive, and normal x/y.

Materials (the material table holds specular, gloss, rim and flags):

| Material | Height behaviour | Shading |
|---|---|---|
| Stone, marble | Bevelled blocks, 2–3 steps, chipped edges | Diffuse, low specular |
| Wood, bone | Grain along the growth axis; porous bone | Diffuse; bone has a warm rim |
| Cloth, garland | Soft 1-step folds | Wrap lighting (foliage-wrap flag), no specular |
| Metal: iron, brass, gold leaf | Hammered dents | Tight 1–2 px specular in albedo colour (metal flag) |
| Ice | Flat facets, cracks as height valleys | Broad specular, sparkle, translucent interior layer |
| Water | Surface line plus body | Reflection and refraction (rendering.md §5.5) |
| Slag, lamps, lanterns, halos, heart | Flat | Emissive; feeds a light |
| Smoke, fog | None | Lit at 60% by the plane; never shadowed per pixel |
| Foreground silhouettes | — | Unlit flag, fogged toward near-black |

### Lighting
- One directional key per room, plus at most 32 analytic lights in view, at most 16 of them
  casting shadows (polar 1D maps), plus a sky shadow map.
- Lamp flames are emissive pixels feeding a few aggregated lights.
- Bloom is half-res dual-Kawase, added *before* the OKLab palette snap, so halos become crisp
  palette rings. k is 0.35, and 0.5 in the Gilded Wilt.
- Per-layer world-anchored Bayer dither with a dead zone. Per-realm grade as a 3×3 matrix.

### Parallax
Five planes, whole-pixel offsets:

| Plane | Scroll |
|---|---|
| Sky | 0.1 |
| Far silhouettes | 0.25 |
| Mid architecture | 0.5 |
| Play layer | 1.0 |
| Foreground frame | 1.3 |

- Fog lerps per plane: far 70%, back 45%, mid 20%.
- The foreground frame covers 8–15% of the screen and is always near-black.

### Readability colours
- **Soul-cyan** `#2fd3e0` is reserved for the hero, its effects and its reflection. No environment
  colour may sit within 35° of its OKLab hue at a chroma above 0.06.
- **Wrath magenta** `#ff2bd6` is reserved for wind-ups and active hitboxes. No environment colour
  within 35° of its hue may exceed chroma 0.16.
  - A **body rim pulse** means dash through or away. The pulse is every 4 f, with a steady-glow
    accessibility option.
  - A **floor line or decal** means jump or leave.
- **Pure white** `#ffffff` is used only for the 2 f hit flash and the clear light.
- **Pickups** are pearl `#fff6e0`.

### Consistency rules
1. **Every light has a painted emitter, and every emitter casts a real light.** There is no
   invisible fill except ambient.
2. **Every room has a warm and a cool light, and at least one moving light.**
3. **Actors get a 1 px outline** one step darker than their darkest fill, never pure black.
   **Tiles never get outlines**; height defines their edges.
4. **Play-layer non-emissive pixels stop at ramp step 4.** Step 5 is for highlights, far glow and
   light cores, so the hero's mask and pickups always sit on top.
5. **The play layer is the most saturated plane.** Saturation drops at least 20% per plane away
   from it. Emissives spend the saturation budget: at most 10% of screen pixels may be above 60%
   saturation.
6. **Detail density:** foreground props carry 1 detail per 4 px, background 1 per 12 px. The
   background is never sharper than the foreground.
7. **At most 3 ramps per prop or character**, plus emissive.
8. **No sub-pixel motion, free rotation or scaling of art.** Rotated poses are re-painted at 1×,
   with angle quantisation.
9. **Wall glyphs are invented and geometric**, never legible as any real script.
10. **Every telegraph is an emissive change**, so it reads in the darkest room through the
    lighting pass, and it is paired with a sound on its first frame.
11. **Warm means near and alive, cool means far and still.** The exception is the Gilded Wilt,
    where the warm sun is the lie.

---

## 11. Audio direction

- **All synthesised in code** with WebAudio. Generated audio is reference only, like images.
- **One drone bed per place, plus an adaptive combat layer.** Stems crossfade; they never
  hard-cut.

| Place | Tempo | Palette |
|---|---|---|
| Ford of Lamps | Free | Singing-bowl drone, water drips, lamp crackle, Wen's counting murmur |
| Hungry Lanterns | 72 BPM | Dry plucked string, wooden clappers, market murmur. Combat adds frame drum and a double-reed line. Phrases stop one note short (hunger). |
| Naraka, hot half | 120 BPM | Synthesised anvils on the downbeat, a growling brass drone |
| Naraka, cold half | 60 BPM | Near silence: wind, ice creak, a struck bell decaying over 10 s. Combat adds a throat drone. |
| Gilded Wilt | 84 BPM | Bright bells, celesta plucks, birdsong, all detuning and slowing the longer you stay |
| Hub of the Wheel | 96 BPM | The three realm motifs in counterpoint, collapsing to one held tone at the clear light |

**Rules**
- Every telegraph sounds on its first frame.
- Freed enemies resolve their death sound to a major interval.
- The heartbeat layer drops in pitch as the heart-light dims.
- Lamp lighting is a soft rising pluck.
- No real liturgy is sampled or imitated word for word.

---

## 12. Build tiers (depth over breadth)

| Tier | Content |
|---|---|
| **P5 vertical slice** | Hero with the Ferry Pole. Ox and Lamp-Bearer masks. The Ford's Shore and Lamp Cloister. Hungry Lanterns rooms 1, 3 and 6. Needle-Neck and Lantern Moth. 4 Fire boons. The death → resurface → Echo loop. One Wen lamp. |
| **Must** | Full Hungry Lanterns and Mother of Hunger. The whole Ford. Door lights and the run spine. Five Lights × 4 boons. Wen's Lamps. Bardo Breath. The dialogue matcher with about 120 lines. |
| **Must** | Naraka (both halves) and the Coil. The Gilded Wilt and Moha. The Knot and both endings. The Twelve Links. Sickle-Moons and Millstone. 6 masks. |
| **Should** | Union boons, Vows, keepsakes, Aspects. The set pieces (Avīci, day-24 fall, the sunset). |
| **Cut-first** | Kite-Line, the Bell Cistern puzzle, the Withered Orchard, the post-game line pool |
| **Cut** | Full procedural room generation, a fourth realm, parry |

---

## 13. Respect rules (binding on all art, text, prompts and code)

1. **No sacred figure is fought, killed or mocked.** That covers the Buddhas, the 100 peaceful and
   wrathful deities, and Yama, who is never shown as a monster. Yama is architecture.
2. **The deities become lights.** The Five Lights are abstract coloured radiances, never figures.
3. **Enemies are original beings.** They are embodiments of afflictions, suffering beings and
   impersonal machinery. Hungry ghosts and hell-beings suffer; many are freed rather than
   destroyed.
4. **No real mantra, scripture or ritual object as a weapon or skill.** That rules out the vajra,
   phurba, kapala, prayer wheel, khatvanga and ritual bell in the player's hands. Wall glyphs and
   flag prints are invented.
5. **No monk caricatures.** Hub NPCs are fellow dead souls with their own histories.
6. **The pig, rooster and snake are teaching symbols, not deities**, so they may be bosses.
7. **Named beings of living traditions are not used as fodder.** Hence the Halo Singer, not a
   gandharva, and the Ox-Skull Warden, not Ox-Head.

---

## 14. Open questions

- **Title.** Trademark and search check for "Forty-Nine Days" (a 2011 Korean drama is titled
  *49 Days*).
- **Hero height.** It is locked at 32 px, against Emberwick's ~19. The blind A/B at P5 must
  confirm that rooms still read vast.
- **Hot-half variety.** Naraka's hot half (days 17–23) has only two enemy types, the Ox-Skull
  Warden and the Linewright, plus elites. Watch for repetition. A third hot-half enemy is the
  first addition if playtests call for one.
- **Run length.** 49 rooms rely on 10–20 s reward rooms. If full clears run past 35 minutes,
  realms drop to 13 days each and the count is renumbered.
- **Audio.** Is all-synthesised audio a hard constraint, or may generated SFX ship? This file
  assumes synthesised only.
