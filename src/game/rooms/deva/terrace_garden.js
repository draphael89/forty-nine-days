// Terrace Garden (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 1, combat 56 x 23). Room format v1
// plus the room hooks. Answers refs/locked/S1-terrace-garden_game.png: a marble terrace at golden dusk, wilting
// wisteria trees at both ends, sagging garlands between lotus-finial posts, a floating slab, isles with
// pavilions and the giant sleeping face in the far planes, the low sun upper right. DOM-free. Owner: DEVA (R5).
//
// Play: the lower terrace (floor row 18) rises by two steps (rows 17, 16) to the upper terrace at x >= 38;
// a floating one-way slab over the lower terrace (row 11), a second slab over the upper terrace (row 11).
// Waves: gilded sentinels on the floors, halo singers in the air, a garland swarm drifting under the trees.
// Hazard: sleep pollen under the two wilting trees (Drowsiness).

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d, far } from './grid.js';

const W = 56, H = 23, FLOOR = 18 * 16, UP = 16 * 16;
const A = 0, B = 256;                      // the two framings (camera x)

const g = grid(W, H);
g.set('#', 0, 18, 35, H - 1);              // lower terrace
g.set('#', 36, 17, 37, H - 1);             // step
g.set('#', 38, 16, W - 1, H - 1);          // upper terrace
g.set('=', 21, 11, 28, 11);                // floating slab (west)
g.set('=', 40, 11, 45, 11);                // floating slab (east; clear of the east tree's crown, LOCK 6.4)

export default {
  format: 1,
  id: 'terrace_garden',
  realm: 'deva',
  kind: 'combat',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: 1,
  petals: { near: 28, far: 44, fg: 4, wind: -14 },
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'bazaar_of_nectar', door: 'east' } },
    { type: 'door', id: 'east', x: 55, y: 16, h: 3, side: 'right', to: { room: 'sky_pool', door: 'west' } },

    // ---- waves (DESIGN_LOCK enemies: gilded_sentinel 40x56, halo_singer 24x28 flyer, garland_swarm 40x24) ----
    { type: 'enemy', enemy: 'gilded_sentinel', x: 26, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'halo_singer', x: 14, y: 8, wave: 0 },
    { type: 'enemy', enemy: 'garland_swarm', x: 32, y: 14, wave: 0 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 46, y: 16, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 30, y: 6, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 50, y: 7, wave: 1 },
    { type: 'enemy', enemy: 'garland_swarm', x: 10, y: 13, wave: 2 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 18, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'garland_swarm', x: 48, y: 12, wave: 2 },

    // ---- far planes ---------------------------------------------------------------------------------
    d('sky', 0, 0, { plane: 'far0', sunX: 596, sunY: 98, sunR: 40, horizon: 250 }),
    far('far1', 'cloud', A, 0, 236, { amp: 10, T: 'hl' }),
    far('far1', 'face', A, 470, 150, { s: 62, tilt: 0.28 }),
    far('far1', 'isle', A, 150, 112, { w: 128, depth: 64, pav: 2, trees: 2, pavW: 0.4 }),
    far('far1', 'isle', A, 30, 62, { w: 70, depth: 36, pav: 1, pavW: 0.5 }),
    far('far1', 'isle', B, 640, 150, { w: 86, depth: 44, trees: 3 }),
    far('far2', 'cloud', A, 0, 250, { amp: 14 }),
    far('far2', 'midrow', A, 0, 252, { gapK: 0.25 }),
    far('far2', 'isle', A, 330, 160, { w: 96, depth: 40, pav: 1, pavW: 0.55 }),
    far('far2', 'upfall', B, 560, 252, { h: 110, w: 14 }),

    // ---- back plane --------------------------------------------------------------------------------
    d('vedika', 96, FLOOR, { w: 480, h: 30, span: 32, broken: 0.12 }),
    d('vedika', 600, UP, { w: 296, h: 30, span: 32, broken: 0.1 }),
    d('tree', 38, FLOOR, { h: 168, w: 150, dir: 1, long: 40 }),
    d('tree', 846, UP, { h: 150, w: 130, dir: -1, long: 36 }),
    d('post', 122, FLOOR, { h: 112 }),
    d('post', 302, FLOOR, { h: 104 }),
    d('post', 484, FLOOR, { h: 112, leaf: true }),
    d('post', 668, UP, { h: 104 }),
    d('post', 778, UP, { h: 96, leaf: true }),
    d('garland', 128, 182, { to: [306, 190], sag: 16, every: 6 }),
    d('lamp', 226, FLOOR, { h: 64 }),
    d('lamp', 404, FLOOR, { h: 58 }),
    d('lamp', 726, UP, { h: 62 }),

    // ---- play plane ----------------------------------------------------------------------------------
    d('planter', 262, FLOOR, { w: 26, h: 14, tree: 24 }),
    d('head', 610, UP, { r: 20, tilt: -0.55 }),
    d('planter', 818, UP, { w: 22, h: 12, tree: 18 }),

    // ---- runtime: garlands (one carries the moving lamp), pollen under the trees -------------------------
    d('rgarland', 308, 178, { to: [490, 180], sag: 22, n: 9, lamp: true }),
    d('rgarland', 674, 158, { to: [784, 166], sag: 14, n: 6 }),
    d('pollen', 8, 200, { w: 84, h: 86, period: 220 }),
    d('pollen', 800, 160, { w: 84, h: 92, period: 240, phase: 100 }),

    // ---- foreground frame (FG layer px, parallax 1.3) ------------------------------------------------------
    // FG layer px: the layer is 640 + 256 * 1.3 = 973 px wide; framing A shows 0-640, framing B 333-973
    d('fgbranch', -10, 0, { len: 270, dir: 1, th: 34, drop: 0.1, hang: 44 }),
    d('fgvine', 20, 0, { len: 70 }), d('fgvine', 60, 0, { len: 46 }),
    d('fgbranch', 600, 0, { len: 150, dir: -1, th: 16, drop: 0.06, hang: 28 }),
    d('fgbranch', 985, 0, { len: 290, dir: -1, th: 36, drop: 0.1, hang: 48 }),
    d('fgvine', 950, 0, { len: 80 }), d('fgvine', 905, 0, { len: 50 }),
    d('fgleaf', -10, 0, { w: 130, d: 56 }), d('fgurn', 50, 0, { s: 1.2 }),
    d('fgleaf', 530, 0, { w: 150, d: 54 }), d('fgurn', 600, 0, { s: 1.3 }), d('fgurn', 640, 0, { s: 0.9, pot: 'broken' }),
    d('fgleaf', 840, 0, { w: 150, d: 60 }), d('fgurn', 930, 0, { s: 1.2 }),
  ],
  env: {
    palette: 'deva',
    // High key (WORLD_BIBLE §6.3: ambient lilac): a lilac fill strong enough that marble in the sun's shade
    // reads ivory-lilac, not grey; the warm key is the low sun behind the far plane (backlit gold rims).
    ambient: [0.66, 0.58, 0.76],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],      // far planes painted at final values
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 205, color: '#ffe27a', intensity: 0.9 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.12, shaftOpen: 0.3 },
  },
};
