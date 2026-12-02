// node src/game/bosses/mother_of_hunger/dev/sheet.mjs [--out out/mother] [--scale 4]
// Writes the boss's painted pieces as contact sheets at 1x and at --scale (default 4), unlit albedo on the
// reference sheet's grey, and each piece alone (for tools/side-by-side.mjs --diff beside the S7 crops).
// Owner: PRETA BOSS builder (R5).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../../../tools/png.mjs';
import { paintHead, paintHand, paintBell, paintCoin, paintMote, paintEmber, paintJaw, paintRooster, paintSmall, paintGrain, HEAD_POSES, HAND_POSES, paintBelly, bellyOverlay } from '../art.js';
import { withRim } from '../../../enemies/art/paint.js';
import { PixelBuf } from '../../../../engine/art/pixelbuf.js';
import { ARENA } from '../data.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', join(ROOT, 'out', 'mother')), SC = Number(arg('--scale', '4'));
mkdirSync(OUT, { recursive: true });
const BG = [0xcc, 0xcc, 0xcc];
function sheet(items, cols, pad = 4) {
  const rows = []; for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  const rh = rows.map((r) => Math.max(...r.map((b) => b.h))), cw = Math.max(...items.map((b) => b.w));
  const W = cols * (cw + pad) + pad, H = rh.reduce((a, b) => a + b + pad, pad);
  const rgba = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { rgba[i * 4] = BG[0]; rgba[i * 4 + 1] = BG[1]; rgba[i * 4 + 2] = BG[2]; rgba[i * 4 + 3] = 255; }
  let y0 = pad;
  rows.forEach((r, ri) => { r.forEach((b, ci) => { const x0 = pad + ci * (cw + pad); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const s = (y * b.w + x) * 4; if (!b.color[s + 3]) continue; const d = ((y0 + y) * W + x0 + x) * 4; rgba[d] = b.color[s]; rgba[d + 1] = b.color[s + 1]; rgba[d + 2] = b.color[s + 2]; } }); y0 += rh[ri] + pad; });
  return { w: W, h: H, rgba };
}
function up({ w, h, rgba }, k) { const o = new Uint8Array(w * k * h * k * 4); for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) { const s = (((y / k) | 0) * w + ((x / k) | 0)) * 4, d = (y * w * k + x) * 4; o[d] = rgba[s]; o[d + 1] = rgba[s + 1]; o[d + 2] = rgba[s + 2]; o[d + 3] = 255; } return { w: w * k, h: h * k, rgba: o }; }
const save = (name, img) => { writeFileSync(join(OUT, name), encodePng(img.w, img.h, img.rgba)); console.log(join(OUT, name)); };
const solo = (name, buf) => { const im = sheet([buf], 1, 0); save(name, im); };

const heads = HEAD_POSES.map((p) => paintHead(p));
const hands = HAND_POSES.map((p) => paintHand(p));
const items = [...heads.map((h) => h.buf), withRim(heads[1], 1), ...hands.map((h) => h.buf), withRim(hands[1], 1)];
const s1 = sheet(items, 7);
save('mother-sheet-1x.png', s1); save(`mother-sheet-${SC}x.png`, up(s1, SC));
const small = [paintBell().buf, paintJaw().buf, paintRooster(0).buf, paintRooster(1).buf, paintSmall('kneel').buf, paintSmall('reach').buf, paintSmall('eat').buf, paintCoin(0), paintCoin(1), paintMote(0), paintEmber(0), paintEmber(2), paintGrain()];
const s2 = sheet(small, 7);
save('mother-pieces-1x.png', s2); save(`mother-pieces-${SC}x.png`, up(s2, SC));
solo('head-rest.png', heads[0].buf); solo('head-gape.png', withRim(heads[1], 1)); solo('hand-open.png', hands[0].buf); solo('rooster.png', paintRooster(0).buf); solo('small.png', paintSmall('kneel').buf);
// the belly on its own plane
const B = ARENA.BELLY, pb = new PixelBuf(ARENA.W, ARENA.H);
paintBelly(pb, B, 7);
const crop = new PixelBuf(B.x1 - B.x0 + 1, B.base - B.top);
for (let y = 0; y < crop.h; y++) for (let x = 0; x < crop.w; x++) { const s = ((y + B.top) * pb.w + x + B.x0) * 4, d = (y * crop.w + x) * 4; for (let k = 0; k < 4; k++) crop.color[d + k] = pb.color[s + k]; }
solo('belly.png', crop);
save('belly-2x.png', up(sheet([crop], 1, 0), 2));
const wr = bellyOverlay(B, 7, 'wrath'); solo('belly-wrath.png', wr.buf);
