// The Ford of Lamps (WORLD_BIBLE §4), first slice: the Shore of Waking, the Lamp Cloister and the
// Wheel Court, with the Descent Gate on the right edge. Room format v1, 88 x 34 tiles.
//
// Layout (x in tiles). Walkway top = row 30 (the camera rests there: view rows 11.5-34).
//    0-13  Shore of Waking   wet flagstones under a film, level with the quay (R4-fix: no kerb);
//                            spawns 'start' and 'shore'; Bo sits on the coping at x 14
//   14-20  quay              Yid the Mirror (x 16.5-19.5), the rope-lift shelf (one-way, row 27)
//   21-45  Lamp Cloister     niche wall (48 niches, 7 lit) on the back plane, Wen; gallery deck
//                            (one-way, row 23) reached from the shelf
//   46-77  Wheel Court       open to the far planes: the broken Wheel, the moon, Tsel's reed boat
//   72-77  Smithy stair      six one-way treads up to the gate wall (R4-fix); rack, mask wall, Kaal, anvil, forge
//   78-88  Descent Gate      gate wall, the Descent arch with the waterfall in it, the door 'descent' (right edge)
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
  if (y >= 31) return '~';                                            // mirror water under the quay
  // R4-fix (fresh-observer): ONE floor level from the Shore to the Descent. The Shore used to lie a tile lower and its
  // kerb at x 224 stopped a player holding Right dead, two seconds after the first spawn.
  if (y === 30) return '#';                                           // Shore + quay walkway
  if (y === 23 && x >= 22 && x <= 43) return '=';                     // cloister gallery
  if (y === 27 && x >= 18 && x <= 20) return '=';                     // rope-lift shelf
  // R5: the Rim Walk above the cloister (row 11, tiles 21-44) and the two hung ledges that climb to it from the gallery
  if (y === 11 && x >= 21 && x <= 44) return '=';
  if ((y === 19 && x >= 40 && x <= 43) || (y === 15 && x >= 30 && x <= 33)) return '=';
  // the Smithy stair: six one-way treads rising to the gate wall. One-way, so walking the quay never meets a riser
  // (16 px solid steps would be the kerb again); you jump up them and drop back through.
  if (x >= G.STAIR_C0 && x < G.STAIR_C0 + G.STAIR_N && y === 29 - (x - G.STAIR_C0)) return '=';
  return '.';
});

// back grid: only where a wall really stands (cloister, gate). The court and the Shore stay open.
const back = grid((x, y) => {
  if (x >= 21 && x <= 44 && y >= 19 && y <= 29) return 'B';
  if (x >= 78 && y >= 15 && y <= 29) return 'B';
  return '.';
});

/** One line per NPC for the dialogue box (R4). R5: the evolving lines live in src/game/hub/dialogue.js. */
export const HUB_LINES = Object.freeze({
  wen: { speaker: 'Wen the Lampwright', prompt: 'Speak', text: 'Forty-nine niches. Seven burn. Bring me what the dark gives you and I will light the rest.' },
  bo: { speaker: 'Bo', prompt: 'Speak', text: 'You came up out of the water again. I counted. Do you want to know the number?' },
  yid: { speaker: 'Yid, the Mirror', prompt: 'Look', text: 'You are looking for a face. You left it somewhere below. I kept the ledger.' },
  kaal: { speaker: 'Kaal the Smith', prompt: 'Speak', text: 'Pole. Iron foot. It will hold. Go.' },
  tsel: { speaker: 'Tsel the Ferryman', prompt: 'Speak', text: 'New one. I give you three days. Want in on it?' },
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
    { type: 'spawn', id: 'start', x: 8.5, y: 30 },
    { type: 'spawn', id: 'shore', x: 8.5, y: 30 },
    { type: 'door', id: 'descent', x: 87, y: 30, h: 3, side: 'right', to: { room: 'test', door: 'start' } },
    // talk zones (play.js reads triggers named npc:<id>) and the gate
    { type: 'trigger', id: 'npc:bo', x: 12.6, y: 27, w: 3, h: 3 },
    { type: 'trigger', id: 'npc:yid', x: 16.2, y: 26, w: 3.6, h: 4 },
    { type: 'trigger', id: 'npc:wen', x: 31.2, y: 27, w: 3.6, h: 3 },
    { type: 'trigger', id: 'gate', x: 85.1, y: 26, w: 2.6, h: 4 },   // the mouth of the Descent arch (clear of the forge)
    // R5 (HUB STATIONS): Tsel from the quay edge in front of his boat, the Rim Walk's alcoves. Kaal's zone
    // ({ id: 'npc:kaal', x: 79.2, y: 27, w: 3.2, h: 3 }) waits for the dialogue swap (play.js still reads scenes/lines.js,
    // which has no Kaal line: the prompt would be dead). Request filed: R5 HUB STATIONS -> SHELL / PLAY SCENE.
    { type: 'trigger', id: 'npc:tsel', x: 62.4, y: 27, w: 3.2, h: 3 },
    { type: 'trigger', id: 'npc:kaal', x: 79.2, y: 27, w: 3.2, h: 3 },   // INTEGRATOR R5: Kaal's station (the stations builder's spec; dialogue.js has his lines now)
    { type: 'trigger', id: 'station:rim', x: 22, y: 8, w: 22, h: 3 },
    // Lighting recipe (WORLD_BIBLE §4, DESIGN_LOCK palettes.hub). Every light has a painted emitter:
    // the moon (far plane), the niche lamps, the forge mouth, the gate lamp.
    // moon pools: silver-indigo point lights that add to the directional key on the court, the Shore and the gate
    { type: 'light', kind: 'moon', x: 59, y: 15, z: 90, radius: 460, color: '#c4cad8', intensity: 1.25 },
    { type: 'light', kind: 'moon', x: 7, y: 22, z: 70, radius: 300, color: '#c4cad8', intensity: 1.6 },
    { type: 'light', kind: 'moon', x: 80.5, y: 17.5, z: 60, radius: 230, color: '#c4cad8', intensity: 1.0 },
    // warm cloister fill (DESIGN_LOCK accent lamp_cloister, aggregated). R4-fix (blind-ab, style-hub C2): the two fills
    // no longer cast shadows and are a fifth as strong: the posts' fans cut the wall into hard warm and grey polygons
    // "unrelated to distance from each flame". Each burning niche now carries the wall around it (hub_hooks.js).
    { type: 'light', kind: 'lamp', x: 24.3, y: 27.2, z: 30, radius: 150, color: '#f0a93a', intensity: 0.22, flicker: 0.05 },
    { type: 'light', kind: 'lamp', x: 36.2, y: 27.2, z: 30, radius: 150, color: '#f0a93a', intensity: 0.22, flicker: 0.05 },
    // the niche light pooling on the quay stones (unshadowed, low: the lamps' ground bounce). Base strength 0.8: the
    // shell's light rig (scenes/light_rig.js, look.bounceK 1.75) lifts every 'bounce' light to the critic's 1.4 and
    // adds the rail's slat shadows; do not raise it here as well
    { type: 'light', kind: 'bounce', x: 27, y: 29.7, z: 9, radius: 104, color: '#f0a93a', intensity: 0.8 },
    { type: 'light', kind: 'bounce', x: 34, y: 29.7, z: 9, radius: 104, color: '#f0a93a', intensity: 0.8 },
    { type: 'light', kind: 'bounce', x: 41, y: 29.7, z: 9, radius: 104, color: '#f0a93a', intensity: 0.8 },
    // Kaal's forge: the hub's strongest warm source, in the forge mouth. R4-fix (style-hub P2): radius 160 -> 200 so it
    // reaches the quay top between the stair and the Descent
    { type: 'light', kind: 'forge', x: G.FORGE_X / 16, y: (G.FLOOR - 18) / 16, z: 18, radius: 200, color: '#f07020', intensity: 1.15, flicker: 0.25 },
    // the forge glow on the quay stones in front of the mouth (low, unshadowed)
    { type: 'light', kind: 'forgepool', x: (G.FORGE_X - 30) / 16, y: 29.7, z: 9, radius: 96, color: '#f07020', intensity: 1.1 },   // not kind 'bounce': the rig's rail slats do not belong under the forge
    // the 49th niche on the gate
    { type: 'light', kind: 'lamp', x: (G.GATE_X0 + 62) / 16, y: 365 / 16, z: 12, radius: 70, color: '#f0a93a', intensity: 0.9, flicker: 0.15 },
    // the lantern over the Descent arch: the threshold's own light (fresh-observer: the exit had none)
    { type: 'light', kind: 'lamp', x: (G.ARCH_X - 31) / 16, y: 420 / 16, z: 14, radius: 84, color: '#f0a93a', intensity: 1.0, flicker: 0.12 },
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
