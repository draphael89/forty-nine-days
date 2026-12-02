// Save data (ARCHITECTURE §7.3): one versioned JSON blob in localStorage.
//
// - Versioned: { v, meta, run }. load() runs the migration chain v -> SAVE_VERSION, then sanitises
//   every field (clamps numbers, drops unknown keys), so a hand-edited or old save can't break the game.
// - Corrupt-save recovery: unparseable JSON, a wrong shape or a version from the future is copied
//   to `<key>.corrupt` (never silently destroyed) and load() returns null; the caller starts fresh.
// - Storage is injected (tests pass a Map-backed fake or a throwing one). With no storage, or when
//   localStorage throws (private mode, blocked site data), it falls back to memory for the session.
// - Never read inside the sim: the shell loads at boot and writes on death/rebirth and settings.
//
// Model from the Emberwick content digest §6.6 (one key, version, migrate then sanitize,
// in-memory fallback); fields from WORLD_BIBLE §3 "What persists".
//
// Owner: SHELL (R4); RUN DIRECTOR (R5: v2 = the run state + the Echo). DOM-free (localStorage is touched only inside defaultStorage()).

import { sanitizeRun } from './run/state.js';
import { sanitizeHub, defaultHub, readHub } from './hub/state.js';   // INTEGRATOR R5 (HUB STATIONS request): the hub state persists

/** R5 (RUN DIRECTOR): v2 saves the whole run state mid-run (run/state.js) and the Echo of the last death. */
export const SAVE_VERSION = 2;
export const SAVE_KEY = 'fortynine.save';

/**
 * @typedef {Object} SaveMeta
 * @property {number} deaths @property {number} runs @property {number} clears
 * @property {number} merit @property {number} beads @property {number} incense
 * @property {number} lampsLit  lamp niches burning (7 at the start, 49 max)
 * @property {string|null} lastKiller @property {string|null} lastRealm @property {number} lastDay
 * @property {number} bestDay
 * @property {Record<string, number>} relationships  wen kaal tsel bo
 * @property {Record<string, boolean>} flags  persistent story flags
 * @property {string[]} seenLines  dialogue line ids already played (once-lines)
 * @property {SaveEcho | null} echo  the last death, for the Echo next run (WORLD_BIBLE §5.1)
 * @typedef {{ day: number, realm: string, room: string, weapon: string, mask: string | null, boons: { id: string, rarity: string }[], hp: number, joss: number }} SaveEcho
 * @typedef {import('./run/state.js').RunState | null} SaveRun
 * @typedef {{ v: number, meta: SaveMeta, run: SaveRun }} SaveV1
 */

/** @returns {SaveV1} */
export function defaultSave() {
  return {
    v: SAVE_VERSION,
    meta: {
      deaths: 0, runs: 0, clears: 0, merit: 0, beads: 0, incense: 0, lampsLit: 7,
      lastKiller: null, lastRealm: null, lastDay: 0, bestDay: 0,
      relationships: { wen: 0, kaal: 0, tsel: 0, bo: 0 }, flags: {}, seenLines: [], echo: null,
      hub: defaultHub(),                                   // INTEGRATOR R5
    },
    run: null,
  };
}

/**
 * Migration chain: MIGRATIONS[n] upgrades a v=n object to v=n+1. Version 0 is the pre-release
 * shape ({ version, deaths, ... } flat) so the hook is exercised by the check.
 * @type {Record<number, (o: any) => any>}
 */
export const MIGRATIONS = {
  0: (o) => ({ v: 1, meta: { deaths: o.deaths, merit: o.merit, lastKiller: o.killer ?? null, lampsLit: o.lamps }, run: null }),
  // R5: v1 never wrote a run (R4 cleared it at every death and rebirth) and had no Echo; the meta carries over as is
  1: (o) => ({ ...o, v: 2, meta: o.meta && typeof o.meta === 'object' ? { ...o.meta, echo: null } : o.meta, run: null }),
};

const NUM = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
const STR = (v, max = 64) => (typeof v === 'string' && v.length <= max ? v : null);

/**
 * Clamp and complete a (migrated) save. Unknown keys are dropped.
 * @param {any} o @returns {SaveV1}
 */
export function sanitizeSave(o) {
  const d = defaultSave();
  const m = (o && typeof o.meta === 'object' && o.meta) || {};
  const meta = d.meta;
  meta.deaths = NUM(m.deaths, 0, 1e6, 0);
  meta.runs = NUM(m.runs, 0, 1e6, 0);
  meta.clears = NUM(m.clears, 0, 1e6, 0);
  meta.merit = NUM(m.merit, 0, 99999, 0);
  meta.beads = NUM(m.beads, 0, 9999, 0);
  meta.incense = NUM(m.incense, 0, 999, 0);
  meta.lampsLit = NUM(m.lampsLit, 7, 49, 7);
  meta.lastKiller = STR(m.lastKiller);
  meta.lastRealm = STR(m.lastRealm, 16);
  meta.lastDay = NUM(m.lastDay, 0, 49, 0);
  meta.bestDay = NUM(m.bestDay, 0, 49, 0);
  for (const k of Object.keys(meta.relationships)) meta.relationships[k] = NUM(m.relationships?.[k], 0, 10, 0);
  if (m.flags && typeof m.flags === 'object') for (const [k, v] of Object.entries(m.flags)) if (typeof k === 'string' && k.length <= 48 && v === true) meta.flags[k] = true;
  if (Array.isArray(m.seenLines)) meta.seenLines = m.seenLines.filter((s) => typeof s === 'string' && s.length <= 48).slice(0, 2000);
  meta.echo = sanitizeEcho(m.echo);
  // INTEGRATOR R5 (HUB STATIONS request): meta.hub, else the 'hub~NN~' pieces an R5 save wrote into seenLines before this line existed
  meta.hub = m.hub && typeof m.hub === 'object' ? sanitizeHub(m.hub) : readHub({ seenLines: meta.seenLines });
  return { v: SAVE_VERSION, meta, run: sanitizeRun(o?.run) };
}

/** @param {any} e @returns {SaveEcho | null} */
function sanitizeEcho(e) {
  if (!e || typeof e !== 'object' || typeof e.day !== 'number') return null;
  const id = (v, n = 48) => (typeof v === 'string' && /^[a-z0-9_/:-]{1,48}$/i.test(v) ? v.slice(0, n) : null);
  return {
    day: NUM(e.day, 2, 49, 2), realm: id(e.realm, 16) ?? 'preta', room: id(e.room) ?? '', weapon: id(e.weapon, 24) ?? 'ferry_pole', mask: id(e.mask, 24),
    boons: Array.isArray(e.boons) ? e.boons.slice(0, 2).filter((b) => b && id(b.id)).map((b) => ({ id: b.id, rarity: id(b.rarity, 12) ?? 'common' })) : [],
    hp: NUM(e.hp, 1, 999, 60), joss: NUM(e.joss, 0, 99999, 0),
  };
}

/**
 * localStorage when it works, else an in-memory map (private mode, blocked data, Node).
 * @returns {{ getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void, kind: string }}
 */
export function defaultStorage() {
  try {
    const ls = /** @type {any} */ (globalThis).localStorage; // dom-ok (the one storage touch point; memory fallback below)
    if (ls) { const probe = '__fortynine_probe'; ls.setItem(probe, '1'); ls.removeItem(probe); return Object.assign(Object.create(null), { getItem: (k) => ls.getItem(k), setItem: (k, v) => ls.setItem(k, v), removeItem: (k) => ls.removeItem(k), kind: 'localStorage' }); }
  } catch { /* fall through to memory */ }
  return memoryStorage();
}
export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, kind: 'memory' };
}

/**
 * @param {{ storage?: ReturnType<typeof defaultStorage>, key?: string, migrations?: Record<number, (o: any) => any>, version?: number }} [opts]
 */
export function createSaveStore(opts = {}) {
  let storage = opts.storage ?? null;
  const key = opts.key ?? SAVE_KEY;
  const migrations = opts.migrations ?? MIGRATIONS;
  const version = opts.version ?? SAVE_VERSION;
  const st = () => (storage ??= defaultStorage());
  const store = {
    key,
    /** 'ok' | 'empty' | 'corrupt' | 'future' | 'unreadable' | 'migrated' — what the last load() found */
    lastLoad: 'empty',
    /** @type {string | null} */
    lastError: null,
    /** @returns {SaveV1 | null} */
    load() {
      store.lastError = null;
      let raw;
      try { raw = st().getItem(key); } catch (e) { store.lastLoad = 'unreadable'; store.lastError = String(e); storage = memoryStorage(); return null; }
      if (raw === null || raw === undefined) { store.lastLoad = 'empty'; return null; }
      let o;
      try { o = JSON.parse(raw); } catch (e) { return quarantine(raw, 'corrupt', String(e)); }
      if (!o || typeof o !== 'object' || Array.isArray(o)) return quarantine(raw, 'corrupt', 'not an object');
      let v = typeof o.v === 'number' ? o.v : typeof o.version === 'number' ? 0 : NaN;
      if (!Number.isInteger(v) || v < 0) return quarantine(raw, 'corrupt', 'no version');
      if (v > version) return quarantine(raw, 'future', `version ${v} > ${version}`);
      let migrated = false;
      try {
        while (v < version) {
          const f = migrations[v];
          if (!f) return quarantine(raw, 'corrupt', `no migration from v${v}`);
          o = f(o); v++; migrated = true;
          if (!o || o.v !== v) return quarantine(raw, 'corrupt', `migration to v${v} produced the wrong version`);
        }
      } catch (e) { return quarantine(raw, 'corrupt', `migration threw: ${e}`); }
      if (typeof o.meta !== 'object' || o.meta === null) return quarantine(raw, 'corrupt', 'no meta');
      store.lastLoad = migrated ? 'migrated' : 'ok';
      const s = sanitizeSave(o);
      if (migrated) store.save(s);
      return s;
    },
    /** @param {SaveV1} state @returns {boolean} */
    save(state) {
      try { st().setItem(key, JSON.stringify(sanitizeSave(state))); return true; }
      catch (e) { store.lastError = String(e); storage = memoryStorage(); try { storage.setItem(key, JSON.stringify(sanitizeSave(state))); } catch { /* */ } return false; }
    },
    wipe() { try { st().removeItem(key); st().removeItem(`${key}.corrupt`); } catch { /* */ } },
    /** the quarantined blob, if any */
    corruptBlob() { try { return st().getItem(`${key}.corrupt`); } catch { return null; } },
    storageKind: () => st().kind ?? 'custom',
  };
  function quarantine(raw, why, err) {
    store.lastLoad = why; store.lastError = err;
    try { st().setItem(`${key}.corrupt`, String(raw)); st().removeItem(key); } catch { /* */ }
    return null;
  }
  return store;
}

let _default = /** @type {ReturnType<typeof createSaveStore> | null} */ (null);
const def = () => (_default ??= createSaveStore());
/** ARCHITECTURE §7.3 module-level API (default store, localStorage). */
export const load = () => def().load();
/** @param {SaveV1} state */
export const save = (state) => def().save(state);
export const wipe = () => def().wipe();
