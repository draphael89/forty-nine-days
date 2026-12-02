// The Burning and the Freezing bake hook: paints every plane of a naraka room from its tile map and decor markers,
// replacing bake.js's placeholder output.  def.hooks.bake(room, baked, seed)  (R4 room-hooks contract).
// DOM-free, deterministic: every choice reads the room seed and the marker's own position, never list order.
// Owner: NARAKA environment (R5).
//
// Planes (kit.PARALLAX):
//   FAR0 0.1  foundry smoke lit from below (hot) / ice-cavern haze with light banks (cold)       unlit, final values
//   FAR1 0.25 bottle kilns, arcades (hot) / colossal ice pillars, the Coil, the frozen crowd       unlit
//   FAR2 0.5  the mid plane: gantries with hanging crucibles, near kilns / near pillars and crowd  unlit
//   BACK 1    furnaces, brick towers, channel walls, chains / ice walls with frozen sinners         lit, never an occluder
//   PLAY 1    iron and ice terrain, catwalks, slag, ceilings, crucibles, braziers                  lit; occluders cast shadows
//   FRONT 1   (runtime: sparks, steam, frost motes)
//   FG 1.3    near-black frame                                                                       unlit
//
// Decor marker vocabulary (type 'decor', x / y in tiles like every marker; every other number in px). Far pieces
// carry `plane: 'far0' | 'far1' | 'far2'` and are placed in that plane's layer px (rooms/naraka/grid.js far()).
//   far0:  smoke { glows, horizon, dark } · icehaze { glows, dark }
//   far1/far2: kiln { w, h, mouth, neck, lit, mouthY } · arcade { x1, top } · gantry { x1, drop, crucibles, hang }
//          · farchain { to, sag } · pillar { top, w, lit, flare, lean } · crowd { x1, rows, r, gap }
//          · coil { r, thick, a0, a1 } · mist { tone, crest, amp } · midrow { gapK, hMin, hMax, skip } (far2, y = floor line)
//   back:  brickwall { w, bot, lit, rag, hot } (y = top) · furnace { w, h, topY, mouth, neck, mouthY, lit, radius, intensity } (x = centre, y = floor)
//          · tower { w, top, mouth, mouthX, mouthUp } (x = left, y = floor) · chanwall { w, bot } · chain { len, hook, dim }
//          · catenary { to, sag, every, drop } · rack { h, arm } (y = floor) · heap { w, h } (plane back | play)
//          · crucible { w, h, tilt, top, full, plane } (x, y = the hook) · cold kinds: see cold.js
//   play:  ceiling { th, gaps: [[x0, x1]] } · river { w, bot } (y = surface) · rail { w, h, step, broken } (y = floor)
//          · truss { w, bot, step, first } (y = catwalk top) · ingots { w, h } · hangdeck { w, top } (y = deck top)
//          · cplat { w, top } (a crucible platform over FIXTURE one-way tiles; x, y = deck left, top) · vent { h } (y = floor) · cracks { w, h, n, drips, light } · breakedge { h, dir } (x = the slab's end, y = its top)
//   fg:    fg { half: 'hot' | 'cold', ...paintHotFg / paintColdFg options } (layer px)
//   runtime (runtime.js): swing { len, w } · sparks { w, rate } · drip { every, light, radius, intensity } (molten drips falling from y) · pours come from tipped crucibles, steam from vents,
//          furnace pulses from furnaces, braziers / caustics from the cold markers
// Everything the runtime needs is handed over in baked.naraka.

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { chunkDescriptors } from '../../../engine/world/bake.js';
import { R, UNLIT_FAR, catenary } from './kit.js';
import { HOT_TONES, COLD_TONES, hotMidRow, paintSmoke, kiln, arcade, gantry, farChain, paintIceHaze, icePillar, crowd, coil, mistBank } from './far.js';
import { paintHotTerrain, ironCeiling, slagPool, brickWall, moltenCracks, breakEdge, crucPlatform, furnace, brickTower, channelWall, crucible, hookRack, slagHeap, steamVent, handrail, trusses, ingots, hangChain, CHAIN_T, CHAIN_DIM } from './hot.js';
import { paintHotFg, paintColdFg } from './fg.js';
import { COLD_KINDS, paintColdTerrain, STEEL_CHAIN } from './cold.js';

export const LIGHTS = Object.freeze({
  slag: { color: 0xea5a10, radius: 150, intensity: 0.95, z: 26 },             // DESIGN_LOCK naraka.lights slag_river (uplight)
  furnace: { color: 0xff9a2a, radius: 128, intensity: 1.0, z: 30 },           // foundry_mouth: radius 128, casts shadows, 2 s pulse
  tower: { color: 0xff9a2a, radius: 100, intensity: 0.85, z: 24 },
  pot: { color: 0xff9a2a, radius: 56, intensity: 0.55, z: 16 },
});

const iround = Math.round;

/**
 * @param {import('../../../engine/world/room.js').ParsedRoom} room
 * @param {{ layers: any[], lights: any[], chunks?: any[], stats?: any, [k: string]: any }} baked
 * @param {number} seed room seed
 */
export function dressNaraka(room, baked, seed) {
  seed >>>= 0;
  const P = room.env.parallax, { pxW, pxH } = room;
  const mk = (layer, mat) => new PixelBuf(layerExtent(pxW, VIEW_W, P[layer][0]), layerExtent(pxH, VIEW_H, P[layer][1]), mat);
  const far0 = mk(LAYER.FAR0, UNLIT_FAR), far1 = mk(LAYER.FAR1, UNLIT_FAR), far2 = mk(LAYER.FAR2, UNLIT_FAR);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL), play = new PixelBuf(pxW, pxH, MAT.METAL), front = new PixelBuf(pxW, pxH, MAT.EARTH);
  const fg = mk(LAYER.FG, MAT.FG_SILHOUETTE);
  const L = { back, play, front, far0, far1, far2, fg };
  const D = room.decor, of = (kind) => D.filter((m) => m.kind === kind);
  const ms = (m) => (seed ^ Math.imul(iround(m.x) + 7919, 0x9e3779b1) ^ Math.imul(iround(m.y) + 104729, 0x85ebca6b)) >>> 0;
  const lights = [];
  const nk = { furnaces: [], pours: [], vents: [], sparks: [], shimmer: [], braziers: [], figures: [], caustics: [], swings: [], drips: [] };
  const planeOf = (m) => (m.plane === 'far0' ? far0 : m.plane === 'far1' ? far1 : m.plane === 'far2' ? far2 : m.plane === 'play' ? play : m.plane === 'front' ? front : back);

  // ---- far planes ------------------------------------------------------------------------------------
  for (const m of of('smoke')) paintSmoke(far0, ms(m), { glows: m.glows ?? [], horizon: m.horizon, dark: m.dark });
  for (const m of of('icehaze')) paintIceHaze(far0, ms(m), { glows: m.glows ?? [], dark: m.dark });
  // far pieces in marker order would let list order decide overlaps; sort by plane then by y (taller pieces first)
  const farPieces = D.filter((m) => m.plane === 'far1' || m.plane === 'far2').slice().sort((a, b) => (a.plane < b.plane ? -1 : a.plane > b.plane ? 1 : (a.order ?? 0) - (b.order ?? 0) || a.x - b.x));
  for (const m of farPieces) {
    const b = planeOf(m), x = iround(m.x), y = iround(m.y), s = ms(m), hot = m.half !== 'cold';
    const T = m.plane === 'far2' ? (hot ? HOT_TONES.mid : COLD_TONES.mid) : (hot ? HOT_TONES.far : COLD_TONES.far);
    if (m.kind === 'kiln') kiln(b, x, y, m.w ?? 70, m.h ?? 150, T, s, { mouth: m.mouth, neck: m.neck, lit: m.lit, mouthY: m.mouthY });
    else if (m.kind === 'arcade') arcade(b, x, m.x1, m.top ?? y - 60, y, T, s, { span: m.span, pier: m.pier });
    else if (m.kind === 'gantry') gantry(b, x, m.x1, y, T, s, { drop: m.drop, crucibles: m.crucibles, hang: m.hang });
    else if (m.kind === 'farchain') farChain(b, x, y, m.to[0], m.to[1], m.sag ?? 10, T);
    else if (m.kind === 'pillar') icePillar(b, x, m.top ?? 0, y, m.w ?? 60, T, s, { lit: m.lit, flare: m.flare, lean: m.lean });
    else if (m.kind === 'crowd') crowd(b, x, m.x1, y, m.plane === 'far2' ? COLD_TONES.crowdMid : COLD_TONES.crowdFar, s, { rows: m.rows, r: m.r, gap: m.gap });
    else if (m.kind === 'coil') coil(b, x, y, m.r ?? 80, m.thick ?? 26, m.a0 ?? -3.1, m.a1 ?? 0.4, m.plane === 'far2' ? COLD_TONES.mid : COLD_TONES.far, s);
    else if (m.kind === 'midrow') hotMidRow(b, y, s, { gapK: m.gapK, hMin: m.hMin, hMax: m.hMax, skip: m.skip });
    else if (m.kind === 'mist') mistBank(b, y, m.tone ?? R.frost[0], m.crest ?? R.steel[3], s, m.amp ?? 14);
  }

  // ---- back plane --------------------------------------------------------------------------------------
  for (const m of of('brickwall')) brickWall(back, iround(m.x), iround(m.y), m.w ?? 100, m.bot ?? pxH, ms(m), { lit: m.lit, rag: m.rag, hot: m.hot });
  for (const m of of('chanwall')) channelWall(back, iround(m.x), iround(m.x) + m.w, iround(m.y), m.bot ?? pxH, ms(m));
  for (const m of of('tower')) {
    const mouth = brickTower(L, iround(m.x), m.top ?? 0, m.w ?? 80, iround(m.y), ms(m), { mouth: m.mouth, mouthX: m.mouthX, mouthUp: m.mouthUp });
    lights.push({ x: mouth.x, y: mouth.y, z: LIGHTS.tower.z, radius: m.radius ?? LIGHTS.tower.radius, color: LIGHTS.tower.color, intensity: m.intensity ?? LIGHTS.tower.intensity, flicker: 0.12, castsShadow: false, kind: 'tower' });
  }
  for (const m of of('furnace')) {
    const mouth = furnace(L, iround(m.x), iround(m.y), m.w ?? 140, m.h ?? 150, ms(m), { topY: m.topY, mouth: m.mouth, neck: m.neck, mouthY: m.mouthY, lit: m.lit });
    nk.furnaces.push({ x: mouth.x, y: mouth.y, r: mouth.r, radius: m.radius ?? LIGHTS.furnace.radius, intensity: m.intensity ?? LIGHTS.furnace.intensity, phase: (ms(m) % 120) });
    nk.shimmer.push({ x: mouth.x - Math.round(mouth.r * 0.7), y: mouth.y - Math.round(mouth.r * 1.1), w: Math.round(mouth.r * 1.4), h: Math.round(mouth.r * 1.2), k: 0.8 });   // inside the fire only
  }
  for (const m of of('chain')) hangChain(planeOf(m), iround(m.x), iround(m.y), m.len ?? 60, ms(m), { hook: m.hook, dim: m.dim, T: m.steel ? STEEL_CHAIN : null });
  for (const m of of('catenary')) catenary(planeOf(m), iround(m.x), iround(m.y), m.to[0], m.to[1], m.sag ?? 10, m.steel ? STEEL_CHAIN : m.dim ? CHAIN_DIM : CHAIN_T, { link: true, every: m.every, drop: m.drop, seed: ms(m), m: MAT.FIXTURE, thick: m.thick });
  for (const m of of('rack')) hookRack(planeOf(m), iround(m.x), iround(m.y), ms(m), { h: m.h, arm: m.arm });

  // ---- play plane --------------------------------------------------------------------------------------
  const cold = paintColdTerrain(L, room, seed, nk);                 // ice / stone tiles (returns the tile test it owns)
  paintHotTerrain(L, room, seed, cold);
  for (const m of of('river')) {
    const x0 = iround(m.x), x1 = x0 + (m.w ?? pxW), y = iround(m.y);
    slagPool(play, x0, x1, y, m.bot ?? pxH, ms(m), { crust: m.crust, hot: m.hot });
    for (let x = x0 + 70; x < x1; x += m.step ?? 160) lights.push({ x, y: y - 6, z: LIGHTS.slag.z, radius: m.radius ?? LIGHTS.slag.radius, color: LIGHTS.slag.color, intensity: m.intensity ?? LIGHTS.slag.intensity, flicker: 0.06, castsShadow: false, kind: 'slag' });
    // shimmer on the emissive slag only (WORLD_BIBLE: 'on emissive regions only'): from the skin down, never over the catwalk
    for (let x = x0; x < x1; x += 160) nk.shimmer.push({ x, y: y - 1, w: Math.min(160, x1 - x), h: 22, k: 0.7 });
    nk.sparks.push({ x0, x1, y });
  }
  // slag channels (hazard tiles) light the room from below too
  for (let ty = 0; ty < room.h; ty++) {
    let tx = 0;
    while (tx < room.w) {
      if (room.map.kinds[ty * room.w + tx] !== 3 || room.map.mats[ty * room.w + tx] !== MAT.SLAG) { tx++; continue; }
      let e = tx; while (e + 1 < room.w && room.map.kinds[ty * room.w + e + 1] === 3) e++;
      const x0 = tx * 16, x1 = (e + 1) * 16;
      lights.push({ x: iround((x0 + x1) / 2), y: ty * 16 + 2, z: 18, radius: 110 + (x1 - x0) * 0.4, color: LIGHTS.slag.color, intensity: 1.05, flicker: 0.06, castsShadow: false, kind: 'slag' });
      nk.shimmer.push({ x: x0, y: ty * 16 + 4, w: x1 - x0, h: 14, k: 1 });
      nk.sparks.push({ x0, x1, y: ty * 16 + 6 });
      tx = e + 1;
    }
  }
  for (const m of of('ceiling')) ironCeiling(play, pxW, m.gaps ?? [], ms(m), { th: m.th });
  for (const m of of('cracks')) {
    const x0 = iround(m.x), y0 = iround(m.y), drips = moltenCracks(play, x0, y0, x0 + (m.w ?? 200), y0 + (m.h ?? 48), m.n ?? 4, ms(m));
    for (const p of drips.slice(0, m.drips ?? 4)) { nk.drips.push({ x: p.x, y: p.y + 2, every: 40 + (p.x % 37) }); }
    if (m.light !== false) for (const p of drips.slice(0, 3)) lights.push({ x: p.x, y: p.y + 10, z: 18, radius: 120, color: LIGHTS.slag.color, intensity: 0.8, flicker: 0.08, castsShadow: false, kind: 'slag' });
  }
  for (const m of of('breakedge')) breakEdge(play, iround(m.x), iround(m.y), iround(m.y) + (m.h ?? 48), m.dir ?? -1, ms(m));
  for (const m of of('truss')) trusses(play, iround(m.x), iround(m.x) + m.w, iround(m.y) + 16, m.bot ?? pxH, ms(m), { step: m.step, first: m.first });
  for (const m of of('rail')) handrail(planeOf({ plane: m.plane ?? 'back' }), iround(m.x), iround(m.x) + m.w, iround(m.y), ms(m), { h: m.h, step: m.step, broken: m.broken });
  for (const m of of('ingots')) ingots(play, iround(m.x), iround(m.y), m.w, m.h, ms(m));
  for (const m of of('hangdeck')) {
    const x0 = iround(m.x), x1 = x0 + m.w, y = iround(m.y);
    for (const cx of [x0 + 5, x1 - 6]) hangChain(play, cx, m.top ?? 0, y - (m.top ?? 0), ms(m) + cx, { hook: false, dim: false });
  }
  for (const m of of('heap')) slagHeap(planeOf(m), iround(m.x), iround(m.y), m.w ?? 50, ms(m), { h: m.h, m: m.plane === 'play' ? MAT.STONE : MAT.BACKWALL });
  for (const m of of('vent')) { steamVent(play, iround(m.x), iround(m.y), ms(m), { h: m.h }); nk.vents.push({ x: iround(m.x), y: iround(m.y) - (m.h ?? 22) - 2 }); }
  for (const m of of('crucible')) {
    const b = planeOf(m), lip = crucible(b, iround(m.x), iround(m.y), ms(m), { w: m.w, h: m.h, tilt: m.tilt, chainTop: m.top ?? 0, full: m.full, dim: m.plane !== 'play', m: m.plane === 'play' ? MAT.METAL : MAT.FIXTURE });
    const potY = iround(m.y) + Math.round((m.h ?? 26) * 0.55) + 2;
    if (m.full !== false) lights.push({ x: iround(m.x), y: potY, z: LIGHTS.pot.z, radius: LIGHTS.pot.radius, color: LIGHTS.pot.color, intensity: LIGHTS.pot.intensity, flicker: 0.1, castsShadow: false, kind: 'pot' });
    if (m.tilt) {
      const yEnd = m.pourTo ?? groundBelow(room, lip.x, lip.y);
      nk.pours.push({ x: lip.x, y: lip.y, yEnd, w: m.pourW ?? 3 });
      nk.shimmer.push({ x: lip.x - 3, y: lip.y, w: 7, h: yEnd - lip.y, k: 0.6 });
    }
  }
  for (const m of of('cplat')) { crucPlatform(play, iround(m.x), iround(m.y), m.w ?? 48, m.top ?? 0, ms(m)); lights.push({ x: iround(m.x) + (m.w ?? 48) / 2, y: iround(m.y) - 14, z: 26, radius: 100, color: LIGHTS.pot.color, intensity: 0.75, flicker: 0.1, castsShadow: false, kind: 'pot' }); }   // the crust's glow lights its own rim and the climber
  for (const m of of('swing')) nk.swings.push({ x: m.x, y: m.y, len: m.len ?? 60, w: m.w ?? 18, amp: m.amp ?? 2.2 });
  for (const m of of('drip')) { nk.drips.push({ x: iround(m.x), y: iround(m.y), every: m.every }); if (m.light) lights.push({ x: iround(m.x), y: iround(m.y) + 8, z: 20, radius: m.radius ?? 110, color: LIGHTS.slag.color, intensity: m.intensity ?? 0.75, flicker: 0.08, castsShadow: false, kind: 'slag' }); }
  for (const m of of('sparks')) nk.sparks.push({ x0: iround(m.x), x1: iround(m.x) + (m.w ?? 40), y: iround(m.y), rate: m.rate });

  // ---- cold pieces (cold.js) ------------------------------------------------------------------------------
  for (const m of D) { const f = COLD_KINDS[m.kind]; if (f) f(L, m, ms(m), { room, lights, nk, planeOf }); }
  // a sinner's crack runs glow at runtime only where the crack is still visible (a later piece may have covered it)
  for (const fig of nk.figures) {
    const b = fig.layer === LAYER.PLAY ? play : back, keep = [];
    for (let k = 0; k < fig.runs.length; k += 3) {
      const y = fig.runs[k + 1]; let x = fig.runs[k], end = x + fig.runs[k + 2];
      while (x < end) { while (x < end && b.materialAt(x, y) !== MAT.GLYPH) x++; const s0 = x; while (x < end && b.materialAt(x, y) === MAT.GLYPH) x++; if (x > s0) keep.push(s0, y, x - s0); }
    }
    fig.runs = keep;
  }
  nk.figures = nk.figures.filter((f) => f.runs.length);

  // ---- foreground frame -------------------------------------------------------------------------------------
  for (const m of of('fg')) (m.half === 'cold' ? paintColdFg : paintHotFg)(fg, ms(m), m);

  back.deriveNormals({ strength: 0.45 });
  play.deriveNormals({ strength: 0.5 });
  front.deriveNormals({ strength: 0.5 });

  baked.layers = [
    { layer: LAYER.FAR0, buf: far0, x: 0, y: 0 }, { layer: LAYER.FAR1, buf: far1, x: 0, y: 0 }, { layer: LAYER.FAR2, buf: far2, x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 },
    { layer: LAYER.FRONT, buf: front, x: 0, y: 0 }, { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  ];
  let id = baked.lights.length;
  for (const l of lights) baked.lights.push({ id: id++, ...l });
  baked.naraka = nk;
  baked.chunks = chunkDescriptors(baked.layers);
  if (baked.stats) { baked.stats.lights = baked.lights.length; baked.stats.chunks = baked.chunks.length; }
  return baked;
}

/** world y of the first floor / one-way / hazard below (x, y), else the room's bottom */
export function groundBelow(room, x, y) {
  const tx = Math.floor(x / 16);
  for (let ty = Math.max(0, Math.floor(y / 16) + 1); ty < room.h; ty++) { const k = room.map.kinds[ty * room.w + tx]; if (k === 1 || k === 2) return ty * 16; if (k === 3) return ty * 16 + 6; }
  return room.pxH;
}
