// Warden's Kitchen (realm II cold half, WORLD_BIBLE §6.2 archetype 9: "a brazier kitchen in the ice": shop). Room
// format v1 + the R4 room hooks. 40 x 23 tiles: DESIGN_LOCK lists 32 x 23, widened to 40 for parseRoom's minimum
// (logged in CHANGELOG). References: S3-naraka-cold #1 (braziers), S3-naraka-hot #1 (the pot), S2-naraka-ice #4/#9.
// DOM-free. Owner: NARAKA environment (R5).
//
// The wardens cut a kitchen into the ice: a frosted-rock floor, shelves carved in the walls with iron pots in uneven
// groups, ladles and hooks on a chain rail, the great cauldron steaming on its fire in the middle (the room's dominant
// warm source: LOCK 4.2, where the action is), braziers either side. The warm pool round the cauldron is the shop:
// the `shop` trigger (docs/contract-requests.md R5 run director) stands at it. Sinners sleep in the ice behind.
// Play: floor row 18; a table ledge row 14 (cols 25-31); frost ledge row 12 (cols 4-9).

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, light } from './grid.js';

const W = 40, H = 23, FLOOR = 18 * 16;

const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);             // frosted rock floor
g.set('=', 25, 14, 31, 14);                  // the wardens' iron table (one-way)
g.set('-', 4, 12, 9, 12);

export default {
  format: 1,
  id: 'wardens_kitchen',
  realm: 'naraka',
  kind: 'shop',
  half: 'cold',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'metal' },
    '-': { kind: 'oneway', mat: 'stone' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'hot_spring', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'foundry_floor', door: 'west' } },
    { type: 'trigger', id: 'shop', x: 17, y: 15, w: 5, h: 3 },

    d('icehaze', 0, 0, { plane: 'far0', glows: [{ x: 160, w: 80, k: 0.8 }, { x: 470, w: 90, k: 0.9 }] }),
    far('far1', 'pillar', 0, 90, 300, { top: 0, w: 50, lit: 1, half: 'cold' }),
    far('far1', 'coil', 0, 470, 160, { r: 70, thick: 20, a0: -3.2, a1: -0.3, half: 'cold' }),
    far('far1', 'crowd', 0, -10, 286, { x1: 660, rows: 2, r: 3, gap: 0.4, half: 'cold' }),
    far('far2', 'pillar', 0, 560, 300, { top: 0, w: 40, lit: -1, half: 'cold' }),

    d('icewall', 0, 30, { w: 170, h: 258, figures: [[60, 70, 'curl', 1.4]], left: false }),
    d('icewall', 480, 30, { w: 160, h: 258, figures: [[110, 120, 'kneel', 1.4]], right: false }),
    d('shelf', 30, 206, { w: 110, rows: 3 }),
    d('shelf', 500, 200, { w: 120, rows: 3 }),
    d('anchor', 330, 34, { len: 18 }),
    d('catenary', 190, 60, { to: [460, 64], sag: 22, steel: true, plane: 'back', every: 31, drop: 26 }),
    d('icicles', 150, 16, { w: 120, max: 26 }),
    d('icicles', 380, 16, { w: 110, max: 28 }),

    d('iceroof', 0, 0, { th: 16, gaps: [] }),
    d('cauldron', 312, FLOOR, { w: 56 }),
    d('brazier', 200, FLOOR, { radius: 96 }),
    d('brazier', 452, FLOOR, { radius: 96 }),
    d('hangdeck', 400, 224, { w: 112, top: 12 }),
    d('chain', 250, 70, { len: 40, hook: true, steel: true, plane: 'play' }),
    d('chain', 380, 70, { len: 52, hook: true, steel: true, plane: 'play' }),
    d('frost', 160, 40, { w: 120 }),
    light(312, FLOOR - 10, { kind: 'pool', z: 22, radius: 150, color: '#ff9a2a', intensity: 0.8 }),

    d('fg', 0, 0, {
      half: 'cold', topMax: 36,
      masses: [{ x: 0, w: 150, d: 42 }, { x: 300, w: 80, d: 16 }, { x: 640, w: 150, d: 40 }],
      blocks: [{ x: -6, w: 110, h: 44 }, { x: 556, w: 96, h: 42 }],
      chains: [{ x: 120, len: 50, hook: true }],
    }),
  ],
  env: {
    palette: 'naraka',
    ambient: [0.78, 0.76, 0.94],
    voidColor: '#17172e',
    fogColor: '#17172e',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#07070f',
    parallax: PARALLAX.map((p) => [...p]),
    sun: null,
    look: { sat: [1, 1, 1] },
  },
};
