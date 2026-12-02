// Ford of Lamps props and NPC bodies (sprites the hub runtime draws). Each piece is registered
// (registerArt) with its locked reference crop, and baked by id + frame.
//   hub.yid   48 x 64   Yid the Mirror: bronze-framed obsidian glass on a stone plinth (S5 #1)
//   hub.wen   18 x 30   Wen the Lampwright: hunched, faded maroon robe, crown of seven lamps (S5 #5)
//   hub.bo    14 x 20   Bo the Counting Child: too-big bone mask, a bead string longer than its body (S5 #2)
//   hub.tsel  20 x 38   Tsel the Ferryman: straw hat, a lantern for a face, poling (S5 #3)   (R4-fix)
//   hub.kaal  40 x 56   Kaal the Smith: four arms, one of stone, leather apron, hammer (S5 #4)   (R4-fix)
//   hub.boat  64 long   Tsel's reed boat with its hanging lantern (S3-hub #9)
//   hub.lampstand, hub.pennant (3 colours x 3 sway frames), hub.mist (tileable wisps)
// Sizes follow WORLD_BIBLE §4 (the sheets compress them). Actors get a 1 px outline one step darker
// than their darkest fill; props get none (LOCK 2). At most 3 ramps each. DOM-free. Owner: HUB (R4).

import { PixelBuf, bulge } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { registerArt, hasArt } from '../../../engine/art/registry.js';
import { fbm, hash2 } from '../../../engine/core/rng.js';
import { R, UNLIT_FAR, box } from './kit.js';
import { lamp } from './struct.js';

const S5 = 'refs/locked/S5.png', S3 = 'refs/locked/S3-hub.png';
const reg = (def) => { if (!hasArt(def.id)) registerArt(def); };

// ------------------------------------------------------------------------------------------ Yid
/** @param {{ frame?: number }} p frame 0-3: the glint slides down the glass */
function yid(p) {
  const W = 56, H = 70, b = new PixelBuf(W, H, MAT.FIXTURE), f = p.frame ?? 0;
  const BR = [R.warm[0], R.warm[2], R.warm[3], R.lamp[2]];                         // bronze: dark, body, worn, lit edge
  const cx = W / 2, top = 2, bot = 62, hw = 22, arch = 22;
  for (let y = top; y < bot; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - cx, ay = y - (top + arch), d = ay < 0 ? Math.hypot(dx, ay) : Math.abs(dx);
    if (d > hw) continue;
    if (d > hw - 4 || y >= bot - 4) {                                              // frame, 4 px: lit outer left edge, dark inner edge
      const e = y >= bot - 4 ? bot - y : hw - d;
      const litSide = dx < 0 || ay < -6;
      b.set(x, y, e < 1 ? (litSide ? BR[3] : BR[1]) : e > 3 ? BR[0] : fbm(7, x, y, 9, 2) > 0.62 ? BR[2] : BR[1], MAT.FIXTURE, 6 - Math.abs(e - 2), 0);
    } else {                                                                       // obsidian: near-black with two soft bands and one moving glint
      const diag = x + y * 0.6 - f * 9;
      let c = R.water[0];
      if (((diag % 64) + 64) % 64 < 12 || (((diag + 30) % 64) + 64) % 64 < 5) c = R.water[1];
      if (((diag % 64) + 64) % 64 >= 4 && ((diag % 64) + 64) % 64 < 6 && y > top + 10 && y < bot - 12) c = R.water[3];
      b.set(x, y, c, MAT.BACKWALL, 1, 0, 0, 0);
    }
  }
  // cloud-scroll feet (S5): a small curled bracket at each lower corner
  const FOOT = ['.##..', '#..#.', '#.##.', '#....', '.####'];
  for (const sx of [-1, 1]) FOOT.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') b.set(Math.round(cx + sx * (hw + 1 + i) - (sx < 0 ? 0 : 1)), bot - 5 + j, j === 0 || i === 0 ? BR[3] : BR[1], MAT.FIXTURE, 7, 0); });
  // stone plinth: edge-on slab with a lit lip
  for (let y = bot; y < H - 1; y++) for (let x = 1; x < W - 1; x++) b.set(x, y, y === bot ? R.mist[1] : (x % 19 === 3 ? R.stone[1] : y > H - 4 ? R.stone[1] : R.stone[2]), MAT.BACKWALL, 5, 0);
  b.deriveNormals({ strength: 0.6 });
  return b;
}

// ------------------------------------------------------------------------------------------ Wen
/** @param {{ frame?: number }} p 4 frames: breath (the head and crown rise 1 px on 1-2), flames flicker */
function wen(p) {
  const W = 22, H = 32, b = new PixelBuf(W, H, MAT.ACTOR_CLOTH), f = (p.frame ?? 0) & 3, up = f === 1 || f === 2 ? 1 : 0;
  const M = R.maroon, SK = [R.warm[2], R.warm[3], R.warm[4]], HAIR = [R.mist[1], R.mist[2], R.mist[3]];
  const feet = H - 2;
  // robe: a hunched bell. The back rises into a hump behind the head; the front falls straight; the hem flares
  const BACK = [8, 6, 5, 4, 4, 3, 3, 3], FRONT = [12, 14, 15, 15, 16, 16, 16, 16];
  for (let y = 11 - up; y <= feet; y++) {
    const k = y - (11 - up), t = k / (feet - 11);
    const backX = k < 8 ? BACK[k] : 3 - (t > 0.8 ? 1 : 0), frontX = k < 8 ? FRONT[k] : 16 + (t > 0.7 ? 1 : 0);
    for (let x = backX; x <= frontX; x++) {
      const u = (x - backX) / Math.max(1, frontX - backX);
      let c = u > 0.7 ? M[3] : u < 0.24 ? M[1] : M[2];                               // lit front, shadowed back
      if (k < 3 && u < 0.6) c = M[2];                                                // the hump catches the moon
      if ((x === 8 || x === 12) && t > 0.45) c = M[1];                               // two long folds
      if (y === feet) c = M[1];
      b.set(x, y, c, MAT.ACTOR_CLOTH, 4 + bulge(u, 4), 0);
    }
  }
  for (let x = 6; x <= 16; x++) b.set(x, 21, x > 13 ? M[2] : M[1], MAT.ACTOR_CLOTH, 7, 0);                 // sash
  // sleeve and hand held in front (she is always counting)
  box(b, 14, 16 - up, 4, 4, M[3], MAT.ACTOR_CLOTH, 8); box(b, 14, 19 - up, 4, 1, M[1], MAT.ACTOR_CLOTH, 8);
  b.set(18, 18 - up, SK[2], MAT.ACTOR_SKIN, 8, 0); b.set(18, 19 - up, SK[1], MAT.ACTOR_SKIN, 8, 0);
  // head, low and thrust forward: grey hair over the crown of the skull and a bun behind, a small lined face
  const hy = 6 - up;
  for (let y = 0; y < 6; y++) for (let x = 11; x <= 16; x++) {
    if ((y === 0 && x === 11) || (y === 5 && (x === 11 || x === 16))) continue;
    const hair = x <= 12 || y === 0;
    b.set(x, hy + y, hair ? (x === 11 ? HAIR[0] : y === 0 ? HAIR[2] : HAIR[1]) : (y === 5 ? SK[1] : x === 16 ? SK[2] : SK[2]), hair ? MAT.ACTOR : MAT.ACTOR_SKIN, 7 + (x > 13 ? 1 : 0), 0);
  }
  b.set(10, hy + 2, HAIR[1], MAT.ACTOR, 6, 0); b.set(10, hy + 3, HAIR[1], MAT.ACTOR, 6, 0); b.set(9, hy + 3, HAIR[0], MAT.ACTOR, 6, 0);   // bun
  b.set(15, hy + 2, R.warm[0], MAT.ACTOR_SKIN, 8, 0);                                             // closed eye
  b.set(17, hy + 3, SK[2], MAT.ACTOR_SKIN, 8, 0);                                                 // nose
  b.set(15, hy + 4, SK[0], MAT.ACTOR_SKIN, 8, 0); b.set(16, hy + 4, SK[0], MAT.ACTOR_SKIN, 8, 0); // mouth line
  b.deriveNormals({ strength: 0.8 });
  b.outline(M[0]);
  // crown of seven lamps: a brass ring seen edge-on, four cups in front and three behind (one px higher,
  // dimmer), so it reads as a ring and not a comb. Drawn after the outline: flames are emitters
  const cy = hy - 1;
  for (let x = 9; x <= 18; x++) b.set(x, cy, x % 3 === 0 ? R.lamp[1] : R.lamp[2], MAT.ACTOR_METAL, 9, 0);
  for (let i = 0; i < 7; i++) {
    const front = i % 2 === 0, x = 9 + Math.round(i * 1.5), yb = cy - (front ? 1 : 2), tall = hash2(f * 7 + 3, i) % 3;
    b.set(x, yb, front ? R.lamp[2] : R.lamp[1], MAT.ACTOR_METAL, 9, 30);
    b.set(x, yb - 1, front ? (tall === 0 ? R.lamp[3] : R.lamp[4]) : R.lamp[3], MAT.FLAME, 9, front ? 255 : 200, 0, 0);
    if (front && tall === 2) b.set(x, yb - 2, R.lamp[3], MAT.FLAME, 9, 220, 0, 0);
  }
  return b;
}

// ------------------------------------------------------------------------------------------ Bo
/** @param {{ frame?: number }} p 3 frames: the mask tilts, one bright bead travels down the string */
function bo(p) {
  const W = 30, H = 24, b = new PixelBuf(W, H, MAT.ACTOR_CLOTH), f = (p.frame ?? 0) % 3;
  const INK = R.ink, BN = R.bone, ox = 15, feet = H - 2;                                  // body column starts at ox; beads trail to the left
  // seated on the rim: tunic, dangling legs
  for (let y = 10; y <= 16; y++) for (let x = 3; x <= 9; x++) { if (y === 10 && (x === 3 || x === 9)) continue; b.set(ox + x, y, x > 6 ? INK[3] : INK[2], MAT.ACTOR_CLOTH, 4 + bulge((x - 3) / 6, 3), 0); }
  for (const lx of [5, 8]) { for (let y = 17; y <= feet - 1; y++) b.set(ox + lx, y, y === 17 ? INK[2] : BN[0], y === 17 ? MAT.ACTOR_CLOTH : MAT.ACTOR_SKIN, 4, 0); b.set(ox + lx, feet, INK[1], MAT.ACTOR, 4, 0); b.set(ox + lx + 1, feet, INK[1], MAT.ACTOR, 4, 0); }
  b.set(ox + 3, 13, BN[0], MAT.ACTOR_SKIN, 5, 0); b.set(ox + 2, 14, BN[0], MAT.ACTOR_SKIN, 5, 0);   // the hand that counts
  // the too-big bone mask: a flat disc wider than the body, one dark eye-hole, tilting with the frame
  const mx = ox + 6 + (f === 1 ? 1 : 0), my = 5;
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    const d = Math.hypot(x, y * 1.02);
    if (d > 5.4) continue;
    b.set(mx + x, my + y, d > 4.4 ? BN[0] : (x < -1 && y < 2) || d < 2.6 ? BN[2] : BN[1], MAT.ACTOR_SKIN, 6 + (5.4 - d) * 0.5, 0);
  }
  box(b, mx, my - 1, 2, 2, INK[0], MAT.ACTOR, 6);
  b.deriveNormals({ strength: 0.8 });
  b.outline(INK[0]);
  // the counting beads: from the hand down to the stone and away along it (longer than Bo is tall)
  const path = [];
  for (let k = 0; k < 6; k++) path.push([ox + 2 - (k > 2 ? 1 : 0), 15 + k]);
  for (let k = 0; k < 16; k++) path.push([ox + 1 - k, feet + (k % 5 === 2 ? -1 : 0)]);
  path.forEach(([x, y], i) => { if (i % 2 === 0) b.set(x, y, i === ((f * 4 + 2) % path.length & ~1) ? R.lamp[3] : i % 4 === 0 ? R.lamp[1] : R.warm[3], MAT.ACTOR, 3, 0); });
  return b;
}

// ------------------------------------------------------------------------------------------ boat
function boat() {
  const W = 72, H = 34, b = new PixelBuf(W, H, MAT.BACKWALL), WD = R.wood, base = H - 3;
  // reed hull: a shallow crescent with upswept ends (prow at the right), lashed every 9 px
  for (let x = 2; x < W - 2; x++) {
    const t = (x - 2) / (W - 5), rise = Math.round(Math.pow(Math.abs(t - 0.48) * 2, 2.6) * 9), top = base - 7 - rise, bot = base - Math.round(Math.pow(Math.abs(t - 0.5) * 2, 3) * 6);
    for (let y = top; y <= bot; y++) {
      const k = y - top, lash = x % 9 === 4;
      b.set(x, y, k === 0 ? WD[3] : lash ? WD[0] : k === 1 || (k === 4 && x % 3) ? WD[2] : k >= bot - top ? WD[0] : WD[1], MAT.BACKWALL, 5 - k * 0.3, 0);
    }
  }
  // stern post with a hook arm and the hanging lantern (its light is the runtime's)
  for (let y = 4; y < base - 10; y++) b.set(8, y, y % 6 === 0 ? WD[1] : WD[2], MAT.BACKWALL, 6, 0);
  for (let x = 8; x <= 13; x++) b.set(x, 4, WD[2], MAT.BACKWALL, 6, 0);
  b.set(13, 5, R.iron[1], MAT.FIXTURE, 6, 0); b.set(13, 6, R.iron[1], MAT.FIXTURE, 6, 0);
  for (let y = 7; y <= 13; y++) for (let x = 11; x <= 15; x++) {
    const edge = y === 7 || y === 13 || x === 11 || x === 15;
    b.set(x, y, edge ? (y === 7 ? R.lamp[1] : R.lamp[0]) : (x === 13 && y > 8 && y < 12 ? R.lamp[4] : R.lamp[3]), edge ? MAT.FIXTURE : MAT.LAMP, 7, edge ? 0 : (x === 13 ? 255 : 200), 0, 0);
  }
  // (R4-fix) the pole that lay along the thwarts is in Tsel's hands now
  b.deriveNormals({ strength: 0.5 });
  return b;
}

// ------------------------------------------------------------------------------------------ small pieces
function lampstand(p) {
  const b = new PixelBuf(11, 24, MAT.BACKWALL), ST = R.stone;
  for (let y = 9; y < 24; y++) { const hw = y > 20 ? 4 : y < 12 ? 3 : 2; for (let x = -hw; x <= hw; x++) b.set(5 + x, y, y === 9 || y === 21 ? R.mist[1] : x < 0 ? ST[3] : x === hw ? ST[1] : ST[2], MAT.BACKWALL, 5, 0); }
  lamp(b, 5, 9, p.lit ?? true, 1);
  b.deriveNormals({ strength: 0.6 });
  return b;
}

/**
 * Prayer pennant, 8 x 13 with a 3 px ragged hem and a 3 x 3 invented mark (R4-fix X6: the flags read as dots; S3-hub
 * #3 gives about 9 x 13). colour 0-2 (two faded maroons, one moon-bleached slate), sway 0-2 (hang, lean left, lean right).
 */
function pennant(p) {
  const b = new PixelBuf(12, 14, MAT.CLOTH), col = p.colour ?? 0, sway = p.sway ?? 0;
  const C = col === 0 ? [R.maroon[1], R.maroon[2], R.maroon[3]] : col === 1 ? [R.maroon[0], R.maroon[1], R.maroon[2]] : [R.mist[0], R.mist[1], R.mist[2]];
  const mark = col === 2 ? R.maroon[1] : R.lamp[1];
  const HEM = [13, 11, 12, 10, 13, 11, 12, 10];                                         // length of each column: a torn zigzag
  for (let x = 0; x < 8; x++) for (let y = 0; y < HEM[(x + col) % 8]; y++) {
    const sh = sway === 0 ? 0 : Math.round((y / 12) ** 1.5 * 2) * (sway === 1 ? -1 : 1);
    let c = x === 0 ? C[2] : x >= 6 ? C[0] : C[1];
    if (y === 0) c = C[0];
    if (y >= 10 && x !== 0) c = C[0];                                                    // the hem darkens
    // invented geometric mark: a 3 x 3 ring over a bar (never a real script, WORLD_BIBLE §13)
    if (y >= 3 && y <= 5 && x >= 3 && x <= 5 && !(x === 4 && y === 4)) c = mark;
    if (y === 7 && x >= 2 && x <= 6) c = mark;
    b.set(2 + x + sh, y, c, MAT.CLOTH, 2 + (x < 3 ? 1 : 0), 0);
  }
  b.deriveNormals({ strength: 0.4 });
  return b;
}

// ------------------------------------------------------------------------------------------ Tsel
/**
 * Tsel the Ferryman, 20 x 38 (S5 #3): a wide straw hat, a small lantern where his face should be, a dark tunic and
 * knee breeches, both hands on a pole taller than he is. He stands in the reed boat (hub runtime). 3 frames: the
 * lantern face gutters, the pole hand shifts 1 px.
 * @param {{ frame?: number }} p
 */
function tsel(p) {
  const W = 30, H = 46, b = new PixelBuf(W, H, MAT.ACTOR_CLOTH), f = (p.frame ?? 0) % 3, cx = 15, top = 8, feet = H - 2;
  const TU = [R.stone[1], R.stone[2], R.stone[3]], SK = [R.warm[2], R.warm[3]], HAT = [R.wood[1], R.wood[2], R.wood[3]];
  // legs: bare shins under knee breeches, a wide stance
  for (const [lx, dir] of [[cx - 3, -1], [cx + 2, 1]]) {
    for (let y = feet - 12; y <= feet; y++) { const k = y - (feet - 12), x = lx + Math.round(dir * k * 0.12); b.set(x, y, k < 6 ? TU[1] : SK[0], k < 6 ? MAT.ACTOR_CLOTH : MAT.ACTOR_SKIN, 4, 0); b.set(x + 1, y, k < 6 ? TU[0] : SK[0], k < 6 ? MAT.ACTOR_CLOTH : MAT.ACTOR_SKIN, 4, 0); }
    b.set(lx + Math.round(dir * 1.5) + (dir > 0 ? 2 : -1), feet, SK[0], MAT.ACTOR_SKIN, 4, 0);
  }
  // tunic: a loose bell from the shoulders to the hips, lit on the lantern side (front)
  for (let y = top + 9; y <= feet - 12; y++) {
    const k = y - (top + 9), hw = 3 + Math.min(2, k * 0.4);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) b.set(x, y, x > cx + 1 ? TU[2] : x < cx - 2 ? TU[0] : TU[1], MAT.ACTOR_CLOTH, 5 + bulge((x - cx + hw) / (2 * hw), 3), 0);
  }
  for (let x = cx - 4; x <= cx + 4; x++) b.set(x, top + 16, TU[0], MAT.ACTOR_CLOTH, 6, 0);                    // sash
  // the lantern face: a paper box that glows from inside (emitter), a dark collar under it
  for (let y = 0; y < 7; y++) for (let x = -3; x <= 2; x++) {
    const edge = y === 0 || y === 6 || x === -3 || x === 2, gut = f === 1 && y === 4;
    b.set(cx + x, top + 2 + y, edge ? R.lamp[1] : gut ? R.lamp[2] : (y < 3 ? R.lamp[4] : R.lamp[3]), edge ? MAT.ACTOR_METAL : MAT.LAMP, 7, edge ? 0 : gut ? 150 : 235, 0, 0);
  }
  b.set(cx - 1, top + 9, TU[0], MAT.ACTOR_CLOTH, 6, 0); b.set(cx, top + 9, TU[0], MAT.ACTOR_CLOTH, 6, 0);
  // arms: both reach forward-down to the pole
  const hy = top + 14 + (f === 2 ? 1 : 0);
  for (let k = 0; k < 6; k++) { b.set(cx + 3 + k, top + 11 + Math.round(k * 0.5), TU[2], MAT.ACTOR_CLOTH, 7, 0); b.set(cx + 2 + k, top + 15 + Math.round(k * 0.35), TU[1], MAT.ACTOR_CLOTH, 7, 0); }
  b.set(cx + 9, hy, SK[1], MAT.ACTOR_SKIN, 8, 0); b.set(cx + 8, hy + 4, SK[1], MAT.ACTOR_SKIN, 8, 0);
  // the straw hat: a wide shallow cone, lit on its upper left, a dark brim line
  for (let y = 0; y < 5; y++) { const hw = 2 + y * 2 + (y === 4 ? 1 : 0); for (let x = -hw; x <= hw; x++) b.set(cx - 1 + x, top - 3 + y, y === 4 ? HAT[0] : x < -hw * 0.3 ? HAT[2] : (x + y) % 4 === 0 ? HAT[0] : HAT[1], MAT.ACTOR_CLOTH, 8, 0); }
  b.deriveNormals({ strength: 0.8 });
  b.outline(R.stone[0]);
  // the pole: one clean line from above his hat down past the boat's rim (drawn after the outline: a weapon line)
  for (let y = 0; y < H; y++) { const x = Math.round(cx + 3 + (y / H) * 9); b.set(x, y, y % 11 === 5 ? R.wood[1] : R.wood[2], MAT.ACTOR, 9, 0); }
  return b;
}

// ------------------------------------------------------------------------------------------ Kaal
/**
 * Kaal the Smith, 40 x 56 (S5 #4): a four-armed asura, slate-skinned, one arm of cracked stone, a leather apron
 * freckled with embers, a hammer over the shoulder and tongs low in the stone hand. He faces the forge (right) and
 * is lit from below by it (the runtime gives him the forge rim; the apron's ember specks are his only emitters).
 * 4 frames: breath (shoulders rise 1 px), the hammer hand tightens.
 * @param {{ frame?: number }} p
 */
function kaal(p) {
  const W = 46, H = 60, b = new PixelBuf(W, H, MAT.ACTOR_SKIN), f = (p.frame ?? 0) & 3, up = f === 1 || f === 2 ? 1 : 0;
  const SK = [R.mist[0], R.mist[1], R.mist[2], R.mist[3]], AP = [R.wood[0], R.wood[1], R.wood[2], R.wood[3]], ST = [R.stone[1], R.stone[2], R.stone[3], R.stone[4]];
  const feet = H - 2, hipY = feet - 20, shY = hipY - 22 - up, cx = 22;
  const skin = (x, y, t, hh = 5) => b.set(x, y, SK[Math.max(0, Math.min(3, t))], MAT.ACTOR_SKIN, hh, 0);
  // legs: thick, planted wide; dark breeches to the knee, wrapped shins, broad bare feet
  for (const [lx, dir] of [[cx - 8, -1], [cx + 3, 1]]) {
    for (let y = hipY; y <= feet; y++) {
      const k = y - hipY, wv = k < 10 ? 6 : 5;
      for (let x = 0; x < wv; x++) { const xx = lx + x + Math.round(dir * k * 0.08); if (k < 11) b.set(xx, y, x === 0 ? ST[1] : x > 3 ? ST[0] : ST[0], MAT.ACTOR_CLOTH, 4, 0); else skin(xx, y, x < 2 ? 2 : x > 3 ? 0 : 1, 4); }
    }
    for (let x = -1; x < 7; x++) skin(lx + x + (dir > 0 ? 1 : -1), feet, x < 3 ? 1 : 0, 4);
  }
  // torso: a wide slab leaning a little forward, deep chest
  for (let y = shY; y < hipY + 2; y++) {
    const k = (y - shY) / (hipY - shY), hw = 10 - k * 2.5, lean = Math.round((1 - k) * 2);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) { const u = (x - (cx - hw)) / (2 * hw); skin(x + lean, y, u > 0.72 ? 2 : u < 0.2 ? 0 : 1, 5 + bulge(u, 4)); }
  }
  // leather apron: bib from the chest, skirt to the knees, straps over both shoulders; ember specks low on the skirt
  for (let y = shY + 6; y <= hipY + 12; y++) {
    const k = y - (shY + 6), bib = y < hipY - 4, hw = bib ? 5 : 7 + Math.min(2, (y - hipY) * 0.2), ox = bib ? 3 : 2;
    for (let x = Math.round(cx + ox - hw); x <= Math.round(cx + ox + hw); x++) {
      const u = (x - (cx + ox - hw)) / (2 * hw);
      let c = u > 0.75 ? AP[3] : u < 0.18 ? AP[0] : AP[1 + ((k + x) % 9 === 0 ? 1 : 0)];
      if (y === hipY + 12) c = AP[0];
      b.set(x, y, c, MAT.ACTOR_CLOTH, 7, 0);
    }
  }
  for (let k = 0; k < 7; k++) { b.set(cx - 2 + k, shY + 6 - k, AP[2], MAT.ACTOR_CLOTH, 7, 0); b.set(cx + 7 - Math.round(k * 0.4), shY + 6 - k, AP[1], MAT.ACTOR_CLOTH, 7, 0); }
  for (let x = cx - 6; x <= cx + 10; x++) b.set(x, hipY - 4, AP[0], MAT.ACTOR_CLOTH, 8, 0);                        // belt
  // head: heavy brow, jaw thrust forward, no hair; set low between the shoulders
  const hx = cx + 4, hy = shY - 9;
  for (let y = 0; y < 10; y++) for (let x = -4; x <= 4; x++) {
    if ((y === 0 && Math.abs(x) > 1) || (y === 1 && Math.abs(x) > 3) || (y === 9 && (x < -1 || x > 3)) || (y > 6 && x < -2) || (y === 8 && x < 0)) continue;
    skin(hx + x, hy + y, x > 2 ? 3 : x < -2 ? 0 : y < 3 ? 2 : 1, 7);
  }
  skin(hx - 4, hy + 4, 0, 7); skin(hx - 4, hy + 5, 1, 7);                                                                // ear
  for (let x = -2; x <= 3; x++) skin(hx + x, hy - 1, x < 1 ? 1 : 2, 7);                                                   // the top-knot ridge of an asura's skull
  skin(hx, hy - 2, 2, 7); skin(hx + 1, hy - 2, 2, 7);
  b.set(hx + 2, hy + 4, R.stone[0], MAT.ACTOR_SKIN, 7, 0); b.set(hx + 3, hy + 4, R.stone[0], MAT.ACTOR_SKIN, 7, 0);   // the eye under the brow
  for (let x = 1; x <= 4; x++) skin(hx + x, hy + 3, 0, 8);                                                               // brow ridge
  b.set(hx + 5, hy + 5, SK[2], MAT.ACTOR_SKIN, 7, 0); b.set(hx + 5, hy + 6, SK[1], MAT.ACTOR_SKIN, 7, 0);                 // nose
  for (let x = 2; x <= 4; x++) b.set(hx + x, hy + 8, SK[0], MAT.ACTOR_SKIN, 7, 0);                                        // mouth line
  // arm 1 (upper, flesh): raised, holding the hammer across the shoulder
  for (let k = 0; k < 9; k++) for (let j = 0; j < 4; j++) skin(cx - 7 - Math.round(k * 0.45) + j, shY + 2 - k + up, j === 0 ? 0 : j === 3 ? 2 : 1, 8);
  for (let k = 0; k < 8; k++) for (let j = 0; j < 4; j++) skin(cx - 10 + k + (j >> 1), shY - 8 - Math.round(k * 0.35) + j + up, j === 0 ? 2 : j === 3 ? 0 : 1, 8);
  // arm 2 (lower rear, flesh): hangs behind the apron
  for (let k = 0; k < 14; k++) for (let j = 0; j < 3; j++) skin(cx - 11 + j - (k > 8 ? 1 : 0), shY + 6 + k, j === 0 ? 0 : 1, 4);
  // arm 3 (upper front, flesh): bent, fist at the chest strap
  for (let k = 0; k < 8; k++) for (let j = 0; j < 4; j++) skin(cx + 9 + j + Math.round(k * 0.3), shY + 2 + k, j > 2 ? 3 : j === 0 ? 1 : 2, 9);
  for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) skin(cx + 11 - k + (j >> 1), shY + 10 + (j >> 1) + Math.round(k * 0.2), j > 1 ? 1 : 2, 9);
  // arm 4 (lower front): STONE, cracked, hanging to the thigh with the tongs
  for (let k = 0; k < 20; k++) for (let j = 0; j < 5; j++) {
    const x = cx + 12 + j + Math.round(Math.sin(k * 0.16) * 2), y = shY + 9 + k;
    b.set(x, y, (k === 6 || k === 13) && j > 0 ? ST[0] : (j + k * 2) % 7 === 0 ? ST[0] : j > 3 ? ST[3] : j === 0 ? ST[0] : ST[2], MAT.STONE, 9, 0);
  }
  for (let k = 0; k < 5; k++) for (let j = 0; j < 5; j++) b.set(cx + 13 + j, shY + 29 + k, j > 3 ? ST[3] : k === 4 ? ST[0] : ST[2], MAT.STONE, 9, 0);   // stone fist
  b.deriveNormals({ strength: 0.9 });
  b.outline(R.stone[0]);
  // the hammer over the rear shoulder: one weapon line, clearly in hand (LOCK 6.5)
  for (let k = 0; k < 20; k++) { const x = cx - 16 + k, y = shY - 9 - Math.round(k * 0.36) + up; b.set(x, y, R.wood[2], MAT.ACTOR, 9, 0); b.set(x, y + 1, R.wood[1], MAT.ACTOR, 9, 0); }
  for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) b.set(cx + 3 + x, shY - 21 + y + up, x === 0 ? R.iron[3] : y === 0 ? R.iron[2] : x === 5 || y === 8 ? R.iron[0] : R.iron[1], MAT.ACTOR_METAL, 10, 0);
  // tongs in the stone hand, pointing at the forge
  for (let k = 0; k < 14; k++) { b.set(cx + 17 + k, shY + 31 + (k > 9 ? -1 : 0), R.iron[2], MAT.ACTOR_METAL, 10, 0); if (k > 2) b.set(cx + 17 + k, shY + 33 + (k > 9 ? 1 : 0), R.iron[1], MAT.ACTOR_METAL, 10, 0); }
  // ember specks on the apron skirt (emitters): a few, never a texture
  for (const [ex, ey, hot] of [[cx - 2, hipY + 8, 1], [cx + 3, hipY + 5, 0], [cx + 7, hipY + 9, 1], [cx + 1, hipY + 10, 0], [cx + 9, hipY + 3, 0]]) b.set(ex, ey, hot ? R.ember[3] : R.ember[2], MAT.LAMP, 8, hot ? 220 : 150, 0, 0);
  return b;
}

/** Tileable mist wisps, 320 x 26: flat pale clusters with open air between them (no alpha, no dither). */
function mist(p) {
  const W = 320, H = 18, b = new PixelBuf(W, H, UNLIT_FAR), seed = 0x3157 + (p.variant ?? 0) * 77;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // periodic in x: blend two noise reads so the strip wraps
    const t = x / W, n = fbm(seed, x * 0.3, y * 2.6, 30, 3) * (1 - t) + fbm(seed, (x - W) * 0.3, y * 2.6, 30, 3) * t;
    const env = Math.sin(((y + 0.5) / H) * Math.PI);                                           // thin at the top and bottom
    const v = n * (0.5 + 0.5 * env);
    // long flat wisps in ONE tone with a paler top edge: soft, never rocky
    if (v > 0.53) { const above = fbm(seed, x * 0.3, (y - 1) * 2.6, 30, 3) * (1 - t) + fbm(seed, (x - W) * 0.3, (y - 1) * 2.6, 30, 3) * t; b.set(x, y, above * (0.5 + 0.5 * Math.sin(((y - 0.5) / H) * Math.PI)) <= 0.53 && v > 0.56 ? R.mist[2] : R.mist[1], UNLIT_FAR, 0, 0); }
  }
  return b;
}

reg({ id: 'hub.yid', kind: 'actor', size: { w: 56, h: 70 }, anchor: { x: 28, y: 69 }, params: { frame: 0 }, variants: [{ frame: 0 }, { frame: 2 }], ref: S5, refRect: [91, 349, 368, 902], notes: 'Yid the Mirror, 48 x 64 + plinth. Match: arched bronze frame, cloud-scroll feet, obsidian glass with a diagonal glint.', bake: yid });
reg({ id: 'hub.wen', kind: 'actor', size: { w: 22, h: 32 }, anchor: { x: 11, y: 30 }, params: { frame: 0 }, variants: [{ frame: 0 }, { frame: 1 }, { frame: 2 }, { frame: 3 }], ref: S5, refRect: [2258, 613, 379, 638], notes: 'Wen, 18 x 30, authored facing right (S5 is mirrored). Seven lamps on the crown (the sheet shows five).', bake: wen });
reg({ id: 'hub.bo', kind: 'actor', size: { w: 30, h: 24 }, anchor: { x: 21, y: 22 }, params: { frame: 0 }, variants: [{ frame: 0 }, { frame: 1 }, { frame: 2 }], ref: S5, refRect: [511, 877, 361, 374], notes: 'Bo, 14 x 20 seated + the bead string trailing left.', bake: bo });
reg({ id: 'hub.boat', kind: 'prop', size: { w: 72, h: 34 }, anchor: { x: 36, y: 31 }, variants: [{}], ref: S3, refRect: [2201, 718, 494, 263], notes: 'Tsel\'s reed boat, 64 px hull, lantern on the stern post.', bake: boat });
reg({ id: 'hub.lampstand', kind: 'prop', size: { w: 11, h: 24 }, anchor: { x: 5, y: 23 }, params: { lit: true }, variants: [{ lit: true }, { lit: false }], ref: S3, refRect: [86, 809, 87, 172], notes: 'Butter lamp (8 px) on a stone pedestal.', bake: lampstand });
reg({ id: 'hub.pennant', kind: 'prop', size: { w: 12, h: 14 }, params: { colour: 0, sway: 0 }, variants: [{ colour: 0, sway: 0 }, { colour: 1, sway: 1 }, { colour: 2, sway: 2 }], ref: S3, refRect: [372, 688, 557, 293], notes: 'One prayer pennant with an invented mark.', bake: pennant });
reg({ id: 'hub.tsel', kind: 'actor', size: { w: 30, h: 46 }, anchor: { x: 15, y: 44 }, params: { frame: 0 }, variants: [{ frame: 0 }, { frame: 1 }, { frame: 2 }], ref: S5, refRect: [940, 521, 672, 737], notes: 'Tsel the Ferryman, 20 x 38 + his pole (R4-fix X1). Straw hat, lantern for a face, both hands on the pole.', bake: tsel });
reg({ id: 'hub.kaal', kind: 'actor', size: { w: 46, h: 60 }, anchor: { x: 22, y: 58 }, params: { frame: 0 }, variants: [{ frame: 0 }, { frame: 1 }, { frame: 2 }, { frame: 3 }], ref: S5, refRect: [1599, 326, 529, 926], notes: 'Kaal the Smith, 40 x 56 (R4-fix X1). Four arms, the lower front one of cracked stone; leather apron with ember specks; hammer over the shoulder, tongs low.', bake: kaal });
reg({ id: 'hub.mist', kind: 'fx', size: { w: 320, h: 26 }, params: { variant: 0 }, variants: [{ variant: 0 }], notes: 'Tileable mist band (WORLD_BIBLE §4: 1.5 tiles, drifting 4 px/s).', bake: mist });

export const HUB_ART = Object.freeze(['hub.yid', 'hub.wen', 'hub.bo', 'hub.tsel', 'hub.kaal', 'hub.boat', 'hub.lampstand', 'hub.pennant', 'hub.mist']);
