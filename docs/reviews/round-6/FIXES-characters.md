# Round 6 fixes: characters (hero, masks, weapons, enemies)

Fixer: CHARACTERS (R6-fix). Not committed. Scratch, tools and every image cited: `out/review-r6/fix-characters/`
(`before/`, `after/`, `tools/`). Below, `FC` means `out/review-r6/fix-characters` and `CM` means the critic's folder
`out/review-r6/characters-motion`.

Tools I used: `FC/tools/zoom.mjs` (rig poses at N x, albedo on dark and grey), `FC/tools/heads.mjs` (the six masks at 10x),
`FC/tools/maskroom.mjs` (the critic's script: each mask worn in lantern_street, lit), `FC/tools/garroom.mjs` (the garland
swarm hunting the hero in terrace_garden), `FC/tools/perch.mjs` (the Lantern Street scaffold broker with the hero waiting on
the floor), plus the area checks' `--sheets`. The "before" rig renders come from a `git archive HEAD` copy (`FC/headtree`).

## Summary

| # | Critic | Sev | Finding | Result |
|---|---|---|---|---|
| 1 | characters-motion | major | Masks bleach to flat white in a lit room; pole crosses the mask | **fixed** |
| 2 | characters-motion | major | Sickles read as canes; sk1 = sk3 | **fixed** |
| 3 | characters-motion | major | Millstone is a lollipop; no weight in the body | **fixed** |
| 4 | characters-motion | major | Ox-skull warden has no ox skull; no gallop | **fixed** |
| 5 | characters-motion | major | Garland swarm: dark stems, all-magenta wind-up, hides the hero, no hurt / death row | **fixed** |
| 6 | characters-motion | major | Halo singer and lotus penitent painted in their room's value / hue | **fixed** |
| 7 | combat-systems | major | Realm I pressure low | **fixed** (2 of 3 levers); needle cooldown 50 -> 30 **rejected** (it is already 20) |
| 8 | fresh-observer | major | Scaffold broker holds Lantern Street shut | **fixed on the enemy side**; the readable step and the HUD enemy count are requested |
| 9 | fresh-observer | major | Lantern moth hidden among the lanterns | **fixed on the enemy side**; dimming the decor lanterns is requested |
| 10 | style-preta | minor | Broker wind-up is a filled magenta block | **fixed** |
| 11 | style-naraka-deva | minor | Mask points read as ears over the hood | **fixed** |
| 12 | characters-motion | minor | Scarf antenna / hook after attacks | **fixed** |
| 13 | characters-motion | minor | atk3 pops out of its crouch | **fixed** |
| 14 | characters-motion | minor | Hood back-swept and flat in the air; legs hidden; cyan zip | **fixed** |
| 15 | characters-motion | minor | Broker: one peg leg, crate abacus, sliver face, hem comb in death | **fixed** |
| 16 | characters-motion | minor | Needle-neck belly reads as a target; linewright cleaver is a square | **fixed** |
| 17 | characters-motion | minor | Sentinel rims the whole glaive; PEELED looks like idle | **fixed** |
| 18 | combat-systems | minor | Sentinel swing tell is 10 ticks | **fixed** (18) |
| 19 | combat-systems | minor | Broker flank never pays off | **fixed** (tightened, not bot-verified) |
| 20 | blind-ab | minor | Foundry "boar" lost in the furnace glow | **fixed on the enemy side**; moving the patrol off the mouth is requested |

Gates: `hero.mjs`, `anim.mjs`, `enemies.mjs`, `naraka_foes.mjs` and `deva_foes.mjs` all pass. `tools/check.mjs` results are at
the end of this file.

## Hero

**1. Masks (major).** The cause: every mask pixel carried the bone mask's emissive floor (MASK_E 0.1). Emissive pixels skip the
renderer's hero light clamp, so under a lantern bone 1 and bone 2 both went to the top step. I did not touch the renderer. In
`src/game/player/hero/rig.js` (MK, MASK_ART):
- The features are non-emissive. The clamp now holds them at least one step under the face plate.
- Every separation uses steps that stay dark under a lantern: bone 0, ferry wood, or hero ink.
- Monkey: an ink brow shelf jutting 1 px, and a warm brown wood muzzle 2 px past the face line with an ink mouth.
- Hawk: a bone-0 crest and a hooked beak 3 px forward of the face. The grid can now be 9 columns wide.
- Fisher: an open J. The barb hangs free with a 2 px gap.
- Lotus: three petals with bone-0 seams.
- Ox: a horn root under the hood rim and a horn curling forward, with an ink nostril.
- Lamp: the flame body is fire 1 at a lower glow, because fire 2 bleached to pale yellow.

The mask parts now draw after the weapon parts, so the idle / guard pole passes behind the mask column. The overlays no longer
skip part separation, so the pole darkens where it meets the muzzle.
- Before / after, lit in lantern_street (top row before, bottom row after): `FC/after/_masks-room-heads-ba.png`. Full frames:
  `FC/before/mask-*-final.png` and `FC/after/mask-*-final.png`.
- Albedo at 10x: `FC/before/heads10.png` and `FC/after/heads10.png`.
- What I saw: in the lit room Lotus now reads as three petals, not a white oval, and Monkey as a brown muzzle. Hawk has a beak
  in front of the face. Fisher is an open hook, not a halo. The Lamp keeps an orange flame on an iron bowl.

**11. Mask points over the hood (minor).** The Ox's two horns rose above the hood's front edge and read as ears (LOCK 6.3).
The horn root now sits under the hood rim and curls forward. Of the masks, only the Fisher's hook and the Lamp's flame still
rise above the hood, because those shapes are what identify them. The bare mask's top row was already under the brim.
Evidence: `FC/after/heads10.png` and `FC/after/body.png` (column 2).

**2. Sickle-Moons (major).**
- Each blade is now an open crescent about 9 px across, built from two circles: a 3 px spine and two thin horns. Its opening
  faces the other blade.
- The blade is iron 2 with the outline, and its inner cutting edge is a 1 px iron 3 band (`skn_edge` / `skf_edge`).
- sk3 is now keyed as a leaping chop. The wind-up rises onto the toes, arched back, with the blade cocked high behind the hood.
  The cut drops into a deep, wide crouch. The string now reads tall to low, while sk1 stays at mid height.
- The hitbox arc in `combat/weapons.js` is not mine and is unchanged. hero.mjs strings-on-arc still passes. A rising sk3 arc is
  offered to COMBAT in contract-requests.
- Before: `FC/before/sickles.png`. After: `FC/after/sickles.png` and `FC/after/sickles8.png`.

**3. Millstone (major).**
- The stone is now an edge-on drum, 7 x 13, with chamfered corners, a dark groove and a lit leading face, on a 2 px haft
  (`MILL` in rig.js).
- `MILL.floorR`, the drum's corner, now sets the floor clearance in clips.js and hero.mjs.
- On the swing keys of ml1 and ml2 the torso leans back (spine -10 / -16 / -24, hips behind the feet) on a 15 px stance
  (`mlWide`). Only the slam folds forward.
- Before: `FC/before/mill.png` and CM `sheets/_mill-grid.png`. After: `FC/after/mill.png` and `FC/after/mill8.png`.

**12. Scarf (minor).** Two caps in `src/engine/anim/chain.js`:
- `maxTotal`: no segment may turn more than 100 deg from the first, so the streamer cannot hook over the back.
- `ceilUp`: no node may rise more than 1 px above the socket. The puppet sets it in grounded states other than stillness, and
  that includes the death kneel (critic minor 17).

hero-scarf still passes: sharpest joint 35 deg, length 16 px, and the R4 control is still caught.

**13. atk3 recovery (minor).** The last frame is now a half-rise, halfway between the slam crouch and the guard. The guard comes
with the idle after the clip ends. The clip stays at six frames, the limit in DESIGN_LOCK weapon_combo frames_per_hit.
Evidence: `FC/after/body.png`, the last two cells.

**14. Hood, legs and front stripe (minor).**
- Hood: the peak now rises over the back of the crown (`hood` points and `hood_base` / `hood_tip`), and the tip lags half as
  much, so it no longer swings back into a brim in the air. The figure is still 32 px tall.
- Front hem: 2 px shorter (`c_hf`).
- Air legs: rise and apex hang 2-3 px lower, below the hem.
- Cyan stripe: the lining now stops 5 px under the heart (new joint `l_m`), so there is no neck-to-hem stripe.
- ref-silhouette IoU against S4a #3 went from 0.482 to 0.511, against S4b #12 from 0.519 to 0.549, and the run against S4c #1
  from 0.398 to 0.469.
- Evidence: `FC/after/body-ba.png` (top before, bottom after) and `FC/after/body.png`.

## Enemies

**4. Ox-skull warden (major).**
- Skull: a big bleached skull, broad at the brow, with a 2 x 2 dark socket under a lit brow ridge, a short heavy nasal bone,
  and the bone ramp one step paler (frost 2-4).
- Horns: the near horn sweeps back and up, then curls forward over the brow as an open C. The far horn is a dark stub behind the
  poll. A mirrored pair closed into a ring, so I dropped it.
- Charge: the reach frame is airborne and fully stretched, and the gather frame tucks all four legs under the barrel.
- The hide's top and back edge has a 1 px lit rim (iron 4, not emissive). This also covers blind-ab item 20.
- Before: CM `sheets/naraka/ox_skull_warden-strips-albedo.png`. After: `FC/after/naraka/ox_skull_warden-strips-albedo.png` and
  `FC/after/ox-crop.png`.

**5. Garland swarm (major).**
- Petals are one step paler, with the face on the top step. Stems are one step lighter and shorter. The wilted kind is now a
  faded rose browning at the tips, not an all-umber blob.
- Only the swarm's outer edge takes the wrath rim (`outerEdge()`: flowers at least 60 % of the way out), in play and on the
  sheet.
- While it hunts the hero (wind-up, lull, rest, re-approach), no flower centre may sit inside a 14 x 21 ellipse round his body,
  so the swarm becomes a ring round him (`garland_swarm.js` `always`).
- The sheet now has a hurt row (flash and jolt) and a death row (flowers dropping on staggered delays and wilting, stems parting).
- Before: CM `sheets/deva/garland_swarm-strips-albedo.png`, CM `strips/f-garland_swarm-strip.png`, and the same room script on
  the HEAD build, `FC/before/_garland-room.png` (flowers over the hero's back and hood, an all-magenta wind-up).
- After: `FC/after/deva/garland_swarm-strips-albedo.png`, `FC/after/garland-crop.png`, and in the room
  `FC/after/_garland-room.png` (ticks 20-160: approach, wind-up, lull, rest, re-approach, wind-up). The hero's body, mask and
  scarf stay clear in every cell.

**6. Halo singer and lotus penitent (major, LOCK 3.7).**
- Singer: every ribbon is one step darker and carries a soot edge, a dark rose limb 0.6 px wider drawn under it. The robe's
  back half is on ivory 2 with a dark rose inner shadow.
- Penitent: the near body is on a lifted ramp (shade ice 3, mid ice 4, lit frost 3), one value step over the ice room's wall
  band, with a frost-white top light.
- Before / after: `FC/after/singer-penitent-ba.png` (rows: penitent before, penitent after, singer before, singer after).
  Full sheets are in `FC/after/naraka/` and `FC/after/deva/`.

**7. Realm I pressure (combat-systems, major).**
- Wave-0 preta wake within 240 px of the hero (`wake_wave0_px` in `data.js`; `sensesPlayer` in `common.js`; the moth's own
  pick). Line of sight is still required.
- Lantern Moth hero weight 0.5 -> 0.35 (`hero_weight`).
- **Rejected: Needle-Neck `cooldown_f 50 -> 30`.** `src/game/enemies/data.js` already has `cooldown_f: 20`; R4-fix lowered it
  from 50. The critic's number is stale, so cutting it further would overshoot. The two levers above go after the measured
  cause the critic gives: "enemies never come to the door".
- Not re-measured with the critic's bots, because their scripts live in the critic's folder. That is open for the next critic.

**8. Scaffold broker (fresh observer, major).**
- The room layout is the environment fixer's, so on my side the broker now leaves an unreachable perch. If the grounded hero
  stays at least 100 px below it (past a double jump's ~88 px) for 150 ticks, it wakes, even outside its sense band.
- It then walks one way, turning only at a wall or hazard, until it drops to the floor (`perch_dy_px`, `perch_f` in data.js;
  `bone_broker.js`).
- `FC/tools/perch.mjs`, Lantern Street day 2 with the real wave-1 broker at (992, 144) and the hero waiting on the floor:
  - before (the same script on the HEAD build, `FC/tools/perch2.mjs` with `SROOT`), it is still at y 144, idling and patrolling
    on the scaffold, at tick 900, which matches the 3,200 ticks the critic saw;
  - after, it wakes at tick ~140, walks off the scaffold's end at tick ~440, is on the floor at y 288 by tick 480, then throws.
  - Frame: `FC/after/perch-final.png`.
- Requested in contract-requests.md: a readable step up near x 960-980 (ENVIRONMENTS) and the live enemy count on the HUD while
  the room is closed (SHELL).

**9. Lantern moth (fresh observer, major).**
- The idle already flaps (4 frames x 3 ticks).
- The magenta telegraph hue is reserved for wind-ups (LOCK 2.4), so the accent is a pale bone paper edge on the wings (bone 4
  near, bone 3 far, a little emissive). No street lantern uses it. It is dropped while the paper burns in death.
- Before / after: `FC/after/moth-ba.png`.
- Requested: dim the decor lanterns at the moth's idle height (ENVIRONMENTS).

**10. Broker wind-up (style-preta, minor).**
- `RIM_INNER` is now empty, so the beads no longer fill magenta. Only a 1 px wrath ring goes round the abacus (72 px of ring,
  0 % of the abacus filled).
- `enemies.mjs art-r4-reads` now checks exactly this. Its control is a filled slab, which reads 100 % and is caught.
- Before / after: `FC/after/broker-ba.png` (wind-up row).

**15. Broker body (minor).**
- Legs: both shins are bone 3 and the feet stand apart under the hem (-4.5 / 4.5).
- Face: the skull face is 3-4 px of lit bone.
- Abacus: the beads are one step darker and the rods soot 3, so the dark gaps read at 1x.
- Death: the hem line sinks to the floor with the heap, so no comb is left.
- Evidence: `FC/after/broker-ba.png`, `FC/after/broker-top.png` and `FC/after/broker-death.png`.

**16. Needle-neck belly and linewright cleaver (minor).**
- Belly: the ring radius wobbles (fbm), so the glow edge is ragged. The ring under the skin is red. Inside, the coal is hot
  orange with a few irregular 2-3 px dark clusters on a finer field. Before / after: `FC/after/needle-ba.png`.
- Cleaver: a 12 x 3.5 px blade with a lit spine, a dark steel cutting edge and a squared tip. Before / after:
  `FC/after/linewright-ba.png`.

**17. Sentinel rim and peel (minor).**
- `RIM_TAGS` is now the blade only, so neither the pole nor the tassel rims.
- PEELED: one plate in three is gone, and the gap shows dark quilting (ivory 0 / 1).
- Evidence: `FC/after/sentinel-half.png` and `FC/after/sentinel-peel.png` (idle on the left, peeled on the right).

**18. Sentinel swing tell (minor).** The unparried swing now winds up for `swing_wind_f: 18` ticks (was `counter_wind_f` 10).
Damage stays 20 and HP 200. The parried counter keeps 10.

**19. Broker flank (minor).** `turn_delay_f` 18 was already there, with two leaks:
- The notice beat turned at once. It now uses the late turn.
- A blow from behind did not touch the turn clock. It now sets it back to at most 6, so a flank keeps the weak side open for a
  few more blows.

I could not re-run the critic's dash-past bot, so this stays PLAUSIBLE until the next combat critic measures it.

**20. Foundry boar (blind-ab, minor).** The pale skull and the hide's lit rim (item 4) separate the warden from the white-hot
mouth. Moving its patrol off the mouth is room data and is requested.

## Requests filed (docs/contract-requests.md, "R6-fix · CHARACTERS fixer")

- ENVIRONMENTS: a readable step up to the Lantern Street scaffold, and dimmer decor lanterns at the moth's idle height.
- SHELL / HUD: the live enemy count while the room is closed.
- ENVIRONMENTS (naraka): the foundry warden spawn off the furnace mouth.
- COMBAT (optional): a rising sk3 arc.

## Gate

The `tools/check.mjs` run is logged at `FC/check.log`; the result is filled in below once it finishes.
