# CRITIQUE: player death (buckle, kneel, collapse, dissolve pose)

Critic: motion critic (R2c), cold review. Looked at:
- `flux3max-kf-mq-s101/sheet.png`, `crops-12-70.png` and `overlay3-crop.png` (all 9 keys);
- every-frame `keypoints3.json` (hip height, bone lengths, toe x);
- `death.draft.json`, `death.draft.strip-shifted-4x.png` and `death.draft.strip-albedo-4x.png`;
- both H3 costume sheets and `stills/costume-collapse-0.png`;
- `src/engine/anim/hero.js` (thigh 7, shin 7, foot 3, ankle rest -90) and `rig.js` `poseFromJSON`.

Target (DESIGN_LOCK `player.animations.death`): 9 frames, ticks [4,4,6,6,8,8,10,12,30] = 88 ticks (1.5 s), then the soul-release VFX takes over.

| clip id | verdict |
|---|---|
| death-flux3max-kf-mq-s101 | **FIX-IN-ANIMATION**. The video is an excellent reference. The draft has three errors to fix (hip height, far leg, foot slide), plus the head-bow. |
| death-h3max-costume-s101 | **REJECT**, no regeneration needed |
| death-h3max-costume-s202 | **ACCEPT** as a cloak and pole reference only, frames f1-88 |

---

## death-flux3max-kf-mq-s101: FIX-IN-ANIMATION

### What the video does (good, frame by frame)

- **f1-13: stand.**
- **f14-35: anticipation.** The figure buckles with the near hand to the chest (`elbow_n` -131°), hunches (`spine` 16→29°), the head drops and the knees bend. This is a clear "I'm hit" read.
- **f36-41: drop.** The far leg goes back and the near knee comes forward.
- **f42: contact.** The near knee is on the ground (`knee_n` y 584, ground 596).
- **f44-56: kneel upright,** slightly swaying.
- **f57-63: follow-through.** The figure folds forward onto the forearms.
- **f63-121: collapsed and motionless.**

Anticipation, contact and follow-through are all present, in the right order. The camera is static, the profile holds, and the colour classes stay readable in the final compact pose.

**Timing.** Video f14→f42 is 1.17 s, and the draft gives it 20 ticks (0.33 s), a 3.5x compression of the fall. The fold, f50→f66 (0.67 s), gets 30 ticks before the 30-tick hold. A fast, heavy drop with a slower fold is the right shape for a game death.

**Events.** `knees_down` at tick 20 is the start of k4 (f42), and `dissolve` at tick 58 is the start of k8 (f66). Both land on their key, and the ticks sum to 88.

### Problems in the draft (fix before it ships)

1. **The kneel hips are 4-7 rig px too high, so the figure kneels at standing height.** This is the big one.
   - Draft root y by key:

     | key | k3 | k4 | k5 | k6 | k7 | k8 | standing |
     |---|---|---|---|---|---|---|---|
     | root y | -12.92 | -14.43 | -12.55 | -11.53 | -11.26 | -10.78 | about -15.1 |

   - In the video, after normalising out the scale drift (problem 4), the hip-to-ground height as a fraction of standing is:

     | frame | f36 | f42 | f50 | f57-61 | f66 |
     |---|---|---|---|---|---|
     | fraction | 0.62 | 0.46 | 0.48 | about 0.50 | 0.45 |

   - The rig check agrees. With a 7 px thigh at the draft's -31 to -49° and the knee on the floor, the hip sits about 6-8 px up, not 11-14.
   - **Cause:**
     - The draft keys no ankles, so `ankle_n` and `ankle_f` stay at rest (-90° to the shin).
     - When the shin lies flat behind a kneeling knee, the 3 px foot points straight down and props the body up.
     - `groundfix.py` then snaps that toe tip to row 44, not the knee.
   - **Visible result:**
     - On the knees_down contact the hip rises 1.5 px from k3 to k4 (-12.92 → -14.43), so the body bounces up just as the knees should hit.
     - In the 4x strip, k4 reads as a stride or standing-up pose.
     - k5 reads as a standing column, not a kneel.
   - **Fix:**
     - Key `ankle_n` and `ankle_f` plantar-flexed on every grounded-knee key (k4-k8) so each sole lies along the floor behind the knee.
     - Re-snap root y to the near knee (`knee_n` capsule bottom on row 44), not to the lowest row.
     - Target root y: about -9.3 (k3), -7 (k4), -7.2 (k5), -7.5 (k6, k7), -6.8 (k8).
     - A knee IK target at the knee's ground x does the same job.
2. **The far leg is mis-extracted on k4 and on k6-k8.**
   - **k4 (f42):**
     - The far shin measures 36 px, against 100-130 px in the neighbouring frames, because `knee_f` sits at the foot. The overlay's panel 5 shows `knee_f` beside the blue foot.
     - `hip_f` swings -29 (k3) → +37 (k4) → -5 (k5), a 66° then 42° thrash in two keys.
     - The video shows the far leg lying back along the floor with its knee down. It should be keyed as a thigh angled well back with the knee near row 44, not as a straight leg propping the body.
   - **k6-k8 (f57-66):**
     - `knee_f` sits 80-90 px above `knee_n` (y 496-513 against 580-590), and `toe_f` x is 640-660 against `toe_n` 340-360.
     - The tracker took the blue patch at the front of the near knee, which is the far knee beside it, as a far foot planted forward.
     - The draft has `hip_f` -59 to -63 and `knee_f` 27-31: a leg propped forward under the chest. The cyan leg glow shows it as a bar under the torso in strip poses 8-9.
     - **Fix:** copy the near leg (`hip_f` ≈ `hip_n`, `knee_f` ≈ `knee_n`), so both knees are down side by side.
3. **The feet slide before the knee plant.**
   - Over f14→f36, `toe_n` x goes 728 → 696 → 656 (about 4 rig px back) and `toe_f` goes 612 → 528. The knee anchor only starts at f42.
   - During the buckle the soles must stay planted. Pin both feet with foot IK at their f14 ground x for k0-k3.
   - The hip moving back (root x -1.35, -1.97) is fine; the feet are not.
4. **The figure itself grows from f42, not just the head.**
   - The torso goes 190 → 216 → 265 → 287 px, the near thigh 118 → 136 → 152 → 166, and the upper arm 81 → 179 over f1 → f42 → f50 → f66.
   - The kneel and collapse stills were drawn larger. Angles survive this, but any root offsets measured in video px at the standing scale (0.0616) are 30-50% too large on k4-k8.
   - The knee anchor hides this for root x. Root y is rebuilt by fix 1.
   - The 20%-larger head in f44-56 that the producer noted is part of this.
5. **There is no head or neck in the draft.** Key the bow by hand:
   - head about +15° through the buckle (k1-k3);
   - level on the upright kneel (k5);
   - tucked about +30° on the fold (k7-k8), so the mask lands low and forward of the hands.
   - Keep the mask in profile.

### Silhouette at 32 px (4x strip, as drafted)

| key | reads as |
|---|---|
| k0-k2 | Good: a hunch, then a crouch, with the hand to the chest. |
| k3 | A compact crouch, fine. |
| k4 | **Wrong:** a stride or standing up (problems 1 and 2). |
| k5 | **Wrong:** a standing column (problem 1). |
| k6 | Leaning forward, fine. |
| k7-k8 | Good: a low, compact dissolve pose. The far-leg prop must go (problem 2). |

After fixes 1-2, k4-k5 should read as a kneel about half the standing height.

The video needs no regeneration. All of the fixes are in the draft or animator stage.

---

## death-h3max-costume-s101: REJECT

- From f15-35 the figure sits on the falling pole and rides it like a broom, with both feet off the ground (f17-31).
- No regeneration is needed: s202 covers the cloth reference, and the pose comes from the mannequin.

## death-h3max-costume-s202: ACCEPT (secondary reference only: cloak, pole, f1-88)

Use it for:
- the pole falling from the hand and settling flat (f13-27);
- the cloak hem pooling as the figure lowers (f27-47);
- the cloak spreading over the back on the collapse (f87-95).

Do not use it for:
- **The pose.** The figure crouches on its feet, not its knees (f27-85), which contradicts the mannequin kneel.
- **The scarf.** It streams horizontally the whole clip (f13-85), as if in wind, then springs upward (f91-97). That is not gravity; `stepSecondary` owns the scarf.
- **The head from f97 on.** The mask turns toward camera from about f97 to f123. That is inherited from the pinned end still `stills/costume-collapse-0.png`, which already shows the mask frontal; s101 and s202 share the same tail for that reason. If the costume reference is ever rerolled, regenerate that still with the mask in strict profile first. Another video seed will not fix it.
