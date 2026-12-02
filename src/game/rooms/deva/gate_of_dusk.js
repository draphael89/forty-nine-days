// Gate of Dusk (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 6, gauntlet 100 x 23): the realm's
// SIGNATURE room. An edge-on marble causeway runs toward a deva-palace gate on a floating island with the low
// sun inside it, and the sun SETS as you cross: the runtime lowers the disc, steps the sky through eight
// gradient stages (gold -> rose -> lilac, first stars) and lerps the key light gold -> lilac
// (def.sunset; runtime.js). Answers refs/locked/S1-gate-of-dusk_game.png with the European arch repainted as an
// upswept East-Asian gate (D10). DOM-free. Owner: DEVA environment (R5).
//
// Play: the causeway (row 18) with two raised plinths you hop (rows 16-17), one-way slabs above, a run of
// sunbeam lines (wrath line, then a burning beam) and falling statue heads (wrath floor line, then the drop).
// Three waves spread along the run.

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d, far } from './grid.js';

const W = 100, H = 23, FLOOR = 18 * 16;
const A = 0, M = 480, Z = 960;            // framings: the start, the middle, the gate

const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);           // the causeway
g.set('#', 0, 15, 5, 17);                  // the stair landing at the start (S1-gate stairs, left)
g.set('#', 6, 16, 7, 17);
g.set('#', 8, 17, 9, 17);
g.set('#', 38, 16, 42, 17);                // plinth 1
g.set('#', 66, 17, 71, 17);                // plinth 2
g.set('=', 24, 12, 30, 12);                // slabs
g.set('=', 50, 12, 57, 12);
g.set('=', 78, 11, 84, 11);

export default {
  format: 1,
  id: 'gate_of_dusk',
  realm: 'deva',
  kind: 'gauntlet',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: 1,
  sunset: { x0: 160, x1: 1460 },
  petals: { near: 26, far: 36, fg: 5, wind: -18 },
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 15 },
    { type: 'door', id: 'west', x: 0, y: 15, h: 3, side: 'left', to: { room: 'bell_tower', door: 'east' } },
    { type: 'door', id: 'east', x: 99, y: 18, h: 3, side: 'right', to: { room: 'sleeping_chamber', door: 'west' } },

    { type: 'enemy', enemy: 'gilded_sentinel', x: 22, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'halo_singer', x: 30, y: 7, wave: 0 },
    { type: 'enemy', enemy: 'garland_swarm', x: 46, y: 14, wave: 1 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 54, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'halo_singer', x: 60, y: 6, wave: 1 },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 76, y: 18, wave: 2, elite: false },
    { type: 'enemy', enemy: 'gilded_sentinel', x: 88, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'halo_singer', x: 82, y: 6, wave: 2 },
    { type: 'enemy', enemy: 'garland_swarm', x: 70, y: 13, wave: 2 },

    // ---- far planes: the runtime draws the sky (dynamic); far1 holds the cloud strata, isles and the gate isle ----
    d('sky', 0, 0, { plane: 'far0', dynamic: true, sunX: 660, sunY: 150, sunR: 42, sink: 92, horizon: 250 }),   // at the gate framing the sun sets INSIDE the gate
    d('strata', 0, 30, { plane: 'far1', h: 110, n: 16 }),
    far('far1', 'isle', A, 120, 150, { w: 110, depth: 50, pav: 1, trees: 2 }),
    far('far1', 'isle', M, 300, 120, { w: 90, depth: 46, pav: 2 }),
    far('far1', 'isle', Z, 520, 196, { w: 170, depth: 70, trees: 3 }),
    far('far1', 'pavilion', Z, 520, 196, { w: 76, tiers: 2 }),
    far('far1', 'cloud', A, 0, 234, { amp: 10, T: 'hl' }),
    far('far2', 'cloud', A, 0, 248, { amp: 14 }),
    far('far2', 'midrow', A, 0, 250, { gapK: 0.3 }),
    far('far2', 'isle', M, 140, 170, { w: 80, depth: 40, pav: 1, pavW: 0.6 }),

    // ---- back plane: lantern posts every 150 px, railing runs, two trees ----
    ...[150, 300, 450, 600, 750, 900, 1050, 1200, 1350].map((x) => d('lamp', x, FLOOR, { h: 54 + ((x / 150) % 2) * 8, ring: 7 })),
    d('vedika', 176, FLOOR, { w: 420, h: 26, span: 30, broken: 0.2 }),
    d('vedika', 760, FLOOR, { w: 360, h: 26, span: 30, broken: 0.3 }),
    d('tree', 620, FLOOR, { h: 150, w: 120, dir: -1, long: 34 }),
    d('tree', 1110, FLOOR, { h: 140, w: 110, dir: -1, long: 30 }),
    d('post', 1440, FLOOR, { h: 100, leaf: true }),
    d('gate', 1470, FLOOR, { w: 110, h: 120, plane: 'back' }),

    // ---- play plane ----
    d('head', 1010, FLOOR, { r: 22, cracked: true, tilt: -0.5 }),
    d('head', 400, FLOOR, { r: 13 }),
    d('planter', 96, 15 * 16, { w: 22, tree: 20 }),

    // ---- runtime: hazards along the run, garlands with the moving lamp ----
    d('rgarland', 456, 190, { to: [604, 194], sag: 20, n: 7, lamp: true }),
    d('rgarland', 1056, 192, { to: [1204, 190], sag: 18, n: 7 }),
    d('beam', 520, 0, { len: 288, period: 200, phase: 0, w: 6 }),
    d('beam', 840, 0, { len: 288, period: 200, phase: 100, w: 6 }),
    d('beam', 1300, 0, { len: 288, period: 180, phase: 40, w: 6 }),
    d('heads', 700, 40, { floor: FLOOR, period: 260, phase: 0, r: 12 }),
    d('heads', 1120, 40, { floor: FLOOR, period: 240, phase: 120, r: 12 }),
    d('pollen', 590, 190, { w: 80, h: 96, period: 220 }),

    // ---- foreground (layer px; layer 640 + 960 * 1.3 = 1888 wide) ----
    d('fgbranch', -10, 0, { len: 240, dir: 1, th: 34, drop: 0.1, hang: 44 }),
    d('fgbranch', 380, 0, { len: 180, dir: 1, th: 24, drop: 0.06, hang: 30 }),
    d('fgbranch', 700, 0, { len: 220, dir: 1, th: 26, drop: 0.06, hang: 34 }),
    d('fgbranch', 1100, 0, { len: 200, dir: 1, th: 24, drop: 0.06, hang: 30 }),
    d('fgbranch', 1240, 0, { len: 180, dir: -1, th: 24, drop: 0.08, hang: 36 }),
    d('fgbranch', 1900, 0, { len: 260, dir: -1, th: 34, drop: 0.1, hang: 44 }),
    ...[[-10, 150, 58], [260, 110, 44], [420, 150, 52], [640, 120, 46], [860, 160, 54], [1080, 120, 46], [1310, 160, 54], [1560, 120, 48], [1760, 160, 60]].map(([x, w, dd]) => d('fgleaf', x, 0, { w, d: dd })),
    d('fgurn', 60, 0, { s: 1.2 }), d('fgurn', 520, 0, { s: 1.0, pot: 'broken' }), d('fgurn', 1390, 0, { s: 1.2 }), d('fgurn', 1820, 0, { s: 1.1 }),
  ],
  env: {
    palette: 'deva',
    ambient: [0.62, 0.54, 0.74],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 196, color: '#ffe27a', intensity: 0.95 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.14, shaftOpen: 0.3 },
  },
};
