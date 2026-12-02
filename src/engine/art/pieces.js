// Sample pieces for the gallery, tools/sheets.mjs and tools/checks/art.mjs: each material painter
// on a test landscape that exercises every surface input (open tops, a roofed top, an overhang
// with an underside, faces, a massive interior), the tile adapter on a small tile map, and a kit
// demo of every shape. DOM-free. Owner: ART (R3). Not room art: rooms call paintSurface() or the
// tile adapter directly.

import { PixelBuf, bulge } from './pixelbuf.js';
import { MAT } from './materials.js';
import { rampAt, HERO_OUTLINE } from './palette.js';
import { registerArt } from './registry.js';
import { surfaceOf, defineStamp, stepColor } from './kit.js';
import { paintSurface, installTilePainters } from './painters/index.js';
import './painters/masonry.js';
import './painters/earth.js';
import './painters/wood.js';

const W = 128, H = 88;

/** Test landscapes in px. Each rect: [x, y, w, h]. */
const SHAPES = {
  // ceiling chunk (roofs part of the floor), stepped main mass, floating ledge with an underside
  ledge: [[20, 0, 44, 10], [0, 40, 84, 48], [0, 28, 30, 12], [92, 22, 36, 24]],
  // boarded wall block, two thin decks (one-way shelves)
  boards: [[6, 30, 66, 58], [80, 40, 48, 6], [86, 64, 38, 5]],
  // back wall with a window hole (missing blocks gather at its silhouette)
  wall: [[0, 0, 128, 88]],
};

function maskOf(shape, mat, holes = []) {
  const m = new Uint8Array(W * H);
  for (const [x, y, w, h] of SHAPES[shape]) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) m[yy * W + xx] = mat;
  for (const [cx, cy, rx, ry] of holes) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 || (y > cy && Math.abs(x + 0.5 - cx) <= rx && y < cy + ry * 1.6)) m[y * W + x] = 0;
  return m;
}

const SETS = [{ set: 'preta' }, { set: 'hub' }];
const matPiece = (id, mat, shape, notes, opts = {}) => registerArt({
  id, kind: 'tile', size: { w: W, h: H }, params: { set: 'preta' }, variants: SETS, notes,
  bake(p, rng) {
    const buf = new PixelBuf(W, H, mat);
    const mask = maskOf(shape, mat, opts.holes);
    paintSurface(buf, surfaceOf(mask, W, H), { seed: rng.next(), set: p.set, plane: opts.plane ?? 'play' });
    return buf;
  },
});

matPiece('mat.masonry', MAT.STONE, 'ledge', 'Dressed stone: course lattice 8/7/9 px, tall blocks, per-block tone, lit top course, chipped corners, old render patches, cracks, moss stain + cap (preta), lichen lip (hub), drips under the overhang. Roofed top (left) gets no cap.');
matPiece('mat.earth', MAT.EARTH, 'ledge', 'Wet dark earth: eroded sides/underside, depth bands, pebbles, buried masonry deep inside, moss cap scaled by sky exposure, roots and strands under the overhang.');
matPiece('mat.wood', MAT.WOOD, 'boards', 'Old wood planks: boarded wall (5/6 px courses, butt joints, posts, knots, nails) and two edge-on decks with a lit lip. No perspective stripes (LOCK 5.1).');
matPiece('mat.backwall', MAT.BACKWALL, 'wall', 'Back-wall masonry: same lattice, darker, low relief, blocks missing near the window silhouette, vertical stains.', { plane: 'back', holes: [[64, 34, 18, 14]] });

// ---- the tile adapter (world/bake.js path) on a small tile map --------------------------------
const TILE_MAP = [
  '........',
  '..##....',
  '.#####..',
  '########',
  '########',
];
registerArt({
  id: 'mat.tiles', kind: 'tile', size: { w: 128, h: 80 }, params: { set: 'preta', mat: MAT.EARTH },
  variants: [{ set: 'preta', mat: MAT.EARTH }, { set: 'preta', mat: MAT.STONE }, { set: 'hub', mat: MAT.STONE }],
  notes: 'installTilePainters() adapter: per-tile painting from TileCtx.open flags only (no map). Compare with mat.earth / mat.masonry: seams must not show.',
  bake(p, rng) {
    const tw = TILE_MAP[0].length, th = TILE_MAP.length, buf = new PixelBuf(tw * 16, th * 16, p.mat);
    /** @type {Map<string, (ctx: any) => void>} */
    const reg = new Map();
    installTilePainters((plane, m, fn) => reg.set(`${plane}:${m}`, fn), { mats: [p.mat] });
    const solid = (x, y) => y >= 0 && y < th && x >= 0 && x < tw && TILE_MAP[y][x] === '#';
    const roomSeed = rng.next();
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      if (!solid(tx, ty)) continue;
      reg.get(`play:${p.mat}`)({ buf, tx, ty, px: tx * 16, py: ty * 16, mat: p.mat, kind: 1, seed: 0, roomSeed, plane: 'play', palette: p.set,
        open: { up: !solid(tx, ty - 1), down: !solid(tx, ty + 1) && ty + 1 < th, left: !solid(tx - 1, ty) && tx > 0, right: !solid(tx + 1, ty) && tx + 1 < tw } });
    }
    buf.deriveNormals({ strength: 0.5 });
    return buf;
  },
});

// ---- kit demo: every shape primitive, bulge, stamp, outline (outer only), inner separation ----
const EYE = defineStamp(['bbbbb', 'bcbcb', 'bbbbb'], {
  b: { c: rampAt('hero.hero_bone', 2), h: 6, m: MAT.ACTOR_SKIN },
  c: { c: rampAt('hero.soul_cyan', 3), h: 6, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
});
registerArt({
  id: 'kit.shapes', kind: 'fixture', size: { w: 112, h: 40 }, variants: [{}], seedless: true,
  notes: 'Kit primitives: rect, ellipse+bulge, capsule (analytic round limb), poly, line, thickLine, arc, stamp; the outer outline skips the ring hole.',
  bake() {
    const b = new PixelBuf(112, 40, MAT.ACTOR);
    const ink = (i) => rampAt('hero.hero_ink', i), bone = (i) => rampAt('hero.hero_bone', i);
    b.rect(2, 8, 12, 24, (x, y, u) => ({ c: ink(u < 0.3 ? 3 : 2), h: 4 }));
    b.ellipse(26, 20, 7, 9, (x, y, u) => ({ c: bone(u < 0.35 ? 2 : u > 0.75 ? 0 : 1), h: 4 + bulge(u, 4) }));
    b.capsule(38, 6, 46, 34, 3.5, 2, (x, y, u, v) => ({ c: ink(v < -0.3 ? 3 : 2), h: 3 + 3 * Math.sqrt(Math.max(0, 1 - v * v)), n: [v * 0.8, 0] }));
    b.poly([[52, 34], [58, 6], [64, 34]], (x, y, u) => ({ c: ink(u < 0.4 ? 3 : 1), h: 3 + bulge(u, 2) }));
    b.line(68, 6, 74, 34, { c: bone(3), h: 2 });
    b.thickLine(72, 6, 80, 34, 3, (x, y, u, v) => ({ c: bone(v < 0 ? 2 : 1), h: 3 }));
    b.arc(96, 20, 9, -Math.PI, Math.PI, 3, (x, y, u) => ({ c: rampAt('hero.soul_cyan', u < 0.5 ? 2 : 3), h: 3, e: 0.6, m: MAT.ACTOR_EMISSIVE }));
    b.deriveNormals({ strength: 0.9 });
    b.stamp(EYE, 23, 13);
    // inner separation: the ellipse pixels touching the capsule in front step one ramp darker
    for (let y = 0; y < b.h; y++) for (let x = 30; x < 36; x++) {
      if (b.materialAt(x, y) !== MAT.ACTOR || !b.covered(x + 1, y) || b.heightAt(x + 1, y) <= b.heightAt(x, y)) continue;
      b.set(x, y, stepColor(b.colorAt(x, y), -1), MAT.ACTOR, b.heightAt(x, y), 0);
    }
    b.outline(HERO_OUTLINE);
    return b;
  },
});
