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

process.exit(failed ? 1 : 0);
