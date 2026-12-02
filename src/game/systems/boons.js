// Boons of the Five Lights, keepsakes, Wen's Lamps, the Twelve Links and Tsel's Vows as MODIFIER SOURCES for the
// pipeline in ./mods.js, plus the boon offer rules (DESIGN_LOCK boons, boon_rules, keepsakes, meta_upgrades, vows).
// DOM-free, no module state, no clock; offers draw from an Rng the caller passes. Owner: SYSTEMS (R5).
//
//   boonOps(id, rarity)          -> [[stat, op, value], ...]   what ONE boon at one rarity does to M
//   runSources(run, meta)        -> ordered op lists for mods.rebuild(): meta -> keepsake -> boons (lock order) -> vows
//   offerBoons(run, o)           -> { light, cards }   one Light, `count` cards (DESIGN_LOCK boon_rules.offer)
//   pickBoon(run, card)          -> run.boons with the slot rule applied (one boon per exclusive slot; passives stack)
//
// RARITY. Every per-rarity number in the lock is a 3-array [common, rare, radiant]; a scalar is the same at every
// rarity. rarity_scale [1, 1.5, 2] is the lock's summary of those arrays (systems.mjs checks every array against it
// where the array is a pure scale of its first value) and is used only by rarityScale() for numbers the lock gives
// one value of (none today). rarity_odds_pct 70 / 25 / 5 is the roll.
// NUMBERS THE LOCK GIVES ONLY AS PROSE are parsed from the boon's `effect` text right here (pyre_step "120 f",
// empty_hand "every 4th hit", last_rites "below 30% HP"); a reworded lock throws instead of silently drifting.

import { BOONS, BOON, BOON_RULES, LIGHTS, RARITIES, KEEPSAKE, META, VOW, VOWS, VOW_RULES, LIGHT_STATUS } from './data.js';

const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`boons: cannot read ${what} from "${text}"`); return Number(m[1]); };
/** value at a rarity index from a lock number (array or scalar) */
export const atR = (v, r) => (Array.isArray(v) ? v[Math.max(0, Math.min(v.length - 1, r))] : v);
/** rarity name -> index (union -> 0) */
export const rarityIndex = (name) => Math.max(0, RARITIES.indexOf(name));
export const rarityScale = (r) => BOON_RULES.rarity_scale[Math.max(0, Math.min(2, r))];

/** prose numbers (see the header) */
export const PROSE = Object.freeze({
  trailF: num(BOON.pyre_step.effect, /for (\d+) f/, 'pyre_step trail length'),
  markEveryNth: num(BOON.empty_hand.effect, /every (\d+)(?:st|nd|rd|th) hit/, 'empty_hand period'),
  executeBelowPct: num(BOON.last_rites.effect, /below (\d+)% HP/, 'last_rites threshold'),
});

/**
 * One boon at one rarity -> ops. Every key is a mods.js STATS key (rebuild throws on a typo).
 * @param {string} id @param {number} r rarity index 0..2 @returns {[string, string, number][]}
 */
export function boonOps(id, r = 0) {
  const b = BOON[id];
  if (!b) throw new Error(`boons: unknown boon '${id}'`);
  const N = b.numbers, v = (k) => atR(N[k], r);
  switch (id) {
    // ---- Fire: Burn
    case 'kindling_strike': return [['atkBurn', 'add', v('burn_stacks_per_hit')], ['burnDamageMult', 'max', v('burn_damage_mult')]];
    case 'pyre_step': return [['trailBurn', 'add', v('burn_per_half_s')], ['trailF', 'max', PROSE.trailF]];
    case 'ember_vault': return [['specialBurn', 'add', v('burn_stacks')]];
    case 'lamp_oil': return [['burnDeathDamage', 'add', v('damage')], ['burnDeathRadius', 'max', v('radius_px')]];
    // ---- Water: Chill
    case 'frostbite_edge': return [['atkChill', 'add', v('chill_per_hit')], ['frozenF', 'max', v('frozen_f')]];
    case 'hail_swap': return [['swapFrozenF', 'max', v('frozen_f')]];
    case 'rime_skin': return [['hurtChill', 'add', v('chill_on_attacker')], ['hurtDrPct', 'max', v('damage_reduction_pct')], ['hurtDrF', 'max', v('duration_f')]];
    case 'glacier_heart': return [['shatterMult', 'max', v('shatter_mult')]];
    // ---- Wind: Resonance
    case 'temple_chime': return [['atkResonance', 'add', v('resonance_per_hit')], ['chimeDamageMult', 'max', v('chime_damage_mult')]];
    case 'flag_step': return [['dashNextBonusPct', 'add', v('damage_bonus_pct')], ['dashNextResonance', 'add', v('resonance')]];
    case 'ringing_vault': return [['specialChimeDamage', 'max', v('chime_damage')]];
    case 'echo_toll': return [['skillResonance', 'add', v('resonance')], ['skillDamageMult', 'max', v('skill_damage_mult')]];
    // ---- Sky: Mark
    case 'open_sky': return [['dashDamage', 'add', v('damage')], ['dashMarks', 'set', 1]];
    case 'empty_hand': return [['markEveryNth', 'set', PROSE.markEveryNth], ['critMult', 'max', v('crit_mult')]];
    case 'last_rites': return [['executeMult', 'max', v('damage_mult')], ['executeBelowPct', 'max', PROSE.executeBelowPct]];
    case 'vast_mind': return [['emberRegenF', 'min', v('ember_regen_f')]];
    // ---- Earth: Weight
    case 'stone_fist': return [['heavyBonusPct', 'add', v('damage_bonus_pct')], ['heavyWeight', 'add', v('weight_stacks')]];
    case 'landslide_swap': return [['swapPullPx', 'max', v('pull_px')], ['swapWeight', 'add', v('weight_stacks')]];
    case 'grounding': return [['quakeDamage', 'add', v('damage')], ['quakeRadius', 'max', v('radius_px')], ['quakeWeight', 'add', v('weight_stacks')]];
    case 'mountain_seat': return [['stillDrPct', 'add', v('damage_reduction_pct')]];
    // ---- Unions
    case 'steam_wake': return [['steamDamage', 'max', v('damage_per_half_s')], ['steamF', 'max', v('duration_f')], ['steamRadius', 'max', v('radius_px')]];
    case 'funeral_sky': return [['critBurn', 'add', v('burn_stacks_on_crit')], ['burningCritBonusPct', 'add', v('crit_damage_bonus_pct')]];
    case 'thunder_of_bells': return [['chimeCritMarked', 'set', N.chime_crit ? 1 : 0]];
    case 'monsoon_field': return [['shieldPerS', 'max', v('shield_per_s')], ['shieldMax', 'max', v('shield_max')]];
    default: throw new Error(`boons: no ops for '${id}'`);
  }
}

/** ids whose ops are written above (systems.mjs: every lock boon has ops) */
export const BOON_IDS = Object.freeze(BOONS.map((b) => b.id));

// ---- keepsakes, lamps, links, vows ---------------------------------------------------------------------------------
const plus = (text, what) => num(text, /\+(\d+)/, what);
const pct = (text, what) => num(text, /(\d+)%/, what);

/** @param {string | null | undefined} id @returns {[string, string, number][]} */
export function keepsakeOps(id) {
  if (!id) return [];
  const k = KEEPSAKE[id];
  if (!k) throw new Error(`boons: unknown keepsake '${id}'`);
  const e = k.effect;
  switch (id) {
    case 'cracked_bowl': return [['maxHpAdd', 'add', plus(e, id)]];
    case 'paper_boat': return [['shrineMinRarity', 'max', rarityIndex(/(\w+) or better/.exec(e)[1].toLowerCase())]];
    case 'salt_knot': return [['bossEntryHealPct', 'max', pct(e, id)]];
    case 'red_thread': case 'green_pebble': case 'white_feather': case 'blue_bead': case 'yellow_clay': {
      const light = /from (\w+)/.exec(e)[1].toLowerCase();
      return [['firstOfferLight', 'set', LIGHTS.indexOf(light)]];
    }
    case 'bos_counting_stone': return [['jossPerKillAdd', 'add', plus(e, id)]];
    case 'wen_wick_end': return [['heartRadiusPct', 'add', pct(e, id)], ['mothsPreferHero', 'set', 1]];
    default: throw new Error(`boons: no ops for keepsake '${id}'`);
  }
}

/**
 * Wen's Lamps (ranks) and the Twelve Links (cut or not) -> ops.
 * @param {{ lamps?: Record<string, number>, links?: Record<string, boolean> | string[] } | null | undefined} meta
 * @returns {[string, string, number][]}
 */
export function metaOps(meta) {
  if (!meta) return [];
  const out = [];
  const lamps = meta.lamps ?? {};
  for (const id of Object.keys(lamps).sort()) {
    const rank = Math.max(0, Math.min(META[id]?.ranks ?? 0, lamps[id] | 0));
    if (!META[id]) throw new Error(`boons: unknown lamp '${id}'`);
    if (!rank) continue;
    const e = META[id].per_rank;
    switch (id) {
      case 'steady_flame': out.push(['maxHpAdd', 'add', plus(e, id) * rank]); break;
      case 'second_breath': out.push(['bardoBreaths', 'add', plus(e, id) * rank]); break;
      case 'swift_wick': out.push(['airDashAdd', 'add', plus(e, id) * rank]); break;
      case 'fortune': out.push(['startJoss', 'add', plus(e, id) * rank]); break;
      case 'clear_sight': out.push(['rerolls', 'add', plus(e, id) * rank]); break;
      case 'resolve': out.push(['highHpDamagePct', 'add', num(e, /\+(\d+)%/, id) * rank], ['highHpAbovePct', 'max', num(e, /above (\d+)%/, id)]); break;
      case 'long_wick': out.push(['heartRadiusPct', 'add', pct(e, id) * rank]); break;
      case 'kinship': out.push(['echoReturnPct', 'add', pct(e, id) * rank]); break;
      default: throw new Error(`boons: no ops for lamp '${id}'`);
    }
  }
  const links = Array.isArray(meta.links) ? Object.fromEntries(meta.links.map((l) => [l, true])) : meta.links ?? {};
  for (const id of Object.keys(links).sort()) {
    if (!links[id]) continue;
    if (!META[id]) throw new Error(`boons: unknown link '${id}'`);
    const e = META[id].effect;
    switch (id) {
      case 'link_01_ignorance': out.push(['stillRevealPct', 'add', pct(e, id)]); break;
      case 'link_02_formations': out.push(['aspects', 'set', 1]); break;
      case 'link_03_consciousness': out.push(['monkeyMask', 'set', 1]); break;
      case 'link_04_name_and_form': out.push(['maxHpAdd', 'add', plus(e, id)]); break;
      case 'link_05_six_senses': out.push(['doorSight', 'set', 1]); break;
      case 'link_06_contact': out.push(['unionsOffered', 'set', 1]); break;
      case 'link_07_feeling': out.push(['hurtIframesAdd', 'add', num(e, /\+(\d+) f/, id)], ['fadingConvertPct', 'set', num(e, /converts (\d+)%/, id)]); break;
      case 'link_08_craving': out.push(['letGoMeritPct', 'max', pct(e, id)], ['mirageTellPx', 'max', num(e, /at (\d+) px/, id)]); break;
      case 'link_09_grasping': out.push(['maskHallChoices', 'max', num(e, /offer (\d+) masks/, id)]); break;
      case 'link_10_becoming': out.push(['bardoBreaths', 'add', plus(e, id)]); break;
      case 'link_11_birth': out.push(['startCommonBoon', 'set', 1]); break;
      case 'link_12_old_age_and_death': out.push(['trueEnding', 'set', 1]); break;
      default: throw new Error(`boons: no ops for link '${id}'`);
    }
  }
  return out;
}

/**
 * Tsel's Vows (heat) -> ops. @param {Record<string, number> | null | undefined} vows id -> rank
 * @returns {[string, string, number][]}
 */
export function vowOps(vows) {
  if (!vows) return [];
  const out = [];
  for (const id of Object.keys(vows).sort()) {
    const v = VOW[id];
    if (!v) throw new Error(`boons: unknown vow '${id}'`);
    const rank = Math.max(0, Math.min(v.ranks, vows[id] | 0));
    if (!rank) continue;
    const e = v.effect;
    switch (id) {
      case 'hunger': out.push(['enemyHpMul', 'mul', 1 + pct(e, id) * rank / 100]); break;
      case 'haste': out.push(['enemyAttackSpeedMul', 'mul', 1 + pct(e, id) * rank / 100]); break;
      case 'many': out.push(['enemiesPerWaveAdd', 'add', plus(e, id) * rank]); break;
      case 'darkness': out.push(['lightRadiusMul', 'mul', 1 - num(e, /-(\d+)%/, id) * rank / 100]); break;
      case 'sharp_lines': out.push(['telegraphMul', 'mul', 1 - pct(e, id) * rank / 100]); break;
      case 'thin_throat': out.push(['jossIncomeMul', 'mul', 1 - num(e, /-(\d+)%/, id) * rank / 100]); break;
      case 'no_breath': out.push(['noBreath', 'set', 1]); break;
      case 'pull': out.push(['startPull', 'add', num(e, /with (\d+) Pull/, id)]); break;
      case 'haunted': out.push(['echoEveryRealm', 'set', 1]); break;
      case 'judged': out.push(['bossExtraMove', 'set', 1]); break;
      default: throw new Error(`boons: no ops for vow '${id}'`);
    }
  }
  return out;
}

/** total Weight of a vow set (DESIGN_LOCK vows[].weight_per_rank) @param {Record<string, number> | null | undefined} vows */
export function vowWeight(vows) {
  let w = 0;
  for (const id in vows ?? {}) { const v = VOW[id]; if (v) w += Math.max(0, Math.min(v.ranks, vows[id] | 0)) * v.weight_per_rank; }
  return w;
}
/** the most Weight the vows can carry (sum of every rank), and the lock's cap */
export const VOW_WEIGHT_ALL = VOWS.reduce((s, v) => s + v.ranks * v.weight_per_rank, 0);
export const VOW_WEIGHT_MAX = VOW_RULES.max_weight;
/** @param {Record<string, number>} vows @returns {boolean} the set is legal (ranks in range, Weight <= max_weight) */
export const vowsValid = (vows) => Object.keys(vows).every((id) => VOW[id] && (vows[id] | 0) >= 0 && (vows[id] | 0) <= VOW[id].ranks) && vowWeight(vows) <= VOW_WEIGHT_MAX;

/**
 * Every modifier source the soul carries, in the fixed layer order (mods.js header).
 * @param {{ boons?: { id: string, rarity?: string | number }[], keepsake?: string | null, vows?: Record<string, number> } | null} run
 * @param {any} [meta] { lamps, links }
 */
export function runSources(run, meta) {
  const src = [metaOps(meta), keepsakeOps(run?.keepsake)];
  const owned = run?.boons ?? [];
  // lock order, not pick order: the result depends on what is carried, never on the order it was found in
  for (const b of BOONS) for (const o of owned) if (o.id === b.id) src.push(boonOps(b.id, typeof o.rarity === 'number' ? o.rarity : rarityIndex(o.rarity ?? 'common')));
  src.push(vowOps(run?.vows));
  return src;
}

// ---- offers ----------------------------------------------------------------------------------------------------------
/** the Lights a union needs ('fire+water' -> ['fire', 'water']) */
export const unionParents = (b) => b.source.split('+');
/** @param {any} run @param {string} id */
const owns = (run, id) => (run?.boons ?? []).some((o) => o.id === id);
/** Lights the soul holds a boon from @param {any} run */
export const lightsHeld = (run) => new Set((run?.boons ?? []).map((o) => BOON[o.id]?.source).filter((s) => s && !s.includes('+')));
/** union boons the run may be offered (needs Link 6: M.unionsOffered) @param {any} run */
export function unionsEligible(run) {
  const held = lightsHeld(run);
  return BOONS.filter((b) => b.slot === 'union' && !owns(run, b.id) && unionParents(b).every((l) => held.has(l)));
}

/** roll a rarity index (DESIGN_LOCK boon_rules.rarity_odds_pct) @param {{ float(): number }} rng @param {number} [min] */
export function rollRarity(rng, min = 0) {
  const o = BOON_RULES.rarity_odds_pct, u = rng.float() * 100;
  const r = u < o.common ? 0 : u < o.common + o.rare ? 1 : 2;
  return Math.max(min, r);
}

/** human card text with the numbers at that rarity */
export function boonText(id, r) {
  const b = BOON[id], N = b.numbers;
  const nums = Object.keys(N).filter((k) => typeof N[k] !== 'boolean').map((k) => `${k.replace(/_/g, ' ')} ${atR(N[k], r)}`).join(', ');
  return nums ? `${b.effect[0].toUpperCase()}${b.effect.slice(1)} (${nums}).` : `${b.effect[0].toUpperCase()}${b.effect.slice(1)}.`;
}
export const boonName = (id) => id.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

/**
 * One offer: up to `count` boons of ONE Light (DESIGN_LOCK boon_rules.offer "choose 1 of 3 from one Light").
 * Light: o.light, else the keepsake's first-offer Light for the run's first pick, else a seeded draw.
 * A union whose parents include the Light takes one card when o.unions (Link 6) allows it.
 * Owned boons are not offered again; a card for a held exclusive slot replaces that boon when picked.
 * @param {any} run @param {{ light?: string, minRarity?: number, count?: number, rng: { float(): number, int(lo: number, hi: number): number },
 *                           unions?: boolean, firstOfferLight?: number }} o
 * @returns {{ light: string, cards: { id: string, name: string, slot: string, rarity: string, light: string, text: string, replaces: string | null }[] }}
 */
export function offerBoons(run, o) {
  const rng = o.rng, count = o.count ?? 3;
  let light = o.light;
  if (!light && (run?.picks ?? 0) === 0 && (o.firstOfferLight ?? -1) >= 0) light = LIGHTS[o.firstOfferLight];
  if (!light) light = LIGHTS[rng.int(0, LIGHTS.length - 1)];
  const pool = BOONS.filter((b) => b.source === light && !owns(run, b.id)).map((b) => b.id);
  const unions = o.unions ? unionsEligible(run).filter((b) => unionParents(b).includes(light)).map((b) => b.id) : [];
  const ids = [];
  if (unions.length) ids.push(unions[rng.int(0, unions.length - 1)]);
  const left = pool.slice();
  while (ids.length < count && left.length) ids.push(left.splice(rng.int(0, left.length - 1), 1)[0]);
  const cards = ids.map((id) => {
    const b = BOON[id], union = b.slot === 'union', r = union ? 0 : rollRarity(rng, o.minRarity ?? 0);
    const held = !union && BOON_RULES.slots_exclusive.includes(b.slot) ? (run?.boons ?? []).find((x) => BOON[x.id]?.slot === b.slot) : null;
    return { id, name: boonName(id), slot: b.slot, rarity: union ? 'union' : RARITIES[r], light, status: LIGHT_STATUS[light] ?? null, text: boonText(id, r), replaces: held ? held.id : null };
  });
  return { light, cards };
}

/**
 * Take a card: run.boons gains { id, rarity, light, slot }; a boon in the same exclusive slot is dropped.
 * @param {any} run @param {{ id: string, rarity: string }} card @returns {any[]} run.boons
 */
export function pickBoon(run, card) {
  const b = BOON[card.id];
  if (!b) throw new Error(`boons: unknown boon '${card.id}'`);
  run.boons = (run.boons ?? []).filter((x) => x.id !== card.id && !(BOON_RULES.slots_exclusive.includes(b.slot) && BOON[x.id]?.slot === b.slot));
  run.boons.push({ id: card.id, rarity: card.rarity === 'union' ? 'common' : card.rarity, light: b.source, slot: b.slot });
  run.picks = (run.picks ?? 0) + 1;
  return run.boons;
}

/** raise one boon's rarity by a step (the Rest room's other choice) @returns {boolean} */
export function upgradeBoon(run, id) {
  const o = (run?.boons ?? []).find((x) => x.id === id);
  if (!o || BOON[id].slot === 'union') return false;
  const r = rarityIndex(o.rarity);
  if (r >= 2) return false;
  o.rarity = RARITIES[r + 1];
  return true;
}
