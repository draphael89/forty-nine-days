// Enemy projectiles and lingering hazards: the Broker's coins and the Moth's burning paper.
// Owner: ENEMY builder (R4). DOM-free; a fixed pool, nothing allocated per tick.
//
//   coin   thrown on an arc that passes through the locked aim point; ricochets ONCE off a solid
//          (DESIGN_LOCK bone_broker "3 coins that ricochet once"), and is spent on the second contact
//          or when it hits. Each coin is an active hitbox, so it wears the wrath rim (LOCK 2.4).
//   paper  a burning scrap shed by an Ignite Dive (or by a hazard-trail elite). It drifts down,
//          lies where it lands and burns for 90 f, dealing 4 per 0.5 s to whoever stands in it.

import { VERB, TUNING, HZ } from './data.js';

export const PK = Object.freeze({ COIN: 1, PAPER: 2 });
const DT = 1 / HZ, CAP = 96;
const VM = VERB.lantern_moth, TB = TUNING.bone_broker, DEG = Math.PI / 180;

export function createProjectiles(sys) {
  /** @type {any[]} */
  const pool = [];
  for (let i = 0; i < CAP; i++) pool.push({ alive: false, kind: 0, id: 0, ownerId: 0, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, age: 0, life: 0, bounces: 0, dmg: 0, landed: false, attackId: 0, seed: 0 });
  let live = 0;

  function take() {
    for (let i = 0; i < CAP; i++) if (!pool[i].alive) return pool[i];
    // full: recycle the oldest scrap of paper, never refuse a coin silently
    let old = null;
    for (let i = 0; i < CAP; i++) if (pool[i].kind === PK.PAPER && (!old || pool[i].age > old.age)) old = pool[i];
    if (old) kill(old);
    return old;
  }
  function kill(p) { if (!p.alive) return; p.alive = false; live--; sys.hits?.endAttack(p.attackId); sys.byId.delete(p.id); }
  function init(p, kind, owner, x, y, vx, vy, life, dmg) {
    p.alive = true; p.kind = kind; p.id = sys.newId(); p.ownerId = owner.id; p.x = x; p.y = y; p.px = x; p.py = y; p.vx = vx; p.vy = vy;
    p.age = 0; p.life = life; p.bounces = 0; p.dmg = dmg; p.landed = false; p.attackId = p.id * 64; p.seed = owner.rng.next();
    live++; sys.byId.set(p.id, p);
    sys.events?.emit('projectile:spawn', p.id, kind === PK.COIN ? 'coin' : 'paper', Math.round(x), Math.round(y));
    return p;
  }

  const P = {
    pool, CAP,
    get count() { return live; },
    /** throw one coin from (x, y) so its arc passes through (ax, ay), turned by `spreadDeg` */
    coin(owner, x, y, ax, ay, spreadDeg = 0) {
      const p = take(); if (!p) return null;
      const dx = ax - x, dy = ay - y, dist = Math.hypot(dx, dy);
      const tau = Math.max(0.4, Math.min(0.95, dist / TB.coin_speed));
      let vx = dx / tau, vy = dy / tau - 0.5 * TB.coin_gravity * tau;
      if (spreadDeg) { const c = Math.cos(spreadDeg * DEG * Math.sign(dx || 1)), s = Math.sin(spreadDeg * DEG * Math.sign(dx || 1)); const nx = vx * c - vy * s; vy = vx * s + vy * c; vx = nx; }
      return init(p, PK.COIN, owner, x, y, vx, vy, TB.coin_life_f, owner.D.damage);
    },
    /** shed one burning scrap */
    paper(owner, x, y, vx = 0, vy = 0, landed = false) {
      const p = take(); if (!p) return null;
      init(p, PK.PAPER, owner, x, y, vx, vy, VM.paper_f, VM.paper_damage);
      p.landed = landed;
      return p;
    },
    clear() { for (let i = 0; i < CAP; i++) if (pool[i].alive) kill(pool[i]); },

    update(map) {
      for (let i = 0; i < CAP; i++) {
        const p = pool[i];
        if (!p.alive) continue;
        p.px = p.x; p.py = p.y; p.age++;
        if (p.age > p.life) { kill(p); continue; }
        if (p.kind === PK.COIN) {
          p.vy += TB.coin_gravity * DT;
          let nx = p.x + p.vx * DT, ny = p.y + p.vy * DT;
          if (map.solidAt(nx, p.y)) { p.vx = -p.vx * 0.7; nx = p.x; p.bounces++; sys.events?.emit('sfx', 'hit_stone', p.x, p.y); }
          if (map.solidAt(nx, ny)) { p.vy = -p.vy * 0.62; p.vx *= 0.9; ny = p.y; p.bounces++; sys.events?.emit('sfx', 'hit_stone', p.x, p.y); }
          p.x = nx; p.y = ny;
          if (p.bounces > VERB.bone_broker.ricochets) { sys.fx?.sparks(p.x, p.y, 0); kill(p); }
        } else {
          if (!p.landed) {
            p.vx *= 0.94; p.vy = Math.min(26, p.vy + 60 * DT);
            const nx = p.x + p.vx * DT + Math.sin((p.age + (p.seed & 63)) * 0.3) * 0.25, ny = p.y + p.vy * DT;
            if (map.solidAt(nx, ny + 1)) { p.landed = true; p.y = Math.floor((ny + 1) / 16) * 16 - 1; p.vx = 0; p.vy = 0; }
            else { p.x = nx; p.y = ny; }
          }
          // one damage tick per 0.5 s: a fresh hit-once set every paper_tick_f
          if (p.age % VM.paper_tick_f === 0) sys.hits?.endAttack(p.attackId);
        }
      }
    },

    /** submit this tick's hitboxes (TEAM.ENEMY, may only hit the player) */
    submit(hits, TEAM) {
      for (let i = 0; i < CAP; i++) {
        const p = pool[i];
        if (!p.alive) continue;
        if (p.kind === PK.COIN) hits.hitbox(p.attackId, p.id, TEAM.ENEMY, p.x - 2, p.y - 2, 5, 5, p.dmg, 90, 80, 4, 0, TEAM.PLAYER);
        else if (p.age > 6) hits.hitbox(p.attackId, p.id, TEAM.ENEMY, p.x - 4, p.y - 6, 8, 8, p.dmg, 0, 0, 0, 0, TEAM.PLAYER);
      }
    },
    /** a coin is spent when it connects */
    onHit(p) { if (p.kind === PK.COIN) kill(p); },
    kill,
  };
  return P;
}
