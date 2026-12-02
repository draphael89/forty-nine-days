// Enemy effects: hit chips, block sparks, embers, and the release motes of a freed preta
// ("freed enemies rise as a mote of light", WORLD_BIBLE §6.1). A fixed pool drawn as single
// pixels through renderer.particle(). Owner: ENEMY builder (R4). DOM-free; its own seeded stream,
// so effects never disturb the AI streams (D9).

import { createRng } from '../../engine/core/rng.js';
import { rampAt } from '../../engine/art/palette.js';

const CAP = 256;
const BONE = [rampAt('preta.bone_ochre', 4), rampAt('preta.bone_ochre', 3), rampAt('preta.bone_ochre', 2)];
const EMBER = [rampAt('preta.lantern_vermilion', 4), rampAt('preta.lantern_vermilion', 3), rampAt('preta.lantern_vermilion', 2)];
const PEARL = [rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 1), rampAt('ui.pickup_pearl', 0)];
const COPPER = [rampAt('preta.rust_copper', 4), rampAt('preta.rust_copper', 3), rampAt('preta.rust_copper', 2)];
const SETS = [BONE, EMBER, PEARL, COPPER];

export function createEnemyFx(seed = 1) {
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
    /** chips knocked off by a hit, flying away from the blow */
    hit(px, py, from, e) {
      const s = e && e.type === 'lantern_moth' ? 1 : e && e.type === 'bone_broker' ? 3 : 0;
      for (let k = 0; k < 6; k++) add(px, py, -from * rng.range(30, 110), rng.range(-110, -10), 420, rng.int(10, 20), s, s === 1 ? 200 : 0);
    },
    /** a blocked hit: copper sparks off the abacus */
    sparks(px, py, from) {
      for (let k = 0; k < 7; k++) add(px, py, (from || (rng.chance(0.5) ? 1 : -1)) * rng.range(20, 130), rng.range(-120, 20), 380, rng.int(6, 13), 3, 230);
    },
    /** the body lets go: pearl motes rise from it, one bright mote last */
    release(e) {
      const cx = e.cx, top = e.body.y, h = e.h;
      const lying = e.type === 'needle_neck';
      for (let k = 0; k < 16; k++) add(cx + rng.range(-12, 12) + (lying ? e.facing * 6 : 0), (lying ? e.feetY - rng.range(0, 8) : top + rng.range(0, h)), rng.range(-6, 6), rng.range(-34, -10), -6, rng.int(40, 80), 2, 220);
      for (let k = 0; k < 5; k++) add(cx + rng.range(-5, 5), e.feetY - rng.range(2, 10), rng.range(-12, 12), rng.range(-30, -8), -4, rng.int(20, 40), 1, 240);
    },
    /** embers off a burning thing */
    ember(px, py) { add(px + rng.range(-2, 2), py, rng.range(-8, 8), rng.range(-30, -12), -10, rng.int(14, 26), 1, 240); },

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
