// Hungry Lanterns bake hook: paints every plane of a preta room from its tile map and its decor
// markers, replacing bake.js's placeholder output (the hub-indigo FAR1 band included).
//   def.hooks.bake(room, baked, seed)   (the R4 room-hooks contract, docs/contract-requests.md)
// DOM-free, deterministic: every choice reads the room seed and the marker's own position, never
// list order. Owner: PRETA environment (R4).
//
// Planes (parallax in kit.PARALLAX):
//   FAR0 0.1  incense haze, rock curtains                         unlit, final palette values
//   FAR1 0.25 skull stacks, pagodas                                unlit
//   FAR2 0.5  market halls, towers, far lantern strings            unlit
//   BACK 1    niche walls, stall interiors, crates, grate glow     lit, never an occluder
//   PLAY 1    boardwalk, stone, teeth, decks, posts, counters      lit; occluders cast the shadows
//   FRONT 1   ash drifts, incense wisps (MOTE: coloured by lights) lit, in front of actors
//   FG 1.3    near-black frame: stone teeth, pots, rope            unlit
//
// Decor marker vocabulary (type 'decor', x / y in tiles like every marker, other numbers in px):
//   plane far0: haze { glows, curtains }
//   plane far1 / far2: skullstack { height, w, r } · pagoda { tiers, w, tierH, roofH } · hall { w, floor }
//                      · tower { w, height } · farstring { to, sag, n, big, front }      (x, y = base / start, layer px)
//   far2 only: midrow { gapK, hMin, hMax, skip } (y = floor line in layer px): the soot stall row in front of the mist
//   back: niche { cols, rows, cap } · crate { w, h } · skulls { w, h, r } · pier { w, h } · fountain { w } · shelf { cols, rows }
//         · rock { w, h, shape: 'pillar' | 'arch' | 'curtain', rag, archH } · hang { w, n, len } · rope { to, sag }
//   play: stall { w, hi, lo, dir, counter, goods, swags } · bridge { w, floor, posts } · pole { base, arm }
//         · grate { w, h } · jars { n } · table { collapsed } · gate { w, h, posts } · hangplat { w, top }
//   front: ash { w, h } · wisp { len, dir, amp, rise } · mirage { w }
//   fg (layer px): fgside { w, h, side } (R5) · fgpot { s, lid, pot: 'jar' | 'round' | 'broken' | 'bowls' | 'post' } · fgrope { pts } · fgquiet { w } · fgmass { w, d }
//   R5 (hall.js): play altar { w, kind } · back maskwall { cols, rows } · play vent { w }
//   runtime (see runtime.js): string · lantern · censer · vent { w, lift } · pool { w } (the Craving's mirage pools)

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { chunkDescriptors } from '../../../engine/world/bake.js';
import { R, UNLIT_FAR, skullPile, sootStone, wood } from './kit.js';
import { paintHaze, skullStack, pagoda, marketHall, farString, tower, mistBank, midRow, FAR_TONES } from './far.js';
import { altar, maskWall, vent } from './hall.js';
import { STAGE_BAND, stageMask, applyStageBand, outOfBand, stageLamps } from './stage.js';
import { caveRoof, rope, fountain, skullShelf, gateRoof, mirage, nicheWall, stall, paintTerrain, bridge, crate, pole, grate, ashDrift, jars, offeringTable, ashTable, hangPlatform, wisp, paintFg, rockMass, hangers, BONE_LIT, BONE_DIM } from './street.js';

/** Butter-lamp cluster light (DESIGN_LOCK palettes.preta.light.accent skull_niche_lamps: aggregated). */
export const NICHE_LIGHT = Object.freeze({ color: 0xffb070, radius: 96, intensity: 0.34, z: 26, flicker: 0.1 });   // R4-fix: 0.42 -> 0.34, the recess glow carries each flame

const iround = Math.round;

/**
 * @param {import('../../../engine/world/room.js').ParsedRoom} room
 * @param {{ layers: { layer: number, buf: PixelBuf, x: number, y: number }[], lights: any[], chunks?: any[], [k: string]: any }} baked
 * @param {number} seed room seed
 */
export function dressPreta(room, baked, seed) {
  seed >>>= 0;
  const P = room.env.parallax, { pxW, pxH } = room;
  const mk = (layer, mat) => new PixelBuf(layerExtent(pxW, VIEW_W, P[layer][0]), layerExtent(pxH, VIEW_H, P[layer][1]), mat);
  const far0 = mk(LAYER.FAR0, UNLIT_FAR), far1 = mk(LAYER.FAR1, UNLIT_FAR), far2 = mk(LAYER.FAR2, UNLIT_FAR);
  const back = new PixelBuf(pxW, pxH, MAT.BACKWALL), play = new PixelBuf(pxW, pxH, MAT.STONE), front = new PixelBuf(pxW, pxH, MAT.EARTH);
  const fg = mk(LAYER.FG, MAT.FG_SILHOUETTE);
  const L = { back, play, front };
  const D = room.decor, of = (kind) => D.filter((m) => m.kind === kind);
  const ms = (m) => (seed ^ Math.imul(iround(m.x) + 7919, 0x9e3779b1) ^ Math.imul(iround(m.y) + 104729, 0x85ebca6b)) >>> 0;
  const lights = [];
  // R9 (change 4): the stage band behind the actors in the fight rooms (stage.js); null = off for this room
  const band = STAGE_BAND.on && room.def?.stageBand ? stageMask(room, seed ^ 0x57a6e) : null;
  const keep = band ? outOfBand(band, room) : () => true;

  // ---- far planes --------------------------------------------------------------------------------
  const haze = of('haze')[0];
  paintHaze(far0, seed + 101, { glows: haze?.glows ?? [], curtains: haze?.curtains ?? [] });
  for (const m of D) {
    const plane = m.plane === 'far1' ? far1 : m.plane === 'far2' ? far2 : m.plane === 'far0' ? far0 : null;
    if (!plane) continue;
    const T = m.plane === 'far2' ? FAR_TONES.mid : FAR_TONES.far, x = iround(m.x), y = iround(m.y), s = ms(m);
    if (m.kind === 'skullstack') skullStack(plane, x, y, m.height ?? 140, m.w ?? 62, T, s, { r: m.r ?? 6 });
    else if (m.kind === 'pagoda') pagoda(plane, x, y, T, s, { tiers: m.tiers, w: m.w, tierH: m.tierH, roofH: m.roofH, over: m.over });
    else if (m.kind === 'hall') marketHall(plane, x, x + (m.w ?? 120), y, m.floor ?? plane.h, T, s, { th: m.th, lamps: m.lamps });
    else if (m.kind === 'tower') tower(plane, x, y, m.w ?? 26, m.height ?? 120, T, s);
    else if (m.kind === 'farstring' && !m.front) farString(plane, x, y, m.to[0], m.to[1], m.sag ?? 10, m.n ?? 5, T, { big: m.big });
  }

  const mist = haze?.mist ?? [238, 262];
  if (mist) { mistBank(far1, mist[0], FAR_TONES.mist1, FAR_TONES.crest1, seed + 211, 18); mistBank(far2, mist[1], FAR_TONES.mist2, FAR_TONES.crest2, seed + 223, 14); }
  // the mid architecture stands in front of the mist, based at the street's floor line (R4-fix: the missing mid plane)
  for (const m of of('midrow')) midRow(far2, iround(m.y), ms(m) ^ 0x3d1, m);
  for (const m of D) if (m.plane === 'far2' && m.kind === 'farstring' && m.front) farString(far2, iround(m.x), iround(m.y), m.to[0], m.to[1], m.sag ?? 10, m.n ?? 5, FAR_TONES.near, { big: m.big });

  // ---- back plane ----------------------------------------------------------------------------------
  for (const m of of('rock')) rockMass(back, iround(m.x), iround(m.y), m.w, m.h, ms(m), m);
  for (const m of of('hang')) hangers(back, iround(m.x), iround(m.y), m.w ?? 60, ms(m), m);
  for (const m of of('rope')) rope(back, iround(m.x), iround(m.y), m.to[0], m.to[1], m.sag ?? 8, ms(m), m);
  for (const m of of('pier')) {
    const x = iround(m.x), y = iround(m.y);
    sootStone(back, x, y, x + m.w, y + m.h, () => true, ms(m), { m: MAT.BACKWALL, base: m.base ?? 2, bw: 22, bh: 11, h: 3, flat: true });
    for (let xx = x; xx < x + m.w; xx++) { back.set(xx, y, R.soot[4], MAT.BACKWALL, 5, 0); back.set(xx, y + 1, R.soot[3], MAT.BACKWALL, 5, 0); }
  }
  for (const m of of('niche')) {
    const x = iround(m.x), y = iround(m.y), cw = m.cw ?? 24, ch = m.ch ?? 28;
    const lamps = nicheWall(back, x, y, m.cols, m.rows, ms(m), { cw, ch, unlit: m.unlit }).filter(keep);
    if (m.cap === 'skulls') skullPile(back, x + 2, x + m.cols * cw, y, m.capH ?? 18, 6, BONE_LIT, ms(m) + 5, { m: MAT.BACKWALL, h: 4, back: BONE_DIM });
    // aggregate the flames: one light per block of up to 3 x 3 niches (LOCK 4.1: every emitter lights its neighbours)
    if (m.light !== false) for (let r0 = 0; r0 < m.rows; r0 += 3) for (let c0 = 0; c0 < m.cols; c0 += 3) {
      let sx = 0, sy = 0, n = 0;
      for (const l of lamps) { const c = Math.floor((l.x - x) / cw), r = Math.floor((l.y - y) / ch); if (c >= c0 && c < c0 + 3 && r >= r0 && r < r0 + 3) { sx += l.x; sy += l.y; n++; } }
      if (n) lights.push({ x: iround(sx / n), y: iround(sy / n), z: NICHE_LIGHT.z, radius: NICHE_LIGHT.radius, color: NICHE_LIGHT.color, intensity: NICHE_LIGHT.intensity * Math.min(1.25, 0.55 + n * 0.09), flicker: NICHE_LIGHT.flicker, castsShadow: false, kind: 'niche' });
    }
  }
  for (const m of of('fountain')) fountain(back, iround(m.x), iround(m.y), ms(m), m);
  for (const m of of('shelf')) {
    const lamps = skullShelf(back, iround(m.x), iround(m.y), m.cols ?? 2, m.rows ?? 4, ms(m), m).filter(keep);
    if (lamps.length && m.light !== false) { let sx = 0, sy = 0; for (const l of lamps) { sx += l.x; sy += l.y; } lights.push({ x: iround(sx / lamps.length), y: iround(sy / lamps.length), z: NICHE_LIGHT.z, radius: 84, color: NICHE_LIGHT.color, intensity: 0.5 + 0.06 * lamps.length, flicker: 0.1, castsShadow: false, kind: 'niche' }); }
  }
  for (const m of of('maskwall')) {
    const lamps = maskWall(back, iround(m.x), iround(m.y), m.cols ?? 6, m.rows ?? 2, ms(m));
    for (let i = 0; i < lamps.length; i += 3) lights.push({ x: lamps[i].x, y: lamps[i].y, z: NICHE_LIGHT.z, radius: 70, color: NICHE_LIGHT.color, intensity: 0.42, flicker: 0.1, castsShadow: false, kind: 'niche' });
  }
  for (const m of of('crate')) crate(back, iround(m.x), iround(m.y), m.w ?? 28, m.h ?? 21, ms(m));
  for (const m of of('skulls')) skullPile(m.plane === 'play' ? play : back, iround(m.x), iround(m.x) + (m.w ?? 40), iround(m.y), m.h ?? 14, m.r ?? 5, BONE_LIT, ms(m), { m: m.plane === 'play' ? MAT.BONE : MAT.BACKWALL, h: 4, back: BONE_DIM });

  // ---- play plane ------------------------------------------------------------------------------------
  paintTerrain(play, room, seed);
  if (room.def.caveRoof !== false) caveRoof(play, pxW, of('grate').map((m) => [iround(m.x), iround(m.x) + m.w]), seed + 303, { max: room.def.roofTeeth });
  for (const m of of('bridge')) bridge(L, iround(m.x), iround(m.x) + m.w, iround(m.y), m.floor, m.posts, ms(m), { rail: m.rail });
  for (const m of of('stall')) stall(L, iround(m.x), iround(m.y), m.w ?? 80, ms(m), m);
  for (const m of of('gate')) gateRoof(play, iround(m.x), iround(m.y), m.w ?? 100, ms(m), m);
  for (const m of of('pole')) pole(play, iround(m.x), iround(m.y), m.base, ms(m), { arm: m.arm });
  for (const m of of('grate')) grate(L, iround(m.x), iround(m.y), m.w, m.h ?? 24, ms(m));
  for (const m of of('jars')) jars(play, iround(m.x), iround(m.y), ms(m), { n: m.n });
  for (const m of of('table')) (m.collapsed ? ashTable : offeringTable)(play, iround(m.x), iround(m.y), ms(m), { w: m.w });
  for (const m of of('altar')) altar(play, iround(m.x), iround(m.y) - (m.h ?? 32), iround(m.y), ms(m), m);
  for (const m of of('vent')) vent(play, back, iround(m.x), iround(m.y), m.w ?? 24, ms(m));
  for (const m of of('hangplat')) hangPlatform(L, iround(m.x), iround(m.y), m.w ?? 64, ms(m), m);

  // room-edge gate posts: they also stop the grate key from leaking in sideways past the room's edge
  if (room.def.edgePosts !== false) for (const ex of [0, pxW - 4]) {
    let fy = pxH; for (let ty = 0; ty < room.h; ty++) if (room.map.kindAt(ex >> 4, ty) === 1 && ty > 2) { fy = ty * 16; break; }
    wood(play, ex, 12, 4, fy - 12, 'v', seed + ex, { h: 6 });
  }
  // ---- front plane -------------------------------------------------------------------------------------
  for (const m of of('ash')) ashDrift(front, iround(m.x), iround(m.x) + (m.w ?? 60), iround(m.y), m.h ?? 4, ms(m));
  for (const m of of('mirage')) mirage(front, iround(m.x), iround(m.x) + (m.w ?? 80), iround(m.y), ms(m));
  for (const m of of('wisp')) wisp(front, iround(m.x), iround(m.y), m.len ?? 80, ms(m), m);

  // ---- foreground frame ----------------------------------------------------------------------------------
  paintFg(fg, seed + 707, {
    pots: of('fgpot').map((m) => ({ x: iround(m.x), s: m.s, lid: m.lid, kind: m.pot })),
    ropes: of('fgrope').map((m) => m.pts),
    keepOut: of('fgquiet').map((m) => [iround(m.x), iround(m.x) + m.w]),
    topMax: room.def.fgTop,
    masses: of('fgmass').map((m) => ({ x: iround(m.x), w: m.w ?? 70, d: m.d ?? 24 })),
    sides: of('fgside').map((m) => ({ x: iround(m.x), y0: iround(m.y), y1: iround(m.y) + (m.h ?? 400), w: m.w ?? 24, left: m.side !== 'right' })),
  });

  // R9: flatten the band last, over everything the painters put there (stage.js)
  if (band) applyStageBand(L, band, room, seed ^ 0x57a6e);
  // R9: which runtime lanterns and censer embers go out (runtime.js reads baked.stageLamps), and the floor pools fed
  // only by lanterns that went out leave with them (a warm pool with no source read as a fault; lane C round 2)
  baked.stageBand = band;
  baked.stageLamps = band ? stageLamps(room, band, [...baked.lights, ...lights]) : null;
  if (baked.stageLamps?.pools.length) {
    const gone = baked.stageLamps.pools;
    baked.lights = baked.lights.filter((l) => !gone.includes(l) && !(l.kind === 'bounce' && gone.some((p) => p.x === l.x && p.color === l.color)));
    baked.lights.forEach((l, i) => { l.id = i; });
  }

  back.deriveNormals({ strength: 0.45 });
  play.deriveNormals({ strength: 0.5 });
  front.deriveNormals({ strength: 0.5 });

  baked.layers = [
    { layer: LAYER.FAR0, buf: far0, x: 0, y: 0 }, { layer: LAYER.FAR1, buf: far1, x: 0, y: 0 }, { layer: LAYER.FAR2, buf: far2, x: 0, y: 0 },
    { layer: LAYER.BACK, buf: back, x: 0, y: 0 }, { layer: LAYER.PLAY, buf: play, x: 0, y: 0 },
    { layer: LAYER.FRONT, buf: front, x: 0, y: 0 }, { layer: LAYER.FG, buf: fg, x: 0, y: 0 },
  ];
  // RENDER's R4 per-room env fields (look, shaft, grade, fogColors, ...) are not passed through by
  // world/room.js resolveEnv yet (contract request RENDER -> PHYS): hand them over here, as the hub does.
  const src = room.def?.env ?? {}, env = /** @type {any} */ (room.env);
  for (const k of ['look', 'fogColors', 'grade', 'shaft', 'water', 'shimmer']) if (src[k] !== undefined && env[k] === undefined) env[k] = src[k];

  let id = baked.lights.length;
  for (const l of lights) baked.lights.push({ id: id++, ...l });
  baked.chunks = chunkDescriptors(baked.layers);
  if (baked.stats) { baked.stats.lights = baked.lights.length; baked.stats.chunks = baked.chunks.length; }
  return baked;
}
