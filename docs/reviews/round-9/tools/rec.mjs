// Oracle recorder: drives the real game through window.__game, one tick at a time, and keeps
// every frame plus a per-tick state log. Review scaffolding only; nothing in the game imports it.
//
//   node rec.mjs --repo <checkout> --query "scene=hub&seed=7&save=0&mute=1" --script "<steps>" --out <dir>
//                [--every 1] [--bots <file.js>] [--gpu swiftshader]
//
// Script grammar = tools/capture.mjs (same tick arithmetic), so every recording replays there:
//   <action>:<n>   hold n ticks, release, then 1 more tick      wait:<n>     n ticks, no new input
//   tap:<action>   hold 1 tick, release                         +a / -a      press and keep / release
//   eval:<js>      run JS in the page (use ; for ,)             bot:<name>:<n>  run an in-page bot n ticks
//   goto:<scene>?k=v
// Output: <out>/f_<tick>.png (640x360 'final' frames), <out>/log.jsonl (one line per tick),
//         <out>/inputs.txt (the same run as an explicit capture.mjs script, bots expanded).
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg('--repo', process.cwd());
const QUERY = arg('--query', 'seed=7&save=0&mute=1');
const SCRIPT = arg('--script', '');
const OUT = arg('--out', 'rec-out');
const EVERY = Number(arg('--every', '1'));
const GPU = arg('--gpu', 'swiftshader');
const BOTS = arg('--bots', '');
const { startServer } = await import(pathToFileURL(join(REPO, 'tools/serve.mjs')).href);
const { withBrowser } = await import(pathToFileURL(join(REPO, 'tools/cdp.mjs')).href);

const PAGE_LIB = `
window.__rec = {
  prevAud: {}, held: new Set(), every: ${EVERY}, bots: {}, n: 0,
  hold(a) { __game.input.hold(a); this.held.add(a); },
  release(a) { __game.input.release(a); this.held.delete(a); },
  slim() {
    const i = __game.info(), sp = (i.shell && i.shell.play) || {};
    const c = sp.combat || {};
    const ar = (i.shell && i.shell.audio && i.shell.audio.requests) || {}, snd = [];
    for (const k in ar) { const d = ar[k] - (this.prevAud[k] || 0); for (let q = 0; q < d; q++) snd.push(k); }
    this.prevAud = { ...ar };
    return { snd, cfx: sp.cfx ? { particles: sp.cfx.particles, sparks: sp.cfx.sparks, slashes: sp.cfx.slashes, numbers: sp.cfx.numbers, ghosts: sp.cfx.ghosts, motes: sp.cfx.motes } : undefined, bossbar: sp.boss && sp.boss.bar ? sp.boss.bar.hp : undefined, tick: i.tick, scene: i.scene, room: i.room, cam: i.cam, p: i.player, held: [...this.held],
      kit: { atk: c.atk, phase: c.phase, frame: c.frame, t: c.t, comboNext: c.comboNext, queued: c.queued, hit: c.hit, ember: c.ember, iframes: c.iframes, invuln: c.invuln, stats: c.stats },
      feel: sp.feel, wave: sp.wave, enemies: i.enemies, boss: i.boss, tr: i.shell && i.shell.transition ? i.shell.transition.phase : null,
      run: i.run ? { day: i.run.day, hp: i.run.hp, joss: i.run.joss, embers: i.run.embers } : null, dead: sp.dead };
  },
  // step n ticks; bot (if any) runs before each tick. returns [{log, png}]
  run(n, bot) {
    const out = [];
    for (let k = 0; k < n; k++) {
      if (bot) this.bots[bot](this);
      __game.step(1);
      const log = this.slim();
      out.push({ log, png: (this.n % this.every === 0) ? __game.capture('final') : null });
      this.n++;
    }
    return JSON.stringify(out);
  },
};
true`;

mkdirSync(OUT, { recursive: true });
const server = await startServer({ quiet: true });
const inputs = [];
let pendingWait = 0;
const flushWait = () => { if (pendingWait) { inputs.push(`wait:${pendingWait}`); pendingWait = 0; } };
try {
  await withBrowser({ gpu: GPU, width: 1280, height: 720 }, async (page) => {
    await page.goto(`${server.url}index.html?paused=1&${QUERY}`);
    await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
    await page.eval(PAGE_LIB);
    if (BOTS) await page.eval(readFileSync(BOTS, 'utf8') + '\n;true');
    writeFileSync(join(OUT, 'log.jsonl'), '');
    let prevHeld = new Set();
    const run = async (n, bot) => {
      let left = n;
      while (left > 0) {
        const m = Math.min(left, 12); left -= m;
        const rows = JSON.parse(await page.eval(`__rec.run(${m}, ${bot ? JSON.stringify(bot) : 'null'})`));
        for (const r of rows) {
          appendFileSync(join(OUT, 'log.jsonl'), JSON.stringify(r.log) + '\n');
          if (r.png) writeFileSync(join(OUT, `f_${String(r.log.tick).padStart(6, '0')}.png`), Buffer.from(r.png.split(',')[1], 'base64'));
          if (bot) { // expand the bot's choices into explicit +a/-a steps (held = state DURING that tick)
            const now = new Set(r.log.held);
            const ch = [];
            for (const a of now) if (!prevHeld.has(a)) ch.push('+' + a);
            for (const a of prevHeld) if (!now.has(a)) ch.push('-' + a);
            if (ch.length) { flushWait(); inputs.push(...ch); }
            pendingWait++; prevHeld = now;
          }
        }
      }
    };
    for (const raw of SCRIPT.split(',').map((s) => s.trim()).filter(Boolean)) {
      const [head, ...rest] = raw.split(':');
      if (head === 'wait') { pendingWait += Number(rest[0]) || 1; await run(Number(rest[0]) || 1); }
      else if (head === 'tap') { flushWait(); inputs.push(raw); await page.eval(`(__rec.hold(${JSON.stringify(rest[0])}), true)`); await run(1); await page.eval(`(__rec.release(${JSON.stringify(rest[0])}), true)`); }
      else if (head === 'eval') { flushWait(); inputs.push(raw); await page.eval(rest.join(':')); }
      else if (head === 'goto') {
        flushWait(); inputs.push(raw);
        const [scene, qs] = rest.join(':').split('?');
        const o = Object.fromEntries(new URLSearchParams(qs || ''));
        await page.eval(`(async () => { await __game.goto(${JSON.stringify(scene)}, ${JSON.stringify(o)}); return true; })()`);
        await run(2);
      } else if (head === 'bot') {
        prevHeld = new Set(JSON.parse(await page.eval('JSON.stringify([...__rec.held])')));
        await run(Number(rest[1]) || 60, rest[0]);
        flushWait();
      } else if (head.startsWith('+')) { flushWait(); inputs.push(raw); await page.eval(`(__rec.hold(${JSON.stringify(head.slice(1))}), true)`); }
      else if (head.startsWith('-')) { flushWait(); inputs.push(raw); await page.eval(`(__rec.release(${JSON.stringify(head.slice(1))}), true)`); }
      else { flushWait(); inputs.push(raw); await page.eval(`(__rec.hold(${JSON.stringify(head)}), true)`); await run(Number(rest[0]) || 1); await page.eval(`(__rec.release(${JSON.stringify(head)}), true)`); await run(1); }
    }
    flushWait();
    const info = await page.eval('JSON.stringify(__game.info())');
    writeFileSync(join(OUT, 'end-info.json'), info);
    if (page.errors.length) console.log('page errors:\n  ' + page.errors.slice(0, 10).join('\n  '));
  });
} finally { await server.close(); }
writeFileSync(join(OUT, 'inputs.txt'), `query: ${QUERY}\nscript: ${inputs.join(',')}\n`);
console.log('ok', OUT);
