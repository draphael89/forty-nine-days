# CRITIQUE: player hurt (struck from the front, recoil, recover)

Critic: motion critic (R2c), cold review. Looked at:
- `flux3max-kf-mq-s101/sheet.png`, `crops-1-24.png`, `crops-60-71.png` and `overlay3-crop.png`;
- every-frame `keypoints3.json` (bone lengths, hip, neck and head per frame);
- `hurt.draft.json`, `hurt.draft.strip-shifted-4x.png` and `hurt.draft.strip-albedo-4x.png`, next to `../skill_cast/skill_cast.strip-shifted-4x.png`;
- `stills/mannequin-recoil-0.png` and its meta (prompt);
- both H3 costume sheets;
- `src/engine/anim/rig.js` `poseFromJSON` and `src/engine/anim/hero.js` (rig lengths).

Target (DESIGN_LOCK `player.animations.hurt`): 2 frames, ticks [3, 8], with player hitstop 8, input lock 14 f, knockback [140, 120] px/s and i-frames 54 f. With only 2 keys, the clip is its pose, so the silhouette of k0 decides it.

| clip id | verdict |
|---|---|
| hurt-flux3max-kf-mq-s101 | **REJECT** (regenerate the recoil still, then one FLUX reroll). The timing is good. The pose is wrong. |
| hurt-h3max-costume-s101 | **REJECT**, no regeneration needed |
| hurt-h3max-costume-r2-s202 | **REJECT**, no regeneration needed (the producer had it as WEAK secondary) |

---

## hurt-flux3max-kf-mq-s101: REJECT

### What the video does (good)

- **f1-3:** ready. **f4:** first reaction (the arms start forward and motion-blur). **f5-9:** peak recoil, held. **f10-12:** the arms drop. **f13:** back to ready.
- Take 2 at f63-71 is the same shape (f66 keypoints match f7 to within a few px). An unpinned third hit happens at f107-113.
- The camera is static, the profile holds, and the extraction is clean:
  - the hip is fixed at (637, 230) in every frame;
  - `toe_n` x stays at 710-728 and `toe_f` x at 612-620, so the feet are planted and nothing skates;
  - bone lengths are stable (near thigh 118-127, torso 190-193);
  - the overlay puts every joint on its limb in both keys.
- **Timing:** a 1-frame snap (f4→f5) and about 8 frames (0.33 s) to recover is correct hurt timing. The draft keys f7 → f11 at [3, 8] = 11 ticks, sum checked, are a sensible pick.

### Why REJECT

1. **The recoil reads as a reach or a cast, not a recoil.**
   - At the peak (f7, k0), both arms are thrown forward and up toward the attacker (`shoulder_n` -73°, `shoulder_f` -89°).
   - The torso leans back only about 8°:
     - the neck is 25 px behind the hip on a 190 px torso;
     - the head is 41 px behind the hip;
     - `spine` is -7.65.
   - The hip does not move at all.
   - In the 4x rig strip, the body is a near-vertical block with one arm out level at shoulder height. That silhouette is almost the same as `skill_cast` strip poses 4-5 (arm out level, body upright).
   - k0 is the key the player sees for 11 frames (3 ticks of flash plus 8 of hitstop). If it says "casting at you", it fails the silhouette rule (animation-motion.md §1.2: hurt must be named from the silhouette alone).
   - This is the same failure the preta-hurt critique found (`../preta-hurt/CRITIQUE.md`).
2. **The cause is the still's prompt, not the video model.** `stills/mannequin-recoil.meta.json` asks for "both arms are flung forward and up". The still also under-delivers the "torso leans backwards about 20 degrees" (it shows about 8°). FLUX reproduced the still faithfully.
3. **k0 and k1 barely differ.**
   - `spine` is -7.65 → -6.15, the hips are -36 → -30 and `shoulder_n` is -73 → -48.
   - f11 is still near the peak, so the 8-tick k1 shows no recovery.
4. **k1 drops `shoulder_f` and `elbow_f`.**
   - `poseFromJSON` fills missing joints with 0, which is the rest angle. The far arm therefore snaps from -89° (forward) to hanging in one tick at the k0→k1 step, while the near arm stays forward.
   - That 90° pop happens exactly when hitstop ends.
5. **There is no head data.** BONES has no neck or head, so the head-throw, which is the strongest hurt cue, is absent from the draft. That alone could be keyed by hand, but together with points 1 and 3 nothing usable is left from the reference except the timing.

### Regenerate exactly this

1. **One new still,** `mannequin-recoil`, via `google/nano-banana-2.1/edit` from `stills/mannequin-ready-0.png`.
   - Use the same constraints block as before: same scale, same x, soles on the same rows (682-686), strict profile, flat colours.
   - Change the pose sentence to:
     > struck hard in the chest from the front: the torso is knocked back about 20-25 degrees behind vertical, head snapped back with the chin up, the hips pushed slightly back (away from the blow), both arms trailing backward and down from the shoulders with the elbows bent and the hands behind the hips, as if yanked by the torso, not reaching; knees bent; both feet flat and planted.
   - Gate it before video: the figure height is at most ready + 3%, the hands are behind the shoulder x, and the spine is at least 18° behind vertical in pose3.
   - About $0.06.
2. **One FLUX 3 Max keyframes-to-video reroll** with the same settings and pins (R@0 H@5 R@30 R@60 H@65 R@90 R@120), seed 101, 720p, 5 s, audio off. About $0.55.
3. **Rebuild the draft:**
   - k0 = recoil peak (about f7), 3 ticks;
   - k1 = the first frame where the arms are dropping and the torso is upright again (about f11-12), 8 ticks;
   - key all four arm joints in both keys, with no `dropped`;
   - key the head and neck by hand: head about -20° on k0 and about -8° on k1.

### Interim (if there is no budget for the reroll), as hand edits on `hurt.draft.json`

- **k0:**
  - `spine` about -22, head about -20;
  - `shoulder_n` and `shoulder_f` about +40 to +60 (trailing back), `elbow_n` and `elbow_f` about -50;
  - root x about -1 px (away from the hit);
  - keep the legs.
- **k1:**
  - `spine` about -8;
  - arms halfway back to hanging (about +15);
  - add `shoulder_f` and `elbow_f` explicitly so the far arm does not pop to rest.
- Let the `applyLayers` hurt recoil spring do the rest.

---

## hurt-h3max-costume-s101: REJECT

- With start = end = costume-ready, the clip is near-static over all 121 frames: the weight shifts slightly and the scarf drifts (sheet, every row).
- It has no recoil, so there is nothing to extract.
- No regeneration is needed: the mannequin route covers pose and timing, and the scarf is a verlet chain (`stepSecondary`) at runtime.

## hurt-h3max-costume-r2-s202: REJECT (not WEAK)

- f1-36 hold still.
- f37-45 is a jump: both feet leave the ground, the arms reach up and forward to the end still's raised hands, and the figure stays airborne to f56.
- The cloak and scarf whip comes from a leap, not from a blow to the chest. Its timing (cloth lagging a body that rises) is the wrong reference for a planted recoil.
- The leap is inherited from `stills/costume-recoil-0.png` (the same flaw INDEX.md notes on S4b). Another video seed would reproduce it.
- No regeneration is needed: the scarf and cloak are simulated at runtime.
