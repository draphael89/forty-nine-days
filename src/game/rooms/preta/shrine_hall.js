// The Lamp Hall (realm I, The Hungry Lanterns): one quiet reward room painted two ways (WORLD_BIBLE §5 fixed
// anchors; DESIGN_LOCK shared_rooms light_shrine and mask_hall, "palette per realm").
//   preta_light_shrine  realm day 2: a free boon. A bare stone altar under the cold grate ray; the Light gathers
//                       above it (the director draws the reward light at rewardSpot; trigger 'shrine').
//   preta_mask_hall     realm day 6: a second mask, a past life's remains. The same hall, the altar holds a bundle
//                       of grave cloth, and the back wall is a rack of masks in niches (trigger 'mask').
// 40 x 23 tiles (the format v1 minimum; the lock's 30 / 32 are under it). No enemies: a breath between fights.
// Value design: a dark vaulted hall; one cold shaft lands on the altar (the brightest patch); niche walls both
// sides hold many small warm lamps; a big censer swings left of the altar; catenaries of small lanterns cross the
// vault; the far haze shows only through two tall arches. DOM-free. Owner: PRETA BOSS + ROOMS builder (R5).

import { PRETA_HOOKS, PARALLAX } from '../../art/preta/index.js';
import { grid, d, far, PRETA_SHAFT, PRETA_WARM } from './grid.js';

const W = 40, H = 23, FLOOR = 18 * 16;
const g = grid(W, H);
g.set('#', 0, 18, W - 1, H - 1);
// (no dais tile: a one-tile step would stop the walk at x 272, the R4 hub kerb fault; the altar stands on the floor as decor)
g.set('~', 0, 11, 5, 11);                    // the west gallery
g.set('~', 34, 11, 39, 11);                  // the east gallery

function hall(id, kind, trigger, mask) {
  return {
    format: 1,
    id,
    realm: 'preta',
    kind,
    legend: { '#': { kind: 'solid', mat: 'stone' }, '~': { kind: 'oneway', mat: 'bone' } },
    tiles: g.rows(),
    hooks: PRETA_HOOKS,
    fgTop: 26,
    markers: [
      { type: 'spawn', id: 'start', x: 3.5, y: 18 },
      { type: 'door', id: 'west', x: 0, y: 18, h: 3, side: 'left', to: { room: 'lantern_street', door: 'start' } },
      { type: 'door', id: 'east', x: 39, y: 18, h: 3, side: 'right', to: { room: 'lantern_street', door: 'start' } },
      { type: 'trigger', id: trigger, x: 18, y: 14, w: 4, h: 4 },

      // the far haze, seen only through the two arches of the vault
      d('haze', 0, 0, { plane: 'far0', glows: [{ x: 330, w: 120, k: 1.0 }], curtains: [{ x: 80, w: 80, len: 110 }, { x: 560, w: 80, len: 110 }], mist: [236, 258] }),
      far('far1', 'skullstack', 0, 150, 250, { height: 200, w: 60, r: 5 }),
      far('far1', 'pagoda', 0, 500, 170, { tiers: 3, w: 66, tierH: 18, roofH: 9 }),
      far('far2', 'hall', 0, 100, 190, { w: 110, floor: 300 }),
      far('far2', 'hall', 0, 450, 190, { w: 110, floor: 300 }),
      d('midrow', 0, 286, { plane: 'far2', gapK: 0.35, hMin: 50, hMax: 90 }),

      // the vault: heavy rock overhead with two arched openings, piers down to the floor
      d('rock', -10, 0, { w: 660, h: 46, shape: 'curtain', rag: 8 }),
      d('rock', 220, 0, { w: 200, h: 118, shape: 'arch', archH: 70, rag: 9 }),
      d('rock', -6, 40, { w: 64, h: 250, shape: 'pillar', rag: 8 }),
      d('rock', 580, 40, { w: 66, h: 250, shape: 'pillar', rag: 8 }),
      d('niche', 56, 64, { cols: 5, rows: 4 }),
      d('niche', 460, 64, { cols: 5, rows: 4 }),
      // the niche walls stand on two slender columns each: an open arcade, the haze shows between them
      d('pier', 56, 176, { w: 14, h: 112, base: 2 }), d('pier', 164, 176, { w: 14, h: 112, base: 2 }),
      d('pier', 460, 176, { w: 14, h: 112, base: 2 }), d('pier', 568, 176, { w: 14, h: 112, base: 2 }),
      d('pier', 56, 176, { w: 122, h: 8, base: 2 }), d('pier', 460, 176, { w: 122, h: 8, base: 2 }),
      // the rack hangs from the vault on two chains (mask hall); the shrine keeps a bare, unlit rack of empty niches
      mask ? d('maskwall', 236, 128, { cols: 6, rows: 2 }) : d('niche', 248, 132, { cols: 6, rows: 2, unlit: true }),
      // the rack's frame: two posts from the floor to above the rack, a cross-beam on top (it stands; it does not float)
      d('pier', 230, 118, { w: 8, h: 170, base: 3 }), d('pier', 404, 118, { w: 8, h: 170, base: 3 }), d('pier', 226, 116, { w: 190, h: 6, base: 3 }),
      d('altar', 320, FLOOR, { w: 80, h: 22, form: mask ? 'remains' : 'bare' }),
      d('grate', 340, 0, { w: 64 }),
      d('hang', 110, 46, { w: 90, n: 4, len: 40 }),
      d('hang', 450, 46, { w: 90, n: 4, len: 40 }),
      d('censer', 252, 40, { len: 120, big: true, amp: 1.0 }),
      d('string', 40, 60, { to: [300, 112], sag: 22, n: 6, size: 'small', lights: 2, radius: 90, intensity: 0.6 }),
      d('string', 360, 110, { to: [610, 58], sag: 22, n: 6, size: 'small', lights: 2, radius: 90, intensity: 0.6 }),
      d('lantern', 80, 196, { len: 8, size: 'big', radius: 110, intensity: 1.0 }),
      d('lantern', 560, 196, { len: 8, size: 'big', radius: 110, intensity: 1.0, shadow: true }),
      d('jars', 130, FLOOR, { n: 2 }),
      d('jars', 470, FLOOR, { n: 3 }),
      d('ash', 200, FLOOR, { w: 50, h: 3 }),
      d('ash', 410, FLOOR, { w: 40, h: 3 }),
      d('wisp', 270, 250, { len: 90, dir: 1, amp: 7, rise: 30 }),
      { type: 'light', kind: 'pool', x: 100 / 16, y: 282 / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.75 },
      { type: 'light', kind: 'pool', x: 540 / 16, y: 282 / 16, z: 28, radius: 100, color: '#ffa860', intensity: 0.75 },

      ...[[30, 1.2, 0, 'heap'], [110, 1.0, 1, 'jar'], [230, 0.9, 0, 'bowls'], [520, 1.0, 0, 'round'], [600, 1.1, 1, 'jar'], [700, 1.2, 0, 'heap']].map(([x, s, lid, pot]) => d('fgpot', x, 0, { s, lid: !!lid, pot })),
      ...[[0, 110, 52], [360, 70, 18], [720, 120, 52]].map(([x, w, dd]) => d('fgmass', x, 0, { w, d: dd })),
      d('fgrope', 0, 0, { pts: [[300, 342], [420, 348], [540, 340]] }),
    ],
    env: {
      palette: 'preta',
      ambient: [0.24, 0.28, 0.3],
      voidColor: '#1a2326', fogColor: '#2b3a3d', fogAmt: [0, 0, 0, 0, 0, 0, 0, 0], fgColor: '#0e0b0a',
      parallax: PARALLAX.map((p) => [...p]),
      sun: { angle: 262, color: '#9fb3ab', intensity: 1.3 },
      look: { sat: [1, 1, 1], dustK: 0.22, ...PRETA_SHAFT, ...PRETA_WARM },
    },
  };
}

export const lightShrine = hall('preta_light_shrine', 'light_shrine', 'shrine', false);
export const maskHall = hall('preta_mask_hall', 'mask_hall', 'mask', true);
