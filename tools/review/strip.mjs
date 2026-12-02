// Review kit: a capture strip of one scripted action, with the camera taken out (world-space shifting),
// so a critic can read both the poses and whether the feet hold the ground. Owner: TOOLS (R4).
//
//   node tools/review/strip.mjs --script "right:36" [--pre "wait:30"] [--frames 12] [--every 3]
//        [--query "scene=room&seed=7&nohud=1"] [--entry index.html] [--name run] [--out out/review/strips]
//        [--cell 64x64] [--scale 3] [--feet 6,28] [--below 8] [--grid 16] [--view final]
//        [--gpu swiftshader] [--no-world] [--world-y feet|fixed] [--world-h 48] [--keep-frames]
//   node tools/review/strip.mjs --from out/review/strips/run        recompose from saved frames + meta.json
//
// --pre runs first (uncaptured), then --script runs tick by tick while a frame is captured every
// --every ticks (frame 0 is the tick before the script starts) until --frames frames exist. If the
// script ends early the last inputs are released and the remaining frames show the settle.
// Script grammar (the subset of tools/capture.mjs that makes sense tick by tick):
//   <action>:<ticks>   hold for N ticks        +<action> / -<action>   press and keep / release
//   wait:<ticks>       no new input            tap:<action>            hold for 1 tick
//   goto:<scene>?k=v   (in --pre only)         eval:<js>               (in --pre only)
// The subject is info().player: x,y is the body's top-left, so its feet centre is x+6, y+28 (--feet).
// Output: <out>/<name>-strip.png (LOCKED block over a WORLD-FIXED block, see README.md), <name>-meta.json
// (per frame: tick, cam, player) and, with --keep-frames, the raw 640x360 frames for --from.
// No game needed for composing: composeStrip() in lib.mjs is pure and checked in tools/checks/tools.mjs.

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../png.mjs';
import { composeStrip } from './lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes(k);
const NAME = arg('--name', 'strip'), OUT = arg('--out', join(ROOT, 'out', 'review', 'strips'));
const [CW, CH] = arg('--cell', '64x64').split('x').map(Number);
const [FX, FY] = arg('--feet', '6,28').split(',').map(Number);
const opts = { cellW: CW, cellH: CH, scale: Number(arg('--scale', '3')), grid: Number(arg('--grid', '16')), below: Number(arg('--below', '8')), world: !has('--no-world'), worldY: arg('--world-y', 'feet'), ...(arg('--world-h') ? { worldH: Number(arg('--world-h')) } : {}) };

/** script -> per-tick event lists; returns { events: Map<tick, string[]>, length } */
export function schedule(script) {
  const events = new Map(); let t = 0;
  const at = (tick, js) => { if (!events.has(tick)) events.set(tick, []); events.get(tick).push(js); };
  for (const raw of String(script || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [head, ...rest] = raw.split(':');
    const A = (a) => JSON.stringify(a);
    if (head === 'wait') t += Number(rest[0]) || 1;
    else if (head === 'tap') { at(t, `__game.input.hold(${A(rest[0])})`); at(t + 1, `__game.input.release(${A(rest[0])})`); t += 1; }
    else if (head.startsWith('+')) at(t, `__game.input.hold(${A(head.slice(1))})`);
    else if (head.startsWith('-')) at(t, `__game.input.release(${A(head.slice(1))})`);
    else if (head === 'goto' || head === 'eval' || head === 'shot' || head === 'strip') throw new Error(`"${head}" is not allowed in --script (use --pre for goto/eval)`);
    else { const n = Number(rest[0]) || 1; at(t, `__game.input.hold(${A(head)})`); at(t + n, `__game.input.release(${A(head)})`); t += n; }
  }
  return { events, length: t };
}

function write(frames, meta) {
  mkdirSync(OUT, { recursive: true });
  const { img, layout } = composeStrip(frames, opts);
  const f = join(OUT, `${NAME}-strip.png`); writeFileSync(f, encodePng(img.w, img.h, img.rgba));
  const mf = join(OUT, `${NAME}-meta.json`); writeFileSync(mf, JSON.stringify({ ...meta, layout: { ...layout, cells: undefined, world: layout.world && { ...layout.world, rows: undefined } } }, null, 1));
  // travel summary: world px moved by the feet between captured frames
  const dx = frames.slice(1).map((fr, i) => Math.round((fr.feet.x - frames[i].feet.x) * 100) / 100);
  console.log(`${frames.length} frames, feet x travel per step: ${dx.join(' ')}`);
  console.log([f, mf].join('\n'));
}

async function main() {
  if (arg('--from')) {
    const dir = arg('--from'), meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
    const frames = meta.frames.map((m) => ({ ...decodePng(readFileSync(join(dir, m.file))), cam: m.cam, feet: m.feet, tick: m.tick, label: m.label }));
    return write(frames, meta);
  }
  const SCRIPT = arg('--script'); if (SCRIPT === undefined) { console.error('usage: node tools/review/strip.mjs --script "right:36" [--pre "wait:30"] [--frames 12] [--every 3] [--query ...] [--name n]  |  --from <dir>'); process.exit(2); }
  const N = Number(arg('--frames', '12')), EVERY = Number(arg('--every', '3')), VIEW = arg('--view', 'final');
  const QUERY = arg('--query', 'scene=room&seed=7&nohud=1&save=0&mute=1'), ENTRY = arg('--entry', 'index.html'), PRE = arg('--pre', '');
  const { startServer } = await import('../serve.mjs'); const { withBrowser } = await import('../cdp.mjs');
  const { events } = schedule(SCRIPT);
  const server = await startServer({ quiet: true }); const frames = []; let errors = [];
  try {
    await withBrowser({ gpu: arg('--gpu', 'swiftshader'), width: 1280, height: 720 }, async (page) => {
      await page.goto(`${server.url}${ENTRY}?paused=1&${QUERY}`);
      await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
      for (const raw of PRE.split(',').map((s) => s.trim()).filter(Boolean)) {
        const [head, ...rest] = raw.split(':');
        if (head === 'goto') { const [scene, qs] = rest.join(':').split('?'); await page.eval(`(async () => { await __game.goto(${JSON.stringify(scene)}, ${JSON.stringify(Object.fromEntries(new URLSearchParams(qs || '')))}); __game.step(2); return true; })()`); }
        else if (head === 'eval') await page.eval(rest.join(':'));
        else { const s = schedule(raw); for (let t = 0; t <= s.length; t++) { for (const js of s.events.get(t) ?? []) await page.eval(`(${js}, true)`); if (t < s.length) await page.eval('(__game.step(1), true)'); } }
      }
      const grab = async (tick) => {
        const r = JSON.parse(await page.eval(`JSON.stringify({ png: __game.capture(${JSON.stringify(VIEW)}), info: __game.info() })`));
        const p = r.info.player, cam = r.info.cam;
        if (!p || !cam) throw new Error(`info() has no player/cam in scene "${r.info.scene}" (stubs: ${JSON.stringify(r.info.stubs ?? {})})`);
        const lab = `T${tick} ${String(p.anim ?? p.state ?? '').slice(0, 9)}${p.frame !== undefined ? ':' + p.frame : ''}`;
        frames.push({ ...decodePng(Buffer.from(r.png.split(',')[1], 'base64')), cam, feet: { x: p.x + FX, y: p.y + FY }, tick, label: lab, player: p, gameTick: r.info.tick });
      };
      await grab(0);
      for (let t = 0; frames.length < N; t++) {
        for (const js of events.get(t) ?? []) await page.eval(`(${js}, true)`);
        await page.eval('(__game.step(1), true)');
        if ((t + 1) % EVERY === 0) await grab(t + 1);
      }
      await page.eval('(__game.input.releaseAll(), true)');
      errors = page.errors.slice();
    });
  } finally { await server.close(); }
  const meta = { name: NAME, query: QUERY, entry: ENTRY, pre: PRE, script: SCRIPT, every: EVERY, view: VIEW, feet: [FX, FY],
    frames: frames.map((f, i) => ({ file: `f_${String(i).padStart(3, '0')}.png`, tick: f.tick, gameTick: f.gameTick, label: f.label, cam: f.cam, feet: f.feet, player: f.player })) };
  if (has('--keep-frames')) {
    const dir = join(OUT, NAME); mkdirSync(dir, { recursive: true });
    frames.forEach((f, i) => writeFileSync(join(dir, meta.frames[i].file), encodePng(f.w, f.h, f.rgba)));
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 1));
  }
  write(frames, meta);
  if (errors.length) console.log(`page reported ${errors.length} error(s):\n  ${errors.slice(0, 10).join('\n  ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(String(e.stack || e)); process.exitCode = 1; });
