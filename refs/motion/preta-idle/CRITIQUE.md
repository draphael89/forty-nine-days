# CRITIQUE: preta-idle (needle-neck idle sway)

**Verdict: FIX-IN-ANIMATION.** The video is a sound reference: the camera is static, the feet are planted, the loop is clean and the sway reads. The draft is not ready. Two of its four keys carry arm joints that are wrong by a whole bone, the far leg is shifted one bone down in every key, the neck chain is noise, and the tempo is 2.4x the source.

Critic: motion critic (R2c). Looked at: `flux3max-kf-mq-s101/sheet.png`, `overlay-crop.png`, `loop.json`, `metrics.json`, `keypoints.json` (every frame), `preta-idle.draft.json`, `render/` strips and `../PRETA-rig-strips.png`. I also made a binary silhouette strip of the key frames at game scale (about 0.066 rig px per video px).

## What works

- **Camera and ground.** Border drift is at most 0.63 grey levels and the lowest row is fixed at y 660 for all 121 frames.
- **Feet are planted, with no skating.** Over f1–121 the near ankle stays within x 293–302 and the near toe within 318–320 at y 660. The far toe holds at (540, 652). The drift is under 0.6 rig px.
- **Loop.** The silhouette period is 39 frames (IoU 0.92 at lag 39) and the class-aware window f2–41 scores 0.96. The four keys at f2/12/22/32 sit at even quarters of the period, so k3 wraps to k0 cleanly.
- **Sway.** The head travels from (582, 214) at f4 to (670, 262) at f22, then back. That is about 6 rig px forward and 3 px down, driven by the spine (14.97° to 29.55°) and the near arm swinging from behind the belly to in front of the knee. At 32 px the silhouette reads as a hunched, lurching ghost. The arm swing is the most visible beat.
- **Profile** held throughout, with no turn toward the camera.

## Extraction errors (fix in the draft)

1. **The near arm is truncated on k2 (f22) and k3 (f32).** The overlay places `elbow_n` on the shoulder and `hand_n` on the true elbow, while the orange forearm continues to the hand at about (1370, 420) in panel 3. The keypoint lengths confirm it: the near upper arm is 29 px at f22 and 33 px at f31, against 146 at f1 and 145 at f13. So k2/k3 `shoulder_n`/`elbow_n` (8.3/−51.3 and 22.5/−44.5) come from a 30 px stub, and the main visible motion of the clip, the near-arm pendulum, is wrong in exactly the keys where it peaks. Re-key both from the overlay: the upper arm runs down the orange limb to the bend at about belly height, and the forearm runs forward-down to the hand beside the near knee.
2. **The far arm is mis-tracked on k1 (f12) and k2 (f22).** The far upper arm and forearm measure 37/61 px at f13 and 23/23 px at f22, against 165/142 at f1. The joints bunch up by the chest while the light-blue hand hangs at the knee. The draft says `cleaned: true` and lists only `hip_f`/`knee_f` as interpolated, so this error is unflagged. Interpolate the far arm on k1/k2 from k0/k3, or hand-key it hanging parallel to and behind the near arm.
3. **The far leg is shifted one bone down in every key.** `hip_f` sits where the blue leg emerges below the belly (the true knee) and `knee_f` sits at the ankle. The far shin measures 21–28 px against 110–118 for the near shin. That is why `knee_f` is −33° to −44° while `knee_n` is +42° to +52°: the far knee bends the wrong way relative to the near leg. Re-key the far leg as a near-leg copy with a small offset (hip ≈ near hip − 5°, knee ≈ +40°), so that the far foot lands at the video's far toe (540, 652).
4. **The neck chain is noise.** `chain.neck.len` is about 4.8 rig px, yet its `rot[0]` reads −15, 69.3, 35.4 and 1.6 across the four keys, an 84° swing, while `rot[1]` swings from 0 to 83. The f1 keypoints show why: `nk1` sits 7 px straight above `nk0` (516, 253 against 516, 260), so the first segment is a degenerate vertical stub. In the video the green neck is a short, nearly horizontal stalk that barely changes. Only `head_world` (−62 to −45 degrees) carries real signal. Replace the chain with a fixed, gently curved stalk and drive just the head angle from `head_world`, smoothed.

## Timing

- The clip table's player idle is 4 x 10 = 40 ticks (0.67 s at 60 Hz). The source period is 39 frames at 24 fps, which is 1.63 s, so the draft plays the sway 2.4x faster than the video.
- With about 7 px of head travel per cycle at 38 px scale, 0.67 s reads as twitchy bobbing, not a starving ghost's slow lurch. I recommend 4 x 20 = 80 ticks, or 4 x 24, still looped.
- The player table is a placeholder here; no enemy table exists. Gameplay can override, but the art default should follow the source tempo.
- `ease: step` with only 4 keys at 20 ticks would look choppy. Use 6 keys (f2, 8, 15, 22, 28, 35) x 13 ticks, or keep 4 keys and let the rig's procedural breathing layer fill the gaps.

## Scale

- `scale_rig_px_per_video_px` 0.06624 makes the standing figure 456–492 x 0.066, which is about 30–32.6 px. DESIGN_LOCK `enemies.needle_neck.size_px` is [24, 38].
- Root offsets and chain lengths in this draft are therefore about 1.2x too small for a 38 px preta. Scale `root` and `chain.neck.len` by about 1.2 when the needle_neck rig is built.

## Readability at 32 px

At game scale the hunched, wide-bellied silhouette and the forward head read clearly in all four keys, and the arm swing is visible as a 2–3 px change at the front. `PRETA-rig-strips.png` renders on the hero rig, which has no belly and no neck. That strip says nothing about how the preta itself reads, so do not use it as evidence.

## To do (animation pass)

- Re-key the near arm on k2/k3 and the far arm on k1/k2 from the overlay (items 1–2).
- Re-key the far leg in all keys (item 3). It must match `preta-lunge` k0 and k9, which currently disagree with each other (see that critique).
- Replace the neck chain with a fixed stalk plus `head_world` (item 4).
- Retime the loop to 80 ticks or more.
