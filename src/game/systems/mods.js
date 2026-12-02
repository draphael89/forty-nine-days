// The modifier pipeline: ONE flat record of numbers (`M`) that every verb reads, rebuilt from ordered
// sources. DOM-free, no per-tick allocation (rebuild runs on a boon pick, a mask change or a room entry).
// Owner: SYSTEMS (R5).
//
//   const mods = createMods(TUNING);
//   mods.rebuild([ metaOps(meta), keepsakeOps(id), ...boonOps(run.boons), vowOps(vows) ]);
//   mods.M.atkBurn            // what the attack verb reads
//
// A SOURCE is a list of ops `[key, op, value]`; op is 'set' | 'add' | 'mul' | 'max' | 'min'.
// rebuild() resets M to its BASE values and applies the sources in the order given, so the result
// depends only on what the soul carries, never on the order things were picked up in.
// Layer order used by systems/runtime.js: meta (lamps, links) -> keepsake -> boons (in DESIGN_LOCK
// order) -> vows. Dynamic state (Ire, sleep, the dash bonus, a Frozen target) is NOT in M: the hit
// pipeline (pipeline.js) reads it at the moment of the hit.
//
// Every key is declared in STATS with its base value and the verb that reads it. A source that
// names an unknown key throws at rebuild: a typo cannot silently do nothing.

import { STATUS } from './data.js';

/**
 * key -> [base, reader, meaning]. A base given as a string is a path into TUNING (the lock's own
 * default, so M and the tuning can never disagree).
 * @type {Record<string, [number | string, string, string]>}
 */
export const STATS = Object.freeze({
  // ---- attack slot (weapon string, air attack, plunge) -------------------------------------------
  atkBurn: [0, 'on-hit', 'Burn stacks every attack hit applies'],
  burnDamageMult: [1, 'status', 'x on every Burn tick'],
  atkChill: [0, 'on-hit', 'Chill stacks every attack hit applies'],
  frozenF: [STATUS.chill.frozen_f, 'status', 'ticks a target stays Frozen when Chill reaches its cap'],
  atkResonance: [0, 'on-hit', 'Resonance every attack hit adds (0 = only status.per_hit on a target that already rings)'],
  chimeDamageMult: [1, 'proc', 'x on every chime'],
  markEveryNth: [0, 'on-hit', 'every Nth attack hit Marks (0 = never)'],
  critMult: ['crit.mult', 'pipeline', 'x on a critical hit'],
  heavyBonusPct: [0, 'pipeline', '+% on finishers and heavy hits'],
  heavyWeight: [0, 'on-hit', 'Weight stacks a finisher or heavy hit adds'],
  // ---- special slot --------------------------------------------------------------------------------
  specialBurn: [0, 'on-hit', 'Burn stacks the weapon special applies'],
  specialChimeDamage: [0, 'proc', 'the special rings a chime of this damage on everything it hits'],
  executeMult: [1, 'pipeline', 'x on the special against a target below executeBelowPct'],
  executeBelowPct: [0, 'pipeline', 'HP share under which executeMult applies'],
  // ---- dash slot -------------------------------------------------------------------------------------
  trailBurn: [0, 'proc', 'Burn stacks the fire trail applies every half second'],
  trailF: [0, 'proc', 'ticks the fire trail burns'],
  dashNextBonusPct: [0, 'pipeline', '+% on the first attack after a dash'],
  dashNextResonance: [0, 'on-hit', 'Resonance that attack adds'],
  dashDamage: [0, 'verb', 'damage the dash deals to everything passed through'],
  dashMarks: [0, 'on-hit', '1 = the dash Marks what it passes through'],
  // ---- skill slot ------------------------------------------------------------------------------------
  skillResonance: [0, 'on-hit', 'Resonance a mask skill adds to everything it hits'],
  skillDamageMult: [1, 'pipeline', 'x on mask skill damage'],
  // ---- swap slot -------------------------------------------------------------------------------------
  swapFrozenF: [0, 'on-hit', 'the swap strike Freezes for this many ticks'],
  swapPullPx: [0, 'on-hit', 'the swap strike pulls what it hits this far toward the hero'],
  swapWeight: [0, 'on-hit', 'Weight stacks the swap strike adds'],
  // ---- passives --------------------------------------------------------------------------------------
  burnDeathDamage: [0, 'proc', 'an enemy that dies Burning explodes for this'],
  burnDeathRadius: [0, 'proc', 'radius of that explosion, px'],
  hurtChill: [0, 'incoming', 'Chill stacks put on the attacker when the hero is hit'],
  hurtDrPct: [0, 'incoming', '% less damage taken for hurtDrF ticks after being hit'],
  hurtDrF: [0, 'incoming', 'how long that lasts'],
  shatterMult: [STATUS.chill.shatter_mult, 'pipeline', 'x on a finisher / heavy / plunge / swap strike against a Frozen target'],
  emberRegenF: ['ember.regenF', 'verb', 'ticks per Ember'],
  quakeDamage: [0, 'proc', 'a plunge landing quakes for this'],
  quakeRadius: [0, 'proc', 'radius of the quake, px'],
  quakeWeight: [0, 'proc', 'Weight stacks the quake adds'],
  stillDrPct: [0, 'incoming', '% less damage taken while standing still or in Stillness'],
  // ---- unions ----------------------------------------------------------------------------------------
  steamDamage: [0, 'proc', 'Burn on a Chilled enemy raises a steam cloud: damage per half second'],
  steamF: [0, 'proc', 'ticks the cloud lasts'],
  steamRadius: [0, 'proc', 'its radius, px'],
  critBurn: [0, 'on-hit', 'Burn stacks a critical hit applies'],
  burningCritBonusPct: [0, 'pipeline', '+% crit damage against a Burning target'],
  chimeCritMarked: [0, 'pipeline', '1 = chimes always crit on Marked targets'],
  shieldPerS: [0, 'verb', 'shield gained per second of standing still'],
  shieldMax: [0, 'verb', 'shield cap'],
  // ---- meta (Wen\'s Lamps, the Twelve Links), keepsakes ------------------------------------------------
  maxHpAdd: [0, 'run', '+ max HP'],
  bardoBreaths: ['bardoBreath.perRun', 'run', 'Bardo Breaths per run'],
  airDashAdd: [0, 'verb', '+ air dashes per airtime'],
  startJoss: [0, 'run', 'Joss at the start of a run'],
  rerolls: [0, 'run', 'boon rerolls per run'],
  highHpDamagePct: [0, 'pipeline', '+% damage while above highHpAbovePct of max HP'],
  highHpAbovePct: [0, 'pipeline', 'that threshold'],
  heartRadiusPct: [0, 'verb', '+% heart-light radius'],
  echoReturnPct: [0, 'run', '+% on what the Echo returns'],
  stillRevealPct: [0, 'verb', '+% Stillness reveal radius and speed'],
  hurtIframesAdd: [0, 'incoming', '+ hurt i-frames'],
  fadingConvertPct: ['fadingHealth.convertPct', 'incoming', '% of a hit that becomes Fading health'],
  letGoMeritPct: [0, 'verb', '% of Joss let go that returns as Merit'],
  mirageTellPx: [0, 'room', 'mirages flicker visibly from this far (0 = only up close)'],
  jossPerKillAdd: [0, 'run', '+ Joss per kill'],
  mothsPreferHero: [0, 'enemies', '1 = Lantern Moths pick the hero over other lights'],
  shrineMinRarity: [0, 'offer', 'lowest rarity index a Light Shrine offers'],
  bossEntryHealPct: [0, 'run', '% of max HP healed on entering a boss arena'],
  firstOfferLight: [-1, 'offer', 'index into LIGHTS of the first boon offer (-1 = seeded)'],
  startCommonBoon: [0, 'run', '1 = start each run with a random Common boon'],
  unionsOffered: [0, 'offer', '1 = Union boons can be offered'],
  aspects: [0, 'hub', '1 = Kaal can forge Aspects'],
  monkeyMask: [0, 'hub', '1 = the Mask of the Monkey is in the pool'],
  maskHallChoices: [1, 'offer', 'masks a Mask Hall offers'],
  doorSight: [0, 'run', '1 = door lights also show the room after next'],
  trueEnding: [0, 'run', '1 = the twelfth memory is back'],
  // ---- vows (heat) -----------------------------------------------------------------------------------
  enemyHpMul: [1, 'enemies', 'x enemy HP'],
  enemyAttackSpeedMul: [1, 'enemies', 'x enemy attack speed'],
  enemiesPerWaveAdd: [0, 'enemies', '+ enemies per wave'],
  lightRadiusMul: [1, 'render', 'x every light radius, the heart-light included'],
  telegraphMul: [1, 'enemies', 'x telegraph length'],
  jossIncomeMul: [1, 'run', 'x Joss income'],
  noBreath: [0, 'run', '1 = no Bardo Breath'],
  startPull: [0, 'run', 'Pull at the start of a run'],
  echoEveryRealm: [0, 'run', '1 = an Echo waits in every realm'],
  bossExtraMove: [0, 'enemies', '1 = each boss gains one move'],
});

const path = (obj, p) => { let v = obj; for (const k of p.split('.')) v = v?.[k]; return v; };

/** @param {any} T tuning (src/game/player/tuning.js TUNING or a resolved copy) */
export function createMods(T) {
  /** @type {Record<string, number>} */ const base = {};
  for (const k in STATS) {
    const b = STATS[k][0];
    base[k] = typeof b === 'string' ? path(T, b) : b;
    if (typeof base[k] !== 'number') throw new Error(`mods: base of '${k}' is not a number (${b})`);
  }
  /** @type {Record<string, number>} */ const M = { ...base };
  const mods = {
    M, base,
    /** how many sources the last rebuild applied */
    sources: 0, version: 0,
    /** @param {(readonly (readonly [string, string, number])[])[]} sources ordered op lists */
    rebuild(sources) {
      for (const k in base) M[k] = base[k];
      mods.sources = 0;
      for (const ops of sources) {
        if (!ops || !ops.length) continue;
        mods.sources++;
        for (const [key, op, v] of ops) {
          if (!(key in base)) throw new Error(`mods: unknown stat '${key}'`);
          if (typeof v !== 'number' || Number.isNaN(v)) throw new Error(`mods: '${key}' ${op} got ${v}`);
          switch (op) {
            case 'set': M[key] = v; break;
            case 'add': M[key] += v; break;
            case 'mul': M[key] *= v; break;
            case 'max': if (v > M[key]) M[key] = v; break;
            case 'min': if (v < M[key]) M[key] = v; break;
            default: throw new Error(`mods: unknown op '${op}' on '${key}'`);
          }
        }
      }
      mods.version++;
      return M;
    },
    /** keys that differ from their base (info, checks) */
    changed() { const out = {}; for (const k in base) if (M[k] !== base[k]) out[k] = M[k]; return out; },
  };
  return mods;
}
