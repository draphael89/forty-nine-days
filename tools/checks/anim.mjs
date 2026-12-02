// ANIM checks (R3, owner ART): rig, clips, IK, springs, secondary motion, rasteriser.
// Each check that stands for something seen has a negative control that MUST fail; if a control
// passes, the check itself is broken and this file fails (game-agent-harness locked practice).
//   node tools/checks/anim.mjs

import {
  createRig, createPose, rasterize, rigBuffer, loadClip, clipEvents, solveTwoBone, createSpring, springStep,
  HERO_RIG, HERO_CLIPS, RUN_KEYS, heroClipJSON, createAnimator, stillPose,
} from '../../src/engine/anim/index.js';

let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const bytesEq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const AX = HERO_RIG.buf.ax, AY = HERO_RIG.buf.ay;

/** rasterise frame f of a clip on a fresh rig (scarf settled), facing */
function still(clip, f, facing = 1, rigOpts) {
  const rig = createRig(HERO_RIG, rigOpts), p = createPose(rig), b = rigBuffer(rig);
  stillPose(rig, clip, f, facing, p);
  rasterize(rig, p, b, { facing });
  return { rig, p, b };
}
/** lower-body colour pixels (below the hip line), excluding the scarf (emissive) */
function lowerBody(b) {
  const out = new Uint32Array(b.w * 15);
  for (let y = AY - 15; y < AY; y++) for (let x = 0; x < b.w; x++) {
    const o = (y * b.w + x) * 4;
    out[(y - AY + 15) * b.w + x] = b.color[o + 3] && b.data[o + 1] === 0 ? ((b.color[o] << 16) | (b.color[o + 1] << 8) | b.color[o + 2]) + 1 : 0;
  }
  return out;
}
const diffCount = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };

// ---- 1. clip format validation --------------------------------------------------------------------
{
  let threw = 0;
  for (const bad of [{ id: 'x', frames: [{ pose: {}, ticks: 1.5 }] }, { id: 'x', frames: [{ pose: {}, ticks: 2, ease: 'wobble' }] }, { id: 'x', frames: [{ pose: {}, ticks: 2 }], events: [{ tick: 2, type: 'sfx' }] }, { id: 'x', frames: [{ pose: 'nope', ticks: 2 }] }]) {
    try { loadClip(bad); } catch { threw++; }
  }
  let good = true; try { loadClip(heroClipJSON('run')); } catch { good = false; }
  const run = HERO_CLIPS.run, idle = HERO_CLIPS.idle;
  if (threw !== 4) fail('clip-format', `${threw}/4 bad clips rejected`);
  else if (!good) fail('clip-format', 'the hero run clip JSON round trip failed to load');
  else if (run.length !== 20 || run.frames.length !== 10 || idle.length !== 40 || idle.frames.length !== 4) fail('clip-format', `run ${run.frames.length}x=${run.length}, idle ${idle.frames.length}x=${idle.length} (DESIGN_LOCK: run 10x2, idle 4x10)`);
  else pass('clip-format', 'non-integer ticks, unknown ease, late event, unknown pose all rejected; run 10 frames/20 ticks, idle 4/40 match DESIGN_LOCK; JSON round trip loads');
}

// ---- 2. run cycle: opposite strides swap the lower body; no duplicate frames ---------------------
{
  const measure = (clip) => {
    const fr = [];
    for (let f = 0; f < 10; f++) { const s = still(clip, f); fr.push({ lb: lowerBody(s.b), dx: s.rig.sx[s.rig.jointIndex.ankle_n] - s.rig.sx[s.rig.jointIndex.ankle_f] }); }
    const opp = diffCount(fr[0].lb, fr[5].lb);
    let minAdj = Infinity;
    for (let f = 0; f < 10; f++) minAdj = Math.min(minAdj, diffCount(fr[f].lb, fr[(f + 1) % 10].lb));
    return { opp, minAdj, swap: Math.sign(fr[0].dx) !== Math.sign(fr[5].dx) && fr[0].dx !== 0 };
  };
  const ok = measure(HERO_CLIPS.run);
  const frozenJSON = heroClipJSON('run'); frozenJSON.id = 'check.frozen'; frozenJSON.frames.forEach((f) => { f.pose = 'r0'; });
  const ctl = measure(loadClip(frozenJSON));
  const good = (m) => m.opp >= 20 && m.minAdj >= 4 && m.swap;
  if (!good(ok)) fail('run-strides', `frame 0 vs 5 lower body differs by ${ok.opp} px, min adjacent ${ok.minAdj}, legs swap ${ok.swap}`);
  else if (good(ctl)) fail('run-strides', 'CONTROL PASSED: a frozen run (one pose) was not caught');
  else pass('run-strides', `frames 0 vs 5: ${ok.opp} lower-body px differ, near/far ankles swap sides; every adjacent pair differs (min ${ok.minAdj} px); frozen-run control: ${ctl.opp} px (caught)`);
}

// ---- 3. planted foot stays put in the world on contact frames ------------------------------------
{
  const drift = (speed) => {
    const xs = [];
    for (const f of RUN_KEYS.contactFrames) {
      const s = still(HERO_CLIPS.run, f), j = s.rig.jointIndex.ankle_n;
      xs.push(s.rig.sx[j] + (speed / 60) * 2 * f);
      // the planted foot's lowest pixel must touch the ground row
      let low = -1; for (let y = s.b.h - 1; y >= 0 && low < 0; y--) for (let x = 0; x < s.b.w; x++) if (s.b.color[(y * s.b.w + x) * 4 + 3]) { low = y; break; }
      if (low !== AY - 1 && low !== AY) return { range: 99, low };
    }
    return { range: Math.max(...xs) - Math.min(...xs), xs };
  };
  const ok = drift(RUN_KEYS.speed), ctl = drift(RUN_KEYS.speed * 0.5);
  if (ok.range > 1.5) fail('foot-plant', `near ankle drifts ${ok.range.toFixed(2)} px over contact frames ${JSON.stringify(ok.xs)}`);
  else if (ctl.range <= 1.5) fail('foot-plant', 'CONTROL PASSED: a half-speed root (sliding feet) was not caught');
  else pass('foot-plant', `near ankle world x spread ${ok.range.toFixed(2)} px over contact frames 0-2 at 140 px/s (limit 1.5, outline row on the ground); half-speed control slides ${ctl.range.toFixed(1)} px (caught)`);
}

// ---- 4. quantised angles do not flicker between adjacent ticks ------------------------------------
{
  const flicker = (opts, drive) => {
    const rig = createRig(HERO_RIG, opts), p = createPose(rig), b = rigBuffer(rig), prev = new Uint8Array(b.color.length);
    rig.sample(HERO_CLIPS.idle, 0, p);
    const base = p.rot[rig.jointIndex.shoulder_n];
    let changes = 0;
    for (let t = 0; t < 120; t++) {
      rig.sample(HERO_CLIPS.idle, 0, p);
      p.rot[rig.jointIndex.shoulder_n] = base + drive(t);
      rasterize(rig, p, b, { facing: 1 });
      if (t && !bytesEq(prev, b.color)) changes++;
      prev.set(b.color);
    }
    return changes;
  };
  // a slow jitter of +-3 deg sitting right on a 22.5 deg step boundary (shoulder_n world angle 90+base)
  const r = createRig(HERO_RIG), p0 = createPose(r); r.sample(HERO_CLIPS.idle, 0, p0); r.fk(p0, 1);
  const raw = r.rawW[r.jointIndex.shoulder_n], boundary = (Math.floor(raw / 22.5) + 0.5) * 22.5, off = boundary - raw;
  const jitter = (t) => off + 3 * Math.sin(t * 0.37);
  const q = flicker({}, jitter), noQ = flicker({ quantise: false }, jitter), noH = flicker({ hysteresis: 0 }, jitter);
  const drift = flicker({}, (t) => (t / 120) * 50);       // a slow 50 deg drift crosses ~2 steps
  if (q > 1) fail('angle-no-flicker', `quantised + hysteresis rig changed ${q} times under a +-3 deg jitter`);
  else if (noQ <= 10) fail('angle-no-flicker', `CONTROL PASSED: the unquantised rig changed only ${noQ} times`);
  else if (noH <= 10) fail('angle-no-flicker', `CONTROL PASSED: quantised without hysteresis changed only ${noH} times`);
  else if (drift > 4) fail('angle-no-flicker', `a 50 deg drift over 120 ticks changed the raster ${drift} times (expected <= 4)`);
  else pass('angle-no-flicker', `+-3 deg jitter on a step boundary for 120 ticks: ${q} raster change(s); controls: unquantised ${noQ}, no hysteresis ${noH} (both caught); 50 deg drift: ${drift} changes`);
}

// ---- 5. determinism of the full per-tick path (anim + IK + secondary + raster) --------------------
{
  const run = (skip) => {
    const rig = createRig(HERO_RIG), b = rigBuffer(rig), a = createAnimator(rig), hs = [];
    a.play(HERO_CLIPS.run);
    for (let k = 0; k < skip; k++) a.update(null);
    let wx = 0;
    for (let t = 0; t < 120; t++) {
      const p = a.update(null);
      rig.applyLayers(p, { vx: 140, tick: t, landTicks: t >= 60 ? t - 60 : 99 });
      rig.fk(p, 1); wx += 140 / 60; rig.stepSecondary(1 / 60, wx, 0);
      rasterize(rig, p, b, { facing: 1 });
      let h = 0x811c9dc5; for (let i = 0; i < b.color.length; i++) { h ^= b.color[i]; h = Math.imul(h, 0x01000193); } hs.push(h >>> 0);
    }
    return hs;
  };
  const a = run(0), b = run(0), c = run(1);
  const same = a.every((v, i) => v === b[i]);
  const ctlSame = a.every((v, i) => v === c[i]);
  if (!same) fail('rig-determinism', 'two identical 120-tick runs hashed differently');
  else if (ctlSame) fail('rig-determinism', 'CONTROL PASSED: starting one tick later produced identical frames');
  else pass('rig-determinism', `120 ticks of clip + layers + secondary + raster hash identically twice; starting one tick later differs (control caught)`);
}

// ---- 6. facing flip mirrors the skeleton (normals flip), hit flash keeps shape ---------------------
{
  const r1 = still(HERO_CLIPS.run, 3, 1), r2 = still(HERO_CLIPS.run, 3, -1);
  const b1 = r1.b, b2 = r2.b;
  let match = 0, cov = 0, nxOk = 0, nxN = 0;
  for (let y = 0; y < b1.h; y++) for (let x = 0; x < b1.w; x++) {
    const i = (y * b1.w + x) * 4, m = (y * b1.w + (2 * AX - 1 - x)) * 4;
    if (!b1.color[i + 3]) continue;
    cov++;
    if (2 * AX - 1 - x >= 0 && 2 * AX - 1 - x < b1.w && b2.color[m + 3]) {           // coverage (colours differ: the shading key stays upper-left on screen)
      match++;
      if (b1.data[i + 2] !== 128 && !b1.data[i + 1]) /* skip emissive: the scarf's world wind is not mirrored */ { nxN++; if (Math.abs((b1.data[i + 2] - 128) + (b2.data[m + 2] - 128)) <= 1) nxOk++; }
    }
  }
  // control: mirroring the finished buffer WITHOUT negating normal x must fail the normal test
  let ctlOk = 0; for (let y = 0; y < b1.h; y++) for (let x = 0; x < b1.w; x++) { const i = (y * b1.w + x) * 4; if (b1.color[i + 3] && b1.data[i + 2] !== 128 && Math.abs(2 * (b1.data[i + 2] - 128)) <= 1) ctlOk++; }
  const fl = createRig(HERO_RIG), pf = createPose(fl), bf = rigBuffer(fl);
  stillPose(fl, HERO_CLIPS.idle, 0, 1, pf); rasterize(fl, pf, bf, { flash: 1 });
  const base = still(HERO_CLIPS.idle, 0).b;
  let flashBad = 0; for (let i = 0; i < bf.w * bf.h; i++) if (bf.color[i * 4 + 3] && (bf.data[i * 4 + 2] !== base.data[i * 4 + 2] || bf.data[i * 4] !== base.data[i * 4])) flashBad++;
  const ws = r2.rig.sx[r2.rig.jointIndex.weapon] === r2.rig.sx[r2.rig.jointIndex.hand_n];
  if (match / cov < 0.97) fail('facing-flip', `only ${((match / cov) * 100).toFixed(1)}% of covered pixels mirror`);
  else if (nxOk / nxN < 0.97) fail('facing-flip', `normal x negated on ${nxOk}/${nxN} mirrored px`);
  else if (ctlOk / nxN > 0.5) fail('facing-flip', 'CONTROL PASSED: un-negated normals passed the normal test');
  else if (flashBad) fail('facing-flip', `hit flash changed height/normals on ${flashBad} px`);
  else if (!ws) fail('facing-flip', 'weapon socket left the near hand when facing left');
  else pass('facing-flip', `facing -1 coverage is the mirror on ${((match / cov) * 100).toFixed(1)}% of px with normal x negated (${nxOk}/${nxN}); un-negated control caught; flash keeps height + normals; weapon follows the near hand`);
}

// ---- 7. events, IK, springs ---------------------------------------------------------------------
{
  const got = []; clipEvents(HERO_CLIPS.run, 0, 40, (e) => got.push(e.tick)); const loopTicks = got.join(',');
  const wrapped = []; clipEvents(HERO_CLIPS.run, 15, 25, (e) => wrapped.push(e.foot));
  const out = new Float64Array(3);
  solveTwoBone(0, 0, 7, 7, 4, 12, 1, out);
  const mx = Math.cos(out[0] * Math.PI / 180) * 7, my = Math.sin(out[0] * Math.PI / 180) * 7;
  const ex = mx + Math.cos(out[1] * Math.PI / 180) * 7, ey = my + Math.sin(out[1] * Math.PI / 180) * 7;
  const knee = mx > 2;                                      // knee bends forward (+x) for bend = +1
  const s1 = createSpring(3, 0.4), s2 = createSpring(3, 0.4); s1.v = s2.v = 50; springStep(s1, 1 / 30); springStep(s2, 1 / 60); springStep(s2, 1 / 60);
  const errs = [];
  if (loopTicks !== '0,10,0,10') errs.push(`footstep ticks over 40 ticks: ${loopTicks}`);
  if (wrapped.join(',') !== 'n') errs.push(`wrap 15..25: ${wrapped}`);
  if (Math.hypot(ex - 4, ey - 12) > 0.01 || !knee) errs.push(`ik end ${ex.toFixed(2)},${ey.toFixed(2)} knee x ${mx.toFixed(2)}`);
  if (Math.abs(s1.x - s2.x) > 1e-9) errs.push('spring not exact under step splitting');
  if (errs.length) fail('events-ik-springs', errs.join('; '));
  else pass('events-ik-springs', 'footsteps fire on ticks 0/10 every cycle (wrap ok); two-bone IK hits the target with the knee forward; closed-form spring exact under step splitting');
}

// ---- 8. procedural layers reach the pixels (lean, landing squash, breathing) ---------------------
{
  const diff = (o1, o2) => {
    const r = createRig(HERO_RIG), p = createPose(r), q = createPose(r), b1 = rigBuffer(r), b2 = rigBuffer(r);
    stillPose(r, HERO_CLIPS.run, 2, 1, p); r.applyLayers(p, o1); rasterize(r, p, b1, {});
    stillPose(r, HERO_CLIPS.run, 2, 1, q); r.applyLayers(q, o2); rasterize(r, q, b2, {});
    let n = 0; for (let i = 0; i < b1.color.length; i += 4) if (b1.color[i] !== b2.color[i] || b1.color[i + 3] !== b2.color[i + 3]) n++;
    return n;
  };
  const lean = diff({ vx: 140 }, { vx: 0 }), leanCtl = diff({ vx: 140, lean: 0 }, { vx: 0 });
  const land = diff({ landTicks: 0 }, {}), breath = diff({ breath: 1, tick: 36 }, { breath: 1, tick: 108 });
  if (!lean || !land || !breath) fail('layers-visible', `px changed: lean ${lean}, land ${land}, breath ${breath}`);
  else if (leanCtl) fail('layers-visible', `CONTROL PASSED: lean weight 0 still changed ${leanCtl} px`);
  else pass('layers-visible', `lean at 140 px/s changes ${lean} px, landing squash ${land}, breath peak vs trough ${breath}; lean weight 0 changes nothing (control)`);
}

// ==== R4 (HERO ANIMATOR + RIGGER): the opt-in rig features the real hero is built on ===================
import { poseFromJSON, poseToJSON, blendPose } from '../../src/engine/anim/index.js';
import { stepChain, createChain, resetChain } from '../../src/engine/anim/index.js';
const TINY = (over = {}) => ({
  id: 'check.tiny', H: 16, buf: { w: 40, h: 40, ax: 20, ay: 30 }, outline: 0x0d0b14,
  joints: [{ name: 'root', parent: null, off: [0, 0], rest: 0 }, { name: 'a', parent: 'root', off: [0, -4], rest: -30, steps: 32 }, { name: 'b', parent: 'a', off: [12, 0], rest: 0, ...(over.lag === false ? {} : { lag: [1, 1] }) },
    { name: 'c', parent: 'root', off: [0, 0], rest: 90, steps: 32 }, { name: 'd', parent: 'c', off: [6, 0], rest: 0, steps: 32 }, { name: 'e', parent: 'd', off: [6, 0], rest: -90 }],
  parts: [{ name: 'stick', kind: 'line', a: 'a', b: 'b', ramp: 'hero.ferry_wood', base: 2, unshaded: true, thin: over.thin ?? true, noOutline: over.noOutline ?? true },
    { name: 'leg', kind: 'capsule', even: true, a: 'c', b: 'd', r0: 1, r1: 1, ramp: 'hero.hero_ink', base: 2 }, { name: 'shin', kind: 'capsule', even: true, a: 'd', b: 'e', r0: 1, r1: 1, ramp: 'hero.hero_ink', base: 2 },
    { name: 'badge', kind: 'ellipse', frame: 'root', c: [0, -8], rx: 2, ry: 2, ramp: 'hero.hero_bone', base: 2, hidden: true }],
  rest: { root: [0, -13], rot: {} }, lag: { kx: 0.03, maxX: 4, ky: 0.01, maxUp: 3, maxDown: 1 },
});
const countPart = (rig, b, name) => { let n = 0; const id = rig.partIndex[name] + 1; for (let i = 0; i < b.w * b.h; i++) if (rig.partId[i] === id) n++; return n; };
const countOutline = (rig, b) => { let n = 0; for (let i = 0; i < b.w * b.h; i++) if (rig.partId[i] === 255) n++; return n; };

// ---- 9. pose channels: tr, hide / show, z and emis survive JSON; blends interpolate tr; R3 clips are untouched ----
{
  const rig = createRig(TINY()), b = rigBuffer(rig);
  const j = { root: [0, -13], rot: { a: 10 }, tr: { b: [3, 0] }, show: ['badge'], z: { stick: 9 }, emis: { leg: 0.5 } };
  const p = poseFromJSON(rig, j), back = poseToJSON(rig, p);
  rasterize(rig, p, b, {}); const shown = countPart(rig, b, 'badge');
  const q = poseFromJSON(rig, { root: [0, -13] }); rasterize(rig, q, b, {}); const hiddenPx = countPart(rig, b, 'badge');
  rig.fk(q, 1); const bx0 = rig.jx[rig.jointIndex.b]; rig.fk(p, 1); const moved = Math.hypot(rig.jx[rig.jointIndex.b] - bx0, 0);
  const mid = createPose(rig); blendPose(q, p, 0.5, mid);
  const r3 = JSON.stringify(heroClipJSON('run').poses.r0), r3Keys = Object.keys(heroClipJSON('run').poses.r0).sort().join(',');
  let threw = false; try { poseFromJSON(rig, { tr: { nope: [1, 0] } }); } catch { threw = true; }
  const errs = [];
  if (JSON.stringify(back.tr) !== '{"b":[3,0]}' || JSON.stringify(back.show) !== '["badge"]' || back.z?.stick !== 9 || back.emis?.leg !== 0.5) errs.push(`round trip lost channels: ${JSON.stringify(back)}`);
  if (!shown || hiddenPx) errs.push(`hidden part: ${hiddenPx} px by default, ${shown} px when shown`);
  if (moved < 1) errs.push('tr did not move the joint');
  if (Math.abs(mid.tr[rig.jointIndex.b * 2] - 1.5) > 1e-9) errs.push('blendPose does not interpolate tr');
  if (r3Keys !== 'root,rot') errs.push(`an R3 clip pose gained keys: ${r3Keys} ${r3.length}`);
  if (!threw) errs.push('CONTROL PASSED: tr on an unknown joint did not throw');
  if (errs.length) fail('pose-channels', errs.join('; '));
  else pass('pose-channels', `tr / show / z / emis round-trip through pose JSON, a hidden part draws ${shown} px only when shown, tr moves its joint ${moved.toFixed(1)} px and blends linearly; the R3 run clip's poses still hold only root + rot; unknown joint throws`);
}

// ---- 10. IK at full weight is drawn exact; thin lines survive cleanup; noOutline; lag joints follow the anchor ----
{
  const reach = (exact) => {
    const rig = createRig(TINY()), ji = rig.jointIndex; let worst = 0;
    // the limb table needs the humanoid names: use the placeholder rig for the foot solve
    const hr = createRig(HERO_RIG), hp = createPose(hr), hj = hr.jointIndex;
    for (let k = 0; k < 24; k++) { const tx = -4 + k * 0.37, ty = -1.5 - (k % 5) * 0.7; hr.sample(HERO_CLIPS.idle, 0, hp); hr.solveIK(hp, { foot_n: [tx, ty, 1, 0, exact ? 1 : 0] }); hr.fk(hp, 1); worst = Math.max(worst, Math.hypot(hr.jx[hj.ankle_n] - tx, hr.jy[hj.ankle_n] - ty)); }
    void rig; void ji;
    return worst;
  };
  const ex = reach(true), q = reach(false);
  const lineOf = (over) => { const rig = createRig(TINY(over)), b = rigBuffer(rig), p = poseFromJSON(rig, { root: [0, -13] }); rasterize(rig, p, b, {}); return { stick: countPart(rig, b, 'stick'), outline: countOutline(rig, b), rig, b }; };
  const thin = lineOf({}), thick = lineOf({ thin: false }), outlined = lineOf({ noOutline: false });
  // even capsule: a vertical 2 px limb
  let w2 = true; { const { rig, b } = thin; const id = rig.partIndex.leg + 1; for (let y = 0; y < b.h; y++) { let n = 0; for (let x = 0; x < b.w; x++) if (rig.partId[y * b.w + x] === id) n++; if (n && n !== 2) w2 = false; } }
  const lagOf = (over, turn) => {
    const rig = createRig(TINY(over)), p = poseFromJSON(rig, { root: [0, -13] }), ji = rig.jointIndex; let x = 0;
    rig.fk(p, 1); const rest = rig.jx[ji.b];
    for (let t = 0; t < 40; t++) { x += 140 / 60; rig.fk(p, 1); rig.stepSecondary(1 / 60, x, 0); }
    rig.fk(p, 1); const run = rig.jx[ji.b] - rest;
    rig.fk(p, turn ? -1 : 1); const after = rig.jx[ji.b] - rest;
    return { run, after };
  };
  const lag = lagOf({}, true), noLag = lagOf({ lag: false }, false);
  const errs = [];
  if (ex > 0.01) errs.push(`exact IK misses its target by ${ex.toFixed(3)} px`);
  if (q <= 0.3) errs.push(`CONTROL PASSED: quantised IK (exact off) missed by only ${q.toFixed(2)} px`);
  if (thin.stick < 10) errs.push(`thin line drew ${thin.stick} px`);
  if (thick.stick >= thin.stick) errs.push(`CONTROL PASSED: without 'thin' the diagonal line kept ${thick.stick}/${thin.stick} px`);
  if (outlined.outline <= thin.outline) errs.push(`CONTROL PASSED: noOutline made no difference (${thin.outline} vs ${outlined.outline} outline px)`);
  if (!w2) errs.push('an even capsule of radius 1 is not 2 px wide');
  if (!(lag.run < -2)) errs.push(`lag joint moved ${lag.run.toFixed(2)} px at 140 px/s (expected to trail by > 2)`);
  if (!(lag.after > 2)) errs.push(`after a turn the cloth should still be on its old WORLD side (rig-space ${lag.after.toFixed(2)})`);
  if (noLag.run !== 0) errs.push('CONTROL PASSED: a joint without lag moved');
  if (errs.length) fail('rig-r4-features', errs.join('; '));
  else pass('rig-r4-features', `full-weight IK lands within ${ex.toFixed(3)} px (quantised control misses by ${q.toFixed(2)} px); a thin diagonal line keeps ${thin.stick} px (control without 'thin': ${thick.stick}); noOutline: ${thin.outline} vs ${outlined.outline} outline px; even capsule = 2 px; a lag joint trails ${(-lag.run).toFixed(1)} px at 140 px/s and swings to +${lag.after.toFixed(1)} on a turn (no-lag control 0)`);
}

// ---- 11. chain: floor, drift and wave are deterministic and bounded ---------------------------------------------
{
  const run = (o) => { const c = createChain({ n: 8, seg: 3, gravity: 260, damping: 0.9, wind: 0, ...o }); resetChain(c, 0, 0, -1, 0.5); if (o.drift) c.driftX = o.drift; if (o.floor !== undefined) c.floorY = o.floor; let maxY = -1e9, h = 0; for (let t = 0; t < 200; t++) { stepChain(c, 1 / 60, 0, 0, t); for (let i = 0; i < c.n; i++) maxY = Math.max(maxY, c.y[i]); } for (let i = 0; i < c.n; i++) h = (h * 31 + Math.round(c.x[i] * 100) + Math.round(c.y[i] * 100) * 7) | 0; let len = 0; for (let i = 1; i < c.n; i++) len = Math.max(len, Math.abs(Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1]) - c.seg)); return { maxY, h, endX: c.x[c.n - 1], len }; };
  const base = run({}), floor = run({ floor: 6 }), drift = run({ drift: -200 }), wave = run({ wave: 1500, wavePeriod: 48, waveLen: 3.2 }), wave2 = run({ wave: 1500, wavePeriod: 48, waveLen: 3.2 });
  const errs = [];
  if (floor.maxY > 6 + 1e-9) errs.push(`chain went ${floor.maxY.toFixed(2)} below a floor at 6`);
  if (base.maxY <= 6) errs.push('CONTROL PASSED: the free chain never passed y 6 either');
  if (!(drift.endX < base.endX - 3)) errs.push(`drift moved the tail to ${drift.endX.toFixed(1)} (free ${base.endX.toFixed(1)})`);
  if (wave.h !== wave2.h || wave.h === base.h) errs.push('wave not deterministic, or it changed nothing');
  if (wave.len > 1.5) errs.push(`wave stretches a segment by ${wave.len.toFixed(2)} px`);
  if (errs.length) fail('chain-r4', errs.join('; '));
  else pass('chain-r4', `floor holds every node at or above y 6 (free chain reaches ${base.maxY.toFixed(1)}: control); drift carries the tail ${(base.endX - drift.endX).toFixed(1)} px sideways; the travelling wave is deterministic and keeps segments within ${wave.len.toFixed(2)} px of their length`);
}

// ---- R4-fix: the taut chain, the lit top edge (rimTop), the 'in4' ease, the outline rim ---------------------------------
{
  const { createChain, resetChain, stepChain } = await import('../../src/engine/anim/chain.js');
  const { RAMPS } = await import('../../src/engine/art/palette.js');
  const { MAT } = await import('../../src/engine/art/materials.js');
  const drag = (o) => { const c = createChain({ n: 6, seg: 3.2, gravity: 150, damping: 0.88, wind: 0, maxBend: 0.61, ...o }); resetChain(c, 0, 0, -1, 0.3); let x = 0, worst = 0; for (let t = 0; t < 90; t++) { x += 140 / 60 * (t < 60 ? 1 : -1); stepChain(c, 1 / 60, x, 0, t); let len = 0; for (let i = 1; i < c.n; i++) len += Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1]); worst = Math.max(worst, len); } return worst; };
  const taut = drag({ taut: true, iters: 4 }), loose = drag({ taut: false, iters: 3 }), rest = 5 * 3.2;
  // a two-part rig: a dark capsule with rimTop
  const INKR = 'hero.hero_ink', ink = [...RAMPS[INKR]];
  const def = { id: 'rim.test', H: 10, buf: { w: 24, h: 24, ax: 12, ay: 20 }, joints: [{ name: 'root', parent: null, off: [0, 0], rest: 0 }, { name: 'a', parent: 'root', off: [-5, 0], rest: 0 }, { name: 'b', parent: 'root', off: [5, 0], rest: 0 }],
    parts: [{ name: 'bar', kind: 'capsule', a: 'a', b: 'b', r0: 2.5, r1: 2.5, ramp: INKR, base: 1, minIdx: 1, mat: MAT.ACTOR_CLOTH, h: 4, unshaded: true, rimTop: 3 }], rest: { root: [0, -6], rot: {} } };
  const rig = createRig(def), p = createPose(rig); p.root[0] = 0; p.root[1] = -6;
  const count = (o) => { const b = rigBuffer(rig); rasterize(rig, p, b, o); let rim = 0, under = 0, red = 0; for (let i = 0; i < b.w * b.h; i++) { if (!b.color[i * 4 + 3]) continue; const c = (b.color[i * 4] << 16) | (b.color[i * 4 + 1] << 8) | b.color[i * 4 + 2]; if (c === ink[3]) { rim++; if (rig.partId[i - b.w] === 255) under++; } if (c === 0xe06a6a) red++; } return { rim, under, red }; };
  const on = count({}), off = count({ noRim: true }), hurt = count({ rim: 0xe06a6a });
  // in4: a hold that lets go late
  const ease = (e) => { const c = loadClip({ id: 't', rig: 'rim.test', loop: false, frames: [{ pose: { root: [0, 0] }, ticks: 10, ease: e }, { pose: { root: [0, 10] }, ticks: 1 }] }); const q = createPose(rig); rig.sample(c, 5, q); return q.root[1]; };
  const in4 = ease('in4'), lin = ease('linear');
  const errs = [];
  if (taut > rest * 1.02) errs.push(`taut chain reached ${taut.toFixed(2)} px (rest ${rest})`);
  if (on.rim < 8 || on.rim !== on.under) errs.push(`rimTop: ${on.rim} rim px, ${on.under} under the outline`);
  if (hurt.red < 20) errs.push(`outline rim: ${hurt.red} px took the rim colour`);
  if (Math.abs(in4 - 0.625) > 1e-6) errs.push(`in4 at half way = ${in4} (want 0.625 of 10)`);
  if (errs.length) fail('anim-r4-fix', errs.join('; '));
  else if (loose <= rest * 1.02) fail('anim-r4-fix', 'CONTROL PASSED: the chain without `taut` did not stretch either');
  else if (off.rim !== 0) fail('anim-r4-fix', 'CONTROL PASSED: noRim still painted a rim');
  else if (Math.abs(lin - 5) > 1e-6) fail('anim-r4-fix', 'CONTROL PASSED: the linear ease did not read 5 at half way');
  else pass('anim-r4-fix', `a taut 16 px chain dragged at 140 px/s and reversed stays ${taut.toFixed(2)} px long (not taut: ${loose.toFixed(1)} px, control); rimTop paints ${on.rim} px, all directly under the outline (noRim: 0, control); the outline rim recolours ${hurt.red} outline px; 'in4' is ${in4} of 10 at half way (linear ${lin}, control)`);
}

process.exit(failed ? 1 : 0);
