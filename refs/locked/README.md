# Locked reference library (R2b)

There are 38 locked reference sheets. Every pixel in the game is painted in code. These images are
**references only**: painters, riggers and critics copy their silhouette, proportion, value structure,
light placement and material reads. Nothing at runtime loads them.

`_contact.png` shows every sheet as a labelled thumbnail.

## Rules

1. **Locked files are never edited.** This covers `<id>.png`, `<id>_game.png`, `<id>.crops.*` and
   `INDEX.md` rows that are already written.
   - To fix a problem, paint around it and write the correction in your own change notes.
   - A replacement image is a new lock: a new file, a new INDEX row, and a CHANGELOG entry that names the
     superseded file.
   - Only two files here are derived and may be regenerated from INDEX.md: `_contact.png` and this
     README.
2. **Authority, in order:**
   1. `main-ref/LOCK.md` STYLE RULES and `docs/design/DESIGN_LOCK.json`, which win on numbers and hexes.
   2. `docs/design/WORLD_BIBLE.md`, which wins on content and the respect rules in §13.
   3. These sheets.

   Where a sheet disagrees with any of the above, the sheet is wrong. Its known deviations are listed in
   INDEX.md and summarised below.
3. **Hexes come from DESIGN_LOCK `palettes.*`, never from a sheet** (LOCK 3.6). See "Palette check".
4. **Scale comes from DESIGN_LOCK `units` and LOCK §6, never from a sheet.**
   - The hero is 32 px tall in game.
   - In every mood shot the hero is drawn too big, at about 41-60 px. Ignore that size.

## Files per sheet

| file | what it is | use it for |
|---|---|---|
| `<id>.png` | 2K source as generated (S5 is mirrored horizontally) | form, material, light placement, detail density |
| `<id>_game.png` | the source pixelized to the game grid: mood shots at 640x360; element sheets scaled so a named anchor is its game size (scale is in the INDEX "file" column) | 1:1 side-by-side against a capture (`tools/side-by-side.mjs`), and pixel counts per feature |
| `<id>.crops.txt` | `find-crops.mjs` output: one `refRect: [x,y,w,h]` per item in **source** pixels, plus a hand-written map at the end saying which crop is which item (and which crops are shadows or extras) | crop rectangle for a painter's side-by-side; divide by the source/game ratio for game pixels |
| `<id>.crops.png` | annotated source with numbered boxes | finding the crop number |
| `*_game.palette.json` (S6, S7) | palette of the 32-colour snap | diagnostics only, not a palette source |

**Crop caveats**
- Boxes overlap or touch in S4b (1/2, 6/7) and S4d (1/2, 8+9 are one sickle pair). Crop those by mask, not by rectangle.
- In S3-preta, S3-naraka-hot and S3-hub some numbered crops are floor shadows. The map says which.

**Game-grid caveats**
- pixelize has no reserved-ramp pinning (LOCK 3.6). For the S1 mood-A shots the soul-cyan cells were copied
  back by hand, along with a few teal god-ray cells.
- S1-breaking-floor needed 64 colours to keep its cyan.
- S1-terrace-garden has no soul-cyan at any colour count, because its scarf is a dull teal.

## Which sheet for which piece

| piece being painted | primary sheet | supporting |
|---|---|---|
| Hero body, hood, mask, scarf, pole (turnaround, proportions) | S4a | ALT_1 hero kit (LOCK "Role of ALT_1") |
| Hero poses: jump, fall, dash, pole attack, plunge, hurt, idle, stillness, death | S4b (pose map at the end of the crops file) | S4a for identity |
| Hero run cycle | S4c (paint the opposite-leg phases; the two contacts are near-copies) | S4b frames 1-2 are weaker, so do not use them |
| Masks and implements (pole ferrule, sickles, millstone) | S4d (the S4d #7 ferrule is the canonical pole tip; every other sheet shows a grey cap) | — |
| Hub NPCs: Yid, Bo, Tsel, Kaal, Wen | S5 (mirrored; order is Yid, Bo, Tsel, Kaal, Wen) | WORLD_BIBLE §4 for relative sizes; the sheet compresses them |
| Hub tiles: floor, wall, walkway, water edge, lamp niche | S2-hub | S1-ford-shore, S1-ford-wheelcourt |
| Hub props: forge, anvil, rack, pennants, lamps, boat | S3-hub (prop sizes in the crops map, not the sheet) | S1-ford-wheelcourt |
| Hub composition and lighting (Ford of Lamps, Wheel Court) | S1-ford-shore, S1-ford-wheelcourt | S9b (Wheel, moon, spoke shadow on the water) |
| Preta tiles (soot floor, skull wall, lamp niche) | S2-preta | S1-preta-lanternstreet |
| Preta props (stall, lantern, censer, table pair) | S3-preta | S1-preta-lanternstreet |
| Preta rooms | S1-preta-lanternstreet, S1-preta-miragefountain | PIXELGAME.jpg (the master is realm I) |
| Naraka hot: tiles, props, rooms | S2-naraka-iron, S3-naraka-hot, S1-foundry-floor | — |
| Naraka cold: tiles, props, rooms (S1-breaking-floor is the Day-24 hot-to-cold transition) | S2-naraka-ice, S3-naraka-cold, S1-breaking-floor, S1-ice-plain | — |
| Deva (Gilded Wilt): tiles; props (statue head whole/cracked, silk canopy, edge-on lotus, lotus planter, floating island, garland chain, nectar table); rooms | S2-deva, S3-deva, S1-terrace-garden, S1-gate-of-dusk, S1-throne (Throne of Sweet Sleep arena) | — |
| Hub of the Wheel (Day 49 Knot arena): rebirth door dull/bright, rim-and-spoke section, rim lamp, alcove diorama unlit/lit, stone fingers on rim; the room | S3-wheel (paint spokes as part of the full Wheel, rule 6.7), S1-hub-of-the-wheel | S9b |
| Preta enemies: needle-neck preta, lantern moth, bone broker (idle / wind-up / attack rows) | S6-preta | — |
| Naraka enemies: ox-skull warden, linewright, lotus penitent | S6-naraka | — |
| Deva enemies: gilded sentinel, halo singer, garland swarm | S6-deva | — |
| Boss: Hungry Mother | S7-mother (paint the belly as S7-mother-c2's coal furnace, see deviations), S1-mothers-larder for her room | — |
| Boss: Coil | S7-coil (mirror to face left) | — |
| Boss: Moha | S7-moha (mirror; repaint the throne and crown as deva-palace forms) | S1-terrace-garden face |
| Boss: Knot | S7-knot | — |
| VFX: dash, rings, sparks, Wrath, status markers, doors, heart-light, motes, dissolve, clear-light | S8 (effect map at the end of the crops file) | — |
| HUD: HP ring, Ember pips, mask slots, Joss, day counter, meters, boon frames, dialogue | S9a (element map at the end of the crops file; all lettering is placeholder) | — |
| Title screen | S9b | — |

## Known deviations painters must correct (summary; full per-sheet list in INDEX.md)

**Breaks that apply to the whole library**
- **Hero size.** Every mood shot draws the hero at 41-60 px. Paint the hero at 32 px.
- **Floors (5.1).** Most S1 floors show a top face of about 6-13 px; S1-throne and S1-hub-of-the-wheel are the
  edge-on exceptions. Paint floors edge-on, with a top of 1-2 px at most.
  - Oval pools and basins appear in S1-ford-shore and S1-breaking-floor, and S8's double-jump ring is drawn
    the same way. Paint them all edge-on.
- **Mask eyes.** These show dark sockets in most S1 locks. Paint cyan slits, as S1-foundry-floor and S4a
  show.
- **Pole tip.** The pole ends in a grey cap everywhere except S4d #7. Paint an iron-shod tip.
- **Outlines (2.2).** Every element sheet draws a 1 px dark edge. Environment art gets no outline.
- **Backgrounds.** Element-sheet backgrounds measure about #c2-#cd, not #d4d4d4. find-crops already handled
  this.
- **Prop scale.** Prop sizes within a sheet are inconsistent.
  - The S3-hub lamp is about 27 px where 8 px was asked.
  - The S3-preta lantern and censer are about 2x size.
  - Use the target sizes in each crops map.

**Rule 6.6 and 6.7 repaints**
- **S1-gate-of-dusk.** The gate is a European baroque arch. Repaint it as a deva-palace gate with an
  upswept East-Asian roof.
- **S7-moha.** The throne, crown and ermine are European.
- **S6-deva.** The sentinel's body is in 3/4 view.
- **S2-deva.** Classical balusters were replaced with a vedika railing in the locked regen. Keep it.
- **S3-wheel.** The spoke section reads as a cart wheel.
- The unlocked gate regens (r1 and r2) drew a torii-like gate. Check that against WORLD_BIBLE §13 before
  anyone reuses them.

**Light-language repaints**
- **S1-throne.** The throne has no cast shadow. Ignore the dark stepped block to the left of the dais, and
  paint the shadow across the floor.
- **S1-foundry-floor.** The beam is a flat wedge.
- **S3-hub and S3-wheel.** The lamp halos are discs (4.1).
- **S1-gate-of-dusk.** The sun rays do not land on the floor (4.4).

**Colour-rule repaints**
- **S7-knot.** The combs and wattle are magenta (3.4). Repaint them vermilion.
- **S7-mother.** The belly is a smooth gradient. Paint a coal-banked furnace.
- **S7-coil and S7-moha.** Both face right. Mirror them.

## Open rulings (not resolved here)

- **Scarf hex.** LOCK 3.2 says the scarf and eye slits are `#7ff6ff`, but every sheet paints the scarf
  `#2fd3e0`, and the plan template conflicts with LOCK.
- **Spoke count.** LOCK 6.7 says the hub Wheel has 8 spokes. WORLD_BIBLE §7 (the Knot's "Spoke Slam")
  says 12.
- **Ordinary enemy size.** DESIGN_LOCK `enemies.*.size_px` puts it at 0.5-1.75x the hero. LOCK 6.2 says
  1.5-2.5x. The S6 game grids follow DESIGN_LOCK.
- **Tooling.** pixelize needs a `--pin` option for the reserved ramps (LOCK 3.6).

## Palette check (R2b librarian, 2026-12-01)

**How it was measured**
- Each locked source was snapped to 32 colours with
  `tools/pixelize.py <id>.png --size <its _game size> --colors 32`. The outputs went to scratch, not to
  this folder.
- For element sheets, clusters within OKLab 0.05 of the border colour were removed as background.
- The colours covering 85% of the remaining pixels count as "dominant".
- Each dominant colour was measured, by OKLab distance and weighted by pixel share, against:
  - **ramp**: the nearest point on the sheet's realm ramps in DESIGN_LOCK (the polyline through the steps),
    plus hero for S1, ui for S6 and S7, and hub+wheel for the hub;
  - **snap**: the nearest single ramp step;
  - **master**: the nearest of the 48 colours in `PIXELGAME_640.palette.json`.
- **Calibration.** The master itself scores ramp 0.028 against the preta ramps. A sheet at or above that,
  or with snap at or above 0.04, is flagged as drifting.
- The ramp and master columns are weighted over the dominant 85%. The snap column is weighted over all
  non-background colours.

| sheet | ramp | snap | master | flag |
|---|---|---|---|---|
| S1-gate-of-dusk | 0.045 | 0.053 | 0.066 | **drift**: pink-lilac haze (#ddb1c3, #d09fb3, #976680, h 330-355°, C 0.06-0.07) between marble_ivory and dusk_rose; 12% pure #000000 |
| S1-terrace-garden | 0.031 | 0.040 | 0.072 | **drift**: lilac-grey haze #c3a7bd / #d6b6c2 off marble_ivory |
| S1-breaking-floor | 0.029 | 0.042 | 0.068 | **drift**: 11% pure #000000 below abyss_ink step 0; icy #aebff8 |
| S1-throne | 0.026 | 0.039 | 0.075 | just under both lines: lilac-pink sky #cca0cf / #d9a8c8 / #e5b2c3 |
| S6-deva | 0.028 | 0.043 | 0.044 | **drift** (both tests): gold and rose mostly fit, with a maroon cord #6f4648 off the ramps |
| S2-deva | 0.019 | 0.043 | 0.055 | **drift** (snap test only): bright marble falls between ramp steps (brighter and flatter than the master, as logged) |
| S1-ice-plain | 0.026 | 0.036 | 0.072 | ok on ramps; warm flesh-pink sinners (#cc9390) have no naraka ramp; use bloodlotus_coral |
| S1-mothers-larder, S1-preta-miragefountain, S1-preta-lanternstreet | 0.017-0.023 | ≈0.03 | 0.011-0.013 | ok; only pure #000000 (4-14%) sits off the soot ramp |
| all other 28 sheets | 0.005-0.023 | 0.020-0.035 | — | ok |

**Reading the table**
- The "master" column is large for naraka-ice and deva sheets **by design**. The master shows realm I (the
  preta), so its palette describes that realm only.
- **Reserved hues.** This was measured per pixel on each locked `_game.png` (the 32-64-colour game grids, not the 32-colour snap), because a
  32-colour snap is too coarse to see a scarf.
  - Soul-cyan band (within 35° of the hue at C > 0.06):
    - every S1 mood shot holds 0.02-0.15%, about the size of the hero's scarf and heart alone;
    - S9b holds 0.5% (its cursor, the hero, and the stray heart pickup the critic logged);
    - S2, S3, S5 and S6-S7 hold 0%;
    - the hero sheets (S4a, S4b, S4c) and S8 and S9a hold 1.2-2.3%.
  - A share test cannot tell the hero's cyan from a stray teal cell. The teal god-ray cells the critics logged
    in Lantern Street and Mother's Larder are low-chroma, so they mostly fall outside this band. Check them by
    eye, not by this number.
  - Magenta band (C > 0.16) is 0.1-0.5% on S6, S7 and S8, which is the wind-ups and Wrath effects. S7-knot
    is highest at 0.47%, because of its combs, a known repaint. Every other sheet holds 0%.
- **Saturation (3.1).** Rule 3.1 is a screen rule, so only full-frame shots count. Measured on the snap
  palettes, these mood shots have more than 10% of pixels above HSV saturation 0.6:
  - S1-foundry-floor 21%
  - S1-ice-plain 20%
  - S1-preta-lanternstreet 18%
  - S1-ford-shore 14%
  - S9b 14.5%
  - S1-ford-wheelcourt 12%

  The master itself measures 18% by the same method, which counts dark coloured shadows as saturated. Treat
  the numbers as relative. Element sheets run higher (S7-coil 38%, S7-knot 37%, S4a 34%), but 3.1 does not apply to them.

**Verdict: painters trust DESIGN_LOCK ramps for every hex, and the sheets for value and placement only.**
- LOCK 3.6 states this outright: realm palettes come from DESIGN_LOCK `palettes.*`, and
  `PIXELGAME_640.palette.json` describes the reference only. That palette lost the saturated cyan and
  carries a non-canon cyan belly.
- In practice, read a sheet for *which ramp and which step* a surface uses. Then take the hex from
  DESIGN_LOCK.
- **No pure black.** Sheets use #000000 for their deepest shadows. In game, the darkest value is step 0 of
  the realm ramp (`soot`, `abyss_ink`, `night_indigo`) or `hero_ink` #0d0b14.
- **Deva sheets.** The pink-lilac haze in the sky and background is the generator's, not canon. Paint
  haze from `dusk_rose` and `wilt_lilac` mixed toward `marble_ivory` through the fog step of the renderer's
  realm grade, not as a new hex.
- **Hero.** Use `hero.*`: scarf and slits `#7ff6ff` per LOCK 3.2, pending the scarf ruling above, and the
  heart `#2fd3e0`. None of the sheet scarves is canon.
