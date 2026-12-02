// Hot Spring Under Ice (realm II cold half, WORLD_BIBLE §6.2 archetype 10: rest). Room format v1 + the R4 room hooks.
// 40 x 23 tiles: DESIGN_LOCK lists 32 x 23, but parseRoom rejects rooms under 40 tiles wide (ROOM_RULES.minW), so it is
// widened to 40 (logged in CHANGELOG). Reference: S3-naraka-cold #8 (edge-on hot spring), #1 braziers, S1-ice-plain.
// DOM-free. Owner: NARAKA environment (R5).
//
// A dome of lotus ice with one opening in its roof: the moon falls straight onto a hot spring sunk in the floor. The
// walk passes over the spring on a stone slab (LOCK 5.4: no actor stands on open water; the warm water lies below it as
// a reflective strip, steaming). Two braziers flank it, sinners curl asleep in the dome's walls, a frozen fall pours
// down the east wall. Resting here is the `rest:censer` trigger the play scene already answers (once per visit).
// Play: floor row 18; the slab row 18 over the basin (cols 16-23); frost ledges rows 13 (cols 3-8) and 12 (cols 31-36).

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, light } from './grid.js';

const W = 40, H = 23, FLOOR = 18 * 16;

const g = grid(W, H);
g.set('I', 0, 18, W - 1, H - 1);             // the ice floor
g.set('.', 16, 18, 23, 21);                  // the basin
g.set('-', 16, 18, 23, 18);                  // the stone slab over it
g.set('#', 16, 22, 23, 22);
g.set('-', 3, 13, 8, 13);
g.set('-', 31, 12, 36, 12);

export default {
  format: 1,
  id: 'hot_spring',
  realm: 'naraka',
  kind: 'rest',
  half: 'cold',
  legend: {
    'I': { kind: 'solid', mat: 'ice' },
    '#': { kind: 'solid', mat: 'stone' },
    '-': { kind: 'oneway', mat: 'stone' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'ice_plain', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'wardens_kitchen', door: 'west' } },
    { type: 'trigger', id: 'rest:censer', x: 18, y: 15, w: 4, h: 3 },

    d('icehaze', 0, 0, { plane: 'far0', glows: [{ x: 320, w: 90, k: 1.2, lean: 0.02 }] }),
    far('far1', 'pillar', 0, 130, 300, { top: 0, w: 56, lit: 1, half: 'cold' }),
    far('far1', 'pillar', 0, 520, 300, { top: 0, w: 64, lit: -1, half: 'cold' }),
    far('far1', 'crowd', 0, -10, 286, { x1: 660, rows: 3, r: 3, gap: 0.35, half: 'cold' }),
    far('far2', 'crowd', 0, 40, 290, { x1: 260, rows: 2, r: 4, gap: 0.45, half: 'cold' }),
    far('far2', 'crowd', 0, 400, 290, { x1: 640, rows: 2, r: 4, gap: 0.45, half: 'cold' }),

    d('icewall', 0, 60, { w: 150, h: 228, figures: [[50, 90, 'curl', 1.6], [70, 180, 'kneel', 1.5]], left: false }),
    d('icewall', 490, 50, { w: 150, h: 238, figures: [[110, 100, 'curl', 1.6]], right: false }),
    d('rockmass', 32, 214, { w: 120, bot: FLOOR }),
    d('rockmass', 488, 198, { w: 120, bot: FLOOR }),
    d('frozenfall', 600, FLOOR, { w: 34, h: 200 }),
    d('anchor', 220, 40, { len: 26 }),
    d('anchor', 420, 40, { len: 34 }),
    d('icicles', 160, 16, { w: 80, max: 30 }),
    d('icicles', 400, 16, { w: 90, max: 34 }),

    d('iceroof', 0, 0, { th: 14, gaps: [[282, 358]] }),
    d('spring', 256, FLOOR + 16, { w: 128, depth: 44 }),
    d('brazier', 222, FLOOR, { radius: 96 }),
    d('brazier', 418, FLOOR, { radius: 96 }),
    d('chain', 120, 12, { len: 90, hook: true, steel: true, plane: 'play' }),
    d('frost', 320, 30, { w: 70 }),
    light(320, FLOOR + 20, { kind: 'pool', z: 14, radius: 90, color: '#ff9a2a', intensity: 0.45 }),   // the spring's warmth on its rim

    d('fg', 0, 0, {
      half: 'cold', topMax: 40,
      masses: [{ x: 0, w: 140, d: 40 }, { x: 330, w: 60, d: 12 }, { x: 640, w: 140, d: 38 }],
      blocks: [{ x: -6, w: 100, h: 40 }, { x: 560, w: 90, h: 36 }],
      stumps: [{ x: 200, h: 18 }, { x: 470, h: 16 }],
    }),
  ],
  env: {
    palette: 'naraka',
    ambient: [0.86, 0.84, 1.0],
    voidColor: '#17172e',
    fogColor: '#17172e',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#07070f',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 268, color: '#c2c2da', intensity: 0.5 },
    shaft: { color: '#c2c2da' },
    water: { tint: '#946a42', ring: '#9796b6' },
    look: { sat: [1, 1, 1], dustK: 0.14, waterWobble: 0.06 },
  },
};
