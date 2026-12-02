# Gameplay feel, camera and world structure — research for Samsara

Round R1 · research worker · 2026-12-01

Scope: run structure, movement, combat, builds, metaprogression, camera and room design for a
side-view action roguelite. Every number is in our units: 16 px tiles, a 640×360 view
(40 × 22.5 tiles) and a fixed 60 Hz step (1 frame = 16.7 ms). Read section 8 first if you are
building. Sections 1–7 give the evidence behind it.

**Labels.** **[S]** = SOURCED: the number appears in a page fetched for this note (URLs in the
Sources section at the end, cited as [S:key]). **[E]** = ESTIMATE: the basis follows in brackets.
**[D]** = DERIVED: computed by a 60 Hz step simulation (semi-implicit Euler: gravity is applied to velocity, then velocity to position, once per frame; the script was a throwaway in the session scratchpad). No Hollow Knight, Hades, Skul or Astral Ascent
frame data was found in a primary source. Those values are marked [E] and should be treated as
starting points to tune, not as facts.

---

## 0. What the quality bar tells us about scale (measured)

The Emberwick captures (`main-ref/quality-bar/*.png`) are 1280×720 images.

- **Pixel grid.** Every colour edge falls on an even x and y coordinate. A script counted
  edge positions mod 4: 12,438 edges at x≡0 and 11,317 at x≡2, none at odd coordinates. The game
  is therefore drawn at 640×360 and upscaled 2×, which confirms D1. **[E: measured by script on
  `emberwick_mosswake_start.png` and `emberwick_craneyard.png`]**
- **Hero size.** The hooded hero's bounding box in `mosswake_start` is capture x 708–741 and
  y 362–399. In native pixels that is **about 17 px wide including the hat brim and staff, a
  ~10 px body, and 19 px tall**: 1.2 tiles, or 5.3% of the screen height. **[E: measured by
  dark-pixel bounding box]**
- **Composition.** All four in-game captures stack two or three walkable tiers, roughly 3–5
  tiles apart, over a ground line at about 55–60% of screen height. Ladders, chains and girders
  join the tiers. The playable band is the middle ~60% of the frame. A dark canopy fills the top
  ~15% and foreground silhouettes fill the bottom ~10%. The hero is small against large lit
  architecture. **[E: visual read of the four captures]**

Consequences: tune every distance against a hero 1.2 tiles tall. A Celeste-tight jump of
~3.5 tiles is about 3 hero heights, which is right for this scale. Enemies should be 1.5–3
tiles tall so they out-mass the hero and stay readable at this size.

---

## 1. Core loop and run structure

### 1.1 Per-game structure

| Game | Zones per run | Rooms per zone | Room/door types | How layouts change | What persists after death |
|---|---|---|---|---|---|
| **Hades** | 4 regions: Tartarus, Asphodel, Elysium, Styx | Boss chambers fall at chamber **14, 24 and 36** **[S:hades-ch]**. Up to **73 chambers** can appear in one run **[S:hades-ch]**. | Combat encounter, elite or "skull" encounter (double rewards), mini-boss, boss, Charon shop, NPC rooms (e.g. Sisyphus), Trial of the Gods. Optional Trove, Well of Charon, Pool of Purging, Chaos Gate and Erebus Gate open after a room is cleared **[S:hades-ch]**. | Hand-made chambers are drawn from a pool. **Each exit door shows its reward** (boon god, Pom, Hammer, Obols, Heart, or a meta resource). Blue laurel means a persistent reward, gold means a run reward **[S:hades-ch]**. | Darkness (Mirror), Chthonic Keys, Gemstones and Nectar **[S:hades-ch]**; Diamonds, Ambrosia, story flags and keepsake ranks **[E]** |
| **Dead Cells** | Fixed world map with branches. The base game has **15 main biomes and 4 boss biomes**; DLC adds 9 main and 8 boss biomes **[S:dc-biomes]**. One run passes through ~8–12 of them. **[E: count of one base path, Prisoners' Quarters → Throne Room]** | Each biome is built from a hand-made *concept graph* filled with hand-made room "tiles" **[S:dc-ld]** | Combat tiles, treasure, merchant/shop, hidden treasure, exits. A passage after each boss holds the Blacksmith, a no-hit door and a timed door **[S:dc-biomes]** | Fixed world layout with procedural fill: hand-made rooms are chosen to satisfy the graph's constraints (entrance/exit count, room purpose, length, how labyrinthine) **[S:dc-ld]** | Cells spent on blueprints and upgrades; runes that open paths; Boss Stem Cell difficulty |
| **Skul** | **5 chapters**: Forest of Harmony, Grand Hall, Black Lab, Fortress of Fate, Sacred Grounds **[S:skul-stages]** | Each chapter has about 2 floors of ~5–6 rooms each, plus a mini-boss and a boss. **[E: the Stages page lists three named levels for chapters 1–3; room counts are from play videos and memory]** | Exits are visible **gates whose shape announces the next room**: normal, grave (skull reward), shop, chest, mini-boss (adventurer party), next floor, boss **[S:skul-gates]** | Rooms are generated dynamically **[S:skul-stages]**. At a fork the player picks a gate by its reward type. | Dark Quartz (castle upgrades), unlocked NPCs |
| **Astral Ascent** | **4 worlds** **[S:aa-guide]** | **12 rooms per world; room 12 is a fight with one of that world's 3 Zodiacs** **[S:aa-guide]** | Combat, Telluric spell room (always room 5 of world 1), Moon Room (spell bought with life), Quiet Room (heal or mana), Andromeda's Bar, Zodiac challenge room, **1 void room per stage** **[S:aa-guide]** | Room choice between worlds. A Guardian Prowess statue at the start of each stage gives one upgrade **[S:aa-guide]**. | Sun shards spent on permanent upgrades and new spells in the Garden hub **[S:aa-guide]** |
| **Dunjungle** | **7 biomes** **[S:dj-steam]** | Not published | Treasures, traps, NPC rescues, bosses **[S:dj-steam]** | "Procedurally generated, made from a big collection of hand-crafted rooms" **[S:dj-steam]** | Unlocked weapons and spells; rescued NPCs who then help; 15 classes **[S:dj-steam]** |

**Run length [E].** Hades runs take about 25–45 minutes, Dead Cells 35–60, Skul about 40 and
Astral Ascent 40–60. These come from typical clear times in reviews and speedrun categories,
not from a fetched source. A first, failed run in all of these games lasts 5–15 minutes.

### 1.2 Patterns worth copying

1. **Hand-made rooms assembled by a constraint graph** (Dead Cells, Dunjungle, and Spelunky
   before them). Dead Cells works in six steps **[S:dc-ld]**:
   1. a fixed world frame;
   2. hand-designed room tiles tagged by purpose and number of exits;
   3. a concept graph per biome (entrance and exit first, then special rooms, then combat tiles
      between them; the graph also sets length and how labyrinthine the biome is);
   4. brute-force fitting of rooms to graph nodes (later replaced by a neighbour-constrained
      solver for Switch performance **[S:dc-ld, Bénard's comment]**);
   5. monster budget per combat tile. The article's worked example is 1 monster per 5 tiles of
      combat room, with dangerous monsters counting as 10 tiles;
   6. loot placement.
   The article adds that each biome has a distinct graph shape: Ramparts are linear, Sewers are
   tight and labyrinthine **[S:dc-ld]**.
2. **Show the reward before the choice.** Hades puts a reward icon on each door **[S:hades-ch]**;
   Skul's gate shape announces the room type **[S:skul-gates]**. The player picks a route by its
   reward, so a corridor turns into a decision. This is the cheapest high-impact feature in the
   genre.
3. **Pacing curve.** Dead Cells kept the "AI director" idea from Left 4 Dead and builds level
   generation around "dramatic peaks and relaxing breaks" **[S:dc-ld]**. Hades follows the same
   rhythm: combat, combat, reward or NPC, elite, shop, boss.
4. **Fixed anchors inside random fill.** Astral Ascent always puts a spell room at room 5 and the
   boss at room 12, with exactly one void room per stage **[S:aa-guide]**. Fixed anchors keep a
   run learnable.

### 1.3 Death and return

In every one of these games death sends the player to the hub with persistent currency only.
Run power (boons, skulls, weapons, spells) is lost. Hades makes the return a story beat: NPC
lines change after each death, and dying is how the plot advances. Hades also lets the player buy
up to **3 Death Defiance charges, each restoring 50% health** **[S:hades-dd]**, which is an
in-run safety net paid for with meta currency.

---

## 2. Movement feel

### 2.1 The reference: Celeste's published constants

Celeste's `Player.cs` is public **[S:celeste]**. Its constants are in native pixels per second.
Celeste renders at 320×180 with 8 px tiles. That is exactly half our resolution and half our tile
size. **[E: widely documented; the resolution is not in the fetched file]** To convert, double
the pixels and keep the tile counts.

| Constant | Celeste native [S:celeste] | At our scale (×2) | Tiles/s or tiles |
|---|---|---|---|
| MaxRun | 90 px/s | 180 px/s | 11.25 t/s |
| RunAccel (ground; also used to stop) | 1000 px/s² | 2000 px/s² | 0→max in **5.4 frames** [D] |
| AirMult on accel | 0.65 | — | 0→max in **8.3 frames** in the air [D] |
| Gravity | 900 px/s² | 1800 px/s² | — |
| HalfGravThreshold (apex hang while jump is held) | \|vy\| < 40 px/s | 80 px/s | gravity is halved near the apex |
| MaxFall / FastMaxFall | 160 / 240 px/s | 320 / 480 px/s | 20 / 30 t/s |
| JumpSpeed | 105 px/s | 210 px/s | — |
| VarJumpTime (speed held while jump is held) | 0.20 s | 12 frames | — |
| JumpGraceTime (coyote) | 0.10 s | **6 frames** | — |
| JumpHBoost | 40 px/s | 80 px/s | — |
| WallJumpHSpeed | 130 px/s | 260 px/s | — |
| WallJumpForceTime (input lock away from wall) | 0.16 s | ~10 frames | — |
| WallSlideStartMax | 20 px/s | 40 px/s | — |
| DashSpeed / EndDashSpeed / DashTime / DashCooldown | 240 / 160 px/s / 0.15 s / 0.20 s | 480 px/s / 9 f / 12 f | dash ≈ 36 native px = **4.5 tiles** [D] |
| UpwardCornerCorrection / DashCornerCorrection | 4 px | 8 px | half a tile of forgiveness |
| Hitbox / hurtbox | 8×11 / 8×9 px | 16×22 / 16×18 | — |

**Derived jump [D]** (60 Hz step simulation of the code paths `Gravity*mult`,
`HalfGravThreshold` and `varJumpTimer`):

- Full jump with the button held: **28.5 native px (3.56 tiles), apex at frame 21 (0.35 s),
  landing at frame 41**.
- One-frame tap: **7.0 px (0.9 tiles), apex at frame 7**.

That 4:1 ratio between full jump and tap is why Celeste's variable jump feels expressive.

**Jump buffer.** Celeste buffers the jump press (`Input.Jump.ConsumeBuffer()` is called in the
jump paths **[S:celeste]**). The buffer length is in `Input.cs`, which is not in the public file;
we recall 0.08 s, about 5 frames. **[E: recalled]**

### 2.2 Other references (no primary source found)

| Game | Run | Jump | Dash/roll | Notes |
|---|---|---|---|---|
| **Dead Cells** | Fast; a kill streak of **8 kills in a short window gives +40% run speed for 10 s** **[S:dc-mech]** | Double jump as standard (implied by the dive-attack rule **[S:dc-mech]**); wall climbing only as an unlockable rune **[E: recalled]**; automatic ledge mantle that can climb two stacked ledges **[S:dc-mech]** | **Roll lasts 0.4 s with a 0.37 s cooldown, shrinks the hitbox to 1 tile and keeps going through a 1-tile gap** **[S:dc-mech]** | Rolling breaks doors and stuns enemies behind them. Rolling does not reset a weapon combo. No fall damage, but long falls stun; a dive attack cancels the stun **[S:dc-mech]**. |
| **Hollow Knight** | About 8.3 units/s with a ~1.3-unit-tall knight, so ≈6.4 body heights/s **[E: recalled datamine figure; two searches failed to confirm it]** | Variable jump; double jump (Monarch Wings) and wall cling come as unlocks | Dash ≈ 0.25 s with ≈ 0.6 s cooldown; no i-frames until the Shade Cloak unlock **[E: recalled]** | It sets the standard for *earning* movement upgrades in a metroidvania. Taking a hit freezes the game, used as negative feedback **[S:freeze-thread]**. |
| **Skul** | Medium-fast | Double jump | Dash with i-frames; some skulls get 2 charges | The swap key also acts as an attack and an escape. **[E: play knowledge]** |
| **Astral Ascent** | Fast | Double jump, wall jump off climbable walls, fall attack (down + jump) **[S:aa-guide]** | Dash with i-frames on a short cooldown; **attacking or a jump-slam resets the dash** **[S:aa-guide]** | Resetting the dash on attack ties movement to aggression. |
| **Katana Zero** | Fast; one-hit deaths | — | Roll with i-frames | Sets the bar for snappy, readable one-hit combat. **[E]** |

### 2.3 What separates good from mushy (consensus, [E])

- Reach full speed in ≤6 frames and stop in ≤4 frames on the ground. Celeste: 5.4 frames to full
  speed **[D]**.
- **Fall gravity higher than rise gravity** (about 1.5×). The Celeste-style alternative is a
  held-speed phase followed by half gravity at the apex. Either way the arc reads as "up fast,
  short hang, down fast".
- Coyote time of 5–6 frames and a jump buffer of 5–8 frames. Players do not notice them; they
  notice when they are missing.
- Corner correction: nudge the player up to 4–8 px around a ledge corner on the way up.
- A dash that is about 4–5 tiles long and takes ≤10 frames.
- **No ledge grab** in a melee roguelite (Dead Cells uses a silent auto-mantle instead, Skul and
  Astral Ascent have neither). Ledge grab animations slow combat and add a state every enemy
  interaction has to respect.
- **Drop-through platforms** (down + jump) are standard. Every Emberwick capture shows thin
  girder platforms that need them.

---

## 3. Combat feel

### 3.1 Frame data norms

None of the five homage games publishes frame data. The values below are typical of fast 2D
action and are labelled [E]: they are recalled genre norms, not measurements. The one hard data point we
have is from fighting games: **Ryu's jab hits on frame 2 (0.03 s)** **[S:freeze-thread]**.

| Move | Startup (f) | Active (f) | Recovery (f) | Cancel rules |
|---|---|---|---|---|
| Light 1 (Dead Cells sword, Skul basic, Astral Ascent basic) | 4–6 | 2–4 | 8–12 | Dash cancels recovery from the first active frame. The next hit is buffered during the last ~8 frames. |
| Light 2 | 5–7 | 3 | 10–14 | Same |
| Finisher (hit 3) | 8–12 | 4–6 | 18–26 | Dash cancel only after a hitstop; the finisher carries the knockback and the breach/poise damage |
| Air attack | 4–6 | 3–4 | 8 (landing cancels it) | One air "hop" per airtime: hitting a target in the air pauses vertical speed (Dead Cells calls this **air stall** **[S:dc-mech]**) |
| Plunge / dive | 6–8 rising lock, then a fall at ~1.5× max fall | until landing | 12–16 on landing | Dead Cells: **35 dmg in a 1-tile radius if the fall is within double-jump height, 90 in a 2-tile radius if higher, +50% if the fall is over 2.5 stories** **[S:dc-mech]** |
| Heavy / charge | hold 20–40 | 4–6 | 20–30 | Armour while charging is optional |

**Combo window [E].** Accept input for the next hit from the first active frame until 10–14
frames after recovery starts. Release the combo if nothing arrives for ~20 frames. Dead Cells
keeps the combo through a roll **[S:dc-mech]**, which strongly rewards dancing in and out.

### 3.2 Hitstop, shake and hit reaction

| Tier | Hitstop | Shake | Source / basis |
|---|---|---|---|
| Fighting-game reference | **8 / 12 / 15 frames** for light / medium / heavy (Street Fighter V) | — | **[S:freeze-thread]** |
| Hollow Knight | Freezes the game on *player* damage as negative feedback | — | **[S:freeze-thread]** |
| Action-roguelite light hit | 2–4 f (33–67 ms) | 0–1 px | **[E]** — fast weapons feel sticky above 4 f |
| Finisher / heavy | 5–8 f | 2–3 px | **[E]** |
| Crit, parry, elite kill | 8–12 f, plus a short slow-motion | 3–5 px | **[E]**. Bayonetta's Witch Time slow-down runs ~0.25 s **[S:freeze-thread]**. |
| Player hurt | 6–10 f on the whole game, plus a red flash | 3–4 px | **[E]**, after the HK pattern |

Rules from the same breakdown: apply hit pause to attacker and victim only, scale it
consistently with attack strength so players can read their timing, and make shake last about as
long as the attack animation **[S:freeze-thread]**. Devil May Cry 5 reserves hit pause for heavy
attacks so light slashes keep their flow **[S:freeze-thread]**.

**Shake method [E].** Use Squirrel Eiserloh's trauma model (GDC 2016, "Juicing Your Cameras With
Math"). Each hit adds trauma t∈[0,1]; the offset is `maxOffset × t²` multiplied by smooth noise;
t decays linearly. At 640×360, round the offset to whole pixels, or it shows as shimmer.

**Enemy hit reaction [E unless noted].**
- A 1–2 frame white flash on every hit, done by setting the emissive or colour channel to white.
  In our material pipeline this costs nothing.
- Knockback impulse of 60–180 px/s horizontal with a small lift (0–60 px/s), decaying by
  friction over 8–12 frames.
- Hitstun of 10–20 frames for fodder enemies.
- **Poise / breach.** Dead Cells tracks it explicitly: breach damage accumulates from direct hits
  and must **exceed 100** to break the enemy; it decays at **20 points/s**; a breach stuns for
  **1.4 s**; finishers and slow weapons have a higher breach bonus; bosses are immune
  **[S:dc-mech]**. Dead Cells also has a hidden **stagger** that delays an enemy's hit frame when
  it is struck mid-attack, so a slow weapon is not punished **[S:dc-mech]**.
- Armour: the attack lands but does not interrupt. Use it on elites and big enemies so the
  player learns when to stop swinging. Sekiro's Ape is cited for limiting how many swings fit in
  a punish window **[S:freeze-thread]**.

**Player hurt [E].** 50–60 frames (0.8–1.0 s) of i-frames with a 4-frame blink, a short
knockback and a 12–18 frame input lock. Guard against stun-lock the DMC5 way: a second hit during
a hit reaction does damage only, and repeated hits trigger an "eject" **[S:freeze-thread]**.

### 3.3 Health and healing economy

| Game | Start HP | Healing | Safety nets |
|---|---|---|---|
| Hades | **50** **[S:hades-health]** | Centaur Heart **+25 max HP** (+50 from Erebus or elite rooms) **[S:hades-health]**; food and fountains between rooms | **Death Defiance: up to 3, each restores 50%** **[S:hades-dd]** |
| Dead Cells | scales with Survival | Flask charges refilled at fountains between biomes. **Recovery:** 80% of a hit's damage turns orange; dealing damage heals **12% of damage dealt** (capped at 20% of the lost health per hit); the orange drains at **30% max HP/s after 0.08 s** **[S:dc-mech]** | **One-hit protection:** a lethal hit taken above 25% HP leaves you at 1 HP and stuns nearby enemies ~1 s; **45 s cooldown** **[S:dc-mech]** |
| Astral Ascent | **150** **[S:aa-guide]** | Healing shards from kills: **5% each, 10% each when 5 are held (50% total)**; Quiet Rooms **[S:aa-guide]** | Armour **3% per stone, max 70%** **[S:aa-guide]** |

The Dead Cells **recovery** mechanic is the best single idea here. It turns "I got hit" into
"hit back now", which keeps the player aggressive and makes melee feel heroic.

### 3.4 Telegraphs and readability ([E] unless noted)

- Wind-up of 18–30 frames for fodder melee and 30–45 for heavies. Boss attacks vary their
  wind-up by 12–60 frames between phases.
- Use one consistent tell colour for "this will hit you". Dead Cells shows an enemy's attack
  with an exclamation mark and colour; Hades flashes a red outline or glint and draws ground
  decals for area attacks. At high difficulty Dead Cells shows a **red silhouette and circle
  where an enemy will teleport** **[S:dc-mech]**.
- Pair every tell with an audio cue that starts on the first wind-up frame.
- Unblockable or undodgeable attacks need a different colour. Dead Cells lists which attacks a
  roll cannot dodge: self-destruct explosions, most ground waves and floor spikes
  **[S:dc-mech]**. Ground waves force the player to jump instead of dash, which is a good
  readable rule.
- For us, flash the tell on the emissive channel, so the wind-up lights up the room through the
  lighting pass. This is free readability in our renderer.

### 3.5 Bosses ([E])

Use 2–3 phases split at 66% and 33% HP. Each phase adds one new attack and shortens tells by
10–20%. A phase change gets a 1–2 s invulnerable roar or transition, which doubles as a
breather. Hades's Fury bosses each have their own arena **[S:hades-tart]**. Astral Ascent picks
one of 3 bosses per world **[S:aa-guide]**, which adds variety cheaply. Arenas need either a
flat floor with 1–2 platforms or a clean "pit + ledges" shape.

---

## 4. Build variety

| Game | System | Numbers |
|---|---|---|
| **Hades** | Boons from 9 Olympians plus Chaos, each tied to one of 5 slots (Attack, Special, Cast, Dash, Call). Rarity runs Common → Rare → Epic → Heroic, plus Legendary. **28 Duo boons**, one per pair of 8 gods **[S:hades-boons, hades-duo]**. Poms level a boon; Daedalus Hammer changes the weapon. | Usually 3 choices per boon reward [E: play knowledge]; a god can offer to replace another god's boon in a slot **[S:hades-boons]**; a keepsake fixes which god appears next **[S:hades-boons]**. Shop boons cost 150 obols **[S:hades-boons]**. |
| **Dead Cells** | 2 weapons + 2 skills + up to 3 mutations; **Brutality/Tactics/Survival scrolls, each pick multiplying that colour's DPS by 1.15 (compounding: 2.01× at 6 points, 3.52× at 10)** **[S:dc-stats]** | Each biome carries a fixed set of scrolls, e.g. "2 Power" or "1 Power + 2 Dual" **[S:dc-biomes]**. Item colour sets the scaling stat. |
| **Skul** | Hold 2 skulls and swap between them **[E: play knowledge]**; skulls come in Common/Rare/Unique/Legendary and can be awakened **[S:skul-skulls]**. One **quintessence** slot with a cooldown active (Common 7–18 s, Rare 10–60 s) **[S:skul-quint]**. Items carry **inscriptions**; effects key off how many of one inscription you hold (the page's Courage/Wisdom effects reference "4 … inscription effects") **[S:skul-inscr]**, with tiered thresholds **[E]**. | Gates announce grave (skull), shop, chest, mini-boss, next-floor and boss rooms **[S:skul-gates]**; normal rooms reward a skull, item or gold by door **[E: play knowledge]**. |
| **Astral Ascent** | Spells with a random elemental affinity; **gambits** modify any spell, with a bonus when the affinity matches **[S:aa-guide, aa-gambits]**; auras are passives; Prowess upgrades the basic attack and signature at the start of each stage; Zodiac summons **[S:aa-guide]** | Start with 4 mana, regained by basic attacks; cycling through all spells refreshes them and triggers some auras **[S:aa-guide]** |
| **Dunjungle** | **30+ weapons, 40 subweapons, 100 relics**; equipment can be merged with an element (fire burns, ice slows, thunder shocks, wind knocks back); 15 classes **[S:dj-steam]** | — |

**What makes synergy feel good [E, consensus across the five].**
1. **Few verbs, many modifiers.** Hades has 5 slots and every boon modifies a verb you already
   use. Players feel a synergy because they press the same buttons and the outcome changes.
2. **Status effects as shared currency.** Hades has Doom, Chill and Weak; Dunjungle has burn,
   slow, shock and knockback; Dead Cells has bleed and burn. Different sources apply a status and
   other items pay off against it. Duo boons and Skul inscription sets reward pairing two
   sources.
3. **Choose 1 of 3**, with rarity shown by colour, and a reroll currency for later.
4. **A visible build summary screen.** Astral Ascent has one on Select **[S:aa-guide]**.

**Cadence [E].** Hades offers a meaningful pick in nearly every chamber. Assuming ~70% of the
~45 rooms in a full run carry a boon, Pom or Hammer, that is roughly 15–25 boon picks per full
run. Dead Cells gives ~3–5 items and ~2–4 scrolls per biome. For Samsara: **one choice every
60–120 s of play**.

---

## 5. Metaprogression and the narrative loop

- **Hades.** The House is the hub. The **Mirror of Night** spends Darkness on talents. Each
  talent has a red and a green version, and the green ones unlock after collecting 300 Darkness
  **[S:hades-mirror]**. Chthonic Keys unlock weapons and Mirror slots. **Keepsakes** come from
  gifting Nectar, rank up after **25 and 50 encounters** **[S:hades-keep]**, and change the
  next run (e.g. Old Spiked Collar gives +25/38/50 HP **[S:hades-keep]**). **Heat**: the Pact of
  Punishment has **15 conditions**, and 5/10/15 Heat opens Erebus gates in the three regions
  **[S:hades-pact]**. The story moves forward on death: NPC dialogue is chosen from a pool keyed
  to what happened in the last run (who killed you, what you carried, how far you got), so every
  death pays out a line or two. **[E: well-known design; Supergiant interviews; not fetched]**
- **Dead Cells.** Cells from kills are banked at the end-of-biome Collector, which unlocks
  blueprints for the item pool and permanent upgrades (flask charges, starting gear). Boss Stem
  Cells raise difficulty and add doors and scroll fragments **[S:dc-biomes]**.
- **Skul.** Dark Quartz pays for castle upgrades; rescued NPCs return to the hub. **[E]**
- **Astral Ascent.** Sun shards pay Zim-Zim for permanent upgrades (life, mana, aura rarity) and
  the Poetic Peddler for new spells **[S:aa-guide]**.
- **Dunjungle.** Rescued NPCs become allies; weapons and spells unlock into the pool
  **[S:dj-steam]**.

**Pattern for Samsara.** One soft currency that is mostly kept on death (Hades keeps Darkness;
Dead Cells loses unbanked cells). One rarer key-type currency for unlocks. One gift currency for
NPC relationships. Then:

- hub dialogue keyed to how the last run ended;
- a pact/heat screen after the first win.

---

## 6. Camera

Itay Keren's "Scroll Back" **[S:scrollback]** is the standard reference. The techniques we need:

| Technique | What it does | Use in Samsara |
|---|---|---|
| **Camera window** | The camera stays put until the player pushes the window edge **[S:scrollback]** | Horizontal deadzone of ±16–24 px around the look-ahead point |
| **Platform snapping** | Introduced by Super Mario World: the camera moves vertically only once the player *lands*, then eases to the platform height **[S:scrollback]**. Rayman does the same. | Yes. Vertical target = last ground y. Exceptions: the player leaves a vertical window (more than 48 px above or 64 px below the target), or is falling faster than 200 px/s. |
| **Forward focus / look-ahead** | The camera leads in the direction of travel; dual-forward focus switches sides only after a threshold | Lead 48 px (3 tiles) toward facing or velocity. Switch sides only after ~24 px of travel the other way, and ease the switch over ~30 frames. |
| **Lerp smoothing** | `pos += (target - pos) * k` **[S:scrollback]** | k ≈ 0.10–0.15 per frame horizontally, 0.06–0.10 vertically |
| **Region / cue focus** | Camera regions with preset bounds and zoom; boss fights and other objects act as attractors **[S:scrollback]** | Clamp to room bounds; boss arenas lock or attract the camera |
| **Position locking** | The camera is pinned to the player; fine for small characters with small jumps (Terraria) **[S:scrollback]** | No. It moves on every jump, which our 3.4-tile jumps make noisy. |

**Avoiding pixel crawl at 640×360 [E, from pipeline practice].**
- Keep the simulation in floats, but **snap the camera to whole world pixels** when composing
  the 640×360 frame, and snap every sprite to whole pixels relative to it. If the camera has a
  fractional offset while sprites are snapped, or the other way round, edges crawl and dither
  swims.
- Optional upgrade for smooth slow pans: render a 642×362 buffer (1 px margin), and in the final
  integer upscale pass shift by `frac(cam) × scale` *screen* pixels. At 3× that gives 1/3-pixel
  camera steps with no resampling of art pixels.
- Parallax layers: move by their own rounded offsets.

**Shake.** Apply the trauma shake as a whole-pixel offset at that same final stage, so it never
disturbs the lit G-buffer.

**Boss framing [E].** No zoom is needed. A 640×360 arena of exactly one screen (40 × 22.5 tiles)
with the camera fixed or lightly following (±32 px) works. Our whole-number upscale also rules out
non-integer zoom: a zoom would mean rendering the boss room into a larger buffer and downscaling,
which breaks the pixel grid. Avoid it.

---

## 7. World and level design for side-view rooms

### 7.1 Sizes ([E] from the quality bar plus genre practice)

One screen is 40 × 22.5 tiles. Hero 1.2 tiles; full jump 3.4 tiles; double jump to ~5.8 tiles
(§8).

| Room type | Size (tiles) | Screens | Notes |
|---|---|---|---|
| Combat arena | 44–64 × 22–30 | 1.1–1.6 × 1–1.3 | Flat main floor plus 2–3 tiers 3–4 tiles apart (one full jump). Leave 6+ tiles of open floor for melee spacing. Seal the exits until the room is clear (Hades, Skul). |
| Traversal corridor | 60–120 × 22 | 1.5–3 × 1 | Mostly horizontal; hazards; 1–2 enemy groups. This is where layout variety lives. |
| Vertical shaft | 22–30 × 45–70 | 0.6–0.75 × 2–3 | Platforms ≤3 tiles apart vertically, offset 4–6 tiles sideways; drop-through girders |
| Elite / mini-boss | 40–48 × 22 | ~1 × 1 | Camera locked or nearly static |
| Boss arena | 40 × 22 (exactly one screen) | 1 × 1 | Camera locked; 1–2 platforms or symmetric ledges |
| Shop / boon shrine / rest | 30–40 × 22 | ≤1 | Safe, lit, one landmark light |
| Hub (Bardo) | 80–120 × 30–45 | 2–3 × 1.5–2 | Several tiers for NPC stations, like the Emberwick captures |

Dead Cells shows each biome needs its own traversal rule: Sewers are cramped, which limits
jumping and dodging and forces crowd management; Ramparts are linear **[S:dc-ld]**. Hazards per
biome: poison water (10 dmg per 2 s while touching the floor of the pool **[S:dc-mech]**),
darkness that damages after 12 s away from light **[S:dc-mech]** (a natural fit for our lighting
engine), spikes, collapsing floors, wind, ice.

### 7.2 Readability and landmarks

- Keep a clear **foreground / playfield / background value separation**. Emberwick does it with a
  dark canopy and foreground silhouettes, mid-value platforms and a hazy bright background.
- Platforms must read as standable at a glance: a lit top edge plus a darker underside.
- One landmark light per room, such as a shrine lamp, brazier or glowing tree, helps the player
  orient and gives the lighting a focus.
- Doors announce rewards (§1.2).

### 7.3 The metroidvania feel inside a roguelite

Dead Cells keeps a *fixed* world map, so the order of biomes, their links and the key locations
never change, while the rooms inside each biome are procedural. Runes unlock new paths across
runs **[S:dc-ld, dc-biomes]**. Use the same split for Samsara:

1. a fixed realm graph with branches;
2. permanent traversal keys (for example a wall-climb or spirit-dash unlock) that open alternate
   realm links and secret rooms in later runs;
3. room chunks tagged with the abilities they need.

The validator must check that a seed is passable with the abilities the player currently has.

---

## 8. RECOMMENDATIONS for Samsara

Every value in §8 is a recommendation and counts as **ESTIMATE** unless tagged [S] or [D]. Its basis is in the Anchor column or in §2–7.

### 8.1 Movement tuning (60 Hz, px = native 640×360 pixels)

Rise/fall/apex rows are **[D]** from the 60 Hz step simulation of exactly these constants
(semi-implicit Euler: velocity first, then position). Anchors are named per row.

| Parameter | Value | In tiles / frames | Anchor |
|---|---|---|---|
| Hero collision box | 10 × 18 px | 0.6 × 1.1 t | Emberwick hero body (measured) |
| Run max speed | **120 px/s** | 7.5 t/s; crosses a screen in 5.3 s | HK-like ≈6.3 body heights/s; slower than Celeste ×2 (180) because we fight, not just platform |
| Ground accel | 1200 px/s² | 0→max in **6 f** | Celeste 5.4 f |
| Ground decel (no input) | 1800 px/s² | max→0 in **4 f** | — |
| Turn-around | uses decel then accel | ≈10 f total | — |
| Air accel / decel | 0.65 × ground | 9 f / 6 f | Celeste AirMult 0.65 |
| Jump initial speed | **320 px/s** | — | — |
| Rise gravity | **900 px/s²** | — | Half of Celeste's 1800 px/s² (×2-scaled); lower gravity + higher v0 replaces Celeste's held-speed phase |
| Fall gravity | **1400 px/s²** | ≈1.56× rise | — |
| Full jump height | 54 px | **3.39 t, apex at f21 (0.35 s), lands at f39** [D] | Celeste: 3.56 t, apex f21 [D] |
| Variable jump cut | on release while rising, `vy *= 0.4` | tap = 12 px (0.77 t); release at f3 = 1.27 t; at f6 = 1.92 t; at f10 = 2.6 t [D] | Celeste tap 0.9 t |
| Flat full-jump distance at run speed | 78 px | 4.9 t (39 f airborne) [D] | Gaps ≤4 t are single jumps |
| Double jump | v0 **270 px/s**, same gravities | +38.3 px = **+2.39 t**, apex f17 [D] | Total reach ≈5.8 t |
| Max fall speed | **330 px/s** | 20.6 t/s; reached 14 f after the apex [D] | Celeste MaxFall ×2 = 320 |
| Fast fall (hold down) | 450 px/s | 28 t/s | Celeste FastMaxFall ×2 = 480 |
| Coyote time | **6 f** (100 ms) | — | Celeste JumpGraceTime 0.1 s **[S]** |
| Jump buffer | **6 f** (100 ms) | — | Celeste ≈5 f [E] |
| Corner correction (up / dash) | 6 px / 6 px | 0.375 t | Celeste 4 native = 8 px |
| Wall slide | max 60 px/s down; 6 f stick before sliding | — | Celeste WallSlideStartMax 40 px/s |
| Wall jump | vx 220 px/s away, vy 300 px/s; 9 f input lock away from the wall | — | Celeste 260 px/s, 10 f |
| Dash | **64 px over 10 f** (384 px/s), keeps 40% speed at exit | **4 t**; i-frames f1–f8 | Celeste 4.5 t / 9 f; Dead Cells roll 0.4 s |
| Dash cooldown | **24 f** (0.4 s) after the dash ends | — | Dead Cells 0.37 s **[S]** |
| Air dashes | 1 per airtime; refilled on landing **and on landing a hit** | — | Astral Ascent's attack reset **[S]** |
| Dash through enemies | yes; enemy bodies do not block a dash | — | Hades, Dead Cells |
| Drop-through | down + jump; ignore one-way platforms for 12 f | — | — |
| Ledge grab | **no**. Silent auto-mantle if feet are within 6 px of a ledge top while rising | — | Dead Cells mantle **[S]** |
| Fall stun | none (no fall damage); a plunge from more than 6 t adds bonus damage | — | Dead Cells **[S]** |

### 8.2 Combat tuning

| Parameter | Value |
|---|---|
| Light combo (3 hits) | Startup 5 / 6 / 9 f · active 3 / 3 / 5 f · recovery 10 / 12 / 22 f |
| Combo window | Input buffered from the first active frame; next hit allowed until 12 f into recovery; combo resets after 20 f idle |
| Cancels | Dash cancels any recovery frame, and startup frames 1–2. Jump cancels recovery on hits 1–2. A dash keeps the combo index (Dead Cells). |
| Hit 1/2 knockback | 60 px/s, no lift; enemy hitstun 14 f |
| Finisher knockback | 180 px/s + 80 px/s up; hitstun 24 f; ×3 poise damage |
| Air attack | Startup 4 f, active 4 f; on hit, vy = max(vy, 0) once per airtime (air stall); a landing cancels recovery |
| Plunge | Down + attack in the air: 6 f hover, then 480 px/s down. On landing: 1.5 t radius shockwave; damage ×1.5 if the fall was over 6 t; 14 f landing recovery |
| Heavy / charge | Hold attack 24 f; release: startup 6, active 6, recovery 24; ×2.5 damage, ×4 poise damage |
| Ranged skill | 2 skill slots with cooldowns of 6–15 s (Skul quintessence runs 7–60 s **[S]**) |
| Parry | Optional for v1. If added: 6 f window at the start of a block; a perfect parry gives 10 f hitstop + 0.25 s at 0.3× time + a guaranteed stagger |
| Hitstop tiers | Light **3 f (50 ms)** · finisher **6 f (100 ms)** · heavy/plunge **8 f (133 ms)** · crit/parry/elite kill **10 f (167 ms)** · player hurt **8 f (133 ms)**, whole game · boss phase break **20 f (333 ms) + 0.5 s slow-motion** |
| Shake (trauma added) | Offset = round(8 px × t²) × smooth noise; t capped at 1, decays 1.6/s. Light 0 (0 px) · finisher 0.5 (peak 2 px) · heavy/plunge 0.65 (3 px) · player hurt 0.7 (4 px) · boss slam 0.9 (6 px). Repeated hits stack trauma. |
| Hit flash | Enemy: 2 f full white (emissive) + 6 f tint fade. Player: red rim 4 f |
| Enemy poise | Fodder 0 (always staggers). Medium 30. Elite 100 that decays 20/s, as in Dead Cells breach **[S]**; breaking it stuns 1.4 s **[S]**. Bosses: no stagger, only phase breaks. |
| Player i-frames after a hit | **54 f** (0.9 s), blinking every 4 f; input lock 14 f; knockback 140 px/s + 120 px/s up |
| Anti stun-lock | A hit during hitstun deals damage without restarting the reaction; 3 hits within 60 f trigger a forced eject plus i-frames |
| Telegraphs | Fodder melee wind-up 24 f; heavy 36 f; projectile 20 f. Bosses 18–48 f, shrinking ~15% per phase. Tell = emissive flash in one "danger" hue + an audio cue on frame 1. Undodgeable ground waves use a second hue and must be jumped. |
| Crowd control | Fodder: knockback + hitstun on every hit. Status CC from boons: Chill slows 40% for 3 s (freeze at 3 stacks for 1.5 s, then 4 s immunity); Stun from poise break 1.4 s; Pull (one skill) draws enemies 3 t. Bosses and elites: slow capped at 20%, no stun outside a poise break. **At most 2 enemies may be in an attack wind-up at once** (a token system; others reposition), so crowds stay readable. |
| Health | Player 100 HP. Fodder hits 8–12, elites 15–20, bosses 15–30. That is 6–10 mistakes to die in realm 1. |
| Healing | "Recovery" (Dead Cells): 80% of each hit's damage becomes a recoverable bar that drains after 0.5 s at 20%/s; hitting enemies restores 15% of damage dealt into it. Plus 1 rest room per realm (+40% HP) and food drops. |
| Death safety | 1 "Last Breath" from meta progression (restores 40%), Hades-style **[S: Death Defiance 50%]** |
| Damage numbers | Small 3×5 px pixel font, white; crits in the danger hue; rise 12 px over 30 f; merge numbers within 6 f |
| Boss phases | 3 phases at 100/66/33%; 90 f invulnerable transition with arena change |

### 8.3 Camera tuning

| Parameter | Value |
|---|---|
| Horizontal | Look-ahead 48 px toward facing; side flip after 24 px of reverse travel; lerp k = 0.12/f; deadzone ±16 px around the look-ahead point |
| Vertical | Platform snap: target y = ground y − 40 px (hero sits ~58% down the screen, matching Emberwick's ground line). Retarget while airborne only if the hero leaves [−48, +64] px of the target or vy > 200 px/s downward. Lerp k = 0.08/f; on landing 0.15/f. |
| Look down / up | Hold down or up for 30 f while idle → shift 64 px |
| Bounds | Hard clamp to room rectangles. Rooms smaller than a screen are centred and filled with backdrop. |
| Pixel rule | Whole-pixel camera at compose time. Optional fractional shift in the upscale pass (642×362 buffer). |
| Boss | Locked at the arena centre ±32 px soft follow; no zoom |
| Shake | Trauma model applied at the final integer-offset stage only |

### 8.4 Run structure

```
Bardo (hub) ──► Realm 1 ──► Realm 2 ──► Realm 3 ──► Final realm (Throne of the Wheel)
                 ~9 rooms     ~9 rooms     ~9 rooms     3 rooms + final boss
                 + boss       + boss       + boss
```

- **Target run: 25–35 min** for a full clear and 8–15 min for an early death [E, matches Hades].
  Death returns you to the Bardo with banked currency.
- Each realm uses a Dead Cells-style concept graph of **8–10 nodes plus a boss**. Every exit
  shows the next room's reward icon, as in Hades and Skul. About 50% of nodes offer a 2-way fork.
- **Room mix per realm (10 nodes):**

| Slot | Count | Reward |
|---|---|---|
| Combat arena | 4–5 | The reward shown on the door (boon, coin, health, meta currency) |
| Traversal / corridor | 1–2 | Coin or a secret |
| Elite / mini-boss | 1 (skull marker) | Boon of higher rarity |
| Boon shrine (free choice of 1 of 3) | 1 (fixed at node 2) | Guaranteed early build direction |
| Shop | 1 (fixed before the boss) | — |
| Rest (Bardo-echo pool) | 1 (optional branch) | +40% HP or a boon upgrade |
| Challenge / treasure | 0–1 (branch) | Trial room: rare item |
| Boss | 1 | Max HP + meta currency + a story beat |

- **Reward cadence:** one meaningful choice every ~90 s; 12–16 boon picks per full run; one
  boss every ~8 min.
- **Build system (v1):**
  - 5 slots (Attack, Skill, Dash, Cast/Ranged, Passive);
  - 4 patron "realms" or deities × 6 boons, each with a status effect (e.g. Burn, Chill,
    Wither, Echo);
  - rarities Common/Rare/Epic;
  - 4–6 duo boons for status pairs.
- **Meta:**
  - *Karma*, banked on death, spent at a Mirror-like altar on ~8 talents;
  - *Seeds*, rare, unlock weapons and realm shortcuts;
  - *Incense*, a gift currency for 3–4 Bardo NPCs whose lines change on each death, keyed to
    the killer, the furthest realm and the build.

### 8.5 Feature list, ranked by player impact (build in this order)

1. **Movement controller** with every value in §8.1: coyote time, buffer, variable jump, fall
   gravity, corner correction, dash with i-frames, drop-through. This drives every later
   judgment of feel.
2. **Camera** (§8.3) with whole-pixel compose and platform snapping.
3. **Three-hit melee combo** with hitstop tiers, enemy flash, knockback and hitstun, and dash
   cancel.
4. **Two enemy archetypes** with telegraphs: a melee charger and a ranged caster. Then one
   armoured elite with poise.
5. **Player damage loop:** i-frames, anti-stun-lock, recovery healing, death → Bardo.
6. **Room assembly:** hand-made room chunks in a code format, plus a realm concept graph, a seed
   validator, door reward previews, and exits sealed until the room is clear.
7. **Boon choice (1 of 3)** across 5 slots, 2–3 patrons and 1 status effect each, plus a build
   summary panel.
8. **One boss** with 3 phases in a one-screen arena.
9. **Bardo hub** with one NPC whose line changes per death, a meta currency and one talent altar.
10. **Plunge, air stall and heavy attack**; trauma shake; damage numbers.
11. **Second realm** with a distinct traversal rule (e.g. darkness that drains HP away from
    light, which shows off the lighting engine) and a distinct graph shape (linear vs maze).
12. **Shop, rest and challenge rooms; duo boons; heat/pact.** Wall jump/slide only if the room
    chunks need it (Dead Cells gates wall movement behind a rune [E]).

---

## Sources

- **celeste** https://raw.githubusercontent.com/NoelFB/Celeste/master/Source/Player/Player.cs
- **dc-ld** https://deepnight.net/tutorial/the-level-design-of-dead-cells-a-hybrid-approach/
- **dc-mech** https://deadcells.wiki.gg/wiki/Mechanics
- **dc-stats** https://deadcells.wiki.gg/wiki/Stats
- **dc-biomes** https://deadcells.wiki.gg/wiki/Biomes
- **hades-ch** https://hades.fandom.com/wiki/Chambers_and_Encounters
- **hades-tart** https://hades.fandom.com/wiki/Tartarus
- **hades-boons** https://hades.fandom.com/wiki/Boons
- **hades-duo** https://hades.fandom.com/wiki/Duo_Boons
- **hades-mirror** https://hades.fandom.com/wiki/Mirror_of_Night
- **hades-keep** https://hades.fandom.com/wiki/Keepsakes
- **hades-pact** https://hades.fandom.com/wiki/Pact_of_Punishment
- **hades-health** https://hades.fandom.com/wiki/Health
- **hades-dd** https://hades.fandom.com/wiki/Death_Defiance
- **skul-stages** https://skul.fandom.com/wiki/Stages
- **skul-gates** https://skul.fandom.com/wiki/Gates
- **skul-quint** https://skul.fandom.com/wiki/Quintessence
- **skul-skulls** https://skul.fandom.com/wiki/Skulls
- **skul-inscr** https://skul.fandom.com/wiki/Inscriptions
- **aa-guide** https://astralascent.wiki.gg/wiki/New_Player_Guide
- **aa-gambits** https://astralascent.wiki.gg/wiki/Gambits
- **dj-steam** https://store.steampowered.com/app/1589570/
- **scrollback** https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers
- **freeze-thread** https://threadreaderapp.com/thread/1385104062157254660.html
- **(not fetched)** https://www.gdcvault.com/play/1023557/Math-for-Game-Programmers-Juicing
