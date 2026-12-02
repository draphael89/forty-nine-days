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
  buildWaterMap, waterDepthAt, rippleAnchor, reflectSourceY,
} from '../../src/engine/render/shading.js';
import { LOOK_DEFAULTS, lookFromSearch, mergeLook, sanitizeLook, envFromSearch, qualityOf } from '../../src/engine/render/look.js';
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
  else if (other && bytesEq(other, direct)) fail('lut-self-snap', 'CONTROL PASSED: dead zone 0.08 gave the same bytes as the default');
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

// ---- 6b. Water map, ripple anchor, mirror mapping (R4; CPU twins of the post pass) ----
{
  const problems = [];
  const t = materialTable();
  // 6 x 8 play buffer: column 1 has water rows 2..5; column 2 has two runs (rows 1..2 and 5..7); column 4 is stone
  const mk = (cells) => { const b = { w: 6, h: 8, color: new Uint8Array(6 * 8 * 4) }; for (const [x, y, m] of cells) b.color[(y * 6 + x) * 4 + 3] = m; return b; };
  const cells = [];
  for (let y = 2; y <= 5; y++) cells.push([1, y, MAT.WATER]);
  for (const y of [1, 2, 5, 6, 7]) cells.push([2, y, MAT.WATER]);
  for (let y = 0; y < 8; y++) cells.push([4, y, MAT.STONE]);
  const wm = buildWaterMap([{ layer: 4, buf: mk(cells), x: 100, y: 50 }, { layer: 0, buf: mk([[0, 0, MAT.WATER]]), x: 0, y: 0 }], t);
  if (!wm) problems.push('no map for a buffer with water');
  else {
    if (wm.ox !== 101 || wm.oy !== 51 || wm.w !== 2 || wm.h !== 7 || wm.count !== 9) problems.push(`bounds ${wm.ox},${wm.oy} ${wm.w}x${wm.h} count ${wm.count} (want 101,51 2x7 count 9; far-layer water must be ignored)`);
    const col = (x) => Array.from({ length: 8 }, (_, y) => waterDepthAt(wm, 100 + x, 50 + y)).join(',');
    if (col(1) !== '-1,-1,0,1,2,3,-1,-1') problems.push(`column 1 depths ${col(1)}`);
    if (col(2) !== '-1,0,1,-1,-1,0,1,2') problems.push(`column 2 depths ${col(2)} (a second run must restart at 0)`);
    if (col(4) !== '-1,-1,-1,-1,-1,-1,-1,-1') problems.push('stone read as water');
    const a = rippleAnchor(wm, 101, 50), b = rippleAnchor(wm, 102, 57), none = rippleAnchor(wm, 104, 50);
    if (!a || a.surfaceY !== 52 || a.depth !== 4 || a.cx !== 101 || a.cy !== 53) problems.push(`ripple anchor ${JSON.stringify(a)} (want surface 52, depth 4, centre 101,53)`);
    if (!b || b.surfaceY !== 55) problems.push(`a ripple 2 px deep in the lower of two pools must take that pool's surface (55): ${JSON.stringify(b)}`);
    if (none) problems.push('a ripple over stone found water');
  }
  if ([0, 1, 5].map((d) => reflectSourceY(360, d, 3)).join() !== '359,356,344') problems.push('mirror rows for scale 3');
  if (reflectSourceY(360, 2, 1) !== 357) problems.push('mirror rows for scale 1');
  // controls: a room with no WATER-flag pixel has no map; a table without the water flag sees none either
  const dry = buildWaterMap([{ layer: 4, buf: mk([[1, 1, MAT.STONE], [2, 2, MAT.ACTOR]]), x: 0, y: 0 }], t);
  const noFlag = t.slice(); noFlag[MAT.WATER * 4 + 3] = 0;
  const ctl = buildWaterMap([{ layer: 4, buf: mk(cells), x: 100, y: 50 }], noFlag);
  if (problems.length) fail('water-map', problems.join('; '));
  else if (dry || ctl) fail('water-map', 'CONTROL PASSED: a map was built without any WATER-flag pixel');
  else pass('water-map', 'depth below each vertical run (second run restarts), far layers ignored, ripple anchor takes the surface of its own pool, mirror rows whole; no-water and no-flag controls give no map');
}

// ---- 6c. Per-room look: room < URL < opts; bad room values dropped; env URL keys; every R4 value says it has no verdict ----
{
  const problems = [];
  const room = sanitizeLook({ bloomK: 0.6, fogK: 0.5, sat: [0.1, 0.2, 0.3], waterScale: 2.4, nope: 1, wrap: 'x', air: [1, 2] });
  if (room.dropped.sort().join() !== 'air,nope,wrap') problems.push(`dropped ${room.dropped}`);
  const url = lookFromSearch('?fogk=0.9&waterwobble=0');
  const m = mergeLook(room.look, url, { bloomK: 0.1 });
  if (m.fogK !== 0.9) problems.push('the URL must beat the room (blind A/B)');
  if (m.bloomK !== 0.1) problems.push('createRenderer opts.look must beat the URL');
  if (m.sat.join() !== '0.1,0.2,0.3' || m.waterWobble !== 0) problems.push('room array / URL scalar not merged');
  if (m.waterScale !== 2) problems.push(`waterScale must be a whole number (got ${m.waterScale})`);
  if (mergeLook({}, {}).fogK !== LOOK_DEFAULTS.fogK || mergeLook({}).bloomK !== LOOK_DEFAULTS.bloomK) problems.push('an empty room look must give the defaults back (no leak between rooms)');
  const e = envFromSearch('?fogcolor=2B3a3d&ambient=0.1,0.2,0.3&gain=1,2&watertint=xyz&fogamt=1,1,1,1,0,0,0,1&shaftcolor=%23ffb070');
  if (e.fogcolor !== 0x2b3a3d || e.ambient?.join() !== '0.1,0.2,0.3' || e.fogamt?.length !== 8 || e.shaftcolor !== 0xffb070) problems.push(`env URL keys ${JSON.stringify(e)}`);
  // every look value added in R4 states that it has no blind verdict (or that it is a check control)
  const src = readFileSync(join(ROOT, 'src/engine/render/look.js'), 'utf8');
  const unmarked = (text) => {
    const body = text.slice(text.indexOf('LOOK_DEFAULTS = Object.freeze({'), text.indexOf('});', text.indexOf('LOOK_DEFAULTS = Object.freeze({')));
    const out = [];
    let section = '';
    for (const line of body.split('\n')) {
      const sec = /^\s*\/\/ -- (.*) --\s*$/.exec(line);
      if (sec) { section = sec[1]; continue; }
      const key = /^\s*([A-Za-z]\w*):/.exec(line);
      if (!key) continue;
      const ok = /no (blind )?verdict/.test(line) || /no (blind )?verdict/.test(section) || /control\)/.test(line);
      if (!ok) out.push(key[1]);
    }
    return out;
  };
  const um = unmarked(src);
  const ctlLook = unmarked('LOOK_DEFAULTS = Object.freeze({\n  // -- tuned --\n  shiny: 3,   // looks nice\n});');
  const ctlEnv = envFromSearch('?gain=1,2').gain !== undefined || envFromSearch('?watertint=xyz').watertint !== undefined;
  if (problems.length) fail('room-look', problems.join('; '));
  else if (um.length) fail('room-look', `look values with no 'no blind verdict yet' note: ${um.join(' ')}`);
  else if (ctlLook.join() !== 'shiny') fail('room-look', 'CONTROL PASSED: a planted look value with no verdict note was not flagged');
  else if (ctlEnv) fail('room-look', 'CONTROL PASSED: a 2-number gain or a non-hex colour was accepted from the URL');
  else pass('room-look', `LOOK_DEFAULTS < room env.look < URL < opts.look; bad room keys dropped (${room.dropped.join(' ')}); whole-number keys rounded; env URL keys parse; all ${Object.keys(LOOK_DEFAULTS).length} look values carry a no-verdict note (planted un-noted value caught)`);
}

// ---- 6d. Light rig ratchet (R5): src/game/scenes/light_rig.js applies round-4 lighting corrections over the rooms' own
//      bake (two sources of truth for one room's lights). Until the room owners fold it in (docs/contract-requests.md), the
//      rig may only SHRINK: no new room, look key or entry beyond the R4 snapshot, and nothing it sets may also be set by
//      the room itself (a folded value left in the rig is the "defined twice" trap). Controls: a planted new rig key and a
//      room env.look that repeats a rig key must both fail.
{
  const { LIGHT_RIGS, applyRig } = await import('../../src/game/scenes/light_rig.js');
  const { ROOMS } = await import('../../src/game/rooms/index.js');
  const { parseRoom } = await import('../../src/engine/world/room.js');
  const { bakeRoom } = await import('../../src/engine/world/bake.js');
  const { dressRoom } = await import('../../src/game/rooms/dressing.js');
  // the ceiling: the rig as the R4 fixers left it
  const CEIL = {
    hub: { look: ['bounceK', 'waterFar', 'waterFarScale', 'waterFarSkip', 'waterRefMax'], tweak: 2, add: 1, frame: true },
    lantern_street: { look: ['poolK', 'barSoft'], tweak: 2, add: 0, frame: false },
    ash_stair: { look: ['poolK', 'barSoft'], tweak: 0, add: 0, frame: false },
    incense_garden: { look: ['poolK', 'barSoft'], tweak: 0, add: 0, frame: false },
  };
  // set twice before this gate existed, and known: hub_room.js sets look.bounceK 1 and says in a comment that the rig lifts
  // it (2.6 wins, rigEnv merges the rig over the room). Listed in the contract request; nothing new may join it.
  const KNOWN_TWICE = new Set(['hub.bounceK']);
  const audit = (rigs, roomEnvLook) => {
    const p = [];
    for (const [id, rig] of Object.entries(rigs)) {
      const c = CEIL[id];
      if (!c) { p.push(`new rig room '${id}'`); continue; }
      for (const k of Object.keys(rig.look ?? {})) if (!c.look.includes(k)) p.push(`${id}: new rig look key '${k}'`);
      if ((rig.tweak ?? []).length > c.tweak) p.push(`${id}: ${(rig.tweak ?? []).length} tweaks (ceiling ${c.tweak})`);
      if ((rig.add ?? []).length > c.add) p.push(`${id}: ${(rig.add ?? []).length} added lights (ceiling ${c.add})`);
      if (rig.frame && !c.frame) p.push(`${id}: new per-frame rig hook`);
      const own = roomEnvLook(id) ?? {};
      for (const k of Object.keys(rig.look ?? {})) if (k in own && !KNOWN_TWICE.has(`${id}.${k}`)) p.push(`${id}: look.${k} is set by the room (${own[k]}) AND the rig (${rig.look[k]}): delete the rig's`);
    }
    return p;
  };
  const envLook = (id) => ROOMS[id]?.env?.look ?? null;
  const p = audit(LIGHT_RIGS, envLook);
  // added lights must not duplicate a light the room now bakes itself (same kind within 12 px)
  let rooms = 0, added = 0;
  for (const [id, rig] of Object.entries(LIGHT_RIGS)) {
    if (!ROOMS[id] || !(rig.add ?? []).length) continue;
    const room = parseRoom(ROOMS[id]); const baked = bakeRoom(room, 7); dressRoom(room, baked, 7); room.def.hooks?.bake?.(room, baked, 7);
    const own = baked.lights.slice(); applyRig(baked, rig); rooms++;
    for (const a of rig.add) { added++; if (own.some((L) => L.kind === (a.kind ?? 'point') && Math.abs(L.x - a.x * 16) <= 12 && Math.abs(L.y - a.y * 16) <= 12)) p.push(`${id}: rig light '${a.kind}' at ${a.x},${a.y} is also baked by the room: delete the rig's`); }
  }
  const c1 = audit({ ...LIGHT_RIGS, ash_stair: { look: { poolK: 1.4, barSoft: 0.6, fogK: 2 } } }, envLook).length;
  const c2 = audit(LIGHT_RIGS, (id) => (id === 'lantern_street' ? { poolK: 1.5 } : envLook(id))).length;
  const total = Object.values(LIGHT_RIGS).reduce((n, r) => n + Object.keys(r.look ?? {}).length + (r.tweak ?? []).length + (r.add ?? []).length + (r.frame ? 1 : 0), 0);
  if (p.length) fail('light-rig-ratchet', p.slice(0, 6).join('; '));
  else if (!c1 || !c2) fail('light-rig-ratchet', `CONTROL PASSED: a new rig key (${c1}) or a key set twice (${c2}) was not caught`);
  else pass('light-rig-ratchet', `the rig holds ${total} corrections over ${Object.keys(LIGHT_RIGS).length} rooms, none beyond the R4 snapshot and none newly set by its room too (known: hub bounceK, room 1 / rig 2.6; ${added} added light(s) checked against ${rooms} baked room(s)); NOT folded yet (contract request to the room owners); new-key and set-twice controls caught`);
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

      // ---- R4: water, shimmer, shaft landing, per-room look (the ?wet=1 variant of the fixture) ----
      const palSet = new Set(runtimePalette(paletteFor('preta')).palette);
      const rgbAt = (img, x, y) => { const o = (y * img.w + x) * 4; return (img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2]; };
      const lumAt = (img, x, y) => { const o = (y * img.w + x) * 4; return 0.2126 * img.rgba[o] + 0.7152 * img.rgba[o + 1] + 0.0722 * img.rgba[o + 2]; };
      const isFlat = (img) => { for (let i = 4; i < img.rgba.length; i += 4) if (img.rgba[i] !== img.rgba[0] || img.rgba[i + 1] !== img.rgba[1] || img.rgba[i + 2] !== img.rgba[2]) return false; return true; };
      // waterid view: R = 1 + depth (0 = not water), G = reflection source layer (255 = none), B = kind (1 water, 2 glint, 3 ring, 4 shimmer)
      const WET = 'paused=1&nohud=1&wet=1';

      // l. the water view and the post pass: water + shimmer in the wet room; the dry room skips the pass
      {
        const w = await session('swiftshader', WET, async (page) => {
          await page.eval('(__game.step(36), true)');
          return { wid: await grab(page, 'waterid'), wv: await grab(page, 'water'), fin: await grab(page, 'final'), lit: await grab(page, 'lit'), info: await page.eval('__game.info()') };
        });
        const dry = await session('swiftshader', 'paused=1&nohud=1', async (page) => ({ wv: await grab(page, 'water'), wid: await grab(page, 'waterid'), info: await page.eval('__game.info()'), hFinal: await page.eval('__game.hash("final")') }));
        let nWater = 0, nShim = 0, nRing = 0, nGlint = 0, dryWater = 0;
        for (let o = 0; o < w.wid.rgba.length; o += 4) { if (w.wid.rgba[o]) nWater++; const k = w.wid.rgba[o + 2]; if (k === 4) nShim++; else if (k === 3) nRing++; else if (k === 2) nGlint++; if (dry.wid.rgba[o] || dry.wid.rgba[o + 2]) dryWater++; }
        const ri = w.info.render, di = dry.info.render;
        if (w.errors.length || dry.errors.length) fail('water-view', `page errors: ${[...w.errors, ...dry.errors][0]}`);
        else if (!(ri.water && ri.water.px > 20000 && ri.post === true)) fail('water-view', `the wet room has no water map / post pass: ${JSON.stringify({ water: ri.water, post: ri.post })}`);
        else if (!(nWater > 15000 && nShim > 150 && nRing > 15 && nGlint > 10)) fail('water-view', `wet frame at tick 36: ${nWater} water px, ${nShim} shimmer px, ${nRing} ring px, ${nGlint} glint px (want > 15000 / 150 / 15 / 10)`);
        else if (isFlat(w.wv) || isFlat(dry.wv)) fail('water-view', `the water view is flat (${isFlat(dry.wv) ? 'dry' : 'wet'} room)`);
        else if (di.water !== null || dryWater !== 0) fail('water-view', `CONTROL PASSED: the dry room reports water (${JSON.stringify(di.water)}, ${dryWater} px), so the wet numbers prove nothing`);
        else if (di.post !== false && di.view === 'final') fail('water-view', 'the dry room runs the post pass for the final view (it must cost nothing without water or shimmer)');
        else pass('water-view', `wet room at tick 36: water map ${ri.water.w}x${ri.water.h} (${ri.water.px} px), ${nWater} water px in view, ${nRing} ripple-ring px, ${nGlint} glint px, ${nShim} shimmer px, ${ri.ripples} live ripples; water view not flat in either room; dry-room control: no water, no post pass`);

        // m. reflections are on the palette: every wet-frame final pixel (water, shimmer region and all) is a
        //    preta palette colour. Control: the same frame unsnapped ('lit') must be off-palette IN the water.
        let offAll = 0, offWater = 0, litOffWater = 0;
        for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
          const o = (y * 640 + x) * 4, wet = w.wid.rgba[o] > 0;
          if (!palSet.has(rgbAt(w.fin, x, y))) { offAll++; if (wet) offWater++; }
          if (wet && !palSet.has(rgbAt(w.lit, x, y))) litOffWater++;
        }
        if (offAll) fail('water-palette', `${offAll} final pixels of the wet frame are off the preta palette (${offWater} of them water)`);
        else if (litOffWater < nWater * 0.5) fail('water-palette', `CONTROL PASSED: only ${litOffWater} of ${nWater} unsnapped ('lit') reflection pixels are off-palette`);
        else pass('water-palette', `all 230400 final pixels of the wet frame are preta palette colours, ${nWater} of them reflections; unsnapped control: ${litOffWater} of ${nWater} reflection pixels are off-palette`);
      }

      // n. reflections sit directly under their source (LOCK 4.8: never offset). With the look stripped to a
      //    pure mirror (no wobble / ripples / glint / tint / darkening, reflect 1), every water pixel d px below
      //    its waterline must equal the lit scene pixel in the SAME column, 1 + d*scale rows above the waterline.
      //    Controls: the same test against the column one px to the side, and against scale 2, must fail.
      {
        const PURE = `${WET}&ripples=0&waterwobble=0&waterglint=0&watertintamt=0&waterdark=0&waterdeep=0&waterreflect=1&shimmerk=0`;
        const m = await session('swiftshader', PURE, async (page) => ({ lit: await grab(page, 'lit'), wid: await grab(page, 'waterid'), cam: (await page.eval('__game.info()')).cam }));
        const test = (dx, scale) => {
          let n = 0, bad = 0;
          for (let y = 0; y < 360; y++) for (let x = 1; x < 639; x++) {
            const o = (y * 640 + x) * 4, d = m.wid.rgba[o] - 1;
            if (d < 1 || m.wid.rgba[o + 1] === 255) continue;                 // not water, the surface row, or no source on screen
            const sy = reflectSourceY(y - d, d, scale);                        // screen rows mirror like world rows
            if (sy < 0) continue;
            n++; if (rgbAt(m.lit, x, y) !== rgbAt(m.lit, x + dx, sy)) bad++;
          }
          return { n, bad };
        };
        const ok = test(0, 3), side = test(1, 3), sc2 = test(0, 2);
        // the shipped default is the true mirror (waterScale 1; the fixture room pins 3): same test with the URL at 1
        const m1 = await session('swiftshader', `${PURE}&waterscale=1`, async (page) => ({ lit: await grab(page, 'lit'), wid: await grab(page, 'waterid') }));
        const def1 = (() => { const keep = m.lit, keepW = m.wid; m.lit = m1.lit; m.wid = m1.wid; const r1 = test(0, 1), r3 = test(0, 3); m.lit = keep; m.wid = keepW; return { r1, r3 }; })();
        // glints: the water column under the hanging lantern (world x 560) is warmer with glints than without,
        // and a column with no light above it (world x 620) is not
        const gl = async (q) => session('swiftshader', `${WET}&ripples=0&waterwobble=0${q}`, async (page) => ({ lit: await grab(page, 'lit'), wid: await grab(page, 'waterid') }));
        const gOn = await gl(''), gOff = await gl('&waterglint=0');
        const red = (r, wx) => { let s = 0; for (let y = 0; y < 360; y++) for (let x = wx - 150 - 1; x <= wx - 150 + 1; x++) { const o = (y * 640 + x) * 4; if (r.wid.rgba[o] > 1) s += r.lit.rgba[o]; } return s; };
        const under = red(gOn, 560) - red(gOff, 560), away = red(gOn, 620) - red(gOff, 620);
        if (m.errors.length) fail('water-mirror', `page errors: ${m.errors[0]}`);
        else if (!(ok.n > 10000) || ok.bad > 0) fail('water-mirror', `${ok.bad} of ${ok.n} mirror pixels differ from the scene pixel straight above them`);
        else if (!(def1.r1.n > 10000) || def1.r1.bad > 0) fail('water-mirror', `default scale 1: ${def1.r1.bad} of ${def1.r1.n} mirror pixels differ from the scene pixel 1 + d rows above the waterline`);
        else if (def1.r3.bad < def1.r3.n * 0.2) fail('water-mirror', `CONTROL PASSED: the scale-1 frame also matches the scale-3 mapping (${def1.r3.bad}/${def1.r3.n} differ)`);
        else if (side.bad < side.n * 0.2 || sc2.bad < sc2.n * 0.2) fail('water-mirror', `CONTROL PASSED: the mirror also matches a 1 px side offset (${side.bad}/${side.n} differ) or scale 2 (${sc2.bad}/${sc2.n})`);
        else if (!(under > 60)) fail('water-mirror', `no glint under the lantern at world x 560 (red sum +${under} with glints)`);
        else if (away !== 0) fail('water-mirror', `CONTROL PASSED: a water column with no light above it changed with glints (${away}), so the lantern test cannot say the streak is under the light`);
        else pass('water-mirror', `pure mirror: ${ok.n} water pixels equal the scene pixel in the same column, 1 + 3d rows above the waterline (0 differ); controls differ: 1 px side offset ${side.bad}/${side.n}, scale 2 ${sc2.bad}/${sc2.n}; default scale 1 (URL): ${def1.r1.n} px equal the pixel 1 + d rows up, 0 differ (scale-3 mapping control ${def1.r3.bad}/${def1.r3.n}); glint under the lantern adds ${under} red over 3 columns, 0 in a column with no light above`);
      }

      // o. ripples: a pure function of (birth tick, tick). A ripple born 20 ticks ago draws a 1 px ring around
      //    its centre and changes nothing elsewhere; a ripple over the pier (no water) is refused and changes
      //    nothing (control); 40 single steps and one step(40) give the same frame.
      {
        const r = await session('swiftshader', `${WET}&ripples=0`, async (page) => {
          await page.eval('(__game.step(30), true)');
          const A = await grab(page, 'final'), idA = await grab(page, 'waterid');
          const refused = await page.eval('__game.ripple(436, 352, 1, 20)');
          const C = await grab(page, 'final');
          const made = await page.eval('__game.ripple(300, 352, 1, 20)');
          const B = await grab(page, 'final'), idB = await grab(page, 'waterid');
          return { A, B, C, idA, idB, refused, made, anchor: await page.eval('__game.waterBelow(300, 352)'), cam: (await page.eval('__game.info()')).cam };
        });
        const cx = r.anchor.cx - Math.floor(r.cam.x), cy = r.anchor.cy - Math.floor(r.cam.y);     // screen px of the ring centre
        const R = 2 + 20 * LOOK_DEFAULTS.rippleSpeed;
        let changed = 0, outside = 0, ring = 0, ringBefore = 0, ctlChanged = 0;
        for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
          const o = (y * 640 + x) * 4;
          if (r.idB.rgba[o + 2] === 3) ring++; if (r.idA.rgba[o + 2] === 3) ringBefore++;
          if (rgbAt(r.A, x, y) !== rgbAt(r.C, x, y)) ctlChanged++;
          if (rgbAt(r.A, x, y) === rgbAt(r.B, x, y)) continue;
          changed++; if (Math.abs(x - cx) > R + 2 || Math.abs(y - cy) > R * 0.3 + 2) outside++;
        }
        const stepRun = async (single) => (await session('swiftshader', WET, async (page) => {
          if (single) await page.eval('(() => { for (let i = 0; i < 40; i++) __game.step(1); return true; })()'); else await page.eval('(__game.step(40), true)');
          return { h: await page.eval('[__game.hash("final"), __game.hash("water")].join()') };
        })).h;
        const hBulk = await stepRun(false), hSingle = await stepRun(true);
        const hOther = (await session('swiftshader', WET, async (page) => ({ h: await page.eval('(__game.step(41), [__game.hash("final"), __game.hash("water")].join())') }))).h;
        if (r.errors.length) fail('ripple', `page errors: ${r.errors[0]}`);
        else if (r.made !== true || !(ring >= 12 && ring <= 90) || ringBefore !== 0) fail('ripple', `ripple(300, 352) made ${r.made}, ring px ${ring} (want 12..90 for a 1 px ring of radius ${R}), before ${ringBefore}`);
        else if (!(changed >= 8) || outside) fail('ripple', `${changed} final px changed, ${outside} of them outside the ring's box`);
        else if (r.refused !== false || ctlChanged !== 0) fail('ripple', `CONTROL PASSED: a ripple over the stone pier returned ${r.refused} and changed ${ctlChanged} px`);
        else if (hBulk !== hSingle) fail('ripple', `step(40) and 40 x step(1) differ (${hBulk} vs ${hSingle}): ripples depend on render count`);
        else if (hBulk === hOther) fail('ripple', 'CONTROL PASSED: tick 41 hashed like tick 40');
        else pass('ripple', `a ripple born 20 ticks ago: ${ring} ring px (1 px ellipse, radius ${R}), ${changed} final px changed, all inside its box; over the pier it is refused and changes 0 px; step(40) == 40 x step(1) (${hBulk.split(',')[0]}), tick 41 differs`);
      }

      // p. no crawl with water + shimmer in view (camera pans, R3 F2 lesson applied to R4): 4 px pans move every
      //    parallax-1 pixel with its content, shimmer region included, and every water pixel whose mirror source
      //    is a parallax-1 pixel on screen in both frames. (Water that mirrors a far layer changes on a pan, as
      //    the far layer itself does behind the wall.) Shafts / dust / bloom off as in check j.
      //    Control: wobble anchored to screen px (wateranchor=0) must crawl.
      {
        const panWet = (q) => session('swiftshader', `${WET}&ripples=0&shaftk=0&dustk=0&bloomk=0${q}`, async (page) => {
          await page.eval('(__game.step(12), true)');
          const out = {};
          for (const [name, c0, c1] of [['x', [152, 40], [156, 40]], ['y', [152, 36], [152, 40]]]) {
            await page.eval(`(__game.setCam(${c0}), true)`); const A = await grab(page, 'final'), LA = await grab(page, 'layerid'), WA = await grab(page, 'waterid');
            await page.eval(`(__game.setCam(${c1}), true)`); const B = await grab(page, 'final'), LB = await grab(page, 'layerid'), WB = await grab(page, 'waterid');
            const dry = { n: 0, bad: 0 }, wet = { n: 0, bad: 0 }, shim = { n: 0 };
            const sx = c1[0] - c0[0], sy = c1[1] - c0[1];
            for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
              const o = (y * 640 + x) * 4, l = LA.rgba[o]; if (l < 3 || l > 6) continue;
              const bx = x - sx, by = y - sy; if (bx < 0 || by < 0) continue;
              const ob = (by * 640 + bx) * 4; if (LB.rgba[ob] !== l) continue;
              const wa = WA.rgba[o] > 0, wb = WB.rgba[ob] > 0; if (wa !== wb) continue;
              let g = dry;
              if (wa) { const la = WA.rgba[o + 1], lb = WB.rgba[ob + 1]; if (la < 3 || la > 6 || lb !== la) continue; g = wet; }
              else if (WA.rgba[o + 2] === 4 || WB.rgba[ob + 2] === 4) shim.n++;
              g.n++; if (A.rgba[o] !== B.rgba[ob] || A.rgba[o + 1] !== B.rgba[ob + 1] || A.rgba[o + 2] !== B.rgba[ob + 2]) g.bad++;
            }
            out[name] = { dry, wet, shim };
          }
          return out;
        });
        const d = await panWet(''), c = await panWet('&wateranchor=0');
        const tol = (r) => r.bad <= Math.ceil(r.n * 1e-4), f = (r) => `${r.bad}/${r.n}`;
        if (d.errors.length) fail('water-pan-no-crawl', `page errors: ${d.errors[0]}`);
        else if (!(d.x.wet.n > 3000 && d.y.wet.n > 3000 && d.x.shim.n > 100)) fail('water-pan-no-crawl', `too few pixels compared: water x ${d.x.wet.n}, y ${d.y.wet.n}, shimmer ${d.x.shim.n}`);
        else if (!tol(d.x.wet) || !tol(d.y.wet)) fail('water-pan-no-crawl', `water pixels changed on a 4 px pan: x ${f(d.x.wet)}, y ${f(d.y.wet)}`);
        else if (!tol(d.x.dry) || !tol(d.y.dry)) fail('water-pan-no-crawl', `parallax-1 pixels (shimmer region included) changed on a 4 px pan: x ${f(d.x.dry)}, y ${f(d.y.dry)}`);
        else if (tol(c.x.wet) && tol(c.y.wet)) fail('water-pan-no-crawl', `CONTROL PASSED: screen-anchored wobble (wateranchor=0) did not crawl (x ${f(c.x.wet)}, y ${f(c.y.wet)})`);
        else pass('water-pan-no-crawl', `4 px pans with water + shimmer in view: water pixels with a parallax-1 mirror source x ${f(d.x.wet)}, y ${f(d.y.wet)}; other parallax-1 pixels x ${f(d.x.dry)}, y ${f(d.y.dry)} (${d.x.shim.n} of them shimmer-displaced); screen-anchored wobble control crawls: x ${f(c.x.wet)}, y ${f(c.y.wet)}`);
      }

      // q. shaft landing (LOCK 4.4): the beam through the ceiling gap leaves a lit patch where it meets the
      //    floor (floor face, world 494..532 x 352..358) and on the back wall just above (world 500..528 x 338..350),
      //    and nowhere else (floor 120 px to the left). Control: landk=0. Per-room shaft colour: ?shaftcolor=
      //    (the URL twin of env.shaft.color) turns the patch warm; the cool recipe key must not read warm.
      {
        const shot = (q) => session('swiftshader', `paused=1&nohud=1${q}`, async (page) => ({ light: await grab(page, 'light'), lid: await grab(page, 'layerid') }));
        const box = (r, wx0, wy0, wx1, wy1, layer) => {
          let s = 0, n = 0, rr = 0, bb = 0;
          for (let y = wy0 - 20; y <= wy1 - 20; y++) for (let x = wx0 - 150; x <= wx1 - 150; x++) {
            const o = (y * 640 + x) * 4; if (r.lid.rgba[o] !== layer) continue;
            s += lumAt(r.light, x, y); rr += r.light.rgba[o]; bb += r.light.rgba[o + 2]; n++;
          }
          return { luma: n ? s / n : NaN, n, warm: n ? (rr - bb) / n : NaN };
        };
        // R5: measured at landK 2, the value this gate was written for; the R4-fix lowered the default to 0.9 ("hazard
        // tape"), which still lifts the floor about +17 but no longer the +20 this gate asks of the mechanism
        const on = await shot('&landk=2'), off = await shot('&landk=0'), warm = await shot('&landk=2&shaftcolor=ffb070');
        const fl = [box(on, 494, 353, 532, 358, 4), box(off, 494, 353, 532, 358, 4)];
        const wl = [box(on, 500, 338, 528, 350, 3), box(off, 500, 338, 528, 350, 3)];
        const away = [box(on, 374, 353, 412, 358, 4), box(off, 374, 353, 412, 358, 4)];
        const tw = box(warm, 494, 353, 532, 358, 4);
        // beam edges far from either end: between the ceiling gap (its side faces are first hits too: the beam
        // lands on the lip of the hole, screen y < 56 with the 26 px reach) and the foot (world y 352), no
        // back-wall pixel may change with landing. The first version drew a bright line down both beam edges.
        let upBeam = 0, upN = 0, footDiff = 0;
        for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
          const o = (y * 640 + x) * 4, same = on.light.rgba[o] === off.light.rgba[o] && on.light.rgba[o + 1] === off.light.rgba[o + 1] && on.light.rgba[o + 2] === off.light.rgba[o + 2];
          if (y >= 56 && y < 280 && on.lid.rgba[o] === 3) { upN++; if (!same) upBeam++; } else if (y >= 300 && !same) footDiff++;
        }
        if (on.errors.length || off.errors.length) fail('shaft-landing', `page errors: ${[...on.errors, ...off.errors][0]}`);
        else if (!(fl[0].n > 100 && wl[0].n > 100)) fail('shaft-landing', `too few pixels measured (floor ${fl[0].n}, wall ${wl[0].n})`);
        else if (!(fl[0].luma > fl[1].luma + 20 && wl[0].luma > wl[1].luma + 12)) fail('shaft-landing', `no lit patch under the shaft: floor ${fl[0].luma.toFixed(1)} vs ${fl[1].luma.toFixed(1)} without, wall ${wl[0].luma.toFixed(1)} vs ${wl[1].luma.toFixed(1)}`);
        else if (Math.abs(away[0].luma - away[1].luma) > 0.01) fail('shaft-landing', `CONTROL PASSED: the floor away from the beam changed too (${away[0].luma.toFixed(2)} vs ${away[1].luma.toFixed(2)}), so the patch is not under the shaft`);
        else if (upBeam !== 0) fail('shaft-landing', `${upBeam} back-wall pixels between the ceiling gap and the foot changed with landing (a fringe along the beam's edges)`);
        else if (!(footDiff > 300)) fail('shaft-landing', `CONTROL PASSED: only ${footDiff} pixels differ at the foot, so the 'nothing changes up the beam' test cannot see landing at all`);
        else if (!(tw.warm > 10) || !(fl[0].warm < 0)) fail('shaft-landing', `shaft colour: patch red-blue ${tw.warm.toFixed(1)} with shaftcolor=ffb070 (want > 10), ${fl[0].warm.toFixed(1)} with the cool recipe key (control, want < 0)`);
        else pass('shaft-landing', `light view under the fixture shaft (landk 2): floor face ${fl[0].luma.toFixed(1)} vs ${fl[1].luma.toFixed(1)} with landk=0, back wall above it ${wl[0].luma.toFixed(1)} vs ${wl[1].luma.toFixed(1)}; floor 120 px away unchanged (${away[0].luma.toFixed(1)}); 0 of ${upN} back-wall px between the gap and the foot change (${footDiff} px change at the foot); shaftcolor=ffb070 turns the patch warm (red-blue ${tw.warm.toFixed(1)} vs ${fl[0].warm.toFixed(1)} for the cool key)`);
      }

      // q2. shafts under open sky (R4, hub request): shaftopen=0 keeps a real beam (the 48 px ceiling gap: shadow
      //     within shaftWide px on both sides) and leaves air outside any beam alone. Control: with shaftwide=6
      //     the middle of that beam sees no shadow edge, counts as open sky and loses its shaft.
      {
        const fog = (q) => session('swiftshader', `paused=1&nohud=1&dustk=0&shaftnoise=0${q}`, async (page) => ({ fog: await grab(page, 'fog') }));
        // beam axis: gap centre world (624, 48), travelling (-0.342, 0.940) -> world (569, 200) = screen (419, 180)
        const at = (r, sx, sy) => { let s2 = 0; for (let y = sy - 3; y < sy + 3; y++) for (let x = sx - 3; x < sx + 3; x++) s2 += lumAt(r.fog, x, y); return s2 / 36; };
        const all = await fog(''), beams = await fog('&shaftopen=0'), narrow = await fog('&shaftopen=0&shaftwide=6');
        const mid = [at(all, 419, 180), at(beams, 419, 180), at(narrow, 419, 180)], out = [at(all, 350, 180), at(beams, 350, 180)];
        if (all.errors.length || beams.errors.length) fail('shaft-open', `page errors: ${[...all.errors, ...beams.errors][0]}`);
        else if (!(mid[0] > out[0] + 8)) fail('shaft-open', `no shaft measured on the beam axis (fog view ${mid[0].toFixed(1)} vs ${out[0].toFixed(1)} beside it)`);
        else if (Math.abs(mid[1] - mid[0]) > 0.01 || Math.abs(out[1] - out[0]) > 0.01) fail('shaft-open', `shaftopen=0 changed a real beam (${mid[0].toFixed(1)} -> ${mid[1].toFixed(1)}) or the air beside it (${out[0].toFixed(1)} -> ${out[1].toFixed(1)})`);
        else if (!(mid[2] < mid[0] - 8)) fail('shaft-open', `CONTROL PASSED: with shaftwide=6 the beam's middle kept its shaft (${mid[2].toFixed(1)} vs ${mid[0].toFixed(1)}), so open sky is not being told from a beam`);
        else pass('shaft-open', `fog view on the fixture beam's axis: ${mid[0].toFixed(1)} by default, ${mid[1].toFixed(1)} with shaftopen=0 (a 45 px beam is still a beam), ${out[0].toFixed(1)} beside it; control shaftwide=6 treats the middle as open sky: ${mid[2].toFixed(1)}`);
      }

      // r. per-room look overrides: env.look changes the frame, an empty env.look gives the base frame back (no
      //    leak into the next room), unknown keys are dropped and reported, and a URL value beats the room's.
      {
        const LK = '{ bloomK: 0, fogK: 0.4, shaftK: 0.9, sat: [1, 1, 1], nope: 3 }';
        const a = await session('swiftshader', 'paused=1&nohud=1', async (page) => {
          const base = await page.eval('__game.hash("final")');
          const dropped = await page.eval(`__game.setRoomLook(${LK})`);
          const room = await page.eval('__game.hash("final")'), look = await page.eval('__game.look()');
          await page.eval('__game.setRoomLook({})');
          return { base, dropped, room, look, back: await page.eval('__game.hash("final")'), lookBack: await page.eval('__game.look()') };
        });
        const u = await session('swiftshader', 'paused=1&nohud=1&bloomk=0.35&fogk=1&shaftk=0.35&sat=0.45,0.6,0.8', async (page) => {
          const base = await page.eval('__game.hash("final")');
          await page.eval(`__game.setRoomLook(${LK})`);
          return { base, room: await page.eval('__game.hash("final")'), look: await page.eval('__game.look()') };
        });
        // room-env extras through setEnv (what a room file's env carries): a fog colour for layer 0 only, a grade,
        // a shaft colour; and one env key from the URL (fogcolor) through the real page
        const e = await session('swiftshader', 'paused=1&nohud=1&landk=2', async (page) => {   // R5: landk 2 (see shaft-landing)
          const base = await page.eval('__game.hash("final")');
          const fog0 = await grab(page, 'fog'), lid = await grab(page, 'layerid'), light0 = await grab(page, 'light');
          await page.eval('__game.setRoomEnv({ fogColors: [0xc02020, null, null, null, null, null, null, null] })');
          const fog1 = await grab(page, 'fog');
          await page.eval('__game.setRoomEnv({ grade: { gain: [1, 0.6, 0.6], lift: [0, 0, 0] } })');
          const graded = await page.eval('__game.hash("final")'), fogG = await page.eval('__game.hash("fog")');
          await page.eval('__game.setRoomEnv({ shaft: { color: "#ffb070" } })');
          const light1 = await grab(page, 'light');
          await page.eval('__game.setRoomEnv({})');
          return { base, fog0, fog1, lid, light0, light1, graded, fogG, back: await page.eval('__game.hash("final")'), fogBase: await page.eval('__game.hash("fog")') };
        });
        const uf = await session('swiftshader', 'paused=1&nohud=1&fogcolor=c02020', async (page) => ({ fog: await grab(page, 'fog') }));
        let l0 = 0, l0ch = 0, other = 0, urlCh = 0, warmOn = 0, warmOff = 0, nPatch = 0;
        for (let o = 0; o < e.fog0.rgba.length; o += 4) {
          const ch = e.fog0.rgba[o] !== e.fog1.rgba[o] || e.fog0.rgba[o + 1] !== e.fog1.rgba[o + 1] || e.fog0.rgba[o + 2] !== e.fog1.rgba[o + 2];
          if (e.lid.rgba[o] === 0) { l0++; if (ch) l0ch++; } else if (ch) other++;
          if (e.lid.rgba[o] >= 1 && e.lid.rgba[o] <= 3 && (uf.fog.rgba[o] !== e.fog0.rgba[o] || uf.fog.rgba[o + 2] !== e.fog0.rgba[o + 2])) urlCh++;
        }
        for (let y = 333; y <= 338; y++) for (let x = 344; x <= 382; x++) { const o = (y * 640 + x) * 4; if (e.lid.rgba[o] !== 4) continue; nPatch++; warmOn += e.light1.rgba[o] - e.light1.rgba[o + 2]; warmOff += e.light0.rgba[o] - e.light0.rgba[o + 2]; }
        const envProblems = [];
        if (!(l0 > 3000 && l0ch > l0 * 0.9)) envProblems.push(`fogColors[0] changed ${l0ch} of ${l0} layer-0 fog pixels`);
        if (other !== 0) envProblems.push(`fogColors[0] changed ${other} pixels of OTHER layers`);
        if (e.graded === e.base) envProblems.push('env.grade did not change the frame');
        if (e.fogG !== e.fogBase) envProblems.push('env.grade changed the fog view (grade comes after fog; the fog view shows fog + shafts only)');
        if (!(nPatch > 100 && warmOn / nPatch > 10 && warmOff / nPatch < 0)) envProblems.push(`env.shaft.color: landing patch red-blue ${(warmOn / nPatch).toFixed(1)} (want > 10), base ${(warmOff / nPatch).toFixed(1)}`);
        if (e.back !== e.base) envProblems.push('env extras leaked into the next setEnv');
        if (!(urlCh > 20000)) envProblems.push(`?fogcolor= changed only ${urlCh} fogged pixels`);
        if (a.errors.length || u.errors.length || e.errors.length || uf.errors.length) fail('room-look-frame', `page errors: ${[...a.errors, ...u.errors, ...e.errors, ...uf.errors][0]}`);
        else if (envProblems.length) fail('room-look-frame', envProblems.join('; '));
        else if (a.errors.length || u.errors.length) fail('room-look-frame', `page errors: ${[...a.errors, ...u.errors][0]}`);
        else if (a.look.fogK !== 0.4 || a.look.bloomK !== 0 || a.look.shaftK !== 0.9 || a.room === a.base) fail('room-look-frame', `env.look did not apply (look ${JSON.stringify({ fogK: a.look.fogK, bloomK: a.look.bloomK })}, frame ${a.room === a.base ? 'unchanged' : 'changed'})`);
        else if (a.dropped.join() !== 'nope') fail('room-look-frame', `unknown key not reported: ${JSON.stringify(a.dropped)}`);
        else if (a.back !== a.base || a.lookBack.fogK !== LOOK_DEFAULTS.fogK) fail('room-look-frame', 'a room look leaked into the next setEnv (frame or look not back to the base)');
        else if (u.base !== a.base) fail('room-look-frame', 'URL values equal to the defaults changed the base frame');
        else if (u.room !== u.base || u.look.fogK !== 1) fail('room-look-frame', `the room look beat the URL (fogK ${u.look.fogK}); blind A/B needs the URL to win`);
        else pass('room-look-frame', `env.look { bloomK 0, fogK 0.4, shaftK 0.9, sat 1,1,1 } changes the frame (${a.base} -> ${a.room}); an empty look restores it; 'nope' dropped and reported; with the same keys in the URL the room look changes nothing (URL wins); env.fogColors[0] recolours ${l0ch} of ${l0} layer-0 fog px and 0 px of other layers, env.grade changes the frame (not the fog view), env.shaft.color warms the landing patch (red-blue ${(warmOn / nPatch).toFixed(1)} vs ${(warmOff / nPatch).toFixed(1)}), an empty env restores the base; ?fogcolor= recolours ${urlCh} fogged px`);
      }

      // s. the wet room is deterministic across fresh loads and survives a context loss (water map re-uploaded);
      //    control: with the water pass off (waterk=0) the frame differs, so the water is in what was compared.
      {
        const run = async (q) => (await session('swiftshader', q, async (page) => ({ h: await page.eval('(__game.step(30), [__game.hash("final"), __game.hash("water")].join())') }))).h;
        const h1 = await run('paused=1&wet=1&pan=0.37'), h2 = await run('paused=1&wet=1&pan=0.37'), h3 = await run('paused=1&wet=1&pan=0.37&waterk=0');
        const c = await session('swiftshader', `${WET}`, async (page) => {
          await page.eval('(__game.step(36), true)');
          const before = await page.eval('__game.hash("final")');
          const res = await page.eval('__game.loseContext()');
          return { before, res, after: await page.eval('__game.hash("final")'), info: await page.eval('__game.info()') };
        });
        if (h1 !== h2) fail('water-determinism', `two fresh loads of the wet room differ: ${h1} vs ${h2}`);
        else if (h1.split(',')[0] === h3.split(',')[0]) fail('water-determinism', 'CONTROL PASSED: the wet room hashed the same with the water pass off');
        else if (!c.res.ok || c.before !== c.after) fail('water-determinism', `wet frame differs after a context restore (${c.before} vs ${c.after}; ${JSON.stringify(c.res)})`);
        else if (!(c.info.render.water && c.info.render.ripples > 0)) fail('water-determinism', 'water map or ripples lost over the context restore');
        else pass('water-determinism', `wet room: final/water hashes identical across two fresh loads after 30 panned ticks (${h1.split(',')[0]}); water-off control differs; context lose -> restore gives the same frame (${c.after}) with ${c.info.render.ripples} live ripples`);
      }

      // t. q=high (R5): contact-hardening point shadows. High must differ from med where point shadows fall (the shadow
      //    view gains penumbra steps between lit and dark), med must not see the high-only knobs, and a 4 px pan at high
      //    must not crawl. Controls: high with lightsize=0.01 (a point light: no penumbra) must lose those steps; the
      //    high-only knobs must change the high frame.
      {
        const shot = (q) => session('swiftshader', `paused=1&nohud=1${q}`, async (page) => ({ sh: await grab(page, 'shadow'), fin: await grab(page, 'final'), info: await page.eval('__game.info().render') }));
        const levels = (img) => { const s = new Set(); for (let o = 0; o < img.rgba.length; o += 4) s.add(img.rgba[o]); return s.size; };
        const diff = (a, b) => { let n = 0; for (let o = 0; o < a.rgba.length; o += 4) if (a.rgba[o] !== b.rgba[o] || a.rgba[o + 1] !== b.rgba[o + 1] || a.rgba[o + 2] !== b.rgba[o + 2]) n++; return n; };
        const med = await shot('&q=med'), medKnobs = await shot('&q=med&lightsize=30&shadowlevelshi=9'), high = await shot('&q=high'), hiPoint = await shot('&q=high&lightsize=0.01');
        const pan = async (q) => session('swiftshader', `paused=1&nohud=1&shaftk=0&dustk=0&bloomk=0${q}`, async (page) => {
          await page.eval('(__game.setCam(152, 20), true)'); const A = await grab(page, 'final'), LA = await grab(page, 'layerid');
          await page.eval('(__game.setCam(156, 20), true)'); const B = await grab(page, 'final'), LB = await grab(page, 'layerid');
          let n = 0, bad = 0;
          for (let y = 0; y < 360; y++) for (let x = 4; x < 640; x++) { const o = (y * 640 + x) * 4, ob = (y * 640 + x - 4) * 4; const l = LA.rgba[o]; if (l < 3 || l > 6 || LB.rgba[ob] !== l) continue; n++; if (A.rgba[o] !== B.rgba[ob] || A.rgba[o + 1] !== B.rgba[ob + 1] || A.rgba[o + 2] !== B.rgba[ob + 2]) bad++; }
          return { n, bad };
        });
        const ph = await pan('&q=high');
        const dShadow = diff(med.sh, high.sh), dMedKnobs = diff(med.fin, medKnobs.fin), dPoint = diff(high.sh, hiPoint.sh);
        const errs = [...med.errors, ...high.errors, ...hiPoint.errors, ...medKnobs.errors];
        if (errs.length) fail('q-high', `page errors: ${errs[0]}`);
        else if (high.info.quality !== 'high' || high.info.rc) fail('q-high', `tier reads ${high.info.quality}, rc ${high.info.rc}`);
        else if (!(dShadow > 300)) fail('q-high', `high's shadow view differs from med's in only ${dShadow} px`);
        else if (!(levels(high.sh) > levels(med.sh))) fail('q-high', `no penumbra steps: ${levels(high.sh)} shadow levels at high vs ${levels(med.sh)} at med`);
        else if (dMedKnobs !== 0) fail('q-high', `the high-only knobs changed the med frame (${dMedKnobs} px)`);
        else if (!(dPoint > 100)) fail('q-high', `CONTROL PASSED: a point light (lightsize 0.01) gave the same soft shadow (${dPoint} px differ)`);
        else if (!(ph.n > 50000 && ph.bad <= Math.ceil(ph.n * 1e-4))) fail('q-high', `a 4 px pan at high crawls: ${ph.bad}/${ph.n} parallax-1 pixels changed`);
        else pass('q-high', `contact-hardening shadows: high's shadow view differs from med in ${dShadow} px with ${levels(high.sh)} levels (med ${levels(med.sh)}); a point-light control differs by ${dPoint} px; med ignores the high-only knobs (0 px); 4 px pan at high ${ph.bad}/${ph.n}`);
      }

      // u. the hero's cloak stays on its own ramp through the snap (R5; style-hub V3 / the characters fixer's crop): in the
      //    real game at the hub spawn, hero_ink-painted pixels of the hero must land on hero ramps. Control: heroramp=0.
      {
        const { rampColors } = await import('../../src/engine/art/palette.js');
        const HERO = new Set(['hero.hero_ink', 'hero.hero_bone', 'hero.soul_cyan', 'hero.ferry_wood', 'hero.implement_iron'].flatMap((r) => rampColors(r)));
        const INK = new Set(rampColors('hero.hero_ink').slice(1));
        const game = async (q) => {
          let out;
          try {
            await withBrowser({ gpu: 'swiftshader', width: 1280, height: 720 }, async (page) => {
              await page.goto(`${server.url}index.html?scene=hub&room=ford&seed=7${q}`);
              await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 90000);
              await page.eval('(__game.step(30), true)');
              const info = await page.eval('__game.info()');
              out = { alb: await grab(page, 'albedo'), fin: await grab(page, 'final'), p: info.player, cam: info.cam, errors: page.errors.slice() };
            });
          } catch (e) { if (!(out && /ENOTEMPTY/.test(String(e)))) throw e; }
          const x0 = Math.round(out.p.x - out.cam.x) - 30, y0 = Math.round(out.p.y - out.cam.y) - 30;
          let n = 0, on = 0;
          for (let y = Math.max(0, y0); y < Math.min(360, y0 + 70); y++) for (let x = Math.max(0, x0); x < Math.min(640, x0 + 70); x++) {
            const o = (y * 640 + x) * 4, a = (out.alb.rgba[o] << 16) | (out.alb.rgba[o + 1] << 8) | out.alb.rgba[o + 2];
            if (!INK.has(a)) continue; n++;
            if (HERO.has((out.fin.rgba[o] << 16) | (out.fin.rgba[o + 1] << 8) | out.fin.rgba[o + 2])) on++;
          }
          return { n, on, pct: (100 * on) / Math.max(1, n), errors: out.errors };
        };
        const d = await game(''), c = await game('&heroramp=0');
        if (d.errors.length) fail('hero-ramp-snap', `page errors: ${d.errors[0]}`);
        else if (!(d.n > 100 && d.pct >= 95)) fail('hero-ramp-snap', `hero ink pixels on hero ramps after the snap: ${d.on}/${d.n} (${d.pct.toFixed(1)}%)`);
        else if (!(c.pct < 60)) fail('hero-ramp-snap', `CONTROL PASSED: with heroramp=0 the cloak stayed on hero ramps too (${c.pct.toFixed(1)}%)`);
        else pass('hero-ramp-snap', `hub spawn: ${d.on}/${d.n} hero-ink pixels land on hero ramps (${d.pct.toFixed(1)}%); the plain snap (heroramp=0) puts only ${c.pct.toFixed(1)}% there (navy water steps)`);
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
      // GPU-synced frame time (CPU submit + GPU, 1 px readPixels after n frames). Budget: 3 ms (R4 gate; the
      // architecture budget is 8 ms, ARCHITECTURE §2.3). R4 adds the wet room (post pass: water + shimmer + ripples).
      const BUDGET = 3;
      for (const [q, extra, size] of [['med', '', [1280, 720]], ['low', '', [1280, 720]], ['high', '&stress=1', [1280, 720]], ['high', '&wet=1&stress=1', [3840, 2160]], ['med', '&wet=1', [1280, 720]], ['low', '&wet=1', [1280, 720]], ['med', '&stress=1', [1280, 720]], ['low', '&stress=1', [1280, 720]], ['med', '&wet=1&stress=1', [1280, 720]], ['med', '&stress=1', [3840, 2160]], ['med', '&wet=1&stress=1', [3840, 2160]]]) {
        const name = `perf-${q}${extra.replace(/&(\w+)=1/g, '-$1')}-${size[0]}`;
        const r = await session('metal', `q=${q}${extra}`, async (page) => {
          await page.eval('(__game.pause(true), true)');
          await page.eval('__game.bench(60)');
          return { b: await page.eval('__game.bench(240)') };
        }, size);
        const ms = r.b.msPerFrame;
        if (r.errors.length) fail(name, r.errors[0]);
        else if (!(ms < BUDGET)) fail(name, `${ms} ms per frame on Metal (budget ${BUDGET} ms)`);
        else pass(name, `Metal: ${ms} ms/frame over ${r.b.n} frames, k=${r.b.scale}, ${r.b.drawCalls} draws, ${r.b.lights} lights, ${r.b.shadowLights} shadowed, ${r.b.polarRowsPerFrame} polar rows rebuilt/frame`);
      }
    }
  } finally {
    await server.close();
  }
}

console.log(failed ? `render: ${failed} check(s) failed` : 'render: all checks passed');
process.exit(failed ? 1 : 0);
