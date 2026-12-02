// Room dressing (INTEGRATOR, R3): bake-time painting the room bake does not do yet, so the test rooms
// show every render layer. Adds the far sky / ridge (FAR0, parallax 0.25) and the far towers (FAR2,
// 0.75) next to bake.js's FAR1 pillars, moss/lichen tufts on exposed floors (FRONT), foreground
// silhouettes (FG, 1.3), and paints decor glyphs (marker kind 'rune') into the baked back wall.
// PLACEHOLDER look (no blind-A/B verdict); ART / rooms replace it with real far-plane painters.
// Technique adapted from RENDER's tools/fixtures/render-test.html (paintFar / paintFront / paintFg).
// DOM-free, deterministic: every choice reads hash/rand of the room seed (never Math.random).

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { PALETTE_SETS } from '../../engine/art/palette.js';
import { rand01, fbm } from '../../engine/core/rng.js';
import { TK } from '../../engine/phys/tilemap.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../engine/render/layers.js';

/** Ramps per palette set: sky, far mass, ink (darkest), lantern, moss, glyph. */
const THEME = {
  hub: { sky: ['hub', 'night_indigo'], mass: ['hub', 'mist_silver'], ink: ['hub', 'night_indigo'], lamp: ['hub', 'butter_lamp'], moss: ['hub', 'mist_silver'], glyph: ['hero', 'soul_cyan'] },
  preta: { sky: ['preta', 'mirage_silver'], mass: ['preta', 'incense_smoke'], ink: ['preta', 'soot'], lamp: ['preta', 'lantern_vermilion'], moss: ['preta', 'grave_moss'], glyph: ['hero', 'soul_cyan'] },
};
const ramp = (r) => PALETTE_SETS[r[0]][r[1]];
const pick = (rp, t) => rp[Math.max(0, Math.min(rp.length - 1, Math.round(t)))];

/**
 * Add the dressing layers to a baked room and paint decor into its back wall. Mutates `baked.layers`.
 * @param {import('../../engine/world/room.js').ParsedRoom} room
 * @param {{ layers: { layer: number, buf: PixelBuf, x: number, y: number }[] }} baked
 * @param {number} seed the room seed (same as the bake's)
 */
export function dressRoom(room, baked, seed) {
  const d = room.def.dress ?? {};
  const th = THEME[room.env.palette] ?? THEME.hub;
  if (d.far) {
    baked.layers.unshift({ layer: LAYER.FAR0, buf: paintSky(room, seed, th), x: 0, y: 0 });
    baked.layers.push({ layer: LAYER.FAR2, buf: paintTowers(room, seed, th), x: 0, y: 0 });
  }
  if (d.front) baked.layers.push({ layer: LAYER.FRONT, buf: paintTufts(room, seed, th), x: 0, y: 0 });
  if (d.fg) baked.layers.push({ layer: LAYER.FG, buf: paintFg(room, seed, th), x: 0, y: 0 });
  const back = baked.layers.find((L) => L.layer === LAYER.BACK);
  if (back) for (const m of room.decor) if (m.kind === 'rune') paintRune(back.buf, Math.round(m.x), Math.round(m.y), m.r ?? 11, ramp(th.glyph));
  return baked;
}

/** FAR0: night sky gradient, a distant ridge, far lantern dots (emissive). */
function paintSky(room, seed, th) {
  const k = room.env.parallax[LAYER.FAR0];
  const w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
  const b = new PixelBuf(w, h, MAT.FAR), sky = ramp(th.sky), ink = ramp(th.ink), lamp = ramp(th.lamp);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ridge = h * 0.62 + fbm(seed + 20, x, 0, 60, 3) * h * 0.2;
    if (y > ridge) b.set(x, y, ink[1], MAT.FAR, 0, 0);
    else {
      // stepped bands (no smooth gradient: the snap would dither it), brightest just above the ridge
      const t = 1 + Math.floor((y / ridge) * 2.99);
      b.set(x, y, pick(sky, t), MAT.FAR, 0, 0);
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(rand01(seed + 21, i, 0) * w), y = Math.floor(h * 0.7 + rand01(seed + 22, i, 0) * h * 0.25);
    if (b.covered(x, y)) b.set(x, y, lamp[3], MAT.FAR, 0, 220);
  }
  return b;
}

/** FAR2: tiered tower silhouettes with one lit window each. */
function paintTowers(room, seed, th) {
  const k = room.env.parallax[LAYER.FAR2];
  const w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
  const b = new PixelBuf(w, h, MAT.FAR), col = ramp(th.mass)[1], lamp = ramp(th.lamp);
  const n = Math.max(3, Math.round(w / 140)), base = Math.round(h * 0.9);
  for (let i = 0; i < n; i++) {
    const tx = Math.floor((i + 0.25 + rand01(seed + 31, i, 0) * 0.5) * (w / n));
    const tw = 22 + Math.floor(rand01(seed + 32, i, 0) * 24), tht = Math.floor(h * (0.35 + rand01(seed + 33, i, 0) * 0.3));
    for (let y = base - tht; y < h; y++) {
      const tier = Math.floor((y - (base - tht)) / 26), lip = (y - (base - tht)) % 26 < 3 ? 3 : 0;
      const half = (tw >> 1) + tier * 2 + lip;
      for (let x = tx - half; x <= tx + half; x++) if (x >= 0 && x < w) b.set(x, y, col, MAT.FAR, 1, 0);
    }
    b.set(tx, base - tht + 12, lamp[3], MAT.FAR, 1, 255);
    b.set(tx, base - tht + 13, lamp[2], MAT.FAR, 1, 200);
  }
  return b;
}

/** FRONT: 1-4 px tufts on exposed floor tops (non-colliding pixels that hide the grid). */
function paintTufts(room, seed, th) {
  const { map, w, h, pxW, pxH } = room;
  const b = new PixelBuf(pxW, pxH, MAT.FOLIAGE), moss = ramp(th.moss);
  for (let ty = 1; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (map.kindAt(tx, ty) !== TK.SOLID || map.kindAt(tx, ty - 1) !== TK.EMPTY) continue;
    const py = ty * 16;
    for (let x = tx * 16; x < tx * 16 + 16; x++) {
      if (rand01(seed + 40, x, ty) < 0.55) continue;
      const hgt = 1 + Math.floor(rand01(seed + 41, x, ty) * 4);
      for (let y = py - hgt; y < py; y++) b.set(x, y, pick(moss, 2 + (y === py - hgt ? 1 : 0)), MAT.FOLIAGE, 1, 0, 0, -0.5);
    }
  }
  return b;
}

/** FG (parallax 1.3): hanging vine strands from the top and low clumps along the bottom, darkest ink. */
function paintFg(room, seed, th) {
  const k = room.env.parallax[LAYER.FG];
  const w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
  const b = new PixelBuf(w, h, MAT.FG_SILHOUETTE), ink = ramp(th.ink)[0];
  for (let c = 0; c * 420 < w; c++) {
    const x0 = c * 420 + Math.floor(rand01(seed + 50, c, 0) * 160), cw = 90 + Math.floor(rand01(seed + 51, c, 0) * 80);
    for (let x = x0; x < Math.min(w, x0 + cw); x++) {
      const top = h - 4 - fbm(seed + 52, x, 0, 9, 2) * 34 * Math.sin(((x - x0) / cw) * Math.PI);
      for (let y = Math.floor(top); y < h; y++) b.set(x, y, ink, MAT.FG_SILHOUETTE, 0, 0);
    }
    const vx = c * 420 + 260 + Math.floor(rand01(seed + 53, c, 0) * 100);
    for (let i = 0; i < 6; i++) {
      const sx0 = vx + i * 9 + Math.floor(rand01(seed + 54, c, i) * 5), len = 20 + Math.floor(rand01(seed + 55, c, i) * 46);
      for (let y = 0; y < len; y++) { const sx = sx0 + Math.round(Math.sin(y * 0.2 + i) * 1.5); if (sx >= 0 && sx + 1 < w) { b.set(sx, y, ink, MAT.FG_SILHOUETTE, 0, 0); b.set(sx + 1, y, ink, MAT.FG_SILHOUETTE, 0, 0); } }
    }
  }
  return b;
}

/** A soul-cyan ring with a six-spoke wheel (D10: six spokes), emissive glyph pixels on the back wall. */
function paintRune(buf, cx, cy, R, cyan) {
  for (let y = cy - R - 1; y <= cy + R + 1; y++) for (let x = cx - R - 1; x <= cx + R + 1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    const ring = Math.abs(d - R) < 1.2, inner = Math.abs(d - R * 0.45) < 0.8, spoke = d < R && d > R * 0.45 && Math.abs(Math.sin(a * 3)) < 0.12;
    if (ring || inner || spoke) buf.set(x, y, ring ? cyan[3] : cyan[2], MAT.GLYPH, 1, ring ? 255 : 190, 0, 0);
  }
}
