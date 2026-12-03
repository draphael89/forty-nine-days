// ENEMY checks (R4, owner: ENEMY builder): the realm I enemy framework and the three preta.
// No browser. Each check that stands for something seen or measured has a negative control that
// MUST fail; if a control passes, the check itself is broken and this file fails.
//
//   node tools/checks/enemies.mjs                 the gate (run by tools/check.mjs)
//   node tools/checks/enemies.mjs --sheets [dir]  also write strip sheets (1x, 4x, beside the S6 crop)
//                                                 and one PNG per reference frame for side-by-side.mjs
//                                                 (default dir: out/enemies)
//
// The telegraph is measured from OUTSIDE the enemy: first 'telegraph' event -> first tick one of
// its hitboxes or projectiles exists in the hit system. Never from the enemy's own config.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createEnemySystem, ENEMY_DATA, ELITE, VERB, ROOM, TUNING, STATES, HITF_PLUNGE, TELEGRAPH_MIN_TICKS, telegraphTicks, ENEMY_TYPES,
  getFrameSet, frameVariant, frameIndex, ART, PROPS, pickFrame,
} from '../../src/game/enemies/index.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { createEvents } from '../../src/engine/core/events.js';
import { createHitSystem, TEAM } from '../../src/engine/phys/hitbox.js';
import { RAMPS } from '../../src/engine/art/palette.js';
import { renderPreview } from '../../src/engine/art/preview.js';
import { decodePng, encodePng } from '../png.mjs';
import { Img } from '../image.mjs';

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

// ---- world helpers -------------------------------------------------------------------------------
const FLOOR_Y = 320;
function arena(w = 60) {
  const map = new Tilemap(w, 23);
  for (let x = 0; x < w; x++) for (let y = 20; y < 23; y++) map.set(x, y, TK.SOLID, 1);
  return map;
}
function mkPlayer(x, joss = 0) { return { id: 1, x, y: FLOOR_Y - 28, w: 12, h: 28, vx: 0, vy: 0, hp: 1000, joss, iframes: 0, state: 'idle' }; }
function mkWorld(o = {}) {
  const events = createEvents();
  const log = [];
  for (const n of ['telegraph', 'hit', 'kill', 'projectile:spawn', 'player:hurt', 'pickup']) events.on(n, (a, b, c, d) => log.push({ t: W.tick, n, a, b, c, d }));
  events.on('sfx', () => {}); events.on('hitstop', () => {});
  const map = o.map ?? arena();
  const sys = createEnemySystem({ events, seed: o.seed ?? 7, enforceCaps: o.enforceCaps, grace: o.grace, onDropJoss: o.onDropJoss });
  sys.reset(map, { seed: o.seed ?? 7, tick: 0 });
  const W = { sys, map, events, log, tick: 0, player: o.player === null ? null : (o.player ?? mkPlayer(o.playerX ?? 400)), lights: o.lights ?? null,
    step(n = 1, each) { for (let i = 0; i < n; i++) { W.tick++; if (W.player && W.player.iframes > 0) W.player.iframes--; sys.update(1 / 60, W.tick, { map, player: W.player, lights: W.lights }); if (each && each(W) === false) return false; } return true; },
  };
  return W;
}
const SPAWN = { needle_neck: [340, FLOOR_Y], lantern_moth: [330, 240], bone_broker: [300, FLOOR_Y] };
/** boxes of this tick that belong to an enemy (its own hitbox or a projectile it owns) */
function attackBoxes(W, e) {
  const out = [];
  for (const b of W.sys.hits.debugBoxes().hit) { if (b.owner === e.id) out.push(b); else { const p = W.sys.byId.get(b.owner); if (p && p.ownerId === e.id) out.push(b); } }
  return out;
}

/**
 * Run one enemy against a standing player and measure its first attack from outside.
 * @returns {{ states: string[], telegraphAt: number, activeAt: number, measured: number, rimOk: boolean, rimSeen: boolean, clips: Set<string> }}
 */
function measureCycle(type, opts = {}) {
  const W = mkWorld({ seed: opts.seed ?? 7 });
  if (opts.unsafe) { W.sys.unsafeTelegraph = true; W.sys.telegraphOverride = { [type]: opts.ms ?? 0 }; }
  const e = W.sys.spawn(type, SPAWN[type][0], SPAWN[type][1], { facing: 1 });
  const states = [e.state], clips = new Set();
  let telegraphAt = -1, activeAt = -1, rimOk = true, rimSeen = false, recovered = false;
  W.step(900, () => {
    if (states[states.length - 1] !== e.state) states.push(e.state);
    clips.add(e.anim.name);
    if (telegraphAt < 0) { const t = W.log.find((l) => l.n === 'telegraph' && l.a === e.id); if (t) telegraphAt = t.t; }
    if (activeAt < 0 && attackBoxes(W, e).length) activeAt = W.tick;
    // the wrath rim: on through every wind-up tick, never outside wind-up / attack
    if (e.rim) { rimSeen = true; if (e.state !== 'windup' && e.state !== 'attack') rimOk = false; }
    if (e.state === 'windup' && !e.rim) rimOk = false;
    if (activeAt > 0 && e.state === 'approach') { recovered = true; return false; }
    return true;
  });
  return { states, telegraphAt, activeAt, measured: activeAt - telegraphAt, rimOk, rimSeen, clips, recovered, W, e };
}
const inOrder = (seq, want) => { let i = 0; for (const s of seq) if (s === want[i]) i++; return i === want.length; };

// ---- 1. data mirrors DESIGN_LOCK -----------------------------------------------------------------
{
  const diff = (data, elite) => {
    const bad = [];
    for (const [id, d] of Object.entries(data)) {
      const j = LOCK.enemies[id];
      if (!j) { bad.push(`${id}: not in DESIGN_LOCK`); continue; }
      for (const [k, v] of Object.entries(d)) if (JSON.stringify(j[k]) !== JSON.stringify(v)) bad.push(`${id}.${k}: ${JSON.stringify(v)} vs JSON ${JSON.stringify(j[k])}`);
      for (const k of ['size_px', 'hp', 'damage', 'speed', 'poise', 'telegraph_ms', 'dive_speed', 'flyer']) if (k in j && !(k in d)) bad.push(`${id}.${k} missing`);
    }
    for (const id of Object.keys(LOCK.enemies)) if (LOCK.enemies[id].realm === 'preta' && !data[id]) bad.push(`${id}: preta enemy missing from data.js`);
    if (elite.hp_mult !== LOCK.elites.hp_mult || JSON.stringify(elite.traits) !== JSON.stringify(LOCK.elites.traits)) bad.push('elites differ');
    return bad;
  };
  const real = diff(ENEMY_DATA, ELITE);
  const mutated = diff({ ...ENEMY_DATA, needle_neck: { ...ENEMY_DATA.needle_neck, hp: 61 } }, ELITE);
  gate('data-matches-design-lock', real.length === 0, mutated.length === 0, real.length ? real.join('; ') : `3 preta enemies x every number + elites equal DESIGN_LOCK.json; a copy with hp 61 is caught`, 'a mutated copy matched');
}
// verb numbers are read out of the DESIGN_LOCK prose: each must still be in the JSON string
{
  const E = LOCK.enemies, has = (id, f, re) => re.test(E[id][f]);
  const rows = [
    ['needle_neck', 'verb', new RegExp(`shoots ${VERB.needle_neck.reach_px} px`)], ['needle_neck', 'verb', new RegExp(`steals ${VERB.needle_neck.steal_joss} Joss`)],
    ['needle_neck', 'ai', new RegExp(`bite from ${VERB.needle_neck.bite_min_px / 16}-${VERB.needle_neck.bite_max_px / 16} tiles`)], ['needle_neck', 'ai', new RegExp(`sticks ${VERB.needle_neck.stuck_f} f and takes x${VERB.needle_neck.stuck_mult}`)],
    ['needle_neck', 'weakness', new RegExp(`for ${VERB.needle_neck.eat_f} f`)],
    ['lantern_moth', 'verb', new RegExp(`for ${VERB.lantern_moth.paper_f} f \\(${VERB.lantern_moth.paper_damage} per ${VERB.lantern_moth.paper_tick_f / 60} s\\)`)], ['lantern_moth', 'weakness', new RegExp(`radius ${VERB.lantern_moth.light_radius}`)],
    ['bone_broker', 'verb', new RegExp(`throws ${VERB.bone_broker.coins} coins that ricochet once`)], ['bone_broker', 'ai', new RegExp(`keeps ${VERB.bone_broker.keep_px} px away`)],
  ];
  const bad = rows.filter(([id, f, re]) => !has(id, f, re)).map(([id, f, re]) => `${id}.${f} !~ ${re}`);
  const control = has('needle_neck', 'verb', /shoots 65 px/);
  gate('verbs-match-design-lock', bad.length === 0 && VERB.bone_broker.ricochets === 1, control, bad.length ? bad.join('; ') : `${rows.length} numbers found in the verb / ai / weakness strings (reach 64, steal 10, 2-4 tiles, stuck 40 f x2, eat 120 f, paper 90 f 4 per 0.5 s, radius 40, 3 coins, 96 px)`, '65 px matched');
}

// ---- 2. each AI completes its attack cycle, telegraph >= DESIGN_LOCK -----------------------------
{
  const WANT = ['notice', 'approach', 'windup', 'attack', 'recover'];
  const out = [];
  let ok = true, controlCaught = true;
  for (const type of ENEMY_TYPES) {
    const need = Math.max(TELEGRAPH_MIN_TICKS, Math.ceil(ENEMY_DATA[type].telegraph_ms * 60 / 1000));
    const m = measureCycle(type);
    const good = m.telegraphAt > 0 && m.activeAt > 0 && m.measured >= need && inOrder(m.states, WANT) && m.recovered && m.states.every((s) => STATES.includes(s));
    if (!good) ok = false;
    // control: the same enemy with a zero-length, floor-bypassed telegraph must be caught by the same measurement
    const z = measureCycle(type, { unsafe: true, ms: 0 });
    const zCaught = !(z.telegraphAt > 0 && z.activeAt > 0 && z.measured >= need);
    if (!zCaught) controlCaught = false;
    out.push(`${type}: ${m.measured} f >= ${need} f (${ENEMY_DATA[type].telegraph_ms} ms) ${m.states.slice(0, 7).join('>')}; zero-telegraph control measured ${z.measured} f`);
  }
  gate('attack-cycle-and-telegraph', ok, !controlCaught, out.join(' | '), 'a zero-telegraph enemy passed the telegraph measurement');
  // the floor itself: 333 ms is 20 ticks, the 0.35 s floor makes it 21
  gate('telegraph-floor', telegraphTicks(333) === 21 && telegraphTicks(400) === 24 && telegraphTicks(500) === 30 && telegraphTicks(0) === 21, telegraphTicks(333) === 20, `333 ms -> ${telegraphTicks(333)} f (floor 21), 400 -> ${telegraphTicks(400)}, 500 -> ${telegraphTicks(500)}`, 'floor not applied');
}

// ---- 3. wrath rim only during wind-ups and active hitboxes (LOCK 2.4), and a sound-paired event ----
{
  let ok = true; const d = [];
  for (const type of ENEMY_TYPES) { const m = measureCycle(type); if (!m.rimOk || !m.rimSeen) ok = false; d.push(`${type} rim ${m.rimSeen ? 'seen' : 'NEVER'} ${m.rimOk ? 'only in windup/attack' : 'LEAKED'}`); }
  // control: an enemy forced to keep its rim in idle must be flagged by the same predicate
  const W = mkWorld({ player: null }); const e = W.sys.spawn('needle_neck', 300, FLOOR_Y); e.rim = true;
  const leaked = e.rim && e.state !== 'windup' && e.state !== 'attack';
  gate('wrath-rim-states', ok, !leaked, d.join('; '), 'an idle enemy with its rim on was not flagged');
}

// ---- 4. aim lock: moving after the lock dodges; standing still is hit ------------------------------
{
  const run = (type, dodge) => {
    const W = mkWorld({});
    const e = W.sys.spawn(type, SPAWN[type][0], SPAWN[type][1], { facing: 1 });
    let moved = false, hits = 0, lockedAt = -1;
    W.step(700, () => {
      if (e.state === 'windup' && e.tg.locked && lockedAt < 0) lockedAt = W.tick;
      if (dodge && lockedAt > 0 && !moved) { moved = true; W.player.x = type === 'needle_neck' ? e.cx - 60 : W.player.x + 150; }   // step behind it / run clear
      hits = W.log.filter((l) => l.n === 'hit' && l.b === 1).length;
      return !(e.state === 'recover' && W.tick > lockedAt + 60 && lockedAt > 0);
    });
    return { hits, lockedAt, sub: e.sub, state: e.state };
  };
  const d = []; let ok = true, control = false;
  for (const type of ENEMY_TYPES) {
    const still = run(type, false), dodge = run(type, true);
    if (!(dodge.hits === 0 && dodge.lockedAt > 0)) ok = false;
    if (still.hits === 0) control = true;       // control: the same run with a player who stands still MUST be hit
    d.push(`${type}: still ${still.hits} hit, dodge after lock ${dodge.hits}`);
  }
  // the needle-neck's miss sticks its neck for 40 f, and a hit in that window deals double
  const miss = (hitAt) => {
    const W = mkWorld({}); const e = W.sys.spawn('needle_neck', 340, FLOOR_Y, { facing: 1 }); let stuck = 0, moved = false, dmg = 0;
    W.step(600, () => { if (e.tg.locked && !moved) { moved = true; W.player.x = e.cx - 60; } if (e.sub === 'stuck') { stuck++; if (stuck === hitAt) { const hp = e.hp; e.onHit({ attackId: 9, attackerId: 1, targetId: e.id, target: e, damage: 10, flags: 0, knockX: 0, knockY: 0, hitstop: 3, x: e.cx - 4, y: e.cy }); dmg = hp - e.hp; } } return W.tick < 400; });
    return { stuck, dmg };
  };
  const stuck = miss(-1).stuck, dmg = miss(5).dmg;
  gate('aim-lock', ok && stuck === VERB.needle_neck.stuck_f && dmg === 20, control, `${d.join('; ')}; needle-neck miss -> neck stuck ${stuck} f, a 10 hit in that window dealt ${dmg}`, 'a player who stood still was not hit either, so the dodge proves nothing');
}

// ---- 5. room caps (2 melee + 3 ranged), grace, turn-taking, no token leak ---------------------------
{
  const run = (types, enforce) => {
    const W = mkWorld({ enforceCaps: enforce, playerX: 480 });
    const es = types.map((t, i) => W.sys.spawn(t, 480 + (i % 2 ? 1 : -1) * (t === 'bone_broker' ? 96 + i * 14 : 44 + i * 9), t === 'lantern_moth' ? 250 - i * 6 : FLOOR_Y, {}));
    let maxM = 0, maxR = 0, first = -1; const attackers = new Set();
    W.step(1500, () => {
      let m = 0, r = 0;
      for (const e of es) if (e.state === 'windup' || e.state === 'attack') { attackers.add(e.id); if (e.T.kind === 'melee') m++; else r++; }
      maxM = Math.max(maxM, m); maxR = Math.max(maxR, r);
      if (first < 0 && W.log.some((l) => l.n === 'telegraph')) first = W.tick;
      return true;
    });
    return { maxM, maxR, first, attackers: attackers.size, held: W.sys.director.held.melee + W.sys.director.held.ranged };
  };
  const six = (t) => [t, t, t, t, t, t];
  const a = run(six('needle_neck'), true), b = run(six('bone_broker'), true), c = run(['needle_neck', 'bone_broker', 'lantern_moth', 'needle_neck', 'bone_broker', 'lantern_moth', 'needle_neck', 'bone_broker', 'bone_broker'], true);
  const na = run(six('needle_neck'), false), nb = run(six('bone_broker'), false);
  const ok = a.maxM <= ROOM.melee_cap && a.maxM === 2 && b.maxR <= ROOM.ranged_cap && b.maxR === 3 && c.maxM <= 2 && c.maxR <= 3 && a.attackers >= 4 && b.attackers >= 5;
  const control = na.maxM <= ROOM.melee_cap && nb.maxR <= ROOM.ranged_cap;
  gate('room-caps', ok, control, `6 needle-necks: max ${a.maxM} attacking at once (${a.attackers} of 6 got a turn); 6 brokers: max ${b.maxR} (${b.attackers} of 6); mixed 9: ${c.maxM} melee + ${c.maxR} ranged; caps off: ${na.maxM} melee, ${nb.maxR} ranged`, 'with caps off the count still stayed under the caps');
  gate('room-grace', a.first >= ROOM.grace_f && b.first >= ROOM.grace_f, na.first >= ROOM.grace_f, `first telegraph at tick ${a.first} / ${b.first} (grace ${ROOM.grace_f} f); with the rules off it comes at tick ${na.first}`, 'no early telegraph even with the grace off');
  // leak: hurt mid-wind-up, killed mid-wind-up, killed mid-attack: the token always comes back
  const leak = (how) => {
    const W = mkWorld({}); const e = W.sys.spawn('needle_neck', 340, FLOOR_Y, { facing: 1 }); let did = false, heldAfter = -1;
    W.step(400, () => { if (!did && (how === 'attack' ? e.state === 'attack' : e.state === 'windup' && e.st > 5)) { did = true; if (how === 'hurt') e.onHit({ attackId: 9, attackerId: 1, targetId: e.id, target: e, damage: 5, flags: 0, knockX: 0, knockY: 0, hitstop: 0, x: e.cx, y: e.cy }); else e.die(W.sys.world, 1); heldAfter = W.sys.director.held.melee; return false; } return true; });
    return { did, heldAfter, token: e.token };
  };
  const l1 = leak('hurt'), l2 = leak('kill'), l3 = leak('attack');
  const W0 = mkWorld({}); const e0 = W0.sys.spawn('needle_neck', 340, FLOOR_Y, { facing: 1 }); let heldDuring = 0; W0.step(200, () => { if (e0.state === 'windup') heldDuring = W0.sys.director.held.melee; return true; });
  gate('token-release', [l1, l2, l3].every((l) => l.did && l.heldAfter === 0 && l.token === null), heldDuring !== 1, `hurt / killed mid-wind-up and killed mid-attack all leave 0 tokens held (1 held during the wind-up)`, 'no token was ever held, so the release test proves nothing');
}

// ---- 6. determinism: same seed same run, another seed differs, seeds never depend on list order ----
{
  const run = (seed, order) => {
    const W = mkWorld({ seed, playerX: 420 });
    const defs = [['needle_neck', 330, FLOOR_Y], ['lantern_moth', 380, 236], ['bone_broker', 520, FLOOR_Y], ['needle_neck', 600, FLOOR_Y]];
    const es = (order ? order.map((i) => defs[i]) : defs).map(([t, x, y]) => W.sys.spawn(t, x, y));
    const dig = [];
    W.step(900, () => { if (W.tick % 30 === 0) dig.push(W.sys.digest()); W.player.x = 420 + Math.round(Math.sin(W.tick / 50) * 60); return true; });
    return { dig: dig.join(','), seeds: Object.fromEntries(es.map((e) => [`${e.type}@${e.spawnX}`, e.rng.seed])), idles: es.map((e) => e.facing).join('') };
  };
  const a = run(7), b = run(7), c = run(8), d = run(7, [3, 2, 1, 0]);
  const sameSeeds = JSON.stringify(Object.entries(a.seeds).sort()) === JSON.stringify(Object.entries(d.seeds).sort());
  gate('determinism', a.dig === b.dig && sameSeeds, a.dig === c.dig, `30 digests over 900 ticks identical across two runs of seed 7; seed 8 differs; per-enemy stream seeds identical when the spawn list is reversed`, 'seed 8 gave the same run as seed 7');
  // no clock or Math.random anywhere in src/game/enemies
  const scan = (dir) => { let bad = []; for (const f of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, f.name); if (f.isDirectory()) bad = bad.concat(scan(p)); else if (f.name.endsWith('.js')) { const src = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); const m = src.match(/Math\.random|Date\.now|performance\.now|new Date|\bdocument\b|\bwindow\b|localStorage|requestAnimationFrame/); if (m) bad.push(`${f.name}: ${m[0]}`); } } return bad; };
  const bad = scan(join(ROOT, 'src/game/enemies'));
  const planted = 'const x = Math.random();'.match(/Math\.random|Date\.now/);
  gate('enemies-dom-free-no-clock', bad.length === 0, !planted, bad.length ? bad.join('; ') : 'no Math.random, clock or DOM use in src/game/enemies/** (a planted Math.random is caught)', 'the scanner missed a planted Math.random');
}

// ---- 7. hit reactions: flash, knockback, poise / stagger, weaknesses --------------------------------
{
  const hitOf = (e, o = {}) => ({ attackId: 77 + (o.n ?? 0), attackerId: 1, targetId: e.id, target: e, damage: o.damage ?? 10, flags: o.flags ?? 0, knockX: 0, knockY: 0, hitstop: 3, x: o.x ?? e.cx, y: e.cy });
  const d = []; let ok = true;
  const want = (cond, msg) => { if (!cond) { ok = false; d.push('FAILED ' + msg); } };
  // needle-neck: poise 0, every hit interrupts with a flash and a push away from the blow
  { const W = mkWorld({ playerX: 300 }); const e = W.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); W.step(5); const x0 = e.cx; const h = hitOf(e); e.onHit(h); const fl = e.flashT; W.step(8);
    want(e.state === 'hurt' && e.hp === 50 && h.damage === 10 && fl === 8 && e.cx > x0, `needle-neck hurt (state ${e.state}, hp ${e.hp}, moved ${e.cx - x0})`); d.push(`needle-neck: hurt, hp 60->${e.hp}, knocked ${e.cx - x0} px away, flash on`); W.step(20); want(e.state !== 'hurt', 'needle-neck leaves hurt after hitstun'); }
  // moth: one hit kills it while it hovers
  { const W = mkWorld({ player: null }); const e = W.sys.spawn('lantern_moth', 300, 240); W.step(10); const h = hitOf(e, { damage: 1 }); e.onHit(h);
    want(e.dying && e.hp === 0, 'moth dies to one hit while hovering'); d.push('moth: a 1-damage hit while hovering kills it'); }
  // broker: front blocked, back lands, 30 poise damage staggers, a plunge splits the abacus
  { const W = mkWorld({ playerX: 420 }); const e = W.sys.spawn('bone_broker', 300, FLOOR_Y, { facing: 1 }); W.step(40);
    const front = hitOf(e); e.onHit(front); const hpF = e.hp;
    W.player.x = 200; const back = hitOf(e, { n: 1 }); const f0 = e.facing; e.facing = 1; e.onHit(back); const hpB = e.hp; const st1 = e.state;
    e.onHit(hitOf(e, { n: 2 })); e.onHit(hitOf(e, { n: 3 })); const st3 = e.state;
    want(front.damage === 0 && hpF === 90 && back.damage === 10 && hpB === 80 && st1 !== 'stagger' && st3 === 'stagger', `broker front ${front.damage}, back ${back.damage}, state after 10 / 30 poise damage: ${st1} / ${st3}`);
    d.push(`broker: frontal hit blocked (0), hit from behind 10, poise 30 -> stagger after the third`); void f0;
    const W2 = mkWorld({ playerX: 420 }); const b2 = W2.sys.spawn('bone_broker', 300, FLOOR_Y, { facing: 1 }); W2.step(40); const pl = hitOf(b2, { flags: HITF_PLUNGE }); b2.onHit(pl);
    want(b2.shield === false && pl.damage === 10 && b2.state === 'stagger', 'plunge splits the abacus and staggers'); const again = hitOf(b2, { n: 5 }); W2.step(70); b2.facing = 1; b2.onHit(again); want(again.damage === 10, 'no shield after the split');
    d.push('a plunge splits the abacus: shield gone for good'); }
  // control: the broker's block must depend on the side (a back hit that reported 0 damage would be a broken shield)
  const Wc = mkWorld({ playerX: 200 }); const ec = Wc.sys.spawn('bone_broker', 300, FLOOR_Y, { facing: 1 }); Wc.step(3); ec.facing = 1; const hc = hitOf(ec); ec.onHit(hc);
  gate('hit-reactions', ok, hc.damage === 0, d.join('; '), 'a hit from behind was blocked too');
}

// ---- 8. death, Joss drop hook, elites, the bite's Joss theft, the eat weakness ------------------------
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // death: kill event, drop hook 1-3, body removed after the clip + dissolve
  { const drops = []; const W = mkWorld({ player: null, onDropJoss: (x, y, n, id) => { drops.push(n); } }); const e = W.sys.spawn('needle_neck', 300, FLOOR_Y); W.step(3); e.die(W.sys.world, 1);
    const kills = W.log.filter((l) => l.n === 'kill').length; let gone = -1; W.step(200, () => { if (gone < 0 && W.sys.count() === 0) gone = W.tick; return true; });
    want(kills === 1 && drops.length === 1 && drops[0] >= 1 && drops[0] <= 3 && gone > 83 && W.sys.cleared(), `death: kills ${kills}, drops ${drops}, gone at ${gone}`); d.push(`death: 1 kill event, Joss hook got ${drops[0]} (1-3), body dissolved and removed at tick ${gone}`); }
  // elites: x2.5 HP, one seeded trait from the list, same seed same trait; splits_on_death spawns two
  { const mk = (seed) => { const W = mkWorld({ seed, player: null }); return W.sys.spawn('needle_neck', 300, FLOOR_Y, { elite: true }); };
    const e1 = mk(7), e2 = mk(7); const traits = new Set(); for (let s = 1; s <= 40; s++) traits.add(mk(s).trait);
    want(e1.maxHp === 150 && e1.trait === e2.trait && ELITE.traits.includes(e1.trait) && traits.size === 4, `elite hp ${e1.maxHp}, trait ${e1.trait}/${e2.trait}, ${traits.size} traits over 40 seeds`);
    const W = mkWorld({ player: null }); const s = W.sys.spawn('needle_neck', 300, FLOOR_Y, { elite: true, trait: 'splits_on_death' }); W.step(2); s.die(W.sys.world, 1); W.step(2);
    const kids = W.sys.enemies.filter((x) => x !== s); want(kids.length === 2 && kids.every((k) => !k.elite && k.maxHp === 30), `split made ${kids.length}`);
    const Wsh = mkWorld({ player: null }); const sh = Wsh.sys.spawn('bone_broker', 300, FLOOR_Y, { elite: true, trait: 'shielded' }); const h = { attackId: 5, attackerId: 9, targetId: sh.id, target: sh, damage: 10, flags: 0, knockX: 0, knockY: 0, hitstop: 0, x: sh.cx - 5 * sh.facing, y: sh.cy }; sh.onHit(h);
    want(h.damage === 0 && sh.ward === 0, 'shielded ward eats one hit');
    d.push(`elite: hp 60 -> ${e1.maxHp} (x2.5), trait seeded (${e1.trait}), all 4 traits appear over 40 seeds, splits_on_death -> 2 ordinary half-HP copies, shielded eats one hit`); }
  // the bite: steals 10 Joss when the player carries 10 or more, else 10 damage
  { const bite = (joss) => { const W = mkWorld({ player: mkPlayer(400, joss) }); W.player.hp = 100; W.sys.spawn('needle_neck', 350, FLOOR_Y, { facing: 1 }); W.step(400, () => !W.log.some((l) => l.n === 'hit' && l.b === 1)); return W.player; };
    const rich = bite(25), poor = bite(4);
    want(rich.joss === 15 && rich.hp === 100 && poor.hp === 90 && poor.joss === 4, `bite rich joss ${rich.joss} hp ${rich.hp}; poor hp ${poor.hp}`);
    // the same rule through the combat kit's hook (shared hit system): a wallet object, damage returned
    const Wk = mkWorld({}); const nk = Wk.sys.spawn('needle_neck', 350, FLOOR_Y, { facing: 1 }); nk.beginAttack(); const wallet = { joss: 12 };
    const h1 = { attackId: nk.attackId, damage: 10, x: 0, y: 0 }, d1 = Wk.sys.beforePlayerHurt(h1, Wk.player, wallet), d2 = Wk.sys.beforePlayerHurt(h1, Wk.player, wallet), d3 = Wk.sys.beforePlayerHurt({ attackId: 5, damage: 7 }, Wk.player, wallet);
    want(d1 === 0 && wallet.joss === 2 && d2 === 10 && d3 === undefined && nk.loot === 10, `beforePlayerHurt ${d1} ${d2} ${d3} wallet ${wallet.joss}`); d.push(`bite: 25 Joss -> ${rich.joss} and no damage; 4 Joss -> ${100 - poor.hp} damage`); }
  // weakness: dropped Joss beats the player, and it stops 120 f to eat
  { const W = mkWorld({ playerX: 420 }); const e = W.sys.spawn('needle_neck', 340, FLOOR_Y, { facing: 1 }); W.sys.joss.drop(300, FLOOR_Y - 20, 12); let eat = 0, tele = 0;
    W.step(300, () => { if (e.sub === 'eat') eat++; return true; }); tele = W.log.filter((l) => l.n === 'telegraph' && l.t < 200).length;
    want(eat >= VERB.needle_neck.eat_f - 1 && e.loot === 12 && tele === 0, `eat ${eat} f, loot ${e.loot}, telegraphs while Joss lay there ${tele}`); d.push(`Let Go: it walked to the dropped Joss, ate for ${eat} f, attacked nobody meanwhile, and carries ${e.loot} to drop on death`); }
  const Wn = mkWorld({ playerX: 420 }); const en = Wn.sys.spawn('needle_neck', 340, FLOOR_Y, { facing: 1 }); let eatN = 0; Wn.step(300, () => { if (en.sub === 'eat') eatN++; return true; });
  gate('death-elites-joss', ok, eatN > 0, d.join('; '), 'it "ate" with no Joss on the floor');
}

// ---- 8b. a shared hit system (how the combat kit drives it): submit / afterResolve, one hit per attack ----
{
  const run = (callAfter) => {
    const events = createEvents(); events.on('sfx', () => {}); events.on('telegraph', () => {}); events.on('kill', () => {}); events.on('projectile:spawn', () => {});
    const hits = createHitSystem({ events: null }), map = arena();
    const sys = createEnemySystem({ events, hits, seed: 7 }); sys.reset(map, { seed: 7, tick: 0 });
    const e = sys.spawn('needle_neck', 350, FLOOR_Y, { facing: 1 }), b = sys.spawn('bone_broker', 520, FLOOR_Y, { facing: -1 });
    let taken = 0, n = 0; const player = { ...mkPlayer(400), onHit(hit) { n++; taken += sys.beforePlayerHurt(hit, player) ?? hit.damage; player.iframes = 30; return true; } };
    let held = 0, sawHold = false;
    for (let t = 1; t <= 500; t++) {
      if (player.iframes > 0) player.iframes--;
      sys.update(1 / 60, t, { map, player });
      hits.beginTick(); hits.hurtbox(1, TEAM.PLAYER, player.x, player.y, player.w, player.h, player); sys.submit(hits); hits.resolve(); if (callAfter) sys.afterResolve(hits);
      if (e.sub === 'hold') sawHold = true; held = Math.max(held, sys.director.held.melee + sys.director.held.ranged);
    }
    return { n, taken, sawHold, coins: sys.projectiles.count, ownHits: sys.ownHits };
  };
  const a = run(true), c = run(false);
  gate('shared-hit-system', !a.ownHits && a.n >= 3 && a.sawHold && a.taken > 0 && a.taken <= a.n * 10, c.sawHold, `with the kit's order (update, beginTick, player box, submit, resolve, afterResolve) the player took ${a.n} hits for ${a.taken} and a landed bite goes to 'hold'; without afterResolve the bite never learns it landed`, 'the bite reached "hold" without afterResolve');
}

// ---- 9. art: sizes, palette, ramps, wrath only on rim variants, no soul-cyan, deterministic --------
const hex6 = (c) => c.toString(16).padStart(6, '0');
function colorsOf(buf) { const m = new Map(); for (let i = 0; i < buf.w * buf.h; i++) if (buf.color[i * 4 + 3]) { const c = (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2]; m.set(c, (m.get(c) ?? 0) + 1); } return m; }
// a colour may sit on several ramps (hub.lamplit_stone shares two steps with preta.soot): preta first, then ui
const RAMP_OF = new Map(); for (const pre of ['preta.', 'ui.', '']) for (const [n, cols] of Object.entries(RAMPS)) if (n.startsWith(pre)) for (const c of cols) if (!RAMP_OF.has(c)) RAMP_OF.set(c, n);
const WRATH_SET = new Set(RAMPS['ui.wrath']), CYAN_SET = new Set(RAMPS['hero.soul_cyan']);
const ALL_ART = Object.keys(ART);
{
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  let wrathInPlain = 0, rimFramesNoWrath = 0, cyan = 0, offPalette = 0, frames = 0, rimFrames = 0;
  for (const type of ALL_ART) {
    const set = getFrameSet(type), ramps = new Set();
    for (const clip of Object.values(set.clips)) for (const f of clip.frames) {
      frames++;
      for (const [c] of colorsOf(f.cr.buf)) { const r = RAMP_OF.get(c); if (!r) offPalette++; else { if (!r.startsWith('preta.')) offPalette++; ramps.add(r); } if (WRATH_SET.has(c)) wrathInPlain++; if (CYAN_SET.has(c)) cyan++; }
      if (f.rim) { rimFrames++; for (const k of ['rimA', 'rimB']) { let n = 0; for (const [c, cnt] of colorsOf(frameVariant(set, f, k))) if (WRATH_SET.has(c)) n += cnt; if (n < 6) rimFramesNoWrath++; } }
      // the elite halo and the dissolve stay on palette too
      for (const k of ['elite', 'dis3']) for (const [c] of colorsOf(frameVariant(set, f, k))) if (!RAMP_OF.has(c)) offPalette++;
    }
    want(ramps.size <= 3, `${type} uses ${ramps.size} ramps: ${[...ramps].join(', ')}`);
    want(Object.values(set.clips.windup.frames).every((f) => f.rim), `${type}: every wind-up frame carries the rim`);
    d.push(`${type}: ${set.frames} frames, ramps ${[...ramps].map((r) => r.slice(6)).join(' + ')}`);
  }
  want(offPalette === 0, `${offPalette} colours off the preta / ui ramps`); want(wrathInPlain === 0, `${wrathInPlain} wrath colours in plain frames`); want(rimFramesNoWrath === 0, `${rimFramesNoWrath} rim variants without wrath`); want(cyan === 0, 'soul-cyan on an enemy');
  // sizes: the idle silhouette against DESIGN_LOCK size_px (height; the moth's box is its body, its wings spread wider: INDEX.md)
  const hOf = (t) => getFrameSet(t).clips.idle.frames[0].cr.buf.bounds().h;
  const nh = hOf('needle_neck'), bh = hOf('bone_broker'), mb = getFrameSet('lantern_moth').clips.idle.frames[2].cr.buf.bounds();
  want(Math.abs(nh - 38) <= 3 && Math.abs(bh - 42) <= 3 && mb.h >= 14 && mb.h <= 24 && mb.w >= 18 && mb.w <= 28, `sizes needle ${nh}, broker ${bh}, moth ${mb.w}x${mb.h}`);
  d.push(`idle heights: needle-neck ${nh} (38), broker ${bh} (42), moth ${mb.w}x${mb.h} (20x16 body box)`);
  // every clip a behaviour asks for exists
  const asked = { needle_neck: ['idle', 'walk', 'eat', 'notice', 'windup', 'strike', 'hold', 'stuck', 'retract', 'hurt', 'stagger', 'death'], lantern_moth: ['idle', 'windup', 'dive', 'hurt', 'stagger', 'death'], bone_broker: ['idle', 'walk', 'notice', 'windup', 'throw', 'hurt', 'stagger', 'death'] };
  for (const [t, names] of Object.entries(asked)) { const set = getFrameSet(t); want(names.every((n) => set.clips[n]), `${t} clips`); const m = measureCycle(t); want([...m.clips].every((n) => set.clips[n]), `${t} played a clip the art lacks: ${[...m.clips].filter((n) => !set.clips[n])}`); }
  // the strike art reaches where the AI's hitbox says the bite lands
  const sf = getFrameSet('needle_neck').clips.strike.frames[2];
  want(Math.abs(sf.meta.mouth[0] - VERB.needle_neck.reach_px) <= 4 && Math.abs(-sf.meta.mouth[1] - 23) <= 6, `strike mouth at ${sf.meta.mouth.map((v) => v.toFixed(1))} vs reach ${VERB.needle_neck.reach_px}`);
  d.push(`strike mouth ${sf.meta.mouth[0].toFixed(0)} px out (reach 64), ${(-sf.meta.mouth[1]).toFixed(0)} px up (hitbox 16-30)`);
  // props: wrath on every coin and paper frame (active hitboxes)
  for (const [n, p] of Object.entries(PROPS)) if (n !== 'joss') { let w = 0; for (const [c, cnt] of colorsOf(p.buf)) { if (WRATH_SET.has(c)) w += cnt; if (!RAMP_OF.has(c)) offPalette++; } want(w >= 3, `prop ${n} has ${w} wrath px`); }
  // control: the wrath detector must fire on a rim variant (else "no wrath in plain frames" proves nothing)
  const rf = getFrameSet('needle_neck').clips.windup.frames[3]; let cw = 0; for (const [c, cnt] of colorsOf(frameVariant(getFrameSet('needle_neck'), rf, 'rimA'))) if (WRATH_SET.has(c)) cw += cnt;
  gate('art-palette-rim-size', ok, cw === 0, `${frames} frames (${rimFrames} with rim variants): every colour on a preta ramp, <= 3 ramps each, wrath in 0 plain frames and in every rim variant (${cw} px on the needle-neck wind-up), no soul-cyan; ${d.join('; ')}`, 'the wrath detector found none on a rim variant');
  // walkers stand ON the floor: no frame has pixels more than the 1 px outline below the ground line
  {
    const below = (cr) => { const b = cr.buf.bounds(); return b.y + b.h - cr.ay; };
    let worst = 0, where = '';
    for (const t of ['needle_neck', 'bone_broker', 'bone_broker#split']) for (const c of Object.values(getFrameSet(t).clips)) c.frames.forEach((f, i) => { const v = below(f.cr); if (v > worst) { worst = v; where = `${t} ${c.name}:${i}`; } });
    // control: the eat pose painted without the floor clip dips its head through the floor
    const raw = ART.needle_neck.paint(ART.needle_neck.clips.eat.frames[0].pose, { noFloorClip: true }).fig, rb = raw.buf.bounds();
    gate('feet-on-floor', worst <= 1, rb.y + rb.h - raw.ay <= 1, `no walker frame goes more than ${worst} px (the outline) below the ground line${where ? ` (worst ${where})` : ''}; unclipped, the eat pose goes ${rb.y + rb.h - raw.ay} px under`, 'the unclipped eat pose stayed above the floor');
  }
  // deterministic art: painting a pose twice gives identical bytes
  const a1 = ART.needle_neck.paint(ART.needle_neck.clips.idle.frames[1].pose).fig.buf, a2 = ART.needle_neck.paint(ART.needle_neck.clips.idle.frames[1].pose).fig.buf, a3 = ART.needle_neck.paint(ART.needle_neck.clips.idle.frames[3].pose).fig.buf;
  const same = (x, y) => { for (let i = 0; i < x.color.length; i++) if (x.color[i] !== y.color[i] || x.data[i] !== y.data[i]) return false; return true; };
  gate('art-deterministic', same(a1, a2), same(a1, a3), 'one pose painted twice is byte-identical (colour + data); a different pose differs', 'two different poses were byte-identical');
  // animation: frame picking covers the clip, wind-up of any length shows every frame in order
  const wc = getFrameSet('bone_broker').clips.windup; const seen = []; for (let t = 0; t < 30; t++) { const i = frameIndex(wc, t, 30); if (seen[seen.length - 1] !== i) seen.push(i); }
  const mono = seen.every((v, i) => i === 0 || v > seen[i - 1]);
  gate('clip-span', mono && seen.length === wc.frames.length && frameIndex(wc, 999, 30) === wc.frames.length - 1, frameIndex(wc, 0, 30) === wc.frames.length - 1, `a 30-tick wind-up shows all ${wc.frames.length} frames in order and holds the last`, 'tick 0 already showed the last frame');
}

// ---- 10. each idle frame is closer to its OWN S6 crop than to another enemy's (silhouette IoU) ----
const REF = decodePng(readFileSync(join(ROOT, 'refs/locked/S6-preta.png')));
function refMask(rect, w, h) {
  const [rx, ry, rw, rh] = rect, m = new Uint8Array(w * h);
  // fit the crop into w x h keeping aspect (centred), background ~#c4c4c4
  const k = Math.min(w / rw, h / rh), tw = Math.max(1, Math.round(rw * k)), th = Math.max(1, Math.round(rh * k)), ox = (w - tw) >> 1, oy = h - th;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    let n = 0, c = 0;
    for (let sy = Math.floor(ry + (y * rh) / th); sy < Math.ceil(ry + ((y + 1) * rh) / th); sy += 2) for (let sx = Math.floor(rx + (x * rw) / tw); sx < Math.ceil(rx + ((x + 1) * rw) / tw); sx += 2) {
      const o = (sy * REF.w + sx) * 4; n++;
      if (Math.abs(REF.rgba[o] - 0xc4) + Math.abs(REF.rgba[o + 1] - 0xc4) + Math.abs(REF.rgba[o + 2] - 0xc4) > 70) c++;
    }
    if (c * 2 > n) m[(oy + y) * w + ox + x] = 1;
  }
  return m;
}
function iou(buf, rect) {
  const b = buf.bounds(), m = refMask(rect, b.w, b.h); let inter = 0, uni = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const a = buf.color[((b.y + y) * buf.w + b.x + x) * 4 + 3] ? 1 : 0, r = m[y * b.w + x]; if (a && r) inter++; if (a || r) uni++; }
  return uni ? inter / uni : 0;
}
{
  const types = ['needle_neck', 'lantern_moth', 'bone_broker']; const d = []; let ok = true, wrongWins = 0;
  for (const t of types) {
    const set = getFrameSet(t), [clip, fi] = ART[t].refFrames.idle, buf = set.clips[clip].frames[fi].cr.buf;
    const scores = types.map((o) => iou(buf, ART[o].refRects.idle));
    const own = scores[types.indexOf(t)], best = Math.max(...scores);
    if (own < best || own < 0.4) ok = false;
    d.push(`${t} ${scores.map((s) => s.toFixed(2)).join(' / ')}`);
    // control: this frame against a WRONG crop must not beat its own
    if (scores.some((s, i) => i !== types.indexOf(t) && s >= own)) wrongWins++;
  }
  gate('ref-silhouette-discriminates', ok, wrongWins > 0 && ok, `idle IoU vs the needle / moth / broker idle crops: ${d.join('; ')} (each highest on its own crop, >= 0.4)`, 'a wrong crop scored as well as the right one');
}

// ---- R4-fix checks (round-4 critics: combat-feel hitstun / launch / block / stuck; characters 6-11; motion 6, 7, 17) ----
{
  const hitOf = (e, o = {}) => ({ attackId: 300 + (o.n ?? 0), attackerId: 1, targetId: e.id, target: e, damage: o.damage ?? 10, flags: o.flags ?? 0, knockX: 0, knockY: 0, hitstop: 3, x: e.cx, y: e.cy });
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // a light hit stuns past the combo's 21-tick gap minus hitstop, and its push decays
  { const W = mkWorld({ playerX: 300 }); const e = W.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); W.step(5); e.onHit(hitOf(e)); const xs = [e.cx]; for (let i = 0; i < 9; i++) { W.step(1); xs.push(e.cx); }
    const first = xs[3] - xs[0], last = xs[9] - xs[6]; W.step(TUNING.hitstun_f - 9 - 1); const still = e.state === 'hurt'; W.step(3); const out = e.state !== 'hurt';
    want(still && out && TUNING.hitstun_f >= 20, `light hit: hurt for ${TUNING.hitstun_f} ticks (still ${still}, out ${out})`); want(first > last && last >= 0, `light knock decays (first 3 ticks ${first} px, last 3 ${last} px)`);
    d.push(`light hit: ${TUNING.hitstun_f}-tick stun, push ${xs[9] - xs[0]} px front-loaded (${first} then ${last} px)`); }
  // the finisher: longer stun, a bigger decaying shove, a lift; a heavy body takes neither
  { const W = mkWorld({ playerX: 300 }); const e = W.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); W.step(5); const x0 = e.cx, y0 = e.feetY; e.onHit(hitOf(e, { flags: 2 })); let minY = y0; for (let i = 0; i < 12; i++) { W.step(1); minY = Math.min(minY, e.feetY); } const dx = e.cx - x0; W.step(TUNING.hitstun_heavy_f - 12 - 1); const still = e.state === 'hurt';
    const W2 = mkWorld({ playerX: 300 }); const l = W2.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); W2.step(5); const lx0 = l.cx; l.onHit(hitOf(l)); W2.step(12); const ldx = l.cx - lx0;
    want(still && dx > ldx + 2 && minY < y0, `finisher: stun ${TUNING.hitstun_heavy_f} (still ${still}), shove ${dx} px vs light ${ldx}, lift ${y0 - minY} px`);
    d.push(`finisher (HITF.FINISHER): ${TUNING.hitstun_heavy_f}-tick stun, ${dx} px shove (light ${ldx}), ${y0 - minY} px lift`); }
  // a stuck neck stays stuck when hit, and stays x2
  { const W = mkWorld({ playerX: 300 }); const e = W.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); W.step(5); e.go('recover', 'stuck', VERB.needle_neck.stuck_f); W.step(4); const st0 = e.st; const h = hitOf(e); e.onHit(h); const h2 = hitOf(e, { n: 1 }); W.step(3); e.onHit(h2);
    want(e.state === 'recover' && e.sub === 'stuck' && e.st === st0 + 3 && h.damage === 20 && h2.damage === 20, `stuck neck hit twice: state ${e.state}/${e.sub}, timer ${e.st} (from ${st0}), damage ${h.damage}, ${h2.damage}`);
    d.push('a stuck neck keeps its state, its timer and its x2 through two hits'); }
  // a block is felt: 2 f stop, a shove, the flag for the kit; and the broker turns late
  { const W = mkWorld({ playerX: 420 }); const e = W.sys.spawn('bone_broker', 300, FLOOR_Y, { facing: 1 }); W.step(40); e.facing = 1; const x0 = e.cx; const h = hitOf(e); e.onHit(h); W.step(6);
    want(h.damage === 0 && h.hitstop === 2 && h.blocked === true && e.cx < x0, `block: damage ${h.damage}, hitstop ${h.hitstop}, moved ${e.cx - x0}`);
    e.go('approach'); W.player.x = 150; let turned = -1; for (let i = 1; i <= 40 && turned < 0; i++) { W.step(1); if (e.facing === -1) turned = i; }
    want(turned >= TUNING.bone_broker.turn_delay_f && turned <= TUNING.bone_broker.turn_delay_f + 3, `broker turned after ${turned} ticks (want ${TUNING.bone_broker.turn_delay_f})`);
    d.push(`block: 0 damage, 2 f stop, ${x0 - e.cx} px shove, hit.blocked; the broker faces a hero behind it after ${turned} ticks`); }
  // control: the R4 stun (14 ticks) is over before tick 19, so the "still stunned" probe must see it
  const Wc = mkWorld({ playerX: 300 }); const ec = Wc.sys.spawn('needle_neck', 360, FLOOR_Y, { facing: -1 }); Wc.step(5); ec.onHit(hitOf(ec)); ec.stDur = 14; Wc.step(TUNING.hitstun_f - 1);
  gate('feel-stun-launch-block', ok, ec.state === 'hurt', d.join('; '), 'a 14-tick stun still read as stunned at tick 19');
}
{
  const R = (n) => [...RAMPS['preta.' + n]], WR = [...RAMPS['ui.wrath']];
  const col = (buf, i) => (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // bone broker: cool robe, no copper, an abacus that is not a slab, one emissive at rest, both feet
  const BT = (await import('../../src/game/enemies/art/bone_broker.js')).TAG, NT = (await import('../../src/game/enemies/art/needle_neck.js')).TAG;
  const { withRim } = await import('../../src/game/enemies/art/paint.js');
  const bs = getFrameSet('bone_broker'), bf = bs.clips.idle.frames[0], cr = bf.cr, n = cr.w * cr.h;
  const smoke = new Set(R('incense_smoke')), copper = new Set(R('rust_copper'));
  let robe = 0, robeCool = 0, cu = 0, emis = 0, emisBead = 0, footN = 0, footF = 0, abacus = 0;
  for (let i = 0; i < n; i++) { if (!cr.buf.color[i * 4 + 3]) continue; const t = cr.tag[i], c = col(cr.buf, i), y = (i / cr.w) | 0;
    if (t === BT.CLOAK || t === BT.ARM) { robe++; if (smoke.has(c)) robeCool++; } if (copper.has(c)) cu++; if (cr.buf.data[i * 4 + 1] > 20) { emis++; if (t === BT.BEAD) emisBead++; }
    if (y >= cr.ay - 3 && t === BT.LEG) footN++; if (y >= cr.ay - 3 && t === BT.FAR) footF++; if (t === BT.ABACUS || t === BT.BEAD) abacus++; }
  want(robeCool / robe > 0.9 && cu === 0, `robe ${(100 * robeCool / robe).toFixed(0)}% incense_smoke, ${cu} copper px`);
  want(emisBead >= 4 && emis === emisBead, `emissive at rest: ${emis} px, ${emisBead} on beads`);
  want(footN >= 6 && footF >= 6, `feet on the bottom rows: near ${footN} px, far ${footF} px`);
  const wf = bs.clips.windup.frames[2], wcr = wf.cr, rimBuf = frameVariant(bs, wf, 'rimA');
  const magenta = (buf, c2) => { let m = 0, a = 0; for (let i = 0; i < c2.w * c2.h; i++) { const t = c2.tag[i]; if (t === BT.ABACUS || t === BT.BEAD) { a++; if (WR.includes(col(buf, i))) m++; } } return m / Math.max(1, a); };
  const mShare = magenta(rimBuf, wcr), slab = magenta(withRim(wcr, 1, new Set([BT.ABACUS, BT.BEAD])), wcr);
  want(mShare > 0.08 && mShare < 0.45, `wind-up: ${(mShare * 100).toFixed(0)}% of the abacus is wrath (beads only)`);
  d.push(`broker: robe ${(100 * robeCool / robe).toFixed(0)}% incense_smoke, 0 copper; ${emisBead} emissive bead px at rest; feet ${footN} / ${footF} px; wind-up wrath on ${(mShare * 100).toFixed(0)}% of the abacus (a filled slab reads ${(slab * 100).toFixed(0)}%)`);
  // needle-neck: pale skin on soot, a wide belly glow, a 3 px neck with a lit edge, a stuck neck that moves
  const ns = getFrameSet('needle_neck'), nf = ns.clips.idle.frames[0], ncr = nf.cr;
  const pale = new Set([...R('bone_ochre').slice(2), ...R('soot'), ...R('lantern_vermilion')]);
  let off = 0, gx0 = 1e9, gx1 = -1, glow = 0, gE = 0;
  for (let i = 0; i < ncr.w * ncr.h; i++) { if (!ncr.buf.color[i * 4 + 3]) continue; if (!pale.has(col(ncr.buf, i))) off++; if (ncr.tag[i] === NT.EMBER) { const x = i % ncr.w; gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); glow++; gE = Math.max(gE, ncr.buf.data[i * 4 + 1]); } }
  want(off <= 12, `${off} needle-neck px on the two dark bone steps (the shelf skulls' shadow; only part separations may step there)`);
  want(gx1 - gx0 + 1 >= 10 && gE >= 150, `belly glow ${gx1 - gx0 + 1} px wide, peak emissive ${gE}`);
  const sf = ns.clips.stuck.frames, s0 = sf[0].cr; let neckCols = 0, thick = 0, litTop = 0;
  for (let x = 0; x < s0.w; x++) { let c = 0, top = -1; for (let y = 0; y < s0.h; y++) if (s0.tag[y * s0.w + x] === NT.NECK) { c++; if (top < 0) top = y; } if (c) { neckCols++; if (c >= 2) thick++; if (col(s0.buf, top * s0.w + x) === R('bone_ochre')[4]) litTop++; } }
  want(thick / neckCols > 0.8 && litTop / neckCols > 0.8, `stuck neck: ${thick}/${neckCols} columns 2+ px thick, ${litTop} with a lit top`);
  const heads = sf.map((f) => Math.round(f.head[1])), spread = Math.max(...heads) - Math.min(...heads), holdTicks = Math.max(...sf.map((f) => f.ticks));
  want(spread >= 1 && holdTicks <= 4, `stuck loop: head y ${heads} (spread ${spread}), longest hold ${holdTicks} ticks`);
  const wr = ns.clips.windup.frames[3], rimN = wr.cr.rim.reduce((a, v) => a + v, 0);
  want(rimN >= 30, `wind-up rim ${rimN} px (the whole head)`);
  d.push(`needle-neck: ${off} px on dark bone (part separations), belly glow ${gx1 - gx0 + 1} px wide (${glow} px, emissive ${gE}), stuck neck ${thick}/${neckCols} columns thick with a lit top, head jitters ${spread} px in <= ${holdTicks}-tick holds, wind-up rim ${rimN} px`);
  // control: a slab-filled abacus must read as a slab, and the old belly width (8) must fail the same threshold
  gate('art-r4-reads', ok, slab < 0.45, d.join('; '), 'a wind-up with the whole abacus filled magenta measured under 45%');
}

// ---- R9: the Preta figures' pale rim --------------------------------------------------------------
{
  const { RIM_PALE } = await import('../../src/game/enemies/art/props.js');
  const { HALO } = await import('../../src/game/enemies/art/frames.js');
  const col = (buf, i) => (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
  const d = []; let ok = true; const want = (c, m) => { if (!c) { ok = false; d.push('FAILED ' + m); } };
  // the rim: on the lit side and top of every Preta enemy's idle frame, never under it, never emissive, and the elite
  // halo still covers it (the halo skips ACTOR_EMISSIVE outline pixels, so the rim must not be one)
  let fullUnder = 0;
  for (const type of ['needle_neck', 'lantern_moth', 'bone_broker']) {
    const set = getFrameSet(type), f = set.clips.idle.frames[0], cr = f.cr, el = frameVariant(set, f, 'elite');
    let rim = 0, out = 0, under = 0, emis = 0, halo = 0;
    for (let i = 0; i < cr.w * cr.h; i++) {
      if (cr.tag[i] !== 255) continue; out++;
      if (col(el, i) === HALO) halo++;
      { const x = i % cr.w, y = (i / cr.w) | 0, b = (xx, yy) => xx >= 0 && yy >= 0 && xx < cr.w && yy < cr.h && cr.tag[yy * cr.w + xx] && cr.tag[yy * cr.w + xx] !== 255; if (!b(x + 1, y) && !b(x, y + 1)) fullUnder++; }   // control: a whole-contour rim
      if (col(cr.buf, i) !== RIM_PALE) continue; rim++;
      if (cr.buf.data[i * 4 + 1] > 0) emis++;
      const x = i % cr.w, y = (i / cr.w) | 0, body = (xx, yy) => xx >= 0 && yy >= 0 && xx < cr.w && yy < cr.h && cr.tag[yy * cr.w + xx] && cr.tag[yy * cr.w + xx] !== 255;
      if (!body(x + 1, y) && !body(x, y + 1)) under++;
    }
    want(rim >= 0.3 * out && rim <= 0.75 * out, `${type}: pale rim on ${rim} of ${out} outline px (lit side and top, not the whole contour)`);
    want(under === 0 && emis === 0, `${type}: ${under} rim px off the lit side, ${emis} emissive`);
    want(halo === out, `${type}: elite halo on ${halo} of ${out} outline px`);
    d.push(`${type} rim ${rim}/${out} outline px, halo ${halo}/${out}`);
  }
  // controls: a rim round the whole contour must show pixels off the lit side
  gate('r9-preta-rim', ok, fullUnder === 0, d.join('; '), `a whole-contour rim showed ${fullUnder} px off the lit side`);
}

// ---- sheets -----------------------------------------------------------------------------------------
if (process.argv.includes('--sheets')) {
  const i = process.argv.indexOf('--sheets'), OUT = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : join(ROOT, 'out', 'enemies');
  mkdirSync(OUT, { recursive: true });
  const BG = 0x2b211d, FLOORC = 0x1b1513, S = 4;
  for (const type of ['needle_neck', 'lantern_moth', 'bone_broker']) {
    const set = getFrameSet(type), art = set.art;
    for (const mode of ['albedo', 'snapped', 'lit']) {
      const lay = Object.entries(art.strips).map(([k, [clip, idx]]) => { let l = 0, r = 0, h = 0; for (const fi of idx) { const f = set.clips[clip].frames[fi]; l = Math.max(l, f.cr.ax + 3); r = Math.max(r, f.cr.w - f.cr.ax + 3); h = Math.max(h, f.cr.ay + 4); } return { k, clip, idx, l, cw: l + r, ch: h + 4 }; });
      const refW = 46 * S;
      const Wd = Math.max(...lay.map((L) => 8 + refW + 8 + L.idx.length * (L.cw * S + 4) + 8 + L.idx.length * (L.cw + 4))) + 8, Hd = 8 + lay.reduce((a, L) => a + Math.max(L.ch * S, 2 * L.ch + 6) + 18, 0);
      const img = new Img(Wd, Hd, 0x14131a);
      let y0 = 8;
      for (const L of lay) {
        img.text(`${type} ${L.k} (${L.clip}) ${mode}  REF | 4x | 1x on dark, 1x on ref grey`, 8, y0, 0xd8d4c8);
        const yy = y0 + 12;
        img.fill(8, yy, refW, L.ch * S, 0xc4c4c4);
        if (art.refRects[L.k]) img.blitFit(REF.rgba, REF.w, art.refRects[L.k], 8, yy, refW, L.ch * S); else img.text('NO REF', 12, yy + 4, 0x6a6a6a);
        L.idx.forEach((fi, c) => {
          const f = set.clips[L.clip].frames[fi], buf = frameVariant(set, f, f.rim ? (c % 2 ? 'rimB' : 'rimA') : 'plain');
          const px = renderPreview(buf, mode, { palette: 'preta' });
          const x4 = 8 + refW + 8 + c * (L.cw * S + 4);
          img.fill(x4, yy, L.cw * S, L.ch * S, BG); img.fill(x4, yy + (L.ch - 4) * S, L.cw * S, 4 * S, FLOORC);
          img.blit(px, buf.w, buf.h, x4 + (L.l - f.cr.ax) * S, yy + (L.ch - 4 - f.cr.ay) * S, S);
          img.text(`${fi}`, x4 + 2, yy + 2, 0x8a8696, 1);
          const x1 = 8 + refW + 8 + L.idx.length * (L.cw * S + 4) + 8 + c * (L.cw + 4);
          img.fill(x1, yy, L.cw, L.ch, BG); img.fill(x1, yy + L.ch - 4, L.cw, 4, FLOORC);
          img.blit(px, buf.w, buf.h, x1 + L.l - f.cr.ax, yy + L.ch - 4 - f.cr.ay, 1);
          img.fill(x1, yy + L.ch + 6, L.cw, L.ch, 0xc4c4c4);
          img.blit(px, buf.w, buf.h, x1 + L.l - f.cr.ax, yy + L.ch + 6 + L.ch - 4 - f.cr.ay, 1);
        });
        y0 += Math.max(L.ch * S, 2 * L.ch + 6) + 18;
      }
      writeFileSync(join(OUT, `${type}-strips-${mode}.png`), encodePng(img.w, img.h, img.rgba));
    }
    // one transparent PNG per reference frame (for tools/side-by-side.mjs --diff)
    for (const [k, [clip, fi, variant]] of Object.entries(art.refFrames)) {
      const f = set.clips[clip].frames[fi];
      for (const mode of ['albedo', 'snapped']) { const buf = frameVariant(set, f, variant); writeFileSync(join(OUT, `${type}-${k}-${mode}.png`), encodePng(buf.w, buf.h, renderPreview(buf, mode, { palette: 'preta' }))); }
    }
  }
  console.log(`sheets -> ${OUT}`);
}
void pickFrame; void createHitSystem; void TEAM; void TUNING; void hex6;

console.log(failed ? `\n${failed} enemy check(s) FAILED` : '\nall enemy checks passed');
process.exit(failed ? 1 : 0);
