// Deva effects: gold-leaf chips knocked off the Sentinel, petals off the Swarm and the Singer's
// ribbons, parry sparks, and the release motes of a freed being. Same pool design as ../fx.js (realm
// I) but on deva ramps, so a struck deva never sheds preta bone and ember chips. Owner: DEVA enemy +
// boss builder (R5). DOM-free; its own seeded stream (D9), fixed pool, allocation-free per tick.
//
// The shared Enemy class calls sys.fx.hit / sparks / release; DevaEnemy (entity.js) points sys.fx at
// this pool for the duration of its own update and onHit, so the realm I pool never sees a deva.

import { createRng } from '../../../engine/core/rng.js';
import { rampAt } from '../../../engine/art/palette.js';

const CAP = 256;
const GOLD = [rampAt('deva.antique_gold', 4), rampAt('deva.antique_gold', 3), rampAt('deva.antique_gold', 2)];
const ROSE = [rampAt('deva.dusk_rose', 4), rampAt('deva.dusk_rose', 3), rampAt('deva.dusk_rose', 2)];
const PEARL = [rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 0)];
const LILAC = [rampAt('deva.wilt_lilac', 4), rampAt('deva.wilt_lilac', 3), rampAt('deva.wilt_lilac', 2)];
const IVORY = [rampAt('deva.marble_ivory', 4), rampAt('deva.marble_ivory', 3), rampAt('deva.marble_ivory', 2)];
const SETS = [GOLD, ROSE, PEARL, LILAC, IVORY];
/** set index per enemy family */
export const FXS = Object.freeze({ GOLD: 0, ROSE: 1, PEARL: 2, LILAC: 3, IVORY: 4 });

const setOf = (e) => (!e ? FXS.GOLD : e.type.startsWith('garland') ? FXS.ROSE : e.type.startsWith('halo') ? FXS.IVORY : FXS.GOLD);

export function createDevaFx(seed = 1) {
  const x = new Float32Array(CAP), y = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP), g = new Float32Array(CAP);
  const age = new Int16Array(CAP), life = new Int16Array(CAP), set = new Uint8Array(CAP), emis = new Uint8Array(CAP), drift = new Uint8Array(CAP);
  let rng = createRng(seed), n = 0;

  function add(px, py, pvx, pvy, grav, lf, s, e, d = 0) {
    if (n >= CAP) return;
    const i = n++;
    x[i] = px; y[i] = py; vx[i] = pvx; vy[i] = pvy; g[i] = grav; age[i] = 0; life[i] = lf; set[i] = s; emis[i] = e; drift[i] = d;
  }

  const F = {
    get count() { return n; },
    reseed(s) { rng = createRng(s); n = 0; },
    /** chips knocked off by a hit, flying away from the blow (gold leaf flutters: low gravity, sideways drift) */
    hit(px, py, from, e) {
      const s = setOf(e), leaf = s === FXS.GOLD || s === FXS.ROSE;
      for (let k = 0; k < 6; k++) add(px, py, -from * rng.range(30, 100), rng.range(-100, -20), leaf ? 160 : 380, rng.int(14, 26), s, 0, leaf ? 1 : 0);
    },
    /** a parried blow: gold sparks off the glaive */
    sparks(px, py, from) {
      for (let k = 0; k < 8; k++) add(px, py, (from || (rng.chance(0.5) ? 1 : -1)) * rng.range(30, 140), rng.range(-130, 10), 360, rng.int(6, 12), FXS.GOLD, 220);
    },
    /** the body lets go: pearl motes rise from it */
    release(e) {
      const cx = e.cx, top = e.body.y, h = e.h;
      for (let k = 0; k < 16; k++) add(cx + rng.range(-10, 10), top + rng.range(0, h), rng.range(-6, 6), rng.range(-34, -10), -6, rng.int(40, 80), FXS.PEARL, 220);
      for (let k = 0; k < 6; k++) add(cx + rng.range(-8, 8), top + rng.range(0, h), rng.range(-14, 14), rng.range(-20, 0), 40, rng.int(30, 50), setOf(e), 0, 1);
    },
    /** n loose petals (scattered garland flowers, wilting) */
    petals(px, py, n, s = FXS.ROSE) { for (let k = 0; k < n; k++) add(px + rng.range(-3, 3), py + rng.range(-3, 3), rng.range(-70, 70), rng.range(-90, -10), 120, rng.int(30, 54), s, 0, 1); },
    /** gold leaf shed from Moha's mask / falling like snow */
    leaf(px, py, n) { for (let k = 0; k < n; k++) add(px + rng.range(-6, 6), py + rng.range(-4, 4), rng.range(-40, 40), rng.range(-60, 10), 90, rng.int(36, 64), FXS.GOLD, 0, 1); },
    /** a few pearl motes (generic) */
    motes(px, py, n) { for (let k = 0; k < n; k++) add(px + rng.range(-4, 4), py + rng.range(-4, 4), rng.range(-10, 10), rng.range(-40, -12), -4, rng.int(30, 60), FXS.PEARL, 220); },

    update() {
      for (let i = 0; i < n;) {
        if (++age[i] >= life[i]) { const l = --n; x[i] = x[l]; y[i] = y[l]; vx[i] = vx[l]; vy[i] = vy[l]; g[i] = g[l]; age[i] = age[l]; life[i] = life[l]; set[i] = set[l]; emis[i] = emis[l]; drift[i] = drift[l]; continue; }
        vy[i] += g[i] / 60;
        if (drift[i]) { vx[i] *= 0.94; if (vy[i] > 34) vy[i] = 34; x[i] += ((((age[i] >> 3) + i) & 1) ? 0.35 : -0.35); }
        x[i] += vx[i] / 60; y[i] += vy[i] / 60;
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
