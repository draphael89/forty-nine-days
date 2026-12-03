// In-page bots for rec.mjs. Each runs once before every tick and may only touch __rec.hold/release.
// They read __game.info() exactly as a player reads the screen: positions and states, nothing hidden.
(() => {
  const R = window.__rec;
  const S = R.bs = { t: 0, atkT: 0, mode: 'ground', launchT: -999, n: 0 };
  const set = (a, on) => { if (on && !R.held.has(a)) R.hold(a); else if (!on && R.held.has(a)) R.release(a); };
  const tapEvery = (a, every) => { set(a, (S.t % every) === 0); };
  const nearest = (i) => {
    const p = i.player; let best = null, bd = 1e9;
    for (const e of i.enemies || []) { if (!(e.hp > 0)) continue; const d = Math.abs(e.x - (p.x + 6)) + Math.abs(e.y - (p.y + 28)) * 0.5; if (d < bd) { bd = d; best = e; } }
    if (!best && i.boss && i.boss.hp > 0) best = i.boss;
    return best;
  };
  // plain: walk up, mash the ground string, jump at things overhead
  R.bots.brawl = () => {
    S.t++;
    const i = __game.info(), p = i.player, e = nearest(i);
    if (!e || !p) { set('left', false); set('right', false); set('attack', false); set('jump', false); set('up', false); return; }
    const dx = e.x - (p.x + 6), dy = e.y - (p.y + 28);
    const far = Math.abs(dx) > 26;
    set('right', far && dx > 0 || (!far && dx > 0 && p.facing < 0));
    set('left', far && dx < 0 || (!far && dx < 0 && p.facing > 0));
    set('jump', dy < -36 && Math.abs(dx) < 60 && p.grounded && (S.t % 3 === 0));
    set('up', false);
    if (Math.abs(dx) < 40 && Math.abs(dy) < 60) tapEvery('attack', 6); else set('attack', false);
  };
  // air: launcher (up+attack), hold up to follow, three air swings
  R.bots.air = () => {
    S.t++;
    const i = __game.info(), p = i.player, e = nearest(i);
    if (!e || !p) { for (const a of [...R.held]) R.release(a); return; }
    const dx = e.x - (p.x + 6), dy = e.y - (p.y + 28);
    const far = Math.abs(dx) > 24;
    if (p.grounded && S.t - S.launchT > 70) {
      set('right', far && dx > 0 || (!far && dx > 0 && p.facing < 0));
      set('left', far && dx < 0 || (!far && dx < 0 && p.facing > 0));
      if (!far && Math.abs(dy) < 30) { set('up', true); set('attack', true); S.launchT = S.t; } else { set('attack', false); set('up', false); }
    } else {
      const k = S.t - S.launchT;
      set('up', k < 40);
      set('right', dx > 10); set('left', dx < -10);
      if (k === 1) set('attack', false);
      if (k > 14) tapEvery('attack', 7);
    }
  };
  // mixed: a "decent player": strings, dashes through telegraphs, launcher on every third approach
  R.bots.mixed = () => {
    S.t++;
    const i = __game.info(), p = i.player, e = nearest(i);
    if (!e || !p) { for (const a of [...R.held]) R.release(a); return; }
    const dx = e.x - (p.x + 6), dy = e.y - (p.y + 28);
    const threat = (i.enemies || []).some((q) => q.hp > 0 && /wind|tell|charge|lunge|aim|swing|strike|dive/.test(q.state + ' ' + q.sub) && Math.abs(q.x - (p.x + 6)) < 70);
    set('dash', threat && (S.t % 24 === 0));
    if (S.t - S.launchT < 60) { R.bots.air(); S.t--; return; }
    const far = Math.abs(dx) > 26;
    set('right', far && dx > 0 || (!far && dx > 0 && p.facing < 0));
    set('left', far && dx < 0 || (!far && dx < 0 && p.facing > 0));
    set('jump', dy < -36 && Math.abs(dx) < 60 && p.grounded && (S.t % 3 === 0));
    set('up', false);
    if (!far && p.grounded && Math.abs(dy) < 30 && (S.n++ % 140) === 139) { S.launchT = S.t - 0; set('up', true); set('attack', true); return; }
    if (Math.abs(dx) < 40 && Math.abs(dy) < 60) tapEvery('attack', 6); else set('attack', false);
  };
})();
// sweep: no target knowledge. Paces the arena swinging, with jumps; used where the foe is not in info().enemies (bosses).
(() => { const R = window.__rec; let t = 0, dir = 1;
  const set = (a, on) => { if (on && !R.held.has(a)) R.hold(a); else if (!on && R.held.has(a)) R.release(a); };
  R.bots.sweep = () => { t++; const p = __game.info().player; if (!p) return;
    if (p.x > 560) dir = -1; if (p.x < 60) dir = 1;
    const walk = (t % 90) < 40;
    set('right', walk && dir > 0); set('left', walk && dir < 0);
    set('jump', (t % 90) > 40 && (t % 90) < 52);
    set('attack', (t % 6) === 0);
    set('up', (t % 180) > 150);
  };
})();
// approach: walk to within 22 px of the nearest enemy on the hero's level, face it, then do nothing.
(() => { const R = window.__rec;
  const set = (a, on) => { if (on && !R.held.has(a)) R.hold(a); else if (!on && R.held.has(a)) R.release(a); };
  R.bots.approach = () => { const i = __game.info(), p = i.player; if (!p) return;
    let e = null, bd = 1e9; for (const q of i.enemies || []) { if (!(q.hp > 0)) continue; const d = Math.abs(q.x - (p.x + 6)) + Math.abs(q.y - (p.y + 28)) * 3; if (d < bd) { bd = d; e = q; } }
    if (!e) { set('left', false); set('right', false); return; }
    const dx = e.x - (p.x + 6), far = Math.abs(dx) > 22;
    set('right', (far && dx > 0) || (!far && dx > 0 && p.facing < 0)); set('left', (far && dx < 0) || (!far && dx < 0 && p.facing > 0));
  };
})();
