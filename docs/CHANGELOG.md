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

## R2 · keyart-gen · master key-art candidates and blind judging set
- Files: samsara/main-ref/candidates/ka{1..6}-{nb21,gpt25}.png + .meta.json, ka{3,5}-nb21-r0.png + -r0.meta.json (rejected first takes), samsara/main-ref/candidates/native/ka*_640.png (+ pixelize's .palette.json/.palette.png/.x3.png), samsara/main-ref/candidates/KEY.json, samsara/out/judging/keyart/{<ID>.png,<ID>_640.png,_all.png}
- What: generated KA1..KA6 once each with google/nano-banana-2.1 (2K 16:9, thinking_level high, seed 4901, 2752×1536) and openai/gpt-image-2.5/flare/text-to-image (quality high, image_size 3840×2160, the largest 16:9 the schema allows), pixelized every one to 640×360 / 48 colours, and built a 12-candidate blind set (IDs FW GP HD HO JW LH LN MD PH RE UX XS) plus a 1× labelled contact sheet.
- Regenerated once each (seed 4902, sharpened prompt, noted in KEY.json): ka3-nb21 (sleeping king read as a bearded religious icon, against WORLD_BIBLE §13 and the prompt's "not a religious statue"; now a beardless secular king + "No religious iconography") and ka5-nb21 (hero had a cat-eared mask and no hood; now "deep pointed hood ... no ears, no animal features"). Others had no text, watermark or UI and were kept.
- Gates: all 14 fal jobs COMPLETED first try (no GPT fallback needed); this task cost $1.3070 actual (nano 8 × ~$0.086, GPT 6 × ~$0.103); ledger total $1.8466 of the $75 cap. Judging copies re-encoded without metadata and checked pixel-identical (RGB) to their sources: 0 mismatches over 24 files; grep for C2PA/"Made with Google"/openai in the judging folder: clean.
- Notes: fal originals carry C2PA/XMP credentials naming the maker, so judges must use the out/judging copies. Blind leak remains in originals' dimensions (2752×1536 = nano, 3840×2160 = GPT); the _640 files are uniform. The brief named native files k<P>-…; they are ka<N>-<model>_640.png. Sidecars and the ledger still name the `-0.png` files fal.mjs wrote (renamed to drop `-0`; regenerated sidecars name ka{3,5}-nb21-0.png).

## R2 · keyart judge (art director, thematic lens) · blind key-art ranking
- Files: samsara/docs/CHANGELOG.md (this entry only)
- What: blind-judged 12 key-art candidates in out/judging/keyart/ at full size and at 640x360 for thematic fit and hero iconicity; ranking returned to the lead as structured output. Order: HD, LN, MD, JW, FW, HO, UX, RE, PH, LH, XS; GP disqualified (gradient swatch strip under the play floor reads as UI chrome).
- Gates: viewed all 24 images plus _all.png and two quality-bar captures; no code run.
- Notes: JW and XS have non-diegetic rounded/ornamented picture frames; LH has the same dashed strip as GP at the bottom edge. Crop or regenerate before locking any of them.

## R2 · keyart-judge (pixel-craft lens) · blind ranking of master key-art candidates
- Files: samsara/docs/CHANGELOG.md (this entry only); scratch crops in the session scratchpad.
- What: judged all 12 blind candidates (out/judging/keyart) at full size and at 640×360, with 3× nearest crops of hero and enemy, as a lead pixel artist. Ranking HD > PH > LN > FW > UX > MD > XS > GP > LH > RE > HO; JW disqualified (ornamental picture-frame border with knotwork corners = non-diegetic chrome).
- Gates: none (judgement). Confirmed every _640 file holds exactly 48 colours.
- Notes: at the 48-colour pixelize the hero's cyan scarf collapses to grey in MD, RE and LH: the locked palette must reserve the soul-cyan ramp. GP and XS give the hero an anime face instead of the bone mask. Did not open main-ref/candidates or KEY.json.

## R2 · master-ref lock · PIXELGAME.jpg locked from blind judging
- Files: samsara/main-ref/{PIXELGAME.jpg, PIXELGAME_640.png, PIXELGAME_640.x3.png, PIXELGAME_640.palette.png, PIXELGAME_640.palette.json, ALT_1.jpg, LOCK.md}, samsara/docs/DECISIONS.md (D8), samsara/docs/STATUS.md (FAL spend line), this entry
- What: locked LN (ka1-gpt25, KA1, gpt-image-2.5 flare, no seed) as PIXELGAME.jpg (3840×2160, JPEG q95) on Borda 40.05 vs HD 39.05. HD was within 1.5 but not clearly less flawed (judges split 2–2), so it is kept as ALT_1.jpg (ka4-nb21, 2752×1536) for value architecture, hero kit and hub iconography. LOCK.md holds the Borda and per-judge table, the winner's flaws not to copy, and 6 sections of binding STYLE RULES (density, outline, palette, light, parallax/camera, proportions).
- Gates: PIL confirms JPEG RGB 3840×2160 and 2752×1536; pixelize gives a 640×360 image with 48 unique colours (isolated pixels 9.16%); D8 is 6 lines; `node tools/fal.mjs spend` reports $1.8466 of $75. No fal calls.
- Notes: the 48-colour palette kept only one pale cyan (#9ae0dd), shared by the scarf and the non-canon cyan belly, so palette.json is descriptive only (STYLE RULE 3.6: pin the reserved ramps). The judges' lenses J2 (lighting) and J4 (buildability) are inferred from their verdicts. STATUS P3 checkbox, blocker line and decisions table were not touched.

## R3 · engine architect · engine spine + binding architecture contract
- Files:
  - samsara/docs/ARCHITECTURE.md, samsara/docs/contract-requests.md (new);
  - samsara/index.html, samsara/src/main.js;
  - samsara/src/engine/core/{loop,rng,math,input,events,debug}.js;
  - samsara/src/engine/art/{pixelbuf,palette(generated),registry,materials}.js;
  - samsara/src/engine/render/{renderer,shaders,atlas,lut,layers}.js;
  - samsara/src/engine/phys/{tilemap,mover}.js, samsara/src/engine/world/{room,bake,camera}.js;
  - samsara/src/game/game.js, samsara/src/game/rooms/test/test_room.js;
  - samsara/tools/{check,determinism,perf,gen-palette}.mjs, samsara/tools/checks/core.mjs.
- What:
  - **Contract.** ARCHITECTURE.md sets file ownership for RENDER, PHYS, ART, SHELL and INTEGRATOR,
    and every public API: core, pixel contract, palette, materials, registry, renderer frame API,
    layer model, room format v1, collision, camera, entity, rig and clip, audio, UI and debug handle.
    It also sets the DOM-free, determinism and performance rules.
  - **Spine.** A real end-to-end build:
    - a fixed 60 Hz loop with hitstop and time scale;
    - keyed RNG forks;
    - action input with latch, buffer and script API;
    - the full `__game` handle;
    - a WebGL2 renderer: instanced atlas batch, G-buffer MRT with depth, 32 point lights,
      OKLab snap with self-pinned LUT and per-layer Bayer, margin present, HUD target, nine debug views;
    - the room format v1 parser and bake;
    - an integer mover with one-ways;
    - a follow camera;
    - a placeholder player and test room.
- Gates:
  - `node tools/check.mjs`: core.mjs 12/12 PASS, each with a negative control that failed as it should.
    The checks cover rng, forks, palette self-snap, palette-generated, bake determinism, mover walk,
    room format, dom-free, loop, input, events and exports.
  - `node tools/determinism.mjs`: PASS.
    - 10 checkpoints × 3 views identical across two fresh boots; seed 8 differs.
    - All 19 `__game` members present.
    - `final` has 0 off-palette colours; the `lit` control has 1651.
  - `node tools/capture.mjs --query "scene=room&room=test&seed=7" --script "right:50,jump:1,wait:20,shot:air,right:30,wait:40" --views final,albedo,normal,light --scale 2 --strict`:
    exit 0, no page errors. All 8 PNGs in out/captures/cap-* were looked at.
  - Extra captures, also looked at:
    - height, emissive and layer views;
    - a held jump;
    - `--page` mid-scroll. It matches `capture('final')` at 99.99% with the expected 1 px fraction shift; the unshifted control gets 81.9%.
  - `node tools/perf.mjs --gpu metal`: 60 fps, frameMs 16.67, simMs 0.03, 6 draw calls, 240/240 ticks.
- Notes:
  - **No look value has a Samsara verdict.** The test-room ambient was raised for legibility.
  - At `shot:air` the player has already landed, because a 1-tick jump tap is cut to about 10 px.
    The held-jump capture is in out/r3-spine/held-*.
  - **Contract requests.** cdp.mjs ENOTEMPTY, and the duplicate UI grey in DESIGN_LOCK.
  - **For PHYS.** The controller placeholder lives inside game.js. PHYS implements
    `src/game/player/controller.js` with the same signature, and the INTEGRATOR wires it.

## R2b · reference generator (VFX and UI) · S8 effects sheet, S9a HUD kit, S9b title screen
- Files: samsara/refs/raw/vfx-ui/{S8,S9a,S9b}-c{1..3}.png + .meta.json; rejected first takes S9a-c1-r0, S9b-c1-r0, S9b-c2-r0 (+ .meta.json); failed/S9a-c1-s4901-nomedia.meta.json; prompts/{S8,S9a,S9a-r1,S9b,S9b-r1}.txt; crops/<sheet>.annotated.png + .crops.txt for S8 and S9a; this entry
- What: wrote the three prompts from the KEYART_PROMPTS sheet plan (style sentence first; every cell filled with DESIGN_LOCK hex: hero soul_cyan/ink, ui wrath, light_* prayer-flag colours, panel_ink/panel_text, lotus_ice, butter_lamp, antique_gold; S8 ends with the element-sheet suffix on #0b0a12). google/nano-banana-2.1/edit, master PIXELGAME.jpg first, 2K, thinking high, seeds 4901-4903 (S8 1:1, S9a/S9b 16:9).
- Regenerated once each: S9a-c1 (seed 4901 returned no_media_generated, unbilled; seed 4911 drew the prompt's hex codes as card text; seed 4921 with a "hex codes are paint only" clause is clean); S9b-c1 and S9b-c2 (title lettering read as Latin letters and c1's wheel was not 8-spoke; seeds 4911/4912 with a stricter invented-glyph clause).
- Gates: every candidate viewed with Read. All S8 cells sit on flat near-black, no text; all S9a lettering is abstract glyphs; S9b-c2 and S9b-c3 show an 8-spoke wheel. This task cost about $1.05 (8 jobs with actual cost $0.73, 4 at the $0.0743 estimate).
- Notes: S9b-c1 (retake) still uses Latin-looking pseudo-letters that spell no word; prefer S9b-c3 or c2. S8 draws the double-jump ring as a perspective ellipse in all three candidates (rule 5.1 wants it edge-on). S8-c3's scale outlines overlap their effects. find-crops splits VFX into many fragments, so crop S8 on its 4×4 grid (512 px cells). Sidecars still name the `-0.png` files fal.mjs wrote (renamed to drop `-0` and upper-case the sheet id).

## R2b · reference generator (hero + hub NPCs) · S4a–S4d and S5 candidates
- Files: samsara/refs/raw/hero/{S4a,S4b,S4c,S4d,S5}-c{1,2,3}.png + .meta.json, S4a-PICK.png, *-rejected.png (+ .meta.json, kept for the record)
- What: three candidates for each of S4a turnaround, S4b 14-pose sheet, S4c run phase strip, S4d six masks + three weapons and S5 hub NPCs, all on google/nano-banana-2.1/edit at 2K, 16:9, with PIXELGAME.jpg as the first reference image. S4b–S5 also take S4a-PICK.png as the second reference. The prompts follow the KEYART_PROMPTS templates, with the style sentence first and the element-sheet suffix last; the hex values come from DESIGN_LOCK palettes.hero and palettes.hub. S4a-PICK = S4a-c2: closest to four heads tall, a pointed hood with no ears, a clean triangular hem and a readable profile. c1 is chibi (head about 1/3 of the height); c3 has ear-like hood points and a toothed skull mask.
- Gates: every candidate was looked at with Read. Rerolls (one each): S4c-c1 (two frames not in profile), S4c-c3 (poles crossing into neighbours), S4d-c1 (duplicated pole and cups) and S5-c1 (front view, all-stone smith). The rejected images are kept as *-rejected.png. The first S4b-c2 submit hit a network error with no request id recorded, and its retry returned 422 no_media_generated; a third submit with another seed succeeded. Spend for this category is about $1.45 (20 calls, 4 of them with no billable units reported), under the $2.50 cap.
- Notes for the critic: (1) S4d-c1 (reroll) still fails. The millstone appears twice and the twin sickles touch, so prefer S4d-c2 (cleanest; its Lamp-Bearer flame is warm, not cyan) or S4d-c3 (small items, cyan flame). In all three, the masks are 3/4 rather than strict profile. (2) Every S4b candidate draws idle and stillness facing front or 3/4, and some jump poses drop the pole. (3) S4c-c2 has five figures, not four; c1 and c3 (rerolls) have exactly four, in profile, with the pole angled up. (4) In S5 no candidate is a strict profile facing left. Only S5-c1 shows four arms (with two stone arms, not one), and S5-c3 hangs the lantern under the hat instead of putting it in place of the face. All S5 candidates draw an ornate European gilt mirror for Yid. (5) The model ignores the iron-shod tip and draws a grey cap on the ferry pole. (6) The sheets are cleaner and flatter than the master; judge them at 1× through pixelize. The files from fal.mjs came out lower-case (s4a-c1-0.png) and were renamed to the sheet ids; the sidecars' internal file paths still name the old files.

## R2b · reference critic (VFX and UI) · locked S8, S9a, S9b
- Files: samsara/refs/locked/{S8,S9a,S9b}.png + {S8,S9a,S9b}_game.png; S8.crops.png/.txt, S9a.crops.png/.txt; refs/locked/INDEX.md (3 lines); this entry
- What: judged all nine candidates cold against PIXELGAME.jpg / PIXELGAME_640.png and LOCK.md STYLE RULES. Picks: S8-c1 (cleanest cells, best dither, scale outlines do not overlap effects), S9a-c1 (most abstract glyphs, day counter uses a lamp, all HUD items present), S9b-c2 (truest 8-spoke Wheel with moon and spoke shadow on the water, waterfall, best hero/floor light). No regeneration: every pick scored 6 or more on every axis with no hard-rule break, so no fal spend.
- Pixelized: S8 to 304x304 (hero scale outline measured at about 215 px of 2048 = 32 game px), S9a and S9b to 640x360; all three viewed at 3x and survive (cyan, magenta and gold rings stay crisp).
- Crops: find-crops with --bg #0b0a12 (--merge 24 for S8 gives 25 items, one per effect plus the scale outlines; --merge 12 for S9a gives 43). Crop-to-item maps appended to each .crops.txt. Annotated crops were looked at.
- Deviations: see INDEX.md (S8 ring perspective ellipse; S9a two dialogue portraits; S9b foreground band about 20% and a few Latin-like glyph strokes).

## R2b · reference generator (mood shots B) · S1 Naraka, Gilded Wilt and Throne candidates
- Files: samsara/refs/raw/mood-b/S1-{foundry-floor,breaking-floor,ice-plain,terrace-garden,gate-of-dusk,throne}-c{1,2,3}.png + .meta.json; S1-foundry-floor-c2-rejected, S1-terrace-garden-c2-rejected, S1-throne-c1-rejected, S1-gate-of-dusk-c1-rejected (.png + .meta.json, kept for the record); this entry
- What: three 16:9 mood-shot candidates for each of six places (Naraka Foundry Floor, the Breaking Floor, Ice Plain; Gilded Wilt Terrace Garden, Gate of Dusk at sunset; the Throne boss arena). All used google/nano-banana-2.1/edit at 2K with PIXELGAME.jpg as the only and first reference, seeds 101/202/303 (rerolls 404). The prompts follow the S1 template with the style sentence first and every placeholder filled from WORLD_BIBLE §6.2/§6.3 and DESIGN_LOCK palettes.naraka/deva/hero hex. A fixed tail restates LOCK rules 5.1, 5.3, 1.2, 1.4, 6.4 and 3.2. The element-sheet suffix is not appended, because the plan scopes it to element sheets; mood shots keep full lighting. Exact prompts are in each sidecar's input.prompt.
- Gates: all 22 images were looked at with Read at 2K. The 18 kept candidates were pixelized to 640x360 / 64 colours in scratch (not in refs/); the hero reads at 1× in all of them. No candidate has text, enemies or a non-side view. Rerolls, one each: foundry c2 (copied the master's pot-and-jar foreground band, about 15%, a lantern-market leak), terrace c2 (diagonal receding stairs), throne c1 (halftone dot sky), gate c1 (deep 3/4 causeway). Reroll prompts add an "exactly edge-on floors, side-view stairs, Bayer bands not halftone" clause, and the gate reroll moves the gate into the far plane. Spend for this category is $1.65 (22 calls; 9 have no billable units, so the $0.0743 estimate is counted).
- Notes for the critic: (1) Nano Banana draws a 1–3 tile visible floor top in most candidates (rule 5.1), worst in ice-plain c1 (elliptical brazier pools), throne c1 reroll (deep floor, receding dais steps) and gate c2/c3. It is cleanest in gate c1 (reroll), terrace c2 (reroll), breaking-floor c1–c3 and foundry c2/c3. (2) The hero is drawn about 1/6 to 1/7 of frame height, not 1/10, in nearly every candidate (key art allows ≤1.5×; it reads well at 640). (3) The Throne is shown empty per the template's "No enemies"; Moha is not drawn. (4) The Gilded Wilt sleeping face and the fallen statue heads read as bearded or crowned worldly kings, not Buddha heads (§13 checked), but terrace c1/c3 and the throne/gate skies keep some halftone-like dot dither (rule 1.5). (5) Ice stays violet-blue in all Naraka cold shots; cyan appears only on the hero. (6) Suggested picks: foundry c3, breaking-floor c3, ice-plain c3, terrace c2, gate c1, throne c3. (7) fal.mjs wrote lower-case s1-…-0.png. The files were renamed to the sheet ids, and each sidecar's out_files was updated and carries a renamed_from note.

## R2b · mood-a reference generator · S1 mood shots (Ford Shore/Cloister, Wheel Court/Smithy, Lantern Street, Mirage Fountain Court, Hub of the Wheel, Mother's Larder)
- Files: refs/raw/mood-a/S1-{ford-shore,ford-wheelcourt,preta-lanternstreet,preta-miragefountain,hub-of-the-wheel,mothers-larder}-c{1,2,3}.png + .meta.json (18 kept); refs/raw/mood-a/rejected/ (12 first-pass candidates that were replaced).
- What: S1 template prompts (style sentence first, WORLD_BIBLE §4/§6.1/§7 content, DESIGN_LOCK hex ramps, LOCK style rules spelled out), nano-banana-2.1/edit at 2K 16:9 with PIXELGAME.jpg first; ALT_1 also attached for the first-pass Ford shots only. No element-sheet suffix, because the plan keeps full lighting for mood shots. 30 jobs, about $2.26 summed from sidecars.
- Gates: looked at every candidate at 1100 px wide and measured near-black bands at 640x360. 12 regenerated once: hero about 2x too big, wheel with 9-12 spokes and a halftone moon from ALT_1, round vignette framing on the Hub, near-copies of the master on Lantern Street, foreground band over 15% on the Larder. No text, no swatches and no cyan off the hero in the kept set.
- Notes: The preta and Wheel Court shots still carry a master-style row of pots along the bottom (9-10% band). The pennants on Ford flags carry pseudo-glyph marks (unreadable). Larder c2/c3 end in a plain black strip under the floor (about 14%). Hub c3 floor underside is 18% dark. Nothing locked or committed.

## R2b · reference sheets · S2 tile sheets (5) and S3 prop sheets (6)
- Files: samsara/refs/raw/tiles-props/{S2-hub,S2-preta,S2-naraka-iron,S2-naraka-ice,S2-deva,S3-hub,S3-preta,S3-naraka-hot,S3-naraka-cold,S3-deva,S3-wheel}-c<n>.png and their .meta.json sidecars, S3-wheel-c2-rej.png (+meta), prompts.json and prompts.mjs (the prompt builder), this entry
- What: 32 nano-banana-2.1/edit jobs at 2K, each with PIXELGAME.jpg as the only reference and a distinct seed. Tiles are 4:3 (4×3 grid, 2×2 special) and props are 16:9 (a row of 7–8). Prompts: the style sentence comes first, then concrete content and hex ramps from DESIGN_LOCK, and the element-sheet suffix comes last. **Deviation:** the suffix's outline clause is replaced with "no outlines, bevelled light and shade", per LOCK rule 2.2 (environment art is never outlined). After the first ice pilot came out as bevelled 3/4 boxes, the tile framing was changed to a flat cross-section, and every later tile candidate used that version. S2-naraka-ice-c1 is the only one on the old framing.
- Gates: each candidate was checked by eye (Read), and find-crops was run on all of them. Rejected: S3-wheel-c2-rej (rendered caption text), regenerated once as S3-wheel-c2. Flagged and kept: S2-hub-c3 and S2-deva-c1 (oblique top faces), S3-naraka-cold-c2 (cyan-tinted ice block, rule 3.2), S3-wheel-c1 (ghosted duplicate row), S3-deva-c2 (two rows, duplicate heads). S2-naraka-ice and S3-deva have 2 candidates each (budget). Spend for this category was about $2.42 (actuals from sidecars and ledger).

## R2b · reference critic (hero + hub NPCs) · locked S4a, S4b, S4c, S4d, S5
- Files: samsara/refs/locked/{S4a,S4b,S4c,S4d,S5}.png, *_game.png, *.crops.png, *.crops.txt, five lines in refs/locked/INDEX.md; regen candidates refs/raw/hero/{s4b,s4d,s5}-k{1,2,3}-0.png + .meta.json; this entry
- What: judged all 15 generator candidates cold against PIXELGAME.jpg/_640.png and LOCK STYLE RULES. S4a-c2 and S4c-c3 passed and were locked. Every S4b candidate (idle/stillness front-facing, dropped poles), S4d candidate (masks 3/4, duplicates, cyan flame) and S5 candidate (Kaal never four-armed or human-coloured, halo glow, European gilt mirror, right-facing) failed, so each was regenerated once (3 candidates each, nano-banana-2.1/edit 2K, refs PIXELGAME.jpg + S4a-PICK.png, plus a crop of S4a's profile view for S4b/S4d). Locked s4b-k2 (k1 and k3 rendered pose labels: rejected), s4d-k1 (masks drawn on the hero's hood in profile), s5-k3 mirrored so all NPCs face left. Pixelized each at hero = 32 px (S4d: head = 10 px; S5: Wen = 30 px), 32 colours; ran find-crops and inspected the annotations. Deviations are in INDEX.md.
- Spend: 9 calls, about $0.70 actual (ledger).

## R2b · reference critic (mood shots B) · locked S1 Foundry Floor, Breaking Floor, Ice Plain, Terrace Garden, Gate of Dusk, Throne
- Files: samsara/refs/locked/{S1-foundry-floor,S1-breaking-floor,S1-ice-plain,S1-terrace-garden,S1-gate-of-dusk,S1-throne}.png and *_game.png (640x360), six lines in refs/locked/INDEX.md; regen candidates refs/raw/mood-b/S1-<slug>-r<n>.png + .meta.json (15).
- What: judged the 18 generator candidates cold against PIXELGAME.jpg/_640.png and LOCK STYLE RULES, at source size and pixelized to 640x360/48c. Every sheet broke a hard rule in all three candidates (floor top faces of 10-30 px or oval light pools, 5.1; hero 55-65 px vs 48 max, 6.1; halftone sun halos on every throne, 1.5; black frames on foundry c1/c2 and gate c2; master pot band on breaking-floor c1; stray cyan heart on breaking-floor c3; Greek temples on terrace c3), so each was regenerated once with a sharpened prompt (hero 32 px, floor one straight line, flat light bands, no border, Bayer only, cyan only on the hero, plus a per-sheet fix). Locked: foundry r1, breaking r1, ice r2, terrace r1, gate c1 (regens drew deep floors), throne r2. Deviations recorded per sheet in INDEX.md. Breaking-floor game grid uses 64 colours because 48 dropped the soul-cyan.
- Spend: 15 nano-banana-2.1/edit 2K calls, $1.14 actual (ledger), under the $1.50 regen cap.
- Note: the regen sidecars were rebuilt from the ledger after a case-only rename (s1- to S1-) deleted them on the case-insensitive filesystem; inputs, request ids and costs are intact, raw output URLs are not.
- Also not in INDEX: only foundry shows cyan eye slits on the mask, the other five locks show dark sockets (rule 6.3, paint the slits). Near-black share of each _game.png (L<28, includes dark mid-plane, so an upper bound on the foreground frame): foundry 29%, breaking 24%, ice 18%, gate 16%, throne 12%, terrace 11%; foundry, breaking and ice likely exceed the 8-15% frame budget (5.3).

## R2b · reference generator (enemies + bosses) · S6 enemy sheets (3) and S7 boss sheets (4)
- Files: samsara/refs/raw/enemies-bosses/{S6-preta,S6-naraka,S6-deva,S7-mother,S7-coil,S7-moha,S7-knot}-c{1,2,3}.png + .meta.json; prompts/<sheetId>.txt (the full prompt sent); rejected/ (2 rejects).
- What: 7 sheets × 3 candidates on google/nano-banana-2.1/edit (2K, master PIXELGAME.jpg first; S6 at 4:3, S7 at 16:9; the plan gives no aspect). Seeds 101/202/303, plus regenerations 404 and 505. S6 is a 3×3 grid per realm (idle / wind-up with magenta rim / attack). S7 is 5 panels per boss (phase forms, a magenta wind-up panel, and a pearl defeat form). Sizes come from DESIGN_LOCK size_px ÷ 32.
- Gates: every candidate was Read. Rejected and regenerated once: S7-mother c1 (rendered text labels) and S7-coil c2 (duplicated rows, items touching). Corner samples: flat grey #c4–#d0 (slightly darker than #d4d4d4, but flat). find-crops on S6-preta-c2, S6-naraka-c1 and S6-deva-c1 separates every pose. Spend: 23 jobs, $1.58 actual (ledger result lines).
- Notes: DESIGN_LOCK sizes put most enemies at 0.5–1.75× the hero, which conflicts with LOCK rule 6.2 (1.5–2.5×). I followed DESIGN_LOCK as briefed; the lead should rule. Deva enemies carry gold halo rings (DESIGN_LOCK names "halo"), and the critic should judge deity-read. Some rooster combs read magenta. Sidecar "out" paths still show the pre-rename lowercase names. Stray 101-c101 / 202-c202 / 303-c303 .meta.json files in the folder are someone else's failed calls (422, $0); they were not made by this task.

## R2b · reference critic (mood shots A) · locked S1 Ford Shore, Wheel Court, Lantern Street, Mirage Fountain, Hub of the Wheel, Mother's Larder
- Files: refs/locked/S1-{ford-shore,ford-wheelcourt,preta-lanternstreet,preta-miragefountain,hub-of-the-wheel,mothers-larder}{.png,_game.png}, refs/locked/INDEX.md (6 lines), refs/raw/mood-a/critic-regen/ (18 regens + sidecars)
- What: judged the generator's 18 S1 candidates cold against PIXELGAME.jpg/_640; every sheet had a hard-rule break in all three (hero 50-60 px vs the 48 px cap of 6.1, oval pools/fountains or curved perspective galleries (5.1), rounded-corner frame (5.5), heavy pot band, anime face on the mask). Regenerated once (3 per sheet, master only, hero scale anchored to scene objects, sheet-specific fixes) and locked the best regen of each.
- Gates: pixelize 640x360 of all 36 images and looked at each; OKLab soul-cyan measure (cyan only on hero, god-ray tints low chroma); hero height by ruler crops; locks re-saved non-interlaced RGB, no existing locked file overwritten. Regen spend $1.38 of the $1.50 cap (18 jobs, nano-banana-2.1/edit 2K 16:9).
- Notes: pixelize at 48-96 colours drops the hero cyan in teal scenes (rule 3.6); each _game.png is a 64-colour snap with the soul-cyan cells pinned back from the unquantized grid. Heroes are still 41-58 px in the locks; painters paint 32 px. Known deviations per sheet are in INDEX.md.

## R2b · reference critic (tiles and props) · locked S2 ×5 and S3 ×6
- Files: samsara/refs/locked/{S2-hub,S2-preta,S2-naraka-iron,S2-naraka-ice,S2-deva,S3-hub,S3-preta,S3-naraka-hot,S3-naraka-cold,S3-deva,S3-wheel}.png + _game.png + .crops.png/.crops.txt; refs/locked/INDEX.md (11 lines); critic regens refs/raw/tiles-props/{S2-naraka-ice,S2-deva,S3-naraka-cold,S3-deva}-r{1,2,3}.png + .meta.json; this entry
- What: judged all 32 candidates cold against PIXELGAME.jpg / PIXELGAME_640.png and the LOCK.md STYLE RULES. Picks: S2-hub c1, S2-preta c2, S2-naraka-iron c2, S3-hub c3, S3-preta c1, S3-naraka-hot c2, S3-wheel c3.
- Regens: four sheets had a structural break in every candidate, so each got one regen round of 3. The rounds used sharpened prompts with realm-specific edge materials (no moss or roots on ice or marble), "flat stepped tones + Bayer bands", and explicit edge-on cross-sections.
  - S2-naraka-ice: 3/4 boxes, and moss and flowers on the ice. Locked r2; r1 was rejected for painting palette swatch strips.
  - S2-deva: turned classical balusters. Locked r3, which has a stupa-style railing.
  - S3-naraka-cold: the hot spring was a top-down oval. Locked r1.
  - S3-deva: two rows, a European crown, a Greek urn and a top-down lotus pad. Locked r1.
  - Cost: 12 jobs, $0.906 (sidecar actuals), under the $1.50 regen cap.
- Checks:
  - OKLab reserved-hue scan on every finalist: 0 to 10 px near soul-cyan, and under 0.01% near wrath magenta (fruit and rose).
  - Backgrounds are flat but measure #c2–#cd, not #d4d4d4.
  - No text in any pick.
- Pixelized at game scale, 48 colours (kcent), and viewed at 3×:
  - tiles from the 48 px strip width (about 10–11 source px per game px);
  - props from one anchor item each (forge 64, stall 80, furnace 80, frozen fall 96, canopy 64, door 80).
  - Everything survives at 1×.
- Crops: find-crops with `--merge 10` (4 for S3-deva) and `--shadows drop --min 200`. Each .crops.txt ends with a crop-to-item map that marks the shadow and petal extras. All annotated crops were looked at.
- Deviations (see INDEX.md):
  - Environment pieces carry a 1 px dark edge on every sheet (rule 2.2).
  - The props' relative scale is off. Target sizes are listed in the maps.
  - The S3-wheel spoke section still reads as a cart-wheel arc (rule 6.7).
  - The Preta soot floors are near-black (rule 6.4).
  - pixelize does not pin reserved ramps (rule 3.6).

## R2b · reference critic (enemies + bosses) · locked S6 ×3 and S7 ×4
- Files: samsara/refs/locked/{S6-preta,S6-naraka,S6-deva,S7-mother,S7-coil,S7-moha,S7-knot}.png + _game.png + .crops.png/.crops.txt; refs/locked/INDEX.md (7 lines); critic regens refs/raw/enemies-bosses/S6-deva-r{1,2,3}.png + .meta.json; prompt refs/raw/enemies-bosses/prompts/S6-deva-r.txt; this entry
- What: judged all 21 generator candidates cold against PIXELGAME.jpg / PIXELGAME_640.png and the LOCK.md STYLE RULES. Picks: S6-preta c2, S6-naraka c1, S7-mother c1 (heads in profile; c2's heads are 3/4), S7-coil c2 (only candidate with a lengthwise split head), S7-moha c2, S7-knot c1.
- Regen: S6-deva only. All three generator sentinels were Western plate knights with saint halos (6.6), so one round of 3 ran with a sharpened prompt (East-Asian palace lamellar, ring as a helm ornament, singer holds the ring in its hands). Locked r1 (seed 606). Cost: 3 jobs, $0.204 (sidecar actuals), under the $1.50 cap.
- Gates: every candidate and regen was Read. No text on any of them, and the backgrounds are flat at #c4-#cc. Finalists were pixelized at game scale (32 colours, kcent; no hero on the sheets, so each is anchored to one DESIGN_LOCK size_px, named in INDEX) and viewed at 4-6×. Locks were re-saved through PIL as non-interlaced RGB, and `file` confirms. find-crops was run with `--shadows all --min 400`, and every annotated PNG was looked at. Each .crops.txt ends with a crop-to-pose map.
- Notes: DESIGN_LOCK enemy sizes (0.5-1.75× the hero) conflict with LOCK 6.2 (1.5-2.5×), and this is unresolved. Moha keeps European throne and crown styling, and the Knot keeps magenta rooster combs; both are logged as repaint notes, not regens. pixelize does not pin reserved ramps (3.6).

## R3 · RENDER · renderer milestone 1 + milestone-2 lighting, shadows, atmosphere
- Files: src/engine/render/{renderer,shaders,atlas,lut}.js (deepened behind the same API), new
  src/engine/render/{look,lights,shading,lut-worker}.js, tools/checks/render.mjs, tools/fixtures/render-test.html,
  docs/contract-requests.md (4 entries).
- What: the passes are polar (16 R16UI rows, rebuilt only when dirty) -> G-buffer (G2 = layer, z) -> light (Lights
  UBO: 32 point/spot lights plus the sun) -> bloom (half-res, world-anchored, 2-4 level Kawase) -> composite -> snap
  (worker LUT) -> HUD -> present.
  - Light pass: material spec/gloss/rim/flags; polar shadows with skin and soak; sky-map sun with a lip soak.
  - Composite: far-layer saturation squash, per-layer fog with a horizon gradient, foreground darkening, sun
    shafts and dust in air, bloom before the snap, realm grade from DESIGN_LOCK light/fog, vignette.
  - Present: per-layer fractional shifts at Medium and High.
  - Room-static occluder mask and sky map are built on the CPU.
  - Tiers: low, med, and high (radiance cascades are a stub).
  - Context restore rebuilds every GL resource from CPU copies (the atlas keeps its sources).
  - Views: final lit albedo normal height emissive light shadow fog layer material occluder depth bloom.
  - Every look value is a URL override with "no blind verdict yet" (look.js).
- Gates:
  - `node tools/checks/render.mjs`: 6 PASS.
  - `--browser`: 9 more PASS. They cover views, palette, GPU-vs-CPU polar parity (0% rays off), polar dirty,
    no-lights control (light luma 44.5 vs 15.3), fresh-load determinism, context restore, and present low/med
    (100% match; unshifted control 80-82%).
  - `--perf` on Metal, GPU-synced: med 0.30 ms, low 0.21 ms, med with 32 lights and 16 moving shadows 0.48 ms
    (0.52 ms at 4K).
  - `capture.mjs --entry tools/fixtures/render-test.html --strict` exit 0 for all 14 views at med and at low, plus
    nolights and a pan strip. All captures were looked at.
  - `node tools/determinism.mjs`: PASS.
  - `perf.mjs --gpu metal` on the game: q=med and q=low both 60 fps, 240/240 ticks.
  - `check.mjs`: core/render/phys/world/art pass; anim.mjs (ART, in progress) fails.
- Notes: no look value has a blind verdict. Not built: far-layer caches, water, heat shimmer, a governor (q= pins
  the tier), light enter/exit fades, a 'ramp' partner mode, and radiance cascades. The LUT builds on the main thread
  on a cache miss; the worker only prefetches realm palettes. See contract-requests for the main.js and game.js asks.

## R2b · reference librarian · library index, contact sheet, palette check, README
- Files:
  - samsara/refs/locked/INDEX.md: one fix, adding the game grid to the S1-gate-of-dusk row.
  - New: samsara/refs/locked/_contact.png and samsara/refs/locked/README.md.
  - samsara/docs/STATUS.md: FAL spend line and P3 sub-items.
  - This entry.
- What:
  - INDEX.md has 38 rows and 38 locked ids, each exactly once. Every listed png, _game.png and crops file exists (checked with listdir, case-exact). Only gap: the S1-gate-of-dusk row did not name its existing _game.png.
  - _contact.png is 38 labelled thumbnails, derived from INDEX.md.
  - Palette check: each source was snapped to 32 colours at its _game size (outputs in scratch). Dominant colours, with the background removed, were compared in OKLab to the DESIGN_LOCK realm ramps and to the master palette, using the master's own drift (0.028) as the threshold.
  - README covers the sheet-to-piece map, file kinds, crop caveats, the deviation summary, open rulings and the palette verdict.
- Gates:
  - Index script: 0 missing, 0 duplicate, 0 extra.
  - _contact.png checked by eye with Read.
  - Drift flagged (ramp >= 0.028 or snap >= 0.04): S1-gate-of-dusk (0.045/0.053), S1-terrace-garden (0.031/0.040), S1-breaking-floor (0.029/0.042), S6-deva (0.028/0.043) and S2-deva (snap 0.043 only). S1-throne sits just under both lines. The cause is deva pink-lilac haze off-ramp, plus pure #000000 below ramp step 0.
  - Per-pixel soul-cyan band on the _game grids: 0.02-0.15% in S1 (the hero's size) and 0% in S2/S3/S5-S7.
  - Magenta band: 0.1-0.5% in S6-S8 wind-ups and Wrath effects.
  - `node tools/fal.mjs spend`: $17.5321 of $75.
- Notes:
  - Verdict: painters take every hex from DESIGN_LOCK ramps (LOCK 3.6) and use the sheets for value and placement only. No pure black in game.
  - No fal calls.
  - Rulings still open: scarf #2fd3e0 vs #7ff6ff, 8 vs 12 spokes, enemy size (DESIGN_LOCK vs LOCK 6.2), and pixelize --pin.

## R3 · art-kit + animation builder · painting kit, 3 materials, previews/sheets, rig + clips, motion tools
- Files: src/engine/art/{pixelbuf.js (extended), kit.js, preview.js, pieces.js, index.js, painters/{index,masonry,moss,earth,wood}.js},
  src/engine/anim/{rig,clips,ik,springs,chain,hero,index}.js, tools/sheets.mjs, tools/motion/{motion.py,render-clip.mjs},
  tools/checks/{art,anim}.mjs, tools/fixtures/rig-test.html; appended docs/contract-requests.md (2 entries).
- What: PixelBuf gains thickLine/arc/stamp/cleanup/exterior and an outer-only outline; kit.js = cluster tones, block
  tones, ramp stepping, stamps, surfaceOf() distance fields (up/dn/lf/rt, dist, distOut, sky, roofed, tops/undersides);
  material-painter registry + tile adapter; masonry, wet earth with moss cap + roots, old wood planks (hub + preta);
  Node preview (albedo/lit/snapped/normal/height/emissive/material, key in front); contact sheets at 1x/4x with --ref;
  side-view rig (FK on quantised world angles with 4 deg hysteresis, 2-bone IK, closed-form springs, verlet scarf,
  analytic capsule/ellipse/poly/stamp/chain parts, near/far, separation, cleanup, outer outline, flash, skeleton-mirrored
  facing), clip format + animator + layers; PLACEHOLDER 32 px hero with idle (4x10) and run (10x2) authored as foot
  keys + IK; tools/motion probe/extract/sheet/segment/loop/pose/retarget/overlay + render-clip (6-colour mannequin).
- Gates: `node tools/check.mjs` all 7 files PASS (art 7 checks, anim 8; the checks that stand for something seen carry
  a control that must fail: bake determinism, cluster texture, outline, preview key, palette, run strides, foot plant,
  angle flicker, rig determinism, facing flip, layers visible). `node tools/sheets.mjs`: overview, masonry, earth,
  wood and the hero frames looked at (backwall/tiles/kit only in the overview). rig-test.html strip
  (`capture.mjs --entry tools/fixtures/rig-test.html --query clip=run --script "shot:f0,strip:10:2:run" --strict`) looked at.
  Tile adapter through the real bakeRoom(test room): byte-identical twice, seed 8 differs, 0.4-1.0 s synchronous, looked at.
  Motion e2e on a rendered mannequin clip: loop finds the 20-tick period; pose+retarget mean world-angle error 25.7 deg
  (spine 8, legs 15-33, arms 24-60: a draft, arms unreliable). Smoke clip s5c: probe/extract/sheet/segment(median)/loop
  ran, but the mask only catches the hero's glowing scarf trail, so its loop result is meaningless.
- Notes: nothing is wired into the running game yet (see contract-requests: TileCtx surface, integrator wiring).
  The mannequin now has SIX colours (near arm/leg, far arm/leg, torso, head): animation-motion.md §4.2's fal prompt must follow.
  Ungated but running: crossfade blending, runtime solveIK, hem lag, hurtKick. Not supported yet: hurtDir in applyLayers,
  rootMotion, pose stamp variants. Hub wood uses faded_maroon, hub moss is mist_silver lichen.
  Look values (material tones, moss amounts) have no blind-A/B verdict. refs/locked has no tiles/props/hero sheet, so
  no material or hero has a reference match.

## R3 · SHELL · scenes, pixel fonts + UI kit, WebAudio engine, save/settings
- Files: src/engine/ui/{font,typewriter,icons,ui}.js, src/engine/audio/{synth,audio,tracks}.js, src/game/game.js (rewritten, same createGame shape + cheats), src/game/scenes/{manager,play,title,death,menus,lines,hub_room}.js, src/game/{save,settings}.js, tools/checks/shell.mjs, tools/fixtures/ui-test.html; appended to docs/contract-requests.md
- What: scene manager (title -> hub -> room days -> death [taken 40 f / six realm-lights 180 f / rising 60 f] -> hub rebirth with Bo), sim-tick fades as a Bayer dither veil of panel ink (palette-safe, visible in captures), pause menu + settings panel driven by DOM keys outside the tick (harness pauses never show it); fonts painted in code (3x5 small, 5x7 body with lower case, descenders, — – − × § ° · → and composed diacritics, 11 px carved display face in 5 styles, Scale3x-bevelled logo); UI kit (wrapped text, panels, bars, heart-light orb = HP radius, icons, choice cards, typewriter dialogue, menus, key caps, toasts); WebAudio engine (gesture-only unlock, master/music/sfx/ui/ambience buses + limiter + duck, 24+6 voice pool, token bucket, 26 seeded synth recipes, 8 ambience beds, manifest-gated streamed music, mute=1 builds nothing); versioned save with migration + corrupt-save quarantine; settings with volumes/shake/flashes/telegraphs/scale/quality/bindings (pad interact = 12).
- Gates: `node tools/check.mjs` -> all 7 check files pass (shell.mjs: 12 checks, each with a control, incl. offline WebAudio render of every recipe, UI palette discipline, scene flow); `node tools/determinism.mjs` -> PASS (room scene with the new HUD, 0 off-palette, seed 8 differs); `capture.mjs --entry tools/fixtures/ui-test.html ... --strict` and `capture.mjs --query "scene=title&seed=7" ... --strict` -> exit 0, PNGs in out/r3-shell/ looked at.
- Notes: the default scene is now the title (HARNESS default); tools that omit `scene=room` see the title. The placeholder player/controller moved to scenes/play.js; INTEGRATOR passes `createController` / `rooms` to createGame (contract request). Scale/quality settings apply on reload until RENDER adds setters. NPC bodies `shell.npc.bo|wen` and the 60x24 hub room are placeholders.

## R3 · physics + world builder · mover, solids, hitboxes, verlet, particles, validator, bake, camera, transitions, controller
- Files: src/engine/phys/{mover.js (rewritten, API kept), tilemap.js (+hazardTouch), solids.js, hitbox.js, verlet.js,
  particles.js}, src/engine/world/{bake.js (+outputs, TileCtx.map/room, registerSurfacePainter), camera.js (rewritten,
  API kept), validate.js, transition.js}, src/game/player/{controller.js, tuning.js}, tools/checks/{phys,world}.mjs,
  tools/fixtures/phys-test.html; answered 1 and appended 4 entries in docs/contract-requests.md.
- What: integer mover with sub-pixel remainders, corner correction, auto-mantle / dash nudges, wall sensors and moving
  solids that push, carry and squish (one-way solids lift); hit/hurt boxes with teams, per-attack hit-once sets,
  i-frame hook, longest-hitstop event and knockback; deterministic verlet (ropes, chains, banners, wind, puffs, tile
  collision); seeded SoA particles with presets drawn via renderer.particle; room validator (reachable exits through a
  tile movement graph incl. wall-jump shafts, paired doors, spawn standable) beside parseRoom's format rules; bake now
  also returns collision, grouped markers, 8 parallax plane descriptors and chunk descriptors; camera with committed
  look-ahead, dead zone, platform snapping band, fall look-down, look up/down, zones, arena lock, whole-pixel shake and
  a final clamp so the rendered view never leaves the room; door exit -> next room handshake (11 / 2 / 14 ticks);
  the movement controller with every DESIGN_LOCK movement number and 17 animator state names.
- Gates: `node tools/check.mjs` all 7 files PASS (phys 13 checks, world 7 checks, each with a control that must fail;
  controller-drop-in drives a play.js-shaped body with play.js's own partial TUNING and NULL_INPUT in the test room;
  jump numbers match DESIGN_LOCK's DERIVED values within 1 px / 1 f: 67.8 px, apex f21, land f39, cuts 10/20/34/48 px,
  flat 91 px, double +44 px); `node tools/determinism.mjs` PASS on the real game; real-game capture
  `node tools/capture.mjs --query "scene=room&room=test&seed=7" ... --strict` exit 0 (looked at);
  `node tools/capture.mjs --entry tools/fixtures/phys-test.html --query seed=7 --script <24-shot course> --views
  final,debug --out out/r3-phys/course2 --strict` exit 0 (the script is in the fixture's header comment); all 25
  final and 25 debug frames looked at through contact sheets out/r3-phys/sheet2-{final,debug}-*.png, and the real-game
  frames through out/r3-phys/sheet2-game-*.png. All browser gates were re-run after the last source edit.
- Notes: the controller, transitions, validator and camera zones are NOT wired into the real game yet (contract
  requests to INTEGRATOR and SHELL). Camera defaults follow DESIGN_LOCK (deadzone 16, flip 24), not the brief's 24 / 32
  (lead ruling requested). Fixture course stations are reached partly by teleport (tp()) and the shaft by a scripted
  climb bot (bot()) driving the same input path; the bot and tp are fixture-only. out/r3-phys/{probe-*,course/,game/}
  are stale first runs (a cleanup rm was refused by the sandbox); course2/ and game2/ are current.

## R2c · motion bake-off worker · run-clip model bake-off (animation-motion.md §6.4)
- Files: samsara/refs/motion/BAKEOFF.md; samsara/refs/motion/run/** (stills + sidecars, per-route frames, sheets, crop sheets, track/loop/metrics/keypoints/clip JSON, overlays, Hunyuan raw JSON, BAKEOFF-rig-strips.png); samsara/refs/video/run/*.meta.json (+ gitignored mp4); samsara/out/motion/bakeoff/** (untracked helper scripts: canon.py, pose2.py, analyze.py, hunyuan_proj.py, cropsheet.py, ovcrop.py, bones.py, kperr.py, chain.sh, prompts, request bodies).
- What: made costume and colour-coded mannequin run stills (nano-banana-2.1/edit), generated the run on H3 Max (mannequin seeds 101/202, costume; start = end), FLUX 3 Max keyframes-to-video (mannequin, A/P/B pins, seeds 101/202) and Hunyuan Motion (dict output, projected to a side-view mannequin), ran tools/motion probe/extract/sheet/segment/loop/pose/retarget/overlay on each, and judged the routes. Pick: FLUX 3 Max keyframes on the mannequin for cycles; H3 Max start = end as the cheap fallback; costume clips for cloak/scarf reference only; Hunyuan as a cheap extra locomotion source.
- Gates: every sheet, crop sheet and overlay was looked at; class-aware loop, camera and colour metrics per route (metrics.json); extraction error against Hunyuan truth: tool pose 4.6 % of H median, pose2 3.4 %; retarget stride check 23.3 <= 24.0 OK; all extracted clips render through render-clip.mjs. Spend $2.6152 of the $5 step cap (sidecars).
- Notes: tools/motion needs two fixes before production (owner ART). Either generate stills in rig proportions (legs about 0.47 H; the R2c stills are about 0.35 H) or fix the tool: (1) `segment --classes mannequin` mislabels anti-aliased limb edges (stray hands at the feet): snap/open class masks first, as canon.py does. (2) `pose --from mannequin` places knees/elbows from fixed profile lengths, so they land off the limb on generated mannequins and its bone-length flags are near zero by construction: use mask geometry, as pose2.py does. Silhouette `loop` picked the half stride on 2 of 6 clips; use the class-aware score. fal.mjs `run` does not upload local paths nested in `keyframes[]`; upload first. Hunyuan's motion_json format is now documented in BAKEOFF.md. FLUX price rises from $0.1105/s to $0.17/s on 2026-12-08.

## R3 · INTEGRATOR · one test room running every module
- Files: src/main.js, index.html, src/game/rooms/{index.js,dressing.js,fx.js,test/test_room.js,test/test2_room.js}, src/game/hero_view.js;
  small commented fixes: src/game/scenes/play.js (hooks marked INTEGRATOR), src/game/game.js (stubs), src/engine/world/room.js (env key/sun/bloomK),
  src/engine/world/bake.js + src/engine/art/materials.js (MAT.FIXTURE sconce), src/engine/render/atlas.js (no per-frame src alloc),
  tools/cdp.mjs (cleanup retry), tools/checks/world.mjs (validate test+test2); docs ARCHITECTURE/STATUS/contract-requests answers.
- What: wired PHYS controller + validateWorld + findExit/doorEntry + camera zones, ART painters + rig (state→clip machine with placeholder air/dash/wall/hurt poses,
  clip footsteps), RENDER context restore + LUT prefetch + per-room sun, verlet banner/chain lamp + particles (land/step dust, dash embers, torch embers, motes),
  room dressing (FAR0 sky, FAR2 towers, FRONT tufts, FG silhouettes, rune glyph); test room → test2 → back through paired doors.
- Gates: node tools/check.mjs 7/7 PASS; node tools/determinism.mjs PASS (and with x=1236 across the door into test2); capture.mjs --strict 17-shot course
  x 5 views (out/r3-int/course) exit 0, all looked at via contact sheets; title→room flow capture (out/r3-int/flow); perf.mjs --gpu metal 60 fps 240/240 ticks,
  simMs 0.1 renderMs 0.18; GPU-synced bench 0.28 ms/tick+frame med, 0.21 low; controls: sunk=0 shaft luma 43.8 vs 53.1, q=low shadow black px 0 vs 15291,
  no-input SFX requests {} vs jump/land/dash, context loss hash identical after restore.
- Notes: perf() frameMs reports the rAF interval (16.67 at vsync), not work time. Hero is very dark on hub stone; hub masonry and back wall share tones (ART).
  HP resets on room enter (SHELL). The torch light shows a dark ring around its flame in the light view (also in RENDER's fixture).

## R3 · verifier (code reviewer, correctness) · src/** + tools/** review
- Files: docs/reviews/round-3/code.md (new); scratch out/verify/code-{coyote,unpause-latch,particle-emissive,oneway-rise}.mjs, out/verify/code-check.log, out/verify/backz/*.png. No engine file edited.
- What: read core, render (renderer, shaders, lights, atlas), phys, world, game shell, controller, hero view, room fx, audio and the harness tools for bugs that will bite later. 1 blocker, 4 major and 12 minor findings, each with file:line and a fix; a 'Not reviewed' list says what was not covered.
- Gates: node tools/check.mjs 7/7 PASS. capture.mjs --strict light view, default vs backz=-24 (both PNGs looked at): the default has black discs at the torches. code-oneway-rise.mjs: a one-way 4 rows up gives a land at vy -104 while rising; the control (no platform) gives 1 land. Real-browser repro of the pause-menu input leak: Esc, ArrowDown, Space, Esc, Esc makes the hero jump; the control (Esc, Esc) does not. Particle emissive: 1 distinct byte written over a life vs 21 for the e/255 control. Coyote window measured at 5 airborne ticks (spec 6). parseFlags('?seed=7').q === 'med', so the saved quality is overridden.
- Notes: BLOCKER (RENDER): shaders.js:299 uses lp.z - backZ, but §4.6 says + backZ, so back walls go black under torches. MAJOR (PHYS): mover.contacts sets grounded on a one-way while rising (add vy >= 0). The other majors are as follows. (1) SHELL: game.js syncPause must call input.releaseAll() on an Esc resume. (2) INTEGRATOR: main.js must read the raw ?q=, because parseFlags defaults q to 'med' and the saved Quality is dead. (3) PHYS + INTEGRATOR: particles.js and fx.js pass emissive 0..255 to renderer.rect/particle, which take 0..1. Core is frozen, so dom-free scan coverage and input.bind need lead/contract requests.

## R3 · verifier-render · render-correctness review
- Files: samsara/docs/reviews/round-3/render.md; scratch only under samsara/out/verify/ (render-probe.mjs, render-analyze.py, render-analyze2.py, diff.py, sheet.py, render/*.png)
- What: captured render-test.html and the test room in final/lit/albedo/normal/height/emissive/light/shadow/fog/layer at --scale 2 and looked at all of them; measured 1 px pan anchoring, tick+1 stability, present vs capture, chunk seams, margin.
- Gates: capture.mjs (fixture + room, --strict) exit 0; probe: anchoring 705/1787 mismatches default → 0/0 with vignette=0&foggrad=0 (controls 27198/27993); present vs capture 0 mismatches (±1 offsets 31614+); same-tick rerender 0 px.
- Notes: BLOCKER F1 shaders.js:299 subtracts backZ from light z (spec says add) → dark donut around every torch/glow on back walls. F2 vignette + fog band are screen-space before the snap → fixed contour ellipse that crawls on pans. F3 dark-value snap loses hue (ochre → slate) and posterises. F5 frames far darker / flatter than the Emberwick bar.

## R2c · ART (motion refs) · needle-neck preta: idle sway, lunge-bite, hurt, death
- Files: refs/motion/preta/stills/ (costume-idle/windup/attack.png composed from locked S6-preta crops #1-#3 by out/motion/preta/compose.py, belly-anchored on one ground line; costume-sway/hurt/kneel/dead and mannequin-idle/sway/windup/attack/hurt/kneel/dead from nano-banana-2.1/edit, sidecars beside them); refs/video/preta-{idle,lunge,hurt,death}/ (mp4 gitignored, meta.json tracked); refs/motion/preta-{idle,lunge,hurt,death}/flux3max-kf-mq-s101/ (frames, sheet, crops, track, loop/metrics, keypoints.json + keypoints-tool.json, overlay + overlay-crop with the neck chain in cyan); refs/motion/preta-<clip>/preta-<clip>.draft.json; refs/motion/preta-<clip>/render/ (render-clip strips, 1x shifted included); refs/motion/PRETA-rig-strips.png. Scripts (gitignored): out/motion/preta/{compose,canon7,pose_preta,build_draft,specs,mkreq,ovneck}.py.
- What: the bake-off route (FLUX 3 Max keyframes-to-video, 720p 5 s, audio off, reasoning low, seed 101) on a colour-coded mannequin with a 7th class, a green (#20c040) neck. Pins: idle I@0 S@20 I@40 S@60 I@80 S@100; lunge I@0 W@24 W@34 A@40 A@54 I@90 I@110; hurt I@0 I@6 H@10 I@34 I@60 H@64 I@88; death I@0 H@6 K@30 K@38 D@62 D@100. Chain: probe, extract, sheet, canon7, segment --classes mannequin, loop (+ class-aware analyze.py), pose (tool) and pose_preta.py (pose2 geodesic limbs, leg roots nearest the torso, 5-point neck chain), retarget (tool, idle) and build_draft.py (motion.py world_angles/to_local on chosen frames + ticks), overlay, render-clip.
- Timing (no enemy clip table exists, so player rows + DESIGN_LOCK enemy numbers): idle 4x10 = 40 loop (window f2-41, class-aware IoU 0.96); lunge-bite 56 ticks = wind-up 4+6+6+8 = 24 (telegraph 400 ms) + strike 2+4 (hitbox 24-30) + hold 12 (gameplay holds 40 f on a miss) + retract 4+4+6; hurt [3, 11] = 14 (enemy hitstun 14 f); death 9 frames [4,4,6,6,8,8,10,12,30] = 88.
- Gates: every sheet, crop sheet and overlay looked at. Camera static on all 4 (border drift <= 1.06 grey levels, ground row fixed except the death collapse). Profile held, no turn to camera, no reroll needed. Spend $2.80 of the $4 item cap (11 stills $0.59, 4 FLUX $2.21, sidecars).
- Notes: (1) The drafts are angles on humanoid.v1 plus a proposed `chain.neck` {len, rot[4], head_world} per pose; humanoid.v1 has no neck chain and its leg/arm lengths do not match the preta (short legs under a wide belly), so the magenta rig sticks in the overlays overshoot the ground; a needle_neck rig is needed (ART). (2) The lunge clip over-extends the neck to ~1.6x between the hold pin and the retract (f68-84) while the body returns to stand; skipped in the keys, but it is closer to the DESIGN_LOCK 64 px reach than the sheet's pose. (3) The hurt still came back ~20% larger than idle (edit drift), so the hurt key root is a little high. (4) Lying death keys (k6-k8) and idle k1 far leg are approximate; idle k1 far leg is interpolated (occluded by the near hand). (5) No costume video was made (the preta has no cloth); the costume stills are the painter references. (6) Importing motion.py rewrote tools/motion/__pycache__.

## R2c · ART (motion refs) · player hurt and death
- Files: refs/motion/hurt/stills/ (costume-ready, costume-recoil, mannequin-ready, mannequin-recoil) and refs/motion/death/stills/ (costume-kneel, costume-collapse, mannequin-buckle, mannequin-kneel, mannequin-collapse), all nano-banana-2.1/edit with sidecars; refs/video/{hurt,death}/ (mp4 gitignored, meta.json tracked); refs/motion/{hurt,death}/flux3max-kf-mq-s101/ (frames, sheet, crops, track, loop, keypoints.json tool / keypoints2.json pose2 / keypoints3.json pose3, overlay3 + overlay3-crop, tool-retarget.report.json); refs/motion/{hurt,death}/h3max-costume-*/ (frames, sheet, track, loop); refs/motion/hurt/hurt.draft.json, refs/motion/death/death.draft.json; refs/motion/<clip>/<clip>.draft.strip-{shifted,shifted-4x,albedo-4x}.png (render-clip). Scripts (gitignored): out/motion/hd/{chain.sh,gate.sh,ov.sh,pose3.py,draft.py,groundfix.py,drafts.sh}.
- What: the bake-off route (FLUX 3 Max keyframes-to-video, 720p 5 s, audio off, reasoning low, seed 101) on the colour-coded mannequin; mannequin keys chained from one mannequin-ready still made from the costume-ready still (rig proportions asked for: head ~1/5 H, legs ~1/2 H). Pins: hurt R@0 H@5 R@30 R@60 H@65 R@90 R@120 (two takes); death R@0 R@6 B@18 K@42 C@78 C@120. Free still gate before video (canon, segment, pose, overlay on each key; feet on one ground line, rows 682-686). Chain: probe, extract, sheet, canon.py, segment --classes mannequin, loop, pose (tool) + pose2 + pose3, draft.py, groundfix.py, overlay, render-clip.
- Timing (DESIGN_LOCK player.animations): hurt keys f7 (recoil peak) and f11 (stagger) at [3, 8] = 11 ticks; death keys f14,20,28,36,42,50,57,61,66 at [4,4,6,6,8,8,10,12,30] = 88 ticks, events knees_down @20 and dissolve @58 (proposed). Ground and scale from the standing frames only (hurt f1-3, death f1-12: scale 0.0616). For comparison the tool's retarget on the death window gives scale 0.0713 (+16%, median of kneeling frames), uniform 9-10 tick keys and 217 bone flags; on hurt it picks f5/f13 (start and end, not the peak).
- Gates: every sheet, crop sheet, overlay and strip (albedo 4x and 1x shifted) looked at. Both FLUX clips: camera static, strict profile, no limb morph, no reroll. Rig render: every key's lowest non-scarf row on the idle sole row 44 after groundfix (before: hurt 45, death 46-47). Costume clips (H3 Max, secondary-motion reference only): hurt start=end came back near-static (rerolled once as a 2 s start->recoil clip: jolt at f37-45, but it lifts off the ground like a leap); death s101 rides the pole like a broom mid-fall (rerolled once as s202: pole drops, crouch-kneel, collapse; mask turns slightly toward camera after f97). Spend $2.96 of the $4 item cap (9 stills $0.50, 2 FLUX $1.11, 4 H3 $1.36; sidecars).
- Notes: (1) motion.py pose and the bake-off pose2 put neck/shoulders at the hip on kneeling and collapsed frames (they scale from the current figure height); out/motion/hd/pose3.py reads neck, shoulder and hip from class-mask topology and lands them on every death key. (2) draft.py uses motion.py's own world_angles/to_local with chosen frames, DESIGN_LOCK ticks and standing-frame scale. (3) Death root x: the video slides the kneeling figure ~138 src px (8.5 rig px) back between f46 and f66 toward where the collapse still sat; from f42 root x keeps the near knee planted. (4) Root y: humanoid.v1 legs are not the mannequin's, so angle-only keys sank 1-3 px; groundfix.py raised each key until its lowest non-scarf row sits on row 44. On the kneel keys this lifts the hip (k4 -14.4 vs k5 -12.6); an IK pass on the knees would be better (animator). (5) motion.py overlay sizes the magenta rig per key from hip height / root y, at rig proportions, so the sticks are smaller than the mannequin; compare angles, not positions. (6) Head and neck angles are not measured (BONES has no head), so the hurt head-throw and death head-bow come only through the spine; key them by hand. Hurt k1 far arm dropped (ghosted at f11). (7) The FLUX hurt clip added an unpinned third hit at f107-113. The kneel still drew the head ~20% larger, visible in death f44-56. (8) Final death pose is a folded-forward kneel on forearms (compact, all classes readable), not prone. (9) tools/motion/__pycache__ was already modified before this item; reruns here used no-bytecode.

## R2c · ART (motion refs) · player skill_cast, dash, stillness
- Files: refs/motion/stills/ (costume-{idle,cast,dash,stillness} from PIXELGAME.jpg + S4a + S4b crops #12/#6/#13; mannequin-stand from costume-idle in rig proportions, then mannequin-{cast-windup,cast-release,dash,dash2,dash-lean,dash-settle,stillness} chained from it; nano-banana-2.1/edit, sidecars beside them; _mannequin-keys.png, _dash-keys.png); refs/video/{skill_cast,dash,stillness}/ (mp4 gitignored, meta.json tracked); refs/motion/{skill_cast,dash,stillness}/<route>/ (frames, sheet, crops, track, loop, metrics, keypoints.json tool / keypoints2.json pose2, overlay-draft + overlay-draft-crop); refs/motion/stillness/h3max-costume-s101/ (frames, sheet, crops, track, loop); refs/motion/<clip>/<clip>.draft.json; refs/motion/<clip>/<clip>.strip-{shifted,shifted-4x,albedo-4x}.png (render-clip); refs/motion/R2c-csd-rig-strips.png. Scripts (gitignored): out/motion/r2c-csd/{still.sh,mkreq.py,chain.sh,draft.py,tile.py,spec-*.json}.
- What: the bake-off route (FLUX 3 Max keyframes-to-video, 720p 5 s, audio off, reasoning low) on the colour-coded mannequin. Pins: skill_cast S@0 S@8 W@28 W@36 R@46 R@60 S@96 S@120 (s101); dash S@0 S@8 D@20 D@44 B@58 B@64 S@90 S@120 (s101, rejected: hard cut stand->lunge at f16-17 and an invented deep squat f70-86), rerolled as S@0 S@6 L@14 D@22 D@40 B@50 B@56 S@72 S@96 S@120 with a new lean still (s202, kept); stillness T@0 T@60 T@120 (s101). Costume secondary-motion reference: H3 Max start=end costume-stillness, 768P 5 s, expansion off. Chain: probe, extract, sheet, canon.py, segment --classes mannequin, loop + analyze.py, pose2.py (+ tool pose), draft.py (motion.py retarget on chosen frames, then clip-table ticks/events), overlay, render-clip.
- Timing: skill_cast = DESIGN_LOCK mask_skill [4,3,3,3,3,16] = 32 (table 4,3,3|3,3|16), keys f17,19,25 | 45,49 | 79, events hand_glow 0-10 (proposed: pose emis is a per-part multiplier and the arm parts have base emis 0) and spawn @10. dash = table 2, hold, 3+3 (LOCK [2,hold,6], same total), hold = dash_duration 10 (frame flagged hold:true), keys f16,24,46,50, afterimage @2,5,8; root x 0 (72 px travel is physics). stillness = LOCK 6x8 = 48 loop, keys f1,21,41,61,81,101.
- Gates: every still, sheet, crop sheet and overlay looked at. Camera static on all clips (border drift <= 1.19 grey levels; centroid-x ranges of 20/95 px on skill_cast/dash are the step and the lunge, ground row fixed except lifted feet), strict profile, no turn, no limb morph inside a clip. Spend $3.29 of the $4 item cap (12 stills $0.68, 4 FLUX $2.21, 1 H3 $0.40; sidecars).
- Notes: (1) FLUX cuts rather than in-betweens between a held pin and a distant pose (skill_cast f16->17 and f44->45, dash take 1 f16->17); a pinned in-between still (dash lean) fixed it on the reroll, so pin every phase change. Unpinned gaps over ~20 frames invent motion (dash take 1 squat f70-86, dash v2 crouch f77-92); the keys avoid them. (2) Stillness is a held pose: one slow breath over 5 s, head top moves 4 px of 560 (0.2 px at 32 px), so the 6 keys are near-identical; at 48 ticks a filmed breath would run 6x fast. Breath, cloak settle, scarf float and heart pulse belong to procedural layers; the costume H3 clip shows them (scarf drifts, heart pulses, profile and closed eyes held). (3) Both dash lunge stills came back oversized (mannequin-dash ~1.3x, unused; mannequin-dash2 kept, head-area ratio 1.42 at f24, 1.28 at f46, 1.07 at f50 vs standing). motion.py retarget also took scale 0.066 from the crouched window; dash roots recomputed with the standing scale 0.0591 and divided by sqrt(head-area ratio) (lunge root -10.2 vs stand -12.9), angles unchanged; recorded in source.scale_from. (4) Dash arms are swept back (generic dash); S4b #6 holds the pole forward in both hands, so the animator pass should take arms from the weapon socket. skill_cast casts with hand_n, the weapon socket (the costume-cast still moved the pole to the far hand): cast with the far arm or park the pole. (5) Overlays: dash lunge keys show the magenta retargeted legs off the green detections (as in the bake-off on overlapping legs); stillness far arm is occluded (elbow_f/hand_f coincide); skill_cast k5 far arm is a guess. (6) Another worker shares out/motion/r2c/ and overwrote my chain.sh there mid-run; my scratch moved to out/motion/r2c-csd/. refs/motion/dash/flux3max-kf-mq-v2-s202/crops-{1-60,61-121}.png came from that worker's chain run on my clip.

## R2c · ART (motion refs) · ferry-pole combo atk1, atk2, atk3
- Files: refs/motion/atk/stills/ (costume-r, costume-w1 (rejected) / costume-w1b, costume-ready (= C1 thrust), costume-w2, costume-c2, costume-w3, costume-c3; mannequin-r, mannequin-w1b (rejected: two poles, extra leg) / mannequin-w1c, mannequin-c1, mannequin-w2, mannequin-c2, mannequin-w3, mannequin-c3 (rejected: same as C1) / mannequin-c3b; _costume-keys.png, _mannequin-keys.png; nano-banana-2.1/edit sidecars beside them); refs/video/atk/ (mp4 gitignored, meta.json tracked); refs/motion/atk/{flux3max-kf-mq-s101, flux3max-kf-mq-s202, h3max-mq-atk2-s101, flux3max-kf-costume-s101}/ (frames, sheet, track, loop, keypoints.json tool / keypoints2.json pose2 / keypoints3.json grip-fixed, pole.json); refs/motion/atk{1,2,3}/atkN.draft.json (+ retarget raw and report, overlay, overlay-crop with the pole, strip-shifted-1x.png, strip-albedo-4x.png); refs/motion/atk/atk-rig-strips.png. Scripts (gitignored): out/motion/atk/{keysheet,pole,fixgrip,build,ovpole,stripspole}.py.
- What: one combo clip on the bake-off route (FLUX 3 Max keyframes-to-video, 720p 5 s, audio off, reasoning low), mannequin with a 7th class, a flat green (#00b000) pole. Keys R(guard) W1 C1 W2 C2 W3 C3, chained from one costume still (C1) so size and ground line match. Pins s101: R@0 W1@8 C1@16 R@30 W2@40 C2@50 R@64 W3@76 C3@88 R@108. Reroll s202 (pole grew to ~2x and slid through the hands on both thrusts in s101, arms stretched at f93-97): C1@14, C2@48, C3 pinned twice @86/@96, "never grows, never slides" sentence. Plus one H3 Max start=end=guard clip of the overhead chop alone (found-motion test for one-shots), and a costume FLUX combo with the costume keys (cloak, scarf reference only).
- Sources per draft: atk1 = FLUX s101 f5,7,13,17,19; atk2 = H3 f14,33,46,51,85; atk3 = FLUX s101 f74,78,86,88,88,100,105 (the clean pinned contact; s101 f91-99 morph is skipped).
- Timing (DESIGN_LOCK weapons.ferry_pole startup/active/recovery wins over the §1.3 table): atk1 [2,3 | 1s,2 | 10] = 18, hitbox 5-8; atk2 [3,3 | 1s,2 | 12] = 21, hitbox 6-9; atk3 [4,3,2 | 3s,2 | 10,12] = 36, hitbox 9-14, hitstop 8 + camera shake on hit, rootMotion +6 px at ticks 7-9. Cancel windows open at the end of active. Hitbox boxes are art placeholders from reach_px 44; gameplay owns them.
- Pole: tools/motion has no weapon support, so pole.py keys the green pole (PCA over all green components; the striking end tracked from per-key anchor angles) and the drafts carry rot.weapon = pole world angle minus the rig hand_n world angle, plus source.pole_grip_from_butt and pole_len_rigpx (46.7-48.7 px, matching reach 44).
- Gates: every still sheet, video sheet, frame check sheet, overlay crop and the rig strip looked at. Camera static and profile held on all 4 clips. Spend $3.14 of the $4 item cap (19 stills $1.18, 3 FLUX $1.66, 1 H3 $0.40, sidecars). Ledger total $34.92 after this item.
- Notes: (1) FLUX keyframes on a one-shot combo mostly cut between pins: s202 has 50 distinct frames of 121 and holds each pin 6-17 frames, s101 has 67; both are 12 fps doubled. The in-betweens are snaps, not arcs. (2) H3 Max start=end gave the only real found motion: a continuous 24 fps pole arc (raise f9-30, apex hold, chop f44-53) at constant pole length (550-575 px). The chop ends level at the waist, not at knee height, and the torso turns a little toward camera at the overhead hold (f25-43). This is the better route for the swing hits; atk1 and atk3 were not rerun on H3 (cap). (3) pose2 took the wrong end of the arm mask as the hand when the arm runs down the torso to a waist-high pole (atk2 contact); fixgrip.py puts each hand on the pole. (4) render-clip does not paint the weapon and does not apply rootMotion, so strip-shifted-1x.png is unshifted; atk-rig-strips.png draws the pole from the draft. (5) retarget bone flags 13/13/19 on 5-7 keys: arm lengths change with the grip and the median of so few frames is noisy. (6) atk1 hip moves 5-7 px back on the thrust keys (the mannequin leans back in s101) and the rig's head pitches down on atk1 k2/k3; animator pass. (7) The costume FLUX clip adds extra pole raises between pins (f55-59, f69-75); use it only for cloak and scarf.

## R3 · harness + performance verifier · determinism, handle contract, metal perf, robustness
- Files: docs/reviews/round-3/harness.md, docs/contract-requests.md (one entry), out/verify/* (scratch scripts, logs, captures)
- What: proved the harness end to end.
  - Determinism holds across fresh loads, step(1) vs step(n), a door round trip test→test2→test (the room swaps at ticks 351 and 521 in both loads) and goto vs URL boot. The seed and one-tick-input negative controls were both caught.
  - All 19 handle members behave, checked with controls; 4 are stubs (boss, gallery, kill-all, boon).
  - Metal in real time: frames at a flat 16.67 ms and 0 over 20 ms; perf() frameMs EMA 16.66–16.68; GPU-synced tick+frame about 1.0–1.5 ms at low, med and high, walking and on a teleport tour of the whole room.
  - Resize, the pause keys, blur and visibilitychange, freeze/resume (no burst) and context loss/restore all recover.
- Gates:
  - `node tools/determinism.mjs`: PASS, also with the test2 and hub queries.
  - `node out/verify/det.mjs`: PASS.
  - `node out/verify/handle.mjs`: PASS, 31 checks, 0 failures.
  - `node out/verify/perf.mjs 3`, `node out/verify/perf.mjs 1 1920x1080,2560x1440 med,high` and `node out/verify/perf-tour.mjs`: 60 fps, ticks on time, no page errors.
  - `node out/verify/robust.mjs`: exit 0, 18 checks passed.
  - `node out/verify/extra.mjs`: exit 1, on purpose. Its saved-Quality check fails and confirms the bug.
- Notes:
  - `q=high` renders byte for byte like `q=med` (radiance cascades are a stub).
  - The pause menu can fall out of sync with `loop.paused`: pressing P while the context is lost, or a key pause followed by `__game.pause(false)`.
  - `capture()` and `hash()` return a black frame silently while the context is lost.
  - The saved Quality setting is never used, because `parseFlags` defaults `q`.
  - `info().render.polarRebuildsTotal` and `perf().drawCalls` change with the number of renders.
  - In headless, rAF does not resume after a page freeze until the page gets focus and is brought to front.

## R2c · motion critic · player jump, wall_jump, plunge critique
- Files: refs/motion/{jump,wall_jump,plunge}/CRITIQUE.md. Scratch (gitignored): out/motion/critic/{kpstat.py,scan.py}, plus 2x crops of the rig key renders.
- Verdicts: all three are FIX-IN-ANIMATION. Nothing needs regenerating.
- Main fixes:
  - **Reversed far knee in two keys:** jump apex (f27/f31, knee_f -89/-79) and plunge impact (f23, knee_f -94). For the impact, re-key from f26.
  - **jump `land_2` (f121) has no far limbs.** The near foot floats 2.6 px.
  - **Misplaced far elbow:** wall_slide elbow_f +52 lifts the hand off the wall, and wall_jump_1 elbow_f -19 makes a cyan fin.
  - **wall_slide loop:** its two frames differ by 5° or less, so they quantise to the same pixels.
  - **plunge fall** reads as standing. Author it from S4b pose 10.
  - **plunge recovery** lets go of the pole. Re-key from the second cycle, f113-116.
  - **plunge impact hold doubles with hitstop**, about 16 ticks. Make the impact 1-2 ticks and let combat fire the hitstop.
  - **Feet:** no foot IK, so soles tip toe-down on the grounded keys.
  - **Pole on hand_n:** the near arm swings overhead in jump and wall_jump, and the pole would swing with it.
- Timing: the linear jump draft lands at tick 29, but physics lands at about tick 39 (rise to about 18.5, apex at about 22, fall from about 24). Use only the vy-gated subclips.

## R3 · fixer · round-3 review fixes (2 blockers, 7 majors, 20 minors)
- Files: src/engine/render/{shaders,renderer,look,lut,lights,atlas}.js, src/engine/phys/{mover,particles}.js, src/engine/core/input.js, src/engine/world/{bake,validate}.js, src/engine/audio/audio.js, src/game/{game,hero_view}.js, src/game/player/controller.js, src/game/scenes/{play,manager}.js, src/game/rooms/fx.js, src/main.js, tools/cdp.mjs, tools/checks/{core,phys,render,shell,world}.mjs, tools/fixtures/render-test.html, docs/{ARCHITECTURE,HARNESS,contract-requests}.md, docs/reviews/round-3/FIXES.md
- What: back-wall light z sign (torch pools instead of dark discs); one-way rise is no landing; pause-menu latches cleared on resume and the menu follows loop.pause; saved Quality applies; emissive unit 0..1 everywhere; fog band world-anchored and vignette 0 (no pan crawl); hue-weighted dark snap (LUT hueK 4); torch ground-bounce lights (bounceK 0.3); flicker held 4 ticks / 4 levels; coyote 6 f; pit damage; up doors rejected; save=0 flag; capture/hash throw while the context is lost; cdp rejects on a dead browser; minor allocation and token fixes. Every finding has a row in FIXES.md.
- Gates: `node tools/check.mjs` 7/7 PASS; `node tools/checks/render.mjs --browser` all PASS (new backwall-light, pan-no-crawl, snap-dark-hue); `node tools/determinism.mjs` PASS on test, test2, hub; strict two-room capture course + hub exit 0 (looked at); `node tools/perf.mjs --gpu metal` 60 fps, 360/360 ticks; `render.mjs --perf` med 0.244 ms/frame. New checks with failing controls: phys one-way-rise, coyote, particle emissive; shell pause-resume, saved-quality; world up-door case.
- Notes: no look value has a blind verdict (hueK, bounceK, vignette 0, deadZone 0.45); blind sets in out/fix/ab/{bounce,hue,dz}. Palette lacks warm greys / darker same-hue steps (torch-lit stone still snaps brick by brick): DESIGN_LOCK request filed. Test rooms are 52-75% back wall: value-design request to INTEGRATOR/ART. `q=high` still equals med. HARNESS.md now documents save=0, stubs, render counters and lost-context behaviour. Re-verified 2026-12-02 in a second fixer session with no code change (all gates re-run and green, fresh captures in out/fix/reverify looked at; FIXES.md has the section): brighter torches were tried and rejected (p95 43 -> 47, more orange bricks), and the palette request now carries a measured 5-colour `lamplit_stone` proposal (blind sets out/fix/ab/{pal,torch}).
