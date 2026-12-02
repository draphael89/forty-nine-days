// HUB checks (R4, owner HUB): the Ford of Lamps room, its painters and its runtime, without a browser.
// Each check that stands for something seen has a negative control that MUST fail; if a control
// passes, the check itself is broken and this file fails (game-agent-harness locked practice).
//   node tools/checks/hub.mjs            [--dump out/hub]  writes the CPU albedo composites it measures

import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom } from '../../src/engine/world/validate.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import { paletteFor, RAMPS } from '../../src/engine/art/palette.js';
import { MAT } from '../../src/engine/art/materials.js';
import { bakeArt, getArt } from '../../src/engine/art/registry.js';
import { PixelBuf } from '../../src/engine/art/pixelbuf.js';
import { LAYER, VIEW_W, VIEW_H } from '../../src/engine/render/layers.js';
import { oklab } from '../../src/engine/core/math.js';
import ford, { HUB_LINES, HUB_NPCS } from '../../src/game/rooms/hub/hub_room.js';
import { createHubRuntime } from '../../src/game/rooms/hub/hub_hooks.js';
import { paintWheel } from '../../src/game/art/hub/far.js';
import { nicheList, nicheFlame } from '../../src/game/art/hub/struct.js';
import { HUB_ART } from '../../src/game/art/hub/props.js';
import { G } from '../../src/game/art/hub/kit.js';
import { encodePng } from '../png.mjs';
// R5 HUB STATIONS: station logic, the hub state in the save, the dialogue
import * as HD from '../../src/game/hub/data.js';
import { defaultHub, readHub, writeHub, nichesLit, linksCut, vowWeight, runModifiers } from '../../src/game/hub/state.js';
import * as ST from '../../src/game/hub/stations.js';
import { LINES, LINE_COUNTS, pickLine, fillLine, talkState } from '../../src/game/hub/dialogue.js';
import { MEMORIES } from '../../src/game/hub/memories.js';
import { setHubView, hubViewOf } from '../../src/game/hub/view.js';
import { LIGHT_ORDER } from '../../src/game/art/hub/struct.js';
import { RIM, alcoveX } from '../../src/game/art/hub/rim.js';
import { createSaveStore, memoryStorage, defaultSave } from '../../src/game/save.js';

let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const fnv = (bytes, h = 0x811c9dc5) => { for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193); } return h >>> 0; };
const DUMP = process.argv.includes('--dump') ? process.argv[process.argv.indexOf('--dump') + 1] : null;
const SEED = 7;

const dress = (def, seed) => { const room = parseRoom(def), baked = bakeRoom(room, seed); def.hooks?.bake?.(room, baked, seed); return { room, baked }; };
const { room, baked } = dress(ford, SEED);

// ---- 1. room format, reachability, the ids the shell depends on -----------------------------------
{
  const v = validateRoom(room), problems = [...room.errors, ...v.errors];
  if (room.w < 80 || room.h < 34) problems.push(`room is ${room.w}x${room.h}, the brief asks for at least 80x34`);
  if (!v.doorsReached.descent) problems.push('the Descent Gate is not reachable from the spawn');
  for (const id of ['start', 'shore']) if (!room.spawns[id]) problems.push(`spawn '${id}' missing`);
  const trig = new Set(room.markers.filter((m) => m.type === 'trigger').map((m) => m.id));
  for (const id of ['npc:bo', 'npc:wen', 'npc:yid', 'gate']) if (!trig.has(id)) problems.push(`trigger '${id}' missing`);
  const door = room.doors.find((d) => d.id === 'descent');
  if (!door || door.side !== 'right' || !door.to?.room) problems.push('door descent must be on the right edge and lead somewhere');
  for (const n of HUB_NPCS) if (!HUB_LINES[n.id]?.text) problems.push(`NPC ${n.id} has no line`);
  // the gallery must be reachable too (stand cell above the deck row)
  const idx = (tx, ty) => ty * v.W + tx + 1;
  if (!v.reached[idx(30, 22)]) problems.push('the cloister gallery (30, 22) is not reachable');
  // control: a full-height wall across the court must make the gate unreachable
  const walled = parseRoom({ ...ford, tiles: ford.tiles.map((r, y) => (y < 30 ? r.slice(0, 70) + '#' + r.slice(71) : r)) });
  const ctl = validateRoom(walled);
  if (ctl.doorsReached.descent && !ctl.errors.length) problems.push('CONTROL PASSED: a walled-off Descent Gate was still "reachable"');
  if (problems.length) fail('hub-room', problems.join('; '));
  else pass('hub-room', `${room.w}x${room.h} tiles, ${room.markers.length} markers, gate + gallery reachable; walled control rejected`);
}

// ---- 1b. one floor from the Shore to the Descent (R4-fix, fresh-observer: a one-tile kerb stopped the walk) ----
{
  // what blocks a hero walking the floor: a solid tile in the three rows his body crosses, or a floor top that is not row 30
  const blocks = (def) => {
    const r = parseRoom(def), out = [];
    for (let x = 2; x < r.w; x++) {
      for (let y = 27; y <= 29; y++) if (r.map.kindAt(x, y) === 1) out.push(`solid tile at ${x},${y} in the walk`);
      if (r.map.kindAt(x, 30) !== 1) out.push(`no floor at ${x},30`);
    }
    return out;
  };
  const now = blocks(ford);
  // control: the R4 layout (Shore floor on row 31 for x < 14, so the quay's first tile is a 16 px kerb in the walk)
  const old = blocks({ ...ford, tiles: ford.tiles.map((row, y) => (y === 30 ? '#'.repeat(2) + '.'.repeat(12) + row.slice(14) : y === 31 ? '#'.repeat(14) + row.slice(14) : row)) });
  // control 2: a solid riser where the smithy stair's first tread is (16 px solid steps would be the kerb again)
  const riser = blocks({ ...ford, tiles: ford.tiles.map((row, y) => (y === 29 ? row.slice(0, G.STAIR_C0) + '#' + row.slice(G.STAIR_C0 + 1) : row)) });
  if (!old.length) fail('hub-flat-walk', 'CONTROL PASSED: the old Shore (floor on row 31, kerb at tile 14) was accepted');
  else if (!riser.length) fail('hub-flat-walk', 'CONTROL PASSED: a solid stair riser on row 29 was accepted');
  else if (now.length) fail('hub-flat-walk', now.slice(0, 4).join('; '));
  else pass('hub-flat-walk', `row 30 is floor from tile 2 to ${ford.tiles[0].length - 1} and rows 27-29 hold no solid tile (the stair is one-way); old-kerb control fails with ${old.length} problems, solid-riser control with ${riser.length}`);
}

// ---- 2. the bake is deterministic and seeded --------------------------------------------------------
const layerHash = (b) => b.layers.map((L) => fnv(L.buf.data, fnv(L.buf.color))).join(',');
{
  const again = dress(ford, SEED).baked, other = dress(ford, SEED + 1).baked;
  const need = [LAYER.FAR0, LAYER.FAR1, LAYER.FAR2, LAYER.BACK, LAYER.PLAY, LAYER.FRONT, LAYER.FG];
  const have = baked.layers.map((L) => L.layer);
  if (need.some((l) => !have.includes(l))) fail('hub-bake', `layers ${have} (need ${need})`);
  else if (layerHash(baked) !== layerHash(again)) fail('hub-bake', 'two bakes with the same seed differ');
  else if (layerHash(baked) === layerHash(other)) fail('hub-bake', 'CONTROL PASSED: seed 8 painted the same hub as seed 7');
  else pass('hub-bake', `7 layers, byte-identical per seed, seed ${SEED + 1} differs; ${baked.lights.length} lights`);
}

// ---- 3. colours: every albedo on the hub palette, no pure black, no cyan-band or wrath-band colour ----
const hueDeg = (c) => { const L = oklab((c >> 16) & 255, (c >> 8) & 255, c & 255); return { h: Math.atan2(L[2], L[1]) * 180 / Math.PI, C: Math.hypot(L[1], L[2]) }; };
const CY = hueDeg(0x2fd3e0), WR = hueDeg(0xff2bd6);
const dHue = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/** @returns {string[]} problems for one buffer */
function colourAudit(buf, name, pal) {
  const seen = new Map();
  for (let i = 0; i < buf.w * buf.h; i++) { const o = i * 4; if (!buf.color[o + 3]) continue; const c = (buf.color[o] << 16) | (buf.color[o + 1] << 8) | buf.color[o + 2]; seen.set(c, (seen.get(c) ?? 0) + 1); }
  const out = [];
  for (const [c, n] of seen) {
    const hx = '#' + c.toString(16).padStart(6, '0');
    if (c === 0) out.push(`${name}: ${n} px pure black`);
    else if (!pal.has(c)) out.push(`${name}: ${n} px off-palette ${hx}`);
    const q = hueDeg(c);
    if (q.C > 0.06 && dHue(q.h, CY.h) < 35) out.push(`${name}: ${n} px ${hx} inside the soul-cyan band`);
    if (q.C > 0.16 && dHue(q.h, WR.h) < 35) out.push(`${name}: ${n} px ${hx} inside the wrath band`);
  }
  return out;
}
{
  const pal = new Set(paletteFor('hub')), problems = [];
  for (const L of baked.layers) problems.push(...colourAudit(L.buf, `layer ${L.layer}`, pal));
  let pieces = 0;
  for (const id of HUB_ART) for (const v of getArt(id).variants ?? [{}]) { problems.push(...colourAudit(bakeArt(id, v, 1), id, pal)); pieces++; }
  // controls: an off-palette pixel, a pure black one and a soul-cyan one must each be reported
  const cb = new PixelBuf(3, 1, MAT.STONE); cb.set(0, 0, 0x123456, MAT.STONE, 1, 0); cb.set(1, 0, 0x000000, MAT.STONE, 1, 0); cb.set(2, 0, RAMPS['hero.soul_cyan'][2], MAT.STONE, 1, 0);
  const ctl = colourAudit(cb, 'control', pal).join(' | ');
  if (!/off-palette #123456/.test(ctl) || !/pure black/.test(ctl) || !/soul-cyan band/.test(ctl)) fail('hub-colours', `CONTROL PASSED: planted bad pixels were not all caught (${ctl})`);
  else if (problems.length) fail('hub-colours', problems.slice(0, 8).join('; '));
  else pass('hub-colours', `7 layers + ${pieces} piece variants: all on the hub palette, no #000000, no reserved hue; 3 planted controls caught`);
}

// ---- 4. the Wheel: 6 spokes, 12 rim segments (D10) ----------------------------------------------------
/** number of covered runs on a circle of radius rr; `isJoint` counts runs of that colour instead */
function runsOnCircle(covered, n, rr) {
  const N = 2880; let runs = 0, prev = covered(Math.round(n / 2 + rr * Math.cos(-1e-3)), Math.round(n / 2 + rr * Math.sin(-1e-3)));
  for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2, cur = covered(Math.round(n / 2 - 0.5 + rr * Math.cos(a)), Math.round(n / 2 - 0.5 + rr * Math.sin(a))); if (cur && !prev) runs++; prev = cur; }
  return runs;
}
{
  const r = G.WHEEL_R, wb = paintWheel(SEED, r), n = wb.w;
  const spokes = runsOnCircle((x, y) => wb.covered(x, y), n, r * 0.36);
  const jointCol = RAMPS['hub.wet_stone'][1];
  const joints = runsOnCircle((x, y) => wb.colorAt(x, y) === jointCol, n, r * 0.9);
  // the break removes the rim between -78 and -41 deg, which holds one of the twelve joints
  // control: the same counter on a synthetic 8-spoke wheel must say 8
  const eight = (x, y) => { const dx = x - n / 2, dy = y - n / 2, a = Math.atan2(dy, dx), k = Math.round(a / (Math.PI / 4)); return Math.abs(Math.sin(a - k * Math.PI / 4)) * Math.hypot(dx, dy) < 4; };
  const ctl = runsOnCircle(eight, n, r * 0.36);
  if (ctl !== 8) fail('hub-wheel', `CONTROL BROKEN: the spoke counter read ${ctl} on an 8-spoke wheel`);
  else if (spokes !== 6) fail('hub-wheel', `${spokes} spokes at 0.36 R (D10: six)`);
  else if (joints !== 11) fail('hub-wheel', `${joints} rim joints outside the break (12 segments leave 11 visible)`);
  else if (G.WHEEL_SPOKES !== 6 || G.WHEEL_SEGS !== 12) fail('hub-wheel', 'kit constants are not 6 / 12');
  else pass('hub-wheel', `6 spokes, 12 rim segments (11 joints + 1 in the break), R ${r} px; 8-spoke control reads 8`);
}

// ---- 5. composition at the two mood-shot cameras (CPU albedo composite of the baked layers) -----------
/** top-most layer id per screen pixel (255 = nothing) and the albedo there */
function composite(b, env, cam) {
  const top = new Uint8Array(VIEW_W * VIEW_H).fill(255), rgba = new Uint8Array(VIEW_W * VIEW_H * 4);
  const order = [...b.layers].sort((p, q) => q.layer - p.layer);
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
    const i = y * VIEW_W + x;
    for (const L of order) {
      const k = env.parallax[L.layer], lx = x + Math.floor(cam.x * k[0]) - L.x, ly = y + Math.floor(cam.y * k[1]) - L.y;
      if (!L.buf.covered(lx, ly)) continue;
      const o = (ly * L.buf.w + lx) * 4;
      top[i] = L.layer; rgba[i * 4] = L.buf.color[o]; rgba[i * 4 + 1] = L.buf.color[o + 1]; rgba[i * 4 + 2] = L.buf.color[o + 2]; rgba[i * 4 + 3] = 255;
      break;
    }
  }
  return { top, rgba };
}
const share = (top, f) => { let n = 0; for (let i = 0; i < top.length; i++) if (f(top[i])) n++; return n / top.length; };
{
  const problems = [], notes = [];
  for (const [name, cam] of [['shore', G.CAM_SHORE], ['court', G.CAM_COURT]]) {
    const c = composite(baked, room.env, cam);
    const back = share(c.top, (l) => l === LAYER.BACK), fg = share(c.top, (l) => l === LAYER.FG), far = share(c.top, (l) => l <= LAYER.FAR2), empty = share(c.top, (l) => l === 255);
    notes.push(`${name}: far ${(far * 100).toFixed(0)}% back ${(back * 100).toFixed(0)}% fg ${(fg * 100).toFixed(1)}%`);
    if (back > 0.45) problems.push(`${name}: back wall fills ${(back * 100).toFixed(0)}% of the frame (limit 45%; the placeholder's 52-75% is the failure)`);
    if (fg < 0.08 || fg > 0.15) problems.push(`${name}: foreground frame ${(fg * 100).toFixed(1)}% (LOCK 5.3: 8-15%)`);
    if (far < 0.25) problems.push(`${name}: far planes only ${(far * 100).toFixed(0)}% of the frame (open sky and haze must read)`);
    if (empty > 0) problems.push(`${name}: ${(empty * 100).toFixed(1)}% of the frame shows the void colour`);
    if (DUMP) { mkdirSync(DUMP, { recursive: true }); writeFileSync(`${DUMP}/cpu-${name}-albedo.png`, encodePng(VIEW_W, VIEW_H, c.rgba)); }
    // the foreground scrolls 1.3x: it must stay a frame, not a slab, when the camera rises (gallery 132, look-up 120, top 0)
    for (const cy of [132, 120, 60, 0]) {
      const f2 = share(composite(baked, room.env, { x: cam.x, y: cy }).top, (l) => l === LAYER.FG);
      if (f2 > 0.15) problems.push(`${name} cam.y ${cy}: foreground ${(f2 * 100).toFixed(1)}% (> 15%)`);
    }
  }
  // control: SHELL's placeholder hub (the failing frame) must fail the back-wall limit with the same measure
  const box = Array.from({ length: 24 }, (_, y) => Array.from({ length: 60 }, (_, x) => (y < 2 || y > 20 || x < 2 || x > 57 ? '#' : y === 20 && x === 6 ? 'P' : '.')).join(''));
  const boxBack = box.map((r, y) => r.split('').map((ch, x) => (y >= 2 && y <= 20 && x >= 2 && x <= 57 ? 'B' : '.')).join(''));
  const boxRoom = { format: 1, id: 'box', realm: 'hub', kind: 'rest', legend: { '#': { kind: 'solid', mat: 'stone' }, 'B': { kind: 'solid', mat: 'backwall' }, 'P': { mark: 'spawn', id: 'start' } }, tiles: box, back: boxBack, markers: [] };
  const ph = dress(boxRoom, SEED), pc = composite(ph.baked, ph.room.env, { x: 160, y: 24 });
  const phBack = share(pc.top, (l) => l === LAYER.BACK);
  if (phBack <= 0.45) fail('hub-composition', `CONTROL PASSED: a room boxed in by a back wall measures only ${(phBack * 100).toFixed(0)}% back wall`);
  else if (problems.length) fail('hub-composition', problems.join('; '));
  else pass('hub-composition', `${notes.join(' | ')}; fg <= 15% at cam.y 132/120/60/0; boxed-room control ${(phBack * 100).toFixed(0)}% back wall (fails as it must)`);
}

// ---- 6. lamps: 49 niches, 7 burning at the start (DESIGN_LOCK hub.lamps_lit_at_start) -----------------
{
  const ns = nicheList(SEED), lit = ns.filter((n) => n.lit).length;
  const ids = new Set(ns.map((n) => n.id));
  if (ns.length !== 49 || ids.size !== 49) fail('hub-lamps', `${ns.length} niches (${ids.size} ids), the bible says 49`);
  else if (lit !== 7) fail('hub-lamps', `${lit} lamps lit at the start, DESIGN_LOCK says 7`);
  else {
    // what is PAINTED: 2 baked flame pixels per lit lamp (7 niches + 3 quay stands) on the back plane, and one light each
    const bk = baked.layers.find((L) => L.layer === LAYER.BACK).buf; let fp = 0;
    for (let i = 0; i < bk.w * bk.h; i++) if (bk.color[i * 4 + 3] === MAT.FLAME) fp++;
    const lampLights = baked.lights.filter((l) => l.id >= 100).length;
    if (fp !== 20 || lampLights !== 10) fail('hub-lamps', `${fp} flame pixels painted (20 expected), ${lampLights} lamp lights (10 expected)`);
    else pass('hub-lamps', '49 niches, 7 lit + 3 quay lamps: 20 flame pixels painted, 10 lamp lights');
  }
}

// ---- 7. play-layer value cap: non-emissive pixels stop at ramp step 4 (LOCK 1.6) -----------------------
{
  const top = new Set(Object.entries(RAMPS).filter(([n, r]) => (n.startsWith('hub.') || n.startsWith('hero.')) && r.length === 5).map(([, r]) => r[4]));
  const audit = (buf) => { let n = 0; for (let i = 0; i < buf.w * buf.h; i++) { const o = i * 4; if (!buf.color[o + 3] || buf.data[o + 1] > 0) continue; if (top.has((buf.color[o] << 16) | (buf.color[o + 1] << 8) | buf.color[o + 2])) n++; } return n; };
  const play = baked.layers.find((L) => L.layer === LAYER.PLAY).buf, n = audit(play);
  const cb = new PixelBuf(1, 1, MAT.STONE); cb.set(0, 0, RAMPS['hub.wet_stone'][4], MAT.STONE, 1, 0);
  if (audit(cb) !== 1) fail('hub-value-cap', 'CONTROL PASSED: a step-5 stone pixel was not counted');
  else if (n) fail('hub-value-cap', `${n} non-emissive play-layer pixels sit on ramp step 5`);
  else pass('hub-value-cap', 'no non-emissive play-layer pixel above ramp step 4; planted step-5 control caught');
}

// ---- 8. runtime: deterministic draw lists, seeded, flames on a 3-7 Hz clock, mist at 4 px/s ------------
{
  const run = (seed, ticks) => {
    let h = 0x811c9dc5, calls = 0, sig = '', last = null, changes = 0; const mistX = [];
    const n0 = nicheList(seed).find((n) => n.lit), [f0x, f0y] = nicheFlame(n0);            // the first lit niche's flame (R4-fix: read from the painter, the niche cell changed size)
    const mix = (...v) => { for (const q of v) { h ^= (q | 0) & 0xffff; h = Math.imul(h, 0x01000193); } calls++; };
    const regions = new Map();
    const r = {
      atlas: { add: (key) => { const reg = { key, id: regions.size + 1 }; regions.set(key, reg); return reg; } },
      sprite: (reg, x, y, layer, z, flip) => { mix(reg.id, x, y, layer, z, flip ? 1 : 0); if (reg.key === 'hub|mist' && !flip) mistX.push(x); },
      rect: (x, y, w, hh, layer, z, c, m) => { mix(x, y, w, hh, layer, z, c, m); if (m === MAT.FLAME && x >= f0x - 1 && x <= f0x + 1 && y >= f0y - 2 && y <= f0y) sig += `${x - f0x}${y - f0y}`; },
      light: (x, y, z, rad, c) => mix(x, y, z, rad, c),
    };
    const rt = createHubRuntime({ renderer: r, room, baked, seed });
    const player = { x: 300, y: G.FLOOR - 28, w: 12, h: 28 }, cam = { x: G.CAM_SHORE.x, y: G.CAM_SHORE.y };
    let tick = 0; const first = [];
    for (tick = 1; tick <= ticks; tick++) { mistX.length = 0; sig = ''; rt.update(1 / 60, tick, player); rt.draw(r, tick, cam, player); first.push(mistX[0]); if (last !== null && sig !== last) changes++; last = sig; }
    return { h: h >>> 0, calls, first, changes, info: rt.info() };
  };
  const flickerOk = (n) => n >= 6 && n <= 27;
  const a = run(SEED, 240), b = run(SEED, 240), c = run(SEED + 1, 240);
  const moved = a.first[239] - a.first[0];                                  // 239 ticks at 4 px/s = 15.9 px
  if (a.h !== b.h) fail('hub-runtime', 'two runs with the same seed submitted different draw lists');
  else if (a.h === c.h) fail('hub-runtime', 'CONTROL PASSED: another seed drew exactly the same 240 frames');
  else if (Math.abs(moved - 16) > 1) fail('hub-runtime', `the mist moved ${moved} px in 239 ticks (4 px/s = 16 px)`);
  else if (a.info.flames !== 10 || a.info.pennants < 12) fail('hub-runtime', `runtime drew ${a.info.flames} flames, ${a.info.pennants} pennants`);
  // 3-7 Hz clock = a new shape every 9-20 ticks, one in four repeats: 240 ticks hold 8-22 visible changes; a still flame (0) must fail
  else if (!flickerOk(a.changes) || flickerOk(0)) fail('hub-runtime', `flame 0 changed shape ${a.changes} times in 240 ticks (3-7 Hz allows 6-27)`);
  else pass('hub-runtime', `240 ticks: ${a.calls} draw calls hash ${a.h.toString(16)} twice, seed control differs; mist ${moved} px; flame 0 changed ${a.changes}x (3-7 Hz); ${a.info.flames} flames, ${a.info.pennants} pennants on ${a.info.strings} strings`);
}

// ==== R5 HUB STATIONS ==================================================================================
const LOCKJ = JSON.parse(readFileSync(new URL('../../docs/design/DESIGN_LOCK.json', import.meta.url), 'utf8'));

// ---- 9. every station number mirrors DESIGN_LOCK (the JSON wins) ---------------------------------------
{
  /** @returns {string[]} differences between a data module (shape of src/game/hub/data.js) and the lock */
  const diff = (D) => {
    const out = [], J = LOCKJ, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const lamps = J.meta_upgrades.filter((u) => u.station === 'wen_lamps'), links = J.meta_upgrades.filter((u) => u.station === 'rim_walk');
    if (lamps.length !== D.LAMPS.length) out.push(`lamps ${D.LAMPS.length} vs ${lamps.length}`);
    lamps.forEach((u, i) => { const d = D.LAMPS[i]; if (!d || d.id !== u.id || d.ranks !== u.ranks || !eq(d.cost_merit, u.cost_merit) || d.per_rank !== u.per_rank) out.push(`lamp ${u.id}`); });
    if (links.length !== D.LINKS.length) out.push(`links ${D.LINKS.length} vs ${links.length}`);
    links.forEach((u, i) => { const d = D.LINKS[i]; if (!d || d.id !== u.id || d.image !== u.image || d.effect !== u.effect || !eq(d.cost, u.cost)) out.push(`link ${u.id}`); });
    J.vows.forEach((v, i) => { const d = D.VOWS[i]; if (!d || d.id !== v.id || d.ranks !== v.ranks || d.weight_per_rank !== v.weight_per_rank || d.effect !== v.effect) out.push(`vow ${v.id}`); });
    if (J.vows.length !== D.VOWS.length) out.push('vow count');
    if (D.VOW_RULES.max_weight !== J.vow_rules.max_weight || D.VOW_RULES.unlock !== J.vow_rules.unlock || D.VOW_RULES.reward !== J.vow_rules.reward) out.push('vow_rules');
    if (!J.vow_rules.reward.includes(`${D.VOW_MERIT_PER_WEIGHT} x Weight`)) out.push('vow merit per weight');
    J.keepsakes.forEach((k, i) => { const d = D.KEEPSAKES[i]; if (!d || d.id !== k.id || d.effect !== k.effect) out.push(`keepsake ${k.id}`); });
    if (J.keepsakes.length !== D.KEEPSAKES.length) out.push('keepsake count');
    J.npcs.forEach((n, i) => { const d = D.NPCS[i]; if (!d || d.id !== n.id || d.name !== n.name || !eq(d.size_px, n.size_px) || (n.arc_memory ?? null) !== (d.arc_memory ?? null)) out.push(`npc ${n.id}`); });
    if (D.NPC_RULES.relationship_max !== J.npc_rules.relationship_max || !eq(D.NPC_RULES.bead_at, J.npc_rules.bead_at) || D.NPC_RULES.gift !== J.npc_rules.gift) out.push('npc_rules');
    J.weapons.filter((w) => w.status !== 'cut-first').forEach((w, i) => { const d = D.WEAPONS[i]; if (!d || d.id !== w.id || !eq(d.unlock ?? null, w.unlock ?? null) || !eq(d.aspects, w.aspects)) out.push(`weapon ${w.id}`); });
    J.masks.forEach((m, i) => { const d = D.MASKS[i]; if (!d || d.id !== m.id || d.unlock !== m.unlock || d.name !== m.name) out.push(`mask ${m.id}`); });
    if (J.hub.lamps_lit_at_start !== D.HUB_TUNING.lamps_at_start) out.push('lamps_lit_at_start');
    return out;
  };
  const now = diff(HD);
  const bad = diff({ ...HD, LAMPS: HD.LAMPS.map((l, i) => (i === 3 ? { ...l, cost_merit: [20, 40, 60, 81] } : l)) });
  const bad2 = diff({ ...HD, VOW_RULES: { ...HD.VOW_RULES, max_weight: 25 } });
  if (!bad.length || !bad2.length) fail('stations-data-match-lock', 'CONTROL PASSED: a mutated Fortune cost or Weight cap was not caught');
  else if (now.length) fail('stations-data-match-lock', now.join('; '));
  else pass('stations-data-match-lock', `${HD.LAMPS.length} Lamps (${HD.LAMP_RANKS_TOTAL} ranks), ${HD.LINKS.length} Links, ${HD.VOWS.length} Vows, ${HD.KEEPSAKES.length} keepsakes, 5 NPCs, 3 weapons, 6 masks equal the JSON; mutated-cost and Weight-25 controls caught`);
}

// ---- 10. the hub state survives the REAL save store (save.js drops unknown meta keys) ------------------
{
  const problems = [];
  const store = createSaveStore({ storage: memoryStorage(), key: 'hubcheck' });
  const s = defaultSave(); s.meta.merit = 2000; s.meta.beads = 9; s.meta.incense = 5; s.meta.runs = 3; s.meta.seenLines = ['wen_first', 'bo_first'];
  const h = readHub(s.meta);
  for (const id of ['steady_flame', 'steady_flame', 'fortune', 'kinship']) ST.buyLamp(s.meta, h, id);
  ST.cutLink(s.meta, h, 0); ST.cutLink(s.meta, h, 1); ST.unlockWeapon(s.meta, h, 'millstone'); ST.forgeAspect(s.meta, h, 'millstone'); ST.chooseWeapon(s.meta, h, 'millstone', 0);
  ST.gift(s.meta, h, 'bo'); ST.takeKeepsake(s.meta, h, 'cracked_bowl'); ST.recordRun(s.meta, h, { day: 12, realm: 'preta', by: 'the Mother of Hunger' });
  writeHub(s.meta, h);
  store.save(s);
  const back = store.load(), h2 = readHub(back.meta);
  const key = (x) => JSON.stringify({ ...x, v: 0 });
  if (key(h2) !== key(h)) problems.push('the hub state read back differs from the one written');
  if (back.meta.lampsLit !== 11) problems.push(`meta.lampsLit ${back.meta.lampsLit} (7 + 4 ranks = 11)`);
  if (!back.meta.seenLines.includes('wen_first')) problems.push('the dialogue seen-list lost its lines');
  // control: a hub written ONLY as meta.hub (no seenLines pieces) is lost by the real save.js today. If this control
  // ever stops failing, save.js keeps meta.hub and the seenLines fallback can go (contract request R5 HUB -> SHELL).
  const c = defaultSave(); const ch = defaultHub(); ch.links = 7; c.meta.hub = ch; store.save(c);
  const lost = readHub(store.load().meta).links !== 7;
  // control 2: a missing piece must not decode into a half state
  const pieces = back.meta.seenLines.filter((x) => x.startsWith('hub~')); const torn = readHub({ seenLines: [pieces[0], ...pieces.slice(2)] });
  const keepsHub = !lost;      // informational: save.js keeping meta.hub is the requested fix, not a failure
  if (torn.links !== 0) problems.push('CONTROL PASSED: a torn piece list decoded into a partial state');
  if (problems.length) fail('hub-save-roundtrip', problems.join('; '));
  else pass('hub-save-roundtrip', `${pieces.length} pieces in seenLines survive createSaveStore + memoryStorage byte-equal (lamps, links, rack, loadout, gift, keepsake, ledger); lampsLit 11; ${keepsHub ? 'save.js now keeps meta.hub (the seenLines fallback can go)' : 'a meta.hub-only write is lost by save.js today (why the fallback exists)'}; torn-piece control decodes to fresh`);
}

// ---- 11. station rules: costs, refunds, order, caps, once-per-run, beads, unlocks ---------------------
{
  const p = [];
  const meta = defaultSave().meta; meta.merit = 0; meta.runs = 1;
  const h = defaultHub();
  if (ST.buyLamp(meta, h, 'steady_flame').ok) p.push('a lamp was bought with 0 Merit (control)');
  meta.merit = 60;
  if (!ST.buyLamp(meta, h, 'steady_flame').ok || meta.merit !== 40 || h.lamps.steady_flame !== 1) p.push('Steady Flame 1 did not cost 20');
  if (!ST.buyLamp(meta, h, 'steady_flame').ok || meta.merit !== 0) p.push('Steady Flame 2 did not cost 40');
  if (!ST.refundLamp(meta, h, 'steady_flame').ok || meta.merit !== 40 || h.lamps.steady_flame !== 1) p.push('re-light did not return the top rank (40)');
  meta.merit = 99999; for (const l of HD.LAMPS) for (let r = 0; r < l.ranks + 2; r++) ST.buyLamp(meta, h, l.id);
  if (nichesLit(h) !== 7 + HD.LAMP_RANKS_TOTAL) p.push(`all lamps light ${nichesLit(h)} niches`);
  const before = meta.merit; ST.refundAllLamps(meta, h); if (meta.merit - before !== 2120 - 0 && meta.merit - before !== LOCKJ.meta_upgrades.filter((u) => u.station === 'wen_lamps').reduce((n, u) => n + u.cost_merit.reduce((a, b) => a + b, 0), 0)) p.push(`re-lighting all returned ${meta.merit - before}`);
  if (nichesLit(h) !== 7) p.push('after re-lighting all, more than 7 niches burn');
  // links in order, 1 Bead each
  meta.beads = 1;
  if (ST.cutLink(meta, h, 2).ok) p.push('Link 3 was cut before Link 1 (control)');
  if (!ST.cutLink(meta, h, 0).ok || meta.beads !== 0) p.push('Link 1 did not cost a Bead');
  if (ST.cutLink(meta, h, 1).ok) p.push('Link 2 was cut with no Bead (control)');
  // Aspects need Link 2
  meta.beads = 5; if (ST.forgeAspect(meta, h, 'ferry_pole').ok) p.push('an Aspect was forged before Link 2 (control)');
  ST.cutLink(meta, h, 1); if (!ST.forgeAspect(meta, h, 'ferry_pole').ok) p.push('no Aspect after Link 2');
  // masks
  if (ST.fitMask(meta, h, 'monkey').ok) p.push('Monkey fitted before Link 3 (control)');
  ST.cutLink(meta, h, 2); if (!ST.fitMask(meta, h, 'monkey').ok) p.push('Monkey refused after Link 3');
  if (ST.fitMask(meta, h, 'fisher').ok) p.push('Fisher fitted at Tsel 0 (control)');
  // vows: closed before the first clear, Weight never over 24
  if (ST.setVow(meta, h, 'hunger', 1).ok) p.push('a Vow before the first clear (control)');
  meta.clears = 1;
  for (const v of HD.VOWS) ST.setVow(meta, h, v.id, v.ranks);
  if (vowWeight(h) > 24) p.push(`Weight ${vowWeight(h)} > 24`);
  if (vowWeight(h) < 20) p.push(`Weight only reached ${vowWeight(h)}`);
  // gifts: once per NPC per run; Beads at 5 and 10; the shelf grows one per gift
  meta.incense = 30; meta.beads = 0; const shelf0 = h.keepsakes;
  if (!ST.gift(meta, h, 'tsel').ok) p.push('first gift refused');
  if (ST.gift(meta, h, 'tsel').ok) p.push('a second gift in the same run was taken (control)');
  for (let r = 2; r <= 12; r++) { meta.runs = r; ST.gift(meta, h, 'tsel'); }
  if (meta.relationships.tsel !== 10) p.push(`Tsel at ${meta.relationships.tsel} after 12 runs of gifts (cap 10)`);
  if (meta.beads !== 2) p.push(`${meta.beads} Beads from Tsel's arc (one at 5, one at 10)`);
  if (h.keepsakes !== Math.min(10, shelf0 + 10)) p.push(`shelf ${h.keepsakes} after 10 gifts`);
  if (!ST.fitMask(meta, h, 'fisher').ok) p.push('Fisher refused at Tsel 5+');
  if (ST.gift(meta, h, 'yid').ok) p.push('the Mirror took a gift (control)');
  const mods = runModifiers(meta, h);
  if (mods.maxHp !== (h.lamps.steady_flame * 10) + (linksCut(h) >= 4 ? 20 : 0)) p.push(`runModifiers maxHp ${mods.maxHp}`);
  if (p.length) fail('stations-rules', p.join('; '));
  else pass('stations-rules', `Lamp costs/re-light exact (all ${HD.LAMP_RANKS_TOTAL} ranks: ${7 + HD.LAMP_RANKS_TOTAL} niches, see contract note: 49 is unreachable from the lock), Links in order, Aspects after Link 2, mask unlocks, Weight capped ${vowWeight(h)} <= 24, one gift a run, Beads at 5 and 10, shelf +1 a gift; 7 controls refused`);
}

// ---- 12. dialogue: >= 12 lines each, boss / fast / arc coverage, it evolves, respect scan --------------
{
  const p = [];
  for (const [npc, n] of Object.entries(LINE_COUNTS)) if (n < 12) p.push(`${npc} has ${n} lines`);
  const base = (o = {}) => ({ deaths: 5, last_killer: 'a Needle-Neck', last_realm: 'preta', last_day: 11, relationship: 0, links_cut: 0, flags: {}, rebirth: true, runs: 5, clears: 0, talks: 0, freed: 0, ...o });
  const ALL = ['wen', 'kaal', 'tsel', 'bo', 'yid'];
  for (const npc of ALL) {
    for (const [boss, killer] of [['mother', 'the Mother of Hunger'], ['coil', 'the Divided Coil'], ['moha', 'Moha, the Sleeping Sovereign'], ['knot', 'the Knot']]) {
      const L = pickLine(npc, base({ last_killer: killer }), []); if (!L || L.id !== `${npc}_${boss}`) p.push(`${npc}: death to ${killer} plays ${L?.id}`);
    }
    const f = pickLine(npc, base({ last_day: 5 }), [`${npc}_death1`]); if (!f || !/fast/.test(f.id)) p.push(`${npc}: a day-5 death plays ${f?.id}, not the fast line`);
    // the arc: ten steps (people on relationship, Yid on links)
    const arc = LINES.filter((l) => l.npc === npc && /^(arc|mem)/.test(l.id.split('_')[1] ?? ''));
    if (arc.length < 10) p.push(`${npc}: arc of ${arc.length} steps`);
    // it evolves: walk 30 deaths, relationship / links rising, each line marked seen; count distinct lines heard
    const seen = [], heard = new Set();
    for (let d = 0; d < 30; d++) {
      const s = base({ deaths: d, relationship: Math.min(10, d >> 1), links_cut: Math.min(12, d >> 1), last_day: 8 + (d % 30), talks: d, last_killer: d % 7 === 3 ? 'the Mother of Hunger' : 'a Lantern Moth' });
      const L = pickLine(npc, s, seen); if (!L) { p.push(`${npc}: no line at death ${d}`); break; }
      heard.add(L.id); if (L.once) seen.push(L.id);
      const txt = fillLine(L.text, { ...s, lamps: 9 }); if (/\{\w+\}/.test(txt)) p.push(`${npc}: unfilled placeholder in ${L.id}`);
    }
    if (heard.size < 12) p.push(`${npc}: only ${heard.size} different lines over 30 visits`);
  }
  // control: a frozen picker (always the first matching line) must fail the evolution measure
  const frozen = new Set(); for (let d = 0; d < 30; d++) frozen.add(LINES.find((l) => l.npc === 'wen').id);
  if (frozen.size >= 12) p.push('CONTROL PASSED: a frozen picker counted as evolving');
  // respect rules (WORLD_BIBLE §13): no deity, no real mantra or liturgy named in any line or memory
  const BAN = /\b(buddha|yama|bodhisattva|mantra|om mani|padme|sutra|lama|vajra|dorje|phurba|kapala|thodol|tara|avalokit|amitabha|god of)\b/i;
  const texts = [...LINES.map((l) => l.text), ...MEMORIES.flatMap((m) => [m.title, m.diorama, ...m.lines])];
  const hits = texts.filter((t) => BAN.test(t));
  if (hits.length) p.push(`respect scan: ${hits.slice(0, 2).join(' | ')}`);
  if (!BAN.test('the Yama of the river')) p.push('CONTROL PASSED: the respect scan missed a planted name');
  if (MEMORIES.length !== 12 || MEMORIES.some((m) => m.lines.length < 6 || m.lines.length > 10)) p.push('memories must be 12 vignettes of 6-10 lines');
  const ts = talkState({ deaths: 2, relationships: { wen: 3 }, flags: {} }, defaultHub(), 'wen'); if (ts.relationship !== 3 || ts.links_cut !== 0) p.push('talkState');
  if (p.length) fail('hub-dialogue', p.slice(0, 8).join('; '));
  else pass('hub-dialogue', `${Object.entries(LINE_COUNTS).map(([k, v]) => `${k} ${v}`).join(', ')} lines; each NPC answers 4 boss killers + the fast death, a 10-step arc, >= 12 different lines over 30 visits; 12 memories; respect scan clean, planted control caught; frozen-picker control fails`);
}

// ---- 13. what the hub SHOWS of progress: niches by Lamp ranks, alcoves by Links, the Rim Walk, the ending ------------
{
  const p = [];
  const vr = validateRoom(room), at = (tx, ty) => vr.reached[ty * vr.W + tx + 1];
  if (!at(30, 10) || !at(41, 18) || !at(31, 14)) p.push('the Rim Walk (row 11) or its ledges are not reachable');
  if (!room.markers.some((m) => m.id === 'station:rim') || !room.markers.some((m) => m.id === 'npc:tsel')) p.push('triggers station:rim / npc:tsel missing');
  const flamePx = (b) => { const bk = b.layers.find((L) => L.layer === LAYER.BACK).buf; let n = 0; for (let i = 0; i < bk.w * bk.h; i++) if (bk.color[i * 4 + 3] === MAT.FLAME) n++; return n; };
  const lit = (n) => nicheList(SEED, n).filter((x) => x.lit).length;
  for (const n of [7, 20, 30, 49]) if (lit(n) !== n) p.push(`${n} lamps light ${lit(n)} niches`);
  if (new Set(LIGHT_ORDER).size !== 48) p.push('LIGHT_ORDER is not the 48 wall niches');
  // at 49 lamps the room still fits the 32-light frame (with the forge, moon, heart, NPC lights to spare)
  setHubView({ lamps: 49, links: 0xfff });
  const full = dress(ford, SEED);
  const nLights = full.baked.lights.length;
  if (nLights > 24) p.push(`${nLights} baked lights at 49 lamps (the frame holds 32; the runtime adds ~8)`);
  setHubView({ lamps: 30 }); const mid = flamePx(dress(ford, SEED).baked); setHubView({ lamps: 49, links: 0xfff });
  // (a few niches sit behind the banner and the lift ropes, so the painted count is a little under 2 per lamp)
  if (!(flamePx(full.baked) >= 2 * 44 + 6 && flamePx(full.baked) > mid && mid > 20)) p.push(`${flamePx(full.baked)} flame px at 49 lamps, ${mid} at 30`);
  // alcoves: a cut Link's recess turns warm (butter_lamp), an uncut one stays cold
  const warmAt = (b, i) => { const bk = b.layers.find((L) => L.layer === LAYER.BACK).buf, x = alcoveX(i) + 3, y = RIM.FLOOR - 8; const c = bk.colorAt(x, y); return RAMPS['hub.butter_lamp'].includes(c); };
  setHubView({ lamps: 7, links: 0b101 });
  const some = dress(ford, SEED).baked;
  if (!warmAt(some, 0) || warmAt(some, 1) || !warmAt(some, 2)) p.push('alcove recesses do not follow the Links mask (0b101)');
  // control: with no Link cut, alcove 0 must read cold
  setHubView({});
  const none = dress(ford, SEED).baked;
  const ctl = warmAt(none, 0);
  // the true ending: lamps go out one by one on the runtime's clock, deterministically; NPCs leave in turn
  const runEnd = (ending, ticks) => {
    setHubView({ lamps: 30, ending });
    const d = dress(ford, SEED), regions = new Map();
    const r = { atlas: { add: (k) => { const g = { k, id: regions.size + 1 }; regions.set(k, g); return g; } }, sprite() {}, rect() {}, light() {} };
    const rt = createHubRuntime({ renderer: r, room: d.room, baked: d.baked, seed: SEED });
    for (let t = 1; t <= ticks; t++) { rt.update(1 / 60, t, null); rt.draw(r, t, { x: 0, y: 184 }, null); }
    const lampI = d.baked.lights.filter((l) => l.kind === 'lamp').reduce((a, l) => a + l.intensity, 0);
    return { info: rt.info(), lampI };
  };
  const e1 = runEnd('true', 900), e2 = runEnd('true', 900), e0 = runEnd(null, 900);
  setHubView({});
  if (!e1.info.ending || e1.info.ending.lampsOut !== Math.floor(899 / 40) || JSON.stringify(e1.info) !== JSON.stringify(e2.info)) p.push(`ending: ${JSON.stringify(e1.info.ending)} (lamps out every 40 ticks, deterministic)`);
  if (!(e1.lampI < e0.lampI * 0.6)) p.push(`ending: the lamp light fell only ${e0.lampI.toFixed(2)} -> ${e1.lampI.toFixed(2)}`);
  if (JSON.stringify(e1.info.ending?.gone) !== '["wen","kaal"]') p.push(`ending: gone ${JSON.stringify(e1.info.ending?.gone)} at 900 ticks (Wen, then Kaal)`);
  if (e0.info.ending !== null) p.push('a hub without the ending started the dark-out (control)');
  if (ctl) fail('hub-progress', 'CONTROL PASSED: alcove 0 read warm with no Link cut');
  else if (p.length) fail('hub-progress', p.join('; '));
  else pass('hub-progress', `niches follow Lamp ranks (7/20/30/49), ${nLights} baked lights and ${flamePx(full.baked)} flame px at 49 lamps (${mid} at 30); alcoves follow the Links mask (uncut control cold); Rim Walk + ledges reachable; the true-ending dark-out puts out ${e1.info.ending.lampsOut} lamps in 900 ticks, Wen and Kaal gone, deterministic; no-ending control idle`);
}

process.exit(failed ? 1 : 0);
