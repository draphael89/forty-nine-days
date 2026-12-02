// Player movement controller. DOM-free, allocation-free per tick. Owner: PHYS (R3), COMBAT (R4).
// R4 (COMBAT): the attack state machine lives in ./combat.js and wraps this controller. It talks to
// it through body fields only, all optional (a body that never sets them moves exactly as in R3):
//   in:  noMove (no horizontal input), noTurn, noJump, noDash, noPlunge (per-tick locks, set before
//        update), atkState ('' or the animation state an attack shows), inputGap (frozen hitstop
//        ticks since the last sim tick: widens the jump / dash / plunge buffers so a press made
//        during a hitstop is not lost), dead (no input, gravity only, state 'dead')
//   out: didJump / didDash (true on the tick a jump or dash started: combat cancels on them)
//   new: ctl.vault(p, dir) (the Ferry Pole special's launch), ctl.kill(p), hurt(p, srcX, mult)
// R4-fix (COMBAT, combat-feel F9): after a pogo bounce no new plunge starts for T.combat.replungeLockF
//   sim ticks (plungeLock). A down + attack press made inside the lock is remembered (plungeWant) and
//   the dive starts on the first tick after it, if down is still held and the body is still airborne.
// R4-fix (COMBAT, combat-feel F5): a dash pressed while an attack sets noDash is held (dashWant) without ageing
//   and fires on the first tick noDash clears (it used to expire in the 6 f buffer on finisher ticks 3-8).
// R5 (SYSTEMS): `sysLock` (ticks: the body takes no input: Frozen by Frost, asleep from Drowsiness; the systems count
//   it down), DRIVE (`driveT` ticks: vx = driveVx; with driveHoldY vy = driveVy too, else gravity; no input, no jump,
//   no dash: the mask skills' motion, Gore's charge, Stoop's dive, the Gaff's pull), `airDashMax` (Swift Wick adds one)
//   and `iframesAdd` (Link 7: + hurt i-frames). A body that never sets them moves exactly as in R4.
// Implements every movement number in DESIGN_LOCK player.tuning (via ./tuning.js):
//   run accel/decel + air control, jump with variable cut, double jump, rise/fall gravity,
//   max/fast fall, coyote, jump buffer, corner correction, auto-mantle, wall slide/stick/jump,
//   dash (i-frames, cooldown, exit speed, one air dash per airtime, dash corner correction),
//   drop-through, plunge (hover, dive, landing recovery, bounce), hurt knockback + input lock,
//   air stall on hit, stillness and let-go detection.
//
// Contract (docs/ARCHITECTURE.md §7.2):
//   createPlayerController(tuning) -> { update(body, input, map, dt, events), ... }
//   body = Mover (src/engine/phys/mover.js) + PlayerFields. createPlayerBody() makes one;
//   update() also fills any missing field on first use, so the R3 game.js spawnPlayer() works.
//   game.js decrements body.iframes (hurt i-frames); this controller never does.
//
// Tick order (pinned by tools/checks/phys.mjs against the DERIVED jump numbers):
//   timers -> dash / plunge -> horizontal accel -> jump (ground > wall > double) -> jump cut
//   -> gravity -> wall slide / fall caps -> moveX (auto-mantle while rising) -> moveY (corner
//   correction) -> contacts -> state.
// "Release at fN" in DESIGN_LOCK means: the jump tick is tick 1 and the button is first seen up
// on tick N (the cut applies before that tick's gravity). f1 = a buffered jump whose button was
// already released when it fired.
//
// Events (core/events.js names; positional args):
//   player:jump x y · player:double-jump x y · player:wall-jump x y dir · player:wall-slide x y dir
//   (on slide start) · player:dash x y dir · player:drop x y · player:land x y vyAtImpact
//   x:plunge x y (dive starts) · x:plunge-land x y fallTiles · x:mantle x y px

import { approach } from '../../engine/core/math.js';
import { Mover } from '../../engine/phys/mover.js';
import { TUNING } from './tuning.js';

/** State names the animator reads (body.state). */
export const STATES = Object.freeze([
  'idle', 'run', 'skid', 'rise', 'apex', 'fall', 'land', 'land_heavy', 'wallslide', 'walljump',
  'doublejump', 'dash', 'plunge', 'plunge_land', 'hurt', 'stillness', 'let_go',
]);

/** Ticks a one-shot state shows before the physics state takes over (clip lengths, DESIGN_LOCK player.animations). */
const ONE_SHOT = Object.freeze({ land: 10, land_heavy: 18, walljump: 7, doublejump: 13 });

/** Fields this controller keeps on the body (in addition to the Mover's). */
const DEFAULT_FIELDS = Object.freeze({
  facing: 1, coyote: 0, jumping: false, landed: false, state: 'idle', prevState: 'idle', stateTicks: 0,
  hp: TUNING.maxHp, maxHp: TUNING.maxHp, iframes: 0, prevX: 0, prevY: 0,
  dashTicks: 0, dashFrame: 0, dashDir: 1, dashCooldown: 0, airDashes: TUNING.airDashes, invuln: false,
  doubleJumps: 1, wallSliding: false, wallDir: 0, wallStickT: 0, wallJumpLock: 0, wallJumpDir: 0,
  hurtLock: 0, plungePhase: 0, plungeTicks: 0, plungeStartY: 0, landTicks: 0, landHeavy: false,
  oneShot: '', oneShotTicks: 0, stillTicks: 0, stillness: 0, airStallUsed: false, onHazard: false,
  lastJump: '', mantled: 0, airTicks: 0, topY: 0, fallPx: 0, ctl: true,
  // R4 combat seam (see the header)
  noMove: false, noTurn: false, noJump: false, noDash: false, noPlunge: false, atkState: '', inputGap: 0,
  didJump: false, didDash: false, vaultLock: 0, dead: false,
  plungeLock: 0, plungeWant: false, dashWant: 0,
  // R5 systems seam (see the header)
  sysLock: 0, driveT: 0, driveVx: 0, driveVy: 0, driveHoldY: false, iframesAdd: 0,
});

/**
 * Make a player body: a 12x28 Mover (DESIGN_LOCK player.collision_box_px) with feet at (fx, feetY).
 * @param {number} fx feet centre x @param {number} feetY @param {typeof TUNING} [T]
 */
export function createPlayerBody(fx, feetY, T = TUNING) {
  const b = /** @type {any} */ (new Mover({ x: Math.round(fx - 6), y: Math.round(feetY - 28), w: 12, h: 28 }));
  initPlayerFields(b, T);
  b.prevX = b.x; b.prevY = b.y;
  return b;
}

/** Fill missing controller fields on a body (idempotent). @param {any} b @param {typeof TUNING} [T] */
export function initPlayerFields(b, T = TUNING) {
  for (const k in DEFAULT_FIELDS) if (b[k] === undefined) b[k] = /** @type {any} */ (DEFAULT_FIELDS)[k];
  if (b.maxHp === undefined) b.maxHp = T.maxHp;
  if (b.airDashMax === undefined) b.airDashMax = T.airDashes;
  b.ctl = true;
  return b;
}

/**
 * Complete a tuning object: missing keys come from ./tuning.js (so a partial object such as the
 * R3 placeholder TUNING in scenes/play.js works); the placeholder name `cornerNudge` maps to
 * `cornerCorrection`. Given values win.
 * @param {Partial<typeof TUNING> & { cornerNudge?: number }} [given]
 * @returns {typeof TUNING}
 */
export function resolveTuning(given) {
  if (!given || given === TUNING) return TUNING;
  const t = /** @type {any} */ ({ ...TUNING, ...given });
  if (given.cornerCorrection === undefined && given.cornerNudge !== undefined) t.cornerCorrection = given.cornerNudge;
  for (const k of ['plunge', 'stillness', 'hitstop', 'shake', 'camera']) t[k] = { ...TUNING[k], ...(given[k] ?? {}) };
  return t;
}

/**
 * @param {Partial<typeof TUNING>} [tuning] full or partial tuning (see resolveTuning)
 * @param {{ plunge?: boolean }} [opts] plunge: allow down+attack in the air (default true)
 */
export function createPlayerController(tuning = TUNING, opts = {}) {
  const T = resolveTuning(tuning);
  const allowPlunge = opts.plunge ?? true;
  const dashSpeed = T.dashDistance * 60 / T.dashDuration;
  const bounceV = Math.sqrt(2 * T.gravityRise * T.plunge.bounceOnHitPx);
  // Vault (Ferry Pole special): v0 for the locked height under the rise gravity; the forward speed
  // covers the same distance by the apex (tools/checks/combat.mjs simulates both)
  const V = T.combat.vault;
  // (+ half a tick of gravity: the 60 Hz step applies gravity before it moves the body)
  const vaultV0 = Math.sqrt(2 * T.gravityRise * V.heightPx) + T.gravityRise / 120;
  const vaultLockF = Math.ceil((vaultV0 / T.gravityRise) * 60), vaultVx = V.forwardPx * 60 / vaultLockF;
  // R7: the air vault (the special in the air) and the jump-feel numbers
  const AV = T.combat.airVault ?? V, JF = T.jumpFeel ?? { hangV: 0, hangMult: 1, dashJumpKeep: 0, dashJumpFromF: 99, airOverDecel: 0 };
  const airVaultV0 = Math.sqrt(2 * T.gravityRise * AV.heightPx) + T.gravityRise / 120;
  const airVaultLockF = Math.ceil((airVaultV0 / T.gravityRise) * 60), airVaultVx = AV.forwardPx * 60 / airVaultLockF;

  function setState(p, s) {
    if (p.state !== s) { p.prevState = p.state; p.state = s; p.stateTicks = 0; }
  }

  const ctl = {
    T,
    /**
     * One 60 Hz tick.
     * @param {any} p body (Mover + PlayerFields)
     * @param {any} input core/input.js (axisX, down, pressed, buffered, consume)
     * @param {import('../../engine/phys/tilemap.js').Tilemap} map
     * @param {number} dt
     * @param {{ emit: (type: string, a?: any, b?: any, c?: any, d?: any) => void }} events
     */
    update(p, input, map, dt, events) {
      if (p.ctl !== true) initPlayerFields(p, T);
      p.stateTicks++;
      if (p.dashCooldown > 0) p.dashCooldown--;
      if (p.wallJumpLock > 0) p.wallJumpLock--;
      if (p.hurtLock > 0) p.hurtLock--;
      if (p.landTicks > 0) p.landTicks--;
      if (p.oneShotTicks > 0 && --p.oneShotTicks === 0) p.oneShot = '';
      if (p.vaultLock > 0) p.vaultLock--;
      if (p.plungeLock > 0) p.plungeLock--;
      p.didJump = false; p.didDash = false;
      const gap = p.inputGap > 0 ? p.inputGap : 0;
      const wasGrounded = p.grounded;
      const locked = p.hurtLock > 0 || p.plungePhase === 3 || p.dead || p.sysLock > 0;
      let ax = locked || p.noMove ? 0 : input.axisX();
      const downHeld = !locked && input.down('down');

      // coyote + 1: the counter is decremented on the first airborne tick BEFORE the jump test, so
      // airborne ticks 1..T.coyote (6) may ground-jump and tick 7 may not (R3 fix; tools/checks/phys.mjs 'coyote')
      if (wasGrounded) { p.coyote = T.coyote + 1; p.airDashes = p.airDashMax ?? T.airDashes; p.doubleJumps = 1; p.airStallUsed = false; p.airTicks = 0; p.topY = p.y; }
      else { if (p.coyote > 0) p.coyote--; p.airTicks++; if (p.y < p.topY) p.topY = p.y; }

      // ---- R5 drive (mask skills): the systems own the motion, the controller only moves and collides ----
      if (p.driveT > 0 && !p.dead) {
        p.driveT--;
        p.vx = p.driveVx;
        if (p.driveHoldY) p.vy = p.driveVy;
        else { p.vy += (p.vy < 0 ? T.gravityRise : T.gravityFall) * dt; if (p.vy > T.maxFall) p.vy = T.maxFall; }
        p.dashTicks = 0; p.wallSliding = false; p.jumping = false; p.invuln = false;
        moveBody(p, map, dt, 0);
        if (p.hitX !== 0) p.driveVx = 0;
        finish(p, map, events, wasGrounded, dt, false);
        updateState(p, 0, false, input);
        return;
      }

      // ---- plunge (down + attack in the air): hover, dive, landing recovery --------------------
      if (wasGrounded || locked || !downHeld) p.plungeWant = false;
      const canPlunge = p.plungePhase === 0 && allowPlunge && !p.noPlunge && !wasGrounded && !locked && p.dashTicks === 0 && downHeld;
      // a press inside the re-plunge lock is kept (plungeWant) and dives on the first tick after the lock
      if (canPlunge && (input.pressed('attack') || (gap > 0 && input.buffered('attack', gap)))) p.plungeWant = true;
      if (canPlunge && p.plungeWant && !(p.plungeLock > 0)) {
        p.plungeWant = false;
        p.vaultLock = 0;
        p.plungePhase = 1; p.plungeTicks = T.plunge.hoverF; p.vx = 0; p.vy = 0; p.jumping = false;
        p.wallSliding = false;
      }
      if (p.plungePhase === 1) {
        p.vx = 0; p.vy = 0;
        if (--p.plungeTicks <= 0) { p.plungePhase = 2; p.plungeStartY = p.y; events.emit('x:plunge', p.x, p.y); }
        finish(p, map, events, wasGrounded, dt, false);
        return;
      }
      if (p.plungePhase === 2) {
        p.vx = 0; p.vy = T.plunge.speed;
        moveBody(p, map, dt, 0);
        if (p.hitY > 0) {
          const tiles = (p.y - p.plungeStartY) / 16;
          p.plungePhase = 3; p.plungeTicks = T.plunge.landingRecoveryF;
          events.emit('player:land', p.x, p.y, T.plunge.speed);
          events.emit('x:plunge-land', p.x, p.y, tiles);
          p.vy = 0;
        }
        finish(p, map, events, wasGrounded, dt, true);
        return;
      }
      if (p.plungePhase === 3) {
        p.vx = 0;
        if (--p.plungeTicks <= 0) p.plungePhase = 0;
      }

      // ---- R7 dash-jump: a jump during a GROUND dash ends it and carries most of its speed into the air ----
      if (p.dashTicks > 0 && wasGrounded && !locked && !p.noJump && p.dashFrame >= JF.dashJumpFromF && JF.dashJumpKeep > 0 && input.buffered('jump', T.buffer + gap)) {
        input.consume('jump');
        p.dashTicks = 0; p.dashCooldown = T.dashCooldown; p.invuln = false; p.dashFrame = 0;
        p.vx = p.dashDir * dashSpeed * JF.dashJumpKeep; p.vy = -T.jumpV0;
        p.jumping = true; p.coyote = 0; p.didJump = true; p.lastJump = 'dash';
        events.emit('player:jump', p.x, p.y); events.emit('x:dash-jump', p.x, p.y, p.dashDir);
      }
      // ---- dash ---------------------------------------------------------------------------------
      const dashPress = input.buffered('dash', T.buffer + gap);
      if (locked) p.dashWant = 0;
      else if (p.noDash) { if (dashPress) p.dashWant = (T.combat.dashHoldF ?? 0) + 1; }   // held while the attack forbids it
      else if (p.dashWant > 0) p.dashWant--;                                              // allowed again: it ages like a buffered press
      if (p.dashTicks === 0 && !locked && !p.noDash && p.dashCooldown === 0 && (dashPress || p.dashWant > 0) && (wasGrounded || p.airDashes > 0)) {
        input.consume('dash'); p.dashWant = 0;
        p.didDash = true; p.vaultLock = 0;
        p.dashDir = ax !== 0 ? ax : p.facing; p.facing = p.dashDir;
        p.dashTicks = T.dashDuration; p.dashFrame = 0;
        if (!wasGrounded) p.airDashes--;
        p.jumping = false; p.wallSliding = false; p.wallJumpLock = 0;
        events.emit('player:dash', p.x, p.y, p.dashDir);
      }
      if (p.dashTicks > 0) {
        p.dashFrame++; p.dashTicks--;
        p.invuln = p.dashFrame >= T.dashIframes[0] && p.dashFrame <= T.dashIframes[1];
        p.vx = p.dashDir * dashSpeed; p.vy = 0;
        p.ry = 0;
        const blocked = p.moveX(map, p.vx * dt, T.cornerCorrection, T.cornerCorrection);
        if (blocked) p.dashTicks = 0;
        if (p.dashTicks === 0) endDash(p);
        p.contacts(map);
        if (!wasGrounded && p.grounded) landOn(p, events, 0);
        p.landed = !wasGrounded && p.grounded;
        p.onHazard = map.hazardTouch(p.x, p.y, p.w, p.h);
        updateState(p, 0, false, input);
        return;
      }
      p.invuln = false;

      // ---- horizontal -----------------------------------------------------------------------------
      if (p.wallJumpLock > 0) ax = p.wallJumpDir;
      if (ax !== 0 && !p.noTurn && p.wallJumpLock === 0 && p.hurtLock === 0) p.facing = ax;
      const mult = wasGrounded ? 1 : T.airControl;
      if (p.hurtLock > 0) {
        if (wasGrounded) p.vx = approach(p.vx, 0, T.groundDecel * dt);
      } else if (p.vaultLock > 0) {
        // vault flight: the launch speed is held until the apex, then air control takes over
      } else if (ax !== 0) {
        const reversing = p.vx !== 0 && Math.sign(p.vx) !== ax;
        const over = Math.abs(p.vx) > T.runSpeed && Math.sign(p.vx) === ax;
        // R7: carried speed (a dash-jump, a vault) bleeds off slowly in the air while the direction is held
        if (over && !wasGrounded && JF.airOverDecel > 0) p.vx = approach(p.vx, ax * T.runSpeed, JF.airOverDecel * dt);
        else p.vx = approach(p.vx, ax * T.runSpeed, (reversing || over ? T.groundDecel : T.groundAccel) * mult * dt);
      } else p.vx = approach(p.vx, 0, T.groundDecel * mult * dt);

      // ---- wall contact (slide / stick) -------------------------------------------------------------
      if (!wasGrounded && p.plungePhase === 0) {
        const wl = p.wallAt(map, -1, 1), wr = p.wallAt(map, 1, 1);
        if (p.wallSliding) {
          const still = p.wallDir < 0 ? wl : wr;
          if (!still) p.wallSliding = false;
          else if (ax === p.wallDir) p.wallStickT = 0;
          else if (++p.wallStickT > T.wallStick) p.wallSliding = false;
          else p.vx = 0; // stuck: pressing away does not peel off for wallStick ticks
        } else if (p.vy >= 0 && ax !== 0 && (ax < 0 ? wl : wr)) {
          p.wallSliding = true; p.wallDir = ax; p.wallStickT = 0;
          p.doubleJumps = 1;
          events.emit('player:wall-slide', p.x, p.y, ax);
        }
      } else p.wallSliding = false;

      // ---- jump: ground (coyote) > drop-through > wall > double ---------------------------------------
      if (!locked && !p.noJump && input.buffered('jump', T.buffer + gap)) {
        if (p.coyote > 0) {
          input.consume('jump');
          p.didJump = true;
          if (downHeld && wasGrounded && p.onOneWay) {
            p.dropThrough = T.dropThrough; p.coyote = 0; // the mover ignores one-ways while dropThrough > 0
            events.emit('player:drop', p.x, p.y);
          } else {
            // lift: the platform's velocity this tick if still riding, else the remembered one
            const lvx = p.riding ? p.riding.vx : p.liftVx, lvy = p.riding ? p.riding.vy : p.liftVy;
            p.vy = -T.jumpV0 + Math.min(0, lvy); p.vx += lvx;
            p.jumping = true; p.coyote = 0; p.lastJump = 'ground';
            events.emit('player:jump', p.x, p.y);
          }
        } else {
          let wd = 0;
          if (p.wallSliding) wd = p.wallDir;
          else if (ax !== 0 && p.wallAt(map, ax, T.wallSense)) wd = ax;
          else if (p.wallAt(map, p.facing, T.wallSense)) wd = p.facing;
          else if (p.wallAt(map, -p.facing, T.wallSense)) wd = -p.facing;
          if (wd !== 0) {
            input.consume('jump');
            p.didJump = true; p.vaultLock = 0;
            const away = -wd;
            p.vx = away * T.wallJumpVx; p.vy = -T.wallJumpVy;
            p.wallJumpLock = T.wallJumpLock; p.wallJumpDir = away; p.facing = away;
            p.wallSliding = false; p.jumping = true; p.doubleJumps = 1; p.lastJump = 'wall';
            p.oneShot = 'walljump'; p.oneShotTicks = ONE_SHOT.walljump;
            events.emit('player:wall-jump', p.x, p.y, away);
          } else if (p.doubleJumps > 0) {
            input.consume('jump');
            p.didJump = true; p.vaultLock = 0;
            p.doubleJumps--;
            p.vy = -T.doubleJumpV0; p.jumping = true; p.lastJump = 'double';
            p.oneShot = 'doublejump'; p.oneShotTicks = ONE_SHOT.doublejump;
            events.emit('player:double-jump', p.x, p.y);
          }
        }
      }
      // variable jump cut (before gravity; see header)
      if (p.jumping && p.vy < 0 && !input.down('jump')) { p.vy *= T.jumpCut; p.jumping = false; }
      if (p.vy >= 0) p.jumping = false;

      // ---- gravity and caps ------------------------------------------------------------------------------
      // R7 apex hang: lighter gravity around the top of a HELD jump (more air time to aim, the same rise)
      const hang = !wasGrounded && JF.hangMult < 1 && Math.abs(p.vy) < JF.hangV && input.down('jump') && !p.wallSliding ? JF.hangMult : 1;
      p.vy += (p.vy < 0 ? T.gravityRise : T.gravityFall) * hang * dt;
      if (p.wallSliding) { if (p.vy > T.wallSlideSpeed) p.vy = T.wallSlideSpeed; }
      else { const cap = downHeld ? T.fastFall : T.maxFall; if (p.vy > cap) p.vy = cap; }

      moveBody(p, map, dt, !wasGrounded && p.vy < 0 ? T.autoMantle : 0);
      if (p.mantled > 0) events.emit('x:mantle', p.x, p.y, p.mantled);
      finish(p, map, events, wasGrounded, dt, false);
      updateState(p, ax, downHeld, input);
    },

    /**
     * Take a hit: knockback away from srcX, input lock, hurt i-frames. Returns false if the body is
     * invulnerable (dash i-frames or hurt i-frames).
     * @param {any} p @param {number} srcX
     */
    hurt(p, srcX, mult = 1) {
      if (p.ctl !== true) initPlayerFields(p, T);
      if (p.invuln || p.iframes > 0) return false;
      const dir = p.x + p.w / 2 >= srcX ? 1 : -1;
      p.vx = dir * T.hurtKnockback[0] * mult; p.vy = -T.hurtKnockback[1] * mult;
      p.hurtLock = T.hurtInputLock; p.iframes = T.hurtIframes + (p.iframesAdd | 0);
      p.dashTicks = 0; p.plungePhase = 0; p.wallSliding = false; p.jumping = false; p.vaultLock = 0; p.plungeWant = false;
      setState(p, 'hurt');
      return true;
    },
    /** The player's attack landed: refill the air dash, and stall the fall once per airtime. @param {any} p */
    hitLanded(p) {
      p.airDashes = p.airDashMax ?? T.airDashes;
      if (T.airStallOnHit && !p.grounded && !p.airStallUsed) { p.airStallUsed = true; if (p.vy > 0) p.vy = 0; }
    },
    /** A plunge hit something: bounce up bounceOnHitPx and end the dive. @param {any} p */
    plungeBounce(p) { p.plungePhase = 0; p.vy = -bounceV; p.jumping = false; p.plungeLock = T.combat.replungeLockF ?? 0; p.plungeWant = false; },
    /** is the body invulnerable this tick (dash or hurt i-frames) @param {any} p */
    invulnerable(p) { return !!p.invuln || p.iframes > 0; },
    /**
     * Vault launch (Ferry Pole special): up T.combat.vault.heightPx and forward the same by the apex.
     * Not a jump (p.jumping stays false, so releasing jump never cuts it).
     * @param {any} p @param {number} dir -1 | 1
     */
    vault(p, dir, air = false) {
      if (air) { p.vy = -airVaultV0; p.vx = dir * airVaultVx; p.vaultLock = airVaultLockF; p.facing = dir; p.doubleJumps = Math.max(p.doubleJumps, 0); }
      else { p.vy = -vaultV0; p.vx = dir * vaultVx; p.vaultLock = vaultLockF; p.facing = dir; }
      p.jumping = false; p.coyote = 0; p.wallSliding = false; p.ry = 0;
    },
    /** vault numbers the check simulates against @returns {{ v0: number, vx: number, lockF: number }} */
    vaultInfo: () => ({ v0: vaultV0, vx: vaultVx, lockF: vaultLockF }),
    /** 0 HP: no more input; the body falls and settles, state 'dead'. @param {any} p */
    kill(p) {
      p.dead = true; p.dashTicks = 0; p.plungePhase = 0; p.wallSliding = false; p.jumping = false; p.invuln = false;
      p.vaultLock = 0; p.atkState = ''; p.driveT = 0; p.sysLock = 0;
      setState(p, 'dead');
    },
  };

  function endDash(p) {
    p.vx *= T.dashExitKeep; p.dashCooldown = T.dashCooldown; p.invuln = false; p.dashFrame = 0;
  }

  /** @param {any} p @param {number} mantleUp */
  function moveBody(p, map, dt, mantleUp) {
    p.mantled = 0;
    if (p.moveX(map, p.vx * dt, mantleUp, 0)) p.vx = 0;
    else if (p.nudgedY > 0) p.mantled = p.nudgedY;
    if (p.moveY(map, p.vy * dt, T.cornerCorrection, p.facing)) {
      if (p.hitY < 0) { p.vy = 0; p.jumping = false; }
    }
  }

  function landOn(p, events, vy) {
    p.airDashes = p.airDashMax ?? T.airDashes; p.doubleJumps = 1; p.airStallUsed = false; p.wallSliding = false; p.vaultLock = 0;
    p.fallPx = p.y - p.topY;
    p.landHeavy = p.fallPx >= T.landHeavyFall;
    p.landTicks = p.landHeavy ? ONE_SHOT.land_heavy : ONE_SHOT.land;
    p.oneShot = ''; p.oneShotTicks = 0;
    events.emit('player:land', p.x, p.y, vy);
  }

  function finish(p, map, events, wasGrounded, dt, plunging) {
    const vyImpact = p.vy;
    if (p.dropThrough > 0) p.dropThrough--;
    p.contacts(map);
    if (!wasGrounded && p.grounded && !plunging) landOn(p, events, Math.max(0, vyImpact));
    if (p.grounded && p.vy > 0) { p.vy = 0; p.ry = 0; }
    p.landed = !wasGrounded && p.grounded;
    p.onHazard = map.hazardTouch(p.x, p.y, p.w, p.h);
    if (p.plungePhase === 1 || p.plungePhase === 2) setState(p, 'plunge');
    else if (p.plungePhase === 3) setState(p, 'plunge_land');
  }

  /** @param {any} p @param {number} ax @param {boolean} downHeld @param {any} input */
  function updateState(p, ax, downHeld, input) {
    if (p.dead) { setState(p, 'dead'); return; }
    if (p.dashTicks > 0) { setState(p, 'dash'); return; }
    if (p.plungePhase !== 0) return;
    if (p.hurtLock > 0) { setState(p, 'hurt'); return; }
    if (p.atkState) { setState(p, p.atkState); return; }
    if (p.grounded) {
      const slow = Math.abs(p.vx) <= T.stillness.maxSpeed;
      if (downHeld && slow && input.down('interact')) { p.stillTicks = 0; p.stillness = 0; setState(p, 'let_go'); return; }
      if (downHeld && slow && ax === 0) p.stillTicks++; else { p.stillTicks = 0; p.stillness = 0; }
      if (p.stillTicks >= T.stillness.holdDownF) {
        p.stillness = Math.min(1, (p.stillTicks - T.stillness.holdDownF) / T.stillness.revealGrowF);
        setState(p, 'stillness'); return;
      }
      if (p.landTicks > 0 && ax === 0) { setState(p, p.landHeavy ? 'land_heavy' : 'land'); return; }
      if (Math.abs(p.vx) > 30 && (ax === 0 || Math.sign(ax) !== Math.sign(p.vx))) { setState(p, 'skid'); return; }
      setState(p, Math.abs(p.vx) > 1 ? 'run' : 'idle');
      return;
    }
    p.stillTicks = 0; p.stillness = 0;
    if (p.wallSliding) { setState(p, 'wallslide'); return; }
    if (p.oneShot !== '') { setState(p, p.oneShot); return; }
    setState(p, p.vy < -T.apexBand ? 'rise' : p.vy > T.apexBand ? 'fall' : 'apex');
  }

  return ctl;
}
