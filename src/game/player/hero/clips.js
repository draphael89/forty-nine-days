// Every hero clip, hand-keyed pose to pose on the 'hero.v2' rig. DOM-free.
// Owner: HERO ANIMATOR + RIGGER (R4).
//
// Keys are written as targets (poses.js) from the locked poses: S4b (14 poses), S4c (run), S4a
// (identity), and the motion critiques in refs/motion/<clip>/CRITIQUE.md. Every FIX-IN-ANIMATION
// note is applied here; the note is quoted beside the key it changed. The R2c drafts
// (*.draft.json) were extracted from mannequin videos with the errors the critiques list (reversed
// far knees, dropped far arms, no head, no ankles, floating feet), so no draft angle is copied:
// the drafts and overlays gave timing and pose order only.
//
// Timing: integer ticks at 60 Hz. DESIGN_LOCK player.animations gives the frame ticks; the three
// combo hits and the air attack take startup / active / recovery from src/game/combat/weapons.js
// (which tools/checks/combat.mjs holds to DESIGN_LOCK weapons.ferry_pole: 5/3/10, 6/3/12, 9/5/22).
// During the active ticks the pole sits on the SAME arc the hitboxes and the slash smear are built
// from (weapons.js arcAngle), so what is drawn is what hits. tools/checks/hero.mjs asserts both.
//
// The attacks are arcs (chop, rising return, overhead slam), as COMBAT defined them, not the
// thrusts the R2c critiques reviewed: the thrust keys the atk1 critique rejected are not used.
//
// Clip JSON (ARCHITECTURE §5) plus: ik.hand_n = the near hand holds its keyed place (a planted
// pole), ik.hand_f = the far hand rides the pole's far-hand socket. `source.cleaned` is true on all.

import { loadClip } from '../../../engine/anim/clips.js';
import { FERRY_POLE, HAND, arcAngle } from '../../combat/weapons.js';
import { key, ANKLE_Y as G, FAR_ARM_FRONT, NEAR_ARM_UNDER_HEAD, POLE_BEHIND } from './poses.js';
import { POLE } from './rig.js';

const D2R = Math.PI / 180;
const TIP = FERRY_POLE.reach - HAND[0];              // the arc's tip radius about the hands
const AHEAD = POLE.length - POLE.grip;               // pole ahead of the near hand with no slide
/** steepest pole angle whose tip (at the arc radius) stays on the floor line */
const FLOOR_DEG = Math.asin((-2.5 - HAND[1]) / TIP) / D2R;

/**
 * A strike key: the pole at world angle `deg` about the combat pivot, hands `rh` px out along it,
 * slid through the grip so the ferrule sits on the arc's tip radius. Ground strikes stop at the floor.
 */
function strike(deg, rh, ground = true) {
  const a = (ground ? Math.min(deg, FLOOR_DEG) : deg) * D2R;
  // the far hand closes just ahead of the butt (the butt sits TIP - length from the pivot), never past it
  return { hn: [HAND[0] + Math.cos(a) * rh, HAND[1] + Math.sin(a) * rh], pole: a / D2R, slide: TIP - rh - AHEAD, hf: 'pole', grip: -Math.max(2, rh - (TIP - POLE.length) - 1.5) };
}
/** pole angle on active tick i (1-based) of an attack */
const arcAt = (def, i) => arcAngle(def.arc, i / def.active);

const RIG = 'hero.v2';
const SRC = /** @type {Record<string, any>} */ ({});
function clip(name, o) {
  const poses = {}, frames = [];
  o.keys.forEach((k, i) => {
    const id = k.id ?? `${name}_${i}`;
    poses[id] = key(k);
    frames.push({ pose: id, ticks: k.t, ease: k.ease ?? 'step', ...(k.smear ? { smear: true } : {}) });
  });
  SRC[name] = { id: `hero.${name}`, rig: RIG, loop: !!o.loop, poses, frames, events: o.events ?? [], ik: o.ik ?? {},
    source: { authored: 'hand-keyed (targets + rig IK)', ref: o.ref, critique: o.critique ?? null, fixes: o.fixes ?? [], speed: o.speed ?? 0, vy: o.vy ?? 0, cleaned: true } };
}
const total = (keys) => keys.reduce((s, k) => s + k.t, 0);
const both = (n) => ({ foot_n: [[0, n - 1]], foot_f: [[0, n - 1]] });

// ---- idle (4 x 10, loop) --------------------------------------------------------------------------
// S4b #12 / S4a view 3: upright, the pole planted ahead, tip above the hood. The body itself is
// still; the 40-tick loop is cloth (the hem corner rolls), breathing is a 144-tick procedural layer
// that lowers the body 1 px while the feet and the pole hand hold their place (ik.hand_n).
{
  // R4-fix (characters critic 4): the boots stand apart with a see-through gap (they were one 6 px block)
  const base = { root: [0, -15], spine: 3, neck: -2, fn: [2.5, G], ff: [-2.5, G], hn: [8, -17.5], pole: -88, slide: -3, af: [10, -25] };
  const hem = [[0, 0], [-1, 0], [-1, -1], [0, -1]];
  clip('idle', { loop: true, ref: 'S4b #12, S4a #3',
    keys: hem.map((h) => ({ ...base, t: 10, tr: { c_hb: h, c_hf: [h[0] * 0.5, 0] } })),
    ik: { ...both(40), hand_n: [[0, 39]] } });
}

// ---- stillness (6 x 8, loop) ----------------------------------------------------------------------
// S4b #13. CRITIQUE stillness: "collapse all 6 keys to one pose", "hip_f / knee_f straight, feet
// together", "spine a few degrees more upright than idle", "both hands meet on the pole"; the
// scarf is the sim, the heart pulse is keyed emissive, the cloak settles (hem in and down).
{
  const pulse = [1, 0.75, 0.5, 0.35, 0.5, 0.75];
  clip('stillness', { loop: true, ref: 'S4b #13', critique: 'refs/motion/stillness/CRITIQUE.md',
    fixes: ['one pose for all six keys', 'far leg straight, feet together', 'spine 0 (idle is 3)', 'far hand on the pole', 'heart pulse keyed, scarf simulated'],
    // R4-fix (motion critic 9): the hem breathes with the pulse (out 1 px on the bright beat); the scarf floats
    // up (puppet.js), so stillness has its own silhouette
    keys: pulse.map((e, i) => ({ t: 8, root: [0, -15], spine: 0, neck: 3, head: 8, fn: [0.5, G], ff: [-0.5, G], hn: [6.5, -18], hf: 'pole', grip: 4,
      pole: -90, slide: -3.5, shut: true, emis: { heart: e }, tr: { c_hb: [i < 2 ? 0 : -1, i < 2 ? 0.5 : 1.5], c_bk: [0, i < 2 ? 0 : 0.6] }, z: FAR_ARM_FRONT })),
    ik: { ...both(48), hand_n: [[0, 47]], hand_f: [[0, 47]] } });
}

// ---- run (10 x 2, loop) -----------------------------------------------------------------------------
// S4c (contact, passing) with the opposite-leg phases painted, not copied. 140 px/s x 20 ticks =
// 46.7 px per cycle, so the planted ankle moves back 4.67 px per frame; contact on frames 0-2
// (near) and 5-7 (far), a flight phase between. BAKEOFF: "zero bob ... fix that in the stills":
// the pelvis is lowest one frame after contact and highest in flight. The pole is carried, not
// planted each step (INDEX: S4c's walking-staff gait is a deviation; S4b #1 carries it).
export const RUN = Object.freeze({
  speed: 140, frames: 10, ticksPerFrame: 2, contact: { n: [0, 1, 2], f: [5, 6, 7] },
  /** near ankle path [x, y, sole angle]; the far foot is 5 frames later */
  // R4-fix (characters critic 4): the recovering foot trails LOW behind the hem (it tucked up to -9.6 under the
  // cloak, so contact frames showed one peg leg); S4c #1 kicks it back level with the knee
  foot: [[4.67, G, 0], [0, G, 0], [-4.67, G, 0], [-9, -3.6, 40], [-10.6, -5.4, 72], [-9, -6.4, 64], [-2.5, -7, 30], [5, -6, -6], [8.6, -3.6, -14], [7.4, -2.2, -8]],
  /** pelvis height per frame (+ = lower): the bob */
  bob: [0.4, 1.0, 0.5, -0.5, -1.0, 0.4, 1.0, 0.5, -0.5, -1.0],
  baseY: -14.4,
});
{
  const keys = [];
  for (let i = 0; i < 10; i++) {
    const ph = (i / 10) * 2 * Math.PI, sw = Math.cos(ph);            // +1 when the near leg is forward
    keys.push({ t: 2, root: [0, RUN.baseY + RUN.bob[i]], spine: 10, neck: -6, fn: RUN.foot[i], ff: RUN.foot[(i + 5) % 10],
      hn: [5.5 - 1.5 * sw, -15.5 + 0.5 * Math.abs(sw)], pole: -62, slide: 8,
      af: [-10 - 38 * sw, -65],                                        // the free arm pumps with the near leg
      // the hem snaps once per stride; the front opens over the knees. R4-fix: the back hem rides up to the
      // knee (S4c: the cloak is a wedge whose back corner is its highest), so the open triangle between the legs shows
      tr: { c_hb: [4 + (i % 5 === 1 ? -1 : i % 5 === 3 ? 1 : 0), 0.5], c_hf: [2.5, -1.5], c_bk: [0.5, 0.4] } });
  }
  clip('run', { loop: true, speed: RUN.speed, ref: 'S4c #1-4, S4b #1', critique: 'refs/motion/BAKEOFF.md',
    fixes: ['pelvis bob keyed (the FLUX stills had none)', 'far-leg phase authored', 'pole carried in the near hand'],
    keys, events: [{ tick: 0, type: 'footstep', foot: 'n' }, { tick: 10, type: 'footstep', foot: 'f' }],
    ik: { foot_n: [[0, 5]], foot_f: [[10, 15]] } });
}

// ---- skid (run_stop 3,4,5). The body stops in 3-4 ticks; hero_view holds the rest of the clip over the idle when
// the stop came from speed (R4-fix, motion critic 3: the skid showed for 2 ticks) --------------
clip('skid', { ref: 'DESIGN_LOCK run_stop', keys: [
  { t: 3, root: [-1, -13.6], spine: -10, neck: 6, fn: [5, G, -18], ff: [-0.5, G], hn: [6.5, -16], pole: -74, slide: -1, af: [-40, -40], tr: { c_hb: [1, 2.5], c_hf: [1, 1.5] } },
  { t: 4, root: [-0.8, -13.9], spine: -7, neck: 4, fn: [4.5, G, -8], ff: [-0.8, G], hn: [7, -16.5], pole: -79, slide: -1.5, af: [-25, -35], tr: { c_hb: [0.5, 1.5], c_hf: [0.5, 1] } },
  { t: 5, root: [-0.5, -14.2], spine: -4, neck: 2, fn: [4, G], ff: [-1, G], hn: [7.5, -17], pole: -84, slide: -2, af: [-10, -30] },
], events: [{ tick: 0, type: 'dust' }], ik: both(12) });

// ---- R4-fix (motion critic 3, 4): the transitions that did not exist in play. hero_view plays each as a short
// one-shot over the state's own clip. -------------------------------------------------------------------------------
// run_start (3,3): the weight tips forward over the front foot, then the rear leg drives.
clip('run_start', { ref: 'DESIGN_LOCK run_start, S4c #2 (the drive)', keys: [
  { t: 3, root: [0.8, -14.2], spine: 12, neck: -6, fn: [2.5, G], ff: [-3, G, 22], hn: [7, -16.5], pole: -78, slide: 1, af: [20, -40], tr: { c_hb: [1, 0.5] } },
  { t: 3, root: [1.5, -13.6], spine: 18, neck: -10, fn: [5.5, -4.5, -12], ff: [-4.5, G, 34], hn: [6, -15.5], pole: -68, slide: 5, af: [-40, -60], tr: { c_hb: [2.5, 0.5], c_hf: [1.5, -1] } },
] });
// turn (2,2): the new facing is already set. The torso is still thrown the old way, the pole swings across the
// body (tip trailing where the hero came from), the leading foot brakes; then the body catches up.
clip('turn', { ref: 'DESIGN_LOCK turn', keys: [
  { t: 2, root: [-1.5, -13.8], spine: -12, neck: 8, fn: [4.5, G, -16], ff: [-1, G], hn: [1.5, -16], pole: -118, slide: 2, af: [-30, -40], z: NEAR_ARM_UNDER_HEAD, tr: { c_hb: [1, 4], c_hf: [0.5, 2] } },
  { t: 2, root: [-0.5, -14], spine: -2, neck: 2, fn: [3.5, G], ff: [-2.5, -2.5, 25], hn: [4.5, -16.5], pole: -98, slide: 3, af: [-10, -50], tr: { c_hb: [1, 2] } },
], events: [{ tick: 0, type: 'dust' }] });
// land_run (3): touching down at speed. The pelvis sinks 2 px over the landing foot and the hem flies up,
// then the run takes over on its contact frame (the fall used to cut straight to an upright run frame).
clip('land_run', { ref: 'S4c #1 (contact), jump CRITIQUE (landing)', keys: [
  { t: 3, root: [0, -12.2], spine: 18, neck: -10, fn: [4.67, G], ff: [-7, -4.5, 55], hn: [6.5, -13.5], pole: -62, slide: 8, af: [30, -70], tr: { c_hb: [5.5, 1], c_hf: [3, -1.5], c_bk: [1, 0.5] } },
], ik: { foot_n: [[0, 2]] } });

// ---- jump: takeoff, rise, apex, fall, land (vy-gated by the state machine) ----------------------------
// CRITIQUE jump: "use only the vy-gated subclips"; "copy the near leg with a small offset" for the
// tucked far leg; "damp the near arm ... keep the overhead fling on the far arm only" (the pole is
// in the near hand); takeoff "1-2 px lower"; grounded keys get a foot-plant IK window.
clip('takeoff', { ref: 'S4b #3 (crouch before it)', critique: 'refs/motion/jump/CRITIQUE.md', fixes: ['crouch 2.5 px deep', 'both soles planted'],
  keys: [{ t: 3, root: [0, -12.5], spine: 14, neck: -8, fn: [1.5, G], ff: [-2, G], hn: [7.5, -14.5], pole: -80, slide: -1, af: [40, -50] }], ik: both(3) });
clip('rise', { loop: true, speed: 140, vy: -300, ref: 'S4b #3', critique: 'refs/motion/jump/CRITIQUE.md', fixes: ['near arm damped (pole at chest height)', 'far knee smoothed to the near leg'],
  keys: [
    { t: 4, root: [0, -15.5], spine: 4, neck: -2, fn: [3.6, -6.5, 20], ff: [0.8, -4.6, 40], hn: [7.5, -19.5], pole: -84, af: [-140, -10], tr: { c_hb: [2.5, -2.5], c_hf: [3.5, -1], c_bk: [0, -1] } },
    { t: 4, root: [0, -15.5], spine: 4, neck: -2, fn: [3.9, -7, 20], ff: [1.1, -4.2, 40], hn: [7.5, -19.5], pole: -84, af: [-150, -5], tr: { c_hb: [2, -3.2], c_hf: [3.5, -1], c_bk: [0, -1.4] } },
  ] });
clip('apex', { speed: 140, ref: 'S4b #4', critique: 'refs/motion/jump/CRITIQUE.md', fixes: ['far leg tucked beside the near leg (the draft pointed it straight up)', 'head down; the legs hang bent below a flared cloak as in S4b #4 (a tighter tuck hid them under the hem)'],
  keys: [
    { t: 4, root: [0, -15.5], spine: 8, neck: -2, head: 6, fn: [4.2, -6.5, 12], ff: [1.2, -4.6, 32], hn: [8, -18.5], pole: -76, af: [50, -50], tr: { c_hb: [4, -4], c_hf: [4.5, -1.5], c_bk: [0.5, -2] } },
    { t: 4, root: [0, -15.5], spine: 10, neck: -2, head: 6, fn: [4.6, -7, 8], ff: [0.8, -5, 32], hn: [8, -18.5], pole: -76, af: [60, -40], tr: { c_hb: [4.5, -4.6], c_hf: [4.5, -1.5], c_bk: [0.5, -2.4] } },
  ] });
clip('fall', { loop: true, speed: 140, vy: 360, ref: 'S4b #5', critique: 'refs/motion/jump/CRITIQUE.md', fixes: ['legs reaching, far arm up; the pole stays near vertical'],
  keys: [
    { t: 5, root: [0, -15.5], spine: -4, neck: 4, fn: [2.6, -2.6, -6], ff: [-1.8, -3.4, 32], hn: [7, -20.5], pole: -88, af: [-150, -20], tr: { c_hb: [5.5, -4], c_hf: [4.5, -1], c_bk: [1, -2.5] } },
    { t: 5, root: [0, -15.5], spine: -4, neck: 4, fn: [2.3, -2.3, -4], ff: [-2.2, -3.8, 36], hn: [7, -20.5], pole: -88, af: [-160, -10], tr: { c_hb: [6.2, -4.6], c_hf: [4.5, -1], c_bk: [1.2, -3] } },
  ] });
// double_jump (2,2,3,3,3): a tuck-flip about the body's middle (the pelvis orbits it), opening into the rise.
// R4-fix (motion critic 3): the double jump reused the apex pose. The mask is hidden on the two side-on keys
// (the hood's back shows); 'ring' is for the FX owner's cyan burst.
{
  const C = [0, -22], R = 7, tuck = { spine: 26, neck: 8, head: 10, fn: [4, -9, 10], ff: [1.5, -8, 26], hn: [5.5, -18], pole: -72, af: [50, -70] };
  const at = (deg) => { const a = deg * D2R; return [C[0] - R * Math.sin(a), C[1] + R * Math.cos(a)]; };
  clip('double_jump', { speed: 140, vy: -200, ref: 'DESIGN_LOCK double_jump (flip + ring)', keys: [
    { t: 2, ...tuck, root: at(0), spine: 18, fn: [3.8, -7.5, 14], ff: [1.2, -6, 30] },
    { t: 2, ...tuck, root: at(80), rootRot: 80, hide: ['mask'] },
    { t: 3, ...tuck, root: at(180), rootRot: 180 },
    { t: 3, ...tuck, root: at(280), rootRot: 280, hide: ['mask'] },
    { t: 3, root: at(0), spine: 6, neck: -2, fn: [3.6, -6.5, 20], ff: [0.8, -4.6, 40], hn: [7.5, -19.5], pole: -84, af: [-140, -10], tr: { c_hb: [2.5, -2.5], c_hf: [3.5, -1] } },
  ], events: [{ tick: 0, type: 'ring' }] });
}
clip('land', { ref: 'jump video second landing (f114-121)', critique: 'refs/motion/jump/CRITIQUE.md',
  fixes: ['settle authored by hand (land_2 had no far limbs and a floating near foot)', 'both soles pinned on all three keys', 'settle no taller than idle'],
  keys: [
    { t: 4, root: [0, -11.5], spine: 16, neck: -8, fn: [2.5, G], ff: [-3, G], hn: [8.5, -13.5], pole: -84, af: [30, -70] },
    { t: 3, root: [0, -13], spine: 9, neck: -4, fn: [2.5, G], ff: [-3, G], hn: [8.2, -15.5], pole: -86, slide: -2, af: [20, -50] },
    { t: 3, root: [0, -14.4], spine: 4, neck: -2, fn: [2, G], ff: [-2.5, G], hn: [8, -17], pole: -88, slide: -3, af: [10, -30] },
  ], events: [{ tick: 0, type: 'land' }], ik: both(10) });
clip('land_heavy', { ref: 'DESIGN_LOCK land_heavy 4,4,4,6', keys: [
  { t: 4, root: [0.5, -9.5], spine: 26, neck: -14, fn: [3.5, G], ff: [-4, G], hn: [8.5, -11.5], pole: -84, slide: 1.5, af: [-20, -70] },
  { t: 4, root: [0.5, -10.2], spine: 22, neck: -12, fn: [3.5, G], ff: [-4, G], hn: [8.5, -12], pole: -84, slide: 2, af: [-10, -70] },
  { t: 4, root: [0, -12.6], spine: 12, neck: -6, fn: [3, G], ff: [-3.5, G], hn: [8.2, -15], pole: -86, slide: -1.5, af: [10, -50] },
  { t: 6, root: [0, -14.4], spine: 4, neck: -2, fn: [2, G], ff: [-2.5, G], hn: [8, -17], pole: -88, slide: -3, af: [10, -30] },
], events: [{ tick: 0, type: 'land_heavy' }], ik: both(18) });

// ---- dash (2 lean + the hold for the dash's 10 ticks) and its two recovery frames --------------------
// S4b #6. CRITIQUE dash: "k1 and k2 arms: replace them with the pole-forward pose from S4b #6. Both
// hands on the weapon socket line at hip height"; "k0: less hunch and more forward commitment";
// "k2: spine about 35, root y about -11.5"; "k3: lift the far foot 1-2 px"; "lift the near heel 1 px".
clip('dash', { speed: 432, ref: 'S4b #6', critique: 'refs/motion/dash/CRITIQUE.md',
  fixes: ['pole level and forward in both hands (the video swept the arms back)', 'lean from the ankle on k0', 'near heel lifted on the hold'],
  keys: [
    { t: 2, root: [1.5, -13.6], spine: 20, neck: -12, fn: [2, G], ff: [-3.5, G], hn: [7.5, -14.5], hf: 'pole', grip: -6, pole: -8, slide: 2, z: FAR_ARM_FRONT },
    { t: 8, root: [0, -10], spine: 54, neck: -40, fn: [4.5, -2, 20], ff: [-10.5, -2.5, 55], hn: [9.5, -11], hf: 'pole', grip: -6, pole: 0, slide: 5, z: FAR_ARM_FRONT,
      tr: { c_hb: [5, -1], c_hf: [4, -3], c_bk: [0, 1] } },
  ], events: [{ tick: 2, type: 'afterimage' }, { tick: 5, type: 'afterimage' }, { tick: 8, type: 'afterimage' }], ik: { hand_f: [[0, 9]] } });
clip('dash_out', { ref: 'dash video f46, f50', critique: 'refs/motion/dash/CRITIQUE.md', fixes: ['k2 more upright than the hold', 'far foot lifted on the brake (the video skated it)'],
  keys: [
    { t: 3, root: [0, -11.5], spine: 35, neck: -24, fn: [4, G], ff: [-8, G, 20], hn: [9.5, -13], hf: 'pole', grip: -6, pole: -10, slide: 3, z: FAR_ARM_FRONT },
    { t: 3, root: [0, -13.5], spine: 15, neck: -8, fn: [3, G], ff: [-5, -3.2, 20], hn: [9, -15.5], hf: 'pole', grip: -6, pole: -25, slide: 1, z: FAR_ARM_FRONT },
  ], events: [{ tick: 0, type: 'dust' }], ik: { foot_n: [[0, 5]], hand_f: [[0, 5]] } });

// ---- wall slide (2 x 6, loop) and wall jump (3, 4) -----------------------------------------------------
// The controller faces the hero INTO the wall while it slides (facing = the held direction) and
// away from it on the jump, so the cling faces the wall: soles and the far palm on the wall plane
// (x = +6, the collision box's edge), the pole hand low and off the wall.
// CRITIQUE wall_jump: "slide elbow_f 0 to +10, a straight arm"; "author the alternation: a 1 px
// root bob plus the near knee flexing"; kick "extend the near leg further ... tilt the spine back
// to about 25"; launch "far arm parallel to the near arm".
clip('wall_slide', { loop: true, vy: 70, ref: 'wall_jump video f1-15 (mirrored: our hero faces the wall)', critique: 'refs/motion/wall_jump/CRITIQUE.md',
  fixes: ['far arm straight to the wall', '1 px bob + knee flex so the two frames differ at 32 px', 'pole hand low and off the wall'],
  keys: [
    // R4-fix (motion critic 18): the far palm and both soles REACH the wall plane (x = +6: they stopped 1-2 px
    // short of it), and the two frames differ by a 2 px slide of the hand and a deeper knee
    { t: 6, root: [-2.5, -13.5], spine: 10, neck: 6, fn: [5.2, -3.5, -84], ff: [5.2, -9.5, -84], hn: [-5.5, -15], pole: -100, hf: [6.6, -26], z: FAR_ARM_FRONT },
    { t: 6, root: [-2.2, -12.2], spine: 12, neck: 8, fn: [5.2, -2.6, -84], ff: [5.2, -7.4, -84], hn: [-5.5, -13.8], pole: -102, hf: [6.6, -23.5], z: FAR_ARM_FRONT },
  ], events: [{ tick: 0, type: 'dust' }, { tick: 6, type: 'dust' }] });
clip('wall_jump', { speed: 240, vy: -300, ref: 'wall_jump video f25, f28', critique: 'refs/motion/wall_jump/CRITIQUE.md',
  fixes: ['kick leg extended to the wall, spine 25', 'launch: both arms forward-up and parallel (no fin behind the head)'],
  keys: [
    { t: 3, root: [0, -14], spine: 25, neck: -15, fn: [-5.5, -4.5, 60], ff: [3, -8, 10], hn: [8, -18], pole: -40, af: [-60, -50] },
    { t: 4, root: [0, -15], spine: 20, neck: -12, fn: [-4, -2.5, 50], ff: [-1.5, -2, 45], hn: [8.5, -21], pole: -45, af: [-135, -5] },
  ], events: [{ tick: 0, type: 'wall_kick' }] });

// ---- the Ferry Pole combo ---------------------------------------------------------------------------
// One frame per active tick where the arc is fast, so every active tick shows the pole where the
// hitbox sector ends. Feet stay planted (COMBAT moves the body itself for the lunge: no root motion
// here). Critiques (atk1-3): far arm brought in front of the cloak on the strike keys (z), a
// follow-through hold after contact, the torso commits forward, and the hands never sit on the
// mask (overhead keys pass the near arm behind the hood).
const [C1, C2, C3] = FERRY_POLE.combo, AIR = FERRY_POLE.air, VAULT = FERRY_POLE.special;
const stance = { fn: [3, G], ff: [-3.5, G] };
const lunge = { fn: [9.5, G], ff: [-4.5, G, 8] };
const guard = { ...stance, root: [0, -14.5], spine: 4, hn: [7, -17], hf: 'pole', grip: -6, pole: -30, z: FAR_ARM_FRONT };
function hitEvents(def, name, extra = []) {
  const b = def.boxes, n = def.active;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, b[i * 4]); y0 = Math.min(y0, b[i * 4 + 1]); x1 = Math.max(x1, b[i * 4] + b[i * 4 + 2]); y1 = Math.max(y1, b[i * 4 + 1] + b[i * 4 + 3]); }
  return [{ tick: 0, type: 'sfx', id: 'swing_wind' }, { tick: def.startup, type: 'hitbox_on', id: name, box: [x0, y0, x1 - x0, y1 - y0] }, { tick: def.startup, type: 'sfx', id: 'swing' },
    { tick: def.startup + def.active, type: 'hitbox_off', id: name }, ...extra];
}
const twoHand = (n) => ({ ...both(n), hand_f: [[0, n - 1]] });

// atk1: a short overhead chop (S4b #7 wind-up -> #9 follow-through). 2,3 | 1,1,1(+3 hold) | 7.
{
  const keys = [
    { t: 2, ...stance, root: [-0.5, -14.5], spine: -2, ...strike(-70, 10), z: FAR_ARM_FRONT },
    { t: C1.startup - 2, ...stance, root: [-1, -14.5], spine: -6, neck: 4, ...strike(C1.arc.a0 - 10, 13), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD } },
    { t: 1, smear: true, ...stance, root: [0.5, -14], spine: 4, ...strike(arcAt(C1, 1), 11), z: FAR_ARM_FRONT },
    { t: 1, ...stance, root: [1, -13.5], spine: 10, neck: -4, ...strike(arcAt(C1, 2), 9.5), z: FAR_ARM_FRONT },
    { t: C1.active - 2 + 3, ease: 'in4', ...stance, root: [1.5, -13], spine: 14, neck: -6, ...strike(arcAt(C1, 3), 8), z: FAR_ARM_FRONT },
    { t: C1.recovery - 3, ...guard },
  ];
  clip('atk1', { ref: 'S4b #7, #9', critique: 'refs/motion/atk1/CRITIQUE.md',
    fixes: ['the rejected retreating thrust is not used: hit 1 is the chop COMBAT defines', 'torso commits forward on contact (spine -6 -> 14)', 'far arm z over the cloak', 'follow-through held 3 ticks before the guard', 'near arm behind the hood on the overhead key'],
    keys, events: hitEvents(C1, 'atk1', [{ tick: C1.startup + C1.active, type: 'cancel_window_open', into: ['atk2', 'dash', 'jump'] }]), ik: twoHand(total(keys)) });
}
// atk2: the return, low to high. 3,3 | 1,1,1(+4 hold) | 8.
{
  const keys = [
    { t: 3, ...stance, root: [0.5, -13], spine: 12, neck: -6, ...strike(C2.arc.a0, 8), z: FAR_ARM_FRONT },
    { t: C2.startup - 3, ...stance, root: [-0.5, -12.5], spine: 16, neck: -8, ...strike(C2.arc.a0, 5), slide: 2, z: FAR_ARM_FRONT },
    // R4-fix (characters critic 5, S4b #8): the contact is a LUNGE. The front foot steps 6.5 px out, the hips drop
    // 2.5 px between the feet, the rear leg locks straight and the hem is thrown back; the weight then rides up
    // over the front leg through the follow-through. (It stood upright with its feet together.)
    { t: 1, smear: true, ...lunge, root: [3, -12], spine: 14, neck: -6, ...strike(arcAt(C2, 1), 9.5), z: FAR_ARM_FRONT, tr: { c_hb: [2, -3], c_bk: [0.5, -1.2], c_hf: [1.5, -1] } },
    { t: 1, ...lunge, root: [3.5, -12], spine: 8, neck: -2, ...strike(arcAt(C2, 2), 10), z: FAR_ARM_FRONT, tr: { c_hb: [2.5, -3.5], c_bk: [0.5, -1.5], c_hf: [1.5, -1] } },
    { t: C2.active - 2 + 4, ease: 'in4', ...lunge, root: [3.5, -12.5], spine: 0, neck: 2, ...strike(arcAt(C2, 3), 13), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD }, tr: { c_hb: [1.5, -2.5], c_bk: [0.3, -1] } },
    { t: C2.recovery - 4, ...guard },
  ];
  clip('atk2', { ref: 'S4b #9 -> #7 reversed', critique: 'refs/motion/atk2/CRITIQUE.md',
    fixes: ['smear key on the mid-arc tick, pole in front of the head', 'follow-through held 4 ticks', 'far arm z over the cloak on every strike key', 'weight shifts onto the front leg (root x +1)', 'R4-fix: front-foot lunge on the contact keys (S4b #8)'],
    keys, events: hitEvents(C2, 'atk2', [{ tick: C2.startup + C2.active, type: 'cancel_window_open', into: ['atk3', 'dash', 'jump'] }]), ik: twoHand(total(keys)) });
}
// atk3, the finisher: a full overhead slam from behind the shoulder to the floor. 4,5 | 1,2,2(+8 hold) | 14.
// Six frames (DESIGN_LOCK weapon_combo frames_per_hit [4,6]; the draft had seven): the second active
// frame eases into the slam, so ticks 2-3 of the sweep are in-betweens of two keys.
{
  const keys = [
    // R4-fix (motion critic 8): key 0 eases straight into the pull-back (it sat near the guard for 4 ticks, so the
    // finisher's anticipation started late); the slam hold lets go over its last ticks ('in4') instead of popping to guard
    { t: 4, ease: 'out2', ...stance, root: [-0.5, -13], spine: 10, neck: -4, hn: [6, -20], pole: -40, hf: 'pole', grip: -6, z: FAR_ARM_FRONT },
    { t: C3.startup - 4, ...stance, root: [-2, -14.5], spine: -10, neck: 6, ...strike(C3.arc.a0, 14), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD } },
    { t: 1, smear: true, ...stance, root: [-1, -15], spine: -4, neck: 2, ...strike(arcAt(C3, 1), 14), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD } },
    { t: 2, ease: 'linear', ...stance, root: [1, -15], spine: 6, ...strike(arcAt(C3, 2), 13), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD } },
    { t: C3.active - 3 + 8, ease: 'in4', ...stance, root: [2.5, -10.5], spine: 30, neck: -16, hn: [9.5, -8.5], pole: 16, slide: 2.2, hf: 'pole', grip: -5, z: FAR_ARM_FRONT },
    { t: C3.recovery - 8, ...guard },
  ];
  clip('atk3', { ref: 'S4b #7 (wind-up), #9 (slam)', critique: 'refs/motion/atk3/CRITIQUE.md',
    fixes: ['six frames, not seven', 'no pinned-foot stretch: the lunge is the body\'s own motion (COMBAT), both feet stay planted under it', 'near arm behind the hood on the overhead keys (the "beak" with no face)', 'far arm z over the cloak', 'hands never past the butt'],
    keys, events: hitEvents(C3, 'atk3', [{ tick: C3.startup, type: 'camera_shake' }]), ik: twoHand(total(keys)) });
}
// air attack (DESIGN_LOCK air_attack 4,2,2,8 = 4 / 4 / 8): a downward sweep under the body, legs tucked.
{
  const air = { fn: [3, -6, 10], ff: [-2, -5, 30] };
  const keys = [
    { t: AIR.startup, ...air, root: [0, -15.5], spine: -6, ...strike(AIR.arc.a0 - 40, 12, false), z: { ...FAR_ARM_FRONT, ...NEAR_ARM_UNDER_HEAD } },
    { t: 1, smear: true, ...air, root: [0, -15.5], spine: 2, ...strike(arcAt(AIR, 1), 10, false), z: FAR_ARM_FRONT },
    { t: 1, ...air, root: [0, -15.5], spine: 8, ...strike(arcAt(AIR, 2), 9.5, false), z: FAR_ARM_FRONT },
    { t: 1, fn: [2.5, -7, 10], ff: [-2.5, -6, 30], root: [0, -15.5], spine: 14, ...strike(arcAt(AIR, 3), 8, false), z: FAR_ARM_FRONT },
    { t: AIR.active - 3, fn: [2.5, -7.5, 10], ff: [-2.5, -6.5, 30], root: [0, -15.5], spine: 18, neck: -8, ...strike(arcAt(AIR, 4), 7, false), z: FAR_ARM_FRONT },
    { t: AIR.recovery, fn: [3, -4, -5], ff: [-3, -4.5, 35], root: [0, -15.5], spine: 6, hn: [7, -17], pole: 40, hf: 'pole', grip: -6, z: FAR_ARM_FRONT },
  ];
  clip('air_atk', { ref: 'S4b #10 (pole under the body)', keys, events: hitEvents(AIR, 'air_atk'), ik: { hand_f: [[0, total(keys) - 1]] } });
}
// The Vault (special): plant the pole ahead, push off; the flight pose holds until the apex.
{
  const keys = [
    { t: 3, ...stance, root: [0.5, -14], spine: 8, hn: [9, -17.5], pole: 10, hf: 'pole', grip: -6, z: FAR_ARM_FRONT },
    { t: VAULT.startup - 3, ...stance, root: [1.5, -12.5], spine: 18, neck: -8, hn: [8.5, -16], pole: 38, slide: -0.6, hf: 'pole', grip: -6, z: FAR_ARM_FRONT },
    { t: VAULT.active, root: [0, -15.5], spine: 30, neck: -18, fn: [-2, -2.5, 50], ff: [-5, -4.5, 60], hn: [4, -13], pole: 78, slide: -6, hf: 'pole', grip: -5, z: FAR_ARM_FRONT },
  ];
  clip('vault', { ref: 'DESIGN_LOCK weapons.ferry_pole.special', keys, events: [{ tick: VAULT.startup, type: 'vault_launch' }], ik: { foot_n: [[0, VAULT.startup - 1]], foot_f: [[0, VAULT.startup - 1]], hand_f: [[0, total(keys) - 1]] } });
  clip('vault_fly', { loop: true, speed: 250, vy: -200, ref: 'S4b #11 (the leap)', keys: [
    { t: 5, root: [0, -15.5], spine: 28, neck: -20, fn: [-1, -6, 40], ff: [-5, -5, 70], hn: [7, -17], pole: -25, af: [-60, -40] },
    { t: 5, root: [0, -15.5], spine: 28, neck: -20, fn: [-0.5, -6.5, 40], ff: [-5.5, -5.5, 70], hn: [7, -17], pole: -25, af: [-70, -35] },
  ] });
}

// ---- plunge: hang (the 6-tick hover), fall (loop), land (impact + recovery = 14) ----------------------
// S4b #10. CRITIQUE plunge: "raise the pole hand above the head so the hang reads as a wind-up";
// fall "keep the tucked legs ... point the pole straight down so the cap sits 4-6 px below the
// boots", "add a second pose"; impact "re-key from f26" (both knees forward); "make the impact
// frame 1-2 ticks ... remove the hitstop event"; recovery keeps the pole: "wrench the pole out of
// the ground ... pole back to vertical at idle" (here a half turn of the staff back to tip-up).
clip('plunge_hang', { ref: 'S4b #10, plunge video f10', critique: 'refs/motion/plunge/CRITIQUE.md', fixes: ['pole raised overhead, point down: a wind-up, not a cling'],
  keys: [{ t: 6, root: [0, -15.5], spine: -6, neck: 4, fn: [3.5, -8, 10], ff: [1, -7, 20], hn: [5.5, -28], pole: 90, slide: -2, hf: 'pole', grip: 5, z: FAR_ARM_FRONT }], ik: { hand_f: [[0, 5]] } });
clip('plunge_fall', { loop: true, vy: 600, ref: 'S4b #10', critique: 'refs/motion/plunge/CRITIQUE.md', fixes: ['knees drawn up, pole point leading below the boots', 'two poses (the draft loop was static)'],
  keys: [
    { t: 2, root: [0, -15.5], spine: 4, fn: [3, -7, 15], ff: [0.5, -6, 25], hn: [6, -22], pole: 90, slide: -4, hf: 'pole', grip: 5, z: FAR_ARM_FRONT, tr: { c_hb: [2, 1] } },
    { t: 2, root: [0, -15], spine: 4, fn: [3.3, -7.6, 15], ff: [0.8, -6.6, 25], hn: [6, -21.5], pole: 90, slide: -4, hf: 'pole', grip: 5, z: FAR_ARM_FRONT, tr: { c_hb: [3, 1] } },
  ], ik: { hand_f: [[0, 3]] } });
clip('plunge_land', { ref: 'plunge video f26 (squat), f113-116 (stand with the pole)', critique: 'refs/motion/plunge/CRITIQUE.md',
  fixes: ['both knees forward on the impact (f23 had a reversed far knee)', 'no hitstop event in the clip: combat owns it', 'the hero keeps the pole', 'soles pinned'],
  keys: [
    { t: 6, root: [0, -9.8], spine: 20, neck: -10, fn: [3, G], ff: [-3, G], hn: [6, -13], pole: 90, slide: -13, hf: 'pole', grip: 5, z: FAR_ARM_FRONT },
    { t: 4, root: [0, -12.5], spine: 10, neck: -4, fn: [3, G], ff: [-3, G], hn: [6, -15.5], pole: 170, slide: -3, hf: 'pole', grip: -6, z: FAR_ARM_FRONT },
    { t: 4, root: [0, -14.2], spine: 4, fn: [2, G], ff: [-2.5, G], hn: [8, -17.5], pole: -88, slide: -3, af: [10, -30] },
  ], events: [{ tick: 0, type: 'land_heavy' }], ik: { ...both(14), hand_f: [[0, 9]] } });

// ---- hurt (3, 8) --------------------------------------------------------------------------------------
// S4b #11 reads as a leap (INDEX) and the video recoil reads as a cast, so this is hand-keyed from
// CRITIQUE hurt "Interim": "k0: spine about -22, head about -20; shoulders +40 to +60 (trailing
// back), elbows about -50; root x about -1; k1: spine about -8; arms halfway back to hanging;
// add shoulder_f and elbow_f explicitly". All four arm joints are keyed on both keys.
clip('hurt', { ref: 'CRITIQUE hurt (interim spec)', critique: 'refs/motion/hurt/CRITIQUE.md',
  fixes: ['torso and head thrown back, arms trail (the reference reached forward)', 'far arm keyed on both keys (it popped to rest)', 'head keyed'],
  keys: [
    { t: 3, root: [-1, -15], spine: -24, neck: -6, head: -20, fn: [5, -4, -22], ff: [2, -2.6, -6], an: [50, -50], af: [45, -50], pole: -50, tr: { c_hf: [3.5, -1.5], c_hb: [1, 1.5] } },
    { t: 8, root: [-0.5, -14.6], spine: -8, neck: -2, head: -8, fn: [3, -2.6, -10], ff: [-0.5, -2, 8], an: [15, -40], af: [15, -40], pole: -70, tr: { c_hf: [2, -1] } },
  ] });

// ---- death (4,4,6,6,8,8,10,12,30 = 88) ----------------------------------------------------------------
// S4b #14 (the kneel leaning on the pole). CRITIQUE death: kneel hips "about -9.3 (k3), -7 (k4),
// -7.2 (k5), -7.5 (k6, k7), -6.8 (k8)"; "both knees are down side by side"; "pin both feet ... for
// k0-k3"; head "+15 through the buckle, level on the upright kneel, tucked about +30 on the fold";
// soles lie along the floor behind the knees. The hand slides down the planted pole; the pole falls
// with the fold. The heart gutters (keyed emissive); the eye shuts on the last key.
{
  const kneelN = [-1.5, -1.2, 180], kneelF = [-2.5, -1.2, 180];
  const keys = [
    { t: 4, root: [-0.5, -14.5], spine: 16, neck: 8, head: 15, fn: [1, G], ff: [-1.5, G], hn: [8, -17], pole: -86, slide: -3, af: [-50, -110], emis: { heart: 1 }, z: FAR_ARM_FRONT },
    { t: 4, root: [-1.3, -13.5], spine: 22, neck: 8, head: 15, fn: [1, G], ff: [-1.5, G], hn: [8, -16.5], pole: -86, slide: -2.5, af: [-50, -110], emis: { heart: 0.8 }, z: FAR_ARM_FRONT },
    { t: 6, root: [-2, -12], spine: 29, neck: 8, head: 15, fn: [1, G], ff: [-1.5, G], hn: [7.5, -15.5], pole: -86, slide: -1.5, af: [-50, -110], emis: { heart: 0.9 }, z: FAR_ARM_FRONT },
    { t: 6, root: [-1.5, -9.3], spine: 26, neck: 8, head: 15, fn: [1, G], ff: [-1.5, G], hn: [7.5, -13.5], pole: -87, slide: 0.5, af: [-50, -110], emis: { heart: 0.5 }, z: FAR_ARM_FRONT },
    { t: 8, root: [-1, -7], spine: 14, neck: 6, head: 8, fn: kneelN, ff: kneelF, hn: [7, -12.5], pole: -88, slide: 1.5, af: [-40, -100], emis: { heart: 0.7 }, z: FAR_ARM_FRONT },
    { t: 8, root: [0, -7.2], spine: 6, neck: 0, head: 0, fn: kneelN, ff: kneelF, hn: [7, -11.5], pole: -88, slide: 2.5, af: [10, -30], emis: { heart: 0.3 } },
    { t: 10, root: [0.5, -7.5], spine: 30, neck: 10, head: 20, fn: kneelN, ff: kneelF, hn: [8, -9], pole: -84, slide: 5, af: [-20, -50], emis: { heart: 0.4 } },
    { t: 12, root: [1, -7.5], spine: 62, neck: 14, head: 30, fn: kneelN, ff: kneelF, hn: [9, -4], pole: -24, slide: 0, af: [-50, -40], emis: { heart: 0.15 }, tr: { c_hb: [1, 5], c_bk: [0, 2.5], c_hf: [2, 0] } },
    { t: 30, root: [1, -6.8], spine: 76, neck: 14, head: 30, fn: kneelN, ff: kneelF, hn: [9, -2.2], pole: 0, slide: -2, af: [-60, -30], emis: { heart: 0 }, shut: true, tr: { c_hb: [1.5, 7], c_bk: [0, 3.5], c_hf: [3, 0] } },
  ];
  clip('death', { ref: 'S4b #14, death video f14-66', critique: 'refs/motion/death/CRITIQUE.md',
    fixes: ['kneel hips at half standing height (the draft knelt at -11..-14)', 'far leg = the near leg, both knees down', 'soles flat behind the knees', 'feet pinned through the buckle', 'head bow keyed', 'mask stays in profile'],
    keys, events: [{ tick: 20, type: 'knees_down' }, { tick: 58, type: 'dissolve' }], ik: { foot_n: [[0, 19]], foot_f: [[0, 19]] } });
}

// ---- skill_cast (4,3,3 | 3,3 | 16; spawn on the first active tick) ---------------------------------------
// CRITIQUE skill_cast: "set elbow_n to about 0-5 ... hand at shoulder height"; "k4: push 1-2 px
// further"; "keep the wind-up stance into the release"; "k5: use f81 (arm nearly down)"; "push the
// k2 elbow forward and up so it breaks the hood outline. Ship hand_glow as a hand stamp"; "hand
// the pole to the far hand". Here the pole stays in its (near) hand, planted behind, and the free
// (far) arm casts in front of the cloak: the same picture, without re-parenting the weapon.
{
  const st = { fn: [2, G], ff: [-2.5, G], hn: [-4, -16.5], pole: -96, slide: -2.5, z: { ...FAR_ARM_FRONT, ...POLE_BEHIND }, show: ['cast_glow'] };
  const keys = [
    { t: 4, ...st, root: [-0.5, -14], spine: -2, hf: [7, -19], emis: { cast_glow: 0.3 } },
    { t: 3, ...st, root: [-0.5, -14], spine: -4, hf: [6, -23.5], bf: 1, emis: { cast_glow: 0.6 } },
    { t: 3, ...st, root: [-1, -14], spine: -6, neck: 4, hf: [5.5, -26.5], bf: 1, emis: { cast_glow: 1 } },
    { t: 3, ...st, root: [0.5, -14], spine: 6, neck: -4, hf: [10, -22], emis: { cast_glow: 1 } },
    { t: 3, ...st, root: [1, -14], spine: 10, neck: -6, hf: [10.9, -21.6], emis: { cast_glow: 0.8 } },
    { t: 16, ...st, root: [0, -14.5], spine: 2, hf: [5, -15], emis: { cast_glow: 0 } },
  ];
  clip('skill_cast', { ref: 'refs/motion/stills/costume-cast-0.png', critique: 'refs/motion/skill_cast/CRITIQUE.md',
    fixes: ['thrust arm straight at shoulder height', 'follow-through pushed further with the torso', 'no stance swap at the release', 'recovery key is the arm nearly down', 'the casting hand carries light (cast_glow part)', 'the pole is out of the casting hand'],
    keys, events: [{ tick: 10, type: 'spawn' }], ik: { ...both(32), hand_n: [[0, 31]] } });
}

/** Clip JSON (joint angles): what the tools dump and refs/motion/<clip>/<clip>.clean.json holds. */
export const heroClipJSON = (name) => JSON.parse(JSON.stringify(SRC[name]));
export const HERO_CLIP_NAMES = Object.freeze(Object.keys(SRC));
/** Loaded clips by name. */
export const HERO_CLIPS = Object.freeze(Object.fromEntries(Object.entries(SRC).map(([n, j]) => [n, loadClip(j)])));

/** Where each clip's cleaned JSON lives under refs/motion/ (file -> clip names; tools/checks/hero.mjs writes and checks them). */
export const CLEAN_FILES = Object.freeze({
  'idle/idle.clean.json': ['idle'], 'stillness/stillness.clean.json': ['stillness'], 'run/run.clean.json': ['run', 'skid', 'run_start', 'turn', 'land_run'],
  'jump/jump.clean.json': ['takeoff', 'rise', 'apex', 'fall', 'land', 'land_heavy', 'double_jump'], 'dash/dash.clean.json': ['dash', 'dash_out'],
  'wall_jump/wall_jump.clean.json': ['wall_slide', 'wall_jump'], 'atk1/atk1.clean.json': ['atk1'], 'atk2/atk2.clean.json': ['atk2'], 'atk3/atk3.clean.json': ['atk3'],
  'air_atk/air_atk.clean.json': ['air_atk'], 'vault/vault.clean.json': ['vault', 'vault_fly'], 'plunge/plunge.clean.json': ['plunge_hang', 'plunge_fall', 'plunge_land'],
  'hurt/hurt.clean.json': ['hurt'], 'death/death.clean.json': ['death'], 'skill_cast/skill_cast.clean.json': ['skill_cast'],
});

/** DESIGN_LOCK player.animations id -> the clip(s) that implement it (tools/checks/hero.mjs compares the ticks). */
export const LOCK_ANIMS = Object.freeze({
  idle: 'idle', stillness: 'stillness', run: 'run', run_start: 'run_start', run_stop: 'skid', turn: 'turn', double_jump: 'double_jump', jump_takeoff: 'takeoff', jump_rise: 'rise', jump_apex: 'apex', jump_fall: 'fall',
  land: 'land', land_heavy: 'land_heavy', wall_slide: 'wall_slide', wall_jump: 'wall_jump', hurt: 'hurt', death: 'death', mask_skill: 'skill_cast', air_attack: 'air_atk',
});
