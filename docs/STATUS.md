# SAMSARA — global status

Read this first after any compaction or long round. Update it at the end of every round.
History of individual changes lives in `CHANGELOG.md`; decisions in `DECISIONS.md`;
critic reports in `reviews/round-N/`; per-agent logs in `logs/`.

## Goal

A complete, high-quality pixel-art action roguelike (roguelite metroidvania) that runs in the
browser. A nameless soul trapped in Samsara dies, reincarnates in the Bardo (a liminal hub) and
descends again through distinct, shifting underworlds to break the cycle. Homage to Hades, Skul,
Dead Cells, Dunjungle and Astral Ascent. Quality bar: the Emberwick demo (`../index.html`).

## Non-negotiable constraints

- Runs in the browser. Rendering and gameplay engine on raw WebGL2. **Zero external libraries.**
  All engine, renderer, physics, animation, audio and UI code is written in this project.
- No sprite sheets at runtime. Every tile, prop, character and effect is painted in code as pixel
  elements carrying colour, height/normal, emissive and material channels, then lit in WebGL2.
- Generated images and videos are references only: looked at, measured, cropped and compared
  against. They are never loaded as runtime textures.
- `main-ref/PIXELGAME.jpg` is the visual source of truth for style, palette and lighting.
- Deterministic: fixed 60 Hz step, one seeded RNG, debug handle for scripted play and captures.

## Key decisions (details in DECISIONS.md)

| # | Decision |
|---|---|
| D1 | Side-on camera, 640×360 internal resolution, whole-number upscale, 16 px tile grid |
| D2 | Game lives in `samsara/`; the root `index.html` (Emberwick) is never modified |
| D3 | `PIXELGAME.jpg` was not supplied anywhere on this machine → generate candidates, blind-judge, lock one |
| D4 | FAL over REST through `tools/fal.mjs` only (ledger + hard cap), no direct FAL calls by agents |
| D5 | Checkpoints are local git commits on branch `claude/pixel-roguelike-browser-eaddcd`; nothing is pushed |
| D6 | Emberwick source is studied through one digest (`docs/research/emberwick-digest.md`); builders get the digest, not the source |

## Phase checklist

- [x] P0 Skeleton, tracking files, tools (capture, cdp, pixelize, find-crops, side-by-side, blind-ab)
- [x] P1 Research (gameplay feel, rendering, animation/motion, Emberwick digests, fal models) — docs/research/
- [x] P2 Design: FORTY-NINE DAYS locked (D7, D9) — docs/design/WORLD_BIBLE.md, DESIGN_LOCK.json, KEYART_PROMPTS.md
- [~] P3 References: key art locked (D8, main-ref/LOCK.md); 38 sheets locked (refs/locked/INDEX.md, D10); motion videos + pose curves running (W2c)
  - [x] Key art blind-locked (R2) and reference sheets S1-S9 locked (R2b): 38 sheets in `refs/locked/` (INDEX.md, README.md, _contact.png)
  - [ ] Motion videos → extracted keyframes
- [ ] P4 Engine foundation (contracts, loop, RNG, input, debug handle, renderer skeleton, capture tool)
- [ ] P5 Vertical slice: one Bardo room + one underworld room, full moveset, one enemy, real lighting — gated by fresh-observer and blind A/B vs Emberwick
- [ ] P6 Content fan-out: biomes, enemies, bosses, hub NPCs, boons, metaprogression, audio, UI
- [ ] P7+ Build → critic → fix rounds until the critics stop finding major issues
- [ ] P8 Ship: final verification, deliverable copy in `~/Outbox`

## Current round

Round 3 — engine foundation (W3: spine done, 4 module builders → integrator → verifiers → fixer) and motion references (W2c) running in parallel. Next: vertical slice (W4).
- R3 INTEGRATOR: title → hub → test room → door → test2 → door back runs with every module live (PHYS controller, ART painters + placeholder rig with a state→clip machine, shadowed torches, moon/sun shafts, 3 fogged far layers, bloom glyph, verlet banner + chain lamp, particles, SFX, context restore).
- Gates green: check.mjs 7/7, determinism (also across the door), 17-shot two-room course in final/albedo/normal/light/shadow looked at, metal perf 60 fps with 0.28 ms GPU-synced tick+frame (med).
- Open: hero is a dark PLACEHOLDER (idle/run only), hub masonry ≈ back wall in tone, HP resets per room, no look verdicts.

## Blockers / open questions

- `PIXELGAME.jpg` was never supplied (D3); the blind-locked master is in main-ref/. If the user supplies the original, re-run P3 against it.

## FAL spend

Ledger: `refs/fal-ledger.jsonl`. Hard cap: $75 (raise only with the user's word).
Spent so far: $17.53 after key art + 38 sheets (2026-12-01). `node tools/fal.mjs spend` is authoritative.

## Rounds log

| Round | Date | What changed | Gates | Critic verdict | Reverts |
|---|---|---|---|---|---|
| 0 | 2026-12-01 | Skeleton | — | — | — |
| 1 | 2026-12-01 | Research ×5, design panel ×3 + synthesis, fal gateway | JSON parse, design checks, fal refusal tests | n/a | — |
| 2 | 2026-12-01 | Key art: 12 candidates, 4 blind judges, lock (LN = KA1 GPT Image 2.5) | Borda 40.05 vs 39.05 | 4 lenses | — |
| 2b | 2026-12-01 | 38 reference sheets, 6 generators + 6 critics + librarian; ~25 critic regens | INDEX 38/38, palette drift check | critics logged deviations; lead rulings D10 | — |
