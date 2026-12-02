// Core checks (R3 engine architect). Node only, no browser. Every check that stands for a claim
// has a negative control that MUST fail; if a control passes, the check itself is broken and
// this file fails (game-agent-harness locked practice).
//   node tools/checks/core.mjs        (tools/check.mjs runs every tools/checks/*.mjs)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import { createRng, createStreams, hash2, hashString } from '../../src/engine/core/rng.js';
import { paletteFor, REALM_SETS } from '../../src/engine/art/palette.js';
import { buildLut, snapColor, runtimePalette, lutStats } from '../../src/engine/render/lut.js';
import { registerArt, bakeArt } from '../../src/engine/art/registry.js';
import { PixelBuf } from '../../src/engine/art/pixelbuf.js';
import { MAT } from '../../src/engine/art/materials.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { Mover } from '../../src/engine/phys/mover.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import testRoom from '../../src/game/rooms/test/test_room.js';
import { createLoop, STEP } from '../../src/engine/core/loop.js';
import { createInput, ACTIONS } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const seq = (rng, n) => Array.from({ length: n }, () => rng.next());
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const bytesEq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

// ---- 1. RNG determinism (control: a different seed must differ) ------------------------------
{
  const a = seq(createRng(7), 2000), b = seq(createRng(7), 2000), c = seq(createRng(8), 2000);
  if (!same(a, b)) fail('rng-determinism', 'seed 7 gave two different sequences');
  else if (same(a, c)) fail('rng-determinism', 'CONTROL PASSED: seed 8 equals seed 7, so this check cannot see seeds');
  else pass('rng-determinism', '2000 draws identical for seed 7; seed 8 differs (control caught)');
}

// ---- 2. Fork independence (D9): drawing from one stream never changes another ---------------
{
  // keyed forks: child depends only on (parent seed, salt), never on parent draws or sibling draws
  const r1 = createRng(7), rooms1 = r1.fork('rooms'); const roomsA = seq(rooms1, 200);
  const r2 = createRng(7); seq(r2, 500); const parts = r2.fork('particles'); seq(parts, 5000); const roomsB = seq(r2.fork('rooms'), 200);
  const s1 = createStreams(7); const st1 = seq(s1.stream('room'), 200);
  const s2 = createStreams(7); seq(s2.stream('particles'), 3000); const st2 = seq(s2.stream('room'), 200);
  // control: a STATEFUL fork (child seeded from parent.next(), the old starter behaviour) must be caught
  const statefulFork = (rng, salt) => createRng(hash2(rng.next(), hashString(salt)));
  const c1 = createRng(7); const ctlA = seq(statefulFork(c1, 'rooms'), 200);
  const c2 = createRng(7); seq(c2, 1); const ctlB = seq(statefulFork(c2, 'rooms'), 200);
  const dif = seq(createStreams(8).stream('room'), 200);
  if (!same(roomsA, roomsB)) fail('rng-fork-independence', 'fork("rooms") changed after the parent and a sibling drew');
  else if (!same(st1, st2)) fail('rng-fork-independence', 'stream("room") changed after stream("particles") drew');
  else if (same(ctlA, ctlB)) fail('rng-fork-independence', 'CONTROL PASSED: a stateful fork looked independent, so this check cannot see order dependence');
  else if (same(st1, dif)) fail('rng-fork-independence', 'CONTROL PASSED: root seed 8 gave the same room stream as 7');
  else pass('rng-fork-independence', 'keyed forks and named streams unchanged by 5000 sibling/parent draws; stateful-fork control and seed-8 control caught');
}

// ---- 3. Palette self-snap at all 16 Bayer positions --------------------------------------------
{
  const selfSnapFailures = (pal, lut) => {
    let f = 0;
    for (const c of pal) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (snapColor(lut, pal, (c >> 16) & 255, (c >> 8) & 255, c & 255, x, y) !== c) f++;
    return f;
  };
  const notes = [];
  let ok = true;
  for (const set of REALM_SETS) {
    const { palette: pal, merged } = runtimePalette(paletteFor(set));
    for (const m of merged) {
      notes.push(`${set}: #${m.dropped.toString(16).padStart(6, '0')} merged into #${m.kept.toString(16).padStart(6, '0')} (OKLab ${m.dist.toFixed(4)})`);
      if (m.dist > 0.01) { ok = false; fail('palette-self-snap', `${set}: merged colours are visibly different (OKLab ${m.dist.toFixed(3)} > 0.01); fix DESIGN_LOCK`); }
    }
    const { lut, collisions } = buildLut(pal);
    if (collisions.length) { ok = false; fail('palette-self-snap', `${set}: ${collisions.length} LUT cell collisions after merging`); }
    const f = selfSnapFailures(pal, lut);
    if (f) { ok = false; fail('palette-self-snap', `${set}: ${f} (colour, Bayer position) pairs do not snap to themselves`); }
    const st = lutStats(lut);
    if (!(st.ditherPct > 0)) { ok = false; fail('palette-self-snap', `${set}: no LUT cell dithers (ditherPct ${st.ditherPct}); the dead zone ate the dither`); }
    // control A: a colour off the palette must NOT snap to itself
    let off = -1;
    for (let i = 0; i + 1 < pal.length && off < 0; i++) {
      const a = pal[i], b = pal[i + 1];
      const mid = (((((a >> 16) & 255) + ((b >> 16) & 255)) >> 1) << 16) | (((((a >> 8) & 255) + ((b >> 8) & 255)) >> 1) << 8) | (((a & 255) + (b & 255)) >> 1);
      if (!pal.includes(mid)) off = mid;
    }
    const offSelf = [0, 1, 2, 3].every((x) => snapColor(lut, pal, (off >> 16) & 255, (off >> 8) & 255, off & 255, x, 0) === off);
    if (offSelf) { ok = false; fail('palette-self-snap', `${set}: CONTROL PASSED: off-palette #${off.toString(16)} snapped to itself`); }
    // control B: without pinning and with no dead zone, quantisation flips must be detected
    const ctl = buildLut(pal, { pin: false, deadZone: 0 }).lut;
    if (selfSnapFailures(pal, ctl) === 0) { ok = false; fail('palette-self-snap', `${set}: CONTROL PASSED: unpinned dead-zone-0 LUT showed no flips, so this check cannot see flips`); }
  }
  if (ok) pass('palette-self-snap', `${REALM_SETS.join(', ')}: every colour snaps to itself at all 16 Bayer positions; dither still on; off-palette and unpinned-LUT controls caught`);
  for (const n of notes) console.log(`  note: ${n}`);
}

// ---- 4. palette.js is generated from DESIGN_LOCK.json and up to date ---------------------------
{
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'gen-palette.mjs'), '--check'], { encoding: 'utf8' });
  if (r.status !== 0) fail('palette-generated', (r.stderr || r.stdout).trim());
  else pass('palette-generated', 'src/engine/art/palette.js matches DESIGN_LOCK.json');
}

// ---- 5. Art bake determinism (control: a different seed must differ) ---------------------------
{
  registerArt({
    id: 'check.noise', kind: 'fixture', size: { w: 24, h: 24 },
    bake(_p, rng) {
      const b = new PixelBuf(24, 24, MAT.STONE);
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (rng.chance(0.7)) b.set(x, y, rng.int(0, 0xffffff), MAT.STONE, rng.int(0, 8), 0);
      b.deriveNormals();
      return b;
    },
  });
  const a = bakeArt('check.noise', {}, 7), b = bakeArt('check.noise', {}, 7), c = bakeArt('check.noise', {}, 8);
  const room = parseRoom(testRoom);
  const r1 = bakeRoom(room, 7), r2 = bakeRoom(room, 7), r3 = bakeRoom(room, 8);
  const layersEq = (x, y) => x.layers.length === y.layers.length && x.layers.every((L, i) => bytesEq(L.buf.color, y.layers[i].buf.color) && bytesEq(L.buf.data, y.layers[i].buf.data));
  if (!bytesEq(a.color, b.color) || !bytesEq(a.data, b.data)) fail('art-bake-determinism', 'check.noise baked differently twice with seed 7');
  else if (!layersEq(r1, r2)) fail('art-bake-determinism', 'test room baked differently twice with seed 7');
  else if (bytesEq(a.color, c.color)) fail('art-bake-determinism', 'CONTROL PASSED: check.noise seed 8 equals seed 7');
  else if (layersEq(r1, r3)) fail('art-bake-determinism', 'CONTROL PASSED: test room seed 8 equals seed 7');
  else pass('art-bake-determinism', `piece and room (${r1.layers.length} layers, ${r1.stats.tiles} tiles) byte-identical for seed 7; seed 8 differs for both (controls caught)`);
}

// ---- 6. Mover random walk never ends a tick inside a solid --------------------------------------
{
  const walk = (noclip) => {
    const rng = createRng(1234);
    const map = new Tilemap(40, 23, { bottom: TK.SOLID });
    for (let x = 0; x < 40; x++) { map.set(x, 22, TK.SOLID, MAT.STONE); map.set(x, 0, TK.SOLID, MAT.STONE); }
    for (let i = 0; i < 60; i++) map.set(rng.int(1, 38), rng.int(2, 20), TK.SOLID, MAT.STONE);
    for (let i = 0; i < 12; i++) { const x = rng.int(1, 34), y = rng.int(12, 20); for (let k = 0; k < 5; k++) if (map.kindAt(x + k, y) === TK.EMPTY) map.set(x + k, y, TK.ONEWAY, MAT.WOOD); }
    const m = new Mover({ x: 40, y: 300, w: 12, h: 28 });
    m.noclip = noclip;
    if (!noclip) m.depenetrate(map, 64);
    let inside = 0, firstTick = -1, oneWayLandings = 0;
    const dt = 1 / 60;
    for (let t = 0; t < 5000; t++) {
      if (t % 20 === 0) m.vx = rng.range(-300, 300);
      if (rng.chance(0.03)) m.vy = -rng.range(250, 700);
      if (rng.chance(0.01)) m.dropThrough = 12;
      m.vy = Math.min(m.vy + 1700 * dt, 560);
      if (m.moveX(map, m.vx * dt)) m.vx = 0;
      if (m.moveY(map, m.vy * dt, 6, Math.sign(m.vx) || 1)) m.vy = 0;
      if (m.dropThrough > 0) m.dropThrough--;
      m.contacts(map);
      if (m.onOneWay) oneWayLandings++;
      if (m.embedded(map)) { inside++; if (firstTick < 0) firstTick = t; }
      if (noclip && (m.y > 500 || m.y < -200 || m.x < -200 || m.x > 900)) { m.x = 40 + rng.int(0, 500); m.y = rng.int(0, 300); }
    }
    return { inside, firstTick, oneWayLandings };
  };
  const real = walk(false), ctl = walk(true);
  if (real.inside) fail('mover-random-walk', `inside a solid on ${real.inside} of 5000 ticks (first at tick ${real.firstTick})`);
  else if (!ctl.inside) fail('mover-random-walk', 'CONTROL PASSED: the no-collision mover was never caught inside a solid');
  else if (!real.oneWayLandings) fail('mover-random-walk', 'the walk never stood on a one-way platform (one-way path untested)');
  else pass('mover-random-walk', `5000 ticks, never inside a solid, ${real.oneWayLandings} ticks on one-ways; no-collision control caught inside on ${ctl.inside} ticks (first at ${ctl.firstTick})`);
}

// ---- 7. Room format v1 validation ----------------------------------------------------------------
{
  const r = parseRoom(testRoom);
  const small = parseRoom({ ...testRoom, id: 'small', tiles: testRoom.tiles.map((row) => row.slice(0, 30)), back: undefined, markers: [] });
  if (r.errors.length) fail('room-format', `test room: ${r.errors.join('; ')}`);
  else if (!small.errors.some((e) => /wide/.test(e))) fail('room-format', 'CONTROL PASSED: a 30-tile-wide room was accepted (WORLD_BIBLE §5 minimum is 40)');
  else pass('room-format', `test room valid (${r.w}x${r.h} tiles, ${r.markers.length} markers); 30-wide control rejected`);
}

// ---- 8. DOM-free modules stay DOM-free and clock-free -------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|WebGL2?RenderingContext|HTMLCanvasElement|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const list = (d) => { const p = join(ROOT, d); try { return statSync(p).isDirectory() ? readdirSync(p, { recursive: true }).map((f) => join(d, String(f))).filter((f) => f.endsWith('.js')) : [d]; } catch { return []; } };
  const files = [
    'src/engine/core/rng.js', 'src/engine/core/math.js', 'src/engine/core/events.js',
    ...list('src/engine/art'), ...list('src/engine/anim'), ...list('src/engine/phys'),
    ...list('src/engine/world'),   // R3 FIXER: every world module (ARCHITECTURE §2.1 "any later world module")
    'src/engine/render/lut.js', 'src/engine/render/layers.js', 'src/engine/render/lights.js', 'src/engine/render/shading.js', 'src/engine/render/look.js',
    ...list('src/game/rooms'),
  ].filter((f, i, a) => a.indexOf(f) === i && list(f).length);
  const ALLOW = /\/\/ dom-ok\b/; // a rig rasteriser that only writes PixelBufs may opt out per line (ARCHITECTURE §5)
  const bad = [];
  for (const f of files) {
    const lines = strip(readFileSync(join(ROOT, f), 'utf8')).split('\n');
    const raw = readFileSync(join(ROOT, f), 'utf8').split('\n');
    lines.forEach((l, i) => { if (FORBIDDEN.test(l) && !ALLOW.test(raw[i] ?? '')) bad.push(`${relative(ROOT, join(ROOT, f))}:${i + 1}: ${l.trim()}`); });
  }
  const control = FORBIDDEN.test(strip('const r = Math.random();')) && FORBIDDEN.test(strip('document.body'));
  const commentOnly = FORBIDDEN.test(strip('// never Math.random here'));
  if (bad.length) fail('dom-free', `${bad.length} forbidden uses:\n  ${bad.slice(0, 12).join('\n  ')}`);
  else if (!control) fail('dom-free', 'CONTROL PASSED: Math.random / document in code were not flagged');
  else if (commentOnly) fail('dom-free', 'a comment mentioning Math.random was flagged (strip is broken)');
  else pass('dom-free', `${files.length} DOM-free files: no DOM, clock or Math.random; planted Math.random/document control caught`);
}

// ---- 9. Loop: step(n) is exact, pause holds, hitstop and timeScale behave -----------------------
{
  const mk = () => {
    let cb = null, t = 0;
    const calls = { update: 0, frozen: 0, render: 0, dts: [], alphas: [] };
    const loop = createLoop({
      update(dt) { calls.update++; calls.dts.push(dt); }, frozen() { calls.frozen++; }, render(a) { calls.render++; calls.alphas.push(a); },
      now: () => t, raf: (f) => { cb = f; return 1; }, caf: () => { cb = null; },
    });
    const frame = (ms) => { t += ms; const f = cb; cb = null; if (f) f(t); };
    return { loop, calls, frame };
  };
  const problems = [];
  // step(n) while the real-time loop runs: exactly n ticks, one render at alpha 1, paused afterwards
  {
    const { loop, calls, frame } = mk();
    loop.start(); frame(16.67); frame(16.67);
    const before = calls.update;
    loop.step(30); frame(100); frame(100);
    if (calls.update - before !== 30) problems.push(`step(30) ran ${calls.update - before} ticks`);
    if (!loop.paused) problems.push('step() did not leave the loop paused');
    // control: a loop left running after step (the bug step() must prevent) gains extra ticks; the same count must see it
    const b2 = calls.update; loop.step(10); loop.pause(false); frame(16.67); frame(16.67);
    if (calls.update - b2 === 10) problems.push('CONTROL PASSED: a loop left running after step(10) was not caught');
  }
  // real time: 60 frames at 60 Hz -> 60 ticks; a 250 ms hitch is capped at 5 ticks; pause holds
  {
    const { loop, calls, frame } = mk();
    loop.start(); frame(16.67);
    const b = calls.update; for (let i = 0; i < 60; i++) frame(16.67 + (i % 3) * 0.4);
    if (calls.update - b !== 60) problems.push(`60 frames at 60 Hz ran ${calls.update - b} ticks`);
    const h = calls.update; frame(250);
    if (calls.update - h !== 5) problems.push(`a 250 ms hitch ran ${calls.update - h} ticks (cap 5)`);
    loop.pause(true); const p = calls.update; for (let i = 0; i < 20; i++) frame(16.67);
    if (calls.update !== p) problems.push('ticks ran while paused');
    loop.pause(false); for (let i = 0; i < 10; i++) frame(16.67);
    if (calls.update - p < 9) problems.push('ticks did not resume after pause(false)');
  }
  // hitstop: frozen replaces update; control: no hitstop -> all updates
  {
    const { loop, calls } = mk();
    loop.hitstop(3); loop.step(5);
    if (calls.update !== 2 || calls.frozen !== 3) problems.push(`hitstop(3)+step(5): ${calls.update} updates, ${calls.frozen} frozen`);
    if (loop.tick !== 5) problems.push(`tick advanced ${loop.tick} during hitstop, expected 5`);
    const c = mk(); c.loop.step(5); if (c.calls.frozen !== 0) problems.push('CONTROL: frozen ran without hitstop');
  }
  // timeScale scales dt (deterministic slow motion under step)
  {
    const { loop, calls } = mk();
    loop.timeScale = 0.25; loop.step(1); loop.timeScale = 1; loop.step(1);
    if (Math.abs(calls.dts[0] - STEP * 0.25) > 1e-12 || Math.abs(calls.dts[1] - STEP) > 1e-12) problems.push(`timeScale dts ${calls.dts}`);
  }
  if (problems.length) fail('loop', problems.join('; '));
  else pass('loop', 'step(n) exact and pausing (left-running control caught); 60 Hz = 1 tick/frame; hitch capped at 5; pause holds; hitstop and timeScale behave');
}

// ---- 10. Input: tap latch, hold for n ticks, buffer/consume, real key latch ---------------------
{
  const problems = [];
  const inp = createInput({ target: null, pads: () => [] });
  inp.script.tap('jump'); inp.update();
  if (!inp.pressed('jump') || !inp.down('jump')) problems.push('tap: not pressed on the next tick');
  inp.update();
  if (inp.down('jump') || !inp.released('jump')) problems.push('tap: still down (or not released) a tick later');
  for (let i = 0; i < 3; i++) inp.update();
  if (inp.age('jump') !== 4 || !inp.buffered('jump', 6)) problems.push(`buffer: age ${inp.age('jump')} not buffered within 6`);
  inp.consume('jump');
  if (inp.buffered('jump', 6)) problems.push('consume did not clear the buffer');
  inp.script.tap('attack'); for (let i = 0; i < 8; i++) inp.update();
  if (inp.buffered('attack', 6)) problems.push('CONTROL PASSED: a press 7 ticks old counted as buffered within 6');
  inp.script.hold('right', 3); let downTicks = 0; for (let i = 0; i < 6; i++) { inp.update(); if (inp.down('right')) downTicks++; }
  if (downTicks !== 3) problems.push(`hold(right, 3) was down for ${downTicks} ticks`);
  inp.script.hold('left'); for (let i = 0; i < 5; i++) inp.update();
  if (!inp.down('left')) problems.push('hold(left) without ticks released by itself');
  inp.script.release('left'); inp.update();
  if (inp.down('left') || inp.axisX() !== 0) problems.push('release(left) did not release');
  // a real key pressed and released between two ticks is latched
  const target = new EventTarget();
  const key = (type, code) => { const e = new Event(type); Object.assign(e, { code, key: code }); target.dispatchEvent(e); };
  const kin = createInput({ target, pads: () => [] });
  key('keydown', 'Space'); key('keyup', 'Space'); kin.update();
  if (!kin.pressed('jump')) problems.push('a sub-tick key tap was lost (no latch)');
  kin.update(); if (kin.down('jump')) problems.push('a latched key tap stayed down');
  key('keydown', 'KeyZ'); kin.update(); kin.update(); if (!kin.down('jump')) problems.push('a held key was not down');
  key('keyup', 'KeyZ'); kin.update(); if (kin.down('jump')) problems.push('a released key stayed down');
  const noKey = createInput({ target: new EventTarget(), pads: () => [] }); noKey.update();
  if (noKey.down('jump')) problems.push('CONTROL PASSED: jump down with no key event');
  let threw = false; try { inp.down('fly'); } catch { threw = true; }
  if (!threw) problems.push('unknown action did not throw');
  if (ACTIONS.length !== 14) problems.push(`ACTIONS has ${ACTIONS.length} entries (HARNESS lists 14)`);
  if (problems.length) fail('input', problems.join('; '));
  else pass('input', 'tap, hold(n), hold/release, buffer age and consume, sub-tick key latch; stale-buffer and no-key controls caught');
}

// ---- 11. Events: listener throw does not leak depth; recursion is bounded; typos throw ------------
{
  const problems = [];
  const bus = createEvents();
  bus.on('hit', () => { throw new Error('boom'); });
  for (let i = 0; i < 40; i++) { try { bus.emit('hit', 1, 2, 3); } catch {} }
  let n = 0; bus.on('x:chain', (k) => { n++; if (k > 0) bus.emit('x:chain', k - 1); });
  try { bus.emit('x:chain', 30); } catch (e) { problems.push(`31-deep chain threw after 40 listener throws: ${e.message}`); }
  if (n !== 31) problems.push(`chain ran ${n} listeners, expected 31`);
  let deep = false; try { bus.emit('x:chain', 40); } catch { deep = true; }
  if (!deep) problems.push('unbounded recursion did not throw');
  let typo = false; try { bus.emit('player:jmup'); } catch { typo = true; }
  if (!typo) problems.push('an unknown event name did not throw');
  if (problems.length) fail('events', problems.join('; '));
  else pass('events', 'depth survives throwing listeners; 31-deep chain ok, 41-deep throws; unknown names throw');
}

// ---- 12. Every export ARCHITECTURE.md names exists ------------------------------------------------
{
  const want = {
    'src/engine/core/rng.js': ['hashString', 'hash2', 'hash3', 'hash4', 'hashInts', 'saltOf', 'rand01', 'vnoise', 'fbm', 'createRng', 'createStreams'],
    'src/engine/core/math.js': ['clamp', 'clamp01', 'lerp', 'invLerp', 'smoothstep', 'sign', 'approach', 'roundSym', 'dampK', 'wrapAngle', 'DEG', 'overlaps', 'hexToInt', 'intToHex', 'rgbOf', 'rgb01', 'packRGBA', 'oklab', 'oklch', 'fnv1aHex'],
    'src/engine/core/loop.js': ['HZ', 'STEP', 'createLoop'],
    'src/engine/core/input.js': ['ACTIONS', 'DEFAULT_KEYS', 'DEFAULT_PAD', 'createInput'],
    'src/engine/core/events.js': ['EVENTS', 'createEvents'],
    'src/engine/core/debug.js': ['createDebugHandle', 'parseFlags', 'DEV_SEED'],
    'src/engine/art/pixelbuf.js': ['PixelBuf', 'bulge'],
    'src/engine/art/palette.js': ['PALETTE_SETS', 'RAMPS', 'LIGHT_RECIPES', 'FOG_RECIPES', 'RESERVED_HUES', 'HERO_OUTLINE', 'REALM_SETS', 'ramp', 'rampAt', 'rampColors', 'paletteFor', 'hex'],
    'src/engine/art/materials.js': ['MATF', 'MAT', 'defineMaterial', 'materialDef', 'materialTable'],
    'src/engine/art/registry.js': ['registerArt', 'bakeArt', 'bakeArtCached', 'clearArtCache', 'getArt', 'hasArt', 'artIds', 'refRectFor', 'artLight'],
    'src/engine/render/layers.js': ['LAYER', 'LAYER_COUNT', 'LAYER_NAMES', 'DEFAULT_PARALLAX', 'VIEW_W', 'VIEW_H', 'MARGIN', 'TARGET_W', 'TARGET_H', 'TILE', 'layerCamInt', 'layerExtent'],
    'src/engine/render/lut.js': ['LUT_SIZE', 'BAYER4', 'LUT_DEFAULTS', 'lutCell', 'buildLut', 'snapColor', 'runtimePalette', 'lutStats', 'paletteKey'],
    'src/engine/render/atlas.js': ['ShelfPacker', 'createAtlas'],
    'src/engine/phys/tilemap.js': ['TILE', 'TK', 'Tilemap'],
    'src/engine/phys/mover.js': ['Mover'],
    'src/engine/world/room.js': ['ROOM_RULES', 'matId', 'parseRoom', 'resolveEnv'],
    'src/engine/world/bake.js': ['bakeRoom', 'registerTilePainter'],
    'src/engine/world/camera.js': ['CAMERA_DEFAULTS', 'createCamera'],
  };
  const missing = [];
  for (const [f, names] of Object.entries(want)) {
    const m = await import(join(ROOT, f));
    for (const n of names) if (!(n in m)) missing.push(`${f}: ${n}`);
  }
  const protoWant = { PixelBuf: ['inside', 'covered', 'heightAt', 'materialAt', 'colorAt', 'set', 'put', 'clear', 'reset', 'emissive', 'fill', 'rect', 'ellipse', 'line', 'capsule', 'poly', 'deriveNormals', 'outline', 'blit', 'bounds', 'isEmpty', 'toTransfer'],
    Tilemap: ['kindAt', 'matAt', 'set', 'solidAt', 'rectSolid', 'rectHas', 'hazardIn', 'oneWayTopAt', 'groundBelow', 'raycast'],
    Mover: ['collideAt', 'oneWayUnder', 'moveX', 'moveY', 'contacts', 'depenetrate', 'embedded'] };
  const protos = { PixelBuf, Tilemap, Mover };
  for (const [c, ms] of Object.entries(protoWant)) for (const n of ms) if (typeof protos[c].prototype[n] !== 'function') missing.push(`${c}.prototype.${n}`);
  const ctl = await import(join(ROOT, 'src/engine/core/rng.js'));
  if (missing.length) fail('exports', `missing: ${missing.join(', ')}`);
  else if ('notAnExport' in ctl) fail('exports', 'CONTROL PASSED: a made-up name was found');
  else pass('exports', `${Object.values(want).flat().length} module exports and ${Object.values(protoWant).flat().length} methods named in ARCHITECTURE.md exist (renderer/debug runtime API is checked in the browser by determinism.mjs)`);
}

if (failed) { console.log(`core: ${failed} check(s) failed`); process.exit(1); }
console.log('core: all checks passed');
