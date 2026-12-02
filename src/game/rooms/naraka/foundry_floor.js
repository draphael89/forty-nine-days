// Foundry Floor (realm II hot half, WORLD_BIBLE §6.2 archetype 1: conveyor grates, the Ire showcase). Room format v1
// + the R4 room hooks. 56 x 23 tiles (DESIGN_LOCK naraka.rooms foundry_floor). The west framing (camera x 0) answers
// refs/locked/S1-foundry-floor_game.png. DOM-free. Owner: NARAKA environment (R5).
//
// Value design: the brightest things are low (the slag river under the catwalk, the furnace mouth, the channel), the
// hall behind is warm smoke lit from below (far planes at luma 60-120), the architecture in front of it is dark brick
// and iron, and the near-black frame hangs from the girders. The hero walks an edge-on grate catwalk whose gaps glow.
//   west: the brick stack with its small mouth, the left ledge under a ceiling crack (the cool key lands on it), a
//         crucible hanging full, the chain-hung deck in the middle, the ingot stack (the ox's wall), the big furnace
//   east: the slag channel (the catwalk is broken: jump it), a crucible pouring into it, a steam vent, the hook rack,
//         a second stack, a gantry deck, the exit
// Play: catwalk row 18 (broken at cols 37-40 over a slag channel), ledge row 13 (cols 0-6), hanging deck row 11
// (cols 18-25), ingots cols 26-27 rows 16-17 (solid: a charging Ox-Skull Warden stuns on it), gantry row 12 (cols 45-50).

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, lx, light } from './grid.js';

const W = 56, H = 23, FLOOR = 18 * 16;
const WEST = 0, EAST = 256;                  // the two framings (the room is 896 px: 640 + 256)

const g = grid(W, H);
g.set('G', 0, 18, 36, 18);                   // catwalk (west)
g.set('G', 41, 18, W - 1, 18);               // catwalk (east)
g.set('S', 37, 20, 40, 21);                  // the slag channel under the break
g.set('#', 0, 22, W - 1, 22);                // the river bed (painted over by the river)
g.set('=', 0, 13, 6, 13);                    // the left ledge
g.set('=', 18, 11, 25, 11);                  // the chain-hung deck
g.set('I', 26, 16, 27, 17);                  // ingots
g.set('=', 45, 12, 50, 12);                  // the gantry deck

export default {
  format: 1,
  id: 'foundry_floor',
  realm: 'naraka',
  kind: 'combat',
  half: 'hot',
  legend: {
    'G': { kind: 'solid', mat: 'metal' },
    '#': { kind: 'solid', mat: 'metal' },
    'I': { kind: 'solid', mat: 'metal' },
    '=': { kind: 'oneway', mat: 'metal' },
    'S': { kind: 'hazard', mat: 'slag' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'wardens_kitchen', door: 'east' } },
    { type: 'door', id: 'east', x: 55, y: 18, h: 3, side: 'right', to: { room: 'crucible_chain', door: 'west' } },

    // ---- waves (DESIGN_LOCK naraka enemies: ox_skull_warden 44x40, linewright 28x42) ----
    { type: 'enemy', enemy: 'ox_skull_warden', x: 31, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'linewright', x: 47, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'linewright', x: 21.5, y: 11, wave: 1 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 12, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 50, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'linewright', x: 3, y: 13, wave: 2 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 34, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'linewright', x: 47.5, y: 12, wave: 2 },

    // ---- far planes -----------------------------------------------------------------------------------------
    d('smoke', 0, 0, { plane: 'far0', horizon: 250, glows: [{ x: lx('far0', WEST, 300), y: 210, w: 150, k: 1.0 }, { x: lx('far0', WEST, 500), y: 250, w: 90, k: 0.8 }, { x: lx('far0', EAST, 560), y: 240, w: 110, k: 0.8 }],
      dark: [{ x: lx('far0', WEST, 40), w: 60 }, { x: lx('far0', WEST, 640), w: 70 }] }),
    far('far1', 'kiln', WEST, 236, 296, { w: 64, h: 190, mouth: 0.3, lit: 1 }),
    far('far1', 'kiln', WEST, 372, 300, { w: 50, h: 140, mouth: 0.34, lit: -1 }),
    far('far1', 'kiln', EAST, 600, 296, { w: 72, h: 200, mouth: 0.3, lit: -1 }),
    far('far1', 'arcade', WEST, 180, 300, { x1: lx('far1', EAST, 640), top: 238, span: 52, pier: 12 }),
    far('far2', 'gantry', WEST, 180, 54, { x1: lx('far2', WEST, 470), drop: 70, crucibles: 0.6 }),
    far('far2', 'gantry', EAST, 520, 40, { x1: lx('far2', EAST, 700), drop: 90, crucibles: 0.5 }),
    d('midrow', 0, 292, { plane: 'far2', gapK: 0.4, hMin: 56, hMax: 136, skip: [[lx('far2', WEST, 300), lx('far2', WEST, 360)]] }),
    far('far2', 'farchain', WEST, 196, 30, { to: [lx('far2', WEST, 300), 46], sag: 16 }),
    far('far2', 'farchain', EAST, 360, 20, { to: [lx('far2', EAST, 520), 40], sag: 22 }),

    // ---- back plane --------------------------------------------------------------------------------------------
    d('tower', 112, FLOOR, { w: 84, top: 0, mouth: 38, mouthUp: 26, radius: 110, intensity: 0.9 }),
    d('furnace', 488, FLOOR, { w: 150, h: 158, topY: 0, mouth: 0.6, neck: 0.4, mouthY: 0.3, radius: 150, intensity: 1.15 }),
    d('tower', 760, FLOOR, { w: 72, top: 0, mouth: 30, mouthUp: 24, mouthX: 0.45, radius: 96, intensity: 0.75 }),
    d('brickwall', 0, 30, { w: 96, bot: 150, lit: 1, rag: 10 }),
    d('brickwall', 566, 132, { w: 56, bot: 288, lit: -1, rag: 16 }),
    d('chanwall', 0, 304, { w: 896, bot: 330 }),
    d('chain', 236, 14, { len: 70, hook: true }),
    d('chain', 214, 14, { len: 44, hook: false }),
    d('chain', 590, 14, { len: 96, hook: true }),
    d('chain', 676, 14, { len: 52, hook: true }),
    d('chain', 850, 14, { len: 84, hook: true }),
    d('catenary', 200, 20, { to: [420, 30], sag: 26, every: 37, drop: 18 }),
    d('catenary', 640, 24, { to: [880, 18], sag: 30, every: 41, drop: 22 }),
    d('rack', 806, FLOOR, { h: 62, arm: 26, plane: 'back' }),
    d('crucible', 58, 62, { w: 42, h: 36, top: 14 }),                   // hanging full over the ledge
    d('crucible', 610, 40, { w: 44, h: 38, top: 14, tilt: 38 }),        // pouring into the channel
    d('heap', 652, FLOOR, { w: 54, h: 16, plane: 'back' }),

    // ---- play plane ----------------------------------------------------------------------------------------------
    d('ceiling', 0, 0, { th: 13, gaps: [[124, 178]] }),
    d('river', 0, 322, { w: 896, step: 150, radius: 150, intensity: 0.9, hot: [{ x: 300, w: 130 }, { x: 624, w: 150 }, { x: 488, w: 60 }] }),
    d('truss', 0, FLOOR, { w: 896, bot: 330, step: 128, first: 60 }),
    d('ingots', 416, 256, { w: 32, h: 32 }),
    d('hangdeck', 288, 176, { w: 128, top: 12 }),
    d('hangdeck', 720, 192, { w: 96, top: 12 }),
    d('vent', 716, FLOOR, { h: 20 }),
    d('swing', 344, 14, { len: 58, amp: 2.4 }),
    d('sparks', 410, 286, { w: 40, rate: 14 }),

    // ---- light where it lands (emitters: the furnace mouth, the stack mouths) ----------------------------------------
    light(458, 280, { kind: 'pool', z: 26, radius: 140, color: '#ff9a2a', intensity: 0.85 }),
    light(300, 282, { kind: 'pool', z: 18, radius: 120, color: '#ff9a2a', intensity: 0.8 }),   // the hot pool under the grate lights it through the bars
    light(150, 280, { kind: 'pool', z: 24, radius: 120, color: '#ff9a2a', intensity: 0.85 }),
    light(344, 168, { kind: 'pool', z: 22, radius: 100, color: '#ff9a2a', intensity: 0.6 }),   // the swinging crucible's glow on the hanging deck
    light(784, 280, { kind: 'pool', z: 24, radius: 90, color: '#ff9a2a', intensity: 0.55 }),

    // ---- foreground frame (FG layer px) ------------------------------------------------------------------------------
    d('fg', 0, 0, {
      half: 'hot',
      girders: [{ x: 0, w: 150, d: 22 }, { x: 250, w: 60, d: 14 }, { x: 318, w: 110, d: 18 }, { x: 560, w: 60, d: 12 }, { x: 640, w: 150, d: 24 }, { x: 880, w: 93, d: 20 }],
      chains: [{ x: 26, len: 92, hook: true }, { x: 34, len: 60, hook: false }, { x: 300, len: 44, hook: false }, { x: 470, len: 118, hook: true }, { x: 702, len: 74, hook: true }, { x: 930, len: 96, hook: true }],
      stairs: [{ x0: -4, x1: 170, y0: 326, y1: 362 }],
      heaps: [{ x: 10, w: 70, h: 48 }, { x: 640, w: 80, h: 44 }, { x: 960, w: 90, h: 58 }, { x: 410, w: 40, h: 16 }],
      pots: [{ x: 780, s: 1 }],
    }),
  ],
  env: {
    palette: 'naraka',
    // hot half (DESIGN_LOCK naraka.light: ambient near black, light from below): a warm, very low fill so unlit iron
    // stays a dark mass in front of the lit smoke, high enough that brick courses still read in the shade
    ambient: [0.36, 0.27, 0.22],
    voidColor: '#151313',
    fogColor: '#2a2625',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#0a0909',
    parallax: PARALLAX.map((p) => [...p]),
    // the cool key through the ceiling crack (S1-foundry-floor's left shaft): frost lavender, down-left
    sun: { angle: 252, color: '#c2c2da', intensity: 1.25 },
    shaft: { color: '#9796b6' },
    look: { sat: [1, 1, 1], dustK: 0.18 },
  },
};
