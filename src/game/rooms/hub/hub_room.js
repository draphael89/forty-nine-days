// The Ford of Lamps (WORLD_BIBLE §4), first slice: the Shore of Waking, the Lamp Cloister and the
// Wheel Court, with the Descent Gate on the right edge. Room format v1, 88 x 34 tiles.
//
// Layout (x in tiles). Walkway top = row 30 (the camera rests there: view rows 11.5-34).
//    0-13  Shore of Waking   flooded floor one tile down (row 31) under 4 px of mirror water;
//                            spawns 'start' and 'shore'; the pool rim is the step up at x 14 (Bo)
//   14-20  quay              Yid the Mirror (x 16.5-19.5), the rope-lift shelf (one-way, row 27)
//   21-45  Lamp Cloister     niche wall (48 niches, 7 lit) on the back plane, Wen; gallery deck
//                            (one-way, row 23) reached from the shelf
//   46-77  Wheel Court       open to the far planes: the broken Wheel, the moon, Tsel's reed boat
//   78-88  Descent Gate      gate wall, waterfall into the floor, the door 'descent' (right edge)
//
// The room carries `hooks` (docs/contract-requests.md, R4 HUB -> SHELL): hooks.bake repaints every
// layer with the hub painters (src/game/art/hub/**), hooks.runtime runs flames, pennants, mist, the
// waterfall, the boat and the NPC bodies. Without the hooks the room still parses, validates and
// boots with the default tile painters. DOM-free (data + hook references). Owner: HUB (R4).

import { dressHub, createHubRuntime } from './hub_hooks.js';
import { G } from '../../art/hub/kit.js';

const W = G.W, H = G.H;
/** @param {(x: number, y: number) => string} f */
const grid = (f) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => f(x, y)).join(''));

const tiles = grid((x, y) => {
  if (x <= 1 && y >= 22) return '#';                                  // left ruin
  if (y >= 31) return x < 14 ? '#' : '~';                             // Shore floor / mirror water under the quay
  if (y === 30) return x >= 14 ? '#' : '.';                           // quay walkway
  if (x >= 85 && y >= 20 && y <= 26) return '#';                      // gate lintel above the Descent
  if (y === 23 && x >= 22 && x <= 43) return '=';                     // cloister gallery
  if (y === 27 && x >= 18 && x <= 20) return '=';                     // rope-lift shelf
  return '.';
});

// back grid: only where a wall really stands (cloister, gate). The court and the Shore stay open.
const back = grid((x, y) => {
  if (x >= 21 && x <= 44 && y >= 19 && y <= 29) return 'B';
  if (x >= 78 && y >= 15 && y <= 29) return 'B';
  return '.';
});

/** One line per NPC for the dialogue box (HUD builder: merge into scenes/lines.js). */
export const HUB_LINES = Object.freeze({
  wen: { speaker: 'Wen the Lampwright', prompt: 'Speak', text: 'Forty-nine niches. Seven burn. Bring me what the dark gives you and I will light the rest.' },
  bo: { speaker: 'Bo', prompt: 'Speak', text: 'You came up out of the water again. I counted. Do you want to know the number?' },
  yid: { speaker: 'Yid, the Mirror', prompt: 'Look', text: 'You are looking for a face. You left it somewhere below. I kept the ledger.' },
});

/** NPC stations (feet, world px) for the runtime and for whoever draws prompts. */
export const HUB_NPCS = Object.freeze([
  { id: 'bo', x: 14 * 16 + 9, y: G.FLOOR - 3 },                      // sits on the pool rim
  { id: 'yid', x: 18 * 16, y: G.FLOOR },
  { id: 'wen', x: 33 * 16, y: G.FLOOR },
]);

export default {
  format: 1,
  id: 'hub',
  realm: 'hub',
  kind: 'rest',
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '~': { kind: 'solid', mat: 'water' },
    '=': { kind: 'oneway', mat: 'wood' },
    'B': { kind: 'solid', mat: 'backwall' },
  },
  tiles,
  back,
  markers: [
    { type: 'spawn', id: 'start', x: 8.5, y: 31 },
    { type: 'spawn', id: 'shore', x: 8.5, y: 31 },
    { type: 'door', id: 'descent', x: 87, y: 30, h: 3, side: 'right', to: { room: 'test', door: 'start' } },
    // talk zones (play.js reads triggers named npc:<id>) and the gate
    { type: 'trigger', id: 'npc:bo', x: 12.6, y: 27, w: 3, h: 3 },
    { type: 'trigger', id: 'npc:yid', x: 16.2, y: 26, w: 3.6, h: 4 },
    { type: 'trigger', id: 'npc:wen', x: 31.2, y: 27, w: 3.6, h: 3 },
    { type: 'trigger', id: 'gate', x: 84, y: 26, w: 3, h: 4 },
    // Lighting recipe (WORLD_BIBLE §4, DESIGN_LOCK palettes.hub). Every light has a painted emitter:
    // the moon (far plane), the niche lamps, the forge mouth, the gate lamp.
    // moon pools: silver-indigo point lights that add to the directional key on the court, the Shore and the gate
    { type: 'light', kind: 'moon', x: 59, y: 15, z: 90, radius: 460, color: '#c4cad8', intensity: 1.25 },
    { type: 'light', kind: 'moon', x: 7, y: 22, z: 70, radius: 300, color: '#c4cad8', intensity: 1.6 },
    { type: 'light', kind: 'moon', x: 80.5, y: 17.5, z: 60, radius: 230, color: '#c4cad8', intensity: 1.0 },
    // warm cloister fill: the aggregated area light for the niches, split in two so the wall is even
    // both sit mid-bay, clear of the play-plane posts, and cast: the posts' shadows fan across the lamp wall
    { type: 'light', kind: 'lamp', x: 24.3, y: 27.2, z: 30, radius: 180, color: '#f0a93a', intensity: 1.25, flicker: 0.05, castsShadow: true },
    { type: 'light', kind: 'lamp', x: 36.2, y: 27.2, z: 30, radius: 180, color: '#f0a93a', intensity: 1.25, flicker: 0.05, castsShadow: true },
    { type: 'light', kind: 'lamp', x: 31, y: 20.4, z: 22, radius: 110, color: '#f0a93a', intensity: 0.6, flicker: 0.05 },
    // the niche light pooling on the quay stones (unshadowed, low: the lamps' ground bounce)
    { type: 'light', kind: 'bounce', x: 27, y: 29.7, z: 9, radius: 96, color: '#f0a93a', intensity: 0.8 },
    { type: 'light', kind: 'bounce', x: 34, y: 29.7, z: 9, radius: 96, color: '#f0a93a', intensity: 0.8 },
    { type: 'light', kind: 'bounce', x: 41, y: 29.7, z: 9, radius: 96, color: '#f0a93a', intensity: 0.8 },
    // forge accent: the hub's strongest warm source
    { type: 'light', kind: 'forge', x: 81.9, y: 28.9, z: 16, radius: 160, color: '#f07020', intensity: 1.0, flicker: 0.25 },
    // the 49th niche on the gate
    { type: 'light', kind: 'lamp', x: 80, y: 24.1, z: 12, radius: 70, color: '#f0a93a', intensity: 0.9, flicker: 0.15 },
  ],
  env: {
    palette: 'hub',
    // moonlit indigo ambient (no blind-A/B verdict): enough that unlit masonry sits on wet_stone 0-1
    // instead of crushing to one value, low enough that the lamp pools and the moon pool carry the frame
    ambient: [0.3, 0.33, 0.46],
    // far planes are painted at final palette values (kit.js UNLIT_FAR): no fog mixing on them
    fogAmt: [0, 0, 0, 0.04, 0, 0, 0, 0.8],
    fogColor: '#434c5e',
    voidColor: '#141832',
    fgColor: '#0b0c1a',
    parallax: [[0.1, 0.1], [0.25, 0.25], [0.5, 0.5], [1, 1], [1, 1], [1, 1], [1, 1], [1.3, 1.3]],
    // The moon key is the recipe's directional key (DESIGN_LOCK palettes.hub.light.key, angle 200): it lights
    // the masonry and throws the gate lintel's and the cloister's shadows. Over an unroofed court the
    // composite would also add shaft bands and dust dots to the whole sky (out/hub/courtsun-end-final.png),
    // so this room turns those two off (RENDER R4 per-room look). The far planes are painted at final
    // values, lighter and greyer with distance, so the far saturation squash is off here too.
    look: { sat: [1, 1, 1], shaftK: 0, dustK: 0, waterDark: 0, waterDeep: 0.25, bounceK: 1 },
    water: { tint: '#556394', ring: '#939cb2' },
  },
  /** mirror-water surface line (world y) for the renderer's reflection pass */
  water: { y: G.WATER_Y },
  hooks: { bake: dressHub, runtime: createHubRuntime, npcs: true },
};
