# Combat moves

Beyond a single swing, the hero has a ground string that keeps going while attack is held, a launcher that throws
an enemy into the air, three air swings that end in a spike, a plunge, a flip kick and a dash-jump. Each is a
key combination or a key pressed in a particular state, so each needs its own proof: the plain key alone does
something else.

## Sub-features

- `combat-hold` keeps swinging while attack is held: hit 1, hit 2, the finisher, then hit 1 again.
- `combat-launch` throws a walking enemy into the air with up + attack and carries the hero up after it.
- `combat-air` swings three times in one airtime; the third spikes a launched enemy into the floor.
- `combat-plunge` drops on an enemy with down + attack in the air, and gets past a front shield.
- `combat-kick` flips up and forward with the special in the air, for 1 Ember, once per airtime.
- `combat-dashjump` jumps out of a ground dash and keeps most of its speed.

## How to get to it (user POV)

- Be in a run room (see `hub.md` for the gate). The moves that need no target work in any room.
- Hold attack (`X`, `J` or the left mouse button) to keep swinging.
- Hold up (`ArrowUp` or `W`) and attack on the ground to launch. Keep up held to follow the enemy.
- Attack in the air, up to three times. Jump, double jump or a flip kick gives the swings back.
- Hold down and attack in the air to plunge.
- Press special (`C`, `I` or right click) in the air for the flip kick.
- Press jump during a ground dash for the dash-jump.
- Gamepad: X attacks, A jumps, B dashes. Not drivable from here.

## Driving it with fnd

Preconditions:

- Baseline, then the `hub-gate` steps of `hub.md`: the hero is in `lantern_street` on day 2. With seed 7 on a
  save's first run the first wave is two Needle-Necks (ids 1024 at x 456 and 1025 at x 808, 60 hp each) and a
  Lantern Moth (id 1026). On another save read the ids from `fnd info enemies` and use them in the commands.
- `combat-hold`, `combat-air`, `combat-kick` and `combat-dashjump` need room and no enemy in reach. The Light
  Shrine on day 3 is calm (`run-day.md` gets there); a cleared room works too.
- `combat-plunge` against a shield needs the Bone Broker of `lantern_street`'s second wave, on the walkway
  (`run-day.md` has the climb).

- **Control: a plain hit does not lift.** Run
  `fnd hold ArrowRight --until 'i.enemies.some(e => e.id === 1024 && e.x - i.player.x < 34)' --max-ticks 600`,
  then `fnd press KeyX --hold 2 --after 0`. `fnd until 'i.enemies.find(e => e.id === 1024).y < 280' --max-ticks 30`
  must fail (exit 1): the enemy stays at `y: 288`, and its `hp` goes from 60 to 50.
- **Launch.** Run `fnd key down ArrowUp`, then `fnd press KeyX --hold 2 --after 0`.
  `fnd info shell.play.combat.atk` reads `"launch"`. Run
  `fnd until 'i.enemies.find(e => e.id === 1024).y < 248' --max-ticks 30`: it is met after 24 ticks, the enemy is
  40 px or more above the street in `state: "hurt"`, its `hp` is 12 lower, and `fnd info player` shows
  `state: "rise"`, `grounded: false`: the hero went up after it. `fnd shot launched` shows both in the air.
- **Air string and spike.** With up still held, run `fnd press KeyX --hold 2 --after 3` up to ten times and read
  `fnd info shell.play.combat.atk` after each: `"air"`, then `"air2"`, then `"air3"` (one swing lasts more than
  one press, so a name repeats). The enemy loses 10, 10 and 16 hp. After the third swing it drops fast (35 px in
  5 ticks) and the landing takes 12 more. Run `fnd key up ArrowUp` and `fnd until 'i.player.grounded'`.
- **The whole juggle on a fresh enemy.** Walk to the second Needle-Neck:
  `fnd hold ArrowRight --until 'i.enemies.some(e => e.id === 1025 && Math.abs(e.x - i.player.x) < 34)' --max-ticks 600`.
  Run `fnd key down ArrowUp`, `fnd press KeyX --hold 2 --after 0`,
  `fnd until 'i.enemies.find(e => e.id === 1025).y < 248' --max-ticks 30`, then the air string above. Its `hp`
  reads 48, 38, 28, 12, and it is gone from `fnd info enemies` before the hero lands: 60 hp in one juggle.
- **Hold to swing.** With no enemy in reach, run `fnd key down KeyX`, then `fnd step 5` and
  `fnd info shell.play.combat.atk` twelve times. It reads `c1`, `c2`, `c3`, then `c1` again within 60 ticks. Run
  `fnd key up KeyX`. Control: `fnd press KeyX`, then `fnd step 20`: `atk` is `""` after one `c1`.
- **Three air swings.** Run `fnd key down Space`, `fnd step 4`, then `fnd press KeyX --hold 2 --after 5` up to
  five times, reading `shell.play.combat.atk` after each, until it reads `air3`: here `air`, `air2`, `air2`,
  `air3`, `air3`, with the hero landing during the last. Run `fnd key up Space`.
- **Flip kick.** Run `fnd press Space --hold 14 --after 0`, note `fnd info shell.play.combat.ember` (3) and
  `fnd info player`, then `fnd click right --hold 2 --after 2`. `shell.play.combat.atk` reads `"air_vault"`,
  `ember` is 2, and after `fnd step 12` the hero is 45 px higher and 36 px further on with `vx: 183` and
  `state: "vault"` (`fnd shot flip-kick`). A second `fnd click right` in the same airtime changes nothing:
  `ember` stays 2. Control: the same jump with no click comes straight down where it started.
- **Dash-jump.** Control first: `fnd key down ArrowLeft`, `fnd step 20`, `fnd press Space --hold 4 --after 0`:
  `fnd info player.vx` is -140. Run `fnd until 'i.player.grounded'`, `fnd step 20`. Then
  `fnd press ShiftLeft --hold 2 --after 0` (`player.state: "dash"`, `vx: -432`) and
  `fnd press Space --hold 4 --after 0`: `state: "rise"`, `vx: -346`. Run `fnd until 'i.player.grounded'` and
  `fnd key up ArrowLeft`. The dash-jump covered 137 px against 60 for the running jump.
- **Plunge past a shield.** Standing on the walkway beside the Bone Broker, three swings from the front raise
  `fnd info shell.play.combat.stats.blocks` and leave `hits` and the broker's `hp` alone. Then hold the direction
  toward it (`fnd key down ArrowLeft` or `ArrowRight`), `fnd press Space --hold 14 --after 0`, release the
  direction, `fnd key down ArrowDown`, `fnd press KeyX --hold 2 --after 2`, `fnd key up ArrowDown`.
  `fnd info player.state` reads `"plunge"`. After `fnd until 'i.player.grounded'` the broker has lost 12 to 24 hp
  and is in `state: "stagger"`. A pass where the down + attack comes after the hero has landed is an ordinary
  swing: on a staggered broker it lands for 10.
- **Proof.** For each move: `shell.play.combat.atk` naming it, the enemy's `y` or `hp` (or the hero's `vx`, `y`,
  `ember`) before and after, the control beside it, and a shot at the top of the move.

## Gotchas

- A hit freezes the room for a few ticks, and a critical hit for 10. The tick counter runs on, so a swing pressed
  on a fixed beat can land late or be the only one that lands. On the first launch here a critical air hit left
  room for two swings, not three, before the pair landed. Read `combat.atk` after every press.
- `player.state` does not name these moves: it reads `atk2` during the launcher and `air_attack` for all three air
  swings. Assert on `shell.play.combat.atk`.
- A spiked enemy that dies when it hits the floor is not counted in `shell.play.combat.stats.kills`. Assert that
  it is gone from `fnd info enemies`.
- Up is also an interact key. Holding up beside a reward light, a door or a person triggers that as well.
- A key left down by `fnd key down` stays down across commands. Always send the matching `fnd key up`; a held
  `ArrowUp` turns every later ground swing into a launcher.
- The Ember spent on a flip kick comes back over time, so read `ember` right after the click.
- The Bone Broker turns to face the hero and backs away. A dash through it lands one swing on its back before it
  turns (90 to 80 hp here); the plunge is the reliable way in.
- Not driven when this file was written: the special on the ground (the vault), a fourth air swing being
  refused, the launcher on a flyer or a heavy enemy, the dash on a mouse side button, and the other two weapons.
