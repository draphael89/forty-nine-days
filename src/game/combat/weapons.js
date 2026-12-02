// Weapon data: the Ferry Pole, the Twin Sickle-Moons and the Millstone (DESIGN_LOCK weapons + player.tuning).
// DOM-free. Owner: COMBAT (R4), SYSTEMS (R5: weapons 2 and 3, the generic string / special fields).
// THIS FILE IS THE SINGLE SOURCE OF TRUTH for hit timing: the attack machine (src/game/player/combat.js), the
// smears (src/game/fx) and the hero's clips (src/game/player/hero) all read startup / active / recovery, the arcs
// and the `state` names from here.
//
// R5 fields on every weapon: id, name, reach, combo[] (any length), air, special, specialEmber, plunge, chainFrom[]
// (recovery frame a kept press chains from when the hit landed; one per non-last hit), lungePx[] (the step on the
// first active frame), armourPoise (0 = none: the Millstone's swings hold through hits until this much damage).
// On every attack: kind (ATK id; the LAST hit of every string is ATK.C3 so 'finisher' means the same thing for
// every weapon; a string's third and fourth middle hits are ATK.M3 / ATK.M4), index (0-based place in the string,
// -1 for air / special), last (the string ends with it), state (the animation state the body shows), special
// ('' | 'vault' | 'throw' | 'slam': what the special does on its first active tick).
// STATE NAMES (hero animator: one clip per state, tick source atkT - 1, windows from the def):
//   ferry_pole    atk1 atk2 atk3 · air_attack · vault
//   sickle_moons  sk1 sk2 sk3 sk4 sk5 · sk_air · crescent        (crescent: the throw pose; the blades are FX)
//   millstone     ml1 ml2 · ml_air · grind
//   masks (src/game/systems/masks.js): skill_cast (every skill's wind-up), swap_strike; verbs: stillness, let_go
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
export const HITX = Object.freeze({ PLUNGE: 16, SHOCK: 32, SPECIAL: 64, AIR: 128,
  // R5 (SYSTEMS): where a player hit came from, so the modifier pipeline (src/game/systems) can tell the slots apart.
  // STATUS: damage from a status tick or a proc (Burn, a chime, an explosion): a target should apply the damage and
  // flash, but NOT stagger, knock back or interrupt (contract request SYSTEMS -> ENEMIES).
  STATUS: 256, SWAP: 512, SKILL: 1024, DASH: 2048, PROC: 4096, THROW: 8192, CLONE: 16384,
  // R8 (lead): LAUNCH lifts a launchable target into a juggle; SPIKE drives an airborne one into the floor
  // (src/game/enemies/enemy.js; mirrored in src/game/enemies/data.js HITF_LAUNCH / HITF_SPIKE)
  LAUNCH: 32768, SPIKE: 65536 });

/** Hands (pole pivot) relative to the feet centre, facing right. */
export const HAND = Object.freeze([2, -17]);
/** Sector inner radius: the smear and the hitbox start this far from the hands. */
export const ARC_INNER = 10;
/** how far below the feet a ground attack's box may reach (low things on the floor) */
const FLOOR_CLIP = 2;

/** Attack kinds (body.atk). */
export const ATK = Object.freeze({ NONE: 0, C1: 1, C2: 2, C3: 3, FIN: 3, AIR: 4, VAULT: 5, SPECIAL: 5, M3: 6, M4: 7, SWAP: 8, SKILL: 9, LAUNCH: 10, AIR2: 11, AIR3: 12 });
export const ATK_NAME = Object.freeze(['', 'c1', 'c2', 'c3', 'air', 'vault', 'm3', 'm4', 'swap', 'skill']);
/** how many ATK kinds a def table holds (player/combat.js DEFS, fx slash tables). SWAP and SKILL are not weapon
 *  attacks: their defs come from src/game/systems/masks.js and are started with playerCombat.startExternal(). */
export const ATK_KINDS = 13;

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
  const a = { ground: true, arc: null, box: null, flags: 0, hitstop: 'light', shake: 'light', knock: [60, 0], hitstun: 14, poiseMult: 1, index: -1, last: false, special: '', ...o };
  a.total = a.startup + a.active + a.recovery;
  a.boxes = new Int16Array(a.active * 4);
  for (let i = 0; i < a.active; i++) {
    const b = a.arc ? sectorBox(a.arc, (i + 1) / a.active, a.ground) : a.box;
    if (b) a.boxes.set(b, i * 4);
  }
  return Object.freeze(a);
}
/** Build an AttackDef from a plain object (src/game/systems/masks.js: the swap strike and the skills). */
export const makeAttack = (o) => attack(o);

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
  id: 'ferry_pole', name: 'Ferry Pole',
  reach: REACH,
  /** DESIGN_LOCK player.tuning.combo_window.chain_from_recovery_f (mirrored in TUNING.combat.chainFromRecoveryF, which wins for the pole) */
  chainFrom: Object.freeze([2, 3]), armourPoise: 0,
  aspects: Object.freeze(['of the Ford (vault twice)', 'of the Drowned (finisher pulls enemies 32 px)', 'of the Fare (kills drop +1 Joss)']),
  combo: Object.freeze([
    // hit 1: a short overhead chop down in front. LOCKED damage 10, 5 / 3 / 10
    attack({ kind: ATK.C1, id: 'c1', state: 'atk1', index: 0, startup: 5, active: 3, recovery: 10, damage: 10, knock: [85, 0],
      arc: { a0: -100, a1: 30, tip: TIP, inner: ARC_INNER, thick: 7 } }),
    // hit 2: the return, sweeping low to high. LOCKED damage 10, 6 / 3 / 12
    attack({ kind: ATK.C2, id: 'c2', state: 'atk2', index: 1, startup: 6, active: 3, recovery: 12, damage: 10, knock: [85, 40],
      arc: { a0: 42, a1: -78, tip: TIP, inner: ARC_INNER, thick: 7 } }),
    // hit 3, the finisher: a full overhead slam from behind the shoulder to the floor. LOCKED damage 18, 9 / 5 / 22
    // NOT LOCKED: knock 180 / 80, hitstun 24, poise x3 (gameplay-feel §8.2 "Finisher knockback")
    attack({ kind: ATK.C3, id: 'c3', state: 'atk3', index: 2, last: true, startup: 9, active: 5, recovery: 22, damage: 18,
      flags: HITF.FINISHER, hitstop: 'finisher', shake: 'finisher', knock: [250, 150], hitstun: 26, poiseMult: 3,
      arc: { a0: -155, a1: 52, tip: TIP, inner: ARC_INNER, thick: 10 } }),
  ]),
  // Air attack. Frames: DESIGN_LOCK player.animations air_attack ticks [4, 2, 2, 8] = 4 / 4 / 8
  // (also gameplay-feel §8.2 "startup 4 f, active 4 f"). NOT LOCKED: damage (= combo hit 1).
  air: attack({ kind: ATK.AIR, id: 'air', state: 'air_attack', startup: 4, active: 4, recovery: 8, damage: 10,
    flags: HITX.AIR, ground: false, arc: { a0: -70, a1: 88, tip: TIP, inner: ARC_INNER, thick: 8 } }),
  // The Vault (special). LOCKED: ember 1, damage 20 ("20 damage below on the plant"), 5 tiles up and forward
  // (TUNING.combat.vault). NOT LOCKED: frames (TUNING.combat.vault), the plant box, heavy tier, knock, poise x4.
  special: attack({ kind: ATK.VAULT, id: 'vault', state: 'vault', special: 'vault', startup: 6, active: 3, recovery: 0, damage: 20,
    flags: HITF.HEAVY | HITX.SPECIAL, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [180, 80], hitstun: 24, poiseMult: 4,
    box: [-10, -22, 46, 24] }),
  // R7 (lead): the special in the AIR: a flip kick. Short hang (startup), then the body is thrown up and forward
  // (TUNING.combat.airVault) and the kick below the launch point hits. NOT LOCKED.
  airSpecial: attack({ kind: ATK.VAULT, id: 'air_vault', state: 'doublejump', special: 'vault', air: true, ground: false, startup: 3, active: 4, recovery: 0, damage: 14,
    flags: HITF.HEAVY | HITX.SPECIAL | HITX.AIR, hitstop: 'finisher', shake: 'finisher', knock: [140, -120], hitstun: 22, poiseMult: 3,
    box: [-18, -10, 36, 34] }),
  specialEmber: 1,
  /** null: TUNING.combat.lungePx (the pole's steps live with the R4 tuning) */
  lungePx: null,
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

// ---- Twin Sickle-Moons (R5) ------------------------------------------------------------------------------------
// LOCKED (DESIGN_LOCK weapons.sickle_moons): reach 26, damage 6 x4 then 10, 3/2/6 x4 then 6/3/16, special ember 1,
// "both blades boomerang 112 px, 14 damage per pass". NOT LOCKED (SYSTEMS choices, no playtest verdict): the arcs,
// knock / hitstun / poise, the 4 px steps, the chain frame (a landed hit chains from recovery f2: the flurry runs at
// 6 ticks a hit), the air hit (3/3/6, 6), the dive (10 / 7) and the throw's timing (5 f wind-up, 16 f out, 16 f back).
const SK_TIP = 26 - HAND[0], SK_IN = 6;
const sk = (i, a0, a1, o = {}) => attack({ kind: [ATK.C1, ATK.C2, ATK.M3, ATK.M4, ATK.C3][i], id: `sk${i + 1}`, state: `sk${i + 1}`, index: i,
  startup: 3, active: 2, recovery: 6, damage: 6, knock: [40, 0], hitstun: 12,
  arc: { a0, a1, tip: SK_TIP, inner: SK_IN, thick: 5 }, ...o });
export const SICKLE_MOONS = Object.freeze({
  id: 'sickle_moons', name: 'Twin Sickle-Moons',
  reach: 26, chainFrom: Object.freeze([2, 2, 2, 2]), lungePx: Object.freeze([4, 4, 4, 4, 8]), armourPoise: 0,
  aspects: Object.freeze(['of the Waxing (+1 hit per string)', 'of the New Moon (crescents Mark)', "of the Tide (throw returns to the hero's position)"]),
  combo: Object.freeze([
    sk(0, -85, 35), sk(1, 50, -70), sk(2, -110, 25), sk(3, 65, -95),
    // hit 5: both blades cross from high behind to low in front
    sk(4, -140, 60, { last: true, startup: 6, active: 3, recovery: 16, damage: 10, flags: HITF.FINISHER, hitstop: 'finisher', shake: 'finisher',
      knock: [150, 70], hitstun: 22, poiseMult: 3, arc: { a0: -140, a1: 60, tip: SK_TIP, inner: SK_IN, thick: 8 } }),
  ]),
  air: attack({ kind: ATK.AIR, id: 'sk_air', state: 'sk_air', startup: 3, active: 3, recovery: 6, damage: 6, flags: HITX.AIR, ground: false,
    knock: [40, 0], hitstun: 12, arc: { a0: -75, a1: 95, tip: SK_TIP, inner: SK_IN, thick: 6 } }),
  // Crescent Throw: the body plays 5 f of wind-up and 10 f of follow-through; the blades are a projectile (`throw`)
  special: attack({ kind: ATK.SPECIAL, id: 'crescent', state: 'crescent', special: 'throw', startup: 5, active: 1, recovery: 9, damage: 0,
    flags: HITX.SPECIAL, ground: false, box: [0, 0, 1, 1] }),
  specialEmber: 1,
  /** LOCKED: rangePx 112, damage 14 per pass. NOT LOCKED: outF / hangF / backF, the box, the launch height */
  throw: Object.freeze({ rangePx: 112, damage: 14, outF: 16, hangF: 2, backF: 16, box: Object.freeze([-10, -7, 20, 14]), y: -16,
    flags: HITX.SPECIAL, knock: Object.freeze([50, 0]), hitstun: 14, poiseMult: 2, hitstop: 'light' }),
  plunge: Object.freeze({
    damage: 10, shockDamage: 7,
    flags: HITF.HEAVY | HITX.PLUNGE, shockFlags: HITF.HEAVY | HITX.PLUNGE | HITX.SHOCK,
    hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [100, 50], shockKnock: [120, 80], hitstun: 20, poiseMult: 3,
    box: Object.freeze([-8, -14, 16, 20]), shockH: 14,
  }),
});

// ---- Millstone (R5) ---------------------------------------------------------------------------------------------
// LOCKED (DESIGN_LOCK weapons.millstone): reach 40, armour_poise 40, damage 24 / 36, 12/5/22 and 16/6/30, special
// ember 1, "ground slam, 4-tile shockwave, 40 damage". NOT LOCKED: the arcs, both hits ride the HEAVY tier (8 f stop,
// 0.65 trauma: the stone is the game's heavy hit), knock / hitstun / poise, the steps, the chain frame (a landed hit 1
// chains from recovery f10), the air hit (8/5/12, 24), the dive (24 / 16: the same dive rate as the pole's would
// out-damage the ground string), the slam's frames (14/4/24) and its box (64 px each way = the 4 tiles, 16 px tall).
const ML_TIP = 40 - HAND[0], ML_IN = 12;
export const MILLSTONE = Object.freeze({
  id: 'millstone', name: 'Millstone',
  reach: 40, chainFrom: Object.freeze([10]), lungePx: Object.freeze([6, 10]), armourPoise: 40,
  aspects: Object.freeze(['of the Quern (slam adds 2 Weight)', 'of the Mill-Race (second hit launches)', 'of Patience (charged hits +50% after 0.5 s still)']),
  combo: Object.freeze([
    // hit 1: the stone comes over the shoulder and down
    attack({ kind: ATK.C1, id: 'ml1', state: 'ml1', index: 0, startup: 12, active: 5, recovery: 22, damage: 24,
      flags: HITF.HEAVY, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [160, 60], hitstun: 24, poiseMult: 3,
      arc: { a0: -150, a1: 45, tip: ML_TIP, inner: ML_IN, thick: 12 } }),
    // hit 2: the return swing from the floor, all the way up and over
    attack({ kind: ATK.C3, id: 'ml2', state: 'ml2', index: 1, last: true, startup: 16, active: 6, recovery: 30, damage: 36,
      flags: HITF.HEAVY | HITF.FINISHER, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [220, 120], hitstun: 30, poiseMult: 4,
      arc: { a0: 60, a1: -160, tip: ML_TIP, inner: ML_IN, thick: 13 } }),
  ]),
  air: attack({ kind: ATK.AIR, id: 'ml_air', state: 'ml_air', startup: 8, active: 5, recovery: 12, damage: 24, flags: HITX.AIR | HITF.HEAVY, ground: false,
    hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [140, 40], hitstun: 24, poiseMult: 3, arc: { a0: -90, a1: 100, tip: ML_TIP, inner: ML_IN, thick: 12 } }),
  special: attack({ kind: ATK.SPECIAL, id: 'grind', state: 'grind', special: 'slam', startup: 14, active: 4, recovery: 24, damage: 40,
    flags: HITF.HEAVY | HITX.SPECIAL | HITX.SHOCK, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [160, 140], hitstun: 30, poiseMult: 5,
    box: [-64, -14, 128, 16] }),
  specialEmber: 1,
  /** the slam's shockwave half-width (LOCKED "4-tile shockwave" = 64 px) */
  slam: Object.freeze({ radiusPx: 64 }),
  plunge: Object.freeze({
    damage: 24, shockDamage: 16,
    flags: HITF.HEAVY | HITX.PLUNGE, shockFlags: HITF.HEAVY | HITX.PLUNGE | HITX.SHOCK,
    hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [140, 70], shockKnock: [160, 110], hitstun: 26, poiseMult: 4,
    box: Object.freeze([-9, -14, 18, 20]), shockH: 14,
  }),
});

/** Every weapon by id (DESIGN_LOCK weapons; the cut-first Kite-Line is not built). */
export const WEAPONS = Object.freeze({ ferry_pole: FERRY_POLE, sickle_moons: SICKLE_MOONS, millstone: MILLSTONE });
export const WEAPON_IDS = Object.freeze(Object.keys(WEAPONS));
/** DESIGN_LOCK weapons[].unlock (the pole is the default). */
export const WEAPON_UNLOCK = Object.freeze({ ferry_pole: null, sickle_moons: Object.freeze({ beads: 1, merit: 100 }), millstone: Object.freeze({ beads: 1, merit: 150 }) });

/**
 * The def table the attack machine and the FX index by ATK kind. @param {any} w weapon
 * @returns {(AttackDef | null)[]} length ATK_KINDS
 */
export function defsOf(w) {
  const out = /** @type {any[]} */ (new Array(ATK_KINDS).fill(null));
  for (const d of w.combo) out[d.kind] = d;
  out[ATK.AIR] = w.air; out[ATK.SPECIAL] = w.special;
  const x = extrasOf(w); out[ATK.LAUNCH] = x.launch; out[ATK.AIR2] = x.air2; out[ATK.AIR3] = x.air3;
  return out;
}

// ---- R8 (lead): the launcher and the air string, for every weapon. NOT LOCKED (docs/reviews/round-8/JUGGLE.md) ----
//   launch  up + attack on the ground: a rising swing that LAUNCHES (HITX.LAUNCH). The pole has its own low-to-high
//           arc; the other weapons reuse one of their string hits.
//   air string  air (the weapon's own) -> air2 (the same swing reversed) -> air3, the SPIKE: slower, harder, drives an
//           airborne target into the floor (HITX.SPIKE | FINISHER).
const LAUNCH_SRC = { ferry_pole: 1, sickle_moons: 1, millstone: 0 };
const EXTRAS = new Map();
/** @param {any} w weapon @returns {{ launch: any, air2: any, air3: any, airString: any[], all: any[] }} */
export function extrasOf(w) {
  let x = EXTRAS.get(w.id);
  if (x) return x;
  const src = w.combo[LAUNCH_SRC[w.id] ?? 0], A = w.air;
  const plain = (d) => { const o = { ...d }; delete o.total; delete o.boxes; return o; };
  const launch = attack({ ...plain(src), kind: ATK.LAUNCH, id: `${w.id === 'ferry_pole' ? '' : src.id + '_'}launch`, index: -1, last: false,
    startup: Math.max(4, src.startup - 1), active: Math.max(4, src.active), recovery: src.recovery + 2, damage: Math.round(src.damage * 1.2),
    flags: (src.flags | HITX.LAUNCH | HITF.HEAVY) & ~HITF.FINISHER, hitstop: 'finisher', shake: 'finisher', knock: [30, 0], hitstun: 30, poiseMult: 3, launcher: true,
    ...(w.id === 'ferry_pole' ? { arc: { a0: 70, a1: -112, tip: src.arc.tip, inner: src.arc.inner, thick: 9 } } : {}) });
  const rev = A.arc ? { arc: { ...A.arc, a0: A.arc.a1, a1: A.arc.a0 } } : {};
  const air2 = attack({ ...plain(A), ...rev, kind: ATK.AIR2, id: `${A.id}2`, airAtk: true });
  const air3 = attack({ ...plain(A), kind: ATK.AIR3, id: `${A.id}3`, airAtk: true, startup: A.startup + 3, active: A.active + 1, recovery: A.recovery + 6,
    damage: Math.round(A.damage * 1.6), flags: A.flags | HITX.SPIKE | HITF.FINISHER, hitstop: 'heavyOrPlunge', shake: 'heavy', knock: [40, 0], hitstun: 26, poiseMult: 3, spike: true,
    ...(A.arc ? { arc: { ...A.arc, a0: Math.min(A.arc.a0, -110), a1: Math.max(A.arc.a1, 95), thick: (A.arc.thick ?? 8) + 2 } } : {}) });
  x = Object.freeze({ launch, air2, air3, airString: Object.freeze([A, air2, air3]), all: Object.freeze([launch, air2, air3]) });
  EXTRAS.set(w.id, x);
  return x;
}

/**
 * JSON path under weapons[id=<weapon id>] -> getter. tools/checks/combat.mjs walks this for EVERY weapon in WEAPONS.
 * @type {Record<string, (w: any) => any>}
 */
export const WEAPON_SOURCE = Object.freeze({
  'reach_px': (w) => w.reach,
  'combo.damage': (w) => w.combo.map((a) => a.damage),
  'combo.startup_f': (w) => w.combo.map((a) => a.startup),
  'combo.active_f': (w) => w.combo.map((a) => a.active),
  'combo.recovery_f': (w) => w.combo.map((a) => a.recovery),
  'special.ember': (w) => w.specialEmber,
  'armour_poise': (w) => w.armourPoise || undefined,
  'unlock': (w) => WEAPON_UNLOCK[w.id] ?? undefined,
  'aspects': (w) => w.aspects,
  'name': (w) => w.name,
});
