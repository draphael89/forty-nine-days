// Hungry Lanterns registered pieces: the sprites the runtime draws (paper lanterns, the censer) and
// one registry entry per painted element with its locked reference crop, so sheets, the gallery and
// side-by-side comparisons can walk them. DOM-free. Owner: PRETA environment (R4).
//
// Crops are in SOURCE pixels of the locked sheets (refs/locked/*.crops.txt). Sizes follow the crops
// maps' target sizes, not the sheets' drawn sizes (S3-preta draws the lantern and censer about 2x).

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { registerArt, hasArt } from '../../../engine/art/registry.js';
import { R, at, r01, skull, skullPile, UNLIT_FAR } from './kit.js';
import { nicheWall, stall, boardwalk, courseStone, teeth, boneShelf, jars, offeringTable, crate, BONE_LIT, BONE_DIM } from './street.js';
import { sootStone } from './kit.js';
import { skullStack, pagoda, FAR_TONES } from './far.js';

/** Lantern sizes: body half-width, body half-height (px). */
export const LANTERN = Object.freeze({ big: [6, 8], med: [4, 5], small: [3, 4], tiny: [2, 2] });

/**
 * A red paper lantern (S3-preta #1): dark caps, a ribbed vermilion body that glows from its core
 * (emitter pixels: the runtime adds the aggregated light), a short tassel. `torn`: unlit rag (#3).
 * `dark` (R9, stage band): the same lantern with its flame out: dull paper, no emitter pixels.
 */
export function lanternBuf(size = 'med', torn = false, dark = false) {
  const [rx, ry] = LANTERN[size] ?? LANTERN.med, w = rx * 2 + 1, capH = rx >= 4 ? 2 : 1, tas = rx >= 4 ? 4 : rx >= 3 ? 2 : 0;
  const h = 1 + capH + ry * 2 + 1 + capH + tas, b = new PixelBuf(w, h, MAT.LAMP), cx = rx;
  b.set(cx, 0, R.soot[3], MAT.FIXTURE, 2, 0);
  const cap = (y0) => { for (let k = 0; k < capH; k++) { const half = Math.max(1, Math.round(rx * (capH === 2 ? (y0 < h / 2 ? 0.45 + 0.35 * k : 0.8 - 0.35 * k) : 0.7))); for (let x = -half; x <= half; x++) b.set(cx + x, y0 + k, at(R.soot, x < 0 ? 3 : 2), MAT.FIXTURE, 3, 0); } };
  cap(1);
  const by = 1 + capH, bh = ry * 2 + 1;
  for (let y = 0; y < bh; y++) for (let x = -rx; x <= rx; x++) {
    const dx = x / (rx + 0.4), dy = (y - ry) / (ry + 0.6);
    if (Math.abs(dx) ** 3 + Math.abs(dy) ** 3 > 1) continue;                  // a rounded cylinder (S3 #1), not an egg
    if (torn) { if (r01(77, x, y >> 1) > 0.55 || y > bh * 0.7) b.set(cx + x, by + y, at(R.rust, x < 0 ? 2 : 1), MAT.PAPER, 2, 0); continue; }
    const d = Math.hypot(dx, dy * 0.9), rib = rx >= 3 && (y & 1) === 1;
    let t = d < 0.38 ? 4 : d < 0.74 ? 3 : 2;
    if (rib && t > 2) t--;
    if (Math.abs(x) === rx || d > 0.93) t = Math.min(t, 2);
    if (dark) { b.set(cx + x, by + y, t >= 4 ? R.rust[2] : t === 3 ? R.verm[1] : R.rust[1], MAT.PAPER, 3, 0); continue; }
    b.set(cx + x, by + y, R.verm[t], MAT.LAMP, 3, t === 4 ? 255 : t === 3 ? 225 : 170, 0, 0);
  }
  cap(by + bh);
  for (let k = 0; k < tas; k++) b.set(cx, by + bh + capH + k, at(R.verm, k === tas - 1 ? 1 : 2), torn || dark ? MAT.PAPER : MAT.LAMP, 1, torn || dark ? 0 : 60, 0, 0);
  return b;
}

/**
 * The hanging censer (S3-preta #8, target 16 px): a copper pot with a pierced lid and three feet;
 * ember light shows through the piercings. FIXTURE metal (never an occluder: it swings).
 */
export function censerBuf() {
  const b = new PixelBuf(13, 13, MAT.FIXTURE), cx = 6;
  // bail (the three chains meet above; the runtime draws the chain)
  b.set(cx, 0, R.rust[3], MAT.FIXTURE, 3, 0);
  for (let k = 1; k <= 2; k++) { b.set(cx - k * 2, k, R.rust[2], MAT.FIXTURE, 3, 0); b.set(cx + k * 2, k, R.rust[1], MAT.FIXTURE, 3, 0); }
  // lid (pierced) and bowl
  for (let y = 3; y < 11; y++) for (let x = -6; x <= 6; x++) {
    const u = (y - 3) / 7, half = y === 3 ? 2 : y === 4 ? 4 : Math.round(5.6 * Math.sin(Math.PI * (0.25 + u * 0.72)));
    if (Math.abs(x) > half) continue;
    const v = x / Math.max(1, half);
    let t = v < -0.5 ? 4 : v < 0.1 ? 3 : v < 0.6 ? 2 : 1;
    if (y === 6) t = Math.max(0, t - 2);                       // the seam between lid and bowl
    const slit = y === 5 && (x === -2 || x === 0 || x === 2);
    if (slit) b.set(cx + x, y, R.verm[3], MAT.LAMP, 4, 235, 0, 0);
    else b.set(cx + x, y, at(R.rust, y > 8 ? t - 1 : t), MAT.FIXTURE, 4 + 2 * Math.sqrt(Math.max(0, 1 - v * v)), 0, v * 0.7, (u - 0.5) * 0.6);
  }
  for (const fx of [-3, 0, 3]) b.set(cx + fx, 11, R.rust[1], MAT.FIXTURE, 3, 0);
  b.set(cx, 12, R.rust[0], MAT.FIXTURE, 3, 0);
  return b;
}

/**
 * The Incense Garden's healing censer: the same copper pot at about twice the size (21 x 22), with a
 * taller pierced lid and a ring foot. FIXTURE metal.
 */
export function bigCenserBuf() {
  const b = new PixelBuf(21, 22, MAT.FIXTURE), cx = 10;
  for (let k = 0; k <= 3; k++) { b.set(cx - k * 2, k, R.rust[2], MAT.FIXTURE, 3, 0); b.set(cx + k * 2, k, R.rust[1], MAT.FIXTURE, 3, 0); }
  for (let y = 4; y < 19; y++) for (let x = -10; x <= 10; x++) {
    const u = (y - 4) / 14, half = y < 6 ? 2 + (y - 4) * 2 : Math.round(9.6 * Math.sin(Math.PI * (0.22 + u * 0.72)));
    if (Math.abs(x) > half) continue;
    const v = x / Math.max(1, half);
    let t = v < -0.55 ? 4 : v < 0 ? 3 : v < 0.55 ? 2 : 1;
    if (y === 10) t = Math.max(0, t - 2);
    const slit = (y === 7 || y === 8) && ((x + 20) % 4 === 0) && Math.abs(x) < half - 1;
    if (slit) b.set(cx + x, y, y === 7 ? R.verm[2] : R.verm[3], MAT.LAMP, 4, 150, 0, 0);   // R4-fix: 240 on verm 4 snapped to #ffffff inside the grate shaft (LOCK 3.5)
    else b.set(cx + x, y, at(R.rust, y > 15 ? t - 1 : t), MAT.FIXTURE, 4 + 3 * Math.sqrt(Math.max(0, 1 - v * v)), 0, v * 0.7, (u - 0.5) * 0.6);
  }
  for (let x = -5; x <= 5; x++) { b.set(cx + x, 19, R.rust[1], MAT.FIXTURE, 3, 0); if (Math.abs(x) > 2) b.set(cx + x, 20, R.rust[0], MAT.FIXTURE, 3, 0); }
  b.set(cx, 21, R.rust[0], MAT.FIXTURE, 3, 0);
  return b;
}

const S2 = 'refs/locked/S2-preta.png', S3 = 'refs/locked/S3-preta.png', S1 = 'refs/locked/S1-preta-lanternstreet.png';
const reg = (def) => { if (!hasArt(def.id)) registerArt({ params: { set: 'preta' }, ...def }); };

reg({ id: 'preta.lantern', kind: 'prop', size: { w: 13, h: 26 }, ref: S3, refRect: (p) => (p.torn ? [321, 843, 115, 292] : [82, 843, 154, 320]),
  params: { set: 'preta', size: 'med', torn: false }, variants: [{ set: 'preta', size: 'big' }, { set: 'preta', size: 'med' }, { set: 'preta', size: 'small' }, { set: 'preta', size: 'med', torn: true }],
  notes: 'S3-preta #1/#3. Match: dark caps, ribbed body, core two steps brighter than the rim, tassel. Painted at the map sizes (16 px), not the sheet\'s ~33 px.',
  light: () => ({ dx: 0, dy: 8, z: 14, radius: 56, color: 0xf2662b, intensity: 0.9, flicker: 0.08 }),
  bake: (p) => lanternBuf(p.size, p.torn) });

reg({ id: 'preta.censer', kind: 'prop', size: { w: 13, h: 13 }, ref: S3, refRect: [1754, 493, 150, 446],
  notes: 'S3-preta #8 (crop includes the chain and smoke). Match: copper pot, pierced lid with ember light, three feet. Smoke is grey-teal particles, never cyan.',
  bake: () => censerBuf() });

reg({ id: 'preta.niche', kind: 'tile', size: { w: 50, h: 59 }, ref: S2, refRect: [59, 1195, 524, 542],
  notes: 'S2-preta #9, 2x2 skull-niche wall. Match: arched recess, dim skull lit from below, cup + 3 px flame, glow steps on rust_copper.',
  bake: (p, rng) => { const b = new PixelBuf(50, 59, MAT.BACKWALL); nicheWall(b, 0, 0, 2, 2, rng.next(), { unlit: 0 }); b.deriveNormals({ strength: 0.45 }); return b; } });

reg({ id: 'preta.stall', kind: 'prop', size: { w: 104, h: 100 }, ref: S3, refRect: [527, 470, 768, 769],
  notes: 'S3-preta #5 (stall = 80 px). Match: posts, plank counter with a lit top board, rust cloth in 2-3 flat steps with a tattered hem, bowls and skulls. No side panel (edge-on).',
  bake: (p, rng) => { const b = new PixelBuf(104, 100, MAT.WOOD); stall({ back: b, play: b }, 12, 98, 80, rng.next(), { hi: 86, lo: 62, counter: 26 }); b.deriveNormals({ strength: 0.5 }); return b; } });

reg({ id: 'preta.boardwalk', kind: 'tile', size: { w: 96, h: 40 }, ref: S2, refRect: [1230, 187, 540, 230],
  notes: 'S2-preta #3 as an EDGE-ON deck (LOCK 5.1 beats the sheet): lit lip, beam face with joints and nail heads, shadow line, joist ends, soot stone below (lifted one step, rule 6.4).',
  bake: (p, rng) => { const b = new PixelBuf(96, 40, MAT.STONE), s = rng.next(); courseStone(b, 0, 0, 96, 40, s, 0); boardwalk(b, 0, 0, 96, s); b.deriveNormals({ strength: 0.5 }); return b; } });

reg({ id: 'preta.teeth', kind: 'tile', size: { w: 96, h: 48 }, ref: S2, refRect: [1822, 633, 536, 466],
  notes: 'S2-preta #8 ceiling underside: soot mass with stone teeth of varied length.',
  bake: (p, rng) => { const b = new PixelBuf(96, 48, MAT.STONE), s = rng.next(); sootStone(b, 0, 0, 96, 16, () => true, s, { base: 2 }); teeth(b, 0, 16, 96, s, { max: 28 }); b.deriveNormals({ strength: 0.5 }); return b; } });

reg({ id: 'preta.boneshelf', kind: 'tile', size: { w: 64, h: 22 }, ref: S2, refRect: [1230, 757, 540, 290],
  notes: 'S2-preta #7 one-way: long bones lashed on a plank, two tapered brackets.',
  bake: (p, rng) => { const b = new PixelBuf(64, 22, MAT.BONE); boneShelf(b, 0, 2, 64, rng.next()); b.deriveNormals({ strength: 0.6 }); return b; } });

reg({ id: 'preta.skullwall', kind: 'tile', size: { w: 64, h: 48 }, ref: S2, refRect: [647, 633, 532, 519],
  notes: 'S2-preta #6 as a heap: skulls as 3 flat tones + dark sockets, rear rows one step darker (rule 1.4: clusters, no speckle).',
  bake: (p, rng) => { const b = new PixelBuf(64, 48, MAT.BONE); b.rect(0, 0, 64, 48, { c: R.soot[1], m: MAT.BONE, h: 1 }); skullPile(b, 0, 64, 48, 46, 6, BONE_LIT, rng.next(), { m: MAT.BONE, h: 3, back: BONE_DIM, profile: () => 1 }); b.deriveNormals({ strength: 0.6 }); return b; } });

reg({ id: 'preta.jars', kind: 'prop', size: { w: 40, h: 28 }, ref: S3, refRect: [2385, 1026, 299, 213],
  notes: 'S3-preta #10: three cracked clay jars (22 px), cracks as clustered dark patches.',
  bake: (p, rng) => { const b = new PixelBuf(40, 28, MAT.EARTH); jars(b, 7, 28, rng.next()); b.deriveNormals({ strength: 0.7 }); return b; } });

reg({ id: 'preta.table', kind: 'prop', size: { w: 30, h: 24 }, ref: S3, refRect: [1633, 1049, 362, 190],
  notes: 'S3-preta #7 shows the table COLLAPSED; this is the standing table with its food turned to ash (bowl of grey ash, a jar). The collapse is a gameplay state for the Offering Hall, not painted yet.',
  bake: (p, rng) => { const b = new PixelBuf(30, 24, MAT.WOOD); offeringTable(b, 3, 24, rng.next()); b.deriveNormals({ strength: 0.6 }); return b; } });

reg({ id: 'preta.crate', kind: 'prop', size: { w: 30, h: 21 }, ref: S1, refRect: [1293, 447, 207, 131],
  notes: 'S1-preta-lanternstreet walkway: open crate with one big skull.',
  bake: (p, rng) => { const b = new PixelBuf(30, 21, MAT.BACKWALL); crate(b, 0, 0, 30, 21, rng.next()); b.deriveNormals({ strength: 0.5 }); return b; } });

reg({ id: 'preta.far.skullstack', kind: 'backdrop', size: { w: 80, h: 150 }, ref: S1, refRect: [1582, 0, 248, 454],
  notes: 'S1 far skull stack: tall tapering heap, 3 flat far tones, softer than the play layer (1 detail per ~12 px).',
  bake: (p, rng) => { const b = new PixelBuf(80, 150, UNLIT_FAR); b.rect(0, 0, 80, 150, { c: R.smoke[2], m: UNLIT_FAR }); skullStack(b, 40, 150, 140, 62, FAR_TONES.far, rng.next()); return b; } });

reg({ id: 'preta.far.pagoda', kind: 'backdrop', size: { w: 110, h: 110 }, ref: S1, refRect: [1238, 55, 344, 400],
  notes: 'S1 far pagoda: swept roofs with upturned tips, ridge highlight, post lines, 1 px lantern dots.',
  bake: (p, rng) => { const b = new PixelBuf(110, 110, UNLIT_FAR); b.rect(0, 0, 110, 110, { c: R.smoke[2], m: UNLIT_FAR }); pagoda(b, 55, 110, FAR_TONES.far, rng.next(), { tiers: 3, w: 70 }); return b; } });

reg({ id: 'preta.skull', kind: 'prop', size: { w: 56, h: 20 }, ref: S2, refRect: [647, 633, 532, 519],
  notes: 'The skull painter at radius 3..8 (lit tones).',
  bake: () => { const b = new PixelBuf(56, 20, MAT.BONE); let x = 5; for (const r of [3, 4, 5, 6, 7, 8]) { skull(b, x, 8, r, BONE_LIT, { m: MAT.BONE, h: 3 }); x += r * 2 + 4; } b.deriveNormals({ strength: 0.6 }); return b; } });
