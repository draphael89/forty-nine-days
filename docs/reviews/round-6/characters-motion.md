# Round 6 — character + motion critic (hero, six masks, three weapons, nine enemies)

Critic only; no game file was edited. Scratch, tools and every image cited: `out/review-r6/characters-motion/`
(`find/` ring test + crops, `strips/` in-game strips, `sheets/` rig and enemy sheets, `tools/` scratch scripts).
Method: (1) `tools/find.mjs` (scratch) boots 13 rooms (hub, 3 preta, 4 naraka, 4 deva, the wheel) at seed 7, `nohud=1&god=1`,
captures `final` + `layerid` at the spawn, after 80 ticks of Right and after 200 ticks of Right (39 frames), plus four more
hub positions (x 760 / 960 / 1160 / 1320) and lantern_street x=330 (44 frames), and runs both the
round-4 ring test (cloak = darker half of the non-cyan hero pixels, median against a 4 px ring; bands ink<16 / dark<36 / mid<68 /
light<116 / bright) and the R5 `_hero_find.mjs` findability. (2) `hero.mjs --sheets / --zoom` and a scratch pose renderer
(`tools/masks.mjs`, `tools/poses.mjs`) for the masks and weapons beside `S4a_game` / `S4d_game`. (3) `tools/review/strip.mjs`
in rooms: hero run and run-jump-land (foundry_floor, world-fixed), full atk1-3 combo (`combo3`), death (lantern_street);
for each of the nine enemies a 200-tick watch strip in its own realm (`w-<type>-strip.png`; the three flyers re-shot 10 px
above the feet line as `f-<type>-strip.png`, because `cheat spawn` at the feet line leaves them sitting on the floor).
(5) Each of the six masks worn in a room through `cheat day` + `cheat hud {masks}` (`find/_masks-room.png`,
`find/_masks-room-heads.png`, scratch `tools/maskroom.mjs`). (4) `enemies.mjs`, `naraka_foes.mjs`, `deva_foes.mjs --sheets` for
idle / wind-up / attack / hurt / death strips beside the S6 crops.

## Verdict

Big step up from round 4. The hero is now findable in every realm at 1x, the death collapse plays before the dissolve,
run / run_start / skid / atk2 lunge all read, and the realm II/III enemies have strong telegraphs (linewright's ink line
snapping magenta is the best telegraph in the game; the moth's fold-and-dive now plays in the room). Not at the Emberwick
bar yet: the hero's silhouette still differs from S4a (back-swept cap hood that goes flat in the air, legs never shown),
the masks collapse to a flat white face in the lit room so three of six do not read, the sickles and millstone read as
canes and a lollipop, the scarf stands up / hooks over the hood after attacks, atk3 still pops out of its crouch, and four
enemies (ox-skull warden, garland swarm, halo singer, lotus penitent) are off-model or painted in their room's own
value/hue.

| Character | R4 | R6 | one line |
|---|---|---|---|
| Hero, findability at 1x | 3 (fresh obs.) / 5 | **7** | 2+ bands in at least one capture in every realm (hub only mid-quay, marginally) |
| Hero, silhouette / model | 5 | **6** | readable wedge hood + mask + scarf; hood sweeps back, legs hidden, front cyan stripe |
| Hero, motion | (core good) | **7** | death collapse, run start, skid, lunge, land_run, vault plant fixed; atk3 pop; scarf antenna |
| Masks (six) | n/a | **4.5** | in room the face snaps to flat white: Ox and Fisher read, Lamp loses its orange, Monkey / Hawk / Lotus blur |
| Ferry Pole | n/a | **7** | atk1-3 strings and arcs good in room, ferrule reads, vault plants |
| Twin Sickle-Moons | n/a | **5** (rig only) | blade is a 6 px grey cane hook, sk1 and sk3 look the same |
| Millstone | n/a | **5** (rig only) | face-on ball on a 1 px stick; no counterweight in the body |
| Needle-neck (preta) | 6.5 | **7** | |
| Lantern moth (preta) | 6.5 | **7** | hover, rimmed fold, glowing dive, paper flecks all read in the room |
| Bone broker (preta) | 4 | **5.5** | cool robe separates; still one leg, abacus a pale crate |
| Ox-skull warden (naraka) | – | **4.5** | skull is a small grey wedge, reads as a boar snout |
| Linewright (naraka) | – | **6.5** | blade is a blue square; line telegraph excellent |
| Lotus penitent (naraka) | – | **6** sheet / **5** room | blue on the ice room's blue |
| Gilded sentinel (deva) | – | **7.5** | strongest new enemy; whole glaive rims magenta |
| Halo singer (deva) | – | **6** sheet / **5.5** room | ivory on the peach/lilac terrace; kites off-screen, ring sweep reads |
| Garland swarm (deva) | – | **5** | dark stems; 48-tick all-magenta wind-up; clings over the hero and hides him |

## 1. Hero findability (dual-value rule, LOCK 6.4)

Ring test, cloak median vs 4 px ring median, value bands apart (full JSON: `find/rows-*.json`, crops `find/_crops.png`,
1x frames `find/_frames1x.png`):

| Realm | Room (spawn / +80 / +200 ticks Right) | bands apart | >= 2 in one capture? |
|---|---|---|---|
| Hub (Ford of Lamps) | spawn side 1 / 1 / 1 (ring 66 / 66 / 51); x 760 **2**, x 960 **2** (ring 75); x 1160 1, x 1320 1 | | yes, marginally |
| Preta | lantern_street 2 / **0** / 2 (x 330: 2); bone_market 2 / 1 / 1; mothers_larder 1 / 2 / 1 | | yes |
| Naraka | foundry 2 / 2 / 3; ice_plain 2 / 4 / 2; breaking_floor 1 / 2 / 3; wardens_kitchen 3 / 2 / 3 | | yes |
| Deva | terrace 3 / 3 / 3; gate_of_dusk 3 / 3 / 2; sky_pool 3 / 3 / 2; bazaar 3 / 3 / 3 | | yes |
| Wheel | hub_of_the_wheel 2 / 3 / 2 | | yes |

R5's `findability()` passes all 44 frames (edge 0.90-1.00). Round 4 reached 2 bands in 1 frame of 8; now 33 of 44.
Every realm meets the rule in at least one capture (if the hub counts as a realm, it passes only mid-quay, where the
ring median 75 sits 7 luma over the light threshold). The weak spots are **the hub's spawn side and far end** (x 130-594
and 1160+: cloak 25 on a 51-66 slate wall, one band; the player's first view of the hero) and **lantern_street x=234**
(ring median 33, 66 % of the ring in the cloak's own band: the hero stands in front of the dark stall under-shelf). In both the hero is still found at 1x, but by the cyan scarf, front stripe and white mask, not the body
(`find/hub-a-crop4x.png`, `find/ls-b-crop4x.png`). Deva is the reverse case: ring 126-229, a black cloak on pale peach;
it reads very well (three bands).

## 2. Findings

### Major

1. **Hub spawn side is one band from the cloak** (`find/hub-a,b,c`, `hub-x1160`). The Ford of Lamps wall behind the
   play band is mid slate (51-66) and the cloak 25: one band at the spawn and five of the seven hub positions; only
   x 760-960 reach two, barely. The hub is the first place a player sees the hero.
   Fix (hub environment / light): drop the wall band behind the quay walkway one step (to < 36) or lift it to light
   (> 68) within 40 px above the walkway, or give the hub's key light a cool rim on the hero. Same fix for the dark stall
   under-shelf in lantern_street around x 200-260.

2. **Masks lose their drawing in the lit room; three of six do not read** (worn in lantern_street:
   `find/_masks-room-heads.png`; albedo rig: `sheets/_masks6x.png` vs `sheets/_S4d8x.png`). In albedo, Ox (horns), Lotus
   (a petal face) and Lamp (orange flame) change the head; Monkey adds one darker brow row and a 3 px muzzle on the same
   bone ramp; Hawk is a 3x4 hook under the jaw; Fisher a 4x4 ring above the brow that reads as a halo. In the room the
   mask's bone ramp snaps to one flat white: **Lotus becomes a white oval, Monkey a white bump, the Lamp's flame pale
   yellow**; only Ox (grey horns) and Fisher (dark-edged ring) survive, Hawk survives as a grey hook. The vertical pole also
   crosses the mask's front edge in idle, hiding 1 px of every mask.
   Fix: keep the mask's dark separations through the light (the hero light clamp / snap lands every bone step on white;
   cap the mask's lit value one step under white or give the mask features ink pixels). `rig.js MASK_ART`: Monkey on a warm brown muzzle (S4d #3) protruding 2 px past the face line with a dark brow
   shelf; Hawk with a 3 px beak forward of the face and a darker crest; Fisher's hook drawn as an open J off the
   forehead, not a closed ring. Draw the pole behind the mask column in idle / guard.

3. **Sickle-Moons read as two canes** (`sheets/_sickles-grid.png`). Each blade is a 6 px grey hook, neutral grey on the
   ink cloak (one band), where S4d #8-9 is a near-closed ring. sk1 and sk3 share the same overhead-to-low arc and key
   silhouettes; only sk5 (both blades) differs. Fix: blade as a 9-10 px open crescent with a light inner edge; key sk3 as a
   horizontal or rising cut so the string has three different shapes.

4. **Millstone reads as a lollipop / mace** (`sheets/_mill-grid.png`). A 12 px face-on grey disc on a 1 px brown haft;
   INDEX says mount it edge-on (a drum) in side view. The body does not counter the weight: in ml1 the arm is straight
   out with the torso upright. Fix: edge-on drum 6x12 with a 2 px haft, and on the swing frames lean the torso back
   2-3 px and widen the stance.

5. **Ox-skull warden has no ox skull** (`sheets/naraka/ox_skull_warden-strips-albedo.png`, `strips/w-ox_skull_warden-strip.png`).
   The head is a small grey-lavender wedge pointing down with one back-swept horn; in the foundry it reads as a boar
   or anteater snout. S6-naraka #1/#3: a big pale bone skull with two horns is the identity mark. The body is a dark
   slab with stub legs and the charge has no gallop extension (legs barely change from the wind-up). Fix: skull on the
   bone ramp, 8-10 px, two horns curling forward; legs extended / tucked on the charge frames.

6. **Garland swarm reads as a flower bed; wind-up is a magenta blob; it hides the hero** (`sheets/deva/garland_swarm-strips-albedo.png`,
   `strips/f-garland_swarm-strip.png`). Dark brown stems dominate the idle cluster where S6-deva #12 is pale pink / peach;
   in the wind-up and lunge every flower gets its own rim, so the swarm is a solid magenta-pink blob for 48 ticks (T18-T66;
   round 4's broker-slab fault), and the rose petals sit next to wrath magenta in hue, so the rim adds less than it should.
   After the lunge it clings over the hero for 160+ ticks (T72-T234) and covers his body and scarf. The sheet has no hurt
   or death row. Fix: lighter petals, stems one step lighter and shorter; rim the swarm's outer edge only; draw the
   clinging flowers behind the hero or thin them to a ring so the hero stays readable.

7. **Two deva/naraka enemies merge with their own room** (value/hue, LOCK 3.7). Halo singer: ivory and rose on the
   terrace's peach and lilac (`strips/f-halo_singer-strip.png`): it hovers, then kites off-screen and sings from outside
   the view; while visible at 1x it is a pale smudge by the railing, found by its gold ring and soot outline. Its magenta
   sound ring reads well. Lotus penitent: blue-violet on the ice plain's blue-violet cobble (`strips/w-lotus_penitent-strip.png`),
   found by its coral cracks. Fix: a soot outline / darker inner shadow on the singer's ribbons in bright rooms; the
   penitent's body one value step lighter (frost white top-light) than the ice room's wall band.

### Minor

8. **Hero hood is a back-swept cap, not S4a's upright point** (`sheets/_idle_vs_S4a.png`). Our hood top edge runs flat
   and backward from the brow; S4a #3 rises to a peak over the crown. The cloak reaches the ground so the legs show only
   as two boot blocks; S4a shows thin legs under an A-line hem. Raise the peak 2-3 px over the crown; shorten the hem
   2 px at the front.
9. **Front cyan stripe.** In idle, stillness and every grounded pose a 1-2 px cyan line runs from the neck to the hem
   down the front of the cloak (the scarf's front tail). At 1x it reads as a zip and doubles the cyan with the trailing
   tail. Cut it to 4-5 px at the chest.
10. **Scarf stands up or hooks after attacks** (`strips/combo-strip.png` T14, T50-T58; `strips/combo3-strip.png` T74-T88):
    the stub floats vertical above the hood (an antenna or third horn next to the Ox mask), and after atk3 it curls into a
    question-mark hook over the back for 14+ ticks. In the boot idle it trails back-down as it should. Cap the buoyancy so the
    tip never rises above the shoulder in grounded states, and the bend so it cannot fold back over itself.
11. **atk3 still pops out of its crouch** (R4 minor 8; `strips/combo3-strip.png` T60 -> T62): deep crouch with the pole
    low, then standing guard 2 ticks later. The anticipation (T44-T48, pole pulled back), the 200 degree crescent and the
    held crouch (T52-T60) are good. One 3-4 tick half-rise in-between.
11b. **Air poses flatten the hood and hide the legs** (`sheets/strip-c-air.png`): in rise / apex / fall the hood swings
    back to a horizontal flap (a brim, not a hood) and the legs stay inside the cloak; S4b #3-#5 show the hood upright and
    both legs dangling below the hem. Keep the hood peak within 30 degrees of vertical and show 3-4 px of legs.
12. **Bone broker still stands on one peg** (`sheets/preta/bone_broker-strips-albedo.png` idle and wind-up): one 2 px
    tan stick and a foot. The abacus is now a frame with beads but at 1x a pale crate. The hood face is a 2 px sliver.
    The death leaves a comb of hem spikes on the floor.
13. **Needle-neck belly is a target** (`sheets/preta/needle_neck-strips-albedo.png`): an orange disc with square black
    coal holes; it reads but as a donut. Use 2-3 px irregular coal clusters with an inner red ring.
14. **Linewright's blade is a pale blue square** at the hip (sheet idle / hurt): reads as a bucket or flag. Give it the
    cleaver's long rectangle (S6-naraka #4) with a dark edge.
15. **Gilded sentinel rims the whole glaive magenta** (pole + blade, counter wind-up and slash frame 0); the sheet rims
    the blade only (LOCK 2.4). `PEELED` frames look the same as idle (no gold peeled).
16. **Dissolve is mostly white motes** (`strips/death-strip.png` T68-T84): the mid-dissolve is a white blob before it
    turns cyan. Start the motes cyan.
17. **Scarf whips up during the death kneel** (`strips/death-strip.png` T40-T44): a straight vertical streamer. Fine as
    secondary motion, but it upstages the kneel.

## 3. What passes (keep)

- **Death collapse** (R4 major 1): kneel (death:4-6), fold with the pole falling (death:7, T48-T56), lying (death:8,
  T60) and only then the dissolve from T64 (`strips/death-strip.png`). Fixed.
- **Running landing** (R4 major 4): `land_run` plays with dust on touch-down from a running jump
  (`strips/runjump-strip.png` T30). **Vault** (R4 minor 14): the pole plants vertical and the body swings above it
  (`sheets/strip-g-vault.png`).
- **Run**: run_start (2 frames), lean, alternating legs, scarf trail, skid with dust held 3 frames; feet travel 7 px per
  3 ticks, steady, no skating visible against the 16 px rules (`strips/run-strip.png`).
- **atk2 lunge** (R4 major 5): front foot forward, hips down, hem back (`strips/combo-strip.png` T26-T30).
- **Pole strings**: wind-up overhead, crescent smear, hold, guard; the ferrule tip now reads grey on dark.
- **Enemy telegraphs**: needle-neck coil + head rim, stuck neck as a lit line; linewright lays a dark cord then snaps it
  magenta before the cut (best telegraph in the game); lotus petals fan with a rim then burst into shards; sentinel guard
  pose clearly different from its idle.
- **Enemy deaths** (sheets): eight of nine have a staged collapse (the garland swarm sheet has no death row) (needle-neck kneel-topple, ox slump, linewright fold,
  lotus crumble, sentinel falls with the glaive), not a pop.

## 4. Not verified

- **Weapons in a room.** There is no URL flag or cheat to equip a weapon (`run.weapon` is seeded only from the hub
  loadout in the save, game.js `loadoutOf`), so the sickles and millstone were judged on the real rig in albedo
  (`hero.mjs` puppet), not lit in a room ("rig only" in the table). Specials (crescent throw, grind) judged on keys only.
  A `cheat weapon <id>` would close this.
- **Flyers via the spawn cheat.** `cheat spawn` at the default y puts flyers on the floor, where the moth, singer and
  swarm sat for 200 ticks without attacking (`strips/w-lantern_moth`, `w-halo_singer`, `w-garland_swarm`); spawned 10 px
  higher they behave (`f-*`). Worth a note in HARNESS.md: give flyers their hover height.
- Enemy hurt / death in a room (sheets only), the hero hurt in a room, wall slide, vault, double jump, the four bosses
  (another critic's), and elite variants.
- The ring test's "cloak" is the darker half of the hero's non-cyan pixels; with masks and the pole in that set the
  medians are approximate (they land on the cloak inks 13 / 25 / 40 in every frame).
