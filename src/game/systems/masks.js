// Masks (past lives) and their skills, Skul's swap and the swap strike (DESIGN_LOCK masks, skills, mask_rules,
// player.tuning.mask_swap_cooldown / swap_strike, player.animations mask_skill / swap_strike; WORLD_BIBLE §9.2).
// DOM-free data + behaviour hooks the systems runtime calls. Owner: SYSTEMS (R5).
//
// INPUT: skill1 (Q / LB) casts the WORN mask's skill; skill2 (R / RB) swaps to the other carried mask and performs
// the swap strike. Each mask's skill keeps its own cooldown (a swap does not reset or share it). The swap has its
// own 300 f cooldown (mask_swap_cooldown). Carried: 2 (mask_rules.carried).
//
// FRAME DATA. The lock gives the clips (mask_skill 4,3,3,3,3,16 = 32 ticks; swap_strike 2,2,3,3,4,6 = 20 ticks), the
// cooldowns, damages and distances. NOT LOCKED (SYSTEMS choices, no playtest verdict), all here:
//   swap strike   startup 4 (clip keys 1-2), active 6 (keys 3-4), recovery 10 (keys 5-6) = the clip's 20 ticks;
//                 a sweep on both sides of the body (x -40..40 = about the pole's reach, 32 tall); 12 f i-frames from its first tick (locked)
//   gore          startup 8, charge 18 (locked: 96 px over 18 f with super armour), recovery 8; box in front of the body
//   wayside_lamp  startup 10, active 1 (the lamp is set down), recovery 21 (the clip's 32 ticks)
//   mimic         the same 10 / 1 / 21; the clone stands where it was cast, facing the cast way, for MIMIC_LIFE_F
//   stoop         startup 6 (crouch), leap to 3 tiles (locked) under the rise gravity, a 6-tick hang, then a dive
//                 at STOOP_DIVE px/s down and STOOP_DIVE_X forward until the floor; recovery 12
//   closed_lotus  startup 4, active 120 (locked: invulnerable and rooted), recovery 8; heals 4 on opening; the
//                 opening pushes everything within LOTUS_PUSH_R px 32 px (locked) away
//   gaff          startup 6, active 4 (the hook flies 128 px: locked), recovery 10; a hit target that is light is
//                 yanked to the hero; a heavy one (Weight class H, elite, boss, or poise >= 100) pulls the hero to it

import { MASKS, MASK, SKILL, SKILLS, MASK_RULES } from './data.js';
import { ATK, HITX, makeAttack } from '../combat/weapons.js';
import { HITF } from '../../engine/phys/hitbox.js';

const num = (text, re, what) => { const m = re.exec(text); if (!m) throw new Error(`masks: cannot read ${what} from "${text}"`); return Number(m[1]); };

/** numbers the lock gives only in prose (parsed, checked by systems.mjs) */
export const SKILL_PROSE = Object.freeze({
  goreDistPx: num(SKILL.gore.effect, /charge (\d+) px/, 'gore distance'), goreF: num(SKILL.gore.effect, /over (\d+) f/, 'gore time'),
  lampRadius: num(SKILL.wayside_lamp.effect, /radius (\d+) px/, 'lamp radius'), lampF: num(SKILL.wayside_lamp.effect, /for (\d+) f/, 'lamp life'),
  mimicHits: num(SKILL.mimic.effect, /next (\d+) attacks/, 'mimic count'), mimicPct: num(SKILL.mimic.effect, /(\d+)% damage/, 'mimic share'),
  stoopTiles: num(SKILL.stoop.effect, /leap (\d+) tiles/, 'stoop height'), stoopWeight: num(SKILL.stoop.effect, /adds (\d+) Weight/, 'stoop weight'),
  lotusF: num(SKILL.closed_lotus.effect, /(\d+) f invulnerable/, 'lotus time'), lotusHeal: num(SKILL.closed_lotus.effect, /heals (\d+)/, 'lotus heal'),
  lotusPushPx: num(SKILL.closed_lotus.effect, /pushes enemies (\d+) px/, 'lotus push'),
  gaffPx: num(SKILL.gaff.effect, /to (\d+) px/, 'gaff reach'),
  swapCooldownF: num(MASK_RULES.swap, /(\d+) f cooldown/, 'swap cooldown'),
});
export const CARRIED = MASK_RULES.carried;
export const MIMIC_LIFE_F = 600;
export const STOOP_DIVE = 480, STOOP_DIVE_X = 200;
export const LOTUS_PUSH_R = 48;

/**
 * The swap strike. Damage, i-frames and hitstop are the lock's (player.tuning.swap_strike).
 * @param {{ damage: number, iframesF: number, hitstopF: number }} SW TUNING.swapStrike
 */
export function swapStrikeDef(SW) {
  return makeAttack({ kind: ATK.SWAP, id: 'swap_strike', state: 'swap_strike', startup: 4, active: 6, recovery: 10, damage: SW.damage, ground: false,
    flags: HITX.SWAP, hitstop: SW.hitstopF, shake: 'finisher', knock: [150, 60], hitstun: 20, poiseMult: 3, box: [-40, -30, 80, 32] });
}

/** skill id -> AttackDef (the cast as the attack machine sees it; the runtime submits the hitboxes) */
export const SKILL_DEFS = Object.freeze({
  gore: makeAttack({ kind: ATK.SKILL, id: 'gore', state: 'skill_cast', startup: 8, active: SKILL_PROSE.goreF, recovery: 8, damage: SKILL.gore.damage,
    flags: HITX.SKILL | HITF.HEAVY, hitstop: 'heavyOrPlunge', knock: [220, 80], hitstun: 26, poiseMult: 4, box: [-2, -26, 18, 26] }),
  wayside_lamp: makeAttack({ kind: ATK.SKILL, id: 'wayside_lamp', state: 'skill_cast', startup: 10, active: 1, recovery: 21, damage: 0, flags: HITX.SKILL, box: null }),
  mimic: makeAttack({ kind: ATK.SKILL, id: 'mimic', state: 'skill_cast', startup: 10, active: 1, recovery: 21, damage: 0, flags: HITX.SKILL, box: null }),
  // active is open-ended (atkHold): the runtime ends the dive on the floor
  stoop: makeAttack({ kind: ATK.SKILL, id: 'stoop', state: 'skill_cast', startup: 6, active: 2, recovery: 12, damage: SKILL.stoop.damage,
    flags: HITX.SKILL | HITF.HEAVY | HITX.PLUNGE, hitstop: 'heavyOrPlunge', knock: [140, 40], hitstun: 26, poiseMult: 4, box: [-10, -16, 22, 20] }),
  closed_lotus: makeAttack({ kind: ATK.SKILL, id: 'closed_lotus', state: 'skill_cast', startup: 4, active: SKILL_PROSE.lotusF, recovery: 8, damage: 0, flags: HITX.SKILL, box: null }),
  gaff: makeAttack({ kind: ATK.SKILL, id: 'gaff', state: 'skill_cast', startup: 6, active: 4, recovery: 10, damage: SKILL.gaff.damage,
    flags: HITX.SKILL, hitstop: 'light', knock: [0, 0], hitstun: 18, poiseMult: 1, box: null }),
});

/** mask id -> skill row; skill id -> cooldown */
export const skillOf = (maskId) => (maskId && MASK[maskId] ? SKILL[MASK[maskId].skill] : null);
export const cooldownOf = (skillId) => SKILL[skillId]?.cooldown_f ?? 0;
export const MASK_IDS = Object.freeze(MASKS.map((m) => m.id));
export const SKILL_IDS = Object.freeze(SKILLS.map((s) => s.id));

/**
 * Masks the soul may be offered (DESIGN_LOCK masks[].unlock): 'default' always; 'Link 3' needs M.monkeyMask; the
 * others need a flag in `unlocked` (meta flags the run director keeps: hawk, lotus, fisher).
 * @param {any} M mods record @param {Record<string, boolean>} [unlocked]
 */
export function maskPool(M, unlocked = {}) {
  return MASKS.filter((m) => m.unlock === 'default' || (m.id === 'monkey' ? M.monkeyMask > 0 : !!unlocked[m.id])).map((m) => m.id);
}

/** a card for a mask (Mask Hall, the hub) */
export function maskCard(id) {
  const m = MASK[id], s = SKILL[m.skill];
  return { id, name: m.name, skill: s.id, text: `${s.id.replace(/_/g, ' ')}: ${s.effect} (cooldown ${(s.cooldown_f / 60).toFixed(0)} s)` };
}

/**
 * Put a mask on the body: the first empty slot, else replace the worn one (Mask Hall: "a second mask").
 * @param {any} p body @param {string} id @returns {number} slot
 */
export function wearMask(p, id) {
  if (!MASK[id]) throw new Error(`masks: unknown mask '${id}'`);
  if (!p.masks) p.masks = [null, null];
  let slot = p.masks.indexOf(id);
  if (slot < 0) slot = p.masks.indexOf(null);
  if (slot < 0) slot = p.maskActive | 0;
  p.masks[slot] = id;
  if (p.masks[p.maskActive | 0] == null) p.maskActive = slot;
  return slot;
}
