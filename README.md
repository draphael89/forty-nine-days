# Forty-Nine Days

A pixel-art side-view action roguelike that runs in the browser. A nameless soul has forty-nine days
between death and rebirth: fight down through three underworld realms, die, wake at the Ford of Lamps,
and try again.

**Play:** https://draphael89.github.io/forty-nine-days/

Raw WebGL2 and WebAudio, no libraries, no build step. Every tile, prop, character and effect is
painted in code and lit in real time.

Controls: arrows/WASD move, Space/Z jump, left click (or X/J) attack, right click (or C/I) special,
Shift/L or a mouse side button dash, E interact, Esc pause. Gamepads work too.

Hold attack to keep swinging. Attack up to three times in the air. Right click in the air for a flip kick
(1 Ember). Jump out of a ground dash to carry its speed.
Up + attack launches an enemy; hold up to follow it, hit it in the air, and the third air swing spikes it down.

## Working on it

No build step and no dependencies: plain ES modules served as they are.

```bash
node tools/serve.mjs --port 5173        # play locally at http://127.0.0.1:5173/
node tools/check.mjs                    # every gate (27 check files; some drive a headless browser)
node tools/capture.mjs --query "scene=hub&seed=7&save=0&mute=1" --views final --scale 2
```

- `src/engine/` the WebGL2 renderer, physics, animation, audio and UI; `src/game/` the game.
- `docs/STATUS.md` is the project state; `docs/ARCHITECTURE.md` the engine contract; `docs/HARNESS.md` the
  debug handle (`window.__game`) the tools drive; `docs/design/` the world bible and locked numbers;
  `docs/reviews/` every critic round.
- `main-ref/` and `refs/` hold generated reference images and motion references. They are looked at and measured,
  never loaded by the game.
- Pushing `main` redeploys the site.
