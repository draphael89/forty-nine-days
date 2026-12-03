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

## R4 · HUB (environment artist + level designer) · the Ford of Lamps, first slice
- Files: src/game/rooms/hub/{hub_room.js, hub_hooks.js, hub-test.html}, src/game/art/hub/{kit.js, far.js, struct.js, props.js}, tools/checks/hub.mjs; shared: src/game/rooms/index.js (`ford: fordRoom`), docs/design/DESIGN_LOCK.json (+ `palettes.hub.ramps.lamplit_stone`), src/engine/art/palette.js (regenerated), docs/contract-requests.md (2 entries + 1 follow-up).
- What: room `hub` (format v1, 88 x 34 tiles; registry key `ford` until the integrator flips `hub:`): Shore of Waking (flooded floor one tile down under 4 px of mirror water, spawns `start`/`shore`), quay with Yid the Mirror and a rope-lift shelf, Lamp Cloister (48 niches on the back plane + the 49th on the gate, 7 lit, gallery deck), open Wheel Court, Descent Gate (waterfall curtain, forge mouth, door `descent` on the right edge -> the dive). Room hooks (`def.hooks.bake / runtime / npcs`, wired in play.js by SHELL this round): `dressHub` replaces every baked layer; `createHubRuntime` runs flames (seeded 3-7 Hz), two verlet pennant strings, the 4 px/s mist band, waterfall highlights, Tsel's boat (moving lantern light), Wen (4 frames + lamp-crown light), Bo (3), Yid (4 + the hero's cyan reflection two ticks late).
- Value structure (lead notes 1-4): no back wall behind the court or the Shore (back wall 13% / 36% of the frame at the two mood cameras, was 52-75%); far planes painted UNLIT at final palette values (sky bands, moon + halo rings, snow peaks into haze, fortress ridge, the broken Wheel with 6 spokes / 12 rim segments and its reflection directly below, monastery ruins in mist), dark architecture in front, near-black foreground frame 8-10%; materials are calm single-ramp masses with joints as hints; walkway flagstones on the mist ramp, niche wall on wet_stone -> lamplit_stone under the lamps. Measured final luma p50 / p95: court 47 / 156, shore 41 / 112 (S1 refs 41 / 112 and 40 / 115; the R3 placeholder p95 was ~42).
- Palette: new hub ramp `lamplit_stone` #2a2220 #3e3029 #534137 #6f5641 #90704d (the approved R3 fixer warm greys; steps 1-4 are one unit off the proposal because the preta builder put the same hexes on `preta.soot` / `preta.lamplit_soot` this round, and one colour on two ramps makes `rampIndexOf` and art.mjs `material-palette` attribute preta masonry to a hub ramp). Hub snap palette 90 -> 95 colours (limit 96). No green moss ramp fits: hub lichen is on mist_silver.
- Gates: `node tools/checks/hub.mjs` 8/8 PASS, each with a control that fails (walled gate, seed 8, planted off-palette / black / cyan pixels, 8-spoke wheel, a room boxed in by a back wall at 84%, step-5 stone, seed-8 runtime, a still flame); it also measures the foreground at cam.y 132/120/60/0 (<= 15%: the first eaves were slabs when the camera rose, now finite beams on chains). `node tools/check.mjs` (final run, log out/hub/check-full.log): 10 of 11 files PASS (anim art combat core enemies hero hub phys render shell); world.mjs fails `world-dom-free` on src/game/player/combat.js + tuning.js (`windowF` matches the `window` pattern), not hub files. An earlier run also had shell.mjs time out in its UI fixture on a light-shader compile error (`'rim' : redefinition`, RENDER mid-edit); it passed once that was fixed. Strict captures looked at: fixture `hub-test.html?shot=shore|court` in final/albedo/light + idle strips, `camy=120`, `sun=1` (shaft dots over the sky: the reason for `look.shaftK/dustK = 0`), `nohooks=1` (unwired fallback boots clean; p95 luma 31 is the look's negative control); the real game `scene=hub&room=ford` (HUD, rig, Speak prompt; `x=1350&y=480` + right 60 ticks -> `dive`, day 1). Side by side at 640x360: out/hub/sbs-court.png, sbs-shore.png (IoU 0.74 / 0.67, mean dE 0.12 / 0.14: trend numbers, the refs are soft-shaded); pieces against S5 / S3-hub crops: out/hub/sbs-{wen,bo,yid,boat,lampstand}.png (IoU 0.59 0.59 0.52 0.49 0.64).
- Notes: the Wheel is R 132 px on the 0.25 plane (DESIGN_LOCK says 30 tiles across = R 240; S1 draws R ~92): one constant `G.WHEEL_R`. The moon key is the recipe's directional key plus three cool `moon` point lights; `env.look` (RENDER R4) sets `sat 1,1,1` (far planes are painted at final values; engine fog on layers 0-2 is 0, depth haze is paint), `shaftK 0`, `dustK 0`. The Wheel's spoke shadow is its painted reflection on the far-plane water (far layers cannot cast). `dressHub` copies `look / water / grade / fogColors` from def.env onto room.env because `resolveEnv` drops them. Lower-storey cloister posts are play-plane occluders (no collision) so the two shadowed niche lights throw post shadows across the lamp wall. Honest gaps: no separate cloister-floor painter (the quay flagstones run through), Wen reads as a robed figure with a lamp crown but is less hunched than S5 and has no arms, Bo's mask is a flat disc, the boat is planked rather than reed-bundled, lit stone still dithers in light falloff (snap settings are RENDER's), the Shore spawn sits one tile below the quay (a jump leaves the pool). Not built: Rim Walk, Smithy, Kaal, Tsel's figure, the rope lift as a mover, camera zone locks, lamp purchase state.

## R4 · HERO ANIMATOR + RIGGER · the real 32 px hero: rig 'hero.v2', 26 hand-keyed clips, puppet, view (2026-12-02)
- Files (new): `src/game/player/hero/{rig,poses,clips,puppet,index}.js`, `tools/checks/hero.mjs`, `tools/fixtures/hero-test.html`,
  15 `refs/motion/<clip>/<clip>.clean.json` (26 clips, `cleaned: true`, written by `node tools/checks/hero.mjs --write-clean`).
  Rewritten: `src/game/hero_view.js`. Extended (R3 API kept): `src/engine/anim/{rig,chain}.js`, `tools/checks/anim.mjs`.
- **Rig** (`hero/rig.js`, id `hero.v2`, buffer 112x96, pivot 56,68; every joint name and bone length of the R3 mannequin
  `humanoid.v1` kept, so R2c drafts load): 32 px from the outline under the boots to the outline over the hood tip, body 15 px
  at the hem. Ink cloak as a polygon whose corners are JOINTS (the hem corners ride world-space lag springs: it streams in a run,
  lifts in a fall, swings through on a turn, pools on the floor in a crouch); pointed hood with a lagging tip; 3x6 bone mask
  with one #7ff6ff slit (a shut variant for stillness and death); scarf band + a simulated 8-node verlet streamer (drift away
  from the facing, a travelling wave, a floor it rests on; never keyed); 2x2 heart-light stamp; ferry pole 38 px, 1 px lit
  wood over 1 px ink on its under side, iron ferrule at the striking end, sliding through the grip per pose; the far glove
  is drawn ON the pole so a two-handed grip always closes. Outline #0d0b14. Ramps: ink, bone, soul-cyan; the pole carries
  ferry_wood + implement_iron.
- **Engine anim additions** (opt-in; the R3 placeholder rig renders as before): pose channels `tr` (per-joint translation),
  `hide` / `show`, `exact` (limbs solved by IK at full weight are drawn unquantised: a planted foot lands on its pixel);
  joint `lag` weights + world-space lag springs + `rig.clothFloor`; part kinds `line` (Bresenham, optional `under` shade)
  and `jpoly` (joint-vertex polygon); `even` capsules (clean 2 px limbs); per-part `tone(u, t)`, `thin`, `noOutline`,
  `hidden`, stamp `pin`; `rig.rawFK(pose)`; `solveIK` targets take `[x, y, w, footAngle, exact, bend]`; chain `driftX`,
  `wave`, `floorY`.
- **Clips** (`hero/clips.js`, keyed as targets, solved to joint angles by the rig's IK at load): idle 4x10, stillness 6x8,
  run 10x2 (+ skid), takeoff / rise / apex / fall / land / land_heavy, dash (2 + hold) / dash_out, wall_slide / wall_jump,
  atk1 / atk2 / atk3, air_atk, vault / vault_fly, plunge_hang / plunge_fall / plunge_land, hurt, death (9 keys, 88 ticks),
  skill_cast. The FIX-IN-ANIMATION notes of the R2c critiques are applied and quoted beside their keys, except three:
  skill_cast's recovery is one 16-tick key (the critique's ease / 6 + 10 split would need a 7th frame), wall_slide's sole and
  palm are keyed on the wall plane (x = +6) rather than IK-pinned to the collider, and the plunge recovery turns the staff
  back to tip-up instead of wrenching it out. No draft angle is copied (the drafts carried the extraction errors the
  critiques list). The two REJECT clips are hand-keyed (hurt from the critique's interim spec). No fal spend.
  - The combo follows COMBAT's weapons.js, not the critiques' thrusts: chop / rising return / overhead slam, with the pole on
    `arcAngle(def.arc, i / active)` on every active tick (worst error 6.4 deg) and frame ticks = startup / active / recovery
    (5/3/10, 6/3/12, 9/5/22). The clips import the weapon data, so a retuned arc moves the animation.
- **Puppet** (`hero/puppet.js`): clip player with crossfades + procedural layers (144-tick breathing, lean into velocity,
  landing squash when no land clip plays, run bob scaled by speed, hurt spring) + runtime IK: grounded feet go back where
  the clip put them, the run's contact foot is locked to its WORLD x for the whole contact at any speed, a planted pole hand
  holds, the far hand rides the pole. 0.26 ms per tick for update + raster (Node, M-series).
- **View** (`hero_view.js`, same API): body.state -> clip for all 17 controller states + combat's 6; one-shots take their
  tick from gameplay counters (`atkT`, `stateTicks`, `deadTicks`), so hitstop freezes the pose with the sim; takeoff and
  dash_out play as transitional one-shots. Events: `player:step`, and `x:hero-anim (type, clip, event, facing)` for
  hitbox_on/off, land, dust, afterimage, ... `view.heart` is the hero's own light (72 -> 32 px with HP, x0.3 in stillness,
  guttering with the death clip); play.js adds it (SHELL answered the request).
- Gates:
  - `node tools/checks/hero.mjs`: 13 PASS, each with a control that fails: hero-figure, hero-dom-free, run-strides (frozen
    run), foot-plant (world-x spread 1 px at 140 px/s and 0 px at 84 px/s; lock off slides 3 / 5 px; 61 grounded keys stand on the ground row),
    weapon-near-hand (far-hand rig), hero-palette (192 frames; planted #123456), hero-determinism (26 clips), clip-timing
    (DESIGN_LOCK tick for tick), combo-on-arc, clean-json (stale file), hero-view, hero-on-combat (the view on the REAL controller + combat kit with
    scripted input: atk1 -> atk2 -> atk3 with clip tick = atkT - 1, air attack, wall slide facing the wall, a second hit
    restarting hurt, death advancing; controller-only control never attacks), ref-silhouette (dash-vs-standing control).
  - `node tools/checks/anim.mjs`: 11 PASS (3 new: pose-channels, rig-r4-features, chain-r4).
  - `node tools/check.mjs` (last run): all 12 check files pass. `node tools/determinism.mjs`: PASS with the new hero in the room.
  - NOT seen in the real game: the combat clips. play.js still calls `controller.update` (no combat kit), so a tap of
    attack in the room does nothing; atk1-3, air_atk, vault and death were seen only in the sheets, the fixture and the
    Node integration check above. Seen in the room: idle, run, skid, jump, dash.
  - Looked at: `out/hero/strip-*.png` (per clip: its S4b / S4c crop, then every key at 4x and at 1x on soot / teal / sheet grey), `poses.png`,
    `seq.png` (a scripted run / turn / jump / combo / dash / hurt sequence through the real view), `sbs-*.png`
    (idle vs S4a #3 IoU 0.48, vs S4b #12 0.52; run contact vs S4c #1 0.48; wrong-pose control 0.20), the fixture's lit
    shifted run strip (`out/hero/cap/fx-strip-final-x4.png`) and the hero in the test room (`out/hero/game/zoom.png`).
- Differs from the references: the sheets' hood is bigger (about 37% of the height, ours 28%: DESIGN_LOCK's 8 px head wins)
  with a longer tip; their cloak reaches the ankles (ours ends 5 px up so the run reads); S4c plants the pole every stride,
  ours carries it; the scarf is thinner than S4a's wrapped scarf; the mask is 3 px wide where the pixelized sheet shows 2;
  S4b #8's thrust is not in the game (see the combo note). No doublejump flip (stamps do not rotate), no let_go, idle_fidget,
  run_start, turn, swap_strike, knockdown, bardo_breath, resurface, interact or well_dive clips yet. No smear part: the slash arc
  is COMBAT's fx. On the test room's dark wall the ink cloak is close to the wall's value; the heart-light halo and the mask
  carry the read there. Beside S4b the airborne and hurt poses are tamer: S4b #3-5 show a larger billowing cloak and longer
  legs, #11 a full thrown-back leap; ours keep the 15 px legs and a smaller flare. The foot lock is solved against the sim
  position while the sprite is drawn at the interpolated one: on displays above 60 Hz a planted foot can shimmer by 1 px.

## R4 · RENDER · mirror water, ripples, heat shimmer, shaft landing, per-room look, cleaner snap
- Files: src/engine/render/{renderer,shaders,shading,look,lut}.js, tools/checks/render.mjs, tools/fixtures/render-test.html, docs/contract-requests.md (2 answers, 4 requests). (This entry was appended twice: the first copy was lost when another builder rewrote this file.)
- What:
  - **Post pass** between composite and snap (skipped when the room has no WATER pixel and the frame no shimmer region). Mirror water: a room-static water map (depth of every WATER-flag pixel below the top of its own vertical run, layers 3..6) gives each water pixel its waterline in one tap; the pixel shows the composited scene pixel in the same column, `1 + depth * waterScale` rows above the line (texelFetch at whole pixels, so the snap puts every reflection on the palette), 1:1 by default (`waterScale` 1, the true mirror of S1-ford-shore; the fixture room sets 3), tinted and darkened in flat depth bands, with a few rows slid 1 px (held 8 ticks, world-anchored), a broken streak under every point light, and 1 px flattened ripple rings from `renderer.ripple(x, y, strength, simTick)` (ring buffer of 16; a pure function of birth tick and frame tick). Heat shimmer: `renderer.shimmer(x, y, w, h, k)` per frame or `env.shimmer`, 1 px left/right slides in rising bands, world-anchored, held 4 ticks.
  - **Shaft landing** (LOCK 4.4): where a sun beam meets its first occluder (sky map depth, any key angle) the solid glows 10 px into its face and back wall / actors in the beam brighten over the last 26 px, in 3 flat bands; `env.shaft.color` colours beam and patch. Not along the beam's edges and not on the room's outer rim: the first version drew a bright line down every beam edge (found by diffing the test room's light view with and without landing), fixed and gated. `look.shaftOpen` 0 keeps shafts only near an occluder edge (open sky stays clean; hub request).
  - **Per-room look**: `setEnv` reads `env.look` (any look value), `fogColors` (per layer), `grade`, `shaft`, `water`, `shimmer`; order LOOK_DEFAULTS < room < URL < opts, rebuilt on every setEnv (no leak between rooms); URL keys for the room colours too (`fogcolor fogamt ambient gain lift watertint waterring shaftcolor`). Every new value is commented "no blind verdict yet" and a check enforces the note.
  - **Snap bias** (lead note 3): `LUT_DEFAULTS.deadZone` 0.45 -> 0.48. Speckled 8x8 blocks, final view: placeholder hub 20.8% -> 1.06%, fixture 2.16% -> 0.09%. The partner gate was measured and is not the lever on our dense palettes. Measured on the placeholder hub (now being replaced); no blind verdict.
  - New view `water`; `renderer.setScale(k)` (R3 SHELL request); `waterAt`, `waterBelow`, `lookDropped`.
  - Fixture: `?wet=1` is the water variant (walkway over a 40 px strip between piers, two paper lanterns, slag crack under a shimmer region, ripples from the sim tick). The default page is unchanged: with `landk=0` its lit / light / shadow / fog / albedo hashes equal the pre-R4 ones.
- Gates (all run after the last edit):
  - `node tools/checks/render.mjs --browser`: 29/29 PASS. New, each with a control that fails: water-map, room-look (Node); water-view; water-palette (230400 final px on the palette, 19000 of them reflections; unsnapped control 18999 of 19000 off); water-mirror (18486 px equal the scene pixel straight above, 0 differ, at the fixture's scale 3 and at the default scale 1; 1 px side-offset and wrong-scale controls differ); ripple (34 ring px, 0 px changed outside its box; refused over the pier; step(40) == 40 x step(1)); water-pan-no-crawl (water 0/14099 and 0/12857, other parallax-1 px 0/153746 and 0/154799 incl. 1283 shimmer px; screen-anchored control crawls); shaft-landing (floor 77.7 vs 40.2 and wall 89.5 vs 50.7 with landk=0; 120 px away unchanged; 0 of 89370 back-wall px between the gap and the foot change); shaft-open; room-look-frame (env.look, fogColors, grade, shaft through setEnv and `?fogcolor=` through the page; an empty env restores the base hash; URL beats room); water-determinism (fresh loads + context restore). R3 re-checks still pass: backwall-light 109.2 > 81.9 (old-sign control 34.8 < 46.8), pan-no-crawl x 1/174903, y 0/173716 (controls crawl).
  - `node tools/checks/render.mjs --perf` (Metal, GPU-synced, budget now 3 ms): med 0.272, med wet 0.274, med wet + 32 lights 0.321, 3840x2160 wet stress 0.537 ms/frame.
  - `node tools/determinism.mjs`: PASS. `node tools/perf.mjs --gpu metal`: 60 fps, 300/300 ticks.
  - `node tools/check.mjs`: 10 of 11 files pass (render.mjs green); world.mjs fails `world-dom-free` on src/game/player/{combat,tuning}.js (`windowF` matches the scan's `window` word), not a RENDER file: contract request filed to COMBAT / PHYS.
  - Looked at: out/r4-render/final/ (wet final / lit / light / water at 2x, ripple strip, dry final with the landing patch, sbs-landing.png against S1-preta-lanternstreet), out/r4-render/game/ (the real hub through hub-test.html; sbs-shore-water.png against S1-ford-shore), out/r4-render/land2/ (test room with and without landing).
- Notes: no game code calls ripple / shimmer yet and resolveEnv drops the new env keys (requests filed; the hub hands them over itself). Reflections are screen-space: a source above the top of the frame is not mirrored (red in the water view). A light 36 px or more above a deep strip shows its glint above its mirror image. The landing patch is far dimmer and smaller than the lantern-street god-ray patch (edge-on floors have no top face to catch it). The renderer failed to boot twice for a few minutes during this round (a backtick in a GLSL comment, a redeclared `rim`); both fixed. No look value here has a blind verdict.

## R4 · COMBAT · the Ferry Pole kit, hit feel and painted combat FX
- Files: src/game/combat/{index,weapons,poise,health,feel,target,joss,dummy}.js (new), src/game/player/combat.js (new), src/game/player/{controller,tuning}.js (PHYS files, API kept; additions only), src/game/fx/{index,fx,paint}.js (new), tools/checks/combat.mjs (new), tools/fixtures/combat-test.html (new), docs/contract-requests.md (6 notes)
- What: `createCombatKit` (three calls a tick: update / submit / resolve) on PHYS's hit system: 3-hit combo with DESIGN_LOCK frame data (5/3/10, 6/3/12, 9/5/22; every hit plays its full recovery), combo window (press kept from active f1 to recovery f12, string kept 20 idle ticks, later press = hit 1), cancels (dash: any recovery frame + startup f1-2, index survives; jump: late recovery of hits 1-2), air attack 4/4/8, plunge (dive hit + pogo, 1.5-tile landing wave, x1.5 over 6 tiles), the Vault (1 Ember, 20 at the plant, 80 px up and forward), Ember regen, hurt (54 i-frames, knockback, 14 f lock, 8 f stop), fading health (80% / 30 f / 10 per s / 15% back), death, crit by hash(seed, swing, target), hitstop tiers 3/6/8/10 and shake tiers through ONE `hitstop` + ONE `shake` per tick (largest wins) and the `attachFeel` bridge to `loop.hitstop` / `camera.shake`, presses made during a hitstop are kept (`body.inputGap`), standard target reaction (poise / stagger / break, knockback friction, 2 f + 6 f flash by loop tick, kill, Joss 1-3 with pop / settle / magnet pickup), heart-light 72 -> 32 px. Hitboxes are the bounding boxes of the same swept arcs the smears are painted from (far edge = reach 44 px). FX painted in code (S8): crescent smears per attack with a Bayer skirt and a cluster dissolve, light / heavy sparks + chips, edge-on rings (plunge, double jump, vault plant), dust puffs, 3 checker-dithered afterimages per dash (and on the vault), plunge speed lines, top-down death dissolve into cyan motes, short cyan lights; impact FX run on the loop tick (they play through the stop), swing FX on sim ticks.
- Gates: `node tools/check.mjs` all 12 files PASS (combat.mjs 11 checks). Controls that must fail and do: changed-lock weapon, a 4/11 weapon measured against 5/10, feel bridge off (0/0/0 frozen ticks instead of 3/3/6), dash i-frames tuned off (takes the hit; frame 9 also hits), reset_idle removed (late press chains), startup-f3 dash (does not cancel), seed 8 fight, the R3 heart formula. `node tools/checks/combat.mjs --browser`: fixture hashes + state identical over 14 checkpoints across two boots, 3 frozen ticks after hit 1 on the real loop, seed 8 differs. Full game: `node tools/determinism.mjs` PASS and a strict run/dash/jump/attack capture of index.html exits 0 (the controller edits are additive; play.js does not call the kit yet). Strips looked at, all in out/r4-combat/final/: f-{hit1,hit2,finisher,air,vault,dash,plunge,shock,hurt,death}-strip.png, f2-shock-strip.png (the landing ring), and nofeel-hit1-strip.png (`feel=0` control: no frozen cells); FX sheets out/r4-combat/sheets/*.png; S8 side-by-sides out/r4-combat/compare/{spark-heavy,spark-light,ring,afterimage,dissolve}.png.
- Notes: frame data is counted from what the hit system is handed each sim tick, not from the attack machine's counters. NOT in DESIGN_LOCK (marked in weapons.js / tuning.js `combat`, no verdict): air damage 10, plunge 18 / wave 12, enemy knock 60 and 180+80 over 10 f, hitstun 14 / 24, poise x1 / x3 / x4 and decay 20 per s, jump-cancel from half the recovery, vault 6 f startup, lunge 4/4/8 px, eject x1.6. Not built: Bardo Breath, parry, aspects, the other weapons. The anti-stunlock eject (3 hits in 60 f) is coded but unreachable while every hit gives 54 i-frames, so it is untested: it needs a lead ruling on what may hit through i-frames. No check covers "a landing cancels the air attack's recovery" or the air stall through the kit (PHYS checks `hitLanded` alone). FX lights are kept faint (0.3-0.5): a strong cyan light snapped the stone floor to flat soul-cyan slabs. Not wired into play.js (SHELL/INTEGRATOR; the exact calls are in contract-requests). Still differs from S8: the ring is a side-view line with teeth (LOCK 5.1), not S8's oval; afterimages are dark soul-cyan, S8's are ink with a teal scarf; spark cores are pearl / pale cyan, S8's are white (LOCK 3.5 keeps white for the flash). The 2 f white flash blooms into a soft ringed halo (renderer look), and the hero view's hurt flash lasts the whole 8 f stop (it counts stateTicks).

## R4 · ENEMY builder · realm I enemies: framework + needle-neck, lantern moth, bone broker
- Files (all new): src/game/enemies/{index,data,director,enemy,common,system,projectiles,fx,needle_neck,lantern_moth,bone_broker}.js,
  src/game/enemies/art/{index,paint,frames,view,props,needle_neck,lantern_moth,bone_broker}.js, tools/checks/enemies.mjs,
  tools/fixtures/enemy-test.html. Nothing outside these was edited (plus this entry and four contract requests).
- What:
  - **Framework.** `Enemy` has the ARCHITECTURE §6.5 Entity shape (world/entity.js does not exist yet, so nothing is imported
    from it). Ten shared states (idle patrol notice approach windup attack recover hurt stagger dead) with a `sub` label for
    type beats. Telegraph object: floor 0.35 s (21 f), aim lock at 60-70% of the wind-up, `'telegraph'` (id, kind, ticks) on
    its first tick (audio already pairs it with the telegraph sound). Director: 2 melee + 3 ranged tokens room-wide, claimed
    before the telegraph and released on recover / hurt / stagger / death, 0.5 s room grace (2 s fall-in), 10 f gap between
    two claims of one kind. Hit reactions: 2 f white + 6 f pale flash (renderer flash argument), weight-class knockback
    (ledge-safe), poise pool -> stagger, death clip -> dissolve -> removed, `'kill'` + Joss drop hook (1-3, plus what a
    needle-neck ate). Elites: pearl-gold emissive halo outline, x2.5 HP, one seeded trait (shielded, splits_on_death, swift,
    hazard_trail: all four implemented). One seeded stream per enemy from (room seed, type, spawn x, spawn y); fx has its own.
  - **Needle-Neck** (24x38, 60 hp): neck S-coils 24 f with the mouth rimmed wrath, shoots 64 px; a hit steals 10 Joss or
    deals 10; a miss sticks the neck 40 f at x2 damage taken; it walks to dropped Joss first and eats for 120 f.
  - **Lantern Moth** (flyer, 20 hp): sine hover, flies to a station above the nearest light (room lights passed in
    `world.lights`, the hero included), folds 21 f (333 ms floored at 0.35 s) with its light doubled, dives straight at
    260 px/s with a 24 px overshoot shedding burning paper (90 f, 4 per 0.5 s); one hit kills it while it hovers; it is a
    radius-40 light.
  - **Bone Broker** (ranged, 90 hp, poise 30): keeps 96 px, abacus beads lit wrath for 30 f, throws 3 coins on arcs through
    the locked aim point that ricochet once; frontal hits are blocked, hits from behind land, a plunge splits the abacus
    (own art set, shield gone for good).
  - **Art.** Each enemy is a pose-driven procedural rig painted into PixelBufs (analytic limbs / balls / polygons with
    height, normals, materials, part tags), 1 px outline one step darker than the darkest fill, inner separations a ramp step
    darker, 3 ramps each on the preta palette. 124 frames (+37 for the split abacus) + rim / halo / dissolve variants,
    painted once per type and cached; facing = renderer flipX. Clips: idle, walk, notice, wind-up, attack, hurt, stagger,
    death (+ eat, hold, stuck, retract for the needle-neck). Needle-neck timing follows refs/motion/preta-*/CRITIQUE.md
    (idle 96 f loop, death [3,4,5,6,20,6,3,2,4,30]); hurt is hand-keyed (knocked back, arms trailing behind); both legs are
    IK twins from keyed ankles, so the far-leg extraction fault cannot occur and planted feet do not skate.
- Gates:
  - `node tools/checks/enemies.mjs`: 19/19 PASS. data and verb numbers equal DESIGN_LOCK (control: hp 61); each AI completes
    notice > approach > windup > attack > recover with the telegraph measured from outside (event -> first hitbox or
    projectile): needle-neck 25 f >= 24, moth 22 >= 21, broker 32 >= 30 (control: a zero-telegraph enemy measures 1-2 f and
    is caught); rim only in windup / attack; aim lock (a player who moves after the lock is missed, one who stands is hit);
    caps hold with 6 melee, 6 ranged and a mixed 9 (control: caps off -> 5 melee, 6 ranged); grace; token release on hurt /
    kill; determinism (same seed same digests, seed 8 differs, stream seeds independent of spawn order); hit reactions,
    weaknesses, elites, Joss theft, the eat weakness; shared-hit-system order (control: without afterResolve the bite never
    learns it landed); art (every colour on a preta ramp, <= 3 ramps, wrath in no plain frame and in every rim variant, no
    soul-cyan, sizes, clip coverage, strike art reaches the hitbox; no walker frame more than the 1 px outline below the
    ground line, control: the unclipped eat pose goes 4 px under); silhouette IoU highest on each enemy's own S6 crop.
  - `node tools/check.mjs` (last run): all 12 check files pass.
  - Captures, looked at (out/enemies/): `enemies.mjs --sheets` strips at 1x and 4x beside the S6 crops in albedo / snapped /
    lit; fixture captures through the real renderer `--strict` at 1x and `--scale 4` (cap/{needle_neck,lantern_moth,
    bone_broker}-strips-final.png and -strips4x-final.png, bone_broker-split-elite-final.png, all-all-final.png, live-*.png
    + live-motion-strip.png, elite-*.png); `side-by-side.mjs --diff` for idle / wind-up / attack x 3 (diff/*.png): silhouette
    IoU needle-neck 0.60 / 0.35 / 0.15, moth 0.82 / 0.54 / 0.57, broker 0.74 / 0.72 / 0.52.
- Contract notes for the integrator (nothing is wired into play.js; in-game behaviour is unverified):
  - `createEnemySystem({ events, hits: kit.hits, onDropJoss })`; on room enter `reset(map, { seed, tick, fallIn })`,
    `spawnFromRoom(room)`, `prewarm(renderer)`; per tick `update(dt, tick, { map, player, lights, wallet })`, then between
    the kit's `submit` and `resolve` call `enemies.submit(kit.hits)`, after it `enemies.afterResolve(kit.hits)`; per frame
    `lights(renderer)` and `draw(renderer, alpha)`. `info()` is the HARNESS `enemies` array; `killAll()` backs
    `cheat('kill-all')`; `cleared()` says the room is empty.
  - Joss theft: `createCombatKit({ beforePlayerHurt: (hit, p) => enemies.beforePlayerHurt(hit, p, sh.run) })`.
  - Joss BAIT (the needle-neck weakness): needle-necks only see Joss in `enemies.joss.items`. Kill drops the integrator takes
    through `onDropJoss` (returning true, e.g. into the combat kit's magnet motes) are not bait. The player's Let Go must call
    `enemies.joss.drop(x, y, amount)`. Bait nobody eats is picked up when the player walks over it after 24 f: `'pickup'`
    ('joss', n) and `world.wallet.joss += n` (pass `wallet: sh.run` in `update`'s world; default is the player object).
  - `player` needs `id, x, y, w, h, hp` (+ `vx, vy, state` when known: `state === 'plunge'` or flag bit 16 splits the abacus).
    `world.lights` is the room's light list in px (the moth dives at the nearest one); without it only the hero draws moths.
  - Room markers: `{ type: 'enemy', enemy: 'needle_neck' | 'lantern_moth' | 'bone_broker', x, y, elite?, trait?, facing?, wave? }`.
- Notes (what still differs from the references):
  - Needle-neck: chunkier and more skeletal than S6 #1 (the sheet has soft stretched skin and a larger, rounder belly); the
    ember is a clustered coal with one seam, not the sheet's mottled glow; the wind-up rim circles only the mouth (DESIGN_LOCK
    text) where the sheet rims the whole head; the strike neck is 64 px by DESIGN_LOCK, about twice the sheet's, so the
    attack IoU is low by design; ribs and spine are a few pixels, not the sheet's modelling. Its eat pose (the 120 f
    weakness window) is a compact crouch whose arms cross the ember: the weakest silhouette of the set.
  - Lantern moth: wings are flat 4-step gradients on one rib; the sheet has veined, tattered wings with more holes. Dive is
    one baked diagonal (the renderer cannot rotate art), whatever the real dive angle. The halo is the real light, not paint.
  - Bone broker: wider cloak tail and a blockier abacus than S6 #14; the skull is a 4x6 patch; the throw keeps the abacus in
    the far hand (the sheet drops it); with the abacus split the far hand stays where its top was. Hurt, stagger, death,
    eat, stuck and every moth / broker motion have no reference: they are the builder's.
  - Emissive is written at half strength (art/paint.js EMIS 0.5): at full strength the light pass's shoulder bleaches the
    wrath rim toward pink-white. The CPU preview's 'snapped' mode still shows the rim pale; the real renderer shows #ff2bd6.
  - No blind verdict on any enemy; no in-game capture (not wired); the fixture's room is a flat soot wall on purpose and
    its ambient is raised (0.8 strips, 0.5 live), so the moth's wing core clips toward white there.

## R4 · PRETA environment + levels · The Hungry Lanterns: Lantern Street, Ash Stair, Incense Garden
- Files (all new unless noted): src/game/art/preta/{kit,far,street,pieces,dress,runtime,index}.js, src/game/art/preta/dev/{preta-test.html,compose.mjs,sheet.mjs,pieces.mjs},
  src/game/rooms/preta/{lantern_street,ash_stair,incense_garden,grid,index}.js, tools/checks/preta.mjs; edited: src/game/rooms/index.js (one import + `...PRETA_ROOMS`),
  docs/design/DESIGN_LOCK.json (+2 preta ramps) -> src/engine/art/palette.js regenerated, docs/contract-requests.md (one entry).
- What:
  - Three rooms in room format v1 with the R4 room hooks (`def.hooks = { bake, runtime }`, the HUB's shape; play.js already calls them). `lantern_street` (combat,
    80x23: the west screen answers the master at camera x 0, the east screen answers S1-preta-lanternstreet at camera x 640), `ash_stair` (traversal, 48x30: a stepped
    viaduct on piers, an ash pit with bone shards, broker shelves overhead), `incense_garden` (rest, 40x23: composed on S1-preta-miragefountain; three dry fountains, the
    big censer under the grate, a `rest:censer` trigger). Doors chain into a loop; enemy markers for needle_neck / lantern_moth / bone_broker in waves.
  - `hooks.bake` (dress.js) replaces every plane bake.js makes (its hub-indigo FAR1 band included) with seven painted planes from the tile map and decor markers:
    FAR0 incense haze (a calm field quantised to nine teal steps, brighter banks under the grates, rock curtains), FAR1 skull stacks and pagodas, FAR2 market halls and far
    lantern strings (each plane one teal step under the one behind it, each with a mist bank at its feet, all unlit at final palette values), BACK cave rock, niche walls,
    stall interiors, crates, shelving, fountains (lit, never an occluder), PLAY boardwalk on two stone plinth courses, a thin cave-roof strip with stone teeth, decks, bone
    shelves, posts, counters, grates (the occluders that cast the slat shadows), FRONT ash drifts, incense wisps (MOTE pixels: they take the colour of the lights) and
    mirage strips, FG the near-black frame (rock masses with teeth above, pots, rope and a sill below).
  - `hooks.runtime` (runtime.js): red paper lanterns on verlet catenaries (rope pinned at both ends, each lantern a pendulum; emitter sprites; light AGGREGATED to 1-3
    point lights per string that ride the lanterns), single stall lanterns (one per screen may cast shadows, so the posts' shadows swing), censers on chains driven at the
    pivot with incense particles, a dash puff. update / draw allocate nothing; rope pixels are drawn as runs.
  - Palette (lead note 1, approved request): `preta.haze_teal` #222f32 #374a4c #566e6d #84998f and `preta.lamplit_soot` #6e5540 #8f6f4c; existing indices untouched; preta is
    now at 96 colours (the limit). OKLab: haze_teal is inside soul-cyan's hue band at chroma 0.018-0.028 (limit 0.06), lamplit_soot at hue 61-68 deg.
  - Lessons kept in the code comments: rust PAINT under vermilion light went blood red and snapped to the lantern ramp twice (awnings are soot-stained ochre canvas now,
    and timber is a neutral soot family, so the lanterns colour them); a full-height grate bar under a slanted key closes the shaft (3 px stubs occlude, the rest is
    FIXTURE); the room's top tile rows are open and the cave roof is a 13 px painted strip (a solid 16 px roof row plus teeth plus foreground blacked out the top 12%);
    the game's camera rests at y 8 in a 23-tile room, so the grate is 24 px deep in a rock collar (a 10 px grate sat above the view in the real game: caught by
    capturing the game, not the fixture at camera y 4).
- Gates (all after the last edit):
  - `node tools/checks/preta.mjs`: 9/9 PASS, each with a control that fails: rooms valid + doors paired (40-tile pit and dangling door rejected); bake determinism (seed 8
    differs); 7 planes (un-hooked bake has 3); every painted pixel on the 96 preta colours, no #000000, no soul-cyan (planted pixels caught); light budget, worst 640 px
    window 23 lights + 5 reserved of 32, at most 1 shadow caster (un-aggregated control would need 70); shafts reach the boards under all 4 grates and the roof holds
    elsewhere (welded-shut control goes dark); foreground frame 8.6-12.1%, far planes 38-57%, back plane 6-23% at 8 cameras, the resting camera y 8 included
    (bricked wall / no foreground control fails); runtime replays
    bit-identically for 240 ticks; DOM-free.
  - `node tools/check.mjs`: all 12 files pass. `node tools/determinism.mjs --query "scene=room&realm=preta&room=lantern_street&save=0&mute=1"`: PASS.
  - Real game, `capture.mjs --strict`: lantern_street -> ash_stair -> incense_garden -> lantern_street through the doors, no page errors (out/preta/cap/loop-*.png);
    both mood framings with `nohud=1` (camera 9.9,8 and 640,8): out/preta/cap/g-{west,east}-{final,albedo,light}.png, beside the references in
    out/preta/sbs-game-west.png and sbs-game-east.png.
    `perf.mjs --gpu metal` on Lantern Street: 60 fps, simMs 0.1, renderMs 0.37, 14 draw calls, 19 lights, 670 instances.
  - Looked at: out/preta/sbs-game-west.png (master beside the game at camera x 10), sbs-game-east.png (S1 beside camera x 640), sbs-final-*.png (the same through the
    fixture), sbs-garden.png, views-v10.png (albedo + light, both framings), zoom-game-*.png and zoom-v9-*.png (4x), cap/as3-*.png, cap/ig3-*.png, pieces/_all.sbs.png + _s1.sbs.png (17 pieces beside their S2 / S3 / S1 crops with --diff).
    Value structure of the real-game frames (west / east; master / S1 in brackets): p50 35 / 36 (38 / 43), p75 70 / 70 (67 / 69), p95 111 / 106 (106 / 110), floor band
    29 / 31 (42 / 47), share under luma 16: 23 / 22% (15 / 17%), warm 33 / 32% cool 37 / 38% (30 / 29-32%). Same script on docs/reviews/round-3/lead-hub-placeholder.png:
    p50 21, p95 41, warm 2%.
- Differs from the references (honest list): far less dense than the master (no hanging-goods clutter at its level, about a third of its small lights); the floor is
  edge-on (rule 5.1), so the master's lit plank surface with slat shadows is a 13 px beam and two plinth courses, dimmer than both references; awnings are thinner and
  flatter than S1's big draped cloths; pagodas and halls are graphic 3-tone silhouettes; the shaft is grey-teal (rule 3.2) and lands as a small patch; the far haze is
  greyer than the references' blue-teal (the palette's incense ramp); skulls on the walkway are 16-18 px where S1's are 20-30; frames are darker in the lower third.
  By my HSV measure 15-16% of pixels are over 60% saturation (master 15%, S1 4%; LOCK 3.1 asks for at most 10%); at a 65% threshold it is 6-7.5%, because lit timber
  snaps to hero.ferry_wood #6a4528 / #43291a, which sit at 61-62%. Related: lit timber lands on hero.ferry_wood (15% of the frame) and only 0.5% on the new
  lamplit_soot steps, so that ramp is not yet earning its two palette slots; a less saturated lantern colour would move it, untested. Lantern bloom over the haze snaps to ui.fading_grey (a mauve ring,
  0.3-1% of pixels). Six "pool" lights per Lantern Street stand for lantern light landing on the boards and have no emitter of their own (each sits under a real
  lantern). Whole-frame `--diff` IoU does not discriminate here (0.73-0.76 for the right frame, 0.73 for the wrong one): the frame comparison was by eye.
- Sizes vs DESIGN_LOCK (for the lead): lantern_street 80x23 (lock 64x23; the brief asked for about 80), ash_stair 48x30 (lock 80x30; the brief asked for a short one),
  incense_garden 40x23 (lock 32x23; format v1's minimum width is 40). RUN_SET was left alone.

## R4 · TOOLS · review kit for critics, motion tools rebuilt on the R2c critiques, sheet statistics (2026-12-02)
- Files: tools/review/{lib.mjs, compare.mjs, strip.mjs, README.md} (new); tools/motion/motion.py (extended), tools/motion/{regress.py, synth.py, README.md} (new);
  tools/sheets.mjs (`--stats`, `rampStats` export; default output unchanged); tools/checks/tools.mjs (new); docs/contract-requests.md (2 entries).
- What:
  - **compare.mjs**: one command puts a capture next to a reference at 640x360 (native, exact 2x/3x decimated, anything else through pixelize.py) and writes a board
    (frames, 5-band value maps, 8 px block structure with the largest single-band mass outlined, signed luma difference, histograms, palettes) + JSON: luma percentiles
    (Rec.601, the formula that reproduces render.md's table), band shares, % filled, largest mass, brightest 40 px cell + top-5 % centroid and spread, corner / centre
    darkness, border-connected foreground (absolute and relative), edge / isolated / checker / speckled-area texture, palette distance both ways in OKLab, value-structure
    correlation. HUD masks (`--mask-a`, `--hud-a samsara|emberwick`). Every number is defined in tools/review/README.md.
  - **strip.mjs**: runs a scripted action tick by tick through the debug handle and writes a strip with a LOCKED block (pose read) and a WORLD-FIXED block (camera
    taken out, 16 px ruler, time down): a planted foot that drifts against the ruler is skating. `--from` recomposes saved frames. The composer is pure (lib.mjs).
  - **motion.py**: class-aware snap inside `segment` (+ `canon`), island pass for shaded joint balls, shape-based `pose` (weighted geodesic centrelines, limb lengths and
    knee / ankle / elbow fractions calibrated on the clip's own near limbs, two-segment corner fit, fold apex for tucked limbs, heel-based ankle, tip-anchored reading of
    partly hidden far limbs with the near leg of the same frame as the ruler, pole (ends tracked by direction) and preta neck classes), "no joint + flag" for hidden
    limbs with a confidence in the third keypoint slot, bone / reversed-knee / scale-drift flags, class-aware `loop` (silhouette mode warns), `qa`, `truth`, `analyze`,
    and a `retarget` that keys ankles and neck, lists unmeasured rotations in `source.hand_key`, takes explicit `--frames` / `--key-ticks` / `--stand`, finds the contact
    joint and can root the rig on it (`--root fk`), `--fill mirror|hold`, `--prefer-clean`, `--drop`. The R3 behaviours stay as `--raw`, `--method profile`, `--mode silhouette` (they are the controls). tools/motion/README.md maps each
    critique fault to its fix.
  - **sheets.mjs --stats**: ramps used, top-ramp share, off-ramp share, ramp hops between neighbours (albedo and snapped), snapped speckle, lit luma per piece.
    It shows the R3 masonry fault as numbers: hub masonry albedo hop 3 %, snapped hop 19 %, speckled area 49 %.
- Gates (all after the last edit):
  - `node tools/checks/tools.mjs`: 36 checks pass, each look check with a control that fails (flat frame for corners, moved lamp for the brightest cell, unmasked HUD,
    luma-40 bands for foreground, camera left in for the strip; `--raw` segmentation 331 stray px vs 0; silhouette loop lag 10 vs class-aware 20; fixed-length pose 7.3 %
    vs shape 1.4 % of figure height; root-anchored far leg 11.8 % vs 2.7 % standing and 6.7 % vs 3.8 % under a belly; `--no-islands` 0 of 12 hands vs 12 of 12).
  - `tools/py tools/motion/regress.py` on the R2c videos (18 clip routes, 42 rows, about 20 min from scratch): 42 pass, 0 fail (out/motion/regress/report.json,
    log.txt), 7 of them with a control that fails as it must. Against the critics' numbers: Hunyuan truth median 1.26 % of height, p90 3.38 % (tool 4.6 / 17.3, pose2
    3.35 / 15.6; profile control 4.61); far knee 2.4 %, elbows 0.6 / 3.1 %; class-aware lag 20 on H3 s202 and 23 on Hunyuan where the silhouette control picks 10 and 12;
    stillness far thigh / shin 132 / 137 px against near 133 / 136 (was 62 / 161); preta-idle far shin 110 px against near 106 (was 21-28), near upper arm 116-132 px
    on f1-f31 (was 29-33 on f22 / f31); no reversed far knee in the jump tuck or the plunge impact; plunge f56 upright; death f42 far leg dropped not invented, kneel
    keys rest on knee_n with root y -5.4 / -7.2, buckle foot slide measured 93 px (72 by hand) against 17 px on the planted hurt clip; atk pole ends never swap (the
    height-sorted control swaps on 5 frames, f88 among them); hurt k1 keeps its far arm (`--fill hold`) and keys the neck; preta-hurt's oversized still flagged
    (scale 1.00 -> 1.33); wall_jump, dash, skill_cast, preta-lunge, preta-death rows pass. All 15 CRITIQUE.md files and BAKEOFF.md were read for this list.
  - Rig check: retargets of the FLUX run (window 23-43), the death kneel (f1,36,42,50, `--root fk`) and the old R2c keypoints2.json (stride 23.33 <= 24) load and
    render through render-clip.mjs; the strips were looked at (run reads as a run, feet forward; kneel keys sit at kneel height). The R3 rendered-mannequin round trip:
    loop lag 20, profile retarget error 20.4 deg (R3: 25.7).
  - Demo: `compare.mjs --a main-ref/PIXELGAME_640.png --b out/review/emberwick_craneyard_640.png --hud-b emberwick` (the craneyard capture through pixelize.py; identical
    pixel for pixel to the 2x decimation) -> out/review/demo-master-vs-craneyard-board.png: master p5/p50/p95 0 / 38 / 104, largest mass 12 % mid, foreground ink 13 %;
    craneyard 33 / 62 / 148, 21 % light, relative foreground 21 %. Same tool on the R3 hub placeholder: p95 42, largest mass 68 % dark, speckled area 44 %.
    `strip.mjs --script "right:36,wait:6,tap:attack"` on the live game -> out/review/strips/demo-run-strip.png.
  - `node tools/check.mjs`: see the final message for the run after this entry.
  - Looked at: both demo boards, the strip, out/motion/regress/final-overlays.png (13 frames over 7 clips with the final code), per-clip overlays while fixing, the
    synthetic fixtures.
- Differs / limits (honest): the R2c draft clips in refs/motion were NOT regenerated (not my files): the tool no longer makes their faults, the drafts still carry
  them. Passing poses with crossed legs still give `leg-f-partial` / `leg-f-occluded` and need hand-keying. A tightly tucked near leg (jump f27, plunge f23) reads as
  partial (confidence 0.8, `hip-from-torso`). The preta-death row passes because the far leg is dropped on f55 and f57 (occluded), not because it is tracked. `retarget`
  does not key the weapon from the pole ends. On the engine's own 32 px rendered
  mannequin the shape pose is worse than the R3 profile pose (mean angle error 29 deg against 20): use `--method profile` there. `scale-drift` is relative to the clip
  median, so on the death clip it flags the standing frames. `foreground.*` counts any dark reaching the border (the placeholder's unlit floor reads as 26 %).
  render-clip.mjs still renders humanoid.v1, not the R4 hero.v2 rig. pixel `mean_dE` is only meaningful for like-for-like scenes.
- Environment: the machine's data volume hit 0 bytes free twice during this work (ENOSPC killed two regression runs and blocked Bash); $TMPDIR holds about 124 GB in
  45,000 entries that are not this project's. My footprint is out/motion/regress (about 70 MB) and out/review (about 4 MB).

## R4 · SHELL · HUD kit, code-painted title, dive, flow table (entry RE-ADDED by the INTEGRATOR from SHELL's report)
- Why re-added: SHELL appended its entry during the round and a parallel write to this file dropped it (the same happened to RENDER and ENEMY, who re-appended). This is a summary of SHELL's own final report, not new work.
- Files: src/game/hud/{hud_art,hud,boon_choice}.js, src/game/scenes/{flow,title_art,title,dive_art,dive,play,death,menus,lines}.js, src/game/game.js, src/engine/ui/{ui,icons}.js, tools/checks/shell.mjs, tools/fixtures/ui-test.html
- What: scene changes go through one table (`scenes/flow.js`, `sh.flowGo(event)`): title -> hub -> dive (day 1) -> room (day 2) -> door (day + 1) -> death -> hub (deaths + 1). HUD per S9a: heart-light HP ring with the Fading bar, Ember pips, two mask slots with a swap sweep, Joss counter, DAY n with a butter lamp, affliction meter. Reusable three-card boon choice (no boon logic). Dialogue box with painted portraits (Bo, Wen, Tsel, Kaal, Yid). Title per S9b painted in code (six-spoke Wheel, lamp-niche walls, FORTY-NINE DAYS in display glyphs), a 120-tick dive, larger death lights and a soul rising from a pool; Options > Scale applies live. Room hooks (`def.hooks.bake / runtime / npcs`), `hero.heart`, ripples on steps and landings and Yid's lines were answered in play.js / lines.js.
- Gates (SHELL's): shell.mjs flow-table, hud-on-palette, title-painting, hud-numbers, scene-flow, ui-palette, each with a control that fails.
- Differs / notes (SHELL's): the title is an unlit HUD-space painting (no real bloom); HUD about 1.5x smaller than S9a; four of six masks are placeholders; harness additions `warp`, `flow`, `hud`, `boon-offer`, `hurt` and scenes `dive`, `death`.

## R4 · INTEGRATOR · the slice plays end to end: title -> Ford of Lamps -> dive -> Lantern Street (waves) -> doors -> death -> rebirth (2026-12-02)
- Files (owned): src/game/rooms/index.js, src/main.js, src/game/rooms/fx.js, the INTEGRATOR R4 wiring in src/game/scenes/play.js, tools/checks/slice.mjs (new), docs/ARCHITECTURE.md (§12 new), docs/HARNESS.md, docs/STATUS.md, docs/contract-requests.md (every open request answered).
- Small fixes in other owners' files (each marked "INTEGRATOR R4" in the source):
  1. src/game/hero_view.js (HERO): `draw(feetX, feetY, loopTick?)` times the 2-tick white flash on the loop clock (it stayed white for the whole 8 f hurt stop); `buf()` returns the current pose for the combat FX.
  2. src/engine/world/room.js (PHYS): `resolveEnv` passes `look, fogColors, grade, shaft, water, shimmer` through.
  3. src/engine/phys/hitbox.js (PHYS): `HITF.PLUNGE = 16`.
  4. tools/checks/world.mjs (PHYS): the DOM scan matches whole words (`windowF` is not `window`); its control still fails.
  5. src/engine/audio/synth.js + audio.js (SHELL): five enemy recipes (`preta_bite`, `moth_fold`, `abacus_rattle`, `coin_ricochet`, `paper_burn`); the 'telegraph' event's kind picks the voice.
  6. src/game/game.js (SHELL): `cheat('kill-all')` is live, new `cheat('kill')`, the `player` / `enemies` stubs are gone, `npcs` stub only for the placeholder hub.
  7. tools/checks/shell.mjs (SHELL): scene-flow walks the Lantern Street door leg under `cheat god` and waits up to 260 ticks for the death scene (the hero now kneels and dissolves for 88 ticks first).
  8. tools/perf.mjs: `--hold`, `--walk`, `--mash`, `--mash-ms`; the report carries enemies / hits / kills / hitstops.
- What: `hub` is the real Ford of Lamps (`ford` alias, the R3 hub kept as `hub_placeholder`); `RUN_SET` is lantern_street -> ash_stair -> incense_garden (validated at boot, test rooms as a second set). play.js runs the combat kit's order every tick (kit.update -> enemies.update -> submit -> resolve -> afterResolve), one feel bridge per bus (hitstop -> loop, shake -> the active camera, scaled by Options), the painted combat FX (room fx no longer emits landing dust), the enemy system with the room's markers stepped in waves (next wave 50 ticks after the last enemy falls, `room:clear` after the last), Joss from kills into the purse, the death delayed until the kneel and dissolve have played, the killer named on the death screen, the Incense Garden's rest censer. The body is the authority for hp / Fading / Embers / Joss while a room runs; `sh.run` mirrors it and carries it across doors. Enemy hit flash counts down on frozen ticks (2 loop ticks of white instead of the whole stop). Audio cues bridged for swings, vault, plunge, wall jump, stagger, recovery, projectiles and room clear.
- Gates (all after the last code edit): `node tools/check.mjs` 14 of 14 files PASS (new slice.mjs: slice-registry, slice-fight, slice-determinism, slice-death, each with a control that fails: R3 registry rejected; god=1 takes no hit; no presses land no hit; room.die rerouted reaches no death scene; seed 8 differs). `node tools/determinism.mjs` PASS for the test room, `scene=hub` and Lantern Street (10 checkpoints x 3 views, seed control differs, 0 off-palette colours). Scripted playthrough (`out/r4-int/playthrough-script.txt`, capture.mjs --strict, 2405 ticks): 25 PNGs, byte-identical across two full runs, no page errors; deaths 0 -> 1, "Taken by a Needle-Neck.", Bo speaks at rebirth. Hero-locked strips: out/r4-int/strips/telegraph-bite-strip.png (coil + wrath-rimmed mouth for 8 cells at 3 ticks, then the lunge), combo-hitstop-strip.png (hit 2 holds one pose 4 frames, the enemy is white 2 frames then tinted; the finisher's arc). `node tools/perf.mjs --gpu metal --seconds 14 --walk 2.5 --mash attack` in Lantern Street: 60 fps, frameMs 16.67 (vsync), simMs 0.16, renderMs 0.40, 0 dropped, 14 draw calls, peak 28 lights / 715 instances, 5 hits, 1 kill, 5 hitstops (21 frozen ticks), 840 of 840 ticks.
- Looked at: all 20 playthrough shots and the telegraph / kill / death / combo strips, the two locked strips, Ash Stair and Incense Garden in the game (out/r4-int/rooms/). Not opened: pt-telegraph2-strip.png, pt-17-death-lights2 (same content as shots that were).
- Notes for the lead: doors do not lock while enemies live (a new player can run past every fight); later waves appear at their markers in a puff of embers, on screen; `WAVE_GAP_F` 50 and `REST_HEAL_PCT` 0.4 are NOT LOCKED; no blind or fresh-player verdict exists for anything in this entry; the playthrough's death was shortened with `cheat hp 15` after two real bites (the last two bites and the death blow are real enemy hits); waves 1 and 2 and the clear toast were stepped through with `cheat kill-all` under god mode (out/r4-int/waves/: wave 1 at tick 80, wave 2 after the next kill-all, 'The street is quiet.'), not fought; air attack, vault, plunge, wall slide and the bone broker's coin throw were not looked at in the integrated game this round; the clear toast overlaps the HUD's realm subtitle; the ceiling grate's bright sky sits under the HUD's DAY header in Incense Garden; captures are muted, so the audio cues are verified only as request counts (`info().shell.audio.requests`).

## R4-fix · CHARACTERS · hero repaint and missing clips, scarf, enemy palettes, hitstun and launch (2026-12-02)
- Why: round-4 critics (characters, motion, combat-feel, style-hub, fresh-observer, blind-ab): the hero was a three-tone blob found by its scarf, four locked clips did not exist in play, the scarf drew 30 px and knotted, the broker and the needle-neck were painted from the stalls' ramps, and enemy hitstun was shorter than the combo's gaps. Per-finding table: docs/reviews/round-4/FIXES-characters.md.
- Hero art (player/hero/rig.js): one wedge hood with a 3 px peak behind the crown; hood, arms, legs and inner body on #1a1626, the cloak one #2a2438 panel with one fold flaring 6 -> 11 px; #3e3650 only as a painted lit top edge (new rig part flag `rimTop`); mask 12 px of #e9e0c9 with an emissive floor (`MASK_E` 0.1); a 2 x 2 heart drawn over the arms; boots apart in idle.
- Hero motion: scarf chain 5 x 3.2 px, inextensible (`taut`), 35 deg per joint, buoyant (`lift`), 3 px wide; new clips `run_start` (3,3), `turn` (2,2), `land_run` (3), `double_jump` (2,2,3,3,3, pose key `rootRot`), skid re-keyed 3,4,5; atk2 contact is a lunge (front foot +6.5 px, hips -2.5 px); atk1-3 follow-throughs let go with the new ease `in4`; run foot path and hem changed so both legs show; wall-slide limbs reach the wall; stillness floats the scarf; idle breath shows on the head.
- hero_view.js: plays run_start / turn / land_run / the held skid as one-shots, maps doublejump to `double_jump`, holds the last air-attack frame when the counter clears, poses the puppet in `reset()` (the paused boot frame drew the hero in the floor), and the hurt flash is DESIGN_LOCK's 4-tick red outline rim (`HURT_RIM`), no white.
- Enemies art: bone broker robe on preta.incense_smoke, abacus = dark frame + rods + 2 px beads, one lit bead row at rest, wrath on beads + 1 px rim only, both feet, an arm flick per coin; needle-neck on the three palest bone steps with soot shadows and outline, belly glow 12 px in three rings (emissive 172, light 0.85 at radius 34), 3 px neck with a lit top edge, whole-head rim, jittering stuck loop, hunch, claws; moth thorax, torn edges, dive stretch, trembling fold; Joss drop repainted (it bleached to a white square).
- Enemies feel (enemy.js, data.js): `hitstun_f` 14 -> 20; FINISHER / HEAVY hits stun 24 ticks, shove from 180 px/s x weight decaying over 12 ticks and lift L / M walkers; all knockback decays (same distance, front-loaded); a stuck neck absorbs hits without leaving the punish window; a broker block = 2-tick stop + shove + `hit.blocked`, and it turns 18 ticks late; the moth prefers the hero's heart; needle-neck recover 18 / cooldown 20.
- Gates: new checks with failing controls: hero.mjs `hero-parts-read`, `hero-shape`, `hero-legs-lunge`, `hero-scarf`, `hero-transitions`; anim.mjs `anim-r4-fix`; enemies.mjs `feel-stun-launch-block`, `art-r4-reads`; `clip-timing` now covers run_start, run_stop, turn, double_jump. refs/motion/*.clean.json regenerated. See FIXES-characters.md for the state of `node tools/check.mjs` while the other three fixers were editing.
- Looked at: out/review-r4/fix-characters/ (after-hero.png, after-enemies/*-strips-albedo.png, strips/runturn, turnland, djump, combo, cap/_hub3, _ls-b-crop, _fight, _broker-hub). Not looked at in a room after the change: wall slide, stillness, idle breath, the Joss drop, hurt rim, moth dive, broker throw.
- Open (other owners' files, requests filed in docs/contract-requests.md): the death collapse (play.js `deathKneelF` 20 -> 58), the dash buffer during the finisher (controller / combat), a `skill_cast` state (the clip is unreachable and is NOT part of the R4 claim), the hub cloak still snapping to navy in `final` (renderer). Not done: the vault swing; a large pale preta (design). No critic, blind or fresh-player verdict on any of this.

## R4-fix · ENGINE-SHELL · round-4 critic findings for render, ui, audio, scenes, hud, shell, tools (2026-12-02)
- Files: src/engine/render/{shaders,renderer,lights,look}.js, src/engine/audio/{audio,synth}.js, src/game/scenes/{play,manager,title,death,dive,dive_art,menus}.js, src/game/scenes/light_rig.js (new), src/game/hud/{hud,hud_art}.js, src/game/game.js, src/main.js, index.html, tools/capture.mjs, tools/review/blind-kit.mjs (new), tools/review/README.md, tools/checks/r4fix.mjs (new), docs/HARNESS.md, docs/contract-requests.md, docs/reviews/round-4/FIXES-engine-shell.md.
- Shell: a lethal hit during a door fade keeps its death (the body is unhittable while leaving; a death there calls the fade off); a door turns the day only into a room not yet entered (the slice ends at day 4, day 49 is the cap); door arrivals stand 44 px inside the room; the death is saved on the tick hp reaches 0; the title reads input from its first tick, hides CONTINUE on a fresh save and has no pause; the pause menu offers 'Give up this life' only in hub and room; a scene that fails to enter falls back to the hub; `day=` reaches the room; `run.hp` is live; windows under 640x360 shrink the frame instead of cropping it.
- Render: hero tag (`renderer.tagHero`): light clamp on its dark and pale paint, 1 px hero_ink-3 rim toward the room's cool key; flat hit flash that no longer feeds bloom; slat cookie on point lights (UBO `lfx` after the header); `poolK`; halos over far planes lift the backdrop's own hue (`bloomFar`); far-plane mirror, clamped reflections and cast-shadow bands in water; soft bar shadows (`barSoft`) and `landK` 2.0 -> 0.9; the snap keeps the three reserved soul-cyan steps for actors, effects and water (`cyanGuard`); `stats.lightsDropped`.
- Light rig: the per-room lighting corrections the critics asked for (hub pools, slats, moon patch, cloister fill, spoke shadows, far mirror; preta pools and soft bars) live in `scenes/light_rig.js` because the room files are not this fixer's; a contract request asks the owners to fold them in.
- Audio: `hit_heavy`, `hit_finisher`, `hit_plunge`, `ember_spend`; the 'hit' event picks its voice by weight.
- HUD: one-time labels, Ember-spent blink, arrival card "room, day n of 49", ring one cyan step down, gold header dims after 300 ticks, killer line and day on the six-lights screen, dive band without the hard seam and without a full white frame.
- Asked by the other fixers and done in play.js: room exits are shut while the room's waves live (god mode keeps them open for the harness), the rest censer heals once per run, the room does not run under the boon cards, the kit's i-frame blink, the shake steps through hitstop.
- Tools: `cheat spawn`, `blind-kit.mjs`, capture header notes, `tools/checks/r4fix.mjs` (13 gates with controls).
- Gates: `node tools/check.mjs` all 16 files pass; determinism passes for Lantern Street and the hub.
- Open: background planes (paint), afterimages (fx), pole tip (hero art), preview emissive (art kit), sky saturation (hub far.js), per-door bake frame (PHYS): all in docs/contract-requests.md. The ring test reads two bands at 3 of 7 positions, one band at the rest. No blind verdict on any new look value.

## R4-fix · ENVIRONMENTS · reserved colours off the grates, the hub's smithy and broken piers, a preta mid plane and a readable floor band (2026-12-02)
- Why: round-4 critics (style-hub, style-preta, blind-ab, fresh-observer, characters). One blocker: the street grates showed the hero's exact `#7ff6ff` and pure `#ffffff` on screen (LOCK 3.2, 3.5). Majors: no mid plane and a 60 px black band under every preta floor, stalls and niche walls stocked like a grid; in the hub a flat mid-grey cloister with bay-sized light polygons, a blank court right third, a full-height pier sweeping the play area, a one-tile kerb that stopped a new player two seconds in, and two unmarked exits. Finding by finding: docs/reviews/round-4/FIXES-environments.md.
- Files: src/game/art/preta/{kit,far,street,dress,pieces}.js, src/game/rooms/preta/{lantern_street,ash_stair,incense_garden}.js, src/game/art/hub/{kit,far,struct,props}.js, src/game/rooms/hub/{hub_room,hub_hooks}.js, src/engine/art/preview.js, tools/checks/{hub,preta}.mjs, tools/checks/envframe.mjs (new), docs/contract-requests.md (appended).
- Blocker: the grate opening is unlit incense_smoke 2-4 on the PLAY plane (as a back-plane emitter it left the light pass above 1 and snapped to white, cyan or the hero's mask bone; the paint was always on-ramp, which is why the Node palette check passed). Rooms set `look { sat: [1, 1, 1], dustK: 0.22 }`; censer slits and ash heaps one step down. `#ffffff` / soul-cyan-band px outside the hero: 201 / 12, 514 / 30, 256 / 15, 489 / 54 -> 0 / 0 in all four preta frames, and 5 -> 0 white in the hub court.
- Preta: far planes one teal step apart (`FAR_TONES`), slumped skull stacks in three skull sizes, hall fronts with brackets, slits and a lamp string, a soot stall row on the 0.5 plane (`midRow`, decor kind `midrow`); `courseStone` under every floor and on piers (readable `#1a2326` / `#2b3a3d` courses, string courses, weep holes); foreground sill 9-13 px with six silhouette kinds (`fgpot.pot`), rope charms and long teeth; stalls with grouped goods, a hanging rail, a counter heap, a broken shelf line and torn awnings; niche cells with variants and one dark block; fountains of 88-96 px with basins; `ashTable`, `hangPlatform`, a lit gate at Lantern Street's east end; one long lantern string per screen (the pole at x 428 is gone); the wave-2 broker on the booth roof.
- Hub: the Shore is level with the quay (no kerb); the Smithy Under the Stair (six one-way treads, doorway, rack, eight masks, forge 56 x 64 with a 28 x 24 mouth, anvil on the front plane), new pieces `hub.kaal` and `hub.tsel` (bodies only), the lift's pulley block; the Descent is a lit arch with the waterfall behind actors; cloister wall on wet_stone 1 with a three-ring warm falloff per burning niche, niche cell 20 x 26 with five dressings, roof and rail gaps, banner and counterweight; the two cloister fills no longer cast shadows; two broken foreground piers, 6 px bottom band; Wheel 220 px, fogged over its lower 40% in two Bayer bands, a mist bank on the waterline, peaks one mist step down, halo two rings, moon without emissive, sky band 3 on mist_silver 0; quay in two courses with chips, lichen and drips; pennants 8 x 13.
- Gates: `node tools/check.mjs` all check files PASS (out/review-r4/fix-environments/check-final.log; baseline 14 of 14 before the first edit). New `envframe.mjs`: `env-reserved` (rendered final frames, hero and actors masked: zero soul-cyan-band and zero `#ffffff` px in three preta rooms and both hub framings; controls: the unmasked hero and a planted white pixel each trip the counter in all six frames) and `env-flat-walk` (holding Right from the first spawn: x 731 after 260 ticks, x 1314 after 510, through the smithy stair's one-way treads on one floor; control: no input stays at x 130). `hub.mjs` gains `hub-flat-walk` (row 30 is floor end to end, rows 27-29 hold no solid tile; the old row-31 Shore and a solid stair riser both fail it) and reads the flame position from `nicheFlame()`; `preta.mjs` pit control now removes the platforms over the pit too. `tools/determinism.mjs` on the hub and Lantern Street: same log.
- Looked at: the after/ frames shore, court, hx620, hx900, hx1340, west, east, mid, lsend, ash, ashlow, garden (shore and mid as ba/ boards beside their before/), the zooms ba/z-grate, z-cloister, z-smithy, z-floorband, after/z-court-R, z-shore-wall, z-broker, z-west-plank, t3/z-west-L, and after/sprites.png. The other ba/ boards were built, not opened.
- Targets NOT met (numbers in the FIXES file, compare.mjs): preta mid band 23.1% (asked 30 +/- 3) and filled 75.8% (asked >= 82); Ash Stair filled 71.4% (asked >= 72); garden foreground ink 16.0% (asked 12-15); hub luma <= 20 share 19.4% Shore and 10.2% court (asked 20-24; the court fell because the letterbox band went); the cloister's largest mass is 28.7% MID (ref 19% dark); no frame's value correlation with its reference moved by more than 0.05 (the Shore is 0.14) and corners / centre rose in five of six frames; the Shore's p95 fell to 75 (ref 116); court warm share 10.1% (asked 5-7) and court speckled area 4.8% -> 8.1% (forge light on the gate wall).
- Open (other owners' files, requests filed): rest-heal exploit, E-only hub exit, wave-gated doors, dialogue E hint (play.js / HUD); the light rig's third cloister fill (scenes/light_rig.js) should go now that the shadow-casting fills are gone; Kaal and Tsel have no talk zone or line. Rejected with evidence: "light a third of the niches" (DESIGN_LOCK hub.lamps_lit_at_start = 7, gated by hub-lamps).

## R4-fix · COMBAT · string flow, kick and stop-shake, lethal blow, pogo lock, damage numbers, flash stamps (2026-12-02)
- Files (owned): src/game/combat/{index,feel,target}.js, src/game/player/{combat,controller,tuning}.js, src/game/fx/{fx,paint}.js, tools/checks/combat.mjs, tools/fixtures/combat-test.html. Report with every finding, before / after numbers and capture paths: docs/reviews/round-4/FIXES-combat.md. Scratch: out/review-r4/fix-combat/.
- What (all new numbers are in `TUNING.combat`, none is in DESIGN_LOCK):
  - **Chain on hit** (combat-feel F1): a kept press starts the next hit on recovery f4 / f5 of hits 1 / 2 when the hit dealt damage (`chainFromRecoveryF [4, 5]`); whiffs and blocked hits play the whole recovery. Mashed contacts in Lantern Street k6 / k27 / k56 -> k6 / k20 / k41, first kill k143 -> k113.
  - **Kick** (F6): one `'kick'` per hit tick: light 2 px along the blow, finisher / crit / vault 4, plunge 3 down, hurt 3 away (6 on the lethal hit); scaled by the screen-shake setting. Impact frame shift 0 px -> 2 / 2 / 3 px.
  - **`feel.frozen()`**: steps the active camera's shake clock, trauma and kick decay for one frozen tick, so the shake runs through the hitstop. play.js calls it (landed on COMBAT's request): the frame offset now changes on every frozen tick of a finisher, a hurt and the lethal hit (it held one value).
  - **Lethal blow** (F15): 20 f stop, 0.9 trauma, the body keeps 35 % of the knockback (it slid 23 px, now 0).
  - **Pogo lock** (F9, confirmed: dives 15 ticks apart, about 75 dmg/s against the string's 37): no new plunge for 20 sim ticks after a bounce; a press inside the lock is kept. Dives are now 34-37 ticks apart.
  - **Flash stamps** (motion #15): `hurtTick` / `hitTick` are the first DRAWN tick (update tick + 1). Every `loopTick - stamp < n` window showed n - 1 frames; the hero's 4 f rim (CHARACTERS, hero_view.js) now shows 4.
  - **Blink**: the combat FX draw a 50 % dithered copy of the hero behind the sprite during i-frames, so a blinked-off tick shows the hero dimmed (was absent 4 ticks at a time). `kit.heroBlink()` gives 2 on / 2 off; play.js uses it (landed on request).
  - **Damage numbers** (fresh-observer M7; DESIGN_LOCK ui.font): `'x:dmg' (x, topY, damage, flags)` from the kit, 3x5 digits in the combat FX, 12 px up in 30 loop ticks, crits in wrath, merge inside 6 ticks. Hurt: 10 soul-cyan chips knocked out of the body.
  - **Lunge step** 4 / 4 / 8 -> 8 / 8 / 12 px (M7: the first swing now reaches the Needle-Neck at its own stand-off; reach stays the locked 44).
  - For other fixers' requests: a dash pressed during an attack is held to the first cancellable frame (F5); `hit.blocked` runs the target's stop, ends the string and recoils 3 px (F8, kit half); `deathKneelF` 20 -> 58 so the death clip's fold and falling pole are drawn before the dissolve (motion #1); afterimages are unlit soul-cyan, two per dash (motion #11); skid / turn dust.
- Gates (after the last code edit): `node tools/check.mjs` 16 of 16 files PASS (log: out/review-r4/fix-combat/check-final.log). combat.mjs new or changed, each with a control that fails: combo-frames (measured on a whiff), chain-on-hit, kick-and-stop-shake, lethal-blow, pogo-lock, flash-stamps-blink, blocked-swing, dash-hold, fx-numbers-hurt-dim; `--browser` fixture-browser passes. out/review-r4/fix-combat/det.mjs: a 420-tick scripted fight in Lantern Street, two fresh boots, 21 checkpoints identical.
- Looked at: before / after strips of the finisher, the hurt and blink, the lethal hit through to the dissolve, the death, the dash and vault afterimages, a whiffed string on the world-fixed strip (paths in FIXES-combat.md), the damage numbers at 3x, the fixture's finisher and hurt strips. Lunge control: today's tree with the old 4 / 4 / 8 step lands 4 of 12 from 73 px (first contact k53, one bite); with 8 / 8 / 12, 5 of 12 (first contact k27, no bite).
- Landed in play.js by the SHELL fixer on COMBAT's request (docs/contract-requests.md): `sh.feel.frozen()` in frozen(), `kit.heroBlink(player)` for the blink, and the room no longer runs while the boon choice is open (perf-bugs B5; verified: 720 ticks under the cards beside a Needle-Neck, hp 100 -> 100; control without cards 100 -> 30).
- OPEN (lead): DESIGN_LOCK needs the combo_window chain note and, if wanted, `shake_trauma.finisher` 0.6 (the code is still 0.5: the lock gate rejects any difference).
- Differs / notes: `info().shell.play.combat.stats` gained `kicks, lastKickX, lastKickY, blocks`; `info().shell.play.cfx` gained `dim, numbers, merged, hurts, dims, dusts`. DESIGN_LOCK's "3 afterimages every 3 ticks" is 2 every 4 now. No real-time or by-ear verdict on any of this; crit numbers, the vault and plunge kicks and the blocked swing against a real Bone Broker were checked in the Node rig only.

## R5 · HUB STATIONS + FINALE · the five stations, evolving dialogue, the Rim Walk, the Knot and its arena, the endings (2026-12-02)
- Files (new): src/game/hub/{data,state,stations,dialogue,memories,view,panel}.js + stations-test.html; src/game/bosses/knot/{knot,art,view,index}.js + knot-test.html
  (data.js finished); src/game/rooms/wheel/{hub_of_the_wheel,hooks,index}.js; src/game/art/wheel/arena.js; src/game/art/hub/rim.js; tools/checks/finale.mjs.
  (edited): src/game/rooms/hub/{hub_room,hub_hooks}.js + hub-test.html (flags lamps/links/freed/ending), src/game/art/hub/struct.js (niches by Lamp rank,
  LIGHT_ORDER), tools/checks/hub.mjs (sections 9-13), docs/design/DESIGN_LOCK.json palettes.wheel (+ mist_silver, lamplit_stone: hub copies;
  knot_mauve: deva shade_lilac 0-2; 96 colours with hero + ui) and src/engine/art/palette.js regenerated (tools/gen-palette.mjs).
- Stations (DOM-free logic, every number mirrored from the lock and diffed): Wen's 8 Lamps (buy, re-light any rank for its full Merit), the 12 Links
  (in rim order, 1 Bead + 40-400 Merit), Kaal (weapons 2-3, Aspects after Link 2 at NOT LOCKED 60/120/180 Merit, mask fitting with the lock's unlocks),
  Tsel's 10 Vows (after the first clear, Weight <= 24), Bo's shelf (one keepsake a run; each gift unlocks the next), Yid (ledger of 12 runs, codex of
  killers, the 12 memories). Gifts: 1 Incense = +1 relationship once per NPC per run, a Bead at 5 and 10. `runModifiers()` gives a run what the hub bought.
- Persistence: save.js drops unknown meta keys, so the hub blob rides in meta.seenLines as 'hub~NN~' pieces (and in meta.hub once save.js keeps it:
  request filed); round trip proven through the real createSaveStore.
- Dialogue: 23-25 lines per NPC (Wen, Kaal, Tsel, Bo, Yid): first meeting, every boss death, the fast death, a 10-step arc (relationship; Yid on Links),
  first clear, after the true ending, rotating barks; the three bible lines kept. 12 memories (6-7 lines). Respect scan in the check.
- Station panel (UI kit, S9a frames): tabs per station, rank pips, costs, the memory read in the Mirror; same surface as the boon choice.
- Ford of Lamps: niches light with Lamp ranks (7 + ranks; aggregated per bay/storey past 12 so 49 lamps stay inside the 32-light frame), the Rim Walk
  (rows 11/15/19, reachable, 12 alcoves whose dioramas light per Link cut), a talk zone for Tsel and `station:rim` (Kaal's zone waits for the
  dialogue swap: lines.js has no Kaal line, so it would be a dead prompt), the freed animals of light
  perched on the Wheel's hub, the true ending's dark-out (a lamp out every 40 ticks, Wen, Kaal, Yid leave, Tsel poles away last).
- The Knot (DOM-free sim, enemy-system surface, own hit system for checks): P1 rooster / snake / pig on a lap (front pass hittable, back pass along the
  rim ledge), +10% to the one behind per damaging hit (cap x2), 500 ms realm-boss telegraphs; P2 ring-beast, scripted opening slam / pull / mirror then
  weights 5/3/2 (never 3 in a row), Spoke Slam over the six lanes, the Pull (60 px/s +3% per Pull, 40 ticks in the door = rebirth), Mirror of Karma
  (2 Echoes swinging the pole's first blow); P3 Unknotting (attacks blocked, pig = Stillness 2 s, rooster = Let Go 3 s, snake = 5 s calm with Ire 0,
  all doors pull 40 px/s, a segment holds the soul answering it, sweeps every 300 ticks); stagger 150 dmg / 180 ticks; phase change 90 ticks with
  'boss:phase'; the ending: release 60, clear light 120 f (#ffffff, doors stop), the Reflection; Stillness 420 f with 12 Links = true, any other input =
  ordinary, 30 s idle = ordinary. Conveyor and pull move the body by displacement, never vx.
- Art: Knot figures painted with the enemy Fig kit to S7-knot (8 poses x 3 animals, 12 ring rotations, rim and P3 pearl variants, animals of light,
  Echo and Reflection recoloured from heroStill); the arena painted to S1-hub-of-the-wheel (fingers, six spokes, hazed cold beam, 12 alcoves, ledge
  lamps by the hub's count, six dull doors, the disc).
- Gates: `node tools/check.mjs` (see the builder's final report for the run); finale.mjs 9 checks (lock mirror, wheel counts, phase HP on real hits,
  telegraphs measured from outside with a 100 ms control, P3 sweeps and Echo box lifetimes, AI cycles, determinism, unknotting on the real controller, endings, paint audit); hub.mjs
  +5 (stations-data-match-lock, hub-save-roundtrip, stations-rules, hub-dialogue, hub-progress). Every one has a negative control.
- Looked at: out/finale/knot-*-snapped.png (4x/1x beside S7 crops), out/finale/cap/{p1,p2,p3,refl}-end-final.png, out/finale/sbs-*.png
  (`side-by-side --diff`: arena IoU 0.73 / dE 0.110; rooster 0.62 / 0.22, snake 0.60 / 0.20, pig 0.80 / 0.18, ring 0.44 / 0.20),
  out/hubr5/{court,shore,rim,end}-end-final.png, out/hubst/{wen,rim,tseldlg}-end-final.png.
- Differs from the references (honest): the Knot's animals are simpler and darker than S7 (rooster tail and cape banding coarse, pig head a separate
  ball, ring rooster small); the arena has 6 doors and 6 spokes (D10) where the mood shot draws 7 and ~12 rays; the beam is paint, not volumetric;
  no fal motion clips were made and animation is pose-to-pose painted frames, not keyed rigs; the training pit is NOT built; the hub dark-out leaves
  the lamplit stone around a dead niche warm (only the flame and the lights go); no critic has seen any of it.
- Round-4 style-hub, still OPEN in my files: C1 / C2 / V1 partial as R4 left them; the light-rig fold (ENGINE-SHELL request) not done; the exit rule
  (shell). Re-measured at 7 lamps (compare.mjs, out/hubr5/cmp): shore p95 75 (ref 116), largest mass 32% DARK (R4-fix: 29% mid; ref 19% dark),
  corners/centre 0.76 (R4-fix 0.69, ref 0.53: worse, the Rim Walk scaffold now darkens the top), value corr 0.12 / 0.17 (unchanged); court p95 112,
  largest mass 43% mid (R4-fix reported 24% mid: not reproduced in this fixture), corr 0.41 / 0.60 (unchanged). At 30 lamps the cloister reads as one
  warm mass (the value structure the critic asked for is a 7-lamp frame).
- Live relight: the bake is the only place niches and alcoves are painted; stations-test.html re-bakes on every purchase (out/hubst/relight-
  {before,after}-end-final.png: 7 -> 11 lamps); the exact sequence is in the play-scene request.
- Contract requests filed (docs/contract-requests.md R5 HUB STATIONS + FINALE): save.js meta.hub; play.js dialogue import, station panel hosting,
  setHubView, the true-ending hub; run director runModifiers / recordRun / freeAnimal / flags / day-49 RUN_META; hosting the Knot; audio ids.

## R5 · RUN DIRECTOR + GAME FLOW · the 49-day run, reward doors, rewards, save mid-run, crossings, death payout, the ending (2026-12-02)
- Files (owned): src/game/run/{state,systems,compose,director,room_run,door_art}.js (new; itinerary.js + templates.js from the R5 WIP kept, checked),
  src/game/scenes/{crossing,ending}.js (new), scenes/{play,flow,title,death}.js, src/game/game.js, src/game/save.js (v2), src/game/rooms/index.js
  (naraka + deva registered, RUN_METAS), tools/checks/run.mjs (new), tools/checks/shell.mjs (save v2, hub E-only walk).
- The run: a descent starts a RunState with its own seed (root seed x run count). The director plans all 49 days (WIP itinerary: anchors,
  halves, seeded draws, forks, no repeats) from each realm's RUN_META or defs, preta stands in where a realm has no room of a role (flagged).
  A day's room is composed (calm days drop enemies, days 2-3 waves 0-1, Bright +1 wave, elite marking, roster re-roll, mirror when allowed,
  unknown enemy types stand in) with a seed of (run, day, door) only, so a resumed day is the same room.
- In the room (room_run.js): fight -> reward light (or the room's own `shop` / `rest:censer` / `shrine` / `mask` / `offering` trigger) ->
  choice cards through run/systems.js (fallback until SYSTEMS registers) -> tomorrow's doors open. Doors are painted free-standing doorways
  that glow with their reward (Bright dazzling field + threshold flare + inner-edge light, Dull soft dark-ramp haze, fixed between), a lattice
  that lifts on open, bars over the room's side exits (entry always barred). Pull +1 per Dull day, shown right of the day counter.
- Flow: title --resume--> room (Continue resumes the saved run); room --cross--> crossing (days 17/33/49: the realm's band, name, "Day N of
  49") --land--> room; room --victory--> ending (clear light, reflection, record + credits) --reborn--> hub. Death pays Merit / Beads /
  Incense / flags home and records the Echo (meta.echo; `x:echo` on that day next run); give-up pays too. Rest once per DAY on a run.
  Round-4 opens fixed here: hub Descent Gate is E only; dialogue shows an E keycap; 24-tick talk reopen cooldown.
- Debug: `goto('room', { day })` / `scene=room&day=N` (no room) = a run day; `cheat('day', N, k)`, `cheat('itinerary', seed?)`, warp
  `reward` / `door0` / `door1`; `info().run` (plan, today, path, Pull, Merit, systems), `info().shell.play.run`, `shell.crossing|ending`.
- Gates: run.mjs (calendar vs lock, 300 seeds on the game's registry + 300 on a synthetic full registry, determinism, compose, save-resume,
  door-art, and in the browser run-day-flow, run-save-resume across a reload (a won boon day stays won, no second grant), run-rest-once,
  cards-freeze, day-20 determinism, run-reserved: an open Bright door of every Light with zero #ffffff / soul-cyan px; each with a control).
- Fixed after review: the door light pixels are UNLIT (MAT.FG_SILHOUETTE) and capped at each Light's highest step under luma 170, because a
  lit or bloomed pale field snapped to #ffffff (wind, sky's pearl seam) or to the hero's #7ff6ff (water); rest healed twice (card + censer);
  elite Merit / Bead paid on the pick (backing out farmed it); up / down doors obey the run's exit rule; draw() and zone() allocate nothing.
- Side by side with S8 #18 / #19 (out/r5-run/sbs-bright.png, sbs-dull.png): IoU 0.42 / 0.39. The reference's bright door is a gold field
  with radiating rays and a much smaller frame; ours is coloured by the reward's Light, has a tiled cap, and (after the reserved-hue fix) its
  field reads as a flat lit panel rather than a dazzle; rays are faint. The reference dull door is an unlit brown panel; ours keeps the
  bible's soft dark glow.
- Looked at: door sheet (out/r5-run/doors-lit.png), run days 5/8/12/13 with the reward light, cards and fork doors, the crossing into
  Naraka, the ending, the death payout line.
- Differs / open: boons from the fallback carry no combat effect until SYSTEMS registers; Echo actor not built (record + event only); every
  boss day and the Knot are fight-room stand-ins until bosses export their rooms; the bright opening shows the renderer's diagonal dither;
  door frames can sink into busy stalls behind them; no wheel realm rooms; Pull is not yet read by the Knot.

## R5 · HERO ANIMATOR · findable hero, vault over the planted pole, Twin Sickle-Moons + Millstone, six masks, skills, quiet verbs (2026-12-02)
- Files (owned): src/game/player/hero/{rig,poses,clips,puppet,index}.js, src/game/hero_view.js, src/engine/anim/rig.js, tools/checks/hero.mjs,
  tools/checks/_hero_find.mjs (new, DOM-free findability measure; '_' so check.mjs does not run it alone), tools/fixtures/hero-test.html; refs/motion/*/*.clean.json rewritten by
  `hero.mjs --write-clean` (new: vault/vault_r5, sickle_moons, millstone, swap_strike, skills, quiet). Scratch (viewers, crops): the session scratchpad.
- Findability (fresh-observer M1 3/10, characters 1, LOCK 6.4): the hood is a back-swept cone (S4a #3: peak behind the crown, brim over the mask;
  neck 1 px shorter, shoulders under the hood) and its tip lags; the cloak's back / top edge is lit hero_ink 3 with emissive 0.32 (engine rig.js
  `rimBack`), so it survives the renderer's hero light clamp; a 1 px soul-cyan lining down the cloak's front edge is lit by the heart (`lining`
  part); the heart is a 3 x 3 heart shape; the pole's striking end is a 2-3 px iron cap (motion 5 / ENGINE-SHELL request); the scarf hangs down and
  back at rest (S4a) and streams on speed instead of being held out level. Gate `hero-findable` (browser, 6 spots: hub spawn, hub quay,
  lantern_street, ash_stair, incense_garden, test): silhouette ring out-contrasted on 96-99%, 77-296 px under the ring, 74-118 px over it or
  soul-cyan; control = the hero repainted in its ring's median (wall) tone fails in all 6.
- Secondary motion (motion 4/10): softer lag springs (zeta 0.42 -> 0.3, hem / hood weights up). `hero-secondary`: stop / jump / turn move the scarf tip
  29 px, the back hem corner 13 px, the hood tip 10 px relative to the body (lag-held control 0 px).
- Vault (motion 14): the tip plants on the floor 15 px ahead on clip tick 3 and is held there (puppet `plantAt`, unquantised, the shaft slides
  through the hand) through the push-off and the new 8-tick `vault_swing` over it, then lets go into vault_fly. `vault-plant`: tip spread 1.4 px
  for 8 ticks while the body rises 26 px; no-plant control 78 px.
- Death collapse: visible (COMBAT's deathKneelF 58 landed in R4-fix); `death-collapse` gates the fold before the dissolve; request to the run
  director to keep it.
- New clips (53 in all): sk1-sk5, sk_air, crescent (Twin Sickle-Moons: a blade in each hand, hits alternate hands, the finisher crosses both,
  the throw empties the hands while `body.throwLive`); ml1, ml2, ml_air, grind (Millstone: a stone disc face-on on a long haft, two hands, carried
  over the shoulder outside its own strings); swap_strike (2,2,3,3,4,6); skill_lamp, skill_mimic, skill_gaff, skill_gore, skill_stoop,
  skill_stoop_dive, skill_lotus (body.skillId / skillPhase pick them); let_go (6,6,6,6 loop); idle_fidget (6 frames / 60, after 360 idle ticks);
  resurface (8 frames / 60, `hero.cue('resurface')`); vault_swing. Six masks as worn (S4d #1-6: Ox horns + muzzle, Lamp bowl + flame, Monkey brow
  + muzzle, Hawk beak, Lotus petals, Fisher hook) drawn over the bone mask from `body.masks[body.maskActive]`. Timing from weapons.js / DESIGN_LOCK.
- Engine (src/engine/anim/rig.js, opt-in): part flags `rimBack`, `soulEdge` (two-pass edge light), stamp `nudge`, rasterize `show` (draw a part that is
  hidden by default: the worn weapon / mask).
- Gates: hero.mjs all PASS, new `strings-on-arc` (worst 16 deg on the millstone's linear keys), `hero-weapons-masks`, `vault-plant`,
  `hero-states-r5`, `hero-secondary`, `death-collapse`, `hero-findable`, each with a failing control; `clip-timing` now also holds swap_strike,
  let_go, idle_fidget, resurface to DESIGN_LOCK. Full `node tools/check.mjs` (out/r5-hero/check-r5.log): 21 of 24 files PASS incl.
  hero, anim, combat, slice, shell, envframe; FAIL deva.mjs (600 s timeout), naraka.mjs (naraka-reserved / naraka-findable in naraka rooms: other
  builders' work in progress), r4fix.mjs (hero-ink control, transient while the renderer files were being edited: rerun alone PASS, cloak 25, rim
  105-110 px, control 29-42 / 0-9 px). After the last edit: `node tools/check.mjs hero anim combat systems` 4 of 4 PASS.
- Looked at: zoomed albedo + dark-room preview of idle / run / apex beside S4a #3 (IoU 0.46 -> 0.48, colour diff 19% -> 17%); every new strip
  (out/hero/strip-g..k) beside its S4b / S4d crop; the six masks at 16x beside S4d #1-6; the six findability crops (`hero.mjs --find-crops` ->
  out/hero/find-*.png); the fixture (`?state=sk5&mask=ox`).
- No fal.ai spend: the motion-reference clips were not generated; the new strings are hand-keyed from S4b / S4d and the R2c critiques' rules.
- Differs from the references: the idle is still squatter than S4a #3 (the reference cloak is a wider, lighter A-line; ours is clamped to ink by the
  renderer); the lining is an addition no sheet shows; the masks are 3-6 px features at game scale (S4d draws heads 2x); the millstone reads as a
  stone ball on a long haft; sickle hands cannot reach the 26 px arc tip (IK clamps; reach within 9 px). No critic or player has seen any of this.

## R5 · NARAKA environment (realm II: The Burning and the Freezing, rooms + art)

- Files (all mine): src/game/art/naraka/{kit,far,hot,cold,fg,dress,runtime,pieces,index}.js + dev/{compose,sheet}.mjs + dev/naraka-test.html;
  src/game/rooms/naraka/{index,grid,foundry_floor,crucible_chain,breaking_floor,ice_plain,hot_spring,wardens_kitchen}.js;
  tools/checks/naraka.mjs. The R5-WIP kit.js / far.js were read, rendered and kept (crevice noise calmed, a `splay` pose, uplit feet,
  tone ladders fixed: ash and iron interleave in near-equal pairs, so a lit step is now a full band away).
- Six room templates (format v1, house pattern of rooms/preta + art/preta: 7 planes, far planes at final values, light rig in the room):
  `foundry_floor` hot combat 56x23 (S1-foundry-floor: edge-on grate catwalk over a crusted slag river with hot pools, the great furnace
  with a 2 s pulsing shadow-casting mouth, brick stacks, a crucible pouring into the slag channel you must jump, the ingot stack the
  Ox-Skull Warden stuns on, a cool shaft through a ceiling crack); `crucible_chain` hot vertical 40x46 (climb on crucibles hung from
  chains over a slag pool under the furnace; a pour falls the whole height); `breaking_floor` both / transition 40x46 (day 24: the hot
  hall's iron floor with molten cracks breaks, drips fall into Utpala: lobed lotus-ice walls with coral-cracked sinners, the frozen crowd,
  the Coil, mirror-ice floor); `ice_plain` cold combat 60x23 (S1-ice-plain: colossal ice pillars with splayed sinners, rock outcrops
  under frost ledges, three braziers, the moon through two roof openings); `hot_spring` cold rest 40x23 (`rest:censer` over a steaming
  spring sunk under a stone slab: water below the walkway, LOCK 5.4); `wardens_kitchen` cold shop 40x23 (`shop` at the cauldron, ice-cut
  shelves with pots grouped unevenly, braziers). Doors chain in that order and close the loop. Enemy waves use ox_skull_warden,
  linewright, lotus_penitent (cold half only).
- SIZES differ from DESIGN_LOCK: crucible_chain 28x46 -> 40x46, hot_spring and wardens_kitchen 32x23 -> 40x23 (parseRoom's 40-tile
  minimum, ROOM_RULES.minW). Lead: either change the lock or the rule.
- Signature effects: heat shimmer (renderer.shimmer, view-culled, <= 8 per frame) over slag, pours and furnace mouths; translucent ice:
  sinners painted inside the ice whose coral cracks (recorded at bake as GLYPH runs) brighten under a sweeping band at runtime (the
  caustic cookie the renderer lacks: contract request), mirror ice (WATER pixels in floor faces). Runtime also: furnace pulse, pours with
  splash sparks, embers off slag, steam from vents and the spring, slag drips from the broken floor, swinging crucibles (verlet), four-frame
  brazier flames with flickering shadow-casting warm lights, frost motes.
- RUN_META exported (kind, half, entry/exits, doorSpots, rewardSpot per template); `MOOD_CAMS` (the framings checks and critics capture);
  `warmZonesOf(def)` for whoever builds Frost.
- Gate: tools/checks/naraka.mjs, 12 checks, each with a control that must fail: rooms-valid, run-meta (+ stand-in count over 50 seeds,
  guarded import), bake-determinism, planes, palette (96-colour naraka set, no #000000, no colour in the soul-cyan band), light-budget,
  frame (FG 8-15 %, far >= 18 %, back <= 40 % at every mood camera), runtime replay, dom-free, and two RENDERED-frame checks through the
  fixture (swiftshader): reserved (0 soul-cyan-band and 0 #ffffff px outside the hero, which caught #ffffff frost caps under the cold key
  and bloom: caps now stop at frost 2) and findable (at every reachable floor spot in view, the backdrop or the floor lip is >= 2 value
  steps over hero_ink 1 at 75 % of spots, the lip >= 1 step at 60 %; control: the same frames with lights off and a dimmed grade fail).
- Compared beside the S1 mood shots (tools/review/compare.mjs, hero at the framing): foundry_floor west value corr 8/40 px 0.45 / 0.67
  (p50 42 vs 38); ice_plain 0.53 / 0.60 (p50 102 vs 106); breaking_floor framing 0.44 / 0.62. Boards in out/naraka/cmp, captures in
  out/naraka/cap.

## R5 · DEVA ENEMY + BOSS · Gilded Sentinel, Halo Singer, Garland Swarm, Moha the Sleeping Sovereign and the Throne of Sweet Sleep (2026-12-02)
- Files (all new; nothing outside this list was edited): src/game/enemies/deva/{data,entity,fx,hazards,gilded_sentinel,halo_singer,garland_swarm,
  index}.js, src/game/enemies/deva/art/{index,sentinel,singer,garland}.js, src/game/bosses/moha/{data,fight,art,view,dreams,arena}.js,
  tools/checks/deva_foes.mjs, tools/fixtures/deva-foes.html. The R5 WIP left nothing in these paths. (This entry was appended once before and lost
  when another writer replaced the file from a stale copy; several other R5 entries above it went the same way.)
- Seam: `attachDeva(enemies)` decorates the shared enemy system object (spawn / spawnFromRoom / reset / update / submit / afterResolve / lights /
  draw / killAll / digest each call what they wrap); `DevaEnemy` re-inits the base Enemy with deva rows (as NarakaEnemy does), swaps sys.fx to a
  deva pool (gold leaf, petals, pearl motes) for its own tick and hits, and calls `beh.always(e, world)` every tick in every state. Deva art
  registers through `registerEnemyArt` (never imported by enemies/index.js, so enemies.mjs keeps judging preta art on preta ramps).
- Enemies (numbers mirrored from DESIGN_LOCK; builder tuning in DEVA_TUNING, NOT LOCKED): the Sentinel advances, glints 6 f and holds its guard 50 f
  (telegraph on the guard's first tick), turns every FRONTAL blow while it walks / watches / guards (0 damage, parry_clang) into a 20-damage counter
  slash whose box never comes before 21 ticks after that telegraph; it turns 22 ticks late (its back is a window); 30 f open recovery; below 50 %
  the gold has peeled (every clip has a `_p` twin) and it takes x1.5. The Singer hovers 160 px out and above, raises its hoop 600 ms (hoop + hands
  rimmed, a 1 px wrath outline grows round the hoop), then a song ring grows 2 px/f with a 64 deg gap on its facing side tilted 24 deg up (a hero
  standing still is hit; a jump or dash into the gap passes); rings stack and are culled to the room; a plunge Grounds it (falls, lies 90 f). The
  Swarm is twelve flowers in one body (a flock sim, drawn flower by flower, joined by 1 px stems): the petals turn toward the hero (0.35 s), the
  flock lunges; a touch deals 4 and emits `x:drowsy` (20); every dash through scatters it 120 f and kills 3 flowers; `statusMult.burn` 2.
- Moha (fight.js): seated asleep in P1 (Golden Orb: a slow homing orb growing 3 -> 12 px; Snore: the belly swells, a lilac fog wave rolls both ways
  along the floor, +40 drowsiness unless in Stillness; Dreams: three dream-copies of the realm I enemies spawn as real enemies re-toned to lilac
  haze, each killed deals 6 % = 228). P2 at 66 %: the mask cracks, a boar snout pushes through, he comes down as the boar (Waking Charge: hoof
  scrape 750 ms, a full-room charge to the wall, 40 f stunned there; the head box reaches the dais's top tread, the ledges at y 208 are the dodge);
  the key light sets gold -> lilac over 60 s and the sun disc sinks behind the far planes. P3 at 33 %: darkness (lamps out, sky covered, ambient
  dropped), a near-black boar lit by a thin BROKEN gold ring that fades with his HP; Hunt (333 ms floored to 21 t: ear twitch + head drop, a charge
  at the heart-light, or at the last noise while the hero holds Stillness; hits within 30 f of Stillness deal x2). Phase changes 90 f,
  invulnerable, damage clamped on the line (one blow never skips a phase); stagger rule 320 damage in 180 f -> 96 f stagger (x1.25), then 300 f
  immune; picker = scripted opening per phase (orb, snore, dreams / charge / hunt), then weighted on its own stream, never three in a row, never
  Dreams while a dream lives. Defeat: kill, a sigh, the boar shrinks to a sleeping piglet of light that rises out of the frame, `x:boss-freed`
  ('pig', ...), `done`. HUD hook: `bar()` and the events `x:boss-intro`, `x:boss-hp`, `boss:phase`.
- Art (art.js, three ramps each, LOCK 1.6): the sleeper (rose robe, gold mask + a low diadem with upswept roof-curl tips and a rose stone, ivory
  hands, a collar of wilting roses: no ermine, no Western crown, no throne in the figure), the boar (umber hide, rose robe with a gold border,
  gilded tusks), the dark boar (umber 0-1 + the emissive ring), the piglet (pearl + dusk haze). Frames face right and are flipped to face the hero.
- Arena (arena.js, 40 x 23, kind 'boss', boss 'moha') on S1-throne_game with the INDEX / D10 fixes: a deva-palace throne (pavilion crest with
  upswept eaves, cloud-curl panel and finials, lotus-petal plinth, rose cushion, wilting rose / lilac garlands), its long cast shadow across the dais
  (the sheet's stray block is not copied), edge-on marble floor with a double gold inlay and a sky-pool WATER strip, one-way dais treads and
  marble ledges, halo lamps on stands (flames at runtime, real warm lights), the violet pool uplight (cool), gold-roofed pavilions and far pagodas
  in the haze, the drapery frame (14.8 %) with tasselled cords. The sky is calm ordered-dither bands (env.look: no far squash, no air lift, no
  open-sky shafts or dust; grade neutral). Runtime: gold leaf falling, the setting sun, the Hunt's darkness, read from `room.boss`.
- Gates: `node tools/checks/deva_foes.mjs` 15/15 PASS (13 s; `--no-browser` skips the last), each with a failing control: deva + Moha lock mirrors
  and prose numbers; AI cycles in the sim (control: a frozen behaviour); every verb and weakness (parry / counter / back / recovery / peel, ring
  growth + gap, Grounded, Lull + drowsiness, every dash scatters and kills 3, dead flowers fall; controls: no parry, the flock hook off);
  telegraph minimums measured from outside incl. a blow on the guard's first tick and every Moha attack (controls: zero-telegraph counter 2 t,
  unfloored Moha 20 t); phases exactly at 2508 / 1254, a 3000 blow stops on the line, invulnerable change, stagger, dreams 3 x 228, sunset,
  darkness, Stillness x2 + lost target, the charge reaches the dais top but not the ledges, defeat + the freed pig, picker without triples
  (controls: unclamped fight skips phase 2, rule off makes triples); determinism (control: another seed); palette / ramps / rims / sizes (control:
  a planted wrath pixel); art determinism; dream tone; S6-deva silhouette IoU per crop (each highest on its own); the arena (frame 8-15 %, deva
  ramps only, warm + cool; control: a half-screen curtain); RENDERED finals in the browser (arena P1-P3 + a live fight: 0 soul-cyan, 0 #ffffff
  outside the hero; controls: hero unmasked, planted white). That gate caught white on the lamp flames, the ledge / tread lips (ivory step 5 in
  the play layer, now step 4), spent song rings and the piglet; all fixed.
- LOOKED at: strips 4x / 1x beside the crops (out/deva-foes/sheets/*-strips-{albedo,snapped}.png), side-by-side --diff (out/deva-foes/sbs: sentinel
  idle IoU 0.59, attack 0.41, singer idle 0.53, garland idle 0.44, Moha seated 0.71 (crop includes the throne), scrape 0.62, hunt 0.57, piglet
  0.59), fixture captures (--strict, out/deva-foes/cap: strips of each foe + peeled, boss clips, arena P1/P2/P3, a live fight). Sizes: sentinel 59
  (56), singer body 26 (28), garland flock 46x32 (40x24), boar 129x87 (120x96). No fal spend (motion hand-keyed).
- Not wired into the game: play.js / rooms/index.js / the deva RUN_META (requests in contract-requests.md, R5 DEVA enemy + boss builder). Honest
  gaps: the boss art is below the S7 sheet (the sleeper's robe is round balloon masses, the boar's legs are capsules, the wake is three keys); the
  Sentinel reads gold-heavy next to the sheet's rose-and-ivory lamellar and its peeled look is subtle; wilted Garland flowers read as dark blobs;
  dreams are re-toned, not translucent. For the lead: the ledges are a complete dodge for the P2 / P3 charges (the lock gives P2 and P3 one attack
  each), so a hero can wait there; the integrator must call `boss.dispose()` on room exit (it unhooks its 'kill' listener); the song rings'
  particle cost was not measured in the full game.
- Full game: the integrator's rooms/index.js already imports realm II (`RUN_METAS.naraka`); `index.html?scene=room&day=17|24|25|30`
  boots foundry_floor / breaking_floor / ice_plain / wardens_kitchen with the real hero and the naraka enemies, `--strict` capture, no
  page errors (out/naraka/cap/game-contact.png).
- `node tools/check.mjs`: 24 of 25 PASS; run.mjs `run-reserved` FAILS on #ffffff inside the run director's Bright-doorway boxes on preta
  days 3, 4, 5, 12 and on day 26 (ash_stair, a preta stand-in): not a naraka room, not my files.
- Still differs from the references: the hot rooms' far smoke is flatter and greyer than S1-foundry-floor's warm haze, and the river is
  wider and busier; the cold rooms' far haze is large soft shapes with little structure and their back-plane ice is bluer and blockier
  than S1-ice-plain's pale pillars; the Coil reads as a scaled arc, not yet a serpent with an eye; the frozen crowd is small; the caustic
  is a crack-glow sweep, not a light cookie; braziers' warm light rings on pale ice band visibly. No critic or player has seen any of it.

## R5 · PRETA BOSS + ROOMS · the Mother of Hunger and Mother's Larder, three new preta templates, the R4 style-preta leftovers (2026-12-02)
- Boss (src/game/bosses/mother_of_hunger/: data.js, brain.js, art.js, view.js, index.js; dev/sheet.mjs, dev/strip.mjs). Numbers mirror DESIGN_LOCK
  `bosses.mother_of_hunger` (hp 1800, phases 100-66 / 66-33 / 33-0, every attack's telegraph_ms and damage, transition 90 f); builder numbers are
  TUNING, NOT LOCKED. Only the head (120 x 100) and hands (64 x 80) are actors; her belly is the arena's far set piece. P1 Hand Slam (the hand
  rises over the hero, its floor shadow grows 667 ms, aim locks at 70 %, slams, stays planted 40 f to be punished), Gulp Vortex (the head sinks to
  the floor on the far side, mouth wind-up rimmed, pulls 60 px/s for 90 f, Joss motes slide to her lips and heal 1 % each), Coin Rain (12 spots
  shimmer on the roof, coins fall and land as Joss motes the hero can pick up before she gulps them). P2: she tears the offering bell down in
  the transition; Bell Drop (carried over the hero, shadow, drop, two ground waves to jump), Furnace Arc (the belly's cracks turn wrath in the
  wind-up only, 7 embers arc out and burn where they land, far side to near side), Gorge (she swallows one of the four offering lanterns: the
  room, its lantern strings included, drops to the heart-light for 8 s). P3 Starving: the room drops to lamplight, her eyes are the light,
  Starving Bites (3 floor bulges rimmed in the wind-up, jaws rise), the Endless Gulp pull 40 px/s; Let Go 50 Joss (or all you carry) stops her
  2 s at x1.5: the arena runtime counts SYSTEMS' 'x:let-go' drops and hands them to the counter. Weighted picker with a scripted opening per
  phase and no third repeat; stagger rule (110 damage inside a 150 f window: 110 f on the floor at x1.25, then immune 420 f); phases
  monotonic (a Gulp heal never reverts one). Defeat per the lock: the brass rooster bursts out and flies up-right toward the Wheel, head and
  hands dissolve to pearl, the belly banks to embers, a small starved preta of pearl light kneels, eats one offered grain and lets go as light
  ('kill', then mode 'gone'). Events: 'telegraph' with the audio director's mother_* ids, 'boss:phase' (id, phase, hp, max), 'x:boss' (kind,
  id, a, b: the Coil's and the Knot's shape: start / hp / defeat, plus stagger / letgo / rooster / freed). Wrath magenta only in rim variants
  shown in wind-ups and live strikes.
- Art against S7-mother: head in profile (sculpted height field, ember eye at rest, dropped jaw, a few 1 px strands), the hand ends in a
  forearm fading into shadow (no stump), the belly is stretched skin (folds that follow the dome, ribs arcing from a sternum line, a pinched
  navel, ember seams low down: no starburst, no gradient egg, no boulder), a brass rooster, a starved pearl preta with a grain (not the
  sheet's bedsheet ghost). Side-by-side vs the crops (out/mother/sbs-*.png): head IoU 0.39 (the crop holds a long hanging neck the 120 x 100
  box cannot), gape 0.47, hand 0.31. Sheets: out/mother/mother-sheet-{1x,4x}.png, mother-pieces-*.png, belly-2x.png; Node fight strip with the
  shared-hit seam: out/mother/fight-strip-1100.png; real renderer: out/r5-preta/v3/larder-p1-strip.png, out/r5-preta/fx/contact.png (P2, the
  Gorge dark, P3, the defeat, through the preta fixture's new `bossHurt(n)`).
- Arena (src/game/rooms/preta/mothers_larder.js): 40 x 23, camera locked, composed on S1-mothers-larder: the belly fills the back plane between
  two skull shelves (the second level), the bell on its chain, red lanterns on catenaries, offerings at her base, a cold ray from a grate upper
  left onto the entry, haze in the upper corners. The runtime (`larderRuntime`) = the preta runtime + the boss + her light over the room.
  WIRING NOT DONE in play.js (not mine): she runs in a fallback that hurts the hero through its own onHit and takes the pole's swings
  through 'x:swing' (a swing lands: damage number 6 on the planted hand, out/r5-preta/v6/larder-hit2-final.png); the generic `rt.combat` seam
  is filed (docs/contract-requests.md "R5 · PRETA BOSS + ROOMS -> INTEGRATOR"). Without it the play scene sees no waves in the larder, so the
  room counts as clear (doors open) on its first tick.
- New preta templates (rooms/preta/): mirage_fountain_court (combat 48 x 23, S1-preta-miragefountain: three dry fountains, the Craving's
  mirage pools in the runtime: water-shimmer from > 64 px, slag 8 / 0.5 s or true water +5 in Stillness up close, exactly half true by rank),
  bone_market (vertical 40 x 46: a market stacked up an ossuary shaft, landings with stalls, two smoke vents that lift 6 tiles (ridden:
  out/r5-preta/v6/market2-vent-strip.png), side frame columns), shrine_hall.js -> preta_light_shrine and preta_mask_hall (one vaulted hall, a
  floor-standing altar under the cold ray with trigger 'shrine' / 'mask', walkable flat; the mask hall's rack of the six past-life masks stands
  behind it). New painters art/preta/hall.js (altar, mask, maskWall, vent), runtime 'vent' and 'pool', fg 'fgside'. rooms/preta/index.js:
  PRETA_ROOMS (8), PRETA_ALL, RUN_META (8 templates: combat / vertical / traversal / rest / light_shrine / mask_hall / boss); PRETA_SET (the R4
  loop r4fix walks) unchanged. Size notes for the lead: light_shrine / mask_hall are 40 wide (the lock's 30 / 32 are under the format
  minimum); bone_market is the lock's ossuary_stack widened to 40.
- R4 style-preta leftovers (real game, nohud god seed 7, compare.mjs, before -> after): filled west 75.9 -> 78.9, east 79.0 -> 81.0, ash 72.4 ->
  77.0 (Ash Stair target >= 72: met), garden 63.2 -> 69.9 (>= 82: NOT met); mid band west 23.1 -> 23.0, east 25.5 -> 25.4, ash 20.3 -> 22.9,
  garden 15.7 -> 21.4 (30 +/- 3: NOT met). How: FAR1 bodies and the mist banks one teal step down, smoke ribbons inside the haze banks, a
  hairline crack or pock in about half the dressed stones, the garden gains the mid stall row, far strings and a skull stack. Tried and
  backed out: dropping the haze to teal 2 lifted the mid band to 25-30 % but fused 15-24 % of the FAR1 silhouette edges into the haze (the R4
  'planes separate by outline only' finding); the haze stays >= teal 3 and FAR1's lit step stays under it (fused edges above the mist 0-1.7 %).
- Hero findability in the new rooms (cloak luma 25): backdrop median 54-69, p25 36-54 (the court's darkest quarter is one step, not two).
- Gates: tools/checks/preta.mjs covers all 8 rooms (validity + RUN_META, determinism, planes, palette, light budget, shafts, frame, runtime); new
  tools/checks/preta_boss.mjs (11 checks with failing controls: lock mirror, prose numbers, telegraphs measured to the first live box, rim
  discipline, phases on the crossing hit + monotonic, AI cycles over a whole fight, Let Go, determinism, art palette, arena, rendered R5 frames
  free of soul-cyan and #ffffff). Full `node tools/check.mjs`: 24 of 25 (naraka.mjs red: the naraka fixture page throws "Unexpected token
  'export'", another builder's file mid-change). Fixed on the way: #ffffff from the mask wall's lamp, the dissolve's pearl rows and the small
  preta; an `altar` marker's `kind` param overwrote the decor kind (now `form`); a dais tile that would have stopped the walk.
- Open / not done: play.js wiring and a HUD boss bar (requests filed); no cheat reaches her later phases in the real game (the preta fixture,
  the Node strip and the checks do); the R4 light rig still holds preta entries (RENDER's fold request, not taken); no fal motion references
  (head and hands are hand-keyed tweens with eased strikes); the face reads more skull than the sheet's gaunt skin; Pawn Shop of Bones,
  Grate Well, Mouth Market, Bell Cistern and Offering Hall are not built (shop day 14 falls back to rest).

## R5 · NARAKA ENEMY + BOSS · Ox-Skull Warden, Linewright, Lotus Penitent, the Divided Coil and the Coil Chamber (entry RE-ADDED by the INTEGRATOR from the builder's report; the original was lost when CHANGELOG.md was overwritten from a stale copy)
- Files: src/game/enemies/naraka/{system,view,entity,hazards,lotus_penitent,linewright,ox_skull_warden,data,fx}.js, enemies/naraka/art/*,
  src/game/bosses/divided_coil/{data,coil,art,view,arena}.js, tools/checks/naraka_foes.mjs, tools/fixtures/naraka-foes.html.
- `createNarakaEnemySystem(opts)` is a superset of the realm I system (same options, same object) adding the three naraka enemies, their hazards
  (lines, petals / shards, burning ground, ice slick, frost), the Coil (six moves, phases at 66 / 33 %, stagger, scales, walls in phase 2,
  `bossBar()`, `x:boss` / `boss:phase`). Gate naraka_foes.mjs 11/11 with controls. No fal spend.
- Open (builder's words): Lotus face featureless, Ox head pitched low, Coil wind-up head boxy (IoU 0.60), ring beaded, Coil Chamber's two far
  planes meet at a painted seam.

## R5 · DEVA environment · realm III, the Gilded Wilt: six rooms and the art kit (entry RE-ADDED by the INTEGRATOR from the builder's report)
- Files: src/game/art/deva/{kit,far,pieces,dress,runtime,index}.js + dev/*, src/game/rooms/deva/{index,grid,terrace_garden,sky_pool,bell_tower,
  gate_of_dusk,bazaar_of_nectar,sleeping_chamber}.js, tools/checks/deva.mjs (13/13 with controls).
- Gate of Dusk sets the sun as the hero crosses (8 sky stages, renderer.setSun); petals, gold leaf, mirror pools, a swinging gilt lamp, halo
  lamps; hazards (sleep pollen, falling heads, sunbeam lines) emit `x:room-hazard` / `x:affliction` (wired by the integrator this round).
- Open: play band reads lilac-cool (warm share 42 % vs 75 % in S1), the sleeping face is soft, trees repeat one dome, pool reflections noisy.

## R5 · SYSTEMS · boons, statuses, masks, weapons 2 and 3, afflictions, currencies, the Echo (entry RE-ADDED by the INTEGRATOR from the builder's report)
- Files: src/game/systems/{status,boons,masks,afflictions,currencies,echo,runtime,index,data,mods}.js, src/game/player/{combat,controller,tuning}.js,
  src/game/combat/{index,weapons,joss,target,health}.js, src/game/fx/{status,fx}.js, tools/checks/systems.mjs (17/17), combat.mjs,
  tools/fixtures/combat-test.html.
- One modifier record rebuilt in a fixed order (lamps, links, keepsake, boons, vows); all 24 boons, 5 statuses, 6 masks with swap (300 f) and
  skills, the Sickle-Moons and the Millstone, Craving / Ire / Frost / Drowsiness, shop / heal / mask offers in the run director's shape.
- Open: Resonance marker does not match S8 (IoU 0.17); enemies do not yet honour status-only hits, Chill slow, holds, Weight poise, Ire revives.

## R5 · AUDIO DIRECTOR + RENDER polish · 279 synthesised recipes, 8 music beds, heartbeat, adaptive combat layer, q=high shadows (entry RE-ADDED by the INTEGRATOR from the builder's report)
- Files: src/engine/audio/{audio,synth,sfx_families,loop,tracks}.js, assets/audio/music/* + build-music.mjs + README.md,
  src/engine/render/{renderer,shaders,look}.js, tools/checks/audio.mjs (21/21), render.mjs, tools/fixtures/audio-test.html.
- Beds from google/lyria-3.5 through tools/fal.mjs ($0.80), cut to whole-bar loops, -20 LUFS, Ogg Opus + AAC; sample-exact loops with tail
  crossfades. Hero pixels snap inside their own hero ramp (navy-cloak fix). `renderer.prepareRoom` splits setRoom.
- Open: nobody has listened; combat layer is a drone, not stems; the light rig is not folded.

## R5 · INTEGRATOR · the whole game wired: three realms, four bosses, the 49-day run, stations, both endings (2026-12-02)
- Files (owned): src/game/scenes/play.js (wiring), src/game/scenes/boss_host.js (new), src/game/rooms/index.js, src/main.js. Marked one-line
  fixes elsewhere ("INTEGRATOR R5"): src/game/game.js (registerSystems, hub run modifiers + startRun, ledger, ending kind, cheats
  boss-hurt / boss-phase / knot-release / meta, stale music / hud:run stubs), src/game/save.js (meta.hub), src/game/rooms/hub/hub_room.js
  (Kaal's talk zone). Docs: ARCHITECTURE §13, HARNESS (option flag, cheats, q=high), contract-requests (every R5 entry answered).
- Wired: naraka enemy system + deva layer in every room (knows() so compose stands nothing in); one boss host for the Mother (rt.combat), the
  Coil (enemy system), Moha and the Knot, with one boss bar; doors / reward wait for the boss; `x:boss-down` frees the realm animal at the
  Wheel and sets coil_killed; Knot endings: ordinary -> ending -> hub (Bo's clear line), true -> ending -> hub dark-out (input locked until the
  runtime says done, then relit), rebirth -> death flow. Boss days resumed after the win come back with the boss gone. Systems:
  enterRoom / setWeapon / setSystems / startRun from the hub's Lamps, Links, keepsake, Vows, loadout. Hub: stations.js dialogue, a second
  Interact opens the NPC's station, the Rim Walk's Links, live relight after a purchase. Deva hazards and drowsiness; audio setHeart and
  the cold-half bed; lavender heart pool on the cold half; resurface cue on rebirth; prompt kept on screen.
- Hub -> run verified: Steady Flame 3 + Fortune 2 bought, the Twin Sickle-Moons unlocked and chosen at Kaal, gate with E -> day 2 with max HP 130, 50 Joss, the sickle clips in hand. src/game/run/state.js sanitizeRun now keeps keepsake / vows / breaths / rerolls across Continue (marked fix).
- Fixed on the way: the station panel's `open` is both a getter and a method (the method wins), so `panel.open` was always truthy and froze
  every room; hosted through `isOpen()`. Moha's dream copies were named "a Bone Broker's coin" on the death screen.
- Verified (out/r5-int/): every run day 2-48 boots and clears in the full game (both doors where a fork exists); each boss to defeat (cheat
  damage) and with real swings (all four lose HP to the pole: Mother 1800->1738, Coil 2800->2718 with 7 hits by a bot that chases the exposed head, Moha 3800->3210, Knot 5400->5266); death
  screen names each boss; rewards mask / elite / union / rest / heal shrine / shop / antechamber / heal / offering / boon all apply and the
  boons show in the next room's systems record; won boss days 16 / 32 / 48 resume clean; both endings played to the hub; a descent after the
  true ending works.
- Gates on the final tree: `node tools/check.mjs` all 25 files pass (out/r5-int/check-final.log); `tools/determinism.mjs` PASS for scene=hub,
  Lantern Street, day 32 (Coil) and day 49 (Knot); the strict scripted playthrough (out/r5-int/playthrough-script.txt: title -> hub -> Bo's
  line -> walk to the gate -> E -> dive -> Lantern Street -> telegraph + combo strips -> bitten -> death -> rebirth, Bo's line) exits 0 with no
  page errors, 27 PNGs byte-identical over two runs; Metal perf in Lantern Street combat 60 fps, 840/840 ticks, sim 0.17 ms, render 0.46 ms
  (load ~40); day 32 60 fps (0.10 / 0.37 ms), day 48 60 fps (0.16 / 0.52 ms).
- Not done: the Echo is not spawned; door switch still one frame (RENDER's staging request); slick-ice friction and slag 25 + knockback; ice
  caustic cookie; status effects on realm I enemies; the ending scene's text does not tell the true ending from the ordinary one.
- NOT LOCKED numbers added: cold-half heart pool 0xb8b0d0.

## R7 · lead · mouse controls
- Files: src/engine/core/input.js, src/game/scenes/menus.js, src/game/game.js, src/game/scenes/title.js, docs/ARCHITECTURE.md
- What: left click attacks, right click is the special, mouse side buttons dash; clicks drive the pause menu; title footer says CLICK SELECT; context menu and side-button history navigation suppressed.
- Gates: out/r7/mouse-probe.mjs (real CDP mouse events: left -> atk1, right -> vault, back/forward -> dash; middle-click control unchanged; contextmenu prevented), out/r7/pause-probe.mjs (Esc then click resumes, no stray attack), node tools/check.mjs 25/25.

## R7 · lead · feel pass (fluid strings, air vault, jump feel)
- Files: src/game/player/{combat,controller,tuning}.js, src/game/combat/weapons.js, src/game/scenes/play.js, docs/design/DESIGN_LOCK.json, tools/checks/{feel,combat,finale}.mjs, docs/reviews/round-7/FEEL.md
- What: see docs/reviews/round-7/FEEL.md (rules, before / target / after table, side effects).
- Gates: node tools/check.mjs 26/26 (new: feel.mjs with a classic-rules control), determinism in Lantern Street, perf 60 fps in combat.

## R8 · lead · launcher, enemy juggle, air string with a spike
- Files: src/game/combat/weapons.js, src/game/player/{combat,tuning}.js, src/game/enemies/{enemy,data}.js, src/game/fx/{fx,paint}.js, src/game/scenes/play.js, tools/checks/juggle.mjs, docs/reviews/round-8/
- What: see docs/reviews/round-8/JUGGLE.md.
- Gates: node tools/check.mjs 27/27 (new: juggle.mjs, in the real game, with a plain-hit control); determinism in Lantern Street.

## R10 · lead · the kill is a moment, and false Joss stays put
- Files: src/game/combat/{index,joss,target}.js, src/game/enemies/{enemy,data,look}.js, src/game/enemies/deva/{index,garland_swarm}.js, src/game/fx/fx.js, src/game/player/{combat,tuning}.js, src/game/scenes/play.js, src/game/systems/{afflictions,data}.js, docs/design/{DESIGN_LOCK.json,WORLD_BIBLE.md}, tools/checks/{kill,systems}.mjs, docs/reviews/round-10/
- What: round-9 oracle change 1 only; see docs/reviews/round-10/KILL.md (before / target / after table, rules, not done).
- Gates: see KILL.md and the pull request.

## R9 · art audit follow-up · soft grate shafts in the Hungry Lanterns
- Files: src/engine/render/{look,shaders,renderer}.js, src/game/rooms/preta/{grid,lantern_street,ash_stair,incense_garden,mirage_fountain_court,bone_market,shrine_hall,mothers_larder}.js, src/game/scenes/light_rig.js, tools/checks/envframe.mjs, docs/HARNESS.md, docs/reviews/round-9/LIGHT-BUILD.md (+ img/build)
- What: the eight preta rooms' grate shafts are soft beams with one landing patch instead of stripes (look.shaftSoft; PRETA_SHAFT in rooms/preta/grid.js). Two more look settings exist and are used by no room (glowLit, lightK). Every other room renders as before. See docs/reviews/round-9/LIGHT-BUILD.md for the blind verdicts and what was rejected.
- Gates: node tools/check.mjs 27/27 (new: env-shaft-rim in envframe.mjs, with a control); determinism in Lantern Street; perf 60 fps on Metal. Blind A/B, both orders, 5 frames: soft shaft 5 of 5 with a Claude judge and 5 of 5 with a Gemini judge.
- Notes: hero.mjs, enemies.mjs and deva_foes.mjs read the full-size sheets in refs/locked/*.png, which are gitignored: in a fresh worktree they fail until those files are copied or linked from the main checkout. Warm pools (glowLit 2 + lightK 1.5) failed run-reserved (reward orbs reach #ffffff and the soul-cyan band) and hero-ink; do not raise lightK in a room with a reward orb until the orbs are exempt.

## R9 · paint pass · warm emitter light in the Hungry Lanterns; de-lit paint found blocked
- Files: src/engine/render/{look,shaders}.js, src/game/rooms/preta/*.js, docs/HARNESS.md, docs/reviews/round-9/LIGHT-BUILD.md (+ img/paint)
- What: look.glowLit 2 in the eight preta rooms (PRETA_WARM): warm glows light the paint beside them. White and blue glows pass nothing.
- Gates: node tools/check.mjs 27/27; determinism in Lantern Street. Blind A/B low to medium confidence (LIGHT-BUILD.md).
- Notes: de-lighting the preta paint and darkening the far planes did NOT ship: the preta ramps have no warm-grey step, so warm light on cool stone snaps into rings (shown for stone only; wood, cloth and bone untested; a DESIGN_LOCK change); the far planes are at the teal ramp's floor. Branch claude/forty-nine-days-review-9b2ce0 (97584cc, local) overlaps the preta backdrop, four room files and envframe.mjs.

## R9 · fix · emitter light skips unlit backdrop
- Files: src/engine/render/{shaders,renderer,look}.js
- What: unlit paint on the back and play planes keeps its painted value under look.glowLit. Without this, combining it with the stage band on commit 97584cc (unlit repaint behind the actors) put pale halo discs round glowing enemies. Unlit accents in front of the actors (mirage dashes) are lit as before.
- Gates: node tools/check.mjs 27/27. On this branch alone 26 room frames and 9 reward and door frames are pixel-identical before and after.
- Notes: on a trial merge with 97584cc the pixels this changes all equal the glowlit=0 frame, and lit surfaces are still warmed. A second interaction is not fixed: the soft shaft brightens the air behind that branch's paler lantern moth in Mirage Fountain Court (median outline contrast 0.204 merged, 0.279 on 97584cc alone, 0.276 merged with the old shaft).

## R9 · stage move · stage band, enemy rims and the new moth in the Hungry Lanterns
- Files: src/game/art/preta/{stage,dress,pieces,runtime}.js, src/game/rooms/preta/{lantern_street,ash_stair,bone_market,mirage_fountain_court}.js, src/game/run/door_art.js, src/game/enemies/art/{props,needle_neck,lantern_moth,bone_broker}.js, tools/checks/{enemies,envframe}.mjs, docs/reviews/round-9/img/stage
- What: carried from commit 97584cc: the stage band behind the fighters (switch STAGE_BAND.on, one stageBand line per room) with its lamps out, held lantern strings and lowered doorway glow, a 1 px pale rim on the three Preta enemies, and the cool moth with torn wings. Not carried: coins, False Joss, kill, juggle, stops, masks, death and dive skips. Main merged in.
- Gates: node tools/check.mjs 27/27 (new: r9-preta-rim); determinism in lantern_street, bone_market and ash_stair. With the band switched off, differences from before the move sit around the enemies.
- Notes: the band removes or moves some room lights, which Lantern Moths steer toward: with no input over 900 ticks, moths fly differently from tick 210 in Bone Market and tick 390 in Ash Stair; walkers do not. In Mirage Fountain Court the moth's median outline contrast is below main's (.20 to .28 against .30 to .36 over six moments): the soft shaft brightens the air behind the paler moth.
