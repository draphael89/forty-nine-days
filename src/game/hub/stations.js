// Station logic for the Ford of Lamps: what each of the five gives, what it costs, what it changes.
// Owner: HUB STATIONS (R5). DOM-free, pure: every action takes (meta, hub, ...), mutates them only when it
// succeeds, and returns { ok, msg, sfx } (msg is the toast; sfx an id from the audio director's list).
//
//   Wen   Lamps: buy a rank (Merit), re-light (refund the top rank, free: DESIGN_LOCK meta_rules.lamps_relight)
//   Kaal  weapons (Beads + Merit), Aspects (Merit, NOT LOCKED cost; needs Link 2 cut), mask fitting (the run's first mask)
//   Tsel  Vows (after the first clear; total Weight <= 24)
//   Bo    keepsakes (one per run; each gift unlocks the next on the shelf), the death count
//   Yid   the codex, the run ledger, the memories; the Links are cut at the Rim Walk alcoves (cutLink)
//   all four people: gifts (1 Incense = +1 relationship, once per NPC per run; a Bead at 5 and at 10)
//
// "Per run" = per value of meta.runs (game.js counts a run when the soul descends), so the four gifts come back
// every time the soul returns to the hub.

import { LAMPS, LINKS, VOWS, KEEPSAKES, WEAPONS, MASKS, MASK_FLAGS, GIFTABLE, NPC_RULES, VOW_RULES, HUB_TUNING } from './data.js';
import { linkCut, linksCut, vowWeight, relationship, lampRanks } from './state.js';

const R = (ok, msg, sfx) => ({ ok, msg, sfx });
const lampOf = (id) => LAMPS.find((l) => l.id === id);

// ---- Wen: Lamps ------------------------------------------------------------------------------------

/** Rows for Wen's list. @param {any} meta @param {import('./state.js').HubState} h */
export function lampRows(meta, h) {
  return LAMPS.map((l) => {
    const rank = h.lamps[l.id], next = rank < l.ranks ? l.cost_merit[rank] : null;
    return { id: l.id, name: l.name, text: l.per_rank, rank, ranks: l.ranks, cost: next, can: next !== null && meta.merit >= next, refund: rank > 0 ? l.cost_merit[rank - 1] : 0 };
  });
}
/** @param {any} meta @param {import('./state.js').HubState} h @param {string} id */
export function buyLamp(meta, h, id) {
  const l = lampOf(id);
  if (!l) return R(false, 'No such lamp.', 'ui_denied');
  const rank = h.lamps[id];
  if (rank >= l.ranks) return R(false, `${l.name} burns as high as it can.`, 'ui_denied');
  const cost = l.cost_merit[rank];
  if (meta.merit < cost) return R(false, `${cost} Merit. You have ${meta.merit}.`, 'shop_denied');
  meta.merit -= cost; h.lamps[id] = rank + 1;
  return R(true, `${l.name} ${rank + 1} of ${l.ranks}. A niche takes the flame.`, 'lamp_light');
}
/** Re-light: take back the top rank of one lamp for its full price (free re-spend). */
export function refundLamp(meta, h, id) {
  const l = lampOf(id);
  if (!l || h.lamps[id] <= 0) return R(false, 'Nothing burns there to take back.', 'ui_denied');
  const rank = h.lamps[id];
  meta.merit += l.cost_merit[rank - 1]; h.lamps[id] = rank - 1;
  return R(true, `${l.name} goes back to ${rank - 1}. ${l.cost_merit[rank - 1]} Merit returned.`, 'lamp_relit');
}
/** Re-light everything (all ranks back as Merit). */
export function refundAllLamps(meta, h) {
  let back = 0;
  for (const l of LAMPS) { for (let r = h.lamps[l.id]; r > 0; r--) back += l.cost_merit[r - 1]; h.lamps[l.id] = 0; }
  meta.merit += back;
  return R(back > 0, back > 0 ? `Every lamp let down. ${back} Merit returned.` : 'Only the first seven burn.', back > 0 ? 'lamp_relit' : 'ui_denied');
}

// ---- the Rim Walk: Links --------------------------------------------------------------------------

export function linkRows(meta, h) {
  return LINKS.map((l, i) => {
    const cut = linkCut(h, i), prev = i === 0 || linkCut(h, i - 1);
    return { i, id: l.id, name: l.name, image: l.image, text: l.effect, cut, open: prev, cost: l.cost, can: !cut && prev && meta.beads >= l.cost.beads && meta.merit >= l.cost.merit };
  });
}
/** The Links are cut in rim order (the twelfth is the name, so it comes last). */
export function cutLink(meta, h, i) {
  const l = LINKS[i];
  if (!l) return R(false, 'No such link.', 'ui_denied');
  if (linkCut(h, i)) return R(false, `${l.name} is already cut.`, 'ui_denied');
  if (i > 0 && !linkCut(h, i - 1)) return R(false, 'The rim is cut in order. The one before still holds.', 'ui_denied');
  if (meta.beads < l.cost.beads || meta.merit < l.cost.merit) return R(false, `${l.cost.beads} Bead and ${l.cost.merit} Merit.`, 'shop_denied');
  meta.beads -= l.cost.beads; meta.merit -= l.cost.merit; h.links |= 1 << i;
  return R(true, `${l.name} is cut. Its alcove lights. A memory comes back.`, 'link_cut');
}

// ---- Kaal: weapons, aspects, masks --------------------------------------------------------------------

export function weaponRows(meta, h) {
  return WEAPONS.map((w, i) => {
    const owned = ((h.weapons >> i) & 1) === 1, u = w.unlock ?? null;
    return { i, id: w.id, name: w.name, owned, chosen: h.loadout.weapon === w.id, cost: u, can: !owned && !!u && meta.beads >= u.beads && meta.merit >= u.merit, aspects: h.aspects[w.id], aspectNames: w.aspects };
  });
}
export function unlockWeapon(meta, h, id) {
  const i = WEAPONS.findIndex((w) => w.id === id), w = WEAPONS[i];
  if (!w) return R(false, 'No such weapon.', 'ui_denied');
  if ((h.weapons >> i) & 1) return R(false, `${w.name} already hangs on the rack.`, 'ui_denied');
  if (meta.beads < w.unlock.beads || meta.merit < w.unlock.merit) return R(false, `${w.unlock.beads} Bead and ${w.unlock.merit} Merit.`, 'shop_denied');
  meta.beads -= w.unlock.beads; meta.merit -= w.unlock.merit; h.weapons |= 1 << i;
  return R(true, `Kaal takes down the ${w.name}.`, 'forge_hammer');
}
export function chooseWeapon(meta, h, id, aspect = -1) {
  const i = WEAPONS.findIndex((w) => w.id === id);
  if (i < 0 || !((h.weapons >> i) & 1)) return R(false, 'Not on the rack yet.', 'ui_denied');
  if (aspect >= h.aspects[id]) return R(false, 'That Aspect is not forged.', 'ui_denied');
  h.loadout.weapon = id; h.loadout.aspect = aspect;
  return R(true, `You will carry the ${WEAPONS[i].name}${aspect >= 0 ? ` ${WEAPONS[i].aspects[aspect].split(' (')[0]}` : ''}.`, 'ui_select');
}
/** Aspects need Link 2 (Formations) cut; NOT LOCKED cost HUB_TUNING.aspect_merit, forged in order per weapon. */
export function forgeAspect(meta, h, id) {
  const i = WEAPONS.findIndex((w) => w.id === id), w = WEAPONS[i];
  if (!w) return R(false, 'No such weapon.', 'ui_denied');
  if (!linkCut(h, 1)) return R(false, 'He will not forge an Aspect until the potter is cut from the rim.', 'ui_denied');
  if (!((h.weapons >> i) & 1)) return R(false, 'Not on the rack yet.', 'ui_denied');
  const n = h.aspects[id];
  if (n >= w.aspects.length) return R(false, 'Every Aspect of it is forged.', 'ui_denied');
  const cost = HUB_TUNING.aspect_merit[n];
  if (meta.merit < cost) return R(false, `${cost} Merit.`, 'shop_denied');
  meta.merit -= cost; h.aspects[id] = n + 1;
  return R(true, `${w.name} ${w.aspects[n].split(' (')[0]}.`, 'forge_hammer');
}
/** Which masks the soul may be fitted with before a run. */
export function maskOpen(meta, h, id) {
  const flags = meta.flags ?? {};
  if (id === 'ox' || id === 'lamp') return true;
  if (id === 'monkey') return linkCut(h, 2);
  if (id === 'fisher') return relationship(meta, 'tsel') >= 5;
  if (MASK_FLAGS[id]) return flags[MASK_FLAGS[id]] === true;
  return false;
}
export function maskRows(meta, h) { return MASKS.map((m) => ({ id: m.id, name: m.name, open: maskOpen(meta, h, m.id), chosen: h.loadout.mask === m.id, unlock: m.unlock })); }
export function fitMask(meta, h, id) {
  const m = MASKS.find((x) => x.id === id);
  if (!m || !maskOpen(meta, h, id)) return R(false, `Not yet: ${m ? m.unlock : 'no such mask'}.`, 'ui_denied');
  h.loadout.mask = id;
  return R(true, `Kaal fits the ${m.name}.`, 'mask_swap');
}

// ---- Tsel: Vows --------------------------------------------------------------------------------------

/** Vows open after the first clear (DESIGN_LOCK vow_rules.unlock). */
export const vowsOpen = (meta) => (meta.clears ?? 0) > 0 || meta.flags?.first_clear === true;
export function vowRows(meta, h) {
  const wt = vowWeight(h);
  return VOWS.map((v) => ({ id: v.id, name: v.name, text: v.effect, rank: h.vows[v.id], ranks: v.ranks, per: v.weight_per_rank, canUp: h.vows[v.id] < v.ranks && wt + v.weight_per_rank <= VOW_RULES.max_weight }));
}
export function setVow(meta, h, id, rank) {
  const v = VOWS.find((x) => x.id === id);
  if (!v) return R(false, 'No such wager.', 'ui_denied');
  if (!vowsOpen(meta)) return R(false, 'Tsel only takes wagers from someone who has crossed once.', 'ui_denied');
  const r = Math.max(0, Math.min(v.ranks, rank | 0)), wt = vowWeight(h) + (r - h.vows[id]) * v.weight_per_rank;
  if (wt > VOW_RULES.max_weight) return R(false, `Weight ${wt}. He will not hold more than ${VOW_RULES.max_weight}.`, 'ui_denied');
  h.vows[id] = r;
  return R(true, `${v.name} ${r}. Weight ${wt}.`, 'vow_take');
}

// ---- Bo: keepsakes ---------------------------------------------------------------------------------

export function keepsakeRows(meta, h) { return KEEPSAKES.map((k, i) => ({ i, id: k.id, name: k.name, text: k.effect, open: i < h.keepsakes, chosen: h.keepsake === k.id })); }
export function takeKeepsake(meta, h, id) {
  const i = KEEPSAKES.findIndex((k) => k.id === id);
  if (i < 0 || i >= h.keepsakes) return R(false, 'That one is still on the high shelf.', 'ui_denied');
  h.keepsake = h.keepsake === id ? null : id;
  return R(true, h.keepsake ? `You carry the ${KEEPSAKES[i].name}.` : 'Bo puts it back.', 'pickup_keepsake');
}

// ---- gifts -------------------------------------------------------------------------------------------

export const canGift = (meta, h, npc) => GIFTABLE.includes(npc) && meta.incense >= 1 && h.gifts[npc] !== (meta.runs ?? 0) && relationship(meta, npc) < NPC_RULES.relationship_max;
/** 1 Incense = +1 relationship, once per NPC per run; a Bead at 5 and at 10; the next keepsake unlocks. */
export function gift(meta, h, npc) {
  if (!GIFTABLE.includes(npc)) return R(false, 'It takes no gifts.', 'ui_denied');
  if (relationship(meta, npc) >= NPC_RULES.relationship_max) return R(false, 'Nothing more to give that would mean more.', 'ui_denied');
  if (h.gifts[npc] === (meta.runs ?? 0)) return R(false, 'One gift a visit.', 'ui_denied');
  if (meta.incense < 1) return R(false, 'No Incense.', 'shop_denied');
  meta.incense -= 1; h.gifts[npc] = meta.runs ?? 0;
  const rel = (meta.relationships[npc] = relationship(meta, npc) + 1);
  let bead = 0;
  for (let k = 0; k < NPC_RULES.bead_at.length; k++) if (rel >= NPC_RULES.bead_at[k] && !((h.beadsPaid[npc] >> k) & 1)) { h.beadsPaid[npc] |= 1 << k; bead++; }
  meta.beads += bead;
  const shelf = h.keepsakes < KEEPSAKES.length ? KEEPSAKES[h.keepsakes].name : null;
  if (shelf) h.keepsakes++;
  return R(true, `Incense given. ${rel} of 10.${bead ? ' A Bead.' : ''}${shelf ? ` Bo's shelf: ${shelf}.` : ''}`, bead ? 'pickup_beads' : 'pickup_incense');
}

// ---- Yid: ledger, codex, freed animals ------------------------------------------------------------

/** Record a finished run (death or clear). Call once per run end; keeps the last HUB_TUNING.ledger_max. */
export function recordRun(meta, h, { day = 0, realm = 'hub', by = 'the dark', clear = 0 } = {}) {
  h.ledger.push({ run: meta.runs ?? 0, day: Math.max(0, Math.min(49, day | 0)), realm: String(realm).slice(0, 12), by: String(by).slice(0, 40), clear: clear | 0 });
  while (h.ledger.length > HUB_TUNING.ledger_max) h.ledger.shift();
  if (by && !h.codex.includes(String(by).slice(0, 40))) h.codex.push(String(by).slice(0, 40));
  if (h.codex.length > 48) h.codex.length = 48;
}
/** a realm boss's first defeat frees its animal: it flies to the hub's Wheel. @param {'rooster'|'snake'|'pig'} animal */
export function freeAnimal(h, animal) { const b = { rooster: 1, snake: 2, pig: 4 }[animal] ?? 0; const was = (h.freed & b) !== 0; h.freed |= b; return !was; }

/** The summary line under each station's title (counts the shell can show without opening a panel). */
export function stationSummary(meta, h) {
  return { niches: Math.min(49, 7 + lampRanks(h)), links: linksCut(h), weight: vowWeight(h), keepsakes: h.keepsakes, deaths: meta.deaths ?? 0, runs: meta.runs ?? 0 };
}
