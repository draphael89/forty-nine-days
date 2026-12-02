// DEVA checks (The Gilded Wilt rooms and their art). Node only, no browser. Owner: DEVA environment (R5).
//   node tools/checks/deva.mjs
// Every check that stands for something seen carries a negative control that must fail (HARNESS /
// game-agent-harness locked practice): a check that cannot fail proves nothing.
//
//   deva-rooms-valid      format v1 + reachability per room, door pairing for the set, >= 40 x 23, all three deva
//                         enemies placed, a shop, a rest and a vertical room in the set
//   deva-run-meta         RUN_META names only registered rooms, kinds the run director knows, a fight / shop / rest
//   deva-bake-determinism same seed -> same bytes on every plane; another seed differs
//   deva-planes           the hook replaces bake.js's placeholder planes: 7 planes in order, sized for the parallax
//   deva-palette          every painted colour is a deva / hero / ui palette entry; no #000000; nothing in the
//                         soul-cyan band (35 deg, chroma > 0.06) or the wrath band (35 deg, chroma > 0.16)
//   deva-light-budget     static + runtime lights in any 640 px window leave room for the hero and flyers
//   deva-frame            at each room's framings: near-black foreground 8-15 % (LOCK 5.3), far planes carry the
//                         frame (>= 25 %), the back plane is not a wall (<= 40 %), high key (median luma >= 100)
//                         with real darks (>= 10 % of the frame below luma 68)
//   deva-hero-findable    along the play band of every framing, what stands behind a hero (12 x 28 over the floor)
//                         is >= 2 value bands above the ink cloak (median luma >= 68; LOCK 6.4)
//   deva-runtime          verlet garlands settle, stay finite and replay identically; petals move
//   deva-hazards          a body in the pollen, under a falling head and in a sunbeam gets the events the play
//                         scene applies; no body, no events
//   deva-sunset           Gate of Dusk: the key light goes gold -> lilac and the sky stage steps as the hero crosses
//   deva-dom-free         src/game/art/deva and src/game/rooms/deva have no DOM, clock or Math.random
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom, validateWorld } from '../../src/engine/world/validate.js';
import { paletteFor, RESERVED_HUES } from '../../src/engine/art/palette.js';
import { MAT } from '../../src/engine/art/materials.js';
import { LAYER, VIEW_W, VIEW_H, layerExtent } from '../../src/engine/render/layers.js';
import { MAX_LIGHTS, MAX_SHADOW_ROWS } from '../../src/engine/render/lights.js';
import { oklab } from '../../src/engine/core/math.js';
import { createEvents } from '../../src/engine/core/events.js';
import { DEVA_ROOMS, DEVA_SET, RUN_META } from '../../src/game/rooms/deva/index.js';
import { buildRoom, composite, recorder } from '../../src/game/art/deva/dev/compose.mjs';
import { createDevaRuntime, sunsetColor } from '../../src/game/art/deva/runtime.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
const T0 = Date.now();
const pass = (name, detail) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s] PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const fnv = (bytes, h = 2166136261) => { for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
const hashLayers = (baked) => baked.layers.reduce((h, L) => fnv(L.buf.data, fnv(L.buf.color, h ^ L.layer)), 2166136261);
const BUILT = Object.fromEntries(DEVA_SET.map((id) => [id, buildRoom(DEVA_ROOMS[id], 7)]));
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

/** The framings each room is judged at: [camX, camY]. camY is where the camera rests (the bottom of a 23-tile room). */
const rest = (id) => Math.max(0, BUILT[id].room.pxH - VIEW_H);
const FRAMINGS = {
  terrace_garden: [[0, 8], [256, 8]],
  sky_pool: [[0, 8], [320, 8]],
  gate_of_dusk: [[0, 8], [480, 8], [960, 8]],
  bell_tower: [[0, 376], [0, 190], [0, 0]],
  bazaar_of_nectar: [[0, 8]],
  sleeping_chamber: [[0, 8]],
};

// ---- 1. rooms valid ---------------------------------------------------------------------------------
{
  const parsed = Object.fromEntries(DEVA_SET.map((id) => [id, parseRoom(DEVA_ROOMS[id])]));
  const errs = [];
  for (const id of DEVA_SET) {
    errs.push(...parsed[id].errors.map((e) => `${id}: ${e}`), ...validateRoom(parsed[id]).errors.map((e) => `${id}: ${e}`));
    if (parsed[id].w < 40 || parsed[id].h < 23) errs.push(`${id}: ${parsed[id].w} x ${parsed[id].h} is under 40 x 23`);
    if (parsed[id].realm !== 'deva') errs.push(`${id}: realm '${parsed[id].realm}'`);
  }
  errs.push(...validateWorld(parsed).errors);
  const seen = new Set(DEVA_SET.flatMap((id) => parsed[id].enemies.map((e) => e.enemy)));
  for (const n of ['gilded_sentinel', 'halo_singer', 'garland_swarm']) if (!seen.has(n)) errs.push(`no ${n} spawn marker in the set`);
  const kinds = new Set(DEVA_SET.map((id) => parsed[id].kind));
  for (const k of ['combat', 'vertical', 'shop', 'rest']) if (!kinds.has(k)) errs.push(`no '${k}' room in the set`);
  if (!parsed.gate_of_dusk?.def.sunset) errs.push('gate_of_dusk has no sunset (the realm signature)');
  // controls: the Terrace Garden with its floor cut out between columns 14 and 34 (a 20-tile pit), and a dangling door
  const broken = { ...DEVA_ROOMS.terrace_garden, id: 'broken', tiles: DEVA_ROOMS.terrace_garden.tiles.map((r) => r.slice(0, 14) + '.'.repeat(22) + r.slice(36)) };
  const ctl = validateRoom(parseRoom(broken)).errors;
  const dangling = { ...parsed, sky_pool: parseRoom({ ...DEVA_ROOMS.sky_pool, markers: DEVA_ROOMS.sky_pool.markers.map((m) => (m.type === 'door' && m.id === 'east' ? { ...m, to: { room: 'nowhere', door: 'x' } } : m)) }) };
  const ctl2 = validateWorld(dangling).errors;
  if (errs.length) fail('deva-rooms-valid', errs.join('; '));
  else if (!ctl.length) fail('deva-rooms-valid', 'CONTROL PASSED: the Terrace Garden with a 22-tile pit was accepted');
  else if (!ctl2.length) fail('deva-rooms-valid', 'CONTROL PASSED: a door to a missing room was accepted');
  else pass('deva-rooms-valid', `${DEVA_SET.map((id) => `${id} ${parsed[id].kind} ${parsed[id].w}x${parsed[id].h}`).join(', ')}: valid, doors reachable and paired, three deva enemies placed; pit and dangling-door controls rejected`);
}

// ---- 2. run metadata ------------------------------------------------------------------------------------
{
  const KNOWN = new Set(['combat', 'vertical', 'gauntlet', 'combat_puzzle', 'traversal', 'elite', 'treasure', 'shop', 'rest', 'offering', 'light_shrine', 'mask_hall', 'antechamber', 'transition', 'boss', 'final_boss']);
  const scan = (meta) => {
    const bad = [];
    if (meta.realm !== 'deva') bad.push(`realm '${meta.realm}'`);
    for (const t of meta.templates) {
      if (!DEVA_ROOMS[t.id]) bad.push(`template '${t.id}' is not a deva room`);
      else if (DEVA_ROOMS[t.id].kind !== t.kind) bad.push(`${t.id}: meta kind '${t.kind}' != def kind '${DEVA_ROOMS[t.id].kind}'`);
      if (!KNOWN.has(t.kind)) bad.push(`${t.id}: kind '${t.kind}' unknown to the director`);
      for (const ex of t.exits ?? []) if (!DEVA_ROOMS[t.id]?.markers.some((m) => m.type === 'door' && m.id === ex)) bad.push(`${t.id}: exit '${ex}' is not a door`);
    }
    const k = new Set(meta.templates.map((t) => t.kind));
    if (!['combat', 'vertical', 'gauntlet'].some((x) => k.has(x)) || !k.has('shop') || !k.has('rest')) bad.push('needs a fight, a shop and a rest template');
    return bad;
  };
  const bad = scan(RUN_META), ctl = scan({ ...RUN_META, templates: [...RUN_META.templates, { id: 'no_such_room', kind: 'combat' }] });
  if (bad.length) fail('deva-run-meta', bad.join('; '));
  else if (!ctl.length) fail('deva-run-meta', 'CONTROL PASSED: a template for a missing room was accepted');
  else pass('deva-run-meta', `${RUN_META.templates.length} templates (${RUN_META.templates.map((t) => `${t.id}:${t.kind}`).join(', ')}); bogus-template control caught`);
}

// ---- 3. bake determinism ------------------------------------------------------------------------------
{
  const bad = []; let differs = 0;
  for (const id of DEVA_SET) {
    const a = hashLayers(BUILT[id].baked), b = hashLayers(buildRoom(DEVA_ROOMS[id], 7).baked), c = hashLayers(buildRoom(DEVA_ROOMS[id], 8).baked);
    if (a !== b) bad.push(`${id}: two bakes of seed 7 differ`);
    if (a !== c) differs++;
  }
  if (bad.length) fail('deva-bake-determinism', bad.join('; '));
  else if (differs !== DEVA_SET.length) fail('deva-bake-determinism', `CONTROL PASSED: seed 8 baked the same bytes as seed 7 in ${DEVA_SET.length - differs} room(s)`);
  else pass('deva-bake-determinism', `${DEVA_SET.length} rooms: identical bytes for seed 7 twice; seed 8 control differs in every room`);
}

// ---- 4. planes ----------------------------------------------------------------------------------------
{
  const bad = [], want = [LAYER.FAR0, LAYER.FAR1, LAYER.FAR2, LAYER.BACK, LAYER.PLAY, LAYER.FRONT, LAYER.FG];
  for (const id of DEVA_SET) {
    const { room, baked } = BUILT[id], got = baked.layers.map((L) => L.layer);
    const dyn = room.decor.some((m) => m.kind === 'sky' && m.dynamic);
    const w2 = dyn ? want.filter((l) => l !== LAYER.FAR0) : want;          // a dynamic sky is drawn by the runtime
    if (got.join() !== w2.join()) bad.push(`${id}: planes ${got.join()} (want ${w2.join()})`);
    for (const L of baked.layers) {
      const k = room.env.parallax[L.layer], w = layerExtent(room.pxW, VIEW_W, k[0]), h = layerExtent(room.pxH, VIEW_H, k[1]);
      if (L.buf.w !== w || L.buf.h !== h) bad.push(`${id}: layer ${L.layer} is ${L.buf.w}x${L.buf.h}, parallax needs ${w}x${h}`);
    }
  }
  const raw = buildRoom({ ...DEVA_ROOMS.terrace_garden, hooks: undefined }, 7).baked.layers.map((L) => L.layer);
  if (bad.length) fail('deva-planes', bad.join('; '));
  else if (raw.join() === want.join()) fail('deva-planes', 'CONTROL PASSED: the un-hooked bake already has all seven planes');
  else pass('deva-planes', `every room paints its planes in order, sized for its parallax (gate_of_dusk's sky is the runtime's); un-hooked control has only ${raw.join()}`);
}

// ---- 5. palette -----------------------------------------------------------------------------------------
{
  const allowed = new Set(paletteFor('deva'));
  const hueOf = (v) => { const L = oklab((v >> 16) & 255, (v >> 8) & 255, v & 255); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
  const hex = (s) => parseInt(String(s).replace('#', ''), 16);
  const CY = hueOf(hex(RESERVED_HUES?.soul_cyan?.hex ?? '#2fd3e0'))[0], WR = hueOf(hex(RESERVED_HUES?.wrath?.hex ?? '#ff2bd6'))[0];
  const dH = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const cache = new Map();
  const scan = (baked) => {
    const off = new Map(); let black = 0, cy = 0, wr = 0;
    for (const L of baked.layers) {
      const c = L.buf.color;
      for (let i = 0; i < c.length; i += 4) {
        if (!c[i + 3]) continue;
        const v = (c[i] << 16) | (c[i + 1] << 8) | c[i + 2];
        if (!allowed.has(v)) off.set(v, (off.get(v) ?? 0) + 1);
        if (v === 0) black++;
        let q = cache.get(v); if (!q) { q = hueOf(v); cache.set(v, q); }
        if (q[1] > 0.06 && dH(q[0], CY) < 35) cy++;
        if (q[1] > 0.16 && dH(q[0], WR) < 35) wr++;
      }
    }
    return { off, black, cy, wr };
  };
  const bad = [];
  for (const id of DEVA_SET) {
    const r = scan(BUILT[id].baked);
    if (r.off.size) bad.push(`${id}: ${r.off.size} off-palette colours (${[...r.off.keys()].slice(0, 4).map((v) => '#' + v.toString(16).padStart(6, '0')).join(' ')})`);
    if (r.black) bad.push(`${id}: ${r.black} pure-black pixels (D10)`);
    if (r.cy) bad.push(`${id}: ${r.cy} pixels in the soul-cyan band (LOCK 3.2)`);
    if (r.wr) bad.push(`${id}: ${r.wr} pixels in the wrath band (LOCK 3.4)`);
  }
  const ctl = buildRoom(DEVA_ROOMS.bazaar_of_nectar, 7).baked, pb = ctl.layers.find((L) => L.layer === LAYER.PLAY).buf;
  pb.set(5, 5, 0x123456, MAT.STONE, 1, 0); pb.set(6, 5, 0x000000, MAT.STONE, 1, 0); pb.set(7, 5, 0x2fd3e0, MAT.STONE, 1, 0); pb.set(8, 5, 0xff2bd6, MAT.STONE, 1, 0);
  const cr = scan(ctl);
  if (bad.length) fail('deva-palette', bad.join('; '));
  else if (!cr.off.has(0x123456) || !cr.black || !cr.cy || !cr.wr) fail('deva-palette', 'CONTROL PASSED: planted off-palette / black / cyan / wrath pixels were not all caught');
  else pass('deva-palette', `every painted pixel of ${DEVA_SET.length} rooms is one of the ${allowed.size} deva palette colours; no #000000, nothing in the cyan or wrath bands; planted controls caught`);
}

// ---- 6. light budget --------------------------------------------------------------------------------------
{
  const RESERVE = 6;   // the hero's heart-light, three halo singers' halos, two spare for fx
  const bad = []; let worst = 0, worstAt = '', worstShadow = 0, naiveWorst = 0;
  for (const id of DEVA_SET) {
    const { room, baked, rt } = BUILT[id];
    for (let cy = 0; cy <= Math.max(0, room.pxH - VIEW_H); cy += 64) for (let cx = 0; cx <= room.pxW - VIEW_W; cx += 32) {
      const rec = recorder(); rt.draw(rec, 0, { x: cx, y: cy }, null);
      const inView = (l) => l.x + l.radius > cx && l.x - l.radius < cx + VIEW_W && l.y + l.radius > cy && l.y - l.radius < cy + VIEW_H;
      const st = baked.lights.filter(inView), dy = rec.lights.filter(inView), n = st.length + dy.length, sh = [...st, ...dy].filter((l) => l.castsShadow).length;
      if (n > worst) { worst = n; worstAt = `${id} cam ${cx},${cy}`; }
      worstShadow = Math.max(worstShadow, sh);
      if (n + RESERVE > MAX_LIGHTS) bad.push(`${id} cam ${cx},${cy}: ${n} lights + ${RESERVE} reserved > ${MAX_LIGHTS}`);
      if (sh > MAX_SHADOW_ROWS - 2) bad.push(`${id} cam ${cx},${cy}: ${sh} shadow casters`);
      // control: one light per flower cluster and per nectar bowl / window (nothing aggregated)
      naiveWorst = Math.max(naiveWorst, n + rec.sprites.filter(([, x, y]) => x > cx - 16 && x < cx + VIEW_W + 16 && y > cy - 16 && y < cy + VIEW_H).length);
    }
  }
  if (bad.length) fail('deva-light-budget', bad.slice(0, 4).join('; '));
  else if (naiveWorst + RESERVE <= MAX_LIGHTS) fail('deva-light-budget', `CONTROL PASSED: one light per garland flower (${naiveWorst}) would also fit, so the budget is not being tested`);
  else pass('deva-light-budget', `worst window ${worst} lights (${worstAt}) + ${RESERVE} reserved <= ${MAX_LIGHTS}; at most ${worstShadow} shadow caster(s); a light per flower would need ${naiveWorst}`);
}

// ---- 7. frame value structure + 8. hero findable (CPU composites at the framings) -------------------------
const LIT = {};
for (const id of DEVA_SET) for (const [cx, cy] of FRAMINGS[id]) LIT[`${id}@${cx},${cy}`] = composite(BUILT[id], cx, cy, 'lit');
{
  const bad = [], notes = [];
  const measure = (c) => {
    const s = c.layerShare, ys = [];
    for (let i = 0; i < c.w * c.h; i++) ys.push(luma(c.rgba[i * 4], c.rgba[i * 4 + 1], c.rgba[i * 4 + 2]));
    ys.sort((a, b) => a - b);
    const dark = ys.filter((y) => y < 68).length / ys.length;
    return { fg: s[LAYER.FG], far: s[0] + s[1] + s[2], back: s[LAYER.BACK], med: ys[ys.length >> 1], dark };
  };
  for (const id of DEVA_SET) for (const [cx, cy] of FRAMINGS[id]) {
    const m = measure(LIT[`${id}@${cx},${cy}`]);
    notes.push(`${id}@${cx},${cy}: fg ${(m.fg * 100).toFixed(1)}% far ${(m.far * 100).toFixed(0)}% back ${(m.back * 100).toFixed(0)}% med ${m.med.toFixed(0)} dark ${(m.dark * 100).toFixed(0)}%`);
    const tag = `${id} cam ${cx},${cy}`;
    if (m.fg < 0.08 || m.fg > 0.15) bad.push(`${tag}: foreground frame ${(m.fg * 100).toFixed(1)}% (LOCK 5.3: 8-15%)`);
    if (m.far < 0.25) bad.push(`${tag}: far planes ${(m.far * 100).toFixed(0)}% (want >= 25%: the far planes carry a deva frame)`);
    if (m.back > 0.4) bad.push(`${tag}: back plane ${(m.back * 100).toFixed(0)}% (a wall)`);
    // the Gate of Dusk sets its sun as the hero crosses: the key may fall to 60 at the gate
    const ss = BUILT[id].room.def.sunset, prog = ss ? Math.min(1, Math.max(0, (cx + 320 - ss.x0) / (ss.x1 - ss.x0))) : 0, minMed = 100 - 40 * prog;
    if (m.med < minMed) bad.push(`${tag}: median luma ${m.med.toFixed(0)} (the Gilded Wilt is high key: want >= ${minMed.toFixed(0)})`);
    if (m.dark < 0.1) bad.push(`${tag}: only ${(m.dark * 100).toFixed(0)}% of the frame below luma 68 (no dark masses)`);
  }
  // controls: a bricked back plane with an empty foreground, and a frame with every dark pixel lifted
  const ctl = buildRoom(DEVA_ROOMS.terrace_garden, 7), bb = ctl.baked.layers.find((L) => L.layer === LAYER.BACK).buf, fb = ctl.baked.layers.find((L) => L.layer === LAYER.FG).buf;
  for (let y = 0; y < bb.h; y++) for (let x = 0; x < bb.w; x++) bb.set(x, y, 0x3a281c, MAT.BACKWALL, 1, 0);
  fb.reset();
  const cm = measure(composite(ctl, 0, 8, 'lit'));
  if (bad.length) fail('deva-frame', bad.join('; '));
  else if (cm.back <= 0.4 || cm.fg >= 0.08 || cm.med >= 100) fail('deva-frame', `CONTROL PASSED: a bricked umber back plane with no foreground stayed inside the thresholds (back ${(cm.back * 100).toFixed(0)}%, fg ${(cm.fg * 100).toFixed(1)}%, med ${cm.med.toFixed(0)})`);
  else pass('deva-frame', `${notes.join('; ')}; bricked-wall / no-foreground control fails`);
}
{
  const bad = [], notes = [];
  const probe = (built, c, cx, cy) => {
    const { room } = built, out = [];
    for (let sx = 32; sx < VIEW_W - 32; sx += 20) {   // the outer 26 px are door thresholds / the side frame
      const wx = cx + sx, tx = wx >> 4;
      for (let ty = 1; ty < room.h; ty++) {
        const k = room.map.kindAt(tx, ty), above = room.map.kindAt(tx, ty - 1);
        if ((k === 1 || k === 2) && above !== 1 && above !== 2 && room.map.kindAt(tx, ty - 2) !== 1) {
          const feet = ty * 16 - cy;
          if (feet < 40 || feet > VIEW_H - 4) continue;
          const ys = [];
          for (let y = feet - 28; y < feet; y++) for (let x = sx - 6; x < sx + 6; x++) { const i = (y * c.w + x) * 4; ys.push(luma(c.rgba[i], c.rgba[i + 1], c.rgba[i + 2])); }
          ys.sort((a, b) => a - b);
          out.push({ sx, feet, med: ys[ys.length >> 1] });
        }
      }
    }
    return out;
  };
  let n = 0, worst = 999, worstAt = '';
  for (const id of DEVA_SET) for (const [cx, cy] of FRAMINGS[id]) {
    for (const p of probe(BUILT[id], LIT[`${id}@${cx},${cy}`], cx, cy)) {
      n++;
      if (p.med < worst) { worst = p.med; worstAt = `${id}@${cx},${cy} x ${p.sx}, feet ${p.feet}`; }
      if (p.med < 68) bad.push(`${id}@${cx},${cy} x ${p.sx} feet ${p.feet}: backdrop median luma ${p.med.toFixed(0)} (< 68: within 2 bands of the ink cloak)`);
    }
  }
  notes.push(`${n} hero spots`);
  // control: the Terrace Garden with a near-black hedge behind the whole play band must fail
  const ctl = buildRoom(DEVA_ROOMS.terrace_garden, 7), bb = ctl.baked.layers.find((L) => L.layer === LAYER.BACK).buf;
  for (let y = 200; y < 290; y++) for (let x = 0; x < bb.w; x++) bb.set(x, y, 0x241a36, MAT.BACKWALL, 1, 0);
  const cc = composite(ctl, 0, 8, 'lit'), cp = probe(ctl, cc, 0, 8).filter((p) => p.med < 68).length;
  if (bad.length) fail('deva-hero-findable', `${bad.length} of ${n} spots: ${bad.slice(0, 5).join('; ')}`);
  else if (!cp) fail('deva-hero-findable', 'CONTROL PASSED: a near-black hedge behind the play band was not caught');
  else pass('deva-hero-findable', `${n} hero spots along the play bands: darkest backdrop median luma ${worst.toFixed(0)} (${worstAt}), >= 68; dark-hedge control fails at ${cp} spots`);
}

// ---- 9. runtime -----------------------------------------------------------------------------------------
{
  const run = (id, ticks, seed = 7) => { const b = buildRoom(DEVA_ROOMS[id], seed); for (let t = 0; t < ticks; t++) b.rt.update(1 / 60, t, null); const v = b.rt.verlet; let h = 2166136261; for (let i = 0; i < v.points; i++) { h = Math.imul(h ^ Math.round(v.x[i] * 64), 16777619); h = Math.imul(h ^ Math.round(v.y[i] * 64), 16777619); } return { h: h >>> 0, v, b }; };
  const bad = []; let moved = 0, petalsMoved = 0;
  for (const id of DEVA_SET) {
    const a = run(id, 240), b = run(id, 240), c = run(id, 241);
    if (a.h !== b.h) bad.push(`${id}: two 240-tick runs differ`);
    if (!a.v.finite()) bad.push(`${id}: verlet went non-finite`);
    if (a.v.maxStretch() > 1.3) bad.push(`${id}: a stick stretched to ${a.v.maxStretch().toFixed(2)}x`);
    if (a.h !== c.h) moved++;
    const r1 = recorder(), r2 = recorder(); a.b.rt.draw(r1, 100, { x: 0, y: 0 }, null); a.b.rt.draw(r2, 130, { x: 0, y: 0 }, null);
    const p1 = r1.rects.filter((r) => r[4] === LAYER.FRONT).map((r) => r[1]).join(), p2 = r2.rects.filter((r) => r[4] === LAYER.FRONT).map((r) => r[1]).join();
    if (p1 !== p2) petalsMoved++;
  }
  if (bad.length) fail('deva-runtime', bad.join('; '));
  else if (!moved) fail('deva-runtime', 'CONTROL PASSED: one more tick changed nothing (nothing moves, the replay test is vacuous)');
  else if (petalsMoved !== DEVA_SET.length) fail('deva-runtime', `petals stand still in ${DEVA_SET.length - petalsMoved} room(s)`);
  else pass('deva-runtime', `${DEVA_SET.length} rooms: 240 ticks replay bit-identically, sticks under 1.3x; one more tick moves ${moved} room(s); petals fall in every room`);
}

// ---- 10. hazards ----------------------------------------------------------------------------------------
{
  // the real bus (strict): an event name the engine does not know throws here, as it would in the game
  const events = () => { const log = [], bus = createEvents(); return { log, emit: (...a) => { bus.emit(...a); log.push(a); }, on: () => () => {} }; };
  let strictCaught = false; try { events().emit('room:hazard', 'x', 1); } catch { strictCaught = true; }
  const runWith = (id, body, ticks) => {
    const b = buildRoom(DEVA_ROOMS[id], 7), ev = events();
    const rt = createDevaRuntime({ renderer: null, events: ev, room: b.room, baked: b.baked, seed: b.roomSeed });
    for (let t = 0; t < ticks; t++) rt.update(1 / 60, t, body);
    return ev.log;
  };
  const deva = (id, kind) => BUILT[id].room.decor.find((m) => m.kind === kind);   // parsed: x / y in px
  const pm = deva('terrace_garden', 'pollen'), hm = deva('gate_of_dusk', 'heads'), bm = deva('gate_of_dusk', 'beam');
  const body = (x, y) => ({ x, y, w: 12, h: 28, dead: false });
  const pol = runWith('terrace_garden', body(pm.x + 20, pm.y + 30), 480).filter((e) => e[0] === 'x:affliction' && e[1] === 'deva_drowsiness');
  const hd = runWith('gate_of_dusk', body(hm.x - 6, hm.floor - 28), 600).filter((e) => e[0] === 'x:room-hazard' && e[1] === 'falling_head');
  const bmE = runWith('gate_of_dusk', body(bm.x - 2, 250), 400).filter((e) => e[0] === 'x:room-hazard' && e[1] === 'sunbeam');
  const tells = runWith('gate_of_dusk', null, 400).filter((e) => e[0] === 'telegraph').length;
  const none = runWith('gate_of_dusk', null, 600).filter((e) => e[0] === 'x:room-hazard' || e[0] === 'x:affliction').length + runWith('terrace_garden', null, 480).filter((e) => e[0] === 'x:affliction').length;
  const far = runWith('gate_of_dusk', body(30, 260), 600).filter((e) => e[0] === 'x:room-hazard').length;
  const bad = [];
  if (pol.length < 2 || pol.some((e) => e[2] !== 20)) bad.push(`pollen: ${pol.length} drowsiness events of 20 in 480 ticks (want >= 2)`);
  if (hd.length < 1 || hd.some((e) => e[2] !== 20)) bad.push(`falling head: ${hd.length} hits of 20 in 600 ticks`);
  if (bmE.length < 2 || bmE.some((e) => e[2] !== 4)) bad.push(`sunbeam: ${bmE.length} burns of 4 in 400 ticks`);
  if (tells < 2) bad.push(`only ${tells} telegraph events (every hazard tells on its first frame)`);
  if (!strictCaught) bad.push('the strict bus did not reject an unprefixed unknown event (control)');
  if (bad.length) fail('deva-hazards', bad.join('; '));
  else if (none || far) fail('deva-hazards', `CONTROL PASSED: ${none} hazard events with no body, ${far} with the body far from every hazard`);
  else pass('deva-hazards', `pollen ${pol.length} x +20 drowsiness, falling head ${hd.length} x 20, sunbeam ${bmE.length} x 4, ${tells} telegraphs; no-body and far-body controls emit nothing`);
}

// ---- 11. sunset ------------------------------------------------------------------------------------------
{
  const rec = (id, xs) => {
    const b = buildRoom(DEVA_ROOMS[id], 7), suns = [];
    const r = { atlas: { add: (k, buf) => ({ w: buf.w, h: buf.h, buf }) }, setSun: (s) => suns.push(s), ripple: () => true };
    const rt = createDevaRuntime({ renderer: r, events: null, room: b.room, baked: b.baked, seed: b.roomSeed });
    const stages = [];
    for (const [i, x] of xs.entries()) {
      rt.update(1 / 60, i, { x, y: 260, w: 12, h: 28 });
      const rr = recorder(); rt.draw(rr, i, { x: Math.max(0, x - 320), y: 8 }, { x, y: 260 });
      stages.push(rr.sprites.filter(([, , , layer]) => layer === LAYER.FAR0).map(([reg]) => reg.buf).find((bf) => bf && bf.w === 8));
    }
    return { suns, stages, info: rt.info() };
  };
  const g = rec('gate_of_dusk', [100, 800, 1500]), ctl = rec('terrace_garden', [100, 800]);
  const first = g.suns[0], last = g.suns[g.suns.length - 1];
  const bad = [];
  if (g.suns.length < 2) bad.push(`${g.suns.length} setSun calls`);
  else {
    const toL = (c) => { const L = oklab((c >> 16) & 255, (c >> 8) & 255, c & 255); return L; };
    const a = toL(first.color), z = toL(last.color);
    if (!(a[0] > z[0] + 0.08)) bad.push(`the key did not darken (L ${a[0].toFixed(2)} -> ${z[0].toFixed(2)})`);
    if (first.color !== sunsetColor(0) || last.color !== sunsetColor(1)) bad.push(`key colours ${first.color.toString(16)} -> ${last.color.toString(16)} (want ${sunsetColor(0).toString(16)} -> ${sunsetColor(1).toString(16)})`);
    if (!(last.intensity < first.intensity)) bad.push('the key did not dim');
  }
  if (!g.stages[0] || g.stages[0] === g.stages[2]) bad.push('the sky stage sprite did not change from the start to the gate');
  if (bad.length) fail('deva-sunset', bad.join('; '));
  else if (ctl.suns.length) fail('deva-sunset', `CONTROL PASSED: the Terrace Garden (no sunset) called setSun ${ctl.suns.length} times`);
  else pass('deva-sunset', `Gate of Dusk: key #${first.color.toString(16)} ${first.intensity.toFixed(2)} -> #${last.color.toString(16)} ${last.intensity.toFixed(2)} over ${g.suns.length} steps, sky stage changes; no-sunset control never touches the sun`);
}

// ---- 12. DOM-free ------------------------------------------------------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = [...readdirSync(join(ROOT, 'src/game/art/deva')).filter((f) => f.endsWith('.js')).map((f) => `src/game/art/deva/${f}`), ...readdirSync(join(ROOT, 'src/game/rooms/deva')).filter((f) => f.endsWith('.js')).map((f) => `src/game/rooms/deva/${f}`)];
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  if (bad.length) fail('deva-dom-free', bad.join('; '));
  else if (!FORBIDDEN.test(strip('const r = Math.random();'))) fail('deva-dom-free', 'CONTROL PASSED: Math.random not flagged');
  else pass('deva-dom-free', `${files.length} files: no DOM, clock or Math.random; planted control caught`);
}

void rest;
if (failed) { console.log(`deva: ${failed} check(s) failed`); process.exit(1); }
console.log('deva: all checks passed');
