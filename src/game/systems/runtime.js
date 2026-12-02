// The systems runtime: one per combat kit (src/game/combat/index.js builds it as kit.systems). It owns the modifier
// record, the statuses and their procs, the masks (skills, swap, swap strike), the dash / swap / skill boons, the
// afflictions, Stillness and Let Go, and writes what the HUD reads into the bound run. DOM-free, deterministic (no
// Math.random, no clock; every choice is a hash of seeds and ids or an order by distance then id), fixed pools, no
// per-tick allocation. Owner: SYSTEMS (R5).
//
// WIRING (the kit calls these; a play scene calls only enterRoom):
//   kit.systems.enterRoom({ run, meta, room, baked, seed, dropBait, unlocked })   on every room entry (after kit.reset)
//   kit.update:   sys.pre(p, input, tick)  -> pc.update  -> sys.post(p, map, tick)
//   kit.submit:   pc.submit(p) -> sys.submit(p)       (the hit system's hurtbox / beginTick are wrapped: sys.registry)
//   hits.canHit:  sys.outgoing(t, hit)                (a PLAYER hit about to land: crit, Mark, Shatter, bonuses)
//   hits.onHit:   sys.dealt(hit)                      (a PLAYER hit dealt damage: statuses, procs)
//   kit.resolve:  ... -> sys.afterResolve(p)          (queued chimes, explosions, deaths)
//   pc hooks:     incoming(p, dmg, srcX) / onHurt(p, dmg) / started(p, def)
//
// THE HIT PIPELINE (one PLAYER hit, in this order; every factor is 1 unless a boon, a status or an affliction says so)
//   damage = hitbox damage (incl. the plunge fall bonus)
//     x Flag Step (the first attack after a dash)       x Stone Fist (finisher / heavy)       x Last Rites (special, < 30 % HP)
//     x Echo Toll (skills)                              x Resolve (above 80 % HP)             x Ire (50+ in naraka)
//     x Shatter (Frozen + finisher / heavy / plunge / swap strike)
//     crit roll: hash(seed, swings, target) < base + Mark -> x critMult (+ Funeral Sky on a Burning target)
//   then target.onHit writes the real damage back; then sys.dealt applies the slot's statuses:
//     attack   Burn / Chill / Resonance / every-4th Mark / heavy Weight    special  Burn, chime
//     dash     Mark (Open Sky)                                              swap     Freeze, pull, Weight
//     skill    Resonance, Stoop's Weight                                    crit     Burn (Funeral Sky)
//   and the procs: a chime at 6 Resonance, Steam Wake (Burn on a Chilled target), Grounded at 4 Weight.
// INCOMING (a hit on the hero): x sleep 1.5, x (1 - Rime Skin) for 120 f after a hit, x (1 - Mountain Seat) standing
//   still or in Stillness, then the Monsoon shield absorbs; after: +12 Ire, Rime Skin chills the attacker.

import { TEAM, HITF } from '../../engine/phys/hitbox.js';
import { hash3 } from '../../engine/core/rng.js';
import { ATK, HITX } from '../combat/weapons.js';
import { restoreOnDealt } from '../combat/health.js';
import { createMods } from './mods.js';
import { runSources, keepsakeOps } from './boons.js';
import { STATUS, MASK, SKILL } from './data.js';
import {
  stOf, ST, applyBurn, applyChill, freeze, shatter, applyResonance, applyMark, applyWeight, tickStatus,
  weightPoiseMult, markCritBonus, isBurning, isChilled, isFrozen, statusInfo,
} from './status.js';
import { swapStrikeDef, SKILL_DEFS, SKILL_PROSE, STOOP_DIVE, STOOP_DIVE_X, LOTUS_PUSH_R, MIMIC_LIFE_F, wearMask } from './masks.js';
import {
  which, ireOnHurt, ireHot, ireMult, tickIre, tickFrost, tickDrowsy, drowsyTouch, sleepMult, greedy, IRE,
} from './afflictions.js';
import { jossIncome, healBody } from './currencies.js';

const PLAYER_ID = 1;
const REG = 128, QUEUE = 48, TRAIL = 24, STEAMS = 8, REVIVES = 16;
const SER0 = 6000;                          // the systems' own hit ids (the attack machine uses 64..4159, clones +8192)
const LAMP_PULSE_F = 30, TRAIL_PULSE_F = 30, STEAM_PULSE_F = 30, TRAIL_EVERY_F = 3;
const Q = Object.freeze({ CHIME: 1, BLAST: 2, QUAKE: 3, MARKJUMP: 4 });

/**
 * @param {{ events: any, T: any, hits: any, controller: any, seed?: number, critChance: () => number,
 *           player: () => any, pc: () => any, stats: any }} o
 */
export function createSystems(o) {
  const { events, T, hits } = o;
  const mods = createMods(T), M = mods.M;
  const SW = swapStrikeDef(T.swapStrike);
  const swapCdMax = T.maskSwapCooldown;
  let seed = (o.seed ?? 1) >>> 0, serial = 0, tickNow = 0;
  const nextSerial = () => SER0 + (serial++ % 2000);

  // ---- the bound run (what the soul carries) -----------------------------------------------------------------------
  /** @type {any} */ let run = null;
  /** @type {any} */ let meta = null;
  /** @type {Record<string, boolean>} */ let unlocked = {};
  let rules = /** @type {string[]} */ ([]), realm = '', half = '';
  /** @type {null | ((x: number, y: number, n: number) => void)} */ let dropBait = null;
  /** warm lights of the room (Frost): x, y, radius */
  const warm = { n: 0, x: new Float32Array(32), y: new Float32Array(32), r: new Float32Array(32) };

  // ---- registry: every ENEMY hurtbox of the last submitted tick (procs and FX query it) -------------------------------
  const reg = { n: 0, t: /** @type {any[]} */ (new Array(REG).fill(null)), id: new Int32Array(REG), x: new Float32Array(REG), y: new Float32Array(REG), w: new Float32Array(REG), h: new Float32Array(REG) };
  const order = new Int32Array(REG), dist = new Float32Array(REG);

  // ---- queued procs (run after resolve, on the same tick) -------------------------------------------------------------
  const q = { n: 0, kind: new Uint8Array(QUEUE), x: new Float32Array(QUEUE), y: new Float32Array(QUEUE), dmg: new Float32Array(QUEUE), r: new Float32Array(QUEUE), n2: new Uint8Array(QUEUE), w: new Uint8Array(QUEUE), src: new Int32Array(QUEUE) };
  // ---- world things the systems spawn ---------------------------------------------------------------------------------
  const trail = { n: 0, x: new Float32Array(TRAIL), y: new Float32Array(TRAIL), life: new Int32Array(TRAIL), born: new Int32Array(TRAIL) };
  const steam = { n: 0, x: new Float32Array(STEAMS), y: new Float32Array(STEAMS), life: new Int32Array(STEAMS), born: new Int32Array(STEAMS) };
  const lamp = { live: false, x: 0, y: 0, life: 0, born: 0 };
  const revive = { n: 0, id: new Int32Array(REVIVES), x: new Float32Array(REVIVES), y: new Float32Array(REVIVES), t: new Int32Array(REVIVES), type: /** @type {string[]} */ (new Array(REVIVES).fill('')) };
  const stats = { statusDamage: 0, chimes: 0, shatters: 0, freezes: 0, grounded: 0, blasts: 0, quakes: 0, marks: 0, markJumps: 0, steams: 0,
    swaps: 0, skills: 0, swapHits: 0, letGo: 0, revives: 0, shieldBlocked: 0, kills: 0, falseJoss: 0 };
  const tickOut = { burn: 0, bits: 0 };
  /** one reused hit record for system damage (status ticks, chimes, blasts) */
  const rec = { attackId: -1, attackerId: PLAYER_ID, targetId: 0, target: /** @type {any} */ (null), damage: 0, flags: 0, knockX: 0, knockY: 0, hitstop: 0, x: 0, y: 0, blocked: false, poiseMult: 1 };
  /** systems hit ids for this tick's boxes (swap strike, skills, dash) */
  let dashSerial = -1, swapSerial = -1, skillSerial = -1, lotusPush = false, lastAttacker = 0;

  const player = () => o.player();
  /** one systems hitbox + its reaction numbers for the kit's standard target reaction */
  function put(id, x, y, w, h, dmg, kx, ky, stop, flags, poise, stun) {
    hits.hitbox(id, PLAYER_ID, TEAM.PLAYER, Math.round(x), Math.round(y), w, h, dmg, kx, ky, stop, flags);
    o.pc().meta.put(id, poise, stun);
  }
  let inProc = false;
  const sfx = (id, x, y) => events.emit('sfx', id, Math.round(x), Math.round(y));

  // ---- registry helpers ---------------------------------------------------------------------------------------------
  function regAdd(target, id, x, y, w, h) {
    if (!target || reg.n >= REG) return;
    const i = reg.n++;
    reg.t[i] = target; reg.id[i] = id; reg.x[i] = x; reg.y[i] = y; reg.w[i] = w; reg.h[i] = h;
  }
  function regClear() { for (let i = 0; i < reg.n; i++) reg.t[i] = null; reg.n = 0; }
  /** registry index of a target id or -1 */
  function regFind(id) { for (let i = 0; i < reg.n; i++) if (reg.id[i] === id) return i; return -1; }
  const alive = (t) => !!t && !t.dead && !t.dying && t.hp > 0;
  /** targets within r px of (x, y) (box centre), nearest first then by id; returns how many are in `order` */
  function near(x, y, r, max, skip = null) {
    let n = 0;
    for (let i = 0; i < reg.n; i++) {
      const t = reg.t[i];
      if (!alive(t) || t === skip) continue;
      const dx = reg.x[i] + reg.w[i] / 2 - x, dy = reg.y[i] + reg.h[i] / 2 - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > r) continue;
      // insertion by (distance, id)
      let k = n++;
      while (k > 0 && (dist[k - 1] > d || (dist[k - 1] === d && reg.id[order[k - 1]] > reg.id[i]))) { order[k] = order[k - 1]; dist[k] = dist[k - 1]; k--; }
      order[k] = i; dist[k] = d;
    }
    return Math.min(n, max);
  }
  const cxOf = (t) => { const b = t.body ?? t; return b.x + (t.w ?? b.w) / 2; };
  const cyOf = (t) => { const b = t.body ?? t; return b.y + (t.h ?? b.h) / 2; };
  const topOf = (t) => { const b = t.body ?? t; return b.y; };

  /**
   * Damage a target outside the hit system (status ticks, chimes, blasts, quakes, the lamp, steam). The target's
   * own onHit applies it (target contract, combat/target.js); STATUS-flagged damage must not stagger.
   * @returns {number} the damage it took
   */
  function deal(t, dmg, flags, kx = 0, ky = 0) {
    if (!alive(t) || !(dmg > 0) || typeof t.onHit !== 'function') return 0;
    rec.attackId = -1; rec.attackerId = PLAYER_ID; rec.targetId = t.id; rec.target = t; rec.damage = dmg; rec.flags = flags | HITF.FORCE_DIR;
    rec.knockX = kx; rec.knockY = ky; rec.hitstop = 0; rec.x = cxOf(t); rec.y = cyOf(t); rec.blocked = false; rec.poiseMult = 1;
    t.onHit(rec);
    const real = rec.damage;
    if (real > 0) {
      stats.statusDamage += real;
      events.emit('hit', PLAYER_ID, t.id, real, rec.flags);
      events.emit('x:dmg', Math.round(cxOf(t)), Math.round(topOf(t)), real, rec.flags);
      const p = player();
      if (p) { const r = restoreOnDealt(p, real, o.pc().FH); if (r > 0) events.emit('x:recover', r); }
      if (!(t.hp > 0)) stats.kills++;
    }
    return real;
  }
  /** shove a target horizontally (pull toward the hero, the Lotus push) */
  function shove(t, vx) {
    if (typeof t.push === 'function') t.push(vx, 9);
    else { t.vx = vx * (t.knockMult ?? 1); t.knockDecel = Math.abs(t.vx) / 10; }
  }
  function queue(kind, x, y, dmg, r, n2, src = 0, w = 0) {
    if (q.n >= QUEUE) return;
    const i = q.n++;
    q.kind[i] = kind; q.x[i] = x; q.y[i] = y; q.dmg[i] = dmg; q.r[i] = r; q.n2[i] = n2; q.src[i] = src; q.w[i] = w;
  }
  /** report status changes as FX / sound events */
  function report(t, bits) {
    if (!bits) return;
    const x = cxOf(t), y = topOf(t);
    events.emit('x:status', t.id, bits, Math.round(x), Math.round(y));
    if (bits & ST.FREEZE) { stats.freezes++; sfx('freeze', x, y); }
    else if (bits & ST.CHILL) sfx('chill_apply', x, y);
    if (bits & ST.BURN) sfx('burn_apply', x, y);
    if (bits & ST.MARK) { stats.marks++; sfx('mark_apply', x, y); }
    if (bits & ST.GROUND) { stats.grounded++; sfx('grounded', x, y); events.emit('x:grounded', t.id, Math.round(x), Math.round(cyOf(t) + (t.h ?? 0) / 2), t.flyer ? 1 : 0); }
    else if (bits & ST.WEIGHT) sfx('weight_apply', x, y);
    if ((bits & ST.RES) && !(bits & ST.CHIME)) sfx('resonance_apply', x, y);
  }

  // ---- statuses on a struck target, by slot ----------------------------------------------------------------------------
  function burnOn(t, n) {
    if (!(n > 0)) return 0;
    const wasChilled = isChilled(t);
    const bits = applyBurn(t, n, M.burnDamageMult);
    if (wasChilled && M.steamDamage > 0) steamAt(cxOf(t), cyOf(t));
    return bits;
  }
  function chimeCheck(t, bits) {
    if (bits & ST.CHIME) queue(Q.CHIME, cxOf(t), cyOf(t), STATUS.resonance.chime_damage * M.chimeDamageMult, STATUS.resonance.chime_radius_px, STATUS.resonance.chime_targets);
    return bits;
  }
  function steamAt(x, y) {
    if (steam.n >= STEAMS) return;
    for (let i = 0; i < steam.n; i++) if (Math.abs(steam.x[i] - x) < 24 && Math.abs(steam.y[i] - y) < 24) { steam.life[i] = M.steamF; return; }
    const i = steam.n++;
    steam.x[i] = x; steam.y[i] = y; steam.life[i] = M.steamF; steam.born[i] = tickNow; stats.steams++;
    events.emit('x:steam', Math.round(x), Math.round(y), M.steamRadius);
    sfx('chill_tick', x, y);
  }

  // ---- masks ---------------------------------------------------------------------------------------------------------
  function wornSkill(p) { const id = p.masks ? p.masks[p.maskActive | 0] : null; return id && MASK[id] ? MASK[id].skill : null; }
  function canAct(p) {
    return !p.dead && !(p.hurtLock > 0) && !(p.sysLock > 0) && p.dashTicks === 0 && p.plungePhase === 0 && !(p.driveT > 0)
      && (p.atk === 0 || (p.atkPhase === 3 && p.atk !== ATK.SKILL && p.atk !== ATK.SWAP));
  }
  function trySwap(p) {
    const other = p.masks ? p.masks[1 - (p.maskActive | 0)] : null;
    if (!other || p.swapCd > 0 || !canAct(p)) { sfx('skill_denied', p.x + 6, p.y + 14); return false; }
    p.maskActive = 1 - (p.maskActive | 0); p.swapCd = swapCdMax;
    o.pc().startExternal(p, SW);
    swapSerial = nextSerial(); p.sysInvulnT = Math.max(p.sysInvulnT | 0, T.swapStrike.iframesF);
    stats.swaps++;
    events.emit('x:swap', p.x + 6, p.y + 28, p.facing, other);
    sfx('mask_swap', p.x + 6, p.y + 14);
    return true;
  }
  function tryCast(p) {
    const sk = wornSkill(p), slot = p.maskActive | 0;
    if (!sk || p.skillCd[slot] > 0 || !canAct(p)) { sfx('skill_denied', p.x + 6, p.y + 14); return false; }
    p.skillCd[slot] = SKILL[sk].cooldown_f;
    p.skillId = sk; p.skillPhase = 0; p.skillT = 0;
    o.pc().startExternal(p, SKILL_DEFS[sk]);
    skillSerial = nextSerial();
    stats.skills++;
    events.emit('x:skill', sk, p.x + 6, p.y + 28, p.facing);
    sfx(`skill_${sk}`, p.x + 6, p.y + 14);
    if (sk === 'gore') p.superArmour = true;
    return true;
  }
  /** this tick's motion and effects of the running skill (called BEFORE the attack machine advances atkT) */
  function skillTick(p, map) {
    if (p.atk !== ATK.SKILL) { p.skillId = ''; p.skillPhase = 0; return; }
    const def = SKILL_DEFS[p.skillId], tNext = p.atkT + 1, a0 = def.startup + 1, a1 = def.startup + def.active;
    p.skillT++;
    switch (p.skillId) {
      case 'gore':
        if (tNext >= a0 && tNext <= a1) { p.driveT = 1; p.driveVx = p.facing * SKILL_PROSE.goreDistPx * 60 / SKILL_PROSE.goreF; p.driveHoldY = false; p.skillPhase = 1; }
        else {
          if (tNext === a1 + 1) p.vx = 0;               // the ox plants: the charge covers the locked 96 px, no slide after
          p.skillPhase = tNext > a1 ? 2 : 0; if (tNext > a1) p.superArmour = false;
        }
        break;
      case 'stoop': {
        if (tNext === a0) {
          // leap: the take-off speed that peaks stoopTiles above (rise gravity), no forward speed
          p.atkHold = true; p.skillPhase = 1; p.vy = -Math.sqrt(2 * T.gravityRise * SKILL_PROSE.stoopTiles * 16) - T.gravityRise / 120;
          p.driveT = 1; p.driveVx = 0; p.driveHoldY = false;
        } else if (p.skillPhase === 1) {
          p.driveT = 1; p.driveVx = 0; p.driveHoldY = false;
          if (p.vy >= 0) { p.skillPhase = 2; p.skillT = 0; }
        } else if (p.skillPhase === 2) {               // a short hang at the top, then the stoop
          p.driveT = 1; p.driveVx = 0; p.driveHoldY = true; p.driveVy = 0;
          if (p.skillT >= 6) { p.skillPhase = 3; skillSerial = nextSerial(); events.emit('x:stoop', p.x + 6, p.y + 28, p.facing); }
        } else if (p.skillPhase === 3) {
          if (p.grounded) {
            p.skillPhase = 4; p.atkHold = false; p.driveT = 0;
            events.emit('x:plunge-land', p.x, p.y, 3); events.emit('player:land', p.x, p.y, STOOP_DIVE);
          } else { p.driveT = 1; p.driveVx = p.facing * STOOP_DIVE_X; p.driveHoldY = true; p.driveVy = STOOP_DIVE; }
        }
        break;
      }
      case 'closed_lotus':
        if (tNext >= a0 && tNext <= a1) {
          p.driveT = 1; p.driveVx = 0; p.driveHoldY = !p.grounded ? false : true; p.driveVy = 0;
          p.sysInvulnT = Math.max(p.sysInvulnT | 0, 2); p.skillPhase = 1;
        }
        if (tNext === a1 + 1) {
          p.skillPhase = 2; lotusPush = true;
          const got = healBody(p, { hp: SKILL_PROSE.lotusHeal });
          events.emit('player:heal', got); events.emit('x:lotus-open', p.x + 6, p.y + 28);
          sfx('lotus_open', p.x + 6, p.y + 14);
        }
        break;
      case 'wayside_lamp':
        if (tNext === a0) { lamp.live = true; lamp.x = p.x + 6 + p.facing * 10; lamp.y = p.y + 28; lamp.life = SKILL_PROSE.lampF; lamp.born = tickNow; events.emit('x:lamp', Math.round(lamp.x), Math.round(lamp.y), SKILL_PROSE.lampRadius); }
        break;
      case 'mimic':
        if (tNext === a0) {
          p.mimicLeft = SKILL_PROSE.mimicHits; p.mimicT = MIMIC_LIFE_F; p.mimicX = p.x + 6 - p.facing * 14; p.mimicY = p.y + 28; p.mimicDir = p.facing;
          p.mimicShare = SKILL_PROSE.mimicPct / 100;
          events.emit('x:mimic', Math.round(p.mimicX), Math.round(p.mimicY), p.facing);
        }
        break;
      case 'gaff':
        if (tNext === a0) gaff(p);
        if (p.skillPhase === 2 && p.gaffT > 0) { p.gaffT--; p.driveT = 1; p.driveVx = p.gaffVx; p.driveHoldY = true; p.driveVy = 0; if (p.gaffT === 0) p.skillPhase = 3; }
        break;
      default: break;
    }
  }
  /** the Fisher's hook: the first live target in a 32 px band ahead, up to gaffPx */
  function gaff(p) {
    const hx = p.x + 6, hy = p.y + 14;
    let best = -1, bd = 1e9;
    for (let i = 0; i < reg.n; i++) {
      if (!alive(reg.t[i])) continue;
      const tx = reg.x[i] + reg.w[i] / 2, ty = reg.y[i] + reg.h[i] / 2, dx = (tx - hx) * p.facing;
      if (dx < 0 || dx > SKILL_PROSE.gaffPx || Math.abs(ty - hy) > 24) continue;
      if (dx < bd || (dx === bd && reg.id[i] < reg.id[best])) { bd = dx; best = i; }
    }
    const endX = best >= 0 ? reg.x[best] + reg.w[best] / 2 : hx + p.facing * SKILL_PROSE.gaffPx;
    events.emit('x:gaff', Math.round(hx), Math.round(hy), Math.round(endX), Math.round(best >= 0 ? reg.y[best] + reg.h[best] / 2 : hy));
    if (best < 0) { p.skillPhase = 1; return; }
    const t = reg.t[best];
    const heavy = (t.T && t.T.weight === 'H') || t.elite || t.boss || (t.poise ?? 0) >= 100 || (t.D && t.D.poise >= 100);
    const dmg = SKILL.gaff.damage * M.skillDamageMult;
    if (heavy) {
      deal(t, dmg, HITX.SKILL | HITX.PROC, 0, 0);
      const gap = Math.max(0, bd - 18);
      p.gaffT = Math.max(1, Math.ceil(gap / 6)); p.gaffVx = p.facing * 360; p.skillPhase = 2;
    } else {
      deal(t, dmg, HITX.SKILL | HITX.PROC, -p.facing * 1, 0);
      shove(t, -p.facing * Math.min(420, Math.sqrt(2 * 2100 * Math.max(0, bd - 20)) + 60));
      p.skillPhase = 3;
    }
    skillOnHit(t, 'gaff');
  }
  function skillOnHit(t, id) {
    let bits = 0;
    if (M.skillResonance > 0) bits |= chimeCheck(t, applyResonance(t, M.skillResonance));
    if (id === 'stoop') bits |= applyWeight(t, SKILL_PROSE.stoopWeight);
    report(t, bits);
  }

  // ---- afflictions ---------------------------------------------------------------------------------------------------
  function warmAt(x, y) {
    if (lamp.live && Math.hypot(lamp.x - x, lamp.y - y) <= SKILL_PROSE.lampRadius) return true;
    for (let i = 0; i < warm.n; i++) if (Math.hypot(warm.x[i] - x, warm.y[i] - y) <= warm.r[i]) return true;
    return false;
  }
  const inLamp = (x, y) => lamp.live && Math.hypot(lamp.x - x, lamp.y - y) <= SKILL_PROSE.lampRadius;

  // ---- body <- modifiers ------------------------------------------------------------------------------------------
  function applyToBody(p) {
    if (!p) return;
    const maxHp = Math.round(T.maxHp + M.maxHpAdd);
    if (p.maxHp !== maxHp) { p.maxHp = maxHp; if (p.hp > maxHp) p.hp = maxHp; }
    p.airDashMax = T.airDashes + M.airDashAdd;
    p.iframesAdd = M.hurtIframesAdd;
    p.heartMul = (1 + M.heartRadiusPct / 100) * M.lightRadiusMul;
    p.revealMul = 1 + M.stillRevealPct / 100;
    o.pc().FH.convertPct = M.fadingConvertPct;
  }
  function initBody(p) {
    if (p.sysInit) return;
    p.sysInit = true;
    if (!p.masks) p.masks = [null, null];
    if (!p.skillCd) p.skillCd = [0, 0];
    Object.assign(p, { maskActive: p.maskActive | 0, swapCd: p.swapCd | 0, skillId: '', skillPhase: 0, skillT: 0, gaffT: 0, gaffVx: 0,
      ire: 0, frost: 0, drowsy: 0, asleepT: 0, frozenT: 0, greed: false, shield: 0, stillT: 0, hurtDrT: 0, dashArmed: false, flagAtk: -1,
      hitN: 0, sinceAttack: 999, letGoAcc: 0, meritAcc: 0, standing: false, revealR: 0, heartMul: 1, revealMul: 1 });
  }

  const sys = {
    mods, M, stats, registry: reg, trail, steam, lamp, revive, warm,
    get run() { return run; }, get rules() { return rules; }, get realm() { return realm; },
    swapStrike: SW,

    /**
     * Bind a run (and the persistent meta) and rebuild the modifiers. Masks / weapon come from the run.
     * @param {any} r run state (src/game/run/state.js) @param {any} [m] save meta { lamps, links }
     */
    bind(r, m = meta) {
      run = r ?? null; meta = m ?? null;
      mods.rebuild(runSources(run, meta));
      const p = player();
      if (p) { initBody(p); sys.syncBody(p); applyToBody(p); }
      return M;
    },
    /** rebuild after a boon, keepsake or vow changed */
    rebuild() { return sys.bind(run, meta); },
    /** body <- run (masks, the worn one) */
    syncBody(p) {
      if (!run) return;
      if (Array.isArray(run.masks)) { p.masks[0] = run.masks[0] ?? null; p.masks[1] = run.masks[1] ?? null; }
      if (typeof run.activeMask === 'number') p.maskActive = run.activeMask;
      if (typeof run.swapCd === 'number') p.swapCd = run.swapCd;
    },

    /**
     * Room entry (the ONE call a play scene makes): bind the run, read the realm's afflictions and warm lights, reset
     * room-scoped things (trail, lamp, steam, revives, registry).
     * @param {{ run?: any, meta?: any, room?: any, baked?: any, seed?: number, dropBait?: (x: number, y: number, n: number) => void,
     *           unlocked?: Record<string, boolean>, realm?: string, half?: string }} e
     */
    enterRoom(e = {}) {
      seed = (e.seed ?? seed) >>> 0;
      if (e.dropBait) dropBait = e.dropBait;
      if (e.unlocked) unlocked = e.unlocked;
      realm = e.realm ?? e.room?.realm ?? ''; half = e.half ?? e.room?.half ?? e.room?.def?.half ?? '';
      rules = which(realm, half);
      warm.n = 0;
      for (const L of e.baked?.lights ?? []) {
        if (warm.n >= 32) break;
        const c = L.color ?? 0, r = (c >> 16) & 255, b = c & 255;
        if ((L.kind === 'warm' || L.kind === 'brazier' || L.kind === 'fire' || L.warm === true || (r > b + 60 && (L.intensity ?? 0) >= 0.3)) && L.radius > 0) {
          warm.x[warm.n] = L.x; warm.y[warm.n] = L.y; warm.r[warm.n] = L.radius * 0.6; warm.n++;
        }
      }
      trail.n = 0; steam.n = 0; lamp.live = false; revive.n = 0; q.n = 0; regClear();
      sys.bind(e.run ?? run, e.meta ?? meta);
      const p = player();
      if (p) { p.ire = 0; p.frost = 0; p.frozenT = 0; p.asleepT = 0; p.sysLock = 0; p.mimicLeft = 0; p.mimicT = 0; }
      return sys;
    },

    // ---- kit hooks ------------------------------------------------------------------------------------------------------
    /** before the attack machine: mask inputs, the running skill's motion, cooldowns, afflictions' locks */
    pre(p, input, tick, map) {
      initBody(p);
      tickNow = tick;
      if (p.swapCd > 0) p.swapCd--;
      if (p.skillCd[0] > 0) p.skillCd[0]--;
      if (p.skillCd[1] > 0) p.skillCd[1]--;
      if (p.hurtDrT > 0) p.hurtDrT--;
      p.sysLock = Math.max(p.frozenT | 0, p.asleepT | 0);
      if (!p.dead) {
        if (input.pressed('skill2')) trySwap(p);
        else if (input.pressed('skill1')) tryCast(p);
      }
      skillTick(p, map);
      // standing still (Mountain Seat, Monsoon Field, Frost): grounded, nearly still, no attack, no move key
      p.standing = !p.dead && p.grounded && Math.abs(p.vx) <= T.stillness.maxSpeed && p.atk === 0 && input.axisX() === 0 && p.dashTicks === 0;
    },

    /** after the attack machine and the controller */
    post(p, map, tick) {
      tickNow = tick;
      const still = p.state === 'stillness';
      p.sinceAttack = p.atk !== 0 ? 0 : Math.min(9999, p.sinceAttack + 1);
      // dash boons: Flag Step arms on the dash; Pyre Step drops the trail; Open Sky gets a fresh hit id per dash
      if (p.didDash) {
        if (M.dashNextBonusPct > 0 || M.dashNextResonance > 0) p.dashArmed = true;
        if (M.dashDamage > 0) dashSerial = nextSerial();
      }
      if (p.dashTicks > 0 && M.trailBurn > 0 && (p.dashFrame % TRAIL_EVERY_F) === 1 && trail.n < TRAIL) {
        const i = trail.n++; trail.x[i] = p.x + 6; trail.y[i] = p.y + 28; trail.life[i] = M.trailF; trail.born[i] = tick;
      }
      if (p.dashTicks === 0 && dashSerial >= 0) { hits.endAttack(dashSerial); dashSerial = -1; }
      // statuses: Burn ticks, timers (registry = last tick's hurtboxes; a dying enemy leaves it)
      for (let i = 0; i < reg.n; i++) {
        const t = reg.t[i];
        if (!t || !t.status || !alive(t)) continue;
        tickStatus(t, tickOut);
        if (tickOut.burn > 0) { const d = deal(t, tickOut.burn, HITX.STATUS); if (d > 0) events.emit('x:burn-tick', t.id, Math.round(cxOf(t)), Math.round(topOf(t))); }
        if (tickOut.bits & ST.THAW) events.emit('x:status', t.id, ST.THAW, Math.round(cxOf(t)), Math.round(topOf(t)));
      }
      // fire trail: every half second (one clock for the whole trail), Burn ONCE on each target standing in any of it
      for (let k = 0; k < trail.n;) {
        if (--trail.life[k] <= 0) { const l = --trail.n; trail.x[k] = trail.x[l]; trail.y[k] = trail.y[l]; trail.life[k] = trail.life[l]; trail.born[k] = trail.born[l]; continue; }
        k++;
      }
      if (trail.n > 0 && (tick % TRAIL_PULSE_F) === 0) {
        for (let i = 0; i < reg.n; i++) {
          const t = reg.t[i];
          if (!alive(t)) continue;
          for (let k = 0; k < trail.n; k++) {
            if (trail.x[k] >= reg.x[i] - 4 && trail.x[k] <= reg.x[i] + reg.w[i] + 4 && trail.y[k] >= reg.y[i] && trail.y[k] <= reg.y[i] + reg.h[i] + 6) { report(t, burnOn(t, M.trailBurn)); break; }
          }
        }
      }
      // the Wayside Lamp: 3 every half second inside its radius
      if (lamp.live) {
        if (--lamp.life <= 0) { lamp.live = false; events.emit('x:lamp-out', Math.round(lamp.x), Math.round(lamp.y)); }
        else if (((tick - lamp.born) % LAMP_PULSE_F) === LAMP_PULSE_F - 1) {
          const n = near(lamp.x, lamp.y - 8, SKILL_PROSE.lampRadius, REG);
          for (let k = 0; k < n; k++) deal(reg.t[order[k]], SKILL.wayside_lamp.damage_per_half_s * M.skillDamageMult, HITX.SKILL | HITX.STATUS);
        }
      }
      // steam clouds (Steam Wake)
      for (let k = 0; k < steam.n;) {
        if (--steam.life[k] <= 0) { const l = --steam.n; steam.x[k] = steam.x[l]; steam.y[k] = steam.y[l]; steam.life[k] = steam.life[l]; steam.born[k] = steam.born[l]; continue; }
        if (((tick - steam.born[k]) % STEAM_PULSE_F) === STEAM_PULSE_F - 1) {
          const n = near(steam.x[k], steam.y[k], M.steamRadius, REG);
          for (let j = 0; j < n; j++) deal(reg.t[order[j]], M.steamDamage, HITX.PROC | HITX.STATUS);
        }
        k++;
      }
      // plunge landing quake (Grounding)
      if (p.shockLive && M.quakeDamage > 0) queue(Q.QUAKE, p.x + 6, p.y + 28 - 8, M.quakeDamage, M.quakeRadius, REG, 0, M.quakeWeight);
      // Monsoon Field: a shield for standing still
      if (M.shieldPerS > 0) {
        if (p.standing || still) { if (++p.stillT >= 60) { p.stillT = 0; const was = p.shield; p.shield = Math.min(M.shieldMax, p.shield + M.shieldPerS); if (p.shield > was) events.emit('x:shield', p.shield, p.x + 6, p.y + 14); } }
        else p.stillT = 0;
      }
      // afflictions
      if (rules.includes('ire')) tickIre(p, still, p.sinceAttack);
      if (rules.includes('frost') && tickFrost(p, p.standing || still, warmAt(p.x + 6, p.y + 20))) { events.emit('x:frozen', p.x + 6, p.y + 28); sfx('frozen', p.x + 6, p.y + 14); }
      if (rules.includes('drowsiness')) tickDrowsy(p, still);
      const greedNow = rules.includes('craving') && greedy(p.joss | 0);
      if (greedNow !== p.greed) { p.greed = greedNow; if (greedNow) { events.emit('x:greed', p.joss); sfx('greed', p.x + 6, p.y + 14); } }
      // Stillness: the reveal radius (rooms read body.revealR; Link 1 grows it and its speed)
      const SR = T.stillness.revealRadius;
      p.revealR = still ? Math.min(SR[1] * p.revealMul, SR[0] + (SR[1] - SR[0]) * Math.min(1, p.stillness * p.revealMul)) : 0;
      // Let Go: Joss leaves the purse at let_go.joss_per_s as bait; Link 8 returns a share as Merit
      if (p.state === 'let_go' && !p.dead) {
        p.letGoAcc += T.letGo.jossPerS;                 // in 1/60 Joss: integer, so 60 ticks are exactly jossPerS
        while (p.letGoAcc >= 60) {
          p.letGoAcc -= 60;
          if (!(p.joss > 0)) { p.letGoAcc = 0; break; }
          p.joss--; stats.letGo++;
          const lx = p.x + 6 + p.facing * 6, ly = p.y + 24;
          if (dropBait) dropBait(lx, ly, 1);
          events.emit('x:let-go', Math.round(lx), Math.round(ly), 1);
          if (M.letGoMeritPct > 0) { p.meritAcc += M.letGoMeritPct / 100; if (p.meritAcc >= 1 && run) { const m = Math.floor(p.meritAcc); p.meritAcc -= m; run.merit = (run.merit ?? 0) + m; } }
        }
      } else p.letGoAcc = 0;
      // Ire revives (Sañjīva): a cold-wind tell 60 f before, then the enemy system is asked to stand it up again
      for (let k = 0; k < revive.n;) {
        revive.t[k]--;
        if (revive.t[k] === IRE.wind_tell_f) { events.emit('x:ire-wind', revive.id[k], Math.round(revive.x[k]), Math.round(revive.y[k]), IRE.wind_tell_f); sfx('ire_revive', revive.x[k], revive.y[k]); }
        if (revive.t[k] <= 0) {
          stats.revives++;
          events.emit('x:ire-revive', revive.type[k], Math.round(revive.x[k]), Math.round(revive.y[k]), IRE.revive_hp_pct, revive.id[k]);
          const l = --revive.n; revive.id[k] = revive.id[l]; revive.x[k] = revive.x[l]; revive.y[k] = revive.y[l]; revive.t[k] = revive.t[l]; revive.type[k] = revive.type[l];
          continue;
        }
        k++;
      }
      // the run mirror the HUD reads
      if (run) {
        run.masks = run.masks && run.masks.length === 2 ? run.masks : [null, null];
        run.masks[0] = p.masks[0]; run.masks[1] = p.masks[1]; run.activeMask = p.maskActive; run.swapCd = p.swapCd; run.swapCdMax = swapCdMax;
        run.skillCd = p.skillCd[p.maskActive | 0]; run.skillCdMax = SKILL[wornSkill(p) ?? '']?.cooldown_f ?? 0;
        run.ire = Math.round(p.ire); run.frost = Math.round(p.frost); run.drowsy = Math.round(p.drowsy); run.shield = p.shield;
        run.affliction = rules.includes('ire') ? p.ire / IRE.max : rules.includes('frost') ? p.frost / 100 : rules.includes('drowsiness') ? p.drowsy / 100 : rules.includes('craving') ? Math.min(1, (p.joss | 0) / 300) : 0;
      }
    },

    /** this tick's systems hitboxes (after pc.submit) */
    submit(p) {
      if (p.dead) return;
      const pcx = p.x + 6, feet = p.y + 28;
      if (p.atk === ATK.SWAP && p.atkPhase === 2 && swapSerial >= 0) {
        const b = SW.box;
        put(swapSerial, pcx + b[0], feet + b[1], b[2], b[3], SW.damage, SW.knock[0], SW.knock[1], SW.hitstop, SW.flags, SW.poiseMult, SW.hitstun);
      }
      if (p.atk === ATK.SKILL && skillSerial >= 0) {
        const def = SKILL_DEFS[p.skillId], dmg = def.damage * M.skillDamageMult, stop = T.hitstop[def.hitstop] ?? 0;
        if (p.skillId === 'gore' && p.atkPhase === 2) {
          const b = def.box, x = p.facing >= 0 ? pcx + b[0] : pcx - b[0] - b[2];
          put(skillSerial, x, feet + b[1], b[2], b[3], dmg, p.facing * def.knock[0], def.knock[1], stop, def.flags | HITF.FORCE_DIR, def.poiseMult, def.hitstun);
        } else if (p.skillId === 'stoop' && p.skillPhase === 3) {
          const b = def.box, x = p.facing >= 0 ? pcx + b[0] : pcx - b[0] - b[2];
          put(skillSerial, x, feet + b[1], b[2], b[3], dmg, p.facing * def.knock[0], def.knock[1], stop, def.flags | HITF.FORCE_DIR, def.poiseMult, def.hitstun);
        }
      }
      if (lotusPush) {
        lotusPush = false;
        const r = LOTUS_PUSH_R;
        // knock speed that carries a kit target lotusPushPx (combat/poise.js: travel = kx * 10 / 120)
        const kx = SKILL_PROSE.lotusPushPx * 12;
        for (let i = 0; i < reg.n; i++) {
          const t = reg.t[i];
          if (!alive(t)) continue;
          const dx = reg.x[i] + reg.w[i] / 2 - pcx;
          if (Math.abs(dx) <= r && reg.y[i] + reg.h[i] >= feet - 40 && reg.y[i] <= feet + 4) shove(t, (dx >= 0 ? 1 : -1) * kx);
        }
      }
      if (dashSerial >= 0 && p.dashTicks > 0) put(dashSerial, p.x - 2, p.y + 2, 16, 26, M.dashDamage, p.dashDir * 60, 0, T.hitstop.light, HITX.DASH | HITF.FORCE_DIR, 1, 10);
    },

    /**
     * A PLAYER hit is about to land on `t` (hits.canHit): every outgoing modifier and the crit roll. Mutates hit.
     * @param {any} t @param {any} hit
     */
    outgoing(t, hit) {
      const p = player();
      if (!p) return;
      const f = hit.flags;
      const sysDmg = (f & (HITX.STATUS | HITX.PROC)) !== 0;
      let mult = 1;
      if (!sysDmg) {
        if (p.flagAtk >= 0 && (hit.attackId === p.flagAtk || hit.attackId === p.flagAtk + 8192)) mult *= 1 + M.dashNextBonusPct / 100;
        if ((f & (HITF.FINISHER | HITF.HEAVY)) && M.heavyBonusPct > 0) mult *= 1 + M.heavyBonusPct / 100;
        if ((f & HITX.SPECIAL) && M.executeBelowPct > 0 && t.maxHp > 0 && t.hp / t.maxHp < M.executeBelowPct / 100) mult *= M.executeMult;
        if (f & HITX.SKILL) mult *= M.skillDamageMult;
        if (M.highHpDamagePct > 0 && p.hp > p.maxHp * M.highHpAbovePct / 100) mult *= 1 + M.highHpDamagePct / 100;
        if (rules.includes('ire')) mult *= ireMult(p);
        const shatters = (f & (HITF.FINISHER | HITF.HEAVY | HITF.PLUNGE | HITX.SWAP)) !== 0;
        const sh = shatter(t, shatters, M.shatterMult);
        if (sh > 1) { mult *= sh; stats.shatters++; events.emit('x:shatter', t.id, Math.round(cxOf(t)), Math.round(cyOf(t))); sfx('shatter', cxOf(t), cyOf(t)); }
        // crit: hashed by (seed, swings, target), never by draw order; a Mark adds its bonus
        const chance = o.critChance() + markCritBonus(t);
        if (chance > 0 && hash3(seed, p.swings, hit.targetId) / 4294967296 < chance) {
          mult *= M.critMult * (isBurning(t) ? 1 + M.burningCritBonusPct / 100 : 1);
          hit.flags |= HITF.CRIT;
          if (hit.hitstop < T.hitstop.critParryEliteKill) hit.hitstop = T.hitstop.critParryEliteKill;
        }
      }
      hit.damage *= mult;
      hit.poiseMult = weightPoiseMult(t);
    },

    /** a PLAYER hit dealt damage (hits.onHit): the slot's statuses and procs @param {any} hit */
    dealt(hit) {
      const t = hit.target, f = hit.flags, p = player();
      if (!t || !p || (f & (HITX.STATUS | HITX.PROC))) return;
      let bits = 0;
      const special = (f & HITX.SPECIAL) !== 0, swap = (f & HITX.SWAP) !== 0, skill = (f & HITX.SKILL) !== 0, dash = (f & HITX.DASH) !== 0;
      const attack = !special && !swap && !skill && !dash;
      if (attack) {
        bits |= burnOn(t, M.atkBurn);
        if (M.atkChill > 0) bits |= applyChill(t, M.atkChill, M.frozenF);
        if (M.atkResonance > 0) bits |= chimeCheck(t, applyResonance(t, M.atkResonance));
        if (M.markEveryNth > 0 && (++p.hitN % M.markEveryNth) === 0) bits |= applyMark(t);
        if ((f & (HITF.FINISHER | HITF.HEAVY)) && M.heavyWeight > 0) bits |= applyWeight(t, M.heavyWeight);
        if (p.flagAtk >= 0 && (hit.attackId === p.flagAtk || hit.attackId === p.flagAtk + 8192) && M.dashNextResonance > 0) bits |= chimeCheck(t, applyResonance(t, M.dashNextResonance));
      }
      if (special) {
        bits |= burnOn(t, M.specialBurn);
        if (M.specialChimeDamage > 0) queue(Q.CHIME, cxOf(t), cyOf(t), M.specialChimeDamage * M.chimeDamageMult, STATUS.resonance.chime_radius_px, STATUS.resonance.chime_targets);
      }
      if (swap) {
        stats.swapHits++;
        if (M.swapFrozenF > 0) bits |= freeze(t, M.swapFrozenF);
        if (M.swapPullPx > 0) { const dir = Math.sign(p.x + 6 - cxOf(t)) || -1, d = Math.min(M.swapPullPx, Math.abs(p.x + 6 - cxOf(t)) - 10); if (d > 0) shove(t, dir * d * 12); }
        if (M.swapWeight > 0) bits |= applyWeight(t, M.swapWeight);
      }
      if (skill) skillOnHit(t, p.skillId);
      if (dash && M.dashMarks > 0) bits |= applyMark(t);
      if ((hit.flags & HITF.CRIT) && M.critBurn > 0) bits |= burnOn(t, M.critBurn);
      report(t, bits);
    },

    /** after hits.resolve(): the queued chimes, blasts, quakes and Mark jumps */
    afterResolve() {
      if (inProc) return;
      inProc = true;
      for (let k = 0; k < q.n; k++) {
        const kind = q.kind[k], x = q.x[k], y = q.y[k];
        if (kind === Q.CHIME) {
          stats.chimes++;
          events.emit('x:chime', Math.round(x), Math.round(y), q.r[k]); sfx('chime', x, y);
          const n = near(x, y, q.r[k], q.n2[k]);
          for (let j = 0; j < n; j++) {
            const t = reg.t[order[j]];
            let d = q.dmg[k], fl = HITX.PROC;
            if (M.chimeCritMarked > 0 && t.status && t.status.mark) { d *= M.critMult; fl |= HITF.CRIT; }
            deal(t, d, fl, 0, 0);
          }
        } else if (kind === Q.BLAST || kind === Q.QUAKE) {
          if (kind === Q.BLAST) { stats.blasts++; events.emit('x:blast', Math.round(x), Math.round(y), q.r[k]); sfx('paper_burn', x, y); }
          else { stats.quakes++; events.emit('x:quake', Math.round(x), Math.round(y), q.r[k]); sfx('millstone_wave', x, y); }
          const n = near(x, y, q.r[k], REG);
          for (let j = 0; j < n; j++) {
            const t = reg.t[order[j]];
            const d = deal(t, q.dmg[k], HITX.PROC | HITF.HEAVY, (cxOf(t) >= x ? 1 : -1) * 140, 60);
            if (d > 0 && q.w[k] > 0) report(t, applyWeight(t, q.w[k]));
          }
        } else if (kind === Q.MARKJUMP) {
          const n = near(x, y, STATUS.mark.jumps_on_death_radius_px, 1);
          if (n > 0) { const t = reg.t[order[0]]; stats.markJumps++; report(t, applyMark(t)); events.emit('x:mark-jump', Math.round(x), Math.round(y), Math.round(cxOf(t)), Math.round(topOf(t))); sfx('mark_jump', x, y); }
        }
      }
      q.n = 0; inProc = false;
    },

    // ---- pc hooks -------------------------------------------------------------------------------------------------------
    /** @param {any} p @param {number} dmg */
    incoming(p, dmg) {
      let d = dmg * sleepMult(p);
      if (p.hurtDrT > 0) d *= 1 - M.hurtDrPct / 100;
      if (M.stillDrPct > 0 && (p.standing || p.state === 'stillness')) d *= 1 - Math.min(90, M.stillDrPct) / 100;
      if (p.shield > 0) { const s = Math.min(p.shield, d); p.shield -= s; d -= s; stats.shieldBlocked += s; if (s > 0) events.emit('x:shield-hit', p.shield, p.x + 6, p.y + 14); }
      return Math.round(d * 100) / 100;
    },
    /** @param {any} p */
    onHurt(p) {
      if (rules.includes('ire')) { const was = ireHot(p); ireOnHurt(p); p.sinceAttack = 0; if (!was && ireHot(p)) { events.emit('x:ire', p.ire); sfx('ire_threshold', p.x + 6, p.y + 14); } }
      if (M.hurtDrPct > 0) p.hurtDrT = M.hurtDrF;
      if (M.hurtChill > 0 && lastAttacker) {
        const i = regFind(lastAttacker);
        if (i >= 0 && alive(reg.t[i])) report(reg.t[i], applyChill(reg.t[i], M.hurtChill, M.frozenF));
      }
      p.shield = p.shield | 0;
    },
    /** an attack began (weapon attacks only; external attacks pass too) */
    started(p, def) {
      p.sinceAttack = 0;
      if (def.kind === ATK.SWAP || def.kind === ATK.SKILL) return;
      p.flagAtk = -1;
      if (p.dashArmed) { p.dashArmed = false; p.flagAtk = p.atkSerial; }
      if (p.mimicLeft > 0 && def.special !== 'vault') { p.mimicLeft--; p.mimicSerial = p.atkSerial; events.emit('x:mimic-copy', p.atkSerial, Math.round(p.mimicX), Math.round(p.mimicY), p.mimicDir); }
      else p.mimicSerial = -1;
    },
    /** who hit the hero (the kit sets this before pc.hurt) @param {number} id */
    attackedBy(id) { lastAttacker = id | 0; },

    // ---- registry wrap (the kit installs these on its hit system) ---------------------------------------------------------
    regClear, regAdd,
    /** an enemy / kit target died ('kill' event) @param {number} id @param {number} x @param {number} y */
    onKill(id, x, y) {
      const i = regFind(id), t = i >= 0 ? reg.t[i] : null, st = t ? t.status : null;
      if (st && !st.done) {
        st.done = true;
        if (st.burn > 0 && M.burnDeathDamage > 0) queue(Q.BLAST, x, y, M.burnDeathDamage, M.burnDeathRadius, REG);
        if (st.mark) queue(Q.MARKJUMP, x, y, 0, 0, 1, id);
      }
      const p = player();
      if (p && rules.includes('ire') && ireHot(p) && t && !t.revived && revive.n < REVIVES) {
        const k = revive.n++;
        revive.id[k] = id; revive.x[k] = x; revive.y[k] = y; revive.t[k] = IRE.revive_after_f; revive.type[k] = String(t.type ?? '');
        t.revived = true;
      }
      // a death queued outside resolve (a Burn tick, a chime) runs its procs now
      if (!o.resolving() && !inProc) sys.afterResolve();
    },

    // ---- affliction entry points for rooms and enemies ----------------------------------------------------------------------
    /** pollen or a garland touched the hero (deva) @returns {boolean} fell asleep */
    pollen(p) {
      if (!rules.includes('drowsiness')) return false;
      const slept = drowsyTouch(p, inLamp(p.x + 6, p.y + 14));
      if (slept) { events.emit('x:asleep', p.x + 6, p.y + 14); sfx('asleep', p.x + 6, p.y + 14); }
      return slept;
    },
    /** is a point inside warm light (braziers, the Wayside Lamp) */
    warmAt, inLamp,
    /** wear a mask (the hub's choice, a Mask Hall) @param {any} p @param {string} id */
    wear(p, id) { initBody(p); const s = wearMask(p, id); if (run) { run.masks = [p.masks[0], p.masks[1]]; run.activeMask = p.maskActive; } events.emit('x:mask', id, s); sfx('mask_pickup', p.x + 6, p.y + 14); return s; },
    /** forget the worn mask's skill cooldown (the shop's reroll) */
    resetSkill(p) { p.skillCd[p.maskActive | 0] = 0; },
    /** Joss income through the modifiers (kills: Bo's stone and Thin Throat) */
    jossIncome: (n, kill = false) => jossIncome(n, M, kill),
    /** is the afflication rule live here */
    has: (rule) => rules.includes(rule),
    keepsakeOps,

    /** JSON-safe */
    info(p) {
      const st = [];
      for (let i = 0; i < reg.n && st.length < 12; i++) { const t = reg.t[i]; const s = t && t.status ? statusInfo(t) : null; if (s) st.push({ id: reg.id[i], ...s }); }
      return {
        rules, realm, half, mods: mods.changed(), stats: { ...stats },
        body: p ? { masks: p.masks, maskActive: p.maskActive, swapCd: p.swapCd, skillCd: p.skillCd, skill: p.skillId, skillPhase: p.skillPhase,
          ire: Math.round(p.ire ?? 0), frost: Math.round(p.frost ?? 0), drowsy: Math.round(p.drowsy ?? 0), asleepT: p.asleepT ?? 0, frozenT: p.frozenT ?? 0,
          greed: !!p.greed, shield: p.shield ?? 0, revealR: Math.round(p.revealR ?? 0), mimicLeft: p.mimicLeft ?? 0 } : null,
        statuses: st, trail: trail.n, steam: steam.n, lamp: lamp.live ? { x: lamp.x, y: lamp.y, life: lamp.life } : null, revives: revive.n,
      };
    },
  };
  return sys;
}
