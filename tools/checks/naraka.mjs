// NARAKA checks (The Burning and the Freezing rooms and their art). Owner: NARAKA environment (R5).
//   node tools/checks/naraka.mjs            Node checks + rendered-frame checks (one headless swiftshader session)
//   node tools/checks/naraka.mjs --node     Node checks only
// Every check that stands for something seen carries a negative control that must FAIL (HARNESS practice).
//
//   naraka-rooms-valid      format v1 + reachability per room, doors paired inside NARAKA_SET, enemy ids are realm II's
//   naraka-run-meta         RUN_META rows match the defs (kind, half, door ids) and the run registry takes them; how many
//                           naraka days would draw a preta stand-in over 50 seeds (guarded: the run module is another
//                           builder's and may be mid-change)
//   naraka-bake-determinism same seed -> same bytes on every plane; another seed differs
//   naraka-planes           the hook replaces bake.js's placeholder planes: 7 planes in order, sized for the parallax
//   naraka-palette          every painted colour is a naraka palette entry; no #000000; no colour within 35 deg of the
//                           soul-cyan hue at chroma > 0.06 (LOCK 3.2: the ice is violet-blue, never cyan)
//   naraka-light-budget     static + runtime lights in any 640 px window leave room for the hero, enemies, fx
//   naraka-frame            at the mood cameras: foreground frame 8-15 % (LOCK 5.3), far planes >= 18 %, back <= 40 %
//   naraka-runtime          runtime replays identically, stays finite, moves
//   naraka-dom-free         src/game/art/naraka + src/game/rooms/naraka: no DOM, clock or Math.random
//   naraka-reserved (frame) rendered final frames with the hero masked: 0 px in the soul-cyan band, 0 px #ffffff
//   naraka-findable (frame) along the play band, the backdrop and the floor lip under where the hero stands are >= 2
//                           value steps (32 luma) above the hero's cloak (hero_ink 1); the control renders the same
//                           frames with every light off and the far planes dropped (the R3 flat-dark failure) and must fail
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom, validateWorld } from '../../src/engine/world/validate.js';
import { paletteFor, PALETTE_SETS } from '../../src/engine/art/palette.js';
import { MAT } from '../../src/engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../src/engine/render/layers.js';
import { MAX_LIGHTS, MAX_SHADOW_ROWS } from '../../src/engine/render/lights.js';
import { oklab } from '../../src/engine/core/math.js';
import { NARAKA_ROOMS, NARAKA_SET, RUN_META, MOOD_CAMS } from '../../src/game/rooms/naraka/index.js';
import { buildRoom, composite, recorder } from '../../src/game/art/naraka/dev/compose.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NODE_ONLY = process.argv.includes('--node');
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const fnv = (bytes, h = 2166136261) => { for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
const hashLayers = (baked) => baked.layers.reduce((h, L) => fnv(L.buf.data, fnv(L.buf.color, h ^ L.layer)), 2166136261);
const BUILT = Object.fromEntries(NARAKA_SET.map((id) => [id, buildRoom(NARAKA_ROOMS[id], 7)]));
const ENEMIES = ['ox_skull_warden', 'linewright', 'lotus_penitent'];

// ---- 1. rooms valid -----------------------------------------------------------------------------------
{
  const parsed = Object.fromEntries(NARAKA_SET.map((id) => [id, parseRoom(NARAKA_ROOMS[id])]));
  const errs = [];
  for (const id of NARAKA_SET) { errs.push(...parsed[id].errors.map((e) => `${id}: ${e}`)); errs.push(...validateRoom(parsed[id]).errors.map((e) => `${id}: ${e}`)); }
  errs.push(...validateWorld(parsed).errors);
  for (const id of NARAKA_SET) for (const e of parsed[id].enemies) if (!ENEMIES.includes(e.enemy)) errs.push(`${id}: enemy '${e.enemy}' is not a realm II enemy`);
  for (const id of NARAKA_SET) if (NARAKA_ROOMS[id].half === 'hot' && parsed[id].enemies.some((e) => e.enemy === 'lotus_penitent')) errs.push(`${id}: a lotus penitent in the hot half (DESIGN_LOCK: cold half only)`);
  const seen = new Set(NARAKA_SET.flatMap((id) => parsed[id].enemies.map((e) => e.enemy)));
  for (const n of ENEMIES) if (!seen.has(n) && NARAKA_SET.some((id) => NARAKA_ROOMS[id].half === 'cold')) errs.push(`no ${n} spawn marker in the set`);
  // control: the first room with every floor tile between columns 8 and the far end removed (no way to the far door)
  const f = NARAKA_ROOMS[NARAKA_SET[0]];
  const broken = { ...f, id: 'broken', tiles: f.tiles.map((r) => r.slice(0, 8) + '.'.repeat(r.length - 8)) };
  const ctl = validateRoom(parseRoom(broken)).errors;
  const dangling = { ...parsed, [NARAKA_SET[0]]: parseRoom({ ...f, markers: f.markers.map((m) => (m.type === 'door' ? { ...m, to: { room: 'nowhere', door: 'x' } } : m)) }) };
  const ctl2 = validateWorld(dangling).errors;
  if (errs.length) fail('naraka-rooms-valid', errs.join('; '));
  else if (!ctl.length) fail('naraka-rooms-valid', 'CONTROL PASSED: a room with its floor removed was accepted');
  else if (!ctl2.length) fail('naraka-rooms-valid', 'CONTROL PASSED: a door to a missing room was accepted');
  else pass('naraka-rooms-valid', `${NARAKA_SET.map((id) => `${id} ${parsed[id].w}x${parsed[id].h}`).join(', ')}: valid, doors reachable and paired, realm II enemies only; floorless and dangling-door controls rejected`);
}

// ---- 2. run metadata -----------------------------------------------------------------------------------
{
  const errs = [], notes = [];
  const rows = RUN_META?.templates ?? [];
  if (RUN_META?.realm !== 'naraka') errs.push('RUN_META.realm is not naraka');
  for (const row of rows) {
    const def = NARAKA_ROOMS[row.id];
    if (!def) { errs.push(`row '${row.id}' has no room`); continue; }
    if (row.half !== def.half) errs.push(`${row.id}: half ${row.half} vs def ${def.half}`);
    if (row.kind !== def.kind) errs.push(`${row.id}: kind ${row.kind} vs def ${def.kind}`);
    const doors = def.markers.filter((m) => m.type === 'door').map((m) => m.id);
    for (const dId of [row.entry, ...(row.exits ?? [])]) if (dId && !doors.includes(dId)) errs.push(`${row.id}: door '${dId}' not in the room`);
  }
  for (const id of Object.keys(NARAKA_ROOMS)) if (!rows.some((r) => r.id === id)) errs.push(`room '${id}' has no RUN_META row`);
  let ctlCaught = false;
  try {
    const T = await import('../../src/game/run/templates.js');
    const reg = T.buildRegistry([{ realm: 'naraka', rooms: NARAKA_ROOMS, meta: RUN_META }]);
    if (reg.problems.length) errs.push(...reg.problems);
    const got = reg.realms.naraka.map((t) => `${t.id}:${t.role}/${t.half}`);
    notes.push(`registry: ${got.join(' ')}`);
    // control: a row naming a kind the run does not know must be reported
    const bad = T.buildRegistry([{ realm: 'naraka', rooms: NARAKA_ROOMS, meta: { realm: 'naraka', templates: [...rows, { id: 'ghost', kind: 'combat' }] } }]);
    ctlCaught = bad.problems.length > 0;
    try {
      const I = await import('../../src/game/run/itinerary.js');
      const { PRETA_ROOMS } = await import('../../src/game/rooms/preta/index.js');
      const reg2 = T.registryFromRooms({ ...PRETA_ROOMS, ...NARAKA_ROOMS }, { naraka: RUN_META });
      let stand = 0, total = 0;
      for (let s = 1; s <= 50; s++) { const it = I.buildItinerary(s * 7919, reg2); for (let d = 17; d <= 32; d++) for (const o of it.days[d]?.options ?? []) { total++; if (o.realm !== 'naraka') stand++; } }
      notes.push(`days 17-32 over 50 seeds: ${stand} of ${total} options are preta stand-ins (boss, shrine, mask hall and antechamber have no naraka room yet)`);
    } catch (e) { notes.push(`itinerary not measured (${String(e.message).slice(0, 60)})`); }
  } catch (e) { notes.push(`run registry not loaded (${String(e.message).slice(0, 60)}): metadata checked against the defs only`); ctlCaught = true; }
  if (errs.length) fail('naraka-run-meta', errs.join('; '));
  else if (!ctlCaught) fail('naraka-run-meta', 'CONTROL PASSED: a metadata row for a missing room was not reported');
  else pass('naraka-run-meta', `${rows.length} templates; ${notes.join('; ')}; ghost-row control reported`);
}

// ---- 3. bake determinism ----------------------------------------------------------------------------------
{
  const bad = [];
  let differs = 0;
  for (const id of NARAKA_SET) {
    const a = hashLayers(BUILT[id].baked), b = hashLayers(buildRoom(NARAKA_ROOMS[id], 7).baked), c = hashLayers(buildRoom(NARAKA_ROOMS[id], 8).baked);
    if (a !== b) bad.push(`${id}: two bakes of seed 7 differ`);
    if (a !== c) differs++;
  }
  if (bad.length) fail('naraka-bake-determinism', bad.join('; '));
  else if (differs !== NARAKA_SET.length) fail('naraka-bake-determinism', `CONTROL PASSED: seed 8 baked the same bytes as seed 7 in ${NARAKA_SET.length - differs} room(s)`);
  else pass('naraka-bake-determinism', `${NARAKA_SET.length} rooms: identical bytes for seed 7 twice; seed 8 control differs in every room`);
}

// ---- 4. planes -------------------------------------------------------------------------------------------
{
  const bad = [], want = [LAYER.FAR0, LAYER.FAR1, LAYER.FAR2, LAYER.BACK, LAYER.PLAY, LAYER.FRONT, LAYER.FG];
  for (const id of NARAKA_SET) {
    const { room, baked } = BUILT[id];
    const got = baked.layers.map((L) => L.layer);
    if (got.join() !== want.join()) bad.push(`${id}: planes ${got.join()} (want ${want.join()})`);
    for (const L of baked.layers) {
      const k = room.env.parallax[L.layer], w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
      if (L.buf.w !== w || L.buf.h !== h) bad.push(`${id}: layer ${L.layer} is ${L.buf.w}x${L.buf.h}, parallax needs ${w}x${h}`);
      if (L.layer !== LAYER.FRONT && L.buf.isEmpty(0, 0, L.buf.w, L.buf.h)) bad.push(`${id}: layer ${L.layer} is empty`);
    }
  }
  const raw = buildRoom({ ...NARAKA_ROOMS[NARAKA_SET[0]], hooks: undefined }, 7).baked.layers.map((L) => L.layer);
  if (bad.length) fail('naraka-planes', bad.join('; '));
  else if (raw.join() === want.join()) fail('naraka-planes', 'CONTROL PASSED: the un-hooked bake already has all seven planes');
  else pass('naraka-planes', `7 planes per room in order, each sized for its parallax and painted; un-hooked control has only ${raw.join()}`);
}

// ---- 5. palette -----------------------------------------------------------------------------------------
const hueOf = (v) => { const L = oklab((v >> 16) & 255, (v >> 8) & 255, v & 255); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
const CY_H = hueOf(0x7ff6ff)[0];
const dHue = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const inCyanBand = (v) => { const [h, c] = hueOf(v); return c > 0.06 && dHue(h, CY_H) < 35; };
{
  const allowed = new Set(paletteFor('naraka')), bad = [];
  const scan = (baked) => {
    const off = new Map(); let black = 0, cy = 0; const seen = new Set();
    for (const L of baked.layers) { const c = L.buf.color; for (let i = 0; i < c.length; i += 4) { if (!c[i + 3]) continue; const v = (c[i] << 16) | (c[i + 1] << 8) | c[i + 2]; seen.add(v); if (!allowed.has(v)) off.set(v, (off.get(v) ?? 0) + 1); if (v === 0) black++; } }
    for (const v of seen) if (inCyanBand(v)) cy++;
    return { off, black, cy, n: seen.size };
  };
  let used = 0;
  for (const id of NARAKA_SET) {
    const r = scan(BUILT[id].baked); used = Math.max(used, r.n);
    if (r.off.size) bad.push(`${id}: ${r.off.size} off-palette colours (${[...r.off.keys()].slice(0, 4).map((v) => '#' + v.toString(16).padStart(6, '0')).join(' ')})`);
    if (r.black) bad.push(`${id}: ${r.black} pure-black pixels (D10)`);
    if (r.cy) bad.push(`${id}: ${r.cy} colour(s) inside the soul-cyan hue band (LOCK 3.2)`);
  }
  const ctl = buildRoom(NARAKA_ROOMS[NARAKA_SET[0]], 7).baked, pb = ctl.layers[4].buf;
  pb.set(5, 5, 0x123456, MAT.STONE, 1, 0); pb.set(6, 5, 0x000000, MAT.STONE, 1, 0); pb.set(7, 5, PALETTE_SETS.hero.soul_cyan[2], MAT.STONE, 1, 0);
  const cr = scan(ctl);
  if (bad.length) fail('naraka-palette', bad.join('; '));
  else if (!cr.off.has(0x123456) || !cr.black || !cr.cy) fail('naraka-palette', 'CONTROL PASSED: planted off-palette / black / cyan pixels were not all caught');
  else pass('naraka-palette', `every painted pixel of ${NARAKA_SET.length} rooms is one of the ${allowed.size} naraka palette colours (at most ${used} used in a room); no #000000, nothing in the soul-cyan band; planted controls caught`);
}

// ---- 6. light budget ---------------------------------------------------------------------------------------
{
  const RESERVE = 7;   // heart-light + its floor pool, three enemy lights, two fx (hit sparks, telegraphs)
  const bad = [];
  let worst = 0, worstAt = '', worstShadow = 0, naive = 0;
  for (const id of NARAKA_SET) {
    const { room, baked, rt } = BUILT[id];
    for (let cy = 0; cy <= Math.max(0, room.pxH - VIEW_H); cy += 48) for (let cx = 0; cx <= room.pxW - VIEW_W; cx += 32) {
      const rec = recorder(); rt.draw(rec, 0, { x: cx, y: cy }, null);
      const inView = (l) => l.x + l.radius > cx && l.x - l.radius < cx + VIEW_W && l.y + l.radius > cy && l.y - l.radius < cy + VIEW_H;
      const st = baked.lights.filter(inView), dy = rec.lights.filter(inView), n = st.length + dy.length, sh = [...st, ...dy].filter((l) => l.castsShadow).length;
      if (n > worst) { worst = n; worstAt = `${id} cam ${cx},${cy}`; }
      worstShadow = Math.max(worstShadow, sh);
      if (n + RESERVE > MAX_LIGHTS) bad.push(`${id} cam ${cx},${cy}: ${n} lights + ${RESERVE} reserved > ${MAX_LIGHTS}`);
      if (sh > MAX_SHADOW_ROWS - 2) bad.push(`${id} cam ${cx},${cy}: ${sh} shadow casters`);
      // control: one light per 32 px of slag surface (no aggregation) plus the rest
      const slagPx = (baked.naraka?.sparks ?? []).reduce((s, r) => s + Math.max(0, Math.min(r.x1, cx + VIEW_W) - Math.max(r.x0, cx)), 0);
      naive = Math.max(naive, n + Math.ceil(slagPx / 32));
    }
  }
  if (bad.length) fail('naraka-light-budget', bad.slice(0, 4).join('; '));
  else if (naive + RESERVE <= MAX_LIGHTS) fail('naraka-light-budget', `CONTROL PASSED: one light per 32 px of slag (${naive}) would also fit, so aggregation is not being tested`);
  else pass('naraka-light-budget', `worst window ${worst} lights (${worstAt}) + ${RESERVE} reserved <= ${MAX_LIGHTS}; at most ${worstShadow} shadow casters; un-aggregated slag control would need ${naive}`);
}

// ---- 7. frame shares at the mood cameras ------------------------------------------------------------------------
{
  const bad = [], notes = [];
  for (const id of NARAKA_SET) for (const [cx, cy] of MOOD_CAMS[id] ?? [[0, 8]]) {
    const s = composite(BUILT[id], cx, cy, 'albedo').layerShare;
    const fg = s[LAYER.FG], farShare = s[0] + s[1] + s[2], back = s[LAYER.BACK];
    notes.push(`${id}@${cx},${cy}: fg ${(fg * 100).toFixed(1)}% far ${(farShare * 100).toFixed(0)}% back ${(back * 100).toFixed(0)}%`);
    if (fg < 0.08 || fg > 0.15) bad.push(`${id} cam ${cx},${cy}: foreground frame ${(fg * 100).toFixed(1)}% (LOCK 5.3: 8-15%)`);
    if (farShare < 0.18) bad.push(`${id} cam ${cx},${cy}: far planes only ${(farShare * 100).toFixed(0)}% (want >= 18%)`);
    if (back > 0.4) bad.push(`${id} cam ${cx},${cy}: back plane ${(back * 100).toFixed(0)}% (a wall)`);
  }
  const ctl = buildRoom(NARAKA_ROOMS[NARAKA_SET[0]], 7), bb = ctl.baked.layers.find((L) => L.layer === LAYER.BACK).buf, fb = ctl.baked.layers.find((L) => L.layer === LAYER.FG).buf;
  for (let y = 0; y < bb.h; y++) for (let x = 0; x < bb.w; x++) bb.set(x, y, 0x2a2625, MAT.BACKWALL, 1, 0);
  fb.reset();
  const cs = composite(ctl, 0, 8, 'albedo').layerShare;
  if (bad.length) fail('naraka-frame', bad.join('; '));
  else if (cs[LAYER.BACK] <= 0.4 || cs[LAYER.FG] >= 0.08) fail('naraka-frame', 'CONTROL PASSED: a bricked back plane / empty foreground stayed inside the thresholds');
  else pass('naraka-frame', `${notes.join('; ')}; bricked-wall and no-foreground controls fail`);
}

// ---- 8. runtime ----------------------------------------------------------------------------------------------
{
  const run = (id, ticks) => { const b = buildRoom(NARAKA_ROOMS[id], 7); for (let t = 0; t < ticks; t++) b.rt.update(1 / 60, t, null); const p = b.rt.parts, v = b.rt.verlet; let h = 2166136261; for (let i = 0; i < p.count; i++) { h = Math.imul(h ^ Math.round(p.x[i] * 64), 16777619); h = Math.imul(h ^ Math.round(p.y[i] * 64), 16777619); } for (let i = 0; i < v.points; i++) { h = Math.imul(h ^ Math.round(v.x[i] * 64), 16777619); } return { h: h >>> 0, v, n: p.count }; };
  const bad = []; let moved = 0;
  for (const id of NARAKA_SET) {
    const a = run(id, 240), b = run(id, 240), c = run(id, 241);
    if (a.h !== b.h) bad.push(`${id}: two 240-tick runs differ`);
    if (!a.v.finite()) bad.push(`${id}: verlet went non-finite`);
    if (!a.n) bad.push(`${id}: no particle alive after 240 ticks (embers / frost / steam)`);
    if (a.h !== c.h) moved++;
  }
  if (bad.length) fail('naraka-runtime', bad.join('; '));
  else if (!moved) fail('naraka-runtime', 'CONTROL PASSED: one more tick changed nothing (the replay test is vacuous)');
  else pass('naraka-runtime', `${NARAKA_SET.length} rooms: 240 ticks replay bit-identically, particles alive; one more tick moves ${moved} room(s) (control)`);
}

// ---- 9. DOM-free -----------------------------------------------------------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = ['src/game/art/naraka', 'src/game/rooms/naraka'].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  if (bad.length) fail('naraka-dom-free', bad.join('; '));
  else if (!FORBIDDEN.test(strip('const r = Math.random();'))) fail('naraka-dom-free', 'CONTROL PASSED: Math.random not flagged');
  else pass('naraka-dom-free', `${files.length} files: no DOM, clock or Math.random; planted control caught`);
}

// ---- 10. rendered frames ------------------------------------------------------------------------------------------
if (!NODE_ONLY) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const { decodePng } = await import('../png.mjs');
  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const CLOAK = PALETTE_SETS.hero.hero_ink[1], CLOAK_L = luma((CLOAK >> 16) & 255, (CLOAK >> 8) & 255, CLOAK & 255);
  const STEP = 32;   // two value steps: the iron ramp's steps are 16-23 luma apart
  const server = await startServer({ quiet: true });
  const frames = [];
  try {
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      const grab = async (q) => {
        await page.goto(`${server.url}src/game/art/naraka/dev/naraka-test.html?paused=1&seed=7&${q}`);
        await page.waitFor('window.__game && window.__game.ready', 'the naraka fixture to boot', 60000);
        await page.eval('(__game.step(30), true)');
        const info = await page.eval('__game.info()');
        const url = await page.eval('__game.capture("final")');
        return { info, img: decodePng(Buffer.from(String(url).split(',')[1], 'base64')) };
      };
      for (const id of NARAKA_SET) for (const [cx, cy, hx, hy] of MOOD_CAMS[id] ?? [[0, 8]]) {
        const hero = hx !== undefined ? `&hero=${hx},${hy}` : '';
        const withHero = await grab(`room=${id}&camx=${cx}&camy=${cy}${hero}`);
        const bare = await grab(`room=${id}&camx=${cx}&camy=${cy}&hero=0`);
        const dark = await grab(`room=${id}&camx=${cx}&camy=${cy}&hero=0&nolights=1&ambientk=0.35&gain=0.45,0.45,0.45`);
        frames.push({ id, cx, cy, withHero, bare, dark });
      }
    });
  } finally { await server.close?.(); }

  // reserved hues
  {
    const count = (img, masks) => {
      let cyan = 0, white = 0, at = ''; const cache = new Map();
      for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
        if (masks.some(([mx, my, mw, mh]) => x >= mx && x < mx + mw && y >= my && y < my + mh)) continue;
        const o = (y * img.w + x) * 4, v = (img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2];
        if (v === 0xffffff) { white++; if (!at) at = `#ffffff at ${x},${y}`; continue; }
        let q = cache.get(v); if (q === undefined) { q = inCyanBand(v); cache.set(v, q); }
        if (q) { cyan++; if (!at) at = `#${v.toString(16).padStart(6, '0')} at ${x},${y}`; }
      }
      return { cyan, white, at };
    };
    const bad = [], notes = []; let ctlHero = 0, ctlWhite = 0;
    for (const f of frames) {
      const { info, img } = f.withHero, sx = info.hero.x - info.cam.x, sy = info.hero.y - info.cam.y;
      const masks = [[sx - 44, sy - 60, 100, 84], [sx - 44, sy, 100, 80]];
      const r = count(img, masks);
      notes.push(`${f.id}@${f.cx}: ${r.cyan}/${r.white}`);
      if (r.cyan || r.white) bad.push(`${f.id} cam ${f.cx}: ${r.cyan} soul-cyan-band px, ${r.white} #ffffff px outside the hero (first ${r.at})`);
      if (count(img, []).cyan > 0) ctlHero++;
      const planted = { w: img.w, h: img.h, rgba: Uint8Array.from(img.rgba) }; planted.rgba.set([255, 255, 255, 255], (6 * img.w + 320) * 4);
      if (count(planted, masks).white > 0) ctlWhite++;
    }
    if (ctlHero !== frames.length) fail('naraka-reserved', `CONTROL PASSED: with the hero unmasked only ${ctlHero} of ${frames.length} frames counted its cyan`);
    else if (ctlWhite !== frames.length) fail('naraka-reserved', 'CONTROL PASSED: a planted #ffffff went uncounted');
    else if (bad.length) fail('naraka-reserved', bad.join('; '));
    else pass('naraka-reserved', `cyan / white px outside the hero: ${notes.join(', ')}; unmasked-hero and planted-white controls trip`);
  }

  // findability along the play band
  {
    const measure = (img, room, cx, cy) => {
      const V = validateRoom(room), RW = room.w + 2;
      const reach = (tx, fty) => V.reached[(fty - 1) * RW + tx + 1] === 1;   // a body standing on floor row fty can be reached
      // every 32 px column of the view: the floor tops under it (solid or one-way with two free tiles above) in view
      const L = (x, y) => { const o = (y * img.w + x) * 4; return luma(img.rgba[o], img.rgba[o + 1], img.rgba[o + 2]); };
      const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
      const spots = [];
      for (let sx = 16; sx < 640; sx += 32) {
        const tx = Math.floor((sx + cx) / 16);
        for (let ty = 2; ty < room.h; ty++) {
          const k = room.map.kindAt(tx, ty);
          if ((k === 1 || k === 2) && room.map.kindAt(tx, ty - 1) !== 1 && room.map.kindAt(tx, ty - 2) !== 1 && room.map.kindAt(tx, ty - 1) !== 3 && reach(tx, ty)) {
            const fy = ty * 16 - cy;
            if (fy < 40 || fy > 356) continue;
            const back = [], lip = [];
            for (let y = fy - 30; y < fy - 2; y++) for (let x = sx - 5; x <= sx + 5; x++) back.push(L(x, y));
            // the lip is the floor's top 1-2 px (LOCK 5.1): the brighter of its two rows
            const r0 = [], r1 = [];
            for (let x = sx - 5; x <= sx + 5; x++) { r0.push(L(x, fy)); if (fy + 1 < 360) r1.push(L(x, fy + 1)); }
            spots.push({ sx, fy, back: med(back), lip: Math.max(med(r0), r1.length ? med(r1) : 0) });
          }
        }
      }
      return spots;
    };
    const bad = [], notes = []; let ctlOk = 0;
    for (const f of frames) {
      const room = BUILT[f.id].room;
      const s = measure(f.bare.img, room, f.cx, f.cy), sd = measure(f.dark.img, room, f.cx, f.cy);
      if (!s.length) { notes.push(`${f.id}@${f.cx},${f.cy}: no reachable floor in view`); ctlOk++; continue; }
      // a spot passes when what is BEHIND the body or what is UNDER the feet is two steps over the cloak (LOCK 6.4:
      // "behind or under it"), and every spot's lip is at least one step over it (never an ink cloak on an ink floor)
      const okBack = s.filter((p) => p.back >= CLOAK_L + STEP || p.lip >= CLOAK_L + STEP).length, okLip = s.filter((p) => p.lip >= CLOAK_L + STEP / 2).length;
      const shareB = okBack / Math.max(1, s.length), shareL = okLip / Math.max(1, s.length);
      notes.push(`${f.id}@${f.cx},${f.cy}: backdrop ${okBack}/${s.length}, lip ${okLip}/${s.length}`);
      if (process.argv.includes('--spots')) console.log(f.id, f.cx, s.map((p) => `${p.sx},${p.fy}:${p.back.toFixed(0)}/${p.lip.toFixed(0)}`).join(' '));
      if (shareB < 0.75) bad.push(`${f.id} cam ${f.cx},${f.cy}: neither backdrop nor floor is 2 steps over the cloak at ${s.length - okBack} of ${s.length} floor spots (${s.filter((p) => p.back < CLOAK_L + STEP && p.lip < CLOAK_L + STEP).slice(0, 5).map((p) => `x${p.sx},y${p.fy}:${p.back.toFixed(0)}/${p.lip.toFixed(0)}`).join(' ')})`);
      if (shareL < 0.6) bad.push(`${f.id} cam ${f.cx},${f.cy}: the floor lip is < 1 step over the cloak at ${s.length - okLip} of ${s.length} spots`);
      const dB = sd.filter((p) => p.back >= CLOAK_L + STEP || p.lip >= CLOAK_L + STEP).length / Math.max(1, sd.length);
      if (dB < 0.75) ctlOk++;
    }
    if (ctlOk !== frames.length) fail('naraka-findable', `CONTROL PASSED: ${frames.length - ctlOk} of ${frames.length} dimmed frames still measured findable`);
    else if (bad.length) fail('naraka-findable', bad.join('; '));
    else pass('naraka-findable', `cloak luma ${CLOAK_L.toFixed(0)} (hero_ink 1), want backdrop >= ${(CLOAK_L + STEP).toFixed(0)} at 75 % of floor spots and lip >= ${(CLOAK_L + STEP / 2).toFixed(0)} at 60 %: ${notes.join('; ')}; dimmed controls fail`);
  }
}

if (failed) { console.log(`naraka: ${failed} check(s) failed`); process.exit(1); }
console.log('naraka: all checks passed');
process.exit(0);
