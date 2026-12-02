// The hot half's painters (realm II, the Burning): the foundry floor and everything on it. DOM-free, bake time only.
// Owner: NARAKA environment (R5).
//
// References: S2-naraka-iron (#1 plate floor, #2 molten grate, #4/#6 brick and hot-cracked brick, #7 grate catwalk,
// #8 molten-drip ceiling, #9 side-on slag channel), S3-naraka-hot (#1/#3 crucible full / pouring, #5 furnace, #6 steam
// vent, #7 hook rack, #8 slag heap, #9 brazier), S1-foundry-floor (the composition).
//
// Rules held here: every colour is a step of a naraka ramp (kit.R); strict side view (floors and crucible rims edge-on,
// LOCK 5.1); no outlines (2.2); calm masses on ONE ramp with clustered +-1 steps (1.4); play-layer non-emissive pixels
// stay at or under ramp index 3 except 1 px glints (1.6); molten pixels are MAT.SLAG (an EMITTER: light comes from
// below in the hot half) and never use the ramp's pale top except at the hottest 1-2 px cores, so a bloomed core
// does not snap to #ffffff (3.5).

import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, at, clampi, r01, plate, brick, chain, hook, catenary } from './kit.js';

const T16 = 16;
/** emissive (0..255) per molten step: the darkest steps are crust that only smoulders */
export const SLAG_E = Object.freeze([20, 70, 140, 200, 235, 255]);
export const molten = (b, x, y, s, h = 2, m = MAT.SLAG) => b.set(x, y, R.molten[s], m, h, SLAG_E[s]);
/** chain tones on the play / back planes */
export const CHAIN_T = Object.freeze({ l: R.iron[3], d: R.iron[1] });
export const CHAIN_DIM = Object.freeze({ l: R.iron[2], d: R.iron[1] });

// ---- terrain --------------------------------------------------------------------------------------------

/**
 * The hot terrain from the tile map: METAL solids are riveted plate (S2 #1 / #5), BRICK solids furnace brick (#4),
 * an exposed top over empty space is the edge-on grate catwalk (#7 / the S1 conveyor), a top over more solid is a
 * scorched plate floor; undersides carry rivet strips and molten drips (#8); SLAG hazard tiles are the side-on
 * channel (#9); METAL one-way runs are grate decks.
 * @param {{ back: any, play: any }} L @param {any} room @param {number} seed
 * @param {(tx: number, ty: number) => boolean} [skip] tiles another painter owns (ice tiles in the Breaking Floor)
 */
export function paintHotTerrain(L, room, seed, skip = null) {
  const { map, w, h } = room, play = L.play;
  const K = (tx, ty) => (tx < 0 || tx >= w || ty < 0 || ty >= h ? -1 : map.kinds[ty * w + tx]);
  const M = (tx, ty) => map.mats[ty * w + tx];
  const solid = (tx, ty) => K(tx, ty) === 1;
  const mine = (tx, ty) => !skip || !skip(tx, ty);
  const topOf = new Int16Array(w * h).fill(-1);
  for (let tx = 0; tx < w; tx++) { let run = -1; for (let ty = 0; ty < h; ty++) { if (solid(tx, ty)) { if (run < 0) run = ty; topOf[ty * w + tx] = run; } else run = -1; } }
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!solid(tx, ty) || !mine(tx, ty)) continue;
    const x0 = tx * T16, y0 = ty * T16, d = ty - topOf[ty * w + tx], mat = M(tx, ty);
    if (mat === MAT.BRICK) brick(play, x0, y0, x0 + T16, y0 + T16, () => true, seed + 31, { base: d < 1 ? 2 : 1, m: MAT.BRICK, h: 4, hot: (x, y) => heatNear(room, x, y) });
    else plate(play, x0, y0, x0 + T16, y0 + T16, () => true, seed + 17, { base: d < 2 ? 2 : 1, m: MAT.METAL, h: 4 });
  }
  // tops
  for (let tx = 0; tx < w; tx++) for (let ty = 1; ty < h; ty++) {
    if (!solid(tx, ty) || solid(tx, ty - 1) || K(tx, ty - 1) === 3 || !mine(tx, ty)) continue;
    const x0 = tx * T16, y0 = ty * T16;
    if (!solid(tx, ty + 1) && ty + 1 < h) catwalk(play, x0, y0, T16, seed, room);
    else if (M(tx, ty) === MAT.BRICK) brickCoping(play, x0, y0, T16, seed);
    else plateFloor(play, x0, y0, T16, seed);
  }
  // undersides: rivet strip + molten drips (S2 #8)
  for (let tx = 0; tx < w; tx++) for (let ty = 0; ty < h - 1; ty++) {
    if (!solid(tx, ty) || K(tx, ty + 1) !== 0 || !mine(tx, ty)) continue;
    underside(play, tx * T16, (ty + 1) * T16, T16, seed);
  }
  // SLAG hazard tiles: the molten channel (the damaging half is the lower 8 px, tilemap.hazardTouch)
  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (K(tx, ty) !== 3 || !mine(tx, ty)) { tx++; continue; }
      let e = tx; while (K(e + 1, ty) === 3) e++;
      const x0 = tx * T16, x1 = (e + 1) * T16, y0 = ty * T16;
      // a wide pool keeps its crust and is hot round its middle; a narrow channel is hot all along
      const wide = x1 - x0 > 112;
      slagPool(play, x0, x1, y0 + 6, y0 + T16 + (solid(tx, ty + 1) ? 4 : 0), seed + tx * 13 + ty, wide ? { hot: [{ x: (x0 + x1) / 2, w: (x1 - x0) * 0.45 }] } : {});
      tx = e + 1;
    }
  }
  // one-way runs: grate decks
  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (K(tx, ty) !== 2 || !mine(tx, ty) || M(tx, ty) !== MAT.METAL) { tx++; continue; }   // FIXTURE one-ways are crucible platforms (cplat)
      let e = tx; while (K(e + 1, ty) === 2 && M(e + 1, ty) === M(tx, ty)) e++;
      grateDeck(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 7 + ty * 131);
      tx = e + 1;
    }
  }
}

/** 0..1 heat from the room's furnace and slag markers (lights brick joints into molten veins near fire) */
function heatNear(room, x, y) {
  let k = 0;
  for (const m of room.decor) {
    if (m.kind !== 'furnace' && m.kind !== 'tower') continue;
    const d = Math.hypot(x - m.x, (y - (m.y - 30)) * 1.2) / ((m.w ?? 100) * 0.9);
    k = Math.max(k, 1 - d);
  }
  return k;
}

/**
 * Edge-on grate catwalk on a 1-tile floor over open space (S2 #7, S1-foundry-floor's conveyor): a 2 px lit lip,
 * a riveted top rail, a band of vertical bars whose gaps show the slag glow from below (dim emissive), a riveted
 * bottom beam with conveyor roller hubs every 48 px.
 */
export function catwalk(b, x0, y0, w, seed, room = null) {
  const m = MAT.METAL;
  void room;
  for (let x = x0; x < x0 + w; x++) {
    const seg = 56, off = (seed >>> 7) % seg, sx = (x + off) % seg, pl = Math.floor((x + off) / seg);
    const worn = fbm(seed + 41 >>> 0, x, y0, 23, 2), pt = r01(seed + 42, pl, y0);
    b.set(x, y0, sx === 0 ? R.iron[3] : worn > 0.55 ? R.ash[4] : R.ash[3], m, 9, 0);             // the lip, polished by feet (LOCK 5.1: at most 2 px)
    b.set(x, y0 + 1, sx === 0 ? R.iron[2] : R.ash[3], m, 8, 0);
    b.set(x, y0 + 2, R.iron[pt > 0.75 ? 2 : 3], m, 7, 0);                                           // top rail
    b.set(x, y0 + 3, (x + off) % 12 === 6 ? R.iron[3] : R.iron[1], m, (x + off) % 12 === 6 ? 8 : 6, 0);
    // bars 2 px every 5 px; the gaps show the river's glow through the grate (a dim, smouldering emissive)
    const bar = (x + off) % 5;
    for (let y = 4; y < 10; y++) {
      if (bar < 2) b.set(x, y0 + y, bar === 0 ? R.iron[2] : R.iron[1], m, 6, 0);
      else { const s = y > 6 ? 1 : 0; b.set(x, y0 + y, R.molten[s], MAT.SLAG, 2, y > 7 ? 70 : 40); }
    }
    // bottom beam: one calm tone per plate, rivets, a shade line, roller hubs every 48 px
    for (let y = 10; y < 16; y++) {
      let c = y === 10 ? R.iron[3] : y === 15 ? R.iron[0] : R.iron[pt > 0.8 ? 1 : 2];
      if (y === 12 && (x + off) % 12 === 3) c = R.iron[3];
      if (y === 13 && (x + off) % 12 === 3) c = R.iron[1];
      b.set(x, y0 + y, c, m, y === 10 ? 7 : 5, 0);
    }
  }
}

/** A plate floor top over more solid: scorched lip, a dark seam, rivets. */
export function plateFloor(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const ash = fbm(seed + 77 >>> 0, x, y0, 19, 2);
    b.set(x, y0, ash > 0.55 ? R.ash[4] : R.ash[3], MAT.METAL, 8, 0);                 // a scorched, foot-worn lip (LOCK 6.4)
    b.set(x, y0 + 1, R.ash[3], MAT.METAL, 7, 0);
    b.set(x, y0 + 2, R.iron[3], MAT.METAL, 6, 0);
    b.set(x, y0 + 3, R.iron[1], MAT.METAL, 5, 0);
    if (x % 10 === 4) b.set(x, y0 + 4, R.iron[3], MAT.METAL, 6, 0);
  }
}

/** Brick coping: a course of headers with a lit top edge. */
export function brickCoping(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const j = (x + (seed >>> 3)) % 9 === 0;
    b.set(x, y0, j ? R.ash[1] : R.ash[3], MAT.BRICK, 8, 0);
    for (let y = 1; y < 5; y++) b.set(x, y0 + y, j || y === 4 ? R.ash[0] : at(R.ash, y === 1 ? 2 : 1 + (fbm(seed + 3 >>> 0, x, y0, 30, 2) > 0.6 ? 1 : 0)), MAT.BRICK, 5, 0);
  }
}

/** Under a solid: a riveted strip, dark under-shadow, and every so often a molten drip with a glowing tip (S2 #8). */
export function underside(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    b.set(x, y0 - 1, R.iron[0], MAT.METAL, 3, 0);
    if (x % 9 === 4) b.set(x, y0 - 3, R.iron[3], MAT.METAL, 6, 0);
    const k = r01(seed + 61, x, y0);
    if (k > 0.93) {
      const len = 3 + Math.floor((k - 0.93) * 160);
      for (let y = 0; y < len; y++) {
        const tip = y >= len - 2;
        if (tip) molten(b, x, y0 + y, y === len - 1 ? 4 : 3, 3);
        else b.set(x, y0 + y, y < 2 ? R.iron[1] : R.molten[1], y < 2 ? MAT.METAL : MAT.SLAG, 3, y < 2 ? 0 : 60);
      }
    }
  }
}

/**
 * Molten slag between x0 and x1 from the surface ySurf down to yBot (S2 #9, S1's river). Most of it is CRUST: dark
 * clinker plates with molten seams that only smoulder; the river is hot only in pools (`hot`: [{ x, w }], plus a
 * slow seeded envelope), where the crust breaks up into flowing bands of molten with a bright skin. So the bottom
 * of the frame keeps dark masses and the bright cores sit where the room's lights are (S1: one bright splash).
 * @param {{ hot?: { x: number, w: number }[], crust?: number }} [o]
 */
export function slagPool(b, x0, x1, ySurf, yBot, seed, o = {}) {
  const m = MAT.SLAG, pools = o.hot ?? null, base = o.crust ?? 0.5;
  for (let x = x0; x < x1; x++) {
    const wav = Math.round(1.2 * Math.sin((x + (seed & 63)) * 0.09) + fbm(seed + 3 >>> 0, x, 0, 17, 1));
    const top = ySurf + wav;
    // heat 0..1 along x: designer pools + a slow envelope (channels without pools are hot all along)
    let heat = pools ? 0.18 + 0.25 * fbm(seed + 1 >>> 0, x, 0, 140, 2) : 0.85;
    if (pools) for (const p of pools) { const u = (x - p.x) / (p.w / 2); heat = Math.max(heat, 1 - u * u * 0.9); }
    heat = clampi(heat, 0, 1);
    for (let y = top; y < yBot; y++) {
      const d = y - top;
      const flow = fbm(seed + 5 >>> 0, x * 0.22, y * 1.8, 26, 2), hotN = fbm(seed + 9 >>> 0, x * 0.5, y * 2, 50, 2);
      // crust plates: large, world-anchored; fewer where the river is hot
      const cr = fbm(seed + 13 >>> 0, x * 0.7, y * 1.5, 30, 2), crustK = base * (1.25 - heat);
      if (d > 0 && cr < crustK) {
        const seam = cr > crustK - 0.035;
        if (seam) molten(b, x, y, heat > 0.5 ? 3 : 2, 3, m);
        else b.set(x, y, cr < crustK * 0.55 ? R.iron[1] : R.ash[1], m, 4, 0);
        continue;
      }
      const hh = heat + (fbm(seed + 17 >>> 0, x, y * 3, 14, 2) - 0.5) * 0.4;     // ragged pool edges, never ruled columns
      let s = hh > 0.75 ? 4 : hh > 0.45 ? 3 : 2;
      if (d === 0) s = Math.min(5, s + (heat > 0.6 ? 1 : 0));
      else if (flow > 0.64) s = Math.min(heat > 0.7 ? 5 : 4, s + 1);                 // a bright streak
      else if (hotN < 0.36) s = Math.max(1, s - 1);
      if (s === 5 && (flow < 0.72 || d === 0 && heat < 0.85)) s = 4;
      if (d > 20) s = Math.max(1, s - 1);
      molten(b, x, y, s, 2, m);
    }
    if (heat > 0.5 && r01(seed + 21, x, 0) > 0.86) molten(b, x, top - 1, 2, 3, m);
  }
}

/**
 * A ragged brick wall mass on the BACK plane (the S1's big dark brick walls): calm courses, a broken top edge
 * (stepped bricks), a lit flank on the side toward the room's main fire.
 * @param {{ lit?: -1|1, rag?: number, hot?: number }} [o]
 */
export function brickWall(b, x0, y0, w, y1, seed, o = {}) {
  const rag = o.rag ?? 12, lit = o.lit ?? 1;
  const topAt = (x) => y0 + Math.round(rag * fbm(seed + 1 >>> 0, x, 0, 24, 2)) - (Math.floor(x / 14) % 3 === 0 ? 4 : 0);
  brick(b, x0, y0 - 6, x0 + w, y1, (x, y) => y >= topAt(x), seed, { m: MAT.BACKWALL, base: 1, h: 4, hot: o.hot ? (x, y) => o.hot * clampi((y - y1 + 60) / 60, 0, 1) : undefined });
  for (let y = y0; y < y1; y++) {
    const fx = lit > 0 ? x0 + w - 1 : x0;
    if (y >= topAt(fx)) { b.set(fx, y, R.ash[2], MAT.BACKWALL, 5, 0); b.set(fx - lit, y, R.ash[2], MAT.BACKWALL, 5, 0); }
  }
}

/** One-way grate deck (S2 #7 seen edge-on): a 6 px deck with a lit lip, bars, a beam and two bracket ends. */
export function grateDeck(b, x0, y0, w, seed) {
  const m = MAT.METAL;
  for (let x = x0; x < x0 + w; x++) {
    const e = x - x0 < 2 || x0 + w - x <= 2;
    b.set(x, y0, e ? R.iron[3] : fbm(seed + 2 >>> 0, x, y0, 15, 1) > 0.5 ? R.ash[4] : R.ash[3], m, 8, 0);   // the worn lip
    b.set(x, y0 + 1, R.ash[3], m, 7, 0);
    b.set(x, y0 + 2, R.iron[3], m, 6, 0);
    const bar = (x + (seed & 7)) % 4;
    for (let y = 3; y < 5; y++) b.set(x, y0 + y, bar < 2 || e ? (bar === 0 ? R.iron[2] : R.iron[1]) : R.molten[0], bar < 2 || e ? m : MAT.SLAG, 5, bar < 2 || e ? 0 : 25);
    b.set(x, y0 + 5, x % 11 === 5 ? R.iron[3] : R.iron[2], m, 6, 0);
    b.set(x, y0 + 6, R.iron[1], m, 5, 0);
    b.set(x, y0 + 7, R.iron[0], m, 4, 0);
  }
  // brackets under each end and every 64 px
  for (let bx = x0 + 3; bx < x0 + w - 2; bx += 64) bracket(b, bx, y0 + 8, 1);
  bracket(b, x0 + w - 4, y0 + 8, -1);
}

function bracket(b, x, y, dir) {
  for (let k = 0; k < 7; k++) { b.set(x, y + k, R.iron[2], MAT.FIXTURE, 4, 0); b.set(x + dir, y + k, R.iron[1], MAT.FIXTURE, 4, 0); if (k < 5) b.set(x + dir * (k + 1), y + k, R.iron[1], MAT.FIXTURE, 3, 0); }
}

/**
 * The iron ceiling along the top of a hot room (S2 #8, S1's dark roof): girders of riveted plate, non-colliding
 * occluding pixels on the play plane (the map's top edge is the collision ceiling). Gaps [[x0, x1]] are cracks the
 * cool key falls through; their edges are torn and glow with a molten seam.
 */
export function ironCeiling(play, pxW, gaps, seed, o = {}) {
  const th = o.th ?? 14, inGap = (x) => gaps.some(([a, c]) => x >= a && x < c);
  const thick = (x) => th + Math.round(4 * fbm(seed + 5 >>> 0, x, 0, 60, 2)) + ((x + (seed & 31)) % 112 < 10 ? 6 : 0);  // a girder drops every 112 px
  for (let x = 0; x < pxW; x++) {
    if (inGap(x)) continue;
    const t = thick(x);
    plate(play, x, 0, x + 1, t, () => true, seed + 9, { base: 1, m: MAT.METAL, h: 4, pw: 52, ph: 12 });
    play.set(x, t - 1, R.iron[0], MAT.METAL, 3, 0);
    play.set(x, t - 3, x % 8 === 3 ? R.iron[3] : R.iron[2], MAT.METAL, 5, 0);
    // a torn edge beside a gap glows
    if (inGap(x - 1) || inGap(x + 1) || inGap(x - 2) || inGap(x + 2)) for (let y = 2; y < t - 2; y++) if (r01(seed + 2, x, y) > 0.45) molten(play, x, y, inGap(x - 1) || inGap(x + 1) ? 3 : 2, 3);
  }
  // drips hang along the whole ceiling
  for (let x = 0; x < pxW; x++) { if (inGap(x)) continue; underside(play, x, thick(x), 1, seed + 3); }
}

// ---- furnaces and brick -----------------------------------------------------------------------------------

/**
 * A bottle furnace (S3 #5; S1-foundry-floor's right furnace) on the BACK plane, standing on floorY: a brick dome with
 * a chimney neck running up to `topY`, iron straps, and a big round-arched mouth full of fire: rings of molten from
 * the white-hot middle out, a coal bed along its sill, a voussoir ring lit by the fire, and joints that glow around
 * the mouth. Returns the mouth's centre and radius for the room's furnace light.
 * @param {{ back: any, play: any }} L
 * @param {{ topY?: number, mouth?: number, neck?: number, mouthY?: number, lit?: -1|1 }} [o]
 */
export function furnace(L, cx, floorY, w, h, seed, o = {}) {
  const b = L.back, m = MAT.BACKWALL, topY = o.topY ?? floorY - h - 120, neck = o.neck ?? 0.42, lit = o.lit ?? -1;
  const mw = Math.round((o.mouth ?? 0.6) * w), mr = mw / 2, mcy = floorY - Math.round(h * (o.mouthY ?? 0.32));
  const halfAt = (y) => {
    const u = (floorY - y) / h;                         // 0 at the floor .. 1 at the dome's crown
    if (u <= 0.55) return w / 2 + (u < 0.06 ? 2 : 0);
    if (u <= 1) { const t = (u - 0.55) / 0.45; return (w / 2) * (neck + (1 - neck) * Math.cos(t * Math.PI / 2)); }
    return (w / 2) * neck * (y < topY + 14 ? 1.15 : 1);
  };
  const inMouth = (x, y) => { const dx = x - cx, dy = y - mcy; return y <= floorY - 8 && Math.abs(dx) <= mr && (dy >= 0 || dx * dx + dy * dy <= mr * mr) && y >= mcy - mr; };
  const ringOf = (x, y) => { const dx = x - cx, dy = y - mcy, rr = Math.hypot(dx, Math.min(0, dy)); return dy < 0 ? rr - mr : Math.abs(dx) - mr; };
  for (let y = topY; y < floorY; y++) {
    const hw = halfAt(y) + (fbm(seed >>> 0, y, 0, 11, 1) - 0.5) * 1.4;
    const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
    brick(b, x0, y, x1 + 1, y + 1, (x) => !inMouth(x, y), seed + 3, {
      m, base: 1, h: 4, bw: 13, bh: 7,
      hot: (x, yy) => { const r = ringOf(x, yy); return r < 0 ? 0 : clampi(1 - r / (mr * 0.9), 0, 1); },
    });
    // flank light / shade, iron straps at the shoulder and on the neck
    for (let x = x0; x <= x1; x++) {
      if (inMouth(x, y)) continue;
      const v = ((x - cx) / Math.max(1, hw)) * lit;
      if (v > 0.86) b.set(x, y, R.ash[2], m, 5, 0);
      else if (v < -0.8) b.set(x, y, R.ash[0], m, 3, 0);
      const u = (floorY - y) / h;
      if (Math.abs(u - 0.56) < 0.018 || (y > topY + 20 && (y - topY) % 46 < 3 && u > 1)) b.set(x, y, (y & 1) ? R.iron[1] : R.iron[2], MAT.FIXTURE, 6, 0);
    }
  }
  // voussoirs: radial wedges round the arch, lit by the fire
  for (let y = mcy - mr - 7; y <= floorY; y++) for (let x = Math.round(cx - mr - 7); x <= Math.round(cx + mr + 7); x++) {
    if (inMouth(x, y)) continue;
    const r = ringOf(x, y);
    if (r < 0 || r > 6) continue;
    const ang = Math.atan2(y - mcy, x - cx), wedge = Math.floor((ang + Math.PI) / 0.21);
    const joint = Math.abs(((ang + Math.PI) / 0.21) - wedge - 0.5) > 0.42 || r > 5.2;
    b.set(x, y, joint ? R.molten[1] : r < 2 ? R.ash[3] : R.ash[2], joint ? MAT.SLAG : m, joint ? 3 : 6, joint ? 60 : 0);
  }
  // the fire inside: concentric rings, white-hot middle low in the mouth, a coal bed on the sill
  for (let y = Math.round(mcy - mr); y <= floorY - 8; y++) for (let x = Math.round(cx - mr); x <= Math.round(cx + mr); x++) {
    if (!inMouth(x, y)) continue;
    const d = Math.hypot((x - cx) / mr, (y - (mcy + mr * 0.25)) / (mr * 1.1)) + (fbm(seed + 7 >>> 0, x, y, 9, 2) - 0.5) * 0.25;
    const s = d < 0.32 ? 5 : d < 0.62 ? 4 : d < 0.92 ? 3 : 2;
    molten(b, x, y, s, 1, MAT.SLAG);
  }
  // coal bed: a row of lumps with molten cracks along the sill
  for (let x = Math.round(cx - mr + 1); x < Math.round(cx + mr); x++) {
    const lh = 3 + Math.round(4 * fbm(seed + 11 >>> 0, x, 0, 6, 1));
    for (let k = 0; k < lh; k++) { const cr = fbm(seed + 12 >>> 0, x, k, 4, 1); if (cr > 0.6) molten(b, x, floorY - 9 - k, 4, 3); else b.set(x, floorY - 9 - k, k === lh - 1 ? R.iron[2] : R.iron[1], m, 4, 0); }
  }
  // the sill: a plain slab under the mouth
  for (let x = Math.round(cx - mr - 6); x <= Math.round(cx + mr + 6); x++) for (let y = floorY - 8; y < floorY - 2; y++) b.set(x, y, y === floorY - 8 ? R.ash[3] : R.ash[1], m, 5, 0);
  return { x: Math.round(cx), y: Math.round(mcy + mr * 0.3), r: Math.round(mr) };
}

/**
 * A square brick tower (the S1's left furnace stack) on the BACK plane, from y0 to floorY, with an arched glowing
 * mouth low down and an iron hood over it. Returns the mouth for its light.
 */
export function brickTower(L, x0, y0, w, floorY, seed, o = {}) {
  const b = L.back, m = MAT.BACKWALL, mw = o.mouth ?? Math.round(w * 0.42), mh = Math.round(mw * 1.15);
  const mx = Math.round(x0 + w * (o.mouthX ?? 0.5)), my = floorY - (o.mouthUp ?? 30);
  const inMouth = (x, y) => { const dx = x - mx, top = my - mh + mw / 2; return y <= my && Math.abs(dx) <= mw / 2 && (y >= top || dx * dx + (y - top) ** 2 <= (mw / 2) ** 2); };
  brick(b, x0, y0, x0 + w, floorY, (x, y) => !inMouth(x, y), seed, { m, base: 1, h: 4, hot: (x, y) => clampi(1 - Math.hypot(x - mx, y - my + mh / 2) / (mw * 0.95), 0, 1) });
  for (let y = y0; y < floorY; y++) { b.set(x0, y, R.ash[2], m, 5, 0); b.set(x0 + w - 1, y, R.ash[0], m, 3, 0); b.set(x0 + w - 2, y, R.ash[0], m, 3, 0); }
  for (let y = y0; y < floorY; y++) for (let x = x0; x < x0 + w; x++) if (inMouth(x, y)) {
    const d = Math.hypot((x - mx) / (mw / 2), (y - my + mh * 0.3) / (mh * 0.7));
    molten(b, x, y, d < 0.35 ? 5 : d < 0.7 ? 4 : 3, 1);
  }
  // iron hood and straps
  for (let x = mx - Math.round(mw / 2) - 5; x <= mx + Math.round(mw / 2) + 5; x++) for (let y = my - mh - 4; y < my - mh; y++) b.set(x, y, y === my - mh - 4 ? R.iron[3] : R.iron[1], MAT.FIXTURE, 6, 0);
  for (let y = y0 + 30; y < floorY - mh - 20; y += 52) for (let x = x0; x < x0 + w; x++) { b.set(x, y, R.iron[2], MAT.FIXTURE, 6, 0); b.set(x, y + 1, R.iron[1], MAT.FIXTURE, 5, 0); }
  return { x: mx, y: my - Math.round(mh * 0.4), r: Math.round(mw / 2) };
}

/** A brick wall panel of the channel under a catwalk (S2 #9's walls): calm courses, joints glowing near the slag. */
export function channelWall(b, x0, x1, y0, y1, seed) {
  brick(b, x0, y0, x1, y1, () => true, seed, { m: MAT.BACKWALL, base: 1, h: 3, bw: 15, bh: 6, hot: (x, y) => clampi((y - y0) / Math.max(1, y1 - y0), 0, 1) * 0.8 });
}

// ---- props ---------------------------------------------------------------------------------------------------

/**
 * A crucible (S3 #1 full / #3 pouring), hung from (cx, hookY) by a chain from `chainTop`. Edge-on: the rim is a
 * straight line with the molten surface as a 2 px glowing band, never an ellipse (S3's known deviation). `tilt` in
 * degrees tips it (pouring); the shape is computed in the tipped frame per pixel, i.e. re-painted at 1x, not rotated
 * art (LOCK 1.7). Returns the pour lip (where a runtime stream starts) when tipped.
 * @param {{ w?: number, h?: number, tilt?: number, chainTop?: number, m?: number, full?: boolean, dim?: boolean }} [o]
 */
export function crucible(b, cx, hookY, seed, o = {}) {
  const W = o.w ?? 28, H = o.h ?? 26, tilt = ((o.tilt ?? 0) * Math.PI) / 180, m = o.m ?? MAT.FIXTURE, dim = o.dim ? 1 : 0;
  const bailH = Math.round(H * 0.55), py = hookY + bailH;                    // pot top-centre in the untipped frame
  const cs = Math.cos(tilt), sn = Math.sin(tilt);
  // local (u, v): u across, v down from the rim centre; world = pivot + R(tilt) * local, pivot at the bail's ears
  const pivX = cx, pivY = py + 4;
  const toLocal = (x, y) => { const dx = x - pivX, dy = y - pivY; return [dx * cs + dy * sn, -dx * sn + dy * cs + 4]; };
  const toWorld = (u, v) => [Math.round(pivX + u * cs - (v - 4) * sn), Math.round(pivY + u * sn + (v - 4) * cs)];
  const R2 = Math.ceil(Math.hypot(W, H)) + 2;
  for (let y = pivY - R2; y <= pivY + R2; y++) for (let x = pivX - R2; x <= pivX + R2; x++) {
    const [u, v] = toLocal(x, y);
    if (v < 0 || v > H) continue;
    // profile: a rolled rim 2 px proud, a belly that swells a little then tapers to a rounded foot
    const t = v / H, rim = v < 3;
    let half = (W / 2) * (rim ? 1.06 : 0.98 + 0.06 * Math.sin(t * Math.PI * 0.9) - 0.26 * t * t);
    if (t > 0.86) half -= (W * 0.12) * ((t - 0.86) / 0.14) ** 2;                // the rounded foot
    if (Math.abs(u) > half) continue;
    const side = u / half;                                                   // -1 left .. +1 right (light from the left)
    let c = side < -0.66 ? R.iron[3] : side < -0.2 ? R.iron[2] : side > 0.7 ? R.iron[0] : R.iron[1];
    if (rim) c = v < 1 ? R.iron[3] : R.iron[2];
    else if (v < 4) c = R.iron[0];                                           // shadow under the rim
    else if (Math.abs(v - H * 0.34) < 1 || Math.abs(v - H * 0.74) < 1) c = side < -0.3 ? R.ash[3] : R.iron[2];   // two bands
    else if (Math.abs(v - H * 0.34) < 2 || Math.abs(v - H * 0.74) < 2) c = R.iron[0];
    else if (side > -0.2 && side < 0.5 && fbm(seed + 3 >>> 0, Math.round(u), Math.round(v), 9, 1) > 0.8) c = R.ferry[1];   // a rust bloom (rare)
    b.set(x, y, c, m, 5 + Math.round(3 * Math.cos(side * 1.4)), 0);
  }
  // molten surface: a 2 px band just under the rim, seen edge-on (a full pot); hot glow on the inner rim
  if (o.full !== false) for (let u = -W / 2 + 2; u <= W / 2 - 2; u++) {
    const [x1, y1] = toWorld(u, 1), [x2, y2] = toWorld(u, 2);
    molten(b, x1, y1 - 1, Math.abs(u) < W / 4 ? 4 : 3, 6);
    molten(b, x2, y2 - 1, 3, 6);
  } else if (o.crust) for (let u = -W / 2 + 2; u <= W / 2 - 2; u++) {
    const [x1, y1] = toWorld(u, 2);
    if (fbm(seed + 8 >>> 0, u, 0, 5, 1) > 0.62) molten(b, x1, y1 - 1, 2, 6); else b.set(x1, y1 - 1, R.ash[1], MAT.METAL, 6, 0);
  }
  // bail: an arc from the ears up to the hook (a platform crucible hangs from two chains at its ears instead)
  if (o.bail !== false) for (let k = 0; k <= 40; k++) {
    const t = k / 40, a = Math.PI * t, u = -(W / 2 + 1) * Math.cos(a), v = 4 - (bailH + 1) * Math.sin(a) * 0.95;
    const [x, y] = toWorld(u, v); b.set(x, y, R.iron[2], MAT.FIXTURE, 5, 0);
  }
  for (const s of [-1, 1]) { const [x, y] = toWorld(s * (W / 2 + 1), 4); b.set(x, y, R.iron[3], MAT.FIXTURE, 6, 0); b.set(x + s, y, R.iron[1], MAT.FIXTURE, 6, 0); }
  // the chain comes down to the top of the bail, wherever the tilt put it
  if (o.chainTop !== undefined) { const [bx, by] = toWorld(0, 4 - (bailH + 1) * 0.95); chain(b, bx, o.chainTop, by, dim ? CHAIN_DIM : CHAIN_T, { m: MAT.FIXTURE }); }
  const lipSide = tilt < 0 ? -1 : 1, [lx, ly] = toWorld(lipSide * (W / 2 + 1), 0);
  return { x: lx, y: ly, tilt: o.tilt ?? 0 };
}

/** Hook rack (S3 #7): a T-post on a base plate with chains and hooks of different lengths hanging off its arm. */
export function hookRack(b, x, floorY, seed, o = {}) {
  const h = o.h ?? 64, arm = o.arm ?? 30, m = MAT.FIXTURE;
  for (let y = floorY - h; y < floorY; y++) { b.set(x, y, R.iron[3], m, 6, 0); b.set(x + 1, y, R.iron[2], m, 6, 0); b.set(x + 2, y, R.iron[1], m, 5, 0); }
  for (let xx = x - 6; xx <= x + 8; xx++) { b.set(xx, floorY - 1, R.iron[2], m, 6, 0); b.set(xx, floorY - 2, R.iron[3], m, 6, 0); }
  const ay = floorY - h + 4;
  for (let xx = x - arm; xx <= x + arm + 2; xx++) { b.set(xx, ay, R.iron[3], m, 6, 0); b.set(xx, ay + 1, R.iron[1], m, 5, 0); }
  for (let i = 0; i < 5; i++) {
    const hx = x - arm + 4 + Math.round(i * (2 * arm) / 4.2), len = 8 + Math.floor(r01(seed + 1, i, x) * (h * 0.45));
    if (Math.abs(hx - x) < 3) continue;
    chain(b, hx, ay + 2, ay + 2 + len, CHAIN_T, { m, hook: r01(seed + 2, i, x) > 0.25 });
  }
}

/** Slag heap (S3 #8): a pile of dark clinker lumps, molten veins between them. */
export function slagHeap(b, x0, floorY, w, seed, o = {}) {
  const hgt = o.h ?? Math.round(w * 0.35), m = o.m ?? MAT.STONE;
  for (let x = x0; x < x0 + w; x++) {
    const t = (x - x0) / w * 2 - 1, top = Math.round(hgt * Math.max(0, 1 - t * t) ** 0.7 + 2 * fbm(seed >>> 0, x, 0, 6, 1));
    for (let k = 0; k < top; k++) {
      const y = floorY - 1 - k, lump = fbm(seed + 3 >>> 0, x, y, 7, 2), vein = Math.abs(fbm(seed + 5 >>> 0, x, y, 10, 2) - 0.5);
      if (vein < 0.04 && k < top - 1) molten(b, x, y, k < top * 0.4 ? 3 : 2, 3);
      else b.set(x, y, k === top - 1 ? R.ash[2] : lump > 0.6 ? R.iron[2] : lump < 0.35 ? R.iron[0] : R.iron[1], m, 3 + Math.round(lump * 4), 0);
    }
  }
}

/** Steam vent (S3 #6): an iron pipe stub with a cap and a bolted base plate; the steam is the runtime's. */
export function steamVent(b, cx, floorY, seed, o = {}) {
  const h = o.h ?? 22, m = MAT.FIXTURE;
  for (let y = floorY - h; y < floorY - 3; y++) for (let x = cx - 4; x <= cx + 4; x++) b.set(x, y, x === cx - 4 ? R.iron[3] : x > cx + 2 ? R.iron[1] : R.iron[2], m, 6, 0);
  for (let x = cx - 5; x <= cx + 5; x++) { b.set(x, floorY - h - 1, R.iron[3], m, 7, 0); b.set(x, floorY - h, R.iron[1], m, 6, 0); }
  for (let x = cx - 9; x <= cx + 9; x++) for (let y = floorY - 3; y < floorY; y++) b.set(x, y, y === floorY - 3 ? R.iron[3] : R.iron[1], m, 6, 0);
  b.set(cx - 7, floorY - 2, R.ash[3], m, 7, 0); b.set(cx + 7, floorY - 2, R.ash[3], m, 7, 0);
  void seed;
}

/** A handrail along a catwalk: posts every `step` px, a top rail and a mid rail (FIXTURE: never an occluder). */
export function handrail(b, x0, x1, floorY, seed, o = {}) {
  const h = o.h ?? 18, step = o.step ?? 40, m = MAT.FIXTURE, broken = o.broken ?? [];
  const gone = (x) => broken.some(([a, c]) => x >= a && x < c);
  for (let x = x0; x < x1; x++) {
    if (gone(x)) continue;
    b.set(x, floorY - h, R.iron[3], m, 5, 0); b.set(x, floorY - h + 1, R.iron[1], m, 4, 0);
    b.set(x, floorY - Math.round(h * 0.5), R.iron[2], m, 4, 0);
    if ((x - x0) % step === 0) for (let y = floorY - h; y < floorY; y++) { b.set(x, y, R.iron[2], m, 5, 0); b.set(x + 1, y, R.iron[1], m, 4, 0); }
  }
  void seed;
}

/** Truss legs under a catwalk down into the slag: I-beam posts with X-bracing between pairs. */
export function trusses(b, x0, x1, topY, botY, seed, o = {}) {
  const step = o.step ?? 112, m = MAT.FIXTURE;
  const posts = [];
  for (let x = x0 + (o.first ?? 40); x < x1; x += step) posts.push(x);
  for (const x of posts) for (let y = topY; y < botY; y++) { b.set(x, y, R.iron[2], m, 5, 0); b.set(x + 1, y, R.iron[1], m, 5, 0); b.set(x + 2, y, R.iron[1], m, 4, 0); if ((y - topY) % 14 === 6) b.set(x + 1, y, R.iron[3], m, 6, 0); }
  // between some legs a slack chain hangs into the heat (a hell's furniture, not a factory's bracing: LOCK 6.6)
  for (let i = 0; i + 1 < posts.length; i++) {
    if (r01(seed + 3, posts[i], 0) < 0.45) continue;
    catenary(b, posts[i] + 2, topY + 3, posts[i + 1], topY + 3, 10 + Math.floor(r01(seed + 4, posts[i], 0) * 8), CHAIN_DIM, { link: true, m });
  }
  return posts;
}

/** A stack of cast ingots on a solid block (the ox's wall in the Foundry Floor): stepped bars with lit ends. */
export function ingots(b, x0, y0, w, h, seed) {
  const m = MAT.METAL, bh = 6;
  for (let y = y0; y < y0 + h; y++) {
    const row = Math.floor((y - y0) / bh), ly = (y - y0) % bh, off = (row & 1) * 9;
    for (let x = x0; x < x0 + w; x++) {
      const bx = Math.floor((x - x0 + off) / 18), lx = (x - x0 + off) % 18, id = r01(seed, bx, row);
      let c = ly === 0 ? (y === y0 ? R.ash[3] : R.iron[3]) : ly === bh - 1 ? R.iron[0] : lx === 0 ? R.iron[0] : lx === 1 ? R.iron[3] : id > 0.7 ? R.iron[1] : R.iron[2];
      if (ly === 2 && lx > 4 && lx < 14 && id > 0.5) c = R.ash[2];
      b.set(x, y, c, m, ly === 0 ? 7 : 5, 0);
    }
  }
}

/** A hanging hook on a chain from the ceiling (back plane, dim tones). */
export function hangChain(b, x, y0, len, seed, o = {}) {
  chain(b, x, y0, y0 + len, o.T ?? (o.dim === false ? CHAIN_T : CHAIN_DIM), { m: MAT.FIXTURE, hook: o.hook ?? r01(seed, x, len) > 0.4 });
}

/**
 * Molten cracks across an iron face (S1-breaking-floor's ceiling): a few branching veins from seeded roots, 2 px wide
 * and white-hot near the root, 1 px and cooling toward the tips; drips hang from tips that reach the lower edge.
 * Returns the drip points (for the runtime's falling drips).
 */
export function moltenCracks(b, x0, y0, x1, y1, n, seed) {
  const drips = [];
  for (let i = 0; i < n; i++) {
    let x = x0 + r01(seed, i, 0) * (x1 - x0), y = y0 + r01(seed + 1, i, 0) * (y1 - y0) * 0.5, ang = Math.PI / 2 + (r01(seed + 2, i, 0) - 0.5) * 2.4;
    const len = 30 + r01(seed + 3, i, 0) * 60;
    for (let k = 0; k < len; k++) {
      ang += (r01(seed + 4, i, k) - 0.5) * 0.6;
      x += Math.cos(ang); y += Math.sin(ang) * 0.7;
      if (y >= y1 - 1) { drips.push({ x: Math.round(x), y: y1 }); break; }
      if (x < x0 || x >= x1 || y < y0) break;
      const s = k < len * 0.3 ? 4 : k < len * 0.7 ? 3 : 2;
      molten(b, x, y, s, 2);
      if (k < len * 0.3) molten(b, x + 1, y, 3, 2);
      if (r01(seed + 5, i, k) > 0.93) { let bx = x, by = y; const ba = ang + (r01(seed + 6, i, k) > 0.5 ? 1 : -1); for (let j = 0; j < 7; j++) { bx += Math.cos(ba); by += Math.sin(ba) * 0.7; molten(b, bx, by, 2, 2); } }
    }
  }
  return drips;
}

/**
 * A broken slab edge: the iron eaten back irregularly at its end column (x, from y0 to y1; dir -1 = the slab is to the
 * left), torn plate tongues bent down past it, molten along the break. Non-colliding paint.
 */
export function breakEdge(b, x, y0, y1, dir, seed) {
  for (let y = y0; y < y1; y++) {
    const e = Math.round(2 + 6 * fbm(seed >>> 0, 0, y, 7, 2));
    for (let k = 0; k < e; k++) b.clear(x - dir * k, y);
    molten(b, x - dir * e, y, r01(seed + 1, y, 0) > 0.5 ? 3 : 2, 3);
  }
  for (let t = 0; t < 3; t++) {
    const ty = y0 + 4 + Math.floor(r01(seed + 2, t, 0) * (y1 - y0 - 8)), len = 8 + Math.floor(r01(seed + 3, t, 0) * 14);
    for (let k = 0; k < len; k++) { const xx = x + dir * Math.round(k * 0.7), yy = ty + Math.round(k * k * 0.04); b.set(xx, yy, k < 2 ? R.iron[3] : R.iron[2], MAT.FIXTURE, 5, 0); b.set(xx, yy + 1, R.iron[1], MAT.FIXTURE, 4, 0); }
  }
}

/**
 * A crucible platform (the Crucible Chain's climb): a cooling crucible hung from two chains at its ears, its rim flush
 * with the one-way tile top it stands for (x0..x0 + w at deck y). The rim is the walk surface: a crust with a dull
 * glow, the lip lit (LOCK 6.4: never an ink floor under the ink cloak).
 */
export function crucPlatform(b, x0, deckY, w, chainTop, seed) {
  const cx = x0 + w / 2, H = Math.round(w * 0.78), bailH = Math.round(H * 0.55);
  crucible(b, Math.round(cx), deckY - bailH, seed, { w: w - 2, h: H, full: false, crust: true, bail: false, m: MAT.FIXTURE });
  for (let x = x0 + 1; x < x0 + w - 1; x++) { b.set(x, deckY, fbm(seed + 2 >>> 0, x, 0, 9, 1) > 0.5 ? R.ash[4] : R.ash[3], MAT.FIXTURE, 8, 0); b.set(x, deckY + 1, R.ash[2], MAT.FIXTURE, 7, 0); }
  for (const ex of [x0 + 1, x0 + w - 2]) chain(b, ex, chainTop, deckY + 3, CHAIN_T, { m: MAT.FIXTURE });
}

export { hook };
