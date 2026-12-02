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
import { R, UNLIT_FAR, at, clampi, r01, patch, skull, skullPile, wood, sootStone } from './kit.js';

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
  // the wall's one unlit block (2 x 2, or 1 x 2 on a narrow wall), placed by the seed
  const dbw = cols >= 3 && o.variants !== false ? 2 : 0, dbh = rows >= 3 ? 2 : 0, dbc = dbw ? Math.floor(r01(seed + 7, 1, 1) * (cols - dbw + 1)) : -9, dbr = dbh ? Math.floor(r01(seed + 7, 2, 2) * (rows - dbh + 1)) : -9;
  // frame mass
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const top = yy < 2, t = top ? (yy === 0 ? 4 : 2) : 2 + Math.max(0, patch(seed + 1, x + xx, y + yy, 34, 0.72, 0.1));
    b.set(x + xx, y + yy, at(R.soot, Math.min(t, 4)), MAT.BACKWALL, 5, 0);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = x + 1 + c * CW, y0 = y + 2 + r * CH, cs = (seed + c * 131 + r * 977) >>> 0;
    // R4-fix (style-preta / blind-ab "identical cells, no calm zone"): about 28% of the cells are variants (an empty
    // niche with a pinch of ash, a guttered lamp that gives no light, a jawless skull turned away, a cracked arch)
    // and one block of the wall has gone dark altogether
    const vk = o.variants === false ? 1 : r01(cs, 9, 9), inBlock = c >= dbc && c < dbc + dbw && r >= dbr && r < dbr + dbh;
    const variant = vk < 0.09 ? 'empty' : vk < 0.17 ? 'guttered' : vk < 0.23 ? 'jawless' : vk < 0.29 ? 'cracked' : 'full';
    const lit = !(o.dark?.(c, r)) && !inBlock && variant !== 'empty' && variant !== 'guttered' && r01(cs, 1, 2) > (o.unlit ?? 0.1);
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
        // the flame lights its own recess more than the wall face (the aggregated wall light is lower now)
        if (d < 2.6) { c0 = R.rust[3]; e = 140; } else if (d < 5.2) { c0 = R.rust[2]; e = 90; } else if (d < 8.6) { c0 = R.rust[1]; e = 44; } else { c0 = d < 12 ? R.rust[0] : R.soot[1]; e = d < 12 ? 16 : 0; }
      } else c0 = d < 9 ? R.soot[1] : R.soot[0];
      b.set(px, py, c0, MAT.BACKWALL, 1, e);
    }
    // the skull, set back in the niche, lit from the lamp below
    const sk = lit ? { d: R.soot[0], s: R.soot[2], b: R.soot[3], l: R.soot[4] } : { d: R.soot[0], s: R.soot[1], b: R.soot[2], l: R.soot[3] };
    if (variant === 'empty') {
      for (let k = -3; k <= 3; k++) for (let j = 0; j < 2 - (Math.abs(k) > 1 ? 1 : 0); j++) b.set(x0 + fx + k, y0 + oy1 - 1 - j, j ? R.iron[2] : R.iron[1], MAT.BACKWALL, 2, 0);   // a pinch of ash where the skull was
      continue;
    }
    if (variant === 'jawless') skull(b, x0 + fx + 2, y0 + oy1 - 11, 5, sk, { m: MAT.BACKWALL, h: 2, e: lit ? 0.1 : 0, turn: 1, jaw: false });
    else skull(b, x0 + fx + (r01(cs, 3, 4) < 0.3 ? -1 : 0), y0 + oy1 - 13, 5, sk, { m: MAT.BACKWALL, h: 2, e: lit ? 0.1 : 0, turn: r01(cs, 5, 6) < 0.3 ? -1 : r01(cs, 5, 6) > 0.7 ? 1 : 0 });
    if (variant === 'cracked') {                                             // a crack running up out of the arch into the frame, and a chip out of the sill
      let kx = x0 + Math.floor(acx) + (r01(cs, 6, 6) > 0.5 ? 3 : -4);
      for (let k = 0; k < 9; k++) { b.set(kx, y0 + oy0 + 2 - k, R.soot[0], MAT.BACKWALL, 1, 0); if (k % 3 === 2) kx += r01(cs, 7, k) > 0.5 ? 1 : -1; }
      b.set(x0 + ox0 + 2, y0 + oy1, R.soot[1], MAT.BACKWALL, 3, 0); b.set(x0 + ox0 + 3, y0 + oy1, R.soot[1], MAT.BACKWALL, 3, 0);
    }
    // butter lamp: a small cup and a 3 px flame
    for (let k = -2; k <= 2; k++) b.set(x0 + fx + k, y0 + oy1 - 2, lit ? (k < 0 ? R.rust[3] : R.rust[2]) : R.soot[3], MAT.BACKWALL, 3, lit ? 50 : 0);
    for (let k = -1; k <= 1; k++) b.set(x0 + fx + k, y0 + oy1 - 1, lit ? R.rust[1] : R.soot[2], MAT.BACKWALL, 3, lit ? 30 : 0);
    if (variant === 'guttered') b.set(x0 + fx, y0 + oy1 - 3, R.soot[1], MAT.BACKWALL, 3, 0);                  // the dead wick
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
  // shelves with goods. R4-fix (style-preta "stocked like a grid"): each shelf line is broken once, by a board
  // that has dropped at one end or by a cloth draped over its edge, and the goods come in groups (goodsRow)
  const span = Math.min(hi, lo) - counter;
  const shelfY = floorY - counter - Math.round(span * 0.5);
  const shelf = (sy, sd, kinds) => {
    const sagX = x + 12 + Math.floor(r01(sd, 1, 0) * Math.max(1, w - 60)), sagW = 24, sagOn = r01(sd, 2, 0) > 0.45;
    const dy = (xx) => (sagOn && xx >= sagX && xx < sagX + sagW ? Math.round(((xx - sagX) / sagW) * 4) : 0);
    for (let xx = x + 5; xx < x + w - 5; xx++) {
      if (sagOn && xx >= sagX + sagW && xx < sagX + sagW + 3) continue;                    // the gap where the board came away
      const yy = sy + dy(xx);
      back.set(xx, yy, R.wood[3], MAT.BACKWALL, 4, 0); back.set(xx, yy + 1, R.wood[2], MAT.BACKWALL, 4, 0); back.set(xx, yy + 2, JOINT, MAT.BACKWALL, 3, 0);
    }
    if (sagOn) { goodsRow(back, x + 8, sagX - 3, sy, sd + 3, { m: MAT.BACKWALL, h: 3, dim: true, kinds }); goodsRow(back, sagX + sagW + 6, x + w - 8, sy, sd + 4, { m: MAT.BACKWALL, h: 3, dim: true, kinds }); }
    else goodsRow(back, x + 8, x + w - 8, sy, sd + 3, { m: MAT.BACKWALL, h: 3, dim: true, kinds });
    // a cloth draped over the shelf edge: three flat steps, a ragged hem
    const dx0 = sagOn ? (sagX > x + w / 2 ? x + 10 + Math.floor(r01(sd, 5, 0) * 20) : x + w - 30 - Math.floor(r01(sd, 5, 0) * 20)) : x + 12 + Math.floor(r01(sd, 5, 0) * Math.max(1, w - 40));
    const dw = 10 + Math.floor(r01(sd, 6, 0) * 6), dl = 8 + Math.floor(r01(sd, 7, 0) * 6);
    for (let i = 0; i < dw; i++) {
      const len = dl - (i % 4 === 1 ? 2 : 0) - (i === 0 || i === dw - 1 ? 2 : 0) + (i % 5 === 3 ? 1 : 0);
      for (let k = -1; k < len; k++) back.set(dx0 + i, sy + k, at(CLOTH_RUST, k < 1 ? 3 : i < 2 ? 2 : i >= dw - 3 || k >= len - 2 ? 0 : 1), MAT.BACKWALL, 5, 0);
    }
  };
  if (span > 34) shelf(shelfY, seed + 21, o.goods ?? 'mixed');
  // hanging row under the awning rail: strips, tags, bead strings and a few bundles, 6-14 px long, every 5-9 px,
  // in two shades (the master's stalls are fringed with them; they also break the plank back)
  // (the rail hangs below the awning's hem: anything tied higher is hidden behind the cloth)
  const railAt = (xx) => Math.round(topAt(xx)) + (o.drop ?? 14) + 11;
  if (span > 44) for (let xx = x + 5; xx < x + w - 5; xx++) { back.set(xx, railAt(xx), R.wood[3], MAT.BACKWALL, 4, 0); back.set(xx, railAt(xx) + 1, R.soot[2], MAT.BACKWALL, 3, 0); }
  if (span > 44) for (let xx = x + 8, hi2 = 0; xx < x + w - 8; xx += 5 + Math.floor(r01(seed + 31, xx, 0) * 5), hi2++) {
    const k = r01(seed + 32, xx, 0), top = railAt(xx) + 1, len = 6 + Math.floor(r01(seed + 33, xx, 0) * 9);
    if (k < 0.14) continue;
    const dark = r01(seed + 34, xx, 0) > 0.5, kind = k < 0.42 ? 0 : k < 0.62 ? 1 : k < 0.82 ? 2 : 3;
    if (kind === 0) for (let yy = 0; yy < len; yy++) back.set(xx, top + yy, dark ? R.bone[0] : R.bone[1], MAT.BACKWALL, 3, 0);                     // strip
    else if (kind === 1) { for (let yy = 0; yy < len - 4; yy++) back.set(xx, top + yy, R.soot[4], MAT.BACKWALL, 3, 0); for (let yy = len - 4; yy < len; yy++) for (let d2 = -1; d2 <= 1; d2++) back.set(xx + d2, top + yy, at(dark ? R.rust : R.bone, d2 < 0 ? 2 : 1), MAT.BACKWALL, 4, 0); }   // tag
    else if (kind === 2) for (let yy = 0; yy < len; yy++) { if (yy % 3 === 2) continue; back.set(xx, top + yy, yy % 3 === 0 ? (dark ? R.rust[2] : R.bone[2]) : R.soot[3], MAT.BACKWALL, 3, 0); }   // bead string
    else { for (let yy = 0; yy < 3; yy++) back.set(xx, top + yy, R.soot[4], MAT.BACKWALL, 3, 0); const tone = dark ? R.rust : R.bone, bl = len + 5; for (let yy = 3; yy < bl; yy++) { const wv = yy < 5 || yy > bl - 3 ? 1 : 2; for (let d2 = 1 - wv; d2 <= wv; d2++) back.set(xx + d2, top + yy, at(tone, d2 <= 0 ? 2 : 1), MAT.BACKWALL, 4, 0); } }   // bundle
  }
  // tall stalls get a second shelf (density: 1 detail per 4 px near the lights)
  if (span > 70) shelf(shelfY - Math.round(span * 0.26), seed + 71, 'bowls');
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
    // one heaped cluster of skulls 30-40 px wide in two shade steps (S3-preta #5), the rest of the counter in groups
    const hw = Math.min(w - 20, 30 + Math.floor(r01(seed + 52, 1, 0) * 11)), hx = x + 8 + Math.floor(r01(seed + 53, 1, 0) * Math.max(1, w - hw - 16));
    if (w >= 70) {
      skullPile(play, hx, hx + hw, cy, 15 + Math.floor(r01(seed + 54, 1, 0) * 7), 5, BONE_LIT, seed + 55, { m: MAT.BONE, h: 7, back: BONE_DIM });
      goodsRow(play, x + 6, hx - 5, cy, seed + 51, { m: MAT.BONE, h: 7, kinds: o.goods === 'skulls' ? 'mixed' : (o.goods ?? 'mixed') });
      goodsRow(play, hx + hw + 5, x + w - 6, cy, seed + 56, { m: MAT.BONE, h: 7, kinds: o.goods === 'skulls' ? 'bowls' : (o.goods ?? 'mixed') });
    } else goodsRow(play, x + 6, x + w - 6, cy, seed + 51, { m: MAT.BONE, h: 7, kinds: o.goods ?? 'mixed' });
  }
  awning(play, x - over, x + w + over, topAt, seed + 61, { cloth, swags: o.swags ?? Math.max(1, Math.round(w / 90)), drop: o.drop ?? 14 });
}

/**
 * Goods along a board top at y (S3-preta #6/#7/#10 vocabulary). R4-fix (style-preta, blind-ab "a small kit of
 * stamps"): items come in GROUPS of 3 / 1 / 2 with a gap after each group, and each kind has variants (ash bowl,
 * empty bowl, stacked bowls; tall jar, squat pot, bottle; a rolled cloth, a small box, a candle stub), so no
 * shelf repeats one bowl at one spacing.
 */
export function goodsRow(b, x0, x1, y, seed, o = {}) {
  const m = o.m ?? MAT.BONE, h = o.h ?? 6, kinds = o.kinds ?? 'mixed', dim = !!o.dim;
  const TB = dim ? BONE_DIM : BONE_LIT, RU = (t) => at(R.rust, t - (dim ? 1 : 0)), ash = dim ? R.smoke[1] : R.smoke[3];
  const bowl = (x, v) => {
    for (let yy = 0; yy < 4; yy++) { const half = 4 - yy; for (let xx = -half; xx <= half; xx++) b.set(x + 5 + xx, y - 4 + yy, dim ? at(R.wood, 1 + (xx < -1 ? 1 : 0)) : RU(2 + (xx < -1 ? 1 : 0) - (yy === 3 ? 1 : 0)), m, h, 0); }
    if (v === 0) for (let xx = -3; xx <= 3; xx++) { const hh = 3 - Math.abs(xx); for (let yy = 0; yy < Math.max(1, hh); yy++) b.set(x + 5 + xx, y - 5 - yy, yy === Math.max(1, hh) - 1 && xx < 1 ? at(R.smoke, dim ? 2 : 4) : ash, m, h + 1, 0); }
    else if (v === 2) for (let yy = 0; yy < 3; yy++) { const half = 4 - yy; for (let xx = -half; xx <= half; xx++) b.set(x + 5 + xx, y - 7 + yy, dim ? at(R.wood, 1 + (xx < -1 ? 1 : 0)) : RU(2 + (xx < -1 ? 1 : 0) - (yy === 2 ? 1 : 0)), m, h + 1, 0); }
    return 10;
  };
  const jar = (x, v, k) => {
    if (v === 2) { for (let yy = 0; yy < 12; yy++) { const half = yy < 5 ? 0 : 1; for (let xx = -half; xx <= half + (yy >= 5 ? 1 : 0); xx++) b.set(x + 2 + xx, y - 12 + yy, yy === 0 ? R.soot[4] : at(R.smoke, (dim ? 0 : 1) + (xx <= 0 ? 1 : 0)), m, h + 1, 0); } return 6; }   // bottle
    const jh = v === 1 ? 7 : 9 + Math.floor(k * 4), fat = v === 1 ? 4.6 : 2.4;
    for (let yy = 0; yy < jh; yy++) { const u = yy / (jh - 1), half = yy < 2 ? 2 : Math.round(2 + fat * Math.sin(Math.PI * Math.min(1, u * 1.05))); for (let xx = -half; xx <= half; xx++) b.set(x + 6 + xx, y - jh + yy, RU(2 + (xx <= -half + 1 ? 1 : xx >= half ? -1 : 0)), m, h + 2 - Math.abs(xx) * 0.5, 0); }
    return v === 1 ? 14 : 11;
  };
  const misc = (x, v) => {
    if (v === 0) { for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 12; xx++) { if ((yy === 0 || yy === 4) && (xx === 0 || xx === 11)) continue; b.set(x + xx, y - 5 + yy, at(CLOTH_RUST, xx === 3 || xx === 8 ? 0 : yy === 0 ? 3 : yy > 2 ? 1 : 2), m, h + 1, 0); } return 13; }   // rolled cloth
    if (v === 1) { for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 9; xx++) b.set(x + xx, y - 7 + yy, yy === 0 ? R.wood[3] : xx === 0 || xx === 8 ? R.wood[1] : R.wood[2], m, h + 1, 0); return 10; }   // box
    for (let yy = 0; yy < 5; yy++) { b.set(x + 1, y - 5 + yy, TB.b, m, h, 0); b.set(x + 2, y - 5 + yy, TB.s, m, h, 0); } b.set(x + 1, y - 6, R.soot[1], m, h, 0); return 5;   // a dead candle stub
  };
  let x = x0, gi = Math.floor(r01(seed, x0, 5) * 3);
  while (x < x1 - 6) {
    const k = r01(seed, x, 7), kind = kinds === 'skulls' ? (k < 0.62 ? 0 : k < 0.82 ? 2 : 1) : kinds === 'bowls' ? (k < 0.5 ? 1 : k < 0.8 ? 2 : 3) : k < 0.3 ? 0 : k < 0.58 ? 1 : k < 0.84 ? 2 : 3;
    if (kind === 0) {
      const wv = Math.min(x1 - x, 18 + Math.floor(r01(seed, x, 8) * 22));
      if (wv < 12) break;
      const hr = r01(seed, x, 9), rr = (dim ? 4 : 5) + (hr > 0.6 ? 1 : 0);
      skullPile(b, x, x + wv, y, 7 + Math.floor(hr * 13), rr, TB, seed + x, { m, h, back: dim ? { ...BONE_DIM, l: R.bone[1] } : BONE_DIM });
      x += wv;
    } else {
      const n = [3, 1, 2][gi % 3];
      for (let c = 0; c < n && x < x1 - 8; c++) {
        const v = Math.floor(r01(seed, x, 12 + c) * 3);
        x += (kind === 1 ? bowl(x, v) : kind === 2 ? jar(x, v, r01(seed, x, 10)) : misc(x, v)) + (c < n - 1 ? 1 : 0);
      }
    }
    x += 8 + Math.floor(r01(seed, x, 11) * 12);                          // the gap after a group
    gi++;
  }
}

/**
 * A cloth awning hung along topAt(x): flat-stepped folds (LOCK flaw 7: no dithered cloth), a lit top
 * band, a shaded underside band and a tattered scalloped hem.
 */
export function awning(b, x0, x1, topAt, seed, o = {}) {
  const cloth = o.cloth ?? CLOTH_RUST, swags = o.swags ?? 1, drop = o.drop ?? 14, w = x1 - x0;
  // tears (S3-preta #5): V notches 3-5 px deep cut into the hem every 20-40 px, and one or two holes in the body
  const notch = (x) => { const cell = Math.floor((x - x0) / 28), cx = cell * 28 + 8 + Math.floor(r01(seed + 3, cell, 0) * 14), nw = 2 + Math.floor(r01(seed + 4, cell, 0) * 2), d = Math.abs(x - x0 - cx); return r01(seed + 5, cell, 0) > 0.25 && d <= nw ? Math.round((3 + Math.floor(r01(seed + 6, cell, 0) * 3)) * (1 - d / (nw + 1))) : 0; };
  const holeX = x0 + Math.round(w * (0.25 + 0.5 * r01(seed + 7, 0, 0)));
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / w, top = Math.round(topAt(x));
    const ph = (swags * u) % 1, sw = Math.sin(Math.PI * ph);            // one scallop per swag, tied at the ends
    const sc = Math.abs(Math.sin((x - x0) * 0.26));                      // small scallops along the hem (a valance)
    const len = Math.max(4, Math.round(7 + drop * (0.4 + 0.6 * sw) + 2 * sc) - notch(x));
    // flat-stepped cloth (LOCK flaw 7): a lit top band, the body, a shaded hem; fold lines only at the ties.
    // No lighter "belly" block: under the lanterns it snapped to a rectangular dither patch (R4 critic)
    const fold = ph < 0.05 || ph > 0.96;
    for (let y = 0; y < len; y++) {
      if (Math.abs(x - holeX) < 3 - Math.abs(y - 9) * 0.8 && len > 14) continue;                      // a small tear in the body
      let t = y < 1 ? 3 : y < 4 ? 2 : y >= len - 3 ? 0 : 1;
      if (fold && y >= 1) t = Math.max(0, t - 1);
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
    if (floorish) courseStone(play, x0, y0, x0 + T16, y0 + T16, seed, top * T16, !solid(tx - 1, ty), !solid(tx + 1, ty));
    else sootStone(play, x0, y0, x0 + T16, y0 + T16, () => true, seed, { base: 2, bw: 30, bh: 14, depth: (x, y) => clampi(((bot + 1) * T16 - y - 10) * 10, 0, 400) / 400 });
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

/**
 * Masonry under a floor top, on pier and retaining-wall faces (R4-fix: style-preta "60 px dead black band",
 * "flat black slabs", "dither patches inside single stones"; blind-ab "letterbox"). The old soot mass crushed to
 * ink 14 px under every floor. This one stays readable all the way down: big dressed courses on incense_smoke
 * 1 with a small self-light (the cool bounce off the haze; the hub's water uses the same device), calibrated so a
 * face in full shade lands near smoke 0 (#1a2326, luma 32) and under a lantern pool near smoke 1 (#2b3a3d): the two
 * values the R4 critic asked for, instead of ink or of single stones snapping to rectangular dither patches. Joints fall to ink, a chipped top edge per
 * stone and a string course every 48 px break the faces, weep holes with a stain every ~48 px, and a 1 px smoke
 * rim on any side that faces the haze. Lantern pools warm it from above.
 */
export function courseStone(b, x0, y0, x1, y1, seed, topY, rimL = false, rimR = false) {
  const BH = 14, BW = 34, E = 28, m = MAT.STONE;
  for (let y = y0; y < y1; y++) {
    const d = y - topY, row = Math.floor(d / BH), ly = ((d % BH) + BH) % BH, off = Math.floor(r01(seed + 1, row, 3) * BW);
    for (let x = x0; x < x1; x++) {
      const bx = Math.floor((x + off) / BW), lx = (x + off) - bx * BW, id = r01(seed + 2, bx, row);
      const joint = lx === 0 || ly === 0, band = d % 48 === 46 || d % 48 === 47;
      let c = R.smoke[1], e = E, hh = 4;
      if (b.h - y <= 24) { c = joint ? R.soot[0] : R.soot[1]; e = 0; hh = joint ? 2 : 3; }                 // the last courses of the room fall to ink (the foreground sill stands on them)
      else if (band) { c = d % 48 === 46 ? R.smoke[2] : R.soot[1]; hh = d % 48 === 46 ? 6 : 3; }            // string course: lit lip, shadow under it
      else if (joint) { c = R.soot[1]; e = 0; hh = 2; }
      else if (ly === 1 && id > 0.35 && lx > 2 + Math.floor(id * 9) && lx < BW - 3 - Math.floor(id * 6)) c = R.smoke[2];   // chipped lit top edge (never the whole stone)
      else if (id < 0.12) { c = R.soot[2]; e = 0; }                                                          // a few darker, warmer stones
      else {
        // R5 (style-preta: 'filled' 63-76% against 89-92%): a hairline crack in about half the stones and a pock or
        // two, one step darker, so a dressed face carries detail at the 8 px scale without any dither
        const k2 = r01(seed + 5, bx, row), k3 = r01(seed + 6, bx, row);
        const cx0 = 4 + Math.floor(k2 * (BW - 14)), cy0 = 3 + Math.floor(k3 * (BH - 7)), len = 4 + Math.floor(k3 * 6), sl = k2 > 0.5 ? 0.5 : -0.5;
        if (k2 > 0.3 && lx >= cx0 && lx < cx0 + len && ly === cy0 + Math.round((lx - cx0) * sl)) { c = R.soot[1]; e = 0; hh = 3; }
        else if (k3 > 0.55 && lx === Math.floor(k3 * 97) % (BW - 6) + 3 && ly === 2 + Math.floor(k2 * 9)) { c = R.smoke[0]; e = 0; hh = 3; }
      }
      // weep hole: a 3 x 5 slot with a short stain under it
      const wx = ((x % 48) + 48) % 48, wy = ((d % 48) + 48) % 48, wk = r01(seed + 3, Math.floor(x / 48), Math.floor(d / 48));
      if (wk > 0.66 && d > 16) {
        const hx = 6 + Math.floor(wk * 34);
        const hy = 16 + Math.floor(wk * 97) % 3 * BH;                                               // on one of three courses, never a ruled row
        if (wx >= hx && wx < hx + 3 && wy >= hy && wy < hy + 5) { c = R.soot[0]; e = 0; hh = 1; }
        else if (wx === hx + 1 && wy >= hy + 5 && wy < hy + 8 + Math.floor(wk * 10)) { c = R.soot[1]; e = 0; }
      }
      b.set(x, y, c, m, hh, e);
    }
  }
  for (let y = y0; y < y1; y++) {
    // the grate key falls down-left: the right flank is the lit one
    if (rimR) { b.set(x1 - 1, y, R.smoke[2], m, 5, E + 20); b.set(x1 - 2, y, R.smoke[1], m, 5, E + 20); }
    if (rimL) b.set(x0, y, R.soot[1], m, 3, 0);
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
    // (R4-fix) the stone under the beam is courseStone's: cool readable courses instead of two warm ones that dithered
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
  // The opening is painted at its FINAL value on the incense_smoke ramp with an unlit material, on the PLAY plane
  // (R4-fix, style-preta blocker). As a back-plane emitter at 210 it left the light pass far above 1 and snapped to
  // #ffffff and to the hero's #7ff6ff (LOCK 3.2, 3.5); unlit on the back plane the composite still added the shaft
  // on top (back-plane pixels are "air") and it snapped to the hero's mask bone. Play-plane pixels take no shaft, so
  // the opening tops out at smoke 4 (#9fb3ab) exactly; the shaft and its landing patch carry the brightness.
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const n = fbm(seed >>> 0, x + xx, y + yy * 2, 13, 2);
    const c = yy >= h - 3 ? R.smoke[2] : n > 0.5 ? R.smoke[4] : R.smoke[3];
    play.set(x + xx, y + yy, c, UNLIT_FAR, 0, 0, 0, 0);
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
 * A dry tiered fountain drawn strictly side-on (LOCK 5.1), 80-96 px tall (R4-fix, style-preta: the old one was a
 * 45-60 px stair pile with no basins; S1-preta-miragefountain shows tiered basins about twice the hero). A stepped
 * plinth, then three basins of falling width, each a curved bowl under an OVERHANGING lip with a 1-2 px lit rim,
 * carried on waisted stems; cracks, a broken lip and ash heaped in the basins. Neutral soot / lamplit stone, so the
 * grate key cools it and the lanterns warm it. BACK plane (actors pass in front).
 * @param {{ w?: number, h?: number }} [o] w: plinth width, h: total height
 */
export function fountain(b, cx, floorY, seed, o = {}) {
  const w = o.w ?? 100, H = o.h ?? 88, S = [R.soot[2], R.soot[3], R.soot[4], R.lamplit[0], R.lamplit[1]], r = Math.round, hw = w / 2;
  const px = (x, y, t, hh = 4) => b.set(x, y, S[clampi(t, 0, 4)], MAT.BACKWALL, hh, 0);
  const block = (x0, x1, y0, y1) => {                                      // a dressed slab: lit top edge, lit left, shaded right and foot
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const u = (x - x0) / Math.max(1, x1 - x0 - 1);
      let t = y === y0 ? 4 : 2 + (u < 0.18 ? 1 : u > 0.82 ? -1 : 0) - (y >= y1 - 2 ? 1 : 0);
      if (y !== y0 && fbm(seed >>> 0, x, y, 30, 2) > 0.68) t--;
      px(x, y, t, y === y0 ? 5 : 4);
    }
  };
  // basin: a lip (widest, 3 px: lit rim, body, shadow) over a bowl that curves in to the stem
  const basin = (hwB, yLip, depth, brokenAt) => {
    for (let x = r(cx - hwB); x <= r(cx + hwB); x++) {
      if (brokenAt !== undefined && Math.abs(x - brokenAt) < 4 - Math.abs(((x + 64) % 3) - 1)) continue;   // a bite out of the lip
      const u = (x - (cx - hwB)) / (2 * hwB);
      px(x, yLip, 4, 7); px(x, yLip + 1, u < 0.2 ? 4 : u > 0.85 ? 2 : 3, 7); px(x, yLip + 2, 1, 5);
    }
    for (let k = 0; k < depth; k++) {
      const t = (k + 1) / depth, half = (hwB - 3) * Math.sqrt(Math.max(0, 1 - t * t * 0.92));
      for (let x = r(cx - half); x <= r(cx + half); x++) { const u = (x - (cx - half)) / Math.max(1, 2 * half); px(x, yLip + 3 + k, k === 0 ? 1 : u < 0.2 ? 3 : u > 0.75 ? 1 : 2, 5 - t * 2); }
    }
    return yLip + 3 + depth;
  };
  const stem = (hwS, y0, y1) => { for (let y = y0; y < y1; y++) { const t = (y - y0) / Math.max(1, y1 - y0 - 1), half = hwS * (0.72 + 0.28 * Math.abs(2 * t - 1)); for (let x = r(cx - half); x <= r(cx + half); x++) px(x, y, x < cx - half * 0.3 ? 3 : x > cx + half * 0.4 ? 1 : 2, 5); } };
  // ash on iron 2 at most: iron 3 under the grate's landing patch snapped to #ffffff (tools/checks/envframe.mjs)
  const ashIn = (hwB, yLip, k) => { for (let i = -r(hwB * 0.55); i <= r(hwB * 0.55); i++) { const hh = r(k * Math.max(0, 1 - Math.abs(i) / (hwB * 0.6)) ** 0.7 + r01(seed + 9, i, yLip) * 0.8); for (let j = 1; j <= hh; j++) b.set(cx + i + r(hwB * 0.12), yLip - j, j === hh ? R.iron[2] : R.iron[1], MAT.BACKWALL, 5, 0); } };
  // plinth: two steps and a carved drum
  block(r(cx - hw), r(cx + hw), floorY - 7, floorY);
  block(r(cx - hw * 0.84), r(cx + hw * 0.84), floorY - 18, floorY - 7);
  for (let k = 0; k < 5; k++) {                                              // carved lozenges on the drum (large, sparse)
    const lx = r(cx - hw * 0.62 + k * (hw * 1.24 / 4));
    for (let d = -3; d <= 3; d++) for (let e = -(3 - Math.abs(d)); e <= 3 - Math.abs(d); e++) if (Math.abs(d) + Math.abs(e) === 3) px(lx + d, floorY - 12 + e, 1, 3);
  }
  const y3 = floorY - H;                                                    // top of the finial
  const yA = floorY - Math.round(H * 0.5), yB = floorY - Math.round(H * 0.74), yC = floorY - Math.round(H * 0.92);
  stem(hw * 0.17, yA + 3 + 9, floorY - 18);
  basin(hw * 0.74, yA, 9, r01(seed, 2, 2) > 0.4 ? r(cx + hw * (0.3 + 0.3 * r01(seed, 3, 3))) : undefined);
  stem(hw * 0.11, yB + 3 + 6, yA);
  basin(hw * 0.46, yB, 6);
  stem(hw * 0.07, yC + 3 + 4, yB);
  basin(hw * 0.24, yC, 4);
  for (let y = y3; y < yC; y++) { const half = y < y3 + 2 ? 0 : y < y3 + 5 ? 2 : 1; for (let x = -half; x <= half; x++) px(cx + x, y, x < 0 ? 4 : 2, 6); }
  ashIn(hw * 0.74, yA, 5); ashIn(hw * 0.46, yB, 3);
  // cracks: one long one down the drum and plinth, a short one on the big basin
  let kx = r(cx - hw * 0.3 + hw * 0.5 * r01(seed, 4, 4));
  for (let y = floorY - 18; y < floorY; y++) { px(kx, y, 0, 2); if ((y & 3) === 1) kx += r01(seed, 5, y) > 0.5 ? 1 : -1; }
  kx = r(cx - hw * 0.4);
  for (let y = yA + 3; y < yA + 9; y++) { px(kx, y, 0, 2); if (y & 1) kx++; }
  // dry stains under the lips where the water once ran
  for (const sx of [r(cx - hw * 0.6), r(cx + hw * 0.52), r(cx - hw * 0.36)]) for (let k = 0; k < 5 + (sx & 3); k++) if (b.covered(sx, yA + 3 + k)) px(sx, yA + 3 + k, 0, 3);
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

/**
 * A mirage-pool strip on a floor line: 1 px dashes of pearl and incense_smoke 4 broken by ripple gaps (FRONT plane).
 * R4-fix: it was painted on mirage_silver (blue-violet); the critic asked for a shimmer that cannot read as the hero's
 * cyan: pearl #fff6e0 cores (the pickup pearl, a lit non-white) on smoke dashes, a second broken row under the crest.
 */
export function mirage(b, x0, x1, floorY, seed) {
  const pearl = 0xfff6e0;
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / (x1 - x0), env = Math.sin(Math.PI * u);
    const n = fbm(seed >>> 0, x, 0, 14, 2);
    if (n > 0.3 + 0.25 * (1 - env)) b.set(x, floorY - 1, n > 0.64 && env > 0.4 ? pearl : n > 0.5 ? R.smoke[4] : R.smoke[3], UNLIT_FAR, 1, 0, 0, 0);
    if (env > 0.5 && fbm(seed + 1 >>> 0, x, 3, 9, 1) > 0.62) b.set(x, floorY - 2, R.smoke[3], UNLIT_FAR, 1, 0, 0, 0);
    if (env > 0.3 && fbm(seed + 2 >>> 0, x, 7, 11, 1) > 0.66) b.set(x, floorY + 1, R.smoke[2], UNLIT_FAR, 1, 0, 0, 0);
  }
}

/**
 * A plank platform hung from the roof on two ropes (R4-fix, blind-ab "no traversal visible"): the one-way plank
 * itself is paintTerrain's; this adds the ropes up to `top`, their knots under the deck and a rag on one of them.
 */
export function hangPlatform(L, x, y, w, seed, o = {}) {
  const top = o.top ?? 10;
  for (const rx of [x + 4, x + w - 5]) {
    for (let yy = top; yy < y + 9; yy++) L.back.set(rx, yy, (yy & 7) === 7 ? R.soot[2] : R.soot[4], MAT.ROPE, 3, 0);
    for (let k = -1; k <= 1; k++) { L.play.set(rx + k, y + 5, R.soot[4], MAT.ROPE, 6, 0); L.play.set(rx + k, y + 6, R.soot[2], MAT.ROPE, 6, 0); }
  }
  const rg = x + w - 5, ry = Math.round(top + (y - top) * 0.45);
  for (let k = 0; k < 9; k++) for (let d = 1; d <= (k < 6 ? 3 : 2) - (k % 4 === 3 ? 1 : 0); d++) L.back.set(rg + d, ry + k, at(CLOTH_RUST, d === 1 ? 2 : 1), MAT.ROPE, 3, 0);
  void seed;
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
 * An offering table collapsed to ash (S3-preta #7): the top has dropped at one end onto a broken leg, the food is a
 * grey ash heap that has slid to the low side, one bowl lies upturned on the boards. PLAY plane, non-colliding.
 */
export function ashTable(b, x, floorY, seed, o = {}) {
  const w = o.w ?? 28, dir = r01(seed, 1, 1) > 0.5 ? 1 : -1, hiX = dir > 0 ? x : x + w, loX = dir > 0 ? x + w : x;
  for (let i = 0; i <= w; i++) {
    const xx = x + i, u = Math.abs(xx - hiX) / w, yy = floorY - 12 + Math.round(u * 9);
    b.set(xx, yy, R.bone[2], MAT.WOOD, 7, 0); b.set(xx, yy + 1, R.wood[2], MAT.WOOD, 7, 0); b.set(xx, yy + 2, R.soot[2], MAT.WOOD, 6, 0);
  }
  for (let yy = floorY - 9; yy < floorY; yy++) { b.set(hiX + dir * 2, yy, R.wood[2], MAT.WOOD, 6, 0); b.set(hiX + dir * 3, yy, R.wood[1], MAT.WOOD, 6, 0); }   // the standing leg
  for (let i = 0; i < 9; i++) { b.set(loX + dir * (2 + i), floorY - 1 - (i < 2 ? 1 : 0), R.wood[2], MAT.WOOD, 5, 0); b.set(loX + dir * (2 + i), floorY - 2 - (i < 2 ? 1 : 0), i % 4 === 3 ? R.wood[1] : R.wood[3], MAT.WOOD, 5, 0); }   // the broken leg, lying
  // the ash heap on the low side
  const ax = loX - dir * 8;
  for (let i = -8; i <= 8; i++) { const hh = Math.round(6 * Math.max(0, 1 - Math.abs(i) / 8.5) ** 0.8 + r01(seed + 3, i, 0)); for (let k = 0; k < hh; k++) b.set(ax + i, floorY - 1 - k, k === hh - 1 || i < -2 ? R.iron[2] : R.iron[1], MAT.EARTH, 3 + k, 0); }
  // an upturned bowl
  const bx = hiX + dir * 12;
  for (let yy = 0; yy < 4; yy++) { const half = 1 + yy; for (let xx = -half; xx <= half; xx++) b.set(bx + xx, floorY - 4 + yy, at(R.rust, 2 + (xx < 0 ? 1 : 0) - (yy === 0 ? 0 : xx > half - 2 ? 1 : 0)), MAT.EARTH, 5, 0); }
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
  const body = (xx) => { let d = 7; for (const m of masses) { const u = (xx - m.x) / m.w; d += m.d * Math.exp(-u * u * 2.2); } return d + 5 * fbm(seed + 9 >>> 0, xx, 0, 40, 2); };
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
  // top: a few LONG teeth (30-50 px) so the top frame is irregular like S2-preta #8 and the master (R4-fix);
  // they stay above y ~60, clear of every play lane (the highest one-way is at world y 128)
  for (let i = 0, tx = 70 + Math.floor(r01(seed + 21, 0, 0) * 60); tx < w; i++, tx += 130 + Math.floor(r01(seed + 22, i, 0) * 90)) {
    if (quiet(tx)) continue;
    const len = 30 + Math.floor(r01(seed + 23, i, 0) * 21), rw = 9 + Math.floor(r01(seed + 24, i, 0) * 7), bend = (r01(seed + 25, i, 0) - 0.5) * 7, y0 = Math.floor(body(tx)) - 2;
    for (let y = 0; y < len; y++) {
      const t = y / len, half = (rw / 2) * Math.pow(1 - t, 0.85) + (y < 4 ? (4 - y) * 1.5 : 0), cx = tx + bend * t * t;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half - 0.5); x++) put(x, y0 + y);
    }
    if (r01(seed + 26, i, 0) > 0.5) { const rl = 10 + Math.floor(r01(seed + 27, i, 0) * 16), rx = Math.round(tx + bend); for (let y = 0; y < rl; y++) put(rx, y0 + len + y); put(rx - 1, y0 + len + rl); put(rx + 1, y0 + len + rl); put(rx, y0 + len + rl + 1); }
  }
  // bottom: a LOW uneven sill (R4-fix: the band was ~60 px of ink with black pots on it; LOCK 5.3) ...
  const sill = (xx) => 9 + Math.round(4 * fbm(seed + 6 >>> 0, xx, 0, 46, 2)) + (fbm(seed + 16 >>> 0, xx, 0, 9, 1) > 0.66 ? 2 : 0);
  for (let xx = 0; xx < w; xx++) { const l = sill(xx); for (let y = h - l; y < h; y++) put(xx, y); }
  // ... and a varied line of things standing on it: tall jars, squat round pots, broken pots with a shard,
  // bowl stacks, a leaning post. Shapes differ so the line never reads as a row of stamps (blind-ab)
  const KINDS = ['jar', 'round', 'broken', 'round', 'bowls', 'jar', 'post', 'round'];
  for (const p of o.pots ?? []) {
    const s = p.s ?? 1, kind = p.kind ?? KINDS[Math.floor(r01(seed + 5, p.x, 1) * KINDS.length)], by = h - 8;
    if (kind === 'jar') {
      const ph = Math.round((22 + r01(seed + 5, p.x, 0) * 9) * s), pw = Math.round(ph * 0.5);
      for (let yy = 0; yy < ph; yy++) {
        const u = yy / ph, half = u < 0.08 ? pw * 0.44 : u < 0.2 ? pw * 0.28 : pw * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, (u - 0.2) * 1.1)) ** 0.8);
        for (let xx = -Math.round(half); xx <= Math.round(half); xx++) put(p.x + xx, by - ph + yy);
      }
      if (p.lid) for (let xx = -2; xx <= 2; xx++) { put(p.x + xx, by - ph - 1); if (Math.abs(xx) < 2) put(p.x + xx, by - ph - 2); }
    } else if (kind === 'round' || kind === 'broken') {
      const r = Math.round((8 + r01(seed + 5, p.x, 2) * 4) * s), cy = by - r;
      for (let yy = -r; yy <= r; yy++) for (let xx = -r - 1; xx <= r + 1; xx++) {
        if ((xx / (r + 1.2)) ** 2 + (yy / r) ** 2 > 1) continue;
        if (kind === 'broken' && yy < -r * 0.15 + Math.abs(((xx + r) % 7) - 3) * 1.6 - 2) continue;       // jagged break line
        put(p.x + xx, cy + yy);
      }
      if (kind === 'round') { const nw = Math.max(2, Math.round(r * 0.42)); for (let k = 1; k <= 3; k++) for (let xx = -nw - (k === 3 ? 1 : 0); xx <= nw + (k === 3 ? 1 : 0); xx++) put(p.x + xx, cy - r - k + 1); if (p.lid) { put(p.x, cy - r - 4); put(p.x - 1, cy - r - 3); put(p.x + 1, cy - r - 3); } }
      else for (let k = 0; k < 5; k++) for (let xx = 0; xx <= 6 - k; xx++) put(p.x + r + 5 + xx + (k >> 1), by - k);   // the shard lying beside it
    } else if (kind === 'heap') {
      // a rubble mound of skulls: a broad low mass with round bumps along its crest (frame corners)
      const hwd = Math.round(46 * s), hh = Math.round(20 * s);
      for (let xx = -hwd; xx <= hwd; xx++) { const t = xx / hwd, top = hh * Math.pow(Math.max(0, 1 - t * t), 0.7) + 3 * fbm(seed + 31 >>> 0, p.x + xx, 0, 9, 1); for (let yy = 0; yy < top; yy++) put(p.x + xx, by + 3 - yy); }
      for (let k = -3; k <= 3; k++) { const bx = p.x + Math.round(k * hwd * 0.27 + (r01(seed + 32, p.x, k) - 0.5) * 6), t = (bx - p.x) / hwd, cy = by + 3 - Math.round(hh * Math.pow(Math.max(0, 1 - t * t), 0.7)) - 1, rr = 4 + Math.floor(r01(seed + 33, p.x, k) * 3); for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr + 1) put(bx + xx, cy + yy); }
    } else if (kind === 'bowls') {
      for (let k = 0; k < 3; k++) { const bw = Math.round((9 - k * 2) * s), y1 = by - k * 4; for (let yy = 0; yy < 4; yy++) for (let xx = -bw + (3 - yy); xx <= bw - (3 - yy); xx++) put(p.x + xx + (k === 2 ? 1 : 0), y1 - 3 + (3 - yy) - 0); }
    } else {
      // a leaning post with a peg and a rag: the one tall thing in the line
      const ph = Math.round((44 + r01(seed + 5, p.x, 3) * 16) * s), lean = (r01(seed + 5, p.x, 4) > 0.5 ? 1 : -1) * (5 + Math.floor(r01(seed + 5, p.x, 5) * 4));
      for (let yy = 0; yy < ph; yy++) { const cx = p.x + Math.round(lean * (1 - yy / ph)); for (let xx = -1; xx <= 2; xx++) put(cx + xx, by - ph + yy); }
      const px0 = p.x + lean, py0 = by - ph + 7; for (let xx = -4; xx <= 5; xx++) put(px0 + xx, py0); put(px0 - 4, py0 + 1);
      for (let k = 0; k < 9; k++) { put(px0 + 5, py0 + 1 + k); if (k > 1 && k < 7) put(px0 + 6, py0 + 1 + k); if (k > 3 && k < 6) put(px0 + 7, py0 + 1 + k); }
    }
  }
  // R5 sides: ragged rock columns standing at a layer edge (vertical rooms frame their height, not only the floor)
  for (const sd of o.sides ?? []) {
    for (let yy = Math.max(0, sd.y0); yy < Math.min(h, sd.y1); yy++) {
      const wd = sd.w * (0.55 + 0.45 * fbm(seed + 41 >>> 0, sd.x, yy, 60, 2)) + (fbm(seed + 42 >>> 0, sd.x, yy, 11, 1) > 0.7 ? 3 : 0);
      for (let k = 0; k < wd; k++) put(sd.left ? sd.x + k : sd.x - k, yy);
    }
  }
  // ropes: a sagging line between posts with knots and a few hanging ends
  for (const rp of o.ropes ?? []) {
    for (let i = 0; i + 1 < rp.length; i++) {
      const [ax, ay] = rp[i], [bx, by] = rp[i + 1], n = Math.abs(bx - ax), sag = Math.min(22, n * 0.1);
      for (let k = 0; k <= n; k++) {
        const u = k / n, xx = Math.round(ax + (bx - ax) * u), yy = Math.round(ay + (by - ay) * u + sag * 4 * u * (1 - u));
        put(xx, yy); put(xx, yy + 1);
        // charms: a tassel, a bone, a tag in turn (3-4 per span), so the rope carries the master's hanging matter
        if (k % 31 === 15) {
          const kind = Math.floor(k / 31) % 3;
          put(xx, yy + 2); put(xx + 1, yy + 2);
          if (kind === 0) { for (let dd = 0; dd < 4; dd++) put(xx, yy + 3 + dd); for (let dd = 0; dd < 4; dd++) for (let e2 = -1; e2 <= 1; e2++) put(xx + e2, yy + 7 + dd); put(xx - 1, yy + 11); put(xx + 1, yy + 12); }
          else if (kind === 1) { for (let dd = 0; dd < 3; dd++) put(xx, yy + 3 + dd); for (let dd = 0; dd < 7; dd++) { put(xx, yy + 6 + dd); if (dd === 0 || dd === 6) { put(xx - 1, yy + 6 + dd); put(xx + 1, yy + 6 + dd); } } }
          else { for (let dd = 0; dd < 2; dd++) put(xx, yy + 3 + dd); for (let dd = 0; dd < 6; dd++) for (let e2 = 0; e2 <= 4 - Math.max(0, dd - 2); e2++) put(xx - 2 + e2 + (dd > 2 ? (dd - 2) >> 1 : 0), yy + 5 + dd); }
        }
      }
    }
    for (const [px, py] of rp) { for (let yy = py - 5; yy < h; yy++) for (let xx = -1; xx <= 2; xx++) put(px + xx, yy); for (let xx = -3; xx <= 4; xx++) put(px + xx, py - 2); }
  }
}
