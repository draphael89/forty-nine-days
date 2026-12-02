// Run templates: which rooms each realm offers the 49-day run, read from the realm indexes' metadata
// (docs/contract-requests.md "R5 · RUN DIRECTOR -> REALM builders") or, without metadata, from the room
// defs themselves (def.realm, def.kind, def.half, def.run).
//
//   buildRegistry(sources)  -> Registry      sources: [{ realm?, rooms: { id: def }, meta?: RunMeta }]
//   registryFromRooms(ROOMS, metas?)         the same from one flat room map (the game's ROOMS)
//   roleOf(kind)                             'fight' | 'elite' | 'treasure' | 'shop' | 'rest' | 'offering' | 'light_shrine'
//                                            | 'mask_hall' | 'antechamber' | 'transition' | 'boss' | 'final_boss' | null
//
// A realm with no template for a role falls back inside the realm first (see FALLBACK_ROLES), then to the
// stand-in realm (preta: the rooms that exist since R4). A stand-in template is marked `standIn: true`, and
// the run's info says so; nothing pretends a missing room exists.
//
// Owner: RUN DIRECTOR (R5). DOM-free.

/** The realms a run crosses, in order, and the realm whose rooms stand in for a realm that has none yet. */
export const RUN_REALMS = Object.freeze(['preta', 'naraka', 'deva', 'wheel']);
export const STAND_IN_REALM = 'preta';
/** the harness test rooms carry a realm and a kind but are never part of a run */
export const TEST_ROOM_IDS = Object.freeze(['test', 'test2']);

/** rooms a realm opens on when its metadata names none (`first: true`): Lantern Street is day 2 since R4 (scenes/flow.js) */
const FIRST_ROOMS = Object.freeze(['lantern_street']);

/** room kind (format v1 `def.kind`, DESIGN_LOCK realms[].rooms[].kind, shared_rooms[].kind) -> the run's role for it */
const KIND_ROLE = Object.freeze({
  combat: 'fight', vertical: 'fight', gauntlet: 'fight', combat_puzzle: 'fight', traversal: 'fight',
  elite: 'elite', treasure: 'treasure',
  shop: 'shop', rest: 'rest', offering: 'offering',
  light_shrine: 'light_shrine', shrine: 'light_shrine', boon: 'light_shrine',
  mask_hall: 'mask_hall', mask: 'mask_hall',
  antechamber: 'antechamber', rest_corridor: 'antechamber',
  transition: 'transition',
  boss: 'boss', final_boss: 'final_boss', knot: 'final_boss',
});
/** @param {string} kind @returns {string | null} */
export const roleOf = (kind) => KIND_ROLE[String(kind ?? '')] ?? null;

/**
 * When a realm has no template of a role, the roles tried next, in order (inside the realm, then in the
 * stand-in realm). The last resort is always any fight room.
 */
export const FALLBACK_ROLES = Object.freeze({
  light_shrine: ['rest', 'antechamber', 'offering', 'fight'],
  mask_hall: ['rest', 'antechamber', 'offering', 'fight'],
  shop: ['rest', 'antechamber', 'fight'],
  antechamber: ['rest', 'fight'],
  offering: ['rest', 'fight'],
  rest: ['antechamber', 'fight'],
  treasure: ['fight'],
  elite: ['fight'],
  transition: ['fight'],
  boss: ['elite', 'fight'],
  final_boss: ['boss', 'elite', 'fight'],
  fight: [],
});

/**
 * @typedef {Object} Template
 * @property {string} id       the room def's id
 * @property {string} key      the key the room is registered under ("realm/id" when the flat id is taken by another realm)
 * @property {string} realm
 * @property {string} kind     the room's own kind
 * @property {string} role     see roleOf
 * @property {'hot'|'cold'|'both'} half
 * @property {number} weight
 * @property {boolean} mirror  the realm says its hooks paint a mirrored def correctly
 * @property {string | null} entry   door id the hero arrives through (null: the left-side door)
 * @property {string[] | null} exits door ids that lead on (null: every other door with a target)
 * @property {number[][] | null} doorSpots  feet tiles for the reward doors
 * @property {number[] | null} rewardSpot   feet tile for the reward light
 * @property {boolean} first    the realm's first room (the day the realm opens on)
 * @property {boolean} [standIn]
 *
 * @typedef {{ realm?: string, templates?: any[] }} RunMeta
 * @typedef {{ realms: Record<string, Template[]>, all: Template[], byKey: Record<string, Template>, problems: string[] }} Registry
 */

const HALVES = new Set(['hot', 'cold', 'both']);

/**
 * @param {any} def @param {string} key @param {any} [m] metadata row for this room
 * @returns {Template | null}
 */
function templateOf(def, key, m = {}) {
  if (!def || typeof def !== 'object' || def.format !== 1) return null;
  const run = (def.run && typeof def.run === 'object') ? def.run : {};
  const kind = String(m.kind ?? run.kind ?? def.kind ?? '');
  const role = roleOf(kind);
  if (!role) return null;
  const half = m.half ?? run.half ?? def.half ?? 'both';
  const spots = m.doorSpots ?? run.doorSpots ?? null, spot = m.rewardSpot ?? run.rewardSpot ?? null;
  return {
    id: String(def.id), key, realm: String(m.realm ?? def.realm ?? ''), kind, role,
    half: HALVES.has(half) ? half : 'both',
    weight: Number.isFinite(m.weight ?? run.weight) ? Math.max(0.01, Number(m.weight ?? run.weight)) : 1,
    mirror: (m.mirror ?? run.mirror) === true,
    entry: typeof (m.entry ?? run.entry) === 'string' ? (m.entry ?? run.entry) : null,
    exits: Array.isArray(m.exits ?? run.exits) ? (m.exits ?? run.exits).map(String) : null,
    doorSpots: Array.isArray(spots) ? spots.filter((s) => Array.isArray(s) && s.length >= 2).map((s) => [Number(s[0]), Number(s[1])]) : null,
    rewardSpot: Array.isArray(spot) && spot.length >= 2 ? [Number(spot[0]), Number(spot[1])] : null,
    first: (m.first ?? run.first) === true || FIRST_ROOMS.includes(String(def.id)),
  };
}

/**
 * @param {{ realm?: string, rooms: Record<string, any>, meta?: RunMeta | null }[]} sources
 * @returns {Registry}
 */
export function buildRegistry(sources) {
  /** @type {Registry} */
  const reg = { realms: {}, all: [], byKey: {}, problems: [] };
  for (const r of RUN_REALMS) reg.realms[r] = [];
  const seen = new Set();
  for (const src of sources) {
    if (!src || !src.rooms) continue;
    const rows = Array.isArray(src.meta?.templates) ? src.meta.templates : null;
    /** @type {Record<string, any>} */ const byId = {};
    if (rows) for (const row of rows) if (row && typeof row.id === 'string') byId[row.id] = row;
    for (const [key, def] of Object.entries(src.rooms)) {
      if (!def || seen.has(def)) continue;               // an alias of a room already taken (hub / ford)
      const id = String(def.id ?? key);
      // with a metadata list, only the listed rooms are run rooms; without one, every room with a run kind is
      if (rows && !byId[id] && !byId[key]) continue;
      const t = templateOf(def, key, byId[id] ?? byId[key] ?? {});
      if (!t) { if (rows) reg.problems.push(`${key}: kind '${def.kind}' is not a run kind`); continue; }
      if (src.realm && !t.realm) t.realm = src.realm;
      if (!reg.realms[t.realm]) continue;                 // hub, test rooms
      seen.add(def);
      reg.realms[t.realm].push(t); reg.all.push(t); reg.byKey[t.key] = t;
    }
    if (rows) for (const row of rows) if (row && typeof row.id === 'string' && !Object.values(src.rooms).some((d) => d && d.id === row.id) && !src.rooms[row.id]) reg.problems.push(`metadata lists '${row.id}' but no such room is exported`);
  }
  // a stable order (never the import or insertion order): by key
  for (const r of RUN_REALMS) reg.realms[r].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  reg.all.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return reg;
}

/**
 * The registry of one flat room map (the game's ROOMS: id or "realm/id" -> def).
 * @param {Record<string, any>} rooms @param {Record<string, RunMeta | null | undefined>} [metas] realm -> metadata
 * @param {{ exclude?: string[] }} [o]  room ids that are never run rooms (default: the harness test rooms)
 */
export function registryFromRooms(rooms, metas = {}, o = {}) {
  const exclude = new Set(o.exclude ?? TEST_ROOM_IDS);
  /** @type {Record<string, Record<string, any>>} */ const byRealm = {};
  for (const [key, def] of Object.entries(rooms)) {
    if (!def || typeof def !== 'object' || def.placeholder || exclude.has(key) || exclude.has(def.id)) continue;
    const realm = String(def.realm ?? '');
    (byRealm[realm] ??= {})[key] = def;
  }
  // "realm/id" keys win over a flat alias of the same def (the flat key may belong to another realm's room)
  const sources = [];
  for (const realm of RUN_REALMS) {
    const all = byRealm[realm] ?? {};
    /** @type {Record<string, any>} */ const pick = {};
    for (const [key, def] of Object.entries(all)) {
      const scoped = `${realm}/${def.id}`;
      if (key === scoped || !all[scoped]) pick[key] = def;
    }
    sources.push({ realm, rooms: pick, meta: metas[realm] ?? null });
  }
  return buildRegistry(sources);
}

/**
 * The metadata object of a realm index module, whatever it is called (RUN_META, META, <REALM>_META).
 * @param {Record<string, any> | null | undefined} mod @param {string} realm @returns {RunMeta | null}
 */
export function metaOf(mod, realm) {
  if (!mod) return null;
  for (const name of ['RUN_META', 'META', `${realm.toUpperCase()}_META`, `${realm.toUpperCase()}_RUN_META`]) {
    const m = mod[name];
    if (m && typeof m === 'object' && Array.isArray(m.templates)) return m;
  }
  return null;
}

/**
 * The rooms of a realm index module: every export whose name ends in _ROOMS (PRETA_ROOMS ...), merged.
 * @param {Record<string, any> | null | undefined} mod @returns {Record<string, any>}
 */
export function roomsOf(mod) {
  /** @type {Record<string, any>} */ const out = {};
  if (!mod) return out;
  for (const name of Object.keys(mod).sort()) {
    if (!/_ROOMS$|^ROOMS$/.test(name)) continue;
    const v = mod[name];
    if (v && typeof v === 'object') for (const [k, d] of Object.entries(v)) if (d && typeof d === 'object' && d.format === 1) out[k] = d;
  }
  return out;
}

/** does a template serve a half? ('both' serves any; a day with no half takes any) */
const inHalf = (t, half) => !half || half === 'both' || t.half === 'both' || t.half === half;

/**
 * Templates for a role on a day of `realm`: the role's own rooms, else the fallback roles in order, inside the
 * realm (half respected) and then in the stand-in realm; rooms in `avoid` (ids) are left out at every step, and
 * only if nothing at all is left is `avoid` ignored. Stand-in templates are copies flagged `standIn`.
 * `strict` stops after the role itself inside the realm (no fallback): the list may then be empty.
 * @param {Registry} reg @param {string} realm @param {string} role @param {string | null} [half]
 * @param {Set<string> | null} [avoid] @param {boolean} [strict]
 * @returns {{ list: Template[], standIn: boolean, role: string }}
 */
export function poolFor(reg, realm, role, half = null, avoid = null, strict = false) {
  const ok = (t) => !avoid || !avoid.has(t.id);
  if (strict) return { list: (reg.realms[realm] ?? []).filter((t) => t.role === role && inHalf(t, half) && ok(t)), standIn: false, role };
  const roles = [role, ...(FALLBACK_ROLES[role] ?? [])];
  if (!roles.includes('fight')) roles.push('fight');
  for (const pass of [0, 1]) {                       // pass 1 ignores `avoid`
    for (const from of realm === STAND_IN_REALM ? [realm] : [realm, STAND_IN_REALM]) {
      const own = from === realm, src = reg.realms[from] ?? [];
      for (const r of roles) {
        const list = src.filter((t) => t.role === r && (own ? inHalf(t, half) : true) && (pass === 1 || ok(t)));
        if (list.length) return { list: own ? list : list.map((t) => ({ ...t, standIn: true })), standIn: !own, role: r };
      }
    }
    if (!avoid) break;
  }
  return { list: [], standIn: true, role };
}
