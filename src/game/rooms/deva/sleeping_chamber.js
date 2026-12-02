// Sleeping Chamber (realm III, The Gilded Wilt; WORLD_BIBLE §6.3 archetype 9, rest; listed 32 x 23, built 40 x 23
// for the R5 minimum). An open bedchamber of the gods: a daybed under a rose canopy, drapery swags framing the
// top (S1-throne curtains), lotus windows, and a sky-pool strip under the walkway that mirrors the dusk. The
// rest trigger sits at the bed (`rest:censer`, the play scene's rest interaction; the deva rule "a full heal
// costs one boon" is the SYSTEMS builder's). No waves. DOM-free. Owner: DEVA environment (R5).

import { DEVA_HOOKS, PARALLAX } from '../../art/deva/index.js';
import { grid, d, far } from './grid.js';

const W = 40, H = 23, WALK = 17 * 16;
const g = grid(W, H);
g.set('#', 0, 17, W - 1, 18);              // the walkway, two courses thick, over the pool
g.set('#', 0, 19, 2, H - 1);               // its end piers
g.set('#', 37, 19, W - 1, H - 1);
g.set('#', 19, 19, 21, H - 1);             // a middle pier
g.set('=', 6, 11, 12, 11);                 // window ledges
g.set('=', 27, 11, 33, 11);

export default {
  format: 1,
  id: 'sleeping_chamber',
  realm: 'deva',
  kind: 'rest',
  legend: {
    '#': { kind: 'solid', mat: 'marble' },
    '=': { kind: 'oneway', mat: 'marble' },
  },
  tiles: g.rows(),
  hooks: DEVA_HOOKS,
  sunSide: -1,
  petals: { near: 20, far: 30, fg: 3, wind: 6 },
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 17 },
    { type: 'door', id: 'west', x: 0, y: 17, h: 3, side: 'left', to: { room: 'gate_of_dusk', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 17, h: 3, side: 'right', to: { room: 'bazaar_of_nectar', door: 'west' } },
    { type: 'trigger', id: 'rest:censer', x: 16, y: 13, w: 8, h: 4 },

    d('sky', 0, 0, { plane: 'far0', sunX: 140, sunY: 150, sunR: 50, horizon: 240 }),
    far('far1', 'isle', 0, 470, 100, { w: 120, depth: 64, pav: 2 }),
    far('far1', 'face', 0, 140, 150, { s: 50, tilt: -0.3 }),
    far('far1', 'cloud', 0, 0, 228, { amp: 10, T: 'hl' }),
    far('far2', 'cloud', 0, 0, 244, { amp: 12 }),
    far('far2', 'midrow', 0, 0, 246, { gapK: 0.3 }),

    // ---- back: two wall masses with lotus windows framing the bed alcove, lamps, a railing ----
    d('wall', 64, 64, { w: 136, h: 208, tone: 4, leafK: 0.7 }),
    d('wall', 440, 64, { w: 136, h: 208, tone: 4, leafK: 0.7 }),
    d('window', 104, 100, { w: 56, h: 64, radius: 110 }),
    d('window', 480, 100, { w: 56, h: 64, radius: 110 }),
    d('vedika', 200, WALK, { w: 240, h: 24, span: 30 }),
    d('lamp', 214, WALK, { h: 66 }), d('lamp', 424, WALK, { h: 66 }),
    d('post', 52, WALK, { h: 220, w: 12 }), d('post', 576, WALK, { h: 220, w: 12 }),

    // ---- play: the daybed under its canopy, the pool strip under the walkway ----
    d('bed', 272, WALK, { w: 96 }),
    d('planter', 30, WALK, { w: 20, tree: 18 }), d('planter', 610, WALK, { w: 20, tree: 18 }),
    d('pool', 0, 19 * 16 + 4, { w: 640, to: 368, pads: 4, intensity: 0.5 }),

    d('rgarland', 58, 64, { to: [582, 64], sag: 40, n: 16, lamp: true }),
    d('pollen', 260, 200, { w: 120, h: 70, period: 260 }),

    // ---- foreground: heavy drapery swags (S1-throne), tassels; low leaves ----
    d('fgswag', -10, 0, { w: 240, d: 34, side: -1 }),
    d('fgswag', 410, 0, { w: 240, d: 34, side: 1 }),
    d('fgswag', 220, 0, { w: 200, d: 14 }),
    d('fgleaf', -10, 0, { w: 90, d: 40 }), d('fgleaf', 560, 0, { w: 90, d: 44 }),
  ],
  fgBase: 6, fgBaseMin: 99,
  env: {
    palette: 'deva',
    ambient: [0.62, 0.55, 0.76],
    voidColor: '#b49ad4',
    fogColor: '#b49ad4',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#140e0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 335, color: '#ffe27a', intensity: 0.8 },
    bloomK: 0.5,
    look: { sat: [1, 1, 1], dustK: 0.1, shaftK: 0.1, shaftOpen: 0.3, waterDark: 0.12, waterReflect: 0.8, waterFar: 0.7, waterFarScale: 2, waterWobble: 0.12, waterRefMax: 0.9 },
    water: { tint: '#b49ad4', ring: '#dcbcc4' },
  },
};
