// Fresh page before each variant. Wait for __game.ready. Run this in DevTools.
// ?scene=room&day=2&option=0&seed=7&paused=1&save=0&mute=1
// No cheats. Inputs are DOM key edges delivered AFTER the listed simulation tick.
// Set variant to air, plain, release, dash, jump, dashjump, airvault, or pogo.
// To inspect a single picture change endTick. The game remains paused there.
(() => {
  const variant = 'air';
  const endTick = 251;
  const g = window.__game;
  if (!g.ready || !g.paused() || g.info().tick !== 0) throw new Error('Start on a fresh paused page at tick 0.');
  const down = code => ['keydown', code];
  const up = code => ['keyup', code];
  const moves = {
    air: {0: [down('ArrowRight')], 161: [up('ArrowRight'), down('ArrowUp'), down('KeyX')], 261: [up('KeyX'), up('ArrowUp')]},
    jump: {0: [down('ArrowRight')], 20: [down('Space')], 60: [up('ArrowRight'), up('Space')]},
    pogo: {0: [down('ArrowRight')], 146: [down('Space')], 169: [up('ArrowRight'), down('ArrowDown'), down('KeyX')], 170: [up('KeyX')], 207: [up('Space'), up('ArrowDown')]}
  };
  moves.plain = {...moves.air, 161: [up('ArrowRight'), down('KeyX')]};
  moves.release = {...moves.air, 162: [up('ArrowUp')]};
  moves.dash = {...moves.air, 171: [down('ShiftLeft')], 172: [up('ShiftLeft')]};
  moves.dashjump = {...moves.jump, 17: [down('ShiftLeft')], 18: [up('ShiftLeft')]};
  moves.airvault = {...moves.jump, 30: [down('KeyC')], 31: [up('KeyC')]};
  for (let tick = 0; tick < endTick; tick++) {
    for (const [type, code] of moves[variant][tick] || []) {
      document.dispatchEvent(new KeyboardEvent(type, {code, bubbles: true, cancelable: true}));
    }
    g.step(1);
  }
  return g.info();
})();
