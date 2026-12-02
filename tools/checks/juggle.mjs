// JUGGLE gate (R8), in the real game over CDP (Lantern Street, a needle-neck): launcher lift, air hits while it is airborne, spike slam.
// Control: a plain first hit must NOT lift it.
import { startServer } from '../serve.mjs';
import { withBrowser, Page } from '../cdp.mjs';
const s = await startServer({ quiet: true });
const res = {};
try { await withBrowser({}, async (p) => {
  const boot = async () => { await p.goto(`${s.url}index.html?paused=1&seed=7&save=0&mute=1&god=1&nohud=1&scene=room&realm=preta&room=lantern_street`); await p.waitFor('window.__game && __game.ready', 'boot', 60000); await p.eval('(__game.step(40), true)'); };
  const E = () => p.eval(`(() => { const i = __game.info(); const e = (i.enemies || []).filter(e => e.type === 'needle_neck' && e.hp > 0).sort((a, b) => Math.abs(a.x - i.player.x) - Math.abs(b.x - i.player.x))[0]; return { e, px: i.player.x, py: i.player.y, tick: i.tick, ps: i.player.state }; })()`);
  const approach = async () => { for (let k = 0; k < 400; k++) { const q = await E(); if (!q.e) return null; const dx = q.e.x - q.px; if (Math.abs(dx) < 34 && Math.abs(dx) > 14) { await p.eval(`(__game.input.releaseAll(), __game.input.hold('${dx > 0 ? 'right' : 'left'}'), __game.step(1), __game.input.releaseAll(), true)`); return q; } await p.eval(`(__game.input.releaseAll(), __game.input.hold('${(Math.abs(dx) >= 34) === (dx > 0) ? 'right' : 'left'}'), __game.step(2), true)`); } return null; };
  // control: plain hit
  await boot(); let q = await approach(); if (!q) throw new Error('no needle-neck reached');
  let y0 = q.e.y, hp0 = q.e.hp, id = q.e.id, minY = y0;
  await p.eval(`(__game.input.tap('attack'), true)`);
  for (let k = 0; k < 30; k++) { await p.eval('(__game.step(1), true)'); const e = (await p.eval(`__game.info().enemies.find(e => e.id === ${id})`)); if (e) minY = Math.min(minY, e.y); }
  res.control_plain_lift = Math.round(y0 - minY);
  // launcher + follow + air string
  await boot(); q = await approach(); if (!q) throw new Error('no needle-neck reached (2)');
  y0 = q.e.y; hp0 = q.e.hp; id = q.e.id; minY = y0;
  const track = []; let airTicks = 0, hits = 0, lastHp = hp0, landed = -1, shots = [];
  await p.eval(`(__game.input.hold('up'), __game.input.tap('attack'), true)`);
  for (let k = 0; k < 150; k++) {
    if (k >= 8 && k % 4 === 0) await p.eval(`(__game.input.tap('attack'), true)`);
    await p.eval('(__game.step(1), true)');
    const i = await p.eval(`(() => { const i = __game.info(); return { e: i.enemies.find(e => e.id === ${id}), py: i.player.y, ps: i.player.state } })()`);
    if (!i.e) { landed = k; break; }
    if (i.e.hp < lastHp) { hits++; lastHp = i.e.hp; }
    minY = Math.min(minY, i.e.y);
    if (i.e.y < y0 - 3) airTicks++; else if (airTicks > 5 && landed < 0) landed = k;
    track.push(`${k}:${Math.round(y0 - i.e.y)}:${i.e.hp}:${i.ps}`);
    if ([10, 22, 34, 46, 58, 70].includes(k)) shots.push(await p.eval('__game.capture("final")'));
    if (landed >= 0 && k > landed + 12) break;
  }
  if (process.argv.includes('--shots')) shots.forEach((u, n) => Page.saveDataUrl(u, `out/r8/juggle-${n}.png`));
  res.launcher = { liftPx: Math.round(y0 - minY), enemyAirTicks: airTicks, hitsLanded: hits, hpLost: hp0 - lastHp, landedAt: landed };
  res.track = track.join(' ');
  res.errors = p.errors.slice(0, 5);
}); } finally { await s.close(); }
const L = res.launcher ?? {};
const T = [
  ['launcher lifts a needle-neck >= 40 px (control: a plain hit lifts < 8)', L.liftPx >= 40 && res.control_plain_lift < 8],
  ['it stays airborne >= 40 ticks under the air string', L.enemyAirTicks >= 40],
  ['launcher + 3 air swings all land (>= 4 hits)', L.hitsLanded >= 4],
  ['the spike slams it (>= 55 hp lost in one juggle)', L.hpLost >= 55],
  ['no page errors', (res.errors ?? ['?']).length === 0],
];
let failed = 0;
for (const [n, ok] of T) { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}`); }
console.log(JSON.stringify(res.launcher), 'control lift', res.control_plain_lift);
console.log(failed ? `juggle: ${failed} check(s) FAILED` : 'juggle: all checks passed');
process.exit(failed ? 1 : 0);
