// Weapon data: the Ferry Pole kit (DESIGN_LOCK weapons.ferry_pole + player.tuning). DOM-free. Owner: COMBAT (R4).
//
// The JSON wins on numbers (D7). tools/checks/combat.mjs compares every LOCKED field below with
// docs/design/DESIGN_LOCK.json and fails on any difference. Fields marked NOT LOCKED have no number
// in the JSON; their source is docs/research/gameplay-feel.md §8.2 unless noted, and none has a
// playtest verdict.
//
// Frame convention (one tick = one frame at 60 Hz, sim ticks only: hitstop ticks are not frames):
//   the tick the press is seen is startup f1; active f1 is tick startup + 1; the attack is over
//   after tick startup + active + recovery, and a buffered next hit starts on the very next tick.
//
// Geometry (side view, facing right, y down; mirrored for facing left):
//   origin = the body's feet centre. The pole pivots at the hands, HAND = (2, -17).
//   An arc sweeps the pole tip from angle a0 to a1 (degrees; 0 = straight ahead, -90 = up,
//   +90 = down) at radius TIP = reach - HAND.x, so the tip passes exactly `reach` px ahead of
//   the body centre. The slash smear (src/game/fx) and the hitboxes are built from the SAME arc:
//   active frame i covers the swept sector from a0 to a0 + (a1 - a0) * i / active, and its hitbox
//   is that sector's bounding box, clipped at the floor (`boxes`, cumulative, so the box grows
//   with the swing and never leaves a gap behind the tip).

import { HITF } from '../../engine/phys/hitbox.js';

/** Extra hit flags above phys/hitbox.js HITF (bit4 matches src/game/enemies/data.js HITF_PLUNGE). */
export const HITX = Object.freeze({ PLUNGE: 16, SHOCK: 32, SPECIAL: 64, AIR: 128 });

/** Hands (pole pivot) relative to the feet centre, facing right. */
export const HAND = Object.freeze([2, -17]);
/** Sector inner radius: the smear and the hitbox start this far from the hands. */
export const ARC_INNER = 10;
/** how far below the feet a ground attack's box may reach (low things on the floor) */
const FLOOR_CLIP = 2;

/** Attack kinds (body.atk). */
export const ATK = Object.freeze({ NONE: 0, C1: 1, C2: 2, C3: 3, AIR: 4, VAULT: 5 });
export const ATK_NAME = Object.freeze(['', 'c1', 'c2', 'c3', 'air', 'vault']);

/**
 * @typedef {Object} AttackDef
 * @property {number} kind ATK id @property {string} id @property {string} state animation state shown on the body
 * @property {number} startup @property {number} active @property {number} recovery ticks
 * @property {number} damage @property {number} flags HITF | HITX
 * @property {'light'|'finisher'|'heavyOrPlunge'} hitstop tier name in TUNING.hitstop
 * @property {'light'|'finisher'|'heavy'} shake tier name in TUNING.shake
 * @property {number[]} knock [px/s away, px/s up] @property {number} hitstun ticks @property {number} poiseMult
 * @property {{ a0: number, a1: number, tip: number, inner: number, thick: number } | null} arc
 * @property {Int16Array} boxes active * 4: x, y, w, h per active frame, relative to the feet centre, facing right
 * @property {boolean} ground a grounded move (locks horizontal input, lunges)
 */

/** @returns {AttackDef} */
function attack(o) {
  const a = { ground: true, arc: null, flags: 0, hitstop: 'light', shake: 'light', knock: [60, 0], hitstun: 14, poiseMult: 1, ...o };
  a.total = a.startup + a.active + a.recovery;
  a.boxes = new Int16Array(a.active * 4);
  for (let i = 0; i < a.active; i++) {
    const b = a.arc ? sectorBox(a.arc, (i + 1) / a.active, a.ground) : a.box;
    a.boxes.set(b, i * 4);
  }
  return Object.freeze(a);
}

/**
 * Bounding box of the sector swept from a0 to a0 + (a1 - a0) * frac, radii inner..tip, around HAND.
 * @param {{ a0: number, a1: number, tip: number, inner: number }} arc @param {number} frac @param {boolean} clip
 * @returns {number[]} [x, y, w, h] relative to the feet centre, facing right
 */
export function sectorBox(arc, frac, clip = true) {
  const lo = Math.min(arc.a0, arc.a0 + (arc.a1 - arc.a0) * frac), hi = Math.max(arc.a0, arc.a0 + (arc.a1 - arc.a0) * frac);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (deg, r) => {
    const t = (deg * Math.PI) / 180, x = HAND[0] + Math.cos(t) * r, y = HAND[1] + Math.sin(t) * r;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  };
  for (const r of [arc.inner, arc.tip]) { add(lo, r); add(hi, r); }
  for (let q = -360; q <= 360; q += 90) if (q > lo && q < hi) add(q, arc.tip);   // axis extremes inside the sweep
  if (clip && y1 > FLOOR_CLIP) y1 = FLOOR_CLIP;
  const x = Math.floor(x0), y = Math.floor(y0);
  return [x, y, Math.max(1, Math.round(x1) - x), Math.max(1, Math.round(y1) - y)];
}

/** Pole angle (degrees) at swing progress s 0..1 of an arc. */
export const arcAngle = (arc, s) => arc.a0 + (arc.a1 - arc.a0) * Math.max(0, Math.min(1, s));

const REACH = 44;                       // LOCKED weapons.ferry_pole.reach_px
const TIP = REACH - HAND[0];

export const FERRY_POLE = Object.freeze({
  id: 'ferry_pole',
  reach: REACH,
  combo: Object.freeze([
    // hit 1: a short overhead chop down in front. LOCKED damage 10, 5 / 3 / 10
    attack({ kind: ATK.C1, id: 'c1', state: 'atk1', startup: 5, active: 3, recovery: 10, damage: 10,
      arc: { a0: -100, a1: 30, tip: TIP, inner: ARC_INNER, thick: 7 } }),
    // hit 2: the return, sweeping low to high. LOCKED damage 10, 6 / 3 / 12
    attack({ kind: ATK.C2, id: 'c2', state: 'atk2', startup: 6, active: 3, recovery: 12, damage: 10,
      arc: { a0: 42, a1: -78, tip: TIP, inner: ARC_INNER, thick: 7 } }),
    // hit 3, the finisher: a full overhead slam from behind the shoulder to the floor. LOCKED damage 18, 9 / 5 / 22
    // NOT LOCKED: knock 180 / 80, hitstun 24, poise x3 (gameplay-feel §8.2 "Finisher knockback")
    attack({ kind: ATK.C3, id: 'c3', state: 'atk3', startup: 9, active: 5, recovery: 22, damage: 18,
      flags: HITF.FINISHER, hitstop: 'finisher', shake: 'finisher', knock: [180, 80], hitstun: 24, poiseMult: 3,
      arc: { a0: -155, a1: 52, tip: TIP, inner: ARC_INNER, thick: 10 } }),
  ]),
  // Air attack. Frames: DESIGN_LOCK player.animations air_attack ticks [4, 2, 2, 8] = 4 / 4 / 8
  // (also gameplay-feel §8.2 "startup 4 f, active 4 f"). NOT LOCKED: damage (= combo hit 1).
  air: attack({ kind: ATK.AIR, id: 'air', state: 'air_attack', startup: 4, active: 4, recovery: 8, damage: 10,
    flags: HITX.AIR, ground: false, arc: { a0: -70, a1: 88, tip: TIP, inner: ARC_INNER, thick: 8 } }),
  // The Vault (special). LOCKED: ember 1, damage 20 ("20 damage below on the plant"), 5 tiles up and forward
  // (TUNING.combat.vault). NOT LOCKED: frames (TUNING.combat.vault), the plant box, heavy tier, knock, poise x4.
  special: attack({ kind: ATK.VAULT, id: 'vault', state: 'vault', startup: 6, active: 3, recovery: 0, damage: 20,
    flags: HITF.HEAVY | HITX.SPECIAL, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [180, 80], hitstun: 24, poiseMult: 4,
    box: [-10, -22, 46, 24] }),
  specialEmber: 1,
  // Plunge (the controller owns the motion; DESIGN_LOCK player.tuning.plunge). NOT LOCKED: damage tiers.
  //   dive: a direct hit on the way down = the finisher's damage; shock: the 1.5-tile landing wave = 2/3 of it;
  //   both x plunge.bonusMult (1.5) when the fall was over plunge.bonusIfFallOverTiles (6).
  plunge: Object.freeze({
    damage: 18, shockDamage: 12,
    flags: HITF.HEAVY | HITX.PLUNGE, shockFlags: HITF.HEAVY | HITX.PLUNGE | HITX.SHOCK,
    hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [120, 60], shockKnock: [140, 100], hitstun: 24, poiseMult: 4,
    /** dive box relative to the feet centre: the pole point leads 6 px below the feet */
    box: Object.freeze([-8, -14, 16, 20]),
    /** landing wave half-height above the floor, px (the half-width is plunge.shockwaveRadiusTiles * 16) */
    shockH: 14,
  }),
});

/**
 * JSON path under weapons[id=ferry_pole] -> getter. tools/checks/combat.mjs walks this.
 * @type {Record<string, (w: typeof FERRY_POLE) => any>}
 */
export const WEAPON_SOURCE = Object.freeze({
  'reach_px': (w) => w.reach,
  'combo.damage': (w) => w.combo.map((a) => a.damage),
  'combo.startup_f': (w) => w.combo.map((a) => a.startup),
  'combo.active_f': (w) => w.combo.map((a) => a.active),
  'combo.recovery_f': (w) => w.combo.map((a) => a.recovery),
  'special.ember': (w) => w.specialEmber,
});
