// NARAKA FOES checks (R5, owner: NARAKA enemy + boss builder): the three realm II enemies and the Divided Coil.
// No browser. Each check that stands for something seen or measured carries a negative control that MUST fail;
// if a control passes, the check itself is broken and this file fails.
//
//   node tools/checks/naraka_foes.mjs                  the gate (run by tools/check.mjs)
//   node tools/checks/naraka_foes.mjs --sheets [dir]   also write strip sheets (4x and 1x beside the S6 / S7 crops)
//                                                      and one PNG per reference frame for tools/side-by-side.mjs
//                                                      (default dir: out/naraka_foes)
//
// Telegraphs are measured from OUTSIDE: the first 'telegraph' event of an attack -> the first tick one of its
// hit boxes exists in the hit system (its own box, or a hazard / box its owner made). Never from the config.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNarakaEnemySystem } from '../../src/game/enemies/naraka/system.js';
import { NARAKA_DATA, NARAKA_VERB, NARAKA_TUNING, NARAKA_TYPES } from '../../src/game/enemies/naraka/data.js';
import { NARAKA_ART } from '../../src/game/enemies/naraka/art/index.js';
import { getFrameSet, frameVariant } from '../../src/game/enemies/art/frames.js';
import { TELEGRAPH_MIN_TICKS, telegraphTicks, STATES } from '../../src/game/enemies/data.js';
import { COIL_DATA, COIL_VERB, COIL_TUNING, ARENA, MOVE_SRC, lockAttack } from '../../src/game/bosses/divided_coil/data.js';
import { MOVE_IDS } from '../../src/game/bosses/divided_coil/coil.js';
import { headBuf, discBuf, snakeBuf, PITCHES, COIL_REF, radiusIndex } from '../../src/game/bosses/divided_coil/art.js';
import { COIL_CHAMBER } from '../../src/game/bosses/divided_coil/arena.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { createEvents } from '../../src/engine/core/events.js';
import { createHitSystem, TEAM } from '../../src/engine/phys/hitbox.js';
import { RAMPS, paletteFor } from '../../src/engine/art/palette.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import { renderPreview } from '../../src/engine/art/preview.js';
import { decodePng, encodePng } from '../png.mjs';
import { Img } from '../image.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const gate = (name, ok, control, detail, why = '') => {
  if (control) fail(name, `NEGATIVE CONTROL PASSED (the check cannot fail): ${why}`);
  else if (!ok) fail(name, detail);
  else pass(name, detail);
};

// ---- world helpers ---------------------------------------------------------------------------------------------
const FLOOR_Y = 304;
function arena(w = 40) {
  const map = new Tilemap(w, 23);
  for (let x = 0; x < w; x++) for (let y = 19; y < 23; y++) map.set(x, y, TK.SOLID, 1);
  for (let y = 0; y < 19; y++) { map.set(0, y, TK.SOLID, 1); map.set(w - 1, y, TK.SOLID, 1); }
  return map;
}
function mkPlayer(x) { return { id: 1, x, y: FLOOR_Y - 28, w: 12, h: 28, vx: 0, vy: 0, hp: 100000, iframes: 0, ire: 0, state: 'idle' }; }
function mkWorld(o = {}) {
  const events = createEvents();
  const log = [];
  const W = { tick: 0 };
  for (const n of ['telegraph', 'hit', 'kill', 'player:hurt', 'boss:phase']) events.on(n, (a, b, c, d) => log.push({ t: W.tick, n, a, b, c, d }));
  events.on('x:boss', (a, b, c, d) => log.push({ t: W.tick, n: 'x:boss', a, b, c, d }));
  for (const n of ['sfx', 'hitstop', 'shake', 'pickup', 'projectile:spawn']) events.on(n, () => {});
  const map = o.map ?? arena(o.w ?? 40);
  const sys = createNarakaEnemySystem({ events, seed: o.seed ?? 7, enforceCaps: o.enforceCaps, grace: o.grace ?? 0 });
  sys.reset(map, { seed: o.seed ?? 7, tick: 0 });
  Object.assign(W, { sys, map, events, log, player: o.player === null ? null : (o.player ?? mkPlayer(o.playerX ?? 300)), lights: o.lights ?? null,
    step(n = 1, each) { for (let i = 0; i < n; i++) { W.tick++; if (W.player && W.player.iframes > 0) W.player.iframes--; sys.update(1 / 60, W.tick, { map, player: W.player, lights: W.lights }); if (each && each(W) === false) return false; } return true; } });
  return W;
}
/** boxes of this tick that belong to an owner id (its own boxes, or hazards / replays it owns) */
function ownedBoxes(W, id, skip = null) {
  const out = [];
  for (const b of W.sys.hits.debugBoxes().hit) { if (skip && skip.has(b.owner)) continue; if (b.owner === id) { out.push(b); continue; } const h = W.sys.byId.get(b.owner); if (h && h.ownerId === id) out.push(b); }
  return out;
}

// ---- 1. numbers mirror DESIGN_LOCK -----------------------------------------------------------------------------
{
  const diff = (data) => {
    const bad = [];
    for (const [id, d] of Object.entries(data)) {
      const j = LOCK.enemies[id];
      if (!j) { bad.push(`${id}: not in DESIGN_LOCK`); continue; }
      for (const [k, v] of Object.entries(d)) if (JSON.stringify(j[k]) !== JSON.stringify(v)) bad.push(`${id}.${k}: ${JSON.stringify(v)} vs ${JSON.stringify(j[k])}`);
      for (const k of ['size_px', 'hp', 'damage', 'speed', 'poise', 'telegraph_ms', 'charge_speed', 'half']) if (k in j && !(k in d)) bad.push(`${id}.${k} missing`);
    }
    for (const id of Object.keys(LOCK.enemies)) if (LOCK.enemies[id].realm === 'naraka' && !data[id]) bad.push(`${id} missing`);
    return bad;
  };
  const real = diff(NARAKA_DATA), mutated = diff({ ...NARAKA_DATA, linewright: { ...NARAKA_DATA.linewright, telegraph_ms: 700 } });
  gate('naraka-data-matches-lock', real.length === 0, mutated.length === 0, real.length ? real.join('; ') : '3 naraka enemies x every number equal DESIGN_LOCK.json; a copy with telegraph_ms 700 is caught', 'a mutated copy matched');
}
{
  const E = LOCK.enemies, V = NARAKA_VERB;
  const rows = (v) => [
    ['ox_skull_warden', 'weakness', new RegExp(`stuns it ${v.ox_skull_warden.stun_f} f and it takes x${v.ox_skull_warden.stun_mult}`)],
    ['linewright', 'ai', new RegExp(`keeps ${v.linewright.keep_px} px away; lays ${v.linewright.lines_min}-${v.linewright.lines_max} lines`)],
    ['linewright', 'telegraph', new RegExp(`drawn over ${v.linewright.draw_f} f; it turns wrath for its last ${v.linewright.wrath_f} f`)],
    ['lotus_penitent', 'verb', new RegExp(`ring of ${v.lotus_penitent.petals} ice petals`)],
    ['lotus_penitent', 'ai', new RegExp(`blooms at ${v.lotus_penitent.bloom_tiles} tiles`)],
    ['lotus_penitent', 'weakness', new RegExp(`x${v.lotus_penitent.thaw_mult} damage taken`)],
  ];
  const miss = (v) => rows(v).filter(([id, f, re]) => !re.test(E[id][f])).map(([id, f]) => `${id}.${f}`);
  const real = miss(V), ctl = miss({ ...V, lotus_penitent: { ...V.lotus_penitent, petals: 12 } });
  const C = LOCK.bosses.divided_coil, cv = (v) => [
    [C.phases[0].attacks[0].tell, new RegExp(`burning ground ${v.burn_ground_s} s`)], [C.phases[1].attacks[0].tell, new RegExp(`last ${v.grudge_window_s} s`)],
    [C.phases[1].rule, new RegExp(`close in ${v.walls_close_tiles} tiles`)], [C.phases[1].rule, new RegExp(`Ire is ${v.ire_reattach}\\+`)],
    [C.phases[2].attacks[0].tell, new RegExp(`${v.dash_window_f} f dash window`)], [C.phases[2].attacks[1].effect, new RegExp(`${v.shed_delay_ms} ms later`)],
  ].filter(([s, re]) => !re.test(s)).length;
  const cReal = cv(COIL_VERB), cCtl = cv({ ...COIL_VERB, walls_close_tiles: 3 });
  gate('naraka-verbs-match-lock', real.length === 0 && cReal === 0 && bossLockDiff(COIL_DATA).length === 0, ctl.length === 0 || cCtl === 0 || bossLockDiff({ ...COIL_DATA, hp: 2900 }).length === 0,
    real.length || cReal ? `missing: ${real.join(', ')} coil ${cReal}; ${bossLockDiff(COIL_DATA).join('; ')}` : `6 enemy prose numbers + 6 coil prose numbers found in the lock; COIL_DATA equals bosses.divided_coil (hp, phases, attacks, drops); a copy with 12 petals / 3 tiles / hp 2900 is caught`,
    'a mutated verb or boss copy matched');
}
function bossLockDiff(d) {
  const j = LOCK.bosses.divided_coil, bad = [];
  for (const k of ['realm', 'day', 'arena', 'arena_tiles', 'camera', 'hp', 'phase_transition_f', 'drops']) if (JSON.stringify(j[k]) !== JSON.stringify(d[k])) bad.push(k);
  for (const k of ['head', 'body_length', 'segment']) if (JSON.stringify(j.size_px[k]) !== JSON.stringify(d.size_px[k])) bad.push('size_px.' + k);
  j.phases.forEach((p, i) => {
    if (JSON.stringify(p.hp_pct) !== JSON.stringify(d.phases[i]?.hp_pct)) bad.push(`phase ${i} hp_pct`);
    p.attacks.forEach((a, k) => { const m = d.phases[i]?.attacks[k]; for (const f of ['name', 'telegraph_ms', 'damage', 'count']) if (a[f] !== m?.[f]) bad.push(`phase ${i} ${a.name}.${f}`); });
  });
  return bad;
}

// ---- 2. AI cycles in simulation, telegraphs measured from outside ----------------------------------------------
const SPAWN = { ox_skull_warden: [470, FLOOR_Y], linewright: [470, FLOOR_Y], lotus_penitent: [340, FLOOR_Y] };
function measureCycle(type, o = {}) {
  const W = mkWorld({ seed: o.seed ?? 7, playerX: o.playerX ?? 300, lights: o.lights });
  if (o.unsafe) { W.sys.unsafeTelegraph = true; W.sys.telegraphOverride = { [type]: 0 }; }
  const e = W.sys.spawn(type, SPAWN[type][0], SPAWN[type][1], { facing: -1 });
  const states = [e.state], clips = new Set();
  let tAt = -1, aAt = -1, rimOk = true, rimSeen = false, back = false;
  W.step(o.ticks ?? 900, () => {
    if (states[states.length - 1] !== e.state) states.push(e.state);
    clips.add(e.anim.name);
    if (tAt < 0) { const t = W.log.find((l) => l.n === 'telegraph' && l.a === e.id); if (t) tAt = t.t; }
    if (tAt >= 0 && aAt < 0 && ownedBoxes(W, e.id).length) aAt = W.tick;
    if (e.rim) { rimSeen = true; if (e.state !== 'windup' && e.state !== 'attack') rimOk = false; }
    if (e.state === 'windup' && !e.rim && !(type === 'lotus_penitent' && e.sub === 'bloom' && e.thawed)) rimOk = false;
    if (aAt > 0 && e.state === 'approach') { back = true; return o.full ? true : false; }
    return true;
  });
  return { W, e, states, clips, tAt, aAt, measured: aAt - tAt, rimOk, rimSeen, back };
}
const inOrder = (seq, want) => { let i = 0; for (const s of seq) if (s === want[i]) i++; return i === want.length; };
{
  const d = [], bad = [];
  for (const type of NARAKA_TYPES) {
    const r = measureCycle(type), min = Math.max(TELEGRAPH_MIN_TICKS, telegraphTicks(NARAKA_DATA[type].telegraph_ms));
    const cycle = inOrder(r.states, ['idle', 'notice', 'approach', 'windup', 'attack']) && r.back;
    if (!cycle) bad.push(`${type} states ${r.states.join('>')}`);
    if (!(r.measured >= min)) bad.push(`${type} telegraph ${r.measured} < ${min}`);
    if (!r.rimOk || !r.rimSeen) bad.push(`${type} rim ok ${r.rimOk} seen ${r.rimSeen}`);
    const missing = ['idle', 'windup'].filter((c) => !r.clips.has(c) && !r.clips.has(c + '_cut'));
    if (missing.length) bad.push(`${type} clips missing ${missing}`);
    d.push(`${type}: ${r.states.slice(0, 8).join('>')}, telegraph ${r.measured} ticks (min ${min})`);
  }
  const ctl = measureCycle('ox_skull_warden', { unsafe: true });
  gate('naraka-ai-cycles-and-telegraphs', bad.length === 0, ctl.measured >= TELEGRAPH_MIN_TICKS, bad.length ? bad.join('; ') : d.join('; '),
    `a zero-ms telegraph measured ${ctl.measured} ticks (>= ${TELEGRAPH_MIN_TICKS})`);
}

// ---- 3. each verb and weakness -----------------------------------------------------------------------------------
{
  const d = [], bad = [];
  // OX: the charge cannot turn; a wall stuns it 120 f and it takes x1.5 while stunned
  {
    const W = mkWorld({ playerX: 60 }); const e = W.sys.spawn('ox_skull_warden', 300, FLOOR_Y, { facing: -1 });
    let dirs = new Set(), stunAt = -1;
    W.step(600, () => { if (e.state === 'attack') { dirs.add(e.chargeDir); if (W.tick % 3 === 0) W.player.x = 500; } if (e.sub === 'stun' && stunAt < 0) stunAt = W.tick; return stunAt < 0; });
    const hit = { x: e.cx, y: e.cy, damage: 10, hitstop: 0, flags: 0, knockX: 0, attackerId: 1, blocked: false };
    W.step(5); e.onHit(hit);
    let stunLen = 0; W.step(200, () => { if (e.sub === 'stun') stunLen++; return true; });
    if (dirs.size !== 1) bad.push(`ox turned mid-charge (${[...dirs]})`);
    if (stunAt < 0 || hit.damage !== 15 || stunLen + 6 < NARAKA_VERB.ox_skull_warden.stun_f - 2) bad.push(`ox stun at ${stunAt}, damage ${hit.damage} (want 15), stun ${stunLen + 6} ticks`);
    d.push(`ox: one charge direction, wall stun ${stunLen + 6} ticks, a 10 hit lands as ${hit.damage}`);
  }
  // LINEWRIGHT: 1-3 lines, each drawn 45 f and wrath for its last 10 f; a hit from behind cuts the reel: no more lines, it flails
  {
    const W = mkWorld({ playerX: 340 }); const e = W.sys.spawn('linewright', 470, FLOOR_Y, { facing: -1 });
    const counts = []; let n0 = 0, inkSeen = false, wrathSeen = false, cutAtAge = -1;
    W.step(700, () => {
      const hz = W.sys.narakaHazards;
      for (const l of hz.lines) if (l.alive && l.ownerId === e.id) { if (l.age === 25) inkSeen = true; if (l.age === 40) wrathSeen = true; if (cutAtAge < 0 && ownedBoxes(W, e.id).length) cutAtAge = l.age; }
      if (e.state === 'attack' && e.st === 1) { counts.push(e.volley); }
      return true;
    });
    // reel cut from behind
    const W2 = mkWorld({ playerX: 340 }); const e2 = W2.sys.spawn('linewright', 470, FLOOR_Y, { facing: -1 }); W2.step(10);
    W2.player.x = e2.cx + 20; const behind = { x: e2.cx + 8, y: e2.cy, damage: 5, hitstop: 0, flags: 0, knockX: 0, attackerId: 1 }; e2.onHit(behind);
    let laid = 0, flail = 0; W2.player.x = e2.cx - 26;
    W2.step(500, () => { for (const l of W2.sys.narakaHazards.lines) if (l.alive && l.ownerId === e2.id && l.age === 1) laid++; if (e2.sub === 'flail' && e2.st === 1) flail++; return true; });
    n0 = counts.length;
    if (!n0 || counts.some((c) => c < NARAKA_VERB.linewright.lines_min || c > NARAKA_VERB.linewright.lines_max)) bad.push(`linewright volleys ${counts}`);
    if (!inkSeen || !wrathSeen || cutAtAge !== NARAKA_VERB.linewright.draw_f) bad.push(`line ink ${inkSeen} wrath ${wrathSeen} cut at age ${cutAtAge}`);
    if (e2.reel || laid > 0 || flail < 1 || !e2.anim.name.endsWith('_cut')) bad.push(`reel cut: reel ${e2.reel}, ${laid} lines after, ${flail} flails, clip ${e2.anim.name}`);
    d.push(`linewright: volleys ${counts.join(',')}, cut at line age ${cutAtAge}; reel cut from behind -> ${laid} lines, ${flail} flails, clip ${e2.anim.name}`);
  }
  // LOTUS: 8 petals at 3 tiles; the last bloom on death; in warm light x2 and no bloom
  let ctlBlooms = 0;
  {
    const W = mkWorld({ playerX: 300 }); const e = W.sys.spawn('lotus_penitent', 360, FLOOR_Y, { facing: -1 });
    let maxPet = 0; W.step(400, () => { let n = 0; for (const p of W.sys.narakaHazards.petals) if (p.alive && p.ownerId === e.id) n++; maxPet = Math.max(maxPet, n); return true; });
    const k = { x: e.cx, y: e.cy, damage: 999, hitstop: 0, flags: 0, knockX: 0, attackerId: 1 }; e.onHit(k);
    let last = 0; W.step(80, () => { for (const p of W.sys.narakaHazards.petals) if (p.alive && p.ownerId === e.id && p.age === 1) last++; return true; });
    const warm = [{ x: 360, y: 290, radius: 120, color: 0xff9a2a, intensity: 1 }];
    const Wt = mkWorld({ playerX: 300, lights: warm }); const t = Wt.sys.spawn('lotus_penitent', 360, FLOOR_Y, { facing: -1 });
    let blooms = 0; Wt.step(400, () => { for (const p of Wt.sys.narakaHazards.petals) if (p.alive && p.age === 1) blooms++; return true; });
    const h2 = { x: t.cx, y: t.cy, damage: 10, hitstop: 0, flags: 0, knockX: 0, attackerId: 1 }; t.onHit(h2);
    if (maxPet !== NARAKA_VERB.lotus_penitent.petals || last !== NARAKA_VERB.lotus_penitent.petals) bad.push(`lotus petals ${maxPet}, last bloom ${last}`);
    if (blooms !== 0 || h2.damage !== 20 || !t.thawed) bad.push(`thawed: ${blooms} petals, damage ${h2.damage}, thawed ${t.thawed}`);
    ctlBlooms = blooms + (h2.damage === 20 ? 0 : 1);
    d.push(`lotus: ${maxPet} petals at 3 tiles, ${last} on death; in warm light ${blooms} petals and a 10 hit lands as ${h2.damage}`);
  }
  // control: the same warm-light probe without the light must bloom (the probe can see a bloom)
  const Wc = mkWorld({ playerX: 300 }); Wc.sys.spawn('lotus_penitent', 360, FLOOR_Y, { facing: -1 }); let cb = 0; Wc.step(400, () => { for (const p of Wc.sys.narakaHazards.petals) if (p.alive && p.age === 1) cb++; return true; });
  gate('naraka-verbs-and-weaknesses', bad.length === 0, cb === 0 || ctlBlooms !== 0, bad.length ? bad.join('; ') : d.join('; '), 'the probe saw no bloom with no warm light either');
}

// ---- 4. the Divided Coil: phases at the right HP, walls, the defeat ---------------------------------------------------
function mkBoss(o = {}) {
  const W = mkWorld({ seed: o.seed ?? 11, playerX: o.playerX ?? 200 });
  const b = W.sys.spawn('divided_coil', 320, FLOOR_Y);
  if (o.unsafe) { b.unsafeTelegraph = true; b.telegraphOverride = o.unsafe; }
  return { W, b };
}
const hitOf = (b, dmg) => ({ x: b.cx, y: b.cy, damage: dmg, hitstop: 0, flags: 0, knockX: 0, attackerId: 1, blocked: false });
function probePhases(maxHp) {
  const { W, b } = mkBoss(); if (maxHp) b.maxHp = maxHp;
  W.step(COIL_TUNING.intro_f + 5);
  const out = {};
  b.onHit(hitOf(b, b.hp - 1849)); W.step(2); out.p1At1849 = b.phase === 0 && b.state !== 'phase';
  b.onHit(hitOf(b, 1)); W.step(1); out.p2At1848 = b.phase === 1 && b.state === 'phase';
  out.wallsClosed = W.map.kindAt(1, 10) === TK.SOLID && W.map.kindAt(2, 10) === TK.SOLID && W.map.kindAt(37, 10) === TK.SOLID && W.map.kindAt(3, 10) !== TK.SOLID;
  W.step(COIL_DATA.phase_transition_f + 2); out.backAfter = b.state !== 'phase';
  b.onHit(hitOf(b, b.hp - 925)); W.step(2); out.p2At925 = b.phase === 1;
  b.onHit(hitOf(b, 1)); W.step(1); out.p3At924 = b.phase === 2 && b.state === 'phase';
  const ev = W.log.filter((l) => l.n === 'boss:phase').map((l) => l.b);
  out.events = ev.join(',');
  W.step(COIL_DATA.phase_transition_f + 2);
  b.onHit(hitOf(b, b.hp)); let defeatAt = -1, deadAt = -1;
  W.step(COIL_TUNING.uncoil_f + COIL_TUNING.pale_f + COIL_TUNING.snake_f + 20, () => { if (defeatAt < 0 && W.log.some((l) => l.n === 'x:boss' && l.a === 'defeat')) defeatAt = W.tick; if (deadAt < 0 && W.sys.alive() === 0) deadAt = W.tick; return true; });
  out.wallsOpen = W.map.kindAt(1, 10) !== TK.SOLID;
  out.defeat = defeatAt > 0 && deadAt > 0 && W.sys.bosses.length === 0;
  out.kill = W.log.some((l) => l.n === 'kill' && l.a === b.id);
  return out;
}
{
  const r = probePhases();
  const ok = r.p1At1849 && r.p2At1848 && r.wallsClosed && r.backAfter && r.p2At925 && r.p3At924 && r.events === '2,3' && r.wallsOpen && r.defeat && r.kill;
  const c = probePhases(3000);           // control: a boss whose 66 % is somewhere else must trip the 1849 / 1848 probe
  gate('coil-phases-at-hp', ok, c.p1At1849 && c.p2At1848, ok ? `phase 2 at 1848 HP (66 %) not 1849, walls closed 2 tiles; phase 3 at 924 (33 %) not 925; events ${r.events}; defeat: walls reopen, kill + defeat events, gone` : JSON.stringify(r),
    'a boss with max HP 3000 changed phase at the same HP');
}

// ---- 5. every Coil move: telegraph >= its lock ms (and 0.35 s), rim on through the tell ------------------------------
function measureMove(id, o = {}) {
  const { W, b } = mkBoss({ unsafe: o.unsafe, playerX: o.playerX ?? 200 });
  W.step(COIL_TUNING.intro_f + 2);
  // put it in the phase that owns the move (thresholds by HP), wait out the change
  const ph = MOVE_SRC[id][0];
  if (ph >= 1) { b.onHit(hitOf(b, b.hp - Math.floor(b.maxHp * 0.66))); W.step(COIL_DATA.phase_transition_f + 4); }
  if (ph >= 2) { b.onHit(hitOf(b, b.hp - Math.floor(b.maxHp * 0.33))); W.step(COIL_DATA.phase_transition_f + 4); }
  // wait for it to be between moves, then force the move
  W.step(400, () => b.state !== 'swim');
  W.step(400, () => b.state === 'move');
  b.forceNext = id; b.gapT = 1;
  // hazards an earlier move left (burning ground, a slick) are not this move's
  const pre = new Set(); for (const pool of [W.sys.narakaHazards.lines, W.sys.narakaHazards.petals, W.sys.narakaHazards.zones]) for (const h of pool) if (h.alive) pre.add(h.id);
  let tAt = -1, aAt = -1, rimTell = true, rimOff = true, seen = '';
  const n0 = W.log.length;
  W.step(600, () => {
    if (tAt < 0) { const t = W.log.slice(n0).find((l) => l.n === 'telegraph' && l.a === b.id); if (t) { tAt = t.t; seen = b.inst.id; } }
    if (tAt >= 0 && b.state === 'move' && b.inst.t <= b.inst.tg && b.inst.t > 0 && !b.rim && id !== 'shed') rimTell = false;
    if (b.rim && b.state !== 'move') rimOff = false;
    if (tAt >= 0 && aAt < 0 && ownedBoxes(W, b.id, pre).length) aAt = W.tick;
    return !(tAt >= 0 && (aAt >= 0 || b.state !== 'move') && W.tick > tAt + 3);
  });
  return { measured: aAt - tAt, aAt, tAt, seen, rimTell, rimOff };
}
{
  const d = [], bad = [];
  for (const id of MOVE_IDS) {
    const r = measureMove(id), ms = lockAttack(id).telegraph_ms, min = Math.max(TELEGRAPH_MIN_TICKS, Math.ceil((ms * 60) / 1000 - 1e-9));
    const dmg = lockAttack(id).damage > 0;
    if (r.seen !== id) bad.push(`${id}: started ${r.seen || 'nothing'}`);
    else if (dmg && !(r.measured >= min)) bad.push(`${id}: ${r.measured} < ${min}`);
    else if (!dmg && r.aAt >= 0) bad.push(`${id}: damage 0 in the lock but a box appeared`);
    if (!r.rimTell || !r.rimOff) bad.push(`${id}: rim through the tell ${r.rimTell}, off outside moves ${r.rimOff}`);
    d.push(`${id} ${dmg ? r.measured : '-'}/${min}`);
  }
  const c = measureMove('breach', { unsafe: { breach: 0 } });
  gate('coil-telegraphs', bad.length === 0, c.measured >= TELEGRAPH_MIN_TICKS, bad.length ? bad.join('; ') : `tell ticks measured/minimum: ${d.join(', ')}; the wrath rim is on through every tell and off between moves`,
    `a zero-ms Breach Strike measured ${c.measured} ticks`);
}

// ---- 5b. the kit's path: a SHARED hit system in play.js order; the pole can reach the head; the ring's hole -------------
// play.js: enemies.update -> enemies.submit(kit.hits) -> kit.resolve -> enemies.afterResolve(kit.hits). Here the hero's pole is
// a PLAYER-team box: 44 px forward of the body centre (LOCKED reach), from 24 px over the head down to the feet.
function kitWorld(seed = 11) {
  const events = createEvents(); for (const n of ['sfx', 'hitstop', 'shake', 'pickup', 'telegraph', 'kill', 'boss:phase', 'player:hurt', 'hit']) events.on(n, () => {}); events.on('x:boss', () => {});
  const hits = createHitSystem({ events });
  const sys = createNarakaEnemySystem({ events, hits, seed, grace: 0 });
  const map = arena(); sys.reset(map, { seed, tick: 0 });
  const p = { id: 1, x: 200, y: FLOOR_Y - 28, w: 12, h: 28, hp: 1e6, iframes: 0, ire: 0, facing: 1, vx: 0, vy: 0 };
  let hurt = 0, swingId = 9000, swing = 0;
  const hurtIds = [];
  hits.onHit = (h) => { if (h.target === p) { hurt++; hurtIds.push(h.attackId); p.iframes = Math.max(p.iframes, 2); } };
  const K = { sys, hits, map, p, tick: 0, hurtIds, get hurt() { return hurt; },
    swingAt(cond) { swing = cond; },
    step(n, each) {
      for (let i = 0; i < n; i++) {
        K.tick++; if (p.iframes > 0) p.iframes--;
        if (each && each(K) === false) return;
        sys.update(1 / 60, K.tick, { map, player: p });
        hits.beginTick();
        hits.hurtbox(p.id, TEAM.PLAYER, p.x, p.y, p.w, p.h, p);
        if (swing && K.tick % 20 === 0) { hits.endAttack(swingId); swingId++; }
        if (swing && K.tick % 20 < 4) { const cx = p.x + p.w / 2; hits.hitbox(swingId, p.id, TEAM.PLAYER, p.facing > 0 ? cx : cx - 44, p.y - 24, 44, p.h + 24, 10, 0, 0, 3, 0, TEAM.ENEMY); }
        sys.submit(hits); hits.resolve(); sys.afterResolve(hits);
      }
    } };
  return K;
}
/** force a move and let the hero chase the head with the pole; jump = stand 68 px up (the jump apex) while it is out */
function reach(id, o = {}) {
  const K = kitWorld(o.seed ?? 11), b = K.sys.spawn('divided_coil', 320, FLOOR_Y);
  K.step(COIL_TUNING.intro_f + 2);
  if (o.phase) b.debugPhase(o.phase, K.sys.world);
  K.step(400, () => b.state === 'swim' ? false : true);
  b.forceNext = id; b.gapT = 1;
  const hp0 = b.hp; let out = 0;
  K.swingAt(true);
  K.step(o.ticks ?? 200, (k) => {
    const p = k.p;
    if (b.exposed) {
      out++;
      const hx = b.form === 1 ? b.ringHX : b.cx + b.facing * 14;
      p.x = Math.max(20, Math.min(600, hx - (hx > p.x ? 30 : -18))); p.facing = hx > p.x + 6 ? 1 : -1;
      p.y = (o.jump ? FLOOR_Y - 68 : FLOOR_Y) - 28;
    } else p.y = FLOOR_Y - 28;
    return true;
  });
  return { dmg: hp0 - b.hp, out, b };
}
{
  const bad = [], d = [];
  for (const [id, jump] of [['breach', false], ['spit', true], ['bite', true]]) {
    const r = reach(id, { jump, phase: id === 'spit' ? 2 : id === 'bite' ? 3 : 0, ticks: id === 'bite' ? 260 : 160 });
    if (!(r.dmg > 0)) bad.push(`${id}: ${r.dmg} damage through the kit path (head out ${r.out} ticks)`);
    d.push(`${id} ${jump ? 'from a jump' : 'from the floor'}: ${r.dmg} dmg (${r.out} ticks out)`);
  }
  // the ring: a standing hero is hit; a hero that dashes (72 px / 10 f, i-frames f1-8: player tuning) at the hole's height
  // into the rolling ring passes through its centre untouched; the same dash with no i-frames is hit (the band is real)
  const ring = (mode) => {
    const K = kitWorld(13), b = K.sys.spawn('divided_coil', 320, FLOOR_Y); K.step(COIL_TUNING.intro_f + 2); b.debugPhase(3, K.sys.world);
    b.skin = null;                                                       // the boss's own ring only (no shed skin replaying it)
    K.step(400, () => b.state === 'swim' ? false : true); b.forceNext = 'bite'; b.gapT = 1;
    const feetUp = mode === 'stand' ? 0 : COIL_TUNING.ring_r - 14, R = COIL_TUNING.ring_r;
    K.p.x = 314; K.p.y = FLOOR_Y - feetUp - 28; let dashT = -1, ringId = -1;
    K.step(360, () => {
      K.p.y = FLOOR_Y - feetUp - 28;
      if (ringId < 0 && b.state === 'move' && b.inst.id === 'bite') ringId = b.inst.attackId;       // the first ring only
      if (mode === 'stand' || b.state !== 'move' || b.inst.attackId !== ringId || b.inst.t < b.inst.tg) return true;
      const dir = b.inst.p.dir, lead = b.inst.ringX + dir * R, gap = (K.p.x + 6 - lead) * dir - 6;   // hero front to the band's outer edge
      if (dashT < 0 && gap <= 4 && gap > -8) dashT = 0;
      if (dashT >= 0 && dashT < 10) { dashT++; K.p.x -= dir * 7.2; if (mode === 'dash' && dashT >= 1 && dashT <= 8) K.p.iframes = Math.max(K.p.iframes, 1 + 1); }
      return true;
    });
    return K.hurtIds.filter((id) => id === ringId).length;
  };
  const stand = ring('stand'), dash = ring('dash'), bare = ring('bare');
  if (!(stand >= 1) || dash !== 0 || !(bare >= 1)) bad.push(`ring: standing hit ${stand}x, dash with i-frames ${dash}x, the same dash without them ${bare}x`);
  d.push(`ring: standing hero hit ${stand}x, a dash through its centre 0x (without i-frames ${bare}x)`);
  // control: a head held at the breach line (y 176) cannot be reached from the floor
  const K = kitWorld(17), b = K.sys.spawn('divided_coil', 320, FLOOR_Y); K.step(COIL_TUNING.intro_f + 2);
  const hp0 = b.hp; K.swingAt(true);
  K.step(120, (k) => { b.state = 'stagger'; b.st = 30; b.moveHead(300, ARENA.BREACH_Y); k.p.x = 280; k.p.y = FLOOR_Y - 28; k.p.facing = 1; return true; });
  gate('coil-reach-kit-path', bad.length === 0, b.hp < hp0, bad.length ? bad.join('; ') : `shared hit system in play.js order: ${d.join('; ')}`, `a head held at y ${ARENA.BREACH_Y} took ${hp0 - b.hp} from the floor`);
}

// ---- 6. the picker: scripted opening per phase, never a third repeat, the ring every 4th in phase 3 ----------------
const triple = (log) => { for (let i = 2; i < log.length; i++) if (log[i] === log[i - 1] && log[i] === log[i - 2]) return i; return -1; };
function fightLog(seed) {
  const { W, b } = mkBoss({ seed });
  const per = [[], [], []];
  let last = 0;
  W.step(24000, () => {
    // hit the head whenever it is out (a steady hero), and walk under it
    if ((b.exposed || b.tailOn) && W.tick % 6 === 0) b.onHit(hitOf(b, 30));
    W.player.x = 120 + ((W.tick * 3) % 400);
    if (b.log.length > last) { per[b.phase].push(b.log[b.log.length - 1]); last = b.log.length; }
    return !b.dying;
  });
  return { per, phase: b.phase, dying: b.dying };
}
{
  const bad = [], d = [];
  for (const seed of [3, 17, 91]) {
    const { per, dying } = fightLog(seed);
    for (let ph = 0; ph < 3; ph++) {
      const o = COIL_TUNING.opening[ph];
      if (per[ph].length >= 2 && (per[ph][0] !== o[0] || per[ph][1] !== o[1])) bad.push(`seed ${seed} phase ${ph + 1} opened ${per[ph].slice(0, 2)}`);
      const t = triple(per[ph]); if (t >= 0) bad.push(`seed ${seed} phase ${ph + 1} third repeat at ${t}: ${per[ph].join(' ')}`);
      if (ph === 2) for (let i = COIL_TUNING.bite_every - 1; i < per[2].length; i += COIL_TUNING.bite_every) if (per[2][i] !== 'bite') bad.push(`seed ${seed} move ${i} of phase 3 is ${per[2][i]}`);
      for (const m of per[ph]) if (!(m in COIL_TUNING.weights[ph]) && !o.includes(m) && m !== 'bite') bad.push(`seed ${seed}: ${m} in phase ${ph + 1}`);
    }
    if (!dying) bad.push(`seed ${seed}: the scripted fight did not reach the defeat`);
    d.push(`seed ${seed}: ${per.map((p) => p.length).join('/')} moves`);
  }
  gate('coil-picker', bad.length === 0, triple(['spit', 'grudge', 'grudge', 'grudge']) < 0, bad.length ? bad.join('; ') : `${d.join(', ')}; openings breach>sweep / grudge>spit / shed>bite; no third repeat; the ring every 4th move in phase 3; the scripted fight reaches the defeat`,
    'a log with three Grudges in a row passed the triple scan');
}

// ---- 7. determinism ------------------------------------------------------------------------------------------------
{
  const run = (seed) => {
    const W = mkWorld({ seed, playerX: 260 });
    W.sys.spawn('ox_skull_warden', 470, FLOOR_Y); W.sys.spawn('linewright', 560, FLOOR_Y); W.sys.spawn('lotus_penitent', 150, FLOOR_Y);
    const b = W.sys.spawn('divided_coil', 320, FLOOR_Y);
    const out = [];
    W.step(2400, () => { if (b.exposed && W.tick % 11 === 0) b.onHit(hitOf(b, 30)); W.player.x = 100 + ((W.tick * 2) % 440); if (W.tick % 60 === 0) out.push(W.sys.digest()); return true; });
    return out.join('');
  };
  const a = run(5), b2 = run(5), c = run(6);
  gate('naraka-determinism', a === b2, a === c, a === b2 ? `2400 ticks (3 enemies + the Coil, scripted hits): 40 digests identical across two runs; seed 6 differs` : 'two runs of seed 5 differ', 'seed 6 gave the same digests');
}

// ---- 8. art: palette, reserved hues, ramps per character, sizes, outline, rims ------------------------------------------
{
  const pal = new Set(paletteFor('naraka')), WR = new Set(RAMPS['ui.wrath']), CY = new Set(RAMPS['hero.soul_cyan']);
  const rampOfColour = new Map(); for (const [n, cs] of Object.entries(RAMPS)) for (const c of cs) if (!rampOfColour.has(c)) rampOfColour.set(c, n);
  const col = (buf, i) => (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
  const scan = (buf) => { const s = { off: 0, wr: 0, cy: 0, ramps: new Set(), n: 0 }; for (let i = 0; i < buf.w * buf.h; i++) { if (!buf.color[i * 4 + 3]) continue; s.n++; const c = col(buf, i); if (!pal.has(c)) s.off++; if (WR.has(c)) s.wr++; if (CY.has(c)) s.cy++; if (buf.data[i * 4 + 1] < 30) s.ramps.add(rampOfColour.get(c)); } return s; };
  const bad = [], d = [];
  for (const type of NARAKA_TYPES) {
    const set = getFrameSet(type);
    let off = 0, wr = 0, cy = 0, rimWr = 0; const ramps = new Set();
    for (const c of Object.values(set.clips)) for (const f of c.frames) { const s = scan(f.cr.buf); off += s.off; wr += s.wr; cy += s.cy; s.ramps.forEach((r) => ramps.add(r)); if (f.rim) rimWr += scan(frameVariant(set, f, 'rimA')).wr; }
    // outline ramps (iron 0 / ash 0 / ink 0) are the outline, not a fill ramp
    const fill = [...ramps].filter((r) => r && !/abyss_ink|ui\.wrath/.test(r) && !(type !== 'ox_skull_warden' && r === 'naraka.iron'));
    const idle = set.clips.idle.frames[0].cr, hgt = idle.ay - Math.min(...[...Array(idle.w * idle.h).keys()].filter((i) => idle.buf.color[i * 4 + 3]).map((i) => (i / idle.w) | 0));
    const want = NARAKA_DATA[type].size_px[1];
    if (off || wr || cy) bad.push(`${type}: ${off} off-palette, ${wr} wrath, ${cy} cyan px in plain frames`);
    if (!rimWr) bad.push(`${type}: no wrath in its rim frames`);
    if (fill.length > 4) bad.push(`${type}: ${fill.length} ramps (${fill})`);
    if (Math.abs(hgt - want) > 5) bad.push(`${type}: idle ${hgt} px tall, lock ${want}`);
    d.push(`${type} ${hgt}/${want} px, ramps ${fill.join('+')}`);
  }
  // the Coil: head 40 x 32 (+ outline), plain frames clean, rim frames rimmed, the ghost and pearl carry no wrath
  const h = headBuf(PITCHES.indexOf(0), 0, 'plain'), hs = scan(h.buf), hr = scan(headBuf(PITCHES.indexOf(0), 2, 'rimA').buf), hg = scan(headBuf(PITCHES.indexOf(0), 0, 'ghost').buf);
  if (hs.off || hs.wr || hs.cy || !hr.wr || hg.wr) bad.push(`coil head: off ${hs.off} wrath ${hs.wr} cyan ${hs.cy}; rim ${hr.wr}; ghost wrath ${hg.wr}`);
  if (Math.abs(h.buf.w - 2 - COIL_DATA.size_px.head[0]) > 8 || Math.abs(h.buf.h - 2 - COIL_DATA.size_px.head[1]) > 4) bad.push(`coil head ${h.buf.w}x${h.buf.h}`);
  const disc = scan(discBuf(0, radiusIndex(10), 'plain').buf); if (disc.off || disc.wr) bad.push(`coil disc off ${disc.off} wrath ${disc.wr}`);
  d.push(`coil head ${h.buf.w}x${h.buf.h} (40 x 32 + outline)`);
  // control: a wind-up frame must be caught by the plain-frame wrath scan
  const ctl = scan(frameVariant(getFrameSet('linewright'), getFrameSet('linewright').clips.windup.frames[2], 'rimA')).wr === 0;
  gate('naraka-art-palette-rims-sizes', bad.length === 0, ctl, bad.length ? bad.join('; ') : `${d.join('; ')}; every plain frame on the naraka snap palette, no wrath, no cyan; rims on every wind-up`, 'a rimmed wind-up frame showed no wrath');
}

// ---- 9. the arena: a locked 40 x 23 boss room that bakes, with a painted emitter at every light ------------------------
{
  const room = parseRoom(COIL_CHAMBER), bad = [];
  if (room.errors.length) bad.push(room.errors.join('; '));
  if (room.w !== COIL_DATA.arena_tiles[0] || room.h !== COIL_DATA.arena_tiles[1]) bad.push(`size ${room.w}x${room.h}`);
  if (!room.enemies.some((m) => m.enemy === 'divided_coil')) bad.push('no boss marker');
  if (!COIL_CHAMBER.markers.some((m) => m.type === 'camera' && m.mode === 'lock')) bad.push('camera not locked');
  for (const [x0, x1] of ARENA.LEDGES) if (room.map.kindAt(Math.floor((x0 + 16) / 16), ARENA.LEDGE_Y / 16) !== TK.ONEWAY) bad.push(`no ledge at ${x0}`);
  const baked = bakeRoom(room, 77); COIL_CHAMBER.hooks.bake(room, baked, 77);
  const play = baked.layers.find((l) => l.layer === 4).buf, back = baked.layers.find((l) => l.layer === 3).buf;
  let noEmitter = 0;
  for (const l of baked.lights) {
    let e = 0;
    for (const b of [play, back]) for (let y = Math.max(0, Math.round(l.y) - 40); y < Math.min(b.h, Math.round(l.y) + 40); y++) for (let x = Math.max(0, Math.round(l.x) - 40); x < Math.min(b.w, Math.round(l.x) + 40); x++) if (b.data[(y * b.w + x) * 4 + 1] > 20) e++;
    if (!e) noEmitter++;
  }
  if (noEmitter) bad.push(`${noEmitter} lights with no emissive pixel within 40 px`);
  // the halves: the hot half's play floor warm, the cold half's cool (mean of red - blue over the floor rows)
  let warm = 0, cool = 0;
  for (let y = 304; y < 320; y++) for (let x = 0; x < 640; x++) { const i = (y * 640 + x) * 4, d = play.color[i] - play.color[i + 2]; if (x < 300) warm += d; else if (x > 340) cool += d; }
  if (!(warm > 0 && cool < 0)) bad.push(`floor warm ${warm} cool ${cool}`);
  const ctl = parseRoom({ ...COIL_CHAMBER, tiles: COIL_CHAMBER.tiles.slice(0, 20) }).h === COIL_DATA.arena_tiles[1];
  gate('coil-arena', bad.length === 0, ctl, bad.length ? bad.join('; ') : `coil_chamber 40x23, locked camera, boss marker, two ledges, ${baked.lights.length} baked lights each by an emitter, hot floor warm / cold floor cool`, 'a 20-row copy read as 23 rows');
}

// ---- sheets ---------------------------------------------------------------------------------------------------------------
if (process.argv.includes('--sheets')) {
  const i = process.argv.indexOf('--sheets'), OUT = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : join(ROOT, 'out', 'naraka_foes');
  mkdirSync(OUT, { recursive: true });
  const S6 = decodePng(readFileSync(join(ROOT, 'refs/locked/S6-naraka.png'))), S7 = decodePng(readFileSync(join(ROOT, COIL_REF.ref)));
  const BG = 0x231d1b, COLD = 0x17172e, S = 4;
  for (const type of NARAKA_TYPES) {
    const set = getFrameSet(type), art = set.art;
    for (const mode of ['albedo', 'snapped']) {
      const lay = Object.entries(art.strips).map(([k, [clip, idx]]) => { let l = 0, r = 0, h = 0; for (const fi of idx) { const f = set.clips[clip].frames[fi]; l = Math.max(l, f.cr.ax + 3); r = Math.max(r, f.cr.w - f.cr.ax + 3); h = Math.max(h, f.cr.ay + 4); } return { k, clip, idx, l, cw: l + r, ch: h + 4 }; });
      const refW = 60 * S, Wd = Math.max(...lay.map((L) => 8 + refW + 8 + L.idx.length * (L.cw * S + 4) + 8 + L.idx.length * (L.cw + 4))) + 8, Hd = 8 + lay.reduce((a, L) => a + Math.max(L.ch * S, 2 * L.ch + 6) + 18, 0);
      const img = new Img(Wd, Hd, 0x14131a);
      let y0 = 8;
      for (const L of lay) {
        img.text(`${type} ${L.k} (${L.clip}) ${mode}  REF | 4x | 1x on warm, 1x on cold`, 8, y0, 0xd8d4c8);
        const yy = y0 + 12;
        img.fill(8, yy, refW, L.ch * S, 0xc4c4c4);
        if (art.refRects[L.k]) img.blitFit(S6.rgba, S6.w, art.refRects[L.k], 8, yy, refW, L.ch * S); else img.text('NO REF', 12, yy + 4, 0x6a6a6a);
        L.idx.forEach((fi, c) => {
          const f = set.clips[L.clip].frames[fi], buf = frameVariant(set, f, f.rim ? (c % 2 ? 'rimB' : 'rimA') : 'plain'), px = renderPreview(buf, mode, { palette: 'naraka' });
          const x4 = 8 + refW + 8 + c * (L.cw * S + 4);
          img.fill(x4, yy, L.cw * S, L.ch * S, BG); img.blit(px, buf.w, buf.h, x4 + (L.l - f.cr.ax) * S, yy + (L.ch - 4 - f.cr.ay) * S, S);
          const x1 = 8 + refW + 8 + L.idx.length * (L.cw * S + 4) + 8 + c * (L.cw + 4);
          img.fill(x1, yy, L.cw, L.ch, BG); img.blit(px, buf.w, buf.h, x1 + L.l - f.cr.ax, yy + L.ch - 4 - f.cr.ay, 1);
          img.fill(x1, yy + L.ch + 6, L.cw, L.ch, COLD); img.blit(px, buf.w, buf.h, x1 + L.l - f.cr.ax, yy + L.ch + 6 + L.ch - 4 - f.cr.ay, 1);
        });
        y0 += Math.max(L.ch * S, 2 * L.ch + 6) + 18;
      }
      writeFileSync(join(OUT, `${type}-strips-${mode}.png`), encodePng(img.w, img.h, img.rgba));
    }
    for (const [k, [clip, fi, variant]] of Object.entries(art.refFrames)) { const f = set.clips[clip].frames[fi], buf = frameVariant(set, f, variant); writeFileSync(join(OUT, `${type}-${k}-albedo.png`), encodePng(buf.w, buf.h, renderPreview(buf, 'albedo', { palette: 'naraka' }))); }
  }
  // the Coil: heads (modes, jaws, pitches), a body strip, the ring, the snake, beside the S7 crops
  {
    const img = new Img(1500, 640, 0x14131a), pi0 = PITCHES.indexOf(0);
    const blit = (b, x, y, s) => img.blit(renderPreview(b.buf, 'albedo', { palette: 'naraka' }), b.buf.w, b.buf.h, x, y, s);
    img.text('divided_coil: REF head | 4x plain, wind-up (rimA), veiled, ghost, pearl | 1x', 8, 8, 0xd8d4c8);
    img.fill(8, 20, 200, 130, 0xc4c4c4); img.blitFit(S7.rgba, S7.w, COIL_REF.rects.head, 8, 20, 200, 130);
    img.fill(8, 160, 200, 180, 0xc4c4c4); img.blitFit(S7.rgba, S7.w, COIL_REF.rects.windup, 8, 160, 200, 180);
    let x = 220;
    for (const [v, ji, pi] of [['plain', 0, pi0], ['rimA', 2, PITCHES.indexOf(-30)], ['veiled', 0, pi0], ['ghost', 1, pi0], ['pearl', 0, pi0]]) { const h = headBuf(pi, ji, v); img.fill(x, 20, h.buf.w * S, h.buf.h * S, BG); blit(h, x, 20, S); img.fill(x, 200, h.buf.w + 4, h.buf.h + 4, BG); blit(h, x + 2, 202, 1); x += h.buf.w * S + 8; }
    // a body strip laid along a wave, and the ring
    img.text('body (plain / veiled / ghost / broken / pearl) 1x and 2x, ring, the snake of light', 8, 360, 0xd8d4c8);
    for (const [row, mode] of ['plain', 'veiled', 'ghost', 'broken', 'pearl'].entries()) {
      const y0 = 380 + row * 50; img.fill(8, y0, 340, 46, BG);
      for (let k = 39; k >= 0; k--) { const t = k / 39, cx = 20 + (1 - t) * 300, cy = y0 + 23 + Math.sin(t * 7) * 10, a = Math.atan2(-Math.cos(t * 7) * 70 / 300, 1); const dk = ((Math.round((a / (Math.PI * 2)) * 16) % 16) + 16) % 16; const db = discBuf(dk, radiusIndex(11 - 7 * t), mode); blit(db, Math.round(cx - db.ax), Math.round(cy - db.ay), 1); }
    }
    img.fill(380, 380, 300, 240, 0xc4c4c4); img.blitFit(S7.rgba, S7.w, COIL_REF.rects.ring, 380, 380, 300, 240);
    img.fill(700, 380, 240, 240, BG);
    for (let i = 0; i < 30; i++) { const th = -Math.PI / 2 + (i / 30) * Math.PI * 2, rm = COIL_TUNING.ring_r - COIL_TUNING.ring_band / 2, db = discBuf(((Math.round(((th + Math.PI / 2) / (Math.PI * 2)) * 16) % 16) + 16) % 16, radiusIndex(8), 'plain'); blit(db, Math.round(820 + Math.cos(th) * rm * 2 - db.ax * 2), Math.round(500 + Math.sin(th) * rm * 2 - db.ay * 2), 2); }
    const hh = headBuf(PITCHES.indexOf(30), 2, 'plain'); blit(hh, 820 - 12 * 2 - hh.ax * 2, 500 - (COIL_TUNING.ring_r - 4) * 2 - hh.ay * 2, 2);
    img.fill(960, 380, 120, 240, 0xc4c4c4); img.blitFit(S7.rgba, S7.w, COIL_REF.rects.defeat, 960, 380, 120, 240);
    img.fill(1090, 380, 100, 60, BG); for (let k = 0; k < 4; k++) blit(snakeBuf(k), 1095 + k * 22, 400, 1);
    writeFileSync(join(OUT, 'divided_coil-sheet.png'), encodePng(img.w, img.h, img.rgba));
    writeFileSync(join(OUT, 'divided_coil-head-albedo.png'), encodePng(headBuf(pi0, 0, 'plain').buf.w, headBuf(pi0, 0, 'plain').buf.h, renderPreview(headBuf(pi0, 0, 'plain').buf, 'albedo', { palette: 'naraka' })));
    const wb = headBuf(PITCHES.indexOf(-30), 2, 'rimA').buf; writeFileSync(join(OUT, 'divided_coil-windup-albedo.png'), encodePng(wb.w, wb.h, renderPreview(wb, 'albedo', { palette: 'naraka' })));
  }
  console.log(`sheets -> ${OUT}`);
}
void STATES; void NARAKA_TUNING;

console.log(failed ? `\n${failed} naraka foe check(s) FAILED` : '\nall naraka foe checks passed');
process.exit(failed ? 1 : 0);
