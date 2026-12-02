// Contact sheets for every registered ART piece and variant, labelled, at 1x and 4x.
// No browser: an agent regenerates and LOOKS at these after every painter change.
// Owner: ART (R3). Adapted from the user's pixel-arpg-starter (tools/sheets.mjs).
//
//   node tools/sheets.mjs [--only id,id] [--out out/sheets] [--seed 1] [--scale 4]
//                         [--ref] [--ref-file refs/locked/X.png --ref-rect x,y,w,h] [--stats]
//
// Per piece: out/sheets/<id>.png. Each variant is one block:
//   left:  1x albedo | 1x snapped (judge the read here, procedural-pixel-art locked practice)
//   right: 4x albedo | lit | snapped   (top row)
//          4x normal | height | emissive (bottom row)
//   --ref: a REF cell first, the piece's locked crop (def.ref + refRect) fitted to the 4x cell,
//          or the --ref-file/--ref-rect crop for ad-hoc comparisons.
// Plus out/sheets/_overview.png (every piece, first variant, snapped, 1x and 4x side by side).
// Snapped uses the variant's palette set (params.set, default 'hub') and the engine's own LUT.
//
// --stats (R4, TOOLS): also measures every variant and writes out/sheets/_stats.json + a table. The numbers
// answer the two faults the R3 placeholder frame was failed for (docs/reviews/round-3):
//   ramps        how many palette ramps the albedo uses, the share on the biggest one, and the share of
//                pixels on no ramp at all (colours must come from ramps)
//   hop %        neighbouring albedo pixels that sit on DIFFERENT ramps: a material painted as calm masses on
//                one ramp scores low; per-brick random tones that jump between unrelated ramps score high
//   snap hop %   the same after the palette snap (a calm albedo can still snap to a grey/orange checker)
//   speckle %    snapped pixels that differ from all four neighbours, and the share of 8 px blocks that
//                carry such pixels (ordered-dither speckle laid over a surface)
//   luma         p5 / p50 / p95 of the lit preview (Rec.601, 0..255), for value-range checks
// Same definitions as tools/review/lib.mjs measure(); these are evidence for the sheet you still LOOK at.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { artIds, getArt, bakeArt, refRectFor, renderPreview, rampIndexOf } from '../src/engine/art/index.js';
import '../src/engine/anim/index.js';
import { decodePng, encodePng } from './png.mjs';
import { Img, textWidth } from './image.mjs';
import { measure } from './review/lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(k);
const OUT = arg('--out', join(ROOT, 'out', 'sheets'));
const ONLY = arg('--only')?.split(',');
const SEED = Number(arg('--seed', '1'));
const S4 = Number(arg('--scale', '4'));
const REF = has('--ref') || has('--ref-file');
const REF_FILE = arg('--ref-file'), REF_RECT = arg('--ref-rect')?.split(',').map(Number);

const BG = 0x14131a, INK = 0xd8d4c8, DIM = 0x8a8696, WARN = 0xf29b38, PAD = 8, GAP = 6;

const refCache = new Map();
function loadRef(path) {
  if (!path) return { status: 'none' };
  if (refCache.has(path)) return refCache.get(path);
  const p = join(ROOT, path);
  let r;
  if (!existsSync(p)) r = { status: 'missing' };
  else if (!p.endsWith('.png')) r = { status: 'error', msg: 'only PNG refs are decoded (crop or convert first)' };
  else { try { r = { status: 'ok', img: decodePng(readFileSync(p)) }; } catch (e) { r = { status: 'error', msg: String(e.message || e) }; } }
  refCache.set(path, r);
  return r;
}

const label = (v) => Object.entries(v).map(([k, x]) => `${k}=${typeof x === 'object' ? JSON.stringify(x) : x}`).join(' ') || 'default';

function sheetFor(id) {
  const def = getArt(id);
  const variants = def.variants?.length ? def.variants : [{}];
  const bakes = variants.map((v) => ({ v, buf: bakeArt(id, v, SEED), set: v.set ?? def.params?.set ?? 'hub' }));
  const pw = Math.max(...bakes.map((b) => b.buf.w)), ph = Math.max(...bakes.map((b) => b.buf.h));
  const c4w = Math.max(pw * S4, textWidth('EMISSIVE') + 4), c4h = ph * S4, c1w = Math.max(pw, textWidth('SNAP') + 4);
  const refPath = REF ? (REF_FILE ?? def.ref) : null;
  const ref = REF ? loadRef(refPath) : { status: 'off' };
  const leftW = 2 * c1w + GAP + 12, refW = REF ? c4w + GAP : 0;
  const head = 34, blockH = 14 + 2 * (12 + c4h) + GAP * 2;
  const Wd = PAD * 2 + leftW + refW + 3 * c4w + 2 * GAP, Hd = head + bakes.length * blockH + PAD;
  const img = new Img(Wd, Hd, BG);
  img.text(id, PAD, PAD, INK);
  const note = !REF ? `seed ${SEED}  (no --ref)` : ref.status === 'ok' ? `ref ${refPath}` : ref.status === 'none' ? 'no reference declared' : `ref ${ref.status} ${refPath ?? ''} ${ref.msg ?? ''}`;
  img.text(note, PAD + textWidth(id) + 12, PAD, REF && ref.status !== 'ok' ? WARN : DIM);
  bakes.forEach(({ v, buf, set }, r) => {
    const y0 = head + r * blockH;
    img.text(`${label(v)}  ${buf.w}x${buf.h}  palette ${set}`, PAD, y0, DIM);
    const cy = y0 + 14;
    // 1x
    [['1X', 'albedo'], ['SNAP', 'snapped']].forEach(([t, m], k) => {
      const x0 = PAD + k * (c1w + GAP);
      img.text(t, x0, cy, DIM);
      img.checker(x0, cy + 12, buf.w, buf.h, 2);
      img.blit(renderPreview(buf, m, { palette: set }), buf.w, buf.h, x0, cy + 12, 1);
    });
    let xr = PAD + leftW;
    if (REF) {
      img.text('REF', xr, cy, DIM);
      img.checker(xr, cy + 12, c4w, c4h);
      if (ref.status === 'ok') {
        const crop = (REF_FILE ? REF_RECT : refRectFor(def, v)) ?? [0, 0, ref.img.w, ref.img.h];
        img.blitFit(ref.img.rgba, ref.img.w, crop, xr, cy + 12, c4w, c4h);
      } else img.text(ref.status === 'none' ? 'NONE' : 'MISSING', xr + 4, cy + 16, WARN);
      xr += c4w + GAP;
    }
    [['albedo', 'lit', 'snapped'], ['normal', 'height', 'emissive']].forEach((row, ri) => row.forEach((m, k) => {
      const x0 = xr + k * (c4w + GAP), yy = cy + ri * (12 + c4h + GAP);
      img.text(m, x0, yy, DIM);
      img.checker(x0, yy + 12, c4w, c4h);
      img.blit(renderPreview(buf, m, { palette: set }), buf.w, buf.h, x0 + ((c4w - buf.w * S4) >> 1), yy + 12 + ((c4h - buf.h * S4) >> 1), S4);
    }));
  });
  return { img, ref: ref.status, size: `${pw}x${ph}`, variants: bakes.length };
}

/**
 * Ramp use and neighbour hops of an RGBA preview (alpha 0 = empty). Exported for tools/checks/tools.mjs.
 * @returns {{ pixels:number, colours:number, ramps:number, top_ramp:string|null, top_ramp_pct:number, off_ramp_pct:number, hop_pct:number, by_ramp:Record<string,number> }}
 */
export function rampStats(rgba, w, h) {
  const ramp = new Array(w * h).fill(undefined), by = new Map(), cols = new Set(); let n = 0, off = 0;
  for (let i = 0; i < w * h; i++) {
    if (rgba[i * 4 + 3] < 128) continue;
    const c = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2]; cols.add(c); n++;
    const hit = rampIndexOf(c); ramp[i] = hit ? hit[0] : null;
    if (!hit) off++; else by.set(hit[0], (by.get(hit[0]) ?? 0) + 1);
  }
  let pairs = 0, hops = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (ramp[i] === undefined) continue;
    for (const j of [x + 1 < w ? i + 1 : -1, y + 1 < h ? i + w : -1]) if (j >= 0 && ramp[j] !== undefined) { pairs++; if (ramp[i] !== ramp[j]) hops++; }
  }
  const top = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
  const pct = (v, d) => Math.round((1000 * v) / (d || 1)) / 10;
  return { pixels: n, colours: cols.size, ramps: by.size, top_ramp: top?.[0] ?? null, top_ramp_pct: pct(top?.[1] ?? 0, n), off_ramp_pct: pct(off, n), hop_pct: pct(hops, pairs),
    by_ramp: Object.fromEntries([...by.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(v, n)])) };
}

function statsFor(id) {
  const def = getArt(id), variants = def.variants?.length ? def.variants : [{}];
  return variants.map((v) => {
    const buf = bakeArt(id, v, SEED), set = v.set ?? def.params?.set ?? 'hub';
    const alb = renderPreview(buf, 'albedo'), snap = renderPreview(buf, 'snapped', { palette: set }), lit = renderPreview(buf, 'lit', { palette: set });
    const mask = new Uint8Array(buf.w * buf.h); for (let i = 0; i < mask.length; i++) mask[i] = alb[i * 4 + 3] < 128 ? 1 : 0;
    const a = rampStats(alb, buf.w, buf.h), s = rampStats(snap, buf.w, buf.h);
    const ms = measure({ w: buf.w, h: buf.h, rgba: snap }, mask), ml = measure({ w: buf.w, h: buf.h, rgba: lit }, mask);
    return { id, variant: label(v), size: `${buf.w}x${buf.h}`, palette: set, albedo: a, snapped: { colours: s.colours, ramps: s.ramps, top_ramp: s.top_ramp, top_ramp_pct: s.top_ramp_pct, off_ramp_pct: s.off_ramp_pct, hop_pct: s.hop_pct, isolated_pct: ms.texture.isolated_pct, speckled_area_pct: ms.texture.speckled_area_pct },
      lit_luma: { p5: ml.luma.p5, p50: ml.luma.p50, p95: ml.luma.p95 } };
  });
}

function overview(ids) {
  const cells = ids.map((id) => {
    const def = getArt(id), v = def.variants?.[0] ?? {}, buf = bakeArt(id, v, SEED);
    const set = v.set ?? def.params?.set ?? 'hub';
    const px = renderPreview(buf, 'snapped', { palette: set });
    return { id, buf, px, w: Math.max(buf.w + GAP + buf.w * 2, textWidth(id)), h: buf.h * 2 };
  });
  const perRow = 3, colW = Math.max(...cells.map((c) => c.w)), rowH = Math.max(...cells.map((c) => c.h)) + 18;
  const rows = Math.ceil(cells.length / perRow);
  const img = new Img(PAD * 2 + Math.min(perRow, cells.length) * (colW + GAP), PAD * 2 + rows * rowH, BG);
  cells.forEach((c, i) => {
    const x = PAD + (i % perRow) * (colW + GAP), y = PAD + ((i / perRow) | 0) * rowH;
    img.text(c.id, x, y, DIM);
    img.blit(c.px, c.buf.w, c.buf.h, x, y + 14, 1);
    img.blit(c.px, c.buf.w, c.buf.h, x + c.buf.w + GAP, y + 14, 2);
  });
  return img;
}

if (!process.argv[1] || fileURLToPath(import.meta.url) !== process.argv[1]) { /* imported (tools/checks/tools.mjs uses rampStats): do not run the CLI */ } else {
mkdirSync(OUT, { recursive: true });
const ids = artIds().filter((id) => !ONLY || ONLY.includes(id));
if (!ids.length) { console.error('no art matched'); process.exit(1); }
const rows = [];
for (const id of ids) {
  const t0 = process.hrtime.bigint();
  const { img, ref, size, variants } = sheetFor(id);
  writeFileSync(join(OUT, `${id}.png`), encodePng(img.w, img.h, img.rgba));
  rows.push(`${id.padEnd(22)} ${size.padEnd(8)} ${String(variants).padStart(2)} variant(s)  ref: ${ref.padEnd(7)} ${(Number(process.hrtime.bigint() - t0) / 1e6).toFixed(0)} ms`);
}
const ov = overview(ids);
writeFileSync(join(OUT, '_overview.png'), encodePng(ov.w, ov.h, ov.rgba));
console.log(rows.join('\n'));
console.log(`\n${ids.length} sheet(s) + _overview.png -> ${OUT}`);
if (has('--stats')) {
  const all = ids.flatMap(statsFor);
  writeFileSync(join(OUT, '_stats.json'), JSON.stringify(all, null, 1));
  console.log(`\n${'piece / variant'.padEnd(44)} ${'ramps'.padStart(5)} ${'top ramp'.padEnd(22)} ${'top%'.padStart(5)} ${'off%'.padStart(5)} ${'hop%'.padStart(5)} | ${'snap hop%'.padStart(9)} ${'iso%'.padStart(5)} ${'speck%'.padStart(6)} | lit luma p5/p50/p95`);
  for (const r of all) console.log(`${`${r.id} ${r.variant}`.slice(0, 44).padEnd(44)} ${String(r.albedo.ramps).padStart(5)} ${String(r.albedo.top_ramp).slice(0, 22).padEnd(22)} ${String(r.albedo.top_ramp_pct).padStart(5)} ${String(r.albedo.off_ramp_pct).padStart(5)} ${String(r.albedo.hop_pct).padStart(5)} | ${String(r.snapped.hop_pct).padStart(9)} ${String(r.snapped.isolated_pct).padStart(5)} ${String(r.snapped.speckled_area_pct).padStart(6)} | ${r.lit_luma.p5}/${r.lit_luma.p50}/${r.lit_luma.p95}`);
  console.log(`\nstats -> ${join(OUT, '_stats.json')}`);
}
}
