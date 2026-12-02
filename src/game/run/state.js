// Per-run state (WORLD_BIBLE §3 "What persists", §5, §9.4): ONE plain JSON-safe object that the play scene,
// the HUD, the director and the save all read. Saved at every room entry and every reward (save.js `run`),
// resumed by Continue on the title.
//
//   newRunState(maxHp, { seed, weapon, mask })   a fresh soul at the Descent Gate (day 1)
//   runSeedFor(rootSeed, runIndex)               one seed per descent (root seed x the save's run count)
//   sanitizeRun(o) -> RunState | null            clamp + whitelist a saved run (save.js calls it; unknown keys drop)
//   daySeed(run, day, option)                    the room / wave seed of a day: a pure function of the run seed,
//                                                never of visit counts (a resumed run rebuilds the same room)
//
// What the body owns while a room runs (hp, fading, embers, emberT, joss: ARCHITECTURE §12.3) is mirrored here
// every tick by play.js; everything else is written only here, by the director and the reward code.
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { hash3, hashString } from '../../engine/core/rng.js';

export const RUN_VERSION = 1;
/** Every reward / day state a day can be in (dayState.phase). */
export const DAY_PHASES = Object.freeze(['fight', 'reward', 'open', 'done']);

/**
 * @typedef {{ id: string, rarity: string, light: string, slot: string }} BoonHeld
 * @typedef {Object} RunState
 * @property {number} v            RUN_VERSION
 * @property {number} seed         the run seed (itinerary, rooms, waves, rewards all derive from it)
 * @property {number} day          1..49 (1 = the dive)
 * @property {number} option       the door taken into today's room (index into the itinerary day's options)
 * @property {string} realm        the realm of the day
 * @property {string} room         registry key of today's room ('' before the first room)
 * @property {number} hp @property {number} maxHp @property {number} fading
 * @property {number} embers @property {number} emberMax @property {number} emberT
 * @property {number} joss
 * @property {BoonHeld[]} boons
 * @property {(string|null)[]} masks  @property {number} activeMask @property {number} swapCd @property {number} swapCdMax
 * @property {string} weapon
 * @property {number} pull         Dull rooms taken this run (+1 each; WORLD_BIBLE §5)
 * @property {number} merit @property {number} beads @property {number} incense   earned this run (paid into the save at death / victory)
 * @property {number} kills @property {number} cleared @property {number} picks
 * @property {number} restDay      the day the rest censer was last used (once per day)
 * @property {number[]} path       option index taken on each day (path[d] = the door entered on day d)
 * @property {{ day: number, phase: string, rewarded: boolean, shop: string[] }} today   the current day's reward state
 * @property {string[]} flags      run flags earned (first boss kills, memories) to pay into the save at the end
 * @property {number} affliction
 * @property {Record<string, number>} visits   legacy (explicit-room harness mode): room id -> times entered
 * @property {Record<string, boolean>} rests    legacy: room id -> rested
 */

/**
 * One seed per descent: the save's root seed hashed with the run index, so two runs of one save differ and a
 * harness seed still pins the whole run.
 * @param {number} rootSeed @param {number} runIndex
 */
export function runSeedFor(rootSeed, runIndex) { return hash3(rootSeed >>> 0, hashString('run:descent'), runIndex | 0) >>> 0; }

/** The seed of a day's room (bake, waves, reward roll): (run seed, day, option) only. @param {{ seed: number }} run @param {number} day @param {number} option */
export function daySeed(run, day, option) { return hash3(run.seed >>> 0, hashString('run:day'), (day | 0) * 4 + (option | 0)) >>> 0; }

/**
 * @param {number} [maxHp] @param {{ seed?: number, weapon?: string, mask?: string }} [o]
 * @returns {RunState}
 */
export function newRunState(maxHp = 100, o = {}) {
  return {
    v: RUN_VERSION, seed: (o.seed ?? 7) >>> 0, day: 1, option: 0, realm: 'wheel', room: '',
    hp: maxHp, maxHp, fading: 0,
    embers: 3, emberMax: 3, emberT: 0, joss: 0,
    boons: [], masks: [o.mask ?? 'ox', null], activeMask: 0, swapCd: 0, swapCdMax: 300, weapon: o.weapon ?? 'ferry_pole',
    pull: 0, merit: 0, beads: 0, incense: 0, kills: 0, cleared: 0, picks: 0,
    restDay: 0, path: [], today: { day: 1, phase: 'open', rewarded: true, shop: [] }, flags: [],
    affliction: 0, visits: {}, rests: {},
  };
}

const NUM = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const INT = (v, lo, hi, d) => Math.floor(NUM(v, lo, hi, d));
const ID = (v, max = 48) => (typeof v === 'string' && v.length > 0 && v.length <= max && /^[a-z0-9_/:-]+$/i.test(v) ? v : null);

/**
 * Clamp and whitelist a saved run. Returns null for anything that is not a run (the caller starts fresh).
 * @param {any} o @returns {RunState | null}
 */
export function sanitizeRun(o) {
  if (!o || typeof o !== 'object' || typeof o.seed !== 'number' || typeof o.day !== 'number') return null;
  const d = newRunState(100, { seed: INT(o.seed, 0, 0xffffffff, 7) });
  d.day = INT(o.day, 1, 49, 1);
  d.option = INT(o.option, 0, 1, 0);
  d.realm = ID(o.realm, 16) ?? 'wheel';
  d.room = ID(o.room) ?? '';
  d.maxHp = INT(o.maxHp, 1, 999, 100);
  d.hp = INT(o.hp, 1, d.maxHp, d.maxHp);
  d.fading = NUM(o.fading, 0, d.maxHp - d.hp, 0);
  d.emberMax = INT(o.emberMax, 1, 9, 3);
  d.embers = INT(o.embers, 0, d.emberMax, d.emberMax);
  d.emberT = INT(o.emberT, 0, 100000, 0);
  d.joss = INT(o.joss, 0, 99999, 0);
  if (Array.isArray(o.boons)) d.boons = o.boons.slice(0, 40).filter((b) => b && ID(b.id)).map((b) => ({ id: b.id, rarity: ID(b.rarity, 12) ?? 'common', light: ID(b.light, 16) ?? '', slot: ID(b.slot, 12) ?? 'passive' }));
  if (Array.isArray(o.masks)) d.masks = [ID(o.masks[0], 24), ID(o.masks[1], 24)];
  d.activeMask = INT(o.activeMask, 0, 1, 0);
  d.swapCdMax = INT(o.swapCdMax, 1, 10000, 300);
  d.swapCd = INT(o.swapCd, 0, d.swapCdMax, 0);
  d.weapon = ID(o.weapon, 24) ?? 'ferry_pole';
  for (const k of ['pull', 'merit', 'beads', 'incense', 'kills', 'cleared', 'picks']) d[k] = INT(o[k], 0, 99999, 0);
  d.restDay = INT(o.restDay, 0, 49, 0);
  if (Array.isArray(o.path)) d.path = o.path.slice(0, 50).map((k) => INT(k, 0, 1, 0));
  const t = o.today && typeof o.today === 'object' ? o.today : {};
  d.today = { day: INT(t.day, 1, 49, d.day), phase: DAY_PHASES.includes(t.phase) ? t.phase : 'fight', rewarded: t.rewarded === true, shop: Array.isArray(t.shop) ? t.shop.filter((s) => ID(s)).slice(0, 8) : [] };
  if (Array.isArray(o.flags)) d.flags = o.flags.filter((f) => ID(f)).slice(0, 64);
  d.affliction = NUM(o.affliction, 0, 1, 0);
  // INTEGRATOR R5: what the hub gave the run at the descent (keepsake, Vows, Bardo Breaths, rerolls) survives Continue
  if (ID(o.keepsake, 32)) d.keepsake = o.keepsake;
  if (o.vows && typeof o.vows === 'object') d.vows = Object.fromEntries(Object.entries(o.vows).filter(([k]) => ID(k, 32)).slice(0, 16).map(([k, v]) => [k, INT(v, 0, 9, 0)]));
  if (o.breaths !== undefined) d.breaths = INT(o.breaths, 0, 9, 0);
  if (o.rerolls !== undefined) d.rerolls = INT(o.rerolls, 0, 99, 0);
  return d;
}

/** The JSON a save stores for a run (drops the legacy harness maps). @param {RunState} run */
export function serializeRun(run) {
  const o = /** @type {any} */ ({ ...run });
  delete o.visits; delete o.rests; delete o.plan;
  return JSON.parse(JSON.stringify(o));
}
