// Currencies (DESIGN_LOCK currencies; WORLD_BIBLE §9.4, §9.8): Joss (run), Merit, Beads, Incense (persistent),
// the shop, heals and the Let Go verb's purse. DOM-free, no module state. Owner: SYSTEMS (R5).
//
// Prices and amounts are parsed from the lock's prose so a reworded lock fails loudly:
//   joss.earn  "kills 1-3, Joss rooms 60-100, Echo"
//   joss.spend "shops: boon 120-180, heal 60, mask skill reroll 40"
//   merit.earn "3 per room cleared, elites 5, bosses 40/60/80/150, Echo payback, new-Weight bonus 20 x Weight"
//   beads.earn "realm bosses 1 each, the Knot 2, NPC relationship 5 and 10 (1 each), elites 10%"
//   incense.earn "1 per realm boss, 2 for the Knot, Dull offering rooms 1"
// NOT LOCKED: a boon's shop price by rarity (common 120, rare 150, radiant 180: the lock's range, evenly split), the
// shop heal's amount (25 HP: WORLD_BIBLE §9.8's Dull-room heal), the Rest heal is 40 % (§9.8).
// INCOME: every Joss amount the run earns goes through jossIncome() (Thin Throat x0.8 per rank, Bo's Counting Stone +1
// per kill). Let Go drops Joss at let_go.joss_per_s (10/s) as bait and, with Link 8, returns 20 % as Merit.

import { CURRENCY, BOON } from './data.js';
import { RARITIES } from './data.js';
import { offerBoons } from './boons.js';

const range = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`currencies: cannot read ${what} from "${text}"`); return [Number(m[1]), Number(m[2] ?? m[1])]; };
const J = CURRENCY.joss, ME = CURRENCY.merit, BE = CURRENCY.beads, IN = CURRENCY.incense;

export const PRICES = Object.freeze({
  boon: Object.freeze(range(J.spend, /boon (\d+)-(\d+)/, 'boon price')),
  heal: range(J.spend, /heal (\d+)/, 'heal price')[0],
  reroll: range(J.spend, /reroll (\d+)/, 'reroll price')[0],
});
export const EARN = Object.freeze({
  killJoss: Object.freeze(range(J.earn, /kills (\d+)-(\d+)/, 'kill joss')),
  jossRoom: Object.freeze(range(J.earn, /Joss rooms (\d+)-(\d+)/, 'joss room')),
  roomMerit: range(ME.earn, /(\d+) per room cleared/, 'room merit')[0],
  eliteMerit: range(ME.earn, /elites (\d+)/, 'elite merit')[0],
  bossMerit: Object.freeze(/bosses ([\d/]+)/.exec(ME.earn)[1].split('/').map(Number)),
  weightMerit: range(ME.earn, /(\d+) x Weight/, 'weight merit')[0],
  bossBeads: range(BE.earn, /realm bosses (\d+)/, 'boss beads')[0],
  knotBeads: range(BE.earn, /the Knot (\d+)/, 'knot beads')[0],
  eliteBeadPct: range(BE.earn, /elites (\d+)%/, 'elite bead chance')[0],
  bossIncense: range(IN.earn, /(\d+) per realm boss/, 'boss incense')[0],
  knotIncense: range(IN.earn, /(\d+) for the Knot/, 'knot incense')[0],
  offeringIncense: range(IN.earn, /offering rooms (\d+)/, 'offering incense')[0],
});
/** NOT LOCKED (see the header) */
export const SHOP_HEAL_HP = 25, REST_HEAL_PCT = 40;
export const boonPrice = (rarity) => {
  const r = Math.max(0, RARITIES.indexOf(rarity)), [lo, hi] = PRICES.boon;
  return Math.round(lo + (hi - lo) * r / (RARITIES.length - 1));
};

/** Joss income after the modifiers @param {number} n raw amount @param {any} M @param {boolean} [kill] a kill drop */
export function jossIncome(n, M, kill = false) {
  const base = n + (kill ? M?.jossPerKillAdd ?? 0 : 0);
  return Math.max(0, Math.round(base * (M?.jossIncomeMul ?? 1)));
}

/** @param {any} wallet run or body @param {'joss'|'merit'|'beads'|'incense'} cur @param {number} n */
export function earn(wallet, cur, n) { if (!CURRENCY[cur]) throw new Error(`currencies: unknown '${cur}'`); wallet[cur] = (wallet[cur] ?? 0) + Math.max(0, n | 0); return wallet[cur]; }
/** @returns {boolean} false when the wallet holds too little (nothing spent) */
export function spend(wallet, cur, n) {
  if (!CURRENCY[cur]) throw new Error(`currencies: unknown '${cur}'`);
  if ((wallet[cur] ?? 0) < n) return false;
  wallet[cur] -= n;
  return true;
}

/**
 * Shop stock (the run director's call): two boons (any Light), a heal, a skill reroll.
 * @param {any} run @param {{ rng: any, M?: any }} o
 */
export function shopStock(run, o) {
  const items = [];
  for (let k = 0; k < 2; k++) {
    const off = offerBoons(run, { rng: o.rng, count: 1, unions: (o.M?.unionsOffered ?? 0) > 0 });
    const c = off.cards[0];
    if (c && !items.some((i) => i.card && i.card.id === c.id)) items.push({ id: `boon:${c.id}`, kind: 'boon', name: c.name, text: c.text, price: boonPrice(c.rarity), card: c });
  }
  items.push({ id: 'heal', kind: 'heal', name: 'Rice and water', text: `Heal ${SHOP_HEAL_HP}.`, price: PRICES.heal });
  items.push({ id: 'reroll', kind: 'reroll', name: 'Ash on the mask', text: 'The worn mask forgets its skill cooldown.', price: PRICES.reroll });
  return items;
}

/**
 * Heal the hero. @param {any} p body (hp, maxHp, fading) @param {{ hp?: number, pct?: number }} o @returns {number} HP given
 */
export function healBody(p, o) {
  if (!p || p.dead) return 0;
  const want = o.hp ?? Math.round((p.maxHp * (o.pct ?? 0)) / 100);
  const got = Math.max(0, Math.min(p.maxHp - p.hp, want));
  p.hp += got;
  if (p.fading > 0) p.fading = Math.min(p.fading, p.maxHp - p.hp);
  return got;
}

/** the boon's name (shop lines, info) */
export const boonLabel = (id) => (BOON[id] ? id.replace(/_/g, ' ') : id);
