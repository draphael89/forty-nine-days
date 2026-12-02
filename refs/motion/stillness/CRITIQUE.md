# stillness — motion critique (R2c)

**Verdict: FIX-IN-ANIMATION (small).** The pose reference is right: upright, eyes closed, near
hand at chest holding the pole, matching S4b #13. The costume clip is a good secondary-motion
reference. The draft clip carries extraction noise that would flicker in a "held" loop and a
bent far knee that is not in the video. Both are fixable in a few minutes. No regeneration is
needed.

Sources: pose `refs/video/stillness/flux3max-kf-mq-s101-0.mp4`. Secondary motion
`refs/video/stillness/h3max-costume-s101-0.mp4`. Draft: `stillness.draft.json` (keys f1, f21,
f41, f61, f81, f101; 6 x 8 ticks, loop).

What I looked at: `flux3max-kf-mq-s101/crops.png`, `overlay-draft-crop.png`,
`h3max-costume-s101/crops.png`, `stillness.strip-albedo-4x.png`, `../R2c-csd-rig-strips.png`
(row 3), `refs/locked/S4b.crops.png` (#13), and bone lengths from `keypoints2.json` at all 6 keys.

## Motion

- The mannequin clip is essentially static. The head top moves 4 px of 560, the ground row is
  fixed, the camera is fixed (drift 0.76), and every class area has cv < 0.01 except the far
  arm. There is nothing to animate from it besides the pose, and that is correct for a held
  meditative stand.
- The costume clip (H3 Max) carries the life. The scarf tail changes shape continuously (compare
  f1, f19, f43 and f85), the heart pulses (bright at f7 and f13, dim at f25), the cloak hem
  barely moves and the body does not move. Use it as the target for the scarf sim and the
  heart-pulse emissive layer, not for pose keys.

## Readability at 32 px (rig strip row 3)

- The silhouette reads as a calm upright stand with the near arm forward at chest height, the
  pole hand. It is distinct from idle only if idle differs (S4b #12 vs #13 differ mostly in
  the closed eyes and a straighter back). Make sure the stillness spine is visibly more upright
  than idle, or the two clips will look identical in game.
- All 6 rendered frames are identical at 32 px. A 48-tick loop of identical frames costs
  nothing, but it is not doing what the LOCK note ("cloak settles, scarf floats, heart pulses")
  asks. That has to come from procedural layers.

## Extraction errors (these would show up)

- **Far forearm is degenerate.** elbow_f to hand_f measures 8-9 px in every key (normal is about
  45 px; the far arm is hidden behind the near forearm, area about 260 px). Its direction is
  noise, so `elbow_f` jumps -54, -56, -39, -26, -54, -54 across k0-k5. That is a 28 degree
  swing out and back in a pose that should not move. If any far-arm pixel renders, it flickers.
- **Far knee mislocated.** The far thigh measures 62 px and the far shin 161 px, against a near
  thigh of 113 and shin of 108. pose2 put knee_f about a third of the way down the leg. The
  retarget then bends `knee_f` to about 30 degrees with `hip_f` at about -25, while the video far
  leg is straight. The overlay shows the magenta far leg kinking away from the straight green
  and blue leg in all 6 panels. The same bug appears in the standing frames of skill_cast and
  dash (far thigh 64-71 px), so it is a pose2 issue on overlapped standing legs. That is a tool
  issue, but I did not touch the tools.
- The near arm, near leg, spine and head sit on the figure in every panel.

## Gameplay fit

- DESIGN_LOCK `stillness` = 6 x 8 = 48, loop. This clip is not in the §1.3 table. As the producer
  said, the filmed breath is about 5 s, so any attempt to key the breath into 48 ticks plays it
  about 6x fast. Keep the keys static and drive breath procedurally (§3.4).

## Fixes for the animator

1. Collapse all 6 keys to one pose (k0 with `elbow_f` set to match `elbow_n`'s forearm line, so
   both hands meet on the pole), or keep 6 frames all pointing at that one pose.
2. Set `hip_f` to about 0 and `knee_f` to about 0 (straight, feet together under the hips, as in
   the video and S4b #13).
3. Make spine a few degrees more upright than idle, so the stillness pose differs from idle.
4. Drive the scarf, the heart pulse and the cloak settle from procedural layers, tuned against
   `h3max-costume-s101`.
