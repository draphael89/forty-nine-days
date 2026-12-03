// Mirage Fountain Court (realm I, The Hungry Lanterns): a combat room of dry tiered fountains and the realm's
// Craving mirage pools (WORLD_BIBLE §6.1 archetype 6, §5.2 preta_craving). Room format v1 + the preta hooks.
// 48 x 23 tiles (DESIGN_LOCK mirage_fountain_court). Composed on refs/locked/S1-preta-miragefountain_game.png:
// three dry fountains drawn side-on as stepped silhouettes, the centre one under a cold grate ray, flat shimmer
// pools on the floor line between them, open skull shelving with butter lamps on both sides, a roofed gate with
// red lanterns on the right, chains from the roof, skull pagodas fogged behind. Cool overall, warm at the edges.
// The mirage pools are the runtime's (art/preta/runtime.js 'pool'): from more than 64 px away they read as
// water; up close they are slag that burns 8 per 0.5 s; half of them (seeded by position) are true water that
// heals 5 to a hero standing still in Stillness. DOM-free. Owner: PRETA BOSS + ROOMS builder (R5).

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, lx, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 48, H = 23, FLOOR = 18 * 16, CAM2 = 128;   // the camera travels 128 px (48 tiles = 768 px)
const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);            // the court's flagstones
g.set('~', 0, 12, 4, 12);                    // the west shelving's top board
g.set('=', 18, 11, 21, 11);                  // a plank slung between the fountains' chains (second level)
g.set('=', 29, 11, 32, 11);
g.set('=', 41, 10, 47, 10);                  // the gate's lintel walk

export default {
  format: 1,
  id: 'mirage_fountain_court',
  realm: 'preta',
  kind: 'combat',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    '~': { kind: 'oneway', mat: 'bone' },
  },
  tiles: g.rows(),
  hooks: PRETA_HOOKS,
  stageBand: { lift: -0.04 },   // R9 (change 4): the stage band behind the actors (art/preta/stage.js); lift: tuned so the hero sits near 2.1 : 1
  fgTop: 30,
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'incense_garden', door: 'start' } },
    { type: 'door', id: 'east', x: 47, y: 18, h: 3, side: 'right', to: { room: 'lantern_street', door: 'start' } },

    // ---- waves: needle-necks on the flagstones (they walk the pools), moths over the fountains, brokers up top ----
    { type: 'enemy', enemy: 'needle_neck', x: 16.5, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 33.5, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'lantern_moth', x: 25, y: 7, wave: 0 },
    { type: 'enemy', enemy: 'bone_broker', x: 44, y: 10, wave: 1 },
    { type: 'enemy', enemy: 'needle_neck', x: 9.5, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'lantern_moth', x: 12, y: 6, wave: 1 },
    { type: 'enemy', enemy: 'needle_neck', x: 38.5, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'bone_broker', x: 19.5, y: 11, wave: 2 },
    { type: 'enemy', enemy: 'lantern_moth', x: 36, y: 6, wave: 2 },

    // ---- far planes -------------------------------------------------------------------------------------------
    d('midrow', 0, 286, { plane: 'far2', gapK: 0.3, hMin: 54, hMax: 104 }),
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: lx('far0', 0, 400), w: 110, k: 1.05 }], curtains: [{ x: 40, w: 70, len: 96 }, { x: 330, w: 50, len: 70 }, { x: 560, w: 60, len: 90 }], mist: [234, 256] }),
    far('far1', 'skullstack', 0, 222, 258, { height: 240, w: 70, r: 6 }),
    far('far1', 'skullstack', 0, 438, 246, { height: 200, w: 60, r: 5 }),
    far('far1', 'pagoda', 0, 330, 168, { tiers: 3, w: 74, tierH: 19, roofH: 9 }),
    far('far1', 'tower', 0, 580, 300, { w: 24, height: 186 }),
    far('far1', 'tower', 0, 120, 300, { w: 26, height: 170 }),
    far('far2', 'hall', 0, 96, 176, { w: 120, floor: 300 }),
    far('far2', 'hall', 0, 380, 168, { w: 130, floor: 300 }),
    far('far2', 'tower', 0, 300, 300, { w: 18, height: 150 }),
    far('far2', 'farstring', 0, 120, 200, { to: [lx('far2', CAM2, 520), 210], sag: 16, n: 7, big: true, front: true }),
    far('far2', 'farstring', 0, 260, 244, { to: [470, 250], sag: 10, n: 5 }),

    // ---- the cave: rock masses, hanging chains either side of the shaft -------------------------------------------
    d('rock', -10, 0, { w: 140, h: 86, shape: 'curtain', rag: 9 }),
    d('rock', 620, 0, { w: 160, h: 62, shape: 'curtain', rag: 8 }),
    d('rock', 200, 0, { w: 110, h: 36, shape: 'curtain', rag: 7 }),
    d('hang', 130, 50, { w: 70, n: 3, len: 70 }),
    d('hang', 300, 10, { w: 60, n: 3, len: 104 }),
    d('hang', 480, 10, { w: 70, n: 4, len: 118 }),
    d('hang', 610, 40, { w: 60, n: 3, len: 52 }),

    d('grate', 410, 0, { w: 72 }),
    d('fountain', 180, FLOOR, { w: 104 }),
    d('fountain', 388, FLOOR, { w: 128, h: 100 }),
    d('fountain', 588, FLOOR, { w: 104 }),
    d('shelf', 0, 150, { cols: 3, rows: 5, cw: 28 }),
    d('shelf', 676, 168, { cols: 3, rows: 4, cw: 28 }),
    d('skulls', 2, 146, { w: 84, h: 14, r: 5 }),
    d('gate', 652, FLOOR, { w: 112, h: 156, posts: [652, 758] }),
    d('lantern', 96, 128, { len: 10, size: 'big', radius: 120, intensity: 1.1 }),
    d('lantern', 640, 150, { len: 9, size: 'big', radius: 130, intensity: 1.2, shadow: true }),
    d('lantern', 704, 152, { len: 7, size: 'med', radius: 80, intensity: 0.7 }),
    d('string', 652, 162, { to: [780, 166], sag: 9, n: 3, size: 'small', lights: 1, radius: 70, intensity: 0.6 }),
    d('string', -12, 64, { to: [296, 140], sag: 26, n: 6, sizes: ['med', 'small'], lights: 2, radius: 100, intensity: 0.75 }),
    d('string', 296, 140, { to: [520, 128], sag: 14, n: 3, size: 'small', lights: 1, radius: 70, intensity: 0.5 }),
    d('pole', 296, 136, { base: FLOOR, arm: 4 }),
    d('pole', 520, 124, { base: FLOOR, arm: 4 }),
    // the Craving's mirage pools on the floor line (painted strip + the runtime's flip and burn)
    d('mirage', 140, FLOOR, { w: 60 }),
    d('mirage', 250, FLOOR, { w: 70 }),
    d('mirage', 470, FLOOR, { w: 56 }),
    d('mirage', 640, FLOOR, { w: 40 }),
    d('pool', 140, FLOOR, { w: 60 }), d('pool', 250, FLOOR, { w: 70 }), d('pool', 470, FLOOR, { w: 56 }), d('pool', 640, FLOOR, { w: 40 }),
    d('jars', 130, FLOOR, { n: 2 }),
    d('table', 528, FLOOR, { w: 26, collapsed: true }),
    d('ash', 330, FLOOR, { w: 50, h: 3 }),
    d('wisp', 330, 250, { len: 90, dir: 1, amp: 8, rise: 30 }),
    d('wisp', 520, 238, { len: 80, dir: -1, amp: 7, rise: 34 }),
    d('censer', 386, 6, { len: 96, amp: 1.0 }),
    { type: 'light', kind: 'pool', x: 96 / 16, y: 282 / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: 650 / 16, y: 282 / 16, z: 28, radius: 120, color: '#ffa860', intensity: 0.9 },
    { type: 'light', kind: 'pool', x: 300 / 16, y: 282 / 16, z: 28, radius: 80, color: '#ffa860', intensity: 0.5 },

    ...[[30, 1.2, 0, 'heap'], [120, 1.1, 1, 'jar'], [150, 0.9, 0, 'round'], [300, 0.9, 0, 'bowls'], [520, 1.0, 0, 'broken'], [620, 1.0, 1, 'round'], [760, 1.0, 0, 'post'], [830, 1.2, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[10, 100, 52], [380, 70, 20], [640, 60, 18], [800, 110, 50]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    d('fgrope', 0, 0, { pts: [[330, 342], [460, 348], [600, 340]] }),
  ],
  env: {
    palette: 'preta',
    ambient: [0.26, 0.31, 0.33],
    voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 256, color: '#9fb3ab', intensity: 1.2 },
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
