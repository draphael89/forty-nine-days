// Realm II hazards: the Linewright's lines (and the Divided Coil's Grudge lines), ice petals and
// shards, and ground zones (burning ground, ice slick, creeping frost). Owner: NARAKA enemy builder
// (R5). DOM-free; fixed pools, nothing allocated per tick.
//
//   LINE   "Measure and Cut" (DESIGN_LOCK linewright): a black line is DRAWN over 45 f from the hand
//          out to the walls, turns wrath for its last 10 f, then the cut travels it: an active hitbox
//          for `cutF` ticks. The line is the telegraph: jump or leave.
//   PETAL  one of the 8 ice petals of a Bloom (or a shard of the Coil's Ice Spit): flies straight,
//          breaks on a solid. An active hitbox the whole flight, so it wears wrath (LOCK 2.4).
//   ZONE   a strip of floor: 'burn' hurts every 30 f (wrath line under it), 'slick' is ice (no
//          damage; the controller hook is open, see the contract notes), 'frost' is the creeping
//          frost that tells where the Coil's tail will sweep (no damage: a telegraph).
//
// Every hazard has an id from sys.newId() and sits in sys.byId, so sys.attackInfo() can name it.
// An attack id is id * 64, like the realm I projectiles.

import { HZ as SIM_HZ } from '../data.js';

export const HK = Object.freeze({ LINE: 1, PETAL: 2, ZONE: 3 });
export const ZK = Object.freeze({ BURN: 1, SLICK: 2, FROST: 3 });
export const LINE_PHASE = Object.freeze({ INK: 0, WRATH: 1, CUT: 2, FADE: 3 });
const DT = 1 / SIM_HZ;
const LINES = 32, PETALS = 96, ZONES = 16;
/** px between the boxes that carry a cut along a slanted line, and their size */
const SEG = 10, BOX = 10;
/** px round the hero inside which a slanted line's boxes are submitted */
const NEAR = 24;
const FADE_F = 8;

/** which phase a line is in */
export function linePhase(l) {
  if (l.age < l.drawF - l.wrathF) return LINE_PHASE.INK;
  if (l.age < l.drawF) return LINE_PHASE.WRATH;
  if (l.age < l.drawF + l.cutF) return LINE_PHASE.CUT;
  return LINE_PHASE.FADE;
}
/** 0..1: how much of the line has been drawn (it runs out from its origin both ways) */
export function lineGrow(l) { const d = Math.max(1, l.drawF - l.wrathF); return l.age >= d ? 1 : l.age <= 0 ? 0 : l.age / d; }

/** @param {any} sys the enemy system (newId, byId, hits, events, world) */
export function createNarakaHazards(sys) {
  const lines = [], petals = [], zones = [];
  for (let i = 0; i < LINES; i++) lines.push({ naraka: true, alive: false, kind: HK.LINE, name: 'line', id: 0, ownerId: 0, attackId: 0, ox: 0, oy: 0, x0: 0, y0: 0, x1: 0, y1: 0, age: 0, drawF: 45, wrathF: 10, cutF: 5, dmg: 0, style: 0, delay: 0 });
  for (let i = 0; i < PETALS; i++) petals.push({ naraka: true, alive: false, kind: HK.PETAL, name: 'petal', id: 0, ownerId: 0, attackId: 0, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, g: 0, age: 0, life: 0, dmg: 0, dir: 0, style: 0, r: 4 });
  for (let i = 0; i < ZONES; i++) zones.push({ naraka: true, alive: false, kind: HK.ZONE, name: 'zone', id: 0, ownerId: 0, attackId: 0, x0: 0, x1: 0, y: 0, zk: 0, age: 0, life: 0, dmg: 0, tickF: 30, growF: 0, wrathF: 0, tellF: 0 });
  let live = 0;

  const free = (pool) => { for (let i = 0; i < pool.length; i++) if (!pool[i].alive) return pool[i]; return null; };
  function open(h, owner) {
    h.alive = true; h.id = sys.newId(); h.ownerId = owner ? owner.id : 0; h.attackId = h.id * 64; h.age = 0;
    live++; sys.byId.set(h.id, h);
    return h;
  }
  function kill(h) { if (!h.alive) return; h.alive = false; live--; sys.hits?.endAttack(h.attackId); sys.byId.delete(h.id); }

  const H = {
    lines, petals, zones, SEG, BOX, FADE_F,
    get count() { return live; },

    /**
     * Snap a line through (ox, oy) along (dx, dy), out to the first solid both ways (at most `reach`).
     * @param {any} owner @param {any} map
     * @param {{ drawF?: number, wrathF?: number, cutF?: number, dmg?: number, reach?: number, style?: number, delay?: number, both?: boolean }} [o]
     *   delay: ticks before the line starts to draw (a volley); style 0 = cord line, 1 = grudge scar
     */
    line(owner, map, ox, oy, dx, dy, o = {}) {
      const l = free(lines); if (!l) return null;
      const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, reach = o.reach ?? 420;
      const fwd = Math.min(reach, map ? map.raycast(ox, oy, ux, uy, reach) : reach);
      const back = o.both === false ? 0 : Math.min(reach, map ? map.raycast(ox, oy, -ux, -uy, reach) : reach);
      open(l, owner);
      l.ox = ox; l.oy = oy; l.x0 = ox - ux * back; l.y0 = oy - uy * back; l.x1 = ox + ux * fwd; l.y1 = oy + uy * fwd;
      l.drawF = o.drawF ?? 45; l.wrathF = o.wrathF ?? 10; l.cutF = o.cutF ?? 5; l.dmg = o.dmg ?? owner?.D?.damage ?? 0; l.style = o.style ?? 0;
      l.delay = o.delay ?? 0; l.age = -l.delay;
      return l;
    },

    /** @param {{ life?: number, dmg?: number, g?: number, style?: number, r?: number }} [o] style 0 petal, 1 shard */
    petal(owner, x, y, vx, vy, o = {}) {
      const p = free(petals); if (!p) return null;
      open(p, owner);
      p.x = x; p.y = y; p.px = x; p.py = y; p.vx = vx; p.vy = vy; p.g = o.g ?? 0; p.life = o.life ?? 44; p.dmg = o.dmg ?? owner?.D?.damage ?? 0;
      p.style = o.style ?? 0; p.r = o.r ?? 4;
      p.dir = ((Math.round(Math.atan2(vy, vx) / (Math.PI / 8)) % 16) + 16) % 16;
      return p;
    },

    /**
     * @param {number} zk ZK.* @param {{ life?: number, dmg?: number, tickF?: number, growF?: number, wrathF?: number, tellF?: number }} [o]
     *   growF: ticks over which the strip spreads from its centre (frost); wrathF: the last ticks of the tell (tellF, default growF) turn wrath
     */
    zone(owner, x0, x1, y, zk, o = {}) {
      const z = free(zones); if (!z) return null;
      open(z, owner);
      z.x0 = Math.min(x0, x1); z.x1 = Math.max(x0, x1); z.y = y; z.zk = zk; z.life = o.life ?? 180; z.dmg = o.dmg ?? 0; z.tickF = o.tickF ?? 30;
      z.growF = o.growF ?? 0; z.wrathF = o.wrathF ?? 0; z.tellF = o.tellF ?? 0;
      return z;
    },

    clear() { for (const pool of [lines, petals, zones]) for (let i = 0; i < pool.length; i++) if (pool[i].alive) kill(pool[i]); },
    /** drop everything one owner made (its death, a phase change) */
    clearOwner(id, kinds = 7) {
      if (kinds & 1) for (let i = 0; i < LINES; i++) if (lines[i].alive && lines[i].ownerId === id) kill(lines[i]);
      if (kinds & 2) for (let i = 0; i < PETALS; i++) if (petals[i].alive && petals[i].ownerId === id) kill(petals[i]);
      if (kinds & 4) for (let i = 0; i < ZONES; i++) if (zones[i].alive && zones[i].ownerId === id) kill(zones[i]);
    },
    kill,

    update(map) {
      for (let i = 0; i < LINES; i++) {
        const l = lines[i];
        if (!l.alive) continue;
        l.age++;
        if (l.age === l.drawF) sys.events?.emit('x:line-cut', l.id, Math.round(l.ox), Math.round(l.oy));
        if (l.age >= l.drawF + l.cutF + FADE_F) kill(l);
      }
      for (let i = 0; i < PETALS; i++) {
        const p = petals[i];
        if (!p.alive) continue;
        p.px = p.x; p.py = p.y; p.age++;
        if (p.age > p.life) { kill(p); continue; }
        p.vy += p.g * DT;
        const nx = p.x + p.vx * DT, ny = p.y + p.vy * DT;
        if (map && map.solidAt(nx, ny)) { sys.narakaFx?.ice(p.x, p.y, 4); kill(p); continue; }
        p.x = nx; p.y = ny;
      }
      for (let i = 0; i < ZONES; i++) {
        const z = zones[i];
        if (!z.alive) continue;
        z.age++;
        if (z.age > z.life) { kill(z); continue; }
        if (z.zk === ZK.BURN && z.age % z.tickF === 0) sys.hits?.endAttack(z.attackId);
      }
    },

    /** is a hit box live for this hazard this tick */
    active(h) {
      if (!h.alive) return false;
      if (h.kind === HK.LINE) return linePhase(h) === LINE_PHASE.CUT && h.age >= 0;
      if (h.kind === HK.PETAL) return h.age > 1;
      return h.zk === ZK.BURN && h.age > 8;
    },

    /** submit this tick's hitboxes (TEAM.ENEMY, may only hit the player) */
    submit(hits, TEAM) {
      for (let i = 0; i < LINES; i++) {
        const l = lines[i];
        if (!l.alive || linePhase(l) !== LINE_PHASE.CUT) continue;
        const dx = l.x1 - l.x0, dy = l.y1 - l.y0, len = Math.hypot(dx, dy);
        if (Math.abs(dy) < 3) hits.hitbox(l.attackId, l.id, TEAM.ENEMY, Math.min(l.x0, l.x1), Math.min(l.y0, l.y1) - 3, Math.abs(dx) + 1, Math.abs(dy) + 6, l.dmg, 120, 100, 6, 0, TEAM.PLAYER);
        else if (Math.abs(dx) < 3) hits.hitbox(l.attackId, l.id, TEAM.ENEMY, Math.min(l.x0, l.x1) - 3, Math.min(l.y0, l.y1), Math.abs(dx) + 6, Math.abs(dy) + 1, l.dmg, 120, 100, 6, 0, TEAM.PLAYER);
        else {
          // a slanted line is a chain of 10 px boxes; only the ones near the hero are submitted, so eight Grudge lines
          // never fill the kit's 256-box pool (lines can only hit the player: TEAM.PLAYER mask)
          const n = Math.max(1, Math.ceil(len / SEG)), pl = sys.world?.player;
          for (let k = 0; k <= n; k++) {
            const t = k / n, bx = l.x0 + dx * t - BOX / 2, by = l.y0 + dy * t - BOX / 2;
            if (pl && (bx > pl.x + pl.w + NEAR || bx + BOX < pl.x - NEAR || by > pl.y + pl.h + NEAR || by + BOX < pl.y - NEAR)) continue;
            hits.hitbox(l.attackId, l.id, TEAM.ENEMY, bx, by, BOX, BOX, l.dmg, 120, 100, 6, 0, TEAM.PLAYER);
          }
        }
      }
      for (let i = 0; i < PETALS; i++) {
        const p = petals[i];
        if (!p.alive || p.age <= 1) continue;
        hits.hitbox(p.attackId, p.id, TEAM.ENEMY, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2, p.dmg, 90, 60, 4, 0, TEAM.PLAYER);
      }
      for (let i = 0; i < ZONES; i++) {
        const z = zones[i];
        if (!z.alive || z.zk !== ZK.BURN || z.age <= 8) continue;
        hits.hitbox(z.attackId, z.id, TEAM.ENEMY, z.x0, z.y - 8, z.x1 - z.x0, 8, z.dmg, 0, 0, 0, 0, TEAM.PLAYER);
      }
    },

    /** after hits.resolve(): a petal that connected is spent */
    afterResolve(hits, pid) {
      for (let i = 0; i < PETALS; i++) { const p = petals[i]; if (p.alive && hits.hasHit(p.attackId, pid)) { sys.narakaFx?.ice(p.x, p.y, 5); kill(p); } }
    },

    /** is the box standing on an ice slick (the controller's friction hook; open, see contract notes) */
    slickAt(x, w, feetY) {
      for (let i = 0; i < ZONES; i++) { const z = zones[i]; if (z.alive && z.zk === ZK.SLICK && x + w > z.x0 && x < z.x1 && Math.abs(feetY - z.y) <= 3) return true; }
      return false;
    },

    /** mix the live hazards into a digest (determinism checks) */
    digest(mix) {
      for (let i = 0; i < LINES; i++) if (lines[i].alive) { mix(lines[i].id); mix(lines[i].age); mix(Math.round(lines[i].x1 * 8)); mix(Math.round(lines[i].y1 * 8)); }
      for (let i = 0; i < PETALS; i++) if (petals[i].alive) { mix(petals[i].id); mix(Math.round(petals[i].x * 16)); mix(Math.round(petals[i].y * 16)); }
      for (let i = 0; i < ZONES; i++) if (zones[i].alive) { mix(zones[i].id); mix(zones[i].age); mix(zones[i].x0 | 0); }
    },
  };
  return H;
}
