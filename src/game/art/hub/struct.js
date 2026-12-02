// Ford of Lamps structure painters (parallax 1 planes + the foreground frame), world px:
//   paintBack   the Lamp Cloister (timber cage, 48 lamp niches, gallery wall, broken tiled roof), the
//               Shore ruin with its broken arch, court column stumps, the Smithy Under the Stair (stair side
//               wall, mask rows, forge) and the Descent Gate wall with its arch and the waterfall in it.
//               NOT a wall behind everything: the court and the Shore are open to the far planes.
//   paintPlay   quay walkway (edge-on flagstones in two courses, LOCK 5.1), mirror water (MAT.WATER), the
//               left ruin, wooden one-way decks, the rope lift, the stair treads
//   paintFront  the Shore's water film, lichen lips and drips, reeds, the gallery balustrade, the anvil
//   paintFg     near-black framing at parallax 1.3: bollards and rope, two BROKEN piers, hanging eaves
// Materials are calm value masses on ONE ramp; variety is whole blocks one step off, cracks and 1-2 px water
// streaks that follow the joints (never soft blobs, R4-fix X5). No outlines (LOCK 2.2). DOM-free, seeded by
// world position. Owner: HUB (R4; R4-fix: environments).

import { hubView } from '../../hub/view.js';
import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { fbm, rand01, hash2, hash3 } from '../../../engine/core/rng.js';
import { VIEW_W, VIEW_H, layerExtent } from '../../../engine/render/layers.js';
import { R, G, at, box, catenary } from './kit.js';

const S = R.stone, WD = R.wood;

/**
 * Niche grid of the Lamp Cloister: 4 bays x 3 columns; rows 0-2 on the lower wall, row 3 on the gallery.
 * R4-fix (style-hub X2): the cell is the S2-hub #9 niche: a 16 x 22 arched opening, a 2 px carved surround and a
 * 2 px sill (20 x 26 overall).
 */
export const NICHE = Object.freeze({ w: 20, h: 26, bays: 4, bayW: 96, post: 8, rows: [442, 408, 374, 316] });
/** The lamps that burn at the start (DESIGN_LOCK hub.lamps_lit_at_start = 7): six on the cloister wall + the gate niche. */
const LIT = new Set([2, 7, 13, 22, 30, 40]);
/** Dressing of an unlit niche, by id (never by seed: the wall is the same wall every run). */
const KINDS = ['plain', 'plain', 'boarded', 'plain', 'cloth', 'bare', 'plain', 'broken', 'plain', 'bare', 'plain', 'boarded', 'plain'];
/** @returns {{ id: number, x: number, y: number, row: number, lit: boolean, kind: string }[]} x, y = niche top-left (world px) */
/**
 * R5 (HUB STATIONS): the order the 48 wall niches catch fire as Lamp ranks are bought (DESIGN_LOCK meta_rules: each
 * rank lights a niche). The six that burn at the start come first; the rest follow a fixed id-hashed order so the
 * light spreads over every bay and storey instead of filling one bay first. Same order every save, never by seed.
 */
export const LIGHT_ORDER = Object.freeze([...LIT, ...Array.from({ length: 48 }, (_, i) => i).filter((i) => !LIT.has(i)).sort((a, b) => (hash2(0x11a7, a) % 997) - (hash2(0x11a7, b) % 997) || a - b)]);
/**
 * @param {number} seed @param {number} [lamps] niches burning (7 at the start, 49 at most; the gate niche is one of them).
 *   Default: the hub view the shell set (src/game/hub/view.js), else 7.
 */
export function nicheList(seed, lamps = hubView().lamps) {
  const out = [], n = Math.max(7, Math.min(49, lamps | 0)) - 1, on = new Set(LIGHT_ORDER.slice(0, n));
  for (let row = 0; row < 4; row++) for (let bay = 0; bay < NICHE.bays; bay++) for (let c = 0; c < 3; c++) {
    const id = row * 12 + bay * 3 + c, lit = on.has(id);
    out.push({ id, row, x: G.CLO_X0 + bay * NICHE.bayW + NICHE.post + 6 + c * 28, y: NICHE.rows[row], lit, kind: lit ? 'lit' : KINDS[hash2(0x9e11, id) % KINDS.length] });
  }
  out.push({ id: 48, row: 4, x: G.GATE_X0 + 52, y: 346, lit: true, kind: 'lit' });            // the 49th niche, on the Descent Gate
  void seed;
  return out;
}
/** Where a niche's flame burns: [x, y of the flame's lower pixel]. The runtime flickers it there. */
export const nicheFlame = (n) => [n.x + NICHE.w / 2, n.y + NICHE.h - 7];

/**
 * Calm dressed stone on one ramp. `base` is a step or a function of the BLOCK's centre (so a lift follows the
 * joints); `rampOf` likewise. Variety: rare whole blocks one step off, joints as broken hints, a few chamfers, and 1-2 px water
 * streaks 12-20 px long under a joint (S2-hub #6). No low-frequency blobs (R4-fix X5: they read as painterly
 * stains and picked up Bayer fringes after lighting). Height 3 (joints 1.5).
 */
function stone(buf, x0, y0, w, h, seed, o = {}) {
  const baseOf = typeof o.base === 'function' ? o.base : null, base0 = baseOf ? 0 : o.base ?? 2;
  const mat = o.mat ?? MAT.STONE, bw = o.bw ?? 26, bh = o.bh ?? 12, hgt = o.h ?? 3, max = o.max ?? 3, min = o.min ?? 0, ramp = o.ramp ?? S;
  for (let y = y0; y < y0 + h; y++) {
    const course = Math.floor(y / bh), ly = y - course * bh, shift = (hash2(seed, course) % bw);
    for (let x = x0; x < x0 + w; x++) {
      if (o.mask && !o.mask(x, y)) continue;
      const bx = Math.floor((x + shift) / bw), lxx = (x + shift) - bx * bw;
      const id = hash3(seed, bx, course);
      const bcx = bx * bw - shift + bw / 2, bcy = course * bh + bh / 2;
      let t = baseOf ? baseOf(bcx, bcy) : base0;
      if ((id & 15) === 0) t += 1; else if ((id & 15) < 3) t -= 1;               // rare whole blocks, one step
      const jointV = lxx === 0 && ((id >> 4) & 3) !== 0, jointH = ly === 0 && ((hash3(seed ^ 9, bx, course) >> 3) & 3) !== 0;
      let hh = hgt;
      if (jointV || jointH) { t -= 1; hh = hgt - 1.5; }
      else if ((ly === 1 || lxx === 1) && ((id >> 7) & 7) === 0) t += 1;          // a few chamfers catch the light
      else {
        // a water streak: starts under a course joint, 12-20 px long, 2 px wide at its head, 1 px at its tail
        const sc = x >> 1, sh = hash2(seed ^ 0x77, sc);
        if (sh % 29 === 0) { const s0 = (Math.floor((y0 + ((sh >> 5) % Math.max(1, h))) / bh)) * bh, sl = 12 + ((sh >> 9) % 9), dy = y - s0; if (dy > 0 && dy < sl && ((x & 1) === 0 || dy < sl * 0.55)) t -= 1; }
      }
      // o.rampOf picks the ramp per BLOCK: stone that a warm source lights sits on lamplit_stone, so the lit result
      // stays on one ramp instead of dithering between the cool and the warm greys (LOCK flaw 7)
      buf.set(x, y, at(o.rampOf ? o.rampOf(bcx, bcy) : ramp, Math.max(min, Math.min(max, t))), mat, hh, 0);
    }
  }
}

/** A hairline crack: a 1 px zigzag one step darker than what it crosses is not knowable here, so it is painted on step `tone`. */
function crack(buf, x, y, len, seed, c, mat) {
  for (let k = 0; k < len; k++) { if (buf.covered(x, y + k)) buf.set(x, y + k, c, mat, 1.5, 0); if (hash2(seed, k) % 3 === 0) x += hash2(seed + 1, k) & 1 ? 1 : -1; }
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

/**
 * One lamp niche, 20 x 26 (S2-hub #9): a 16 x 22 round-arched recess in a 2 px carved surround on a 2 px sill,
 * holding a brass butter lamp. A lit recess falls off from the flame in three flat steps of butter_lamp 0-2.
 * Unlit niches are dressed by `kind`: plain (cold lamp), bare, boarded up, hung with a cloth, or broken.
 */
function niche(buf, x, y, n, seed, mat = MAT.BACKWALL) {
  const w = NICHE.w, h = NICHE.h, lit = n.lit, kind = n.kind, fy = h - 9;
  const SUR = lit ? [R.warm[1], R.warm[2], R.warm[3]] : [S[0], S[1], S[2]];
  for (let yy = 0; yy < h; yy++) for (let xx = -1; xx <= w; xx++) {
    const dx = xx + 0.5 - w / 2;
    if (yy >= h - 2) {                                    // sill: 2 px, 1 px proud on both sides
      buf.set(x + xx, y + yy, yy === h - 2 ? SUR[2] : SUR[0], mat, 6, 0);
      continue;
    }
    if (xx < 0 || xx >= w) continue;
    const top = yy < 10 ? Math.hypot(dx, 10 - yy) : Math.abs(dx);
    if (top > 10) continue;
    if (kind === 'broken' && yy < 7 && dx > 1 && dx < 8 && top > 6.5 + (hash2(seed, xx) & 1)) continue;   // a bite out of the arch
    if (top > 8) {                                        // carved surround, 2 px: lit on the upper left, shaded lower right
      buf.set(x + xx, y + yy, (dx < 0 && yy < 13) || (yy < 3) ? SUR[2] : top > 9 && dx > 0 ? SUR[0] : SUR[1], mat, 4.5, 0);
      continue;
    }
    const d = Math.hypot(dx, (yy - fy) * 1.05);
    let c, e = 0;
    // three flat steps falling off from the flame, on butter_lamp 1 / 0 and lamplit_stone 0. One step under the
    // critic's 2 / 1 / 0: with the lamp's own light on top, step 2 read as a red oven mouth, not a lit recess
    if (lit) { c = d < 3.2 ? R.lamp[1] : d < 7.5 ? R.lamp[0] : R.warm[0]; e = d < 3.2 ? 10 : 0; }
    else c = yy > h - 9 && Math.abs(dx) < 6 ? S[1] : S[0];
    buf.set(x + xx, y + yy, c, mat, 0.5, e);
  }
  const cx = Math.round(x + w / 2);
  if (kind === 'lit' || kind === 'plain' || kind === 'cloth') lamp(buf, cx, y + h - 2, lit, seed);
  if (kind === 'boarded') {
    for (const [by, tilt] of [[7, 1], [14, -1]]) for (let xx = 1; xx < w - 1; xx++) {
      const yy = by + Math.round(((xx - w / 2) / w) * 2 * tilt);
      buf.set(x + xx, y + yy, WD[2], mat, 5, 0); buf.set(x + xx, y + yy + 1, WD[1], mat, 5, 0); buf.set(x + xx, y + yy + 2, WD[0], mat, 4, 0);
      if (xx === 2 || xx === w - 3) buf.set(x + xx, y + yy + 1, R.iron[2], mat, 6, 0);
    }
  } else if (kind === 'cloth') {
    for (let xx = 3; xx < w - 3; xx++) {
      const len = 13 + ((xx * 5) % 4) - (xx % 5 === 2 ? 3 : 0);
      for (let k = 0; k < len; k++) { const yy = 3 + k + (Math.abs(xx - w / 2) > 4 ? 2 : 0); if (yy < h - 3) buf.set(x + xx, y + yy, k === 0 ? R.maroon[2] : xx === 6 || xx === 12 ? R.maroon[0] : R.maroon[1], mat, 3, 0); }
    }
  } else if (kind === 'broken') {
    for (let k = 0; k < 6; k++) for (let j = 0; j < 3 - (k > 3 ? 1 : 0) - (k === 0 ? 1 : 0); j++) buf.set(x + w - 9 + k, y + h - 3 - j, j === 0 ? S[1] : S[2], mat, 3, 0);   // rubble on the sill
  }
}

/**
 * Brass butter lamp, 7 x 6, base centred on (cx, baseY - 1): foot, stem, bowl on butter_lamp 1-2 (S2-hub #9), and a
 * 1 x 2 px flame at step 4. The flame's two pixels are baked; the runtime flickers them.
 */
export function lamp(buf, cx, baseY, lit, seed, mat = MAT.FIXTURE) {
  const br = lit ? [R.lamp[1], R.lamp[1], R.lamp[2]] : [R.iron[0], R.iron[1], R.iron[1]];
  for (let k = -2; k <= 2; k++) buf.set(cx + k, baseY - 1, br[0], mat, 6, 0);                    // foot
  buf.set(cx, baseY - 2, br[1], mat, 6, 0);                                                       // stem
  for (let k = -3; k <= 3; k++) buf.set(cx + k, baseY - 3, Math.abs(k) === 3 ? br[0] : br[1], mat, 7, 0);   // bowl
  for (let k = -3; k <= 3; k++) buf.set(cx + k, baseY - 4, k < 0 ? br[2] : br[1], mat, 7, lit ? 20 : 0);    // rim catches light
  if (lit) { buf.set(cx, baseY - 5, R.lamp[4], MAT.FLAME, 8, 200, 0, 0); buf.set(cx, baseY - 6, R.lamp[4], MAT.FLAME, 8, 230, 0, 0); }
  void seed;
}

/** Tread i of the smithy stair: [x0, top y]. Six one-way tiles rising to the gate wall (hub_room.js builds the same). */
export const stairTread = (i) => [(G.STAIR_C0 + i) * 16, G.FLOOR - 16 * (i + 1)];
/** The waterfall curtain (world px): it falls down the gate wall into the floor slot, IN the Descent arch. */
export const FALL = Object.freeze({ x: G.ARCH_X - 11, w: 22, top: 236 });

// ---------------------------------------------------------------------------------------------- BACK
export function paintBack(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.BACKWALL), M = MAT.BACKWALL;
  // ---- Shore ruin: a broken wall stepping down to the right, pierced by a tall arch onto the sky ----
  const ruinTop = (x) => 336 + Math.floor(x / 18) * 9 + Math.round((fbm(seed + 1, Math.floor(x / 6) * 6, 0, 20, 2) - 0.5) * 16);
  stone(b, 0, 300, 176, 196, seed + 2, { mat: M, base: 2, max: 3, min: 1, mask: (x, y) => {   // moonlit, so it keeps step 2 (the step-down is for UNLIT architecture)
    if (y < ruinTop(x) || y >= G.FLOOR) return false;
    const ax = x - 96, ay = y - 420;                                         // arch opening: 44 wide, springs at y 420
    if (Math.abs(ax) < 22 && (ay > 0 ? true : Math.hypot(ax, ay * 0.8) < 22)) return false;
    return true;
  } });
  for (let x = 70; x < 123; x++) for (let y = 380; y < 480; y++) {                // arch voussoir ring: one step up
    const ax = x - 96, ay = y - 420, d = ay > 0 ? Math.abs(ax) : Math.hypot(ax, ay * 0.8);
    if (d >= 22 && d < 25.5 && b.covered(x, y)) b.set(x, y, ((Math.atan2(ay, ax) * 6) | 0) % 2 && ay <= 0 ? S[2] : S[3], M, 4, 0);
  }
  for (let x = 0; x < 176; x++) { const t = ruinTop(x); if (b.covered(x, t)) b.set(x, t, S[3], M, 4, 0); }   // the moon catches the broken top
  crack(b, 40, 392, 34, seed + 70, S[0], M); crack(b, 150, 430, 26, seed + 71, S[0], M);

  // ---- Lamp Cloister: a dark timber cage with lit cells (R4-fix C2 / V1) ----
  // The unlit wall field sits one ramp step down (wet_stone 1); only the blocks around a burning niche are lifted,
  // so the warm falls off around each flame instead of in bay-sized patches.
  const X0 = G.CLO_X0, X1 = G.CLO_X1, deck = G.DECK, roofY = G.ROOF;
  const NL = nicheList(seed), flames = NL.filter((n) => n.lit && n.row < 4).map((n) => [n.x + NICHE.w / 2, n.y + NICHE.h / 2]);
  const flameD = (x, y) => { let d = 1e9; for (const [fx, fy] of flames) d = Math.min(d, Math.hypot(x - fx, (y - fy) * 1.15)); return d; };
  // radial falloff in three block-wide rings on lamplit_stone (2, 1, 0), then the cold wall on wet_stone 1: the outer
  // ring is the same value as the cold wall, so the warm fades out instead of ending at a hard edge
  const wallBase = (x, y) => { const d = flameD(x, y); return d < 20 ? 2 : d < 36 ? 1 : d < 54 ? 0 : 1; };
  const wallRamp = (x, y) => (flameD(x, y) < 54 ? R.warm : S);
  stone(b, X0, deck + 8, X1 - X0, G.FLOOR - deck - 8, seed + 3, { mat: M, base: wallBase, rampOf: wallRamp, max: 3, min: 0, bw: 30, bh: 13 });   // lower niche wall
  stone(b, X0, roofY + 10, X1 - X0, deck - roofY - 10, seed + 4, { mat: M, base: wallBase, rampOf: wallRamp, max: 3, min: 0, bw: 30, bh: 13 });  // gallery wall
  // plinth course under the wall and the roof break (right bay collapsed: jagged, beams bare)
  stone(b, X0 - 4, G.FLOOR - 9, X1 - X0 + 8, 9, seed + 5, { mat: M, base: 1, max: 2, bw: 38, bh: 9, h: 5 });
  for (let x = X0 - 4; x < X1 + 4; x++) b.set(x, G.FLOOR - 9, S[2], M, 6, 0);
  const brk = (x) => (x > X1 - 104 ? Math.min(18, Math.max(0, Math.round((x - (X1 - 104)) * 0.5 + (fbm(seed + 6, Math.floor(x / 5) * 5, 0, 12, 2) - 0.5) * 22))) : 0);   // stops above the gallery niches
  for (let x = X1 - 110; x < X1; x++) for (let y = roofY + 10; y < roofY + 10 + brk(x); y++) b.clear(x, y);
  for (const n of NL) if (n.row < 4) niche(b, n.x, n.y, n, seed + n.id);
  for (const [cx, cy, len] of [[X0 + 44, deck + 20, 30], [X0 + 236, deck + 14, 40], [X0 + 318, roofY + 30, 24], [X0 + 150, roofY + 24, 22]]) crack(b, cx, cy, len, seed + cx, S[0], M);
  // timber cage: posts per bay, storey beams with butt joints, corner braces. One step under the old frame.
  for (let k = 0; k <= NICHE.bays; k++) {
    const px = Math.min(X1 - NICHE.post, X0 + k * NICHE.bayW), topY = roofY + 4 + (k === NICHE.bays ? 46 : 0);
    timber(b, px, topY, NICHE.post, G.FLOOR - 9 - topY, seed + 10 + k, { vertical: true, h: 6, base: 1 });
    for (let j = 0; j < 9; j++) {                                              // braces under the deck beam and the eave
      for (const by of [deck + 8, roofY + 12]) { if (by < topY) continue; if (k < NICHE.bays) b.set(px + NICHE.post + j, by + 9 - j, R.warm[1], M, 5, 0); if (k > 0) b.set(px - 1 - j, by + 9 - j, R.warm[0], M, 5, 0); }
    }
  }
  timber(b, X0 - 6, deck, X1 - X0 + 12, 8, seed + 20, { h: 6, ends: 96 });        // deck beam (the walkable planks are on the play layer)
  timber(b, X0 - 2, roofY + 4, X1 - X0 - 96, 7, seed + 21, { h: 6, ends: 96 });   // eave beam, stops at the break
  for (let x = X0 + 4; x < X1 - 100; x += 12) box(b, x, roofY + 11, 3, 3, R.warm[0], M, 5);          // rafter ends
  // tiled roof: dark calm mass, moon-cool top edge, upswept eave ends, tiles hinted in 3 courses; three gaps of
  // 8-16 px where tiles have slid off and the bare rafter shows (R4-fix C2: the roofline was ruler-straight)
  const roofL = X0 - 14, roofR = X1 - 92;
  const GAPS = [[roofL + 62, 11], [roofL + 148, 15], [roofL + 236, 9]];
  const gapDepth = (x) => { for (const [g0, gw] of GAPS) if (x >= g0 && x < g0 + gw) return 4 + Math.min(x - g0, g0 + gw - 1 - x, 3) + (hash2(seed + 8, x) & 1); return 0; };
  for (let x = roofL; x < roofR + 16; x++) {
    const t = (x - roofL) / (roofR - roofL), sweep = t < 0.05 ? Math.round((0.05 - t) * 90) : 0;
    const gd = gapDepth(x), ragged = x > roofR ? Math.round((x - roofR) * 0.9 + (hash2(seed + 7, x >> 2) % 5)) : gd;
    for (let k = ragged; k < 18; k++) {
      const y = roofY - 14 + k - sweep;
      if (k > 13 && (x < roofL + 6 || x > roofR)) continue;
      const course = k === 5 || k === 10, tileJ = ((x + (k < 5 ? 0 : k < 10 ? 3 : 6)) % 7) === 0;
      b.set(x, y, k === ragged ? (gd ? R.warm[1] : R.iron[1]) : k === 17 ? S[0] : course ? S[0] : tileJ ? S[0] : S[1], M, 5 - k * 0.1, 0);
    }
  }
  // clerestory: a low second tier over the middle bays with its own upswept eave and a ridge finial
  const cl0 = X0 + 70, cl1 = X0 + 232;
  stone(b, cl0 + 8, roofY - 34, cl1 - cl0 - 16, 22, seed + 8, { mat: M, base: 1, max: 2, bw: 30, bh: 13 });
  for (let x = cl0 + 16; x < cl1 - 16; x += 22) box(b, x, roofY - 29, 8, 10, S[0], M, 1);                 // dark window slots
  for (let x = cl0 - 8; x < cl1 + 8; x++) {
    const out = Math.max(0, Math.max(cl0 - x, x - cl1)), lift = out > 5 ? 2 : out > 2 ? 1 : 0;
    if (x > cl0 + 96 && x < cl0 + 108) continue;                                                           // and one gap in the upper eave
    for (let k = 0; k < 11; k++) { if (k > 6 && out > 0) continue; b.set(x, roofY - 45 + k - lift, k === 0 ? R.iron[1] : k === 5 || ((x + (k < 5 ? 0 : 3)) % 7 === 0) ? S[0] : S[1], M, 5, 0); }
  }
  for (let k = 0; k < 7; k++) for (let x = -1 - (k > 4 ? 1 : 0); x <= 1 + (k > 4 ? 1 : 0); x++) b.set((cl0 + cl1) / 2 + x, roofY - 52 + k, k < 2 ? R.iron[1] : S[1], M, 5, 0);
  for (const rx of [roofR + 6, roofR + 30, roofR + 58]) timber(b, rx, roofY - 6 + ((rx * 7) % 9), 22, 3, seed + rx, { h: 5 });   // bare rafters over the break
  // hanging things across the wall face (R4-fix C2: nothing overlapped the facade): the eave rope with its stone
  // counterweight at the left end, a second rope and weight in bay 2, and a long faded banner over bay 0
  const weight = (wx, y0, y1) => {
    for (let y = y0; y < y1; y++) b.set(wx, y, y % 5 === 0 ? WD[1] : WD[2], MAT.ROPE, 5, 0);
    for (let y = y1; y < y1 + 14; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) < 4 - (y < y1 + 3 ? y1 + 3 - y : y > y1 + 10 ? y - y1 - 10 : 0)) b.set(wx + x, y, x < -1 ? S[3] : S[2], M, 6, 0);
  };
  weight(X0 - 9, roofY + 4, 442);
  weight(X0 + 2 * NICHE.bayW + 78, deck + 8, deck + 52);
  for (let k = 0; k < 12; k++) {                                                 // the banner: 12 px wide, 62-70 px long, ragged hem, an invented mark
    const bx = X0 + 70 + k, len = 62 + ((k * 7) % 5) + (k % 4 === 1 ? 5 : 0) - (k === 0 || k === 11 ? 4 : 0);
    for (let j = 0; j < len; j++) {
      const y = deck + 8 + j, fold = k === 3 || k === 8;
      let c = j < 2 ? R.maroon[3] : fold ? R.maroon[0] : k < 2 ? R.maroon[2] : R.maroon[1];
      if (j > 12 && j < 22 && k > 2 && k < 9 && (j === 13 || j === 21 || k === 3 || k === 8 || (j === 17 && k > 4 && k < 7))) c = R.lamp[1];
      b.set(bx, y, c, MAT.CLOTH, 4, 0);
    }
  }
  // ---- court: two broken column drums (anchors for the pennant strings) ----
  for (const [cx, hgt, w] of [[786, 74, 18], [1100, 46, 18]]) {
    for (let y = G.FLOOR - hgt; y < G.FLOOR; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, brokenTop = G.FLOOR - hgt + Math.round(Math.abs(u - 0.3) * 9 + (hash2(seed + cx, x >> 1) % 3));
      if (y < brokenTop) continue;
      const drum = (y - (G.FLOOR - hgt)) % 22 === 0;
      b.set(cx + x, y, drum ? S[0] : u < 0.3 ? S[1] : u > 0.75 ? S[2] : S[1], M, 3 + Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * 5, 0, (2 * u - 1) * 0.8, 0);
    }
    box(b, cx - 3, G.FLOOR - 6, w + 6, 6, S[2], M, 6); for (let x = -3; x < w + 3; x++) b.set(cx + x, G.FLOOR - 6, S[3], M, 7, 0);
  }

  // ---- Descent Gate wall: battered tower face; dark above the forge's reach (R4-fix V1) ----
  const GX = G.GATE_X0;
  const nearForge = (x, y) => (Math.hypot(x - G.FORGE_X, (y - (G.FLOOR - 20)) * 1.2) < 128 ? R.warm : S);
  stone(b, GX, 232, G.PXW - GX, G.FLOOR - 232, seed + 40, { mat: M, base: (x, y) => (y < 392 ? 1 : 2), rampOf: nearForge, max: 3, min: 0, bw: 32, bh: 14, mask: (x, y) => {
    const top = 246 + Math.round((fbm(seed + 41, Math.floor(x / 8) * 8, 0, 24, 2) - 0.5) * 22) - (x > GX + 70 ? 14 : 0);
    return y >= top && x >= GX + Math.round((G.FLOOR - y) * 0.06);
  } });
  for (let x = GX; x < G.PXW; x++) for (let y = 228; y < 262; y++) if (b.covered(x, y) && !b.covered(x, y - 1)) { b.set(x, y, S[2], M, 4, 0); }
  for (let x = GX - 12; x < GX + 84; x++) {
    const out = Math.max(0, GX - x), lift = out > 8 ? 2 : out > 3 ? 1 : 0;
    for (let k = 0; k < 12; k++) { if (k > 7 && out > 0) continue; b.set(x, 226 + k - lift, k === 0 ? R.iron[1] : k === 6 || ((x + (k < 6 ? 0 : 3)) % 7 === 0) ? S[0] : S[1], M, 5, 0); }
  }
  crack(b, GX + 30, 270, 46, seed + 72, S[0], M); crack(b, GX + 118, 300, 38, seed + 73, S[0], M);
  const g49 = NL[48]; niche(b, g49.x, g49.y, g49, seed + 48);

  // ---- the Smithy Under the Stair (R4-fix C3 / X1): stair side wall, doorway, masks, rack, forge ----
  // side wall under the six treads (the treads themselves are one-way tiles, painted on the play plane)
  for (let i = 0; i < G.STAIR_N; i++) {
    const [sx, sy] = stairTread(i);
    stone(b, sx, sy + 5, 16, G.FLOOR - sy - 5, seed + 44, { mat: M, base: 1, rampOf: nearForge, max: 2, min: 0, bw: 24, bh: 12 });
    for (let y = sy + 5; y < G.FLOOR; y++) if (y < sy + 21) b.set(sx, y, S[2], M, 4, 0);                   // the riser's lit edge (moon side)
  }
  // a dark doorway in the gate wall at the head of the stair (the way up to the Rim Walk)
  const [, topY] = stairTread(G.STAIR_N - 1);
  for (let y = topY - 34; y < topY; y++) for (let x = GX + 3; x < GX + 25; x++) {
    const ax = x + 0.5 - (GX + 14), ay = y - (topY - 23), d = ay > 0 ? Math.abs(ax) : Math.hypot(ax, ay);
    if (d < 8.5) b.set(x, y, S[0], M, 0, 0); else if (d < 11) b.set(x, y, ay <= 0 && ((Math.atan2(ay, ax) * 5) | 0) % 2 ? S[1] : S[2], M, 5, 0);
  }
  for (let x = GX + 2; x < GX + 26; x++) { b.set(x, topY, S[3], M, 6, 0); b.set(x, topY + 1, S[1], M, 5, 0); }
  // mask wall: eight masks at 8 px in two rows, on pegs (bone; one cracked, one a blank oval waiting for a face)
  for (let k = 0; k < 8; k++) {
    const mx = GX + 6 + (k % 4) * 12 + (k > 3 ? 5 : 0), my = topY + 13 + (k > 3 ? 13 : 0), blank = k === 6;
    for (let yy = 0; yy < 9; yy++) for (let xx = 0; xx < 7; xx++) {
      const dx = xx - 3, dy = yy - 4;
      if ((dx * dx) / 12.3 + (dy * dy) / 19 > 1) continue;
      let c = dx < -1 || (dy < -2 && dx < 1) ? R.bone[2] : dx > 1 || dy > 2 ? R.bone[0] : R.bone[1];   // dim: nothing here may out-value the hero's mask (LOCK 6.4)
      if (!blank && yy === 3 && (xx === 1 || xx === 2 || xx === 4 || xx === 5)) c = S[0];                 // eye slits
      if (!blank && k % 3 === 1 && yy === 6 && xx > 1 && xx < 5) c = S[0];                                 // some have a mouth
      if (k === 2 && xx === 4 && yy < 3) c = R.bone[0];                                                    // a crack
      b.set(mx + xx, my + yy, c, MAT.BONE, 5, 0);
    }
    b.set(mx + 3, my - 1, R.iron[1], M, 5, 0);
  }
  // weapon rack against the stair wall (S3-hub #6, 48 px): a timber frame, three shafts leaning in it
  const RX = G.RACK_X;
  for (const px of [RX, RX + 44]) for (let y = G.FLOOR - 34; y < G.FLOOR; y++) { b.set(px, y, WD[2], M, 6, 0); b.set(px + 1, y, WD[1], M, 6, 0); b.set(px + 2, y, WD[0], M, 5, 0); }
  for (const ry of [G.FLOOR - 30, G.FLOOR - 13]) for (let x = RX - 1; x < RX + 48; x++) { b.set(x, ry, WD[3], M, 7, 0); b.set(x, ry + 1, WD[1], M, 7, 0); b.set(x, ry + 2, WD[0], M, 6, 0); }
  for (const [ox, lean, len, head] of [[10, 3, 50, 0], [22, -2, 44, 1], [34, 4, 54, 2]]) {
    for (let k = 0; k < len; k++) { const x = RX + ox + Math.round((k / len) * lean), y = G.FLOOR - 1 - k; b.set(x, y, k % 9 === 4 ? WD[1] : WD[2], M, 7, 0); }
    const hx = RX + ox + lean, hy = G.FLOOR - len;
    if (head === 0) { for (let k = 0; k < 7; k++) { b.set(hx, hy - k, R.iron[3], MAT.METAL, 8, 0); if (k > 1 && k < 5) b.set(hx + 1, hy - k, R.iron[2], MAT.METAL, 8, 0); } }                       // spear
    else if (head === 1) { for (let k = -3; k <= 3; k++) { b.set(hx + k, hy, R.iron[2], MAT.METAL, 8, 0); b.set(hx + k, hy - 1, k < 0 ? R.iron[3] : R.iron[2], MAT.METAL, 8, 0); } b.set(hx - 3, hy + 1, R.iron[1], MAT.METAL, 8, 0); b.set(hx + 3, hy + 1, R.iron[1], MAT.METAL, 8, 0); }   // rake / hammer head
    else { for (let k = 0; k < 6; k++) for (let j = 0; j <= (k < 4 ? k >> 1 : 5 - k); j++) b.set(hx + 1 + j, hy - k, j === 0 ? R.iron[3] : R.iron[2], MAT.METAL, 8, 0); }   // hooked blade
  }
  // the forge (S3-hub #4, 64 px tall, 56 wide): a beehive of dressed stone on a hearth, a 28 x 24 arched mouth 8 px
  // off the floor (the hub's dominant warm source, LOCK 4.2), a short flue
  const FX = G.FORGE_X, FW = G.FORGE_W, FH = G.FORGE_H, fTop = G.FLOOR - FH;
  for (let y = fTop; y < G.FLOOR; y++) for (let x = FX - FW / 2 - 2; x < FX + FW / 2 + 2; x++) {
    const dx = x + 0.5 - FX, t = (y - fTop) / FH;
    const hw = y >= G.FLOOR - 8 ? FW / 2 + 1 : t < 0.2 ? 8 : (FW / 2 - 2) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 0.62 - t) / 0.42, 2)));   // flue, dome, hearth slab
    if (Math.abs(dx) > hw) continue;
    const mdx = dx, mdy = y - (G.FLOOR - 8 - 12), md = mdy > 0 ? Math.abs(mdx) : Math.hypot(mdx, mdy * 1.05);   // mouth: springs 12 px over the hearth
    const inMouth = md < 14 && y < G.FLOOR - 8 && y >= G.FLOOR - 32;
    if (inMouth) {
      const e = Math.hypot(mdx * 0.8, (y - (G.FLOOR - 13)) * 1.25);
      const coal = y >= G.FLOOR - 14 && fbm(seed + 46, x, y, 5, 1) > 0.42;
      b.set(x, y, e < 5 ? R.ember[4] : e < 9 ? R.ember[3] : e < 13 ? R.ember[2] : coal ? R.ember[2] : R.ember[1], MAT.SLAG, 1, e < 5 ? 255 : e < 9 ? 190 : e < 13 ? 110 : coal ? 90 : 36, 0, 0);
      continue;
    }
    const ring = md < 17.5 && y < G.FLOOR - 8;
    const course = Math.floor((y - fTop) / 9), bxx = Math.floor((x + (course & 1) * 7) / 13), joint = (y - fTop) % 9 === 0 || (x + (course & 1) * 7) % 13 === 0;
    let c;
    if (y >= G.FLOOR - 8) c = y === G.FLOOR - 8 ? R.warm[3] : y > G.FLOOR - 3 ? S[1] : R.warm[1];                 // hearth slab, lit lip
    else if (ring) c = ((Math.atan2(mdy, mdx) * 6) | 0) % 2 ? R.warm[2] : R.warm[3];                                // voussoirs glow
    else c = joint ? S[0] : (hash3(seed + 47, bxx, course) & 7) === 0 ? S[1] : dx < -hw * 0.5 ? S[3] : S[2];
    b.set(x, y, c, M, ring ? 6 : joint ? 3 : 5, ring ? 24 : 0);
  }
  for (let x = FX - 10; x <= FX + 10; x++) { b.set(x, fTop, S[3], M, 6, 0); b.set(x, fTop - 1, S[2], M, 6, 0); }   // flue cap
  // ---- the Descent: a tall dark arch at the room's end with a lit surround; the waterfall pours across it ----
  const AX = G.ARCH_X;
  for (let y = 404; y < G.FLOOR; y++) for (let x = AX - 30; x < G.PXW; x++) {
    const ax = x + 0.5 - AX, ay = y - 440, d = ay > 0 ? Math.abs(ax) : Math.hypot(ax, ay);
    if (d < 22) b.set(x, y, d > 19.5 ? S[0] : R.sky[0], M, 0, 0);
    else if (d < 27) b.set(x, y, ay <= 0 ? (((Math.atan2(ay, ax) * 5) | 0) % 2 ? R.warm[2] : R.warm[3]) : (y % 14 === 0 ? R.warm[1] : ax < 0 ? R.warm[3] : R.warm[2]), M, 5.5, 0);
  }
  // a brass lantern on an iron bracket over the arch's left haunch: the threshold's own light (its light is a room marker)
  const LX = AX - 31, LY = 416;
  for (let x = LX; x < LX + 7; x++) b.set(x, LY - 9, R.iron[1], MAT.FIXTURE, 6, 0);
  for (let y = LY - 9; y < LY - 3; y++) b.set(LX, y, R.iron[1], MAT.FIXTURE, 6, 0);
  for (let y = 0; y < 8; y++) for (let x = -2; x <= 2; x++) {
    const edge = y === 0 || y === 7 || Math.abs(x) === 2;
    if ((y === 0 || y === 7) && Math.abs(x) === 2) continue;
    b.set(LX + x, LY - 3 + y, edge ? R.lamp[1] : x === 0 && y > 1 && y < 6 ? R.lamp[4] : R.lamp[3], edge ? MAT.FIXTURE : MAT.LAMP, 7, edge ? 0 : x === 0 ? 220 : 150, 0, 0);
  }
  // ---- the waterfall (R4-fix X4: it read as a stone column). On the BACK plane, so the hero stands in FRONT of it:
  // tapered (14 px at the spout, 22 at the foot), ragged sides, three mist steps in 2-3 px vertical streaks with
  // open slits where the wall shows through, and a foam burst at the foot (mist 2-3; nothing here reaches #ffffff)
  const fallH = G.FLOOR - FALL.top, fcx = FALL.x + FALL.w / 2;
  for (let y = FALL.top; y < G.FLOOR + 2; y++) {
    const t = (y - FALL.top) / fallH, hw = 7 + 4 * t + (hash2(seed ^ 0x78, Math.floor(y / 7)) % 3 === 0 ? 1 : 0) - (hash2(seed ^ 0x79, Math.floor((y + 3) / 9)) % 4 === 0 ? 1 : 0);
    for (let x = Math.round(fcx - hw); x < Math.round(fcx + hw); x++) {
      const st = Math.floor((x - FALL.x + 40) / (2 + (hash2(seed ^ 0x77, Math.floor((x - FALL.x + 40) / 5)) & 1))), hs = hash2(seed ^ 0x7a, st);
      if (hs % 7 === 0 && ((y + (hs >> 4)) % 46) < 14 + (hs >> 8) % 12) continue;                               // an open slit in the curtain
      const tone = hs % 9 === 0 ? 3 : hs % 5 < 2 ? 2 : hs % 5 < 4 ? 1 : 0, edge = Math.abs(x + 0.5 - fcx) > hw - 1.5;
      b.set(x, y, R.mist[edge ? 0 : tone], MAT.FX_MOTE, 2, edge ? 12 : 22, 0, 0);
    }
  }
  for (let x = -14; x <= 14; x++) {                                                 // foam burst, 28 x 10
    const hh = Math.round(10 * Math.pow(Math.max(0, 1 - Math.abs(x) / 14.5), 0.6) * (0.6 + 0.4 * fbm(seed + 49, x, 0, 4, 1)));
    for (let k = 0; k < hh; k++) { if ((hash2(seed + 50, x * 31 + k) % 5) === 0) continue; b.set(Math.round(fcx) + x, G.FLOOR - 1 - k, k > hh - 3 ? R.mist[3] : k > hh * 0.4 ? R.mist[2] : R.mist[1], MAT.FX_MOTE, 3, 40, 0, 0); }
  }
  return b;
}

// ---------------------------------------------------------------------------------------------- PLAY
/**
 * Mirror-water body colour by depth below the surface line (darkens with depth, LOCK 4.8). R4-fix C5 / V1: a
 * 3 px bright waterline, then mirror_water 2 down to 30 px (the band the foreground bollards stand against),
 * then step 1: the bottom of the frame is one of the picture's dark masses, not a mid-blue sheet.
 */
const waterAt = (d) => (d < 3 ? R.water[3] : d < 30 ? R.water[2] : R.water[1]);
/** water answers the sky, not the lamps: a little self-light keeps it at its painted value */
const WE = 60;

export function paintPlay(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.STONE), WY = G.WATER_Y;
  // left ruin (collides): dark calm mass, lit right face
  stone(b, 0, 22 * 16, 32, G.PXH - 22 * 16, seed + 1, { base: 1, max: 2, mask: (x, y) => y >= 352 + ((x >> 3) & 1) * 5 + (x < 12 ? 0 : 7) && y < WY });
  for (let y = 364; y < WY; y++) if (b.covered(31, y)) b.set(31, y, S[2], MAT.STONE, 4, 0);
  // quay walkway: flagstones seen edge-on in TWO courses (5 + 7 px) with staggered joints (R4-fix X3, S2-hub #1 / #3):
  // a 1 px lit lip broken by chips every 12-30 px, a calm body, a shadowed foot. The Shore (x < SHORE_X1) is the
  // same floor one tone darker: wet flags under a film (the film itself is on the front plane)
  const jointAt = (x, s, lo, hi) => { let j = 32; while (j + lo <= x) { const n = j + lo + (hash2(seed + s, j) % (hi - lo)); if (n > x) break; j = n; } return j; };
  for (let x = 32; x < G.PXW; x++) {
    const shore = x < G.SHORE_X1, j1 = jointAt(x, 3, 22, 41), j2 = jointAt(x, 13, 26, 47);
    const chipCell = Math.floor(x / 14), chipX = chipCell * 14 + 2 + (hash2(seed + 5, chipCell) % 9), chipW = 1 + (hash2(seed + 15, chipCell) % 3);
    const chip = (hash2(seed + 25, chipCell) & 3) !== 0 && x >= chipX && x < chipX + chipW ? 1 : 0;
    for (let y = G.FLOOR + chip; y < WY; y++) {
      const d = y - G.FLOOR, upper = d < 5, joint = upper ? x === j1 : x === j2;
      const tone = (hash2(seed + 4, upper ? j1 : j2 + 7) & 7) === 0 ? 1 : 0;
      // wet flagstone reflects the sky: mist ramp body (lit lip, calm face), wet_stone foot in the shadow of the lip
      let c;
      if (d === chip) c = R.mist[2];
      else if (d === 5) c = S[1];                                                    // the bed joint between the courses
      else if (d >= 10) c = S[1];
      else if (joint) c = d < 5 ? R.mist[0] : S[0];
      else c = upper ? (tone ? R.mist[0] : R.mist[1]) : (tone || shore ? S[2] : R.mist[0]);
      b.set(x, y, c, MAT.STONE, d === chip ? 5 : joint || d === 5 ? 2.5 : 4, 0);
    }
  }
  // Bo's seat: a dressed coping 3 px proud where the Shore meets the dry quay
  box(b, G.SHORE_X1, G.FLOOR - 3, 14, 3, S[2], MAT.BACKWALL, 5); for (let x = 0; x < 14; x++) b.set(G.SHORE_X1 + x, G.FLOOR - 3, S[3], MAT.BACKWALL, 6, 0);
  // mirror water: dark calm body under one broken bright waterline; sparse ripple dashes (reflections are RENDER's)
  for (let x = 0; x < G.PXW; x++) for (let y = WY; y < G.PXH; y++) {
    if (b.covered(x, y)) continue;
    const d = y - WY + Math.round((fbm(seed + 8, x, y * 5, 60, 2) - 0.5) * 6);
    b.set(x, y, waterAt(Math.max(0, d)), MAT.WATER, 0, WE, 0, 0);
  }
  for (let x = 32; x < G.PXW; x++) if (fbm(seed + 9, x, 0, 9, 2) > 0.42) b.set(x, WY, fbm(seed + 9, x, 0, 9, 2) > 0.6 ? R.mist[1] : R.water[4], MAT.WATER, 0, WE, 0, 0);
  for (let k = 0; k < 150; k++) {
    const y = WY + 3 + Math.floor(rand01(seed + 10, k, 0) ** 1.6 * (G.PXH - WY - 5)), x0 = Math.floor(rand01(seed + 11, k, 0) * G.PXW), len = 5 + Math.floor(rand01(seed + 12, k, 0) * 22);
    for (let x = x0; x < x0 + len; x++) if (b.materialAt(x, y) === MAT.WATER) b.set(x, y, y - WY < 30 ? R.water[3] : R.water[2], MAT.WATER, 0, WE, 0, 0);
  }
  // wooden decks (one-way): gallery planks and the lift shelf
  const plank = (x0, x1, y) => {
    for (let x = x0; x < x1; x++) for (let k = 0; k < 5; k++) {
      const butt = (x - x0) % 48 === 47;
      b.set(x, y + k, k === 0 ? WD[2] : k === 4 ? WD[0] : butt ? WD[0] : fbm(seed + 13, x, k * 9, 16, 2) > 0.6 ? WD[0] : WD[1], MAT.WOOD, 5 - (k === 4 ? 2 : 0), 0);
    }
  };
  plank(22 * 16, 44 * 16, G.DECK);
  // the rope lift (R4-fix X1, S3-hub #7, 48 px): a platform slung on four ropes that meet at a 10 px pulley block
  // under the head beam; the hauling rope runs down the far side to a cleat
  const LX0 = 18 * 16, LY = 27 * 16, PX = LX0 + 24, PY = 310;
  plank(LX0, LX0 + 48, LY);
  for (const cx of [LX0 + 5, LX0 + 37]) for (let k = 0; k < 4; k++) for (let x = 0; x < 6; x++) b.set(cx + x, LY + 5 + k, k === 0 ? WD[1] : WD[0], MAT.WOOD, 4, 0);   // cross battens under the deck
  for (const ex of [LX0 + 3, LX0 + 44]) for (let k = 0; k <= LY - PY - 5; k++) { const t = k / (LY - PY - 5), x = Math.round(ex + (PX - ex) * t), y = LY - k; b.set(x, y, k % 5 === 0 ? WD[1] : WD[2], MAT.ROPE, 5, 0); }
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {                    // pulley block: iron cheeks, a wooden sheave
    const d = Math.hypot(x, y);
    if (d > 5.3) continue;
    b.set(PX + x, PY + y, d > 4 ? R.iron[1] : d < 1.2 ? R.iron[2] : (x + y) % 3 === 0 ? WD[1] : WD[2], MAT.FIXTURE, 6, 0);
  }
  for (let y = 301; y < PY - 5; y++) { b.set(PX, y, R.iron[1], MAT.FIXTURE, 6, 0); b.set(PX + 1, y, R.iron[0], MAT.FIXTURE, 6, 0); }   // the hook it hangs from
  for (let y = PY + 2; y < G.FLOOR - 14; y++) b.set(LX0 + 52, y, y % 5 === 2 ? WD[1] : WD[2], MAT.ROPE, 5, 0);                           // hauling rope
  for (let x = PX + 4; x <= LX0 + 52; x++) b.set(x, PY + 2 - Math.round(((x - PX - 4) / (LX0 + 48 - PX)) * 0), WD[2], MAT.ROPE, 5, 0);
  for (let k = 0; k < 5; k++) { b.set(LX0 + 50 + k, G.FLOOR - 14, R.iron[2], MAT.FIXTURE, 6, 0); if (k === 2) for (let j = 1; j < 14; j++) b.set(LX0 + 52, G.FLOOR - 14 + j, R.iron[1], MAT.FIXTURE, 6, 0); }   // cleat post
  box(b, LX0 - 2, 296, 52, 5, WD[1], MAT.BACKWALL, 5); for (let x = 0; x < 52; x++) b.set(LX0 - 2 + x, 296, WD[2], MAT.BACKWALL, 6, 0);   // lift head beam
  // lower-storey cloister posts stand on the play plane (no collision: the hero walks in front)
  for (let k = 0; k <= NICHE.bays; k++) {
    const px = Math.min(G.CLO_X1 - NICHE.post, G.CLO_X0 + k * NICHE.bayW);
    for (let y = G.DECK + 8; y < G.FLOOR - 9; y++) for (let x = 0; x < NICHE.post; x++) {
      const grain = fbm(seed + 14 + k, x * 5, y, 14, 2) > 0.62;
      b.set(px + x, y, x === 0 ? R.warm[2] : x === NICHE.post - 1 || grain ? R.warm[0] : R.warm[1], MAT.WOOD, 6, 0);
    }
  }
  // the smithy stair's six treads (one-way tiles): a 5 px slab with the quay's lit lip and a shadowed underside
  for (let i = 0; i < G.STAIR_N; i++) {
    const [sx, sy] = stairTread(i);
    for (let x = 0; x < 16; x++) for (let k = 0; k < 5; k++) b.set(sx + x, sy + k, k === 0 ? R.mist[2] : k === 4 ? S[0] : x === 0 ? R.mist[1] : x === 15 ? S[1] : R.mist[0], MAT.STONE, k === 0 ? 5 : 4, 0);
  }
  // the floor slot the waterfall pours into (Descent Gate)
  for (let x = FALL.x - 1; x < FALL.x + FALL.w + 1; x++) { b.set(x, G.FLOOR, R.sky[0], MAT.STONE, 1, 0); b.set(x, G.FLOOR + 1, S[0], MAT.STONE, 1, 0); }
  return b;
}

// ---------------------------------------------------------------------------------------------- FRONT
export function paintFront(seed) {
  const b = new PixelBuf(G.PXW, G.PXH, MAT.FOLIAGE);
  // the Shore's film (R4-fix P4: it was one full-width mirror_water 4 stripe): four broken ripple dashes of 20-60 px
  // on mirror_water 3, lying on the wet flags, each with a pale leading end
  for (const [x0, len] of [[38, 44], [92, 58], [160, 30], [198, 22]]) for (let x = x0; x < x0 + len; x++) {
    if (fbm(seed + 1, x, 0, 6, 1) > 0.72) continue;
    b.set(x, G.FLOOR - 1, x - x0 < 4 ? R.mist[1] : R.water[3], MAT.WATER, 0, 60, 0, 0);
    if (x - x0 > 6 && x - x0 < len - 8 && fbm(seed + 2, x, 3, 9, 1) > 0.5) b.set(x, G.FLOOR, R.water[3], MAT.WATER, 0, 60, 0, 0);
  }
  // lichen lips on the walkway edge (2-3 px, in patches) and drips / root threads 4-10 px long under it every
  // 40-80 px (R4-fix X3). Cool, on the mist ramp: the hub has no green
  for (let x = 34; x < G.PXW - 50; x++) {
    const n = fbm(seed + 2, x, 0, 30, 2);
    if (n > 0.6) {
      const th = n > 0.68 ? 3 : 2;
      for (let k = 0; k < th; k++) b.set(x, G.FLOOR + k, k === 0 ? R.mist[1] : R.mist[0], MAT.FOLIAGE, 6, 0, 0, -0.4);
    }
    const cell = Math.floor(x / 58), dx = cell * 58 + 8 + (hash2(seed + 4, cell) % 40);
    if (x === dx) { const len = 4 + (hash2(seed + 5, cell) % 7); for (let k = 0; k < len; k++) b.set(x + (k > len * 0.6 && (cell & 1) ? 1 : 0), G.FLOOR + 3 + k, k === len - 1 ? R.mist[1] : R.mist[0], MAT.FOLIAGE, 5, 0); }
  }
  // reeds at the Shore's left end
  for (let i = 0; i < 9; i++) {
    const x = 36 + i * 4 + (hash2(seed + 6, i) % 3), h = 10 + (hash2(seed + 7, i) % 16), lean = (hash2(seed + 8, i) % 3) - 1;
    for (let k = 0; k < h; k++) b.set(x + Math.round((k / h) ** 2 * lean * 4), G.FLOOR - 1 - k, k > h - 3 ? R.mist[1] : R.mist[0], MAT.FOLIAGE, 5, 0);
  }
  // gallery balustrade (in front of whoever walks the gallery): slim posts, one rail, a lit top edge; one 24 px span
  // has collapsed and its rail hangs by one end (R4-fix C2: the deck line was ruler-straight)
  const B0 = 22 * 16, B1 = 44 * 16 - 100, GAP0 = B0 + 132;
  for (let x = B0; x < B1; x++) {
    if (x >= GAP0 && x < GAP0 + 24) continue;
    b.set(x, G.DECK - 13, WD[2], MAT.BACKWALL, 7, 0); b.set(x, G.DECK - 12, WD[0], MAT.BACKWALL, 7, 0);
    if ((x - B0) % 16 === 2) for (let y = G.DECK - 11; y < G.DECK; y++) { b.set(x, y, WD[1], MAT.BACKWALL, 7, 0); b.set(x + 1, y, WD[0], MAT.BACKWALL, 7, 0); }
  }
  for (let k = 0; k < 20; k++) { const x = GAP0 + k, y = G.DECK - 13 + Math.round(k * 0.62); b.set(x, y, WD[2], MAT.BACKWALL, 7, 0); b.set(x, y + 1, WD[0], MAT.BACKWALL, 7, 0); }
  // Kaal's anvil on its stump (S3-hub #5, 22 px), in front of whoever walks past the forge
  const AX = G.ANVIL_X, AY = G.FLOOR;
  for (let y = 0; y < 10; y++) for (let x = 3; x < 17; x++) b.set(AX + x, AY - 10 + y, y === 0 ? WD[3] : x < 5 ? WD[2] : x > 14 ? WD[0] : (x * 3 + y) % 7 === 0 ? WD[0] : WD[1], MAT.BACKWALL, 6, 0);   // stump
  const ANV = ['....##############....', '.#####################', '######################', '..##################..', '......##########......', '.......########.......', '......##########......', '....##############....'];
  ANV.forEach((row, j) => { for (let i = 0; i < 22; i++) if (row[i] === '#') b.set(AX - 1 + i, AY - 18 + j, j === 1 ? R.iron[3] : j === 0 || i < 6 ? R.iron[2] : j > 5 || i > 17 ? R.iron[0] : R.iron[1], MAT.METAL, 7, 0); });
  return b;
}

// ---------------------------------------------------------------------------------------------- FG
export function paintFg(seed) {
  const w = layerExtent(G.PXW, VIEW_W, G.KFG), h = layerExtent(G.PXH, VIEW_H, G.KFG), b = new PixelBuf(w, h, MAT.FG_SILHOUETTE);
  const ink = R.sky[0], M = MAT.FG_SILHOUETTE, oy = Math.floor(G.CAM_COURT.y * G.KFG);
  const P = (x, y) => b.set(x, y, ink, M, 0, 0);
  // bollards and a sagging 2 px rope along the bottom (S1 shots; LOCK 5.3 budget 8-15% with the corner pieces)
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
  // R4-fix C5: the solid band is only the last 6 px, with 2-3 px bumps every 20-40 px (it was 13 px of one flat
  // colour: a letterbox bar, LOCK 5.5). The bollards and the rope now stand against lit water.
  for (let x = 0; x < w; x++) {
    const cell = Math.floor(x / 30), bx = cell * 30 + (hash2(seed + 4, cell) % 18), bw2 = 5 + (hash2(seed + 14, cell) % 7), bump = x >= bx && x < bx + bw2 ? 2 + (hash2(seed + 24, cell) & 1) - (x === bx || x === bx + bw2 - 1 ? 1 : 0) : 0;
    for (let y = oy + 354 - bump; y < h; y++) P(x, y);
  }
  // Two BROKEN piers (R4-fix C1 / C4; blind-ab "frames nothing"; fresh-observer "covers the player"): a mass hanging
  // from above down to about y 200 with a corbelled, ragged break, a 2 px chain and a dead lamp in the gap, and a
  // stump from y 316 down. The hero's band (y 200-316) stays open, so the pier frames the mood shots without
  // sweeping a full-height bar across the play area as the camera moves. About 60% of the old dark mass.
  const pier = (x0, wd, o = {}) => {
    const brk = oy + (o.brk ?? 200), stump = oy + (o.stump ?? 316);
    for (let x = -8; x < wd + 8; x++) {
      const u = x / wd, inner = x >= 0 && x < wd;
      // upper mass: corbels step out toward the picture near the break, the break itself is a ragged diagonal
      const low = brk - Math.round(Math.abs(u - 0.35) * 26) + Math.round((fbm(seed + 5, x0 + x, 0, 7, 2) - 0.5) * 12) - (inner ? 0 : 30 + Math.abs(x < 0 ? x : x - wd) * 5);
      for (let y = 0; y < low; y++) { if (!inner && y < low - 34) continue; P(x0 + x, y); }
      // stump: wider at the foot, broken top
      const top = stump + Math.round(Math.abs(u - 0.6) * 18) + Math.round((fbm(seed + 6, x0 + x, 3, 6, 2) - 0.5) * 9) + (inner ? 0 : 20 + Math.abs(x < 0 ? x : x - wd) * 3);
      for (let y = top; y < h; y++) P(x0 + x, y);
    }
    const cx = x0 + Math.round(wd * 0.62);                                         // the chain and the dead lamp
    for (let y = brk - 12; y < brk + 34; y++) { P(cx + ((y >> 2) & 1), y); if ((y & 3) === 0) P(cx + 1 - ((y >> 2) & 1), y); }
    for (let y = 0; y < 12; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) <= (y < 2 ? 2 : y < 9 ? 4 : 10 - y + 1)) P(cx + x, brk + 34 + y);
  };
  pier(Math.floor(G.CAM_SHORE.x * G.KFG) - 6, 46); pier(Math.floor(G.CAM_COURT.x * G.KFG) - 4, 42);
  // hanging eave fragments in the upper corners: a FINITE broken beam slung on two chains, tattered cloth
  // under it. The foreground scrolls 1.3x in y, so anything filled up to the layer top becomes a slab
  // when the camera rises (gallery, look-up); only the 1-2 px chains run up out of the frame
  const eave = (x0, x1, drop, taper = 0.7, drips = null) => {
    for (let x = x0; x < x1; x++) {
      const t = (x - x0) / (x1 - x0), d = Math.round(drop * (1 - t * taper) + (fbm(seed + 6, x, 0, 12, 2) - 0.5) * 10);
      const thick = 20 + Math.round((fbm(seed + 10, x, 0, 30, 2) - 0.5) * 8) - (x - x0 < 6 ? 6 - (x - x0) : x1 - x < 9 ? Math.round((9 - (x1 - x)) * 1.2) : 0);
      for (let y = oy + d - Math.max(2, thick); y < oy + d; y++) P(x, y);
      if ((hash2(seed + 7, x >> 3) % 5) === 0 && (x & 7) < 5) { const len = 8 + (hash2(seed + 8, x >> 3) % 26); for (let k = 0; k < len - ((x & 7) * 3 % 7); k++) P(x, oy + d + k); }
      for (const [dx, dl] of drips ?? []) if (x >= x0 + dx && x < x0 + dx + 3) for (let k = 0; k < dl - Math.abs(x - x0 - dx - 1) * 3; k++) P(x, oy + d + k);
    }
    for (const cx of [x0 + 14, x1 - 22]) for (let y = 0; y < oy + drop; y++) { P(cx + ((y >> 2) & 1), y); if ((y & 3) === 0) P(cx + 1 - ((y >> 2) & 1), y); }
  };
  const sx = Math.floor(G.CAM_SHORE.x * G.KFG), cxo = Math.floor(G.CAM_COURT.x * G.KFG);
  eave(sx + 70, sx + 250, 34);
  eave(sx + 420, sx + 540, 30);
  // R4-fix C1: the Shore framing's top-right corner hangs 40-48 px (it was 24) with three drips of 12-20 px
  eave(sx + 516, sx + 664, 46, 0.08, [[22, 16], [64, 20], [112, 13]]);
  eave(cxo + 36, cxo + 170, 26);
  for (const cx of [cxo + 560, cxo + 598]) {
    const len = 60 + (hash2(seed + 9, cx) % 70);
    for (let y = 0; y < oy + len; y++) { P(cx + ((y >> 2) & 1), y); if ((y & 3) === 0) P(cx + 1 - ((y >> 2) & 1), y); }
    for (let y = 0; y < 9; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y - 4) < 6) P(cx + x, oy + len + y);
  }
  return b;
}
