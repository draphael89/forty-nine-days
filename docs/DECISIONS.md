# Decisions

## D1 · Camera and resolution (2026-12-01)
Side-on action platformer. Four of the five homage games (Skul, Dead Cells, Dunjungle, Astral
Ascent) are side-view, "Metroidvania" implies side-view, and the quality bar (Emberwick) is a
side-view game at 640×360. Internal framebuffer 640×360, upscaled by whole numbers (2× at 1280×720,
3× at 1920×1080). Tile grid 16 px. Hades contributes the hub/boon/death loop, not the camera.

## D2 · Location
All game code, tools, docs and references live in `samsara/`. The repository root `index.html` is
the Emberwick demo and is never modified; it is the quality reference.

## D3 · Missing PIXELGAME.jpg
The brief names `main-ref/PIXELGAME.jpg` as the source of truth. It does not exist in this repo or
anywhere on the machine (Spotlight, home-folder search, Downloads, `~/dev docs`, the parallel
Antigravity run's upload folder). Resolution: generate several key-art candidates from the world
bible's prompts, pick one by blind judging with fresh judges, and lock it as
`main-ref/PIXELGAME.jpg`. The user is told and can veto or supply the real file; if they do, P3 is
re-run against it.

## D4 · FAL access
No FAL MCP server is connected in this session; `FAL_KEY` is set. All generations go through
`tools/fal.mjs`, which records every request in `refs/fal-ledger.jsonl` and refuses calls that
would exceed the hard cap. No agent calls FAL any other way, and no agent re-submits a job to check
progress. Requests never include the user's name or project details.

## D5 · Checkpoints
Each round ends with a local commit on `claude/pixel-roguelike-browser-eaddcd` so a bad round can be
reverted. Nothing is pushed.

## D6 · Emberwick as reference
Emberwick's unpacked source is read by one agent, who writes a techniques digest
(`docs/research/emberwick-digest.md`). Builders work from that digest and the captures, and write
their own code; no Emberwick code is copied.

## D7 · Locked design (2026-12-01, R1 design judge)
Title **Forty-Nine Days** (folder keeps "Samsara"). Merge of the three R1 proposals; scores and every conflict in
`design/JUDGING.md`, prose in `design/WORLD_BIBLE.md`, numbers in `design/DESIGN_LOCK.json` (JSON wins on numbers).
Run = 49 days = 49 rooms: day 1 the dive; **The Hungry Lanterns** (preta, craving) days 2–16; **The Burning and the
Freezing** (naraka, aversion; hot then cold half) 17–32; **The Gilded Wilt** (deva, ignorance) 33–48; the **Knot** day 49.
Hub: **the Ford of Lamps**, 120×34 tiles; NPCs Wen, Kaal, Tsel, Bo plus Yid the Mirror.
Hero **32 px tall** (2 tiles; collision 12×28), ink/bone/soul-cyan; telegraphs Wrath magenta. Run 140 px/s, jump 4.24 t.
Scope: 3 realms × 11 room templates + 5 shared, 3 enemies + 1 boss per realm, 3 weapons, 6 masks, 24 boons from 5 Lights,
8 Lamps + 12 Links, 10 Vows. Cut: procedural room generation, a 4th realm, parry, Yama or any deity as a boss, ritual-object weapons.

## D8 · Master reference locked (2026-12-01, R2)
`main-ref/PIXELGAME.jpg` = candidate **LN** (`ka1-gpt25`, prompt KA1 Hungry Lanterns, gpt-image-2.5 flare, 3840×2160).
Four blind judges, Borda LN 40.05 > HD 39.05 > PH 29.85; HD was within 1.5 points but not clearly less flawed (judges split 2–2),
so the top eligible candidate stands. Runner-up HD (`ka4-nb21`) is kept as `main-ref/ALT_1.jpg`, the companion for value
architecture, the hero kit and hub iconography (8-spoke Wheel, mirror water, lamp niches). `main-ref/LOCK.md` lists the winner's
flaws not to copy (hero dark-on-dark, cyan belly, 3:1 enemy, far-plane speckle, 20% foreground band, plank perspective) and the
binding STYLE RULES. Rules beat the image where they disagree. The user can still veto or supply the real file (D3).

## D9 · Lead rulings on the R1 open questions (2026-12-01)
- **Hero 32 px** (D7) stands. The fresh-observer and blind A/B gates in P5 must confirm rooms still read vast;
  28 px is the fallback only if they don't.
- **Grid:** 16 px tiles for collision, authoring and design units (a screen is 40 × 22.5 tiles; rooms ≥ 23
  tiles tall). Painters hide the grid: overhangs, moss caps, rubble and fringes are non-colliding pixels.
  No slopes in v1. One-way platforms with drop-through (down + jump). Wall slide and wall jump are in.
- **Pixel channels** (rendering.md §1.1): colour RGBA8 = RGB albedo + A material id (0 = empty);
  data RGBA8 = relief toward the camera ("height"), emissive, normal x, normal y. A 256-entry material
  table holds flags and look values. Layer and z come from the draw (depth buffer), not the pixel.
- **RNG:** one root seed per run; every subsystem uses its own deterministic stream forked from it with
  `hashInts(root, salt)` so adding a particle never changes the next room. No `Math.random`/clock in sim or art.
- **Lighting tiers:** the vertical slice ships Medium (point lights with z, polar shadow maps for up to 16
  lights, emissive glow, per-layer fog, sky shadow map + analytic shafts). Radiance cascades are a later
  High tier. Dither dead zone, partner rule, banded vs smooth falloff are decided by blind A/B on our frames.
- **Actors don't cast point-light shadows** in v1 (static occluders only).
- **Audio:** SFX are synthesised in code (WebAudio). Music and ambience beds may be generated with fal
  and shipped as compressed audio played by our own engine (the brief constrains code and graphics, not
  audio; the quality bar ships generated audio). The user can veto; then music is synthesised too.
- **Digest file names:** D6's digest is two files, `research/emberwick-digest-engine.md` and
  `research/emberwick-digest-content.md`.
- **PIXELGAME.jpg provenance:** Emberwick's own props cite `main-ref/PIXELGAME.jpg` with crop rects in
  640×360 space, so the brief's file was Emberwick's private reference, never shipped. D3 stands.

## D10 · Lead rulings on the reference-library conflicts (2026-12-01, R2b)
- **Hero scale:** every mood shot draws the hero at 41–58 px; the game hero is 32 px (D7). Painters and
  critics ignore the hero's size in mood shots and judge composition, light and environment only.
- **The Wheel has 6 spokes** (one per realm of the Bhavacakra) and a rim of 12 segments (the nidanas).
  The 8 spokes in ALT_1 / S1-ford-wheelcourt / S9b are not copied: an 8-spoked wheel is the
  dharmachakra, a sacred symbol, and the respect rules forbid breaking it. The Knot's "Spoke Slam" uses 6.
- **Cyan ramp:** the scarf is painted on the soul-cyan ramp with `#2fd3e0` as its base and `#7ff6ff` as
  its highlight; eye slits are `#7ff6ff`; the heart light is `#2fd3e0` with a `#7ff6ff` core.
- **Enemy sizes:** DESIGN_LOCK.json `size_px` wins (JSON wins on numbers, D7). LOCK rule 6.2's 1.5–2.5× is
  a key-art note; elites and bosses carry the extra scale.
- **No outlines on environment art** (LOCK 2.2) even though the generated sheets draw one; edges come from
  light and relief. Actors keep the 1 px outline one step darker than their darkest fill.
- **No pure black in game.** The darkest value is step 0 of a ramp; framing silhouettes use the realm's
  darkest ink, never `#000000`.
- **Colour source of truth:** every hex comes from DESIGN_LOCK ramps; sheets give value, shape and placement.
- **Ferry pole** is iron-shod with a pointed ferrule (S4d #7), not a grey cap.
- **De-westernise deva art:** no gothic throne, Western crown or ermine (S7-moha, S6-deva sentinel); use
  the WORLD_BIBLE's deva vocabulary (lotus, pavilion roofs, garlands, gilt, parasols).
- **Floors are edge-on** (LOCK 5.1): a flat top line with at most a 1–2 px lip, even where a sheet draws a
  top face.
