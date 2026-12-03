# Reference: Super Smash Bros. Ultimate, meteor smashes (measured 2026-12-02)

- Source: https://www.youtube.com/watch?v=BKWPN0Tn3yY, "Meteor Smash with all characters Part 1 (Smash Ultimate)".
- Downloaded: a 360p scout (14 MB) and three 1080p60 video-only segments (format 299, 45 MB): seg-a 0:00-0:20, seg-b 1:53-2:13, seg-c 0:54-1:08. Source time = start + (index-1)/60, aligned to the scout within 1/30 s.
- 60 fps check: 3240 frame pairs, **0 %** duplicates (minimum diff 0.32), and the in-game timer changes on every frame. This is real 60 fps.
- Indices are 1-based within each segment, and pixels are at 1080p. "Height" means the attacker's visible height in the same frame, because nobody is standing.

## 1. Hit lag (both characters held)

| inst | source | frames | held | how | conf. |
|---|---|---|---|---|---|
| S1 Mario fair on Bowser | 0:06.5 | a393 (slash) to a404; Bowser moves at a405 | 12 | by eye; camera zooms in during the hold | medium |
| S2 Dr. Mario on Ganondorf | 1:57.5 | b272 (slash; white flash from 273) to b286; Ganondorf below at b287 | 15 | by eye; camera drifts | medium |
| S3 Pichu on Pac-Man | 2:08.3 | b917 to b938; Pac-Man below at b939 | 22 | by eye; whole screen dims b917-927 | medium |
| S4 Luigi on Yoshi | 1:03.6 | c579 to c595; Yoshi below at c596 | 17 | by eye; camera pans | medium |

The instances disagree: 12 to 22 frames. S1 (camera zoom) and S3 (screen dim) carry finishing-blow effects, so their holds are probably inflated and should not be averaged with S2 and S4.

What moves during the hold:
- **Victim:** flashes white on alternate frames (S1: a394, 395, 397, 399, 401, 403). It also switches to its hurt pose mid-hold (Bowser at a396-398).
- **Attacker:** holds its attack pose by eye.
- **Screen shake (S4):** colour-mask centroids of the P1/P2 tags show both tags jumping together by up to 24 px per frame (c589-595). Their separation stays at 38-39 px in x and 24-27 px in y.
- **Victim shake in pixels:** not resolvable. The tags do not follow it, and patch tracking failed (match scores under 0.3) because of the zoom, the white flashes and compression.

Strips: `smash-hitlag.png`, `smash-hitlag-2.png`, `smash-shake.png`.

## 2. Launch

| inst | path, screen y per frame (victim or its tag) | px/frame | per attacker height | release to KO blast | conf. |
|---|---|---|---|---|---|
| S1 | Bowser centre about 680 (a404), about 900 (a405), at the screen bottom (a406), off-screen bubble (a407) | about 220 | about 1.2 (Mario 190 px, tucked) | a405 to a413 = 8 | medium |
| S2 | tag 560 (b286), 760, 905, 1045 (b289) | 200, 145, 140 | 0.9, 0.6, 0.6 (Dr. Mario 225 px) | b287 to b295 = 8 | medium |
| S3 | tag 470 (b938), 790, 1020, off-screen (b941) | 320, 230 | 2.7, 1.9 (Pichu about 120 px, rough) | b939 to b951 = 12 | low-medium |
| S4 | tag 437 (c595), 672, 892, off-screen (c598) | 235, 220 | 1.3 (Luigi 175 px) | c596 to c607 = 11 | medium |

Positions are read by eye from a 100 px grid (about ±15 px). Every victim leaves the screen within 2-3 frames, and a bubble marks it after that.

Along the path: a thick pink-white smoke trail that hangs on after the victim has gone, white speed streaks just before the KO (b292-294, b947-950, a410-412), then the KO blast column.

Pose: tumbling, rotated and limbs out. Bowser and Ganondorf are head-down at a405 and b287, and Yoshi is diagonal at c596. Strips: `smash-launch.png`, `smash-ko.png`.

## 3. Floor bounce

Not found. All four meteors end at the blast zone, and the on-stage hits in seg-b launch upward. The rest of the video was scouted only at 2 s spacing, so a floor bounce elsewhere is not ruled out.

## What the numbers miss

- The long hold stays lively. The victim strobes white and snaps into a hurt pose, the screen shakes and the timer runs, while the attacker holds still.
- Finishing meteors add a zoom-in (S1) or a full-screen dim (S3).
- Release is abrupt: 0 px of travel for 12+ frames, then about one body height per frame. The victim is off-screen in 2-3 frames.
- Once the body is gone, the hanging smoke column does the downward selling, then streaks, then the blast.
- Victims fly rotated or inverted, never upright.
