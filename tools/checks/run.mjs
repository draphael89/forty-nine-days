// RUN DIRECTOR checks (R5): the 49-day run (WORLD_BIBLE §5, DESIGN_LOCK `run`). Every check carries a negative control
// that must fail.
//   calendar-matches-lock   itinerary.js CALENDAR / anchors == DESIGN_LOCK run.structure + fixed_anchors_per_realm;
//                           control: a calendar with the Mask Hall one day late is caught
//   itinerary-300           300 seeds on the game's registry: valid (anchors on their days, halves, every door leads to a
//                           registered room, 1-2 doors, forks are Bright + Dull, no room two days running); controls: a moved
//                           anchor, a wrong half, a back-to-back repeat, an unregistered door, a Dull door with a boon
//   itinerary-full          300 seeds on a SYNTHETIC full registry (every role in every realm, hot / cold halves): valid,
//                           no stand-ins, every anchor holds its own role, the fork share is near 50%, Naraka's halves hold
//   itinerary-determinism   the same seed gives the same plan twice; 300 seeds give >= 290 distinct plans; seed 8 != seed 7
//   compose                 calm days hold no enemy, days 2-3 keep waves 0-1, a Bright room has one more wave, an elite
//                           reward makes an elite, mirror twice is the identity; same seed same def; control: another seed differs
//   save-resume             a run walked to day 11 through its doors, serialized, JSON'd and sanitized, rebuilds the same
//                           day, the same room def and the same tomorrow; control: a run with another seed does not
//   door-art                Bright / Dull / fixed doorways and the lattice differ measurably (light in the opening, lattice
//                           cover closed vs open); control: two Dull doors do not pass the Bright-vs-Dull test
//   run-browser             (headless) a run day plays through the real game: day 17 lands in Naraka's plan; kill the waves ->
//                           the reward light -> the cards -> the pick is carried; the doors open and lead to day 18; the run
//                           is saved and Continue resumes it on the same day with the same boons; cards freeze the room
//                           (control: without cards the hero is hurt); the same day replays to the same frame hash
//   node tools/checks/run.mjs [--node]
// Owner: RUN DIRECTOR (R5).

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOMS, RUN_METAS } from '../../src/game/rooms/index.js';
import { registryFromRooms, buildRegistry } from '../../src/game/run/templates.js';
import { buildItinerary, validateItinerary, itineraryHash, itineraryStats, CALENDAR, anchorOf, realmOfDay, halfOfDay } from '../../src/game/run/itinerary.js';
import { composeDay, mirrorDef } from '../../src/game/run/compose.js';
import { createDirector, isCalm } from '../../src/game/run/director.js';
import { newRunState, sanitizeRun, serializeRun } from '../../src/game/run/state.js';
import { paintDoor, paintLattice, DOOR } from '../../src/game/run/door_art.js';
import { runSeedFor } from '../../src/game/run/state.js';
import { decodePng } from '../png.mjs';
import { oklab } from '../../src/engine/core/math.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NODE_ONLY = process.argv.includes('--node');
let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };
const check = (n, problems, ok) => (problems.length ? fail(n, problems.slice(0, 6).join('; ')) : pass(n, ok));
const lock = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---- calendar-matches-lock -------------------------------------------------------------------------------------------
{
  const want = (cal) => {
    const out = [];
    const st = lock.run.structure;
    const realms = st.filter((r) => r.realm);
    if (lock.run.days !== cal.days) out.push(`days ${cal.days} != ${lock.run.days}`);
    if (st[0].days[0] !== cal.dive || st[st.length - 1].days[0] !== cal.knot) out.push('dive / knot days');
    realms.forEach((r, i) => {
      const c = cal.realms[i];
      if (!c || c.realm !== r.realm || c.from !== r.days[0] || c.to !== r.days[1] || c.boss !== r.boss_day || (c.transition || 0) !== (r.transition_day || 0)) out.push(`${r.realm}: ${JSON.stringify(c)}`);
    });
    const a = lock.run.fixed_anchors_per_realm;
    const num = (str) => Number(String(str).match(/realm day (\d+)/)?.[1] ?? String(str).match(/boss day - (\d+)/)?.[1]);
    if (num(a.light_shrine) !== cal.shrineRealmDay) out.push(`shrine realm day ${cal.shrineRealmDay} (lock ${num(a.light_shrine)})`);
    if (num(a.mask_hall) !== cal.maskRealmDay) out.push(`mask realm day ${cal.maskRealmDay} (lock ${num(a.mask_hall)})`);
    if (num(a.shop) !== cal.shopBeforeBoss) out.push(`shop boss - ${cal.shopBeforeBoss} (lock ${num(a.shop)})`);
    if (String(a.antechamber).match(/boss day - (\d+)/)?.[1] !== String(cal.anteBeforeBoss)) out.push('antechamber');
    if (!/50%/.test(lock.run.forks) || cal.forkChance !== 0.5) out.push(`fork chance ${cal.forkChance} (lock "${lock.run.forks}")`);
    // the lock's own named days: Mask Halls 7 / 22 / 38, shops 14 / 30 / 46, nothing on 24 but the Breaking Floor
    for (const d of [7, 22, 38]) if (anchorOf(d) !== 'mask_hall' && cal === CALENDAR) out.push(`day ${d} is '${anchorOf(d)}', the lock says a Mask Hall`);
    for (const d of [14, 30, 46]) if (anchorOf(d) !== 'shop' && cal === CALENDAR) out.push(`day ${d} is '${anchorOf(d)}', the lock says a shop`);
    if (cal === CALENDAR && anchorOf(24) !== 'transition') out.push(`day 24 is '${anchorOf(24)}'`);
    return out;
  };
  const real = want(CALENDAR);
  const ctl = want({ ...CALENDAR, maskRealmDay: 7 });
  if (!ctl.length) fail('calendar-matches-lock', 'CONTROL PASSED: a Mask Hall on realm day 7 matched the lock');
  else check('calendar-matches-lock', real, `days 1 dive / 2-16 preta (boss 16) / 17-32 naraka (24 the Breaking Floor, boss 32) / 33-48 deva (boss 48) / 49 the Knot; shrine realm day 2, Mask Hall 6 (7, 22, 38), shop boss-2 (14, 30, 46), antechamber boss-1, forks 50%: all equal to DESIGN_LOCK; control (Mask Hall a day late) caught: "${ctl[0]}"`);
}

// ---- itinerary-300 on the game's registry ----------------------------------------------------------------------------
const reg = registryFromRooms(ROOMS, RUN_METAS);
{
  const problems = [];
  let stats = { forks: 0, drawn: 0, standIns: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    const it = buildItinerary(seed, reg);
    const p = validateItinerary(it, reg, { rooms: ROOMS });
    if (p.length) problems.push(`seed ${seed}: ${p[0]}`);
    const s = itineraryStats(it); stats.forks += s.forks; stats.drawn += s.drawn; stats.standIns += s.standIns;
  }
  if (reg.problems.length) problems.push(`registry: ${reg.problems.join(', ')}`);
  // controls: each rule broken once on seed 7's plan must be reported
  const base = buildItinerary(7, reg);
  const firstDrawn = base.days.findIndex((p, d) => d > 2 && p && !p.anchor && p.options.length === 1);
  const fork = base.days.findIndex((p, d) => d > 2 && p && !p.anchor && p.options.length === 2);
  const muts = {
    'moved anchor': (it) => { it.days[7].anchor = null; it.days[8].anchor = 'mask_hall'; },
    'back-to-back repeat': (it) => { it.days[firstDrawn].options[0] = { ...it.days[firstDrawn].options[0], id: it.days[firstDrawn - 1].options[0].id, room: it.days[firstDrawn - 1].options[0].room, role: it.days[firstDrawn - 1].options[0].role }; },
    'unregistered door': (it) => { it.days[firstDrawn].options[0].room = 'nowhere'; },
    'two Bright doors': (it) => { if (fork > 0) it.days[fork].options[1].light = 'bright'; else it.days[firstDrawn].options.push({ ...it.days[firstDrawn].options[0] }); },
    'Dull door with a boon': (it) => { const p = it.days[fork > 0 ? fork : firstDrawn]; const o = p.options.find((x) => x.light === 'dull') ?? p.options[0]; o.light = 'dull'; o.reward = { type: 'boon', light: 'fire' }; },
    'no door at all': (it) => { it.days[firstDrawn].options = []; },
  };
  const missed = [];
  for (const [name, f] of Object.entries(muts)) { const it = clone(base); f(it); if (!validateItinerary(it, reg, { rooms: ROOMS }).length) missed.push(name); }
  if (missed.length) fail('itinerary-300', `CONTROL PASSED: ${missed.join(', ')} not caught`);
  else check('itinerary-300', problems, `300 seeds on the game's ${reg.all.length} templates (${Object.entries(reg.realms).map(([r, l]) => `${r} ${l.length}`).join(', ')}) all valid; forks ${(stats.forks / stats.drawn * 100).toFixed(0)}% of drawn days; ${stats.standIns} stand-in rooms flagged (realms without their own rooms yet); controls caught: ${Object.keys(muts).join(', ')}`);
}

// ---- itinerary-full on a synthetic full registry ---------------------------------------------------------------------
/** a minimal valid room def per (realm, kind, half) */
function fakeDef(id, realm, kind, half) {
  return { format: 1, id, realm, kind, half, legend: { '#': { kind: 'solid', mat: 'stone' } }, tiles: Array.from({ length: 23 }, (_, y) => (y >= 20 ? '#'.repeat(40) : '.'.repeat(40))), markers: [{ type: 'spawn', id: 'start', x: 3, y: 20 }] };
}
const FULL = (() => {
  const rooms = {};
  const add = (realm, kind, n, half = 'both') => { for (let i = 0; i < n; i++) { const id = `${realm}_${kind}_${half}_${i}`; rooms[`${realm}/${id}`] = fakeDef(id, realm, kind, half); } };
  for (const realm of ['preta', 'deva']) { add(realm, 'combat', 4); add(realm, 'traversal', 2); add(realm, 'elite', 1); add(realm, 'shop', 1); add(realm, 'rest', 1); add(realm, 'light_shrine', 1); add(realm, 'mask_hall', 1); add(realm, 'antechamber', 1); add(realm, 'offering', 1); add(realm, 'boss', 1); }
  add('naraka', 'combat', 3, 'hot'); add('naraka', 'combat', 3, 'cold'); add('naraka', 'vertical', 1, 'hot'); add('naraka', 'elite', 1, 'hot'); add('naraka', 'elite', 1, 'cold');
  add('naraka', 'shop', 1, 'cold'); add('naraka', 'rest', 1, 'cold'); add('naraka', 'light_shrine', 1, 'hot'); add('naraka', 'mask_hall', 1, 'hot'); add('naraka', 'antechamber', 1, 'cold');
  add('naraka', 'transition', 1, 'both'); add('naraka', 'boss', 1, 'cold'); add('naraka', 'offering', 1, 'both');
  add('wheel', 'final_boss', 1);
  return rooms;
})();
{
  const freg = registryFromRooms(FULL, {});
  const problems = [];
  let forks = 0, drawn = 0, standIns = 0;
  const anchorRole = { light_shrine: 'light_shrine', mask_hall: 'mask_hall', shop: 'shop', antechamber: 'antechamber', boss: 'boss', transition: 'transition', knot: 'final_boss' };
  for (let seed = 1; seed <= 300; seed++) {
    const it = buildItinerary(seed, freg);
    const p = validateItinerary(it, freg, { rooms: FULL });
    if (p.length) { problems.push(`seed ${seed}: ${p[0]}`); continue; }
    const s = itineraryStats(it); forks += s.forks; drawn += s.drawn; standIns += s.standIns;
    for (let d = 2; d <= 49; d++) {
      const day = it.days[d], a = day.anchor;
      if (a && anchorRole[a] && day.options[0].role !== anchorRole[a]) problems.push(`seed ${seed} day ${d}: the ${a} anchor holds a ${day.options[0].role}`);
      const h = halfOfDay(d);
      for (const o of day.options) { const t = freg.byKey[o.room]; if (h && h !== 'both' && t.half !== 'both' && t.half !== h) problems.push(`seed ${seed} day ${d}: ${t.half} room in the ${h} half`); if (t.realm !== realmOfDay(d)) problems.push(`seed ${seed} day ${d}: ${t.realm} room on a ${realmOfDay(d)} day`); }
    }
  }
  const share = forks / Math.max(1, drawn);
  if (share < 0.35 || share > 0.65) problems.push(`fork share ${(share * 100).toFixed(0)}% (lock: about 50%)`);
  if (standIns) problems.push(`${standIns} stand-ins on a full registry`);
  // control: the same registry with Naraka's hot rooms relabelled cold must break the halves (validated against the true halves)
  const it7 = buildItinerary(7, freg);
  const bad = clone(it7); const hot = bad.days.findIndex((p, d) => d >= 18 && d <= 23 && p && !p.anchor);
  const coldKey = Object.keys(FULL).find((k) => k.startsWith('naraka/') && FULL[k].half === 'cold' && FULL[k].kind === 'combat');
  bad.days[hot].options[0] = { ...bad.days[hot].options[0], room: coldKey, id: FULL[coldKey].id };
  const ctl = validateItinerary(bad, freg, { rooms: FULL });
  if (!ctl.some((m) => /half/.test(m))) fail('itinerary-full', `CONTROL PASSED: a cold room on hot day ${hot} was not caught (${ctl.join('; ')})`);
  else check('itinerary-full', problems, `300 seeds on a synthetic full registry (${freg.all.length} templates: every role in every realm, Naraka hot / cold): all valid, every anchor holds its own role, 0 stand-ins, halves and realms respected, forks ${(share * 100).toFixed(0)}% of drawn days; control (a cold room on hot day ${hot}) caught: "${ctl.find((m) => /half/.test(m))}"`);
}

// ---- itinerary-determinism ----------------------------------------------------------------------------------------------
{
  const problems = [], hashes = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const a = itineraryHash(buildItinerary(seed, reg)), b = itineraryHash(buildItinerary(seed, registryFromRooms(ROOMS, RUN_METAS)));
    if (a !== b) problems.push(`seed ${seed}: ${a} != ${b}`);
    hashes.add(a);
  }
  // template order must not matter: the same rooms registered in reverse insertion order plan the same run
  const rev = Object.fromEntries(Object.entries(ROOMS).reverse());
  if (itineraryHash(buildItinerary(7, registryFromRooms(rev, RUN_METAS))) !== itineraryHash(buildItinerary(7, reg))) problems.push('the registry insertion order changed the plan');
  const h7 = itineraryHash(buildItinerary(7, reg)), h8 = itineraryHash(buildItinerary(8, reg));
  if (hashes.size < 290) problems.push(`only ${hashes.size} distinct plans in 300 seeds`);
  if (h7 === h8) fail('itinerary-determinism', 'CONTROL PASSED: seeds 7 and 8 planned the same run');
  else check('itinerary-determinism', problems, `every seed plans the same run twice (and with the registry built in reverse order); ${hashes.size} distinct plans in 300 seeds; control: seed 7 ${h7} != seed 8 ${h8}`);
}

// ---- compose ----------------------------------------------------------------------------------------------------------------
{
  const problems = [];
  const def = ROOMS.lantern_street, isFlyer = (t) => t === 'lantern_moth';
  const waves = (d) => { let w = -1; for (const m of d.markers) if (m.type === 'enemy') w = Math.max(w, m.wave ?? 0); return w; };
  const enemies = (d) => d.markers.filter((m) => m.type === 'enemy');
  const op = (light, type, extra = {}) => ({ light, role: 'fight', reward: { type, ...extra }, mirror: false });
  const calm = composeDay(def, { light: 'fixed', role: 'shop', reward: { type: 'shop' } }, { day: 14, seed: 5, calm: true, isFlyer });
  if (enemies(calm).length) problems.push(`a calm day holds ${enemies(calm).length} enemies`);
  const early = composeDay(def, op('dull', 'joss'), { day: 2, seed: 5, calm: false, isFlyer });
  if (waves(early) > 1) problems.push(`day 2 keeps wave ${waves(early)}`);
  const late = composeDay(def, op('dull', 'joss'), { day: 9, seed: 5, calm: false, isFlyer });
  const bright = composeDay(def, op('bright', 'boon', { light: 'fire' }), { day: 9, seed: 5, calm: false, isFlyer });
  if (waves(bright) !== waves(late) + 1) problems.push(`a Bright room has waves 0..${waves(bright)}, its Dull twin 0..${waves(late)}`);
  const elite = composeDay(def, op('bright', 'elite', { light: 'sky', trait: 'swift' }), { day: 9, seed: 5, calm: false, isFlyer });
  const el = enemies(elite).filter((m) => m.elite);
  if (el.length !== 1 || el[0].trait !== 'swift' || (el[0].wave ?? 0) !== waves(elite)) problems.push(`elite day: ${JSON.stringify(el)}`);
  // flyers stay flyers, walkers stay walkers
  const orig = enemies(def), re = enemies(late);
  for (let i = 0; i < Math.min(orig.length, re.length); i++) if (isFlyer(orig[i].enemy) !== isFlyer(re[i].enemy)) problems.push(`marker ${i} ${orig[i].enemy} -> ${re[i].enemy}`);
  const mm = mirrorDef(mirrorDef(def));
  if (JSON.stringify(mm.tiles) !== JSON.stringify(def.tiles) || JSON.stringify(mm.markers.map((m) => [m.x, m.side ?? null])) !== JSON.stringify(def.markers.map((m) => [m.x, m.side ?? null]))) problems.push('mirror twice is not the identity');
  const m1 = mirrorDef(def), dE = m1.markers.find((m) => m.type === 'door' && m.id === 'east');
  if (dE.side !== 'left' || dE.x !== 0) problems.push(`mirrored east door: side ${dE.side} x ${dE.x}`);
  const again = composeDay(def, op('dull', 'joss'), { day: 9, seed: 5, calm: false, isFlyer });
  if (JSON.stringify(again) !== JSON.stringify(late)) problems.push('the same seed composed a different day');
  if (def.markers.some((m) => m.elite)) problems.push('compose changed the template def');
  const ctl = composeDay(def, op('dull', 'joss'), { day: 9, seed: 6, calm: false, isFlyer });
  if (JSON.stringify(ctl.markers) === JSON.stringify(late.markers)) fail('compose', 'CONTROL PASSED: another seed re-rolled nothing');
  else check('compose', problems, `lantern_street: calm day 0 enemies; day 2 waves 0..${waves(early)}; day 9 Dull 0..${waves(late)}, Bright 0..${waves(bright)}; elite (swift) on the last wave; flyers stay flyers; mirror twice = identity, east door -> left; template untouched; same seed same def, seed 6 re-rolls differently (control)`);
}

// ---- save-resume ------------------------------------------------------------------------------------------------------------
{
  const problems = [];
  const dir = createDirector(ROOMS, { metas: RUN_METAS });
  const walk = (seed) => {
    const run = newRunState(100, { seed });
    dir.enterDay(run, 2, 0);
    for (let d = 3; d <= 11; d++) { const opts = dir.plan(run.seed).days[d].options; dir.enterDay(run, d, opts.length - 1); }
    run.boons.push({ id: 'kindling_strike', rarity: 'rare', light: 'fire', slot: 'attack' }); run.joss = 140; run.hp = 61; run.today.phase = 'reward';
    return run;
  };
  const run = walk(4242);
  const resumed = sanitizeRun(JSON.parse(JSON.stringify(serializeRun(run))));
  const sig = (r) => { const c = dir.compose(r, { isFlyer: (t) => t === 'lantern_moth' }); return JSON.stringify({ key: c.key, seed: c.seed, markers: c.def.markers, doors: dir.doors(r).map((o) => [o.room, o.light, o.reward.type]) }); };
  for (const k of ['seed', 'day', 'option', 'room', 'realm', 'hp', 'joss', 'pull', 'path']) if (JSON.stringify(resumed?.[k]) !== JSON.stringify(run[k])) problems.push(`${k}: ${JSON.stringify(resumed?.[k])} != ${JSON.stringify(run[k])}`);
  if (JSON.stringify(resumed.boons) !== JSON.stringify(run.boons) || resumed.today.phase !== 'reward') problems.push('boons or the day phase were not carried');
  if (sig(resumed) !== sig(run)) problems.push('the resumed day composes a different room or tomorrow');
  const pullWant = run.path.reduce((n, k, d) => n + (d >= 2 && dir.plan(run.seed).days[d].options[k]?.light === 'dull' ? 1 : 0), 0);
  if (run.pull !== pullWant) problems.push(`Pull ${run.pull}, the Dull doors taken ${pullWant}`);
  const other = walk(4243);
  if (sig(other) === sig(run) && other.room === run.room) fail('save-resume', 'CONTROL PASSED: a run of another seed rebuilt the same day');
  else check('save-resume', problems, `a seed-4242 run walked to day ${run.day} (${run.room}, path ${run.path.slice(2).join('')}, Pull ${run.pull}) survives serialize -> JSON -> sanitize: same day, door, hp, Joss, boons, phase, and the same composed room and tomorrow's doors; control: seed 4243 differs`);
}

// ---- door-art -----------------------------------------------------------------------------------------------------------------
{
  const problems = [];
  const [ox0, oy0, ox1, oy1] = DOOR.open;
  /** mean (luma x emissive) over the opening */
  const glow = (b) => { let s = 0, n = 0; for (let y = oy0; y < oy1; y++) for (let x = ox0; x < ox1; x++) { const i = (y * b.w + x) * 4; if (!b.color[i + 3]) continue; const l = 0.299 * b.color[i] + 0.587 * b.color[i + 1] + 0.114 * b.color[i + 2]; s += l * (b.data[i + 1] / 255); n++; } return n ? s / n : 0; };
  const cover = (b) => { let c = 0, n = 0; for (let y = oy0; y < oy1; y++) for (let x = ox0; x < ox1; x++) { n++; if (b.color[(y * b.w + x) * 4 + 3]) c++; } return c / n; };
  const rows = [];
  for (const set of ['preta', 'naraka', 'deva', 'wheel']) {
    const B = glow(paintDoor(set, 'bright', 'ui.light_fire_red', 'boon', 0)), D = glow(paintDoor(set, 'dull', 'ui.hp_red', 'heal', 0)), F = glow(paintDoor(set, 'fixed', 'ui.light_earth_yellow', 'shop', 0));
    if (!(B > 2.2 * D)) problems.push(`${set}: Bright ${B.toFixed(0)} is not well above Dull ${D.toFixed(0)}`);
    if (!(F > D && F < B * 1.05)) problems.push(`${set}: fixed ${F.toFixed(0)} not between Dull ${D.toFixed(0)} and Bright ${B.toFixed(0)}`);
    const shut = cover(paintLattice(set, 0)), open = cover(paintLattice(set, 52));
    if (shut < 0.25 || open > 0.01) problems.push(`${set}: lattice covers ${(shut * 100).toFixed(0)}% shut, ${(open * 100).toFixed(0)}% open`);
    rows.push(`${set} B ${B.toFixed(0)} / F ${F.toFixed(0)} / D ${D.toFixed(0)}, lattice ${(shut * 100).toFixed(0)}% -> ${(open * 100).toFixed(0)}%`);
  }
  const d1 = glow(paintDoor('preta', 'dull', 'ui.hp_red', 'heal', 0)), d2 = glow(paintDoor('preta', 'dull', 'ui.pickup_pearl', 'joss', 0));
  if (Math.max(d1, d2) > 2.2 * Math.min(d1, d2)) fail('door-art', `CONTROL PASSED: two Dull doors (${d1.toFixed(0)} / ${d2.toFixed(0)}) differ like Bright and Dull`);
  else check('door-art', problems, `${rows.join('; ')}; control: two Dull doors ${d1.toFixed(0)} / ${d2.toFixed(0)} do not pass the Bright test`);
}

// ---- run-browser ----------------------------------------------------------------------------------------------------------------
if (!NODE_ONLY) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const server = await startServer({ quiet: true });
  try {
    await withBrowser({ gpu: 'swiftshader', width: 1280, height: 720 }, async (page) => {
      const boot = async (q, keep = false) => {
        await page.goto(`${server.url}index.html?paused=1&mute=1&seed=7&${q}`);
        await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
        if (!keep) await page.eval('(localStorage.removeItem("fortynine.save"), true)');
      };
      const ev = (js) => page.eval(js);
      const info = async () => JSON.parse(await ev('JSON.stringify(__game.info())'));
      const step = (n) => ev(`(__game.step(${n}), true)`);
      const tap = async (k, n = 1) => { await ev(`__game.input.tap('${k}')`); await step(n); };
      const errors = [];
      // 1. a run day: day 17 lands in Naraka's plan
      await boot('scene=room&day=17&save=0');
      await step(4);
      let i = await info();
      const p1 = [];
      if (i.scene !== 'room' || i.run?.day !== 17 || i.run?.realm !== 'naraka') p1.push(`day 17: scene ${i.scene} day ${i.run?.day} realm ${i.run?.realm}`);
      if (i.run?.room !== i.run?.plan?.today?.room || i.room !== i.run?.plan?.today?.room.split('/').pop()) p1.push(`room ${i.room} is not the plan's ${i.run?.plan?.today?.room}`);
      if (!i.shell.play.run) p1.push('the play scene does not run the day');
      // 2. the fight -> the reward -> the cards -> the pick -> the doors -> day 18
      const want = i.run?.plan?.today?.reward;
      let n = 0;
      for (; n < 10 && (await info()).shell.play.run?.phase === 'fight'; n++) { await ev("__game.cheat('kill-all')"); await step(70); }
      i = await info();
      const phaseAfter = i.shell.play.run?.phase;
      if (phaseAfter !== 'reward' && phaseAfter !== 'open') p1.push(`after ${n} kill-alls the day is '${phaseAfter}'`);
      const boons0 = i.run.boons.length, merit0 = i.run.merit;
      if (phaseAfter === 'reward') {
        await ev("__game.cheat('warp', 'reward')"); await step(2);
        await tap('interact', 2);
        i = await info();
        if (i.shell.play.choice?.open) { await tap('interact', 2); i = await info(); }
      }
      if (i.shell.play.run?.phase !== 'open') p1.push(`the reward (${want}) did not open the doors (phase ${i.shell.play.run?.phase}, choice ${JSON.stringify(i.shell.play.choice)})`);
      if ((want === 'boon' || want === 'elite') && i.run.boons.length !== boons0 + 1) p1.push(`a ${want} reward left ${i.run.boons.length} boons (was ${boons0})`);
      if (!(i.run.merit >= merit0)) p1.push('Merit went down');
      const doors = i.shell.play.run.doors;
      const k = doors.length - 1;
      await step(50);
      await ev(`__game.cheat('warp', 'door${k}')`); await step(2); await tap('interact', 1); await step(40);
      i = await info();
      if (i.run.day !== 18 || i.run.room !== doors[k].room || i.run.option !== k) p1.push(`door ${k} led to day ${i.run.day} ${i.run.room} option ${i.run.option} (want 18 ${doors[k].room})`);
      check('run-day-flow', p1, `day 17 = ${i.run?.realm} plan; ${n} kill-all(s) -> '${phaseAfter}' -> ${want} taken -> ${doors.length} door(s) (${doors.map((d) => `${d.light} ${d.reward}`).join(' / ')}) -> door ${k} -> day 18 ${i.run.room}`);

      // 3. save / Continue resumes mid-run: a boon day (from the plan) is won and its boon taken; a reload + Continue resumes
      //    the same day, door, Joss and boon with the day 'open' and no second grant; a fresh save does not offer it (control)
      {
        const p = [];
        const plan = createDirector(ROOMS, { metas: RUN_METAS }).plan(runSeedFor(7, 0));
        let bd = 0, bk = 0;
        for (let d = 3; d < 48 && !bd; d++) plan.days[d].options.forEach((o, k) => { if (!bd && o.reward.type === 'boon' && o.light === 'bright') { bd = d; bk = k; } });
        await boot(`scene=room&day=${bd}`);                                // main.js passes no `option`: the cheat picks the door
        await ev(`__game.cheat('day', ${bd}, ${bk})`); await step(4);
        await ev("__game.cheat('hud', { joss: 77 })"); await step(2);
        let a = await info();
        for (let t = 0; t < 10 && a.shell.play.run?.phase === 'fight'; t++) { await ev("__game.cheat('kill-all')"); await step(70); a = await info(); }
        // R10: false Joss stays where it fell and burns on touch. On this day one lies on the light itself, so the warp drops
        // the hero onto it and the burn eats the press: wait out the hurt lock and take the light again.
        let burned = 0;
        if (a.shell.play.run?.phase === 'reward') {
          const hp0 = a.player.hp;
          await ev("__game.cheat('warp', 'reward')"); await step(2); await tap('interact', 2); a = await info();
          if (!a.shell.play.choice?.open && a.player.hp < hp0) { burned = hp0 - a.player.hp; await step(60); await ev("__game.cheat('warp', 'reward')"); await step(2); await tap('interact', 2); a = await info(); }
          if (a.shell.play.choice?.open) await tap('interact', 2);
        }
        await step(4);
        a = await info();
        if (a.run.boons.length !== 1 || a.shell.play.run?.phase !== 'open') p.push(`day ${bd}: the boon was not taken (${JSON.stringify(a.run.boons)}, ${a.shell.play.run?.phase})`);
        await boot('scene=title', true); await step(30);
        const t0 = await info();
        if (!t0.shell.title.canContinue || t0.shell.title.item !== 'CONTINUE' && t0.shell.title.sel !== 0) p.push(`the title offers no Continue (${JSON.stringify(t0.shell.title)})`);
        await tap('interact', 1); await step(60);
        let b = await info();
        for (const key of ['day', 'room', 'seed', 'option', 'joss', 'pull']) if (JSON.stringify(b.run?.[key]) !== JSON.stringify(a.run?.[key])) p.push(`${key}: ${JSON.stringify(b.run?.[key])} after Continue, ${JSON.stringify(a.run?.[key])} before`);
        if (JSON.stringify(b.run?.boons) !== JSON.stringify(a.run?.boons)) p.push(`boons ${JSON.stringify(b.run?.boons)} != ${JSON.stringify(a.run?.boons)}`);
        if (b.scene !== 'room' || b.shell.play.run?.phase !== 'open' || b.enemies.length) p.push(`Continue led to '${b.scene}', phase ${b.shell.play.run?.phase}, ${b.enemies.length} enemies (a won day must stay won)`);
        await ev("__game.cheat('warp', 'reward')"); await step(2); await tap('interact', 2); b = await info();
        if (b.shell.play.choice?.open || b.run.boons.length !== 1) p.push('the resumed day granted its boon again');
        await ev('(localStorage.removeItem("fortynine.save"), true)');
        await boot('scene=title', true); await step(30);
        const c = await info();
        if (c.shell.title.canContinue) fail('run-save-resume', 'CONTROL PASSED: a wiped save still offers Continue');
        else check('run-save-resume', p, `day ${a.run.day} ${a.run.room} won, boon [${a.run.boons.join(', ')}] taken${burned ? ` (a false coin on the light burned ${burned} first)` : ''} (Joss ${a.run.joss}, Pull ${a.run.pull}); a reload + Continue resumes day ${b.run?.day} ${b.run?.room} 'open' with the same seed, door, Joss and boon, no enemies, no second grant; control: a wiped save offers no Continue`);
      }

      // 3b. the rest heals once per DAY (round-4 bug): the rest card heals, the censer after it does not; control: the card's heal is seen
      {
        const p = [];
        const plan = createDirector(ROOMS, { metas: RUN_METAS }).plan(runSeedFor(7, 0));
        let rd = 0, rk = 0;
        for (let d = 3; d < 48 && !rd; d++) plan.days[d].options.forEach((o, k) => { if (!rd && o.reward.type === 'rest') { rd = d; rk = k; } });
        if (!rd) fail('run-rest-once', 'no rest day in the plan of seed 7');
        else {
          await boot(`scene=room&day=${rd}&save=0`); await ev(`__game.cheat('day', ${rd}, ${rk})`); await step(4);
          await ev("__game.cheat('hp', 20)"); await step(1);
          await ev("__game.cheat('warp', 'reward')"); await step(2);
          const h0 = (await info()).player.hp;
          await tap('interact', 2); let j = await info();
          const cards = j.shell.play.choice?.open; if (cards) await tap('interact', 2);
          const h1 = (await info()).player.hp;
          for (let n = 0; n < 3; n++) { await step(30); await ev("__game.cheat('warp', 'rest:censer')"); await step(2); await tap('interact', 2); j = await info(); if (j.shell.play.choice?.open) { await tap('interact', 2); } }
          const h2 = (await info()).player.hp;
          if (!(h1 > h0)) fail('run-rest-once', `CONTROL: the rest card did not heal (hp ${h0} -> ${h1}, cards ${cards}, room ${j.room})`);
          else check('run-rest-once', h2 === h1 ? [] : [`three more presses at the censer healed ${h1} -> ${h2}`], `day ${rd} ${j.room}: rest card hp ${h0} -> ${h1}; three more presses at the censer: ${h2}`);
        }
      }

      // 4. the cards freeze the room (control: without the cards the hero is hurt)
      {
        const run = async (cards) => {
          await boot('scene=room&day=5&save=0'); await step(4);
          const e = (await info()).enemies.find((x) => x.type === 'needle_neck') ?? (await info()).enemies[0];
          if (!e) return { skip: true };
          await ev(`__game.cheat('teleport', ${Math.round(e.x - 20)}, ${Math.round(e.y)})`); await step(1);
          if (cards) { await ev("__game.cheat('boon-offer', 'fire')"); await step(1); }
          const h0 = (await info()).player.hp; await step(400); const j = await info();
          return { h0, h1: j.player.hp, open: j.shell.play.choice?.open };
        };
        const a = await run(true), c = await run(false);
        if (a.skip || c.skip) fail('run-cards-freeze', 'no enemy on day 5 to stand beside');
        else if (c.h1 >= c.h0) fail('run-cards-freeze', `CONTROL PASSED: 400 ticks beside an enemy without cards cost nothing (${c.h0} -> ${c.h1})`);
        else check('run-cards-freeze', a.h1 === a.h0 && a.open ? [] : [`with the cards open hp ${a.h0} -> ${a.h1} (open ${a.open})`], `400 ticks beside an enemy under the cards: hp ${a.h0} -> ${a.h1}; control without cards ${c.h0} -> ${c.h1}`);
      }

      // 5. determinism: the same day twice -> the same frame hash; seed 8 differs
      {
        const h = async (seed) => { await page.goto(`${server.url}index.html?paused=1&mute=1&save=0&seed=${seed}&scene=room&day=20`); await page.waitFor('window.__game && window.__game.ready', 'boot', 60000); await step(90); return ev("__game.hash('final')"); };
        const a = await h(7), b = await h(7), c = await h(8);
        if (a === c) fail('run-determinism', `CONTROL PASSED: seed 8 rendered day 20 like seed 7 (${a})`);
        else check('run-determinism', a === b ? [] : [`two boots of seed 7 day 20: ${a} != ${b}`], `day 20 hashes ${a} twice; seed 8 ${c}`);
      }
      // 6. reserved hues (LOCK 3.2 / 3.5): an open Bright doorway of every Light, the reward light, nohud, hero and enemies masked:
      //    zero #ffffff and zero soul-cyan-band px (envframe's rule). Control: one planted #ffffff px is counted.
      {
        const hue = (r, g, b) => { const L = oklab(r, g, b); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
        const CY = hue(0x7f, 0xf6, 0xff)[0], dHue = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
        const count = (img, masks) => { let cy = 0, wh = 0, at = ''; for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { if (masks.some(([mx, my, mw, mh]) => x >= mx && x < mx + mw && y >= my && y < my + mh)) continue; const o = (y * img.w + x) * 4, r = img.rgba[o], g = img.rgba[o + 1], b = img.rgba[o + 2]; if (r === 255 && g === 255 && b === 255) { wh++; if (!at) at = `#ffffff at ${x},${y}`; continue; } const q = hue(r, g, b); if (q[1] > 0.06 && dHue(q[0], CY) < 35) { cy++; if (!at) at = `cyan-band at ${x},${y}`; } } return { cy, wh, at }; };
        const dir = createDirector(ROOMS, { metas: RUN_METAS }), plan = dir.plan(runSeedFor(7, 0));
        /** light -> a day whose doors (tomorrow's options) hold a Bright door of that Light */
        const want = {};
        for (let d = 2; d < 49; d++) for (const o of plan.days[d + 1]?.options ?? []) if (o.light === 'bright' && o.reward.light && !(o.reward.light in want)) want[o.reward.light] = d;
        const p = [], notes = [];
        let ctl = 0;
        for (const [light, day] of Object.entries(want)) {
          await page.goto(`${server.url}index.html?paused=1&mute=1&save=0&seed=7&nohud=1&god=1&scene=room&day=${day}`);
          await page.waitFor('window.__game && window.__game.ready', 'boot', 60000);
          await step(4);
          let j = await info();
          for (let n = 0; n < 10 && j.shell.play.run?.phase === 'fight'; n++) { await ev("__game.cheat('kill-all')"); await step(70); j = await info(); }
          if (j.shell.play.run?.phase === 'reward') { await ev("__game.cheat('warp', 'reward')"); await step(2); await tap('interact', 2); j = await info(); if (j.shell.play.choice?.open) await tap('interact', 2); }
          const k = (await info()).shell.play.run.doors.findIndex((d) => d.light === 'bright');
          await ev(`__game.cheat('warp', 'door${Math.max(0, k)}')`); await ev("__game.input.hold('left')"); await step(24); await ev("__game.input.release('left')"); await step(70);
          j = await info();
          const img = decodePng(Buffer.from(String(await ev('__game.capture("final")')).split(',')[1], 'base64'));
          const sx = (wx) => Math.round(wx - j.cam.x), sy = (wy) => Math.round(wy - j.cam.y);
          const masks = [[sx(j.player.x) - 44, sy(j.player.y) - 24, 100, 72], [sx(j.player.x) - 44, sy(j.player.y) + 30, 100, 80], ...(j.enemies ?? []).map((e) => [sx(e.x) - 40, sy(e.y) - 40, 100, 100])];
          const door = j.shell.play.run.doors[Math.max(0, k)], onScreen = door && sx(door.x) > 0 && sx(door.x) < 640;
          // only the run's own art is judged here: the box round each doorway (rays included), not the room's paint
          const boxes = j.shell.play.run.doors.map((d) => [sx(d.x) - 40, sy(d.y) - 96, 80, 104]);
          const inBox = (img2) => { const c2 = { ...img2, rgba: Uint8Array.from(img2.rgba) }; for (let y = 0; y < img2.h; y++) for (let x = 0; x < img2.w; x++) if (!boxes.some(([bx, by, bw, bh]) => x >= bx && x < bx + bw && y >= by && y < by + bh)) { const o = (y * img2.w + x) * 4; c2.rgba[o] = c2.rgba[o + 1] = c2.rgba[o + 2] = 0; } return c2; };
          const r = count(inBox(img), masks);
          notes.push(`${light} (day ${day}, ${j.room}${onScreen ? '' : ', door OFF screen'}) white ${r.wh} cyan ${r.cy}`);
          if (!onScreen) p.push(`${light}: the Bright door is not on screen`);
          if (r.wh || r.cy) p.push(`${light} day ${day}: ${r.wh} #ffffff, ${r.cy} soul-cyan px outside the hero (${r.at})`);
          const pl = inBox(img), bx0 = Math.max(0, Math.min(639, boxes[0][0] + 2)), by0 = Math.max(0, Math.min(359, boxes[0][1] + 2)), o = (by0 * img.w + bx0) * 4; pl.rgba[o] = pl.rgba[o + 1] = pl.rgba[o + 2] = 255;
          if (count(pl, masks).wh > r.wh) ctl++;
        }
        if (Object.keys(want).length < 4) p.push(`only ${Object.keys(want).length} Lights have a Bright door in the plan`);
        if (ctl !== Object.keys(want).length) fail('run-reserved', `CONTROL PASSED: a planted #ffffff went uncounted in ${Object.keys(want).length - ctl} frame(s)`);
        else check('run-reserved', p, `${notes.join('; ')}; planted-white control counted in every frame`);
      }
      const errs = JSON.parse(await ev('JSON.stringify(window.__bootErrors ?? [])').catch(() => '[]'));
      if (errs.length) errors.push(...errs);
    });
  } catch (err) { fail('run-browser', String(err?.stack ?? err)); }
  finally { await server.close?.(); }
}
console.log(failed ? `run: ${failed} check(s) failed` : 'run: all checks passed');
process.exit(failed ? 1 : 0);
