// Realm II enemy system: the realm I system (../system.js) plus the three naraka enemies, their hazards
// (lines, petals, ground), their effects, and the Divided Coil. Owner: NARAKA enemy + boss builder (R5).
// DOM-free apart from the renderer handed to draw() / lights().
//
// createNarakaEnemySystem(opts) takes the SAME options and returns the SAME object as createEnemySystem(opts)
// (every method and field is still there, so a scene can use it for every room: the preta types still spawn).
// It adds:
//   spawn('ox_skull_warden' | 'linewright' | 'lotus_penitent' | 'divided_coil', x, y, opts)
//   narakaHazards, narakaFx, bosses[], boss() -> the live boss or null, bossBar() -> HUD row or null
// and wraps update / submit / afterResolve / attackInfo / draw / lights / alive / count / cleared / killAll /
// info / digest / reset / prewarm so those include the new things.
//
// Why a wrapper and not an edit: ../system.js is the realm I builder's file and its BEHAVIOURS table is frozen.
// Everything goes through the object's own methods, which ../system.js calls through `sys.` (its own update()
// calls sys.submit / sys.afterResolve), so the overrides take effect in its own-hits mode too.

import { hash2, hashString } from '../../../engine/core/rng.js';
import { TEAM } from '../../../engine/phys/hitbox.js';
import { createEnemySystem } from '../system.js';
import { registerEnemyArt } from '../art/frames.js';
import { NarakaEnemy } from './entity.js';
import { NARAKA_DATA, NARAKA_TYPES } from './data.js';
import { oxSkullWarden } from './ox_skull_warden.js';
import { linewright } from './linewright.js';
import { lotusPenitent } from './lotus_penitent.js';
import { createNarakaHazards, HK } from './hazards.js';
import { createNarakaFx } from './fx.js';
import { NARAKA_ART } from './art/index.js';
import { createNarakaView } from './view.js';
import { createCoil } from '../../bosses/divided_coil/coil.js';
import { createCoilView } from '../../bosses/divided_coil/view.js';

export const NARAKA_BEHAVIOURS = Object.freeze({ ox_skull_warden: oxSkullWarden, linewright, lotus_penitent: lotusPenitent });
export const BOSS_TYPES = Object.freeze(['divided_coil']);

let artInstalled = false;
/** register the three rigs with the shared frame cache (idempotent) */
export function installNarakaArt() {
  if (artInstalled) return;
  for (const def of Object.values(NARAKA_ART)) registerEnemyArt(def);
  artInstalled = true;
}

/** @param {Parameters<typeof createEnemySystem>[0] & { }} [o] */
export function createNarakaEnemySystem(o = {}) {
  installNarakaArt();
  const sys = createEnemySystem(o);
  const base = {
    reset: sys.reset, spawn: sys.spawn, spawnFromRoom: sys.spawnFromRoom, update: sys.update, submit: sys.submit, afterResolve: sys.afterResolve,
    attackInfo: sys.attackInfo, beforePlayerHurt: sys.beforePlayerHurt, draw: sys.draw, lights: sys.lights, alive: sys.alive, count: sys.count,
    cleared: sys.cleared, killAll: sys.killAll, info: sys.info, digest: sys.digest, prewarm: sys.prewarm,
  };
  sys.narakaFx = createNarakaFx(1);
  sys.narakaHazards = createNarakaHazards(sys);
  /** @type {any[]} */ sys.bosses = [];
  let mine = 0;
  const box = [0, 0, 0, 0, 0];

  sys.reset = (map, opts = {}) => {
    for (const b of sys.bosses) b.onRemove();
    sys.bosses.length = 0; mine = 0;
    sys.narakaHazards.clear();
    base.reset(map, opts);
    sys.narakaFx.reseed(hash2(sys.seed, hashString('naraka-fx')));
  };

  sys.spawn = (type, x, y, opts = {}) => {
    if (type === 'divided_coil') {
      const b = createCoil(sys, { id: sys.newId(), x, y, seed: sys.seed });
      sys.bosses.push(b); sys.byId.set(b.id, b); mine++;
      return b;
    }
    const beh = NARAKA_BEHAVIOURS[type];
    if (!beh) return base.spawn(type, x, y, opts);
    const e = new NarakaEnemy(sys, type, beh, { id: sys.newId(), x, y, seed: sys.seed, ...opts });
    // walkers snap to the ground under the spawn (search 36 px), as ../system.js does
    const map = sys.world?.map;
    if (map && !e.flyer) { const g = map.groundBelow(e.cx, e.body.y + e.h - 1, 36, true); if (g >= 0) { e.body.y = g - e.h; e.y = e.py = e.body.y; } }
    sys.enemies.push(e); sys.byId.set(e.id, e); mine++;
    return e;
  };

  sys.spawnFromRoom = (room, opts = {}) => {
    const out = [];
    for (const m of room.enemies ?? []) {
      if (opts.wave !== undefined && (m.wave ?? 0) !== opts.wave) continue;
      if (NARAKA_BEHAVIOURS[m.enemy] || m.enemy === 'divided_coil') out.push(sys.spawn(m.enemy, m.x, m.y, { elite: !!m.elite, trait: m.trait, facing: m.facing, wave: m.wave ?? 0 }));
    }
    for (const e of base.spawnFromRoom(room, opts)) out.push(e);
    return out;
  };

  sys.update = (dt, tick, world) => {
    // the boss and the hazards step FIRST, on this tick's world, so that in own-hits mode ../system.js's update()
    // (which submits and resolves) sees this tick's boxes, the same as a scene that submits after update()
    const w = sys.world ?? (sys.world = { map: world.map, player: null, tick, lights: null, joss: sys.joss });
    w.map = world.map; w.player = world.player ?? null; w.tick = tick; w.lights = world.lights ?? null;
    sys.tick = tick;
    sys.narakaHazards.update(w.map);
    sys.narakaFx.update();
    for (let i = 0; i < sys.bosses.length; i++) sys.bosses[i].update(w);
    base.update(dt, tick, world);
    for (let i = sys.bosses.length - 1; i >= 0; i--) if (sys.bosses[i].dead) { sys.bosses[i].onRemove(); sys.byId.delete(sys.bosses[i].id); sys.bosses.splice(i, 1); }
  };

  sys.submit = (h = sys.hits) => {
    base.submit(h);
    sys.narakaHazards.submit(h, TEAM);
    for (let i = 0; i < sys.bosses.length; i++) sys.bosses[i].submit(h, TEAM);
    void box;
  };

  sys.afterResolve = (h = sys.hits) => {
    base.afterResolve(h);
    const p = sys.world?.player;
    if (p) sys.narakaHazards.afterResolve(h, p.id ?? 1);
  };

  /** what an attack id is: hazards name themselves (line / petal / shard / burn), boss moves are 'coil' */
  sys.attackInfo = (attackId) => {
    const src = sys.byId.get(Math.floor(attackId / 64));
    if (src && src.naraka) {
      const owner = sys.byId.get(src.ownerId);
      const kind = src.kind === HK.LINE ? (src.style === 1 ? 'grudge' : 'line') : src.kind === HK.PETAL ? (src.style === 1 ? 'shard' : 'petal') : 'burn';
      return { kind, source: owner && !owner.naraka ? owner : src, stealJoss: 0 };
    }
    if (src && (src.isBoss || src.isSkin)) return { kind: 'coil', source: src, stealJoss: 0 };
    if (src && NARAKA_DATA[src.type]) return { kind: src.type === 'ox_skull_warden' ? 'charge' : src.type === 'linewright' ? 'cleaver' : 'touch', source: src, stealJoss: 0 };
    return base.attackInfo(attackId);
  };

  // ---- drawing ---------------------------------------------------------------------------------------------
  let nv = null, nvR = null, cv = null;
  const views = (r) => { if (nvR !== r) { nv = createNarakaView(r); cv = createCoilView(r); nvR = r; } return nv; };
  sys.draw = (renderer, alpha = 1) => {
    views(renderer);
    for (let i = 0; i < sys.bosses.length; i++) cv.draw(sys.bosses[i], sys.tick, sys.steadyTelegraphs);
    base.draw(renderer, alpha);
    nv.draw(sys, alpha);
  };
  sys.lights = (renderer) => {
    views(renderer);
    base.lights(renderer);
    nv.lights(sys);
    for (let i = 0; i < sys.bosses.length; i++) cv.lights(sys.bosses[i], sys.tick);
  };
  sys.prewarm = (renderer) => {
    base.prewarm(renderer);
    views(renderer);
    if (sys.bosses.length) cv.prewarm();
  };
  /** paint + upload a type's frames now (the play scene calls view(r).prewarm(type) on room load) */
  const baseView = sys.view;
  sys.view = (renderer) => {
    const v = baseView(renderer);
    if (!v.narakaWrapped) {
      const pre = v.prewarm.bind(v);
      v.prewarm = (type) => { if (type === 'divided_coil') { views(renderer); cv.prewarm(); return 0; } return pre(type); };
      v.narakaWrapped = true;
    }
    return v;
  };

  // ---- queries ---------------------------------------------------------------------------------------------
  const liveBosses = () => { let n = 0; for (const b of sys.bosses) if (!b.dead) n++; return n; };
  /** the boss counts as alive until its defeat sequence is over (the doors open after the snake has left) */
  sys.alive = () => base.alive() + liveBosses();
  sys.count = () => base.count() + sys.bosses.length;
  sys.cleared = () => sys.enemies.length === 0 && sys.bosses.length === 0 && (base.cleared() || mine > 0);
  sys.killAll = () => { const r = base.killAll(); for (const b of sys.bosses) if (!b.dying) { b.die(); r.killed++; } sys.narakaHazards.clear(); return r; };
  sys.info = () => { const out = base.info(); for (const b of sys.bosses) out.push(b.info()); return out; };
  sys.boss = () => { for (let i = 0; i < sys.bosses.length; i++) if (!sys.bosses[i].dead) return sys.bosses[i]; return null; };
  /** the HUD's boss bar: { name, hp, maxHp, phase, marks, visible } or null */
  sys.bossBar = () => { const b = sys.boss(); return b ? b.bar() : null; };
  sys.digest = () => {
    let h = parseInt(base.digest(), 16) >>> 0;
    const mix = (v) => { h ^= (v | 0); h = Math.imul(h, 0x01000193); };
    sys.narakaHazards.digest(mix);
    for (const b of sys.bosses) b.digest(mix);
    for (const e of sys.enemies) if (NARAKA_DATA[e.type]) { mix(e.reel ? 1 : 0); mix(e.thawed ? 1 : 0); }
    return (h >>> 0).toString(16).padStart(8, '0');
  };
  sys.narakaTypes = NARAKA_TYPES;
  return sys;
}
