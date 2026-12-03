// Lantern Street (realm I, The Hungry Lanterns): a long combat arena under three lantern strings
// (WORLD_BIBLE §6.1 archetype 1). Room format v1 (docs/ARCHITECTURE.md §6) plus the R4 room hooks.
// 80 x 23 tiles: two screens. The west screen answers the master (main-ref/PIXELGAME_640.png, camera
// x 0); the east screen answers refs/locked/S1-preta-lanternstreet_game.png (camera x 640).
// DOM-free. Owner: PRETA environment (R4).
//
// West screen (x 0-640): the big stall with its swinging shadow lantern (the dominant warm source),
//   skull-niche wall A under a bone shelf, a low booth you can stand on, the open far view (skull
//   stack, pagoda, market roofs in incense haze), street grate A with its cold shaft landing on the
//   boardwalk, the right stall, and the niche tower that the two screens share.
// East screen (x 640-1280): the niche tower, the raised skull walkway (one-way, broken where grate
//   B's shaft falls through), booth and two awning stalls with the censer, the tall niche wall.
// Play: flat boardwalk (floor row 18), one-ways at rows 12/13 (booth roofs), 9 (shelf, walkway) and
//   8 (tower top). Waves: needle-necks on the boards, moths in the air, brokers up on the walkway.
//
// Size note: DESIGN_LOCK lists lantern_street as 64 x 23; the R4 brief asks for about 80 x 23 so each
// mood framing gets its own screen. Logged in docs/CHANGELOG.md for the lead.

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, lx, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 80, H = 23, FLOOR = 18 * 16;      // boardwalk top, world y 288
const WEST = 0, EAST = 640;                  // the two mood-shot cameras

const g = grid(W, H);
// rows 0-1 stay open: the cave roof is a thin painted strip with stone teeth (art/preta caveRoof); the map's
// top edge is the collision ceiling. Grates A (x 512-592) and B (x 800-880) are 'grate' decor markers.
g.set('W', 0, 18, W - 1, 18);                // boardwalk
g.set('#', 0, 19, W - 1, H - 1);             // soot stone under it
g.set('~', 12, 9, 16, 9);                    // bone shelf over niche wall A
g.set('=', 21, 12, 25, 12);                  // booth roof (west)
g.set('=', 26, 9, 27, 9);                    // hanging plank (R4-fix: a second visible platform height; it stays clear of grate A's shaft)
g.set('~', 38, 8, 43, 8);                    // niche tower top
g.set('=', 44, 9, 46, 9);                    // walkway stub off the tower
g.set('=', 52, 9, 70, 9);                    // the skull walkway (gap 47-51: grate B's shaft falls through)
g.set('=', 57, 13, 60, 13);                  // booth roof (east)

export default {
  format: 1,
  id: 'lantern_street',
  realm: 'preta',
  kind: 'combat',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    'W': { kind: 'solid', mat: 'wood' },
    '=': { kind: 'oneway', mat: 'wood' },
    '~': { kind: 'oneway', mat: 'bone' },
  },
  tiles: g.rows(),
  hooks: PRETA_HOOKS,
  stageBand: { lift: 0 },   // R9 (change 4): the stage band behind the actors (art/preta/stage.js); lift: tuned so the hero sits near 2.1 : 1
  fgTop: 26,
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'incense_garden', door: 'east' } },
    { type: 'door', id: 'east', x: 79, y: 18, h: 3, side: 'right', to: { room: 'ash_stair', door: 'west' } },

    // ---- waves (DESIGN_LOCK enemies: needle_neck 24x38, lantern_moth flyer, bone_broker 30x42) ----
    { type: 'enemy', enemy: 'needle_neck', x: 28.5, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'needle_neck', x: 50.5, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'lantern_moth', x: 33, y: 8, wave: 0 },
    { type: 'enemy', enemy: 'bone_broker', x: 62, y: 9, wave: 1 },
    { type: 'enemy', enemy: 'needle_neck', x: 67.5, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'lantern_moth', x: 19, y: 6, wave: 1 },
    { type: 'enemy', enemy: 'lantern_moth', x: 49, y: 5, wave: 1 },
    { type: 'enemy', enemy: 'needle_neck', x: 9.5, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'needle_neck', x: 72.5, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'bone_broker', x: 23.5, y: 12, wave: 2 },   // R4-fix (characters): was on the skull tower, among skulls its own size; the booth roof has calm cool haze behind it
    { type: 'enemy', enemy: 'lantern_moth', x: 58, y: 5, wave: 2 },

    // ---- far planes (placed by screen position at the west / east camera) -------------------------------
    d('midrow', 0, 286, { plane: 'far2', gapK: 0.24, hMax: 112 }),
    d('haze', 0, 0, { plane: 'far0', glows: [{ x: lx('far0', WEST, 540), w: 105, k: 1.0 }, { x: lx('far0', EAST, 200), w: 95, k: 0.9 }],
      curtains: [{ x: 60, w: 95, len: 105 }, { x: 395, w: 45, len: 60 }, { x: 668, w: 70, len: 120 }] }),
    far('far1', 'skullstack', WEST, 398, 262, { height: 262, w: 72, r: 6 }),
    far('far1', 'pagoda', WEST, 326, 152, { tiers: 3, w: 78, tierH: 19, roofH: 9 }),
    far('far1', 'skullstack', WEST, 226, 210, { height: 176, w: 58, r: 5 }),
    far('far1', 'pagoda', EAST, 322, 176, { tiers: 3, w: 70, tierH: 20, roofH: 9 }),
    far('far1', 'skullstack', EAST, 398, 250, { height: 240, w: 64, r: 6 }),
    far('far1', 'tower', WEST, 112, 300, { w: 30, height: 190 }),
    far('far1', 'tower', EAST, 500, 300, { w: 26, height: 200 }),
    far('far1', 'skullstack', EAST, 590, 280, { height: 230, w: 60, r: 5 }),
    far('far2', 'hall', WEST, 120, 172, { w: 128, floor: 300 }),
    far('far2', 'hall', WEST, 314, 114, { w: 92, floor: 152, th: 9 }),
    far('far2', 'hall', WEST, 288, 150, { w: 150, floor: 300 }),
    far('far2', 'hall', WEST, 474, 180, { w: 136, floor: 300 }),
    far('far2', 'tower', WEST, 258, 300, { w: 18, height: 150 }),
    far('far2', 'farstring', WEST, 200, 196, { to: [lx('far2', WEST, 520), 204], sag: 18, n: 7, big: true, front: true }),
    far('far2', 'hall', EAST, 300, 158, { w: 118, floor: 300 }),
    far('far2', 'farstring', EAST, 210, 200, { to: [lx('far2', EAST, 470), 214], sag: 18, n: 6, big: true, front: true }),
    far('far2', 'farstring', EAST, 286, 266, { to: [lx('far2', EAST, 436), 270], sag: 11, n: 5 }),
    far('far2', 'hall', EAST, 470, 140, { w: 150, floor: 300 }),
    far('far2', 'tower', EAST, 452, 300, { w: 20, height: 170 }),

    // ---- cave rock on the back plane: the dark frame around the open far view --------------------------------
    d('rock', -8, 0, { w: 150, h: 104, shape: 'curtain', rag: 9 }),
    d('rock', 138, 0, { w: 150, h: 60, shape: 'arch', archH: 30, rag: 9 }),
    d('rock', 612, 0, { w: 86, h: 132, shape: 'pillar', rag: 12 }),
    d('rock', 686, 0, { w: 110, h: 52, shape: 'curtain', rag: 8 }),
    d('rock', 1120, 0, { w: 170, h: 50, shape: 'curtain', rag: 8 }),
    d('rope', 272, 150, { to: [334, 196], sag: 9 }),
    d('rope', 414, 198, { to: [498, 176], sag: 10 }),
    d('rope', 286, 196, { to: [338, 198], sag: 6, every: 17 }),
    d('rope', 596, 172, { to: [606, 140], sag: 2 }),
    d('rope', 704, 176, { to: [838, 200], sag: 12, every: 19 }),
    d('rope', 842, 212, { to: [984, 206], sag: 14 }),
    d('rope', 976, 216, { to: [1016, 176], sag: 6 }),
    d('rope', 716, 236, { to: [914, 214], sag: 16, every: 29 }),
    d('hang', 150, 60, { w: 120, n: 5, len: 38 }),
    d('hang', 300, 6, { w: 190, n: 6, len: 54 }),
    d('hang', 700, 44, { w: 90, n: 4, len: 30 }),
    d('hang', 900, 6, { w: 230, n: 7, len: 48 }),

    // ---- warm pools where the lantern light lands on the boards (static, unshadowed; LOCK 4.1) ----------------
    { type: 'light', kind: 'pool', x: 96 / 16, y: 282 / 16, z: 30, radius: 150, color: '#ffa860', intensity: 1.16 },
    { type: 'light', kind: 'pool', x: 372 / 16, y: 282 / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.72 },
    { type: 'light', kind: 'pool', x: 548 / 16, y: 282 / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.65 },
    { type: 'light', kind: 'pool', x: 890 / 16, y: 282 / 16, z: 28, radius: 110, color: '#ffa860', intensity: 0.65 },
    { type: 'light', kind: 'pool', x: 1066 / 16, y: 282 / 16, z: 30, radius: 130, color: '#ffa860', intensity: 0.94 },
    { type: 'light', kind: 'pool', x: 1236 / 16, y: 282 / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.8 },

    // ---- west screen ---------------------------------------------------------------------------------------
    d('stall', 6, FLOOR, { w: 188, hi: 190, lo: 128, dir: 1, counter: 30, swags: 2, goods: 'skulls', posts: [74, 180] }),
    d('lantern', 44, 132, { len: 12, size: 'big', shadow: true, radius: 170, intensity: 1.55 }),
    d('lantern', 132, 168, { len: 8, size: 'med', radius: 100, intensity: 1.0 }),
    d('niche', 196, 148, { cols: 3, rows: 3 }),
    d('pier', 196, 238, { w: 74, h: 50, base: 2 }),
    d('jars', 206, FLOOR, { n: 3 }),
    d('pole', 284, 150, { base: FLOOR, arm: 4 }),
    d('stall', 334, FLOOR, { w: 80, hi: 92, lo: 92, dir: 1, counter: 26, goods: 'mixed', over: 4, drop: 9 }),
    // (R4-fix) the pole that stood at x 428 is gone: the hanging plank sits there now (a plank on a pole top read as a
    // T post), and a pole further right stands in grate A's shaft and closes it (preta-shafts)
    d('grate', 512, 0, { w: 80 }),
    d('stall', 498, FLOOR, { w: 96, hi: 124, lo: 98, dir: -1, counter: 28, goods: 'bowls' }),
    d('lantern', 552, 186, { len: 8, size: 'med', radius: 96, intensity: 0.95 }),
    d('table', 446, FLOOR, { w: 28, collapsed: true }),
    d('hangplat', 416, 144, { w: 32, top: 12 }),
    d('niche', 604, 132, { cols: 4, rows: 5 }),
    d('pier', 604, 275, { w: 98, h: 13, base: 2 }),
    d('skulls', 610, 128, { w: 90, h: 26, r: 7 }),
    d('ash', 300, FLOOR, { w: 70, h: 4 }),
    d('ash', 452, FLOOR, { w: 54, h: 5 }),
    d('wisp', 250, 262, { len: 96, dir: 1, amp: 7, rise: 16 }),
    d('wisp', 470, 250, { len: 80, dir: -1, amp: 6, rise: 22 }),

    // ---- east screen ---------------------------------------------------------------------------------------
    d('grate', 800, 0, { w: 80 }),
    d('bridge', 832, 144, { w: 304, floor: FLOOR, posts: [838, 984, 1130] }),
    d('bridge', 704, 144, { w: 48, floor: FLOOR, posts: [], rail: false }),
    d('stall', 914, FLOOR, { w: 62, hi: 76, lo: 76, dir: 1, counter: 24, goods: 'skulls', over: 3, drop: 8 }),
    d('stall', 1010, FLOOR, { w: 104, hi: 124, lo: 90, dir: -1, counter: 28, goods: 'mixed' }),
    d('stall', 1122, FLOOR, { w: 100, hi: 134, lo: 106, dir: -1, counter: 28, goods: 'bowls', posts: [16, 90] }),
    d('lantern', 1060, 182, { len: 8, size: 'med', radius: 100, intensity: 1.0 }),
    d('censer', 1178, 158, { len: 50 }),
    // R4-fix (fresh-observer: the exit was an unmarked full-height skull wall): the wall stops above a roofed gate at
    // the east edge, open onto the pale haze, with its own lantern pair and a warm pool on the threshold
    d('niche', 1182, 34, { cols: 4, rows: 4 }),
    d('pier', 1182, 149, { w: 98, h: 9, base: 2 }),
    d('gate', 1204, FLOOR, { w: 70, h: 124, posts: [1204, 1267], th: 16, over: 12 }),
    // R9: keepLit: the exit's lantern pair stays lit whatever the stage band and moth rules say (art/preta/stage.js)
    d('lantern', 1222, 190, { len: 9, size: 'big', radius: 110, intensity: 1.1, keepLit: true }),
    d('lantern', 1258, 186, { len: 6, size: 'med', radius: 70, intensity: 0.5, keepLit: true }),
    d('jars', 1186, FLOOR, { n: 2 }),
    d('ash', 760, FLOOR, { w: 76, h: 5 }),
    d('wisp', 660, 262, { len: 110, dir: 1, amp: 8, rise: 14 }),
    d('wisp', 880, 246, { len: 120, dir: 1, amp: 9, rise: 26 }),

    // ---- lantern strings (verlet; lights aggregated per string) ----------------------------------------------
    // R4-fix (style-preta, catenaries): per screen ONE long near-black string from the upper corner sagging full width
    // through the sky (y 60-130) with 9-10 lanterns in two sizes, one short low string between the poles, and far
    // strings with 6 px lamp dots on the mid plane (see 'farstring' above). Light groups unchanged (5 + 1): the west
    // window stays at its light budget.
    d('string', -14, 22, { to: [652, 118], sag: 34, n: 10, sizes: ['big', 'med', 'med'], lights: 3 }),
    d('string', 284, 152, { to: [420, 140], sag: 12, n: 3, size: 'small', lights: 1, radius: 70, intensity: 0.6 }),   // ends on the hanging plank's rope
    d('string', 652, 118, { to: [1296, 40], sag: 44, n: 10, sizes: ['med', 'big', 'med'], lights: 3 }),
    d('string', 984, 124, { to: [1204, 164], sag: 12, n: 3, size: 'small', lights: 1, radius: 70, intensity: 0.6 }),

    // ---- foreground frame (layer px, parallax 1.3) ----------------------------------------------------------------
    ...[[30, 1.0, 0, 'heap'], [84, 1.1, 0, 'jar'], [110, 0.9, 1, 'round'], [226, 1.0, 0, 'broken'], [340, 1.0, 0, 'post'], [382, 1.1, 1, 'round'], [408, 0.8, 0, 'bowls'],
      [596, 1.0, 0, 'jar'], [800, 1.1, 0, 'heap'], [870, 1.0, 0, 'round'], [896, 0.9, 0, 'broken'], [1000, 1.2, 1, 'jar'], [1028, 0.8, 0, 'bowls'], [1046, 1.0, 0, 'post'],
      [1376, 1.1, 0, 'round'], [1404, 0.9, 1, 'jar'], [1470, 1.0, 0, 'heap'], [1610, 1.0, 0, 'broken'], [1650, 1.1, 0, 'jar']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
    ...[[18, 80, 30], [330, 60, 16], [606, 70, 30], [862, 80, 28], [1110, 60, 18], [1452, 80, 30]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
    d('fgrope', 0, 0, { pts: [[452, 344], [570, 348], [720, 342]] }),
    d('fgrope', 0, 0, { pts: [[1070, 344], [1200, 348], [1340, 342]] }),
  ],
  env: {
    palette: 'preta',
    // Value design (R4): a cool teal fill low enough that unlit architecture stays a dark silhouette in
    // front of the haze, high enough that bone and cloth still read in the shade. No blind verdict yet.
    ambient: [0.26, 0.31, 0.33],
    voidColor: '#1a2326',
    fogColor: '#2b3a3d',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],       // far planes are painted at their final values (no fog mixing)
    fgColor: '#0e0b0a',
    parallax: PARALLAX.map((p) => [...p]),
    // the street grates: a cold key falling down-left (DESIGN_LOCK palettes.preta.light.key, angle 250)
    sun: { angle: 250, color: '#9fb3ab', intensity: 1.25 },
    // R4-fix: the far planes are painted at final palette values, so the far saturation squash is off (it pushed
    // teal 0 onto the blue-violet #22242c); shaft dust at half strength so a mote never snaps to #ffffff (LOCK 3.5)
    look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
  },
};
