// Hub dialogue lines (WORLD_BIBLE §3 "How dialogue evolves"): records { id, priority, requires,
// once } tested against the state vector { deaths, last_killer, last_realm, last_day,
// relationship, links_cut, flags }. The highest-priority matching unseen line plays; a pool of
// short barks covers the rest. Lines quoted from WORLD_BIBLE are marked (bible). The others are
// placeholders in each NPC's voice until the writing pass.
//
// Owner: SHELL. DOM-free. Respect rules (WORLD_BIBLE §13): no real liturgy, no deities.

/**
 * @typedef {{ deaths: number, last_killer: string|null, last_realm: string|null, last_day: number, relationship: number, links_cut: number, flags: Record<string, boolean>, rebirth?: boolean }} LineState
 * @typedef {{ id: string, npc: string, priority: number, once: boolean, requires: (s: LineState) => boolean, text: string }} Line
 */

export const SPEAKERS = Object.freeze({
  bo: { name: 'Bo', portrait: 'bead' },
  wen: { name: 'Wen', portrait: 'lamp' },
  tsel: { name: 'Tsel', portrait: 'joss' },
  kaal: { name: 'Kaal', portrait: 'fire' },
  yid: { name: 'Yid, the Mirror', portrait: 'sky' },
});

/** @type {Line[]} */
export const LINES = [
  // Bo: counts deaths, keyed to how the soul died
  { id: 'bo_first', npc: 'bo', priority: 50, once: true, requires: (s) => s.deaths === 0, text: 'You are new. Or you forgot. Everyone forgets the first time. I count, so you don\'t have to.' },
  { id: 'bo_death1', npc: 'bo', priority: 60, once: true, requires: (s) => s.deaths === 1 && !!s.rebirth, text: 'One bead. You came up out of the pool coughing. Was it cold, down there?' },
  { id: 'bo_spikes', npc: 'bo', priority: 55, once: false, requires: (s) => !!s.rebirth && s.last_killer === 'the spikes', text: 'Spikes again. The floor keeps teeth where you keep your feet. Bead number {deaths}.' },
  { id: 'bo_fast', npc: 'bo', priority: 40, once: false, requires: (s) => !!s.rebirth && s.last_day > 0 && s.last_day < 8, text: 'You came back faster. Day {last_day}. That\'s not the same as getting further.' },
  { id: 'bo_rebirth', npc: 'bo', priority: 20, once: false, requires: (s) => !!s.rebirth, text: 'Another bead. {deaths} now. I\'m hungry. Are you hungry? You don\'t eat, here.' },
  { id: 'bo_clear', npc: 'bo', priority: 90, once: true, requires: (s) => !!s.flags.first_clear, text: 'You won. They gave you a heaven. You came back here anyway. Why?' }, // (bible)
  { id: 'bo_bark', npc: 'bo', priority: 0, once: false, requires: () => true, text: 'One hundred and eight beads. I only need to count to forty-nine.' },
  // Wen: dry, kind, counts everything
  { id: 'wen_death1', npc: 'wen', priority: 60, once: true, requires: (s) => s.deaths >= 1, text: 'Again. No, you don\'t remember. Sit; the lamp is still lit.' }, // (bible)
  { id: 'wen_first', npc: 'wen', priority: 50, once: true, requires: (s) => s.deaths === 0, text: 'Seven lamps burn for you. Forty-two niches wait. I read the hearing to everyone who arrives; you were not listening.' },
  { id: 'wen_bark', npc: 'wen', priority: 0, once: false, requires: () => true, text: 'Mind the water. It remembers your face better than you do.' },
  // Yid, the Mirror: codex, run ledger, memories; speaks as a ledger would
  { id: 'yid_first', npc: 'yid', priority: 50, once: true, requires: (s) => s.deaths === 0, text: 'You are looking for a face. You left it somewhere below. I kept the ledger.' },
  { id: 'yid_ledger', npc: 'yid', priority: 30, once: false, requires: (s) => s.deaths > 0, text: '{deaths} entries. The last one reads: day {last_day}, {last_killer}. I do not judge. I only keep.' },
  { id: 'yid_bark', npc: 'yid', priority: 0, once: false, requires: () => true, text: 'Stand closer. A mirror in this place shows what is missing.' },
  // Tsel: sly, bets on everything (bible line keyed to a boss; kept for when bosses exist)
  { id: 'tsel_linewright3', npc: 'tsel', priority: 70, once: true, requires: (s) => s.last_killer === 'the Linewright' && s.deaths >= 3, text: 'He measures. You flail. I\'d bet on him.' }, // (bible)
  { id: 'tsel_bark', npc: 'tsel', priority: 0, once: false, requires: () => true, text: 'A coin says you fall before day ten. Take the bet? No? Wise.' },
];

/**
 * Pick the line an NPC says now: highest priority among matching lines, skipping once-lines
 * already seen. Ties go to list order. Deterministic.
 * @param {string} npc @param {LineState} s @param {Set<string> | string[]} seen @returns {Line | null}
 */
export function pickLine(npc, s, seen) {
  const has = Array.isArray(seen) ? (id) => seen.includes(id) : (id) => seen.has(id);
  let best = null;
  for (const L of LINES) {
    if (L.npc !== npc) continue;
    if (L.once && has(L.id)) continue;
    let ok = false;
    try { ok = !!L.requires(s); } catch { ok = false; }
    if (ok && (!best || L.priority > best.priority)) best = L;
  }
  return best;
}

/** Fill {deaths} {last_day} {last_killer} placeholders. @param {string} text @param {LineState} s */
export function fillLine(text, s) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (s[k] === undefined || s[k] === null ? m : String(s[k])));
}

/** The death screen's one line (WORLD_BIBLE §3: "Taken by the Linewright."). @param {string|null} killer */
export const killerLine = (killer) => `Taken by ${killer ?? 'the dark'}.`;
