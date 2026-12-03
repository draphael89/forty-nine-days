// node ev.mjs --repo R --query Q --js "expr" [--pre "script"]  -> prints JSON of expr
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg('--repo', process.cwd());
const { startServer } = await import(pathToFileURL(join(REPO, 'tools/serve.mjs')).href);
const { withBrowser } = await import(pathToFileURL(join(REPO, 'tools/cdp.mjs')).href);
const server = await startServer({ quiet: true });
try { await withBrowser({ gpu: arg('--gpu', 'metal') }, async (page) => {
  await page.goto(`${server.url}index.html?paused=1&${arg('--query', 'seed=7&save=0&mute=1')}`);
  await page.waitFor('window.__game && window.__game.ready', 'boot', 60000);
  for (const js of process.argv.filter((a, i) => process.argv[i - 1] === '--js')) {
    const v = await page.eval(`(async()=>{ const r = await (${js}); return JSON.stringify(r); })()`);
    console.log(v);
  }
  if (page.errors.length) console.log('ERR', page.errors.slice(0, 5));
}); } finally { await server.close(); }
