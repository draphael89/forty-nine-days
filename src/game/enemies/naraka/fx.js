// Realm II enemy effects: iron sparks, ice chips, coral motes, slag embers, hoof dust, melt drips and
// the pearl motes of a freed being. A fixed pool drawn as single pixels through renderer.particle().
// Owner: NARAKA enemy builder (R5). DOM-free; its own seeded stream, so effects never disturb the
// AI streams (D9). Same shape as ../fx.js.

import { createRng } from '../../../engine/core/rng.js';
import { rampAt } from '../../../engine/art/palette.js';

const CAP = 384;
const R = (n, a, b, c) => [rampAt('naraka.' + n, a), rampAt('naraka.' + n, b), rampAt('naraka.' + n, c)];
const IRON = R('ash', 4, 3, 2), ICE = R('lotus_ice', 4, 3, 2), CORAL = R('bloodlotus_coral', 4, 3, 2), SLAG = R('molten', 4, 3, 2);
const DUST = R('ash', 3, 2, 1), FROST = R('frost_lavender', 4, 3, 2);
const PEARL = [rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 0)];
const SETS = [IRON, ICE, CORAL, SLAG, DUST, FROST, PEARL];
export const FXS = Object.freeze({ IRON: 0, ICE: 1, CORAL: 2, SLAG: 3, DUST: 4, FROST: 5, PEARL: 6 });

export function createNarakaFx(seed = 1) {
  const x = new Float32Array(CAP), y = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP), g = new Float32Array(CAP);
  const age = new Int16Array(CAP), life = new Int16Array(CAP), set = new Uint8Array(CAP), emis = new Uint8Array(CAP);
  let rng = createRng(seed), n = 0;

  function add(px, py, pvx, pvy, grav, lf, s, e) {
    if (n >= CAP) return;
    const i = n++;
    x[i] = px; y[i] = py; vx[i] = pvx; vy[i] = pvy; g[i] = grav; age[i] = 0; life[i] = lf; set[i] = s; emis[i] = e;
  }

  const F = {
    get count() { return n; },
    reseed(s) { rng = createRng(s); n = 0; },
    add,
    /** chips knocked off by a hit: the type picks the stuff it is made of */
    hit(px, py, from, e) {
      const t = e?.type;
      const s = t === 'lotus_penitent' ? FXS.ICE : t === 'divided_coil' ? (e.hotSide?.(px) ? FXS.SLAG : FXS.ICE) : FXS.IRON;
      for (let k = 0; k < 6; k++) add(px, py, -from * rng.range(30, 110), rng.range(-110, -10), 420, rng.int(10, 20), s, s === FXS.SLAG ? 220 : 0);
      if (t === 'ox_skull_warden') for (let k = 0; k < 3; k++) add(px, py, -from * rng.range(10, 70), rng.range(-90, -30), 260, rng.int(12, 22), FXS.SLAG, 230);
    },
    /** sparks off iron or a wall */
    sparks(px, py, from, k = 7) { for (let i = 0; i < k; i++) add(px, py, (from || (rng.chance(0.5) ? 1 : -1)) * rng.range(20, 130), rng.range(-120, 20), 380, rng.int(6, 13), FXS.SLAG, 230); },
    /** ice breaking */
    ice(px, py, k = 6) { for (let i = 0; i < k; i++) add(px, py, rng.range(-70, 70), rng.range(-90, 10), 360, rng.int(8, 18), i & 1 ? FXS.ICE : FXS.FROST, 0); },
    /** hoof dust kicked back */
    dust(px, py, dir, k = 3) { for (let i = 0; i < k; i++) add(px + rng.range(-2, 2), py - rng.range(0, 2), -dir * rng.range(20, 70), rng.range(-50, -10), 160, rng.int(10, 22), FXS.DUST, 0); },
    /** a coral mote off a crack */
    coral(px, py) { add(px + rng.range(-2, 2), py, rng.range(-8, 8), rng.range(-26, -8), -8, rng.int(14, 26), FXS.CORAL, 200); },
    /** a drip of melt water */
    drip(px, py) { add(px + rng.range(-5, 5), py, 0, rng.range(10, 30), 300, rng.int(12, 20), FXS.FROST, 0); },
    /** an ember off slag or burning ground */
    ember(px, py) { add(px + rng.range(-2, 2), py, rng.range(-8, 8), rng.range(-34, -12), -10, rng.int(14, 26), FXS.SLAG, 240); },
    /** the body lets go: pearl motes rise from it (WORLD_BIBLE §13 rule 3: freed, not destroyed) */
    release(e) {
      const cx = e.cx, top = e.body.y, h = e.h;
      for (let k = 0; k < 18; k++) add(cx + rng.range(-e.w * 0.6, e.w * 0.6), top + rng.range(0, h), rng.range(-6, 6), rng.range(-34, -10), -6, rng.int(40, 80), FXS.PEARL, 220);
    },
    /** pearl motes along a path (the Coil's body turning to light) */
    pearl(px, py, k = 1) { for (let i = 0; i < k; i++) add(px + rng.range(-3, 3), py + rng.range(-3, 3), rng.range(-8, 8), rng.range(-30, -8), -6, rng.int(30, 70), FXS.PEARL, 220); },

    update() {
      for (let i = 0; i < n;) {
        if (++age[i] >= life[i]) { const l = --n; x[i] = x[l]; y[i] = y[l]; vx[i] = vx[l]; vy[i] = vy[l]; g[i] = g[l]; age[i] = age[l]; life[i] = life[l]; set[i] = set[l]; emis[i] = emis[l]; continue; }
        vy[i] += g[i] / 60; x[i] += vx[i] / 60; y[i] += vy[i] / 60;
        i++;
      }
    },
    /** @param {any} r renderer @param {number} layer */
    draw(r, layer) {
      for (let i = 0; i < n; i++) {
        const t = age[i] / life[i], c = SETS[set[i]][t < 0.4 ? 0 : t < 0.75 ? 1 : 2];
        r.particle(Math.round(x[i]), Math.round(y[i]), layer, c, (emis[i] / 255) * (1 - t * 0.6));
      }
    },
    /** positions for CPU previews (checks, fixture): calls fn(x, y, colour) */
    each(fn) { for (let i = 0; i < n; i++) { const t = age[i] / life[i]; fn(Math.round(x[i]), Math.round(y[i]), SETS[set[i]][t < 0.4 ? 0 : t < 0.75 ? 1 : 2]); } },
  };
  return F;
}
