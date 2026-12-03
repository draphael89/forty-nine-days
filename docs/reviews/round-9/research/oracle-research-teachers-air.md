# Teachers of game feel + the air game: sourced notes

Researched 2026-12-02, from web pages only. Tags: **SAID** means the person said it, quoted verbatim from a primary source or a faithful report of one. **REPORTED** means a journalist's or summary's paraphrase of what the person said. **3P** means a third-party description or measurement. **INF** means my own inference. Quotes are under 25 words. Translations are marked.

## Part A: Teachers of game feel

### 1. Masahiro Sakurai ("Masahiro Sakurai on Creating Games")
- **Episode titles.** SmashWiki's Hitlag page links two of his videos by these titles: **"Stop for Big Moments!"** and **"Eight Hit Stop Techniques"**. https://www.ssbwiki.com/Hitlag (3P listing). Kotaku calls "Stop for Big Moments" the series' second video and says it is "all about 'hit stops.'" https://kotaku.com/super-smash-bros-masahiro-sakurai-game-design-youtube-1849457235 (REPORTED). I could not confirm the category tag of "Stop for Big Moments!".
- **"Eight Hit Stop Techniques".** Category "Design Specifics", per Nintendo Wire. TheTVDB gives the Japanese title 8つのヒットストップ仕様 【仕様】 and an air date of 2022-12-09. https://www.thetvdb.com/series/masahiro-sakurai-on-creating-games/episodes/9498093
- **The eight techniques** (REPORTED, Nintendo Wire's wording, split into its three runs): "Shake the character getting hit more, don't move the hit box, shake horizontally on the ground and vertically in the air," / "gradually lessen the shake, control the amount of hit stop, interpolate frames into the damage pose," / "keep the attacker moving just a little, and change the amount of shaking based on camera distance." https://nintendowire.com/news/2022/12/12/this-week-in-sakurai-12-5-12-11-fine-tuning-hit-stop-and-cheating-the-system/
- **Famitsu column vol. 490–491** (SAID, fan translation by the Source Gaming Team): "When you strike the opponent, both parties momentarily freeze, emphasizing the power of impact." Also: "the more damage an attack inflicts, the longer the hitstop period." Also: "Normally, only the character that takes damage vibrates, but in Smash, the attacker also vibrates slightly." https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/
- **Hit marks video**, category "Effects" (REPORTED): "providing feedback when a character attacks or gets hit is important," especially with a pulled-back camera. https://www.gonintendo.com/contents/23556-masahiro-sakurai-discusses-hit-marks-in-his-latest-dev-video
- **Damage animation video**, category "Animation" (REPORTED, the article's own wording): "make the damaged pose of a character look noticeably different than the standby pose." The article says reactions scale with attack size. https://www.gonintendo.com/contents/25030-masahiro-sakurai-latest-video-talks-about-damage-animation
- **Hit animations** (REPORTED): Sakurai wanted reactions "almost be 'exaggerated' so that players could see that a character was getting hurt." https://gameranx.com/updates/id/474375/article/masahiro-sakurai-reveals-insane-details-put-into-hit-animations-for-smash-bros/

### 2. Jan Willem Nijman, "The Art of Screenshake"
- **Context** (3P): INDIGO Classes at the Control Conference in Amsterdam, November 2013. The talk starts from "a fairly dull side-scrolling shooter" and shows 30 tweaks. https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- **Ordered list with video timestamps.** This is a viewer-made outline, not a transcript (3P): https://theengineeringofconsciousexperience.com/jan-willem-nijman-vlambeer-the-art-of-screenshake/
  1. basic animations and sound
  2. lower enemy HP
  3. higher rate of fire
  4. more enemies
  5. bigger bullets
  6. muzzle flash
  7. faster bullets
  8. less accuracy
  9. impact effects
  10. hit animation
  11. enemy knockback
  12. permanence
  13. camera lerp
  14. camera position
  15. screen shake
  16. player knockback
  17. "sleep (momentary pause when hitting enemy)" [18:06]
  18. gun delay
  19. gun kickback
  20. strafing
  21. little shells
  22. more bass
  23. super machine gun
  24. random explosion
  25. faster enemies
  26. more enemies
  27. even higher rate of fire, plus "camera kick (move camera in opposite direction of shooting)" [25:09]
  28. bigger explosions
  29. "even more permanence (smoke in explosion)"
  30. meaning: the player can die, with a death animation
  31. game balancing
- I could not open the full YouTube transcript, so check the order against the video.

### 3. Steve Swink, *Game Feel* (Morgan Kaufmann, 2008)
- **Definition** (SAID, as quoted by many secondary sources, e.g. arXiv 2011.09201): "real-time control of virtual objects in a simulated space, with interactions emphasized by polish." https://ar5iv.arxiv.org/html/2011.09201 and https://en.wikipedia.org/wiki/Game_feel
- **The 2007 article's six components** (SAID): Input, Response, Context, Polish, Metaphor, Rules. He defines Polish as "the interactive impression of physicality created by the harmony of animation, sounds, and effects." https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient
- **Earlier framing** (SAID, 2006): "the sensation, the kinesthetic feeling, of controlling some virtual avatar or agent." https://www.gamedeveloper.com/design/principles-of-virtual-sensation
- **Thresholds** (3P, not verified against the book):
  - Chapter 2, "Game Feel and Human Perception" (pp. 35–60), draws on Card, Moran and Newell's Model Human Processor: perceptual about 100 ms, cognitive about 70 ms, motor about 70 ms, for a sum of about 240 ms.
  - Secondary sources give the rule as under 100 ms "feels instant" and 240 ms as the upper bound of the correction cycle.
  - Sources: https://www.scribd.com/document/819784646/game-feel-001-140 (unofficial copy, not opened) and https://groups.google.com/g/game-design-book-club/c/7fVByg4Iz9I/m/-I-O_kSmxs0J (book-club notes).
  - Confirm against the printed book before citing these as Swink's.
- **ADSR** (3P): the book uses an ADSR envelope, with thrust in Asteroids as its worked example (chapters 12–13 excerpt). https://puccjogos.github.io/balanceamento-2017-1s/materiais/Caps12-13_Swink.pdf (not opened)

### 4. Maddy Thorson, "Celeste & Forgiveness" (2020)
- All SAID: https://maddymakesgames.com/articles/celeste_and_forgiveness/
  - Coyote time: "You can still jump for a short time after leaving a ledge."
  - Jump buffer: "you will jump on the exact frame that you land."
  - Apex: "the top of your jump has half gravity applied."
  - Corner correction: "the game tries to wiggle you to the side around it."
  - Wall jump: "You can actually wall jump 2 pixels from a wall." The super wall jump window is "5 pixels."

## Part B: The air game

### Devil May Cry
- **Juggle origin** (SAID, Kamiya on Twitter, quoted in Japanese by Siliconera, 2021-08-23). Unofficial translation: he feigned calm, went back to his floor and told Don-san, "I want to slash enemies and launch them into the air!" Original: 「敵を斬って空中に跳ね上げたい！」. https://www.siliconera.com/devil-may-cry-stylish-combat-was-the-result-of-an-onimusha-bug/
- Siliconera's summary (REPORTED): "a bug that resulted in enemies flying into the air inspired" DMC's combat.
- Wikipedia's version (3P): enemies "could be kept in the air by slashing them repeatedly." https://en.wikipedia.org/wiki/Hideki_Kamiya
- **High Time** (3P fan guide): it hits twice, with the second hit at the apex, and you can jump-cancel while the enemy falls. https://intothebluesky.com/2021/03/20/devil-may-cry-files-04-dmc3-launchers/ (not opened directly)
- **Not found:** any developer statement on enemy gravity reduction while airborne, air hit reactions, enemy step or Helm Breaker.

### Smash Bros. and platform-fighter conventions
- **Hitlag formulas** (3P, SmashWiki):
  - Melee: ⌊⌊⌊d/3+3⌋×e⌋×c⌋ (the fetched page rendered this as "d3", so reading it as d/3 is INF)
  - Brawl and Smash 4: ⌊⌊(d×0.3846154+5)×h×e⌋×c⌋
  - Ultimate: ⌊⌊⌊(d×0.65+6)×h×e×s⌋×p⌋×c⌋
  - Electric multiplier ×1.5. Cap of 20 frames in Melee and 30 frames from Brawl on.
  - During hitlag the victim is frozen in the first frame of its flinch animation, shaking, and the attacker freezes on the frame of contact. SDI is possible during it.
  - https://www.ssbwiki.com/Hitlag
- **Meteor smash vs. spike** (3P): a meteor smash "strikes opponents downwards." Spikes "are diagonal enough to not be recognized by the game as a meteor smash." Meteor cancel window: 8 frames after hitlag in Melee, 25 frames for most characters in Brawl. https://www.ssbwiki.com/Meteor_smash

### Shovel Knight (Yacht Club Games)
- All SAID: https://gameinformer.com/b/features/archive/2014/07/29/shovel-knight-devs-discuss-co-op-pogo-jumping-and-beyond.aspx
  - Wozniak: "the down-thrust in Zelda II came up." Also: "more intentional than the pogo in DuckTales, because in DuckTales you're bouncing everywhere."
  - Velasco: "you can't just pogo anywhere." Unlike Scrooge, you cannot cancel the pogo: "If you bounce and there's spikes above you, then you're going to get hit and die."

### Hollow Knight (Team Cherry)
- William Pellen (SAID): "The Knight has no acceleration or deceleration on horizontal movement." Also: "the dash completely arrests vertical movement." The model was Mega Man and Mega Man X. https://www.gameinformer.com/2018/10/16/the-making-of-hollow-knight
- **Pogo** (3P wiki): the down strike lets the Knight bounce off enemies and objects, "allowing him to bounce off of them and redirect himself to safety." https://hollowknight.wiki.fextralife.com/Nail
- I found no developer statement on the pogo and no sourced nail timing numbers. hollowknight.wiki returned 403.

### Guacamelee (DrinkBox)
- Chris Harvey, postmortem (SAID): "We came up with the basic attacks (dash, uppercut, slam and throw)." Also: "Players can perform combos by hitting the enemy fast enough to keep them in their stun state." https://gamedeveloper.com/business/postmortem-drinkbox-studios-i-guacamelee-i-

### Muramasa (Vanillaware)
- Ishaan Sahdev, Siliconera, 2009 (3P): "you use attack + up to launch enemies." Also: "one air-combo after the other." The biggest mistake is to "let an enemy find their footing." https://www.siliconera.com/?p=46720

### Celeste
- Covered in Part A, item 4.

## Sourced numbers
| Number | Source | Tag |
|---|---|---|
| Hitlag formulas for Melee, Brawl/Smash 4 and Ultimate; 20 and 30 frame caps; electric ×1.5 | SmashWiki, Hitlag | 3P |
| Meteor cancel window: 8 frames (Melee), 25 frames for most characters (Brawl) | SmashWiki, Meteor smash | 3P |
| Hit stop gets longer with damage (qualitative) | Sakurai, Famitsu column (fan translation) | SAID |
| Celeste apex gravity ×0.5; wall jump from 2 px; super wall jump from 5 px | Thorson | SAID |
| Correction cycle: about 100 ms (perceptual), 70 ms (cognitive), 70 ms (motor), about 240 ms total | Swink ch. 2, via secondary sources | 3P, unverified |
| Nijman's "sleep" step at 18:06 and "camera kick" at 25:09 in the video | Viewer outline | 3P |

## Could not find
- The category tag of "Stop for Big Moments!" and a verbatim transcript of either Sakurai hit-stop video. tvtropes returned 403.
- An official transcript of Nijman's talk.
- Page-cited 100 ms and 240 ms wording from Swink's book.
- Itsuno or Kamiya on airborne enemy gravity, air hit reactions, enemy step or Helm Breaker.
- Any frame data for DMC.
- Team Cherry on the pogo, and Hollow Knight nail timings.
- Statements from the developers of Dust (Dodrill), Odin Sphere, Dragon's Crown, Dead Cells, Katana Zero or Cuphead on launchers or downward finishers.
- A description of what a launched enemy looks like (tumble pose, hang time) in any of these games.
- The DrinkBox GDC 2014 talk content.
