// The Breaking Floor (realm II, day 24: WORLD_BIBLE §6.2 archetype 5, "a hot ceiling over a cold floor; the fall").
// Room format v1 + the R4 room hooks. 40 x 46 tiles (DESIGN_LOCK naraka.rooms breaking_floor). The framing at camera
// y 132 answers refs/locked/S1-breaking-floor_game.png. DOM-free. Owner: NARAKA environment (R5).
//
// The hero comes in on the iron floor of the hot hell (a short hall: brick, a furnace stack, slag cracks), walks to
// where the floor has broken and falls past the slab's glowing underside into Utpala: a cavern of violet-blue ice with
// sinners split like petals in its walls, the frozen crowd far below facing away, a broken iron ledge hanging off the
// west wall, frost ledges, and the ice floor with its mirror face. Warm above, cool below, split by emitters (the slab's
// molten cracks and their drips above, a brazier and the cold haze below), never by a screen seam (LOCK 4.7).
// Play: iron floor row 9 (cols 0-20 and 31-39, the hole 21-30), broken ledge row 18 (cols 3-10), frost ledge row 25
// (cols 30-36), ice ledge row 32 (cols 26-33), ice floor row 41; the east door opens at the bottom.

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, light } from './grid.js';

const W = 40, H = 46, SLAB = 9 * 16, UNDER = 12 * 16, FLOOR = 41 * 16;

const g = grid(W, H);
g.set('M', 0, 9, 20, 11);                    // the iron floor of the hot hell, west of the break
g.set('M', 31, 9, W - 1, 11);                // and its east remnant
g.set('I', 0, 12, 2, 40);                    // the cavern's west ice wall
g.set('I', 37, 12, W - 1, 36);               // the east ice wall (the exit opens under it)
g.set('=', 3, 18, 10, 18);                   // the broken iron ledge
g.set('-', 30, 25, 36, 25);                  // frost ledge
g.set('~', 26, 32, 33, 32);                  // ice ledge
g.set('I', 0, 41, W - 1, H - 1);             // the ice floor

export default {
  format: 1,
  id: 'breaking_floor',
  realm: 'naraka',
  kind: 'transition',
  half: 'both',
  legend: {
    'M': { kind: 'solid', mat: 'metal' },
    'I': { kind: 'solid', mat: 'ice' },
    '=': { kind: 'oneway', mat: 'metal' },
    '-': { kind: 'oneway', mat: 'stone' },
    '~': { kind: 'oneway', mat: 'ice' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 9 },
    { type: 'door', id: 'west', x: 0, y: 9, h: 3, side: 'left', to: { room: 'crucible_chain', door: 'east' } },
    { type: 'door', id: 'east', x: 39, y: 41, h: 3, side: 'right', to: { room: 'ice_plain', door: 'west' } },

    { type: 'enemy', enemy: 'lotus_penitent', x: 12, y: 41, wave: 0 },
    { type: 'enemy', enemy: 'lotus_penitent', x: 30, y: 41, wave: 0 },
    { type: 'enemy', enemy: 'linewright', x: 33, y: 25, wave: 1 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 20, y: 41, wave: 1 },

    // ---- far planes (the cavern; the hall's back wall hides them above the slab) ------------------------------------
    d('icehaze', 0, 0, { plane: 'far0', glows: [{ x: 330, w: 130, k: 1.1, lean: 0.05 }, { x: 140, w: 70, k: 0.6 }] }),
    far('far1', 'pillar', 0, 210, 374, { top: 40, w: 66, lit: 1, half: 'cold' }),
    far('far1', 'crowd', 0, -10, 372, { x1: 660, rows: 4, r: 3, gap: 0.28, half: 'cold' }),
    far('far1', 'coil', 0, 330, 300, { r: 96, thick: 22, a0: -3.0, a1: -0.2, half: 'cold' }),
    far('far2', 'crowd', 0, 100, 466, { x1: 560, rows: 2, r: 4, gap: 0.4, half: 'cold' }),
    far('far2', 'farchain', 0, 120, 110, { to: [400, 150], sag: 40, half: 'cold' }),
    far('far2', 'farchain', 0, 300, 120, { to: [560, 104], sag: 34, half: 'cold' }),

    // ---- the hot hall (above the slab) -----------------------------------------------------------------------------
    d('ceiling', 0, 0, { th: 12, gaps: [] }),
    d('tower', 16, SLAB, { w: 64, top: 0, mouth: 30, mouthUp: 22, radius: 100, intensity: 0.9 }),
    d('brickwall', 96, 44, { w: 150, bot: SLAB, lit: -1, rag: 18, hot: 0.6 }),
    d('brickwall', 530, 40, { w: 110, bot: SLAB, lit: -1, rag: 18, hot: 0.5 }),
    d('crucible', 300, 50, { w: 34, h: 30, top: 12 }),
    d('chain', 200, 12, { len: 60, hook: true }),
    d('chain', 560, 12, { len: 44, hook: true }),
    d('cracks', 0, SLAB + 6, { w: 336, h: 42, n: 4, drips: 4 }),
    d('cracks', 496, SLAB + 6, { w: 144, h: 42, n: 2, drips: 2 }),
    d('breakedge', 336, SLAB, { h: 48, dir: -1 }),
    d('breakedge', 496, SLAB, { h: 48, dir: 1 }),
    d('drip', 160, UNDER + 2, { every: 70 }),
    light(120, 132, { kind: 'pool', z: 22, radius: 110, color: '#ff9a2a', intensity: 0.7 }),
    light(250, 134, { kind: 'pool', z: 22, radius: 110, color: '#ea5a10', intensity: 0.7 }),   // the cracks' glow on the iron floor

    // ---- the cavern ---------------------------------------------------------------------------------------------------
    d('icewall', 40, 196, { w: 150, h: 460, figures: [[50, 150, 'kneel', 2], [64, 300, 'curl', 1.9], [40, 400, 'stand', 1.8]], left: false }),
    d('icewall', 440, 196, { w: 160, h: 420, figures: [[108, 120, 'splay', 2], [100, 300, 'curl', 1.9]], right: false }),
    d('icepillar', 320, FLOOR, { w: 60, top: UNDER, flare: 0.6, figure: { pose: 'curl', s: 1.4, dy: 330 } }),
    d('anchor', 120, 214, { len: 24 }),
    d('icicles', 60, 300, { w: 90, max: 30 }),
    d('icicles', 470, 260, { w: 70, max: 26 }),
    d('chain', 400, UNDER, { len: 200, hook: true, steel: true, plane: 'play' }),
    d('chain', 250, UNDER, { len: 120, hook: false, steel: true, plane: 'play' }),
    d('catenary', 360, UNDER + 4, { to: [600, UNDER + 2], sag: 40, steel: true, plane: 'back' }),
    d('mirror', 0, FLOOR + 5, { w: 640, h: 14 }),
    d('brazier', 140, FLOOR, { radius: 96 }),
    d('brazier', 540, FLOOR, { lit: false }),
    d('frost', 300, UNDER + 60, { w: 240 }),
    d('frost', 300, 420, { w: 300 }),

    // ---- foreground (FG layer px; the layer is 640 x 849: rows 0-360 at the top camera, 489-849 at the bottom) ---------
    d('fg', 0, 0, { half: 'hot', noBottom: true, girders: [{ x: 0, w: 160, d: 24 }, { x: 260, w: 60, d: 14 }, { x: 400, w: 160, d: 26 }], chains: [{ x: 40, len: 60, hook: true }, { x: 590, len: 80, hook: true }] }),
    d('fg', 0, 0, {
      half: 'cold', noTop: true,
      sides: [[0, 60, 220, 780], [580, 640, 250, 760]],
      hang: [{ x: 90, y: 250, len: 70, hook: true }, { x: 560, y: 270, len: 50, hook: false }],
      blocks: [{ x: -6, w: 120, h: 44 }, { x: 540, w: 106, h: 40 }],
      fences: [{ x0: 10, x1: 170, y: 800 }],
    }),
  ],
  env: {
    palette: 'naraka',
    // between the halves: a cool fill high enough for the ice to read as a translucent mass; the hall above is lit by
    // its own fire (stack mouth, cracks, drips)
    ambient: [0.86, 0.84, 1.0],
    voidColor: '#17172e',
    fogColor: '#17172e',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#07070f',
    parallax: PARALLAX.map((p) => [...p]),
    sun: null,
    water: { tint: '#4250a4', ring: '#6e6c90' },
    look: { sat: [1, 1, 1], waterRing: 0, waterWobble: 0.03, waterDark: 0.3 },
  },
};
