// node src/game/art/naraka/dev/sheet.mjs [--room foundry_floor] [--cam 0,256] [--camy 8] [--mode lit|albedo] [--scale 1] [--out out/naraka]
// Writes out/naraka/<room>-cam<x>-<mode>.png (CPU sketch; see compose.mjs). Owner: NARAKA environment (R5).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../../../tools/png.mjs';
import { NARAKA_ROOMS } from '../../../rooms/naraka/index.js';
import { buildRoom, composite } from './compose.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const roomId = arg('--room', 'foundry_floor'), cams = arg('--cam', '0').split(',').map(Number), mode = arg('--mode', 'lit'), scale = Number(arg('--scale', '1'));
const out = arg('--out', join(ROOT, 'out', 'naraka'));
mkdirSync(out, { recursive: true });
const t0 = process.hrtime.bigint();
const built = buildRoom(NARAKA_ROOMS[roomId], Number(arg('--seed', '7')));
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
for (const cx of cams) {
  const c = composite(built, cx, Number(arg('--camy', '8')), mode);
  let { w, h, rgba } = c;
  if (scale > 1) { const o = new Uint8Array(w * scale * h * scale * 4); for (let y = 0; y < h * scale; y++) for (let x = 0; x < w * scale; x++) { const s = (((y / scale) | 0) * w + ((x / scale) | 0)) * 4, d = (y * w * scale + x) * 4; o[d] = rgba[s]; o[d + 1] = rgba[s + 1]; o[d + 2] = rgba[s + 2]; o[d + 3] = 255; } rgba = o; w *= scale; h *= scale; }
  const f = join(out, `${roomId}-cam${cx}-${mode}.png`);
  writeFileSync(f, encodePng(w, h, rgba));
  console.log(`${f}  lights in view ${c.lights.length}  layer share ${c.layerShare.map((v) => (v * 100).toFixed(0)).join('/')}`);
}
console.log(`bake ${ms.toFixed(0)} ms; runtime ${JSON.stringify(built.rt?.info?.())}`);
