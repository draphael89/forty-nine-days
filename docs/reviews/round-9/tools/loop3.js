(async () => {
  const g = __game, log = [];
  const I = () => g.info();
  const until = (f, max = 3000, pre) => { let n = 0; while (n < max && !f(I())) { if (pre) pre(n); g.step(1); n++; } return n; };
  const tap = (a, n = 2) => { g.input.hold(a); g.step(n); g.input.release(a); };
  const leaveHub = (fast) => {
    let t = 0;
    // dismiss dialogue
    while (I().shell.play.dialogue && t < 400) { tap('interact'); g.step(6); t += 8; }
    const d = t;
    g.input.hold('right');
    const w = until((i) => i.shell.play.zone === 'gate', 2500, fast ? (n) => { if (n % 34 === 0) g.input.hold('dash'); if (n % 34 === 2) g.input.release('dash'); if (n % 34 === 8) g.input.hold('jump'); if (n % 34 === 20) g.input.release('jump'); } : null);
    g.input.releaseAll();
    tap('interact');
    const a = until((i) => i.scene === 'dive', 900, (n) => { if (n % 10 === 5) g.input.hold('interact'); if (n % 10 === 7) g.input.release('interact'); });
    const b = until((i) => i.scene === 'room' && !i.shell.transition, 2500, fast ? (n) => { if (n % 6 === 0) g.input.hold('jump'); if (n % 6 === 2) g.input.release('jump'); } : null);
    g.input.releaseAll();
    return { dialogue: d, walkToGate: w, gateToDive: a + 2, diveToRoomControl: b, total: d + w + a + 2 + b, scene: I().scene, room: I().room };
  };
  // A: no input death
  g.step(260); g.cheat('kill');
  const a1 = until((i) => i.scene === 'death'); const a2 = until((i) => i.scene === 'hub' && !i.shell.transition);
  log.push({ death_noInput: { killToDeathScene: a1, deathSceneToHubControl: a2, total: a1 + a2 } });
  log.push({ hub_walk: leaveHub(false) });
  // B: mash through death
  g.step(60); g.cheat('kill');
  const mash = (n) => { const a = ['jump', 'attack', 'interact', 'dash'][(n >> 2) % 4]; if (n % 4 === 0) g.input.hold(a); if (n % 4 === 2) g.input.releaseAll(); };
  const b1 = until((i) => i.scene === 'death', 3000, mash); const b2 = until((i) => i.scene === 'hub' && !i.shell.transition, 3000, mash); g.input.releaseAll();
  log.push({ death_mash: { killToDeathScene: b1, deathSceneToHubControl: b2, total: b1 + b2 } });
  log.push({ hub_dashjump: leaveHub(true) });
  return log;
})()
