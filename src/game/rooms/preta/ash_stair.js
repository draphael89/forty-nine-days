// Ash Stair (realm I, The Hungry Lanterns): a short traversal room, a stepped descent over ash with
// Bone Brokers on the shelves above (WORLD_BIBLE §6.1 archetype 4, in its short form). Room format v1
// plus the R4 room hooks. 48 x 30 tiles (768 x 480 px): the camera travels down as you descend.
// West door on the top landing, east door at the foot. No slopes (D9): the stair is six stone treads
// three tiles apart on piers (a viaduct: the far haze shows through the arches), each with an ash lip; a bone-shard ash pit on the fourth; bone shelves overhead.
// DOM-free. Owner: PRETA environment (R4).
//
// Size note: DESIGN_LOCK lists ash_stair as 80 x 30; the R4 brief asks for a SHORT traversal room.

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 48, H = 30;
const STEPS = [[0, 8, 8], [9, 15, 11], [16, 22, 14], [23, 30, 17], [31, 38, 20], [39, 47, 23]];   // [col0, col1, top row]
const g = grid(W, H);
// The stair is a viaduct: three-tile slabs on two-tile piers, so the haze shows through the arches under it
// (a solid stair filled half the frame with black). The top landing and the foot stay solid ground.
STEPS.forEach(([c0, c1, r], i) => {
  const ground = i === 0 || i === STEPS.length - 1;
  g.set('#', c0, r, c1, ground ? H - 1 : r + 2);
  if (!ground) { const pc = c0 + ((c1 - c0) >> 1); g.set('#', pc, r + 3, pc + 1, H - 1); }
});
g.set('#', 0, H - 2, W - 1, H - 1);          // the cave floor far below the viaduct (ash)
g.set('^', 26, 16, 27, 16);                  // ash pit with bone shards on the fourth tread
g.set('~', 17, 8, 21, 8);                    // broker shelf (reach it from the third tread)
g.set('~', 27, 10, 32, 10);
g.set('~', 37, 14, 42, 14);
g.set('=', 10, 5, 13, 5);                    // a plank over the first drop

const top = (i) => STEPS[i][2] * 16, mid = (i) => ((STEPS[i][0] + STEPS[i][1] + 1) / 2) * 16;

export default {
  format: 1,
  id: 'ash_stair',
  realm: 'preta',
  kind: 'traversal',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    '~': { kind: 'oneway', mat: 'bone' },
    '^': { kind: 'hazard', mat: 'spikes' },
  },
  tiles: g.rows(),
  hooks: PRETA_HOOKS,
  // R9 (change 4): the stage band behind the actors (art/preta/stage.js). streetLine false: the strings follow the stair
  // 40-60 px over every tread, so the moth-station rule (art/preta/runtime.js) put out every lantern in the room
  stageBand: { streetLine: false },
  fgTop: 34,
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 8 },
    { type: 'door', id: 'west', x: 0, y: 8, h: 3, side: 'left', to: { room: 'lantern_street', door: 'east' } },
    { type: 'door', id: 'east', x: 47, y: 23, h: 3, side: 'right', to: { room: 'incense_garden', door: 'west' } },

    { type: 'enemy', enemy: 'bone_broker', x: 19.5, y: 8, wave: 0 },
    { type: 'enemy', enemy: 'bone_broker', x: 30, y: 10, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 19.5, y: 14, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 35, y: 20, wave: 0 },
    { type: 'enemy', enemy: 'lantern_moth', x: 26, y: 6, wave: 0 },

    d('midrow', 0, 392, { plane: 'far2', gapK: 0.45, hMin: 60, hMax: 112 }),
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: 540, w: 120, k: 1.0 }], curtains: [{ x: 40, w: 90, len: 110 }, { x: 300, w: 50, len: 70 }], mist: [270, 300] }),
    far('far1', 'skullstack', 0, 430, 330, { height: 330, w: 78, r: 6 }),
    far('far1', 'skullstack', 0, 566, 320, { height: 210, w: 60, r: 5 }),
    far('far1', 'pagoda', 0, 330, 220, { tiers: 4, w: 80, tierH: 19, roofH: 9 }),
    far('far1', 'tower', 0, 250, 340, { w: 28, height: 230 }),
    far('far2', 'hall', 0, 300, 250, { w: 150, floor: 380 }),
    far('far2', 'hall', 0, 470, 226, { w: 130, floor: 380 }),
    far('far2', 'tower', 0, 612, 380, { w: 20, height: 200 }),
    far('far2', 'farstring', 0, 300, 236, { to: [470, 256], sag: 14, n: 5 }),

    d('rock', -10, 0, { w: 180, h: 60, shape: 'curtain', rag: 9 }),
    d('rock', 664, 0, { w: 120, h: 90, shape: 'curtain', rag: 10 }),
    d('hang', 190, 6, { w: 150, n: 5, len: 60 }),
    d('niche', 14, 38, { cols: 5, rows: 3 }),
    d('niche', 640, 250, { cols: 5, rows: 4 }),
    d('niche', 170, 330, { cols: 3, rows: 4 }),
    d('pier', 170, 445, { w: 74, h: 3 }),
    d('stall', 300, 448, { w: 84, hi: 84, lo: 62, dir: -1, counter: 26, goods: 'mixed' }),
    d('lantern', 340, 384, { len: 8, size: 'med', radius: 110, intensity: 1.0 }),
    d('jars', 420, 448, { n: 3 }),
    d('grate', 588, 0, { w: 72 }),
    d('stall', 262, top(2), { w: 76, hi: 72, lo: 72, dir: 1, counter: 24, goods: 'skulls', over: 3, drop: 9 }),
    d('jars', 152, top(1), { n: 2 }),
    d('table', 520, top(4), { w: 24 }),
    d('pole', 150, 84, { base: top(1), arm: 4 }),
    d('pole', 366, 150, { base: top(2), arm: 4 }),
    d('pole', 512, 214, { base: top(4), arm: 4 }),
    d('string', -10, 44, { to: [150, 88], sag: 16, n: 4, sizes: ['big', 'med'], lights: 2 }),
    d('string', 150, 88, { to: [366, 154], sag: 22, n: 5, size: 'med', lights: 2 }),
    d('string', 366, 154, { to: [512, 218], sag: 18, n: 4, sizes: ['med', 'small'], lights: 1 }),
    d('string', 512, 218, { to: [780, 244], sag: 22, n: 5, sizes: ['med', 'big'], lights: 2 }),
    d('censer', 474, 166, { len: 70 }),
    d('lantern', 300, 166, { len: 8, size: 'med', radius: 100, intensity: 1.0 }),
    ...STEPS.map(([c0, c1, r], i) => d('ash', c0 * 16 + 10 + (i % 2) * 24, r * 16, { w: 54, h: 4 + (i % 2) })),
    d('wisp', 420, top(3) - 30, { len: 90, dir: 1, amp: 8, rise: 26 }),
    d('wisp', 560, top(4) - 26, { len: 100, dir: 1, amp: 9, rise: 30 }),
    { type: 'light', kind: 'pool', x: mid(0) / 16, y: (top(0) - 6) / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: mid(2) / 16, y: (top(2) - 6) / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.8 },
    { type: 'light', kind: 'pool', x: mid(5) / 16, y: (top(5) - 6) / 16, z: 28, radius: 120, color: '#ffa860', intensity: 0.8 },
    // R4-fix (style-preta, ash stair): one lantern pool per landing, reaching the tread front (the hero was ink on ink on the lower landings)
    { type: 'light', kind: 'pool', x: mid(1) / 16, y: (top(1) - 6) / 16, z: 28, radius: 96, color: '#ffa860', intensity: 0.7 },
    { type: 'light', kind: 'pool', x: mid(3) / 16, y: (top(3) - 6) / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.7 },
    { type: 'light', kind: 'pool', x: mid(4) / 16, y: (top(4) - 6) / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.75 },

    ...[[44, 1.4, 0, 'heap'], [120, 1.2, 0, 'jar'], [150, 1.0, 1, 'round'], [246, 1.3, 0, 'post'], [300, 1.2, 0, 'heap'], [392, 1.0, 0, 'broken'], [450, 1.25, 1, 'jar'], [476, 0.9, 0, 'bowls'], [560, 1.5, 0, 'heap'], [650, 1.0, 1, 'round'], [700, 1.3, 0, 'post'], [742, 1.2, 0, 'jar'], [820, 1.7, 0, 'heap'], [880, 1.0, 0, 'broken'], [372, 1.6, 0, 'heap'], [196, 1.5, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[20, 110, 44], [250, 70, 22], [470, 90, 30], [700, 70, 20], [860, 110, 44]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    d('fgrope', 0, 0, { pts: [[330, 486], [470, 494], [640, 484]] }),
  ],
  env: {
    palette: 'preta',
    ambient: [0.26, 0.31, 0.33],
    voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    sun: { angle: 250, color: '#9fb3ab', intensity: 1.25 },
    // R4-fix: the far planes are painted at final palette values, so the far saturation squash is off (it pushed
    // teal 0 onto the blue-violet #22242c); shaft dust at half strength so a mote never snaps to #ffffff (LOCK 3.5)
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
