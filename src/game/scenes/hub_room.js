// PLACEHOLDER hub room for the SHELL's hub scene: a small Ford of Lamps (60 x 24 tiles, room format
// v1) so the scene flow title -> hub -> descent -> rooms -> death -> rebirth runs end to end.
// The real hub (WORLD_BIBLE §4: 120 x 34 tiles, Wheel Court, Lamp Cloister, Smithy) is the
// INTEGRATOR's src/game/rooms/** work; when ROOMS has 'hub', the hub scene uses that instead.
//
// Layout (left to right): the Shore of Waking (raised quay, Bo, the resurfacing pool), the Lamp
// Cloister (a one-way balcony, Wen), the open Wheel Court (a round window in the back wall to the
// far plane), then steps down to the Descent Gate, a door on the right edge into day 1.
//
// Owner: SHELL. DOM-free (data only).

const W = 60, H = 24;
/** @param {(x: number, y: number) => string} f */
const grid = (f) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(x, y)).join(''));

const tiles = grid((x, y) => {
  if (y <= 1 || y >= 21) return '#';
  if (x >= W - 2 && y >= 18 && y <= 20) return '.';                 // the Descent Gate opening
  if (x <= 1 || x >= W - 2) return '#';
  if (y >= 19 && x >= 2 && x <= 11) return '#';                       // the Shore quay (2 tiles high)
  if (y === 20 && x >= 52 && x <= 57) return '#';                     // steps to the gate
  if (y === 15 && x >= 18 && x <= 32) return '=';                     // cloister balcony (one-way)
  if (y === 18 && x === 6) return 'P';                                // spawn on the quay
  return '.';
});

const back = grid((x, y) => {
  if (y < 2 || y > 20 || x < 2 || x > W - 3) return '.';
  const dx = x - 42.5, dy = y - 8;
  if (dx * dx + dy * dy < 22) return '.';                             // the Wheel window (far plane shows)
  if (x >= 34 && x <= 51 && y <= 3) return '.';                       // broken roof over the court
  return 'B';
});

export default {
  format: 1,
  id: 'hub',
  realm: 'hub',
  kind: 'rest',
  placeholder: true,
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    'B': { kind: 'solid', mat: 'backwall' },
    'P': { mark: 'spawn', id: 'start' },
  },
  tiles,
  back,
  markers: [
    { type: 'spawn', id: 'shore', x: 6.5, y: 19 },
    // warm lamp niches (torch kind paints its sconce + flame) and one cool moon light
    { type: 'light', kind: 'torch', x: 3.5, y: 16.5, z: 20, radius: 110, color: '#f0a93a', intensity: 1.3, flicker: 0.12 },
    { type: 'light', kind: 'torch', x: 19.5, y: 13, z: 20, radius: 120, color: '#f0a93a', intensity: 1.4, flicker: 0.15 },
    { type: 'light', kind: 'torch', x: 31.5, y: 13, z: 20, radius: 120, color: '#f0a93a', intensity: 1.4, flicker: 0.15 },
    { type: 'light', kind: 'torch', x: 25.5, y: 18.5, z: 20, radius: 90, color: '#c46f17', intensity: 1.1, flicker: 0.2 },
    { type: 'light', kind: 'point', x: 42.5, y: 6, z: 60, radius: 260, color: '#939cb2', intensity: 0.9, flicker: 0 },
    { type: 'light', kind: 'torch', x: 55.5, y: 17.5, z: 20, radius: 110, color: '#f0a93a', intensity: 1.2, flicker: 0.12 },
    // talk zones (the hub scene reads triggers named npc:<id>) and the gate
    { type: 'trigger', id: 'npc:bo', x: 8, y: 16, w: 3, h: 3 },
    { type: 'trigger', id: 'npc:wen', x: 24, y: 18, w: 4, h: 3 },
    { type: 'trigger', id: 'gate', x: 56, y: 17, w: 2, h: 4 },
    { type: 'door', id: 'descent', x: 59, y: 21, h: 3, side: 'right', to: { room: 'test', door: 'start' } },
  ],
  env: {
    palette: 'hub',
    // placeholder ambient (no blind-A/B verdict): moonlit indigo, darker than the test room
    ambient: [0.3, 0.32, 0.46],
  },
};
