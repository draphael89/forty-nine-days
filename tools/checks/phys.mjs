// PHYS checks: player tuning vs DESIGN_LOCK, the DERIVED jump numbers from a 60 Hz simulation of
// the real controller, collision random walk, one-way platforms, dash, wall slide/stick/jump,
// corner correction, auto-mantle, moving solids, hit/hurt boxes, verlet stability, particles,
// and the animator's state names. Node only. Every check that stands for a claim carries a
// negative control that MUST fail; a control that passes fails the check. Owner: PHYS.
//   node tools/checks/phys.mjs        (tools/check.mjs runs every tools/checks/*.mjs)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRng } from '../../src/engine/core/rng.js';
import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { Mover } from '../../src/engine/phys/mover.js';
import { Solid } from '../../src/engine/phys/solids.js';
import { createHitSystem, TEAM } from '../../src/engine/phys/hitbox.js';
import { createVerlet, makeRope, makeChain, makeBanner, STICK } from '../../src/engine/phys/verlet.js';
import { createParticles, PRESETS, PCOL } from '../../src/engine/phys/particles.js';
import { TUNING, TUNING_SOURCE, tuningAt } from '../../src/game/player/tuning.js';
import { createPlayerController, createPlayerBody, STATES } from '../../src/game/player/controller.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const JT = LOCK.player.tuning;
const DT = 1 / 60;
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---- helpers -------------------------------------------------------------------------------------
/** Tilemap from ASCII rows: '#' solid, '=' one-way, '^' hazard, anything else empty. */
function mapOf(rows) {
  const m = new Tilemap(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') m.set(x, y, TK.SOLID, 1); else if (c === '=') m.set(x, y, TK.ONEWAY, 4); else if (c === '^') m.set(x, y, TK.HAZARD, 23); }));
  return m;
}
/** an open 60x30 room with a floor at row 25 */
function flatMap(w = 60, h = 30, floor = 25) { const m = new Tilemap(w, h); for (let x = 0; x < w; x++) for (let y = floor; y < h; y++) m.set(x, y, TK.SOLID, 1); return m; }
function rig(map, fx, feetY, T = TUNING) {
  const input = createInput({ target: null, pads: () => [] });
  const bus = createEvents();
  const log = [];
  const events = { emit(t, a, b, c, d) { log.push([t, a, b, c, d]); bus.emit(t, a, b, c, d); } };
  const ctl = createPlayerController(T);
  const p = createPlayerBody(fx, feetY, T);
  p.contacts(map);
  const tick = () => { input.update(); ctl.update(p, input, map, DT, events); if (p.iframes > 0) p.iframes--; };
  const run = (n, fn) => { for (let i = 0; i < n; i++) { tick(); if (fn) fn(i + 1); } };
  return { input, ctl, p, events, log, tick, run, map };
}
const fy = (p) => p.y + p.ry; // float top

// ---- 1. tuning.js matches DESIGN_LOCK player.tuning (every number, boolean and array element) ------
{
  const flatten = (obj) => {
    const out = {};
    const walk = (path, v) => {
      if (typeof v === 'number' || typeof v === 'boolean') out[path] = v;
      else if (Array.isArray(v)) v.forEach((x, i) => walk(`${path}.${i}`, x));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k !== 'unit' && k !== 'note') walk(`${path}.${k}`, x); }
    };
    for (const [k, v] of Object.entries(obj)) if (k !== 'provenance') walk(k, v);
    return out;
  };
  const compare = (json, tuning) => {
    const bad = [];
    for (const [path, v] of Object.entries(flatten(json))) {
      const to = TUNING_SOURCE[path];
      if (!to) { bad.push(`${path} (${v}) has no TUNING_SOURCE entry`); continue; }
      const got = tuningAt(tuning, to);
      if (got !== v) bad.push(`${path} = ${v} but TUNING.${to} = ${got}`);
    }
    for (const [path, to] of Object.entries(TUNING_SOURCE)) if (!(path in flatten(json))) bad.push(`TUNING_SOURCE ${path} -> ${to} is not in the JSON`);
    return bad;
  };
  const real = compare(JT, TUNING);
  const ctlValue = compare(JT, { ...TUNING, runSpeed: 141 });
  const ctlKey = compare({ ...JT, new_move: { value: 3 } }, TUNING);
  const n = Object.keys(flatten(JT)).length;
  if (real.length) fail('tuning-json', real.join('; '));
  else if (!ctlValue.length) fail('tuning-json', 'CONTROL PASSED: runSpeed 141 was not caught');
  else if (!ctlKey.length) fail('tuning-json', 'CONTROL PASSED: an unmapped JSON key was not caught');
  else pass('tuning-json', `${n} JSON values all mapped and equal; changed-value and unmapped-key controls caught`);
}

// ---- 2. DERIVED jump numbers from a 60 Hz simulation of the real controller ------------------------
{
  /** measure jumps with tuning T; returns numbers + the DESIGN_LOCK targets */
  const measure = (T) => {
    const res = {};
    // full jump, held: height, apex tick, landing tick
    {
      const r = rig(flatMap(), 160, 400, T); const y0 = fy(r.p);
      let minY = y0, apex = 0, land = 0;
      r.input.script.hold('jump');
      for (let t = 1; t < 120; t++) { r.tick(); if (fy(r.p) < minY - 1e-9) { minY = fy(r.p); apex = t; } if (t > 1 && r.p.grounded) { land = t; break; } }
      res.full = { h: y0 - minY, apex, land };
    }
    // cut: "release at fN" = button first seen up on tick N (jump tick = tick 1)
    res.cut = {};
    for (const N of [3, 6, 10]) {
      const r = rig(flatMap(), 160, 400, T); const y0 = r.p.y;
      r.input.script.hold('jump', N - 1);
      let minY = y0; for (let t = 1; t < 80; t++) { r.tick(); minY = Math.min(minY, r.p.y); if (t > 1 && r.p.grounded) break; }
      res.cut[N] = y0 - minY;
    }
    { // f1: a buffered jump whose button is already up when it fires
      const r = rig(flatMap(), 160, 400 - 24, T); // feet 24 px above the floor
      r.p.doubleJumps = 0; r.p.grounded = false; // double jump spent: the airborne press can only be buffered
      let L = 0; { const probe = rig(flatMap(), 160, 400 - 24, T); for (let t = 1; t < 60; t++) { probe.tick(); if (probe.p.grounded) { L = t; break; } } }
      for (let t = 1; t < L - 1; t++) r.tick();
      r.input.script.tap('jump'); r.tick(); r.tick(); // tap seen on tick L-1, up on tick L; lands on tick L
      const y0 = 400 - 28; let minY = r.p.y;
      for (let t = 0; t < 60; t++) { r.tick(); minY = Math.min(minY, r.p.y); if (r.p.grounded && t > 2) break; }
      res.cut[1] = y0 - minY;
    }
    // flat jump distance at run speed
    {
      const r = rig(flatMap(), 160, 400, T);
      r.input.script.hold('right'); r.run(40);
      const x0 = r.p.x; r.input.script.hold('jump');
      for (let t = 1; t < 120; t++) { r.tick(); if (t > 1 && r.p.grounded) break; }
      res.flat = r.p.x - x0;
    }
    // double jump from the apex
    {
      const r = rig(flatMap(), 160, 400, T); r.input.script.hold('jump');
      let apexY = Infinity, t = 0;
      for (; t < 60; t++) { r.tick(); if (r.p.vy >= 0) { apexY = r.p.y; break; } }
      r.input.script.release('jump'); r.tick(); r.input.script.hold('jump');
      let minY = r.p.y; for (let k = 0; k < 60; k++) { r.tick(); minY = Math.min(minY, r.p.y); if (r.p.grounded) break; }
      res.dbl = apexY - minY;
    }
    return res;
  };
  const targets = () => {
    const fj = JT.full_jump_height;
    const apex = Number(/apex f(\d+)/.exec(fj.note)[1]), land = Number(/lands f(\d+)/.exec(fj.note)[1]);
    const cut = {}; for (const m of JT.jump_cut_mult.note.matchAll(/f(\d+) ([\d.]+) t/g)) cut[Number(m[1])] = Number(m[2]) * 16;
    const dbl = Number(/\+(\d+) px/.exec(JT.double_jump_v0.note)[1]);
    return { full: { h: fj.value, apex, land }, cut, flat: JT.flat_jump_distance.value, dbl };
  };
  const diff = (m, g) => {
    const bad = [];
    if (!near(m.full.h, g.full.h, 1)) bad.push(`full height ${m.full.h.toFixed(2)} vs ${g.full.h}`);
    if (!near(m.full.apex, g.full.apex, 1)) bad.push(`apex f${m.full.apex} vs f${g.full.apex}`);
    if (!near(m.full.land, g.full.land, 1)) bad.push(`land f${m.full.land} vs f${g.full.land}`);
    for (const N of Object.keys(g.cut)) if (!(N in m.cut) || !near(m.cut[N], g.cut[N], 1)) bad.push(`cut f${N} ${m.cut[N]?.toFixed(2)} px vs ${g.cut[N].toFixed(2)}`);
    if (!near(m.flat, g.flat, 1)) bad.push(`flat distance ${m.flat} vs ${g.flat}`);
    if (!near(m.dbl, g.dbl, 1)) bad.push(`double jump +${m.dbl} vs +${g.dbl}`);
    return bad;
  };
  const g = targets(), m = measure(TUNING);
  const bad = diff(m, g);
  const ctl = diff(measure({ ...TUNING, gravityRise: 1000, jumpCut: 0.5 }), g);
  if (Object.keys(g.cut).length !== 4) fail('jump-derived', `parsed ${Object.keys(g.cut).length} cut points from the JSON note (expected 4)`);
  else if (bad.length) fail('jump-derived', bad.join('; '));
  else if (!ctl.length) fail('jump-derived', 'CONTROL PASSED: gravityRise 1000 / cut 0.5 matched the DERIVED numbers');
  else pass('jump-derived', `full ${m.full.h.toFixed(1)} px apex f${m.full.apex} land f${m.full.land}; cuts f1/3/6/10 = ${[1, 3, 6, 10].map((n) => m.cut[n].toFixed(1)).join('/')} px; flat ${m.flat} px; double +${m.dbl} px (all within 1 px / 1 f of DESIGN_LOCK); perturbed-gravity control caught (${ctl.length} mismatches)`);
}

// ---- 3. Controller random walk: never inside a solid (control: collision off is caught) -------------
{
  const walk = (noclip) => {
    const rng = createRng(4242);
    const map = new Tilemap(48, 30, { bottom: TK.SOLID });
    for (let x = 0; x < 48; x++) { map.set(x, 29, TK.SOLID, 1); map.set(x, 0, TK.SOLID, 1); }
    for (let i = 0; i < 90; i++) map.set(rng.int(1, 46), rng.int(3, 27), TK.SOLID, 1);
    for (let i = 0; i < 14; i++) { const x = rng.int(1, 40), y = rng.int(8, 27); for (let k = 0; k < 6; k++) if (map.kindAt(x + k, y) === TK.EMPTY) map.set(x + k, y, TK.ONEWAY, 4); }
    const r = rig(map, 60, 28 * 16);
    r.p.depenetrate(map, 64); r.p.noclip = noclip;
    const seen = new Set();
    let inside = 0, first = -1;
    for (let t = 0; t < 10000; t++) {
      if (t % 12 === 0) {
        r.input.script.releaseAll();
        const dir = rng.int(0, 2); if (dir === 1) r.input.script.hold('left'); if (dir === 2) r.input.script.hold('right');
        if (rng.chance(0.15)) r.input.script.hold('down', rng.int(4, 40));
      }
      if (rng.chance(0.06)) r.input.script.hold('jump', rng.int(1, 18));
      if (rng.chance(0.015)) r.input.script.tap('dash');
      if (rng.chance(0.005)) r.input.script.tap('attack');
      r.tick();
      seen.add(r.p.state);
      if (r.p.embeddedAny(map)) { inside++; if (first < 0) first = t; }
      if (noclip && (r.p.y > 600 || r.p.y < -100 || r.p.x < -100 || r.p.x > 900)) { r.p.x = 60 + rng.int(0, 600); r.p.y = rng.int(20, 400); }
    }
    return { inside, first, seen };
  };
  const real = walk(false), ctl = walk(true);
  if (real.inside) fail('controller-random-walk', `inside a solid on ${real.inside} of 10000 ticks (first at ${real.first})`);
  else if (!ctl.inside) fail('controller-random-walk', 'CONTROL PASSED: noclip body never seen inside a solid');
  else pass('controller-random-walk', `10000 ticks of random run/jump/dash/drop/plunge input, never inside a solid; states seen: ${[...real.seen].sort().join(' ')}; noclip control caught on ${ctl.inside} ticks`);
}

// ---- 4. One-way platforms: rise through, stand, drop through -----------------------------------------
{
  const rows = (plat) => {
    const r = [];
    for (let y = 0; y < 20; y++) r.push(y === 19 ? '#'.repeat(30) : y === 15 ? '.'.repeat(10) + plat.repeat(6) + '.'.repeat(14) : '.'.repeat(30));
    return r;
  };
  const problems = [], controls = [];
  const top = 15 * 16;
  // rise through from below and land on top
  const rise = (plat) => { const r = rig(mapOf(rows(plat)), 13 * 16, 19 * 16); r.input.script.hold('jump', 30); r.run(70); return r.p; };
  { const p = rise('='); if (!(p.y + p.h === top && p.grounded && p.onOneWay)) problems.push(`rising through: feet ${p.y + p.h} (want ${top}) grounded ${p.grounded} onOneWay ${p.onOneWay}`); }
  { const p = rise('#'); if (p.y + p.h === top) controls.push('CONTROL PASSED: a SOLID platform let the body rise through onto its top'); }
  // stand 120 ticks
  const stand = (plat) => { const r = rig(mapOf(rows(plat)), 13 * 16, top); const y0 = r.p.y; let moved = 0; r.run(120, () => { if (r.p.y !== y0) moved++; }); return { moved, p: r.p }; };
  { const s = stand('='); if (s.moved || !s.p.grounded || !s.p.onOneWay) problems.push(`standing: moved on ${s.moved} ticks, grounded ${s.p.grounded}`); }
  { const s = stand('.'); if (!s.moved) controls.push('CONTROL PASSED: with no platform the body did not move'); }
  // drop through with down + jump
  const drop = (down) => { const r = rig(mapOf(rows('=')), 13 * 16, top); r.run(2); if (down) r.input.script.hold('down', 20); r.input.script.tap('jump'); r.run(60); return r; };
  { const r = drop(true); if (!(r.p.y + r.p.h === 19 * 16 && r.log.some((e) => e[0] === 'player:drop'))) problems.push(`drop-through: feet ${r.p.y + r.p.h} (want ${19 * 16} on the floor), drop event ${r.log.some((e) => e[0] === 'player:drop')}`); }
  { const r = drop(false); if (r.p.y + r.p.h !== top) controls.push(`CONTROL PASSED?: jump without down should land back on the platform (feet ${r.p.y + r.p.h})`); }
  if (problems.length) fail('one-way', problems.join('; '));
  else if (controls.length) fail('one-way', controls.join('; '));
  else pass('one-way', 'rose through and landed on top; stood 120 ticks without moving; down+jump dropped to the floor; solid-platform, no-platform and jump-without-down controls behaved differently');
}

// ---- 4b. One-way: rising feet that line up with a one-way top are NOT a landing (R3 fix) ---------------
{
  // a held jump from the floor under a one-way N rows up; the old contacts() (no vy test) is the control
  const oldContacts = function (map) {
    const solidBelow = this.collideAt(map, this.x, this.y + 1);
    this.onOneWay = !solidBelow && this.oneWayUnder(map, this.x, this.y);
    this.grounded = solidBelow || this.onOneWay;
    this.wallL = this.collideAt(map, this.x - 1, this.y); this.wallR = this.collideAt(map, this.x + 1, this.y);
    this.ceiling = this.collideAt(map, this.x, this.y - 1); this.riding = null;
  };
  const rise = (rowsUp, old) => {
    const m = new Tilemap(40, 20);
    for (let x = 0; x < 40; x++) m.set(x, 19, TK.SOLID, 1);
    for (let x = 5; x < 15; x++) m.set(x, 19 - rowsUp, TK.ONEWAY, 4);
    const r = rig(m, 160, 304);
    if (old) r.p.contacts = oldContacts;
    let risingGrounded = 0;
    r.input.script.hold('jump');
    r.run(60, () => { if (r.p.grounded && r.p.vy < 0) risingGrounded++; });
    const lands = r.log.filter((e) => e[0] === 'player:land');
    return { risingGrounded, lands: lands.length, landVy: lands.map((e) => e[3] | 0) };
  };
  const res = [3, 4, 5].map((n) => rise(n, false)), ctl = rise(4, true);
  const bad = res.filter((x) => x.risingGrounded || x.lands !== 1);
  if (bad.length) fail('one-way-rise', `grounded while rising or extra landings: ${JSON.stringify(res)}`);
  else if (!(ctl.risingGrounded > 0 || ctl.lands > 1)) fail('one-way-rise', `CONTROL PASSED: the old contacts() (no vy test) gave no mid-rise landing (${JSON.stringify(ctl)})`);
  else pass('one-way-rise', `held jump under one-ways 3/4/5 rows up: 0 grounded-while-rising ticks, exactly 1 land each; old-contacts control landed ${ctl.lands}x (vy ${ctl.landVy.join('/')}) with ${ctl.risingGrounded} grounded-while-rising ticks`);
}

// ---- 4c. Coyote: a ground jump on airborne tick T.coyote (6) works, tick 7 does not ----------------------
{
  // walk right off a ledge; airborne tick 1 = the first tick that STARTS with grounded false
  const ledge = () => { const m = new Tilemap(40, 20); for (let x = 0; x < 12; x++) m.set(x, 10, TK.SOLID, 1); for (let x = 0; x < 40; x++) m.set(x, 19, TK.SOLID, 1); return m; };
  const tryAt = (k) => {
    const r = rig(ledge(), 150, 160);
    r.input.script.hold('right');
    let guard = 0;
    while (r.p.grounded && guard++ < 300) r.tick();      // the leave tick ends with grounded false
    for (let i = 1; i < k; i++) r.tick();                 // airborne ticks 1..k-1 without jump
    r.input.script.tap('jump'); r.tick();                 // press on airborne tick k
    return r.p.lastJump;
  };
  const got = [1, 2, 3, 4, 5, 6, 7, 8].map(tryAt);
  const want = got.map((_, i) => (i + 1 <= TUNING.coyote ? 'ground' : 'double'));
  if (got.join() !== want.join()) fail('coyote', `airborne ticks 1..8 gave ${got.join(' ')} (want ground on 1..${TUNING.coyote}, double after)`);
  else if (tryAt(TUNING.coyote + 1) === 'ground') fail('coyote', 'CONTROL PASSED: tick 7 also ground-jumped');
  else pass('coyote', `ground jump allowed on airborne ticks 1..${TUNING.coyote} (DESIGN_LOCK coyote_time ${JT.coyote_time.value} f), tick ${TUNING.coyote + 1} falls back to the double jump (control)`);
}

// ---- 5. Dash: distance, i-frames, cooldown, one air dash per airtime --------------------------------
{
  const dashOnce = (T) => {
    const r = rig(flatMap(), 160, 400, T); const x0 = r.p.x;
    const inv = [];
    r.input.script.tap('dash');
    for (let f = 1; f <= T.dashDuration; f++) { r.tick(); inv.push(r.p.invuln ? f : 0); }
    return { dist: r.p.x - x0, inv: inv.filter(Boolean), r };
  };
  const problems = [];
  const d = dashOnce(TUNING);
  if (!near(d.dist, TUNING.dashDistance, 1)) problems.push(`dash moved ${d.dist} px (want ${TUNING.dashDistance})`);
  const want = []; for (let f = TUNING.dashIframes[0]; f <= TUNING.dashIframes[1]; f++) want.push(f);
  if (d.inv.join() !== want.join()) problems.push(`i-frames on dash frames [${d.inv}] (want [${want}])`);
  if (!d.r.log.some((e) => e[0] === 'player:dash')) problems.push('no player:dash event');
  // cooldown: a press 23 ticks after the end fails, 24 succeeds (press buffered => test with a fresh tap each time)
  const cd = (wait) => { const x = dashOnce(TUNING).r; x.run(wait - 1); x.input.script.tap('dash'); x.tick(); return x.p.dashTicks > 0 || x.p.state === 'dash'; };
  if (cd(TUNING.dashCooldown - 1)) problems.push(`a dash fired ${TUNING.dashCooldown - 1} ticks after the last one ended (cooldown ${TUNING.dashCooldown})`);
  if (!cd(TUNING.dashCooldown + 1)) problems.push(`no dash ${TUNING.dashCooldown + 1} ticks after the last one ended`);
  // air dashes: one per airtime
  {
    const r = rig(flatMap(60, 80, 75), 160, 200); r.p.grounded = false; r.run(2); // falling from 1000 px up
    r.input.script.tap('dash'); r.run(TUNING.dashDuration + TUNING.dashCooldown + 2);
    if (r.p.grounded) problems.push('landed before the second air dash test');
    r.input.script.tap('dash'); r.tick();
    if (r.p.state === 'dash') problems.push('a second air dash fired in one airtime');
    r.run(200);
    if (!r.p.grounded || r.p.airDashes !== TUNING.airDashes) problems.push('air dash not refilled on landing');
  }
  const ctl = dashOnce({ ...TUNING, dashDistance: 60 });
  if (problems.length) fail('dash', problems.join('; '));
  else if (near(ctl.dist, TUNING.dashDistance, 1)) fail('dash', 'CONTROL PASSED: a 60 px dash measured as 72');
  else pass('dash', `${d.dist} px in ${TUNING.dashDuration} f, i-frames on f${want[0]}-f${want[want.length - 1]}, cooldown ${TUNING.dashCooldown} f holds, one air dash per airtime, refilled on landing; 60 px control measured ${ctl.dist}`);
}

// ---- 6. Wall slide, wall stick, wall jump, shaft climb -----------------------------------------------
{
  const problems = [];
  const wallRows = [];
  for (let y = 0; y < 40; y++) wallRows.push(y === 39 ? '#'.repeat(40) : '.'.repeat(20) + '#' + '.'.repeat(19));
  // slide: jump next to the wall, press toward it
  {
    const r = rig(mapOf(wallRows), 20 * 16 - 8, 39 * 16);
    r.input.script.hold('right'); r.input.script.hold('jump', 20); r.run(30);
    let maxV = 0, slid = 0;
    r.run(30, () => { if (r.p.state === 'wallslide') { slid++; maxV = Math.max(maxV, r.p.vy); } });
    if (slid < 10) problems.push(`wall slide only ${slid} ticks`);
    if (maxV > TUNING.wallSlideSpeed + 1e-9) problems.push(`slide speed ${maxV} > ${TUNING.wallSlideSpeed}`);
    // stick: press away; stays on the wall for wallStick ticks, then lets go
    r.input.script.release('right'); r.input.script.hold('left');
    let stuck = 0; for (let i = 0; i < 20; i++) { r.tick(); if (r.p.wallSliding) stuck++; else break; }
    if (stuck !== TUNING.wallStick) problems.push(`wall stick held ${stuck} ticks (want ${TUNING.wallStick})`);
    if (!r.log.some((e) => e[0] === 'player:wall-slide')) problems.push('no player:wall-slide event');
  }
  // wall jump: velocity, input lock
  {
    const r = rig(mapOf(wallRows), 20 * 16 - 8, 39 * 16);
    r.input.script.hold('right'); r.input.script.hold('jump', 20); r.run(40);
    if (r.p.state !== 'wallslide') problems.push(`not sliding before the wall jump (state ${r.p.state})`);
    r.input.script.tap('jump'); r.tick();
    const vx0 = r.p.vx, vy0 = r.p.vy;
    if (vx0 !== -TUNING.wallJumpVx) problems.push(`wall jump vx ${vx0} (want ${-TUNING.wallJumpVx})`);
    if (!near(vy0, -TUNING.wallJumpVy + TUNING.gravityRise * DT, 1e-6)) problems.push(`wall jump vy ${vy0} (want ${-TUNING.wallJumpVy} + one tick of gravity)`);
    let lockedAway = 0; for (let i = 1; i < TUNING.wallJumpLock; i++) { r.tick(); if (r.p.vx < 0) lockedAway++; }
    if (lockedAway !== TUNING.wallJumpLock - 1) problems.push(`holding toward the wall moved back during the ${TUNING.wallJumpLock} f lock`);
    let back = 0; r.run(30, () => { back = Math.max(back, r.p.vx); });
    if (!(back > 0)) problems.push('after the lock, holding toward the wall did not steer back (control for the lock)');
    if (!r.log.some((e) => e[0] === 'player:wall-jump')) problems.push('no player:wall-jump event');
  }
  // shaft climb: a bot climbs a 3-tile shaft by wall jumps; in an open room it cannot pass the double-jump reach
  const climb = (shaft) => {
    const rows = [];
    for (let y = 0; y < 60; y++) rows.push(y === 59 ? '#'.repeat(40) : shaft ? '.'.repeat(15) + '#' + '...' + '#' + '.'.repeat(20) : '.'.repeat(40));
    const r = rig(mapOf(rows), 17.5 * 16, 59 * 16); const y0 = r.p.y; let minY = y0;
    // bot: hold toward a wall; on a wall (or the ground) release jump for a tick, then press it and
    // switch to the other wall; hold jump while airborne for full height
    let dir = 1, jumpDown = false;
    for (let t = 0; t < 400; t++) {
      r.input.script.releaseAll();
      const onWall = !r.p.grounded && (r.p.wallL || r.p.wallR);
      if (onWall || r.p.grounded) {
        if (jumpDown) jumpDown = false;
        else { r.input.script.hold('jump'); jumpDown = true; if (onWall) dir = r.p.wallR ? -1 : 1; }
      } else { r.input.script.hold('jump'); jumpDown = true; }
      r.input.script.hold(dir > 0 ? 'right' : 'left');
      r.tick(); minY = Math.min(minY, r.p.y);
    }
    return y0 - minY;
  };
  const shaftH = climb(true), openH = climb(false);
  if (shaftH < 200) problems.push(`shaft climb reached only ${shaftH} px`);
  if (problems.length) fail('wall', problems.join('; '));
  else if (openH >= 200) fail('wall', `CONTROL PASSED: the same bot climbed ${openH} px with no walls`);
  else pass('wall', `slide capped at ${TUNING.wallSlideSpeed} px/s, stick ${TUNING.wallStick} f, wall jump (${-TUNING.wallJumpVx}, ${-TUNING.wallJumpVy}) with a ${TUNING.wallJumpLock} f lock; bot climbed ${shaftH} px up a shaft vs ${openH} px with no walls (control)`);
}

// ---- 7. Corner correction (ceiling) and auto-mantle (ledge) ------------------------------------------
{
  const problems = [];
  // ceiling at row 10 with a one-tile gap at column 20 (px 320..335); floor at row 19
  // ceiling at row 15 (px 240..255) with a one-tile gap at column 20 (px 320..335); floor at row 19
  const rows = []; for (let y = 0; y < 20; y++) rows.push(y === 19 ? '#'.repeat(40) : y === 15 ? '#'.repeat(20) + '.' + '#'.repeat(19) : '.'.repeat(40));
  const up = (overlap) => {
    const r = rig(mapOf(rows), 0, 19 * 16);
    r.p.x = 336 - 12 + overlap; r.p.contacts(r.map); // body right edge sticks `overlap` px past the gap
    let minY = r.p.y; r.input.script.hold('jump'); r.run(40, () => { minY = Math.min(minY, r.p.y); });
    return minY < 15 * 16; // the head passed the ceiling's top surface: it went through the gap
  };
  if (!up(TUNING.cornerCorrection - 1)) problems.push(`a ${TUNING.cornerCorrection - 1} px overlap did not slide through the gap`);
  const ctlCorner = up(TUNING.cornerCorrection + 1);
  // mantle: a ledge face at column 20 (top at row 16); body rising with feet `below` px under the top
  const lrows = []; for (let y = 0; y < 20; y++) lrows.push(y >= 16 ? '.'.repeat(20) + '#'.repeat(20) : y === 19 ? '#'.repeat(40) : '.'.repeat(40));
  lrows[19] = '#'.repeat(40);
  const mantle = (below) => {
    const r = rig(mapOf(lrows), 0, 19 * 16);
    r.p.x = 320 - 12; r.p.y = 16 * 16 + below - 28; r.p.vy = -30; r.p.vx = 140; r.p.grounded = false;
    r.input.script.hold('right'); r.run(2);
    return { on: r.p.x > 320 - 12 && r.p.y + r.p.h <= 16 * 16, ev: r.log.some((e) => e[0] === 'x:mantle') };
  };
  const m5 = mantle(TUNING.autoMantle - 1), m8 = mantle(TUNING.autoMantle + 2);
  if (!m5.on || !m5.ev) problems.push(`feet ${TUNING.autoMantle - 1} px under a ledge top did not mantle (on ${m5.on}, event ${m5.ev})`);
  if (problems.length) fail('corner-mantle', problems.join('; '));
  else if (ctlCorner) fail('corner-mantle', `CONTROL PASSED: a ${TUNING.cornerCorrection + 1} px overlap slid through`);
  else if (m8.on) fail('corner-mantle', `CONTROL PASSED: feet ${TUNING.autoMantle + 2} px under the top mantled`);
  else pass('corner-mantle', `ceiling overlap ${TUNING.cornerCorrection - 1} px slides through, ${TUNING.cornerCorrection + 1} px bonks; ledge ${TUNING.autoMantle - 1} px above the feet is mantled (x:mantle event), ${TUNING.autoMantle + 2} px is not`);
}

// ---- 8. Moving solids carry riders, push, squish; one-way lifts ------------------------------------
{
  const problems = [];
  const map = flatMap(80, 30);
  const plat = new Solid({ x: 100, y: 300, w: 48, h: 8 });
  const solids = [plat];
  const r = rig(map, 124, 300); r.p.solids = solids; r.p.contacts(map);
  const off = new Mover({ x: 400, y: 300 - 28, w: 12, h: 28 }); off.solids = solids; // not on the platform
  const x0 = r.p.x, offX = off.x;
  for (let t = 0; t < 120; t++) { plat.move(1, 0, [r.p, off], map); r.tick(); }
  if (r.p.x - x0 !== 120) problems.push(`rider moved ${r.p.x - x0} px with a platform that moved 120`);
  if (off.x !== offX) problems.push('a mover not on the platform was carried');
  for (let t = 0; t < 40; t++) { plat.move(0, -1, [r.p], map); r.tick(); }
  if (r.p.y + r.p.h !== plat.y) problems.push(`rider not on the platform after it rose (feet ${r.p.y + r.p.h}, top ${plat.y})`);
  // jumping off a moving platform inherits its velocity
  r.input.script.hold('jump', 3); plat.move(2, 0, [r.p], map); r.tick();
  if (!(r.p.vx > 60)) problems.push(`jump off a platform moving 120 px/s kept vx ${r.p.vx}`);
  // push and squish
  const wall = new Solid({ x: 200, y: 340, w: 16, h: 60 });
  const m = new Mover({ x: 230, y: 372, w: 12, h: 28 }); m.solids = [wall];
  let squished = 0; m.onSquish = () => squished++;
  for (let t = 0; t < 30; t++) wall.move(1, 0, [m], map);
  if (m.x !== wall.x + wall.w) problems.push(`pushed mover at ${m.x}, wall face at ${wall.x + wall.w}`);
  const pin = new Solid({ x: m.x + m.w, y: 340, w: 16, h: 60 }); m.solids = [wall, pin];
  wall.move(3, 0, [m], map);
  if (!squished) problems.push('a mover crushed between two solids was not squished');
  // one-way solid lifts a mover whose feet it passes
  const lift = new Solid({ x: 500, y: 380, w: 48, h: 6, oneWay: true });
  const q = new Mover({ x: 510, y: 378 - 28, w: 12, h: 28 }); q.solids = [lift]; // feet 2 px above the top: not riding
  lift.move(0, -4, [q], map);
  if (q.y + q.h !== lift.y) problems.push(`rising one-way did not lift a mover whose feet it crossed (feet ${q.y + q.h}, top ${lift.y})`);
  // control: the ride check must see a non-rider stay put — covered by `off` above; second control: a rider with noclip is not carried
  const ghost = new Mover({ x: 110, y: plat.y - 28, w: 12, h: 28 }); ghost.noclip = true; const gx = ghost.x;
  plat.move(10, 0, [ghost], map);
  if (problems.length) fail('moving-solids', problems.join('; '));
  else if (ghost.x !== gx) fail('moving-solids', 'CONTROL PASSED: a noclip mover was carried');
  else pass('moving-solids', 'rider carried 120 px sideways and 40 px up, kept the lift velocity on jumping off, pushed mover ends at the wall face, crushed mover squished, rising one-way lifts; non-rider and noclip controls not carried');
}

// ---- 9. Hit / hurt boxes ---------------------------------------------------------------------------
{
  const problems = [];
  const bus = createEvents(); const ev = []; const events = { emit(t, a, b, c, d) { ev.push([t, a, b, c, d]); bus.emit(t, a, b, c, d); } };
  const hs = createHitSystem({ events });
  const enemy = { id: 7, vx: 0, vy: 0, iframes: 0 }, ally = { id: 3, vx: 0, vy: 0 }, enemy2 = { id: 5, vx: 0, vy: 0 };
  const tickBoxes = (attackId, extra) => {
    hs.beginTick();
    hs.hurtbox(7, TEAM.ENEMY, 100, 100, 16, 24, enemy);
    hs.hurtbox(3, TEAM.PLAYER, 100, 100, 16, 24, ally);
    hs.hurtbox(1, TEAM.PLAYER, 80, 100, 12, 24, null); // the attacker itself
    hs.hitbox(attackId, 1, TEAM.PLAYER, 90, 104, 20, 10, 12, 60, 40, 3, 0);
    if (extra) extra();
    return hs.resolve();
  };
  let hits = 0; for (let t = 0; t < 10; t++) hits += tickBoxes(100);
  if (hits !== 1) problems.push(`one swing overlapping 10 ticks hit ${hits} times`);
  if (ally.vx !== 0) problems.push('friendly fire: a PLAYER hurtbox was hit by a PLAYER attack');
  if (enemy.vx !== 60 || enemy.vy !== -40) problems.push(`knockback (${enemy.vx}, ${enemy.vy}) want (60, -40) away from the attacker`);
  if (tickBoxes(101) !== 1) problems.push('a new attack id did not hit again');
  hs.endAttack(100); if (tickBoxes(100) !== 1) problems.push('endAttack did not clear the hit-once set');
  enemy.iframes = 5; const blocked = tickBoxes(102); enemy.iframes = 0; const after = tickBoxes(102);
  if (blocked !== 0 || after !== 1) problems.push(`i-frames: blocked ${blocked} (want 0), after ${after} (want 1)`);
  // hitstop: longest of the tick, one event
  ev.length = 0;
  tickBoxes(103, () => { hs.hurtbox(5, TEAM.ENEMY, 100, 90, 16, 24, enemy2); hs.hitbox(104, 1, TEAM.PLAYER, 95, 95, 20, 10, 30, 180, 80, 8, 2); });
  const stops = ev.filter((e) => e[0] === 'hitstop');
  if (stops.length !== 1 || stops[0][1] !== 8) problems.push(`hitstop events ${JSON.stringify(stops)} (want one, 8 frames)`);
  const order = ev.filter((e) => e[0] === 'hit').map((e) => `${e[1]}>${e[2]}`).join(' ');
  // deterministic order: submit in reverse id order, same result
  ev.length = 0;
  hs.beginTick(); hs.hurtbox(7, TEAM.ENEMY, 100, 100, 16, 24, enemy); hs.hurtbox(5, TEAM.ENEMY, 100, 90, 16, 24, enemy2);
  hs.hitbox(106, 1, TEAM.PLAYER, 95, 95, 20, 10, 30, 0, 0, 8, 0); hs.hitbox(105, 1, TEAM.PLAYER, 90, 104, 20, 10, 12, 0, 0, 3, 0); hs.resolve();
  const order2 = ev.filter((e) => e[0] === 'hit').map((e) => `${e[2]}@${e[1]}`).join(' ');
  if (order2 !== '5@1 7@1 5@1 7@1') problems.push(`hit order ${order2} (want attack 105 then 106, targets by id)`);
  // control: ending the attack every tick (no hit-once) must produce repeats
  let rep = 0; for (let t = 0; t < 10; t++) { rep += tickBoxes(200); hs.endAttack(200); }
  if (problems.length) fail('hitbox', problems.join('; '));
  else if (rep !== 10) fail('hitbox', `CONTROL PASSED?: without hit-once the swing hit ${rep} times (want 10)`);
  else pass('hitbox', `hit-once per attack (1 hit over 10 ticks), no friendly fire or self-hit, knockback away from the attacker, i-frames block without spending the swing, one hitstop event (longest, 8 f), order by attack id then target id (${order}); no-hit-once control hit 10 times`);
}

// ---- 10. Verlet: 10k ticks stable, bounded stretch, deterministic ----------------------------------------
{
  const scene = (iterations, seed) => {
    const map = flatMap(40, 24, 20); map.set(12, 17, TK.SOLID, 1); map.set(13, 17, TK.SOLID, 1);
    const v = createVerlet({ capacity: 256, sticks: 512, iterations, seed });
    v.wind.base = 12; v.wind.gust = 40;
    const rope = makeRope(v, 160, 40, 160, 200, 16, 1.05);
    const chain = makeChain(v, 300, 40, 300, 160, 10);
    const ban = makeBanner(v, 200, 60, 4, 10, 4);
    const bridge = makeRope(v, 380, 100, 520, 100, 14, 1.1, { pinEnd: true });
    let maxStretch = 0, inside = 0, finite = true;
    const groups = { rope, chain, banner: ban, bridge }, stretch = { rope: 0, chain: 0, banner: 0, bridge: 0 };
    for (let t = 0; t < 10000; t++) {
      const a = t * 0.02;
      v.setPin(rope.first, 160 + Math.cos(a) * 60, 40 + Math.sin(a * 1.3) * 20);
      if (t % 300 === 0) v.puff(210, 90, 80, 400, 30);
      v.step(DT, map, t);
      if (t > 60) {
        maxStretch = Math.max(maxStretch, v.maxStretch());
        for (const [k, o] of Object.entries(groups)) for (let s = o.firstStick; s < o.firstStick + o.sticks; s++) {
          const r = Math.hypot(v.bx(s) - v.ax(s), v.by(s) - v.ay(s)) / v.stickLen(s); if (r > stretch[k]) stretch[k] = r;
        }
      }
      for (let i = 0; i < v.points; i++) if (map.solidAt(v.x[i], v.y[i]) && !v.isPinned(i)) inside++;
      if (!v.finite()) { finite = false; break; }
    }
    let h = 0; for (let i = 0; i < v.points; i++) h = (Math.imul(h ^ Math.round(v.x[i] * 1000), 16777619) ^ Math.round(v.y[i] * 1000)) >>> 0;
    return { maxStretch, stretch, inside, finite, h, points: v.points, sticks: v.sticks };
  };
  const a = scene(4, 9), b = scene(4, 9), c = scene(4, 10), ctl = scene(0, 9);
  // stretch limits per structure at 4 iterations (the banner's soft shear sticks give under a 400 px/s puff)
  const LIM = { rope: 1.15, chain: 1.06, bridge: 1.08, banner: 1.35 }, LIMIT = LIM.banner;
  const over = Object.keys(LIM).filter((k) => a.stretch[k] > LIM[k]);
  const st = Object.entries(a.stretch).map(([k, x]) => `${k} ${x.toFixed(3)}`).join(', ');
  if (!a.finite) fail('verlet', 'a coordinate went non-finite');
  else if (over.length) fail('verlet', `stretch over the limit: ${over.map((k) => `${k} ${a.stretch[k].toFixed(3)} > ${LIM[k]}`).join('; ')}`);
  else if (a.inside) fail('verlet', `a colliding point sat inside a solid tile ${a.inside} times`);
  else if (a.h !== b.h) fail('verlet', 'two runs with seed 9 ended in different states');
  else if (a.h === c.h) fail('verlet', 'CONTROL PASSED: seed 10 (different wind) ended in the same state');
  else if (ctl.finite && ctl.maxStretch <= LIMIT) fail('verlet', `CONTROL PASSED: 0 constraint iterations stayed within stretch ${LIMIT} (${ctl.maxStretch.toFixed(2)})`);
  else pass('verlet', `rope, chain, 4x10 banner and pinned bridge (${a.points} points, ${a.sticks} sticks) with wind, puffs and tile collision: 10000 ticks finite, max stretch ${st} (limits ${JSON.stringify(LIM)}), never inside a solid, deterministic; seed-10 control differs; 0-iteration control stretched ${ctl.finite ? ctl.maxStretch.toFixed(1) + 'x' : 'to infinity'}`);
}

// ---- 11. Particles: deterministic, bounded, collide ---------------------------------------------------------
{
  const run = (seed, cap = 4096) => {
    const map = flatMap(40, 24, 20);
    const P = createParticles({ seed, capacity: cap });
    const ids = Object.entries(PRESETS).map(([n, d]) => P.define(n, d));
    let maxCount = 0, inside = 0, drawn = 0;
    // the renderer clamps emissive to 0..1 and stores a byte (renderer.js rect): mirror that here
    const eBytes = new Set(), eCtl = new Set(); let eMin = Infinity, eMax = -Infinity;
    const toByte = (e) => Math.round(Math.max(0, Math.min(1, e)) * 255);
    const r = { particle(x, y, layer, color, e = 0) { drawn++; eMin = Math.min(eMin, e); eMax = Math.max(eMax, e); eBytes.add(toByte(e)); if (e > 0) eCtl.add(toByte(Math.round(e * 255) | 0)); } };
    for (let t = 0; t < 900; t++) {
      if (t % 9 === 0) for (const id of ids) P.emit(id, 200 + (t % 120), 280, 6, t % 2 ? 1 : -1);
      P.update(DT, map, t);
      maxCount = Math.max(maxCount, P.count);
      for (let i = 0; i < P.count; i++) if (map.solidAt(P.x[i], P.y[i])) inside++;
      if (t === 899) { drawn = 0; P.draw(r); } else if (t % 3 === 0) { const d0 = drawn; P.draw(r); drawn = d0; }
    }
    return { d: P.digest(), maxCount, inside, drawn, count: P.count, dropped: P.dropped, eMin, eMax, eDistinct: eBytes.size, eCtlDistinct: eCtl.size };
  };
  const a = run(5), b = run(5), c = run(6), small = run(5, 64);
  if (a.d !== b.d) fail('particles', 'seed 5 gave two different states');
  else if (a.d === c.d) fail('particles', 'CONTROL PASSED: seed 6 equals seed 5');
  else if (small.maxCount > 64 || !small.dropped) fail('particles', `capacity 64: max ${small.maxCount}, dropped ${small.dropped}`);
  else if (a.drawn !== a.count) fail('particles', `draw submitted ${a.drawn} of ${a.count}`);
  else if (!(a.eMax <= 1 && a.eMin >= 0 && a.eDistinct > 10)) fail('particles', `emissive passed to renderer.particle is not a 0..1 fade: min ${a.eMin} max ${a.eMax}, ${a.eDistinct} distinct bytes after the renderer's clamp`);
  else if (a.eCtlDistinct > 2) fail('particles', `CONTROL PASSED: the old byte units (e|0) clamped to 0..1 still gave ${a.eCtlDistinct} distinct bytes`);
  else pass('particles', `6 presets, 900 ticks: deterministic (digest ${a.d.toString(16)}), seed-6 control differs, capacity respected (64-cap run dropped ${small.dropped}), draw submits every live particle with emissive in 0..1 (${a.eDistinct} distinct emissive bytes over lives; old byte-unit control ${a.eCtlDistinct}); ${a.inside} particle-ticks inside solids (bounce/stick types may rest on a face)`);
}

// ---- 12. Animator state names: a scripted course visits every state ---------------------------------------
{
  const rows = [];
  for (let y = 0; y < 40; y++) {
    if (y >= 37) rows.push('#'.repeat(70));
    else if (y === 30) rows.push('.'.repeat(30) + '======' + '.'.repeat(34));
    else rows.push('.'.repeat(60) + '#' + '.'.repeat(9));
  }
  const r = rig(mapOf(rows), 10 * 16, 37 * 16);
  const seen = new Set([r.p.state]);
  const S = r.input.script;
  const go = (n) => r.run(n, () => seen.add(r.p.state));
  go(10);                                          // idle
  S.hold('right'); go(30); S.release('right'); go(12);   // run, skid
  S.hold('jump'); go(50); S.release('jump'); go(10);     // rise, apex, fall, land
  S.hold('jump'); go(8); S.release('jump'); go(1); S.hold('jump'); go(4); S.release('jump'); go(60); // doublejump
  S.tap('dash'); go(30);                                  // dash
  S.hold('jump'); go(12); S.hold('down'); S.tap('attack'); go(60); S.releaseAll(); go(20); // plunge, plunge_land
  S.hold('down'); go(40); S.hold('interact'); go(5); S.releaseAll(); go(5);             // stillness, let_go
  r.ctl.hurt(r.p, r.p.x + 20); go(20);                                                  // hurt
  r.p.y -= 300; r.p.vy = 450; go(1); S.releaseAll(); go(60);                            // land_heavy (falls fast)
  r.p.x = 58 * 16; r.p.y = 36 * 16 - 28; r.p.rx = r.p.ry = 0; r.p.contacts(r.map);
  S.hold('right'); S.hold('jump', 16); go(40); S.tap('jump'); go(10); S.releaseAll(); go(40); // wallslide, walljump
  const missing = STATES.filter((s) => !seen.has(s));
  const unknown = [...seen].filter((s) => !STATES.includes(s));
  if (missing.length || unknown.length) fail('controller-states', `missing ${missing.join(' ') || '-'}; unknown ${unknown.join(' ') || '-'}`);
  else if (STATES.includes('teleporting')) fail('controller-states', 'CONTROL: made-up state listed');
  else pass('controller-states', `a scripted course visited all ${STATES.length} states: ${STATES.join(' ')}`);
}

// ---- 13. Drop-in: the controller drives a body shaped like the game's spawnPlayer() (Mover + the R3
//          placeholder fields only) in the real test room: fields fill themselves, it never sits in a solid
{
  const { parseRoom } = await import('../../src/engine/world/room.js');
  const testRoom = (await import('../../src/game/rooms/test/test_room.js')).default;
  const room = parseRoom(testRoom), s = room.spawns.start;
  // exactly what scenes/play.js passes: its own partial placeholder TUNING and, while locked, NULL_INPUT
  const { TUNING: PLAY_TUNING, NULL_INPUT } = await import('../../src/game/scenes/play.js');
  const run = (ctlFactory, lockEvery = 0) => {
    const p = new Mover({ x: Math.round(s.x - 6), y: Math.round(s.y - 28), w: 12, h: 28 });
    Object.assign(p, { facing: 1, coyote: 0, jumping: false, landed: false, state: 'idle', hp: 100, maxHp: 100, iframes: 0, prevX: 0, prevY: 0 });
    p.depenetrate(room.map, 32); p.contacts(room.map);
    const input = createInput({ target: null, pads: () => [] }), bus = createEvents(), c = ctlFactory();
    const rng = createRng(99); let inside = 0, maxX = p.x, errs = 0;
    for (let t = 0; t < 3000; t++) {
      if (t % 15 === 0) { input.script.releaseAll(); input.script.hold(rng.chance(0.75) ? 'right' : 'left'); }
      if (rng.chance(0.08)) input.script.hold('jump', rng.int(1, 20));
      if (rng.chance(0.02)) input.script.tap('dash');
      input.update();
      const inp = lockEvery && t % lockEvery < 20 ? NULL_INPUT : input;
      try { c.update(p, inp, room.map, DT, bus); } catch { errs++; }
      if (p.iframes > 0) p.iframes--;
      if (p.embedded(room.map)) inside++;
      maxX = Math.max(maxX, p.x);
      if (p.y > room.pxH + 64 || p.x > room.pxW) { p.x = Math.round(s.x - 6); p.y = Math.round(s.y - 28); p.vx = p.vy = 0; p.rx = p.ry = 0; }
    }
    return { inside, maxX, errs, fields: p.ctl === true && typeof p.dashCooldown === 'number' };
  };
  const r = run(() => createPlayerController(PLAY_TUNING), 200);
  const ctl = run(() => ({ update(p) { p.x += 3; } })); // a 'controller' that ignores collision: must be caught inside the wall
  // control 2: play.js's TUNING really is partial (reading a nested key the controller needs throws), so the
  // pass above exercised resolveTuning rather than a complete object
  let unresolvedThrows = false;
  try { const ctor = PLAY_TUNING.plunge.bounceOnHitPx; void ctor; } catch { unresolvedThrows = true; }
  if (!unresolvedThrows) fail('controller-drop-in', 'CONTROL: play.js TUNING unexpectedly has plunge (the merge is untested)');
  else if (r.errs) fail('controller-drop-in', `${r.errs} ticks threw`);
  else if (!r.fields) fail('controller-drop-in', 'controller fields were not initialised on a spine-shaped body');
  else if (r.inside) fail('controller-drop-in', `inside a solid on ${r.inside} ticks`);
  else if (r.maxX < 40 * 16) fail('controller-drop-in', `only reached x ${r.maxX} (the wall at column 34 needs jumps)`);
  else if (!ctl.inside) fail('controller-drop-in', 'CONTROL PASSED: a collision-blind controller was never inside a solid');
  else pass('controller-drop-in', `3000 ticks in the R3 test room with play.js's own partial TUNING (no plunge/dash/wall keys; resolveTuning fills them) and its NULL_INPUT while locked, on a spine-shaped body: fields self-initialised, never inside a solid, got past the column-34 wall (max x ${r.maxX} in a ${room.pxW} px room); collision-blind control caught; play.js TUNING confirmed partial`);
}

if (failed) { console.log(`phys: ${failed} check(s) failed`); process.exit(1); }
console.log('phys: all checks passed');
