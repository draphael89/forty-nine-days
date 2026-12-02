// Room bake: paints a parsed room into per-layer PixelBufs (renderer.setRoom chunks them) and
// returns its lights. DOM-free and synchronous (a worker / time-sliced version is the PHYS
// builder's job; when paused or stepped, bakes must stay synchronous — game-agent-harness §1).
//
// Painters are looked up by material id in a registry, so the ART builder replaces the
// PLACEHOLDER painters below by calling registerTilePainter() from its own modules.
// Seeds: every painter gets hash3(roomSeed, tx, ty); the room seed comes from the run's root
// seed (createStreams(root).seedFor('room:' + id, visit)), so a different run seed changes
// the stone (that is what makes "a different seed must differ" honest).
//
// PHYS owns this file (R3 spine API kept: bakeRoom -> { layers, lights, seed, stats }, registerTilePainter).
// Added in R3 (PHYS): TileCtx.map / TileCtx.room (painters may read neighbours beyond one tile),
// registerSurfacePainter(plane, fn) (one whole-plane call per bake, for ART's distance-field painters), and
// bakeRoom also returns { collision, markers, planes, chunks } (see BakedRoom below).

import { PixelBuf } from '../art/pixelbuf.js';
import { MAT } from '../art/materials.js';
import { rampAt } from '../art/palette.js';
import { hash2, hash3, rand01, fbm } from '../core/rng.js';
import { TK, TILE } from '../phys/tilemap.js';
import { LAYER, LAYER_NAMES, LAYER_COUNT, VIEW_W, VIEW_H, layerExtent } from '../render/layers.js';

/**
 * @typedef {Object} TileCtx
 * @property {PixelBuf} buf      the layer buffer (room-sized, world px)
 * @property {number} tx @property {number} ty   tile coords
 * @property {number} px @property {number} py   tile top-left in px
 * @property {number} mat        material id
 * @property {number} kind       TK kind (play layer) or TK.SOLID for back-wall tiles
 * @property {number} seed       hash3(roomSeed, tx, ty)
 * @property {number} roomSeed
 * @property {{ up: boolean, down: boolean, left: boolean, right: boolean }} open  neighbour is not the same solid kind
 * @property {'play'|'back'} plane
 * @property {string} palette    palette set of the room
 * @property {import('../phys/tilemap.js').Tilemap} map   the room's collision map (read only)
 * @property {import('./room.js').ParsedRoom} room
 */

/** @typedef {(ctx: TileCtx) => void} TilePainter */

/** @type {Map<string, TilePainter>} key `${plane}:${mat}` */
const PAINTERS = new Map();

/**
 * Register a painter for a material on a plane ('play' | 'back'). Later registrations win.
 * @param {'play'|'back'} plane @param {number} mat @param {TilePainter} fn
 */
export function registerTilePainter(plane, mat, fn) { PAINTERS.set(`${plane}:${mat}`, fn); }

/**
 * @typedef {Object} SurfaceCtx  one call per plane per bake (ART's whole-room material painters)
 * @property {import('./room.js').ParsedRoom} room
 * @property {import('../phys/tilemap.js').Tilemap} map
 * @property {Uint8Array} mask   material id per tile of this plane (w x h; 0 = empty). play: tiles of any
 *                                non-empty kind; back: the back-wall grid
 * @property {Uint8Array} kinds  TK kind per tile (play) or TK.SOLID / TK.EMPTY (back)
 * @property {number} w @property {number} h  tiles
 * @property {number} seed   room seed
 * @property {string} palette palette set
 * @property {'play'|'back'} plane
 */
/** @type {Map<string, (buf: PixelBuf, ctx: SurfaceCtx) => void>} */
const SURFACE = new Map();
/**
 * Register a whole-plane painter (answers ART's R3 contract request). bakeRoom calls it once per plane
 * AFTER the per-tile painters and BEFORE deriveNormals; it may overwrite any pixel. Later wins.
 * @param {'play'|'back'} plane @param {(buf: PixelBuf, ctx: SurfaceCtx) => void} fn  (null removes it)
 */
export function registerSurfacePainter(plane, fn) { if (fn) SURFACE.set(plane, fn); else SURFACE.delete(plane); }

/**
 * @typedef {Object} BakedLayer
 * @property {number} layer  LAYER id @property {PixelBuf} buf @property {number} x @property {number} y  origin in layer space px
 */
/**
 * @typedef {Object} BakedLight  world px; the renderer's addLight shape
 * @property {number} x @property {number} y @property {number} z @property {number} radius
 * @property {number} color @property {number} intensity @property {number} flicker
 * @property {boolean} castsShadow @property {string} kind @property {number} id
 */

/**
 * @param {import('./room.js').ParsedRoom} room
 * @param {number} seed room seed (from the run's streams)
 * @returns {{ layers: BakedLayer[], lights: BakedLight[], seed: number, stats: Record<string, number> }}
 */
export function bakeRoom(room, seed) {
  seed >>>= 0;
  const { w, h, pxW, pxH, map } = room;
  const play = new PixelBuf(pxW, pxH, MAT.STONE);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL);
  let painted = 0;

  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const k = map.kinds[ty * w + tx];
    if (k !== TK.EMPTY) {
      const mat = map.mats[ty * w + tx];
      const same = (x, y) => map.kindAt(x, y) === k;
      const ctx = { buf: play, tx, ty, px: tx * TILE, py: ty * TILE, mat, kind: k, seed: hash3(seed, tx, ty), roomSeed: seed,
        open: { up: !same(tx, ty - 1), down: !same(tx, ty + 1), left: !same(tx - 1, ty), right: !same(tx + 1, ty) }, plane: /** @type {'play'} */ ('play'), palette: room.env.palette, map, room };
      const fn = PAINTERS.get(`play:${mat}`) ?? (k === TK.ONEWAY ? paintPlank : k === TK.HAZARD ? paintSpikes : paintStone);
      fn(ctx); painted++;
    }
    const bm = room.back[ty * w + tx];
    if (bm) {
      const bs = (x, y) => x >= 0 && y >= 0 && x < w && y < h && room.back[y * w + x] !== 0;
      const ctx = { buf: back, tx, ty, px: tx * TILE, py: ty * TILE, mat: bm, kind: TK.SOLID, seed: hash3(seed ^ 0x5bd1e995, tx, ty), roomSeed: seed,
        open: { up: !bs(tx, ty - 1), down: !bs(tx, ty + 1), left: !bs(tx - 1, ty), right: !bs(tx + 1, ty) }, plane: /** @type {'back'} */ ('back'), palette: room.env.palette, map, room };
      (PAINTERS.get(`back:${bm}`) ?? paintBackWall)(ctx);
    }
  }
  for (const plane of /** @type {Array<'play'|'back'>} */ (['play', 'back'])) {
    const fn = SURFACE.get(plane);
    if (!fn) continue;
    const mask = new Uint8Array(w * h), kinds = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (plane === 'play') { kinds[i] = map.kinds[i]; mask[i] = map.kinds[i] !== TK.EMPTY ? map.mats[i] : 0; }
      else { mask[i] = room.back[i]; kinds[i] = room.back[i] ? TK.SOLID : TK.EMPTY; }
    }
    fn(plane === 'play' ? play : back, { room, map, mask, kinds, w, h, seed, palette: room.env.palette, plane });
  }
  play.deriveNormals({ strength: 0.5 });
  back.deriveNormals({ strength: 0.4 });

  /** @type {BakedLight[]} */
  const lights = [];
  room.lights.forEach((m, i) => {
    const color = typeof m.color === 'string' ? parseInt(m.color.replace('#', ''), 16) : (m.color ?? 0xf0a93a);
    lights.push({ id: i, x: m.x, y: m.y, z: m.z ?? 24, radius: m.radius ?? 96, color, intensity: m.intensity ?? 1, flicker: m.flicker ?? 0, castsShadow: !!m.castsShadow, kind: m.kind ?? 'point' });
    if ((m.kind ?? 'point') === 'torch') paintTorch(play, Math.round(m.x), Math.round(m.y), hash2(seed, i));
  });
  // R3 FIXER (review F5): ground bounce. Each torch gets a low, unshadowed light of its own colour on
  // the first floor top below it (<= 8 tiles), so its pool reaches the ground the way the bar's lamp
  // halos do. The renderer scales kind 'bounce' by look.bounceK (URL ?bouncek=0 turns it off for A/B).
  const nTorch = lights.length;
  for (let i = 0; i < nTorch; i++) {
    const L = lights[i];
    if (L.kind !== 'torch') continue;
    const tx = Math.floor(L.x / TILE);
    for (let ty = Math.floor(L.y / TILE) + 1, end = ty + 8; ty < end && ty < h; ty++) {
      const k = map.kindAt(tx, ty);
      if (k === TK.SOLID || k === TK.ONEWAY) {
        lights.push({ id: lights.length, x: L.x, y: ty * TILE - 3, z: 8, radius: Math.round(Math.min(L.radius * 0.6, 96)), color: L.color, intensity: L.intensity, flicker: 0, castsShadow: false, kind: 'bounce' });
        break;
      }
    }
  }

  /** @type {BakedLayer[]} */
  const layers = [{ layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 }];
  const far = paintFarSilhouettes(room, seed);
  if (far) layers.unshift(far);
  const chunks = chunkDescriptors(layers);
  return {
    layers, lights, seed, stats: { tiles: painted, lights: lights.length, chunks: chunks.length },
    collision: map, markers: groupMarkers(room), planes: planeDescriptors(room), chunks,
  };
}

/** Chunk edge in px (the renderer's CHUNK; render/renderer.js uses the same 256). */
export const CHUNK_PX = 256;

/**
 * Non-empty CHUNK_PX cells of every baked layer, with their tight bounds (layer space px).
 * @param {BakedLayer[]} layers
 * @returns {{ layer: number, cx: number, cy: number, x: number, y: number, w: number, h: number }[]}
 */
export function chunkDescriptors(layers) {
  const out = [];
  for (const L of layers) for (let cy = 0; cy < L.buf.h; cy += CHUNK_PX) for (let cx = 0; cx < L.buf.w; cx += CHUNK_PX) {
    const bb = L.buf.bounds(cx, cy, CHUNK_PX, CHUNK_PX);
    if (bb) out.push({ layer: L.layer, cx: cx / CHUNK_PX, cy: cy / CHUNK_PX, x: L.x + bb.x, y: L.y + bb.y, w: bb.w, h: bb.h });
  }
  return out;
}

/**
 * One descriptor per layer: parallax factor and the layer-space size that covers the room.
 * @param {import('./room.js').ParsedRoom} room
 * @returns {{ layer: number, name: string, kx: number, ky: number, w: number, h: number }[]}
 */
export function planeDescriptors(room) {
  const out = [];
  for (let l = 0; l < LAYER_COUNT; l++) {
    const [kx, ky] = room.env.parallax[l];
    out.push({ layer: l, name: LAYER_NAMES[l], kx, ky, w: layerExtent(room.pxW, VIEW_W, kx), h: layerExtent(room.pxH, VIEW_H, ky) });
  }
  return out;
}

/**
 * Markers grouped by what consumes them (px coordinates, see room.js Marker).
 * @param {import('./room.js').ParsedRoom} room
 */
export function groupMarkers(room) {
  const by = (t) => room.markers.filter((m) => m.type === t);
  return { spawns: room.spawns, doors: room.doors, enemies: room.enemies, props: room.props, decor: room.decor, lights: room.lights, triggers: by('trigger'), cameras: by('camera') };
}

// ---- PLACEHOLDER painters (R3 spine). Not final art: the ART builder replaces them. ----------

/** Brick courses with mortar on top/left edges, per-brick tone, bevelled relief. */
function paintStone(c) {
  const { buf, px, py, seed, open } = c;
  const R = 'hub.wet_stone';
  for (let y = 0; y < TILE; y++) {
    const course = y >> 3, off = (course + c.ty * 2) & 1 ? 4 : 0;
    for (let x = 0; x < TILE; x++) {
      const bx = (x + off) >> 3, lx = (x + off) & 7, ly = y & 7;
      const brick = hash3(seed, bx, course);
      const mortar = lx === 0 || ly === 0;
      let tone = 1 + (brick % 3 === 0 ? 1 : 0);
      const n = fbm(c.roomSeed, px + x, py + y, 6, 2);
      if (n > 0.66) tone++;
      if (n < 0.3) tone--;
      if (open.up && y < 2) tone = 3;              // lit lip on exposed tops
      if (!open.up && !open.left && !open.right && !open.down) tone = Math.min(tone, 1); // deep rock darker
      tone = Math.max(0, Math.min(3, tone));
      const h = mortar ? 1 : 3 + (brick & 1) + (lx === 1 || ly === 1 ? -1 : 0);
      buf.set(px + x, py + y, rampAt(R, mortar ? 0 : tone), MAT.STONE, h, 0);
    }
  }
}

/** Back wall: darker, lower-relief blocks. */
function paintBackWall(c) {
  const { buf, px, py, seed } = c;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const mortar = (x & 15) === 0 || (y & 7) === 0;
    const t = rand01(seed, x >> 3, y >> 3) > 0.6 ? 2 : 1;
    buf.set(px + x, py + y, rampAt('hub.wet_stone', mortar ? 0 : t), MAT.BACKWALL, mortar ? 0 : 2, 0);
  }
}

/** One-way ledge: a 5 px plank on the tile top, the rest empty. */
function paintPlank(c) {
  const { buf, px, py, seed } = c;
  for (let y = 0; y < 5; y++) for (let x = 0; x < TILE; x++) {
    const grain = rand01(seed, x >> 2, y) > 0.7 ? 1 : 0;
    const tone = y === 0 ? 3 : y === 4 ? 0 : 1 + grain;
    buf.set(px + x, py + y, rampAt('hero.ferry_wood', tone), MAT.WOOD, 4 - (y === 4 ? 2 : 0), 0);
  }
  // a bracket under each plank end
  if (c.open.left) for (let y = 5; y < 9; y++) buf.set(px + 1, py + y, rampAt('hub.wet_stone', 3), MAT.METAL, 2, 0);
  if (c.open.right) for (let y = 5; y < 9; y++) buf.set(px + 14, py + y, rampAt('hub.wet_stone', 3), MAT.METAL, 2, 0);
}

/** Hazard: a row of spikes in the bottom half of the tile. */
function paintSpikes(c) {
  const { buf, px, py } = c;
  for (let s = 0; s < 4; s++) {
    const cx = px + s * 4 + 2;
    for (let y = 0; y < 8; y++) {
      const half = Math.floor((y + 1) / 4);
      for (let x = -half; x <= half; x++) buf.set(cx + x, py + 8 + y, rampAt('hub.mist_silver', y < 2 ? 3 : 1), MAT.SPIKES, 6 - y / 2, 0);
    }
  }
}

/** Wall sconce + flame at the light position (every light has a painted emitter, WORLD_BIBLE §10). */
function paintTorch(buf, x, y, seed) {
  // INTEGRATOR R3: the sconce is MAT.FIXTURE (non-occluding metal) so a castsShadow torch does not shadow itself
  for (let k = 0; k < 6; k++) buf.set(x - 1 + (k & 1), y + 3 + (k >> 1), rampAt('hub.wet_stone', 3), MAT.FIXTURE, 3, 0);
  buf.set(x - 2, y + 3, rampAt('hub.wet_stone', 2), MAT.FIXTURE, 3, 0);
  buf.set(x + 1, y + 3, rampAt('hub.wet_stone', 2), MAT.FIXTURE, 3, 0);
  const flame = [[0, 0, 4], [-1, 1, 3], [0, 1, 4], [1, 1, 3], [-1, 2, 2], [0, 2, 3], [1, 2, 2], [0, -1, 3], [(seed & 1) ? 1 : -1, -2, 2]];
  for (const [dx, dy, t] of flame) buf.set(x + dx, y + dy, rampAt('hub.butter_lamp', t), MAT.FLAME, 6, 200 + t * 10, 0, 0);
}

/** A far-plane band of pale pillars and arches (layer FAR1, parallax 0.5). */
function paintFarSilhouettes(room, seed) {
  const k = room.env.parallax[LAYER.FAR1][0], ky = room.env.parallax[LAYER.FAR1][1];
  const W = layerExtent(room.pxW, VIEW_W, k), H = layerExtent(room.pxH, VIEW_H, ky);
  const buf = new PixelBuf(W, H, MAT.FAR);
  let x = 0, i = 0;
  while (x < W) {
    const w = 18 + (hash2(seed, i) % 22), gap = 30 + (hash2(seed, i + 99) % 60);
    const top = Math.floor(H * 0.08 + (hash2(seed, i + 7) % Math.floor(H * 0.25)));
    for (let yy = top; yy < H; yy++) for (let xx = 0; xx < w; xx++) {
      const edge = xx === 0 || xx === w - 1;
      buf.set(x + xx, yy, rampAt('hub.night_indigo', edge ? 2 : 3), MAT.FAR, 1, 0);
    }
    x += w + gap; i++;
  }
  return { layer: LAYER.FAR1, buf, x: 0, y: 0 };
}
