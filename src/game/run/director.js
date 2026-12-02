// The run director: turns (run state, registry) into "which room, which waves, which doors, which reward" for
// every day of the 49, and keeps the run state's day bookkeeping. DOM-free; the play scene (scenes/play.js) and
// the shell (game.js) call it, the room-side presentation is run/room_run.js.
//
//   const dir = createDirector(rooms, { metas })           rooms = the game's ROOMS; metas = realm -> RUN_META
//   dir.plan(seed) -> Itinerary                            cached per seed (itinerary.js)
//   dir.option(run, day = run.day, k = run.option)         the DayOption of a day
//   dir.doors(run) -> DayOption[]                          tomorrow's options: the doors of today's room
//   dir.compose(run, { isFlyer }) -> { def, key, option, seed, calm }    today's room def (compose.js)
//   dir.enterDay(run, day, k)                              run.day / option / realm / room / today / path / Pull
//   dir.crossing(fromDay, toDay) -> realm | null           a realm boundary between two days (transition sequence)
//   describeReward(reward, option) -> { label, verb, look, ramp, icon }   door preview + orb text
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { registryFromRooms } from './templates.js';
import { buildItinerary, realmOfDay, anchorOf, CALENDAR } from './itinerary.js';
import { composeDay } from './compose.js';
import { daySeed } from './state.js';

/** roles that are calm days: no enemies, the reward is there from the start */
export const CALM_ROLES = Object.freeze(['light_shrine', 'mask_hall', 'shop', 'rest', 'offering', 'antechamber']);

/** the Light ramp of each of the Five Lights (ui ramps: every realm palette carries them) */
export const LIGHT_RAMP = Object.freeze({ fire: 'ui.light_fire_red', water: 'ui.light_water_green', wind: 'ui.light_wind_white', sky: 'ui.light_sky_blue', earth: 'ui.light_earth_yellow' });
const LIGHT_NAME = Object.freeze({ fire: 'Fire', water: 'Water', wind: 'Wind', sky: 'Sky', earth: 'Earth' });

/**
 * What a door / reward light shows and says. `look` is how the doorway glows (WORLD_BIBLE §5: Bright = a dazzling
 * emissive doorway with an edge flare, Dull = a soft low-saturation glow, fixed = the anchor's own light).
 * `icon` names the glyph painted in the doorway (run/door_art.js).
 * @param {{ type: string, light?: string, amount?: number, pct?: number, trait?: string }} r
 * @param {{ light?: string } | null} [option]
 */
export function describeReward(r, option = null) {
  const L = r.light && LIGHT_RAMP[r.light] ? r.light : null;
  const look = option?.light === 'bright' ? 'bright' : option?.light === 'dull' ? 'dull' : 'fixed';
  switch (r.type) {
    case 'boon': return { label: L ? `A boon of ${LIGHT_NAME[L]}` : 'A boon', verb: 'Take the light', look, ramp: L ? LIGHT_RAMP[L] : 'ui.pickup_pearl', icon: 'boon', light: L };
    case 'elite': return { label: `A strong one waits. A boon of ${LIGHT_NAME[L ?? 'wind']}`, verb: 'Take the light', look, ramp: LIGHT_RAMP[L ?? 'wind'], icon: 'elite', light: L };
    case 'union': return { label: 'Two lights, joined', verb: 'Take the light', look, ramp: LIGHT_RAMP[L ?? 'earth'], icon: 'union', light: L };
    // a Dull door keeps to the dark steps of a low ramp (WORLD_BIBLE §5: a soft, low-saturation glow), never the pearl
    case 'joss': return { label: `Joss, ${r.amount ?? 60}`, verb: 'Gather', look, ramp: look === 'dull' ? 'ui.light_earth_yellow' : 'ui.pickup_pearl', icon: 'joss' };
    case 'heal': return { label: `Rest the body, ${r.amount ?? 25} health`, verb: 'Drink', look, ramp: 'ui.hp_red', icon: 'heal' };
    case 'heal_shrine': return { label: `A healing shrine, ${r.pct ?? 40}%`, verb: 'Drink', look, ramp: 'ui.hp_red', icon: 'heal' };
    case 'shop': return { label: 'A pawn-stall', verb: 'Trade', look, ramp: 'ui.light_earth_yellow', icon: 'shop' };
    case 'rest': return { label: 'A place to rest', verb: 'Rest', look, ramp: 'ui.fading_grey', icon: 'rest' };
    case 'offering': return { label: 'An offering of incense', verb: 'Offer', look, ramp: look === 'dull' ? 'ui.fading_grey' : 'ui.panel_text', icon: 'offering' };
    case 'mask': return { label: "A past life's mask", verb: 'Lift the mask', look, ramp: 'ui.pickup_pearl', icon: 'mask' };
    case 'antechamber': return { label: 'The antechamber', verb: 'Gather', look, ramp: 'ui.pickup_pearl', icon: 'heal' };
    case 'boss': return { label: 'The keeper of this realm', verb: 'Take', look, ramp: 'ui.wrath', icon: 'boss' };
    case 'knot': return { label: 'The Knot', verb: 'Take', look, ramp: 'ui.wrath', icon: 'boss' };
    default: return { label: 'The way on', verb: 'Go', look, ramp: 'ui.panel_text', icon: 'none' };
  }
}

/**
 * Is a day calm (no fight)? A calm anchor, or a Dull rest / shop / offering door that leads into a room of that
 * role. A heal shrine or a Joss pile in a fight room is not calm (the reward waits behind the fight).
 * @param {any} option
 */
export function isCalm(option) {
  if (!option) return false;
  // the fixed calm anchors: the Light Shrine (a free boon), the Mask Hall, the shop, the antechamber
  if (option.light === 'fixed') return ['boon', 'mask', 'shop', 'antechamber'].includes(option.reward?.type);
  if (option.light === 'dull') return CALM_ROLES.includes(option.role) && option.role === option.reward?.type;
  return false;
}

/**
 * @param {Record<string, any>} rooms @param {{ metas?: Record<string, any> }} [o]
 */
export function createDirector(rooms, o = {}) {
  let registry = registryFromRooms(rooms, o.metas ?? {});
  /** @type {Map<number, any>} */ const cache = new Map();
  const dir = {
    rooms,
    get registry() { return registry; },
    /** re-read the registry (a realm registered late) */
    refresh(metas = o.metas ?? {}) { registry = registryFromRooms(rooms, metas); cache.clear(); },
    /** @param {number} seed */
    plan(seed) {
      seed >>>= 0;
      let it = cache.get(seed);
      if (!it) { it = buildItinerary(seed, registry); cache.set(seed, it); if (cache.size > 8) cache.delete(cache.keys().next().value); }
      return it;
    },
    /** @param {any} run @param {number} [day] @param {number} [k] */
    option(run, day = run.day, k = run.option) {
      const p = dir.plan(run.seed).days[day];
      if (!p || !p.options.length) return null;
      return p.options[Math.max(0, Math.min(p.options.length - 1, k | 0))];
    },
    /** tomorrow's options (the doors of today's room); empty on day 49 @param {any} run */
    doors(run) {
      if (run.day >= CALENDAR.days) return [];
      return dir.plan(run.seed).days[run.day + 1]?.options ?? [];
    },
    /**
     * Today's room def, composed for the day.
     * @param {any} run @param {{ isFlyer?: (t: string) => boolean, known?: (t: string) => boolean }} [c]
     */
    compose(run, c = {}) {
      const op = dir.option(run);
      if (!op) return null;
      const base = rooms[op.room];
      if (!base) return null;
      const seed = daySeed(run, run.day, run.option);
      const calm = isCalm(op);
      const def = composeDay(base, op, { day: run.day, seed, calm, isFlyer: c.isFlyer, known: c.known });
      return { def, key: op.room, option: op, seed, calm };
    },
    /**
     * Step the run state onto a day through door k (k = 0 for an anchor or a single door).
     * @param {any} run @param {number} day @param {number} [k]
     */
    enterDay(run, day, k = 0) {
      const p = dir.plan(run.seed).days[day];
      const kk = p && p.options.length ? Math.max(0, Math.min(p.options.length - 1, k | 0)) : 0;
      const op = p?.options[kk] ?? null;
      const fresh = run.today?.day !== day;
      run.day = day; run.option = kk; run.realm = realmOfDay(day); run.room = op?.room ?? '';
      run.path[day] = kk;
      for (let d = 0; d < day; d++) if (run.path[d] === undefined || run.path[d] === null) run.path[d] = 0;
      if (fresh) {
        // a Dull door taken adds 1 Pull (WORLD_BIBLE §5); counted once per day, on the day's first entry
        if (op?.light === 'dull') run.pull++;
        run.today = { day, phase: op && isCalm(op) ? 'reward' : 'fight', rewarded: false, shop: [] };
      }
      return op;
    },
    /** the realm a day crossing enters (17 -> naraka, 33 -> deva, 49 -> wheel), or null inside a realm */
    crossing(fromDay, toDay) {
      const a = realmOfDay(fromDay), b = realmOfDay(toDay);
      return a !== b && toDay > 1 ? b : null;
    },
    anchorOf,
  };
  return dir;
}
