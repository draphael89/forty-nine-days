// The Echo of your last self (DESIGN_LOCK run.echo; WORLD_BIBLE §5.1): data and the spawn hook. DOM-free, pure.
// Owner: SYSTEMS (R5). The Echo's body (the hero painted in Mirror Water ramps with cyan eyes, the player controller
// driven by AI input) is the enemies' / hero art's to build; this module says WHERE it waits and WHAT it carries.
//
//   recordDeath(meta, run, at)     -> meta.echo = { room, day, realm, weapon, mask, boons[2], maxHp, jossLost, seed }
//   echoFor(meta, run, room, day)  -> spawn spec or null:
//        { hp: 60 % of the last max HP, weapon, mask, boons (2 of the last boons), reward: { merit, boons } }
//        It waits in the room and on the day of the last death; with the Haunted vow (M.echoEveryRealm) in every realm
//        (the first combat day of each realm: the run director decides which day; pass `anyDay: true`).
//   echoReward(spec, M)            -> { merit: 50 % of the Joss lost there (+ Kinship 25 % per rank), boons: the 2 to pick from }
// Which 2 boons: a seeded pick by the death's seed (hash of the run seed and the day), never the pick order.

import { ECHO } from './data.js';
import { hash3 } from '../../engine/core/rng.js';

const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`echo: cannot read ${what} from "${text}"`); return Number(m[1]); };
export const ECHO_MERIT_PCT = num(ECHO.reward, /(\d+)% of the Joss/, 'merit share');
export const ECHO_PICK = num(ECHO.reward, /pick (\d+) of/, 'boon pick');

/**
 * Remember where and as what the soul died. @param {any} meta persistent save meta (gets .echo)
 * @param {any} run the run state at death ({ seed, weapon, masks, activeMask, boons, maxHp, joss })
 * @param {{ room: string, day: number, realm?: string }} at
 */
export function recordDeath(meta, run, at) {
  const seed = hash3(run.seed >>> 0, at.day | 0, 0xec40);
  const boons = (run.boons ?? []).slice();
  const keep = [];
  while (keep.length < ECHO.boons_carried && boons.length) keep.push(boons.splice(hash3(seed, keep.length, boons.length) % boons.length, 1)[0]);
  meta.echo = {
    room: at.room, day: at.day | 0, realm: at.realm ?? run.realm ?? null,
    weapon: run.weapon ?? 'ferry_pole', mask: (run.masks ?? [])[run.activeMask | 0] ?? null,
    boons: keep.map((b) => ({ id: b.id, rarity: b.rarity })), maxHp: run.maxHp ?? 100, jossLost: Math.max(0, run.joss | 0), seed,
  };
  return meta.echo;
}

/**
 * The Echo waiting here, or null. @param {any} meta @param {any} M mods record (echoEveryRealm, echoReturnPct)
 * @param {{ room: string, day: number, realm?: string, anyDay?: boolean }} here
 */
export function echoFor(meta, M, here) {
  const e = meta?.echo;
  if (!e) return null;
  const match = (e.room === here.room && e.day === (here.day | 0)) || (M?.echoEveryRealm > 0 && here.anyDay && here.realm && here.realm !== e.realm);
  if (!match) return null;
  return {
    room: here.room, day: here.day, weapon: e.weapon, mask: e.mask, boons: e.boons.slice(),
    hp: Math.round(e.maxHp * ECHO.hp_pct_of_last_max / 100), maxHp: e.maxHp, reward: echoReward(e, M), seed: e.seed,
  };
}

/** @param {any} e meta.echo @param {any} M */
export function echoReward(e, M) {
  const merit = Math.round(e.jossLost * ECHO_MERIT_PCT / 100 * (1 + (M?.echoReturnPct ?? 0) / 100));
  return { merit, boons: e.boons.slice(0, ECHO.boons_carried), pick: ECHO_PICK };
}
