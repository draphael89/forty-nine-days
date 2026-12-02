// Player health rules: fading (recoverable) health and the heart-light. Pure functions on the
// player body's fields, DOM-free, allocation-free. Owner: COMBAT (R4).
//
// Fading health (DESIGN_LOCK player.tuning.fading_health, "Dead Cells-style recovery bar"):
//   convert_pct 80        80% of each hit's damage becomes `fading`, a segment the HUD draws above hp
//   drain_delay_f 30      it holds for 30 f after the last hit taken ...
//   drain_hp_per_s 10     ... then drains at 10 HP/s
//   restore_pct_of_damage_dealt 15   dealing damage moves 15% of the damage dealt from fading into hp
// The HUD's lagging segment is hp + fading.
//
// Heart-light (DESIGN_LOCK palettes.hero.heart_light; WORLD_BIBLE pillar 2, LOCK 4.6): a real point
// light whose radius is the hero's health: radius_full_hp 72 px at 100%, radius_10pct_hp 32 px at
// 10%, linear in between, held at 32 px below 10% (the hero is never blind). Stillness dims its
// intensity toward stillness.heartLightMult (0.3). R5: body.heartMul (the systems: Long Wick, Wen's Wick-End, the
// Darkness vow) scales the radius.

/** DESIGN_LOCK palettes.hero.heart_light (checked by tools/checks/combat.mjs). */
export const HEART_LIGHT = Object.freeze({ color: 0x2fd3e0, radiusFull: 72, radius10: 32, intensity: 0.6, z: 18 });

/** @param {number} hp @param {number} maxHp @returns {number} px */
export function heartRadius(hp, maxHp) {
  const f = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  if (f <= 0.1) return HEART_LIGHT.radius10;
  return HEART_LIGHT.radius10 + (HEART_LIGHT.radiusFull - HEART_LIGHT.radius10) * (f - 0.1) / 0.9;
}

/**
 * Fill a light record for renderer.addLight. @param {any} p player body @param {any} out reused { x, y, z, radius, color, intensity, flicker }
 * @param {number} cx light centre x (world px) @param {number} cy @param {number} [stillMult] TUNING.stillness.heartLightMult
 */
export function heartLight(p, out, cx, cy, stillMult = 0.3) {
  const s = p.stillness > 0 ? p.stillness : 0;
  out.x = cx; out.y = cy; out.z = HEART_LIGHT.z; out.color = HEART_LIGHT.color; out.flicker = 0;
  out.radius = (p.dead ? HEART_LIGHT.radius10 * Math.max(0, 1 - (p.deadTicks ?? 0) / 40) : heartRadius(p.hp, p.maxHp)) * (p.heartMul ?? 1);
  out.intensity = HEART_LIGHT.intensity * (1 - s * (1 - stillMult));
  return out;
}

/** Take damage: hp down, part of it into fading. @param {any} p @param {number} dmg @param {any} F TUNING.fadingHealth */
export function takeDamage(p, dmg, F) {
  const d = Math.min(p.hp, Math.max(0, dmg));
  p.hp -= d;
  p.fading = Math.min(p.maxHp - p.hp, (p.fading ?? 0) + d * F.convertPct / 100);
  p.fadeDelay = F.drainDelayF;
  return d;
}

/** One sim tick of the fading segment. @param {any} p @param {any} F */
export function tickFading(p, F) {
  if (!(p.fading > 0)) return;
  if (p.fadeDelay > 0) p.fadeDelay--;
  else p.fading = Math.max(0, p.fading - F.drainHpPerS / 60);
}

/** Dealing damage wins health back from the fading segment. @returns {number} hp restored */
export function restoreOnDealt(p, dealt, F) {
  if (!(p.fading > 0) || p.hp <= 0) return 0;
  const r = Math.min(p.fading, dealt * F.restorePctOfDamageDealt / 100, p.maxHp - p.hp);
  p.hp += r; p.fading -= r;
  return r;
}
