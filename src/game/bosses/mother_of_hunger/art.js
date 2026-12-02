// Mother of Hunger: every piece of her painted in code (refs/locked/S7-mother.png crops #1 head, #3 hand,
// #4 belly, #6 starving-gulp head, #11 / #13 defeat; S1-mothers-larder for the belly in the room).
// Owner: PRETA BOSS builder (R5). DOM-free, bake time only (frames are painted once and cached).
//
// Corrections to the sheet (refs/locked/INDEX.md, the advisor's list): eyes are ember at rest, the hand
// ends in a forearm (not a cut stump), only a few 1 px hair strands, the belly is a stretched-skin furnace
// with folds and ribs (not a gradient egg or a boulder), the rooster is BRASS, and the defeat form is a
// small starved preta of pearl light eating one grain (not a bedsheet ghost). She is a suffering being,
// the embodiment of craving: gaunt, never a demon (WORLD_BIBLE §13).
//
// Colour: three ramps per piece plus emissive (LOCK 1.6): skin on preta.bone_ochre, crevices on preta.soot,
// the ember on preta.lantern_vermilion; brass on preta.rust_copper; light forms on ui.pickup_pearl. The wrath
// rim (ui.wrath) exists only in the rim variants the view shows during wind-ups (LOCK 2.4). No cyan.
//
// Head frames face LEFT (as the sheet), hands are painted as the LEFT hand; the view flips with facing.
//   paintHead(pose)  pose: rest | gape | gulp | starve | hurt | slump        -> { buf, rim, w, h, ox, oy }
//   paintHand(pose)  pose: open | raise | slam | grip | slump                  -> same
//   paintBell(), paintCoin(k), paintMote(k), paintEmber(k), paintJaw(), paintRooster(k), paintSmall(pose), paintGrain()
//   paintBelly(buf, B, seed) the far set piece onto the room's back plane; bellyOverlay(B, seed, kind) its
//   breathing-crack and wrath overlays.

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { fbm, rand01 } from '../../../engine/core/rng.js';
import { Fig, markRim, band, EMIS } from '../../enemies/art/paint.js';

export const C = Object.freeze({
  soot: RAMPS['preta.soot'], bone: RAMPS['preta.bone_ochre'], verm: RAMPS['preta.lantern_vermilion'],
  rust: RAMPS['preta.rust_copper'], pearl: RAMPS['ui.pickup_pearl'], wrath: RAMPS['ui.wrath'], iron: RAMPS['hero.implement_iron'],
});
const OUT = C.soot[0];
const E = (k) => Math.round(k * 255 * EMIS);      // emissive byte at the enemy kit's scale (EMIS keeps emitters on their ramps)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ci = (r, i) => r[clamp(i | 0, 0, r.length - 1)];

// ---- a sculpted surface: height field from a mask, normals from its gradient, banded ramp steps ----------

/**
 * Height-field painter for organic masses (the head). `inside(x, y)` is the union mask; `lift(x, y)` adds
 * relief (brow ridge +, socket -); the dome comes from the distance to the mask edge. Returns per-pixel
 * height and normal arrays the caller turns into ramp steps.
 */
function sculpt(W, H, inside, lift, R = 12) {
  const n = W * H, m = new Uint8Array(n), d = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = inside(x, y) ? 1 : 0;
  // chamfer distance to the outside (two passes)
  const BIG = 1e6;
  for (let i = 0; i < n; i++) d[i] = m[i] ? BIG : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!m[i]) continue;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1); else v = Math.min(v, 1);
    if (y > 0) v = Math.min(v, d[i - W] + 1); else v = Math.min(v, 1);
    if (x > 0 && y > 0) v = Math.min(v, d[i - W - 1] + 1.414);
    if (x < W - 1 && y > 0) v = Math.min(v, d[i - W + 1] + 1.414);
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; if (!m[i]) continue;
    let v = d[i];
    if (x < W - 1) v = Math.min(v, d[i + 1] + 1); else v = Math.min(v, 1);
    if (y < H - 1) v = Math.min(v, d[i + W] + 1); else v = Math.min(v, 1);
    if (x < W - 1 && y < H - 1) v = Math.min(v, d[i + W + 1] + 1.414);
    if (x > 0 && y < H - 1) v = Math.min(v, d[i + W - 1] + 1.414);
    d[i] = v;
  }
  const h = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!m[i]) continue;
    const u = Math.min(1, d[i] / R);
    h[i] = R * Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u))) + lift(x, y);
  }
  const nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n);
  const H_ = (x, y, own) => (x < 0 || y < 0 || x >= W || y >= H || !m[y * W + x] ? own - 3 : h[y * W + x]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!m[i]) continue;
    const gx = (H_(x + 1, y, h[i]) - H_(x - 1, y, h[i])) / 2, gy = (H_(x, y + 1, h[i]) - H_(x, y - 1, h[i])) / 2;
    const L = Math.hypot(gx, gy, 1);
    nx[i] = -gx / L; ny[i] = -gy / L; nz[i] = 1 / L;
  }
  return { m, h, nx, ny, nz, d };
}

/** point in polygon */
function inPoly(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** distance from (x, y) to segment ab */
function segD(x, y, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
  const t = L2 > 0 ? clamp(((x - ax) * ex + (y - ay) * ey) / L2, 0, 1) : 0;
  return Math.hypot(x - ax - ex * t, y - ay - ey * t);
}
/** distance to a polyline */
function lineD(pts, x, y) { let m = 1e9; for (let i = 1; i < pts.length; i++) m = Math.min(m, segD(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return m; }
const rot = (px, py, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); const dx = px - cx, dy = py - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };

// ---- the head --------------------------------------------------------------------------------------------

export const HEAD_POSES = Object.freeze(['rest', 'gape', 'gulp', 'starve', 'hurt', 'slump']);
/** mouth (mandible) opening per pose, degrees; eye state */
const HEAD_POSE = Object.freeze({
  rest: { jaw: 14, eye: 0.45, brow: 0 }, gape: { jaw: 34, eye: 1, brow: -1, coins: true }, gulp: { jaw: 26, eye: 0.8, brow: -1 },
  starve: { jaw: 22, eye: 1, brow: -1 }, hurt: { jaw: 0, eye: 0.15, brow: 1, shut: true }, slump: { jaw: 16, eye: 0.25, brow: 1 },
});
const HM = 3;            // margin around the 120 x 100 art box (outline, hair tips)

/**
 * The head in left profile, 120 x 100 art box (DESIGN_LOCK size_px.head), painted into a 126 x 106 buffer
 * whose (3, 3) is the box's top-left.
 */
export function paintHead(pose = 'rest', seed = 0x4d6f) {
  const S = HEAD_POSE[pose] ?? HEAD_POSE.rest;
  const W = 120 + HM * 2, H = 100 + HM * 2, fig = new Fig(W, H, HM, HM);
  fig.outline = OUT;
  const ox = HM, oy = HM;
  // landmarks (box coords)
  const CR = { cx: 72, cy: 34, rx: 37, ry: 32 };
  const hinge = [50, 56];
  const ja = -(S.jaw * Math.PI) / 180;
  const MAND = [[52, 54], [54, 64], [46, 72], [34, 79], [23, 79], [19, 74], [18, 67], [28, 64], [38, 62], [46, 59]].map(([x, y]) => rot(x, y, hinge[0], hinge[1], ja));
  const FACE = [[44, 10], [34, 16], [27, 26], [23, 34], [26, 38], [24, 42], [19, 48], [20, 52], [24, 54], [21, 58], [24, 60], [40, 61], [52, 55], [58, 42], [60, 26]];
  const NECK = [[58, 56], [84, 54], [87, 66], [81, 82], [77, 100], [65, 100], [61, 86], [58, 70]];
  const EAR = { cx: 80, cy: 44, rx: 6, ry: 9 };
  const SOCKET = { cx: 34, cy: 40, rx: 8, ry: 7 };
  const upperTeeth = [[22, 58], [40, 60]];
  // mouth interior: between the upper jaw line and the mandible's top edge
  const mt = MAND.slice(6).concat([MAND[0]]);   // the mandible's upper edge, front -> hinge
  const MOUTH = [[21, 58], [40, 60], [48, 57], ...mt.slice().reverse()];
  const inCr = (x, y) => ((x - CR.cx) / CR.rx) ** 2 + ((y - CR.cy) / CR.ry) ** 2 <= 1;
  const inEar = (x, y) => ((x - EAR.cx) / EAR.rx) ** 2 + ((y - EAR.cy) / EAR.ry) ** 2 <= 1;
  const inSock = (x, y) => ((x - SOCKET.cx) / SOCKET.rx) ** 2 + ((y - SOCKET.cy) / SOCKET.ry) ** 2 <= 1;
  const inMouth = (x, y) => inPoly(MOUTH, x, y);
  const inside = (bx, by) => {
    const x = bx - ox + 0.5, y = by - oy + 0.5;
    return inCr(x, y) || inPoly(FACE, x, y) || inPoly(MAND, x, y) || inPoly(NECK, x, y) || inEar(x, y);
  };
  // relief: the skull under drawn-tight skin
  const brow = [[24, 33], [34, 30], [44, 32]], cheek = [[30, 48], [42, 46], [54, 47]], temple = [[46, 22], [52, 32], [50, 44]];
  const tendon = [[78, 56], [70, 74], [64, 96]], tendon2 = [[86, 62], [82, 80], [78, 98]];
  const lift = (bx, by) => {
    const x = bx - ox + 0.5, y = by - oy + 0.5;
    let v = 0;
    if (inCr(x, y)) { const q = ((x - CR.cx) / CR.rx) ** 2 + ((y - CR.cy) / CR.ry) ** 2; v += 10 * Math.sqrt(Math.max(0, 1 - q)); }
    v += 6 * Math.exp(-((lineD(brow, x, y) / 2.4) ** 2)) * (1 + 0.6 * S.brow);
    v += 5 * Math.exp(-((lineD(cheek, x, y) / 2.2) ** 2));
    v -= 7 * Math.exp(-((lineD(temple, x, y) / 4.5) ** 2));
    v -= 8 * Math.exp(-(((x - 42) / 6) ** 2 + ((y - 53) / 5) ** 2));     // cheek hollow
    v += 2.5 * Math.exp(-((lineD(tendon, x, y) / 2.2) ** 2)) + 2 * Math.exp(-((lineD(tendon2, x, y) / 2) ** 2));
    if (inSock(x, y)) v -= 9 * Math.sqrt(Math.max(0, 1 - ((x - SOCKET.cx) / SOCKET.rx) ** 2 - ((y - SOCKET.cy) / SOCKET.ry) ** 2));
    return v;
  };
  const sc = sculpt(W, H, inside, lift, 8);
  const BASE = 2;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const i = by * W + bx; if (!sc.m[i]) continue;
    const x = bx - ox + 0.5, y = by - oy + 0.5;
    const nx = sc.nx[i], ny = sc.ny[i], nz = sc.nz[i];
    let step = BASE + band(nx, ny, nz);
    // the cranium's crown catches the top step; the neck and the back of the skull fall off into shade
    if (step >= 3 && ny < -0.55 && nx < -0.1 && inCr(x, y) && y < 30) step = 4;
    if (inPoly(NECK, x, y) && !inCr(x, y)) step -= 1;
    if (x > 92 && inCr(x, y)) step -= 1;
    let c = ci(C.bone, step), tag = 1, e = 0;
    if (inPoly(NECK, x, y) && !inCr(x, y)) tag = 6;
    if (inPoly(MAND, x, y) && !inPoly(FACE, x, y)) tag = 2;
    if (inEar(x, y)) { tag = 9; const eq = ((x - EAR.cx + 1) / (EAR.rx - 2.5)) ** 2 + ((y - EAR.cy + 1) / (EAR.ry - 3.5)) ** 2; if (eq <= 1) c = ci(C.bone, eq < 0.3 ? step - 1 : step); }
    // wrinkles: forehead creases, crow's feet, the throat's folds: one step darker, 1 px, broken
    const fw = (y - (14 + Math.abs(x - 46) * 0.12));
    if (x > 34 && x < 62 && inCr(x, y) && !inPoly(FACE, x - 2, y) && ((fw > 0 && fw < 14 && Math.abs((fw % 5) - 2.5) < 0.55) && rand01(seed, bx, (fw / 5) | 0) > 0.22)) c = ci(C.bone, step - 1);
    if (tag === 6 && Math.abs(((y + x * 0.35) % 7) - 3.5) < 0.5 && rand01(seed + 1, bx >> 2, by) > 0.35) c = ci(C.bone, step - 1);
    // the skull's suture and a vein at the temple
    if (inCr(x, y) && Math.abs(y - (6 + (x - 56) * 0.55 + Math.sin(x * 0.7) * 1.2)) < 0.55 && x > 58 && x < 94) c = ci(C.bone, step - 1);
    fig.put(bx, by, c, { tag, mat: MAT.ACTOR }, Math.max(0, sc.h[i]), nx, ny, e);
  }
  // the socket: deep shadow, the ember iris low in it (ember at rest, blazing in wind-ups and when starving)
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const x = bx - ox + 0.5, y = by - oy + 0.5;
    const q = ((x - SOCKET.cx) / SOCKET.rx) ** 2 + ((y - SOCKET.cy) / SOCKET.ry) ** 2;
    if (q <= 0.8) fig.put(bx, by, q < 0.5 ? C.soot[1] : C.soot[2], { tag: 4 }, 2, 0, 0, 0);
    // nasal cavity
    if (((x - 24) / 2.6) ** 2 + ((y - 48) / 4.5) ** 2 <= 1) fig.put(bx, by, C.soot[1], { tag: 1 }, 1, 0, 0, 0);
  }
  if (!S.shut) {
    const r = S.eye >= 0.9 ? 3.1 : S.eye >= 0.4 ? 2.3 : 1.4, ex = 32, ey = 42;
    for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
      const x = bx - ox + 0.5, y = by - oy + 0.5, dd = Math.hypot(x - ex, (y - ey) * (S.eye < 0.4 ? 2 : 1));
      if (dd > r) continue;
      const k = dd / r, c = k < 0.4 ? C.verm[4] : k < 0.75 ? C.verm[3] : C.verm[2];
      fig.put(bx, by, c, { tag: 4, mat: MAT.ACTOR_EMISSIVE }, 3, 0, 0, E(S.eye >= 0.9 ? 0.85 : 0.55));
    }
  } else {
    for (let x = 28; x <= 38; x++) fig.put(ox + x, oy + 41 + (x > 32 && x < 36 ? 1 : 0), C.bone[1], { tag: 4 }, 3, 0, 0, 0);
  }
  // mouth interior: soot, a deep vermilion throat, a tongue hint; teeth on both jaws
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    const x = bx - ox + 0.5, y = by - oy + 0.5;
    if (!inMouth(x, y)) continue;
    const back = (x - 20) / 40;
    let c = back > 0.72 ? C.verm[0] : back > 0.45 ? C.soot[2] : C.soot[1];
    if (y > hinge[1] + 9 + (x - 30) * 0.25 && back > 0.4 && back < 0.78) c = C.verm[0];
    fig.put(bx, by, c, { tag: 7 }, 1, 0, 0, back > 0.65 && pose !== 'hurt' ? E(0.25) : 0);
  }
  // teeth: an uneven row hanging from the upper jaw, a row standing on the mandible
  for (let x = upperTeeth[0][0] + 1; x < upperTeeth[1][0]; x += 3) {
    const y0 = upperTeeth[0][1] + ((x - upperTeeth[0][0]) / (upperTeeth[1][0] - upperTeeth[0][0])) * (upperTeeth[1][1] - upperTeeth[0][1]);
    const len = 2 + (rand01(seed, x, 3) > 0.5 ? 1 : 0) + (x < 30 ? 1 : 0);
    for (let k = 0; k < len; k++) fig.put(ox + x, oy + Math.round(y0) + k, k === 0 ? C.bone[4] : C.bone[3], { tag: 8 }, 5, 0, 0, 0);
    if (rand01(seed, x, 4) > 0.55) fig.put(ox + x + 1, oy + Math.round(y0), C.bone[3], { tag: 8 }, 5, 0, 0, 0);
  }
  for (let k = 6; k < MAND.length - 1; k++) {
    const [ax, ay] = MAND[k], [bx2, by2] = MAND[k + 1];
    const L = Math.hypot(bx2 - ax, by2 - ay);
    for (let s = 1; s < L; s += 3) {
      const x = ax + ((bx2 - ax) * s) / L, y = ay + ((by2 - ay) * s) / L;
      const len = 2 + (rand01(seed, Math.round(x), 9) > 0.6 ? 1 : 0);
      for (let q = 0; q < len; q++) fig.put(Math.round(ox + x), Math.round(oy + y - 1 - q), q === len - 1 ? C.bone[4] : C.bone[3], { tag: 8 }, 5, 0, 0, 0);
    }
  }
  // hair: a few long 1 px strands off the back of the skull (the sheet's mane, thinned), and two wisps on the crown
  const HAIR = 15;
  for (let k = 0; k < HAIR; k++) {
    const a = rand01(seed, k, 21), b = rand01(seed, k, 22);
    const ang0 = -1.2 + (k / (HAIR - 1)) * 2.1 + (a - 0.5) * 0.3;     // around the back of the skull
    let x = CR.cx + Math.cos(ang0) * (CR.rx - 3), y = CR.cy + Math.sin(ang0) * (CR.ry - 3);
    const len = 22 + b * 30, dir = 0.55 + (k / (HAIR - 1)) * 0.9 + (a - 0.5) * 0.35;
    for (let s = 0; s < len; s++) {
      const dd = dir + Math.sin(s * 0.18 + k * 1.7) * 0.3 + s * 0.015;
      x += Math.cos(dd) * 0.9; y += Math.sin(dd) * 0.9;
      const bx = Math.round(ox + x), by = Math.round(oy + y);
      if (bx >= W - 1 || by >= H - 1) break;
      if (sc.m[by * W + bx] && s < 4) continue;
      fig.put(bx, by, (k & 1) ? (s < len * 0.5 ? C.bone[1] : C.soot[3]) : (s < len * 0.6 ? C.soot[2] : C.bone[0]), { tag: 5 }, 2, 0, 0, 0);
    }
  }
  // the neck's ragged lower edge: skin hanging in strips
  for (let x = 58; x <= 90; x += 2) {
    const len = 2 + Math.floor(rand01(seed, x, 31) * 6);
    let top = -1; for (let y = 100; y > 80; y--) if (sc.m[(oy + y) * W + ox + x]) { top = y; break; }
    if (top < 0) continue;
    for (let k = 1; k <= len && oy + top + k < H - 1; k++) fig.put(ox + x, oy + top + k, k > len - 2 ? C.soot[2] : C.bone[1], { tag: 6 }, 2, 0, 0, 0);
  }
  // coins tumbling into the starving gulp (S7 #7-#9)
  if (S.coins) for (const [x, y] of [[8, 54], [4, 72], [12, 88]]) coinInto(fig, ox + x, oy + y);
  fig.cleanup();
  fig.finishOutline();
  markRim(fig, new Set([7]));   // the lips (S7 #6: the starving gulp's lips are rimmed)
  markRim(fig, new Set([4]));   // and the eye sockets
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox, oy };
}

function coinInto(fig, x, y) {
  const P = ['.##.', '#++#', '#++#', '.##.'];
  P.forEach((row, j) => { for (let i = 0; i < 4; i++) { const ch = row[i]; if (ch === '.') continue; fig.put(x + i, y + j, ch === '#' ? C.rust[3] : C.rust[4], { tag: 10 }, 3, 0, 0, 0); } });
}

// ---- the hands -------------------------------------------------------------------------------------------

export const HAND_POSES = Object.freeze(['open', 'raise', 'slam', 'grip', 'slump']);
const HHM = 3;
/** per pose: wrist, forearm end, knuckle line, finger curls (deg per segment), spread */
const HAND_POSE = Object.freeze({
  open: { fore: [58, 2], wrist: [44, 16], knuck: [30, 32], curl: 14, spread: 12, len: 1, droop: -6 },
  raise: { fore: [58, 2], wrist: [44, 14], knuck: [32, 28], curl: 40, spread: 11, len: 1, droop: -14 },
  slam: { fore: [56, 6], wrist: [42, 26], knuck: [30, 46], curl: -4, spread: 26, len: 0.95, droop: 0 },
  grip: { fore: [58, 0], wrist: [42, 18], knuck: [30, 34], curl: 88, spread: 5, len: 0.9, droop: 0 },
  slump: { fore: [62, 18], wrist: [46, 34], knuck: [30, 52], curl: 8, spread: 18, len: 0.95, droop: 20 },
});

/** One hand (the LEFT hand, palm down), 64 x 80 art box, forearm leaving the box's top right. */
export function paintHand(pose = 'open', seed = 0x68a7) {
  const S = HAND_POSE[pose] ?? HAND_POSE.open;
  const W = 64 + HHM * 2, H = 80 + HHM * 2, fig = new Fig(W, H, HHM, HHM);
  fig.outline = OUT;
  const skin = { ramp: C.bone, base: 2, lo: 0, hi: 3, h: 6, tag: 1 }, dim = { ...skin, base: 1, tag: 2, far: true };
  const [fx, fy] = S.fore, [wx, wy] = S.wrist, [kx, ky] = S.knuck;
  // forearm (a gaunt one: two bones under the skin), wrist, back of the hand
  fig.limb(fx, fy, wx, wy, 6.5, 5.5, skin);
  fig.limb(fx + 3, fy + 2, wx + 2, wy, 2.2, 2, { ...skin, base: 3, hi: 3, h: 9 });   // the ulna's ridge catches light
  const back = [[wx - 7, wy - 2], [wx + 7, wy + 1], [kx + 15, ky - 1], [kx + 12, ky + 3], [kx - 10, ky + 3], [kx - 13, ky - 2]];
  fig.poly(back, { ...skin, h: 7 }, (x, y, u) => (u < 0.25 ? 0 : u > 0.8 ? -1 : 0));
  // tendons on the back of the hand
  for (let f = 0; f < 4; f++) {
    const tx = kx - 12 + f * 8.5;
    fig.line(wx - 2 + f * 2, wy + 2, tx, ky - 1, C.bone[3], { tag: 1, h: 8 });
  }
  // four fingers, three segments each, knuckle balls; the far fingers one step darker
  const segs = [14, 12, 9].map((v) => v * S.len);
  for (let f = 0; f < 4; f++) {
    const sx = kx - 12 + f * 8.5, sy = ky + (f === 0 || f === 3 ? 2 : 0);
    let a = (90 + (f - 1.5) * S.spread + S.droop) * Math.PI / 180, x = sx, y = sy;
    const st = f < 2 ? skin : dim;
    fig.ball(x, y, 3, 3, { ...st, h: 8 });
    for (let s = 0; s < 3; s++) {
      a += (S.curl * (s === 0 ? 0.3 : s === 1 ? 0.8 : 1.2)) * Math.PI / 180 * (S.curl > 60 && f === 3 ? 0.85 : 1);
      const ex = x + Math.cos(a) * segs[s], ny = y + Math.sin(a) * segs[s];
      fig.limb(x, y, ex, ny, s === 0 ? 2.1 : 1.8, s === 2 ? 1.0 : 1.6, { ...st, h: 7 - s });
      if (s < 2) fig.ball(ex, ny, s === 0 ? 2.6 : 2.2, s === 0 ? 2.6 : 2.2, { ...st, h: 7 });
      x = ex; y = ny;
    }
    // the claw: a dark hooked nail
    const cx2 = x + Math.cos(a + 0.5) * 3, cy2 = y + Math.sin(a + 0.5) * 3;
    fig.line(x, y, cx2, cy2, C.soot[2], { tag: 3, h: 6 });
    fig.dot(cx2, cy2 + 1, C.soot[1], { tag: 3, h: 6 });
  }
  // the thumb: from the wrist's inner side, down and in
  {
    const ta = (pose === 'grip' ? 160 : pose === 'slam' ? 150 : 125) * Math.PI / 180;
    const t0x = wx - 4, t0y = wy + 8, t1x = t0x + Math.cos(ta) * 9, t1y = t0y + Math.sin(ta) * 9, t2x = t1x + Math.cos(ta + 0.5) * 7, t2y = t1y + Math.sin(ta + 0.5) * 7;
    fig.limb(t0x, t0y, t1x, t1y, 3.2, 2.6, { ...skin, h: 9 });
    fig.ball(t1x, t1y, 2.6, 2.6, { ...skin, h: 9 });
    fig.limb(t1x, t1y, t2x, t2y, 2.3, 1.4, { ...skin, h: 8 });
    fig.line(t2x, t2y, t2x - 2, t2y + 2, C.soot[2], { tag: 3, h: 7 });
  }
  // the forearm leaves the box: a ragged sleeve of skin where it meets the dark (no cut stump: it continues off-frame)
  for (let x = fx - 8; x <= fx + 8; x++) for (let y = -HHM; y < fy + 2; y++) {
    const bx = HHM + x, by = HHM + y;
    if (bx < 0 || by < 0 || bx >= W || by >= H) continue;
    if (fig.covered(bx, by)) fig.put(bx, by, y < fy - 3 ? C.soot[2] : y < fy ? C.soot[3] : C.bone[1], { tag: 4 }, 4, 0, 0, 0);
  }
  fig.separate(new Set([1]), new Set([3]));
  fig.cleanup();
  fig.finishOutline();
  markRim(fig, new Set([1, 2, 3, 4]));     // the whole hand rims during its wind-up and while it strikes
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox: HHM, oy: HHM };
}

// ---- small pieces ------------------------------------------------------------------------------------------

/** the bronze offering bell, 44 x 44 box (+2 margin): crown loop, shoulder, invented band of dots, flared lip */
export function paintBell(seed = 0xbe11) {
  const W = 48, H = 48, fig = new Fig(W, H, 2, 2);
  fig.outline = C.rust[0];
  const br = { ramp: C.rust, base: 2, lo: 0, hi: 4, h: 6, tag: 1, mat: MAT.ACTOR };
  // crown loop
  for (let a = 0; a < 360; a += 6) { const r = a * Math.PI / 180; fig.dot(22 + Math.cos(r) * 5, 6 + Math.sin(r) * 4.5, a > 200 && a < 340 ? C.rust[3] : C.rust[2], { tag: 1, h: 5 }); }
  const prof = (y) => (y < 10 ? 0 : y < 14 ? 9 + (y - 10) * 1.6 : y < 34 ? 15.5 + (y - 14) * 0.12 : 18 + (y - 34) * 0.55);
  const pts = [];
  for (let y = 10; y <= 43; y++) pts.push([22 - prof(y), y]);
  for (let y = 43; y >= 10; y--) pts.push([22 + prof(y), y]);
  fig.poly(pts, br, (x, y, u) => {
    if (y >= 24 && y <= 26) return (Math.round(x) & 3) === 1 ? 1 : -1;           // the dotted band (invented marks, no script)
    if (y === 33 || y === 39) return -1;
    if (y >= 41) return u < 0.3 ? 0 : -1;
    return u < 0.2 ? 1 : u < 0.5 ? 0 : u > 0.85 ? -2 : -1;
  }, 0.6);
  for (let x = 6; x <= 38; x++) fig.dot(x, 43, C.soot[1], { tag: 2, h: 2 });
  fig.cleanup(); fig.finishOutline(); markRim(fig, new Set([1]));
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox: 2, oy: 2 };
}

/** a falling offering coin (a holed copper cash), 2 frames: face and edge */
export function paintCoin(k = 0) {
  const b = new PixelBuf(6, 6, MAT.ACTOR);
  const P = k === 0 ? ['.####.', '#3443#', '#4..3#', '#4..3#', '#3332#', '.####.'] : ['..##..', '..43..', '..43..', '..43..', '..32..', '..##..'];
  P.forEach((row, y) => { for (let x = 0; x < 6; x++) { const ch = row[x]; if (ch === '.') continue; const c = ch === '#' ? C.rust[1] : C.rust[+ch]; b.set(x, y, c, MAT.ACTOR, 3, ch === '4' ? E(0.2) : 0); } });
  return b;
}
/** a Joss mote lying on the floor (the coin's glint pulses in the view) */
export function paintMote(k = 0) {
  const b = new PixelBuf(5, 3, MAT.ACTOR);
  const P = k === 0 ? ['.###.', '#434#', '.###.'] : ['.#4#.', '#343#', '.###.'];
  P.forEach((row, y) => { for (let x = 0; x < 5; x++) { const ch = row[x]; if (ch === '.') continue; b.set(x, y, ch === '#' ? C.rust[2] : C.rust[+ch], MAT.ACTOR_EMISSIVE, 2, ch === '4' ? E(0.45) : E(0.1)); } });
  return b;
}
/** an ember of the Furnace Arc (flight, 2 frames) and its burn on the floor (2 frames) */
export function paintEmber(k = 0) {
  const flight = k < 2, b = new PixelBuf(flight ? 7 : 12, flight ? 7 : 10, MAT.ACTOR_EMISSIVE);
  if (flight) {
    const P = k === 0 ? ['..1....', '.121...', '12432..', '.2443..', '..232..', '...2...', '.......'] : ['...1...', '..232..', '.2443..', '12432..', '.121...', '..1....', '.......'];
    P.forEach((row, y) => { for (let x = 0; x < 7; x++) { const ch = row[x]; if (ch === '.') continue; b.set(x, y, C.verm[+ch], MAT.ACTOR_EMISSIVE, 3, E(+ch >= 3 ? 0.8 : 0.4)); } });
  } else {
    for (let x = 0; x < 12; x++) {
      const h = Math.round(3 + 5 * Math.abs(Math.sin((x + k * 3) * 0.9)) * (x > 1 && x < 10 ? 1 : 0.4));
      for (let y = 0; y < h; y++) { const s = y === 0 ? 1 : y < h * 0.5 ? 3 : 4; b.set(x, 9 - y, C.verm[Math.min(4, s + (y > 2 && ((x + k) & 1) ? 0 : 0))], MAT.ACTOR_EMISSIVE, 2, E(s >= 3 ? 0.7 : 0.35)); }
    }
  }
  return b;
}
/** a starving jaw rising out of the floor: a mandible of bone with teeth, 36 x 44 */
export function paintJaw(seed = 0x1a3) {
  const W = 40, H = 48, fig = new Fig(W, H, 2, 2);
  fig.outline = OUT;
  const st = { ramp: C.bone, base: 2, lo: 0, hi: 3, h: 6, tag: 1 };
  // the two rami rise, the arch of the jaw opens upward
  fig.poly([[2, 44], [6, 18], [10, 8], [14, 16], [12, 44]], st);
  fig.poly([[34, 44], [30, 18], [26, 8], [22, 16], [24, 44]], { ...st, far: true });
  fig.poly([[4, 44], [32, 44], [30, 36], [6, 36]], st, (x, y, u) => (u < 0.3 ? 0 : -1));
  for (let x = 6; x <= 30; x += 3) for (let k = 0; k < 3 + (rand01(seed, x, 1) > 0.5 ? 1 : 0); k++) fig.dot(x, 35 - k, k === 0 ? C.bone[3] : C.bone[4], { tag: 2, h: 7 });
  for (let y = 12; y <= 32; y += 4) { fig.dot(9, y, C.bone[4], { tag: 2, h: 7 }); fig.dot(27, y, C.bone[3], { tag: 2, h: 7 }); }
  fig.cleanup(); fig.finishOutline(); markRim(fig, new Set([1, 2]));
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox: 2, oy: 2 };
}
/** the brass rooster (craving's animal) bursting free, 24 x 20, wings up (k 0) / down (k 1) */
export function paintRooster(k = 0) {
  const W = 26, H = 22, fig = new Fig(W, H, 1, 1);
  fig.outline = C.rust[0];
  const br = { ramp: C.rust, base: 3, lo: 1, hi: 4, h: 5, tag: 1, mat: MAT.ACTOR_EMISSIVE, e: 0.25 };
  fig.ball(12, 12, 6.5, 5, br, -10);                          // body
  fig.ball(18, 6, 3, 3.2, br);                                // head
  fig.poly([[21, 6], [24, 7], [21, 8]], { ...br, base: 4 });   // beak
  for (const [x, y] of [[17, 2], [18, 1], [19, 2]]) fig.dot(x, y, C.verm[2], { tag: 2, h: 6 });   // comb
  fig.dot(19, 9, C.verm[2], { tag: 2, h: 6 });                // wattle
  // tail: three sickle feathers sweeping back and up
  for (let f = 0; f < 3; f++) for (let s = 0; s < 8; s++) fig.dot(6 - s * 0.8, 10 - f * 2 - Math.sin(s * 0.45) * 5, ci(C.rust, 4 - (f === 1 ? 0 : 1)), { tag: 1, h: 4 });
  // wing
  const wy = k === 0 ? -6 : 4;
  fig.poly([[9, 10], [16, 9], [13, 10 + wy], [7, 9 + wy * 0.6]], { ...br, base: 4 });
  fig.dot(19, 5, C.soot[0], { tag: 3, h: 6 });
  fig.cleanup(); fig.finishOutline();
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox: 1, oy: 1 };
}
/**
 * The small starved preta she shrinks to: pearl light, a hunched little body with the realm's belly and a
 * needle-thin throat, kneeling. pose: kneel | reach | eat. 16 x 22, feet on the bottom row.
 */
export function paintSmall(pose = 'kneel') {
  const W = 20, H = 26, fig = new Fig(W, H, 2, 2);
  fig.outline = C.pearl[0];
  const pl = { ramp: [C.bone[2], C.bone[3], C.bone[4], C.pearl[0]], base: 2, lo: 1, hi: 3, h: 5, tag: 1, mat: MAT.ACTOR_EMISSIVE, e: 0.16 };
  const bend = pose === 'eat' ? 4 : pose === 'reach' ? 2 : 0;
  fig.ball(8, 16, 4.6, 4.2, pl);                              // the belly (still round: the hunger is leaving last)
  fig.limb(8, 13, 9 - bend * 0.5, 7 + bend, 1, 1, pl);        // needle throat
  fig.ball(9.5 - bend * 0.8, 5 + bend, 3.2, 3, pl);           // head, bowed
  fig.dot(8 - bend * 0.8, 5 + bend, C.bone[1], { tag: 2, h: 5 });   // the eye: a dark seed, no anime face
  fig.limb(6, 18, 4, 21, 1.4, 1.1, { ...pl, base: 1 });       // knees on the floor
  fig.limb(10, 18, 12, 21, 1.4, 1.1, pl);
  const hx = pose === 'reach' ? 15 : pose === 'eat' ? 7 - bend * 0.5 : 11, hy = pose === 'reach' ? 19 : pose === 'eat' ? 7 + bend : 16;
  fig.limb(10, 13, hx, hy, 1.1, 1, pl);                        // the arm (to the grain, to the mouth)
  fig.cleanup(); fig.finishOutline();
  return { fig, buf: fig.buf, rim: fig.rim, tag: fig.tag, w: W, h: H, ox: 2, oy: 2 };
}
/** one offered grain of light */
export function paintGrain() { const b = new PixelBuf(2, 2, MAT.ACTOR_EMISSIVE); b.set(0, 0, C.pearl[1], MAT.ACTOR_EMISSIVE, 2, E(0.3)); b.set(1, 0, C.pearl[0], MAT.ACTOR_EMISSIVE, 2, E(0.22)); b.set(0, 1, C.pearl[0], MAT.ACTOR_EMISSIVE, 2, E(0.22)); return b; }

// ---- the belly: the arena's far set piece ---------------------------------------------------------------------

/** the dome's top edge y at world x (B = ARENA.BELLY) */
export function bellyTop(B, x) {
  const rx = (B.x1 - B.x0) / 2, u = (x - B.cx) / rx;
  if (u <= -1 || u >= 1) return B.base;
  return B.base - (B.base - B.top) * Math.pow(1 - u * u, 0.62);
}

/** the belly's crack network: { x, y, w } points, seeded by the room seed and the piece's geometry (never list order) */
function bellyCracks(B, seed) {
  const pts = [];
  // seams open where the skin is stretched thinnest: low on the belly, wandering up from the floor line and out
  // from under the navel, forking once or twice. They never meet in one point (no starburst).
  const trunks = 11;
  for (let t = 0; t < trunks; t++) {
    const u = -0.78 + (t / (trunks - 1)) * 1.56 + (rand01(seed, t, 9) - 0.5) * 0.08;
    let x = B.cx + u * (B.x1 - B.x0) / 2, y = B.base - 8 - rand01(seed, t, 8) * 26;
    let a = -Math.PI / 2 + u * 0.9 + (rand01(seed, t, 1) - 0.5) * 0.5;
    const len = 34 + rand01(seed, t, 2) * (62 - Math.abs(u) * 30);
    const forks = [];
    for (let s = 0; s < len; s++) {
      a += (rand01(seed, t * 97 + s, 3) - 0.5) * 0.5;
      x += Math.cos(a); y += Math.sin(a) * 0.9;
      if (y > B.base - 2 || y < bellyTop(B, x) + 14) break;
      pts.push([Math.round(x), Math.round(y), s < len * 0.35 ? 2 : 1]);
      if (s === Math.round(len * 0.45) || (s === Math.round(len * 0.75) && rand01(seed, t, 6) > 0.4)) forks.push([x, y, a + (rand01(seed, t, s) > 0.5 ? 0.8 : -0.8)]);
    }
    for (const [fx, fy, fa] of forks) {
      let xx = fx, yy = fy, aa = fa;
      for (let s = 0; s < 14 + rand01(seed, t, 7) * 18; s++) {
        aa += (rand01(seed, t * 31 + s, 5) - 0.5) * 0.5;
        xx += Math.cos(aa); yy += Math.sin(aa) * 0.9;
        if (yy > B.base - 2 || yy < bellyTop(B, xx) + 14) break;
        pts.push([Math.round(xx), Math.round(yy), 1]);
      }
    }
  }
  return pts;
}

/**
 * Paint the belly onto the room's BACK plane, only where the plane is still empty (shelves and hangers
 * painted earlier stay in front). A furnace of stretched skin: dark at the crown where the cave's shade
 * holds it, banked-coal warm toward the navel, horizontal stretch folds that follow the dome, faint ribs
 * fanning from a sternum line on the upper half, a pinched navel knot and ember cracks that light the room.
 * Explicit normals (the dome) so the room lights read it as round.
 * @param {PixelBuf} buf @param {{ cx: number, x0: number, x1: number, top: number, base: number }} B @param {number} seed
 */
export function paintBelly(buf, B, seed) {
  const rx = (B.x1 - B.x0) / 2, ry = B.base - B.top;
  const cracks = new Set(bellyCracks(B, seed).map(([x, y, w]) => (w > 1 ? [`${x},${y}`, `${x + 1},${y}`] : [`${x},${y}`])).flat());
  const nav = [B.cx + 14, B.base - 92];
  for (let y = Math.floor(B.top); y < B.base; y++) for (let x = B.x0; x <= B.x1; x++) {
    const top = bellyTop(B, x);
    if (y < top) continue;
    if (buf.covered(x, y)) continue;
    const u = (x - B.cx) / rx, v = (B.base - y) / ry;                  // u -1..1 across, v 0 (base) .. 1 (crown)
    const nz = Math.sqrt(Math.max(0.05, 1 - u * u - Math.max(0, v - 0.35) ** 2 * 0.8)), nx = u * 0.85, ny = -Math.max(0, v - 0.25) * 0.9;
    // the inner glow: strongest low and just left of the navel, falling to the dark crown and the flanks
    const gx = (x - (nav[0] - 30)) / 150, gy = (y - (nav[1] + 34)) / 110;
    const glow = Math.exp(-(gx * gx + gy * gy) * 1.25);
    const edge = 1 - Math.min(1, Math.max(Math.abs(u), 0) ** 6);
    // fold lines: stretch creases that follow the dome's contour (lines of constant height under its top),
    // spaced wider toward the base, broken where the skin is pulled smooth
    const cv = (B.base - y) / Math.max(1, B.base - top);                 // 0 at the floor, 1 at the dome's edge
    const fy = Math.sqrt(Math.max(0, cv)) * 9.5 + Math.sin(x * 0.05) * 0.18;
    const fr = fy - Math.floor(fy), broken = fbm(seed + 3 >>> 0, x, Math.floor(fy) * 40, 40, 2) < 0.42;
    const fold = broken || cv > 0.9 ? 99 : fr < 0.09 ? 0.5 : fr < 0.2 ? 1.5 : 99;
    // ribs: on the upper half, arcs fanning from a sternum line at cx + 18
    const sx = B.cx + 18 - (B.base - y) * 0.05;
    const ribBand = v > 0.5 && v < 0.92 && Math.abs(x - sx) > 7 && Math.abs(x - sx) < rx * 0.78;
    const dd = Math.abs(x - sx) / rx, q = y - 74 * Math.pow(dd, 1.5) + (x > sx ? 0 : 6);     // ribs arc down toward the flanks
    const rp = ribBand ? ((q % 22) + 22) % 22 : 99;
    const rib = rp < 3.2 && fbm(seed + 5 >>> 0, x, y, 30, 1) > 0.3;
    const ribShade = rp >= 3.2 && rp < 4.6;
    const sternum = v > 0.42 && v < 0.95 && Math.abs(x - sx) <= 2;
    // value: 0..4 on a joined ramp (soot for the crown and flanks, rust where the furnace shows through)
    let val = 0.4 + glow * 3.1 + (v < 0.12 ? 0.3 : 0) - (v > 0.7 ? (v - 0.7) * 3 : 0) - (1 - edge) * 1.2;
    const n = fbm(seed >>> 0, x * 0.6, y, 60, 2);
    val += (n > 0.62 ? 0.5 : n < 0.36 ? -0.5 : 0);
    let c, e = 0, h = 6 + nz * 10, mat = MAT.BACKWALL;
    const lvl = Math.round(val);
    const warm = glow > 0.18 && v < 0.72;
    c = warm ? ci(C.rust, clamp(lvl, 0, 3)) : ci(C.soot, clamp(lvl + 1, 1, 4));
    if (fold < 1) { c = warm ? ci(C.rust, lvl - 1) : ci(C.soot, lvl); h -= 2; }
    else if (fold < 2.2) { c = warm ? ci(C.rust, lvl + 1 > 3 ? 3 : lvl + 1) : ci(C.soot, lvl + 2); h += 1; }
    if (rib) { c = ci(C.bone, clamp(Math.round(0.6 + glow * 2.4 + (rp < 1 ? 0.6 : 0)), 0, 3)); h += 3; }
    else if (ribShade) c = ci(C.soot, clamp(lvl, 1, 3));
    if (sternum) { c = ci(C.bone, clamp(Math.round(1 + glow * 2), 0, 3)); h += 2; }
    // the navel knot: a pinched pucker of skin
    const nd = Math.hypot((x - nav[0]) / 3, (y - nav[1]) / 7);
    if (nd < 1) { c = Math.abs(x - nav[0]) < 1 ? C.rust[0] : ci(C.rust, 3); h += (1 - nd) * 3; }
    else if (nd < 2.4 && Math.abs(((Math.atan2(y - nav[1], x - nav[0]) * 4 / Math.PI) % 1)) < 0.12) c = ci(C.rust, 1);   // the pucker's folds
    // the rim where it meets the floor: a dark band of shadow so it sits behind the boards
    if (y > B.base - 6) c = C.soot[1];
    if (cracks.has(`${x},${y}`) && y < B.base - 4) {
      const deep = glow > 0.35;
      c = deep ? C.verm[3] : C.verm[2]; e = E(deep ? 0.42 : 0.26); mat = MAT.BACKWALL; h -= 3;
    }
    buf.set(x, y, c, mat, Math.max(0, h), e, nx, ny);
  }
}

/**
 * Overlays the view draws over the painted belly: 'cracks' (the crack pixels alone, so their emissive
 * breathes through the sprite's emissive) or 'wrath' (the same pixels in wrath magenta: the Furnace Arc's
 * wind-up tell, never baked). Returns { buf, x, y } in world px.
 */
export function bellyOverlay(B, seed, kind = 'cracks') {
  const x0 = B.x0, y0 = Math.floor(B.top), w = B.x1 - B.x0 + 1, h = B.base - y0;
  const buf = new PixelBuf(w, h, MAT.ACTOR_EMISSIVE);
  for (const [x, y, wd] of bellyCracks(B, seed)) {
    if (y >= B.base - 4) continue;
    for (let k = 0; k < wd; k++) {
      const bx = x + k - x0, by = y - y0;
      if (kind === 'wrath') buf.set(bx, by, wd > 1 ? C.wrath[2] : C.wrath[1], MAT.ACTOR_EMISSIVE, 2, E(0.9));
      else buf.set(bx, by, wd > 1 ? C.verm[3] : C.verm[2], MAT.ACTOR_EMISSIVE, 2, E(0.4));
    }
  }
  return { buf, x: x0, y: y0 };
}
