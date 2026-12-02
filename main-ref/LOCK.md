# Master reference lock (R2, 2026-12-01)

`main-ref/PIXELGAME.jpg` is now the visual source of truth for style, palette and lighting (D3, D8).
Every later reference sheet, motion clip, painter and critic works against it **and** against the
STYLE RULES at the bottom of this file. Where the image and a rule disagree, the rule wins: the
rules record what four judges found wrong in the image.

## Files

| File | What it is |
|---|---|
| `PIXELGAME.jpg` | Winner **LN**, original 3840×2160, JPEG q95 (re-encoded from PNG; maker metadata dropped) |
| `PIXELGAME_640.png` | `tools/pixelize.py --size 640x360 --colors 48` (kcent), the 1× comparison grid |
| `PIXELGAME_640.x3.png` | nearest-neighbour 3× preview |
| `PIXELGAME_640.palette.png/.json` | the 48 colours pixelize found (descriptive only, see rule 3.6) |
| `ALT_1.jpg` | Runner-up **HD**, original 2752×1536, JPEG q95: companion reference (see "Role of ALT_1") |

## Winner: LN

- **Candidate:** `candidates/ka1-gpt25.png` (prompt **KA1**, The Hungry Lanterns, preta night market in an ossuary).
- **Model:** `openai/gpt-image-2.5/flare/text-to-image`, quality high, image_size 3840×2160, PNG.
- **Seed:** none (this endpoint takes no seed; the ledger's `seed` is null). fal request id
  `01a23472-9380-71f2-baaa-3840d7069b4d`. Cost $0.1027.
- **Prompt (verbatim, from `candidates/ka1-gpt25.meta.json`):**

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. A cramped underground night market built into an ossuary. Foreground: near-black silhouettes of dripping stone teeth along the top edge and broken pots and hanging rope along the bottom edge, framing the shot. Midground play layer: wooden market stalls and one-way bone shelves, walls of skulls in niches each holding a tiny butter lamp, dozens of red paper lanterns hanging on sagging strings, thin one-pixel cables crossing the frame. Background: two hazy layers of tall skull stacks and market roofs dissolving into cool teal-grey incense smoke, each layer paler and less saturated. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, mid-dash slash with a long dark wooden ferry pole that leaves a short cyan arc. The enemy: an emaciated bone-pale hungry ghost with a huge translucent belly glowing with a coal inside and an impossibly thin long neck, lunging from the right with its mouth rimmed in hot magenta, about 1.2 times the hero's height. Lighting: warm vermilion lantern light from the left casting hard swinging shadows across the stalls, and cold blue-grey light shafts falling diagonally from a street grate in the ceiling at the right, with dust and incense smoke glowing inside the beams; cast shadows clearly readable on the floor and walls. Palette: soot browns #1b1513 #2b211d #3d2f28, bone ochre #8a7148 #b79e6c #e0cfa0, lantern vermilion #c0321a #f2662b #ffb070, incense teal-grey #2b3a3d #455a5b #9fb3ab. Low saturation everywhere except the lanterns, the hero's cyan and the ghost's belly. Dense, moody, handcrafted. No HUD, no UI, no text, no logo, no watermark.

Note that the model ignored "a coal inside" and painted the belly cyan-green. Rule 3.3 corrects this.

## Borda aggregate and per-judge ranks

Four blind judges: J1 pixel craft, J2 lighting, J3 theme and hero iconicity, J4 gameplay
buildability. Lenses J2 and J4 are inferred from their verdicts. Each cell shows rank and score;
DQ means disqualified.

| ID | Candidate | Borda | DQ | J1 | J2 | J3 | J4 |
|---|---|---|---|---|---|---|---|
| **LN** | ka1-gpt25 | **40.05** | 0 | 3 · 7 | 1 · 9 | 2 · 8 | 4 · 6.5 |
| **HD** | ka4-nb21 | **39.05** | 0 | 1 · 8 | 4 · 8 | 1 · 8.5 | 5 · 6 |
| PH | ka1-nb21 | 29.85 | 0 | 2 · 7.5 | 8 · 6.5 | 9 · 6.5 | 1 · 8 |
| FW | ka6-nb21 | 28.80 | 0 | 4 · 7 | 6 · 7.5 | 5 · 7.5 | 6 · 6 |
| UX | ka3-gpt25 | 27.75 | 0 | 5 · 6.5 | 7 · 7 | 7 · 7 | 3 · 7 |
| MD | ka4-gpt25 | 25.16 | 1 | 6 · 6 | 5 · 7.6 | 3 · 8 | DQ (not side view) |
| RE | ka5-gpt25 | 20.45 | 0 | 10 · 5 | 2 · 8.5 | 8 · 6.5 | 9 · 4.5 |
| JW | ka5-nb21 | 19.58 | 2 | DQ (frame) | 3 · 8.3 | 4 · 7.5 | DQ (frame) |
| XS | ka3-nb21 | 17.30 | 0 | 7 · 6 | 12 · 4.5 | 11 · 5 | 2 · 7.5 |
| HO | ka6-gpt25 | 12.70 | 1 | 11 · 4 | 9 · 6 | 6 · 7 | DQ (not side view) |
| GP | ka2-nb21 | 11.55 | 1 | 8 · 5.5 | 10 · 5 | DQ (UI strip) | 7 · 5 |
| LH | ka2-gpt25 | 11.10 | 0 | 9 · 5.5 | 11 · 5 | 10 · 5.5 | 8 · 5 |

### Why LN and not HD

The rule was to lock the top eligible candidate (LN) unless the runner-up is within 1.5 points
**and** the judges' own words give it clearly fewer flaws. HD is 1.0 behind, so the first
condition holds, but the second does not:

- **Head to head the judges split 2–2.** J1 and J3 put HD first. J2 and J4 put LN above HD.
- **HD's flaws, in the judges' words:**
  - three judges call it sparse and below Emberwick density;
  - the sky is a halftone dot screen;
  - the reflection is detached and offset (J1, J2, J3);
  - the enemy is a generic Western devil with magenta spent as an idle outline (J2, J3, J4);
  - the values are compressed into mid grey-blue (J2, J4);
  - J4 says the camera is not cleanly side-on and there is no floor edge, which conflicts with D1.
- **LN's flaws, in the judges' words:**
  - the hero is dark on dark at 640 (all four);
  - the belly is cyan, breaking the reserved hue (J2, J3, J4);
  - the enemy is about 3:1 to the hero;
  - the far plane is speckled and as sharp as the mid plane (J1, J2, J4);
  - the planks carry top-down stripes, and the foreground band is about 20% (J4).

The two lists are comparable in length. LN's flaws are local and fixable by rule. HD's thinness
and 3/4 floor are structural, and LN alone meets the Emberwick density and light-language bar
the brief names as the quality reference. **LN is locked.**

## Consensus strengths of the winner (keep these)

1. **Emberwick-level density and atmosphere** (J1, J2, J3, J4). It has four parallax planes,
   lantern catenaries on 1 px lines, candle-lit niche shelves, a light shaft, and a fogged skull
   pagoda in the far plane.
2. **Light language our engine can build** (J2). The lantern string is a row of real point lights
   whose warm falloff fades toward the centre. Cool god-rays fall from a ceiling grate, slat
   shadows cross the floor as hard bands (the polar shadow-map look), and every niche candle is
   an emitter with a halo. The scene is warm near and cool far.
3. **Near-black foreground frame**: stalactite teeth along the top and pots and rope along the
   bottom (J1, J2, J4).
4. **The most Samsaric world in the set** (J3). It is a preta market in an ossuary: skull-stacked
   pagodas, butter lamps in skull niches, red paper lanterns, and East Asian roofs in the haze.
5. **The best enemy silhouette in the set** (J1, J3). The preta reads at 1× with long limbs, a
   hunched skull, a gaping mouth and an emissive organ as its weak point.
6. **Side view on a continuous plank walkway** that runs the full width (J4).
7. **It survives the 640 step.** The lanterns snap to crisp palette rings and the rays stay
   readable as dithered shafts (J2).

## Flaws in the winner: do NOT copy these from PIXELGAME.jpg

Every later reference prompt, painter and critic corrects these:

1. **Hero value separation.** In the lower left of centre, the ink cloak merges with a dark brown
   floor shadow. Only the mask and heart survive at 640 (all four judges).
2. **Cyan belly.** The preta's belly glows cyan-green inside the soul-cyan exclusion. It must be an
   ember (as prompted) or pearl/sickly yellow-green (J2, J3, J4).
3. **Enemy scale.** The enemy is about 3× the hero. Rule 5.2 sets the range.
4. **Far-plane speckle.** The skull tower and market goods are AI per-pixel texture, as sharp as
   the play layer. The background must be softer than the foreground (J1, J2, J4).
5. **Foreground band too heavy.** The bottom band covers about 20%; the budget is 8–15% (J4).
6. **Floor perspective.** The planks are shaded with top-down perspective stripes, and the right
   stall roof is drawn at an angle (J4).
7. **Noisy stall cloth.** The left stall cloth is dithered orange without clean shading steps (J1).
8. **Light does not land.** The god-rays never form a lit patch on the floor or the ghoul, and the
   hero's heart-light does not lift the floor around it (J2).
9. **Saturated cyan missing from the palette.** At 48 colours the snapped palette keeps only one
   pale cyan (`#9ae0dd`, 808 px, shared by scarf and belly) and no saturated soul-cyan step
   (measured on `PIXELGAME_640.palette.json`).
10. **Brightest values taken from the hero.** The lanterns and the ghost's pale body out-value the
    hero (J3).

## Role of ALT_1 (HD)

Three judges asked for a hybrid independently (J1: "between HD's cleanliness and LN's density";
J2: "LN as the base, plus RE's forge falloff and HD's moonlit wheel shadow"; J3: "HD's
composition raised to LN's density"). The two references split as follows.

**`PIXELGAME.jpg` (LN) governs:**
- density;
- light language;
- parallax depth;
- foreground framing;
- realm I (the Hungry Lanterns).

**`ALT_1.jpg` (HD) is the companion reference for:**
- value architecture: big flat dark masses at the edges, one mid-value play plane, and the hero
  as the darkest silhouette carrying the brightest mask and cyan;
- the hero kit as drawn: pointed ink hood, bone mask with cyan slits, cyan scarf and heart;
- hub iconography for the Ford of Lamps: the broken 8-spoke Wheel with the moon behind it,
  mirror water, butter-lamp niches, prayer-flag pennants and the waterfall;
- the Wheel's spoke shadow thrown across the water as the hub's signature effect.

Do not copy HD's halftone sky, idle magenta outline, horned devil, 3/4 floor or offset reflection.

## STYLE RULES (binding on every later reference, painter and critic)

Numbers come from WORLD_BIBLE §8 and §10 and DESIGN_LOCK.json, which win on numbers. Where the
judges disagreed, the ruling is recorded inline.

### 1. Pixel density and craft

1.1 **The grid is 640×360**, upscaled by whole numbers, with 16 px tiles. Every reference is judged
    at 1× on that grid, via `pixelize.py`, not at its source size.

1.2 **Density target: between ALT_1's cleanliness and PIXELGAME's density.**
- Foreground props carry 1 detail per 4 px.
- The background carries 1 detail per 12 px.
- The background is never sharper than the play layer.

1.3 **Micro-detail breaks every horizontal edge**: moss lips, drips, chains, garlands, wisteria.
    One-pixel catenaries (ropes, cables, lantern strings) cross every plane.

1.4 **No AI texture noise.** Crowds, skull piles, scales, petals and goods are authored as a few
    large clusters with 2–3 shade steps, never per-pixel speckle. Every plane keeps a calm zone
    where the eye rests.

1.5 **Dither is ordered Bayer only**, in limited bands, world-anchored per layer, with a dead
    zone. Never use a halftone dot screen or painterly soft gradients.

1.6 **At most 3 ramps per prop or character**, plus emissive. Play-layer non-emissive pixels
    stop at ramp step 4; step 5 is for highlights, far glow and light cores.

1.7 **No sub-pixel motion, free rotation or scaling of art.** Rotated poses are re-painted at 1×.

### 2. Outline policy

2.1 **Actors get a 1 px outline** one step darker than their darkest fill. The hero's outline is
    `#0d0b14`. It is never pure black.

2.2 **Tiles and environment never get outlines.** Height and normals define their edges.

2.3 **Foreground-frame silhouettes are unlit near-black shapes**, fogged toward black, with no
    outline.

2.4 **Enemy telegraphs are an emissive rim pulse** (1 px, wrath magenta) **only during wind-ups and
    on active hitboxes.**
- Ruling: J1 praised HD's constant magenta rim. J2, J4 and the bible forbid it, and the bible
  wins.
- At rest, an enemy shows its realm hue plus one emissive weak point.

### 3. Palette

3.1 **Saturation stays low; only emissives are saturated.**
- At most 10% of screen pixels may exceed 60% saturation.
- The play layer is the most saturated plane, and saturation drops at least 20% per plane away
  from it.

3.2 **Soul-cyan is reserved for the hero**: its scarf, slits, heart, strikes, afterimages and
    reflection.
- Scarf and eye slits are `#7ff6ff`. The heart light is `#2fd3e0`.
- No environment or enemy colour may sit within 35° of its OKLab hue at chroma above 0.06.

3.3 **No enemy glows cyan.** The preta belly is an ember (coal orange) or pearl, never
    cyan-green.

3.4 **Wrath magenta `#ff2bd6` is reserved** for wind-ups and active hitboxes. No environment
    colour within 35° of its hue may exceed chroma 0.16.

3.5 **Pure white `#ffffff` is used only for the 2 f hit flash and the clear light.** Pickups are
    pearl `#fff6e0`.

3.6 **Every palette snap pins the reserved ramps whatever their pixel count.** This applies to
    pixelize, OKLab LUTs and reference checks.
- Pin at least 3 soul-cyan steps and the magenta telegraph ramp.
- `PIXELGAME_640.palette.json` describes the reference only. It lost the saturated cyan and
  contains the non-canon cyan belly. Realm palettes come from DESIGN_LOCK `palettes.*`.

3.7 **Each enemy's hue and value stay distinct from its backdrop.** UX's gold knight on a gold
    sky disappears; that must not happen again.

### 4. Light language

4.1 **Every light has a painted emitter, and every emitter lights its neighbours with distance
    falloff.**
- Models to follow: LN's lantern string, and RE's and JW's forge walls.
- Rejected: painted halo discs that light nothing (FW, PH) and parallel streaks from a point
  source (HO).

4.2 **Every room has a warm and a cool light, and at least one moving light.**
- Ruling: keep many small warm emitters with halos, but put **one dominant warm source where the
  action is**, not only at the frame edge.

4.3 **Warm means near and alive, cool means far and still.** The Gilded Wilt is the exception:
    its warm sun is the lie.

4.4 **One readable cast shadow per room, used as a hero shape.**
- Examples: LN's slat shadows, the hub Wheel's spoke shadow across the water (ALT_1), a staff's
  long shadow.
- God-rays and shafts must land as a lit patch on the floor or actors.

4.5 **Actors take colour from nearby sources**: a warm rim from forge or lava, a cool rim from
    the moon. A backlit actor gets a backlight rim, never a front-lit cut-out.

4.6 **The hero's heart-light is a real point light** (radius 72 → 32 px with HP) and visibly
    lifts the floor around the hero.

4.7 **Never split warm and cool along a screen-space seam.** Both temperatures come from
    emitters. A haze grade is not lighting.

4.8 **Reflections sit directly under their source**, are broken by 1 px ripple rings, and darken
    with water depth. They are never mirror-perfect duplicates and never offset.

4.9 **Bloom is added before the OKLab snap**, so halos become crisp palette rings.

### 5. Parallax, depth and camera

5.1 **The camera is a strict orthographic side view.**
- Floors are a horizontal line with no visible top face, or at most a 1–2 px lip, on the 16 px
  tile grid.
- Decks, catwalks, stairs and wells are never drawn as parallelograms or ovals, and planks never
  carry perspective stripes.

5.2 **There are five separable planes:**

| Plane | Scroll | Fog |
|---|---|---|
| Sky | 0.1 | — |
| Far silhouettes | 0.25 | 45–70% |
| Mid architecture | 0.5 | about 20% |
| Play layer | 1.0 | — |
| Foreground frame | 1.3 | — |

- Each plane is lighter and less saturated with distance.
- Mid and far never fuse into one painterly blur.

5.3 **The near-black foreground frame covers 8–15% of the screen.**
- Ruling: judges said 10–15% and the bible says 8–15%; the bible wins. PIXELGAME's roughly 20%
  bottom band is too heavy.

5.4 **Every gameplay frame shows a walkable floor under every actor**, and preferably two levels
    or a gap. No actor stands on open water or fog. Water sits below a solid walkway as a
    reflective strip.

5.5 **There is no non-diegetic chrome**: no picture frames, rounded-corner vignettes, swatch or
    grating strips along an edge, HUD, text, logos or watermarks.

### 6. Character proportions and readability

6.1 **The hero is 32 px tall and 14 px wide.** The head is 8 px, the legs 15 px, and the hero is
    4 heads tall. Collision is 12×28.
- Paint at that size. Key art may show the hero at no more than 1.5× scale.

6.2 **Enemy scale:**
- Ordinary enemies are 1.5–2.5× the hero's height, never 3×.
- Bosses are 96–160 px and still fit one screen.

6.3 **Hero model**, against which a pure-black silhouette must still read as a hooded triangle
    with a streamer:
- a pointed ink hood with no ears or animal features;
- a narrow ink cloak (`#1a1626`) flaring to a triangular hem;
- a bone-white mask (`#e9e0c9`) with two soul-cyan slits, and never an anime face, eyes or skin;
- one 3 px soul-cyan scarf streamer;
- a cyan heart showing through the cloak.

6.4 **Dual-value rule:**
- The hero's cloak is the darkest value in the frame and its mask and cyan are the brightest.
  Nothing non-emissive in the environment out-values them.
- Keep at least 2 value steps between the hero and whatever is behind or under it: lift the
  floor or add a cool rim. Never put the ink cloak on a near-black floor.

6.5 **Each actor holds one weapon line, clearly in hand.** No stray rods, tethers or second
    weapons.
- Afterimages in key art are limited to 1–2 dithered frames, never a crowd.

6.6 **Enemies come from the cosmology, not stock fantasy.**
- Realm I: a preta with a needle neck and a distended ember belly.
- The hub: the Echo, a translucent past self.
- Realm II: cracked-lotus sinners and souls in ice.
- Realm III: deva-palace forms, never Greek columns, cypresses or hoplites.
- No horned Western devils.
- The hot hell is a hell, not a factory.

6.7 **The hub is Himalayan-monastic**: an 8-spoke Wheel (not a mill wheel), lamp niches,
    prayer-flag pennants, mirror water and a waterfall. Never a Roman arcade or a European
    cathedral.
