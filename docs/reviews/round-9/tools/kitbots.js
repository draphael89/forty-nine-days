// Build a four-boon fire kit through the run's own reward flow (enemies removed with cheat kill-all), then stop on a real fight day.
// SHORTCUT: uses __game.cheat('day' / 'kill-all' / 'warp'). The boons themselves are picked through the real card UI.
(() => { const R = window.__rec;
  R.setupKit = async (fightDay = 9) => {
    const g = __game, I = () => g.info();
    const until = (f, max = 1500) => { let n = 0; while (n < max && !f(I())) { g.step(1); n++; } return n; };
    const take = (pick) => { for (let k = 0; k < 8 && !I().shell.play.choice.open; k++) { g.cheat('warp', 'reward'); g.step(30); g.input.hold('interact'); g.step(2); g.input.release('interact'); g.step(40); }
      for (let k = 0; k < pick; k++) { g.input.hold('right'); g.step(2); g.input.release('right'); g.step(6); }
      g.input.hold('interact'); g.step(2); g.input.release('interact'); g.step(70); };
    for (const [d, pick] of [[3, 2], [4, 0], [6, 1], [8, 0]]) {
      const r = g.cheat('day', d, 0); if (r && r.then) await r;
      until((i) => i.scene === 'room' && !i.shell.transition && i.run && i.run.day === d, 600);
      let guard = 0; while (I().shell.play.run.phase === 'fight' && guard++ < 14) { g.cheat('kill-all'); g.step(100); }
      g.step(80); take(pick);
    }
    const r = g.cheat('day', fightDay, 0); if (r && r.then) await r;
    until((i) => i.scene === 'room' && !i.shell.transition && i.run && i.run.day === fightDay, 600);
    return JSON.stringify(I().run.boons);
  };
  const set = (a, on) => { if (on && !R.held.has(a)) R.hold(a); else if (!on && R.held.has(a)) R.release(a); };
  let t = 0;
  R.bots.fire = () => { t++; const i = __game.info(), p = i.player; if (!p) return;
    let e = null, bd = 1e9; for (const q of i.enemies || []) { if (!(q.hp > 0)) continue; const d = Math.abs(q.x - (p.x + 6)) + Math.abs(q.y - (p.y + 28)) * 2; if (d < bd) { bd = d; e = q; } }
    if (!e) { for (const a of [...R.held]) R.release(a); return; }
    const dx = e.x - (p.x + 6), far = Math.abs(dx) > 26, ph = t % 150;
    set('right', (far && dx > 0) || (!far && dx > 0 && p.facing < 0)); set('left', (far && dx < 0) || (!far && dx < 0 && p.facing > 0));
    set('dash', ph === 60 || ph === 110);                      // dash through: the Pyre Step trail
    set('special', ph === 20 && !far);                          // Ember Vault
    set('jump', false);
    if (Math.abs(dx) < 40) set('attack', (t % 6) === 0); else set('attack', false);
  };
})();
