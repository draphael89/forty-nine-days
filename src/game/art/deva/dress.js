// Gilded Wilt bake hook: paints every plane of a deva room from its tile map and its decor markers,
// replacing bake.js's placeholder output. def.hooks.bake(room, baked, seed) (room-hooks contract, R4).
// DOM-free, deterministic: every choice reads the room seed and the marker's own position, never list
// order. Owner: DEVA environment (R5).
//
// Planes (parallax in kit.PARALLAX):
//   FAR0 0.1  the dusk sky and the low sun                          unlit, final palette values
//   FAR1 0.25 floating isles with pavilions, the sleeping face      unlit
//   FAR2 0.5  mid architecture on a cloud bank, the upward fall     unlit
//   BACK 1    trees, posts, railings, lamps, windows, garlands      lit, never an occluder
//   PLAY 1    marble terrace, slabs, gates, heads, pools, tables    lit; occluders cast the shadows
//   FRONT 1   (runtime petals and pollen)                          lit
//   FG 1.3    near-black frame: drapery, vines, urns, leaves       unlit
//
// Decor marker vocabulary (type 'decor', x / y in tiles like every marker, other numbers in px):
//   far0:  sky { sunX, sunY, sunR, horizon, stage, dynamic }   (sunX / sunY in far0 layer px; dynamic: the runtime draws the sky)
//   far1 / far2 (layer px): strata { h, n } (y = top of the band) · isle { w, depth, pav, trees, pavX, pavW } · face { s, tilt } · cloud { amp } (y = crest)
//                · midrow { gapK } (y = floor line) · upfall { h, w } · pavilion { w, tiers }
//   back:  tree { h, w, dir, long } · post { h, w, leaf } · vedika { w, h, span, broken, plane } · garland { to, sag, every, wilt }
//          · lamp { h, ring, plane } · window { w, h } · wall { w, h, tone, ragTop } · gate { w, h, plane }
//   play:  head { r, cracked, tilt } · planter { w, h, tree } · table { w } · bed { w } · bell { r } · canopy { w, base, sag }
//          · pool { w, to } (y = surface line, to = bottom px)
//   fg (layer px): fgswag { w, d, side } · fgvine { len } · fgbranch { len, dir, th, drop, hang } · fgpillar { w, side } · fgurn { s, kind } · fgleaf { w, d }
//   runtime (runtime.js): rgarland · pollen · petals · heads · beam · sunset

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { chunkDescriptors } from '../../../engine/world/bake.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, FAR, UNLIT_FAR, r01 } from './kit.js';
import { paintSky, cloudBank, isle, sleepingFace, midRow, upFall, pavilion, strata } from './far.js';
import { paintTerrain, vedika, post, tree, garland, lamp, lotusWindow, planter, head, canopy, nectarTable, pool, wallMass, gate, bell, bed, paintFg } from './pieces.js';

/** Halo lamp light (DESIGN_LOCK palettes.deva.light.accent halo: #ffe27a, r 48, 0.6, pulsing in the runtime). */
export const HALO_LIGHT = Object.freeze({ color: 0xffe27a, radius: 64, intensity: 0.75, z: 22 });
/** Sky-pool uplight (accent sky_pool_uplight: #8468ac, r 160, 0.4). */
export const POOL_LIGHT = Object.freeze({ color: 0x8468ac, radius: 160, intensity: 0.5, z: 10 });

const iround = Math.round;

/**
 * @param {import('../../../engine/world/room.js').ParsedRoom} room
 * @param {{ layers: any[], lights: any[], chunks?: any[], stats?: any }} baked
 * @param {number} seed room seed
 */
export function dressDeva(room, baked, seed) {
  seed >>>= 0;
  const P = room.env.parallax, { pxW, pxH } = room;
  const mk = (layer, mat) => new PixelBuf(layerExtent(pxW, VIEW_W, P[layer][0]), layerExtent(pxH, VIEW_H, P[layer][1]), mat);
  const far0 = mk(LAYER.FAR0, UNLIT_FAR), far1 = mk(LAYER.FAR1, UNLIT_FAR), far2 = mk(LAYER.FAR2, UNLIT_FAR);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL), play = new PixelBuf(pxW, pxH, MAT.MARBLE), front = new PixelBuf(pxW, pxH, MAT.FOLIAGE);
  const fg = mk(LAYER.FG, MAT.FG_SILHOUETTE);
  const D = room.decor, of = (kind) => D.filter((m) => m.kind === kind);
  const ms = (m) => (seed ^ Math.imul(iround(m.x) + 7919, 0x9e3779b1) ^ Math.imul(iround(m.y) + 104729, 0x85ebca6b)) >>> 0;
  const px = (m) => iround(m.x), py = (m) => iround(m.y);
  const planeOf = (m, dflt) => ((m.plane ?? dflt) === 'play' ? play : (m.plane ?? dflt) === 'front' ? front : back);
  const lights = [], halos = [];
  const sun = room.def.sunSide ?? 1;

  // ---- far planes --------------------------------------------------------------------------------
  const sky = of('sky')[0];
  if (sky && !sky.dynamic) paintSky(far0, seed + 101, { sunX: sky.sunX ?? far0.w * 0.7, sunY: sky.sunY ?? far0.h * 0.55, sunR: sky.sunR, horizon: sky.horizon, stage: sky.stage ?? 0 });
  for (const m of D) {
    const plane = m.plane === 'far1' ? far1 : m.plane === 'far2' ? far2 : null;
    if (!plane) continue;
    const T = m.plane === 'far2' ? (m.near ? FAR.near : FAR.far2) : FAR.far1, x = px(m), y = py(m), s = ms(m);
    if (m.kind === 'face') sleepingFace(plane, x, y, m.s ?? 80, s, { T, sun, tilt: m.tilt });
    else if (m.kind === 'isle') isle(plane, x, y, s, { w: m.w ?? 80, depth: m.depth, pav: m.pav, trees: m.trees, pavX: m.pavX, pavW: m.pavW, T, sun });
    else if (m.kind === 'upfall') upFall(plane, x, y, m.h ?? 120, m.w ?? 16, s);
    else if (m.kind === 'pavilion') pavilion(plane, x, y, m.w ?? 40, T, s, { tiers: m.tiers, sun });
    else if (m.kind === 'strata') strata(plane, y, y + (m.h ?? 80), s, { n: m.n });
  }

  // cloud banks last on each far plane: the isles' and the face's feet sink into them
  for (const m of D) {
    const plane = m.plane === 'far1' ? far1 : m.plane === 'far2' ? far2 : null;
    if (!plane) continue;
    const T = m.plane === 'far2' ? (m.near ? FAR.near : FAR.far2) : FAR.far1, x = px(m), y = py(m), s = ms(m);
    if (m.kind === 'cloud') cloudBank(plane, y, m.T === 'hl' ? { d: R.haze[0], b: R.haze[1], l: R.haze[2], hl: R.haze[3] } : T, s, { amp: m.amp, x0: m.x0, x1: m.x1 });
  }

  // the mid row stands in front of its cloud bank
  for (const m of of('midrow')) midRow(m.plane === 'far1' ? far1 : far2, py(m), ms(m), { gapK: m.gapK, T: m.near === false ? FAR.far2 : FAR.near, sun });

  // ---- back plane ----------------------------------------------------------------------------------
  for (const m of of('wall')) wallMass(back, px(m), py(m), m.w ?? 64, m.h ?? 64, ms(m), { tone: m.tone, ragTop: m.ragTop, leafK: m.leafK });
  for (const m of of('window')) {
    const c = lotusWindow(planeOf(m, 'back'), px(m), py(m), m.w ?? 48, m.h ?? 48, ms(m));
    lights.push({ x: c.x, y: c.y, z: 12, radius: m.radius ?? 96, color: 0xffe27a, intensity: m.intensity ?? 0.4, flicker: 0, castsShadow: false, kind: 'window' });
  }
  for (const m of of('tree')) tree(back, px(m), py(m), ms(m), { h: m.h, w: m.w, dir: m.dir, long: m.long });
  for (const m of of('gate')) gate(planeOf(m, 'back'), px(m), py(m), m.w ?? 96, m.h ?? 110, ms(m));
  for (const m of of('post')) post(planeOf(m, 'back'), px(m), py(m), m.h ?? 90, ms(m), { w: m.w, leaf: m.leaf });
  for (const m of of('vedika')) vedika(planeOf(m, 'back'), px(m), px(m) + (m.w ?? 96), py(m), m.h ?? 30, ms(m), { span: m.span, broken: m.broken });
  for (const m of of('garland')) garland(planeOf(m, 'back'), px(m), py(m), m.to[0], m.to[1], m.sag ?? 10, ms(m), { every: m.every, wilt: m.wilt });
  for (const m of of('lamp')) {
    const f = lamp(planeOf(m, 'back'), px(m), py(m), m.h ?? 56, ms(m), { ring: m.ring, halo: m.halo });
    halos.push({ x: f.x, y: f.y, z: HALO_LIGHT.z, radius: m.radius ?? HALO_LIGHT.radius, color: HALO_LIGHT.color, intensity: m.intensity ?? HALO_LIGHT.intensity, kind: 'halo' });
  }

  // ---- play plane ------------------------------------------------------------------------------------
  paintTerrain(play, room, seed, { noCeiling: room.def.noCeiling });
  // petal drifts on every exposed floor top, on the FRONT plane (in front of feet: micro-detail breaks the line)
  for (let ty = 1; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
    const k = room.map.kindAt(tx, ty), above = room.map.kindAt(tx, ty - 1);
    if (k !== 1 || above === 1) continue;
    for (let x = tx * 16; x < tx * 16 + 16; x++) {
      const n = fbm(seed + 91 >>> 0, x, ty, 23, 2);
      if (n < 0.6) continue;
      const hgt = n > 0.72 ? 2 : 1;
      for (let y = 0; y < hgt; y++) front.set(x, ty * 16 - 1 - y, r01(seed + 92, x, y) < 0.3 ? R.umber[3] : y ? R.rose[3] : R.rose[2], MAT.FOLIAGE, 2, 0);
    }
  }
  for (const m of of('pool')) {
    const pads = pool(play, px(m), px(m) + (m.w ?? 160), py(m), m.to ?? pxH, ms(m), { pads: m.pads });
    const n = Math.max(1, Math.round((m.w ?? 160) / 200));
    for (let k = 0; k < n; k++) lights.push({ x: px(m) + iround(((k + 0.5) * (m.w ?? 160)) / n), y: py(m) + 4, z: POOL_LIGHT.z, radius: POOL_LIGHT.radius, color: POOL_LIGHT.color, intensity: m.intensity ?? POOL_LIGHT.intensity, flicker: 0, castsShadow: false, kind: 'pool' });
    void pads;
  }
  for (const m of of('canopy')) canopy(play, px(m), py(m), m.w ?? 64, m.base ?? pxH, ms(m), { sag: m.sag });
  for (const m of of('head')) head(play, px(m), py(m), m.r ?? 20, ms(m), { cracked: m.cracked, tilt: m.tilt });
  for (const m of of('planter')) planter(planeOf(m, 'play'), px(m), py(m), ms(m), { w: m.w, h: m.h, tree: m.tree });
  for (const m of of('table')) for (const g of nectarTable(play, px(m), py(m), m.w ?? 60, ms(m))) lights.push({ x: g.x, y: g.y, z: 14, radius: 40, color: 0xfbe6a2, intensity: 0.5, flicker: 0.08, castsShadow: false, kind: 'nectar' });
  for (const m of of('bed')) bed(play, px(m), py(m), m.w ?? 64, ms(m));
  for (const m of of('bell')) bell(planeOf(m, 'play'), px(m), py(m), m.r ?? 14, ms(m));

  // ---- foreground frame ------------------------------------------------------------------------------
  paintFg(fg, seed + 707, {
    topY: room.def.fgTopY ?? (pxH <= 400 ? Math.floor((pxH - VIEW_H) * P[LAYER.FG][1]) + 2 : 0),   // the top edge where the camera rests
    swags: of('fgswag').map((m) => ({ x: px(m), w: m.w ?? 120, d: m.d ?? 30, side: m.side ?? 0 })),
    vines: of('fgvine').map((m) => ({ x: px(m), len: m.len ?? 60 })),
    branches: of('fgbranch').map((m) => ({ x: px(m), y: py(m), len: m.len ?? 120, dir: m.dir ?? 1, th: m.th, drop: m.drop, hang: m.hang })),
    pillars: of('fgpillar').map((m) => ({ x: px(m), w: m.w ?? 24, side: m.side ?? -1, clumps: m.clumps })),
    urns: of('fgurn').map((m) => ({ x: px(m), s: m.s ?? 1, kind: m.pot })),
    leaves: of('fgleaf').map((m) => ({ x: px(m), w: m.w ?? 40, d: m.d ?? 30 })),
    bottomY: fg.h, baseLift: room.def.fgBase ?? 12, baseMin: room.def.fgBaseMin ?? 7,
  });

  back.deriveNormals({ strength: 0.45 });
  play.deriveNormals({ strength: 0.5 });
  front.deriveNormals({ strength: 0.5 });

  baked.layers = [
    { layer: LAYER.FAR0, buf: far0, x: 0, y: 0 }, { layer: LAYER.FAR1, buf: far1, x: 0, y: 0 }, { layer: LAYER.FAR2, buf: far2, x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 },
    { layer: LAYER.FRONT, buf: front, x: 0, y: 0 }, { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  ].filter((L) => !L.buf.isEmpty(0, 0, L.buf.w, L.buf.h) || L.layer === LAYER.PLAY);
  // RENDER's per-room env fields pass through (as the hub and preta do)
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'fogColors', 'grade', 'shaft', 'water', 'shimmer']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];

  baked.devaHalos = halos;   // pulsing lights, drawn by runtime.js (not steady baked lights)
  let id = baked.lights.length;
  for (const l of lights) baked.lights.push({ id: id++, ...l });
  baked.chunks = chunkDescriptors(baked.layers);
  if (baked.stats) { baked.stats.lights = baked.lights.length; baked.stats.chunks = baked.chunks.length; }
  return baked;
}
