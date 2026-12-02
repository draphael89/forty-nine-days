// What the Ford of Lamps and the day-49 arena SHOW of the soul's progress: niches lit, alcoves lit, freed animals,
// the ending in progress. Room bake hooks receive only (room, baked, seed), so the shell hands the save's state in
// here before it enters the hub or the arena (contract request R5 HUB -> SHELL: `setHubView(hubViewOf(save.meta))`).
// Default = a fresh save (7 lamps, nothing cut). Owner: HUB STATIONS (R5). DOM-free.

import { readHub, nichesLit } from './state.js';

const DEF = Object.freeze({ lamps: 7, links: 0, freed: 0, ending: null, endingT: 0 });
let cur = { ...DEF };

/** @param {{ lamps?: number, links?: number, freed?: number, ending?: null | 'true' | 'ordinary', endingT?: number }} v */
export function setHubView(v) { cur = { ...DEF, ...(v ?? {}) }; cur.lamps = Math.max(7, Math.min(49, cur.lamps | 0)); cur.links &= 0xfff; cur.freed &= 7; return cur; }
export const hubView = () => cur;
export const resetHubView = () => setHubView(DEF);
/** the view of a save's meta @param {any} meta */
export function hubViewOf(meta) { const h = readHub(meta); return { lamps: nichesLit(h), links: h.links, freed: h.freed, ending: null, endingT: 0 }; }
