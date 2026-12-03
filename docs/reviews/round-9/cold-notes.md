# Cold notes (written while looking, before reading any code, design doc or review)

Method: I cannot watch video or hear. "Footage" here = every 60 Hz tick captured as a frame through
`window.__game`, read as contact sheets (every tick or every 2nd tick). Inputs were scripted or played
by a simple in-page bot that only reads positions and states. So everything below is "seen in stepped
frames", not felt.

## Title and hub (scene=title, scene=hub, seed 7)
- Title is a real painting. Wheel, moon, lamps, water. I'd stop and look. Confident.
- Hub: same. Warm lamps on the right, cold stone on the left. The place has a mood before anything moves.
- The hero is very small and very dark. Navy-black cloak on navy-grey stone. I find him by two things only:
  the white mask dot and the cyan scarf. The body itself is a hole. Legs in the run are dark on dark;
  I read the run from the scarf streaming, not from the legs.
- Scarf is the best thing on the character. It trails, it whips on the skid. It's the "ribbon".
- Run starts instantly at 23 px/s on the first tick and is at 140 a few ticks later. Stop has a 3-tick skid
  with a little dust puff. Feels (looks) tight.
- A 1-tick jump tap is a tiny hop, 17 ticks in the air. So jump height is variable. Good.
- Dash: 432 px/s for ~9 ticks, covers ~65 px, then drops straight back to run speed. In the crops I see
  no after-image, no stretch, no streak that I can pick out. Need a closer look. First worry: the dash does
  not LOOK like the best button.
- Dash into jump carries speed (354 px/s in the air, bleeding slowly). That's a real move. 
- Ground string in empty air: c1 press->arc 5 ticks, c2 the same, c3 has a 9-tick raised wind-up and a big
  overhead arc. The first two swings: I cannot see a wind-up pose at all at this size; the body barely
  changes, then a thin crescent appears out at the tip, far from the body. The crescents are the attack.
  The body is not.
- After c3 there are ~22 ticks of recovery where he just stands back up. Long. In empty air that reads as
  the string "ending with a sigh".

## First fight (scene=dive, seed 7 -> lantern_street, day 2), bot mashes the ground string
- Room is gorgeous. Skull shelves, paper lanterns, light shafts, wet stone floor.
- FIRST PROBLEM, immediately: the enemy (long-necked thing with a glowing orange belly) is tan/orange on
  a tan/orange room. Its belly glow is the same orange as the lanterns and the skulls behind it. The hero
  is the only cold thing on screen so I can find him; the enemy I find by the white flash when I hit it.
- There is a small magenta outline (a loop/ring) near the enemy's head before it attacks. I think it is a
  telegraph. It's the only magenta on screen so it does read. But it's small, and I don't know what it
  promises (a bite? where?).
- Hit: the whole enemy turns solid white for ~2 ticks, a white number "10" pops above it. Light hits freeze
  for 2-3 ticks. The enemy does not seem to move when hit. Same place, same pose after the flash, as far
  as I can tell at this size. It "blinks", it doesn't "take" the hit.
- c3 crit: 10 ticks of freeze, a cyan starburst at contact, pink boxed "35". This one I notice. During
  the freeze the frame is almost a still photograph, nothing in it moves except the starburst growing.
  Long. Maybe too long for how often c3 lands? Don't know yet.
- Damage numbers hang for a long time (the first "10" is still up ~30 ticks later) and stack in a column
  above the enemy. They're small and white, and float in front of lanterns.
- The slash crescents stay in the world after the swing is over. The c2 crescent is still floating above
  the enemy while c3 is winding up. Reads as litter, a bit. Pretty though.
- THE KILL: the enemy died to a c1 (4 hp left). Same white flash, same 2 tick stop as any light hit, then
  it sort of sinks into a dark crouched shape and stays as a lump while my hero keeps swinging through it
  (c1 -> c2 whiffed over the corpse). No pop, no burst, no drop that I can see. I did not notice the kill
  as a kill. I had to read the log to know it died at tick 425.
- Then the moth dived and hit me from above (tick 454): 8 tick freeze, a pale outline on the hero, -6 hp.
  I didn't see the moth coming in the crop at all.
- The bot then lost track and hopped in place for 10 seconds under a moth it could not reach. (Bot
  problem, but also: a ground player has no answer to the moth except waiting for the dive?)

## Late fight (scene=room&day=40&option=0, seed 7 -> bell_tower, deva realm), bot uses jumps + air swings
- Completely different palette: lavender, gold, pink sky. Here the dark hero reads perfectly. Best the
  character has looked. So the hero design is fine; the first realm's palette is what eats the fight.
- The swarm enemy turns solid magenta dither while winding up. Whole-body telegraph. Reads at a glance.
- The singer's attack is a huge thin magenta ring that grows across half the screen. Clear, elegant.
- AIR STRING. This is the good stuff. Three swings, three different poses and three different arcs:
  a down-forward thrust, a tall vertical crescent, an overhead with a starburst. The hero hangs in the
  air for the whole string (y barely moves for ~30 ticks). It looks like a deliberate "air stall".
  I can tell the swings apart with no labels. 
- Third air swing: 7 tick stop, cyan starburst, enemy white. It's a punctuation mark. But what did it
  DO to the enemy? The swarm stays exactly where it was. If this is the "spike", nothing went down.
  (Maybe swarms don't get spiked. Have to test on a ground enemy.)
- After the third swing the hero hangs in recovery for a long time (about 14 ticks floating, doing
  nothing) before he drops. Looks like the game holding him by the collar.
- Swarm death: it comes apart into flowers that fall under gravity and bounce off the platform edge.
  That is a death. Better than the first-realm enemy's.
- Numbers: "10" "10" "16" in little dark boxes, stacked sideways. Small. On the pastel sky they read;
  in the lantern room they didn't.
- The slash crescents all share one look (thick cyan-white crescent, dithered inner edge) and they linger
  and drift after the weapon has stopped. One brush for every hit.

## Boss (scene=room&day=16&option=0 -> mothers_larder, "Mother of Hunger")
- Jaw on the floor. A skull the size of a house on a neck, hands coming out of the shelving, a belly dome
  glowing behind. This is the best single image in the game so far.
- And the hero is a 12 px smudge at the bottom of it. I lose him against the shelf of skulls bottom-left.
- The boss is brown/orange on brown/orange. Its hands are the same colour as the shelves they come out
  of. Magenta outline on the skull jaw and on a hand before they strike: that reads. The un-telegraphed
  parts of the boss don't separate from the room.
- My bot never touched the boss (it didn't know where to hit). I don't know yet what part is hittable.
  A new player wouldn't either: nothing on the boss says "hit me here". (Check: is there a tell?)
- Took 5 hits. The stops on being hit are long (the log says 20 ticks on one). Didn't see them yet.

## Second pass at the same footage, closer crops (still before reading anything)
- First-realm enemy up close (ticks 365-376 of the first fight): it DOES react. Two ticks solid white, two
  ticks washed pale, then a lean-back pose with arms thrown out, and it slides a few pixels away. The hit
  also cancels its wind-up (the magenta ring on its head disappears). So the reaction exists. I missed it
  at normal size because white flash -> pale -> pose all happen on a brown thing in a brown room, and
  the pose change is small. I corrected nothing above; that first read is what a player gets.
- The kill up close (ticks 423-452): flash, pale, then the body dims and folds down behind the hero, who
  has stepped forward on top of it (each swing walks him ~5-9 px forward). The corpse fades under his
  cloak. The hero literally stands on the death animation.
- Tick 454: I take 6 damage, 8 tick freeze, orange outline on the hero. The moth is 200 px away up in
  the rafters. Nothing on screen is touching me. I do not know what hit me. (Find out.)
- Boss with a bot that just paces and swings (god mode): hands and head are both hittable. When a hand
  is hit the WHOLE hand goes solid white; when the head is hit the whole house-sized skull goes solid
  white, then pale. On something that big it's a camera flash. Numbers are tiny white "6" "11" "16"
  drifting somewhere off to the side of the hit.
- Hitting the boss does not seem to do anything to it. The hand keeps doing what it was doing; right
  after my finisher lands on a hand, the same hand gets its magenta outline and starts its attack.
- 90 hits in 50 seconds took 393 of its 1800 hp. 471 of those 3000 ticks were freeze frames. At that
  rate the first boss is about a four-minute fight of this, with no boons. Feels like chopping a tree.
- The launcher (up+attack) on the boss hand: 8 tick stop, starburst, then I rise and can swing three
  times in the air against the hand/head. The air string against the boss reads fine, hero is lit by
  his own little light bubble there. Nice touch: the hero carries a light.

## Things I expected to see and did not, anywhere
- Any stretch, smear or after-image on the hero's own body. All motion emphasis is the crescent FX and
  the scarf.
- Any difference in the freeze frame between "big hit" and "kill". Kills on small enemies are just hits.
- The enemy being knocked anywhere by the finisher. c3 looks like the heaviest thing the hero does
  (long wind-up, biggest arc, 7-10 tick stop) and the target stays put.
- Blood, chips, sparks that are proportional to the hit. There is a small spark and a few motes.
- Anything celebrating a room clear. (Bot never cleared one; check.)

## Third pass: the moves the last two rounds built, hand-scripted on one first-realm enemy
(scene=dive seed 7, walk up to the first needle-neck, then the inputs. Still nothing read.)

- LAUNCHER (up+attack): 5 ticks to contact, 7 tick stop, a big cyan starburst low at the feet, "12".
  Then the enemy lifts about 40 px (a body and a half) and I rise beside it because I'm holding up.
  We both hang there. It works first time with sloppy timing, which is right.
- But the launched enemy is STANDING in the air. Same lean-back arms-out pose as a ground hit, upright,
  feet down, as if on a glass shelf. It doesn't tumble, flail, or go limp. That is the single biggest
  reason the juggle reads as "the game tolerating a trick" rather than "I threw it".
- And the launch is low and slow-looking. 40 px up. No streak under it, nothing that says "up".
- Air 1 / air 2 / air 3 on it: three distinct swings again; air 2 was a crit (10 tick stop).
  Three hits = stop 3 + 10 + 8 ticks. In a 50 tick juggle, 21 ticks are freeze. It's a lot of stopping
  for something that should feel airy.
- THE SPIKE: third swing, 8 tick stop + starburst, then the enemy is on the floor two ticks later.
  Two ticks. I never see it travel. There's a white pop where it lands, a "12", a 5 tick stop, and it's
  dead. As a sentence: "...and then it was on the floor." The full stop is there; the downstroke isn't.
- After the spike I hang in the air for 18 ticks doing nothing, then drop, then a 10 tick landing.
  About half a second with my hands tied after my best moment.
- VAULT (right click on the ground, 1 ember): the hero plants the pole in the enemy and pole-vaults
  over it, up and across, with a dithered cyan after-image behind him. THIS is the character. It uses
  the pole as a pole. It has an after-image (so the game can draw one). Most "designed" move I've seen.
- Air vault / flip kick in empty air: a small hop with the same trail. Fine.
- skill1 with the ox mask ("gore"): a low forward charge. I'd never guess "ox" from it. No horn, no
  mask flash, no colour change. Looked like a slower dash. (It missed; I can't judge the hit.)
- skill2, heal: nothing happened, nothing told me why.
- PLUNGE (down+attack in air): hangs for ~5 ticks, drops with speed lines, lands with a white burst,
  8 tick stop, "24". The hang before the drop is good anticipation. Then 22 ticks of landing recovery.
  It did not bounce off the enemy. I don't know how to pogo.
- I finally saw the needle-neck's own attack because I stopped interrupting it: its neck shoots out
  ~100 px flat along the ground. Great idea, and I couldn't have predicted the reach from the magenta
  ring on its head.
- THE CORPSE HURTS. Three times in three recordings I took 6-10 damage ~40-48 ticks after killing a
  needle-neck while standing next to its body. Nothing visible happens. I thought the first one was the
  moth. It wasn't. As a player I would call this a bug or cheap.
- Death (cheat 'kill'): the hero breaks into cyan sparks, the world dithers to grey, "TAKEN BY THE
  DARK.", six coloured lights on black, a cyan figure stands up out of water, "The Shore of Waking",
  and I'm in the hub with a man saying "One bead." It's lovely and it's quiet. 6.7 seconds from the
  killing blow to control with no input. I'd watch it the first three times.
- Wave 2 spawns ~50 ticks after wave 1 dies. I saw no spawn-in effect in the frames I pulled.
