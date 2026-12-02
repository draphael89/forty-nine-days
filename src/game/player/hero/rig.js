// The Nameless: the real 32 px hero rig 'hero.v2' (D7, D10, LOCK 6.3). DOM-free.
// Owner: HERO ANIMATOR + RIGGER (R4).
//
// References (refs/locked): S4a view 3 (side profile: proportions, hood, mask, cloak), S4b (poses),
// S4c (run), S4d #7 (ferry pole, iron ferrule). Hexes come from DESIGN_LOCK palettes.hero only.
//
// Read at 1x, back to front:
//   far arm, far leg (one ink step darker)        scarf streamer (verlet chain, simulated)
//   torso (dark inner body)                       near leg
//   cloak: a polygon whose corners are joints; the hem corners ride the rig's lag springs, so the
//          A-line triangle streams back in a run, lifts in a fall and swings through on a turn
//   scarf band, hood (+ a lagging tip), bone mask with one cyan slit (profile), heart-light stamp
//   ferry pole (wood shaft, iron-shod ferrule at the striking end), near arm, far glove on the pole
//
// The skeleton keeps every joint name and bone length of the R3 mannequin 'humanoid.v1'
// (src/engine/anim/hero.js), so tools/motion drafts load on it; it adds the pole, the far-hand
// socket and the cloak / hood corners. Ground pivot = feet; the fill ends 1 px above the pivot row
// and the outline's bottom row sits on it. Figure: 32 px from the outline under the boots to the
// outline over the hood, 14 px wide at the hem (DESIGN_LOCK player.size_px).
//
// Ramps: ink, bone, soul-cyan for the body (LOCK 1.6: three ramps + emissive); the pole carries
// its own two (ferry_wood, implement_iron) as a held implement.

import { MAT } from '../../../engine/art/materials.js';
import { rampAt, HERO_OUTLINE } from '../../../engine/art/palette.js';
import { defineStamp } from '../../../engine/art/kit.js';

const bone = (i) => rampAt('hero.hero_bone', i), cyan = (i) => rampAt('hero.soul_cyan', i), ink = (i) => rampAt('hero.hero_ink', i);

/**
 * Bone mask in profile: 3 x 6, one soul-cyan slit (#7ff6ff, D10) set back from the brow.
 * R4-fix (style-hub): 12 px of the palest bone #e9e0c9 (was 8), and an emissive FLOOR (MASK_E) so the mask
 * holds its own value in a dark room: LOCK 6.4 wants the mask among the brightest things in the frame.
 * 0.1 = a floor of about 0.22 of its paint (the light pass adds emissive x 2.2); at 0.22 the mask bleached to
 * white under the street's lanterns. The renderer's hero light clamp (look.heroLo) skips emissive pixels.
 */
export const MASK_E = 0.1;
const MASK = defineStamp([
  '.BB',
  'BBB',
  'bEB',
  'BBB',
  'bBB',
  '.bB',
], {
  B: { c: bone(2), h: 3, e: MASK_E, m: MAT.ACTOR_SKIN, n: [0.35, -0.2] },
  b: { c: bone(1), h: 2, e: MASK_E, m: MAT.ACTOR_SKIN, n: [0.1, 0.1] },
  E: { c: cyan(3), h: 3, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
});
/** The same mask with the eye shut (stillness, death): the slit is a bone-shadow line. No floor: the light is going out. */
const MASK_SHUT = defineStamp(['.BB', 'BBB', 'bsB', 'BBB', 'bBB', '.bB'], {
  B: { c: bone(2), h: 3, e: MASK_E * 0.5, m: MAT.ACTOR_SKIN, n: [0.35, -0.2] },
  b: { c: bone(1), h: 2, e: MASK_E * 0.5, m: MAT.ACTOR_SKIN, n: [0.1, 0.1] },
  s: { c: bone(0), h: 1, m: MAT.ACTOR_SKIN, n: [-0.2, 0.3] },
});

/** Scarf wrapped at the neck: 7 x 2, base #2fd3e0 with a #7ff6ff ridge (D10). */
const BAND = defineStamp([
  'a22332.',
  '.a2222a',
], {
  3: { c: cyan(3), h: 2, e: 0.55, m: MAT.ACTOR_EMISSIVE, n: [0, -0.3] },
  2: { c: cyan(2), h: 2, e: 0.45, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
  a: { c: cyan(1), h: 1, e: 0.3, m: MAT.ACTOR_EMISSIVE, n: [0, 0.3] },
});

/** Heart-light through the cloak gap: #2fd3e0 with a #7ff6ff core (D10). R4-fix: a full 2 x 2, drawn over the arms.
 *  R5 (fresh observer M1, S4b: a heart shape, not a dot): 3 x 3, two lobes over a point. */
const HEART = defineStamp([
  'c.c',
  'cCc',
  '.c.',
], {
  C: { c: cyan(3), h: 2, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
  c: { c: cyan(2), h: 2, e: 0.9, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
});

/** Far-hand glove drawn ON the pole (two-handed poses), so the grip always closes. */
const GLOVE = defineStamp(['gg', 'gg'], { g: { c: ink(1), h: 2, m: MAT.ACTOR_CLOTH, n: [0, 0] } });

/** Soul-light gathered in the casting hand. */
const GLOW = defineStamp(['cC', 'Cc'], { C: { c: cyan(3), h: 2, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] }, c: { c: cyan(2), h: 2, e: 0.8, m: MAT.ACTOR_EMISSIVE, n: [0, 0] } });

/** Pole length and where the near hand grips it (from the butt), px. Reach 44 px (DESIGN_LOCK weapons.ferry_pole). */
export const POLE = Object.freeze({ length: 38, grip: 13, ferrule: 5 });

/**
 * R4-fix (characters critic 2): the two fill inks tell the PARTS apart, they are no longer spent on fold
 * stripes. Hood, arms, legs and inner body sit on #1a1626; the cloak is one calm #2a2438 panel with one fold;
 * #3e3650 appears only as the lit top edge (`rimTop`, rig.js).
 * Cloak: u back -> front, t top -> hem.
 */
function cloakTone(u, t) {
  if (u > 0.8) return -1;                                    // the front opening: the dark inner body
  if (t > 0.42 && u > 0.4 && u < 0.5) return -1;             // one fold, from the shoulder blade down to the hem
  return 0;
}
/** Hood: one near-black mass. */
const hoodTone = () => 0;
/** R5: the lining dims away from the heart (soul_cyan 1 over the upper 40%, 0 below). */
const liningTone = (u, t) => (t < 0.4 ? 0 : -1);
/** Pole shaft: darker toward the butt, one lighter stretch above the grip. */
const shaftTone = (u, t) => (t < 0.2 ? -1 : t > 0.55 && t < 0.8 ? 1 : 0);
/** R5: the emissive lit back / top edge (engine rig.js `rimBack`): hero_ink 3 at e 0.32 (= light 0.7 in the light pass). */
export const EDGE_RIM = Object.freeze({ idx: 3, e: 0.32 });


// ---- R5: the masks as worn (S4d #1-6), drawn OVER the bone mask, which keeps the face and the slit -------------
// Overlay grid 8 x 11, locked to the bone mask (same `at`, nudged 3 px back and 4 px up, engine rig.js `nudge`): the
// bone mask sits in cols 3-5, rows 4-9 (slit at col 4, row 6). LOCK 6.3: the hood keeps no animal features; these are
// on the MASK. Hues: hero_bone / implement_iron / ferry_wood, the lamp's flame on ui.light_earth_yellow / fire_red.
const fire = (i) => rampAt('ui.light_fire_red', i), gold = (i) => rampAt('ui.light_earth_yellow', i), iron = (i) => rampAt('hero.implement_iron', i), wood = (i) => rampAt('hero.ferry_wood', i);
const MK = {
  B: { c: bone(2), h: 3, e: MASK_E, m: MAT.ACTOR_SKIN, n: [0.35, -0.2] },
  b: { c: bone(1), h: 2, e: MASK_E, m: MAT.ACTOR_SKIN, n: [0.1, 0.1] },
  o: { c: bone(0), h: 2, m: MAT.ACTOR_SKIN, n: [0, 0.3] },
  E: { c: cyan(3), h: 3, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
  H: { c: iron(3), h: 4, m: MAT.ACTOR_METAL, n: [0.2, -0.5] },
  h: { c: iron(2), h: 3, m: MAT.ACTOR_METAL, n: [-0.2, 0.2] },
  k: { c: bone(0), h: 2, m: MAT.ACTOR_SKIN, n: [0, 0.4] },
  w: { c: wood(3), h: 3, m: MAT.ACTOR, n: [0, -0.4] },
  F: { c: gold(2), h: 4, e: 1, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
  f: { c: fire(2), h: 4, e: 0.85, m: MAT.ACTOR_EMISSIVE, n: [0, 0] },
  D: { c: ink(0), h: 2, m: MAT.ACTOR_SKIN, n: [0, 0] },
  P: { c: bone(1), h: 4, m: MAT.ACTOR_SKIN, n: [0.2, -0.5] },   // horn / beak, lit
  p: { c: bone(0), h: 3, m: MAT.ACTOR_SKIN, n: [-0.2, 0.2] },   // horn / beak, shade
};
/** grid rows 0-10 of each worn mask (the bone mask under it shows wherever a row has '.') */
export const MASK_ART = Object.freeze({
  // Ox: two horns curling up off the brow, a long pale muzzle with a dark nostril (S4d #1)
  ox: ['.p....p.', '.pp..pp.', '..pPPp..', '...PP...', '........', '........', '......BB', '.....BBo', '.....bBB', '....bbb.', '........'],
  // Lamp-Bearer: a small iron bowl on the brow with a flame (S4d #2); the flame is emissive
  lamp: ['......f.', '.....fF.', '.....fF.', '....hhhh', '.....hh.', '........', '........', '........', '........', '........', '........'],
  // Monkey: a heavy brow, a round muzzle with a mouth line (S4d #3; "keep it minimal", INDEX)
  monkey: ['........', '........', '........', '...BBB..', '...bBBB.', '........', '........', '.....BBB', '.....BkB', '....bBB.', '........'],
  // Hawk: a hooked beak of horn over the jaw (S4d #4)
  hawk: ['........', '........', '........', '........', '........', '......p.', '.....pPP', '.....ppP', '.....p.P', '.......p', '........'],
  // Closed Lotus: three bone petals closing over the face, no slit (S4d #5)
  lotus: ['........', '....B.B.', '...BBbB.', '...bBbBB', '...BbBbB', '...BbBbB', '...BbBbB', '...bBbB.', '...bbbb.', '....bb..', '........'],
  // Fisher: a bone hook curling up off the brow (S4d #6)
  fisher: ['...BBb..', '..B...B.', '..B...b.', '...b..B.', '......B.', '........', '........', '........', '........', '........', '........'],
});
const maskStamp = (rows) => defineStamp(rows, MK);

// ---- R5: the other two weapons (S4d #8-9 Twin Sickle-Moons, #10 Millstone), painted in the weapon's own frame ----
/**
 * A sickle blade (u along the handle outward, v across; `s` = the side the hook curls to): the spine rises from the
 * handle, bulges out and curls over into a point that faces back toward the hand (S4d #8-9). Points [u, v].
 */
function bladePts(s) {
  const outer = [[3.6, -0.9], [5.8, -1.8], [8.1, -1.6], [9.8, -0.2], [10.3, 1.6], [9.6, 3.4], [8.0, 4.5], [6.2, 4.7]];
  const inner = [[7.7, 3.4], [8.7, 2.3], [8.9, 0.9], [8.3, -0.1], [6.9, -0.5], [5.3, -0.2], [3.8, 0.7]];
  return [...outer, ...inner].map(([u, v]) => [u, v * s]);
}
/** the sickle's edge (the inner curve) one iron step lighter than its spine */
const bladeTone = (u, t) => (u > 0.55 ? 1 : 0);
/** Millstone geometry along its haft (from the near hand): disc centre and radius (reach 40 = HAND + 38). */
export const MILL = Object.freeze({ butt: -6, head: 22, end: 30, r: 6.5 });
/** Sickle length from the hand to the far edge of the blade */
export const SICKLE = Object.freeze({ handle: [-1.5, 3.6], reach: 10.3 });
const HOLE = defineStamp(['dw', 'wd'], { d: { c: iron(0), h: 2, m: MAT.ACTOR_METAL, n: [0, 0] }, w: { c: wood(2), h: 3, m: MAT.ACTOR, n: [0, -0.3] } });

const INK = 'hero.hero_ink';

/** @type {import('../../../engine/anim/rig.js').RigDef} */
export const HERO = {
  id: 'hero.v2', H: 32,
  buf: { w: 112, h: 96, ax: 56, ay: 68 },
  outline: HERO_OUTLINE,
  // lag springs: the hem trails 0.035 px per px/s (5 px at run speed) and lifts in a fall
  // R5: a softer, livelier spring (zeta 0.42 -> 0.3) so a stop throws the hem forward once and a landing bounces it
  lag: { kx: 0.04, maxX: 5.5, hz: 4.2, zeta: 0.3, ky: 0.012, maxUp: 4.5, maxDown: 2, hzY: 3.8, zetaY: 0.35 },
  joints: [
    { name: 'root', parent: null, off: [0, 0], rest: 0 },
    { name: 'spine', parent: 'root', off: [0, 0], rest: -90, steps: 64 },
    { name: 'chest', parent: 'spine', off: [4, 0], rest: 0, steps: 64 },
    // R5: the neck is 1 px shorter so the bigger hood (S4a #3) fits the 32 px figure
    { name: 'neck', parent: 'chest', off: [3.5, 0], rest: 0, steps: 32 },
    { name: 'head', parent: 'neck', off: [1.5, 0], rest: 0, steps: 32 },
    { name: 'shoulder_n', parent: 'chest', off: [2.2, 0.5], rest: 180, steps: 32 },
    { name: 'elbow_n', parent: 'shoulder_n', off: [5, 0], rest: 0, steps: 32 },
    { name: 'hand_n', parent: 'elbow_n', off: [4.5, 0], rest: 0, steps: 32 },
    { name: 'shoulder_f', parent: 'chest', off: [2.2, -0.5], rest: 180, steps: 32 },
    { name: 'elbow_f', parent: 'shoulder_f', off: [5, 0], rest: 0, steps: 32 },
    { name: 'hand_f', parent: 'elbow_f', off: [4.5, 0], rest: 0, steps: 32 },
    { name: 'hip_n', parent: 'root', off: [0.5, 0], rest: 90, steps: 32 },
    { name: 'knee_n', parent: 'hip_n', off: [7, 0], rest: 0, steps: 32 },
    { name: 'ankle_n', parent: 'knee_n', off: [7, 0], rest: -90 },
    { name: 'toe_n', parent: 'ankle_n', off: [1, 0], rest: 0 },
    { name: 'hip_f', parent: 'root', off: [-0.5, 0], rest: 90, steps: 32 },
    { name: 'knee_f', parent: 'hip_f', off: [7, 0], rest: 0, steps: 32 },
    { name: 'ankle_f', parent: 'knee_f', off: [7, 0], rest: -90 },
    { name: 'toe_f', parent: 'ankle_f', off: [1, 0], rest: 0 },
    // ---- the pole: `weapon` turns it in the near hand, `pole` slides it through the grip (pose.tr)
    { name: 'weapon', parent: 'hand_n', off: [0, 0], rest: 0, steps: 32 },
    { name: 'pole', parent: 'weapon', off: [0, 0], rest: 0, steps: 32 },
    { name: 'pole_butt', parent: 'pole', off: [-POLE.grip, 0], rest: 0 },
    { name: 'pole_ferr', parent: 'pole', off: [POLE.length - POLE.grip - POLE.ferrule, 0], rest: 0 },
    { name: 'pole_tip', parent: 'pole', off: [POLE.length - POLE.grip, 0], rest: 0 },
    { name: 'grip_f', parent: 'weapon', off: [-7, 0], rest: 0 },           // where the far hand closes (pose.tr slides it)
    // ---- R5: the Millstone rides the same slide (`pole`): haft from the butt through the disc; the sickles sit in each hand
    { name: 'ml_butt', parent: 'pole', off: [MILL.butt, 0], rest: 0 },
    { name: 'ml_head', parent: 'pole', off: [MILL.head, 0], rest: 0 },
    { name: 'ml_end', parent: 'pole', off: [MILL.end, 0], rest: 0 },
    { name: 'skn_a', parent: 'weapon', off: [SICKLE.handle[0], 0], rest: 0 },
    { name: 'skn_b', parent: 'weapon', off: [SICKLE.handle[1], 0], rest: 0 },
    { name: 'weapon_f', parent: 'hand_f', off: [0, 0], rest: 0, steps: 32 },
    { name: 'skf_a', parent: 'weapon_f', off: [SICKLE.handle[0], 0], rest: 0 },
    { name: 'skf_b', parent: 'weapon_f', off: [SICKLE.handle[1], 0], rest: 0 },
    // ---- hood tip (lags a little) and the cloak's corners, in the spine frame (u up, v forward)
    // R5 (S4a #3, S4d: the hood is the figure's identity, a tall cone whose peak sweeps back past the shoulders; the R4
    // hood was a cap 8 px tall). The last 3 px of the peak lag on their own joint (secondary motion: motion critic 4/10)
    { name: 'hood_base', parent: 'head', off: [5.8, -6.0], rest: 0 },
    { name: 'hood_tip', parent: 'head', off: [6.5, -9.2], rest: 0, lag: [0.95, 0.75] },
    // R4-fix (characters critic 3): a narrow neck (4 px) flaring in one straight run to the 14 px hem (outline to outline)
    { name: 'c_nb', parent: 'spine', off: [7, -2.0], rest: 0 },
    { name: 'c_nf', parent: 'spine', off: [7, 2.5], rest: 0 },
    { name: 'c_cf', parent: 'spine', off: [2, 3.3], rest: 0, lag: [0.2, 0] },
    { name: 'c_hf', parent: 'spine', off: [-9.4, 3.4], rest: 0, lag: [0.85, 0.6] },
    { name: 'c_hb', parent: 'spine', off: [-9.0, -6.6], rest: 0, lag: [1.25, 1.1] },
    { name: 'c_bk', parent: 'spine', off: [0, -4.6], rest: 0, lag: [0.55, 0.35] },
    { name: 'l_cf', parent: 'spine', off: [2, 2.8], rest: 0, lag: [0.2, 0] },
    { name: 'l_hf', parent: 'spine', off: [-9.4, 2.9], rest: 0, lag: [0.85, 0.6] },
  ],
  parts: [
    // R5: the far sickle hangs behind everything (the far hand's blade); hidden unless the Sickle-Moons are held
    { name: 'skf_handle', kind: 'line', a: 'skf_a', b: 'skf_b', ramp: 'hero.ferry_wood', base: 2, minIdx: 1, mat: MAT.ACTOR, h: 1, unshaded: true, thin: true, noSeparate: true, hidden: true, under: HERO_OUTLINE },
    { name: 'skf_blade', kind: 'poly', frame: 'weapon_f', pts: bladePts(-1), ramp: 'hero.implement_iron', base: 1, minIdx: 0, mat: MAT.ACTOR_METAL, h: 1, unshaded: true, noSeparate: true, hidden: true, tone: bladeTone },
    { name: 'arm_f_up', kind: 'capsule', even: true, a: 'shoulder_f', b: 'elbow_f', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 2, unshaded: true },
    { name: 'arm_f_lo', kind: 'capsule', even: true, a: 'elbow_f', b: 'hand_f', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 2, unshaded: true },
    { name: 'leg_f_up', kind: 'capsule', even: true, a: 'hip_f', b: 'knee_f', r0: 0.9, r1: 0.9, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 2, unshaded: true },
    { name: 'leg_f_lo', kind: 'capsule', even: true, a: 'knee_f', b: 'ankle_f', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 2, unshaded: true },
    { name: 'foot_f', kind: 'capsule', even: true, a: 'ankle_f', b: 'toe_f', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR, h: 2, unshaded: true },
    // R4-fix (motion critic 2): one 3 px streamer (LOCK 6.3), 2 px at the tip; it was a 1-2 px line
    { name: 'scarf', kind: 'chain', r0: 1.3, r1: 0.95, ramp: 'hero.soul_cyan', base: 2, minIdx: 1, emis: 0.45, mat: MAT.ACTOR_EMISSIVE, h: 3, noSeparate: true, noOutline: true, thin: true },
    { name: 'torso', kind: 'capsule', a: 'root', b: 'neck', r0: 2.1, r1: 2.3, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 4, unshaded: true },
    { name: 'leg_n_up', kind: 'capsule', even: true, a: 'hip_n', b: 'knee_n', r0: 0.9, r1: 0.9, ramp: INK, base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 5, unshaded: true },
    { name: 'leg_n_lo', kind: 'capsule', even: true, a: 'knee_n', b: 'ankle_n', r0: 1.0, r1: 1.0, ramp: INK, base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 5, unshaded: true },
    { name: 'foot_n', kind: 'capsule', even: true, a: 'ankle_n', b: 'toe_n', r0: 1.0, r1: 1.0, ramp: INK, base: 2, minIdx: 1, mat: MAT.ACTOR, h: 5, unshaded: true },
    // R5 (findability, LOCK 6.4): the back / top edge is lit (hero_ink 3, emissive, so the renderer's clamp keeps it)
    // and the panel's front edge, where the cloak opens on the heart, is lit by the heart (soul_cyan 1 near it, 0 lower)
    { name: 'cloak', kind: 'jpoly', joints: ['c_nb', 'c_nf', 'c_cf', 'c_hf', 'c_hb', 'c_bk'], ramp: INK, base: 2, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 6, unshaded: true, tone: cloakTone, rimTop: 3,
      rimBack: EDGE_RIM },
    // R5: the lining, a 1 px soul edge on the cloak's front edge below the heart, lit by it: soul_cyan 1 near the chest,
    // 0 toward the hem (tone by t). Its corners ride the same lag springs as the cloak's front corners.
    { name: 'lining', kind: 'jpoly', joints: ['c_cf', 'c_hf', 'l_hf', 'l_cf'], ramp: 'hero.soul_cyan', base: 1, minIdx: 0, emis: 0.32, mat: MAT.ACTOR_EMISSIVE, h: 6, unshaded: true, thin: true, noSeparate: true, noOutline: true, tone: liningTone },
    // R4-fix (characters critic 3): the hood is one pointed wedge (S4a #3): its top edge climbs from the brow to a
    // peak that sweeps back past the back of the head; the peak's base is the whole crown (7 px), so it never
    // reads as a cap with a horn. hood_tail is the last 4 px of the peak, lagging on its own joint.
    { name: 'hood_tail', kind: 'capsule', a: 'hood_base', b: 'hood_tip', r0: 1.0, r1: 0.35, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 7, unshaded: true, thin: true, rimTop: 3, rimBack: EDGE_RIM },
    // R5: the cone (u up, v forward from the head joint): a brim over the mask, the crown climbing back to a peak 8 px
    // above the head and 10 px behind the mask's front, the back edge falling to the shoulders
    { name: 'hood', kind: 'poly', frame: 'head', pts: [[2.8, 4.3], [3.6, 4.5], [4.1, 3.0], [4.8, 1.0], [5.6, -1.2], [6.3, -3.3], [6.6, -5.2, 0.3], [5.9, -7.0, 0.4], [3.8, -6.4, 0.25], [1.0, -5.5, 0.1], [-1.6, -4.5], [-3.2, -3.5], [-3.6, 0.2], [-3.4, 2.8], [-2.8, 4.2], [-0.3, 4.4]],
      ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 8, unshaded: true, tone: hoodTone, rimTop: 3, rimBack: EDGE_RIM },
    { name: 'mask', kind: 'stamp', frame: 'head', stamp: MASK, at: [3.0, 2.0], ramp: 'hero.hero_bone', base: 2, mat: MAT.ACTOR_SKIN, h: 9 },
    { name: 'mask_shut', kind: 'stamp', frame: 'head', stamp: MASK_SHUT, at: [3.0, 2.0], ramp: 'hero.hero_bone', base: 2, mat: MAT.ACTOR_SKIN, h: 9, hidden: true },
    // R5: the six masks as worn (S4d), over the bone mask; at most one is shown (puppet.setMask)
    ...Object.entries(MASK_ART).map(([id, rows]) => ({ name: `mask_${id}`, kind: 'stamp', frame: 'head', stamp: maskStamp(rows), at: [3.0, 2.0], nudge: [-3, -4], ramp: 'hero.hero_bone', base: 2, mat: MAT.ACTOR_SKIN, h: 9, hidden: true, noSeparate: true })),
    { name: 'band', kind: 'stamp', frame: 'neck', stamp: BAND, at: [-1.5, -3.5], ramp: 'hero.soul_cyan', base: 2, mat: MAT.ACTOR_EMISSIVE, h: 9, noSeparate: true },
    // the pole is 1 px of lit wood over 1 px of ink on its under side (`under`), not a full outline: a
    // 3 px outlined bar read heavier than the legs; the ink side keeps it readable on light and dark ground
    { name: 'pole_shaft', kind: 'line', a: 'pole_butt', b: 'pole_ferr', ramp: 'hero.ferry_wood', base: 2, minIdx: 1, mat: MAT.ACTOR, h: 9, unshaded: true, thin: true, noSeparate: true, noOutline: true, tone: shaftTone, under: HERO_OUTLINE },
    // R5 (motion critic 5, ENGINE-SHELL request, S4b grey cap / S4d #7 iron ferrule): the striking end is a 2-3 px iron cap
    // (lit iron, no outline of its own: it may touch the floor in a strike), so the tip reads in a wind-up against any wall (it was a 1 px line that vanished)
    { name: 'pole_ferrule', kind: 'capsule', a: 'pole_ferr', b: 'pole_tip', r0: 1.0, r1: 0.6, ramp: 'hero.implement_iron', base: 2, minIdx: 1, mat: MAT.ACTOR_METAL, h: 9, noSeparate: true, noOutline: true, thin: true },
    // R5: the Millstone (S4d #10, a grooved stone disc face-on on a long haft) and the near sickle; hidden unless held
    { name: 'ml_haft', kind: 'line', a: 'ml_butt', b: 'ml_end', ramp: 'hero.ferry_wood', base: 2, minIdx: 1, mat: MAT.ACTOR, h: 9, unshaded: true, thin: true, noSeparate: true, noOutline: true, hidden: true, tone: shaftTone, under: HERO_OUTLINE },
    { name: 'ml_stone', kind: 'ellipse', frame: 'ml_head', c: [0, 0], rx: MILL.r, ry: MILL.r, ramp: 'hero.implement_iron', base: 2, minIdx: 0, mat: MAT.ACTOR_METAL, h: 10, noSeparate: true, hidden: true },
    { name: 'ml_hole', kind: 'stamp', frame: 'ml_head', stamp: HOLE, pin: [-1, -1], ramp: 'hero.implement_iron', base: 0, mat: MAT.ACTOR_METAL, h: 10, noSeparate: true, hidden: true },
    { name: 'skn_handle', kind: 'line', a: 'skn_a', b: 'skn_b', ramp: 'hero.ferry_wood', base: 2, minIdx: 1, mat: MAT.ACTOR, h: 9, unshaded: true, thin: true, noSeparate: true, hidden: true, under: HERO_OUTLINE },
    { name: 'skn_blade', kind: 'poly', frame: 'weapon', pts: bladePts(1), ramp: 'hero.implement_iron', base: 2, minIdx: 0, mat: MAT.ACTOR_METAL, h: 9, unshaded: true, noSeparate: true, hidden: true, tone: bladeTone },
    { name: 'arm_n_up', kind: 'capsule', even: true, a: 'shoulder_n', b: 'elbow_n', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 10, unshaded: true, rimTop: 2 },
    { name: 'arm_n_lo', kind: 'capsule', even: true, a: 'elbow_n', b: 'hand_n', r0: 1.0, r1: 1.0, ramp: INK, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 10, unshaded: true, rimTop: 2 },
    { name: 'glove_f', kind: 'stamp', frame: 'grip_f', stamp: GLOVE, pin: [-1, -1], ramp: INK, base: 1, mat: MAT.ACTOR_CLOTH, h: 10, hidden: true },
    // R4-fix (characters critic 12): the heart is a 2 x 2 notch on the chest's front edge, drawn over the arms, so
    // it shows in every pose (it was 1-2 px under the near arm)
    { name: 'heart', kind: 'stamp', frame: 'chest', stamp: HEART, at: [0.6, 1.6], ramp: 'hero.soul_cyan', base: 2, mat: MAT.ACTOR_EMISSIVE, h: 11, noSeparate: true },
    // the casting hand's light (skill_cast): hidden unless a key shows it; pose.emis ramps it up over the wind-up
    { name: 'cast_glow', kind: 'stamp', frame: 'hand_f', stamp: GLOW, pin: [-1, -1], ramp: 'hero.soul_cyan', base: 3, mat: MAT.ACTOR_EMISSIVE, h: 11, hidden: true, noSeparate: true },
  ],
  // R4-fix (motion critic 2): 5 segments x 3.2 px = 16 px (it drew ~30 px, longer than the hero), inextensible
  // (`taut`), at most 35 deg per joint (0.61 rad: five joints cannot close a loop), buoyant toward the tip
  // (`lift`) and drifting back, so at rest it floats behind the shoulder instead of hanging down the cloak.
  // R5 (S4a #3: at rest the tail HANGS down and back from the wrap; the R4 drift held it out level like a bar in every
  // idle): less steady drift and buoyancy, so speed, stops, jumps and turns are what move it (secondary motion)
  chain: { socket: 'neck', off: [-2.0, -3.0], n: 6, seg: 3.2, gravity: 210, damping: 0.9, wind: 90, drift: 120, lift: 55, wave: 700, wavePeriod: 52, waveLen: 2.6, maxBend: 0.61, taut: true, iters: 4 },
  rest: { root: [0, -15], rot: {} },
};

/** Parts by role: what the checks and the mannequin colouring read. */
export const HERO_PARTS = Object.freeze({
  lowerBody: ['leg_n_up', 'leg_n_lo', 'foot_n', 'leg_f_up', 'leg_f_lo', 'foot_f'],
  weapon: ['pole_shaft', 'pole_ferrule'],
  /** R5: the parts each weapon shows (puppet.setWeapon); the pole's are the default (not hidden) */
  weapons: Object.freeze({ ferry_pole: ['pole_shaft', 'pole_ferrule'], sickle_moons: ['skn_handle', 'skn_blade', 'skf_handle', 'skf_blade'], millstone: ['ml_haft', 'ml_stone', 'ml_hole'] }),
  masks: Object.freeze(Object.keys(MASK_ART).map((id) => `mask_${id}`)),
  emissive: ['scarf', 'band', 'heart'],
});
