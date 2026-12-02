// Ice Plain (realm II cold half, WORLD_BIBLE §6.2 archetype 6: braziers and wind). Room format v1 + the R4 room hooks.
// 60 x 23 tiles (DESIGN_LOCK naraka.rooms ice_plain). The west framing (camera x 0) answers
// refs/locked/S1-ice-plain_game.png. DOM-free. Owner: NARAKA environment (R5).
//
// Value design: the brightest thing is far (the lavender haze in the cavern and the cool shaft through the roof's
// openings), the mid values are the colossal ice pillars with sinners splayed inside them, the darks are the icicle
// fringe and the rock ledges, and the only warm values are the two brazier pools on the floor (the Frost refuge) and
// the coral cracks. The floor is lotus ice with a frost cap; its face is mirror ice (WATER pixels) that shows the hero,
// the braziers and the pillars upside down. The Coil lies in the far ice; the frozen crowd faces away.
// Play: floor row 18; frost ledges row 13 (cols 0-8 and 31-39); an ice shelf row 10 (cols 45-51); exit east.

import { NARAKA_HOOKS, PARALLAX } from '../../art/naraka/index.js';
import { grid, d, far, lx, light } from './grid.js';

const W = 60, H = 23, FLOOR = 18 * 16;
const WEST = 0, EAST = 320;

const g = grid(W, H);
g.set('I', 0, 18, W - 1, H - 1);             // the lotus-ice floor
g.set('-', 0, 13, 8, 13);                    // west frost ledge
g.set('-', 31, 13, 39, 13);                  // middle frost ledge
g.set('~', 45, 10, 51, 10);                  // the ice shelf (east)
g.set('#', 56, 14, 59, 17);                  // a frosted rock step by the exit
g.set('.', 56, 15, 59, 17);

export default {
  format: 1,
  id: 'ice_plain',
  realm: 'naraka',
  kind: 'combat',
  half: 'cold',
  legend: {
    'I': { kind: 'solid', mat: 'ice' },
    '#': { kind: 'solid', mat: 'stone' },
    '-': { kind: 'oneway', mat: 'stone' },
    '~': { kind: 'oneway', mat: 'ice' },
  },
  tiles: g.rows(),
  hooks: NARAKA_HOOKS,
  markers: [
    { type: 'spawn', id: 'start', x: 2.5, y: 18 },
    { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'breaking_floor', door: 'east' } },
    { type: 'door', id: 'east', x: 59, y: 18, h: 3, side: 'right', to: { room: 'hot_spring', door: 'west' } },

    // ---- waves (DESIGN_LOCK naraka enemies; lotus_penitent is cold-half only) ----
    { type: 'enemy', enemy: 'lotus_penitent', x: 22, y: 18, wave: 0 },
    { type: 'enemy', enemy: 'lotus_penitent', x: 36, y: 13, wave: 0 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 44, y: 18, wave: 1 },
    { type: 'enemy', enemy: 'lotus_penitent', x: 4, y: 13, wave: 1 },
    { type: 'enemy', enemy: 'linewright', x: 48, y: 10, wave: 2 },
    { type: 'enemy', enemy: 'ox_skull_warden', x: 14, y: 18, wave: 2 },
    { type: 'enemy', enemy: 'lotus_penitent', x: 33, y: 18, wave: 2 },

    // ---- far planes ----------------------------------------------------------------------------------------
    d('icehaze', 0, 0, { plane: 'far0', glows: [{ x: lx('far0', WEST, 320), w: 120, k: 0.8 }, { x: lx('far0', WEST, 560), w: 70, k: 1.1, lean: 0.2 }, { x: lx('far0', EAST, 470), w: 100, k: 0.9 }],
      dark: [{ x: lx('far0', WEST, 10), w: 40 }] }),
    far('far1', 'coil', WEST, 300, 148, { r: 78, thick: 24, a0: -3.3, a1: 0.25, half: 'cold' }),
    far('far1', 'pillar', WEST, 120, 300, { top: 0, w: 52, lit: 1, half: 'cold' }),
    far('far1', 'pillar', WEST, 470, 300, { top: 0, w: 70, lit: -1, half: 'cold' }),
    far('far1', 'pillar', EAST, 610, 300, { top: 0, w: 58, lit: -1, half: 'cold' }),
    far('far1', 'crowd', WEST, -10, 288, { x1: lx('far1', EAST, 660), rows: 3, r: 3, gap: 0.3, half: 'cold' }),
    far('far2', 'pillar', WEST, 30, 300, { top: 0, w: 40, lit: 1, half: 'cold', order: 1 }),
    far('far2', 'pillar', EAST, 520, 300, { top: 0, w: 46, lit: -1, half: 'cold', order: 1 }),
    far('far2', 'crowd', WEST, 140, 292, { x1: lx('far2', WEST, 420), rows: 2, r: 4, gap: 0.42, half: 'cold' }),
    far('far2', 'crowd', EAST, 360, 292, { x1: lx('far2', EAST, 640), rows: 2, r: 4, gap: 0.45, half: 'cold' }),
    far('far2', 'farchain', WEST, 60, 20, { to: [lx('far2', WEST, 260), 36], sag: 26, half: 'cold' }),

    // ---- back plane: colossal ice with sinners inside, frozen falls, chains on ring anchors ----------------------
    d('icepillar', 220, FLOOR, { w: 74, top: 0, flare: 0.8, figure: { pose: 'splay', s: 1.5, dy: 118 } }),
    d('icepillar', 405, FLOOR, { w: 88, top: 0, flare: 0.7, figure: { pose: 'splay', s: 1.7, dy: 110, cracks: 8 } }),
    d('icepillar', 708, FLOOR, { w: 66, top: 0, flare: 0.9 }),
    d('rockmass', 0, 214, { w: 132, bot: 288, left: false }),
    d('rockmass', 500, 214, { w: 150, bot: 288 }),
    d('icewall', 0, 120, { w: 104, h: 96, figures: [[44, 50, 'curl', 1]], left: false }),
    d('icewall', 860, 120, { w: 100, h: 168, figures: [[40, 70, 'kneel', 1], [70, 120, 'curl', 0.9]], right: false }),
    d('frozenfall', 800, FLOOR, { w: 40, h: 150 }),
    d('anchor', 300, 34, { len: 40 }),
    d('icicles', 150, 20, { w: 140, max: 34 }),
    d('icicles', 470, 18, { w: 120, max: 30 }),
    d('icicles', 760, 22, { w: 130, max: 36 }),

    // ---- play plane ---------------------------------------------------------------------------------------------
    d('iceroof', 0, 0, { th: 12, gaps: [[520, 600], [880, 930]] }),
    d('mirror', 0, 293, { w: 960, h: 16 }),
    d('brazier', 176, FLOOR, { radius: 96 }),
    d('brazier', 476, FLOOR, { radius: 96 }),
    d('brazier', 900, FLOOR, { radius: 96 }),
    d('chain', 332, 10, { len: 210, hook: true, steel: true, plane: 'play' }),
    d('chain', 640, 10, { len: 120, hook: true, steel: true, plane: 'play' }),
    d('catenary', 60, 14, { to: [180, 22], sag: 22, steel: true, plane: 'back' }),
    d('catenary', 600, 16, { to: [790, 12], sag: 30, steel: true, plane: 'back', every: 47, drop: 16 }),
    d('frost', 520, 40, { w: 90 }),
    d('frost', 260, 60, { w: 200 }),
    d('frost', 860, 40, { w: 80 }),

    // ---- foreground frame (FG layer px) ---------------------------------------------------------------------------
    d('fg', 0, 0, {
      half: 'cold', topMax: 46,
      masses: [{ x: 0, w: 130, d: 40 }, { x: 300, w: 60, d: 14 }, { x: 620, w: 110, d: 26 }, { x: 1040, w: 110, d: 36 }],
      chains: [{ x: 70, len: 70, hook: true }, { x: 980, len: 60, hook: false }],
      blocks: [{ x: -6, w: 110, h: 44 }, { x: 560, w: 96, h: 34 }, { x: 980, w: 120, h: 46 }],
      stumps: [{ x: 330, h: 20 }],
    }),
  ],
  env: {
    palette: 'naraka',
    // cold half (DESIGN_LOCK naraka.light.cold_half): an abyss-ink fill, lifted so ice reads as a translucent mass in
    // front of the bright haze; the warm comes only from the braziers
    ambient: [0.86, 0.84, 1.0],
    voidColor: '#17172e',
    fogColor: '#17172e',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#07070f',
    parallax: PARALLAX.map((p) => [...p]),
    // the moon through the ice ceiling's openings (cold_half.key: frost lavender, angle 265)
    sun: { angle: 262, color: '#c2c2da', intensity: 0.5 },
    shaft: { color: '#c2c2da' },
    water: { tint: '#4250a4', ring: '#6e6c90' },
    look: { sat: [1, 1, 1], dustK: 0.14, waterRing: 0, waterWobble: 0.03, waterDark: 0.3 },
  },
};
