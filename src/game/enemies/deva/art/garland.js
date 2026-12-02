// Garland Swarm: the flower sprites, the formation stills for the sheets, and the empty frames the
// shared view draws for this type. Owner: DEVA enemy + boss builder (R5). DOM-free, bake time.
//
// Reference: refs/locked/S6-deva.png row 3 (#12 idle: loose flowers on dark stems, #11 #13-#16 are
// flowers of the same swarm, take the union; #17 wind-up: the flowers turned toward the hero and
// rimmed wrath; #18 the lunge: a dense knot). The swarm is twelve flowers in one body: the deva layer
// (../index.js) draws each flower where the flock simulation (../garland_swarm.js) puts it and joins
// neighbours with a 1 px umber stem, so it reads as one garland coming apart.
// No hurt or death reference exists: a struck flower sheds petals (fx), a dead flower falls.
//
// Palette (3 ramps): deva.dusk_rose (rose flowers), deva.wilt_lilac (lilac flowers), deva.decay_umber
// (stems, sepals, wilted brown flowers, the 1 px outline). No emissive at rest except each open
// flower's pale centre (the swarm's weak point is fire, not light).

import { MAT } from '../../../../engine/art/materials.js';
import { PixelBuf } from '../../../../engine/art/pixelbuf.js';
import { Fig, rampOf, markRim, cropFig, withRim } from '../../art/paint.js';
import { KINDS } from '../garland_swarm.js';

const ROSE = rampOf('deva.dusk_rose'), LIL = rampOf('deva.wilt_lilac'), UMB = rampOf('deva.decay_umber');
export const TAG = Object.freeze({ PETAL: 1, CORE: 2, STEM: 3 });
const RIM = new Set([TAG.PETAL, TAG.CORE, TAG.STEM]);

/** the six flower kinds: ramp, petals, size, wilt (0 fresh .. 1 brown) */
export const FLOWER_KINDS = Object.freeze([
  Object.freeze({ name: 'rose', ramp: ROSE, petals: 5, r: 3.8, wilt: 0 }),
  Object.freeze({ name: 'lilac', ramp: LIL, petals: 5, r: 3.6, wilt: 0 }),
  Object.freeze({ name: 'bud', ramp: ROSE, petals: 0, r: 2.6, wilt: 0.2 }),
  Object.freeze({ name: 'wilted', ramp: UMB, petals: 5, r: 3.4, wilt: 1 }),
  Object.freeze({ name: 'fading', ramp: ROSE, petals: 5, r: 3.2, wilt: 0.6 }),
  Object.freeze({ name: 'small lilac', ramp: LIL, petals: 4, r: 2.8, wilt: 0.3 }),
]);
if (FLOWER_KINDS.length !== KINDS) throw new Error('garland: FLOWER_KINDS and KINDS disagree');

/**
 * One flower, face-on (view 0: the petals radiate) or in profile facing +x (view 1: a cup turned
 * toward the hero, the wind-up's "every petal turns toward the player").
 */
const py0 = (x) => (Math.abs(x) > 2 ? 0.6 : 0);

export function paintFlower(kind, view) {
  const K = FLOWER_KINDS[kind];
  const fig = new Fig(18, 18, 9, 9);
  fig.outline = UMB[0];
  const R = K.ramp, wilt = K.wilt;
  const petS = { ramp: R, base: 3, lo: 1, hi: 3, mat: MAT.FOLIAGE, h: 4, tag: TAG.PETAL, flat: true };
  const stemS = { ramp: UMB, base: 2, lo: 1, hi: 3, mat: MAT.FOLIAGE, h: 2, tag: TAG.STEM };
  if (view === 0) {
    // a short stem stub; a leaf on every other kind only (the flowers carry the read, not the foliage)
    fig.limb(-1, 2.5, -4.5, 5.5, 0.55, 0.5, stemS);
    if (kind & 1) fig.ball(-4.2, 4.2, 1.4, 0.8, { ...stemS, base: 3 }, 35);
    if (K.petals === 0) {
      fig.ball(0, -0.4, K.r * 0.7, K.r, petS, 20, (u, v) => (u > 0.3 ? R[2] : undefined));
      fig.limb(-1.4, 2.2, 1.4, 2.2, 0.8, 0.8, { ...stemS, base: 2 });                   // sepals
    } else {
      // a flat open flower: five (or four) rounded petals cut by a polar profile, a dark notch between petals,
      // the lower petals one step darker, wilting petals browning at the tips and hanging lower
      const n = K.petals, Rr = K.r + 0.9, rot = kind * 0.4;
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
        const px = x + 0.5, py = y + 0.5 - (py0(x) * K.wilt), r = Math.hypot(px, py), a = Math.atan2(py, px) - rot;
        const prof = 0.62 + 0.38 * Math.abs(Math.cos((a * n) / 2));
        if (r > Rr * prof + 0.2) continue;
        if (prof < 0.74 && r > Rr * 0.55) continue;                                         // the gap between two petals reaches in
        let c = R[3];
        if (r < 1.0) c = K.wilt > 0.7 ? UMB[3] : R[Math.min(4, R.length - 1)];             // the pale heart
        else if (r < 1.9) c = K.wilt > 0.7 ? UMB[1] : R[1];                                // the dark ring round it
        else if (prof < 0.8 && r > Rr * 0.4) c = R[2];                                     // the crease between petals
        else if (py > 1.2) c = R[2];                                                        // lower petals in shade
        else if (py < -1.5 && r < Rr * 0.75) c = R[Math.min(3, R.length - 1)];
        if (K.wilt > 0.4 && r > Rr * 0.7) c = UMB[2];                                       // browning tips
        fig.put(Math.floor(fig.ax + x), Math.floor(fig.ay + y), c, petS, 4 + (Rr - r) * 0.5, px / Math.max(1, r) * 0.4, py / Math.max(1, r) * 0.4);
      }
    }
  } else {
    // profile: the cup opens toward +x, the stem trails behind (-x)
    fig.limb(-1.5, 0.6, -6, 2.4, 0.7, 0.6, stemS);
    fig.ball(-5, 1.0, 1.5, 0.9, { ...stemS, base: 3 }, -20);
    fig.ball(-0.6, 0, 1.3, 1.6, { ...stemS, base: 2 });                                   // the sepal cup
    const n = K.petals === 0 ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * K.r * 0.7;
      fig.ball(1.2 + Math.abs(off) * 0.25, off + wilt * 0.8, K.r * 0.55, K.r * 0.42, { ...petS, base: 3 - (k === 1 ? 0 : 1) }, off * 12);
    }
    if (K.petals) fig.ball(2.6, 0, 0.8, 0.9, { ramp: wilt > 0.7 ? UMB : R, base: 4, lo: 1, hi: 4, mat: MAT.FOLIAGE, h: 6, tag: TAG.CORE });
  }
  fig.cleanup();
  fig.finishOutline();
  markRim(fig, RIM);
  return cropFig(fig);
}

/** every flower sprite: [kind][view] = { cr, plain, rimA, rimB } (built once) */
let SPRITES = null;
export function flowerSprites() {
  if (SPRITES) return SPRITES;
  SPRITES = [];
  for (let k = 0; k < KINDS; k++) {
    const row = [];
    for (let v = 0; v < 2; v++) { const cr = paintFlower(k, v); row.push({ cr, plain: cr.buf, rimA: withRim(cr, 1, null), rimB: withRim(cr, 0, null) }); }
    SPRITES.push(row);
  }
  return SPRITES;
}

/** 1 px stem colour between neighbouring flowers */
export const STEM = UMB[1], STEM_LIT = UMB[2];

/** An empty frame (the shared view draws nothing for the swarm). */
export function paintEmpty() { const fig = new Fig(3, 3, 1, 1); return { fig, head: [0, 0] }; }
const EMPTY = Object.freeze({ pose: null, ticks: 8 });
export const GARLAND_SHARED_CLIPS = Object.freeze(Object.fromEntries(['idle', 'notice', 'windup', 'attack', 'recover', 'scatter', 'hurt', 'stagger', 'death'].map((n) => [n, { loop: true, frames: [EMPTY] }])));

export const REF = Object.freeze({ ref: 'refs/locked/S6-deva.png', refRects: { idle: [157, 1322, 570, 391], windup: [915, 1352, 586, 355], attack: [1651, 1361, 599, 316] } });

/**
 * A still of the whole swarm for the sheets and the side-by-side: the flock as the simulation lays it
 * out (garland_swarm.js init), formation 'idle' | 'windup' | 'attack'. Returns { buf, ax, ay } with the
 * flock centre at (ax, ay). Stems join each flower to the next live one within 14 px.
 */
export function garlandStill(e, formation, rim = 0) {
  const S = flowerSprites(), f = e.fl, W = 72, H = 48, cx = 36, cy = 24;
  const buf = new PixelBuf(W, H, MAT.FOLIAGE);
  const tight = formation === 'attack' ? 0.55 : formation === 'windup' ? 0.8 : 1, stretch = formation === 'attack' ? 1.35 : 1;
  const pos = [];
  for (let i = 0; i < f.n; i++) pos.push([Math.round(cx + f.hx[i] * tight * stretch), Math.round(cy + f.hy[i] * tight)]);
  // stems first
  for (let i = 0; i + 1 < f.n; i++) {
    const [x0, y0] = pos[i], [x1, y1] = pos[i + 1];
    if (Math.hypot(x1 - x0, y1 - y0) > 14) continue;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n) + (k > 1 && k < n - 1 ? 1 : 0); buf.set(x, y, k % 3 ? STEM : STEM_LIT, MAT.FOLIAGE, 2, 0, 0, 0); }
  }
  for (let i = 0; i < f.n; i++) {
    const turned = formation !== 'idle';
    const sp = S[f.kind[i]][turned ? 1 : 0], src = rim === 1 ? sp.rimA : rim === 2 ? sp.rimB : sp.plain;
    const [x, y] = pos[i];
    buf.blit(src, x - sp.cr.ax, y - sp.cr.ay, { flipX: !turned && f.face[i] < 0 });
  }
  return { buf, ax: cx, ay: cy };
}
