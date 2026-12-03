// The player's attack state machine: any weapon's kit (src/game/combat/weapons.js) on top of the movement controller.
// DOM-free, allocation-free per tick. Owner: COMBAT (R4), SYSTEMS (R5: weapon-generic strings, the Crescent Throw,
// the Grind Down slam, the Millstone's armour, external attacks (the swap strike and the mask skills, started by
// src/game/systems), the Monkey's clone, the modifier hooks).
//
// R5 GENERIC STRINGS. A weapon's combo has any length; body.comboNext is the 0-based index of the next hit; the last
// hit (def.last, always ATK.C3) is the finisher: it never chains and never jump-cancels. A landed hit with a kept press
// chains from its weapon's chainFrom[index] recovery frame (the pole reads TUNING.combat.chainFromRecoveryF, which
// mirrors DESIGN_LOCK combo_window.chain_from_recovery_f). Steps (lunge) from weapon.lungePx, else TUNING.combat.lungePx.
// SPECIALS (1 Ember, weapon.special.special): 'vault' (the pole, grounded), 'throw' (the sickles, also in the air: two
// blades fly weapon.throw.rangePx and come back; each pass is its own hit id; the string is blocked while they fly:
// body.throwLive), 'slam' (the Millstone, grounded: the def's box on its active frames).
// ARMOUR (weapon.armourPoise > 0, the Millstone): a hit taken in the startup or active frames of a GROUND swing costs
// HP but neither knocks back nor interrupts until the damage taken in that swing reaches armourPoise.
// EXTERNAL ATTACKS (pc.startExternal(p, def)): ATK.SWAP and ATK.SKILL defs from src/game/systems/masks.js run through
// the same phases and locks; their hitboxes are submitted by the systems runtime (it owns their geometry and motion).
// body.atkHold = true stops atkT from advancing (a skill whose active part lasts until something happens: Stoop).
// FINISHER DASH (R5, combat-feel F5, NOT LOCKED: TUNING.combat.dashCancelFinisherStartupF 4): the finisher's startup
// may be dash-cancelled on frames 1-4 (the lock's 1-2 applies to every other hit).
// HOOKS (o.hooks, all optional; src/game/systems/runtime.js fills them): incoming(p, dmg, srcX) -> dmg (damage
// reduction, shields, sleep), onHurt(p, dmg), started(p, def) (an attack began: the clone, Flag Step).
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
import { FERRY_POLE, ATK, HITX, defsOf, extrasOf } from '../combat/weapons.js';
import { takeDamage, tickFading, restoreOnDealt } from '../combat/health.js';

/** States this module puts in body.state (the movement states are controller.js STATES). */
export const COMBAT_STATES = Object.freeze(['atk1', 'atk2', 'atk3', 'air_attack', 'vault',
  'sk1', 'sk2', 'sk3', 'sk4', 'sk5', 'sk_air', 'crescent', 'ml1', 'ml2', 'ml_air', 'grind', 'swap_strike', 'skill_cast', 'dead']);
/** The player's id in the hit system (src/game/enemies assumes `p.id ?? 1`). */
export const PLAYER_ID = 1;
/** Why an attack ended. */
export const END = Object.freeze({ DONE: 0, DASH: 1, JUMP: 2, LAND: 3, HURT: 4, RESET: 5 });
/** R8: any swing of the air string (air, air2, the spike) */
const isAir = (def) => def.kind === ATK.AIR || def.kind === ATK.AIR2 || def.kind === ATK.AIR3;
/** hit-id offset of the Monkey clone's copy of an attack */
export const CLONE_ID = 8192;

const FIELDS = Object.freeze({
  cmb: true, id: PLAYER_ID, atk: 0, atkT: 0, atkPhase: 0, atkFrame: 0, swing: 0, atkSerial: 0, atkQueued: false, atkHit: false, atkBlocked: false,
  comboNext: 0, comboIdle: 999, lastAtk: 0, lastEnd: 0, swings: 0, atkHold: false, atkIndex: -1, airSwings: 0, airVaults: 0,
  /** R10: the next swing skips its forward step (his last one killed; TUNING.combat.kill.noStepAfter) */
  noStep: false,
  ember: 3, emberT: 0, fading: 0, fadeDelay: 0, joss: 0,
  deadTicks: 0, hurtTick: -9999, hurtT0: -9999, hurtT1: -9999, lastSimTick: -1,
  plungePrev: 0, plungeSerial: 0, shockSerial: 0, shockLive: false, plungeFall: 0,
  vaultX: 0, vaultY: 0, vaultDir: 1,
  weaponId: 'ferry_pole', armourTaken: 0, superArmour: false, sysInvulnT: 0,
  throwLive: false, throwPhase: 0, throwT: 0, throwX: 0, throwY: 0, throwX0: 0, throwDir: 1, throwOut: 0, throwBack: 0,
  mimicLeft: 0, mimicT: 0, mimicX: 0, mimicY: 0, mimicSerial: -1, mimicDir: 1, mimicShare: 0.6,
});

/**
 * @param {{ controller: any, events: any, hits: any, weapon?: any, M?: any,
 *           feel?: (hitstop: number, trauma: number, kx?: number, ky?: number) => void, god?: () => boolean,
 *           hooks?: { incoming?: (p: any, dmg: number, srcX: number) => number, onHurt?: (p: any, dmg: number) => void,
 *                     started?: (p: any, def: any) => void } }} o
 *   M: the modifier record (src/game/systems/mods.js); read live: emberRegenF. Without it the tuning's numbers apply.
 */
export function createPlayerCombat(o) {
  const { controller, events, hits } = o;
  const T = controller.T, C = T.combat;
  /** R7 fluid-string rules (tuning.js combat.fluid); a tuning without them behaves as R6 */
  const F = C.fluid ?? { bufferStartup: false, holdRepeatF: 1e9, whiffChainF: [999, 999], finisherLoopHitF: 999, finisherLoopWhiffF: 999, finisherJumpF: 999, lungeForward: 1, airSwings: 1e9, airChainHitF: 999, airChainWhiffF: 999, airHitHop: 0 };
  const AVT = C.airVault ?? null;
  /** @type {(hitstop: number, trauma: number, kickX?: number, kickY?: number) => void} */
  const feel = o.feel ?? (() => {});
  const god = o.god ?? (() => false);
  const hooks = o.hooks ?? {};
  /** fading-health rule (a copy: Link 7 raises convertPct through the systems) */
  const FH = { ...T.fadingHealth };
  // + half a tick of friction: the controller decelerates before it moves, so the step lands on the px asked for
  const stepV = (px) => Math.sqrt(2 * T.groundDecel * px) + T.groundDecel / 120;
  const shockR = T.plunge.shockwaveRadiusTiles * 16;
  const recoilV = Math.sqrt(2 * T.groundDecel * (C.blockRecoilPx ?? 0));
  let serial = 0, tickNow = 0;
  /** the input of the current tick (onDealt reads held keys) */
  let input_ = /** @type {any} */ ({ down: () => false });
  const nextSerial = () => 64 + (serial++ % 4096);
  /** last submitted player boxes: hit id -> poise mult / hitstun (the kit's standard target reaction). A small ring. */
  const META_N = 8;
  const meta = { ids: new Int32Array(META_N).fill(-1), poise: new Float32Array(META_N), stun: new Int16Array(META_N), n: 0,
    /** @param {number} id @param {number} poise @param {number} stun */
    put(id, poise, stun) { const i = meta.n++ % META_N; meta.ids[i] = id; meta.poise[i] = poise; meta.stun[i] = stun; },
    clear() { meta.ids.fill(-1); meta.n = 0; },
    /** @param {number} id @returns {number} slot or -1 */
    find(id) { for (let i = 0; i < META_N; i++) if (meta.ids[i] === id) return i; return -1; },
  };

  /** the current weapon and its tables */
  let W = o.weapon ?? FERRY_POLE, DEFS = defsOf(W), chain = W === FERRY_POLE ? C.chainFromRecoveryF : W.chainFrom;
  let X = extrasOf(W);
  let lungeV = (W.lungePx ?? C.lungePx).map(stepV), lungeVF = (W.lungePx ?? C.lungePx).map((px) => stepV(px * F.lungeForward));
  function setWeapon(w) {
    W = w; DEFS = defsOf(w); X = extrasOf(w); chain = w === FERRY_POLE ? C.chainFromRecoveryF : w.chainFrom; lungeV = (w.lungePx ?? C.lungePx).map(stepV);
    lungeVF = (w.lungePx ?? C.lungePx).map((px) => stepV(px * F.lungeForward));
    pc.weapon = W; pc.defs = DEFS;
  }

  function start(p, def, input) {
    const ax = input ? input.axisX() : 0;
    if (ax !== 0) p.facing = ax;
    p.atk = def.kind; p.atkT = 1; p.atkQueued = false; p.atkHit = false; p.atkBlocked = false; p.atkSerial = nextSerial(); p.swings++;
    p.lastAtk = def.kind; p.atkIndex = def.index; p.armourTaken = 0; p.atkHold = false;
    if (hooks.started) hooks.started(p, def);
  }

  /** @param {any} p @param {number} why END */
  function end(p, why) {
    const def = DEFS[p.atk];
    if (!def) return;
    hits.endAttack(p.atkSerial); hits.endAttack(p.atkSerial + CLONE_ID);
    if (def.index >= 0) {
      const delivered = p.atkT > def.startup;              // it reached its first active frame
      if (why === END.HURT || why === END.RESET) p.comboNext = 0;
      else if (delivered) p.comboNext = def.last ? 0 : def.index + 1;
      if (p.atkBlocked && !p.atkHit) p.comboNext = 0;         // a blocked swing ends the string (unless it also hurt something)
    }
    if (why !== END.DONE) p.atkQueued = false;
    if (def.kind === ATK.SWAP || def.kind === ATK.SKILL) { DEFS[def.kind] = null; p.superArmour = false; p.atkHold = false; }
    p.atk = 0; p.atkT = 0; p.atkPhase = 0; p.atkFrame = 0; p.swing = 0; p.comboIdle = 0; p.lastEnd = why; p.atkIndex = -1;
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
    if (def.kind === ATK.VAULT && def.special === 'vault') { p.noDash = true; p.noJump = true; if (def.air) p.noMove = true; }
    else if (def.kind === ATK.SWAP || def.kind === ATK.SKILL) { p.noDash = p.atkPhase !== 3; p.noJump = true; p.noMove = true; }
    else {
      const cancelF = def.last ? (C.dashCancelFinisherStartupF ?? C.dashCancelStartupF) : C.dashCancelStartupF;
      // R7: a swing that LANDED may be dash-cancelled from its active frames and jump-cancelled from any recovery
      // frame (the finisher from F.finisherJumpF); a whiff keeps the R4 rules
      p.noDash = !(p.atkPhase === 3 || t <= cancelF || (p.atkHit && p.atkPhase === 2 && F.bufferStartup));
      p.noJump = def.last ? !(p.atkHit && p.atkPhase === 3 && rf >= F.finisherJumpF)
        : isAir(def) ? p.atkPhase !== 3
        : !(p.atkPhase === 3 && ((p.atkHit && F.bufferStartup) || rf > def.recovery * C.jumpCancelFrom));
    }
    p.atkState = def.state;
  }

  // ---- the Crescent Throw (sickle special): two blades out and back -------------------------------------------------
  function throwStart(p) {
    const TH = W.throw;
    p.throwLive = true; p.throwPhase = 1; p.throwT = 0; p.throwDir = p.facing;
    p.throwX0 = p.x + 6; p.throwX = p.throwX0; p.throwY = p.y + 28 + TH.y;
    p.throwOut = nextSerial(); p.throwBack = nextSerial();
    events.emit('x:throw', p.throwX, p.throwY, p.facing);
  }
  function throwStep(p) {
    if (!p.throwLive) return;
    const TH = W.throw;
    if (!TH) { p.throwLive = false; p.throwPhase = 0; return; }
    p.throwT++;
    if (p.throwPhase === 1) {
      const u = Math.min(1, p.throwT / TH.outF), e = 1 - (1 - u) * (1 - u);           // ease-out: the blades slow at the far end
      p.throwX = p.throwX0 + p.throwDir * TH.rangePx * e;
      if (u >= 1) { p.throwPhase = 2; p.throwT = 0; hits.endAttack(p.throwOut); }
    } else if (p.throwPhase === 2) {
      if (p.throwT >= TH.hangF) { p.throwPhase = 3; p.throwT = 0; p.throwX0 = p.throwX; }
    } else if (p.throwPhase === 3) {
      // back toward the hero's hands (the Tide aspect's homing is the default: the hands are empty until they arrive)
      const u = Math.min(1, p.throwT / TH.backF), e = u * u;
      const hx = p.x + 6, hy = p.y + 28 + TH.y;
      p.throwX = p.throwX0 + (hx - p.throwX0) * e; p.throwY += (hy - p.throwY) * Math.min(1, e + 0.1);
      if (u >= 1 || Math.abs(hx - p.throwX) < 4) { p.throwLive = false; p.throwPhase = 0; hits.endAttack(p.throwBack); events.emit('x:throw-catch', hx, hy); }
    }
  }

  const pc = {
    T, weapon: W, defs: DEFS, meta, FH, hooks,
    /** change the weapon (a new run, Kaal); ends any attack @param {any} p @param {any} w weapon */
    setWeapon(p, w) {
      if (p && p.atk) end(p, END.RESET);
      if (p) { p.throwLive = false; p.throwPhase = 0; p.weaponId = w.id; p.comboNext = 0; }
      setWeapon(w);
      events.emit('x:weapon', w.id);
    },
    /** combat fields on a body (idempotent) @param {any} p */
    init(p) {
      for (const k in FIELDS) if (p[k] === undefined) p[k] = /** @type {any} */ (FIELDS)[k];
      if (p.ember === undefined || p.ember > T.ember.max) p.ember = T.ember.max;
      p.cmb = true; p.id = PLAYER_ID; p.weaponId = W.id;
      return p;
    },
    /**
     * Start an external attack (ATK.SWAP / ATK.SKILL def from src/game/systems/masks.js). Ends whatever runs.
     * @param {any} p @param {any} def @returns {boolean}
     */
    startExternal(p, def) {
      if (p.dead) return false;
      if (p.atk) end(p, END.RESET);
      DEFS[def.kind] = def;
      start(p, def, null);
      p.atkT = 0;                 // the attack machine's advance this tick makes it startup f1 (the press tick)
      locks(p);
      return true;
    },
    /** end the running attack now (a skill that finished early) @param {any} p */
    endAttack(p) { if (p.atk) end(p, END.DONE); locks(p); },

    /**
     * One sim tick: attack machine, then the controller, then cancels.
     * @param {any} p body @param {any} input @param {any} map @param {number} dt @param {number} tick loop tick
     */
    update(p, input, map, dt, tick) {
      if (p.cmb !== true) pc.init(p);
      tickNow = tick; input_ = input;
      const gap = p.lastSimTick >= 0 ? Math.max(0, tick - p.lastSimTick - 1) : 0;
      p.lastSimTick = tick; p.inputGap = gap;
      const regenF = o.M ? o.M.emberRegenF : T.ember.regenF;
      if (p.ember < T.ember.max && ++p.emberT >= regenF) { p.ember++; p.emberT = 0; }
      if (p.sysInvulnT > 0) p.sysInvulnT--;
      tickFading(p, FH);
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
      // R7: a held attack button repeats (mouse held down); the air budget comes back on the ground and on any jump
      const atkHeld = input.down('attack') && input.age('attack') >= F.holdRepeatF;
      if (wasGrounded) { p.airSwings = 0; p.airVaults = 0; }

      // 1. advance the running attack; a press inside the window is kept; the attack is over after its
      //    last recovery tick, or (a non-last string hit that landed, with a press kept) from its chain frame
      let def = DEFS[p.atk];
      if (def) {
        if (!(p.atkHold && p.atkT > def.startup)) p.atkT++;
        const rf = p.atkT - def.startup - def.active;
        if ((atkPress || atkHeld) && def.kind !== ATK.SWAP && def.kind !== ATK.SKILL && (F.bufferStartup ? (p.atkT > 1 || atkHeld) : p.atkT > def.startup && rf <= T.combo.allowUntilRecoveryF)) p.atkQueued = true;
        if (p.atkT > def.total) { end(p, END.DONE); def = null; }
        else if (p.atkQueued && def.index >= 0 && !p.atkBlocked || (p.atkQueued && isAir(def))) {
          // chain: a landed hit from chainFrom, a whiff from F.whiffChainF; the finisher loops into hit 1; the air swing chains too
          const from = isAir(def) ? (p.airSwings < F.airSwings && !def.spike ? (p.atkHit ? F.airChainHitF : F.airChainWhiffF) : 999)
            : def.last ? (p.atkHit ? F.finisherLoopHitF : F.finisherLoopWhiffF)
            : p.atkHit ? chain[def.index] : (F.whiffChainF[def.index] ?? 999);
          if (rf >= from) { end(p, END.DONE); def = null; p.atkQueued = true; }
        }
      }
      // 2. idle ticks since the last attack (a dash keeps the index: it does not count)
      if (!def && p.dashTicks === 0 && p.comboIdle < 999) p.comboIdle++;
      if (p.noStep && (p.dashTicks > 0 || (!def && p.comboIdle > T.combo.resetIdleF))) p.noStep = false;   // R10: a dash or a dropped string forgets the kill
      // 3. start now: the kept press, or a fresh one (not while the sickles are out of the hands, not while driven)
      if (!def && p.hurtLock === 0 && p.dashTicks === 0 && p.plungePhase === 0 && !(p.sysLock > 0) && !(p.driveT > 0)) {
        const S = W.special;
        const airS = !wasGrounded && W.airSpecial && AVT && p.airVaults < AVT.perAirtime ? W.airSpecial : null;
        if (spcPress && !p.throwLive && (S.ground === false || wasGrounded || airS) && p.ember >= W.specialEmber) {
          const SD = airS ?? S;
          if (W.airSpecial) DEFS[ATK.VAULT] = SD;           // the pole's special has a ground and an air form
          if (airS) p.airVaults++;
          p.ember -= W.specialEmber; start(p, SD, input);
          events.emit('x:special', S.special, p.x + 6, p.y + 28, p.facing);
        } else if ((p.atkQueued || atkPress || atkHeld) && !p.throwLive) {
          if (wasGrounded) {
            if (p.comboIdle > T.combo.resetIdleF || p.comboNext >= W.combo.length) p.comboNext = 0;
            // R8: up + attack = the launcher (F.launcher; it never counts as a string hit)
            if (F.launcher && input.down('up') && !input.down('down')) start(p, X.launch, input);
            else start(p, W.combo[p.comboNext], input);
          } else if (!(atkPress && downHeld) && p.airSwings < F.airSwings) { start(p, F.airString ? X.airString[Math.min(p.airSwings, 2)] : W.air, input); p.airSwings++; }   // down + attack is the controller's plunge
        }
      }
      if (p.atk === 0) p.atkQueued = false;
      def = DEFS[p.atk];
      locks(p);

      // first active tick: the step, the special's action, the swing event
      if (def && p.atkT === def.startup + 1 && def.kind !== ATK.SWAP && def.kind !== ATK.SKILL) {
        const fx = p.x + 6, fy = p.y + 28;
        if (def.special === 'vault') {
          p.vaultX = fx; p.vaultY = fy; p.vaultDir = p.facing;
          controller.vault(p, p.facing, !!def.air);
          if (def.air) { p.airSwings = 0; events.emit('player:double-jump', p.x, p.y); }
          events.emit('x:vault', fx, fy, p.facing);
        } else if (def.special === 'throw') throwStart(p);
        else if (def.special === 'slam') events.emit('x:slam', fx, fy, p.facing, W.slam ? W.slam.radiusPx : 64);
        else if (def.ground && wasGrounded && def.index >= 0) {
          // R10: the swing after a kill does not walk the hero onto the body: its forward step is skipped, held or not
          if (!p.noStep) p.vx = p.facing * ((input.axisX() === p.facing ? lungeVF : lungeV)[def.index] ?? 0);
        }
        p.noStep = false;                                     // one swing only, whatever that swing was
        events.emit('x:swing', def.kind, fx, fy, p.facing, W.id);
      }
      if (p.mimicT > 0 && --p.mimicT === 0) p.mimicLeft = 0;
      // R7 air vault: the body hangs for the short startup
      if (def && def.air && def.special === 'vault' && p.atkPhase === 1) { p.vy = 0; p.vx *= AVT.hangKeepVx; }

      controller.update(p, input, map, dt, events);
      if (p.didJump) p.airSwings = 0;
      if (p.launchRise) { p.launchRise = false; if (p.atk) { end(p, END.JUMP); def = null; } }
      throwStep(p);

      // cancels the controller just performed
      if (def) {
        if (p.didDash) end(p, END.DASH);
        else if (p.didJump) end(p, END.JUMP);
        else if (isAir(def) && p.grounded && p.atkPhase === 3) end(p, END.LAND);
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
      if (p.dead) return;
      const hb = C.hurtbox;
      hits.hurtbox(PLAYER_ID, TEAM.PLAYER, p.x + hb[0], p.y + hb[1], hb[2], hb[3], p);
      const def = DEFS[p.atk];
      if (def && p.atkPhase === 2 && def.kind !== ATK.SWAP && def.kind !== ATK.SKILL && def.damage > 0) {
        const i = Math.min(def.active - 1, p.atkFrame - 1) * 4, B = def.boxes;
        const vault = def.special === 'vault';
        const ox = vault ? p.vaultX : p.x + 6, oy = vault ? p.vaultY : p.y + 28, dir = vault ? p.vaultDir : p.facing;
        const x = dir >= 0 ? ox + B[i] : ox - B[i] - B[i + 2];
        const stop = T.hitstop[def.hitstop] ?? def.hitstop;
        hits.hitbox(p.atkSerial, PLAYER_ID, TEAM.PLAYER, x, oy + B[i + 1], B[i + 2], B[i + 3], def.damage,
          dir * def.knock[0], def.knock[1], stop, def.flags | HITF.FORCE_DIR);
        meta.put(p.atkSerial, def.poiseMult, def.hitstun);
        // the Monkey's clone copies this attack from where it stands, at its share of the damage
        if (p.mimicSerial === p.atkSerial && !vault) {
          const share = p.mimicShare ?? 0.6, cx = p.mimicX, cy = p.mimicY, cd = p.mimicDir;
          const x2 = cd >= 0 ? cx + B[i] : cx - B[i] - B[i + 2];
          hits.hitbox(p.atkSerial + CLONE_ID, PLAYER_ID, TEAM.PLAYER, x2, cy + B[i + 1], B[i + 2], B[i + 3], def.damage * share,
            cd * def.knock[0], def.knock[1], stop, def.flags | HITF.FORCE_DIR | HITX.CLONE);
          meta.put(p.atkSerial + CLONE_ID, def.poiseMult, def.hitstun);
        }
      }
      // the thrown blades: one hit per target per pass
      if (p.throwLive && (p.throwPhase === 1 || p.throwPhase === 3)) {
        const TH = W.throw, b = TH.box, id = p.throwPhase === 1 ? p.throwOut : p.throwBack, d = p.throwPhase === 1 ? p.throwDir : -p.throwDir;
        hits.hitbox(id, PLAYER_ID, TEAM.PLAYER, Math.round(p.throwX) + b[0], Math.round(p.throwY) + b[1], b[2], b[3], TH.damage,
          d * TH.knock[0], TH.knock[1], T.hitstop[TH.hitstop] ?? 3, TH.flags | HITX.THROW | HITF.FORCE_DIR);
        meta.put(id, TH.poiseMult, TH.hitstun);
      }
      const P = W.plunge;
      if (p.plungePhase === 2) {
        const b = P.box, k = p.plungeFall > T.plunge.bonusIfFallOverTiles ? T.plunge.bonusMult : 1;
        hits.hitbox(p.plungeSerial, PLAYER_ID, TEAM.PLAYER, p.x + 6 + b[0], p.y + 28 + b[1], b[2], b[3], P.damage * k,
          P.knock[0], P.knock[1], T.hitstop[P.hitstop], P.flags);
        meta.put(p.plungeSerial, P.poiseMult, P.hitstun);
      } else if (p.shockLive) {
        const k = p.plungeFall > T.plunge.bonusIfFallOverTiles ? T.plunge.bonusMult : 1;
        hits.hitbox(p.shockSerial, PLAYER_ID, TEAM.PLAYER, p.x + 6 - shockR, p.y + 28 - P.shockH, shockR * 2, P.shockH + 2, P.shockDamage * k,
          P.shockKnock[0], P.shockKnock[1], T.hitstop[P.hitstop], P.shockFlags);
        meta.put(p.shockSerial, P.poiseMult, P.hitstun);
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
    onDealt(p, hit, killed = false) {
      if (hit.attackId === p.atkSerial || hit.attackId === p.atkSerial + CLONE_ID) p.atkHit = true;
      // R10: his own swing killed what he was hitting: the next swing keeps its feet (see the step above)
      if (killed && hit.attackId === p.atkSerial && C.kill?.noStepAfter) p.noStep = true;
      controller.hitLanded(p);
      // R7: an air hit lifts the body (air strings float); the air vault's kick gives the vault back (bounce between targets)
      // R8: a launcher that lands carries the body up after its target while up or attack stays held
      if ((hit.flags & HITX.LAUNCH) && p.grounded && F.launchFollowV > 0 && (input_.down('up') || input_.down('jump'))) {
        p.vy = -F.launchFollowV; p.grounded = false; p.coyote = 0; p.jumping = false; p.airSwings = 0; p.launchRise = true;
        events.emit('player:jump', p.x, p.y);
      }
      if (!p.grounded && (hit.flags & HITX.AIR) && F.airHitHop > 0 && p.plungePhase === 0) {
        if (hit.flags & HITX.SPECIAL) p.airVaults = 0;
        else if (p.vy > -F.airHitHop) p.vy = -F.airHitHop;
      }
      const r = restoreOnDealt(p, hit.damage, FH);
      if (r > 0) events.emit('x:recover', r);
      if ((hit.flags & HITX.PLUNGE) && !(hit.flags & HITX.SHOCK) && p.plungePhase === 2) controller.plungeBounce(p);
    },

    /**
     * Damage the player. @param {any} p @param {number} dmg @param {number} srcX world x the blow came from
     * @param {number} [srcY] @returns {boolean} false: invulnerable (dash, hurt or skill i-frames), god mode or dead
     */
    hurt(p, dmg, srcX, srcY = p.y + 14) {
      if (p.cmb !== true) pc.init(p);
      if (p.dead || god() || controller.invulnerable(p) || p.sysInvulnT > 0) return false;
      if (hooks.incoming) dmg = hooks.incoming(p, dmg, srcX);
      if (!(dmg > 0)) return false;
      // armour: a skill's super armour, or the Millstone's poise during a ground swing's startup / active frames
      const def = DEFS[p.atk];
      const armoured = p.superArmour || (W.armourPoise > 0 && def && def.ground && def.index >= 0 && p.atkPhase <= 2 && (p.armourTaken += dmg) < W.armourPoise);
      if (armoured && p.hp - dmg > 0) {
        p.hurtT1 = p.hurtT0; p.hurtT0 = tickNow; p.hurtTick = tickNow + 1;
        takeDamage(p, dmg, FH);
        events.emit('player:hurt', dmg, Math.round(srcX), Math.round(srcY));
        events.emit('x:armour', p.x + 6, p.y + 14);
        feel(T.hitstop.light, 0, 0, 0);
        if (hooks.onHurt) hooks.onHurt(p, dmg);
        return true;
      }
      const A = C.antiStunlock, eject = tickNow - p.hurtT1 <= A.withinF;   // the third hit inside the window
      if (!controller.hurt(p, srcX, eject ? A.ejectMult : 1)) return false;
      if (eject) p.iframes = Math.round(T.hurtIframes * A.ejectMult);
      p.hurtT1 = p.hurtT0; p.hurtT0 = tickNow; p.hurtTick = tickNow + 1;      // + 1: the tick this hit is first drawn on (header)
      if (p.atk !== 0) end(p, END.HURT);
      p.comboNext = 0; p.atkQueued = false; p.atkState = ''; p.driveT = 0;
      takeDamage(p, dmg, FH);
      events.emit('player:hurt', dmg, Math.round(srcX), Math.round(srcY));
      if (hooks.onHurt) hooks.onHurt(p, dmg);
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
      p.hp = 0; p.fading = 0; p.throwLive = false; p.throwPhase = 0; p.driveT = 0;
      controller.kill(p);
      p.deadTicks = 0;
      events.emit('x:player-dead', p.x + 6, p.y + 28);
    },

    /** Back to life at full (room entry, rebirth). @param {any} p */
    revive(p, hp = p.maxHp) {
      p.dead = false; p.deadTicks = 0; p.hp = hp; p.fading = 0; p.iframes = 0; p.hurtLock = 0; p.atk = 0; p.atkT = 0; p.atkQueued = false;
      p.comboNext = 0; p.comboIdle = 999; p.state = 'idle'; p.driveT = 0; p.sysLock = 0;
    },

    /** current attack definition or null @param {any} p */
    def: (p) => DEFS[p.atk] ?? null,

    /** JSON-safe summary for __game.info() @param {any} p */
    info(p) {
      const d = DEFS[p.atk];
      return {
        weapon: W.id, atk: d ? d.id : '', phase: ['', 'startup', 'active', 'recovery'][p.atkPhase] ?? '', frame: p.atkFrame, t: p.atkT,
        comboNext: p.comboNext, comboIdle: Math.min(999, p.comboIdle), queued: !!p.atkQueued, hit: !!p.atkHit,
        ember: p.ember, fading: Math.round(p.fading * 100) / 100, joss: p.joss, dead: !!p.dead, deadTicks: p.deadTicks,
        iframes: p.iframes, invuln: !!p.invuln, throwLive: !!p.throwLive, mimicLeft: p.mimicLeft,
      };
    },
  };
  return pc;
}
