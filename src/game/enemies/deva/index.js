// Realm III enemies (the Gilded Wilt): the deva layer over the shared enemy system. Owner: DEVA enemy +
// boss builder (R5). DOM-free apart from the renderer handed to draw() / lights().
//
// Use (one line in the play scene, after createEnemySystem):
//
//   import { attachDeva } from '../enemies/deva/index.js';
//   attachDeva(enemies);            // enemies = createEnemySystem({...})
//
// attachDeva DECORATES the shared system object (it wraps its methods, it never edits ../system.js):
//   spawn(type, x, y, opts)       deva types are built here (DevaEnemy), every other type goes to the base
//   spawnFromRoom(room, opts)     the base's markers, then the deva markers ({ enemy: 'gilded_sentinel' | ... })
//   reset(map, opts)              the base's reset, then the deva rings and fx are cleared and reseeded
//   update(dt, tick, world)       the base's tick, then the song rings and the deva fx
//   submit(h) / afterResolve(h)   the base's boxes, then each touching song ring's box (hazards.js)
//   lights(r) / draw(r, alpha)    the base's, then the deva lights (crest-ring glint, the singer's hoop),
//                                 the twelve garland flowers, the rings and the deva fx
//   killAll() / digest()          include the rings
// Every wrapper calls the method it replaced, so a second realm layer can wrap again in any order.
// A registration seam in ../system.js would make this unnecessary (contract request R5 DEVA).
//
// Extra hooks on the system: `enemies.deva.onDrowsy = (amount, enemy) => ...` (or listen to the event
// 'x:drowsy' (amount, enemyId)); every Garland touch adds DEVA_VERB.garland_swarm.drowsy.
// Determinism: deva bodies have their own streams (DevaEnemy); the fx pool its own (reseeded at reset).

import { createRng, hash2, hashString } from '../../../engine/core/rng.js';
import { LAYER } from '../../../engine/render/layers.js';
import { rampAt } from '../../../engine/art/palette.js';
import { DevaEnemy } from './entity.js';
import { DEVA_DATA, DEVA_VERB, DEVA_TUNING, DEVA_TYPES } from './data.js';
import { gildedSentinel } from './gilded_sentinel.js';
import { haloSinger, hoopOf } from './halo_singer.js';
import { garlandSwarm } from './garland_swarm.js';
import { createDevaHazards } from './hazards.js';
import { createDevaFx } from './fx.js';
import { ALT_NAMES, DEVA_ART } from './art/index.js';
import { flowerSprites, STEM, STEM_LIT } from './art/garland.js';

export const DEVA_BEHAVIOURS = Object.freeze({ gilded_sentinel: gildedSentinel, halo_singer: haloSinger, garland_swarm: garlandSwarm });
export { DEVA_DATA, DEVA_VERB, DEVA_TUNING, DEVA_TYPES, DevaEnemy, DEVA_ART };

const GOLD4 = rampAt('deva.antique_gold', 4), GOLD3 = rampAt('deva.antique_gold', 3), HAZE = rampAt('deva.dusk_haze', 3);
const WRATH = [rampAt('ui.wrath', 2), rampAt('ui.wrath', 1)];
const RING_LIGHT = [rampAt('deva.dusk_haze', 0), rampAt('deva.dusk_haze', 1)];
const HP = [0, 0];

/**
 * @param {any} sys the shared enemy system (../system.js createEnemySystem)
 * @returns {any} the deva layer (also at sys.deva)
 */
export function attachDeva(sys) {
  if (sys.deva) return sys.deva;
  const base = {
    spawn: sys.spawn, spawnFromRoom: sys.spawnFromRoom, reset: sys.reset, update: sys.update, submit: sys.submit,
    afterResolve: sys.afterResolve, lights: sys.lights, draw: sys.draw, killAll: sys.killAll, digest: sys.digest,
  };
  const L = {
    fx: createDevaFx(1),
    hazards: createDevaHazards(sys),
    altNames: ALT_NAMES,
    /** @type {null | ((amount: number, enemy: any) => void)} */ onDrowsy: null,
    drowsyTotal: 0,
    /** atlas regions per renderer */
    _r: null, _reg: new WeakMap(), _n: 0,
  };
  sys.deva = L;

  sys.spawn = (type, x, y, opts = {}) => {
    const beh = DEVA_BEHAVIOURS[type];
    if (!beh) return base.spawn(type, x, y, opts);
    const e = new DevaEnemy(sys, type, beh, { id: sys.newId(), x, y, seed: sys.seed, ...opts });
    if (type === 'garland_swarm') e.lookBufs = () => swarmBufs(e);
    const map = sys.world?.map;
    if (map && !e.flyer) {
      const g = map.groundBelow(e.cx, e.body.y + e.h - 1, 36, true);
      if (g >= 0) { e.body.y = g - e.h; e.y = e.py = e.body.y; }
    }
    sys.enemies.push(e); sys.byId.set(e.id, e);
    return e;
  };
  sys.spawnFromRoom = (room, opts = {}) => {
    const out = base.spawnFromRoom(room, opts);
    for (const m of room.enemies ?? []) {
      if (!DEVA_BEHAVIOURS[m.enemy]) continue;
      if (opts.wave !== undefined && (m.wave ?? 0) !== opts.wave) continue;
      const fl = !!(DEVA_DATA[m.enemy].flyer || DEVA_TUNING[m.enemy].flyer);
      out.push(sys.spawn(m.enemy, m.x, fl ? m.y - 8 : m.y, { elite: !!m.elite, trait: m.trait, facing: m.facing, wave: m.wave ?? 0 }));
    }
    return out;
  };
  sys.reset = (map, opts = {}) => {
    L.hazards.clear();
    base.reset(map, opts);
    L.fx.reseed(hash2(sys.seed, hashString('deva-fx')));
    L.drowsyTotal = 0;
  };
  sys.update = (dt, tick, world) => {
    base.update(dt, tick, world);
    L.hazards.update();
    L.fx.update();
  };
  sys.submit = (h = sys.hits) => { base.submit(h); L.hazards.submit(h, sys.world?.player); };
  sys.afterResolve = (h = sys.hits) => { base.afterResolve(h); L.hazards.afterResolve(h, sys.world?.player); };
  sys.killAll = () => { L.hazards.clear(); return base.killAll(); };
  sys.digest = () => {
    let h = parseInt(base.digest(), 16) >>> 0;
    for (const q of L.hazards.rings) if (q.alive) { h ^= (q.id * 131 + Math.round(q.r * 4)) | 0; h = Math.imul(h, 0x01000193) >>> 0; }
    return (h >>> 0).toString(16).padStart(8, '0');
  };
  sys.lights = (r) => { base.lights(r); L.lights(r); };
  sys.draw = (r, alpha = 1) => { base.draw(r, alpha); L.draw(r, alpha); };

  const region = (r, buf, name) => {
    if (L._r !== r) { L._r = r; L._reg = new WeakMap(); }
    let g = L._reg.get(buf);
    if (!g) { g = r.atlas.add('deva|' + name + '|' + (L._n++), buf, 'static'); L._reg.set(buf, g); }
    return g;
  };

  /** the deva bodies' own lights: the crest ring's glint, the singer's hoop (it brightens as it is raised) */
  L.lights = (r) => {
    const list = sys.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!(e instanceof DevaEnemy) || e.dead) continue;
      const fade = e.dying ? Math.max(0, 1 - e.st / 30) : 1;
      if (fade <= 0) continue;
      if (e.type === 'gilded_sentinel') {
        const glint = e.state === 'windup' && e.sub === 'guard' && e.st <= DEVA_VERB.gilded_sentinel.glint_f;
        r.light(e.cx - e.facing * 6, e.body.y + 4, 16, glint ? 46 : 22, GOLD4, (glint ? 0.9 : 0.25) * fade, 0, false);
      } else if (e.type === 'halo_singer') {
        hoopOf(e, HP);
        r.light(HP[0], HP[1], 14, 30 + (e.raise ?? 0) * 20, GOLD3, (0.35 + (e.raise ?? 0) * 0.45) * fade, 0, false);
      }
    }
    // the rings glow faintly where they are (a few lights spaced on the newest ring only)
    let newest = null;
    for (const q of L.hazards.rings) if (q.alive && (!newest || q.age < newest.age)) newest = q;
    if (newest && newest.r < 120) r.light(newest.x, newest.y, 18, newest.r + 24, RING_LIGHT[0], 0.25, 0, false);
  };

  /** flowers, song rings, the wind-up ring outline, fx */
  L.draw = (r, alpha = 1) => {
    const list = sys.enemies, tick = sys.tick, steady = sys.steadyTelegraphs, pulse = steady || ((tick >> 2) & 1) === 0;
    const S = flowerSprites();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!(e instanceof DevaEnemy)) continue;
      const bx = e.px + (e.body.x - e.px) * alpha, by = e.py + (e.body.y - e.py) * alpha;
      if (e.type === 'garland_swarm') {
        const f = e.fl, cx = Math.round(bx + e.w / 2), cy = Math.round(by + e.h / 2);
        const fade = e.dissolve > 0 ? 1 - e.dissolve : 1;
        // stems between live neighbours (1 px umber), then the flowers
        let prev = -1;
        for (let k = 0; k < f.n; k++) {
          if (!f.alive[k]) continue;
          if (prev >= 0) {
            const x0 = cx + f.x[prev], y0 = cy + f.y[prev], x1 = cx + f.x[k], y1 = cy + f.y[k], d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            if (d <= 14) for (let s = 1; s < d; s++) r.particle(Math.round(x0 + ((x1 - x0) * s) / d), Math.round(y0 + ((y1 - y0) * s) / d) + (s > 1 && s < d - 1 ? 1 : 0), LAYER.ACTORS, s % 3 ? STEM : STEM_LIT, 0, 8);
          }
          prev = k;
        }
        const rimOn = e.rim && !e.dying;
        let fc = 0xffffff, fa = 0;
        if (e.flashT > 6) fa = 1; else if (e.flashT > 0) { fc = HAZE; fa = 0.5 * (e.flashT / 6); }
        for (let k = 0; k < f.n; k++) {
          if (!f.alive[k] && !(f.fall[k] > 0 && f.fall[k] < 60)) continue;
          if (!f.alive[k] && fade < 1) continue;
          const turned = f.turn[k] === 1;
          const sp = S[f.kind[k]][turned ? 1 : 0], buf = rimOn ? (pulse ? sp.rimA : sp.rimB) : sp.plain;
          const flip = turned ? e.facing < 0 : f.face[k] < 0;
          const x = cx + Math.round(f.x[k]), y = cy + Math.round(f.y[k]);
          if (fade < 1 && ((k * 7 + Math.floor(e.dissolve * 12)) % 12) < e.dissolve * 12) continue;
          r.sprite(region(r, buf, `flower|${f.kind[k]}|${turned ? 1 : 0}|${rimOn ? (pulse ? 'A' : 'B') : 'p'}`), flip ? x - (sp.cr.w - sp.cr.ax) : x - sp.cr.ax, y - sp.cr.ay, LAYER.ACTORS, 100 + k, flip, fc, fa);
        }
      } else if (e.type === 'halo_singer' && e.state === 'windup') {
        // "a 1 px wrath ring outline grows while the halo is raised" (DESIGN_LOCK telegraph)
        hoopOf(e, HP);
        const rr = 5 + e.tg.progress() * 9, n = Math.ceil(rr * 6.3);
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; r.particle(Math.round(HP[0] + Math.cos(a) * rr), Math.round(HP[1] + Math.sin(a) * rr), LAYER.FRONT, pulse ? WRATH[0] : WRATH[1], 0.5); }
      }
    }
    // song rings: a 2 px pale-gold band with a 1 px wrath leading edge (an active hitbox, LOCK 2.4); the gap is open
    const mp = sys.world?.map, mw = mp ? mp.w * 16 : 4096, mh = mp ? mp.h * 16 : 4096;
    for (const q of L.hazards.rings) {
      if (!q.alive) continue;
      const n = Math.ceil(q.r * 6.3), spent = q.hit;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        if (L.hazards.inGap(q, a)) continue;
        const ca = Math.cos(a), sa = Math.sin(a);
        const x = q.x + ca * q.r, y = q.y + sa * q.r;
        if (x < 0 || y < 0 || x >= mw || y >= mh) continue;               // culled to the room (a ring may reach 420 px)
        r.particle(Math.round(x), Math.round(y), LAYER.FRONT, spent ? RING_LIGHT[0] : (pulse ? WRATH[0] : WRATH[1]), spent ? 0.05 : 0.45);
        r.particle(Math.round(q.x + ca * (q.r - 1.4)), Math.round(q.y + sa * (q.r - 1.4)), LAYER.FRONT, RING_LIGHT[1], 0.12);
      }
    }
    L.fx.draw(r, LAYER.FRONT);
  };

  return L;
}

/**
 * R10 (KILL): the sprites a swarm is made of, for the kill burst (enemies/look.js). Its shared frames are empty (the
 * layer above draws each flower), so the body is its twelve flowers, living or not (a scatter kill leaves none alive).
 */
function swarmBufs(e) { const S = flowerSprites(), f = e.fl, out = []; for (let k = 0; k < f.n; k++) out.push(S[f.kind[k]][0].plain); return out; }

/** standalone helpers for checks / fixtures */
export function devaSeedRng(seed) { return createRng(hash2(seed >>> 0, hashString('deva'))); }
export { flowerSprites };
