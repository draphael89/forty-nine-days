// Mother of Hunger (realm I boss): public API and the arena's room runtime. Owner: PRETA BOSS builder (R5).
//
//   createMotherOfHunger(o)       the DOM-free sim (brain.js): reset / update / submit / afterResolve / alive / letGo / info
//   createMotherView(renderer)    sprites, overlays and lights (view.js)
//   larderRuntime(ctx)            hooks.runtime of src/game/rooms/preta/mothers_larder.js: the preta room runtime
//                                 (lantern strings, censer smoke) + the boss + her light over the room
//   paintBelly(buf, B, seed)      the far set piece (art.js), painted by the arena's bake hook
//
// WIRING (docs/contract-requests.md "R5 · PRETA BOSS -> INTEGRATOR"). The room runtime exposes `rt.combat`, the
// same seams as the enemy system. play.js passes `hits: kit.hits` in the runtime ctx and calls, every tick,
//   rt.combat.update(dt, tick, { map, player, wallet })  after enemies.update
//   rt.combat.submit(kit.hits)                           after enemies.submit
//   rt.combat.afterResolve(kit.hits)                     after enemies.afterResolve
// counts rt.combat.alive() with enemies.alive() for the wave / room-clear test, and asks rt.combat.attackInfo(id)
// in beforePlayerHurt for the killer line. Until then (no `hits` in ctx) the runtime runs her itself: she hurts the
// hero through the body's own onHit (the kit's i-frames, Fading and knockback apply) and the hero's swings reach
// her through the 'x:swing' event (an approximation of the Ferry Pole's reach, marked `fallback` in info()).
// Health-bar hook: 'x:boss' ('start' | 'hp' | 'defeat' | ..., id, a, b: the Coil's and the Knot's shape) and rt.bossBar().
// Let Go: SYSTEMS' 'x:let-go' drops are counted here and handed to boss.letGo (50, or all the hero carried).
// DOM-free apart from the renderer handed in.

import { createMotherOfHunger } from './brain.js';
import { createMotherView } from './view.js';
import { createPretaRuntime } from '../../art/preta/runtime.js';
import { ARENA, IDS, MOTHER_DATA, VERB } from './data.js';
import { ATK } from '../../combat/weapons.js';

export { createMotherOfHunger, createMotherView };
export { paintBelly, bellyOverlay, paintHead, paintHand } from './art.js';
export { MOTHER_DATA, VERB, TUNING, ARENA, IDS, ATTACKS, SFX, tgTicks } from './data.js';

export const BOSS_NAME = 'Mother of Hunger';
const PLAYER_ID = 1;
/** fallback reach of a Ferry Pole swing (approximation; the real boxes are the kit's) */
const SWING = Object.freeze({ ahead: 40, back: 6, up: 46, down: 4 });

/**
 * @param {{ renderer?: any, events?: any, room: any, baked?: any, seed: number, hits?: any, steadyTelegraphs?: boolean }} ctx
 */
export function larderRuntime(ctx) {
  const { renderer, events, room, baked } = ctx, seed = ctx.seed >>> 0;
  const base = createPretaRuntime(ctx);
  const shared = !!ctx.hits;
  const boss = createMotherOfHunger({ events, hits: ctx.hits, seed, steadyTelegraphs: ctx.steadyTelegraphs });
  boss.reset(room.map, { seed, tick: 0 });
  const view = renderer ? createMotherView(renderer, { seed, bellySeed: bellySeedOf(seed) }) : null;
  // the room's own lights answer her: saved once, scaled by boss.lightK every tick, restored on exit
  const L = baked?.lights ?? [], base0 = L.map((l) => l.intensity);
  const env0 = room.env, sun0 = env0.sun ?? null;
  let ambSet = 1, active = true, swings = 0, lastHits = 0;
  /** @type {any} */ let player = null;

  function applyLight() {
    const k = boss.lightK;
    for (let i = 0; i < L.length; i++) L[i].intensity = base0[i] * k;
    const q = Math.round(boss.ambientK * 20) / 20;
    if (renderer && q !== ambSet) {
      ambSet = q;
      renderer.setEnv({ ...env0, ambient: env0.ambient.map((v) => v * q) });
      if (sun0) renderer.setSun({ ...sun0, intensity: sun0.intensity * Math.max(0.1, q) });
    }
  }

  // fallback hits: the hero's swing reaches her parts (only when no shared hit system is wired)
  const offSwing = !shared && events?.on ? events.on('x:swing', (kind, fx, fy, facing) => {
    if (!active || boss.invulnerable()) return;
    swings++;
    const x0 = facing > 0 ? fx - SWING.back : fx - SWING.ahead, x1 = facing > 0 ? fx + SWING.ahead : fx + SWING.back, y0 = fy - SWING.up, y1 = fy + SWING.down;
    const heavy = kind === ATK.C3 || kind === ATK.VAULT;
    for (const p of [boss.head, boss.handL, boss.handR]) {
      const hb = p.hb, flip = p.facing > 0;
      const bx = flip ? p.x + p.w - hb[0] - hb[2] : p.x + hb[0], by = p.y + hb[1];
      if (bx > x1 || bx + hb[2] < x0 || by > y1 || by + hb[3] < y0) continue;
      const hit = { damage: kind === ATK.VAULT ? 20 : heavy ? 18 : 10, flags: heavy ? 2 : 0, blocked: false, hitstop: heavy ? 6 : 3, x: (Math.max(bx, x0) + Math.min(bx + hb[2], x1)) / 2, y: (Math.max(by, y0) + Math.min(by + hb[3], y1)) / 2, knockX: facing };
      boss.partHit(p, hit);
      if (hit.damage > 0) { lastHits++; events.emit('hit', PLAYER_ID, p.id, hit.damage, hit.flags); events.emit('x:hit-fx', Math.round(hit.x), Math.round(hit.y), hit.flags, facing); events.emit('x:dmg', Math.round(hit.x), Math.round(by), hit.damage, hit.flags); events.emit('hitstop', hit.hitstop); }
      break;
    }
  }) : null;

  // the Let Go counter (DESIGN_LOCK counter): SYSTEMS' Let Go drops Joss one by one ('x:let-go' x, y, n); she takes it once the
  // hero has let go of 50, or of everything carried (the purse reaches 0). Works in the fallback and when wired.
  let letAcc = 0;
  const offLet = events?.on ? events.on('x:let-go', (x, y, n) => { if (active) letAcc += n ?? 1; }) : null;
  function tickLetGo(p) {
    if (!p) return;
    if (p.state !== 'let_go') { letAcc = 0; return; }
    if (letAcc >= VERB.letgo_joss || (letAcc > 0 && !(p.joss > 0))) { if (boss.letGo(letAcc, letAcc)) letAcc = 0; else if (letAcc >= VERB.letgo_joss) letAcc = 0; }
  }

  const dimR = {
    cur: /** @type {any} */ (null),
    get atlas() { return dimR.cur.atlas; },
    rect(x, y, w, h, layer, z, color, mat, e, height) { return dimR.cur.rect(x, y, w, h, layer, z, color, mat, e, height); },
    sprite(reg, x, y, layer, z, flip, flash, fa, tint, em) { return dimR.cur.sprite(reg, x, y, layer, z, flip, flash, fa, tint, em); },
    particle(x, y, layer, color, e, mat) { return dimR.cur.particle(x, y, layer, color, e, mat); },
    shimmer(x, y, w, h, k) { return dimR.cur.shimmer ? dimR.cur.shimmer(x, y, w, h, k) : false; }, addLight(l) { return dimR.cur.addLight(l); },
    light(x, y, z, radius, color, intensity, flicker, shadow) { return dimR.cur.light(x, y, z, radius, color, intensity * boss.lightK, flicker, shadow); },
  };

  const combat = {
    boss,
    update(dt, tick, world) { if (active) { player = world.player; boss.update(dt, tick, world); } },
    submit(h) { if (active) boss.submit(h); },
    afterResolve(h) { if (active) boss.afterResolve(h); },
    alive: () => boss.alive(),
    attackInfo: (id) => boss.attackInfo(id),
    beforePlayerHurt: (hit) => boss.beforePlayerHurt(hit),
    letGo: (amount, carried) => boss.letGo(amount, carried),
    info: () => boss.info(),
  };

  const rt = {
    verlet: base.verlet, parts: base.parts, combat, boss,
    /** @param {number} dt @param {number} tick @param {any} [p] */
    update(dt, tick, p) {
      if (!active) return;
      base.update(dt, tick, p);
      tickLetGo(p);
      if (!shared && p) {
        player = p;
        // fallback: the body's own onHit carries the kit's hurt pipeline; a plain object falls back to hp arithmetic
        boss.update(dt, tick, { map: room.map, player: p, wallet: p });
      }
      applyLight();
    },
    /** @param {any} r @param {number} tick @param {any} cam @param {any} p */
    draw(r, tick, cam, p) {
      if (!active) return;
      // the lantern strings' lights answer her too (Gorge: heart-light only; phase 3: lamplight): the preta runtime draws
      // them through a forwarding renderer whose light() is scaled (one object, made once: no per-frame allocation)
      if (boss.lightK < 0.99) { dimR.cur = r; base.draw(dimR, tick, cam, p); } else base.draw(r, tick, cam, p);
      if (view) { view.lights(r, boss, tick); view.draw(r, boss, 1, tick); }
    },
    exit() {
      active = false; base.exit?.();
      for (let i = 0; i < L.length; i++) L[i].intensity = base0[i];
      if (renderer && ambSet !== 1) { renderer.setEnv(env0); if (sun0) renderer.setSun(sun0); }
      if (typeof offSwing === 'function') offSwing();
      if (typeof offLet === 'function') offLet();
    },
    /** the HUD's boss bar */
    bossBar: () => ({ name: BOSS_NAME, hp: boss.hp, max: boss.maxHp, phase: boss.phase + 1, alive: boss.alive() === 1, mode: boss.mode }),
    info: () => ({ ...base.info(), boss: boss.info(), fallback: !shared, swings, fallbackHits: lastHits, player: !!player }),
  };
  return rt;
}

/** the belly's crack network is seeded from the room seed (the bake hook and the view must agree) */
export const bellySeedOf = (roomSeed) => ((roomSeed >>> 0) ^ 0xbe11) >>> 0;
export { IDS as MOTHER_IDS };
void ARENA; void MOTHER_DATA;
