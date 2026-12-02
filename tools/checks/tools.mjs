// TOOLS checks (R4, owner TOOLS): the review kit (tools/review), the motion tools (tools/motion) and the
// sheet statistics. Hermetic: every fixture is made here (synthetic frames in Node, synthetic colour-coded
// mannequin clips from tools/motion/synth.py), no video, no browser, no fal. Scratch lives in a fresh temp
// folder, so eight builders can run this at once.
//
// Every check that stands for something a person would see has a negative control that MUST fail the same
// test: the old behaviour (raw segmentation, the silhouette loop, fixed-length pose, the root-anchored far
// leg) or a frame without the thing measured. A control that passes fails this file.
//   node tools/checks/tools.mjs
// The regression on the real R2c videos is its own command (tools/py tools/motion/regress.py, about 20 min);
// its last report is checked here only when it was made by the current tools/motion/motion.py.

import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { encodePng, decodePng } from '../png.mjs';
import { GW, GH, luma, measure, comparePair, maskFromRects, loadFrame, composeStrip, paletteDistance, paletteOf } from '../review/lib.mjs';
import { schedule } from '../review/strip.mjs';
import { rampStats } from '../sheets.mjs';
import { RAMPS } from '../../src/engine/art/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'samsara-tools-check-'));
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
/** ok must hold, and the control must NOT pass the same test */
const check = (name, ok, controlPasses, detail) => {
  if (!ok) fail(name, detail);
  else if (controlPasses) fail(name, `${detail}; THE CONTROL PASSED, so this test cannot see the fault`);
  else pass(name, detail);
};

// ---- fixtures: synthetic frames ---------------------------------------------------------------------
const frame = (fn, w = GW, h = GH) => { const rgba = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), o = (y * w + x) * 4; rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = 255; } return { w, h, rgba }; };
const g = (v) => [v, v, v];
const hash2 = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const inRect = (x, y, r) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];

// ---- 1. the luma ruler is the one the reviews used --------------------------------------------------
{
  const red = luma(255, 0, 0), m = measure(frame((x) => (x < GW / 2 ? g(20) : g(200))));
  const ok = Math.abs(red - 76.245) < 0.01 && m.luma.p5 === 20 && m.luma.p95 === 200;
  const rec709 = 0.2126 * 255;                                  // control: the other common formula
  check('review-luma', ok, Math.abs(rec709 - 76.245) < 0.01, `Rec.601 red = ${red.toFixed(2)} (docs/reviews numbers reproduce with this); split frame p5/p95 = ${m.luma.p5}/${m.luma.p95}; Rec.709 control gives ${rec709.toFixed(1)}`);
}

// ---- 2. value structure: bands, largest mass, filled -------------------------------------------------
{
  // a "placeholder room": one mid wall over 70 % of the frame, detail elsewhere
  const wall = [0, 0, GW, 252];
  const room = frame((x, y) => (inRect(x, y, wall) ? g(50) : g(hash2(x >> 2, y >> 2) < 0.5 ? 10 : 150)));
  const broken = frame((x, y) => (inRect(x, y, wall) ? g([24, 50, 90, 130][((x >> 4) + (y >> 4)) % 4]) : g(hash2(x >> 2, y >> 2) < 0.5 ? 10 : 150)));
  const a = measure(room), b = measure(broken), t = (m) => m.largest_mass.pct >= 65 && m.largest_mass.band === 'mid';
  check('review-largest-mass', t(a), t(b), `uniform 70 % wall: largest mass ${a.largest_mass.pct} % (${a.largest_mass.band}); broken into four bands (control): ${b.largest_mass.pct} %`);
  const flat = measure(frame(() => g(60))), tex = measure(frame((x, y) => g(40 + ((x * 7 + y * 13) % 5) * 12)));
  check('review-filled', tex.filled_pct > 95, flat.filled_pct > 95, `textured frame filled ${tex.filled_pct} %; flat frame (control) ${flat.filled_pct} %`);
  const bands = measure(frame((x) => g([5, 25, 50, 90, 200][Math.min(4, (x / 128) | 0)]))).bands_pct;
  const even = Object.values(bands).every((v) => Math.abs(v - 20) < 0.5);
  check('review-bands', even, Object.values(measure(frame(() => g(50))).bands_pct).every((v) => Math.abs(v - 20) < 0.5), `five equal stripes read as ${JSON.stringify(bands)}`);
}

// ---- 3. light placement: brightest region, corners, HUD mask -----------------------------------------
{
  const lamp = (cx, cy) => frame((x, y) => { const d = Math.hypot(x - cx, y - cy); return g(Math.round(18 + 200 * Math.max(0, 1 - d / 60))); });
  const A = measure(lamp(500, 100)), B = measure(lamp(100, 260));
  const t = (m) => m.brightest.cell[0] === 480 && m.brightest.cell[1] === 80 && Math.hypot(m.brightest.centroid[0] - 500, m.brightest.centroid[1] - 100) < 6;
  check('review-brightest', t(A), t(B), `lamp at 500,100: cell ${A.brightest.cell.slice(0, 2)}, top-5% centroid ${A.brightest.centroid}; lamp moved to 100,260 (control): cell ${B.brightest.cell.slice(0, 2)}`);
  const vign = measure(frame((x, y) => g(Math.round(140 * Math.max(0, 1 - Math.hypot((x - 320) / 320, (y - 180) / 180))))));
  const flat = measure(frame(() => g(90)));
  check('review-corners', vign.corners.ratio < 0.35, flat.corners.ratio < 0.35, `dark-cornered frame: corners/centre ${vign.corners.ratio}; flat frame (control) ${flat.corners.ratio}`);
  // a bright HUD in the corner steals the brightest cell unless it is masked
  const hud = frame((x, y) => (inRect(x, y, [8, 8, 100, 30]) ? [255, 255, 255] : g(Math.round(18 + 150 * Math.max(0, 1 - Math.hypot(x - 420, y - 200) / 50)))));
  const masked = measure(hud, maskFromRects('0,0,120,40')), bare = measure(hud);
  const t2 = (m) => m.brightest.cell[0] === 400 && m.brightest.cell[1] === 200;
  check('review-mask', t2(masked) && masked.masked_pct > 2, t2(bare), `with the HUD masked the brightest cell is the lamp ${masked.brightest.cell.slice(0, 2)} (p95 ${masked.luma.p95}); unmasked (control) it is the HUD ${bare.brightest.cell.slice(0, 2)}`);
}

// ---- 4. foreground framing ----------------------------------------------------------------------------
{
  // black teeth along the top 20 % and a band along the bottom 15 %, plus a black box in the middle that touches no edge
  const scene = (ink) => frame((x, y) => (y < 72 || y >= 306 ? g(ink) : inRect(x, y, [300, 150, 40, 40]) ? g(ink) : g(110)));
  const a = measure(scene(4)), b = measure(scene(40));
  const want = (72 + 54) / 360 * 100, t = (m) => Math.abs(m.foreground.ink_pct - want) < 0.5;
  check('review-foreground', t(a) && Math.abs(a.foreground.top_quarter_pct - 80) < 1, t(b), `near-black frame bands: ${a.foreground.ink_pct} % (expected ${want.toFixed(1)}, the boxed island is not counted), top quarter ${a.foreground.top_quarter_pct} %; bands at luma 40 (control): ${b.foreground.ink_pct} %`);
}

// ---- 5. dither speckle and palette ----------------------------------------------------------------------
{
  const P = [[40, 44, 60], [52, 56, 74]], region = [0, 0, 320, 180];      // two close palette entries
  const dither = frame((x, y) => (inRect(x, y, region) ? P[(x + y) & 1] : P[0]));
  const clean = frame(() => P[0]);
  const a = measure(dither), b = measure(clean), t = (m) => m.texture.speckled_area_pct > 20 && m.texture.checker_pct > 20;
  check('review-speckle', t(a) && a.texture.compare === 'exact', t(b), `50 % dither over a quarter of the frame: speckled area ${a.texture.speckled_area_pct} %, checker ${a.texture.checker_pct} %, isolated ${a.texture.isolated_pct} %; flat (control) ${b.texture.speckled_area_pct} %`);
  // palette distance: the same palette is 0; a palette pushed toward orange is far
  const pal = (shift) => frame((x) => { const k = (x / 80) | 0; return [Math.min(255, 30 + k * 20 + shift), 40 + k * 18, Math.max(0, 60 + k * 15 - shift)]; });
  const m0 = measure(pal(0)), m1 = measure(pal(0)), m2 = measure(pal(70));
  const same = comparePair(pal(0), pal(0), m0, m1).palette.a_to_b.mean, far = comparePair(pal(0), pal(70), m0, m2).palette.a_to_b;
  check('review-palette-distance', same === 0 && far.mean > 0.05 && far.far_pct > 50, far.mean === 0, `identical palettes ${same}; warm-shifted palette mean ${far.mean}, ${far.far_pct} % of the frame past 0.05`);
  // an unsnapped frame (thousands of colours) is binned, not listed colour by colour
  const soft = measure(frame((x, y) => [x % 256, y % 256, (x + y) % 256]));
  check('review-palette-bins', soft.colour.snapped === false && soft.colour.palette < 4000 && soft.texture.compare.startsWith('oklab'), soft.colour.unique < 257, `soft frame: ${soft.colour.unique} colours, working palette ${soft.colour.palette}, neighbour test ${soft.texture.compare}`);
  const pd = paletteDistance(paletteOf(new Map([[0x102030, 10]]), 10), paletteOf(new Map([[0x102030, 5], [0xffffff, 5]]), 10));
  if (pd.mean === 0) pass('review-palette-nearest', 'a colour present in the other palette is at distance 0'); else fail('review-palette-nearest', JSON.stringify(pd));
}

// ---- 6. pair numbers and loading ---------------------------------------------------------------------------
{
  const scene = frame((x, y) => g(Math.round(20 + 180 * (x / GW) * (y / GH))));
  const inv = frame((x, y) => g(Math.round(200 - 180 * (x / GW) * (y / GH))));
  const ma = measure(scene), mi = measure(inv);
  const self = comparePair(scene, scene, ma, measure(scene)), opp = comparePair(scene, inv, ma, mi);
  const t = (p) => p.value_structure.corr_8px > 0.99 && p.pixel.mean_dE === 0;
  check('review-pair', t(self), t(opp), `a frame against itself: value corr ${self.value_structure.corr_8px}, dE ${self.pixel.mean_dE}; against its negative (control): corr ${opp.value_structure.corr_8px}, luma gap p95 ${opp.luma_gap.p95}`);
  // loading: an exact 2x capture decimates back to the same bytes; a 2x image that is NOT an upscale goes to pixelize
  const up = (f, k) => { const o = new Uint8Array(f.w * k * f.h * k * 4); for (let y = 0; y < f.h * k; y++) for (let x = 0; x < f.w * k; x++) o.set(f.rgba.subarray((((y / k) | 0) * f.w + ((x / k) | 0)) * 4, (((y / k) | 0) * f.w + ((x / k) | 0)) * 4 + 4), (y * f.w * k + x) * 4); return { w: f.w * k, h: f.h * k, rgba: o }; };
  const big = up(scene, 2), p2 = join(TMP, 'cap2x.png'); writeFileSync(p2, encodePng(big.w, big.h, big.rgba));
  const l2 = loadFrame(p2, { outDir: TMP });
  const same = l2.w === GW && l2.h === GH && Buffer.compare(Buffer.from(l2.rgba), Buffer.from(scene.rgba)) === 0;
  const soft = frame((x, y) => g(Math.round(128 + 100 * Math.sin(x / 3.1) * Math.cos(y / 2.7))), GW * 2, GH * 2), p3 = join(TMP, 'soft2x.png'); writeFileSync(p3, encodePng(soft.w, soft.h, soft.rgba));
  const l3 = loadFrame(p3, { outDir: TMP });
  check('review-load', same && l2.how === 'decimate x2' && l3.w === GW && l3.h === GH, l3.how.startsWith('decimate'), `2x capture -> ${l2.how}, bytes equal ${same}; a 1280x720 painting (control for the upscale test) -> ${l3.how.split(' ')[0]}`);
}

// ---- 7. strips: world-space shifting ---------------------------------------------------------------------------
{
  // a world with a post planted at world x 132 and a subject (white box) that walks 9 px per step; the camera follows it
  const POST = 132, mk = (i, camFollows) => {
    const sx = 150 + i * 9, cam = { x: camFollows ? sx - 300 : 0, y: 40 };
    const f = frame((x, y) => { const wx = x + cam.x, wy = y + cam.y; return wx >= POST && wx < POST + 2 ? [255, 0, 0] : (wx >= sx - 4 && wx < sx + 4 && wy >= 200 && wy < 228) ? [255, 255, 255] : [20, 22, 30]; });
    return { ...f, cam, feet: { x: sx, y: 228 }, tick: i * 3 };
  };
  const frames = Array.from({ length: 8 }, (_, i) => mk(i, true));
  const col = (img, row, pred, x0 = 0, x1 = img.w) => { for (let x = x0; x < x1; x++) { const o = (row * img.w + x) * 4; if (pred(img.rgba[o], img.rgba[o + 1], img.rgba[o + 2])) return x; } return -1; };
  const isRed = (r, gg, b) => r > 200 && gg < 60 && b < 60, isWhite = (r, gg, b) => r > 240 && gg > 240 && b > 240;
  const scan = (fr, shift) => {
    const use = shift ? fr : fr.map((f) => ({ ...f, cam: { x: 0, y: f.cam.y } }));           // control: the camera is NOT taken out
    const { img, layout } = composeStrip(use, { cellW: 48, cellH: 48, scale: 2 }), W = layout.world;
    const posts = W.rows.map((r) => col(img, r.y + 20, isRed)), subj = W.rows.map((r) => col(img, r.y + W.h * W.scale - 20, isWhite));
    return { posts, subj, scale: W.scale, layout, img };   // posts / subj: first red / white pixel of each world row
  };
  const a = scan(frames, true), b = scan(frames, false);
  const aligned = (s) => s.posts.every((p) => p >= 0 && p === s.posts[0]) && s.subj.slice(1).every((x, i) => x - s.subj[i] === 9 * s.scale);
  check('strip-world', aligned(a), aligned(b), `world block: the planted post sits at x ${a.posts[0]} in all ${a.posts.length} rows and the subject advances ${9 * a.scale} px per row (9 world px x${a.scale}); without the camera shift (control) the post lands at ${[...new Set(b.posts)].join('/')}`);
  // locked cells: the subject is at the same place in every cell
  const locked = a.layout.cells.map((c) => col(a.img, c.y + 30 * 2, isWhite, c.x, c.x + 96) - c.x);
  if (locked.every((v) => v === locked[0] && v > 0)) pass('strip-locked', `subject at cell x ${locked[0]} in all ${locked.length} locked cells`); else fail('strip-locked', locked.join(','));
  const s = schedule('right:3,wait:2,tap:jump,+dash,wait:4,-dash');
  const ev = [...s.events.entries()].sort((p, q) => p[0] - q[0]).map(([t, l]) => `${t}:${l.map((j) => j.includes('hold') ? '+' + j.match(/"(\w+)"/)[1] : '-' + j.match(/"(\w+)"/)[1]).join('')}`).join(' ');
  if (ev === '0:+right 3:-right 5:+jump 6:-jump+dash 10:-dash' && s.length === 10) pass('strip-schedule', ev); else fail('strip-schedule', `${ev} (length ${s.length})`);
  let threw = false; try { schedule('goto:hub'); } catch { threw = true; }
  if (threw) pass('strip-schedule-guard', 'goto in --script is refused (it belongs in --pre)'); else fail('strip-schedule-guard', 'goto was accepted');
}

// ---- 8. compare.mjs end to end --------------------------------------------------------------------------------
{
  const a = frame((x, y) => (y > 300 ? g(3) : g(Math.round(30 + 60 * hash2(x >> 3, y >> 3))))), b = frame((x, y) => g(Math.round(40 + 150 * Math.max(0, 1 - Math.hypot(x - 320, y - 150) / 200))));
  writeFileSync(join(TMP, 'a.png'), encodePng(a.w, a.h, a.rgba)); writeFileSync(join(TMP, 'b.png'), encodePng(b.w, b.h, b.rgba));
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/review/compare.mjs'), '--a', join(TMP, 'a.png'), '--b', join(TMP, 'b.png'), '--name', 'cli', '--out', TMP, '--split', '--quiet'], { encoding: 'utf8' });
  const board = existsSync(join(TMP, 'cli-board.png')) ? decodePng(readFileSync(join(TMP, 'cli-board.png'))) : null;
  const js = existsSync(join(TMP, 'cli.json')) ? JSON.parse(readFileSync(join(TMP, 'cli.json'), 'utf8')) : null;
  const ok = r.status === 0 && board && board.w === 8 + 2 * 648 && js?.pair?.palette?.a_to_b && js.a.foreground.ink_pct > 15 && existsSync(join(TMP, 'cli-values-a.png')) && existsSync(join(TMP, 'cli-diff.png'));
  const bad = spawnSync(process.execPath, [join(ROOT, 'tools/review/compare.mjs')], { encoding: 'utf8' });
  check('review-cli', ok, bad.status === 0, `compare.mjs wrote a ${board?.w}x${board?.h} board, 8 panels and JSON (A foreground ${js?.a.foreground.ink_pct} %); with no --a (control) it exits ${bad.status}`);
}

// ---- 9. sheet statistics ------------------------------------------------------------------------------------------
{
  const names = Object.keys(RAMPS), r0 = RAMPS[names[0]], r1 = RAMPS[names.find((n) => n.split('.')[0] === names[0].split('.')[0] && n !== names[0] && !RAMPS[n].some((c) => r0.includes(c)))];
  const px = (fn, w = 16, h = 16) => { const o = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y); o.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * w + x) * 4); } return o; };
  const calm = rampStats(px((x, y) => r0[((x >> 3) + (y >> 3)) % 2]), 16, 16);                    // clustered tones of ONE ramp
  const hop = rampStats(px((x, y) => (((x >> 1) + (y >> 1)) & 1 ? r0[1] : r1[1])), 16, 16);          // brick by brick on two unrelated ramps
  const off = rampStats(px(() => 0x123457), 16, 16);
  const t = (s) => s.ramps === 1 && s.hop_pct === 0 && s.off_ramp_pct === 0;
  check('sheets-ramp-stats', t(calm) && off.off_ramp_pct === 100, t(hop), `one ramp in clusters: ${calm.ramps} ramp, hop ${calm.hop_pct} %; two ramps brick by brick (control): ${hop.ramps} ramps, hop ${hop.hop_pct} %; a colour on no ramp: off-ramp ${off.off_ramp_pct} %`);
}

// ---- 10. motion tools on synthetic mannequin clips (known joints) ----------------------------------------------------
const PY = join(ROOT, 'tools', 'py'), MOTION = join(ROOT, 'tools/motion/motion.py'), SYNTH = join(ROOT, 'tools/motion/synth.py');
const py = (script, ...args) => { const r = spawnSync(PY, [script, ...args.map(String)], { encoding: 'utf8', cwd: ROOT }); if (r.status !== 0) throw new Error(`${script.split('/').pop()} ${args.join(' ')}\n${r.stderr || r.stdout}`); return r.stdout; };
const m = (...a) => py(MOTION, ...a), J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const kpAt = (kpj, i) => kpj.frames.find((f) => f.i === i);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const median = (v) => { const s = [...v].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
try {
  const D = (n) => join(TMP, n);
  const synth = (scene, name, ...extra) => { py(SYNTH, '--scene', scene, '--out', D(name), ...extra); return J(join(D(name), 'truth.json')); };
  const seg = (name, ...extra) => m('segment', D(name), '--out', D(name + '-m' + (extra.includes('--raw') ? 'raw' : extra.includes('--no-islands') ? 'ni' : '')), '--classes', 'mannequin', ...extra);
  const pose = (masks, out, ...extra) => { m('pose', D(masks), '--out', D(out), ...extra); return J(D(out)); };
  const terr = (kp, truthDir, minConf = 0.75) => JSON.parse(m('truth', D(kp), join(D(truthDir), 'truth.json'), '--min-conf', minConf));

  // 10a. class-aware canonicalisation: no stray limb classes along anti-aliased edges
  const runT = synth('run', 'run'); seg('run'); seg('run', '--raw', '--bg', '#d4d4d4');
  const stray = (dir) => { // class pixels farther than a limb width from every bone of their own limb (work px = full / 2)
    const bones = { near_arm: ['shoulder_n', 'elbow_n', 'hand_n'], far_arm: ['shoulder_f', 'elbow_f', 'hand_f'], near_leg: ['hip_n', 'knee_n', 'ankle_n', 'toe_n'], far_leg: ['hip_f', 'knee_f', 'ankle_f', 'toe_f'] };
    const segd = (p, a, b) => { const abx = b[0] - a[0], aby = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1))); return Math.hypot(p[0] - a[0] - t * abx, p[1] - a[1] - t * aby); };
    let n = 0;
    for (const fr of runT.frames.slice(0, 20)) for (const [cls, js] of Object.entries(bones)) {
      const im = decodePng(readFileSync(join(D(dir), `c_${cls}_${String(fr.i).padStart(4, '0')}.png`)));
      for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.rgba[(y * im.w + x) * 4] > 127) {
        const p = [x * 2 + 1, y * 2 + 1]; let best = 1e9; for (let k = 0; k + 1 < js.length; k++) best = Math.min(best, segd(p, fr.kp[js[k]], fr.kp[js[k + 1]]));
        if (best > 16) n++;
      }
    }
    return n;
  };
  const sSnap = stray('run-m'), sRaw = stray('run-mraw');
  check('motion-canon', sSnap === 0, sRaw === 0, `limb-class pixels away from their own limb over 20 frames: ${sSnap} after the class snap; ${sRaw} with --raw (control: blended edges become other limbs)`);

  // 10b. the loop finder never returns the half stride
  const lc = JSON.parse(m('loop', D('run-m'), '--min', 6, '--max', 30, '--mode', 'class')), ls = JSON.parse(m('loop', D('run-m'), '--min', 6, '--max', 30, '--mode', 'silhouette'));
  const full = (r) => r.periods[0].lag === 20;
  check('motion-loop', full(lc) && lc.iou_at_half_lag < lc.periods[0].mean_iou - 0.2, full(ls), `period-20 run: class-aware lag ${lc.periods[0].lag} (IoU ${lc.periods[0].mean_iou}, at the half lag ${lc.iou_at_half_lag}); silhouette (control) lag ${ls.periods[0].lag}`);
  if (ls.half_stride_suspect === true) pass('motion-loop-warning', `silhouette mode says its lag ${ls.periods[0].lag} may be half a stride`); else fail('motion-loop-warning', `half_stride_suspect = ${ls.half_stride_suspect}`);
  const auto = JSON.parse(m('loop', D('run-m'), '--min', 6, '--max', 30));
  if (auto.mode === 'class' && full(auto)) pass('motion-loop-default', 'with class masks the default mode is class-aware'); else fail('motion-loop-default', JSON.stringify(auto.periods[0]));

  // 10c. joints from the mask shape, not fixed profile lengths
  pose('run-m', 'run-kp.json'); pose('run-m', 'run-kpp.json', '--method', 'profile');
  const eS = terr('run-kp.json', 'run'), eP = terr('run-kpp.json', 'run', 0);
  const good = (e) => e.median_err_pct_of_H <= 3.0 && e.per_joint_median_pct.knee_n <= 3 && e.per_joint_median_pct.knee_f <= 3.5 && e.per_joint_median_pct.elbow_n <= 3;
  check('motion-pose-shape', good(eS), good(eP), `run, joint error as % of figure height: shape median ${eS.median_err_pct_of_H} (knees ${eS.per_joint_median_pct.knee_n}/${eS.per_joint_median_pct.knee_f}, elbows ${eS.per_joint_median_pct.elbow_n}/${eS.per_joint_median_pct.elbow_f}); fixed-length profile (control) median ${eP.median_err_pct_of_H} (knees ${eP.per_joint_median_pct.knee_n}/${eP.per_joint_median_pct.knee_f})`);

  // 10d. standing, overlapped legs: the far knee is not a third of the way down; the hidden far arm gives no joint
  const standT = synth('stand', 'stand'); seg('stand'); const st = pose('stand-m', 'stand-kp.json'), stL = pose('stand-m', 'stand-kpl.json', '--legacy-partial');
  const kneeErr = (kpj, T, j) => median(kpj.frames.filter((f) => f.kp[j]).map((f) => dist(f.kp[j], T.frames[f.i - 1].kp[j]))) / T.figure_height_px * 100;
  const kS = kneeErr(st, standT, 'knee_f'), kL = kneeErr(stL, standT, 'knee_f');
  check('motion-far-knee-standing', kS <= 5, kL <= 5, `far leg showing from mid-thigh down behind the near leg: far knee error ${kS.toFixed(1)} % of height; reading it from its own visible top (--legacy-partial, control) ${kL.toFixed(1)} %`);
  const invented = st.frames.filter((f) => f.kp.elbow_f || f.kp.hand_f).length, flagged = st.frames.filter((f) => f.flags.some((x) => /^arm-f-(hidden|occluded)$/.test(x))).length;
  const ppf = pose('stand-m', 'stand-kpp.json', '--method', 'profile').frames.filter((f) => f.kp.elbow_f || f.kp.hand_f).length;
  check('motion-never-invent', invented === 0 && flagged === st.frames.length, false, `hidden far arm: ${invented} frames with a far elbow or hand, ${flagged} of ${st.frames.length} flagged (the R3 profile method emitted one on ${ppf})`);

  // 10e. far leg under a belly: not shifted one bone down
  const bellyT = synth('belly', 'belly', '--ball'); seg('belly'); const be = pose('belly-m', 'belly-kp.json'), beL = pose('belly-m', 'belly-kpl.json', '--legacy-partial');
  const bS = kneeErr(be, bellyT, 'knee_f'), bL = kneeErr(beL, bellyT, 'knee_f'), aS = kneeErr(be, bellyT, 'ankle_f'), aL = kneeErr(beL, bellyT, 'ankle_f');
  check('motion-far-leg-under-belly', bS <= 4 && aS <= 4, bL <= 4 && aL <= 4, `far leg showing from the knee down: knee / ankle error ${bS.toFixed(1)} / ${aS.toFixed(1)} % of height; read from its visible top (control): ${bL.toFixed(1)} / ${aL.toFixed(1)} % (one bone down)`);
  // 10f. a shaded joint ball must not cut the arm
  seg('belly', '--no-islands'); const beN = pose('belly-mni', 'belly-kpn.json');
  const hand = (kpj) => kpj.frames.filter((f) => f.kp.hand_n && dist(f.kp.hand_n, bellyT.frames[f.i - 1].kp.hand_n) < 0.07 * bellyT.figure_height_px).length;
  check('motion-joint-ball', hand(be) === be.frames.length, hand(beN) === beN.frames.length, `dark ball on the near wrist: hand found at the arm's end on ${hand(be)} of ${be.frames.length} frames; without the island pass (control) on ${hand(beN)}`);

  // 10g. kneel: contact joint, scale drift, hand-key list, mirror fill, ankle keys
  synth('kneel', 'kneel'); seg('kneel'); const kn = pose('kneel-m', 'kneel-kp.json');
  spawnSync(process.execPath, [join(ROOT, 'tools/motion/render-clip.mjs'), '--rig-json', D('rig.json')], { encoding: 'utf8' });
  const rt = (name, ...a) => { const out = JSON.parse(m('retarget', D('kneel-kp.json'), '--rig', D('rig.json'), '--clip-id', name, '--out', D(name + '.json'), ...a)); return { rep: out, clip: J(D(name + '.json')) }; };
  const k1 = rt('kneel1', '--frames', '2,10,11', '--key-ticks', '4,6,6', '--stand', '1,8', '--root', 'fk');
  const contactOk = k1.rep.keys_info.k1.contact === 'knee_n' && k1.rep.keys_info.k2.contact === 'knee_n' && /^(toe|ankle)_/.test(k1.rep.keys_info.k0.contact ?? '');
  check('motion-contact', contactOk && k1.clip.poses.k1.root[1] > k1.clip.poses.k0.root[1] + 3, k1.rep.keys_info.k0.contact === 'knee_n', `standing key rests on ${k1.rep.keys_info.k0.contact}, kneeling keys on ${k1.rep.keys_info.k1.contact}; root y ${k1.clip.poses.k0.root[1]} -> ${k1.clip.poses.k1.root[1]} (the hip comes down)`);
  const drift = kn.frames.filter((f) => f.flags.includes('scale-drift')).map((f) => f.i), driftEarly = drift.filter((i) => i <= 12);
  check('motion-scale-drift', drift.length === 4 && drift.every((i) => i >= 13) && kn.scale_drift.max > 1.2, driftEarly.length > 0, `figure drawn 1.25x on frames 13-16: scale-drift flagged on ${drift.join(',')} (scale ${kn.scale_drift.min}..${kn.scale_drift.max}); none on the unscaled frames`);
  const hk = k1.clip.source.hand_key, k2 = rt('kneel2', '--frames', '2,10', '--key-ticks', '4,6', '--stand', '1,8', '--fill', 'mirror');
  const listed = hk.k1?.includes('hip_f') && hk.k1?.includes('knee_f') && !('hip_f' in k1.clip.poses.k1.rot) && !hk.k0?.includes('hip_f');
  check('motion-hand-key', listed && k2.clip.source.filled_from_near?.k1?.includes('hip_f') && k2.clip.poses.k1.rot.hip_f === k2.clip.poses.k1.rot.hip_n, hk.k0?.includes('hip_f') ?? false, `kneel key (far leg hidden): hand_key ${JSON.stringify(hk.k1)}, no far-leg rotation written; --fill mirror copies the near leg and records it; the standing key (control) lists none of them`);
  const runKeys = JSON.parse(m('retarget', D('run-kp.json'), '--rig', D('rig.json'), '--clip-id', 'run', '--out', D('runclip.json'), '--window', '1,21', '--keys', 10, '--cycle', '--ticks', 20, '--events', 'contacts'));
  const rc = J(D('runclip.json')), withAnk = Object.values(rc.poses).filter((p) => 'ankle_n' in p.rot).length;
  m('retarget', D('run-kpp.json'), '--rig', D('rig.json'), '--clip-id', 'runp', '--out', D('runclip-p.json'), '--window', '1,21', '--keys', 10, '--cycle', '--ticks', 20);
  const withAnkP = Object.values(J(D('runclip-p.json')).poses).filter((p) => 'ankle_n' in p.rot).length;
  check('motion-ankle-keys', withAnk >= 8 && rc.frames.reduce((s, f) => s + f.ticks, 0) === 20 && rc.events.length >= 2, withAnkP >= 8, `run retarget: ${withAnk} of 10 keys carry an ankle rotation, ${rc.events.length} footstep events, 20 ticks; from R3 profile keypoints (no toes, control): ${withAnkP}`);
  void runKeys;

  // 10h. bone-length sanity flags
  synth('run', 'glitch', '--glitch', 13); seg('glitch'); const gl = pose('glitch-m', 'glitch-kp.json'), g13 = kpAt(gl, 13), cleanRun = J(D('run-kp.json'));
  const isFlag = (f) => f.flags.includes('stretched:fore_n') && (f.bad ?? []).includes('elbow_n');
  const gr = JSON.parse(m('retarget', D('glitch-kp.json'), '--rig', D('rig.json'), '--clip-id', 'g', '--out', D('g.json'), '--frames', '13', '--key-ticks', '4'));
  check('motion-bone-flags', isFlag(g13) && gr.hand_key.k0?.includes('elbow_n') && !('elbow_n' in J(D('g.json')).poses.k0.rot), isFlag(kpAt(cleanRun, 13)), `near forearm drawn twice as long on frame 13: flags ${JSON.stringify(g13.flags)}, untrusted ${JSON.stringify(g13.bad)}; retarget leaves elbow_n out and lists it; the clean clip's frame 13 (control) has flags ${JSON.stringify(kpAt(cleanRun, 13).flags)}`);
  const qa = JSON.parse(m('qa', D('run-kp.json')));
  if (qa.bones.thigh_n && qa.ratios['thigh_n/shin_n'] > 0.8 && qa.ratios['thigh_n/shin_n'] < 1.25 && qa.reversed_knees.length === 0) pass('motion-qa', `run: thigh/shin ${qa.ratios['thigh_n/shin_n']}, far/near thigh ${qa.ratios['thigh_f/thigh_n']}, no reversed knees`); else fail('motion-qa', JSON.stringify(qa.ratios));
} catch (e) { fail('motion-synthetic', String(e.message || e).slice(0, 1500)); }

// ---- 11. the regression on the real R2c videos: only its last report, and only when it is current ------------------
{
  const rp = join(ROOT, 'out/motion/regress/report.json');
  if (!existsSync(rp)) console.log('SKIP motion-regress — no out/motion/regress/report.json (run: tools/py tools/motion/regress.py; needs the gitignored refs/video or refs/motion/*/frames)');
  else {
    const rep = JSON.parse(readFileSync(rp, 'utf8')), sha = createHash('sha256').update(readFileSync(MOTION)).digest('hex');
    if (rep.tool_sha256 !== sha) console.log('SKIP motion-regress — the report was made by an older tools/motion/motion.py; rerun tools/py tools/motion/regress.py');
    else if (rep.fail === 0 && rep.pass > 0) pass('motion-regress', `${rep.pass} rows against the critics' numbers on the R2c videos, ${rep.skip.length} clips skipped`);
    else fail('motion-regress', `${rep.fail} of ${rep.pass + rep.fail} rows fail: ${rep.rows.filter((r) => !r.pass).map((r) => `${r.clip}: ${r.test}`).join('; ')}`);
  }
}

try { rmSync(TMP, { recursive: true, force: true }); } catch { /* scratch */ }
console.log(failed ? `tools: ${failed} check(s) FAILED` : 'tools: all checks passed');
process.exit(failed ? 1 : 0);
