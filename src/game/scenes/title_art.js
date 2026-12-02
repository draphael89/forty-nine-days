// The title screen, painted in code (reference: refs/locked/S9b, the title in the Ford of Lamps).
// One night illustration of the hub in five planes, every pixel a hub / hero / ui palette entry:
//   sky    stepped indigo bands round a low moon, hazy far ridges, pagoda roofs in the mist
//   wheel  the broken stone Wheel in front of the moon: SIX spokes and a rim of twelve segments
//          (DECISIONS D10: S9b's eight are not copied), its reflection and spoke shadow on the water
//   near   two lamp-niche walls, pennant catenaries, the waterfall, the quay with the soul on it
//   fg     the near-black frame: stone teeth and ropes above, pots, posts and a rope below
//   title  FORTY-NINE DAYS in block display glyphs with a lamp-light halo
// Value design first (lead notes R4): a bright hazy far plane behind dark architecture, warm
// pools that reach highlights, a near-black foreground of 8-15% (LOCK 5.3).
//
// The scene draws these as flat sprites and animates small things on top (flames, mist, the
// waterfall, the scarf). Painted once per seed; deterministic (rand01 / fbm only).
//
// Owner: SHELL. DOM-free (Node sheets and checks bake the same pixels).

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt } from '../../engine/art/palette.js';
import { rand01, fbm } from '../../engine/core/rng.js';

const U = MAT.UI;
export const TW = 640, TH = 360;
const R = (name) => [0, 1, 2, 3, 4].map((i) => rampAt(name, i));
const SKY = R('hub.night_indigo'), MIST = R('hub.mist_silver'), STONE = R('hub.wet_stone'), LAMP = R('hub.butter_lamp'),
  WATER = R('hub.mirror_water'), MAROON = R('hub.faded_maroon');
const INK = WATER[0];                 // the frame's near-black (never #000000: D10)
const HK = [0, 1, 2, 3].map((i) => rampAt('hero.hero_ink', i)), BONE = [0, 1, 2, 3].map((i) => rampAt('hero.hero_bone', i)),
  CY = [0, 1, 2, 3, 4].map((i) => rampAt('hero.soul_cyan', i));
const PEARL = [rampAt('ui.pickup_pearl', 0), rampAt('ui.pickup_pearl', 1)];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
/** a ramp step from a continuous value: flat bands, ordered dither only in a narrow seam */
function band(v, x, y, seam = 0.3) {
  const s = Math.floor(v), f = v - s, lo = 0.5 - seam / 2;
  return f <= lo ? s : f >= lo + seam ? s + 1 : (bayer(x, y) < (f - lo) / seam ? s + 1 : s);
}
const clampI = (i, n = 4) => (i < 0 ? 0 : i > n ? n : i);

/** Geometry shared with the scene and the checks. */
export const TITLE = Object.freeze({
  moon: { cx: 198, cy: 132, r: 43 },
  wheel: { cx: 218, cy: 160, R: 112, rim: 18, hub: 22, hole: 7, spokes: 6, spokeHalf: 5, segments: 12 },
  waterY: 250, quayY: 294, quayX0: 26, quayX1: 356, wallTop: 228,
  hero: { x: 150, feetY: 294 },
  logo: { x: 352, y: 54 }, menu: { x: 462, y: 150 },
});

/** @param {PixelBuf} b */
const px = (b, x, y, c) => b.set(x, y, c, U, 0, 0, 0, 0);

// ---- sky -----------------------------------------------------------------------------------------
function skyStep(x, y) {
  const m = TITLE.moon, d = Math.hypot(x - m.cx, (y - m.cy) * 1.08);
  let v = 1.1 + 3.1 * Math.exp(-Math.max(0, d - m.r) / 104);
  v += Math.max(0, Math.min(1, (y - 140) / 80)) * 0.9;         // horizon haze
  v -= Math.max(0, (60 - y) / 60) * 0.5;                        // the vault darkens overhead
  return clampI(band(Math.max(0.6, Math.min(4, v)), x, y, 0.22));
}

function paintSky(seed) {
  const b = new PixelBuf(TW, TH, U), m = TITLE.moon;
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) px(b, x, y, SKY[skyStep(x, y)]);
  // a few faint stars in the dark vault only
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand01(seed + 1, i, 0) * TW), y = Math.floor(rand01(seed + 2, i, 0) * 110);
    if (skyStep(x, y) <= 1) px(b, x, y, i % 4 === 0 ? MIST[3] : MIST[1]);
  }
  // the moon: a pale disc, two flat maria, a brighter limb on the upper left
  for (let y = m.cy - m.r; y <= m.cy + m.r; y++) for (let x = m.cx - m.r; x <= m.cx + m.r; x++) {
    const dx = x - m.cx, dy = y - m.cy, d = Math.hypot(dx, dy);
    if (d > m.r + 0.3) continue;
    const mare = fbm(seed + 5, x, y, 15, 2) > 0.57 && d < m.r - 4;
    let c = mare ? MIST[3] : MIST[4];
    if (!mare && d < m.r - 2 && dx + dy < -m.r * 0.55) c = PEARL[1];
    if (d > m.r - 1.2 && dx + dy > 0) c = MIST[3];
    px(b, x, y, c);
  }
  // far ridge in the haze (lighter than the vault, darker than the glow), then the cave's shoulders
  for (let x = 0; x < TW; x++) {
    const ridge = 196 + (fbm(seed + 9, x, 0, 70, 3) - 0.5) * 60;
    for (let y = Math.floor(ridge); y < TITLE.waterY; y++) px(b, x, y, SKY[band(3 + Math.min(0.45, (y - ridge) / 90), x, y, 0.3) > 3 ? 3 : 3]);
    const left = 34 + x * 1.02 + (fbm(seed + 11, x, 0, 46, 3) - 0.5) * 70 + (x > 120 ? (x - 120) * 1.4 : 0);
    const rx = TW - 1 - x;
    const right = 22 + rx * 0.86 + (fbm(seed + 12, x, 0, 50, 3) - 0.5) * 76 + (rx > 150 ? (rx - 150) * 1.5 : 0);
    const top = Math.min(left, right), isLeft = left < right;
    for (let y = Math.max(0, Math.floor(top)); y < TITLE.waterY; y++) {
      // a calm mass; one lighter facet where it turns toward the moon, haze eating its foot
      const edge = y - top, face = isLeft ? fbm(seed + 13, x, y, 40, 2) : fbm(seed + 14, x, y, 40, 2);
      let s = 2;
      if (edge < 2.5 && ((isLeft && x > 40) || (!isLeft && x < TW - 60))) s = 3;
      else if (face > 0.62) s = 1;
      if (y > 206) s = band(2 + (y - 206) / 44, x, y, 0.5) >= 3 ? 3 : s;
      px(b, x, y, SKY[s]);
    }
  }
  paintPagoda(b, 528, 250, 1.0, 1);
  paintPagoda(b, 404, 250, 0.55, 2);
  return b;
}

/** A tiered roof silhouette standing in the mist (no detail sharper than the play plane: LOCK 1.2). */
function paintPagoda(b, cx, base, k, step) {
  const tiers = 4;
  let y = base;
  for (let t = 0; t < tiers; t++) {
    const w = Math.round((54 - t * 11) * k), h = Math.round((24 - t * 2) * k), roofW = Math.round(w * 0.72 + 10 * k);
    y -= h;
    for (let yy = 0; yy < h; yy++) for (let x = -Math.floor(w / 2); x <= Math.floor(w / 2); x++) {
      const s = base - (y + yy) < 16 * k ? step + 1 : step;
      // open storeys: dark posts with the haze between them
      const post = Math.abs(x) % Math.max(5, Math.round(9 * k)) < 2 || yy < 2;
      if (post || t === 0 && yy > h - 4) px(b, cx + x, y + yy, SKY[s]);
      else if (step === 1 && (x + yy) % 2 === 0) px(b, cx + x, y + yy, SKY[s]);
    }
    // the roof: a low sweep with upturned eaves
    const rh = Math.max(3, Math.round(6 * k));
    y -= rh;
    for (let yy = 0; yy < rh; yy++) {
      const half = Math.round(roofW * (0.45 + 0.55 * (yy / (rh - 1 || 1))));
      for (let x = -half; x <= half; x++) px(b, cx + x, y + yy, SKY[step]);
    }
    px(b, cx - roofW - 1, y + rh - 2, SKY[step]); px(b, cx + roofW + 1, y + rh - 2, SKY[step]);
    px(b, cx - roofW - 2, y + rh - 3, SKY[step]); px(b, cx + roofW + 2, y + rh - 3, SKY[step]);
  }
  for (let yy = 1; yy <= Math.round(10 * k); yy++) px(b, cx, y - yy, SKY[step]);
}

// ---- the Wheel -----------------------------------------------------------------------------------
/**
 * Coverage and tone of the Wheel at a point, in wheel space (dx, dy from its centre).
 * Returns -1 (empty) or a wet_stone step 0..4. Six spokes, twelve rim segments, one segment broken
 * out at one o'clock and its neighbour slipped.
 * @param {number} dx @param {number} dy @param {number} seed @param {number} [spokes]
 */
export function wheelAt(dx, dy, seed, spokes = TITLE.wheel.spokes) {
  const W = TITLE.wheel, d = Math.hypot(dx, dy);
  if (d > W.R + 9) return -1;
  const ang = Math.atan2(dy, dx), deg = (ang * 180) / Math.PI;       // 0 east, -90 north
  // the slipped segment is drawn from a shifted centre
  const sdx = dx - 7, sdy = dy - 5, sd = Math.hypot(sdx, sdy), sdeg = (Math.atan2(sdy, sdx) * 180) / Math.PI;
  const jag = (fbm(seed + 31, dx, dy, 5, 2) - 0.5) * 7;
  const lit = (-dx * 0.2 - dy * 0.55) / (d || 1);                       // sky light from above
  // hub
  if (d <= W.hub) {
    if (d <= W.hole) return -1;
    if (d <= W.hole + 1.5) return 0;
    if (d > W.hub - 5) return lit > 0.25 ? 3 : lit < -0.35 ? 1 : 2;
    if (d > W.hub - 7) return 1;
    const stud = Math.abs(((deg + 360 + 15) % 30) - 15) < 6 && d > W.hole + 5;
    return stud ? 3 : 2;
  }
  const rimIn = W.R - W.rim;
  const seg = Math.floor(((deg + 360 + 15) % 360) / (360 / W.segments));
  const tone = rand01(seed + 33, seg, 0) < 0.35 ? -1 : 0;                // whole segments a step darker: big calm masses
  const rimTone = (dd, a) => {
    const j = Math.abs((((a + 360 + 15) % 30) + 30) % 30 - 0) < 1.1 || Math.abs((((a + 360 + 15) % 30) + 30) % 30 - 30) < 1.1;
    if (j) return 0;                                                     // the joint between two segments
    if (dd > W.R - 2.2) return lit > 0.1 ? 3 : 1;                         // outer edge: lit on top, lost below
    if (dd < rimIn + 2.2) return lit < -0.1 ? 4 : 3;                     // inner edge catches the moon behind it
    if (dd < rimIn + 4) return 1;                                        // an incised line
    const worn = fbm(seed + 35, dx, dy, 17, 2) > 0.71;
    return clampI(2 + tone + (worn ? -1 : 0) + (lit > 0.6 ? 0 : 0), 3);
  };
  // rim, with the break
  if (d > rimIn && d <= W.R) {
    const gap = deg > -72 + jag && deg < -50 - jag * 0.4;
    const slipZone = deg >= -50 - jag * 0.4 && deg < -22;
    if (!gap && !slipZone) return rimTone(d, deg);
  }
  if (sd > rimIn && sd <= W.R && sdeg > -50 + jag * 0.3 && sdeg < -21) return rimTone(sd, sdeg);
  // spokes
  if (d > W.hub && d <= rimIn + 1) {
    for (let k = 0; k < spokes; k++) {
      const phi = (90 + (360 / spokes) * k) * (Math.PI / 180);
      const along = dx * Math.cos(phi) + dy * Math.sin(phi), across = -dx * Math.sin(phi) + dy * Math.cos(phi);
      if (along <= 0) continue;
      const half = W.spokeHalf + (along < W.hub + 6 ? 2 : 0) + (along > rimIn - 6 ? 2 : 0);   // flared feet
      if (Math.abs(across) > half) continue;
      const side = across * (Math.cos(phi) * 0.55 - Math.sin(phi) * 0.2);                  // which flank faces the sky
      if (Math.abs(across) > half - 1.3) return side < 0 ? 3 : 1;
      if (Math.abs(across) < 0.8) return 1;                                               // a groove down the middle
      return fbm(seed + 37, dx, dy, 11, 2) > 0.68 ? 1 : 2;
    }
  }
  return -1;
}

/** How many spokes a wheel function shows: dark-to-stone rises on a circle between hub and rim. */
export function countSpokes(seed, spokes = TITLE.wheel.spokes) {
  const W = TITLE.wheel, r = (W.hub + W.R - W.rim) / 2, n = 720;
  let count = 0, prev = wheelAt(Math.cos(-0.001) * r, Math.sin(-0.001) * r, seed, spokes) >= 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, on = wheelAt(Math.cos(a) * r, Math.sin(a) * r, seed, spokes) >= 0;
    if (on && !prev) count++;
    prev = on;
  }
  return count;
}

function paintWheel(seed, spokes) {
  const b = new PixelBuf(TW, TH, U), W = TITLE.wheel;
  for (let y = W.cy - W.R - 12; y <= Math.min(TITLE.waterY + 2, W.cy + W.R + 12); y++) for (let x = W.cx - W.R - 12; x <= W.cx + W.R + 20; x++) {
    let s = wheelAt(x - W.cx, y - W.cy, seed, spokes);
    if (s < 0) continue;
    // the foot of the Wheel stands in the mist: lifted a step and thinned toward the water
    const m = (y - (TITLE.waterY - 26)) / 26;
    if (m > 0) { if (bayer(x, y) < m * 0.75) { px(b, x, y, SKY[3]); continue; } if (s < 2) s = 2; }
    px(b, x, y, STONE[Math.min(4, s + 1)]);
  }
  return b;
}

// ---- water ---------------------------------------------------------------------------------------
function paintWater(b, sky, wheel, seed) {
  const W = TITLE.wheel;
  for (let y = TITLE.waterY; y < TH; y++) for (let x = 0; x < TW; x++) {
    const depth = y - TITLE.waterY;
    // the mirror: compressed, and broken sideways by ripple rows (LOCK 4.8: under its source, never perfect)
    const row = (y >> 1), shift = Math.round((rand01(seed + 41, row, 0) - 0.5) * Math.min(7, 1 + depth * 0.09));
    const sy = Math.round(TITLE.waterY - 1 - depth * 1.75), sx = x + shift;
    let step;
    if (sy < 0) step = 0;
    else {
      const wc = wheel.colorAt(sx, sy);
      const sk = sky.colorAt(sx, sy);
      const k = SKY.indexOf(sk);
      if (wc >= 0 && wc !== SKY[3]) step = 1;
      else if (k >= 0) step = Math.max(0, k - (depth > 60 ? 1 : 0));
      else step = 3;                                                // the moon
      if (k < 0 && wc < 0 && (y & 1) === 0 && depth < 70) step = 5; // moon glitter rows
    }
    // the spoke shadow: the Wheel's dark bars fan out across the water toward us (the hub's hero shape)
    const fx = (x - W.cx) / (1 + depth * 0.016), fy = W.cy + W.R - 30 - depth * 1.1;
    const fan = wheelAt(fx, fy - W.cy, seed);
    if (depth > 4 && depth < 64 && fan >= 0 && step > 1) step = Math.max(1, step - 2);
    step -= depth > 30 && rand01(seed + 43, row, 3) < 0.3 ? 1 : 0;   // darker ripple rows farther down
    if (step < 1) step = 1;                                           // the frame's ink stays the darkest value
    if (depth > 52 && step < 2 && rand01(seed + 44, row, 5) < 0.45) step = 2;   // long pale ripples near us
    px(b, x, y, step === 5 ? MIST[2] : WATER[clampI(step)]);
  }
}

// ---- lamp-niche walls ----------------------------------------------------------------------------------
/** @returns {{ x: number, y: number }[]} flame positions */
function paintWall(b, x0, x1, seed, brokenSide) {
  const top = TITLE.wallTop, bot = TITLE.quayY;
  const lamps = [];
  const edgeAt = (y) => {
    // the ruined end steps back as it rises
    const t = Math.max(0, (bot - y) / (bot - top));
    return Math.round(Math.pow(t, 1.4) * 26 + (rand01(seed + 51, (y / 9) | 0, 0) - 0.5) * 7);
  };
  for (let y = top; y < bot; y++) {
    const cut = edgeAt(y);
    const xa = brokenSide === 'right' ? x0 : x0 + cut, xb = brokenSide === 'right' ? x1 - cut : x1;
    for (let x = xa; x < xb; x++) {
      const e = y - top;
      let s = 1;
      if (e < 2) s = 3; else if (e < 4) s = 2;                         // the moonlit cap
      else if (e === 4) s = 0;
      else {
        const course = ((y - top - 5) / 13) | 0, joint = (y - top - 5) % 13 === 12;
        const stagger = course & 1 ? 17 : 0, vj = (x + stagger) % 34 === 0 && !joint;
        s = joint || vj ? 0 : fbm(seed + 53, x, y, 26, 2) > 0.64 ? 0 : 1;   // large calm blocks, clustered stains
      }
      px(b, x, y, STONE[s]);
    }
    // rubble crumbs at the broken end
    const ex = brokenSide === 'right' ? xb : xa - 1;
    if (y > bot - 10 && rand01(seed + 55, y, 1) < 0.6) for (let i = 0; i < 4 + (y - (bot - 10)); i++) px(b, brokenSide === 'right' ? ex + i : ex - i, y, STONE[rand01(seed + 56, y, i) < 0.5 ? 1 : 2]);
  }
  // two rows of arched niches, each a small warm room with a flame
  const NW = 14, NH = 19, pitch = 23;
  for (let row = 0; row < 2; row++) {
    const ny = top + 9 + row * 27;
    for (let nx = x0 + 6 + (row ? 0 : 0); nx + NW < x1 - 4; nx += pitch) {
      const cutTop = edgeAt(ny) + 5;
      if (brokenSide === 'right' ? nx + NW > x1 - cutTop : nx < x0 + cutTop) continue;
      const lit = rand01(seed + 57, nx, row) > 0.06;
      const fxp = nx + (NW >> 1), fyp = ny + NH - 7;
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
        const ax = x - (NW - 1) / 2, arch = y < 7 ? Math.hypot(ax, 7 - y) <= 7.2 : true;
        if (!arch) continue;
        const rim = y < 7 ? Math.hypot(ax, 7 - y) > 5.9 : (x === 0 || x === NW - 1);
        if (rim || y === NH - 1) { px(b, nx + x, ny + y, STONE[rim && y < 7 ? 3 : 0]); continue; }
        if (!lit) { px(b, nx + x, ny + y, STONE[0]); continue; }
        const d = Math.hypot(nx + x - fxp, (ny + y - fyp) * 0.9);
        px(b, nx + x, ny + y, d < 2.6 ? LAMP[2] : d < 5.2 ? LAMP[1] : y > NH - 5 ? LAMP[1] : LAMP[0]);
      }
      if (!lit) continue;
      // the lamp: a bowl, a flame of two pixels, a core
      px(b, fxp - 1, fyp + 3, LAMP[2]); px(b, fxp, fyp + 3, LAMP[3]); px(b, fxp + 1, fyp + 3, LAMP[2]);
      px(b, fxp, fyp + 2, LAMP[2]);
      px(b, fxp, fyp + 1, LAMP[4]); px(b, fxp, fyp, LAMP[3]); px(b, fxp, fyp - 1, LAMP[3]);
      lamps.push({ x: fxp, y: fyp });
      // light on the sill and a warm spill on the stone under it (every emitter lights its neighbours: LOCK 4.1)
      for (let x = 1; x < NW - 1; x++) px(b, nx + x, ny + NH - 1, LAMP[1]);
      for (let x = 2; x < NW - 2; x++) if (((x + row) & 1) === 0) px(b, nx + x, ny + NH, LAMP[0]);
    }
  }
  return lamps;
}

// ---- quay, pennants, waterfall, the soul --------------------------------------------------------------------
function paintQuay(b, seed) {
  const y0 = TITLE.quayY, h = TITLE.hero;
  for (let x = TITLE.quayX0; x < TITLE.quayX1; x++) {
    const slab = ((x - TITLE.quayX0) / 19) | 0, joint = (x - TITLE.quayX0) % 19 === 18;
    const sink = rand01(seed + 61, slab, 0) < 0.25 ? 1 : 0;
    const dh = Math.abs(x - (h.x + 2));
    for (let y = 0; y < 9; y++) {
      if (y < sink) continue;
      let c;
      if (y === sink) c = joint ? STONE[2] : dh < 15 ? CY[1] : dh < 27 && ((x >> 1) & 1) ? CY[0] : STONE[4];        // the lip: moonlit, and lifted by the heart-light
      else if (y === sink + 1) c = joint ? STONE[1] : dh < 20 ? CY[0] : STONE[3];
      else if (y < 6) c = joint ? STONE[0] : fbm(seed + 63, x, y, 9, 2) > 0.62 ? STONE[1] : STONE[2];
      else c = STONE[y === 8 ? 0 : 1];
      px(b, x, y0 + y, c);
    }
  }
  // steps down into the water at its right end
  for (let i = 0; i < 3; i++) for (let x = 0; x < 14; x++) for (let y = 0; y < 3; y++) px(b, TITLE.quayX1 + i * 12 + x, y0 + 3 + i * 3 + y, STONE[y === 0 ? 3 : 1]);
}

function paintPennants(b, x0, y0, x1, y1, sag, seed, n) {
  let prev = null;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
    if (prev && (prev[0] !== x || prev[1] !== y)) px(b, x, y, HK[0]);
    prev = [x, y];
  }
  for (let k = 0; k < n; k++) {
    const t = (k + 0.7) / (n + 0.4), x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag) + 1;
    const len = 12 + Math.floor(rand01(seed + 71, k, 0) * 3), lean = (x1 - x0) > 0 ? -1 : 1;
    for (let yy = 0; yy < len; yy++) for (let xx = 0; xx < 8; xx++) {
      const tail = yy >= len - 3 && Math.abs(xx - 3.5) < (yy - (len - 4)) * 1.3;      // a swallow tail
      if (tail) continue;
      const sway = yy > 6 ? lean : 0;
      let c = MAROON[xx === 0 ? 3 : xx === 7 ? 1 : 2];
      if (yy === 0) c = MAROON[1];
      // an invented mark printed on the cloth: three pale ticks (never real script: WORLD_BIBLE §13)
      if ((yy === 3 || yy === 6) && xx >= 2 && xx <= 5 && (xx + k) % 2 === 0) c = MAROON[4];
      px(b, x + xx - 4 + sway, y + yy, c);
    }
  }
}

function paintWaterfall(b, seed) {
  const x0 = 612, x1 = TW, top = 92;
  // the ruined pier it pours past, and the rock lip it leaves
  for (let y = 138; y < TITLE.quayY + 6; y++) for (let x = 588; x < x0 + 2; x++) {
    const chip = y < 148 && fbm(seed + 81, x, y, 6, 2) > 0.5 - (y - 138) * 0.02;
    if (chip) continue;
    const course = (y - 138) % 14 === 13;
    px(b, x, y, STONE[x === 588 ? 3 : course ? 0 : x > x0 - 3 ? 0 : fbm(seed + 82, x, y, 20, 2) > 0.6 ? 1 : 2]);
  }
  for (let y = top; y < TITLE.quayY + 8; y++) for (let x = x0; x < x1; x++) {
    // long vertical streaks: three flat tones, the palest kept thin
    const streak = fbm(seed + 83, x * 2.6, y * 0.18, 8, 2), foot = y > TITLE.quayY - 12;
    let c = streak > 0.69 ? MIST[3] : streak > 0.56 ? MIST[2] : streak > 0.4 ? MIST[1] : WATER[4];
    if (y < top + 3) c = MIST[3];
    if (foot && bayer(x, y) < (y - (TITLE.quayY - 12)) / 14) c = MIST[3];           // the foam where it meets the floor
    px(b, x, y, c);
  }
  // the cleft it falls through: dark rock over and beside it
  for (let y = 40; y < 140; y++) { const edge = x0 - 4 - Math.round(fbm(seed + 84, 0, y, 14, 2) * 16) - (y < top ? (top - y) * 0.5 : 0); for (let x = Math.round(edge); x < (y < top ? x1 : x0); x++) px(b, x, y, fbm(seed + 85, x, y, 18, 2) > 0.62 ? SKY[0] : SKY[1]); }
}

/** The soul, 16x32, facing right: a pointed ink hood, a bone mask with two soul-cyan slits, a heart. */
const SOUL_ART = [
  '......kk........', '.....kIik.......', '....kIiiik......', '....kIiiiik.....', '...kIiiiiiik....', '...kIiiEffik....', '...kIiEfcfck....',
  '...kiiEfcfck....', '...kiiEEffik....', '...kIiieeiik....', '...kSSSSSSik....', '...kkiiiiiiik...', '...kIiiiiiiik...', '...kIiiixiiik...',
  '..kIiiisxsiiik..', '..kIiiiisiiiik..', '..kIiiiiiiiiik..', '.kIiiiiiiiiiik..', '.kIiiiiiiiiiiik.', '.kIiiiiiiiiiiik.', 'kIiiiiiiiiiiiik.',
  'kIiiiiiiiiiiiiik', 'kIiiikiiiikiiiik', '.kkkk.kiik.kkkk.', '......kiik......', '......kiik......', '.....kiikik.....', '.....kik.kik....',
  '.....kik.kik....', '.....kik.kik....', '....kiik.kiik...', '....kkkk.kkkk...',
];
const SOUL_KEY = { k: HK[0], i: HK[1], I: HK[2], E: BONE[1], e: BONE[0], f: BONE[2], c: CY[3], s: CY[1], S: CY[2], x: CY[4] };
/**
 * @param {number} [frame] scarf frame 0..2 @param {'back'|'up'} [dir] where the scarf streams: behind (standing) or up (falling)
 * @returns {PixelBuf} 30x46: the body's left edge at x = 14, its head at y = 14 (room above for the rising scarf)
 */
export function paintSoul(frame = 0, dir = 'back') {
  const OY = 14, b = new PixelBuf(30, 32 + OY, U);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const ch = SOUL_ART[y][x]; if (ch !== '.') px(b, 14 + x, OY + y, SOUL_KEY[ch]); }
  // the scarf: 3 px of soul cyan on a slow wave
  for (let i = 0; i < 15; i++) {
    let x, y;
    if (dir === 'up') { x = 16 - Math.round(i * 0.35) + Math.round(Math.sin(i * 0.6 + frame * 2.1) * (0.3 + i * 0.1)); y = OY + 9 - i; }
    else { x = 17 - i; y = OY + 10 + Math.round(Math.sin(i * 0.55 + frame * 2.1) * (0.4 + i * 0.13)); }
    if (x < 1 || y < 1) break;
    const c0 = b.colorAt(x, y);
    if (c0 === HK[1] || c0 === HK[2] || c0 === BONE[2] || c0 === BONE[1]) continue;
    if (dir === 'up') { px(b, x - 1, y, i > 11 ? CY[1] : CY[3]); px(b, x, y, i > 12 ? CY[1] : CY[2]); if (i < 12) px(b, x + 1, y, CY[1]); }
    else { px(b, x, y - 1, i > 11 ? CY[1] : CY[3]); px(b, x, y, i > 12 ? CY[1] : CY[2]); if (i < 12) px(b, x, y + 1, CY[1]); }
  }
  return b;
}
/** The soul's sprite: where its feet are inside the buffer. */
export const SOUL_ANCHOR = Object.freeze({ x: 22, y: 46 });

// ---- the foreground frame ----------------------------------------------------------------------------------
function paintFg(seed) {
  const b = new PixelBuf(TW + 24, TH, U);
  const W = b.w;
  // stone teeth and hanging ropes along the top
  for (let x = 0; x < W; x++) {
    const base = 5 + fbm(seed + 91, x, 0, 60, 2) * 9;
    const tooth = Math.max(0, fbm(seed + 92, x, 0, 17, 2) - 0.5) * 2;
    const big = Math.max(0, 1 - Math.abs(((x + 30) % 150) - 60) / 22);
    const h = base + tooth * 30 + big * big * 26 + (x < 60 ? (60 - x) * 0.55 : 0) + (x > W - 70 ? (x - (W - 70)) * 0.5 : 0);
    for (let y = 0; y < h; y++) px(b, x, y, INK);
  }
  for (let r = 0; r < 4; r++) {
    const xa = [20, 250, 300, 470][r], xb = [250, 300, 470, 655][r], ya = [8, 62, 30, 26][r], yb = [62, 30, 26, 70][r], sag = [44, 0, 10, 22][r];
    for (let i = 0; i <= 400; i++) { const t = i / 400, x = Math.round(xa + (xb - xa) * t), y = Math.round(ya + (yb - ya) * t + Math.sin(t * Math.PI) * sag); px(b, x, y, INK); px(b, x, y + 1, INK); }
    if (sag === 0) for (let y = 0; y < 34; y++) { px(b, 250 + (y > 20 ? 1 : 0), 62 + y, INK); px(b, 251 + (y > 20 ? 1 : 0), 62 + y, INK); }
  }
  // the bottom: a low dark shore, three groups of jars, a mooring post and a slack rope
  for (let x = 0; x < W; x++) {
    let h = 9 + fbm(seed + 93, x, 0, 90, 2) * 9 + Math.max(0, fbm(seed + 94, x, 0, 11, 2) - 0.58) * 10;
    if (x < 40) h += (40 - x) * 0.45;
    if (x > W - 50) h += (x - (W - 50)) * 0.5;
    for (let y = TH - 1; y >= TH - h; y--) px(b, x, y, INK);
  }
  // jars: a round belly, a narrow neck, a lipped mouth
  const jar = (cx, base, rw, bh) => {
    for (let y = 0; y < bh; y++) {
      const t = y / (bh - 1);
      const half = t < 0.68 ? Math.sin((t / 0.68) * Math.PI * 0.92 + 0.12) * rw : t < 0.88 ? rw * 0.42 : rw * 0.6;
      for (let x = -Math.round(half); x <= Math.round(half); x++) px(b, cx + x, base - y, INK);
    }
  };
  for (const [cx, rw, bh] of [[84, 17, 44], [116, 10, 26], [252, 14, 36], [280, 8, 20], [492, 18, 46], [528, 11, 28], [552, 7, 17], [632, 13, 34]]) jar(cx, TH - 7, rw, bh);
  // the mooring post with its cap, and the rope slung from it
  for (let y = TH - 76; y < TH; y++) for (let x = 27; x <= 33; x++) px(b, x, y, INK);
  for (let y = TH - 81; y < TH - 76; y++) for (let x = 24; x <= 36; x++) px(b, x, y, INK);
  for (let y = TH - 60; y < TH - 56; y++) for (let x = 25; x <= 35; x++) px(b, x, y, INK);
  for (let i = 0; i <= 600; i++) { const t = i / 600, x = Math.round(33 + (410 - 33) * t), y = Math.round(TH - 57 + Math.sin(t * Math.PI) * 26 + t * 34); px(b, x, y, INK); px(b, x, y + 1, INK); }
  return b;
}

// ---- lettering ---------------------------------------------------------------------------------------------
/** Block display glyphs on a 5x7 cell grid (drawn 4 px per cell): the title's own face. */
const BLOCK = {
  F: '#####/#..../#..../####./#..../#..../#....', O: '#####/#...#/#...#/#...#/#...#/#...#/#####', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  T: '#####/..#../..#../..#../..#../..#../..#..', Y: '#...#/#...#/#...#/.###./..#../..#../..#..', N: '#...#/##..#/#.#.#/#.#.#/#..##/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', E: '#####/#..../#..../####./#..../#..../#####', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', S: '#####/#..../#..../#####/....#/....#/#####', '-': '.../.../.../###/.../.../...',
};
/**
 * The title block: FORTY-NINE over DAYS (flanked by two rules), cream stone with a banded face, a
 * bevel, an ink edge and a lamp-light halo in two palette rings. The hyphen is the soul's ember.
 * @param {number} [cell] px per cell (4)
 */
export function paintLogo(cell = 4) {
  const rows = ['FORTY-NINE', 'DAYS'];
  const widthOf = (s, gap) => [...s].reduce((a, ch) => a + BLOCK[ch].split('/')[0].length + gap, -gap);
  const w0 = widthOf(rows[0], 1), w1 = widthOf(rows[1], 2);
  const PAD = 6, W = w0 * cell + PAD * 2, H = (7 + 2 + 7) * cell + PAD * 2;
  const mask = new Uint8Array(W * H);   // 1 stone, 2 ember, 3 rule
  const stamp = (s, cx0, cy0, gap) => {
    let cx = cx0;
    for (const ch of s) {
      const g = BLOCK[ch].split('/');
      for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if (g[y][x] === '#') {
        for (let yy = 0; yy < cell; yy++) for (let xx = 0; xx < cell; xx++) mask[(PAD + (cy0 + y) * cell + yy) * W + PAD + (cx + x) * cell + xx] = ch === '-' ? 2 : 1;
      }
      cx += g[0].length + gap;
    }
  };
  stamp(rows[0], 0, 0, 1);
  const d0 = Math.floor((w0 - w1) / 2);
  stamp(rows[1], d0, 9, 2);
  // the rules either side of DAYS: thin bars with a knot at the inner end
  const ry = PAD + (9 + 3) * cell + 1;
  for (const [xa, xb] of [[0, (d0 - 2) * cell], [(d0 + w1 + 2) * cell, w0 * cell]]) for (let x = xa; x < xb; x++) for (let y = 0; y < 2; y++) mask[(ry + y) * W + PAD + x] = 3;
  for (const kx of [(d0 - 2) * cell - 3, (d0 + w1 + 2) * cell]) for (let y = -2; y < 4; y++) for (let x = 0; x < 3; x++) if (Math.abs(y - 0.5) + Math.abs(x - 1) < 3) mask[(ry + y) * W + PAD + kx + x] = 3;
  const on = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : mask[y * W + x]);
  const b = new PixelBuf(W, H, U);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = on(x, y);
    if (m) {
      const up = on(x, y - 1) === m, left = on(x - 1, y) === m, down = on(x, y + 1) === m, right = on(x + 1, y) === m;
      let c;
      if (m === 2) c = !down || !right ? CY[1] : !up || !left ? CY[4] : CY[3];
      else if (m === 3) c = y === ry ? rampAt('ui.light_earth_yellow', 2) : rampAt('ui.light_earth_yellow', 1);
      else {
        const rowY = (y - PAD) % (9 * cell), t = rowY / (7 * cell);
        // banded face: pale above, warmer below, one dithered seam (no gradient)
        c = t < 0.5 ? PEARL[1] : t < 0.62 ? (bayer(x, y) < (t - 0.5) / 0.12 ? PEARL[0] : PEARL[1]) : PEARL[0];
        if (!up || !left) c = BONE[3];
        if (!down || !right) c = BONE[0];
        // weathering: a few chips eaten out of the lower band, clustered
        if (up && left && down && right && t > 0.55 && fbm(977, x, y, 5, 2) > 0.7) c = BONE[1];
      }
      px(b, x, y, c);
      continue;
    }
    // edge and halo by distance to the lettering
    let d = 9;
    for (let dy = -4; dy <= 4 && d > 1; dy++) for (let dx = -4; dx <= 4; dx++) { const k = on(x + dx, y + dy); if (k && k !== 3) { const dd = Math.max(Math.abs(dx), Math.abs(dy)) + (Math.abs(dx) === Math.abs(dy) && dx ? 0.4 : 0); if (dd < d) d = dd; } }
    if (d <= 1) px(b, x, y, HK[0]);
    else if (d <= 2) px(b, x, y, LAMP[2]);
    else if (d <= 3) px(b, x, y, LAMP[1]);
    else if (d <= 4.4 && bayer(x, y) < 0.5) px(b, x, y, LAMP[0]);
  }
  return b;
}

/** Three sparse overlays of pale streak pixels for the waterfall (cycled by the scene). */
export function paintFallFrames(seed = 49) {
  const out = [];
  for (let f = 0; f < 3; f++) {
    const b = new PixelBuf(28, TITLE.quayY - 92, U);
    for (let x = 0; x < 28; x++) {
      if (rand01(seed + 601, x, 0) < 0.45) continue;
      const period = 23 + Math.floor(rand01(seed + 602, x, 0) * 20), phase = Math.floor(rand01(seed + 603, x, 0) * period);
      for (let y = 0; y < b.h; y++) { const k = (y + phase + period - f * Math.round(period / 3)) % period; if (k < 5) px(b, x, y, k < 2 ? MIST[4] : MIST[3]); }
    }
    out.push(b);
  }
  return out;
}
/** A strip of low mist that the scene drifts across the far water (sparse clusters, two tones). */
export function paintMistStrip(seed = 49, w = 256) {
  const b = new PixelBuf(w, 9, U);
  for (let y = 0; y < 9; y++) for (let x = 0; x < w; x++) {
    const v = fbm(seed + 701, x, y * 3, 22, 2) + fbm(seed + 702, (x + w / 2) % w, y * 3, 22, 2) * 0 - Math.abs(y - 4) * 0.045;
    // wrap the noise so the strip tiles
    const t = x / w, vw = v * (1 - t) + (fbm(seed + 701, x - w, y * 3, 22, 2) - Math.abs(y - 4) * 0.045) * t;
    if (vw > 0.62) px(b, x, y, MIST[1]); else if (vw > 0.55 && bayer(x, y) < 0.5) px(b, x, y, SKY[3]);
  }
  return b;
}

// ---- the whole painting ------------------------------------------------------------------------------------
/**
 * @param {number} [seed] @param {{ spokes?: number }} [o] spokes: only for the check's negative control
 * @returns {{ back: PixelBuf, fg: PixelBuf, logo: PixelBuf, soul: PixelBuf[], lamps: { x: number, y: number }[], mistY: number }}
 *   back: sky + Wheel + water + walls + quay, flattened (640x360); fg: the frame (664 wide, drifts)
 */
export function paintTitle(seed = 49, o = {}) {
  const sky = paintSky(seed), wheel = paintWheel(seed, o.spokes ?? TITLE.wheel.spokes);
  const back = new PixelBuf(TW, TH, U);
  back.blit(sky, 0, 0);
  paintWater(back, sky, wheel, seed);
  back.blit(wheel, 0, 0);
  // the mist lying on the far water: a pale band that thins upward (flat steps, one dither seam)
  for (let y = TITLE.waterY - 9; y < TITLE.waterY + 7; y++) for (let x = 0; x < TW; x++) {
    const t = 1 - Math.abs(y - TITLE.waterY) / 9 + (fbm(seed + 21, x, 0, 40, 2) - 0.5) * 0.7;
    if (t > 0.72) px(back, x, y, MIST[1]); else if (t > 0.3 && bayer(x, y) < (t - 0.3) / 0.42) px(back, x, y, SKY[3]);
  }
  const lamps = [...paintWall(back, 0, 122, seed + 100, 'right'), ...paintWall(back, 376, 590, seed + 200, 'left')];
  paintWaterfall(back, seed);
  // warm reflections of the niches on the near water, broken by ripples
  for (const l of lamps) for (let k = 0; k < 9; k++) {
    const y = TITLE.quayY + 12 + k * 3 + ((l.x >> 3) & 1), w = k < 3 ? 2 : 1;
    if (y >= TH) break;
    const sh = Math.round((rand01(seed + 301, l.x, k) - 0.5) * (2 + k));
    if (rand01(seed + 302, l.x, k) < 0.2) continue;
    for (let x = 0; x < w; x++) px(back, l.x + sh + x, y, k < 2 ? LAMP[2] : k < 5 ? LAMP[1] : LAMP[0]);
  }
  paintQuay(back, seed);
  paintPennants(back, -6, 150, 126, 224, 26, seed + 400, 5);
  paintPennants(back, 374, 224, 600, 150, 30, seed + 500, 8);
  // the soul's reflection: a few soul-cyan dashes straight under it (LOCK 4.8)
  const h = TITLE.hero;
  for (let k = 0; k < 7; k++) { const y = TITLE.quayY + 11 + k * 3; const w = k < 2 ? 5 : k < 5 ? 3 : 2; for (let x = 0; x < w; x++) px(back, h.x + 3 - (w >> 1) + x + ((k & 1) ? 1 : 0), y, k < 2 ? CY[1] : CY[0]); }
  return { back, fg: paintFg(seed), logo: paintLogo(4), soul: [paintSoul(0), paintSoul(1), paintSoul(2)], lamps, mistY: TITLE.waterY };
}

/** Flatten the painting the way the scene draws it at rest (for sheets and side-by-sides). */
export function composeTitle(seed = 49, o = {}) {
  const t = paintTitle(seed, o), b = new PixelBuf(TW, TH, U);
  b.blit(t.back, 0, 0);
  b.blit(t.soul[0], TITLE.hero.x - SOUL_ANCHOR.x, TITLE.hero.feetY - SOUL_ANCHOR.y);
  b.blit(t.fg, -12, 0);
  b.blit(t.logo, TITLE.logo.x, TITLE.logo.y);
  return b;
}
