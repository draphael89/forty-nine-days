// node src/game/art/deva/dev/pieces.mjs [--scale 3] -> out/deva/pieces.png: the deva pieces on a sky swatch,
// albedo, for side-by-side with refs/locked/S3-deva.png and S2-deva.png. Owner: DEVA environment (R5).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../../../tools/png.mjs';
import { PixelBuf } from '../../../../engine/art/pixelbuf.js';
import { MAT } from '../../../../engine/art/materials.js';
import { R, SKY } from '../kit.js';
import { sleepingFace, pavilion, isle } from '../far.js';
import { head, tree, post, vedika, lamp, planter, canopy, nectarTable, lotusWindow, gate, slab, bell, pool, wallMass } from '../pieces.js';
import { FAR } from '../kit.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const scale = Number(arg('--scale', '2'));
const W = 760, H = 420, b = new PixelBuf(W, H, MAT.MARBLE);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.set(x, y, SKY[Math.min(SKY.length - 1, 2 + Math.floor((y / H) * 4))], MAT.FG_SILHOUETTE, 0, 0);
sleepingFace(b, 110, 110, 62, 5, { T: FAR.far1, sun: 1, tilt: 0.28 });
head(b, 300, 120, 24, 9, { cracked: false });
head(b, 380, 120, 20, 11, { cracked: true, tilt: -0.9 });
pavilion(b, 500, 120, 60, FAR.far2, 3, { tiers: 2 });
isle(b, 640, 80, 4, { w: 110, depth: 60, pav: 1, trees: 2, T: FAR.far1 });
tree(b, 90, 400, 7, { h: 150, w: 130, dir: 1, long: 36 });
post(b, 220, 400, 100, 3, { leaf: true });
vedika(b, 250, 380, 400, 30, 4, {});
lamp(b, 270, 400, 60, 5);
planter(b, 330, 400, 6, {});
canopy(b, 380, 300, 70, 400, 7, {});
nectarTable(b, 470, 400, 60, 8);
lotusWindow(b, 550, 300, 48, 48, 9);
gate(b, 620, 400, 100, 90, 10);
slab(b, 400, 250, 96, 11);
bell(b, 520, 200, 14, 12);
for (let x = 0; x < W; x++) for (let y = 400; y < H; y++) b.set(x, y, R.ivory[2], MAT.MARBLE, 4, 0);
pool(b, 20, 260, 404, 420, 13, {});
wallMass(b, 700, 250, 60, 100, 14, {});
const rgba = new Uint8Array(W * scale * H * scale * 4);
for (let y = 0; y < H * scale; y++) for (let x = 0; x < W * scale; x++) { const s = (((y / scale) | 0) * W + ((x / scale) | 0)) * 4, d = (y * W * scale + x) * 4; rgba[d] = b.color[s]; rgba[d + 1] = b.color[s + 1]; rgba[d + 2] = b.color[s + 2]; rgba[d + 3] = 255; }
mkdirSync(join(ROOT, 'out', 'deva'), { recursive: true });
writeFileSync(join(ROOT, 'out', 'deva', 'pieces.png'), encodePng(W * scale, H * scale, rgba));
console.log('out/deva/pieces.png');
