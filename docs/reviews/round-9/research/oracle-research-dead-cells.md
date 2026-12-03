# Dead Cells combat feel: what the makers said (research notes, 2026-12-02)

Tags: **SAID** = the developer's own words. **REPORTED** = a third party paraphrasing or translating a developer. **3P** = a third-party measurement or description of the shipped game. Quotes are under 25 words. I read every URL below; I did not watch the GDC video.

## Verified names and roles

- **Sébastien Bénard**: correct. In his own words: "I was Dead Cells lead dev and game-designer and a former Motion Twin associate." His studio is "Deepnight Games". https://deepnight.net/about/
- **Thomas Vasseur**: correct, but his remit was wider than art director/animator. He wrote: "I was in charge of the Art Direction, characters, monsters, animations, special effects (FX)" and "for one year, I was the only artist on Dead Cells". Game Developer calls him "Creative Director, Animator". https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i- (25 Jan 2018)
- **Steve Filby**: Game Developer calls him "producer at Motion Twin". He spoke on weapon weight. https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive (7 Jul 2017)
- **Joan Blachère**: credited under Marketing on MobyGames (https://www.mobygames.com/game/dead-cells/credits). I found no statement from her on feel.
- **Mathieu Capdegelle**: credited as "Looping" on MobyGames. I found no role title or feel statement.

## Claims

### 1. Responsiveness, cancels, what you can do after an attack
- SAID (Bénard, PlayStation Blog): the team made the controls "responsive as hell". https://blog.playstation.com/archive/2018/01/25/gorgeous-rogue-lite-action-platformer-dead-cells-is-battling-onto-ps4-this-year/
- SAID (same post), on the starting kit: "your dodge, a roll during which you're invincible".
- REPORTED (Bénard in a GameSpot video; the GameSpot page returned 403, so this is DTF's Russian translation, with my literal back-translation): "another enemy shoots an arrow, and we decide to cancel the attack. Such an ability is very important." The same source adds that this ability "was not there at launch". Neither line says which input cancels the attack. https://dtf.ru/51865-kak-dead-cells-meshaet-vam-umeret
- 3P (Dead Cells wiki): "When attacking, rolling does not reset the combo of a weapon." https://deadcells.wiki.gg/wiki/Mechanics
- SAID (Bénard, reported quote): a strict "two-second combat" rule. https://www.gamedeveloper.com/business/tuning-i-dead-cells-i-to-appeal-to-players-both-fast-and-slow (31 Aug 2018)

### 2. Forgiveness and assists
- SAID (Bénard): "Is it meant to be a challenge? If it's not a challenge, you should succeed". Same Game Developer URL as above.
- REPORTED (Bénard via DTF): auto-turn. "I attacked before turning around… The game understands that this would be silly, so we simply turn your character around." DTF URL above.
- REPORTED (80.lv paraphrasing the GameSpot video): the late jump is called "Just in time jump", and there are "about 30-40 such small techniques". https://80.lv/articles/dead-cells-hidden-tricks-that-make-the-game-feel-fair
- REPORTED (attendee notes on the GDC 2019 talk): you can jump for a few frames after leaving a platform, a near-miss of a few pixels snaps you onto the platform, there is edge grabbing, and a wrong-facing attack is flipped. https://stevelilleyschool.blogspot.com/2019/04/gdc-2019-talks-into-breach-and-dead.html
- REPORTED (Japanese write-up of the GDC talk), in my translation: controls carry no challenge, "操作にチャレンジは要らない"; attacks allow free turning and there is auto-aim, "オートエイム機能". https://game.watch.impress.co.jp/docs/news/1176126.html

### 3. Animation priorities
- SAID (Vasseur): "our attacking animations are essentially pose-to-pose animations". He draws keys and adds interpolation "before or after the key frames. Never in-between." Vasseur URL above.
- SAID (Vasseur): the team chose animation over detail. "we decided to favor the animations over that", where "that" is the level of detail.
- SAID (Vasseur): animation timing is a balance lever: "we choose to slow down the attack animation to nerf it a bit."
- SAID (Vasseur): the character is "only 50 pixels" tall in game. The low-resolution look comes from cel shading on models "rendered in low resolution", rendered "without antialiasing".
- SAID (Filby, relaying Vasseur's idea): "If when you did the backswing on this sword, pause for a second, and then hit?" Weapons URL above.
- I found no source saying anticipation is cut for the player but kept for enemies. That claim is unsourced.

### 4. Hit-feedback ingredients
- SAID (Bénard, per Game Developer): "We use a lot of particles, stop frames, slow downs and other techniques taken from the fighting game genre." Weapons URL above.
- SAID: "The critical hits freeze the game for one frame", followed by a slowdown, a blood spray and a specific impact sound. Then: "It's the sum of all these things that create that feeling of weight." Attribution conflict: Game Developer gives this to Bénard, while 80.lv (8 Jun 2017) prints it in an interview with Steve Filby. https://80.lv/articles/interview-with-the-developers-of-dead-cells
- SAID (Vasseur): attack animations use "VFX to give a sense of movement, impact and strength."
- Screen shake is not named in any primary source I read.

### 5. Enemy telegraphs
- SAID (Bénard): "You need to know why it was your fault." https://www.gameinformer.com/interview/2018/12/30/dead-cells-designer-discusses-scrapped-ideas-roguelikes-and-the-potential-for
- SAID (Bénard): "If you punish someone for something that he wasn't aware of… it's not something that feels fair". This was about speed and timed doors, not enemy attacks. Tuning URL above.
- I found no developer statement about telegraph conventions such as glows, flashes, "!" marks or wind-up length.

### 6. Cut or kept plain
- SAID (Bénard): "We gave up everything that was related to tower defense". Game Informer URL above.
- SAID (Bénard), on progression: "The challenge is not in acquiring more abilities, but in mastering those you already have." PlayStation Blog URL above.
- SAID (Vasseur): flickering pixels that were never hand-cleaned were accepted as the cost of favouring animation.

### Weapon identity
- SAID (Filby): "At the end of the day, it's just a 'feel' thing." Weapons URL above.
- SAID (Filby): on weight, "we add an extra frame or two so that it lasts 0.2 of a second longer." The context is a weapon effect lasting longer so the weapon reads as heavy.

## Sourced numbers

| Number | Status |
|---|---|
| Critical hit: 1-frame freeze, then a slowdown of "a few tenths of a second" | dev-stated (Game Developer gives it to Bénard; 80.lv to Filby) |
| Heavy weapon: "an extra frame or two", "0.2 of a second longer" | dev-stated (Filby) |
| "two-second combat" rule (target length of a fight) | dev-stated (Bénard, as quoted by Game Developer) |
| Character "only 50 pixels" tall in game | dev-stated (Vasseur) |
| Animations at "30Fps" (ScarKrow prototype pipeline) | dev-stated (Vasseur) |
| About 30-40 hidden assists | dev-stated, reported via 80.lv and DTF |
| Coyote jump "a few frames"; near-miss snap "a few pixels" | talk notes (Lilley) and Japanese write-up, no figures given |
| Roll lasts 0.4 s, 0.37 s cooldown, shrinks hitbox to one tile tall | third-party measured, source: deadcells.wiki.gg/wiki/Mechanics |
| Breach stun 1.4 s; One-Hit Protection stun about 1 s | third-party measured, source: same wiki page |

## Could not find

- A transcript or slides of the GDC 2019 talk "Dead Cells: What the F*n!?" (34 minutes, free on GDC's YouTube channel; it covers control tricks, traversal, combat and feedback/particles). This is the most likely place for coyote, ledge and auto-assist sizes, and for particles and shake.
- Any stated jump-buffer, coyote or ledge-snap size in frames or pixels.
- A frame count for roll invincibility, attack startup, recovery or cancel windows.
- Screen-shake or camera statements.
- Enemy-telegraph conventions.
- Any statement on cutting player anticipation frames while keeping enemy wind-ups.
- Feel statements from Capdegelle or Blachère.
- The original GameSpot video page (HTTP 403).
- The specific mechanics of deepnight's Game Feel demo. Its page lists no toggles: https://deepnight.net/games/game-feel/
