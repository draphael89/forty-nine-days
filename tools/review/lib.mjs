// Review kit library (R4, owner TOOLS): pure, DOM-free measurements and panels shared by
// compare.mjs, strip.mjs and tools/checks/tools.mjs. Nothing here reads the clock or a RNG.
//
// A "frame" is { w, h, rgba: Uint8Array } on the game grid (640x360 for whole-frame work).
// A "mask" is a Uint8Array(w*h), 1 = excluded from every number (HUD, letterbox).
// Every number is defined in tools/review/README.md; keep the two in step.

import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { decodePng } from '../png.mjs';
import { Img, textWidth } from '../image.mjs';

export const GW = 640, GH = 360;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---- colour ----------------------------------------------------------------------------------

/** Rec.601 luma on sRGB bytes, 0..255. This is the formula behind every luma number in docs/reviews. */
export const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

const LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
/** sRGB bytes -> OKLab [L, a, b] (Björn Ottosson); distances track what people see */
export function oklab(r8, g8, b8) {
  const r = LIN[r8], g = LIN[g8], b = LIN[b8];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** per-pixel OKLab planes of a frame */
export function labPlanes(f) {
  const n = f.w * f.h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const o = oklab(f.rgba[i * 4], f.rgba[i * 4 + 1], f.rgba[i * 4 + 2]); L[i] = o[0]; A[i] = o[1]; B[i] = o[2]; }
  return { L, A, B };
}
export function lumaPlane(f) {
  const n = f.w * f.h, Y = new Float32Array(n);
  for (let i = 0; i < n; i++) Y[i] = luma(f.rgba[i * 4], f.rgba[i * 4 + 1], f.rgba[i * 4 + 2]);
  return Y;
}

// ---- loading -----------------------------------------------------------------------------------

/**
 * Load an image as a 640x360 frame.
 *   640x360 PNG                      -> as is ('native')
 *   exact kx nearest upscale (PNG)   -> every k-th pixel ('decimate xk'): a --scale k game capture
 *   anything else (other size, JPG)  -> tools/pixelize.py --colors 0 (kcent cell colours) into outDir ('pixelize')
 * @returns {{ w:number, h:number, rgba:Uint8Array, how:string, src:string }}
 */
export function loadFrame(path, { outDir = join(ROOT, 'out', 'review'), colors = 0 } = {}) {
  const isPng = /\.png$/i.test(path);
  if (isPng) {
    const im = decodePng(readFileSync(path));
    if (im.w === GW && im.h === GH) return { ...im, how: 'native', src: path };
    const k = im.w / GW;
    if (Number.isInteger(k) && k > 1 && im.h === GH * k) {
      // exact upscale? every k x k block must be one colour (sampled on a grid; a real upscale has no exceptions)
      let bad = 0, seen = 0;
      for (let y = 0; y < GH; y += 3) for (let x = 0; x < GW; x += 3) {
        const o0 = ((y * k) * im.w + x * k) * 4, o1 = ((y * k + k - 1) * im.w + x * k + k - 1) * 4;
        seen++; if (im.rgba[o0] !== im.rgba[o1] || im.rgba[o0 + 1] !== im.rgba[o1 + 1] || im.rgba[o0 + 2] !== im.rgba[o1 + 2]) bad++;
      }
      if (bad / seen < 0.002) {
        const rgba = new Uint8Array(GW * GH * 4);
        for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) rgba.set(im.rgba.subarray(((y * k) * im.w + x * k) * 4, ((y * k) * im.w + x * k) * 4 + 4), (y * GW + x) * 4);
        return { w: GW, h: GH, rgba, how: `decimate x${k}`, src: path };
      }
    }
  }
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `${basename(path).replace(/\.[a-z]+$/i, '')}_640.png`);
  const r = spawnSync(join(ROOT, 'tools', 'py'), [join(ROOT, 'tools', 'pixelize.py'), path, '--size', `${GW}x${GH}`, '--colors', String(colors), '--out', out], { encoding: 'utf8' });
  if (r.status !== 0 || !existsSync(out)) throw new Error(`pixelize failed for ${path}: ${r.stderr || r.stdout || r.error}`);
  return { ...decodePng(readFileSync(out)), how: `pixelize (${out})`, src: path };
}

/** "x,y,w,h;x,y,w,h" -> mask (1 = excluded) */
export function maskFromRects(spec, w = GW, h = GH) {
  const m = new Uint8Array(w * h);
  for (const part of String(spec || '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const [x0, y0, rw, rh] = part.split(',').map(Number);
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + rh); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + rw); x++) m[y * w + x] = 1;
  }
  return m;
}
/** HUD rectangles of known sources, in 640x360 px */
export const HUD_PRESETS = { emberwick: '12,8,104,44', samsara: '0,0,140,36;500,8,140,24', none: '' };

// ---- value structure -----------------------------------------------------------------------------

/** value bands by luma (0..255). Fixed edges, so two frames are measured on one ruler. */
export const BAND_EDGES = [16, 36, 68, 116];
export const BAND_NAMES = ['ink', 'dark', 'mid', 'light', 'bright'];
export const BAND_GREY = [0x0a0a0c, 0x34343a, 0x6e6e76, 0xb0b0b6, 0xf6f4ea];
export const bandOf = (y) => (y < BAND_EDGES[0] ? 0 : y < BAND_EDGES[1] ? 1 : y < BAND_EDGES[2] ? 2 : y < BAND_EDGES[3] ? 3 : 4);

function percentiles(vals, ps) {
  const v = Float32Array.from(vals).sort();
  return ps.map((p) => (v.length ? v[Math.min(v.length - 1, Math.floor((p / 100) * v.length))] : 0));
}

/** mean luma per cell of a `cell`-px grid (masked pixels skipped; a fully masked cell is NaN) */
export function blockLuma(Y, w, h, cell, mask) {
  const bw = Math.ceil(w / cell), bh = Math.ceil(h / cell), sum = new Float64Array(bw * bh), n = new Uint32Array(bw * bh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (mask && mask[i]) continue; const b = ((y / cell) | 0) * bw + ((x / cell) | 0); sum[b] += Y[i]; n[b]++; }
  const out = new Float32Array(bw * bh);
  for (let b = 0; b < bw * bh; b++) out[b] = n[b] ? sum[b] / n[b] : NaN;
  return { bw, bh, v: out, n };
}

/** largest 4-connected region of equal labels; labels < 0 are skipped */
export function largestRegion(labels, w, h) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
  let best = { size: 0, label: -1, x0: 0, y0: 0, x1: 0, y1: 0, seed: -1 };
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || labels[s] < 0) continue;
    const lab = labels[s]; let top = 0, size = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = s; seen[s] = 1;
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0; size++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && !seen[i - 1] && labels[i - 1] === lab) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < w - 1 && !seen[i + 1] && labels[i + 1] === lab) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && !seen[i - w] && labels[i - w] === lab) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y < h - 1 && !seen[i + w] && labels[i + w] === lab) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (size > best.size) best = { size, label: lab, x0, y0, x1, y1, seed: s };
  }
  // member mask of the winner (a second flood from its seed)
  const member = new Uint8Array(w * h);
  if (best.seed >= 0) {
    let top = 0; stack[top++] = best.seed; member[best.seed] = 1;
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0;
      for (const [ok, j] of [[x > 0, i - 1], [x < w - 1, i + 1], [y > 0, i - w], [y < h - 1, i + w]]) if (ok && !member[j] && labels[j] === best.label) { member[j] = 1; stack[top++] = j; }
    }
  }
  return { ...best, member };
}

/** dark pixels (luma < thr) reachable from the frame border through dark pixels: the foreground frame */
export function borderDark(Y, w, h, thr, mask) {
  const dark = (i) => Y[i] < thr && !(mask && mask[i]);
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h); let top = 0;
  const push = (i) => { if (!seen[i] && dark(i)) { seen[i] = 1; stack[top++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  let n = 0;
  while (top) {
    const i = stack[--top], x = i % w, y = (i / w) | 0; n++;
    if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (y > 0) push(i - w); if (y < h - 1) push(i + w);
  }
  return { n, seen };
}

const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Every single-frame number the critics use. See README.md for the definitions.
 * @param {{w:number,h:number,rgba:Uint8Array}} f @param {Uint8Array} [mask]
 */
export function measure(f, mask) {
  const { w, h } = f, n = w * h, Y = lumaPlane(f), lab = labPlanes(f);
  const live = []; for (let i = 0; i < n; i++) if (!(mask && mask[i])) live.push(i);
  const N = live.length || 1;
  const ys = new Float32Array(N); live.forEach((i, k) => { ys[k] = Y[i]; });
  const [p1, p5, p25, p50, p75, p95, p99] = percentiles(ys, [1, 5, 25, 50, 75, 95, 99]);
  let mean = 0; for (const v of ys) mean += v; mean /= N;

  // value bands (per pixel) and the 8 px block structure
  const bandShare = [0, 0, 0, 0, 0]; for (const v of ys) bandShare[bandOf(v)]++;
  const blk = blockLuma(Y, w, h, 8, mask), bl = new Int8Array(blk.bw * blk.bh);
  let flat = 0, blocks = 0;
  for (let b = 0; b < bl.length; b++) bl[b] = Number.isNaN(blk.v[b]) ? -1 : bandOf(blk.v[b]);
  // flat blocks: an 8x8 block whose luma spread (max - min) is under 3 levels carries no drawing
  for (let by = 0; by < blk.bh; by++) for (let bx = 0; bx < blk.bw; bx++) {
    let lo = 999, hi = -1, c = 0;
    for (let y = by * 8; y < Math.min(h, by * 8 + 8); y++) for (let x = bx * 8; x < Math.min(w, bx * 8 + 8); x++) { const i = y * w + x; if (mask && mask[i]) continue; c++; if (Y[i] < lo) lo = Y[i]; if (Y[i] > hi) hi = Y[i]; }
    if (!c) continue; blocks++; if (hi - lo < 3) flat++;
  }
  const mass = largestRegion(bl, blk.bw, blk.bh), liveBlocks = bl.filter((v) => v >= 0).length || 1;

  // brightest region: brightest 40 px cell, and the centroid + spread of the top 5 % of pixels by luma
  const g40 = blockLuma(Y, w, h, 40, mask); let bi = 0;
  // a cell that is more than half masked cannot be the brightest (a HUD glow leaking past its mask)
  const ok40 = (b) => g40.n[b] >= 800; bi = -1;
  for (let b = 0; b < g40.v.length; b++) if (ok40(b) && (bi < 0 || g40.v[b] > g40.v[bi])) bi = b;
  if (bi < 0) bi = 0;
  // the top 5 %: pixels at or above p95, or strictly above it when p95 is a plateau (a small lamp in a flat room,
  // where "at or above" would be most of the frame)
  let atOrAbove = 0; for (const v of ys) if (v >= p95) atOrAbove++;
  const bright = atOrAbove > 0.08 * N ? (v) => v > p95 : (v) => v >= p95;
  let sx = 0, sy = 0, sn = 0; for (const i of live) if (bright(Y[i])) { sx += i % w; sy += (i / w) | 0; sn++; }
  const cx = sn ? sx / sn : w / 2, cy = sn ? sy / sn : h / 2; let sd = 0;
  for (const i of live) if (bright(Y[i])) sd += Math.hypot((i % w) - cx, ((i / w) | 0) - cy);
  const cellRect = [(bi % g40.bw) * 40, ((bi / g40.bw) | 0) * 40, 40, 40];

  // corners against the centre (frame vignette / framing)
  const rectMean = (x0, y0, rw, rh) => { let s = 0, c = 0; for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) { const i = y * w + x; if (mask && mask[i]) continue; s += Y[i]; c++; } return c ? s / c : NaN; };
  const cw = Math.round(w * 0.2), ch = Math.round(h * 0.2);
  const corners = { tl: rectMean(0, 0, cw, ch), tr: rectMean(w - cw, 0, cw, ch), bl: rectMean(0, h - ch, cw, ch), br: rectMean(w - cw, h - ch, cw, ch) };
  const cvals = Object.values(corners).filter((v) => !Number.isNaN(v)), cornerMean = cvals.reduce((a, b) => a + b, 0) / (cvals.length || 1);
  const centre = rectMean(Math.round(w * 0.3), Math.round(h * 0.3), Math.round(w * 0.4), Math.round(h * 0.4));

  // foreground frame: near-black connected to the border (absolute), and "darkest quarter of the range" (relative)
  const INK = 14, relThr = Math.max(INK, 0.25 * p95);
  const fgInk = borderDark(Y, w, h, INK, mask), fgRel = borderDark(Y, w, h, relThr, mask);
  const edgeShare = (seen, y0, y1) => { let c = 0, t = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (mask && mask[i]) continue; t++; c += seen[i]; } return t ? (100 * c) / t : 0; };

  // texture: neighbour steps and dither speckle. A snapped frame (<= 256 colours) is compared exactly, so a
  // dither between two close palette entries still counts; a painted reference uses an OKLab step instead.
  const uniq = new Set(); for (const i of live) { uniq.add((f.rgba[i * 4] << 16) | (f.rgba[i * 4 + 1] << 8) | f.rgba[i * 4 + 2]); if (uniq.size > 256) break; }
  const exact = uniq.size <= 256;
  const dE = (i, j) => Math.hypot(lab.L[i] - lab.L[j], lab.A[i] - lab.A[j], lab.B[i] - lab.B[j]);
  const diff = exact ? (i, j) => f.rgba[i * 4] !== f.rgba[j * 4] || f.rgba[i * 4 + 1] !== f.rgba[j * 4 + 1] || f.rgba[i * 4 + 2] !== f.rgba[j * 4 + 2] : (i, j) => dE(i, j) > 0.04;
  let edges = 0, iso = 0, chk = 0, inner = 0;
  const isoBlk = new Uint16Array(blk.bw * blk.bh), cntBlk = new Uint16Array(blk.bw * blk.bh);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (mask && mask[i]) continue; inner++;
    const b = (y >> 3) * blk.bw + (x >> 3); cntBlk[b]++;
    const dl = diff(i, i - 1), dr = diff(i, i + 1), du = diff(i, i - w), dd = diff(i, i + w);
    if (dr || dd) edges++;
    if (dl && dr && du && dd) {
      iso++; isoBlk[b]++;
      // checker: differs from all four neighbours but matches at least three of its diagonals (50 % ordered dither)
      let m = 0; for (const j of [i - w - 1, i - w + 1, i + w - 1, i + w + 1]) if (!diff(i, j)) m++;
      if (m >= 3) chk++;
    }
  }
  // speckled surface: 8 px blocks where at least 1 pixel in 8 stands alone (dither or noise laid over an area)
  let speck = 0, sblocks = 0; for (let b2 = 0; b2 < isoBlk.length; b2++) if (cntBlk[b2] >= 16) { sblocks++; if (isoBlk[b2] * 8 >= cntBlk[b2]) speck++; }

  // colour: palette, chroma, warm/cool
  const counts = new Map(); let chroma = 0, sat = 0, neutral = 0, warm = 0, chromatic = 0;
  for (const i of live) {
    const k = (f.rgba[i * 4] << 16) | (f.rgba[i * 4 + 1] << 8) | f.rgba[i * 4 + 2]; counts.set(k, (counts.get(k) ?? 0) + 1);
    const c = Math.hypot(lab.A[i], lab.B[i]); chroma += c;
    if (c > 0.1) sat++;
    if (c <= 0.03) neutral++; else { chromatic++; const hue = (Math.atan2(lab.B[i], lab.A[i]) * 180) / Math.PI; if (hue > -30 && hue < 115) warm++; }
  }
  const palette = paletteOf(counts, N);

  return {
    size: [w, h], masked_pct: r1((100 * (n - live.length)) / n),
    luma: { p1: r1(p1), p5: r1(p5), p25: r1(p25), p50: r1(p50), p75: r1(p75), p95: r1(p95), p99: r1(p99), mean: r1(mean) },
    bands_pct: Object.fromEntries(BAND_NAMES.map((nm, k) => [nm, r1((100 * bandShare[k]) / N)])),
    filled_pct: r1(100 - (100 * flat) / (blocks || 1)),
    largest_mass: { pct: r1((100 * mass.size) / liveBlocks), band: BAND_NAMES[mass.label] ?? 'none', rect: [mass.x0 * 8, mass.y0 * 8, (mass.x1 - mass.x0 + 1) * 8, (mass.y1 - mass.y0 + 1) * 8] },
    brightest: { cell: cellRect, cell_luma: r1(g40.v[bi]), centroid: [Math.round(cx), Math.round(cy)], centroid_norm: [r3(cx / w), r3(cy / h)], spread_norm: r3(sn ? sd / sn / Math.hypot(w, h) : 0) },
    corners: { tl: r1(corners.tl), tr: r1(corners.tr), bl: r1(corners.bl), br: r1(corners.br), mean: r1(cornerMean), centre: r1(centre), ratio: r3(cornerMean / Math.max(1e-6, centre)) },
    foreground: { ink_pct: r1((100 * fgInk.n) / N), rel_pct: r1((100 * fgRel.n) / N), rel_threshold: r1(relThr), top_quarter_pct: r1(edgeShare(fgRel.seen, 0, h >> 2)), bottom_quarter_pct: r1(edgeShare(fgRel.seen, h - (h >> 2), h)) },
    texture: { edge_pct: r1((100 * edges) / (inner || 1)), isolated_pct: r1((100 * iso) / (inner || 1)), checker_pct: r1((100 * chk) / (inner || 1)), speckled_area_pct: r1((100 * speck) / (sblocks || 1)), compare: exact ? 'exact' : 'oklab 0.04' },
    colour: { unique: counts.size, palette: palette.length, snapped: counts.size <= 256, mean_chroma: r3(chroma / N), saturated_pct: r1((100 * sat) / N), neutral_pct: r1((100 * neutral) / N), warm_pct_of_chromatic: r1((100 * warm) / (chromatic || 1)) },
    _planes: { Y, lab, bl, blk, fgRel: fgRel.seen, palette, massMember: mass.member },
  };
}

/**
 * Working palette of a frame: its exact colours when there are few (a snapped game frame), else the
 * colours binned to 5 bits per channel (a painted or pixelized reference). Entries under 0.02 % of the
 * frame are dropped. Sorted by coverage. @returns {{rgb:number, share:number, lab:number[]}[]}
 */
export function paletteOf(counts, N) {
  let m = counts;
  if (counts.size > 256) {
    m = new Map(); const acc = new Map();
    for (const [k, c] of counts) {
      const q = (((k >> 16) & 255) >> 3 << 10) | (((k >> 8) & 255) >> 3 << 5) | ((k & 255) >> 3);
      const a = acc.get(q) ?? [0, 0, 0, 0]; a[0] += ((k >> 16) & 255) * c; a[1] += ((k >> 8) & 255) * c; a[2] += (k & 255) * c; a[3] += c; acc.set(q, a);
    }
    for (const [, a] of acc) m.set((Math.round(a[0] / a[3]) << 16) | (Math.round(a[1] / a[3]) << 8) | Math.round(a[2] / a[3]), a[3]);
  }
  return [...m.entries()].filter(([, c]) => c / N >= 0.0002).sort((a, b) => b[1] - a[1])
    .map(([rgb, c]) => ({ rgb, share: c / N, lab: oklab((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255) }));
}

/** coverage-weighted OKLab distance from every colour of `from` to its nearest colour in `to` */
export function paletteDistance(from, to) {
  if (!from.length || !to.length) return { mean: NaN, p90: NaN, far_pct: NaN, worst: [] };
  const rows = from.map((c) => { let d = Infinity; for (const t of to) { const e = Math.hypot(c.lab[0] - t.lab[0], c.lab[1] - t.lab[1], c.lab[2] - t.lab[2]); if (e < d) d = e; } return { rgb: c.rgb, share: c.share, d }; });
  const tot = rows.reduce((a, r) => a + r.share, 0) || 1;
  const mean = rows.reduce((a, r) => a + r.d * r.share, 0) / tot;
  const sorted = [...rows].sort((a, b) => a.d - b.d); let acc = 0, p90 = sorted[sorted.length - 1].d;
  for (const r of sorted) { acc += r.share; if (acc / tot >= 0.9) { p90 = r.d; break; } }
  const far = rows.filter((r) => r.d > 0.05).reduce((a, r) => a + r.share, 0) / tot;
  const worst = [...rows].sort((a, b) => b.d * b.share - a.d * a.share).slice(0, 5).map((r) => ({ hex: '#' + r.rgb.toString(16).padStart(6, '0'), share_pct: r1(100 * r.share), dE: r3(r.d) }));
  return { mean: r3(mean), p90: r3(p90), far_pct: r1(100 * far), worst };
}

/** numbers that need both frames (same size) */
export function comparePair(a, b, ma, mb) {
  const A = ma._planes, B = mb._planes, n = a.w * a.h;
  let dsum = 0, dfar = 0, ysum = 0, yabs = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(A.lab.L[i] - B.lab.L[i], A.lab.A[i] - B.lab.A[i], A.lab.B[i] - B.lab.B[i]);
    dsum += d; if (d > 0.1) dfar++; const dy = A.Y[i] - B.Y[i]; ysum += dy; yabs += Math.abs(dy); c++;
  }
  const corr = (ga, gb) => {
    let sa = 0, sb = 0, k = 0; for (let i = 0; i < ga.length; i++) if (!Number.isNaN(ga[i]) && !Number.isNaN(gb[i])) { sa += ga[i]; sb += gb[i]; k++; }
    if (!k) return NaN; sa /= k; sb /= k; let num = 0, da = 0, db = 0;
    for (let i = 0; i < ga.length; i++) if (!Number.isNaN(ga[i]) && !Number.isNaN(gb[i])) { num += (ga[i] - sa) * (gb[i] - sb); da += (ga[i] - sa) ** 2; db += (gb[i] - sb) ** 2; }
    return da && db ? num / Math.sqrt(da * db) : 0;
  };
  const g40a = blockLuma(A.Y, a.w, a.h, 40), g40b = blockLuma(B.Y, b.w, b.h, 40);
  let bandSame = 0, bandN = 0; for (let i = 0; i < A.bl.length; i++) if (A.bl[i] >= 0 && B.bl[i] >= 0) { bandN++; if (A.bl[i] === B.bl[i]) bandSame++; }
  return {
    pixel: { mean_dE: r3(dsum / c), past_0_1_pct: r1((100 * dfar) / c), mean_luma_diff: r1(ysum / c), mean_abs_luma_diff: r1(yabs / c) },
    value_structure: { corr_8px: r3(corr(A.blk.v, B.blk.v)), corr_40px: r3(corr(g40a.v, g40b.v)), same_band_pct: r1((100 * bandSame) / (bandN || 1)) },
    palette: { a_to_b: paletteDistance(A.palette, B.palette), b_to_a: paletteDistance(B.palette, A.palette) },
    luma_gap: { p5: r1(ma.luma.p5 - mb.luma.p5), p50: r1(ma.luma.p50 - mb.luma.p50), p95: r1(ma.luma.p95 - mb.luma.p95) },
  };
}

// ---- panels --------------------------------------------------------------------------------------

const px = (img, x, y, c) => { if (x >= 0 && y >= 0 && x < img.w && y < img.h) { const o = (y * img.w + x) * 4; img.rgba[o] = (c >> 16) & 255; img.rgba[o + 1] = (c >> 8) & 255; img.rgba[o + 2] = c & 255; img.rgba[o + 3] = 255; } };
export function rectOutline(img, x, y, w, h, c) { for (let i = 0; i < w; i++) { px(img, x + i, y, c); px(img, x + i, y + h - 1, c); } for (let j = 0; j < h; j++) { px(img, x, y + j, c); px(img, x + w - 1, y + j, c); } }
const hatch = (img, mask, w, h) => { if (mask) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] && ((x + y) & 3) === 0) px(img, x, y, 0xb050c0); };

/** the frame itself with the mask hatched */
export function panelFrame(f, mask) { const img = new Img(f.w, f.h, 0); img.rgba.set(f.rgba); for (let i = 3; i < img.rgba.length; i += 4) img.rgba[i] = 255; hatch(img, mask, f.w, f.h); return img; }

/** per-pixel 5-band value map, with the brightest cell (yellow box), the bright centroid (cross) and the corner boxes */
export function panelValues(f, m, mask) {
  const img = new Img(f.w, f.h, 0), Y = m._planes.Y;
  for (let i = 0; i < f.w * f.h; i++) px(img, i % f.w, (i / f.w) | 0, BAND_GREY[bandOf(Y[i])]);
  hatch(img, mask, f.w, f.h);
  const [bx, by, bw, bh] = m.brightest.cell; rectOutline(img, bx, by, bw, bh, 0xffd020); rectOutline(img, bx + 1, by + 1, bw - 2, bh - 2, 0x201000);
  const [cx, cy] = m.brightest.centroid; for (let d = -6; d <= 6; d++) { px(img, cx + d, cy, 0xff3080); px(img, cx, cy + d, 0xff3080); }
  const cw = Math.round(f.w * 0.2), ch = Math.round(f.h * 0.2);
  for (const [x, y] of [[0, 0], [f.w - cw, 0], [0, f.h - ch], [f.w - cw, f.h - ch]]) rectOutline(img, x, y, cw, ch, 0x30a0ff);
  return img;
}

/** 8 px block value structure (the notan), with the largest single-band mass outlined and the border-connected dark tinted */
export function panelBlocks(f, m) {
  const img = new Img(f.w, f.h, 0), { bl, blk, fgRel } = m._planes;
  for (let by = 0; by < blk.bh; by++) for (let bx = 0; bx < blk.bw; bx++) img.fill(bx * 8, by * 8, 8, 8, bl[by * blk.bw + bx] < 0 ? 0x402040 : BAND_GREY[bl[by * blk.bw + bx]]);
  for (let i = 0; i < f.w * f.h; i++) if (fgRel[i] && (((i % f.w) + ((i / f.w) | 0)) & 1) === 0) px(img, i % f.w, (i / f.w) | 0, 0x103060);
  // the largest single-band mass: every member block gets an orange frame on its outer sides
  const mm = m._planes.massMember, at = (bx, by) => bx >= 0 && by >= 0 && bx < blk.bw && by < blk.bh && mm[by * blk.bw + bx];
  for (let by = 0; by < blk.bh; by++) for (let bx = 0; bx < blk.bw; bx++) if (at(bx, by)) {
    if (!at(bx - 1, by)) img.fill(bx * 8, by * 8, 2, 8, 0xff5020); if (!at(bx + 1, by)) img.fill(bx * 8 + 6, by * 8, 2, 8, 0xff5020);
    if (!at(bx, by - 1)) img.fill(bx * 8, by * 8, 8, 2, 0xff5020); if (!at(bx, by + 1)) img.fill(bx * 8, by * 8 + 6, 8, 2, 0xff5020);
  }
  return img;
}

/** signed luma difference A - B: orange where A is brighter, blue where A is darker, black where equal */
export function panelDiff(a, b, ma, mb) {
  const img = new Img(a.w, a.h, 0), YA = ma._planes.Y, YB = mb._planes.Y;
  for (let i = 0; i < a.w * a.h; i++) {
    const d = YA[i] - YB[i], t = Math.min(1, Math.abs(d) / 96);
    px(img, i % a.w, (i / a.w) | 0, d >= 0 ? (Math.round(255 * t) << 16) | (Math.round(150 * t) << 8) | Math.round(30 * t) : (Math.round(40 * t) << 16) | (Math.round(140 * t) << 8) | Math.round(255 * t));
  }
  return img;
}

/** luma histograms (A amber, B cyan, 0..255 left to right, band edges ticked) and both palettes sorted by lightness */
export function panelHistPalette(ma, mb, w = GW, h = 172) {
  const img = new Img(w, h, 0x14131a), HH = 86, x0 = 4, NB = 64, bwid = Math.floor((w - 8) / NB), sx = bwid / 4;
  const hist = (m) => { const hgm = new Float64Array(NB); for (const v of m._planes.Y) hgm[Math.min(NB - 1, Math.floor(v / 4))]++; return hgm; };
  const ha = hist(ma), hb = mb ? hist(mb) : null; let mx = 1;
  for (let i = 0; i < NB; i++) mx = Math.max(mx, ha[i], hb ? hb[i] : 0);
  // 4-level luma bins. A as filled columns, B as a 2 px line on top, so both stay readable where they overlap
  const top = (v) => Math.round(HH - 1 - Math.min(1, v / mx) * (HH - 14));
  for (let i = 0; i < NB; i++) for (let k = 0; k < bwid - 1; k++) for (let y = top(ha[i]); y < HH; y++) px(img, x0 + i * bwid + k, y, 0xa86a18);
  if (hb) for (let i = 0; i < NB; i++) for (let k = 0; k < bwid; k++) { px(img, x0 + i * bwid + k, top(hb[i]), 0x30c8e0); px(img, x0 + i * bwid + k, top(hb[i]) + 1, 0x30c8e0); }
  for (const e of BAND_EDGES) for (let y = 12; y < HH; y += 2) px(img, x0 + Math.round(e * sx), y, 0xe8e0c8);
  img.text('LUMA 0-255   A AMBER' + (mb ? '   B CYAN' : ''), 4, 2, 0x8a8696);
  const strip = (m, y, lbl) => {
    const pal = [...m._planes.palette].slice(0, 96).sort((p, q) => p.lab[0] - q.lab[0]), sw = Math.max(2, Math.floor((w - 40) / Math.max(1, pal.length)));
    img.text(lbl, 4, y + 10, 0x8a8696);
    pal.forEach((p, k) => img.fill(24 + k * sw, y, sw, 32, p.rgb));
  };
  strip(ma, HH + 6, 'A'); if (mb) strip(mb, HH + 44, 'B');
  return img;
}

/** flatten a metrics object into "key value" rows for printing (drops the private planes) */
export function rows(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...rows(v, `${prefix}${k}.`));
    else out.push([`${prefix}${k}`, Array.isArray(v) ? (typeof v[0] === 'object' ? JSON.stringify(v) : v.join(',')) : String(v)]);
  }
  return out;
}
export const strip = (m) => JSON.parse(JSON.stringify(m, (k, v) => (k.startsWith('_') ? undefined : v)));

// ---- strips (strip.mjs) ----------------------------------------------------------------------------

/**
 * Compose a motion strip from captured frames.
 * @param {{ rgba:Uint8Array, w:number, h:number, cam:{x:number,y:number}, feet:{x:number,y:number}, tick:number, label?:string }[]} frames
 *        cam = world px of the view's top-left; feet = the subject's feet centre in world px
 * @param {{ cellW?:number, cellH?:number, scale?:number, grid?:number, cols?:number, world?:boolean, below?:number, worldH?:number, worldY?:'feet'|'fixed' }} [o]
 * @returns {{ img: Img, layout: object }}
 *
 * LOCKED block: one cell per frame, cropped round the subject (feet on a fixed row). Reads the pose.
 * WORLD block:  one row per frame, every row the SAME world rectangle (the camera is taken out), with a
 *               ruler every `grid` world px. Anything fixed in the world lines up vertically; the subject
 *               moves by its true travel. A planted foot that drifts against the ruler is skating.
 */
export function composeStrip(frames, o = {}) {
  const cellW = o.cellW ?? 64, cellH = o.cellH ?? 64, S = o.scale ?? 3, grid = o.grid ?? 16, below = o.below ?? 8, world = o.world !== false;
  const cols = o.cols ?? Math.min(frames.length, Math.max(1, Math.floor(1500 / (cellW * S + 4))));
  const PAD = 6, LBL = 14, BG = 0x14131a, INK = 0xd8d4c8, DIM = 0x8a8696;
  const lrows = Math.ceil(frames.length / cols), lockedW = cols * (cellW * S + 4) + 4, lockedH = lrows * (cellH * S + LBL + 4) + 4;
  // world window: spans the subject's travel plus half a cell each side. x is fixed in the world for every
  // row; y follows the feet by default (o.worldY 'feet'), so a jump does not make every row a tall slab.
  const fx = frames.map((f) => f.feet.x), fy = frames.map((f) => f.feet.y), fixedY = o.worldY === 'fixed';
  const wx0 = Math.floor(Math.min(...fx) - cellW / 2), wx1 = Math.ceil(Math.max(...fx) + cellW / 2);
  const bandH = o.worldH ?? Math.min(cellH, 48);
  const wy1 = Math.ceil(Math.max(...fy) + below), wy0 = fixedY ? Math.floor(Math.min(...fy) + below - bandH) : wy1 - bandH;
  const ww = wx1 - wx0, wh = wy1 - wy0;
  // the world block wraps into columns of rows, at the largest scale that keeps the sheet about 1500 px wide
  let WS = 1, perCol = frames.length, wcols = 1;
  for (let k = S; k >= 1; k--) {
    const pc = Math.max(1, Math.floor(1400 / (wh * k + 2))), nc = Math.ceil(frames.length / pc);
    if (nc * (ww * k + 64) <= 1560 || k === 1) { WS = k; perCol = Math.min(pc, frames.length); wcols = Math.ceil(frames.length / perCol); break; }
  }
  const colW = ww * WS + 64, worldW = world ? wcols * colW : 0, worldH = world ? 22 + perCol * (wh * WS + 2) + 4 : 0;
  const img = new Img(PAD * 2 + Math.max(lockedW, worldW), PAD * 3 + 14 + lockedH + (world ? 14 + worldH : 0), BG);
  const crop = (f, sx0, sy0, w, h) => { // screen-space crop with out-of-frame pixels left transparent
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = sx0 + x, Y = sy0 + y; if (X < 0 || Y < 0 || X >= f.w || Y >= f.h) continue; const s = (Y * f.w + X) * 4, d = (y * w + x) * 4; out[d] = f.rgba[s]; out[d + 1] = f.rgba[s + 1]; out[d + 2] = f.rgba[s + 2]; out[d + 3] = 255; }
    return out;
  };
  img.text(`LOCKED ON SUBJECT  ${cellW}X${cellH} PX CELLS  X${S}`, PAD, PAD, INK);
  const cells = [];
  frames.forEach((f, i) => {
    const x = PAD + 4 + (i % cols) * (cellW * S + 4), y = PAD + 14 + 4 + ((i / cols) | 0) * (cellH * S + LBL + 4);
    img.text(f.label ?? `T${f.tick}`, x, y, DIM);
    const sx0 = Math.round(f.feet.x - f.cam.x - cellW / 2), sy0 = Math.round(f.feet.y - f.cam.y + below - cellH);
    img.checker(x, y + LBL, cellW * S, cellH * S, 4);
    img.blit(crop(f, sx0, sy0, cellW, cellH), cellW, cellH, x, y + LBL, S);
    cells.push({ x, y: y + LBL, sx0, sy0 });
  });
  const rowsOut = [];
  if (world) {
    const y00 = PAD * 2 + 14 + lockedH;
    img.text(`WORLD-FIXED X ${wx0}..${wx1}  ${fixedY ? `Y ${wy0}..${wy1}` : 'Y FOLLOWS FEET'}  X${WS}  RULER EVERY ${grid} WORLD PX  TIME RUNS DOWN`, PAD, y00, INK);
    const Y0 = y00 + 14 + 22;
    frames.forEach((f, i) => {
      const X0 = PAD + 56 + ((i / perCol) | 0) * colW, y = Y0 + (i % perCol) * (wh * WS + 2);
      img.text(`T${f.tick}`, X0 - 56, y + ((wh * WS) >> 1) - 5, DIM);
      img.fill(X0, y, ww * WS, wh * WS, 0x08080c);
      const sx0 = Math.round(wx0 - f.cam.x), sy0 = fixedY ? Math.round(wy0 - f.cam.y) : Math.round(f.feet.y - f.cam.y + below - wh);
      img.blit(crop(f, sx0, sy0, ww, wh), ww, wh, X0, y, WS);
      rowsOut.push({ x: X0, y, sx0, sy0 });
    });
    for (let c = 0; c < wcols; c++) for (let gx = Math.ceil(wx0 / grid) * grid; gx <= wx1; gx += grid) {
      const X = PAD + 56 + c * colW + (gx - wx0) * WS, major = gx % (grid * 4) === 0, nrows = Math.min(perCol, frames.length - c * perCol);
      for (let y = Y0 - (major ? 8 : 4); y < Y0 + nrows * (wh * WS + 2); y += major ? 1 : 3) px(img, X, y, major ? 0xff40c0 : 0x7a3a90);
      if (major) img.text(String(gx), X + 2, Y0 - 20, 0xff40c0);
    }
  }
  return { img, layout: { cellW, cellH, scale: S, cols, cells, world: world ? { x0: wx0, y0: wy0, w: ww, h: wh, scale: WS, rows: rowsOut } : null } };
}

export { Img, textWidth };
