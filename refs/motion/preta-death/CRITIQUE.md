# CRITIQUE: preta-death (needle-neck death)

**Verdict: FIX-IN-ANIMATION.** The video's story reads well at 32 px: hit, buckle, kneel, slump, topple, prone, with the neck limp along the floor. The draft has the beats in the right order, but it needs these fixes:

- the fall is timed backwards (it slows down as it falls);
- both events fire one key late;
- the corpse slides 3.4 px in its "still" key;
- the far leg flips;
- the first two keys inherit the rejected hurt still.

Only k0 and k1 need the new hurt still (see `../preta-hurt/CRITIQUE.md`). Everything from the kneel on can be kept, so no death reroll is required.

Critic: motion critic (R2c). Looked at: `sheet.png`, `crops-1-64.png`, `overlay-crop.png` (9 keys), `metrics.json`, `keypoints.json`, `preta-death.draft.json`, render strips, and a game-scale silhouette strip of the 9 key frames.

## The beats in the video (24 fps)

| Frames | Beat | Notes |
|---|---|---|
| f1–5 | Hit recoil | Same arms-forward pose and +25% size as the hurt still. Figure height peaks at 560 against 448, and the head top rises to y 163 at f9. |
| f5–13 | Legs buckle | The near (red) foot goes back and the far (blue) knee forward. Both knees reach the floor by f11–13. Good weight drop. |
| f15–43 | Kneeling slump | The arms hang to the floor and the head droops, a long 1.2 s pause. This is the strongest acting beat in the clip. |
| f45–53 | Topple forward | The legs slide out behind and the belly lands. |
| f53–121 | Prone | The neck and head lie flat along the floor, matching `costume-dead-0.png`. The pose holds steady to the end. |

Camera drift is 1.06. The silhouette strip reads at game scale: kneel and prone are unmistakable, and the prone shape is a long low mound with the skull at the front.

## Problems in the draft

1. **k0 and k1 come from the oversized, grab-reading hurt still** (f5, f9). See the hurt critique. k1's head is the highest point in the clip, 3 rig px above idle, because of the scale drift, so the "buckle" starts by rising. Rebuild k0/k1 from the regenerated hurt still, or hand-key them: k0 = the corrected hurt k0, and k1 = the same with knees bending and the root dropping about 1 px.
2. **The fall is timed backwards.**
   - k5 (tip forward, 8 ticks), k6 (falling, 10) and k7 (on the floor, 12) get *longer* as the body falls, so the topple plays in slow motion.
   - The video itself is linear-then-eased: the head drops 32, 56, 64, 60, then 26 px per 2 frames over f45–55, so the body softly settles instead of landing.
   - A collapse must accelerate and stop hard. Use k5 = 6, k6 = 3, k7 = 2 (impact), then a 1-key settle (the belly squash rebounds 1 px) of 4 ticks before the prone hold.
3. **Both events fire one key late.** Summing the ticks, the keys start at 0, 4, 8, 14, 20, 28, 36, 46, 58.
   - `ember_dim` is at tick 28 (the start of k5, "tips forward"), but the pose note puts the dimming on k4 "slump, ember dims", which starts at 20.
   - `land` is at tick 58 (the start of k8), but the body reaches the floor at k7, tick 46. The dust and shake fire 12 ticks (0.2 s) after the impact.
   - Move `ember_dim` to 20 and `land` to the impact key (46, or wherever the retimed k7 lands). Consider a small `thud` on k2 (tick 8), when the knees hit.
4. **The corpse slides in its "still" key.**
   - k7 has root x −0.39 and k8 ("dead, still") has 3.04: a 3.4 px jump on a body that does not move.
   - The cause is the far leg being relabelled: `ankle_f` jumps from (244, 598) at f55 to (404, 642) at f57, and the hip centroid goes from x 425 to 479.
   - Set the k8 root equal to k7's and keep only the small settling differences in the joints.
5. **The far leg flips and folds.**
   - `knee_f` goes −56 (k2, k3), −96 (k4), +156 (k5), −28 (k6). The k4→k5 change is a 252° flip through the folded leg.
   - `hip_f` jumps from −47 (k5) to 105 (k6).
   - The blue leg is mostly hidden under the belly in the kneel (the overlay clusters the far joints at the knee), so this is extraction noise.
   - Hand-key the far leg as a near-leg mirror: folded under in the kneel keys, extended behind in the prone keys.
6. **The lying keys are off-model.** The near thigh measures 85 px standing and 216–220 px prone (f53–120). The mannequin stretched when it lay down, and so does the clip's footprint. Keep the prone joint directions, but do not let a rig with fixed bone lengths chase that length: the prone body will be shorter than in the video, which is correct.
7. **The neck lengthens on death.** `chain.neck.len` goes from about 5 (k0–k6) to 9.8 (k7) and 12.0 (k8). The limp neck sprawling along the floor is a good, creepy touch and matches the costume still, so keep it, but make it deliberate: ramp it over k7–k8 rather than snapping it in one key.

## Timing against the table

- The player death row is [4,4,6,6,8,8,10,12,30] = 88 ticks. The row fits a hero; on this enemy it spends its time in the wrong place.
- The draft compresses the video's 1.2 s kneel into 14 ticks (k3 + k4) and then slows the fall.
- Recommended, 83 ticks: [3, 4, 5, 6, 20, 6, 3, 2, 4, 30]. That is recoil, buckle, knees down, kneel, slump hold (the beat), tip, fall, impact, settle, prone, followed by `dissolve`.
- If gameplay wants fodder corpses gone faster, cut the 30-tick prone hold, not the slump.
- Keep `dissolve` on the last tick, as now.

## To do (animation pass)

- Rebuild k0/k1 from the new hurt still (item 1).
- Retime the fall with an impact and a settle (item 2).
- Move the two events (item 3).
- Lock the k8 root (item 4).
- Re-key the far leg (item 5).
- Ramp the neck length (item 7).
