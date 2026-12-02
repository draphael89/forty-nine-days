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
- [x] P4 Engine foundation (contracts, loop, RNG, input, debug handle, renderer skeleton, capture tool) — R3
- [~] P5 Vertical slice: built and integrated in R4 (hub + three realm I rooms, Ferry Pole kit, three enemies). Eight critics judged it (fresh observer and blind A/B included): not at the bar yet. Four fixers answered; the gate on the fixed tree is green (reviews/round-4/GATE.md). No critic has seen the fixed tree
- [ ] P6 Content fan-out: biomes, enemies, bosses, hub NPCs, boons, metaprogression, audio, UI
- [ ] P7+ Build → critic → fix rounds until the critics stop finding major issues
- [ ] P8 Ship: final verification, deliverable copy in `~/Outbox`

## Current round

Round 6 — full-game review done (9 critic reports in docs/reviews/round-6/). The 5 fixers and the gate were cut off by
the weekly usage limit (resets 2026-12-08 15:00 ET). Their partial, unreviewed edits are parked on branch
`claude/r6-partial-fixes` (2 checks red there: run-reserved day 38, slice-fight telegraph); main line stays green.
Lead fixed inline: combat B1 (status record `t.st` collided with the enemy state timer -> renamed `t.status`; enemies now
honour stHold/stSlow). Combat B2 (Foundry Floor furnace solid) did not reproduce on seed 7 or the run's day 17: the
hero stands on the 2-tile ingot stack (cols 26-27); likely an art/collision mismatch under the furnace mouth art.

NEXT (round 7, when quota returns): resume w6 fixers from the review reports, starting from the parked branch's
FIXES-*.md. Priorities by critic score: boss arenas 4.4 (Wheel arena 4.5, Coil 4.5), naraka cold 4.3, combat/systems 4
(boons barely change play, Unions 1), fresh observer: Bone Broker on Lantern Street's high scaffold walls new players
(stuck ~3200 ticks), hub/exit wayfinding 4; blind A/B vs Emberwick still 1 of 3.

## Deployment and home

Home (since 2026-12-02): this repo, draphael89/forty-nine-days, with the game at the repo root so GitHub Pages serves
`main` directly: https://draphael89.github.io/forty-nine-days/ . Pushing `main` redeploys. Local checkout:
~/ghq/github.com/draphael89/forty-nine-days. The project began in `samsara/` inside a worktree of
xikhar/emberwick-demo (branch claude/pixel-roguelike-browser-eaddcd, kept as an archive); paths in older docs that
start with `samsara/` are this repo's root. Not imported (another team's game): the Emberwick technique digests
(docs/research/emberwick-digest-*.md) and its screenshots (main-ref/quality-bar/); they remain in the archive.
The parked round-6 partial fixes live on the archive's branch claude/r6-partial-fixes.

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
| 2c | 2026-12-01 | Motion references: bake-off, hero + needle-neck clips, pose drafts, critiques (commit d694240) | — | critiques logged | — |
| 3 | 2026-12-01 | Engine foundation: spine, render, phys, art/anim, shell, integration (3f19b39); verifier findings fixed (4f2331a) | check.mjs, determinism | reviews/round-3/ (code, render, harness), FIXES.md | — |
| 4 | 2026-12-02 | Vertical slice (5d716f4): hero rig, Ferry Pole kit, three preta enemies, Ford of Lamps, three Hungry Lanterns rooms, water, HUD, flow. Then four fixers (characters, combat, environments, engine-shell) on the critics' findings: door lock, day counter, fade-death bug, hero and enemy repaint, combo flow and hit feel, hub and preta repaint, light rig, title / dive / death / HUD labels. Fixed tree uncommitted at gate time | After the fixes: check.mjs 16/16; determinism test room + hub + Lantern Street; strict 2328-tick playthrough byte-identical twice, 0 page errors; Metal combat 60 fps, 0.15 ms sim, 0.44 ms render (reviews/round-4/GATE.md) | Eight critics on the pre-fix slice, none on the fixed tree. Not at the bar: blind A/B loses to Emberwick in 2 of 3 pairs (ours 6.5-7 / 10) and to the master (5.5); hub style 5.3, preta style about 6; characters hero 5, broker 4, in-room readability 4; combat kit matches the lock but did not feel good; motion: combat core good, the rest unfinished; fresh observer cleared Lantern Street by holding Right, hero hardest thing to find; perf: locked 60 fps, one state bug + two flow exploits | none |
| 5 | 2026-12-02 | Content fan-out (naraka env + foes, deva env + foes, preta boss + rooms, systems, run director, hub stations + finale, hero, audio + render) and integration (boss host, every realm and boss wired, endings) | check.mjs 25/25; determinism hub / LS / d32 / d49; strict playthrough identical twice; Metal 60 fps | none yet | none |
| 5 | 2026-12-02 | Content fan-out: naraka + deva realms, 4 bosses, systems, 49-day run, hub stations, endings, music | 25 checks, determinism x4, perf 60 fps | n/a | — |
| 6 | 2026-12-02 | Full-game review, 9 critics; fixers cut off by usage limit | 25 checks green on main line | hub 6.0, preta 5.6, naraka hot 5.4 / cold 4.3, deva 5.9, bosses 4.5-6, hero findability 7, combat/systems 4, blind A/B 1 of 3 | partial fixes parked on claude/r6-partial-fixes |
