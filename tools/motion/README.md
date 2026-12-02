# tools/motion (R3 ART, R4 TOOLS)

Reads a generated reference video of a colour-coded mannequin and gives numbers an animator can key from:
joint angles per key, root offsets, contacts, a loop window, and a list of what could NOT be measured.
Video pixels never reach the game. Nothing here calls fal (`tools/fal.mjs` does).

Run everything through the isolated wrapper, from `samsara/`:

```sh
M="tools/py tools/motion/motion.py"
$M probe   refs/video/run/x-0.mp4
$M extract refs/video/run/x-0.mp4 --out out/motion/x/frames
$M sheet   out/motion/x/frames --out out/motion/x/sheet.png --cols 12 --every 2          # LOOK at it
$M segment out/motion/x/frames --out out/motion/x/masks --classes mannequin              # or preta | pole
$M loop    out/motion/x/masks --min 8 --max 40 --out out/motion/x/loop.json
$M analyze out/motion/x/masks --frames out/motion/x/frames --out out/motion/x/metrics.json
$M pose    out/motion/x/masks --out out/motion/x/keypoints.json
$M qa      out/motion/x/keypoints.json --out out/motion/x/qa.json
$M overlay out/motion/x/frames out/motion/x/keypoints.json --frames 1,12,23 --crop --out out/motion/x/overlay.png   # LOOK
node tools/motion/render-clip.mjs --rig-json out/motion/x/rig.json
$M retarget out/motion/x/keypoints.json --rig out/motion/x/rig.json --clip-id player.run --out out/motion/x/clip.json \
   --window 23,43 --keys 10 --cycle --ticks 20 --speed 140 --events contacts            # a cycle
$M retarget out/motion/x/keypoints.json --rig out/motion/x/rig.json --clip-id player.death --out out/motion/x/death.json \
   --frames 14,36,42,50 --key-ticks 4,4,6,8 --stand 1,6 --root fk                       # a one-shot, keys chosen by eye
node tools/motion/render-clip.mjs --clip out/motion/x/clip.json --out out/motion/x/render   # the clip on the game's rig
```

`tools/py tools/motion/regress.py` reruns the chain on the R2c videos and compares with what the R2c critics
measured (about 20 minutes; needs the gitignored `refs/video` or `refs/motion/*/frames`).
`tools/py tools/motion/synth.py --scene run|stand|belly|kneel --out DIR` draws a mannequin clip with known joints
(the fixtures of `tools/checks/tools.mjs`).

## What R4 folded in, and the fault each part answers

The R2c agents worked round these with one-off scripts in `out/motion/` (bakeoff/canon.py, bakeoff/pose2.py,
bakeoff/analyze.py, r2c/pose3.py, hd/pose3.py, hd/draft.py, preta/canon7.py, preta/pose_preta.py). Those scripts
are now unnecessary. The faults are listed in `refs/motion/BAKEOFF.md` and every `refs/motion/*/CRITIQUE.md`.

| Fault the critics found | Now |
|---|---|
| Raw frames: anti-aliased red / blue limb edges blended with the grey background were classed as orange / sky blue, and `pose` took a stray pixel as the hand | `segment --classes` snaps every pixel to its nearest of {background, classes} in OKLab at full size, and opens each class by `--open` px (default width / 640), before the masks are cut. `canon` writes the same thing as flat frames to look at. `--raw` is the old behaviour |
| Shaded joint balls (wrist, elbow) snapped to the leg colour and cut the arm in three (preta-idle k2 / k3: upper arm 29 px against 146) | an island of one class inside another, whose colour is nearly as close to the class around it, goes to that class (`--no-islands` turns it off); `pose` also bridges seams up to 4 work px inside one limb |
| Knees and elbows from fixed rig-profile lengths missed the mask (generated mannequins have a big head and short legs) | `pose` (method `shape`, the default) reads joints from the mask: a geodesic centreline per limb, the corner by a two-segment fit, and for a tightly folded limb the mask point farthest from the root-to-end chord. Limb lengths are calibrated on the clip's own near limbs (75th percentile, per-frame scale from head size); the knee, ankle and elbow fractions come from the frames that bend clearly. `--method profile` is the R3 method |
| Standing, overlapped legs: the far knee landed a third of the way down (far thigh 62 px, shin 161 px against 113 / 108) | a far leg seen as a sliver is read from its TIP back with the calibrated lengths, not from the top of the sliver |
| Far leg "shifted one bone down" under a belly or behind the near leg (hip at the true knee, knee at the ankle: far shin 21–28 px against 110–118) | the same tip-anchored reading; the thigh then runs from the shared hip (confidence 0.8) |
| Hidden limbs produced joints anyway: 1–9 px bones, reversed far knees (−79° to −103° in the jump tuck), elbows on the shoulder, a far arm "on nothing" | a limb with less than a shin and a foot showing (legs) or under 30 % of its length (arms) gets NO joint and a flag (`leg-f-occluded`, `arm-f-occluded`, `hand-f-hidden`, …). The third keypoint slot is a confidence: 1 measured, 0.8 measured from the tip |
| Unflagged bad bones reached drafts | `pose` flags `degenerate:<bone>` (< 40 % of the clip median), `stretched:<bone>` (> 170 %), `reversed:knee_n/f`, `scale-drift`, and lists the joints that depend on them in `bad`. `qa` prints medians, off-median share, far/near and thigh/shin ratios, reversed knees, scale drift and foot slide |
| The loop finder picked the half stride (lag 10 or 12) on two clips | `loop` scores the mean IoU of the four limb classes when class masks exist (near and far legs are different classes, so a half stride scores low). `--mode silhouette` remains for costume clips and sets `half_stride_suspect` when the double lag scores about the same |
| `retarget` left rotations it could not measure at rest, silently (jump `land_2`: the far leg hung straight down; hurt k1: the far arm popped from −89° to hanging for one key) | unmeasured rotations are left out and listed in `source.hand_key` and the report. A joint below a missing link of its limb is left out too. `--fill mirror` copies the near limb (`source.filled_from_near`); `--fill hold` keeps the previous key's value (`source.held_from_previous_key`) |
| No ankle keys: a kneeling shin lay flat with the foot at rest, propping the hip 4–7 px too high | `pose` emits `toe_n/f`; `retarget` keys `ankle_n/f` (ankle → toe) and `neck` (neck → head) |
| Ground and scale from the window median were wrong for one-shots (most frames kneel); root snapped to the lowest row | `--stand a,b` takes ground, scale and the x pivot from standing frames; the ground is the lowest contact row; `--root fk` puts the RIG's contact joint (toe, ankle or knee: whichever touches in the video) on the ground line. `keys_info` reports the contact joint per key |
| Keys had to be chosen by eye, one `retarget` call per key | `--frames 12,19,22 --key-ticks 3,4,4`; `--prefer-clean N` moves a key to a neighbouring frame with fewer flags; `--drop k1:hip_f,knee_f` |
| The figure grows through the death clip (head 20 % larger from f44); the preta's recoil still is 25 % oversized | per-frame `scale`, `scale_drift` in the keypoints file and the retarget report, `scale-drift` flags; bone checks are normalised by it |
| The pole and the preta's neck needed their own scripts; the pole's tip and butt swapped labels when it swung through level (atk3: a 180° weapon flip with no pixel change) | `--classes pole` adds the green rod (`pole_top`, `pole_bot`, read whole when the hands cut it; the ends keep the names they had in the first frame, tracked by direction, so they do not swap). `retarget` does not key `weapon`: which end strikes is the animator's call; `--classes preta` adds the green neck (`nk0..nk4`, `neck` = its base, `neck-short` when it is a stub and only the head angle is signal) |

## Reading a keypoints file

```
{ method, figure_height_px, ground_px, scale_drift: {min, max},
  calibration: { leg_px, arm_px, knee_frac, ankle_frac, elbow_frac, bent_frames, bone_median_px, knee_forward_sign },
  frames: [ { i, kp: { joint: [x, y, confidence] }, flags: [...], bad: [joints not to trust], scale, ground, head_top, limb_px } ] }
```

- `hand_n` / `hand_f` are the fingertips (the end of the arm mask), so the forearm bone includes the hand.
- `hip` is the pelvis (the near leg's own root). `hip_f` is the far leg's own root when that leg is whole,
  else the shared hip.
- `neck` is where the head meets the torso, not a fixed distance up the spine.
- `toe_n/f` sit half a limb width back from the tip of the foot. `ankle_n/f` come from the heel corner where a heel
  shows (a corner that borders another class is an occlusion edge, not a heel); a far foot on the same floor as a whole
  near foot borrows the near foot's toe-to-ankle vector; otherwise the calibrated distance back from the toe.
- Still not solved:
  - two legs crossing in a passing pose: the classes hide each other, so expect `leg-f-partial` or
    `leg-f-occluded` there and hand-key the far leg;
  - a far-leg patch that is not a foot is dropped, not relabelled;
  - a straight limb has no corner to find, so its knee or elbow sits at the calibrated fraction;
  - a tightly tucked near leg (jump tuck, deep squat) is shorter than 75 % of the calibrated length and reads as
    partial (`hip-from-torso`, confidence 0.8);
  - clips rendered from the game's own 32 px rig (`render-clip.mjs --mannequin`) are blocky and their limbs overlap
    heavily: use `pose --method profile` there (mean angle error 20° against 29° for the shape method). The shape
    method is for generated video mannequins (Hunyuan truth: 1.3 % of figure height median against 4.6 %);
  - the per-frame scale is head size against the clip MEDIAN, so on a clip that is mostly "large" frames the
    flag lands on the small ones (death: the standing frames read 0.73, the kneel 1.0). Read `scale` per frame.

## Rules

- LOOK at the sheet and the overlay crops (`--crop`) before keying anything. Orange joints are low confidence.
- A flag is information for the animator, never something to hide. `hand_key` is the to-do list.
- The retarget is a first draft. Limb ratios of a generated mannequin are not the rig's: trust angles, timing
  and contacts, not lengths.
