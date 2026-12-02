// FEEL gate (R7): the fluid-string, air and jump rules, measured from outside on the real loop + input + controller +
// combat kit, against targets set before the change (docs/reviews/round-7/FEEL.md). Control: the R6 rule set
// (CLASSIC_TUNING) must FAIL every target. Numbers measured from outside, on the real loop + input + controller + combat kit (same rig as tools/checks/combat.mjs).
import { createLoop } from '../../src/engine/core/loop.js';
import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { TUNING as PLAY, CLASSIC_TUNING } from '../../src/game/player/tuning.js';
let TUNING = PLAY;
import { createPlayerController, createPlayerBody } from '../../src/game/player/controller.js';
import { PLAYER_ID } from '../../src/game/player/combat.js';
import { createCombatKit, attachFeel, createTarget } from '../../src/game/combat/index.js';
const FLOOR = 40, FEET = FLOOR * 16;
function world(o = {}) {
  const map = new Tilemap(120, 50); for (let x = 0; x < 120; x++) for (let y = FLOOR; y < 50; y++) map.set(x, y, TK.SOLID, 1);
  const input = createInput({ target: null }), events = createEvents(), controller = createPlayerController(TUNING);
  const kit = createCombatKit({ events, controller, seed: 7, critChance: 0 });
  const p = createPlayerBody(400, FEET, controller.T); kit.initPlayer(p);
  const dummy = o.dummy === null ? null : kit.addTarget(createTarget({ id: 100, x: 424, y: FEET, hp: 100000, joss: null, ...(o.dummy ?? {}) }));
  const w = { map, input, events, kit, p, dummy, sim: [], loopTicks: 0, ev: [] };
  for (const t of ['hit', 'hitstop', 'shake', 'kick', 'x:swing', 'x:vault']) events.on(t, (a, b) => w.ev.push({ t, tick: w.loop.tick, sim: w.sim.length, a, b }));
  w.loop = createLoop({ update(dt, tick) { input.update(); kit.update(p, input, map, dt, tick); kit.submit(p);
      const boxes = kit.hits.debugBoxes().hit.filter((b) => b.owner === PLAYER_ID).length; kit.resolve(p); if (p.iframes > 0) p.iframes--;
      w.sim.push({ tick, boxes, x: p.x, y: p.y, vx: p.vx, vy: p.vy, state: p.state, g: p.grounded }); },
    frozen() { input.update(); w.feel.frozen(); }, render() {}, now: () => 0, raf: () => 0, caf: () => {} });
  w.feel = attachFeel({ events, loop: w.loop, camera: { shake() {}, kick() {} } });
  w.step = (n = 1) => w.loop.step(n);
  w.step(3); w.sim.length = 0; w.ev.length = 0; w.t0 = w.loop.tick;
  return w;
}

function measure(t) { TUNING = t; const out = {};
  // 1. mash attack every 4 loop ticks: loop ticks from first press to the 3rd hit landing, and to the 6th
  for (const [name, dummy] of [['string_on_hit', {}], ['string_whiff', { x: 900 }]]) {
    const w = world({ dummy }); const swings = [];
    for (let i = 0; i < 200; i++) { if (i % 4 === 0) w.input.script.tap('attack'); w.step(1); }
    for (const e of w.ev) if (e.t === 'x:swing') swings.push(e.tick - w.t0);
    out[name] = { swingTicks: swings.slice(0, 7), hits: w.ev.filter((e) => e.t === 'hit').length };
  }
  // 1b. chase: hold toward the dummy while mashing (real play): hits landed in 200 loop ticks, tick of 3rd and 6th hit
  { const w = world(); w.input.script.hold('right'); for (let i = 0; i < 200; i++) { if (i % 4 === 0) w.input.script.tap('attack'); w.step(1); }
    const h = w.ev.filter((e) => e.t === 'hit').map((e) => e.tick - w.t0); out.chase = { hits: h.length, third: h[2], sixth: h[5], ninth: h[8] }; }
  // 2. hold attack (mouse held down)
  { const w = world(); w.input.script.hold('attack'); w.step(120); out.hold_attack = { swings: w.ev.filter((e) => e.t === 'x:swing').map((e) => e.tick - w.t0) }; }
  // 3. a press 2 ticks into hit 1's startup: does hit 2 come?
  { const w = world(); w.input.script.tap('attack'); w.step(2); w.input.script.tap('attack'); w.step(60); out.early_press = { swings: w.ev.filter((e) => e.t === 'x:swing').length }; }
  // 4. jump: apex height, ticks to apex, ticks to land (held), tap height
  for (const [name, hold] of [['jump_full', 60], ['jump_tap', 1]]) {
    const w = world({ dummy: null }); w.input.script.hold('jump', hold); w.step(80);
    const ys = w.sim.map((s) => s.y), top = Math.min(...ys); out[name] = { heightPx: FEET - 28 - top + (ys[0] - (FEET - 28)) * 0 , apexTick: ys.indexOf(top) + 1, landTick: w.sim.findIndex((s, i) => i > 3 && s.g) + 1 };
  }
  // 5. air: jump, then mash attack at the dummy placed in the air path (tall dummy): air swings + hits per airtime
  { const w = world({ dummy: { x: 424, y: FEET, h: 120 } }); w.input.script.hold('jump', 30); w.step(8);
    let n = 0; for (let i = 0; i < 120; i++) { if (i % 4 === 0) w.input.script.tap('attack'); w.step(1); if (w.p.grounded) break; n++; }
    out.air_string = { swings: w.ev.filter((e) => e.t === 'x:swing').length, hits: w.ev.filter((e) => e.t === 'hit').length, airLoopTicks: n + 8 }; }
  // 6. right click in the air: jump, at the apex press special
  { const w = world({ dummy: null }); w.input.script.hold('jump', 60); w.step(21); const y0 = w.p.y, x0 = w.p.x; w.input.script.hold('right'); w.input.script.tap('special'); w.step(60);
    const ys = w.sim.slice(21).map((s) => s.y); out.air_vault = { started: w.ev.some((e) => e.t === 'x:vault'), risePx: Math.round(y0 - Math.min(...ys)), forwardPx: Math.round(Math.max(...w.sim.map((s) => s.x)) - x0), ember: w.p.ember }; }
  // 7. dash then jump on the 5th dash tick: horizontal distance covered by landing
  { const w = world({ dummy: null }); w.input.script.hold('right'); w.step(20); const x0 = w.p.x; w.input.script.tap('dash'); w.step(5); w.input.script.hold('jump', 30); w.step(1);
    let i = 0; while (i++ < 120) { w.step(1); if (w.p.grounded && i > 5) break; } out.dash_jump = { distancePx: Math.round(w.p.x - x0), ticks: i + 6 }; }
  // 8. feel per hit tier
  { const w = world(); for (let i = 0; i < 80; i++) { if (i % 4 === 0) w.input.script.tap('attack'); w.step(1); }
    out.feel = { stops: w.ev.filter((e) => e.t === 'hitstop').map((e) => e.a).slice(0, 3), shakes: w.ev.filter((e) => e.t === 'shake').map((e) => e.a).slice(0, 3), kicks: w.ev.filter((e) => e.t === 'kick').map((e) => e.a).slice(0, 3), dummyPushPx: Math.round(w.dummy.x - 424) }; }
   return out; }
const A = measure(PLAY), C = measure(CLASSIC_TUNING);
const T = [
  ['(number) 3rd hit of a mashed string lands by loop tick 36 (was 40)', (m) => m.chase.third <= 36],
  ['6 hits of a chased string by tick 95 (was 113)', (m) => m.chase.sixth <= 95],
  ['a whiffed string reaches its 3rd swing by tick 40 (was 48)', (m) => m.string_whiff.swingTicks[2] <= 40],
  ['holding attack keeps swinging (>= 6 swings in 120 ticks)', (m) => m.hold_attack.swings.length >= 6],
  ['a press during startup is kept', (m) => m.early_press.swings >= 2],
  ['3 air swings land in one airtime', (m) => m.air_string.hits >= 3],
  ['the special works in the air and rises >= 48 px', (m) => m.air_vault.started && m.air_vault.risePx >= 48],
  ['a dash-jump covers >= 220 px (was 163)', (m) => m.dash_jump.distancePx >= 220],
  ['a held jump hangs: lands on tick >= 42 at the same 68 px height', (m) => m.jump_full.landTick >= 42 && Math.abs(m.jump_full.heightPx - 68) <= 1],
  ['(number) light hits shake (was none), the finisher stops 7 (was 6)', (m) => m.feel.shakes.length >= 3 && m.feel.stops[2] === 7],
];
let failed = 0;
for (const [name, f] of T) {
  // targets marked (number) are tuning numbers both rule sets share (chain frames, shake): no control, the baseline is the 'was' figure
  const ok = f(A), ctl = name.includes('(number)') ? false : f(C);
  if (ok && !ctl) console.log(`PASS ${name}`);
  else { failed++; console.log(`FAIL ${name}${ok ? ' — CONTROL: the R6 rule set passed too' : ''}`); }
}
console.log(JSON.stringify({ play: A, classic: C }));
console.log(failed ? `feel: ${failed} check(s) FAILED` : 'feel: all checks passed');
process.exit(failed ? 1 : 0);
