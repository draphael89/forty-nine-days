// Hit reactions shared by anything that can be struck: poise / stagger, knockback curves and the
// hit flash. Pure functions on plain fields, DOM-free, allocation-free. Owner: COMBAT (R4).
//
// None of these numbers is in DESIGN_LOCK except the flash lengths; the source is
// docs/research/gameplay-feel.md §3.2 and §8.2 ("Enemy poise", "Hit 1/2 knockback", "Finisher
// knockback"). No playtest verdict yet.
//
// Poise (per target):
//   poise = 0            fodder: every hit staggers (hitstun) and knocks back
//   poise > 0            armour: poise damage adds up in `poiseTaken` and decays at REACT.poiseDecayPerS;
//                        a hit that takes it to the threshold BREAKS it: the target is stunned for
//                        breakStun ticks (REACT.breakStunF for poise >= 100, else the hit's hitstun x 2)
//                        and poiseTaken resets. Until then hits land but do not interrupt.
//   poise damage of a hit = damage x the attack's poiseMult (finisher x3, heavy / plunge / special x4)
//
// Knockback: an impulse `kx` px/s away from the blow that friction takes to zero over knockF ticks
// (linear, so it travels kx * knockF / 120 px: 60 px/s -> 5 px, 180 px/s -> 15 px), plus a lift.
// A target's `knockMult` scales it (0 = planted).
//
// Flash (DESIGN_LOCK player.tuning.hit_flash): 2 f full white, then a 6 f tint fade, counted in
// LOOP ticks from `hitTick` (the flash keeps running through hitstop, so white is 2 rendered ticks).

/** Reaction numbers (NOT LOCKED; see the header). */
export const REACT = Object.freeze({
  poiseDecayPerS: 20, breakStunF: 84, knockF: 10,
  /** tint steps after the white frames (two ticks each) */
  tint: Object.freeze([0.5, 0.3, 0.15]),
});

export const POISE = Object.freeze({ ARMOUR: 0, STAGGER: 1, BREAK: 2 });

/**
 * Add poise damage. @param {any} t target ({ poise, poiseTaken })
 * @param {number} amount poise damage @returns {number} POISE.ARMOUR | STAGGER | BREAK
 */
export function applyPoise(t, amount) {
  const P = t.poise ?? 0;
  if (P <= 0) return POISE.STAGGER;
  t.poiseTaken = (t.poiseTaken ?? 0) + amount;
  if (t.poiseTaken >= P) { t.poiseTaken = 0; return POISE.BREAK; }
  return POISE.ARMOUR;
}

/** One sim tick of poise decay. @param {any} t */
export function decayPoise(t) {
  if (t.poiseTaken > 0) t.poiseTaken = Math.max(0, t.poiseTaken - REACT.poiseDecayPerS / 60);
}

/**
 * Start a knockback. @param {any} t ({ vx, vy, knockDecel, knockMult? })
 * @param {number} kx signed px/s @param {number} ky px/s up
 */
export function startKnock(t, kx, ky) {
  const m = t.knockMult ?? 1;
  t.vx = kx * m; if (ky * m > 0) t.vy = -ky * m;
  t.knockDecel = Math.abs(kx * m) / REACT.knockF;   // px/s lost per tick
}

/** One sim tick of knockback friction on vx. @param {any} t */
export function stepKnock(t) {
  if (t.knockDecel > 0) {
    if (Math.abs(t.vx) <= t.knockDecel) { t.vx = 0; t.knockDecel = 0; }
    else t.vx -= Math.sign(t.vx) * t.knockDecel;
  }
}

/**
 * Flash amount for renderer.sprite(..., flash = 0xffffff, flashAmt): 1 for the 2 white frames, then
 * the stepped tint, then 0. @param {number} hitTick loop tick of the hit @param {number} tick loop tick now
 * @param {number} [whiteF] @param {number} [tintF]
 */
export function flashAmt(hitTick, tick, whiteF = 2, tintF = 6) {
  const d = tick - hitTick;
  if (d < 0 || d >= whiteF + tintF) return 0;
  if (d < whiteF) return 1;
  return REACT.tint[Math.min(REACT.tint.length - 1, ((d - whiteF) * REACT.tint.length / tintF) | 0)];
}
