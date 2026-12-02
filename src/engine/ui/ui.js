// UI kit: draws into the renderer's HUD list (640x360 screen px, painter's order, unlit,
// unsnapped). Everything here uses ui/hero ramp colours only, so HUD pixels stay on the runtime
// palette of every realm (determinism gate: every `final` pixel is on the palette).
//
// What it bakes once (atlas group 'static'):
//   - font sheets: body + small as white masks (tinted per draw), display as pre-shaded carved
//     glyphs in several styles (a back pass with outline + drop shadow, then the face);
//   - combining-mark glyphs (ā ī ñ ḷ ...), icons (icons.js), heart-light orbs (one per radius),
//     Bayer dither veils (4/16/64 px tiles, 15 levels) for palette-safe fades and dimming;
//   - logos: any string in the display face, Scale3x-upscaled and bevel-shaded (title screen).
// Per frame it only pushes HUD instances. Text layouts are cached per (face, string), so
// drawing the same strings every frame does not allocate.
//
// Techniques from the Emberwick digests (content §6, engine §7): ASCII-art fonts, outline and
// shadow drawn first, typewriter, panels with corner ornaments, logo by Scale3x + outline rings +
// banded fill. Code is original.
//
// Owner: SHELL. Browser module (needs the renderer), not DOM-free. API: ARCHITECTURE §9.

import { PixelBuf } from '../art/pixelbuf.js';
import { MAT } from '../art/materials.js';
import { rampAt, rampColors } from '../art/palette.js';
import { bakeArt } from '../art/registry.js';
import { hash2 } from '../core/rng.js';
import { FONTS, MARK_GLYPHS, MARK_WHERE, resolveChar, wrap as wrapText, measure as measureText } from './font.js';
import { ICONS, registerIcons } from './icons.js';

/** Named UI colours (all from palette ramps). */
export const UIC = Object.freeze({
  ink0: rampAt('ui.panel_ink', 0), ink1: rampAt('ui.panel_ink', 1), ink2: rampAt('ui.panel_ink', 2), ink3: rampAt('ui.panel_ink', 3),
  dim: rampAt('ui.panel_text', 0), text: rampAt('ui.panel_text', 1), bright: rampAt('ui.panel_text', 2),
  grey: rampAt('ui.fading_grey', 0),
  pearl: rampAt('ui.pickup_pearl', 1), pearlDim: rampAt('ui.pickup_pearl', 0),
  gold0: rampAt('ui.light_earth_yellow', 0), gold: rampAt('ui.light_earth_yellow', 1), gold2: rampAt('ui.light_earth_yellow', 2),
  cyan0: rampAt('hero.soul_cyan', 0), cyan1: rampAt('hero.soul_cyan', 1), cyan: rampAt('hero.soul_cyan', 2), cyan3: rampAt('hero.soul_cyan', 3), cyan4: rampAt('hero.soul_cyan', 4),
  red0: rampAt('ui.hp_red', 0), red: rampAt('ui.hp_red', 1), red2: rampAt('ui.hp_red', 2),
  bone: rampAt('ui.light_wind_white', 1),
});

/** The Five Lights (boon patrons) -> ramp names. */
export const LIGHT_RAMPS = Object.freeze({ sky: 'ui.light_sky_blue', wind: 'ui.light_wind_white', fire: 'ui.light_fire_red', water: 'ui.light_water_green', earth: 'ui.light_earth_yellow' });

/** Carved display styles: [shadow, face, highlight] ramp steps + outline colour. */
const DISPLAY_STYLES = Object.freeze({
  stone: { ramp: 'ui.light_wind_white', outline: rampAt('ui.panel_ink', 0), drop: rampAt('ui.panel_ink', 0) },
  gold: { ramp: 'ui.light_earth_yellow', outline: rampAt('ui.panel_ink', 0), drop: rampAt('ui.panel_ink', 0) },
  cyan: { ramp: 'hero.soul_cyan', steps: [1, 2, 3], outline: rampAt('ui.panel_ink', 0), drop: rampAt('ui.panel_ink', 0) },
  ember: { ramp: 'ui.light_fire_red', outline: rampAt('ui.panel_ink', 0), drop: rampAt('ui.panel_ink', 0) },
  wrath: { ramp: 'ui.wrath', steps: [1, 2, 3], outline: rampAt('ui.panel_ink', 0), drop: rampAt('ui.panel_ink', 0) },
});

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const WHITE = 0xffffff;
const ALIGN = { left: 0, center: 1, right: 2 };

/**
 * @typedef {import('../render/atlas.js').Region} Region
 * @typedef {{ reg: Region, back: Region | null, x: number, y: number, line: number, si: number }} Item
 * @typedef {{ w: number, h: number, lineW: number[], items: Item[], face: string }} Layout
 */

/**
 * @param {ReturnType<typeof import('../render/renderer.js').createRenderer>} renderer
 */
export function createUI(renderer) {
  const atlas = renderer.atlas, hud = renderer.hud;

  // ---- font sheets ----------------------------------------------------------------------------
  /** @type {Record<string, Map<string, Region>>} */
  const glyphRegions = { small: new Map(), body: new Map() };
  /** @type {Record<string, Map<string, { face: Region, back: Region }>>} */
  const displayRegions = {};
  /** @type {Map<string, Region>} */
  const markRegions = new Map();

  /** Pack 1-bit glyphs into one white sheet; regions are offsets into the sheet. */
  function bakeMaskSheet(key, entries) {
    let W = 0, H = 0;
    for (const [, g] of entries) { W += g.w + 1; H = Math.max(H, g.h); }
    const sheet = new PixelBuf(Math.max(1, W), Math.max(1, H), MAT.UI);
    let x = 0;
    const pos = [];
    for (const [ch, g] of entries) {
      for (let y = 0; y < g.h; y++) for (let gx = 0; gx < g.w; gx++) if (g.bits[y * g.w + gx]) sheet.set(x + gx, y, WHITE, MAT.UI, 0, 0, 0, 0);
      pos.push([ch, x, g]); x += g.w + 1;
    }
    const reg = atlas.add(key, sheet, 'static');
    const out = new Map();
    for (const [ch, gx, g] of pos) out.set(ch, { page: reg.page, x: reg.x + gx, y: reg.y, w: Math.max(1, g.w), h: Math.max(1, g.h), key: `${key}:${ch}` });
    return out;
  }
  for (const id of ['small', 'body']) glyphRegions[id] = bakeMaskSheet(`ui.font.${id}`, [...FONTS[id].glyphs]);
  for (const [k, v] of bakeMaskSheet('ui.font.marks', [...MARK_GLYPHS])) markRegions.set(k, v);

  /** Display glyphs: a shaded face and a back (1 px outline + drop shadow) per style. */
  function bakeDisplay(style) {
    const st = DISPLAY_STYLES[style];
    const steps = st.steps ?? [0, 1, 2];
    const c0 = rampAt(st.ramp, steps[0]), c1 = rampAt(st.ramp, steps[1]), c2 = rampAt(st.ramp, steps[2]);
    const entries = [...FONTS.display.glyphs];
    let W = 0, H = 0;
    for (const [, g] of entries) { W += g.w + 4; H = Math.max(H, g.h + 3); }
    const face = new PixelBuf(W, H, MAT.UI), back = new PixelBuf(W, H, MAT.UI);
    let x = 0;
    const pos = [];
    for (const [ch, g] of entries) {
      const on = (gx, gy) => gx >= 0 && gy >= 0 && gx < g.w && gy < g.h && g.bits[gy * g.w + gx] === 1;
      // back: drop shadow (+1,+2) then outline ring, both offset by the 1 px outline margin
      for (let gy = -1; gy <= g.h; gy++) for (let gx = -1; gx <= g.w; gx++) {
        if (on(gx, gy)) continue;
        let ring = false;
        for (let dy = -1; dy <= 1 && !ring; dy++) for (let dx = -1; dx <= 1; dx++) if (on(gx + dx, gy + dy)) { ring = true; break; }
        if (ring) back.set(x + 1 + gx, 1 + gy, st.outline, MAT.UI, 0, 0, 0, 0);
      }
      for (let gy = 0; gy < g.h; gy++) for (let gx = 0; gx < g.w; gx++) if (on(gx, gy)) {
        if (!back.covered(x + 2 + gx, 3 + gy)) back.set(x + 2 + gx, 3 + gy, st.drop, MAT.UI, 0, 0, 0, 0);
      }
      // face: incised V-groove look; lit where the stroke faces up/left, shadowed down/right
      for (let gy = 0; gy < g.h; gy++) for (let gx = 0; gx < g.w; gx++) {
        if (!on(gx, gy)) continue;
        const up = on(gx, gy - 1), left = on(gx - 1, gy), down = on(gx, gy + 1), right = on(gx + 1, gy);
        let c = c1;
        if (!down || !right) c = c0;
        else if (!up || !left) c = c2;
        face.set(x + 1 + gx, 1 + gy, c, MAT.UI, 0, 0, 0, 0);
      }
      pos.push([ch, x, g]);
      x += g.w + 4;
    }
    const rf = atlas.add(`ui.font.display.${style}.face`, face, 'static');
    const rb = atlas.add(`ui.font.display.${style}.back`, back, 'static');
    const out = new Map();
    for (const [ch, gx, g] of pos) {
      out.set(ch, {
        face: { page: rf.page, x: rf.x + gx, y: rf.y, w: g.w + 2, h: g.h + 2 },
        back: { page: rb.page, x: rb.x + gx, y: rb.y, w: g.w + 3, h: g.h + 3 },
      });
    }
    displayRegions[style] = out;
  }
  for (const s of Object.keys(DISPLAY_STYLES)) bakeDisplay(s);

  // ---- icons ------------------------------------------------------------------------------------
  registerIcons();
  /** @type {Map<string, Region>} */
  const iconRegions = new Map();
  for (const id of Object.keys(ICONS)) iconRegions.set(id, atlas.add(`ui.${id}`, bakeArt(`ui.${id}`, {}, 1), 'static'));

  // ---- dither veils (palette-safe fades and dimming) --------------------------------------------
  const VEIL_SIZES = [64, 16, 4];
  /** @type {Region[][]} [sizeIndex][level 1..15] */
  const veils = VEIL_SIZES.map(() => []);
  VEIL_SIZES.forEach((S, si) => {
    for (let L = 1; L <= 15; L++) {
      const b = new PixelBuf(S, S, MAT.UI);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (BAYER[(y & 3) * 4 + (x & 3)] < L) b.set(x, y, UIC.ink0, MAT.UI, 0, 0, 0, 0);
      veils[si][L] = atlas.add(`ui.veil.${S}.${L}`, b, 'static');
    }
  });

  // ---- heart-light orbs: one per radius, dithered soul-cyan discs (never scaled) --------------
  const ORB_MAX = 16;
  /** @type {Region[]} */
  const orbs = [];
  for (let r = 2; r <= ORB_MAX; r++) {
    const S = r * 2 + 1, b = new PixelBuf(S, S, MAT.UI);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - r, dy = y - r, t = Math.sqrt(dx * dx + dy * dy) / (r + 0.5);
      if (t > 1) continue;
      const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      let step = -1;
      if (t <= 0.18) step = 4;
      else if (t <= 0.42) step = 3;
      else if (t <= 0.62) step = th < (0.62 - t) / 0.2 + 0.35 ? 3 : 2;
      else if (t <= 0.8) step = 2 - (th < (t - 0.62) / 0.18 ? 1 : 0);
      else step = th < (1 - t) / 0.2 ? 0 : -1;
      if (step >= 0) b.set(x, y, rampAt('hero.soul_cyan', step), MAT.UI, 0, 0, 0, 0);
    }
    orbs[r] = atlas.add(`ui.orb.${r}`, b, 'static');
  }
  // glow discs in each Light's own ramp (boon cards), radius 13
  /** @type {Record<string, Region>} */
  const glows = {};
  for (const [light, rn] of Object.entries(LIGHT_RAMPS)) {
    const R = 13, S = R * 2 + 1, b = new PixelBuf(S, S, MAT.UI);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - R, dy = y - R, t = Math.sqrt(dx * dx + dy * dy) / (R + 0.5);
      if (t > 1) continue;
      const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const step = t <= 0.35 ? 2 : t <= 0.6 ? (th < (0.6 - t) / 0.25 ? 2 : 1) : t <= 0.8 ? (th < (0.8 - t) / 0.2 ? 1 : 0) : (th < (1 - t) / 0.35 ? 0 : -1);
      if (step >= 0) b.set(x, y, rampAt(rn, step), MAT.UI, 0, 0, 0, 0);
    }
    glows[light] = atlas.add(`ui.glow.${light}`, b, 'static');
  }
  // socket for the orb: a dark dithered disc
  const SOCK = ORB_MAX + 3;
  /** @type {Region} */ let socketReg;
  {
    const S = SOCK * 2 + 1, b = new PixelBuf(S, S, MAT.UI);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - SOCK, dy = y - SOCK, d = Math.sqrt(dx * dx + dy * dy);
      if (d > SOCK + 0.3) continue;
      const th = BAYER[(y & 3) * 4 + (x & 3)];
      const c = d > SOCK - 1.2 ? UIC.ink3 : d > SOCK - 2.2 ? UIC.ink0 : th < 10 ? UIC.ink0 : UIC.ink1;
      b.set(x, y, c, MAT.UI, 0, 0, 0, 0);
    }
    socketReg = atlas.add('ui.orb.socket', b, 'static');
  }

  // ---- layouts (cached) -------------------------------------------------------------------------
  // One Map per face (and per display style), keyed by the string itself, so a cache hit builds no
  // key string: drawing the same text every frame allocates nothing.
  /** @type {Record<string, Map<string, Layout>>} */
  const layoutCache = { small: new Map(), body: new Map() };
  for (const st of Object.keys(DISPLAY_STYLES)) layoutCache[`display.${st}`] = new Map();
  const MAX_LAYOUTS = 1024;
  const cacheFor = (faceId, style) => (faceId === 'display' ? layoutCache[`display.${style}`] ?? layoutCache['display.stone'] : layoutCache[faceId] ?? layoutCache.body);

  /** @param {string} str @param {string} faceId @param {string} style display style */
  function layout(str, faceId, style = 'stone') {
    const cache = faceId === 'display' ? (style === 'stone' ? DSTONE : cacheFor(faceId, style)) : faceId === 'body' ? BODYC : faceId === 'small' ? SMALLC : cacheFor(faceId, style);
    let L = cache.get(str);
    if (L) return L;
    if (cache.size >= MAX_LAYOUTS) cache.clear();
    const face = FONTS[faceId];
    const items = [], lineW = [];
    let x = 0, line = 0, maxW = 0, si = 0;
    for (const ch of str) {
      const here = si; si += ch.length;
      if (ch === '\n') { lineW.push(Math.max(0, x - 1)); maxW = Math.max(maxW, x - 1); x = 0; line++; continue; }
      const r = resolveChar(face, ch);
      if (!r || ch === ' ') { x += face.space + 1; continue; }
      const g = r.base;
      if (faceId === 'display') {
        const d = displayRegions[style].get(r.key);
        if (d) items.push({ reg: d.face, back: d.back, x: x - 1, y: line * face.lineH - 1, line, si: here });
      } else {
        const reg = glyphRegions[faceId].get(r.key);
        if (reg) items.push({ reg, back: null, x, y: line * face.lineH, line, si: here });
        for (const m of r.marks) {
          const mg = MARK_GLYPHS.get(m), mr = markRegions.get(m);
          if (!mg || !mr) continue;
          const mx = x + Math.floor((g.w - mg.w) / 2);
          const my = MARK_WHERE[m] === 'above' ? g.top - 1 - mg.h : face.cap + 1;
          items.push({ reg: mr, back: null, x: mx, y: line * face.lineH + my, line, si: here });
        }
      }
      x += g.w + 1;
    }
    lineW.push(Math.max(0, x - 1)); maxW = Math.max(maxW, x - 1);
    L = { w: Math.max(0, maxW), h: line * face.lineH + face.cap, lineW, items, face: faceId };
    cache.set(str, L);
    return L;
  }
  const DSTONE = layoutCache['display.stone'], BODYC = layoutCache.body, SMALLC = layoutCache.small;

  /** wrap results: face -> maxW -> string -> wrapped string (no key building on a hit) @type {Map<string, Map<number, Map<string, string>>>} */
  const wrapped = new Map();
  let wrappedN = 0;
  function wrapCached(str, faceId, maxW) {
    let byW = wrapped.get(faceId);
    if (!byW) { byW = new Map(); wrapped.set(faceId, byW); }
    let m = byW.get(maxW);
    if (!m) { m = new Map(); byW.set(maxW, m); }
    let s = m.get(str);
    if (s === undefined) { if (wrappedN >= MAX_LAYOUTS) { wrapped.clear(); wrappedN = 0; return wrapCached(str, faceId, maxW); } s = wrapText(str, faceId, maxW).join('\n'); m.set(str, s); wrappedN++; }
    return s;
  }

  // ---- drawing -----------------------------------------------------------------------------------
  /**
   * Positional text (allocation-free once the string's layout is cached).
   * @param {string} str @param {number} x @param {number} y top of the first line's cap height
   * @param {'small'|'body'|'display'} faceId @param {number} color tint for small/body (display: ignored)
   * @param {number} shadow colour or -1 @param {number} outline colour or -1 @param {number} align 0 left 1 center 2 right
   * @param {number} maxChars typewriter limit (code units), -1 = all @param {string} style display style
   * @returns {number} width
   */
  function print(str, x, y, faceId = 'body', color = UIC.bright, shadow = UIC.ink0, outline = -1, align = 0, maxChars = -1, style = 'stone') {
    const L = layout(str, faceId, style);
    const items = L.items, n = items.length;
    x = Math.round(x); y = Math.round(y);
    if (faceId === 'display') {
      for (let i = 0; i < n; i++) { const it = items[i]; if (maxChars >= 0 && it.si >= maxChars) break; if (it.back) hud.sprite(it.back, x + it.x + lineOff(L, it.line, align), y + it.y, false, WHITE); }
      for (let i = 0; i < n; i++) { const it = items[i]; if (maxChars >= 0 && it.si >= maxChars) break; hud.sprite(it.reg, x + it.x + lineOff(L, it.line, align), y + it.y, false, WHITE); }
      return L.w;
    }
    if (outline >= 0) {
      for (let i = 0; i < n; i++) {
        const it = items[i]; if (maxChars >= 0 && it.si >= maxChars) break;
        const gx = x + it.x + lineOff(L, it.line, align), gy = y + it.y;
        hud.sprite(it.reg, gx - 1, gy, false, outline); hud.sprite(it.reg, gx + 1, gy, false, outline);
        hud.sprite(it.reg, gx, gy - 1, false, outline); hud.sprite(it.reg, gx, gy + 1, false, outline);
      }
    }
    if (shadow >= 0) {
      for (let i = 0; i < n; i++) { const it = items[i]; if (maxChars >= 0 && it.si >= maxChars) break; hud.sprite(it.reg, x + it.x + lineOff(L, it.line, align) + 1, y + it.y + 1, false, shadow); }
    }
    for (let i = 0; i < n; i++) { const it = items[i]; if (maxChars >= 0 && it.si >= maxChars) break; hud.sprite(it.reg, x + it.x + lineOff(L, it.line, align), y + it.y, false, color); }
    return L.w;
  }
  /** @param {Layout} L @param {number} line @param {number} align */
  function lineOff(L, line, align) {
    if (align === 0) return 0;
    const lw = L.lineW[line] ?? 0;
    return align === 1 ? -Math.floor(lw / 2) : -lw;
  }

  /** Fill a rect with a dither level (1..15) of panel ink, or solid ink at 16. x, y snap to 4 px. */
  function dither(x, y, w, h, level) {
    if (level <= 0) return;
    if (level >= 16) { hud.rect(x, y, w, h, UIC.ink0); return; }
    const x0 = Math.floor(x / 4) * 4, y0 = Math.floor(y / 4) * 4;
    const x1 = Math.ceil((x + w) / 4) * 4, y1 = Math.ceil((y + h) / 4) * 4;
    for (let yy = y0; yy < y1;) {
      const rows = y1 - yy;
      const sy = rows >= 64 ? 0 : rows >= 16 ? 1 : 2, S = VEIL_SIZES[sy];
      for (let xx = x0; xx < x1;) {
        const cols = x1 - xx;
        const sx = Math.max(sy, cols >= 64 ? 0 : cols >= 16 ? 1 : 2), T = VEIL_SIZES[sx];
        // a tile is square: use the smaller of the row/column sizes, step by it
        if (T === S) { hud.sprite(veils[sx][level], xx, yy, false, WHITE); xx += T; }
        else { for (let k = 0; k < S; k += T) hud.sprite(veils[sx][level], xx, yy + k, false, WHITE); xx += T; }
      }
      yy += S;
    }
  }

  const ui = {
    UIC, FONTS,
    print,
    layout,
    /**
     * ARCHITECTURE §9 text(). Options object allocates if built per frame: keep it in a constant.
     * @param {string} str @param {number} x @param {number} y
     * @param {{ font?: 'small'|'body'|'display', color?: number, align?: 'left'|'center'|'right', shadow?: number|null, outline?: number|null, maxW?: number, max?: number, style?: string }} [o]
     */
    text(str, x, y, o = {}) {
      const face = o.font ?? 'body';
      const s = o.maxW ? wrapCached(str, face, o.maxW) : str;
      return print(s, x, y, face, o.color ?? UIC.bright, o.shadow === null ? -1 : (o.shadow ?? UIC.ink0), o.outline == null ? -1 : o.outline, ALIGN[o.align ?? 'left'] ?? 0, o.max ?? -1, o.style ?? 'stone');
    },
    /** @param {string} str @param {'small'|'body'|'display'} [font] */
    measure: (str, font = 'body') => { const m = measureText(str, font); return { w: m.w, h: m.h }; },
    /** Word-wrap at set time; returns the wrapped string (lines joined by '\n'). */
    wrap: (str, font, maxW) => wrapCached(str, font, maxW),
    dither,
    /** Full-screen palette-safe fade: level 0 (clear) .. 16 (solid panel ink). */
    veil(level) { dither(0, 0, 640, 360, level | 0); },

    /**
     * Panel with a painted 1 px frame, an inner bevel and corner knots.
     * @param {number} x @param {number} y @param {number} w @param {number} h @param {string} [style] 'ink' | 'plate' | 'light:<fire|...>'
     */
    panel(x, y, w, h, style = 'ink') {
      x = Math.round(x); y = Math.round(y);
      if (style === 'plate') {
        // a dark band whose ends feather out in dither steps, gold rules top and bottom
        const feather = 24;
        for (let i = 0; i < 6; i++) { const lv = 14 - i * 2; dither(x - feather + i * 4, y, 4, h, lv); dither(x + w + feather - 4 - i * 4, y, 4, h, lv); }
        hud.rect(x, y, w, h, UIC.ink1);
        hud.rect(x - 8, y, w + 16, 1, UIC.gold0); hud.rect(x - 8, y + h - 1, w + 16, 1, UIC.gold0);
        hud.rect(x + 8, y, w - 16, 1, UIC.gold); hud.rect(x + 8, y + h - 1, w - 16, 1, UIC.gold);
        return;
      }
      hud.rect(x + 1, y + 1, w, h, UIC.ink0);              // drop shadow
      hud.rect(x, y, w, h, UIC.ink3);                      // frame
      hud.rect(x + 1, y + 1, w - 2, h - 2, UIC.ink0);      // inner dark line
      hud.rect(x + 2, y + 2, w - 4, h - 4, UIC.ink1);      // fill
      hud.rect(x + 2, y + 2, w - 4, 1, UIC.ink2);          // top bevel
      const knot = iconRegions.get('knot');
      if (knot && w >= 12 && h >= 12) {
        hud.sprite(knot, x - 1, y - 1, false, WHITE); hud.sprite(knot, x + w - 2, y - 1, false, WHITE);
        hud.sprite(knot, x - 1, y + h - 2, false, WHITE); hud.sprite(knot, x + w - 2, y + h - 2, false, WHITE);
      }
    },
    /** Thin rule with knot ends. */
    rule(x, y, w, color = UIC.ink3) { hud.rect(x, y, w, 1, color); hud.rect(x - 1, y - 1, 1, 3, color); hud.rect(x + w, y - 1, 1, 3, color); },

    /**
     * Value bar with an optional lagging "fading" segment.
     * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} value @param {number} max
     * @param {{ fill?: string, fading?: number }} [o] fill: ramp name with >= 3 steps
     */
    bar(x, y, w, h, value, max, o = BAR_DEFAULT) { barP(x, y, w, h, value, max, o.fill ?? 'ui.hp_red', o.fading ?? -1); },
    barP,

    /** @param {string} id @param {number} x @param {number} y @param {{ tint?: number }} [o] */
    icon(id, x, y, o) { const r = iconRegions.get(id); if (r) hud.sprite(r, x, y, false, o?.tint ?? WHITE); return r; },
    iconRegion: (id) => iconRegions.get(id),

    /**
     * The hero's heart-light (WORLD_BIBLE pillar 2: health is the radius of the heart-light).
     * An orb whose radius follows HP in a dark socket, the heart-ember at its centre, a thin wick
     * bar with the recently-lost segment in fading grey, and the numbers.
     * @param {number} x left @param {number} y top @param {number} hp @param {number} maxHp @param {number} lagHp @param {number} tick
     */
    heartLight(x, y, hp, maxHp, lagHp, tick) {
      const cx = x + SOCK, cy = y + SOCK;
      hud.sprite(socketReg, x, y, false, WHITE);
      const f = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
      let r = hp <= 0 ? 0 : Math.max(2, Math.round(2 + (ORB_MAX - 2) * f));
      if (hp > 0 && f < 0.3 && ((tick >> 3) & 1) === 1) r = Math.max(2, r - 1);   // low-light gutter
      if (r >= 2) hud.sprite(orbs[r], cx - r, cy - r, false, WHITE);
      const heart = iconRegions.get(hp > 0 ? 'heart' : 'heart_out');
      if (heart) hud.sprite(heart, cx - (heart.w >> 1), cy - (heart.h >> 1), false, WHITE);
      const bx = x + SOCK * 2 + 4, by = cy - 3, bw = 72;
      barP(bx, by, bw, 4, hp, maxHp, 'hero.soul_cyan', lagHp);
      print(numStr(Math.max(0, Math.ceil(hp))), bx, by + 7, 'small', f < 0.3 ? UIC.red2 : UIC.text, UIC.ink0, -1, 0, -1, 'stone');
      const nw = layout(numStr(Math.max(0, Math.ceil(hp))), 'small').w;
      print('/', bx + nw + 2, by + 7, 'small', UIC.dim, UIC.ink0, -1, 0, -1, 'stone');
      print(numStr(maxHp), bx + nw + 6, by + 7, 'small', UIC.dim, UIC.ink0, -1, 0, -1, 'stone');
    },

    /**
     * Vertical menu. items: strings; disabled: bitmask. The pointer is a small flame.
     * @param {string[]} items @param {number} x centre x (align 1) or left x @param {number} y @param {number} sel
     * @param {number} [align] @param {number} [tick] @param {number} [disabled] @param {number} [lineH]
     */
    menu(items, x, y, sel, align = 1, tick = 0, disabled = 0, lineH = 14) {
      const ptr = iconRegions.get('pointer_flame');
      for (let i = 0; i < items.length; i++) {
        const yy = y + i * lineH;
        const off = (disabled >> i) & 1;
        const col = off ? UIC.grey : i === sel ? UIC.bright : UIC.dim;
        print(items[i], x, yy, 'body', col, UIC.ink0, -1, align, -1, 'stone');
        if (i === sel && ptr) {
          const w = layout(items[i], 'body').w;
          const lx = align === 1 ? x - (w >> 1) : align === 2 ? x - w : x;
          const bob = (tick >> 4) & 1;
          hud.sprite(ptr, lx - 10 - bob, yy, false, WHITE);
          hud.sprite(ptr, lx + w + 5 + bob, yy, true, WHITE);
        }
      }
    },

    /**
     * Choice card (boon pick). card = makeCard(...) (pre-wrapped at set time).
     * @param {number} x @param {number} y @param {number} w @param {number} h @param {Card} card @param {boolean} selected @param {number} tick
     */
    card(x, y, w, h, card, selected, tick) {
      const rampName = LIGHT_RAMPS[card.light] ?? 'ui.light_wind_white';
      const c0 = rampAt(rampName, 0), c1 = rampAt(rampName, 1), c2 = rampAt(rampName, 2);
      if (selected) y -= 3;
      hud.rect(x + 2, y + 3, w, h, UIC.ink0);                                   // shadow
      hud.rect(x, y, w, h, selected ? c2 : c0);                                 // frame
      hud.rect(x + 1, y + 1, w - 2, h - 2, UIC.ink0);
      hud.rect(x + 2, y + 2, w - 4, h - 4, UIC.ink1);
      // header: the Light's glow behind its icon (dithered, never a figure)
      dither(x + 4, y + 4, w - 8, 36, 10);
      hud.rect(x + 4, y + 39, w - 8, 1, c0);
      const glow = glows[card.light] ?? glows.wind;
      const bob = selected && ((tick >> 4) & 1) ? 1 : 0;
      hud.sprite(glow, x + (w >> 1) - 13, y + 22 - 13 - bob, false, WHITE);
      const ic = iconRegions.get(card.light);
      if (ic) hud.sprite(ic, x + (w >> 1) - (ic.w >> 1), y + 22 - (ic.h >> 1) - bob, false, WHITE);
      print(card.title, x + (w >> 1), y + 46, 'body', c2, UIC.ink0, -1, 1, -1, 'stone');
      print(card.rarity, x + (w >> 1), y + 59, 'small', c1, UIC.ink0, -1, 1, -1, 'stone');
      hud.rect(x + 12, y + 68, w - 24, 1, UIC.ink3);
      print(card.body, x + 8, y + 74, 'body', UIC.text, UIC.ink0, -1, 0, -1, 'stone');
      if (selected) {
        const k = iconRegions.get('corner');
        if (k) { hud.sprite(k, x - 3, y - 3, false, WHITE); hud.sprite(k, x + w, y - 3, true, WHITE); }
      }
    },
    /** Pre-wrap a card's text (set time). @returns {Card} */
    makeCard(title, body, light, rarity, w = 120) { return { title, body: wrapCached(body, 'body', w - 16), light, rarity }; },

    /**
     * Dialogue box with a name plate, a portrait slot and typewriter text.
     * @param {number} x @param {number} y @param {number} w @param {number} h
     * @param {string} speaker @param {string} text pre-wrapped (ui.wrap) @param {number} shown typewriter count (-1 all)
     * @param {string|Region|null} portrait icon id, a 1x actor region (shown at its own size), or null
     * @param {boolean} done @param {number} tick
     */
    dialogue(x, y, w, h, speaker, text, shown, portrait, done, tick) {
      ui.panel(x, y, w, h, 'ink');
      let tx = x + 10;
      if (portrait) {
        const ic = typeof portrait === 'string' ? iconRegions.get(portrait) : portrait;
        const ps = Math.min(h - 12, Math.max(24, (ic ? Math.max(ic.w, ic.h) : 16) + 12));
        const py = y + ((h - ps) >> 1);
        hud.rect(x + 6, py, ps, ps, UIC.ink3); hud.rect(x + 7, py + 1, ps - 2, ps - 2, UIC.ink0);
        dither(x + 8, py + 2, ps - 4, ps - 4, 6);
        if (ic) hud.sprite(ic, x + 6 + (ps >> 1) - (ic.w >> 1), py + (ps >> 1) - (ic.h >> 1), false, WHITE);
        tx = x + ps + 14;
      }
      if (speaker) {
        const sw = layout(speaker, 'body').w;
        ui.panel(tx - 4, y - 9, sw + 12, 15, 'ink');
        print(speaker, tx + 2, y - 5, 'body', UIC.gold2, UIC.ink0, -1, 0, -1, 'stone');
      }
      print(text, tx, y + 10, 'body', UIC.text, UIC.ink0, -1, 0, shown, 'stone');
      if (done && ((tick >> 4) & 1) === 0) { const a = iconRegions.get('arrow_down'); if (a) hud.sprite(a, x + w - 12, y + h - 9, false, WHITE); }
    },

    /** A small toast centred at the top of the screen. */
    toast(str, y = 40) {
      const w = layout(str, 'body').w;
      ui.panel(320 - (w >> 1) - 8, y - 5, w + 16, 17, 'ink');
      print(str, 320, y, 'body', UIC.pearl, UIC.ink0, -1, 1, -1, 'stone');
    },

    /** A key cap with a small-font label (hints). Returns the width used. */
    keycap(label, x, y) {
      const lw = layout(label, 'small').w;
      const w = Math.max(9, lw + 4);
      hud.rect(x + 1, y, w - 2, 8, UIC.ink3); hud.rect(x, y + 1, w, 6, UIC.ink3);
      hud.rect(x + 1, y + 1, w - 2, 5, UIC.ink2); hud.rect(x + 1, y + 6, w - 2, 1, UIC.ink1);
      print(label, x + (w >> 1), y + 1, 'small', UIC.bright, -1, -1, 1, -1, 'stone');
      return w;
    },

    /**
     * Bake a logo: any text in the display face, Scale3x-upscaled, bevel-shaded stone with a
     * soul-cyan ember for '-', two outline rings and a drop shadow. Returns a HUD region.
     * @param {string} text @param {{ scale?: 2|3, key?: string }} [o]
     */
    bakeLogo(text, o = {}) {
      const key = o.key ?? `ui.logo.${text}`;
      const have = atlas.get(key);
      if (have) return have;
      return atlas.add(key, paintLogo(text, o.scale ?? 3), 'static');
    },
    /** Socket + orb radius for a given hp fraction (exposed for checks/info). */
    orbRadius: (f) => (f <= 0 ? 0 : Math.max(2, Math.round(2 + (ORB_MAX - 2) * Math.min(1, f)))),
    stats: () => ({ layouts: Object.values(layoutCache).reduce((a, m) => a + m.size, 0), wrapped: wrappedN, icons: iconRegions.size }),
  };

  /**
   * @param {number} x @param {number} y @param {number} w @param {number} h @param {number} value @param {number} max
   * @param {string} fill ramp name @param {number} fading lagging value (-1 none)
   */
  function barP(x, y, w, h, value, max, fill, fading) {
    const n = rampLen(fill);
    const cLo = rampAt(fill, n >= 4 ? 1 : 0), cMid = rampAt(fill, n >= 4 ? 2 : 1), cHi = rampAt(fill, n >= 4 ? 3 : 2);
    hud.rect(x - 1, y - 1, w + 2, h + 2, UIC.ink3);
    hud.rect(x, y, w, h, UIC.ink0);
    const f = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    const fw = Math.round(w * f);
    if (fading > value && max > 0) {
      const lw = Math.round(w * Math.max(0, Math.min(1, fading / max)));
      if (lw > fw) hud.rect(x + fw, y, lw - fw, h, UIC.grey);
    }
    if (fw > 0) {
      hud.rect(x, y, fw, h, cMid);
      hud.rect(x, y, fw, 1, cHi);
      if (h > 2) hud.rect(x, y + h - 1, fw, 1, cLo);
    }
  }

  return ui;
}

const BAR_DEFAULT = Object.freeze({});
const NUMS = Array.from({ length: 1000 }, (_, i) => String(i));
/** Cached decimal strings (no per-frame allocation for 0..999). @param {number} n */
export const numStr = (n) => (n >= 0 && n < 1000 && Number.isInteger(n) ? NUMS[n] : String(n));
/** @param {string} name */
const rampLen = (name) => rampColors(name).length;

/**
 * @typedef {{ title: string, body: string, light: string, rarity: string }} Card
 */

// ---- logo painter (DOM-free logic, lives here because it is only used by the kit) ------------
/** Scale3x (AdvMAME3x) on a 1-bit mask. */
function scale3x(src, w, h) {
  const W = w * 3, out = new Uint8Array(W * h * 3);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const A = at(x - 1, y - 1), B = at(x, y - 1), C = at(x + 1, y - 1), D = at(x - 1, y), E = at(x, y), F = at(x + 1, y), G = at(x - 1, y + 1), H = at(x, y + 1), I = at(x + 1, y + 1);
    let e0 = E, e1 = E, e2 = E, e3 = E, e4 = E, e5 = E, e6 = E, e7 = E, e8 = E;
    if (B !== H && D !== F) {
      e0 = D === B ? D : E;
      e1 = (D === B && E !== C) || (B === F && E !== A) ? B : E;
      e2 = B === F ? F : E;
      e3 = (D === B && E !== G) || (D === H && E !== A) ? D : E;
      e5 = (B === F && E !== I) || (H === F && E !== C) ? F : E;
      e6 = D === H ? D : E;
      e7 = (D === H && E !== I) || (H === F && E !== G) ? H : E;
      e8 = H === F ? F : E;
    }
    const o = (y * 3) * W + x * 3;
    out[o] = e0; out[o + 1] = e1; out[o + 2] = e2;
    out[o + W] = e3; out[o + W + 1] = e4; out[o + W + 2] = e5;
    out[o + 2 * W] = e6; out[o + 2 * W + 1] = e7; out[o + 2 * W + 2] = e8;
  }
  return out;
}

/**
 * @param {string} text @param {number} scale 2 or 3
 * @returns {PixelBuf}
 */
export function paintLogo(text, scale = 3) {
  const face = FONTS.display;
  // 1-bit mask + an "ember" mask for '-' (the heart between the words)
  let w = 0;
  for (const ch of text) w += ch === ' ' ? face.space + 1 : ((resolveChar(face, ch)?.base.w ?? face.space) + 1);
  w = Math.max(1, w - 1);
  const h = face.cap;
  const mask = new Uint8Array(w * h), ember = new Uint8Array(w * h);
  let x = 0;
  for (const ch of text) {
    if (ch === ' ') { x += face.space + 1; continue; }
    const r = resolveChar(face, ch);
    if (!r) { x += face.space + 1; continue; }
    const g = r.base;
    for (let y = 0; y < Math.min(h, g.h); y++) for (let gx = 0; gx < g.w; gx++) if (g.bits[y * g.w + gx]) { mask[y * w + x + gx] = 1; if (ch === '-') ember[y * w + x + gx] = 1; }
    x += g.w + 1;
  }
  const up = (m) => (scale === 3 ? scale3x(m, w, h) : scale2(m, w, h));
  const M = up(mask), E = up(ember), MW = w * scale, MH = h * scale;
  const PAD = 4;
  const b = new PixelBuf(MW + PAD * 2 + 3, MH + PAD * 2 + 4, MAT.UI);
  const on = (xx, yy) => xx >= 0 && yy >= 0 && xx < MW && yy < MH && M[yy * MW + xx] === 1;
  const ramp = (s) => rampAt('ui.light_wind_white', s);
  const ink0 = rampAt('ui.panel_ink', 0), ink2 = rampAt('ui.panel_ink', 2);
  // drop shadow and outline rings first (painter's order inside the buffer)
  for (let yy = -3; yy < MH + 3; yy++) for (let xx = -3; xx < MW + 3; xx++) {
    if (on(xx, yy)) continue;
    let d = 9;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (on(xx + dx, yy + dy)) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
    if (d === 1) b.set(xx + PAD, yy + PAD, ink0, MAT.UI, 0, 0, 0, 0);
    else if (d === 2) b.set(xx + PAD, yy + PAD, ink2, MAT.UI, 0, 0, 0, 0);
    else if (on(xx - 2, yy - 3)) b.set(xx + PAD, yy + PAD, ink0, MAT.UI, 0, 0, 0, 0);
  }
  for (let yy = 0; yy < MH; yy++) for (let xx = 0; xx < MW; xx++) {
    if (!on(xx, yy)) continue;
    const isEmber = E[yy * MW + xx] === 1;
    // bevel: distance to the edge along up/left and down/right
    let dTL = 9, dBR = 9;
    for (let k = 1; k <= 3; k++) {
      if (dTL === 9 && (!on(xx - k, yy) || !on(xx, yy - k))) dTL = k;
      if (dBR === 9 && (!on(xx + k, yy) || !on(xx, yy + k))) dBR = k;
    }
    let c;
    if (isEmber) {
      c = dBR <= 1 ? rampAt('hero.soul_cyan', 1) : dTL <= 1 ? rampAt('hero.soul_cyan', 4) : rampAt('hero.soul_cyan', 3);
      b.set(xx + PAD, yy + PAD, c, MAT.UI, 0, 0, 0, 0);
      continue;
    }
    // banded fill: lighter at the top of each letter row, darker toward the base (carved light)
    const band = yy / MH;
    if (dBR <= 1) c = ramp(0);
    else if (dTL <= 1) c = ramp(2);
    else if (dBR === 2) c = ((xx + yy) & 1) ? ramp(0) : ramp(1);
    else c = band > 0.62 && ((xx ^ yy) & 1) === 0 && band > 0.78 ? ramp(0) : ramp(1);
    // weathering: a few chipped pixels and a hairline crack, seeded by position (deterministic)
    const hsh = hash2(xx * 7 + 3, yy * 13 + 1) & 1023;
    if (dTL > 1 && dBR > 2 && hsh < 40) c = ramp(0);
    b.set(xx + PAD, yy + PAD, c, MAT.UI, 0, 0, 0, 0);
  }
  return b;
}

function scale2(src, w, h) {
  const W = w * 2, out = new Uint8Array(W * h * 2);
  for (let y = 0; y < h * 2; y++) for (let x = 0; x < W; x++) out[y * W + x] = src[(y >> 1) * w + (x >> 1)];
  return out;
}
