// The 49-day itinerary (WORLD_BIBLE §5, DESIGN_LOCK `run`): one seeded plan per run.
//
//   day 1            the dive (the Wheel Well; no room)
//   days 2-16        preta      boss day 16
//   days 17-32       naraka     hot half 17-23, the Breaking Floor on day 24, cold half 25-32, boss day 32
//   days 33-48       deva       boss day 48
//   day 49           the Hub of the Wheel: the Knot
// Fixed anchors per realm: realm day 1 the realm's first room, realm day 2 a Light Shrine, realm day 6 a Mask
// Hall, boss day - 2 a shop, boss day - 1 an antechamber, the boss on its day; no anchor falls on day 24.
// Every other day is drawn from the realm's templates with ONE seeded stream per day (`createRng(hash(seed,
// day))`: adding a draw to one day never moves another), never the same room two days running.
//
// A day holds one or two OPTIONS: the doors of day N show day N + 1's options. Two options are a fork: one
// Bright door (a boon, an elite or a Union boon; +1 wave) and one Dull door (heal, Joss, shop, rest, offering;
// +1 Pull when taken). The door chosen on day N is `path[N + 1]`, the option index entered on day N + 1.
//
//   buildItinerary(seed, registry)      -> Itinerary
//   validateItinerary(it, registry)     -> string[]   (empty = valid; tools/checks/run.mjs runs it over 300 seeds)
//   CALENDAR, anchorOf(day), realmOfDay(day), halfOfDay(day)
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { createRng, hash2, hash3, hashString } from '../../engine/core/rng.js';
import { poolFor, RUN_REALMS } from './templates.js';

/** Mirror of DESIGN_LOCK `run.structure` + `fixed_anchors_per_realm` (run.mjs `calendar-matches-lock` diffs it against the JSON). */
export const CALENDAR = Object.freeze({
  days: 49, dive: 1, knot: 49,
  realms: Object.freeze([
    Object.freeze({ realm: 'preta', from: 2, to: 16, boss: 16, transition: 0 }),
    Object.freeze({ realm: 'naraka', from: 17, to: 32, boss: 32, transition: 24 }),
    Object.freeze({ realm: 'deva', from: 33, to: 48, boss: 48, transition: 0 }),
  ]),
  /** realm-day offsets (realm day 1 = the realm's first day) and boss-day offsets */
  shrineRealmDay: 2, maskRealmDay: 6, shopBeforeBoss: 2, anteBeforeBoss: 1,
  forkChance: 0.5,
});

export const LIGHTS = Object.freeze(['fire', 'water', 'wind', 'sky', 'earth']);
export const ELITE_TRAITS = Object.freeze(['shielded', 'splits_on_death', 'swift', 'hazard_trail']);
/** DESIGN_LOCK run.door_lights: what each door may lead to (the lock's lists, with the names this module uses) */
export const BRIGHT_REWARDS = Object.freeze(['boon', 'elite', 'union']);
export const DULL_REWARDS = Object.freeze(['heal', 'joss', 'shop', 'rest', 'offering', 'heal_shrine']);
/** draw weights (NOT LOCKED: the lock lists the rewards, not their odds) */
const BRIGHT_W = Object.freeze({ boon: 65, elite: 20, union: 15 });
const DULL_W = Object.freeze({ joss: 30, heal: 25, rest: 20, offering: 15, shop: 10 });
/** calm rooms a realm's drawn days may hold at most (anchors not counted). NOT LOCKED. */
const CALM_BUDGET = Object.freeze({ rest: 2, shop: 1, offering: 2 });
/** WORLD_BIBLE §9.8 / §9.4 numbers */
export const REWARD_NUMBERS = Object.freeze({
  jossRoom: Object.freeze([60, 100]), healHp: 25, restPct: 40, antechamberPct: 20, antechamberJoss: Object.freeze([30, 50]),
  unionMerit: 15, eliteMerit: 5, eliteBeadPct: 10, roomMerit: 3, bossMerit: Object.freeze({ preta: 40, naraka: 60, deva: 80, wheel: 150 }),
  bossBeads: Object.freeze({ preta: 1, naraka: 1, deva: 1, wheel: 2 }), bossIncense: Object.freeze({ preta: 1, naraka: 1, deva: 1, wheel: 2 }),
  offeringIncense: 1, pullPct: 3,
});

/** @param {number} day @returns {{ realm: string, from: number, to: number, boss: number, transition: number } | null} */
export function realmSpan(day) { for (const r of CALENDAR.realms) if (day >= r.from && day <= r.to) return r; return null; }
/** Realm of a run day ('wheel' on day 1 and day 49). @param {number} day */
export function realmOfDay(day) { return realmSpan(day)?.realm ?? 'wheel'; }
/** Naraka's half on a day: 'hot' before the Breaking Floor, 'both' on it, 'cold' after; null elsewhere. @param {number} day */
export function halfOfDay(day) {
  const r = realmSpan(day);
  if (!r || !r.transition) return null;
  return day < r.transition ? 'hot' : day > r.transition ? 'cold' : 'both';
}
/**
 * The fixed anchor of a day, or null for a drawn day.
 * @param {number} day @returns {'dive'|'first'|'light_shrine'|'mask_hall'|'shop'|'antechamber'|'boss'|'transition'|'knot'|null}
 */
export function anchorOf(day) {
  if (day === CALENDAR.dive) return 'dive';
  if (day === CALENDAR.knot) return 'knot';
  const r = realmSpan(day);
  if (!r) return null;
  if (day === r.boss) return 'boss';
  if (day === r.boss - CALENDAR.anteBeforeBoss) return 'antechamber';
  if (day === r.boss - CALENDAR.shopBeforeBoss) return 'shop';
  if (r.transition && day === r.transition) return 'transition';
  if (day === r.from) return 'first';
  if (day === r.from + CALENDAR.shrineRealmDay - 1) return 'light_shrine';
  if (day === r.from + CALENDAR.maskRealmDay - 1) return 'mask_hall';
  return null;
}

/** anchor -> the template role it asks for */
const ANCHOR_ROLE = Object.freeze({ first: 'fight', light_shrine: 'light_shrine', mask_hall: 'mask_hall', shop: 'shop', antechamber: 'antechamber', boss: 'boss', transition: 'transition', knot: 'final_boss' });

/**
 * @typedef {{ type: string, light?: string, amount?: number, pct?: number, trait?: string, free?: boolean }} Reward
 * @typedef {Object} DayOption
 * @property {string} room     registry key of the room
 * @property {string} id       the room def's id
 * @property {string} realm    the ROOM's realm (differs from the day's when the room stands in)
 * @property {string} kind @property {string} role
 * @property {'bright'|'dull'|'fixed'} light   how the door that leads here glows
 * @property {Reward} reward
 * @property {boolean} mirror
 * @property {{ extra: number, seed: number, elite: string | null }} waves
 * @property {boolean} standIn  the room is not the kind this day asks for (a realm that has no such template yet)
 * @typedef {{ day: number, realm: string, half: string | null, anchor: string | null, options: DayOption[] }} DayPlan
 * @typedef {{ seed: number, days: DayPlan[] }} Itinerary   days[0] is unused (null); days[d] is day d
 */

/** @param {ReturnType<typeof createRng>} rng @param {Record<string, number>} w @param {(k: string) => boolean} [ok] */
function weighted(rng, w, ok) {
  let total = 0;
  for (const k of Object.keys(w)) if (!ok || ok(k)) total += w[k];
  if (total <= 0) return null;
  let r = rng.float() * total;
  for (const k of Object.keys(w)) { if (ok && !ok(k)) continue; r -= w[k]; if (r < 0) return k; }
  return Object.keys(w).find((k) => !ok || ok(k)) ?? null;
}
/** weighted template pick; rooms used recently weigh less @param {ReturnType<typeof createRng>} rng @param {any[]} list @param {Record<string, number>} lastUsed @param {number} day */
function pickTemplate(rng, list, lastUsed, day) {
  if (!list.length) return null;
  let total = 0;
  const ws = list.map((t) => { const gap = Math.min(6, day - (lastUsed[t.id] ?? -6)); const w = t.weight * (0.25 + gap); total += w; return w; });
  let r = rng.float() * total;
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r < 0) return list[i]; }
  return list[list.length - 1];
}

/**
 * @param {number} seed @param {import('./templates.js').Registry} reg
 * @returns {Itinerary}
 */
export function buildItinerary(seed, reg) {
  seed >>>= 0;
  /** @type {(DayPlan | null)[]} */ const days = new Array(CALENDAR.days + 1).fill(null);
  /** @type {Record<string, number>} */ const lastUsed = {};
  const dayRng = (day, salt) => createRng(hash3(seed, hashString(`run:${salt}`), day));
  const ids = (plan) => new Set(plan ? plan.options.map((o) => o.id) : []);
  /** @param {any} t @param {number} day @param {number} k @param {'bright'|'dull'|'fixed'} light @param {Reward} reward @param {boolean} standIn @param {ReturnType<typeof createRng>} rng */
  const option = (t, day, k, light, reward, standIn, rng) => ({
    room: t.key, id: t.id, realm: t.realm, kind: t.kind, role: t.role, light, reward,
    mirror: t.mirror ? rng.chance(0.5) : false,
    waves: { extra: light === 'bright' ? 1 : 0, seed: hash3(seed, hashString('run:waves'), day * 4 + k), elite: reward.type === 'elite' ? (reward.trait ?? null) : null },
    standIn: !!standIn,
  });

  days[CALENDAR.dive] = { day: CALENDAR.dive, realm: 'wheel', half: null, anchor: 'dive', options: [] };

  // ---- pass 1: the anchors, in day order (each avoids the room of the day before when that is an anchor too) ----
  for (let day = 2; day <= CALENDAR.days; day++) {
    const anchor = anchorOf(day);
    if (!anchor) continue;
    const realm = realmOfDay(day), half = halfOfDay(day), rng = dayRng(day, 'anchor');
    const role = ANCHOR_ROLE[anchor];
    const avoid = ids(days[day - 1]);
    const pool = poolFor(reg, realm, role, half, avoid);
    // a realm opens on its `first` room when it names one, else on a plain combat room, else on any fight room
    let cands = pool.list;
    if (anchor === 'first') { const f = cands.filter((t) => t.first); const c = cands.filter((t) => t.kind === 'combat'); cands = f.length ? f : c.length ? c : cands; }
    const t = pickTemplate(rng, cands, lastUsed, day);
    if (!t) continue;                                   // an empty registry: validateItinerary reports the hole
    const span = realmSpan(day);
    /** @type {Reward} */ let reward;
    if (anchor === 'first') reward = { type: 'joss', amount: rng.int(REWARD_NUMBERS.jossRoom[0], REWARD_NUMBERS.jossRoom[1]) };
    else if (anchor === 'light_shrine') reward = { type: 'boon', light: rng.pick(LIGHTS), free: true };
    else if (anchor === 'mask_hall') reward = { type: 'mask' };
    else if (anchor === 'shop') reward = { type: 'shop' };
    else if (anchor === 'antechamber') reward = { type: 'antechamber', pct: REWARD_NUMBERS.antechamberPct, amount: rng.int(REWARD_NUMBERS.antechamberJoss[0], REWARD_NUMBERS.antechamberJoss[1]) };
    else if (anchor === 'boss') reward = { type: 'boss', amount: REWARD_NUMBERS.bossMerit[span?.realm ?? 'preta'] };
    else if (anchor === 'knot') reward = { type: 'knot', amount: REWARD_NUMBERS.bossMerit.wheel };
    else reward = { type: 'none' };
    const standIn = pool.standIn || pool.role !== role;
    days[day] = { day, realm, half, anchor, options: [option(t, day, 0, 'fixed', reward, standIn, rng)] };
    lastUsed[t.id] = day;
  }

  // ---- pass 2: the drawn days, in day order --------------------------------------------------------------------
  /** @type {Record<string, Record<string, number>>} realm -> calm rooms drawn so far */ const calmUsed = {};
  for (let day = 2; day <= CALENDAR.days; day++) {
    if (days[day]) continue;
    const realm = realmOfDay(day), half = halfOfDay(day), rng = dayRng(day, 'draw');
    const used = (calmUsed[realm] ??= { rest: 0, shop: 0, offering: 0 });
    const avoid = ids(days[day - 1]);
    for (const id of ids(days[day + 1])) avoid.add(id);
    const fights = poolFor(reg, realm, 'fight', half, avoid);
    const elites = poolFor(reg, realm, 'elite', half, avoid, true);
    /** the calm room of a Dull reward, when the realm (and half) has one to give and its budget is not spent */
    const calmFor = (type, alsoAvoid) => {
      if ((used[type] ?? 0) >= (CALM_BUDGET[type] ?? 0)) return null;
      const av = new Set(avoid); if (alsoAvoid) av.add(alsoAvoid);
      const p = poolFor(reg, realm, type, half, av, true);
      return p.list.length ? pickTemplate(rng, p.list, lastUsed, day) : null;
    };
    const drawBright = () => {
      const type = weighted(rng, BRIGHT_W) ?? 'boon';
      const light = rng.pick(LIGHTS);
      if (type === 'elite') {
        const trait = rng.pick(ELITE_TRAITS);
        const t = elites.list.length ? pickTemplate(rng, elites.list, lastUsed, day) : pickTemplate(rng, fights.list, lastUsed, day);
        return { t, reward: { type: 'elite', light, trait }, standIn: fights.standIn && !elites.list.length };
      }
      return { t: pickTemplate(rng, fights.list, lastUsed, day), reward: { type, light }, standIn: fights.standIn };
    };
    /** @param {string | null} notId the fork's other room */
    const drawDull = (notId) => {
      const type = weighted(rng, DULL_W) ?? 'joss';
      if (type === 'rest' || type === 'shop' || type === 'offering') {
        const calm = calmFor(type, notId);
        if (calm) { used[type]++; return { t: calm, reward: type === 'rest' ? { type, pct: REWARD_NUMBERS.restPct } : type === 'offering' ? { type, amount: REWARD_NUMBERS.offeringIncense } : { type }, standIn: false }; }
        // no such room here (Naraka's hot half has neither a rest nor a shop): the reward becomes a pickup in a fight room
        if (type === 'shop') return fightDull('joss', notId);
        return fightDull(type === 'rest' ? 'heal_shrine' : 'offering', notId);
      }
      return fightDull(type, notId);
    };
    /** @param {string} type @param {string | null} notId */
    const fightDull = (type, notId) => {
      const others = fights.list.filter((t) => t.id !== notId);
      const t = pickTemplate(rng, others.length ? others : fights.list, lastUsed, day);
      const reward = type === 'joss' ? { type, amount: rng.int(REWARD_NUMBERS.jossRoom[0], REWARD_NUMBERS.jossRoom[1]) }
        : type === 'heal' ? { type, amount: REWARD_NUMBERS.healHp }
        : type === 'heal_shrine' ? { type, pct: REWARD_NUMBERS.restPct }
        : { type: 'offering', amount: REWARD_NUMBERS.offeringIncense };
      return { t, reward, standIn: fights.standIn };
    };
    /** would the NEXT drawn day still have a room of its own realm to draw if today holds these rooms? */
    const leavesRoom = (todayIds) => {
      if (day + 1 > CALENDAR.days || days[day + 1]) return true;
      const av = new Set(todayIds);
      for (const id of ids(days[day + 2])) av.add(id);
      const r1 = realmOfDay(day + 1), h1 = halfOfDay(day + 1);
      // a realm with fight rooms of its own must not be pushed onto stand-ins by today's choice
      const own = poolFor(reg, r1, 'fight', h1, null, true);
      if (own.list.length) return own.list.some((t) => !av.has(t.id));
      return poolFor(reg, r1, 'fight', h1, av).list.some((t) => !av.has(t.id));
    };

    /** @type {DayOption[]} */ let options = [];
    const fork = rng.chance(CALENDAR.forkChance);
    if (fork) {
      const b = drawBright();
      const d = b.t ? drawDull(b.t.id) : null;
      if (b.t && d && d.t) {
        if (d.t.id !== b.t.id && !leavesRoom([b.t.id, d.t.id])) {
          // two different rooms today would leave tomorrow none: both doors lead into the same room, the rewards differ
          if (d.reward.type === 'rest' || d.reward.type === 'shop' || d.reward.type === 'offering') { used[d.reward.type]--; d.reward = { type: 'joss', amount: rng.int(REWARD_NUMBERS.jossRoom[0], REWARD_NUMBERS.jossRoom[1]) }; }
          d.t = b.t; d.standIn = b.standIn;
        }
        options = [option(b.t, day, 0, 'bright', b.reward, b.standIn, rng), option(d.t, day, 1, 'dull', d.reward, d.standIn, rng)];
        // one room, two doors: the mirror and the place are the same room's
        if (options[1].id === options[0].id) options[1].mirror = options[0].mirror;
      }
    }
    if (!options.length) {
      const bright = rng.chance(0.5);
      const o = bright ? drawBright() : drawDull(null);
      if (o.t) options = [option(o.t, day, 0, bright ? 'bright' : 'dull', o.reward, o.standIn, rng)];
    }
    days[day] = { day, realm, half, anchor: null, options };
    for (const o of options) lastUsed[o.id] = day;
  }
  return { seed, days: /** @type {any} */ (days) };
}

/**
 * Everything that must hold for an itinerary. Returns problems (empty = valid).
 * @param {Itinerary} it @param {import('./templates.js').Registry} reg
 * @param {{ rooms?: Record<string, any> }} [o]  rooms: the registry the game resolves keys in (default: the template registry)
 * @returns {string[]}
 */
export function validateItinerary(it, reg, o = {}) {
  const out = [];
  const has = (key) => (o.rooms ? !!o.rooms[key] : !!reg.byKey[key]);
  if (!it || !Array.isArray(it.days) || it.days.length !== CALENDAR.days + 1) return [`itinerary has ${it?.days?.length ?? 0} slots, wants ${CALENDAR.days + 1}`];
  for (let day = 1; day <= CALENDAR.days; day++) {
    const p = it.days[day];
    if (!p) { out.push(`day ${day}: no plan`); continue; }
    if (p.day !== day) out.push(`day ${day}: plan says day ${p.day}`);
    const anchor = anchorOf(day);
    if ((p.anchor ?? null) !== anchor) out.push(`day ${day}: anchor '${p.anchor}', the calendar says '${anchor}'`);
    if (p.realm !== realmOfDay(day)) out.push(`day ${day}: realm '${p.realm}', the calendar says '${realmOfDay(day)}'`);
    if ((p.half ?? null) !== halfOfDay(day)) out.push(`day ${day}: half '${p.half}', the calendar says '${halfOfDay(day)}'`);
    if (day === CALENDAR.dive) { if (p.options.length) out.push('day 1 (the dive) has a room'); continue; }
    if (p.options.length < 1 || p.options.length > 2) { out.push(`day ${day}: ${p.options.length} options (every door must lead somewhere: 1 or 2)`); continue; }
    if (anchor && p.options.length !== 1) out.push(`day ${day}: the ${anchor} anchor has ${p.options.length} options`);
    for (const [k, op] of p.options.entries()) {
      const at = `day ${day} option ${k} (${op.room})`;
      if (!has(op.room)) out.push(`${at}: room is not registered`);
      const t = reg.byKey[op.room];
      if (t) {
        if (!op.standIn && t.realm !== p.realm) out.push(`${at}: a ${t.realm} room on a ${p.realm} day, not flagged as a stand-in`);
        // halves: a Naraka room keeps to its half (a stand-in from another realm has no half)
        if (t.realm === p.realm && p.half && p.half !== 'both' && t.half !== 'both' && t.half !== p.half) out.push(`${at}: a ${t.half}-half room in the ${p.half} half`);
        if (op.role !== t.role || op.id !== t.id) out.push(`${at}: option says ${op.id}/${op.role}, the template is ${t.id}/${t.role}`);
      }
      if (anchor) {
        const want = ANCHOR_ROLE[anchor];
        if (op.light !== 'fixed') out.push(`${at}: an anchor's door must be fixed (${op.light})`);
        if (op.role !== want && !op.standIn) out.push(`${at}: the ${anchor} anchor holds a '${op.role}' room, not flagged as a stand-in`);
        const wantReward = { first: 'joss', light_shrine: 'boon', mask_hall: 'mask', shop: 'shop', antechamber: 'antechamber', boss: 'boss', transition: 'none', knot: 'knot' }[anchor];
        if (op.reward?.type !== wantReward) out.push(`${at}: the ${anchor} anchor's reward is '${op.reward?.type}', wants '${wantReward}'`);
      } else if (op.light === 'bright') {
        if (!BRIGHT_REWARDS.includes(op.reward?.type)) out.push(`${at}: Bright door with a '${op.reward?.type}' reward`);
        if (op.waves?.extra !== 1) out.push(`${at}: a Bright room has +1 wave (got ${op.waves?.extra})`);
        if (op.role !== 'fight' && op.role !== 'elite') out.push(`${at}: a Bright door leads into a '${op.role}' room`);
        if (op.reward?.type === 'elite' && !ELITE_TRAITS.includes(op.reward.trait)) out.push(`${at}: elite without a trait`);
        if (!LIGHTS.includes(op.reward?.light)) out.push(`${at}: Bright reward without a Light`);
      } else if (op.light === 'dull') {
        if (!DULL_REWARDS.includes(op.reward?.type)) out.push(`${at}: Dull door with a '${op.reward?.type}' reward`);
        if (op.waves?.extra !== 0) out.push(`${at}: a Dull room has no extra wave`);
        if ((op.reward.type === 'rest' || op.reward.type === 'shop') && op.role !== op.reward.type) out.push(`${at}: a Dull ${op.reward.type} door leads into a '${op.role}' room`);
        if (p.half === 'hot' && (op.role === 'rest' || op.role === 'shop') && !op.standIn) out.push(`${at}: Naraka's hot half has no rest or shop room`);
      } else out.push(`${at}: a drawn day's door is '${op.light}'`);
    }
    if (p.options.length === 2) {
      const [a, b] = p.options;
      if (!(a.light === 'bright' && b.light === 'dull')) out.push(`day ${day}: a fork is one Bright and one Dull door (got ${a.light} + ${b.light})`);
    }
    // never the same room two days running, whichever doors are taken
    const prev = it.days[day - 1];
    if (prev) for (const a of prev.options) for (const b of p.options) if (a.id === b.id) out.push(`day ${day}: '${b.id}' again right after day ${day - 1}`);
  }
  return out;
}

/** Counts for reports and the fork-share check. @param {Itinerary} it */
export function itineraryStats(it) {
  let drawn = 0, forks = 0, bright = 0, dull = 0, standIns = 0, sameRoomForks = 0;
  /** @type {Record<string, number>} */ const rewards = {};
  for (let day = 2; day <= CALENDAR.days; day++) {
    const p = it.days[day];
    if (!p) continue;
    for (const op of p.options) { rewards[op.reward.type] = (rewards[op.reward.type] ?? 0) + 1; if (op.standIn) standIns++; if (op.light === 'bright') bright++; else if (op.light === 'dull') dull++; }
    if (p.anchor) continue;
    drawn++;
    if (p.options.length === 2) { forks++; if (p.options[0].id === p.options[1].id) sameRoomForks++; }
  }
  return { drawn, forks, forkShare: drawn ? forks / drawn : 0, bright, dull, standIns, sameRoomForks, rewards };
}

/** One line per day, for reports and diffs. @param {Itinerary} it */
export function describeItinerary(it) {
  const lines = [];
  for (let day = 1; day <= CALENDAR.days; day++) {
    const p = it.days[day];
    if (!p) { lines.push(`${day}: -`); continue; }
    lines.push(`${day} ${p.realm}${p.half ? `/${p.half}` : ''}${p.anchor ? ` [${p.anchor}]` : ''}: ${p.options.map((o) => `${o.light} ${o.id}${o.mirror ? '~' : ''} -> ${o.reward.type}${o.reward.light ? `(${o.reward.light})` : ''}${o.standIn ? ' (stand-in)' : ''}`).join(' | ') || 'the dive'}`);
  }
  return lines;
}

/** A stable fingerprint of an itinerary (determinism checks). @param {Itinerary} it */
export function itineraryHash(it) { let h = 0x811c9dc5; for (const l of describeItinerary(it)) h = hash2(h, hashString(l)); return (h >>> 0).toString(16).padStart(8, '0'); }

export { RUN_REALMS };
