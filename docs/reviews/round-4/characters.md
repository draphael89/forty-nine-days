# Round 4 — character-art critic (hero + three preta enemies)

Critic only; no game file was edited. Scratch and every image cited: `out/review-r4/characters/`.
Method: pieces regenerated from source at 1x in albedo and snapped (`hero-dump.mjs` in the scratch folder,
`tools/checks/enemies.mjs --sheets`), `tools/side-by-side.mjs --diff` against the S4a/S4b/S4c and S6-preta crops,
then in-room captures of `lantern_street` (waves 0-2), the hub and the test room with `albedo`, `emissive`, `final`.
Value steps = the review kit's bands (ink < 16, dark < 36, mid < 68, light < 116, bright), Rec.601 luma.
Sheet deviations listed in `refs/locked/INDEX.md` (scarf hue, grey pole cap, planted-pole run, broker face rim) and
D10 (enemy sizes follow DESIGN_LOCK) were not counted against the game.

## Verdict

Not at the bar yet. The rules that can be machine-checked hold (sizes, ramps, outline colour, cyan and magenta
reservation). What fails is what a player sees at 1x: the hero is a three-tone ink blob that is found by its scarf
only, and at the hub spawn its cloak has the wall's value; the bone broker and the needle-neck are painted from the same ramps as
the stalls and skull shelves they stand in front of and read as set dressing; the broker's abacus is a
stack of bricks. The lantern moth and the needle-neck's wind-up/strike silhouettes are the strongest character art
in the slice.

Scores (10 = Emberwick bar): hero 5, needle-neck 6.5, lantern moth 6.5, bone broker 4, in-room readability 4.

## What passes (measured)

| Check | Result | Evidence |
|---|---|---|
| Hero size | 32 px outline to outline, hem 13-14 px, pole 40 px | `hero/idle0-R-albedo.png` (figure rows 8-39) |
| Hero outline | `#0d0b14`, no `#000000`; 14 albedo colours on hero ramps | hero-dump palette print |
| Enemy sizes (D10: DESIGN_LOCK wins) | needle-neck 37 (38), broker 41 (42), moth 22x18 (20x16 body box) | `enemies.mjs` art-palette-rim-size PASS |
| Cyan only on the hero, albedo + emissive | 0 cyan px outside a 40 px box round the hero in 4 room frames | `hues.py` on `cap/fight-f5,f9,f11`, `cap/ls-t130` |
| Wrath magenta only on wind-ups / hitboxes | 0 magenta px in `fight-f9` (no rim flagged); 19 px on the needle-neck mouth in `fight-f11` (windup). The 20-25 px seen with no rim flagged (`fight-f5`, `ls-t130`) are the moth's burning-paper flecks, an active hazard: allowed by 3.4 | `cap/_fight-board.png`, `cap/_odd-board.png` |
| Facing | left-facing hero is re-posed, scarf trails behind, pole in the near hand, light not mirrored | `cap/_room-crops.png` (middle pair) |
| Enemy poses vs own S6 crop (`side-by-side --diff`, albedo) | needle-neck idle 0.60 / wind-up 0.35 / attack 0.15 (ours stretches the neck 64 px as DESIGN_LOCK asks, the sheet far less); moth 0.82 / 0.54 / 0.57; broker 0.74 / 0.72 / 0.52 | `sbs/en-*.png`, `sbs/_en-board.png` |
| Enemy outlines | present on all three; needle-neck `#3b2f20` under darkest fill `#5e4b31`, broker `#0e0b0a` (soot step 0, not `#000000`); moth uses its darkest rust step | idle grids, `enemies/*-strips-albedo.png` |

## Findings

### Major

1. **Hero merges with its backdrop at the hub spawn and is one band from it in six of the other seven frames measured (LOCK 6.4 asks for two).**
   Cloak ink pixels in `final` against a 4 px ring round them (ring excludes the hero's own scarf, mask and pole):

   | Frame | cloak median | ring median | bands apart | ring in the cloak's band |
   |---|---|---|---|---|
   | hub spawn (`cap/hub-a`) | 42 | 48 | 0 | 92 % |
   | hub x=212 (`hub-b`) | 42 | 75 | 1 | 35 % |
   | hub x=123 facing left (`hub-c`) | 29 | 48 | 1 | 9 % |
   | lantern street x=50 (`ls-t30`) | 36 | 68 | 1 | 21 % |
   | x=188 (`ls-t130`) | 28 | 47 | 1 | 40 % |
   | x=304 (`fight-f9`) | 28 | 43 | 1 | 45 % |
   | x=514 (`wv-w1c`) | 28 | 58 | 1 | 14 % |
   | x=448 in the grate shaft (`wv-left`) | 28 | 69 | 2 | 17 % |

   Two bands are reached in one frame of eight. At the hub spawn the cloak is the wall's own value: at 1x only
   the scarf line is seen (`cap/hub-a-final.png`, 4x crops in `cap/_hub-crops.png`); on the test-room wall the body
   also disappears (`strips/run-strip.png`, `strips/combo-strip.png`). In the wide frame `cap/wv-w1e-final.png` the
   rimmed moth is found first and the hero second, by the scarf. Note also that the cloak is not the darkest value
   of the frame (28-42 against a foreground at 0-8). The albedo is dark enough, so this is a light / palette
   fault: no cool rim on the cloak, and the heart-light does not lift the wall or floor behind it enough.
   Fix (render + hero): a 1 px rim on the lit side from the room's cool light using hero_ink step 3 `#3e3650`
   (already on the ramp), and more heart-light lift on the backdrop within about 24 px, until the ring test gives
   two bands at every position above, the hub spawn first.

2. **Hero's parts merge in albedo (painting fault).** 314 of the idle's 418 pixels are three inks
   (`#2a2438` 112, `#0d0b14` 108, `#1a1626` 94; luma about 38 / 12 / 23). The two fill inks are spent on vertical
   fold stripes inside the cloak, not on telling hood, cloak and arm apart, so at 1x on soot or teal the figure is
   one blob with a scarf (`hero/_sheet-albedo.png` 1x rows; grid of `hero/idle0-R-albedo.png`). S4a #3 separates a
   near-black hood and arm from a slightly lighter cloak panel. The dominant fill is already `#2a2438`, one step
   above the `#1a1626` LOCK 6.3 names for the cloak.
   Fix (`src/game/player/hero/rig.js`), inside hero_ink's four steps and with no new ramp: hood and arm on
   `#1a1626`, cloak body on `#2a2438` as one calm mass with at most one fold line, `#3e3650` only as the lit edge
   (finding 1). Lead to confirm that `#2a2438` as the cloak body stands against LOCK 6.3's `#1a1626`.

3. **Hood is a back-swept spike, not the pointed hood of S4a.** The head already spans 12 rows (hood top row 8
   to mask bottom row 19, against the 8 px head of rule 6.1), but rows 8-11 are a 3-7 px wide sliver trailing
   behind the crown, so the head reads as a cap with a horn or an ear. In every side-by-side the reference's hood
   mass over the mask is missing (yellow cap in the DIFF panels of `sbs/hero-idle-S4a3.png`, IoU 0.48, and of the
   fall, hurt, death and plunge panels in `sbs/_hero-rest.png`). In the idle the cloak is a straight 9-10 px column
   to row 32, so rule 6.3's black-silhouette test gives a post with a tail, not a hooded triangle.
   Fix, with no change to the 32 px height: move the peak forward to sit over the back of the crown, 6-8 px wide at
   its base, tapering in 2 px steps, and flare the idle cloak from the shoulder to the 14 px hem.

4. **Legs: one merged 6 px block in idle, one 2 px peg in run contact.** `idle0-R` rows 33-39 are a single block
   with no gap between the boots; `run0-R` rows 34-41 show one leg only (the rear leg is absent), so the run reads
   as a wedge hopping on a peg (`sbs/hero-run0-S4c1.png`, `strips/run-strip.png` T12-T18). S4c shows both legs at
   contact with an open triangle between them. Fix (`poses.js` / `rig.js`): a 1 px gap between boots in idle; in
   run contact paint the far leg one step darker behind the hem.

5. **Thrust (atk2) has no lunge.** `sbs/hero-atk2-S4b8.png`: the reference is a deep front-leg lunge with the cloak
   thrown back (IoU 0.35); ours stands upright with feet together and only the pole moves. (atk1's wind-up scores 0.20 against
   S4b #7, but that crop is clipped and holds the pole across the shoulders where ours raises it overhead, so the
   number says little: `sbs/_hero-rest.png` top left.) The attack carries no weight in the silhouette. Fix (`clips.js` atk2 contact key): front foot 6-8 px
   forward, hips down 2-3 px, hem thrown back.

6. **Bone broker reads as a heap of set dressing (LOCK 3.7, rule 2.4 "one emissive weak point").** It is
   painted on soot + bone_ochre + rust_copper, the ramps of the stalls and skull shelves. In value it does separate
   (body median 25 against a ring at 77, two bands darker), but in colour it is the dressing: a mask built from the
   broker's own albedo colours swallowed 1247-1743 px in a 44x50 box where the figure has about 700, because the
   shelf under it uses the same colours. Its wave-2 perch is the top of a skull tower among skulls its own size,
   and in `cap/_room-crops.png` (left pair, `wv-w2c`, final and albedo) hood, face, arm and abacus cannot be picked
   out: it is a dark rust heap. It carries no emissive at rest (`cap/_hub-crops.png` right panel is the emissive
   view of that crop: only the shelf lamps). Merging in albedo = painting fault.
   Fix (`src/game/enemies/art/bone_broker.js`), still 3 ramps: swap rust_copper for the realm's incense teal-grey
   on the robe (the room's stalls are warm, so a cool robe separates by hue), keep soot for hood and outline and
   bone for face, hands and beads, and give it one emissive at rest (a lit bead row or coin purse on the bone or
   vermilion step already used as an accent). Rooms (preta): do not perch it on the skull tower top.

7. **The abacus is a stack of bricks.** Idle: a 10x23 slab (cols 26-36, rows 9-31 of the idle grid) of six orange bars on the robe's own rust ramp, so it
   reads as a brick column or ladder fused to the sleeve (`enemies/bone_broker-strips-albedo.png` rows 1, 4). S6 #14
   is a dark frame with thin rods and small pale beads. In the wind-up the whole slab fills magenta (the same 10x23 block) where rule 2.4 and the INDEX note ask for lit beads / a 1 px rim. Fix: 1 px dark frame, 1 px rods,
   2 px bone beads with gaps; wrath on the beads and a 1 px frame rim only.

### Minor

8. **Needle-neck's head reads as one more shelf skull (LOCK 3.7).** Value is fine (body median 77-78 against a
   ring at 47, one band brighter), but its skull is on the stall skulls' bone ramp at the same size, and in
   `cap/_fight-board.png` rows 1-3 it sits directly under two shelf skulls and reads as a third. Its outline is a
   soft brown `#3b2f20`, darker than its darkest fill `#5e4b31` as the rule asks but weak on a warm stall.
   Fix: shelf skulls in the play band one value step down (preta dressing), or the preta on the two palest bone
   steps only with the soot step as its shadow; and let the belly light the torso (finding 9).

9. **Belly is a red button, not a distended ember belly.** 8 px across and 9 tall on a 13 px torso (idle grid rows 17-25) with one diagonal
   dark slash, the same in every frame: it reads as a "no entry" sign (`enemies/needle_neck-strips-albedo.png`).
   S6 #1 has the belly as the widest mass of the body with a dark coal core and a pale translucent rim. In the
   `emissive` view only a dim ring is emissive (`cap/_fight-board.png` right column), so the weak point barely
   lights the torso. Fix: belly 11-12 px wide and wider than the ribcage, 3 rings (pale skin rim, orange, dark coal
   clusters), emissive on the orange ring at about twice the current level.
10. **Needle-neck limbs are 2 px sticks on one flat bone tone.** No thigh/shin taper, no hands; the idle is closer
    to a standing skeleton than S6's hunched starveling with hanging claws (IoU 0.60). Add the forward hunch,
    3 px thighs and a 3-pixel claw.
11. **Broker legs are a single peg** in idle and wind-up (one 2 px leg visible under the robe). Show both feet.
12. **Heart is 1 px in idle and 2 px in run.** LOCK 6.3 lists "a cyan heart showing through the cloak"; at 1 px
    it is noise next to the scarf. Make it a 2x2 or 3 px heart-notch at chest height in every grounded pose.
13. **Snapped preview turns the eye slit and heart white, and the broker's wrath beads pale pink** (`sbs/hero-idle-S4a3.png`, `sbs/_en-board.png` SNAPPED panels). In room
    captures they stay cyan, so this is the judging light's emissive gain; fix the preview (`engine/art/preview.js`
    emissive 2.2) or builders will tune against a wrong picture.
14. **Moth open-wing frames are a top-down butterfly** (idle frames 2-3: symmetric spread wings, no body, no
    antennae), against a side-view S6 #4 with a thorax, legs and torn wing edges. Reads fine at 1x as "moth";
    add the 2 px thorax and torn trailing edges.
15. **Soul-cyan `#7ff6ff` in the environment after the snap:** 8-12 px on the ceiling grate highlights in `final`
    (`cap/_odd-board.png` third panel; `hues.py` lists x 493-532, y 13-15). Not character art, but it breaks 3.2;
    area render (the snap sends the grate's cool white to the pinned cyan step).

## Not checked

Elite variants in a room, dissolve frames, the hero's hurt / death in a room, the slash arc's white core against
rule 3.5, the masks and the pole ferrule against S4d (the pole tip is a 3 px iron-grey point, `#9aa0ac` / `#646a78`,
not compared with crop #7), and a frame with three or more enemies near the hero (the busiest frame had four alive
but two on screen) were not examined. The enemy ring numbers are rough: the enemies share albedo colours with the
room, so their masks pick up backdrop pixels.
