// Mother's Larder (realm I, The Hungry Lanterns): the boss arena of the Mother of Hunger (WORLD_BIBLE §6.1
// archetype 11, DESIGN_LOCK bosses.mother_of_hunger). Exactly 40 x 23 tiles, camera locked (WORLD_BIBLE §5).
// Composed on refs/locked/S1-mothers-larder_game.png: her vast belly fills the far plane between two skull
// shelves, lit from inside through ember cracks (stretched-skin folds and faint ribs, not a boulder: the INDEX
// deviation); the bronze offering bell hangs on its chain in the middle; red lanterns on catenaries; offering
// bowls and spilled coins on the floor; a cold god-ray from a grate upper left lands as a lit patch where the
// hero enters; smoke-teal haze in the upper corners. DOM-free. Owner: PRETA BOSS builder (R5).
//
// Play: one flat floor (row 19, y 304) and the two shelf tops (one-way, row 13, y 208) as the second level.
// The boss's head, hands, bell, coins, embers and jaws are the runtime's (src/game/bosses/mother_of_hunger).

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { dressPreta } from '../../art/preta/dress.js';
import { larderRuntime, paintBelly, bellySeedOf, ARENA } from '../../bosses/mother_of_hunger/index.js';
import { LAYER } from '../../../engine/render/layers.js';
import { grid, d, far, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 40, H = 23, FLOOR = ARENA.FLOOR;
const g = grid(W, H);
g.set('#', 0, 19, W - 1, H - 1);                 // the larder floor
g.set('~', 0, 13, 6, 13);                        // the left skull shelf's top board
g.set('~', 33, 13, 39, 13);                      // the right one

/** bake: the preta painters, then her belly onto the back plane behind everything already there */
function bakeLarder(room, baked, seed) {
  dressPreta(room, baked, seed);
  const back = baked.layers.find((L) => L.layer === LAYER.BACK)?.buf;
  if (back) paintBelly(back, ARENA.BELLY, bellySeedOf(seed));
  return baked;
}

export const LARDER_HOOKS = Object.freeze({ bake: bakeLarder, runtime: larderRuntime });

export default {
  format: 1,
  id: 'mothers_larder',
  realm: 'preta',
  kind: 'boss',
  boss: 'mother_of_hunger',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '~': { kind: 'oneway', mat: 'bone' },
  },
  tiles: g.rows(),
  hooks: LARDER_HOOKS,
  fgTop: 30,
  roofTeeth: 34,
  markers: [
    { type: 'spawn', id: 'start', x: 5, y: 19 },
    { type: 'door', id: 'west', x: 0, y: 19, h: 3, side: 'left', to: { room: 'lantern_street', door: 'start' } },
    { type: 'door', id: 'east', x: 39, y: 19, h: 3, side: 'right', to: { room: 'lantern_street', door: 'start' } },
    { type: 'camera', mode: 'lock', x: 0, y: 0, w: W, h: H },

    // ---- far planes: haze in the corners, skull stacks fogged at the flanks (the belly hides the middle) ------
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: 22, w: 60, k: 0.9 }, { x: 98, w: 55, k: 0.6 }], curtains: [{ x: 10, w: 40, len: 70 }, { x: 118, w: 30, len: 60 }], mist: [232, 254] }),
    far('far1', 'skullstack', 0, 60, 250, { height: 190, w: 56, r: 5 }),
    far('far1', 'skullstack', 0, 590, 250, { height: 200, w: 60, r: 5 }),
    far('far1', 'tower', 0, 126, 300, { w: 22, height: 170 }),
    far('far1', 'tower', 0, 520, 300, { w: 22, height: 160 }),
    far('far2', 'hall', 0, 20, 170, { w: 100, floor: 300 }),
    far('far2', 'hall', 0, 520, 160, { w: 110, floor: 300 }),

    // ---- the cave: rock masses in the upper corners, hangers, the larder's roof teeth --------------------------
    d('rock', -10, 0, { w: 150, h: 70, shape: 'curtain', rag: 9 }),
    d('rock', 520, 0, { w: 130, h: 64, shape: 'curtain', rag: 9 }),
    d('rock', 160, 0, { w: 90, h: 30, shape: 'curtain', rag: 6 }),
    d('rock', 390, 0, { w: 90, h: 34, shape: 'curtain', rag: 6 }),
    d('hang', 120, 20, { w: 80, n: 3, len: 50 }),
    d('hang', 440, 24, { w: 90, n: 4, len: 44 }),
    d('grate', ARENA.GRATE.x, 0, { w: ARENA.GRATE.w }),

    // ---- the two skull shelves (second level), lamps in their cells -------------------------------------------
    d('shelf', 0, 210, { cols: 4, rows: 3, cw: 28 }),
    d('shelf', 525, 210, { cols: 4, rows: 3, cw: 28 }),
    d('skulls', 4, 206, { w: 104, h: 16, r: 6 }),
    d('skulls', 530, 206, { w: 106, h: 18, r: 6 }),
    d('niche', 8, 100, { cols: 4, rows: 3, cw: 24 }),
    d('niche', 536, 100, { cols: 4, rows: 3, cw: 24 }),
    d('pier', 8, 186, { w: 100, h: 20, base: 2 }),
    d('pier', 532, 186, { w: 100, h: 20, base: 2 }),

    // ---- offerings at her base: bowls, collapsed tables, spilled coins, ash ---------------------------------------
    d('jars', 150, FLOOR, { n: 3 }),
    d('table', 214, FLOOR, { w: 26, collapsed: true }),
    d('jars', 420, FLOOR, { n: 2 }),
    d('table', 456, FLOOR, { w: 30 }),
    d('ash', 120, FLOOR, { w: 70, h: 4 }),
    d('ash', 300, FLOOR, { w: 60, h: 3 }),
    d('ash', 470, FLOOR, { w: 60, h: 4 }),
    d('wisp', 170, 270, { len: 90, dir: 1, amp: 7, rise: 20 }),
    d('wisp', 470, 262, { len: 80, dir: -1, amp: 6, rise: 22 }),

    // ---- lantern strings on catenaries across the top (the four gorgeable offering lanterns are the boss's) ------
    d('string', -14, 34, { to: [150, 70], sag: 18, n: 4, sizes: ['med', 'big'], lights: 1, radius: 110, intensity: 0.8 }),
    d('string', 490, 66, { to: [654, 30], sag: 18, n: 4, sizes: ['big', 'med'], lights: 1, radius: 110, intensity: 0.8 }),
    d('string', 150, 70, { to: [490, 66], sag: 30, n: 7, size: 'small', lights: 2, radius: 80, intensity: 0.55 }),

    // ---- light pools: the cold landing under the grate, the ember glow on the floor at her base ---------------------
    { type: 'light', kind: 'pool', x: 60 / 16, y: 298 / 16, z: 28, radius: 90, color: '#ffa860', intensity: 0.7 },
    { type: 'light', kind: 'pool', x: 580 / 16, y: 298 / 16, z: 28, radius: 90, color: '#ffa860', intensity: 0.7 },
    { type: 'light', kind: 'pool', x: 320 / 16, y: 300 / 16, z: 24, radius: 170, color: '#ea5a10', intensity: 0.55 },

    // ---- foreground frame ---------------------------------------------------------------------------------------
    ...[[26, 1.1, 0, 'heap'], [70, 1.0, 1, 'jar'], [210, 0.9, 0, 'bowls'], [300, 1.0, 0, 'broken'], [520, 1.0, 0, 'bowls'], [640, 1.1, 1, 'round'], [700, 1.2, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[0, 90, 40], [330, 70, 14], [700, 110, 44]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    d('fgrope', 0, 0, { pts: [[260, 346], [410, 352], [560, 344]] }),
  ],
  env: {
    palette: 'preta',
    // lower than the streets: her belly is the key light of this room, the grate the cold accent
    ambient: [0.22, 0.26, 0.28],
    voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 250, color: '#9fb3ab', intensity: 1.15 },
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
void PRETA_HOOKS;
