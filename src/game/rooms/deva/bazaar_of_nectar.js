// Bazaar of Nectar (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 8, shop; listed 32 x 23, built 40 x 23
// for the R5 minimum). A gilt market pavilion on a terrace: two stalls under upswept roofs with nectar tables
// (the bowls glow), silk canopies, a pierced lotus window, gold leaf peeling off the marble. Prices are paid in
// HP (the shop logic is the SYSTEMS builder's; this room carries the `shop` trigger). No waves. DOM-free.
// Owner: DEVA environment (R5).

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d, far } from './grid.js';

const W = 40, H = 23, FLOOR = 18 * 16;
const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);
g.set('#', 16, 17, 23, 17);                // the dais
g.set('_', 4, 12, 9, 12);                  // canopy over the west stall
g.set('_', 30, 12, 35, 12);                // canopy over the east stall
g.set('=', 16, 10, 23, 10);                // the slab under the pavilion roof

export default {
  format: 1,
  id: 'bazaar_of_nectar',
  realm: 'deva',
  kind: 'shop',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
    '_': { kind: 'oneway', mat: 'cloth' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: 1,
  petals: { near: 22, far: 34, fg: 3, wind: -10 },
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'sleeping_chamber', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'terrace_garden', door: 'west' } },
    { type: 'trigger', id: 'shop', x: 17, y: 13, w: 6, h: 4 },

    d('sky', 0, 0, { plane: 'far0', sunX: 520, sunY: 120, sunR: 40, horizon: 250 }),
    far('far1', 'isle', 0, 110, 110, { w: 120, depth: 60, pav: 2, trees: 1 }),
    far('far1', 'isle', 0, 400, 80, { w: 80, depth: 44, trees: 2 }),
    far('far1', 'cloud', 0, 0, 232, { amp: 10, T: 'hl' }),
    far('far2', 'cloud', 0, 0, 246, { amp: 14 }),
    far('far2', 'midrow', 0, 0, 248, { gapK: 0.2 }),

    // ---- back: the central pavilion (gate frame), wall masses with gold leaf, a lotus window, trees ----
    d('wall', 216, 96, { w: 208, h: 176, tone: 4, leafK: 0.68, ragTop: 0 }),
    d('window', 292, 132, { w: 56, h: 56, radius: 120, intensity: 0.6 }),
    d('gate', 228, 272, { w: 184, h: 150, plane: 'back' }),
    d('tree', -64, FLOOR, { h: 150, w: 120, dir: 1, long: 32 }),
    d('tree', 668, FLOOR, { h: 140, w: 110, dir: -1, long: 30 }),
    d('vedika', 0, FLOOR, { w: 216, h: 26, span: 30 }),
    d('vedika', 424, FLOOR, { w: 216, h: 26, span: 30 }),
    d('lamp', 200, FLOOR, { h: 70 }), d('lamp', 440, FLOOR, { h: 70 }),

    // ---- play: two stalls (canopy on gold poles over a nectar table) and the dais table ----
    d('canopy', 64, 192, { w: 96, base: FLOOR, sag: 6 }),
    d('canopy', 480, 192, { w: 96, base: FLOOR, sag: 6 }),
    d('table', 76, FLOOR, { w: 72 }),
    d('table', 492, FLOOR, { w: 72 }),
    d('table', 278, 272, { w: 84 }),
    d('planter', 252, 272, { w: 20, tree: 18 }), d('planter', 388, 272, { w: 20, tree: 18 }),

    d('rgarland', 236, 150, { to: [404, 150], sag: 14, n: 8, lamp: true }),
    d('rgarland', 64, 186, { to: [160, 186], sag: 6, n: 5 }),
    d('rgarland', 480, 186, { to: [576, 186], sag: 6, n: 5 }),

    // ---- foreground (layer 640 wide) ----
    d('fgswag', -10, 0, { w: 200, d: 26, side: -1 }),
    d('fgswag', 450, 0, { w: 200, d: 26, side: 1 }),
    d('fgvine', 200, 0, { len: 30 }), d('fgvine', 440, 0, { len: 36 }),
    d('fgleaf', -10, 0, { w: 110, d: 52 }), d('fgurn', 60, 0, { s: 1.2 }),
    d('fgleaf', 520, 0, { w: 130, d: 54 }), d('fgurn', 590, 0, { s: 1.1, pot: 'broken' }),
  ],
  env: {
    palette: 'deva',
    ambient: [0.62, 0.55, 0.74],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 205, color: '#ffe27a', intensity: 0.85 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.12, shaftOpen: 0.3 },
  },
};
