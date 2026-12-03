// Base enemy: the shared body, state scaffolding, senses, telegraph, hit reactions, poise,
// death and elite traits. Each enemy type is a behaviour object (needle_neck.js, lantern_moth.js,
// bone_broker.js) that this class drives. Owner: ENEMY builder (R4). DOM-free.
//
// It has the shape ARCHITECTURE §6.5 specifies for `Entity` (id, type, x, y, w, h, vx, vy, hp,
// facing, dead, hittable, update(dt, world), draw(r, alpha), hurtbox(out), hitbox(out), onHit(hit),
// onRemove()). src/engine/world/entity.js does not exist yet (SPEC), so nothing is imported from
// it; when PHYS ships it this class can extend it without changing a field.
//
// Technique from the Emberwick content digest §4.1 (one base class: a mover body, its own seeded
// RNG from the spawn position, integrate with gravity 900 / max fall 300, weight classes for
// knockback, a telegraph with a floor and an aim lock, attack tokens, room grace).
//
// States are the ten in data.js STATES. A type's own beats (eat, stuck, dive, pullout, toll ...)
// are a `sub` label inside one of them, so `info()` and the checks read one vocabulary.
//
// Hits: the engine hit system (phys/hitbox.js) never touches hp. onHit() applies the damage
// itself, writes the real amount back into `hit.damage` (0 and no hitstop for a block, x2 for a
// stuck neck), sets the flash and knockback, and returns true.

import { Mover } from '../../engine/phys/mover.js';
import { createRng, hash4, hashString } from '../../engine/core/rng.js';
import { ENEMY_DATA, ELITE, TUNING, STATES, HITF_PLUNGE, HITF_LAUNCH, HITF_SPIKE, telegraphTicks, HZ } from './data.js';
import { HITF } from '../../engine/phys/hitbox.js';
import { createTelegraph, TG } from './director.js';

const DT = 1 / HZ;
const STATE_SET = new Set(STATES);

/** senseAhead results */
export const AHEAD = Object.freeze({ CLEAR: 0, WALL: 1, LEDGE: 2, HAZARD: 3 });

export class Enemy {
  /**
   * @param {any} sys the enemy system (director, events, rng seed, spawn helpers)
   * @param {string} type key of ENEMY_DATA
   * @param {any} beh behaviour object
   * @param {{ id: number, x: number, y: number, seed: number, elite?: boolean, trait?: string, facing?: number, wave?: number, hpMult?: number }} o
   *   x = centre px, y = FEET px for walkers / centre px for flyers
   */
  constructor(sys, type, beh, o) {
    const D = ENEMY_DATA[type], T = TUNING[type];
    if (!D || !T) throw new Error(`unknown enemy type '${type}'`);
    this.sys = sys; this.type = type; this.beh = beh; this.D = D; this.T = T;
    this.id = o.id;
    this.flyer = !!D.flyer;
    const bw = T.hurtbox[0], bh = T.hurtbox[1];
    this.body = new Mover({ x: Math.round(o.x - bw / 2), y: Math.round(this.flyer ? o.y - bh / 2 : o.y - bh), w: bw, h: bh });
    this.body.noOneWay = this.flyer;
    this.w = bw; this.h = bh;
    this.x = this.body.x; this.y = this.body.y; this.px = this.x; this.py = this.y;
    this.vx = 0; this.vy = 0;
    this.spawnX = o.x; this.spawnY = o.y; this.wave = o.wave ?? 0;
    /** own seeded stream: type + spawn position + room seed, never list order */
    this.rng = createRng(hash4(o.seed >>> 0, hashString(type), Math.round(o.x), Math.round(o.y)));
    this.fxSeed = this.rng.next();
    this.facing = o.facing ? (o.facing < 0 ? -1 : 1) : (this.rng.chance(0.5) ? 1 : -1);

    // elite: halo + x2.5 HP + one seeded trait (WORLD_BIBLE §6, DESIGN_LOCK elites)
    this.elite = !!o.elite;
    this.trait = this.elite ? (o.trait ?? ELITE.traits[this.rng.int(0, ELITE.traits.length - 1)]) : null;
    this.maxHp = Math.round(D.hp * (this.elite ? ELITE.hp_mult : 1) * (o.hpMult ?? 1));
    this.hp = this.maxHp;
    this.speedMult = this.trait === 'swift' ? 1.4 : 1;
    /** trait 'shielded': a ward that eats one hit, then recharges */
    this.ward = this.trait === 'shielded' ? 1 : 0; this.wardT = 0;
    this.trailAcc = 0;

    this.state = 'idle'; this.sub = ''; this.st = 0; this.stDur = 0;
    this.dead = false;          // Entity contract: true = remove me (after the death animation)
    this.dying = false;
    this.hittable = true;
    this.grounded = false;
    /** token kind held ('melee' | 'ranged') or null */
    this.token = null;
    this.tg = createTelegraph();
    /** wrath rim on (wind-up or active hitbox): the ONLY times magenta may show (LOCK 2.4) */
    this.rim = false;
    this.cooldown = 0;
    this.attackSeq = 0; this.attackId = 0; this.attackLive = false; this.attackHit = false;
    // reactions
    this.flashT = 0; this.knockT = 0; this.knockV = 0; this.knockT0 = 0;
    /** R8 juggle: 0 none | 1 airborne | 2 spiked (falling fast); hits taken in this juggle */
    this.juggle = 0; this.juggleHits = 0;
    this.poise = 0; this.poiseT = 0;
    this.dmgMult = 1;           // set by the behaviour (stuck neck x2)
    this.lastHitFrom = 0;       // -1 / +1: side the last hit came from
    this.loot = 0;              // Joss it ate (dropped again on death)
    this.target = null;         // current target object ({x, y, w, h} player or a joss drop)
    /** animation request for the view: clip name, ticks into it, span length (0 = loop by ticks) */
    this.anim = { name: 'idle', t: 0, dur: 0 };
    this.emis = 1;              // 0..1 multiplier on the type's own light (ember, lantern)
    this.dissolve = 0;          // 0..1 while the dead body dissolves
    this.thrown = false;        // R10: the death throw's hop is in the air (integrate keeps it on its ledge)
    beh.init?.(this);
  }

  get cx() { return this.body.x + this.w / 2; }
  get cy() { return this.body.y + this.h / 2; }
  get feetY() { return this.body.y + this.h; }

  /** @param {string} state one of STATES @param {string} [sub] @param {number} [dur] ticks (0 = open-ended) */
  go(state, sub = '', dur = 0) {
    if (!STATE_SET.has(state)) throw new Error(`enemy state '${state}' is not in STATES`);
    this.state = state; this.sub = sub; this.st = 0; this.stDur = dur;
    if (state !== 'windup' && state !== 'attack') { this.rim = false; this.tg.cancel(); }
    if (state !== 'attack') this.endAttack();
    if (state === 'recover' || state === 'hurt' || state === 'stagger' || state === 'dead' || state === 'idle' || state === 'patrol') this.releaseToken();
  }

  releaseToken() { this.sys.director.release(this); }

  face(x) { if (x > this.cx + 1) this.facing = 1; else if (x < this.cx - 1) this.facing = -1; }

  /** clip request for the view */
  play(name, dur = 0) { if (this.anim.name !== name || this.anim.dur !== dur) { this.anim.name = name; this.anim.t = 0; this.anim.dur = dur; } }

  // ---- senses -----------------------------------------------------------------------------------

  /** distance to a box centre @param {{x:number,y:number,w?:number,h?:number}} o */
  dxTo(o) { return o.x + (o.w ?? 0) / 2 - this.cx; }
  dyTo(o) { return o.y + (o.h ?? 0) / 2 - this.cy; }

  /** can it see the box centre (no solid tile on the line) */
  sees(map, o) {
    const dx = this.dxTo(o), dy = this.dyTo(o), d = Math.hypot(dx, dy);
    if (d < 1) return true;
    return map.raycast(this.cx, this.cy, dx, dy, d) >= d;
  }

  /** what is one step ahead on the ground: wall, ledge, hazard or clear */
  senseAhead(map, dir, reach = 6) {
    const b = this.body;
    const fx = dir > 0 ? b.x + b.w + reach : b.x - reach - 1;
    if (map.solidAt(fx, b.y + b.h - 4) || map.solidAt(fx, b.y + 2)) return AHEAD.WALL;
    if (map.hazardIn(Math.min(fx, b.x), b.y, Math.abs(fx - b.x) + 1, b.h + 2)) return AHEAD.HAZARD;
    const g = map.groundBelow(fx, b.y + b.h - 1, 20, true);
    if (g < 0) return AHEAD.LEDGE;
    return AHEAD.CLEAR;
  }

  // ---- telegraph / attack helpers -----------------------------------------------------------------

  /**
   * Claim a token and start the wind-up. Emits 'telegraph' (id, kind, ticks) on its first tick;
   * the audio bridge pairs it with the telegraph sound (WORLD_BIBLE consistency rule 10).
   * @returns {boolean} false when the room rules refuse (grace, caps, gap)
   */
  startWindup(kind, sub, lockFrac) {
    if (this.cooldown > 0 || !this.sys.director.claim(this, kind)) return false;
    const ms = this.sys.telegraphOverride?.[this.type] ?? this.D.telegraph_ms;
    const unsafe = !!this.sys.unsafeTelegraph;
    const dur = unsafe ? Math.ceil((ms * HZ) / 1000) : telegraphTicks(ms);
    this.go('windup', sub, 0);
    this.tg.begin(dur, lockFrac ?? this.T.lock_frac, unsafe);
    this.stDur = this.tg.dur;
    this.rim = true;
    this.vx = 0;
    this.sys.events?.emit('telegraph', this.id, sub, this.tg.dur);
    return true;
  }

  /** a new attack instance (hit-once set) */
  beginAttack() {
    this.attackSeq = (this.attackSeq + 1) & 63;
    this.attackId = this.id * 64 + this.attackSeq;
    this.attackLive = true; this.attackHit = false;
  }
  endAttack() {
    if (this.attackLive) { this.sys.hits?.endAttack(this.attackId); this.attackLive = false; }
  }

  // ---- per tick -----------------------------------------------------------------------------------

  /** @param {number} dt @param {any} world { map, player, tick, lights?, joss } */
  update(dt, world) {
    this.px = this.body.x; this.py = this.body.y;
    this.st++; this.anim.t++;
    if (this.flashT > 0) this.flashT--;
    if (this.cooldown > 0) this.cooldown--;
    if (this.poiseT > 0 && --this.poiseT === 0) this.poise = 0;
    if (this.trait === 'shielded' && this.ward === 0 && --this.wardT <= 0) this.ward = 1;

    if (this.state === 'dead') this.updateDead(world);
    else if (this.state === 'hurt') this.updateHurt(world);
    else if (this.state === 'stagger') this.updateStagger(world);
    else if ((this.stHold ?? 0) > 0) { this.vx = 0; if (this.flyer) this.vy = 0; }   // R6 lead: Frozen / Grounded hold (systems/status.js)
    else this.beh.update(this, world);

    // R6 lead: Chill slow (systems/status.js writes stSlow 0..1)
    const slow = this.stSlow ?? 1;
    if (slow < 1 && this.knockT <= 0) { this.vx *= slow; if (this.flyer) this.vy *= slow; }
    this.integrate(world.map);
    // R8 juggle landing: a spiked body slams (burst damage, one bounce); any juggled body lands into a short stun
    if (this.juggle && this.grounded && this.vy >= 0 && this.st > 2 && !this.dying) {
      const J = TUNING.juggle, spiked = this.juggle === 2;
      this.juggle = 0; this.juggleHits = 0;
      if (spiked) {
        this.hp = Math.max(0, this.hp - J.slamDamage); this.flashT = TUNING.flash_white_f + TUNING.flash_tint_f;
        this.sys.events?.emit('x:juggle-slam', this.cx, this.body.y + this.body.h, J.slamDamage, this.id);
        this.sys.events?.emit('x:dmg', Math.round(this.cx), Math.round(this.body.y), J.slamDamage, HITF.HEAVY);
        this.sys.events?.emit('hitstop', 5); this.sys.events?.emit('shake', 0.5); this.sys.events?.emit('kick', 0, 4);
        if (this.hp <= 0) this.die(world, this.lastHitFrom);
        else { this.vy = J.slamBounce; this.grounded = false; this.go('hurt', '', J.landStunF + 10); }
      } else if (this.state === 'hurt') this.go('hurt', '', J.landStunF);
    }
    if (this.trait === 'hazard_trail' && !this.dying) this.dropTrail(world);
    this.x = this.body.x; this.y = this.body.y;
  }

  integrate(map) {
    const b = this.body;
    let vx = this.vx;
    // R4-fix: the push decays linearly from 2 x knockV to 0 over its ticks (the same distance as a flat knockV)
    if (this.knockT > 0) { vx += this.knockT0 > 0 ? this.knockV * 2 * (this.knockT / this.knockT0) : this.knockV; this.knockT--; }
    if (this.flyer && !this.falling) {
      b.vx = vx; b.vy = this.vy;
      b.moveX(map, vx * DT); b.moveY(map, this.vy * DT);
      this.grounded = false;
    } else {
      // R8: a juggled body falls slower (so a string can keep it up); a spiked one keeps its speed
      if (this.juggle === 2) this.vy = Math.max(this.vy, TUNING.juggle.spikeVy);
      else this.vy = Math.min(TUNING.max_fall, this.vy + TUNING.gravity * (this.juggle === 1 ? TUNING.juggle.gravity : 1) * DT);
      b.vx = vx; b.vy = this.vy;
      // ledge-safe: knockback never pushes a walker off its ledge (R10: nor does the death throw, whose hop leaves the floor)
      if (this.knockT > 0 && (this.grounded || this.thrown) && this.senseAhead(map, Math.sign(vx) || 1, 2) === AHEAD.LEDGE) vx = 0;
      b.moveX(map, vx * DT);
      if (b.moveY(map, this.vy * DT)) this.vy = 0;
      b.contacts(map);
      this.grounded = b.grounded;
    }
  }

  updateHurt(world) {
    this.vx = 0;
    if (this.flyer && !this.falling) this.vy *= 0.8;
    const dur = this.stDur || TUNING.hitstun_f;
    this.play('hurt', dur);
    if (this.juggle && !this.grounded) return;                       // R8: held in hurt until it lands
    if (this.st >= dur) this.beh.afterHurt ? this.beh.afterHurt(this, world) : this.go('approach');
  }

  updateStagger(world) {
    this.vx = 0;
    this.play('stagger', 0);
    if (this.st >= TUNING.stagger_f) { this.poise = 0; this.beh.afterHurt ? this.beh.afterHurt(this, world) : this.go('approach'); }
  }

  updateDead(world) {
    this.vx = 0;
    const len = this.beh.deathTicks ?? 40, dis = this.beh.dissolveTicks ?? 28;
    if (this.flyer) this.falling = true;
    this.play('death', len);
    if (this.st === 1) this.beh.onDeathStart?.(this, world);
    if (this.st > len) {
      this.dissolve = Math.min(1, (this.st - len) / dis);
      if (this.st === len + 1) this.sys.fx?.release(this);
      if (this.st >= len + dis) this.dead = true;
    }
  }

  dropTrail(world) {
    this.trailAcc += Math.abs(this.body.x - this.px) + (this.flyer ? Math.abs(this.body.y - this.py) : 0);
    if (this.trailAcc >= 28) { this.trailAcc = 0; this.sys.projectiles.paper(this, this.cx, this.flyer ? this.cy : this.feetY - 4, 0, 0, true); }
  }

  // ---- hits ---------------------------------------------------------------------------------------

  /** this tick's hurtbox into out [x, y, w, h]; returns false when not hittable */
  hurtbox(out) {
    if (!this.hittable || this.dying) return false;
    out[0] = this.body.x; out[1] = this.body.y; out[2] = this.w; out[3] = this.h;
    return true;
  }

  /** this tick's hitbox into out [x, y, w, h, damage]; false when no attack is active */
  hitbox(out) { return this.attackLive && this.state === 'attack' && this.beh.hitbox ? this.beh.hitbox(this, out) : false; }

  /**
   * @param {import('../../engine/phys/hitbox.js').Hit} hit
   * @returns {boolean} true: handled (the hit system skips its default knockback)
   */
  onHit(hit) {
    hit.blocked = false;                                              // hits are pooled: never carry a block over
    if (this.dying) { hit.damage = 0; hit.hitstop = 0; return true; }
    const world = this.sys.world;
    const pl = world?.player;
    // side the blow came from: the attacker's position when known, else the contact point
    let from = 0;
    if (pl && (hit.attackerId === pl.id || hit.attackerId === 0)) from = Math.sign(pl.x + (pl.w ?? 0) / 2 - this.cx);
    if (!from && hit.knockX) from = -Math.sign(hit.knockX);          // the kit signs knockX away from the attacker
    if (!from) from = Math.sign(hit.x - this.cx) || -this.facing;
    this.lastHitFrom = from;
    const plunge = (hit.flags & HITF_PLUNGE) !== 0 || (pl && (pl.state === 'plunge' || pl.state === 'plunge_land') && hit.attackerId === pl.id);

    // elite ward: eats one hit, recharges after 4 s
    if (this.ward > 0) {
      this.ward = 0; this.wardT = 240; this.flashT = TUNING.flash_white_f;
      hit.damage = 0; hit.hitstop = 2; this.sys.events?.emit('sfx', 'hit_stone', this.cx, this.cy);
      return true;
    }
    // type reaction first: 'block' (no damage), or a damage multiplier, or a forced kill
    const r = this.beh.react ? this.beh.react(this, hit, from, plunge, world) : 1;
    if (r === 'block') {
      // R4-fix (combat-feel): a block is felt. A short stop, and a shove back for a body that takes none otherwise.
      hit.damage = 0; hit.hitstop = this.T.block_stop_f ?? 0; this.blockT = 8; hit.blocked = true;
      if (this.T.block_push) this.push(-from * this.T.block_push / 2, 6);
      this.sys.events?.emit('sfx', 'hit_stone', this.cx, this.cy);
      this.sys.fx?.sparks(hit.x, hit.y, from);
      return true;
    }
    let dmg = hit.damage * (typeof r === 'number' ? r : 1) * this.dmgMult;
    if (r === 'kill') dmg = Math.max(dmg, this.hp);
    dmg = Math.max(0, Math.round(dmg));
    hit.damage = dmg;
    this.hp = Math.max(0, this.hp - dmg);
    this.flashT = TUNING.flash_white_f + TUNING.flash_tint_f;
    this.sys.fx?.hit(hit.x, hit.y, from, this);
    // R10: the body is thrown along the blow's own push when it has one (a blast throws outward from its centre)
    if (this.hp <= 0) { this.die(world, hit.knockX ? -Math.sign(hit.knockX) : from); return true; }

    // knockback by weight class (H: none), away from the blow
    const K = TUNING.knock[this.T.weight];
    const kv = hit.knockX !== 0 ? Math.sign(hit.knockX) * Math.max(Math.abs(hit.knockX) * (K[0] / 120), K[0]) : -from * K[0];
    // poise: 0 = every hit interrupts; otherwise damage accumulates until it breaks
    const P = this.D.poise;
    let interrupt = P <= 0, broke = false;
    if (P > 0) {
      this.poise += dmg; this.poiseT = TUNING.poise_reset_f;
      if (this.poise >= P || plunge) { broke = true; }
    }
    if (this.beh.staggerOn?.(this, hit, from, plunge)) broke = true;
    // R4-fix (combat-feel): the finisher's launch reaches real enemies (weapons.js gives it knock [180, 80] and
    // hitstun 24, which only the dummy honoured): a longer stun, a decaying shove by weight, a lift for L / M walkers
    const heavy = (hit.flags & (HITF.FINISHER | HITF.HEAVY)) !== 0, LA = TUNING.launch;
    // R8 JUGGLE: a launcher lifts it; any hit on an airborne juggled body pops it again; a spike drives it down
    const J = TUNING.juggle, jf = J.factor[this.T.weight] ?? 0;
    const launchHit = (hit.flags & HITF_LAUNCH) !== 0, spikeHit = (hit.flags & HITF_SPIKE) !== 0;
    if (jf > 0 && !this.flyer && (launchHit || this.juggle === 1 || (spikeHit && !this.grounded)) && !this.beh.absorbHit?.(this, hit, from)) {
      this.poise = 0; this.juggleHits++;
      if (spikeHit && (this.juggle || !this.grounded)) { this.juggle = 2; this.vy = J.spikeVy; this.push(kv * 0.3, 6); }
      else if (launchHit && this.grounded) { this.juggle = 1; this.juggleHits = 1; this.vy = J.vy * jf; this.grounded = false; this.push(kv * 0.25, 8); }
      else if (this.juggleHits <= J.maxHits) { this.juggle = 1; this.vy = Math.min(J.minPop, J.pop * jf * Math.pow(J.popDecay, this.juggleHits - 1)); this.push(kv * 0.35, 6); }
      this.go('hurt', '', TUNING.hitstun_heavy_f);
      this.beh.onInterrupt?.(this, world);
      this.sys.events?.emit('x:juggle', this.cx, this.cy, this.juggle, this.juggleHits);
      return true;
    }
    if (this.flyer && (launchHit || spikeHit)) this.vy = launchHit ? -160 : 220;
    if (broke) {
      this.poise = 0; this.push(K[0] ? kv : -from * 40, 9);
      this.go('stagger', '', TUNING.stagger_f);
      this.beh.onInterrupt?.(this, world);
    } else if (interrupt && this.beh.absorbHit?.(this, hit, from)) {
      // the hit lands but the state and its timer stay (a stuck neck stays stuck and stays x2): a 2 px flinch
      this.push(-from * TUNING.flinch[0] / 2, TUNING.flinch[1]);
    } else if (interrupt) {
      if (heavy) {
        const k = LA.factor[this.T.weight] ?? 0;
        this.push((kv < 0 ? -1 : 1) * LA.vx * k / 2, LA.f);
        if (k > 0 && !this.flyer && this.grounded) this.vy = LA.vy;
      } else this.push(kv, K[1]);
      if (this.flyer) this.vy = -40;
      this.go('hurt', '', heavy ? TUNING.hitstun_heavy_f : TUNING.hitstun_f);
      this.beh.onInterrupt?.(this, world);
    }
    return true;
  }

  /** a decaying shove: `mean` px/s averaged over `ticks` (it starts at twice that and falls to 0) */
  push(mean, ticks) { this.knockV = mean; this.knockT = ticks; this.knockT0 = ticks; }

  /** @param {any} world @param {number} [from] side the killing blow came from */
  die(world, from = 0) {
    if (this.dying) return;
    this.dying = true; this.hittable = false; this.hp = 0;
    // R10: thrown clear of the blow (TUNING.death_throw), with a short hop for a walker that stood on the floor
    const TH = TUNING.death_throw, wt = this.T.weight;
    this.push(-from * (TH.px * (TH.factor[wt] ?? 1) * HZ) / TH.f, TH.f);
    this.thrown = false;
    if (from && !this.flyer && this.grounded && !this.juggle && (TH.hop[wt] ?? 0) > 0) { this.vy = -TH.hop_v * TH.hop[wt]; this.grounded = false; this.thrown = true; }
    this.go('dead', '', 0);
    const sys = this.sys;
    // 4th argument (R10): the side the blow came from, 0 when nobody struck it (the kit's kill tiers and the burst read it)
    sys.events?.emit('kill', this.id, Math.round(this.cx), Math.round(this.cy), from);
    // Joss drop hook: 1-3 (DESIGN_LOCK currencies), plus whatever it ate; elites drop double
    const n = this.rng.int(TUNING.joss_drop[0], TUNING.joss_drop[1]) * (this.elite ? 2 : 1) + this.loot;
    sys.dropJoss(this.cx, this.flyer ? this.cy : this.feetY - 6, n, this.id);
    if (this.trait === 'splits_on_death') sys.queueSplit(this);
  }

  /** room change / removal */
  onRemove() { this.releaseToken(); this.endAttack(); }

  /** JSON-safe row for __game.info().enemies (HARNESS.md) */
  info() {
    return { id: this.id, type: this.type, x: Math.round(this.cx), y: Math.round(this.flyer ? this.cy : this.feetY), hp: this.hp, state: this.state,
      sub: this.sub, facing: this.facing, elite: this.elite, trait: this.trait, rim: this.rim, token: this.token };
  }
}

export { TG };
