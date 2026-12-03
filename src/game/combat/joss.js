// Joss drops (DESIGN_LOCK currencies.joss: "kills 1-3"; burnt-offering paper, pearl per LOCK 3.5).
// A fixed pool of motes that pop out of a kill, fall, settle, then fly to the player and are
// collected ('pickup', 'joss', amount). DOM-free, allocation-free per tick, seeded per drop.
// Owner: COMBAT (R4). The pop arc, magnet radius and delay are NOT LOCKED (COMBAT choices).
// R5 (SYSTEMS): `income(n)` scales every drop (Thin Throat, Bo's Counting Stone; the kit sets it from the systems),
// `isFalse(sourceId, k)` marks Craving's false motes; touching one calls `onFalse(x, y)`: the kit burns the hero
// for 6 instead of paying.
// R10 (KILL, docs/reviews/round-10/KILL.md): a FALSE mote never flies to the hero. It pops, falls, settles and stays,
// a trap on the floor. It ARMS on the first tick it lies at rest with the hero not touching it (one that settles
// under a standing hero stays cold until he steps off it), and an armed one burns on touch: within TOUCH_PX of the
// body's centre line, inside the body's height. In the air it is harmless. Its tell (DESIGN_LOCK
// run.realm_afflictions.preta_craving.false_joss_tell, read once in systems/afflictions.js FALSE_TELL): a 3 x 3
// vermilion square for 12 ticks of every 24 and, once it lies still, one smoke pixel rising off it.
//
// The enemy system has its own simple drop list; an integrator who wants these instead passes
//   createEnemySystem({ onDropJoss: (x, y, n, id) => { kit.joss.drop(x, y, n, id); return true; } })

import { hash3 } from '../../engine/core/rng.js';
import { rampAt } from '../../engine/art/palette.js';
import { MAT } from '../../engine/art/materials.js';
import { LAYER } from '../../engine/render/layers.js';
import { FALSE_TELL, falseTellOn } from '../systems/afflictions.js';

const CAP = 96, GRAV = 700, HOLD_F = 22, MAGNET_PX = 56, PULL = 520, LIFE_F = 60 * 20;
/** the collect radius: a true mote within this of the body centre pays; a false one burns within this of the body's centre line */
export const TOUCH_PX = 9;
const PEARL = rampAt('ui.pickup_pearl', 1), PEARL_D = rampAt('ui.pickup_pearl', 0);
/** Craving's tell: its colours here, its timing from the lock (FALSE_TELL: 12 f of every 24) */
const VERM = rampAt('ui.light_fire_red', 1), VERM_L = rampAt('ui.light_fire_red', 2), SMOKE = rampAt('ui.fading_grey', 1), SMOKE_D = rampAt('ui.fading_grey', 0);

/** @param {{ events: any, seed?: number }} o */
export function createJoss(o) {
  const x = new Float32Array(CAP), y = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  const age = new Int32Array(CAP), rest = new Uint8Array(CAP), ph = new Uint8Array(CAP), fake = new Uint8Array(CAP), armed = new Uint8Array(CAP);
  let n = 0, serial = 0;
  const J = {
    get count() { return n; },
    /** collected since reset */
    collected: 0, dropped: 0, seed: (o.seed ?? 1) >>> 0, falseCollected: 0,
    /** R5 hooks (see the header) */
    income: /** @type {(n: number) => number} */ ((n) => n),
    isFalse: /** @type {(id: number, k: number) => boolean} */ (() => false),
    onFalse: /** @type {(x: number, y: number) => void} */ (() => {}),
    reset(seed = J.seed) { n = 0; serial = 0; J.collected = 0; J.dropped = 0; J.falseCollected = 0; J.seed = seed >>> 0; },
    /** @param {number} px @param {number} py @param {number} amount @param {number} [sourceId] */
    drop(px, py, amount, sourceId = 0) {
      amount = J.income(amount);
      for (let k = 0; k < amount && n < CAP; k++) {
        const i = n++, h = hash3(J.seed, sourceId, serial++);
        x[i] = px; y[i] = py;
        vx[i] = ((h & 255) / 255 - 0.5) * 150; vy[i] = -110 - ((h >>> 8) & 255) / 255 * 90;
        age[i] = 0; rest[i] = 0; ph[i] = (h >>> 16) & 63; fake[i] = J.isFalse(sourceId, k) ? 1 : 0; armed[i] = 0;
        J.dropped++;
      }
    },
    /** @param {number} dt @param {any} map @param {any} p player body (or null) */
    update(dt, map, p) {
      for (let i = 0; i < n;) {
        age[i]++;
        const pcx = p ? p.x + p.w / 2 : 0, pcy = p ? p.y + p.h / 2 : 0;
        const dx = pcx - x[i], dy = pcy - y[i], d2 = dx * dx + dy * dy;
        const live = p && !p.dead && age[i] > HOLD_F;
        if (fake[i]) {
          // a floor trap (see the header): cold until it lies still with the hero off it, then it burns on touch
          const touch = !!p && !p.dead && Math.abs(dx) < TOUCH_PX && y[i] >= p.y - 1 && y[i] <= p.y + p.h + 2;
          if (rest[i] && !touch) armed[i] = 1;
          else if (rest[i] && armed[i] && touch) { J.falseCollected++; const fx = x[i], fy = y[i]; kill(i); J.onFalse(fx, fy); continue; }
        } else if (live && d2 < TOUCH_PX * TOUCH_PX) { J.collected++; o.events.emit('pickup', 'joss', 1); kill(i); continue; }
        if (age[i] > LIFE_F) { kill(i); continue; }
        if (!fake[i] && live && d2 < MAGNET_PX * MAGNET_PX) {
          const d = Math.sqrt(d2) || 1;
          vx[i] += (dx / d) * PULL * dt; vy[i] += (dy / d) * PULL * dt;
          vx[i] *= 0.9; vy[i] *= 0.9; rest[i] = 0;
          x[i] += vx[i] * dt; y[i] += vy[i] * dt;
        } else if (!rest[i]) {
          vy[i] += GRAV * dt;
          const nx = x[i] + vx[i] * dt, ny = y[i] + vy[i] * dt;
          if (map.solidAt(nx, y[i])) vx[i] = -vx[i] * 0.4; else x[i] = nx;
          if (map.solidAt(x[i], ny + 1)) {
            if (vy[i] > 60) { vy[i] = -vy[i] * 0.35; vx[i] *= 0.6; }
            else { vy[i] = 0; vx[i] = 0; rest[i] = 1; y[i] = Math.floor((ny + 1) / 16) * 16 - 1; }
          } else y[i] = ny;
        } else if (!map.solidAt(x[i], y[i] + 1)) rest[i] = 0;
        i++;
      }
    },
    /** 2 x 2 folded paper with a twinkle; a false mote shows its tell instead. @param {any} r renderer @param {number} tick */
    draw(r, tick) {
      for (let i = 0; i < n; i++) {
        const X = Math.round(x[i]), Y = Math.round(y[i]), tw = !fake[i] && ((tick + ph[i] * 7) % 32) < 3;
        if (fake[i] && falseTellOn(tick, ph[i])) {
          r.rect(X - 1, Y - 2, 3, 3, LAYER.FRONT, 190, VERM, MAT.FX, 0.3, 0);
          r.rect(X, Y - 1, 1, 1, LAYER.FRONT, 191, VERM_L, MAT.FX, 0.4, 0);
        } else {
          r.rect(X - 1, Y - 1, 2, 2, LAYER.FRONT, 190, PEARL, MAT.FX, tw ? 0.3 : 0.1, 0);
          r.rect(X, Y, 1, 1, LAYER.FRONT, 191, PEARL_D, MAT.FX, 0.05, 0);
        }
        // the smoke: one pixel that leaves the resting mote and rises 6 px over each tell period
        if (fake[i] && rest[i]) { const k = (tick + ph[i]) % FALSE_TELL.everyF, u = k / FALSE_TELL.everyF; r.rect(X + (u > 0.5 ? 1 : 0), Y - 4 - Math.floor(u * 6), 1, 1, LAYER.FRONT, 191, u > 0.6 ? SMOKE_D : SMOKE, MAT.FX, 0, 0); }
        if (tw) { r.rect(X - 2, Y - 1, 1, 1, LAYER.FRONT, 191, PEARL, MAT.FX_SPARK, 0.3, 0); r.rect(X + 1, Y - 2, 1, 1, LAYER.FRONT, 191, PEARL, MAT.FX_SPARK, 0.3, 0); }
      }
    },
    /** positions for checks */
    at(i) { return { x: x[i], y: y[i], vx: vx[i], vy: vy[i], age: age[i], rest: rest[i], fake: fake[i], armed: armed[i] }; },
  };
  function kill(i) { const l = --n; x[i] = x[l]; y[i] = y[l]; vx[i] = vx[l]; vy[i] = vy[l]; age[i] = age[l]; rest[i] = rest[l]; ph[i] = ph[l]; fake[i] = fake[l]; armed[i] = armed[l]; }
  return J;
}
