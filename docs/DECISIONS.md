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
