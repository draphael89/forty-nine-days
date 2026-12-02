# atk1 critique: ferry-pole thrust (hit 1 of 3)

**Verdict: REJECT the thrust.** Keep k0/k1 as fallback wind-up keys, but regenerate the hit (spec at the end).

**Reviewed**
- Source: `refs/video/atk/flux3max-kf-mq-s101-0.mp4`, frames 5, 7, 13, 17, 19.
- Sheets and overlays:
  - `refs/motion/atk/flux3max-kf-mq-s101/sheet.png`;
  - `overlay-crop.png`;
  - `refs/motion/atk/atk-rig-strips.png`;
  - `strip-shifted-1x.png`;
  - the s202 sheet as the alternate.
- Data:
  - `atk1.draft.json`;
  - `atk1.retarget.report.json`;
  - `pole.json` and `keypoints3.json`.
- Critic montages: `out/motion/critic/atk1-src.png` and `out/motion/critic/atk1-k1k2.png`.

## Timing (passes)
- The draft runs [2,3,1s,2,10] = 18 ticks:
  - startup = 5 (ticks 0-4);
  - active = 3 (ticks 5-7; hitbox_on at 5, off at 8);
  - recovery = 10.
- This matches DESIGN_LOCK `weapons.ferry_pole` 5/3/10. §1.3 says 2,2|2,2|10 with active 4-7. The lock wins, and the difference is 1 tick.
- The cancel into atk2 at tick 8 is right.
- 5 frames sits inside `weapon_combo frames_per_hit [4,6]`.

## Why the thrust is rejected
The key that is meant to be the hit carries no thrust. The source body moves **backwards** through the attack, and all the reach comes from the pole morphing.

1. **Body retreats from wind-up to contact.** From keypoints3:
   - neck x goes 693 (f7) → 650 (f11) → 627 (f13) → 613 (f17), about 80 src px = **7 rig px backwards**;
   - the front hand (hand_f) goes 781 (f7) → 764 (f13) → 726 (f17), so it retracts 55 src px = 5 rig px.
   
   A thrust needs the opposite: hands and hip go forward and weight moves onto the front leg. The source `hip_dx_rigpx` [0, 0.5, -5.5, -6.7, -6.7] confirms it.
2. **Peak extension is f11, not the keyed frames.**
   - The pole tip x runs 878 (f7-10) → **1226 (f11-12)** → 1140 (f13) → 1030 (f14-15) → 1000 (f16-18).
   - The draft's smear key (f13) and contact key (f17) are both on the retract side of the morph. f17 is 226 src px, about 20 rig px, short of the peak.
   - The hitbox is live while the reference pulls back.
   - Pole length also changes: 594 → 520 → 482 → 466 over f7-f17. This is the "pole slides and shrinks" morph, not a held weapon.
3. **The reach lives only in `pole_grip_from_butt`.**
   - The grip value goes 0.38 → 0.10 between k1 and k2, a slide of 0.28 × 46.7 ≈ 13 rig px.
   - If the rig keeps the grip fixed, the k3 tip ends up level with or behind the k1 tip. The hit would read as a pull, not a stab.
4. **No follow-through.**
   - Contact (2t) goes straight to f19, which is already 7° off the guard line (-17.4° vs guard -24.9°), and holds it for 10t.
   - The s101 source has no overshoot or extended hold to borrow, because f17-18 are already retracting.
5. **Torso does not commit.** Spine reads 9.1 / 10.4 / 10.6 / 10.2 / 10.2 across the keys. There is no forward lean on contact.

## Extraction errors (for the fallback keys)
- **k1 (f7), near arm.** elbow_n sits on the shoulder (see `atk1-k1k2.png`): the upper arm has zero length and the forearm is too long. The report flags elbow_n 149 vs median 79 on i=7. The orange arm's real bend is at the far left, by the pole butt. The shoulder_n angle on this key is noise.
- **k2 (f13).** Seven bones are flagged on i=13, including hip_f 56 vs 84 and shoulder_n 46 vs 66.
- **Face hidden.** k2 and k3 hide the face in the rig render, both in `atk-rig-strips.png` and in the 1x strip, where the hood turns into a "beak".
  - The producer calls this head pitch. The draft has no head or neck channel, though.
  - The same near-arm pair (shoulder_n ≈ 163, elbow_n ≈ 86) appears in atk1 k2, atk2 k2 and atk3 k3 (173/84), and all three render with the face covered.
  - **Hypothesis:** the near arm and hand are painted over the face at chin height. It is not the head rotating. Check with a part-mask debug render before touching the head.
- **Missing z override.** On f13 and f17 the far arm (light blue) crosses in front of the torso. The draft has no `z` key, so the rig will paint it behind the torso.
- **Placement.** Apart from k1's elbow, the skeleton sits on the figure in all five overlays. Feet are planted: ankles do not move across keys, so there is no skating.

## Silhouette at 32 px
- This judgement covers the body only, because render-clip paints no weapon.
- The five body silhouettes are nearly the same. A wide stance with arms lost in the cloak barely changes from k0 to k4.
- The attack therefore reads entirely through the pole, and the pole is exactly the part this source gets wrong.

## Regenerate (exact)
Use the H3 start=end route that worked for atk2:
- **Model and settings:**
  - `minimax/h3-max/image-to-video`;
  - `resolution: "768P"`, `duration: 5`, `prompt_expansion_mode: "disabled"`, `seed: 101`.
  - Cost is about $0.40.
- **Images:** `image_url` = `end_image_url` = **mannequin-r** (already uploaded; the URL is in `out/motion/atk/uploads.txt`).
- **Prompt:** the same framing and mannequin colour block as `refs/video/atk/h3max-mq-atk2-s101.meta.json`. Use this action sentence:
  > stands in a guard stance, then draws the long green pole straight back along its own line with both hands until the rear hand is behind the hip, pauses for an instant, then drives it straight forward in one fast powerful two-handed thrust at chest height, the body and hips moving forward onto the bent front leg and both arms extending, holds the extended thrust for a moment, then pulls back to the same guard stance.
  
  Keep the lines "The pole stays one single straight rigid pole of constant length, always gripped in both hands" and "The motion ends in exactly the starting pose".

**Acceptance check on the new clip (in `pole.json` / `keypoints3`):**
- pole length within ±5%;
- tip x peaks on the same frame as the front-hand x;
- neck x moves forward on the thrust, by 3 rig px or more.

**Keys to pull:**
- guard;
- wind-up (rear hand furthest back);
- one in-between at about 50% extension (the smear);
- peak extension (contact);
- a frame 2-4 later on the hold (follow-through);
- recovery.

**Fallback if no regeneration is approved (FIX-IN-ANIMATION by hand):**
- keep k0 and k1;
- rebuild k2 and k3 with arms extended forward, spine +8-12°, root x +2 px, and a fixed grip of 0.38;
- add a z override that puts the far arm over the torso on k2 and k3;
- split recovery into k3 held for 3t, then k4 for 7t.
