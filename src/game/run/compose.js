// A run day's room def: the realm's template, mirrored when the realm allows it, with its waves composed for the
// day (WORLD_BIBLE §5 "seeded wave composition ... and mirroring"). The template def is never changed: compose
// returns a shallow copy whose `tiles`, `back` and `markers` are new arrays.
//
//   composeDay(def, option, { day, seed, calm, isFlyer }) -> def'     the copy play.js parses
//   mirrorDef(def) -> def'                                            tiles, tile-space markers, door sides flipped
//
// Waves (NOT LOCKED numbers, each named below):
//   - a calm day (shrine, mask hall, shop, rest, offering, antechamber) holds no enemies at all
//   - the first two days of the run (2-3) keep waves 0 and 1 only: the soul learns the realm before it is swarmed
//   - a marker's type is re-rolled inside the room's own roster (walker for walker, flyer for flyer), REROLL_P
//   - a Bright room gains one wave: wave 0's markers again, re-rolled at BRIGHT_REROLL_P (WORLD_BIBLE §5 "+1 wave")
//   - an elite reward makes one marker of the last wave an elite with the reward's trait (DESIGN_LOCK elites)
//   - a stand-in boss day (no boss template yet) gets the Bright wave and an elite so the day is still a gate
// A marker with `fixed: true` is never dropped, re-rolled or promoted.
// A marker whose type the enemy system does not know yet (a realm's enemies land after its rooms) stands in as a known
// type of the same kind (walker / flyer), so a run day never fails to load; `def.run.subbed` counts them.
//
// Owner: RUN DIRECTOR (R5). DOM-free.

import { createRng } from '../../engine/core/rng.js';

/** NOT LOCKED: share of markers re-rolled to another type of the room's roster; of the Bright wave's copies */
export const REROLL_P = 0.3, BRIGHT_REROLL_P = 0.5;
/** NOT LOCKED: the last run day that keeps only waves 0 and 1 */
export const EARLY_LAST_DAY = 3;

/** @param {any} m @param {number} W room width in tiles */
function mirrorMarker(m, W) {
  const o = { ...m };
  if (typeof m.x === 'number') {
    if (m.type === 'door') o.x = W - 1 - m.x;
    else if (typeof m.w === 'number' && (m.type === 'trigger' || m.type === 'decor' || m.type === 'camera')) o.x = W - m.x - m.w;
    else o.x = W - m.x;
  }
  if (m.side === 'left') o.side = 'right'; else if (m.side === 'right') o.side = 'left';
  if (typeof m.facing === 'number') o.facing = -m.facing;
  return o;
}

/**
 * Mirror a room left-right: tile rows reversed, tile-space markers flipped, door sides swapped. The copy carries
 * `mirrored: true`; a realm sets its template's `mirror: true` only when its hooks paint such a def correctly.
 * @param {any} def @returns {any}
 */
export function mirrorDef(def) {
  const W = def.tiles[0].length;
  const flip = (rows) => rows.map((r) => [...r].reverse().join(''));
  return { ...def, mirrored: true, tiles: flip(def.tiles), ...(def.back ? { back: flip(def.back) } : {}), markers: (def.markers ?? []).map((m) => mirrorMarker(m, W)) };
}

/**
 * @param {any} def the template's room def (format v1)
 * @param {{ mirror?: boolean, light: string, role: string, standIn?: boolean, reward: { type: string, trait?: string } }} option
 * @param {{ day: number, seed: number, calm: boolean, isFlyer?: (type: string) => boolean, known?: (type: string) => boolean, standIns?: { walker: string, flyer: string } }} o
 * @returns {any}
 */
export function composeDay(def, option, o) {
  const rng = createRng((o.seed ^ 0x5eed5) >>> 0);
  let d = option.mirror ? mirrorDef(def) : { ...def, markers: (def.markers ?? []).slice() };
  const isFlyer = o.isFlyer ?? (() => false), known = o.known ?? (() => true);
  const sub = o.standIns ?? { walker: 'needle_neck', flyer: 'lantern_moth' };
  let subbed = 0;
  const enemies = d.markers.filter((m) => m.type === 'enemy').map((m) => {
    if (known(m.enemy)) return m;
    subbed++;
    return { ...m, enemy: isFlyer(m.enemy) || m.flyer ? sub.flyer : sub.walker };
  });
  const others = d.markers.filter((m) => m.type !== 'enemy');
  /** @type {any[]} */ let out;
  if (o.calm) out = enemies.filter((m) => m.fixed);
  else {
    // early days: waves 0 and 1 only
    out = enemies.filter((m) => m.fixed || o.day > EARLY_LAST_DAY || (m.wave ?? 0) <= 1).map((m) => ({ ...m }));
    // re-roll types inside the room's own roster, walker for walker, flyer for flyer
    const roster = [...new Set(enemies.map((m) => m.enemy))].sort();
    const reroll = (m, p) => {
      if (m.fixed || !rng.chance(p)) return m;
      const same = roster.filter((t) => isFlyer(t) === isFlyer(m.enemy));
      if (same.length > 1) m.enemy = same[rng.int(0, same.length - 1)];
      return m;
    };
    out = out.map((m) => reroll(m, REROLL_P));
    let last = -1;
    for (const m of out) last = Math.max(last, m.wave ?? 0);
    const bossStandIn = option.role !== 'boss' && option.reward?.type === 'boss';
    if ((option.light === 'bright' || bossStandIn) && last >= 0) {
      const w0 = out.filter((m) => (m.wave ?? 0) === 0 && !m.fixed);
      last++;
      for (const m of w0) out.push(reroll({ ...m, wave: last }, BRIGHT_REROLL_P));
    }
    const trait = option.reward?.type === 'elite' ? option.reward.trait : bossStandIn ? 'shielded' : null;
    if (trait && last >= 0) {
      const cands = out.filter((m) => (m.wave ?? 0) === last && !m.fixed);
      const walkers = cands.filter((m) => !isFlyer(m.enemy));
      const pick = (walkers.length ? walkers : cands);
      if (pick.length) { const m = pick[rng.int(0, pick.length - 1)]; m.elite = true; m.trait = trait; }
    }
  }
  d = { ...d, markers: [...others, ...out], run: { ...(def.run ?? {}), day: o.day, light: option.light, reward: option.reward?.type ?? 'none', subbed } };
  return d;
}
