# Review kit (R4, owner TOOLS)

Two commands for critics. Both write to `out/review/` (gitignored). Run them from `samsara/`.
Numbers are evidence for what you then LOOK at. They are not a verdict: a frame can match every
number and still look like programmer art.

## 1. compare.mjs: a capture against a reference

```sh
node tools/review/compare.mjs --a out/captures/hub-end-final.png --b refs/locked/S1-hub-of-the-wheel_game.png --name hub
node tools/review/compare.mjs --a out/captures/hub-end-final.png --b main-ref/PIXELGAME_640.png --hud-a samsara
node tools/review/compare.mjs --a main-ref/PIXELGAME_640.png --b main-ref/quality-bar/emberwick_craneyard.png --hud-b emberwick
node tools/review/compare.mjs --a out/captures/room-end-final.png          # one frame only
```

Take the capture with `nohud=1` (`node tools/capture.mjs --query "scene=hub&nohud=1&save=0"`), or mask
the HUD: a HUD is bright and sits in a corner, so it moves the brightest cell, the corner numbers and p95.

**Inputs.** Both sides end up at 640x360:

| Input | What happens |
|---|---|
| 640x360 PNG | used as is |
| exact 2x or 3x nearest upscale (a `--scale 2` capture, the Emberwick quality-bar PNGs) | every k-th pixel is taken (`decimate xk`) |
| anything else (other sizes, JPG, a painted reference) | `tools/pixelize.py --colors 0` into the output folder first |

Use the locked `*_game.png` references in `refs/locked/` where they exist: they are already on the grid.

**Flags.** `--name`, `--out`, `--label GAME,REF`, `--mask-a` / `--mask-b` (`x,y,w,h;x,y,w,h` in 640x360 px),
`--hud-a` / `--hud-b` (`emberwick`, `samsara`: preset HUD rectangles), `--split` (each panel as its own PNG,
for zooming), `--json` (print the numbers as JSON), `--quiet`.

**Output.** `<name>-board.png`, `<name>.json`, and a table on the console. The board, top to bottom:

1. the two frames (masks hatched in purple);
2. **value bands** per pixel: ink < 16, dark < 36, mid < 68, light < 116, bright. Yellow box = the brightest
   40 px cell. Pink cross = centroid of the brightest 5 % of pixels. Blue boxes = the four corner samples;
3. **8 px block structure** (the notan). Orange outline = the largest connected mass of one band. Blue
   stipple = dark pixels connected to the frame border (the foreground frame);
4. signed luma difference A − B (orange = A brighter, blue = A darker), then luma histograms (A amber
   columns, B cyan line, band edges dotted) and both palettes sorted by lightness;
5. the numbers.

### What each number means

All luma is Rec.601 on sRGB bytes, 0..255. This is the formula behind every luma number in `docs/reviews/`
(it reproduces render.md's table: craneyard 33 / 62 / 148, glowgarden 3 / 20 / 78, the R3 hub placeholder p95 42).

| Number | Definition | What it is for |
|---|---|---|
| `luma.p5 / p50 / p95` | percentiles over unmasked pixels | key: is there a highlight structure at all? Emberwick's darkest room has p95 78 |
| `bands_pct` | share of pixels in each of the five fixed bands | value design: a frame with nothing in `light` or `bright` is flat |
| `filled_pct` | share of 8x8 blocks whose luma spread is 3 levels or more | how much of the frame carries any drawing (flat fills are empty) |
| `largest_mass` | largest 4-connected region of ONE band in the 8 px block map, as % of the frame, with its band and bounding rect | "one wall fills the frame": the R3 hub placeholder reads 68 % dark; PIXELGAME_640 reads 12 % |
| `brightest.cell` | the 40 px cell with the highest mean luma (cells more than half masked are skipped) | where the eye lands first |
| `brightest.centroid`, `spread_norm` | centroid of the top 5 % of pixels by luma; their mean distance from it, over the frame diagonal | one light pool (small spread) or scattered sparkle (large) |
| `corners.*`, `corners.ratio` | mean luma of four 20 % x 20 % corner boxes, of the centre 40 % x 40 % box, and corners / centre | framing: dark corners around a lighter middle give a ratio well under 1 |
| `foreground.ink_pct` | pixels under luma 14 that connect to the frame border through such pixels | near-black foreground framing (the master's teeth, pots and ropes: 13 %) |
| `foreground.rel_pct` | the same with the threshold at a quarter of this frame's p95 (never under 14) | a foreground that is the darkest mass without being black (Emberwick: 21 %) |
| `foreground.top_quarter_pct / bottom_quarter_pct` | share of the top and bottom quarter of the frame that is that foreground | where the framing sits |
| `texture.edge_pct` | pixels that differ from their right or lower neighbour | density of drawn detail |
| `texture.isolated_pct` | pixels that differ from all four neighbours | single-pixel noise and dither |
| `texture.checker_pct` | isolated pixels that match three or four of their diagonals | 50 % ordered dither |
| `texture.speckled_area_pct` | share of 8 px blocks where at least 1 pixel in 8 is isolated | dither or noise laid over a whole surface (R3 placeholder 44 %, Emberwick glowgarden 3 %) |
| `texture.compare` | `exact` when the frame has 256 colours or fewer (a snapped game frame: two close palette entries still count as different), else `oklab 0.04` | says which neighbour test was used |
| `colour.unique`, `snapped` | exact colour count; snapped = 256 or fewer | whether the frame is on a palette at all |
| `colour.mean_chroma`, `saturated_pct`, `neutral_pct`, `warm_pct_of_chromatic` | OKLab chroma; share past 0.1; share under 0.03; share of the chromatic pixels with hue between −30° and 115° | saturation budget and warm/cool balance |

Pair numbers (A against B):

| Number | Definition |
|---|---|
| `pixel.mean_dE`, `past_0_1_pct` | mean OKLab distance pixel by pixel, and the share past 0.1. Only meaningful when both frames show the same scene |
| `pixel.mean_luma_diff`, `mean_abs_luma_diff` | mean of A − B, and of its absolute value |
| `value_structure.corr_8px`, `corr_40px` | Pearson correlation of the two block-luma grids: 1 = the same value layout, 0 = unrelated, negative = inverted |
| `value_structure.same_band_pct` | share of 8 px blocks in the same band |
| `palette.a_to_b` | for every colour of A, weighted by its coverage, the OKLab distance to the nearest colour in B's palette: `mean`, `p90`, `far_pct` (share of A's frame whose colour has nothing within 0.05 in B), and the five colours that cost most. 0.02 is about the smallest step people notice; 0.1 is a clearly different shade |
| `palette.b_to_a` | the same from B to A: what the reference has that the capture lacks |
| `luma_gap` | A − B at p5, p50, p95 |

A frame's working palette is its exact colours when it has 256 or fewer, else its colours binned to 5 bits per
channel; entries under 0.02 % of the frame are dropped.

**Checked against known frames** (the demo runs, 2026-12-02):

| Frame | p5 / p50 / p95 | largest mass | foreground ink / rel | speckled area |
|---|---|---|---|---|
| `main-ref/PIXELGAME_640.png` | 0 / 38 / 104 | 12 % mid | 13 % / 22 % | 30 % (the pixelized master is noisy; LOCK.md says so) |
| `quality-bar/emberwick_craneyard.png` | 33 / 62 / 148 | 21 % light | 0 % / 21 % | 6 % |
| `quality-bar/emberwick_glowgarden.png` | 3 / 20 / 78 | 46 % dark | 11 % / 15 % | 3 % |
| `docs/reviews/round-3/lead-hub-placeholder.png` (HUD masked) | 8 / 22 / 42 | 68 % dark | 26 % / 26 % | 44 % |

The first two rows are the demo run (`out/review/demo-master-vs-craneyard-board.png`). The Emberwick PNG is an exact 2x
upscale, so it is decimated; `tools/pixelize.py --colors 0` on it gives the same 640x360 image, pixel for pixel.
Note the last row: the placeholder's 26 % "foreground" is not framing, it is the unlit floor and ceiling reaching the
border. Read `foreground` together with the block panel.

## 2. strip.mjs: one scripted action as a strip

```sh
node tools/review/strip.mjs --script "right:36" --pre "wait:30" --frames 12 --every 3 --name run
node tools/review/strip.mjs --script "tap:attack,wait:8,tap:attack,wait:8,tap:attack" --frames 16 --every 2 --name combo --cell 96x64
node tools/review/strip.mjs --script "right:20,jump:10,wait:30" --frames 16 --every 4 --name jump --world-y fixed
node tools/review/strip.mjs --from out/review/strips/run          # recompose saved frames (needs --keep-frames first)
```

It boots the game paused, runs `--pre` uncaptured, then runs `--script` tick by tick and captures the
`final` view every `--every` ticks until it has `--frames` frames. Frame 0 is the tick before the script starts.
The script grammar is the per-tick subset of `tools/capture.mjs`: `<action>:<ticks>`, `+<action>`, `-<action>`,
`wait:<ticks>`, `tap:<action>` (`goto:` and `eval:` only in `--pre`). Default query:
`scene=room&seed=7&nohud=1&save=0&mute=1`; `--entry` points it at a fixture page instead of `index.html`.

The strip has two blocks:

- **LOCKED ON SUBJECT.** One cell per frame, cropped round `info().player` (feet centre = `x+6, y+28`,
  change with `--feet`), each labelled `T<tick> <anim>:<frame>`. Read the poses here.
- **WORLD-FIXED.** One row per frame, time running down. Every row shows the same world x range: the camera
  is taken out, so anything fixed in the world lines up vertically and the subject moves by its true travel.
  Magenta rules mark every 16 world px (labelled every 64). **A planted foot that drifts against a rule from one
  row to the next is skating.** Rows follow the feet in y by default so a jump does not make every row a
  tall slab; `--world-y fixed` keeps y fixed too (use it to see a jump arc).

It prints the feet's x travel between captured frames, and writes `<name>-strip.png` and `<name>-meta.json`
(per frame: tick, camera, player). `--keep-frames` saves the raw frames for `--from`.

Flags: `--cell WxH` (64x64), `--scale` (3), `--below` (px shown under the feet, 8), `--grid` (16),
`--world-h` (48), `--view`, `--gpu swiftshader|metal`, `--no-world`.

## 3. Also useful

- `node tools/sheets.mjs --stats` prints, per painted piece: ramps used, the share on the top ramp, off-ramp
  share, **ramp hops** between neighbours (albedo and after the snap) and snapped speckle. A calm albedo
  whose snapped hop % jumps is the "grey / orange / blue checkerboard" fault.
- `node tools/side-by-side.mjs --ref sheet_game.png --rect x,y,w,h --piece piece.png --diff` stays the tool
  for one prop or tile against its crop.

## Checks

`node tools/checks/tools.mjs` checks every number above on synthetic frames, each with a control that must
fail (a flat frame for the corner test, a moved lamp for the brightest cell, the unmasked HUD, the camera
left in for the strip, and so on).

## 3. Blind A/B: one agent builds, another judges (R4-fix)

A blind A/B where the judge also built the pairs is not blind (round-4 blind-ab report: "the judge built the pairs
and knew the key"). `tools/review/blind-kit.mjs` makes the split mechanical:

```sh
node tools/review/blind-kit.mjs make --a ours.png --b ref.png --private out/ab/private --judge out/ab/judge
# hand a SECOND agent out/ab/judge (pair images + files.txt only) and one question; collect its answers
node tools/review/blind-kit.mjs score --private out/ab/private --answers answers.json
```

The orchestrator (or the builder) keeps `--private`; the judge never sees `key.json` or the source paths.
Treat a win as real only when both left/right orders agree.
