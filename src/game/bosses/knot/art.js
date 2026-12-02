// The Knot's figures, painted in code to refs/locked/S7-knot.png (crops #1-#6; S7-knot.crops.txt):
//   rooster, snake, pig   the P1 poison forms, 56 px (DESIGN_LOCK size_px.poison_forms): run x4, wind-up, attack,
//                         recover, hurt, stagger. The rooster is red-brown with a gold hackle and a dark sickle tail
//                         (#1); the snake is split lengthwise, an indigo back and an orange belly (#2); the pig is
//                         mauve with ochre patches and bristles, wilted garland scraps (#3)
//   ring                  the P2 ring-beast, 160 px across (#4): the rooster bites the snake's tail, the snake's open
//                         jaws come round at the lower left, the pig grips the snake at the lower right. Twelve
//                         painted rotation steps (the ring turns one step at a time); P3 variants in which each
//                         released segment has gone to pearl light
//   light                 the three small animals of light the Knot falls apart into (#5, #6), pearl
//   echo, reflection      the soul's own figure from the hero rig (heroStill), recoloured: an Echo is indigo and
//                         mist with the soul's cyan eyes (DESIGN_LOCK reserved_hues: "the Echo's eyes"); the
//                         Reflection is the hero's negative, cyan on ink (WORLD_BIBLE §3)
// Teaching symbols, never deities (WORLD_BIBLE §13 rule 6): painted as plain animals.
// Technique: the enemy builder's Fig kit (src/game/enemies/art/paint.js: banded balls, limbs and polygons with
// height and normals, inner separation by a darker step, one outline a step darker than the darkest fill, the
// wrath rim on wind-up and active frames only). DOM-free, bake time. Owner: HUB + FINALE builder (R5).

import { Fig, cropFig, withRim, withDissolve, cloneBuf, markRim, spline, rampOf, EMIS } from '../../enemies/art/paint.js';
import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { fbm } from '../../../engine/core/rng.js';
import { heroStill } from '../../player/hero/puppet.js';

const VER = rampOf('wheel.spoke_vermilion'), GOLD = rampOf('wheel.antique_gold'), LAC = rampOf('wheel.wheel_lacquer');
const MAU = rampOf('wheel.knot_mauve'), IND = rampOf('wheel.night_indigo'), LAMP = rampOf('wheel.butter_lamp');
const WOOD = rampOf('hero.ferry_wood'), BONE = rampOf('hero.hero_bone'), INK = rampOf('hero.hero_ink'), CY = rampOf('hero.soul_cyan');
const PEARL = rampOf('ui.pickup_pearl'), MIST = rampOf('wheel.mist_silver');
const D2R = Math.PI / 180;

// part tags (the rim and the release dissolve select by tag)
const TG = Object.freeze({ R_BODY: 10, R_WING: 11, R_TAIL: 12, R_HACKLE: 13, R_HEAD: 14, R_LEG: 15, R_COMB: 16,
  S_BACK: 1, S_BELLY: 2, S_HEAD: 3, S_JAW: 4,
  P_BODY: 20, P_HEAD: 21, P_LEG: 22, P_SNOUT: 23, P_EAR: 24 });
const ROOSTER_TAGS = new Set([10, 11, 12, 13, 14, 15, 16]), SNAKE_TAGS = new Set([1, 2, 3, 4]), PIG_TAGS = new Set([20, 21, 22, 23, 24]);

const st = (ramp, base, tag, o = {}) => ({ ramp, base, tag, mat: MAT.ACTOR, h: 4, ...o });

/** P1 frames: name -> [pose index]; the view picks by state and tick */
export const P1_FRAMES = Object.freeze(['run0', 'run1', 'run2', 'run3', 'windup', 'attack', 'recover', 'hurt']);

// ------------------------------------------------------------------------------------------------ rooster
function rooster(pose) {
  const f = new Fig(84, 84, 40, 80);
  const run = pose.startsWith('run') ? Number(pose[3]) : -1;
  const bob = run === 1 || run === 3 ? -1 : 0;
  const lean = pose === 'windup' ? -6 : pose === 'attack' ? 8 : pose === 'hurt' ? -3 : 0;
  const low = pose === 'windup' ? 3 : pose === 'attack' ? 2 : pose === 'hurt' ? 2 : 0;
  const by = -27 + bob + low;
  // legs (far leg first, one step darker): hip under the body, run cycle swings the feet
  const sw = run >= 0 ? [[-7, 6], [0, 3], [7, 6], [0, 3]][run] : pose === 'attack' ? [-10, 10] : pose === 'windup' ? [-4, 6] : [-3, 4];
  const feet = run >= 0 ? [sw[0], -sw[0]] : [sw[0], sw[1]];
  for (const [k, fx] of [[0, feet[1]], [1, feet[0]]]) {
    const far = k === 0, hx = -1 + (far ? 2 : 0), hy = by + 10;
    const kx = (hx + fx) / 2 - 3, ky = (hy + 0) / 2 - 2;
    const s = st(GOLD, 2, TG.R_LEG, { far, h: 2 });
    f.limb(hx, hy, kx, ky, 2.4, 1.6, st(VER, 1, TG.R_LEG, { far }));          // feathered thigh
    f.limb(kx, ky, fx, -1, 1.2, 1, s);
    f.line(fx - 3, -1, fx + 4, -1, GOLD[far ? 1 : 2], s); f.line(fx - 4, -2, fx - 3, -1, GOLD[1], s);
  }
  // the sickle tail: six feathers rising high behind the back and falling away, dark lacquer and wood with
  // vermilion and gold edges on the lit ones (S7-knot #1: the tail is the rooster's biggest shape)
  const tx = -10, ty = by - 6;
  const TAIL = [[-6, -28, -18, -22, 6], [-12, -26, -26, -16, 6], [-18, -22, -31, -8, 5], [-22, -14, -32, 2, 5], [-20, -6, -28, 9, 4]];
  TAIL.forEach(([c1x, c1y, ex, ey, w], i) => {
    const pts = spline([[tx, ty], [tx + c1x, ty + c1y], [tx + ex, ty + ey]], 1);
    const ramp = i % 3 === 1 ? VER : i % 3 === 2 ? WOOD : LAC;
    for (let j = 1; j < pts.length; j++) {
      const t = j / pts.length, r = w * (1 - t * 0.75) * 0.5 + 0.6;
      f.limb(pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], r, r, st(ramp, ramp === VER ? 1 : 2, TG.R_TAIL, { lo: 0, hi: ramp === VER ? 2 : 3 }));
    }
    // one lit edge line along the upper side of the three nearest feathers (light from upper left)
    if (i % 3 === 1) for (let j = 2; j < pts.length - 3; j++) f.dot(pts[j][0], pts[j][1] - Math.max(1, Math.round(w * (1 - j / pts.length * 0.75) * 0.5)), VER[2], st(VER, 2, TG.R_TAIL));
  });
  // body: a deep breast ball, vermilion, rotated with the lean
  f.ball(-1, by, 14, 11, st(VER, 3, TG.R_BODY, { lo: 1, hi: 3, h: 6 }), -28 + lean, (u, v) => (v > 0.5 && u < 0.1 ? VER[1] : null));
  // wing: a red-brown folded wing with a gold covert bar
  f.ball(-5, by - 1, 10, 6, st(VER, 1, TG.R_WING, { lo: 0, hi: 2, h: 8 }), -20 + lean * 0.5, (u, v) => (v < -0.3 ? GOLD[2] : v > 0.4 ? WOOD[1] : null));
  if (pose === 'windup') f.ball(-10, by - 7, 9, 4, st(WOOD, 2, TG.R_WING, { h: 9 }), -40);
  // hackle and neck: gold streaked plumage up to the head
  const hx = 8 + lean, hy = by - 22 + (pose === 'windup' ? 4 : 0) + (pose === 'attack' ? 12 : 0);
  // the gold cape: from the head down over the shoulders to the back, streaked (hackle feathers hang in points)
  f.poly([[hx - 4, hy - 2], [hx + 4, hy + 1], [8 + lean * 0.4, by - 4], [2, by + 2], [-12, by - 2], [-8, by - 9]], st(GOLD, 3, TG.R_HACKLE, { lo: 1, hi: 4, h: 7 }),
    (x, y, u) => { const k = ((x * 2 + Math.floor(y / 3)) % 5 + 5) % 5; return u > 0.8 ? -1 : k === 0 ? -1 : k === 3 ? 0 : null; });
  // head, comb, wattle, beak, eye
  f.ball(hx, hy, 5, 4.5, st(VER, 2, TG.R_HEAD, { h: 9 }));
  const comb = [[-3, -5], [-1, -7], [1, -6], [3, -7], [4, -5]];
  for (const [cx, cy] of comb) { f.limb(hx + cx, hy - 2, hx + cx, hy + cy, 1.3, 1.1, st(VER, 3, TG.R_COMB, { flat: true, h: 10 })); }
  f.ball(hx + 3, hy + 5, 1.8, 3, st(VER, 2, TG.R_COMB, { h: 9 }));
  const bx = hx + 5 + (pose === 'attack' ? 1 : 0);
  f.poly([[bx, hy - 1], [bx + 6, hy + 1], [bx, hy + 2]], st(GOLD, 3, TG.R_HEAD, { flat: true, h: 10 }));
  if (pose === 'attack') f.poly([[bx, hy + 2], [bx + 5, hy + 3], [bx, hy + 4]], st(GOLD, 2, TG.R_HEAD, { flat: true, h: 10 }));
  f.dot(hx + 2, hy - 1, LAC[0], { tag: TG.R_HEAD, h: 10 });
  f.dot(hx + 3, hy - 2, GOLD[4], { tag: TG.R_HEAD, h: 10 });
  if (pose === 'hurt') f.dot(hx + 2, hy - 1, BONE[2], { tag: TG.R_HEAD, h: 10 });
  f.separate(new Set([TG.R_WING]), new Set([TG.R_COMB]));
  f.separate(new Set([TG.R_HACKLE]));
  f.clipToFloor(); f.cleanup(); f.outline = LAC[0]; f.finishOutline();
  markRim(f, ROOSTER_TAGS);
  return f;
}

// ------------------------------------------------------------------------------------------------ snake
/** a tube along a polyline: the back (indigo/mauve) on the outer side, the belly (orange) on the inner side */
function splitTube(f, pts, r0, r1, belly, tagBack = TG.S_BACK, tagBelly = TG.S_BELLY, bellyK = 0.55) {
  for (let j = 1; j < pts.length; j++) {
    const t = j / (pts.length - 1), r = r0 + (r1 - r0) * t;
    f.limb(pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], r, r, st(MAU, 1, tagBack, { lo: 0, hi: 2, h: 5 }));
  }
  for (let j = 1; j < pts.length; j++) {
    const t = j / (pts.length - 1), r = (r0 + (r1 - r0) * t) * bellyK;
    const ax = pts[j - 1][0], ay = pts[j - 1][1], bx = pts[j][0], by = pts[j][1], dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
    const ox = (-dy / d) * r * 0.85 * belly, oy = (dx / d) * r * 0.85 * belly;
    f.limb(ax + ox, ay + oy, bx + ox, by + oy, r, r, st(LAMP, 2, tagBelly, { lo: 1, hi: 3, h: 6 }));
  }
}
function snake(pose) {
  const f = new Fig(80, 64, 36, 60);
  const run = pose.startsWith('run') ? Number(pose[3]) : -1, ph = run >= 0 ? run * (Math.PI / 2) : 0;
  // the coil on the floor: two flattened loops, the lower one wider; it shifts as it slides
  const sl = run >= 0 ? Math.round(Math.sin(ph) * 2) : 0;
  const loop = (cx, cy, rx, ry, a0, a1, r) => { const pts = []; for (let a = a0; a <= a1; a += 10) pts.push([cx + Math.cos(a * D2R) * rx, cy + Math.sin(a * D2R) * ry]); splitTube(f, pts, r, r, 1, TG.S_BACK, TG.S_BELLY, 0.28); };
  loop(-4 + sl, -6, 22, 5, 200, 520, 5);
  loop(-2 - sl, -12, 15, 4, 180, 450, 4.5);
  // the tail end tucked in front at the left, curling up
  splitTube(f, spline([[-24 + sl, -4], [-30, -8], [-28, -16], [-22, -18]], 1.5), 3.5, 1.2, -1);
  // the neck: an S rising from the coil to the head; wind-up pulls it back and coils it tighter, the strike throws it forward low
  let neck, head, jaw = 0;
  if (pose === 'windup') { neck = [[-2, -14], [-10, -26], [-4, -40], [-14, -46]]; head = [-6, -48]; jaw = 1; }
  else if (pose === 'attack') { neck = [[-2, -14], [6, -20], [18, -22], [28, -20]]; head = [34, -20]; jaw = 1; }
  else if (pose === 'recover') { neck = [[-2, -14], [6, -26], [8, -36], [14, -40]]; head = [18, -40]; jaw = 0; }
  else if (pose === 'hurt') { neck = [[-2, -14], [-8, -24], [-4, -32], [2, -34]]; head = [6, -33]; jaw = 0; }
  else { const s = Math.sin(ph) * 3; neck = [[-2, -14], [-8 + s, -26], [2 - s, -38], [8, -44]]; head = [13, -45 + (run === 1 ? 1 : 0)]; }
  // the neck turns its belly to the camera: mostly orange, the indigo back a stripe along the far side
  splitTube(f, spline(neck, 1), 5, 4.2, -1, TG.S_BACK, TG.S_BELLY, 0.85);
  // head: a flat orange wedge with an indigo cap; an open jaw on the wind-up and the strike
  const dir = pose === 'windup' ? -0.3 : pose === 'attack' ? 0 : -0.15;
  f.ball(head[0], head[1], 7.5, 4.2, st(LAMP, 2, TG.S_HEAD, { lo: 1, hi: 3, h: 7 }), dir * 60, (u, v) => (v < -0.25 ? MAU[1] : null));
  if (jaw) {
    f.ball(head[0] + 1, head[1] + 5, 6.5, 2.4, st(LAMP, 1, TG.S_JAW, { lo: 0, hi: 2, h: 6 }), dir * 60 + 25);
    f.line(head[0] - 1, head[1] + 2, head[0] + 6, head[1] + 3, LAC[0], { tag: TG.S_JAW, h: 7 });
    f.dot(head[0] + 5, head[1] + 3, BONE[2], { tag: TG.S_JAW, h: 8 }); f.dot(head[0] + 3, head[1] + 3, BONE[2], { tag: TG.S_JAW, h: 8 });
  }
  f.dot(head[0] + 2, head[1] - 2, GOLD[4], { tag: TG.S_HEAD, h: 9, e: 0.3 });
  f.dot(head[0] + 1, head[1] - 2, LAC[0], { tag: TG.S_HEAD, h: 9 });
  f.clipToFloor(); f.cleanup(); f.outline = LAC[0]; f.finishOutline();
  markRim(f, SNAKE_TAGS);
  return f;
}

// ------------------------------------------------------------------------------------------------ pig
function pig(pose) {
  const f = new Fig(76, 48, 38, 44);
  const run = pose.startsWith('run') ? Number(pose[3]) : -1;
  const bob = run === 1 || run === 3 ? -1 : 0;
  const tilt = pose === 'windup' ? 8 : pose === 'attack' ? -4 : pose === 'hurt' ? -6 : 0;
  const by = -17 + bob;
  // legs: four short posts; far pair darker
  const swing = run >= 0 ? [[4, -4], [-2, 2], [-4, 4], [2, -2]][run] : pose === 'attack' ? [6, -6] : [0, 0];
  const LEGS = [[12, 1, true], [-12, 0, true], [14, 0, false], [-10, 1, false]];
  for (const [lx, ph, far] of LEGS) {
    const s = swing[ph] ?? 0;
    f.limb(lx, by + 6, lx + s, -1, 3.4, 2.6, st(MAU, 1, TG.P_LEG, { far, lo: 0, hi: 2 }));
    f.line(lx + s - 2, -1, lx + s + 2, -1, LAC[1], { tag: TG.P_LEG, h: 2 });
  }
  // body: a heavy barrel; ochre patches clustered (fbm), never flecks; bristles along the back
  f.ball(-2, by, 22, 12, st(MAU, 1, TG.P_BODY, { lo: 0, hi: 2, h: 6 }), tilt * 0.6, (u, v, q, nx, ny, nz, x, y) => {
    const n = fbm(311, x + 40, y + 40, 6, 2), top = v + (n - 0.5) * 0.9;
    if (top < -0.05) return ny < -0.6 ? GOLD[2] : n < 0.45 ? GOLD[1] : GOLD[2];
    if (top < 0.12) return GOLD[1];
    return null;
  });
  for (let k = -16; k <= 12; k += 5) { const x = k, y = by - 11 + Math.round(Math.abs(k) * 0.08); f.line(x, y, x - 2, y - 3, LAC[0], { tag: TG.P_BODY, h: 8 }); }
  // garland scraps: three wilted strips over the back (gold 1, never a fresh flower)
  for (const [x, y] of [[-8, by - 9], [2, by - 10], [9, by - 8]]) { f.dot(x, y, GOLD[1], { tag: TG.P_BODY, h: 9 }); f.dot(x + 1, y + 1, GOLD[2], { tag: TG.P_BODY, h: 9 }); f.dot(x, y + 2, GOLD[0], { tag: TG.P_BODY, h: 9 }); }
  // head, snout, ear, eye; the wind-up drops the head, the charge drives it forward
  const hx = 17 + (pose === 'attack' ? 3 : 0), hy = by + 2 + (pose === 'windup' ? 5 : 0);
  f.ball(hx, hy, 9, 7.5, st(MAU, 1, TG.P_HEAD, { lo: 0, hi: 2, h: 8 }), 15, (u, v) => (v < -0.4 && u < 0 ? GOLD[1] : null));
  f.ball(hx + 9, hy + 2, 3.5, 4, st(MAU, 2, TG.P_SNOUT, { lo: 1, hi: 2, h: 10 }));
  f.dot(hx + 11, hy + 1, LAC[1], { tag: TG.P_SNOUT, h: 11 }); f.dot(hx + 11, hy + 4, LAC[1], { tag: TG.P_SNOUT, h: 11 });
  f.poly([[hx - 3, hy - 5], [hx + 2, hy - 6], [hx + 5, hy - 11]], st(MAU, 1, TG.P_EAR, { h: 9 }));
  f.dot(hx + 3, hy - 2, LAC[0], { tag: TG.P_HEAD, h: 10 });
  if (pose === 'hurt') f.dot(hx + 3, hy - 2, BONE[2], { tag: TG.P_HEAD, h: 10 });
  // curled tail
  f.line(-24, by - 4, -27, by - 7, MAU[1], { tag: TG.P_BODY, h: 6 }); f.line(-27, by - 7, -26, by - 10, MAU[1], { tag: TG.P_BODY, h: 6 }); f.dot(-25, by - 9, MAU[1], { tag: TG.P_BODY, h: 6 });
  f.separate(new Set([TG.P_HEAD, TG.P_SNOUT, TG.P_EAR]));
  f.clipToFloor(); f.cleanup(); f.outline = LAC[0]; f.finishOutline();
  markRim(f, PIG_TAGS);
  return f;
}

const PAINTERS = Object.freeze({ rooster, snake, pig });

/**
 * One P1 frame. @param {'rooster'|'snake'|'pig'} kind @param {string} pose one of P1_FRAMES
 * @param {{ rim?: 0 | 1 | 2, back?: boolean }} [o] rim: 0 none, 1 dim half of the pulse, 2 full; back: the back
 *   pass (one ramp step darker overall, unlit far material: it is behind the disc, not in the fight)
 * @returns {{ buf: PixelBuf, ax: number, ay: number }}
 */
export function paintPoison(kind, pose, o = {}) {
  const cr = cropFig(PAINTERS[kind](pose), 1);
  let buf = o.rim ? withRim(cr, o.rim === 2 ? 1 : 0) : cr.buf;
  if (o.back) buf = darken(buf, MAT.FG_SILHOUETTE);
  buf.deriveNormals?.({ strength: 0.6 });
  return { buf, ax: cr.ax, ay: cr.ay };
}

/** the back pass: every pixel onto lacquer / indigo darks, unlit (the far side of the disc, behind the rim light) */
function darken(src, mat) {
  const b = cloneBuf(src);
  for (let i = 0; i < b.w * b.h; i++) {
    if (!b.color[i * 4 + 3]) continue;
    const l = 0.3 * b.color[i * 4] + 0.59 * b.color[i * 4 + 1] + 0.11 * b.color[i * 4 + 2];
    const c = l > 120 ? LAC[3] : l > 60 ? LAC[2] : l > 30 ? LAC[1] : LAC[0];
    b.color[i * 4] = (c >> 16) & 255; b.color[i * 4 + 1] = (c >> 8) & 255; b.color[i * 4 + 2] = c & 255; b.color[i * 4 + 3] = mat;
    b.data[i * 4 + 1] = 0;
  }
  return b;
}

// ------------------------------------------------------------------------------------------------ the ring-beast
export const RING = Object.freeze({ SIZE: 184, C: 92, R: 64 });
/**
 * The ring-beast at rotation step `rot` (0-11, 30 degrees each). released: 3-bit mask (1 rooster, 2 pig, 4 snake)
 * of segments gone to pearl (P3). pose: 'idle' | 'windup' (jaws open, the rooster's beak bites down).
 */
function ringFig(rot, pose) {
  const S = RING.SIZE, c = RING.C, R = RING.R, f = new Fig(S, S, c, c);
  const off = rot * 30;
  const P = (deg, r = R) => [Math.cos((deg + off) * D2R) * r, -Math.sin((deg + off) * D2R) * r];
  // the snake: from its tail at 78 deg (top right, in the rooster's beak) clockwise round to its head at -150 deg
  const pts = []; for (let a = 78; a >= -148; a -= 6) pts.push(P(a));
  splitTube(f, pts, 6, 10, 1);
  // the snake's head at the lower left, jaws open toward the rooster's tail
  const [hx, hy] = P(-156, R - 2), ang = -(-156 + off) + 90;
  f.ball(hx, hy, 10, 6, st(LAMP, 2, TG.S_HEAD, { lo: 1, hi: 3, h: 9 }), ang, (u, v) => (v < -0.2 ? MAU[1] : null));
  const jo = pose === 'windup' ? 7 : 4;
  f.ball(hx + Math.cos((ang + 30) * D2R) * jo, hy + Math.sin((ang + 30) * D2R) * jo, 8, 3, st(LAMP, 1, TG.S_JAW, { lo: 0, hi: 2, h: 8 }), ang + 28);
  f.dot(hx + 2, hy - 2, GOLD[4], { tag: TG.S_HEAD, h: 11, e: 0.3 });
  // the pig at the lower right, gripping the snake: a barrel along the ring's inside
  const [px, py] = P(-40, R - 14), pa = -(-40 + off) + 90;
  f.ball(px, py, 24, 15, st(MAU, 1, TG.P_BODY, { lo: 0, hi: 2, h: 10 }), pa, (u, v, q, nx, ny, nz, x, y) => { const n = fbm(311, x + 90, y + 90, 7, 2); return n > 0.64 && v < 0.4 ? GOLD[1] : null; });
  const [phx, phy] = P(-4, R - 12);
  f.ball(phx, phy, 9, 8, st(MAU, 1, TG.P_HEAD, { lo: 0, hi: 2, h: 11 }));
  const [psx, psy] = P(4, R - 8); f.ball(psx, psy, 3.5, 4, st(MAU, 2, TG.P_SNOUT, { lo: 1, hi: 2, h: 12 }));
  for (const d of [-58, -26]) { const [lx, ly] = P(d, R - 18), [tx, ty] = P(d + 3, R - 8); f.limb(lx, ly, tx, ty, 2.6, 2.2, st(MAU, 0, TG.P_LEG, { lo: 0, hi: 1, h: 9 })); }
  // the rooster along the left and top: the tail sweeps down the left side as part of the ring, the body sits at
  // ~140 deg, the gold neck climbs to the head at the top, whose beak closes on the snake's tail
  for (let i = 0; i < 7; i++) {
    const a0 = 158 + i * 7, pts = [P(a0, R + 2), P(a0 + 16, R + 12 + i), P(a0 + 34, R + 6 + i * 2)];
    const sp = spline(pts, 1), ramp = i % 3 === 1 ? VER : i % 3 === 2 ? WOOD : LAC;
    for (let j = 1; j < sp.length; j++) { const t = j / sp.length, r = 4.2 * (1 - t * 0.7); f.limb(sp[j - 1][0], sp[j - 1][1], sp[j][0], sp[j][1], r, r, st(ramp, ramp === VER ? 1 : 2, TG.R_TAIL, { lo: 0, hi: 3, h: 6 })); }
  }
  const [rx, ry] = P(140, R - 2), ra = -(140 + off) + 90;
  f.ball(rx, ry, 24, 17, st(VER, 3, TG.R_BODY, { lo: 1, hi: 3, h: 10 }), ra, (u, v) => (v > 0.5 ? VER[1] : null));
  const [wx, wy] = P(146, R + 2); f.ball(wx, wy, 17, 9, st(VER, 1, TG.R_WING, { lo: 0, hi: 2, h: 12 }), ra, (u, v) => (v < -0.3 ? GOLD[2] : v > 0.45 ? WOOD[1] : null));
  // the gold cape over the shoulders and up the neck (streaked, never speckled)
  const pts2 = []; for (let a = 128; a >= 96; a -= 4) pts2.push(P(a, R + 1));
  for (let j = 1; j < pts2.length; j++) f.limb(pts2[j - 1][0], pts2[j - 1][1], pts2[j][0], pts2[j][1], 9 - j * 0.6, 8 - j * 0.6, st(GOLD, 3, TG.R_HACKLE, { lo: 1, hi: 3, h: 11 }));
  const [chx, chy] = P(92, R + 3);
  f.ball(chx, chy, 6, 5.5, st(VER, 2, TG.R_HEAD, { h: 13 }));
  for (let k = 0; k < 3; k++) { const [cx, cy] = P(88 + k * 4, R + 8 + (k & 1)); f.dot(cx, cy, VER[3], { tag: TG.R_COMB, h: 14 }); f.dot(cx + 1, cy, VER[2], { tag: TG.R_COMB, h: 14 }); f.dot(cx, cy + 1, VER[2], { tag: TG.R_COMB, h: 14 }); }
  const [bkx, bky] = P(82, R + (pose === 'windup' ? 1 : 3)); f.limb(chx, chy, bkx, bky, 2.2, 1, st(GOLD, 3, TG.R_HEAD, { flat: true, h: 14 }));
  const [wtx, wty] = P(96, R - 4); f.ball(wtx, wty, 2, 3, st(VER, 2, TG.R_COMB, { h: 13 }));
  f.dot(chx, chy - 1, LAC[0], { tag: TG.R_HEAD, h: 14 });
  f.separate(new Set([TG.R_WING, TG.R_HACKLE]), new Set([TG.R_COMB]));
  f.separate(new Set([TG.P_HEAD, TG.P_SNOUT]));
  f.cleanup(); f.outline = LAC[0]; f.finishOutline();
  markRim(f, new Set([...ROOSTER_TAGS, ...SNAKE_TAGS, ...PIG_TAGS]));
  return f;
}
/**
 * @param {number} rot 0-11 @param {{ pose?: 'idle'|'windup', rim?: 0|1|2, released?: number }} [o]
 * @returns {{ buf: PixelBuf, ax: number, ay: number }} ax, ay = the ring's centre in the buffer
 */
export function paintRing(rot, o = {}) {
  const f = ringFig(((rot % 12) + 12) % 12, o.pose ?? 'idle');
  const cr = { buf: f.buf, tag: f.tag, edge: f.edge, rim: f.rim };
  let buf = o.rim ? withRim(cr, o.rim === 2 ? 1 : 0) : cloneBuf(f.buf);
  const rel = o.released ?? 0;
  if (rel) {
    // released segments: flat pearl light, emissive, no outline of their own
    for (let i = 0; i < buf.w * buf.h; i++) {
      const t = f.tag[i] === 255 ? f.edge[i] : f.tag[i];
      const seg = ROOSTER_TAGS.has(t) ? 1 : PIG_TAGS.has(t) ? 2 : SNAKE_TAGS.has(t) ? 4 : 0;
      if (!(rel & seg) || !buf.color[i * 4 + 3]) continue;
      const c = f.tag[i] === 255 ? MIST[2] : PEARL[0];
      buf.color[i * 4] = (c >> 16) & 255; buf.color[i * 4 + 1] = (c >> 8) & 255; buf.color[i * 4 + 2] = c & 255; buf.color[i * 4 + 3] = MAT.UI;   // unlit: pearl stays pearl under the beam (never #ffffff, LOCK 3.5)
      buf.data[i * 4 + 1] = 0;
    }
  }
  buf.deriveNormals?.({ strength: 0.6 });
  return { buf, ax: RING.C, ay: RING.C };
}

// ------------------------------------------------------------------------------------------------ animals of light
const LIGHT_ART = Object.freeze({
  rooster: ['...##...', '..###...', '.#####.#', '###o####', '.#######', '..#####.', '...#.#..', '..##.##.'],
  snake: ['....##..', '...#o##.', '...##...', '....##..', '..###...', '.##.....', '.######.', '..#####.'],
  pig: ['..........', '.#.######.', '##########', '#o########', '.#########', '..##...##.', '..#.....#.', '..........'],
});
/** the three small animals of pearl light (S7-knot #5, #6). @param {'rooster'|'snake'|'pig'} kind @param {number} frame 0-1 (breath) */
export function paintLight(kind, frame = 0) {
  const A = LIGHT_ART[kind], w = A[0].length, h = A.length, b = new PixelBuf(w + 2, h + 2, MAT.ACTOR_EMISSIVE);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (A[y][x] === '.') continue;
    const eye = A[y][x] === 'o';
    b.set(x + 1, y + 1 - (frame && y < 3 ? 1 : 0), eye ? GOLD[2] : (y < 3 || x < 2 ? PEARL[1] : PEARL[0]), MAT.UI, 3, 0);   // unlit pearl (the view adds a small light)
  }
  return { buf: b, ax: (w >> 1) + 1, ay: h + 1 };
}

// ------------------------------------------------------------------------------------------------ the soul's own figure
/**
 * An Echo (indigo and mist, cyan eyes) or the Reflection (the hero's negative: cyan on ink) from a hero clip.
 * @param {'echo'|'reflection'} kind @param {string} clip a HERO_CLIPS name @param {number} tick
 */
export function paintSoul(kind, clip, tick, rim = 0) {
  const { buf: src } = heroStill(clip, tick, { facing: 1 });
  const b = cloneBuf(src);
  const L = (i) => 0.3 * b.color[i * 4] + 0.59 * b.color[i * 4 + 1] + 0.11 * b.color[i * 4 + 2];
  for (let i = 0; i < b.w * b.h; i++) {
    if (!b.color[i * 4 + 3]) continue;
    const r = b.color[i * 4], g = b.color[i * 4 + 1], bl = b.color[i * 4 + 2], cyan = bl > 150 && g > 150 && r < 140;
    const l = L(i);
    let c, e = 0;
    if (kind === 'echo') { c = cyan ? CY[2] : l > 150 ? MIST[2] : l > 70 ? MIST[1] : l > 35 ? IND[2] : IND[1]; e = cyan ? 120 : 0; }
    else { c = cyan ? INK[1] : l > 150 ? INK[0] : l > 70 ? INK[1] : l > 35 ? CY[1] : CY[2]; e = -1; }   // flat unlit negative
    b.color[i * 4] = (c >> 16) & 255; b.color[i * 4 + 1] = (c >> 8) & 255; b.color[i * 4 + 2] = c & 255;
    b.color[i * 4 + 3] = e < 0 ? MAT.UI : e ? MAT.ACTOR_EMISSIVE : MAT.ACTOR; b.data[i * 4 + 1] = e > 0 ? Math.round(e * EMIS) : 0;
  }
  if (rim) {
    // the Wrath rim round an Echo's wind-up: every empty pixel 4-adjacent to the figure
    const W = b.w, H = b.h, mark = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (b.color[(y * W + x) * 4 + 3]) continue; if ((x > 0 && b.color[(y * W + x - 1) * 4 + 3]) || (x < W - 1 && b.color[(y * W + x + 1) * 4 + 3]) || (y > 0 && b.color[((y - 1) * W + x) * 4 + 3]) || (y < H - 1 && b.color[((y + 1) * W + x) * 4 + 3])) mark[y * W + x] = 1; }
    const WR = rampOf('ui.wrath');
    for (let i = 0; i < W * H; i++) if (mark[i]) b.set(i % W, (i / W) | 0, rim === 2 ? WR[2] : WR[1], MAT.ACTOR_EMISSIVE, 6, Math.round((rim === 2 ? 255 : 170) * EMIS));
  }
  return { buf: b, ax: 56, ay: 68 };
}

void withDissolve;
