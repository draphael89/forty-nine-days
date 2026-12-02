// Synchronous event bus. Gameplay emits events; FX, audio, camera and UI listen (technique
// from the Emberwick engine digest §6: "events, not direct calls"). DOM-free.
//
// emit() passes up to four positional arguments and never allocates, so it is safe in the
// tick. Listeners run in subscription order, which keeps replays deterministic.
//
// FROZEN after R3 (core). Contract and the event list: docs/ARCHITECTURE.md §3.5.

/** Known event names. Emitting a name not listed here throws in dev (catches typos). */
export const EVENTS = /** @type {const} */ ([
  // run / scenes
  'scene:enter', 'scene:exit', 'room:enter', 'room:exit', 'room:clear', 'door:open',
  // player movement
  'player:jump', 'player:double-jump', 'player:land', 'player:step', 'player:dash',
  'player:wall-slide', 'player:wall-jump', 'player:drop', 'player:hurt', 'player:die', 'player:heal',
  // combat
  'hit', 'kill', 'telegraph', 'projectile:spawn', 'boss:phase',
  // feel
  'hitstop', 'shake', 'kick', 'flash', 'slowmo',
  // audio / ui requests
  'sfx', 'music', 'ambience', 'ui:toast', 'pickup',
]);

const KNOWN = new Set(EVENTS);

/**
 * @typedef {(a?: any, b?: any, c?: any, d?: any) => void} Listener
 */

/** @param {{ strict?: boolean }} [opts] strict: throw on unknown event names (default true) */
export function createEvents(opts = {}) {
  const strict = opts.strict ?? true;
  /** @type {Map<string, Listener[]>} */
  const map = new Map();
  let depth = 0;
  const bus = {
    /** @param {string} type @param {Listener} fn @returns {() => void} unsubscribe */
    on(type, fn) {
      if (strict && !KNOWN.has(type) && !type.startsWith('x:')) throw new Error(`unknown event '${type}' (add it to EVENTS or prefix 'x:')`);
      let list = map.get(type);
      if (!list) { list = []; map.set(type, list); }
      // copy-on-write so a listener added during emit does not run in that emit
      map.set(type, [...list, fn]);
      return () => bus.off(type, fn);
    },
    /** @param {string} type @param {Listener} fn */
    off(type, fn) {
      const list = map.get(type);
      if (!list) return;
      map.set(type, list.filter((f) => f !== fn));
    },
    /** @param {string} type @param {Listener} fn */
    once(type, fn) {
      const off = bus.on(type, (a, b, c, d) => { off(); fn(a, b, c, d); });
      return off;
    },
    /** Synchronous, allocation-free. Names prefixed 'x:' are free-form (builder experiments). */
    emit(type, a, b, c, d) {
      const list = map.get(type);
      if (!list) {
        if (strict && !KNOWN.has(type) && !type.startsWith('x:')) throw new Error(`unknown event '${type}'`);
        return;
      }
      if (++depth > 32) { depth--; throw new Error(`event recursion through '${type}'`); }
      try { for (let i = 0; i < list.length; i++) list[i](a, b, c, d); }
      finally { depth--; }
    },
    /** remove every listener (scene change) */
    clear() { map.clear(); },
    count: (type) => (map.get(type)?.length ?? 0),
  };
  return bus;
}
