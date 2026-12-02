// node src/game/art/deva/dev/contact.mjs out.png a.png b.png ... : tiles 640x360 PNGs two per row (1x). Owner: DEVA (R5).
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from '../../../../../tools/png.mjs';
const [out, ...ins] = process.argv.slice(2);
const imgs = ins.map((f) => decodePng(readFileSync(f)));
const cols = 2, W = 640, H = 360, rows = Math.ceil(imgs.length / cols), o = new Uint8Array(W * cols * H * rows * 4);
imgs.forEach((im, k) => { const ox = (k % cols) * W, oy = Math.floor(k / cols) * H; for (let y = 0; y < Math.min(H, im.h); y++) for (let x = 0; x < Math.min(W, im.w); x++) { const s = (y * im.w + x) * 4, d = ((oy + y) * W * cols + ox + x) * 4; o.set(im.rgba.subarray(s, s + 4), d); } });
writeFileSync(out, encodePng(W * cols, H * rows, o));
console.log(out);
