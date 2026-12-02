// Game flow as data: which scene an event leads to from each scene. The shell (game.js) asks this
// table for EVERY in-game scene change, so the table is the flow's one source of truth and a Node
// check can walk it without a browser (tools/checks/shell.mjs `flow-table`, with a mutated table as
// the control that must fail).
//
//   title --continue|new--> hub --descend--> dive (day 1) --land--> room (day 2) --door--> room ...
//   room --die--> death (WORLD_BIBLE §3 "At each death") --reborn--> hub (deaths + 1)
//   hub | dive | room --quit--> title (pause menu)
//
// The run plan (which room a day opens) also lives here: day 1 is the dive (DESIGN_LOCK
// run.structure wheel_well), day 2 is Lantern Street when the room registry has it.
//
// Owner: SHELL. DOM-free.

/** @typedef {'continue'|'new'|'descend'|'land'|'door'|'die'|'reborn'|'quit'} FlowEvent */

/** scene -> event -> next scene */
export const FLOW = Object.freeze({
  title: Object.freeze({ continue: 'hub', new: 'hub' }),
  hub: Object.freeze({ descend: 'dive', quit: 'title' }),
  dive: Object.freeze({ land: 'room', quit: 'title' }),
  room: Object.freeze({ door: 'room', die: 'death', quit: 'title' }),
  death: Object.freeze({ reborn: 'hub' }),
});

/** The scripted run every flow gate plays, and the scenes it must pass through. */
export const CANON_EVENTS = Object.freeze(['continue', 'descend', 'land', 'door', 'die', 'reborn']);
export const CANON_PATH = Object.freeze(['title', 'hub', 'dive', 'room', 'room', 'death', 'hub']);

/**
 * Walk a table from `start` through `events`. Unknown edges stop the walk with '!<scene>.<event>'.
 * @param {Record<string, Record<string, string>>} table @param {string} start @param {readonly string[]} events
 * @returns {string[]} the scenes visited, start included
 */
export function walkFlow(table, start, events) {
  const path = [start];
  let cur = start;
  for (const ev of events) {
    const to = table[cur]?.[ev];
    if (!to) { path.push(`!${cur}.${ev}`); break; }
    path.push(to); cur = to;
  }
  return path;
}

/** Every scene named by a table (sources and targets). @param {Record<string, Record<string, string>>} table */
export function flowScenes(table) {
  const s = new Set(Object.keys(table));
  for (const edges of Object.values(table)) for (const to of Object.values(edges)) s.add(to);
  return [...s];
}

/**
 * A live flow: the table plus debug reroutes (the browser gate's negative control breaks one
 * edge and the same scripted run must then fail) and a short log of the transitions taken.
 * @param {Record<string, Record<string, string>>} [table]
 */
export function createFlow(table = FLOW) {
  /** @type {Map<string, string>} */ const reroutes = new Map();
  /** @type {string[]} */ const log = [];
  return {
    /** @param {string} from @param {string} ev @returns {string | null} */
    next(from, ev) { return reroutes.get(`${from}.${ev}`) ?? table[from]?.[ev] ?? null; },
    /** record a transition that was actually started @param {string} from @param {string} ev @param {string} to */
    took(from, ev, to) { log.push(`${from}.${ev}>${to}`); if (log.length > 32) log.shift(); },
    /** debug: send one edge somewhere else ('' or null restores it) */
    reroute(from, ev, to) { if (to) reroutes.set(`${from}.${ev}`, to); else reroutes.delete(`${from}.${ev}`); },
    reset() { reroutes.clear(); log.length = 0; },
    info: () => ({ log: log.slice(-12), reroutes: [...reroutes].map(([k, v]) => `${k}>${v}`) }),
  };
}

// ---- the run plan --------------------------------------------------------------------------------

/** The run's fixed days (DESIGN_LOCK run.structure). */
export const DAY_DIVE = 1, DAY_FIRST_ROOM = 2, DAY_LAST = 49;
/** Rooms tried, in order, for the first day after the dive (Lantern Street, day 2). */
export const FIRST_ROOM_IDS = Object.freeze(['preta/lantern_street', 'lantern_street']);

/**
 * The room the dive lands in: Lantern Street when the registry has it, else the hub door's own
 * target, else the first run room there is.
 * @param {Record<string, any>} rooms @param {{ room?: string } | null | undefined} doorTo
 * @returns {string}
 */
export function firstRoomId(rooms, doorTo) {
  for (const id of FIRST_ROOM_IDS) if (rooms[id]) return id;
  if (doorTo?.room && rooms[doorTo.room]) return doorTo.room;
  if (rooms.test) return 'test';
  const any = Object.keys(rooms).find((k) => k !== 'hub');
  return any ?? 'hub';
}

/** Realm of a run day (DESIGN_LOCK run.structure). @param {number} day */
export function realmOfDay(day) {
  if (day <= 1) return 'wheel';
  if (day <= 16) return 'preta';
  if (day <= 32) return 'naraka';
  if (day <= 48) return 'deva';
  return 'wheel';
}

/**
 * A fresh run's state. HUD-facing numbers come from DESIGN_LOCK: ember max 3 (regen 240 f), one
 * mask chosen at the hub (the Ox is the default), swap cooldown 300 f.
 * @param {number} [maxHp]
 */
export function newRun(maxHp = 100) {
  return {
    day: DAY_DIVE, realm: 'hub', visits: /** @type {Record<string, number>} */ ({}),
    hp: maxHp, maxHp, fading: 0,
    joss: 0, embers: 3, emberMax: 3, emberT: 0,
    masks: /** @type {(string | null)[]} */ (['ox', null]), activeMask: 0, swapCd: 0, swapCdMax: 300,
    affliction: 0,
  };
}
