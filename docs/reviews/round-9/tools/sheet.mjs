// Contact sheet from a rec.mjs folder.
//   node sheet.mjs --repo <checkout> --in <recdir> --from <tick> --to <tick> [--every 1] [--cols 8]
//                  [--crop WxH] [--follow hero|enemy|none] [--at x,y (screen centre for --follow none)]
//                  [--scale 2] [--out file.png] [--label state|kit|none]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REPO = arg('--repo', process.cwd());
const { decodePng, encodePng } = await import(pathToFileURL(join(REPO, 'tools/png.mjs')).href);
const { Img } = await import(pathToFileURL(join(REPO, 'tools/image.mjs')).href);
const IN = arg('--in'), FROM = Number(arg('--from', '0')), TO = Number(arg('--to', '1e9'));
const EVERY = Number(arg('--every', '1')), COLS = Number(arg('--cols', '8')), SCALE = Number(arg('--scale', '2'));
const [CW, CH] = arg('--crop', '640x360').split('x').map(Number);
const FOLLOW = arg('--follow', CW < 640 ? 'hero' : 'none');
const AT = arg('--at', '').split(',').map(Number);
const LABEL = arg('--label', 'kit');
const OUT = arg('--out', join(IN, `sheet-${FROM}-${TO}.png`));
const DY = Number(arg('--dy', '0'));
const logs = readFileSync(join(IN, 'log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const rows = logs.filter((l) => l.tick >= FROM && l.tick <= TO && (l.tick - FROM) % EVERY === 0 && existsSync(join(IN, `f_${String(l.tick).padStart(6, '0')}.png`)));
if (!rows.length) { console.error('no frames in range'); process.exit(1); }
const pad = 12, cols = Math.min(COLS, rows.length), nrows = Math.ceil(rows.length / cols);
const cw = CW * SCALE, ch = CH * SCALE;
const sheet = new Img(cols * (cw + 4) + 4, nrows * (ch + pad + 4) + 4, 0x101018);
let lock = null;
rows.forEach((l, i) => {
  const fr = decodePng(readFileSync(join(IN, `f_${String(l.tick).padStart(6, '0')}.png`)));
  let cx = 320, cy = 180;
  if (FOLLOW === 'hero' && l.p && l.cam) { cx = Math.round(l.p.x + 6 - l.cam.x); cy = Math.round(l.p.y + 14 - l.cam.y) + DY; }
  else if (FOLLOW === 'lock' && l.p && l.cam) { if (!lock) lock = { x: l.p.x + 6, y: l.p.y + 14 + DY }; cx = Math.round(lock.x - l.cam.x); cy = Math.round(lock.y - l.cam.y); }
  else if (FOLLOW === 'enemy' && l.enemies && l.enemies[0] && l.cam) { cx = Math.round(l.enemies[0].x - l.cam.x); cy = Math.round(l.enemies[0].y - l.cam.y) + DY; }
  else if (AT.length === 2 && !Number.isNaN(AT[0])) { cx = AT[0]; cy = AT[1]; }
  let x0 = Math.max(0, Math.min(640 - CW, cx - (CW >> 1))), y0 = Math.max(0, Math.min(360 - CH, cy - (CH >> 1)));
  const crop = new Uint8Array(CW * CH * 4);
  for (let y = 0; y < CH; y++) crop.set(fr.rgba.subarray(((y0 + y) * 640 + x0) * 4, ((y0 + y) * 640 + x0 + CW) * 4), y * CW * 4);
  const X = 4 + (i % cols) * (cw + 4), Y = 4 + ((i / cols) | 0) * (ch + pad + 4);
  const k = l.kit || {};
  const f = l.feel || {};
  let txt = `${l.tick}`;
  if (LABEL === 'kit') txt += ` ${l.p ? l.p.state : ''} ${k.atk ? k.atk + '/' + (k.phase ?? '') : ''}${f.hitstopLeft ? ' HS' + f.hitstopLeft : ''}`;
  else if (LABEL === 'state') txt += ` ${l.p ? l.p.state : ''}`;
  sheet.text(txt.slice(0, Math.floor(cw / 4)), X, Y, 0xe8e0c8, 1);
  sheet.blit(crop, CW, CH, X, Y + pad - 2, SCALE);
});
writeFileSync(OUT, encodePng(sheet.w, sheet.h, sheet.rgba));
console.log(OUT, `${sheet.w}x${sheet.h}`, rows.length, 'frames');
