// Day 49: the Hub of the Wheel, where the Knot is fought (WORLD_BIBLE §7; DESIGN_LOCK bosses.the_knot.arena;
// refs/locked/S1-hub-of-the-wheel_game.png). Room format v1, kind 'boss': exactly 40 x 23 tiles, camera locked.
//   rows 19-22  the disc (solid; its top is the floor, world y 304); the disc proper runs x 40-600, the side steps
//               beyond it are the painted flanks
//   cols 0-1, 38-39  the arena's sides (solid up to the floor), with the entry door's opening on the left (rows 16-18)
// The boss is the room's: `boss: 'the_knot'` (src/game/bosses/knot). The play scene that hosts a boss room creates
// it with createKnot({ events, hits: kit.hits }) (docs/contract-requests.md R5 HUB+FINALE -> PLAY SCENE / RUN DIRECTOR).
// The room carries `hooks` (bake: the arena painters; runtime: flames, beam motes). DOM-free. Owner: HUB + FINALE (R5).

import { ARENA } from '../../bosses/knot/data.js';
import { bakeArena, createArenaRuntime } from './hooks.js';

const W = 40, H = 23, FLOOR_ROW = ARENA.FLOOR / 16;          // 19
const tiles = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
  if (y >= FLOOR_ROW) return '#';
  if ((x <= 1 || x >= 38) && !(x <= 1 && y >= 16)) return '#';
  return '.';
}).join(''));

export default {
  format: 1,
  id: 'hub_of_the_wheel',
  realm: 'wheel',
  kind: 'boss',
  boss: 'the_knot',
  legend: { '#': { kind: 'solid', mat: 'stone' } },
  tiles,
  markers: [
    { type: 'spawn', id: 'start', x: 5, y: FLOOR_ROW },
    { type: 'spawn', id: 'west', x: 3.5, y: FLOOR_ROW },
    { type: 'door', id: 'west', x: 0, y: FLOOR_ROW, h: 3, side: 'left' },
    { type: 'camera', mode: 'lock', x: 0, y: 0, w: W, h: H },
    // the cold beam (DESIGN_LOCK palettes.wheel.light.key: "one cold beam from above, hard shadows down across the
    // turning floor") lands on the disc as a patch; the rim lamps are one aggregated warm fill along the ledge
    { type: 'light', kind: 'beam', x: 20, y: 12, z: 120, radius: 260, color: '#c4cad8', intensity: 0.9 },
    { type: 'light', kind: 'beampool', x: 20, y: 18.7, z: 14, radius: 70, color: '#939cb2', intensity: 1.0 },
    { type: 'light', kind: 'lamp', x: 8, y: 7, z: 20, radius: 160, color: '#f0a93a', intensity: 0.35, flicker: 0.04 },
    { type: 'light', kind: 'lamp', x: 32, y: 7, z: 20, radius: 160, color: '#f0a93a', intensity: 0.35, flicker: 0.04 },
    // the six dull doors (palettes.wheel.light.accent dull_doors: radius 64, 0.5); the boss view brightens them
    ...ARENA.DOORS.map((x, i) => ({ type: 'light', kind: 'door', id: `door${i}`, x: x / 16, y: 18.2, z: 10, radius: 64, color: '#c46f17', intensity: 0.35, flicker: 0.06 })),
  ],
  env: {
    palette: 'wheel',
    ambient: [0.22, 0.2, 0.26],
    voidColor: '#0e080a',
    fogColor: '#141832',
    fogAmt: [0, 0, 0, 0, 0, 0, 0, 0],
    fgColor: '#0e080a',
    parallax: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]],
    sun: { angle: 270, color: '#c4cad8', intensity: 0.7 },
    look: { sat: [1, 1, 1], shaftK: 0, dustK: 0 },   // the beam is painted (FAR0) and lit (the beam lights): no composite shaft wash over the wall
  },
  hooks: { bake: bakeArena, runtime: createArenaRuntime },
};
