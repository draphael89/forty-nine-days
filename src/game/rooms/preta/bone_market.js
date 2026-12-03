// Bone Market (realm I, The Hungry Lanterns): a vertical room, a market stacked up an ossuary shaft (WORLD_BIBLE
// §6.1 archetype 2 "Ossuary Stack: a climb up skull shelves and smoke vents", widened to the 40-tile minimum of
// room format v1). 40 x 46 tiles: you enter at the bottom (west) and leave at the top (east), climbing landings
// that each hold a stall or a niche wall, with two smoke vents that lift you 6 tiles (the runtime's 'vent').
// Value design: the shaft's walls are dark masses of niches and skull stacks; the open middle shows the far haze
// and a tall skull pagoda; a cold ray falls the whole height from the street grate at the top and lands on the
// lowest landing; lantern strings cross the shaft diagonally from landing to landing. DOM-free.
// Owner: PRETA BOSS + ROOMS builder (R5).

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 40, H = 46;
const g = grid(W, H);
g.set('#', 0, 42, W - 1, H - 1);             // the shaft floor
g.set('=', 12, 38, 19, 38);                  // P1 a plank landing
g.set('#', 25, 35, W - 1, 35);               // P2 the east landing (a stone shelf on the wall)
g.set('#', 33, 36, W - 1, 41);               //    and the masonry under it
g.set('~', 13, 31, 21, 31);                  // P3 a bone shelf
g.set('#', 0, 27, 10, 27);                   // P4 the west landing
g.set('#', 0, 28, 3, 34);                    //    its wall (open below: the west door is on the floor)
g.set('=', 14, 23, 22, 23);                  // P5 a plank landing
g.set('#', 25, 19, W - 1, 19);               // P6 the top east landing: the exit
g.set('#', 34, 20, W - 1, 30);               //    its wall
g.set('~', 6, 14, 15, 14);                   // P7 a high shelf (Joss and a lamp niche)

const FLOORS = { p0: 42 * 16, p1: 38 * 16, p2: 35 * 16, p3: 31 * 16, p4: 27 * 16, p5: 23 * 16, p6: 19 * 16, p7: 14 * 16 };

export default {
  format: 1,
  id: 'bone_market',
  realm: 'preta',
  kind: 'vertical',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    '~': { kind: 'oneway', mat: 'bone' },
  },
  tiles: g.rows(),
  hooks: PRETA_HOOKS,
  stageBand: true,     // R9 (change 4): the stage band behind the actors (art/preta/stage.js)
  fgTop: 30,
  markers: [
    { type: 'spawn', id: 'start', x: 6.5, y: 42 },
    { type: 'door', id: 'west', x: 0, y: 42, h: 3, side: 'left', to: { room: 'lantern_street', door: 'start' } },
    { type: 'door', id: 'east', x: 39, y: 19, h: 3, side: 'right', to: { room: 'ash_stair', door: 'start' } },

    { type: 'enemy', enemy: 'lantern_moth', x: 20, y: 34, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 30.5, y: 35, wave: 0 },
    { type: 'enemy', enemy: 'lantern_moth', x: 14, y: 26, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 6.5, y: 27, wave: 1 },
    { type: 'enemy', enemy: 'bone_broker', x: 31, y: 19, wave: 1 },
    { type: 'enemy', enemy: 'lantern_moth', x: 24, y: 16, wave: 1 },

    // ---- far planes (vertical travel: the planes are tall, parallax y 0.1 / 0.25 / 0.5) -----------------------------
    d('midrow', 0, 520, { plane: 'far2', gapK: 0.4, hMin: 60, hMax: 120 }),
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: 330, w: 120, k: 1.1 }], curtains: [{ x: 60, w: 80, len: 120 }, { x: 560, w: 70, len: 100 }], mist: [300, 420] }),
    far('far1', 'skullstack', 0, 330, 520, { height: 420, w: 90, r: 7 }),
    far('far1', 'pagoda', 0, 230, 300, { tiers: 4, w: 78, tierH: 20, roofH: 9 }),
    far('far1', 'pagoda', 0, 460, 360, { tiers: 3, w: 70, tierH: 19, roofH: 9 }),
    far('far1', 'tower', 0, 140, 520, { w: 26, height: 300 }),
    far('far1', 'tower', 0, 540, 520, { w: 24, height: 280 }),
    far('far2', 'hall', 0, 140, 330, { w: 140, floor: 520 }),
    far('far2', 'hall', 0, 380, 300, { w: 150, floor: 520 }),
    far('far2', 'tower', 0, 330, 520, { w: 20, height: 260 }),
    far('far2', 'farstring', 0, 120, 260, { to: [520, 300], sag: 22, n: 8, big: true, front: true }),
    far('far2', 'farstring', 0, 160, 420, { to: [480, 430], sag: 14, n: 6 }),

    // ---- the shaft's walls: niche walls, skull piles, rock, hangers ------------------------------------------------
    d('rock', -10, 0, { w: 200, h: 70, shape: 'curtain', rag: 10 }),
    d('rock', 470, 0, { w: 190, h: 60, shape: 'curtain', rag: 10 }),
    d('rock', -6, 470, { w: 48, h: 200, shape: 'pillar', rag: 8 }),
    d('niche', 0, 300, { cols: 2, rows: 5 }),
    d('niche', 0, 72, { cols: 3, rows: 5 }),
    d('niche', 548, 336, { cols: 4, rows: 6 }),
    d('niche', 560, 40, { cols: 3, rows: 6 }),
    d('pier', 0, 440, { w: 60, h: 8, base: 2 }),
    d('skulls', 548, 520, { w: 90, h: 30, r: 7 }),
    d('skulls', 0, 200, { w: 70, h: 22, r: 6 }),
    d('hang', 200, 30, { w: 120, n: 5, len: 80 }),
    d('hang', 300, 380, { w: 60, n: 3, len: 40 }),
    d('grate', 236, 0, { w: 72 }),

    // ---- the landings' stalls and goods ---------------------------------------------------------------------------
    d('stall', 420, FLOORS.p2, { w: 112, hi: 110, lo: 84, dir: -1, counter: 26, goods: 'bowls', posts: [12, 100] }),
    d('stall', 8, FLOORS.p4, { w: 150, hi: 104, lo: 80, dir: 1, counter: 26, goods: 'skulls', posts: [60, 140] }),
    d('stall', 430, FLOORS.p6, { w: 100, hi: 104, lo: 88, dir: -1, counter: 26, goods: 'mixed' }),
    d('jars', 200, FLOORS.p0, { n: 3 }),
    d('jars', 300, FLOORS.p5, { n: 2 }),
    d('table', 120, FLOORS.p0, { w: 28, collapsed: true }),
    d('table', 590, FLOORS.p6, { w: 24 }),
    d('lantern', 470, FLOORS.p2 - 92, { len: 8, size: 'big', radius: 120, intensity: 1.1, shadow: true, keepLit: true }),   // R9: the room's one shadow lantern stays lit (stage.js)
    d('lantern', 60, FLOORS.p4 - 86, { len: 8, size: 'big', radius: 120, intensity: 1.05 }),
    d('lantern', 480, FLOORS.p6 - 86, { len: 8, size: 'med', radius: 100, intensity: 0.9 }),
    d('censer', 150, 240, { len: 60 }),
    // lantern strings cross the shaft from landing to landing
    d('string', -10, 380, { to: [400, 470], sag: 30, n: 7, sizes: ['med', 'big', 'small'], lights: 2 }),
    d('string', 400, 300, { to: [650, 250], sag: 20, n: 4, size: 'med', lights: 1 }),
    d('string', 0, 180, { to: [360, 230], sag: 26, n: 6, sizes: ['big', 'med'], lights: 2 }),
    d('string', 200, 620, { to: [420, 600], sag: 16, n: 4, size: 'small', lights: 1, radius: 80, intensity: 0.6 }),
    // smoke vents: they lift you 6 tiles (WORLD_BIBLE §6.1 terrain)
    d('vent', 336, FLOORS.p0, { w: 28, lift: 6 }),
    d('vent', 104, FLOORS.p4, { w: 24, lift: 6 }),   // on the west landing (open above: P7 is a one-way)
    d('ash', 140, FLOORS.p0, { w: 80, h: 4 }),
    d('ash', 440, FLOORS.p2, { w: 50, h: 3 }),
    d('wisp', 300, 600, { len: 100, dir: 1, amp: 9, rise: 30 }),
    d('wisp', 200, 330, { len: 90, dir: -1, amp: 8, rise: 26 }),
    { type: 'light', kind: 'pool', x: 470 / 16, y: (FLOORS.p2 - 6) / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: 80 / 16, y: (FLOORS.p4 - 6) / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: 470 / 16, y: (FLOORS.p6 - 6) / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.75 },
    { type: 'light', kind: 'pool', x: 200 / 16, y: (FLOORS.p0 - 6) / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.7 },

    ...[[20, 1.2, 0, 'heap'], [110, 1.0, 1, 'jar'], [250, 0.9, 0, 'bowls'], [400, 1.0, 0, 'broken'], [560, 1.1, 1, 'round'], [700, 1.2, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[0, 90, 44], [700, 100, 44]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    // the shaft's near edges: rock columns at both layer edges for the whole climb (a vertical room frames its height)
    d('fgside', 0, 0, { w: 34, h: 900, side: 'left' }),
    d('fgside', 639, 0, { w: 32, h: 900, side: 'right' }),
    d('fgrope', 0, 0, { pts: [[280, 836], [420, 842], [560, 834]] }),
  ],
  env: {
    palette: 'preta',
    ambient: [0.26, 0.31, 0.33],
    voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 262, color: '#9fb3ab', intensity: 1.2 },
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
