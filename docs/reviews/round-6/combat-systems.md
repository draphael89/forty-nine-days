# Round 6 critic report: combat and systems

Critic: COMBAT + SYSTEMS (action-roguelite combat designer lens). No game file was edited.

## Method

I drove the committed R5 tree (61bb711) tick by tick through `window.__game` on SwiftShader. All scratch scripts, logs and strips are in `out/review-r6/combat-systems/`:

| Script | What it does |
|---|---|
| `lib.mjs` | The round-4 driver |
| `prep.mjs` | Takes a weapon through Kaal's panel and the Descent Gate, writes boons and masks into the run, then calls `cheat('day')` |
| `r1*.mjs` | Round-4 regression |
| `realm.mjs` | Real run days with three bots: stand still, hold Right and mash, chase and mash |
| `ttk.mjs`, `pack.mjs` | Isolated kills, with god on |
| `stprobe*.mjs`, `stuck.mjs` | Statuses on real enemies |
| `masks.mjs` | Masks and skills |
| `affl.mjs` | Afflictions |
| `itin.mjs` | Pacing |
| `d17*.mjs` | The naraka wall |

**Units.** "k" means loop ticks after the first scripted input, hitstop included. Labels:

- **CODE**: read from source.
- **EST**: my estimate.
- Unlabelled numbers are measured.

**Not checked:**

- Real-time play with a human hand.
- Audio.
- The four bosses, apart from confirming they load.
- Elites and Vows.
- The Echo.
- Hawk, Monkey, Lotus and Fisher masks (locked by default).
- The Wayside Lamp (the cast was never accepted; see M7).
- Weapons 2 and 3 outside preta.
- Joss income from a fully played realm, since `kill-all` drops no Joss.

## How the harness handles boons, masks and weapons

There is no direct path for any of the three:

- **Boons.** `cheat('boon', id)` is still a stub. It returns `{ error: 'boons come from the run ...' }`. I gave boons by pushing into the run's `boons` array, which `cheat('hud', {})` returns by reference, and then re-entering the day. The room rebuilt the modifiers: `systems.mods` showed, for example, `{"atkBurn":2,"burnDamageMult":2,"burnDeathDamage":40}` for Kindling Strike Radiant plus Lamp Oil Radiant. This exercises the real boon path, not the offer UI.
- **Weapons.** `cheat('day')` always starts a run with the Ferry Pole. I took the Sickle-Moons and the Millstone through Kaal's panel in the hub (`cheat meta`, warp `npc:kaal`, interact twice, choose), then the Descent Gate, then `cheat('day')`.

## Verdict

The base kit kept its round-4 gains: the chain from recovery, finisher knock and lift, hitstun 30, a block that stops, and moths that bite. Most of the R5 systems layer does not work on real enemies.

**Status boons break the game.** Every Attack boon that applies a status (Kindling Strike, Frostbite Edge, Temple Chime) freezes the struck enemy in `hurt` for good: more than 600 ticks after one hit, against 23 ticks without the boon. No status ever ticks: `statusDamage 0`, `chimes 0`, `freezes 0`, `blasts 0` in every run. With those boons the game becomes a stun-lock, and the build layer the run is designed around (Burn, Chill, Resonance, three of the four Unions) is dead.

**The first naraka room cannot be played.** In Foundry Floor (day 17) the furnace mouth is drawn as an open doorway but is solid for the hero. It blocks both enemies and the exit door, while the Warden patrols inside it.

**Pressure is uneven.** Preta is still low: a mash bot takes 0.8 to 2.3 damage per second. Naraka is hard once the wall is bypassed: 5.3 DPS standing still next to the Warden and Linewright. Deva punishes mashing (the Sentinel killed the mash bot in 15 to 18 s) but is fair to dodging: a dash-on-windup bot killed the Sentinel and lost 32 HP in 20 s.

**Ire is invisible.** It decays from 12 to 0 within 3 s of every hit, so the 50 threshold is unreachable in normal play.

**The Sickle-Moons fall apart when mashed.** Holding attack locks movement and the string loses contact (3 necks in 294 ticks). With pauses to step back in, they are on par with the pole (167 ticks).

**Pacing drifts.** Boon picks on the default path range from 12 to 23 by seed (the lock asks for 12 to 16), and a run sees 0 or 1 rest.

Round 4 scored pressure 3/10. It is 4/10 now, and combat and systems overall is 4 because of the two blockers.

## 1. Round-4 regression (Lantern Street, seed 7, the same method)

| R4 item | R4 measured | R6 measured | Status |
|---|---|---|---|
| F1 string contacts, mashing every 5 ticks | k6 / k27 / k56 | k6 / k20 / k41 | fixed (`r1-A.log`) |
| F1 first Needle-Neck kill (60 HP, 6 hits) | k143 | k113 | fixed, still 6 hits |
| F2 enemy hitstun across the string | 14 (left hurt mid-string) | stays `hurt` k6 to k71, through the whole string | fixed |
| F3 finisher knock / lift / hitstun | 14 px, no lift, 14 | 15 px over 14 ticks, 3 px lift (y 288 to 285), hurt for 30 ticks | fixed (`A-fin-strip.png`) |
| F4 punish after a dodge (stuck neck x2) | 20, then 10, 18 | 20, 20, 36 = 76 (k68 / k83 / k103) | fixed (`r1-E.log`) |
| F7 moth attacks the hero | 0 hits in about 60 s | 3 of 9 hurts in 15 s next to the first neck were moth bites (8 dmg) | fixed |
| F8 broker block feedback | 0 hitstop | 10 hitstops on 0 damage; the broker backs off to throw range (x380 to x579) while the hero chases | half fixed |
| F8 broker flank | impossible on foot | 6 dash-past trials: 0 damage; a plunge from above also 0 (bot alignment, PLAUSIBLE) | open |
| F11 bite cadence | 141 ticks | about 100 ticks (bites at k53, 188, 297, 408, 500, 659, 770, 862) | fixed |
| Stand still next to one neck | 4.3 DPS, dead at 22 s | 84 HP in 15 s, about 5.6 DPS incl. the moth; alive at 16 HP | slightly harder |

## 2. Weapons (Lantern Street run day 2, god on, a chase-and-mash bot taps every 4 ticks)

| Weapon | Press to first active tick (CODE) | One neck: first hit to kill | 3 necks: clear time | Hits / damage |
|---|---|---|---|---|
| Ferry Pole | 6th tick (100 ms) | 93 ticks, 5 contacts | 170 ticks | 16 / 208 |
| Twin Sickle-Moons | 4th tick (67 ms) | 175 ticks, 7 contacts in about 13 swings | 294 ticks | 21 / 182 |
| Millstone | 13th tick (217 ms) | one `ml2` contact (72 on a stuck neck) | 111 ticks | 6 / 180 |

**Bot control** (`pk2-*`, `pk3-*`). Moving the bot's standoff from 26 px to 14 px changed nothing, because a mashed string locks horizontal input. Tapping attack only every 9 ticks, with a 12 px standoff, lets the hero step back in between strings. Then:

| Weapon | 3 necks, mashed every 4 ticks | 3 necks, every 9 ticks with re-closing |
|---|---|---|
| Ferry Pole | 170 ticks | 179 ticks |
| Twin Sickle-Moons | 294 ticks | 167 ticks |

The sickle is fine for a player who pauses and steps in. Mashed, each hit pushes the neck about 6 to 8 px (knock 40 px/s, hitstun 12) against a 4 px lunge. The next blade then passes 2 to 4 px short at reach 26, and every second hit whiffs (`ttk-sickle-strip.png`). Mashing is the first thing a new player does with a "fast" weapon.

`A-fin-strip.png`: the pole finisher reads well (smear, spark, knock, lift). The struck neck is still a solid white silhouette for 2 frames, so R4 F12 is not changed.

## 3. Pressure per realm (real run days, seed 1002702602, no god)

| Day / room | Roster | Stand still 25 s | Mash bot | Note |
|---|---|---|---|---|
| 2 preta Lantern Street | 2 necks, moth, then a wave of 4 | 0 damage (enemies never come to the door) | 4 hurts in 25 s, 0.8 DPS taken; 3 kills | Neck TTK 77 to 107 ticks |
| 8 preta Mirage Fountain Court | neck, broker, moth | n/a | 7 hurts, 2.3 DPS taken; the broker was never damaged | |
| 17 naraka Foundry Floor | Ox-Skull Warden 160, Linewright 110 | 0 from the spawn | **0 hits either way** | **The hero cannot pass the furnace mouth** (see B2). Teleported past it to x500: standing still costs 5.3 DPS (hits of 18 to 22 about every 180 ticks, `ire.log`), and the mash bot kills the Warden in 248 ticks while taking 2 DPS (`nar-hot.log`) |
| 21 naraka (same room) | identical roster and HP | | | No scaling from day 17 to day 21 |
| 25 naraka Ice Plain | 2 Lotus Penitents, 70 HP | 3.6 DPS standing beside one (3 x 12 in 600 ticks, `nar-pen.log`) | 0 hurts: the bot killed the nearer one in 145 ticks; the other is on a ledge | Penitents fight when you are close |
| 33 deva Terrace Garden | Sentinel 200, Halo Singer 70, Garland 60 | 36 damage (12 per about 320 ticks) | **dead at 18 s**; 7 hurts, six of them 20 at a steady 128 to 140 ticks | |
| 37 deva Gate of Dusk | Sentinel 200, Halo Singer 70 | n/a | **dead at 15 s**; 60 damage dealt to the Sentinel. A dash-on-windup bot lived 1200 ticks at 74 HP and killed the Sentinel (one 20 from the Sentinel, one 12 from the Singer, `nar-deva.log`) | Sentinel damage 20 matches `deva/data.js` |

So the curve, for a player who reaches the enemies, is about 1 to 2 DPS in preta, about 2 to 5 in naraka, and about 1.6 (dodging) to 6.6 (mashing) in deva. Preta is the soft one. Rosters and HP are identical between days 17 and 21 and between days 25 and 27, so nothing ramps inside a realm.

## 4. Boons, statuses and Unions

**Mods bind correctly.** These are the `systems.mods` values after a re-entry:

| Boons (Radiant unless marked) | `systems.mods` |
|---|---|
| Kindling Strike + Lamp Oil | `atkBurn 2, burnDamageMult 2, burnDeathDamage 40, burnDeathRadius 48` |
| Frostbite Edge + Glacier Heart | `atkChill 2, frozenF 180, shatterMult 5` |
| Temple Chime + Ringing Vault | `atkResonance 3, chimeDamageMult 2, specialChimeDamage 30` |
| Stone Fist | `heavyBonusPct 120, heavyWeight 2` |
| Empty Hand + Kindling Strike (common) + Funeral Sky | `markEveryNth 4, critMult 3, critBurn 2, burningCritBonusPct 25` |

**What they did in play.** These are 3-neck clears, mash bot, god on (`pk-*.log`):

| Build | Clear (ticks) | Damage | Status stats |
|---|---|---|---|
| none | 170 | 208 | all 0 |
| Kindling Strike + Lamp Oil | 184 | 208 | statusDamage 0, blasts 0 |
| Frostbite Edge + Glacier Heart | 184 | 208 | freezes 0, shatters 0 |
| Temple Chime + Ringing Vault | 184 | 208 | chimes 0 |
| Empty Hand + Kindling + Funeral Sky | 184 | 208 | marks 4, crits 0 |
| Stone Fist | 129 | 210 | (a flat multiplier: works) |

**One hit, then watch the target for 600 ticks** (`stuck.mjs`, `stuck-*.log`, Radiant):

| Boon | Needle-Neck after one 10-damage hit |
|---|---|
| none / Stone Fist / Empty Hand | `hurt` k5 to k28, then approach, bite, its normal cycle |
| Kindling Strike / Frostbite Edge / Temple Chime | `hurt` from k5 **to the end of the 600-tick window**, and it drops out of `systems.statuses` |

**Diagnosis (CODE, confirmed by the measurements). This is a field-name collision.**

- `Enemy` uses `this.st` as its ticks-in-state counter: `enemy.js` lines 69 and 102 set `this.st = 0`, line 175 does `this.st++`, and line 217 checks `if (this.st >= dur) ... go('approach')`.
- The systems' status record also lives on `t.st` (`status.js stOf`: `if (!t.st) t.st = {...}`).
- A hit that lands on the tick an enemy entered `hurt` (`st === 0`) replaces the counter with an object. `this.st++` then turns it into `NaN`, `NaN >= dur` is never true, and the enemy stays in `hurt` forever.
- Every state change writes `this.st = 0`, which erases any status record. So nothing ticks, `statusInfo` drops the enemy from `systems.statuses`, and the Mark from Empty Hand is wiped before the crit roll reads it (`marks 4`, `crits 0`).
- No enemy file reads `stHold` / `stSlow` at all (grep: 0 hits under `src/game/enemies/`), so Chill slow, Freeze and Grounded would not act on real enemies even after the rename.

STATUS.md's open item "enemy status hooks" is exactly this, and it now ships as a soft-lock.

**Unions.** Funeral Sky bound but proc'd nothing, because Burn and crit both failed. Steam Wake and Thunder of Bells cannot trigger without Burn+Chill and chimes. Monsoon Field was not measured. Unions can only be offered after Link 6, which `itin.mjs` shows as union days in every seed (1 to 5 per run). Without Link 6 those days fall back to Merit.

## 5. Masks, skills and verbs (`masks.mjs`)

| Mask, skill or verb | Lock | Measured |
|---|---|---|
| Gore (Ox) | charge 96 px / 18 f, 28 dmg, super armour, cd 480 | x380 to x476 = 96 px, matches; 28 to each of 3 necks (84 total); press to idle about 55 ticks; cd 480 |
| Swap strike | cd 300 | 25 to each of 3 necks; `swapCd` 299 on the next tick; i-frames granted |
| Swap pressed during Gore | n/a | **dropped**, not buffered (swaps 0) |
| Wayside Lamp pressed right after the swap strike | n/a | **dropped**: `skills` stayed 1 and the lamp never appeared |
| Stillness | hold Down 30 f, reveal 0 to 96 over 60 f | reached at k40, revealR 16 / 48 / 80 / 96 at k40 / 60 / 80 / 100. Matches |
| Let Go | 10 Joss/s as bait | over 120 f: `letGo` 8 but Joss went only from 2 to 1. The bait lands 6 px ahead of the feet and the hero picks it back up (PLAUSIBLE) |

## 6. Afflictions (`affl-*.log`)

| Affliction | Lock | Measured |
|---|---|---|
| Frost (naraka cold) | +10/s standing outside warm light, Frozen at 100 for 60 f, -20/s moving | +10/s exactly; Frozen at 10 s for 60 f (`frozenT 58` one second later), then it rebuilds; moving clears it within 1 s. Correct, though a player standing to fight is never "standing" while swinging (`p.atk === 0` is required), so it only bites people who wait |
| Ire (naraka) | +12 per hit taken, threshold 50, decay 10/s after 60 f without attacking | `cheat('hurt')` gives Ire 0 (it bypasses `onHurt`). Real hits next to the Warden and Linewright (`ire.log`): every hit gives +12, and Ire is back to 0 within about 180 ticks. Hits came every 180 to 240 ticks, so Ire peaked at 12 while HP fell from 100 to 20. **The threshold (50) needs 5 hits inside about 4 s, which only happens just before death.** The damage-x1.3 and revive rules are never seen |
| Drowsiness (deva) | +20 per pollen touch | Reached 14 within 40 ticks next to the Garland Swarm (one touch, partly decayed), then decayed at 8/s; no second touch in 600 ticks under god. Sleep was not reached |
| Craving (preta) | false Joss, greed at 300 | Greed (300 Joss) was not reached in any measured run; `falseJoss` 1 per room entry; `kill-all` drops no Joss. Joss at the end of a full preta realm was not measured |

## 7. Pacing across a run (`itin.mjs`, 5 seeds, door 0 every day)

| Seed | Boon days (door 0) | Best path | Union days | Elite | Shop | Rest | Heal | Joss | Stand-in rooms |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 14 | 22 | 5 | 3 | 3 | **0** | 4 | 7 | 10 |
| 7 | 12 | 20 | 5 | 3 | 3 | 1 | 6 | 4 | 10 |
| 42 | 19 | 27 | 3 | 5 | 3 | 1 | 1 | 3 | 10 |
| 1002702602 | 18 | 24 | 2 | 4 | 3 | **0** | 3 | 6 | 10 |
| 99991 | **23** | 27 | 1 | 3 | 3 | **0** | 2 | 3 | 11 |

**Picks.** The lock's `picks_per_full_run` is 12 to 16. The default path gives 12 to 23 and the best path 20 to 27, so seeds differ by about 2x in power.

**Healing.** Two runs in five see a rest at all, and heals range from 1 to 6. HP carries through 46 rooms, and deva deals 6 to 7 DPS.

**Joss.** Kills give 1 to 3 Joss and a Joss room gives 60 (CODE). Shops sell a boon for 120 to 180 or a heal for 60, one shop per realm. EST: about 14 rooms x 4 kills x 2 + 60 x 2 is roughly 230 Joss per realm, so about one boon or three heals per shop. Whether Greed (300, preta) is ever reached depends on carry-over that I did not measure.

**Stand-ins.** 10 to 11 of 48 days are stand-in rooms. On seed 7 these include preta Lantern Street and Bone Market inside naraka's cold half (days 26 and 28).

## Findings and exact changes

### Blockers

**B1. Status boons stun-lock enemies forever and never tick.** Measured as above.

Changes:
1. Rename the enemy's state timer: `this.st` becomes `this.stT` in `enemy.js`. Check `naraka/entity.js` and `deva/entity.js` for the same name.
2. Make every enemy `update()` multiply its speed by `this.stSlow ?? 1` and skip its brain while `(this.stHold ?? 0) > 0`.
3. Add a gate: one Kindling Strike Radiant hit on a real Needle-Neck must leave `hurt` within hitstun+2 ticks, and take 2 stacks x 2 damage x 2 (mult) = 8 every 30 ticks for 180 ticks: 48 Burn damage, leaving a 60-HP neck hit once for 10 at 2 HP.
4. Add the same gate for Chill (5 stacks leads to Frozen 180 f, then a finisher does x5) and Temple Chime (2 hits at 3 Resonance each make a chime of 30).

**B2. In Foundry Floor (naraka day 17, the realm's first room; also day 21 on seed 1002702602), the furnace mouth is solid for the hero.**

- With a run-up the hero stops at x404 (its right edge at x416), wall-slides from the apex (y245), and wall-jumps back. With a double jump and an air dash it still slides at y235 (`d17-dj.png`, `wall-runup.png`).
- Teleported into x420 at any height from y240 to y140, the hero is pushed out to x486 to 490. So the solid spans about x416 to 486 and is at least 120 px tall.
- The art shows an open, glowing doorway with the Warden standing in it.
- The solid cuts the hero off from both enemies and from the exit door (x880).

Change: make the furnace mouth's floor walkable, i.e. remove the solid cells from x416 to 486 above y260. Add a room check that walks from spawn to the exit and from spawn to every enemy marker with the controller's reach.

### Major

**M1. A mashed Sickle-Moons string loses contact.** 3 necks: 294 ticks mashed, 167 with pauses to step in, 170 for the pole mashed. In `weapons.js` SICKLE_MOONS, hits 1 to 4:
- `knock [40, 0] -> [15, 0]`
- `lungePx [4,4,4,4,8] -> [7,7,7,7,10]`

Keep reach 26, which is locked. The target is a mashed 3-neck clear of 180 ticks or less.

**M2. Ire never matters.** It decays from 12 to 0 in about 180 ticks, so 50 needs 5 hits in about 4 s (`ire.log`). In DESIGN_LOCK `naraka_ire`:
- `decay_delay_f 60 -> 180`
- `decay_per_s_when_not_attacking 10 -> 4`

Then 4 hits about 3 s apart reach the threshold, as the realm's identity intends.

**M3. The step from preta to deva is too steep for a masher.** Deva: 6.6 DPS taken mashing against 1.6 dodging. Preta: 0.8 to 2.3. Preta is the problem (M4). Leave the Sentinel at 20 damage and 200 HP, because it is fair to dodging. Lengthen its swing wind-up tell from the measured 10 ticks (`gi:windup:swing` 10 in 1200) to 18, so the dodge read is learnable.

**M4. Preta pressure is still low.** 0.8 DPS taken on day 2 and 2.3 on day 8; standing at the entry door takes 0 damage for 25 s. Changes:
- Needle-Neck `cooldown_f 50 -> 30` (cadence about 100 to about 80 ticks).
- A notice radius that reaches the entry door on wave 0 (enemies within 240 px wake).
- The Lantern Moth's lamp preference `d * 0.5 -> d * 0.35` for the hero.

**M5. Status Unions and every Light except Earth's attack boon are dead in play** (a consequence of B1). Re-measure after B1 with `pack.mjs`. The expected order is Kindling+Lamp Oil, then Chime+Ringing Vault, then Stone Fist, then none. Expect each status build to cut the 3-neck clear by at least 20 % (to 136 ticks or less), as Stone Fist already does (170 to 129).

**M6. Pacing.**
- Cap boon and union rewards at 5 per realm (15 a run, inside the locked 12 to 16) in the director's door roll.
- Guarantee one rest (`hot_spring`, 30 % max HP) per realm half: days 13, 23 and 29, and 41.
- Raise a run's heal sources to at least 2 per realm.

The measured spread is 12 to 23 picks and 0 to 1 rests.

**M7. Skill and swap presses during an attack are dropped.** Swap during Gore did nothing, and Lamp right after the swap strike did nothing. Add an 8-tick skill/swap input buffer held until `canAct(p)` (mirror the dash hold from R4 F5).

### Minor

**m1. Let Go returns its own bait.** Over 120 f, 8 Joss were dropped and Joss went from 2 to 1. Drop bait at `facing * 24 px` and make the hero unable to pick up bait for 60 f after letting go.

**m2. No within-realm ramp.** Rosters and HP are identical on days 17 and 21 and on days 25 and 27. Scale enemy HP by +4 % per day inside a realm (day 16 = x1.56 preta, EST), or add one enemy per wave from the realm's midpoint.

**m3. The Bone Broker stays unflankable by a bot.** 6 dash-past trials and a plunge: 0 damage (PLAUSIBLE). Lock the facing turn behind 18 ticks after the hero crosses (R4 F8, still open).

**m4. Craving's Greed line (300 Joss) was not reached in any measured run.** This is unverified: Joss carries across rooms. Log `combat.joss` at the end of day 15 on a played run before changing it.

**m5. The struck enemy is a solid white silhouette for 2 frames** (`A-fin-strip.png`, R4 F12 unchanged). Flash to the bone highlight colour instead of white, and keep the flash out of bloom.

### Tools

- **t1.** `cheat('boon', id)` is still a stub. Add a direct grant that runs `applyBoon` plus `sys.rebuild()` so critics and gates stop pushing into `run.boons` by reference.
- **t2.** `cheat('day')` ignores the hub loadout. Add `cheat('day', n, k, { weapon, masks })`.
- **t3.** `cheat('hurt')` skips `onHurt`, so Ire, Rime Skin and Monsoon Field cannot be tested. Route it through `pc.hurt`.
- **t4.** `cheat('spawn')` knows only the preta types, and a spawned moth sits on the floor in `approach` for 818 ticks. Route naraka and deva types to their systems, and spawn flyers at y - 48.

## What is good and should not be touched

- The pole string after the R4 fixes: contacts k6 / k20 / k41, hitstun across the string, a finisher with 15 px of knock and 3 px of lift.
- The dodge-punish loop on the neck (20 + 20 + 36), Stillness timings, Frost's numbers, swap cooldown and the swap strike's 25 to each target.
- The boon modifier record (`mods`) binds every boon's numbers to the lock exactly. The bug is downstream of it.

## Scores (0-10)

| Area | R4 | R6 |
|---|---|---|
| Responsiveness | 7 | 7 (pole 100 ms, sickle 67 ms, millstone 217 ms; skill presses dropped) |
| Combo flow | 4 | pole 6, sickle 4 (mashed), millstone 6 |
| Hit weight | 5 | 6 |
| Enemy reactions | 4 | 6 without boons, 1 with status boons (B1) |
| Enemy pressure | 3 | 4 (preta 3; naraka unreachable in its first room, strong past it; deva fair to dodging) |
| Boons change play | n/a | 2 (only Stone Fist and Mark-count do anything) |
| Synergies (Unions) | n/a | 1 |
| Masks, skills, verbs | n/a | 6 |
| Afflictions | n/a | 4 (Frost right; Ire invisible; Drowsiness and Craving not reached) |
| Run pacing | n/a | 4 |
| Overall combat + systems | 4.5 | 4 |
