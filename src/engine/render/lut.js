// OKLab palette snap table + its CPU twin. DOM-free (Node checks and lut-worker.js import it).
// Owner: RENDER (R3). The renderer builds these in a module worker (lut-worker.js) and caches them
// per palette key; a cache miss while paused/stepped builds synchronously (same bytes).
// Adapted from the user's pixel-arpg-starter (src/engine/palette.js buildLut/snap/lutStats).
// Changes: palette passed in (one LUT per realm palette), 'nearest' partner mode only (the
// 'ramp' mode needs ramp membership; the RENDER builder may add it), and SELF-PINNING: the cell
// each palette colour quantises to always maps to that colour with weight 0, so an exact
// palette colour can never flip under any dead zone (tools/checks/core.mjs proves it and keeps a
// control that must fail without pinning).
//
// Look values here are priors, NOT verdicts (pixel-lighting-pipeline locked practice):
//   deadZone 0.48  — R4 RENDER, on the lead's instruction to bias the snap to clean entries (R3 lead
//                    note 3: ordered-dither speckle covered whole wall surfaces). Was 0.45, the starter's
//                    blind-A/B verdict on ITS frames and 35-colour palette. Chosen by MEASUREMENT on our
//                    frames, not taste, and with NO blind verdict yet: share of 8x8 blocks that are
//                    speckled (more than a quarter of their pixels differ from all 4 neighbours), final view:
//                    placeholder hub 20.8% -> 1.06% (0.5: 0%), render fixture 2.16% -> 0.09%; isolated pixels
//                    13.8% -> 5.5% and 4.1% -> 1.4%. Our palettes are dense (about 90 colours, nearest
//                    neighbour 0.03-0.04 OKLab apart), so the partner gate hardly matters (0.22 -> 0.08 moved
//                    the fixture's isolated share by 0.01 points) and the dead zone is the lever.
//                    0.5 (no dither at all) is the next candidate for a blind A/B; Emberwick ships 0.08 + pair gating.
//   maxDist 0.22   — the starter's OKLab partner gate. No verdict on Samsara frames yet.
//   hueK 4, hueL 0.5 — R3 FIXER (review F3): below OKLab L = hueL the chroma axes (a, b) weigh up to
//                    1 + hueK times the lightness axis in the nearest/partner search and the dither
//                    projection, so dark lit stone keeps its hue instead of snapping to a darker entry
//                    of another ramp. Chosen by MEASUREMENT, not taste (lit -> final on 5 frames:
//                    fixture hue error 45.7 -> 12.1 deg, pixels off by > 45 deg 47% -> 7%, mean OKLab
//                    error +9%); no blind-A/B verdict yet. hueK 0 = the starter's plain OKLab nearest.
// Override in the page with ?deadzone= ?ditherdist= ?snaphue= ?snaphuel=.

import { oklab } from '../core/math.js';

/** cells per axis; input is quantised to 6 bits per channel */
export const LUT_SIZE = 64;

/** 4x4 Bayer thresholds in (0, 1), index (y & 3) * 4 + (x & 3) */
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export const LUT_DEFAULTS = Object.freeze({ deadZone: 0.48, maxDist: 0.22, pin: true, hueK: 4, hueL: 0.5 });

/** quantise a 0..255 channel to its LUT cell index (same rounding as the GPU: round(c * 63)) */
export const lutCell = (v) => Math.round((Math.max(0, Math.min(255, v)) / 255) * (LUT_SIZE - 1));

/**
 * 64^3 RGBA8 table. Cell (r, g, b) at index ((r*64 + g)*64 + b) holds
 * [nearest palette index, dither partner index, dither weight (0..0.5 stored x2 as 0..255), flags].
 * As a WebGL 3D texture: width = b, height = g, depth = r -> texelFetch(lut, ivec3(b, g, r), 0).
 * flags bit0 = pinned (an exact palette colour's own cell).
 * @param {number[]} palette 0xRRGGBB colours (max 256)
 * @param {{ deadZone?: number, maxDist?: number, pin?: boolean, hueK?: number, hueL?: number }} [opts]
 * @returns {{ lut: Uint8Array, collisions: Array<[number, number]> }}
 *   collisions: pairs of palette indices that quantise to the same cell (cannot both self-snap)
 */
export function buildLut(palette, opts = {}) {
  const { deadZone: dz, maxDist, pin, hueK, hueL } = { ...LUT_DEFAULTS, ...opts };
  const N = LUT_SIZE, P = palette.length;
  if (P < 2 || P > 256) throw new Error(`palette must have 2..256 colours (got ${P})`);
  const lab = new Float64Array(P * 3);
  const tmp = [0, 0, 0];
  for (let i = 0; i < P; i++) {
    const c = palette[i];
    oklab((c >> 16) & 255, (c >> 8) & 255, c & 255, tmp);
    lab[i * 3] = tmp[0]; lab[i * 3 + 1] = tmp[1]; lab[i * 3 + 2] = tmp[2];
  }
  const out = new Uint8Array(N * N * N * 4);
  const step = 255 / (N - 1);
  for (let ri = 0; ri < N; ri++) for (let gi = 0; gi < N; gi++) for (let bi = 0; bi < N; bi++) {
    oklab(ri * step, gi * step, bi * step, tmp);
    const L = tmp[0], A = tmp[1], B = tmp[2];
    // hue weight: 1 at L >= hueL, rising to 1 + hueK at black (dark colours keep their hue)
    const hw = 1 + (hueL > 0 ? hueK * Math.max(0, Math.min(1, (hueL - L) / hueL)) : 0);
    let i1 = 0, d1 = Infinity, i2 = 0, d2 = Infinity;
    for (let p = 0; p < P; p++) {
      const dl = L - lab[p * 3], da = A - lab[p * 3 + 1], db = B - lab[p * 3 + 2];
      const d = dl * dl + hw * (da * da + db * db);
      if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = p; } else if (d < d2) { d2 = d; i2 = p; }
    }
    // project the colour onto the segment nearest -> second nearest
    const ex = lab[i2 * 3] - lab[i1 * 3], ey = lab[i2 * 3 + 1] - lab[i1 * 3 + 1], ez = lab[i2 * 3 + 2] - lab[i1 * 3 + 2];
    const e2 = ex * ex + ey * ey + ez * ez, e2w = ex * ex + hw * (ey * ey + ez * ez);
    let w = 0, partner = i1;
    if (e2 > 0 && Math.sqrt(e2) <= maxDist) {   // the partner gate stays in plain OKLab
      const t = ((L - lab[i1 * 3]) * ex + hw * ((A - lab[i1 * 3 + 1]) * ey + (B - lab[i1 * 3 + 2]) * ez)) / e2w;
      w = Math.max(0, Math.min(0.5, t));
      w = w <= dz ? 0 : ((w - dz) / (0.5 - dz)) * 0.5;
      partner = i2;
    }
    const o = ((ri * N + gi) * N + bi) * 4;
    out[o] = i1; out[o + 1] = partner; out[o + 2] = Math.round(w * 2 * 255); out[o + 3] = 0;
  }
  /** @type {Array<[number, number]>} */
  const collisions = [];
  if (pin) {
    /** @type {Map<number, number>} */
    const owner = new Map();
    for (let p = 0; p < P; p++) {
      const c = palette[p];
      const o = ((lutCell((c >> 16) & 255) * N + lutCell((c >> 8) & 255)) * N + lutCell(c & 255)) * 4;
      if (owner.has(o)) { collisions.push([owner.get(o), p]); continue; }
      owner.set(o, p);
      out[o] = p; out[o + 1] = p; out[o + 2] = 0; out[o + 3] = 1;
    }
  }
  return { lut: out, collisions };
}

/**
 * Snap one colour with ordered dither (the CPU twin of the GPU snap pass).
 * @param {Uint8Array} lut @param {number[]} palette @param {number} r @param {number} g @param {number} b
 * @param {number} x world-anchored x @param {number} y world-anchored y
 * @returns {number} 0xRRGGBB
 */
export function snapColor(lut, palette, r, g, b, x, y) {
  const N = LUT_SIZE;
  const o = ((lutCell(r) * N + lutCell(g)) * N + lutCell(b)) * 4;
  const w = (lut[o + 2] / 255) * 0.5;
  return palette[w > BAYER4[((y + 4096) & 3) * 4 + ((x + 4096) & 3)] ? lut[o + 1] : lut[o]];
}

/**
 * The palette the snap actually uses: colours that quantise to the same 6-bit LUT cell cannot
 * be told apart by the snap, so later duplicates are merged into the first one. Every merge is
 * returned so checks can report it (and fail if a merge is visible: OKLab distance > 0.01).
 * Known case (R3): ui.panel_text #8a8496 and ui.fading_grey #8a8494 (2/255 apart in blue).
 * @param {number[]} palette @returns {{ palette: number[], merged: Array<{ dropped: number, kept: number, dist: number }> }}
 */
export function runtimePalette(palette) {
  /** @type {Map<number, number>} */
  const byCell = new Map();
  const out = [], merged = [];
  const a = [0, 0, 0], b = [0, 0, 0];
  for (const c of palette) {
    const key = (lutCell((c >> 16) & 255) << 12) | (lutCell((c >> 8) & 255) << 6) | lutCell(c & 255);
    const k = byCell.get(key);
    if (k !== undefined) {
      oklab((c >> 16) & 255, (c >> 8) & 255, c & 255, a); oklab((k >> 16) & 255, (k >> 8) & 255, k & 255, b);
      merged.push({ dropped: c, kept: k, dist: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) });
      continue;
    }
    byCell.set(key, c); out.push(c);
  }
  return { palette: out, merged };
}

/** share of table cells that dither, and how many cells are pinned */
export function lutStats(lut) {
  let dither = 0, pinned = 0;
  for (let o = 0; o < lut.length; o += 4) { if (lut[o + 2]) dither++; if (lut[o + 3] & 1) pinned++; }
  return { ditherPct: Math.round((dither / (lut.length / 4)) * 1000) / 10, pinned };
}

/** FNV-1a of a palette (cache key for LUTs) */
export function paletteKey(palette, opts = {}) {
  let h = 0x811c9dc5;
  for (const c of palette) { h ^= c; h = Math.imul(h, 0x01000193); }
  const o = { ...LUT_DEFAULTS, ...opts };
  return `${(h >>> 0).toString(16)}:${o.deadZone}:${o.maxDist}:${o.pin ? 1 : 0}:${o.hueK}:${o.hueL}`;
}

/**
 * Worker message handler (pure; the worker in lut-worker.js and the Node check both call it).
 * @param {{ id: number, palette: number[], opts?: { deadZone?: number, maxDist?: number, pin?: boolean, hueK?: number, hueL?: number } }} msg
 * @returns {{ id: number, key: string, lut: Uint8Array | null, error?: string }}
 */
export function handleLutMessage(msg) {
  try {
    const { lut } = buildLut(msg.palette, msg.opts ?? {});
    return { id: msg.id, key: paletteKey(msg.palette, msg.opts ?? {}), lut };
  } catch (e) {
    return { id: msg.id, key: '', lut: null, error: String(/** @type {any} */ (e)?.message ?? e) };
  }
}
