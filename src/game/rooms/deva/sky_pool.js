// Sky Pool (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 5, combat 60 x 23). A reflecting pool of the
// sky under a broken marble causeway: three islands joined by rows of lotus pads, two floating slabs and a silk
// canopy above. The mirror water (renderer post pass) doubles the dusk; petals and pollen ripple it. Answers the
// pool strip of refs/locked/S1-throne_game.png (y 300-360) and the terrace of S1-terrace-garden. DOM-free.
// Owner: DEVA environment (R5).
//
// Play: the walk is row 17 (y 272). Islands are 2-tile slabs over open water; falling in is a pit (the play
// scene's fall rule). Lotus-pad one-ways bridge the gaps; slabs at row 11 and the canopy at row 7 are the
// upper route the halo singers hold.

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d, far } from './grid.js';

const W = 60, H = 23, WALK = 17 * 16, POOL = 19 * 16 + 4;
const A = 0, B = 320;

const g = grid(W, H);
g.set('#', 0, 17, 11, H - 1);              // west terrace
g.set('#', 17, 17, 25, 18);                // island 1
g.set('#', 31, 17, 39, 18);                // island 2
g.set('#', 45, 17, 49, 18);                // island 3
g.set('#', 53, 17, W - 1, H - 1);          // east terrace
g.set('%', 12, 17, 16, 17);                // lotus pads over the gaps
g.set('%', 26, 17, 30, 17);
g.set('%', 40, 17, 44, 17);
g.set('%', 50, 17, 52, 17);
g.set('=', 19, 12, 24, 12);                // floating slabs
g.set('=', 33, 12, 38, 12);
g.set('_', 26, 8, 31, 8);                  // silk canopy

export default {
  format: 1,
  id: 'sky_pool',
  realm: 'deva',
  kind: 'combat',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
    '%': { kind: 'oneway', mat: 'foliage' },
    '_': { kind: 'oneway', mat: 'cloth' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: -1,
  petals: { near: 30, far: 40, fg: 4, wind: 10 },
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 17 },
    { type: 'door', id: 'west', x: 0, y: 17, h: 3, side: 'left', to: { room: 'terrace_garden', door: 'east' } },
    { type: 'door', id: 'east', x: 59, y: 17, h: 3, side: 'right', to: { room: 'bell_tower', door: 'west' } },

    { type: 'enemy', enemy: 'gilded_sentinel', x: 21, y: 17, wave: 0 },
    { type: 'enemy', enemy: 'halo_singer', x: 28, y: 6, wave: 0 },
    { type: 'enemy', enemy: 'garland_swarm', x: 14, y: 14, wave: 0 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 35, y: 17, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 22, y: 7, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 42, y: 6, wave: 1 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 56, y: 17, wave: 2 },
    { type: 'enemy', enemy: 'garland_swarm', x: 43, y: 13, wave: 2 },
    { type: 'enemy', enemy: 'halo_singer', x: 36, y: 6, wave: 2 },

    // ---- far planes: the sun low over the far side, isles and pavilions mirrored in the pool ----
    d('sky', 0, 0, { plane: 'far0', sunX: 300, sunY: 168, sunR: 46, horizon: 236 }),
    far('far1', 'isle', A, 90, 96, { w: 110, depth: 56, pav: 1, trees: 2 }),
    far('far1', 'isle', A, 420, 70, { w: 70, depth: 40, trees: 2 }),
    far('far1', 'isle', B, 560, 120, { w: 130, depth: 70, pav: 2, pavW: 0.45 }),
    far('far1', 'pavilion', A, 250, 230, { w: 70, tiers: 3 }),
    far('far1', 'cloud', A, 0, 232, { amp: 9, T: 'hl' }),
    far('far2', 'cloud', A, 0, 246, { amp: 12 }),
    far('far2', 'midrow', A, 0, 248, { gapK: 0.35 }),
    far('far2', 'upfall', A, 520, 248, { h: 130, w: 16 }),

    // ---- back plane: posts and railing runs on the islands, trees on the terraces ----
    d('tree', 70, WALK, { h: 140, w: 120, dir: 1, long: 30 }),
    d('tree', 900, WALK, { h: 150, w: 130, dir: -1, long: 36 }),
    d('vedika', 272, WALK, { w: 144, h: 26, span: 30, broken: 0.2 }),
    d('vedika', 496, WALK, { w: 144, h: 26, span: 30, broken: 0.25 }),
    d('post', 270, WALK, { h: 96 }), d('post', 404, WALK, { h: 96, leaf: true }),
    d('post', 494, WALK, { h: 88 }), d('post', 628, WALK, { h: 92 }),
    d('lamp', 344, WALK, { h: 60 }), d('lamp', 570, WALK, { h: 58 }), d('lamp', 752, WALK, { h: 56 }),
    d('gate', 860, WALK, { w: 84, h: 92, plane: 'back' }),
    d('planter', 150, WALK, { w: 24, tree: 22 }),

    // ---- play plane: the pool fills every gap and lies under the islands ----
    d('pool', 0, POOL, { w: 960, to: 368, pads: 0, intensity: 0.45 }),
    d('canopy', 416, 128, { w: 96, base: 136, sag: 5 }),
    d('head', 750, WALK, { r: 16, cracked: true }),

    // ---- runtime ----
    d('rgarland', 276, 176, { to: [408, 178], sag: 18, n: 7, lamp: true }),
    d('rgarland', 500, 184, { to: [632, 184], sag: 16, n: 7 }),
    d('pollen', 120, 186, { w: 70, h: 86, period: 230 }),

    // ---- foreground (layer px; layer 640 + 320 * 1.3 = 1056 wide) ----
    d('fgbranch', -10, 0, { len: 300, dir: 1, th: 40, drop: 0.1, hang: 46 }),
    d('fgbranch', 1066, 0, { len: 320, dir: -1, th: 42, drop: 0.1, hang: 50 }),
    d('fgbranch', 540, 0, { len: 180, dir: 1, th: 26, drop: 0.05, hang: 30 }),
    // the bottom frame stays low so the mirror reads; the budget is spent on the boughs above
    d('fgleaf', -10, 0, { w: 120, d: 34 }), d('fgurn', 40, 0, { s: 0.9 }),
    d('fgleaf', 470, 0, { w: 90, d: 26 }),
    d('fgbranch', 330, 0, { len: 150, dir: -1, th: 28, drop: 0.05, hang: 34 }), d('fgbranch', 760, 0, { len: 170, dir: 1, th: 28, drop: 0.05, hang: 34 }),
    d('fgleaf', 940, 0, { w: 120, d: 34 }), d('fgurn', 1000, 0, { s: 1.2, pot: 'broken' }),
  ],
  env: {
    palette: 'deva',
    ambient: [0.64, 0.56, 0.76],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 200, color: '#ffe27a', intensity: 0.85 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.12, shaftOpen: 0.3, waterDark: 0.12, waterReflect: 0.8, waterFar: 0.75, waterFarScale: 2, waterWobble: 0.12, waterRefMax: 0.9 },
    water: { tint: '#b49ad4', ring: '#dcbcc4' },
  },
};
