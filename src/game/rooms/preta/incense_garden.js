// Incense Garden (realm I, The Hungry Lanterns): the rest room with the healing censer
// (WORLD_BIBLE §6.1 archetype 10). Room format v1 plus the R4 room hooks. 40 x 23 tiles: one screen,
// composed on refs/locked/S1-preta-miragefountain_game.png: three dry tiered fountains drawn side-on,
// the cold grate shaft landing on the centre one (where the censer hangs), open skull shelving with
// butter lamps on both sides, a roofed gate with red lanterns on the right, chains from the roof, a
// mirage strip on the floor line, skull stacks and a pagoda fogged behind. Cool overall, warm at the edges.
// DOM-free. Owner: PRETA environment (R4).
//
// Size note: DESIGN_LOCK lists incense_garden as 32 x 23, but room format v1 rejects rooms under 40
// tiles wide (ROOM_RULES.minW). 40 x 23 here; logged in docs/CHANGELOG.md for the lead.

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 40, H = 23, FLOOR = 18 * 16;
const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);            // soot-stone court floor (ash lip)
g.set('~', 1, 12, 3, 12);                    // bone shelf by the west shelving
g.set('=', 33, 10, 39, 10);                  // the gate's lintel walk (the beam under the roof, y 160)

export default {
  format: 1,
  id: 'incense_garden',
  realm: 'preta',
  kind: 'rest',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    '~': { kind: 'oneway', mat: 'bone' },
  },
  tiles: g.rows(),
  hooks: PRETA_HOOKS,
  fgTop: 30,
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'ash_stair', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'lantern_street', door: 'west' } },
    // the healing censer (the game layer turns this trigger into the rest interaction)
    { type: 'trigger', id: 'rest:censer', x: 18.5, y: 14, w: 3, h: 4 },

    // R5 (style-preta M2 for the garden: no mid plane, filled 60%): the soot stall row in front of the mist, and far strings
    d('midrow', 0, 286, { plane: 'far2', gapK: 0.34, hMin: 50, hMax: 96 }),
    far('far2', 'farstring', 0, 330, 220, { to: [560, 206], sag: 14, n: 6, big: true, front: true }),
    far('far1', 'skullstack', 0, 100, 250, { height: 170, w: 50, r: 5 }),
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: 340, w: 110, k: 1.05 }], curtains: [{ x: 70, w: 80, len: 100 }, { x: 590, w: 70, len: 90 }], mist: [236, 258] }),
    far('far1', 'skullstack', 0, 236, 250, { height: 250, w: 74, r: 6 }),
    far('far1', 'skullstack', 0, 420, 230, { height: 150, w: 54, r: 5 }),
    far('far1', 'pagoda', 0, 322, 150, { tiers: 3, w: 72, tierH: 18, roofH: 9 }),
    far('far1', 'tower', 0, 520, 300, { w: 26, height: 190 }),
    far('far2', 'hall', 0, 372, 170, { w: 130, floor: 300 }),
    far('far2', 'hall', 0, 120, 190, { w: 110, floor: 300 }),
    far('far2', 'tower', 0, 286, 300, { w: 16, height: 140 }),
    far('far2', 'farstring', 0, 150, 196, { to: [300, 214], sag: 12, n: 4 }),

    d('rock', -10, 0, { w: 130, h: 84, shape: 'curtain', rag: 9 }),
    d('rock', 500, 0, { w: 150, h: 60, shape: 'curtain', rag: 8 }),
    d('rock', 190, 0, { w: 110, h: 34, shape: 'curtain', rag: 7 }),
    d('hang', 44, 60, { w: 70, n: 3, len: 60 }),
    d('hang', 500, 44, { w: 60, n: 3, len: 40 }),
    d('hang', 210, 22, { w: 60, n: 3, len: 30 }),
    // R4-fix (style-preta, garden): chains from the roof either side of the shaft (S1-preta-miragefountain)
    d('hang', 250, 10, { w: 50, n: 3, len: 96 }),
    d('hang', 420, 10, { w: 70, n: 4, len: 110 }),
    d('hang', 110, 70, { w: 40, n: 2, len: 80 }),

    d('grate', 344, 0, { w: 72 }),
    d('fountain', 140, FLOOR, { w: 104 }),
    d('fountain', 320, FLOOR, { w: 124, h: 96 }),
    d('fountain', 492, FLOOR, { w: 100 }),
    d('censer', 322, 4, { len: 186, big: true, amp: 1.2 }),
    d('shelf', 2, 152, { cols: 2, rows: 5 }),
    d('shelf', 574, 178, { cols: 2, rows: 4 }),
    d('gate', 528, FLOOR, { w: 108, h: 158, posts: [528, 632] }),
    d('lantern', 92, 132, { len: 10, size: 'big', radius: 120, intensity: 1.1 }),
    d('lantern', 512, 152, { len: 9, size: 'big', radius: 130, intensity: 1.2, shadow: true }),
    d('string', 540, 164, { to: [652, 170], sag: 9, n: 3, size: 'small', lights: 1, radius: 70, intensity: 0.6 }),
    d('string', -10, 96, { to: [150, 120], sag: 12, n: 3, sizes: ['med', 'small'], lights: 1, radius: 90, intensity: 0.7 }),
    d('pole', 150, 116, { base: FLOOR, arm: 4 }),
    d('mirage', 196, FLOOR, { w: 70 }),
    d('mirage', 382, FLOOR, { w: 60 }),
    d('jars', 78, FLOOR, { n: 2 }),
    d('ash', 236, FLOOR, { w: 50, h: 3 }),
    d('wisp', 250, 250, { len: 90, dir: 1, amp: 8, rise: 30 }),
    d('wisp', 400, 236, { len: 80, dir: -1, amp: 7, rise: 34 }),
    { type: 'light', kind: 'pool', x: 92 / 16, y: 282 / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: 520 / 16, y: 282 / 16, z: 28, radius: 120, color: '#ffa860', intensity: 0.87 },

    ...[[40, 1.2, 0, 'heap'], [118, 1.2, 1, 'jar'], [146, 0.9, 0, 'round'], [262, 0.9, 0, 'bowls'], [470, 1.0, 0, 'broken'], [560, 1.0, 1, 'round'], [640, 1.0, 0, 'post'], [700, 1.2, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[14, 90, 46], [330, 50, 12], [640, 90, 46]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    d('fgrope', 0, 0, { pts: [[300, 340], [410, 346], [520, 338]] }),
  ],
  env: {
    palette: 'preta',
    ambient: [0.26, 0.31, 0.33],
    voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 258, color: '#9fb3ab', intensity: 1.15 },
    // R4-fix: the far planes are painted at final palette values, so the far saturation squash is off (it pushed
    // teal 0 onto the blue-violet #22242c); shaft dust at half strength so a mote never snaps to #ffffff (LOCK 3.5)
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
