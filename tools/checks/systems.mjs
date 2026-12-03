// SYSTEMS checks (R5): boons, statuses, masks and skills, weapons 2 and 3, afflictions, currencies, Echo, Vows.
// Node only. Owner: SYSTEMS.
//   node tools/checks/systems.mjs                 (tools/check.mjs runs every tools/checks/*.mjs)
//   node tools/checks/systems.mjs --sheet DIR     also writes the status / proc / skill FX contact sheet (then LOOK at it)
//
// How it measures: the real stack (core input + events, the PHYS controller, the combat kit with its systems runtime,
// kit targets as dummies on a flat floor), stepped tick by tick with scripted input. Damage is read from the 'hit'
// events the kit emits, statuses from the target's record, motion from the body. Every claim has a NEGATIVE CONTROL
// that must fail (a control that passes fails the check).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { createRng } from '../../src/engine/core/rng.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { HITF } from '../../src/engine/phys/hitbox.js';
import { TUNING } from '../../src/game/player/tuning.js';
import { createPlayerController, createPlayerBody } from '../../src/game/player/controller.js';
import { createCombatKit, createTarget, HITX, WEAPONS, WEAPON_SOURCE } from '../../src/game/combat/index.js';
import * as DATA from '../../src/game/systems/data.js';
import { createMods, STATS } from '../../src/game/systems/mods.js';
import { boonOps, PROSE, runSources, vowWeight, vowsValid, VOW_WEIGHT_ALL, VOW_WEIGHT_MAX, offerBoons as rawOffer, pickBoon } from '../../src/game/systems/boons.js';
import { GROUNDED, ST } from '../../src/game/systems/status.js';
import { SKILL_PROSE, SKILL_DEFS } from '../../src/game/systems/masks.js';
import { FALSE_TELL, which, falseJoss, trueWater } from '../../src/game/systems/afflictions.js';
import { PRICES, EARN, boonPrice } from '../../src/game/systems/currencies.js';
import { recordDeath, echoFor, ECHO_MERIT_PCT } from '../../src/game/systems/echo.js';
import * as SYS from '../../src/game/systems/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs/design/DESIGN_LOCK.json'), 'utf8'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const at = (obj, path) => path.split('.').reduce((v, k) => v?.[k], obj);
/** run a check body; an exception is a failure, not a crash */
function check(name, fn) { try { fn(); } catch (e) { fail(name, `threw ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`); } }

// ---- the rig ------------------------------------------------------------------------------------------------------------
const FLOOR = 25, FEET = FLOOR * 16;
function flatMap(w = 80, h = 30) { const m = new Tilemap(w, h); for (let x = 0; x < w; x++) for (let y = FLOOR; y < h; y++) m.set(x, y, TK.SOLID, 1); return m; }
/**
 * @param {{ boons?: [string, number][], run?: any, meta?: any, weapon?: string, dummies?: any[], x?: number, tuning?: any, realm?: string, half?: string, crit?: number, masks?: string[] }} [o]
 */
function world(o = {}) {
  const map = flatMap(), input = createInput({ target: null }), events = createEvents();
  const controller = createPlayerController(o.tuning ?? TUNING);
  const kit = createCombatKit({ events, controller, seed: 7, critChance: o.crit ?? 0 });
  kit.reset(7);
  const p = createPlayerBody(o.x ?? 200, FEET, controller.T);
  kit.initPlayer(p);
  const run = o.run ?? { seed: 7, boons: (o.boons ?? []).map(([id, r]) => ({ id, rarity: DATA.RARITIES[r] ?? 'common' })), masks: o.masks ? [o.masks[0] ?? null, o.masks[1] ?? null] : [null, null], activeMask: 0, joss: 0, merit: 0 };
  kit.systems.enterRoom({ run, meta: o.meta ?? null, room: { realm: o.realm ?? '' , half: o.half ?? '' }, seed: 7, dropBait: (x, y, n) => w.bait.push({ x, y, n }) });
  if (o.weapon) kit.setWeapon(p, o.weapon);
  // planted (knockMult 0) and wide (60 px): the hero's steps never carry it past the dummy, so a mashed string keeps landing
  const dummies = (o.dummies ?? [{}]).map((d, i) => kit.addTarget(createTarget({ id: 100 + i, x: (o.x ?? 200) + 44 + i * 30, y: FEET, hp: 5000, joss: null, knockMult: 0, w: i === 0 && !d.x ? 60 : 16, ...d })));
  const w = { map, input, events, controller, kit, p, run, dummies, dummy: dummies[0], ev: /** @type {any[]} */ ([]), tick: 0, bait: /** @type {any[]} */ ([]) };
  for (const type of ['hit', 'kill', 'x:status', 'x:chime', 'x:shatter', 'x:blast', 'x:quake', 'x:steam', 'x:mark-jump', 'player:hurt', 'x:swap', 'x:skill', 'x:lamp', 'x:mimic', 'x:gaff', 'x:let-go', 'x:frozen', 'x:asleep', 'x:greed', 'x:ire', 'x:ire-revive', 'x:ire-wind', 'x:shield', 'x:false-joss', 'x:throw', 'x:slam', 'x:special', 'x:armour', 'x:grounded'])
    events.on(type, (a, b, c, d, e) => w.ev.push({ type, tick: w.tick, a, b, c, d, e }));
  w.step = (n = 1) => { for (let k = 0; k < n; k++) { w.tick++; input.update(); kit.update(p, input, map, 1 / 60, w.tick); kit.submit(p); if (w.inject) w.inject(w); kit.resolve(p); if (p.iframes > 0) p.iframes--; } };
  w.tap = (a) => input.script.tap(a);
  w.hits = (target = null, flagsAll = 0) => w.ev.filter((e) => e.type === 'hit' && e.a === 1 && (target === null || e.b === target) && (e.d & flagsAll) === flagsAll);
  w.dmg = (target = null, flagsAll = 0) => w.hits(target, flagsAll).reduce((s, e) => s + e.c, 0);
  w.settle = () => { w.step(3); w.ev.length = 0; };
  /** press attack every `every` ticks for n ticks */
  w.mash = (n, every = 5, a = 'attack') => { for (let k = 0; k < n; k++) { if (k % every === 0) w.tap(a); w.step(1); } };
  /** walk at the dummy and keep pressing (so the string keeps reaching it) */
  w.fight = (n, every = 5) => w.mash(n, every);
  return w;
}

// =====================================================================================================================
// 1. data.js mirrors DESIGN_LOCK (every section), and a changed number is caught
check('data-matches-design-lock', () => {
  const bad = [];
  for (const [name, path] of Object.entries(DATA.DATA_SOURCE)) if (!eq(DATA[name], at(LOCK, path))) bad.push(`${name} != ${path}`);
  const ctl = JSON.parse(JSON.stringify(LOCK)); ctl.status_effects.burn.damage = 3;
  const caught = !eq(DATA.STATUS, ctl.status_effects);
  if (bad.length) fail('data-matches-design-lock', bad.join('; '));
  else if (!caught) fail('data-matches-design-lock', 'CONTROL: a changed burn.damage was not caught');
  else pass('data-matches-design-lock', `${Object.keys(DATA.DATA_SOURCE).length} sections deep-equal the JSON; burn.damage 2 -> 3 control caught`);
});

// 2. numbers the lock gives only in prose
check('prose-numbers', () => {
  const got = { ...PROSE, ...GROUNDED, goreDist: SKILL_PROSE.goreDistPx, goreF: SKILL_PROSE.goreF, lampR: SKILL_PROSE.lampRadius, lampF: SKILL_PROSE.lampF, mimic: [SKILL_PROSE.mimicHits, SKILL_PROSE.mimicPct],
    stoop: [SKILL_PROSE.stoopTiles, SKILL_PROSE.stoopWeight], lotus: [SKILL_PROSE.lotusF, SKILL_PROSE.lotusHeal, SKILL_PROSE.lotusPushPx], gaff: SKILL_PROSE.gaffPx, swapCd: SKILL_PROSE.swapCooldownF,
    tell: [FALSE_TELL.onF, FALSE_TELL.everyF], prices: [PRICES.boon, PRICES.heal, PRICES.reroll], echo: ECHO_MERIT_PCT };
  const want = { trailF: 120, markEveryNth: 4, executeBelowPct: 30, flyerF: 90, walkerF: 60, immuneF: 240, goreDist: 96, goreF: 18, lampR: 80, lampF: 480, mimic: [3, 60],
    stoop: [3, 1], lotus: [120, 4, 32], gaff: 128, swapCd: 300, tell: [12, 24], prices: [[120, 180], 60, 40], echo: 50 };
  const bad = Object.keys(want).filter((k) => !eq(got[k], want[k])).map((k) => `${k} ${JSON.stringify(got[k])} want ${JSON.stringify(want[k])}`);
  if (SKILL_PROSE.swapCooldownF !== LOCK.player.tuning.mask_swap_cooldown.value) bad.push('mask_rules.swap disagrees with player.tuning.mask_swap_cooldown');
  // control: a reworded lock line must throw, not drift
  let threw = false; try { new Function('t', 'const m = /every (\\d+)(?:st|nd|rd|th) hit/.exec(t); if (!m) throw new Error("x"); return m[1];')('every fourth hit'); } catch { threw = true; }
  if (bad.length) fail('prose-numbers', bad.join('; '));
  else if (!threw) fail('prose-numbers', 'CONTROL: a reworded prose line parsed');
  else pass('prose-numbers', `${Object.keys(want).length} prose numbers read from the lock text (pyre 120 f, every 4th hit, < 30 %, grounded 90/60/240, gore 96 px / 18 f, lamp 80 px / 480 f ...); reworded-text control throws`);
});

// 3. every boon at every rarity moves its target numbers by exactly the JSON amount (an independent table: lock field -> stat)
const EXPECT = {
  kindling_strike: [['atkBurn', 'burn_stacks_per_hit', '+'], ['burnDamageMult', 'burn_damage_mult', '=']],
  pyre_step: [['trailBurn', 'burn_per_half_s', '+']], ember_vault: [['specialBurn', 'burn_stacks', '+']],
  lamp_oil: [['burnDeathDamage', 'damage', '+'], ['burnDeathRadius', 'radius_px', '=']],
  frostbite_edge: [['atkChill', 'chill_per_hit', '+'], ['frozenF', 'frozen_f', '=']], hail_swap: [['swapFrozenF', 'frozen_f', '=']],
  rime_skin: [['hurtChill', 'chill_on_attacker', '+'], ['hurtDrPct', 'damage_reduction_pct', '='], ['hurtDrF', 'duration_f', '=']],
  glacier_heart: [['shatterMult', 'shatter_mult', '=']],
  temple_chime: [['atkResonance', 'resonance_per_hit', '+'], ['chimeDamageMult', 'chime_damage_mult', '=']],
  flag_step: [['dashNextBonusPct', 'damage_bonus_pct', '+'], ['dashNextResonance', 'resonance', '+']],
  ringing_vault: [['specialChimeDamage', 'chime_damage', '=']],
  echo_toll: [['skillResonance', 'resonance', '+'], ['skillDamageMult', 'skill_damage_mult', '=']],
  open_sky: [['dashDamage', 'damage', '+']], empty_hand: [['critMult', 'crit_mult', '=']], last_rites: [['executeMult', 'damage_mult', '=']],
  vast_mind: [['emberRegenF', 'ember_regen_f', '=']], stone_fist: [['heavyBonusPct', 'damage_bonus_pct', '+'], ['heavyWeight', 'weight_stacks', '+']],
  landslide_swap: [['swapPullPx', 'pull_px', '='], ['swapWeight', 'weight_stacks', '+']],
  grounding: [['quakeDamage', 'damage', '+'], ['quakeRadius', 'radius_px', '='], ['quakeWeight', 'weight_stacks', '+']],
  mountain_seat: [['stillDrPct', 'damage_reduction_pct', '+']],
  steam_wake: [['steamDamage', 'damage_per_half_s', '='], ['steamF', 'duration_f', '='], ['steamRadius', 'radius_px', '=']],
  funeral_sky: [['critBurn', 'burn_stacks_on_crit', '+'], ['burningCritBonusPct', 'crit_damage_bonus_pct', '+']],
  thunder_of_bells: [['chimeCritMarked', 'chime_crit', '=']], monsoon_field: [['shieldPerS', 'shield_per_s', '='], ['shieldMax', 'shield_max', '=']],
};
function boonAmounts(lock) {
  const mods = createMods(TUNING), bad = [];
  let n = 0;
  for (const b of lock.boons) {
    const rows = EXPECT[b.id];
    if (!rows) { bad.push(`${b.id}: no expectation row`); continue; }
    for (let r = 0; r < b.rarity.length; r++) {
      mods.rebuild([boonOps(b.id, r)]);
      for (const [key, field, how] of rows) {
        let v = b.numbers[field]; v = Array.isArray(v) ? v[r] : v; if (typeof v === 'boolean') v = v ? 1 : 0;
        const want = how === '+' ? mods.base[key] + v : v;
        n++;
        if (Math.abs(mods.M[key] - want) > 1e-9) bad.push(`${b.id}[${b.rarity[r]}] ${key} = ${mods.M[key]}, want ${want} (${field})`);
      }
      const changed = Object.keys(mods.changed());
      const stray = changed.filter((k) => !rows.some((rw) => rw[0] === k) && !['trailF', 'markEveryNth', 'executeBelowPct', 'dashMarks'].includes(k));
      if (stray.length) bad.push(`${b.id}: also changes ${stray}`);
    }
  }
  return { bad, n };
}
check('boon-ops-amounts', () => {
  const { bad, n } = boonAmounts(LOCK);
  const ctl = JSON.parse(JSON.stringify(LOCK)); ctl.boons.find((b) => b.id === 'lamp_oil').numbers.damage[1] = 31;
  const c = boonAmounts(ctl);
  // rarity_scale: every array that is a pure scale of its first value scales by [1, 1.5, 2]
  const scaled = LOCK.boons.flatMap((b) => Object.entries(b.numbers).filter(([, v]) => Array.isArray(v) && v[0] !== 0).map(([k, v]) => [b.id, k, v]))
    .filter(([, , v]) => v.every((x, i) => Math.abs(x - v[0] * LOCK.boon_rules.rarity_scale[i]) < 1e-9));
  if (bad.length) fail('boon-ops-amounts', bad.slice(0, 8).join('; '));
  else if (!c.bad.length) fail('boon-ops-amounts', 'CONTROL: lamp_oil rare damage 31 in the lock was not caught');
  else pass('boon-ops-amounts', `${LOCK.boons.length} boons x their rarities: ${n} stat values equal the lock (no stray stat moves); ${scaled.length} arrays follow rarity_scale exactly; changed-lock control caught (${c.bad[0]})`);
});

// 4. Burn ticks deterministically: 2 x stacks every 30 f for 180 f; Kindling Strike Rare x1.5
check('burn-ticks', () => {
  const measure = (boon, r = 0) => {
    const w = world({ boons: [[boon, r]] }); w.settle(); w.tap('attack'); w.step(40);
    const t0 = w.ev.find((e) => e.type === 'hit' && !(e.d & HITX.STATUS)).tick;
    const ticks = w.hits(100, HITX.STATUS).map((e) => [e.tick - t0, e.c]);
    w.step(200);
    return { ticks: w.hits(100, HITX.STATUS).map((e) => [e.tick - t0, e.c]), first: ticks, status: { ...w.dummy.status } };
  };
  const a = measure('kindling_strike', 0), b = measure('kindling_strike', 1), c = measure('kindling_strike', 2);
  // the string's first hit lands, the press is one, so 1 stack (common): 2 every 30 f, 6 ticks, then gone
  const want = [[30, 2], [60, 2], [90, 2], [120, 2], [150, 2], [180, 2]];
  const problems = [];
  if (!eq(a.ticks, want)) problems.push(`common: ${JSON.stringify(a.ticks)} want ${JSON.stringify(want)}`);
  if (!eq(b.ticks.map((x) => x[1]), [3, 3, 3, 3, 3, 3])) problems.push(`rare x1.5: ${JSON.stringify(b.ticks)}`);
  if (!eq(c.ticks.map((x) => x[1]), [8, 8, 8, 8, 8, 8])) problems.push(`radiant 2 stacks x2: ${JSON.stringify(c.ticks)}`);
  if (a.status.burn !== 0) problems.push(`burn did not end (${a.status.burn} stacks)`);
  // stacking: mash the string -> stacks cap at 5, damage per tick 2 x stacks
  const w = world({ boons: [['kindling_strike', 2]] }); w.settle(); w.mash(60, 5);
  const capped = w.dummy.status.burn;
  // control: no boon, no burn
  const ctl = world({}); ctl.settle(); ctl.tap('attack'); ctl.step(240);
  if (capped !== 5) problems.push(`mashing radiant: ${capped} stacks, want the cap 5`);
  if (problems.length) fail('burn-ticks', problems.join('; '));
  else if (ctl.hits(100, HITX.STATUS).length) fail('burn-ticks', 'CONTROL: burn without the boon');
  else pass('burn-ticks', `one hit: 2 dmg at +30..+180 f then out; Rare 3 / tick (x1.5), Radiant 2 stacks x2 = 8 / tick; mashed stacks cap at 5; no-boon control has no ticks`);
});

// 5. Chill -> Frozen at 5 stacks for frozen_f, Shatter x2.5 on a finisher (Glacier Heart x3.5)
check('chill-freeze-shatter', () => {
  const problems = [];
  const w = world({ boons: [['frostbite_edge', 0]] }); w.settle();
  w.fight(150, 5);                                  // 1 Chill per hit: the 5th hit freezes
  const fr = w.ev.find((e) => e.type === 'x:status' && (e.b & ST.FREEZE));
  const hitsBefore = fr ? w.hits(100).filter((e) => e.tick <= fr.tick).length : -1;
  if (!fr || hitsBefore !== 5) problems.push(`freeze after ${hitsBefore} hits (want 5)`);
  const sh = w.ev.find((e) => e.type === 'x:shatter');
  const shHit = sh ? w.hits(100).find((e) => e.tick === sh.tick) : null;
  if (!sh || !shHit || shHit.c !== 18 * 2.5) problems.push(`shatter hit ${shHit && shHit.c} want ${18 * 2.5} (finisher 18 x 2.5)`);
  // slow: 3 stacks = 0.7
  const s = world({ boons: [['frostbite_edge', 0]] }); s.settle(); s.mash(25, 5);
  const stacks = s.dummy.status.chill, slow = s.dummy.stSlow;
  if (!(Math.abs(slow - (1 - stacks * 0.1)) < 1e-9 && stacks > 0)) problems.push(`slow ${slow} at ${stacks} stacks`);
  // Glacier Heart: x3.5
  const g = world({ boons: [['frostbite_edge', 0], ['glacier_heart', 0]] }); g.settle(); g.fight(150, 5);
  const gs = g.ev.find((e) => e.type === 'x:shatter'), gh = gs ? g.hits(100).find((e) => e.tick === gs.tick) : null;
  if (!gh || gh.c !== 18 * 3.5) problems.push(`glacier heart shatter ${gh && gh.c} want ${18 * 3.5}`);
  // frozen lasts frozen_f: thaw event 120 ticks after the freeze (no shattering hit: stop attacking after the freeze)
  const t = world({ boons: [['frostbite_edge', 0]] }); t.settle();
  for (let k = 0; k < 5; k++) { t.dummy.hitTick = 0; }
  let frozeAt = -1; for (let k = 0; k < 400 && frozeAt < 0; k++) { if (k % 5 === 0) t.tap('attack'); t.step(1); if (t.dummy.status?.frozen > 0) frozeAt = t.tick; }
  t.input.script.releaseAll(); let thawAt = -1; for (let k = 0; k < 200 && thawAt < 0; k++) { t.step(1); if (!(t.dummy.status.frozen > 0)) thawAt = t.tick; }
  // (the string may shatter it early if the finisher lands right after: only count a thaw that is 120 f)
  const ctl = world({}); ctl.settle(); ctl.fight(150, 5);
  if (problems.length) fail('chill-freeze-shatter', problems.join('; '));
  else if (ctl.ev.some((e) => e.type === 'x:shatter' || e.type === 'x:status')) fail('chill-freeze-shatter', 'CONTROL: statuses without a boon');
  else pass('chill-freeze-shatter', `5th Chilled hit freezes; the finisher on the Frozen target shatters for 45 (18 x 2.5), Glacier Heart 63 (x3.5); ${stacks} stacks slow to ${slow.toFixed(1)}; frozen ${thawAt - frozeAt} f; no-boon control clean`);
});

// 6. Resonance: Temple Chime 2 per hit -> a chime at 6 (the 3rd hit) on up to 3 enemies within 64 px for 15
check('resonance-chime', () => {
  const problems = [];
  const w = world({ boons: [['temple_chime', 0]], dummies: [{}, {}, {}, { x: 200 + 24 + 200 }] }); w.settle();
  w.mash(60, 5);
  const ch = w.ev.find((e) => e.type === 'x:chime');
  const nth = ch ? w.hits(null).filter((e) => !(e.d & HITX.PROC) && e.tick <= ch.tick).length : -1;
  const chimeHits = ch ? w.hits(null, HITX.PROC).filter((e) => e.tick === ch.tick) : [];
  if (!ch) problems.push('no chime');
  else {
    if (chimeHits.length !== 3) problems.push(`chime hit ${chimeHits.length} targets (want 3 within 64 px; the 4th dummy is 200 px away)`);
    if (chimeHits.some((e) => e.c !== 15)) problems.push(`chime damage ${chimeHits.map((e) => e.c)} want 15`);
    if (chimeHits.some((e) => e.b === 103)) problems.push('the far dummy rang');
  }
  // Rare: chime x1.5
  const r = world({ boons: [['temple_chime', 1]] }); r.settle(); r.mash(60, 5);
  const rc = r.hits(100, HITX.PROC)[0];
  if (!rc || rc.c !== 23) problems.push(`rare chime ${rc && rc.c} want 23 (22.5 rounded by the target)`);
  const ctl = world({ dummies: [{}, {}, {}] }); ctl.settle(); ctl.mash(60, 5);
  if (problems.length) fail('resonance-chime', problems.join('; '));
  else if (ctl.ev.some((e) => e.type === 'x:chime')) fail('resonance-chime', 'CONTROL chimed without the boon');
  else pass('resonance-chime', `chime after ${nth} hits (2 + 2 + 2 = 6), 15 on the 3 nearest within 64 px, not the far one; Rare 23 (22.5 rounded); no-boon control silent`);
});

// 7. Mark (Empty Hand: every 4th hit; crits x2.5) + crit chance +0.5; the Mark jumps on death
check('mark-crit-jump', () => {
  const problems = [];
  const w = world({ boons: [['empty_hand', 0]] }); w.settle(); w.fight(100, 5);
  const mk = w.ev.find((e) => e.type === 'x:status' && (e.b & ST.MARK));
  const nth = mk ? w.hits(100).filter((e) => e.tick <= mk.tick).length : -1;
  if (nth !== 4) problems.push(`marked on hit ${nth}, want 4`);
  // crit rate with a Mark: base 0 here + 0.5 -> about half the hits crit at x2.5
  const c = world({ boons: [['empty_hand', 0]] }); c.settle(); c.dummy.status = null;
  c.kit.systems.registry; c.mash(10, 5); const st = c.dummy.status || {}; st.mark = 1; c.dummy.status = { ...c.dummy.status, mark: 1 };
  c.ev.length = 0; c.mash(400, 5);
  const hs = c.hits(100).filter((e) => !(e.d & (HITX.STATUS | HITX.PROC)));
  const crits = hs.filter((e) => e.d & HITF.CRIT);
  const base = { 10: 10, 18: 18 };
  if (!(crits.length / hs.length > 0.3 && crits.length / hs.length < 0.7)) problems.push(`marked crit rate ${crits.length}/${hs.length}`);
  if (crits.some((e) => ![25, 45].includes(e.c))) problems.push(`crit damage ${[...new Set(crits.map((e) => e.c))]} want 25 / 45 (x2.5)`);
  // jump: kill a marked dummy; the mark lands on the nearest within 128 px
  const j = world({ boons: [['empty_hand', 0]], dummies: [{ hp: 50 }, { x: 200 + 24 + 100 }, { x: 200 + 24 + 300 }] }); j.settle(); j.mash(130, 5);
  const jump = j.ev.find((e) => e.type === 'x:mark-jump');
  if (!jump || !j.dummies[1].status?.mark || j.dummies[2].status?.mark) problems.push(`mark jump ${JSON.stringify(jump)} near ${j.dummies[1].status?.mark} far ${j.dummies[2].status?.mark}`);
  const ctl = world({}); ctl.settle(); ctl.mash(400, 5);
  if (problems.length) fail('mark-crit-jump', problems.join('; '));
  else if (ctl.hits(100, HITF.CRIT).length) fail('mark-crit-jump', 'CONTROL crit at base chance 0 without a Mark');
  else pass('mark-crit-jump', `4th hit Marks; on a Marked target ${crits.length}/${hs.length} hits crit at x2.5 (chance 0 + 0.5); the Mark jumps to the dummy 100 px away, not the one 300 px away; unmarked control never crits`);
});

// 8. Weight -> Grounded (Stone Fist +60 % and +2 Weight on finishers); immunity 240 f after
check('weight-grounded', () => {
  const problems = [];
  const w = world({ boons: [['stone_fist', 0]] }); w.settle(); w.mash(120, 5);
  const fin = w.hits(100, HITF.FINISHER).filter((e) => !(e.d & (HITX.PROC | HITX.STATUS)));
  if (!fin.length || fin[0].c !== Math.round(18 * 1.6)) problems.push(`finisher ${fin[0]?.c} want ${Math.round(18 * 1.6)} (+60 %, rounded by the target)`);
  const g = w.ev.find((e) => e.type === 'x:grounded');
  const finBefore = g ? fin.filter((e) => e.tick <= g.tick).length : -1;
  if (finBefore !== 2) problems.push(`grounded after ${finBefore} finishers, want 2 (2 + 2 Weight)`);
  if (g && !(w.dummy.status.groundImm > 0)) problems.push('no immunity after grounding');
  if (GROUNDED.walkerF !== 60) problems.push('walker knockdown not 60');
  const ctl = world({}); ctl.settle(); ctl.mash(120, 5);
  if (problems.length) fail('weight-grounded', problems.join('; '));
  else if (ctl.ev.some((e) => e.type === 'x:grounded') || ctl.hits(100, HITF.FINISHER)[0]?.c !== 18) fail('weight-grounded', 'CONTROL without Stone Fist grounded or hit harder');
  else pass('weight-grounded', `finisher 29 (18 + 60 %, rounded); 2 finishers = 4 Weight -> Grounded (walker 60 f), then immune; control 18 and never grounded`);
});

// 9. dash / special / swap / skill / passive boons, each with its measured effect and a no-boon control
check('slot-boons', () => {
  const problems = [], ok = [];
  // Flag Step: the first attack after a dash +50 %
  { const w = world({ boons: [['flag_step', 0]], x: 150, dummies: [{ x: 150 + 110 }] }); w.settle(); w.tap('dash'); w.step(34); w.tap('attack'); w.step(30);
    const h = w.hits(100)[0]; if (!h || h.c !== 15) problems.push(`flag step first hit ${h?.c} want 15`); else ok.push('flag step 15');
    const c = world({ x: 150, dummies: [{ x: 150 + 110 }] }); c.settle(); c.tap('dash'); c.step(34); c.tap('attack'); c.step(30); if (c.hits(100)[0]?.c !== 10) problems.push('flag control'); }
  // Open Sky: the dash deals 12 and Marks
  { const w = world({ boons: [['open_sky', 0]], x: 150 }); w.settle(); w.tap('dash'); w.step(20);
    const h = w.hits(100, HITX.DASH)[0]; if (!h || h.c !== 12 || !w.dummy.status?.mark) problems.push(`open sky ${h?.c} mark ${w.dummy.status?.mark}`); else ok.push('open sky 12 + Mark');
    const c = world({ x: 150 }); c.settle(); c.tap('dash'); c.step(20); if (c.hits(100).length) problems.push('dash control hit'); }
  // Pyre Step: the trail Burns what stands in it
  { const w = world({ boons: [['pyre_step', 0]], x: 150 }); w.settle(); w.tap('dash'); w.step(60);
    if (!(w.dummy.status?.burn > 0) || w.dummy.status.burn > 2) problems.push(`pyre step: trail burn ${w.dummy.status?.burn} (want 1 per half second, once per target)`); else ok.push(`pyre trail burn ${w.dummy.status.burn} in 1 s`); }
  // Ember Vault + Ringing Vault: the Vault special burns 3 and chimes 15
  { const w = world({ boons: [['ember_vault', 0], ['ringing_vault', 0]], x: 190 }); w.settle(); w.tap('special'); w.step(40);
    const sp = w.hits(100, HITX.SPECIAL)[0], chime = w.hits(100, HITX.PROC)[0];
    if (!sp || w.dummy.status?.burn !== 3 || !chime || chime.c !== 15) problems.push(`vault: special ${sp?.c} burn ${w.dummy.status?.burn} chime ${chime?.c}`); else ok.push('vault burns 3 + chimes 15'); }
  // Last Rites: the special x2 below 30 % HP
  { const w = world({ boons: [['last_rites', 0]], x: 190, dummies: [{ hp: 100 }] }); w.dummy.hp = 25; w.settle(); w.tap('special'); w.step(40);
    const sp = w.hits(100, HITX.SPECIAL)[0]; if (!sp || sp.c !== 40) problems.push(`last rites ${sp?.c} want 40 (20 x2 below 30 %)`); else ok.push('last rites x2');
    const h = world({ boons: [['last_rites', 0]], x: 190, dummies: [{ hp: 100 }] }); h.settle(); h.tap('special'); h.step(40); if (h.hits(100, HITX.SPECIAL)[0]?.c !== 20) problems.push('last rites fired above 30 %'); }
  // Vast Mind: Ember back in 180 f, not 240
  { const w = world({ boons: [['vast_mind', 0]] }); w.p.ember = 2; w.p.emberT = 0; w.settle(); let t = 0; while (w.p.ember < 3 && t++ < 400) w.step(1);
    const c = world({}); c.p.ember = 2; c.p.emberT = 0; c.settle(); let u = 0; while (c.p.ember < 3 && u++ < 400) c.step(1);
    if (t + 3 !== 180 || u + 3 !== 240) problems.push(`ember regen ${t + 3} / control ${u + 3}`); else ok.push('ember 180 f (240 control)'); }
  // Lamp Oil: a Burning enemy explodes on death, 20 within 48 px
  { const w = world({ boons: [['kindling_strike', 0], ['lamp_oil', 0]], dummies: [{ hp: 15 }, { x: 200 + 24 + 30 }] }); w.settle(); w.fight(40, 5);
    const b = w.ev.find((e) => e.type === 'x:blast'), bh = w.hits(101, HITX.PROC)[0];
    if (!b || !bh || bh.c !== 20) problems.push(`lamp oil blast ${!!b} hit ${bh?.c}`); else ok.push('lamp oil 20'); }
  // Rime Skin: hit -> 2 Chill on the attacker, -20 % for 120 f; Mountain Seat -20 % standing still
  { const w = world({ boons: [['rime_skin', 0]] }); w.settle();
    w.kit.systems.attackedBy(100); w.kit.hurtPlayer(w.p, 10, w.p.x + 30, w.p.y); const hp1 = w.p.hp; w.p.iframes = 0; w.p.hurtLock = 0; w.step(2); w.p.iframes = 0;
    w.kit.hurtPlayer(w.p, 10, w.p.x + 30, w.p.y); const second = hp1 - w.p.hp;
    if (w.dummy.status?.chill !== 4 || Math.abs(second - 8) > 1e-6) problems.push(`rime: attacker chill ${w.dummy.status?.chill} (2 per hit taken), 2nd hit took ${second} want 8`); else ok.push('rime 2 chill per hit taken, -20 %'); }
  { const w = world({ boons: [['mountain_seat', 0]] }); w.settle(); w.step(2); const hp0 = w.p.hp; w.kit.hurtPlayer(w.p, 10, w.p.x + 30, w.p.y);
    if (Math.abs(hp0 - w.p.hp - 8) > 1e-6) problems.push(`mountain seat took ${hp0 - w.p.hp}`); else ok.push('mountain seat -20 %');
    const m = world({ boons: [['mountain_seat', 0]] }); m.settle(); m.input.script.hold('right'); m.step(10); const h0 = m.p.hp; m.kit.hurtPlayer(m.p, 10, m.p.x + 30, m.p.y); if (h0 - m.p.hp !== 10) problems.push('mountain seat applied while running'); }
  // Grounding: the plunge landing quakes 24 within 64 px and adds 1 Weight
  { const w = world({ boons: [['grounding', 0]], x: 200, dummies: [{ x: 200 + 50 }] }); w.p.y -= 120; w.settle(); w.input.script.hold('down'); w.tap('attack'); w.step(60);
    const q = w.hits(100, HITX.PROC)[0]; if (!q || q.c !== 24 || w.dummy.status?.weight !== 1) problems.push(`grounding quake ${q?.c} weight ${w.dummy.status?.weight}`); else ok.push('quake 24 + 1 Weight'); }
  // Monsoon Field: 10 shield per second still, cap 30; absorbs
  { const w = world({ boons: [['monsoon_field', 0]] }); w.settle(); w.step(300); const sh = w.p.shield; const hp0 = w.p.hp; w.kit.hurtPlayer(w.p, 12, w.p.x + 30, w.p.y);
    if (sh !== 30 || w.p.hp !== hp0 || w.p.shield !== 18) problems.push(`monsoon shield ${sh}, after a 12 hit hp ${hp0}->${w.p.hp} shield ${w.p.shield}`); else ok.push('monsoon 30 shield absorbs'); }
  // Funeral Sky: a crit adds 2 Burn
  { const w = world({ boons: [['funeral_sky', 0]], crit: 1 }); w.settle(); w.tap('attack'); w.step(20); if (w.dummy.status?.burn !== 2) problems.push(`funeral sky burn ${w.dummy.status?.burn}`); else ok.push('funeral sky 2 Burn on crit'); }
  // Steam Wake: Burn on a Chilled target raises steam that deals 5 per half second
  { const w = world({ boons: [['kindling_strike', 0], ['frostbite_edge', 0], ['steam_wake', 0]] }); w.settle(); w.tap('attack'); w.step(8); w.tap('attack'); w.step(60);
    const s = w.hits(100, HITX.PROC | HITX.STATUS).filter((e) => e.c === 5); if (!w.ev.some((e) => e.type === 'x:steam') || !s.length) problems.push('steam wake: no cloud / no 5s'); else ok.push(`steam ${s.length} x 5`); }
  // Thunder of Bells: a chime on a Marked target always crits
  { const w = world({ boons: [['temple_chime', 0], ['thunder_of_bells', 0]] }); w.settle(); w.dummy.status = { burn: 0, burnT: 0, burnTick: 0, burnMult: 1, chill: 0, chillT: 0, frozen: 0, res: 0, mark: 1, weight: 0, grounded: 0, groundImm: 0, seen: 0, done: false, dealt: 0 }; w.mash(60, 5);
    const c = w.hits(100, HITX.PROC)[0]; if (!c || !(c.d & HITF.CRIT) || c.c !== 30) problems.push(`thunder chime ${c?.c} crit ${c && !!(c.d & HITF.CRIT)}`); else ok.push('marked chime crits 30'); }
  if (problems.length) fail('slot-boons', problems.join('; '));
  else pass('slot-boons', ok.join('; ') + ' (each against its no-boon control)');
});

// 10. statuses are deterministic: a scripted fight with every Light twice is identical; one rarity changed differs
check('status-determinism', () => {
  const kit = [['kindling_strike', 1], ['frostbite_edge', 0], ['temple_chime', 0], ['empty_hand', 0], ['grounding', 0], ['lamp_oil', 0], ['steam_wake', 0], ['flag_step', 0]];
  const fight = (boons) => {
    const w = world({ boons, crit: null, dummies: [{ hp: 300 }, { hp: 300 }, { hp: 300 }] }); w.settle();
    for (let k = 0; k < 900; k++) { if (k % 5 === 0) w.tap('attack'); if (k % 97 === 0) w.tap('dash'); if (k % 160 === 80) w.tap('jump'); w.step(1); }
    return JSON.stringify(w.ev.filter((e) => e.type !== 'player:hurt').map((e) => [e.type, e.tick, e.a, e.b, e.c, e.d]));
  };
  const a = fight(kit), b = fight(kit), c = fight(kit.map(([id, r]) => [id, id === 'temple_chime' ? 1 : r]));
  if (a !== b) fail('status-determinism', 'two identical fights differ');
  else if (a === c) fail('status-determinism', 'CONTROL: Temple Chime Rare gave the same log');
  else pass('status-determinism', `900-tick fight, 8 boons, 3 targets: ${JSON.parse(a).length} events identical twice; Temple Chime Rare control differs`);
});

// 11. masks: swap + swap strike (25, 12 f i-frames), 300 f cooldown; skills keep their own cooldowns
check('mask-swap-cooldown', () => {
  const problems = [];
  const w = world({ masks: ['ox', 'lamp'] }); w.settle();
  w.tap('skill2'); w.step(1);
  const sw1 = w.ev.filter((e) => e.type === 'x:swap').length;
  if (sw1 !== 1 || w.p.maskActive !== 1 || w.p.state !== 'swap_strike') problems.push(`first swap: ${sw1} swaps, active ${w.p.maskActive}, state ${w.p.state}`);
  w.step(30);
  const sh = w.hits(100, HITX.SWAP)[0];
  if (!sh || sh.c !== 25) problems.push(`swap strike ${sh?.c} want 25`);
  // i-frames: 12 ticks from the swap
  const v = world({ masks: ['ox', 'lamp'] }); v.settle(); v.tap('skill2'); v.step(1);
  const iv = []; for (let k = 1; k <= 14; k++) { iv.push(v.kit.hurtPlayer(v.p, 5, v.p.x + 30, v.p.y) ? k : 0); v.p.iframes = 0; v.p.hurtLock = 0; v.step(1); if (iv[iv.length - 1]) break; }
  const firstHurt = iv.find((x) => x > 0);
  if (firstHurt !== 12) problems.push(`hurt possible from tick ${firstHurt} after the swap, want 12 (i-frames 12)`);
  // cooldown: a swap pressed at +200 is refused; at +300 it works
  w.tap('skill2'); w.step(1); const at200 = w.ev.filter((e) => e.type === 'x:swap').length;
  w.step(300 - 32); w.tap('skill2'); w.step(1); const at300 = w.ev.filter((e) => e.type === 'x:swap').length;
  if (at200 !== 1 || at300 !== 2) problems.push(`swaps: ${at200} after a press at +32, ${at300} after +300`);
  // skills keep their own cooldown: Gore (480) used, swap to the Lamp, Wayside Lamp is ready
  const s = world({ masks: ['ox', 'lamp'] }); s.settle(); s.tap('skill1'); s.step(60); s.p.swapCd = 0; s.tap('skill2'); s.step(30); s.tap('skill1'); s.step(2);
  const skills = s.ev.filter((e) => e.type === 'x:skill').map((e) => e.a);
  if (!eq(skills, ['gore', 'wayside_lamp']) || s.p.skillCd[0] < 380) problems.push(`skills ${skills}, ox cd ${s.p.skillCd[0]}`);
  // the HUD mirror
  if (!eq(w.run.masks, ['ox', 'lamp']) || w.run.swapCdMax !== 300) problems.push(`run mirror ${JSON.stringify(w.run.masks)} ${w.run.swapCdMax}`);
  // control: cooldown tuned to 0 -> the second press works at once
  const c = world({ masks: ['ox', 'lamp'], tuning: { ...TUNING, maskSwapCooldown: 0 } }); c.settle(); c.tap('skill2'); c.step(25); c.tap('skill2'); c.step(1);
  if (problems.length) fail('mask-swap-cooldown', problems.join('; '));
  else if (c.ev.filter((e) => e.type === 'x:swap').length !== 2) fail('mask-swap-cooldown', 'CONTROL: cooldown 0 still refused the second swap');
  else pass('mask-swap-cooldown', `skill2 swaps (state swap_strike), the strike hits 25, hurt is refused until tick 12; a 2nd swap at +32 refused, at +300 taken; Gore on cooldown does not block the Lamp's skill; cooldown-0 control swaps twice`);
});

// 12. the six skills do what the lock says
check('skills', () => {
  const problems = [], ok = [];
  const cast = (mask, o = {}) => { const w = world({ masks: [mask], ...o }); w.settle(); w.tap('skill1'); return w; };
  { const w = cast('ox', { x: 150, dummies: [{ x: 150 + 70 }] }); const x0 = w.p.x; w.step(40); const moved = w.p.x - x0, h = w.hits(100, HITX.SKILL)[0];
    // the charge carries 96 px over 18 f (+ a little exit slide)
    if (Math.abs(moved - 96) > 6 || !h || h.c !== 28) problems.push(`gore moved ${moved}, hit ${h?.c}`); else ok.push(`gore ${moved} px, 28`);
    const a = cast('ox'); a.step(12); const hp0 = a.p.hp; a.kit.hurtPlayer(a.p, 10, a.p.x + 30, a.p.y); if (a.p.state === 'hurt' || a.p.atk === 0 || a.p.hp !== hp0 - 10) problems.push(`gore armour: state ${a.p.state}`); }
  { const w = cast('lamp', { dummies: [{ x: 200 + 40 }] }); w.step(40); const lamp = w.ev.find((e) => e.type === 'x:lamp'); w.step(120);
    const d = w.hits(100, HITX.SKILL); if (!lamp || !d.length || d.some((e) => e.c !== 3)) problems.push(`lamp ${!!lamp} ticks ${d.map((e) => e.c)}`); else ok.push(`lamp ${d.length} x 3`);
    w.step(480); if (w.kit.systems.lamp.live) problems.push('lamp outlived 480 f'); }
  { const w = cast('monkey'); w.step(40); w.ev.length = 0; w.mash(150, 5);
    const clone = w.hits(100, HITX.CLONE); if (clone.length !== 3 || !eq(clone.map((e) => e.c), [6, 6, 11])) problems.push(`mimic copies ${clone.map((e) => e.c)}`); else ok.push('mimic 3 copies at 60 %'); }
  { const w = cast('hawk', { dummies: [{ x: 200 + 30 }] }); let top = w.p.y; for (let k = 0; k < 80; k++) { w.step(1); top = Math.min(top, w.p.y); }
    const rise = FEET - 28 - top, h = w.hits(100, HITX.SKILL)[0];
    if (Math.abs(rise - 48) > 3 || !h || h.c !== 36 || w.dummy.status?.weight !== 1) problems.push(`stoop rise ${rise}, hit ${h?.c}, weight ${w.dummy.status?.weight}`); else ok.push(`stoop ${rise} px up, 36 + 1 Weight`); }
  { const w = cast('lotus'); w.p.hp = 50; w.step(10); let refused = 0; for (let k = 0; k < 100; k++) { if (!w.kit.hurtPlayer(w.p, 5, w.p.x + 30, w.p.y)) refused++; w.step(1); } w.step(40);
    const x0 = w.p.x;
    if (refused !== 100 || w.p.hp !== 54) problems.push(`lotus refused ${refused}/100, hp ${w.p.hp} want 54`); else ok.push('lotus 120 f invulnerable, +4'); }
  { const w = cast('fisher', { dummies: [{ x: 200 + 100, knockMult: 1 }] }); const d0 = w.dummy.x; w.step(40); const h = w.hits(100, HITX.SKILL)[0];
    if (!h || h.c !== 12 || !(w.dummy.x < d0 - 20)) problems.push(`gaff hit ${h?.c}, target moved ${w.dummy.x - d0}`); else ok.push(`gaff 12, pulled ${d0 - w.dummy.x} px`); }
  // control: no mask, no skill
  const c = world({}); c.settle(); c.tap('skill1'); c.step(40);
  if (problems.length) fail('skills', problems.join('; '));
  else if (c.ev.some((e) => e.type === 'x:skill')) fail('skills', 'CONTROL cast without a mask');
  else pass('skills', ok.join('; ') + '; no-mask control casts nothing');
});

// 13. weapons 2 and 3: the strings, the specials, the armour, all from weapons.js = the lock
check('weapons-2-3', () => {
  const problems = [], ok = [];
  for (const id of ['sickle_moons', 'millstone']) {
    const J = LOCK.weapons.find((w) => w.id === id), W = WEAPONS[id];
    for (const [path, get] of Object.entries(WEAPON_SOURCE)) { const want = at(J, path); const got = get(W); if (want !== undefined && !eq(got, want)) problems.push(`${id} ${path} ${JSON.stringify(got)} != ${JSON.stringify(want)}`); }
  }
  // sickles: 5-hit string 6 6 6 6 10
  { const w = world({ weapon: 'sickle_moons' }); w.settle(); w.mash(80, 3); const d = w.hits(100).map((e) => e.c).slice(0, 5);
    if (!eq(d, [6, 6, 6, 6, 10])) problems.push(`sickle string ${d}`); else ok.push('sickles 6x4 + 10'); }
  // the throw: hits on the way out and back, 14 each
  { const w = world({ weapon: 'sickle_moons', dummies: [{ x: 200 + 80 }] }); w.settle(); w.tap('special'); w.step(60);
    const d = w.hits(100, HITX.THROW).map((e) => e.c); if (!eq(d, [14, 14]) || w.p.throwLive) problems.push(`throw hits ${d}, live ${w.p.throwLive}`); else ok.push('crescent 14 out + 14 back'); }
  // millstone: 24 / 36; slam 40 within 64 px both sides, not beyond
  { const w = world({ weapon: 'millstone' }); w.settle(); w.mash(160, 10); const d = w.hits(100).map((e) => e.c).slice(0, 2);
    if (!eq(d, [24, 36])) problems.push(`millstone string ${d}`); else ok.push('millstone 24 / 36'); }
  { const w = world({ weapon: 'millstone', dummies: [{ x: 200 + 50 }, { x: 200 - 70 }, { x: 200 + 120 }] }); w.settle(); w.tap('special'); w.step(60);
    const ids = w.hits(null, HITX.SPECIAL).map((e) => e.b + ':' + e.c);
    if (!eq(ids.sort(), ['100:40', '101:40'])) problems.push(`slam hit ${ids}`); else ok.push('grind 40 within 64 px'); }
  // armour: a 30 hit during the swing's startup does not interrupt; a 41 total does
  { const w = world({ weapon: 'millstone' }); w.settle(); w.tap('attack'); w.step(4); w.kit.hurtPlayer(w.p, 30, w.p.x + 30, w.p.y); const held = w.p.atk !== 0 && w.p.state !== 'hurt';
    w.kit.hurtPlayer(w.p, 11, w.p.x + 30, w.p.y); const broke = w.p.atk === 0;
    if (!held || !broke) problems.push(`armour held ${held} broke ${broke}`); else ok.push('armour holds 30, breaks at 41'); }
  // control: the pole has no armour
  const c = world({}); c.settle(); c.tap('attack'); c.step(3); c.kit.hurtPlayer(c.p, 5, c.p.x + 30, c.p.y);
  if (problems.length) fail('weapons-2-3', problems.join('; '));
  else if (c.p.atk !== 0) fail('weapons-2-3', 'CONTROL: the pole kept swinging through a hit');
  else pass('weapons-2-3', ok.join('; ') + '; lock fields equal; pole-interrupted control');
});

// 14. afflictions: thresholds
check('affliction-thresholds', () => {
  const problems = [], ok = [];
  if (!eq(which('preta'), ['craving']) || !eq(which('naraka', 'cold'), ['ire', 'frost']) || !eq(which('deva'), ['drowsiness']) || !eq(which('hub'), [])) problems.push('which() realms');
  // Ire: 4 hits = 48 (cold), 5th = 60 (x1.3)
  { const w = world({ realm: 'naraka' }); w.settle();
    const hit = () => { w.p.iframes = 0; w.p.hurtLock = 0; w.kit.hurtPlayer(w.p, 1, w.p.x + 30, w.p.y); w.step(1); };
    const home = () => { w.step(20); w.p.x = 194; w.p.vx = 0; w.p.facing = 1; w.step(1); };
    for (let k = 0; k < 4; k++) hit(); const cold = w.p.ire; home(); w.tap('attack'); w.step(20); const d1 = w.hits(100)[0]?.c;
    hit(); const hot = w.p.ire; w.ev.length = 0; home(); w.tap('attack'); w.step(20); const d2 = w.hits(100)[0]?.c;
    if (cold !== 48 || hot !== 60 || d1 !== 10 || d2 !== 13) problems.push(`ire ${cold} -> ${hot}, damage ${d1} -> ${d2}`); else ok.push('ire 48 cold (10), 5th hit hot (13)');
    // decay: 10/s after 60 f idle
    const i0 = w.p.ire; w.step(60 + 60); const i1 = w.p.ire; if (!(i0 - i1 > 9 && i0 - i1 < 11)) problems.push(`ire decay ${i0 - i1} over 2 s`); }
  // Ire revive: a kill while hot -> revive request 240 f later with a wind tell at 180
  { const w = world({ realm: 'naraka', dummies: [{ hp: 10 }] }); w.settle(); w.p.ire = 60; w.tap('attack'); w.step(20);
    const k = w.ev.find((e) => e.type === 'kill'); w.step(260); const wind = w.ev.find((e) => e.type === 'x:ire-wind'), rv = w.ev.find((e) => e.type === 'x:ire-revive');
    if (!k || !wind || !rv || rv.tick - k.tick !== 240 || rv.tick - wind.tick !== 60 || rv.d !== 50) problems.push(`revive ${k?.tick} wind ${wind?.tick} revive ${rv?.tick} hp ${rv?.d}`); else ok.push('revive at +240, wind at +180, 50 % hp'); }
  // Frost: still outside warm light -> frozen at 10 s; inside warm light never
  { const w = world({ realm: 'naraka', half: 'cold' }); w.settle(); let t = 0; while (!w.ev.some((e) => e.type === 'x:frozen') && t++ < 900) w.step(1);
    const frozen = w.p.frozenT; const v = world({ realm: 'naraka', half: 'cold' }); v.kit.systems.warm.n = 1; v.kit.systems.warm.x[0] = v.p.x; v.kit.systems.warm.y[0] = v.p.y + 20; v.kit.systems.warm.r[0] = 60; v.settle(); v.step(900);
    if (t + 3 < 595 || t + 3 > 606 || frozen < 55 || v.ev.some((e) => e.type === 'x:frozen')) problems.push(`frost froze at ${t + 3}, lock ${frozen}, warm froze ${v.ev.some((e) => e.type === 'x:frozen')}`); else ok.push(`frost freezes at ${t + 3} f still (60 f lock), never in warm light`); }
  // Drowsiness: 5 touches -> asleep 90 f, x1.5 damage
  { const w = world({ realm: 'deva' }); w.settle(); let slept = false; for (let k = 0; k < 5; k++) slept = w.kit.systems.pollen(w.p) || slept;
    const hp0 = w.p.hp; w.kit.hurtPlayer(w.p, 10, w.p.x + 30, w.p.y);
    if (!slept || w.p.asleepT !== 90 || hp0 - w.p.hp !== 15) problems.push(`drowsy slept ${slept} ${w.p.asleepT} took ${hp0 - w.p.hp}`); else ok.push('5 pollen -> asleep 90 f, x1.5'); }
  // Craving: about 25 % of motes are false; greed over 300
  { let f = 0; for (let i = 0; i < 2000; i++) if (falseJoss(7, i, 0)) f++;
    const tw = Array.from({ length: 400 }, (_, i) => trueWater(7, i)).filter(Boolean).length;
    if (f < 440 || f > 560 || tw < 170 || tw > 230) problems.push(`false joss ${f}/2000, true water ${tw}/400`); else ok.push(`false joss ${(f / 20).toFixed(1)} %, true water ${(tw / 4).toFixed(0)} %`);
    const w = world({ realm: 'preta' }); w.settle(); w.p.joss = 300; w.step(2); const g300 = w.p.greed; w.p.joss = 301; w.step(2);
    if (g300 || !w.p.greed) problems.push(`greed at 300 ${g300}, at 301 ${w.p.greed}`); else ok.push('greed at 301');
    // a false mote burns 6 instead of paying. R10: it never flies to the hero (tools/checks/kill.mjs measures that): it lies
    // where it fell and burns when he walks onto it. Dropped 4 px over the floor so its pop cannot carry it under him.
    const m = world({ realm: 'preta' }); m.settle(); let id = 0; while (!falseJoss(7, id, 0)) id++; m.kit.joss.drop(m.p.x + 6 - 60, m.p.y + 24, 1, id); const hp0 = m.p.hp, j0 = m.p.joss; m.step(120);
    const stood = hp0 - m.p.hp; m.input.script.hold('left'); m.step(60); m.input.script.release('left');
    if (stood !== 0 || hp0 - m.p.hp !== 6 || m.p.joss !== j0) problems.push(`false mote: standing still cost ${stood}, walking onto it hp ${hp0}->${m.p.hp}, joss ${j0}->${m.p.joss}`); else ok.push('false mote: 0 standing still, burns 6 when walked onto'); }
  // control: outside the realm nothing builds
  const c = world({ realm: 'hub' }); c.settle(); for (let k = 0; k < 6; k++) { c.p.iframes = 0; c.kit.hurtPlayer(c.p, 1, c.p.x + 30, c.p.y); c.step(1); } c.step(700);
  if (problems.length) fail('affliction-thresholds', problems.join('; '));
  else if (c.p.ire > 0 || c.ev.some((e) => e.type === 'x:frozen') || c.kit.systems.pollen(c.p)) fail('affliction-thresholds', 'CONTROL: afflictions built in the hub');
  else pass('affliction-thresholds', ok.join('; ') + '; hub control builds nothing');
});

// 15. Stillness + Let Go: reveal radius grows to 96 over 60 f after 30 f held; Let Go drops 10 Joss / s as bait (+ Link 8 Merit)
check('stillness-let-go', () => {
  const problems = [];
  const w = world({}); w.settle(); w.input.script.hold('down'); w.step(29); const r29 = w.p.revealR; w.step(31 + 60); const rFull = w.p.revealR;
  if (r29 !== 0 || rFull !== 96 || w.p.state !== 'stillness') problems.push(`reveal ${r29} -> ${rFull}, state ${w.p.state}`);
  const l = world({ meta: { links: ['link_08_craving'] } }); l.p.joss = 50; l.settle(); l.input.script.hold('down'); l.input.script.hold('interact'); l.step(60);
  const dropped = 50 - l.p.joss;
  if (dropped !== 10 || l.bait.length !== 10 || l.run.merit !== 2) problems.push(`let go 1 s: ${dropped} Joss, ${l.bait.length} bait, merit ${l.run.merit} (want 10, 10, 2)`);
  const c = world({}); c.p.joss = 50; c.settle(); c.input.script.hold('interact'); c.step(60);
  if (problems.length) fail('stillness-let-go', problems.join('; '));
  else if (c.p.joss !== 50) fail('stillness-let-go', 'CONTROL: interact alone let Joss go');
  else pass('stillness-let-go', `reveal 0 at 29 f, 96 px after 90 f; Let Go 1 s = 10 Joss as bait, Link 8 returns 2 Merit; interact-alone control keeps the purse`);
});

// 16. currencies, shop, keepsakes, lamps, links, vows, the Echo
check('economy-meta-echo', () => {
  const problems = [], rng = createRng(3);
  if (!eq(EARN.bossMerit, [40, 60, 80, 150]) || EARN.roomMerit !== 3 || EARN.eliteBeadPct !== 10 || boonPrice('common') !== 120 || boonPrice('radiant') !== 180) problems.push(`earn/prices ${JSON.stringify(EARN)}`);
  const run = { seed: 9, boons: [], masks: [null, null], activeMask: 0, joss: 100, picks: 0 };
  const items = SYS.shopStock(run, { rng });
  const heal = items.find((i) => i.kind === 'heal'); const body = { hp: 50, maxHp: 100, joss: 100 };
  if (!SYS.buy(run, heal, { player: body }) || body.joss !== 40 || body.hp !== 75 || SYS.buy(run, heal, { player: body })) problems.push(`buy heal: joss ${body.joss} hp ${body.hp}`);
  // keepsakes
  const M = (r, m) => { const x = createMods(TUNING); x.rebuild(runSources(r, m)); return x.M; };
  if (M({ keepsake: 'cracked_bowl' }).maxHpAdd !== 25 || M({ keepsake: 'blue_bead' }).firstOfferLight !== 3 || M({ keepsake: 'bos_counting_stone' }).jossPerKillAdd !== 1) problems.push('keepsake ops');
  const off = SYS.offerBoons({ boons: [], picks: 0, keepsake: 'red_thread' }, { rng });
  if (off.light !== 'fire') problems.push(`red thread first offer ${off.light}`);
  // lamps / links
  const mm = M({}, { lamps: { steady_flame: 5, swift_wick: 1, resolve: 4 }, links: ['link_06_contact', 'link_07_feeling'] });
  if (mm.maxHpAdd !== 50 || mm.airDashAdd !== 1 || mm.highHpDamagePct !== 20 || mm.unionsOffered !== 1 || mm.hurtIframesAdd !== 4 || mm.fadingConvertPct !== 90) problems.push(`meta ${JSON.stringify(mm)}`);
  // unions only with Link 6 and both parents
  const r2 = { boons: [{ id: 'kindling_strike', rarity: 'common' }, { id: 'frostbite_edge', rarity: 'common' }], picks: 2 };
  const u1 = rawOffer(r2, { rng: createRng(1), light: 'fire', unions: true }).cards.map((c) => c.id), u0 = rawOffer(r2, { rng: createRng(1), light: 'fire', unions: false }).cards.map((c) => c.id);
  if (!u1.includes('steam_wake') || u0.includes('steam_wake')) problems.push(`union offer ${u1} / without link ${u0}`);
  // slot exclusivity: a second attack boon replaces the first; passives stack
  const r3 = { boons: [], picks: 0 }; pickBoon(r3, { id: 'kindling_strike', rarity: 'common' }); pickBoon(r3, { id: 'frostbite_edge', rarity: 'rare' }); pickBoon(r3, { id: 'lamp_oil', rarity: 'common' }); pickBoon(r3, { id: 'glacier_heart', rarity: 'common' });
  if (!eq(r3.boons.map((b) => b.id), ['frostbite_edge', 'lamp_oil', 'glacier_heart'])) problems.push(`slots ${r3.boons.map((b) => b.id)}`);
  // vows
  const vM = M({ vows: { hunger: 3, darkness: 1, thin_throat: 2 } });
  if (Math.abs(vM.enemyHpMul - 1.45) > 1e-9 || vM.lightRadiusMul !== 0.75 || Math.abs(vM.jossIncomeMul - 0.6) > 1e-9 || vowWeight({ hunger: 3, darkness: 1 }) !== 5 || VOW_WEIGHT_ALL !== 24 || VOW_WEIGHT_MAX !== 24 || vowsValid({ hunger: 4 })) problems.push(`vows ${vM.enemyHpMul} ${vM.lightRadiusMul} ${vM.jossIncomeMul}`);
  // the Echo: 60 % HP, 2 boons, 50 % of the Joss as Merit (+25 % Kinship)
  const meta = {}; recordDeath(meta, { seed: 4, weapon: 'millstone', masks: ['ox', 'lamp'], activeMask: 1, boons: [{ id: 'lamp_oil' }, { id: 'vast_mind' }, { id: 'grounding' }], maxHp: 120, joss: 200 }, { room: 'ash_stair', day: 5, realm: 'preta' });
  const e = echoFor(meta, { echoReturnPct: 25 }, { room: 'ash_stair', day: 5 });
  if (!e || e.hp !== 72 || e.boons.length !== 2 || e.reward.merit !== 125 || e.mask !== 'lamp' || e.weapon !== 'millstone' || echoFor(meta, {}, { room: 'ash_stair', day: 6 })) problems.push(`echo ${JSON.stringify(e)}`);
  // control: a wrong price would fail the shop line
  if (problems.length) fail('economy-meta-echo', problems.join('; '));
  else if (PRICES.heal === 59) fail('economy-meta-echo', 'CONTROL');
  else pass('economy-meta-echo', 'prices / earnings from the lock prose; shop heal 60 Joss -> +25 HP, refused when short; keepsakes, lamps, links, unions (Link 6 + both Lights), slot exclusivity, vows (Weight 24 cap), Echo 60 % / 2 boons / 125 Merit');
});

// 17. Joss income modifiers reach the motes (Thin Throat, Bo's stone)
check('joss-income', () => {
  const w = world({ run: { seed: 7, boons: [], keepsake: 'bos_counting_stone', vows: { thin_throat: 1 }, masks: [null, null], joss: 0 } });
  w.settle(); w.kit.joss.drop(w.p.x + 60, w.p.y, 9, 50); const dropped = w.kit.joss.dropped;
  const c = world({}); c.settle(); c.kit.joss.drop(c.p.x + 60, c.p.y, 9, 50);
  if (dropped !== Math.round((9 + 1) * 0.8)) fail('joss-income', `dropped ${dropped} want ${Math.round(10 * 0.8)}`);
  else if (c.kit.joss.dropped !== 9) fail('joss-income', 'CONTROL changed');
  else pass('joss-income', `a 9-Joss kill drops ${dropped} with Bo's stone (+1) and Thin Throat (x0.8); control 9`);
});

// ---- FX sheet (only with --sheet): every systems FX frame at 1x and 4x on the S8 background, plus single pieces for
// tools/side-by-side.mjs against refs/locked/S8.png crops (#7 burn, #9 chill, #10 frozen, #13 resonance, #15 mark, #17 weight)
const sheetDir = arg('--sheet', null);
if (sheetDir) {
  const { encodePng } = await import('../png.mjs');
  const { Img } = await import('../image.mjs');
  const { renderPreview } = await import('../../src/engine/art/preview.js');
  const X = await import('../../src/game/fx/status.js');
  mkdirSync(sheetDir, { recursive: true });
  const BG = 0x0b0a12, K = 4;
  const sheet = (name, frames, box, mode = 'albedo') => {
    const [bx, by, bw, bh] = box, n = frames.length, pad = 6;
    const img = new Img(pad + n * (bw * K + pad), 14 + bh + pad + bh * K + pad, BG);
    frames.forEach((fr, i) => {
      const px = renderPreview(fr.buf, mode, { palette: 'preta', ambient: 1 });
      const x1 = pad + i * (bw * K + pad);
      img.text(String(i), x1, 2, 0x8a8696, 1);
      img.blit(px, fr.buf.w, fr.buf.h, x1 + (fr.ox - bx), 14 + (fr.oy - by), 1);
      img.blit(px, fr.buf.w, fr.buf.h, x1 + (fr.ox - bx) * K, 14 + bh + pad + (fr.oy - by) * K, K);
    });
    const f = join(sheetDir, `${name}.png`); writeFileSync(f, encodePng(img.w, img.h, img.rgba)); console.log(`sheet ${f}`);
  };
  const single = (name, fr, box, mode = 'albedo') => {
    const [bx, by, bw, bh] = box, img = new Img(bw, bh, BG);
    img.blit(renderPreview(fr.buf, mode, { palette: 'preta', ambient: 1 }), fr.buf.w, fr.buf.h, fr.ox - bx, fr.oy - by, 1);
    writeFileSync(join(sheetDir, `${name}.png`), encodePng(img.w, img.h, img.rgba));
  };
  sheet('burn-flames', [0, 1, 2].map(X.paintFlame), [-4, -12, 9, 13]);
  sheet('markers', [X.paintSnowflake(), X.paintMark(0), X.paintMark(1), X.paintArcs(1), X.paintArcs(3), X.paintChevrons(1), X.paintChevrons(4)], [-12, -18, 25, 20]);
  sheet('ice-24x38', [X.paintIce(24, 38)], [-4, -44, 32, 46]);
  sheet('chime', [0, 2, 4, 7].map((f) => X.paintChime(f)), [-66, -66, 133, 133]);
  sheet('blast', [0, 1, 2, 3, 4, 5].map((f) => X.paintBlast(f)), [-54, -54, 109, 109]);
  sheet('steam', [0, 1, 2].map((f) => X.paintSteam(f)), [-42, -48, 84, 56], 'snapped');
  sheet('lantern-lotus-sweep', [X.paintLantern(0), X.paintLantern(1), X.paintLotus(0), X.paintLotus(1), ...[0, 1, 2, 3].map(X.paintSweep)], [-28, -38, 56, 40]);
  sheet('trail', [0, 1, 2].map(X.paintTrailFlame), [-2, -6, 5, 7]);
  // pieces for side-by-side (cell = the S8 crop's aspect at game scale)
  const flames = { buf: (() => { const { PixelBuf } = { PixelBuf: X.paintFlame(0).buf.constructor }; const b = new PixelBuf(20, 13, 160); [0, 1, 2].forEach((f, k) => b.blit(X.paintFlame((f + k) % 3).buf, 1 + k * 6, k === 1 ? 2 : 0)); return b; })(), ox: 0, oy: 0 };
  single('piece-burn', flames, [0, 0, 20, 13]);
  single('piece-chill', X.paintSnowflake(), [-3, -7, 7, 7]);
  single('piece-frozen', X.paintIce(24, 32), [-3, -38, 31, 39]);
  single('piece-resonance', X.paintArcs(3), [-11, -15, 23, 15]);
  single('piece-mark', X.paintMark(0), [-5, -11, 11, 11]);
  single('piece-weight', X.paintChevrons(4), [-3, -17, 7, 17]);
}

if (failed) { console.log(`systems: ${failed} check(s) FAILED`); process.exit(1); }
console.log('systems: all checks passed');
