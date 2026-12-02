# CRITIQUE: preta-hurt (needle-neck hit reaction)

**Verdict: REJECT and regenerate.** The timing in the video is right: a 1-frame snap and about 6 frames of recovery. The pose it snaps to is wrong for this enemy, and the frame is about 25% oversized. With only 2 keys, the clip is its pose. Patching both keys by hand would leave almost nothing from the reference, and the same bad still also feeds `preta-death` k0/k1. Regenerating the still fixes both clips.

Critic: motion critic (R2c). Looked at: `sheet.png`, `crops-9-32.png`, `overlay-crop.png`, `metrics.json`, `keypoints.json`, `preta-hurt.draft.json`, render strips, the source still `../preta/stills/mannequin-hurt-0.png`, and a game-scale silhouette of k0/k1 next to the lunge keys.

## What the video does

- **f1–11:** idle. **f11→f12:** a one-frame snap to the recoil. f12 = f13 (pixel-identical, the video is on twos here).
- **f12–16:** hold. **f17–21:** the arms drop and the body sinks back down. **f22:** idle.
- The same reaction repeats at f67 (pinned) and f109 (unpinned).
- The feet stay planted (toe at 318, 660 throughout), the camera is static (drift 0.81), and the profile holds.
- **Timing verdict:** a snap on 1 frame, then about 8 frames (0.33 s) to recover, is correct hurt timing and matches the draft's [3, 11] = 14 ticks (enemy hitstun 14 f, gameplay-feel.md).

## Why REJECT

1. **The recoil pose reads as a grab, not a recoil.**
   - At f12–16 the torso straightens and the head lifts, which is good. But both arms are thrown forward to shoulder height with the fingers spread toward the attacker (k0 `shoulder_n` −56°, `shoulder_f` −74°).
   - In the 32 px silhouette (k0) this is a "zombie reach" toward the player: the arms are the biggest change in the shape, and they point at the hitter.
   - A hurt frame must read as the hit pushing the enemy away. Right now the shape says "lunges at you", on an enemy whose whole kit is lunging at you. The player will misread hurt as a second attack.
   - The costume hurt still (`costume-hurt-0.png`) has the same problem, so the issue is in the edit prompt, not the video model.
2. **The still is oversized, so the size pops.**
   - Figure height goes 448 → 560 video px from f11 to f12 (+25%). The head top rises 50 px (215 → 165), and the near thigh measures 107 against 83 at idle.
   - The angle retarget absorbs most of the scale, but not all of it. The head rises about 3 rig px in a single tick, and the extracted bone directions are measured on a differently proportioned body.
3. **There is no exit key.** k1 (f19) still has the arms forward (`shoulder_n` −44° against idle +11°). When hitstun ends the clip hands off to idle, and both arms jump about 55° in one tick. Take k1 from f21, or add k2 from f21 or f22.

## Regenerate exactly this

- **One new still,** `mannequin-hurt` via `nano-banana-2.1/edit` from `mannequin-idle-0.png`, size-locked.
  - Constraints: same canvas, same scale, the feet on the same ground pixels, the belly the same size. Check height ≤ idle + 3% before using it.
  - Pose: the torso is knocked **back** (away from the facing direction, spine about 10° behind vertical) and the head snaps back and up on a short neck. The arms trail **backward and up**, elbows bent, hands at or behind the shoulders, as if yanked by the torso, not reaching. The knees flex slightly deeper and the feet stay planted.
  - About $0.06.
- **One FLUX 3 Max keyframes-to-video reroll,** with the same route and pins (I@0 I@6 H@10 I@34 I@60 H@64 I@88), seed 101, 720p, 5 s. About $0.55.
- **Then rebuild both clips' drafts** from the new video:
  - this clip, with keys f12 (3 ticks) and f19 (11 ticks), plus an f21 exit check;
  - `preta-death` k0 and k1, which reuse this still (see that critique).

## If no budget for the reroll (interim)

Hand-edit the draft. Set the k0 arms to trail back (`shoulder_n` and `shoulder_f` about +40 to +60°, elbows bent about −60°). Set the k1 arms halfway back to hanging (about +15°). Keep the k0 spine and head. Drop the k0 root by about 3 px to cancel the scale drift. The extraction on these 2 keys is otherwise sound: the overlay shows elbows and hands on the limbs in both. The far leg has the same one-bone-down shift as in idle (shin 21–28 px); copy it from the corrected idle.
