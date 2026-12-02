// node src/game/art/deva/dev/piece-png.mjs <name> <out.png> : one deva piece alone on a transparent buffer, albedo, 1x,
// for tools/side-by-side.mjs against its S2/S3 crop. Names: head, headcracked, window, planter, canopy, table, vedika, slab.
// Owner: DEVA environment (R5).
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../../../../tools/png.mjs';
import { PixelBuf } from '../../../../engine/art/pixelbuf.js';
import { MAT } from '../../../../engine/art/materials.js';
import { head, lotusWindow, planter, canopy, nectarTable, vedika, slab } from '../pieces.js';
const [name, out] = process.argv.slice(2);
const P = {
  head: [48, 46, (b) => head(b, 24, 45, 18, 3, {})],
  headcracked: [40, 40, (b) => head(b, 20, 39, 15, 5, { cracked: true, tilt: -0.9 })],
  window: [48, 48, (b) => lotusWindow(b, 0, 0, 48, 48, 9)],
  planter: [30, 48, (b) => planter(b, 15, 47, 6, {})],
  canopy: [70, 72, (b) => canopy(b, 0, 10, 70, 72, 7, {})],
  table: [62, 22, (b) => nectarTable(b, 0, 21, 62, 8)],
  vedika: [64, 32, (b) => vedika(b, 0, 64, 31, 30, 4, {})],
  slab: [64, 20, (b) => slab(b, 0, 0, 64, 11)],
}[name];
const b = new PixelBuf(P[0], P[1], MAT.MARBLE); P[2](b);
const rgba = new Uint8Array(b.w * b.h * 4);
for (let i = 0; i < b.w * b.h; i++) { rgba[i * 4] = b.color[i * 4]; rgba[i * 4 + 1] = b.color[i * 4 + 1]; rgba[i * 4 + 2] = b.color[i * 4 + 2]; rgba[i * 4 + 3] = b.color[i * 4 + 3] ? 255 : 0; }
writeFileSync(out, encodePng(b.w, b.h, rgba));
console.log(out);
