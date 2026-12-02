// COMBAT checks: the Ferry Pole kit against DESIGN_LOCK, measured from OUTSIDE the attack machine.
// Node only. Owner: COMBAT (R4).
//   node tools/checks/combat.mjs            (tools/check.mjs runs every tools/checks/*.mjs)
//   node tools/checks/combat.mjs --sheet out/r4-combat/sheets   also writes the FX contact sheets (then LOOK at them)
//
// How it measures. Each case builds the real stack the game uses: core/loop.js (update / frozen),
// core/input.js driven through input.script, the PHYS controller, the combat kit and the feel
// bridge, with a kit target as the dummy. Frame data is read from what the HIT SYSTEM is handed
// each sim tick (hits.debugBoxes()) and from what the body can do (when held movement resumes),
// never from the attack machine's own phase counters.
//   - a "tick" in frame data is a SIM tick (an update() call). Hitstop ticks are frozen() calls and
//     are not frames. Convention: the tick the press is first seen is startup f1.
//   - every check that stands for a claim carries a negative control that MUST fail; a control
//     that passes fails the check.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createLoop } from '../../src/engine/core/loop.js';
import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { TEAM, HITF } from '../../src/engine/phys/hitbox.js';
import { TUNING as PLAY_TUNING_R7, CLASSIC_TUNING as TUNING } from '../../src/game/player/tuning.js';
import { createPlayerController, createPlayerBody, STATES } from '../../src/game/player/controller.js';
import { COMBAT_STATES, PLAYER_ID } from '../../src/game/player/combat.js';
import { createCamera } from '../../src/engine/world/camera.js';
import { createCombatFx } from '../../src/game/fx/index.js';
import { PixelBuf } from '../../src/engine/art/pixelbuf.js';
import { MAT } from '../../src/engine/art/materials.js';
import {
  createCombatKit, attachFeel, createTarget, FERRY_POLE, WEAPON_SOURCE, HITX, HEART_LIGHT, heartRadius, flashAmt, sectorBox,
} from '../../src/game/combat/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const JW = LOCK.weapons.find((w) => w.id === 'ferry_pole'), JT = LOCK.player.tuning;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the rig every case runs on ---------------------------------------------------------------------
const FLOOR = 25, FEET = FLOOR * 16;
function flatMap(w = 80, h = 30) { const m = new Tilemap(w, h); for (let x = 0; x < w; x++) for (let y = FLOOR; y < h; y++) m.set(x, y, TK.SOLID, 1); return m; }

/**
 * @param {{ tuning?: any, weapon?: any, feel?: boolean, crit?: number, seed?: number, dummy?: any | null, x?: number,
 *           inject?: (w: any) => void }} [o]
 */
function world(o = {}) {
  const map = flatMap();
  const input = createInput({ target: null }), events = createEvents();
  const controller = createPlayerController(o.tuning ?? TUNING);
  const kit = createCombatKit({ events, controller, seed: o.seed ?? 7, weapon: o.weapon, critChance: o.crit ?? 0 });
  const p = createPlayerBody(o.x ?? 200, FEET, controller.T);
  kit.initPlayer(p);
  const dummy = o.dummy === null ? null : kit.addTarget(createTarget({ id: 100, x: (o.x ?? 200) + 24, y: FEET, hp: 1000, joss: null, ...(o.dummy ?? {}) }));
  const w = {
    map, input, events, controller, kit, p, dummy,
    /** one entry per SIM tick: { tick (loop), boxes: player hitboxes [{attack, x, y, w, h}], x, vx, vy, y, state, hp } */
    sim: /** @type {any[]} */ ([]),
    /** loop ticks that ran frozen() */
    frozen: /** @type {number[]} */ ([]),
    /** events seen: { type, tick, a, b, c, d } */
    ev: /** @type {any[]} */ ([]),
    /** called between kit.submit and kit.resolve (tests add enemy boxes here) */
    inject: o.inject ?? null,
  };
  for (const type of ['hit', 'kill', 'hitstop', 'shake', 'kick', 'player:hurt', 'pickup', 'x:swing', 'x:vault', 'x:stagger', 'x:player-dead', 'x:hit-fx', 'x:dmg', 'x:recover'])
    events.on(type, (a, b, c, d) => w.ev.push({ type, tick: w.loop.tick, a, b, c, d }));
  w.loop = createLoop({
    update(dt, tick) {
      input.update();
      kit.update(p, input, map, dt, tick);
      kit.submit(p);
      if (w.inject) w.inject(w);
      const boxes = kit.hits.debugBoxes().hit.filter((b) => b.owner === PLAYER_ID);
      kit.resolve(p);
      if (p.iframes > 0) p.iframes--;
      w.sim.push({ tick, boxes, x: p.x, y: p.y, vx: p.vx, vy: p.vy, state: p.state, hp: p.hp, grounded: p.grounded, dash: p.dashTicks > 0 });
    },
    frozen(dt, tick) { input.update(); w.frozen.push(tick); if (o.stepShake !== false) w.feel.frozen(); if (w.onFrozen) w.onFrozen(tick); },
    render() {}, now: () => 0, raf: () => 0, caf: () => {},
  });
  /** o.camera: a real camera (engine/world/camera.js) for the shake / kick cases; o.stepShake false = a scene that never calls feel.frozen() */
  w.camera = o.camera ?? { shake() {}, kick() {} };
  w.feel = attachFeel({ events, loop: w.loop, camera: w.camera, enabled: o.feel ?? true });
  /** run until `n` more SIM ticks have happened (hitstop ticks pass in between) */
  w.simTicks = (n) => { const want = w.sim.length + n; let guard = 0; while (w.sim.length < want && guard++ < 10000) w.loop.step(1); };
  w.tap = (a) => input.script.tap(a);
  /** press `a` so that it is first seen on the SIM tick with index i (0-based), then keep stepping */
  w.tapAtSim = (a, i) => { while (w.sim.length < i) w.loop.step(1); /* consume any frozen ticks before the sim tick */ while (w.loop.hitstopLeft() > 0) w.loop.step(1); input.script.tap(a); };
  w.settle = () => { w.simTicks(3); w.sim.length = 0; w.frozen.length = 0; w.ev.length = 0; };
  return w;
}

/** runs of consecutive sim ticks that carried a player hitbox: [{ start, len, attack }] (indices into w.sim) */
function runs(sim) {
  const out = [];
  for (let i = 0; i < sim.length; i++) {
    const b = sim[i].boxes[0];
    if (!b) continue;
    const last = out[out.length - 1];
    if (last && last.start + last.len === i && last.attack === b.attack) last.len++;
    else out.push({ start: i, len: 1, attack: b.attack });
  }
  return out;
}
/** first sim index >= from where the held direction moves the body (vx along dir) */
function firstMove(sim, from, dir = 1) {
  // "walks again" = the held direction ACCELERATES the body (the attack's own step only ever decays)
  for (let i = Math.max(1, from); i < sim.length; i++) if (!sim[i].boxes.length && sim[i].vx * dir > sim[i - 1].vx * dir + 1 && sim[i].vx * dir > 1) return i;
  return -1;
}

/**
 * The 3-hit string on the dummy, measured from outside. Presses: hit 1 at sim 0; each next press on
 * the first active tick of the hit before; `right` is held from the start, so the first tick the
 * body walks again marks the end of the last recovery.
 * @returns {{ startup: number[], active: number[], recovery: number[], damage: number[], stops: number[], reach: number, flags: number[] }}
 */
function measureCombo(o = {}, hitsWanted = 3) {
  const w = world(o);
  if (o.setup) o.setup(w);
  w.settle();
  const hp0 = w.dummy.hp;
  w.input.script.hold('right');
  w.tap('attack');
  let pressed = 1, guard = 0;
  while (guard++ < 400) {
    w.loop.step(1);
    const r = runs(w.sim);
    if (pressed < hitsWanted && r.length === pressed && w.loop.hitstopLeft() === 0) { w.tap('attack'); pressed++; }
    const last = r[r.length - 1];
    if (r.length === hitsWanted && last && firstMove(w.sim, last.start + last.len) >= 0) break;
  }
  const r = runs(w.sim);
  const startup = [], active = [], recovery = [];
  for (let k = 0; k < r.length; k++) {
    active.push(r[k].len);
    const end = r[k].start + r[k].len;                          // first sim index after the active frames
    const next = k + 1 < r.length ? r[k + 1].start : firstMove(w.sim, end);
    // gap = recovery of this hit (+ startup of the next when chained): split below
    recovery.push(next - end);
  }
  // hit 1 startup: sim index of its first hitbox (press seen on sim 0 = startup f1)
  startup.push(r[0] ? r[0].start : -1);
  const hitEv = w.ev.filter((e) => e.type === 'hit');
  // hitstop: frozen loop ticks right after each hit's loop tick
  const stops = hitEv.map((e) => { let n = 0; while (w.frozen.includes(e.tick + 1 + n)) n++; return n; });
  let reach = 0;
  for (const s of w.sim) for (const b of s.boxes) reach = Math.max(reach, b.x + b.w - (s.x + 6));
  return { w, r, startup, active, gaps: recovery, damage: hitEv.map((e) => e.c), flags: hitEv.map((e) => e.d), stops, reach, lost: hp0 - w.dummy.hp };
}

/**
 * startup / active / recovery of all three hits, all observed from outside. The FRAMES come from three WHIFFED runs
 * (1, 2 and 3 presses, the dummy out of reach): R4-fix lets a hit that LANDED chain out of early recovery
 * (TUNING.combat.chainFromRecoveryF, check `chain-on-hit`), so only a whiff plays the locked recovery in full.
 * Damage, hitstop, flags and reach come from a string that lands.
 */
function frameData(o = {}) {
  const far = { ...o, dummy: { ...(o.dummy ?? {}), x: 900 } };
  const a = measureCombo(far, 1), b = measureCombo(far, 2), w3 = measureCombo(far, 3), c = measureCombo(o, 3);
  const s1 = a.startup[0], r1 = a.gaps[0];
  const s2 = b.gaps[0] - r1, r2 = b.gaps[1];
  const s3 = w3.gaps[1] - r2, r3 = w3.gaps[2];
  return { startup: [s1, s2, s3], active: w3.active, recovery: [r1, r2, r3], damage: c.damage, stops: c.stops, reach: c.reach, flags: c.flags, lost: c.lost, runs: c, landedGaps: c.gaps, landedActive: c.active };
}

// ---- 1. weapon data and locked constants vs DESIGN_LOCK -------------------------------------------------
{
  const at = (o, path) => path.split('.').reduce((v, k) => (v === undefined ? v : v[k]), o);
  const diff = (json) => {
    const bad = [];
    for (const [path, get] of Object.entries(WEAPON_SOURCE)) if (!eq(at(json, path), get(FERRY_POLE))) bad.push(`${path}: lock ${JSON.stringify(at(json, path))} vs code ${JSON.stringify(get(FERRY_POLE))}`);
    return bad;
  };
  const bad = diff(JW);
  const vaultDmg = Number(/(\d+) damage/.exec(JW.special.effect)?.[1]), vaultTiles = Number(/vault (\d+) tiles/.exec(JW.special.effect)?.[1]);
  if (FERRY_POLE.special.damage !== vaultDmg) bad.push(`special damage: lock ${vaultDmg} vs code ${FERRY_POLE.special.damage}`);
  if (TUNING.combat.vault.heightPx !== vaultTiles * 16 || TUNING.combat.vault.forwardPx !== vaultTiles * 16) bad.push(`vault ${vaultTiles} tiles vs ${TUNING.combat.vault.heightPx}/${TUNING.combat.vault.forwardPx} px`);
  const HL = LOCK.palettes.hero.heart_light;
  if (HEART_LIGHT.color !== parseInt(HL.color.slice(1), 16) || HEART_LIGHT.radiusFull !== HL.radius_full_hp || HEART_LIGHT.radius10 !== HL.radius_10pct_hp || HEART_LIGHT.intensity !== HL.intensity) bad.push('heart_light differs');
  const hb = TUNING.combat.hurtbox;
  if (hb[2] !== LOCK.player.hurtbox_px.w || hb[3] !== LOCK.player.hurtbox_px.h) bad.push('hurtbox size differs');
  const death = LOCK.player.animations.find((a) => a.id === 'death').ticks.reduce((s, v) => s + v, 0);
  if (TUNING.combat.deathF !== death) bad.push(`death ticks: lock ${death} vs ${TUNING.combat.deathF}`);
  const air = LOCK.player.animations.find((a) => a.id === 'air_attack').ticks;
  if (FERRY_POLE.air.startup !== air[0] || FERRY_POLE.air.active !== air[1] + air[2] || FERRY_POLE.air.recovery !== air[3]) bad.push('air attack frames differ from player.animations air_attack');
  // control: a lock whose hit-1 startup is 4 must be reported
  const wrong = JSON.parse(JSON.stringify(JW)); wrong.combo.startup_f[0] = 4;
  if (bad.length) fail('weapon-lock', bad.join('; '));
  else if (!diff(wrong).length) fail('weapon-lock', 'CONTROL: a changed DESIGN_LOCK startup was not noticed');
  else pass('weapon-lock', `ferry_pole reach ${FERRY_POLE.reach}, combo dmg ${JW.combo.damage}, frames ${JW.combo.startup_f}/${JW.combo.active_f}/${JW.combo.recovery_f}, vault ${vaultDmg} dmg ${vaultTiles} tiles, heart-light ${HL.radius_full_hp}->${HL.radius_10pct_hp}, death ${death} f = DESIGN_LOCK; changed-lock control caught`);
}

// ---- 2. the 3-hit combo lands on the dummy with exactly the DESIGN_LOCK frame data ----------------------
let comboRun = null;
{
  const m = frameData();
  comboRun = m;
  const C = JW.combo;
  const problems = [];
  if (!eq(m.startup, C.startup_f)) problems.push(`startup ${m.startup} != ${C.startup_f}`);
  if (!eq(m.active, C.active_f)) problems.push(`active ${m.active} != ${C.active_f}`);
  if (!eq(m.recovery, C.recovery_f)) problems.push(`recovery ${m.recovery} != ${C.recovery_f}`);
  if (!eq(m.damage, C.damage)) problems.push(`damage per hit ${m.damage} != ${C.damage}`);
  if (m.lost !== C.damage.reduce((a, b) => a + b, 0)) problems.push(`dummy lost ${m.lost} hp`);
  if (m.reach !== JW.reach_px) problems.push(`farthest hitbox edge ${m.reach} px from the body centre != reach ${JW.reach_px}`);
  if (!(m.flags[2] & HITF.FINISHER) || (m.flags[0] & HITF.FINISHER)) problems.push(`finisher flag on the wrong hit (${m.flags})`);
  // control: a weapon whose first hit starts 1 tick early and recovers 1 tick longer must NOT measure as the lock
  const c1 = FERRY_POLE.combo[0];
  const off = { ...FERRY_POLE, combo: [{ ...c1, startup: 4, recovery: 11, total: 18 }, FERRY_POLE.combo[1], FERRY_POLE.combo[2]] };
  const ctl = frameData({ weapon: off });
  if (problems.length) fail('combo-frames', problems.join('; '));
  else if (eq(ctl.startup, C.startup_f) && eq(ctl.recovery, C.recovery_f)) fail('combo-frames', 'CONTROL: a weapon with startup 4 / recovery 11 measured as 5 / 10');
  else pass('combo-frames', `sim ticks from the hit system (whiffed string): startup ${m.startup} active ${m.active} recovery ${m.recovery}; landed string: damage ${m.damage} (dummy -${m.lost}), reach ${m.reach} px; control weapon measured ${ctl.startup[0]}/${ctl.active[0]}/${ctl.recovery[0]} and was caught`);
}

// ---- 2b. R4-fix: a hit that LANDED chains out of early recovery; a whiff and a blocked hit do not ------------
{
  const problems = [], S = JW.combo.startup_f, R = JW.combo.recovery_f, CH = TUNING.combat.chainFromRecoveryF;
  // gap between two swings' hitboxes = recovery frames played + the next startup. Landed: recovery f1 .. f(chain - 1).
  const wantLanded = [CH[0] - 1 + S[1], CH[1] - 1 + S[2]], wantFull = [R[0] + S[1], R[1] + S[2]];
  const landed = comboRun.landedGaps.slice(0, 2);
  if (!eq(landed, wantLanded)) problems.push(`landed string: gaps between swings ${landed}, want ${wantLanded} (recovery cut at f${CH})`);
  if (!eq(comboRun.landedActive, JW.combo.active_f)) problems.push(`landed string: active frames ${comboRun.landedActive}`);
  // the finisher never chains: its recovery is the lock's even when it lands (the body walks again after 22)
  if (comboRun.landedGaps[2] !== R[2]) problems.push(`finisher recovery after a landed hit ${comboRun.landedGaps[2]}, want ${R[2]}`);
  // a hit that deals 0 (a target that blocks, like the Bone Broker's abacus) is not a landed hit: the full recovery plays
  const blocked = measureCombo({ setup: (w) => { w.dummy.onHit = (hit) => { hit.damage = 0; return true; }; } }, 3).gaps.slice(0, 2);
  if (!eq(blocked, wantFull)) problems.push(`blocked string (0 damage): gaps ${blocked}, want the full recoveries ${wantFull}`);
  const whiff = measureCombo({ dummy: { x: 900 } }, 3).gaps.slice(0, 2);
  if (!eq(whiff, wantFull)) problems.push(`whiffed string: gaps ${whiff}, want the full recoveries ${wantFull}`);
  // a press that only arrives late in a landed hit's recovery starts the next hit on that very tick
  {
    const w = world(); w.settle(); w.tap('attack');
    w.tapAtSim('attack', S[0] + JW.combo.active_f[0] + 6);              // seen on recovery f7 of hit 1 (sim index = frames before it)
    w.simTicks(30);
    const r = runs(w.sim);
    if (r.length !== 2 || r[1].start !== S[0] + JW.combo.active_f[0] + 6 + S[1]) problems.push(`late press on recovery f7 of a landed hit: hit 2's first box at sim ${r[1]?.start}, want ${S[0] + JW.combo.active_f[0] + 6 + S[1]}`);
  }
  // mashed string on a dummy: press to finisher contact, in loop ticks (hitstop included)
  let mash = -1;
  {
    const w = world(); w.settle();
    for (let k = 0; k < 80 && mash < 0; k++) { if (k % 5 === 0) w.tap('attack'); w.loop.step(1); const h = w.ev.filter((e) => e.type === 'hit'); if (h.length >= 3) mash = k; }
  }
  if (mash < 0 || mash > 44) problems.push(`mashed string: finisher contact on loop tick ${mash} after the first press (was 56 before the chain; want 44 or less)`);
  // control: with the chain tuned away the landed string must measure as the full recoveries
  const off = measureCombo({ tuning: { ...TUNING, combat: { ...TUNING.combat, chainFromRecoveryF: [99, 99] } } }, 3).gaps.slice(0, 2);
  if (problems.length) fail('chain-on-hit', problems.join('; '));
  else if (!eq(off, wantFull)) fail('chain-on-hit', `CONTROL: with the chain tuned away the landed string measured ${off}, not ${wantFull}`);
  else pass('chain-on-hit', `landed hits 1 / 2: the next swing's boxes ${landed} sim ticks after the last active frame (recovery f${CH[0] - 1} / f${CH[1] - 1} + startup ${S[1]} / ${S[2]}); whiffs ${whiff}, blocked ${blocked}; finisher recovery ${comboRun.landedGaps[2]}; late press chains on its own tick; mashed finisher contact on loop tick ${mash}; chain-off control measured ${off} and was caught`);
}

// ---- 3. hitstop freezes exactly N ticks per tier, one event per tick, the largest wins -------------------
{
  const H = JT.hitstop_f, problems = [];
  const want = [H.light, H.light, H.finisher];
  if (!eq(comboRun.stops, want)) problems.push(`frozen ticks after hits 1/2/3 ${comboRun.stops} != ${want}`);
  // nothing in the sim moves during a stop: the sim log has no entry for a frozen loop tick, and the
  // body is where it was when the sim resumes minus one tick of motion at most (checked through x)
  const w = comboRun.runs.w;
  for (const t of w.frozen) if (w.sim.some((s) => s.tick === t)) problems.push(`loop tick ${t} ran both frozen() and update()`);
  // largest-only: the finisher kills an ELITE (tier 10) and hits a plain target (tier 6) on one tick -> ONE hitstop of 10
  {
    const w2 = world({ dummy: { hp: 10, elite: true } });
    w2.kit.addTarget(createTarget({ id: 101, x: 224, y: FEET, hp: 1000, joss: null }));
    w2.p.comboNext = 2; w2.p.comboIdle = 0;                                  // next press is the finisher
    w2.settle(); w2.tap('attack'); w2.simTicks(14);
    const tickOfHit = w2.ev.find((e) => e.type === 'hit')?.tick;
    const stops = w2.ev.filter((e) => e.type === 'hitstop' && e.tick === tickOfHit), hitsThen = w2.ev.filter((e) => e.type === 'hit' && e.tick === tickOfHit).length;
    let n = 0; while (w2.frozen.includes(tickOfHit + 1 + n)) n++;
    if (hitsThen !== 2 || stops.length !== 1 || stops[0].a !== H.crit_parry_elite_kill || n !== H.crit_parry_elite_kill) problems.push(`elite kill + plain hit on one tick: ${hitsThen} hits, ${stops.length} hitstop event(s) ${stops.map((s) => s.a)}, ${n} frozen ticks (want 1 event of ${H.crit_parry_elite_kill})`);
    const shakes = w2.ev.filter((e) => e.type === 'shake' && e.tick === tickOfHit);
    if (shakes.length !== 1 || shakes[0].a !== JT.shake_trauma.finisher) problems.push(`shake on the finisher: ${shakes.map((s) => s.a)} (want one ${JT.shake_trauma.finisher})`);
  }
  // control: with the feel bridge off no tick freezes, and the same measurement must not report 3 / 3 / 6
  const ctl = measureCombo({ feel: false }, 3);
  if (problems.length) fail('hitstop', problems.join('; '));
  else if (eq(ctl.stops, want)) fail('hitstop', 'CONTROL: hitstop disabled still measured as 3 / 3 / 6');
  else pass('hitstop', `frozen ticks after hits 1/2/3 = ${comboRun.stops} (light ${H.light}, finisher ${H.finisher}); elite kill + plain hit on one tick = one ${H.crit_parry_elite_kill}-tick stop and one shake; bridge-off control measured ${ctl.stops} and was caught`);
}

// ---- 4. dash i-frames block damage on frames 1..8, not on 9 ---------------------------------------------
{
  const [I0, I1] = JT.dash_iframes.value, problems = [];
  /** dash through a wide enemy box that exists on dash frames [from, to] (frame 1 = the tick the dash press is seen) */
  const run = (from, to, o = {}) => {
    let t0 = -1;
    const w = world({ dummy: null, ...o, inject: (w) => {
      if (t0 < 0) return;
      const f = w.sim.length - t0 + 1;                    // dash frame of THIS sim tick (the log entry is pushed after inject)
      if (f >= from && f <= to) w.kit.hits.hitbox(70000 + f, 2000, TEAM.ENEMY, 100, FEET - 40, 400, 44, 10, 140, 120, 8, 0, TEAM.PLAYER);
    } });
    w.settle();
    w.input.script.hold('right'); w.simTicks(8);
    t0 = w.sim.length; w.tap('dash'); w.simTicks(16);
    const dashed = w.sim.slice(t0, t0 + 10).filter((s) => s.dash).length;
    return { hp: w.p.hp, dashed, hurt: w.ev.filter((e) => e.type === 'player:hurt').length };
  };
  const through = run(I0, I1), late = run(I1 + 1, I1 + 1), still = run(I0, I1, { tuning: { ...TUNING, dashIframes: [99, 99] } });
  if (through.dashed < 9) problems.push(`the dash lasted ${through.dashed} ticks`);
  if (through.hp !== 100 || through.hurt !== 0) problems.push(`a box on dash frames ${I0}-${I1} dealt damage (hp ${through.hp})`);
  if (late.hp !== 90 || late.hurt !== 1) problems.push(`a box on dash frame ${I1 + 1} did not hit (hp ${late.hp})`);
  if (problems.length) fail('dash-iframes', problems.join('; '));
  else if (still.hp === 100) fail('dash-iframes', 'CONTROL: with i-frames tuned off the dash still took no damage');
  else pass('dash-iframes', `a 10-damage box over the whole path on dash frames ${I0}-${I1}: hp 100; on frame ${I1 + 1}: hp ${late.hp}; i-frames-off control took damage (hp ${still.hp}) and was caught`);
}

// ---- 5. combo window: buffer from the first active frame, string kept for 20 idle ticks, late press = hit 1 ----
{
  const CW = JT.combo_window, problems = [];
  const S = JW.combo.startup_f, A = JW.combo.active_f, R = JW.combo.recovery_f;
  /** hit 1 (whiff, no hitstop), then a second press seen on sim index `at`; returns the second swing's startup (or -1) */
  const second = (at, o = {}) => {
    const w = world({ dummy: null, ...o });
    w.settle(); w.tap('attack'); w.simTicks(at);
    w.tap('attack'); w.simTicks(40);
    const r = runs(w.sim);
    return { n: r.length, startup: r[1] ? r[1].start - Math.max(at, S[0] + A[0] + R[0]) : -1, start2: r[1]?.start ?? -1 };
  };
  const end1 = S[0] + A[0] + R[0];                         // sim index of the first idle tick after hit 1 (idle tick 1)
  // a press during startup (sim 2 = startup f3) is dropped
  const early = second(2);
  if (early.n !== 1) problems.push(`a press on startup f3 queued a second hit`);
  // a press on the first active frame (sim index S) is kept: hit 2 starts right after recovery -> its hitbox at end1 + startup 2
  const buffered = second(S[0]);
  if (buffered.start2 !== end1 + S[1]) problems.push(`press on active f1: hit 2's first hitbox at sim ${buffered.start2}, want ${end1 + S[1]}`);
  // idle tick k is sim index end1 + k - 1. Tick 20 continues (startup 6 = hit 2), tick 21 restarts (startup 5 = hit 1)
  const last = second(end1 + CW.reset_idle_f - 1), late = second(end1 + CW.reset_idle_f);
  if (last.startup !== S[1]) problems.push(`press on idle tick ${CW.reset_idle_f}: startup ${last.startup}, want hit 2's ${S[1]}`);
  if (late.startup !== S[0]) problems.push(`press on idle tick ${CW.reset_idle_f + 1}: startup ${late.startup}, want hit 1's ${S[0]} (late press must restart the string)`);
  // the lock's allow_until_recovery_f bounds the buffer: a weapon with a long recovery drops a press on recovery f13
  {
    const c1 = FERRY_POLE.combo[0], long = { ...FERRY_POLE, combo: [{ ...c1, recovery: 20, total: c1.startup + c1.active + 20 }, FERRY_POLE.combo[1], FERRY_POLE.combo[2]] };
    const run = (rf) => { const w = world({ dummy: null, weapon: long }); w.settle(); w.tap('attack'); w.simTicks(S[0] + A[0] + rf - 1); w.tap('attack'); w.simTicks(50); return runs(w.sim).length; };
    if (run(CW.allow_until_recovery_f) !== 2) problems.push(`recovery f${CW.allow_until_recovery_f} press was not buffered`);
    if (run(CW.allow_until_recovery_f + 1) !== 1) problems.push(`recovery f${CW.allow_until_recovery_f + 1} press was buffered`);
  }
  // control: with the idle reset tuned away the late press continues the string, which this check must notice
  const ctl = second(end1 + CW.reset_idle_f, { tuning: { ...TUNING, combo: { ...TUNING.combo, resetIdleF: 999 } } });
  if (problems.length) fail('combo-window', problems.join('; '));
  else if (ctl.startup === S[0]) fail('combo-window', 'CONTROL: with reset_idle_f removed the late press still restarted the string');
  else pass('combo-window', `startup press dropped; active-f1 press chains with no gap; idle tick ${CW.reset_idle_f} -> hit 2 (startup ${last.startup}), idle tick ${CW.reset_idle_f + 1} -> hit 1 (startup ${late.startup}); buffer closes after recovery f${CW.allow_until_recovery_f}; no-reset control gave startup ${ctl.startup} and was caught`);
}

// ---- 6. cancels: dash (any recovery frame, startup f1-2, keeps the index), jump (late recovery of hits 1-2) ----
{
  const problems = [];
  const S = JW.combo.startup_f, A = JW.combo.active_f, R = JW.combo.recovery_f;
  const mk = () => { const w = world({ dummy: null }); w.settle(); return w; };
  const firstDash = (w) => w.sim.findIndex((s) => s.dash);
  // dash pressed on recovery f1 starts on that tick
  { const w = mk(); w.tap('attack'); w.simTicks(S[0] + A[0]); w.tap('dash'); w.simTicks(20); if (firstDash(w) !== S[0] + A[0]) problems.push(`dash on recovery f1 started at sim ${firstDash(w)}, want ${S[0] + A[0]}`); }
  // dash pressed on active f1 waits for recovery f1 (active frames cannot be cancelled)
  { const w = mk(); w.tap('attack'); w.simTicks(S[0]); w.tap('dash'); w.simTicks(20); if (firstDash(w) !== S[0] + A[0] || runs(w.sim)[0]?.len !== A[0]) problems.push(`dash on active f1: started at sim ${firstDash(w)}, active ran ${runs(w.sim)[0]?.len} (want ${S[0] + A[0]} and ${A[0]})`); }
  // dash on startup f2 cancels the swing (no hitbox ever), on f3 it does not
  { const w = mk(); w.tap('attack'); w.simTicks(1); w.tap('dash'); w.simTicks(20); if (firstDash(w) !== 1 || runs(w.sim).length !== 0) problems.push(`dash on startup f2 did not cancel (dash at ${firstDash(w)}, ${runs(w.sim).length} swing)`); }
  { const w = mk(); w.tap('attack'); w.simTicks(2); w.tap('dash'); w.simTicks(20); if (runs(w.sim).length !== 1) problems.push('dash on startup f3 cancelled the swing'); }
  // a dash keeps the combo index: hit 1, dash on recovery f1, attack right after the dash -> hit 2 (startup 6)
  {
    const w = mk(); w.tap('attack'); w.simTicks(S[0] + A[0]); w.tap('dash'); w.simTicks(JT.dash_duration.value + 1);
    const at = w.sim.length; w.tap('attack'); w.simTicks(30);
    const r = runs(w.sim);
    if (!r[1] || r[1].start - at !== S[1]) problems.push(`attack after a dash-cancel: startup ${r[1] ? r[1].start - at : 'none'}, want hit 2's ${S[1]}`);
  }
  // jump pressed on recovery f1 of hit 1 fires on the first late-recovery frame; never out of the finisher
  const lateF = Math.floor(R[0] * TUNING.combat.jumpCancelFrom) + 1;
  { const w = mk(); w.tap('attack'); w.simTicks(S[0] + A[0]); w.tap('jump'); w.simTicks(20); const j = w.sim.findIndex((s) => s.vy < 0); if (j !== S[0] + A[0] + lateF - 1) problems.push(`jump out of hit 1: left the ground at sim ${j}, want recovery f${lateF} = sim ${S[0] + A[0] + lateF - 1}`); }
  {
    const w = mk(); w.p.comboNext = 2; w.p.comboIdle = 0; w.tap('attack'); w.simTicks(S[2] + A[2]);
    for (let i = 0; i < R[2] - 7; i++) { w.tap('jump'); w.simTicks(1); }      // mash jump through the recovery (the last 7 presses would outlive it in the buffer)
    if (w.sim.some((s) => s.vy < 0)) problems.push('jump cancelled the finisher');
  }
  if (problems.length) fail('cancels', problems.join('; '));
  else pass('cancels', `dash: recovery f1 at once, active waits for recovery, startup f2 cancels and f3 does not (the pair is its own control), index survives a dash; jump: hit 1 from recovery f${lateF}, never the finisher`);
}

// ---- 7. air attack, plunge tiers and pogo, the Vault and Ember ---------------------------------------------
{
  const problems = [], P = JT.plunge, H = JT.hitstop_f;
  // air attack frames (jump, then attack while rising; no target)
  {
    const w = world({ dummy: null }); w.settle();
    w.input.script.hold('jump'); w.simTicks(6); const at = w.sim.length; w.tap('attack'); w.simTicks(30);
    const r = runs(w.sim);
    if (!r[0] || r[0].start - at !== FERRY_POLE.air.startup || r[0].len !== FERRY_POLE.air.active) problems.push(`air attack startup/active ${r[0] ? r[0].start - at : '-'}/${r[0]?.len}, want ${FERRY_POLE.air.startup}/${FERRY_POLE.air.active}`);
  }
  /** drop the body `up` px above the floor at x, plunge at once; the dummy stands at dummyX */
  const plunge = (up, dx) => {
    const w = world({ dummy: { hp: 1000 } }); w.settle();
    w.p.y -= up; w.p.prevY = w.p.y; w.p.grounded = false; w.dummy.x = w.p.x + dx - 2; w.dummy.prevX = w.dummy.x;
    w.input.script.hold('down'); w.tap('attack'); w.simTicks(70);
    const hit = w.ev.filter((e) => e.type === 'hit');
    let stop = 0; if (hit[0]) while (w.frozen.includes(hit[0].tick + 1 + stop)) stop++;
    const iHit = hit[0] ? w.sim.findIndex((s) => s.tick === hit[0].tick) : -1;
    return { hit, stop, vyAfter: iHit >= 0 ? w.sim[iHit + 1]?.vy : 0, minYAfter: iHit >= 0 ? Math.min(...w.sim.slice(iHit).map((s) => s.y)) : 0, yHit: iHit >= 0 ? w.sim[iHit].y : 0 };
  };
  const direct = plunge(70, 0), shock = plunge(40, 22), high = plunge(140, 22);
  const PL = FERRY_POLE.plunge;
  if (direct.hit[0]?.c !== PL.damage || !(direct.hit[0].d & HITX.PLUNGE) || (direct.hit[0].d & HITX.SHOCK)) problems.push(`plunge direct hit: ${JSON.stringify(direct.hit[0])}, want ${PL.damage} with the plunge flag`);
  if (direct.stop !== H.heavy_or_plunge) problems.push(`plunge hitstop ${direct.stop}, want ${H.heavy_or_plunge}`);
  if (!(direct.vyAfter < 0) || Math.abs((direct.yHit - direct.minYAfter) - P.bounce_on_hit_px) > 4) problems.push(`pogo: vy after ${direct.vyAfter}, rose ${direct.yHit - direct.minYAfter} px (want about ${P.bounce_on_hit_px})`);
  if (shock.hit[0]?.c !== PL.shockDamage || !(shock.hit[0].d & HITX.SHOCK)) problems.push(`landing wave at 22 px: ${JSON.stringify(shock.hit[0])}, want ${PL.shockDamage} with the shock flag`);
  if (high.hit[0]?.c !== PL.shockDamage * P.bonus_mult) problems.push(`wave after a ${Math.round(140 / 16 * 10) / 10}-tile fall: damage ${high.hit[0]?.c}, want ${PL.shockDamage * P.bonus_mult}`);
  if (plunge(40, P.shockwave_radius_tiles * 16 + 20).hit.length) problems.push('the landing wave reached past 1.5 tiles');
  // Vault: 1 Ember, 20 damage at the plant, 5 tiles up and forward at the apex, no vault without Ember
  {
    const w = world({ dummy: { hp: 1000 } }); w.settle();
    const x0 = w.p.x, y0 = w.p.y, e0 = w.p.ember;
    w.tap('special'); w.simTicks(60);
    const hit = w.ev.find((e) => e.type === 'hit');
    let stop = 0; if (hit) while (w.frozen.includes(hit.tick + 1 + stop)) stop++;
    // the apex: the highest point, and the x on the first tick the body stops rising
    let apex = { y: w.sim[0].y, x: 0 }; for (const s of w.sim) if (s.y < apex.y) apex.y = s.y;
    const launch = w.sim.findIndex((s) => s.vy < 0); apex.x = w.sim.find((s, i) => i > launch && s.vy >= 0).x;
    const V = TUNING.combat.vault, first = w.sim.findIndex((s) => s.boxes.length);
    if (first !== V.startupF) problems.push(`vault startup ${first}, want ${V.startupF}`);
    if (hit?.c !== FERRY_POLE.special.damage || stop !== H.heavy_or_plunge) problems.push(`vault plant: damage ${hit?.c} stop ${stop}, want ${FERRY_POLE.special.damage} and ${H.heavy_or_plunge}`);
    if (Math.abs((y0 - apex.y) - V.heightPx) > 2) problems.push(`vault apex ${y0 - apex.y} px up, want ${V.heightPx} +-2`);
    if (Math.abs((apex.x - x0) - V.forwardPx) > 4) problems.push(`vault forward at the apex ${apex.x - x0} px, want ${V.forwardPx} +-4`);
    if (w.p.ember !== e0 - 1) problems.push(`ember ${e0} -> ${w.p.ember}`);
    // spend the rest, then a press must do nothing; one Ember returns after regen_f
    w.p.ember = 0; w.p.emberT = 0; w.simTicks(30); w.sim.length = 0; w.tap('special'); w.simTicks(20);
    if (w.sim.some((s) => s.boxes.length || s.vy < 0)) problems.push('vault fired with no Ember');
    w.simTicks(JT.ember.regen_f - 51);
    if (w.p.ember !== 0) problems.push('Ember came back early'); w.simTicks(2);
    if (w.p.ember !== 1) problems.push(`Ember after ${JT.ember.regen_f} f: ${w.p.ember}`);
  }
  if (problems.length) fail('air-plunge-vault', problems.join('; '));
  else pass('air-plunge-vault', `air attack ${FERRY_POLE.air.startup}/${FERRY_POLE.air.active}; plunge direct ${PL.damage} + ${H.heavy_or_plunge}-tick stop + pogo ${direct.yHit - direct.minYAfter} px, wave ${PL.shockDamage} inside 1.5 tiles only, x${P.bonus_mult} after a high fall; vault: plant ${FERRY_POLE.special.damage}, apex ${TUNING.combat.vault.heightPx} px up and forward, 1 Ember, regen ${JT.ember.regen_f} f`);
}

// ---- 8. being hurt, fading health, death, the heart-light ---------------------------------------------------
{
  const problems = [], F = JT.fading_health;
  const w = world({ dummy: { hp: 1000 } }); w.settle();
  const x0 = w.p.x;
  const ok = w.kit.hurtPlayer(w.p, 20, w.p.x + 40, w.p.y);
  if (!ok || w.p.hp !== 80 || Math.abs(w.p.fading - 20 * F.convert_pct / 100) > 1e-9) problems.push(`hurt 20: hp ${w.p.hp} fading ${w.p.fading}`);
  if (w.p.iframes !== JT.hurt_iframes.value || w.p.vx !== -JT.hurt_knockback.value[0] || w.p.vy !== -JT.hurt_knockback.value[1]) problems.push(`i-frames ${w.p.iframes}, knockback ${w.p.vx}/${w.p.vy}`);
  if (w.kit.hurtPlayer(w.p, 20, w.p.x + 40, w.p.y) !== false || w.p.hp !== 80) problems.push('a second hit landed during hurt i-frames');
  const stopEv = w.ev.find((e) => e.type === 'hitstop'), shakeEv = w.ev.find((e) => e.type === 'shake');
  if (stopEv?.a !== JT.hitstop_f.player_hurt || shakeEv?.a !== JT.shake_trauma.player_hurt) problems.push(`hurt feel: hitstop ${stopEv?.a} shake ${shakeEv?.a}`);
  w.simTicks(1);
  const n = w.frozen.length;
  if (n !== JT.hitstop_f.player_hurt) problems.push(`hurt froze ${n} ticks, want ${JT.hitstop_f.player_hurt}`);
  // input lock: holding toward the source does nothing for hurt_input_lock ticks
  w.input.script.hold('right'); w.simTicks(JT.hurt_input_lock.value - 2);
  if (w.p.x >= x0) problems.push('moved toward the blow during the input lock');
  w.input.script.release('right');
  // fading: holds drain_delay_f, then drains drain_hp_per_s
  w.simTicks(F.drain_delay_f - JT.hurt_input_lock.value + 1); const f0 = w.p.fading; w.simTicks(60);
  if (Math.abs((f0 - w.p.fading) - F.drain_hp_per_s) > 0.5) problems.push(`fading drained ${f0 - w.p.fading} in 60 f, want ${F.drain_hp_per_s}`);
  // dealing damage wins 15% of it back
  {
    const w2 = world({ dummy: { hp: 1000 } }); w2.settle();
    w2.kit.hurtPlayer(w2.p, 50, w2.p.x - 40, w2.p.y); w2.simTicks(JT.hurt_input_lock.value + 2);
    w2.p.x = 200 - 6; w2.p.vx = 0; w2.dummy.x = 216; w2.simTicks(1);
    const hp = w2.p.hp; w2.input.script.hold('right'); w2.simTicks(1); w2.input.script.release('right'); w2.tap('attack'); w2.simTicks(12);
    const dealt = w2.ev.filter((e) => e.type === 'hit').reduce((s, e) => s + e.c, 0);
    if (dealt !== 10 || Math.abs((w2.p.hp - hp) - dealt * F.restore_pct_of_damage_dealt / 100) > 1e-9) problems.push(`recovery: dealt ${dealt}, hp +${w2.p.hp - hp}`);
  }
  // death
  {
    const w3 = world({ dummy: null }); w3.settle();
    w3.kit.hurtPlayer(w3.p, 500, w3.p.x - 40, w3.p.y); w3.simTicks(40);
    const x = w3.p.x; w3.input.script.hold('right'); w3.tap('attack'); w3.simTicks(20);
    if (!w3.p.dead || w3.p.state !== 'dead' || w3.p.hp !== 0 || w3.p.x !== x || runs(w3.sim).length) problems.push(`death: dead ${w3.p.dead} state ${w3.p.state} moved ${w3.p.x - x}`);
    if (!w3.ev.some((e) => e.type === 'x:player-dead')) problems.push('no x:player-dead event');
    if (w3.kit.hurtPlayer(w3.p, 5, 0, 0)) problems.push('a dead body took damage');
  }
  // heart-light: 72 px at full, 32 px at 10%, linear, never below
  const HL = LOCK.palettes.hero.heart_light;
  const r100 = heartRadius(100, 100), r10 = heartRadius(10, 100), r55 = heartRadius(55, 100), r1 = heartRadius(1, 100);
  if (r100 !== HL.radius_full_hp || r10 !== HL.radius_10pct_hp || Math.abs(r55 - (HL.radius_full_hp + HL.radius_10pct_hp) / 2) > 1e-9 || r1 !== HL.radius_10pct_hp) problems.push(`heart radius 100/55/10/1% = ${r100}/${r55}/${r10}/${r1}`);
  // control: the R3 scene formula (20 + 52 f) misses the 10% anchor
  const r3 = (f) => 20 + 52 * f;
  // flash: 2 white ticks then a fade, by loop tick
  const fl = [0, 1, 2, 3, 7, 8].map((d) => flashAmt(100, 100 + d, JT.hit_flash.enemy_white_f, JT.hit_flash.enemy_tint_fade_f));
  if (fl[0] !== 1 || fl[1] !== 1 || !(fl[2] < 1 && fl[2] > 0) || !(fl[4] > 0) || fl[5] !== 0) problems.push(`flash by tick ${fl}`);
  if (problems.length) fail('hurt-death-heart', problems.join('; '));
  else if (r3(0.1) === HL.radius_10pct_hp) fail('hurt-death-heart', 'CONTROL: the R3 formula also meets the 10% anchor');
  else pass('hurt-death-heart', `hurt: -20 hp, ${20 * F.convert_pct / 100} fading, ${JT.hurt_iframes.value} i-frames, ${n}-tick stop, knockback ${JT.hurt_knockback.value}, input lock; fading drains ${F.drain_hp_per_s}/s after ${F.drain_delay_f} f; ${F.restore_pct_of_damage_dealt}% of damage dealt comes back; death locks the body; heart-light ${r100}/${r55}/${r10} px at 100/55/10% (R3 formula gives ${r3(0.1).toFixed(1)} at 10%: control caught)`);
}

// ---- 9. targets: poise, stagger, knockback, kill, Joss ---------------------------------------------------------
{
  const problems = [];
  // fodder (poise 0): every hit staggers 14 f and is pushed about 5 px by a light hit
  {
    const w = world({ dummy: { hp: 1000 } }); w.settle();
    const x0 = w.dummy.x; w.tap('attack'); w.simTicks(18);
    if (w.dummy.staggers !== 1 || w.dummy.x - x0 < 3 || w.dummy.x - x0 > 7) problems.push(`fodder: staggers ${w.dummy.staggers}, pushed ${w.dummy.x - x0} px (want 1 and about 5)`);
    const st = w.ev.find((e) => e.type === 'x:stagger'); if (st?.b !== FERRY_POLE.combo[0].hitstun) problems.push(`hitstun ${st?.b}`);
  }
  // poise 30: hits 1 and 2 (10 + 10) are absorbed, the finisher (18 x 3) breaks it
  {
    const m = measureCombo({ dummy: { hp: 1000, poise: 30 } }, 3), d = m.w.dummy;
    const st = m.w.ev.filter((e) => e.type === 'x:stagger');
    if (d.staggers !== 0 || d.breaks !== 1 || st.length !== 1 || m.lost !== 38) problems.push(`poise 30: staggers ${d.staggers} breaks ${d.breaks} events ${st.length} lost ${m.lost}`);
  }
  // a planted target (knockMult 0) is not pushed
  { const w = world({ dummy: { hp: 1000, knockMult: 0 } }); w.settle(); const x0 = w.dummy.x; w.tap('attack'); w.simTicks(18); if (w.dummy.x !== x0) problems.push('a planted target moved'); }
  // kill: one 'kill', 1-3 Joss that the player picks up
  {
    const w = world({ dummy: { hp: 10, joss: [1, 3] } }); w.settle(); w.tap('attack'); w.simTicks(200);
    const kills = w.ev.filter((e) => e.type === 'kill'), picks = w.ev.filter((e) => e.type === 'pickup');
    if (kills.length !== 1 || !w.dummy.dead) problems.push(`kill events ${kills.length}`);
    if (w.kit.joss.dropped < 1 || w.kit.joss.dropped > 3 || picks.length !== w.kit.joss.dropped || w.p.joss !== w.kit.joss.dropped) problems.push(`joss dropped ${w.kit.joss.dropped}, picked ${picks.length}, purse ${w.p.joss}`);
  }
  if (problems.length) fail('targets', problems.join('; '));
  else pass('targets', 'fodder staggers 14 f and slides about 5 px; poise 30 absorbs 10 + 10 and breaks on the finisher (18 x 3); a planted target stays; a kill emits one kill and 1-3 Joss that reach the purse');
}

// ---- 10. crit and determinism; presses made during hitstop are not lost -------------------------------------------
{
  const problems = [], H = JT.hitstop_f;
  { const m = measureCombo({ crit: 1 }, 1); if (m.damage[0] !== 10 * JT.crit.mult || !(m.flags[0] & HITF.CRIT) || m.stops[0] !== H.crit_parry_elite_kill) problems.push(`forced crit: damage ${m.damage[0]} flags ${m.flags[0]} stop ${m.stops[0]}`); }
  /** a scripted fight; returns a digest of everything that moved */
  const fight = (seed, crit) => {
    const w = world({ seed, crit, dummy: { hp: 60, joss: [1, 3], respawnF: 50, knockMult: 0 } }); w.settle();
    // per round: the string, a dash out of the finisher, back, an air attack, a vault, a plunge; [action, ticks to wait]
    const round = [['attack', 6], ['attack', 18], ['attack', 30], ['dash', 14], ['home', 2], ['+jump', 8], ['attack', 4], ['-jump', 40],
      ['special', 70], ['home', 2], ['+jump', 22], ['+down', 1], ['attack', 2], ['-jump', 1], ['-down', 50], ['home', 2]];
    for (let i = 0; i < 6; i++) for (const [a, n] of round) {
      if (a === 'home') { w.p.x = 194; w.p.rx = 0; w.p.vx = 0; w.p.facing = 1; }
      else if (a[0] === '+') w.input.script.hold(a.slice(1)); else if (a[0] === '-') w.input.script.release(a.slice(1)); else w.tap(a);
      w.simTicks(n);
    }
    let h = 2166136261 >>> 0;
    const mix = (v) => { h = Math.imul(h ^ (Math.round(v * 16) | 0), 16777619) >>> 0; };
    for (const s of w.sim) { mix(s.x); mix(s.y); mix(s.hp); mix(s.tick); }
    mix(w.dummy.x); mix(w.dummy.hp); mix(w.p.joss); mix(w.kit.stats.crits); mix(w.kit.stats.damage);
    return { h, crits: w.kit.stats.crits, hits: w.kit.stats.hits, states: new Set(w.sim.map((s) => s.state)) };
  };
  const a = fight(7, 0.5), b = fight(7, 0.5), c = fight(8, 0.5);
  if (a.h !== b.h) problems.push('the same seed and script gave two different fights');
  if (a.hits < 8 || a.crits < 1 || a.crits >= a.hits) problems.push(`fight too thin to mean anything: ${a.hits} hits, ${a.crits} crits`);
  const unknown = [...a.states].filter((s) => !STATES.includes(s) && !COMBAT_STATES.includes(s));
  if (unknown.length) problems.push(`unknown body states ${unknown}`);
  for (const s of ['atk1', 'atk2', 'atk3', 'air_attack', 'vault']) if (!a.states.has(s)) problems.push(`the fight never showed state ${s}`);
  // hitstop input: a press on the first frozen tick after hit 1 still chains hit 2
  {
    const w = world(); w.settle(); w.tap('attack');
    let guard = 0; while (!w.ev.some((e) => e.type === 'hit') && guard++ < 60) w.loop.step(1);
    w.tap('attack'); w.simTicks(40);                                        // seen on the first frozen tick
    // the hit landed, so hit 2 chains from recovery f(chain) (R4-fix): its startup f1 is that frame
    const r = runs(w.sim), S = JW.combo, end1 = S.startup_f[0] + S.active_f[0] + TUNING.combat.chainFromRecoveryF[0] - 1;
    if (r.length !== 2 || r[1].start !== end1 + S.startup_f[1]) problems.push(`press during hitstop: ${r.length} swings, hit 2 at sim ${r[1]?.start} (want ${end1 + S.startup_f[1]})`);
  }
  if (problems.length) fail('crit-determinism', problems.join('; '));
  else if (a.h === c.h) fail('crit-determinism', 'CONTROL: seed 8 gave the same fight as seed 7 (crits are not seeded)');
  else pass('crit-determinism', `forced crit = x${JT.crit.mult} damage + ${H.crit_parry_elite_kill}-tick stop; a 6-round scripted fight (${a.hits} hits, ${a.crits} crits, all 5 attack states seen) repeats exactly for seed 7; seed 8 control differs; a press made during hitstop chains`);
}

// ---- 11. geometry: the hitboxes come from the same arcs the smears are painted from ------------------------------
{
  const problems = [];
  for (const a of [...FERRY_POLE.combo, FERRY_POLE.air]) {
    for (let i = 0; i < a.active; i++) {
      const b = sectorBox(a.arc, (i + 1) / a.active, a.ground);
      if (!eq(b, Array.from(a.boxes.subarray(i * 4, i * 4 + 4)))) problems.push(`${a.id} frame ${i + 1} box differs from its arc`);
    }
    const last = a.boxes.subarray((a.active - 1) * 4);
    if (last[0] + last[2] !== FERRY_POLE.reach) problems.push(`${a.id} reaches ${last[0] + last[2]} px`);
    if (a.ground && last[1] + last[3] > 2) problems.push(`${a.id} box goes ${last[1] + last[3]} px under the floor`);
  }
  if (problems.length) fail('arc-geometry', problems.join('; '));
  else pass('arc-geometry', `c1 c2 c3 air: every active frame's box is its swept sector's bounds, far edge ${FERRY_POLE.reach} px, clipped at the floor`);
}

// ==== R4-fix (round-4 critics): feel during the stop, the lethal blow, the pogo lock, flash stamps, numbers ============

// ---- 12. kick: one directional camera push per hit tick; shake and kick step THROUGH the hitstop ------------------
{
  const problems = [], KK = TUNING.combat.kick;
  const cam = () => { const c = createCamera(); c.setBounds(0, 0, 4000, 2000); c.snapTo(2000, 1000); return c; };
  /** the finisher on the dummy with a real camera; returns the view offset on every loop tick from the hit on */
  const finisher = (o = {}) => {
    const camera = cam(), w = world({ camera, ...o });
    w.p.comboNext = 2; w.p.comboIdle = 0; w.settle(); w.tap('attack');
    const base = { x: camera.x, y: camera.y }, seen = [];
    let hitTick = -1;
    for (let k = 0; k < 40; k++) {
      w.loop.step(1);
      if (hitTick < 0) { const h = w.ev.find((e) => e.type === 'hit'); if (h) hitTick = h.tick; }
      if (hitTick >= 0) { const v = camera.view(1); seen.push({ frozen: w.frozen.includes(w.loop.tick - 1), dx: v.x - base.x, dy: v.y - base.y, kick: camera.kickX }); }
    }
    return { w, seen, hitTick, kicks: w.ev.filter((e) => e.type === 'kick') };
  };
  const a = finisher();
  const stop = a.seen.filter((f) => f.frozen);
  if (a.kicks.length !== 1 || a.kicks[0].a !== KK.finisher || a.kicks[0].b !== 0) problems.push(`finisher: kick events ${JSON.stringify(a.kicks.map((k) => [k.a, k.b]))}, want one [${KK.finisher}, 0] (facing right)`);
  if (a.kicks[0] && a.kicks[0].tick !== a.hitTick) problems.push('the kick was not emitted on the hit tick');
  if (stop.length !== JT.hitstop_f.finisher) problems.push(`finisher froze ${stop.length} ticks in this rig`);
  const distinct = new Set(stop.map((f) => `${f.dx},${f.dy}`)).size;
  if (distinct < 3) problems.push(`view offset over the ${stop.length} frozen ticks took ${distinct} value(s): ${stop.map((f) => `${f.dx},${f.dy}`).join(' ')} (want it to move: shake re-rolls and the kick decays)`);
  if (!(a.seen[0].dx >= 2)) problems.push(`impact frame offset x ${a.seen[0].dx}, want the push along the blow (>= 2 px)`);
  // R5: read the camera's own kick (the view offset also carries the shake, which at shake_trauma.finisher 0.6 can out-roll the decayed kick on the last frozen tick)
  if (!(Math.abs(stop[stop.length - 1].kick) < Math.abs(a.seen[0].kick) * 0.5)) problems.push(`the kick did not decay during the stop (${a.seen[0].kick} -> ${stop[stop.length - 1].kick})`);
  // light hit: 2 px, no shake; a hit to the LEFT pushes left
  {
    const camera = cam(), w = world({ camera, dummy: { x: 200 - 40 } });
    w.p.facing = -1; w.settle(); w.input.script.hold('left'); w.simTicks(1); w.input.script.release('left'); w.tap('attack'); w.simTicks(12);
    const k = w.ev.filter((e) => e.type === 'kick');
    if (k.length !== 1 || k[0].a !== -KK.light || k[0].b !== 0) problems.push(`light hit facing left: kicks ${JSON.stringify(k.map((e) => [e.a, e.b]))}, want one [${-KK.light}, 0]`);
    if (JT.shake_trauma.light === 0 && w.ev.some((e) => e.type === 'shake')) { problems.push('a light hit shook the camera'); /* R7: light hits shake a little (shake_trauma.light) */ }
  }
  // plunge: a direct dive hit kicks DOWN; two targets hit on one tick give ONE kick
  {
    const camera = cam(), w = world({ camera, dummy: { hp: 1000 } }); w.settle();
    w.p.y -= 70; w.p.prevY = w.p.y; w.p.grounded = false; w.dummy.x = w.p.x - 2;
    w.input.script.hold('down'); w.tap('attack'); w.simTicks(20);
    const k = w.ev.filter((e) => e.type === 'kick');
    if (!k[0] || k[0].a !== 0 || k[0].b !== KK.plunge) problems.push(`plunge direct hit: kick ${JSON.stringify(k[0] && [k[0].a, k[0].b])}, want [0, ${KK.plunge}]`);
  }
  {
    const w = world({ camera: cam() }); w.kit.addTarget(createTarget({ id: 101, x: 226, y: FEET, hp: 1000, joss: null }));
    w.settle(); w.tap('attack'); w.simTicks(12);
    const hitTick = w.ev.find((e) => e.type === 'hit')?.tick;
    const n = w.ev.filter((e) => e.type === 'hit' && e.tick === hitTick).length, k = w.ev.filter((e) => e.type === 'kick' && e.tick === hitTick).length;
    if (n !== 2 || k !== 1) problems.push(`two targets on one tick: ${n} hits, ${k} kick event(s) (want 2 and 1)`);
  }
  // being hurt: pushed away from the blow, and the 8 frozen ticks shake
  {
    const camera = cam(), w = world({ camera }); w.settle();
    w.kit.hurtPlayer(w.p, 10, w.p.x + 40, w.p.y);
    const k = w.ev.find((e) => e.type === 'kick');
    if (!k || k.a !== -KK.hurt) problems.push(`hurt from the right: kick ${k && k.a}, want ${-KK.hurt}`);
    const offs = []; w.onFrozen = () => { const v = camera.view(1); offs.push(`${Math.round(v.x - camera.x)},${Math.round(v.y - camera.y)}`); };
    w.simTicks(1);
    if (new Set(offs).size < 4) problems.push(`hurt stop: view offsets ${offs.join(' ')} (want the shake to run through the ${offs.length} frozen ticks)`);
  }
  // control: a scene that never calls feel.frozen() holds one offset for the whole stop (the round-4 finding)
  const ctl = finisher({ stepShake: false }), ctlStop = ctl.seen.filter((f) => f.frozen);
  const ctlDistinct = new Set(ctlStop.map((f) => `${f.dx},${f.dy}`)).size;
  if (problems.length) fail('kick-and-stop-shake', problems.join('; '));
  else if (ctlDistinct !== 1) fail('kick-and-stop-shake', `CONTROL: without feel.frozen() the view still moved during the stop (${ctlDistinct} offsets)`);
  else pass('kick-and-stop-shake', `finisher: one kick [${KK.finisher}, 0] on the hit tick, view offset over the ${stop.length} frozen ticks ${stop.map((f) => `${f.dx},${f.dy}`).join(' ')}; light ${KK.light} px (left hit pushes left, no shake); plunge [0, ${KK.plunge}]; two targets = one kick; hurt pushes ${KK.hurt} px away and shakes through its stop; no-frozen-step control held ${ctlStop[0].dx},${ctlStop[0].dy} for all ${ctlStop.length} ticks and was caught`);
}

// ---- 13. the lethal blow: a 20 f stop, 0.9 trauma, the body keeps a third of the knockback -------------------------
{
  const problems = [], L = TUNING.combat.lethal;
  const die = (o = {}) => {
    const w = world({ dummy: null, ...o }); w.settle();
    const x0 = w.p.x;
    w.kit.hurtPlayer(w.p, 500, w.p.x + 40, w.p.y);
    const stopEv = w.ev.filter((e) => e.type === 'hitstop'), shakeEv = w.ev.filter((e) => e.type === 'shake');
    w.simTicks(60);
    return { stop: stopEv.map((e) => e.a), shake: shakeEv.map((e) => e.a), frozen: w.frozen.length, slid: Math.abs(w.p.x - x0), dead: w.p.dead, events: w.ev.filter((e) => e.type === 'x:player-dead').length };
  };
  const d = die();
  if (!eq(d.stop, [L.hitstopF]) || !eq(d.shake, [L.trauma])) problems.push(`lethal hit asked for stop ${d.stop} shake ${d.shake}, want one ${L.hitstopF} and one ${L.trauma}`);
  if (d.frozen !== L.hitstopF) problems.push(`lethal hit froze ${d.frozen} ticks`);
  if (!d.dead || d.events !== 1) problems.push(`dead ${d.dead}, x:player-dead x${d.events}`);
  if (!(d.slid <= 9)) problems.push(`the corpse slid ${d.slid} px (was 23; want 9 or less)`);
  // a hit that does not kill keeps the hurt tier (8 / 0.7: check 8 asserts it); control: knockKeep 1 slides the old distance
  const ctl = die({ tuning: { ...TUNING, combat: { ...TUNING.combat, lethal: { ...L, knockKeep: 1 } } } });
  if (problems.length) fail('lethal-blow', problems.join('; '));
  else if (ctl.slid <= 9) fail('lethal-blow', `CONTROL: with the full knockback the corpse slid only ${ctl.slid} px`);
  else pass('lethal-blow', `the killing hit: ${d.frozen} frozen ticks (hurt tier ${JT.hitstop_f.player_hurt}), trauma ${d.shake[0]} (hurt ${JT.shake_trauma.player_hurt}), corpse slides ${d.slid} px; full-knockback control slid ${ctl.slid} px and was caught`);
}

// ---- 14. pogo: no new plunge for replungeLockF ticks after a bounce; the kept press dives when the lock ends -------
{
  const problems = [], LOCKF = TUNING.combat.replungeLockF;
  /** plunge onto a planted dummy, hold down and mash attack every 2 loop ticks; returns the loop ticks between direct hits */
  const pogo = (o = {}) => {
    const w = world({ dummy: { hp: 100000, knockMult: 0 }, ...o }); w.settle();
    w.p.y -= 60; w.p.prevY = w.p.y; w.p.grounded = false; w.dummy.x = w.p.x - 2; w.dummy.prevX = w.dummy.x;
    w.input.script.hold('down');
    for (let k = 0; k < 260; k++) { if (k % 2 === 0) w.tap('attack'); w.loop.step(1); }
    const dives = w.ev.filter((e) => e.type === 'hit' && (e.d & HITX.PLUNGE) && !(e.d & HITX.SHOCK));
    const gaps = dives.slice(1).map((e, i) => e.tick - dives[i].tick);
    // sim ticks from each bounce to the next dive's hover start (state 'plunge' again)
    const simAt = (tick) => w.sim.findIndex((s) => s.tick === tick);
    const relock = dives.slice(0, -1).map((e) => { const i = simAt(e.tick); let j = i + 1; while (j < w.sim.length && w.sim[j].state !== 'plunge') j++; return j - i; });
    return { n: dives.length, gaps, relock, dmg: dives.reduce((a, e) => a + e.c, 0), ticks: 260 };
  };
  const a = pogo();
  if (a.n < 4) problems.push(`the mashed pogo chained only ${a.n} dives in 260 ticks (the kept press should re-dive after every lock)`);
  if (a.relock.some((r) => r !== LOCKF)) problems.push(`sim ticks from a bounce to the next hover ${a.relock} (want ${LOCKF}: the kept press dives on the lock's last tick)`);
  const dps = a.dmg / (a.ticks / 60), string = (10 + 10 + 18) / ((40 + 22) / 60);
  if (!(dps < string)) problems.push(`pogo ${dps.toFixed(1)} dmg/s is not under the ground string's ${string.toFixed(1)}`);
  // control: with the lock tuned away the dives come back at the round-4 rate (15 loop ticks apart)
  const ctl = pogo({ tuning: { ...TUNING, combat: { ...TUNING.combat, replungeLockF: 0 } } });
  if (problems.length) fail('pogo-lock', problems.join('; '));
  else if (!(ctl.gaps[0] <= 16) || ctl.n <= a.n) fail('pogo-lock', `CONTROL: with the lock off the dives were ${ctl.gaps.slice(0, 4)} ticks apart (${ctl.n} dives)`);
  else pass('pogo-lock', `mashed pogo on a planted target: ${a.n} dives in ${a.ticks} ticks, ${a.gaps[0]} loop ticks apart (${LOCKF}-tick lock, then the kept press dives) = ${dps.toFixed(1)} dmg/s against the string's ${string.toFixed(1)}; lock-off control: ${ctl.n} dives ${ctl.gaps[0]} ticks apart (${(ctl.dmg / (ctl.ticks / 60)).toFixed(1)} dmg/s) and was caught`);
}

// ---- 15. flash stamps and the blink: what a DRAW sees (the loop counts the tick up before it renders) ----------------
{
  const problems = [];
  // the hero: hurt during update tick T; the frames drawn after tick T, T+1, ... read loop.tick T+1, T+2, ...
  const w = world({ dummy: null }); w.settle();
  const T0 = w.loop.tick;                                  // the next update's tick
  w.inject = (ww) => { if (ww.loop.tick === T0) ww.kit.hurtPlayer(ww.p, 10, ww.p.x + 40, ww.p.y); };
  const drawn = [], blink = [];
  for (let k = 0; k < 90; k++) {
    w.loop.step(1);
    const lt = w.loop.tick;                                 // what a draw after this tick reads
    drawn.push({ white: lt >= w.p.hurtTick && lt - w.p.hurtTick < 2, rim: w.kit.playerFlash(w.p, lt) === 1 });
    blink.push({ hidden: w.kit.heroBlink(w.p), lock: w.p.hurtLock > 0, ifr: w.p.iframes });
  }
  const run = (key) => { let n = 0; while (drawn[n] && drawn[n][key]) n++; return n; };
  if (run('white') !== 2) problems.push(`a 2-tick window on hurtTick shows on ${run('white')} drawn tick(s) from the hit frame on (want 2)`);
  if (run('rim') !== JT.hit_flash.player_red_rim_f) problems.push(`kit.playerFlash is on for ${run('rim')} drawn ticks (want ${JT.hit_flash.player_red_rim_f})`);
  // blink: never during the knockback lock, at most 2 hidden ticks in a row, 2 on / 2 off through the i-frames
  let worst = 0, cur = 0, hiddenInLock = 0, hiddenTotal = 0, ifr = 0;
  for (const b of blink) { if (b.ifr > 0) ifr++; if (b.hidden) { cur++; hiddenTotal++; if (b.lock) hiddenInLock++; } else cur = 0; if (cur > worst) worst = cur; }
  if (worst !== 2) problems.push(`longest run of hidden ticks ${worst} (want 2 = blink_every_f ${JT.hurt_iframes.blink_every_f} / 2)`);
  if (hiddenInLock) problems.push(`hidden on ${hiddenInLock} tick(s) of the knockback lock`);
  if (hiddenTotal < 16) problems.push(`hidden on only ${hiddenTotal} of ${ifr} i-frame ticks`);
  if (w.kit.heroBlink({ ...w.p, iframes: 6, hurtLock: 0, dead: true })) problems.push('a dead body blinks');
  // a kit target: its flash is white on exactly the 2 frames drawn after the hit
  {
    const w2 = world(); w2.settle(); w2.tap('attack');
    let guard = 0; while (!w2.ev.some((e) => e.type === 'hit') && guard++ < 60) w2.loop.step(1);
    const f = [0, 1, 2, 3].map((k) => w2.kit.flash(w2.dummy, w2.loop.tick + k));
    if (f[0] !== 1 || f[1] !== 1 || f[2] >= 1) problems.push(`target flash on the frames drawn after the hit: ${f} (want 1, 1, then the tint)`);
  }
  // control: the round-4 stamp (the update tick itself) shows one frame fewer
  const old = { white: 0, rim: 0 };
  for (let lt = T0 + 1; lt < T0 + 8; lt++) { if (lt - T0 < 2) old.white++; if (lt - T0 < JT.hit_flash.player_red_rim_f) old.rim++; }
  if (problems.length) fail('flash-stamps-blink', problems.join('; '));
  else if (old.white !== 1 || old.rim !== JT.hit_flash.player_red_rim_f - 1) fail('flash-stamps-blink', `CONTROL: stamping the update tick would show ${old.white} / ${old.rim} frames`);
  else pass('flash-stamps-blink', `hurtTick = the first DRAWN tick: a 2-tick window shows 2 frames and the ${JT.hit_flash.player_red_rim_f} f rim ${run('rim')} (stamped with the update tick: ${old.white} and ${old.rim}, the round-4 finding); blink hides at most ${worst} ticks in a row (${hiddenTotal} of ${ifr} i-frame ticks), never in the knockback lock; target flash 1, 1, then tint`);
}

// ---- 16. a blocked swing: the target's stop is honoured, the string ends, nothing else fires -----------------------
{
  const problems = [];
  const block = (flag) => {
    const w = world();
    w.dummy.onHit = (hit) => { hit.damage = 0; hit.hitstop = 2; if (flag) hit.blocked = true; return true; };
    w.settle(); w.tap('attack'); w.simTicks(8);
    const frozen = w.frozen.length, blocks = w.kit.stats.blocks, recoil = 200 - 6 + TUNING.combat.lungePx[0] - w.p.x;
    w.tap('attack'); w.simTicks(40);
    const r = runs(w.sim);
    return { frozen, hits: w.ev.filter((e) => e.type === 'hit').length, kicks: w.ev.filter((e) => e.type === 'kick').length, second: r[1] ? r[1].start : -1, blocks, recoil };
  };
  const a = block(true), S = JW.combo.startup_f, A = JW.combo.active_f, R = JW.combo.recovery_f;
  if (a.frozen !== 2 || a.blocks !== 1) problems.push(`blocked swing: ${a.frozen} frozen ticks, ${a.blocks} block(s) counted (want 2 and 1)`);
  if (a.hits || a.kicks) problems.push(`a blocked swing emitted ${a.hits} hit / ${a.kicks} kick event(s)`);
  // the kept press starts hit ONE again (startup 5) after the whole recovery
  if (a.second !== S[0] + A[0] + R[0] + S[0]) problems.push(`after a block the next swing's first box is at sim ${a.second}, want ${S[0] + A[0] + R[0] + S[0]} (hit 1 again, full recovery)`);
  // control: 0 damage WITHOUT the blocked flag (an elite ward, i-frames) is ignored as before: no stop, the string goes on
  const ctl = block(false);
  if (problems.length) fail('blocked-swing', problems.join('; '));
  else if (ctl.frozen !== 0 || ctl.second !== S[0] + A[0] + R[0] + S[1]) fail('blocked-swing', `CONTROL: an unflagged 0-damage hit froze ${ctl.frozen} ticks, next swing at ${ctl.second}`);
  else pass('blocked-swing', `hit.blocked: the target's 2-tick stop runs, no hit / kick event, the next press is hit 1 after the full recovery (first box at sim ${a.second}); unflagged 0-damage control: no stop, hit 2 at sim ${ctl.second}`);
}

// ---- 16b. a dash pressed while an attack forbids it is held and fires on the first cancellable frame (combat-feel F5) ----
{
  const problems = [], S = JW.combo.startup_f, A = JW.combo.active_f;
  /** the finisher (whiffed); dash pressed so it is seen on sim index `at`; returns the sim index the dash starts on (-1 never) */
  const run = (at, o = {}) => {
    const w = world({ dummy: null, ...o }); w.p.comboNext = 2; w.p.comboIdle = 0; w.settle();
    w.tap('attack'); w.simTicks(at); w.tap('dash'); w.simTicks(40);
    return { dash: w.sim.findIndex((s) => s.dash), swings: runs(w.sim).length, active: runs(w.sim)[0]?.len ?? 0 };
  };
  const rec1 = S[2] + A[2];                                 // sim index of the finisher's recovery f1
  for (const at of [4, 7, 9, 12]) {                         // startup f5, f8, active f1, f4
    const r = run(at);
    if (r.dash !== rec1 || r.swings !== 1 || r.active !== A[2]) problems.push(`dash pressed on finisher tick ${at + 1}: dash at sim ${r.dash} (want recovery f1 = ${rec1}), ${r.swings} swing, ${r.active} active frames`);
  }
  // startup f1-2 still cancel at once (the lock's rule), and a held press does not outlive a hurt
  { const r = run(1); if (r.dash !== 1 || r.swings !== 0) problems.push(`dash on startup f2: dash at ${r.dash}, ${r.swings} swing(s)`); }
  // R5 (SYSTEMS, combat-feel F5 still open): the FINISHER's startup f3-4 cancel at once too (TUNING.combat.dashCancelFinisherStartupF 4);
  // control: at the lock's 2 the f3 press waits for recovery f1 again
  for (const at of [2, 3]) { const r = run(at); if (r.dash !== at || r.swings !== 0) problems.push(`dash on finisher startup f${at + 1}: dash at ${r.dash} (want ${at}, at once), ${r.swings} swing(s)`); }
  const ctlFin = run(2, { tuning: { ...TUNING, combat: { ...TUNING.combat, dashCancelFinisherStartupF: 2 } } });
  if (ctlFin.dash !== rec1) problems.push(`CONTROL: with the finisher window at 2 a dash on f3 came out at ${ctlFin.dash}, want ${rec1}`);
  {
    const w = world({ dummy: null }); w.p.comboNext = 2; w.p.comboIdle = 0; w.settle();
    w.tap('attack'); w.simTicks(4); w.tap('dash'); w.simTicks(2); w.kit.hurtPlayer(w.p, 5, w.p.x + 40, w.p.y); w.simTicks(40);
    if (w.sim.some((s) => s.dash)) problems.push('a dash held through an attack fired after the hero was hit out of it');
  }
  // control: with the hold tuned away the round-4 behaviour returns (the press dies in the 6 f buffer)
  const ctl = run(4, { tuning: { ...TUNING, combat: { ...TUNING.combat, dashHoldF: -1 } } });
  if (problems.length) fail('dash-hold', problems.join('; '));
  else if (ctl.dash !== -1) fail('dash-hold', `CONTROL: with the hold off a dash pressed on finisher tick 5 still came out (sim ${ctl.dash})`);
  else pass('dash-hold', `a dash pressed on finisher ticks 5, 8, 10 or 13 starts on recovery f1 (sim ${rec1}); startup f2 cancels at once, and the finisher's f3-4 too (window-2 control waits to ${rec1}); a hurt drops the held press; hold-off control never dashed and was caught`);
}

// ---- 17. combat FX: damage numbers, the hurt spray, the i-frame dim --------------------------------------------------
{
  const problems = [];
  /** a renderer that records what the FX submit */
  const fakeRenderer = () => { const calls = { sprites: [], rects: 0, lights: 0 }; let n = 0; return { calls, atlas: { add: (name, buf) => ({ name, w: buf.w, h: buf.h, id: n++ }) }, sprite(reg, x, y, layer, z) { calls.sprites.push({ name: reg.name, x, y, z }); }, rect() { calls.rects++; }, light() { calls.lights++; } }; };
  const digitsDrawn = (r) => r.calls.sprites.filter((c) => /^fx\.num/.test(c.name));
  const mk = (seed = 7) => {
    const w = world({ seed });
    const fx = createCombatFx({ events: w.events, seed, land: false, dash: false });
    const hero = new PixelBuf(64, 48, MAT.ACTOR); for (let y = 12; y < 44; y++) for (let x = 26; x < 38; x++) hero.set(x, y, 0x1a1626, MAT.ACTOR, 4, 0);
    fx.setHero(() => hero, 32, 44); fx.enter({ seed });
    const upd = w.loop;                                     // fx.tick runs after kit.resolve on sim ticks only (as in play.js)
    w.fxTick = () => fx.tick(w.p, w.loop.tick - 1);
    return { w, fx, hero, upd };
  };
  // (a) one number per hit, the hit's damage, rising 12 px over 30 loop ticks and gone after
  {
    const { w, fx } = mk(); w.settle(); w.tap('attack');
    let guard = 0; while (!w.ev.some((e) => e.type === 'x:dmg') && guard++ < 60) { w.loop.step(1); w.fxTick(); }
    const ev = w.ev.find((e) => e.type === 'x:dmg'), nums = fx.numbers();
    if (!ev || ev.c !== 10 || nums.length !== 1 || nums[0].value !== 10 || nums[0].crit) problems.push(`first hit: x:dmg ${JSON.stringify(ev && [ev.a, ev.b, ev.c])}, numbers ${JSON.stringify(nums)}`);
    if (ev && (Math.abs(ev.a - (w.dummy.x + w.dummy.w / 2)) > 1 || ev.b !== Math.round(w.dummy.y))) problems.push(`the number is not anchored on the struck body's top centre: ${ev.a},${ev.b} vs ${w.dummy.x + w.dummy.w / 2},${w.dummy.y}`);
    const born = w.loop.tick - 1, ys = [];
    for (const age of [1, 10, 30, 33, 34]) { const r = fakeRenderer(); fx.draw(r, born + age, w.p); const d = digitsDrawn(r); ys.push(d.length ? d[0].y : null); if (age === 1 && (d.length !== 2 || d[0].name !== 'fx.num.1' || d[1].name !== 'fx.num.0' || d[1].x - d[0].x !== 4)) problems.push(`"10" drew ${JSON.stringify(d)}`); }
    if (ys[0] === null || ys[2] === null || ys[0] - ys[2] < 11 || ys[0] - ys[2] > 12 || !(ys[1] < ys[0]) || ys[4] !== null) problems.push(`rise by age 1 / 10 / 30 / 33 / 34: ${ys} (want about 12 px up by 30, gone at 34)`);
  }
  // (b) the finisher adds a second number (not merged: it lands more than 6 ticks later); a crit is drawn in wrath
  {
    const { w, fx } = mk(); w.settle();
    for (let k = 0; k < 60; k++) { if (k % 5 === 0) w.tap('attack'); const n0 = w.sim.length; w.loop.step(1); if (w.sim.length > n0) w.fxTick(); }
    const vals = w.ev.filter((e) => e.type === 'x:dmg').map((e) => e.c);
    if (!eq(vals.slice(0, 3), [10, 10, 18]) || fx.stats.numbers < 3) problems.push(`string numbers ${vals}, fx made ${fx.stats.numbers}`);
    const c = mk(); c.w.kit.critChance = 1; c.w.settle(); c.w.tap('attack');
    let guard = 0; while (!c.w.ev.some((e) => e.type === 'x:dmg') && guard++ < 60) { c.w.loop.step(1); c.w.fxTick(); }
    const r = fakeRenderer(); c.fx.draw(r, c.w.loop.tick, c.w.p);
    const d = digitsDrawn(r);
    if (c.fx.numbers()[0]?.value !== 20 || !c.fx.numbers()[0]?.crit || !d.every((q) => /^fx\.numCrit/.test(q.name)) || d.length !== 2) problems.push(`crit number: ${JSON.stringify(c.fx.numbers())} drew ${d.map((q) => q.name)}`);
  }
  // (c) two bodies struck on one tick, 4 px apart: the numbers merge into one sum
  {
    const { w, fx } = mk(); w.kit.addTarget(createTarget({ id: 101, x: 228, y: FEET, hp: 1000, joss: null }));
    w.settle(); w.tap('attack'); w.simTicks(8); w.fxTick();
    const n = fx.numbers();
    if (w.ev.filter((e) => e.type === 'x:dmg').length !== 2 || n.length !== 1 || n[0].value !== 20) problems.push(`two bodies on one tick: ${JSON.stringify(n)} (want one number, 20)`);
  }
  // (d) hurt: the spray flies away from the blow; (e) i-frames: the dimmed copy sits behind the sprite, half its pixels
  {
    const { w, fx } = mk(); w.settle();
    const p0 = fx.info().particles;
    w.kit.hurtPlayer(w.p, 10, w.p.x + 40, w.p.y); fx.tick(w.p, w.loop.tick);
    if (fx.info().particles - p0 !== 10 || fx.stats.hurts !== 1) problems.push(`hurt spray: ${fx.info().particles - p0} particles`);
    if (fx.info().dim) problems.push('the dim copy is drawn during the knockback lock (the hurt pose is never hidden)');
    w.simTicks(JT.hurt_input_lock.value + 2); fx.tick(w.p, w.loop.tick);
    const r = fakeRenderer(); fx.draw(r, w.loop.tick, w.p);
    const dimS = r.calls.sprites.find((c) => c.name === 'fx.dim');
    if (!fx.info().dim || !dimS || !(dimS.z < 128)) problems.push(`i-frames after the lock: dim ${fx.info().dim}, sprite ${JSON.stringify(dimS)} (want it behind the hero's z 128)`);
    if (dimS && (dimS.x !== w.p.x + 6 - 32 || dimS.y !== w.p.y + 28 - 44)) problems.push('the dim copy is not on the hero');
    w.p.iframes = 0; fx.tick(w.p, w.loop.tick + 1);
    if (fx.info().dim) problems.push('the dim copy outlived the i-frames');
    const P = await import('../../src/game/fx/paint.js');
    const src = new PixelBuf(16, 16, MAT.ACTOR); for (let y = 2; y < 14; y++) for (let x = 3; x < 13; x++) src.set(x, y, 0x1a1626, MAT.ACTOR, 4, 0);
    const dst = P.dimInto(new PixelBuf(16, 16, MAT.ACTOR), src);
    let a = 0, b = 0, alien = 0; for (let i = 0; i < 256; i++) { if (src.color[i * 4 + 3]) a++; if (dst.color[i * 4 + 3]) { b++; if (!src.color[i * 4 + 3]) alien++; } }
    if (b * 2 !== a || alien) problems.push(`dimInto kept ${b} of ${a} pixels, ${alien} outside the silhouette (want exactly half, none outside)`);
  }
  // control: an FX runtime that never entered a room draws no number
  { const ev = createEvents(), fx = createCombatFx({ events: ev, seed: 1 }); ev.emit('x:dmg', 10, 10, 10, 0); if (fx.numbers().length) problems.push('CONTROL: an inactive FX runtime made a number'); }
  if (problems.length) fail('fx-numbers-hurt-dim', problems.join('; '));
  else pass('fx-numbers-hurt-dim', 'a hit raises its damage as a 3x5 number from the struck body (12 px in 30 loop ticks, gone at 34), crits in wrath, two bodies on one tick merge, the string reads 10 / 10 / 18; a hurt sprays 10 chips; the i-frame dim copy sits behind the sprite after the knockback lock, exactly half the silhouette; an inactive runtime draws nothing (control)');
}

// ---- optional: FX contact sheets (looked at, never asserted on) ------------------------------------------------------
// One PNG per effect family: every frame left to right, at 1x on top and 4x below, on the S8 sheet's
// background (#0b0a12), as painted ('albedo': fx are emissive, so this is what the frame adds) and
// snapped through the preta LUT. Plus <name>-1x.png strips for tools/side-by-side.mjs.
if (process.argv.includes('--sheet')) {
  const { encodePng } = await import('../png.mjs');
  const { Img } = await import('../image.mjs');
  const { renderPreview } = await import('../../src/engine/art/preview.js');
  const P = await import('../../src/game/fx/paint.js');
  const out = arg('--sheet', join(ROOT, 'out', 'r4-combat', 'sheets'));
  mkdirSync(out, { recursive: true });
  const BG = 0x0b0a12, K = 4;
  /** @param {string} name @param {{ buf: any, ox: number, oy: number }[]} frames @param {[number, number, number, number]} box origin-relative cell [x0, y0, w, h] */
  const sheet = (name, frames, box, mode = 'albedo') => {
    const [bx, by, bw, bh] = box, n = frames.length, pad = 6;
    const img = new Img(pad + n * (bw * K + pad), 14 + bh + pad + bh * K + pad, BG);
    const strip = new Img(n * bw, bh, BG);
    frames.forEach((fr, i) => {
      const px = renderPreview(fr.buf, mode, { palette: 'preta', ambient: 1 });
      const x1 = pad + i * (bw * K + pad);
      img.text(String(i), x1, 2, 0x8a8696, 1);
      img.blit(px, fr.buf.w, fr.buf.h, x1 + (fr.ox - bx), 14 + (fr.oy - by), 1);
      img.blit(px, fr.buf.w, fr.buf.h, x1 + (fr.ox - bx) * K, 14 + bh + pad + (fr.oy - by) * K, K);
      strip.blit(px, fr.buf.w, fr.buf.h, i * bw + (fr.ox - bx), fr.oy - by, 1);
    });
    const f1 = join(out, `${name}.png`), f2 = join(out, `${name}-1x.png`);
    writeFileSync(f1, encodePng(img.w, img.h, img.rgba)); writeFileSync(f2, encodePng(strip.w, strip.h, strip.rgba));
    console.log(`sheet ${f1}`);
  };
  /** one frame alone at 1x on the S8 background, for tools/side-by-side.mjs --piece */
  const single = (name, fr, box) => {
    const [bx, by, bw, bh] = box, img = new Img(bw, bh, BG);
    img.blit(renderPreview(fr.buf, 'albedo'), fr.buf.w, fr.buf.h, fr.ox - bx, fr.oy - by, 1);
    writeFileSync(join(out, `${name}.png`), encodePng(img.w, img.h, img.rgba));
  };
  single('piece-spark-light', P.paintSparkLight(1), [-6, -6, 13, 13]);
  single('piece-spark-heavy', P.paintSparkHeavy(1), [-17, -17, 35, 35]);
  single('piece-ring', P.paintRing(24, 2, 6), [-33, -40, 67, 55]);
  const S = P.paintSlashes();
  for (const id of Object.keys(S)) sheet(`slash-${id}`, S[id], [-44, -64, 92, 96]);
  sheet('spark-light', [0, 1, 2, 3].map((f) => P.paintSparkLight(f)), [-9, -9, 19, 19]);
  sheet('spark-heavy', [0, 1, 2, 3, 4].map((f) => P.paintSparkHeavy(f)), [-21, -21, 43, 43]);
  sheet('ring-plunge', [0, 1, 2, 3, 4, 5].map((f) => P.paintRing(24, f, 6)), [-32, -22, 64, 30]);
  sheet('ring-jump', [0, 1, 2, 3, 4].map((f) => P.paintRing(12, f, 5, false)), [-20, -16, 40, 28]);
  sheet('dust-land', [0, 1, 2, 3, 4].map((f) => P.paintDust('land', f, 5)), [-22, -15, 44, 18], 'snapped');
  sheet('dust-dash', [0, 1, 2, 3, 4].map((f) => P.paintDust('dash', f, 5)), [-26, -15, 36, 18], 'snapped');
  if (existsSync(join(ROOT, 'src/game/combat/dummy.js'))) {
    const { paintDummy } = await import('../../src/game/combat/dummy.js');
    const d = paintDummy();
    for (const mode of ['albedo', 'snapped', 'normal']) sheet(`dummy-${mode}`, [{ buf: d, ox: 0, oy: 0 }], [-2, -2, d.w + 4, d.h + 4], mode);
  }
}

// ---- optional: the fixture in a real browser (node tools/checks/combat.mjs --browser) ---------------------------------
// tools/fixtures/combat-test.html, two fresh boots with the same seed and script: frame hashes and the
// combat state must match at every checkpoint; seed 8 must differ (control). Also read from the running
// page: the first hit leaves exactly 3 frozen ticks on the real loop, and the FX pools filled.
if (process.argv.includes('--browser')) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const SCRIPT = [['', 20], ['attack', 1], ['', 5], ['attack', 1], ['', 21], ['attack', 1], ['', 34], ['dash', 1], ['', 30], ['jump', 9], ['attack', 1], ['', 40], ['special', 1], ['', 60]];
  const run = async (seed) => {
    const server = await startServer({ quiet: true });
    try {
      return await withBrowser({ gpu: 'swiftshader' }, async (page) => {
        await page.goto(`${server.url}tools/fixtures/combat-test.html?paused=1&seed=${seed}`);
        await page.waitFor('window.__game && window.__game.ready', 'the fixture to boot', 60000);
        const out = [];
        let stopAfterFirstHit = -1;
        for (const [act, n] of SCRIPT) {
          if (act) await page.eval(`(__game.input.hold(${JSON.stringify(act)}), __game.step(${n}), __game.input.release(${JSON.stringify(act)}), true)`);
          else await page.eval(`(__game.step(${n}), true)`);
          const info = JSON.parse(await page.eval('JSON.stringify(__game.info())'));
          if (stopAfterFirstHit < 0 && info.hits.length === 1) stopAfterFirstHit = info.hitstopLeft + (info.tick - 1 - info.hits[0].tick);
          out.push({ hash: await page.eval('__game.hash("final")'), player: info.player, combat: info.combat, tick: info.tick });
          if (act === 'special') out.fx = info.fx;
        }
        const last = JSON.parse(await page.eval('JSON.stringify(__game.info())'));
        return { out, stopAfterFirstHit, fx: last.fx, stats: last.combat.stats, hero: last.hero, errors: page.errors.slice() };
      });
    } finally { await server.close(); }
  };
  const A = await run(7), B = await run(7), C = await run(8);
  const same = (x, y) => JSON.stringify(x.out) === JSON.stringify(y.out);
  const problems = [];
  if (A.errors.length) problems.push(`page errors: ${A.errors.slice(0, 3).join(' | ')}`);
  if (!same(A, B)) problems.push(`two boots differ at checkpoint ${A.out.findIndex((c, i) => JSON.stringify(c) !== JSON.stringify(B.out[i]))}`);
  if (A.stopAfterFirstHit !== JT.hitstop_f.light) problems.push(`first hit froze ${A.stopAfterFirstHit} ticks on the real loop, want ${JT.hitstop_f.light}`);
  if (A.stats.hits < 3 || A.fx.slashes < 4 || A.fx.sparks < 3 || A.fx.ghosts < 3) problems.push(`thin run: ${JSON.stringify(A.stats)} ${JSON.stringify(A.fx)}`);
  if (problems.length) fail('fixture-browser', problems.join('; '));
  else if (same(A, C)) fail('fixture-browser', 'CONTROL: seed 8 gave the same frames as seed 7');
  else pass('fixture-browser', `${A.out.length} checkpoints identical across two boots (frame hash + player + combat state), hero = ${A.hero}; first hit froze ${A.stopAfterFirstHit} ticks; ${A.stats.hits} hits, ${A.fx.slashes} smears, ${A.fx.sparks} sparks, ${A.fx.ghosts} afterimages; seed 8 control differs`);
}

console.log(failed ? `combat: ${failed} check(s) FAILED` : 'combat: all checks passed');
process.exit(failed ? 1 : 0);
