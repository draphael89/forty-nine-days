# Changelog

One entry per agent task, newest at the bottom. Format:

```
## R<round> · <agent label> · <short title>
- Files: <paths touched>
- What: <one or two lines>
- Gates: <commands run and their result>
- Notes: <anything the next agent must know>
```

## R0 · lead · project skeleton
- Files: samsara/docs/{STATUS,CHANGELOG,DECISIONS}.md, folder layout
- What: created the project folder and tracking files.
- Gates: none yet.
- Notes: PIXELGAME.jpg did not exist anywhere on the machine; see DECISIONS D3.

## R1 · rendering-research · rendering and lighting research
- Files: samsara/docs/research/rendering.md
- What: researched and specified the WebGL2 renderer: pixel-element channels (material id in colour alpha), instanced atlas batch with depth-keyed layers, G-buffer formats, lighting model, tiered 2D shadows (polar maps default, radiance cascades on High), atmosphere composite, OKLab snap, sub-pixel present, budgets, module list and milestone-1 subset.
- Gates: measured the four Emberwick captures (exact 2× upscale, 88–89 colours per frame) with node + the skill's PNG decoder; no code gates (research only).
- Notes: every cost figure is labelled [S]/[E]; ms numbers are ±2× estimates to be replaced by governor measurements. Look values quoted from the skills are priors to blind-A/B, not defaults.

## R1 · gameplay designer · gameplay-first world and game proposal
- Files: samsara/docs/design/proposals/gameplay.md
- What: independent proposal (gameplay angle). It covers 3 titles, the cosmology and death loop, a 104×34-tile Bardo hub with 4 NPCs, 3 realms plus a final arena (palettes, light recipes, 10–11 room archetypes each), a 32-px hero, 9 enemies, 4 bosses, vessels, skills, 18 boons, 3 currencies, the Lamp, Vows, art rules, 5 key-art prompts and a build-tier table.
- Gates: `wc -w` gave 7851 raw and about 7,100 without markup and hex codes. That is over the 3000–5000 target, mostly the required tables plus about 800 words of prompts. Counts were checked by hand: 3 titles, 4 NPCs, 3×(10–11) rooms, 9 enemies, 4 bosses, 16+2 boons, 5 prompts.
- Notes: tuning numbers are ESTIMATE. The Emberwick hero size (about 20×15 px at 640×360) was MEASURED from the mosswake capture. The 315°–345° hue band is reserved for the hero. The prompts contain no project or studio names.

## R1 · animation-research · animation and motion-extraction research
- Files: samsara/docs/research/animation-motion.md
- What: player clip table (frames/ticks), side-view analytic rig rasterised at 1× with angle quantisation, clip JSON model, fal video-to-motion pipeline (H3 Max first, FLUX 3 Max keyframes second, Hunyuan Motion test), tools/motion CLI spec.
- Gates: `wc -w` = 7828 raw / about 7300 outside code blocks (over the 3000–5000 aim, mostly tables and spec); fal prices for H3 Max and FLUX 3 Max re-read live from fal llms.txt; dwpose openapi checked (image/video output only, no keypoint JSON).
- Notes: lead must lock player height (doc assumes 36 px; Emberwick hero ≈19 px) and the material-channel packing; tools/fal.mjs needs local-file upload and FLUX keyframes support.

## R1 · designer-mythic · world and game design proposal (mythic fidelity)
- Files: samsara/docs/design/proposals/mythic.md
- What: proposal grounding the game in the Bardo Thodol and Bhavacakra. A run is 49 rooms (days); there are 3 lower realms (animal, preta, naraka) mapped to the three poisons; the upper realms become the hub (human), heat (asura) and a false ending (deva); Bright/Dull room-exit lights; a 12-nidana Rim metaprogression; the ending is Stillness in the clear light, not a kill. Also covers hub layout in tiles, 4 NPCs, palettes, enemies and bosses, 18 boons and 5 key-art prompts (A recommended).
- Gates: wc -w = 9685 words (about 6474 outside tables and hex ramps; over the 3000-5000 target, flagged to the lead); mythic facts labelled SOURCED (Wikipedia URLs) or RECALL; design numbers labelled ESTIMATE.
- Notes: the per-realm colours of the dull lights are UNVERIFIED (sacred-texts.com returned 403), so no mechanic depends on them. The Emberwick hero measures about 19 px tall at 640x360; the proposal argues for 36 px.

## R1 · research worker · gameplay feel, camera and world-structure research
- Files: samsara/docs/research/gameplay-feel.md
- What: researched run structure, movement, combat, builds, meta, camera and room design across Hades, Dead Cells, Skul, Astral Ascent, Dunjungle (+ Celeste/HK/Katana Zero where they set the standard). Every number is labelled SOURCED, ESTIMATE or DERIVED. §8 gives a tuning table at our scale, a run structure and a ranked feature list.
- Gates: `curl` of Celeste Player.cs, the Dead Cells / Hades / Skul / Astral Ascent wikis (MediaWiki API), the Dunjungle Steam page and Scroll Back; 60 Hz jump simulation (scratchpad `tools/sim.py`, `tools/tune.py`); edge-parity script on the quality-bar PNGs (edges only on even pixels → native 640×360 at 2×; hero ≈ 19 px tall); word count ≈ 6.3k excluding table pipes and URLs.
- Notes: recommended core numbers: run 120 px/s, jump v0 320 / rise g 900 / fall g 1400 → 3.39 t apex f21; double jump v0 270 → +2.39 t; dash 64 px in 10 f with a 24 f cooldown; coyote 6 f; buffer 6 f; hitstop 3/6/8/10 f. No primary frame data was found for HK, Hades, Skul or Astral Ascent combat; those rows are ESTIMATE.

## R1 · visual-designer · art-and-atmosphere design proposal
- Files: samsara/docs/design/proposals/visual.md (new; created docs/design/proposals/)
- What: Independent world/game proposal written art-first. It covers: capture measurements (Emberwick hero ~19 px tall, 89 colours per frame, both ESTIMATE); Bhavacakra cosmology (SOURCED); the Ford of Lamps hub with 5 NPCs; 3 realms (Hungry Lanterns, Blue Lotus Ice, Gilded Wilt) with 6x5 hex ramps and 10-11 room archetypes each; a 36 px hero with moveset and animation list; 9 enemies, 3 bosses and a final boss; systems (4 Implements, 6 Masks, 17 boons, currencies, 10 lamps, 8 Vows); per-effect render recipes; 5 key-art prompts (K1 recommended).
- Gates: contrast.py (scratchpad) on all palette rows. Soul-cyan: 0 environment colours within 35 degrees of its hue in any realm; min OKLab distance 0.115-0.125; worst hero best-of-3 WCAG 3.82-3.89. Wrath: red #ff3b5c failed the hue test in all four palettes (min 0.096 vs R1 #f2662b), so it moved to magenta #ff2bd6, min distance 0.196-0.258; R2 coral and R3 rose remain in its hue band at about half its chroma. Hex validity grep: 0 invalid. Banned-name grep on §8 prompts: 0 hits. Utpala as a cold hell confirmed in the cited Wikipedia page. About 5.8k words excluding hex codes and table pipes.
- Notes: The 36 px hero is roughly double Emberwick's hero; the judge must accept or reject that. Wrath is magenta, not red (see Gates). Watch R2 coral and R3 rose in playtests. Movement numbers (150 px/s, 4-tile apex) differ from the research entry (120 px/s, 3.39 t); defer to the research numbers for feel. Expand the [HERO] and [FORMAT] placeholders before sending a prompt. Nothing committed.

## R1 · emberwick-engine-reader · Emberwick engine techniques digest
- Files: samsara/docs/research/emberwick-digest-engine.md
- What: wrote the engine digest. It covers the pixel-buffer channels, every render pass in order (with formulas and default vs shipped values), the quality tiers and governor, physics, animation, the bake, the camera, how the game drives the engine, audio, UI, the main contributors to the look, and the pitfalls Emberwick solved.
- Gates: `wc -w` = 11.9k raw, about 10.7k prose (over the 4–7k aim; the render-pass section alone is about 5k). The awk fence check passed (no fenced block over 3 lines).
- Notes: Emberwick tiles are 8 px, so values must be translated to 16 px (§0). Lamps are lit twice: GI discs plus an analytic term in composite. Both themes ship lamp `levels: 0` and Mosswake ships with no ordered dither, so the bands come from the palette snap. Emberwick uses forked seeded streams, not one RNG. The filename follows the R1 brief, not D6's `emberwick-digest.md`.

## R1 · research (Emberwick content digest) · content techniques digest
- Files: samsara/docs/research/emberwick-digest-content.md
- What: wrote the content-layer digest of Emberwick (player tuning, controller, spring-puppet rig; material painters, parallax plates, props, hanging things, auto-dressing, fringe; room format and a craneyard walk-through; enemies and bosses; palettes, lighting moods, light placement; UI, font, title, transitions, dialogue, save; craft list; volume table). It describes techniques; no Emberwick code is reproduced.
- Gates: `wc -w` = 12,481 (about 8,800 tokens with letters; tables and hex inflate the raw count). That is over the 4–7k target: one repetition-only trim pass was done, and the parameter tables and algorithms were kept. The fenced-code-block check found 0 blocks.
- Notes: Emberwick tiles are 8 px (a screen is 80×45 tiles), and Samsara's 16 px grid gives 22.5 rows per screen. Emberwick rooms are hand-authored; there is no generator. Its prop registry cites crops of `main-ref/PIXELGAME.jpg`. The open questions are at the end of the digest.

## R1 · fal-gateway · fal.ai gateway tool + smoke tests
- Files: samsara/tools/{fal.mjs,fal-prices.json,fal-budget.json,README-fal.md}, samsara/refs/fal-ledger.jsonl, samsara/refs/raw/smoke/*, samsara/docs/research/fal-models.md
- What: zero-dependency fal REST queue client. Subcommands: image, video, run, schema, spend, upload and resume. Flags are mapped to each endpoint's schema, with a live re-check when the local docs are stale. Every submit is checked against the cap, sent once, and recorded in the ledger at submit time. Actual cost is billable units × live unit price. Ran 7 billed jobs: Nano Banana 2.1 text-to-image and edit, GPT Image 2.5 Flare edit, Bria background removal, and H3 Max Turbo image-to-video (start frame only, start + different end, start = end control). Also ran 1 deliberate failure job, which billed 0 units. Checked the schemas of 11 more endpoints at no cost.
- Gates: `node --check tools/fal.mjs` passed. Offline refusals verified (over cap, `--force-over-cap` without the env var, unknown price, unknown field, bad enum). The 422 failure path, `resume` and `--json-file` upload were tested. `node tools/fal.mjs spend` → total $0.5396 of $75 cap.
- Notes:
  - No model produces a true pixel grid (10⁵ colours, no lattice; Emberwick has 88 colours on an exact 2× grid). Use references for composition and mood only.
  - H3 Turbo ignores "static camera" unless an end frame is pinned.
  - Bria dropped the hero from a full scene.
  - Local fal docs have drifted: Kling, Seedance and FLUX 3 Max gained fields.

## R1 · design judge · merged and locked the design
- Files: samsara/docs/design/{JUDGING.md,WORLD_BIBLE.md,DESIGN_LOCK.json,KEYART_PROMPTS.md}, samsara/docs/DECISIONS.md (D7 appended)
- What: scored the three proposals (M 37, G 38, V 37 of 50) and resolved 27 conflicts in a table. Locked *Forty-Nine Days*: 49 rooms per run across Preta, Naraka (hot then cold) and Deva, with the Knot as final boss. The hub is the Ford of Lamps. The hero is 32 px (ink, bone, soul-cyan), with Wrath magenta telegraphs, 3 weapons, 6 masks (Skul swap), 24 boons from the Five Lights, 8 Lamps, 12 Links and 10 Vows. Also wrote 6 key-art prompts (2 hub, 3 realms) and a 38-sheet reference plan.
- Gates:
  - `node -e "JSON.parse(...)"` OK.
  - Scratchpad `check.mjs` (ids resolve, 3 enemies per realm, days 1–49 with no gap, 12 links, boon sources, OKLab reserved-hue rule over 224 colours): 0 errors, 7 watch-list warnings.
  - The 60 Hz jump sim (`sim.mjs`) gives jump 4.24 t at apex f21, double jump +2.82 t, and a run stride of 23 px.
  - A banned-term grep of the prompt blocks found only false positives ("skulls", "monkey") and intended negations.
  - D7 is 9 lines.
  - Scratchpad `anchors.mjs`: no fixed anchor lands on Naraka day 24, and the shop day matches its half. 0 errors after moving the Mask Hall to realm day 6 and retagging the shop as cold.
  - Knot phase 3 softlocks fixed: the empty-purse Let Go counts, Ire is live, and Stillness ignores carried velocity.
- Notes:
  - Movement numbers are re-derived for a 32 px hero, so they replace research §8.1's body-relative values. Tile-space feel is kept.
  - The three scripts (check.mjs, anchors.mjs, sim.mjs) live in the session scratchpad and are not committed. Move them to `tools/` if gates should rerun.
  - Bloodlotus Coral `#c0485e` (C 0.154) is the closest colour to the Wrath cap, so check it in real frames.
  - No fal calls were made.
