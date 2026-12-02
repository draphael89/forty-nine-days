# tools/fal.mjs — the only way this project talks to fal.ai

Zero-dependency Node script (Node 20+, global `fetch`). It reads `FAL_KEY` from the environment
and never prints it or writes it to disk. Everything it generates is a **reference** (DECISIONS
D4): it is looked at, measured and cropped, and never loaded by the game at runtime.

Run every command from `samsara/`.

## Files

| File | Role |
|---|---|
| `tools/fal.mjs` | The CLI |
| `tools/fal-prices.json` | Per-endpoint cost model: formula, unit, rate per tier, source, `SOURCED`/`ESTIMATE` |
| `tools/fal-budget.json` | `{"capUSD": 75}`. This is the hard cap. Raise it only when the user says so |
| `refs/fal-ledger.jsonl` | Append-only. Each submitted job gets one `kind:"call"` line, written right after submit and carrying the estimate. A `kind:"result"` line follows with status, files, billable units and actual cost |
| `<out>/<name>-<i>.<ext>` + `<out>/<name>.meta.json` | Downloaded outputs plus a sidecar recording the model, full input (uploaded URLs, never the key), request_id, seed, timings, estimate, actual cost, output URLs and the raw output |

## Rules the tool enforces

- **One POST per job, never retried.** Status polling, the result fetch and downloads retry on network errors, 429 and 5xx. Submit does not. To check on a job, poll it or use `resume`. Never resubmit.
- **Polls the `status_url` and `response_url` the submit returned.** Hand-built URLs return 405. Fetches the result at the first `COMPLETED`, because results of 10 KB or more can expire in about 6 minutes.
- **Checks the cap before sending.** If ledger total plus estimate exceeds the cap, the call is refused. `--force-over-cap` works only when `SAMSARA_FAL_OVERRIDE=1` is also set, and only with the user's word.
- **Needs a price.** A call whose price is not in `fal-prices.json` (or whose tier has no rate, such as Kling `4k`) must pass `--est <usd>`.
- **Validates fields against the schema.** Each flag or `--extra` key is checked against the endpoint's OpenAPI input schema. The local docs are tried first. A field missing there is re-checked against the live schema, which is free, before the call fails. Enum values are matched case-insensitively and rewritten to fal's spelling (`768p` becomes `768P`). Required fields that have a schema default are filled in, for example `prompt_expansion_mode` on MiniMax H3.
- **Uploads with generic names.** Local `--ref` files are uploaded to fal storage (30-day lifecycle) as `ref-<sha12>.<ext>`, so local paths and names never reach fal. If the upload fails and the file is 1 MB or less, the tool falls back to a data URI.
- **Records actual cost.** Actual cost is `X-Fal-Billable-Units × live unit price` (`GET /v1/models/pricing`). `spend` counts actual cost where it is known and the estimate otherwise.
- **Shows errors in full.** fal's error body is printed. For a 422, each offending field is listed (`field image_urls: ...`).

## Flag mapping (image / video)

| Flag | Field it sets (first match in the schema) |
|---|---|
| `--prompt` | `prompt`, `text` (ElevenLabs SFX), `text_prompt` |
| `--ref <path-or-url>` (repeatable) | Images go to `image_urls` or `reference_image_urls` (array), or to `image_url` or `start_image_url` (single). Video files go to `video_url` or `reference_video_urls`. Audio files go to `audio_url`, `target_audio_url` or `reference_audio_urls` |
| `--end-ref` | `end_image_url` |
| `--aspect 16:9` | `aspect_ratio`, otherwise `image_size` (`16:9` becomes `landscape_16_9`, `1:1` becomes `square_hd`, `9:16` becomes `portrait_16_9`) |
| `--n` | `num_images`, `num_samples`, `num_outputs` |
| `--duration` | `duration` (number, integer or string enum, coerced per schema), `duration_seconds` |
| `--resolution`, `--seed` | the same-named field |
| `--extra '<json>'` | Merged last. Each key is validated |

Other flags: `--out <dir>` (default `refs/raw/image` or `refs/raw/video`), `--name <stem>`, `--est <usd>`,
`--input-seconds <s>` (for models billed on input length, such as VEED), `--dry-run`, `--live-schema`,
`--timeout <s>` (poll deadline, default 900; the job is not cancelled when it passes), `--start-timeout <s>`,
`--no-download`, `--json-out`.

`image` with no `--model` uses `google/nano-banana-2.1`, or `google/nano-banana-2.1/edit` when `--ref` is given.
`video` with no `--model` uses `minimax/h3-max-turbo/image-to-video`.

## Examples

```bash
# image: text to image, 16:9, 2K
node tools/fal.mjs image --prompt "side-view pixel art temple ruins at dusk ..." --aspect 16:9 --resolution 2K \
  --out refs/raw/keyart --name keyart-a

# image: edit with a locked reference (local file, uploaded automatically)
node tools/fal.mjs image --model google/nano-banana-2.1/edit --ref main-ref/PIXELGAME.jpg \
  --prompt "same scene and exact pixel-art style, but at night ..." --aspect 16:9 --out refs/raw/sheets --name night

# image: GPT Image 2.5 edit at medium quality (cheaper), several references
node tools/fal.mjs image --model openai/gpt-image-2.5/flare/edit --ref a.png --ref b.png \
  --prompt "..." --aspect 16:9 --extra '{"quality":"medium"}'

# video: start frame and end frame, 6 s, 768P, prompt expansion off
node tools/fal.mjs video --ref refs/locked/hero-a.png --end-ref refs/locked/hero-a.png \
  --prompt "the hooded hero walks in place, camera completely static" --duration 6 --resolution 768P \
  --extra '{"prompt_expansion_mode":"disabled"}' --out refs/video --name hero-walk

# run: any endpoint with raw JSON (local paths in *_url / *_urls fields are uploaded)
node tools/fal.mjs run --model fal-ai/bria/background/remove --json '{"image_url":"refs/raw/smoke/s1-nb21-t2i-0.png"}'
node tools/fal.mjs run --model elevenlabs/sound-effects/v3 --json-file sfx/clang.json --out refs/audio
node tools/fal.mjs run --model fal-ai/flux/schnell --json '{"prompt":"x"}' --est 0.01   # not in fal-prices.json

# dry run: prints the exact body and estimate. Sends nothing, uploads nothing
node tools/fal.mjs video --ref hero.png --prompt "..." --duration 6 --dry-run

# schema: input fields, types, required, enums, defaults, plus the price entry
node tools/fal.mjs schema minimax/h3-max-turbo/image-to-video
node tools/fal.mjs schema kling/v4/image-to-video --live      # live schema; local docs are from 2026-11-04
node tools/fal.mjs schema fal-ai/sam-3/image --verbose        # with field descriptions

# spend: ledger totals by model, overall, remaining under the cap
node tools/fal.mjs spend

# upload: returns a fal CDN URL usable as image_url or video_url
node tools/fal.mjs upload refs/locked/hero-a.png

# resume: finish a job whose poll was interrupted (no resubmit). Reads status_url from the ledger
node tools/fal.mjs resume 01a23451-9684-7700-b5f8-e2189db5d461
```

## Notes

- **Long video jobs.** Run them with a Bash timeout of 600000 ms or in the background. If the process dies, the job keeps running and is billed. Its estimate is already in the ledger, and `resume <request_id>` collects the result.
- **Cap check timing.** The cap check counts every `call` line, including ones still pending. Two agents running at once could both pass the check before either has written. Keep fal calls to one agent at a time.
- **Schema source.** Local schemas come from `~/dev docs/Fal/models/openapi/` (override with `FAL_DOCS_DIR`). Live schemas come from `GET https://api.fal.ai/v1/models?endpoint_id=…&expand=openapi-3.0`.
