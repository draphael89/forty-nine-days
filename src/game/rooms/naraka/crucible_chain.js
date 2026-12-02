// Crucible Chain (realm II hot half, WORLD_BIBLE §6.2 archetype 2: "a climb on swinging crucibles"). Room format v1 +
// the R4 room hooks. 40 x 46 tiles: DESIGN_LOCK lists 28 x 46, but parseRoom rejects rooms under 40 tiles wide
// (ROOM_RULES.minW), so the shaft is widened to 40 and the extra width is brick and smoke (logged in CHANGELOG).
// DOM-free. Owner: NARAKA environment (R5).
//
// A furnace shaft: the hero enters at the bottom beside a slag pool under the great furnace and climbs crucibles that
// hang on chains from the dark (static platforms: the physics has no moving platforms; their chains, the pours and the
// small swinging pots move), up past two gantries to the exit high on the east side. A big crucible pours from the top
// into the pool the whole time (the room's moving light and its shimmer). References: S3-naraka-hot #1/#3/#5/#7,
// S2-naraka-iron #6/#7/#9, S1-foundry-floor (light from below).
// Play: catwalks row 41 (cols 0-7, 32-39) round the slag pool (cols 8-31); crucibles (FIXTURE one-ways) at rows 36,
// 32, 28, 20, 16, 10, 9; gantries row 24 (cols 30-33) and row 12 (cols 8-11); the exit gantry row 8 (cols 27-39).

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, light } from './grid.js';

const W = 40, H = 46, FLOOR = 41 * 16, TOP = 8 * 16;

const g = grid(W, H);
g.set('B', 0, 0, 1, 37);                     // west brick wall (the door opens under it)
g.set('B', 38, 9, 39, 40);                   // east brick wall (the exit opens over it)
g.set('G', 0, 41, 7, 41);                    // west catwalk
g.set('G', 32, 41, W - 1, 41);               // east catwalk
g.set('S', 8, 42, 31, 43);                   // the slag pool
g.set('B', 0, 44, W - 1, H - 1);             // the pool's bed
g.set('#', 0, 42, 7, 43); g.set('#', 32, 42, W - 1, 43);
g.set('c', 10, 36, 12, 36);                  // crucible platforms
g.set('c', 17, 32, 19, 32);
g.set('c', 24, 28, 26, 28);
g.set('=', 30, 24, 33, 24);                  // gantry (east)
g.set('c', 22, 20, 24, 20);
g.set('c', 14, 16, 16, 16);
g.set('=', 7, 12, 10, 12);                   // gantry (west)
g.set('c', 15, 10, 17, 10);
g.set('c', 21, 8, 23, 8);
g.set('G', 27, 8, W - 1, 8);                 // the exit gantry

export default {
  format: 1,
  id: 'crucible_chain',
  realm: 'naraka',
  kind: 'vertical',
  half: 'hot',
  legend: {
    'B': { kind: 'solid', mat: 'brick' },
    'G': { kind: 'solid', mat: 'metal' },
    '#': { kind: 'solid', mat: 'metal' },
    'S': { kind: 'hazard', mat: 'slag' },
    '=': { kind: 'oneway', mat: 'metal' },
    'c': { kind: 'oneway', mat: 'fixture' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 3.5, y: 41 },
    { type: 'door', id: 'west', x: 0, y: 41, h: 3, side: 'left', to: { room: 'foundry_floor', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 8, h: 3, side: 'right', to: { room: 'breaking_floor', door: 'west' } },

    { type: 'enemy', enemy: 'ox_skull_warden', x: 35, y: 41, wave: 0 },
    { type: 'enemy', enemy: 'linewright', x: 31.5, y: 24, wave: 0 },
    { type: 'enemy', enemy: 'linewright', x: 9, y: 12, wave: 1 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 33, y: 8, wave: 1 },

    // ---- far planes (the shaft's smoke rises; far pieces in layer px: far0 398, far1 454, far2 548 tall) ----------------
    d('smoke', 0, 0, { plane: 'far0', horizon: 360, glows: [{ x: 320, y: 330, w: 140, k: 1.1 }, { x: 230, y: 150, w: 120, k: 0.9 }, { x: 420, y: 230, w: 110, k: 0.9 }, { x: 330, y: 60, w: 140, k: 0.8 }] }),
    far('far1', 'kiln', 0, 140, 440, { w: 70, h: 240, mouth: 0.3, lit: 1 }),
    far('far1', 'kiln', 0, 500, 440, { w: 60, h: 200, mouth: 0.32, lit: -1 }),
    far('far1', 'gantry', 0, 60, 120, { x1: 600, drop: 120, crucibles: 0.6 }),
    d('midrow', 0, 530, { plane: 'far2', gapK: 0.35, hMin: 60, hMax: 150 }),
    far('far2', 'gantry', 0, 40, 200, { x1: 620, drop: 90, crucibles: 0.5 }),
    far('far2', 'farchain', 0, 80, 60, { to: [300, 90], sag: 30 }),
    far('far2', 'farchain', 0, 340, 80, { to: [600, 60], sag: 40 }),

    // ---- back plane --------------------------------------------------------------------------------------------
    d('furnace', 320, FLOOR, { w: 190, h: 200, topY: 120, mouth: 0.56, neck: 0.36, mouthY: 0.3, radius: 170, intensity: 1.2 }),
    d('brickwall', 32, 240, { w: 70, bot: FLOOR - 64, lit: 1, rag: 18, hot: 0.4 }),
    d('brickwall', 560, 300, { w: 48, bot: FLOOR, lit: -1, rag: 18, hot: 0.4 }),
    d('tower', 470, FLOOR, { w: 60, top: 300, mouth: 26, mouthUp: 20, radius: 90, intensity: 0.7 }),
    d('rack', 90, FLOOR, { h: 70, arm: 26 }),
    d('chain', 120, 16, { len: 140, hook: true }),
    d('chain', 280, 16, { len: 90, hook: true }),
    d('chain', 420, 16, { len: 170, hook: true }),
    d('chain', 560, 140, { len: 60, hook: true }),
    d('catenary', 40, 220, { to: [300, 250], sag: 30, every: 37, drop: 20 }),
    d('catenary', 330, 100, { to: [600, 150], sag: 36, every: 43, drop: 24 }),
    d('crucible', 150, 60, { w: 52, h: 44, top: 14, tilt: 40, pourTo: FLOOR + 22 }),
    d('heap', 520, FLOOR, { w: 50, h: 18 }),

    // ---- play plane ------------------------------------------------------------------------------------------------
    d('ceiling', 0, 0, { th: 14, gaps: [] }),
    d('cplat', 160, 576, { w: 48, top: 12 }),
    d('cplat', 272, 512, { w: 48, top: 12 }),
    d('cplat', 384, 448, { w: 48, top: 12 }),
    d('cplat', 352, 320, { w: 48, top: 12 }),
    d('cplat', 224, 256, { w: 48, top: 12 }),
    d('cplat', 240, 160, { w: 48, top: 12 }),
    d('cplat', 336, 128, { w: 48, top: 12 }),
    d('hangdeck', 480, 384, { w: 64, top: 12 }),
    d('hangdeck', 112, 192, { w: 64, top: 12 }),
    d('vent', 580, FLOOR, { h: 20 }),
    d('swing', 200, 14, { len: 150, amp: 2 }),
    d('swing', 460, 14, { len: 110, amp: 2.4 }),
    light(64, FLOOR - 8, { kind: 'pool', z: 22, radius: 110, color: '#ff9a2a', intensity: 0.7 }),
    light(580, FLOOR - 8, { kind: 'pool', z: 22, radius: 110, color: '#ff9a2a', intensity: 0.7 }),
    light(560, TOP - 8, { kind: 'pool', z: 22, radius: 120, color: '#ff9a2a', intensity: 0.6 }),
    light(144, 176, { kind: 'pool', z: 24, radius: 100, color: '#ff9a2a', intensity: 0.6 }),
    light(512, 368, { kind: 'pool', z: 24, radius: 100, color: '#ff9a2a', intensity: 0.6 }),

    // ---- foreground (FG layer 640 x 849) ---------------------------------------------------------------------------
    d('fg', 0, 0, {
      half: 'hot',
      girders: [{ x: 0, w: 140, d: 24 }, { x: 300, w: 80, d: 16 }, { x: 500, w: 140, d: 22 }],
      chains: [{ x: 30, len: 120, hook: true }, { x: 610, len: 90, hook: true }],
      sides: [[0, 40, 100, 720], [600, 640, 120, 720]],
      hang: [{ x: 70, y: 200, len: 120, hook: true }, { x: 76, y: 200, len: 60, hook: false }, { x: 570, y: 300, len: 140, hook: true }, { x: 320, y: 120, len: 80, hook: true }],
      heaps: [{ x: 20, w: 70, h: 46 }, { x: 620, w: 80, h: 50 }],
    }),
  ],
  env: {
    palette: 'naraka',
    ambient: [0.4, 0.3, 0.25],
    voidColor: '#151313',
    fogColor: '#2a2625',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#0a0909',
    parallax: PARALLAX.map((p) => [...p]),
    sun: null,
    look: { sat: [1, 1, 1] },
  },
};
