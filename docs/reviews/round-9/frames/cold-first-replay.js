// Open the local build with ?scene=room&day=2&option=0&seed=7&paused=1&save=0&mute=1.
// Paste into DevTools when __game.ready is true. Boot fresh before each replay.
// Each input is applied AFTER the numbered tick, before the next simulation tick.
// The video includes tick 0 and every even tick through 286, encoded at 30 fps.
const game = window.__game;
const actions = new Map([
  [0,   ['hold',    'right']],
  [161, ['hold',    'attack']],
  [175, ['release', 'right']],
  [255, ['release', 'attack']],
]);
for (let tick = 0; tick <= 286; tick++) {
  if (tick) game.step(1);
  const action = actions.get(tick);
  if (action) game.input[action[0]](action[1]);
  // Inspect or capture after inputs. They take effect at the following step.
}
