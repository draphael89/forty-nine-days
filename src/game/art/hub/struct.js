// Ford of Lamps structure painters (parallax 1 planes + the foreground frame), world px:
//   paintBack   the Lamp Cloister (timber frame, 48 lamp niches, gallery wall, broken tiled roof), the
//               Shore ruin with its broken arch, court column stumps and the flag mast, the Descent Gate
//               wall (waterfall slot, the 49th niche, the forge mouth). NOT a wall behind everything:
//               the court and the Shore are open to the far planes (lead note 2).
//   paintPlay   quay walkway (edge-on flagstones, LOCK 5.1), flooded Shore floor, mirror water
//               (MAT.WATER), the left ruin, the gate lintel, wooden one-way decks
//   paintFront  ankle-deep water film on the Shore, lichen lips and drips, the gallery balustrade
//   paintFg     near-black framing at parallax 1.3: bollards and rope, a leaning pillar, hanging eaves
// Materials are calm value masses on ONE ramp with clustered variation (lead note 1); joints are
// hints, not a grid. No outlines (LOCK 2.2). DOM-free, seeded by world position. Owner: HUB (R4).

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { fbm, rand01, hash2, hash3 } from '../../../engine/core/rng.js';
import { VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { R, G, at, patch, box, catenary } from './kit.js';

const S = R.stone, WD = R.wood;

/** Niche grid of the Lamp Cloister: 4 bays x 3 columns; rows 0-2 on the lower wall, row 3 on the gallery. */
export const NICHE = Object.freeze({ w: 20, h: 24, bays: 4, bayW: 96, post: 8, rows: [444, 410, 376, 318] });
/** @returns {{ id: number, x: number, y: number, row: number, lit: boolean }[]} x, y = niche top-left (world px) */
export function nicheList(seed) {
  const out = [];
  // the seven lamps that burn at the start (DESIGN_LOCK hub.lamps_lit_at_start): fixed, spread over the wall
  const LIT = new Set([2, 7, 13, 22, 30, 40]);          // six on the cloister wall + the gate niche = 7
  for (let row = 0; row < 4; row++) for (let bay = 0; bay < NICHE.bays; bay++) for (let c = 0; c < 3; c++) {
    const id = row * 12 + bay * 3 + c;
    out.push({ id, row, x: G.CLO_X0 + bay * NICHE.bayW + NICHE.post + 6 + c * 28, y: NICHE.rows[row], lit: LIT.has(id) });
  }
  out.push({ id: 48, row: 4, x: G.GATE_X0 + 22, y: 372, lit: true });            // the 49th niche, on the Descent Gate
  void seed;
  return out;
}

/**
 * Calm dressed stone: one base tone, large soft patches one step down, rare single blocks one step
 * up, joints only as broken hints. `lit` raises the top lip. Height 3 (joints 1.5).
 */
function stone(buf, x0, y0, w, h, seed, o = {}) {
  const base = o.base ?? 2, mat = o.mat ?? MAT.STONE, bw = o.bw ?? 26, bh = o.bh ?? 12, hgt = o.h ?? 3, max = o.max ?? 3;
  for (let y = y0; y < y0 + h; y++) {
    const course = Math.floor(y / bh), ly = y - course * bh, shift = (hash2(seed, course) % bw);
    for (let x = x0; x < x0 + w; x++) {
      if (o.mask && !o.mask(x, y)) continue;
      const bx = Math.floor((x + shift) / bw), lxx = (x + shift) - bx * bw;
      const id = hash3(seed, bx, course);
      let t = base + patch(seed ^ 0x51, x, y, 46, 0.7, 0.4) * 1;
      if (t > base) t = base;                                                     // patches only darken: calm, never sparkly
      if ((id & 15) === 0) t += 1; else if ((id & 15) === 1) t -= 1;              // rare whole blocks
      const jointV = lxx === 0 && ((id >> 4) & 3) !== 0, jointH = ly === 0 && ((hash3(seed ^ 9, bx, course) >> 3) & 3) !== 0;
      let hh = hgt;
      if (jointV || jointH) { t -= 1; hh = hgt - 1.5; }
      else if ((ly === 1 || lxx === 1) && ((id >> 7) & 7) === 0) t += 1;          // a few chamfers catch the light
      buf.set(x, y, at(o.ramp ?? S, Math.max(o.min ?? 0, Math.min(max, t))), mat, hh, 0);
    }
  }
}

/** A plank / beam run: grain is long clusters along the growth axis; lit top edge, dark underside. */
function timber(buf, x0, y0, w, h, seed, o = {}) {
  const mat = o.mat ?? MAT.BACKWALL, vertical = o.vertical ?? h > w, base = o.base ?? 1;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const a = vertical ? y : x, c = vertical ? x - x0 : y - y0, n = vertical ? w : h;
    let t = base;
    if (fbm(seed, vertical ? x * 5 : a, vertical ? a : y * 5, 14, 2) > 0.62) t -= 1;   // grain streaks
    if (c === 0) t = base + 1; else if (c === n - 1) t = base - 1;                      // lit edge / shadow edge
    if (o.ends && (a - (vertical ? y0 : x0)) % o.ends === 0) t = base - 1;              // butt joints
    // back-plane timber sits on the lamplit ramp: under the niche lamps it stays on one ramp instead of
    // dithering between wood, maroon and lamp orange (LOCK flaw 7)
    buf.set(x, y, at(o.ramp ?? R.warm, t), mat, (o.h ?? 4) + (c === 0 ? 1 : 0), 0);
  }
}

/** One lamp niche (20 x 24): arched recess in a dressed frame, sill, brass butter lamp; lit ones glow. */
function niche(buf, x, y, lit, seed, mat = MAT.BACKWALL) {
  const w = NICHE.w, h = NICHE.h, cx = x + w / 2;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const dx = xx + 0.5 - w / 2, top = yy < 9 ? Math.hypot(dx, (9 - yy) * 1.05) : Math.abs(dx);   // round arch, r 10
    if (top > 10 || yy >= h) continue;
    const frame = top > 7.2 || yy >= h - 3;
    let c, hh;
    if (frame) {                                       // dressed frame + sill: one step up from the wall, lip on the sill
      const sill = yy >= h - 3;
      c = sill ? (yy === h - 3 ? S[3] : S[2]) : (dx < 0 && yy < 12 ? S[3] : S[2]);
      if (!sill && top > 9.2) c = S[1];
      hh = sill ? 5 : 4;
    } else {                                           // recess: dark, warmed toward the flame when lit
      const d = Math.hypot(dx, yy - (h - 8));
      c = lit ? (d < 4.5 ? R.warm[3] : d < 7.5 ? R.warm[2] : d < 11 ? R.warm[1] : R.warm[0]) : (yy < 6 || Math.abs(dx) > 5 ? S[0] : S[1]);
      hh = 0.5;
    }
    buf.set(x + xx, y + yy, c, mat, hh, !frame && lit ? (Math.hypot(dx, yy - (h - 8)) < 6 ? 46 : 18) : 0);
  }
  lamp(buf, Math.round(cx), y + h - 3, lit, seed);
}

/** Brass butter lamp, 7 x 6, base centred on (cx, baseY - 1). The flame's two pixels are baked; the runtime flickers them. */
export function lamp(buf, cx, baseY, lit, seed, mat = MAT.FIXTURE) {
  const br = lit ? [R.lamp[1], R.lamp[2], R.lamp[3]] : [R.iron[0], R.iron[1], R.iron[2]];
  for (let k = -2; k <= 2; k++) buf.set(cx + k, baseY - 1, br[0], mat, 6, 0);                    // foot
  buf.set(cx, baseY - 2, br[1], mat, 6, 0);                                                       // stem
  for (let k = -3; k <= 3; k++) buf.set(cx + k, baseY - 3, Math.abs(k) === 3 ? br[0] : br[1], mat, 7, 0);   // bowl
  for (let k = -3; k <= 3; k++) buf.set(cx + k, baseY - 4, k < 0 ? br[2] : br[1], mat, 7, lit ? 30 : 0);    // rim catches light
  if (lit) { buf.set(cx, baseY - 5, R.lamp[3], MAT.FLAME, 8, 235, 0, 0); buf.set(cx, baseY - 6, R.lamp[4], MAT.FLAME, 8, 255, 0, 0); }
  void seed;
}

// ---------------------------------------------------------------------------------------------- BACK
export function paintBack(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.BACKWALL), M = MAT.BACKWALL;
  // ---- Shore ruin: a broken wall stepping down to the right, pierced by a tall arch onto the sky ----
  const ruinTop = (x) => 336 + Math.floor(x / 18) * 9 + Math.round((fbm(seed + 1, Math.floor(x / 6) * 6, 0, 20, 2) - 0.5) * 16);
  stone(b, 0, 300, 176, 196, seed + 2, { mat: M, base: 2, max: 3, min: 1, mask: (x, y) => {
    if (y < ruinTop(x) || y >= G.WATER_Y) return false;
    const ax = x - 96, ay = y - 420;                                         // arch opening: 44 wide, springs at y 420
    if (Math.abs(ax) < 22 && (ay > 0 ? true : Math.hypot(ax, ay * 0.8) < 22)) return y > 478;
    return true;
  } });
  for (let x = 70; x < 123; x++) for (let y = 380; y < 480; y++) {                // arch voussoir ring: one step up
    const ax = x - 96, ay = y - 420, d = ay > 0 ? Math.abs(ax) : Math.hypot(ax, ay * 0.8);
    if (d >= 22 && d < 25.5 && b.covered(x, y)) b.set(x, y, ((Math.atan2(ay, ax) * 6) | 0) % 2 && ay <= 0 ? S[1] : S[2], M, 4, 0);
  }
  // ---- Lamp Cloister ----
  const X0 = G.CLO_X0, X1 = G.CLO_X1, deck = G.DECK, roofY = G.ROOF;
  stone(b, X0, deck + 8, X1 - X0, G.FLOOR - deck - 8, seed + 3, { mat: M, base: 3, max: 3, min: 1, bw: 30, bh: 13 });   // lower niche wall
  stone(b, X0, roofY + 10, X1 - X0, deck - roofY - 10, seed + 4, { mat: M, base: 2, max: 3, min: 1, bw: 30, bh: 13 });  // gallery wall (dimmer)
  // plinth course under the wall and the roof break (right bay collapsed: jagged, beams bare)
  stone(b, X0 - 4, G.FLOOR - 9, X1 - X0 + 8, 9, seed + 5, { mat: M, base: 2, max: 3, bw: 38, bh: 9, h: 5 });
  for (let x = X0 - 4; x < X1 + 4; x++) b.set(x, G.FLOOR - 9, S[3], M, 6, 0);
  const brk = (x) => (x > X1 - 104 ? Math.min(18, Math.max(0, Math.round((x - (X1 - 104)) * 0.5 + (fbm(seed + 6, Math.floor(x / 5) * 5, 0, 12, 2) - 0.5) * 22))) : 0);   // stops above the gallery niches
  for (let x = X1 - 110; x < X1; x++) for (let y = roofY + 10; y < roofY + 10 + brk(x); y++) b.clear(x, y);
  for (const n of nicheList(seed)) if (n.row < 4) niche(b, n.x, n.y, n.lit, seed + n.id);
  // weather: damp streaks under a third of the sills and two long stains from the eave (breaks the grid, stays calm)
  for (const n of nicheList(seed)) {
    if (n.row > 3 || (hash2(seed + 60, n.id) % 3) !== 0) continue;
    const sx = n.x + 3 + (hash2(seed + 61, n.id) % 14), len = 5 + (hash2(seed + 62, n.id) % 11);
    for (let k = 0; k < len; k++) for (let j = 0; j < (k < len * 0.6 ? 2 : 1); j++) if (b.materialAt(sx + j, n.y + NICHE.h + k) === M) b.set(sx + j, n.y + NICHE.h + k, S[1], M, 2.5, 0);
  }
  // timber frame: posts per bay, storey beams with butt joints, corner braces
  for (let k = 0; k <= NICHE.bays; k++) {
    const px = Math.min(X1 - NICHE.post, X0 + k * NICHE.bayW), topY = roofY + 4 + (k === NICHE.bays ? 46 : 0);
    timber(b, px, topY, NICHE.post, G.FLOOR - 9 - topY, seed + 10 + k, { vertical: true, h: 6 });
    for (let j = 0; j < 9; j++) {                                              // braces under the deck beam and the eave
      for (const by of [deck + 8, roofY + 12]) { if (by < topY) continue; if (k < NICHE.bays) b.set(px + NICHE.post + j, by + 9 - j, R.warm[1], M, 5, 0); if (k > 0) b.set(px - 1 - j, by + 9 - j, R.warm[0], M, 5, 0); }
    }
  }
  timber(b, X0 - 6, deck, X1 - X0 + 12, 8, seed + 20, { h: 6, ends: 96 });        // deck beam (the walkable planks are on the play layer)
  timber(b, X0 - 2, roofY + 4, X1 - X0 - 96, 7, seed + 21, { h: 6, ends: 96 });   // eave beam, stops at the break
  for (let x = X0 + 4; x < X1 - 100; x += 12) box(b, x, roofY + 11, 3, 3, R.warm[0], M, 5);          // rafter ends
  // tiled roof: dark calm mass, moon-cool top edge, upswept eave ends, tiles hinted in 3 courses
  const roofL = X0 - 14, roofR = X1 - 92;
  for (let x = roofL; x < roofR + 16; x++) {
    const t = (x - roofL) / (roofR - roofL), sweep = t < 0.05 ? Math.round((0.05 - t) * 90) : 0;
    const ragged = x > roofR ? Math.round((x - roofR) * 0.9 + (hash2(seed + 7, x >> 2) % 5)) : 0;
    for (let k = ragged; k < 18; k++) {
      const y = roofY - 14 + k - sweep + Math.round(Math.max(0, 12 - (x - roofL)) * 0);
      if (k > 13 && (x < roofL + 6 || x > roofR)) continue;
      const course = k === 5 || k === 10, tileJ = ((x + (k < 5 ? 0 : k < 10 ? 3 : 6)) % 7) === 0;
      b.set(x, y, k === ragged ? R.iron[1] : k === 17 ? S[0] : course ? S[0] : tileJ ? S[0] : S[1], M, 5 - k * 0.1, 0);
    }
  }
  // clerestory: a low second tier over the middle bays with its own upswept eave and a ridge finial
  const cl0 = X0 + 70, cl1 = X0 + 232;
  stone(b, cl0 + 8, roofY - 34, cl1 - cl0 - 16, 22, seed + 8, { mat: M, base: 1, max: 2, bw: 30, bh: 13 });
  for (let x = cl0 + 16; x < cl1 - 16; x += 22) box(b, x, roofY - 29, 8, 10, S[0], M, 1);                 // dark window slots
  for (let x = cl0 - 8; x < cl1 + 8; x++) {
    const out = Math.max(0, Math.max(cl0 - x, x - cl1)), lift = out > 5 ? 2 : out > 2 ? 1 : 0;
    for (let k = 0; k < 11; k++) { if (k > 6 && out > 0) continue; b.set(x, roofY - 45 + k - lift, k === 0 ? R.iron[1] : k === 5 || ((x + (k < 5 ? 0 : 3)) % 7 === 0) ? S[0] : S[1], M, 5, 0); }
  }
  for (let k = 0; k < 7; k++) for (let x = -1 - (k > 4 ? 1 : 0); x <= 1 + (k > 4 ? 1 : 0); x++) b.set((cl0 + cl1) / 2 + x, roofY - 52 + k, k < 2 ? R.iron[1] : S[1], M, 5, 0);
  for (const rx of [roofR + 6, roofR + 30, roofR + 58]) timber(b, rx, roofY - 6 + ((rx * 7) % 9), 22, 3, seed + rx, { h: 5 });   // bare rafters over the break
  // rope with a stone counterweight hanging from the eave at the left end (S1-ford-shore right edge, mirrored)
  for (let y = roofY + 4; y < 442; y++) b.set(X0 - 9, y, y % 5 === 0 ? WD[1] : WD[2], MAT.ROPE, 5, 0);
  for (let y = 442; y < 456; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) < 4 - (y < 445 ? 445 - y : y > 452 ? y - 452 : 0)) b.set(X0 - 9 + x, y, x < -1 ? S[3] : S[2], M, 6, 0);
  // ---- court: two broken column drums and the flag mast (anchors for the pennant strings) ----
  for (const [cx, hgt, w] of [[786, 74, 18], [1176, 46, 18]]) {
    for (let y = G.FLOOR - hgt; y < G.FLOOR; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, brokenTop = G.FLOOR - hgt + Math.round(Math.abs(u - 0.3) * 9 + (hash2(seed + cx, x >> 1) % 3));
      if (y < brokenTop) continue;
      const drum = (y - (G.FLOOR - hgt)) % 22 === 0;
      b.set(cx + x, y, drum ? S[0] : u < 0.3 ? S[1] : u > 0.75 ? S[2] : S[1], M, 3 + Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * 5, 0, (2 * u - 1) * 0.8, 0);
    }
    box(b, cx - 3, G.FLOOR - 6, w + 6, 6, S[2], M, 6); for (let x = -3; x < w + 3; x++) b.set(cx + x, G.FLOOR - 6, S[3], M, 7, 0);
  }
  // ---- Descent Gate wall: battered tower face, waterfall slot, the 49th niche, forge mouth ----
  const GX = G.GATE_X0;
  stone(b, GX, 232, G.PXW - GX, G.FLOOR - 232, seed + 40, { mat: M, base: 2, max: 3, min: 1, bw: 32, bh: 14, mask: (x, y) => {
    const top = 246 + Math.round((fbm(seed + 41, Math.floor(x / 8) * 8, 0, 24, 2) - 0.5) * 22) - (x > GX + 70 ? 14 : 0);
    return y >= top && x >= GX + Math.round((G.FLOOR - y) * 0.06);
  } });
  for (let x = GX; x < G.PXW; x++) for (let y = 228; y < 262; y++) if (b.covered(x, y) && !b.covered(x, y - 1)) { b.set(x, y, S[2], M, 4, 0); }
  for (let x = GX - 12; x < GX + 84; x++) {
    const out = Math.max(0, GX - x), lift = out > 8 ? 2 : out > 3 ? 1 : 0;
    for (let k = 0; k < 12; k++) { if (k > 7 && out > 0) continue; b.set(x, 226 + k - lift, k === 0 ? R.iron[1] : k === 6 || ((x + (k < 6 ? 0 : 3)) % 7 === 0) ? S[0] : S[1], M, 5, 0); }
  }
  const g49 = nicheList(seed)[48]; niche(b, g49.x, g49.y, true, seed + 48);
  // the Descent: a tall dark arch at the right edge; the waterfall pours through it into the floor
  for (let y = 392; y < G.FLOOR; y++) for (let x = G.PXW - 46; x < G.PXW; x++) {
    const ax = x - (G.PXW - 22), ay = y - 416, d = ay > 0 ? Math.abs(ax) : Math.hypot(ax, ay);
    if (d < 20) b.set(x, y, d > 17 ? S[0] : R.sky[0], M, 0, 0); else if (d < 23.5) b.set(x, y, ay <= 0 && ((Math.atan2(ay, ax) * 5) | 0) % 2 ? S[1] : S[2], M, 5, 0);
  }
  // forge mouth (Kaal's smithy lies beyond this slice): a low ember arch, the hub's strongest warm accent
  const fx = GX + 62, fy = G.FLOOR - 12;
  for (let y = -22; y <= 0; y++) for (let x = -15; x <= 15; x++) {
    const d = Math.hypot(x, y * 1.15);
    if (d < 12) { const e = Math.hypot(x, (y + 2) * 1.6); b.set(fx + x, fy + y, e < 4 ? R.ember[4] : e < 7 ? R.ember[3] : e < 10 ? R.ember[2] : R.ember[1], y > -3 || e < 10 ? MAT.SLAG : M, 1, e < 4 ? 255 : e < 7 ? 200 : e < 10 ? 120 : 40, 0, 0); }
    else if (d < 15.5) b.set(fx + x, fy + y, ((Math.atan2(y, x) * 5) | 0) % 2 ? R.warm[1] : R.warm[2], M, 5, 0);
  }
  box(b, fx - 18, fy + 1, 37, 3, S[2], M, 6); for (let x = fx - 18; x < fx + 19; x++) b.set(x, fy + 1, R.warm[3], M, 7, 0);
  return b;
}

// ---------------------------------------------------------------------------------------------- PLAY
/** Mirror-water body colour by depth below the surface line (darkens with depth, LOCK 4.8). */
const waterAt = (d) => (d < 4 ? R.water[3] : d < 16 ? R.water[2] : d < 34 ? R.water[1] : R.water[0]);
/** water answers the sky, not the lamps: a little self-light keeps it at its painted value */
const WE = 60;

export function paintPlay(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.STONE), WY = G.WATER_Y;
  // left ruin (collides): dark calm mass, lit right face
  stone(b, 0, 22 * 16, 32, G.PXH - 22 * 16, seed + 1, { base: 1, max: 2, mask: (x, y) => y >= 352 + ((x >> 3) & 1) * 5 + (x < 12 ? 0 : 7) && y < WY });
  for (let y = 364; y < WY; y++) if (b.covered(31, y)) b.set(31, y, S[2], MAT.STONE, 4, 0);
  // gate lintel block above the Descent (collides)
  stone(b, 85 * 16, 20 * 16, 48, 7 * 16, seed + 2, { base: 1, max: 2, bw: 24, bh: 14 });
  for (let x = 85 * 16; x < G.PXW; x++) { b.set(x, 27 * 16 - 1, S[0], MAT.STONE, 2, 0); b.set(x, 20 * 16, S[2], MAT.STONE, 4, 0); }
  // quay walkway: flagstones seen edge-on. 1 px lit lip, calm body, shadowed foot; joints every 22-40 px
  let jx = G.SHORE_X1, nextJ = jx;
  for (let x = G.SHORE_X1; x < G.PXW; x++) {
    if (x === nextJ) { jx = x; nextJ = x + 22 + (hash2(seed + 3, x) % 19); }
    const joint = x === jx && x > G.SHORE_X1, slabTone = (hash2(seed + 4, jx) & 7) === 0 ? 1 : 0;
    const chip = (x - jx < 2 || nextJ - x < 2) && (hash2(seed + 5, jx) & 3) === 0 ? 1 : 0;
    for (let y = G.FLOOR + chip; y < WY; y++) {
      const d = y - G.FLOOR;
      // wet flagstone reflects the sky: mist ramp body (lit lip, calm face), wet_stone foot in the shadow of the lip
      let c = d === 0 ? R.mist[2] : d < 8 ? (slabTone ? R.mist[0] : R.mist[1]) : d < 10 ? R.mist[0] : S[1];
      if (joint && d > 0) c = d < 8 ? R.mist[0] : S[0];
      else if (d >= 2 && d < 8 && patch(seed + 6, x, y * 3, 30, 0.7, 0.36) < 0) c = R.mist[0];
      b.set(x, y, c, MAT.STONE, d === 0 ? 5 : joint ? 2.5 : 4, 0);
    }
  }
  // the Shore step (pool rim): a dressed coping 3 px proud of the walkway end, and the flooded floor
  box(b, G.SHORE_X1, G.FLOOR - 3, 14, 3, S[2], MAT.BACKWALL, 5); for (let x = 0; x < 14; x++) b.set(G.SHORE_X1 + x, G.FLOOR - 3, S[3], MAT.BACKWALL, 6, 0);
  for (let x = 32; x < G.SHORE_X1; x++) for (let y = G.POOL; y < G.POOL + 5; y++) {
    const joint = (x + (hash2(seed + 7, x >> 5) % 9)) % 30 === 0;
    b.set(x, y, y === G.POOL ? (joint ? R.water[2] : R.water[4]) : joint ? R.water[1] : R.water[2], MAT.STONE, 3, 40);   // stone seen through 4 px of water
  }
  box(b, 32, G.WATER_Y - 6, 10, 6, S[2], MAT.BACKWALL, 5); for (let x = 32; x < 42; x++) b.set(x, G.WATER_Y - 6, S[3], MAT.BACKWALL, 6, 0);
  // mirror water: dark calm body under one broken bright waterline; sparse ripple dashes (reflections are RENDER's)
  for (let x = 0; x < G.PXW; x++) for (let y = WY; y < G.PXH; y++) {
    if (b.covered(x, y) && x < 32) continue;
    if (x >= 32 && x < G.SHORE_X1 && y < G.POOL + 5) continue;
    const d = y - WY + Math.round((fbm(seed + 8, x, y * 5, 60, 2) - 0.5) * 6);
    b.set(x, y, waterAt(Math.max(0, d)), MAT.WATER, 0, WE, 0, 0);
  }
  for (let x = G.SHORE_X1; x < G.PXW; x++) if (fbm(seed + 9, x, 0, 9, 2) > 0.42) b.set(x, WY, fbm(seed + 9, x, 0, 9, 2) > 0.6 ? R.mist[1] : R.water[4], MAT.WATER, 0, WE, 0, 0);
  for (let k = 0; k < 150; k++) {
    const y = WY + 3 + Math.floor(rand01(seed + 10, k, 0) ** 1.6 * (G.PXH - WY - 5)), x0 = Math.floor(rand01(seed + 11, k, 0) * G.PXW), len = 5 + Math.floor(rand01(seed + 12, k, 0) * 22);
    for (let x = x0; x < x0 + len; x++) if (b.materialAt(x, y) === MAT.WATER) b.set(x, y, y - WY < 10 ? R.water[4] : y - WY < 30 ? R.water[3] : R.water[2], MAT.WATER, 0, WE, 0, 0);
  }
  // wooden decks (one-way): gallery planks and the lift shelf on two stone corbels
  const plank = (x0, x1, y) => {
    for (let x = x0; x < x1; x++) for (let k = 0; k < 5; k++) {
      const butt = (x - x0) % 48 === 47;
      b.set(x, y + k, k === 0 ? WD[2] : k === 4 ? WD[0] : butt ? WD[0] : fbm(seed + 13, x, k * 9, 16, 2) > 0.6 ? WD[0] : WD[1], MAT.WOOD, 5 - (k === 4 ? 2 : 0), 0);
    }
  };
  plank(22 * 16, 44 * 16, G.DECK);
  plank(18 * 16, 21 * 16, 27 * 16);
  for (const cx of [18 * 16 + 5, 21 * 16 - 11]) for (let k = 0; k < 7; k++) for (let x = 0; x < 6 - (k > 3 ? k - 3 : 0); x++) b.set(cx + x, 27 * 16 + 5 + k, k === 0 ? S[3] : S[2], MAT.BACKWALL, 4, 0);
  for (let y = 300; y < 27 * 16; y++) { b.set(18 * 16 + 3, y, y % 5 === 0 ? WD[1] : WD[2], MAT.ROPE, 5, 0); b.set(21 * 16 - 4, y, y % 5 === 2 ? WD[1] : WD[2], MAT.ROPE, 5, 0); }
  box(b, 18 * 16 - 2, 296, 52, 5, WD[1], MAT.BACKWALL, 5); for (let x = 0; x < 52; x++) b.set(18 * 16 - 2 + x, 296, WD[2], MAT.BACKWALL, 6, 0);   // lift head beam
  // lower-storey cloister posts stand on the play plane (no collision: the hero walks in front), so the
  // shadow-casting niche lights throw their shadows across the lamp wall: the room's readable cast shadow (LOCK 4.4)
  for (let k = 0; k <= NICHE.bays; k++) {
    const px = Math.min(G.CLO_X1 - NICHE.post, G.CLO_X0 + k * NICHE.bayW);
    for (let y = G.DECK + 8; y < G.FLOOR - 9; y++) for (let x = 0; x < NICHE.post; x++) {
      const grain = fbm(seed + 14 + k, x * 5, y, 14, 2) > 0.62;
      b.set(px + x, y, x === 0 ? R.warm[2] : x === NICHE.post - 1 || grain ? R.warm[0] : R.warm[1], MAT.WOOD, 6, 0);
    }
  }
  // the floor slot the waterfall pours into (Descent Gate)
  for (let x = G.PXW - 34; x < G.PXW - 10; x++) { b.set(x, G.FLOOR, R.sky[0], MAT.STONE, 1, 0); b.set(x, G.FLOOR + 1, S[0], MAT.STONE, 1, 0); }
  return b;
}

// ---------------------------------------------------------------------------------------------- FRONT
export function paintFront(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.FOLIAGE), WY = G.WATER_Y;
  // ankle-deep film over the Shore floor: 4 px, bright broken waterline (S2-hub #4)
  for (let x = 32; x < G.SHORE_X1; x++) for (let y = WY; y < G.POOL; y++) {
    const line = y === WY && fbm(seed + 1, x, 0, 8, 2) > 0.4;
    b.set(x, y, line ? (fbm(seed + 1, x, 0, 8, 2) > 0.62 ? R.mist[2] : R.water[4]) : R.water[3], MAT.WATER, 0, 60, 0, 0);
  }
  // lichen lips on the walkway edge and thin drips into the water (cool, on the mist ramp: the hub has no green)
  for (let x = G.SHORE_X1; x < G.PXW - 40; x++) {
    const n = fbm(seed + 2, x, 0, 26, 2);
    if (n > 0.6) {
      const th = n > 0.7 ? 2 : 1;
      for (let k = 0; k < th + ((hash2(seed + 3, x) & 3) === 0 ? 1 : 0); k++) b.set(x, G.FLOOR + k, k === 0 ? R.mist[1] : R.mist[0], MAT.FOLIAGE, 6, 0, 0, -0.4);
      if ((hash2(seed + 4, x) % 11) === 0) for (let k = 0; k < 3 + (hash2(seed + 5, x) % 6); k++) b.set(x, G.FLOOR + th + k, R.mist[0], MAT.FOLIAGE, 5, 0);
    }
  }
  // reeds at the pool's left end
  for (let i = 0; i < 9; i++) {
    const x = 36 + i * 4 + (hash2(seed + 6, i) % 3), h = 10 + (hash2(seed + 7, i) % 16), lean = (hash2(seed + 8, i) % 3) - 1;
    for (let k = 0; k < h; k++) b.set(x + Math.round((k / h) ** 2 * lean * 4), WY - k + 2, k > h - 3 ? R.mist[1] : R.mist[0], MAT.FOLIAGE, 5, 0);
  }
  // gallery balustrade (in front of whoever walks the gallery): slim posts, one rail, a lit top edge
  for (let x = 22 * 16; x < 44 * 16 - 100; x++) {
    b.set(x, G.DECK - 13, WD[2], MAT.BACKWALL, 7, 0); b.set(x, G.DECK - 12, WD[0], MAT.BACKWALL, 7, 0);
    if ((x - 22 * 16) % 16 === 2) for (let y = G.DECK - 11; y < G.DECK; y++) { b.set(x, y, WD[1], MAT.BACKWALL, 7, 0); b.set(x + 1, y, WD[0], MAT.BACKWALL, 7, 0); }
  }
  return b;
}

// ---------------------------------------------------------------------------------------------- FG
export function paintFg(seed) {
  const w = layerExtent(G.PXW, VIEW_W, G.KFG), h = layerExtent(G.PXH, VIEW_H, G.KFG), b = new PixelBuf(w, h, MAT.FG_SILHOUETTE);
  const ink = R.sky[0], M = MAT.FG_SILHOUETTE, oy = Math.floor(G.CAM_COURT.y * G.KFG);
  const P = (x, y) => b.set(x, y, ink, M, 0, 0);
  // bollards and a sagging rope along the bottom (S1 shots; LOCK 5.3 budget 8-15% with the corner pieces)
  const xs = [];
  for (let x = 70; x < w; x += 118 + (hash2(seed + 1, x) % 60)) xs.push(x);
  for (let i = 0; i < xs.length; i++) {
    const x0 = xs[i], top = oy + 323 + (hash2(seed + 2, i) % 6);
    for (let y = top; y < h; y++) for (let x = -7; x <= 7; x++) {
      const cap = y - top < 4 ? 7 - (4 - (y - top)) : y - top < 7 ? 7 : y - top < 9 ? 5 : 6;
      if (Math.abs(x) <= cap) P(x0 + x, y);
    }
    if (i + 1 < xs.length) catenary(x0 + 5, top + 6, xs[i + 1] - 5, oy + 329, 11 + (hash2(seed + 3, i) % 5), (x, y) => { P(x, y); P(x, y + 1); });
  }
  for (let x = 0; x < w; x++) { const t = oy + 347 + Math.round((fbm(seed + 4, x, 0, 40, 2) - 0.5) * 8); for (let y = t; y < h; y++) P(x, y); }
  // a leaning broken pillar at each end of the room and one between the cloister and the court
  const pillar = (x0, wd, lean) => {
    for (let y = 0; y < h; y++) {
      const off = Math.round((h - y) * lean), nick = Math.round((fbm(seed + 5, x0, y, 14, 2) - 0.5) * 5);
      for (let x = 0; x < wd + (y % 37 < 3 ? 3 : 0); x++) P(x0 + off + x + (x > wd / 2 ? nick : 0), y);
    }
  };
  pillar(-6, 52, 0.02); pillar(Math.floor(G.CAM_COURT.x * G.KFG) - 4, 42, 0.012);
  // hanging eave fragments in the upper corners: a FINITE broken beam slung on two chains, tattered cloth
  // under it. The foreground scrolls 1.3x in y, so anything filled up to the layer top becomes a slab
  // when the camera rises (gallery, look-up); only the 1-2 px chains run up out of the frame
  const eave = (x0, x1, drop) => {
    for (let x = x0; x < x1; x++) {
      const t = (x - x0) / (x1 - x0), d = Math.round(drop * (1 - t * 0.7) + (fbm(seed + 6, x, 0, 12, 2) - 0.5) * 10);
      const thick = 20 + Math.round((fbm(seed + 10, x, 0, 30, 2) - 0.5) * 8) - (x - x0 < 6 ? 6 - (x - x0) : x1 - x < 9 ? Math.round((9 - (x1 - x)) * 1.2) : 0);
      for (let y = oy + d - Math.max(2, thick); y < oy + d; y++) P(x, y);
      if ((hash2(seed + 7, x >> 3) % 5) === 0 && (x & 7) < 5) { const len = 8 + (hash2(seed + 8, x >> 3) % 26); for (let k = 0; k < len - ((x & 7) * 3 % 7); k++) P(x, oy + d + k); }
    }
    for (const cx of [x0 + 14, x1 - 22]) for (let y = 0; y < oy + drop; y++) { P(cx + ((y >> 2) & 1), y); if ((y & 3) === 0) P(cx + 1 - ((y >> 2) & 1), y); }
  };
  eave(40, 250, 34); eave(Math.floor(G.CAM_SHORE.x * G.KFG) + 420, Math.floor(G.CAM_SHORE.x * G.KFG) + 660, 40);
  eave(Math.floor(G.CAM_COURT.x * G.KFG) + 36, Math.floor(G.CAM_COURT.x * G.KFG) + 170, 26);
  for (const cx of [Math.floor(G.CAM_COURT.x * G.KFG) + 560, Math.floor(G.CAM_COURT.x * G.KFG) + 598, Math.floor(G.CAM_SHORE.x * G.KFG) + 590]) {
    const len = 60 + (hash2(seed + 9, cx) % 70);
    for (let y = 0; y < oy + len; y++) { P(cx + ((y >> 2) & 1), y); if ((y & 3) === 0) P(cx + 1 - ((y >> 2) & 1), y); }
    for (let y = 0; y < 9; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y - 4) < 6) P(cx + x, oy + len + y);
  }
  return b;
}
