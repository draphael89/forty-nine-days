# Proposal G — Gameplay First

Author: R1 gameplay designer. Status: proposal, one of three, for the judge to merge.

**Number convention.** Every tuning number in this file (HP, damage, frames, costs, timings, room
counts, build-hours) is an **ESTIMATE**: a starting value derived from the frame budget at 60 Hz,
the 640×360 / 16 px grid, and the target run length, meant to be tuned in playtests. Numbers about
the reference captures are **MEASURED** (method given). Mythology facts are **SOURCED** with a URL.
No claims about shipped games' internal numbers are made.

**The one-sentence thesis.** Death is not the fail state, it is the progression verb: every death
leaves something behind in the world (an Echo), gives something to carry forward (Remembrance),
and moves a story forward (the Bardo changes). Every system below earns its place by making a death
feel like a step, not a reset.

---

## 1. Titles, pitch, cosmology, narrative loop

**Title options**
1. **BARDO** — short, ownable, names the place you keep returning to.
2. **The Forty-Ninth Day** — the Bardo is traditionally passed in at most 49 days (SOURCED:
   https://en.wikipedia.org/wiki/Bardo); the title promises an ending.
3. **Wheel of Ash** — the cycle (the Wheel) plus burnt offerings (the run currency, see §6).

**Pitch.** *Die, remember, descend: a lit pixel-art action roguelite where each death leaves an
Echo of your last life in the underworld, and the only way off the Wheel is to remember your name.*

**Cosmology.** The Wheel of Becoming is held in the jaws of Yama, lord of death (SOURCED: the
Bhavacakra "held by Yama", https://en.wikipedia.org/wiki/Bhavacakra). Between lives lies the Bardo,
a threshold where souls wait to be weighed. Our soul has died so many times it has forgotten its
name, and without a name it cannot be judged, so it can neither be reborn nor released. It is stuck
in a loop: wake in the Bardo, descend through three lower realms to Yama's seat, fall, wake again.

**What happens at each death (the narrative loop)**
1. **The fall.** The screen drains to the Bardo palette, the soul light shrinks to a point, and the
   killer's silhouette holds for 40 frames. A single line names the killer ("Taken by Needleneck").
2. **The Echo stays behind.** The room you died in will hold *your Echo* next run (see §6.6).
3. **The wake.** You rise from the Rebirth Pool in the Bardo. The Counting Child moves one bead on
   a mala and says something keyed to *how* you died.
4. **The return.** Unspent Joss is gone. Remembrance, Incense and story flags persist.
5. **What the soul learns.** Each boss's first defeat returns one **syllable of the soul's name**
   (4 total: three realm bosses plus Yama). Each NPC's relationship arc, completed through gifts
   of Incense and repeat conversations, returns one more (4 NPCs, 4 syllables). The name has 8
   syllables; the player sees the name fill in as a row of glyphs on the Pool's rim.

**How dialogue evolves.** Each NPC line is a record `{id, priority, requires, once}` where
`requires` tests a small state vector: `deaths`, `lastKiller`, `lastRoomType`, `bossesBeaten[]`,
`vesselUsed`, `relLevel[npc]`, `nameSyllables`, `clears`. The highest-priority unseen matching line
plays; a fallback pool of short barks covers the rest. Example arcs:
- Death 1: Kesh, "Again? No, you don't remember. Sit. The lamp is still lit."
- Killed by the Ox-Head Warden three times in a row: Oshu, "Stop meeting him head-on. Oxen don't
  turn."
- After the first clear: the Child, "You won. He gave you a throne. You came back here anyway.
  Why?"
This is cheap (a JSON table plus one matcher) and is the main source of "the world noticed me".

**Breaking the cycle (ending).**
- **First clear:** Yama falls, then offers rebirth as a god. Accepting is forced: the screen whites
  out and you wake in the Bardo as a "Deva" for one line before it decays back. The cycle holds.
- **True ending:** reach Yama with all 8 syllables. In his final phase he offers rebirth again, and
  a third prompt appears: **Speak your name.** Holding it for 3 seconds while the Three Poisons
  attack (you must survive, not win) extinguishes the Wheel. The Bardo empties NPC by NPC; Kesh
  blows out the lamp. Credits roll over the empty hub.
- **After the ending:** the game continues as "Bodhisattva mode". You choose to return to free
  others. NPC dialogue switches to a post-game pool and Vows (heat) unlock fully.

---

## 2. The Bardo hub

**Size and layout.** 104 tiles wide × 34 tiles tall (1664×544 px: 2.6 screens wide, 1.5 tall).
The camera scrolls both ways. Running end to end takes about 12 s (ESTIMATE: 1664 px ÷ 135 px/s).
The hub is a side-view slice through a vast hollow stupa, and is one fixed hand-authored map with
no RNG.

| X (tiles) | Area | Contents |
|---|---|---|
| 0–14 | **Rebirth Pool** (lowest floor, y 28–33) | Still black water reflecting the lamp. You rise here after each death. The name glyph row is carved on the rim. Cool key light from below the water. |
| 15–34 | **The Lamp Hall** (two floors, linked by a stair) | Kesh and the Great Butter Lamp, a 3×5-tile emissive brazier and the hub's warm key light. Metaprogression station. |
| 35–52 | **Tea-house of Forgetting** (mid floor, raised 4 tiles) | Pell's counter, cushions, a hanging kettle with steam particles. Keepsake rack. |
| 53–70 | **Ossuary of Vessels** (descends 6 tiles) | Oshu's workbench. Vessels hang on bone racks as lit mannequins; walking up to one equips it. A training dummy pit (6×4 tiles) for trying moves. |
| 71–88 | **Gallery of Beads** (upper catwalk) | The Counting Child sits on a prayer-wheel beam. Vow shrine (heat). The Codex wall: one glowing tile per enemy seen. |
| 89–104 | **The Mouth** (descent gate) | A carved jaw of Yama 10 tiles tall, the Wheel painted inside it. Stepping into the throat starts the run, and the camera dollies down. |

**Lighting recipe.** Ambient deep indigo (`#1b1730`) at about 15% intensity. Warm key: the Great
Lamp (amber, radius 220 px, casts long shadows of the hall pillars across the Tea-house). Six small
butter lamps (radius 48 px) mark each station, so lights double as wayfinding. Cool counter-light:
the Rebirth Pool, a cyan point light under the water, radius 160 px, pointing up. Prayer flags
strung across the top 8 tiles sway on a seeded sine, and their shadows move across the walls.

**Palette (the hub).** No ramp enters the soul's reserved 315°–345° band (§3).

| Ramp | Steps (dark → light) |
|---|---|
| Void indigo | `#0e0b1a` `#1b1730` `#2c2748` `#423b66` |
| Mist stone | `#3a3550` `#5a5470` `#807a94` `#aaa4b8` |
| Butter-lamp amber (emissive) | `#6b3a10` `#b8681c` `#f0a838` `#ffe08a` |
| Bone and paper | `#4a4238` `#7d7262` `#b8ab92` `#e8dfc8` |
| Pool water (cool emissive) | `#0a1420` `#12304a` `#2a5a7a` `#6aa0c0` |
| Flag dyes (accents, one step each) | `#7a2e2a` `#c9b26a` `#2e5a7a` `#4f7a4a` |

**NPCs (4).** Each one gives exactly one system. Their relationship arcs are the story.

| Name | Role and what they give | Look (px) | Personality |
|---|---|---|---|
| **Grandmother Kesh**, Lamp-Keeper | Metaprogression: spend Remembrance on the Lamp's wicks (§6.5). | 30 px, hunched, shawl of layered lilac cloth, both hands cupped around a small lit lamp, so she is a moving light source. | Dry, patient, has seen ten thousand souls. Teases. Never lies, often omits. |
| **Oshu**, Bone-Carver | Vessels: unlock and upgrade with Remembrance; a sparring dummy. | 52 px, broad horned figure in a leather apron, carving knife, one glowing ember eye. | Blunt craftsman. Gives practical combat tips keyed to how you died. |
| **Pell**, Tea-Mistress of Forgetting | Keepsakes: take one cup before a run, a passive modifier (§6.3); accepts Incense gifts for everyone. | 34 px, tall thin woman, wide straw hat, steam always rising from her cup. | Gentle, sad. She serves the tea that makes souls forget, and is quietly trying to stop. |
| **The Counting Child** | Vows (heat), the Codex, and the death count. The story's spine. | 20 px, small, a face hidden under a too-big mask, a 108-bead mala longer than its body. | Curious and unsettling. Asks questions. The twist: it is the soul's next life, waiting to be born. |

---

## 3. The underworld realms

**Recommendation: 3 realms plus the hub, plus one final arena.** Depth over breadth: three realms
of about 10 room templates each is 30 hand-authored rooms. That is the most an agent team can
light, populate and tune to the Emberwick bar in one long session. A fourth realm would cost about
the same as all the polish work (ESTIMATE, from the tier table in §9). The realms follow the
cosmology's lower states, ordered from hunger to pain to bliss, so the final trap is comfort.

**Run structure (target 22–30 min).** Each realm has 7 rooms plus a boss. The room order is a fixed
pacing spine filled with seeded content:

`Entry → Combat → Combat → [choice: Elite | Trial] → [choice: Shop | Rest] → Combat → [choice: Vessel | Echo | Story] → Boss antechamber (rest) → BOSS`

Each room is 35–70 s and each boss 2–3 min, so a realm is about 7.5 min (ESTIMATE: 7 × 50 s +
150 s). Three realms plus Yama (4 min) plus hub time comes to about 28 min. Exits are doors that
show their reward icon (Hades-style), so every room ends with a choice.

**Room construction (buildable).** Rooms are hand-authored tile templates: an ASCII grid plus spawn
markers, light markers and seeded decor zones. Seeded variation (wave composition, decor, hazard
timing, which of 2–3 door positions open, mirrored or not) makes 10 templates feel like about 40.
Rooms are 1–3 screens wide (40–120 tiles) or 2 screens tall (46 tiles). Full procedural room
generation is **cut**: it costs a lot and adds little feel per build-hour in a combat roguelite.

### Shared hero colour rule
The hue band **315°–345° (lotus pink/magenta) is reserved for the soul**: the hero's scarf, soul
light, Remembrance shards and your own Echo. No realm or hub ramp below uses that band (checked:
the warmest reds are vermilion at about 5–15°, the coolest violets about 255°).

### Realm I — The Pretamire (realm of hungry ghosts)
- **Mythic basis.** Pretas are ghosts with enormously distended bellies and long, thin necks, who
  can never eat enough (SOURCED: https://en.wikipedia.org/wiki/Preta). Offerings, including burnt
  joss paper, are made to feed them (same source).
- **Mood.** A drowned salt-marsh of abandoned offering shrines. Quiet and starving. Ghost-jade fog,
  with amber lanterns left by the living that the ghosts crowd around.
- **Palette**

| Ramp | Steps (dark → light) |
|---|---|
| Bog black-green | `#0b120e` `#16241b` `#24382a` `#3a5440` |
| Ghost jade (emissive) | `#1e5a4a` `#3a9a7a` `#7ad6b0` `#d0ffe8` |
| Reed ochre | `#3a3216` `#6a5a2a` `#a08a44` `#d0bc72` |
| Offering amber (emissive) | `#5a2a08` `#a8561a` `#e89a3a` `#ffd890` |
| Salt crust | `#5a6058` `#8a9088` `#c0c4b8` `#eef0e4` |
| Rot wood | `#2a1e16` `#4a3626` `#6e543a` |

- **Light recipe.** Low green ambient. Jade fog is a large dim emissive layer in the midground.
  Warm keys come from offering lanterns on poles, radius 64–96 px, with hard shadows from reeds and
  shrine posts. Pretas themselves emit faint jade (radius 24 px). Contrast: warm islands in a cool
  sea.
- **Traversal and hazards.** Shallow brine (slows to 70%), sucking mud pits (sink over 90 frames,
  jump out), stilt walkways with drop-through planks, hanging lantern-ropes you can pogo off, and
  rotting bridges that collapse 30 frames after you land.
- **Room archetypes (10):** Reed Flats (60×23, open arena with brine pools) · Stilt Village
  (80×23, two tiers of walkways) · Lantern Procession (100×23 gauntlet; lanterns attract Lampmaws)
  · Sinking Shrine (40×46 vertical shaft, mud rises during the fight) · Offering Altar (Shop:
  a Preta merchant who is "fed" with Joss) · Still Pool (Rest) · Drowned Ossuary (Vessel room) ·
  Hunger Trial (survive 45 s while the lanterns go out one by one) · Echo Hollow · Boss antechamber
  (a long pier into fog).
- **Set pieces.** A colossal Preta silhouette crossing the far background every 90 s, its lantern
  sweeping the parallax layer. A field of thousands of tiny paper offerings floating on the water.
- **Music and ambience.** Detuned bowed metal, a slow heartbeat drum at 54 bpm, distant chewing
  sounds. Combat adds frame-drum ostinato. Room-tone wind plus dripping.

### Realm II — The Twin Hells (Naraka)
- **Mythic basis.** Buddhist hell-schemes pair Eight Great Hot Narakas with Eight Great Cold
  Narakas (SOURCED: https://en.wikipedia.org/wiki/Naraka_in_Buddhism). The guards come from Ox-Head
  and Horse-Face, guardians of the underworld (SOURCED:
  https://en.wikipedia.org/wiki/Ox-Head_and_Horse-Face).
- **Mood.** An industrial hell split horizontally: molten foundries below, frozen penitent galleries
  above. Every room has both, so the realm's signature is a hard warm/cool split inside one frame.
- **Palette**

| Ramp | Steps |
|---|---|
| Iron black | `#120e0e` `#241c1c` `#3a2e2c` `#564440` |
| Molten (emissive) | `#5a0e04` `#b8300a` `#f07a1a` `#ffd060` |
| Brimstone | `#3a2618` `#5e3e26` `#8a5e3a` `#b8885a` |
| Glacier | `#0e1a2e` `#1e3a5e` `#4a78a8` `#a0d0f0` |
| Frost (emissive) | `#6a90b0` `#b0d4ee` `#e8f6ff` |
| Chain bronze | `#3a2a12` `#6a4e22` `#a07a3a` `#d4b064` |

- **Light recipe.** No ambient sky. Lava channels along the floor are long emissive strips that
  light upward, and cold skylight shafts with bluish point lights come down from ice ceilings. The
  middle band of each room is where the two meet, and where shadows are longest. Furnace doors
  pulse (sine, 2 s).
- **Traversal and hazards.** Lava (instant 25 dmg and knockback to the last safe tile), ice floors
  (low friction, 85% momentum kept), freezing steam vents that chill, hanging chains (climbable,
  swing), crushers on 3 s cycles, and ice bridges that the Molten boon can melt.
- **Room archetypes (11):** Foundry Floor (60×23) · Chain Gallery (80×30, swinging chains over
  lava) · Crusher Row (100×23 gauntlet) · Frozen Penitents (40×46 shaft, ice ledges) · Scales Hall
  (arena split into hot and cold halves) · Smith's Forge (Shop) · Hot Spring (Rest) · Frozen Crypt
  (Vessel) · Trial of Two Hells (the floor alternates lava and ice every 8 s) · Echo Cell ·
  antechamber (a bridge over a lava fall).
- **Set pieces.** An endless chain of penitents dragged across the far background. A frozen giant
  whose eye opens when you pass.
- **Music and ambience.** Anvil percussion on the downbeat, bass drones, ice cracking on off-beats;
  the score crossfades between hot and cold stems by the player's height in the room.

### Realm III — The Gilded Heaven (Deva realm)
- **Mythic basis.** The god realm of the Wheel, the most pleasant rebirth and still inside the
  cycle (SOURCED, general structure: https://en.wikipedia.org/wiki/Bhavacakra). The trap is bliss.
- **Mood.** Too beautiful. Gold-leaf palaces floating on cloud, eternal golden hour, devas who
  smile while they fight. It should feel like the safest-looking realm with the hardest enemies.
- **Palette**

| Ramp | Steps |
|---|---|
| Lapis sky | `#0c1230` `#1a2a6a` `#3a5ab0` `#7aa0e8` |
| Gold leaf (metal) | `#4a3208` `#8a6418` `#d4a42c` `#fff0a0` |
| Marble | `#6a6458` `#a8a08c` `#dcd4bc` `#fffaf0` |
| Cloud haze | `#5a8a9a` `#8ac0cc` `#c8eef0` |
| Celadon | `#2a4a3a` `#4a7a60` `#80b098` `#c0e0cc` |
| Shadow violet | `#1a1430` `#2e2450` `#4a3c78` |

- **Light recipe.** The only realm with a strong directional sun: a warm low sun at screen right,
  emulated with a big distant point light. Cool lapis sky fill. Gold surfaces have high specular,
  so gilded edges flare. Shadows are long, violet and cast across marble. Indoors, the warm sun
  only comes through windows, as hard bright shafts.
- **Traversal and hazards.** Cloud platforms (solid until you stand 60 frames, then thin), wind
  lifts (vertical updrafts), bell-ropes (pull to ring: stun nearby enemies), sunbeam lines that
  burn 4 dmg every 0.5 s, and gold mirrors that bounce projectiles.
- **Room archetypes (11):** Cloud Terrace (60×23) · Bell Tower (40×46 shaft, wind lifts) · Hall of
  Mirrors (80×23) · Garden of Lotus Sleepers · Sun Colonnade (100×23 gauntlet, sweeping sunbeams)
  · Celestial Bazaar (Shop) · Nectar Fountain (Rest) · Reliquary (Vessel) · Trial of Bliss (no
  damage taken = big reward; any hit ends it) · Echo Pavilion · antechamber (a stair into the sun).
- **Set pieces.** A palace the size of the background, slowly rotating. Hundreds of distant devas
  bowing in sync when you enter.
- **Music and ambience.** Bright bells and a gentle choir that slowly detunes the longer you stay.

### Final arena — The Hub of the Wheel
A circular 60×34 arena (1.5 screens tall) inside the Wheel's centre, with black lacquer, vermilion
(`#c8301a`) spokes and gold. It has six spoke platforms. The centre shows the pig, snake and rooster
of the Wheel's hub, the three poisons (SOURCED: https://en.wikipedia.org/wiki/Bhavacakra).

---

## 4. The protagonist — the Nameless

**Size: 32 px tall standing (34 px with the flame of the hood), 16 px wide; hitbox 10×28.**
Reasons:
- **The Emberwick hero is too small for combat.** MEASURED: in `emberwick_mosswake_start.png`
  (1280×720, a 2× capture), the hero spans about 39×30 capture px, so about 20×15 px at 640×360.
  That reads well for exploration, but its limbs are 1–2 px, too small for readable wind-ups,
  weapon arcs and hit reactions.
- **32 px is 2 tiles,** so a 28-px hitbox fits 2-tile gaps, and level geometry stays in clean
  tile multiples.
- **Screen room.** At 32 px, the 360-px screen holds about 11 hero-heights vertically, and the
  640-px screen about 40 hero-widths, which is enough space for 2–3 screen arenas with 6–8 enemies.
- **No higher than about 40 px.** Above that, bosses at 3–4× hero size would no longer fit on
  screen.

**Look.** A small cloaked figure: plum-black hooded cloak (`#1c1020` `#2e1a34` `#4a2a52`), a
bone-white mask (`#e8dfc8`) with two slit eyes that glow lotus pink, and a long lotus-pink scarf
(`#7a1048` `#d02a78` `#ff6aa8` `#ffd0e4`, emissive) that trails 12–20 px behind as a simple
verlet rope with 6 points. Silhouette test: in pure black, it should read as a hood, a cape and a
streamer.

**The soul light (diegetic HP).** The hero carries a pink point light (radius 56 px at full HP,
shrinking to 24 px at 10% HP). In dark rooms your health is visible as how much of the world you
can see. This is cheap, thematic, and makes every frame lit by the player.

**Colours that pop.** The magenta band is reserved (§3), the mask is the brightest neutral on
screen, and the cloak is darker than every realm's midground. The hero never blends in.

**Moveset (all vessels share it).** Timings at 60 Hz.

| Move | Spec |
|---|---|
| Run | 135 px/s max, reached in 6 frames; stops in 4 frames |
| Jump | Variable height, 1.5 to 4.5 tiles. Coyote time 6 f, jump buffer 8 f, apex hang (half gravity near the top of the jump) |
| Double jump | 3 tiles, with a pink ring burst (a light flash) |
| Wall slide and jump | Slide at 60 px/s; jump kicks off 1.5 tiles away |
| Dash | 64 px in 10 f, i-frames 2–9, cooldown 36 f, works in the air. Passes through enemies |
| Drop through | Down + jump on planks |
| Attack | Combo depends on vessel. Light hits stop for 3 f, heavy 6 f, kills 8 f |
| Down-strike | In the air: pogo off enemies and hazards (bounces 2.5 tiles) |
| Special | Vessel-specific (§6.1) |
| Skill 1 / Skill 2 | Cooldown abilities (§6.2) |
| Swap | Change vessel; the swap itself strikes (§6.1) |
| Interact | Doors, NPCs, pickups |

**Animation list (frame counts, ESTIMATE).** Idle 6 · run 8 · jump-up 2 · apex 2 · fall 2 ·
land 3 · double-jump 4 · wall-slide 2 · wall-jump 3 · dash 4 · hurt 3 · death 10 · rise from pool
12 · interact 4 · plus per vessel: 3-hit combo (5/5/7), air attack 5, down-strike 3, special 8–10,
swap-in strike 6. About 70 shared frames plus about 35 per vessel. Frames are posed from a
skeleton (bone angles per key) and painted by the character painter, not hand-drawn per frame.

---

## 5. Enemies and bosses

**Telegraph grammar (all realms).** Every attack has an anticipation pose and a flash: the
attacking part (eyes, weapon or mouth) turns emissive warm white `#fff4c0` for the wind-up.
Attacks you cannot block or interrupt flash red `#ff3a20` instead. Normal wind-ups last 18–30
frames and heavy or boss wind-ups 36–60 frames (ESTIMATE: 1.5–4× a ~15-frame human reaction
window). Each enemy has one verb, one telegraph and one weakness, so the Codex entry is one line.

| Realm | Enemy | Size | Look | Verb | Telegraph | AI | Weakness |
|---|---|---|---|---|---|---|---|
| I | **Needleneck** | 28×14 | Bloated Preta, a 1-px neck that coils | **Lunge-bite**: the neck shoots out 4 tiles | Neck coils back, mouth glows (24 f) | Walks toward you; bites at 2–4 tiles | Neck stuck in the ground for 40 f after a miss; hits there do ×2 |
| I | **Lampmaw** | 18×14 flyer | Moth-ghost with a paper-lantern belly | **Dive** in a straight line | Hovers, wings flare, faint guide line drawn (30 f) | Circles above; dives at the nearest light, including your Lamp skill | Hitting it before the dive drops it to the floor, stunned for 60 f |
| I | **Mire Glutton** | 48×40 | Huge belly, tiny arms, mouth the width of its body | **Inhale**: pulls you 3 tiles, then spits a bile arc | Belly swells, particles stream inward (45 f) | Slow; inhales whenever you are within 8 tiles | Any hit to the open mouth during the inhale staggers it for 90 f |
| II | **Ox-Head Warden** | 44×36 | Ox-skull helm, iron maul | **Charge** to the wall | Paws the ground, nostrils glow molten (36 f) | Patrols; charges once you are in line of sight | Hitting a wall stuns it for 120 f; it cannot turn mid-charge |
| II | **Frost Penitent** | 30×16 | Chained, kneeling, ice-rimed | **Ice line**: spikes erupt along the floor | A crack of frost pixels crawls along the floor (40 f) | Stationary, faces you, fires every 3 s | Fire (Pyre burn) cancels the line and thaws it into a free kill |
| II | **Brand-Kite** | 22×18 flyer | Burning paper kite on a chain | **Bomb**: drops 3 coals | Each coal's light grows on the floor where it will land (30 f) | Strafes above you | Down-strike pogo or any projectile pops it |
| III | **Gandharva** | 24×16 floater | Smiling musician-deva with a lute | **Song ring**: an expanding ring | 1-px ring outline grows while the lute is raised (36 f) | Hovers at range; rings stack | The ring has a gap facing away from it; dash through the gap |
| III | **Gilded Guard** | 40×22 | Four-armed, gold shield | **Parry**: counters front hits | Shield glints white (one 6-f flash, then 50 f held) | Advances, guards, punishes | Hit from behind, or during its 30-f recovery after a counter |
| III | **Lotus Sleeper** | 20×24 rooted | Huge white bud | **Lull**: pollen cloud, slow 50% | Bud swells and glows (60 f) | Stationary, pulses every 5 s | Fire destroys it in one hit; pogo-able |

Elites are a regular enemy with a halo, ×2.5 HP and one extra boon-like trait (shielded, splits on
death, fast, or leaves a hazard trail): a seeded pick, no new art.

**Bosses**

| Boss | Arena | Phase 1 | Phase 2 (50% HP) | Phase 3 (20%) |
|---|---|---|---|---|
| **The Unfed** (Realm I), a Preta 6 tiles tall whose belly is a lantern-lit cavern | 60×23 marsh arena with 3 stilt platforms | *Neck sweep*: the head sweeps across the floor (the neck glows 45 f; jump it). *Gorge*: swallows a lantern, and the room darkens to the soul light only | Belly splits: Needleneck adds spawn from it. *Hunger beam*: a jade beam aimed at you (a guide line, 50 f) | Grabs the stilt platforms and eats one every 15 s, so the arena shrinks |
| **Magistrate of the Scales** (Realm II), a seated judge with brass scales; one pan molten, one frozen | Scales Hall, 60×30, two halves | *Weigh*: the heavier pan slams down on the side you stand on (the pan glows red, 40 f; unblockable) | *Sentence*: summons an Ox-Head charge from each wall in turn | The halves swap every 10 s: the lava half freezes and the ice half melts; standing in the wrong half when it swaps does 20 dmg |
| **The Thousand-Eyed Sovereign** (Realm III), a radiant king with eyes across his robe | Cloud Terrace, 80×23, with sun mirrors | *Gaze*: 3 eyes open and fire beams along their line (the eye turns white, 30 f) | *Court*: Gandharva and Guard adds; he heals 1%/s while any deva lives | *Dimming*: the sun sets in 20 s while he gains speed; mirrors bounce your projectiles back at him for ×2 |
| **Yama, Holder of the Wheel** (final) | Hub of the Wheel, 60×34 | *Mirror of Karma*: summons 2 Echoes of your **own previous deaths** (the Echo system, reused) while he throws chained hooks (the hook glows, 36 f) | *The Wheel turns*: the six spokes light in sequence; a lit spoke is lethal; he slams from the centre | *The Three Poisons*: Yama falls, and the Pig (charge), Snake (whip from the floor) and Rooster (aerial dive) chase each other in a circle. Each reuses one realm enemy's AI at boss scale. True ending: the "Speak your name" hold |

---

## 6. Systems

### 6.1 Vessels (Skul-style swaps)
You pick one vessel in the Ossuary before the run. A second one is found in the run's Vessel room
(a corpse of a past life you inhabit). You carry two; **Swap** (cooldown 5 s) switches them, and
the incoming vessel performs a **swap strike** (an invulnerable attack, 25 dmg). Boons attach to
*slots* (Attack, Special, Dash, Swap, Skill), not to vessels, so they carry across a swap. That is
the source of the build fun.

| Vessel | Weapon | Combo (dmg) | Special | Identity |
|---|---|---|---|---|
| **Pilgrim** | Ringed staff | 10 / 10 / 18, 2.5-tile reach | **Vault**: plant the staff and pole-vault 5 tiles over enemies, striking 20 below | Balanced mobility; the starter |
| **Executioner** | Great cleaver | 22 / 34 (2 hits), 40 f per swing, armour while swinging | **Earthsplitter**: a ground slam with a 4-tile shockwave, 40 dmg | Slow, heavy; best with Chill and Shatter |
| **Thief** | Twin hooked knives | 6 ×5, cancel into dash | **Shadowstep**: blink 4 tiles behind the nearest enemy; the next hit crits (×2) | Fast, crit-based; best with Mark |
| *Bell-Ringer* (cut-first) | Hand bell, ranged | Sound pulses at 3 tiles, 8 dmg | **Toll**: a large stunning ring | Ranged option, only if time allows |

Each vessel has 3 **Aspects** (Hades-style alternate versions) unlocked at Oshu with Remembrance:
for example, *Pilgrim of Wandering* (the vault can be used twice) or *Executioner of Mercy* (kills
heal 2). Aspects are data, not art. A cheap way to add replay value.

### 6.2 Skills (cooldown abilities)
Two slots. Skills come from Skill rooms (pick 1 of 3) and you can replace them.

| Skill | Cooldown | Effect |
|---|---|---|
| **Butter Lamp** | 12 s | Place a lamp (a real light, radius 80 px) for 8 s; enemies in its light take 3 dmg/0.5 s; it attracts Lampmaws |
| **Bell of Waking** | 10 s | Stun everything within 5 tiles for 60 f |
| **Vajra Throw** | 6 s | A boomerang that hits twice, 20 + 20 |
| **Prayer Wheel** | 14 s | 3 orbiting wheels for 6 s, 6 dmg per touch |
| **Bone Trumpet** | 12 s | Fear: enemies in an 8-tile cone flee for 2 s |
| **Sky Burial** | 18 s | 3 vultures strike the 3 strongest enemies for 30 each |
| **Mirror Ward** | 9 s | Reflect projectiles for 45 f |
| **Earth Mudra** | 8 s | Raise a 2×3-tile stone pillar: a platform and a wall |

### 6.3 Boons — the Four Wardens
Boons are offered by four **Wardens**, spirits of the Wheel. Each has a status effect, a colour
and an icon shape, so they read at a glance. A boon room shows 3 boons from one Warden. Each Warden
offers a boon for each slot (Attack, Special, Dash, Swap, Skill) plus passives. Rarity tiers are
Common / Rare / Radiant, at ×1 / ×1.5 / ×2 of the base number.

| Warden | Status | Rule |
|---|---|---|
| **Sukh of the Pyre** (orange) | **Burn** | 2 dmg/0.5 s for 3 s; stacks up to 5 |
| **Neya of the Cold Hells** (ice blue) | **Chill** | −10% speed per stack; 5 stacks = **Frozen** 2 s; heavy hits on Frozen = **Shatter** (×2.5 and ends the freeze) |
| **Gharu the Vulture** (bone/red) | **Mark** | A marked enemy takes +50% crit chance; it moves to the nearest enemy on death |
| **Tamsin of the Bells** (gold) | **Resonance** | Each hit adds 1; at 6, a chime hits 3 nearby enemies for 15 |

**Boons (18)**

| # | Warden | Boon | Slot | Effect (Common) |
|---|---|---|---|---|
| 1 | Pyre | Kindling Strike | Attack | Attacks apply 1 Burn |
| 2 | Pyre | Pyre Vault | Special | The special leaves a fire trail, 3 Burn/s, for 3 s |
| 3 | Pyre | Cinder Step | Dash | Dash through an enemy: 2 Burn |
| 4 | Pyre | Funeral Rite | Passive | An enemy that dies Burning explodes, 20 dmg in 2 tiles |
| 5 | Cold | Frostbite Edge | Attack | Attacks apply 1 Chill |
| 6 | Cold | Hail Swap | Swap | The swap strike Freezes for 1.5 s |
| 7 | Cold | Rime Skin | Passive | When hit: 2 Chill on the attacker and −20% damage taken for 2 s |
| 8 | Cold | Glacier Heart | Passive | Shatter damage ×3.5 instead of ×2.5 |
| 9 | Vulture | Carrion Eye | Attack | Every 4th hit Marks |
| 10 | Vulture | Talon Dash | Dash | Dash Marks every enemy passed through |
| 11 | Vulture | Sky Burial Rite | Passive | Crits heal 1 HP (at most 1/s) |
| 12 | Vulture | Last Rites | Special | The special does ×2 to enemies below 30% HP |
| 13 | Bells | Temple Chime | Attack | Hits add 2 Resonance instead of 1 |
| 14 | Bells | Ringing Vault | Special | The special triggers the chime immediately |
| 15 | Bells | Echo Toll | Skill | Skills add 6 Resonance to everything they hit |
| 16 | Bells | Bell-Rope | Swap | The swap pulls enemies within 4 tiles toward you |
| — | Duo | **Steam Wake** (Pyre + Cold) | — | Burn on a Chilled enemy makes a steam cloud: 5 dmg/0.5 s, blocks projectiles |
| — | Duo | **Thunder of Vultures** (Vulture + Bells) | — | Chimes always crit on marked enemies |

There are six Warden pairs. Ship the 2 duos above first, and add the other 4 (Pyre+Vulture,
Pyre+Bells, Cold+Vulture, Cold+Bells) when tuning allows. Duos appear only once both Wardens'
prerequisites are owned, which is what pushes players toward deliberate builds.

**Build examples.** *Executioner + Cold*: chill with the swap, then shatter with the cleaver.
*Thief + Vulture*: mark with dashes, then crit with knives. *Pilgrim + Bells + Pyre*: the vault
chimes the room and burn finishes it.

**Hammers (vessel upgrades).** "Oshu's Chisel" rooms offer 1 of 3 vessel-specific modifiers (for
example, "the Pilgrim combo has a 4th hit"). This is the second build axis, owned by the vessel.

**Keepsakes (Pell's teas).** One per run, chosen in the hub: *Bitter Tea* (+25 max HP), *Smoke Tea*
(the first boon room in each realm offers a Radiant), *Salt Tea* (enter each realm's boss at full
HP), and one tea per Warden that guarantees that Warden's first offer.

### 6.4 Currencies (3)
| Currency | Scope | Earned | Spent |
|---|---|---|---|
| **Joss** (burnt-offering paper; SOURCED: https://en.wikipedia.org/wiki/Joss_paper) | Lost on death | Enemies (1–3), Joss rooms (60–100), Echo kills | Shops: boons 120–180, heals 60, skill 100, reroll 40 |
| **Remembrance** (pink shards) | Persistent | Bosses (30/50/80/150 by realm), elites (5), Trials (20), Echo (half of what you lost) | Kesh's Lamp; vessel and Aspect unlocks at Oshu |
| **Incense** | Persistent | 1 per realm boss, Story rooms | NPC gifts (relationship and name syllables) |

### 6.5 Metaprogression — the Lamp of Kesh
Eight wicks with 3–5 ranks each. Costs rise 15 / 30 / 60 / 100 / 150 Remembrance. A full Lamp costs about
1,200 Remembrance, and all vessels and Aspects about 1,400 more (2 vessels × 200 plus 9 Aspects
× about 110), so full unlocks take about 25–30 runs (ESTIMATE: ≈ 2,600 ÷ about 90 Remembrance per
average run). The Lamp
can be **re-lit**: refund it and spend again for free, so experimenting costs nothing.

| Wick | Per rank | Max |
|---|---|---|
| Vitality | +10 max HP (base 100) | 5 |
| Breath | +1 Bardo Breath per run (§6.6) | 2 |
| Swiftness | Dash +1 charge | 1 (cost 100) |
| Fortune | +25 starting Joss | 4 |
| Clarity | +1 boon reroll per run | 3 |
| Resolve | +5% damage while above 80% HP | 4 |
| Insight | Doors also show the room *after* | 1 (cost 150) |
| Kinship | The Echo drops +25% of what you lost | 2 |

### 6.6 The death-and-return mechanics (the core fantasy)
- **Bardo Breath (once per run, base).** At 0 HP the world freezes to 25% speed and inverts to the
  Bardo palette (a post-process palette swap) for 150 frames. Land any hit in that window and you
  come back at 30% HP. Miss it and you die. Death defiance that you have to earn by playing.
- **The Echo of your last self.** The room you died in, in the same realm and at the same position
  in the spine, holds your Echo next run: your last vessel, 2 of your last run's boons, 60% of your
  last max HP, pink-grey. It is driven by the player controller with AI input, so it costs almost
  nothing to build. Killing it returns half the lost Joss as Remembrance plus a pick of 1 of the 2
  boons. This turns "I died to the Magistrate" into "my ghost is waiting by the Magistrate".
- **Death recap.** The death screen shows the run timeline (rooms as icons, the killer, boons) for
  3 seconds. It teaches without text.

### 6.7 Heat — the Counting Child's Vows
After the first clear, each Vow adds 1–3 **Weight** per rank. Weight 1–32. A clear at a new highest
Weight gives a one-time Remembrance bonus of 20 × Weight. Vows: *Hungry* (enemies +20% HP per
rank, 3) · *Swift* (+15% enemy speed, 2) · *Many* (+1 enemy per wave, 2) · *Bitter Tea* (no
keepsake, 1) · *Unlit* (soul light −25%, 2) · *No Breath* (no Bardo Breath, 1) · *Haunted* (Echoes
spawn in every realm, 1) · *Thrifty* (shop prices +40%, 2) · *Elite* (one extra elite trait, 2) ·
*Judged* (bosses get a 4th phase move, 1).

### 6.8 Rewards per room type
| Room | Reward | Frequency per realm |
|---|---|---|
| Combat | Door icon: Boon, Joss (60–100), Skill, Chisel or Heal (+25) | 3 |
| Elite | Boon at Rare or better, plus 5 Remembrance | 0–1 (choice) |
| Trial | 20 Remembrance; a Radiant boon if no damage taken (Realm III) | 0–1 (choice) |
| Shop | Spend Joss | 0–1 (choice) |
| Rest | Heal 40% or upgrade one boon's rarity | 0–1 (choice) |
| Vessel / Echo / Story | Second vessel / your Echo / an NPC meeting plus Incense | 1 (choice) |
| Antechamber | Heal 20% and a guaranteed Joss pile | 1 |
| Boss | Remembrance, 1 Incense, name syllable (first time), Radiant boon | 1 |

---

## 7. Art direction — painted in code, lit in real time

**What the captures teach (from studying the 5 Emberwick frames).**
- **Layered depth.** Each frame has 4 depth bands: near-black foreground silhouettes (hanging moss,
  roots, a ceiling frame along the top 10%), a fully detailed play layer, a mid layer at about 60%
  contrast, and a far layer that is almost flat fog colour. Value, not blur, sells depth.
- **Low saturation with small, intense lights.** Light sources are a few bright pixels with a soft
  halo (the yellow-green bulbs, teal mushrooms, the orange lamp in a window). Most of the frame is
  one hue family, and the lights supply the accents.
- **Dense micro-detail on the play layer.** Mossy edges, drips and chains break every horizontal
  edge.
- **What to do better.** The Emberwick hero is a dark 20-px silhouette that can vanish (see
  `emberwick_heartroot.png`). Samsara's hero is larger, carries a light and owns a reserved hue.

**Pixel elements.** Every painted pixel carries albedo (palette index), height (0–15),
normal (derived from height plus painter-authored bevels), emissive (0–15) and a material ID.

| Material | Look recipe |
|---|---|
| Stone / marble | 3–4 step ramp, height bevels on block edges, a light top edge, chipped corners from seeded noise |
| Wood / bone | Grain streaks along one axis; bone gets a warm rim |
| Cloth | Flat, low height, soft fold lines; prayer flags and cloaks sway on seeded sines |
| Metal / gold leaf | High specular: one bright pixel on the edges facing the light |
| Ice | Low albedo variation, high spec, a faint cool emissive at the edges |
| Lava / jade fog / lanterns | Emissive; lit pixels never darken below 50% |
| Ghost flesh | Partly emissive, dithered edge against the background (world-anchored dither) |

**Lighting recipe.** One ambient colour per realm at 10–20%; 2–8 point lights per screen, each
with colour, radius and height, normal-mapped against the per-pixel normals. Shadows by marching
through the height and occlusion map from each light (2D occluders: tiles plus props flagged
`castsShadow`). A shoulder tonemap keeps bright lights from clipping to white. A final palette snap
through an OKLab lookup table with an ordered dither in world space.

**Consistency rules**
1. Characters get a 1-px outline in the darkest step of their own ramp, never pure black; tiles
   get no outline.
2. At most 3 ramps per prop or character, plus emissive.
3. Every emissive pixel belongs to an object that also casts a real light, and every light has a
   visible source.
4. Parallax: far 0.15, back 0.35, mid 0.6, play 1.0, foreground 1.25. The foreground is at most
   20% of the frame height and always near-black.
5. Atmospheric depth by lerping toward the realm fog colour (far 70%, back 45%, mid 20%).
6. The 315°–345° hue band is reserved for the soul. White-yellow means "an attack is coming", red
   means "unblockable".
7. Whole-pixel positions on screen; no sub-pixel rendering of sprites. Camera snapping by integers
   at the 640×360 grid.

---

## 8. Key-art prompts (five candidates)

Each prompt is self-contained: 16:9, side view, no HUD, a 640×360-like pixel grid, the hero mid-
action, an enemy, three parallax layers, and two or more lights with warm/cool contrast and visible
shadows. No title or studio names are included.

1. **Pretamire.** "Side-view 2D pixel-art action game screenshot, 16:9, true pixel art at a 640x360
   pixel grid upscaled with hard square pixels, no HUD, no text, no UI. A small hooded figure in a
   plum-black cloak with a white mask and a long glowing magenta-pink scarf leaps mid-air, swinging
   a ringed wooden staff down at a bloated pale-green hungry ghost with a long, thin coiled neck
   that lunges at it from a stilt walkway. Drowned salt-marsh of abandoned offering shrines.
   Foreground: near-black silhouettes of reeds and hanging rope at the bottom and top edges.
   Midground: wooden stilt walkways, paper lanterns on poles casting warm amber light and hard
   shadows of reeds across the planks. Background: misty jade-green fog, a colossal ghost silhouette
   and shrine roofs fading into haze. Warm amber lantern light against cold jade-green fog,
   visible cast shadows, limited palette, crisp dithering in the fog, detailed moss and drips."

2. **Twin Hells.** "Side-view 2D pixel-art action roguelite gameplay frame, 16:9, true pixel art on
   a 640x360 grid with hard square pixels, no HUD or text. A small cloaked hero with a bone-white
   mask and a trailing glowing pink scarf dashes forward with a huge cleaver raised, leaving a pink
   afterimage, toward an ox-skull-helmed brute charging with an iron maul, its nostrils glowing
   orange. A split underworld: the bottom third is a molten foundry with glowing lava channels
   lighting the scene from below in orange; the top third is a frozen gallery of chained kneeling
   figures, lit by cold blue light shafts from ice ceilings. Foreground: dark iron chains and
   crusher silhouettes. Midground: an iron walkway with long shadows cast in two directions.
   Background: a hazy furnace hall and an endless line of penitents. Strong orange versus ice-blue
   contrast, limited palette, sharp pixel shadows."

3. **Gilded Heaven.** "2D side-scrolling pixel-art game screenshot, 16:9, authentic low-resolution
   pixel art (640x360 grid, hard pixels), no interface or text. A tiny masked hero in a dark plum
   cloak with a glowing magenta scarf blinks behind a four-armed golden-shielded guardian and
   strikes with twin hooked knives, sparks flying. Floating gold-leaf palace terraces on clouds at
   golden hour. A low warm sun at right throws long violet shadows across white marble; a cool
   lapis-blue sky fills the shadows. Foreground: dark silhouettes of a bell rope and a palace eave.
   Midground: a marble terrace with gold railings catching specular highlights. Background: a
   gigantic rotating palace and rows of tiny bowing celestial figures in haze. Warm gold against
   cool blue, crisp cast shadows, limited palette, detailed but readable."

4. **The Bardo hub at the descent gate.** "Side-view pixel-art action game frame, 16:9, true pixel
   art at a 640x360 grid with hard square pixels, no HUD, no text. Inside a vast hollow stone
   stupa at night: a small hooded hero with a white mask and a glowing magenta-pink scarf leaps
   from a stone ledge, staff swinging, at a shadowy wraith with a lantern-moth body that dives
   from above. A huge carved demon jaw forms a gate at right. A great butter-lamp brazier at left
   casts warm amber light and long pillar shadows; black water below glows cold cyan from an
   underwater light. Foreground: dark prayer flags and hanging beads framing the top and bottom.
   Midground: stone stairs, a bone-rack workshop and a teahouse counter. Background: tiers of the
   stupa interior fading into indigo haze. Strong amber versus cyan contrast, visible shadows,
   limited palette."

5. **The Hub of the Wheel (final).** "Side-view 2D pixel-art boss battle screenshot, 16:9, real
   pixel art on a 640x360 grid with hard square pixels, no UI, no text. A small hero in a dark
   cloak with a white mask and a long glowing pink scarf dodges mid-dash through a sweeping chained
   hook thrown by a towering dark-skinned death lord with a crown of skulls, holding a huge painted
   wheel. A circular black-lacquer arena with vermilion spokes and gold trim. Warm red-gold fire
   bowls along the spokes against a cold pale-blue light pouring from a crack in the wheel's centre,
   where a pig, a snake and a rooster are carved. Foreground: dark silhouettes of the wheel's rim.
   Midground: spoke platforms with crisp cast shadows. Background: the six painted realms of
   existence in faded haze. Limited palette, dramatic warm/cool contrast, sharp pixel shadows."

**Pick order (designer's preference).** #2 first: it proves warm/cool contrast in one frame, the
hero's colour against both warm and cool, and the hardest lighting case. #1 second: it is closest
to the Emberwick mood, so the A/B against the quality bar is the most honest.

---

## 9. Build plan by impact per build-hour

Hours are agent-hours (ESTIMATE, scaled from the content counts above and assuming the engine,
renderer and harness already exist).

| Tier | System | Est. hours | Why |
|---|---|---|---|
| Must | Hero controller and moveset (one vessel), hit-stop, telegraph grammar | 10 | Feel is the product |
| Must | Room template loader, door choices, run spine | 6 | The run's skeleton |
| Must | 3 enemies × 3 realms, AI on a shared state machine (idle, approach, windup, attack, recover, hurt) | 14 | Readable combat |
| Must | 4 bosses (Yama reuses Echoes and realm AIs) | 16 | Act structure |
| Must | Boons: 4 Wardens, 16 boons, 2 duos, a slot-modifier pipeline | 8 | The replay engine |
| Must | Death → Bardo → run loop, Joss, Remembrance, the Lamp (8 wicks) | 6 | The core fantasy |
| Must | Echo of the last self (the controller plus AI input) | 3 | The best value-per-hour feature here |
| Should | Vessels 2–3 plus swap strike | 8 | Skul depth |
| Should | 8 skills | 5 | Build variety |
| Should | NPC dialogue table and matcher, 4 NPCs, about 120 lines | 6 | "The world noticed me" |
| Should | Bardo Breath, Vows, keepsakes, Aspects | 5 | Replay length |
| Cut-first | Bell-Ringer vessel, 4 extra duos, Trial rooms, Story rooms | 10 | Nice, not core |
| Cut | Full procedural room generation, a 4th realm | — | Low feel per hour |

**First vertical slice (P5).** The Pilgrim, the Pretamire's Reed Flats and Stilt Village, the
Needleneck and Lampmaw, 4 Pyre boons, the Bardo Pool plus Lamp Hall, and death → wake → Echo. That
one loop proves every pillar of this proposal.
