// Boots the game twice in fresh headless browsers with the same URL and the same scripted input,
// compares __game.hash() for several views at several checkpoints, and checks that a different
// seed gives a different frame (the negative control). Exit code reflects the result.
//   node tools/determinism.mjs [--query "scene=room&room=test"] [--seed 7] [--other 8] [--gpu swiftshader]
import { startServer } from './serve.mjs';
import { withBrowser } from './cdp.mjs';
import { decodePng } from './png.mjs';
import { paletteFor } from '../src/engine/art/palette.js';
import { runtimePalette } from '../src/engine/render/lut.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const QUERY = arg('--query', 'scene=room&room=test');
const SEED = Number(arg('--seed', '7')), OTHER = Number(arg('--other', '8'));
const GPU = /** @type {any} */ (arg('--gpu', 'swiftshader'));
const VIEWS = ['final', 'albedo', 'light'];
// scripted input: [action to hold or '', ticks]; a checkpoint is hashed after every segment
const SCRIPT = [['right', 45], ['jump', 1], ['', 18], ['right', 30], ['jump', 14], ['', 40], ['left', 25], ['down', 1], ['', 30]];

async function run(seed) {
  const server = await startServer({ quiet: true });
  try {
    return await withBrowser({ gpu: GPU }, async (page) => {
      await page.goto(`${server.url}index.html?paused=1&${QUERY}&seed=${seed}`);
      await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
      const checkpoints = [];
      const hashes = async () => Object.fromEntries(await Promise.all(VIEWS.map(async (v) => [v, await page.eval(`__game.hash(${JSON.stringify(v)})`)])));
      checkpoints.push({ at: 'boot', tick: await page.eval('__game.info().tick'), ...(await hashes()) });
      for (const [a, n] of SCRIPT) {
        if (a) await page.eval(`(__game.input.hold(${JSON.stringify(a)}), __game.step(${n}), __game.input.release(${JSON.stringify(a)}), true)`);
        else await page.eval(`(__game.step(${n}), true)`);
        const info = await page.eval('__game.info()');
        checkpoints.push({ at: `${a || 'wait'}:${n}`, tick: info.tick, player: info.player && { x: info.player.x, y: info.player.y, vx: info.player.vx, vy: info.player.vy, state: info.player.state }, ...(await hashes()) });
      }
      const handleKeys = await page.eval('Object.keys(__game).concat(Object.keys(__game.input).map((k) => "input." + k))');
      const png = async (v) => decodePng(Buffer.from(String(await page.eval(`__game.capture(${JSON.stringify(v)})`)).split(',')[1], 'base64'));
      const frames = { final: await png('final'), lit: await png('lit') };
      const realm = (await page.eval('__game.info()')).realm;
      return { checkpoints, errors: page.errors.slice(), handleKeys, frames, realm };
    });
  } finally { await server.close(); }
}

const a = await run(SEED), b = await run(SEED), c = await run(OTHER);
let ok = true;
for (let i = 0; i < a.checkpoints.length; i++) {
  const x = a.checkpoints[i], y = b.checkpoints[i];
  const diff = VIEWS.filter((v) => x[v] !== y[v]);
  const pdiff = JSON.stringify(x.player) !== JSON.stringify(y.player) || x.tick !== y.tick;
  const line = `${x.at.padEnd(10)} tick ${String(x.tick).padStart(4)}  final ${x.final}  ${diff.length || pdiff ? `DIFFERS (${[...diff, ...(pdiff ? ['state'] : [])].join(', ')})` : 'same'}`;
  console.log(line);
  if (diff.length || pdiff) ok = false;
}
const last = a.checkpoints.length - 1;
const controlCaught = a.checkpoints[last].final !== c.checkpoints[last].final && a.checkpoints[0].final !== c.checkpoints[0].final;
console.log(`control: seed ${OTHER} final ${c.checkpoints[last].final} vs seed ${SEED} ${a.checkpoints[last].final} -> ${controlCaught ? 'differs (caught)' : 'SAME (control passed: the check cannot see seeds)'}`);
// the debug handle carries the whole HARNESS.md contract
const HANDLE = ['ready', 'pause', 'paused', 'step', 'render', 'capture', 'hash', 'views', 'setView', 'input', 'actions', 'info', 'goto', 'cheat', 'perf', 'input.hold', 'input.release', 'input.tap', 'input.releaseAll'];
const missing = HANDLE.filter((k) => !a.handleKeys.includes(k));
console.log(missing.length ? `handle: MISSING ${missing.join(', ')}` : `handle: all ${HANDLE.length} HARNESS.md members present`);
if (missing.length) ok = false;
// the GPU snap puts every 'final' pixel on the runtime palette; control: the unsnapped 'lit' view must not be
const pal = new Set(runtimePalette(paletteFor(a.realm)).palette);
const offPalette = (f) => { const s = new Set(); for (let i = 0; i < f.rgba.length; i += 4) { const c = (f.rgba[i] << 16) | (f.rgba[i + 1] << 8) | f.rgba[i + 2]; if (!pal.has(c)) s.add(c); } return s.size; };
const offFinal = offPalette(a.frames.final), offLit = offPalette(a.frames.lit);
console.log(`snap: final has ${offFinal} off-palette colours; control lit has ${offLit} ${offLit ? '(caught)' : '(CONTROL PASSED: lit looked snapped, so this check cannot see the snap)'}`);
if (offFinal || !offLit) ok = false;
const errs = [...a.errors, ...b.errors, ...c.errors];
if (errs.length) { console.log(`page errors:\n  ${errs.slice(0, 10).join('\n  ')}`); ok = false; }
if (ok && controlCaught) { console.log(`PASS determinism: ${a.checkpoints.length} checkpoints x ${VIEWS.length} views identical across two fresh boots (seed ${SEED}); seed ${OTHER} differs`); process.exit(0); }
console.log('FAIL determinism'); process.exit(1);
