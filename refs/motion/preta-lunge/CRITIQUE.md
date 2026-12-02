# CRITIQUE: preta-lunge (needle-neck wind-up + lunge-bite)

**Verdict: FIX-IN-ANIMATION.** It is the strongest of the four videos: clear anticipation, a fast strike, a held extension, a retract, and a bonus "neck stuck" beat. The draft still needs four kinds of fix before it plays: the far-leg sign flips, a whole-body pop at the retract, foot skating in the stance changes, and a strike reach about a third of the gameplay spec. None of these needs a new video.

Critic: motion critic (R2c). Looked at: `sheet.png`, `crops-13-60.png`, `crops-61-96.png`, `overlay-crop.png` (10 keys), `keypoints.json` (every frame), `preta-lunge.draft.json`, the render strips, and a game-scale silhouette strip of the 10 key frames. Frame duplication was checked pixel by pixel.

## Note: the fast parts of the video are on twos

- Consecutive frames are pixel-identical: f18 = f19 (mean diff 0.09), f38 = f39, f40 = f41, f42 = f43.
- So "coil in 3 frames" and "strike in 3 frames" are really 2 distinct poses each, at an effective 12 fps. That is fine for pixel keys, but the draft's frame list should not cite both halves of a pair.

## Anticipation, contact, follow-through

- **Anticipation: good.**
  - f13–16: the stance widens and the weight goes back.
  - f17–19: the neck rises and coils over the back. The spine leans back, from 14° in k0 to −12° in k2, a proper counter-movement.
  - f19–39: the coil holds with the head drooped forward.
  - The telegraph shape reads at 32 px: a loop above the head is visible in the k1–k3 silhouettes.
  - Caveat: 4 segments cannot hold the sheet's S. The video's coil is a "?" hook (up, over, down to the head), and the chain angles (k2 `rot` [−6.7, 74.9, 76.7, −1.3]) curve one way only. DESIGN_LOCK says "neck coils into an S". If the S matters, the needle_neck rig needs 6 or more neck segments, or the painter should draw the reverse curve.
- **Strike: good.** It goes from the coil at f39 to the smear at f40 (the neck knots into a ring at the shoulder while the head shoots out) to full extension at f42. The body pitches forward (spine 24°), the near arm flings back as a counterweight (`shoulder_n` 46–57°) and the back leg locks straight. That is a textbook lunge line.
- **Contact and follow-through: weak.** The neck reaches full length at f42 and stops dead, holding unchanged through f42–64. There is no overshoot and no settle. Add 1 key after contact, the neck 2–3 px past full length for 2 ticks, then back, plus a 1 px head jitter during the hold. That sells the bite.
- **Retract: good timing, wrong order of parts.** The neck reels in over f84–90 (6 frames). But the body has already returned to standing at f66–72 while the head stayed out, so the neck stretches from 248 to 576–580 video px (**2.3x**, not the producer's 1.6x) over f68–84.

## The f68–84 "neck stuck" beat is useful

- In that beat the body pulls back to standing while the head stays pinned forward, so the neck stretches taut. The span is 17 frames, 0.71 s, about 42 ticks.
- That is almost exactly DESIGN_LOCK's "after a miss the neck sticks 40 f and takes x2". Use f72–80 as a separate `lunge_miss_stuck` reference: body upright, neck taut, head fixed. Do not merge it into the base lunge.

## Extraction errors and pops in the draft

1. **The far leg flips sign.**
   - k0–k6 have `hip_f` −32 to −44 and `knee_f` +49 to +63. k7–k9 have `hip_f` +18 and `knee_f` −44.
   - k0 ("stand") and k9 ("stand") are the same pose but carry opposite far-leg angles, and neither matches idle (18 / −33 to −43).
   - The keypoints show two different mislabelings. In the stance frames f13–66 the far thigh is 32–60 px and the shin 99–110; in the standing frames f72–95 they are 94–97 and 21.
   - Re-key the far leg in all 10 keys from the overlay. Copy one standing far leg into k0, k9 and the idle clip so that the clip enters and exits idle without a pop.
2. **The whole body pops at k6→k7.**
   - In one stepped key the root moves from x 2.11 to −0.10, the spine from 24° to 16°, both legs go from lunge stance to stand, and the far leg flips. Meanwhile `chain.neck.len` grows from 16.5 to 18.6.
   - The video spreads the recovery over f64–72; the draft skipped those frames.
   - Fix: hold the lunge stance through the neck retract (k7 and k8 = k6 body + a shorter neck), then recover the body over 2 keys (from f69 and f72) at 4 ticks each. Snapping the head back first and the body second is also the clearer read for a whiff.
3. **k0 is not the idle pose.** It is taken at f14, after the stance started widening (near ankle x 280 against 300 at f10), so its root is x +1.4 against idle's 0.0. Entering the lunge from idle pops 1.4 px. Take k0 from f10 or earlier, or set its root and legs equal to idle k0.
4. **The feet skate during stance changes** (toes stay on the ground row, with no lift):
   - Wind-up f13–19: the near ankle slides x 290 → 241 (about 3.2 rig px) with the toe at y 660–663.
   - Strike f36–42: the far ankle slides x 533 → 563 (2 rig px) with the toe at y 652.
   - Recovery f64–72: the near ankle slides 225 → 304 (5.2 rig px) and the far ankle 563 → 499.

   Make each stance change a 2-tick step (lift the foot 1–2 px on one key), or pin the feet with IK and lean the body instead.
5. **The neck length is elastic.** `chain.neck.len` runs 4.84 (k0), 13.86, 22.37 (coil path), 21.35, 14.99, 16.51 (extended), 18.58, 11.28, 4.41. A coil longer than the extension reads as the neck shrinking as it strikes. Use one length L for the coil and the extension (the extension may be longer, never shorter), and let gameplay stretch past L to the 64 px reach.

## Reach against the spec

- At contact the head moves 260 video px forward of standing (f42 against f90): 17 rig px at the draft's scale, about 20 px at the 38 px DESIGN_LOCK scale. The over-stretched f76–80 frames reach about 36 rig px, about 43 px at 38 scale.
- DESIGN_LOCK wants "the neck shoots 64 px". Neither pose reaches it, and the locked S6-preta sheet pose (#3) does not either.
- The hitbox event already says that the rig stretches `chain.neck`. Confirm with design that a 64 px neck on a 38 px body is intended: it is 1.7x body height, and at that length the bite reads as a whip, not a lunge. Then pose the extension key at 64 px; do not trust the video for reach.

## Timing (60 Hz ticks)

| Part | Ticks | Assessment |
|---|---|---|
| Wind-up k0–k3 | 4 + 6 + 6 + 8 = 24 | Matches `telegraph_ms` 400. The coil is complete at tick 10 and held for 14, so the S/hook shape is on screen long enough to read. |
| Strike k4 smear | 2 | Good. `hitbox_on` 24 falls on the smear, consistent with the player rule "active from smear". The hitbox must follow the head position (about 75% of reach on f40), not the full reach. |
| Strike k5 contact | 4 | Good. |
| Hold k6 | 12 | OK as the on-hit hold. The miss branch should go to the separate stuck clip (above). |
| Retract k7–k9 | 4 + 4 + 6 = 14 | Fine once the body pop is fixed (item 2). |
| Total | 56 | Reasonable for a fodder melee enemy. |

## To do (animation pass)

- Re-key the far leg (item 1) and fix the retract order (item 2).
- Re-base k0 on idle (item 3).
- Step or IK the feet (item 4).
- Use one neck length (item 5).
- Add a 2-tick overshoot after contact.
- Pose the extension at the design reach once design confirms 64 px.
- Make `lunge_miss_stuck` from f72–80.
