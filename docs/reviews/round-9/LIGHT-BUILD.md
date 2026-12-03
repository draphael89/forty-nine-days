# Round 9: the first cut of "let light make the picture", on the Hungry Lanterns

2026-12-02, after `ART.md`. This is change 1 from that report, built for the eight Lantern-realm rooms only. Every
look setting was decided by blind comparison of the same frame, then put through the gates. The judges' answers and
the keys are in `out/r9b/judge/` (gitignored).

![before and after](img/build/lantern-rooms-before-after.png)
*Five frames of four rooms. Left: before. Right: what ships now.*

![the other four rooms](img/build/other-four-rooms-after.png)
*The four rooms that were not separately judged, after.*

## What shipped

1. **The grate shafts are soft beams.** In the air, and where they land, the sun is read through a 25 px average across
   the beam, so a grate's bars no longer cut the light into stripes. The beam is drawn smooth and the palette snap
   dithers it. The landing is one patch. All eight Lantern rooms. High confidence.
2. **Warm emitter light** (added in the paint pass, below). Every warm glow lights the paint beside it. All eight
   Lantern rooms. Low to medium confidence.

The audit listed four parts under change 1:

| Part | Outcome |
|---|---|
| Soft shaft and landing | **Shipped.** Both judges, 5 of 5 frames. |
| Emitters light their neighbours | **Shipped in the paint pass, warm glow only.** The first form (with a 1.5x light multiplier) split the judges and failed two gates. |
| Lantern paint de-lit, far planes darker | **Not done.** Blocked for the stone, other materials untested; see "The paint pass". |
| Hero freed from the light clamp | **Not shipped.** Not visible at this size in a blind pair; the hero-ink gate also forbids it. It belongs with the hero repaint (change 2). |

## Verdicts

Same frame both sides, both left/right orders, pairs under random names; a result counts only when both orders agree.
"Flip" means the judge chose the same side whichever picture was on it. The Claude judges did that on identical control
pairs too (at 55 to 70 %), so a Claude flip means "no visible difference", not a vote.

| Change (against) | Frames | Claude judge | Gemini judge | Decision |
|---|---|---|---|---|
| **Soft shaft, final values** (striped shaft) | 5 | **5 of 5**, 55 to 75 % | **5 of 5**, 85 to 92 % | Shipped. High confidence. |
| Warm pools: `glowLit 2` + `lightK 1.5` (soft shaft alone) | 5 | flip in 4; **against** in Mother's Larder, 65 % | **for**, 5 of 5, 90 to 94 % | Not shipped: no agreement, and two gate failures. |
| Emitter light alone, `glowLit 2` (baseline) | 5 | flip in 3, "same" in 1, weak yes in 1 | not sent | Not enough alone. |
| Pools by `falloff 1`, `lightK 1.8`, `ambientK 0.75` (baseline) | 3 | flip in 3; notes ring artefacts on the floor and crushed stall interiors | not sent | Dropped. |
| Far planes dimmed by fog (baseline) | 3 | flip in 3; notes dither speckle in the far haze | not sent | Dropped. The far planes are painted on exact palette steps; fog knocks them off. |
| Hero light clamp off, `heroHi 0` (baseline) | 3 | flip in 3 | not sent | Dropped. |
| Beam strength 0.85 / 1.6 against 1.3 / 3.0 (inside an earlier five-setting look) | 2 | split, 60 to 70 % | calmer, 85 to 90 % | Calmer. |
| First soft shaft, 0.85 / 1.3 (striped shaft) | 5 | 5 of 5, 70 to 85 % | 2 of 5; **against** in 3 rooms, 75 to 85 % | Rejected; see below. |
| An earlier five-setting look in whole (baseline) | 5 | 5 of 5, 75 to 85 % | 5 of 5, 80 to 95 % | Not shipped as a whole: three of its five settings had no verdict of their own. |

## What the second judge caught

The first soft shaft won every room with the Claude judge and lost three rooms with the Gemini judge, for two reasons
it named and I confirmed:

![edge bug](img/build/edge-bug.png)

- **A pale bar of light down the room's right edge.** The occluder map's outermost columns are open to the sky outside
  the room's shell, and the wide average smeared that sliver into a 12 px band. Fixed: the soft shaft fades out over
  the map's last 28 px, in the air and on receivers.
- **Bleached props where the beam lands.** At 0.85 / 1.3 the fountain and the Larder's pots went to white; the
  reserved-colour gate then found 4 px of `#ffffff` in Incense Garden. Fixed by the calmer strength, 0.7 / 0.9.

After both fixes the same judge chose the soft shaft in all five frames.

A gate now stands where the judge stood: `env-shaft-rim` in `tools/checks/envframe.mjs` reads the shaft-only view and
fails if any shaft light sits in the outer 8 columns of Incense Garden or Mother's Larder (control: the same measure on
the beam's own columns must find light). On its first run it failed: a 1 px line of the old bar was still there at
value 2 of 255. The fade now runs over the map's last 40 px. Because of that last fix the shipped frames differ from
the judged ones by 87 to 283 pixels in three of the five frames, all in screen columns 628 to 635; the other two are
byte-identical.

## What the gates caught

![warm pools](img/build/not-adopted.png)
*Top: Lantern Street with the soft shaft alone (shipped) and with warm pools added (not shipped). Bottom: the same in
Mother's Larder, where one judge said the brighter core washes the hero.*

With warm pools switched on in seven rooms, `node tools/check.mjs` failed twice:

- `run-reserved`: the reward orbs take the 1.5x light too. The wind orb in Ash Stair reached 621 px of `#ffffff`
  and the water orb in Mirage Fountain Court put 99 px into the reserved soul-cyan band (LOCK 3.5, 3.2).
- `hero-ink`: the emitter light is added after the hero's clamp, so the cloak's median rose from the ink steps to
  luma 40 (LOCK 6.4).

With the judges split as well, warm pools came out. The hero is now excluded from the emitter-light term, so the
setting is safe to try again; the orbs need their own answer (a light multiplier that skips them, or dimmer orbs)
before `lightK` can go above 1.

## Against the audit's own target

`targets.md`, target A, on Lantern Street west (same moment, HUD off):

| | corr(albedo, final) | mean luma change from light | luma p5 / p50 / p95 |
|---|---|---|---|
| Before | 0.824 | 10.0 | 12 / 44 / 103 |
| After | 0.770 | 12.3 | 12 / 44 / 116 |
| Target | 0.75 or less | 25 or more | |
| The fal paint-over (t1) | 0.630 | 18.4 | 11 / 38 / 103 |

**Missed.** The beam is fixed; the frame is still mostly its paint. Closing the rest needs what the audit said it
would: the Lantern painters de-lit (painted halos and pre-lit faces removed, far planes a step darker in paint) and
form normals on the big props. Those are paint passes, not settings.

## What is in the code

- `src/engine/render/look.js`: three settings, all off by default: `shaftSoft` and `glowLit` (used by the Lantern
  rooms) and `lightK` (used by no room; it carries what round 9 found).
- `src/engine/render/shaders.js`: `sunVisSoft` and `sunLandSoft` (the wide averages), the rim fade, the emitter-light
  term in the composite (warm glow only; skipped on bright pixels and on the hero), `u_lightK` in the light pass.
- `src/engine/render/renderer.js`: the uniforms.
- `src/game/rooms/preta/grid.js`: `PRETA_SHAFT` and `PRETA_WARM`, each with its verdict beside it, spread into each
  room's `env.look`.
- `src/game/scenes/light_rig.js`: the three round-4 `barSoft: 0.6` corrections are gone (the rooms set it themselves
  now; the rig may only shrink).

Every other room renders as before: Foundry Floor is byte-identical to its capture from before the build, and Lantern
Street with the old values in the URL is byte-identical to its old frame. To see the old look, add
`shaftsoft=0&shaftbands=3&landbands=3&barsoft=0.6&shaftk=0.35&landk=0.9&shaftnoise=0.4&glowlit=0` to the URL in Lantern Street,
Ash Stair and Incense Garden, and the same with `barsoft=0` in the other five rooms (they never had the round-4
correction).

## Motion, cost and a real GPU

- **Shimmer.** Pixels that change from one tick to the next in the play area above the walkway, Lantern Street, 64
  ticks standing and 48 panning with the camera's own motion taken out: median 1.55 % standing and 9.2 % panning with
  the new beam, 1.55 % and 9.6 % with the old one. The smooth beam does not crawl more than the banded one did.
- **Frame cost.** `tools/perf.mjs --gpu metal`, 10 s of walking and attacking in Lantern Street: 60 fps and no
  dropped time with the new look and with the old.
- **Metal against SwiftShader.** One capture of the shipped Lantern Street frame on Metal differs from the software
  one in 785 of 230,400 pixels (0.34 %).
- **Gates.** `node tools/check.mjs`: all 27 files. In this worktree that needed the 38 full-size sheets in
  `refs/locked/` linked in from the main checkout (they are gitignored, and three check files read them); the links
  are untracked and I left them in place.

## Known costs, and what was not checked

- The soft beam veils what is behind it: both judges noted the pagoda inside the beam going pale and the background
  skull pillar losing contrast.
- Mirage Fountain Court, Bone Market, the Light Shrine and the Mask Hall were looked at, not judged.
- Judged frames are SwiftShader stills. Motion was measured, not watched; no person has seen it move.
- The hub, the other realms and the other bosses are untouched.

## The paint pass that followed

(`ART.md`, `targets.md` and the audit's other files that this note points at are still uncommitted.)

Asked for: take the baked light out of the Lantern paint and set the far planes darker. **Neither shipped.** What was
tried instead was three settings, one finding, and one of the three adopted. Kits and keys: `out/r9c/judge/`.

![emitter light](img/paint/emitter-light.png)
*Without (left) and with (right) warm emitter light, the change that shipped.*

| Change (against the shipped soft shaft) | Claude judge | Gemini judge | Decision |
|---|---|---|---|
| Warm emitter light, `glowLit 2` | chose it in 2 of 5 (55 to 65 %), no visible difference in 3 | chose it in 4 (70 to 90 %), no consistent difference in 1 | **Shipped.** Neither chose the old frame anywhere. |
| The realm's own warm lights x1.5 | chose it in 3 (55 to 75 %), 2 no difference | against in 2, 88 to 95 %: rings on the stone; sided with position in 3 | Rejected. |
| Far haze base one step down | no visible difference in 5 | "same" in 5 | Rejected. See below. |
| All three | chose it in 3, 2 no difference | chose it in 3, against in 2 (75, 65 %): rings | Not as a whole. |
| Emitter light + darker haze | not sent | chose it in 4 (74 to 90 %), against in 1 | The haze half is invisible, so only the light shipped. |

How much to trust it: the Gemini judge never had an identical-pair control, and in the stronger-lights kit it followed
the side in three frames at 76 to 94 %. Two Gemini calls on larger kits timed out and were re-sent in smaller ones. The
Claude judge sided with position on its identical pairs, so its flips are read as "no difference".

The adopted setting was narrowed first: only the warm share of a glow lights anything. Without that, reward orbs pushed
stone to `#ffffff` and into the reserved soul-cyan (`run-reserved` failed).

Checks on it: the tree draws the judged frames byte for byte; enemy and hero outline contrast (the round-9 oracle's
measure, `contrast.py`, one frame per room at tick 80) is unchanged to within 0.008; pixels changing per tick while
standing rise from a median 1.55 % to 1.74 %, probably because the lanterns swing (not tested); panning is unchanged. The same measure shows
the soft shaft had already raised the needle-neck's outline separation in Lantern Street from 0.13 (17 % lost) to 0.185
(11 % lost) at that frame.

Three more, after the commit:

- **Rings on stone.** 3x crops of Ash Stair stone beside the lanterns, with and without the emitter light, show the same
  contours: it neither adds rings there nor removes them. Its visible changes are on wood, shelves and the lamps' near
  surrounds.
- **Mother's Larder.** At the judged position, in front of the belly, hero outline separation is 0.233 both ways (7 %
  lost without, 8 % with), so the room keeps it.
- **Wrath magenta (LOCK 3.4).** The warm test would let part of a magenta glow through, and the colour gates count only
  cyan and white. Measured on the five judged frames and a bone broker's wind-up: of the 3,805 to 26,933 pixels the
  setting changes per frame, none changes into the magenta hue.

One more reason for low confidence: on the Incense Garden pair, where the two frames have the same shaft, the Gemini
judge faulted one side for "diagonal pinstripes".

### The finding: the palette cannot carry warm light on cool stone

![rings](img/paint/rings.png)
*Ash Stair, one stone block at 3x. Left: the lit colour before the snap, a smooth warm falloff. Right: what is drawn.
Bottom row: the same with every light 1.5x.*

The rings are made by the snap, at today's light levels too. Lit stone wants colours such as `#3d453b` and `#494d3f`
(a warm grey). The Lantern palette has no step there, so the first is drawn teal (`#374a4c`) and the second brown
(`#5e4b31`), with a hard contour between. A mean-error number does not see it (0.020 OKLab on that block), which is why
the audit wrongly cleared the snap.

This is why de-lighting the **stone** is blocked. Taking its painted warmth out would hand the warmth to the light
path, and the light path draws it as rings. I have shown this for stone only. Wood, cloth and bone were not tested, and
the wood ramp was built to take lantern colour, so a de-lit pass on the stalls may well work. The pre-lit steps in the paint exist to avoid exactly that. Two or three
warm-grey steps between the smoke teals and the lamplit browns in the preta ramps would be the prerequisite. That is a
`DESIGN_LOCK.json` change and David's decision.

### Darker far planes

Not achievable as a setting. The haze is clamped at teal step 3 (`far.js`), so lowering its base changed little that
either judge could see. Behind it the far plane's body is teal 2 and the mid plane already uses teal 0 to 2, the floor
of the ramp. One step down for everything would paint the mid plane nearly one tone. It needs a darker teal step (again
`DESIGN_LOCK.json`) or a repaint that accepts less shading in the mid plane.

### A branch that overlaps this work

`claude/forty-nine-days-review-9b2ce0` (commit `97584cc`, local only on 2026-12-02: not pushed, no pull request)
repaints the strip of Lantern backdrop behind the actors unlit, puts out the lamps in it, and tunes its beam landing
against the old striped shaft. It edits four room files and `envframe.mjs` that this branch also edits. Whichever lands
second needs a merge, and its frames judged again. No more Lantern painting should happen until that order is decided.
