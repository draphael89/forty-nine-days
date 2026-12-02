# Round 6 · strict style critic · realm II (the Burning and the Freezing) and realm III (the Gilded Wilt)

Critic: style-naraka-deva. I looked at the game and did not edit it. Tree: R5 integrated, commit 61bb711.

## How the frames were made

- **Captures.** The real game through `tools/capture.mjs`, with
  `scene=room&realm=<r>&room=<id>&x=..&y=..&seed=7&nohud=1&save=0&mute=1&god=1`, `wait:60`, and the views final, albedo
  and light.
  - The naraka hero positions come from `MOOD_CAMS` in `rooms/naraka/index.js`. The cameras landed within a few px of
    those framings.
  - The deva rooms used the `FRAMINGS` in `tools/checks/deva.mjs`.
  - Each boss arena was captured as a run day after 300 ticks: day 32 is `coil_chamber`, with the Coil live; day 48 is
    `throne_of_sweet_sleep`, with Moha seated.
- **Comparison.** `tools/review/compare.mjs` ran on every capture against its S1 `_game.png` reference.
- **Further checks.**
  - Two-frame diffs for heat shimmer.
  - OKLab counts of the reserved hues.
  - The mean gap between final and albedo, which shows how much the lighting changes each frame.
- **Scratch folder.** `out/review-r6/style-naraka-deva/`:
  - `quad/<frame>.png`: final, its S1 reference, albedo and light;
  - `cmp/<frame>-board.png` and `.json`;
  - `contact-finals.png`;
  - `zoom-*.png`;
  - `shimmer-diff.png`;
  - `coil-phases.png` (the Coil at hp 2800, 1800 and 800, final and light);
  - `thr-t*-final.png` (the throne at ticks 10 to 500).

References: foundry and crucible frames against S1-foundry-floor. breaking_floor and coil_chamber against
S1-breaking-floor. ice_plain, hot_spring and wardens_kitchen against S1-ice-plain. The terrace, sky pool, bell tower,
bazaar and chamber against S1-terrace-garden. gate_of_dusk against S1-gate-of-dusk, and the throne against S1-throne.

## Verdict

**The hot half of realm II is the only part near the bar.** The foundry has a real warm light language: slag uplight,
furnace mouths that light the brick, and a pour. Its weak points are a flat, unlit grey smoke backdrop and no cool
light at all.

**The cold half is the weakest work in either realm**, covering the ice half of breaking_floor, ice_plain, hot_spring,
wardens_kitchen and the cold half of the Coil arena:
- large flat vector fills and saturated royal-blue slabs;
- half the reference's drawn detail;
- lighting that barely varies (light-view std 11 to 13 against 31 to 38 in the foundry);
- no translucent ice anywhere.

It reads as programmer art beside S1-ice-plain.

**The Coil arena splits warm and cool on a hard vertical screen seam at x = 320.** That is an explicit LOCK 4.7
violation.

**Realm III has the right composition and vocabulary**: pavilions, upswept roofs, garlands, a low far sun, and an
East-Asian paifang gate at the Gate of Dusk. Its problems:
- **Lighting:** it is close to unlit. The final view is roughly albedo plus a flat ambient, with no sun backlight
  rims and no halo-lamp pools.
- **Value:** one bright mass covers 60 to 83% of every frame.
- **Variety:** the rooms are near-copies of one kit.
- **D10:** the crowned heads and Moha's throne and crown are still Western, against the ruling.

**The hero stays findable in every deva frame**, because the dark cloak on a high-key ground is the frame's darkest
value. `tools/checks/deva.mjs` deva-hero-findable passes: over 469 spots, the median of the darkest backdrop is luma 74.
The other half of the dual-value rule fails, though: 6 to 45% of the play band is brighter than the hero's bone mask
(finding 12). In two of the four ice frames the hero is hard to find, because the cloak sits on dark cobble.

Realm scores (means of the room scores below): **naraka hot 5.4 / 10, naraka cold 4.3 / 10, deva 5.9 / 10,
arenas 4.4 / 10.**

## Scores per room (0 to 10, judged against the S1 shot and the LOCK STYLE RULES)

| Room | Composition | Value | Palette | Light | Depth and fog | Signature | Hero findable | **Room** |
|---|---|---|---|---|---|---|---|---|
| foundry_floor | 7 | 6 | 6 | 6.5 | 4.5 | 5 (shimmer faint) | 6.5 | **6.0** |
| crucible_chain | 5 (base 6.5, upper shaft 4) | 4.5 | 6 | 4 | 4 | 4 | 6.5 | **4.8** |
| breaking_floor | 5.5 | 4.5 | 3.5 | 4 | 3.5 | 3 (no ice) | 6 | **4.2** |
| ice_plain | 6 | 4.5 | 3 | 3.5 | 4 | 3 | 4 | **4.0** |
| hot_spring | 5.5 | 4.5 | 3 | 4 | 3.5 | 4 (pool reflects) | 6 | **4.3** |
| wardens_kitchen | 5.5 | 5 | 3.5 | 4.5 | 3.5 | 3.5 | 6 | **4.5** |
| coil_chamber (boss II) | 4 | 4 | 4.5 | 3 (screen seam) | 3 | 3 | 5 | **3.8** |
| terrace_garden | 7 | 5.5 | 6.5 | 4 | 6 | 5 | 7.5 | **6.0** |
| sky_pool | 6.5 | 5.5 | 6.5 | 4 | 6 | 6 (reflections under source, ripples) | 7.5 | **6.0** |
| bell_tower | 5 | 4 | 6 | 3.5 | 5.5 | 4 | 7 | **5.0** |
| gate_of_dusk | 6.5 | 5.5 | 5.5 | 4.5 | 6 | 6 (the sky dims as you cross) | 7 | **5.9** |
| bazaar_of_nectar | 7 | 5.5 | 6.5 | 6 (real cast shadows) | 6 | 5 | 7 | **6.3** |
| sleeping_chamber | 6.5 | 5.5 | 6.5 | 6 | 5.5 | 5 | 7.5 | **6.1** |
| throne_of_sweet_sleep (boss III) | 6 | 5.5 | 5 | 4 | 5 | 4 (pool strip shows nothing) | 6 | **5.0** |

## Measured numbers (compare.mjs, game against its reference)

| Frame | p5 / p50 / p95 game (ref) | largest mass | edge % game / ref | saturated % game / ref | warm % of chromatic game / ref | light-view std |
|---|---|---|---|---|---|---|
| nk-foundry-a | 9/42/171 (3/38/124) | 33.5% mid | 30 / 36 | 17.1 / 10.0 | 99.5 / 97.7 | 36 |
| nk-crucible-c | 9/42/90 (3/38/124) | 43.5% mid | 22 / 36 | 0.8 / 10.0 | 97.6 / 97.7 | 31 |
| nk-breaking-c | 8/86/144 (0/89/176) | 43.8% light | 16 / 41 | 31.7 / 34.5 | 0.8 / 11.4 | 11 |
| nk-ice-a | 8/102/199 (8/106/174) | 33.3% light | 24 / 47 | 20.3 / 1.7 | 1.2 / 6.5 | 13 |
| nk-ice-b | 8/102/154 | 32.9% light | 23 / 47 | 20.4 / 1.7 | 0.9 / 6.5 | 12 |
| nk-spring | 8/102/154 | 24% light | 19 / 47 | 23.8 / 1.7 | 0.8 / 6.5 | 11 |
| nk-kitchen | 8/85/144 | 48.8% light | 21 / 47 | 22.7 / 1.7 | 1.9 / 6.5 | 15 |
| nk-coil32 | 8/28/144 (0/89/176) | 12% ink; foreground rel 40% | 29 / 41 | 6.1 / 34.5 | 20.5 / 11.4 | 44 |
| dv-terrace-a | 15/163/224 (7/162/217) | **67% bright** | 37 / 44 | 3.4 / 3.6 | 53 / 75 | 21 |
| dv-bell-c | 15/179/228 | **83% bright** | 27 / 44 | 2.5 / 3.6 | 73 / 75 | 11 |
| dv-gate-a / b / c | 15/163/228; 15/126/216; 15/120/179 (0/120/199) | 67 / 58 / 43% bright | 35 / 32 / 29 vs 38.5 | 4 / 12 / 11 vs 9 | **46 / 31 / 19 vs 88** | 21 to 23 |
| dv-throne48 | 32/126/216 (11/128/221) | 63% bright | 31 / 32.5 | 10.6 / 6.8 | **31 / 73** | 17 |

Reserved hues:
- **Soul-cyan:** only the hero's 27 to 60 px. No environment pixel sits in the cyan band.
- **Wrath magenta, where it is correct:** every frame with an enemy magenta cluster has that enemy at `rim: true` in
  `info()`:
  - `windup` for the linewright in crucible-b, the halo singer in skypool-b and the garland swarm in bell-a and bell-b;
  - `attack`/`lull` for the garland swarm in terrace-b and skypool-a. Whether the swarm's lull is an active hitbox is
    for the enemy critic to settle.
- **Wrath magenta, where it is wrong:** the exception is the run's boss door (finding 9).

## Findings (most severe first)

### Blockers

1. **The Coil arena splits warm and cool along a straight screen seam** (LOCK 4.7).
   - Where: `src/game/bosses/divided_coil/arena.js`; frame `quad/nk-coil32.png`.
   - What: at x = 320 the frame changes from foundry brick to blue ice slabs with a hard vertical edge, from ceiling
     to floor. The light view shows the same cut.
   - The floor band below y of about 300 is an unlit near-black void on both halves (foreground rel 40%, p50 28).
     The hot half has no shimmer (`render.shimmer` 0).
   - The arena header promises phase light: P2 makes the foundry flare, and P3 darkens the room so that the coil's eye
     lights the fight. I recaptured it with the hero at x 294 and `boss-hurt` pushing the boss's hp from 2800 to 1800
     to 800, giving `coil-phases.png`, final and light.
     - The seam and the unlit floor void are the same in all three captures.
     - The furnace burns just as bright in the last one, so no phase light change shows.
     - At x 294 the hero stands on the seam.
   - The "divided" theme should be carried by emitters: the furnace light falling off into the cold, and frost
     creeping onto the iron. A painted seam does not do that.
   - **Fix:** blend the transition over 64 to 96 px. Ice fingers should climb the iron and slag drips should freeze
     on the ice. Let the furnace's point light (large radius) and a cool fill from the right do the temperature
     split. Light the floor plane: a lit floor lip with frost on the right and a grate on the left. Turn on shimmer
     over the hot half.

2. **The cold half is flat vector fill, not pixel art** (LOCK 1.2, 1.3, 1.4, 4.1; S1-ice-plain, S1-breaking-floor).
   - Where: the ice painters in `src/game/art/naraka/` (cold kit) and `rooms/naraka/{ice_plain,breaking_floor,hot_spring,wardens_kitchen}.js`.
     Frames: `quad/nk-ice-a`, `nk-ice-b`, `nk-breaking-a/b/c`, `nk-spring`, `nk-kitchen`.
   - Drawn edges are 16 to 24% against the reference's 41 to 47%.
   - Pillars and walls are single flat lilac and grey fills, with large translucent overlay wedges laid over them.
   - The diagonal stripe band under the floor reads as hatching, not mirror ice.
   - The light view's std is 11 to 13: almost uniform.
   - The brazier pools exist in the light buffer but barely reach the final. Warm is 0.8 to 1.9% of chromatic pixels,
     against 6.5% in the reference, where the brazier light falls on the floor as warm bands.
   - **Fix:**
     - Paint the ice in 3-step clusters with inner fracture planes, and highlight edges on the lit side.
     - Make the pillars and walls translucent (finding 3).
     - Add frost rime along every horizontal edge.
     - Put the frozen crowd in the far plane, behind fog.
     - Raise the brazier light so a warm band of 40 to 60 px lands on the floor and the nearest pillar base (LOCK 4.1, 4.4).
     - Take the cold ambient down so the braziers matter.

3. **No translucent ice, which is the signature effect of the cold half.**
   - Where: same files as finding 2.
   - The ice pillars and walls are opaque, so nothing shows through them.
   - The sinners "inside" the ice are blue X-figures pasted on the surface, with thin pink crack lines. They are not
     sunk behind an ice layer.
   - S1-ice-plain's "colossal serpent coil in the ice" became a segmented masonry arch, which reads as a Roman stone
     arch (6.6, 6.7 spirit). It appears in ice_plain, breaking_floor and wardens_kitchen.
   - **Fix:**
     - Draw ice as a lighter, desaturated layer over a darker interior layer, with the figure in the interior at 1 to
       2 value steps down and its coral cracks emissive. Keep a crisp 1 px lit rim on the front face.
     - Repaint the arch as the coil: a scaled body with a visible head and tail, fogged.

### Major

4. **Saturated royal blue breaks the cold palette's saturation budget** (LOCK 3.1, 3.7).
   - Where: the cold kit's ramps and the room fills. Frames: nk-ice, nk-spring, nk-kitchen, nk-breaking.
   - Saturated pixels are 20 to 24% of the frame against 1.7% in S1-ice-plain. The cause is large flat `#3b4fc0`-family
     slabs at the left and right edges and in the under-floor band.
   - The lotus penitents (blue-violet) stand in front of the same blue (nk-breaking-c, nk-ice-a), which is the "gold
     knight on gold sky" fault that 3.7 names.
   - **Fix:**
     - Reserve the saturated blue for small ice cores and the penitents' cracks.
     - Make the big ice masses violet-grey (chroma under 0.06), lighter and less saturated with distance.
     - Keep the penitents at least 2 value steps off their backdrop, or give them a warm rim from the braziers.

5. **The hero is lost on the dark cobble ledges** (LOCK 6.4).
   - Where: the dark stone ledge blocks in the cold rooms (ice_plain at x of about 290, hot_spring, coil chamber
     left). Frames: `zoom-nk-ice-b.png`, `quad/nk-coil32.png`.
   - The ink cloak sits on a near-black cobble wall, and only the cyan scarf and rim survive. The ledge blocks are the
     darkest mid-plane masses in the rooms, and the hero stands in front of them at the ledge foot.
   - **Fix:** lift the cobble face by 2 value steps (iron ramp 2 to 3) or fog it. Alternatively, drop the ledge
     blocks' fill to mid-value and keep the dark only in the joints.

6. **The background smoke in the foundry and crucible is unlit flat grey** (LOCK 4.1, 4.5, 5.2).
   - Where: the far and mid layers of `rooms/naraka/foundry_floor.js` and `crucible_chain.js`. Frames:
     `quad/nk-foundry-a/b`, `nk-crucible-b/c`.
   - The light view shows the back planes at a flat 50% grey, and the smoke blobs are two flat greys with hard
     edges. In S1-foundry-floor the smoke glows warm from the slag below and darkens upward.
   - The upper crucible shaft (crucible b and c) is an almost uniform grey field (largest mass 43% mid). Its only
     emitter near the action is the 1 px pour line, so the hot hell reads cold there.
   - The grey conical hoppers and the round-arch arcade with its railing read as a factory, which 6.6 forbids.
   - **Fix:**
     - Grade the smoke with a vertical warm-to-dark ramp driven by the slag light: uplight on the smoke bellies.
     - Add 2 to 3 furnace or crucible glow emitters in the upper shaft at action height.
     - Replace the hoppers and arcade with hell-iron forms: crucible towers, hook racks, brick kilns with ember mouths.

7. **No cool light in the hot half** (LOCK 4.2, 4.4).
   - Where: `foundry_floor.js` and `crucible_chain.js` light lists.
   - S1-foundry-floor has a cool shaft from a ceiling crack that lands as a lit patch on the left ledge. The game's
     light view has no cool source in any hot frame, and warm is 97 to 99.6% of chromatic pixels.
   - **Fix:** add one cool ceiling-crack shaft per hot room that lands on a ledge or the catwalk (analytic shaft plus a
     cool point at the landing). Slightly shrink the slag river's saturated area: the slag band is 17% saturated
     against 10% in the reference.

8. **The Gilded Wilt is nearly unlit** (LOCK 4.1, 4.3, 4.5).
   - Where: every deva room's light list and `look` (and the Moha arena). Frames: all `quad/dv-*`.
   - The light view is flat grey, with small blue blobs only around the hero's heart. Every deva frame has a light-view
     std of 11 to 25; the foundry and crucible frames run 31 to 38.
   - The low sun is painted but casts nothing:
     - no backlit rims on the sentinels, singers or hero;
     - no long shadows from posts or railings across the terrace;
     - no gold patch landing on the floor.
   - The halo lamps light no pool.
   - The exceptions are the bazaar and chamber, whose shelf and eave shadows are real casts and the best light in the
     realm.
   - The deva exception ("warm is far, and it is the lie") needs the sun to visibly **rim** things from behind while
     near surfaces stay lilac-cool. That is the realm's light language, and it is missing.
   - **Fix:**
     - Add a low directional or very large-radius sun light behind the play layer, giving warm rims on actor and prop
       edges that face the sun (4.5), plus one long cast shadow per room as a hero shape (4.4), such as a pavilion
       post's shadow across the terrace.
     - Give each halo lamp a small warm floor pool.
     - Keep the near ambient lilac.

9. **Every door into a boss or the Knot glows in wrath magenta at rest** (LOCK 3.4).
   - Where: `src/game/run/director.js:51-52`, where `describeReward` gives `boss` and `knot` options `ramp: 'ui.wrath'`.
     `room_run.js` paints the doorway field from that ramp (`paintDoor(set, look, ramp, ...)`, line 354). Frames:
     `zoom-magenta.png` (right), `quad/dv-throne48.png`, `thr-t10/t120/t300/t500-final.png`.
   - On day 48 the east door (to the Knot) carries 600 px of `#ff2bd6` / `#a8128e` at every tick from 10 to 500:
     constant, not a pulse.
   - The lattice itself is gilt (`paintLattice` uses the set's `metal` ramp), so the magenta is the door's field.
   - The same applies to the doors that lead into days 16, 32, 48 and 49.
   - Magenta is reserved for wind-ups and active hitboxes. A boss door can still be ominous in the realm's own ramps
     or in a deep blood-red that sits more than 35° from the wrath hue.
   - **Fix:** give the boss and Knot doors a non-reserved ramp (realm gilt or iron with a dark-red glow, or a dedicated
     `ui.boss_door` ramp outside the 35° band). If a magenta read is wanted, pulse it as a 1 px rim only while the
     hero is near.

10. **D10 de-westernisation is not done for the crowns or the throne** (D10, LOCK 6.6).
    - Where: the `head` piece in `src/game/art/deva/pieces.js` (the comment promises "an East-Asian crown of upswept
      flames, never Western"), and the throne and Moha art in `src/game/bosses/moha/{art,arena}.js`. Frames:
      `zoom-dv-terrace-a.png`, `quad/dv-gate-*`, `zoom-dv-throne48.png`.
    - The giant sleeping face and every fallen head wear a five-point spiked gold crown with gems, which is the
      Western crown D10 bans.
    - Moha sits on a tall rectangular high-back throne with finials, which is the European throne silhouette, and
      wears a small three-point crown.
    - The giant face is also a featureless slab: its closed eyes barely read, so it reads as a tilted tombstone.
    - **Fix:**
      - Repaint the crowns as a mukuta or flame-crown: tall tiers with upswept flame or lotus leaves and a jewel band,
        not points.
      - Repaint the throne as a lotus seat or daybed under a parasol or pavilion canopy (the WORLD_BIBLE vocabulary).
      - Give the face 2 to 3 shade steps of brow, nose and lip, softened by fog, since the far plane must be softer
        than the play layer.

11. **Every deva room is a copy of one kit, and one bright mass fills each frame** (LOCK 1.4 calm zones are fine, but
    value design is flat).
    - Where: `rooms/deva/*.js`. Frame: `contact-finals.png`.
    - terrace, sky_pool and gate a/b share the same tree, the same floating pavilion pair, the same lamp and railing
      run, and the same black thorn foreground. At thumbnail size they are hard to tell apart.
    - The largest single-band mass is 58 to 83% "bright": sky and marble merge into one high-key field. The S1
      reference also has a light ground, but it has a value hierarchy: dark tree masses and a dark top frame.
    - The bell tower (`dv-bell-c` 83%) is platforms floating in a flat sky with no wall behind them. Its gilt bell is a
      small flat trapezoid (11 x 10 px), which reads as a lamp shade.
    - **Fix:**
      - Give each room one distinct anchor: the sky pool's lotus pads and pool, the bell tower's large bronze bonsho
        under a roof, a nectar pavilion, the gate.
      - Push the mid plane down one value step so play-layer marble separates from the sky.
      - Add one dark mid-plane mass per frame (a tree, a pavilion interior, a canopy) as a value anchor.
      - Make the bell 24 to 32 px and cylindrical.

12. **In the high-key deva frames the bone mask is no longer the brightest value** (LOCK 6.4, second half).
    - Where: the deva sky grade (the cream horizon band) and the marble lips and ivory railings in `rooms/deva/*.js`.
    - The mask is `#e9e0c9`, about luma 224.
    - Share of pixels above it:
      - whole frame: 6 to 16% (bazaar 8, bell 12 to 16.5, gate-a 11, sky pool 11 to 13, terrace 6);
      - play band (y 200 to 300): bell-c 45%, bell-b 33%, gate-a 27%, sky pool 19%.
    - The brightest strip is the horizon cream band, which sits at the hero's head height. The mask and scarf are lost
      against it, and only the dark cloak keeps the hero findable (deva-hero-findable passes on the cloak side only).
    - **Fix:**
      - Drop the horizon band and the play-layer marble lips one ramp step, so only the sun disc, halo-lamp cores and
        far glow are above luma 224.
      - Or lift the band above the hero's head line, so the mask reads against lilac.
      - Check with a mask-vs-backdrop luma test over the play band.

13. **The gate's dusk is not warm** (S1-gate-of-dusk; LOCK 4.3).
    - Where: the `gate_of_dusk.js` sky and grade.
    - Warm is 46%, then 31%, then 19% of chromatic pixels across the three framings, against 88% in the reference.
    - The progression dims and cools as you cross, which is the right direction. It never passes through the
      reference's gold-to-rose band: the sky stays lilac with a cream horizon strip.
    - The sunset rays do not land as warm patches on the causeway (the INDEX deviation for this sheet says the same).
    - **Fix:** use a rose-gold dither band at the start that sinks to lilac and indigo by the gate. Let the sun inside the
      gate cast a long warm floor streak toward the hero in the last framing.

### Minor

14. **The heat shimmer is barely visible.**
    - Where: the post shimmer zones for foundry and crucible.
    - Over 7 ticks only about 3,000 scattered pixels change, mostly from light flicker. There is no readable wavering
      column over the furnace mouths or the slag (`shimmer-diff.png`).
    - **Fix:** make one clear 1 px horizontal row offset in a band over each furnace mouth and over the slag surface,
      with a phase that travels upward, so the heat reads in a still frame pair.

15. **The sky pool reads as a translucent sheet over marble.**
    - Where: `rooms/deva/sky_pool.js` and the water look.
    - The reflections sit correctly under their sources and have ripple rings (4.8 met). The pool surface, though, is
      a pale overlay laid across the marble block's front face, so the eye cannot tell whether it is water or wall.
    - Floating petals are sparse: a few 1 px dots. The realm's "petals" signature is missing in still frames.
    - **Fix:** give the pool a lit 1 px top edge line with the sky's colour reflected, then a darker body below it. Add
      a slow layer of 2 to 3 px browning petals drifting in the near-mid plane in every deva room.

16. **The throne's sky-pool mirror strip shows no reflection** (S1-throne; LOCK 4.8).
    - Where: `bosses/moha/arena.js` (water at y 336, h 32, mostly off the bottom of the framing).
    - The bottom band is flat lilac. The reference's signature is the throne and halo lamps reflected in a mirror strip
      directly under the floor.
    - **Fix:** raise the pool so 20 to 24 px of it shows in the boss framing, with the throne, sun and lamps reflected.

17. **The gauntlet sunbeams read as screen seams at rest.**
    - Where: `gate_of_dusk.js`, the `beam` hazards at x 520, 840 and 1300.
    - Each beam is a pale-yellow 3 to 6 px column from frame top to floor, brighter than the hero's mask. It has no
      painted emitter, and between attacks it looks like a rendering stripe.
    - **Fix:** between pulses show only the wrath floor line (or a faint dust shaft that widens toward the floor), and
      reach full brightness only during the active window.

18. **Full-height flat near-black side bars in the vertical rooms** (LOCK 5.3, 5.5).
    - Where: the side walls of `crucible_chain` (the left and right columns of about 30 px) and the black side columns
      of `bell_tower`. Frames: `cmp/nk-crucible-b-board.png` (block panel), `quad/dv-bell-*`.
    - Foreground ink is 17.3 to 19.5% in all three crucible framings (19.7% in the Coil arena), against the 8 to 15%
      budget. The board shows that most of it is two flat unlit columns from the top edge to the bottom edge. They
      read as pillarboxing, not as framing silhouettes.
    - **Fix:** break the side columns into silhouettes (hanging chains, brick buttresses with ragged inner edges, crucible
      lips) and cut each to about 15 to 20 px, so the frame sits at 10 to 14%.

19. **A small hero-kit note seen in passing.** At 1x in these rooms the bone mask's two upper points read as ears or
    horns above the hood (`zoom-nk-breaking-c.png`, `zoom-nk-ice-b.png`). LOCK 6.3 asks for a pointed hood with no
    ears. This belongs to the hero critic. I list it because it changes the silhouette people find the hero by.

## What already works and should be kept

- **The foundry's warm language.**
  - The furnace mouths light their brick arches with real falloff.
  - The slag uplights the catwalk.
  - The pour lines are emitters.
  - The near-black framing sits in budget: foreground ink 12.6 to 13.2%.
- **Deva vocabulary:**
  - pavilions with upswept roofs;
  - a paifang gate, not the S1 sheet's baroque arch;
  - vedika-like railings;
  - garlands on 1 px catenaries;
  - wisteria trees.
- **The bazaar and chamber** have real cast shadows and the best deva frames.
- **Sky-pool reflections** sit directly under their sources and carry ripple rings.
- **Reserved hues** are clean in the environment except for one door. The hero is the only soul-cyan in every frame.
- **Deva findability.** The dark cloak on a high-key ground is the darkest value in the frame, so the hero is easy to
  find in all twelve deva frames.
