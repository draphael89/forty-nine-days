(async () => {
  const g = __game, I = () => g.info();
  const tap = (a) => { g.input.hold(a); g.step(1); g.input.release(a); };
  const settle = () => { g.input.releaseAll(); let n = 0; while (n < 200 && !(I().player.state === 'idle' && I().player.grounded)) { g.step(1); n++; } g.step(40);
    if (I().player.x > 900) { g.input.hold('left'); g.step(330); g.input.release('left'); g.step(40); g.input.hold('right'); g.step(4); g.input.release('right'); g.step(30); } };
  const moves = {
    c1: () => { tap('attack'); },
    c3: () => { tap('attack'); g.step(7); tap('attack'); g.step(7); tap('attack'); },
    launch: () => { g.input.hold('up'); tap('attack'); g.input.release('up'); },
    air3: () => { g.input.hold('jump'); g.step(18); g.input.release('jump'); tap('attack'); g.step(6); tap('attack'); g.step(6); tap('attack'); },
    plunge: () => { g.input.hold('jump'); g.step(16); g.input.release('jump'); g.input.hold('down'); tap('attack'); g.input.release('down'); },
    vault: () => { tap('special'); },
  };
  const res = {};
  for (const m of Object.keys(moves)) {
    res[m] = {};
    for (const o of ['dash', 'jump', 'attack']) {
      const row = [];
      for (let d = 0; d <= 40; d += 2) {
        settle(); moves[m](); g.step(d);
        const b = I(), k0 = b.shell.play.combat, s0 = b.player.state;
        g.input.hold(o);
        let lat = -1;
        for (let n = 0; n < 28; n++) {
          g.step(1); if (n === 0) g.input.release(o);
          const i = I(), k = i.shell.play.combat, s = i.player.state;
          const ok = o === 'dash' ? s === 'dash' : o === 'jump' ? ((s === 'rise' || s === 'doublejump') && s !== s0) || (i.player.vy < -200 && b.player.vy > -200) : (k.atk && (k.atk !== k0.atk || (k.phase === 'startup' && k0.phase !== 'startup' && k.t <= 2)));
          if (ok) { lat = n + 1; break; }
        }
        row.push(`${d}:${s0.slice(0, 4)}/${(k0.phase || '-').slice(0, 3)}>${lat}`);
      }
      res[m][o] = row.join('  ');
    }
  }
  return res;
})()
