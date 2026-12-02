# skill_cast — motion critique (R2c)

**Verdict: FIX-IN-ANIMATION.** The reference is usable: static camera, strict profile, a clear
wind-up / thrust / settle arc. The draft clip needs five fixes before it ships. The source video
does not need regenerating.

Source: `refs/video/skill_cast/flux3max-kf-mq-s101-0.mp4` (24 fps, 121 f). Draft:
`skill_cast.draft.json` (keys f17, f19, f25 | f45, f49 | f79; ticks 4,3,3 | 3,3 | 16 = 32, which
matches the §1.3 table and DESIGN_LOCK `mask_skill`).

What I looked at: `flux3max-kf-mq-s101/crops.png`, `crops-transitions.png`,
`overlay-draft-crop.png`, `skill_cast.strip-albedo-4x.png`, `../R2c-csd-rig-strips.png` (row 1),
`stills/costume-cast-0.png`, and bone lengths and ankle positions from `keypoints2.json` at
f1, 15-17, 19, 25, 43-45, 49, 77-83.

## Arc (anticipation / action / follow-through)

- **Anticipation: present but cut in.** f15 is the stand and f16 is identical. At f17 the knees
  are bent and the near hand is out at chest height, with no in-between. Near ankle x goes from
  628 to 578, a 3 px step back at game scale, in one frame. In game this is fine: k0 is the
  first frame of the clip and plays from idle, so the pop reads as the start of the gesture.
- **Wind-up: good.** From f17 to f25 the hand rises to the mask. The video then holds that pose
  for f25-43, about 0.75 s; the game compresses it to 10 ticks.
- **Action: a cut with one morph frame.** f43 shows the hand leaving the mask and f45 the
  full-arm thrust. f44 is a morph frame: far thigh 242 px, far shin 33 px, near arm smeared. It
  is correctly not used.
- **Follow-through: weak.** k3 (f45) and k4 (f49) are nearly the same pose. Only the far leg
  extends further, with knee_f going from 33 to 9. The 3+3 active ticks carry no overshoot or
  push.
- **Recovery: a mid-motion frame held too long.** k5 = f79 is the arm halfway down, and the far
  arm drops out at f77-79 (metrics `dropout_frames`). It is held for 16 ticks on `step`, so the
  hand freezes mid-fall for 0.27 s, then pops to idle.

## Feet / contacts

- **Stance swap at the release.** Between f43 and f45 the near ankle moves from x 606 to 686
  (+80 px, about +4.7 px in game) and the far ankle from 660 to 509 (-151 px, about -8.9 px).
  Root x is 0 in every key, so k2 to k3 slides both feet in opposite directions in 3 ticks. The
  result is a visible skate, or a teleport at 32 px.

## Readability at 32 px (rig strip row 1)

- k0 and k3-k4 read: hand out, then a wide stance with the arm thrust forward.
- **k1 and k2 do not read.** The hand at the mask is black arm on black hood. The wind-up, the
  most important beat, disappears into the silhouette. The emissive hand is the only thing that
  can sell it, and `hand_glow` cannot be expressed in the clip contract yet (`proposed:true`).

## Extraction errors

- **Near elbow misplaced on the thrust.** At f45 and f49 the near upper arm measures 61-65 px and
  the forearm 184-188 px. Elsewhere they measure about 70 and 120-135 px. pose2 put elbow_n at
  the deltoid. That gives the `elbow_n` +36 in k3 and k4 (the sign flips from -84 in k2) and
  raises the rendered arm toward head height. The video arm is straight and at shoulder height.
- **k5 far arm is invented.** The far forearm measures 9 px at f79 and has no class pixels at
  f77-79. The overlay's magenta far arm at k5 does not sit on anything.
- **k1 near elbow is about 10 px off** (overlay panel 2, magenta vs green). This is minor.
- The overlay legs sit on the figure in all 6 keys.

## Gameplay fit

- The ticks match the table and LOCK exactly. `spawn@10` is on the first active tick, as the
  table asks.
- **Weapon socket conflict.** The cast uses hand_n, the pole hand in S4a and S4b. The
  costume-cast still moves the pole to the far hand, behind the body, and casts with the near
  hand. Adopt that.

## Fixes for the animator (in order)

1. **k3 and k4 thrust arm:** set `elbow_n` to about 0-5 and re-aim `shoulder_n` so the hand sits
   at shoulder height, as in video f45-75.
2. **k4 follow-through:** push 1-2 px further. Add spine about -4 (lean into the cast) and
   about 5 more degrees of shoulder reach, so the 3+3 active ticks have a hit.
3. **Stance change:** keep the wind-up stance into the release, or give k3 root x +3 px and
   take the foot positions from f45 relative to that. Do not swap feet with root x 0.
4. **k5:** use f81 (arm nearly down) instead of f79, and give the k4-to-k5 frame `ease: out`
   (or split the 16 ticks as 6 on f79 and 10 on f81). Drop the k5 far-arm angles and reuse
   k0's.
5. **Wind-up readability:** push the k2 elbow forward and up so it breaks the hood outline.
   Ship `hand_glow` as a hand stamp or part (ART) so the hand-at-mask beat has light.
6. **Pole:** hand the pole to the far-hand socket for the clip's duration, per the
   costume-cast still.
