# plunge — motion critique (R2c, cold review)

**Verdict: FIX-IN-ANIMATION.**

The reference gives usable hang, impact squash and stand-up poses, plus excellent secondary-motion timing from the H3 costume clip. The draft has four problems:
- a reversed knee on the impact key;
- a fall pose that does not read as a plunge;
- a recovery that leaves the pole planted in the ground;
- an impact hold that doubles with hitstop.

All four can be fixed by hand from this video plus S4b pose 10, so this is not a REJECT.

Reviewed:
- `flux3max-kf-mq-s101/crops-1-60.png`, `crops-61-121.png` and `pose3-crop.png`
- `h3max-costume-s101/crops-44-66.png`
- `plunge.draft.json`
- `plunge.rig-mannequin-keys.png` and `plunge.strip-albedo-4x.png`
- S4b pose 10 (plunge)

I also ran a full-clip keypoint scan (`out/motion/critic/scan.py`). Frame numbers are video frames (24 fps). The FLUX take has many duplicated frame pairs (f6=7, f10-14, f19=20, f21=22): the keypoints are identical, so its real pose rate is lower than 24.

## What the video gives
- **Hang (f1-18).** A held tuck. Both hands grip the vertical rod at head height, and the knees are up. As anticipation it reads more as clinging to a pole than winding up a strike.
- **Drop (f19-22).** Only two unique poses:
  - f19-20 is a straight-legged hang below the hands;
  - f21-22 is touchdown with the legs nearly straight and the rod tip on the ground.

  The drop is fast, which fits `plunge.speed` 600.
- **Impact squash (f23-42).** A deep squat that holds. It is good contact and good weight.
- **Recovery (f43-56).** The figure stands up and **lets go of the rod**: from f45 the rod leans free while the arms hang (f47-54).
- **H3 costume clip.** Profile, mask and pole are all rigid and on model.
  - The scarf and cloak float up through the hang and drop (f44-52).
  - At contact (f53-55) they whip down with a small dust puff and a contact shadow.
  - They settle over f55-66, about 11 frames or 27 ticks.

  This is the best follow-through reference in R2c.

## Extraction errors that reached the draft
1. **The impact key has a reversed far knee.**
   - The draft `plunge_impact_0` comes from f23: `hip_f -57.15, knee_f -93.56`. The far shin measures 3.2 rig px.
   - In the rig (`f_0011`) the far leg sticks forward at hip height.
   - f26 and f30 are the same held squat with both knees forward (`knee_f` +101/+110).

   **Fix:** re-key the impact from **f26**. Reversed far knees also appear on f38-42, f59-60 and f110-119, so don't mine those.
2. **The recover key (f46) has a broken far elbow.** The far forearm measures 0.8, so `elbow_f -22` is noise. Its weapon angle (`weapon 12.08`, 68.7° world) is the rod falling over after release, not a held pole.
3. **The fall key (f20) has a bad far forearm.** It measures 0.8. f21-22 have a near upper arm of 0.5, so a key there would be worse.
4. **pose3 fails on f56.** The skeleton is upside down: the hip at the feet and the shoulder at knee height. The draft already avoids it.

## What must be authored (not in the video)
- **Fall pose.**
  - `plunge_fall_0` has the legs straight down (`hip_n -1, knee_n 4`) and the arms up on the rod. At 32 px (`strip-albedo-4x` frame 2) it reads as **standing upright**, not diving.
  - S4b pose 10 has the knees drawn up, the body compact, one hand on the pole and the **tip leading below the feet**.
  - Build the fall from the hang key: keep the tucked legs (hip about -55, knee about 90), drop the weapon hand to hip height, and point the pole straight down so the cap sits 4-6 px below the boots.
  - The fall is a 4-tick loop of **one** pose, so it is static. Add a second pose (a 1 px root shake, or the knees 10° tighter) or a `smear: true` streak, and let the scarf and cloak go up as the H3 clip shows.
- **Recovery with the pole.** The second cycle has a better recovery reference than f46.
  - Its drop runs f88-90, then touchdown at f91-92 and a squat from f93 to f112.
  - Over f113-116 it stands up **with the near hand still on an upright rod**. f115-116 are a clean standing pose holding the pole.
  - These frames come after the jump cut and are not used by the draft.

  Re-key `plunge_recover_0` from about f114 (mid-rise, rod in hand). f114 far shin measures 2.1, so check that knee, or take the legs from f46. The game keeps the weapon. Recovery has to wrench the pole out of the ground: hand at the knee, pull up, pole back to vertical at idle. Do not use the video's let-go. Hold the impact squash for the first 3-4 recovery ticks, then rise. Root -13.85 at f46 is about right for the mid pose.
- **Feet.** Ankles are never keyed, so in the squat the soles point toe-down by about 35°. Add an `ik` foot-plant window over impact and recover.

## Timing against the game
DESIGN_LOCK gives `plunge` [6, loop 4, hold, 14], with `hover_f` 6 and `landing_recovery_f` 14. The draft has 6 | 4 | **8** | 14.

**Doubled hold:** the clip fires a `hitstop` 8 event at tick 10 **and** holds the impact pose for 8 ticks. Per ARCHITECTURE, hitstop goes through `loop.hitstop`, which runs `game.frozen()` in place of `update()`, so the clip clock stops too. The squash would therefore hold for about 16 ticks, then the 14-tick recovery: about 0.5 s locked on the ground.

The research table says "1+hold", and DESIGN_LOCK says "hold", meaning the hitstop *is* the hold.

**Fix:**
- Make the impact frame 1-2 ticks.
- Remove the `hitstop` event from the clip and let combat fire it. `hitstop_f.heavy_or_plunge` 8 applies when the plunge connects, not on every landing.
- Keep the `land_heavy` event at the impact tick.

## Readability at 32 px (`plunge.strip-albedo-4x.png`)
- **Hang:** reads as a cowering ball with the hands at the face. It needs the pole painted, because render-clip draws no weapon, so this is unconfirmed. Raise the pole hand above the head so the hang reads as a wind-up.
- **Fall:** reads as standing (see above).
- **Impact:** reads as a squat, apart from the reversed knee.
- **Recover:** reads as a half-stand.

Only the impact reads correctly today.

## Keep
- The hang angles (f10).
- The impact squash from f26 and its root, about -9.8 (a 4.7 px squash).
- The recover body angles from f46, apart from the far arm and the weapon.
- The H3 clip's cloak and scarf timing: float through the drop, whip down at contact, settle in about 27 ticks. Wire it into the cloak and scarf springs.
