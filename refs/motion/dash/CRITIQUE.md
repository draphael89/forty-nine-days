# dash — motion critique (R2c)

**Verdict: FIX-IN-ANIMATION.** The kept take is a good dash reference: static camera, strict
profile, and a lunge whose legs match S4b #6 almost exactly. The arms are wrong for this hero,
and the recovery keys need cleanup. No regeneration is needed.

Kept: `refs/video/dash/flux3max-kf-mq-v2-s202-0.mp4`. Draft: `dash.draft.json` (keys f16 | f24
hold | f46, f50; ticks 2, 10 (hold) , 3, 3 = 18). Rejected take: `flux3max-kf-mq-s101`, and I
agree with the rejection. Its crops-13-24 show a hard cut from upright stand at f16 to full
lunge at f17, with no lean at all.

What I looked at: `flux3max-kf-mq-v2-s202/crops-1-80.png`, `overlay-draft-crop.png`,
`dash.strip-albedo-4x.png`, `../R2c-csd-rig-strips.png` (row 2), `refs/locked/S4b.crops.png`
(#6), the rejected take's `crops-13-24.png`, and bone lengths and ankles from `keypoints2.json`
at f1, 14-17, 24, 44-50, 52, 56.

## Arc

- **Anticipation: a single held pose.** The producer calls it "real in-betweens", but f15 and
  f16 have identical keypoints. That is one lean pose held for 2 frames, then a cut at f16->17
  to the full lunge. In the 1-frame cut the near ankle moves +168 px and the far ankle -308 px.
  For a dash this is right: the table wants 2 ticks of lean, then a snap into the stretched
  hold. The snap is the burst, and the afterimage covers it.
- **Hold: clean.** f17-44 is a dead-still lunge. Feet, limbs and head do not move (f17 and f24
  are identical), which is what a `hold:true` frame needs.
- **Settle: good reference.** f45-48 rises out of the lunge and f49-60 brakes, arms forward,
  with the far foot trailing. f77-92 invents a crouch, which is correctly unused.

## Feet / contacts

- During the hold the near foot looks planted while gameplay moves the body 72 px in 10 ticks,
  so the foot slides 7 px per tick. That is acceptable for a dash glide, but it reads as a
  "sliding lunge". The animator can lift the near heel by 1 px (toe drag) so the hold doesn't
  look like a stationary stance on a moving floor.
- k2 to k3 (f46 to f50): the far ankle moves from x 432 to 534 (+6 px in game) while staying on
  the ground over 3 ticks. This is a small skate. Lift the far foot 1-2 px in k3, or accept it
  under the brake dust.

## Readability at 32 px (rig strip row 2)

- k1 and k2 are the best silhouettes of the three clips: a long, low horizontal wedge that
  reads as speed.
- k2 is almost a duplicate of k1 at 32 px (spine 48 vs 56, root y -10.2 vs -12.0), so the first
  recovery frame barely registers. Push k2 more upright.
- k0 reads as a stoop, not a lean into motion. spine 18 is a hunch with bent knees, and the
  rejected take shows the same weakness.

## Extraction errors

- **Lunge scale.** Lunge limbs are 1.34-1.85x their standing lengths: near thigh 156 vs 108,
  near shin 145 vs 108, near upper arm 141 vs 76. The head-area correction (sqrt 1.42 = 1.19x)
  under-corrects the limbs. Angles survive, and the render puts both feet on the ground line,
  so this is harmless for the draft. Do not reuse these limb lengths anywhere.
- **Overlay k1 (f24): the upper arms do not sit on the figure.** The magenta shoulder and upper-
  arm strokes fan out around shoulder_h by several px. The legs sit within a few px of the
  green detections. The arms are being replaced anyway (below).
- **k0 (f16) far arm:** the forearm measures 47 px against a 121 px upper arm (occluded). Its
  `elbow_f` 1.58 is not trustworthy.
- **Standing far knee** is systematically mislocated (far thigh 64 px vs near 108 at f1). This is
  not in a dash key, but it is the same pose2 bug that shows up in stillness.

## Gameplay fit

- The total matches the table (2, hold, 3+3) and LOCK [2, hold, 6]. Hold is 10 = dash_duration,
  with afterimages at ticks 2, 5 and 8 (3 images, 3 ticks apart, matching the LOCK note).
- **Arms are wrong for this hero.** S4b #6 has the pole held horizontal and forward in both
  hands at hip height. The video sweeps both arms back, like a generic runner.

## Fixes for the animator

1. **k1 and k2 arms:** replace them with the pole-forward pose from S4b #6. Both hands go on the
   weapon socket line at hip height, forward of the chest. Keep the legs, spine and root.
2. **k0:** use less hunch and more forward commitment. Rotate the whole body forward about 10
   degrees from the ankle and keep spine at about 18. Arms start the pole sweep forward.
3. **k2:** spine about 35, root y about -11.5, so the rise reads distinct from the hold.
4. **k3 (f50):** brake with the pole forward (the video's arms-forward brake already suits
   this). Lift the far foot 1-2 px to kill the skate.
5. **Hold:** optionally lift the near heel 1 px.
