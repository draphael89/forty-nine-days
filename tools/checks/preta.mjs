// PRETA checks (The Hungry Lanterns rooms and their art). Node only, no browser. Owner: PRETA environment (R4).
//   node tools/checks/preta.mjs
// Every check that stands for something seen carries a negative control that must fail (HARNESS /
// game-agent-harness locked practice): a check that cannot fail proves nothing.
//
//   preta-rooms-valid     format v1 + reachability for each room, door pairing for the set
//   preta-bake-determinism same seed -> same bytes on every plane; another seed differs
//   preta-planes          the hook replaces bake.js's placeholder planes: 7 planes in order, sized for the parallax
//   preta-palette         every painted colour is a preta / hero ramp entry; no pure black; no soul-cyan in the environment
//   preta-light-budget    static + runtime lights in any 640 px window leave room for the hero and moths (32 cap, 16 shadows)
//   preta-shafts          each street grate's key reaches the boards below it; away from the grates the roof holds
//   preta-fg-frame        the near-black frame covers 8-15% of the view (LOCK 5.3)
//   preta-value-structure far planes carry the frame, the back plane is not a wall (the R3 placeholder's fault)
//   preta-runtime         verlet strings settle, stay finite and replay identically
//   preta-dom-free        src/game/art/preta has no DOM, clock or Math.random
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom, validateWorld } from '../../src/engine/world/validate.js';
import { paletteFor, PALETTE_SETS } from '../../src/engine/art/palette.js';
import { materialTable, MAT } from '../../src/engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../src/engine/render/layers.js';
import { buildOccluderMask, buildSkyMap, skyVisibility, sunDirFromAngle } from '../../src/engine/render/shading.js';
import { MAX_LIGHTS, MAX_SHADOW_ROWS } from '../../src/engine/render/lights.js';
import { PRETA_ROOMS, PRETA_SET, PRETA_ALL, RUN_META } from '../../src/game/rooms/preta/index.js';
import { buildRoom, composite, recorder } from '../../src/game/art/preta/dev/compose.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const fnv = (bytes, h = 2166136261) => { for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
const hashLayers = (baked) => baked.layers.reduce((h, L) => fnv(L.buf.data, fnv(L.buf.color, h ^ L.layer)), 2166136261);
const BUILT = Object.fromEntries(PRETA_ALL.map((id) => [id, buildRoom(PRETA_ROOMS[id], 7)]));

// ---- 1. rooms valid ---------------------------------------------------------------------------------
{
  const parsed = Object.fromEntries(PRETA_SET.map((id) => [id, parseRoom(PRETA_ROOMS[id])]));
  const errs = [];
  for (const id of PRETA_SET) { errs.push(...parsed[id].errors.map((e) => `${id}: ${e}`)); errs.push(...validateRoom(parsed[id]).errors.map((e) => `${id}: ${e}`)); }
  errs.push(...validateWorld(parsed).errors);
  // R5: every template validates on its own (reachability included) and the realm as a whole has no dangling door
  const all = Object.fromEntries(PRETA_ALL.map((id) => [id, parseRoom(PRETA_ROOMS[id])]));
  for (const id of PRETA_ALL) if (!PRETA_SET.includes(id)) { errs.push(...all[id].errors.map((e) => `${id}: ${e}`)); errs.push(...validateRoom(all[id]).errors.map((e) => `${id}: ${e}`)); }
  errs.push(...validateWorld(all).errors);
  for (const t of RUN_META.templates) {
    const r = all[t.id];
    if (!r) { errs.push(`RUN_META names '${t.id}', which is not in PRETA_ROOMS`); continue; }
    if (t.kind !== r.def.kind && !(t.kind === 'combat' && r.def.kind === 'combat')) errs.push(`RUN_META ${t.id}: kind ${t.kind} but the def says ${r.def.kind}`);
    if (!r.doors.some((dd) => dd.side === 'left' && dd.to) || !r.doors.some((dd) => dd.side === 'right' && dd.to)) errs.push(`${t.id}: a template needs a left and a right door with a target`);
  }
  for (const k of ['combat', 'vertical', 'traversal', 'rest', 'light_shrine', 'mask_hall', 'boss']) if (!RUN_META.templates.some((t) => t.kind === k)) errs.push(`RUN_META has no '${k}' template`);
  const need = ['needle_neck', 'lantern_moth', 'bone_broker'];
  const seen = new Set(PRETA_SET.flatMap((id) => parsed[id].enemies.map((e) => e.enemy)));
  for (const n of need) if (!seen.has(n)) errs.push(`no ${n} spawn marker in the set`);
  // control: Lantern Street with its boardwalk AND every platform over it removed between columns 20 and 60 (no floor:
  // the east door cannot be reached). R4-fix: the hanging plank closed the chain of one-ways across the old floor-only pit.
  const broken = { ...PRETA_ROOMS.lantern_street, id: 'broken', tiles: PRETA_ROOMS.lantern_street.tiles.map((r) => r.slice(0, 20) + '.'.repeat(40) + r.slice(60)) };
  const ctl = validateRoom(parseRoom(broken)).errors;
  // control: a dangling door target
  const dangling = { ...parsed, ash_stair: parseRoom({ ...PRETA_ROOMS.ash_stair, markers: PRETA_ROOMS.ash_stair.markers.map((m) => (m.type === 'door' && m.id === 'east' ? { ...m, to: { room: 'nowhere', door: 'x' } } : m)) }) };
  const ctl2 = validateWorld(dangling).errors;
  if (errs.length) fail('preta-rooms-valid', errs.join('; '));
  else if (!ctl.length) fail('preta-rooms-valid', 'CONTROL PASSED: Lantern Street with a 40-tile pit was accepted');
  else if (!ctl2.length) fail('preta-rooms-valid', 'CONTROL PASSED: a door to a missing room was accepted');
  else pass('preta-rooms-valid', `${PRETA_ALL.map((id) => `${id} ${parseRoom(PRETA_ROOMS[id]).w}x${parseRoom(PRETA_ROOMS[id]).h}`).join(', ')}: valid, doors reachable (the R4 loop paired), RUN_META covers combat / vertical / traversal / rest / shrine / mask hall / boss; pit and dangling-door controls rejected`);
}

// ---- 2. bake determinism ------------------------------------------------------------------------------
{
  const bad = [];
  let differs = 0;
  for (const id of PRETA_ALL) {
    const a = hashLayers(BUILT[id].baked), b = hashLayers(buildRoom(PRETA_ROOMS[id], 7).baked), c = hashLayers(buildRoom(PRETA_ROOMS[id], 8).baked);
    if (a !== b) bad.push(`${id}: two bakes of seed 7 differ`);
    if (a !== c) differs++;
  }
  if (bad.length) fail('preta-bake-determinism', bad.join('; '));
  else if (differs !== PRETA_ALL.length) fail('preta-bake-determinism', `CONTROL PASSED: seed 8 baked the same bytes as seed 7 in ${PRETA_ALL.length - differs} room(s)`);
  else pass('preta-bake-determinism', `${PRETA_ALL.length} rooms: identical bytes for seed 7 twice; seed 8 control differs in every room`);
}

// ---- 3. planes -------------------------------------------------------------------------------------------
{
  const bad = [];
  const want = [LAYER.FAR0, LAYER.FAR1, LAYER.FAR2, LAYER.BACK, LAYER.PLAY, LAYER.FRONT, LAYER.FG];
  for (const id of PRETA_ALL) {
    const { room, baked } = BUILT[id];
    const got = baked.layers.map((L) => L.layer);
    if (got.join() !== want.join()) bad.push(`${id}: planes ${got.join()} (want ${want.join()})`);
    for (const L of baked.layers) {
      const k = room.env.parallax[L.layer], w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
      if (L.buf.w !== w || L.buf.h !== h) bad.push(`${id}: layer ${L.layer} is ${L.buf.w}x${L.buf.h}, parallax needs ${w}x${h}`);
      if (L.buf.isEmpty(0, 0, L.buf.w, L.buf.h)) bad.push(`${id}: layer ${L.layer} is empty`);
    }
  }
  // control: without the hook the bake has no FAR0 / FG plane (so this check can tell the hook ran)
  const raw = buildRoom({ ...PRETA_ROOMS.lantern_street, hooks: undefined }, 7).baked.layers.map((L) => L.layer);
  if (bad.length) fail('preta-planes', bad.join('; '));
  else if (raw.join() === want.join()) fail('preta-planes', 'CONTROL PASSED: the un-hooked bake already has all seven planes');
  else pass('preta-planes', `7 planes per room in order, each sized for its parallax and painted; un-hooked control has only ${raw.join()}`);
}

// ---- 4. palette ---------------------------------------------------------------------------------------------
{
  const allowed = new Set(paletteFor('preta')), cyan = new Set(PALETTE_SETS.hero.soul_cyan), bad = [];
  const scan = (baked) => {
    const off = new Map(); let black = 0, cy = 0;
    for (const L of baked.layers) { const c = L.buf.color; for (let i = 0; i < c.length; i += 4) { if (!c[i + 3]) continue; const v = (c[i] << 16) | (c[i + 1] << 8) | c[i + 2]; if (!allowed.has(v)) off.set(v, (off.get(v) ?? 0) + 1); if (v === 0) black++; if (cyan.has(v)) cy++; } }
    return { off, black, cy };
  };
  for (const id of PRETA_ALL) {
    const r = scan(BUILT[id].baked);
    if (r.off.size) bad.push(`${id}: ${r.off.size} off-palette colours (${[...r.off.keys()].slice(0, 4).map((v) => '#' + v.toString(16).padStart(6, '0')).join(' ')})`);
    if (r.black) bad.push(`${id}: ${r.black} pure-black pixels (D10)`);
    if (r.cy) bad.push(`${id}: ${r.cy} soul-cyan pixels in the environment (LOCK 3.2)`);
  }
  // control: plant one off-palette, one black and one cyan pixel
  const ctl = buildRoom(PRETA_ROOMS.incense_garden, 7).baked, pb = ctl.layers[4].buf;
  pb.set(5, 5, 0x123456, MAT.STONE, 1, 0); pb.set(6, 5, 0x000000, MAT.STONE, 1, 0); pb.set(7, 5, PALETTE_SETS.hero.soul_cyan[2], MAT.STONE, 1, 0);
  const cr = scan(ctl);
  if (bad.length) fail('preta-palette', bad.join('; '));
  else if (!cr.off.has(0x123456) || !cr.black || !cr.cy) fail('preta-palette', 'CONTROL PASSED: planted off-palette / black / cyan pixels were not all caught');
  else pass('preta-palette', `every painted pixel of ${PRETA_ALL.length} rooms is one of the ${allowed.size} preta palette colours; no #000000, no soul-cyan; planted controls caught`);
}

// ---- 5. light budget -------------------------------------------------------------------------------------------
{
  const RESERVE = 5;   // the hero's heart-light, up to three lantern moths (moving lights), one spare for fx
  const bad = [];
  let worst = 0, worstAt = '', worstShadow = 0, naiveWorst = 0;
  for (const id of PRETA_ALL) {
    const { room, baked, rt } = BUILT[id];
    const flames = room.decor.filter((m) => m.kind === 'niche').reduce((n, m) => n + m.cols * m.rows, 0);
    for (let cy = 0; cy <= Math.max(0, room.pxH - VIEW_H); cy += 60) for (let cx = 0; cx <= room.pxW - VIEW_W; cx += 32) {
      const rec = recorder(); rt.draw(rec, 0, { x: cx, y: cy }, null);
      const inView = (l) => l.x + l.radius > cx && l.x - l.radius < cx + VIEW_W && l.y + l.radius > cy && l.y - l.radius < cy + VIEW_H;
      const st = baked.lights.filter(inView), dy = rec.lights.filter(inView), n = st.length + dy.length, sh = [...st, ...dy].filter((l) => l.castsShadow).length;
      if (n > worst) { worst = n; worstAt = `${id} cam ${cx},${cy}`; }
      worstShadow = Math.max(worstShadow, sh);
      if (n + RESERVE > MAX_LIGHTS) bad.push(`${id} cam ${cx},${cy}: ${n} lights + ${RESERVE} reserved > ${MAX_LIGHTS}`);
      if (sh > MAX_SHADOW_ROWS - 2) bad.push(`${id} cam ${cx},${cy}: ${sh} shadow casters`);
      // control: one light per lantern and per niche flame (no aggregation)
      const lanterns = rec.sprites.filter(([, x]) => x > cx - 16 && x < cx + VIEW_W + 16).length;
      const nicheInView = room.decor.filter((m) => m.kind === 'niche' && m.x + m.cols * 24 > cx && m.x < cx + VIEW_W).reduce((s, m) => s + m.cols * m.rows, 0);
      naiveWorst = Math.max(naiveWorst, lanterns + nicheInView);
    }
    void flames;
  }
  if (bad.length) fail('preta-light-budget', bad.slice(0, 4).join('; '));
  else if (naiveWorst + RESERVE <= MAX_LIGHTS) fail('preta-light-budget', `CONTROL PASSED: one light per lantern and flame (${naiveWorst}) would also fit, so aggregation is not being tested`);
  else pass('preta-light-budget', `worst window ${worst} lights (${worstAt}) + ${RESERVE} reserved <= ${MAX_LIGHTS}; at most ${worstShadow} shadow caster(s); un-aggregated control would need ${naiveWorst}`);
}

// ---- 6. shafts ---------------------------------------------------------------------------------------------------
{
  const bad = [], table = materialTable();
  let grates = 0, ctlCaught = 0;
  for (const id of PRETA_ALL) {
    const { room, baked } = BUILT[id], sun = room.env.sun;
    const [dx, dy] = sunDirFromAngle(sun.angle);
    const lit = (layers) => {
      const occ = buildOccluderMask(layers, table, LAYER.PLAY, 16384), sky = buildSkyMap(occ, dx, dy);
      return (x0, x1, y) => { let n = 0; for (let x = x0; x < x1; x++) if (skyVisibility(sky, x, y, 3) > 0) n++; return n; };
    };
    const vis = lit(baked.layers);
    // the roof holds: 60 px rows just under the roof, away from every grate's beam, stay dark
    const gr = room.decor.filter((m) => m.kind === 'grate');
    let leak = 0, tested = 0;
    for (let x = 8; x < room.pxW - 8; x += 3) { if (gr.some((m) => x > m.x - 160 && x < m.x + m.w + 40)) continue; tested++; if (vis(x, x + 1, 60)) leak++; }
    if (leak) bad.push(`${id}: the roof leaks the key at ${leak} of ${tested} sampled columns`);
    for (const m of gr) {
      grates++;
      // follow the beam down to the first floor under it
      let hit = 0, at = -1;
      for (let y = 40; y < room.pxH; y += 8) {
        const sx = m.x + (dx / dy) * y, n = vis(Math.round(sx), Math.round(sx + m.w), y);
        if (n >= m.w * 0.25) { hit = n; at = y; }
      }
      const gy = room.map.groundBelow(m.x + (dx / dy) * 200 + m.w / 2, 200, 400, true);
      if (at < 0 || (gy >= 0 && at < gy - 24)) bad.push(`${id}: grate at x ${m.x} lights nothing near the floor (deepest lit row ${at}, floor ${gy})`);
      void hit;
      // control: weld the grate shut (full-height occluding bars every 3 px)
      const shut = buildRoom(PRETA_ROOMS[id], 7).baked, pb = shut.layers.find((L) => L.layer === LAYER.PLAY).buf;
      for (let x = Math.round(m.x); x < m.x + m.w; x++) for (let y = 0; y < 13; y++) pb.set(x, y, 0x1b1513, MAT.STONE, 1, 0);
      const v2 = lit(shut.layers); let any = 0;
      for (let y = 40; y < room.pxH; y += 8) { const sx = m.x + (dx / dy) * y; any += v2(Math.round(sx), Math.round(sx + m.w), y); }
      if (!any) ctlCaught++;
    }
  }
  if (bad.length) fail('preta-shafts', bad.join('; '));
  else if (ctlCaught !== grates) fail('preta-shafts', `CONTROL PASSED: ${grates - ctlCaught} welded-shut grate(s) still lit the room`);
  else pass('preta-shafts', `${grates} grates: the key reaches the boards under each and nowhere else under the roof; welded-shut controls go dark`);
}

// ---- 7 + 8. foreground frame and value structure (CPU composite at the mood cameras) ------------------------------
{
  // camera y 8 is where the real camera rests in a 23-tile room (what players see); y 0 is the top of its travel
  const CAMS = { lantern_street: [[0, 8], [640, 8], [320, 8], [0, 0]], incense_garden: [[0, 8], [0, 0]], ash_stair: [[0, 0], [128, 120]],
    mirage_fountain_court: [[0, 8], [128, 8]], bone_market: [[0, 376], [0, 180], [0, 0]], preta_light_shrine: [[0, 8]], preta_mask_hall: [[0, 8]], mothers_larder: [[0, 8]] };
  const bad = [], notes = [];
  for (const id of PRETA_ALL) for (const [cx, cy] of CAMS[id]) {
    const c = composite(BUILT[id], cx, cy, 'albedo'), s = c.layerShare;
    const fg = s[LAYER.FG], farShare = s[0] + s[1] + s[2], back = s[LAYER.BACK];
    // the boss arena is the exception the bible makes: her belly IS the far set piece, painted on the back plane
    if (id === 'mothers_larder') { notes.push(`${id}@${cx}: fg ${(fg * 100).toFixed(1)}% belly+back ${(back * 100).toFixed(0)}%`); if (fg < 0.08 || fg > 0.15) bad.push(`${id}: foreground frame ${(fg * 100).toFixed(1)}%`); continue; }
    notes.push(`${id}@${cx}: fg ${(fg * 100).toFixed(1)}% far ${(farShare * 100).toFixed(0)}% back ${(back * 100).toFixed(0)}%`);
    if (fg < 0.08 || fg > 0.15) bad.push(`${id} cam ${cx},${cy}: foreground frame ${(fg * 100).toFixed(1)}% (LOCK 5.3: 8-15%)`);
    if (farShare < 0.18) bad.push(`${id} cam ${cx},${cy}: far planes only ${(farShare * 100).toFixed(0)}% of the frame (want >= 18%)`);
    if (back > 0.4) bad.push(`${id} cam ${cx},${cy}: back plane ${(back * 100).toFixed(0)}% of the frame (a wall; the R3 placeholder was 52-75%)`);
  }
  // control: a bricked-up back plane and an empty foreground must both fail the same thresholds
  const ctl = buildRoom(PRETA_ROOMS.lantern_street, 7), bb = ctl.baked.layers.find((L) => L.layer === LAYER.BACK).buf, fb = ctl.baked.layers.find((L) => L.layer === LAYER.FG).buf;
  for (let y = 0; y < bb.h; y++) for (let x = 0; x < bb.w; x++) bb.set(x, y, 0x2b211d, MAT.BACKWALL, 1, 0);
  fb.reset();
  const cs = composite(ctl, 0, 4, 'albedo').layerShare;
  if (bad.length) fail('preta-frame', bad.join('; '));
  else if (cs[LAYER.BACK] <= 0.4 || cs[LAYER.FG] >= 0.08) fail('preta-frame', 'CONTROL PASSED: a bricked back plane / empty foreground stayed inside the thresholds');
  else pass('preta-frame', `${notes.join('; ')}; bricked-wall and no-foreground controls fail`);
}

// ---- 9. runtime ---------------------------------------------------------------------------------------------------
{
  const run = (id, ticks, seed = 7) => { const b = buildRoom(PRETA_ROOMS[id], seed); for (let t = 0; t < ticks; t++) b.rt.update(1 / 60, t, null); const v = b.rt.verlet; let h = 2166136261; for (let i = 0; i < v.points; i++) { h = Math.imul(h ^ Math.round(v.x[i] * 64), 16777619); h = Math.imul(h ^ Math.round(v.y[i] * 64), 16777619); } return { h: h >>> 0, v, info: b.rt.info(), parts: b.rt.parts.count }; };
  const bad = [];
  let moved = 0;
  for (const id of PRETA_ALL) {
    const a = run(id, 240), b = run(id, 240), c = run(id, 241);
    if (a.h !== b.h) bad.push(`${id}: two 240-tick runs differ`);
    if (!a.v.finite()) bad.push(`${id}: verlet went non-finite`);
    if (a.v.maxStretch() > 1.25) bad.push(`${id}: a stick stretched to ${a.v.maxStretch().toFixed(2)}x`);
    if (a.h !== c.h) moved++;
    if (a.info.censers && !a.parts) bad.push(`${id}: the censer emitted no incense in 240 ticks`);
  }
  if (bad.length) fail('preta-runtime', bad.join('; '));
  else if (!moved) fail('preta-runtime', 'CONTROL PASSED: one more tick changed nothing in any room (nothing is moving, so the replay test is vacuous)');
  else pass('preta-runtime', `${PRETA_ALL.length} rooms: 240 ticks replay bit-identically, sticks stay under 1.25x, censers smoke; one more tick moves ${moved} room(s) (control)`);
}

// ---- 10. DOM-free ---------------------------------------------------------------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = [...readdirSync(join(ROOT, 'src/game/art/preta')).filter((f) => f.endsWith('.js')).map((f) => `src/game/art/preta/${f}`), ...readdirSync(join(ROOT, 'src/game/rooms/preta')).filter((f) => f.endsWith('.js')).map((f) => `src/game/rooms/preta/${f}`)];
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  if (bad.length) fail('preta-dom-free', bad.join('; '));
  else if (!FORBIDDEN.test(strip('const r = Math.random();'))) fail('preta-dom-free', 'CONTROL PASSED: Math.random not flagged');
  else pass('preta-dom-free', `${files.length} files: no DOM, clock or Math.random; planted control caught`);
}

if (failed) { console.log(`preta: ${failed} check(s) failed`); process.exit(1); }
console.log('preta: all checks passed');
