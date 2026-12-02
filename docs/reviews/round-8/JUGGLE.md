# R8 (lead): launcher, juggle, air string with a spike

Targets set before building; measured in the real game by `tools/checks/juggle.mjs` (Lantern Street, a needle-neck,
real input through the debug handle). Frames: `juggle-sheet.png`.

| Measure | Target | Result |
|---|---|---|
| Launcher lift (control: a plain hit lifts < 8 px) | >= 40 px | 46 px (control 0) |
| Enemy airtime under the air string | >= 40 ticks | 48 |
| Hits landed in one juggle (launcher + air string) | >= 4 | 5 |
| HP taken by one full juggle incl. the slam | >= 55 | 60 (a 60-HP needle-neck dies) |

Rules:
- **Launcher**: up + attack on the ground (every weapon; `weapons.js extrasOf`). Holding up or jump when it lands
  carries the hero up after the target.
- **Juggle** (`enemies/enemy.js`, `data.js TUNING.juggle`): a launched light or medium walker hangs in a held hurt state
  under 0.55 gravity; each further hit pops it again, weaker each time, up to 9 hits. Heavy enemies never launch;
  flyers only bob.
- **Air string**: air, air2 (the same swing reversed), then the SPIKE (slower, x1.6 damage): it drives an airborne
  target into the floor, where it takes 12 slam damage, bounces once and is stunned.

Not done / known:
- no new animation clips: the launcher plays the rising string hit's clip, air2 and the spike play the air attack's;
- only the pole's launcher has its own arc; the sickles and the millstone reuse a string hit (measured by data only,
  not in a fight);
- bosses and elites: untested against the launcher; damage per second rose again, no balance pass yet;
- judge is frame and pixel measurement plus my own look at the sheet, not a blind A/B or a playtest.
