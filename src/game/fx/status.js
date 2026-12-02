// Systems FX (R5): status markers, proc bursts and mask-skill effects, painted in code into PixelBufs and drawn by
// the combat FX runtime (./fx.js owns the instance; play scenes need nothing more than cfx.setSystems(kit.systems),
// and the kit also announces itself on the bus with 'x:systems'). DOM-free painters; the runtime allocates nothing per
// frame after the first draw (frames are painted once and uploaded once). Owner: SYSTEMS (R5).
//
// Reference: refs/locked/S8.png (S8.crops.txt): #7 Burn = three small flames with rising embers over the head,
// #9 Chill = a small green snowflake, #10 Frozen = the body inside a pale ice block, #13 Resonance = thin pale arcs,
// #15 Mark = a blue diamond reticle with a centre dot, #17 Weight = stacked yellow chevrons, darker at the top.
// Colours: the five Light ramps (DESIGN_LOCK palettes.ui light_fire_red / light_water_green / light_wind_white /
// light_sky_blue / light_earth_yellow), soul cyan for the hero's own strikes, pearl for sparkle; every one is in every
// realm's snap palette. Hard pixels only: coverage is solid or ordered dither; emissive is per step and kept LOW (the
// light pass adds emissive x 2.2: anything above about 0.3 washes a step to white, see paint.js CY_E).
// Markers sit 4 px above the target's hurtbox top, centred; with several statuses they line up left to right in Light
// order (fire, water, wind, sky, earth), 2 px apart.

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt } from '../../engine/art/palette.js';
import { LAYER } from '../../engine/render/layers.js';
import { hash3 } from '../../engine/core/rng.js';
import { bayer, CY, PEARL, ghostInto } from './paint.js';

const ramp = (name) => Object.freeze([0, 1, 2].map((i) => rampAt(name, i)));
export const FIRE = ramp('ui.light_fire_red'), WATER = ramp('ui.light_water_green'), WIND = ramp('ui.light_wind_white');
export const SKY = ramp('ui.light_sky_blue'), EARTH = ramp('ui.light_earth_yellow');
export const IRON = Object.freeze([0, 1, 2, 3].map((i) => rampAt('hero.implement_iron', i)));
export const WOOD = Object.freeze([0, 1, 2, 3].map((i) => rampAt('hero.ferry_wood', i)));
/** emissive per step (0..255): dim, mid, bright */
const E = [4, 10, 18];

const px = (b, x, y, c, e = 0, m = MAT.FX) => b.set(x, y, c, m, 6, e, 0, 0);
/** a frame: buffer + its top-left relative to the effect origin */
const frame = (buf, ox, oy) => ({ buf, ox, oy, region: /** @type {any} */ (null) });
/** paint from an ASCII map: each char -> [colour, emissive] (or skipped) */
function ascii(rows, key) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), b = new PixelBuf(w, h, MAT.FX);
  for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) { const k = key[rows[y][x]]; if (k) px(b, x, y, k[0], k[1]); }
  return b;
}

// ---- Burn (S8 #7): a teardrop flame, 3 frames of sway ---------------------------------------------------------------
const FLAME_ROWS = [
  ['....t.', '...tx.', '..txx.', '.txox.', '.xoox.', 'txoyox', 'xoyyox', 'xoyyox', 'xooyox', '.xoox.', '..xx..'],
  ['.....t', '....x.', '...xx.', '..xox.', '.xoox.', 'txoyox', 'xoyyox', 'xoyyox', 'xoyyox', '.xoox.', '..xx..'],
  ['...t..', '..tx..', '..xxt.', '.txox.', '.xoox.', 'xxoyox', 'xoyyox', 'xoyyox', 'xooyox', '.xoox.', '..xx..'],
];
const FLAME_KEY = { t: [FIRE[0], E[0]], x: [FIRE[1], E[1]], o: [FIRE[2], E[2]], y: [EARTH[2], E[2]] };
/** @param {number} f 0..2 */
export const paintFlame = (f) => frame(ascii(FLAME_ROWS[f % 3], FLAME_KEY), -3, -11);
/** a 3 x 5 flame for the fire trail */
export const paintTrailFlame = (f) => frame(ascii([['.t.', '.x.', 'xox', 'xyx', '.x.'], ['t..', '.x.', 'xox', 'xyx', '.x.'], ['..t', '.x.', 'xox', 'xox', '.x.']][f % 3], FLAME_KEY), -1, -5);

// ---- Chill (S8 #9): a six-armed snowflake ----------------------------------------------------------------------------
export const paintSnowflake = () => frame(ascii(['o..x..o', '.x.x.x.', '..xxx..', 'xxxcxxx', '..xxx..', '.x.x.x.', 'o..x..o'],
  { x: [WATER[1], E[1]], o: [WATER[2], E[1]], c: [WIND[2], E[2]] }), -3, -7);

// ---- Mark (S8 #15): diamond reticle, centre dot; 2 frames (a slow pulse) -----------------------------------------------
export function paintMark(f) {
  const b = new PixelBuf(11, 11, MAT.FX), c = 5, ring = f ? SKY[2] : SKY[1];
  for (let k = 0; k <= 4; k++) { px(b, c - 4 + k, c - k, ring, E[1]); px(b, c + 4 - k, c - k, ring, E[1]); px(b, c - 4 + k, c + k, ring, E[1]); px(b, c + 4 - k, c + k, ring, E[1]); }
  for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0]]) px(b, c + dx, c + dy, SKY[1], E[1]);   // the four ticks
  px(b, c, c, SKY[2], E[2]); px(b, c - 1, c, SKY[1], E[1]); px(b, c + 1, c, SKY[1], E[1]); px(b, c, c - 1, SKY[1], E[1]); px(b, c, c + 1, SKY[1], E[1]);
  return frame(b, -5, -11);
}

// ---- Weight (S8 #17): stacked chevrons pointing down, darker at the top ---------------------------------------------------
/** @param {number} n stacks 1..4 */
export function paintChevrons(n) {
  // filled, two pixels thick (S8 #17), 4 px apart; the newest (lowest) is the brightest
  const rows = ['xx...xx', 'xxx.xxx', '.xxxxx.', '..xxx..', '...x...'];
  const b = new PixelBuf(7, (n - 1) * 4 + 5, MAT.FX);
  for (let k = 0; k < n; k++) {
    const c = k === n - 1 ? EARTH[2] : k >= n - 2 ? EARTH[1] : EARTH[0], e = k === n - 1 ? E[2] : E[1];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (rows[y][x] === 'x') px(b, x, k * 4 + y, y === 0 && k < n - 1 ? EARTH[Math.max(0, EARTH.indexOf(c) - 1)] : c, e);
  }
  return frame(b, -3, -b.h);
}

// ---- Resonance (S8 #13): pale arcs either side, one more per two counts -----------------------------------------------
/** @param {number} n 1..3 arcs */
export function paintArcs(n) {
  const b = new PixelBuf(23, 15, MAT.FX), cx = 11, cy = 7;
  for (let k = 0; k < n; k++) {
    const r = 4 + k * 3, c = k === 0 ? WIND[2] : k === 1 ? WIND[1] : WIND[0];
    for (let a = -55; a <= 55; a += 4) {
      const t = (a * Math.PI) / 180, x = Math.round(Math.cos(t) * r), y = Math.round(Math.sin(t) * r * 0.9);
      px(b, cx + x, cy + y, c, E[1]); px(b, cx - x, cy + y, c, E[1]);
    }
  }
  return frame(b, -11, -15);
}

// ---- Frozen (S8 #10): an ice block the size of the body, cached per size ---------------------------------------------------
/** @param {number} w @param {number} h body box */
export function paintIce(w, h) {
  // pale blue ice (S8 #10): a domed block on a thick foot, a white rim lit from the top left, solid sky-blue walls that
  // thin to a sparse dither in the middle (the body reads inside), facet lines, a glint in the upper-left
  const W = w + 6, H = h + 6, b = new PixelBuf(W, H, MAT.FX), R = Math.min(5, W >> 2);
  const inside = (x, y) => {
    if (y < 0 || y >= H || x < 0 || x >= W) return false;
    if (y < R) { const cx = x < R ? R : x > W - 1 - R ? W - 1 - R : x, dx = x - cx, dy = y - R; return dx * dx + dy * dy <= R * R + 1; }
    return true;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || y === H - 1;
    const lit = !inside(x - 1, y) || !inside(x, y - 1);
    if (rim) { px(b, x, y, lit ? WIND[2] : y >= H - 1 ? SKY[1] : SKY[2], E[1]); continue; }
    if (y >= H - 3) { px(b, x, y, (x & 1) ? WIND[1] : SKY[2], E[0]); continue; }                  // the foot
    const fa = Math.abs(x - 3 - Math.round((y - 3) * 0.55)) < 1 && y < H * 0.5;
    const fb = Math.abs(W - 5 - x - Math.round((y - H * 0.45) * 0.5)) < 1 && y > H * 0.45 && y < H * 0.8;
    const fc = Math.abs(x - W * 0.55 - Math.round((y - 4) * -0.4)) < 1 && y < H * 0.3;
    if (fa || fb || fc) { px(b, x, y, WIND[1], E[1]); continue; }
    if (x <= R && y <= R + 1 && x + y <= R + 2) { px(b, x, y, WIND[2], E[1]); continue; }
    // solid ice near the walls, thinning toward the middle where the body shows through
    const d = Math.min(x, W - 1 - x, y), cover = d < 3 ? 1 : d < 5 ? 0.6 : 0.18;
    if (cover >= 1 || bayer(x, y) < cover) px(b, x, y, (x * 7 + y * 3) % 13 === 0 ? WIND[1] : SKY[2], E[0]);
  }
  return frame(b, -3, -H + 1);
}

// ---- chime: thin rings out to the chime radius (S8 #13 arcs, closed), 8 frames ----------------------------------------------
export const CHIME_FRAMES = 8;
/** @param {number} f @param {number} R radius */
export function paintChime(f, R = 64) {
  const S = R * 2 + 3, b = new PixelBuf(S, S, MAT.FX), c = R + 1, u = (f + 1) / CHIME_FRAMES;
  for (const [rk, col, keep] of [[1, WIND[2], 1 - u * 0.6], [0.72, WIND[1], 0.8 - u * 0.5], [0.45, WIND[0], 0.6 - u * 0.5]]) {
    const r = Math.max(3, R * u * rk);
    const steps = Math.ceil(r * 7);
    for (let s = 0; s < steps; s++) {
      const t = (s / steps) * Math.PI * 2, x = Math.round(c + Math.cos(t) * r), y = Math.round(c + Math.sin(t) * r * 0.82);
      if (bayer(x, y, 2) > keep) continue;
      px(b, x, y, col, E[1]);
    }
  }
  return frame(b, -c, -c);
}

// ---- lamp oil blast: a ring of flame tongues, 6 frames -----------------------------------------------------------------------
export const BLAST_FRAMES = 6;
export function paintBlast(f, R = 48) {
  const S = R * 2 + 9, b = new PixelBuf(S, S, MAT.FX), c = (S / 2) | 0, u = (f + 1) / BLAST_FRAMES;
  const r0 = R * (0.25 + 0.75 * u);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = (y - c) / 0.85, d = Math.sqrt(dx * dx + dy * dy);
    const tongue = (hash3(91, Math.round(Math.atan2(dy, dx) * 9), 0) % 7) - 3;
    const band = r0 + tongue - d;
    if (band < 0 || band > 5 + (1 - u) * 6) continue;
    const k = band / (5 + (1 - u) * 6), keep = 1 - u * 0.75;
    if (bayer(x, y) > keep) continue;
    px(b, x, y, k < 0.3 ? EARTH[2] : k < 0.65 ? FIRE[2] : FIRE[1], k < 0.3 ? E[2] : E[1]);
  }
  return frame(b, -c, -c);
}

// ---- steam cloud (Steam Wake): dithered pale puffs, 3 frames of churn --------------------------------------------------------
export function paintSteam(f, R = 40) {
  const W = R * 2 + 2, H = Math.round(R * 1.3), b = new PixelBuf(W, H, MAT.FX);
  const puffs = [[0.5, 0.62, 0.42], [0.28, 0.7, 0.3], [0.72, 0.7, 0.3], [0.38, 0.4, 0.28], [0.62, 0.42, 0.26]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = 0, top = false;
    for (let k = 0; k < puffs.length; k++) {
      const p = puffs[k], ox = Math.sin(f * 2.1 + k) * 2;
      const dx = (x - (p[0] * W + ox)) / (p[2] * W), dy = (y - p[1] * H) / (p[2] * W * 0.9), d = dx * dx + dy * dy;
      if (1 - d > best) { best = 1 - d; top = dy < -0.35; }
    }
    if (best <= 0) continue;
    // a thin veil: densest on each puff's rim band, sparse inside (the room shows through), lit only on the tops
    if (best < 0.35) { if (0.5 <= bayer(x + f * 3, y, 1)) continue; }
    else if (hash3(31 + f, x >> 1, (y + f) >> 1) % 100 >= 14) continue;                          // inside: loose 2 px wisps
    px(b, x, y, top && best < 0.35 ? WIND[1] : WIND[0], 0, MAT.FX_MOTE);
  }
  return frame(b, -R - 1, -H + 6);
}

// ---- the Wayside Lamp: a paper lantern on a staff, 2 frames of flicker ---------------------------------------------------------
export function paintLantern(f) {
  const b = new PixelBuf(9, 22, MAT.FX);
  for (let y = 6; y < 22; y++) px(b, 4, y, y < 9 ? IRON[2] : WOOD[y < 14 ? 2 : 1], 0, MAT.WOOD);    // the staff
  px(b, 3, 6, IRON[1], 0, MAT.METAL); px(b, 5, 6, IRON[1], 0, MAT.METAL);                             // the hook
  const body = ['.xxxxx.', 'xooooox', 'xoyyyox', 'xoyyyox', 'xooyoox', '.xxxxx.'];
  // the lantern hangs from the hook (rows 0-5 at x 1..7)
  for (let y = 0; y < body.length; y++) for (let x = 0; x < 7; x++) {
    const ch = body[y][x]; if (ch === '.' || !ch) continue;
    const c = ch === 'x' ? FIRE[1] : ch === 'o' ? FIRE[2] : f ? EARTH[2] : PEARL[1];
    px(b, x + 1, y, c, ch === 'x' ? E[1] : E[2]);
  }
  return frame(b, -4, -22);
}

// ---- swap strike: a full cyan sweep around the body, 4 frames -------------------------------------------------------------------
export const SWEEP_FRAMES = 4;
export function paintSweep(f) {
  const R = 38, W = R * 2 + 3, H = 40, b = new PixelBuf(W, H, MAT.FX), cx = R + 1, cy = 22;
  const span = [200, 330, 360, 360][f], fade = [0, 0, 0.35, 0.7][f];
  for (let a = 0; a < span; a += 2) {
    const t = ((a - 90) * Math.PI) / 180, head = a > span - 40;
    for (let r = R - 5; r <= R; r++) {
      const x = Math.round(cx + Math.cos(t) * r), y = Math.round(cy + Math.sin(t) * r * 0.5);
      if (y < 0 || y >= H) continue;
      if (fade && bayer(x, y) < fade) continue;
      const step = head && f < 2 ? 4 : r >= R - 1 ? 3 : r >= R - 3 ? 2 : 1;
      b.set(x, y, CY[step], MAT.FX, 6, [0, 0, 6, 12, 20][step], 0, 0);
    }
  }
  return frame(b, -cx, -cy - 12);
}

// ---- Closed Lotus: petals folded over the body, 2 frames (shut / opening) --------------------------------------------------------
export function paintLotus(f) {
  const W = 26, H = 36, b = new PixelBuf(W, H, MAT.FX);
  const petals = f === 0 ? [[13, 18, 6, 17], [8, 21, 6, 14], [18, 21, 6, 14], [5, 26, 5, 9], [21, 26, 5, 9]] : [[13, 16, 5, 15], [5, 22, 7, 12], [21, 22, 7, 12], [1, 29, 6, 6], [25, 29, 6, 6]];
  for (const [pcx, pcy, rx, ry] of petals) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      const rim = d > 0.72, lit = x < 0 && y < 0;
      const X = pcx + x, Y = pcy + y + (y < 0 ? Math.round((x * x) / (rx * 2)) : 0);
      if (!rim && bayer(X, Y) < 0.55) continue;                     // the shell is open-weave: the hero shows inside
      px(b, X, Y, rim ? (lit ? PEARL[1] : WIND[1]) : WIND[0], rim ? E[1] : E[0]);
    }
  }
  return frame(b, -13, -H + 1);
}

/** a 3 x 3 'z' for sleep, rising */
export const paintZ = () => frame(ascii(['xxx', '.x.', 'xxx'].map((r, i) => (i === 1 ? '.x.' : r)), { x: [PEARL[1], E[1]] }), -1, -3);

// =================================================================================================================================
// RUNTIME (owned by ./fx.js): draws markers for every target in the systems registry and the procs it hears about.
const MAX_P = 64, BURSTS = 24;
const BK = Object.freeze({ CHIME: 1, BLAST: 2, STEAM_PUFF: 3 });

/** @param {{ events: any, active: () => boolean, ring: (x: number, y: number) => void, dust: (x: number, y: number, big: boolean) => void }} o */
export function createSystemsFx(o) {
  /** @type {any} */ let sys = null;
  const F = {
    flame: [0, 1, 2].map(paintFlame), trail: [0, 1, 2].map(paintTrailFlame), snow: [paintSnowflake()], mark: [0, 1].map(paintMark),
    chev: [1, 2, 3, 4].map(paintChevrons), arcs: [1, 2, 3].map(paintArcs), chime: [...Array(CHIME_FRAMES).keys()].map((f) => paintChime(f)),
    blast: [...Array(BLAST_FRAMES).keys()].map((f) => paintBlast(f)), steam: [0, 1, 2].map((f) => paintSteam(f)), lantern: [0, 1].map(paintLantern),
    sweep: [...Array(SWEEP_FRAMES).keys()].map(paintSweep), lotus: [0, 1].map(paintLotus), z: [paintZ()],
  };
  /** ice blocks per body size */
  const ice = new Map();
  /** @type {any} */ let uploadedTo = null;
  function upload(r) {
    for (const [name, list] of Object.entries(F)) list.forEach((fr, i) => { fr.region = r.atlas.add(`fx.sys.${name}.${i}`, fr.buf, 'static'); });
    for (const [k, fr] of ice) fr.region = r.atlas.add(`fx.sys.ice.${k}`, fr.buf, 'static');
    uploadedTo = r;
  }
  function iceOf(r, w, h) {
    const k = `${w}x${h}`;
    let fr = ice.get(k);
    if (!fr) { fr = paintIce(w, h); ice.set(k, fr); if (r) fr.region = r.atlas.add(`fx.sys.ice.${k}`, fr.buf, 'static'); }
    return fr;
  }
  // bursts (loop clock): chime rings, blasts
  const bK = new Uint8Array(BURSTS), bX = new Int32Array(BURSTS), bY = new Int32Array(BURSTS), bBorn = new Int32Array(BURSTS);
  let nB = 0;
  const burst = (k, x, y) => { if (!o.active()) return; let i = nB < BURSTS ? nB++ : 0; bK[i] = k; bX[i] = x; bY[i] = y; bBorn[i] = -1; };
  // particles (loop clock): shards, embers, wind streaks
  const pX = new Float32Array(MAX_P), pY = new Float32Array(MAX_P), pVx = new Float32Array(MAX_P), pVy = new Float32Array(MAX_P), pBorn = new Int32Array(MAX_P), pLife = new Int16Array(MAX_P), pC = new Int32Array(MAX_P);
  let nP = 0, serial = 0;
  const part = (x, y, vx, vy, life, c) => { if (!o.active() || nP >= MAX_P) return; const i = nP++; pX[i] = x; pY[i] = y; pVx[i] = vx; pVy[i] = vy; pBorn[i] = -1; pLife[i] = life; pC[i] = c; };
  const rnd = (s) => (hash3(77, serial++, s) & 0xffff) / 65536;
  // the clone's ghost (Mimic)
  const clone = { raw: /** @type {PixelBuf | null} */ (null), dst: /** @type {PixelBuf | null} */ (null), region: /** @type {any} */ (null), x: 0, y: 0, dir: 1, live: false, dirty: false };
  // gaff line (loop clock)
  const gaff = { x0: 0, y0: 0, x1: 0, y1: 0, born: -9999 };
  /** @type {(() => PixelBuf | null) | null} */ let heroBuf = null;
  let heroAx = 32, heroAy = 44;
  const stats = { markers: 0, bursts: 0, shards: 0 };

  const offs = [
    o.events.on('x:systems', (s) => { sys = s; }),
    o.events.on('x:chime', (x, y) => { burst(BK.CHIME, x, y); stats.bursts++; }),
    o.events.on('x:blast', (x, y) => { burst(BK.BLAST, x, y); for (let k = 0; k < 10; k++) part(x, y, (rnd(1) - 0.5) * 160, -40 - rnd(2) * 120, 18 + ((rnd(3) * 12) | 0), FIRE[(k % 2) + 1]); }),
    o.events.on('x:quake', (x, y) => { o.ring(x, y + 8); o.dust(x, y + 8, true); }),
    o.events.on('x:shatter', (x, y) => { for (let k = 0; k < 14; k++) { const a = rnd(4) * Math.PI * 2, s = 70 + rnd(5) * 110; part(x, y, Math.cos(a) * s, Math.sin(a) * s - 40, 14 + ((rnd(6) * 10) | 0), k % 3 === 0 ? WIND[2] : WATER[(k % 2) + 1]); } stats.shards += 14; }),
    o.events.on('x:grounded', (id, x, y) => o.dust(x, y, true)),
    o.events.on('x:status', (id, bits, x, y) => {
      if (bits & 4) for (let k = 0; k < 6; k++) part(x + (rnd(7) - 0.5) * 12, y + 6 + rnd(8) * 16, 0, -20 - rnd(9) * 20, 12, WIND[2]);   // FREEZE: frost motes
    }),
    o.events.on('x:mark-jump', (x0, y0, x1, y1) => { for (let k = 0; k < 8; k++) { const u = k / 7; part(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 18, 0, -8, 10 + k, SKY[2]); } }),
    o.events.on('x:gaff', (x0, y0, x1, y1) => { gaff.x0 = x0; gaff.y0 = y0; gaff.x1 = x1; gaff.y1 = y1; gaff.born = -1; }),
    o.events.on('x:ire-wind', (id, x, y) => { for (let k = 0; k < 12; k++) part(x - 60 + rnd(10) * 20, y - 20 + rnd(11) * 30, 120 + rnd(12) * 60, 0, 30, WIND[k % 2]); }),
    o.events.on('x:let-go', (x, y) => part(x, y, (rnd(13) - 0.5) * 30, -30, 16, PEARL[1])),
    o.events.on('x:skill', (id, x, y, facing) => { if (id === 'gore') o.dust(x - facing * 6, y, false); }),
  ];

  /** a marker row over one target; returns nothing, draws through r */
  function markers(r, t, cx, top, loopTick) {
    const st = t.status;
    // count what shows, to centre the row
    let n = 0;
    const burn = st.burn > 0 ? Math.min(3, Math.ceil(st.burn * 3 / 5)) : 0, chill = st.chill > 0 && !(st.frozen > 0), res = st.res > 0, mark = !!st.mark, wt = st.weight > 0;
    const widths = [burn ? burn * 6 - 1 : 0, chill ? 7 : 0, res ? 11 : 0, mark ? 11 : 0, wt ? 7 : 0];
    let total = 0; for (const w of widths) if (w) { total += w + 2; n++; }
    if (!n && !(st.frozen > 0)) return;
    let x = Math.round(cx - (total - 2) / 2);
    const y = Math.round(top) - 4;
    const put = (fr, X, Y, z = 176) => { if (fr && fr.region) r.sprite(fr.region, X + fr.ox, Y + fr.oy, LAYER.FRONT, z, false); };
    if (burn) {
      for (let k = 0; k < burn; k++) put(F.flame[((loopTick >> 3) + k) % 3], x + 2 + k * 6, y);
      if (((loopTick + t.id * 7) % 14) === 0) part(x + 2 + ((loopTick >> 2) % Math.max(1, burn)) * 6, y - 9, (rnd(14) - 0.5) * 10, -22, 20, FIRE[1]);
      x += widths[0] + 2;
    }
    if (chill) {
      put(F.snow[0], x + 3, y);
      for (let k = 0; k < st.chill; k++) r.rect(x + k * 2 - Math.max(0, st.chill - 4), y + 2, 1, 1, LAYER.FRONT, 176, WATER[2], MAT.FX, 0.04, 0);   // one pip per stack
      x += widths[1] + 2;
    }
    if (res) { put(F.arcs[Math.min(2, (st.res - 1) >> 1)], x + 5, y + 2); x += widths[2] + 2; }
    if (mark) { put(F.mark[((loopTick >> 4) & 1)], x + 5, y); x += widths[3] + 2; }
    if (wt) put(F.chev[Math.min(3, st.weight - 1)], x + 3, y);
    stats.markers++;
  }

  const sfx = {
    F, stats,
    setSystems(s) { sys = s; },
    setHero(get, ax, ay) { heroBuf = get; heroAx = ax; heroAy = ay; },
    reset() { nB = 0; nP = 0; clone.live = false; gaff.born = -9999; },
    /** per sim tick: the clone's snapshot (it copies the hero's pose of the moment it was cast) */
    tick(p) {
      if (!p) return;
      if (p.mimicLeft > 0 && !clone.live && heroBuf) {
        const src = heroBuf();
        if (src) {
          if (!clone.raw || clone.raw.w !== src.w || clone.raw.h !== src.h) { clone.raw = new PixelBuf(src.w, src.h, MAT.FX); clone.dst = new PixelBuf(src.w, src.h, MAT.FX); }
          clone.raw.reset(); clone.raw.blit(src, 0, 0); ghostInto(clone.dst, clone.raw, 0, p.mimicDir); clone.dirty = true;
          clone.live = true; clone.x = p.mimicX; clone.y = p.mimicY; clone.dir = p.mimicDir;
        }
      } else if (!(p.mimicLeft > 0)) clone.live = false;
    },
    /** @param {any} r @param {number} loopTick @param {any} p player body */
    draw(r, loopTick, p) {
      if (uploadedTo !== r) upload(r);
      const put = (fr, X, Y, z, layer = LAYER.FRONT, flip = false) => { if (fr && fr.region) r.sprite(fr.region, flip ? X - fr.ox - fr.buf.w : X + fr.ox, Y + fr.oy, layer, z, flip); };
      if (sys) {
        const R = sys.registry;
        for (let i = 0; i < R.n; i++) {
          const t = R.t[i];
          if (!t || !t.status || t.dead || t.dying || !(t.hp > 0)) continue;
          const cx = R.x[i] + R.w[i] / 2;
          if (t.status.frozen > 0) put(iceOf(r, R.w[i], R.h[i]), Math.round(R.x[i]), Math.round(R.y[i] + R.h[i]), 150, LAYER.ACTORS);
          markers(r, t, cx, R.y[i], loopTick);
        }
        // the fire trail
        const T = sys.trail;
        for (let k = 0; k < T.n; k++) { const life = T.life[k]; if (life < 6 && (loopTick & 1)) continue; put(F.trail[((loopTick >> 2) + k) % 3], Math.round(T.x[k]), Math.round(T.y[k]), 120); }
        // steam clouds
        const S = sys.steam;
        for (let k = 0; k < S.n; k++) put(F.steam[((loopTick >> 3) + k) % 3], Math.round(S.x[k]), Math.round(S.y[k] + 14), 170);
        // the Wayside Lamp and its real light
        const L = sys.lamp;
        if (L.live) {
          put(F.lantern[(loopTick >> 3) & 1], Math.round(L.x), Math.round(L.y), 125, LAYER.ACTORS);
          const k = Math.min(1, L.life / 30);
          r.light(Math.round(L.x), Math.round(L.y) - 18, 20, 80 * (sys.M?.lightRadiusMul ?? 1), FIRE[2], 0.55 * k, 0.05, false);
        }
      }
      if (p && !p.dead) {
        const fx = p.x + 6, feet = p.y + 28;
        if (p.atk === 8 /* ATK.SWAP */ && p.atkT > 0) put(F.sweep[Math.min(SWEEP_FRAMES - 1, ((p.atkT - 1) / 4) | 0)], fx, feet, 160);
        if (p.skillId === 'closed_lotus' && p.skillPhase >= 1) put(F.lotus[p.skillPhase === 2 ? 1 : 0], fx, feet, 135, LAYER.ACTORS);
        if (p.frozenT > 0) put(iceOf(r, 12, 28), Math.round(p.x), Math.round(feet), 150, LAYER.ACTORS);
        if (p.asleepT > 0) { const k = (loopTick >> 4) % 3; put(F.z[0], fx + 4 + k * 2, p.y - 2 - k * 4, 176); }
        if (p.shield > 0) for (let k = 0; k < Math.ceil(p.shield / 10); k++) r.rect(fx - 6 + k * 5, p.y - 6, 3, 1, LAYER.FRONT, 176, WATER[2], MAT.FX, 0.05, 0);
        // the stoop: speed lines while diving
        if (p.skillId === 'stoop' && p.skillPhase === 3) for (let k = -1; k <= 1; k++) r.rect(fx + k * 4 - p.facing * 6, p.y - 14 - (k === 0 ? 6 : 0), 1, 12, LAYER.FRONT, 140, CY[k === 0 ? 3 : 2], MAT.FX, 0.1, 0);
      }
      // the clone
      if (clone.live && clone.dst) {
        if (clone.dirty || !clone.region) { clone.region = r.atlas.add('fx.sys.clone', clone.dst, 'static'); clone.dirty = false; }
        if ((loopTick & 3) !== 0) r.sprite(clone.region, Math.round(clone.x - heroAx), Math.round(clone.y - heroAy), LAYER.ACTORS, 109, false);
      }
      // gaff line: 10 loop ticks
      if (gaff.born !== -9999) {
        if (gaff.born < 0) gaff.born = loopTick;
        const age = loopTick - gaff.born;
        if (age > 10) gaff.born = -9999;
        else {
          const u = Math.min(1, (age + 1) / 4), x1 = gaff.x0 + (gaff.x1 - gaff.x0) * u, y1 = gaff.y0 + (gaff.y1 - gaff.y0) * u;
          const n = Math.max(1, Math.round(Math.abs(x1 - gaff.x0)));
          for (let k = 0; k <= n; k += 1) { const v = k / n, X = Math.round(gaff.x0 + (x1 - gaff.x0) * v), Y = Math.round(gaff.y0 + (y1 - gaff.y0) * v + Math.sin(v * Math.PI) * 2); r.rect(X, Y, 1, 1, LAYER.FRONT, 150, IRON[2], MAT.METAL, 0, 0); }
          const d = Math.sign(gaff.x1 - gaff.x0) || 1, X = Math.round(x1), Y = Math.round(y1);
          r.rect(X, Y - 2, 1, 4, LAYER.FRONT, 151, IRON[3], MAT.METAL, 0, 0); r.rect(X - d, Y + 2, 1, 1, LAYER.FRONT, 151, IRON[3], MAT.METAL, 0, 0);
        }
      }
      // bursts
      for (let i = 0; i < nB;) {
        if (bBorn[i] < 0) bBorn[i] = loopTick;
        const age = loopTick - bBorn[i];
        const list = bK[i] === BK.CHIME ? F.chime : F.blast, f = (age / 2) | 0;
        if (f >= list.length) { const l = --nB; bK[i] = bK[l]; bX[i] = bX[l]; bY[i] = bY[l]; bBorn[i] = bBorn[l]; continue; }
        put(list[f], bX[i], bY[i], 172);
        if (bK[i] === BK.BLAST) r.light(bX[i], bY[i], 20, 72, FIRE[2], 0.5 * (1 - f / list.length), 0, false);
        else r.light(bX[i], bY[i], 20, 48, WIND[2], 0.2 * (1 - f / list.length), 0, false);
        i++;
      }
      // particles
      for (let i = 0; i < nP;) {
        if (pBorn[i] < 0) pBorn[i] = loopTick;
        const age = loopTick - pBorn[i];
        if (age >= pLife[i]) { const l = --nP; pX[i] = pX[l]; pY[i] = pY[l]; pVx[i] = pVx[l]; pVy[i] = pVy[l]; pBorn[i] = pBorn[l]; pLife[i] = pLife[l]; pC[i] = pC[l]; continue; }
        const t = age / 60, tau = (1 - Math.exp(-4 * t)) / 4;
        r.rect(Math.round(pX[i] + pVx[i] * tau), Math.round(pY[i] + pVy[i] * tau + 120 * t * t), 1, 1, LAYER.FRONT, 184, pC[i], MAT.FX_SPARK, 0.06 * (1 - age / pLife[i]), 0);
        i++;
      }
    },
    detach() { for (const off of offs) off(); offs.length = 0; },
    info: () => ({ bound: !!sys, bursts: nB, particles: nP, clone: clone.live, ...stats }),
  };
  return sfx;
}
