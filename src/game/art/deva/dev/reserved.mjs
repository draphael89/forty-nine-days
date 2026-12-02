// node src/game/art/deva/dev/reserved.mjs <capture.png> <camX> <camY> <heroX> <heroFeetY> : counts soul-cyan-band and #ffffff
// pixels outside the hero box (the fixture's stand-in hero) in a final capture. Owner: DEVA (R5).
import { readFileSync } from 'node:fs';
import { decodePng } from '../../../../../tools/png.mjs';
import { oklab } from '../../../../engine/core/math.js';
const [f, cx, cy, hx, hy] = process.argv.slice(2); const img = decodePng(readFileSync(f));
const hue = (r, g, b) => { const L = oklab(r, g, b); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
const CY = hue(0x7f, 0xf6, 0xff)[0], dH = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const mx = hx - cx - 44, my = hy - cy - 60; let cyan = 0, white = 0, at = '';
for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
  if (x >= mx && x < mx + 100 && y >= my && y < my + 100) continue;
  if (x >= mx && x < mx + 100 && y >= my + 90 && y < my + 200) continue;   // its reflection in the water below
  const o = (y * img.w + x) * 4, r = img.rgba[o], g = img.rgba[o + 1], b = img.rgba[o + 2];
  if (r === 255 && g === 255 && b === 255) { white++; at ||= `white ${x},${y}`; continue; }
  const q = hue(r, g, b); if (q[1] > 0.06 && dH(q[0], CY) < 35) { cyan++; at ||= `cyan #${((r << 16) | (g << 8) | b).toString(16)} ${x},${y}`; }
}
console.log(`${f}: cyan ${cyan} white ${white} ${at}`);
