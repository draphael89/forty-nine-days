// FINALE checks (R5, owner: HUB + FINALE builder): the Knot (day 49) and its ending, without a browser.
// The fight runs on the REAL hero: the player controller, the combat kit and its hit system, a scripted input, a
// 40 x 23 arena map. Each check that stands for something measured has a negative control that MUST fail; if a
// control passes, the check itself is broken and this file fails (game-agent-harness locked practice).
//   node tools/checks/finale.mjs            the gate (run by tools/check.mjs)
//   node tools/checks/finale.mjs --sheets [dir]   also write the Knot strips (1x, 4x, beside the S7 crops)

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createKnot, MODE } from '../../src/game/bosses/knot/knot.js';
import { KNOT_DATA, VERB, ARENA, TUNING as KT, HP_P2, HP_P3, ID, TELEGRAPH_MIN_TICKS, SPOKES } from '../../src/game/bosses/knot/data.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { createEvents } from '../../src/engine/core/events.js';
import { createInput } from '../../src/engine/core/input.js';
import { createPlayerController, createPlayerBody } from '../../src/game/player/controller.js';
import { createCombatKit } from '../../src/game/combat/index.js';
import { CLASSIC_TUNING as TUNING } from '../../src/game/player/tuning.js';
import { paintPoison, paintRing, paintLight, paintSoul, P1_FRAMES } from '../../src/game/bosses/knot/art.js';
import { renderPreview } from '../../src/engine/art/preview.js';
import { decodePng, encodePng } from '../png.mjs';
import { Img } from '../image.mjs';
import { paletteFor, RAMPS } from '../../src/engine/art/palette.js';
import { MAT } from '../../src/engine/art/materials.js';
import { PixelBuf } from '../../src/engine/art/pixelbuf.js';
import arena from '../../src/game/rooms/wheel/hub_of_the_wheel.js';
import { RUN_META as WHEEL_META } from '../../src/game/rooms/wheel/index.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { validateRoom } from '../../src/engine/world/validate.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import { setHubView } from '../../src/game/hub/view.js';

const LOCK = JSON.parse(readFileSync(new URL('../../docs/design/DESIGN_LOCK.json', import.meta.url), 'utf8'));
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const gate = (name, ok, control, detail, why = '') => {
  if (control) fail(name, `NEGATIVE CONTROL PASSED (the check cannot fail): ${why}`);
  else if (!ok) fail(name, detail);
  else pass(name, detail);
};
const SHEETS = process.argv.includes('--sheets') ? (process.argv[process.argv.indexOf('--sheets') + 1] ?? 'out/finale') : null;

// ---- the arena world on the real hero ----------------------------------------------------------------------------
function arenaMap() {
  const m = new Tilemap(40, 23);
  for (let x = 0; x < 40; x++) for (let y = 19; y < 23; y++) m.set(x, y, TK.SOLID, 1);
  for (let y = 0; y < 19; y++) for (const x of [0, 1, 38, 39]) m.set(x, y, TK.SOLID, 1);
  return m;
}
/** @param {{ seed?: number, links?: number, x?: number, knot?: any, hp?: number }} [o] */
function world(o = {}) {
  const map = arenaMap(), events = createEvents(), input = createInput({ target: null });
  const controller = createPlayerController(TUNING);
  const ev = []; let W = { tick: 0 };
  for (const n of ['telegraph', 'boss:phase', 'x:boss', 'x:knot-ending', 'x:knot-release', 'x:knot-door', 'x:knot-clear', 'x:knot-reflect', 'x:stagger', 'player:hurt'])
    events.on(n, (a, b, c, d) => ev.push({ n, t: W.tick, a, b, c, d }));
  let knot = null;
  const kit = createCombatKit({ events, controller, seed: 3, beforePlayerHurt: (h, p) => knot.beforePlayerHurt(h, p) });
  const p = createPlayerBody(o.x ?? 300, ARENA.FLOOR, controller.T);
  kit.initPlayer(p); p.hp = p.maxHp = o.hp ?? 1e6;
  knot = createKnot({ events, hits: kit.hits, ...(o.knot ?? {}) });
  // spy: every enemy-team hitbox submitted, by owner, per tick (measured from OUTSIDE the boss)
  const boxes = []; const real = kit.hits.hitbox.bind(kit.hits);
  kit.hits.hitbox = (attackId, owner, team, x, y, w, h, dmg, ...rest) => { if (owner >= ID.ROOSTER) boxes.push({ t: W.tick, attackId, owner, x, y, w, h, dmg }); return real(attackId, owner, team, x, y, w, h, dmg, ...rest); };
  knot.reset(map, { seed: o.seed ?? 7, tick: 0, links: o.links ?? 12 });
  W = {
    map, events, input, kit, p, knot, ev, boxes, tick: 0, rims: [], digests: [],
    step(n, bot) {
      for (let i = 0; i < n; i++) {
        W.tick++;
        input.update();
        if (bot && bot(W) === false) return false;
        kit.update(p, input, map, 1 / 60, W.tick);
        knot.update(1 / 60, W.tick, { map, player: p, input });
        kit.submit(p); knot.submit(kit.hits); kit.resolve(p); knot.afterResolve(kit.hits);
        if (p.iframes > 0) p.iframes--;
        for (const a of knot.animals) if (a.alive) W.rims.push([a.state, a.rim]);
        for (const e of knot.echoes) if (e.alive) W.rims.push([e.state, e.rim]);
        W.digests.push(knot.digest());
        if (knot.mode === MODE.DONE) return true;
      }
      return true;
    },
  };
  return W;
}
const pcx = (p) => p.x + p.w / 2;
/** a fighting bot: hold the middle against the disc, face the nearest hittable thing and swing */
function fighter(W) {
  const { p, knot, input } = W;
  let tx = null;
  if (knot.phase === 1) { let bd = 1e9; for (const a of knot.animals) if (a.alive && a.front && Math.abs(a.cx - pcx(p)) < bd) { bd = Math.abs(a.cx - pcx(p)); tx = a.cx; } if (bd > 70) tx = null; }
  else if (knot.phase === 2) { tx = knot.ring.cx; for (const e of knot.echoes) if (e.alive && Math.abs(e.cx - pcx(p)) < 60) tx = e.cx; }
  const home = tx ?? 300;
  input.script.release('left'); input.script.release('right');
  if (knot.phase === 2 && knot.move === 'pull' && knot.pullDoor >= 0 && Math.abs(ARENA.DOORS[knot.pullDoor] - pcx(p)) < 50) input.script.hold(ARENA.DOORS[knot.pullDoor] < pcx(p) ? 'right' : 'left', 1);
  else if (pcx(p) > home + 24) input.script.hold('left', 1);
  else if (pcx(p) < home - 24) input.script.hold('right', 1);
  else if (tx !== null) { p.facing = tx < pcx(p) ? -1 : 1; if (W.tick % 5 === 0) input.script.tap('attack'); }
}

// ---- 1. every number mirrors the lock; the prose numbers are in the prose ------------------------------------------
{
  const J = LOCK.bosses.the_knot;
  const diff = (D, V) => {
    const out = [];
    if (D.hp !== J.hp) out.push(`hp ${D.hp} vs ${J.hp}`);
    if (JSON.stringify(D.size_px) !== JSON.stringify(J.size_px)) out.push('size_px');
    if (JSON.stringify(D.arena_tiles) !== JSON.stringify(J.arena_tiles) || D.camera !== J.camera || D.day !== J.day) out.push('arena');
    if (JSON.stringify(D.drops) !== JSON.stringify(J.drops)) out.push('drops');
    J.phases.forEach((ph, i) => {
      const d = D.phases[i]; if (!d || JSON.stringify(d.hp_pct) !== JSON.stringify(ph.hp_pct)) out.push(`phase ${i + 1} hp_pct`);
      ph.attacks.forEach((at, k) => { const da = d?.attacks[k]; if (!da || da.name !== at.name || da.telegraph_ms !== at.telegraph_ms || da.damage !== at.damage) out.push(`phase ${i + 1} ${at.name}`); });
    });
    const prose = JSON.stringify(J);
    const want = { conveyor_px_s: /conveyor (\d+) px\/s/, doors: /(six) dull rebirth doors/, speedup_pct: /behind it (\d+)%/, pull_px_s: /pulls (\d+) px\/s/, pull_per_pull_pct: /\+(\d+)% per Pull/, echoes: /summons (\d+) Echoes/,
      pig_still_s: /Stillness (\d+) s beside the pig/, rooster_letgo_s: /Let Go (\d+) s beside the rooster/, rooster_joss: /up to (\d+) Joss/, snake_calm_s: /(\d+) s without attacking/, p3_pull_px_s: /all six doors pull (\d+) px\/s/,
      clear_light_f: /#ffffff for (\d+) f/, true_hold_f: /Stillness (\d+) f pressing/, links_for_true: /all (\d+) Links cut/ };
    const words = { six: 6 };
    for (const [k, re] of Object.entries(want)) { const m = re.exec(prose); const v = m ? (words[m[1]] ?? Number(m[1])) : NaN; if (v !== V[k]) out.push(`VERB.${k} ${V[k]} vs lock ${m ? m[1] : 'missing'}`); }
    return out;
  };
  const now = diff(KNOT_DATA, VERB);
  const bad = diff({ ...KNOT_DATA, hp: 5401 }, VERB), bad2 = diff(KNOT_DATA, { ...VERB, true_hold_f: 400 });
  gate('knot-data-matches-lock', now.length === 0, !bad.length || !bad2.length, now.join('; ') || `hp ${KNOT_DATA.hp}, 3 phases, 5 attacks, drops, arena 40x23 and ${Object.keys(VERB).length} prose numbers equal DESIGN_LOCK bosses.the_knot; hp-5401 and hold-400 controls caught`, 'a mutated hp or hold length was accepted');
  gate('knot-wheel-counts', SPOKES === 6 && ARENA.DOORS.length === VERB.doors && ARENA.LANES.length === SPOKES, false, `${SPOKES} spokes (D10), ${ARENA.DOORS.length} doors, ${ARENA.LANES.length} slam lanes`);
}

// ---- 2-5. one full fight on the real hero (seed 7), then checks read its record -------------------------------------
const F = world({ seed: 7, links: 12 });
const phaseHp = [];
F.events.on('boss:phase', (id, ph, hp) => phaseHp.push({ ph, hp, t: F.tick }));
let hpBefore = F.knot.hp; const hpTrace = [];
F.step(30000, (W) => { hpTrace.push(hpBefore); hpBefore = W.knot.hp; if (W.knot.phase === 3 && W.knot.mode === MODE.FIGHT) return false; fighter(W); });
const P3_REACHED_AT = F.tick;

// 2. phase changes at the lock's HP (measured from the 'boss:phase' event and the pool before the blow that crossed it)
{
  const at = (pct) => Math.round(KNOT_DATA.hp * pct / 100);
  const judge = (list, p2, p3) => list.length === 2 && list[0].ph === 2 && list[0].hp <= p2 && list[0].hp > p2 - 40 && list[1].ph === 3 && list[1].hp <= p3 && list[1].hp > p3 - 40;
  const ok = judge(phaseHp, at(66), at(33)) && HP_P2 === at(66) && HP_P3 === at(33);
  gate('knot-phase-hp', ok, judge(phaseHp, at(50), at(20)), `P2 at hp ${phaseHp[0]?.hp} (66% = ${at(66)}), P3 at ${phaseHp[1]?.hp} (33% = ${at(33)}), crossed by real hits on tick ${phaseHp[0]?.t} / ${phaseHp[1]?.t}; the same measure against 50 / 20% fails`, 'thresholds 50% / 20% matched the same record');
}

// 3. telegraphs: every wind-up -> first damage box of that move >= 0.35 s and >= the lock's ms; the Wrath rim only on wind-ups and active boxes
function measureTelegraphs(W) {
  const out = [];
  const tgs = W.ev.filter((e) => e.n === 'telegraph');
  for (const t of tgs) {
    const owner = t.a; let first = null;
    for (const b of W.boxes) {
      if (b.t < t.t) continue;
      const mine = owner === ID.RING ? b.owner >= ID.SPOKE && b.owner < ID.SPOKE + SPOKES : b.owner === owner;
      if (mine) { first = b; break; }
      if (b.t > t.t + 200) break;
    }
    if (first) out.push({ kind: t.b, ticks: first.t - t.t, owner });
  }
  return out;
}
{
  const m = measureTelegraphs(F);
  const kinds = [...new Set(m.map((x) => x.kind))];
  const min = (k) => Math.min(...m.filter((x) => x.kind === k).map((x) => x.ticks));
  const lockF = { mother_tell: 30, coil_tell: 30, moha_tell: 30, knot_spoke_slam: 30, telegraph: 30 };
  const bad = m.filter((x) => x.ticks < TELEGRAPH_MIN_TICKS || x.ticks < (lockF[x.kind] ?? 0));
  // the rim: on during every wind-up / attack tick, off in every other state
  const rimBad = F.rims.filter(([st, rim]) => (st === 'windup' || st === 'attack') !== rim).length;
  // control: the same measure on a knot whose wind-ups are 100 ms (unsafe, checks only) must fail
  const C = world({ seed: 7, links: 12, knot: { unsafeTelegraph: true, telegraphMs: { poisons: 100, slam: 100, echo: 100 } } });
  C.step(2400, fighter);
  const cm = measureTelegraphs(C), cbad = cm.filter((x) => x.ticks < TELEGRAPH_MIN_TICKS);
  // P3 sweeps (the fight record stops at P3): measured on a P3 world over three sweeps
  const P3W = world({ seed: 7, links: 12 }); P3W.knot.skipTo(3); P3W.step(KT.shift_f + 2 + 3 * KT.p3.sweep_every_f);
  const m3 = measureTelegraphs(P3W).filter((x) => x.kind === 'knot_spoke_slam'), bad3 = m3.filter((x) => x.ticks < 30);
  // an Echo's damage box lives at most echo.active_f ticks (runs of consecutive ticks per attack id)
  // (a P2 world where the soul stands still, so the Echoes reach it and swing through the ring's idle / recover / stagger)
  const EW = world({ seed: 7, links: 12 }); EW.knot.skipTo(2); EW.step(KT.shift_f + 2 + 1400);
  const runsOf = (boxes) => { const R = new Map(); for (const b of boxes) if (b.owner >= ID.ECHO && b.owner < ID.ECHO + 4) { const r = R.get(b.attackId) ?? { last: -9, run: 0, max: 0 }; r.run = b.t === r.last + 1 ? r.run + 1 : 1; r.max = Math.max(r.max, r.run); r.last = b.t; R.set(b.attackId, r); } return R; };
  const echoRuns = runsOf(EW.boxes), echoMax = Math.max(0, ...[...echoRuns.values()].map((r) => r.max));
  // control: a box held 40 ticks (an Echo frozen in its attack) must exceed the limit by the same measure
  const frozenCtl = Math.max(0, ...[...runsOf(Array.from({ length: 40 }, (_, t) => ({ t, owner: ID.ECHO, attackId: 1 }))).values()].map((r) => r.max)) <= KT.echo.active_f;
  if (echoMax > KT.echo.active_f || !echoRuns.size || frozenCtl) bad.push({ kind: 'echo box', ticks: echoMax, swings: echoRuns.size, frozenCtl });
  if (m3.length < 3 || bad3.length) bad.push({ kind: 'P3 sweeps', ticks: m3.length });
  gate('knot-telegraphs', m.length > 20 && !bad.length && rimBad === 0 && kinds.length >= 4,
    cbad.length === 0,
    `${m.length} wind-ups measured from outside (telegraph event -> first damage box): ${kinds.map((k) => `${k} >= ${min(k)}`).join(', ')} ticks (floor 21, lock 500 ms = 30); Wrath rim on exactly the wind-up / attack ticks (${F.rims.length} samples); ${m3.length} P3 sweeps >= 30; Echo boxes live <= ${echoMax} ticks over ${echoRuns.size} swings; 100 ms control: ${cbad.length} short`,
    'a knot with 100 ms wind-ups measured no telegraph under 21 ticks');
  if (bad.length) console.log('   short:', JSON.stringify(bad.slice(0, 4)));
}

// 4. the AI cycles: all three poisons attack, the speed-up, the P2 opening and the weighted picker, echoes
{
  const log = F.knot.log, p1 = new Set(log.filter((x) => x.startsWith('poisons:')).map((x) => x.split(':')[1]));
  const p2 = log.filter((x) => x === 'slam' || x === 'pull' || x === 'mirror');
  const triple = (L) => L.some((x, i) => i >= 2 && L[i - 1] === x && L[i - 2] === x);
  const st = F.knot.stats;
  const ok = p1.size === 3 && p2.slice(0, 3).join() === 'slam,pull,mirror' && new Set(p2.slice(3)).size >= 2 && !triple(p2) && st.speedups > 0 && (st.echoes >= 2 || st.mirrors >= 2) && st.staggers > 0;   // R7: the faster pole string staggers the ring out of its Mirror wind-ups in this bot fight; Echo spawning itself is measured in knot-telegraphs (EW world)
  gate('knot-ai-cycles', ok, !triple(['slam', 'pull', 'slam', 'slam', 'slam']),
    `P1: ${[...p1].join(', ')} attacked; ${st.speedups} speed-ups (cap ${KT.speed_cap}); P2 moves ${p2.join(' ')} (opening slam, pull, mirror; never 3 in a row); ${st.echoes} Echoes; ${st.staggers} staggers; P3 reached on tick ${P3_REACHED_AT}`,
    'three slams in a row were not caught');
}

// 5. determinism: the same seed gives the same fight tick for tick; another seed does not
{
  const G = world({ seed: 7, links: 12 }); G.step(3000, (W) => { fighter(W); });
  const H = world({ seed: 8, links: 12 }); H.step(3000, (W) => { fighter(W); });
  const same = G.digests.every((d, i) => d === F.digests[i]);
  const diff = H.digests.some((d, i) => d !== G.digests[i]);
  gate('knot-determinism', same, !diff, `3000 ticks digest-equal to the first run (last ${G.digests[2999]}); seed 8 diverges`, 'seed 8 fought the identical fight');
}

// 6. P3 on the real controller: each segment lets go only to its answer; the disc and the pull never break a hold
{
  const holdAt = (W, x, keys, ticks, extra) => {
    // walk to x, then hold the answer's keys for `ticks`
    const p = W.p, inp = W.input;
    W.step(400, () => { inp.script.releaseAll(); if (Math.abs(pcx(p) - x) <= 3) return false; inp.script.hold(pcx(p) < x ? 'right' : 'left', 1); });
    inp.script.releaseAll();
    // a hold that must not be struck waits for the spokes' sweep to pass (the player's job: answer between sweeps)
    if (keys.length) W.step(400, (w) => { const since = w.knot.sweepT; if (since >= 110 && since <= 300 - ticks - 2) return false; });
    W.step(ticks, (w) => { for (const k of keys) inp.script.hold(k, 1); if (extra) extra(w); });
    inp.script.releaseAll();
  };
  const P = world({ seed: 7, links: 12 }); P.knot.skipTo(3); P.step(KT.shift_f + 2);
  const seg = KT.p3.seg_x;
  const x0 = pcx(P.p);
  holdAt(P, seg.pig, ['down'], 30 + VERB.pig_still_s * 60 + 4);
  const pig = P.knot.segDone[1] === 1;
  holdAt(P, seg.rooster, ['down', 'interact'], VERB.rooster_letgo_s * 60 + 6);
  const rooster = P.knot.segDone[0] === 1;
  // the snake asks for 5 s of calm, longer than the gap between sweeps: the soul jumps the sweep (jumping is not attacking)
  const dodge = (w) => {
    // stand inside the zone but clear of the lane border (the segments sit on the borders, between two doors)
    const c = pcx(w.p), at = seg.snake - 14; let soon = 1e9;
    for (let i = 0; i < SPOKES; i++) if (w.p.x < ARENA.LANES[i][1] && w.p.x + w.p.w > ARENA.LANES[i][0] && w.knot.laneAct[i] >= w.tick) soon = Math.min(soon, w.knot.laneAct[i] - w.tick);
    if (soon >= 8 && soon <= 12 && w.p.grounded) w.input.script.tap('jump', 14);
    else if (w.p.grounded && Math.abs(c - at) > 4) w.input.script.hold(c < at ? 'right' : 'left', 1);
  };
  holdAt(P, seg.snake, [], VERB.snake_calm_s * 60 + 70, dodge);
  const snake = P.knot.segDone[2] === 1;
  const released = P.knot.mode !== MODE.FIGHT && P.knot.hp === 0;
  // controls: (a) swinging in the snake's zone every second never frees it; (b) Stillness beside the rooster does not free it
  const C = world({ seed: 7, links: 12 }); C.knot.skipTo(3); C.step(KT.shift_f + 2);
  holdAt(C, seg.snake, [], VERB.snake_calm_s * 60 + 120, (w) => { dodge(w); if (w.tick % 60 === 0) w.input.script.tap('attack'); });
  holdAt(C, seg.rooster, ['down'], 30 + VERB.rooster_letgo_s * 60 + 30);
  const ctlFreed = C.knot.segDone[2] === 1 || C.knot.segDone[0] === 1;
  // the disc: in P2 a soul holding Down on the turning floor is carried AND enters Stillness (displacement, not vx);
  // control: the same carry fed through vx never lets Stillness engage
  const D = world({ seed: 9, links: 12 }); D.knot.skipTo(2); D.step(KT.shift_f + 2);
  D.p.x = 300; let carried = 0, still = 0, x1 = D.p.x;
  D.step(150, (w) => { w.input.script.hold('down', 1); if (w.p.state === 'stillness') still++; });
  carried = D.p.x - x1;
  // control: the speed a naive test would read off the body's position while carried (px/s per tick) never lets a
  // position-based Stillness engage (it must stay above the lock's 10 px/s): that is why the hold reads the hero's own vx
  const hist = []; let naive = 0; D.step(90, (w) => { w.input.script.hold('down', 1); hist.push(w.p.x); if (hist.length > 15) { const v = (w.p.x - hist[hist.length - 16]) * 4; if (Math.abs(v) <= TUNING.stillness.maxSpeed) naive++; } });
  const stillV = naive > 30 ? naive : 0;
  gate('knot-unknotting', pig && rooster && snake && released && carried > 40 && still > 60,
    ctlFreed || stillV > 0,
    `pig freed by Stillness ${VERB.pig_still_s} s, rooster by Let Go ${VERB.rooster_letgo_s} s, snake by ${VERB.snake_calm_s} s calm (fallback Ire 0); all three -> ${P.knot.mode}; P2 disc carried a held-Down soul ${carried.toFixed(0)} px while it stood in Stillness ${still} ticks; controls: swinging by the snake and Stillness by the rooster free nothing, a position-derived speed test passes on only ${stillV} of 90 carried ticks`,
    ctlFreed ? 'a wrong answer freed a segment' : 'a position-based Stillness test engaged while carried');
  void x0;
}

// 7. the endings: clear light 120 f, the doors stop, the Reflection; true needs all 12 Links and 420 f of Stillness
{
  const endWith = (links, hold, press) => {
    const W = world({ seed: 7, links }); W.knot.skipTo(3); W.step(KT.shift_f + 2);
    for (let i = 0; i < 3; i++) W.knot.segDone[i] = 1;
    let clearF = 0, doorsDuringClear = 0;
    W.step(4000, (w) => {
      if (w.knot.clear01 > 0) { clearF++; for (let i = 0; i < 6; i++) if (w.knot.doorGlow[i] > 0) doorsDuringClear++; }
      w.input.script.releaseAll();
      if (w.knot.mode === MODE.REFLECT) { if (hold) w.input.script.hold('down', 1); if (press && w.knot.mt === KT.input_grace_f + 10) w.input.script.tap('right'); }
      else if (hold) w.input.script.hold('down', 1);
    });
    return { out: W.knot.outcome, clearF, doorsDuringClear, ev: W.ev.filter((e) => e.n === 'x:knot-ending').map((e) => e.a) };
  };
  const tru = endWith(12, true, false), ord = endWith(12, false, true), noLinks = endWith(11, true, false);
  // rebirth: in P2, stand in the brightened door
  const R = world({ seed: 7, links: 12 }); R.knot.skipTo(2); R.step(KT.shift_f + 2);
  R.step(3000, (w) => { w.input.script.releaseAll(); if (w.knot.move === 'pull' && w.knot.pullDoor >= 0) { const dx = ARENA.DOORS[w.knot.pullDoor] - pcx(w.p); if (Math.abs(dx) > 4) w.input.script.hold(dx > 0 ? 'right' : 'left', 1); } });
  const ok = tru.out === 'true' && ord.out === 'ordinary' && R.knot.outcome === 'rebirth' && tru.clearF === VERB.clear_light_f && tru.doorsDuringClear === 0 && tru.ev.length === 1;
  gate('knot-endings', ok, noLinks.out === 'true',
    `Stillness 420 f with 12 Links -> ${tru.out}; a step after the grace -> ${ord.out}; the bright door in P2 -> ${R.knot.outcome}; clear light ${tru.clearF} f with the doors dark; one ending event; control: 11 Links + the same hold -> ${noLinks.out}`,
    'the true ending played with only 11 Links');
}

// 8. the arena and the Knot's paint: on the wheel palette, no pure black, no #ffffff, Wrath only on wind-up / attack
//    frames, the released / light / Reflection pixels unlit (so the light pass cannot lift them to white, LOCK 3.5)
{
  const pal = new Set(paletteFor('wheel')), WR = new Set(RAMPS['ui.wrath']);
  const audit = (buf, name, allowWrath) => {
    const out = []; let wr = 0;
    for (let i = 0; i < buf.w * buf.h; i++) {
      const o = i * 4; if (!buf.color[o + 3]) continue;
      const c = (buf.color[o] << 16) | (buf.color[o + 1] << 8) | buf.color[o + 2];
      if (c === 0) out.push(`${name}: pure black`); else if (c === 0xffffff) out.push(`${name}: #ffffff`); else if (!pal.has(c)) out.push(`${name}: off-palette #${c.toString(16)}`);
      if (WR.has(c)) wr++;
    }
    if (wr && !allowWrath) out.push(`${name}: ${wr} wrath px outside a wind-up`);
    return [...new Set(out)];
  };
  const p = [];
  setHubView({ lamps: 49, links: 0xfff, freed: 7 });
  const room = parseRoom(arena), v = validateRoom(room), baked = bakeRoom(room, 7); arena.hooks.bake(room, baked, 7);
  for (const L of baked.layers) p.push(...audit(L.buf, `arena layer ${L.layer}`, false));
  if (room.errors.length || v.errors.length || room.w !== 40 || room.h !== 23 || room.def.kind !== 'boss') p.push(`arena room: ${[...room.errors, ...v.errors].join('; ')}`);
  if (baked.lights.length > 26) p.push(`arena bakes ${baked.lights.length} lights at 49 lamps (32 per frame, the boss view adds up to 6)`);
  if (WHEEL_META.templates[0].kind !== 'final_boss') p.push('RUN_META kind');
  let frames = 0;
  for (const k of ['rooster', 'snake', 'pig']) for (const pose of P1_FRAMES) for (const rim of [0, 2]) { const w = pose === 'windup' || pose === 'attack'; if (rim && !w) continue; p.push(...audit(paintPoison(k, pose, { rim }).buf, `${k} ${pose} rim ${rim}`, !!rim)); frames++; }
  for (let r = 0; r < 12; r += 5) { p.push(...audit(paintRing(r).buf, `ring ${r}`, false)); p.push(...audit(paintRing(r, { rim: 2, pose: 'windup' }).buf, `ring ${r} rim`, true)); frames += 2; }
  const rel = paintRing(0, { released: 7 }).buf; p.push(...audit(rel, 'ring released', false));
  let litRel = 0; for (let i = 0; i < rel.w * rel.h; i++) if (rel.color[i * 4 + 3] && rel.color[i * 4 + 3] !== MAT.UI && rel.data[i * 4 + 1] > 0) litRel++;
  if (litRel) p.push(`${litRel} released pixels are emissive and lit`);
  for (const k of ['rooster', 'snake', 'pig']) p.push(...audit(paintLight(k).buf, `light ${k}`, false));
  const refl = paintSoul('reflection', 'atk3', 14).buf; let reflLit = 0; for (let i = 0; i < refl.w * refl.h; i++) if (refl.color[i * 4 + 3] && refl.color[i * 4 + 3] !== MAT.UI) reflLit++;
  if (reflLit) p.push(`Reflection has ${reflLit} lit pixels`);
  // controls: a planted #ffffff and a wrath pixel on a run frame must be caught
  const cb = new PixelBuf(2, 1, MAT.ACTOR); cb.set(0, 0, 0xffffff, MAT.ACTOR, 1, 0); cb.set(1, 0, RAMPS['ui.wrath'][2], MAT.ACTOR, 1, 0);
  const ctl = audit(cb, 'control', false).join('|');
  setHubView({});
  gate('knot-paint', p.length === 0, !(/ffffff/.test(ctl) && /wrath/.test(ctl)), p.slice(0, 6).join('; ') || `arena 5 layers + ${frames} Knot frames on the wheel palette (96 colours), no #000000 / #ffffff, Wrath only on wind-up and attack frames; released segments, the animals of light and the Reflection unlit; ${baked.lights.length} arena lights at 49 lamps`, 'a planted white / wrath pixel was not caught');
}

// ---- sheets: every Knot frame at 4x and 1x beside its S7-knot crop (LOOK at them; side-by-side.mjs for --diff) ------
if (SHEETS) {
  mkdirSync(SHEETS, { recursive: true });
  const ref = decodePng(readFileSync(new URL('../../refs/locked/S7-knot.png', import.meta.url)));
  const crops = { rooster: [57, 658, 391, 397], snake: [515, 653, 374, 397], pig: [946, 769, 465, 292], ring: [1479, 372, 711, 752], light: [2250, 957, 444, 142] };
  const S = 4;
  const row = (img, y, label, frames, cropKey, mode) => {
    img.text(label, 8, y, 0xd8d4c8);
    const yy = y + 14, maxH = Math.max(...frames.map((f) => f.buf.h)), refH = maxH * S;
    img.fill(8, yy, 200, refH, 0xc4c4c4); img.blitFit(ref.rgba, ref.w, crops[cropKey], 8, yy, 200, refH);
    let x = 216;
    for (const f of frames) { const px = renderPreview(f.buf, mode, { palette: 'wheel' }); img.checker(x, yy, f.buf.w * S, refH); img.blit(px, f.buf.w, f.buf.h, x, yy + refH - f.buf.h * S, S); x += f.buf.w * S + 6; }
    x += 10;
    for (const f of frames) { const px = renderPreview(f.buf, mode, { palette: 'wheel' }); img.fill(x, yy + refH - f.buf.h - 4, f.buf.w + 2, f.buf.h + 4, 0x2e1a20); img.blit(px, f.buf.w, f.buf.h, x + 1, yy + refH - f.buf.h - 2, 1); x += f.buf.w + 4; }
    return yy + refH + 10;
  };
  for (const mode of ['albedo', 'snapped']) {
    for (const kind of ['rooster', 'snake', 'pig']) {
      const frames = P1_FRAMES.map((p) => paintPoison(kind, p, { rim: p === 'windup' || p === 'attack' ? 2 : 0 }));
      const w = 216 + frames.reduce((a, f) => a + f.buf.w * S + 6 + f.buf.w + 4, 0) + 30, h = 14 + Math.max(...frames.map((f) => f.buf.h)) * S + 24;
      const img = new Img(w, h, 0x14131a); row(img, 6, `${kind} ${P1_FRAMES.join(' ')} (${mode})  REF | 4x | 1x`, frames, kind, mode);
      writeFileSync(`${SHEETS}/knot-${kind}-${mode}.png`, encodePng(img.w, img.h, img.rgba));
    }
    const rings = [paintRing(0), paintRing(3), paintRing(0, { pose: 'windup', rim: 2 }), paintRing(0, { released: 5 })];
    const lights = ['rooster', 'snake', 'pig'].map((k) => paintLight(k, 0));
    const soul = [paintSoul('echo', 'idle', 0), paintSoul('echo', 'atk1', 8, 2), paintSoul('reflection', 'atk3', 14)];
    const img = new Img(1900, 1180, 0x14131a);
    let y = row(img, 6, `ring rot 0, rot 3, wind-up + rim, P3 rooster+snake released (${mode})`, rings, 'ring', mode);
    y = row(img, y, 'animals of light', lights, 'light', mode);
    row(img, y, 'Echo idle, Echo swing + rim, Reflection', soul, 'light', mode);
    writeFileSync(`${SHEETS}/knot-ring-${mode}.png`, encodePng(img.w, img.h, img.rgba));
  }
  console.log(`sheets: ${SHEETS}/knot-{rooster,snake,pig,ring}-{albedo,snapped}.png`);
}

process.exit(failed ? 1 : 0);
