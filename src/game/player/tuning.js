// Player tuning: every number in docs/design/DESIGN_LOCK.json player.tuning, in camelCase.
// The JSON wins on numbers (D7). tools/checks/phys.mjs walks the JSON and fails if any number,
// boolean or array there is missing from TUNING_SOURCE or differs from TUNING.
// DOM-free. Owner: PHYS (R3), COMBAT (R4: the `combat` block at the end; weapon frame data lives in
// src/game/combat/weapons.js and is checked against the JSON by tools/checks/combat.mjs).
//
// Units: px, px/s, px/s^2, ticks (f = 60 Hz frames). Values marked DERIVED in the JSON are
// results of the others; the phys check re-derives them from a 60 Hz simulation of the controller.

export const TUNING = Object.freeze({
  maxHp: 100,
  runSpeed: 140, groundAccel: 1400, groundDecel: 2100, airControl: 0.65,
  jumpV0: 390, gravityRise: 1070, gravityFall: 1700,
  fullJumpHeight: 68,          // DERIVED: apex f23, lands f43 (R7 apex hang)
  jumpCut: 0.4,
  flatJumpDistance: 100,       // DERIVED (R7 apex hang)
  doubleJumpV0: 320,
  maxFall: 420, fastFall: 560,
  coyote: 6, buffer: 6,
  cornerCorrection: 6,
  autoMantle: 6,
  wallSlideSpeed: 70, wallStick: 6,
  wallJumpVx: 240, wallJumpVy: 360, wallJumpLock: 9,
  dashDistance: 72, dashDuration: 10, dashIframes: Object.freeze([1, 8]), dashCooldown: 24, dashExitKeep: 0.4,
  airDashes: 1, dashThroughEnemies: true,
  dropThrough: 12,
  plunge: Object.freeze({ hoverF: 6, speed: 600, shockwaveRadiusTiles: 1.5, bonusIfFallOverTiles: 6, bonusMult: 1.5, landingRecoveryF: 14, bounceOnHitPx: 40 }),
  airStallOnHit: true,
  hurtIframes: 54, hurtBlinkEvery: 4,
  hurtInputLock: 14,
  hurtKnockback: Object.freeze([140, 120]),
  fadingHealth: Object.freeze({ convertPct: 80, drainDelayF: 30, drainHpPerS: 10, restorePctOfDamageDealt: 15 }),
  bardoBreath: Object.freeze({ perRun: 1, slowmoF: 150, timeScale: 0.25, reviveHpPct: 30 }),
  stillness: Object.freeze({ holdDownF: 30, maxSpeed: 10, revealRadius: Object.freeze([0, 96]), revealGrowF: 60, ireDrainPerS: 40, drowsinessDrainPerS: 40, heartLightMult: 0.3 }),
  letGo: Object.freeze({ jossPerS: 10 }),
  ember: Object.freeze({ max: 3, regenF: 240 }),
  maskSwapCooldown: 300,
  swapStrike: Object.freeze({ damage: 25, iframesF: 12, hitstopF: 6 }),
  crit: Object.freeze({ baseChance: 0.05, mult: 2 }),
  hitstop: Object.freeze({ light: 3, finisher: 7, heavyOrPlunge: 8, critParryEliteKill: 10, playerHurt: 8, bossPhaseBreak: 20 }),
  shake: Object.freeze({ maxOffset: 8, decayPerS: 1.6, light: 0.18, finisher: 0.6, heavy: 0.65, playerHurt: 0.7, bossSlam: 0.9 }),
  hitFlash: Object.freeze({ enemyWhiteF: 2, enemyTintFadeF: 6, playerRedRimF: 4 }),
  combo: Object.freeze({ allowUntilRecoveryF: 12, resetIdleF: 20 }),
  camera: Object.freeze({ lookahead: 48, flipAfter: 24, lerpX: 0.12, deadzone: 16, groundOffset: -40, vBand: Object.freeze([-48, 64]), lerpY: 0.08, lerpYLanding: 0.15, lookHoldF: 30, lookShift: 64, bossFollow: 32 }),

  // ---- not in DESIGN_LOCK (PHYS choices, no verdict; listed so nobody mistakes them for locked numbers)
  // (dash speed is derived in the controller: dashDistance / dashDuration ticks)
  /** wall jump / wall slide sensor reach (Celeste WallJumpCheckDist 3 px) */
  wallSense: 3,
  /** |vy| below this reads as 'apex' (animation-motion.md jump_apex: abs(vy) < 60) */
  apexBand: 60,
  /** a landing after falling at least this far (px, from the highest point of the airtime) is heavy
   *  (land_heavy clip); 6 tiles, the same height as plunge.bonus_if_fall_over_tiles */
  landHeavyFall: 96,

  // ---- COMBAT (R4). Player-wide combat rules. Numbers that DESIGN_LOCK gives only as text, or not
  // at all, are collected here so nobody mistakes them for locked numbers. No playtest verdict yet.
  combat: Object.freeze({
    /** DESIGN_LOCK player.tuning.cancels (text): "dash cancels any recovery frame and startup frames 1-2" */
    dashCancelStartupF: 2,
    /** R5 (SYSTEMS; round-4 combat-feel F5 "the finisher eats dash presses", the critic's own fix): the finisher's
     *  startup may be dash-cancelled on frames 1-4 (its startup is 9-16 f, so a dash pressed on f3-4 used to wait for
     *  recovery). NOT LOCKED: the lock's text says 1-2 for every hit; request to the lead in docs/contract-requests.md. */
    dashCancelFinisherStartupF: 4,
    /** DESIGN_LOCK cancels (text): "jump cancels recovery on non-finisher hits". The text gives no
     *  frame; the R4 brief says "late recovery". COMBAT choice: the jump cancel opens once this
     *  fraction of the recovery has played (hit 1: recovery f6 of 10, hit 2: f7 of 12). */
    jumpCancelFrom: 0.5,
    /** forward step on the first active frame of combo hits 1 / 2 / 3, px (COMBAT choice; the
     *  impulse is sqrt(2 * groundDecel * px), so ground friction stops it after about that far).
     *  R4-fix (fresh observer M7): 4 / 4 / 8 -> 8 / 8 / 12. The Needle-Neck stands off at 50-56 px and its
     *  neck shoots 64; reach is LOCKED at 44 (+8 for its hurtbox = 52), so a first swing from its own
     *  stand-off whiffed. With the step the first swing covers 60 px and the string follows the 9 px knockback. */
    lungePx: Object.freeze([8, 8, 12]),
    /** DESIGN_LOCK player.tuning.anti_stunlock (text): "3 hits within 60 f force an eject plus i-frames".
     *  ejectMult scales the hurt knockback of the ejecting hit (COMBAT choice). */
    antiStunlock: Object.freeze({ hits: 3, withinF: 60, ejectMult: 1.6 }),
    /** DESIGN_LOCK weapons.ferry_pole.special (text): "vault 5 tiles up and forward" = 80 px each.
     *  startupF/activeF: DESIGN_LOCK player.animations weapon_special frames [6, 8] (COMBAT choice: plant on f6). */
    vault: Object.freeze({ heightPx: 80, forwardPx: 80, startupF: 6, activeF: 3 }),
    /** DESIGN_LOCK player.animations death ticks [4,4,6,6,8,8,10,12,30]: the body plays its eight keys (58 f:
     *  recoil, knees down at 20, the fold, the pole falling), then the last key's 30 f are the dissolve.
     *  R4-fix (motion #1, CHARACTERS' request): deathKneelF 20 -> 58. It is the tick the combat FX take the body
     *  over (the corpse snapshot + the motes); at 20 the snapshot was the upright kneel and the fold never showed. */
    deathKneelF: 58, deathF: 88,
    /** hurtbox inside the 12 x 28 body (DESIGN_LOCK player.hurtbox_px 8 x 24): offset x, y */
    hurtbox: Object.freeze([2, 3, 8, 24]),

    // ---- R4-fix (round-4 critics). None of these is in DESIGN_LOCK; the lock request is in docs/contract-requests.md.
    /** combat-feel F1: a kept (buffered) press starts the next hit ON this recovery frame of hits 1 / 2 when
     *  the hit LANDED (dealt damage): hit 1 plays recovery f1-3 and its f4 is hit 2's startup f1; hit 2 plays
     *  f1-4. A whiff or a blocked hit plays the whole recovery (10 / 12). The finisher never chains.
     *  Measured in Lantern Street, mashing every 5 ticks: contacts k6 / k27 / k56 -> k6 / k20 / k41. */
    chainFromRecoveryF: Object.freeze([2, 3]),
    /** combat-feel F6: camera push in px on a hit that dealt damage, along the blow (camera.kick decays at 14/s).
     *  One kick per tick (the largest). hurt: away from the blow that hit the hero. */
    kick: Object.freeze({ light: 3, finisher: 7, plunge: 4, hurt: 3 }),
    /** combat-feel F15: the blow that takes the hero to 0 HP. Longer stop, harder shake, and the corpse keeps
     *  only this share of the hurt knockback (it slid 23 px). Source: gameplay-feel / digest "player death: hitstop 12+". */
    lethal: Object.freeze({ hitstopF: 20, trauma: 0.9, knockKeep: 0.35 }),
    /** combat-feel F9: no new plunge for this many ticks after a pogo bounce (the bounce's rise is 16 ticks).
     *  Measured before: dive hits 15 ticks apart (18 dmg each, 8 of them frozen) = about 2x the ground string. */
    replungeLockF: 20,
    /** combat-feel F8: a blocked swing (0 damage, hit.blocked) knocks a grounded attacker back this far, px */
    blockRecoilPx: 3,
    /** combat-feel F5: a dash pressed while an attack forbids it (noDash) is HELD, not aged, and fires on the
     *  first frame the dash is allowed again; from then it lives this many more ticks (cooldown, no air dash left) */
    dashHoldF: 6,

    // ---- R10 (KILL: round-9 oracle change 1; docs/reviews/round-10/KILL.md). None of this is in DESIGN_LOCK.
    /** A KILLING blow has its own stop: the hit's tier + bonusF, never over capF (a light kill 6, a finisher kill 10; an
     *  elite kill stays at hitstop.critParryEliteKill). A death no swing dealt (a blast, a chime, a Burn tick) asks for bonusF.
     *  GROUP: deaths within groupWindowF SIM ticks of the first are one event: one stop of groupBaseF + groupPerF per extra
     *  death with groupTrauma. All the kill frames one group is given, over all its ticks, never pass groupCapF.
     *  noStepAfter: the swing after the hero's own swing killed skips its forward step (held direction included). A plunge's,
     *  a proc's and the Mask clone's kills do not count; a dash or a string left to drop (combo.resetIdleF) forgets it. */
    kill: Object.freeze({ bonusF: 3, capF: 10, groupWindowF: 6, groupBaseF: 8, groupPerF: 2, groupCapF: 14, groupTrauma: 0.7, noStepAfter: true }),

    // ---- R7 (lead, the user's "raise the bar" feel pass). None of this is in DESIGN_LOCK. Measured before / after
    // with out/r7/feel-measure.mjs; the targets and results are in docs/reviews/round-7/FEEL.md.
    fluid: Object.freeze({
      /** a press during an attack's STARTUP is kept too (it used to be dropped until the first active frame) */
      bufferStartup: true,
      /** holding attack (mouse held down) re-queues the next swing once the button has been down this long */
      holdRepeatF: 9,
      /** a WHIFFED hit 1 / 2 with a kept press chains from this recovery frame (a landed one: chainFromRecoveryF) */
      whiffChainF: Object.freeze([7, 8]),
      /** the finisher loops back into hit 1 with a kept press: from this recovery frame when it landed / whiffed */
      finisherLoopHitF: 9, finisherLoopWhiffF: 15,
      /** a finisher that LANDED may be jump-cancelled from this recovery frame (a whiffed one never) */
      finisherJumpF: 5,
      /** holding toward the facing on the first active frame multiplies the step (chase a knocked-back target) */
      lungeForward: 2,
      /** air attack: swings per airtime (a jump, double jump, wall jump, vault or pogo gives them back), chain frames */
      airSwings: 3, airChainHitF: 2, airChainWhiffF: 5,
      /** each air hit that lands lifts the body: vy = -airHitHop (px/s) */
      airHitHop: 150,
      /** R8: up + attack launches; holding up / jump when it lands follows the target at this speed (px/s);
       *  the air string is air -> air2 -> the spike (weapons.js extrasOf) */
      launcher: true, launchFollowV: 300, airString: true,
    }),
    /** R7: the pole special in the AIR (right click while airborne): 1 Ember, once per airtime (a hit with its kick
     *  gives it back), a short hang, then a flip up and forward; the kick below the feet hits. */
    airVault: Object.freeze({ heightPx: 58, forwardPx: 64, perAirtime: 1, hangKeepVx: 0.8 }),
  }),

  // ---- R7 (lead) jump feel, not in DESIGN_LOCK
  jumpFeel: Object.freeze({
    /** apex hang (Celeste): while jump is held and |vy| is under hangV, gravity is multiplied by hangMult */
    hangV: 45, hangMult: 0.5,
    /** dash-jump: a jump pressed during a GROUND dash (from its 2nd frame) ends the dash and keeps this share of its speed */
    dashJumpKeep: 0.9, dashJumpFromF: 2,
    /** in the air, speed above run speed in the held direction bleeds off at this rate (px/s^2) instead of ground decel */
    airOverDecel: 150,
  }),
});

/** The R6 rule set (no fluid strings, no air vault, no jump-feel extras) with today's numbers. The frame-data checks
 *  measure the LOCKED startup / active / recovery on it; play uses TUNING. */
export const CLASSIC_TUNING = Object.freeze({ ...TUNING, jumpFeel: undefined, combat: Object.freeze({ ...TUNING.combat, fluid: undefined, airVault: undefined }) });

/**
 * JSON path (under player.tuning) -> TUNING path. The phys check fails if a JSON number, boolean
 * or array has no entry here, or if the values differ.
 */
export const TUNING_SOURCE = Object.freeze({
  'max_hp.value': 'maxHp',
  'run_speed.value': 'runSpeed', 'ground_accel.value': 'groundAccel', 'ground_decel.value': 'groundDecel',
  'air_control_mult.value': 'airControl', 'jump_v0.value': 'jumpV0', 'gravity_rise.value': 'gravityRise',
  'gravity_fall.value': 'gravityFall', 'full_jump_height.value': 'fullJumpHeight', 'jump_cut_mult.value': 'jumpCut',
  'flat_jump_distance.value': 'flatJumpDistance', 'double_jump_v0.value': 'doubleJumpV0',
  'max_fall_speed.value': 'maxFall', 'fast_fall_speed.value': 'fastFall', 'coyote_time.value': 'coyote',
  'jump_buffer.value': 'buffer', 'corner_correction.value': 'cornerCorrection', 'auto_mantle.value': 'autoMantle',
  'wall_slide_speed.value': 'wallSlideSpeed', 'wall_stick.value': 'wallStick',
  'wall_jump.value.0': 'wallJumpVx', 'wall_jump.value.1': 'wallJumpVy', 'wall_jump.lock_f': 'wallJumpLock',
  'dash_distance.value': 'dashDistance', 'dash_duration.value': 'dashDuration',
  'dash_iframes.value.0': 'dashIframes.0', 'dash_iframes.value.1': 'dashIframes.1',
  'dash_cooldown.value': 'dashCooldown', 'dash_exit_speed_keep.value': 'dashExitKeep', 'air_dashes.value': 'airDashes',
  'dash_through_enemies.value': 'dashThroughEnemies', 'drop_through.value': 'dropThrough',
  'plunge.hover_f': 'plunge.hoverF', 'plunge.speed': 'plunge.speed', 'plunge.shockwave_radius_tiles': 'plunge.shockwaveRadiusTiles',
  'plunge.bonus_if_fall_over_tiles': 'plunge.bonusIfFallOverTiles', 'plunge.bonus_mult': 'plunge.bonusMult',
  'plunge.landing_recovery_f': 'plunge.landingRecoveryF', 'plunge.bounce_on_hit_px': 'plunge.bounceOnHitPx',
  'air_stall_on_hit.value': 'airStallOnHit',
  'hurt_iframes.value': 'hurtIframes', 'hurt_iframes.blink_every_f': 'hurtBlinkEvery',
  'hurt_input_lock.value': 'hurtInputLock',
  'hurt_knockback.value.0': 'hurtKnockback.0', 'hurt_knockback.value.1': 'hurtKnockback.1',
  'fading_health.convert_pct': 'fadingHealth.convertPct', 'fading_health.drain_delay_f': 'fadingHealth.drainDelayF',
  'fading_health.drain_hp_per_s': 'fadingHealth.drainHpPerS', 'fading_health.restore_pct_of_damage_dealt': 'fadingHealth.restorePctOfDamageDealt',
  'bardo_breath.per_run': 'bardoBreath.perRun', 'bardo_breath.slowmo_f': 'bardoBreath.slowmoF',
  'bardo_breath.time_scale': 'bardoBreath.timeScale', 'bardo_breath.revive_hp_pct': 'bardoBreath.reviveHpPct',
  'stillness.hold_down_f': 'stillness.holdDownF', 'stillness.max_speed_px_s': 'stillness.maxSpeed',
  'stillness.reveal_radius_px.0': 'stillness.revealRadius.0', 'stillness.reveal_radius_px.1': 'stillness.revealRadius.1',
  'stillness.reveal_grow_f': 'stillness.revealGrowF', 'stillness.ire_drain_per_s': 'stillness.ireDrainPerS',
  'stillness.drowsiness_drain_per_s': 'stillness.drowsinessDrainPerS', 'stillness.heart_light_mult': 'stillness.heartLightMult',
  'let_go.joss_per_s': 'letGo.jossPerS',
  'ember.max': 'ember.max', 'ember.regen_f': 'ember.regenF',
  'mask_swap_cooldown.value': 'maskSwapCooldown',
  'swap_strike.damage': 'swapStrike.damage', 'swap_strike.iframes_f': 'swapStrike.iframesF', 'swap_strike.hitstop_f': 'swapStrike.hitstopF',
  'crit.base_chance': 'crit.baseChance', 'crit.mult': 'crit.mult',
  'hitstop_f.light': 'hitstop.light', 'hitstop_f.finisher': 'hitstop.finisher', 'hitstop_f.heavy_or_plunge': 'hitstop.heavyOrPlunge',
  'hitstop_f.crit_parry_elite_kill': 'hitstop.critParryEliteKill', 'hitstop_f.player_hurt': 'hitstop.playerHurt',
  'hitstop_f.boss_phase_break': 'hitstop.bossPhaseBreak',
  'shake_trauma.max_offset_px': 'shake.maxOffset', 'shake_trauma.decay_per_s': 'shake.decayPerS', 'shake_trauma.light': 'shake.light',
  'shake_trauma.finisher': 'shake.finisher', 'shake_trauma.heavy': 'shake.heavy', 'shake_trauma.player_hurt': 'shake.playerHurt',
  'shake_trauma.boss_slam': 'shake.bossSlam',
  'hit_flash.enemy_white_f': 'hitFlash.enemyWhiteF', 'hit_flash.enemy_tint_fade_f': 'hitFlash.enemyTintFadeF',
  'hit_flash.player_red_rim_f': 'hitFlash.playerRedRimF',
  'combo_window.allow_until_recovery_f': 'combo.allowUntilRecoveryF', 'combo_window.reset_idle_f': 'combo.resetIdleF',
  'combo_window.chain_from_recovery_f.0': 'combat.chainFromRecoveryF.0', 'combo_window.chain_from_recovery_f.1': 'combat.chainFromRecoveryF.1',
  'camera.lookahead_px': 'camera.lookahead', 'camera.flip_after_px': 'camera.flipAfter', 'camera.lerp_x': 'camera.lerpX',
  'camera.deadzone_px': 'camera.deadzone', 'camera.ground_offset_px': 'camera.groundOffset',
  'camera.vertical_window_px.0': 'camera.vBand.0', 'camera.vertical_window_px.1': 'camera.vBand.1',
  'camera.lerp_y': 'camera.lerpY', 'camera.lerp_y_landing': 'camera.lerpYLanding', 'camera.look_hold_f': 'camera.lookHoldF',
  'camera.look_shift_px': 'camera.lookShift', 'camera.boss_follow_px': 'camera.bossFollow',
});

/** Read a dotted path from an object ('plunge.hoverF', 'dashIframes.0'). */
export function tuningAt(obj, path) {
  let v = obj;
  for (const k of path.split('.')) { if (v === undefined || v === null) return undefined; v = v[k]; }
  return v;
}
