// Real-time sanity: boots the game UNPAUSED in headless chrome-headless-shell (default --gpu metal),
// holds 'right' through the script API, lets it run for a few seconds and reports __game.perf().
// capture.mjs cannot do this: it always boots paused.
//   node tools/perf.mjs [--query "scene=room&room=test&seed=7"] [--seconds 4] [--gpu metal|swiftshader]
// Exit 1 on page errors, or if the sim fell behind (fewer than 85% of the expected ticks ran).
import { startServer } from './serve.mjs';
import { withBrowser, sleep } from './cdp.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QUERY = arg('--query', 'scene=room&room=test&seed=7');
const SECONDS = Number(arg('--seconds', '4'));
const GPU = /** @type {any} */ (arg('--gpu', 'metal'));

const server = await startServer({ quiet: true });
let report;
try {
  report = await withBrowser({ gpu: GPU }, async (page) => {
    await page.goto(`${server.url}index.html?${QUERY}`);
    await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
    await sleep(1000); // let JIT and the frame-time averages settle
    const t0 = await page.eval('(__game.input.hold("right"), performance.now())');
    const tick0 = await page.eval('__game.info().tick');
    await sleep(SECONDS * 1000);
    const t1 = await page.eval('performance.now()');
    const tick1 = await page.eval('__game.info().tick');
    const perf = await page.eval('__game.perf()');
    const info = await page.eval('__game.info()');
    return { perf, ticks: tick1 - tick0, expected: Math.round(((t1 - t0) / 1000) * 60), player: info.player, errors: page.errors.slice() };
  });
} finally { await server.close(); }

console.log(JSON.stringify({ gpu: GPU, ...report.perf, ticksRun: report.ticks, ticksExpected: report.expected, playerX: report.player?.x }, null, 2));
if (report.errors.length) console.log(`page errors:\n  ${report.errors.join('\n  ')}`);
const behind = report.ticks < report.expected * 0.85;
if (behind) console.log(`sim fell behind real time: ${report.ticks} of ${report.expected} ticks`);
process.exit(report.errors.length || behind ? 1 : 0);
