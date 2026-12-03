// Run art painted in code (WORLD_BIBLE §5 "Each door glows with its reward"): the free-standing reward doors of a
// fork, the lattice that closes them while the room's waves live, the bars across a room's own exit, and the
// reward light that hangs where the day's reward waits. Every pixel is a DESIGN_LOCK ramp step of the ROOM's
// palette set (the frame) or a ui ramp (the light: every realm palette carries the ui ramps), so nothing leaves
// the palette the room is snapped to.
//
//   paintDoor(set, look, ramp, icon, frame)   48 x 72 doorway: posts, lintel, cap, threshold; the opening full of
//                                             the reward's light. look 'bright' = a dazzling field with an edge flare
//                                             and rays past the posts; 'dull' = a soft, sparse, low glow; 'fixed' = between
//   paintLattice(set, rise)                   the closed screen over the opening, raised `rise` px (clipped to the opening)
//   paintBars(set, hPx, rise)                 vertical bars across a side exit `hPx` tall, raised `rise` px
//   paintRewardLight(ramp, icon, frame)       24 x 30: a hanging flame of the reward's light round its glyph
//   DOOR = { w, h, ax, ay, open: [x0, y0, x1, y1] }   anchor = feet (bottom centre) in buffer px
//
// Shapes: the opening's glyph (ICONS) names the reward without words; abstract signs only (WORLD_BIBLE §13 respect
// rules: no figures of any being). Light without outlines (LOCK 2.2: environment art has no outline).
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { RAMPS } from '../../engine/art/palette.js';
import { fbm, rand01 } from '../../engine/core/rng.js';
import { STAGE_BAND } from '../art/preta/stage.js';

export const DOOR = Object.freeze({ w: 64, h: 82, ax: 32, ay: 82, open: Object.freeze([18, 28, 46, 79]) });
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const at = (r, i) => r[Math.max(0, Math.min(r.length - 1, i | 0))];
const luma = (c) => 0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);
/** a Dull doorway's glow: luma x emissive / 255 lands near DULL_GLOW / 255 whatever the ramp (NOT LOCKED) */
const DULL_GLOW = 4000;
/**
 * Emissive of the light pixels (0..255). The light pass adds e x look.emissive (2.2) to the light sum, so a pale field
 * above about 90 lands past 1.0 and snaps to #ffffff (LOCK 3.5; run.mjs run-reserved). The dazzle is the bloom's job.
 * NOT LOCKED.
 */
const EM = Object.freeze({ bright: 92, core: 78, fixed: 64, spill: 70 });
/** the emissive of colour c under a cap: pale colours get less (luma x e stays under K / 255), so none crosses 1.0 */
/**
 * The material of every light pixel (the doorway's field, its spill and rays, the reward light): UNLIT, so it shows
 * exactly its painted ramp step whatever lights it (the door's own light and the room's would push a pale field past
 * 1.0 and snap it to #ffffff, LOCK 3.5). The emissive byte still marks it as a light for the bloom and the views.
 */
const LIGHT_MAT = MAT.FG_SILHOUETTE;
/** index of the highest ramp step with luma <= 170: brighter steps bloom past the palette's top and the snap turns them
 *  into #ffffff (wind, earth) or the hero's #7ff6ff (water's green blooms cyan): run.mjs run-reserved */
const topStep = (L) => { let i = L.length - 1; while (i > 0 && luma(L[i]) > 170) i--; return i; };
const emOf = (c, cap, K = 11000) => Math.min(cap, Math.round(K / Math.max(40, luma(c))));

/** frame ramps per palette set: [stone dark -> light] (5 steps), cap / trim ramp, metal ramp */
const FRAME = Object.freeze({
  // post: the doorway's own body (dark -> light); lit: the lintel's lit top and the posts' inner faces; trim: the cap
  preta: { post: RAMPS['preta.soot'], lit: RAMPS['preta.lamplit_soot'], trim: RAMPS['preta.rust_copper'], metal: RAMPS['hero.implement_iron'], mat: MAT.WOOD, cap: 'roof', lo: 2 },
  naraka: { post: RAMPS['naraka.iron'], lit: RAMPS['naraka.ash'], trim: RAMPS['naraka.moon_steel'] ?? RAMPS['naraka.iron'], metal: RAMPS['naraka.iron'], mat: MAT.METAL, cap: 'spikes', lo: 2 },
  deva: { post: RAMPS['deva.marble_ivory'], lit: RAMPS['deva.marble_ivory'], trim: RAMPS['deva.antique_gold'], metal: RAMPS['deva.antique_gold'], mat: MAT.MARBLE, cap: 'lotus', lo: 1 },
  wheel: { post: RAMPS['wheel.wheel_lacquer'], lit: RAMPS['wheel.spoke_vermilion'], trim: RAMPS['wheel.antique_gold'], metal: RAMPS['wheel.antique_gold'], mat: MAT.WOOD, cap: 'roof', lo: 1 },
  hub: { post: RAMPS['hub.wet_stone'], lit: RAMPS['hub.lamplit_stone'], trim: RAMPS['hub.faded_maroon'], metal: RAMPS['hero.implement_iron'], mat: MAT.STONE, cap: 'roof', lo: 2 },
});
export const frameSet = (set) => FRAME[set] ?? FRAME.preta;

/** 11 x 11 glyphs, one per reward kind ('#' = mark) */
export const ICONS = Object.freeze({
  boon: ['     #     ', '  #  #  #  ', '   # # #   ', '    ###    ', '#  #####  #', ' ######### ', '#  #####  #', '    ###    ', '   # # #   ', '  #  #  #  ', '     #     '],
  elite: ['     #     ', '    ###    ', '   #####   ', '#  #####  #', '## ##### ##', '###########', ' ######### ', '  #######  ', '   #####   ', '    ###    ', '     #     '],
  union: ['           ', '  ###  ### ', ' #   ##   #', '#   #  #   ', '#   #  #   ', '#   #  #   ', ' #   ##   #', '  ###  ### ', '           ', '           ', '           '],
  joss: ['###########', '#         #', '# ####### #', '# #     # #', '# #  #  # #', '# # ### # #', '# #  #  # #', '# #     # #', '# ####### #', '#         #', '###########'],
  heal: ['     #     ', '    ###    ', '    ###    ', '   #####   ', '  #######  ', '  #######  ', ' ######### ', ' ######### ', ' ######### ', '  #######  ', '   #####   '],
  shop: ['     #     ', '###########', '#    #    #', '#    #    #', '##   #   ##', '###  #  ###', '     #     ', '     #     ', '     #     ', '   #####   ', '  #######  '],
  rest: ['    # #    ', '   #   #   ', '    # #    ', '   #   #   ', '           ', '###########', ' ######### ', '  #######  ', '   #####   ', '  #     #  ', ' #       # '],
  offering: ['  #  #  #  ', '  #  #  #  ', '  #  #  #  ', '  #  #  #  ', '  #  #  #  ', '  #  #  #  ', ' ######### ', '###########', ' ######### ', '  #######  ', '           '],
  mask: ['   #####   ', '  #######  ', ' ######### ', ' ##  #  ## ', ' ######### ', ' ######### ', '  #######  ', '  ### ###  ', '   #####   ', '    ###    ', '           '],
  boss: ['    ###    ', '  ##   ##  ', ' #  ###  # ', '#  #   #  #', '# #  #  # #', '# # ### # #', '# #  #  # #', '#  #   #  #', ' #  ###  # ', '  ##   ##  ', '    ###    '],
  none: ['           ', '           ', '           ', '           ', '           ', '     #     ', '           ', '           ', '           ', '           ', '           '],
});
const iconAt = (icon, x, y) => { const g = ICONS[icon] ?? ICONS.none; return y >= 0 && y < 11 && x >= 0 && x < 11 && g[y][x] === '#'; };

/** is (x, y) inside the doorway's opening (a round-shouldered arch)? */
function inOpening(x, y) {
  const [x0, y0, x1, y1] = DOOR.open;
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return false;
  const r = 7, cxL = x0 + r, cxR = x1 - 1 - r, cy = y0 + r;
  if (y < cy && x < cxL) return Math.hypot(x - cxL, y - cy) <= r + 0.3;
  if (y < cy && x > cxR) return Math.hypot(x - cxR, y - cy) <= r + 0.3;
  return true;
}

/**
 * A free-standing reward doorway.
 * @param {string} set palette set of the room ('preta' | 'naraka' | 'deva' | 'wheel' | 'hub')
 * @param {'bright'|'dull'|'fixed'} look @param {string} rampName the reward's light ramp (ui.*)
 * @param {string} icon a key of ICONS @param {number} [frame] 0 | 1 (the flare's shimmer)
 */
export function paintDoor(set, look, rampName, icon, frame = 0) {
  const F = frameSet(set), L = RAMPS[rampName] ?? RAMPS['ui.pickup_pearl'], pearl = RAMPS['ui.pickup_pearl'];
  const b = new PixelBuf(DOOR.w, DOOR.h, F.mat);
  const [ox0, oy0, ox1, oy1] = DOOR.open, cx = (ox0 + ox1 - 1) / 2;
  const seed = 0x0d00 + (set.length * 31);
  // ---- the light in the opening --------------------------------------------------------------------------------
  for (let y = oy0; y < oy1; y++) for (let x = ox0; x < ox1; x++) {
    if (!inOpening(x, y)) continue;
    const u = Math.abs(x - cx) / ((ox1 - ox0) / 2), v = (y - oy0) / (oy1 - oy0);
    const edge = !inOpening(x - 1, y) || !inOpening(x + 1, y) || !inOpening(x, y - 1);
    const n = fbm(seed + frame * 7, x, y + frame * 3, 9, 2);
    const ix = Math.round(x - cx + 5), iy = Math.round(y - (oy0 + 20));
    let c, e;
    if (look === 'bright') {
      // a dazzling field (S8 #18): the Light's middle step at the rim, its top step inside, a pale seam at the core.
      // Never the light pearl and never full emissive under the door's own light: past 1.0 the snap goes to #ffffff
      // (LOCK 3.5; run.mjs run-reserved measures it)
      const core = u < 0.22 + 0.1 * Math.sin(v * 9 + frame * 2) || (u < 0.42 && bay(x, y) < 0.42 - u);
      const rim = u > 0.78 || !inOpening(x - 2, y) || !inOpening(x + 2, y) || !inOpening(x, y - 2);
      // the field's top is the ramp's highest step that is not near white (wind's f4f1e8 is: it would snap to #ffffff)
      const T = topStep(L);
      c = rim ? at(L, Math.max(0, T - 1)) : at(L, T); e = emOf(c, core ? EM.core : EM.bright);
      if (core && T < L.length - 1 && luma(L[T + 1]) <= 190 && bay(x, y) < 0.22) c = at(L, T + 1);                 // a sparse brighter seam (no clusters: they bloom)
      if (edge) { c = at(L, Math.max(0, T - 1)); e = emOf(c, EM.bright); }
      if (iconAt(icon, ix, iy)) { c = at(L, 0); e = 40; }                                  // the sign, cut dark into the light
    } else if (look === 'dull') {
      // a soft low glow: the darkest step, a sparse middle step that thickens toward the threshold
      // the glow's strength is set per colour so every Dull door is equally soft (a pale ramp gets less emissive)
      const t = 0.15 + 0.55 * v + (n - 0.5) * 0.3 - u * 0.25;
      c = bay(x, y) < t ? at(L, 1) : at(L, 0);
      if (edge) c = at(L, 1);
      if (iconAt(icon, ix, iy)) c = at(L, L.length - 1);                                    // the sign, lit faintly in the haze
      e = Math.min(150, Math.round(DULL_GLOW / Math.max(40, luma(c))) * (iconAt(icon, ix, iy) ? 2 : 1));
    } else {
      const t = 0.55 + 0.35 * v - u * 0.3 + (n - 0.5) * 0.2;
      c = bay(x, y) < t ? at(L, L.length - 1) : at(L, 1); e = emOf(c, EM.fixed, 8500);
      if (edge) { c = at(L, 1); e = emOf(c, EM.fixed, 8500); }
      if (iconAt(icon, ix, iy)) { c = at(L, 0); e = 60; }
    }
    b.set(x, y, c, LIGHT_MAT, 1, e, 0, 0);
  }
  // ---- posts, lintel, cap, threshold ------------------------------------------------------------------------------
  const S = F.post, T = F.lit, top = S.length - 1;
  const stone = (x, y, tone, h) => b.set(x, y, tone, F.mat, h, 0);
  // posts: stacked blocks (one calm tone each, a chamfered joint between), the inner face lit by the opening's light,
  // the outer edge in shade; the joints step so the two posts never read as one mirrored pattern
  for (const [p0, p1, side] of [[ox0 - 6, ox0, 1], [ox1, ox1 + 6, -1]]) {
    let y = oy0 - 2, blk = side > 0 ? 0 : 1;
    while (y < oy1) {
      const bh = 9 + Math.floor(rand01(seed + side, blk, 3) * 6), tone = Math.max(F.lo, top - 1 + (rand01(seed + side, blk, 5) < 0.3 ? -1 : 0));
      for (let yy = y; yy < Math.min(oy1, y + bh); yy++) for (let x = p0; x < p1; x++) {
        if (inOpening(x, yy)) continue;
        const k = (x - p0) / 5, inner = side > 0 ? k > 0.8 : k < 0.2, outer = side > 0 ? k < 0.2 : k > 0.8;
        const joint = yy === y, chamfer = yy === y + 1 && (inner || outer);
        const t = joint ? F.lo - 1 : chamfer ? F.lo : outer ? Math.max(F.lo, tone - 2) : tone + (patchStep(seed, x, yy) > 0 ? 1 : 0);
        stone(x, yy, inner && !joint ? at(T, T.length - 2) : at(S, t), inner ? 6 : outer ? 4 : 5);
      }
      y += bh; blk++;
    }
  }
  // the opening's own rim: its light lies on the inner faces
  for (let y = oy0; y < oy1; y++) for (let x = ox0 - 1; x <= ox1; x++) {
    if (inOpening(x, y) || !(inOpening(x - 1, y) || inOpening(x + 1, y) || inOpening(x, y + 1))) continue;
    if (x < ox0 - 1 || x > ox1) continue;
    // (a lit frame pixel: kept to the Light's dark steps so the light on it cannot take it past the palette's top)
    b.set(x, y, look === 'dull' ? at(S, F.lo) : at(L, look === 'bright' ? Math.min(1, topStep(L)) : 0), F.mat, 6, look === 'bright' ? 40 : 20);
  }
  // lintel (8 rows, 4 px overhang each side) with a lit top edge
  const ly0 = oy0 - 10;
  for (let y = ly0; y < oy0 - 2; y++) for (let x = ox0 - 10; x < ox1 + 10; x++) {
    const top = y === ly0, bot = y === oy0 - 3;
    const lt = y === ly0, lb = y === oy0 - 3;
    stone(x, y, lt ? at(T, T.length - 2) : lb ? at(S, F.lo - 1) : at(S, top - 1 + (patchStep(seed + 9, x, y) < 0 ? -1 : 0) + (((x + y * 3) % 23) === 0 ? -1 : 0)), lt ? 8 : 6);
  }
  // cap: a tiled roof (preta, wheel, hub), iron spikes (naraka), a lotus finial (deva)
  if (F.cap === 'roof') {
    for (let k = 0; k < 6; k++) { const w = 16 + k * 3; for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) stone(x, ly0 - 6 + k, k === 0 ? at(F.trim, 3) : k === 5 ? at(S, 1) : at(F.trim, ((x + 400) % 5 === 0) ? 1 : 2), 7); }
    for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) stone(Math.round(cx + s * (31 + k)), ly0 - 1 - k, at(F.trim, 3), 7);
  } else if (F.cap === 'spikes') {
    for (let i = -3; i <= 3; i++) { const sx = Math.round(cx + i * 6); for (let k = 0; k < 6 - Math.abs(i) % 2 * 2; k++) stone(sx, ly0 - 1 - k, k > 3 ? at(F.trim, 3) : at(F.metal, 3), 7); }
  } else {
    for (let k = 0; k < 7; k++) { const w = k < 3 ? 2 + k : 7 - k; for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) stone(x, ly0 - 1 - k, k === 6 ? at(F.trim, 4) : at(F.trim, 2 + (x === Math.round(cx) ? 1 : 0)), 7); }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) stone(Math.round(cx + s * (8 + k)), ly0 - 1 - (k >> 1), at(F.trim, 2), 6);
  }
  // threshold: a worn step a little wider than the posts
  for (let y = oy1; y < DOOR.h; y++) for (let x = ox0 - 8; x < ox1 + 8; x++) stone(x, y, y === oy1 ? at(S, top) : at(S, F.lo), 4);
  b.deriveNormals({ strength: 0.6 });
  // ---- the edge flare (Bright): the light spills over the threshold in a fan and climbs the posts' inner edges;
  // the renderer's bloom does the rest (the field is HDR emissive). After the normals: these are emitter pixels.
  if (look !== 'dull') {
    const T = topStep(L);
    const reach = look === 'bright' ? 9 : 4;
    for (let y = oy1; y < DOOR.h; y++) {
      const k = y - oy1, half = (ox1 - ox0) / 2 + k * 3;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        if (x < 0 || x >= DOOR.w) continue;
        const u = Math.abs(x - cx) / Math.max(1, half);
        if (bay(x, y + frame) < (1 - u) * (1 - k / reach) * (look === 'bright' ? 1.1 : 0.6)) b.set(x, y, at(L, k === 0 ? T : Math.max(0, T - 1)), LIGHT_MAT, 1, emOf(at(L, k === 0 ? T : Math.max(0, T - 1)), look === 'bright' ? EM.spill : EM.fixed, 7000), 0, 0);
      }
    }
    if (look === 'bright') {
      for (let y = oy0 + 4; y < oy1; y++) for (const x of [ox0 - 1, ox1]) if (((y + frame * 2) % 5) !== 0) b.set(x, y, at(L, T), LIGHT_MAT, 6, emOf(at(L, T), EM.bright), 0, 0);
      // rays (S8 #18): short dashed strokes radiating from the opening's centre past the frame, shifting a step per frame
      const ry = (oy0 + oy1) / 2 - 6;
      for (let a = 0; a < 12; a++) {
        const th = (a / 12) * Math.PI * 2 + 0.13, dx = Math.cos(th), dy = Math.sin(th) * 1.25;
        if (dy > 0.6) continue;                                                            // none into the floor
        for (let r = 0; r < 60; r++) {
          const x = Math.round(cx + dx * r), y = Math.round(ry + dy * r);
          if (x < 0 || y < 0 || x >= DOOR.w || y >= DOOR.h || b.covered(x, y)) continue;
          const t = (r + frame * 2 + a * 3) % 9;
          if (t < 3 && Math.hypot(x - cx, (y - ry) / 1.25) > 22) b.set(x, y, t === 0 ? at(L, T) : at(L, Math.max(0, T - 1)), LIGHT_MAT, 1, emOf(at(L, T), EM.spill, 7000), 0, 0);
        }
      }
    }
  }
  if (set === 'preta' && STAGE_BAND.on) lowerInBand(b, L, F, look);
  return b;
}

/**
 * R9 (change 4, stage band): in a Preta room the doorway stands in the band behind the fighters (floor line to
 * STAGE_BAND.heightPx above it), where a dazzling gold field outshone the Bone Broker fighting in front of it. Its light
 * pixels there lose part of their glow (below); above the band it stays bright. Every preta doorway takes it (the art
 * is shared by the room's kind, not by the room). Its near-black frame posts take one step up (the band's lifted darks).
 */
const DOOR_BAND_GLOW = 0.88;   // R9: the share of its glow a band pixel keeps. Bright 40 -> about 35, over 2.2 x Dull (run.mjs door-art)
function lowerInBand(b, L, F, look) {
  const y0 = DOOR.h - STAGE_BAND.heightPx;
  for (let y = Math.max(0, y0); y < DOOR.h; y++) for (let x = 0; x < DOOR.w; x++) {
    const i = (y * b.w + x) * 4, e = b.data[i + 1];
    if (!b.color[i + 3]) continue;
    const c = (b.color[i] << 16) | (b.color[i + 1] << 8) | b.color[i + 2];
    // the frame's near-black posts take the band's lifted darks: one step up their own ramp (the stage band lifts
    // every dark behind the fighters the same way, art/preta/stage.js)
    if (!e) { liftDark(b, i, c, F.post); continue; }
    // A Dull doorway is already the low glow. A full ramp step down on Bright light dropped its glow from 40 to 24
    // against Dull's 15, and run.mjs door-art requires Bright > 2.2 x Dull (a reward's promise must read): so the light
    // keeps its colour and only DOOR_BAND_GLOW of its emissive (the bloom and the light pass), Bright and fixed only.
    if (look === 'dull' || L.indexOf(c) < 0) continue;
    b.data[i + 1] = Math.round(e * DOOR_BAND_GLOW);
  }
}
/** R9: one step up `ramp` for a pixel on its two darkest steps (the stage band's lifted darks) */
function liftDark(b, i, c, ramp) {
  const k = ramp.indexOf(c);
  if (k < 0 || k > 1) return;
  const c2 = ramp[k + 1];
  b.color[i] = (c2 >> 16) & 255; b.color[i + 1] = (c2 >> 8) & 255; b.color[i + 2] = c2 & 255;
}
/** clustered -1 / 0 / +1 tone (calm masses, never flecks) */
function patchStep(seed, x, y) { const n = fbm(seed >>> 0, x, y, 10, 2); return n > 0.63 ? 1 : n < 0.37 ? -1 : 0; }

/**
 * The closed screen over a doorway's opening: a lattice of the set's wood / metal, raised `rise` px.
 * @param {string} set @param {number} rise 0 (closed) .. 51 (gone)
 */
export function paintLattice(set, rise) {
  const F = frameSet(set), b = new PixelBuf(DOOR.w, DOOR.h, F.mat);
  const [ox0, oy0, ox1, oy1] = DOOR.open;
  for (let y = oy0; y < oy1; y++) for (let x = ox0; x < ox1; x++) {
    if (!inOpening(x, y)) continue;
    const ly = y + rise;                                     // the lattice's own row
    if (ly >= oy1) continue;
    const bar = (x - ox0) % 7 === 3, rail = (ly - oy0) % 11 === 5, diag = ((x + ly) % 11 === 0) && !bar;
    if (!(bar || rail || diag)) continue;
    const c = bar ? at(F.metal, rail ? 3 : 2) : rail ? at(F.metal, 1) : at(F.post, F.lo);
    b.set(x, y, c, F.mat, bar ? 4 : 3, 0);
  }
  // the bottom rail drags on the threshold until the screen lifts
  if (rise === 0) for (let x = ox0; x < ox1; x++) b.set(x, oy1 - 1, at(F.metal, 1), F.mat, 4, 0);
  // R9 (stage band): in a Preta room the closed screen stands in the band behind the fighters; its darkest iron and
  // wood take one step up, as every dark there does (art/preta/stage.js)
  if (set === 'preta' && STAGE_BAND.on) for (let y = Math.max(0, DOOR.h - STAGE_BAND.heightPx); y < DOOR.h; y++) for (let x = 0; x < DOOR.w; x++) {
    const i = (y * b.w + x) * 4; if (!b.color[i + 3]) continue;
    const c = (b.color[i] << 16) | (b.color[i + 1] << 8) | b.color[i + 2];
    liftDark(b, i, c, F.metal.includes(c) ? F.metal : F.post);
  }
  b.deriveNormals({ strength: 0.5 });
  return b;
}

/**
 * Bars across a room's side exit (the door is shut while the waves live). 12 px wide, `hPx` tall; raised `rise` px.
 * @param {string} set @param {number} hPx @param {number} rise
 */
export function paintBars(set, hPx, rise) {
  const F = frameSet(set), b = new PixelBuf(12, hPx, F.mat);
  for (let y = 0; y < hPx - rise; y++) for (let x = 0; x < 12; x++) {
    const ly = y + rise;
    const bar = x % 4 === 1 || x % 4 === 2, rail = ly % 16 === 6 || ly % 16 === 7, tip = ly >= hPx - 3 && bar;
    if (!(bar || rail)) continue;
    const lit = x % 4 === 1;
    b.set(x, y, tip ? at(F.metal, 3) : rail ? at(F.metal, ly % 16 === 6 ? 2 : 1) : at(F.metal, lit ? 2 : 1), F.mat, bar ? 4 : 3, 0);
  }
  b.deriveNormals({ strength: 0.5 });
  return b;
}

export const ORB = Object.freeze({ w: 32, h: 46, ax: 16, ay: 45 });
/**
 * The day's reward, hanging as a light: a petal flame of the reward's ramp round its sign, over a thin wick of
 * motes down to a small lotus-cup on the floor (where it waits). Four frames of breath.
 * @param {string} rampName @param {string} icon @param {number} frame 0..3
 */
export function paintRewardLight(rampName, icon, frame) {
  const L = RAMPS[rampName] ?? RAMPS['ui.pickup_pearl'], pearl = RAMPS['ui.pickup_pearl'], ink = RAMPS['ui.panel_ink'];
  const b = new PixelBuf(ORB.w, ORB.h, LIGHT_MAT);
  const cx = 15.5, cy = 15 + (frame === 1 || frame === 2 ? -1 : 0), R = 12 + (frame === 2 ? 1 : 0);
  for (let y = 0; y < 30; y++) for (let x = 0; x < ORB.w; x++) {
    const dx = (x - cx) / R, dy = (y - cy) / R;
    // a flame: round below, drawn to a point above (the tip sways a pixel with the breath)
    const tip = dy < 0 ? (-dy) * (0.9 + 0.15 * Math.sin(frame * 1.6)) : 0;
    const d = Math.hypot(dx * (1 + tip) + (dy < -0.4 ? (frame === 3 ? 0.08 : frame === 1 ? -0.08 : 0) : 0), dy);
    if (d > 1) continue;
    const ix = x - 10, iy = y - Math.round(cy) + 5;
    let c = d < 0.42 ? at(pearl, 0) : d < 0.72 ? at(L, L.length - 1) : d < 0.88 ? at(L, Math.max(0, L.length - 2)) : bay(x, y + frame) < 0.55 ? at(L, Math.max(0, L.length - 2)) : -1;
    if (c < 0) continue;
    const sign = iconAt(icon, ix, iy) && d < 0.95;
    if (sign) c = at(L, 0);
    b.set(x, y, c, LIGHT_MAT, 2, sign ? 30 : emOf(c, EM.bright), 0, 0);
  }
  // the wick of motes, then the cup it rises from (unlit ink and the ramp's dark step: it sits on the floor)
  for (let k = 0; k < 5; k++) { const y = 30 + k * 2, x = 16 + ((k + frame) % 3) - 1; if (rand01(frame, k, 9) < 0.85) b.set(x, y, at(L, L.length - 1), LIGHT_MAT, 1, 220 - k * 35, 0, 0); }
  for (let y = 41; y < ORB.h; y++) { const hw = y === 41 ? 6 : y === 42 ? 5 : y === 43 ? 4 : 3; for (let x = 16 - hw; x < 16 + hw; x++) b.set(x, y, y === 41 ? at(L, 0) : at(ink, 2 + (x < 16 ? 1 : 0)), y === 41 ? LIGHT_MAT : MAT.STONE, 3, y === 41 ? 120 : 0); }
  return b;
}
