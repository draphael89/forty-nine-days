# atk3 critique: ferry-pole lunge thrust (finisher, hit 3 of 3)

**Verdict: FIX-IN-ANIMATION.** One extraction error has to be fixed first: the pole tip is flipped on k0-k2.

**Reviewed**
- Source: `refs/video/atk/flux3max-kf-mq-s101-0.mp4`, frames 74, 78, 86, 88, 88, 100, 105.
- Sheets and overlays:
  - the s101 and s202 sheets;
  - `overlay-crop.png`;
  - `atk-rig-strips.png`;
  - `strip-shifted-1x.png`.
- Data:
  - `atk3.draft.json`;
  - `atk3.retarget.report.json`;
  - `pole.json` and `keypoints3.json`.
- Critic montages and crops:
  - `out/motion/critic/atk3-src.png` (f74-f105);
  - `out/motion/critic/atk3-k0k2.png`;
  - `out/motion/critic/atk3-k3k6.png`.

## Timing (passes, with one count issue)
- The draft runs [4,3,2,3s,2,10,12] = 36 ticks:
  - startup = 9;
  - active = 5 (ticks 9-13; hitbox 9 to 14);
  - recovery = 22.
- This matches DESIGN_LOCK 9/5/22. §1.3 (4,3,2|3,3|8,10 = 33) differs, and the lock wins.
- Hitstop 8 and camera_shake on hit, at tick 9: right.
- **Frame count:** 7 frame entries, which is above DESIGN_LOCK `weapon_combo frames_per_hit [4,6]`. There are only 6 distinct poses (k3 repeats).
  - Either merge k3 into one 5-tick frame and move `smear` to a smear-only treatment, or get the [4,6] range widened for the finisher.

## Blocking error: pole tip flipped on k0, k1, k2
- `pole.json` swaps the tip and butt labels at **f70 → f71**.
  - The line is identical: f70 tip [946,249] butt [464,472]; f71 tip [464,472].
  - The angle jumps -24.8° → 155.2° with no pixel change.
- From f71 to f87 the "tip" is the rear, lower-left end.
- At f88 it flips back: the angle goes 168.2° → 0.0° while the actual line turns only about 12°.
- The rig strip draws the tip dot behind the character on k0-k2.
- Cause: the W3 anchor passed to `out/motion/atk/pole.py` follows the prompt's "pole trailing low behind". The footage does something else.
- **What the footage shows** (`atk3-k0k2.png`): a pool-cue coil.
  - The rear hand (orange) is low behind on the shaft.
  - The front hand (blue) is at the chest.
  - The striking end points **forward-up**, at -25° (f74), -21° (f78) and -12° (f86).
  - The thrust then levels to 0° (f88) as the pole slides forward through the front hand.
- As drafted, k2 → k3 is a 168° weapon flip in 2 ticks. Any smear or tip trail will sweep a half-circle the wrong way, and if the hitbox ever derives from the tip, it is on the wrong side.
- **Fix:**
  - Rerun pole.py for f71-87 with the W3 anchor at about -20°, or add 180° to `rot.weapon` on k0-k2: 89.7 → -90.3, 31.5 → -148.5, 42.7 → -137.3.
  - Set `pole_grip_from_butt` to 1-g: 0.65 → 0.35, 0.39 → 0.61, 0.51 → 0.49.
  - After the fix, k2 → k3 is a 12° levelling plus a grip slide of 0.49 → 0.24 (≈12 rig px of extra reach). That is a coherent slide-thrust.

## What works
- **Real thrust at contact.** From f86 to f88 the front hand moves +85 src px (≈7.8 rig px) and the rear hand +176 src px (≈16 rig px) forward. Unlike atk1, the hands drive the pole.
- **Lunge.** The source hip moves forward +5.8 rig px at launch and the stance widens: the far leg extends back at f88.
  - `rootMotion` [[0,0],[7,1],[9,6],[36,6]] puts the +6 px over ticks 7-9, just before contact. Good.
- **Clear coil.** k1 (f78) and k2 (f86) sit lower and lean in (spine 15° → 22°), which is distinct from guard.
- **Contact distinct from atk1.** k3/k4 is a deep lunge with the far leg extended. It differs from atk1's contact in the 1x strip, so the finisher reads as a bigger hit even though both are thrusts.
- **Overlay quality.** The skeleton sits on the figure in all 7 overlays, including f88 at native resolution, with hands on the pole.

## Fixes (frame-cited)
1. **Tip flip** (above). Fix it before anything else.
2. **Foot IK vs rootMotion conflict.**
   - `ik` pins both feet over [0,36] while rootMotion moves the root +6 px over ticks 7-9. Per §3.3, pinned ankles stay put in world space, so the legs stretch 6 px.
   - In the source, the front foot steps.
   - Break the near-foot contact: `foot_n: [[0,6],[10,36]]`. Let the foot ride the root over ticks 7-9 and re-plant 6 px forward.
3. **Launch is a snap.**
   - FLUX cut f86 → f88 with no in-between, and frames 89-99 are unusable: the pole runs off the frame and the arms stretch.
   - For a thrust, coil → contact in one step is acceptable. Keep the `smear` on k3, but the smear must be a **linear streak along the pole axis**, not an arc. With the tip fix the angle delta is only 12°.
4. **Hand off the pole on k5 (f100).**
   - `pole_grip_from_butt` is -0.02, so the rear hand sits past the butt end.
   - In the overlay the orange arm flares up and behind the butt.
   - Clamp the grip to at least 0.10, or pull the hand onto the shaft.
5. **Missing z override.** On f88 the far arm (light blue) lies along the pole in front of the torso. Add `z` on k3 to put the far arm above the torso. No pose has a `z` channel.
6. **Face hidden on k3/k4.**
   - The rig strip shows a "beak" with no face. Here shoulder_n = 173 and elbow_n = 84, the same pattern as atk1 k2 and atk2 k2.
   - The source head is upright (f88 neck→head vertical).
   - Hypothesis: the near arm and hand at chin height are painted over the face. Lower both hands 2 px or check the head and arm z.
7. **Bone noise.**
   - The report has 19 flags on 6 keys, mostly the far arm (elbow_f 15 vs median 65 at i=86).
   - k1's shoulder_f -26° against -132° on k0 is a far-arm jump. Verify it against f78, where the far hand is at the chest, before trusting the angle.

## Alternate source
- s202 f86-121 holds a clean lunge thrust for 35 frames. It is usable as a k3 cross-check.
- Its coil (f73-77) is fine, but f79-85 adds an unwanted overhead lift. Do not take k1/k2 from s202.

No regeneration needed.
