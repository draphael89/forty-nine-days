// The hub's persistent state: Lamp ranks, Links cut, Kaal's rack, the loadout, Vows, Bo's shelf, gifts, the run
// ledger, the codex, the freed animals and the endings seen. Owner: HUB STATIONS (R5). DOM-free.
//
// Where it lives in the save. src/game/save.js (not this builder's) keeps `meta` and drops every key it does not
// know, so a `meta.hub` object written today vanishes on the next load. Until save.js keeps `meta.hub`
// (docs/contract-requests.md R5 HUB -> SHELL / RUN DIRECTOR: one line, `meta.hub = sanitizeHub(m.hub)`), the blob
// also rides in `meta.seenLines`, which save.js keeps (strings of <= 48 chars, the first 2000): compact JSON cut
// into 'hub~NN~<41 chars>' pieces, written at the FRONT of the list so the 2000 cap never cuts them.
// readHub() prefers meta.hub, then the pieces, then a fresh blob. writeHub() writes both and keeps
// meta.lampsLit (a save.js field) equal to 7 + Lamp ranks bought (DESIGN_LOCK meta_rules: each rank lights a niche).
//
// Relationships, currencies, deaths, runs, clears and flags stay where save.js already keeps them (meta.*).

import { LAMPS, LINKS, VOWS, KEEPSAKES, WEAPONS, MASKS, GIFTABLE, HUB_TUNING, NPC_RULES } from './data.js';

export const HUB_STATE_VERSION = 1;
const CHUNK = 41, PREFIX = 'hub~';

/** @returns {HubState} */
export function defaultHub() {
  return {
    v: HUB_STATE_VERSION,
    lamps: Object.fromEntries(LAMPS.map((l) => [l.id, 0])),
    links: 0,                       // 12-bit mask, bit i = LINKS[i] cut
    weapons: 1,                     // bit i = WEAPONS[i] unlocked (bit 0, the pole, is always set)
    aspects: Object.fromEntries(WEAPONS.map((w) => [w.id, 0])),   // aspects forged per weapon (0..3, in order)
    loadout: { weapon: 'ferry_pole', aspect: -1, mask: 'ox' },
    vows: Object.fromEntries(VOWS.map((v) => [v.id, 0])),
    bestWeight: 0,
    keepsakes: 0,                   // how many of Bo's shelf are unlocked (in shelf order)
    keepsake: /** @type {string|null} */ (null),
    gifts: Object.fromEntries(GIFTABLE.map((n) => [n, -1])),       // meta.runs at the last gift (one per NPC per run)
    beadsPaid: Object.fromEntries(GIFTABLE.map((n) => [n, 0])),    // bit 1: the bead at 5 is paid, bit 2: at 10
    talks: Object.fromEntries([...GIFTABLE, 'yid'].map((n) => [n, 0])),
    ledger: /** @type {{ run: number, day: number, realm: string, by: string, clear: number }[]} */ ([]),
    codex: /** @type {string[]} */ ([]),
    freed: 0,                       // bit 1 rooster, 2 snake, 4 pig: each realm boss's first defeat
    endings: { ordinary: 0, true: 0 },
  };
}
/** @typedef {ReturnType<typeof defaultHub>} HubState */

const int = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);
const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);

/** Clamp and complete any object into a valid HubState (unknown keys dropped). @param {any} o @returns {HubState} */
export function sanitizeHub(o) {
  const h = defaultHub();
  if (!o || typeof o !== 'object') return h;
  for (const l of LAMPS) h.lamps[l.id] = int(o.lamps?.[l.id], 0, l.ranks, 0);
  h.links = int(o.links, 0, (1 << LINKS.length) - 1, 0);
  h.weapons = int(o.weapons, 0, (1 << WEAPONS.length) - 1, 0) | 1;
  for (const w of WEAPONS) h.aspects[w.id] = int(o.aspects?.[w.id], 0, w.aspects.length, 0);
  const lo = o.loadout ?? {};
  const wi = WEAPONS.findIndex((w) => w.id === lo.weapon);
  h.loadout.weapon = wi >= 0 && (h.weapons >> wi) & 1 ? WEAPONS[wi].id : 'ferry_pole';
  h.loadout.aspect = int(lo.aspect, -1, h.aspects[h.loadout.weapon] - 1, -1);
  h.loadout.mask = MASKS.some((m) => m.id === lo.mask) ? lo.mask : 'ox';
  for (const v of VOWS) h.vows[v.id] = int(o.vows?.[v.id], 0, v.ranks, 0);
  h.bestWeight = int(o.bestWeight, 0, 99, 0);
  h.keepsakes = int(o.keepsakes, 0, KEEPSAKES.length, 0);
  const ki = KEEPSAKES.findIndex((k) => k.id === o.keepsake);
  h.keepsake = ki >= 0 && ki < h.keepsakes ? KEEPSAKES[ki].id : null;
  for (const n of GIFTABLE) { h.gifts[n] = int(o.gifts?.[n], -1, 1e6, -1); h.beadsPaid[n] = int(o.beadsPaid?.[n], 0, 3, 0); }
  for (const n of Object.keys(h.talks)) h.talks[n] = int(o.talks?.[n], 0, 1e6, 0);
  if (Array.isArray(o.ledger)) {
    for (const r of o.ledger.slice(-HUB_TUNING.ledger_max)) {
      if (!r || typeof r !== 'object') continue;
      h.ledger.push({ run: int(r.run, 0, 1e6, 0), day: int(r.day, 0, 49, 0), realm: str(r.realm, 12) ?? 'hub', by: (str(r.by, 40) ?? 'the dark'), clear: int(r.clear, 0, 2, 0) });
    }
  }
  if (Array.isArray(o.codex)) h.codex = [...new Set(o.codex.filter((s) => typeof s === 'string' && s.length <= 40))].slice(0, 48);
  h.freed = int(o.freed, 0, 7, 0);
  h.endings.ordinary = int(o.endings?.ordinary, 0, 1e6, 0);
  h.endings.true = int(o.endings?.true, 0, 1e6, 0);
  return h;
}

/** compact JSON (short keys) for the seenLines pieces @param {HubState} h */
function pack(h) {
  return JSON.stringify({
    l: LAMPS.map((x) => h.lamps[x.id]), k: h.links, w: h.weapons, a: WEAPONS.map((x) => h.aspects[x.id]),
    o: [h.loadout.weapon, h.loadout.aspect, h.loadout.mask], v: VOWS.map((x) => h.vows[x.id]), b: h.bestWeight,
    s: [h.keepsakes, h.keepsake], g: GIFTABLE.map((n) => h.gifts[n]), p: GIFTABLE.map((n) => h.beadsPaid[n]),
    t: Object.keys(h.talks).map((n) => h.talks[n]), L: h.ledger.map((r) => [r.run, r.day, r.realm, r.by, r.clear]), c: h.codex, f: h.freed,
    e: [h.endings.ordinary, h.endings.true],
  });
}
/** @param {any} p @returns {HubState} */
function unpack(p) {
  const talksKeys = Object.keys(defaultHub().talks);
  return sanitizeHub({
    lamps: Object.fromEntries(LAMPS.map((x, i) => [x.id, p.l?.[i]])), links: p.k, weapons: p.w,
    aspects: Object.fromEntries(WEAPONS.map((x, i) => [x.id, p.a?.[i]])),
    loadout: { weapon: p.o?.[0], aspect: p.o?.[1], mask: p.o?.[2] }, vows: Object.fromEntries(VOWS.map((x, i) => [x.id, p.v?.[i]])),
    bestWeight: p.b, keepsakes: p.s?.[0], keepsake: p.s?.[1],
    gifts: Object.fromEntries(GIFTABLE.map((n, i) => [n, p.g?.[i]])), beadsPaid: Object.fromEntries(GIFTABLE.map((n, i) => [n, p.p?.[i]])),
    talks: Object.fromEntries(talksKeys.map((n, i) => [n, p.t?.[i]])),
    ledger: Array.isArray(p.L) ? p.L.map((r) => ({ run: r[0], day: r[1], realm: r[2], by: r[3], clear: r[4] })) : [],
    codex: p.c, freed: p.f, endings: { ordinary: p.e?.[0], true: p.e?.[1] },
  });
}

/** The 'hub~NN~...' pieces for meta.seenLines. @param {HubState} h @returns {string[]} */
export function encodeHub(h) {
  const s = pack(h), out = [];
  for (let i = 0, n = 0; i < s.length; i += CHUNK, n++) out.push(`${PREFIX}${String(n).padStart(2, '0')}~${s.slice(i, i + CHUNK)}`);
  return out;
}
/** @param {string[]} lines @returns {HubState | null} */
export function decodeHub(lines) {
  if (!Array.isArray(lines)) return null;
  const parts = lines.filter((s) => typeof s === 'string' && s.startsWith(PREFIX)).map((s) => [Number(s.slice(4, 6)), s.slice(7)]);
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < parts.length; i++) if (parts[i][0] !== i) return null;   // a missing piece: do not guess
  try { return unpack(JSON.parse(parts.map((p) => p[1]).join(''))); } catch { return null; }
}

/** The hub state for a save's meta: meta.hub, else the seenLines pieces, else fresh. @param {any} meta @returns {HubState} */
export function readHub(meta) {
  if (meta && meta.hub && typeof meta.hub === 'object') return sanitizeHub(meta.hub);
  return decodeHub(meta?.seenLines) ?? defaultHub();
}

/** Total Lamp ranks bought. @param {HubState} h */
export const lampRanks = (h) => LAMPS.reduce((n, l) => n + h.lamps[l.id], 0);
/** Niches burning: 7 + one per Lamp rank (DESIGN_LOCK hub.lamps_lit_at_start + meta_rules), never over 49. @param {HubState} h */
export const nichesLit = (h) => Math.min(HUB_TUNING.niches, HUB_TUNING.lamps_at_start + lampRanks(h));
/** @param {HubState} h @param {number} i */
export const linkCut = (h, i) => ((h.links >> i) & 1) === 1;
/** @param {HubState} h */
export const linksCut = (h) => { let n = 0; for (let i = 0; i < LINKS.length; i++) n += (h.links >> i) & 1; return n; };
/** @param {HubState} h */
export const vowWeight = (h) => VOWS.reduce((n, v) => n + h.vows[v.id] * v.weight_per_rank, 0);

/** Write the hub state into a save's meta (both homes; see the header) and keep meta.lampsLit true. @param {any} meta @param {HubState} h */
export function writeHub(meta, h) {
  const clean = sanitizeHub(h);
  meta.hub = clean;
  const rest = Array.isArray(meta.seenLines) ? meta.seenLines.filter((s) => !(typeof s === 'string' && s.startsWith(PREFIX))) : [];
  meta.seenLines = [...encodeHub(clean), ...rest];
  meta.lampsLit = nichesLit(clean);
  return clean;
}

/** relationship 0..10 of a giftable NPC (save.js keeps meta.relationships) @param {any} meta @param {string} npc */
export const relationship = (meta, npc) => Math.max(0, Math.min(NPC_RULES.relationship_max, meta?.relationships?.[npc] ?? 0));

/**
 * What the hub gives the next run (the run director reads this when a run starts; numbers from the lock rows).
 * @param {any} meta @param {HubState} h
 */
export function runModifiers(meta, h) {
  const r = (id) => h.lamps[id] ?? 0, L = (i) => linkCut(h, i);
  const keep = h.keepsake;
  return {
    maxHp: 10 * r('steady_flame') + (L(3) ? 20 : 0) + (keep === 'cracked_bowl' ? 25 : 0),
    breaths: r('second_breath') + (L(9) ? 1 : 0),
    airDashes: r('swift_wick'),
    startJoss: 25 * r('fortune'),
    rerolls: r('clear_sight'),
    resolvePct: 5 * r('resolve'),
    heartRadiusPct: 15 * r('long_wick') + (keep === 'wen_wick_end' ? 30 : 0),
    echoReturnPct: 25 * r('kinship'),
    links: LINKS.filter((_, i) => L(i)).map((l) => l.id),
    vows: { ...h.vows }, weight: vowWeight(h),
    keepsake: keep, weapon: h.loadout.weapon, aspect: h.loadout.aspect, mask: h.loadout.mask,
    trueEndingOpen: L(11),
  };
}
