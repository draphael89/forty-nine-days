# Reference-game research: Skul, Astral Ascent, Dunjungle (combat feel and pixel animation)

Researched 2026-12-02 by web reading only. Tags: **[SAID]** = the developer said it (quoted); **[PAGE]** = official store/devlog text; **[3P]** = a journalist or reviewer said it; **[INF]** = my inference. Quotes were pulled through a page-fetch tool. Spot-check any quote before you publish it. "TR" marks my translation from Korean.

## 1. Skul: The Hero Slayer (SouthPAW Games / NEOWIZ)

**Verified names and roles**
- Park Sang-woo (박상우) is CEO. GameChosun (2024) calls him "Director and CEO": https://www.gamechosun.co.kr/webzine/article/view.php?no=202237
- Founding story, corrected: the founders were members of a university club, not just classmates. Inven (2019-08-21) says SouthPAW's predecessor was Chonnam National University's game club "PIMM" (TR): https://www.inven.co.kr/webzine/news/?news=225767
- Ruliweb's write-up of Park's BIC 2020 talk says Park himself did the art. That is the reporter's description, not a quote: https://bbs.ruliweb.com/news/read/143019
- Team size in a later Inven interview: "programming 4, design 4, art 4, total 12 people" (TR): https://vortexgaming.io/postdetail/464300
- I found no named lead designer or animator.
- Store page: Early Access 2020-02-18, full release 2021-01-20: https://store.steampowered.com/app/1147560

**Claims**
- [SAID] Origin of the swap: "The idea arose: what if [he] swapped heads?" (TR, Inven 2019): https://www.inven.co.kr/webzine/news/?news=225767
- [SAID] Why the game costs so much art. Paraphrased from Ruliweb's BIC 2020 write-up: Park said there is a reason developers build games around weapons (it saves art), but in Skul each skull is a weapon, so every character had to be drawn whole: https://bbs.ruliweb.com/news/read/143019
  - [INF] This is the closest the makers come to the silhouette question. Each form is a complete redraw, not a weapon overlay.
- [SAID] On control feel, about his favourite low-grade skull (Skeleton Sword): "control feel itself is excellent, no hitch in any single motion" and "almost no skill delay" (TR): https://unitysquare.co.kr/madewith/game/view?bidx=1&idx=195
- [3P] The same Unity Square article says each skull has its own switching motion, and that pixel art suits big, flashy motions and 타격감 (hit feel). These are the writer's words, not Park's.
- [SAID] On boss pacing: they are hard "not because of invincible patterns but because there is almost no rest time." Attack and dodge cycles are "short and repeating" (TR, GameChosun 2024): https://www.gamechosun.co.kr/webzine/article/view.php?no=202237
- [SAID] On Power skulls' weak air combat: "we hope skills and swap will solve this" (TR, same source).
  - [INF] Swap is meant to cover each form's weak spots, not only to be a flashy move.
- [SAID] Early Access changes: "we completely overhauled stats and the growth system." Levels went from straight lines to branching paths (TR): https://vortexgaming.io/postdetail/464300
- [PAGE] "Use up to 2 skulls at a time, each of which has its own unique attack range, speed and power.": https://store.steampowered.com/app/1147560
- [3P] Dev Blog #7 (late 2021), as reported by CogConnected: "Water Skulls were not good in efficiency or control"; developers "considered concept, fun and efficiency." Original post: https://store.steampowered.com/news/app/1147560/view/3136190280728779256 (it did not render for me). Report: https://cogconnected.com/2021/11/skul-the-hero-slayers-development-blog-highlights-upcoming-changes/
- [3P] A later patch separated swap-skill damage from normal skill damage. This comes from a search snippet of SteamDB patch notes; I did not open or verify the page.
- [3P] Niche Gamer preview: each skull unleashes a special attack when you swap: https://nichegamer.com/2020/01/15/skul-the-hero-slayer-hands-on-preview/

**Sourced numbers:** none for frames, hitstop, shake or swap cooldown. The wiki pages that list types and cooldowns blocked fetching (fandom 402, wiki.gg 401).

**Could not find:** any talk or interview on hitstop, screen shake, hit effects or frame counts; any statement about why Balance, Speed and Power have different attack cadences; named animators; an NDC or GDC talk. The BIC 2020 talk was about production and business, not feel.

## 2. Astral Ascent (Hibernian Workshop)

**Verified names and roles**
- Louis Denizet: co-founder, Game Director, "I'm mostly a Gameplay Programmer." He also does project management and marketing (eXputer): https://exputer.com/interviews/astral-ascent-xbox-release/
- Alexandre Magnat: co-founder and Lead Artist, per the same eXputer article. Confirmed, but only secondhand.
- Dark Devotion came out in early 2019. After it, "there were only 2 left working in the studio," and they later hired 2 more (same source).
- The studio works remotely: https://www.scousegamer88.com/2021/03/31/astral-ascent-hibernian-workshop-interview/

**Claims** (Kickstarter updates are mirrored on Backerkit, because kickstarter.com blocked fetching)
- [SAID] Readability was the main art problem: "lisibility was one of the biggest challenges." Most games in the genre use dark backgrounds; theirs don't, so they tuned readability over years (eXputer, above).
- [SAID] Tilemaps must consider "the lisibility with characters and enemies" (May 2021): https://astral-ascent.backerkit.com/hosted_preorders/project_updates?page=11
- [SAID] Laser telegraph: "the visual feedback appears a bit before and follows you for better comprehension" (Jun 2021, same page).
- [SAID] Boss rework: "we reworked visual feedbacks a lot to make them more readable," and made bosses "faster and thus harder" (Feb 2022): https://astral-ascent.backerkit.com/hosted_preorders/project_updates?page=10
- [SAID] The jump attack is "Similar to Dead Cells one (jump + down input)." It has recovery because it is "more a movement action than a direct attack" (May 2021, page=11).
- [SAID] Dash momentum: "your speed is now set to maximum after a dash if you are pressing a directional input" (May 2021, page=11).
- [SAID] Dash reset: "upon performing a fall attack the character dash will instantly reset" (Nov 2021, page=10).
- [SAID] Responsiveness: "utility spells were slow to use so we made them instant" (Sep 2021, page=10).
- [SAID] Earlier summons "were lacking in juice!" (Jun 2022): https://astral-ascent.backerkit.com/hosted_preorders/project_updates?page=9
- [SAID] Influences: "Children of Morta have been very influential on us for their artistic style" and "Dark Devotion was started as a learning project" (ScouseGamer). From eXputer: "very inspired by some mangas such as DBZ."
- [3P] Nintendo Life's description, not the studio's: "hand-crafted, frame-by-frame pixel art animation": https://www.nintendolife.com/news/2021/02/video_astral_ascent_announces_upcoming_kickstarter_with_kick-ass_trailer
- [INF] The game's red warning colour is not covered here. I found no developer statement on telegraph colour conventions.

**Sourced numbers:** none. There are no frame counts, smear-frame notes, hitstop or camera values. Patch notes mention "active frames" on Side Attack, but give no numbers.

**Could not find:** anything on anticipation or follow-through, smear frames, frame counts, camera design, screen shake or hitstop; a statement that Dark Devotion shaped the game's feel, beyond "learning project"; the YouTube devlog transcripts (not checked); the Construct "Developer Diaries" post (403).

## 3. Dunjungle

**Verified names and roles**
- The Steam developer field reads Bruno Bombardi. Publisher: Astrolabe Games. Early Access 2024-10-22, full release 2025-12-10: https://store.steampowered.com/app/1589570
- He is solo. From the itch devlog: "solo developer of Dunjungle": https://brubomb.itch.io/dunjungle/devlog/581650/demo-update-v093
- Engine: itch lists it as "Made with Unity and Aseprite" (itch handle BruBomb): https://brubomb.itch.io/dunjungle
- Discrepancy: GodIsAGeek (search snippet only; the page returned 403) names the developer "Patapez Interactive." In the v0.93 devlog, Patapez is the name of an enemy. Treat "Patapez Interactive" as unverified.

**Claims**
- [SAID] "Improved screen shake." The same patch removed camera jitter (v0.93, Aug 2023, link above).
- [SAID] Speed: "Quicker tutorial, get faster to the action!": https://brubomb.itch.io/dunjungle/devlog/577107/dunjungle-demo-updated
- [PAGE] "Gameplay focused. Very little cinematics and dialogue." and "Quick game loop. Permadeath. Easy to start over." (itch page)
  - [INF] This is the plainest statement of what he kept simple: story and presentation.
- [SAID] "Modified Jumping Animation while sprinting"; "Implemented new big rooms with enemy waves" (v0.94): https://brubomb.itch.io/dunjungle/devlog/610045/demo-update-v094
- [PAGE] Elements on Steam: "Burn monsters with fire, use ice to slow them down, shock them with thunder."
- [3P] GodIsAGeek (snippet): "inspired by... Dead Cells, Rogue Legacy, Hades, Skul."

**Sourced numbers:** none.

**Could not find:** any interview, Reddit or Twitter commentary on hit feel, hitstop or enemy deaths. Full Steam news posts were not read.

## Overall
None of the three studios has published frame counts, hitstop durations or shake values that I could find. Do not attribute numbers to them.
