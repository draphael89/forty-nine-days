// The player's attack state machine: the Ferry Pole kit on top of the movement controller.
// DOM-free, allocation-free per tick. Owner: COMBAT (R4).
//
//   const pc = createPlayerCombat({ controller, events, hits, feel, tick });
//   pc.update(p, input, map, dt, tick);   // replaces controller.update(p, input, map, dt, events)
//   pc.submit(p);                         // hurtbox + this tick's hitboxes (after hits.beginTick())
// Normally built by createCombatKit (src/game/combat/index.js), which also resolves the hits.
//
// FRAME DATA (sim ticks; hitstop ticks are not frames). The tick the press is seen is startup f1.
// Every hit plays startup -> active -> recovery in full (DESIGN_LOCK weapons.ferry_pole.combo:
// 5/3/10, 6/3/12, 9/5/22), unless a cancel ends it.
//
// COMBO WINDOW (DESIGN_LOCK player.tuning.combo_window)
//   buffer_from "first active frame"   a press during startup is dropped; from active f1 it is kept
//   allow_until_recovery_f 12          ... up to recovery f12; later recovery presses are dropped.
//                                      A kept press starts the next hit on the tick after recovery ends.
//   CHAIN ON HIT (R4-fix, TUNING.combat.chainFromRecoveryF [4, 5]; not in the lock: request filed)
//                                      when the kept press exists AND the hit dealt damage, hit 1 / 2 is
//                                      cut short: the next hit's startup f1 falls on recovery f4 / f5.
//                                      A whiff (and a blocked hit: 0 damage) plays the whole recovery.
//   reset_idle_f 20                    after an attack ends, a press within 20 idle ticks continues
//                                      the string (starts at once); on idle tick 21 or later it starts
//                                      again from hit 1. Idle ticks do not count while dashing.
//   After the finisher the string is over: the next press is hit 1.
// CANCELS (DESIGN_LOCK player.tuning.cancels)
//   dash   any recovery frame and startup f1-2 (TUNING.combat.dashCancelStartupF); the combo index
//          survives (a hit cancelled in startup is not counted as delivered)
//   jump   recovery of hits 1-2 only, once TUNING.combat.jumpCancelFrom of it has played
//          (the lock's text has no frame: COMBAT choice, see tuning.js); never the finisher
//   air attack: a landing cancels its recovery; dash and double jump cancel its recovery
//   being hurt ends the attack and resets the string
// AIR: attack in the air (no down held) = the air attack; down + attack = the controller's plunge.
//   A hit in the air refills the air dash and stalls the fall once per airtime (controller.hitLanded).
// PLUNGE: the dive carries a hitbox; a direct hit pogos (controller.plungeBounce); the landing sends
//   a 1.5-tile wave; both x1.5 when the fall was over 6 tiles.
// VAULT (special, 1 Ember): grounded only. Startup, then on the first active tick the pole plants
//   (a hitbox at the plant point for the active frames) and the controller launches the body.
// EMBER: max 3, one back every 240 f (DESIGN_LOCK player.tuning.ember).
// INPUT DURING HITSTOP: input.update() runs on frozen ticks, so presses age without a sim tick.
//   The gap (loop ticks since this module's last update, minus one) widens every buffer here and in
//   the controller (body.inputGap), so a press made during a stop acts on the first tick after it.
//
// BODY FIELDS FOR THE ANIMATOR AND THE HUD (read-only for others)
//   atk 0..5 (weapons.js ATK), atkPhase 0 none | 1 startup | 2 active | 3 recovery, atkFrame (1-based in
//   the phase), atkT (1-based in the attack), swing 0..1 (pole sweep progress through the active
//   frames; weapons.js arcAngle(def.arc, swing) is the pole angle), atkSerial, atkHit, comboNext,
//   state in COMBAT_STATES while attacking / vaulting / dead, ember 0..3, fading, joss,
//   dead, deadTicks, hurtTick (the loop tick the last hit taken is FIRST DRAWN on: the update tick + 1,
//   because the loop counts the tick up before it renders. The 2-tick white flash, the 4-tick red rim
//   and kit.playerFlash all test `loopTick - hurtTick < n`; stamped with the update tick they showed
//   n - 1 frames: motion #15), plungeLock (ticks until a new plunge may start after a pogo bounce).
//
// Events: 'x:swing' (ATK kind, feetX, feetY, facing) on the first active tick · 'x:vault' (feetX,
//   feetY, facing) on the launch · 'player:hurt' (damage, srcX, srcY) · 'x:player-dead' (feetX, feetY)
//   · 'x:recover' (hp won back). 'player:die' stays with the scene (play.js emits it).
// LETHAL HIT (R4-fix, TUNING.combat.lethal): the blow that empties the bar asks for a 20 f stop and
//   0.9 trauma instead of the hurt tier's 8 f / 0.7, and the body keeps only a third of the knockback.

import { TEAM, HITF } from '../../engine/phys/hitbox.js';
import { FERRY_POLE, ATK, HITX } from '../combat/weapons.js';
import { takeDamage, tickFading, restoreOnDealt } from '../combat/health.js';

/** States this module puts in body.state (the movement states are controller.js STATES). */
export const COMBAT_STATES = Object.freeze(['atk1', 'atk2', 'atk3', 'air_attack', 'vault', 'dead']);
/** The player's id in the hit system (src/game/enemies assumes `p.id ?? 1`). */
export const PLAYER_ID = 1;
/** Why an attack ended. */
export const END = Object.freeze({ DONE: 0, DASH: 1, JUMP: 2, LAND: 3, HURT: 4, RESET: 5 });

const FIELDS = Object.freeze({
  cmb: true, id: PLAYER_ID, atk: 0, atkT: 0, atkPhase: 0, atkFrame: 0, swing: 0, atkSerial: 0, atkQueued: false, atkHit: false, atkBlocked: false,
  comboNext: 0, comboIdle: 999, lastAtk: 0, lastEnd: 0, swings: 0,
  ember: 3, emberT: 0, fading: 0, fadeDelay: 0, joss: 0,
  deadTicks: 0, hurtTick: -9999, hurtT0: -9999, hurtT1: -9999, lastSimTick: -1,
  plungePrev: 0, plungeSerial: 0, shockSerial: 0, shockLive: false, plungeFall: 0,
  vaultX: 0, vaultY: 0, vaultDir: 1,
});

/**
 * @param {{ controller: any, events: any, hits: any, weapon?: typeof FERRY_POLE,
 *           feel?: (hitstop: number, trauma: number) => void, god?: () => boolean }} o
 */
export function createPlayerCombat(o) {
  const { controller, events, hits } = o;
  const T = controller.T, C = T.combat, W = o.weapon ?? FERRY_POLE;
  /** @type {(hitstop: number, trauma: number, kickX?: number, kickY?: number) => void} */
  const feel = o.feel ?? (() => {});
  const god = o.god ?? (() => false);
  const DEFS = [null, W.combo[0], W.combo[1], W.combo[2], W.air, W.special];
  // + half a tick of friction: the controller decelerates before it moves, so the step lands on the px asked for
  const lungeV = C.lungePx.map((px) => Math.sqrt(2 * T.groundDecel * px) + T.groundDecel / 120);
  const shockR = T.plunge.shockwaveRadiusTiles * 16;
  const recoilV = Math.sqrt(2 * T.groundDecel * (C.blockRecoilPx ?? 0));
  let serial = 0, tickNow = 0;
  const nextSerial = () => 64 + (serial++ % 4096);
  // what the last submitted player boxes were (for the kit's standard target reaction)
  const meta = { id0: -1, poise0: 1, stun0: 14, id1: -1, poise1: 1, stun1: 14 };

  function start(p, def, input) {
    const ax = input.axisX();
    if (ax !== 0) p.facing = ax;
    p.atk = def.kind; p.atkT = 1; p.atkQueued = false; p.atkHit = false; p.atkBlocked = false; p.atkSerial = nextSerial(); p.swings++;
    p.lastAtk = def.kind;
  }

  /** @param {any} p @param {number} why END */
  function end(p, why) {
    const def = DEFS[p.atk];
    if (!def) return;
    hits.endAttack(p.atkSerial);
    const k = def.kind;
    if (k >= ATK.C1 && k <= ATK.C3) {
      const delivered = p.atkT > def.startup;              // it reached its first active frame
      if (why === END.HURT || why === END.RESET) p.comboNext = 0;
      else if (delivered) p.comboNext = k === ATK.C3 ? 0 : k; // k is 1-based, so k is the next 0-based index
      if (p.atkBlocked && !p.atkHit) p.comboNext = 0;         // a blocked swing ends the string (unless it also hurt something)
    }
    if (why !== END.DONE) p.atkQueued = false;
    p.atk = 0; p.atkT = 0; p.atkPhase = 0; p.atkFrame = 0; p.swing = 0; p.comboIdle = 0; p.lastEnd = why;
  }

  function locks(p) {
    const def = DEFS[p.atk];
    if (!def) {
      p.noMove = p.noTurn = p.noJump = p.noDash = p.noPlunge = false;
      p.atkPhase = 0; p.atkFrame = 0; p.swing = 0;
      p.atkState = p.vaultLock > 1 && !p.grounded ? 'vault' : '';
      return;
    }
    const t = p.atkT, rf = t - def.startup - def.active;
    p.atkPhase = t <= def.startup ? 1 : rf <= 0 ? 2 : 3;
    p.atkFrame = p.atkPhase === 1 ? t : p.atkPhase === 2 ? t - def.startup : rf;
    p.swing = p.atkPhase === 1 ? 0 : p.atkPhase === 2 ? (t - def.startup) / def.active : 1;
    p.noTurn = true; p.noPlunge = true; p.noMove = def.ground;
    if (def.kind === ATK.VAULT) { p.noDash = true; p.noJump = true; }
    else {
      p.noDash = !(p.atkPhase === 3 || t <= C.dashCancelStartupF);
      p.noJump = def.kind === ATK.C3 ? true : def.kind === ATK.AIR ? p.atkPhase !== 3 : !(p.atkPhase === 3 && rf > def.recovery * C.jumpCancelFrom);
    }
    p.atkState = def.state;
  }

  const pc = {
    T, weapon: W, defs: DEFS, meta,
    /** combat fields on a body (idempotent) @param {any} p */
    init(p) {
      for (const k in FIELDS) if (p[k] === undefined) p[k] = /** @type {any} */ (FIELDS)[k];
      if (p.ember === undefined || p.ember > T.ember.max) p.ember = T.ember.max;
      p.cmb = true; p.id = PLAYER_ID;
      return p;
    },

    /**
     * One sim tick: attack machine, then the controller, then cancels.
     * @param {any} p body @param {any} input @param {any} map @param {number} dt @param {number} tick loop tick
     */
    update(p, input, map, dt, tick) {
      if (p.cmb !== true) pc.init(p);
      tickNow = tick;
      const gap = p.lastSimTick >= 0 ? Math.max(0, tick - p.lastSimTick - 1) : 0;
      p.lastSimTick = tick; p.inputGap = gap;
      if (p.ember < T.ember.max && ++p.emberT >= T.ember.regenF) { p.ember++; p.emberT = 0; }
      tickFading(p, T.fadingHealth);
      if (p.dead) {
        p.deadTicks++;
        p.noMove = p.noTurn = p.noJump = p.noDash = p.noPlunge = true; p.atkState = '';
        controller.update(p, input, map, dt, events);
        p.plungePrev = 0;
        return;
      }
      const atkPress = input.pressed('attack') || (gap > 0 && input.buffered('attack', gap));
      const spcPress = input.pressed('special') || (gap > 0 && input.buffered('special', gap));
      const wasGrounded = p.grounded, downHeld = input.down('down');

      // 1. advance the running attack; a press inside the window is kept; the attack is over after its
      //    last recovery tick, or (hits 1-2, the hit landed, a press is kept) from the chain frame
      let def = DEFS[p.atk];
      if (def) {
        const rf = ++p.atkT - def.startup - def.active;
        if (atkPress && p.atkT > def.startup && rf <= T.combo.allowUntilRecoveryF) p.atkQueued = true;
        if (p.atkT > def.total) { end(p, END.DONE); def = null; }
        else if (p.atkQueued && p.atkHit && def.kind <= ATK.C2 && rf >= C.chainFromRecoveryF[def.kind - 1]) { end(p, END.DONE); def = null; }
      }
      // 2. idle ticks since the last attack (a dash keeps the index: it does not count)
      if (!def && p.dashTicks === 0 && p.comboIdle < 999) p.comboIdle++;
      // 3. start now: the kept press, or a fresh one
      if (!def && p.hurtLock === 0 && p.dashTicks === 0 && p.plungePhase === 0) {
        if (spcPress && wasGrounded && p.ember >= W.specialEmber) {
          p.ember -= W.specialEmber; start(p, W.special, input);
        } else if (p.atkQueued || atkPress) {
          if (wasGrounded) {
            if (p.comboIdle > T.combo.resetIdleF) p.comboNext = 0;
            start(p, W.combo[p.comboNext], input);
          } else if (!(atkPress && downHeld)) start(p, W.air, input);   // down + attack is the controller's plunge
        }
      }
      if (p.atk === 0) p.atkQueued = false;
      def = DEFS[p.atk];
      locks(p);

      // first active tick: the step, the vault launch, the swing event
      if (def && p.atkT === def.startup + 1) {
        const fx = p.x + 6, fy = p.y + 28;
        if (def.kind === ATK.VAULT) {
          p.vaultX = fx; p.vaultY = fy; p.vaultDir = p.facing;
          controller.vault(p, p.facing);
          events.emit('x:vault', fx, fy, p.facing);
        } else if (def.ground && wasGrounded) p.vx = p.facing * lungeV[def.kind - 1];
        events.emit('x:swing', def.kind, fx, fy, p.facing);
      }

      controller.update(p, input, map, dt, events);

      // cancels the controller just performed
      if (def) {
        if (p.didDash) end(p, END.DASH);
        else if (p.didJump) end(p, END.JUMP);
        else if (def.kind === ATK.AIR && p.grounded && p.atkPhase === 3) end(p, END.LAND);
        else if (p.plungePhase !== 0) end(p, END.RESET);
        if (p.atk === 0) { p.atkPhase = 0; p.atkFrame = 0; p.swing = 0; if (p.atkState !== 'vault') p.atkState = ''; }
      }

      // plunge bookkeeping: a fresh hit id per dive, the landing wave for one tick
      // (a dive counts as a swing: the crit roll hashes body.swings, so each dive rolls on its own)
      if (p.plungePhase === 2 && p.plungePrev !== 2) { p.plungeSerial = nextSerial(); p.swings++; }
      if (p.plungePhase === 2) p.plungeFall = (p.y - p.plungeStartY) / 16;
      p.shockLive = p.plungePhase === 3 && p.plungePrev === 2;
      if (p.shockLive) { p.shockSerial = nextSerial(); p.swings++; p.plungeFall = (p.y - p.plungeStartY) / 16; }
      if (p.plungePhase === 0 && p.plungePrev !== 0) { hits.endAttack(p.plungeSerial); hits.endAttack(p.shockSerial); }
      p.plungePrev = p.plungePhase;
    },

    /** This tick's player boxes into the hit system (call between hits.beginTick() and hits.resolve()). @param {any} p */
    submit(p) {
      meta.id0 = meta.id1 = -1;
      if (p.dead) return;
      const hb = C.hurtbox;
      hits.hurtbox(PLAYER_ID, TEAM.PLAYER, p.x + hb[0], p.y + hb[1], hb[2], hb[3], p);
      const def = DEFS[p.atk];
      if (def && p.atkPhase === 2) {
        const i = (p.atkFrame - 1) * 4, B = def.boxes;
        const vault = def.kind === ATK.VAULT;
        const ox = vault ? p.vaultX : p.x + 6, oy = vault ? p.vaultY : p.y + 28, dir = vault ? p.vaultDir : p.facing;
        const x = dir >= 0 ? ox + B[i] : ox - B[i] - B[i + 2];
        hits.hitbox(p.atkSerial, PLAYER_ID, TEAM.PLAYER, x, oy + B[i + 1], B[i + 2], B[i + 3], def.damage,
          dir * def.knock[0], def.knock[1], T.hitstop[def.hitstop], def.flags | HITF.FORCE_DIR);
        meta.id0 = p.atkSerial; meta.poise0 = def.poiseMult; meta.stun0 = def.hitstun;
      }
      const P = W.plunge;
      if (p.plungePhase === 2) {
        const b = P.box, k = p.plungeFall > T.plunge.bonusIfFallOverTiles ? T.plunge.bonusMult : 1;
        hits.hitbox(p.plungeSerial, PLAYER_ID, TEAM.PLAYER, p.x + 6 + b[0], p.y + 28 + b[1], b[2], b[3], P.damage * k,
          P.knock[0], P.knock[1], T.hitstop[P.hitstop], P.flags);
        meta.id1 = p.plungeSerial; meta.poise1 = P.poiseMult; meta.stun1 = P.hitstun;
      } else if (p.shockLive) {
        const k = p.plungeFall > T.plunge.bonusIfFallOverTiles ? T.plunge.bonusMult : 1;
        hits.hitbox(p.shockSerial, PLAYER_ID, TEAM.PLAYER, p.x + 6 - shockR, p.y + 28 - P.shockH, shockR * 2, P.shockH + 2, P.shockDamage * k,
          P.shockKnock[0], P.shockKnock[1], T.hitstop[P.hitstop], P.shockFlags);
        meta.id1 = p.shockSerial; meta.poise1 = P.poiseMult; meta.stun1 = P.hitstun;
      }
    },

    /**
     * A target BLOCKED this swing (0 damage, hit.blocked): the string ends with this hit (the next press is hit 1,
     * after the full recovery) and a grounded body recoils TUNING.combat.blockRecoilPx. R4-fix, combat-feel F8.
     * @param {any} p
     */
    onBlocked(p) {
      if (p.atk === 0 || p.atkBlocked) return;
      p.atkBlocked = true;
      if (p.grounded && DEFS[p.atk]?.ground) p.vx = -p.facing * recoilV;
    },
    /** A player hit landed with `hit.damage` > 0 (the kit calls this once per target). @param {any} p @param {any} hit */
    onDealt(p, hit) {
      p.atkHit = true;
      controller.hitLanded(p);
      const r = restoreOnDealt(p, hit.damage, T.fadingHealth);
      if (r > 0) events.emit('x:recover', r);
      if ((hit.flags & HITX.PLUNGE) && !(hit.flags & HITX.SHOCK) && p.plungePhase === 2) controller.plungeBounce(p);
    },

    /**
     * Damage the player. @param {any} p @param {number} dmg @param {number} srcX world x the blow came from
     * @param {number} [srcY] @returns {boolean} false: invulnerable (dash or hurt i-frames), god mode or dead
     */
    hurt(p, dmg, srcX, srcY = p.y + 14) {
      if (p.cmb !== true) pc.init(p);
      if (p.dead || god() || controller.invulnerable(p)) return false;
      const A = C.antiStunlock, eject = tickNow - p.hurtT1 <= A.withinF;   // the third hit inside the window
      if (!controller.hurt(p, srcX, eject ? A.ejectMult : 1)) return false;
      if (eject) p.iframes = Math.round(T.hurtIframes * A.ejectMult);
      p.hurtT1 = p.hurtT0; p.hurtT0 = tickNow; p.hurtTick = tickNow + 1;      // + 1: the tick this hit is first drawn on (header)
      if (p.atk !== 0) end(p, END.HURT);
      p.comboNext = 0; p.atkQueued = false; p.atkState = '';
      takeDamage(p, dmg, T.fadingHealth);
      events.emit('player:hurt', dmg, Math.round(srcX), Math.round(srcY));
      const away = p.vx >= 0 ? 1 : -1, lethal = p.hp <= 0, L = C.lethal;
      if (lethal) {
        // the killing blow: a long stop, a hard shake, and the body drops where it stood instead of sliding off
        p.vx *= L.knockKeep; p.vy *= L.knockKeep;
        feel(L.hitstopF, L.trauma, away * C.kick.hurt * 2, 0);
        pc.kill(p);
      } else feel(T.hitstop.playerHurt, T.shake.playerHurt, away * C.kick.hurt, 0);
      return true;
    },

    /** 0 HP (or a cheat): the body goes limp; the scene runs the death sequence. @param {any} p */
    kill(p) {
      if (p.dead) return;
      if (p.atk !== 0) end(p, END.RESET);
      p.hp = 0; p.fading = 0;
      controller.kill(p);
      p.deadTicks = 0;
      events.emit('x:player-dead', p.x + 6, p.y + 28);
    },

    /** Back to life at full (room entry, rebirth). @param {any} p */
    revive(p, hp = p.maxHp) {
      p.dead = false; p.deadTicks = 0; p.hp = hp; p.fading = 0; p.iframes = 0; p.hurtLock = 0; p.atk = 0; p.atkT = 0; p.atkQueued = false;
      p.comboNext = 0; p.comboIdle = 999; p.state = 'idle';
    },

    /** current attack definition or null @param {any} p */
    def: (p) => DEFS[p.atk] ?? null,

    /** JSON-safe summary for __game.info() @param {any} p */
    info(p) {
      const d = DEFS[p.atk];
      return {
        atk: d ? d.id : '', phase: ['', 'startup', 'active', 'recovery'][p.atkPhase] ?? '', frame: p.atkFrame, t: p.atkT,
        comboNext: p.comboNext, comboIdle: Math.min(999, p.comboIdle), queued: !!p.atkQueued, hit: !!p.atkHit,
        ember: p.ember, fading: Math.round(p.fading * 100) / 100, joss: p.joss, dead: !!p.dead, deadTicks: p.deadTicks,
        iframes: p.iframes, invuln: !!p.invuln,
      };
    },
  };
  return pc;
}
