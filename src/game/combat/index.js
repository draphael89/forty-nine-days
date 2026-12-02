// The combat kit: one object a play scene builds and calls three times a tick. It owns the shared
// hit system (phys/hitbox.js), the player's attack machine (src/game/player/combat.js), crit and
// plunge-bonus rolls, the attacker-side results of a hit (hitstop and shake tiers, recovery health,
// pogo, air stall, 'hit' events), kit-made targets (the training dummy) and Joss drops.
// DOM-free, allocation-free per tick, no module-level state. Owner: COMBAT (R4).
//
// WIRING (what tools/fixtures/combat-test.html does; play.js needs the same calls)
//   const kit = createCombatKit({ events, controller, seed, god: () => god });
//   const feel = attachFeel({ events, loop, camera: () => camera });          // hitstop / shake bridge (feel.js)
//   const enemies = createEnemySystem({ events, hits: kit.hits,              // src/game/enemies shares kit.hits
//                     onDropJoss: (x, y, n, id) => { kit.joss.drop(x, y, n, id); return true; } });
//   on room enter:  kit.reset(roomSeed); kit.initPlayer(player);
//   per sim tick (update, never frozen):
//     kit.update(player, input, map, dt, tick);      // INSTEAD of controller.update(...): attacks + movement
//     enemies.update(dt, tick, { map, player });
//     kit.submit(player);                            // hits.beginTick() + player boxes + kit targets
//     enemies.submit(kit.hits);
//     kit.resolve(player);                           // hits.resolve(), damage both ways, ONE 'hitstop' + ONE 'shake'
//     enemies.afterResolve(kit.hits);
//     if (player.iframes > 0) player.iframes--;      // unchanged R3 contract: the scene counts hurt i-frames down
//   hazards / pits:  kit.hurtPlayer(player, 10, srcX, srcY)   // instead of controller.hurt + hp arithmetic
//   heart-light:     renderer.addLight(kit.heartLight(player, lightRecord, cx, cy))
// The fixed order (player boxes, then kit targets by id, then enemies by id; the hit system sorts
// hitboxes by attack id and hurtboxes by owner id) makes the hit order deterministic.
//
// HIT PIPELINE for one overlap, in order:
//   1. hits.canHit  (this file)   dead / dying / invuln / i-frames / god -> no hit, the swing may still
//                                 connect later. For a PLAYER attack the hit record is finalised here:
//                                 crit (x TUNING.crit.mult, flag HITF.CRIT, hitstop tier 10).
//   2. target.onHit(hit)          the target applies damage and writes the real amount back (target.js contract);
//                                 a target that blocks writes damage 0, hit.blocked = true and may set hit.hitstop
//   3. hits.onHit   (this file)   attacker side: hitstop + shake + kick requests (largest of the tick wins),
//                                 'hit' (attackerId, targetId, damage, flags), 'x:hit-fx' (x, y, flags, dir),
//                                 'x:dmg' (x, y, damage, flags: the damage number), recovery health,
//                                 air stall + dash refill, plunge pogo.
// KICK (R4-fix, TUNING.combat.kick; combat-feel F6): every hit that deals damage pushes the camera along the
//   blow: light 2 px, finisher / crit / vault 4 px, a plunge's direct hit 3 px DOWN; being hurt 3 px away from
//   the blow (6 on the lethal one). ONE 'kick' (dx, dy) per tick: the largest by |dx| + |dy|.
// HITSTOP TIERS (DESIGN_LOCK player.tuning.hitstop_f): light 3, finisher 6, heavy / plunge 8, crit or
//   elite kill 10, player hurt 8. SHAKE (shake_trauma): light 0, finisher 0.5, heavy 0.65, hurt 0.7.
// CRIT: decided by hash(seed, swing count, target id), never by draw order (crit.base_chance 0.05).
// R5 (SYSTEMS): the kit builds the systems runtime (src/game/systems/runtime.js) as kit.systems: the modifier record
//   (boons, keepsake, lamps, links, vows), statuses and procs, masks (skill1 = the worn mask's skill, skill2 = swap +
//   swap strike), afflictions, Stillness and Let Go. Step 1 of the pipeline (canHit) runs sys.outgoing (crit + Mark,
//   Shatter, the damage modifiers), step 3 runs sys.dealt (the slot's statuses). The hit system's beginTick / hurtbox are
//   wrapped so the systems know every ENEMY hurtbox of the tick (kit.systems.registry). A play scene makes ONE more call:
//   kit.systems.enterRoom({ run, meta, room, baked, seed, dropBait }) after kit.reset (docs/contract-requests.md).
//   kit.setWeapon(p, id) changes the weapon; kit.wear(p, maskId) puts a mask on.

import { createHitSystem, TEAM, HITF } from '../../engine/phys/hitbox.js';
import { hash3 } from '../../engine/core/rng.js';
import { createPlayerCombat, PLAYER_ID } from '../player/combat.js';
import { FERRY_POLE, HITX, WEAPONS } from './weapons.js';
import { createSystems } from '../systems/runtime.js';
import { strike, stepTarget } from './target.js';
import { createJoss } from './joss.js';
import { heartLight } from './health.js';
import { flashAmt } from './poise.js';
import { falseJoss, CRAVING } from '../systems/afflictions.js';

export { PLAYER_ID, COMBAT_STATES, END } from '../player/combat.js';
export { FERRY_POLE, SICKLE_MOONS, MILLSTONE, WEAPONS, WEAPON_IDS, WEAPON_SOURCE, ATK, ATK_NAME, HITX, HAND, ARC_INNER, sectorBox, arcAngle, defsOf } from './weapons.js';
export { attachFeel } from './feel.js';
export { HEART_LIGHT, heartRadius, heartLight, takeDamage, tickFading, restoreOnDealt } from './health.js';
export { REACT, POISE, applyPoise, decayPoise, startKnock, stepKnock, flashAmt } from './poise.js';
export { createTarget, strike, stepTarget } from './target.js';
export { createJoss } from './joss.js';

/**
 * @param {{ events: any, controller: any, seed?: number, weapon?: typeof FERRY_POLE, god?: () => boolean,
 *           critChance?: number | null,
 *           beforePlayerHurt?: (hit: any, player: any) => number | void }} o
 *   critChance: null = TUNING.crit.baseChance. beforePlayerHurt: return the damage an enemy hit deals
 *   (0 = none, e.g. the Needle-Neck's Joss theft via enemies.attackInfo(hit.attackId)).
 */
export function createCombatKit(o) {
  const { events, controller } = o;
  const T = controller.T;
  const god = o.god ?? (() => false);
  const hits = createHitSystem({ events: null });
  const joss = createJoss({ events, seed: o.seed ?? 1 });
  /** @type {any[]} kit-made targets, kept in id order */
  const targets = [];
  /** @type {any} */ let player = null;
  let tick = 0, seed = (o.seed ?? 1) >>> 0, stopReq = 0, traumaReq = 0, kickXReq = 0, kickYReq = 0, resolving = false;
  const K = T.combat.kick;
  const stats = { hits: 0, damage: 0, crits: 0, kills: 0, lastStop: 0, lastTrauma: 0, hurts: 0, kicks: 0, lastKickX: 0, lastKickY: 0, blocks: 0 };

  /** largest-only feel requests; outside resolve() they go out at once (the sinks keep the max anyway) */
  function feel(stop, trauma, kx = 0, ky = 0) {
    if (resolving) {
      if (stop > stopReq) stopReq = stop; if (trauma > traumaReq) traumaReq = trauma;
      if (Math.abs(kx) + Math.abs(ky) > Math.abs(kickXReq) + Math.abs(kickYReq)) { kickXReq = kx; kickYReq = ky; }
      return;
    }
    if (stop > 0) { stats.lastStop = stop; events.emit('hitstop', stop); }
    if (trauma > 0) { stats.lastTrauma = trauma; events.emit('shake', trauma); }
    if (kx !== 0 || ky !== 0) { stats.lastKickX = kx; stats.lastKickY = ky; stats.kicks++; events.emit('kick', kx, ky); }
  }

  /** @type {any} */ let pc = null;
  let inTick = false;
  const sys = createSystems({ events, T, hits, controller, seed, critChance: () => kit.critChance ?? T.crit.baseChance,
    player: () => player, pc: () => pc, resolving: () => resolving, stats });
  pc = createPlayerCombat({ controller, events, hits, weapon: o.weapon ?? FERRY_POLE, feel, god, M: sys.M,
    hooks: { incoming: (p, d) => sys.incoming(p, d), onHurt: (p, d) => sys.onHurt(p, d), started: (p, def) => sys.started(p, def) } });
  const cx = { tick: 0, events, seed, poiseMult: 1, hitstun: 14, dropJoss: (x, y, n, id) => joss.drop(x, y, n, id) };
  // the systems' registry: every ENEMY hurtbox of the tick (kit targets and the enemy system both submit through these)
  const beginTick0 = hits.beginTick, hurtbox0 = hits.hurtbox;
  hits.beginTick = () => { sys.regClear(); beginTick0(); };
  hits.hurtbox = (owner, team, x, y, w, h, target = null) => { if (team === TEAM.ENEMY) sys.regAdd(target, owner, x, y, w, h); return hurtbox0(owner, team, x, y, w, h, target); };
  // joss: income modifiers, Craving's false motes
  joss.income = (n) => sys.jossIncome(n, true);
  joss.isFalse = (id, k) => sys.has('craving') && falseJoss(seed, id, k);
  joss.onFalse = (x, y) => { sys.stats.falseJoss++; events.emit('x:false-joss', Math.round(x), Math.round(y)); events.emit('sfx', 'false_joss', Math.round(x), Math.round(y)); if (player) kit.hurtPlayer(player, CRAVING.false_joss_damage, x, y); };
  events.on('kill', (id, x, y) => { if (inTick) sys.onKill(id, x, y); });

  hits.canHit = (t, hit) => {
    hit.blocked = false;                                    // the hit record is reused: a target sets this when it blocks
    hit.poiseMult = 1;
    if (!t || t.dead || t.dying || t.invuln || t.iframes > 0) return false;
    if (t === player && (god() || player.sysInvulnT > 0)) return false;
    // a PLAYER hit: every outgoing modifier and the crit roll (src/game/systems/runtime.js outgoing)
    if (hit.attackerId === PLAYER_ID && player) sys.outgoing(t, hit);
    return true;
  };

  hits.onHit = (hit) => {
    if (hit.attackerId !== PLAYER_ID || !player || hit.target === player) return;
    const dmg = hit.damage;
    if (!(dmg > 0)) {                                       // no damage: the target said so
      // R4-fix (combat-feel F8): a target that BLOCKS (hit.blocked, e.g. the Bone Broker's abacus) may ask for a short
      // stop; the attacker's string ends and the body recoils a few px (player/combat.js onBlocked). No shake, no kick.
      if (hit.blocked) { stats.blocks++; feel(hit.hitstop > 0 ? hit.hitstop : 0, 0); pc.onBlocked(player); }
      return;
    }
    const tg = hit.target, killed = !!tg && tg.hp <= 0;
    let stop = hit.hitstop;
    if (killed) { stats.kills++; if (tg.elite && stop < T.hitstop.critParryEliteKill) stop = T.hitstop.critParryEliteKill; }
    const f = hit.flags;
    if (f & HITF.CRIT) stats.crits++;
    const dir = Math.sign(hit.knockX) || player.facing;
    const dive = (f & HITX.PLUNGE) !== 0 && !(f & HITX.SHOCK);
    const big = (f & (HITF.HEAVY | HITF.FINISHER | HITF.CRIT)) !== 0;
    feel(stop, (f & HITF.HEAVY) ? T.shake.heavy : (f & (HITF.FINISHER | HITF.CRIT)) ? T.shake.finisher : T.shake.light,
      dive ? 0 : dir * (big ? K.finisher : K.light), dive ? K.plunge : 0);
    stats.hits++; stats.damage += dmg;
    events.emit('hit', hit.attackerId, hit.targetId, dmg, f);
    events.emit('x:hit-fx', Math.round(hit.x), Math.round(hit.y), f, dir);
    // the number rises from the top of the struck body when the target says where that is (y), else from the contact
    const tb = tg ? (tg.body ?? tg) : null;                    // an Enemy keeps its box on .body, a kit target on itself
    const boxed = !!tb && typeof tb.x === 'number' && typeof tb.y === 'number' && (tg.w ?? tb.w) > 0;
    events.emit('x:dmg', Math.round(boxed ? tb.x + (tg.w ?? tb.w) / 2 : hit.x), Math.round(boxed ? tb.y : hit.y - 12), dmg, f);
    pc.onDealt(player, hit);
    sys.dealt(hit);
  };

  /** the player's own onHit: an enemy box reached the hurtbox */
  function playerOnHit(hit) {
    const p = /** @type {any} */ (this);
    let dmg = hit.damage;
    if (o.beforePlayerHurt) { const d = o.beforePlayerHurt(hit, p); if (typeof d === 'number') dmg = d; }
    // the blow came from the side the knockback points away from
    const from = p.x + p.w / 2 - (Math.sign(hit.knockX) || 1) * 8;
    sys.attackedBy(hit.attackerId);
    if (dmg > 0 && pc.hurt(p, dmg, from, hit.y)) { hit.damage = dmg; stats.hurts++; }
    else hit.damage = 0;
    return true;
  }
  function targetOnHit(hit) {
    const m = pc.meta, i = m.find(hit.attackId);
    cx.tick = tick; cx.seed = seed;
    if (i >= 0) { cx.poiseMult = m.poise[i]; cx.hitstun = m.stun[i]; }
    else { cx.poiseMult = 1; cx.hitstun = 14; }
    cx.poiseMult *= hit.poiseMult ?? 1;                       // Weight: +25 % poise damage per stack
    strike(this, hit, cx);
    return true;
  }

  const kit = {
    T, hits, joss, player: pc, targets, stats, systems: sys,
    /** null = TUNING.crit.baseChance; 0 turns crits off (checks, the fixture's exact-frame strips) */
    critChance: /** @type {number | null} */ (o.critChance ?? null),

    /** New room: forget hit-once sets, kit targets and drops; reseed crits and drops. @param {number} [s] */
    reset(s = seed) { seed = s >>> 0; hits.reset(); targets.length = 0; joss.reset(seed); stopReq = traumaReq = 0; kickXReq = kickYReq = 0; sys.enterRoom({ seed }); events.emit('x:systems', sys); },
    /** Combat fields + the hit handler on a body (idempotent). @param {any} p */
    initPlayer(p) { pc.init(p); if (p.onHit !== playerOnHit) p.onHit = playerOnHit; player = p; sys.bind(sys.run); return p; },
    /** change the weapon ('ferry_pole' | 'sickle_moons' | 'millstone') @param {any} p @param {string} id */
    setWeapon(p, id) { const w = WEAPONS[id]; if (!w) throw new Error(`kit: unknown weapon '${id}'`); pc.setWeapon(p, w); return w; },
    /** put a mask on (the hub's choice, a Mask Hall) @param {any} p @param {string} id */
    wear(p, id) { player = p; return sys.wear(p, id); },
    /** A kit-made target (target.js createTarget). Kept in id order. @param {any} t */
    addTarget(t) {
      t.onHit = targetOnHit;
      let i = targets.length; targets.push(t);
      while (i > 0 && targets[i - 1].id > t.id) { targets[i] = targets[i - 1]; i--; }
      targets[i] = t;
      return t;
    },
    removeTarget(t) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); },

    /** Sim tick, part 1: the player (attacks + movement), kit targets, drops. */
    update(p, input, map, dt, t) {
      tick = t; inTick = true;
      if (p.onHit !== playerOnHit) kit.initPlayer(p);
      player = p;
      sys.pre(p, input, t, map);
      pc.update(p, input, map, dt, t);
      sys.post(p, map, t);
      for (let i = 0; i < targets.length; i++) stepTarget(targets[i], map, dt);
      const before = joss.collected;
      joss.update(dt, map, p);
      if (joss.collected !== before) p.joss += joss.collected - before;
    },
    /** Sim tick, part 2: open the hit system's tick and submit the player's and the kit targets' boxes. */
    submit(p) {
      hits.beginTick();
      pc.submit(p);
      sys.submit(p);
      for (let i = 0; i < targets.length; i++) { const g = targets[i]; if (!g.dead) hits.hurtbox(g.id, TEAM.ENEMY, g.x, g.y, g.w, g.h, g); }
    },
    /** Sim tick, part 3: resolve, then ONE 'hitstop' and ONE 'shake' with the tick's largest. @returns {number} hits */
    resolve(p) {
      player = p; stopReq = 0; traumaReq = 0; kickXReq = 0; kickYReq = 0; resolving = true;
      let n = 0;
      try { n = hits.resolve(); } finally { resolving = false; }
      sys.afterResolve();
      if (stopReq > 0) { stats.lastStop = stopReq; events.emit('hitstop', stopReq); }
      if (traumaReq > 0) { stats.lastTrauma = traumaReq; events.emit('shake', traumaReq); }
      if (kickXReq !== 0 || kickYReq !== 0) { stats.lastKickX = kickXReq; stats.lastKickY = kickYReq; stats.kicks++; events.emit('kick', kickXReq, kickYReq); }
      return n;
    },

    /** Hazards, pits, anything that is not a hitbox. @returns {boolean} false when it did not land */
    hurtPlayer(p, dmg, srcX, srcY) { player = p; const ok = pc.hurt(p, dmg, srcX, srcY); if (ok) stats.hurts++; return ok; },
    killPlayer(p) { pc.kill(p); },
    /** fill a light record for the heart-light (radius = health, DESIGN_LOCK palettes.hero.heart_light) */
    heartLight: (p, out, x, y) => heartLight(p, out, x, y, T.stillness.heartLightMult),
    /** JSON-safe systems state (boons' modifiers, statuses, masks, afflictions) */
    systemsInfo: (p) => sys.info(p),
    /** flash amount 0..1 for a struck target at this loop tick (2 f white + 6 f tint) */
    flash: (t, loopTick) => flashAmt(t.hitTick ?? -9999, loopTick, T.hitFlash.enemyWhiteF, T.hitFlash.enemyTintFadeF),
    /**
     * Hurt i-frame blink (R4-fix; DESIGN_LOCK hurt_iframes.blink_every_f 4): true on the ticks the hero sprite is NOT
     * drawn: 2 of every 4 i-frame ticks, never while the knockback lock holds the hurt pose, never when dead.
     * (The combat FX draw a dithered copy of the hero behind the sprite during i-frames, so a hidden tick shows
     * the character dimmed, not gone.) @param {any} p @returns {boolean}
     */
    heroBlink: (p) => !p.dead && p.iframes > 0 && !(p.hurtLock > 0) && (Math.floor(p.iframes / Math.max(1, T.hurtBlinkEvery >> 1)) & 1) === 1,
    /** red-rim amount 0..1 for the player (hit_flash.player_red_rim_f 4) */
    playerFlash: (p, loopTick) => (loopTick - (p.hurtTick ?? -9999) < T.hitFlash.playerRedRimF && loopTick >= p.hurtTick ? 1 : 0),
    /** JSON-safe */
    info(p) {
      return {
        ...pc.info(p), stats: { ...stats }, systems: sys.info(p),
        targets: targets.map((t) => ({ id: t.id, x: t.x, y: t.y, hp: t.hp, poise: t.poise, poiseTaken: Math.round(t.poiseTaken * 10) / 10, hitstun: t.hitstun, dead: t.dead, staggers: t.staggers, breaks: t.breaks })),
        drops: { live: joss.count, dropped: joss.dropped, collected: joss.collected },
      };
    },
  };
  return kit;
}
