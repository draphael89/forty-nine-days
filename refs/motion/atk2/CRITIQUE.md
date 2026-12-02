# atk2 critique: ferry-pole overhead chop (hit 2 of 3)

**Verdict: FIX-IN-ANIMATION.** This is the best reference of the three. The arc is real; three keying choices need changing.

**Reviewed**
- Source: `refs/video/atk/h3max-mq-atk2-s101-0.mp4`, frames 14, 33, 46, 51, 85.
- Sheets and overlays:
  - `refs/motion/atk/h3max-mq-atk2-s101/sheet.png`;
  - `overlay-crop.png`;
  - `atk-rig-strips.png`;
  - `strip-shifted-1x.png`.
- Data:
  - `atk2.draft.json`;
  - `atk2.retarget.report.json`;
  - `pole.json`.
- Critic montage: `out/motion/critic/atk2-src.png` (f14, f33, f44-f51).

## Timing (passes)
- The draft runs [3,3,1s,2,12] = 21 ticks:
  - startup = 6;
  - active = 3 (ticks 6-8; hitbox_on 6, off 9);
  - recovery = 12.
- This matches DESIGN_LOCK 6/3/12. §1.3 (3,2|2,2|12) differs by 1 tick, and the lock wins.
- Cancel into atk3 at tick 9.
- 5 frames is within [4,6].

## What works
- **Real, continuous arc at 24 fps.** The pole world angle sweeps -28° (f10) → -94° (f18) → -180° (f27) → holds about 172° over f28-40, which is the overhead wind-up with the tip behind → -117° (f46) → -78° (f47) → -34° (f48) → -10° (f49) → 0° (f51) → +5° (f53-55).
- **Pole length is stable:** 541-575 px, with one dip to 491 on f46 (motion blur). There is no morph.
- **Clear anticipation:** a 13-frame hold overhead (f28-40), then a 6-frame strike (f45-51). The pose spacing is a good model for the snap.
- **Feet stay planted** through the whole clip. There is no skating.
- **Clear wind-up silhouette.** k1 (f33) reads in the rig strip with the pole overhead and the tip behind.

## Fixes (frame-cited)
1. **The smear key is too early. Use f47, not f46.**
   - At f46 the pole is still at -117°, tip up and *behind* vertical. It is also motion-blurred (len 491) and carries 3 bone flags on i=46 (elbow_n 141 vs 98, shoulder_f 160 vs 73).
   - The hitbox turns on at tick 6 on that frame, while the pole visually points backwards.
   - In the rig strip, k2 reads as the pole going back, not coming over.
   - The arc from k1 (172°) to k3 (0°) is 188°. The current keys split it 71° / 117°.
   - f47 (-78°, len 549) is close to the midpoint and puts the pole in front of the head.
2. **Follow-through is missing from the keys, though the source has one.**
   - The pole holds level at the waist over f51-81, and settles at +5° on f53-55.
   - Split recovery: k3 (f51) 2t active → **f55 held for 4t** (follow-through) → f85 for 8t. That keeps 12t of recovery.
3. **The chop stops level at the waist (0°) instead of finishing low.**
   - The prompt asked for knee height. H3 delivered a horizontal stop, which reads as "blocked" rather than "chopped through".
   - Tilt the weapon on k3 and the f55 hold by +15-20° (tip down).
   - The hitbox [2,-34,34,30] already reaches y = -4, so gameplay is unaffected.
4. **Missing z swap.**
   - §1.3 specifies a far-arm z swap on frame 2. Over f47-55 the far arm (light blue) visibly crosses in front of the torso to the pole.
   - Add `z` overrides on k2, k3 and the hold that put arm_f above the torso.
   - The draft has no `z` channel on any pose.
5. **Retarget bone noise.**
   - The report has 13 flags on 5 keys. i=33 has elbow_n 149 vs 98 and elbow_f 148 vs 95, because the arms are foreshortened overhead and the torso turns toward camera over f25-43.
   - The angles still read correctly in the overlay. Keep them, but expect the animator to straighten the near arm on k1.
6. **Near foot under the ground on k3.** In `overlay-crop.png` panel k3, the magenta retarget bones for the near leg run about 30 src px (≈2.5 rig px) below the red foot. Foot IK will pin it, but check the knee does not pop.
7. **Hip shift is lost.**
   - Source `hip_dx_rigpx` [0, -0.1, 2.1, 4.1, 1.8] shows good weight transfer onto the front leg on the chop.
   - The draft root x stays 0 on every key, and feet are IK-pinned, so the transfer disappears.
   - Bake +2 / +3 px into root x on k2 / k3.

## Silhouette at 32 px
- This judgement covers the body only (no weapon is painted).
- k1 (arms up) and k3 (crouched, arms forward-low) are distinct, and that difference carries the read.
- **Artefact:** in the 1x strip, k3 and especially k4 show a bright cyan diagonal stripe from the hip to the knee. It is the near leg's emissive or highlight strip drawn across the cloak where the near leg crosses. Check the leg z or emissive mask.
- Face partly hidden on k2: the same near-arm shoulder_n ≈ 163 / elbow_n ≈ 85 pattern as atk1 k2. See atk1 CRITIQUE (hypothesis: the arm paints over the face).

## Extraction
- The skeleton sits on the figure in all 5 overlays, and the hands are on the pole after fixgrip.
- No near/far swap is visible: orange = near, light blue = far, consistent.
- The grip stays stable at 0.27-0.34. That is good: there is no pole slide.

No regeneration needed.
