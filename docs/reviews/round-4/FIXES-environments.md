# Round 4 fixes: environments (Ford of Lamps, Lantern Street, Ash Stair, Incense Garden)

Fixer: ENVIRONMENTS. Files touched: `src/game/rooms/**`, `src/game/art/**`, `src/engine/art/preview.js`,
`tools/checks/hub.mjs`, `tools/checks/preta.mjs`, new `tools/checks/envframe.mjs`. Nothing committed.

Scratch, captures and boards: `out/review-r4/fix-environments/`

| Folder | What |
|---|---|
| `before/` | the committed tree before any edit (taken first, never re-captured) |
| `after/` | the final code |
| `ba/` | `<frame>-before-after.png` (before left, after right) and zooms `z-grate-`, `z-cloister-`, `z-smithy-`, `z-floorband-before-after.png` |
| `cmp/` | `tools/review/compare.mjs` boards and JSON, `before-*` and `after-*`, against the locked references |
| `before/stats.txt`, `after/stats.txt` | the numbers quoted below (`stats.mjs`: compare.mjs's measures with the hero masked) |
| `check-baseline.log`, `check-final.log` | `node tools/check.mjs` before the first edit and after the last |

Frames: `shore` = hub at `G.CAM_SHORE`, `court` = hub at `G.CAM_COURT`, `hx620 / hx900 / hx1340` = hub walk, `west / east /
mid / lsend` = Lantern Street at camera 0 / 640 / 352 / the east end, `ash`, `ashlow` = Ash Stair top and lower landings,
`garden` = Incense Garden. All `nohud=1&save=0&god=1&seed=7`, swiftshader.

Status words: **fixed** (changed, looked at beside the reference, gated where a gate makes sense), **partly** (the change
is in, a stated target is not met or one half is another owner's), **open** (another owner's file; request filed),
**rejected** (with evidence).

In the preta `after/` frames every wave was killed first, so 9-21 px of `#ffffff` on the floor line are Joss pickups, not
environment. `tools/checks/envframe.mjs` measures the rooms before any kill: 0.

## Numbers, before -> after

`tools/review/compare.mjs` on the unmasked frame (the critics' tool; JSON in `cmp/`), except the last three rows, which
are `stats.mjs` with the hero masked.

| | shore | court | west | east | ash | garden |
|---|---|---|---|---|---|---|
| luma p95 | 112 -> 75 | 156 -> 112 | 114 -> 123 | 103 -> 123 | 103 -> 116 | 123 -> 123 |
| largest single-band mass | 45.6% mid -> 28.7% mid | 36.3% mid -> 24.1% mid | 13.6% ink -> 12.3% mid | 31.1% mid -> 19.4% mid | 12.3% light -> 26.0% mid | 16.5% ink -> 13.8% light |
| foreground ink % | 0 -> 0 | 0 -> 0.1 | 20.3 -> 14.8 | 19.5 -> 15.3 | 26.9 -> 12.2 | 23.3 -> 16.0 |
| filled blocks % | 77.6 -> 77.8 | 70.2 -> 71.5 | 72.4 -> 75.8 | 74.3 -> 78.7 | 57.5 -> 71.4 | 59.6 -> 63.3 |
| ink band % | 2.3 -> 2.7 | 0.8 -> 0.9 | 22.7 -> 17.3 | 21.4 -> 17.9 | 27.7 -> 12.7 | 25.2 -> 17.7 |
| mid band % | 42.8 -> 41.1 | 34.4 -> 36.1 | 21.8 -> 23.1 | 23.6 -> 24.2 | 21.5 -> 20.2 | 19.8 -> 15.7 |
| corners / centre | 0.61 -> 0.69 | 0.39 -> 0.49 | 0.68 -> 0.83 | 0.44 -> 0.59 | 0.68 -> 0.66 | 0.32 -> 0.41 |
| value corr 8 px / 40 px vs its reference | 0.13 / 0.22 -> 0.14 / 0.18 | 0.44 / 0.61 -> 0.41 / 0.60 | 0.46 / 0.67 -> 0.41 / 0.64 | 0.41 / 0.52 -> 0.41 / 0.56 | 0.34 / 0.47 -> 0.36 / 0.49 | 0.58 / 0.72 -> 0.54 / 0.69 |
| warm share of chromatic % | 11.1 -> 11.4 | 2.2 -> 10.1 | | | | |
| speckled area % | 8.4 -> 7.9 | 4.8 -> 8.1 | 7.6 -> 6.0 | 8.9 -> 6.6 | 7.6 -> 3.9 | 4.7 -> 4.0 |
| bottom quarter that is foreground % (masked) | 26 -> 18 | 50 -> 27 | 77 -> 43 | 72 -> 44 | 57 -> 14 | 84 -> 44 |
| pixels at luma <= 20 % (masked) | 15.3 -> 19.4 | 13.1 -> 10.2 | 22.5 -> 17.5 | 20.8 -> 18.4 | 28.2 -> 13.2 | 24.8 -> 17.9 |
| `#ffffff` px / soul-cyan-band px outside the hero | 0 / 0 | 5 / 0 -> 0 / 0 | 201 / 12 -> 0 / 0 | 514 / 30 -> 0 / 0 | 256 / 15 -> 0 / 0 | 489 / 54 -> 0 / 0 |

References: shore `S1-ford-shore`, court `S1-ford-wheelcourt`, west and ash the master, east `S1-preta-lanternstreet`,
garden `S1-preta-miragefountain`.

What did NOT improve, said plainly:

- No frame's value correlation with its reference moved by more than 0.05; four of six fell slightly. The Shore framing is
  still a different picture from `S1-ford-shore` (0.14): the reference puts the Mirror in the middle and the cloister in the
  right half, which is a room re-layout, not a repaint.
- Corners / centre rose in five frames (the hub wants 0.53 Shore and 0.39 court): the bottom bands and the full-height pier
  that used to darken the corners are the things the critics asked to cut.
- The Shore's p95 fell from 112 to 75 (reference 116): the peaks went one mist step down for the court framing and both
  framings share that plane.
- The preta mid band and filled share moved less than the targets (rows below). Court speckle rose.

## style-hub

| # | Finding | Status | What changed and the evidence |
|---|---|---|---|
| C1 major | Shore framing: no left frame, eye lands on the moon | **partly** | The left pier now sits at foreground layer x 46-92 (screen -6..40 at `CAM_SHORE`) as a broken pier. Top-right fringe hangs 46 px between x 516-664 with three drips of 16 / 20 / 13 px. The moon disc is painted at its final value with no emissive: its brightest pixel is `#c4cad8` (was `#e6ffff`). Left 40 px column dark share 56% -> 60% (ref 79%: the pier's hero band is open by C4, so a full dark column is not available); top-right corner luma 36.7 -> 31.4 (ref 23.5). The brightest 40 px cell is still the moon at 280,120; corners / centre went the wrong way (0.61 -> 0.69, ref 0.53) and corr is 0.14. `ba/shore-before-after.png` |
| C2 major | Cloister is a flat mid-grey facade | **partly** | Unlit wall field on wet_stone 1; blocks within 54 px of a burning niche lifted in three rings on lamplit_stone. Three roof gaps (11 / 15 / 9 px) with a bare rafter, one in the clerestory eave, a 24 px collapsed rail span with the rail hanging, a rope and counterweight in bay 2, a 12 x 66 px banner over bay 0. Largest mass (compare.mjs) 45.6% mid -> 28.7% mid; the reference has 19% DARK, so the target is not met. The wall's main colour is now `#2a2220`, luma 36.2, a hair over the dark band's edge at 36: by eye it is a dark cage with lit cells, by the band rule it is still mid. `ba/z-cloister-before-after.png` |
| C3 major | Court right third is a blank wall | **fixed** | The Smithy Under the Stair is built: six one-way treads (16 px) from x 384 to the gate wall at the court framing, a doorway at their head, a 48 px rack with three shafts, eight 8 px masks in two rows, Kaal, a 22 px anvil on a stump (front plane), the forge (56 x 64, 28 x 24 arched mouth 8 px off the floor). Warm lit px in the right third 4.6% -> 30.5%. `ba/z-smithy-before-after.png` |
| C4 major | Full-height pier sweeps the play area | **fixed** | Both piers are broken: a hanging mass to about y 200 with a ragged corbelled break, a chain and a dead lamp, a stump from y 316. Near-black share of the court pier's hero band (x 0-40, y 200-316): 97% -> 7%. `ba/hx620-`, `ba/hx900-before-after.png` |
| C5 minor | Bottom strip is a letterbox bar | **fixed** | Solid band is the last 6 px with 2-3 px bumps; rows 348-360 mean luma 17.6 -> 23.2 (no longer one flat colour); rope 2 px; water behind the bollards is mirror_water 2 with step-3 dashes down to 30 px under the waterline. |
| V1 major | Darks live only in the foreground | **partly** | Shore luma <= 20 share 15.3% -> 19.4% (target 20-24%); court 13.1% -> 10.2%: it FELL, because the 13 px letterbox band C5 removed was most of the court's dark. Done: unlit cloister wall, gate wall above y 150, stair wall and ruin tops one step down, unlit niche recesses on step 0, water below 30 px on mirror_water 1. Conflict resolved toward C5: the critic also asked for water 0-1 from y 330, which would hide the bollards C5 wants readable. The shell's light rig carried a 0.85 warm fill mid-cloister (its L3 entry, written for shadows that no longer exist); request filed to drop it. |
| V2 major | Peaks and halo out-pull the play plane | **fixed** | Peaks one mist step down (snow lit 3 -> 2, shade 2 -> 1, rock 2/1 -> 1/0), mist 3 only on the top 7 px of lit summits; halo two rings out to about 60 px. Court p95 155.8 -> 112 (ref 112); centre-box luma 88.2 -> 73.0 (ref 67); backdrop mean (40-480 x 40-250) 79.3 -> 67.3. |
| P2 major | Court has no dominant warm source | **fixed** | Follows C3. Forge light in the forge mouth, radius 160 -> 200, plus a floor pool in front of it. Warm share of chromatic 2.2% -> 10.1% (target 5-7%, ref 7.0%: now over, because the gate wall near the forge sits on lamplit_stone so it does not dither). |
| P3 minor | Waterfall foam is `#ffffff` | **fixed** | Foam and falling highlights on mist 2-3 at emissive 0.2. Court `#ffffff` 5 -> 0; gated by `env-reserved`. |
| P4 minor | Shore pool is a hard blue stripe | **fixed** | With the kerb fix the Shore is wet flagstones; the film is four broken dashes (44 / 58 / 30 / 22 px) on mirror_water 3. |
| D1 major | Far planes as hard as the play layer | **fixed** | The Wheel moves up a five-step ladder toward mist 1-2 over its lower 40%, with an 8 px ordered-Bayer band at each of the two boundaries; a 16-24 px mist bank lies on the waterline from screen x 30 to 490. `ba/court-before-after.png` |
| D2 minor | Wheel oversized | **fixed** | `WHEEL_R` 132 -> 110 (220 px), hub 16 px left. `hub-wheel` still counts 6 spokes and 11 joints. |
| X1 major | Smithy set, two NPCs and the lift body missing | **fixed** (bodies only) | Forge, anvil, rack, masks and stair as C3. `hub.kaal` (40 x 56: four arms, the lower front one of cracked stone, apron with ember specks, hammer, tongs) and `hub.tsel` (20 x 38: straw hat, lantern face, pole) are registered pieces; Tsel stands in the boat and bobs with it. The lift has a 10 px pulley block on a hook, four ropes meeting at it, battens and a hauling rope to a cleat. Neither NPC has a talk zone or a line (those are the shell's): request filed. Sheet: `after/sprites.png` |
| X2 major | Niche and lamp under the crop | **fixed**, one deviation | Niche cell 20 x 26: 16 x 22 arch, 2 px surround (lamplit_stone on lit niches), 2 px sill; brass lamp on butter_lamp 1-2 with a 1 x 2 px flame at step 4. Deviation: the lit recess is butter_lamp 1 / 0 then lamplit_stone 0, one step under the asked 2 / 1 / 0. At 2 / 1 / 0 with the lamp's own light on top it read as a red oven mouth (looked at: `t4/z-shore-wall.png`). |
| X3 major | Quay edge is a ruler-straight strip | **fixed**, one deviation | Two courses with staggered joints, 1 px chips of 1-3 px width in the lip about every 14 px, lichen lips of 2-3 px in patches, drips of 4-10 px about every 58 px. Deviation: courses are 5 + 7 px, not 6 + 8: the quay face is 12 px (water line at 492). |
| X4 major | Waterfall reads as a stone column | **fixed** | On the BACK plane, tapered 14 -> 22 px, ragged sides, four mist steps in 2-3 px streaks with open slits, a 28 x 10 foam burst, a cool light of radius 60 at the foot. |
| X5 minor | Wall stains are soft blobs | **fixed** on the cloister, **worse** by one measure in the court | The low-frequency patch is gone from `stone()`: variety is whole blocks one step off, hairline cracks and 1-2 px water streaks of 12-20 px under a joint. Shore speckled area 8.4% -> 7.9%. Court 4.8% -> 8.1%: the new forge light on the gate wall dithers between ramp steps there (looked at: `after/z-court-R.png`; it reads as lit stone, but it is more Bayer than before). |
| X6 minor | Pennants read as dots | **fixed** | 8 x 13 px with a 3 px torn hem and a 3 x 3 ring over a bar; maroon / slate in turn. |

## style-preta

| Finding | Status | What changed and the evidence |
|---|---|---|
| **blocker** Street grates show `#7ff6ff` and `#ffffff` | **fixed** | Cause: not the paint (the Node palette check passed). The opening was a back-plane emitter at 210, so it left the light pass far above 1 and snapped to white and to the hero's scarf colour; unlit on the back plane it still took the shaft on top and snapped to the hero's mask bone. It is now unlit incense_smoke 2-4 on the PLAY plane (no shaft is added there): tops out at `#9fb3ab`. Also: shaft dust at `dustK 0.22`, censer slits and ash heaps one step down (each had one white pixel under the shaft). Exact `#7ff6ff` outside the hero: 12 / 30 / 54 / 15 -> 0; `#ffffff`: 201 / 514 / 489 / 256 -> 0. New gate `tools/checks/envframe.mjs env-reserved` on rendered final frames of all three rooms and both hub framings; controls: the same frame with the hero unmasked trips the cyan counter, a planted white pixel trips the white counter, in all six frames. The same measure on `before/` reads the numbers above. `ba/z-grate-before-after.png` |
| major No mid-architecture plane | **partly** | `midRow` on the 0.5 plane, in front of the mist: shuttered stalls, skull-shelf racks, posts with slung boards, 48-112 px tall, soot 2 / 3 / 4 with 2 px lamp dots, seeded gaps. Targets not met: mid band 21.8% -> 23.1% (target 30 +/- 3), filled 72.4% -> 75.8% (target >= 82). The play-layer stalls cover most of the band where the row stands, so it shows in two gaps per screen (x 270-330 and 420-500 at the west camera). |
| major Far planes separate by outline only | **fixed** | Each plane one teal step from the next (haze base `#455a5b`, far body `#374a4c`, mid body `#222f32`); `look.sat = [1, 1, 1]` in the three rooms, which removes `#22242c` (it was teal 0 after the far saturation squash, not a painted colour). Skull stacks are slumped mounds with independent flanks, three skull sizes (r 4 / 6 / 9) in clusters of two shade steps and about 14% plain mass. Hall fronts: a bracket row, 2-3 window slits per bay, one sagging string of 1 px lamp dots. |
| major 60 px dead black band | **fixed** | `courseStone`: readable cool courses (`#1a2326` in shade, `#2b3a3d` under a pool) down to the last 24 px of the room; foreground sill 9-13 px; pots replaced by a varied line (jar, round pot, broken pot with shard, bowl stack, leaning post, skull heap) and a rope with tassel / bone / tag charms. Foreground ink (west / east / garden / ash) 20.3 / 19.5 / 23.3 / 26.9 -> 14.8 / 15.3 / 16.0 / 12.2 (target 12-15: east is 0.3 over, the garden 1.0); bottom quarter 77% -> 43% (target <= 55). `ba/z-floorband-before-after.png` |
| major Lantern strings do not cross planes | **fixed** | Per screen one near-black string from the upper corner sagging through y 60-130 with 10 lanterns in two sizes, one short low string, and a far string with 6 px dots on the mid plane; the rope is ink (was `#43291a`). Light groups unchanged: `preta-light-budget` worst window 24 + 5 reserved. |
| major Stalls stocked like a grid | **fixed** | Goods in groups of 3 / 1 / 2 with gaps and nine item variants; a hanging rail under the awning hem (strips, tags, bead strings, bundles, 6-14 px, every 5-9 px); one 30-40 px skull heap in two shade steps per counter; each shelf line broken by a dropped board or a draped cloth; awning in three flat steps with V tears and no lighter belly block (the dither patch); one collapsed-to-ash table. Looked at: `t3/z-west-L.png`. |
| major Ash Stair piers are black slabs | **partly** | Piers and walls on `courseStone` with a lit rim on the key side, string courses every 48 px and weep holes; a lantern pool on every landing. Ink band 27.7% -> 12.7% (target <= 18: met); filled 57.5% -> 71.4% (target >= 72: 0.6 short). The hero on the lower landing stands on lit stone: `ba/ashlow-before-after.png`. |
| major Incense Garden fountains | **partly** | Fountains 88 and 96 px with three basins, overhanging lips with a lit rim, waisted stems, a broken lip, cracks, ash in the basins; the mirage strip is pearl and smoke dashes (no blue); chains either side of the shaft. Filled 59.6% -> 63.3% (ref 89%) and corners ratio 0.32 -> 0.41 (ref 0.45): the room is still much thinner than its reference. |
| minor Niche wall tiles identically | **fixed** | About 28% of cells are variants (empty with ash, guttered lamp, jawless turned skull, cracked arch) and each wall has one dark block; recess glow up, aggregated wall light 0.42 -> 0.34. |
| minor Cave roof teeth even | **fixed** | One long foreground tooth (30-50 px) about every 130-220 px, some with a rope end; all above y 60. |
| minor Dither patches in single stones | **fixed** | Under-floor stone is `courseStone` (one tone, chipped edges); niche plinths use `sootStone({ flat: true })`. Speckled area 7.6% -> 6.0% (west). |

## characters, combat-feel, perf-bugs

| Finding | Status | Note |
|---|---|---|
| characters minor: broker perched among skulls | **fixed** | Wave-2 broker moved from the skull tower top to the west booth roof (tile 23.5, 12). Looked at with wave 2 spawned: it stands against the dark teal hall front, nothing skull-sized near it (`after/z-broker.png`). Not seen in a fight. |
| combat-feel x5 (`src/game/enemies/**`) | **open**, answered | Not my files; request filed. CHARACTERS answered in `docs/contract-requests.md`: stuck-neck hits, the moth's target, the broker's block and turn delay and the needle-neck cadence are done; the aim-lock pulse is not. I did not re-measure them. |
| perf-bugs major: rest heal renews on every enter | **open** | `play.js` (`rested` is still a per-enter local at lines 226 / 371). The room-side alternative, a one-way garden entry, was not taken: `r4fix.mjs door-entry` and `day-counter` walk the paired back doors. |

## fresh-observer

| Finding | Status | Note |
|---|---|---|
| major Hub kerb stops the walk at x 212 | **fixed** | The Shore is level with the quay (one floor row). `env-flat-walk` (real game): holding Right from the first spawn is at x 731 after 260 ticks and x 1314 after 510, through the smithy stair's one-way treads, on one floor, no jump. `hub-flat-walk` (Node): row 30 is floor end to end and rows 27-29 hold no solid tile; its two controls, the old row-31 Shore and a solid stair riser, both fail. |
| major The exit is unmarked and hides the player | **partly** | The Descent is a lit arch at the room's end with its own lantern and light; the waterfall is behind actors, so the hero is visible at the trigger (`ba/hx1340-before-after.png`). Not done: the camera cannot stop short, the exit is the room's right edge; that needs a wider room or an E-only exit placed off the edge (shell). |
| major Edge starts the run without E | **open** | `play.js`; request filed. |
| major Lantern Street is finished by holding Right | **open** | Door gating is `play.js`; request filed. Room side: the east end is now a gate. |
| major Lantern Street exit is unmarked | **fixed** | The niche wall stops above a roofed gate at the east edge, open onto the haze, with two lanterns and a pool on the threshold. `ba/lsend-before-after.png` |
| minor Dialogue has no E hint | **open** | HUD / `play.js`; request filed. |
| minor Foreground pillar covers the player | **fixed** | See C4. |

## blind-ab

| Finding | Status | Note |
|---|---|---|
| major Lantern Street bottom 20% is a letterbox | **fixed** | See "60 px dead black band". |
| major Hub wall: 40 identical niches, polygon light | **fixed**, one part **rejected** | Niche dressing varies (boarded, cloth-hung, broken, bare, plain), banner, weight, cracks; the two bay-wide shadow-casting fills are gone and each burning niche lights its own neighbourhood. Rejected: "light roughly a third of the niches". DESIGN_LOCK `hub.lamps_lit_at_start` is 7 and `hub-lamps` gates it (49 niches, 7 lit); the lamps are the hub's progression. |
| major Lantern Street looks assembled from stamps | **fixed** | Skull stacks, niche cells, stall goods and foreground pots all vary by seed and position (rows above). |
| minor Hub left column frames nothing | **fixed** | It is the broken pier with a chain and a dead lamp. |
| minor No traversal visible | **partly** | A hanging plank on two ropes at tiles 26-27, row 9, between the booth roof and the tower top (`after/z-west-plank.png`). Only 32 px wide: a longer one stood in grate A's shaft and `preta-shafts` failed. The pole that stood under it is removed (the plank read as a T post on it; moved right it closed the shaft). |

## Requests from other fixers, answered this round

- ENGINE-SHELL, style-hub P5 (sky more saturated than the play wall): sky band 3 is mist_silver 0 instead of night_indigo 3.
- ENGINE-SHELL, `src/engine/art/preview.js`: `PREVIEW_LIGHT.emissive` 2.2 -> 1.0.
- ENGINE-SHELL, "fold the light rig into the rooms": not done; the rig is still applied by `play.js`, so folding now would
  apply every tweak twice. Room values were kept at their pre-rig bases; details in `docs/contract-requests.md`.

## Gates (after the last edit)

- `node tools/check.mjs`: see `out/review-r4/fix-environments/check-final.log` (16 check files; the baseline before the
  first edit was 14 of 14).
- New: `tools/checks/envframe.mjs` (`env-reserved`, `env-flat-walk`), each with controls that fail.
- Changed: `hub.mjs` reads the flame position from `nicheFlame()` (the niche cell changed size) and gains `hub-flat-walk`;
  `preta.mjs`'s pit control removes the platforms over the pit as well as the floor (the hanging plank had made the
  floor-only pit crossable).
- `tools/determinism.mjs` on `scene=hub` and `room=lantern_street`: in the same log.

## Not verified

- No critic, blind or fresh-player pass has seen any of this.
- Kaal and Tsel were looked at on a sheet (`after/sprites.png`) and at 4x in the court frame; Kaal's head still reads boxy.
- The hanging plank and the stair's treads were not jumped on by hand or by a bot: reachability is `validateRoom`'s word.
  Walking THROUGH the stair is gated (`env-flat-walk`).
- `hx900`: mid-walk the hanging half of the broken pier still passes over the moon and the Wheel's hub (the hero band is clear).
