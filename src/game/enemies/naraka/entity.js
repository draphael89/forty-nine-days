// NarakaEnemy: the shared Enemy class (../enemy.js) carrying realm II data. Owner: NARAKA enemy
// builder (R5). DOM-free.
//
// Why a subclass with a re-init: ../enemy.js looks its numbers up in ../data.js (ENEMY_DATA and
// TUNING, both frozen, realm I only) and that file is not this builder's. The constructor lets the
// base class build itself as a placeholder, then swaps in the naraka data, body, seeded stream and
// behaviour. Every method, reaction and hook of the base class is inherited unchanged, so a change
// to the framework reaches these enemies too. A registration seam in the framework would remove the
// re-init (contract request filed, docs/contract-requests.md R5 NARAKA).
//
// Additions over the base:
//   beh.onLethal(e, world, from) -> true   the behaviour takes the killing blow over (the Lotus
//                                          Penitent's last bloom); it calls e.finishDeath() later
//   beh.deadTick(e, world)                 called every tick of the dead state

import { Mover } from '../../../engine/phys/mover.js';
import { createRng, hash4, hashString } from '../../../engine/core/rng.js';
import { Enemy } from '../enemy.js';
import { ELITE } from '../data.js';
import { NARAKA_DATA, NARAKA_TUNING } from './data.js';

const PLACEHOLDER = 'needle_neck', NO_BEH = Object.freeze({ update() {} });
/** behaviour sub label -> the sound id of its tell (src/engine/audio ids, contract-requests R5 AUDIO DIRECTOR) */
export const TELL_SFX = Object.freeze({ paw: 'ox_skull_warden_tell', measure: 'line_snap', raise: 'linewright_tell', bloom: 'lotus_penitent_tell', lastbloom: 'ice_bloom' });

export class NarakaEnemy extends Enemy {
  /**
   * @param {any} sys @param {string} type @param {any} beh
   * @param {{ id: number, x: number, y: number, seed: number, elite?: boolean, trait?: string, facing?: number, wave?: number, hpMult?: number }} o
   * @param {any} [D] data row (default NARAKA_DATA[type]) @param {any} [T] tuning row (default NARAKA_TUNING[type])
   */
  constructor(sys, type, beh, o, D = NARAKA_DATA[type], T = NARAKA_TUNING[type]) {
    if (!D || !T) throw new Error(`unknown naraka enemy type '${type}'`);
    super(sys, PLACEHOLDER, NO_BEH, o);
    this.type = type; this.beh = beh; this.D = D; this.T = T;
    this.realm = 'naraka';
    this.flyer = !!D.flyer;
    const bw = T.hurtbox[0], bh = T.hurtbox[1];
    this.body = new Mover({ x: Math.round(o.x - bw / 2), y: Math.round(this.flyer ? o.y - bh / 2 : o.y - bh), w: bw, h: bh });
    this.body.noOneWay = this.flyer;
    this.w = bw; this.h = bh;
    this.x = this.body.x; this.y = this.body.y; this.px = this.x; this.py = this.y;
    // own seeded stream: type + spawn position + room seed, never list order (same recipe as the base)
    this.rng = createRng(hash4(o.seed >>> 0, hashString(type), Math.round(o.x), Math.round(o.y)));
    this.fxSeed = this.rng.next();
    this.facing = o.facing ? (o.facing < 0 ? -1 : 1) : (this.rng.chance(0.5) ? 1 : -1);
    this.trait = this.elite ? (o.trait ?? ELITE.traits[this.rng.int(0, ELITE.traits.length - 1)]) : null;
    this.maxHp = Math.round(D.hp * (this.elite ? ELITE.hp_mult : 1) * (o.hpMult ?? 1));
    this.hp = this.maxHp;
    this.speedMult = this.trait === 'swift' ? 1.4 : 1;
    this.ward = this.trait === 'shielded' ? 1 : 0;
    beh.init?.(this);
  }

  /**
   * The base wind-up, but the 'telegraph' event carries the AUDIO DIRECTOR's sound id for the tell (contract-requests
   * R5 AUDIO: any sfx id is a valid kind) instead of the behaviour's sub label, so every tell sounds on its first frame.
   */
  startWindup(kind, sub, lockFrac) {
    const ev = this.sys.events, self = this;
    if (!ev) return super.startWindup(kind, sub, lockFrac);
    const emit = ev.emit;
    ev.emit = function (type, a, b, c, d) { return emit.call(this, type, a, type === 'telegraph' && a === self.id ? (TELL_SFX[b] ?? b) : b, c, d); };
    try { return super.startWindup(kind, sub, lockFrac); } finally { ev.emit = emit; }
  }

  updateDead(world) {
    super.updateDead(world);
    this.beh.deadTick?.(this, world);
  }

  /** @param {any} world @param {number} [from] */
  die(world, from = 0) {
    if (this.dying) return;
    if (!this.lastRites && this.beh.onLethal?.(this, world, from) === true) { this.lastRites = true; this.lastFrom = from; this.hp = 0; this.hittable = false; return; }
    super.die(world, from);
  }

  /** the behaviour's last act is over: die for real */
  finishDeath(world) { this.lastRites = true; super.die(world, this.lastFrom ?? 0); }
}

/**
 * Is (x, y) inside a WARM light (DESIGN_LOCK lotus_penitent weakness)? `lights` is the room's baked
 * light list ({ x, y, radius, color, intensity }); a light is warm when its red clearly leads its blue.
 * @param {any[] | null} lights @param {number} x @param {number} y @param {number} frac share of the radius that counts
 */
export function inWarmLight(lights, x, y, frac) {
  if (!lights) return false;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    if (!l || !(l.radius > 0) || (l.intensity ?? 1) <= 0.05 || l.cold === true) continue;
    const c = typeof l.color === 'number' ? l.color : typeof l.color === 'string' ? parseInt(l.color.replace('#', ''), 16) : 0xffffff, r = (c >> 16) & 255, b = c & 255;
    if (l.warm !== true && !(r > 120 && r > b * 1.5)) continue;
    const dx = l.x - x, dy = l.y - y, rr = l.radius * frac;
    if (dx * dx + dy * dy <= rr * rr) return true;
  }
  return false;
}
