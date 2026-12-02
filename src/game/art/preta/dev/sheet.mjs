// node src/game/art/preta/dev/sheet.mjs [--room lantern_street] [--cam 0,640] [--mode lit|albedo] [--scale 2] [--out out/preta]
// Writes out/preta/<room>-cam<x>-<mode>.png (CPU sketch; see compose.mjs). Owner: PRETA environment (R4).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../../../tools/png.mjs';
import { PRETA_ROOMS } from '../../../rooms/preta/index.js';
import { buildRoom, composite } from './compose.mjs';
import { lanternBuf, censerBuf } from '../pieces.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const roomId = arg('--room', 'lantern_street'), cams = arg('--cam', '0,640').split(',').map(Number), mode = arg('--mode', 'lit'), scale = Number(arg('--scale', '1'));
const out = arg('--out', join(ROOT, 'out', 'preta'));
mkdirSync(out, { recursive: true });
const t0 = process.hrtime.bigint();
const built = buildRoom(PRETA_ROOMS[roomId], Number(arg('--seed', '7')));
// give the recorder's sprite regions their buffers
const bufs = { 'big': lanternBuf('big'), 'med': lanternBuf('med'), 'small': lanternBuf('small'), 'tiny': lanternBuf('tiny') };
const origDraw = built.rt?.draw;
if (built.rt) built.rt.draw = (r, tick, cam, player) => { const sp = r.sprite; r.sprite = (reg, x, y, layer) => { const b = reg.w === 13 && reg.h === 13 ? censerBuf() : Object.values(bufs).find((q) => q.w === reg.w && q.h === reg.h); sp.call(r, { ...reg, buf: b }, x, y, layer); }; origDraw(r, tick, cam, player); };
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
for (const cx of cams) {
  const c = composite(built, cx, Number(arg('--camy', '4')), mode);
  let { w, h, rgba } = c;
  if (scale > 1) { const o = new Uint8Array(w * scale * h * scale * 4); for (let y = 0; y < h * scale; y++) for (let x = 0; x < w * scale; x++) { const s = (((y / scale) | 0) * w + ((x / scale) | 0)) * 4, d = (y * w * scale + x) * 4; o[d] = rgba[s]; o[d + 1] = rgba[s + 1]; o[d + 2] = rgba[s + 2]; o[d + 3] = 255; } rgba = o; w *= scale; h *= scale; }
  const f = join(out, `${roomId}-cam${cx}-${mode}.png`);
  writeFileSync(f, encodePng(w, h, rgba));
  console.log(`${f}  lights in view ${c.lights.length}  layer share ${c.layerShare.map((v) => (v * 100).toFixed(0)).join('/')}`);
}
console.log(`bake ${ms.toFixed(0)} ms; runtime ${JSON.stringify(built.rt?.info?.())}`);
