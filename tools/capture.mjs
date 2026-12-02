// Headless captures of the real game, driven through the debug handle (docs/HARNESS.md).
// Starts its own static server and headless browser, always stops both.
//
//   node tools/capture.mjs [--query "scene=room&realm=ossuary&room=r01&seed=7"]
//                          [--script "right:40,jump:1,wait:20,shot:after-jump,attack:1,strip:12:4:combo"]
//                          [--views final,albedo,normal,light] [--out out/captures] [--name run1]
//                          [--scale 2] [--gpu swiftshader|metal] [--page] [--strict] [--size 1280x720]
//                          [--entry index.html]
//
// Script steps (comma separated, run in order while the game is paused):
//   <action>:<ticks>        hold an action for N ticks, then release it (e.g. right:40)
//   +<action> / -<action>   press and keep holding / release an action
//   wait:<ticks>            step N ticks with no new input
//   tap:<action>            hold for 1 tick, then release
//   shot:<label>            capture every --views view now as <name>-<label>-<view>.png
//   strip:<n>:<every>:<label>  capture n 'final' frames, stepping <every> ticks between them, and
//                           write a labelled contact sheet <name>-<label>-strip.png (for motion review)
//   goto:<scene>?k=v&k=v    call __game.goto(scene, {k: v, ...}) then step 2 ticks
//   eval:<js>               evaluate JS in the page (no commas inside; use ; instead)
// A final shot labelled "end" is always taken.
// Title (R4-fix): the title menu reads input from its FIRST tick, so a script may start with "tap:jump" on
// scene=title (the 18-tick lead-in that silently dropped a first-step press is gone; "wait:20,tap:jump" still works).
// Stress (R4-fix): "eval:__game.cheat('spawn';'needle_neck';8)" is not valid (no commas inside eval); use
// "eval:__game.cheat(...['spawn'].concat(['needle_neck'];[8]))" or drive tools/cdp.mjs directly. info().render.lightsDropped
// counts in-view lights that lost their place to the 32 / 16 cap.
// --strict: page errors (exceptions, console errors/warnings) make the run exit 1.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';
import { withBrowser, Page } from './cdp.mjs';
import { decodePng, encodePng } from './png.mjs';
import { Img } from './image.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(k);
const QUERY = arg('--query', 'seed=7');
const SCRIPT = arg('--script', '');
const VIEWS = arg('--views', 'final').split(',').filter(Boolean);
const OUT = arg('--out', join(ROOT, 'out', 'captures'));
const NAME = arg('--name', 'cap');
const SCALE = Number(arg('--scale', '1'));
const GPU = /** @type {any} */ (arg('--gpu', 'swiftshader'));
const [W, H] = arg('--size', '1280x720').split('x').map(Number);
const ENTRY = arg('--entry', 'index.html');   // page to load, relative to samsara/

function upscale(png, k) {
  if (k <= 1) return png;
  const { w, h, rgba } = decodePng(png);
  const out = new Uint8Array(w * k * h * k * 4);
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
    const s = (((y / k) | 0) * w + ((x / k) | 0)) * 4, o = (y * w * k + x) * 4;
    out[o] = rgba[s]; out[o + 1] = rgba[s + 1]; out[o + 2] = rgba[s + 2]; out[o + 3] = 255;
  }
  return encodePng(w * k, h * k, out);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = await startServer({ quiet: true });
  const written = [];
  let errors = [];
  try {
    await withBrowser({ gpu: GPU, width: W, height: H }, async (page) => {
      const sep = QUERY ? '&' : '';
      await page.goto(`${server.url}${ENTRY}?paused=1${sep}${QUERY}`);
      await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
      const shot = async (label) => {
        for (const v of VIEWS) {
          const url = await page.eval(`__game.capture(${JSON.stringify(v)})`);
          const png = upscale(Buffer.from(String(url).split(',')[1], 'base64'), SCALE);
          const f = join(OUT, `${NAME}-${label}-${v}.png`);
          writeFileSync(f, png); written.push(f);
        }
        const info = await page.eval('JSON.stringify(__game.info())');
        const f = join(OUT, `${NAME}-${label}-info.json`);
        writeFileSync(f, info); written.push(f);
      };
      const strip = async (n, every, label) => {
        const frames = [];
        for (let i = 0; i < n; i++) {
          if (i) await page.eval(`(__game.step(${every}), true)`);
          const url = await page.eval('__game.capture("final")');
          frames.push(decodePng(Buffer.from(String(url).split(',')[1], 'base64')));
        }
        const fw = frames[0].w, fh = frames[0].h, cols = Math.min(n, 4), rows = Math.ceil(n / cols), pad = 18;
        const sheet = new Img(cols * fw + (cols + 1) * 4, rows * (fh + pad) + 4, 0x101018);
        frames.forEach((fr, i) => {
          const x = 4 + (i % cols) * (fw + 4), y = 4 + ((i / cols) | 0) * (fh + pad);
          sheet.text(`${label} ${i} T+${i * every}`, x, y, 0xe8e0c8, 2);
          sheet.blit(fr.rgba, fr.w, fr.h, x, y + pad - 4, 1);
        });
        const f = join(OUT, `${NAME}-${label}-strip.png`);
        writeFileSync(f, encodePng(sheet.w, sheet.h, sheet.rgba)); written.push(f);
      };
      for (const raw of SCRIPT.split(',').map((s) => s.trim()).filter(Boolean)) {
        const [head, ...rest] = raw.split(':');
        if (head === 'wait') await page.eval(`(__game.step(${Number(rest[0]) || 1}), true)`);
        else if (head === 'tap') await page.eval(`(__game.input.hold(${JSON.stringify(rest[0])}), __game.step(1), __game.input.release(${JSON.stringify(rest[0])}), true)`);
        else if (head === 'shot') await shot(rest[0] || 'shot');
        else if (head === 'strip') await strip(Number(rest[0]) || 8, Number(rest[1]) || 4, rest[2] || 'strip');
        else if (head === 'eval') await page.eval(rest.join(':'));
        else if (head === 'goto') {
          const [scene, qs] = rest.join(':').split('?');
          const o = Object.fromEntries(new URLSearchParams(qs || ''));
          await page.eval(`(async () => { await __game.goto(${JSON.stringify(scene)}, ${JSON.stringify(o)}); __game.step(2); return true; })()`);
        } else if (head.startsWith('+')) await page.eval(`(__game.input.hold(${JSON.stringify(head.slice(1))}), true)`);
        else if (head.startsWith('-')) await page.eval(`(__game.input.release(${JSON.stringify(head.slice(1))}), true)`);
        else await page.eval(`(__game.input.hold(${JSON.stringify(head)}), __game.step(${Number(rest[0]) || 1}), __game.input.release(${JSON.stringify(head)}), __game.step(1), true)`);
      }
      await shot('end');
      if (has('--page')) { const f = join(OUT, `${NAME}-page.png`); await page.screenshot(f); written.push(f); }
      errors = page.errors.slice();
    });
  } finally {
    await server.close();
  }
  console.log(written.join('\n'));
  if (errors.length) console.log(`page reported ${errors.length} error(s):\n  ${errors.slice(0, 20).join('\n  ')}`);
  if (errors.length && has('--strict')) process.exitCode = 1;
}

main().catch((e) => { console.error(String(e.stack || e)); process.exitCode = 1; });
