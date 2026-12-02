# Proposal V: art and atmosphere first

The angle: design what will look breathtaking when painted in code and lit in real time at
640x360, then the game that fits that look.

**Number convention.** An unlabelled number is a design value, a proposal. A number measured from
the Emberwick captures is labelled ESTIMATE, with its method. A fact about mythology is labelled
SOURCED, with a URL. Anything I could not source is left out.

## 0. What the quality bar is (measured)

The five captures in `main-ref/quality-bar/` are 640x360 frames shown at 2x (1280x720).

**The hero is tiny and dark.**
- In `mosswake_start` and `craneyard` the hooded figure is **about 19 px tall and 15-21 px wide**
  (ESTIMATE). Method: the bounding box of near-black pixels after a nearest-neighbour downsample to
  640x360.
- It is a black silhouette with one 2x2 warm eye. In `glowgarden` and `heartroot` it nearly
  vanishes.
- That suits quiet exploration. It does not suit a combat roguelite.

**The palette is small.**
- `mosswake_start` uses **89 unique colours** at 640x360 (ESTIMATE, from PIL `getcolors`).
- The most common colours are near-black olives (#21221d, #26241e) and sage-khaki mid-tones
  (#817d5b, #958a65).
- Only emissives are saturated.

**The composition follows five rules.**
1. A black foreground frame (ceiling teeth, drips, corner foliage) covers about 10-15% of the frame
   (ESTIMATE, by eye).
2. There are three or four parallax planes, each lighter and less saturated with distance.
3. Huge pale vertical forms stand in the far plane.
4. Many small warm point lights each throw a visible halo.
5. One-pixel catenary lines (cables, vines) cross every plane.

**What the captures lack:**
- reflective water
- volumetric smoke
- coloured shadows
- big moving set pieces
- a hero who reads in combat

**This proposal keeps** Emberwick's restraint: low saturation, the dark frame, aerial perspective
and small warm lights.

**It adds four signatures:**
- mirror water
- incense smoke in light shafts
- a cold/warm split key light
- one reserved soul colour

---

## 1. Titles, pitch, cosmology, narrative loop

**Title options:**
1. **BARDO** (my pick).
2. **The Wheel and the Lamp**.
3. **Forty-Nine Lamps**, named after the hub's 49 lamp niches. The number is a design choice.

**Pitch:** a nameless soul with a lantern for a heart is pulled back to a flooded, moonlit
threshold after every death. It fights down through hungry-ghost markets, frozen lotus hells and a
rotting golden heaven to reach the Wheel-Holder, and learns that the only way out is to stop
grasping.

**Cosmology.**
- The world map is the Bhavacakra, the "wheel of life", which Yama, the lord of death, holds.
  At its hub a pig, a snake and a bird stand for the three poisons: ignorance, aversion and
  attachment (SOURCED: https://en.wikipedia.org/wiki/Bhavacakra).
- In our world the wheel in the hub is cracked, and three spokes are jammed, one fused to each
  poison.
- Each realm is ruled by one poison, and its boss is that poison given a body:

| Realm | Inhabitants | Poison | Source |
|---|---|---|---|
| I | Hungry ghosts, traditionally huge-bellied and needle-necked | Attachment | SOURCED: https://en.wikipedia.org/wiki/Preta |
| II | The cold hells, one named for the blue lotus | Aversion | SOURCED: https://en.wikipedia.org/wiki/Naraka_in_Buddhism |
| III | The god-realm | Ignorance | (see Bhavacakra above) |

**Loop**
- **Death.** A 3-second side-view rise through black water, breaking into the hub's mirror pool.
  The soul climbs out of its own reflection.
- **Learning.** Each death writes one **Memory**: a 4-line vignette of a past life, chosen by the
  killer and the realm. Every 7 Memories unlock a row of Wen's lamps, and each lamp lights when it
  is bought, so the hub brightens over the campaign.
- **NPC dialogue.** Lines are keyed on death count, last killer, deepest realm, relationship tier
  and poisons released. Each NPC moves through three tiers:
  1. Indifference.
  2. Recognition ("You were a fisherman last time").
  3. Their own bond to the Bardo, plus a favour resolved during a run.
- **First clear.** You are reborn anyway, "a victor, which is only another kind of hungry". The
  hub water rises to the knees.
- **True ending.** It needs two things:
  - All three poisons freed. Each boss's animal goes to the hub Wheel the first time that boss is
    killed.
  - Every NPC favour resolved.

  Once both are done, the final phase becomes your own reflection. It ends only if you **stop
  attacking for 480 frames (8 s)**; you cannot die in that phase. The water stills and every lamp
  lights at once. The credits roll over a flat mirror reflecting a whole wheel.

---

## 2. The Bardo hub: The Ford of Lamps

**The place.** A drowned monastery courtyard in endless night.
- **Floor:** ankle-deep still water, a perfect mirror.
- **Behind it:** the broken Wheel, a ring **30 tiles (480 px) across** with its rim shattered.
- **Light and colour:** butter lamps in wall niches; faded prayer flags sagging overhead.

**Layout.** 120 x 34 tiles, three screens wide and 1.5 screens tall. The camera locks per area.

| Area | Tiles | Contents |
|---|---|---|
| A. Shore of Waking | x0-20, 20x22 | Resurfacing pool; Yid's mirror |
| B. Lamp Cloister | x20-48, 28x34, two storeys | Wen's altar; gallery of 49 lamp niches; rope lift |
| C. Wheel Court | x48-78, 30x34 | The Wheel; Tsel's ferry; Bo's offering bowl; Vow Bell |
| D. Smithy Under the Stair | x78-100, 22x22, sunk 3 tiles | Kaal's forge; Implement rack; Mask wall |
| E. Descent Gate | x100-120, 20x34 | A waterfall that pours *down into the floor*. Stepping through plays a 2 s fall past the silhouettes of all three realms. |

**Lighting.**
- **Key light:** a low silver-indigo moon behind the Wheel (directional). It drags long spoke
  shadows across the water.
- **Lamps:** about 40 butter lamps (#f0a93a, radius 48 px) flicker on seeded noise at 3-7 Hz.
- **Forge:** Kaal's forge spills red-orange (radius 160 px).
- **Mirror:** Yid's mirror glows the only non-hero cyan.
- **Mist:** a 1.5-tile band of mist drifts on the water at 4 px/s.

**NPCs**

| Name | Role | Look | Personality | Gives |
|---|---|---|---|---|
| **Wen the Lampwright** | Metaprogression | 40 px old woman; her crown of seven lit lamps is a moving light; faded maroon robes | Dry, kind, counts everything | Lamp upgrades (Merit) |
| **Kaal** | Smith | 56 px four-armed asura, one arm stone, lit from below | Laconic and ashamed: he forged the spokes that bind the Wheel | Implement Aspects (Bone-iron), Mask fitting |
| **Tsel the Ferryman** | Difficulty | 38 px; poles a reed boat that ripples the reflections; straw hat, a lantern where his face should be | Sly; bets on everything | Vows (heat) |
| **Little Bo** | Gifts | 22 px hungry-ghost child: needle neck, huge belly, huge eyes | Always hungry, always polite | Fed Lotus Seeds, returns Keepsakes |
| **Yid (the Mirror)** | Codex | 48x64 px bronze mirror that shows *you*, and your reflection speaks | Calm, honest, unsettling | Memories, run history, the true-ending gate |

**Moments of beauty:**
- The hero's steps leave ripple rings that break and reform the reflection.
- A moth spirals into each newly lit lamp.
- Tsel's boat drifts through the Wheel's reflected shadow.
- After the true ending, the water stands perfectly still.

---

## 3. The underworld realms

**Recommendation: three realms plus the hub.** The final arena reuses the hub's water and Wheel
code. Each realm gets:
- one painted tile family
- 3 enemies and a boss
- one **signature effect** no other realm has:
  - Realm I: volumetric incense smoke.
  - Realm II: translucent ice with figures inside it.
  - Realm III: a dusk-gradient sky and falling petals.

**Run.** Each realm has 8 rooms: 5 combat, 1 shop or rest, 1 elite or treasure, and 1 boss. Then
comes the final arena, for 25 rooms in all. The target is 25-35 minutes per full run.

**Palette budget.** Each realm has 6 ramps of 5 steps (30 colours), plus 20 universal colours, for
50 per frame. That is under the 89 measured in the quality bar, and dithering fills the gap.

### Realm I: The Hungry Lanterns (preta market-ossuary; attachment)

**Look and mood.** A night market built into an ossuary: skulls in niches holding butter lamps,
and red paper lanterns selling food that turns to ash. Cramped, warm, smoky and greedy.

| Realm | Ramp | Steps (dark -> light) |
|---|---|---|
| R1 | Soot | #0e0b0a #1b1513 #2b211d #3d2f28 #524036 |
| R1 | Bone Ochre | #3b2f20 #5e4b31 #8a7148 #b79e6c #e0cfa0 |
| R1 | Lantern Vermilion | #3d0a08 #7a1610 #c0321a #f2662b #ffb070 |
| R1 | Incense Smoke | #1a2326 #2b3a3d #455a5b #6b827f #9fb3ab |
| R1 | Rust Copper | #2a140c #4f2616 #7d4124 #a8643a #d29458 |
| R1 | Grave Moss | #141a10 #222c18 #344223 #4c5e30 #6d7f43 |

**Lighting recipe.**
- **Warm key:** swaying vermilion lanterns (radius 40-64 px). Their shadows swing with them.
- **Cool counter:** blue-grey god-ray wedges from street grates far above, with dust and smoke
  inside the beams.
- **Shadows and fog:** shadows are Soot tinted toward Smoke. Depth fog runs toward #2b3a3d, so the
  near plane reads warm and the far plane cool.
- **Particles:** incense ribbons that take on the colour of each light they cross, falling ash, and
  glinting coins.

**Traversal and hazards.**
- **Traversal:**
  - one-way skull shelves
  - swingable lantern strings
  - abacus-bead lifts
  - collapsing offering tables
  - smoke vents (lift of 6 tiles)
- **Hazards:**
  - ash pits
  - floor-mouths that inhale
  - swinging censers

| # | Room archetype | Notes |
|---|---|---|
| 1 | Lantern Street | Long arena under three lantern strings |
| 2 | Ossuary Stack | Vertical climb up skull shelves and vents |
| 3 | Offering Hall | Elite room; collapsing tables |
| 4 | Grate Well | Tall shaft under one god-ray; enemies drop in |
| 5 | Pawn Shop of Bones | Shop |
| 6 | Ash Stair | Diagonal descent over ash; ranged enemies above |
| 7 | Bell Cistern | Ring three bells to drain the ash |
| 8 | Incense Garden | Rest; healing censer; Bo's lore |
| 9 | Mouth Market | Floor-mouth gauntlet |
| 10 | Mother's Larder | Boss arena |

**Set pieces:**
- A seated preta statue 200 px tall whose belly is a lit furnace. You run through its ribs.
- A bridge whose lanterns ignite one by one as you cross.

**Sound:**
- Ambience: a singing-bowl drone, wooden clappers and an unintelligible market murmur.
- Combat: frame drum and a double-reed line.

### Realm II: Utpala, the Blue Lotus Ice (cold hell; aversion)

**Look and mood.** Frozen sinners whose skin splits like petals. The cracks glow coral, the only
warmth in the realm. Vast, silent and cruel.

| Realm | Ramp | Steps (dark -> light) |
|---|---|---|
| R2 | Abyss Ink | #07070f #0e0e1e #17172e #232342 #33335a |
| R2 | Lotus Ice | #1c2050 #2c3478 #4250a4 #6474c8 #98a6e6 |
| R2 | Frost Lavender | #4a4868 #6e6c90 #9796b6 #c2c2da #eceaf6 |
| R2 | Bloodlotus Coral | #2e0c18 #5a1830 #8c2a46 #c0485e #ec7c84 |
| R2 | Warden Ember | #2a1004 #5a2808 #a04c10 #e08420 #ffc060 |
| R2 | Moon Steel | #1a1c24 #2a2e3a #40465a #5e667e #8890a8 |

The ice is kept violet-blue, never cyan, so the soul colour stays unique.

**Lighting recipe.**
- **Cool key:** moonlight through a translucent ice ceiling, as a scrolling caustic light cookie on
  the floor.
- **Warm lights:** the wardens' iron braziers (Warden Ember, radius 96 px) are the only warm sources.
  Each is both a refuge and an ambush point.
- **Ice translucency:** ice tiles show the frozen interiors behind them (see §7).
- **Shadows:** long, tinted Abyss Ink, warm-edged near braziers.
- **Particles:**
  - three layers of snow
  - breath puffs from every living thing
  - 1-px frost sparkles

**Traversal and hazards.**
- **Traversal:**
  - slick ice (friction 0.15)
  - breakable ice walls
  - chains to climb
  - frozen waterfalls you slash into 6-second ledges
- **Hazards:**
  - black water (freezes you for 1 s)
  - icicles (20 f shake telegraph)
  - wind zones (40 px/s)
  - thin ice

| # | Room archetype | Notes |
|---|---|---|
| 1 | Glacier Hall | Arena on slick ice |
| 2 | Chain Well | Vertical; chains between brazier ledges |
| 3 | Penitent Field | Frozen sinners wake as you pass |
| 4 | Brazier Gate | Elite room: hold the brazier against waves |
| 5 | Lotus Crevasse | Narrow drop through wind gusts |
| 6 | Black Water Ford | Floes over lethal black water |
| 7 | Warden's Kitchen | Shop: a warden who trades |
| 8 | Frozen Falls | Slash-made ledges |
| 9 | Hall of Bells | Rest: strike the bell to heal |
| 10 | Mirror Lake | Treasure; frozen lake reflects the moon |
| 11 | Coil Chamber | Boss arena |

**Set pieces:**
- A colossal serpent coiled *inside* the realm's walls, visible through the ice in every room.
  Its eye opens as you near its lair.
- In the far plane, thousands of frozen figures, all facing away.

**Sound:**
- Ambience: near silence, with wind, ice creaks and a struck bell that decays over 10 seconds.
- Combat: a throat drone and bowed metal.

### Realm III: The Gilded Wilt (god-realm in decay; ignorance)

**Look and mood.** The most pleasant rebirth, and still inside the wheel. A heaven at the end of
its time: marble terraces, gold halos and wilting garlands. Beautiful, drowsy and wrong.

| Realm | Ramp | Steps (dark -> light) |
|---|---|---|
| R3 | Marble Ivory | #3a332e #6a5f55 #a0958a #d2c8bb #f4ede2 |
| R3 | Antique Gold | #2e2008 #5e4210 #9a7018 #d4a62e #ffe27a |
| R3 | Dusk Rose | #2a1424 #4e2440 #7e3a5a #b45a78 #e898a6 |
| R3 | Wilt Lilac | #241a36 #3c2c58 #5c4682 #8468ac #b49ad4 |
| R3 | Decay Umber | #140e0a #241812 #3a281c #54402c #6e5a40 |
| R3 | Celestial Jade | #0e1e18 #1a3428 #2a5040 #3e705a #5c9478 |

**Lighting recipe.**
- **Key light:** a huge low sun behind the far plane gives golden backlit rims on everything.
- **Shadows:** Wilt Lilac.
- **Halos:** emissive rings that pulse.
- **Bloom:** stronger than in any other realm (0.5 against 0.35), so it feels like too much.
- **Particles:** three layers of rose and lilac petals that brown as they fall, and pollen in the
  light shafts.

**Traversal and hazards.**
- **Traversal:**
  - marble islands that sink at 2 px/s while you stand on them
  - gold chains you can grind along
  - silk canopies to bounce on
  - lotus pads on a reflecting sky-pool
- **Hazards:**
  - **Sleep pollen.** It fills a drowsiness meter, and a full meter means 1.5 s asleep.
  - falling statue heads
  - beams of gold light that grow hotter the longer you stand in them

| # | Room archetype | Notes |
|---|---|---|
| 1 | Terrace Garden | Arena among wilting trees |
| 2 | Sinking Isles | Platforming on sinking islands |
| 3 | Banquet Hall | Elite room: sleeping devas wake |
| 4 | Sky Pool | Lotus-pad combat over the mirror |
| 5 | Chain Ascent | Vertical chain grinds |
| 6 | Hall of Halos | Beam puzzle-combat |
| 7 | Bazaar of Nectar | Shop: prices are paid in HP |
| 8 | Withered Orchard | Treasure; trees drop Boons |
| 9 | Sleeping Chamber | Rest, with temptation: a full heal costs one Boon |
| 10 | Gate of Dusk | Corridor where the sun sets as you cross |
| 11 | Throne of Sweet Sleep | Boss arena |

**Set pieces:**
- A giant sleeping god-face in the far plane, shedding gold leaf like snow.
- A waterfall of light that falls upward.

**Sound:**
- Ambience: bright drones, celesta plucks and birdsong, all slightly detuned and slowed.
- Combat: ceremonial horns.

### Final arena: Hub of the Wheel

The Ford of Lamps seen from inside the Wheel. The water is waist-deep, and the ring arena is
40 x 22 tiles. The moon and every lamp the player has lit burn at once.

---

## 4. The protagonist: the Ember-Hearted

**Size: 36 px tall (2.25 tiles, 10% of frame height), 14 px wide without the scarf.**

**Why 36 px.**
- Emberwick's hero is about 19 px (ESTIMATE, §0). At that size a wind-up changes only 2-3 pixels.
- At 36 px the weapon, shoulder turn and foot plant can each be posed.
- The frame is 40 x 22.5 tiles, so rooms still read as vast.

**Proportions.**
- Head 8 px (4.5 heads tall).
- Eyes 2x2 px.
- Scarf 3 px wide.
- Weapons 20-48 px.

**The traversal grid follows from the size:**

| Measure | Value |
|---|---|
| Jump apex | 4 tiles (64 px) |
| Double jump | +3 tiles |
| Auto step-up | 1 tile |
| Crouch height | 22 px |
| Minimum corridor height | 3 tiles |

**Silhouette.**
- **Body:** a narrow ink cloak flaring to a triangular hem.
- **Face:** a bone-white mask with two cyan eye slits.
- **Scarf:** cyan, trailing 18-30 px behind, simulated as a 6-segment verlet chain, so it always
  shows the direction of motion.
- **Lamp-heart:** a cyan heart glowing through a gap in the cloak.
- **Readability:** in pure black it still reads as a hooded triangle with a streamer.

**Dual-value colour rule.** The hero holds both the darkest and the brightest values in any frame.
- **Dark end:** the ink cloak #1a1626 is darker than any lit midground.
- **Bright end:** the bone mask #e9e0c9 and soul-cyan #7ff6ff are brighter than any non-emissive
  environment pixel.
- **Lamp-heart light:** the heart is a real point light (#2fd3e0, radius 40 px, intensity 0.6),
  so the hero rim-lights dark rooms.

**Moveset (60 Hz frames)**

| Move | Timing and values |
|---|---|
| Run | 150 px/s; 6 f to reach speed, 4 f to stop |
| Jump | Apex 64 px at frame 22; release cuts upward velocity by 50%; 6 f coyote time, 8 f input buffer |
| Double jump | +48 px; a cyan ring bursts below the feet |
| Dash | 64 px over 10 f; invulnerable on f2-f8; 30 f cooldown; one per airtime; three cyan afterimages fade over 12 f |
| Attack string | 3 hits; each hit: 5 f startup, 3 f active, 10 f recovery |
| Heavy | Hold 15 f, then release; the staff version launches |
| Down-strike | Plunge; on hit, bounces 32 px (pogo) |
| Special | Costs 1 Ember; max 3 Embers; 1 regenerates every 4 s |
| Mask skill | 6-12 s cooldown |
| Parry | Attack within 6 f of an enemy's active frame while facing it; 20 f hit-stop, white ring |
| Wall slide / jump | Slide at 60 px/s; jump away at 45 degrees |
| Ledge grab | Automatic; 12 f pull-up |

**Animations (painted poses per animation):**

| Animation | Poses |
|---|---|
| Idle | 6 |
| Idle look | 8 |
| Run | 8 |
| Skid | 4 |
| Turn | 3 |
| Jump, apex, fall | 2 each |
| Land | 3 |
| Double-jump flip | 5 |
| Dash | 3 |
| Wall slide | 2 |
| Wall jump | 3 |
| Ledge pull-up | 5 |
| 4 attack strings | 4-6 poses per hit |
| Heavy charge | 3 |
| Heavy release | 4 |
| Down-strike | 3 |
| 4 specials | 6-8 each |
| Parry | 4 |
| Hurt | 3 |
| Knockdown and get-up | 6 |
| Death: kneel, the heart gutters, dissolve to cyan motes | 12 |
| Resurface from the mirror | 14 |
| Interact | 4 |
| Step into the gate | 6 |

---

## 5. Enemies and bosses

**Size classes:**

| Class | Height |
|---|---|
| Fodder | 20-32 px |
| Standard | 32-48 px |
| Elite | 56-80 px |
| Boss | 120-300 px |

**Telegraph rules:**
- **Wind-up:** a 1-px Wrath (#ff2bd6, hot magenta) rim pulses at 15 Hz for the whole startup, which is at least
  18 f, or at least 30 f for heavy attacks.
- **Active frames:** they carry a Wrath core.
- **Hits:** the target flashes white for 2 f. Hit-stop is 4 f, or 8 f for heavy hits.

### Realm I

| Name | Size (px) | Look | Verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| Needle-Neck | 30x40 | Preta, translucent belly holding a glowing coal | **Gulp**: inhales for 60 f, pulling you at 50 px/s | Belly brightens and cheeks puff, 24 f | Approaches; gulps from 2-8 tiles; 40 f tired after | Hit the belly mid-gulp: it bursts and the embers hurt its allies |
| Lantern Moth | 24x16 | Paper lantern with moth wings, lit inside (a moving light) | **Ignite Dive**: leaves burning paper for 90 f | Wings fold and its light doubles, 20 f | Sine hover, dives when lined up | One hit kills it, and the room darkens |
| Bone Broker | 34x44 | Skeleton merchant with an abacus shield | **Toll**: 3 coins that ricochet once | Abacus rattles, 30 f | Keeps 6 tiles away; blocks from the front | Its back, or a down-strike splits the abacus |

**Boss: Mother of Hunger.**
- **Arena:** Mother's Larder (40x22 tiles), under a hanging offering bell.
- **In frame:** only her head (120x100 px) and two hands (64x80 each). Her belly fills the far
  plane, lit from inside like a furnace, so her breathing changes the room light.

| Phase | Attacks |
|---|---|
| P1 (100-60%) | **Hand Slam:** its shadow grows for 40 f, then the slam. **Gulp Vortex:** the whole room pulls for 90 f after a 30 f mouth glow. **Coin Rain:** 12 coins after a 30 f ceiling shimmer. |
| P2 (60-25%) | She tears down the bell. **Bell Drop:** its shadow is the telegraph, then a ground shockwave. **Furnace arc:** embers sweep the room after it glows red for 45 f. |
| P3 (below 25%) | She starves: the room drops to lamplight, her eyes are the only light, and she makes 60 f floor bites. |

On death the bird (attachment) flies to the hub.

### Realm II

| Name | Size (px) | Look | Verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| Cracked Penitent | 32x42 | Blue frozen sinner, coral cracks glowing | **Bloom**: a ring of 8 ice petals | Cracks brighten and spread, 36 f | Shambles; blooms at 3 tiles or on death | Near a brazier it thaws and takes 2x damage |
| Rime Hound | 44x26 | Lean dog of ice and chain, breath steaming | **Slide Lunge**: 8 tiles, cannot stop | Crouches and scrapes, frost sparks, 24 f | Packs of 2-3 that flank you | Lure it into a wall: it shatters and is stunned for 120 f |
| Hail Censer | 28x36 | Floating chained censer breathing violet smoke | **Frost Breath**: a cone that slows you 50% for 2 s | Turns and draws its smoke back in, 30 f | Floats at your height, 5 tiles away | Cut its chain from above |

**Boss: The Coiled Aversion.**
- **Arena:** the Coil Chamber, a vertical room 30x44 tiles with 4 ice ledges.
- **The serpent:** its 300+ px body moves *behind translucent ice*. Only the head and some coils
  break through.

| Phase | Attacks |
|---|---|
| P1 | **Breach:** a 40 f crack-line, then a bite. **Tail sweep:** a 36 f frost spread along a ledge, then the sweep. |
| P2 | The walls close in 2 tiles, and the braziers are the only safe ground. **Ice Spit:** 5 shards after a 24 f jaw glow. Its mirror scales reflect your projectiles. |
| P3 | It sheds its skin, and the hollow skin repeats every attack 60 f later. |

On death the snake (aversion) goes free.

### Realm III

| Name | Size (px) | Look | Verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|
| Apsara Duelist | 36x44 | Dancer in rose silk, ribbon blades, gold halo | **Ribbon Riposte**: parries, then lashes 5 tiles | Strikes a pose and the halo flares, 20 f | Approaches and feints; parries from the front | Dash behind her |
| Gilded Sentinel | 48x64 | Gold-leafed statue, umber rot beneath | **Radiance Beam**: a beam 1 tile tall | Halo charges and an aim line draws, 40 f | Slow; anchors the room and tracks you | Hits peel its gold; bare, it takes 3x damage |
| Garland Swarm | 40x24 | 12 wilting flowers | **Lull**: fills your drowsiness meter | Petals turn toward you, 18 f | Drifts and hunts | Dash through it to scatter it |

**Boss: The Lord of Sweet Sleep.**
- **Arena:** the Throne of Sweet Sleep, 40x22 tiles: a sky-pool mirror floor, a golden throne, and
  the sun behind it.
- **The boss:** a radiant seated deva-king, 160 px tall.

| Phase | Attacks |
|---|---|
| P1 | Seated. Slow orbs that grow, after a 30 f glint. Sleep pollen fills the room. |
| P2 | His mask cracks to show a boar, and he stands. Full-room charges after a 45 f hoof scrape. The sun sets in real time, from gold to lilac over 60 s. |
| P3 | In darkness he is a boar silhouette, lit only by his fading halo, hunting *your* lamp-heart. Holding guard dims the heart, which is the counterplay. |

On death the pig (ignorance) goes free.

### Final boss: The Wheel-Holder

- **Look:** a horned, three-eyed ink colossus. Only its arms (220 px each), face and fangs show, as
  it grips the rim of the Wheel from outside the frame.

| Phase | What happens |
|---|---|
| P1 Judgement | It turns the Wheel, which tilts gravity. Spokes slam down, telegraphed by their shadow sweeping across the water for 40 f. Its third-eye beam tracks your *reflection*. |
| P2 The Six Rooms | The six realm segments become one-screen rooms. Each replays a move from an earlier boss, recoloured in that segment's palette. |
| P3 The Reflection | A cyan-on-ink negative of the hero, carrying your Implement and Mask. Killing it is the first clear. Stopping your attacks for 480 f is the true ending. |

---

## 6. Systems

**Implements.** Pick one per run at Kaal's rack. Each has 2 Aspects, unlocked with Bone-iron.

| Implement | String | Special (1 Ember) |
|---|---|---|
| Khakkhara, a 34 px ringed staff; the rings chime on each hit | 3-hit sweep, reach 40 px, 18 dmg | **Ring Toll:** a shock ring of radius 80 px, 30 dmg, staggers |
| Twin Phurba, 2 x 14 px daggers | 5-hit flurry, reach 22 px, 8 dmg | **Pin:** nails an enemy in place for 90 f; recalling the dagger deals 20 dmg |
| Bell and Vajra | Bell: 2 hits, 22 dmg. Tap to throw the vajra: 14 dmg, returns. | **Resonance:** every vajra-marked enemy takes 25 dmg |
| Mala Chain, a 48 px bead whip | 3-hit lash, reach 56 px, 14 dmg | **Rosary Pull:** yanks a light enemy to you, or you to a heavy one |

**Masks (vessels of past lives).** Choose one per run. It is worn visibly over the bone mask and painted in the Hero Bone ramp, so the hero's bright
value stays.

| Mask | Unlocked by | Skill |
|---|---|---|
| Ox-Head | Default | Gore charge across 6 tiles |
| Garuda | Clearing Realm II | Glide and dive-kick |
| Monkey | 10 deaths | A clone copies your next 3 attacks |
| Kapala | First boss kill | 20% lifesteal for 5 s |
| Lotus | Reaching Realm III | 2 s invulnerable bloom |
| Ferryman | Tsel's tier 3 | Teleport to your reflection on any water |

**Boons: the Five Lights.**
- **Sources:** shrines to five elemental Lights. Their colours follow the prayer-flag convention:
  blue for sky, white for wind, red for fire, green for water, yellow for earth (SOURCED:
  https://en.wikipedia.org/wiki/Prayer_flag).
- **Look:** each shrine is an orb-lantern in its colour. Your dominant Light tints your attack
  trails, while the eyes and heart stay cyan.

| # | Light | Boon | Effect |
|---|---|---|---|
| 1 | Sky | Open Sky | Dash range +40%; the dash deals 12 dmg |
| 2 | Sky | Empty Hand | Crit chance +12%; crits deal 2.5x |
| 3 | Sky | Vast Mind | A free Special once every 8 s |
| 4 | Wind | Prayer Wind | Every 4th hit throws a 16 dmg blade 6 tiles |
| 5 | Wind | Swift Feet | Move speed +15%; +1 air dash |
| 6 | Wind | Fluttering Flag | The first attack after a dash deals +50% |
| 7 | Fire | Butter Flame | Burn: 3 dmg every 0.5 s for 3 s, stacking 5 times |
| 8 | Fire | Pyre Step | Dashing leaves fire for 2 s (6 dmg every 0.5 s) |
| 9 | Fire | Lamp Oil | Burning enemies explode on death: 20 dmg, radius 48 px |
| 10 | Water | Mirror Guard | A parry reflects projectiles at 2x |
| 11 | Water | Still Pool | Heal 3 HP after each room cleared without being hit |
| 12 | Water | Undertow | Specials pull enemies 48 px |
| 13 | Earth | Mountain Seat | Take 20% less damage while standing still |
| 14 | Earth | Stone Fist | Heavy deals +60% and staggers elites |
| 15 | Earth | Grounding | Down-strike quake: 24 dmg, radius 64 px |
| 16 | Sky + Fire | Funeral Sky | Crits ignite; burning enemies take +25% crit damage |
| 17 | Water + Earth | Monsoon Field | Each 1 s standing still adds a 10 HP shield, up to 30 |

**Currencies**

| Currency | Kept after death? | Source | Spent on |
|---|---|---|---|
| Cowries | No | Enemies and pots | Run shops |
| Merit | Yes | 5-15 per room, 50 per boss | Wen's lamps |
| Bone-iron | Yes | 1 per elite, 3 per boss | Kaal's Aspects |
| Lotus Seeds | Yes | About 1-2 per run | NPC gifts |
| Embers | Within a run | Regenerate | Specials |

**Metaprogression: Wen's 49 lamps.** The lamps come in rows of 7, and Memories unlock each row.
Every purchase visibly lights a hub lamp.

| Lamp | Effect | Merit |
|---|---|---|
| Steady Flame | +10 max HP (3 ranks) | 40 / 80 / 160 |
| Second Breath | 1 revive per run, at 50% HP | 300 |
| Deep Pockets | Carry 20% of Cowries into the next run | 120 |
| Ember Well | +1 max Ember | 200 |
| Shrine Sense | Door glyphs show the reward type | 60 |
| Light Favour | A chosen Light offers 4 boons instead of 3 | 150 per Light |
| Quick Feet | Dash cooldown -20% | 100 |
| Old Hands | Implements deal +10% damage | 180 |
| Ferry Credit | Ferry fees cost 1 less | 90 |
| Remembered Path | A Realm I shortcut, after the Realm II boss | 250 |

**Heat: Tsel's Vows.** Each heat point adds +5% Merit.

| Vow | Effect | Heat |
|---|---|---|
| Hunger | Enemy HP +15% per rank (up to 3 ranks) | 1 per rank |
| Haste | Enemy attack speed +10% per rank (up to 2 ranks) | 1 per rank |
| **Darkness** | All light radii -25%. The renderer becomes the difficulty knob. | 2 |
| Ice | Healing -50% | 2 |
| Witness | Elites gain an extra affix | 2 |
| Boar | Bosses gain a phase move | 3 |
| Silence | No shops | 2 |
| Thirst | -1 HP per 10 s in combat | 3 |

**Rewards by room type**

| Room | Reward |
|---|---|
| Combat | The door glyph previews one of: a Boon, 30-60 Cowries, 10 Merit, or a Lotus Seed (5% chance) |
| Elite | Boon + 1 Bone-iron |
| Treasure | An Implement modifier |
| Shop | Boons 120-180, heal 60, Ember 80 (Cowries) |
| Rest | Heal 30%, or rank up one Boon |
| Boss | 50 Merit, 3 Bone-iron, a full heal, and the poison release on the first kill |

---

## 7. Art direction: painted in code, lit in real time

**Pixel data.**

| Channel | Format and meaning |
|---|---|
| Albedo | An index into the realm ramps |
| Height | 0-15. Normals come from Sobel, and painters may override them on edges. |
| Emissive | 0-15 |
| Material ID | STONE, WOOD, METAL, CLOTH, BONE, ICE, WATER, FOLIAGE, FLESH, GOLD, SMOKE |
| Rim mask | 1 bit, characters only |

**Materials.**
- **METAL and GOLD:** specular, clamped to 1 px.
- **CLOTH:** no specular.
- **BONE:** a soft sheen.
- **ICE and WATER:** described below.

**How each signature effect is built**

| Effect | Construction |
|---|---|
| Mirror water | WATER pixels sample the lit scene buffer mirrored about the waterline. The x offset is `sin(x*0.35 + t*2) * ripple` (0-2 px). The sample is darkened 35% and tinted toward the realm's water or ink ramp. Hero ripples are rings of extra offset that decay over 40 f. Every 4th reflected row is dropped, which gives a pixel shimmer. |
| God rays | Emissive polygon wedges with 4x4 Bayer-dithered falloff (crisp, never blurred). The tile mask trims them, and 1-px dust motes are bright only inside a wedge. |
| Fog | Each plane's colour lerps toward the realm fog by `depth * 0.75`. Height fog is a dithered noise band that scrolls at 4 px/s. |
| Incense smoke | 3x3 and 5x5 SMOKE puffs with no albedo of their own. They take light at 60% strength, follow curl noise, and stretch into ribbons. |
| Shadows | A 512-texel 1D polar shadow map per light, built from the tile mask and character occluders. The edges are hard with a 2-px dither. Shadows use the realm's shadow ramp, never black. |
| Translucent ice | A second paint layer of interiors (figures, bubbles) is mixed into emissive at 30%, under a scrolling caustic cookie. |
| Flicker | `base * (0.9 + 0.1 * noise(seed, t*5))`, seeded per light, so replays are identical. |
| Bloom | Emissive pixels only, quarter resolution, 2 passes, added at 0.35 (0.5 in Realm III). |

**Parallax.** Five planes, all with whole-pixel offsets:

| Plane | Scroll speed |
|---|---|
| Sky | 0.1 |
| Far silhouettes | 0.25 |
| Mid architecture | 0.5 |
| Play layer | 1.0 |
| Foreground frame | 1.3 |

The foreground frame covers 8-15% of the screen with drips, chains and foliage. Each plane steps one
ramp toward the fog colour.

**Consistency rules**
1. **Soul-cyan is reserved** for the hero, the hero's effects and Yid. No environment colour may sit
   within 35 degrees of its OKLab hue with chroma above 0.06.
2. **Wrath #ff2bd6 (hot magenta) is reserved** for wind-ups and active hitboxes.
   - **Why not red:** I tested red #ff3b5c first. It sat within 35 degrees of hue of reds and pinks
     in every realm, and only 0.096 OKLab from R1's lantern vermilion.
   - **Why magenta:** it has twice the clearance. Its chroma is 0.28, and no environment colour
     within 35 degrees of its hue may exceed chroma 0.16.
   - **What still separates it:** the 15 Hz pulse and the white core.
3. **Play-layer non-emissive pixels stop at ramp step 4.** Step 5 is for highlights, far glow and
   light cores, so the hero's mask and pickups always sit on top.
4. **One-pixel catenary lines appear in every plane.**
5. **Every room has a warm and a cool light, and at least one moving light.**
6. **The play layer is the most saturated plane.** Saturation drops at least 20% per plane away
   from it.
7. **Outlines.** Characters get a 1-px outline one step darker than their darkest fill, never pure
   black. Tiles have no outlines; height defines their edges.
8. **No sub-pixel motion, no free rotation, no scaling.** Rotated poses are re-painted.

**Universal palette** (20 colours)

| Group | Ramp | Steps |
|---|---|---|
| UNI | Hero Ink | #0d0b14 #1a1626 #2a2438 #3e3650 |
| UNI | Hero Bone | #8a8070 #c4b89e #e9e0c9 #fffaf0 |
| UNI | Soul Cyan | #0a5a66 #14a0b0 #2fd3e0 #7ff6ff #e6ffff |
| UNI | Wrath | #5c0a4e #a8128e #ff2bd6 #ffa6f2 |
| UNI | Hit Flash | #ffffff |
| UNI | Pickup Pearl | #fff6e0 #d8c8a0 |

**Hub palette**

| Realm | Ramp | Steps (dark -> light) |
|---|---|---|
| HUB | Night Indigo | #0b0c1a #141832 #22284a #363f6b #556394 |
| HUB | Mist Silver | #2a3040 #434c5e #66708a #939cb2 #c4cad8 |
| HUB | Wet Stone | #121214 #1f1e24 #302e36 #47434d #645e68 |
| HUB | Butter Lamp | #3a1d08 #7a3c0c #c46f17 #f0a93a #ffe08a |
| HUB | Mirror Water | #05080f #0a1220 #121e33 #1c2d4a #2a4266 |
| HUB | Faded Maroon | #1e0d12 #3a1820 #5c2a33 #85414a #b0636a |

**Palette check.** A script (§9) tested every realm palette against the reserved colours:

| Palette | Env hues near soul-cyan | Min OKLab distance to soul-cyan | Min OKLab distance to magenta Wrath (red #ff3b5c in brackets) | Max env chroma near the Wrath hue | Worst-case hero contrast |
|---|---|---|---|---|---|
| R1 | 0 | 0.116 | 0.258 (0.096) | 0 | WCAG 3.82 |
| R2 | 0 | 0.115 | 0.196 (0.106) | 0.154 | 3.82 |
| R3 | 0 | 0.125 | 0.206 (0.141) | 0.121 | 3.84 |
| HUB | 0 | 0.122 | 0.234 (0.147) | 0.074 | 3.89 |

**What the table shows**
- **Hero contrast** is the best of ink, bone and cyan against each environment colour.
- **Soul-cyan is clear.** No palette places a colour near its hue.
- **Magenta roughly doubles Wrath's clearance** compared with red.
- **Pairs to watch in playtests:** Realm II's coral cracks (#c0485e) and Realm III's dusk rose
  (#b45a78). They fall in Wrath's hue band, but with about half its chroma.
- **The Fire Light's red trails** sit 0.24 from Wrath. They are fine.

---

## 8. Key-art prompts

These prompts are for the single frame that will become the locked visual source of truth. They
contain no project names. They differ in realm, moment and lighting.

**[HERO] text, included in every prompt:**
"a small hooded wanderer about one tenth of the frame height, narrow ink-black cloak with a
triangular hem, pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf
streaming behind, a small glowing cyan heart-lantern visible through the cloak"

**[FORMAT] text, included in every prompt:**
"strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art on a 640x360 pixel grid
upscaled with nearest neighbour, hard square pixels, no anti-aliasing, no blur, dithering instead
of gradients, limited palette of about 60 colours, no HUD, no text, no UI, no logo"

**K1. Lantern ossuary (recommended lock)**
> [FORMAT]. A cramped underground night market built into an ossuary. Foreground: silhouettes of
> dripping stone teeth framing the top and bottom edges. Midground: wooden stalls, bone shelves,
> walls of skulls in niches holding tiny butter lamps, dozens of red paper lanterns on sagging
> strings. Background: tall skull stacks dissolving into cool teal-grey smoke. [HERO], mid-dash slash
> with a ringed monk's staff leaving a cyan arc. An emaciated hungry ghost with a huge glowing
> translucent belly and a needle-thin neck lunges from the right, about 1.2 times the hero's
> height. Lighting: warm vermilion lantern light from the left casting hard swinging shadows, and
> cold blue-grey light shafts falling diagonally through a ceiling grate on the right, with dust and
> incense smoke visible in the beams. Low saturation except the lanterns, the cyan and the belly
> glow. Moody, dense, handcrafted.

**K2. Blue lotus ice**
> [FORMAT]. A vast frozen cavern of violet-blue translucent ice. Foreground: icicle silhouettes and
> hanging iron chains. Midground: slick ice floor and ledges, with dim frozen human figures visible
> inside the walls. Background: a colossal serpent coil faint inside the far ice and a field of
> countless frozen figures facing away. Fine snow falls in three depth layers. [HERO], mid-air double
> jump over a lunging hound made of ice and chain, sliding across the floor and throwing frost
> sparks. Lighting: cold moonlight caustics through the ice ceiling, and one warm orange iron
> brazier on a ledge casting long warm-edged shadows. Breath steam visible. Indigo and lavender
> palette with a few coral-red glowing cracks. No cyan anywhere except the hero.

**K3. The gilded wilt**
> [FORMAT]. A decaying heaven at endless golden dusk. Foreground: a reflective sky-pool with lotus
> pads. Midground: marble terraces and floating marble islands draped in wilting rose and lilac
> garlands. Background: a giant sleeping golden face with gold leaf peeling off and drifting like
> snow. Petals fall in three layers. [HERO], dashing behind a dancer-warrior in rose silk with ribbon
> blades and a gold halo, about the hero's height. Lighting: a huge low sun behind the scene giving
> strong golden backlit rims on every edge, cool lilac-violet shadows, light shafts full of pollen, and a second
> cool light source: a pale moon-blue glow rising from the sky-pool beneath the lotus pads that
> lights the undersides of the figures, plus the hero's cyan glow.
> The pool reflects everything with slight pixel ripple. Beautiful but subtly rotten.

**K4. Threshold of the descent**
> [FORMAT]. A flooded moonlit monastery courtyard at night. Foreground: ankle-deep, perfectly still
> water forming a mirror floor that reflects everything. Midground: stone niches full of small butter
> lamps, faded prayer flags on sagging lines, a waterfall at the right edge pouring downward into
> the floor. Background: a huge cracked stone wheel of life with a broken rim. [HERO], mid-slash, with
> ripples spreading from the feet. A horned shadow spirit made of smoke rises from the water ahead,
> 1.5 times the hero's height. Lighting: cold silver-indigo moonlight raking through the wheel's
> spokes and casting long spoke shadows across the water, warm golden lamp light on the left, and a
> red-orange forge glow spilling from a doorway. Still, sacred, melancholy.

**K5. Inside the wheel**
> [FORMAT]. A gigantic ring-shaped arena of carved stone over waist-deep mirror water. Foreground:
> dark rim stones and hanging chains. Midground: broken stone spokes standing like pillars.
> Background: enormous ink-black clawed arms gripping the outer rim from beyond the frame, and a
> horned, three-eyed, fanged face at the top edge looking down. [HERO], tiny against the scale,
> mid-leap, lashing a prayer-bead whip toward a descending stone spoke whose shadow sweeps across the
> water. Lighting: cold moonlight from the upper left, a hundred warm butter lamps around the rim, a
> red glow from the giant's third eye. Strong reflections, deep shadows, epic scale.

**The K4 enemy.** The horned smoke spirit is a **Threshold Shade**. It is a 54 px tutorial enemy
that rises at the Descent Gate on the first run only, made of smoke from Kaal's forge. Its verb is
**Rise and Cleave**. The telegraph is 30 f of Wrath-rimmed smoke gathering. It is not a hub
regular.

**Recommendation: lock K1.** It is closest to the quality bar's density (dark frame, layered depth,
small warm lights). It shows the two new signatures, smoke in god rays and the soul colour. It is
also the first realm the vertical slice will build. **K4 is the runner-up** and doubles as the hub
reference.

---

## 9. Checks run on this document

- **Palette-contrast script:** `contrast.py`, in the session scratchpad. It parses every
  `| HUB/R1/R2/R3/UNI |` palette row. The results are in §7.
- **Hex validity:** every `#` code is 6 digits.
- **Banned names:** the §8 prompts contain no project, brand or personal names.

All three results are logged in the CHANGELOG R1 entry.
