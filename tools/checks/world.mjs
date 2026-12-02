// WORLD checks: room validator (format + reachability + pairing) on the test room and on broken
// rooms (each control must fail), bake outputs (chunks, planes, markers, collision), camera
// defaults vs DESIGN_LOCK, camera clamp (the rendered view never leaves the room, shake included),
// look-ahead commitment, platform snapping, look up/down, arena lock, and the door -> next room
// handshake. Node only. Owner: PHYS.
//   node tools/checks/world.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRng } from '../../src/engine/core/rng.js';
import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom, validateWorld } from '../../src/engine/world/validate.js';
import { bakeRoom, registerSurfacePainter } from '../../src/engine/world/bake.js';
import { createCamera, CAMERA_DEFAULTS, clampAxis } from '../../src/engine/world/camera.js';
import { createTransition, findExit, doorEntry } from '../../src/engine/world/transition.js';
import { VIEW_W, VIEW_H, LAYER_COUNT } from '../../src/engine/render/layers.js';
import { createPlayerController, createPlayerBody } from '../../src/game/player/controller.js';
import testRoom from '../../src/game/rooms/test/test_room.js';
import test2Room from '../../src/game/rooms/test/test2_room.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const DT = 1 / 60;
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };

/** a plain room def: w x h tiles, floor rows at the bottom, walls at the sides */
function roomDef(id, w, h, opts = {}) {
  const tiles = [];
  for (let y = 0; y < h; y++) {
    if (y < 2 || y >= h - 2) tiles.push('#'.repeat(w));
    else tiles.push('#' + '.'.repeat(w - 2) + '#');
  }
  const set = (x, y, c) => { tiles[y] = tiles[y].slice(0, x) + c + tiles[y].slice(x + 1); };
  if (opts.edit) opts.edit(set, tiles);
  return {
    format: 1, id, realm: 'hub', kind: opts.kind ?? 'combat',
    legend: { '#': { kind: 'solid', mat: 'stone' }, '=': { kind: 'oneway', mat: 'wood' }, '^': { kind: 'hazard', mat: 'spikes' } },
    tiles, markers: [{ type: 'spawn', id: 'start', x: opts.sx ?? 4.5, y: opts.sy ?? h - 2 }, ...(opts.markers ?? [])],
    env: { ambient: [0.4, 0.4, 0.5] },
  };
}

// ---- 1. Camera defaults match DESIGN_LOCK player.tuning.camera + shake_trauma --------------------------
{
  const C = LOCK.player.tuning.camera, S = LOCK.player.tuning.shake_trauma;
  const want = { lookahead: C.lookahead_px, flipAfter: C.flip_after_px, lerpX: C.lerp_x, deadzone: C.deadzone_px, groundOffset: C.ground_offset_px,
    vWindow: C.vertical_window_px, lerpY: C.lerp_y, lerpYLanding: C.lerp_y_landing, lookHoldF: C.look_hold_f, lookShift: C.look_shift_px,
    bossFollow: C.boss_follow_px, maxShake: S.max_offset_px, shakeDecay: S.decay_per_s };
  const cmp = (d) => Object.entries(want).filter(([k, v]) => JSON.stringify(d[k]) !== JSON.stringify(v)).map(([k, v]) => `${k} ${JSON.stringify(d[k])} vs ${JSON.stringify(v)}`);
  const bad = cmp(CAMERA_DEFAULTS), ctl = cmp({ ...CAMERA_DEFAULTS, deadzone: 24 });
  if (bad.length) fail('camera-defaults-json', bad.join('; '));
  else if (!ctl.length) fail('camera-defaults-json', 'CONTROL PASSED: deadzone 24 matched the JSON');
  else pass('camera-defaults-json', `${Object.keys(want).length} camera/shake numbers equal DESIGN_LOCK (deadzone ${C.deadzone_px}, flip after ${C.flip_after_px} px); deadzone-24 control caught`);
}

// ---- 2. Room validator: the test room passes; every broken room fails ---------------------------------
{
  const problems = [];
  const t = parseRoom(testRoom), tv = validateRoom(t);
  if (t.errors.length || tv.errors.length) problems.push(`test room: ${[...t.errors, ...tv.errors].join('; ')}`);
  if (!tv.doorsReached.east) problems.push('test room door east not reached');
  // INTEGRATOR R3: the test room's east door now leads to test2, so validate the connected pair
  const tw = validateWorld({ test: t, test2: parseRoom(test2Room) });
  if (tw.errors.length) problems.push(`test room world: ${tw.errors.join('; ')}`);
  // a valid two-room world (paired doors), then broken variants that MUST fail
  const A = () => roomDef('a', 40, 23, { edit: (set) => { for (let y = 18; y <= 20; y++) set(39, y, '.'); }, markers: [{ type: 'door', id: 'east', x: 39, y: 21, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] });
  const B = () => roomDef('b', 48, 24, { sx: 8.5, sy: 22, edit: (set) => { for (let y = 19; y <= 21; y++) set(0, y, '.'); }, markers: [{ type: 'door', id: 'west', x: 0, y: 22, h: 3, side: 'left', to: { room: 'a', door: 'east' } }] });
  const world = (a, b) => validateWorld({ a: parseRoom(a), b: parseRoom(b) });
  const good = world(A(), B());
  if (good.errors.length) problems.push(`valid pair rejected: ${good.errors.join('; ')}`);
  const cases = {
    'spawn in a solid': () => world({ ...A(), markers: [{ type: 'spawn', id: 'start', x: 4.5, y: 22 }, ...A().markers.slice(1)] }, B()),
    'room 22 tall': () => world({ ...A(), tiles: A().tiles.slice(1) }, B()),
    'boss arena 41x23': () => validateWorld({ boss: parseRoom(roomDef('boss', 41, 23, { kind: 'boss' })) }),
    'door walled off': () => world(roomDef('a', 40, 23, { edit: (set) => { for (let y = 18; y <= 20; y++) set(39, y, '.'); for (let y = 2; y <= 20; y++) set(34, y, '#'); }, markers: A().markers.slice(1) }), B()),
    'door too high to reach': () => world(roomDef('a', 40, 30, { edit: (set) => { for (let y = 4; y <= 6; y++) set(39, y, '.'); }, markers: [{ type: 'door', id: 'east', x: 39, y: 7, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] }), B()),
    'door high above a wide shaft': () => world(roomDef('a', 40, 30, { edit: (set) => { for (let y = 4; y <= 6; y++) set(39, y, '.'); for (let y = 7; y < 28; y++) set(32, y, '#'); }, markers: [{ type: 'door', id: 'east', x: 39, y: 7, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] }), B()),
    'door not on its edge': () => world({ ...A(), markers: [{ type: 'door', id: 'east', x: 30, y: 21, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] }, B()),
    'exit not paired': () => world(A(), { ...B(), markers: [B().markers[0], { ...B().markers[1], to: { room: 'a', door: 'nowhere' } }] }),
    'exit to unknown room': () => world({ ...A(), markers: [A().markers[0], { ...A().markers[1], to: { room: 'zz', door: 'west' } }] }, B()),
    'paired doors on the same side': () => world(A(), { ...B(), markers: [B().markers[0], { ...B().markers[1], side: 'right' }] }),
    'up door (top edge is solid)': () => world({ ...A(), markers: [...A().markers, { type: 'door', id: 'top', x: 20, y: 0, h: 3, side: 'up', to: { room: 'b', door: 'west' } }] }, B()),
  };
  // each broken room must fail for its own reason (the expected error text), not by accident
  const why = { 'spawn in a solid': /inside a solid|no room for/, 'room 22 tall': /tall, minimum 23/, 'boss arena 41x23': /boss rooms are exactly/,
    'door walled off': /not reachable/, 'door too high to reach': /not reachable/, 'door high above a wide shaft': /not reachable/, 'door not on its edge': /not on the right edge/,
    'exit not paired': /not paired|no door or spawn/, 'exit to unknown room': /unknown room/, 'paired doors on the same side': /expected right|expected left/, 'up door (top edge is solid)': /up doors cannot be used/ };
  const notCaught = [];
  for (const [name, fn] of Object.entries(cases)) { const r = fn(); if (!r.errors.some((e) => why[name].test(e))) notCaught.push(`${name} (${r.errors.join(' | ') || 'no errors'})`); }
  const shaftOk = world(roomDef('a', 40, 30, { edit: (set) => { for (let y = 4; y <= 6; y++) set(39, y, '.'); for (let y = 7; y < 28; y++) set(34, y, '#'); set(34, 27, '.'); set(34, 26, '.'); }, markers: [{ type: 'door', id: 'east', x: 39, y: 7, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] }), B());
  if (shaftOk.errors.length) problems.push(`a door above a 4-tile shaft was rejected: ${shaftOk.errors.join('; ')}`);
  const boss = validateWorld({ boss: parseRoom(roomDef('boss', 40, 23, { kind: 'boss' })) });
  if (boss.errors.length) problems.push(`a 40x23 boss arena was rejected: ${boss.errors.join('; ')}`);
  if (problems.length) fail('room-validate', problems.join('; '));
  else if (notCaught.length) fail('room-validate', `CONTROL PASSED (broken room accepted): ${notCaught.join(', ')}`);
  else pass('room-validate', `test room valid and its east door reachable; a paired two-room world and a 40x23 boss arena pass; all ${Object.keys(cases).length} broken rooms rejected (${Object.keys(cases).join(', ')})`);
}

// ---- 3. Bake outputs: chunks cover every painted pixel, planes, markers, collision, determinism ---------------
{
  const room = parseRoom(testRoom);
  const b1 = bakeRoom(room, 7), b2 = bakeRoom(room, 7);
  const problems = [];
  if (b1.collision !== room.map) problems.push('collision is not the room map');
  if (b1.planes.length !== LAYER_COUNT) problems.push(`${b1.planes.length} plane descriptors (want ${LAYER_COUNT})`);
  const far1 = b1.planes[1];
  if (far1.w !== Math.ceil((room.pxW - VIEW_W) * far1.kx) + VIEW_W) problems.push(`FAR1 extent ${far1.w} wrong`);
  if (!b1.markers.doors.length || !b1.markers.spawns.start) problems.push('markers missing doors or the start spawn');
  if (JSON.stringify(b1.chunks) !== JSON.stringify(b2.chunks)) problems.push('chunk list differs between two bakes');
  const uncovered = (chunks) => {
    let n = 0;
    for (const L of b1.layers) {
      const cs = chunks.filter((c) => c.layer === L.layer);
      for (let y = 0; y < L.buf.h; y++) for (let x = 0; x < L.buf.w; x++) {
        if (!L.buf.color[(y * L.buf.w + x) * 4 + 3]) continue;
        const wx = L.x + x, wy = L.y + y;
        if (!cs.some((c) => wx >= c.x && wx < c.x + c.w && wy >= c.y && wy < c.y + c.h)) n++;
      }
    }
    return n;
  };
  // surface painter hook: called once per plane with the plane's tile mask; its pixels survive into the bake
  const calls = [];
  registerSurfacePainter('play', (buf, c) => { calls.push(`play:${c.mask.filter(Boolean).length}`); buf.set(40, 40, 0xffffff, 1, 9, 0); });
  registerSurfacePainter('back', (buf, c) => { calls.push(`back:${c.mask.filter(Boolean).length}`); });
  const b3 = bakeRoom(room, 7);
  registerSurfacePainter('play', null); registerSurfacePainter('back', null);
  const playL = b3.layers.find((L) => L.layer === 4);
  const tilesPlay = room.map.kinds.filter((k) => k !== 0).length, tilesBack = room.back.filter(Boolean).length;
  if (calls.join() !== `play:${tilesPlay},back:${tilesBack}`) problems.push(`surface painters called ${calls.join()} (want play:${tilesPlay},back:${tilesBack})`);
  if (playL.buf.colorAt(40, 40) !== 0xffffff) problems.push('the surface painter pixel did not survive the bake');
  const b4 = bakeRoom(room, 7);
  if (b4.layers.find((L) => L.layer === 4).buf.colorAt(40, 40) === 0xffffff) problems.push('CONTROL: an unregistered surface painter still painted');
  const u = uncovered(b1.chunks), ctl = uncovered(b1.chunks.slice(1));
  if (problems.length) fail('bake-outputs', problems.join('; '));
  else if (u) fail('bake-outputs', `${u} painted pixels outside every chunk`);
  else if (!ctl) fail('bake-outputs', 'CONTROL PASSED: dropping a chunk left no pixel uncovered');
  else pass('bake-outputs', `${b1.chunks.length} chunks cover every painted pixel of ${b1.layers.length} layers (drop-one control left ${ctl} uncovered); ${b1.planes.length} plane descriptors; markers grouped; collision = room map; deterministic; registerSurfacePainter called once per plane with its tile mask (unregistered control paints nothing)`);
}

// ---- 4. Camera clamp: the rendered view never shows outside the room (shake, kicks, zones, arena) -------------
{
  const run = (unclamped) => {
    const rng = createRng(77);
    let outside = 0, frac = 0, samples = 0;
    for (const [rw, rh] of [[1280, 368], [640, 368], [480, 300], [2400, 1200], [656, 360]]) {
      const cam = createCamera({ seed: 3 });
      cam.setBounds(0, 0, rw, rh);
      cam.setZones([{ mode: 'offset', x: 0, y: 0, w: rw / 2, h: rh, ox: -80, oy: -60 }, { mode: 'vista', x: rw / 2, y: 0, w: rw / 4, h: rh, px: rw + 300, py: -200 }]);
      let x = rw / 2, y = rh / 2; cam.snapTo(x, y);
      for (let t = 0; t < 4000; t++) {
        x += rng.range(-9, 9); y += rng.range(-7, 7);
        if (rng.chance(0.01)) { x = rng.range(-200, rw + 200); y = rng.range(-200, rh + 200); }
        if (rng.chance(0.03)) cam.shake(rng.float());
        if (rng.chance(0.02)) cam.kick(rng.range(-6, 6), rng.range(-6, 6));
        if (t === 1000) cam.lockArena(rw / 2 - 320, rh / 2 - 184, 640, 368);
        if (t === 2000) cam.unlockArena();
        cam.follow({ cx: x, feetY: y, vx: 0, vy: rng.range(-400, 400), facing: rng.chance(0.5) ? 1 : -1, grounded: rng.chance(0.5), landed: false, lookY: rng.int(-1, 1), idle: rng.chance(0.3) });
        for (const a of [0, 0.5, 1]) {
          let vx, vy;
          if (unclamped) { vx = cam.px + (cam.x - cam.px) * a + cam.shakeOffset(1) + Math.round(cam.kickX); vy = cam.py + (cam.y - cam.py) * a + cam.shakeOffset(2) + Math.round(cam.kickY); }
          else { const v = cam.view(a); vx = v.x; vy = v.y; }
          samples++;
          const okX = rw <= VIEW_W ? Math.abs(vx - (rw - VIEW_W) / 2) < 1e-9 : vx >= -1e-9 && vx + VIEW_W <= rw + 1e-9;
          const okY = rh <= VIEW_H ? Math.abs(vy - (rh - VIEW_H) / 2) < 1e-9 : vy >= -1e-9 && vy + VIEW_H <= rh + 1e-9;
          if (!okX || !okY) outside++;
          const s = cam.shakeOffset(1);
          if (s !== Math.round(s)) frac++;
        }
      }
    }
    return { outside, frac, samples };
  };
  const real = run(false), ctl = run(true);
  if (real.outside) fail('camera-clamp', `the rendered view left the room on ${real.outside} of ${real.samples} samples`);
  else if (real.frac) fail('camera-clamp', `${real.frac} shake offsets were not whole pixels`);
  else if (!ctl.outside) fail('camera-clamp', 'CONTROL PASSED: the unclamped (shaken) view never left the room');
  else pass('camera-clamp', `${real.samples} view samples over 5 room sizes (smaller rooms centred) with random walks, teleports, shakes, kicks, zones and an arena lock: never outside; shake whole-pixel; unclamped control left the room ${ctl.outside} times`);
}

// ---- 5. Look-ahead commitment, platform snapping, look up/down, arena lock ------------------------------------
{
  const problems = [];
  const T = CAMERA_DEFAULTS;
  // commitment: a short reversal does not flip; travel >= flipAfter does
  {
    const cam = createCamera(); cam.setBounds(0, 0, 8000, 368); cam.snapTo(1000, 180);
    let x = 1000; const tg = (fx) => cam.follow({ cx: fx, feetY: 300, vx: 0, facing: 1, grounded: true });
    for (let i = 0; i < 100; i++) tg(x += 2);
    for (let i = 0; i < (T.flipAfter - 4) / 2; i++) tg(x -= 2);
    const short = cam.lookDir;
    for (let i = 0; i < 4; i++) tg(x -= 2);
    const long = cam.lookDir;
    if (short !== 1) problems.push(`look-ahead flipped after ${T.flipAfter - 4} px of reverse travel`);
    if (long !== -1) problems.push(`look-ahead did not flip after ${T.flipAfter} px of reverse travel`);
    // facing alone (turning on the spot) never flips
    const c2 = createCamera(); c2.setBounds(0, 0, 8000, 368); c2.snapTo(1000, 180);
    for (let i = 0; i < 60; i++) c2.follow({ cx: 1000, feetY: 300, vx: 0, facing: i % 2 ? -1 : 1, grounded: true });
    if (c2.lookDir !== 1) problems.push('turning on the spot flipped the look-ahead');
  }
  // platform snapping: a hop inside the band never moves the camera vertically; a full jump past the band does
  {
    const hop = (height) => {
      const cam = createCamera(); cam.setBounds(0, 0, 4000, 2000); cam.snapTo(1000, 1000 - 40);
      for (let i = 0; i < 120; i++) cam.follow({ cx: 1000, feetY: 1000, vx: 0, facing: 1, grounded: true });
      const y0 = cam.y; let moved = 0;
      for (let i = 0; i <= 40; i++) { const f = 1000 - height * Math.sin(Math.PI * i / 40); cam.follow({ cx: 1000, feetY: f, vx: 0, vy: 0, facing: 1, grounded: i === 0 || i === 40, landed: i === 40 }); moved = Math.max(moved, Math.abs(cam.y - y0)); }
      return moved;
    };
    const small = hop(34), big = hop(68 + 45);
    if (small > 1e-9) problems.push(`a 34 px hop moved the camera ${small.toFixed(2)} px vertically`);
    if (big < 1) problems.push(`a 113 px jump (past the ${T.vWindow[0]} px band) did not move the camera`);
    // landing on a higher platform retargets
    const cam = createCamera(); cam.setBounds(0, 0, 4000, 2000); cam.snapTo(1000, 960);
    for (let i = 0; i < 60; i++) cam.follow({ cx: 1000, feetY: 1000, vx: 0, facing: 1, grounded: true });
    for (let i = 0; i < 200; i++) cam.follow({ cx: 1000, feetY: 940, vx: 0, facing: 1, grounded: true, landed: i === 0 });
    if (Math.abs(cam.y - (940 + T.groundOffset - VIEW_H / 2)) > 0.5) problems.push(`after landing 60 px higher the camera y is ${cam.y.toFixed(1)} (want ${940 + T.groundOffset - VIEW_H / 2})`);
    // fast fall leads the fall downward
    const cf = createCamera(); cf.setBounds(0, 0, 4000, 4000); cf.snapTo(1000, 960);
    for (let i = 0; i < 30; i++) cf.follow({ cx: 1000, feetY: 1000 + i * 7, vx: 0, vy: 420, facing: 1, grounded: false });
    if (!cf.leadingFall || cf.anchorY !== 1000 + 29 * 7 + T.fallLook) problems.push('a fast fall did not lead the camera downward');
  }
  // look up / down: nothing before lookHoldF ticks, then toward lookShift
  {
    const cam = createCamera(); cam.setBounds(0, 0, 4000, 2000); cam.snapTo(1000, 960);
    const f = (ly) => cam.follow({ cx: 1000, feetY: 1000, vx: 0, facing: 1, grounded: true, lookY: ly, idle: true });
    for (let i = 0; i < T.lookHoldF - 1; i++) f(1);
    const before = cam.lookY;
    for (let i = 0; i < 120; i++) f(1);
    if (before !== 0) problems.push(`looked down after ${T.lookHoldF - 1} ticks`);
    if (cam.lookY !== T.lookShift) problems.push(`look down reached ${cam.lookY} (want ${T.lookShift})`);
  }
  // arena lock: view inside the arena, within bossFollow of its centre
  {
    const cam = createCamera(); cam.setBounds(0, 0, 4000, 800); cam.snapTo(300, 400);
    const A = { x: 1600, y: 200, w: 800, h: 368 };
    cam.lockArena(A.x, A.y, A.w, A.h);
    let worst = 0;
    for (let i = 0; i < 300; i++) {
      const px = 1700 + (i % 120) * 5; cam.follow({ cx: px, feetY: 540, vx: 0, facing: 1, grounded: true });
      if (i > T.arenaBlendF) { const v = cam.view(1); const off = Math.abs(v.x + VIEW_W / 2 - (A.x + A.w / 2)); worst = Math.max(worst, off); if (v.x < A.x - 1e-9 || v.x + VIEW_W > A.x + A.w + 1e-9) problems.push('arena view left the arena'); }
    }
    if (worst > T.bossFollow + 1e-9) problems.push(`arena view strayed ${worst.toFixed(1)} px from the centre (max ${T.bossFollow})`);
    if (clampAxis(5, 0, 100, 640) !== -270) problems.push('clampAxis does not centre a small room');
  }
  if (problems.length) fail('camera-behaviour', problems.join('; '));
  else pass('camera-behaviour', `look-ahead flips only after ${T.flipAfter} px of reverse travel (turning on the spot never; ${T.flipAfter - 4} px control did not flip); 34 px hop leaves y still, 113 px jump moves it; landing retargets; fast fall leads ${T.fallLook} px; look-down waits ${T.lookHoldF} f then shifts ${T.lookShift} px; arena lock stays within ±${T.bossFollow} px`);
}

// ---- 6. Door exit -> next room handshake with the real controller -----------------------------------------
{
  const problems = [];
  const defA = roomDef('a', 40, 23, { edit: (set) => { for (let y = 18; y <= 20; y++) set(39, y, '.'); }, markers: [{ type: 'door', id: 'east', x: 39, y: 21, h: 3, side: 'right', to: { room: 'b', door: 'west' } }] });
  const defB = roomDef('b', 48, 24, { sx: 8.5, sy: 22, edit: (set) => { for (let y = 19; y <= 21; y++) set(0, y, '.'); }, markers: [{ type: 'door', id: 'west', x: 0, y: 22, h: 3, side: 'left', to: { room: 'a', door: 'east' } }] });
  const rooms = { a: parseRoom(defA), b: parseRoom(defB) };
  const runCourse = (withDoor) => {
    let room = rooms.a;
    if (!withDoor) room = parseRoom({ ...defA, markers: defA.markers.filter((m) => m.type !== 'door') });
    const input = createInput({ target: null, pads: () => [] }); const bus = createEvents();
    const ctl = createPlayerController(); const s = room.spawns.start; const p = createPlayerBody(s.x, s.y); p.contacts(room.map);
    const tr = createTransition(); const cam = createCamera(); cam.setBounds(0, 0, room.pxW, room.pxH); cam.snapTo(p.x + 6, p.y - 12);
    const log = []; let loadTick = -1, beginTick = -1, endTick = -1;
    input.script.hold('right');
    for (let t = 0; t < 600; t++) {
      if (tr.inputLocked) { input.script.release('right'); } else input.script.hold('right');
      input.update(); ctl.update(p, input, room.map, DT, bus);
      if (!tr.active) { const d = findExit(room, p); if (d) { tr.begin(d); beginTick = t; } }
      const ph = tr.update();
      if (ph === 'load' && loadTick < 0) {
        loadTick = t;
        room = rooms[tr.door.to.room];
        const e = doorEntry(room, tr.door.to.door, p.w, p.h);
        p.x = e.x; p.y = e.y; p.facing = e.facing; p.rx = p.ry = 0; p.contacts(room.map);
        cam.setBounds(0, 0, room.pxW, room.pxH); cam.snapTo(p.x + 6, p.y + 28 - 40);
        tr.loaded();
        log.push(`entered ${room.id} at ${p.x},${p.y}`);
      }
      if (loadTick >= 0 && endTick < 0 && !tr.active) endTick = t;
      if (p.embeddedAny(room.map)) problems.push(`embedded at tick ${t} in ${room.id}`);
      cam.follow({ cx: p.x + 6, feetY: p.y + 28, vx: p.vx, vy: p.vy, facing: p.facing, grounded: p.grounded, landed: p.landed });
      if (endTick >= 0 && t > endTick + 30) break;
    }
    return { room, p, loadTick, beginTick, endTick, log };
  };
  const r = runCourse(true), ctl = runCourse(false);
  if (r.beginTick < 0) problems.push('never left room a through its east door');
  else {
    if (r.loadTick - r.beginTick + 1 !== 11) problems.push(`fade-out took ${r.loadTick - r.beginTick + 1} ticks (want 11, counting the tick it began)`);
    if (r.endTick - r.loadTick !== 2 + 14) problems.push(`hold + fade-in took ${r.endTick - r.loadTick} ticks (want 16)`);
    if (r.room.id !== 'b') problems.push(`ended in room ${r.room.id}`);
    if (!(r.p.x > 4 && r.p.x < 200 && r.p.grounded)) problems.push(`in room b at x ${r.p.x}, grounded ${r.p.grounded} (want walking in from the west door)`);
  }
  if (problems.length) fail('room-transition', problems.join('; '));
  else if (ctl.beginTick >= 0) fail('room-transition', 'CONTROL PASSED: a room with no door still triggered an exit');
  else pass('room-transition', `walked out of a's east door (tick ${r.beginTick}), fade-out 11 ticks, loaded b at its west door (${r.log[0]}), hold 2 + fade-in 14, kept walking in (x ${r.p.x}); never embedded; no-door control never exited`);
}

// ---- 7. DOM-free: every world module and the player controller (core.mjs scans only room/bake/camera) ----
{
  const { readdirSync } = await import('node:fs');
  // INTEGRATOR R4 (contract requests COMBAT / RENDER -> PHYS): whole words only. An identifier that merely starts
  // with a DOM name (`windowF`) is not the DOM global; `window.x`, `document.y` and the planted control still match.
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest)\b|\b(Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = [...readdirSync(join(ROOT, 'src/engine/world')).map((f) => `src/engine/world/${f}`), ...readdirSync(join(ROOT, 'src/game/player')).map((f) => `src/game/player/${f}`)].filter((f) => f.endsWith('.js'));
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  if (bad.length) fail('world-dom-free', bad.join('; '));
  else if (!FORBIDDEN.test(strip('const r = Math.random();'))) fail('world-dom-free', 'CONTROL PASSED: Math.random not flagged');
  else pass('world-dom-free', `${files.length} files (${files.map((f) => f.split('/').pop()).join(', ')}): no DOM, clock or Math.random; planted control caught`);
}

if (failed) { console.log(`world: ${failed} check(s) failed`); process.exit(1); }
console.log('world: all checks passed');
