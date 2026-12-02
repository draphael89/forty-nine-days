// ART checks (R3, owner ART): the painting kit, the material painters and every registered piece.
// Each check that stands for something seen has a negative control that MUST fail; if a control
// passes, the check itself is broken and this file fails (game-agent-harness locked practice).
//   node tools/checks/art.mjs

import {
  PixelBuf, MAT, registerArt, bakeArt, artIds, getArt, toneStep, surfaceOf, renderPreview, litAmount,
  rampIndexOf, paintSurface, registerMaterialPainter, paletteFor,
} from '../../src/engine/art/index.js';
import '../../src/engine/anim/index.js';
import { rand01 } from '../../src/engine/core/rng.js';

let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const bytesEq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const bufEq = (a, b) => a.w === b.w && a.h === b.h && bytesEq(a.color, b.color) && bytesEq(a.data, b.data);

// ---- 1. every registered piece bakes deterministically for every variant; seed changes it -------
{
  /** returns [unstable ids, seed-blind ids] for a list of ids */
  const audit = (ids) => {
    const unstable = [], blind = [];
    for (const id of ids) {
      const def = getArt(id);
      for (const v of def.variants?.length ? def.variants : [{}]) {
        const a = bakeArt(id, v, 1), b = bakeArt(id, v, 1);
        if (!bufEq(a, b)) unstable.push(`${id} ${JSON.stringify(v)}`);
        if (!def.seedless && bufEq(a, bakeArt(id, v, 2))) blind.push(`${id} ${JSON.stringify(v)}`);
      }
    }
    return [unstable, blind];
  };
  const ids = artIds().filter((id) => !id.startsWith('check.'));
  const t0 = Date.now();
  const [unstable, blind] = audit(ids);
  const nv = ids.reduce((n, id) => n + (getArt(id).variants?.length || 1), 0);
  // controls: a stateful bake (module counter) and a seed-blind bake must both be caught
  let counter = 0;
  registerArt({ id: 'check.stateful', size: { w: 4, h: 4 }, bake: () => { const b = new PixelBuf(4, 4); b.set(0, 0, 0x102030 + counter++, MAT.STONE, 1, 0); return b; } });
  registerArt({ id: 'check.seedblind', size: { w: 4, h: 4 }, bake: () => { const b = new PixelBuf(4, 4); b.set(1, 1, 0x302010, MAT.STONE, 1, 0); return b; } });
  const [cu] = audit(['check.stateful']), [, cb] = audit(['check.seedblind']);
  if (unstable.length) fail('art-bake-every-piece', `not reproducible: ${unstable.slice(0, 5).join('; ')}`);
  else if (blind.length) fail('art-bake-every-piece', `seed 2 equals seed 1 (mark seedless: true if intended): ${blind.slice(0, 5).join('; ')}`);
  else if (!cu.length) fail('art-bake-every-piece', 'CONTROL PASSED: a stateful bake was not caught');
  else if (!cb.length) fail('art-bake-every-piece', 'CONTROL PASSED: a seed-blind bake was not caught');
  else pass('art-bake-every-piece', `${ids.length} pieces, ${nv} variants: byte-identical twice, seed 2 differs (seedless: ${ids.filter((i) => getArt(i).seedless).join(', ') || 'none'}); stateful + seed-blind controls caught (${Date.now() - t0} ms)`);
}

// ---- 2. cluster texture: toneStep patches, not per-pixel flecks ---------------------------------
{
  const N = 160;
  const smallShare = (fn) => {
    const t = new Int8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) t[y * N + x] = fn(x, y);
    const seen = new Uint8Array(N * N), q = new Int32Array(N * N);
    let small = 0, toned = 0;
    for (let s = 0; s < N * N; s++) {
      if (seen[s] || t[s] === 0) continue;
      let n = 0; q[n++] = s; seen[s] = 1;
      for (let k = 0; k < n; k++) {
        const i = q[k], x = i % N, y = (i / N) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const j = ny * N + nx; if (!seen[j] && t[j] === t[s]) { seen[j] = 1; q[n++] = j; }
        }
      }
      toned += n; if (n < 3) small += n;
    }
    return small / Math.max(1, toned);
  };
  const ok = smallShare((x, y) => toneStep(77, x, y, 6));
  const ctl = smallShare((x, y) => { const r = rand01(77, x, y); return r > 0.66 ? 1 : r < 0.32 ? -1 : 0; });
  if (ok > 0.02) fail('cluster-texture', `${(ok * 100).toFixed(2)}% of toned px sit in clusters < 3 px`);
  else if (ctl <= 0.02) fail('cluster-texture', 'CONTROL PASSED: per-pixel rand01 tones were not flagged');
  else pass('cluster-texture', `toneStep: ${(ok * 100).toFixed(2)}% of toned px in clusters < 3 px (limit 2%); per-pixel control ${(ctl * 100).toFixed(1)}% (caught)`);
}

// ---- 3. outline traces the outer silhouette only; cleanup removes orphans and fills holes -------
{
  const ring = () => { const b = new PixelBuf(12, 12, MAT.ACTOR); b.rect(2, 2, 8, 8, { c: 0x2a2438, h: 3 }); b.rect(5, 5, 2, 2, null); for (let y = 5; y < 7; y++) for (let x = 5; x < 7; x++) b.clear(x, y); return b; };
  const a = ring(); a.outline(0x0d0b14);
  const c = ring(); c.outline(0x0d0b14, { inner: true });
  const outerOk = a.covered(1, 5) && !a.covered(5, 5) && !a.covered(6, 6);
  if (!outerOk) fail('outline-outer-only', `outer ${a.covered(1, 5)}, hole outlined ${a.covered(5, 5)}`);
  else if (!c.covered(5, 5)) fail('outline-outer-only', 'CONTROL PASSED: inner:true did not outline the hole');
  else pass('outline-outer-only', 'silhouette outlined, 2x2 inner hole left open; inner:true control fills it');

  const d = new PixelBuf(10, 10, MAT.STONE); d.rect(1, 1, 5, 5, { c: 0x47434d, h: 2 }); d.clear(3, 3); d.set(8, 8, 0x47434d, MAT.STONE, 2, 0);
  const before = d.covered(8, 8) && !d.covered(3, 3);
  const r = d.cleanup();
  const e = new PixelBuf(6, 6, MAT.STONE); e.rect(0, 0, 6, 6, { c: 0x47434d }); e.set(2, 2, 0x645e68, MAT.STONE, 0, 0);
  const rs = e.cleanup({ minCluster: 3 });
  if (!before) fail('cleanup', 'fixture broken');
  else if (d.covered(8, 8) || !d.covered(3, 3) || r.orphans !== 1 || r.holes !== 1) fail('cleanup', JSON.stringify(r));
  else if (rs.specks !== 1 || e.colorAt(2, 2) !== 0x47434d) fail('cleanup', `speck not merged: ${JSON.stringify(rs)}`);
  else pass('cleanup', 'orphan cleared, 1 px hole filled, 1 px tone speck merged into its neighbours (fixture had all three)');
}

// ---- 4. distance fields for material painters ---------------------------------------------------
{
  const W = 96, H = 30, m = new Uint8Array(W * H);
  const box = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) m[y * W + x] = 1; };
  box(0, 20, 96, 10); box(0, 0, 44, 4);              // floor, and a roof over its left part
  const s = surfaceOf(m, W, H);
  const i = (x, y) => y * W + x;
  const errs = [];
  if (s.up[i(30, 20)] !== 1 || s.up[i(30, 24)] !== 5) errs.push(`up ${s.up[i(30, 20)]},${s.up[i(30, 24)]}`);
  if (s.dn[i(30, 29)] !== 1) errs.push(`dn ${s.dn[i(30, 29)]}`);
  if (Math.abs(s.dist[i(20, 24)] - 5) > 0.6) errs.push(`dist ${s.dist[i(20, 24)]}`);
  if (Math.abs(s.distOut[i(20, 15)] - 5) > 0.6) errs.push(`distOut ${s.distOut[i(20, 15)]}`);
  const skyOpen = s.sky(90, 20), skyRoof = s.sky(20, 20);
  if (!(skyOpen > 0.7 && skyRoof < skyOpen - 0.3)) errs.push(`sky open ${skyOpen} roofed ${skyRoof}`);
  if (!s.roofed(20, 20) || s.roofed(90, 20)) errs.push('roofed');
  if (s.tops.length !== 96 + 44) errs.push(`tops ${s.tops.length}`);
  if (errs.length) fail('surface-fields', errs.join('; '));
  else pass('surface-fields', `up/dn runs, dist ${s.dist[i(20, 24)].toFixed(2)} (want 5), distOut ${s.distOut[i(20, 15)].toFixed(2)}, sky open ${skyOpen.toFixed(2)} vs roofed ${skyRoof.toFixed(2)}, ${s.tops.length} top px`);
}

// ---- 5. preview key light sits in front of the viewer --------------------------------------------
{
  const b = new PixelBuf(3, 1, MAT.STONE); b.set(0, 0, 0x8a7148, MAT.STONE, 1, 0, 0, 0); b.set(1, 0, 0x8a7148, MAT.STONE, 1, 0, -0.6, -0.6); b.set(2, 0, 0x8a7148, MAT.STONE, 1, 0, 0.6, 0.6);
  const p = renderPreview(b, 'lit');
  const flatOk = p[0] === 0x8a && p[1] === 0x71 && p[2] === 0x48;
  const sided = p[4] > p[8];                             // upper-left facing brighter than lower-right
  const behind = litAmount(0, 0, 0, [-0.45, -0.55, -0.7]);
  if (!flatOk) fail('preview-key-front', `camera-facing px lit ${p[0]},${p[1]},${p[2]} != albedo 138,113,72`);
  else if (!sided) fail('preview-key-front', 'upper-left normal not brighter than lower-right');
  else if (Math.abs(behind - 1) < 0.05) fail('preview-key-front', 'CONTROL PASSED: a key behind the art also shows albedo');
  else pass('preview-key-front', `camera-facing px shows exactly its albedo; key from behind gives ${behind.toFixed(2)} (control caught)`);
}

// ---- 6. material painters: palette discipline, <= 3 ramps, coverage ------------------------------
{
  const errs = [], notes = [];
  for (const id of ['mat.masonry', 'mat.earth', 'mat.wood', 'mat.backwall', 'mat.tiles']) {
    const def = getArt(id);
    for (const v of def.variants) {
      const b = bakeArt(id, v, 3), pal = new Set(paletteFor(v.set ?? 'hub'));
      const ramps = new Set(); let off = 0, n = 0, step5 = 0;
      for (let k = 0; k < b.w * b.h; k++) {
        if (!b.color[k * 4 + 3]) continue;
        n++;
        const c = (b.color[k * 4] << 16) | (b.color[k * 4 + 1] << 8) | b.color[k * 4 + 2];
        if (!pal.has(c)) off++;
        const r = rampIndexOf(c); if (r) { ramps.add(r[0]); if (r[1] >= 4) step5++; }
      }
      if (off) errs.push(`${id} ${v.set}: ${off} px off the ${v.set} palette`);
      if (ramps.size > 3) errs.push(`${id} ${v.set}: ${ramps.size} ramps (${[...ramps].join(',')})`);
      if (step5) errs.push(`${id} ${v.set}: ${step5} px on ramp step 5 (play layer stops at 4)`);
      if (n < 1000) errs.push(`${id} ${v.set}: only ${n} px painted`);
      notes.push(`${id.slice(4)}/${v.set} ${ramps.size}r`);
    }
  }
  // control: a painter that paints raw hex must be caught by the same scan
  registerMaterialPainter(MAT.MARBLE, (ctx) => { for (let y = ctx.y0; y < ctx.y1; y++) for (let x = ctx.x0; x < ctx.x1; x++) if (ctx.own(x, y)) ctx.buf.set(x, y, 0x123456, ctx.mat, 2, 0); }, { theme: 'check' });
  const cb = new PixelBuf(8, 8, MAT.MARBLE), cm = new Uint8Array(64).fill(MAT.MARBLE);
  paintSurface(cb, surfaceOf(cm, 8, 8), { theme: 'check', set: 'hub' });
  const ctlOff = !paletteFor('hub').includes(cb.colorAt(3, 3));
  if (errs.length) fail('material-palette', errs.slice(0, 6).join('; '));
  else if (!ctlOff) fail('material-palette', 'CONTROL PASSED: a raw-hex painter was not caught');
  else pass('material-palette', `every material px on its realm palette, <= 3 ramps, none on step 5 (${notes.join(', ')}); raw-hex control caught`);
}

process.exit(failed ? 1 : 0);
