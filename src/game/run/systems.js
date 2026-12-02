// The run's one seam to the boon / shop / mask / heal systems (contract-requests.md "R5 · RUN DIRECTOR -> SYSTEMS
// builder"). The director calls ONLY the functions below. They start as a small built-in fallback that reads the
// DESIGN_LOCK mirror (src/game/systems/data.js), so the 49-day run plays and saves without the systems builder's
// runtime; `registerSystems(impl)` swaps in any subset of the real implementation (wiring: src/game/game.js or
// main.js, whoever imports the systems runtime). `info().run.systems` says which functions are still fallback.
//
//   offerBoons(run, { light?, minRarity?, union?, count = 3, rng, links? }) -> { light, cards: Card[] } | null
//   applyBoon(run, card, ctx)              ctx = { player, kit, events }; run.boons gains { id, rarity, light, slot }
//   raiseOffer(run, { rng }) -> { light, cards } | null   the rest room's "raise one boon's rarity" (one card per held boon)
//   shopStock(run, { rng }) -> Item[]      Item = { id, kind: 'boon' | 'heal' | 'reroll', name, text, price, card? }
//   buy(run, item, ctx) -> boolean         spends Joss (the BODY's purse while a room runs: ctx.player.joss)
//   heal(run, ctx, { hp?, pct? }) -> number    HP given (writes the body: it owns hp while a room runs)
//   offerMasks(run, { rng }) -> Mask[] ;  applyMask(run, mask, ctx)
//
// The fallback's boons are DATA only: they are carried, saved, shown and counted, but their effects need the
// systems runtime (`info().stubs['run:boon-effects']` while unregistered). Prices: DESIGN_LOCK currencies.joss.
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { BOONS, BOON_RULES, MASKS, LIGHTS, RARITIES } from '../systems/data.js';

/** DESIGN_LOCK currencies.joss "shops: boon 120-180, heal 60, mask skill reroll 40"; the shop heal amount is NOT LOCKED. */
export const SHOP = Object.freeze({ boon: Object.freeze([120, 180]), heal: 60, reroll: 40, healHp: 30 });
/** masks a soul may find with no unlocks (DESIGN_LOCK masks[].unlock 'default') */
const DEFAULT_MASKS = MASKS.filter((m) => m.unlock === 'default').map((m) => m.id);

const title = (id) => String(id).split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const SLOT_NAME = { attack: 'Attack', special: 'Special', dash: 'Dash', skill: 'Skill', swap: 'Swap', passive: 'Passive', union: 'Union' };

/** "attacks apply Burn" + the main numbers at a rarity -> one line of card text */
function boonText(b, ri) {
  const nums = [];
  for (const [k, v] of Object.entries(b.numbers ?? {})) {
    const n = Array.isArray(v) ? v[Math.min(ri, v.length - 1)] : v;
    if (typeof n === 'number') nums.push(`${k.replace(/_/g, ' ')} ${n}`);
    if (nums.length >= 2) break;
  }
  const e = String(b.effect ?? '');
  return `${e.charAt(0).toUpperCase()}${e.slice(1)}${nums.length ? ` (${nums.join(', ')})` : ''}.`;
}
const lightOf = (b) => String(b.source ?? '').split('+')[0];
/** a boon card for the HUD's choice component @param {any} b @param {string} rarity */
function card(b, rarity) {
  const ri = Math.max(0, RARITIES.indexOf(rarity));
  return { id: b.id, name: title(b.id), slot: SLOT_NAME[b.slot] ?? b.slot, slotId: b.slot, rarity: b.slot === 'union' ? 'radiant' : rarity, light: lightOf(b), text: boonText(b, ri) };
}
/** DESIGN_LOCK boon_rules.rarity_odds_pct @param {any} rng @param {string} [min] */
function rollRarity(rng, min = 'common') {
  const o = BOON_RULES.rarity_odds_pct, r = rng.float() * 100;
  let k = r < o.radiant ? 'radiant' : r < o.radiant + o.rare ? 'rare' : 'common';
  if (RARITIES.indexOf(k) < RARITIES.indexOf(min)) k = min;
  return k;
}
/** union boons the run qualifies for: one boon of each parent Light held, the union not held */
export function unionsFor(run) {
  const held = new Set(run.boons.map((b) => b.light)), have = new Set(run.boons.map((b) => b.id));
  return BOONS.filter((b) => b.slot === 'union' && !have.has(b.id) && String(b.source).split('+').every((l) => held.has(l)));
}

const fallback = {
  /** @param {any} run @param {{ light?: string, minRarity?: string, union?: boolean, count?: number, rng: any, links?: number }} o */
  offerBoons(run, o) {
    const rng = o.rng, count = o.count ?? 3;
    if (o.union) {
      // DESIGN_LOCK: unions only after Link 6, and only with one boon of each parent Light
      if ((o.links ?? 0) < 6) return null;
      const u = unionsFor(run);
      if (!u.length) return null;
      return { light: lightOf(u[0]), cards: u.slice(0, count).map((b) => card(b, 'radiant')) };
    }
    const light = o.light && LIGHTS.includes(o.light) ? o.light : rng.pick(LIGHTS);
    const have = new Set(run.boons.map((b) => b.id));
    let pool = BOONS.filter((b) => b.source === light && !have.has(b.id));
    if (pool.length < count) pool = BOONS.filter((b) => b.source === light);
    // a seeded shuffle (Fisher-Yates on a copy), then the first `count`
    const p = pool.slice();
    for (let i = p.length - 1; i > 0; i--) { const j = rng.int(0, i); const t = p[i]; p[i] = p[j]; p[j] = t; }
    return { light, cards: p.slice(0, count).map((b) => card(b, rollRarity(rng, o.minRarity))) };
  },
  /** @param {any} run @param {any} c @param {any} [ctx] */
  applyBoon(run, c, ctx) {
    void ctx;
    const b = BOONS.find((x) => x.id === c.id);
    if (!b) return false;
    // one boon per exclusive slot (the new one replaces the old); passives and unions stack
    if (BOON_RULES.slots_exclusive.includes(b.slot)) run.boons = run.boons.filter((h) => h.slot !== b.slot);
    run.boons = run.boons.filter((h) => h.id !== b.id);
    run.boons.push({ id: b.id, rarity: c.rarity ?? 'common', light: lightOf(b), slot: b.slot });
    run.picks++;
    return true;
  },
  /** @param {any} run @param {{ rng: any }} o */
  raiseOffer(run, o) {
    void o;
    const up = run.boons.filter((h) => h.slot !== 'union' && RARITIES.indexOf(h.rarity) < RARITIES.length - 1);
    if (!up.length) return null;
    return { light: up[0].light || 'wind', cards: up.slice(0, 3).map((h) => { const b = BOONS.find((x) => x.id === h.id); const next = RARITIES[RARITIES.indexOf(h.rarity) + 1]; return { ...card(b, next), raise: true }; }) };
  },
  /** @param {any} run @param {{ rng: any }} o */
  shopStock(run, o) {
    const rng = o.rng;
    const offer = fallback.offerBoons(run, { rng, count: 1 });
    const items = [];
    if (offer && offer.cards[0]) { const c = offer.cards[0]; items.push({ id: `boon:${c.id}`, kind: 'boon', name: c.name, text: c.text, price: rng.int(SHOP.boon[0], SHOP.boon[1]), card: c }); }
    items.push({ id: 'heal', kind: 'heal', name: 'Rice and Water', text: `Restore ${SHOP.healHp} health.`, price: SHOP.heal });
    items.push({ id: 'reroll', kind: 'reroll', name: 'Ash on the Wick', text: 'Your mask skill is ready again at once.', price: SHOP.reroll });
    return items;
  },
  /** @param {any} run @param {any} item @param {any} ctx */
  buy(run, item, ctx) {
    const purse = ctx?.player ? ctx.player.joss ?? 0 : run.joss;
    if (purse < item.price) return false;
    if (ctx?.player) ctx.player.joss = purse - item.price; else run.joss = purse - item.price;
    run.joss = purse - item.price;
    if (item.kind === 'boon' && item.card) fallback.applyBoon(run, item.card, ctx);
    else if (item.kind === 'heal') fallback.heal(run, ctx, { hp: SHOP.healHp });
    else if (item.kind === 'reroll') { if (ctx?.player) ctx.player.skillCd = 0; run.swapCd = 0; }
    return true;
  },
  /** @param {any} run @param {any} ctx @param {{ hp?: number, pct?: number }} o */
  heal(run, ctx, o) {
    const p = ctx?.player;
    const maxHp = p ? p.maxHp : run.maxHp, hp = p ? p.hp : run.hp;
    const amt = Math.max(0, Math.min(maxHp - hp, Math.round(o.hp ?? (maxHp * (o.pct ?? 0)) / 100)));
    if (p) { p.hp = hp + amt; p.fading = Math.max(0, Math.min(p.fading ?? 0, p.maxHp - p.hp)); }
    run.hp = hp + amt;
    return amt;
  },
  /** @param {any} run @param {{ rng: any }} o */
  offerMasks(run, o) {
    void o;
    const held = new Set(run.masks.filter(Boolean));
    // without the meta layer (links, first kills) only the default masks are unlocked
    return MASKS.filter((m) => DEFAULT_MASKS.includes(m.id) && !held.has(m.id))
      .map((m) => ({ id: m.id, name: m.name, text: `A past life's mask. Its skill: ${title(m.skill)}.` }));
  },
  /** @param {any} run @param {{ id: string }} m @param {any} [ctx] */
  applyMask(run, m, ctx) { void ctx; if (run.masks[0] === m.id) return false; run.masks[1] = m.id; return true; },
};

/** the live table: fallback functions until registerSystems replaces them */
const impl = { ...fallback };
/** @type {Set<string>} */ const registered = new Set();

/**
 * Swap in the real implementation (any subset of the names above). Returns the names taken.
 * @param {Record<string, Function>} real
 */
export function registerSystems(real) {
  const took = [];
  for (const k of Object.keys(fallback)) if (typeof real?.[k] === 'function') { impl[k] = real[k]; registered.add(k); took.push(k); }
  return took;
}
/** which functions are still the built-in fallback (info, stubs) */
export const systemsInfo = () => ({ registered: [...registered].sort(), fallback: Object.keys(fallback).filter((k) => !registered.has(k)) });

export const offerBoons = (run, o) => impl.offerBoons(run, o);
export const applyBoon = (run, c, ctx) => impl.applyBoon(run, c, ctx);
export const raiseOffer = (run, o) => impl.raiseOffer(run, o);
export const shopStock = (run, o) => impl.shopStock(run, o);
export const buy = (run, item, ctx) => impl.buy(run, item, ctx);
export const heal = (run, ctx, o) => impl.heal(run, ctx, o);
export const offerMasks = (run, o) => impl.offerMasks(run, o);
export const applyMask = (run, m, ctx) => impl.applyMask(run, m, ctx);
/** the fallback, for checks that must compare against it */
export const FALLBACK = Object.freeze({ ...fallback });
