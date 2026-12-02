// CPU previews of a baked PixelBuf, one per channel, plus a lit and a palette-snapped render.
// DOM-free: tools/sheets.mjs, tools/checks/art.mjs, tools/motion/render-clip.mjs and the
// rig-test fixture all produce identical pixels. Owner: ART (R3).
// Adapted from the user's procedural-pixel-art skill (assets/preview.js). Changes: side-view key
// (the key sits IN FRONT of the viewer, +z toward the camera, upper left), the gain is set so a
// pixel facing the camera shows exactly its albedo, snapping uses the engine's own LUT
// (render/lut.js, self-pinned) for a realm palette, and a 'material' view.
//
// The preview key is a judging light, not the game's light: lit/snapped previews answer "do the
// normals and ramps read", the renderer answers "does the room look right".

import { buildLut, snapColor, runtimePalette } from '../render/lut.js';
import { paletteFor } from './palette.js';

export const PREVIEW_MODES = ['albedo', 'lit', 'snapped', 'normal', 'height', 'emissive', 'material'];

/** Judging light. Key from the upper left, between the viewer and the art (kz > 0). No verdict needed: it is a preview. */
// R4-fix (characters critic, forwarded by ENGINE-SHELL): emissive gain 2.2 -> 1.0. At the renderer's 2.2 the SNAPPED preview
// blew every emitter past its ramp (eye slits and heart to white, wrath beads to pale pink) while in-room captures kept
// them saturated: a sheet is judged at its painted steps, so an emitter shows at albedo x (ambient + 1).
export const PREVIEW_LIGHT = Object.freeze({ key: [-0.45, -0.55, 0.7], ambient: 0.35, emissive: 1.0, shoulder: 0.6 });

/** @type {Map<string, { lut: Uint8Array, palette: number[] }>} */
const LUTS = new Map();
/** Self-pinned LUT for a realm palette set (cached; ~100 ms to build). @param {string} set */
export function previewLut(set) {
  let l = LUTS.get(set);
  if (!l) { const palette = runtimePalette(paletteFor(set)).palette; l = { lut: buildLut(palette).lut, palette }; LUTS.set(set, l); }
  return l;
}

/**
 * Light amount for one pixel: ambient + gain * max(N.K, 0) + emissive, with gain chosen so a
 * camera-facing pixel (n = 0, 0, 1) gets exactly 1.0 (shows its albedo).
 * @param {number} e emissive 0..1 @param {number} nx @param {number} ny (y down) @param {number[]} key [x, y, z]
 */
export function litAmount(e, nx, ny, key = PREVIEW_LIGHT.key, ambient = PREVIEW_LIGHT.ambient, ek = PREVIEW_LIGHT.emissive) {
  const kl = Math.hypot(key[0], key[1], key[2]) || 1, kx = key[0] / kl, ky = key[1] / kl, kz = key[2] / kl;
  const gain = kz > 0 ? (1 - ambient) / kz : 0;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  return ambient + gain * Math.max(0, nx * kx + ny * ky + nz * kz) + e * ek;
}

const MAT_COLORS = [0x000000, 0xe6194b, 0x3cb44b, 0xffe119, 0x4363d8, 0xf58231, 0x911eb4, 0x46f0f0, 0xf032e6, 0xbcf60c, 0xfabebe, 0x008080, 0xe6beff, 0x9a6324, 0xfffac8, 0x800000];

/**
 * @param {import('./pixelbuf.js').PixelBuf} buf
 * @param {string} mode one of PREVIEW_MODES
 * @param {{ palette?: string, key?: number[], ambient?: number, ox?: number, oy?: number }} [o]
 *   palette: realm set for 'snapped' (default 'hub'); ox/oy: world offset for the dither anchor
 * @returns {Uint8ClampedArray} RGBA, alpha 0 where the piece has no coverage
 */
export function renderPreview(buf, mode, o = {}) {
  const { w, h, color, data } = buf;
  const out = new Uint8ClampedArray(w * h * 4);
  const snap = mode === 'snapped' ? previewLut(o.palette ?? 'hub') : null;
  const key = o.key ?? PREVIEW_LIGHT.key, amb = o.ambient ?? PREVIEW_LIGHT.ambient, sh = PREVIEW_LIGHT.shoulder;
  const ox = o.ox ?? 0, oy = o.oy ?? 0;
  let maxH = 1;
  if (mode === 'height') for (let i = 0; i < w * h; i++) if (color[i * 4 + 3]) maxH = Math.max(maxH, data[i * 4]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o4 = (y * w + x) * 4;
    if (!color[o4 + 3]) continue;
    let r = color[o4], g = color[o4 + 1], b = color[o4 + 2];
    if (mode === 'normal') {
      const nx = (data[o4 + 2] - 128) / 127, ny = (data[o4 + 3] - 128) / 127;
      r = data[o4 + 2]; g = data[o4 + 3]; b = Math.round(128 + 127 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
    } else if (mode === 'height') {
      r = g = b = Math.round(40 + 215 * (data[o4] / maxH));
    } else if (mode === 'emissive') {
      const e = data[o4 + 1] / 255;
      r = Math.round(r * e); g = Math.round(g * e); b = Math.round(b * e);
    } else if (mode === 'material') {
      const m = color[o4 + 3], c = m === 255 ? 0x808080 : MAT_COLORS[m % 16] ^ ((m >> 4) * 0x111111 & 0x3f3f3f);
      r = (c >> 16) & 255; g = (c >> 8) & 255; b = c & 255;
    } else if (mode === 'lit' || mode === 'snapped') {
      const L = litAmount(data[o4 + 1] / 255, (data[o4 + 2] - 128) / 127, (data[o4 + 3] - 128) / 127, key, amb);
      // hue shoulder: past 1.0 the excess pushes toward white at `sh` strength (renderer prior)
      const m = Math.min(L, 1), ex = Math.max(0, L - 1) * sh;
      r = r * m + (255 - r * m) * Math.min(1, ex); g = g * m + (255 - g * m) * Math.min(1, ex); b = b * m + (255 - b * m) * Math.min(1, ex);
      if (snap) {
        const c = snapColor(snap.lut, snap.palette, r, g, b, x + ox, y + oy);
        r = (c >> 16) & 255; g = (c >> 8) & 255; b = c & 255;
      }
    }
    out[o4] = r; out[o4 + 1] = g; out[o4 + 2] = b; out[o4 + 3] = 255;
  }
  return out;
}
