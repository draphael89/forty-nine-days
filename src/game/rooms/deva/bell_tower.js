// Bell Tower (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 3, vertical; the archetype lists 28 x 46,
// built 40 x 46 for the R5 minimum width of 40). An open gilt tower climbed through tiers of slabs and silk
// canopies under a hanging bell, the dusk sky and floating isles all around it. DOM-free. Owner: DEVA (R5).
//
// Play: enter at the bottom left (row 45 floor), climb alternating one-way tiers four rows apart (inside the
// reach rule: up 6), leave at the top right (row 9 floor). Halo singers hold the open air; sentinels guard the
// two solid landings; pollen drifts off the garlands strung between the tower posts.

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d } from './grid.js';

const W = 40, H = 46;
const g = grid(W, H);
g.set('#', 0, 45, W - 1, H - 1);           // ground course (row 45)
g.set('#', 0, 41, 9, 44);                  // the entry landing (row 41... the door opens above it)
g.set('#', 30, 9, W - 1, 11);              // the top landing (exit)
g.set('#', 0, 25, 7, 27);                  // the west mid landing
g.set('#', 32, 25, W - 1, 27);             // the east mid landing
// one-way tiers, alternating sides, 4 rows apart
g.set('=', 13, 41, 20, 41);
g.set('=', 23, 37, 31, 37);
g.set('=', 10, 33, 18, 33);
g.set('_', 20, 29, 27, 29);                // canopy
g.set('=', 22, 21, 30, 21);
g.set('=', 10, 17, 18, 17);
g.set('_', 20, 13, 27, 13);                // canopy (under the bell)

export default {
  format: 1,
  id: 'bell_tower',
  realm: 'deva',
  kind: 'vertical',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
    '_': { kind: 'oneway', mat: 'cloth' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: 1,
  noCeiling: true,
  petals: { near: 30, far: 40, fg: 4, wind: 8 },
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 41 },
    { type: 'door', id: 'west', x: 0, y: 41, h: 3, side: 'left', to: { room: 'sky_pool', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 9, h: 3, side: 'right', to: { room: 'gate_of_dusk', door: 'west' } },

    { type: 'enemy', enemy: 'halo_singer', x: 26, y: 31, wave: 0 },
    { type: 'enemy', enemy: 'garland_swarm', x: 14, y: 36, wave: 0 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 36, y: 25, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 14, y: 14, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 28, y: 13, wave: 2 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 34, y: 9, wave: 2 },

    // ---- far planes (vertical parallax: far0 0.1, far1 0.25, far2 0.5 of the 376 px camera travel) ----
    d('sky', 0, 0, { plane: 'far0', sunX: 470, sunY: 170, sunR: 44, horizon: 300 }),
    d('isle', 90, 120, { plane: 'far1', w: 120, depth: 60, pav: 2 }),
    d('isle', 520, 210, { plane: 'far1', w: 100, depth: 56, trees: 2 }),
    d('isle', 300, 330, { plane: 'far1', w: 80, depth: 40, pav: 1 }),
    d('face', 470, 300, { plane: 'far1', s: 58, tilt: -0.2 }),
    d('cloud', 0, 400, { plane: 'far1', amp: 12, T: 'hl' }),
    d('isle', 80, 300, { plane: 'far2', w: 90, depth: 44, pav: 1 }),
    d('isle', 560, 420, { plane: 'far2', w: 80, depth: 40, trees: 2 }),
    d('cloud', 0, 520, { plane: 'far2', amp: 14 }),
    d('midrow', 0, 522, { plane: 'far2', gapK: 0.3 }),
    d('upfall', 330, 520, { plane: 'far2', h: 220, w: 14 }),

    // ---- back plane: the tower frame (posts, a lintel under the bell) and garlands between ----
    d('post', 136, 720, { h: 316, w: 14 }),
    d('post', 496, 720, { h: 316, w: 14 }),
    d('post', 136, 400, { h: 352, w: 12, leaf: true }),
    d('post', 496, 400, { h: 352, w: 12, leaf: true }),
    d('vedika', 0, 656, { w: 160, h: 26, span: 30 }),
    d('vedika', 512, 400, { w: 128, h: 26, span: 30 }),
    d('vedika', 0, 400, { w: 128, h: 24, span: 30, broken: 0.3 }),
    d('lamp', 60, 656, { h: 56 }), d('lamp', 570, 400, { h: 56 }), d('lamp', 580, 144, { h: 50 }),
    d('tree', 40, 720, { h: 120, w: 110, dir: 1 }),
    d('bell', 320, 40, { r: 18, plane: 'back' }),

    // ---- play plane ----
    d('canopy', 320, 464, { w: 128, base: 480, sag: 5 }),
    d('canopy', 320, 208, { w: 128, base: 224, sag: 5 }),
    d('head', 600, 720, { r: 14, cracked: true }),
    d('planter', 40, 400, { w: 22, tree: 20 }),

    // ---- runtime ----
    d('rgarland', 150, 300, { to: [496, 330], sag: 30, n: 12, lamp: true }),
    d('rgarland', 150, 560, { to: [496, 540], sag: 26, n: 11 }),
    d('rgarland', 150, 120, { to: [496, 110], sag: 22, n: 10 }),
    d('pollen', 200, 540, { w: 120, h: 70, period: 240 }),

    // ---- foreground (layer px: 640 + 0 wide; 360 + 376 * 1.3 = 849 tall) ----
    d('fgpillar', 0, 0, { w: 21, side: -1, clumps: 22 }), d('fgpillar', 619, 0, { w: 21, side: 1, clumps: 22 }),
    d('fgbranch', -10, 0, { len: 200, dir: 1, th: 30, drop: 0.1, hang: 40 }),
    d('fgbranch', 650, 220, { len: 160, dir: -1, th: 28, drop: 0.2, hang: 40 }),
    d('fgleaf', -10, 0, { w: 60, d: 20 }), d('fgleaf', 590, 0, { w: 60, d: 20 }),
  ],
  fgBase: 14,
  env: {
    palette: 'deva',
    ambient: [0.64, 0.56, 0.76],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 210, color: '#ffe27a', intensity: 0.9 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.12, shaftOpen: 0.3 },
  },
};
