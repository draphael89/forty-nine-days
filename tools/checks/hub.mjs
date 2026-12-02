// HUB checks (R4, owner HUB): the Ford of Lamps room, its painters and its runtime, without a browser.
// Each check that stands for something seen has a negative control that MUST fail; if a control
// passes, the check itself is broken and this file fails (game-agent-harness locked practice).
//   node tools/checks/hub.mjs            [--dump out/hub]  writes the CPU albedo composites it measures

import { writeFileSync, mkdirSync } from 'node:fs';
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

process.exit(failed ? 1 : 0);
