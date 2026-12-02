# wall_jump (+ wall_slide) — motion critique (R2c, cold review)

**Verdict: FIX-IN-ANIMATION.** The kick-off in the reference is strong and usable. The two draft keys need far-arm fixes. The wall_slide loop is effectively a static hold and has to be authored. Do not regenerate. The s202 reroll adds nothing that s101 lacks.

Reviewed:
- s101: `crops-1-60.png`, `crops-61-121.png`, `pose3-crop.png`
- raw frames f4, f20, f25 and f28 (`out/motion/critic/wall-raw.png`), with the wall visible
- s202: `crops-1-60.png` and `crops-61-121.png`
- `wall_jump.draft.json`, including the `wall_slide` subclip
- `wall_jump.rig-mannequin-keys.png` and `wall_jump.strip-albedo-4x.png`

I also ran a full-clip keypoint scan (`out/motion/critic/scan.py`). Frame numbers are video frames (24 fps).

## What the video gives (good)
- **Cling (f1-15).** The figure has its back to the wall and faces out, like Hollow Knight's cling. The near (red) foot is flat on the wall, the far (cyan) hand is on the wall, and the far knee is drawn up. The contact points read correctly.
- **Anticipation (f16-24).** The body coils lower and the arms gather in to the chest.
- **Contact and push (f25-27).** The near leg drives off the wall.
- **Launch (f28-33).** The body is a full diagonal stretch: both arms reach up and away, and the legs trail toward the wall. This is the best frame of the three clips.
- **Follow-through (f34-45).** The arms open, the legs cycle and the arc turns over.
- **Camera.** The wall edge stays fixed at x 354 for f1-77. The pan only starts at f78-81, after every key used.

## Extraction errors
1. **The far elbow is misplaced on every slide frame and on the launch key.**
   - On the slide (f1-22) the far upper arm measures 9.8-11.4 rig px and the forearm 1.0-2.9. The cyan arm is straight to the wall, and pose3 puts elbow_f almost at the hand.
   - The draft `wall_slide_0/1` then sets `elbow_f +51.9`, which bends the forearm about 50° down and **lifts the hand off the wall**.
   - The same fault hits `wall_jump_1` (f28): upper arm 11.2, forearm 2.5, `elbow_f -18.98`. In the rig the far arm sticks up behind the head as a cyan fin (`f_0004`).

   **Fix:** slide `elbow_f` 0 to +10, a straight arm. Launch `elbow_f` about -5, with the far arm parallel to the near arm as in the video f28.
2. **`wall_jump_0` (f25), the kick key.** The near forearm is fine at f25 but measures 8.2-9.4 on f23-24. The far forearm is 2.9 at f25. The f25 angles are plausible. The rig render (`f_0001`) reads as a forward lunge with the torso pitched 39°, not as a kick off a wall behind.

   **Fix:** extend the near leg further (hip_n about 45, knee_n about 15). The video f26 has knee_n 11, with the leg almost straight on the push. Tilt the spine back to about 25° so the push comes from the wall side.
3. **Unused frames (outside the keys, for reference).**
   - Reversed far knee on f34 (-44).
   - Leg swaps and stretched bones on f77-105, in the unpinned tail after the camera pan.
   - Do not mine f74 or later.

## wall_slide loop
- `wall_slide_0` (f4) and `wall_slide_1` (f12) differ by 0-5° on every joint. The video slide barely moves between pins.
- The rig quantises arms and spine to 16 or 64 steps (22.5° and 5.6°) and legs to 32 (11.25°). **Both frames will rasterise to the same pixels**, so the 2-frame loop at [6,6] is a static hold.

**Fix:** author the alternation. Pick one:
- a 1 px root bob, plus the near knee flexing by about 12° (one leg step);
- the far hand sliding 1 px along the wall.

Scarf, cloak and `dust` every 6 ticks already carry the slide, so the body only needs a small cycle.

Keep the contact reading: near sole and far palm on the wall.
- The rig root is a pivot, not a wall contact. The game must offset the actor so that the near toe and the far hand land on the wall collider's x.
- A foot/hand `ik` window pinned to the wall plane is the clean way to do this.

## Timing against the game
- `wall_jump` [3,4] = 7 ticks matches `player.animations`.
- `wall_jump.lock_f` is 9, so the clip ends 2 ticks before input unlocks. That is fine, because it hands off to `jump_rise`.
- The `wall_kick` event at tick 0 is correct.

**Handoff pop.** `wall_jump_1` has both arms overhead (`shoulder_n -145`, `shoulder_f -161`). `jump_rise_0` has the far arm back (`shoulder_f +47.6`), which is a swing of about 150° in one tick. Blend over 2-3 ticks, or give `jump_rise` a wall variant that keeps both arms forward.

The coil (f16-24) is correctly left out of the clip: a wall jump must fire on the press. If it is wanted at all, use it as the last frame of `wall_slide` while jump is buffered.

## Readability at 32 px (`wall_jump.strip-albedo-4x.png`)
- **Launch:** reads strongly as a long diagonal.
- **Kick:** reads as a crumpled forward lean (see error 2).
- **Slide:** not rendered by render-clip, since it is a subclip only. Render it once the elbow is fixed, to confirm the hand reaches the wall.

## The pole
The mannequin had no pole. In `wall_jump_1` the near arm is overhead, so the pole on `hand_n` points straight up through the launch, which is acceptable for one frame. For the slide, keep the pole hand (near hand) low and off the wall. The draft has the near hand at the chest (`shoulder_n -61, elbow_n -66`), which is fine.

## s202 reroll
- The kick-off (f19-30) matches s101 almost frame for frame.
- The far leg turns red over f38-48, a colour morph.
- It adds an unpinned extra hop over f79-95.

It confirms that s101's kick is repeatable, but don't take any keys from it.
