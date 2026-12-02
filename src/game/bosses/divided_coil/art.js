// The Divided Coil: painted in code (head, body discs, the small snake of light). Owner: NARAKA enemy + boss
// builder (R5). DOM-free, bake time only: every buffer is painted once on first use and cached.
//
// Reference: refs/locked/S7-coil.png (game grid S7-coil_game.png, ~12 src px per game px). #1 the head split
// lengthwise, molten iron above and violet ice below, the eye ON the split; #2 the body strip, split the same
// way; #3 the wind-up, jaw open, eye and mouth rimmed magenta; #4 the tail-biting ring; #5 the defeat, a pearl
// line of light ending in a small snake. INDEX.md: the sheet's head faces RIGHT (so do these buffers: the
// renderer's flipX turns them); the ring is scaled up to the body length; the segment carries ~6 scale rows.
//
// Form: a serpent split nose to tail (WORLD_BIBLE §6.2): the half that hates burning, the half that hates
// freezing. It is aversion embodied and a teaching symbol (the snake of the Wheel's hub, §13 rule 6), not a
// naga, not a deity: no hood, no crown, no jewel.
//
// Rotation (WORLD_BIBLE §10 rule 8: no free rotation): the head is RE-PAINTED at pitch steps of 15 degrees,
// the body discs at 16 directions; the renderer only mirrors.
//
// Modes (one painter, different ramps):
//   plain   molten iron (naraka.molten + naraka.iron) above the split, lotus ice (naraka.lotus_ice) below
//   veiled  the same body seen THROUGH the translucent ice wall: coral and abyss ink, no emissive but the eye
//   ghost   the shed hollow skin: frost lavender, its eye a dark hole
//   pearl   the defeat: pearl light (ui.pickup_pearl), emissive
//   broken  plain, but the molten scales of this disc are gone: the ink flesh under them, a coral crack
// Ramps per mode stay at 3 + emissive (rule 7).

import { MAT } from '../../../engine/art/materials.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { Fig, band, markRim, cropFig, withRim, EMIS } from '../../enemies/art/paint.js';

const MOLT = RAMPS['naraka.molten'], IRON = RAMPS['naraka.iron'], ICE = RAMPS['naraka.lotus_ice'], INK = RAMPS['naraka.abyss_ink'];
const FROST = RAMPS['naraka.frost_lavender'], CORAL = RAMPS['naraka.bloodlotus_coral'], PEARL = RAMPS['ui.pickup_pearl'];

export const TAG = Object.freeze({ UP: 1, LOW: 2, SEAM: 3, EYE: 4, MOUTH: 5, JAW: 6, FANG: 7, SPIKE: 8 });
/** the wind-up rims the eye and the jaw (S7 #3; DESIGN_LOCK "eye rim pulses wrath", "jaw glow") */
export const RIM_TAGS = new Set([TAG.EYE, TAG.JAW, TAG.MOUTH, TAG.FANG]);
export const MODES = Object.freeze(['plain', 'veiled', 'ghost', 'pearl', 'broken']);
/** pitch steps (deg, + = snout down) the head is painted at */
export const PITCHES = Object.freeze([-60, -45, -30, -15, 0, 15, 30, 45, 60, 75]);
/** jaw: 0 shut, 1 parted (spit, roar), 2 wide (the strike, the bite) */
export const JAWS = Object.freeze([0, 16, 40]);
export const DIRS = 16;
export const RADII = Object.freeze([4, 5, 6, 7, 8, 9, 10, 11]);

/** colours of a mode: up = the molten flank (dark..light), low = the ice flank, seamUp / seamLow, outline per flank */
function palette(mode) {
  if (mode === 'veiled') return { up: [CORAL[1], CORAL[1], CORAL[2], CORAL[3], CORAL[3]], low: [INK[2], ICE[0], ICE[1], ICE[2], ICE[2]], gap: INK[2], seamUp: CORAL[1], seamLow: ICE[2], olUp: INK[1], olLow: INK[1], eUp: 0.12, eye: [MOLT[3], MOLT[4]], eEye: 0.55 };
  if (mode === 'ghost') return { up: [FROST[0], FROST[0], FROST[1], FROST[2], FROST[3]], low: [INK[3], INK[4], FROST[0], FROST[1], FROST[2]], gap: INK[3], seamUp: FROST[0], seamLow: FROST[2], olUp: INK[2], olLow: INK[2], eUp: 0.3, eye: [INK[1], INK[1]], eEye: 0 };
  if (mode === 'pearl') return { up: [PEARL[0], PEARL[0], PEARL[1], PEARL[1], PEARL[1]], low: [FROST[2], FROST[3], PEARL[0], PEARL[0], PEARL[1]], gap: FROST[3], seamUp: PEARL[0], seamLow: FROST[4], olUp: FROST[2], olLow: FROST[2], eUp: 0.75, eye: [PEARL[1], PEARL[1]], eEye: 0.9 };
  return { up: [MOLT[1], MOLT[1], MOLT[2], MOLT[3], MOLT[4]], low: [ICE[0], ICE[1], ICE[2], ICE[3], ICE[4]], gap: IRON[1], seamUp: MOLT[1], seamLow: ICE[4], olUp: IRON[0], olLow: INK[0], eUp: 0.42, eye: [MOLT[5], MOLT[4]], eEye: 1 };
}

// ---- head -------------------------------------------------------------------------------------------------
// Head-local space, facing right: u forward (0 = the neck joint), v down. 40 x 32 at rest (u -6..34, v -15..15).
const UPPER = [[-7, -1], [-7, -9], [-3, -13], [10, -14.5], [23, -11.5], [29.5, -7.5], [34, -3.6], [36.5, 0], [36.5, 0.8], [18.8, 2.1], [5.9, 0.8]];
const LOWER = [[-7, -1], [5.9, 0.8], [18.8, 2.1], [36.5, 0.8], [34.7, 3], [29.6, 6], [18.8, 9], [5.9, 11.4], [-2.7, 13.5], [-7, 7.5]];
const HINGE = [1, 1.5];
const SPIKES = [[[-6, 9], [-2, 12.5], [-9, 15.5]], [[0, 12.5], [5, 11.5], [-2, 17]], [[7, 11], [12, 10], [6, 15]]];
/** lower outline of the upper jaw (the split), for the open mouth's roof */
const splitV = (u) => (u <= -7 ? -1 : u < 5.9 ? -1 + ((u + 7) / 12.9) * 1.8 : u < 18.8 ? 0.8 + ((u - 5.9) / 12.9) * 1.3 : u < 36.5 ? 2.1 - ((u - 18.8) / 17.7) * 1.3 : 0.8);

function inPoly(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < xi + ((y - yi) / (yj - yi)) * (xj - xi)) c = !c;
  }
  return c;
}

/**
 * Paint the head. @param {number} pitch deg @param {number} jaw deg @param {string} mode
 * @returns {{ cr: any, ax: number, ay: number, mouth: [number, number], eye: [number, number] }} cropped, pivot = the neck joint
 */
export function paintHead(pitch, jaw, mode = 'plain') {
  const C = palette(mode);
  const fig = new Fig(96, 96, 48, 48);
  fig.outline = C.olUp; fig.outlineOf.set(TAG.LOW, C.olLow); fig.outlineOf.set(TAG.JAW, C.olLow); fig.outlineOf.set(TAG.SPIKE, C.olLow);
  const pr = (pitch * Math.PI) / 180, pc = Math.cos(pr), ps = Math.sin(pr);
  const jr = (jaw * Math.PI) / 180, jc = Math.cos(jr), js = Math.sin(jr);
  const mat = mode === 'pearl' ? MAT.ACTOR_EMISSIVE : MAT.ACTOR;
  // the open mouth is the triangle hinge - upper tip - the swung lower tip
  const ltu = 36.5 - HINGE[0], ltv = 0.8 - HINGE[1];
  const mouthTri = [HINGE, [36.5, 0.8], [HINGE[0] + ltu * jc - ltv * js, HINGE[1] + ltu * js + ltv * jc]];
  for (let Y = 0; Y < 96; Y++) for (let X = 0; X < 96; X++) {
    const rx = X + 0.5 - 48, ry = Y + 0.5 - 48;
    const u = rx * pc + ry * ps, v = -rx * ps + ry * pc;                   // inverse pitch
    // the lower jaw swings down round the hinge
    const du = u - HINGE[0], dv = v - HINGE[1];
    const lu = HINGE[0] + du * jc + dv * js, lv = HINGE[1] - du * js + dv * jc;
    const up = inPoly(UPPER, u, v), low = !up && inPoly(LOWER, lu, lv);
    // ice spikes trailing off the back of the jaw (S7 #1): three short down-back teeth, in jaw space
    let spike = false;
    if (!up && !low) for (let k = 0; k < SPIKES.length; k++) if (inPoly(SPIKES[k], lu, lv)) { spike = true; break; }
    // the open mouth: under the upper jaw's split line, over the swung jaw's split line, in front of the hinge
    let mouth = false, fang = false;
    if (!up && !low && !spike && jaw > 0 && inPoly(mouthTri, u, v)) {
      mouth = true;
      for (const fu of [32, 24]) if (Math.abs(u - fu) < 1.3 - (v - splitV(u)) * 0.3 && v - splitV(u) < 4.5) fang = true;
    }
    if (!up && !low && !spike && !mouth) continue;
    // ball normal over the whole head (an ellipsoid round (14, 0)), turned back to screen space
    const eu = (u - 14) / 23, ev = (v - 0) / 16, q = Math.min(1, Math.hypot(eu, ev));
    const sc = q > 1e-6 ? q / Math.hypot(eu, ev) : 0, nu = eu * sc, nv = ev * sc;
    const nx = nu * pc - nv * ps, ny = nu * ps + nv * pc, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const b = band(nx, ny, nz);
    const h = 8 + nz * 8;
    if (mouth) {
      const deep = 1 - Math.min(1, Math.hypot(u - HINGE[0], v - HINGE[1]) / 30);
      const col = fang ? (mode === 'plain' ? FROST[4] : C.low[4]) : mode === 'plain' ? (deep < 0.25 ? CORAL[2] : deep < 0.6 ? CORAL[1] : CORAL[0]) : C.low[1];
      fig.put(X, Y, col, { mat: MAT.ACTOR, tag: fang ? TAG.FANG : TAG.MOUTH }, h - 3, 0, 0, 0);
      continue;
    }
    if (up) {
      const sv = splitV(u);
      if (v > sv - 1.1) { fig.put(X, Y, C.seamUp, { mat, tag: TAG.SEAM }, h, nx, ny, mode === 'pearl' ? 0.8 : 0); continue; }
      // eye on the split: a lidded oval with a slit pupil (S7 #1)
      const ex = u - 21, ey = v - (sv - 3.2);
      const eq = (ex * ex) / 8.5 + (ey * ey) / 4.2;
      if (eq > 1 && eq <= 1.9 && ey < 1.2) { fig.put(X, Y, C.gap, { mat, tag: TAG.UP }, h, nx, ny, 0); continue; }
      if (eq <= 1) {
        const pupil = Math.abs(ex) < 0.55 && mode !== 'ghost';
        fig.put(X, Y, pupil ? (mode === 'pearl' ? PEARL[0] : IRON[0]) : C.eye[ey < 0 ? 0 : 1], { mat: C.eEye > 0 ? MAT.ACTOR_EMISSIVE : MAT.ACTOR, tag: TAG.EYE }, h + 1, 0, 0, pupil ? 0 : C.eEye);
        continue;
      }
      // brow ridge over the eye
      if (ex > -4 && ex < 4 && ey > -4.2 && ey < -2.5) { fig.put(X, Y, C.up[1], { mat, tag: TAG.UP }, h + 2, nx, ny, C.eUp * 0.5); continue; }
      // scales: a hex net of big rounded scales (S7 #1): thin dark iron borders, each scale lit at its upper
      // front, the back of the skull a step darker than the snout. Never a brick lattice.
      let d1 = 1e9, d2 = 1e9, cx0 = 0, cy0 = 0;
      const r0 = Math.floor((v + 16) / 4.4);
      for (let rr = r0 - 1; rr <= r0 + 1; rr++) {
        const cyv = rr * 4.4 - 16 + 2.2, offU = (rr & 1) * 3.1, c0 = Math.floor((u + 9 - offU) / 6.2);
        for (let cc = c0 - 1; cc <= c0 + 1; cc++) {
          const cxu = cc * 6.2 - 9 + offU + 3.1, dd = Math.hypot((u - cxu) * 0.9, (v - cyv) * 1.2);
          if (dd < d1) { d2 = d1; d1 = dd; cx0 = cxu; cy0 = cyv; } else if (dd < d2) d2 = dd;
        }
      }
      const gap = d2 - d1 < 0.75 && u < 31;
      let i = 2 + b + (u > 16 ? 0 : u < 2 ? -1 : 0);
      if (!gap && (u - cx0) > -0.5 && (v - cy0) < -0.3) i += 1;                // the lit front-top of each scale
      if (u > 31) i = Math.min(i, 3);                                         // the snout tip is one plate
      const nostril = Math.hypot(u - 33, v + 3.2) < 0.9;
      const col = nostril ? C.olUp : gap ? C.gap : C.up[Math.max(0, Math.min(4, i))];
      fig.put(X, Y, col, { mat, tag: TAG.UP }, h - (gap ? 1 : 0), nx, ny, gap ? 0 : C.eUp * (0.6 + 0.4 * (i >= 3 ? 1 : 0)));
      continue;
    }
    // the ice flank (and the spikes): facets that lean one way, a lit lip under the split, glints
    const sv = splitV(lu);
    if (low && lv < sv + 1.1) { fig.put(X, Y, C.seamLow, { mat, tag: TAG.JAW }, h, nx, ny, mode === 'pearl' ? 0.8 : 0); continue; }
    const facet = Math.floor((lu * 0.7 + lv * 1.2) / 5.5), shade = (facet & 1) ? -1 : 0;
    let i = 3 + b + shade;
    if (lv > 11) i -= 1;                                                       // the chin turns away
    if (spike) i = 3;
    const glint = !spike && ((Math.round(lu * 0.7 + lv * 1.2) % 11) === 0) && lu > 4 && lu < 26 && b >= 0;
    fig.put(X, Y, glint ? C.low[4] : C.low[Math.max(0, Math.min(4, i))], { mat, tag: spike ? TAG.SPIKE : low ? TAG.LOW : TAG.SPIKE }, h - 1, nx, ny, mode === 'pearl' ? 0.6 : 0);
    // the jaw's lit rim (it carries the wrath rim in the wind-up)
  }
  // the jaw's moving edge is its own tag so the rim hugs it: re-tag the lower flank's top 2 rows in front of the hinge
  for (let Y = 0; Y < 96; Y++) for (let X = 0; X < 96; X++) {
    const i = Y * 96 + X;
    if (fig.tag[i] !== TAG.LOW || jaw === 0) continue;
    const above = Y > 0 ? fig.tag[i - 96] : 0;
    if (above === TAG.MOUTH || above === TAG.FANG || above === 0) fig.tag[i] = TAG.JAW;
  }
  fig.cleanup();
  fig.finishOutline();
  markRim(fig, RIM_TAGS);
  const cr = cropFig(fig);
  const back = (u, v) => [u * pc - v * ps, u * ps + v * pc];
  const m = back(34, splitV(34) + 2), e = back(21, splitV(21) - 3.2);
  return { cr, ax: cr.ax, ay: cr.ay, mouth: [m[0], m[1]], eye: [e[0], e[1]] };
}

// ---- body disc ----------------------------------------------------------------------------------------------

/**
 * One body disc: a round section of the serpent seen side-on, `dirK` of 16 directions of travel (0 = moving
 * right, y down), radius r. The molten flank is always the UPPER side, so the split reads top / bottom like
 * the head (when the body runs straight up or down the two flanks swap at once: the coil's scales are
 * re-painted there, not rotated).
 * @param {number} dirK @param {number} r @param {string} mode @param {number} [phase] 0..1 slides the scale rows (the ring's roll)
 * @returns {{ buf: PixelBuf, ax: number, ay: number }}
 */
export function paintDisc(dirK, r, mode = 'plain', phase = 0) {
  const C = palette(mode === 'broken' ? 'plain' : mode);
  const a = (dirK / DIRS) * Math.PI * 2, tx = Math.cos(a), ty = Math.sin(a);
  // upper normal: the side of the travel line that faces up the screen
  let nx = ty, ny = -tx; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
  const S = r * 2 + 3, c = r + 1.5;
  const fig = new Fig(S, S, 0, 0);
  fig.outline = C.olUp; fig.outlineOf.set(TAG.LOW, C.olLow);
  const mat = mode === 'pearl' ? MAT.ACTOR_EMISSIVE : MAT.ACTOR;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
    if (d > r + 0.2) continue;
    const s = dx * nx + dy * ny, along = dx * tx + dy * ty;               // s > 0: the molten flank
    const q = Math.min(1, d / r), sc = d > 1e-6 ? q / d : 0, Nx = dx * sc, Ny = dy * sc, Nz = Math.sqrt(Math.max(0, 1 - Nx * Nx - Ny * Ny));
    const b = band(Nx, Ny, Nz), h = 6 + Nz * r * 0.6;
    if (Math.abs(s) < 0.75) { fig.put(x, y, s >= 0 ? C.seamUp : C.seamLow, { mat, tag: TAG.SEAM }, h, Nx, Ny, mode === 'pearl' ? 0.8 : 0); continue; }
    if (s > 0) {
      if (mode === 'broken') {
        // the scales here are gone: dark flesh, one coral crack along the middle
        const crack = Math.abs(s - r * 0.45) < 0.7 && Math.abs(along) < r * 0.7;
        fig.put(x, y, crack ? CORAL[3] : b > 0 ? INK[3] : INK[2], { mat: crack ? MAT.ACTOR_EMISSIVE : MAT.ACTOR, tag: TAG.UP }, h - 1, Nx, Ny, crack ? 0.6 : 0);
        continue;
      }
      // scale rows across the flank: a dark gap every ~5 px along the body, a lit lip at the front of each
      const k = ((along / 5 + phase * 2 + 64) % 1 + 1) % 1, row = s / Math.max(2, r) > 0.62;
      const gap = k < 0.16 || (row && Math.abs(s / r - 0.62) < 0.08);
      let i = 2 + b; if (!gap && k > 0.75) i += 1;
      fig.put(x, y, gap ? C.gap : C.up[Math.max(0, Math.min(4, i))], { mat, tag: TAG.UP }, h - (gap ? 1 : 0), Nx, Ny, gap ? 0 : C.eUp);
    } else {
      const facet = Math.floor((along * 0.8 - s * 1.3 + phase * 6 + 64) / 4.2) & 1;
      let i = 2 + b - facet;
      const glint = facet === 0 && Math.abs(s + r * 0.55) < 0.6 && along > -r * 0.2 && b >= 0;
      fig.put(x, y, glint ? C.low[4] : C.low[Math.max(0, Math.min(4, i))], { mat, tag: TAG.LOW }, h - 1, Nx, Ny, mode === 'pearl' ? 0.6 : mode === 'ghost' ? 0.25 : 0);
    }
  }
  fig.finishOutline();
  return { buf: fig.buf, ax: c, ay: c, fig };
}

// ---- the small snake of light (defeat) ----------------------------------------------------------------------

/** a small pearl snake, 14 x 7, wriggle phase 0..3 (WORLD_BIBLE: "the snake (aversion) goes to the hub Wheel") */
export function paintLightSnake(k) {
  const b = new PixelBuf(16, 9, MAT.ACTOR_EMISSIVE);
  const e = Math.round(230 * EMIS);
  for (let x = 0; x < 13; x++) {
    const y = 4 + Math.round(Math.sin((x / 12) * Math.PI * 2 + k * (Math.PI / 2)) * 1.6 * (x / 12));
    const head = x >= 10;
    b.set(12 - x + 1, y, head ? PEARL[1] : x > 5 ? PEARL[1] : PEARL[0], MAT.ACTOR_EMISSIVE, 4, e);
    if (head || x < 7) b.set(12 - x + 1, y + 1, PEARL[0], MAT.ACTOR_EMISSIVE, 3, Math.round(e * 0.8));
  }
  b.set(1, 3, PEARL[1], MAT.ACTOR_EMISSIVE, 5, e); b.set(2, 3, PEARL[1], MAT.ACTOR_EMISSIVE, 5, e);
  return b;
}

// ---- caches -------------------------------------------------------------------------------------------------

const HEADS = new Map(), DISCS = new Map(), SNAKES = [];
/** nearest painted pitch index */
export function pitchIndex(deg) { let best = 0; for (let i = 1; i < PITCHES.length; i++) if (Math.abs(PITCHES[i] - deg) < Math.abs(PITCHES[best] - deg)) best = i; return best; }
/** nearest radius index */
export function radiusIndex(r) { let best = 0; for (let i = 1; i < RADII.length; i++) if (Math.abs(RADII[i] - r) < Math.abs(RADII[best] - r)) best = i; return best; }

/**
 * Head buffer (cached). variant: a mode, or 'rimA' / 'rimB' (plain + the wrath rim, full / dim half of the 4 f pulse).
 * @returns {{ buf: PixelBuf, ax: number, ay: number, mouth: [number, number], eye: [number, number], key: string }}
 */
export function headBuf(pi, ji, variant = 'plain') {
  const key = `h${pi}|${ji}|${variant}`;
  let h = HEADS.get(key);
  if (h) return h;
  // rimA / rimB: the plain head with the wrath rim (bright / dim half of the pulse); gRimA / gRimB: the shed skin's ghost head with it
  const rim = variant === 'rimA' || variant === 'rimB' || variant === 'gRimA' || variant === 'gRimB';
  const base = rim ? headBuf(pi, ji, variant[0] === 'g' ? 'ghost' : 'plain') : null;
  if (rim) h = { buf: withRim(base.cr, variant.endsWith('A') ? 1 : 0, null), cr: base.cr, ax: base.ax, ay: base.ay, mouth: base.mouth, eye: base.eye, key };
  else { const p = paintHead(PITCHES[pi], JAWS[ji], variant); h = { buf: p.cr.buf, cr: p.cr, ax: p.ax, ay: p.ay, mouth: p.mouth, eye: p.eye, key }; }
  HEADS.set(key, h);
  return h;
}

/** Disc buffer (cached). @param {number} dk 0..15 @param {number} ri index into RADII @param {string} mode @param {number} [ph] 0..3 roll phase */
export function discBuf(dk, ri, mode = 'plain', ph = 0) {
  const key = `d${dk}|${ri}|${mode}|${ph}`;
  let d = DISCS.get(key);
  if (d) return d;
  const p = paintDisc(dk, RADII[ri], mode, ph / 4);
  d = { buf: p.buf, ax: p.ax, ay: p.ay, key };
  DISCS.set(key, d);
  return d;
}

export function snakeBuf(k) { if (!SNAKES[k]) SNAKES[k] = { buf: paintLightSnake(k), ax: 8, ay: 4, key: 'snake' + k }; return SNAKES[k]; }

/** body radius at a share of the length (0 = behind the head, 1 = the tail tip) */
export function radiusAt(t) { return 11 - 7 * Math.pow(Math.max(0, Math.min(1, t)), 1.3); }

/** every buffer a fight can show (prewarm on room load so no paint happens mid-fight) */
export function allBuffers() {
  const out = [];
  for (let pi = 0; pi < PITCHES.length; pi++) for (let ji = 0; ji < JAWS.length; ji++) for (const v of ['plain', 'rimA', 'rimB', 'veiled', 'ghost', 'gRimA', 'gRimB', 'pearl']) out.push(headBuf(pi, ji, v));
  for (let dk = 0; dk < DIRS; dk++) for (let ri = 0; ri < RADII.length; ri++) for (const m of MODES) out.push(discBuf(dk, ri, m, 0));
  for (let dk = 0; dk < DIRS; dk++) for (let ph = 1; ph < 4; ph++) out.push(discBuf(dk, radiusIndex(8), 'plain', ph));
  for (let k = 0; k < 4; k++) out.push(snakeBuf(k));
  return out;
}

/** refs for the strips / side-by-side (source px, S7-coil.crops.txt) */
export const COIL_REF = Object.freeze({ ref: 'refs/locked/S7-coil.png', rects: Object.freeze({ head: [74, 590, 499, 310], segment: [676, 452, 236, 597], windup: [1002, 550, 478, 441], ring: [1565, 389, 718, 740], defeat: [2374, 464, 293, 585] }) });
