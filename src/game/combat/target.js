// A strikeable body with the standard hit reaction: hp, poise / stagger, knockback, hit flash
// stamp, death and a Joss drop. The training dummy is one; an enemy builder may use it as is, or
// keep its own onHit(hit) (src/game/enemies does) and only follow the field contract below.
// DOM-free, allocation-free per tick. Owner: COMBAT (R4).
//
// TARGET CONTRACT (what the combat kit needs from anything it can hit)
//   id (unique int, not 1: that is the player), x, y, w, h (the hurtbox, world px, top-left),
//   onHit(hit) -> true          apply the damage yourself and write the REAL amount back into
//                               hit.damage (0 = blocked: no hitstop, no sparks, no recovery health);
//                               you may also lower / zero hit.hitstop
//   read by the kit after onHit: hp (<= 0 = this hit killed it), elite (kill = hitstop tier 10)
//   set by the kit before onHit: hit.damage already includes crit (hit.flags & HITF.CRIT) and the
//                               plunge fall bonus; hit.knockX is signed away from the attacker
//   hitTick (optional)          loop tick the last hit is first drawn on (update tick + 1), for poise.js flashAmt()
// Kit-made targets (kit.addTarget(createTarget(...))) get strike() below as their onHit.

import { Mover } from '../../engine/phys/mover.js';
import { hash3 } from '../../engine/core/rng.js';
import { POISE, REACT, applyPoise, decayPoise, startKnock, stepKnock } from './poise.js';
import { HITX } from './weapons.js';

const GRAVITY = 900, MAX_FALL = 300;   // enemy-scale fall (Emberwick content digest §4.1 integrate)

/**
 * @param {{ id: number, x: number, y: number, w?: number, h?: number, hp?: number, poise?: number,
 *           knockMult?: number, elite?: boolean, respawnF?: number, joss?: [number, number] | null }} o
 *   x = centre px, y = feet px. respawnF: ticks after death until it stands up again (0 = stays dead).
 */
export function createTarget(o) {
  const w = o.w ?? 16, h = o.h ?? 34;
  const t = /** @type {any} */ (new Mover({ x: Math.round(o.x - w / 2), y: Math.round(o.y - h), w, h }));
  Object.assign(t, {
    id: o.id, team: 2, hp: o.hp ?? 60, maxHp: o.hp ?? 60, poise: o.poise ?? 0, poiseTaken: 0,
    knockMult: o.knockMult ?? 1, knockDecel: 0, elite: !!o.elite, hitstun: 0, breaks: 0, staggers: 0, hitsTaken: 0,
    hitTick: -9999, lastHitFrom: 1, lastDamage: 0, dead: false, deadTicks: 0, kills: 0,
    respawnF: o.respawnF ?? 0, joss: o.joss === undefined ? [1, 3] : o.joss, facing: -1,
    /** spring the art leans on when struck: displacement px and its velocity */
    lean: 0, leanV: 0, prevX: 0, prevY: 0,
  });
  t.prevX = t.x; t.prevY = t.y;
  return t;
}

/**
 * The standard reaction to a hit. @param {any} t target @param {import('../../engine/phys/hitbox.js').Hit} hit
 * @param {{ tick: number, events: any, seed: number, poiseMult: number, hitstun: number,
 *           dropJoss: (x: number, y: number, n: number, id: number) => void }} cx
 */
export function strike(t, hit, cx) {
  if (t.dead) { hit.damage = 0; hit.hitstop = 0; return; }
  const dmg = Math.max(0, Math.round(hit.damage));
  hit.damage = dmg;
  t.hp = Math.max(0, t.hp - dmg);
  t.hitTick = cx.tick + 1; t.lastDamage = dmg; t.hitsTaken++;      // + 1: the loop tick this hit is first DRAWN on (the loop counts up before it renders)
  const from = Math.sign(hit.knockX) || 1;
  t.lastHitFrom = from;
  t.leanV += from * (60 + Math.min(240, Math.abs(hit.knockX)));       // the art rocks even when armour holds
  if (t.hp <= 0) {
    t.dead = true; t.deadTicks = 0; t.hitstun = 0; t.poiseTaken = 0; t.kills++;
    startKnock(t, hit.knockX, hit.knockY);
    const mx = Math.round(t.x + t.w / 2), my = Math.round(t.y + t.h / 2);
    cx.events.emit('kill', t.id, mx, my, -from);                    // 4th: the side the blow came from (R10; `from` here is the push)
    if (t.joss) cx.dropJoss(mx, my, t.joss[0] + (hash3(cx.seed, t.id, t.kills) % (t.joss[1] - t.joss[0] + 1)), t.id);
    return;
  }
  // R5: status damage (Burn ticks, the lamp, steam) hurts and flashes but never staggers or knocks back
  if (hit.flags & HITX.STATUS) return;
  const res = applyPoise(t, dmg * cx.poiseMult);
  if (res === POISE.ARMOUR) return;
  const stun = res === POISE.BREAK ? (t.poise >= 100 ? REACT.breakStunF : cx.hitstun * 2) : cx.hitstun;
  if (stun > t.hitstun) t.hitstun = stun;
  if (res === POISE.BREAK) t.breaks++; else t.staggers++;
  startKnock(t, hit.knockX, hit.knockY);
  cx.events.emit('x:stagger', t.id, t.hitstun, res);
}

/** One sim tick: timers, knockback friction, gravity, collision, the lean spring, respawn. @param {any} t @param {any} map @param {number} dt */
export function stepTarget(t, map, dt) {
  t.prevX = t.x; t.prevY = t.y;
  if (t.hitstun > 0) t.hitstun--;
  // R5: Frozen / Grounded (src/game/systems/status.js stHold) hold the target where it stands
  if (t.stHold > 0) { t.vx = 0; t.knockDecel = 0; }
  decayPoise(t);
  if (t.grounded) stepKnock(t);
  t.vy = Math.min(MAX_FALL, t.vy + GRAVITY * dt);
  if (t.moveX(map, t.vx * dt)) { t.vx = 0; t.knockDecel = 0; }
  if (t.moveY(map, t.vy * dt)) t.vy = 0;
  t.contacts(map);
  if (t.grounded && t.vy > 0) t.vy = 0;
  // lean: a damped spring (k 0.18, damping 0.82 per tick), fixed step, deterministic
  t.leanV = (t.leanV - t.lean * 60 * 0.18) * 0.82; t.lean += t.leanV * dt;
  if (Math.abs(t.lean) < 0.02 && Math.abs(t.leanV) < 0.5) { t.lean = 0; t.leanV = 0; }
  if (t.dead) {
    t.deadTicks++;
    if (t.respawnF > 0 && t.deadTicks >= t.respawnF) { t.dead = false; t.hp = t.maxHp; t.deadTicks = 0; t.poiseTaken = 0; t.hitstun = 0; }
  }
}
