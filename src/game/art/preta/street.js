// Hungry Lanterns street furniture: everything on the lit planes (back wall plane, play plane, front)
// of a preta room. Skull-niche walls with butter lamps, market stalls with rust awnings, the plank
// boardwalk on soot stone, ceiling teeth, bone-shelf and plank one-ways, bridge posts, poles, grates,
// ash drifts, incense wisps and the near-black foreground frame. DOM-free, bake time.
// Owner: PRETA environment (R4).
//
// References: refs/locked/S2-preta (tiles: #1 floor, #2 ash drift, #3 boardwalk, #5 wall, #7 bone
// shelf, #8 teeth, #9 niche wall), S3-preta (#5 stall, #10 jars), main-ref/PIXELGAME_640.png and
// S1-preta-lanternstreet_game.png for placement and value. Rules that beat the sheets: floors are
// edge-on (LOCK 5.1), no outlines on environment (2.2), floors sit one soot step above the sheets
// (6.4), play-layer paint stops at ramp step 4 except small highlights (1.6).
//
// Material choices follow the light pass, not the name: OCCLUDER materials (stone, wood, bone, metal)
// on the play plane cast the lantern and grate shadows and go dark inside, so wall faces, stall
// interiors and niche walls live on the BACK plane (lit, never an occluder); posts, decks, counters,
// grate bars and ceiling teeth are the occluders that make the slat shadows.

import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { R, at, clampi, r01, patch, skull, skullPile, wood, sootStone } from './kit.js';

const T16 = 16;
export const BONE_LIT = Object.freeze({ d: R.soot[1], s: R.bone[1], b: R.bone[2], l: R.bone[3] });
export const BONE_DIM = Object.freeze({ d: R.soot[0], s: R.bone[0], b: R.bone[1], l: R.bone[2] });
/** Awning cloth (S1 "flat-stepped rust awnings"): shade, body, light, lit edge, painted as soot-stained ochre canvas. The
 *  lanterns turn it rust; rust PAINT under vermilion light went blood red and snapped to the lantern ramp (measured: v3, v8). */
export const CLOTH_RUST = Object.freeze([R.soot[2], R.bone[0], R.bone[1], R.lamplit[0]]);

// ---- skull-niche wall (S2-preta #9) ----------------------------------------------------------------

/**
 * A wall of arched niches, each holding a skull and a butter lamp. Painted on the BACK plane.
 * Frame on the soot ramp, lamp glow on rust_copper, skull on bone_ochre (3 ramps + emissive).
 * @returns {{ x: number, y: number }[]} flame positions (world px) for the aggregated lights
 */
export function nicheWall(b, x, y, cols, rows, seed, o = {}) {
  const CW = o.cw ?? 24, CH = o.ch ?? 28, lamps = [];
  const W = cols * CW + 2, H = rows * CH + 3;
  // frame mass
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const top = yy < 2, t = top ? (yy === 0 ? 4 : 2) : 2 + Math.max(0, patch(seed + 1, x + xx, y + yy, 34, 0.72, 0.1));
    b.set(x + xx, y + yy, at(R.soot, Math.min(t, 4)), MAT.BACKWALL, 5, 0);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = x + 1 + c * CW, y0 = y + 2 + r * CH, cs = (seed + c * 131 + r * 977) >>> 0;
    const lit = !(o.dark?.(c, r)) && r01(cs, 1, 2) > (o.unlit ?? 0.1);
    const ox0 = 3, ox1 = CW - 3, oy0 = 3, oy1 = CH - 4, rad = (ox1 - ox0) / 2, acx = CW / 2, acy = oy0 + rad;
    const fx = Math.floor(CW / 2), fy = oy1 - 4;
    for (let ly = 0; ly < CH; ly++) for (let lx = 0; lx < CW; lx++) {
      const px = x0 + lx, py = y0 + ly;
      const inOpen = ly < oy1 && lx >= ox0 && lx < ox1 && (ly >= acy ? true : (lx + 0.5 - acx) ** 2 + (ly + 0.5 - acy) ** 2 <= rad * rad) && ly >= oy0;
      if (!inOpen) {
        // cell joints and the sill
        if (lx === 0 || ly === 0) b.set(px, py, R.soot[1], MAT.BACKWALL, 3, 0);
        else if (ly === oy1) b.set(px, py, R.soot[3], MAT.BACKWALL, 6, 0);
        else if (ly === oy1 + 1) b.set(px, py, R.soot[1], MAT.BACKWALL, 5, 0);
        continue;
      }
      const d = Math.hypot(lx + 0.5 - (fx + 0.5), (ly + 0.5 - fy) * 1.15);
      let c0, e = 0;
      if (lit) {
        if (d < 2.6) { c0 = R.rust[2]; e = 110; } else if (d < 5.2) { c0 = R.rust[1]; e = 60; } else if (d < 8.6) { c0 = R.rust[0]; e = 26; } else c0 = d < 12 ? R.soot[1] : R.soot[0];
      } else c0 = d < 9 ? R.soot[1] : R.soot[0];
      b.set(px, py, c0, MAT.BACKWALL, 1, e);
    }
    // the skull, set back in the niche, lit from the lamp below
    const sk = lit ? { d: R.soot[0], s: R.soot[2], b: R.soot[3], l: R.soot[4] } : { d: R.soot[0], s: R.soot[1], b: R.soot[2], l: R.soot[3] };
    skull(b, x0 + fx + (r01(cs, 3, 4) < 0.3 ? -1 : 0), y0 + oy1 - 13, 5, sk, { m: MAT.BACKWALL, h: 2, e: lit ? 0.1 : 0, turn: r01(cs, 5, 6) < 0.3 ? -1 : r01(cs, 5, 6) > 0.7 ? 1 : 0 });
    // butter lamp: a small cup and a 3 px flame
    for (let k = -2; k <= 2; k++) b.set(x0 + fx + k, y0 + oy1 - 2, lit ? (k < 0 ? R.rust[3] : R.rust[2]) : R.soot[3], MAT.BACKWALL, 3, lit ? 50 : 0);
    for (let k = -1; k <= 1; k++) b.set(x0 + fx + k, y0 + oy1 - 1, lit ? R.rust[1] : R.soot[2], MAT.BACKWALL, 3, lit ? 30 : 0);
    if (lit) {
      b.set(x0 + fx, y0 + oy1 - 3, R.verm[4], MAT.FLAME, 4, 255, 0, 0);
      b.set(x0 + fx, y0 + oy1 - 4, R.verm[4], MAT.FLAME, 4, 255, 0, 0);
      b.set(x0 + fx, y0 + oy1 - 5, R.verm[3], MAT.FLAME, 4, 235, 0, 0);
      lamps.push({ x: x0 + fx, y: y0 + oy1 - 4 });
    }
  }
  return lamps;
}

// ---- market stall (S3-preta #5; master left stall) ---------------------------------------------------

/**
 * A stall: back boards, a shelf of goods and hanging bundles on the BACK plane; posts, counter front
 * and counter goods on the PLAY plane; a rust cloth awning (CLOTH: wrap-lit, not an occluder).
 * @param {{ back: any, play: any }} L
 * @param {{ hi?: number, lo?: number, counter?: number, dir?: 1|-1, over?: number, goods?: string, swags?: number, cloth?: number[], backOnly?: boolean }} o
 *   hi/lo: awning top above the floor at its high / low end; dir 1 = high on the left
 */
export function stall(L, x, floorY, w, seed, o = {}) {
  const hi = o.hi ?? 110, lo = o.lo ?? 78, counter = o.counter ?? 28, dir = o.dir ?? 1, over = o.over ?? 10, cloth = o.cloth ?? CLOTH_RUST;
  const yL = floorY - (dir > 0 ? hi : lo), yR = floorY - (dir > 0 ? lo : hi);
  const topAt = (xx) => { const u = clampi(((xx - (x - over)) / (w + over * 2)) * 1000, 0, 1000) / 1000; return yL + (yR - yL) * u + (o.sag ?? 5) * 4 * u * (1 - u); };
  const { back, play } = L, JOINT = R.soot[2];
  // back boards: wide calm planks from the counter top to the awning (one tone per plank, joints one step down)
  const PW = 15;
  for (let xx = x + 3; xx < x + w - 3; xx++) {
    const plank = Math.floor((xx - x) / PW), joint = (xx - x) % PW === 0;
    const pt = r01(seed + 11, plank, 0);
    for (let yy = Math.round(topAt(xx)) + 4; yy < floorY - counter; yy++) {
      back.set(xx, yy, joint ? R.soot[0] : at(R.soot, pt > 0.8 ? 2 : 1), MAT.BACKWALL, joint ? 1 : 2, 0);
    }
  }
  // shelf with goods
  const shelfY = floorY - counter - Math.round((Math.min(hi, lo) - counter) * 0.5);
  if (Math.min(hi, lo) - counter > 34) {
    for (let xx = x + 5; xx < x + w - 5; xx++) { back.set(xx, shelfY, R.wood[3], MAT.BACKWALL, 4, 0); back.set(xx, shelfY + 1, R.wood[2], MAT.BACKWALL, 4, 0); back.set(xx, shelfY + 2, JOINT, MAT.BACKWALL, 3, 0); }
    goodsRow(back, x + 8, x + w - 8, shelfY, seed + 21, { m: MAT.BACKWALL, h: 3, dim: true, kinds: o.goods ?? 'mixed' });
  }
  // hanging bundles (dried offerings) from a rail under the awning: a few clusters, not a fringe
  for (let xx = x + 10; xx < x + w - 10; xx += 6 + Math.floor(r01(seed + 31, xx, 0) * 10)) {
    const k = r01(seed + 32, xx, 0), top = Math.round(topAt(xx)) + 6, len = 9 + Math.floor(k * 13);
    if (k < 0.22) continue;
    for (let yy = 0; yy < 3; yy++) back.set(xx + 1, top + yy, R.soot[4], MAT.BACKWALL, 3, 0);
    const tone = k > 0.62 ? R.bone : R.rust;
    for (let yy = 3; yy < len; yy++) {
      const wv = yy < 5 || yy > len - 3 ? 1 : 2;
      for (let dx = 1 - wv; dx <= wv; dx++) back.set(xx + dx, top + yy, at(tone, dx <= 0 ? 2 : 1), MAT.BACKWALL, 4, 0);
    }
  }
  // tall stalls get a second shelf and sacks leaning under the counter line (density: 1 detail per 4 px near the lights)
  if (Math.min(hi, lo) - counter > 70) {
    const s2 = shelfY - Math.round((Math.min(hi, lo) - counter) * 0.26);
    for (let xx = x + 5; xx < x + w - 5; xx++) { back.set(xx, s2, R.wood[3], MAT.BACKWALL, 4, 0); back.set(xx, s2 + 1, R.wood[2], MAT.BACKWALL, 4, 0); back.set(xx, s2 + 2, JOINT, MAT.BACKWALL, 3, 0); }
    goodsRow(back, x + 8, x + w - 8, s2, seed + 71, { m: MAT.BACKWALL, h: 3, dim: true, kinds: 'bowls' });
  }
  if (o.backOnly) return;
  // posts
  const posts = o.posts ?? [4, w - 9];
  for (const pxo of posts) {
    const px = x + pxo, top = Math.round(topAt(px + 2)) + 1;
    wood(play, px, top, 5, floorY - top, 'v', seed + pxo, { h: 6 });
    const bd = pxo < w / 2 ? 1 : -1;                                 // knee brace
    for (let k = 0; k < 9; k++) { play.set(px + 2 + bd * (3 + k), top + 12 - k, R.wood[2], MAT.WOOD, 5, 0); play.set(px + 2 + bd * (3 + k), top + 13 - k, R.wood[1], MAT.WOOD, 5, 0); }
  }
  // counter: plank front with a lit top board
  if (counter > 0) {
    const cy = floorY - counter, CP = 9;
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      const pl = Math.floor((xx - x) / CP), joint = (xx - x) % CP === 0, pt = r01(seed + 41, pl, 1);
      const short = pt < 0.14 ? 2 : 0;                              // a few planks stop short at the bottom
      for (let yy = cy + 3; yy < floorY - short; yy++) play.set(xx, yy, joint ? JOINT : at(R.wood, (pt > 0.75 ? 2 : 1) + ((yy - cy) < 7 ? 1 : 0)), MAT.WOOD, joint ? 3 : 5, 0);
    }
    for (let xx = x - 2; xx < x + w + 2; xx++) { play.set(xx, cy, R.bone[2], MAT.WOOD, 8, 0); play.set(xx, cy + 1, R.wood[3], MAT.WOOD, 8, 0); play.set(xx, cy + 2, JOINT, MAT.WOOD, 6, 0); }
    goodsRow(play, x + 6, x + w - 6, cy, seed + 51, { m: MAT.BONE, h: 7, kinds: o.goods ?? 'mixed' });
  }
  awning(play, x - over, x + w + over, topAt, seed + 61, { cloth, swags: o.swags ?? Math.max(1, Math.round(w / 90)), drop: o.drop ?? 14 });
}

/** Bowls of ash, skull heaps and jars along a board top at y (S3-preta #6/#7/#10 vocabulary). */
export function goodsRow(b, x0, x1, y, seed, o = {}) {
  const m = o.m ?? MAT.BONE, h = o.h ?? 6, kinds = o.kinds ?? 'mixed';
  const TB = o.dim ? BONE_DIM : BONE_LIT;
  let x = x0;
  while (x < x1 - 6) {
    const k = r01(seed, x, 7), kind = kinds === 'skulls' ? (k < 0.68 ? 0 : k < 0.86 ? 2 : 1) : kinds === 'bowls' ? (k < 0.75 ? 1 : 2) : k < 0.42 ? 0 : k < 0.8 ? 1 : 2;
    if (kind === 0) {
      const wv = Math.min(x1 - x, 20 + Math.floor(r01(seed, x, 8) * 26));
      const hr = r01(seed, x, 9), rr = (o.dim ? 4 : 5) + (hr > 0.6 ? 1 : 0);
      skullPile(b, x, x + wv, y, 7 + Math.floor(hr * 13), rr, TB, seed + x, { m, h, back: o.dim ? { ...BONE_DIM, l: R.bone[1] } : BONE_DIM });
      x += wv + 6 + Math.floor(r01(seed, x, 11) * 14);
    } else if (kind === 1) {
      // bowl with an ash heap
      const bw = 9, ash = o.dim ? R.smoke[1] : R.smoke[3];
      for (let yy = 0; yy < 4; yy++) { const half = 4 - yy; for (let xx = -half; xx <= half; xx++) b.set(x + 5 + xx, y - 4 + yy, o.dim ? at(R.wood, 1 + (xx < -1 ? 1 : 0)) : at(R.rust, 2 + (xx < -1 ? 1 : 0) - (yy === 3 ? 1 : 0)), m, h, 0); }
      for (let xx = -3; xx <= 3; xx++) { const hh = 3 - Math.abs(xx); for (let yy = 0; yy < Math.max(1, hh); yy++) b.set(x + 5 + xx, y - 5 - yy, yy === Math.max(1, hh) - 1 && xx < 1 ? at(R.smoke, o.dim ? 2 : 4) : ash, m, h + 1, 0); }
      x += bw + 4;
    } else {
      // a jar
      const jh = 9 + Math.floor(r01(seed, x, 10) * 4);
      for (let yy = 0; yy < jh; yy++) { const u = yy / (jh - 1), half = yy < 2 ? 2 : Math.round(2 + 2.4 * Math.sin(Math.PI * Math.min(1, u * 1.05))); for (let xx = -half; xx <= half; xx++) b.set(x + 4 + xx, y - jh + yy, at(R.rust, (o.dim ? 1 : 2) + (xx <= -half + 1 ? 1 : xx >= half ? -1 : 0)), m, h + 2 - Math.abs(xx) * 0.5, 0); }
      x += 12;
    }
  }
}

/**
 * A cloth awning hung along topAt(x): flat-stepped folds (LOCK flaw 7: no dithered cloth), a lit top
 * band, a shaded underside band and a tattered scalloped hem.
 */
export function awning(b, x0, x1, topAt, seed, o = {}) {
  const cloth = o.cloth ?? CLOTH_RUST, swags = o.swags ?? 1, drop = o.drop ?? 14, w = x1 - x0;
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / w, top = Math.round(topAt(x));
    const ph = (swags * u) % 1, sw = Math.sin(Math.PI * ph);            // one scallop per swag, tied at the ends
    const torn = fbm(seed >>> 0, x, 0, 11, 2);
    const sc = Math.abs(Math.sin((x - x0) * 0.26));                      // small scallops along the hem (a valance)
    const len = Math.round(7 + drop * (0.4 + 0.6 * sw) + 3 * sc) - (torn > 0.72 ? 4 : 0) + (torn < 0.22 ? 2 : 0);
    // flat-stepped cloth: lit top band, body, shaded hem; one soft fold shadow on the down-light side of each tie
    const fold = ph < 0.09 || ph > 0.93;
    for (let y = 0; y < len; y++) {
      let t = y < 1 ? 3 : y < 4 ? 2 : y >= len - 3 ? 0 : 1;
      if (fold && y >= 1) t = Math.max(0, t - 1);
      else if (ph > 0.32 && ph < 0.56 && y >= 4 && y < len - 4) t = 2;     // the belly of the swag catches the light
      b.set(x, top + y, at(cloth, clampi(t, 0, 3)), MAT.CLOTH, fold ? 5 : 7, 0);
    }
    b.set(x, top - 1, R.lamplit[1], MAT.WOOD, 7, 0);                      // the lit pole the cloth hangs from
    b.set(x, top - 2, R.wood[2], MAT.WOOD, 7, 0);
  }
}

// ---- terrain ---------------------------------------------------------------------------------------

/**
 * Paint the play plane's terrain from the room's tile map: soot stone masses that darken with depth,
 * an edge-on plank boardwalk on WOOD tops, an ash lip on stone tops, stone teeth under exposed
 * undersides (non-colliding pixels that hide the grid), plank decks and bone shelves for one-ways.
 * @param {import('../../../engine/art/pixelbuf.js').PixelBuf} play
 * @param {import('../../../engine/world/room.js').ParsedRoom} room
 */
export function paintTerrain(play, room, seed) {
  const { map, w, h } = room;
  const K = (tx, ty) => (tx < 0 || tx >= w || ty < 0 || ty >= h ? -1 : map.kinds[ty * w + tx]);
  const solid = (tx, ty) => K(tx, ty) === 1;
  // depth below the nearest exposed top / above the nearest exposed underside, in px
  const topOf = new Int16Array(w * h).fill(-1);
  for (let tx = 0; tx < w; tx++) { let run = -1; for (let ty = 0; ty < h; ty++) { if (solid(tx, ty)) { if (run < 0) run = ty; topOf[ty * w + tx] = run; } else run = -1; } }
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (!solid(tx, ty)) continue;
    const top = topOf[ty * w + tx], floorish = top > 0;            // a run that starts at row 0 is ceiling
    let bot = ty; while (solid(tx, bot + 1)) bot++;
    const y0 = ty * T16, x0 = tx * T16;
    sootStone(play, x0, y0, x0 + T16, y0 + T16, () => true, seed, {
      base: floorish ? 3 : 2, bw: 30, bh: 14,
      depth: (x, y) => (floorish ? clampi((y - top * T16 - 14) * 10, 0, 460) / 460 : clampi(((bot + 1) * T16 - y - 10) * 10, 0, 400) / 400),
    });
  }
  // tops
  for (let tx = 0; tx < w; tx++) for (let ty = 1; ty < h; ty++) {
    if (!solid(tx, ty) || solid(tx, ty - 1)) continue;
    const x0 = tx * T16, y0 = ty * T16, isWood = map.mats[ty * w + tx] === MAT.WOOD;
    if (isWood) boardwalk(play, x0, y0, T16, seed);
    else for (let x = x0; x < x0 + T16; x++) {
      const ash = fbm(seed + 77 >>> 0, x, y0, 18, 2) > 0.55;
      play.set(x, y0, ash ? R.iron[2] : R.soot[4], MAT.STONE, 6, 0);
      play.set(x, y0 + 1, ash ? R.iron[1] : R.soot[3], MAT.STONE, 6, 0);
      if (ash && fbm(seed + 78 >>> 0, x, y0, 7, 1) > 0.55) play.set(x, y0 + 2, R.iron[1], MAT.STONE, 5, 0);
    }
  }
  // undersides: stone teeth (S2-preta #8)
  for (let tx = 0; tx < w; tx++) for (let ty = 0; ty < h - 1; ty++) {
    if (!solid(tx, ty) || K(tx, ty + 1) !== 0) continue;
    teeth(play, tx * T16, (ty + 1) * T16, T16, seed, { max: 26 });
  }
  // hazard tiles: an ash pit with bone shards in the tile's lower half (the damaging half, tilemap.hazardTouch)
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    if (K(tx, ty) !== 3) continue;
    const x0 = tx * T16, y0 = ty * T16;
    for (let x = 0; x < T16; x++) { const hh = 3 + Math.round(3 * fbm(seed + 55 >>> 0, x0 + x, y0, 9, 2)); for (let y = 0; y < hh; y++) play.set(x0 + x, y0 + T16 - 1 - y, y === hh - 1 ? R.iron[2] : R.iron[1], MAT.SPIKES, 3, 0); }
    for (let i = 0; i < 3; i++) {
      const bx = x0 + 2 + i * 5 + Math.floor(r01(seed + 56, tx * 3 + i, ty) * 2), len = 6 + Math.floor(r01(seed + 57, tx * 3 + i, ty) * 4);
      for (let y = 0; y < len; y++) { const wv = y < len - 3 ? (y < 2 ? 0 : 1) : 1; for (let d = 0; d <= wv; d++) play.set(bx + d, y0 + T16 - 3 - (len - 1 - y), d === 0 ? R.bone[3] : R.bone[1], MAT.SPIKES, 6, 0); }
    }
  }
  // one-way runs
  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (K(tx, ty) !== 2) { tx++; continue; }
      const mat = map.mats[ty * w + tx]; let e = tx;
      while (K(e + 1, ty) === 2 && map.mats[ty * w + e + 1] === mat) e++;
      if (mat === MAT.BONE) boneShelf(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 7 + ty * 131);
      else plankDeck(play, tx * T16, ty * T16, (e - tx + 1) * T16, seed + tx * 7 + ty * 131);
      tx = e + 1;
    }
  }
}

/** Edge-on plank boardwalk cap on a floor top (S2-preta #3, but edge-on: LOCK 5.1): lip, beam face, shadow line, joists. */
export function boardwalk(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const seg = 42, off = (seed >>> 5) % seg, joint = (x + off) % seg === 0, pl = Math.floor((x + off) / seg);
    const pt = r01(seed + 3, pl, 0), worn = fbm(seed + 4 >>> 0, x, 0, 26, 2);
    b.set(x, y0, joint ? R.bone[1] : R.bone[2], MAT.WOOD, 9, 0);                       // the lit lip (LOCK 5.1: 1-2 px)
    b.set(x, y0 + 1, joint ? R.wood[1] : worn > 0.6 ? R.bone[1] : R.wood[3], MAT.WOOD, 9, 0);
    // beam face: one calm tone per timber, a lighter upper third, a shadow line under it
    for (let y = 2; y < 11; y++) b.set(x, y0 + y, joint ? R.soot[2] : at(R.wood, (pt > 0.72 ? 1 : 2) + (y < 5 ? 1 : 0) - (y > 8 ? 1 : 0)), MAT.WOOD, joint ? 5 : 7, 0);
    b.set(x, y0 + 11, R.soot[2], MAT.WOOD, 5, 0);
    b.set(x, y0 + 12, R.soot[1], MAT.WOOD, 4, 0);
    if ((x + off) % seg === 3 || (x + off) % seg === seg - 3) { b.set(x, y0 + 5, R.soot[2], MAT.WOOD, 6, 0); b.set(x, y0 + 6, R.soot[2], MAT.WOOD, 6, 0); }   // nail heads
    // two stone plinth courses under the beam: big dressed blocks, a lit top edge, the lower course a step darker
    for (let c = 0; c < 2; c++) {
      const bs = c ? 46 : 58, bo = ((seed >>> 9) + c * 23) % bs, bj = (x + bo) % bs === 0, bk = Math.floor((x + bo) / bs), bt = r01(seed + 6 + c, bk, 2), yb = 13 + c * 14;
      for (let y = yb; y < yb + 14; y++) b.set(x, y0 + y, bj ? R.soot[1] : y === yb ? at(R.soot, 4 - c) : at(R.soot, (bt > 0.7 ? 4 : 3) - c - (y > yb + 10 ? 1 : 0)), MAT.STONE, bj || y === yb + 13 ? 3 : 5, 0);
    }
    // joist ends poking through the plinth
    const j = (x + off * 3) % 84;
    if (j < 6) for (let y = 13; y < 20; y++) b.set(x, y0 + y, j === 0 ? R.wood[3] : j === 5 ? R.soot[1] : y === 13 ? R.wood[3] : R.wood[1], MAT.WOOD, 7, 0);
  }
}

/** Stone teeth hanging under a solid underside (S2-preta #8). Non-colliding occluder pixels. */
export function teeth(b, x0, y0, w, seed, o = {}) {
  const max = o.max ?? 24;
  let x = x0 - 2;
  while (x < x0 + w) {
    const k = r01(seed + 90, x, y0), tw = 4 + Math.floor(r01(seed + 91, x, y0) * 7), len = Math.round((k * k) * max) + 2;
    for (let dx = 0; dx < tw; dx++) {
      const u = (dx + 0.5) / tw, l = Math.round(len * (1 - Math.abs(u - 0.45) * 2) ** 0.8);
      const px = x + dx;
      if (px < x0 || px >= x0 + w) continue;
      for (let y = 0; y < l; y++) b.set(px, y0 + y, at(R.soot, dx === 0 && y < l - 1 ? 3 : dx >= tw - 2 ? 1 : 2), MAT.STONE, 4, 0);
    }
    x += tw + Math.floor(r01(seed + 92, x, y0) * 4);
  }
}

/**
 * Stone teeth hanging under an arbitrary underside y = yAt(x): clustered lengths (a slow envelope makes
 * runs of long teeth and runs of stubs), each tooth a lit left edge, a body and a shaded right side.
 */
export function teethAlong(b, x0, x1, yAt, seed, o = {}) {
  const max = o.max ?? 22, m = o.m ?? MAT.STONE, hh = o.h ?? 4, skip = o.skip ?? null;
  let x = x0 - 3;
  while (x < x1) {
    const k = r01(seed + 90, x, 3), tw = 4 + Math.floor(r01(seed + 91, x, 3) * 8), env = fbm(seed + 92 >>> 0, x, 0, 90, 2);
    const len = 2 + Math.round(max * Math.max(0, env - 0.22) * 1.5 * (0.2 + 0.8 * k * k));
    for (let dx = 0; dx < tw; dx++) {
      const px = x + dx;
      if (px < x0 || px >= x1 || (skip && skip(px))) continue;
      const u = (dx + 0.5) / tw, l = Math.round(len * Math.max(0, 1 - Math.abs(u - 0.45) * 2) ** 0.8), y0 = Math.round(yAt(px));
      for (let y = 0; y < l; y++) b.set(px, y0 + y, at(R.soot, dx === 0 && y < l - 1 ? 3 : dx >= tw - 2 ? 1 : 2), m, hh, 0);
    }
    x += tw + Math.floor(r01(seed + 93, x, 3) * 3);
  }
}

/**
 * The cave roof of a room whose top tile row is open: a thin occluding rock strip along the very top of
 * the play plane (it keeps the grate key out everywhere but under the grates: `gaps` = [[x0, x1], ...])
 * with stone teeth under it. Non-colliding; the map's own top edge is the collision ceiling.
 */
export function caveRoof(play, pxW, gaps, seed, o = {}) {
  // 13 px thick: the camera rests at y 8 in a 23-tile room, so a thinner strip (and a shallower grate) sat above the view
  const th = o.th ?? 13, inGap = (x) => gaps.some(([a, c]) => x >= a && x < c);
  for (let x = 0; x < pxW; x++) {
    if (inGap(x)) continue;
    const t = th + Math.round(3 * fbm(seed + 5 >>> 0, x, 0, 34, 2));
    for (let y = 0; y < t; y++) play.set(x, y, at(R.soot, y >= t - 1 ? 3 : 2), MAT.STONE, 4, 0);
  }
  teethAlong(play, 0, pxW, (x) => th + Math.round(3 * fbm(seed + 5 >>> 0, x, 0, 34, 2)), seed, { max: o.max ?? 20, skip: inGap });
}

/** Plank one-way deck: a 5 px edge-on plank with a lit lip, a joist under it and end brackets. */
export function plankDeck(b, x0, y0, w, seed) {
  for (let x = x0; x < x0 + w; x++) {
    const joint = (x - x0) % 29 === 28, pt = r01(seed + 1, Math.floor((x - x0) / 29), 0);
    b.set(x, y0, R.bone[2], MAT.WOOD, 7, 0);
    b.set(x, y0 + 1, joint ? R.wood[1] : R.wood[3], MAT.WOOD, 7, 0);
    b.set(x, y0 + 2, joint ? R.soot[2] : at(R.wood, pt > 0.5 ? 2 : 1), MAT.WOOD, 6, 0);
    b.set(x, y0 + 3, joint ? R.soot[2] : R.wood[1], MAT.WOOD, 6, 0);
    b.set(x, y0 + 4, R.soot[2], MAT.WOOD, 5, 0);
  }
  for (const [bx, d] of [[x0 + 2, 1], [x0 + w - 3, -1]]) for (let k = 0; k < 8; k++) for (let y = 5; y < 13 - k; y++) b.set(bx + d * k, y0 + y, at(R.wood, k === 0 ? 2 : 1), MAT.WOOD, 5, 0);
}

/** Bone-shelf one-way (S2-preta #7): two long bones lashed on a plank carried by two brackets. */
export function boneShelf(b, x0, y0, w, seed) {
  // plank
  for (let x = x0; x < x0 + w; x++) { b.set(x, y0 + 4, R.wood[3], MAT.WOOD, 6, 0); b.set(x, y0 + 5, R.wood[2], MAT.WOOD, 6, 0); b.set(x, y0 + 6, R.soot[2], MAT.WOOD, 5, 0); }
  // long bones laid end to end on it: a 4 px shaft that thins toward the middle, two-lobed knobs at both ends
  let x = x0;
  while (x < x0 + w - 8) {
    const len = Math.min(x0 + w - x, 28 + Math.floor(r01(seed + 2, x, 0) * 20));
    for (let i = 0; i < len; i++) {
      const d = Math.min(i, len - 1 - i), knob = d < 4, waist = d > len * 0.3 ? 1 : 0;
      const top = knob ? (d === 1 || d === 2 ? -1 : 0) : waist, bot = knob ? 4 : 4 - waist;
      for (let y = top; y < bot; y++) b.set(x + i, y0 + y, y === top ? R.bone[3] : y === bot - 1 ? R.bone[1] : R.bone[2], MAT.BONE, 8, 0);
      if (knob && d === 0) { b.set(x + i, y0 + 1, R.bone[1], MAT.BONE, 7, 0); }
    }
    for (const kx of [x + 2, x + len - 3]) b.set(kx, y0 + 1, R.bone[1], MAT.BONE, 7, 0);       // the notch between the two lobes
    for (const lx of [x + Math.floor(len * 0.32), x + Math.floor(len * 0.68)]) for (let y = 0; y < 7; y++) { b.set(lx, y0 + y, R.rust[2], MAT.ROPE, 9, 0); b.set(lx + 1, y0 + y, R.rust[1], MAT.ROPE, 9, 0); }   // lashings
    x += len + 1;
  }
  // brackets set in from the ends (S2 #7), tapering down
  for (const [bx, d] of [[x0 + Math.min(10, w >> 3), 1], [x0 + w - 1 - Math.min(10, w >> 3), -1]]) for (let k = 0; k < 5; k++) for (let y = 7; y < 19 - k * 2; y++) b.set(bx + d * k, y0 + y, at(R.wood, k === 0 ? 3 : k === 4 ? 1 : 2), MAT.WOOD, 5, 0);
}

// ---- structure: bridge, poles, grate ------------------------------------------------------------------

/**
 * The raised skull walkway of S1-preta-lanternstreet: heavy posts down to the floor with knee braces
 * (PLAY, occluders: they cast the slat shadows), a deck beam under the one-way, a rail, and open
 * crates of skulls behind the rail (BACK).
 * @param {{ back: any, play: any }} L @param {number[]} posts x of each post
 */
export function bridge(L, x0, x1, deckY, floorY, posts, seed, o = {}) {
  const { back, play } = L;
  // deck beam (the one-way plank is painted by paintTerrain on top of it)
  for (let x = x0; x < x1; x++) {
    const jt = (x - x0) % 47 === 46;
    for (let y = 5; y < 12; y++) play.set(x, deckY + y, jt ? R.soot[2] : at(R.wood, y === 5 ? 3 : y > 9 ? 1 : 2), MAT.WOOD, 6, 0);
  }
  for (const px of posts) {
    wood(play, px - 3, deckY + 5, 7, floorY - deckY - 5, 'v', seed + px, { h: 7 });
    for (const d of [-1, 1]) for (let k = 0; k < 22; k++) {              // knee braces
      const bx = px + d * (4 + k), by = deckY + 34 - k;
      if (bx < x0 || bx >= x1) continue;
      play.set(bx, by, R.wood[3], MAT.WOOD, 6, 0); play.set(bx, by + 1, R.wood[2], MAT.WOOD, 6, 0); play.set(bx, by + 2, R.wood[1], MAT.WOOD, 5, 0);
    }
    for (let y = -22; y < 0; y++) for (let k = -2; k <= 2; k++) play.set(px + k, deckY + y, at(R.wood, k === -2 ? 3 : k === 2 ? 1 : 2), MAT.WOOD, 7, 0);   // rail post
  }
  if (o.rail !== false) for (let x = x0; x < x1; x++) { play.set(x, deckY - 19, R.wood[3], MAT.WOOD, 7, 0); play.set(x, deckY - 18, R.wood[2], MAT.WOOD, 7, 0); play.set(x, deckY - 17, R.wood[1], MAT.WOOD, 6, 0); }
  // big skulls along the deck (S1: the walkway is a skull shelf): open crates and loose heaps, behind the rail
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i] + 6, bnd = posts[i + 1] - 6;
    let x = a;
    while (x < bnd - 24) {
      const k = r01(seed + 5, x, i);
      if (k < 0.5) { const cw = 30 + Math.floor(k * 12); if (x + cw > bnd) break; crate(back, x, deckY - 27, cw, 27, seed + x); x += cw + 3 + Math.floor(r01(seed + 6, x, i) * 8); }
      else { const pw = 30 + Math.floor(k * 26); skullPile(back, x, Math.min(bnd, x + pw), deckY, 20, 8, BONE_LIT, seed + x, { m: MAT.BACKWALL, h: 4, back: BONE_DIM }); x += pw + 5; }
    }
  }
}

/** An open-fronted crate holding one big skull (S1 walkway). */
export function crate(b, x, y, w, h, seed) {
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const edge = xx < 2 || xx >= w - 2 || yy < 2 || yy >= h - 1;
    b.set(x + xx, y + yy, edge ? at(R.wood, yy === 0 ? 3 : xx < 2 ? 2 : 1) : R.soot[1], MAT.BACKWALL, edge ? 5 : 1, 0);
  }
  skull(b, x + Math.floor(w / 2) + (r01(seed, 1, 1) < 0.5 ? -2 : 2), y + h - 13, 9, BONE_LIT, { m: MAT.BACKWALL, h: 3, turn: r01(seed, 2, 2) < 0.4 ? -1 : r01(seed, 2, 2) > 0.7 ? 1 : 0 });
}

/** A thin pole with a cross arm (the lantern strings tie to these). PLAY, non-colliding. */
export function pole(b, x, y0, y1, seed, o = {}) {
  wood(b, x - 1, y0, 3, y1 - y0, 'v', seed, { h: 6 });
  if (o.arm !== 0) for (let k = -(o.arm ?? 5); k <= (o.arm ?? 5); k++) { b.set(x + k, y0 + 4, R.wood[3], MAT.WOOD, 6, 0); b.set(x + k, y0 + 5, R.wood[1], MAT.WOOD, 6, 0); }
  b.set(x, y0 - 1, R.wood[3], MAT.WOOD, 6, 0);
}

/**
 * A street grate in a ceiling gap: the cold sky glow on the BACK plane (emissive, blooms), iron bars
 * on the PLAY plane (occluders: the shaft falls in slats), and a stone collar.
 */
export function grate(L, x, y, w, h, seed) {
  const { back, play } = L;
  // a rock collar on the BACK plane, so the opening is set into the roof instead of floating
  for (let yy = 0; yy < h + 7; yy++) for (let xx = -9; xx < w + 9; xx++) {
    const inside = xx >= 0 && xx < w && yy < h;
    if (inside) continue;
    const rag = 3 * fbm(seed + 2 >>> 0, x + xx, y + yy, 8, 2);
    if (yy > h + 3 - rag + (xx < 0 || xx >= w ? 0 : 2) || xx < -7 + rag || xx > w + 6 - rag) continue;
    const lip = (yy >= h && xx >= -1 && xx <= w) || ((xx === -1 || xx === w) && yy < h);
    back.set(x + xx, y + yy, lip ? R.soot[4] : at(R.soot, 2 + (fbm(seed + 3 >>> 0, x + xx, y + yy, 22, 2) > 0.6 ? 1 : 0)), MAT.BACKWALL, lip ? 6 : 4, 0);
  }
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const n = fbm(seed >>> 0, x + xx, y + yy, 9, 2);
    back.set(x + xx, y + yy, yy < h - 3 ? (n > 0.55 ? R.silver[4] : R.smoke[4]) : R.smoke[3], MAT.LAMP, 0, yy < h - 3 ? 210 : 120, 0, 0);
  }
  // Bars: only a short stub of each bar is an occluder. A full-height vertical bar under a slanted key
  // shadows 7 of every 9 beam columns and closes the shaft; 3 px stubs leave slats of light between them.
  for (let xx = 4; xx < w - 3; xx += 10) for (let yy = 0; yy < h; yy++) {
    const stub = yy >= h - 6 && yy < h - 3;
    play.set(x + xx, y + yy, R.iron[1], stub ? MAT.METAL : MAT.FIXTURE, 5, 0);
    play.set(x + xx + 1, y + yy, R.iron[0], MAT.FIXTURE, 5, 0);
  }
  // the cross bars are FIXTURES (not occluders): an occluding bar across the whole gap would close the shaft
  for (const by of [h - 3, Math.round(h * 0.45)]) for (let xx = 0; xx < w; xx++) { play.set(x + xx, y + by, R.iron[2], MAT.FIXTURE, 6, 0); play.set(x + xx, y + by + 1, R.iron[1], MAT.FIXTURE, 6, 0); }
}

// ---- cave rock and hanging things (BACK plane) -----------------------------------------------------------

/**
 * A mass of cave rock on the BACK plane: the dark architecture that frames the open far view (a pier,
 * a hanging curtain, or an arch span with a ragged underside). One calm soot mass in slow strata, a lit
 * rim on its free edges; no bricks, no speckle.
 * @param {{ shape?: 'pillar'|'curtain'|'arch', rag?: number, archH?: number, base?: number }} o
 */
export function rockMass(b, x, y, w, h, seed, o = {}) {
  const shape = o.shape ?? 'pillar', rag = o.rag ?? 10, base = o.base ?? 2, archH = o.archH ?? h * 0.6;
  const botAt = (wx) => {
    const u = (wx - x + 0.5) / w, n = fbm(seed + 3 >>> 0, wx, 0, 19, 2), n2 = fbm(seed + 13 >>> 0, wx, 0, 61, 2);
    if (shape === 'curtain') return y + h * (0.3 + 0.7 * Math.sin(Math.PI * u) ** 0.5) * (0.62 + 0.55 * n2) - rag * n;
    if (shape === 'arch') return y + h - archH * Math.sin(Math.PI * u) ** 0.55 * (0.8 + 0.4 * n2) - rag * 0.7 * n;
    return y + h;
  };
  for (let xx = 0; xx < w; xx++) {
    const wx = x + xx, bot = Math.round(botAt(wx));
    for (let wy = y; wy < bot; wy++) {
      const il = shape === 'pillar' ? rag * fbm(seed + 1 >>> 0, 0, wy, 22, 2) : 0, ir = shape === 'pillar' ? rag * fbm(seed + 2 >>> 0, 9, wy, 22, 2) : 0;
      if (xx < il || xx > w - 1 - ir) continue;
      const strata = fbm(seed >>> 0, wx * 0.45, wy * 1.8, 46, 2);
      let t = base + (strata > 0.62 ? 1 : strata < 0.36 ? -1 : 0);
      const rim = wy > bot - 3 || xx < il + 2 || xx > w - 3 - ir;
      if (rim) t = Math.min(4, t + 1);
      b.set(wx, wy, at(R.soot, t), MAT.BACKWALL, rim ? 5 : 3 + (strata > 0.62 ? 1 : 0), 0);
    }
  }
  if (shape !== 'pillar') teethAlong(b, x, x + w, botAt, seed + 7, { max: o.teeth ?? 20, m: MAT.BACKWALL, h: 4 });
}

/** Ropes, chains and hooks hanging from a line (static; BACK plane): hanging matter under every underside. */
export function hangers(b, x, y, w, seed, o = {}) {
  const n = o.n ?? Math.max(2, Math.round(w / 22)), maxLen = o.len ?? 46;
  for (let i = 0; i < n; i++) {
    const hx = x + Math.round(((i + 0.5) / n) * w + (r01(seed + 1, i, 0) - 0.5) * 10), len = 8 + Math.round(r01(seed + 2, i, 0) * maxLen), kind = r01(seed + 3, i, 0);
    const y0 = y + (o.yAt ? o.yAt(hx) : 0);
    for (let k = 0; k < len; k++) b.set(hx, y0 + k, kind < 0.5 ? ((k & 3) === 3 ? R.soot[2] : R.soot[4]) : R.rust[1], MAT.BACKWALL, 3, 0);
    if (kind > 0.72) { for (let k = 0; k < 3; k++) { b.set(hx - 1, y0 + len + k, R.bone[1], MAT.BACKWALL, 4, 0); b.set(hx, y0 + len + k, R.bone[2], MAT.BACKWALL, 4, 0); b.set(hx + 1, y0 + len + k, R.bone[0], MAT.BACKWALL, 4, 0); } }
    else if (kind < 0.25) { b.set(hx - 1, y0 + len, R.iron[2], MAT.BACKWALL, 3, 0); b.set(hx - 1, y0 + len + 1, R.iron[2], MAT.BACKWALL, 3, 0); b.set(hx, y0 + len + 2, R.iron[1], MAT.BACKWALL, 3, 0); }
  }
}

/** A static 1 px catenary on the BACK plane with a few small things tied to it (bones, rags, dead lanterns). */
export function rope(b, x0, y0, x1, y1, sag, seed, o = {}) {
  const n = Math.max(1, Math.abs(x1 - x0)), dir = x1 > x0 ? 1 : -1;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + dir * i, y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    b.set(x, y, (i & 7) === 7 ? R.soot[2] : R.soot[3], MAT.ROPE, 2, 0);
    const k = r01(seed, i, 5);
    if (i % (o.every ?? 23) === 11 && k > 0.25) {
      const len = 3 + Math.floor(k * 6), tone = k > 0.7 ? R.bone : k > 0.45 ? CLOTH_RUST : R.rust;
      for (let d = 1; d <= len; d++) { b.set(x, y + d, at(tone, 2), MAT.ROPE, 3, 0); if (d > 1 && d < len && k > 0.45) b.set(x + 1, y + d, at(tone, 1), MAT.ROPE, 3, 0); }
    }
  }
}

// ---- court furniture (Mirage Fountain Court / Incense Garden; S1-preta-miragefountain) ---------------------------

/**
 * A dry tiered fountain drawn strictly side-on (LOCK 5.1): a stepped base slab, a stem, a wide bowl, a
 * stem, a small top bowl. Flat stepped silhouette, neutral soot / lamplit stone so the grate key cools it
 * and the lanterns warm it. BACK plane (actors pass in front).
 */
export function fountain(b, cx, floorY, seed, o = {}) {
  const w = o.w ?? 100, S = [R.soot[2], R.soot[3], R.soot[4], R.lamplit[0], R.lamplit[1]];
  const slab = (x0, x1, y0, y1, flare) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0 - 1), ins = Math.round(flare * (flare > 0 ? t : 1 - t) * (flare > 0 ? 1 : -1));
      for (let x = x0 + ins; x < x1 - ins; x++) {
        const u = (x - x0) / (x1 - x0), edge = y === y0;
        let tone = edge ? 4 : 2 + (u < 0.22 ? 1 : u > 0.8 ? -1 : 0) - (y >= y1 - 2 ? 1 : 0);
        if (!edge && fbm(seed >>> 0, x, y, 30, 2) > 0.66) tone--;
        b.set(x, y, S[clampi(tone, 0, 4)], MAT.BACKWALL, 4 + (edge ? 1 : 0), 0);
      }
    }
  };
  const hw = w / 2, r = Math.round;
  slab(r(cx - hw), r(cx + hw), floorY - 9, floorY, 0);                               // base slab
  slab(r(cx - hw * 0.86), r(cx + hw * 0.86), floorY - 20, floorY - 9, 0);            // carved base tier
  for (let k = 0; k < 6; k++) {                                                        // carved lozenges on the tier (large, sparse)
    const lx = r(cx - hw * 0.7 + k * (hw * 1.4 / 5));
    for (let d = -3; d <= 3; d++) for (let e = -(3 - Math.abs(d)); e <= 3 - Math.abs(d); e++) if (Math.abs(d) + Math.abs(e) === 3) b.set(lx + d, floorY - 14 + e, S[1], MAT.BACKWALL, 3, 0);
  }
  slab(r(cx - hw * 0.16), r(cx + hw * 0.16), floorY - 30, floorY - 20, 0);            // stem
  slab(r(cx - hw * 0.62), r(cx + hw * 0.62), floorY - 41, floorY - 30, -7);           // wide bowl (flares up)
  slab(r(cx - hw * 0.1), r(cx + hw * 0.1), floorY - 49, floorY - 41, 0);              // stem
  slab(r(cx - hw * 0.3), r(cx + hw * 0.3), floorY - 56, floorY - 49, -4);             // top bowl
  slab(r(cx - hw * 0.07), r(cx + hw * 0.07), floorY - 61, floorY - 56, 0);            // finial
}

/**
 * Open skull shelving (S1-preta-miragefountain, both sides): a timber frame of cells, each holding one
 * big skull (or a pair), some with a butter lamp. BACK plane. Returns the flame positions.
 */
export function skullShelf(b, x, y, cols, rows, seed, o = {}) {
  const CW = o.cw ?? 30, CH = o.ch ?? 27, lamps = [], W = cols * CW + 3, H = rows * CH + 3;
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const post = xx % CW < 3, board = yy % CH < 3;
    if (post || board) b.set(x + xx, y + yy, board ? (yy % CH === 0 ? R.lamplit[0] : yy % CH === 1 ? R.wood[2] : R.soot[2]) : at(R.wood, xx % CW === 0 ? 3 : xx % CW === 2 ? 1 : 2), MAT.BACKWALL, 5, 0);
    else b.set(x + xx, y + yy, R.soot[1], MAT.BACKWALL, 1, 0);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cs = (seed + c * 193 + r * 911) >>> 0, x0 = x + 3 + c * CW, yb = y + (r + 1) * CH, k = r01(cs, 1, 1);
    if (k < 0.12) continue;                                                                 // an empty cell
    const rr = 8 + (k > 0.8 ? 1 : 0), lamp = r01(cs, 2, 2) > 0.5;
    skull(b, x0 + (lamp ? 9 : 13) + Math.round((r01(cs, 3, 3) - 0.5) * 3), yb - rr - 5, rr, BONE_LIT, { m: MAT.BACKWALL, h: 3, turn: k < 0.4 ? -1 : k > 0.75 ? 1 : 0 });
    if (lamp) {
      const fx = x0 + CW - 9, fy = yb - 1;
      for (let d = -2; d <= 2; d++) b.set(fx + d, fy, R.bone[2], MAT.BACKWALL, 3, 40);
      for (let d = -1; d <= 1; d++) b.set(fx + d, fy + 0, R.rust[3], MAT.BACKWALL, 3, 40);
      b.set(fx, fy - 1, R.verm[4], MAT.FLAME, 4, 255, 0, 0); b.set(fx, fy - 2, R.verm[4], MAT.FLAME, 4, 255, 0, 0); b.set(fx, fy - 3, R.verm[3], MAT.FLAME, 4, 235, 0, 0);
      for (let dy = -7; dy <= 0; dy++) for (let dx = -5; dx <= 5; dx++) { const dd = Math.hypot(dx, dy * 1.1); if (dd > 2 && dd < 5.5 && b.colorAt(fx + dx, fy + dy) === R.soot[1]) b.set(fx + dx, fy + dy, dd < 3.6 ? R.rust[1] : R.rust[0], MAT.BACKWALL, 1, dd < 3.6 ? 60 : 26); }
      lamps.push({ x: fx, y: fy - 2 });
    }
  }
  return lamps;
}

/**
 * A roofed gate: two heavy posts, a lintel, and a swept tiled roof with upturned eave tips (deva-less,
 * East-Asian market gate). Posts and lintel on PLAY (occluders), the roof on PLAY as well.
 */
export function gateRoof(play, x, floorY, w, seed, o = {}) {
  const h = o.h ?? 150, top = floorY - h, th = o.th ?? 22, over = o.over ?? 22;
  for (const px of (o.posts ?? [x, x + w - 7])) wood(play, px, top + th - 2, 7, floorY - top - th + 2, 'v', seed + px, { h: 7 });
  for (let xx = x - 6; xx < x + w + 6; xx++) for (let k = 0; k < 6; k++) play.set(xx, top + th + 8 + k, k === 0 ? R.lamplit[0] : k === 5 ? R.soot[2] : at(R.wood, 2 - (k > 3 ? 1 : 0)), MAT.WOOD, 7, 0);
  const cx = x + w / 2, hw = w / 2;
  for (let yy = 0; yy < th; yy++) {
    const t = (yy + 1) / th, half = Math.round(hw * 0.5 + (hw + over - hw * 0.5) * Math.pow(t, 1.7));
    for (let xx = Math.round(cx - half); xx <= cx + half; xx++) {
      const tile = (xx + 4000) % 6 === 0, row = yy % 5 === 4;
      let c = yy === 0 ? R.lamplit[1] : yy >= th - 2 ? R.soot[1] : tile || row ? R.rust[0] : at(R.rust, 1 + (fbm(seed >>> 0, xx, yy * 3, 40, 2) > 0.6 ? 1 : 0));
      play.set(xx, top + yy, c, MAT.WOOD, yy === 0 ? 8 : 6 - (tile ? 1 : 0), 0);
    }
  }
  for (const sx of [-1, 1]) { const tip = Math.round(cx + sx * (hw + over)); for (let k = 1; k <= 4; k++) { play.set(tip + sx * k, top + th - 2 - k, R.rust[1], MAT.WOOD, 6, 0); play.set(tip + sx * k, top + th - 3 - k, R.lamplit[1], MAT.WOOD, 7, 0); } }
  for (let k = -3; k <= 3; k++) play.set(Math.round(cx) + k, top - 1 - (3 - Math.abs(k)), R.lamplit[0], MAT.WOOD, 7, 0);
}

/** A mirage-pool strip on a floor line: flat shimmer runs broken by 1 px ripple gaps (FRONT plane, faint emitter). */
export function mirage(b, x0, x1, floorY, seed) {
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / (x1 - x0), env = Math.sin(Math.PI * u);
    const n = fbm(seed >>> 0, x, 0, 14, 2);
    if (n > 0.3 + 0.25 * (1 - env)) b.set(x, floorY - 1, n > 0.62 ? R.silver[3] : R.silver[2], MAT.LAMP, 1, n > 0.62 ? 110 : 70, 0, 0);
    if (env > 0.5 && fbm(seed + 1 >>> 0, x, 3, 9, 1) > 0.62) b.set(x, floorY - 2, R.silver[2], MAT.LAMP, 1, 60, 0, 0);
  }
}

// ---- small things --------------------------------------------------------------------------------------

/** Low ash drift with bone bits on a floor top (S2-preta #2). FRONT plane (in front of actors' feet). */
export function ashDrift(b, x0, x1, floorY, hMax, seed) {
  const w = x1 - x0;
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / w, hh = Math.round(hMax * Math.sin(Math.PI * u) ** 0.7 * (0.6 + 0.4 * fbm(seed >>> 0, x, 0, 12, 2)));
    for (let y = 0; y < hh; y++) b.set(x, floorY - 1 - y, y === hh - 1 ? R.iron[2] : R.iron[1], MAT.EARTH, 2 + y, 0);
  }
  for (let i = 0; i < Math.floor(w / 26); i++) {
    const bx = x0 + 6 + Math.floor(r01(seed + 1, i, 0) * (w - 14));
    for (let k = 0; k < 5; k++) b.set(bx + k, floorY - 2 - (k === 0 || k === 4 ? 1 : 0), R.bone[2], MAT.BONE, 4, 0);
  }
}

/** Cracked clay jars standing on the floor (S3-preta #10). PLAY plane. */
export function jars(b, x, floorY, seed, o = {}) {
  const n = o.n ?? 3;
  let cx = x;
  for (let i = 0; i < n; i++) {
    const jh = (i === 0 ? 20 : 12) + Math.floor(r01(seed, i, 1) * 6), jw = Math.round(jh * 0.42);
    for (let yy = 0; yy < jh; yy++) {
      const u = yy / (jh - 1), half = yy < 2 ? Math.round(jw * 0.55) : yy < 4 ? Math.round(jw * 0.45) : Math.round(jw * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, (u - 0.1) * 1.1))));
      for (let xx = -half; xx <= half; xx++) {
        const v = xx / Math.max(1, half);
        let t = v < -0.45 ? 3 : v > 0.5 ? 1 : 2;
        if (fbm(seed + i >>> 0, cx + xx, yy, 6, 1) > 0.78) t--;                       // cracks as clustered dark patches
        b.set(cx + xx, floorY - jh + yy, at(R.rust, t), MAT.EARTH, 5 + 3 * Math.sqrt(Math.max(0, 1 - v * v)), 0);
      }
    }
    cx += jw + 5 + Math.floor(r01(seed, i, 2) * 3);
  }
}

/** An offering table (S3-preta #6/#7); `ash`: its food has turned to ash. PLAY plane. */
export function offeringTable(b, x, floorY, seed, o = {}) {
  const w = o.w ?? 24, hh = 12;
  for (let xx = -1; xx <= w; xx++) { b.set(x + xx, floorY - hh, R.bone[2], MAT.WOOD, 7, 0); b.set(x + xx, floorY - hh + 1, R.wood[2], MAT.WOOD, 7, 0); b.set(x + xx, floorY - hh + 2, R.soot[2], MAT.WOOD, 6, 0); }
  for (const lx of [x + 1, x + w - 3]) for (let yy = floorY - hh + 3; yy < floorY; yy++) { b.set(lx, yy, R.wood[2], MAT.WOOD, 6, 0); b.set(lx + 1, yy, R.wood[1], MAT.WOOD, 6, 0); }
  for (let xx = x + 3; xx < x + w - 3; xx++) b.set(xx, floorY - 5, R.wood[1], MAT.WOOD, 5, 0);
  goodsRow(b, x + 1, x + w - 1, floorY - hh, seed, { kinds: 'bowls', m: MAT.BONE, h: 8 });
}

/**
 * A baked incense wisp on the FRONT plane: a thin curling ribbon of MOTE pixels, so it takes the colour
 * of every light it crosses (the realm's signature, WORLD_BIBLE §6.1). Broken into runs, never a haze.
 */
export function wisp(b, x, y, len, seed, o = {}) {
  const dir = o.dir ?? 1, amp = o.amp ?? 7, rise = o.rise ?? 10;
  for (let i = 0; i < len; i++) {
    const u = i / len, env = Math.sin(Math.PI * u);
    const yy = Math.round(y - rise * u + Math.sin(u * 7.5 + (seed % 7)) * amp * env + Math.sin(u * 17 + 1.3) * 2 * env);
    const xx = x + dir * i;
    if (fbm(seed >>> 0, i, 0, 13, 1) < 0.3) continue;                        // the ribbon breaks into runs
    const th = env > 0.8 ? 2 : 1;                                             // a thread that thickens mid-way
    for (let k = 0; k < th; k++) b.set(xx, yy + k, k === 0 && th > 1 ? R.teal[5] : R.teal[4], MAT.FX_MOTE, 0, 0, 0, 0);
  }
}

// ---- foreground frame ----------------------------------------------------------------------------------

/**
 * The near-black foreground frame (LOCK 2.3, 5.3: 8-15% of the screen): stone teeth along the top,
 * pots, posts and a sagging rope along the bottom. One flat ink (soot step 0, never #000). Layer space.
 * @param {{ pots?: { x: number, s?: number, lid?: boolean }[], ropes?: [number, number][][], masses?: { x: number, w: number, d: number }[], topMax?: number, keepOut?: [number, number][] }} o
 */
export function paintFg(b, seed, o = {}) {
  const { w, h } = b, ink = R.soot[0], m = MAT.FG_SILHOUETTE;
  const put = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) b.set(x, y, ink, m, 0, 0); };
  const quiet = (x) => (o.keepOut ?? []).some(([a, c]) => x >= a && x <= c);
  // top: hanging rock masses (deep at chosen places) with teeth of varied length under them
  const topMax = o.topMax ?? 30, masses = o.masses ?? [];
  const body = (xx) => { let d = 5; for (const m of masses) { const u = (xx - m.x) / m.w; d += m.d * Math.exp(-u * u * 2.2); } return d + 5 * fbm(seed + 9 >>> 0, xx, 0, 40, 2); };
  let x = -4;
  while (x < w) {
    const tw = 5 + Math.floor(r01(seed + 1, x, 0) * 12), env = fbm(seed + 2 >>> 0, x, 0, 120, 2);
    const k = r01(seed + 3, x, 0), bd = body(x + tw / 2);
    let len = 3 + Math.round(topMax * Math.max(0, env - 0.2) * 1.4 * (0.25 + 0.75 * k * k) * (0.6 + bd / 40));
    if (quiet(x)) len = Math.min(len, 8);
    for (let dx = 0; dx < tw; dx++) {
      const u = (dx + 0.5) / tw, l = Math.round(body(x + dx) + len * Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) * 2), 0.75));
      for (let y = 0; y < l; y++) put(x + dx, y);
    }
    if (k > 0.82 && !quiet(x)) for (let y = 0; y < bd + len + 6 + Math.floor(k * 18); y++) put(x + (tw >> 1), y);   // a drip thread
    x += tw - 1;
  }
  // bottom: pots and jars
  for (const p of o.pots ?? []) {
    const s = p.s ?? 1, ph = Math.round((34 + r01(seed + 5, p.x, 0) * 14) * s), pw = Math.round(ph * 0.52);
    for (let yy = 0; yy < ph + 6; yy++) {
      const u = yy / ph;
      let half;
      if (u < 0.1) half = pw * 0.42; else if (u < 0.2) half = pw * 0.3; else half = pw * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, (u - 0.2) * 1.05)));
      if (yy >= ph) half = pw * 0.8;
      for (let xx = -Math.round(half); xx <= Math.round(half); xx++) put(p.x + xx, h - ph - 12 + yy);
    }
    if (p.lid) for (let xx = -3; xx <= 3; xx++) { put(p.x + xx, h - ph - 14); put(p.x + (xx >> 1), h - ph - 16); }
  }
  // bottom: a low uneven sill, so the pots stand on something
  for (let xx = 0; xx < w; xx++) { const l = 8 + Math.round(6 * fbm(seed + 6 >>> 0, xx, 0, 60, 2)); for (let y = h - l; y < h; y++) put(xx, y); }
  // ropes: a sagging line between posts with knots and a few hanging ends
  for (const rp of o.ropes ?? []) {
    for (let i = 0; i + 1 < rp.length; i++) {
      const [ax, ay] = rp[i], [bx, by] = rp[i + 1], n = Math.abs(bx - ax), sag = Math.min(22, n * 0.1);
      for (let k = 0; k <= n; k++) {
        const u = k / n, xx = Math.round(ax + (bx - ax) * u), yy = Math.round(ay + (by - ay) * u + sag * 4 * u * (1 - u));
        put(xx, yy); put(xx, yy + 1);
        if (k % 37 === 18) { put(xx, yy + 2); put(xx + 1, yy + 2); for (let dd = 0; dd < 6 + (k % 5); dd++) put(xx, yy + 3 + dd); }
      }
    }
    for (const [px, py] of rp) for (let yy = py - 6; yy < h; yy++) for (let xx = -2; xx <= 2; xx++) put(px + xx, yy);
  }
}
