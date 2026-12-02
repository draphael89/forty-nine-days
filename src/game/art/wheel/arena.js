// The Hub of the Wheel (day 49 arena, WORLD_BIBLE §7; refs/locked/S1-hub-of-the-wheel_game.png, S3-wheel).
// "The Ford seen from inside the Wheel": a flat-on stage, 40 x 23 tiles, camera locked.
//   FAR0  the Wheel behind everything: wheel_lacquer night, the SIX spokes (D10) as vermilion wedges fanning down
//         from the hub at the top of the cold beam toward the six floor lanes (the Spoke Slam lights them)
//   FAR1  the Wheel-Holder's vast stone fingers gripping the rim beam (nothing more of it is ever seen), the lamp
//         ledge (every lamp the soul lit in the hub burns here at once) and the twelve Rim alcoves with their
//         dioramas (the twelve Links), a cornice under them
//   BACK  the wall of six dull rebirth doors (S3-wheel #1/#2), lamplit stone, amber spill on the floor line
//   PLAY  the disc: an edge-on band with a 1 px lit lip, a gold inlay course and a grille front face, side steps
//   FG    chains down both edges and the near-black corners (8-15 % of the frame, LOCK 5.3)
// Far planes are painted UNLIT at final palette values (large calm masses, LOCK 1.2); the wall and the disc are
// lit materials. Colours come only from DESIGN_LOCK palettes.wheel (+ hero / ui). No outlines on environment art.
// DOM-free, bake time, seeded by position. Owner: HUB + FINALE builder (R5).

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, rand01 } from '../../../engine/core/rng.js';
import { ARENA as A, SPOKES } from '../../bosses/knot/data.js';

export const W = A.W, H = A.H, FLOOR = A.FLOOR;
const U = MAT.FG_SILHOUETTE;                 // the unlit "far" material (kit.js UNLIT_FAR in the hub)
export const C = Object.freeze({
  lac: RAMPS['wheel.wheel_lacquer'],         // #0e080a #1c1014 #2e1a20 #44262e
  ver: RAMPS['wheel.spoke_vermilion'],       // #4a1208 #8a2410 #c8301a #e86a3a
  gold: RAMPS['wheel.antique_gold'],         // #2e2008 #5e4210 #9a7018 #d4a62e #ffe27a
  lamp: RAMPS['wheel.butter_lamp'],          // #3a1d08 #7a3c0c #c46f17 #f0a93a #ffe08a
  sky: RAMPS['wheel.night_indigo'],          // #0b0c1a #141832 #22284a #363f6b #556394
  mist: RAMPS['wheel.mist_silver'],          // #2a3040 #434c5e #66708a #939cb2 #c4cad8
  warm: RAMPS['wheel.lamplit_stone'],        // #2a2220 #3e3029 #534137 #6f5641 #90704d
  mauve: RAMPS['wheel.knot_mauve'],
  water: RAMPS['wheel.mirror_water'],
  iron: RAMPS['hero.implement_iron'],
});

/** Layout (world px). The camera is locked on the whole room; the view shows y 8..368. */
export const L = Object.freeze({
  HUB: Object.freeze([A.HUB_X, A.HUB_Y]),       // where the six spokes meet (behind the top of the beam)
  BEAM_X0: 268, BEAM_X1: 372,                   // the cold beam at the floor (it widens from ~20 px at the hub)
  FINGER_Y: 74,                                 // the rim beam the fingers grip (top of)
  LEDGE_Y: 118,                                 // lamp ledge top
  ALC_Y0: 126, ALC_Y1: 186, ALC_W: 40, ALC_PITCH: 50, ALC_X0: 23,   // twelve alcoves
  CORNICE_Y: 190,
  DOOR_TOP: FLOOR - A.DOOR_H,                   // 226
});
/** the twelve alcoves' left edges, in rim order (link 1 at the left) */
export const ALCOVES = Object.freeze(Array.from({ length: 12 }, (_, i) => L.ALC_X0 + i * L.ALC_PITCH));
/** lamp positions on the ledge: [x, flame base y]; 49 places, the hub's lit count burns */
export const LEDGE_LAMPS = Object.freeze(Array.from({ length: 49 }, (_, i) => Object.freeze([14 + Math.round(i * (612 / 48)), L.LEDGE_Y - 3])));

const inBeam = (x, y) => { const t = Math.max(0, (y - 40) / (FLOOR - 40)); const hw = 10 + t * ((L.BEAM_X1 - L.BEAM_X0) / 2 - 10); return Math.abs(x + 0.5 - A.HUB_X) < hw; };

/**
 * The cold beam passes IN FRONT of the rim and the wall (it is air, not a far plane): inside its cone the painted
 * pixels are re-keyed onto mist_silver by their own value, so the structure still reads through a pale haze; the core
 * one step lighter than the edge. Calm steps, no per-pixel dither.
 */
export function hazeBeam(b) {
  const lum = (c) => 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
  for (let y = 0; y < FLOOR; y++) for (let x = L.BEAM_X0 - 40; x < L.BEAM_X1 + 40; x++) {
    if (!inBeam(x, y) || !b.covered(x, y)) continue;
    const t = Math.max(0, (y - 40) / (FLOOR - 40)), hw = 10 + t * ((L.BEAM_X1 - L.BEAM_X0) / 2 - 10), e = 1 - Math.abs(x + 0.5 - A.HUB_X) / hw;
    const l = lum(b.colorAt(x, y)), core = e > 0.45 ? 1 : 0;
    const c = l > 90 ? C.mist[3 + (core && l > 130 ? 1 : 0) - (core ? 0 : 1)] : l > 40 ? C.mist[1 + core] : C.mist[core];
    b.set(x, y, c, b.materialAt(x, y), 0, 0);
  }
  return b;
}

// ------------------------------------------------------------------------------------------------ FAR0
/** the Wheel behind: lacquer night and the six spokes fanning down to the six lanes */
export function paintBackdrop(seed) {
  const b = new PixelBuf(W, H, U), K = C.lac;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // calm banks: darkest at the top corners, one step up toward the hub's glow (clustered, never flecked)
    const d = Math.hypot((x - A.HUB_X) * 0.7, y - A.HUB_Y) + (fbm(seed + 1, x, y, 48, 2) - 0.5) * 40;
    b.set(x, y, d < 120 ? K[2] : d < 230 ? K[1] : y < 150 ? C.sky[1] : C.sky[0], U, 0, 0);
  }
  // six spokes: each a wedge from the hub toward its lane's floor centre, 6 px wide at the hub, 34 px at the floor;
  // body vermilion 0, a lit edge (vermilion 1) on the beam side, a dark seam (lacquer 1) on the far side
  const [hx, hy] = L.HUB;
  for (let i = 0; i < SPOKES; i++) {
    const tx = (A.LANES[i][0] + A.LANES[i][1]) / 2, ty = FLOOR, len = Math.hypot(tx - hx, ty - hy), ux = (tx - hx) / len, uy = (ty - hy) / len;
    const side = tx < hx ? 1 : -1;            // which edge faces the beam
    for (let s = 14; s < len; s++) {
      const half = 3 + (s / len) * 14, cx = hx + ux * s, cy = hy + uy * s;
      for (let k = -Math.ceil(half); k <= Math.ceil(half); k++) {
        const x = Math.round(cx - uy * k), y = Math.round(cy + ux * k);
        if (!b.inside(x, y) || inBeam(x, y)) continue;
        const edge = half - Math.abs(k);
        const c = edge < 1.2 ? (Math.sign(k) === side ? C.ver[1] : K[1]) : (fbm(seed + 2 + i, x, y, 14, 2) > 0.7 ? C.ver[1] : C.ver[0]);
        b.set(x, y, c, U, 0, 0);
      }
    }
  }
  // the hub itself: a lacquer disc with a gold ring, half lost in the beam
  for (let y = hy - 22; y <= hy + 22; y++) for (let x = hx - 22; x <= hx + 22; x++) {
    const d = Math.hypot(x + 0.5 - hx, y + 0.5 - hy);
    if (d < 22) b.set(x, y, d > 19 ? C.gold[1] : d > 17 ? K[3] : K[2], U, 0, 0);
  }
  // the cold beam: a column of mist from the top, widening to the floor, three calm steps (no dither on the body)
  for (let y = 0; y < FLOOR; y++) for (let x = L.BEAM_X0 - 40; x < L.BEAM_X1 + 40; x++) {
    if (!inBeam(x, y)) continue;
    const t = Math.max(0, (y - 40) / (FLOOR - 40)), hw = 10 + t * ((L.BEAM_X1 - L.BEAM_X0) / 2 - 10), e = 1 - Math.abs(x + 0.5 - A.HUB_X) / hw;
    const n = fbm(seed + 9, x * 3, y, 30, 2);
    b.set(x, y, e > 0.62 + n * 0.1 ? C.mist[3] : e > 0.3 ? C.mist[2] : C.mist[1], U, 0, 0);
  }
  return b;
}

// ------------------------------------------------------------------------------------------------ FAR1
/**
 * The fingers, the lamp ledge and the twelve Rim alcoves.
 * @param {number} seed @param {{ links?: number }} [o] links: 12-bit mask of Links cut (lit dioramas burn brighter)
 */
export function paintRim(seed, o = {}) {
  const b = new PixelBuf(W, H, U), links = o.links ?? 0;
  const st = (x, y, c) => { if (!inBeam(x, y) || y > L.FINGER_Y + 14) b.set(x, y, c, U, 0, 0); };
  // ---- the rim beam: a stone lintel the width of the room, cool-lit top edge from the beam
  for (let y = L.FINGER_Y; y < L.FINGER_Y + 16; y++) for (let x = 0; x < W; x++) {
    const n = fbm(seed + 1, x, y * 2, 22, 2);
    const c = y === L.FINGER_Y ? C.mist[1] : y > L.FINGER_Y + 12 ? C.lac[0] : n > 0.66 ? C.warm[1] : C.warm[0];
    st(x, y, (x % 64 === 5 && y > L.FINGER_Y) ? C.lac[0] : c);
  }
  // ---- the Wheel-Holder's fingers: two hands of four, gripping over the beam from above (S3-wheel #7, S1 top)
  const finger = (fx, w, len, bend) => {
    for (let y = 0; y < L.FINGER_Y + len; y++) {
      const t = y / (L.FINGER_Y + len), cx = fx + Math.sin(t * Math.PI) * bend, hw = w / 2 - (y > L.FINGER_Y + len - 8 ? (y - (L.FINGER_Y + len - 8)) * 0.6 : 0);
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        if (x < 0 || x >= W) continue;
        const u = (x - (cx - hw)) / (2 * hw);
        // knuckle creases every ~26 px, a cool rim on the beam side, the body in two warm-dark steps
        const crease = Math.abs(((y + fx) % 26) - 13) < 1 && u > 0.2 && u < 0.8;
        const lit = (fx < A.HUB_X ? u > 0.82 : u < 0.18);
        st(x, y, crease ? C.sky[0] : lit ? C.mist[2] : u > 0.55 ? C.sky[1] : C.mist[0]);
      }
      // the nail: a paler cap at the tip
      if (y > L.FINGER_Y + len - 9 && y < L.FINGER_Y + len - 2) for (let x = Math.round(cx - hw * 0.5); x <= Math.round(cx + hw * 0.5); x++) st(x, y, C.mist[1]);
    }
  };
  for (const [fx, w, len, bend] of [[92, 26, 26, 4], [128, 28, 32, 3], [164, 28, 30, 2], [198, 24, 22, 2], [442, 24, 22, -2], [476, 28, 30, -2], [512, 28, 32, -3], [548, 26, 26, -4]]) finger(fx, w, len, bend);
  // ---- lamp ledge (lacquer shelf with a gold lip); the lamps themselves are runtime flames + baked cups
  for (let y = L.LEDGE_Y; y < L.LEDGE_Y + 6; y++) for (let x = 0; x < W; x++) b.set(x, y, y === L.LEDGE_Y ? C.gold[2] : y === L.LEDGE_Y + 1 ? C.gold[1] : C.lac[1], U, 0, 0);
  for (const [lx] of LEDGE_LAMPS) { b.set(lx - 1, L.LEDGE_Y - 1, C.gold[1], U, 0, 0); b.set(lx, L.LEDGE_Y - 1, C.gold[2], U, 0, 0); b.set(lx + 1, L.LEDGE_Y - 1, C.gold[1], U, 0, 0); b.set(lx, L.LEDGE_Y - 2, C.lamp[0], U, 0, 0); }
  // ---- the alcove row: twelve arched niches on a lacquer wall, a diorama in each (S3-wheel #5/#6)
  for (let y = L.LEDGE_Y + 6; y < L.CORNICE_Y + 8; y++) for (let x = 0; x < W; x++) b.set(x, y, y >= L.CORNICE_Y ? (y === L.CORNICE_Y ? C.gold[1] : C.lac[1]) : (fbm(seed + 3, x, y, 26, 2) > 0.64 ? C.warm[1] : C.warm[0]), U, 0, 0);
  ALCOVES.forEach((ax, i) => alcove(b, ax, i, ((links >> i) & 1) === 1, seed));
  return hazeBeam(b);
}

/** one alcove: 40 x 60, arch of radius 20, a 2 px gold surround, the recess glowing amber, its diorama silhouette */
function alcove(b, x0, i, lit, seed) {
  const w = L.ALC_W, y0 = L.ALC_Y0, y1 = L.ALC_Y1, cx = x0 + w / 2, r = w / 2;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x0 + w; x++) {
    const ay = y - (y0 + r), d = ay < 0 ? Math.hypot(x + 0.5 - cx, ay) : Math.abs(x + 0.5 - cx);
    if (d > r) continue;
    if (d > r - 2 || y >= y1 - 2) { b.set(x, y, y >= y1 - 2 ? C.gold[1] : (x < cx ? C.gold[2] : C.gold[1]), U, 0, 0); continue; }
    // recess: amber falling off from the bottom (where the lamp sits) to dark at the crown
    const f = (y - y0) / (y1 - y0);
    const c = lit ? (f > 0.8 ? C.lamp[1] : f > 0.55 ? C.lamp[0] : C.lac[1]) : (f > 0.75 ? C.lac[2] : f > 0.4 ? C.lac[1] : C.sky[0]);
    b.set(x, y, c, U, 0, lit && f > 0.8 ? 30 : 0);
  }
  // the diorama: a small silhouette on the recess floor (lacquer 0 cut-outs read against the amber)
  const D = DIORAMAS[i], gx = Math.round(cx - D[0].length / 2), gy = y1 - 3 - D.length;
  for (let j = 0; j < D.length; j++) for (let k = 0; k < D[j].length; k++) if (D[j][k] === '#') b.set(gx + k, gy + j, lit ? C.mist[3] : C.mist[1], U, 0, 0); else if (D[j][k] === 'o') b.set(gx + k, gy + j, lit ? C.gold[3] : C.gold[1], U, 0, lit ? 60 : 0);
  void seed; void rand01;
}

/** the twelve Links as 18 px silhouettes (WORLD_BIBLE §9.5 images; drawn as plain figures, no sacred object) */
export const DIORAMAS = Object.freeze([
  // 1 a blind person with a staff
  ['....##......', '....##......', '...####.....', '..######....', '..#.###..#..', '....###.#...', '....###.#...', '...#..##....', '...#...#....', '..##...##...'],
  // 2 a potter at the wheel
  ['..##........', '..##........', '.####..##...', '.#####.##...', '..###.####..', '..###.####..', '.#####.##...', '#######oo#..', '..#..#.##...', '.##..########'],
  // 3 a monkey in a tree
  ['#####.....##', '..####..####', '...#..####..', '...#.#.##...', '...##..#....', '...#...##...', '...#..#.#...', '...#........', '...#........', '..###.......'],
  // 4 people in a boat
  ['...#....#...', '..##...##...', '..##.#.##...', '.###.#.###..', '.##..#..##..', '############', '.##########.', '..########..', '............', '............'],
  // 5 a house with six windows
  ['.....##.....', '...######...', '.##########.', '############', '#o#o#o#o#o##', '############', '#o##########', '############', '############', '############'],
  // 6 an embracing couple
  ['..##..##....', '..##..##....', '.########...', '.########...', '..######....', '..######....', '..##..##....', '..##..##....', '..#....#....', '.##....##...'],
  // 7 an arrow in the eye
  ['....##.....#', '...####..#..', '...##.#.#...', '....##.#....', '...####.....', '..######....', '..#.##.#....', '....##......', '...#..#.....', '..##..##....'],
  // 8 a drinker
  ['...##.......', '...###.##...', '..####.##...', '..#####o#...', '..####.##...', '...###......', '...###......', '..#..#......', '..#...#.....', '.##...##....'],
  // 9 a fruit-picker in a tree
  ['.####o###...', '###o######..', '..##.#.o#...', '....##......', '...####.....', '...####.....', '....##......', '...#..#.....', '...#..#.....', '..##..##....'],
  // 10 a heavy figure carrying a child not yet born
  ['....##......', '....##......', '...####.....', '..######....', '..#######...', '..#######...', '...#####....', '...#...#....', '...#...#....', '..##...##...'],
  // 11 a birth: a small figure and a string of beads
  ['............', '....##......', '...####.....', '...#..#.....', '...####.....', '..o.##.o....', '.o..##..o...', 'o..#..#..o..', '.o.......o..', '..ooooooo...'],
  // 12 a body carried on a plank by two
  ['.##......##.', '.##......##.', '####....####', '############', '.##.####.##.', '.##......##.', '.##......##.', '.#.#....#.#.', '.#.#....#.#.', '##.##..##.##'],
]);

// ------------------------------------------------------------------------------------------------ BACK
/** the wall of six dull rebirth doors (lit stone; the doorways' interiors glow dull amber) */
export function paintDoorWall(seed) {
  const b = new PixelBuf(W, H, MAT.STONE);
  const y0 = L.CORNICE_Y + 8;
  // stone courses: big calm blocks on lamplit_stone 0-1 (one ramp, clustered variation), joints lacquer 1
  for (let y = y0; y < FLOOR; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor((y - y0) / 18), off = (row & 1) * 22, bx = Math.floor((x + off) / 44);
    const joint = (y - y0) % 18 === 17 || (x + off) % 44 === 43;
    const tone = rand01(seed + 4, bx, row) > 0.72 ? 1 : 0;
    const n = fbm(seed + 5, x, y, 16, 2);
    b.set(x, y, joint ? C.lac[1] : n > 0.7 ? C.warm[tone + 1] : C.warm[tone], MAT.STONE, joint ? 0 : 4, 0);
  }
  // pilasters between doors: one step lighter faces with a dark side, a gold capital
  for (let i = 0; i <= 6; i++) {
    const px = i === 0 ? 46 : i === 6 ? 578 : Math.round((A.DOORS[i - 1] + A.DOORS[i]) / 2) - 8;
    for (let y = y0 + 6; y < FLOOR; y++) for (let x = px; x < px + 16; x++) b.set(x, y, x < px + 2 ? C.lac[1] : x > px + 13 ? C.warm[0] : C.warm[2], MAT.STONE, 8, 0);
    for (let x = px - 2; x < px + 18; x++) { b.set(x, y0 + 4, C.gold[2], MAT.FIXTURE, 9, 0); b.set(x, y0 + 5, C.gold[1], MAT.FIXTURE, 9, 0); }
  }
  // the doors (S1-hub-of-the-wheel: tall rectangular openings in a stone frame; S3-wheel #1 dull): a 3 px frame
  // (lit stone on the beam side, a gold sill), the opening dark at the top and dull amber at the threshold
  for (const dx of A.DOORS) {
    const x0 = dx - A.DOOR_W / 2, top = L.DOOR_TOP;
    for (let y = top - 4; y < FLOOR; y++) for (let x = x0 - 4; x < x0 + A.DOOR_W + 4; x++) {
      const inside = x >= x0 && x < x0 + A.DOOR_W && y >= top;
      if (!inside) { const lit = dx < A.HUB_X ? x >= x0 + A.DOOR_W : x < x0; b.set(x, y, y < top - 2 ? C.gold[1] : lit ? C.warm[3] : C.warm[1], MAT.STONE, 9, 0); continue; }
      const f = (y - top) / (FLOOR - top);
      b.set(x, y, f > 0.86 ? C.lamp[1] : f > 0.62 ? C.lamp[0] : f > 0.3 ? C.lac[1] : C.lac[0], MAT.BACKWALL, 0, f > 0.86 ? 20 : 0);
    }
  }
  b.deriveNormals({ strength: 0.4 });
  return hazeBeam(b);
}

// ------------------------------------------------------------------------------------------------ PLAY
/** the disc: an edge-on band (LOCK 5.1: a flat top line, a 1-2 px lip), gold inlay, a grille face; side steps */
export function paintDisc(seed) {
  const b = new PixelBuf(W, H, MAT.METAL);
  for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) {
    const onDisc = x >= A.X0 && x < A.X1, dy = y - FLOOR;
    let c, m = MAT.METAL, h = 6;
    if (dy === 0) c = onDisc ? C.gold[3] : C.warm[2];                 // the lit lip
    else if (dy === 1) c = onDisc ? C.gold[1] : C.warm[1];
    else if (dy < 6) c = onDisc ? C.lac[2] : C.warm[0];
    else if (dy === 6 || dy === 7) c = onDisc ? C.gold[2] : C.lac[1]; // inlay course
    else if (onDisc && dy < 40) { const bar = (x - A.X0) % 14; c = bar < 2 ? C.lac[0] : bar === 2 ? C.gold[0] : C.lac[1]; h = bar < 2 ? 2 : 6; }
    else c = dy > 52 ? C.lac[0] : C.lac[1];
    b.set(x, y, c, onDisc ? m : MAT.STONE, h, 0);
  }
  // side steps (the reference's stair flanks): three edge-on treads down to the room edges
  for (const side of [-1, 1]) for (let s = 0; s < 3; s++) {
    const x0 = side < 0 ? 0 : A.X1 + 12 + s * 0, w = A.X0 - 12 * s - 4;
    const y = FLOOR - 6 + s * 6;
    for (let x = 0; x < w - 8; x++) { const xx = side < 0 ? x : W - 1 - x; b.set(xx, y, C.warm[2], MAT.STONE, 4, 0); b.set(xx, y + 1, C.warm[1], MAT.STONE, 4, 0); for (let k = 2; k < 6; k++) b.set(xx, y + k, C.warm[0], MAT.STONE, 3, 0); }
    void x0;
  }
  b.deriveNormals({ strength: 0.5 });
  void seed;
  return b;
}

// ------------------------------------------------------------------------------------------------ FG
/** chains at both edges and the near-black corners */
export function paintFrame(seed) {
  const b = new PixelBuf(W, H, U), ink = C.lac[0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = Math.min(x, W - 1 - x), n = (fbm(seed + 7, x, y, 20, 2) - 0.5) * 10;
    if (e + n < 12 - (y > 300 ? 0 : 6) || (y < 14 + n && (x < 120 || x > 520)) || y > H - 8 + n * 0.3) b.set(x, y, ink, U, 0, 0);
  }
  for (const cx of [26, 613]) for (let y = 0; y < 270; y++) {
    const link = y % 8;
    if (link < 5) { b.set(cx, y, link === 0 ? C.iron[1] : ink, U, 0, 0); b.set(cx + 1, y, ink, U, 0, 0); }
    else { b.set(cx - 1, y, ink, U, 0, 0); b.set(cx + 2, y, ink, U, 0, 0); }
  }
  return b;
}
