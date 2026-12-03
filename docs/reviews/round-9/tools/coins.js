(async () => {
  const g = __game, I = () => g.info(), out = [];
  for (const seed of [7, 11, 23, 101]) {
    await g.goto('room', { room: 'lantern_street', seed }); g.input.releaseAll(); g.step(60);
    g.cheat('kill-all'); g.step(200); g.cheat('kill-all'); g.step(200);          // clear the room's own waves; hero at spawn, far from them
    const a0 = { ...I().shell.audio.requests }, hp0 = I().player.hp, st0 = { ...I().shell.play.combat.systems.stats };
    let kills = 0;
    for (let k = 0; k < 20; k++) {
      const p = I().player;
      g.cheat('spawn', 'needle_neck', 1, p.x + 30, p.y); g.step(4);
      g.cheat('kill-all'); kills++;
      g.step(150);                                                                 // stand still: coins pop, wait, fly in
    }
    const a1 = I().shell.audio.requests, d = (k) => (a1[k] || 0) - (a0[k] || 0);
    out.push({ seed, kills, die: d('enemy_die'), coins: d('pickup_joss'), falseCoins: d('false_joss'), hurts: d('player_hurt'), hp: [hp0, I().player.hp], falseStat: I().shell.play.combat.systems.stats.falseJoss - (st0.falseJoss || 0) });
  }
  return out;
})()
