# Round 6: fresh-observer gate (whole game)

Critic: fresh observer. I did not open `src/`, `docs/` (other than writing this file) or `refs/`. I only read
`tools/capture.mjs`, `tools/review/README.md` and `tools/cdp.mjs` (for the driver), the in-game text, and the
captures I made. I played from the title on a fresh profile through `__game.input` only, using a persistent
driver (`out/review-r6/fresh-observer/drv/driver.mjs`) so I could react to state. All captures are in
`out/review-r6/fresh-observer/` (first-hour sweep, `t*`, `sw*`, `d1*`, `f*`) and
`out/review-r6/fresh-observer/drv/shots/` (the play session).

## How far I got, and where I cheated

| Run | Result | Cheats |
|---|---|---|
| 1 | Hub, then the dive. Day 2 Lantern Street, day 3 Preta Light Shrine (boon), day 4 Mirage Fountain Court. Died on day 4 ("Taken by burning paper"). | Day 2: `kill-all` after about 3,200 ticks stuck on one Bone Broker on the high scaffold (about 4,350 ticks in the room). I could not find the step up. |
| 2 | Died on day 2 in the same room to the same Bone Broker ("Taken by a Bone Broker's coin"). | none |
| 3 | Reached day 18 (Naraka). Saw the rest room, elite room, shop, boss and realm change, and the first fork with two doors. | `god` from the start and **never off**: each later `god` call also returned true, so all of run 3 ran under god mode. `kill-all`. `itinerary`. `day 14/16/18` jumps. `boss-phase` and `boss-hurt`. `warp` to find the doors. By accident, `day` with no argument reset the run to day 2. |

Disclosure: I also read `__game.info()` (enemy positions, zones, door plans) to steer my play, which a real player
cannot do. So the "I could not find it" findings understate how lost a real new player would be. Without cheats a
new player gets as far as day 2 to 4. The first real wall is the Bone Broker on the scaffold in
the very first room.

## Screen by screen (SEES / UNDERSTANDS / DOES)

### Title (`t0-title-final.png`)
- **SEES:** A big broken wheel against the moon. The gold FORTY-NINE DAYS logo. A small hooded figure with a cyan scarf
  on a dock to the left. NEW JOURNEY is selected with a cyan heart.
- **UNDERSTANDS:** A Buddhist-afterlife theme ("seven times seven days between death and birth"). The light comes from
  the moon and the warm niche lamps. The hint bar says ARROWS MOVE, Z SELECT.
- **DOES:** Presses Z, which starts the game at once. Clear and strong. Minor: "R4 BUILD" shows in the corner.

### Hub, the Ford of Lamps (`t1-a`, `sw-*`, `sw2-grid`, `sw3-grid`, `sw3-s10`)
- **SEES:** A moonlit quay, then a lamp-tower full of niches, then a ferryman on a boat, then a forge with a smith.
  The player is at the far left, small and dark, and reads mainly by the cyan scarf.
- **UNDERSTANDS:** It is a safe town with NPCs. Nothing says where the run starts. The only toast is "Between death and
  birth." Each NPC shows "E Speak" or "E Look" when you are close.
- **DOES:** Talks to everyone. Bo: "You are new... I count, so you don't have to." Yid, the Mirror: ledger, codex,
  memories. Wen the Lampwright: meta upgrades paid with Merit. Tsel the Ferryman: vows ("Cross once, the whole way").
  Kaal the Smith: weapons, aspects, masks. Then walks about 540 ticks to the far right, where a toast finally says
  "The Descent Gate. Press E beneath it to go down."
- **Confusion:**
  - No NPC points toward the gate, and you only learn what the gate is when you are standing at it.
  - At the gate the camera has stopped, so the player is half off the right edge and behind the waterfall. You lose
    track of your own character at the one moment that matters (`sw3-s10-final.png`).
  - When you talk to Bo or Tsel, the player sprite stands right on top of theirs (`t2-a`, `npc2-grid`). In both cases
    the dark-on-dark overlap makes the player hard to find.

### Stations (`yid-c`, `wen-d`, `npc2-grid`)
- **SEES:** Clean dark panels with tabs, and Merit, Beads and Incense in the top right.
- **UNDERSTANDS:** These are meta shops. Everything is greyed out because I have 0 Merit.
- **Confusion:**
  - The footer hints ("UP/DOWN CHOOSE  CONFIRM  LEFT/RIGHT TAB OR RANK  BACK") are dim grey on near-black and name no
    keys. What is "CONFIRM", and what is "BACK"?
  - In Wen's list the selected row is grey, like every unaffordable row. The only bright white line is
    **"Let every lamp down"**, the destructive refund option, so the eye goes there first.
  - Pressing E right after a dialogue ends opens the station panel straight away. I had meant to skip text.

### Dive (`d1-grid`)
- **SEES:** The player falls through rain toward a red field of lanterns. A "DAY 1 / THE WHEEL WELL" card. Then a
  full-screen white dithered flash.
- **Confusion:**
  - The card says DAY 1, but the first room says **DAY 2**. A new player thinks a day was skipped.
  - The hub toast "The Descent Gate. Press E beneath it..." stays on screen during the dive.
  - The white-out frame is a full-screen flash. This is a photosensitivity concern, even though a Flashes setting exists.

### First room, day 2 Lantern Street (`d1-c`, `f2-grid`, `f2-e`, `cleared`, `broker`, `door2`, `onscaffold`)
- **SEES:** A busy orange-lit market of skull shelves and lanterns, with light shafts from the left. The player is at
  the bottom left. A crouched needle-necked figure stands mid-right. A big title reads "THE HUNGRY LANTERNS /
  Lantern Street, day 2 of 49". The HUD shows the heart and HP, three cyan diamonds, "C EMBERS: VAULT", "0 JOSS",
  a "CRAVING" bar, and in the top right a mask slot labelled "MASK WORNEMPTY".
- **UNDERSTANDS:** It is a fight room. The needle-neck is an enemy. The light is warm lanterns plus a cold sky shaft.
- **DOES:** Walks right and attacks. The needle-necks die well, with clear hit sparks and damage numbers.
- **Confusion and danger misreads:**
  1. **The Lantern Moth is camouflaged.** It is an orange glowing thing in a room full of orange glowing lanterns
     (`f2-e`, at about (990,300)). I took 6 HP from it before I knew it was an enemy. It then hovers about 100 px up,
     out of single-jump reach (a double-jump attack can reach it), and comes down only to dive. I found the counter
     only by reading info data.
  2. **A second wave with no announcement.** After the first three die, a Bone Broker, another needle-neck and two
     moths appear (`cleared.png`). Nothing says "wave 2" and no enemy count is shown.
  3. **The Bone Broker on the scaffold.** It walks the high skull scaffold, a dark silhouette on dark wood, and throws
     magenta cards. The telegraph reads well (`bk-grid`), but I could not find a way up. A double jump peaks about
     88 px up and the scaffold top is about 144 px above the floor (y 116 against a floor at y 260). The stall
     awnings look like steps but are not solid where I tried them. In run 2 I found by luck an intermediate ledge
     near x≈971, y 180, that lets you climb (`onscaffold.png`). There is a way up, but nothing in the art makes the
     step readable. **I was stuck here for about 3,200 ticks, and both runs 1 and 2 died to this enemy.**
  4. **The door gives no feedback while it is locked.** The glowing lattice door at the right shows no prompt and gives
     no message such as "clear the room first". I walked to it twice and pressed E with nothing happening (`door2`).
  5. The HUD words Joss, Craving and "Embers: Vault" are never explained. Craving fills slowly with no explanation.
- **After the clear:** The toast "A light hangs where they fell." is good. You collect the joss light by touching it.
  The door then shows "E Enter / A BOON OF FIRE". That is a good preview.

### Shrine, day 3 (`r2a`, `shrine-mid`, `shrinezone`, `boon`)
- **SEES:** A symmetric shrine, a swinging brazier, an altar under a light shaft, and a blue door on the right.
- **UNDERSTANDS:** The brazier looks like the reward, so I jumped at it and attacked it. Nothing happened.
- **DOES:** The "E Take" prompt only appears in a narrow strip (x≈290 to 346) in front of the dark altar. Walking past
  at x 272 showed nothing.
- **First boon choice (`boon.png`):** "THE LIGHT OF FIRE. Choose one. It stays until this life ends." It offers three
  cards (Pyre Step / DASH, Ember Vault / SPECIAL RARE, Kindling Strike / ATTACK). The description box is readable.
  Minor: all three cards use the same flame icon, so you can only tell them apart by reading. No confirm key is shown.
- **Exit:** At the shrine door the prompt appeared late. My first E press (x 580) did nothing, and the prompt only
  showed after I stepped 5 px left. Walking right past the door puts the player half off-screen at the room edge
  (`shrinedoor.png`).

### Day 4 room and death (`r3a`, `death-grid`, `death3`, `death4`)
- **SEES:** Fountains, two needle-necks with glowing bellies (these read better), and a moth.
- **Death:** The world desaturates to a dither, then "Taken by burning paper." on black, then "The lights of the six
  realms" with six coloured stars. **No button prompt appears.** It moves on by itself after about 6 s. Then you
  "surface in the pool" at the hub and Bo says "One bead." On a fast second death Bo says "You came back faster.
  Day 2. That's not the same as getting further." That is excellent reactive writing.
- **Confusion:**
  - There is no run summary. I earned 3 Merit (seen in save data), but nothing on screen says so, and the hub HUD does
    not show Merit.
  - The hub header says "1 BEAD" after the first death, but the save shows 0 beads. If BEAD means deaths, say so.

### Rest room, day 10 (`garden`, `censer2`)
- The single card "Sleep / Restore 40% of your health." **overflows its description box.** The box is the width of
  the card and the text runs past its right border.
- The header still says "Choose one. It stays until this life ends." over a one-off heal.
- The toast "You sleep. 0 health." appears when you are at full HP.
- In the top centre, the "PULL 1" label sits on top of a ceiling-rubble graphic and is hard to read.

### Elite room, day 11 (`elite`, `bm3`, `bm-boon`)
- A vertical room. The reward reads "E Take the light / A STRONG ONE WAITS. A BOON OF FIRE", and its text runs over a
  lantern.
- **The boon card shows "Attacks apply Burn (burn stacks per hit undefined, burn damage mult undefined)."** After I
  picked it, the run lists the boon as `kindling_strike:undefined`. This is a data bug the player can see. (The elite was killed with `kill-all`, but the card text is static and does
not depend on how the elite died.)
- The way out of this room is not visible from the floor. I used `warp` to find it.

### Shop, day 14 (`shop1`, `shop2`). Reached by day-jump; the itinerary marks this room as a stand-in.
- **SEES:** A balance-scale sign on the fountain, with two prompts stacked on top of each other: "E Rest" and
  "E Trade / A PAWN-STALL". Which one does E do? It opened Trade, while the game reported the zone as `rest:censer`.
- The shop uses the boon-card layout and copy: "THE LIGHT OF EARTH / Choose one. It stays until this life ends." It
  shows prices (120 / 120 / 60 JOSS). With 0 Joss, nothing is dimmed and nothing marks the cards as unaffordable.
- Pressing confirm closes the whole panel with the toast "Not enough Joss." "Rice and water" is food, yet the copy
  says it stays until this life ends.

### Boss, Mother of Hunger, day 16 (`boss0`, `boss-grid`, `bosshit2`, `bossp`, `bossph2`, `bossdead`, `bossafter`)
- **SEES:** A huge ribbed belly-dome with a skull head and long arms, a name bar along the bottom, and magenta-outlined
  hands and mouth as telegraphs. The art is strong and the magenta telegraphs read well.
- **Where is the player:** On arrival the player stands in the left corner over a yellow skull shelf and is easy to
  miss. Inside the dark belly the player is only the cyan scarf (`bossph2`).
- **Confusion:**
  1. Ground attacks on the belly do **0 damage and give no feedback**. The swing arcs land on the body and nothing
     happens. Only jump attacks on the hands hurt it.
  2. The boss **healed from 1,399 to 1,531 HP** while I fought, with no visible cue. God mode was on, so a bite that
     would have shown as HP loss on the player may have been hidden.
  3. After the bar reached 0 (I used `boss-hurt`, so this may be a side effect of the cheat), an empty bar stayed on
     screen. A small glowing figure appeared, and I had to strike it to end the fight, with no prompt.
  4. There is no victory moment. The only sign was the toast "40 Merit, a Bead, Incense." when I took the spiral.

### Realm change and Naraka (`realm2-grid`, `realm2b`)
- The dive card "THE BURNING AND THE FREEZING / Day 17 of 49. Heat first. Then the cold." is good. The Craving bar
  becomes "IRE" with no explanation.
- In the foundry the ox-skull warden reads as a dark silhouette against the forge mouth, which is good.

### First fork with two doors, day 18 Crucible Chain (`d18`, `d18shrine`, `fork2`, `fork-zoom`, `forkC-z`)
- **SEES from the floor:** A lava pit, a shrine plate at the right, and **no exits anywhere on screen.** The two doors
  sit about 175 px above, reached by climbing swinging cauldrons. The camera never shows them until you are up there.
- **SEES at the doors:** A gold lattice door with a square glyph, and a blue door with a star. The **gold door is the
  "dull" choice**, whose label reads "JOSS, TO +1 PULL". That label is cryptic, and "+1 PULL" is never explained. The
  blue door is "A BOON OF SKY". The gold one looks like the premium choice, which inverts what bright and dull are
  meant to mean.
- **UNDERSTANDS:** The prompts only appear when you are right in front of a door, and only after a short delay.
- Lava: with god mode on I stood in it with no visible effect, so I cannot say whether it hurts. Either way it reads as
  deadly.

## Edge exit: rechecked, not a bug without cheats
In run 3, with `god` and `kill-all` active, holding right passed through 7 rooms (day 2 to day 9) with enemies still
alive. I repeated this with no cheats (`edge-c-final.png`): the player stops at x 1266 and the toast says "The way is
shut while they hunger." So room gating works, and the walk-through only happens under cheats. This is a note for the
tools owners, not a game finding. Two things still apply without cheats:
- The "way is shut" toast only appears when you walk into the edge. Pressing E at the glowing door says nothing.
- The player stands half off-screen at the right edge.

## Positives
- The title, hub and boss art are a clear step up. The rim light keeps the player readable when they are on a lit
  background.
- The magenta telegraphs on the Bone Broker cards and the boss hands and mouth are the most readable danger language
  in the game.
- The NPC writing is strong (Bo, Wen, Tsel, Kaal), and the death screen has real mood.
- The boon cards and door previews ("A BOON OF FIRE") give good choice information once you find them.

## Ranked findings (severity, fix)
1. **MAJOR. The Bone Broker on the Lantern Street scaffold is a wall for a new player.** Fix one of two ways. Make the
   step up readable: a solid lit plank or crate stair near x 960 to 980, drawn in the same top-edge highlight as
   walkable tops. Or keep day 2 enemies on the floor and save the scaffold broker for later rooms.
2. **MAJOR. The Lantern Moth hides among the lanterns.** Give it a non-lantern accent, such as the magenta telegraph
   hue or a pale rim, and a wing flicker. Dim or desaturate decorative lanterns near its idle height.
3. **MAJOR. "undefined" shows in the elite Kindling Strike card, and the boon is stored as `kindling_strike:undefined`.**
   Fix the elite or variant boon data (rarity, burn stacks and burn multiplier), and add a check that card text never
   contains "undefined".
4. **MAJOR. The fork doors are invisible from the floor (Crucible Chain, day 18).** Show the doors when the room opens
   (a camera pan or an arrow at the screen edge). Light the cauldron route. Make bright and dull read as such: the dull
   joss door should not be the shiny gold one. Spell out "+1 PULL".
5. **MAJOR. The boss's damage rules cannot be read.** Ground hits on the belly do nothing and give no feedback. The
   boss heals without a cue, and the finisher figure has no prompt. Add a "no damage" clink or spark on invulnerable
   parts. Show the heal with a pulse on the bar and a feeding animation. Add a hint at the finisher. Add a victory
   banner when the boss dies.
6. **MAJOR. The first descent is unguided.** Have Bo or Wen say "the gate is east" or similar. Show the gate prompt or
   a lit marker from mid-hub. Make sure the camera keeps the player inside the frame at the gate and at room edges.
7. **MINOR. Shop copy and state.** Give shops their own header, not "It stays until this life ends". Dim unaffordable
   cards. Keep the panel open with "Not enough Joss". Separate the stacked Rest and Trade prompts.
8. **MINOR. Rest card text overflows its box.** Fix the box width. Fix the copy ("Choose one" for a single card). Fix
   the toast "You sleep. 0 health." at full HP.
9. **MINOR. Day 1 on the dive card, Day 2 in the first room.** The hub gate toast also stays on during the dive. And
   the white flash fills the whole screen.
10. **MINOR. HUD labels.** Joss, Craving, Ire, "Embers: Vault" and "PULL" are never explained. "MASK WORNEMPTY"
    collides. "PULL 1" sits on top of the ceiling art. "1 BEAD" in the hub does not match the save, and Merit is not
    shown in the hub. There is no run summary after death.
11. **MINOR. Station panel footer.** It is too dim and names no keys. The selected row is not highlighted, and the
    destructive "Let every lamp down" is the brightest line.
12. **MINOR. Prompts appear late and in narrow zones.** This applies to the shrine "Take" and to doors. My first E at
    the shrine door did nothing.
