// PRETA BOSS checks: the Mother of Hunger (src/game/bosses/mother_of_hunger) and her arena, plus a rendered-frame
// reserved-hue gate for every R5 preta room. Owner: PRETA BOSS + ROOMS builder (R5).
//   node tools/checks/preta_boss.mjs            (add --node to skip the browser frames)
// Every check that stands for something seen carries a negative control that must fail.
//
//   mother-data-matches-lock   MOTHER_DATA === DESIGN_LOCK bosses.mother_of_hunger, field by field   (control: a mutated copy)
//   mother-verbs-match-lock    every VERB number appears in the lock's prose or WORLD_BIBLE §6.1       (control: a fake number)
//   mother-telegraphs          in simulation every wind-up lasts its lock telegraph_ms (>= 0.35 s) before any of its hitboxes
//                              goes live; Endless Gulp is the one passive pull, with no hitbox        (control: a 12-tick log)
//   mother-rim-discipline      wrath magenta (rims, the belly's wrath, a jaw's bulge) only in wind-ups and live strikes
//                                                                                                     (control: a rim forced on at rest)
//   mother-phases              phase 2 starts on the hit that crosses 66 %, phase 3 on the one that crosses 33 %, each with a
//                              'boss:phase' event and a light change; a Gulp heal back over 66 % never reverts the phase
//                                                                                                     (control: phaseOf alone would revert)
//   mother-ai-cycles           a full simulated fight: every phase draws every one of its own attacks, the P3 pull runs,
//                              she staggers under pressure, the defeat plays rooster -> freed -> gone and the room clears
//                                                                                                     (control: a fight with no damage never leaves P1)
//   mother-letgo               the P3 counter: Let Go 50 (or all you carry) stops her 2 s at x1.5; less is refused; P1 refuses
//   mother-determinism         two runs, same seed: identical digests every 30 ticks; seed 8 differs   (control)
//   mother-art                 every painted frame and piece uses preta palette colours only, no #000000, no cyan; wrath only in
//                              rim variants; head 120 x 100 and hands 64 x 80 boxes                    (control: planted pixels)
//   larder-arena               40 x 23, kind boss, camera lock, her belly painted on the back plane      (control: un-hooked bake)
//   r5-frames-reserved         (browser) the five R5 rooms rendered final: zero soul-cyan-band and zero #ffffff pixels outside
//                              the hero and actors                                                     (controls: unmasked hero, planted white)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createEvents } from '../../src/engine/core/events.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { createHitSystem } from '../../src/engine/phys/hitbox.js';
import { paletteFor, PALETTE_SETS, RAMPS } from '../../src/engine/art/palette.js';
import { PixelBuf } from '../../src/engine/art/pixelbuf.js';
import { LAYER } from '../../src/engine/render/layers.js';
import { createPlayerBody } from '../../src/game/player/controller.js';
import { createMotherOfHunger, PHASE_ATTACKS } from '../../src/game/bosses/mother_of_hunger/brain.js';
import { MOTHER_DATA, VERB, TUNING, ARENA, tgTicks, TELEGRAPH_MIN_TICKS } from '../../src/game/bosses/mother_of_hunger/data.js';
import { paintHead, paintHand, paintBell, paintJaw, paintRooster, paintSmall, paintCoin, paintMote, paintEmber, paintGrain, paintBelly, HEAD_POSES, HAND_POSES } from '../../src/game/bosses/mother_of_hunger/art.js';
import { withRim } from '../../src/game/enemies/art/paint.js';
import { PRETA_ROOMS } from '../../src/game/rooms/preta/index.js';
import { buildRoom } from '../../src/game/art/preta/dev/compose.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const BIBLE = readFileSync(join(ROOT, 'docs/design/WORLD_BIBLE.md'), 'utf8');
let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };

// ---- a simulated fight -------------------------------------------------------------------------------------
const ARENA_ROOM = parseRoom(PRETA_ROOMS.mothers_larder);
/**
 * @param {{ seed?: number, ticks?: number, dmg?: number, every?: number, letGoAt?: number, onTick?: Function }} o
 */
function fight(o = {}) {
  const ev = createEvents(), log = [];
  let tick = 0;
  for (const n of ['telegraph', 'boss:phase', 'kill', 'shake', 'sfx']) ev.on(n, (a, b, c, d) => log.push({ n, a, b, c, d, t: tick }));
  ev.on('x:boss', (a, b, c, d) => { if (a !== 'hp') log.push({ n: 'x:boss', a, b, c, d, t: tick }); });
  // a recording hit system: which attack ids had boxes on which ticks
  const hits = createHitSystem({ events: null }), boxes = [];
  const realHitbox = hits.hitbox.bind(hits);
  hits.hitbox = (attackId, owner, ...rest) => { boxes.push({ t: tick, attackId, owner }); return realHitbox(attackId, owner, ...rest); };
  const boss = createMotherOfHunger({ events: ev, hits, seed: o.seed ?? 7 });
  boss.reset(ARENA_ROOM.map, { seed: o.seed ?? 7, tick: 0 });
  const P = createPlayerBody(90, ARENA.FLOOR); P.hp = 1e6; P.maxHp = 1e6; P.id = 1; P.joss = 200;
  const trace = [], rims = [];
  const N = o.ticks ?? 60 * 300;
  for (; tick < N && boss.mode !== 'gone' && !(o.until && o.until(boss)); tick++) {
    // the hero wanders the floor in long strides (deterministic)
    const tx = 60 + (((tick / 240) | 0) * 137) % 520;
    if (Math.abs(P.x - tx) > 3) P.moveX(ARENA_ROOM.map, Math.sign(tx - P.x) * 2);
    hits.beginTick();
    hits.hurtbox(1, 1, P.x, P.y, P.w, P.h, P);
    boss.update(1 / 60, tick, { map: ARENA_ROOM.map, player: P, wallet: P });
    boss.submit(hits); hits.resolve(); boss.afterResolve(hits);
    if (P.iframes > 0) P.iframes--;
    if (o.dmg && tick % (o.every ?? 40) === 0 && !boss.invulnerable()) boss.partHit(boss.head, { damage: o.dmg, flags: 0, blocked: false, hitstop: 0 });
    if (o.letGoAt !== undefined && tick === o.letGoAt) o.onLetGo?.(boss);
    o.onTick?.(boss, tick, P);
    const anyRim = boss.head.rim || boss.handL.rim || boss.handR.rim || boss.bellyWrath > 0;
    if (anyRim) rims.push({ t: tick, mode: boss.mode, atk: boss.atk });
    if (tick % 30 === 0) trace.push(boss.digest());
  }
  return { boss, log, boxes, trace, rims, ticks: tick, P };
}

// ---- 1. data matches the lock ---------------------------------------------------------------------------------
{
  const want = LOCK.bosses.mother_of_hunger;
  const diff = (a, b, path = '') => {
    if (typeof a !== typeof b) return [`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`];
    if (a && typeof a === 'object') { const keys = new Set([...Object.keys(a), ...Object.keys(b)]); return [...keys].flatMap((k) => diff(a[k], b[k], `${path}.${k}`)); }
    return a === b ? [] : [`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`];
  };
  const d = diff(JSON.parse(JSON.stringify(MOTHER_DATA)), want);
  const mutated = JSON.parse(JSON.stringify(MOTHER_DATA)); mutated.phases[1].attacks[0].telegraph_ms = 700;
  const dc = diff(mutated, want);
  if (d.length) fail('mother-data-matches-lock', d.slice(0, 5).join('; '));
  else if (!dc.length) fail('mother-data-matches-lock', 'CONTROL PASSED: a mutated telegraph was not caught');
  else pass('mother-data-matches-lock', `MOTHER_DATA equals DESIGN_LOCK bosses.mother_of_hunger (hp 1800, 3 phases, 8 attacks, transition 90 f); mutated-telegraph control caught`);
}

// ---- 2. verbs ---------------------------------------------------------------------------------------------------
{
  const prose = JSON.stringify(LOCK.bosses.mother_of_hunger) + '\n' + BIBLE.slice(BIBLE.indexOf('**Boss: Mother of Hunger**'), BIBLE.indexOf('### 6.2'));
  const has = (v) => new RegExp(`(^|[^0-9.])${String(v).replace('.', '\\.')}([^0-9]|$)`).test(prose);
  const missing = Object.entries(VERB).filter(([, v]) => !has(v)).map(([k, v]) => `${k}=${v}`);
  if (missing.length) fail('mother-verbs-match-lock', `not in the lock / bible prose: ${missing.join(', ')}`);
  else if (has(73.5)) fail('mother-verbs-match-lock', 'CONTROL PASSED: a fake number 73.5 was found in the prose');
  else pass('mother-verbs-match-lock', `${Object.keys(VERB).length} prose numbers found (pull 60 px/s for 90 f, heal 1%, 12 coins, 8 s dark, 40 px/s, Let Go 50 / 2 s / x1.5); fake-number control absent`);
}

// ---- 3 + 4 + 6. one full fight feeds telegraphs, rims and the cycle --------------------------------------------------
const FULL = fight({ dmg: 22, every: 36 });
{
  // telegraph -> first live hitbox of that attack, per attack instance
  const OWN = { hand_slam: [961, 962], bell_drop: [967, 966], coin_rain: [963], furnace_arc: [964], starving_bites: [965] };
  const SFX2ID = { mother_hand_slam: 'hand_slam', mother_gulp: 'gulp_vortex', mother_coin_rain: 'coin_rain', mother_bell_drop: 'bell_drop', mother_furnace_arc: 'furnace_arc', mother_gorge: 'gorge', mother_bites: 'starving_bites' };
  const measure = (log, boxes) => {
    const gaps = [];
    for (const e of log.filter((l) => l.n === 'telegraph' && l.a === 960)) {   // the head's telegraphs (each later jaw tells on its own id, its own wind-up)
      const id = SFX2ID[e.b]; if (!id) continue;
      if (e.c < TELEGRAPH_MIN_TICKS) gaps.push({ id, gap: e.c, why: 'announced' });
      const own = OWN[id];
      if (own) { const first = boxes.find((b) => b.t > e.t && own.includes(b.owner)); if (first && first.t - e.t < TELEGRAPH_MIN_TICKS) gaps.push({ id, gap: first.t - e.t, why: 'first box' }); if (first) gaps.push({ id, gap: first.t - e.t, ok: true }); }
    }
    return gaps;
  };
  const g = measure(FULL.log, FULL.boxes), bad = g.filter((x) => !x.ok), okN = g.filter((x) => x.ok);
  const lockBad = Object.keys(SFX2ID).map((k) => SFX2ID[k]).filter((id) => tgTicks(id) < TELEGRAPH_MIN_TICKS || tgTicks(id) < Math.ceil(MOTHER_DATA.phases.flatMap((p) => p.attacks).find((a) => a.name.toLowerCase().replace(' ', '_') === id || (id === 'gulp_vortex' && a.name === 'Gulp Vortex'))?.telegraph_ms * 60 / 1000 - 1e-9));
  // Endless Gulp: no telegraph, no hitbox owner
  const endless = tgTicks('endless_gulp') === 0;
  const ctl = measure([{ n: 'telegraph', a: 960, b: 'mother_hand_slam', c: 12, t: 0 }], [{ t: 12, owner: 961 }]).filter((x) => !x.ok);
  if (bad.length) fail('mother-telegraphs', bad.slice(0, 4).map((x) => `${x.id} ${x.why} after ${x.gap} ticks`).join('; '));
  else if (lockBad.length) fail('mother-telegraphs', `wind-up shorter than its lock telegraph_ms: ${lockBad.join(', ')}`);
  else if (!endless) fail('mother-telegraphs', 'Endless Gulp should be the passive pull with 0 telegraph');
  else if (!ctl.length) fail('mother-telegraphs', 'CONTROL PASSED: a 12-tick wind-up was accepted');
  else pass('mother-telegraphs', `${okN.length} strikes measured: shortest gap telegraph -> first live box ${Math.min(...okN.map((x) => x.gap))} ticks (floor ${TELEGRAPH_MIN_TICKS}); every wind-up >= its lock ms; Endless Gulp passive; 12-tick control caught`);
}
{
  const ok = (r) => r.mode === 'windup' || r.mode === 'active';
  const bad = FULL.rims.filter((r) => !ok(r));
  const ctl = [{ t: 1, mode: 'recover', atk: 'hand_slam' }].filter((r) => !ok(r));
  if (bad.length) fail('mother-rim-discipline', `wrath shown outside a wind-up / strike: ${bad.slice(0, 4).map((r) => `${r.atk}@${r.t} (${r.mode})`).join(', ')}`);
  else if (!FULL.rims.length) fail('mother-rim-discipline', 'no wrath rim was ever shown (the tells are missing)');
  else if (!ctl.length) fail('mother-rim-discipline', 'CONTROL PASSED: a rim in recover was accepted');
  else pass('mother-rim-discipline', `${FULL.rims.length} rimmed ticks, all in wind-ups or live strikes; forced-rim-at-rest control caught`);
}

// ---- 5. phases ----------------------------------------------------------------------------------------------------
{
  const bad = [];
  const hpAt = [];
  const f = fight({ dmg: 30, every: 30, onTick: (b, t) => { if (b.stats.phaseAt[1] === t || b.stats.phaseAt[2] === t) hpAt.push([t, b.hp / b.maxHp * 100, b.phase]); } });
  const ev = f.log.filter((l) => l.n === 'boss:phase').map((l) => l.b);
  if (ev.join() !== '2,3') bad.push(`boss:phase events ${ev.join() || 'none'} (want 2,3)`);
  for (const [t, pct, ph] of hpAt) { const lo = ph === 1 ? 66 : 33; if (pct > lo || pct < lo - 30 / 18 - 0.01) bad.push(`phase ${ph + 1} began at ${pct.toFixed(1)}% (tick ${t}); the hit that crosses ${lo}% must start it`); }
  // light: phase 3 drops the room to lamplight
  const p3 = fight({ dmg: 30, every: 30, ticks: f.boss.stats.phaseAt[2] + 140 });
  if (!(p3.boss.lightK < 0.6)) bad.push(`P3 room light factor ${p3.boss.lightK.toFixed(2)} (want lamplight < 0.6)`);
  // monotonic: a heal back over 66% in phase 2 keeps phase 2
  const m = fight({ dmg: 30, every: 30, ticks: f.boss.stats.phaseAt[1] + 5 });
  const B = m.boss; B.hp = Math.round(B.maxHp * 0.8);
  const stays = B.phase === 1, naive = B.phaseOf(B.hp) === 0;
  if (!stays) bad.push('a heal above 66% reverted her to phase 1');
  if (bad.length) fail('mother-phases', bad.join('; '));
  else if (!naive) fail('mother-phases', 'CONTROL PASSED: phaseOf(80%) did not report phase 1, so the monotonic test proves nothing');
  else pass('mother-phases', `phase 2 at ${hpAt[0][1].toFixed(1)}%, phase 3 at ${hpAt[1][1].toFixed(1)}% (each on the crossing hit), events 2,3, P3 light ${p3.boss.lightK.toFixed(2)}; a heal to 80% keeps phase 2 (phaseOf alone would say 1)`);
}

// ---- 6. AI cycles -------------------------------------------------------------------------------------------------------
{
  const f = FULL, bad = [];
  const usedIn = [new Set(), new Set(), new Set()];
  let ph = 0;
  for (const l of f.log) { if (l.n === 'boss:phase') ph = l.b - 1; if (l.n === 'telegraph' && l.a === 960) usedIn[ph].add(l.b); }
  const want = [['mother_hand_slam', 'mother_gulp', 'mother_coin_rain'], ['mother_bell_drop', 'mother_furnace_arc', 'mother_gorge'], ['mother_bites']];
  want.forEach((w, i) => { for (const id of w) if (!usedIn[i].has(id)) bad.push(`phase ${i + 1} never used ${id}`); });
  let pulled = false;
  fight({ dmg: 30, every: 30, onTick: (b) => { if (b.phase === 2 && b.mode === 'idle' && b.pull === VERB.endless_pull_px_s) pulled = true; } });
  if (!pulled) bad.push('the Endless Gulp pull (40 px/s) never ran in phase 3');
  if (f.boss.mode !== 'gone') bad.push(`the fight did not end (mode ${f.boss.mode} after ${f.ticks} ticks)`);
  const seq = f.log.filter((l) => l.n === 'x:boss').map((l) => l.a);
  for (const k of ['start', 'defeat', 'rooster', 'freed']) if (!seq.includes(k)) bad.push(`no 'x:boss' ${k}`);
  if (!f.log.some((l) => l.n === 'kill')) bad.push('no kill event (the freed-soul sound)');
  if (!f.boss.stats.staggers) bad.push('she never staggered under sustained damage');
  if (f.boss.alive() !== 0) bad.push('alive() is still 1 after the defeat');
  const idle = fight({ ticks: 60 * 90 });
  const idlePhases = new Set(idle.log.filter((l) => l.n === 'boss:phase').map((l) => l.b));
  if (bad.length) fail('mother-ai-cycles', bad.join('; '));
  else if (idlePhases.size) fail('mother-ai-cycles', 'CONTROL PASSED: a fight with no damage still changed phase');
  else pass('mother-ai-cycles', `full fight ${f.ticks} ticks: P1 ${[...usedIn[0]].join(' ')} · P2 ${[...usedIn[1]].join(' ')} · P3 ${[...usedIn[2]].join(' ')}; P3 pull 40 px/s; ${f.boss.stats.staggers} staggers; ${JSON.stringify(f.boss.stats.attacks)}; defeat start -> rooster -> freed -> gone; no-damage control stays in P1`);
}

// ---- 7. Let Go -----------------------------------------------------------------------------------------------------------
{
  const bad = [];
  const toP3 = (b) => b.phase === 2 && b.mode === 'idle';
  const atP3 = fight({ dmg: 30, every: 30, until: toP3 });
  const b = atP3.boss;
  if (!toP3(b)) bad.push(`setup: not idle in phase 3 (phase ${b.phase + 1}, mode ${b.mode})`);
  const refuse = b.letGo(20, 200), accept = b.letGo(VERB.letgo_joss, 200);
  if (refuse) bad.push('Let Go 20 while carrying 200 was accepted');
  if (!accept) bad.push(`Let Go ${VERB.letgo_joss} in phase 3 was refused (mode ${b.mode})`);
  if (b.mode !== 'slump' || b.dur !== VERB.letgo_stop_s * 60) bad.push(`after Let Go: mode ${b.mode}, ${b.dur} ticks (want slump, ${VERB.letgo_stop_s * 60})`);
  const hp0 = b.hp, hit = { damage: 20, flags: 0 }; b.partHit(b.head, hit);
  if (hit.damage !== 30 || b.hp !== hp0 - 30) bad.push(`a 20 hit in the slump dealt ${hit.damage} (want x${VERB.letgo_mult} = 30)`);
  const all = fight({ dmg: 30, every: 30, until: toP3 }).boss;
  if (!all.letGo(12, 12)) bad.push('Let Go of everything carried (12 of 12) was refused');
  const early = fight({ ticks: 200 }).boss;
  if (bad.length) fail('mother-letgo', bad.join('; '));
  else if (early.letGo(VERB.letgo_joss, 200)) fail('mother-letgo', 'CONTROL PASSED: Let Go was accepted in phase 1');
  else pass('mother-letgo', `P3: 20 of 200 refused, 50 accepted -> slump ${VERB.letgo_stop_s * 60} ticks at x${VERB.letgo_mult}; all-you-carry (12 of 12) accepted; phase-1 control refused`);
}

// ---- 8. determinism ---------------------------------------------------------------------------------------------------------
{
  const a = fight({ dmg: 22, every: 36 }), b = fight({ dmg: 22, every: 36 }), c = fight({ seed: 8, dmg: 22, every: 36 });
  const same = a.trace.length === b.trace.length && a.trace.every((h, i) => h === b.trace[i]);
  const differs = a.trace.some((h, i) => h !== c.trace[i]) || a.trace.length !== c.trace.length;
  if (!same) fail('mother-determinism', `two seed-7 runs diverge at sample ${a.trace.findIndex((h, i) => h !== b.trace[i])}`);
  else if (!differs) fail('mother-determinism', 'CONTROL PASSED: seed 8 replayed seed 7 exactly');
  else pass('mother-determinism', `${a.trace.length} digests (every 30 ticks, ${a.ticks} ticks) identical across two runs; seed-8 control differs`);
}

// ---- 9. art ---------------------------------------------------------------------------------------------------------------------
{
  const allowed = new Set(paletteFor('preta')), cyan = new Set(PALETTE_SETS.hero.soul_cyan), wrath = new Set(RAMPS['ui.wrath']);
  const scan = (buf, name, rimOk = false) => {
    const out = [];
    for (let i = 0; i < buf.w * buf.h; i++) {
      if (!buf.color[i * 4 + 3]) continue;
      const v = (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
      if (!allowed.has(v)) out.push(`${name}: off-palette #${v.toString(16).padStart(6, '0')}`);
      else if (v === 0) out.push(`${name}: #000000`);
      else if (cyan.has(v)) out.push(`${name}: soul-cyan`);
      else if (wrath.has(v) && !rimOk) out.push(`${name}: wrath outside a rim variant`);
    }
    return out;
  };
  const bad = [];
  const heads = HEAD_POSES.map((p) => [p, paintHead(p)]), hands = HAND_POSES.map((p) => [p, paintHand(p)]);
  for (const [p, f] of heads) { bad.push(...scan(f.buf, `head ${p}`)); bad.push(...scan(withRim(f, 1), `head ${p} rim`, true)); if (f.w - 6 !== MOTHER_DATA.size_px.head[0] || f.h - 6 !== MOTHER_DATA.size_px.head[1]) bad.push(`head box ${f.w - 6}x${f.h - 6}`); }
  for (const [p, f] of hands) { bad.push(...scan(f.buf, `hand ${p}`)); bad.push(...scan(withRim(f, 1), `hand ${p} rim`, true)); if (f.w - 6 !== MOTHER_DATA.size_px.hands[0] || f.h - 6 !== MOTHER_DATA.size_px.hands[1]) bad.push(`hand box ${f.w - 6}x${f.h - 6}`); }
  for (const [n, b] of [['bell', paintBell().buf], ['jaw', paintJaw().buf], ['rooster', paintRooster(0).buf], ['small', paintSmall('eat').buf], ['coin', paintCoin(0)], ['mote', paintMote(0)], ['ember', paintEmber(0)], ['burn', paintEmber(2)], ['grain', paintGrain()]]) bad.push(...scan(b, n));
  const belly = new PixelBuf(ARENA.W, ARENA.H); paintBelly(belly, ARENA.BELLY, 7); bad.push(...scan(belly, 'belly'));
  // the head must read: covered share of the 120 x 100 box, and a rim exists on the wind-up head (the tell is visible)
  const rest = heads[0][1], cov = rest.buf.bounds();
  if (!cov || cov.w < 100 || cov.h < 90) bad.push(`head silhouette ${cov?.w}x${cov?.h} (want about the 120 x 100 box)`);
  if (!heads[1][1].rim.some((v) => v)) bad.push('the gape head has no rim pixels');
  const ctlB = paintBell().buf; ctlB.set(10, 20, 0x123456, 132, 1, 0); ctlB.set(11, 20, RAMPS['ui.wrath'][2], 132, 1, 0);
  const ctl = scan(ctlB, 'ctl');
  if (bad.length) fail('mother-art', [...new Set(bad)].slice(0, 6).join('; '));
  else if (ctl.length < 2) fail('mother-art', 'CONTROL PASSED: a planted off-palette / wrath pixel was not caught');
  else pass('mother-art', `${HEAD_POSES.length} head and ${HAND_POSES.length} hand poses (+ rim variants), bell, jaw, rooster, small preta, coin, mote, ember, grain and the belly: preta palette only, no black, no cyan, wrath only in rims; head ${cov.w}x${cov.h}; planted control caught`);
}

// ---- 10. arena ---------------------------------------------------------------------------------------------------------------------
{
  const bad = [], r = ARENA_ROOM;
  if (r.w !== 40 || r.h !== 23 || r.def.kind !== 'boss') bad.push(`arena ${r.w}x${r.h} kind ${r.def.kind}`);
  if (!r.markers.some((m) => m.type === 'camera' && m.mode === 'lock')) bad.push('no camera lock marker');
  if (!r.spawns.start) bad.push('no start spawn');
  const B = ARENA.BELLY;
  const share = (built) => { const back = built.baked.layers.find((L) => L.layer === LAYER.BACK).buf; let n = 0, t = 0; for (let y = B.top + 30; y < B.base - 10; y += 2) for (let x = B.x0 + 40; x < B.x1 - 40; x += 2) { t++; if (back.covered(x, y)) n++; } return n / t; };
  const s = share(buildRoom(PRETA_ROOMS.mothers_larder, 7));
  const c = share(buildRoom({ ...PRETA_ROOMS.mothers_larder, hooks: { bake: PRETA_ROOMS.lantern_street.hooks.bake } }, 7));
  if (s < 0.9) bad.push(`the belly covers ${(s * 100).toFixed(0)}% of its box on the back plane`);
  if (bad.length) fail('larder-arena', bad.join('; '));
  else if (c > 0.5) fail('larder-arena', `CONTROL PASSED: the bake without her belly still covers ${(c * 100).toFixed(0)}%`);
  else pass('larder-arena', `40x23 boss room, camera locked, belly covers ${(s * 100).toFixed(0)}% of its box (control without the belly ${(c * 100).toFixed(0)}%)`);
}

// ---- 11. rendered frames (browser) ----------------------------------------------------------------------------------------------------
if (!process.argv.includes('--node')) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const { decodePng } = await import('../png.mjs');
  const { oklab } = await import('../../src/engine/core/math.js');
  const hue = (r, g, b) => { const L = oklab(r, g, b); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
  const CY = hue(0x7f, 0xf6, 0xff)[0], dH = (a, b) => Math.abs(((a - b + 540) % 360) - 180), cache = new Map();
  const reserved = (img, masks) => {
    let cyan = 0, white = 0, at = '';
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      if (masks.some(([mx, my, mw, mh]) => x >= mx && x < mx + mw && y >= my && y < my + mh)) continue;
      const o = (y * img.w + x) * 4, k = (img.rgba[o] << 16) | (img.rgba[o + 1] << 8) | img.rgba[o + 2];
      if (k === 0xffffff) { white++; if (!at) at = `#ffffff at ${x},${y}`; continue; }
      let q = cache.get(k); if (!q) { q = hue(img.rgba[o], img.rgba[o + 1], img.rgba[o + 2]); cache.set(k, q); }
      if (q[1] > 0.06 && dH(q[0], CY) < 35) { cyan++; if (!at) at = `#${k.toString(16).padStart(6, '0')} at ${x},${y}`; }
    }
    return { cyan, white, at };
  };
  const Q = 'paused=1&nohud=1&save=0&mute=1&god=1&seed=7';
  const FRAMES = [['mirage_fountain_court', 'x=120', 12], ['bone_market', '', 12], ['preta_light_shrine', 'x=200', 12], ['preta_mask_hall', 'x=200', 12], ['mothers_larder', '', 40]];
  const server = await startServer({ quiet: true });
  const problems = [], notes = [];
  let ctlCyan = 0, ctlWhite = 0;
  try {
    for (const [room, q, steps] of FRAMES) {
      await withBrowser({ gpu: 'swiftshader' }, async (page) => {
        await page.goto(`${server.url}index.html?${Q}&scene=room&room=${room}${q ? '&' + q : ''}`);
        await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
        await page.eval(`(__game.step(${steps}), true)`);
        const info = await page.eval('__game.info()');
        const img = decodePng(Buffer.from(String(await page.eval('__game.capture("final")')).split(',')[1], 'base64'));
        const cam = info.cam, sx = (wx) => Math.round(wx - cam.x), sy = (wy) => Math.round(wy - cam.y);
        const masks = [[sx(info.player.x) - 44, sy(info.player.y) - 24, 100, 72], ...(info.enemies ?? []).map((e) => [sx(e.x) - 40, sy(e.y) - 40, 100, 100])];
        const r = reserved(img, masks);
        notes.push(`${room}: cyan ${r.cyan}, white ${r.white}`);
        if (r.cyan || r.white) problems.push(`${room}: ${r.cyan} soul-cyan-band px, ${r.white} #ffffff px outside the actors (first: ${r.at})`);
        const hc = reserved(img, masks.slice(1)).cyan; ctlCyan += hc > 0 ? 1 : 0; notes.push(`(${room} hero cyan ${hc})`);
        const planted = { w: img.w, h: img.h, rgba: Uint8Array.from(img.rgba) }; planted.rgba.set([255, 255, 255, 255], (8 * img.w + 320) * 4);
        ctlWhite += reserved(planted, masks).white > 0 ? 1 : 0;
      });
    }
  } finally { await server.close?.(); }
  if (ctlCyan !== FRAMES.length) fail('r5-frames-reserved', `CONTROL PASSED: with the hero unmasked only ${ctlCyan} of ${FRAMES.length} frames counted its cyan (${notes.join('; ')})`);
  else if (ctlWhite !== FRAMES.length) fail('r5-frames-reserved', 'CONTROL PASSED: a planted #ffffff went uncounted');
  else if (problems.length) fail('r5-frames-reserved', problems.join('; '));
  else pass('r5-frames-reserved', `${notes.join('; ')}; unmasked-hero and planted-white controls trip in all ${FRAMES.length} frames`);
}

if (failed) { console.log(`preta_boss: ${failed} check(s) failed`); process.exit(1); }
console.log('preta_boss: all checks passed');
process.exit(0);
