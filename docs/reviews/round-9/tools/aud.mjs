import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const REPO = process.argv[2];
const { startServer } = await import(pathToFileURL(join(REPO, 'tools/serve.mjs')).href);
const { withBrowser } = await import(pathToFileURL(join(REPO, 'tools/cdp.mjs')).href);
const server = await startServer({ quiet: true });
try { await withBrowser({ gpu: 'swiftshader' }, async (page) => {
  await page.goto(`${server.url}tools/fixtures/audio-test.html`);
  await page.waitFor('window.__audioTest && window.__audioTest.ready', 'fixture', 60000);
  console.log(await page.eval('JSON.stringify(Object.keys(__audioTest))'));
  const names = ['slash_light','slash_heavy','hit_flesh','hit_heavy','hit_finisher','hit_crit','hit_plunge','hit_stone','enemy_die','player_hurt','false_joss','pickup_joss','land','dash','jump','pole_special','room_clear','preta_bite','moth_fold'];
  const r = await page.eval(`(async()=>JSON.stringify(await __audioTest.sfx(${JSON.stringify(names)}, 1)))()`);
  console.log(r);
}); } finally { await server.close(); }
