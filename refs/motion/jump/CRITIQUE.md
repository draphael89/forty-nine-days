# jump — motion critique (R2c, cold review)

**Verdict: FIX-IN-ANIMATION.** The video is a good reference. The draft carries two extraction errors into keys, and its linear timeline does not match the jump physics. Do not regenerate.

Reviewed:
- `flux3max-kf-mq-s101/crops-1-60.png` and `crops-61-121.png`
- `pose3-crop.png`
- `jump.draft.json`
- `jump.rig-mannequin-keys.png` and `jump.strip-albedo-4x.png`
- S4b poses 3-5 (rise, apex, fall)

I also ran a full-clip keypoint scan (`out/motion/critic/scan.py`, `kpstat.py`): knee-bend sign and bone length against the rig, for all 121 frames.

Frame numbers are video frames (24 fps), shown as `fNN`. Rig frames are written as the render's `f_00NN`.

## What the video gives (good)
- **Anticipation.** A deep crouch holds over f5-14. The model adds a push-off over f15-17, where the knees extend and the arms swing forward. Then comes the takeoff stretch at f18-22: arms overhead, legs straight and trailing.
- **Apex.** A clean knees-to-chest tuck over f26-34, with the arms swept back. This reads well.
- **Fall.** "Legs reaching" over f38-45: the near leg is forward and down, the far leg is back, and the arms are flung up. This matches the clip table's note for the fall ("Arms up, legs reaching").
- **Landing (second jump, unpinned tail).** Contact at f114, the far foot reaching. Squash over f115-117, then a recovery crouch over f118-121. The take ends at f121 while still crouched, so it has no real settle pose.
- **Stability.** The camera holds (border drift 1.19). Profile and facing hold. There is no limb morph. Ghosting appears only at f46, which is not a key.

## Extraction errors that reached the draft
1. **The far knee bends backward through the whole tuck.** knee_f is between -79 and -103 on f27-34 and again on f98-105. The far shin collapses to 0.6-2.3 rig px against 7, because the blue shin is hidden behind the red thigh and pose3 drops knee_f and ankle_f onto the near knee. The draft keys:
   - `jump_apex_0` (f27): `hip_f -65.09, knee_f -89.35`
   - `jump_apex_1` (f31): `hip_f -72.68, knee_f -79.28`

   In the rig render (`f_0012`, `f_0016`) the far leg points straight **up** beside the chest. This is the most visible defect in the draft.

   **Fix:** copy the near leg with a small offset, for example `hip_f ≈ hip_n + 6`, `knee_f ≈ knee_n - 8`, which gives about -66/+95 and -70/+91. The video shows both legs tucked together.
2. **`land_2` (f121) has no far-limb rotations at all.** pose3 flagged f121 `arm-f-hidden, leg-f-hidden`, so the far leg falls back to rest, straight down. Root -15.5 then plants the straight far leg. FK of the near leg (hip -39.5, knee 70.5) puts ankle_n at -4.1, so **the near foot floats 2.6 px** on the settle frame (`f_0037`). The settle pose also stands taller than rest (-15.5 against -14.5), so it pops into idle.

   **Fix:** key f119 or f120 instead, or author the settle by hand: both knees about 35-40, root about -13.5.
3. **The far elbow on `land_1` (f118) is wrong.** The far upper arm measures 8.8 and the forearm 1.9, so elbow_f (-35) is noise. The far shin is also 2.1 here. Re-key from f117, or author it.
4. **The far knee on `jump_rise_0` (f19) is placed high.** The far thigh measures 3.5 and the shin 8.5. The legs are nearly straight, so the angle error is small (knee_f 25 against about 10 for the near leg). Smooth it toward the near leg.

## Planted feet (grounded keys)
The ankle is never keyed, so each foot keeps its rest angle against the shin. In bent-knee keys the sole tips toe-down by 30-35° instead of lying flat.

FK check (rig bone lengths 7/7, root as drafted):

| key | root | near ankle y | far ankle y | result |
|---|---|---|---|---|
| jump_takeoff_0 | -12.51 | -1.5 | -2.8 | far foot floats 1.3 px; the video f12 has both feet planted |
| land_0 | -13.18 | -1.8 | -1.5 | ok |
| land_1 | -14.44 | -3.3 | -1.5 | near foot floats 1.8 px |
| land_2 | -15.50 | -4.1 | -1.5 | near foot floats 2.6 px (see item 2) |

**Fix:** give takeoff and the three land frames a clip `ik: { foot_n, foot_f }` window that pins both soles flat at y = 0. clips.js supports this. Then lower the takeoff root by about 1-2 px: the video crouch (f12) is much deeper than the rig's 2 px dip, and the producer flags this too.

## Timing against the game (important)
The claim that "39 ticks matches the locked landing at f39" is a coincidence. From DESIGN_LOCK (`jump_v0` 390, `gravity_rise` 1070, `gravity_fall` 1700):
- vy passes -60 at about tick 18.5;
- the apex is at about tick 22;
- vy passes +60 at about tick 24;
- touchdown is at about tick 39.

The linear draft puts rise at 3-11, apex at 11-19, fall at 19-29 and **land at 29**. Played straight through, it lands 10 ticks before the body does.

**Use only the vy-gated `subclips`, driven by the player state machine** (rise while vy < -60, apex while |vy| < 60, fall while vy > 60, land on contact). That is how the clip table is written anyway. Mark the top-level linear clip preview-only, or drop its `land` event, so nothing listens to a tick-29 land.

The physics apex window is only about 5.5 ticks against the clip's 8, so the apex must be cancellable into the fall.

## Readability at 32 px (`jump.strip-albedo-4x.png`)
- **Rise:** reads as a vertical stretch.
- **Fall:** reads best, a clear X.
- **Takeoff:** reads as a hunched lump. The deeper crouch above will help.
- **Apex:** reads as a blob, even before the knee fix. Push the tuck further, with knees higher and the head down, as in S4b pose 4.

## The pole (not in the reference)
The mannequin carried no pole, but the rig socket sits on `hand_n`. `jump_rise_0/1` put `shoulder_n` at -124 and -119 (the near arm straight overhead), and `jump_fall` does too. With the pole parented to that hand, it will spin overhead during every jump.

S4b poses 3-5 keep the pole near vertical in the near hand at chest height. **Fix:** damp the near arm in rise and fall (shoulder_n about -40 to -60, the elbow bent) and keep the overhead fling on the far arm only.

## Kept as is
- Rise, fall and land_0 angles.
- The phase structure and tick counts (3 | 4,4 | 4,4 | 5,5 | 4,3,3), which match `player.animations`.
- Taking the land keys from the second landing (f116-121) instead of the pinned first landing. That was the right call.
