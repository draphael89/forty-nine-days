# Reference-footage frame counting: method (2026-12-02)

Purpose: put MEASURED numbers from the reference games beside the numbers in
`docs/reviews/round-9/ORACLE.md` (a game-feel review of Forty-Nine Days, a 640x360 pixel-art side-view
action game). The project owner approved downloading short segments of third-party gameplay uploads from
YouTube for private frame analysis. The video files stay in this folder and are never committed or shared.

## Limits (hard)
- Per game: at most ONE low-resolution scout download (360p, first 8 minutes or less, or a named window) and at
  most 80 MB of 60 fps segments in total. Segments of 15 to 45 seconds each.
- Save video only under `~/dev docs/Forty-Nine Days refs/<game>/`. Never inside any git repository.
- Do not download anything except from the YouTube URL(s) named in your brief. Do not install software.
  `yt-dlp`, `ffmpeg`, `ffprobe` and `python3` with PIL and numpy are installed.
- Do not modify any file in the repo except the ones your brief names as deliverables.

## Commands that work here
Scout (small, to find timestamps):
    yt-dlp --no-warnings -f "bv*[height<=360][fps<=30]" --download-sections "*0:00-8:00" -o "scout.%(ext)s" URL
    ffmpeg -loglevel error -i scout.* -vf "fps=1/2,scale=320:-1,tile=8x8" -frames:v 4 scout-%02d.png   # one tile = 2 s
Segment at 60 fps (cuts land on keyframes, so ask for a few seconds either side):
    yt-dlp --no-warnings -f "bv*[fps=60][height<=1080]" --download-sections "*MM:SS-MM:SS" -o "seg-NAME.%(ext)s" URL
Every decoded frame, no duplication or dropping:
    ffmpeg -loglevel error -i seg-NAME.* -fps_mode passthrough frames-NAME/%05d.png

## Is it really 60 fps?
An upload flagged 60 fps can hold 30 fps gameplay (every frame shown twice). Before counting anything, compute
the mean absolute difference between consecutive frames over the gameplay area for at least 300 frames while
the camera or characters are moving. Report the share of frames that are duplicates of the one before
(difference under ~0.3 on a 0-255 scale). If duplicates come every other frame, the game was captured at 30 fps:
say so, and report every count in 60ths of a second with that resolution limit stated (±1/30 s).

## Counting rules
- A count is a number of video frames (1/60 s) that you can point to by index. Record the frame indices.
- "Contact" is the first frame showing the hit's own evidence: a spark, flash, damage number, or the target's
  reaction pose.
- "Hit stop" is the run of frames right after contact in which BOTH attacker and target are frozen (the frame
  difference inside a box around them is near zero) while it is not a 30 fps duplicate. Distinguish a full
  freeze from a slow-down (small but non-zero differences) and say which you see.
- Measure distances in pixels of the video frame AND as a fraction of the player character's standing height
  in the same frame, so games at different scales compare.
- Take at least three instances of each moment where the footage has them, and give each instance, not only an
  average. If instances disagree, say so.
- Never estimate. If a moment is not in the footage, or cannot be resolved, write "not found" or
  "not resolvable" and why.

## Deliverables
1. Notes: `docs/reviews/round-9/research/ref-<game>.md` in the repo worktree at
   the repo root:
   the source URL, uploader's title, the format downloaded, the 60 fps check result, then one table per
   moment: instance | source timestamp | frame indices | count | how you know (frame difference / by eye) |
   confidence. Then 5 to 10 lines on what the game DOES that a number does not capture (the target's pose,
   what a kill adds over a hit, what moves during a freeze, how a thrown body looks). Max 700 words per game.
2. Evidence strips: `docs/reviews/round-9/frames/ref/<game>-<moment>.png`. Crop around the action, enlarge
   with nearest neighbour if small, label every frame with its index, at most 1800 px wide and 600 KB each,
   at most five strips per game. Every count in the notes must be checkable on a strip.
3. Your reply: a 120-word summary and the paths. Do not commit anything.
