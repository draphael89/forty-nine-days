// The enemy system: spawning, the per-tick order, hit submission, drops, drawing and info.
// Owner: ENEMY builder (R4). DOM-free apart from the renderer handed to draw()/lights().
//
// Use (the integrator wires this into the play scene; see the contract note in CHANGELOG R4):
//
//   const enemies = createEnemySystem({ events, hits });        // hits: the shared phys/hitbox.js system
//   enemies.reset(room.map, { seed: roomSeed, tick, fallIn });   // on room enter (starts the 0.5 s grace)
//   enemies.spawnFromRoom(room);                                 // room.enemies markers
//   per tick:   enemies.update(dt, tick, { map, player, lights });
//               hits.beginTick(); <player boxes>; enemies.submit(hits); hits.resolve(); enemies.afterResolve();
//   per frame:  enemies.lights(renderer); enemies.draw(renderer, alpha);
//
// With no `hits` passed the system owns one and runs begin / submit / resolve itself inside
// update(), with the player's box as the only PLAYER hurtbox (fixture, checks, a scene with no
// combat system yet). Player damage then goes through applyPlayerHit().
//
// Determinism: enemies update in id order; every enemy has its own stream seeded from the room
// seed, its type and its spawn position; fx has a separate stream. No clock, no Math.random.

import { createHitSystem, TEAM } from '../../engine/phys/hitbox.js';
import { hash2, hashString } from '../../engine/core/rng.js';
import { Enemy } from './enemy.js';
import { createDirector } from './director.js';
import { createProjectiles, PK } from './projectiles.js';
import { createEnemyFx } from './fx.js';
import { ENEMY_DATA, VERB, HZ } from './data.js';
import { needleNeck } from './needle_neck.js';
import { lanternMoth } from './lantern_moth.js';
import { boneBroker } from './bone_broker.js';
import { createEnemyView } from './art/view.js';

/** type -> behaviour */
export const BEHAVIOURS = Object.freeze({ needle_neck: needleNeck, lantern_moth: lanternMoth, bone_broker: boneBroker });
export const ENEMY_TYPES = Object.freeze(Object.keys(BEHAVIOURS));

/** first entity id the system hands out (player and props stay below) */
export const ID_BASE = 1024;
/** i-frames a hit gives a plain player object in own-hits mode (DESIGN_LOCK player.tuning hurt_iframes) */
const PLAYER_IFRAMES = 54;

/**
 * @param {{ events?: any, hits?: any, seed?: number, enforceCaps?: boolean, grace?: number, autoCollect?: boolean,
 *           onDropJoss?: (x: number, y: number, amount: number, sourceId: number) => boolean | void,
 *           steadyTelegraphs?: boolean }} [o]
 */
export function createEnemySystem(o = {}) {
  const ownHits = !o.hits;
  const hits = o.hits ?? createHitSystem({ events: o.events ?? null });
  const box = [0, 0, 0, 0, 0];
  /** @type {Enemy[]} */ const list = [];
  /** @type {Enemy[]} */ const splits = [];
  let nextId = ID_BASE, everSpawned = 0;

  const sys = {
    events: o.events ?? null, hits, ownHits,
    director: createDirector({ enforce: o.enforceCaps ?? true, grace: o.grace }),
    /** @type {Map<number, any>} id -> enemy or projectile */
    byId: new Map(),
    /** @type {any} */ projectiles: null,
    fx: createEnemyFx(1),
    /** the world passed to the last update() */
    /** @type {any} */ world: null,
    seed: (o.seed ?? 1) >>> 0, tick: 0,
    /** accessibility: steady wrath glow instead of the 4 f pulse (WORLD_BIBLE §10) */
    steadyTelegraphs: !!o.steadyTelegraphs,
    /** checks only: skip the 0.35 s telegraph floor / override telegraph_ms per type */
    unsafeTelegraph: false, /** @type {Record<string, number> | null} */ telegraphOverride: null,
    enemies: list,
    /**
     * BAIT: Joss lying on the floor that needle-necks walk to and eat (DESIGN_LOCK weakness "Let Go").
     * The player's Let Go must call `enemies.joss.drop(x, y, amount)` (or pass its own list of
     * { x, y, amount, alive, claimed } as world.joss). Kill drops go to the onDropJoss hook first: if the
     * integrator takes them (returns true, e.g. into the combat kit's magnet motes) they are NOT bait.
     * Uneaten bait is picked up again when the player walks over it (after 24 f): 'pickup' ('joss', n)
     * is emitted and the amount is added to world.wallet (default: the player object).
     */
    joss: {
      /** @type {{ id: number, x: number, y: number, vy: number, amount: number, alive: boolean, claimed: number, age: number }[]} */
      items: [],
      drop(x, y, amount) { const j = { id: sys.newId(), x, y, vy: -90, amount, alive: true, claimed: 0, age: 0 }; sys.joss.items.push(j); return j; },
      /** @type {null | ((j: any, e: Enemy) => void)} */ onEaten: null,
    },

    newId: () => nextId++,

    /** room enter: forget everything, restart the grace. @param {any} map */
    reset(map, opts = {}) {
      for (const e of list) e.onRemove();
      list.length = 0; splits.length = 0; sys.byId.clear(); sys.projectiles.clear(); sys.joss.items.length = 0;
      nextId = ID_BASE; everSpawned = 0;
      sys.seed = (opts.seed ?? sys.seed) >>> 0; sys.tick = opts.tick ?? 0;
      sys.fx.reseed(hash2(sys.seed, hashString('enemy-fx')));
      sys.director.enterRoom(sys.tick, !!opts.fallIn);
      if (ownHits) hits.reset();
      sys.world = { map, player: null, tick: sys.tick, lights: null, joss: sys.joss };
    },

    /**
     * @param {string} type @param {number} x centre px @param {number} y feet px (flyers: centre px)
     * @param {{ elite?: boolean, trait?: string, facing?: number, wave?: number, hpMult?: number }} [opts]
     */
    spawn(type, x, y, opts = {}) {
      const beh = BEHAVIOURS[type];
      if (!beh) throw new Error(`unknown enemy type '${type}' (known: ${ENEMY_TYPES.join(', ')})`);
      const e = new Enemy(sys, type, beh, { id: nextId++, x, y, seed: sys.seed, ...opts });
      // walkers snap to the ground under the spawn (search 36 px, Emberwick digest §4.1)
      const map = sys.world?.map;
      if (map && !e.flyer) {
        const g = map.groundBelow(e.cx, e.body.y + e.h - 1, 36, true);
        if (g >= 0) { e.body.y = g - e.h; e.y = e.py = e.body.y; }
      }
      list.push(e); sys.byId.set(e.id, e); everSpawned++;
      return e;
    },

    /** spawn every `enemy` marker of a parsed room (wave filter optional). Marker: { enemy, x, y (px), wave?, elite?, trait?, facing? } */
    spawnFromRoom(room, opts = {}) {
      const out = [];
      for (const m of room.enemies ?? []) {
        if (opts.wave !== undefined && (m.wave ?? 0) !== opts.wave) continue;
        if (!BEHAVIOURS[m.enemy]) continue;
        const flyer = !!ENEMY_DATA[m.enemy].flyer;
        out.push(sys.spawn(m.enemy, m.x, flyer ? m.y - 8 : m.y, { elite: !!m.elite, trait: m.trait, facing: m.facing, wave: m.wave ?? 0 }));
      }
      return out;
    },

    /** an elite with splits_on_death: two ordinary half-HP copies step out of it */
    queueSplit(e) { splits.push(e); },

    /** Joss drop hook. The integrator's onDropJoss may take the drop (return true) or leave it here. */
    dropJoss(x, y, amount, sourceId) {
      if (amount <= 0) return;
      if (o.onDropJoss && o.onDropJoss(x, y, amount, sourceId) === true) return;
      sys.joss.drop(x, y, amount);
    },

    /** One sim tick. world = { map, player, lights?, wallet?, joss? } (wallet: the object whose `joss` bait is returned to; player: { id, x, y, w, h, vx?, vy?, hp, joss?, iframes?, state? }) */
    update(dt, tick, world) {
      sys.tick = tick;
      const w = sys.world ?? (sys.world = { map: world.map, player: null, tick, lights: null, joss: sys.joss });
      w.map = world.map; w.player = world.player ?? null; w.tick = tick; w.lights = world.lights ?? null; w.joss = world.joss ?? sys.joss;
      const wallet = world.wallet ?? world.player ?? null;
      sys.director.begin(tick);
      for (let i = 0; i < list.length; i++) list[i].update(dt, w);
      sys.projectiles.update(w.map);
      sys.fx.update();
      // Joss drops fall to the floor and wait
      const J = sys.joss.items;
      for (let i = J.length - 1; i >= 0; i--) {
        const j = J[i];
        if (!j.alive) { J.splice(i, 1); continue; }
        j.age++;
        if (j.vy !== 0 || !w.map.solidAt(j.x, j.y + 1)) { j.vy = Math.min(300, j.vy + 900 / HZ); const ny = j.y + j.vy / HZ; if (j.vy > 0 && w.map.solidAt(j.x, ny + 1)) { j.y = Math.floor((ny + 1) / 16) * 16 - 1; j.vy = 0; } else j.y = ny; }
        const p = w.player;
        if ((o.autoCollect ?? true) && p && wallet && j.age > 24 && !j.claimed && j.x >= p.x - 3 && j.x <= p.x + p.w + 3 && j.y >= p.y && j.y <= p.y + p.h + 2) {
          wallet.joss = (wallet.joss ?? 0) + j.amount; j.alive = false; sys.events?.emit('pickup', 'joss', j.amount);
        }
      }
      if (ownHits) {
        hits.beginTick();
        const p = w.player;
        if (p && p.hp > 0) hits.hurtbox(p.id ?? 1, TEAM.PLAYER, p.x, p.y, p.w, p.h, p);
        sys.submit(hits);
        hits.onHit = sys._ownOnHit;
        hits.resolve();
        sys.afterResolve();
      }
      // sweep, then splits (new ids are higher, so update order stays id order)
      for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) { list[i].onRemove(); sys.byId.delete(list[i].id); list.splice(i, 1); }
      for (let i = 0; i < splits.length; i++) {
        const e = splits[i];
        for (const s of [-1, 1]) { const c = sys.spawn(e.type, e.cx + s * 10, e.flyer ? e.cy : e.feetY, { facing: s, hpMult: 0.5, wave: e.wave }); c.knockV = s * 80; c.knockT = 10; c.go('hurt', '', 14); }
      }
      splits.length = 0;
    },

    /** hitstop tick: nothing moves (kept for the scene's frozen()) */
    frozen() {},

    /** enemy hurtboxes + enemy and projectile hitboxes into a hit system (between beginTick and resolve) */
    submit(h = hits) {
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.hurtbox(box)) h.hurtbox(e.id, TEAM.ENEMY, box[0], box[1], box[2], box[3], e);
        if (e.hitbox(box)) h.hitbox(e.attackId, e.id, TEAM.ENEMY, box[0], box[1], box[2], box[3], box[4], 140, 120, 8, 0, TEAM.PLAYER);
      }
      sys.projectiles.submit(h, TEAM);
    },

    /** after hits.resolve(): attackers learn whether they connected */
    afterResolve(h = hits) {
      const p = sys.world?.player, pid = p ? (p.id ?? 1) : -1;
      if (pid < 0) return;
      for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.attackLive && !e.attackHit && h.hasHit(e.attackId, pid)) e.attackHit = true; }
      const P = sys.projectiles.pool;
      for (let i = 0; i < P.length; i++) if (P[i].alive && P[i].kind === PK.COIN && h.hasHit(P[i].attackId, pid)) sys.projectiles.kill(P[i]);
    },

    /** What an attack id is: { kind: 'bite'|'dive'|'coin'|'paper', enemy | projectile, stealJoss } or null (not ours) */
    attackInfo(attackId) {
      const src = sys.byId.get(Math.floor(attackId / 64));
      if (!src) return null;
      if (src instanceof Enemy) return { kind: src.type === 'needle_neck' ? 'bite' : src.type === 'lantern_moth' ? 'dive' : 'touch', source: src, stealJoss: src.type === 'needle_neck' ? VERB.needle_neck.steal_joss : 0 };
      return { kind: src.kind === PK.COIN ? 'coin' : 'paper', source: src, stealJoss: 0 };
    },

    /**
     * Apply one of this system's hits to a plain player object (hp, joss, iframes). The Lunge-Bite
     * steals 10 Joss instead of dealing damage when the player carries 10 or more (DESIGN_LOCK).
     * Writes the real damage back into hit.damage. @returns {{ damage: number, stolen: number } | null}
     */
    applyPlayerHit(hit, player) {
      const info = sys.attackInfo(hit.attackId);
      if (!info) return null;
      let dmg = hit.damage, stolen = 0;
      if (info.stealJoss && (player.joss ?? 0) >= info.stealJoss) { stolen = info.stealJoss; player.joss -= stolen; info.source.loot += stolen; dmg = 0; }
      player.hp = Math.max(0, player.hp - dmg);
      player.iframes = dmg > 0 ? PLAYER_IFRAMES : Math.max(player.iframes ?? 0, 20);
      hit.damage = dmg;
      if (dmg > 0) sys.events?.emit('player:hurt', dmg, Math.round(hit.x), Math.round(hit.y));
      else if (stolen) { hit.hitstop = 3; sys.events?.emit('sfx', 'pickup', Math.round(hit.x), Math.round(hit.y)); }
      return { damage: dmg, stolen };
    },
    /**
     * For the combat kit: createCombatKit({ beforePlayerHurt: (hit, p) => enemies.beforePlayerHurt(hit, p, sh.run) }).
     * Returns the damage one of this system's hits deals to the player. The Lunge-Bite takes 10 Joss
     * from `wallet` (any object with a numeric `joss`; default the player) instead of dealing damage
     * when it holds 10 or more; the needle-neck keeps the Joss and drops it again when it dies.
     * Hits that are not this system's return undefined (the kit keeps its own number).
     * @returns {number | undefined}
     */
    beforePlayerHurt(hit, player, wallet = player) {
      const info = sys.attackInfo(hit.attackId);
      if (!info) return undefined;
      if (info.stealJoss && (wallet.joss ?? 0) >= info.stealJoss) { wallet.joss -= info.stealJoss; info.source.loot += info.stealJoss; sys.events?.emit('sfx', 'pickup', Math.round(hit.x), Math.round(hit.y)); return 0; }
      return hit.damage;
    },
    _ownOnHit(hit) { const p = sys.world?.player; if (p && hit.target === p) sys.applyPlayerHit(hit, p); },

    // ---- drawing (the view is made on first use, per renderer) ---------------------------------
    /** @type {any} */ _view: null, /** @type {any} */ _viewR: null,
    view(renderer) { if (sys._viewR !== renderer) { sys._view = createEnemyView(renderer); sys._viewR = renderer; } return sys._view; },
    /** paint + upload every frame of the types in the room (call on room load) */
    prewarm(renderer) { const v = sys.view(renderer); const seen = new Set(); for (const e of list) if (!seen.has(e.type)) { seen.add(e.type); v.prewarm(e.type); } },
    /** per frame, between renderer.beginFrame and endFrame */
    draw(renderer, alpha = 1) { sys.view(renderer).draw(sys, alpha); },
    /** per frame: the enemies' own lights (ember belly, moth lantern, burning paper) */
    lights(renderer) { sys.view(renderer).lights(sys); },

    // ---- queries ------------------------------------------------------------------------------
    /** living (not dying) enemies */
    alive() { let n = 0; for (let i = 0; i < list.length; i++) if (!list[i].dying) n++; return n; },
    count: () => list.length,
    /** every enemy the room spawned is gone */
    cleared: () => everSpawned > 0 && list.length === 0,
    /** cheat('kill-all') */
    killAll() { let k = 0; for (let i = 0; i < list.length; i++) if (!list[i].dying) { list[i].die(sys.world, 0); k++; } return { killed: k }; },
    /** HARNESS.md info().enemies */
    info() { const out = []; for (let i = 0; i < list.length; i++) out.push(list[i].info()); return out; },
    /** compact deterministic digest of the whole sim state (checks) */
    digest() {
      let h = 0x811c9dc5;
      const mix = (v) => { h ^= (v | 0); h = Math.imul(h, 0x01000193); };
      for (let i = 0; i < list.length; i++) { const e = list[i]; mix(e.id); mix(e.body.x); mix(e.body.y); mix(e.hp); mix(STATE_ID[e.state]); mix(e.st); mix(e.facing); }
      const P = sys.projectiles.pool;
      for (let i = 0; i < P.length; i++) if (P[i].alive) { mix(P[i].id); mix(Math.round(P[i].x * 16)); mix(Math.round(P[i].y * 16)); }
      return (h >>> 0).toString(16).padStart(8, '0');
    },
  };
  sys.projectiles = createProjectiles(sys);
  return sys;
}

const STATE_ID = { idle: 1, patrol: 2, notice: 3, approach: 4, windup: 5, attack: 6, recover: 7, hurt: 8, stagger: 9, dead: 10 };
