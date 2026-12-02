// Real-time sanity: boots the game UNPAUSED in headless chrome-headless-shell (default --gpu metal),
// holds 'right' through the script API, lets it run for a few seconds and reports __game.perf().
// capture.mjs cannot do this: it always boots paused.
//   node tools/perf.mjs [--query "scene=room&room=test&seed=7"] [--seconds 4] [--gpu metal|swiftshader]
//                       [--hold right] [--walk 1.5] [--mash attack] [--mash-ms 220]
// R4 (INTEGRATOR): --walk N releases the held action after N seconds (walk INTO a fight, then stand in it);
// --mash taps an action every --mash-ms once the walk is over (combat load: swings, hits, hitstop, FX, enemy
// lights). The report then carries enemies / hits / kills / hitstops so a "combat" number is provably one.
// Exit 1 on page errors, or if the sim fell behind (fewer than 85% of the expected ticks ran).
import { startServer } from './serve.mjs';
import { withBrowser, sleep } from './cdp.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QUERY = arg('--query', 'scene=room&room=test&seed=7');
const SECONDS = Number(arg('--seconds', '4'));
const GPU = /** @type {any} */ (arg('--gpu', 'metal'));
const HOLD = arg('--hold', 'right'), WALK = Number(arg('--walk', '0')), MASH = arg('--mash', ''), MASH_MS = Number(arg('--mash-ms', '220'));

const server = await startServer({ quiet: true });
let report;
try {
  report = await withBrowser({ gpu: GPU }, async (page) => {
    await page.goto(`${server.url}index.html?${QUERY}`);
    await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
    await sleep(1000); // let JIT and the frame-time averages settle
    const t0 = await page.eval(`(__game.input.hold(${JSON.stringify(HOLD)}), performance.now())`);
    if (WALK > 0) await page.eval(`(setTimeout(() => __game.input.release(${JSON.stringify(HOLD)}), ${Math.round(WALK * 1000)}), true)`);
    if (MASH) await page.eval(`(setTimeout(() => { window.__mash = setInterval(() => __game.input.tap(${JSON.stringify(MASH)}), ${MASH_MS}); }, ${Math.round(WALK * 1000)}), window.__peak = { lights: 0, instances: 0, enemies: 0 }, window.__peakT = setInterval(() => { const i = __game.info(); const k = window.__peak; k.lights = Math.max(k.lights, i.render.lights); k.instances = Math.max(k.instances, i.render.instances); k.enemies = Math.max(k.enemies, i.enemies.length); }, 250), true)`);
    const tick0 = await page.eval('__game.info().tick');
    await sleep(SECONDS * 1000);
    const t1 = await page.eval('performance.now()');
    const tick1 = await page.eval('__game.info().tick');
    const perf = await page.eval('__game.perf()');
    const info = await page.eval('__game.info()');
    const peak = MASH ? await page.eval('(clearInterval(window.__mash), clearInterval(window.__peakT), window.__peak)') : null;
    const c = info.shell?.play?.combat?.stats ?? null, f = info.shell?.play?.feel ?? null;
    const combat = { scene: info.scene, room: info.room, enemies: info.enemies.length, hp: info.player?.hp, hits: c?.hits ?? 0, kills: c?.kills ?? 0, hurts: c?.hurts ?? 0, hitstops: f?.stops ?? 0, hitstopFrames: f?.frames ?? 0, wave: info.shell?.play?.wave ?? null, peak };
    return { perf, combat, ticks: tick1 - tick0, expected: Math.round(((t1 - t0) / 1000) * 60), player: info.player, errors: page.errors.slice() };
  });
} finally { await server.close(); }

console.log(JSON.stringify({ gpu: GPU, ...report.perf, ticksRun: report.ticks, ticksExpected: report.expected, playerX: report.player?.x, ...(MASH ? { combat: report.combat } : {}) }, null, 2));
if (report.errors.length) console.log(`page errors:\n  ${report.errors.join('\n  ')}`);
const behind = report.ticks < report.expected * 0.85;
if (behind) console.log(`sim fell behind real time: ${report.ticks} of ${report.expected} ticks`);
process.exit(report.errors.length || behind ? 1 : 0);
