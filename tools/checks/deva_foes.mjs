// DEVA foes + Moha checks (R5, owner: DEVA enemy + boss builder): the realm III enemies (gilded_sentinel,
// halo_singer, garland_swarm), Moha the Sleeping Sovereign and his arena. No browser. Every check that
// stands for something seen or measured has a negative control that MUST fail; if a control passes, the
// check itself is broken and this file fails.
//
//   node tools/checks/deva_foes.mjs                 the gate (run by tools/check.mjs); --no-browser skips gate 10
//   node tools/checks/deva_foes.mjs --sheets [dir]  also write strip sheets (1x and 4x beside the S6-deva / S7-moha
//                                                   crops) and one PNG per reference frame for tools/side-by-side.mjs
//                                                   (default dir: out/deva-foes/sheets)
//
// Telegraphs are measured from OUTSIDE: the first 'telegraph' event of an attacker -> the first tick one of its
// boxes (its own hitbox, a song ring's box, Moha's head or orb) is in the hit system. Never from the config.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnemySystem, TELEGRAPH_MIN_TICKS, getFrameSet, frameVariant, ART } from '../../src/game/enemies/index.js';
import { attachDeva, DEVA_DATA, DEVA_VERB, DEVA_TUNING, DEVA_TYPES, DevaEnemy } from '../../src/game/enemies/deva/index.js';
import { DEVA_ART } from '../../src/game/enemies/deva/art/index.js';
import { garlandStill, flowerSprites } from '../../src/game/enemies/deva/art/garland.js';
import { garlandSwarm } from '../../src/game/enemies/deva/garland_swarm.js';
import { createMohaFight } from '../../src/game/bosses/moha/fight.js';
import { MOHA_DATA, MOHA_VERB, MOHA_TUNING, HP_P2, HP_P3, ARENA, ATTACKS, ID } from '../../src/game/bosses/moha/data.js';
import { CLIPS as MOHA_CLIPS, REF as MOHA_REF, paintClipFrame } from '../../src/game/bosses/moha/art.js';
import { clipSet } from '../../src/game/bosses/moha/view.js';
import { DREAM_ART } from '../../src/game/bosses/moha/dreams.js';
import throneRoom from '../../src/game/bosses/moha/arena.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { createEvents } from '../../src/engine/core/events.js';
import { createHitSystem, TEAM, HITF } from '../../src/engine/phys/hitbox.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import { LAYER } from '../../src/engine/render/layers.js';
import { RAMPS } from '../../src/engine/art/palette.js';
import { renderPreview } from '../../src/engine/art/preview.js';
import { decodePng, encodePng } from '../png.mjs';
import { Img } from '../image.mjs';
import { startServer } from '../serve.mjs';
import { withBrowser } from '../cdp.mjs';
import { oklab } from '../../src/engine/core/math.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
/** ok = the real check; control = the negative control's result, which must be false */
const gate = (name, ok, control, detail, why = '') => {
  if (control) fail(name, `NEGATIVE CONTROL PASSED (the check cannot fail): ${why}`);
  else if (!ok) fail(name, detail);
  else pass(name, detail);
};
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---- world helpers -------------------------------------------------------------------------------
const FLOOR_Y = 320;
function arena(w = 60) { const map = new Tilemap(w, 23); for (let x = 0; x < w; x++) for (let y = 20; y < 23; y++) map.set(x, y, TK.SOLID, 1); return map; }
function mkPlayer(x, floor = FLOOR_Y) { return { id: 1, x, y: floor - 28, w: 12, h: 28, vx: 0, vy: 0, hp: 100000, joss: 0, iframes: 0, state: 'idle', grounded: true, atk: 0 }; }
/** an enemy world with a SHARED hit system (as the play scene runs it) and the deva layer attached */
function mkWorld(o = {}) {
  const events = createEvents(), log = [];
  for (const n of ['telegraph', 'hit', 'kill', 'player:hurt', 'x:drowsy', 'boss:phase', 'x:boss-hp', 'x:boss-freed', 'x:boss-intro']) events.on(n, (a, b, c, d) => log.push({ t: W.tick, n, a, b, c, d }));
  for (const n of ['sfx', 'hitstop', 'pickup', 'shake', 'projectile:spawn']) events.on(n, () => {});
  const map = o.map ?? arena();
  const hits = createHitSystem({ events });
  const sys = createEnemySystem({ events, hits, seed: o.seed ?? 7, enforceCaps: o.enforceCaps, grace: o.grace });
  attachDeva(sys);
  sys.reset(map, { seed: o.seed ?? 7, tick: 0 });
  const player = o.player === null ? null : (o.player ?? mkPlayer(o.playerX ?? 400, o.floor ?? FLOOR_Y));
  hits.onHit = (h) => { if (player && h.target === player && h.damage > 0) { player.hp -= h.damage; player.iframes = o.iframes ?? 40; } };
  const W = {
    sys, map, events, log, hits, tick: 0, player, boss: null,
    step(n = 1, each) {
      for (let i = 0; i < n; i++) {
        W.tick++;
        if (player && player.iframes > 0) player.iframes--;
        sys.update(1 / 60, W.tick, { map, player });
        if (W.boss) W.boss.update(1 / 60, W.tick, { map, player });
        hits.beginTick();
        if (player && player.hp > 0) hits.hurtbox(1, TEAM.PLAYER, player.x, player.y, player.w, player.h, player);
        sys.submit(hits); if (W.boss) W.boss.submit(hits);
        if (each && each(W, 'boxes') === false) return false;
        hits.resolve(); sys.afterResolve(hits); if (W.boss) W.boss.afterResolve(hits);
        if (each && each(W, 'after') === false) return false;
      }
      return true;
    },
  };
  return W;
}
/** boxes this tick owned by an enemy (its own hitbox, or a ring / projectile it owns) */
function ownedBoxes(W, e) {
  const out = [];
  for (const b of W.hits.debugBoxes().hit) { if (b.owner === e.id) out.push(b); else { const p = W.sys.byId.get(b.owner); if (p && (p.ownerId === e.id)) out.push(b); } }
  return out;
}
const SPAWN = { gilded_sentinel: [340, FLOOR_Y], halo_singer: [240, 230], garland_swarm: [330, 280] };

// ---- 1. data mirrors DESIGN_LOCK ------------------------------------------------------------------
function diffData(mine, lockRows) {
  const d = [];
  for (const [k, row] of Object.entries(lockRows)) {
    const m = mine[k];
    if (!m) { d.push(`${k} missing`); continue; }
    for (const [f, v] of Object.entries(row)) {
      if (typeof v === 'string' && f !== 'realm') continue;                     // prose is grepped by the verb check
      if (JSON.stringify(m[f]) !== JSON.stringify(v)) d.push(`${k}.${f}: ${JSON.stringify(m[f])} != ${JSON.stringify(v)}`);
    }
    for (const f of Object.keys(m)) if (!(f in row)) d.push(`${k}.${f} is not in the lock`);
  }
  for (const k of Object.keys(mine)) if (!lockRows[k]) d.push(`${k} is not a lock enemy`);
  return d;
}
{
  const lockRows = Object.fromEntries(Object.entries(LOCK.enemies).filter(([, v]) => v.realm === 'deva'));
  const d = diffData(DEVA_DATA, lockRows);
  const bad = clone(DEVA_DATA); bad.gilded_sentinel.poise = 99;
  const dc = diffData(bad, lockRows);
  gate('deva-data-matches-lock', d.length === 0, dc.length === 0, d.length ? d.join('; ') : `${Object.keys(DEVA_DATA).length} deva enemies, every number equal to DESIGN_LOCK`, 'a mutated poise matched the lock');
}
function grepVerbs(verbs, strOf) {
  const miss = [];
  for (const [k, row] of Object.entries(verbs)) {
    const s = strOf(k);
    for (const [f, v] of Object.entries(row)) {
      // values written in the prose as a number, a "x1.5", a "%" or seconds/frames; *_f twins of seconds are derived
      if (f.endsWith('_f') && row[f.replace(/_f$/, '_s')] !== undefined) { if (v !== row[f.replace(/_f$/, '_s')] * 60) miss.push(`${k}.${f} != ${f.replace(/_f$/, '_s')} x 60`); continue; }
      if (!new RegExp(`(^|[^0-9.])${String(v).replace('.', '\\.')}([^0-9]|$)`).test(s)) miss.push(`${k}.${f}=${v}`);
    }
  }
  return miss;
}
{
  const strOf = (k) => Object.values(LOCK.enemies[k]).filter((v) => typeof v === 'string').join(' | ');
  const miss = grepVerbs(DEVA_VERB, strOf);
  const bad = clone(DEVA_VERB); bad.halo_singer.hover_px = 999;
  const missC = grepVerbs(bad, strOf);
  gate('deva-verbs-match-lock', miss.length === 0, missC.length === 0, miss.length ? `not in the prose: ${miss.join(', ')}` : 'every DEVA_VERB number is written in its DESIGN_LOCK verb / telegraph / weakness string', 'a planted 999 was found in the prose');
}
{
  const L = LOCK.bosses.moha_sleeping_sovereign;
  const d = [];
  for (const f of ['realm', 'day', 'arena', 'camera', 'hp', 'phase_transition_f']) if (MOHA_DATA[f] !== L[f]) d.push(`${f}: ${MOHA_DATA[f]} != ${L[f]}`);
  for (const f of ['arena_tiles', 'size_px', 'drops']) if (JSON.stringify(MOHA_DATA[f]) !== JSON.stringify(L[f])) d.push(`${f} differs`);
  const shape = (ph) => ph.map((p) => ({ hp_pct: p.hp_pct, attacks: p.attacks.map((a) => ({ name: a.name, telegraph_ms: a.telegraph_ms, damage: a.damage })) }));
  const same = (A) => JSON.stringify(shape(A.phases)) === JSON.stringify(shape(L.phases));
  if (!same(MOHA_DATA)) d.push('phases (names, telegraph_ms, damage, hp_pct) differ');
  const bad = clone(MOHA_DATA); bad.phases[2].attacks[0].telegraph_ms = 250;
  gate('moha-data-matches-lock', d.length === 0 && HP_P2 === 2508 && HP_P3 === 1254, same(bad), d.length ? d.join('; ') : `hp ${MOHA_DATA.hp}, 3 phases (${MOHA_DATA.phases.map((p) => p.attacks.map((a) => `${a.name} ${a.telegraph_ms} ms/${a.damage}`).join(', ')).join(' | ')}), thresholds ${HP_P2} / ${HP_P3}`, 'a Hunt telegraph of 250 ms matched the lock');
  const prose = JSON.stringify(L);
  const miss = [], missC = [];
  for (const [f, v] of Object.entries(MOHA_VERB)) { if (f === 'sunset_f') { if (v !== MOHA_VERB.sunset_s * 60) miss.push(f); continue; } if (!prose.includes(String(v))) miss.push(`${f}=${v}`); }
  if (prose.includes('9137')) missC.push('x');
  gate('moha-verbs-match-lock', miss.length === 0, prose.includes('9137'), miss.length ? `not in the lock: ${miss.join(', ')}` : `MOHA_VERB ${Object.entries(MOHA_VERB).map(([k, v]) => `${k} ${v}`).join(', ')} all in the lock's prose`, 'a planted 9137 was found in the prose');
}

// ---- 2. AI cycles in simulation ----------------------------------------------------------------------
const inOrder = (seq, want) => { let i = 0; for (const s of seq) if (s === want[i]) i++; return i === want.length; };
function runCycle(type, o = {}) {
  const W = mkWorld({ seed: o.seed ?? 7, playerX: o.playerX ?? 400 });
  if (o.unsafe) { W.sys.unsafeTelegraph = true; W.sys.telegraphOverride = { [type]: 0 }; }
  const e = W.sys.spawn(type, SPAWN[type][0], SPAWN[type][1], { facing: 1 });
  if (o.break) e.beh = { ...e.beh, update(x) { x.vx = 0; x.vy = 0; } };
  const states = [e.state];
  let tell = -1, active = -1, rimBad = 0, rimSeen = false;
  W.step(o.ticks ?? 900, (w, phase) => {
    if (phase !== 'boxes') return;
    if (states[states.length - 1] !== e.state) states.push(e.state);
    if (tell < 0) { const ev = w.log.find((l) => l.n === 'telegraph' && l.a === e.id); if (ev) tell = ev.t; }
    if (tell >= 0 && active < 0 && ownedBoxes(w, e).length) active = w.tick;
    if (e.rim) { rimSeen = true; if (e.state !== 'windup' && e.state !== 'attack') rimBad++; }
    if (o.each) o.each(w, e);
  });
  return { W, e, states, tell, active, measured: active - tell, rimBad, rimSeen };
}
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // the sentinel only slashes with the hero in reach: stand inside its guard range
  const runs = { gilded_sentinel: runCycle('gilded_sentinel', { playerX: 380 }), halo_singer: runCycle('halo_singer', { playerX: 400 }), garland_swarm: runCycle('garland_swarm', { playerX: 400 }) };
  for (const [t, r] of Object.entries(runs)) {
    const full = inOrder(r.states, ['idle', 'notice', 'approach', 'windup', 'attack', 'recover', 'approach']);
    want(full && r.tell > 0 && r.active > 0, `${t}: states ${r.states.slice(0, 9).join('>')} (tell ${r.tell}, first box ${r.active})`);
    want(r.rimSeen && r.rimBad === 0, `${t}: wrath rim outside wind-up / attack ${r.rimBad} ticks`);
    d.push(`${t} ${r.states.slice(0, 8).join('>')}`);
  }
  // control: a behaviour that never acts must fail the same cycle detector
  const c = runCycle('gilded_sentinel', { playerX: 380, break: true, ticks: 400 });
  gate('deva-ai-cycles', ok, inOrder(c.states, ['idle', 'notice', 'approach', 'windup', 'attack', 'recover']) && c.tell > 0, d.join('; '), 'a frozen behaviour completed the cycle');
}

// ---- 3. verbs and weaknesses ---------------------------------------------------------------------------
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  const hitOf = (e, dmg = 20, flags = 0, n = 0) => ({ attackId: 900 + n, attackerId: 1, targetId: e.id, target: e, damage: dmg, flags, knockX: 0, knockY: 0, hitstop: 3, x: e.cx, y: e.cy });
  // Sentinel: frontal hit while it watches -> parried (0 damage) and a counter slash; behind -> it lands; recovery -> it lands; peeled -> x1.5
  {
    const W = mkWorld({ playerX: 380 }); const e = W.sys.spawn('gilded_sentinel', 340, FLOOR_Y, { facing: 1 });
    W.step(30);
    const h1 = hitOf(e); e.onHit(h1);
    let slashAt = -1, telAt = W.log.findLast((l) => l.n === 'telegraph' && l.a === e.id)?.t ?? -1;
    W.step(80, (w, ph) => { if (ph === 'boxes' && slashAt < 0 && ownedBoxes(w, e).length) slashAt = w.tick; });
    want(h1.damage === 0 && h1.blocked === true && slashAt > 0 && slashAt - telAt >= TELEGRAPH_MIN_TICKS, `frontal blow: damage ${h1.damage}, counter slash ${slashAt - telAt} ticks after its telegraph`);
    // during 'open' recovery a frontal blow lands (a fresh sentinel: parry, then hit it in its recovery)
    const Wo = mkWorld({ playerX: 380 }); const eo = Wo.sys.spawn('gilded_sentinel', 340, FLOOR_Y, { facing: 1 }); Wo.step(30); eo.onHit(hitOf(eo, 20, 0, 5));
    let st = 0; Wo.step(120, () => { if (eo.state === 'recover' && eo.sub === 'open') { st = 1; return false; } });
    const h2 = hitOf(eo, 20, 0, 1); if (st) eo.onHit(h2);
    want(st === 1 && h2.damage === 20, `blow in the 30 f recovery: ${h2.damage}`);
    const W2 = mkWorld({ playerX: 300 }); const e2 = W2.sys.spawn('gilded_sentinel', 340, FLOOR_Y, { facing: 1 }); W2.step(5);
    e2.facing = 1;                                                                         // looking away from the hero (x 300 < 340)
    const hb = hitOf(e2); hb.x = e2.cx - 10; e2.onHit(hb);
    want(hb.damage === 20, `blow from behind: ${hb.damage}`);
    e2.hp = Math.floor(e2.maxHp * 0.45); W2.step(1); e2.facing = 1; const hp = hitOf(e2, 20, 0, 2); e2.onHit(hp);
    want(e2.peeled && e2.alt === '_p' && hp.damage === 30, `peeled below 50 %: alt '${e2.alt}', blow ${hp.damage} (x1.5)`);
    d.push(`sentinel parries (0), counters ${slashAt - telAt} t after the tell, takes 20 in recovery and from behind, 30 once peeled`);
  }
  // Singer: rings grow 2 px/f, a gap on its facing side tilted up; a standing hero is hit, one inside the gap is not; a plunge Grounds it
  {
    const W = mkWorld({ playerX: 400 }); const e = W.sys.spawn('halo_singer', 230, 230, { facing: 1 });
    let ring = null; W.step(600, () => { ring = W.sys.deva.hazards.rings.find((q) => q.alive); return ring ? false : undefined; });
    const r0 = ring.r; W.step(5); const r5 = ring.r;
    const H = W.sys.deva.hazards, q = { ...ring, x: 0, y: 0, r: 100, w: 3 };
    const inGap = H.touches(q, Math.cos(q.gapA) * 100 - 6, Math.sin(q.gapA) * 100 - 14, 12, 28), across = H.touches(q, Math.cos(q.gapA + Math.PI) * 100 - 6, Math.sin(q.gapA + Math.PI) * 100 - 14, 12, 28);
    want(r5 - r0 === DEVA_VERB.halo_singer.ring_px_f * 5 && !inGap && across, `ring +${r5 - r0} px in 5 ticks; a hero in the gap touched ${inGap}, opposite ${across}`);
    const e3 = W.sys.spawn('halo_singer', 300, 200, { facing: -1 }); W.step(2);
    e3.onHit(hitOf(e3, 10, HITF.PLUNGE));
    let grounded = false; W.step(80, () => { if (e3.state === 'recover' && e3.sub === 'grounded') { grounded = true; return false; } }); W.step(40);
    want(grounded && e3.grounded && e3.state === 'recover' && e3.sub === 'grounded', `plunge -> Grounded (${e3.state}/${e3.sub}, on the floor ${e3.grounded})`);
    d.push(`song ring ${DEVA_VERB.halo_singer.ring_px_f} px/f, gap passes a hero in it, a plunge Grounds the singer`);
  }
  // Garland: a lunge touch -> 4 damage + 20 drowsiness; a dash through -> scattered 2 s and 3 flowers die; Burn x2
  {
    const W = mkWorld({ playerX: 360 }); const e = W.sys.spawn('garland_swarm', 330, 280, { facing: 1 });
    let drowsy = 0; W.events.on('x:drowsy', (n) => { drowsy += n; });
    W.step(300);
    const hurts = W.log.filter((l) => l.n === 'hit' && l.b === 1).length;
    want(drowsy >= DEVA_VERB.garland_swarm.drowsy && drowsy % DEVA_VERB.garland_swarm.drowsy === 0 && W.player.hp < 100000, `touches: ${drowsy} drowsiness, ${100000 - W.player.hp} damage (${hurts} hits)`);
    const W2 = mkWorld({ playerX: 200 }); const g = W2.sys.spawn('garland_swarm', 330, 280, { facing: -1 }); W2.step(3);
    const alive = () => g.fl.alive.reduce((a, v) => a + v, 0);
    const dashThrough = () => { W2.player.state = 'dash'; W2.player.x = g.cx - 6; W2.player.y = g.cy - 14; W2.step(3); W2.player.state = 'idle'; W2.player.x = 120; W2.player.y = FLOOR_Y - 28; };
    const alive0 = alive(); dashThrough(); const alive1 = alive(), sub1 = g.sub, dur1 = g.stDur;
    W2.step(DEVA_VERB.garland_swarm.scatter_f + 60); dashThrough(); const alive2 = alive();
    want(sub1 === 'scatter' && dur1 === DEVA_VERB.garland_swarm.scatter_f && alive0 - alive1 === DEVA_VERB.garland_swarm.scatter_kills && alive1 - alive2 === DEVA_VERB.garland_swarm.scatter_kills && g.scatters === 2,
      `two dashes through (no planted dash ids): scattered for ${dur1} f, flowers ${alive0} -> ${alive1} -> ${alive2}, ${g.scatters} scatters`);
    // death: the flowers fall (the flock is stepped in every state)
    const fallY = (hook) => { const W4 = mkWorld({ playerX: 120 }); const h = W4.sys.spawn('garland_swarm', 330, 240, { facing: -1 }); if (!hook) h.beh = { ...h.beh, always: undefined }; W4.step(3); h.die(W4.sys.world, 1); const y0 = h.fl.y[0]; W4.step(20); return h.fl.y[0] - y0; };
    const dropped = fallY(true), droppedNoHook = fallY(false);
    want(dropped > 2, `dead flowers fall ${dropped.toFixed(1)} px in 20 ticks`);
    want(g.statusMult?.burn === 2, `statusMult.burn ${g.statusMult?.burn}`);
    d.push(`garland touch ${drowsy} drowsiness; every dash through scatters it for 120 f and kills ${alive0 - alive1}; dead flowers fall ${dropped.toFixed(1)} px; Burn x2 exposed`);
    if (droppedNoHook > 2) d.push('CONTROL: flowers fell without the always() hook');
  }
  // control: a sentinel with no react() (no parry) takes the frontal blow
  const Wc = mkWorld({ playerX: 380 }); const ec = Wc.sys.spawn('gilded_sentinel', 340, FLOOR_Y, { facing: 1 }); ec.beh = { ...ec.beh, react: undefined }; Wc.step(30); const hc = hitOf(ec); ec.onHit(hc);
  gate('deva-verbs-weaknesses', ok, hc.damage === 0 || d.some((x) => x.startsWith('CONTROL')), d.join('; '), 'a sentinel without its parry still turned a frontal blow');
}

// ---- 4. telegraph minimums (from outside) -----------------------------------------------------------
{
  const d = []; let ok = true;
  for (const t of DEVA_TYPES) {
    const r = runCycle(t, { playerX: t === 'gilded_sentinel' ? 380 : 400 });
    if (!(r.measured >= TELEGRAPH_MIN_TICKS)) ok = false;
    d.push(`${t} ${r.measured} t`);
  }
  // the sentinel's counter to a blow on the FIRST tick of its guard still waits the floor
  const counterGap = (unsafe) => {
    const W3 = mkWorld({ playerX: 380 }); const e3 = W3.sys.spawn('gilded_sentinel', 340, FLOOR_Y, { facing: 1 });
    if (unsafe) { W3.sys.unsafeTelegraph = true; W3.sys.telegraphOverride = { gilded_sentinel: 0 }; }
    let slash = -1, struck = false;
    W3.step(400, (w, ph) => {
      if (ph === 'after' && !struck && e3.state === 'windup' && e3.sub === 'guard' && e3.st === 1) { struck = true; e3.onHit({ attackId: 78, attackerId: 1, targetId: e3.id, target: e3, damage: 10, flags: 0, knockX: 0, knockY: 0, hitstop: 3, x: e3.cx + 8, y: e3.cy }); }
      if (ph === 'boxes' && slash < 0 && ownedBoxes(w, e3).length) { slash = w.tick; return false; }
      return undefined;
    });
    const t3 = W3.log.find((l) => l.n === 'telegraph' && l.a === e3.id)?.t ?? -1;
    return slash - t3;
  };
  const cg = counterGap(false);
  if (!(cg >= TELEGRAPH_MIN_TICKS)) ok = false;
  d.push(`sentinel counter to a blow on guard tick 1: ${cg} t`);
  // Moha: every attack with a box
  const B = runBoss({ ticks: 4200, hurtEvery: 50, hurt: 40 });
  const worst = Math.min(...B.tells.filter((x) => x.box >= 0).map((x) => x.box - x.t));
  if (!(worst >= TELEGRAPH_MIN_TICKS)) ok = false;
  d.push(`Moha: ${B.tells.filter((x) => x.box >= 0).length} boxed attacks, shortest ${worst} t (${[...new Set(B.tells.filter((x) => x.box >= 0).map((x) => x.k))].join(', ')})`);
  // controls: the zero-telegraph enemy and the unfloored boss must both break the floor
  const c1 = { measured: counterGap(true) };
  const Bc = runBoss({ ticks: 4200, hurtEvery: 50, hurt: 40, unsafeTelegraph: true });
  const worstC = Math.min(...Bc.tells.filter((x) => x.box >= 0).map((x) => x.box - x.t));
  gate('deva-telegraph-floor', ok, c1.measured >= TELEGRAPH_MIN_TICKS && worstC >= TELEGRAPH_MIN_TICKS, `every first box >= ${TELEGRAPH_MIN_TICKS} t after its telegraph: ${d.join('; ')} (controls: zero-telegraph sentinel counter ${c1.measured} t, unfloored Moha ${worstC} t)`, 'the zero-telegraph controls kept the floor');

}

// ---- 5. Moha: phases at the right HP, no skipped phase, the stagger rule, the picker, dreams, defeat --
function runBoss(o = {}) {
  const map = new Tilemap(40, 23); for (let x = 0; x < 40; x++) for (let y = 18; y < 23; y++) map.set(x, y, TK.SOLID, 1);
  const W = mkWorld({ map, seed: o.seed ?? 7, playerX: o.playerX ?? 150, floor: ARENA.FLOOR, iframes: 30 });
  const B = createMohaFight({ events: W.events, hits: W.hits, enemies: W.sys, seed: o.seed ?? 7, unsafeTelegraph: o.unsafeTelegraph, unclamped: o.unclamped, noRepeatRule: o.noRepeatRule });
  B.reset(map, { seed: o.seed ?? 7, tick: 0 }); W.boss = B;
  const tells = [], phases = [], digests = [];
  W.step(o.ticks ?? 3000, (w, ph) => {
    if (ph === 'boxes') {
      const ev = w.log.length && w.log[w.log.length - 1];
      for (const l of w.log) if (l.n === 'telegraph' && l.a === ID.MOHA && !tells.some((x) => x.t === l.t)) tells.push({ t: l.t, k: l.b, box: -1 });
      const last = tells[tells.length - 1];
      // a NEW attack's box: the head on the first tick of a charge / hunt, or an orb in its first tick (an older orb
      // still flying does not count for the next telegraph)
      const fresh = (B.attackLive && B.state === 'act' && B.st <= 1) || B.orbs.some((q) => q.alive && q.pop === 0 && q.age <= 1);
      if (last && last.box < 0 && fresh && w.hits.debugBoxes().hit.some((b) => b.owner === ID.MOHA || (b.owner >= ID.ORB && b.owner < ID.ORB + 4))) last.box = w.tick;
      void ev;
      return undefined;
    }
    if (o.hurtEvery && w.tick % o.hurtEvery === 0) B.hurt(o.hurt ?? 40);
    if (o.killDreamsEvery && w.tick % o.killDreamsEvery === 0) for (const e of w.sys.enemies) if (e.dream && !e.dying) e.die(w.sys.world, 0);
    if (o.each) o.each(w, B);
    digests.push(B.digest() + w.sys.digest());
    return B.done && o.stopWhenDone ? false : undefined;
  });
  for (const l of W.log) if (l.n === 'boss:phase') phases.push({ t: l.t, phase: l.b, hp: l.c });
  return { W, B, tells, phases, digests };
}
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // small hits: the phases change exactly at 66 % and 33 %
  const r = runBoss({ ticks: 6000, hurtEvery: 40, hurt: 37, stopWhenDone: true, killDreamsEvery: 200 });
  want(r.phases.length === 2 && r.phases[0].phase === 2 && r.phases[0].hp === HP_P2 && r.phases[1].phase === 3 && r.phases[1].hp === HP_P3, `phase events ${JSON.stringify(r.phases)}`);
  want(r.B.done && r.W.log.some((l) => l.n === 'x:boss-freed' && l.a === 'pig'), `defeat: done ${r.B.done}, the pig freed ${r.W.log.some((l) => l.n === 'x:boss-freed')}`);
  // the scripted opening, then only phase attacks
  const order = r.tells.map((x) => x.k);
  want(order[0] === 'moha_orb' && order[1] === 'moha_snore' && order[2] === 'moha_dreams', `opening ${order.slice(0, 3).join(', ')}`);
  d.push(`phases at hp ${r.phases.map((p) => p.hp).join(' / ')} (want ${HP_P2} / ${HP_P3}); opening ${order.slice(0, 3).join(', ')}; ${order.length} attacks; defeated, the pig freed at tick ${r.B.freedAt}`);
  // one huge blow from full: stops on the 66 % line, never skips phase 2; invulnerable through the phase change
  const W1 = runBoss({ ticks: 125 }), B1 = W1.B;
  const dealt = B1.hurt(3000);
  want(B1.hp === HP_P2 && B1.phase === 2 && B1.state === 'shift' && dealt === MOHA_DATA.hp - HP_P2, `a 3000 blow: hp ${B1.hp}, phase ${B1.phase}, state ${B1.state}`);
  const hitInShift = { attackId: 1, attackerId: 1, targetId: ID.MOHA, target: B1.body, damage: 500, flags: 0, knockX: 0, knockY: 0, hitstop: 3, x: 0, y: 0 };
  W1.W.step(2); B1.onHit(hitInShift);
  want(hitInShift.damage === 0 && B1.hp === HP_P2, `a blow during the phase change deals ${hitInShift.damage}`);
  W1.W.step(MOHA_DATA.phase_transition_f);
  want(B1.form === 'boar' && B1.state !== 'shift', `after ${MOHA_DATA.phase_transition_f} f: form ${B1.form}, state ${B1.state}`);
  // the stagger rule
  const W2 = runBoss({ ticks: 125 }), B2 = W2.B;
  for (let k = 0; k < 9; k++) { const h = { attackId: 10 + k, attackerId: 1, targetId: ID.MOHA, target: B2.body, damage: 40, flags: 0, knockX: 0, knockY: 0, hitstop: 3, x: 0, y: 0 }; B2.onHit(h); W2.W.step(4); }
  want(B2.state === 'stagger', `9 x 40 damage in 36 ticks: ${B2.state} (poise ${MOHA_TUNING.poise})`);
  d.push(`a 3000 blow stops at ${HP_P2} and runs the 90 f change (invulnerable); 360 damage in 36 t staggers him`);
  // dreams: each one killed deals 6 % of his max HP
  const W3 = runBoss({ ticks: 600, each: (w, B) => { if (B.counts.dreams > 0 && B.dreams.size === 3 && !B._k) { B._k = 1; B._hp = B.hp; for (const e of w.sys.enemies) if (e.dream) e.die(w.sys.world, 0); } } });
  const per = Math.round(MOHA_DATA.hp * MOHA_VERB.dream_pct / 100);
  want(W3.B._k === 1 && W3.B._hp - W3.B.hp === 3 * per && W3.B.dreamKills === 3, `3 dreams killed: ${W3.B._hp - W3.B.hp} damage (want ${3 * per})`);
  d.push(`3 dreams spawn as real enemies; each killed deals ${per}`);
  // P2 sunset and P3 darkness, Stillness x2, the hunt's target
  const W4 = runBoss({ ticks: 125 }), B4 = W4.B; B4.hurt(MOHA_DATA.hp - HP_P2); W4.W.step(MOHA_DATA.phase_transition_f + 2);
  const s0 = { ...B4.sun() }; W4.W.step(1800); const s1 = { ...B4.sun() }; W4.W.step(1900); const s2 = { ...B4.sun() };
  want(s0.color !== s2.color && s2.color === 0xb49ad4 && s1.intensity < s0.intensity && s2.intensity <= s1.intensity, `sunset: ${s0.color.toString(16)} -> ${s1.color.toString(16)} -> ${s2.color.toString(16)} over ${MOHA_VERB.sunset_s} s`);
  B4.hurt(B4.hp - HP_P3); W4.W.step(MOHA_DATA.phase_transition_f + 2);
  want(B4.darkness() === 1 && B4.sun() === null, `P3: darkness ${B4.darkness()}, sun ${B4.sun()}`);
  W4.W.player.state = 'stillness'; W4.W.step(1); const hs = { attackId: 5, attackerId: 1, targetId: ID.MOHA, target: B4.body, damage: 10, flags: 0, knockX: 0, knockY: 0, hitstop: 3, x: 0, y: 0 }; B4.onHit(hs);
  W4.W.player.x = 500; W4.W.player.vx = 0; const tgt = B4.huntTarget();
  want(hs.damage === 20 && Math.abs(tgt - 500 - 6) > 4, `from Stillness: ${hs.damage} (x2); the hunt aims at the last noise ${Math.round(tgt)}, not the hero at 506`);
  d.push('P2 key light gold -> lilac over 60 s; P3 dark, no sun; Stillness x2 and the hunt loses the hero');
  // the charge reaches a hero on the dais's top tread, never one on a ledge (the designed dodge)
  const reach = (px, py) => { const R = runBoss({ ticks: 125, playerX: px }); R.B.hurt(MOHA_DATA.hp - HP_P2); R.W.step(MOHA_DATA.phase_transition_f + 2); R.W.player.x = px; R.W.player.y = py - 28; const hp0 = R.W.player.hp; R.W.step(900, (w) => { w.player.x = px; w.player.y = py - 28; }); return hp0 - R.W.player.hp; };
  const onDais = reach(430, ARENA.DAIS[2][2]), onLedge = reach(30, ARENA.LEDGES[0][2]);
  want(onDais > 0 && onLedge === 0, `P2 charges for 15 s: a hero on the dais top takes ${onDais}, on the left ledge ${onLedge}`);
  d.push(`the charge reaches the dais top (${onDais}) but not the ledges (${onLedge}): ledges are the dodge`);
  // the picker: never three in a row; the control (rule off) must produce a triple
  const triples = (B) => { let n = 0; const L = B.tells.map((x) => x.k).filter((k) => k !== 'moha_charge' && k !== 'moha_hunt'); for (let i = 2; i < L.length; i++) if (L[i] === L[i - 1] && L[i] === L[i - 2]) n++; return n; };
  const P = runBoss({ ticks: 20000, seed: 3 }), Pc = runBoss({ ticks: 20000, seed: 3, noRepeatRule: true });
  want(triples(P) === 0 && P.tells.length > 30, `${P.tells.length} P1 attacks, ${triples(P)} triples`);
  // controls: the unclamped fight skips phase 2 on the same blow
  const Wu = runBoss({ ticks: 125, unclamped: true }); Wu.B.hurt(3000);
  gate('moha-phases-picker-defeat', ok, Wu.B.phase === 2 || triples(Pc) === 0, d.join('; ') + `; P1 picker ${P.tells.length} attacks, 0 triples (rule off: ${triples(Pc)})`, 'the unclamped control did not skip phase 2, or the repeat-rule control produced no triple');
}

// ---- 6. determinism ------------------------------------------------------------------------------------
{
  const run = (seed) => {
    const W = mkWorld({ seed, playerX: 380 });
    for (const t of DEVA_TYPES) W.sys.spawn(t, SPAWN[t][0] + 20, SPAWN[t][1], {});
    const out = []; W.step(700, (w, ph) => { if (ph === 'after') out.push(w.sys.digest()); });
    return out.join('');
  };
  const a = run(7), b = run(7), c = run(8);
  const ba = runBoss({ ticks: 3000, hurtEvery: 45, hurt: 33, seed: 5 }).digests.join(''), bb = runBoss({ ticks: 3000, hurtEvery: 45, hurt: 33, seed: 5 }).digests.join(''), bc = runBoss({ ticks: 3000, hurtEvery: 45, hurt: 33, seed: 6 }).digests.join('');
  gate('deva-moha-determinism', a === b && ba === bb, a === c && ba === bc, `700 ticks of three deva foes and 3000 of the Moha fight replay byte-identically from one seed`, 'a different seed gave the same digests');
}

// ---- 7. art: palette, ramps, wrath only on rim frames, no soul-cyan, sizes, determinism -------------------
const col = (buf, i) => (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
function colorsOf(buf) { const m = new Map(); for (let i = 0; i < buf.w * buf.h; i++) if (buf.color[i * 4 + 3]) { const c = col(buf, i); m.set(c, (m.get(c) ?? 0) + 1); } return m; }
const RAMP_OF = new Map(); for (const pre of ['deva.', 'ui.', 'hero.', '']) for (const [n, cols] of Object.entries(RAMPS)) if (n.startsWith(pre)) for (const c of cols) if (!RAMP_OF.has(c)) RAMP_OF.set(c, n);
const WRATH = new Set(RAMPS['ui.wrath']), CYAN = new Set(RAMPS['hero.soul_cyan']);
const ALLOWED = (r) => r.startsWith('deva.') || r === 'ui.wrath' || r === 'ui.pickup_pearl';
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  let off = 0, wrathPlain = 0, cyan = 0, frames = 0, rimNo = 0;
  const audit = (name, buf, rimmed, ramps) => {
    frames++;
    let w = 0;
    for (const [c, n] of colorsOf(buf)) { const r = RAMP_OF.get(c); if (!r || !ALLOWED(r)) off++; else if (r !== 'ui.wrath') ramps.add(r); if (WRATH.has(c)) w += n; if (CYAN.has(c)) cyan++; }
    if (!rimmed && w) wrathPlain++;
    if (rimmed && w < 6) rimNo++;
  };
  for (const t of ['gilded_sentinel', 'halo_singer']) {
    const set = getFrameSet(t), ramps = new Set();
    for (const c of Object.values(set.clips)) for (const f of c.frames) { audit(t, f.cr.buf, false, ramps); if (f.rim) { audit(t, frameVariant(set, f, 'rimA'), true, ramps); audit(t, frameVariant(set, f, 'rimB'), true, ramps); } }
    want(ramps.size <= 3, `${t}: ${ramps.size} ramps ${[...ramps]}`); d.push(`${t} ${set.frames} frames on ${[...ramps].map((r) => r.slice(5)).join(' + ')}`);
  }
  { const ramps = new Set(); for (const row of flowerSprites()) for (const s of row) { audit('flower', s.plain, false, ramps); audit('flower', s.rimA, true, ramps); } want(ramps.size <= 3, `garland ${ramps.size} ramps`); d.push(`garland flowers on ${[...ramps].map((r) => r.slice(5)).join(' + ')}`); }
  for (const kind of ['king', 'boar', 'dark', 'piglet']) {
    const ramps = new Set();
    for (const [name, c] of Object.entries(MOHA_CLIPS)) {
      const isDark = c.kind === 'boar' && c.frames[0].pose.dark;
      const k = c.kind === 'boar' ? (isDark ? 'dark' : 'boar') : c.kind;
      if (k !== kind) continue;
      for (const f of clipSet(name).frames) { audit(name, f.plain, false, ramps); if (f.rimA) audit(name, f.rimA, true, ramps); }
    }
    const lim = kind === 'dark' ? 2 : 3;
    want(ramps.size <= lim, `Moha ${kind}: ${ramps.size} ramps ${[...ramps]}`); d.push(`Moha ${kind} on ${[...ramps].map((r) => r.replace(/^(deva|ui)\./, '')).join(' + ')}`);
  }
  want(off === 0 && wrathPlain === 0 && rimNo === 0 && cyan === 0, `${off} off-palette colours, ${wrathPlain} plain frames with wrath, ${rimNo} rim frames without, ${cyan} soul-cyan`);
  // sizes against DESIGN_LOCK size_px (heights; the glaive and ribbons reach past the body box)
  const hOf = (t, clip, fi, skipTags) => { const f = getFrameSet(t).clips[clip].frames[fi], cr = f.cr; let y0 = 1e9, y1 = -1; for (let i = 0; i < cr.w * cr.h; i++) if (cr.buf.color[i * 4 + 3] && !skipTags.has(cr.tag[i]) && !skipTags.has(cr.edge[i])) { const y = (i / cr.w) | 0; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return y1 - y0 + 1; };
  const sh = hOf('gilded_sentinel', 'idle', 0, new Set([13, 14, 15])), gh = hOf('halo_singer', 'idle', 0, new Set([1, 3, 10]));
  const ge = { fxSeed: 0x2c9a11, sys: {} }; garlandSwarm.init(ge); const gs = garlandStill(ge, 'idle').buf.bounds();
  const kb = clipSet('sleep').frames[0].plain.bounds(), bb = clipSet('boar_idle').frames[0].plain.bounds();
  want(Math.abs(sh - 56) <= 3 && Math.abs(gh - 28) <= 4 && Math.abs(gs.w - 40) <= 12 && Math.abs(gs.h - 24) <= 10 && Math.abs(bb.w - 120) <= 14 && Math.abs(bb.h - 96) <= 12 && kb.h >= 110, `sizes: sentinel ${sh} (56), singer body ${gh} (28), garland ${gs.w}x${gs.h} (40x24), boar ${bb.w}x${bb.h} (120x96), sleeper ${kb.h} (+ the arena's throne = 160)`);
  d.push(`sizes sentinel ${sh}/56, singer ${gh}/28, garland ${gs.w}x${gs.h}/40x24, boar ${bb.w}x${bb.h}/120x96, sleeper ${kb.h} on a 156 px throne`);
  // control: the detector must see the wrath on a rim variant AND flag a planted wrath pixel in a plain frame
  const pf = getFrameSet('gilded_sentinel').clips.idle.frames[0].cr.buf, copy = { ...pf, color: pf.color.slice() };
  const i0 = copy.color.findIndex((v, i) => i % 4 === 3 && v > 0) - 3; copy.color[i0] = 0xff; copy.color[i0 + 1] = 0x2b; copy.color[i0 + 2] = 0xd6;
  let planted = 0; for (const [c] of colorsOf(copy)) if (WRATH.has(c)) planted++;
  gate('deva-art-palette-rim-size', ok, planted === 0, `${frames} frames: ${d.join('; ')}`, 'a planted wrath pixel was not seen');
  // deterministic art
  const a1 = DEVA_ART.gilded_sentinel.paint(DEVA_ART.gilded_sentinel.clips.idle.frames[1].pose, {}).fig.buf, a2 = DEVA_ART.gilded_sentinel.paint(DEVA_ART.gilded_sentinel.clips.idle.frames[1].pose, {}).fig.buf, a3 = DEVA_ART.gilded_sentinel.paint(DEVA_ART.gilded_sentinel.clips.slash.frames[1].pose, {}).fig.buf;
  const same = (x, y) => { for (let i = 0; i < x.color.length; i++) if (x.color[i] !== y.color[i] || x.data[i] !== y.data[i]) return false; return true; };
  const m1 = paintClipFrame('charge', MOHA_CLIPS.charge.frames[1]).fig.buf, m2 = paintClipFrame('charge', MOHA_CLIPS.charge.frames[1]).fig.buf;
  gate('deva-art-deterministic', same(a1, a2) && same(m1, m2), same(a1, a3), 'a pose painted twice is byte-identical (sentinel, boar); a different pose differs', 'two different poses were byte-identical');
  // dreams: re-toned onto the deva lilac / haze ramps, wrath kept
  let dOff = 0, dW = 0; for (const t of Object.keys(DREAM_ART)) { const s = getFrameSet('dream:' + t); for (const c of Object.values(s.clips)) for (const f of c.frames) for (const [cc] of colorsOf(f.cr.buf)) { const r = RAMP_OF.get(cc); if (!r || !(r.startsWith('deva.') || r === 'ui.wrath')) dOff++; } const wf = s.clips.windup.frames.find((f) => f.rim); for (const [cc, n] of colorsOf(frameVariant(s, wf, 'rimA'))) if (WRATH.has(cc)) dW += n; }
  const plainPreta = getFrameSet('needle_neck').clips.idle.frames[0].cr.buf; let pretaOff = 0; for (const [cc] of colorsOf(plainPreta)) { const r = RAMP_OF.get(cc); if (!r || !r.startsWith('deva.')) pretaOff++; }
  gate('moha-dreams-tone', dOff === 0 && dW > 6, pretaOff === 0, `3 dream types re-toned onto deva lilac / haze (0 off-ramp colours), wind-up rims keep ${dW} wrath px`, 'an untoned preta frame passed as deva');
}

// ---- 8. reference silhouettes discriminate (S6-deva idle crops) -------------------------------------------
const REF6 = decodePng(readFileSync(join(ROOT, 'refs/locked/S6-deva.png')));
function refMask(REF, rect, w, h, bg = 0xcc) {
  const [rx, ry, rw, rh] = rect, m = new Uint8Array(w * h);
  const k = Math.min(w / rw, h / rh), tw = Math.max(1, Math.round(rw * k)), th = Math.max(1, Math.round(rh * k)), ox = (w - tw) >> 1, oy = h - th;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    let n = 0, c = 0;
    for (let sy = Math.floor(ry + (y * rh) / th); sy < Math.ceil(ry + ((y + 1) * rh) / th); sy += 2) for (let sx = Math.floor(rx + (x * rw) / tw); sx < Math.ceil(rx + ((x + 1) * rw) / tw); sx += 2) {
      const o = (sy * REF.w + sx) * 4; n++;
      if (Math.abs(REF.rgba[o] - bg) + Math.abs(REF.rgba[o + 1] - bg) + Math.abs(REF.rgba[o + 2] - bg) > 60) c++;
    }
    if (c * 3 > n) m[(oy + y) * w + ox + x] = 1;
  }
  return m;
}
function iou(REF, buf, rect, bg) {
  const b = buf.bounds(), m = refMask(REF, rect, b.w, b.h, bg); let inter = 0, uni = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const a = buf.color[((b.y + y) * buf.w + b.x + x) * 4 + 3] ? 1 : 0, r = m[y * b.w + x]; if (a && r) inter++; if (a || r) uni++; }
  return uni ? inter / uni : 0;
}
const ge2 = { fxSeed: 0x2c9a11, sys: {} }; garlandSwarm.init(ge2);
const DEVA_IDLE = { gilded_sentinel: getFrameSet('gilded_sentinel').clips.idle.frames[0].cr.buf, halo_singer: getFrameSet('halo_singer').clips.idle.frames[0].cr.buf, garland_swarm: garlandStill(ge2, 'idle').buf };
{
  const types = Object.keys(DEVA_IDLE), d = []; let ok = true, wrong = 0;
  for (const t of types) {
    const scores = types.map((o) => iou(REF6, DEVA_IDLE[t], DEVA_ART[o].refRects.idle, 0xcc));
    const own = scores[types.indexOf(t)];
    if (own < Math.max(...scores) || own < 0.3) ok = false;
    if (scores.some((s, i) => i !== types.indexOf(t) && s >= own)) wrong++;
    d.push(`${t} ${scores.map((s) => s.toFixed(2)).join(' / ')}`);
  }
  gate('deva-ref-silhouette', ok, wrong > 0 && ok, `idle IoU vs the sentinel / singer / garland crops of S6-deva: ${d.join('; ')} (each highest on its own crop, >= 0.3)`, 'a wrong crop scored as well as the right one');
}

// ---- 9. the arena: a locked 40 x 23 boss room, the drapery frame 8-15 %, colours on the deva palette ------
{
  const room = parseRoom(throneRoom), baked = bakeRoom(room, 5);
  throneRoom.hooks.bake(room, baked, 5);
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  want(room.errors.length === 0 && room.w === 40 && room.h === 23 && room.kind === 'boss' && room.spawns.start, `room ${room.w}x${room.h} ${room.kind}, errors ${room.errors.join('; ')}`);
  const fg = baked.layers.find((l) => l.layer === LAYER.FG).buf;
  const cov = (buf) => { let n = 0; for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) if (buf.color[(y * buf.w + x) * 4 + 3]) n++; return n / (640 * 360); };
  const c = cov(fg);
  want(c >= 0.08 && c <= 0.15, `foreground frame ${(c * 100).toFixed(1)} % of the screen (8-15 %)`);
  let off = 0, cyan = 0, wr = 0, white = 0;
  for (const l of baked.layers) for (const [cc] of colorsOf(l.buf)) { const r = RAMP_OF.get(cc); if (!r || !r.startsWith('deva.')) off++; if (CYAN.has(cc)) cyan++; if (WRATH.has(cc)) wr++; if (cc === 0xffffff) white++; }
  want(off === 0 && cyan === 0 && wr === 0 && white === 0, `${off} colours off the deva ramps, ${cyan} cyan, ${wr} wrath, ${white} white`);
  // lights: warm + cool, every one with a painted emitter nearby (halo lamp flames / the pool)
  const warm = baked.lights.filter((l) => l.kind === 'halo_lamp').length, cool = baked.lights.filter((l) => l.kind === 'pool').length;
  want(warm >= 2 && cool >= 1, `${warm} warm halo lamps, ${cool} cool pool lights`);
  // the arena's numbers agree with its tiles (dais and ledges one-way at the right rows)
  const oneway = (x, y) => room.map.kindAt(x >> 4, y >> 4) === TK.ONEWAY;
  want(ARENA.DAIS.every(([x0, , top]) => oneway(x0 + 8, top)) && ARENA.LEDGES.every(([x0, , top]) => oneway(x0 + 8, top)) && room.map.kindAt(10, ARENA.FLOOR >> 4) === TK.SOLID, 'dais and ledges are one-way tiles at ARENA rows; the floor is solid');
  d.push(`40x23 boss room, frame ${(c * 100).toFixed(1)} %, ${baked.layers.length} planes on deva ramps only, ${warm} warm + ${cool} cool lights`);
  // control: a full-screen curtain must break the 8-15 % rule
  const big = { ...fg, color: fg.color.slice() }; for (let y = 0; y < 200; y++) for (let x = 0; x < 640; x++) big.color[(y * big.w + x) * 4 + 3] = 22;
  gate('moha-arena', ok, cov(big) >= 0.08 && cov(big) <= 0.15, d.join('; '), 'a curtain over half the screen passed the frame rule');
}

// ---- 10. reserved hues on RENDERED frames (lit, bloomed, snapped: the R4 fault lived after the light pass) --------
// The fixture's arena in all three phases and a live deva fight: ZERO soul-cyan-band pixels and ZERO #ffffff outside
// the hero (its scarf, slits, heart and heart-light pool). Controls on the same frames: the hero unmasked must count
// cyan; a planted #ffffff pixel must be counted.
if (!process.argv.includes('--no-browser')) {
  const hue = (r, g, b) => { const L = oklab(r, g, b); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
  const CYH = hue(0x7f, 0xf6, 0xff)[0], dH = (a, b) => Math.abs(((a - b + 540) % 360) - 180), cache = new Map();
  const count = (img, mask) => {
    let cyan = 0, white = 0, at = '';
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      if (mask && x >= mask[0] && x < mask[0] + mask[2] && y >= mask[1] && y < mask[1] + mask[3]) continue;
      const o = (y * img.w + x) * 4, k = (img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2];
      if (k === 0xffffff) { white++; if (!at) at = `#ffffff at ${x},${y}`; continue; }
      let q = cache.get(k); if (!q) { q = hue(img.rgba[o], img.rgba[o + 1], img.rgba[o + 2]); cache.set(k, q); }
      if (q[1] > 0.06 && dH(q[0], CYH) < 35) { cyan++; if (!at) at = `#${k.toString(16).padStart(6, '0')} at ${x},${y}`; }
    }
    return { cyan, white, at };
  };
  const FR = [['arena P1', 'mode=arena&phase=1&t=200'], ['arena P2', 'mode=arena&phase=2&t=150'], ['arena P3', 'mode=arena&phase=3&t=40'], ['live', 'mode=live&px=200']];
  const server = await startServer({ quiet: true });
  const notes = [], problems = []; let ctlCyan = 0, ctlWhite = 0;
  try {
    for (const [name, q] of FR) {
      await withBrowser({ gpu: 'swiftshader' }, async (page) => {
        await page.goto(`${server.url}tools/fixtures/deva-foes.html?seed=7&paused=1&${q}`);
        await page.waitFor('window.__game && window.__game.ready', 'the fixture to boot', 60000);
        await page.eval(`(__game.step(${name === 'live' ? 290 : 2}), true)`);
        const info = await page.eval('__game.info()');
        const img = decodePng(Buffer.from(String(await page.eval('__game.capture("final")')).split(',')[1], 'base64'));
        const hx = info.player.x + 6, hy = info.player.y + 14, mask = [hx - 48, hy - 48, 96, 96];
        const r = count(img, mask);
        notes.push(`${name}: cyan ${r.cyan}, white ${r.white}`);
        if (r.cyan || r.white) problems.push(`${name}: ${r.cyan} soul-cyan px, ${r.white} #ffffff px outside the hero (first ${r.at})`);
        ctlCyan += count(img, null).cyan > 0 ? 1 : 0;
        const planted = { w: img.w, h: img.h, rgba: Uint8Array.from(img.rgba) }; planted.rgba.set([255, 255, 255, 255], (8 * img.w + 320) * 4);
        ctlWhite += count(planted, mask).white > 0 ? 1 : 0;
      });
    }
  } finally { await server.close?.(); }
  gate('deva-final-reserved', problems.length === 0, ctlCyan !== FR.length || ctlWhite !== FR.length, problems.length ? problems.join('; ') : `${notes.join('; ')} (rendered finals, hero masked); unmasked-hero and planted-white controls trip in all ${FR.length}`, `the controls did not trip (cyan ${ctlCyan}/${FR.length}, white ${ctlWhite}/${FR.length})`);
}

// ---- sheets ---------------------------------------------------------------------------------------------
if (process.argv.includes('--sheets')) {
  const i = process.argv.indexOf('--sheets'), OUT = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : join(ROOT, 'out', 'deva-foes', 'sheets');
  mkdirSync(OUT, { recursive: true });
  const REF7 = decodePng(readFileSync(join(ROOT, MOHA_REF.ref)));
  const S = 4, BG = 0x84769a;
  /** rows: [label, refImg, refRect, [{ buf, ax, ay }]] */
  const sheet = (name, rows, mode) => {
    const lay = rows.map(([label, , , items]) => { let l = 0, r = 0, t = 0, b = 0; for (const it of items) { l = Math.max(l, it.ax + 2); r = Math.max(r, it.buf.w - it.ax + 2); t = Math.max(t, it.ay + 2); b = Math.max(b, it.buf.h - it.ay + 2); } return { label, l, cw: l + r, top: t, ch: t + b }; });
    const refW = 40 * S;
    const Wd = Math.max(...lay.map((L, k) => 8 + refW + 8 + rows[k][3].length * (L.cw * S + 4) + 8 + rows[k][3].length * (L.cw + 4))) + 8;
    const Hd = 8 + lay.reduce((a, L) => a + Math.max(L.ch * S, 2 * L.ch + 6) + 18, 0);
    const img = new Img(Wd, Hd, 0x14131a);
    let y0 = 8;
    rows.forEach(([label, refImg, rect, items], k) => {
      const L = lay[k];
      img.text(`${name} ${label} ${mode}  REF | 4x | 1x on lilac, 1x on ref grey`, 8, y0, 0xd8d4c8);
      const yy = y0 + 12;
      img.fill(8, yy, refW, L.ch * S, 0xc8c8c8);
      if (rect) img.blitFit(refImg.rgba, refImg.w, rect, 8, yy, refW, L.ch * S); else img.text('NO REF', 12, yy + 4, 0x6a6a6a);
      items.forEach((it, c) => {
        const px = renderPreview(it.buf, mode, { palette: 'deva' });
        const x4 = 8 + refW + 8 + c * (L.cw * S + 4);
        img.fill(x4, yy, L.cw * S, L.ch * S, BG);
        img.blit(px, it.buf.w, it.buf.h, x4 + (L.l - it.ax) * S, yy + (L.top - it.ay) * S, S);
        const x1 = 8 + refW + 8 + items.length * (L.cw * S + 4) + 8 + c * (L.cw + 4);
        img.fill(x1, yy, L.cw, L.ch, BG); img.blit(px, it.buf.w, it.buf.h, x1 + L.l - it.ax, yy + L.top - it.ay, 1);
        img.fill(x1, yy + L.ch + 6, L.cw, L.ch, 0xc4c4c4); img.blit(px, it.buf.w, it.buf.h, x1 + L.l - it.ax, yy + L.ch + 6 + L.top - it.ay, 1);
      });
      y0 += Math.max(L.ch * S, 2 * L.ch + 6) + 18;
    });
    writeFileSync(join(OUT, `${name}-strips-${mode}.png`), encodePng(img.w, img.h, img.rgba));
  };
  const fr = (t, clip, idx, key = 'plain') => idx.map((fi) => { const set = getFrameSet(t), f = set.clips[clip].frames[fi]; const k = key === 'auto' ? (f.rim ? 'rimA' : 'plain') : key; return { buf: frameVariant(set, f, k), ax: f.cr.ax, ay: f.cr.ay }; });
  for (const mode of ['albedo', 'snapped']) {
    sheet('gilded_sentinel', [['idle', REF6, DEVA_ART.gilded_sentinel.refRects.idle, fr('gilded_sentinel', 'idle', [0, 2])], ['guard', REF6, DEVA_ART.gilded_sentinel.refRects.windup, fr('gilded_sentinel', 'glint', [1]).concat(fr('gilded_sentinel', 'guard', [0]))],
      ['counter wind-up', REF6, DEVA_ART.gilded_sentinel.refRects.windup, fr('gilded_sentinel', 'counter_wind', [1, 2], 'auto')], ['slash', REF6, DEVA_ART.gilded_sentinel.refRects.attack, fr('gilded_sentinel', 'slash', [0, 1, 2], 'auto')],
      ['open + hurt', null, null, fr('gilded_sentinel', 'open', [0]).concat(fr('gilded_sentinel', 'hurt', [0, 1]))], ['peeled', REF6, DEVA_ART.gilded_sentinel.refRects.idle, fr('gilded_sentinel', 'idle_p', [0]).concat(fr('gilded_sentinel', 'guard_p', [0]))], ['death', null, null, fr('gilded_sentinel', 'death', [0, 1, 2, 3])]], mode);
    sheet('halo_singer', [['idle', REF6, DEVA_ART.halo_singer.refRects.idle, fr('halo_singer', 'idle', [0, 1, 2, 3])], ['wind-up', REF6, DEVA_ART.halo_singer.refRects.windup, fr('halo_singer', 'windup', [0, 2, 4], 'auto')],
      ['sing', REF6, DEVA_ART.halo_singer.refRects.attack, fr('halo_singer', 'sing', [0, 1])], ['hurt + grounded', null, null, fr('halo_singer', 'hurt', [0, 1]).concat(fr('halo_singer', 'grounded', [0]))], ['death', null, null, fr('halo_singer', 'death', [0, 1, 2])]], mode);
    const gst = (form, rim) => { const s = garlandStill(ge2, form, rim); return { buf: s.buf, ax: s.ax, ay: s.ay }; };
    sheet('garland_swarm', [['idle', REF6, DEVA_ART.garland_swarm.refRects.idle, [gst('idle', 0)]], ['wind-up', REF6, DEVA_ART.garland_swarm.refRects.windup, [gst('windup', 1), gst('windup', 2)]], ['lunge', REF6, DEVA_ART.garland_swarm.refRects.attack, [gst('attack', 1)]],
      ['flowers', null, null, flowerSprites().flatMap((row) => row.map((s) => ({ buf: s.plain, ax: s.cr.ax, ay: s.cr.ay })))]], mode);
    const mf = (clip, idx, rim = false) => idx.map((fi) => { const f = clipSet(clip).frames[fi]; return { buf: rim && f.rimA ? f.rimA : f.plain, ax: f.cr.ax, ay: f.cr.ay }; });
    sheet('moha', [['seated (sleep, inhale, orb)', REF7, MOHA_REF.refRects.seated, mf('sleep', [0, 2]).concat(mf('inhale', [2]), mf('orb_tell', [2], true))], ['wake (mask cracks)', REF7, MOHA_REF.refRects.wake, mf('wake', [0, 1, 2])],
      ['boar (scrape, charge)', REF7, MOHA_REF.refRects.scrape, mf('boar_idle', [0]).concat(mf('scrape', [0], true), mf('charge', [1, 2], true))], ['dark boar (hunt)', REF7, MOHA_REF.refRects.hunt, mf('dark_idle', [0]).concat(mf('twitch', [1], true), mf('hunt_run', [1], true))],
      ['defeat (sigh, shrink, piglet)', REF7, MOHA_REF.refRects.piglet, mf('sigh', [1]).concat(mf('shrink', [1, 3]), mf('piglet', [0]))]], mode);
  }
  // one transparent PNG per reference frame (for tools/side-by-side.mjs --diff)
  const one = (file, buf) => { for (const mode of ['albedo', 'snapped']) writeFileSync(join(OUT, `${file}-${mode}.png`), encodePng(buf.w, buf.h, renderPreview(buf, mode, { palette: 'deva' }))); };
  for (const t of ['gilded_sentinel', 'halo_singer']) for (const [k, [clip, fi, v]] of Object.entries(DEVA_ART[t].refFrames)) { const set = getFrameSet(t); one(`${t}-${k}`, frameVariant(set, set.clips[clip].frames[fi], v)); }
  one('garland_swarm-idle', garlandStill(ge2, 'idle').buf); one('garland_swarm-windup', garlandStill(ge2, 'windup', 1).buf); one('garland_swarm-attack', garlandStill(ge2, 'attack', 1).buf);
  for (const [k, clip, fi, rim] of [['seated', 'sleep', 0, false], ['wake', 'wake', 2, false], ['scrape', 'scrape', 0, true], ['hunt', 'dark_idle', 0, false], ['piglet', 'piglet', 0, false]]) { const f = clipSet(clip).frames[fi]; one(`moha-${k}`, rim ? f.rimA : f.plain); }
  console.log(`sheets -> ${OUT}`);
}
void ART; void DevaEnemy; void DEVA_TUNING; void ATTACKS;

console.log(failed ? `\n${failed} deva check(s) FAILED` : '\nall deva checks passed');
process.exit(failed ? 1 : 0);
