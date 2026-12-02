// Renderer checks (owner: RENDER, R3). Every check that stands for a claim keeps a negative
// control that MUST fail; if a control passes, the check itself is broken and this file fails
// (game-agent-harness locked practice).
//   node tools/checks/render.mjs              Node only, DOM-free parts (tools/check.mjs runs this)
//   node tools/checks/render.mjs --browser    + headless SwiftShader gates on tools/fixtures/render-test.html
//   node tools/checks/render.mjs --perf       + GPU-synced frame time on --gpu metal at q=med and q=low
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildLut, snapColor, runtimePalette, lutStats, handleLutMessage, paletteKey } from '../../src/engine/render/lut.js';
import { createLightSet, createShadowSlots, flickerFactor, UBO_FLOATS, MAX_LIGHTS } from '../../src/engine/render/lights.js';
import {
  decodeMaterial, GLOSS_EXP, polarRow, polarVisibility, buildSkyMap, skyVisibility, buildOccluderMask, sunDirFromAngle, POLAR_NO_HIT,
} from '../../src/engine/render/shading.js';
import { LOOK_DEFAULTS, lookFromSearch, mergeLook, qualityOf } from '../../src/engine/render/look.js';
import { materialTable, materialDef, MAT, MATF } from '../../src/engine/art/materials.js';
import { paletteFor, REALM_SETS } from '../../src/engine/art/palette.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BROWSER = process.argv.includes('--browser'), PERF = process.argv.includes('--perf');
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const bytesEq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

// ---- 1. render DOM-free modules stay DOM-free (core.mjs scans lut/layers; this adds RENDER's new ones) ----
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|WebGL2?RenderingContext|HTMLCanvasElement|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = ['look.js', 'lights.js', 'shading.js', 'lut.js', 'layers.js'].map((f) => `src/engine/render/${f}`);
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  const control = FORBIDDEN.test(strip('const t = performance.now();')) && FORBIDDEN.test(strip('window.x = 1'));
  if (bad.length) fail('render-dom-free', bad.slice(0, 8).join('\n  '));
  else if (!control) fail('render-dom-free', 'CONTROL PASSED: performance.now / window were not flagged');
  else pass('render-dom-free', `${files.length} render modules are DOM- and clock-free; planted performance.now/window control caught`);
}

// ---- 2. LUT: self-snap on every realm palette for the default AND a candidate dead zone; worker path ----
{
  const selfSnapFailures = (pal, lut) => {
    let f = 0;
    for (const c of pal) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (snapColor(lut, pal, (c >> 16) & 255, (c >> 8) & 255, c & 255, x, y) !== c) f++;
    return f;
  };
  const problems = [], notes = [];
  for (const set of REALM_SETS) {
    const pal = runtimePalette(paletteFor(set)).palette;
    for (const opts of [{}, { deadZone: 0.08 }, { deadZone: 0.3, maxDist: 0.3 }]) {
      const { lut } = buildLut(pal, opts);
      const f = selfSnapFailures(pal, lut);
      if (f) problems.push(`${set} ${JSON.stringify(opts)}: ${f} colour/Bayer pairs do not snap to themselves`);
      if (!(lutStats(lut).ditherPct > 0)) problems.push(`${set} ${JSON.stringify(opts)}: no cell dithers`);
      if (!Object.keys(opts).length) notes.push(`${set} ${pal.length}c dither ${lutStats(lut).ditherPct}%`);
    }
  }
  // the worker's message handler builds byte-identical tables (and keys them like the renderer)
  const preta = runtimePalette(paletteFor('preta')).palette;
  const direct = buildLut(preta, {}).lut, viaMsg = handleLutMessage({ id: 1, palette: preta, opts: {} });
  if (!viaMsg.lut || !bytesEq(direct, viaMsg.lut)) problems.push('worker handler LUT differs from buildLut');
  if (viaMsg.key !== paletteKey(preta, {})) problems.push('worker handler key differs from paletteKey');
  // controls: no pinning + no dead zone must break self-snap; other options must give other bytes
  const ctl = selfSnapFailures(preta, buildLut(preta, { pin: false, deadZone: 0 }).lut);
  const other = handleLutMessage({ id: 2, palette: preta, opts: { deadZone: 0.08 } }).lut;
  if (problems.length) fail('lut-self-snap', problems.slice(0, 6).join('; '));
  else if (ctl === 0) fail('lut-self-snap', 'CONTROL PASSED: an unpinned zero-dead-zone LUT self-snapped too, so the check cannot see pinning');
  else if (other && bytesEq(other, direct)) fail('lut-self-snap', 'CONTROL PASSED: dead zone 0.08 gave the same bytes as 0.45');
  else pass('lut-self-snap', `${REALM_SETS.length} realms x 3 option sets self-snap at all 16 Bayer positions; worker handler byte-identical; unpinned control broke ${ctl} pairs (${notes.join(', ')})`);
}

// ---- 3. Material table encoding round-trips through the light pass's decode ----
{
  const t = materialTable();
  const check = (table) => {
    const bad = [];
    if (table[0] || table[1] || table[2] || table[3]) bad.push('id 0 (empty) is not all zero');
    for (let id = 1; id < 256; id++) {
      const d = materialDef(id);
      if (!d) continue;
      const g = decodeMaterial(table, id);
      if (Math.abs(g.spec - (d.spec ?? 0)) > 0.5 / 255 + 1e-9) bad.push(`${d.name} spec ${g.spec} != ${d.spec}`);
      if (g.glossExp !== GLOSS_EXP[(d.gloss ?? 0) & 3]) bad.push(`${d.name} gloss`);
      if (Math.abs(g.rim - (d.rim ?? 0)) > 0.5 / 255 + 1e-9) bad.push(`${d.name} rim ${g.rim} != ${d.rim}`);
      if (g.flags !== ((d.flags ?? 0) & 255)) bad.push(`${d.name} flags ${g.flags} != ${d.flags}`);
    }
    const f = (id) => decodeMaterial(table, id).flags;
    if (!(f(MAT.STONE) & MATF.OCCLUDER)) bad.push('stone does not cast shadows');
    if (!(f(MAT.WATER) & MATF.WATER)) bad.push('water flag missing');
    if (!(f(MAT.FG_SILHOUETTE) & MATF.UNLIT)) bad.push('fg silhouette not unlit');
    if (!(f(MAT.FOLIAGE) & MATF.FOLIAGE)) bad.push('foliage flag missing');
    if (!(f(MAT.METAL) & MATF.METAL)) bad.push('metal flag missing');
    if (f(MAT.ACTOR) & MATF.OCCLUDER) bad.push('actors must not occlude (D9)');
    return bad;
  };
  const bad = check(t);
  const swapped = t.slice(); for (let i = 0; i < 256; i++) { const o = i * 4; [swapped[o], swapped[o + 3]] = [swapped[o + 3], swapped[o]]; }
  const ctl = check(swapped);
  const defined = Array.from({ length: 255 }, (_, i) => materialDef(i + 1)).filter(Boolean).length;
  if (bad.length) fail('material-table', bad.slice(0, 6).join('; '));
  else if (!ctl.length) fail('material-table', 'CONTROL PASSED: a spec<->flags swapped table decoded fine');
  else pass('material-table', `${defined} materials round-trip (spec/gloss/rim/flags); shadow/water/unlit/foliage/metal flags present; swapped-channel control caught (${ctl.length} errors)`);
}

// ---- 4. Lights: cull, sort, cap, stable shadow slots, UBO packing, flicker ----
{
  const problems = [];
  const VIEW_W = 642, VIEW_H = 362, camX = 1000, camY = 500, cx = camX + VIEW_W / 2, cy = camY + VIEW_H / 2;
  const fill = (set, n, shadowEvery = 1) => {
    set.clear();
    for (let i = 0; i < n; i++) {          // spiral outward: candidate i is i-th nearest the centre
      const a = i * 2.39996, d = 6 + i * 7;
      set.add(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, 24, 60, 1, 0.8, 0.5, i % shadowEvery === 0);
    }
    set.add(camX - 400, cy, 24, 100, 5, 5, 5, true);     // off view (left), very bright: must be culled
    set.add(cx, camY + VIEW_H + 300, 24, 120, 5, 5, 5, true); // off view (below)
  };
  const L = createLightSet();
  fill(L, 40);
  const kept = L.select(camX, camY, VIEW_W, VIEW_H, MAX_LIGHTS);
  if (kept !== 32) problems.push(`kept ${kept}, want 32`);
  const keptIdx = Array.from(L.kept.subarray(0, kept));
  if (keptIdx.some((i) => i >= 40)) problems.push('an off-view light was kept');
  for (let k = 1; k < kept; k++) if (L.score[keptIdx[k]] < L.score[keptIdx[k - 1]]) problems.push(`not sorted at ${k}`);
  const dropped = Array.from({ length: 40 }, (_, i) => i).filter((i) => !keptIdx.includes(i));
  const worstKept = Math.max(...keptIdx.map((i) => L.score[i])), bestDropped = Math.min(...dropped.map((i) => L.score[i]));
  if (!(bestDropped >= worstKept)) problems.push(`a better-scored light was dropped (${bestDropped} < ${worstKept})`);
  if (L.select(camX, camY, VIEW_W, VIEW_H, qualityOf('low').maxLights) !== 16) problems.push('low tier cap is not 16');
  // shadow slots: 32 kept casters -> 16 rows; a second identical frame claims the same rows, none dirty
  const S = createShadowSlots(16);
  fill(L, 40); L.select(camX, camY, VIEW_W, VIEW_H, 32);
  const given = L.assignShadows(S, 16);
  if (given !== 16) problems.push(`gave ${given} shadow rows, want 16`);
  const slotsA = Array.from(L.slot.subarray(0, 40));
  S.dirty.fill(0);                         // as if the renderer rebuilt them
  fill(L, 40); L.select(camX, camY, VIEW_W, VIEW_H, 32); L.assignShadows(S, 16);
  const slotsB = Array.from(L.slot.subarray(0, 40));
  if (slotsA.join() !== slotsB.join()) problems.push('slots changed between identical frames');
  if (S.dirty.some((d) => d)) problems.push('rows went dirty on an identical frame');
  // move the nearest light by 1 px: exactly its row goes dirty, the others keep their rows
  S.dirty.fill(0);
  fill(L, 40); L.x[0] += 1; L.select(camX, camY, VIEW_W, VIEW_H, 32); L.assignShadows(S, 16);
  const nDirty = S.dirty.reduce((a, b) => a + b, 0);
  const slotsC = Array.from(L.slot.subarray(0, 40));
  if (nDirty !== 1) problems.push(`moving one light dirtied ${nDirty} rows`);
  if (slotsC.slice(1).join() !== slotsA.slice(1).join()) problems.push('moving one light reshuffled other rows');
  // UBO packing: kept[0] in target space at pixel centre, slot in lcol.w
  const ubo = new Float32Array(UBO_FLOATS);
  const n = L.pack(ubo, camX, camY), i0 = L.kept[0];
  if (n !== 32 || ubo[MAX_LIGHTS * 12] !== 32) problems.push('UBO count');
  if (ubo[0] !== L.x[i0] - camX + 0.5 || ubo[3] !== L.r[i0] || ubo[MAX_LIGHTS * 4 + 3] !== L.slot[i0]) problems.push('UBO layout of light 0');
  // flicker: deterministic, 1 when off, within [1 - amount, 1]
  const f1 = flickerFactor(409, 207, 123, 0.25), f2 = flickerFactor(409, 207, 123, 0.25);
  if (f1 !== f2 || flickerFactor(1, 2, 3, 0) !== 1 || f1 < 0.75 || f1 > 1) problems.push('flicker');
  // R3 FIXER (review F4): flicker changes at most once per 4 ticks and takes at most 5 levels
  { const held = (fn) => { let changes = 0; const lv = new Set(); for (let t = 0; t < 400; t++) { const a = fn(t); lv.add(a); if (t && a !== fn(t - 1)) changes++; } return { changes, levels: lv.size }; };
    const now = held((t) => flickerFactor(409, 207, t, 0.25));
    // control: the R3 spine's unheld, unquantised formula must trip the same thresholds
    const old = held((t) => { const ph = 0.5 * 6.2831853, s = t / 60; return 1 - 0.25 * (0.5 + 0.5 * (0.6 * Math.sin(s * 7.3 + ph) + 0.4 * Math.sin(s * 13.1 + ph * 1.7))); });
    if (now.changes > 100 || now.levels > 5) problems.push(`flicker not held/quantised: ${now.changes} changes in 400 ticks, ${now.levels} levels`);
    else if (!(old.changes > 100 && old.levels > 5)) problems.push(`flicker CONTROL PASSED: the unheld formula changed only ${old.changes} times (${old.levels} levels)`); }
  // re-sorting must not move rows: 30 lights (10 casters, all kept), camera shifted 40 px so the
  // score order changes. Real assigner: 0 dirty rows. Control: an order-based assigner (row = rank
  // among casters, no key match) must dirty rows on the same change.
  const orderRows = (set, keys) => { let s = 0, dirty = 0; for (let k = 0; k < set.nKept; k++) { const i = set.kept[k]; if (!set.shadow[i]) continue; const key = `${set.x[i]},${set.y[i]}`; if (keys[s] !== key) dirty++; keys[s++] = key; } return dirty; };
  const S4 = createShadowSlots(16), okeys = [];
  fill(L, 30, 3); L.select(camX, camY, VIEW_W, VIEW_H, 32); L.assignShadows(S4, 16); orderRows(L, okeys); S4.dirty.fill(0);
  const orderA = Array.from(L.kept.subarray(0, L.nKept)).join();
  fill(L, 30, 3); L.select(camX + 40, camY + 10, VIEW_W, VIEW_H, 32); L.assignShadows(S4, 16);
  const orderB = Array.from(L.kept.subarray(0, L.nKept)).join();
  const resortDirty = S4.dirty.reduce((a, b) => a + b, 0), ctlDirty = orderRows(L, okeys);
  if (orderA === orderB) problems.push('camera shift did not change the kept order (test is vacuous)');
  if (resortDirty) problems.push(`re-sorting dirtied ${resortDirty} rows`);
  const L3 = createLightSet(); L3.add(camX - 400, cy, 24, 100, 5, 5, 5, true); for (let i = 0; i < 40; i++) L3.add(cx + i, cy, 24, 60, 1, 1, 1, true);
  L3.select(camX, camY, VIEW_W, VIEW_H, 32);
  const realKeepsOff = Array.from(L3.kept.subarray(0, L3.nKept)).includes(0);
  if (problems.length) fail('lights', problems.join('; '));
  else if (realKeepsOff) fail('lights', 'an off-view light added first was kept');
  else if (!ctlDirty) fail('lights', 'CONTROL PASSED: an order-based slot assigner did not dirty rows on a re-sort, so the check cannot see instability');
  else pass('lights', `42 candidates -> 32 kept (2 off-view culled, sorted, nearest kept; low tier 16); 16 shadow rows stable across identical frames, a 1 px move dirties exactly 1 row, a re-sort dirties 0 (order-based control dirtied ${ctlDirty}); UBO layout; flicker deterministic, held 4 ticks at <= 5 levels (unheld-formula control trips)`);
}

// ---- 5. Polar shadow maths on the CPU reference (one light, a known box occluder) ----
{
  const W = 200, H = 150;
  const mk = (box) => { const mask = new Uint8Array(W * H); if (box) for (let y = 40; y < 80; y++) for (let x = 60; x < 70; x++) mask[y * W + x] = 1; return { mask, w: W, h: H, ox: 0, oy: 0 }; };
  const A = 1024, lx = 30, ly = 60, R = 120, skin = 3;
  const occ = mk(true), row = polarRow(occ, A, lx, ly, R);
  const vis = (px, py, solid = false, soak = 0, sk = skin) => polarVisibility(row, A, lx, ly, R, px, py, sk, 5, 2, 2, solid, soak);
  const problems = [];
  if (vis(100, 60) !== 0) problems.push(`pixel behind the box is lit (${vis(100, 60)})`);
  if (vis(130, 62) !== 0) problems.push('far shadow pixel is lit');
  if (vis(60, 60, true) !== 1) problems.push('the box face toward the light is not lit');
  if (vis(62, 60, true) !== 1) problems.push('a pixel 2 px into the lit face is not lit (skin)');
  if (vis(68, 60, true, 0) !== 0) problems.push('a pixel 8 px deep with no soak is lit');
  const soaked = polarVisibility(row, A, lx, ly, R, 68, 60, skin, 1, 2, 0, true, 20);   // unquantised, one tap
  if (!(soaked > 0.6 && soaked < 0.9)) problems.push(`soak at 8 px deep is ${soaked}, want 1 - (8-3)/20 = 0.75`);
  if (vis(30, 120) !== 1) problems.push('open air below the light is shadowed');
  if (vis(100, 0) !== 1) problems.push('a pixel whose ray clears the box top is shadowed');
  const hits = row.filter((v) => v !== POLAR_NO_HIT).length;
  if (!(hits > 50 && hits < A / 2)) problems.push(`unexpected hit count ${hits}`);
  // sky map: slab with a gap, sun straight down; and a diagonal 1 px wall that must not leak
  const sky = (() => { const mask = new Uint8Array(W * H); for (let y = 0; y < 10; y++) for (let x = 0; x < W; x++) if (x < 90 || x >= 110) mask[y * W + x] = 1; return { mask, w: W, h: H, ox: 0, oy: 0 }; })();
  const sm = buildSkyMap(sky, 0, 1);
  if (skyVisibility(sm, 100, 80, skin) !== 1) problems.push('below the gap is not sunlit');
  if (skyVisibility(sm, 40, 80, skin) !== 0) problems.push('below the slab is sunlit');
  if (skyVisibility(sm, 40, 0, skin, 2, true, 3) !== 1) problems.push('slab top lip is not sunlit');
  const diag = (() => { const mask = new Uint8Array(W * H); for (let i = 20; i < 120; i++) mask[i * W + i] = 1; return { mask, w: W, h: H, ox: 0, oy: 0 }; })();
  const [sdx, sdy] = sunDirFromAngle(225);   // travelling down-left: crosses the down-right diagonal
  const dm = buildSkyMap(diag, sdx, sdy);
  let leaks = 0;
  for (let i = 30; i < 110; i++) if (skyVisibility(dm, i - 8, i + 8, 0, 0) > 0.99) leaks++;   // pixels just past the wall
  if (leaks) problems.push(`${leaks} pixels leak sun through a 1 px diagonal wall`);
  // controls: without the box the 'shadowed' pixel is lit; with skin 0 the 2-px-deep face pixel (as a non-solid) is dark
  const row0 = polarRow(mk(false), A, lx, ly, R);
  const ctlNoOcc = polarVisibility(row0, A, lx, ly, R, 100, 60, skin);
  const ctlSkin = polarVisibility(row, A, lx, ly, R, 62, 60, 0, 1, 2, 2, false, 0);
  const ctlSky = skyVisibility(buildSkyMap({ mask: new Uint8Array(W * H), w: W, h: H, ox: 0, oy: 0 }, 0, 1), 40, 80, skin);
  if (problems.length) fail('polar-cpu', problems.join('; '));
  else if (ctlNoOcc !== 1) fail('polar-cpu', 'CONTROL FAILED: with no occluder the shadowed pixel is not lit');
  else if (ctlSkin !== 0) fail('polar-cpu', 'CONTROL PASSED: with skin 0 the face pixel stayed lit, so the skin is not what lights it');
  else if (ctlSky !== 1) fail('polar-cpu', 'CONTROL FAILED: with no slab the pixel is not sunlit');
  else pass('polar-cpu', `box occluder: behind dark, lit face + 3 px skin lit, 8 px deep dark (soak 20 -> ${soaked}), open air lit; ${hits}/${A} rays hit; sky map gap/slab/lip correct, no diagonal leaks; no-occluder, skin-0 and no-slab controls behave`);
}

// ---- 6. Occluder mask from layers + look overrides ----
{
  const problems = [];
  const buf = { w: 4, h: 2, color: new Uint8Array(4 * 2 * 4) };
  buf.color[3] = MAT.STONE; buf.color[7] = MAT.ACTOR; buf.color[11] = MAT.FLAME; buf.color[15] = MAT.METAL;
  const t = materialTable();
  const m = buildOccluderMask([{ layer: 4, buf, x: 10, y: 5 }, { layer: 3, buf, x: 0, y: 0 }], t, 4);
  if (!m || m.ox !== 10 || m.oy !== 5 || m.w !== 4) problems.push('mask bounds');
  else if ([...m.mask.slice(0, 4)].join() !== '1,0,0,1') problems.push(`mask ${[...m.mask.slice(0, 4)]} (stone and metal occlude; actor and flame do not)`);
  const lk = mergeLook(lookFromSearch('?bloomk=0.5&sat=0.1,0.2,0.3&skin=x&nonsense=4'), { wrap: 0.2 });
  if (lk.bloomK !== 0.5 || lk.sat.join() !== '0.1,0.2,0.3' || lk.skin !== LOOK_DEFAULTS.skin || lk.wrap !== 0.2 || 'nonsense' in lk) problems.push('look overrides');
  const ctl = mergeLook(lookFromSearch('?bloomK=0.5')).bloomK; // keys are lower-case in the URL: camelCase must not match
  if (problems.length) fail('occluders-look', problems.join('; '));
  else if (ctl === 0.5) fail('occluders-look', 'CONTROL PASSED: a camelCase URL key was accepted');
  else pass('occluders-look', 'play-layer OCCLUDER materials only (stone, metal; not actor/flame/back layer); URL look overrides parse (lower-case keys, arrays, bad numbers ignored)');
}

// ---- 7. Browser gates on the fixture (opt-in: --browser) ----
if (BROWSER || PERF) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const { decodePng } = await import('../png.mjs');
  const server = await startServer({ quiet: true });
  const ENTRY = 'tools/fixtures/render-test.html';
  /** run fn in a fresh browser; tolerate cdp.mjs's known ENOTEMPTY cleanup race (contract request R3) */
  const session = async (gpu, query, fn, size = [1280, 720]) => {
    let out;
    try {
      await withBrowser({ gpu, width: size[0], height: size[1] }, async (page) => {
        await page.goto(`${server.url}${ENTRY}?${query}`);
        await page.waitFor('window.__game && window.__game.ready', 'the fixture to boot', 90000);
        out = await fn(page);
        out.errors = page.errors.slice();
      });
    } catch (e) { if (!(out && /ENOTEMPTY/.test(String(e)))) throw e; }
    return out;
  };
  const grab = async (page, v) => decodePng(Buffer.from(String(await page.eval(`__game.capture(${JSON.stringify(v)})`)).split(',')[1], 'base64'));
  const luma = (img, x0 = 0, y0 = 0, x1 = img.w, y1 = img.h) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = (y * img.w + x) * 4; s += 0.2126 * img.rgba[o] + 0.7152 * img.rgba[o + 1] + 0.0722 * img.rgba[o + 2]; n++; } return s / n; };
  try {
    if (BROWSER) {
      // a. every view renders, no page errors, none is a flat colour
      const a = await session('swiftshader', 'paused=1', async (page) => {
        const views = await page.eval('__game.views()');
        const flat = [];
        for (const v of views) { const img = await grab(page, v); let same = true; for (let i = 0; i < img.rgba.length && same; i += 4) if (img.rgba[i] !== img.rgba[0] || img.rgba[i + 1] !== img.rgba[1] || img.rgba[i + 2] !== img.rgba[2]) same = false; if (same) flat.push(v); }
        const h1 = await page.eval('[__game.hash("final"), __game.hash("light"), __game.hash("shadow")].join()');
        const h1b = await page.eval('[__game.hash("final"), __game.hash("light"), __game.hash("shadow")].join()');
        const info = await page.eval('__game.info()');
        const fin = await grab(page, 'final'), lit = await grab(page, 'lit'), light = await grab(page, 'light');
        const parity = await page.eval('__game.polarParity(0)'), parityCtl = await page.eval('__game.polarParity(40)');
        await page.eval('(__game.step(1), true)');
        const reb1 = await page.eval('__game.info().render.polarRebuilds');
        await page.eval('(__game.setCam(170, 24), __game.step(1), true)');
        const reb2 = await page.eval('__game.info().render.polarRebuilds');
        await page.eval('(__game.setQuality("med"), true)');
        const rebCtl = await page.eval('__game.info().render.polarRebuilds');
        return { views, flat, h1, h1b, info, fin, lit, light, parity, parityCtl, reb1, reb2, rebCtl };
      });
      if (a.errors.length) fail('fixture-views', `page errors: ${a.errors.slice(0, 4).join(' | ')}`);
      else if (a.flat.length) fail('fixture-views', `flat views: ${a.flat.join(' ')}`);
      else if (a.h1 !== a.h1b) fail('fixture-views', 're-capturing the same frame changed its hash');
      else pass('fixture-views', `${a.views.length} views (${a.views.join(' ')}) render with no page errors, none flat; re-capture is stable; lights ${a.info.render.lights}, shadow rows ${a.info.render.shadowLights}, LUT ${a.info.render.lutSource}`);

      // b. palette: final on the runtime palette (HUD excluded); unsnapped 'lit' control must fail
      {
        const pal = new Set(runtimePalette(paletteFor('preta')).palette);
        const off = (img) => { let n = 0; for (let y = 20; y < img.h; y++) for (let x = 0; x < img.w; x++) { const o = (y * img.w + x) * 4; if (!pal.has((img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2])) n++; } return n; };
        const nf = off(a.fin), nl = off(a.lit);
        if (nf) fail('fixture-palette', `${nf} final pixels are off the preta runtime palette`);
        else if (nl < 1000) fail('fixture-palette', `CONTROL PASSED: only ${nl} unsnapped 'lit' pixels are off-palette`);
        else pass('fixture-palette', `every final pixel (below the HUD bar) is a preta palette colour; unsnapped control has ${nl} off-palette pixels`);
      }

      // c. GPU polar rows match the CPU reference; a shifted-light control must not
      {
        const bad = a.parity.filter((p) => p.badPct > 1 || p.hits < 10);
        const ctlWeak = a.parityCtl.filter((p) => p.badPct < 5);
        if (!a.parity.length) fail('polar-gpu-parity', 'no shadow slots claimed in the fixture');
        else if (bad.length) fail('polar-gpu-parity', JSON.stringify(bad));
        else if (ctlWeak.length) fail('polar-gpu-parity', `CONTROL PASSED: a CPU row for the light moved 40 px still matched (${JSON.stringify(ctlWeak)})`);
        else pass('polar-gpu-parity', a.parity.map((p) => `slot ${p.slot} (${p.x},${p.y}) r${p.radius}: ${p.hits} hits, ${p.badPct}% rays >2 px off`).join('; ') + `; moved-light control ${a.parityCtl.map((p) => p.badPct + '%').join('/')} off`);
      }

      // d. polar rows rebuild only when dirty (static lights: 0 per frame, also after a camera move); quality change rebuilds
      if (a.reb1 !== 0 || a.reb2 !== 0) fail('polar-dirty', `static lights rebuilt rows: ${a.reb1}, after camera move ${a.reb2}`);
      else if (!(a.rebCtl > 0)) fail('polar-dirty', 'CONTROL PASSED: invalidating (setQuality) did not rebuild any row, so the counter cannot see rebuilds');
      else pass('polar-dirty', `static lights: 0 rows rebuilt per frame (also after a camera move); invalidate control rebuilt ${a.rebCtl}`);

      // e. no-lights control: light view must be dark; the lit scene's light view must be much brighter
      {
        const n = await session('swiftshader', 'paused=1&nolights=1', async (page) => ({ light: await grab(page, 'light'), final: await grab(page, 'final') }));
        const lOn = luma(a.light, 0, 20, 640, 360);
        const lOff = luma(n.light, 0, 20, 640, 360);
        if (n.errors.length) fail('no-lights-control', `page errors: ${n.errors[0]}`);
        else if (!(lOff < 30)) fail('no-lights-control', `light view with no lights has mean luma ${lOff.toFixed(1)} (>= 30)`);
        else if (!(lOn > lOff * 1.5)) fail('no-lights-control', `lit light view ${lOn.toFixed(1)} is not clearly brighter than no-lights ${lOff.toFixed(1)}`);
        else pass('no-lights-control', `light view mean luma ${lOn.toFixed(1)} with lights vs ${lOff.toFixed(1)} with none`);
      }

      // f. determinism across fresh loads (panning camera, 30 ticks); a different camera must differ
      {
        const run = async (q) => (await session('swiftshader', q, async (page) => ({ h: await page.eval('(__game.step(30), [__game.hash("final"), __game.hash("shadow"), __game.hash("fog")].join())') }))).h;
        const h1 = await run('paused=1&pan=0.37'), h2 = await run('paused=1&pan=0.37'), h3 = await run('paused=1&pan=0.37&camx=160');
        if (h1 !== h2) fail('determinism', `two fresh loads differ: ${h1} vs ${h2}`);
        else if (h1 === h3) fail('determinism', 'CONTROL PASSED: a different camera gave the same hashes');
        else pass('determinism', `final/shadow/fog hashes identical across two fresh loads after 30 panned ticks (${h1.split(',')[0]}); camera control differs`);
      }

      // g. context loss + restore gives the same frame; the lost state reads back empty (control)
      {
        const c = await session('swiftshader', 'paused=1', async (page) => {
          const before = await page.eval('__game.hash("final")');
          const res = await page.eval('__game.loseContext()');
          const after = await page.eval('__game.hash("final")');
          const moved = await page.eval('(__game.setCam(260, 20), __game.hash("final"))');
          return { before, after, res, moved };
        });
        if (!c.res.ok) fail('context-restore', JSON.stringify(c.res));
        else if (c.before !== c.after) fail('context-restore', `frame differs after restore (${c.before} vs ${c.after})`);
        else if (c.moved === c.after) fail('context-restore', 'CONTROL PASSED: a moved camera hashed the same');
        else pass('context-restore', `WEBGL_lose_context lose -> restore: ${c.res.restores} restore, final hash identical (${c.after}); moved-camera control differs`);
      }

      // i. back-wall light z (R3 FIXER, review F1): layer 3 sits backZ BEHIND the light, so the wall next to
      //    the fixture torch (world 409,207, r 170, screen 259,187) is brighter than at half its radius.
      //    Control: ?backz=-24 reproduces the old sign (light behind the wall) and must show the dark hole.
      {
        const ring = async (q) => session('swiftshader', q, async (page) => ({ light: await grab(page, 'light'), lid: await grab(page, 'layerid') }));
        const prof = (r) => {
          const tx = 259, ty = 187, bands = [[3, 12], [80, 92]], out = [];
          for (const [d0, d1] of bands) {
            let s = 0, n = 0;
            for (let y = ty - 16; y <= ty + 16; y++) for (let x = tx - d1; x <= tx - d0; x++) {
              const d = Math.hypot(x - tx, y - ty); if (d < d0 || d > d1) continue;
              const o = (y * 640 + x) * 4; if (r.lid.rgba[o] !== 3) continue;
              s += 0.2126 * r.light.rgba[o] + 0.7152 * r.light.rgba[o + 1] + 0.0722 * r.light.rgba[o + 2]; n++;
            }
            out.push(n ? s / n : NaN);
          }
          return out;
        };
        const ok = await ring('paused=1'), neg = await ring('paused=1&backz=-24');
        const [in1, out1] = prof(ok), [in0, out0] = prof(neg);
        if (ok.errors.length || neg.errors.length) fail('backwall-light', `page errors: ${[...ok.errors, ...neg.errors][0]}`);
        else if (!(in1 > out1 + 10)) fail('backwall-light', `back wall next to the torch ${in1.toFixed(1)} is not brighter than at half its radius ${out1.toFixed(1)}`);
        else if (!(in0 < out0)) fail('backwall-light', `CONTROL PASSED: with backz=-24 (old sign) the wall by the torch ${in0.toFixed(1)} is not darker than at half radius ${out0.toFixed(1)}`);
        else pass('backwall-light', `light view, layer-3 pixels left of the fixture torch: d 3-12 px ${in1.toFixed(1)} > d 80-92 px ${out1.toFixed(1)}; old-sign control (backz=-24) ${in0.toFixed(1)} < ${out0.toFixed(1)} (the dark hole)`);
      }

      // j. no palette crawl on pans (R3 FIXER, review F2): moving the camera 4 px in x or y must move every
      //    pixel with its own layer's content, byte for byte: parallax-1 layers (3..6) in the default look, and
      //    far layers (0..2, shifted by their parallax) once the play-anchored shafts, dust and bloom are off
      //    (those are light in front of the far planes and move with the play camera by design).
      //    Controls: the old screen-space fog band (foganchor=0) and the old vignette (0.22) must crawl.
      {
        const PAR = [0.25, 0.5, 0.75, 1, 1, 1, 1, 1.3];
        const pan = (q) => session('swiftshader', `paused=1&nohud=1${q}`, async (page) => {
          const out = {};
          for (const [name, c0, c1] of [['x', [152, 20], [156, 20]], ['y', [152, 20], [152, 24]]]) {
            await page.eval(`(__game.setCam(${c0}), true)`); const A = await grab(page, 'final'), LA = await grab(page, 'layerid');
            await page.eval(`(__game.setCam(${c1}), true)`); const B = await grab(page, 'final'), LB = await grab(page, 'layerid');
            const near = { n: 0, bad: 0 }, far = { n: 0, bad: 0 };
            for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
              const o = (y * 640 + x) * 4, l = LA.rgba[o]; if (l > 6) continue;
              const sx = Math.floor(c1[0] * PAR[l]) - Math.floor(c0[0] * PAR[l]), sy = Math.floor(c1[1] * PAR[l]) - Math.floor(c0[1] * PAR[l]);
              const bx = x - sx, by = y - sy; if (bx < 0 || by < 0) continue;
              const ob = (by * 640 + bx) * 4; if (LB.rgba[ob] !== l) continue;
              const g = l >= 3 ? near : far;
              g.n++; if (A.rgba[o] !== B.rgba[ob] || A.rgba[o + 1] !== B.rgba[ob + 1] || A.rgba[o + 2] !== B.rgba[ob + 2]) g.bad++;
            }
            out[name] = { near, far };
          }
          return out;
        });
        const NOAIR = '&shaftk=0&dustk=0&bloomk=0';
        const d = await pan(''), dFar = await pan(NOAIR), cFog = await pan('&foganchor=0'), cFogFar = await pan(`&foganchor=0${NOAIR}`), cVig = await pan('&vignette=0.22');
        const tol = (r) => r.bad <= Math.ceil(r.n * 1e-4);
        const f = (r) => `${r.bad}/${r.n}`;
        if (d.errors.length || dFar.errors.length) fail('pan-no-crawl', `page errors: ${[...d.errors, ...dFar.errors][0]}`);
        else if (!tol(d.x.near) || !tol(d.y.near)) fail('pan-no-crawl', `parallax-1 pixels changed on a 4 px pan: x ${f(d.x.near)}, y ${f(d.y.near)}`);
        else if (!(dFar.x.far.n > 10000) || !tol(dFar.x.far) || !tol(dFar.y.far)) fail('pan-no-crawl', `far-layer pixels (no shafts/dust/bloom) changed on a 4 px pan: x ${f(dFar.x.far)}, y ${f(dFar.y.far)}`);
        else if (tol(cFog.y.near)) fail('pan-no-crawl', `CONTROL PASSED: the screen-space fog band (foganchor=0) did not crawl on the back wall (${f(cFog.y.near)})`);
        else if (tol(cFogFar.y.far)) fail('pan-no-crawl', `CONTROL PASSED: the screen-space fog band did not crawl on the far layers (${f(cFogFar.y.far)})`);
        else if (tol(cVig.x.near) || tol(cVig.y.near)) fail('pan-no-crawl', `CONTROL PASSED: vignette 0.22 did not crawl (x ${cVig.x.near.bad}, y ${cVig.y.near.bad})`);
        else pass('pan-no-crawl', `4 px pans move every pixel with its layer's content: parallax-1 x ${f(d.x.near)}, y ${f(d.y.near)}; far layers without shafts/dust/bloom x ${f(dFar.x.far)}, y ${f(dFar.y.far)} (with them, the play-anchored air moves over far art: x ${f(d.x.far)}, y ${f(d.y.far)}); controls crawl: screen-space fog band back wall y ${cFog.y.near.bad}, far y ${cFogFar.y.far.bad}; vignette 0.22 x ${cVig.x.near.bad} / y ${cVig.y.near.bad}`);
      }

      // k. dark values keep their hue through the snap (R3 FIXER, review F3): lit -> final on the fixture,
      //    pixels with OKLab L < 0.45 and chroma > 0.02. Control: snaphue=0 (plain OKLab nearest, the old
      //    LUT) turned ochre stone slate-teal and must show a large hue error.
      {
        const { oklab } = await import('../../src/engine/core/math.js');
        const hueErr = async (q) => {
          const r = await session('swiftshader', `paused=1&nohud=1${q}`, async (page) => ({ lit: await grab(page, 'lit'), fin: await grab(page, 'final') }));
          const t = [0, 0, 0], u = [0, 0, 0];
          let n = 0, sum = 0, bad = 0;
          for (let o = 0; o < r.lit.rgba.length; o += 4) {
            oklab(r.lit.rgba[o], r.lit.rgba[o + 1], r.lit.rgba[o + 2], t);
            if (t[0] >= 0.45 || Math.hypot(t[1], t[2]) <= 0.02) continue;
            oklab(r.fin.rgba[o], r.fin.rgba[o + 1], r.fin.rgba[o + 2], u);
            let dh = Math.abs(Math.atan2(t[2], t[1]) - Math.atan2(u[2], u[1])) * 180 / Math.PI; if (dh > 180) dh = 360 - dh;
            if (Math.hypot(u[1], u[2]) < 0.01) dh = 90;
            n++; sum += dh; if (dh > 45) bad++;
          }
          return { n, mean: sum / Math.max(1, n), badPct: (100 * bad) / Math.max(1, n), errors: r.errors };
        };
        const d = await hueErr(''), c = await hueErr('&snaphue=0');
        if (d.errors.length) fail('snap-dark-hue', `page errors: ${d.errors[0]}`);
        else if (!(d.n > 5000 && d.mean < 20 && d.badPct < 15)) fail('snap-dark-hue', `dark chromatic pixels lose their hue: mean ${d.mean.toFixed(1)} deg, ${d.badPct.toFixed(1)}% off by > 45 deg (n ${d.n})`);
        else if (!(c.mean > 30)) fail('snap-dark-hue', `CONTROL PASSED: the plain-OKLab LUT (snaphue=0) kept hue too (mean ${c.mean.toFixed(1)} deg)`);
        else pass('snap-dark-hue', `fixture lit -> final, ${d.n} dark chromatic px: mean hue error ${d.mean.toFixed(1)} deg, ${d.badPct.toFixed(1)}% > 45 deg; plain-OKLab control ${c.mean.toFixed(1)} deg, ${c.badPct.toFixed(1)}%`);
      }

      // h. present pass: page screenshot equals the internal frame under the per-layer shift mapping
      for (const q of ['low', 'med']) {
        const p = await session('swiftshader', `paused=1&q=${q}&camx=150.95&camy=20.3`, async (page) => {
          const fin = await grab(page, 'final'), lid = await grab(page, 'layerid');
          const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
          return { fin, lid, shot: decodePng(Buffer.from(data, 'base64')), info: await page.eval('__game.info()') };
        });
        const k = 2, par = [0.25, 0.5, 0.75, 1, 1, 1, 1, 1.3], cam = [150.95, 20.3];
        const sh = par.map((kk) => cam.map((c) => { const f = c * kk; return Math.min(k, Math.round((f - Math.floor(f)) * k)); }));
        const perLayer = q !== 'low';
        let match = 0, ctlMatch = 0, sharedMatch = 0, n = 0;
        const px = (img, x, y) => { const o = (y * img.w + x) * 4; return (img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2]; };
        for (let Y = 40; Y < 718; Y++) for (let X = 2; X < 1278; X++) {
          const at = (s) => { const ix = Math.floor((X + s[0]) / k), iy = Math.floor((Y + s[1]) / k); return ix < 640 && iy < 360 ? [ix, iy] : null; };
          let exp = null;
          if (perLayer) for (let l = 7; l >= 0 && exp === null; l--) { const q2 = at(sh[l]); if (q2 && p.lid.rgba[(q2[1] * 640 + q2[0]) * 4] === l) exp = px(p.fin, q2[0], q2[1]); }
          const q4 = at(sh[4]); if (!q4) continue;
          const shared = px(p.fin, q4[0], q4[1]);
          if (exp === null) exp = shared;
          const got = px(p.shot, X, Y);
          n++; if (got === exp) match++; if (got === shared) sharedMatch++;
          const c0 = [Math.floor(X / k), Math.floor(Y / k)];
          if (got === px(p.fin, c0[0], c0[1])) ctlMatch++;
        }
        const pct = (100 * match) / n, cpct = (100 * ctlMatch) / n, spct = (100 * sharedMatch) / n;
        if (p.errors.length) fail(`present-${q}`, p.errors[0]);
        else if (pct < 99.5) fail(`present-${q}`, `only ${pct.toFixed(2)}% of page pixels match the ${perLayer ? 'per-layer' : 'shared'} shift mapping`);
        else if (cpct > 99) fail(`present-${q}`, `CONTROL PASSED: the unshifted mapping matched ${cpct.toFixed(2)}%`);
        else if (perLayer && spct > pct - 0.2) fail(`present-${q}`, `CONTROL PASSED: the shared-shift mapping matched ${spct.toFixed(2)}% too, so per-layer fractions are not visible`);
        else pass(`present-${q}`, `page (k=2, cam 150.95/20.3) matches the ${perLayer ? 'per-layer' : 'shared'} fractional-shift mapping on ${pct.toFixed(2)}% of pixels; unshifted control ${cpct.toFixed(2)}%${perLayer ? `, shared-shift control ${spct.toFixed(2)}%` : ''}`);
      }
    }
    if (PERF) {
      // GPU-synced frame time (CPU submit + GPU, 1 px readPixels after n frames). Budget: 8 ms (ARCHITECTURE §2.3).
      for (const [q, extra, size] of [['med', '', [1280, 720]], ['low', '', [1280, 720]], ['med', '&stress=1', [1280, 720]], ['low', '&stress=1', [1280, 720]], ['med', '&stress=1', [3840, 2160]]]) {
        const name = `perf-${q}${extra ? '-stress' : ''}-${size[0]}`;
        const r = await session('metal', `q=${q}${extra}`, async (page) => {
          await page.eval('(__game.pause(true), true)');
          await page.eval('__game.bench(60)');
          return { b: await page.eval('__game.bench(240)') };
        }, size);
        const ms = r.b.msPerFrame;
        if (r.errors.length) fail(name, r.errors[0]);
        else if (!(ms < 8)) fail(name, `${ms} ms per frame on Metal (budget 8 ms)`);
        else pass(name, `Metal: ${ms} ms/frame over ${r.b.n} frames, k=${r.b.scale}, ${r.b.drawCalls} draws, ${r.b.lights} lights, ${r.b.shadowLights} shadowed, ${r.b.polarRowsPerFrame} polar rows rebuilt/frame`);
      }
    }
  } finally {
    await server.close();
  }
}

console.log(failed ? `render: ${failed} check(s) failed` : 'render: all checks passed');
process.exit(failed ? 1 : 0);
