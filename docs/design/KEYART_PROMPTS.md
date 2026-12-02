# Key-art prompts: candidates for the master reference

These are six prompts for the master key art. That image becomes the visual source of truth and is
saved as `main-ref/PIXELGAME.jpg` after blind judging (DECISIONS D3).

**Rules for whoever sends them.**
- Each prompt is self-contained and fully expanded. Paste one at a time.
- Send them through `tools/fal.mjs` only (D4). The prompts were written for
  `google/nano-banana-2.1` at 2K, 16:9 (fal-models.md §1).
- Generate 2 seeds per prompt, so 12 images. Then blind-judge them with
  `reference-art-loop/scripts/blind-ab.mjs`.
- The prompts contain no project, studio, game or person names. Keep it that way.
- They also contain no deity or ritual-object weapon (WORLD_BIBLE §13).

**What every prompt contains** (checked per prompt in the table at the end):
- a side-view gameplay frame, 16:9;
- true pixel art on a visible ~640×360 grid, with a limited palette;
- the hero mid-action, and one enemy;
- foreground, midground and background parallax;
- two or more light sources with warm/cool contrast and readable shadows;
- no UI or text, and no watermark.

**Expect pseudo-pixel art.** No model produces a true pixel grid (fal-models.md §2). Judge each
candidate on composition, silhouette, value structure, palette mood and light placement. Before any
pixel comparison, area-downsample it to 640×360 and palette-quantise it.

**Negative prompt** (for models that take one):
> text, letters, numbers, logo, watermark, signature, user interface, HUD, health bar, frame, border, photo, 3D render, realistic, smooth airbrushed gradients, blur, anti-aliasing, depth of field, isometric, top-down view, perspective camera, fisheye, cropped hero, multiple heroes, cyan environment, cyan water, cyan ice, Buddha, religious statue, temple idol, deity

---

## KA1: The Hungry Lanterns, realm I (judge's expected favourite)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. A cramped underground night market built into an ossuary. Foreground: near-black silhouettes of dripping stone teeth along the top edge and broken pots and hanging rope along the bottom edge, framing the shot. Midground play layer: wooden market stalls and one-way bone shelves, walls of skulls in niches each holding a tiny butter lamp, dozens of red paper lanterns hanging on sagging strings, thin one-pixel cables crossing the frame. Background: two hazy layers of tall skull stacks and market roofs dissolving into cool teal-grey incense smoke, each layer paler and less saturated. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, mid-dash slash with a long dark wooden ferry pole that leaves a short cyan arc. The enemy: an emaciated bone-pale hungry ghost with a huge translucent belly glowing with a coal inside and an impossibly thin long neck, lunging from the right with its mouth rimmed in hot magenta, about 1.2 times the hero's height. Lighting: warm vermilion lantern light from the left casting hard swinging shadows across the stalls, and cold blue-grey light shafts falling diagonally from a street grate in the ceiling at the right, with dust and incense smoke glowing inside the beams; cast shadows clearly readable on the floor and walls. Palette: soot browns #1b1513 #2b211d #3d2f28, bone ochre #8a7148 #b79e6c #e0cfa0, lantern vermilion #c0321a #f2662b #ffb070, incense teal-grey #2b3a3d #455a5b #9fb3ab. Low saturation everywhere except the lanterns, the hero's cyan and the ghost's belly. Dense, moody, handcrafted. No HUD, no UI, no text, no logo, no watermark.

**Rationale.** It is closest to the quality bar's density: a dark frame, stepped depth and many
small warm lights. It also shows two of our signatures, smoke inside god rays and the reserved soul
colour. And it is the first realm the vertical slice builds, so the master would be immediately
useful. If it wins, every later sheet inherits a warm/cool split that exists in all realms.

---

## KA2: The Burning and the Freezing, realm II (the warm/cool stress test)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. An underworld split down the middle: the left half is a glowing iron foundry with molten orange slag channels along the floor, the right half is a cavern of violet-blue translucent ice under deep indigo darkness with dim frozen human shapes inside the ice walls. Foreground: near-black silhouettes of hanging iron chains at the top left and icicles at the top right, and a dark grate along the bottom edge. Midground play layer: iron walkways and conveyor grates on the left becoming cracked ice ledges on the right, one iron brazier burning on an ice ledge. Background: two hazy layers of foundry towers and chimneys on the left and frozen cliffs on the right, fading into ash-brown haze and indigo dark. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, leaping in the centre over a straight black measuring line stretched diagonally across the floor, swinging a heavy round millstone maul. The enemy: a faceless warden of riveted iron plate with a reel of black cord on its back, raising a long cleaver behind the line, the line's far end glowing hot magenta. Lighting: molten slag uplights the left half with hard shadows thrown upward onto the ceiling; cold pale moonlight falls on the right half through the ice ceiling as rippling caustic patterns; the brazier makes a small warm pool on the ice; extreme warm-versus-cool contrast with crisp readable cast shadows. Palette: iron #1a1716 #2e2826 #48403b, molten #b42a06 #ea5a10 #ff9a2a #ffe07a, abyss ink #0e0e1e #17172e, lotus ice #2c3478 #4250a4 #6474c8 #98a6e6, frost lavender #9796b6 #c2c2da. The ice is violet-blue, never cyan. No HUD, no UI, no text, no logo, no watermark.

**Rationale.**
- It puts the hero against both extremes in one frame, which is the hardest readability case.
- It exercises the full range of the lighting pipeline: uplight, hard shadows, caustics and a lone
  warm refuge.
- It teaches the Linewright's "the line is the telegraph" grammar.

The risk is that a split frame can read as two images. Judge whether it holds together as one place.

---

## KA3: The Gilded Wilt, realm III (bright-realm readability)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. A decaying heaven at endless golden dusk. Foreground: near-black silhouettes of a drooping silk canopy and a broken marble eave along the top edge, and dark lotus pads on a reflective sky-pool along the bottom edge. Midground play layer: white marble terraces and floating marble islands with gold-leaf railings, draped in wilting rose and lilac garlands, petals falling and browning as they fall. Background: two hazy layers, the giant sleeping face of a crowned, garlanded golden king in the far distance shedding gold leaf like snow, not a religious statue, and palace silhouettes in lilac haze. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, dashing behind the enemy with three fading cyan afterimages, twin crescent sickle blades swinging. The enemy: a tall gilded statue-guardian with gold leaf peeling to reveal umber rot beneath, a round golden shield raised toward where the hero was, its halo glinting hot magenta at the rim. Lighting: a huge low sun behind the scene gives strong golden backlit rims on every edge and long cool lilac-violet shadows across the marble; a second, cool light rises from the sky-pool below as a pale violet glow on the undersides of the figures; the hero's cyan light is a small cool accent; shadows crisp and readable. Palette: marble ivory #6a5f55 #a0958a #d2c8bb #f4ede2, antique gold #5e4210 #9a7018 #d4a62e #ffe27a, dusk rose #4e2440 #7e3a5a #b45a78, wilt lilac #3c2c58 #5c4682 #8468ac #b49ad4, decay umber #241812 #3a281c. Beautiful but subtly rotten. No HUD, no UI, no text, no logo, no watermark.

**Rationale.**
- This is the readability test the dark realms cannot give: an ink-and-cyan hero on ivory and gold.
- It is the most distinct from Emberwick's olive world, which hedges against a master that is only
  Emberwick in a new costume.
- It shows the back-attack weakness grammar.

The risk is that its brightness makes it a weak master for the darker realms.

---

## KA4: The Ford of Lamps, the hub (sacred stillness)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. A flooded moonlit courtyard of an old stone cloister at night. Foreground: near-black silhouettes of faded cloth flags on sagging lines along the top edge, and dark stone posts at the bottom corners. The floor is ankle-deep perfectly still water forming a mirror that reflects everything in it with a slight one-pixel ripple. Midground play layer: a two-storey stone cloister on the left with dozens of small niches each holding a tiny butter-lamp flame, a few niches dark; stone steps; at the far right edge a waterfall pours downward into the floor. Background: a huge cracked stone wheel with a broken rim standing behind the courtyard, a low silver moon behind the wheel, its spokes casting long shadows across the water; two layers of ruined walls fading into indigo haze. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, mid-slash with a long dark wooden ferry pole, ripple rings spreading from its feet, its cyan reflection clear in the water. The enemy: a horned shadow spirit made of dark smoke rising out of the water ahead, about 1.5 times the hero's height, its outline pulsing hot magenta as it winds up. Lighting: cold silver-indigo moonlight raking through the wheel's spokes, casting long spoke shadows across the water; warm golden butter-lamp light pooling on the left; a red-orange forge glow spilling from a low doorway at the right; strong warm-versus-cool contrast with readable cast shadows. Palette: night indigo #141832 #22284a #363f6b #556394, mist silver #66708a #939cb2 #c4cad8, wet stone #1f1e24 #302e36 #47434d, butter lamp #c46f17 #f0a93a #ffe08a, mirror water #0a1220 #121e33 #2a4266, forge ember #b83c10 #f07020. Still, sacred, melancholy. No HUD, no UI, no text, no logo, no watermark.

**Rationale.**
- The hub is the place the player sees most, and mirror water is our strongest signature effect.
- The moon behind the broken Wheel *is* the cosmology in one image.
- A master that nails this frame sets the game's emotional key.

The risk is that it is the least combat-like frame, so judge it on whether the hero still reads as
the most important thing.

---

## KA5: The Ford at the descent gate, the hub (the death loop made visible)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. The far end of a flooded stone cloister at night, ankle-deep mirror water on the floor. Foreground: near-black silhouettes of hanging chains and a carved stone arch along the top edge, and a dark weapon rack in the bottom left corner. Midground play layer: a sunken stone smithy on the left with a glowing forge mouth and a wall of hanging carved masks, a small sparring pit in front of it; on the right a tall waterfall that pours downward straight into the floor and vanishes, pale and luminous. Background: the curve of a huge broken stone wheel and a low moon behind it, an upper walkway with a row of small dim alcoves, two layers of indigo haze. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, pole-vaulting high over the enemy on a long dark wooden ferry pole. The enemy: the hero's own ghost, a translucent grey-blue copy of the same hooded figure with the same pole and dimmer cyan eyes, swinging up at the hero, its weapon edge rimmed in hot magenta. Lighting: a red-orange forge glow from the left throwing the two figures' long shadows across the water toward the right; cold silver moonlight and the pale waterfall lighting the right side; reflections of both figures in the water; strong warm-versus-cool contrast, readable cast shadows. Palette: night indigo #141832 #22284a #363f6b, mist silver #66708a #939cb2 #c4cad8, wet stone #1f1e24 #302e36 #47434d, forge ember #6a1c08 #b83c10 #f07020 #ffb060, mirror water #0a1220 #1c2d4a #2a4266, butter lamp #f0a93a. Quiet, eerie, intimate. No HUD, no UI, no text, no logo, no watermark.

**Rationale.**
- The Echo (fighting your own last self) is the thesis of the design, and here it is in one frame.
- The forge-versus-moon split is the hub's second lighting recipe.
- It also shows the vault special.

The risk is that two near-identical figures could confuse the hero read. Check that the real hero
wins at thumbnail size.

---

## KA6: Utpala, the cold half of realm II (quiet cruelty)

> Strict side-on 2D platformer gameplay screenshot, 16:9, true pixel art drawn on a 640x360 pixel grid and upscaled with nearest neighbour so every pixel is a hard visible square, no anti-aliasing, no blur, ordered dithering instead of smooth gradients, limited palette of about 60 colours. A vast frozen cavern of violet-blue translucent ice. Foreground: near-black silhouettes of icicles and hanging iron chains along the top edge and jagged ice along the bottom edge. Midground play layer: a slick ice floor and stepped ice ledges, dim human figures frozen inside the ice walls with skin split like petals and cracks glowing soft coral, one iron brazier burning on a ledge. Background: a colossal serpent coil faintly visible inside the far ice, and a field of countless small frozen figures all facing away, fading into indigo dark; fine snow falling in three depth layers. The hero: a small hooded wanderer about one tenth of the frame height, a narrow ink-black cloak flaring to a triangular hem, a pale bone-white mask with two glowing cyan eye slits, a long glowing cyan scarf streaming behind, a small glowing cyan heart-light showing through a gap in the cloak, mid double-jump with a ring of cyan light bursting below its feet, ferry pole raised for a downward strike. The enemy: a frozen penitent figure below, its coral cracks blazing as it bursts into a ring of eight sharp ice petals flying outward, the petals rimmed hot magenta. Lighting: cold pale moonlight through the ice ceiling falling as rippling caustic patterns across the floor; the brazier's warm orange glow on the ledge casting long warm-edged shadows across the ice; breath steam visible; strong warm-versus-cool contrast with readable cast shadows. Palette: abyss ink #0e0e1e #17172e #232342, lotus ice #1c2050 #2c3478 #4250a4 #6474c8 #98a6e6, frost lavender #6e6c90 #9796b6 #c2c2da #eceaf6, bloodlotus coral #8c2a46 #c0485e #ec7c84, moon steel #2a2e3a #40465a, brazier orange #ea5a10 #ff9a2a. The ice is violet-blue, never cyan; no cyan anywhere except the hero. Vast, silent, cruel. No HUD, no UI, no text, no logo, no watermark.

**Rationale.**
- This is the darkest, emptiest candidate, and so the strongest test of whether the hero's light
  and colour carry a frame.
- It shows translucent ice, the signature that is newest to the renderer.
- It shows the Lotus Penitent's Bloom telegraph.

It is a good fallback master if the judges prefer restraint over density.

---

## Checklist per prompt

| Prompt | Place | Side view, 16:9, pixel grid | Hero mid-action | Enemy | Fore / mid / back | Warm light | Cool light | Readable shadows | No UI or text | No watermark |
|---|---|---|---|---|---|---|---|---|---|---|
| KA1 | Realm I | yes | dash slash | hungry ghost | yes | lanterns | grate shafts | yes | yes | yes |
| KA2 | Realm II (both halves) | yes | leap with maul | Linewright | yes | slag, brazier | ice caustics | yes | yes | yes |
| KA3 | Realm III | yes | dash behind | gilded guardian | yes | low sun | sky-pool | yes | yes | yes |
| KA4 | Hub | yes | slash | smoke spirit | yes | lamps, forge | moon | yes | yes | yes |
| KA5 | Hub | yes | vault | own Echo | yes | forge | moon, waterfall | yes | yes | yes |
| KA6 | Realm II (cold) | yes | double jump | Lotus Penitent | yes | brazier | moon caustics | yes | yes | yes |

The counts: 6 prompts in all. Two depict the hub (KA4, KA5), and three distinct realms are covered
(I, II and III, with II twice).

**Judging the candidates.**
- The judges are fresh: blind, both left/right orders, one background, one scale.
- They score:
  1. hero read at 1× and at thumbnail size;
  2. depth layering and the dark frame;
  3. warm/cool light and readable shadows;
  4. palette restraint (count the colours after a 640×360 area-downsample and an 88-colour
     quantise);
  5. "would I want to play this".
- The winner is saved unedited as `main-ref/PIXELGAME.jpg`. A runner-up from a different place is
  kept as `refs/locked/keyart_alt.png` for sheets of that place.

---

## REFERENCE SHEET PLAN

These sheets are generated **after** the master is locked, each as an edit with the master
attached.
- **Endpoint:** `google/nano-banana-2.1/edit`. It locked style best in the smoke tests: 99% of the
  hero's edges within 1 px (fal-models.md).
- **Rule:** every prompt below starts with the same sentence, verbatim, and the master is always
  the first attached image.
- **Lighting split** (reference-art-loop's practice):
  - Element sheets (tiles, props, characters, enemies, bosses, VFX, UI) ask for even, neutral
    light on a flat background, so painters don't bake lighting in.
  - Mood shots keep the full lighting, because they are the whole-frame targets.
- **Process:** generate 3–4 candidates per sheet, lock one under `refs/locked/` as a
  non-interlaced PNG, and run `find-crops.mjs` on it.

The style sentence (verbatim in every template):
> Match the attached reference image's exact pixel-art style, palette and lighting.

The element-sheet suffix (appended to every element sheet):
> Keep that style and palette, but present this sheet as a reference sheet: each item separate, evenly spaced with generous empty space around it, all at the same pixel scale, on a solid flat light grey background (#d4d4d4) with no texture, no vignette and no floor plane, only a tiny dark contact shadow under each item; even neutral light from the upper left, no cast shadows, no glow halos except the items' own light sources; each item outlined with a thin near-black outline. No text, no labels, no numbers, no watermark.

### S1. Mood shots, one per place (16:9, full lighting; 12 sheets)
These are the targets for whole captured frames:
- Ford: Shore and Cloister; Ford: Wheel Court and Smithy;
- Hungry Lanterns: Lantern Street; Hungry Lanterns: Mirage Fountain Court;
- Naraka hot: Foundry Floor; Naraka: the Breaking Floor; Naraka cold: Ice Plain;
- Gilded Wilt: Terrace Garden; Gilded Wilt: Gate of Dusk at sunset;
- the Hub of the Wheel;
- two boss arenas: Mother's Larder and the Throne.

> Match the attached reference image's exact pixel-art style, palette and lighting. A new in-game screenshot from the same game, strict side-on 2D platformer view, 16:9, true pixel art on a 640x360 grid with hard square pixels and ordered dithering. The place: <room description from WORLD_BIBLE §4/§6: floor, walls, platforms, landmark>. Foreground: <near-black framing silhouettes>. Midground: <play layer contents>. Background: <two hazy layers>. Lighting: <key light and its direction>, <warm accent and where its pool falls>, <cool accent>; readable cast shadows. The hero (<the same small hooded wanderer with bone mask and cyan scarf as in the reference>) stands at <position>, about one tenth of the frame height. No enemies. No HUD, no UI, no text, no logo, no watermark.

### S2. Tile and material sheets (4:3, one per tile family; 5 sheets)
The five families are: hub (wet stone, cloister floor, lamp-niche wall, water edge); Preta (soot
stone, bone shelf, skull-niche wall, stall wood, ash); Naraka iron (plate, grate, slag crust,
brick); Naraka ice (lotus ice, translucent ice with a figure inside, frost ledge, chain anchor);
Deva (marble, gold-leaf trim, garland balustrade, sky-pool edge).

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art tile reference sheet for a side-scrolling platformer, strict side view, in a grid of 4 columns and 3 rows. Row 1: <four ground or floor-top variants, what differs in each>. Row 2: <wall face seen from the front>, <wall with overlay (moss, cracks, frost)>, <one-way platform>, <ceiling underside with drips>. Row 3: <special tile spanning 2 by 2, e.g. a lamp niche or slag channel>, leave the rest empty. Palette: <the realm's ramps with hex from DESIGN_LOCK.json>. <element-sheet suffix>

### S3. Prop sheets (16:9, one row of 6–8; 6 sheets)
One sheet each for the hub, Preta, Naraka hot, Naraka cold, Deva, and the Hub of the Wheel. Use
"the same X" for state variants, such as lit and unlit, whole and broken.

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art prop reference sheet for a side-scrolling platformer, strict side view, one row of <N> separate objects from left to right. 1. <object: silhouette, parts, material, state>, about <relative size to the hero>. 2. The same <object> <other state>. 3. ... Palette: <ramps with hex>. <element-sheet suffix>

### S4. Protagonist (4 sheets)

**S4a. Turnaround.** This is the design lock for the rig. The game uses only the side profile, but
the other views fix volumes.

> Match the attached reference image's exact pixel-art style, palette and lighting. The same single character shown five times in one row, evenly spaced, identical size, design and proportions in every view, standing in a relaxed neutral pose. The character: a small hooded wanderer four heads tall, a narrow ink-black cloak (#1a1626, #2a2438) flaring to a triangular hem, a pale bone-white mask (#e9e0c9) with two glowing cyan eye slits (#7ff6ff), a long cyan scarf (#2fd3e0) hanging behind, a small glowing cyan heart-light showing through a gap in the cloak, a long dark wooden ferry pole held upright in the right hand. Views left to right: (1) facing the viewer, (2) turned three-quarters toward the viewer's right, (3) side profile facing right, (4) turned three-quarters away toward the upper right, (5) facing directly away. <element-sheet suffix>

**S4b. Pose sheet.** All poses are side profile facing right, on one ground line: idle, Stillness,
run contact, run passing, jump rise, apex, fall, dash, pole wind-up, pole contact, pole recovery,
plunge, hurt, death kneel. Two rows.

> Match the attached reference image's exact pixel-art style, palette and lighting. The same single character shown <N> times in two rows, evenly spaced, identical size, all side profile facing right, feet on a shared ground line per row. The character: <same description as S4a>. Poses left to right: (1) <pose>, (2) <pose>, ... <element-sheet suffix>

**S4c. Run phase strip.** Four poses: contact, passing, contact, passing. Use the walk phase strip
template from `reference-art-loop/references/prompt-templates.md`, with the style sentence first and
the element-sheet suffix last.

**S4d. Masks and weapons.** One row: the six masks as worn, in side profile (Ox, Lamp-Bearer,
Monkey, Hawk, Closed Lotus, Fisher). Then the Ferry Pole, the Twin Sickle-Moons and the Millstone,
each drawn at hero scale.

> Match the attached reference image's exact pixel-art style, palette and lighting. One row of nine separate items. 1-6: the same small bone-white mask shape reworked as six past lives, seen in side profile at the size worn by the hero: an ox with short horns, a lamp-bearer with a small flame on the brow, a monkey, a hawk with a hooked beak, a closed lotus bud, a fisher with a hooked crest. 7: a long dark wooden ferry pole, iron-shod. 8: twin crescent sickle blades. 9: a round grooved millstone on a short haft. Palette: hero bone #8a8070 #c4b89e #e9e0c9, ink #1a1626, ferry wood #43291a #6a4528 #946a42, iron #3e424e #646a78 #9aa0ac. <element-sheet suffix>

### S5. Hub NPCs (1 sheet)
One row: Wen with her crown of seven lamps; Kaal, four-armed, one arm stone; Tsel in his reed boat
with a lantern for a face; Bo with an oversized mask and a long string of counting beads; Yid, the
tall bronze-framed mirror. Sizes are relative to the hero (Wen ~1×, Kaal ~1.75×, Tsel ~1.2×,
Bo ~0.6×, Yid ~2×).

> Match the attached reference image's exact pixel-art style, palette and lighting. One row of five separate figures, side view facing left, all at the same pixel scale as the hero in the reference: 1. <Wen, from WORLD_BIBLE §4>, 2. <Kaal>, 3. <Tsel in his boat>, 4. <Bo>, 5. <Yid, a station not a person>. Palette: <hub ramps with hex>. These are fellow dead souls, not monks or deities. <element-sheet suffix>

### S6. Enemy sheets (3 sheets, one per realm)
Each enemy gets one row of three side-profile poses: idle, telegraph and attack.

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art creature reference sheet, strict side view, three rows, one creature per row, each shown three times left to right: idle, wind-up (its attacking part rimmed hot magenta #ff2bd6), attack. Row 1: <enemy 1 look and size relative to the hero>. Row 2: <enemy 2>. Row 3: <enemy 3>. They are suffering beings, not demons. Palette: <realm ramps with hex>. <element-sheet suffix>

### S7. Boss sheets (4 sheets)
Each sheet shows the full boss form plus its phase-change form:
- Mother of Hunger: head and hands, belly as a separate panel;
- the Divided Coil: head, body segment, and the ring;
- Moha: seated, then standing as the boar;
- the Knot: three small animals, then the ring-beast.

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art boss reference sheet, strict side view, <N> separate panels left to right showing the same boss: 1. <phase 1 form, size relative to the hero>, 2. <phase 2 change>, 3. <phase 3 form>, 4. <defeat form: a small ordinary animal of light>. Palette: <realm ramps with hex>. It is an original embodiment of <poison>, not a deity. <element-sheet suffix>

### S8. VFX sheet (1 sheet, 4×4 grid)
The cells:
- dash afterimages; the double-jump ring; hit sparks (light and heavy);
- a Wrath rim pulse and a Wrath floor line;
- the Burn, Chill or Frozen, Resonance chime, Mark and Weight markers;
- Bright and Dull door glows; the heart-light at full and at low HP;
- the freeing mote; the death dissolve into cyan motes; the clear-light flash.

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art effects reference sheet, grid of 4 columns and 4 rows, each cell one effect at game scale next to a faint outline of the hero for size: <cells in reading order>. Effects are drawn as crisp pixel clusters with dithered falloff, never soft glows. <element-sheet suffix, with the grey background replaced by solid near-black #0b0a12 so glows read>

### S9. UI, HUD and title (2 sheets)
**S9a. HUD kit.**
- The heart-light HP ring and Fading bar, Ember pips, two mask slots with a swap cooldown, the Joss
  counter, the day counter, and the Ire / Frost / drowsiness meter.
- A boon card frame in each of the five Light colours (blue, white, red, green, yellow).
- A dialogue box.

**S9b. Title screen** in the hub, with the title lettering as abstract pixel letterforms.

Image models draw text badly, and the game paints its own font, so ask for placeholder glyph
shapes only. Never put the game's title in a prompt: it is a project name (rule in the R1 brief).

> Match the attached reference image's exact pixel-art style, palette and lighting. Pixel art user-interface kit for this game, laid out as separate elements on a solid flat near-black background (#0b0a12): <element list>. All lettering is abstract blocky placeholder glyphs, not readable words. Thin 1-pixel borders, panel ink #16141f #24212f, text tones #c9c3d4 #efeaf5, danger magenta #ff2bd6, the hero's cyan #2fd3e0 for the player's own meters. No real words, no logo, no watermark.

### S10. Motion clips (later; see animation-motion.md §4)
Image-to-video from S4 crops. A start frame equal to the end frame locks the camera. They are for
timing only; never trace them. Order:
1. run;
2. pole combo 1–3;
3. hurt and death;
4. plunge;
5. wall jump;
6. lantern flicker and waterfall loops.

**Budget estimate** (ESTIMATE, using the edit price measured in fal-models.md):
- 38 sheets × 3 candidates × about $0.05 ≈ **$5.70**;
- 12 master candidates ≈ $0.70 at 2K.

That is well inside the $75 cap (D4).
