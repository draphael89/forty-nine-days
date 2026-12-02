# Judging the three R1 proposals

Judge: R1 design judge and lead designer, 2026-12-01.
Inputs:
- `proposals/mythic.md` (M), `proposals/gameplay.md` (G) and `proposals/visual.md` (V);
- `research/gameplay-feel.md`, `research/rendering.md` and `research/animation-motion.md`;
- the five Emberwick captures in `main-ref/quality-bar/`.

Outputs: `WORLD_BIBLE.md` (prose, intent) and `DESIGN_LOCK.json` (numbers). When they disagree on a
number, the JSON wins.

## 1. Scores

Scores run 1–10 and are the judge's opinion. The bases are below the table.

| Criterion | M: Mythic fidelity | G: Gameplay first | V: Art first |
|---|---|---|---|
| Premise fidelity (Samsara/Bardo, homage games) | **10** | 7 | 7 |
| Player impact | 7 | **9** | 6 |
| Buildability (code-painted pixels, agent team) | 6 | **9** | 7 |
| Visual distinctiveness at 640×360 | 6 | 6 | **9** |
| Coherence | **8** | 7 | **8** |
| **Total (of 50)** | 37 | **38** | 37 |

**M, Mythic fidelity.**
- **Premise.** The cosmology is the rulebook:
  - 49 days per run;
  - the three poisons as the three acts;
  - Bright and Dull exits taken from the bardo's lights;
  - the Twelve Links as metaprogression;
  - an ending that is recognition, not a kill.

  Its respect rules are the only ones that keep Yama and the deities out of combat. That is why it
  scores 10.
- **Player impact.** Stillness and Let Go are excellent verbs, and Ire turns aversion into a
  risk/reward rule. Several systems are fiddly, though: a 1.5 s hold to collect Bright rewards,
  sound-hunting AI, scale-pan weights, and Peaceful and Wrathful forms of every boon.
- **Buildability.** These are the costliest of the three:
  - sound-propagation AI for a whole realm;
  - 300 lamp flames as separate lights;
  - 12 lit dioramas;
  - an auto-scrolling Avīci corridor.
- **Visual distinctiveness.** The Animal realm is the closest to Emberwick's mossy forest, so it
  is the least distinctive. The ash-white hero would sink against a bright realm.

**G, Gameplay first.**
- **Premise.** Its fidelity is the weakest of the three. Yama is the final boss. Two skills (Vajra
  Throw, Prayer Wheel) and a weapon (a ringed staff) are real ritual objects.
- **Player impact.** These are the strongest systems:
  - Echo of the last self;
  - Bardo Breath;
  - the swap strike;
  - status-effect patrons with duos;
  - one telegraph grammar;
  - Hades-style doors;
  - a dialogue matcher that is cheap and tells the player the world noticed.
- **Buildability.** It has a build-hours table, cuts procedural room generation, and reuses AI
  for the Echo and the final boss.
- **Visual distinctiveness.** Its reserved-pink claim was checked by hand against hue bands but
  not script-tested for OKLab distance. Its realm looks are less developed than V's.

**V, Art first.**
- **Visual distinctiveness.** It is the only proposal that measured the quality bar and tested
  its palettes by script (reserved soul-cyan and Wrath magenta, OKLab distances, WCAG). It also
  gives each realm one signature effect:
  - mirror water;
  - incense smoke in god rays;
  - translucent ice;
  - a dusk sky.

  Each comes with a recipe that maps onto the renderer spec.
- **Premise.** Weapons include the phurba, the vajra, the bell and the khakkhara, and a mask is a
  kapala. All are ritual objects. The final boss is a three-eyed horned colossus, which reads as
  Yama.
- **Player impact.** Its systems are lighter: a parry, Embers, Masks, and a drowsiness meter.

**Overall.** No proposal wins outright, and each is strongest where the others are weakest. The
merge uses three spines:
- **G** for systems and tuning;
- **V** for look, palettes and hero design;
- **M** for cosmology, respect rules, run structure and ending.

## 2. Conflicts and how each is resolved

| Topic | M | G | V | **Locked** | Why |
|---|---|---|---|---|---|
| Title | FORTY-NINE DAYS | BARDO | BARDO | **Forty-Nine Days** | It names the run structure, which is locked below, and it promises an ending. "Bardo" is generic and is already a film title. Trademark check is an open question. |
| Hero height | 36 px | 32 px | 36 px | **32 px** (2 tiles), 14 px wide | It is a whole tile multiple. It leaves room for 96–160 px bosses on one screen and is ~9% of screen height, so rooms still read vast. Emberwick's hero is ~19 px (measured by four agents), which is too small for readable wind-ups. |
| Hitbox | — | 10×28 | — | **Collision 12×28, hurtbox 8×24** | The hurtbox is forgiving. The collision box fits 2-tile gaps. |
| Movement numbers | 2.6 px/f run | 135 px/s | 150 px/s, 4-tile apex | **Run 140 px/s; jump 4.24 t at apex f21; double jump +2.82 t; dash 72 px / 10 f** | Research §8.1 tuned a 19 px hero. Tile-space feel is kept (apex f21, 6 f coyote and buffer, 24 f dash cooldown). Heights were re-derived for 32 px by a 60 Hz simulation. The run cycle is 10 poses × 2 ticks, so the stride is 23 px, at most 1.6 × the 15 px leg (animation research's anti-skate rule). |
| Hero colours | Ash-white body, vermilion sash, warm heart-lamp | Plum cloak, pink-magenta scarf and light (hue 315°–345° reserved) | Ink cloak, bone mask, soul-cyan eyes, scarf and heart | **V's hero: ink, bone, soul-cyan** | It is the only scheme tested by script against every realm. It owns both the darkest and the brightest values in any frame. A pink hero would collide with a magenta telegraph, and white sinks in the Gilded Wilt. |
| Telegraph colour | Emissive change, no hue | Warm white, plus red for unblockable | Wrath magenta `#ff2bd6`, 15 Hz rim pulse | **Wrath magenta**, pulsed every 4 f (7.5 Hz) with a steady-glow accessibility option. Shape tells the second meaning: a magenta body rim means dash, a magenta floor line or decal means jump or leave. | One reserved hue tested against every palette (re-tested on the merged palettes, §5). 15 Hz flashing is a photosensitivity risk. Shape avoids a third reserved hue. |
| Realm set | Animal, Preta, Naraka (+ Deva strip) | Preta, Naraka (hot/cold), Deva | Preta, Naraka (cold), Deva | **Preta → Naraka (hot then cold) → Deva**, then the Hub of the Wheel | Preta and Naraka are in all three. Deva gives the brightest, most distinctive palette and the "trap is comfort" act. The Animal realm looks most like Emberwick and needs sound-hunting AI. |
| Poison per realm | Animal=delusion, Preta=craving, Naraka=aversion | — | Preta=attachment, Naraka=aversion, Deva=ignorance | **Preta = craving (rooster), Naraka = aversion (snake), Deva = ignorance (pig)** | V's mapping fits the chosen realms. Ignorance as blissful sleep in heaven is a strong reading. The pig, rooster and snake are SOURCED in M and V (Bhavacakra page). |
| Yama as a boss | Never (presence only) | Final boss | Wheel-Holder colossus as final boss | **Never.** Final boss is M's **Knot** of the three poisons. The Wheel-Holder's fingers are only ever background. | M's respect rule. Fighting a Buddhist dharmapala is a real offence risk, and the Knot is more on-theme anyway. |
| Ritual objects as weapons or skills | Banned | Ringed staff, Vajra Throw, Prayer Wheel, Bone Trumpet, Sky Burial | Khakkhara, Phurba, Bell and Vajra, Mala whip, Kapala mask | **Banned.** Weapons are **Ferry Pole, Twin Sickle-Moons, Millstone** (Kite-Line cut-first). Masks are past lives: Ox, Lamp-Bearer, Monkey, Hawk, Closed Lotus, Fisher. | M's respect rule. The ferry pole also ties to the backstory. |
| Gandharva, apsara, Ox-Head | — | Gandharva, Ox-Head Warden | Apsara Duelist | Renamed to originals: **Halo Singer, Ox-Skull Warden**; the apsara is cut | Named beings from living traditions are not made into fodder. |
| Run length and rooms | 49 rooms = 49 days, about 33 min | 7 rooms + boss per realm, about 28 min | 8 per realm, 25 rooms | **49 days = 49 rooms.** Day 1 is the dive. Preta is days 2–16, Naraka 17–32, Deva 33–48, the Knot day 49. Target 28–35 min. | Hades chamber pacing (boss at 14) gives about 15 rooms per realm. Room count costs no art; templates do. Short reward, shop and rest rooms (10–20 s) keep the average near 35 s. |
| Room templates | 10–12 per realm | 10–11 | 10–11 | **11 per realm including the boss arena**, plus 5 shared rooms | Ten templates with seeded variation feel like about 40 (G). There are build tiers in the bible. |
| Boss arena size | 40×22 and 60×22 (1.5 screens) | 60×23 to 80×23 | 40×22 and 30×44 vertical | **40×23 tiles, camera locked, no zoom, for every boss** | Research §6: whole-number upscale rules out zoom, and one screen is the readable frame. The Coil's length is sold by its body moving behind ice walls (V), not by a wider room. |
| Boon model | Five Lights × Peaceful/Wrathful forms (18) | Four Wardens with status effects, slots and duos (18) | Five Lights in prayer-flag colours (17) | **Five Lights** (V's sourced colours: Sky blue, Wind white, Fire red, Water green, Earth yellow), **each with G's status effect and slot model**. 4 boons per Light plus 4 Unions = 24. Rarity ×1/×1.5/×2. | Status effects as a shared currency are the research's strongest build pattern. Lights keep deities abstract. The Peaceful/Wrathful choice is cut because it doubles the tuning surface. |
| Weapons vs bodies | Vessels = weapons from the Potter | Vessels = Skul bodies, 2 carried, swap strike | Implements plus Masks | **Weapon** (1 per run, chosen at the hub, Hades Aspects) **plus Masks** (2 carried, Skul swap with a swap strike; each mask carries the skill) | This is Skul's swap at a tenth of the art cost: a mask is a face overlay plus a skill effect, not a whole new body. |
| Currencies | Merit, Clarity, Wick, Nidana Bead (+ Dedication) | Joss, Remembrance, Incense | Cowries, Merit, Bone-iron, Lotus Seeds, Embers | **Joss** (run), **Merit** (soft persistent), **Beads** (rare key), **Incense** (gifts). Ember is a special resource, not a currency. | This is the research pattern: one run coin, one soft, one key, one gift. Dedication shrines are cut as a conversion step nobody misses. |
| Metaprogression | 12 Rim links (Beads + Clarity) | Lamp of Kesh, 8 wicks, re-lightable | Wen's 49 lamps | **Two layers.** **Wen's Lamps** are 8 stat upgrades bought with Merit and re-lightable; each rank lights a real hub niche. **The Twelve Links** on the Rim Walk are feature unlocks (1 Bead + Merit each); each returns one memory, and the 12th is the name and gates the true ending. | Hades has the same split (Mirror plus keys). The lamps make the renderer the progress bar, and the links carry the story. |
| Heat | Vows at the Mirror (asura war) | Counting Child's Vows | Tsel's Vows, with Darkness as a renderer knob | **Tsel's wagers (Vows)**: 10 vows, Weight up to 24, including Darkness | Tsel "bets on everything". Darkness turns the lighting engine into difficulty. |
| Ending verb | Hold Stillness 7 s in the clear light | Hold "Speak your name" 3 s and survive | Stop attacking for 8 s against your reflection | **Hold Stillness 420 f (7 s) in the clear light while the Reflection's blows pass through; any other input means rebirth.** You recover your name (Link 12) only to set it down. | All three converge on "stop". M's verb is a baseline mechanic taught from run 1, so the ending is earned, not a new rule. |
| Death mechanics | Dull-lights interstitial, Mirror ledger | Echo, Bardo Breath, killer silhouette | Rise through black water into the mirror pool | **All of them, in one sequence:** killer silhouette (40 f), then the six dull lights with the killer's realm pulsing (3 s), then resurfacing from the reflection. Echo and Bardo Breath are kept. | The pieces don't conflict, and each is cheap. |
| Hub | The Threshold, 120×45, 7 zones | Hollow stupa, 104×34 | Ford of Lamps, 120×34, mirror water | **The Ford of Lamps, 120×34**: V's flooded courtyard and broken Wheel, plus M's Rim Walk of 12 alcoves and Wheel Well, plus G's one-system-per-NPC rule | Mirror water is the strongest signature effect, and the renderer spec has it (rendering.md §5.5). The Rim Walk makes progress visible. |
| NPC roster | Reader, Potter, Walker, Monkey + Mirror | Kesh, Oshu, Pell, Counting Child | Wen, Kaal, Tsel, Bo + Yid | **Wen** (Lamps), **Kaal** (weapons, Aspects, masks), **Tsel** (Vows, and he is the rival the soul let drown), **Bo, the Counting Child** (keepsakes, death count; the soul's next life), **Yid the Mirror** (codex, ledger) | There are four speaking NPCs and one station, as all three proposals have. The merge joins M's ferryman backstory, G's next-life twist and V's cast. |
| Hero light and HP | Heart-lamp radius tracks HP | Soul light radius tracks HP (diegetic HP) | Cyan heart-light | **Cyan heart-light: radius 72 px at full HP, 32 px at 10%** | All three agree. It costs nothing in our renderer. |
| Bloom | Ordered-dither halos only | — | Quarter-res, 2 passes, 0.35 (0.5 in Deva) | **Renderer spec: half-res dual-Kawase added before the snap; k 0.35, 0.5 in Deva** | The snap and dither turn the blur into crisp palette rings (rendering.md §5.4), which meets M's crispness concern. |
| Lights per room | Up to 64 points, 300 lamp lights | 2–8 per screen | ~40 lamps in the hub | **At most 32 analytic lights in view and 16 shadow casters.** Lamp flames are emissive pixels feeding a few aggregated area lights. | This is the renderer spec's cap (rendering.md §3.3, §4.5). |
| Parry | — | — | Parry in 6 f | **Cut from v1** | Research marks it optional. Dash and back-attack weaknesses already carry the defensive skill. |
| Afflictions | Unknowing, Craving, Aversion (Ire), Frost | Per-realm hazards | Sleep pollen | **One rule per realm:** Preta Craving (false Joss, mirages, greed), Naraka Ire (revives) plus Frost in the cold half, Deva Drowsiness. Stillness answers all three. | Each realm gets one meter or rule, and one shared answer verb ties the systems to the ending. |

## 3. What is grafted from each proposal

### From M (Mythic fidelity)
- The respect rules, verbatim in spirit: no fought deities, no Yama, no ritual weapons, invented
  glyphs, sufferers freed rather than destroyed.
- The run is 49 days with one room per day. Day 1 is the dive into the Wheel Well with the
  clear-light flash.
- Bright and Dull exit lights. Dull rooms add Pull, which strengthens the Knot's rebirth doors.
- **Stillness** and **Let Go** as baseline verbs. Stillness reveals illusions and drains Ire and
  drowsiness, and it is the ending.
- The **Twelve Links** on the Rim Walk (12 alcoves). Each cut lights a diorama and returns a
  memory, using M's link images.
- The ferryman backstory: the soul hoarded fares, let a rival drown, and refused to see it.
- Naraka's **hot then cold halves** with the day-24 floor collapse. Ire and Sañjīva revival.
  Frost that makes Stillness costly outside warm light.
- The **Linewright**, whose black line is the telegraph.
- **The Divided Coil** (half molten, half ice; Grudge replay; Bite Its Own Tail).
- Preta craving rules: false Joss, mirage water, greed tax.
- Mother of Hunger's swallowed Joss heals her, and Let Go is the counter.
- The Deva boss's sleep phase, in which dreams fight for him.
- **The Knot** as the final boss, with phase 3 Unknotting answered by each realm's verb.
- Elements as Lights, never figures.
- Defeated bosses shrink to small, ordinary animals of light.
- The rule that each telegraph is an emissive change.

### From G (Gameplay first)
- The thesis that death is the progression verb.
- **Echo of your last self** in the room where you died.
- **Bardo Breath**: an earned death defiance.
- The killer silhouette and line on death.
- The **telegraph grammar**: one wind-up flash per enemy, one verb, one telegraph and one
  weakness, so a codex entry is one line.
- The **status-effect patron model** (Burn, Chill with Shatter, Mark, Resonance) with slots,
  rarities and duos (Steam Wake, Thunder of Bells).
- The **swap strike** (25 damage, invulnerable).
- Weapon **Aspects** as data, not art.
- The 8-wick re-lightable Lamp, which becomes Wen's Lamps.
- Keepsakes, one per run.
- The dialogue matcher (`requires` state vector and priority).
- The NPC rule "one system each".
- **Bo is the soul's next life** (the Counting Child twist).
- **Needle-Neck** lunge, **Lantern Moth** (Lampmaw) dive, **Ox-Skull Warden** (charge to the wall,
  stun), **Halo Singer** (ring with a gap) and **Gilded Sentinel** (parry; the merge of G's Guard
  and V's Sentinel).
- The **Mirror of Karma**: Echoes of your own deaths, reused in the Knot's phase 2.
- Elites as a regular enemy plus a halo, ×2.5 HP and a seeded trait (no new art).
- Hand-authored room templates with seeded variation, with full procedural generation cut.
- The build-tier table, adapted in the bible.

### From V (Art first)
- The **hero**: ink cloak with a triangular hem, bone mask, soul-cyan eyes, a 6-segment verlet
  scarf, the cyan heart-light, and the dual-value rule.
- **Reserved hues**: soul-cyan and Wrath magenta, with the OKLab rule and its script.
- All of its HUB, R1, R2 (cold) and R3 ramps and the UNI ramps.
- The measured quality-bar facts: hero ~19 px, 88–89 colours, the black foreground frame,
  three or four parallax planes, small warm lights, 1-px catenaries.
- The **Ford of Lamps**: mirror water, the broken Wheel with the moon behind it, the waterfall
  into the floor as the descent gate, a moth into each newly lit lamp, ripples under the hero.
- The cast **Wen, Kaal, Tsel, Bo and Yid**.
- **The Hungry Lanterns** (ossuary night market, vermilion lanterns, incense smoke in grate god
  rays).
- **Utpala** ice for Naraka's cold half: violet-blue ice that is never cyan, frozen figures
  inside it, and coral cracks.
- **The Gilded Wilt**: a decaying heaven, a sun that sets during the boss, petals that brown as
  they fall.
- Mother of Hunger's form: only the head and hands are actors, and the belly is a far-plane
  furnace that changes the room light as she breathes.
- The Coil behind translucent ice, and its shed skin.
- The Lord of Sweet Sleep's boar reveal, and the hunt for the heart-light in the dark.
- **Bone Broker**, **Lotus Penitent** (merged with M's Blister Pod), **Garland Swarm** and the
  **drowsiness** meter.
- **Masks** as past lives with a skill each.
- Tsel's **Darkness** vow.
- Per-effect render recipes: mirror water, dithered god-ray wedges, smoke puffs, translucent ice,
  seeded flicker.
- The parallax set (0.1, 0.25, 0.5, 1.0, 1.3) and the consistency rules.
- K1 and K4 as the bases of key-art prompts KA1 and KA4.

### Cut or deferred (with reason)
| Idea | From | Reason |
|---|---|---|
| Animal realm, sound-hunting AI, stampede | M | Least distinctive against Emberwick; costly AI |
| Garland Terrace false-ending strip | M | Folded into the Deva realm, which is the comfort trap |
| Peaceful/Wrathful forms of every boon | M | Doubles the tuning surface; rarity gives the pick tension instead |
| 1.5 s hold to collect a Bright reward | M | Rewards appear after the room is clear, so the hold is friction with no risk |
| Dedication shrines | M | A conversion step; Merit is simply kept on death |
| Yama, Wheel-Holder and Magistrate fights | G, V | Respect rule |
| Ritual-object weapons and skills | G, V | Respect rule |
| Bell-Ringer and Kite-Line weapons | G, M | Kite-Line is cut-first (in the JSON as `cut-first`) |
| Parry | V | Optional per research; back-attack weaknesses cover it |
| Thousand-Eyed Sovereign | G | Replaced by Moha (the M and V merge), which has the pig |
| Pell, the Tea-Mistress | G | Keepsakes moved to Bo; five hub figures are enough |
| Rival Shade vow, Short Days timer | M | 10 vows are enough for v1 |

## 4. Open risks the judge accepted

- **Hero size is 1.7× Emberwick's.** The environment must stay at Emberwick density so that a
  32 px hero does not make rooms feel small. Gate: a blind A/B of the vertical slice against the
  bar.
- **49 rooms per run** relies on short reward rooms. If playtests show runs over 35 minutes, cut
  each realm to 13 days and renumber the days (the day counter is presentation only).
- **Two tile families in Naraka.** Iron is shared across both halves; molten and ice are the
  extras.
- **Wrath band watch-list** (§5): Naraka's Bloodlotus Coral `#c0485e` sits at chroma 0.154,
  against a cap of 0.16. Check it in real frames.

## 5. Palette check run on the merged lock

`check.mjs` (scratchpad, R1 judge) parsed `DESIGN_LOCK.json` and tested every environment ramp
colour against both reserved hues. A colour fails if it is within 35° of OKLab hue of soul-cyan
with chroma above 0.06, or within 35° of Wrath with chroma above 0.16. The same script also
checks the structure: ids resolve, there are 3 enemies per realm, the days run 1–49 with no gap,
there are 12 links, and boon sources resolve.

| Palette | Colours | Min OKLab distance to soul-cyan | Min OKLab distance to Wrath | Failures |
|---|---|---|---|---|
| hub | 35 | 0.128 | 0.234 | 0 |
| preta | 35 | 0.116 | 0.258 | 0 |
| naraka | 41 | 0.130 | 0.196 | 0 |
| deva | 30 | 0.148 | 0.206 | 0 |
| wheel | 28 | 0.232 | 0.254 | 0 |

Soul-cyan `#2fd3e0` has OKLab hue 203.3° and chroma 0.127. Wrath `#ff2bd6` has hue 338.1° and
chroma 0.282.

There were 7 warnings, all for colours in Wrath's hue band at chroma 0.087–0.154. They are
Bloodlotus Coral (Naraka), Dusk Rose and the top step of Wilt Lilac (Deva). All are under the cap.
They are kept because they carry their realms' identity.

Grafts adjusted before the check (each tested with the same function):
- M's mirage cyan would have failed. `#78c8cf` sits 0.4° from soul-cyan's hue at chroma 0.079,
  and `#3a8f9c` 5.7° away at 0.083. It became `mirage_silver`.
- M's black ice `#7aa6c4` would have passed, but only just: 35.4° from soul-cyan's hue at chroma
  0.065. It was replaced by V's violet-blue Lotus Ice to keep that margin.
- M's spore cyan and G's ghost jade and pool water were not adopted, because their realm or zone
  was not adopted. For the record, they fall 20–38° from soul-cyan's hue at chroma 0.07–0.11;
  `#7fe0cc`, `#39a89a` (spore cyan) and `#6aa0c0` (pool water) would fail.
