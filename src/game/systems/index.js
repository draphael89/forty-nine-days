// Systems (R5): boons of the Five Lights and their statuses, masks and skills, currencies, afflictions, the Echo,
// keepsakes and Vows. The public face for the run director, the HUD and the play scene. DOM-free. Owner: SYSTEMS.
//
// THE RUN DIRECTOR'S SHAPE (docs/contract-requests.md "RUN DIRECTOR -> SYSTEMS builder"): map these one to one.
//   offerBoons(run, { light?, minRarity?, count = 3, rng })      -> { light, cards: [{ id, name, slot, rarity, text, ... }] }
//   applyBoon(run, card, { player, kit, events })                 run.boons gains { id, rarity, light, slot }; the kit rebuilds
//   shopStock(run, { rng })                                       -> [{ id, kind: 'boon'|'heal'|'reroll', name, text, price, card? }]
//   buy(run, item, ctx) -> boolean                                spends the Joss (the body's purse while a room runs)
//   heal(run, ctx, { hp?, pct? }) -> number                       HP given
//   offerMasks(run, { rng }) -> [{ id, name, text }]               applyMask(run, mask, ctx)
// The kit (ctx.kit) is the authority while a room runs; without one these write the run state only.
//
// A play scene adds ONE call per room entry, after kit.reset():
//   kit.systems.enterRoom({ run: sh.run, meta: sh.save?.meta, room, baked, seed: roomSeed,
//                           dropBait: (x, y, n) => enemies.joss.drop(x, y, n) })
// and the combat FX one call once: cfx.setSystems(kit.systems) (status markers, procs, skills).

import { offerBoons as offer, pickBoon, runSources } from './boons.js';
import { shopStock as stock, healBody, spend, SHOP_HEAL_HP } from './currencies.js';
import { maskPool, maskCard } from './masks.js';
import { createMods } from './mods.js';
import { TUNING } from '../player/tuning.js';
import { LIGHTS } from './data.js';

export { createSystems } from './runtime.js';
export { createMods, STATS } from './mods.js';
export * as statusRules from './status.js';
export { pickBoon, upgradeBoon, unionsEligible, boonOps, runSources, vowWeight, vowsValid, keepsakeOps, metaOps, vowOps } from './boons.js';
export { PRICES, EARN, boonPrice, SHOP_HEAL_HP, REST_HEAL_PCT, earn, spend, jossIncome } from './currencies.js';
export { maskPool, maskCard, MASK_IDS, SKILL_IDS, SKILL_DEFS, SKILL_PROSE, swapStrikeDef } from './masks.js';
export { which as afflictionsOf, trueWater, falseJoss, greedy } from './afflictions.js';
export { recordDeath, echoFor, echoReward } from './echo.js';
export { LIGHTS } from './data.js';

/** the modifier record for a run without a live kit (shop prices, offers) */
function modsFor(run, meta) { const m = createMods(TUNING); m.rebuild(runSources(run, meta)); return m.M; }
const Mof = (run, ctx) => ctx?.kit?.systems?.M ?? modsFor(run, ctx?.meta);

/**
 * @param {any} run @param {{ light?: string, minRarity?: number, count?: number, rng: any, shrine?: boolean, meta?: any, kit?: any }} o
 *   shrine: a Light Shrine (Paper Boat: Rare or better)
 */
export function offerBoons(run, o) {
  const M = Mof(run, o);
  const min = Math.max(o.minRarity ?? 0, o.shrine ? M.shrineMinRarity : 0);
  return offer(run, { ...o, minRarity: min, unions: M.unionsOffered > 0, firstOfferLight: M.firstOfferLight });
}

/** @param {any} run @param {any} card @param {{ player?: any, kit?: any, events?: any }} [ctx] */
export function applyBoon(run, card, ctx = {}) {
  pickBoon(run, card);
  if (ctx.kit) { ctx.kit.systems.bind(run); }
  ctx.events?.emit('sfx', card.slot === 'union' ? 'boon_union' : `boon_${run.boons[run.boons.length - 1].light.split('+')[0]}`);
  ctx.events?.emit('x:boon', card.id, card.rarity);
  return run.boons;
}

/** @param {any} run @param {{ rng: any, meta?: any, kit?: any }} o */
export function shopStock(run, o) { return stock(run, { rng: o.rng, M: Mof(run, o) }); }

/** the purse: the body's while a room runs, else the run's */
const purse = (run, ctx) => (ctx?.player && typeof ctx.player.joss === 'number' ? ctx.player : run);

/** @param {any} run @param {any} item @param {{ player?: any, kit?: any, events?: any }} [ctx] @returns {boolean} */
export function buy(run, item, ctx = {}) {
  const w = purse(run, ctx);
  if (!spend(w, 'joss', item.price)) { ctx.events?.emit('sfx', 'shop_denied'); return false; }
  if (w !== run) run.joss = w.joss;
  if (item.kind === 'boon' && item.card) applyBoon(run, item.card, ctx);
  else if (item.kind === 'heal') heal(run, ctx, { hp: SHOP_HEAL_HP });
  else if (item.kind === 'reroll' && ctx.player && ctx.kit) ctx.kit.systems.resetSkill(ctx.player);
  ctx.events?.emit('sfx', 'shop_buy');
  return true;
}

/** @param {any} run @param {{ player?: any, events?: any }} ctx @param {{ hp?: number, pct?: number }} o @returns {number} */
export function heal(run, ctx, o) {
  const body = ctx?.player ?? run;
  if (body.maxHp === undefined) body.maxHp = run.maxHp ?? TUNING.maxHp;
  const got = healBody(body, o);
  if (body !== run) run.hp = body.hp;
  if (got > 0) ctx?.events?.emit('player:heal', got);
  return got;
}

/**
 * Masks to choose from (a Mask Hall offers M.maskHallChoices; the hub offers every default one). Excludes the masks carried.
 * @param {any} run @param {{ rng: any, count?: number, unlocked?: Record<string, boolean>, kit?: any, meta?: any }} o
 */
export function offerMasks(run, o) {
  const M = Mof(run, o);
  const carried = new Set((run?.masks ?? []).filter(Boolean));
  const pool = maskPool(M, o.unlocked ?? run?.unlockedMasks ?? {}).filter((id) => !carried.has(id));
  const n = Math.min(pool.length, o.count ?? M.maskHallChoices);
  const out = [];
  while (out.length < n && pool.length) out.push(maskCard(pool.splice(o.rng.int(0, pool.length - 1), 1)[0]));
  return out;
}

/** @param {any} run @param {{ id: string }} mask @param {{ player?: any, kit?: any }} [ctx] */
export function applyMask(run, mask, ctx = {}) {
  if (ctx.kit && ctx.player) { ctx.kit.wear(ctx.player, mask.id); return run.masks; }
  run.masks = run.masks && run.masks.length === 2 ? run.masks : [null, null];
  let slot = run.masks.indexOf(null);
  if (slot < 0) slot = run.activeMask | 0;
  run.masks[slot] = mask.id;
  if (run.masks[run.activeMask | 0] == null) run.activeMask = slot;
  return run.masks;
}

/**
 * What a new run starts with from the meta, keepsake and vows (the run director calls it when the run is made):
 * Joss (Fortune), Pull (the Pull vow), max HP, Bardo Breaths, rerolls, and Link 11's random Common boon.
 * @param {any} run @param {any} meta @param {{ rng: any }} o
 */
export function startRun(run, meta, o) {
  const M = modsFor(run, meta);
  run.joss = (run.joss ?? 0) + M.startJoss;
  run.pull = (run.pull ?? 0) + M.startPull;
  run.maxHp = TUNING.maxHp + M.maxHpAdd; run.hp = run.maxHp;
  run.breaths = M.noBreath ? 0 : M.bardoBreaths; run.rerolls = M.rerolls;
  if (M.startCommonBoon > 0) {
    const off = offer(run, { rng: o.rng, count: 1, light: LIGHTS[o.rng.int(0, LIGHTS.length - 1)] });
    if (off.cards[0]) pickBoon(run, { ...off.cards[0], rarity: 'common' });
  }
  return run;
}
