// Review kit: one command that puts a game capture next to a reference at the same 640x360 size and
// measures the things critics argue about (value structure, light placement, framing, palette).
// Owner: TOOLS (R4). Definitions of every number: tools/review/README.md.
//
//   node tools/review/compare.mjs --a <capture.png> [--b <reference.png|jpg>] [--name hub-vs-master]
//        [--out out/review] [--label GAME,REF] [--mask-a x,y,w,h;...] [--mask-b ...] [--hud-a emberwick]
//        [--hud-b emberwick] [--split] [--json] [--quiet]
//
// Inputs: a 640x360 PNG is used as is; an exact 2x/3x nearest upscale (a --scale 2 capture) is
// decimated; anything else (other sizes, JPG, painted references) goes through tools/pixelize.py
// --colors 0 into the output folder first. Use the locked *_game.png references where they exist.
// Masks are in 640x360 px and are left out of every number (HUD); they are hatched in the panels.
//
// Writes <out>/<name>-board.png (pair, value maps, block structure, difference, histogram, palettes),
// <out>/<name>.json (all numbers) and prints a table. --split also writes each panel as its own PNG.
// With --a only it measures one frame. Numbers are evidence, not a verdict: LOOK at the board.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../png.mjs';
import { Img, GW, GH, loadFrame, maskFromRects, HUD_PRESETS, measure, comparePair, panelFrame, panelValues, panelBlocks, panelDiff, panelHistPalette, rows, strip, BAND_NAMES, BAND_EDGES } from './lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes(k);
const A = arg('--a'), B = arg('--b');
if (!A) { console.error('usage: node tools/review/compare.mjs --a capture.png [--b reference.png] [--name n] [--out dir] [--mask-a x,y,w,h] [--hud-b emberwick] [--split] [--json]'); process.exit(2); }
const OUT = arg('--out', join(ROOT, 'out', 'review'));
const short = (p) => basename(p).replace(/\.[a-z]+$/i, '');
const NAME = arg('--name', B ? `${short(A)}-vs-${short(B)}` : short(A));
const [LA, LB] = (arg('--label', `A ${short(A)},B ${B ? short(B) : ''}`)).split(',');
mkdirSync(OUT, { recursive: true });

const maskSpec = (side) => [arg(`--mask-${side}`, ''), HUD_PRESETS[arg(`--hud-${side}`, 'none')] ?? ''].filter(Boolean).join(';');
const fa = loadFrame(A, { outDir: OUT }), ka = maskSpec('a') ? maskFromRects(maskSpec('a')) : null, ma = measure(fa, ka);
const fb = B ? loadFrame(B, { outDir: OUT }) : null, kb = B && maskSpec('b') ? maskFromRects(maskSpec('b')) : null, mb = fb ? measure(fb, kb) : null;
const pair = fb ? comparePair(fa, fb, ma, mb) : null;

// ---- board -------------------------------------------------------------------------------------
const PAD = 8, HEAD = 14, colW = GW, cols = fb ? 2 : 1;
const panels = [
  ['frame', panelFrame(fa, ka), fb && panelFrame(fb, kb)],
  [`value bands  ${BAND_NAMES.map((n, i) => `${n}<${BAND_EDGES[i] ?? 256}`).join(' ')}   yellow box = brightest 40 px cell, pink cross = centroid of the top 5 %, blue = corner boxes`, panelValues(fa, ma, ka), fb && panelValues(fb, mb, kb)],
  ['8 px block structure   orange outline = largest single-band mass, blue stipple = dark connected to the border (foreground frame)', panelBlocks(fa, ma), fb && panelBlocks(fb, mb)],
];
const extraH = 172, textRows = [];
const fmt = (m) => [
  `LUMA P5/P50/P95 ${m.luma.p5}/${m.luma.p50}/${m.luma.p95}  MEAN ${m.luma.mean}`,
  `BANDS % ${BAND_NAMES.map((n) => `${n} ${m.bands_pct[n]}`).join('  ')}`,
  `FILLED ${m.filled_pct}%   LARGEST MASS ${m.largest_mass.pct}% (${m.largest_mass.band})`,
  `BRIGHTEST CELL ${m.brightest.cell.slice(0, 2).join(',')} LUMA ${m.brightest.cell_luma}   TOP5% CENTROID ${m.brightest.centroid.join(',')} SPREAD ${m.brightest.spread_norm}`,
  `CORNERS TL ${m.corners.tl} TR ${m.corners.tr} BL ${m.corners.bl} BR ${m.corners.br}  CENTRE ${m.corners.centre}  RATIO ${m.corners.ratio}`,
  `FOREGROUND INK ${m.foreground.ink_pct}%  REL(<${m.foreground.rel_threshold}) ${m.foreground.rel_pct}%  TOP ${m.foreground.top_quarter_pct}% BOTTOM ${m.foreground.bottom_quarter_pct}%`,
  `TEXTURE EDGE ${m.texture.edge_pct}%  ISOLATED ${m.texture.isolated_pct}%  CHECKER ${m.texture.checker_pct}%  SPECKLED AREA ${m.texture.speckled_area_pct}%`,
  `COLOURS ${m.colour.unique} (${m.colour.snapped ? 'snapped' : 'not snapped'})  CHROMA ${m.colour.mean_chroma}  SAT ${m.colour.saturated_pct}%  NEUTRAL ${m.colour.neutral_pct}%  WARM ${m.colour.warm_pct_of_chromatic}%`,
];
textRows.push([fmt(ma), mb ? fmt(mb) : null]);
const pairLines = pair ? [
  `PIXEL DIFF  MEAN DE ${pair.pixel.mean_dE}  PAST 0.1 ${pair.pixel.past_0_1_pct}%  LUMA A-B ${pair.pixel.mean_luma_diff}  ABS ${pair.pixel.mean_abs_luma_diff}`,
  `VALUE STRUCTURE  CORR 8PX ${pair.value_structure.corr_8px}  40PX ${pair.value_structure.corr_40px}  SAME BAND ${pair.value_structure.same_band_pct}%`,
  `PALETTE OKLAB  A-B MEAN ${pair.palette.a_to_b.mean} P90 ${pair.palette.a_to_b.p90} FAR ${pair.palette.a_to_b.far_pct}%   B-A MEAN ${pair.palette.b_to_a.mean} P90 ${pair.palette.b_to_a.p90} FAR ${pair.palette.b_to_a.far_pct}%`,
  `LUMA GAP A-B  P5 ${pair.luma_gap.p5}  P50 ${pair.luma_gap.p50}  P95 ${pair.luma_gap.p95}`,
] : [];
const textH = 8 * 12 + 8 + (pair ? pairLines.length * 12 + 8 : 0);
const boardW = PAD + cols * (colW + PAD), boardH = PAD + panels.length * (HEAD + GH + PAD) + HEAD + (fb ? GH : extraH) + PAD + textH + PAD;
const board = new Img(boardW, boardH, 0x14131a);
let y = PAD;
panels.forEach(([title, pa, pb], r) => {
  board.text(r === 0 ? `${LA}  (${fa.how})` : title.slice(0, Math.floor((boardW - 2 * PAD) / 8)), PAD, y, r === 0 ? 0xf2a030 : 0x8a8696);
  if (r === 0 && fb) board.text(`${LB}  (${fb.how.split(' ')[0]})`, PAD + colW + PAD, y, 0x30c8e0);
  board.blit(pa.rgba, pa.w, pa.h, PAD, y + HEAD, 1);
  if (pb) board.blit(pb.rgba, pb.w, pb.h, PAD + colW + PAD, y + HEAD, 1);
  y += HEAD + GH + PAD;
});
const hp = panelHistPalette(ma, mb, GW, extraH);
if (fb) {
  board.text('LUMA DIFFERENCE A-B   ORANGE = A BRIGHTER, BLUE = A DARKER', PAD, y, 0x8a8696);
  const d = panelDiff(fa, fb, ma, mb); board.blit(d.rgba, d.w, d.h, PAD, y + HEAD, 1);
  board.blit(hp.rgba, hp.w, hp.h, PAD + colW + PAD, y + HEAD, 1);
  y += HEAD + GH + PAD;
} else { board.blit(hp.rgba, hp.w, hp.h, PAD, y + HEAD, 1); y += HEAD + extraH + PAD; }
fmt(ma).forEach((l, i) => board.text(l.slice(0, 79), PAD, y + i * 12, 0xf2a030));
if (mb) fmt(mb).forEach((l, i) => board.text(l.slice(0, 79), PAD + colW + PAD, y + i * 12, 0x30c8e0));
y += 8 * 12 + 8;
pairLines.forEach((l, i) => board.text(l, PAD, y + i * 12, 0xd8d4c8));
const save = (suffix, img) => { const f = join(OUT, `${NAME}-${suffix}.png`); writeFileSync(f, encodePng(img.w, img.h, img.rgba)); return f; };
const files = [save('board', board)];
if (has('--split')) {
  panels.forEach(([, pa, pb], r) => { const n = ['frame', 'values', 'blocks'][r]; files.push(save(`${n}-a`, pa)); if (pb) files.push(save(`${n}-b`, pb)); });
  if (fb) files.push(save('diff', panelDiff(fa, fb, ma, mb)));
  files.push(save('hist-palette', hp));
}
const json = { name: NAME, a: { src: A, how: fa.how, mask: maskSpec('a') || null, ...strip(ma) }, ...(fb ? { b: { src: B, how: fb.how, mask: maskSpec('b') || null, ...strip(mb) }, pair } : {}) };
const jf = join(OUT, `${NAME}.json`); writeFileSync(jf, JSON.stringify(json, null, 1)); files.push(jf);

if (has('--json')) console.log(JSON.stringify(json));
else if (!has('--quiet')) {
  const ra = rows(strip(ma)), rb = mb ? rows(strip(mb)) : null;
  console.log(`${'metric'.padEnd(34)} ${'A'.padStart(16)}${rb ? ' ' + 'B'.padStart(16) : ''}`);
  ra.forEach(([k, v], i) => console.log(`${k.padEnd(34)} ${v.padStart(16)}${rb ? ' ' + String(rb[i]?.[1] ?? '').padStart(16) : ''}`));
  if (pair) { console.log('\npair'); for (const [k, v] of rows(pair)) console.log(`${k.padEnd(34)} ${v}`); }
  console.log(`\nA: ${A} (${fa.how})${fb ? `\nB: ${B} (${fb.how})` : ''}`);
}
console.log(files.join('\n'));
