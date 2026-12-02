# fal.ai models for Samsara references (verified 2026-12-01)

Author: R1 fal-gateway worker. Every call below went through `tools/fal.mjs`; the ledger is
`refs/fal-ledger.jsonl`, outputs and sidecars are in `refs/raw/smoke/`. Smoke-test spend: **$0.5396**
(actual, from `X-Fal-Billable-Units` × live unit price). That covers 7 billed jobs and 1 deliberate failure test,
which billed 0 units.

Labels: **SOURCED** = a published or live-API figure (source given); **MEASURED** = observed in our
own calls today; **ESTIMATE** = derived, method given. Prices from `GET https://api.fal.ai/v1/models/pricing`
(live, 2026-12-01) and the llms files at `https://fal.ai/models/<id>/llms.txt` (captured 2026-11-04).
Latency = wall clock from submit to `COMPLETED` (MEASURED, one sample each, so treat it as indicative).

## 1. Verified table

### Ran for real (5 endpoints, 8 jobs)

There are seven billed jobs: s1 to s5c, with s5 run three ways. The eighth, s6, was a Bria job given an
`image_url` that returns 404. fal answered 422 `file_download_error` on `image_url`, billed 0 units, and
the tool printed the field and logged `failed_422`.

| Endpoint | For | Fields that matter | Price | Latency (MEASURED) | Verdict |
|---|---|---|---|---|---|
| `google/nano-banana-2.1` | Text to image: key art, mood shots | `prompt`, `aspect_ratio` (to 8:1), `resolution` 1K/2K/4K, `num_images` ≤4, `seed`, `thinking_level`, `system_prompt` | SOURCED: token-billed. fal's measured table is $0.0396/0.0593/0.1335 at 1K/2K/4K (medium thinking), https://fal.ai/learn/devs/nano-banana-2-1-vs-gpt-image-2-5. MEASURED: **$0.0496** for 1K 16:9 | 17.2 s | **Use for key art.** Strong composition, readable side-view platformer layout, lanterns and rim light right. Pseudo pixel art only (see §2). 1K 16:9 is 1376×768 |
| `google/nano-banana-2.1/edit` | Style-locked edits and follow-ups | `image_urls` (≤14 refs), `prompt`, `aspect_ratio`, `resolution`, also `video_url`, `pdf_url` | SOURCED: about $0.0415 at 1K with 1 ref. MEASURED: **$0.0476** | 24.9 s | **Best style lock seen.** The night edit relit the scene without redrawing it. MEASURED edge maps (|∇|>40): within 1 px, 88% of s1's edges reappear in s2 scene-wide, and **99% inside the hero's box**. Default for "same style, new content" |
| `openai/gpt-image-2.5/flare/edit` | Alternative edit, many refs, masks, transparency | `image_urls` (≤16), `mask_url`, `quality` (default **high**), `image_size` (no `aspect_ratio`), `background: transparent`, `num_images` ≤10 | SOURCED: published table at https://fal.ai/learn/devs/gpt-image-2-5-vs-gpt-image-2, $0.05268 at 1024² high and $0.03960 at 1920×1080 high. MEASURED: **$0.0344** at `landscape_16_9` | 35.6 s | **Second choice.** Output is only **1088×608** at `landscape_16_9`. It re-paints rather than locks: the hero is redrawn smaller and noisier, and the moon and stars are new. Good night mood, weaker fidelity. Keep for `mask_url` and transparent-background jobs |
| `fal-ai/bria/background/remove` | Still cutouts | `image_url`, optional `prompt` (add, drop or narrow what is kept) | SOURCED: $0.018, or $0.03 with `prompt`. MEASURED: **$0.018** | 3.4 s | **Not for full scenes.** On the key art it kept the foreground ruins, removed the sky, mountains and torii, **and removed the hero** (MEASURED: only 7.8% of the hero's box is opaque). 5.7% of pixels have partial alpha (soft edges). Use it on single subjects on flat backgrounds, threshold alpha at 50% for pixel work, and use `prompt` ("only the hooded character") when the subject is small |
| `minimax/h3-max-turbo/image-to-video` | Cheapest image to video drafts | `image_url` (start), **`end_image_url` (end: supported, tested)**, `duration` 0.92 to 15 (number), `resolution` 480P/768P/1080P, **`prompt_expansion_mode` required** (`disabled`/`balanced`/`quality`), `target_audio_url`, `seed` | SOURCED: $0.025/0.04/0.08 per s at 480P/768P/1080P (live base unit 0.025). MEASURED: 768P bills 1.6 units/s; 1080P at 3.2 is an ESTIMATE from the price ratio. MEASURED: 6 s 768P **$0.24**, 3 s 480P **$0.075** | **7.5 s** for 6 s at 768P, about 4.8 s for 3 s at 480P | **Use for motion drafts.** Very fast. Output is 24 fps h264 with an AAC track; 6 s requested gave 6.58 s (158 frames) at 1344×768. Camera behaviour is in §3 tip 4 |

### Schema and status only (no spend)

Status is `active` for all of these on live `GET /v1/models` (2026-12-01). **Drift** means the live schema
differs from the local docs captured 2026-11-04. `fal.mjs` re-checks the live schema before it rejects a field.

| Endpoint | For | Start / end fields | Other fields that matter | Price (SOURCED unless noted) | Verdict |
|---|---|---|---|---|---|
| `minimax/h3-max/image-to-video` | Higher-quality H3 | `image_url` / `end_image_url` | Same as Turbo. `prompt_expansion_mode` required | $0.05/0.08/0.16 per s (480P/768P/1080P) | Upgrade path from Turbo, same schema, 2× price |
| `blackforestlabs/flux-3-max/image-to-video` | Quality i2v up to 20 s | `image_url` (required) / `end_image_url` | `duration` int enum 5 to 20, `resolution`, `reasoning_level` low/high, `generate_audio` (default true), `seed`. **Drift:** live adds `2K`, `4K` | **Conflict:** llms says $0.17/$0.29 per s (720p/1080p) after the Nov 7 promo. Live API unit price is **$0.05525/s**. `fal-prices.json` uses the higher figures | Candidate for final clips. Settle the price with one short call |
| `bytedance/seedance-2.5/us/image-to-video` | Longest takes (30 s), top quality | `image_url` (required) / `end_image_url` | `duration` is a **string** enum (`"4"` to `"30"`, default `"auto"`), `resolution`, `generate_audio` (default true, same price), `draft`. **Drift:** live adds `return_last_frame`, `output_format`, `4k` | Token-billed, about $0.2205/$0.473/$1.164 per s at 480p/720p/1080p | Expensive. Always pass `duration`. `return_last_frame` is useful for chaining loops |
| `kling/v4/image-to-video` | Multi-keyframe i2v | **`start_image_url`** (required) / `end_image_url`, plus `middle_image_urls` | `duration` int 3 to 30, `resolution` default **1080p**, `multi_prompt` (shots). **Drift:** live adds `hdr` and `4k` | $0.157/$0.235 per s (720p/1080p). `4k` has no published price | The only one here with **middle keyframes**, which suits pose-pinned animation. API status was unconfirmed in Nov docs. Treat as unproven until one call succeeds |
| `alibaba/wan-3.0/image-to-video` | Cheap long i2v (to 30 s) | **`start_image_url`** (required) / `end_image_url` | `resolution` default **1080p**, `enable_prompt_expansion` default true (turn off), `audio` default true, `seed` | $0.05/$0.10/$0.20 per s (480p/720p/1080p) | Cheap at 480p with no fal stake. Set the resolution explicitly |
| `fal-ai/dwpose` | Pose keypoints from frames | `image_url` | `draw_mode` (body-pose, full-pose, hand-pose, …). Also `fal-ai/dwpose/video` | $0.0006 per compute second. ESTIMATE about $0.01 per image (≤16 GPU-s) | The only image pose endpoint in the catalog (the INDEX search found no vitpose or sapiens). Its output schema (`DwposeOutput`) has a single `image` field, "The predicted pose image": a rendered skeleton, not JSON keypoints. Fine for checking proportions in extracted frames. Expect weak results on chibi pixel characters [inference] |
| `fal-ai/sam-3/image` | Text, point or box masks | `image_url`, `prompt` (text; **default `"wheel"`**), `point_prompts`, `box_prompts`, `apply_mask`, `max_masks` ≤32, `return_multiple_masks`. `text_prompt` is marked deprecated ("Use 'prompt' instead") | $0.005 per request | Likely the cheapest way to cut a named subject ("hooded hero") out of a scene where Bria fails [untested]. Always pass `--prompt`, otherwise it segments "wheel" |
| `veed/video-background-removal/fast` | Video cutouts | `video_url` | `subject_is_person` (default **true**; set false for creatures), `refine_foreground_edges` (default true), `output_codec` vp9/h264 | $0.012 per 30 frames with edges refined, $0.008 off. Non-fast `veed/video-background-removal` is $0.015 per 30 frames | For character animation clips on flat backgrounds. The tool needs `--input-seconds` to estimate |
| `elevenlabs/sound-effects/v3` | SFX | `text` (not `prompt`; `--prompt` maps to it) | `duration_seconds` (null lets the model choose, max 30), `loop` bool, `prompt_influence`, `output_format` (pcm_44100 available). **Drift:** live adds `enable_safety_checker` | $0.002 per s | Very cheap. `loop: true` suits ambiences |
| `fal-ai/lyria3/pro` | Music | `prompt`, `negative_prompt`, `image_url` (image-conditioned) | none | $0.08 per audio | Cheapest music option |
| `google/lyria-3.5` | Music | `prompt`, `negative_prompt`, `image_url` | none | $0.10 per generation | Newer. Try both on the same brief |

**Not tested, alternative edit model:** `bytedance/seedream/v5/pro/edit` (`image_urls` up to 10,
`image_size` default **`auto_2K`**, which is the $0.135 tier; `auto_1.5K` and below are $0.0675; tentative pricing).
GPT Image 2.5 was chosen for smoke test 3 because it has `mask_url`, transparent backgrounds,
16 references and a published price table. Seedream's price is still marked tentative.

## 2. Pixel-art fidelity, measured honestly

I ran a small metric script (scratch, not committed) over the Emberwick captures and every output:

| Image | Size | Exact colours | Adjacent pixels identical | Nearest-neighbour block fit (mean abs error, best k) |
|---|---|---|---|---|
| Emberwick craneyard (quality bar) | 1280×720 | **88** | 0.88 | **0.00 at k=2**: a perfect 2× grid of 640×360 |
| Emberwick glowgarden | 1280×720 | **89** | 0.91 | **0.00 at k=2** |
| s1 Nano Banana 2.1 t2i | 1376×768 | 121,288 | 0.11 | 3.53 (k=2). No grid at any integer k from 2 to 8 with any offset. Non-integer scales were not tested |
| s2 Nano Banana 2.1 edit | 1376×768 | 148,707 | 0.10 | 3.67. No grid |
| s3 GPT Image 2.5 edit | 1088×608 | 122,091 | 0.08 | 4.67. No grid |
| s5 H3 Turbo frame 60 | 1344×768 | 39,282 | 0.49 | 1.88. No grid, and video compression flattens areas |

Verdict:
- **No model produces true pixel art.** The output is "pixel-art-styled illustration".
- At 2× zoom the hero shows a convincing pixel look: black 1-pixel outline, 2 to 3 tone shading, and a readable silhouette about 11 apparent pixels wide. The apparent pixel is about 5 to 6 output pixels (ESTIMATE, by eye from a nearest-neighbour 4× crop).
- The apparent pixels are not on a lattice. Edges are blurred over 1 to 2 px, glows (scarf, lanterns) are smooth gradients, and there are 10⁵ colours instead of under 100. 79% of horizontal neighbour steps are soft.
- Palette discipline is good to the eye (dusk purples and amber) and absent in the data.
- **For the project:** the references are good for composition, silhouette, palette mood, lighting placement and scale. They are not usable for per-pixel copying. To compare a painter against a crop, first downsample the crop to the target grid (for example, area-average to 640×360 or to the sprite's cell size), then palette-quantise it.

Style lock across edits: Nano Banana 2.1 edit reproduced the s1 hero and architecture, with 99% of the
hero's edges within 1 px, and relit them. GPT Image 2.5 re-composed (smaller, slightly noisier hero; new moon and stars) at a lower
output resolution.

Emberwick itself has a very small hero (about 16 px tall on a 640×360 frame), dense muted
backgrounds and point emissives. The generated key art matches its mood class but is busier and more saturated.

## 3. Prompt and pipeline tips learned

1. **Ask for the resolution you will measure at.** Nano Banana 1K 16:9 gives 1376×768, which is not a multiple of 640×360. Downscale by area, never with nearest-neighbour, before you compare.
2. **Edits:** Nano Banana follows "same scene and exact pixel-art style, but …" literally. Use it as the template for style-locked variants. Separate what changes from what is preserved.
3. **GPT Image 2.5:** pass `quality` explicitly (default `high`). `image_size: landscape_16_9` gives only about 0.66 MP. Pass `{"width":…, "height":…}` in `--extra` if you need more pixels.
4. **Video camera lock: an end frame works and the prompt does not.** All three clips are H3 Turbo, measured as mean absolute luma difference against frame 0:

   | Clip | Setup | Result |
   |---|---|---|
   | s5 | Start frame only, "walks to the right … camera completely static", 6 s 768P | **Scrolling follow-cam** through invented level geometry (diff 26.7 at frame 36, 34.0 at frame 72) |
   | s5c (control) | Same walk prompt, `end_image_url` = start frame, 3 s 480P | **Camera static** (diff 2.1 to 2.3, compression noise). The hero only shuffles within about 100 px and returns to the pinned pose |
   | s5b | Start = dusk, end = night edit, "stands still" | Camera static. The lighting cross-fades cleanly (diff 8.6, lighting only) |

   The end frame is what locks the camera. The same pin also suppresses travel, because the hero must return to the pinned pose. For animation references:
   - use a character on a flat background, with start = end for in-place loops;
   - or pin a different end pose to get travel.

   Resolution and duration still differ between s5 and s5c, so read this as strong evidence, not proof.
5. **H3 needs `prompt_expansion_mode`.** The tool fills `balanced`. Use `disabled` to keep your wording.
6. **Costly defaults to override every call:**
   - Wan 3 and Kling 4 `resolution` default to 1080p.
   - Seedance `duration` defaults to `auto`.
   - Seedream `image_size` defaults to `auto_2K`.
   - GPT Image `quality` defaults to `high`.
   - Seedance, FLUX 3 Max and Wan generate audio by default (price unchanged on Seedance).
7. **Background removal:** Bria treats a whole scene as foreground and background layers and can drop a small character entirely. Generate subjects on flat backgrounds, or try SAM 3 with `prompt` (untested).
8. **Local docs drift.** Kling, Seedance, FLUX 3 Max and ElevenLabs schemas gained fields after 2026-11-04. Check with `node tools/fal.mjs schema <id> --live`.
9. **Billable units differ by endpoint:**
   - `X-Fal-Billable-Units` is dollars for token-billed models (unit price $1).
   - It is a multiple of the 480P base per second on H3 (768P = 1.6×).
   - The tool multiplies units by the live unit price, which gives the correct cost in each case.

## 4. Recommended model per job

| Job | Primary | Why | Fallback |
|---|---|---|---|
| (a) Master key art | `google/nano-banana-2.1` at 2K, `num_images: 4`, `thinking_level: high`. About $0.07 per image (SOURCED table) | Best layout and lighting read in the test. 17 s | `openai/gpt-image-2.5/flare/text-to-image` with an explicit size and `quality: high`. Status `active` on live `/v1/models`; not run |
| (b) Style-consistent follow-up sheets from a locked reference | `google/nano-banana-2.1/edit` with the locked image in `image_urls`. About $0.05 at 1K | Kept style and content pixel-faithful in the test | `openai/gpt-image-2.5/flare/edit` when a `mask_url` or transparent background is needed (it drifts more) |
| (c) Character turnarounds | `google/nano-banana-2.1/edit` from one locked character crop on a flat background, 4×2 grid prompt (fal's P2 sheet prompt) [inference: untested] | Strongest identity lock observed | GPT Image 2.5 edit (fal's P2 playbook pick), with `background: transparent` |
| (d) Animation clips: loops, profile view, locked camera | Draft: `minimax/h3-max-turbo/image-to-video`, start and end frame pinned, 480P/768P, `prompt_expansion_mode: disabled`. About $0.08 to $0.24 per clip | Fast (5 to 8 s), cheap, start and end frame proven to lock the camera | `kling/v4/image-to-video` with `middle_image_urls` for pose-pinned cycles (unproven), or `minimax/h3-max` for quality. `fal-ai/dwpose` to check poses in extracted frames |
| (e) Background removal, stills | `fal-ai/bria/background/remove` ($0.018) for isolated subjects on flat backgrounds, threshold alpha at 50%. `fal-ai/sam-3/image` with `prompt` ($0.005) for subjects inside scenes [untested: schema only] | Bria ran, and dropped the hero from a full scene | Bria with `prompt` ($0.03) |
| (e) Background removal, video | `veed/video-background-removal/fast` (`subject_is_person: false` for creatures). About $0.012 per 30 frames | Cheapest. Schema verified | `veed/video-background-removal` ($0.015 per 30 frames) |
| (f) SFX | `elevenlabs/sound-effects/v3` ($0.002/s, `loop`, `pcm_44100`) | Cheap. Schema verified | none checked |
| (f) Music | `fal-ai/lyria3/pro` ($0.08) for sketches. `google/lyria-3.5` ($0.10) to compare | Both are flat-priced and schema-verified | none checked |

Under the project constraints, generated audio should be a reference as well: the game's synth code
is measured against it. That is the lead's call, so it is flagged here and not decided.
