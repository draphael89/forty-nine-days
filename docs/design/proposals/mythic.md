# Proposal: Mythic Fidelity

Angle: the Bardo Thodol and the Bhavacakra (Wheel of Life) are not set dressing here. They are the
rules. Every realm's affliction becomes its hazards and enemy verbs, karma and merit are the
currencies, the 49 days are the length of a run, and the ending is recognising the clear light,
not killing a god.

**Labelling.** Mythic facts are marked **SOURCED** with a URL, or **RECALL** when they come from
standard iconography I know but did not re-fetch this session. Every design number (pixels, frames,
damage, costs, tile sizes) is an **ESTIMATE**: a starting value for tuning, with its basis given
once per table. Screen maths throughout: 640x360 internal = **40 x 22.5 tiles** of 16 px.

Sources used:
- Bhavacakra: https://en.wikipedia.org/wiki/Bhavacakra (hub animals, Yama as impermanence, four rim images)
- Bardo: https://en.wikipedia.org/wiki/Bardo (49 days, the six bardos, the clear light at death, element dissolution)
- Zhitro: https://en.wikipedia.org/wiki/Zhitro (100 deities: 42 peaceful, 58 wrathful)
- Naraka in Buddhism: https://en.wikipedia.org/wiki/Naraka_in_Buddhism (eight hot and eight cold narakas, Sañjīva, Kāḷasutta, Avīci)
- Preta: https://en.wikipedia.org/wiki/Preta (insatiable hunger, the river seen as pus and filth)
- Bardo Thodol: https://en.wikipedia.org/wiki/Bardo_Thodol ("liberation through hearing during the intermediate state")

---

## 0. Respect rules (binding on every later section)

1. **No sacred figure is an enemy.** Buddhas, the 100 peaceful and wrathful deities, and Yama are
   never fought, killed, mocked or shown as monsters. Yama appears only as a presence: the hub is
   built inside a wheel held by hands too large to see whole. The peaceful and wrathful deities
   become **lights**, abstract coloured radiances named for the five elements, never figures.
2. **Enemies are original beings**: embodiments of afflictions (craving, aversion, unknowing),
   beings suffering in their realm, and impersonal machinery. Pretas and hell-beings are shown as
   *suffering*, not evil. Many enemies are freed rather than destroyed: on defeat they rise as a
   mote of light and their death sound resolves to a major interval.
3. **No real mantras, scripture text or ritual objects as weapons.** No phurba, vajra, bell, prayer
   wheel or khatvanga in the player's hands. Script on walls is invented glyphwork, not Tibetan
   text. Music never samples or imitates real liturgy word-for-word.
4. **No monk caricatures.** Hub NPCs are fellow dead souls with their own histories, not "wise
   lamas".
5. **The three animals at the hub are teaching symbols, not deities**, so they may be bosses. The
   source's summary list says "pig, rooster and snake", and its detail section calls the third
   animal a *bird*, "an Indian bird that is very attached to its partner" (**SOURCED**,
   Bhavacakra). I keep a **rooster** for silhouette readability and note the variant in the lore
   codex.

---

## 1. Titles, pitch, cosmology, narrative loop

### Title options
1. **FORTY-NINE DAYS**: the length of the bardo (**SOURCED**: "seven times seven days", Bardo
   page) and the length of one run. This is the strongest option.
2. **THE DULL LIGHT**: names the game's central temptation (section 6, "Bright and Dull").
3. **WHEEL OF BECOMING**: a literal gloss of *bhavacakra* (**SOURCED**, Bhavacakra page).

**Pitch:** *A nameless soul has 49 days between death and rebirth. Fight down through the realms its
own hunger, hatred and confusion have built, and learn to stop flinching from the light.*

### Cosmology
- The world is the Wheel. Its four rings (**SOURCED**, Bhavacakra) map onto the game:
  - The **hub** (the three poisons) is the final arena.
  - The **second ring** (beings rising on a light path and falling on a dark one: **RECALL**) is
    the run's Bright/Dull choice system.
  - The **six realms** are the levels.
  - The **rim** (the twelve nidanas) is the metaprogression tree.
- Death holds the wheel. Yama "represents impermanence" (**SOURCED**). In the game this is
  architecture and weather, never a character.
- **Why three realms, and where the other three live.** The three poisons map onto the three lower
  realms:
  - **delusion/pig → animals**
  - **craving/rooster → pretas**
  - **aversion/snake → hells**

  This pairing of poison to lower realm is **RECALL**: a common teaching mapping, and some lists
  pair hells with anger rather than aversion. Descending through the three lower realms in their
  traditional order (animals, hungry ghosts, hells: **RECALL**) gives a natural difficulty curve
  and a poison per act. The upper three are not cut. They are relocated:
  - **Human realm = the hub.** The traditional teaching that a human birth is the precious one from
    which liberation is possible (**RECALL**) is why the soul only "wakes" there and why it has a
    human-shaped body there.
  - **Asura realm = the heat system.** Jealous, endless war becomes the opt-in difficulty vows
    (section 6): you choose to make your run a war.
  - **Deva realm = the false ending.** Days 44-48 are a golden pleasure realm that is easy and
    lovely and must be left (section 3, "The Garland Terrace").

### Narrative loop
- **Each run is one bardo of 49 days. Each room is one day.**
  - Day 1 is the moment of death, played when the soul dives into the Wheel Well. The **clear
    light** dawns for about two seconds of near-total white (**SOURCED**: the clear light of death
    follows element dissolution, Bardo page).
  - On early runs the player cannot act during it. The screen burns out and the soul "blacks out",
    as the source says of those who do not recognise it, and comes to in the first realm room
    (day 2). This flash happens only at the Well. A death in a realm plays the dull-lights
    interstitial below instead.
  - Days 2-15 are the Animal realm, 16-29 the Preta realm, 30-43 Naraka, 44-48 the Garland Terrace
    and 49 the Hub of the Wheel. Run length: 49 rooms × 40 s ≈ 33 min (ESTIMATE: Hades-like run
    length, assuming a 40 s average room).
- **At each death**, the soul is pulled toward a rebirth.
  - A 3-second interstitial shows the six dull realm lights. The one matching the cause of death
    pulses: you died to a hungry ghost, so the dull preta light tugs at you.
  - You wake on the hub's Waking Shore. The death is written in the **Mirror**: the run's ledger of
    kills, freeings, merit dedicated, and Bright or Dull choices.
- **What the soul learns.** The soul has no name. It recovers **twelve memories**, one per nidana,
  each unlocked by cutting that link on the Rim (section 6). Together they reconstruct one life:
  - a river ferryman who hoarded passage money (craving);
  - who let a rival drown (aversion);
  - and who never let himself see what he had done (delusion).

  The three poisons are his three sins. The memories are told as six- to ten-line vignettes painted
  as dioramas in the Rim alcoves.
- **How NPC dialogue evolves.** Each NPC line is chosen by priority from keyed conditions:
  `(deathCount, lastDeathRealm, lastKiller, relationship 0-10, memoriesRecovered, flags)`.
  - Every NPC has death-specific lines for each realm boss and a "you came back faster" line for
    deaths before day 10.
  - Each NPC has a 10-step arc in which they come to understand something about their own failure
    to move on.
  - An NPC leaves the bardo when their relationship reaches 10 (10 Wicks given) and the memory
    linked to them has been recovered (Reader: link 12, Potter: 2, Migme: 1, Monkey: 3). Each
    departure is a 15-second scene of them walking into bright light, and the hub gets quieter.
- **The ending: breaking the cycle.**
  1. Beat the Knot at the Hub (day 49) with all 12 links cut, and the clear light dawns again.
  2. Pressing any action other than Stillness (move, jump, attack, dash) tips you back into rebirth:
     the ordinary ending, credits, then a new run.
  3. Holding **Stillness** (Down, section 4) for **7 seconds** in the white, pressing nothing else,
     ends the game for good. The soul's outline dissolves into the light, the HUD fades, and
     the Mirror's ledger scrolls backward to Day 1, blank.
  4. A one-line codex entry confirms the recognition.

  There is no final "kill". The last boss is never killed. The Knot is unknotted.

---

## 2. The Bardo hub: "The Threshold"

The hub sits on the inner face of the Wheel's second ring, a crescent-shaped vault. Side view.

**Footprint: 120 x 45 tiles** (3 screens wide, 2 tall; ESTIMATE: room for seven zones, and the
walk from respawn to gate is about 12 s at the 2.6 px/f run speed: 1920 px / 2.6 / 60). The
camera scrolls on both axes.

| Zone | Tile span (x, y from top-left) | What it is |
|---|---|---|
| Waking Shore | x 0-24, y 30-45 | Respawn. A shallow pool of grey mist-water lit from below by a dull, comfortable glow. The soul re-forms here, knee-deep, in a 90-frame rise animation. |
| Lamp Hall | x 24-52, y 26-45 | Long hall of stepped shelves holding about 300 butter-lamp flames (emissive 1-px flames, each its own flicker phase). The Reader lives here. Warm hub centre. |
| Potter's Kiln | x 52-72, y 30-45 | A sunken workshop with a wheel and a kiln mouth. The kiln is the strongest warm light in the hub. Vessel (weapon) selection and shaping. |
| Mirror Gallery | x 72-90, y 22-38 | A tall black obsidian mirror, 6 x 10 tiles, in a niche. It shows the soul's reflection lagging two frames. The heat station (Vows) and the run ledger. |
| The Rim Walk | x 20-96, y 2-20 | An upper arc of 12 alcoves, one per nidana, reached by ladders and wall-jumps from the Lamp Hall. Each alcove holds a dim diorama that lights up when that link is cut. Cool moonlit zone. |
| Monkey's Orchard | x 96-108, y 18-30 | One gnarled tree hung with glowing fruit. The trader lives here. |
| The Wheel Well (descent gate) | x 108-120, y 0-45 | A vertical shaft through the hub's floor. Looking down you see the realms' dull lights far below as a 4-layer parallax of tinted fog. You jump in, and the run starts with the clear-light flash. |

**Landmarks and lighting.**
- Far background: two dark mountain-ridge silhouettes curve in from the left and right edges at
  parallax 0.1. These are the Holder's fingers on the wheel's rim; the figure is never shown whole.
- Key light: cold blue-white moonlight from high gaps in the Rim Walk (a directional light with
  shadows).
- Fill: the warm mass of butter lamps (many small point lights, each radius 24 px, plus one
  aggregated area light of radius 160 px).
- Accent: the kiln (orange point light, radius 96 px, flickering).
- Haze: four parallax fog planes, lightest furthest back, matching Emberwick's value stepping.
- As NPCs leave for the light, their zones' lamps go out. The finished hub is darker, quieter and
  more beautiful.

### NPCs (4 plus the Mirror)

| Name | Role and nidana link | Look (px at 640x360) | Personality | Gives |
|---|---|---|---|---|
| **Old Tsomo, the Reader** | Reads the "hearing" aloud to new arrivals, as the Bardo Thodol is read to the dead (**SOURCED**: title gloss). | 30 px tall, seated cross-legged on a lamp shelf. Grey wrap and a bundle of loose pages; her face is lit only from below by lamps. | Dry, kind, impatient with self-pity. Stayed because she is afraid to go. | **Verses**: before each descent, pick 1 of 3 passive run-blessings (e.g. +15% max HP for days 1-15). Upgrades with relationship. |
| **Kesang the Potter** | The potter shaping vessels is the 2nd nidana, volitional formation (**SOURCED**, rim image). | 34 px, broad, clay-stained forearms, kiln-lit from one side. Always mid-motion at the wheel. | Gruff, works while talking, believes in practice over talk. Killed someone in anger in life. | **Vessels** (weapons) and their 3 **Shapings** each. Spend Clarity to unlock. |
| **Migme, the Walker Who Won't Look** | The blind person is the 1st nidana, ignorance (**SOURCED**, rim image). | 36 px, tall and thin, eyes wrapped in cloth, walking a slow loop of the Rim Walk with a staff. | Knows every realm by touch and sound. Arc reveal: he is not blind; he refuses to look. At relationship 10 he unwraps his eyes. | **Realm lore** (codex), **Omens** (pick a run seed modifier: e.g. "more Bright rooms in the Preta realm"), and route hints. |
| **Chitter, the Monkey** | The monkey grasping fruit is consciousness and grasping, the 3rd and 9th nidanas (**SOURCED**, rim images). | 18 px, perched in the orchard tree, a gold-ringed tail, eyes that glint. | Restless, funny, compulsive gambler, always grabbing the next branch. | **Fruit**: random relics for Merit, with one reroll per visit. Takes **Wick** gifts like the others. |
| **The Mirror** (station) | Recall of the Lord of Death's mirror of karma in bardo judgment scenes (**RECALL**). Shown only as a mirror. | A 6 x 10 tile obsidian slab. The reflection's eyes stay lit a frame too long. | Speaks in the second person, quoting your own ledger numbers back to you. | **Vows** (heat), the **run ledger**, and the final-ending tally. |

Gifts: each NPC accepts a **Wick** (one per room type "Offering", section 6). At 10 Wicks, their
departure scene unlocks.

---

## 3. The underworld realms

**Recommendation: three realms plus the hub, plus a short fourth "false ending" strip (5 rooms) and
a final arena.**
- Three realms carry the three poisons. The Garland Terrace is cheap: one palette, two room
  archetypes and no new enemy types, since it reuses peaceful versions of earlier enemies.
- Each realm: 14 rooms drawn from 10-12 room archetypes (10, 11 and 12 respectively), 3 enemy
  types plus elites and 1 boss.
- Room size: rooms are 2-4 screens (80-160 x 23-45 tiles; ESTIMATE: Dead Cells-style
  medium-length rooms keep 40 s clears).

### Realm 1: The Grazing Dark (Animal realm · delusion · pig)

- **Mythic basis.** Beings driven by instinct, fear and appetite, unable to see past the moment
  (**RECALL**: the animal realm's suffering is described as ignorance and being preyed upon).
- **Mood.** A drowned, overgrown forest-cave at night. Huge roots, mist to the knees, eyes in the
  dark. Closest of the three to Emberwick's mossy warmth, so it is the on-ramp.
- **Affliction → mechanics: Unknowing.**
  - Low-lying fog hides the floor and pits.
  - Bioluminescent lures look like safe lamps.
  - Enemies hunt by **sound**: landing, dashing and heavy attacks emit noise rings.
  - **Stillness** (stand still and hold Down for 0.5 s) thins the fog in a 96-px radius and reveals
    lures for what they are.

**Palette ramps (dark → light):**
- Root bark: `#0d0f0c #1c211a #2e3527 #46503a #66704f #8f9670`
- Moss: `#10180f #1d2c18 #2f4524 #4a6533 #6f8a45 #a3b862`
- Mist teal: `#0b1414 #15262a #23403f #3a5f5a #5e8580 #9bbab2`
- Mud: `#140e0a #261a12 #3b291b #573d28 #7a573a`
- Eye/lure amber (emissive): `#4a2a08 #8a5410 #d08a1e #f2bd4a #fff0b0`
- Spore cyan (emissive): `#0f3a3a #1f6b66 #39a89a #7fe0cc #d4fff4`

**Lighting recipe.**
- Very low ambient: about 0.06 luminance, cool teal.
- Key: soft cyan shafts from cracks above (directional, angle 70°, through two volumetric fog
  bands).
- Warm accents only from lures and beast eyes. These are deceptive: warm here means danger.
- The player's heart-lamp (section 4) is the main honest light.

**Terrain and traversal.** Root arches (one-way platforms), mud that slows by 40% and muffles noise
(a trade-off), vines to climb, floating fog that must be Stillness-cleared, and herds' stampede
paths that rearrange breakable roots.

**Hazards.** Hidden pits under fog, lure lamps over spikes, sinking mud.

| # | Room archetype (10) |
|---|---|
| 1 | Root Cathedral: tall vertical climb through arch roots |
| 2 | Mist Flats: flat, fog-floored, burrower ambush field |
| 3 | Stampede Run: horizontal chase, herd behind you |
| 4 | Lure Gallery: ceiling of anglers over spike beds |
| 5 | Wallow: mud basin, sound-muffled stealth fight |
| 6 | Hollow Log: tight tunnel, 3 tiles high |
| 7 | Spore Grotto: Bright reward room, cyan light pillar |
| 8 | Drinking Pool: Dull reward room (heal) |
| 9 | Elite Den: one elite herd leader |
| 10 | Sow's Wallow: boss arena |

**Set pieces.**
- A day-6 stampede: 30 herd-shades pour through the midground. The scale is sold by a second herd of
  100 or more silhouettes running in a parallax plane behind it and by screen shake. The camera keeps
  the fixed 640x360 view.
- A day-12 lure garden where every lamp but one is a mouth.

**Music and ambience.** Slow 60 BPM. Low bowed-string drones on D, wooden knocks, breathing beds,
distant animal calls pitched down. Combat layer adds a muffled frame drum. Everything is
synthesised in code.

**Boss: Moha, the Dreaming Sow** (original embodiment of delusion)
- **Size and arena.** 96 x 64 px, asleep in a 40 x 22 tile bowl arena with a mud floor and three
  root platforms.
- **Phase 1, Sleep.** The Sow never wakes. Its **dreams** bubble up as 3 dream-shapes (copies of
  realm enemies, translucent) that fight you. Each dream killed lands a hit on the Sow.
  - Telegraph: the snore inhale, 40 frames, swells the belly.
  - The exhale is a fog wave that refills the arena; Stillness clears it.
- **Phase 2, Rolling Over (50%).**
  - Body-roll across the arena. Telegraph: dust and a 30-frame shudder at the start side. Dodge by
    jumping onto root platforms.
  - Mud slam: 4 mud geysers, each with a 24-frame bubbling ground mark.
- **Phase 3, Half Awake (25%).**
  - The eyes open a slit. The Sow now hunts by sound like its realm.
  - Charge toward the last noise ring. Telegraph: an ear twitch plus a 20-frame head drop.
  - Hits land double while you are silent (Stillness then strike).
- **Defeat.** The Sow sighs, shrinks to a sleeping piglet of light and drifts upward. It drops a
  Nidana Bead.

| Enemy | Size | Look | Signature verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| **Mire Burrower** | 24x16 | Eyeless mole-thing of root and mud, one pale wet snout | **Ambush**: erupts under the last noise source | Ground bulge plus dirt flecks for 30 f | Burrowed until noise within 80 px; erupts, bites, re-burrows after 90 f | Mud-muffled approach; Stillness shows its bulge |
| **Herd-Shade** | 32x28 | Elk-like shade with antler-roots and glowing amber eyes; groups of 3-5 | **Stampede**: the herd charges in a line, following the leader | Lead stamps twice, a bellow, and a dust plume for 36 f | Flocking: leader targets the player, followers copy it with a 12 f delay | Kill the leader, the rest scatter for 3 s |
| **Lure-Angler** | 20x40 (hanging) | Ceiling-hung pale body with a long thread ending in a warm lamp | **Lure**: its lamp pulls the player 1.5 px/frame toward it within 64 px | Lamp brightens and the thread tightens over 20 f before the snap-bite | Static; bites when the player is under it; the lure always on | Stillness reveals the thread; hit the body, not the lamp |

### Realm 2: The Thirsting Bazaar (Preta realm · craving · rooster)

- **Mythic basis.** Pretas suffer an insatiable hunger, and where humans see a river of clear water,
  pretas see it flowing with pus and filth (**SOURCED**, Preta page). The traditional image of tiny
  mouths and narrow throats on swollen bellies (**SOURCED**: "thin throats", Preta page) becomes the
  enemy silhouette language.
- **Mood.** A vast ruined market under a dust-bronze sky that never rains. Stalls piled with
  treasure that turns to ash or flame when touched. Dry fountains. Long shadows. Strangely
  beautiful.
- **Affliction → mechanics: Craving.**
  - **Pickups bite back.** Merit motes here sometimes turn to embers when you reach them: 25% of
    drops, telegraphed by a 6-frame red flicker if you look closely.
  - **Water is fire.** Fountains and pools are visibly water when you are 64 px or more away, and
    become burning slag when you are close. Stillness shows the truth: some are really water and
    heal 5 HP.
  - **Greed tax.** Carrying over 300 Merit makes Needle-Throats prioritise you and move 20% faster.

**Palette ramps:**
- Sun-dust ochre: `#1a1208 #3a2a12 #5e4520 #8a6a34 #b8954e #e2c47e`
- Bone: `#1c1a16 #3a3630 #5c564c #858070 #b3ad98 #ddd8c4`
- Dusty violet shadow: `#0f0b14 #1e1629 #31243f #4a3859 #6a5578`
- Tarnished brass: `#1a1406 #3d2f0c #6b5214 #a07c22 #d2ac3e #fbe08a`
- Ember (emissive): `#3a0a04 #7a1a08 #c2400e #f07a22 #ffc060`
- Mirage cyan (emissive, the lie of water): `#10303a #1f5866 #3a8f9c #78c8cf #c8f4f4`

**Lighting recipe.**
- Hot dust-bronze key light from a low sun far behind the bazaar (a directional backlight at 15°
  above the horizon). It gives long shadows toward the camera and rim-lights every silhouette.
- Cool violet ambient in shade.
- Mirage pools emit cool cyan until they flip to ember.
- Shop lanterns are honest warm pools of light.
- This realm owns the strongest warm/cool split: hot backlight against cool shadow.

**Terrain and traversal.** Awning platforms that tear after 40 frames of standing, coin-avalanche
slopes (sliding surfaces), hanging scale-pans (weighted platforms: standing on one raises the
other), and chained cauldrons to swing from.

**Hazards.** Mirage pools, ember pickups, collapsing treasure piles, needle-throat grabs from walls.

| # | Room archetype (11) |
|---|---|
| 1 | Stall Row: horizontal market street, awnings above |
| 2 | Scale Hall: weighted pan platforms puzzle-fight |
| 3 | Dry Fountain Court: mirage pool arena |
| 4 | Coin Slope: diagonal sliding descent |
| 5 | Granary Shaft: vertical climb past empty silos |
| 6 | Banquet Hall: tables of food that ignite in waves |
| 7 | Vault: Bright reward behind a mirage-water moat |
| 8 | Real Well: Dull reward room; one true water source (heal) |
| 9 | Merchant's Alcove: shop (Monkey's travelling stall) |
| 10 | Elite Counting-House: elite hoard-crab |
| 11 | Coop of the Unfilled: boss arena |

**Set pieces.**
- A day-20 banquet where a 60-tile-long table ignites dish by dish, left to right, as you run.
- A day-26 dry river where the riverbed's mirage flows at full screen width. With Stillness you see
  the real water is ankle-deep and safe; without it you see fire.

**Music.** 84 BPM, sparse. A dry plucked lute-like timbre, a brass drone with slow beating, coins as
percussion, and wind. Melody fragments never resolve: they always stop one note short.

**Boss: The Gilded Want** (original embodiment of craving, rooster form)
- **Size and arena.** 72 x 88 px. A towering cockerel of hammered tarnished brass whose crop is an
  open bottomless vessel glowing ember-red inside. Arena: 40 x 22 tiles, a round coop floor with
  two scale-pan platforms and a ring of treasure piles.
- **Phase 1, Display.**
  - **Hackle fan**: a 5-feather spread of ember darts. Telegraph: the hackles rise and glow over
    30 f.
  - **Scratch**: a ground rake that pulls all pickups toward its crop. Telegraph: one foot lifts for
    24 f.
- **Phase 2, Hunger (60%).** The crop pulls everything: player (1.2 px/f), pickups, projectiles.
  - Every Merit mote it swallows heals it 1%.
  - Telegraph: crop light swells, about 2 s windup with a rising tone.
  - Counter: drop Merit on purpose (hold Down+Interact: **Let Go**, 10 Merit per second) to feed it
    "nothing". Every 50 Merit let go stuns it for 2 s.
- **Phase 3, Crowing (30%).**
  - A shriek wave shown as a ring expanding at 4 px/f. Telegraph: the head tilts back and the throat
    glows for 20 f. Jump it.
  - **Peck lunges** chain three times, each with a 16-frame neck-coil telegraph.
- **Defeat.** The brass flakes away to reveal a small ordinary bird that flies off. Drops a Nidana
  Bead.

| Enemy | Size | Look | Signature verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| **Needle-Throat** | 18x40 | Emaciated bone-pale figure, swollen belly, pinhole mouth on a long thin neck. Shown sad, not monstrous. | **Swallow**: neck shoots out 80 px and steals 10 Merit (or 1 HP if broke) | Neck pulls back in an S-curve and the eyes widen over 28 f | Approaches the richest target (pickups first, then the player); flees when full | Let a Merit mote drop; it stops to grab it, a free 2 s hit window |
| **Hoard-Crab** | 28x20 | Crab in a cracked treasure-jar shell, coins fused to its legs | **Hoard**: vacuums nearby pickups; each one adds 1 armour pip (max 5) | Shell lid lifts and a suction swirl draws in over 20 f | Patrols piles; turtles up when hit from the front | Hit from behind or break the shell with a heavy attack; drops what it hoarded |
| **Ember-Mouth** | 16x16, swarms of 3-6 | Floating open mouths in cinder halos | **Ignite**: whatever it touches (food, pickups, the player's trail) bursts into flame after 30 f | A floor scorch mark appears where it will burst | Boids-like swarm orbiting the player at 60 px, darting in | Die in one hit; a heavy attack's shockwave snuffs all within 48 px |

### Realm 3: The Burning and the Freezing (Naraka · aversion · snake)

- **Mythic basis.** Eight hot and eight cold narakas (**SOURCED**, Naraka in Buddhism). Three hot
  hells are used directly:
  - **Sañjīva**, the "Reviving" hell: beings attack each other with iron claws, seem to die, and a
    cold wind restores them to fight again (**SOURCED**).
  - **Kāḷasutta**: wardens mark bodies with a black measuring line, then cut along it (**SOURCED**).
  - **Avīci**: "uninterrupted", with no space between the flames (**SOURCED**).

  Cold-hell blister and lotus-splitting imagery is **RECALL**.
- **Mood.** The realm is vertically split. The **upper half** is glowing iron foundries and slag
  rivers. The **lower half**, reached mid-realm by falling through a frozen floor, is a black-ice
  plain under indigo dark where cold splits things open like flowers. The transition room (day 37)
  is half and half.
- **Affliction → mechanics: Aversion.**
  - **Retaliation.** Every enemy hit you take builds **Ire**, visible as red heat on the player
    outline (max 100).
    - At high Ire you deal +30% damage but enemies revive (Sañjīva).
    - Any enemy killed while you have 50+ Ire rises again after 4 s when the cold wind blows. The
      wind is a visible gust: blue streaks plus a howl cue.
    - Killing calmly, with Ire under 50, frees them for good.
    - Ire drains 10 per second while you do not attack. Stillness drains 40 per second.
  - **Black lines.** Kāḷasutta wardens paint telegraph lines across the room before cuts; the
    mythic image *is* the telegraph.
  - **Temperature (cold half).** Standing still outside warm light accumulates Frost, which slows
    you. That is the one place Stillness has a cost, so you plan where to be still: in braziers'
    light.

**Palette ramps:**
- Iron: `#0a0909 #1a1716 #2e2826 #48403b #6b5f57`
- Molten (emissive): `#2a0602 #6a1204 #b42a06 #ea5a10 #ff9a2a #ffe07a`
- Ash: `#151313 #2a2625 #423c3a #605856 #8a807c`
- Black ice: `#05080f #0c1424 #16263f #26405e #3f6688 #7aa6c4`
- Frost white (emissive-ish rim): `#6f8fae #a7c4dc #d8ecf6 #f4fbff`
- Blister rose: `#2a0c14 #561c2a #8a3446 #c05a6a #e8949e`

**Lighting recipe.**
- *Hot half:* light comes from below. Slag rivers are emissive area lights; foundry mouths are
  strong orange points with hard shadows cast upward onto the ceiling. Ambient is near black; heat
  shimmer is a screen-space 1-px vertical wobble on emissive pixels only.
- *Cold half:* a cold blue-white directional key from high above, as if from a distant sky never
  seen. Specular sparkles on ice use the material channel. The only warm light is from braziers and
  the player's heart-lamp.
- Moving from hot to cold is the biggest warm/cool swing in the game.

**Terrain and traversal.**
- Hot: chain-hung crucibles, conveyor grates, collapsing slag crusts, steam vents that launch you.
- Cold: ice (low friction, 0.92 velocity retention per frame), splitting ice floors, and frozen
  waterfalls you wall-climb only where cracked.

**Hazards.** Slag, black-line cuts, revived enemies, frost build-up, falling icicles (12-frame
shadow telegraph on the floor).

| # | Room archetype (12) |
|---|---|
| 1 | Foundry Floor: wide arena, conveyor grates |
| 2 | Crucible Chain: vertical climb on swinging crucibles |
| 3 | Line Hall: Kāḷasutta warden gauntlet |
| 4 | Reviving Pit: Sañjīva arena, wind vents |
| 5 | Slag Run: horizontal escape over a rising slag river |
| 6 | The Fall: transition room, hot ceiling and cold floor |
| 7 | Ice Plain: open wind-swept arena, braziers |
| 8 | Blister Field: cold-half mine-field of blister pods |
| 9 | Frozen Fall: vertical cracked-ice climb |
| 10 | Brazier Rest: Dull reward room (heal, warmth) |
| 11 | Ember Seed: Bright reward room, sealed in ice |
| 12 | The Divided Coil: boss arena |

**Set pieces.**
- A day-33 Avīci corridor: a 6-screen auto-scrolling run where flames close behind you with "no
  space" between them, and the whole screen behind the player is solid fire.
- A day-37 floor collapse: you break through into the cold half in a long fall past the hot hell's
  underside.

**Music.** Hot half: 120 BPM, industrial metal hits made from synthesised anvils, low growling
brass. Cold half: almost silent, with high glassy tones, wind, and the creak of ice.

**Boss: The Divided Coil** (original embodiment of aversion, serpent form)
- **Size and arena.** A serpent 240 px long (body segments of 16 px, head 40 x 32), half molten iron
  and half black ice, the split running nose to tail. Arena: 60 x 22 tiles (1.5 screens, the camera
  tracks the player). The left half is a hot foundry, the right half an ice plain, and the serpent
  coils through both.
- **Phase 1, Strike.**
  - Lunges from either side. Telegraph: the head draws back into an S and the eye flashes the
    colour of the side it will strike from (orange or blue), 24 f.
  - The hot-side strike leaves burning ground; the cold-side strike leaves an ice slick.
- **Phase 2, Grudge (60%).**
  - The serpent remembers. Every hit you landed in phase 1 is replayed back at you as a black-line
    telegraph, 1 s later, in the same place. Be the kind of fighter who did not hit wildly.
  - Ire mechanics apply to its segments: break segments with Ire over 50 and they re-attach.
- **Phase 3, Bite Its Own Tail (25%).**
  - It forms a ring and rolls. Telegraph: the tail rises toward the mouth over 40 f.
  - You must pass through the ring's centre (a dodge window) while it spins: hot and cold arcs
    alternate in damage type.
- **Defeat.** It lets go of its tail and uncoils into a thin line of light.

| Enemy | Size | Look | Signature verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| **Linewright** | 28x40 | Faceless warden of iron plate with a reel of black cord on its back and a long cleaver | **Measure and Cut**: snaps a black line across the room (any angle), then cuts along it | Black line drawn in over 45 f (the line *is* the telegraph); it turns red at 10 f | Keeps 120 px from the player; lays 1-3 lines, then cuts | Cut its cord reel (from behind) and it cannot telegraph, so it panics and flails |
| **The Revived** | 22x34, in pairs | Ash-grey brawlers with iron-claw hands, fighting each other when you are absent | **Revive**: rise again 4 s after death when the cold wind blows, if your Ire was 50+ | Blue wind streaks across the screen plus a howl, 60 f before the revive | Attack each other until the player is within 100 px, then both turn on the player | Kill them calm (Ire under 50) and they are freed; or let them kill each other |
| **Blister Pod** | 20x20 (cold half) | Frost-white swelling bud on the ice, faint rose glow inside | **Bloom**: swells and splits into 8 ice-petal shards | Swells 3 frames per pixel; the rose glow brightens over 50 f; audible creak | Stationary; triggers when the player is within 48 px or on its being hit | Warmth: standing in brazier light or a fire boon melts it harmlessly |

### Days 44-48: The Garland Terrace (Deva realm, the false ending)

- Five rooms of golden terraces above cloud, with pleasant music and no enemies except slow,
  harmless peaceful mirrors of earlier foes.
- Each room offers **two free boons**. But a garland of flowers on the player's head (the deva's
  sign of decline when the flowers wilt: **RECALL**) loses one bloom per boon taken. At zero blooms
  you are dropped back to day 30.
- The test is restraint: take what you need and keep descending.
- Palette: gold `#3a2a08 #7a5a14 #c49a2a #f0d070 #fff6c8`, rose cloud `#4a2a36 #8a5a6a #d4a0a8
  #f8dade`. A soft high key light, bloom-like dither halos, no hard shadows. The one place the game
  is shadowless, which reads as wrong.

---

## 4. The protagonist: "the Ferryman's soul"

**Size: 36 px tall, 14 px wide idle** (2.25 tiles; ESTIMATE).
- I measured the Emberwick hero in `emberwick_mosswake_start.png`: about **19 px tall** at 640x360
  (ESTIMATE: an 80x80 crop scaled 4x, top of the hood to the feet about 152 display px divided by 8).
- That is right for a lamplighter exploration game. It is too small for melee roguelite combat,
  where weapon arcs, 3- to 4-frame anticipation poses, hit-flash and an emissive core all need
  pixels.
- At 36 px the hero is 1/10 of screen height. That leaves room for 64-96 px bosses and keeps
  10 tiles of look-ahead in each direction (ESTIMATE: by eye, close to Dead Cells and Skul
  proportions).
- The environment stays at Emberwick density. Only the actors scale up.

**Look.**
- A slim figure wrapped in strips of pale ash-white burial cloth. The strips are loose at the
  shoulders and trail 6-10 px behind as two cloth ribbons simulated as verlet chains of 5 points.
- The face is a smooth cloth hood with no features, only a **heart-lamp**: a 3x3 px warm-white
  emissive bindu at the chest that is the player's own light (point light radius 80 px). Its
  brightness tracks HP, dimming to radius 40 at low HP.
- One accent: a **vermilion sash** (`#c8321e` to `#f06a3a`) at the waist whose tail streams in
  motion.

**Why it pops in every realm.**
- Ash-white reads against the dark Animal greens, against Preta violet shadows (and stays
  distinguishable from bone `#ddd8c4` because the player's white is cooler, `#e8eef2`, and
  outlined), and against hot iron.
- Vermilion pops against greens, violets and ice.
- In the hot hell, where red sinks, the white body and heart-lamp carry the read.
- A 1 px dark outline (`#0a0a0e`) is kept in every realm.

**Vessels (weapons, from Kesang).** Each has 3 Shapings unlocked with Clarity.

| Vessel | Feel | Combo | Special |
|---|---|---|---|
| **Ferry Pole** (default) | Long reach (48 px), medium speed | 3-hit: thrust, sweep, overhead (damage 10/10/18) | Pole-vault: plant and launch 4 tiles up, damaging on the plant |
| **Twin Sickle-Moons** | Fast, short (28 px) | 5-hit (6 each), last hit launches | Crescent throw: both boomerang through enemies |
| **Grinding Stone** | Slow heavy maul (40 px arc) | 2-hit (22/34), long recovery | Ground slam crater, 96 px shockwave |
| **Kite-Line** | Ranged whip (up to 120 px), low damage | Lash 8/8/14, pulls small enemies in | Kite: a hovering kite turret that lashes for 6 s |

**Full moveset** (ESTIMATE frame counts at 60 Hz, tuned toward Dead Cells and Hollow Knight
responsiveness):
- Run 2.6 px/f, acceleration over 6 f, deceleration over 4 f.
- Jump: variable 3-5.5 tiles, 6 f coyote time, 8 f input buffer.
- **Second Breath** double-jump.
- Wall slide and wall jump.
- Drop-through platforms.
- **Dash**: 18 f, 7 px/f, 12 i-frames, through enemies, 30 f cooldown, air dash once.
- Attack combo (vessel-specific).
- Up-attack, air attack, and **Down-slam** (bounces on enemies).
- Vessel **Special** with a cooldown.
- **Seed** throw (the Hades-cast role): plant a karmic seed that blooms after 40 f into a 64-px
  burst. It is retrieved by walking over the sprout. 2 seeds.
- **Stillness**: hold Down while grounded and not moving for 0.5 s.
  - Reveals illusions in a radius growing to 96 px.
  - Drains Ire and slowly regenerates 1 HP per 3 s up to 30% (cancelled by any damage).
  - It is the ending's verb.
- **Let Go**: Down+Interact drops Merit (Preta mechanic, boss counter).
- Interact.

**Animation list** (frames): idle breathing 8, idle Stillness (cloth floats, heart-lamp pulses) 12,
run 8, run-stop 4, turn 3, jump rise 3, apex 2, fall 3, land 3 (plus heavy-land 5), double-jump
flip 6, wall slide 4, wall jump 4, dash 5 (with 3 afterimages), ledge-grab and pull-up 6, climb
(vine and ladder) 6, three combo sets of 3-5 attacks each (anticipation 2-4, active 1-2, recovery
3-6), up-attack 5, air attack 5, down-slam 6, special per vessel 8-12, seed throw 5, hurt 3,
knockback 4, death (cloth unwinds and drifts up) 16, respawn rise from mist 24, Let Go 6, interact
4, Wheel Well dive 8.

---

## 5. Enemies and bosses: summary and final boss

The three realm rosters and realm bosses are in section 3.

**Elites.** Each realm's elite is the realm enemy at 1.6x size, with a 2-pixel emissive outline and
one extra rule:
- the herd leader summons a stampede;
- the Hoard-Crab starts at 5 armour;
- the Linewright lays 5 lines.

### Final boss: The Knot at the Hub (day 49)

- **Mythic basis.** The pig, snake and bird at the hub, with the snake and bird coming out of the
  pig's mouth and grasping its tail: aversion and attachment arise from ignorance and feed it
  (**SOURCED**, Bhavacakra).
- **Arena.** The hub of the Wheel itself: a ring-shaped floor 30 tiles across, seen side-on as a
  disc whose surface **rotates**.
  - Floor tiles scroll at 0.5 px/f, carrying the player like a conveyor.
  - Six dull realm lights glow at its edge as doors.
  - Behind it, the twelve rim scenes glow in parallax and the Holder's fingers frame the edges.
- **Phase 1, Three Poisons.** Moha (sleeping, spawning dream-fog), the Gilded Want (pulling
  pickups) and the Coil (striking) appear in reduced forms (48-64 px), chasing each other's tails
  around the ring.
  - You damage whichever is in front of you.
  - Their **pursuit order matters**: hitting one speeds up the one behind it by 10%, so wild
    attacking makes the circle faster.
  - Telegraphs are reused from their realm fights.
- **Phase 2, The Knot (50%).** They bite on and become one ring-shaped beast, 160 px across, rolling
  around the hub.
  - **Spoke slams**: 12 spokes (the nidanas) light in sequence, each with a 30-frame glowing line
    telegraph before it sweeps.
  - **The pull**: one of the six dull realm doors brightens and draws the player toward it at
    1 px/f. Entering a door ends the run: it is a death by rebirth.
- **Phase 3, Unknotting (20%).** The ring slows. Attacks no longer hurt it.
  - Each poison's segment unlocks only with its realm's answer: **Stillness** next to the pig,
    **Let Go** next to the bird, and **no attack for 5 s** (Ire drained to its floor: 0, or 25
    under the No Truce vow) next to the snake.
  - Meanwhile all six dull doors pull together, and the spokes keep sweeping.
  - When all three let go, the knot falls apart into three small ordinary animals. The clear light
    dawns, and the ending of section 1 plays.

---

## 6. Systems

### Skills
- The skill slots are fixed verbs, not a skill tree, so every skill stays readable in a 36 px body:
  - **Vessel Special**: one per vessel, on a cooldown; changed by Shapings.
  - **Seed**: the cast slot, 2 charges; changed by Water, Fire and Earth boons.
  - **Stillness** and **Let Go**: the mythic verbs. Both are available from the first run; Rim
    links 1 and 8 strengthen them.
- Boons modify these skills rather than adding new buttons.

### Room rewards: Bright and Dull
In the Bardo Thodol, the being is dazzled by the bright wisdom lights and comforted by the soft dull
lights that lead to rebirth (**RECALL**: the general bright-versus-dull motif is attested by an
edition heading, "Avoiding the Dull Lights to Block Rebirth", found in search results; the mapping
of specific colours to realms **varies between translations and is UNVERIFIED** here, so no
mechanic depends on it).

Every room's exits show their reward as a light, and you choose your next room by its light:
- **Bright exit.** A dazzling, slightly painful light that whites out the doorway; HDR emissive
  with a screen-edge flare as you approach. It leads to a boon room, an elite room or a Nidana Bead
  chance.
  - Bright rooms have +1 enemy wave.
  - Collecting a Bright reward requires holding Interact for 1.5 s while the screen brightens. If
    you are hit during the hold, the hold is cancelled.
- **Dull exit.** A soft, comfortable, low-saturation glow. It leads to healing, Merit, the shop,
  rest or an Offering. Dull rooms are easier.
  - Each Dull room taken adds 1 to the run's **Pull**.
  - At the Knot, each point of Pull makes the dull doors' pull 3% stronger.
  - Comfort now costs you at the end.

### Currencies

| Currency | In-run or persistent | Earned from | Spent on |
|---|---|---|---|
| **Merit** (warm-white motes) | In-run; lost at death unless dedicated | Kills, freeing enemies (freeing gives 2x), room clears | Shop, Monkey's fruit, Well heals |
| **Dedication** | Converts Merit to persistent | At Dedication shrines (one per realm, in Dull rooms) you dedicate Merit: 50% becomes **Clarity**, 50% raises the relationship of an NPC you choose (dedication of merit to others is a real practice, **RECALL**) | n/a |
| **Clarity** (pale blue crystal) | Persistent | Dedication, bosses (40/60/80), freeing elites (5), recognitions (Stillness-reveals of secret rooms, 10) | Vessel Shapings, Rim cuts, Verses upgrades |
| **Wick** | Persistent, gift item | Offering rooms (one per realm), 1 per boss | NPC relationships (10 each) |
| **Nidana Bead** | Persistent, rare | Each boss drops one; every 4th Bright room has a 25% chance | Required, with Clarity, for each Rim cut (12 total) |

### Boons: the Five Lights

The **five element-lights** stand in for the 42 peaceful and 58 wrathful deities (**SOURCED**:
counts, Zhitro page) without depicting them: Space (deep blue), Water (white), Earth (gold), Fire
(red), Air (green). The element dissolution that precedes the clear light is **SOURCED** (Bardo
page). The element-to-colour pairing is a design choice, not a doctrinal claim.

Each boon has a **Peaceful** form (defensive, healing, control) and a **Wrathful** form (offence)
of the same light. You pick the form at pickup. Wrathful forms are locked until the Rim link
"Contact" is cut.

| # | Light | Boon | Peaceful form | Wrathful form |
|---|---|---|---|---|
| 1 | Space | **Open Sky** | Dash leaves a 1 s void that slows enemies 40% | Dash deals 14 damage to everything passed through |
| 2 | Space | **Vast Reach** | Attack range +20% | Combo finisher hits twice (+100% finisher damage) |
| 3 | Space | **No Center** | Stillness radius +50% | Enemies revealed by Stillness take +25% damage for 4 s |
| 4 | Water | **Clear Pool** | Heal 2 HP per room cleared | Attacks apply Soak; soaked enemies take +15% damage |
| 5 | Water | **Mirror Surface** | First hit each room is reflected (blocked) | Reflected hits deal 20 damage back |
| 6 | Water | **Undertow** | Seeds pull enemies 32 px to the bloom | Seed blooms deal +60% damage |
| 7 | Earth | **Rooted** | -30% knockback taken; +10 max HP | Down-slam shockwave 64 px, 20 damage |
| 8 | Earth | **Generous Ground** | +20% Merit from all sources | Every 100 Merit carried gives +5% damage (max +25%) |
| 9 | Earth | **Mountain Patience** | Stillness regen is doubled | Standing still 0.5 s charges your next hit to +80% |
| 10 | Fire | **Inner Heat** | Immune to Frost; Ire decays 2x faster | At Ire 50+ your attacks burn for 12 damage over 3 s |
| 11 | Fire | **Lamp of the Heart** | Heart-lamp radius +50%; lures are revealed without Stillness | Heart-lamp flares on special for a 48-px burst, 24 damage |
| 12 | Fire | **Ember Seed** | Seeds leave a 3 s warm zone (heals 1 HP once) | Seeds explode in fire, +30 px radius |
| 13 | Air | **Second Wind** | +1 air dash | Air attacks +30% damage |
| 14 | Air | **Swift Breath** | Dash cooldown -40% | Each dash grants +10% attack speed for 2 s (stacks 3) |
| 15 | Air | **Shroud Wind** (the player's own cloth ribbons) | Cloth ribbons block one projectile every 6 s | Ribbons lash for 6 damage on every dash |
| 16 | Union: Fire + Water | **Steam** | Soaked enemies under burn are stunned 1 s | n/a |
| 17 | Union: Space + Earth | **Mountain in Sky** | Down-slam from any height creates a 2 s floating platform | n/a |
| 18 | Union: Air + Fire | **Lamp in Wind** | Dash leaves a flame trail, 8 damage per 0.5 s | n/a |

Values are ESTIMATES tuned against base vessel damage of about 10 per hit and enemy HP of 20-80.

### Metaprogression: the Rim (12 nidanas)
Each cut costs Clarity (40 to 400, rising) plus one Nidana Bead. Each cut lights its alcove's
diorama and returns one memory.
- Rim images: blind person, potter, monkey and corpse are **SOURCED** (Bhavacakra).
- The link names and the other eight images are standard iconography, **RECALL**.

| # | Link (image) | Persistent upgrade |
|---|---|---|
| 1 | Ignorance (blind person) | Stillness reveal radius and speed +50% (Stillness itself is a baseline verb); Migme's arc begins |
| 2 | Formations (potter) | Second vessel; Shapings unlocked |
| 3 | Consciousness (monkey) | Monkey's shop appears in realms |
| 4 | Name and form (people in a boat) | +20 max HP |
| 5 | Six senses (house with six windows) | Map shows room rewards two exits ahead |
| 6 | Contact (embracing couple) | Wrathful boon forms unlocked |
| 7 | Feeling (arrow in the eye) | Hit-stop and i-frames on hurt +4 f |
| 8 | Craving (drinker) | Let Go drops twice as fast and refunds 20% as Clarity (Let Go itself is a baseline verb); Preta mirages flicker visibly |
| 9 | Grasping (fruit-picker) | Boon rerolls: 1 per realm |
| 10 | Becoming (pregnant woman) | Death Defiance equivalent "**Second Bardo**": revive once at 50% |
| 11 | Birth (childbirth) | Start runs with one random Peaceful boon |
| 12 | Old age and death (corpse carried) | Unlocks the true ending's Stillness hold |

Also persistent: Verses (Reader), Vessels and Shapings (Potter), Omens (Migme), relationships.

### Heat: Vows at the Mirror (the Asura realm)
- Asuras live in endless war driven by jealousy (**SOURCED**, Bhavacakra page). Vows are taking that
  war on yourself.
- 10 Vows, each 1-3 ranks, 0-20 total "Burden". Each run at a new Burden pays a one-time Clarity
  bonus (+10 per Burden point; ESTIMATE).

| Vow | Effect |
|---|---|
| Rivalry | An asura **rival shade**, a copy of your build, ambushes once per realm |
| Jealous Gods | Bright rooms +1 wave |
| Endless War | Enemy HP +15/30/45% |
| No Truce | Ire never decays below 25 |
| Thin Throat | Merit income -20/-40% |
| Heavy Light | The Bright hold takes 2.5 s |
| Pull | Start with 5 Pull |
| Short Days | A 40-minute run timer |
| Sharp Lines | Black lines telegraph 15 frames faster |
| Hungry Dead | Pretas also steal HP |

### Rewards per room type

| Room | Exit light | Reward |
|---|---|---|
| Combat | Bright | Boon (choose 1 of 3, one light) |
| Combat | Bright (gold) | Union boon if prerequisites met, else Clarity 15 |
| Elite | Bright (flaring) | Boon plus 25% Nidana Bead |
| Rest Pool/Brazier | Dull | Heal 30% |
| Merit Cache | Dull | 60-100 Merit |
| Shop | Dull | Monkey's stall: boons at 120, heal 60, reroll 40 |
| Offering | Dull | Wick, plus a Dedication shrine |
| Secret (Stillness-revealed) | none | Clarity 10 plus a codex page |
| Boss | none | Clarity 40/60/80, Nidana Bead, Wick |

---

## 7. Art direction: painted in code, lit in real time

**Finish.** Emberwick's look is the target:
- dense hand-feeling detail;
- dark foreground silhouettes framing every shot (hanging roots, drips and bars in the top 3 and
  bottom 2 tiles);
- 3-4 hazy parallax planes stepping lighter and cooler with distance;
- small warm emissive points in a muted world.

Samsara adds harder light: one dominant key per realm, readable cast shadows, and a stronger
warm/cool split.

**Pixel elements, five channels per pixel:**
- colour index (into the realm ramp);
- height 0-15;
- normal (derived from height plus painter hints);
- emissive 0-15;
- material ID 0-15.

Materials:

| Material | Height behaviour | Shading response |
|---|---|---|
| Stone/brick | Bevelled blocks, 2-3 height steps, chipped edges | Diffuse, low specular |
| Wood/root | Long grain ridges along the growth axis | Diffuse, warm tint in light |
| Moss/cloth | Soft, 1-step bumps | Wrap lighting (light bleeds 20% past the terminator) |
| Metal (brass, iron) | Hammered dents | Specular tight highlight, 1-2 px |
| Ice | Flat facets, cracks as height valleys | Specular broad plus sparkle, cool fresnel rim |
| Bone/ash | Porous noise | Diffuse, slightly cool |
| Emissive (lamps, slag, lures, heart-lamp) | Flat | Self-lit; also feeds a light |
| Fog | None | Lit volumetrically by plane, never shadowed per pixel |

**Lighting.**
- One directional key per realm with 2D shadow casting from solid tiles and actors (screen-space
  shadow march on the height map).
- Up to 64 point lights per room.
- An emissive bloom faked by ordered-dither halos, not blur, to keep pixels crisp.
- Palette snapping to each realm's ramps after lighting, so lit pixels stay on-palette.

**Consistency rules.**
1. The light source is visible. Every light in a room has a painted emitter (lamp, slag, crack,
   lure, heart-lamp). There is no invisible fill except ambient.
2. Warm means near and alive, cool means far and dead, except in the Animal realm, where warm lures
   lie. That exception is deliberate and is taught on day 3.
3. Actors get a 1 px dark outline; environment tiles never do.
4. Detail density: foreground props 1 detail per 4 px, background 1 per 12 px. Background is never
   sharper than foreground.
5. No pure black (`#000`) or pure white (`#fff`) except the clear light, so the ending's white is
   the brightest thing ever shown.
6. Saturation budget: at most 10% of screen pixels above 60% saturation. Emissives spend it.
7. Glyph decoration is invented, geometric and never legible as any real script.
8. Every enemy's telegraph uses an emissive change. Telegraphs read even in the darkest rooms.

---

## 8. Five KEY-ART prompts (16:9, one locked frame)

All five are written for an image model and contain no project or studio names.

**Prompt A: The Grazing Dark (recommended lock)**
> Side-view 2D pixel art action platformer gameplay frame, 16:9, crisp true pixel art on a 640x360 pixel grid, nearest-neighbor, no HUD, no text. A slender hooded figure wrapped in pale ash-white burial cloth strips with a vermilion sash and a small glowing warm-white light at its chest, mid-air in a sweeping strike with a long wooden pole, cloth ribbons streaming. Below and right, an elk-like shadow beast with root antlers and glowing amber eyes rearing to charge. Setting: a drowned night forest cave of giant arched roots, knee-deep mist on the floor, moss and hanging vines. Foreground: dark silhouetted roots and dripping moss framing the top and bottom edges. Midground: root-arch platforms and a mud pool. Background: three hazy layers of root columns fading into teal fog. Lighting: cold cyan moonlight shafts from cracks above cast long shadows of roots across the mist; warm amber lure-lamps hanging on threads and the figure's chest light throw warm pools; strong warm/cool contrast, visible cast shadows. Muted olive and teal palette with small warm accents, limited palette, ordered dithering in the fog, painterly detailed pixel environment.

**Prompt B: The Thirsting Bazaar**
> Side-view 2D pixel art action roguelike gameplay frame, 16:9, true pixel art on a 640x360 grid, sharp pixels, no UI. A hooded figure in pale ash-white wrappings with a vermilion sash and a glowing chest light dashing through the air leaving afterimages, slashing with twin crescent blades. Ahead, an emaciated bone-pale ghost with a swollen belly and an impossibly thin long neck stretching toward a pile of glowing coins. Setting: a vast ruined desert market under a dusty bronze sky, torn awnings, toppled brass scales, dry fountains. Foreground: dark silhouettes of hanging chains, cloth and broken pots framing the frame edges. Midground: stall roofs and a scale-pan platform. Background: two or three layers of hazy domed market towers fading into dust. Lighting: a low hot bronze sun behind the scene rim-lights every silhouette and casts long shadows toward the viewer; cool violet shadows; a pool in the midground glows cold cyan like water; a hanging lantern gives a warm pool. Strong warm and cool contrast, limited palette, dithered dust haze.

**Prompt C: The Burning and the Freezing (split frame)**
> Side-view 2D pixel art platformer gameplay frame, 16:9, crisp pixel art on a 640x360 pixel grid, no HUD. The scene is split: the left half a glowing iron foundry with molten orange slag rivers, the right half a black ice plain under deep indigo darkness. In the center a pale ash-white hooded figure with a vermilion sash and a warm glowing chest light leaps over a straight black measuring line stretched across the floor, swinging a heavy stone maul. Behind the line a faceless iron-plated warden with a reel of black cord on its back raises a long cleaver. Foreground: dark silhouetted chains and icicles framing top and bottom. Midground: iron grates and cracked ice platforms. Background: hazy layers of foundry towers on the left and frozen cliffs on the right. Lighting: molten slag uplights the left with hard upward shadows; cold blue-white light from far above falls on the right; braziers make small warm pools on the ice. Extreme warm/cool contrast, visible shadows, limited palette, ordered dithering.

**Prompt D: The Threshold hub**
> Side-view 2D pixel art scene from an action roguelike, 16:9, true pixel art on a 640x360 grid, no interface. A pale hooded figure wrapped in ash-white cloth with a vermilion sash and a glowing chest light runs up a stepped stone hall lined with hundreds of tiny butter-lamp flames, cloth ribbons trailing, while a translucent shadow beast made of fog lunges at it from the mist. Foreground: dark silhouetted pillars and hanging cloth framing the edges. Midground: lamp shelves, a potter's kiln with an orange mouth, a tall black mirror in a niche. Background: a vast curved vault with an arc of twelve dim alcoves, beyond it giant dark mountain-ridge shapes curving in from both sides, layered haze. Lighting: cold blue moonlight from high gaps casts long shadows; warm golden lamp-light and the orange kiln glow below; strong warm/cool contrast, visible shadows. Muted palette, small warm emissive points, detailed painterly pixel environment.

**Prompt E: The Hub of the Wheel (finale)**
> Side-view 2D pixel art boss fight frame, 16:9, crisp pixel art on a 640x360 pixel grid, no HUD or text. A small pale hooded figure in ash-white wrappings with a vermilion sash and a bright chest light dodges mid-air above a rotating circular stone floor. Around the floor a huge ring-shaped beast made of three animals biting each other's tails: a mud-dark sleeping pig, a tarnished brass rooster with a glowing crop, and a serpent half molten iron and half black ice. Foreground: dark spoke-like stone beams framing the edges. Midground: the rotating ring floor with six softly glowing doorways of dull colored light at its edge. Background: twelve faint illuminated scenes in alcoves around a great rim, and enormous dark shapes like fingers holding the rim, layered haze. Lighting: one dazzling cold blue-white light pierces from above casting hard shadows down across the floor; warm amber and ember-orange light glows up from the doorways and the rooster's crop; strong warm/cool contrast, visible cast shadows. Limited palette, ordered dithering, detailed pixel art.

**Recommendation:** lock **A**.
- It shows the protagonist's colours against the darkest, most Emberwick-like realm (the hardest
  pop test).
- It has the clearest foreground, midground and background stack.
- It teaches the game's warm-lies and cool-truth language in one image.
- **C** is the best second candidate for checking the lighting pipeline's range.
