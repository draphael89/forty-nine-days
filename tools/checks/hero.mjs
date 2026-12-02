// HERO checks and sheets (R4, owner HERO ANIMATOR + RIGGER): the real 32 px hero rig, its clips and
// the puppet that plays them. Every check that stands for something seen has a negative control
// that MUST fail (game-agent-harness locked practice).
//
//   node tools/checks/hero.mjs                 the gate (run by tools/check.mjs)
//   node tools/checks/hero.mjs --sheets        also writes out/hero/*.png: every clip as 1x and 4x strips,
//                                              the run's world-shifted strip, S4a/S4b/S4c side-by-sides
//   node tools/checks/hero.mjs --write-clean   rewrites refs/motion/<clip>/<clip>.clean.json from the clip module

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO, HERO_PARTS, POLE } from '../../src/game/player/hero/rig.js';
import { HERO_CLIPS, HERO_CLIP_NAMES, heroClipJSON, CLEAN_FILES, LOCK_ANIMS, RUN } from '../../src/game/player/hero/clips.js';
import { createPuppet, heroStill } from '../../src/game/player/hero/puppet.js';
import { renderPreview } from '../../src/engine/art/index.js';
import { RAMPS, HERO_OUTLINE } from '../../src/engine/art/palette.js';
import { FERRY_POLE, SICKLE_MOONS, MILLSTONE, HAND, arcAngle } from '../../src/game/combat/weapons.js';
import { TUNING } from '../../src/game/player/tuning.js';
import { MASK_ART, MILL, SICKLE } from '../../src/game/player/hero/rig.js';
import { CARRY } from '../../src/game/player/hero/clips.js';
import { decodePng, encodePng } from '../png.mjs';
import { Img, textWidth } from '../image.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const has = (k) => process.argv.includes(k);
const AX = HERO.buf.ax, AY = HERO.buf.ay, BW = HERO.buf.w, BH = HERO.buf.h;

let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };

// ---- helpers -----------------------------------------------------------------------------------------
import { spawnSync } from 'node:child_process';
import { createRig, createPose, poseFromJSON, rasterize, rigBuffer } from '../../src/engine/anim/rig.js';
import { loadClip } from '../../src/engine/anim/clips.js';
import { HEART_LIGHT } from '../../src/game/player/hero/index.js';
import { createHeroView, CLIP_OF, HURT_RIM, HURT_RIM_F, skidHold, IDLE_FIDGET } from '../../src/game/hero_view.js';
import { jointsOf } from '../../src/game/player/hero/poses.js';
import { STATES } from '../../src/game/player/controller.js';
import { COMBAT_STATES } from '../../src/game/player/combat.js';

import { WEAPON_CLIPS } from '../../src/game/player/hero/clips.js';
/** R5: the weapon a clip is authored for (locomotion clips: the pole) */
const weaponOf = (name) => Object.keys(WEAPON_CLIPS).find((w) => WEAPON_CLIPS[w].has(name)) ?? 'ferry_pole';
const LOCK = JSON.parse(readFileSync(join(ROOT, 'docs', 'design', 'DESIGN_LOCK.json'), 'utf8'));
const hashBuf = (b) => { let h = 0x811c9dc5; for (let i = 0; i < b.color.length; i++) { h ^= b.color[i]; h = Math.imul(h, 0x01000193); } for (let i = 0; i < b.data.length; i++) { h ^= b.data[i]; h = Math.imul(h, 0x01000193); } return h >>> 0; };
const partIds = (names) => new Set(names.map((n) => HERO.parts.findIndex((q) => q.name === n) + 1));
const LEGS = partIds(HERO_PARTS.lowerBody), POLE_IDS = partIds(HERO_PARTS.weapon), FEET = partIds(['foot_n', 'foot_f']);
/** rows (bottom-most first) covered by a set of part ids; -1 if none */
function lowestRow(pup, buf, ids) { for (let y = buf.h - 1; y >= 0; y--) for (let x = 0; x < buf.w; x++) if (ids.has(pup.rig.partId[y * buf.w + x])) return y; return -1; }
function lowestAny(buf) { for (let y = buf.h - 1; y >= 0; y--) for (let x = 0; x < buf.w; x++) if (buf.color[(y * buf.w + x) * 4 + 3]) return y; return -1; }
function bounds(pup, buf, skipIds) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) { const i = y * buf.w + x; if (!buf.color[i * 4 + 3]) continue; if (skipIds && skipIds.has(pup.rig.partId[i])) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}
/** leg pixels as colour ints (0 elsewhere): the "lower body" of the run check */
function legMap(pup, buf) { const o = new Uint32Array(buf.w * buf.h); for (let i = 0; i < o.length; i++) if (LEGS.has(pup.rig.partId[i])) o[i] = ((buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2]) + 1; return o; }
const diffCount = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
const ticksOf = (c) => c.frames.map((f) => f.ticks);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (!has('--sheets-only')) {
// ---- 1. the figure: 32 px tall, 14 px wide at the hem, drafts load, DOM-free ---------------------------------
{
  // R5: the pole's iron cap is outlined now, so the pole and scarf are left out of the raster (not just skipped by part id)
  const measure = (name, tick) => { const { pup, buf } = heroStill(name, tick, { vx: 0 }); const skip = new Uint8Array(pup.rig.P); for (const n of [...HERO_PARTS.weapon, 'scarf']) skip[pup.rig.partIndex[n]] = 1; rasterize(pup.rig, pup.pose, buf, { facing: 1, skip }); const b = bounds(pup, buf, null); return { h: AY - b.y0, w: b.x1 - b.x0 + 1, bottom: b.y1 }; };
  const idle = measure('idle', 0), ctl = measure('land_heavy', 0);         // control: a crouch is not 32 px
  { // width of the body itself (cloak, hood, mask, legs): arms, hood tail, scarf and pole are not the 14 px
    const rig = createRig(HERO), p = poseFromJSON(rig, heroClipJSON('idle').poses.idle_0), bb = rigBuffer(rig), skip = new Uint8Array(rig.P);
    for (const n of ['arm_n_up', 'arm_n_lo', 'arm_f_up', 'arm_f_lo', 'hood_tail', 'scarf', 'pole_shaft', 'pole_ferrule', 'glove_f', 'cast_glow']) skip[rig.partIndex[n]] = 1;
    rasterize(rig, p, bb, { skip }); const q = bounds({ rig }, bb, null); idle.w = q.x1 - q.x0 + 1;
  }
  let draftOk = true, draftErr = '';
  try { const d = JSON.parse(readFileSync(join(ROOT, 'refs', 'motion', 'atk2', 'atk2.draft.json'), 'utf8')); const rig = createRig(HERO); for (const pj of Object.values(d.poses)) poseFromJSON(rig, pj); } catch (e) { draftOk = false; draftErr = String(e.message || e); }
  const want = LOCK.player.size_px;
  if (idle.h !== want.h) fail('hero-figure', `idle is ${idle.h} px from the hood's outline to the ground (DESIGN_LOCK ${want.h})`);
  else if (Math.abs(idle.w - want.w) > 1) fail('hero-figure', `idle body (cloak, hood, legs) is ${idle.w} px wide (DESIGN_LOCK ${want.w} +-1)`);
  else if (idle.bottom !== AY - 1) fail('hero-figure', `the outline's bottom row is ${idle.bottom}, expected the row above the pivot (${AY - 1})`);
  else if (ctl.h === want.h) fail('hero-figure', 'CONTROL PASSED: the land_heavy crouch measured 32 px too');
  else if (!draftOk) fail('hero-figure', `an R2c draft (humanoid.v1 joint names) does not load on hero.v2: ${draftErr}`);
  else pass('hero-figure', `idle ${idle.h} px tall, body ${idle.w} px wide at the hem (cloak + hood + legs), outline on the pivot row; crouch control ${ctl.h} px (caught); atk2.draft.json poses load (humanoid.v1 names kept)`);
}
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage)\s*[.\[]|\brequestAnimationFrame\b|\bfetch\(|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (l) => (/^\s*(\/\*\*|\*)/.test(l) ? '' : l.replace(/\/\/.*$/, '').replace(/'[^']*'|"[^"]*"|`[^`]*`/g, "''"));
  const files = ['src/game/player/hero/rig.js', 'src/game/player/hero/poses.js', 'src/game/player/hero/clips.js', 'src/game/player/hero/puppet.js', 'src/game/player/hero/index.js', 'src/game/hero_view.js',
    'src/engine/anim/rig.js', 'src/engine/anim/clips.js', 'src/engine/anim/chain.js', 'src/engine/anim/ik.js', 'src/engine/anim/springs.js', 'src/engine/anim/hero.js'];
  const bad = [];
  for (const f of files) readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((l, i) => { if (FORBIDDEN.test(strip(l))) bad.push(`${f}:${i + 1}`); });
  const engineImportsGame = ['rig.js', 'clips.js', 'chain.js', 'ik.js', 'springs.js', 'hero.js', 'index.js'].filter((f) => /from\s+'[^']*\/game\//.test(readFileSync(join(ROOT, 'src/engine/anim', f), 'utf8')));
  if (bad.length) fail('hero-dom-free', bad.slice(0, 8).join(', '));
  else if (engineImportsGame.length) fail('hero-dom-free', `engine/anim imports src/game: ${engineImportsGame}`);
  else if (!FORBIDDEN.test(strip('const r = Math.random();'))) fail('hero-dom-free', 'CONTROL PASSED: a planted Math.random was not flagged');
  else pass('hero-dom-free', `${files.length} hero / anim files: no DOM, clock or Math.random; engine/anim imports nothing from src/game; planted Math.random control caught`);
}

// ---- 2. run: opposite strides swap the lower body; no duplicate frames; frozen control fails ------------------
{
  const measure = (frameOf) => {
    const fr = [];
    for (let f = 0; f < 10; f++) { const { pup, buf } = heroStill('run', frameOf(f) * 2); fr.push({ lb: legMap(pup, buf), dx: pup.rig.sx[pup.rig.jointIndex.ankle_n] - pup.rig.sx[pup.rig.jointIndex.ankle_f] }); }
    let minAdj = Infinity; for (let f = 0; f < 10; f++) minAdj = Math.min(minAdj, diffCount(fr[f].lb, fr[(f + 1) % 10].lb));
    return { opp: diffCount(fr[0].lb, fr[5].lb), minAdj, swap: Math.sign(fr[0].dx) === -Math.sign(fr[5].dx) && fr[0].dx !== 0 };
  };
  const ok = measure((f) => f), ctl = measure(() => 0), good = (m) => m.opp >= 16 && m.minAdj >= 4 && m.swap;
  if (!good(ok)) fail('run-strides', `frame 0 vs 5 leg pixels differ by ${ok.opp}, min adjacent ${ok.minAdj}, ankles swap ${ok.swap}`);
  else if (good(ctl)) fail('run-strides', 'CONTROL PASSED: a frozen run (frame 0 ten times) was not caught');
  else pass('run-strides', `frames 0 vs 5: ${ok.opp} leg px differ and the near / far ankles swap sides; every adjacent pair differs (min ${ok.minAdj} px); frozen control ${ctl.opp} px (caught)`);
}

// ---- 3. feet: the run's contact foot is planted in WORLD space every tick; grounded keys stand on the ground ----
{
  const slide = (speed, footLock) => {
    const pup = createPuppet({ footLock }), ji = pup.rig.jointIndex, ctx = { vx: speed, vy: 0, facing: 1, worldX: 0, worldY: 0, landTicks: 99, tick: 0 };
    pup.play('run', 0, true);
    let worst = 0, acc = 0, cur = null, n = 0;
    for (let t = 0; t < 80; t++) {
      acc += speed / 60; ctx.worldX = Math.round(acc); ctx.tick = t;
      pup.update(ctx);
      const lt = t % 20, on = lt <= 5;                         // near-foot contact window (clip ik.foot_n)
      if (on && t >= 20) { const wx = ctx.worldX + pup.rig.sx[ji.ankle_n]; if (!cur) cur = { lo: wx, hi: wx }; cur.lo = Math.min(cur.lo, wx); cur.hi = Math.max(cur.hi, wx); n++; }
      else if (cur) { worst = Math.max(worst, cur.hi - cur.lo); cur = null; }
    }
    return { worst, n };
  };
  const full = slide(140, true), slow = slide(84, true), ctl = slide(84, false), ctlFull = slide(140, false);
  // grounded keys: every frame inside a foot IK window stands on the ground row
  const floating = [];
  let keys = 0;
  for (const name of HERO_CLIP_NAMES) {
    const c = HERO_CLIPS[name];
    c.frames.forEach((f, i) => {
      const t = c.starts[i], n = (c.ik.foot_n ?? []).some(([a, b]) => t >= a && t <= b), fr = (c.ik.foot_f ?? []).some(([a, b]) => t >= a && t <= b);
      if (!n && !fr) return;
      keys++;
      const { pup, buf } = heroStill(name, t, { weapon: weaponOf(name) });
      const ids = new Set(); if (n) ids.add(HERO.parts.findIndex((q) => q.name === 'foot_n') + 1); if (fr) ids.add(HERO.parts.findIndex((q) => q.name === 'foot_f') + 1);
      const row = lowestRow(pup, buf, ids), low = lowestAny(buf);
      if (row !== AY - 2) floating.push(`${name}#${i} boot row ${row - AY}`);
      else if (low > AY - 1) { let who = '?'; for (let x = 0; x < buf.w; x++) { const id = pup.rig.partId[low * buf.w + x]; if (id && id !== 255) who = HERO.parts[id - 1].name; else if (id === 255 && who === '?') who = 'outline'; } floating.push(`${name}#${i} ${who} reaches row +${low - AY}`); }
    });
  }
  const air = heroStill('fall', 0), airRow = lowestRow(air.pup, air.buf, FEET);
  if (full.worst > 1 || slow.worst > 1) fail('foot-plant', `contact ankle moves ${full.worst} px in the world at 140 px/s, ${slow.worst} px at 84 px/s (limit 1)`);
  else if (ctl.worst <= 2) fail('foot-plant', `CONTROL PASSED: without the foot lock a 84 px/s run slid only ${ctl.worst} px`);
  else if (floating.length) fail('foot-plant', `grounded keys not on the ground: ${floating.join(', ')}`);
  else if (airRow === AY - 2) fail('foot-plant', 'CONTROL PASSED: an airborne key measured as grounded');
  else pass('foot-plant', `near contact ankle world-x spread ${full.worst} px at 140 px/s and ${slow.worst} px at 84 px/s over ${full.n} contact ticks (lock off: ${ctlFull.worst} px at 140, ${ctl.worst} px at 84: caught); ${keys} grounded keys in ${HERO_CLIP_NAMES.length} clips put the boot on row pivot-2 with the outline on pivot-1 (airborne control row ${airRow - AY})`);
}

// ---- 4. the weapon stays in the near hand in both facings ---------------------------------------------------------
{
  const probe = (def, facing) => {
    const rig = createRig(def), p = poseFromJSON(rig, heroClipJSON('idle').poses.idle_0), b = rigBuffer(rig), ji = rig.jointIndex;
    rasterize(rig, p, b, { facing });
    let pole = 0, hidden = 0;
    for (let i = 0; i < b.w * b.h; i++) if (POLE_IDS.has(rig.partId[i])) pole++;
    // the hand end of the pole against both hands (buffer px)
    const d = (a, c) => Math.hypot(rig.sx[ji[a]] - rig.sx[ji[c]], rig.sy[ji[a]] - rig.sy[ji[c]]);
    void hidden;
    return { near: d('weapon', 'hand_n'), far: d('weapon', 'hand_f'), pole, b, rig };
  };
  const R = probe(HERO, 1), L = probe(HERO, -1);
  // mirror test: facing left must be the exact mirror of facing right (the skeleton is mirrored, tones are in rig space)
  let cov = 0, match = 0;
  for (let y = 0; y < R.b.h; y++) for (let x = 0; x < R.b.w; x++) { const i = (y * R.b.w + x) * 4; if (!R.b.color[i + 3]) continue; cov++; const m = (y * R.b.w + (2 * AX - 1 - x)) * 4; if (L.b.color[m + 3]) match++; }
  // control: a true 3D mirror, where the weapon stays in the same anatomical hand (the far one when facing left)
  const swapped = { ...HERO, joints: HERO.joints.map((j) => (j.name === 'weapon' ? { ...j, parent: 'hand_f' } : j)) };
  const C = probe(swapped, -1);
  const ok = (m) => m.near < 0.01 && m.far > 1 && m.pole >= 40;
  if (!ok(R) || !ok(L)) fail('weapon-near-hand', `right: near ${R.near.toFixed(2)} far ${R.far.toFixed(2)} pole px ${R.pole}; left: near ${L.near.toFixed(2)} far ${L.far.toFixed(2)} pole px ${L.pole}`);
  else if (match / cov < 0.99) fail('weapon-near-hand', `facing left mirrors only ${((match / cov) * 100).toFixed(1)}% of facing right`);
  else if (ok(C)) fail('weapon-near-hand', 'CONTROL PASSED: a rig that keeps the pole in the far hand when facing left was not caught');
  else pass('weapon-near-hand', `the pole's grip is on the near hand facing right and left (far hand ${R.far.toFixed(1)} px away), ${R.pole} / ${L.pole} pole px drawn in front; left = mirror of right on ${((match / cov) * 100).toFixed(1)}% of px; far-hand control: grip ${C.near.toFixed(1)} px from the near hand (caught)`);
}

// ---- 5. every pixel on the hero ramps -----------------------------------------------------------------------------
{
  const allowed = new Set([HERO_OUTLINE, ...['hero_ink', 'hero_bone', 'soul_cyan', 'ferry_wood', 'implement_iron'].flatMap((r) => RAMPS[`hero.${r}`])]);
  const scan = (buf, extra) => { let bad = 0; for (let i = 0; i < buf.w * buf.h; i++) { if (!buf.color[i * 4 + 3]) continue; const c = (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2]; if (!allowed.has(c) && c !== extra) bad++; } return bad; };
  let bad = 0, frames = 0; const worst = [];
  for (const name of HERO_CLIP_NAMES) { const c = HERO_CLIPS[name]; for (let i = 0; i < c.frames.length; i++) for (const facing of [1, -1]) { const n = scan(heroStill(name, c.starts[i], { facing, weapon: weaponOf(name) }).buf); frames++; if (n) { bad += n; worst.push(`${name}#${i}`); } } }
  const flashBad = scan(heroStill('hurt', 0, { flash: 1 }).buf, 0xffffff), flashCtl = scan(heroStill('hurt', 0, { flash: 1 }).buf);
  // control: plant an off-palette colour through a ramp override
  const rig = createRig(HERO), p = poseFromJSON(rig, heroClipJSON('idle').poses.idle_0), b = rigBuffer(rig);
  rasterize(rig, p, b, { ramps: { cloak: [0x123456, 0x123456, 0x123456, 0x123456] } });
  const planted = scan(b);
  const inkSteps = new Set(); { const s = heroStill('idle', 0).buf; for (let i = 0; i < s.w * s.h; i++) if (s.color[i * 4 + 3]) inkSteps.add((s.color[i * 4] << 16) | (s.color[i * 4 + 1] << 8) | s.color[i * 4 + 2]); }
  if (bad) fail('hero-palette', `${bad} off-ramp px in ${worst.slice(0, 6).join(', ')}`);
  else if (flashBad) fail('hero-palette', `the hit flash leaves ${flashBad} px that are neither on a ramp nor white`);
  else if (!planted || !flashCtl) fail('hero-palette', `CONTROL PASSED: planted #123456 found ${planted} px, white flash without the allowance ${flashCtl} px`);
  else pass('hero-palette', `${frames} frames (every key of ${HERO_CLIP_NAMES.length} clips, both facings): every pixel is one of ${allowed.size} DESIGN_LOCK hero colours (idle uses ${inkSteps.size}); the hit flash adds only #ffffff; planted #123456 cloak: ${planted} px (caught)`);
}

// ---- 6. determinism: every clip bakes the same twice; a played clip hashes the same twice ----------------------------
{
  const play = (name, seed, lead) => {
    const pup = createPuppet({ seed }), buf = pup.buffer(), c = HERO_CLIPS[name], ctx = { vx: c.source.speed ?? 0, vy: c.source.vy ?? 0, facing: 1, worldX: 0, worldY: 0, landTicks: 99, tick: 0 };
    pup.play(name, 0, true); const hs = []; let x = 0, y = 0;
    for (let k = 0; k < lead; k++) pup.update(ctx);
    for (let t = 0; t < Math.max(24, c.length); t++) { x += ctx.vx / 60; y += ctx.vy / 60; ctx.worldX = Math.round(x); ctx.worldY = Math.round(y); ctx.tick = t; pup.update(ctx); pup.raster(buf); hs.push(hashBuf(buf)); }
    return hs;
  };
  const diff = []; let ctlCaught = 0;
  for (const name of HERO_CLIP_NAMES) {
    const a = play(name, 1, 0), b = play(name, 1, 0), c = play(name, 1, 3);
    if (!a.every((v, i) => v === b[i])) diff.push(name);
    if (!a.every((v, i) => v === c[i])) ctlCaught++;
    const s1 = hashBuf(heroStill(name, 0).buf), s2 = hashBuf(heroStill(name, 0).buf);
    if (s1 !== s2) diff.push(`${name} (still)`);
  }
  if (diff.length) fail('hero-determinism', `not deterministic: ${diff.join(', ')}`);
  else if (ctlCaught < HERO_CLIP_NAMES.length) fail('hero-determinism', `CONTROL PASSED: starting 3 ticks later changed only ${ctlCaught}/${HERO_CLIP_NAMES.length} clips`);
  else pass('hero-determinism', `${HERO_CLIP_NAMES.length} clips: clip + layers + IK + cloth + raster hash identically twice (colour and data), stills bake identically twice; a 3-tick lead changes every clip (control caught)`);
}

// ---- 7. timing: DESIGN_LOCK player.animations and the weapon's startup / active / recovery -----------------------------
{
  const errs = [], anims = Object.fromEntries(LOCK.player.animations.map((a) => [a.id, a]));
  for (const [id, name] of Object.entries(LOCK_ANIMS)) { const a = anims[id], c = HERO_CLIPS[name]; if (!a) { errs.push(`${id}: not in DESIGN_LOCK`); continue; } if (!a.ticks && a.ticks_total) { /* R5: frames + total only (idle_fidget, resurface) */ if (c.frames.length !== a.frames || c.length !== a.ticks_total) errs.push(`${name} ${c.frames.length} frames / ${c.length} ticks != lock ${a.frames} / ${a.ticks_total}`); continue; } if (!eq(a.ticks, ticksOf(c))) { if (id === 'air_attack' && c.length === a.ticks.reduce((s, v) => s + v, 0)) continue; errs.push(`${name} ${ticksOf(c)} != lock ${a.ticks}`); } if (a.loop !== undefined && !!a.loop !== c.loop) errs.push(`${name} loop ${c.loop}`); }
  const fp = LOCK.weapons.find((w) => w.id === 'ferry_pole').combo, perHit = anims.weapon_combo.frames_per_hit;
  ['atk1', 'atk2', 'atk3'].forEach((name, i) => {
    const c = HERO_CLIPS[name], on = c.events.find((e) => e.type === 'hitbox_on'), off = c.events.find((e) => e.type === 'hitbox_off'), def = FERRY_POLE.combo[i];
    const want = [fp.startup_f[i], fp.active_f[i], fp.recovery_f[i]], got = [on?.tick, off ? off.tick - on.tick : -1, off ? c.length - off.tick : -1];
    if (!eq(want, got)) errs.push(`${name} windows ${got} != DESIGN_LOCK ${want}`);
    if (!eq(want, [def.startup, def.active, def.recovery])) errs.push(`${name}: weapons.js ${[def.startup, def.active, def.recovery]} != DESIGN_LOCK ${want}`);
    if (c.frames.length < perHit[0] || c.frames.length > perHit[1]) errs.push(`${name} has ${c.frames.length} frames (lock ${perHit})`);
    if (c.frames.findIndex((f, k) => c.starts[k] === on.tick) < 0) errs.push(`${name}: no key starts on the first active tick`);
  });
  const air = HERO_CLIPS.air_atk, aon = air.events.find((e) => e.type === 'hitbox_on').tick, aoff = air.events.find((e) => e.type === 'hitbox_off').tick;
  if (!eq([aon, aoff - aon, air.length - aoff], [FERRY_POLE.air.startup, FERRY_POLE.air.active, FERRY_POLE.air.recovery])) errs.push('air_atk windows differ from weapons.js');
  const run = HERO_CLIPS.run, steps = run.events.filter((e) => e.type === 'footstep').map((e) => e.tick);
  if (!eq(steps, [0, 10])) errs.push(`run footsteps on ${steps}`);
  if (HERO_CLIPS.dash.length !== LOCK.player.tuning.dash_duration.value) errs.push(`dash clip ${HERO_CLIPS.dash.length} ticks != dash_duration`);
  if (HERO_CLIPS.plunge_hang.length !== LOCK.player.tuning.plunge.hover_f || HERO_CLIPS.plunge_land.length !== LOCK.player.tuning.plunge.landing_recovery_f) errs.push('plunge hang / land lengths differ from player.tuning.plunge');
  if (HERO_CLIPS.plunge_land.events.some((e) => e.type === 'hitstop')) errs.push('plunge_land carries a hitstop event (combat owns it)');
  const stride = (RUN.speed * run.length / 60) / 2;
  if (stride > 1.7 * LOCK.player.proportions.leg_px) errs.push(`run stride ${stride.toFixed(1)} px > 1.7 x leg`);
  const hl = LOCK.palettes.hero.heart_light;
  if (HEART_LIGHT.radiusFull !== hl.radius_full_hp || HEART_LIGHT.radiusLow !== hl.radius_10pct_hp || HEART_LIGHT.intensity !== hl.intensity || HEART_LIGHT.color !== parseInt(hl.color.slice(1), 16) || HEART_LIGHT.stillnessMult !== LOCK.player.tuning.stillness.heart_light_mult) errs.push('HEART_LIGHT differs from DESIGN_LOCK');
  const missing = [...STATES, ...COMBAT_STATES].filter((st) => !HERO_CLIPS[CLIP_OF[st]]);
  if (missing.length) errs.push(`states with no clip: ${missing}`);
  // control: one tick moved in a copy must be seen by the same comparison
  const moved = heroClipJSON('land'); moved.frames[0].ticks += 1; const ctl = eq(anims.land.ticks, ticksOf(loadClip(moved)));
  if (errs.length) fail('clip-timing', errs.join('; '));
  else if (ctl) fail('clip-timing', 'CONTROL PASSED: a land clip with one extra tick still matched the lock');
  else pass('clip-timing', `${Object.keys(LOCK_ANIMS).length} clips match DESIGN_LOCK player.animations tick for tick; atk1/2/3 windows = 5/3/10, 6/3/12, 9/5/22 (lock = weapons.js = clip events), ${['atk1', 'atk2', 'atk3'].map((n) => HERO_CLIPS[n].frames.length).join('/')} frames within ${perHit}; air 4/4/8; dash 10; plunge 6 + 14; run 10x2, stride ${stride.toFixed(1)} px, footsteps 0/10; heart-light = lock; all ${STATES.length + COMBAT_STATES.length} states map to a clip; +1 tick control caught`);
}

// ---- 8. the combo is drawn on the arc that hits ---------------------------------------------------------------------
{
  const D = 180 / Math.PI, floorDeg = Math.asin((-1 - (-17)) / (FERRY_POLE.reach - 2)) * D;
  const poleAt = (name, tick) => { const { pup } = heroStill(name, tick, { settle: 0 }); const ji = pup.rig.jointIndex; pup.rig.rawFK(pup.pose); return { deg: Math.atan2(pup.rig.ry[ji.pole_tip] - pup.rig.ry[ji.pole_butt], pup.rig.rx[ji.pole_tip] - pup.rig.rx[ji.pole_butt]) * D, tipY: pup.rig.ry[ji.pole_tip], tipX: pup.rig.rx[ji.pole_tip] }; };
  const wrap = (a) => { a %= 360; if (a > 180) a -= 360; else if (a < -180) a += 360; return a; };
  let worst = 0, worstAt = '', below = 0, reach = 0;
  const check = (name, def, ground) => { for (let i = 1; i <= def.active; i++) { const p = poleAt(name, def.startup + i - 1), want = ground ? Math.min(arcAngle(def.arc, i / def.active), floorDeg) : arcAngle(def.arc, i / def.active), d = Math.abs(wrap(p.deg - want)); if (d > worst) { worst = d; worstAt = `${name} active ${i}`; } if (ground && p.tipY > 0.5) below++; reach = Math.max(reach, p.tipX); } };
  FERRY_POLE.combo.forEach((def, i) => check(`atk${i + 1}`, def, true)); check('air_atk', FERRY_POLE.air, false);
  // control: the wind-up key (one tick before the first active tick) is NOT on the arc
  const c1 = FERRY_POLE.combo[0], early = Math.abs(wrap(poleAt('atk1', c1.startup - 1).deg - arcAngle(c1.arc, 1 / c1.active)));
  if (worst > 14) fail('combo-on-arc', `the pole is ${worst.toFixed(1)} deg off the hit arc on ${worstAt}`);
  else if (below) fail('combo-on-arc', `${below} ground-strike ticks draw the pole tip below the floor`);
  else if (Math.abs(reach - FERRY_POLE.reach) > 5) fail('combo-on-arc', `furthest tip x ${reach.toFixed(1)} px, reach ${FERRY_POLE.reach}`);
  else if (early <= 14) fail('combo-on-arc', `CONTROL PASSED: the wind-up key was within ${early.toFixed(1)} deg of the first active angle`);
  else pass('combo-on-arc', `on all ${FERRY_POLE.combo.reduce((s, d) => s + d.active, 0) + FERRY_POLE.air.active} active ticks the pole is within ${worst.toFixed(1)} deg of weapons.js arcAngle (worst: ${worstAt}; ground strikes stop at the floor, ${floorDeg.toFixed(0)} deg); tip reaches x ${reach.toFixed(1)} (reach ${FERRY_POLE.reach}); wind-up control ${early.toFixed(0)} deg off (caught)`);
}

// ---- 9. refs/motion/<clip>/<clip>.clean.json = the clip module -----------------------------------------------------------
{
  const errs = []; let files = 0, clips = 0;
  for (const [file, names] of Object.entries(CLEAN_FILES)) {
    const path = join(ROOT, 'refs', 'motion', file);
    const want = names.length === 1 ? heroClipJSON(names[0]) : { id: `hero.${file.split('/')[0]}`, rig: 'hero.v2', subclips: Object.fromEntries(names.map((n) => [n, heroClipJSON(n)])), source: { cleaned: true } };
    if (has('--write-clean')) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(want, null, 1) + '\n'); }
    if (!existsSync(path)) { errs.push(`${file} missing (node tools/checks/hero.mjs --write-clean)`); continue; }
    const got = JSON.parse(readFileSync(path, 'utf8')); files++;
    if (!eq(got, want)) { errs.push(`${file} is stale`); continue; }
    for (const cj of names.length === 1 ? [got] : Object.values(got.subclips)) { clips++; if (cj.source?.cleaned !== true) errs.push(`${cj.id} not cleaned:true`); try { const c = loadClip(cj), rig = createRig(HERO); rig.sample(c, 0, createPose(rig)); } catch (e) { errs.push(`${cj.id} does not load: ${e.message}`); } }
  }
  const listed = new Set(Object.values(CLEAN_FILES).flat()), unlisted = HERO_CLIP_NAMES.filter((n) => !listed.has(n));
  const stale = heroClipJSON('idle'); stale.frames[0].ticks = 11; const ctl = eq(stale, heroClipJSON('idle'));
  if (errs.length) fail('clean-json', errs.join('; '));
  else if (unlisted.length) fail('clean-json', `clips with no clean file: ${unlisted}`);
  else if (ctl) fail('clean-json', 'CONTROL PASSED: an edited clip compared equal');
  else pass('clean-json', `${files} files under refs/motion hold ${clips} clips, byte-equal (as JSON) to the clip module, all cleaned:true and loadable on hero.v2; edited-clip control differs (caught)`);
}

// ---- 10. the view: states -> clips, gameplay ticks, events ---------------------------------------------------------------
{
  const log = []; const events = { emit: (type, a, b) => log.push(type === 'x:hero-anim' ? `${a}@${b}` : type) };
  const renderer = { atlas: { add: (k, b) => ({ w: b.w, h: b.h }) }, sprite() {} };
  const v = createHeroView({ renderer, events });
  const b = { state: 'idle', stateTicks: 0, x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, landed: false, hp: 100, maxHp: 100, atk: 0, atkT: 0, plungePhase: 0, lastJump: '', deadTicks: 0 };
  v.reset(b, null);
  const errs = []; let tick = 0;
  const step = () => { v.update(b, tick++); v.draw(0, 0); };
  for (let i = 0; i < 5; i++) step();
  // atk1 driven by atkT (1-based), with a 6-tick hitstop on the first active tick (no update on frozen ticks)
  b.state = 'atk1'; b.atk = 1; const def = FERRY_POLE.combo[0]; const seen = [];
  for (let t = 1; t <= def.total; t++) { b.atkT = t; b.stateTicks = t - 1; step(); seen.push(v.info().clipTick); if (t === def.startup + 1) { const at = v.info().clipTick; if (at !== def.startup) errs.push(`first active tick shows clip tick ${at}`); } }
  if (!eq(seen, seen.map((_, i) => i))) errs.push('atk1 clip ticks do not follow atkT');
  const on = log.indexOf('hitbox_on@atk1'), off = log.indexOf('hitbox_off@atk1');
  if (on < 0 || off < on) errs.push(`hitbox events ${on}/${off}`);
  if (log.filter((e) => e === 'hitbox_on@atk1').length !== 1) errs.push('hitbox_on fired more than once');
  // a ground jump out of the run plays takeoff for 3 ticks, then rise
  b.state = 'run'; b.atk = 0; b.vx = 140; for (let i = 0; i < 24; i++) { b.x += 2; b.stateTicks = i; step(); }
  const steps = log.filter((e) => e === 'player:step').length;
  b.state = 'rise'; b.lastJump = 'ground'; b.grounded = false; const names = []; for (let i = 0; i < 5; i++) { b.stateTicks = i; step(); names.push(v.info().anim); }
  if (!eq(names, ['takeoff', 'takeoff', 'takeoff', 'rise', 'rise'])) errs.push(`jump start played ${names}`);
  // heart light: radius with HP, stillness dims it, never a second emitter here
  b.state = 'idle'; b.grounded = true; b.vx = 0; b.hp = 100; step(); const r100 = v.heart.radius; b.hp = 10; step(); const r10 = v.heart.radius;
  b.state = 'stillness'; for (let i = 0; i < 3; i++) step(); const dim = v.heart.intensity;
  if (r100 !== 72 || r10 !== 32 || dim > 0.6 * 0.3 + 1e-9) errs.push(`heart radius ${r100}/${r10}, stillness intensity ${dim.toFixed(2)}`);
  if (log.includes('player:land')) errs.push('the view emitted player:land (the controller owns it)');
  // control: a view that never gets atkT (stuck at tick 0) must fail the tick-follow test
  const v2 = createHeroView({ renderer, events: { emit() {} } }); v2.reset(b, null); b.state = 'atk1'; b.atkT = 1; const stuck = []; for (let t = 0; t < 6; t++) { v2.update(b, t); stuck.push(v2.info().clipTick); }
  if (errs.length) fail('hero-view', errs.join('; '));
  else if (steps < 2) fail('hero-view', `only ${steps} footsteps in 24 run ticks`);
  else if (eq(stuck, stuck.map((_, i) => i))) fail('hero-view', 'CONTROL PASSED: a frozen atkT still advanced the clip');
  else pass('hero-view', `atk1 follows atkT tick for tick (active f1 = clip tick ${def.startup}), hitbox_on then hitbox_off once each on 'x:hero-anim'; ${steps} 'player:step' in 24 run ticks; ground jump = takeoff x3 then rise; heart radius ${r100} -> ${r10} px with HP, x0.3 in stillness; no player:land; frozen-atkT control holds the pose (caught)`);
}

// ---- 10b. the view on the REAL controller + combat kit (not yet wired into play.js): combo, air attack, wall, hurt, death ----
{
  const { createInput } = await import('../../src/engine/core/input.js');
  const { createEvents } = await import('../../src/engine/core/events.js');
  const { Tilemap, TK } = await import('../../src/engine/phys/tilemap.js');
  const { createPlayerController, createPlayerBody } = await import('../../src/game/player/controller.js');
  const { createCombatKit } = await import('../../src/game/combat/index.js');
  const { TUNING } = await import('../../src/game/player/tuning.js');
  const FLOOR = 25, FEET = FLOOR * 16;
  const map = new Tilemap(80, 30); for (let x = 0; x < 80; x++) for (let y = FLOOR; y < 30; y++) map.set(x, y, TK.SOLID, 1);
  for (let y = 0; y < FLOOR; y++) map.set(30, y, TK.SOLID, 1);                                   // a wall at x = 480
  const input = createInput({ target: null }), events = createEvents(), controller = createPlayerController(TUNING);
  const kit = createCombatKit({ events, controller, seed: 7, critChance: 0 });
  const p = createPlayerBody(200, FEET, controller.T); kit.initPlayer(p);
  const renderer = { atlas: { add: (k, bf) => ({ w: bf.w, h: bf.h }) }, sprite() {} };
  const anim = []; events.on('x:hero-anim', (type, clip) => anim.push(`${type}@${clip}`));
  const v = createHeroView({ renderer, events }); v.reset(p, map);
  let tick = 0; const log = [];
  const step = (n = 1) => { for (let i = 0; i < n; i++) { input.update(); kit.update(p, input, map, 1 / 60, tick); kit.submit(p); kit.resolve(p); if (p.iframes > 0) p.iframes--; v.update(p, tick); v.draw(p.x + 6, p.y + 28); log.push({ st: p.state, anim: v.info().anim, ct: v.info().clipTick, atkT: p.atkT, facing: p.facing, dead: p.deadTicks }); tick++; } };
  const errs = [];
  step(5);
  // the three-hit string: each press is buffered into the next hit
  const mark = log.length; input.script.tap('attack'); step(8); input.script.tap('attack'); step(18); input.script.tap('attack'); step(60);
  const seq = []; for (const e of log.slice(mark)) if (seq[seq.length - 1] !== e.anim) seq.push(e.anim);
  if (!eq(seq.slice(0, 3), ['atk1', 'atk2', 'atk3'])) errs.push(`combo played ${seq.slice(0, 5)}`);
  const off = log.slice(mark).filter((e) => e.st.startsWith('atk') && e.ct !== e.atkT - 1);
  if (off.length) errs.push(`${off.length} attack ticks where the clip tick is not atkT - 1 (first: ${JSON.stringify(off[0])})`);
  for (const n of ['atk1', 'atk2', 'atk3']) if (!anim.includes(`hitbox_on@${n}`) || !anim.includes(`hitbox_off@${n}`)) errs.push(`no hitbox events for ${n}`);
  // air attack
  input.script.hold('jump'); step(6); input.script.tap('attack'); step(3); const airAnim = log[log.length - 1].anim, airSt = p.state; input.script.release('jump'); step(50);
  if (airSt !== 'air_attack' || airAnim !== 'air_atk') errs.push(`air attack: state ${airSt}, clip ${airAnim}`);
  // wall slide: run to the wall, jump, hold into it; the cling is keyed facing INTO the wall
  input.script.hold('right'); step(110); input.script.hold('jump'); step(30); input.script.release('jump'); let slide = null; for (let i = 0; i < 40 && !slide; i++) { step(1); if (p.state === 'wallslide') slide = { facing: p.facing, anim: v.info().anim, wallDir: p.wallDir }; }
  input.script.release('right'); step(60);
  if (!slide) errs.push('never reached wallslide'); else if (slide.facing !== slide.wallDir || slide.anim !== 'wall_slide') errs.push(`wallslide: facing ${slide.facing}, wall on ${slide.wallDir}, clip ${slide.anim}`);
  // hurt (twice in a row: the second hit must restart the recoil), then death
  input.script.hold('left'); step(40); input.script.release('left'); step(20);
  kit.hurtPlayer(p, 10, p.x + 40, p.y); step(1); const h1 = { st: p.state, anim: v.info().anim, ct: v.info().clipTick };
  step(3); p.iframes = 0; kit.hurtPlayer(p, 10, p.x + 40, p.y); step(1); const h2 = { st: p.state, anim: v.info().anim, ct: v.info().clipTick };
  if (h1.anim !== 'hurt' || h2.anim !== 'hurt' || h2.ct > 1) errs.push(`hurt: first ${JSON.stringify(h1)}, second hit ${JSON.stringify(h2)} (must restart the clip)`);
  step(40); p.iframes = 0; p.hp = 1; kit.hurtPlayer(p, 50, p.x + 40, p.y); step(30); const d1 = v.info().clipTick; step(30); const d2 = v.info().clipTick;
  if (p.state !== 'dead' || v.info().anim !== 'death' || !(d2 > d1)) errs.push(`death: state ${p.state}, clip ${v.info().anim}, ticks ${d1} -> ${d2}`);
  // control: the same script without the combat kit (the controller alone) never attacks
  const p2 = createPlayerBody(200, FEET, controller.T), in2 = createInput({ target: null }); let attacked = false;
  for (let i = 0; i < 30; i++) { if (i === 5) in2.script.tap('attack'); in2.update(); controller.update(p2, in2, map, 1 / 60, events); if (String(p2.state).startsWith('atk')) attacked = true; }
  if (errs.length) fail('hero-on-combat', errs.join('; '));
  else if (attacked) fail('hero-on-combat', 'CONTROL PASSED: the controller alone attacked');
  else pass('hero-on-combat', `real controller + combat kit, scripted input: atk1 -> atk2 -> atk3 play in order with clip tick = atkT - 1 on every attack tick and hitbox_on/off for each; jump + attack = air_atk; wall slide faces the wall (facing ${slide.facing}) and plays wall_slide; a second hit restarts hurt; 0 HP plays death and it advances (${d1} -> ${d2}); controller-only control never attacks`);
}

// ---- R4-fix checks (round-4 critics: characters 2-5, 12; motion 2-4, 13, 19; combat-feel hurt rim; style-hub mask) ----
{
  const PI = (n) => HERO.parts.findIndex((q) => q.name === n) + 1;
  const colAt = (buf, i) => (buf.color[i * 4] << 16) | (buf.color[i * 4 + 1] << 8) | buf.color[i * 4 + 2];
  const INK = [...RAMPS['hero.hero_ink']], BONE2 = RAMPS['hero.hero_bone'][2];
  /** per-part colour census of a still, and whether each ink-3 pixel sits right under the outline */
  const census = (pup, buf) => { const m = {}; let looseRim = 0; for (let i = 0; i < buf.w * buf.h; i++) { const id = pup.rig.partId[i]; if (!id || id === 255 || !buf.color[i * 4 + 3]) continue; const n = HERO.parts[id - 1].name, c = colAt(buf, i); (m[n] ??= {})[c] = (m[n][c] ?? 0) + 1; if (c === INK[3] && pup.rig.partId[i - buf.w] !== 255 && pup.rig.partId[i - 1] !== 255) looseRim++; /* R5: the lit edge also runs down the BACK (rimBack) */ } return { m, looseRim }; };
  const share = (o, c) => { const t = Object.values(o ?? {}).reduce((a, v) => a + v, 0); return t ? ((o[c] ?? 0) / t) : 0; };

  // -- parts read in albedo: hood and arm on ink 1, the cloak one calm ink-2 panel, ink 3 only as the lit top edge
  {
    const { pup, buf } = heroStill('idle', 0, { vx: 0 }); const { m, looseRim } = census(pup, buf);
    const hoodDark = share(m.hood, INK[1]) + share(m.hood, INK[3]), cloakBody = share(m.cloak, INK[2]), armDark = share(m.arm_n_lo, INK[1]) + share(m.arm_n_lo, INK[2]);
    const rimPx = Object.values(m).reduce((a, o) => a + (o[INK[3]] ?? 0), 0);
    // control: the same figure with the hood painted on the cloak's ink (the R4 fault: one blob)
    const flat = { ...HERO, id: 'hero.v2.flat', parts: HERO.parts.map((q) => (q.name === 'hood' || q.name === 'hood_tail' ? { ...q, base: 2 } : q)) };
    const fr = createRig(flat), fp = poseFromJSON(fr, heroClipJSON('idle').poses.idle_0), fb = rigBuffer(fr); rasterize(fr, fp, fb); const fm = census({ rig: fr }, fb).m, ctl = share(fm.hood, INK[1]) + share(fm.hood, INK[3]);
    const errs = [];
    if (hoodDark < 0.95) errs.push(`hood is ${(hoodDark * 100).toFixed(0)}% #1a1626 + lit edge (want >= 95%)`);
    if (cloakBody < 0.55) errs.push(`cloak is ${(cloakBody * 100).toFixed(0)}% #2a2438 (want one calm panel, >= 55%)`);
    if (armDark < 0.99) errs.push('near arm leaves the ink 1 / rim steps');
    if (looseRim) errs.push(`${looseRim} px of #3e3650 are not on the top / back edge`);
    if (rimPx < 8) errs.push(`only ${rimPx} lit-edge px`);
    if (errs.length) fail('hero-parts-read', errs.join('; '));
    else if (ctl >= 0.95) fail('hero-parts-read', 'CONTROL PASSED: a hood painted on the cloak ink still measured as dark');
    else pass('hero-parts-read', `idle albedo: hood ${(hoodDark * 100).toFixed(0)}% #1a1626 (with its lit edge), cloak ${(cloakBody * 100).toFixed(0)}% #2a2438 (one fold), ${rimPx} px of #3e3650 all directly under or in front of the outline (top / back edge); hood-on-cloak-ink control ${(ctl * 100).toFixed(0)}% (caught)`);
  }
  // -- silhouette: a pointed hood whose peak sits behind the crown, a cloak that flares, boots that stand apart, a 2x2 heart, 12 px of mask
  {
    const rowSpan = (pup, buf, ids, y) => { let x0 = 1e9, x1 = -1; for (let x = 0; x < buf.w; x++) if (ids.has(pup.rig.partId[y * buf.w + x])) { if (x < x0) x0 = x; x1 = x; } return x1 < 0 ? null : [x0 - AX, x1 - AX]; };
    const runs = (pup, buf, ids, y) => { let n = 0, on = false; for (let x = 0; x < buf.w; x++) { const v = ids.has(pup.rig.partId[y * buf.w + x]); if (v && !on) n++; on = v; } return n; };
    const shape = (name, tick) => {
      const { pup, buf } = heroStill(name, tick, { vx: 0 }); const hoodIds = partIds(['hood', 'hood_tail']), cloakIds = partIds(['cloak', 'lining']);   // R5: the lining is the cloak's front edge
      let top = -1; for (let y = 0; y < buf.h && top < 0; y++) if (rowSpan(pup, buf, hoodIds, y)) top = y;
      const peak = rowSpan(pup, buf, hoodIds, top), base = rowSpan(pup, buf, hoodIds, top + 3);
      let cTop = -1, cBot = -1; for (let y = 0; y < buf.h; y++) if (rowSpan(pup, buf, cloakIds, y)) { if (cTop < 0) cTop = y; cBot = y; }
      const rows = []; for (let y = cTop; y <= cBot; y++) { const r = rowSpan(pup, buf, cloakIds, y); if (r) rows.push(r); }
      const neckW = rows[Math.ceil(rows.length * 0.15)], hemW = rows[rows.length - 1];
      let heart = 0, mask = 0, maskE = 255; for (let i = 0; i < buf.w * buf.h; i++) { const id = pup.rig.partId[i]; if (id === PI('heart')) heart++; if (id === PI('mask') && colAt(buf, i) === BONE2) { mask++; maskE = Math.min(maskE, buf.data[i * 4 + 1]); } }
      return { peakW: peak ? peak[1] - peak[0] + 1 : 99, peakX: peak ? peak[1] : 99, baseW: base ? base[1] - base[0] + 1 : 0, neck: neckW ? neckW[1] - neckW[0] + 1 : 0, hem: hemW ? hemW[1] - hemW[0] + 1 : 0, boots: runs(pup, buf, LEGS, AY - 3), heart, mask, maskE };
    };
    const i = shape('idle', 0), st = shape('stillness', 0), errs = [];
    if (i.peakW > 4 || i.peakX > 0) errs.push(`hood peak is ${i.peakW} px wide ending at x ${i.peakX} (want <= 4 px, behind the crown)`);
    if (i.baseW < 6) errs.push(`hood is ${i.baseW} px wide 3 rows under its peak (want >= 6)`);
    if (i.hem < i.neck + 5) errs.push(`cloak ${i.neck} px at the neck, ${i.hem} at the hem (no flare)`);
    if (i.boots !== 2) errs.push(`${i.boots} leg run(s) on the boot row (want 2: a gap between the boots)`);
    if (i.heart < 4) errs.push(`heart shows ${i.heart} px in idle`);
    if (i.mask < 12 || i.maskE < 10) errs.push(`mask ${i.mask} px of #e9e0c9, emissive floor ${i.maskE}`);
    for (const [n, t] of [['run', 0], ['skid', 0], ['land', 0], ['atk1', 0], ['atk2', 0], ['atk3', 0], ['dash_out', 0], ['plunge_land', 0], ['turn', 0], ['run_start', 0]]) { const q = shape(n, t); if (q.heart < 3) errs.push(`heart shows ${q.heart} px in ${n}`); }
    if (errs.length) fail('hero-shape', errs.join('; '));
    else if (st.boots === 2) fail('hero-shape', 'CONTROL PASSED: the feet-together stillness pose also measured two boot runs');
    else pass('hero-shape', `idle: hood peak ${i.peakW} px behind the crown over a ${i.baseW} px hood, cloak ${i.neck} -> ${i.hem} px, two boots with a gap, heart ${i.heart} px (>= 3 px in 10 grounded clips), mask ${i.mask} px with an emissive floor; feet-together control ${st.boots} run (caught)`);
  }
  // -- run contact shows both legs; the thrust lunges
  {
    const legsSeen = (name, tick, skipFar) => { const { pup, buf } = heroStill(name, tick); let n = 0, f = 0; const N = partIds(['leg_n_up', 'leg_n_lo', 'foot_n']), F = partIds(['leg_f_up', 'leg_f_lo', 'foot_f']); for (let i = 0; i < buf.w * buf.h; i++) { const id = pup.rig.partId[i]; if (N.has(id)) n++; else if (F.has(id) && !skipFar) f++; } return [n, f]; };
    const c0 = legsSeen('run', 0), c5 = legsSeen('run', 10), ctl = legsSeen('run', 0, true);
    const J = (name, k) => jointsOf(heroClipJSON(name).poses[`${name}_${k}`]);
    const g = J('atk2', 5), l = J('atk2', 2), a1 = J('atk1', 2), a1g = J('atk1', 5);
    const step = l.ankle_n[0] - g.ankle_n[0], drop = l.root[1] - g.root[1], step1 = a1.ankle_n[0] - a1g.ankle_n[0];
    const errs = [];
    if (c0[0] < 8 || c0[1] < 8) errs.push(`run contact (near) shows ${c0[0]} near-leg px and ${c0[1]} far-leg px`);
    if (c5[0] < 8 || c5[1] < 8) errs.push(`run contact (far) shows ${c5[0]} / ${c5[1]} leg px`);
    if (step < 6 || step > 8.5) errs.push(`atk2 contact: front foot ${step.toFixed(1)} px ahead of the guard stance (want 6-8)`);
    if (drop < 2 || drop > 3.5) errs.push(`atk2 contact: hips ${drop.toFixed(1)} px lower (want 2-3)`);
    if (errs.length) fail('hero-legs-lunge', errs.join('; '));
    else if (ctl[1] >= 8 || step1 >= 6) fail('hero-legs-lunge', 'CONTROL PASSED: a figure without its far leg, or the standing chop, also passed');
    else pass('hero-legs-lunge', `run contact frames show both legs (${c0.join(' / ')} and ${c5.join(' / ')} px near / far); atk2 contact steps ${step.toFixed(1)} px and drops ${drop.toFixed(1)} px; controls: no far leg ${ctl[1]} px, atk1 step ${step1.toFixed(1)} px (caught)`);
  }
  // -- scarf: 3 px wide at the root, never longer than its 16 px, never bent past 35 deg, no closed loop
  {
    const drive = (chainOver) => {
      const def = chainOver ? { ...HERO, id: 'hero.v2.oldscarf', chain: { ...HERO.chain, ...chainOver } } : HERO;
      const rig = createRig(def), pose = createPose(rig); poseFromJSON(rig, heroClipJSON('run').poses.run_0, pose);
      let x = 0, maxLen = 0, maxBend = 0, minEnd = 1e9; const c = rig.chain, rest = (c.n - 1) * c.seg;
      const seq = [[140, 60], [0, 50], [-140, 40], [0, 30], [140, 8], [-140, 8], [140, 8], [0, 60]];
      let y = 0, face = 1;
      for (const [v, n] of seq) for (let k = 0; k < n; k++) {
        if (v) face = Math.sign(v); x += v / 60; y += (k < 12 && v === 0 ? -3 : k < 24 && v === 0 ? 3 : 0);
        rig.fk(pose, face); rig.stepSecondary(1 / 60, x, y);
        let len = 0; for (let i = 1; i < c.n; i++) len += Math.hypot(c.x[i] - c.x[i - 1], c.y[i] - c.y[i - 1]);
        maxLen = Math.max(maxLen, len);
        for (let i = 2; i < c.n; i++) { let d = Math.atan2(c.y[i] - c.y[i - 1], c.x[i] - c.x[i - 1]) - Math.atan2(c.y[i - 1] - c.y[i - 2], c.x[i - 1] - c.x[i - 2]); if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; maxBend = Math.max(maxBend, Math.abs(d)); }
        minEnd = Math.min(minEnd, Math.hypot(c.x[c.n - 1] - c.x[0], c.y[c.n - 1] - c.y[0]));
      }
      return { rest, maxLen, bend: maxBend * 180 / Math.PI, minEnd };
    };
    const now = drive(null), old = drive({ n: 8, seg: 2.8, maxBend: 1.1, taut: false, iters: 3, lift: 0, gravity: 260, drift: 170, wave: 1500, waveLen: 3.2, damping: 0.9, wind: 90 });
    const { pup, buf } = heroStill('run', 0); let wide = 0; const SC = PI('scarf');
    for (let x = 0; x < buf.w; x++) { let n = 0; for (let y = 0; y < buf.h; y++) if (pup.rig.partId[y * buf.w + x] === SC) n++; wide = Math.max(wide, n); }
    const errs = [];
    if (now.rest < 14 || now.rest > 18) errs.push(`scarf rest length ${now.rest} px (want 14-18)`);
    if (now.maxLen > now.rest * 1.08) errs.push(`scarf stretched to ${now.maxLen.toFixed(1)} px (rest ${now.rest})`);
    if (now.bend > 36) errs.push(`scarf bent ${now.bend.toFixed(0)} deg at a joint (limit 35)`);
    if (now.minEnd < 4) errs.push(`scarf tip came within ${now.minEnd.toFixed(1)} px of its root (a loop)`);
    if (wide < 3 || wide > 5) errs.push(`scarf is ${wide} px thick in the run (want 3)`);
    if (errs.length) fail('hero-scarf', errs.join('; '));
    else if (old.maxLen <= old.rest * 1.08 && old.bend <= 36) fail('hero-scarf', 'CONTROL PASSED: the R4 chain (8 x 2.8 px, 63 deg, not taut) also stayed inside the limits');
    else pass('hero-scarf', `run / stop / reverse / jitter script: rest ${now.rest} px, longest ${now.maxLen.toFixed(1)} px, sharpest joint ${now.bend.toFixed(0)} deg, tip never nearer than ${now.minEnd.toFixed(1)} px to the root, ${wide} px thick; the R4 chain reached ${old.maxLen.toFixed(1)} px of ${old.rest.toFixed(1)} and ${old.bend.toFixed(0)} deg (control caught)`);
  }
  // -- the view: run_start, turn, held skid, running landing, double jump, air attack clamp, boot pose, the red hurt rim
  {
    const renderer = { atlas: { add: (k, b) => ({ w: b.w, h: b.h }) }, sprite() {} };
    const mk = () => { const v = createHeroView({ renderer, events: { emit() {} } }); const b = { state: 'idle', stateTicks: 0, x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, landed: false, hp: 100, maxHp: 100, atk: 0, atkT: 0, plungePhase: 0, lastJump: '', deadTicks: 0 }; v.reset(b, null); let tick = 0; return { v, b, go(state, n, o = {}) { const out = []; for (let i = 0; i < n; i++) { Object.assign(b, o); if (b.state !== state) { b.state = state; b.stateTicks = 0; } else b.stateTicks++; b.x += b.vx / 60; v.update(b, tick++); v.draw(0, 0); out.push(v.info().anim); } return out; } }; };
    const errs = [], count = (a, n) => a.filter((x) => x === n).length;
    { const w = mk(); const bootY = w.v.rig.jy[w.v.rig.jointIndex.root]; if (Math.abs(bootY + 15) > 1.5) errs.push(`after reset the pelvis is at y ${bootY.toFixed(1)} (want about -15: posed before the first tick)`); }
    { const w = mk(); w.go('idle', 4); const a = w.go('run', 12, { vx: 140 }); if (count(a, 'run_start') !== 6 || a[6] !== 'run') errs.push(`idle -> run played ${a.slice(0, 8)}`); }
    { const w = mk(); w.go('run', 20, { vx: 140 }); const a = w.go('run', 8, { vx: -100, facing: -1 }); if (count(a, 'turn') !== 4) errs.push(`a facing flip in the run played ${a}`); const c = w.go('run', 6, { vx: -140 }); if (c.includes('turn')) errs.push('turn replayed without a flip'); }
    { const w = mk(); w.go('run', 20, { vx: 140 }); const a = [...w.go('skid', 3, { vx: 60 }), ...w.go('idle', 14, { vx: 0 })]; if (count(a, 'skid') !== 12) errs.push(`a stop from 140 px/s showed the skid for ${count(a, 'skid')} ticks (lock 3+4+5 = 12)`);
      const s = mk(); s.go('run', 20, { vx: 50 }); const c = [...s.go('skid', 2, { vx: 35 }), ...s.go('idle', 14, { vx: 0 })]; if (count(c, 'skid') >= 12) errs.push('CONTROL: a slow stop also held the full skid'); }
    { const w = mk(); w.go('fall', 10, { vx: 140, vy: 300, grounded: false }); const a = w.go('run', 8, { vx: 140, vy: 0, grounded: true }); if (count(a, 'land_run') !== 3 || a[3] !== 'run') errs.push(`fall -> run played ${a}`); }
    { const w = mk(); w.go('fall', 6, { grounded: false, vy: 100 }); const a = w.go('doublejump', 13, { vy: -200 }); if (count(a, 'double_jump') !== 13) errs.push(`doublejump played ${a.slice(0, 4)}`); }
    { const w = mk(); const A = FERRY_POLE.air; w.b.grounded = false; let last = ''; for (let t = 1; t <= A.total; t++) { w.b.atkT = t; w.go('air_attack', 1); } w.b.atkT = 0; w.go('air_attack', 1); last = w.v.info().clipTick; if (last !== HERO_CLIPS.air_atk.length - 1) errs.push(`air attack with a cleared counter shows clip tick ${last}, not its last`); }
    { const w = mk(); w.b.hurtTick = 5; const seq = []; for (let t = 0; t < 8; t++) { w.go('hurt', 1); const buf = w.v.puppet.buffer(); w.v.puppet.raster(buf, 0, t < HURT_RIM_F ? HURT_RIM : 0); let rim = 0, white = 0; for (let i = 0; i < buf.w * buf.h; i++) { if (!buf.color[i * 4 + 3]) continue; const c = colAt(buf, i); if (c === HURT_RIM) rim++; if (c === 0xffffff) white++; } seq.push(`${rim > 40 ? 'R' : '.'}${white ? 'W' : ''}`); }
      if (seq.join('') !== 'RRRR....') errs.push(`hurt rim sequence ${seq.join('')} (want 4 red-rim ticks, no white)`); if (HURT_RIM_F !== LOCK.player.tuning.hit_flash.player_red_rim_f) errs.push('HURT_RIM_F differs from DESIGN_LOCK hit_flash.player_red_rim_f'); }
    if (skidHold(140) !== 12 || skidHold(30) !== 3) errs.push('skidHold thresholds');
    if (errs.length) fail('hero-transitions', errs.join('; '));
    else pass('hero-transitions', 'idle -> run plays run_start x6 then run; a facing flip plays turn x4 (and not again without a flip); a stop from 140 px/s shows the skid 12 ticks (a 35 px/s stop does not: control); fall -> run plays land_run x3; doublejump plays double_jump x13; a cleared air-attack counter holds the last frame; reset poses the figure; hurt = 4 ticks of red rim, no white');
  }
}

// ---- 11. silhouette against the locked sheets (a trend, with a wrong-pose control) ----------------------------------------
{
  const OUT = join(ROOT, 'out', 'hero'); mkdirSync(OUT, { recursive: true });
  const piece = (name, tick, file, o) => { const { buf } = heroStill(name, tick, o); const px = renderPreview(buf, 'albedo', { palette: 'preta' }); writeFileSync(join(OUT, file), encodePng(buf.w, buf.h, px)); return join(OUT, file); };
  const iou = (ref, rect, pieceFile, out) => { const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'side-by-side.mjs'), '--ref', join(ROOT, 'refs', 'locked', ref), '--rect', rect.join(','), '--piece', pieceFile, '--diff', '--scale', '8', '--out', join(OUT, out)], { encoding: 'utf8' }); const m = /silhouette IoU ([\d.]+)/.exec(r.stdout ?? ''); return m ? Number(m[1]) : NaN; };
  const idleA = iou('S4a.png', [1089, 343, 523, 912], piece('idle', 0, 'piece-idle.png', { vx: 0 }), 'sbs-idle-S4a3.png');
  const idleB = iou('S4b.png', [1742, 791, 288, 466], join(OUT, 'piece-idle.png'), 'sbs-idle-S4b12.png');
  const runC = iou('S4c.png', [46, 368, 653, 885], piece('run', 0, 'piece-run-contact.png'), 'sbs-run-S4c1.png');
  const ctl = iou('S4a.png', [1089, 343, 523, 912], piece('dash', 4, 'piece-dash.png'), 'sbs-control-dash-vs-S4a3.png');
  if ([idleA, idleB, runC, ctl].some(Number.isNaN)) fail('ref-silhouette', 'side-by-side.mjs gave no IoU');
  else if (idleA < 0.4 || idleB < 0.4) fail('ref-silhouette', `idle IoU ${idleA} (S4a #3), ${idleB} (S4b #12): below 0.4`);
  else if (ctl >= Math.min(idleA, idleB) - 0.1) fail('ref-silhouette', `CONTROL PASSED: the dash pose scored ${ctl} against the standing reference (idle ${idleA})`);
  else pass('ref-silhouette', `idle vs S4a #3 IoU ${idleA}, vs S4b #12 ${idleB}; run contact vs S4c #1 ${runC} (the sheet plants the pole each step; ours carries it); wrong-pose control (dash vs S4a #3) ${ctl} (caught). Side-by-sides in out/hero/sbs-*.png`);
}

// ---- R5 (HERO ANIMATOR): the vault plant, the other two weapons, masks, skills, quiet verbs, secondary motion, death ----
{
  const ids = (names) => partIds(names);
  const countIds = (pup, buf, set) => { let n = 0; for (let i = 0; i < buf.w * buf.h; i++) if (set.has(pup.rig.partId[i])) n++; return n; };
  const fakeRenderer = { atlas: { add: (k, b) => ({ w: b.w, h: b.h }) }, sprite() {} };
  const newBody = (o = {}) => ({ state: 'idle', stateTicks: 0, x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, landed: false, hp: 100, maxHp: 100, atk: 0, atkT: 0, plungePhase: 0, lastJump: '', deadTicks: 0, weaponId: 'ferry_pole', ...o });

  // -- strings-on-arc: every active tick of every new strike puts its implement on weapons.js's arc, at its reach --------
  {
    const errs = [], worst = { d: 0, at: '' }; let n = 0;
    const SKS = SICKLE_MOONS, MLS = MILLSTONE;
    /** the drawn implement's angle and reach (px from the combat pivot) on a still: near / far sickle or the stone */
    const measure = (name, t, which) => {
      const { pup } = heroStill(name, t, { weapon: weaponOf(name) }); const r = pup.rig, ji = r.jointIndex;
      if (which === 'ml') { const hx = r.jx[ji.hand_n], hy = r.jy[ji.hand_n], sx = r.jx[ji.ml_head], sy = r.jy[ji.ml_head]; const a = Math.atan2(sy - hy, sx - hx) * 180 / Math.PI; return { a, reach: Math.hypot(sx - HAND[0], sy - HAND[1]) + MILL.r + HAND[0] }; }
      const j = which === 'n' ? ji.weapon : ji.weapon_f, hand = which === 'n' ? ji.hand_n : ji.hand_f, a = r.qW[j];
      const tx = r.jx[hand] + Math.cos(a * Math.PI / 180) * SICKLE.reach, ty = r.jy[hand] + Math.sin(a * Math.PI / 180) * SICKLE.reach;
      return { a, reach: Math.hypot(tx - HAND[0], ty - HAND[1]) + HAND[0] };
    };
    const wrapD = (d) => { d = ((d + 540) % 360) - 180; return Math.abs(d); };
    const cases = [['sk1', SKS.combo[0], 'n', SKS], ['sk2', SKS.combo[1], 'f', SKS], ['sk3', SKS.combo[2], 'n', SKS], ['sk4', SKS.combo[3], 'f', SKS], ['sk5', SKS.combo[4], 'n', SKS], ['sk_air', SKS.air, 'n', SKS],
      ['ml1', MLS.combo[0], 'ml', MLS], ['ml2', MLS.combo[1], 'ml', MLS], ['ml_air', MLS.air, 'ml', MLS]];
    const SK_FLOOR = Math.asin((-2.5 - HAND[1]) / (SKS.reach - HAND[0])) * 180 / Math.PI, ML_FLOOR = Math.asin((-1.5 - MILL.r - HAND[1]) / (MLS.reach - HAND[0] - MILL.r)) * 180 / Math.PI;
    for (const [name, def, which, W] of cases) {
      const c = HERO_CLIPS[name], on = c.events.find((e) => e.type === 'hitbox_on'), off = c.events.find((e) => e.type === 'hitbox_off');
      if (!on || on.tick !== def.startup || !off || off.tick !== def.startup + def.active) errs.push(`${name}: hitbox events ${on?.tick}/${off?.tick} != ${def.startup}/${def.startup + def.active}`);
      if (c.length !== def.startup + def.active + def.recovery) errs.push(`${name}: ${c.length} ticks != ${def.total}`);
      if (c.frames.length > 6) errs.push(`${name}: ${c.frames.length} frames (lock weapon_combo frames_per_hit 4-6)`);
      const floor = which === 'ml' ? ML_FLOOR : SK_FLOOR;
      for (let i = 1; i <= def.active; i++) {
        let want = arcAngle(def.arc, i / def.active); if (def.ground) want = Math.min(want, floor);
        const m = measure(name, def.startup + i - 1, which), d = wrapD(m.a - want);
        n++; if (d > worst.d) { worst.d = d; worst.at = `${name} f${i}`; }
        if (d > 16) errs.push(`${name} active ${i}: implement at ${m.a.toFixed(0)} deg, arc ${want.toFixed(0)}`);
        if (m.reach < W.reach - 9) errs.push(`${name} active ${i}: reach ${m.reach.toFixed(1)} px (weapon ${W.reach})`);
      }
    }
    // control: the wind-up tick of sk1 is far from the arc's first active angle
    const ctl = wrapD(measure('sk1', 0, 'n').a - arcAngle(SKS.combo[0].arc, 0.5));
    if (errs.length) fail('strings-on-arc', errs.slice(0, 6).join('; '));
    else if (ctl < 25) fail('strings-on-arc', `CONTROL PASSED: the sk1 wind-up sits ${ctl.toFixed(0)} deg from the arc`);
    else pass('strings-on-arc', `${n} active ticks over sk1-5, sk_air, ml1, ml2, ml_air: implement within 16 deg of weapons.js arcAngle (worst ${worst.d.toFixed(1)} at ${worst.at}; ground hits stop at the floor), reach within 9 px; hitbox_on/off = startup / startup + active; <= 6 frames per hit; wind-up control ${ctl.toFixed(0)} deg off (caught)`);
  }
  // -- weapons and masks on the rig: only the held weapon draws, the carry grips, six distinct masks ----------------------
  {
    const errs = [], W = HERO_PARTS.weapons, all = new Set(Object.values(W).flat());
    for (const [w, names] of Object.entries(W)) {
      const { pup, buf } = heroStill('idle', 0, { vx: 0, weapon: w }); const mine = countIds(pup, buf, ids(names)), others = countIds(pup, buf, ids([...all].filter((q) => !names.includes(q))));
      if (mine < 6 || others) errs.push(`${w}: ${mine} px of its own parts, ${others} px of other weapons`);
    }
    { const { pup } = heroStill('idle', 0, { vx: 0, weapon: 'millstone' }); const r = pup.rig, ji = r.jointIndex; if (!(r.jy[ji.ml_head] < r.jy[ji.neck] && r.jx[ji.ml_head] < r.jx[ji.neck])) errs.push(`millstone carry: the stone is not up behind the shoulder (${r.jx[ji.ml_head].toFixed(0)}, ${r.jy[ji.ml_head].toFixed(0)})`); }
    { const { pup } = heroStill('run', 4, { weapon: 'sickle_moons' }); const r = pup.rig; if (Math.abs(r.qW[r.jointIndex.weapon] - CARRY.sickle_moons.near) > 12) errs.push(`sickle carry: blade at ${r.qW[r.jointIndex.weapon]} deg in the run`); }
    // empty hands (Crescent Throw in flight)
    { const pup = createPuppet(), buf = pup.buffer(); pup.setWeapon('sickle_moons'); pup.update({}); pup.raster(buf); const a = countIds(pup, buf, ids(W.sickle_moons)); pup.setEmptyHands(true); pup.raster(buf); const b = countIds(pup, buf, ids(W.sickle_moons)); if (!(a > 6 && b === 0)) errs.push(`empty hands: ${a} -> ${b} blade px`); }
    // masks: each adds its own pixels in the head, all six differ, palette = hero + the lamp's two flame steps
    const bare = heroStill('idle', 0, { vx: 0 }); const maskPx = {}, flame = new Set([RAMPS['ui.light_fire_red'][2], RAMPS['ui.light_earth_yellow'][2]]);
    const heroCols = new Set([HERO_OUTLINE, ...['hero_ink', 'hero_bone', 'soul_cyan', 'ferry_wood', 'implement_iron'].flatMap((r) => RAMPS[`hero.${r}`])]);
    for (const m of Object.keys(MASK_ART)) {
      const s2 = heroStill('idle', 0, { vx: 0, mask: m }); let d = 0, off = 0; const sig = [];
      for (let i = 0; i < s2.buf.w * s2.buf.h; i++) { const a = s2.buf.color[i * 4 + 3] ? (s2.buf.color[i * 4] << 16) | (s2.buf.color[i * 4 + 1] << 8) | s2.buf.color[i * 4 + 2] : -1, b = bare.buf.color[i * 4 + 3] ? (bare.buf.color[i * 4] << 16) | (bare.buf.color[i * 4 + 1] << 8) | bare.buf.color[i * 4 + 2] : -1; if (a !== b) { d++; sig.push(i, a); } if (a >= 0 && !heroCols.has(a) && !(m === 'lamp' && flame.has(a))) off++; }
      maskPx[m] = sig.join(','); if (d < 4) errs.push(`mask ${m} changes only ${d} px`); if (off) errs.push(`mask ${m}: ${off} px off the hero ramps`);
    }
    if (new Set(Object.values(maskPx)).size !== 6) errs.push('two masks draw the same pixels');
    const ctlPup = createPuppet(); ctlPup.setMask('nonsense'); const ctlNull = ctlPup.mask() === null;
    if (errs.length) fail('hero-weapons-masks', errs.join('; '));
    else if (!ctlNull) fail('hero-weapons-masks', 'CONTROL PASSED: an unknown mask id was accepted');
    else pass('hero-weapons-masks', `each weapon draws only its own parts (pole / sickles / millstone); Millstone carried up behind the shoulder, sickles point-down outside their strings; empty hands hide both blades; six masks (S4d) each change the head (${Object.keys(MASK_ART).map((m) => maskPx[m].split(',').length / 2).join(' / ')} px) and differ; hero ramps only (+2 flame steps on the Lamp); unknown-mask control rejected`);
  }
  // -- the vault: the tip stays on the plant while the body rises over it, then lets go ----------------------------------
  {
    const run = (plantOn) => {
      const v = createHeroView({ renderer: fakeRenderer, events: { emit() {} } }), b = newBody({ x: 100, y: 100 }); v.reset(b, null);
      if (!plantOn) v.puppet.plantAt = () => {};
      const tips = [], ys = []; let planted = 0, released = -1;
      const VS = FERRY_POLE.special;
      for (let t = 0; t < 40; t++) {
        const atkOn = t < VS.startup + VS.active;
        b.state = 'vault'; b.atk = atkOn ? 5 : 0; b.atkT = atkOn ? t + 1 : 0; b.stateTicks = t;
        if (t >= VS.startup) { b.grounded = false; b.y -= Math.max(0, 5.5 - (t - VS.startup) * 0.2); b.x += 1.4; }   // about the controller's vault: 80 px up and forward by the apex
        v.update(b, t); v.draw(0, 0);
        const r = v.puppet.rig, ji = r.jointIndex, f = v.puppet.facing;
        const tx = b.x + 6 + f * r.jx[ji.pole_tip], ty = b.y + 28 + r.jy[ji.pole_tip];
        if (v.puppet.planted()) { planted++; tips.push([tx, ty]); ys.push(b.y); } else if (planted && released < 0) released = t;
      }
      const sx = tips.map((q) => q[0]), sy = tips.map((q) => q[1]);
      return { planted, released, spread: tips.length ? Math.max(Math.max(...sx) - Math.min(...sx), Math.max(...sy) - Math.min(...sy)) : 0, rise: ys.length ? ys[0] - Math.min(...ys) : 0 };
    };
    const ok = run(true), ctl = run(false);
    // control: without the plant the tip travels with the body
    const free = (() => { const v = createHeroView({ renderer: fakeRenderer, events: { emit() {} } }), b = newBody({ x: 100, y: 100 }); v.reset(b, null); v.puppet.plantAt = () => {}; const xs = []; for (let t = 0; t < 14; t++) { const on = t < 9; b.state = 'vault'; b.atk = on ? 5 : 0; b.atkT = t + 1; if (t >= 6) { b.grounded = false; b.y -= 6; b.x += 2; } v.update(b, t); const r = v.puppet.rig; xs.push(b.y + 28 + r.jy[r.jointIndex.pole_tip]); } return Math.max(...xs) - Math.min(...xs); })();
    if (!(ok.planted >= 7 && ok.spread <= 2 && ok.rise >= 8 && ok.released > 0)) fail('vault-plant', `planted ${ok.planted} ticks, tip spread ${ok.spread.toFixed(1)} px while the body rose ${ok.rise.toFixed(1)} px, released at ${ok.released}`);
    else if (ctl.planted || free < 8) fail('vault-plant', `CONTROL PASSED: without the plant the tip moved ${free.toFixed(1)} px`);
    else pass('vault-plant', `the tip holds its floor point (spread ${ok.spread.toFixed(1)} px) for ${ok.planted} ticks while the body rises ${ok.rise.toFixed(0)} px over it, then lets go (tick ${ok.released}); no-plant control: the tip rides up ${free.toFixed(0)} px (caught)`);
  }
  // -- the view: new states reach their clips --------------------------------------------------------------------------
  {
    const errs = [], v = createHeroView({ renderer: fakeRenderer, events: { emit() {} } }), b = newBody(); v.reset(b, null);
    const step = (o, n = 1) => { for (let i = 0; i < n; i++) { Object.assign(b, typeof o === 'function' ? o(i) : o); v.update(b, i); v.draw(0, 0); } return v.info(); };
    let i = step({ state: 'sk3', weaponId: 'sickle_moons', atk: 6, atkT: 5 }); if (i.anim !== 'sk3' || i.clipTick !== 4 || i.weapon !== 'sickle_moons') errs.push(`sk3 -> ${i.anim} @${i.clipTick} (${i.weapon})`);
    i = step({ state: 'grind', weaponId: 'millstone', atk: 5, atkT: 15 }); if (i.anim !== 'grind' || i.clipTick !== 14) errs.push(`grind -> ${i.anim} @${i.clipTick}`);
    i = step({ state: 'skill_cast', weaponId: 'ferry_pole', atk: 9, atkT: 3, skillId: 'gore', masks: ['ox', null], maskActive: 0 }); if (i.anim !== 'skill_gore' || i.mask !== 'ox') errs.push(`gore -> ${i.anim} (${i.mask})`);
    i = step({ skillId: 'stoop', skillPhase: 3, masks: ['hawk', null] }); if (i.anim !== 'skill_stoop_dive') errs.push(`stoop phase 3 -> ${i.anim}`);
    i = step({ skillId: 'closed_lotus', skillPhase: 1, atkT: 40 }); if (i.anim !== 'skill_lotus') errs.push(`lotus -> ${i.anim}`);
    i = step({ state: 'swap_strike', atk: 8, atkT: 6 }); if (i.anim !== 'swap_strike' || i.clipTick !== 5) errs.push(`swap -> ${i.anim} @${i.clipTick}`);
    i = step({ state: 'let_go', atk: 0, atkT: 0 }, 3); if (i.anim !== 'let_go') errs.push(`let_go -> ${i.anim}`);
    let fid = -1; for (let k = 0; k < 400; k++) { b.state = 'idle'; v.update(b, k); if (v.info().anim === 'idle_fidget' && fid < 0) fid = k; } if (fid < 300 || fid > 380) errs.push(`fidget first at ${fid} idle ticks (want ${IDLE_FIDGET.first})`);
    v.cue('resurface'); i = step({ state: 'idle' }); if (i.anim !== 'resurface') errs.push(`cue resurface -> ${i.anim}`);
    // control: a state the view does not know falls back to idle
    const c = createHeroView({ renderer: fakeRenderer, events: { emit() {} } }), cb = newBody({ state: 'no_such_state' }); c.reset(cb, null); c.update(cb, 0);
    if (errs.length) fail('hero-states-r5', errs.join('; '));
    else if (c.info().anim !== 'idle') fail('hero-states-r5', 'CONTROL PASSED: an unknown state found a clip');
    else pass('hero-states-r5', `sk3 / grind play on atkT - 1 with the weapon held; skill_cast picks skill_gore (Ox worn), stoop phase 3 the dive, lotus its kneel; swap_strike on atkT - 1; let_go loops; the fidget first plays after ${fid} idle ticks; cue('resurface') plays; unknown-state control -> idle`);
  }
  // -- secondary motion: scarf tip, back hem corner and hood tip each visibly react to a stop, a jump and a turn ---------------
  {
    const react = (lagOn) => {
      const pup = createPuppet(); const r = pup.rig, ji = r.jointIndex; if (!lagOn) { r.def.lag && (r.lagScale = 0); }
      const ctx = { vx: 0, vy: 0, facing: 1, worldX: 0, worldY: 0, landTicks: 99, tick: 0, grounded: true };
      // hem / hood: the lag springs' own displacement of the joint (what the cloth adds over the keyed pose, rig px)
      const lagOf = (j) => [r.lagW.x * r.lagScale * r.lagWX[j], r.lift.x * r.lagScale * r.lagWY[j]];
      const rel = () => { const ch = r.chain; return { s: [(ch.x[ch.n - 1] - ctx.worldX) * ctx.facing - r.jx[ji.neck], ch.y[ch.n - 1] - ctx.worldY - r.jy[ji.neck]], hem: lagOf(ji.c_hb), hood: lagOf(ji.hood_tip) }; };
      const out = { s: 0, hem: 0, hood: 0 }; let x = 0, y = 0;
      const seg = (clip, n, vx, vy, face) => { pup.play(clip); const a = rel(); let m = { s: 0, hem: 0, hood: 0 }; for (let k = 0; k < n; k++) { ctx.vx = vx; ctx.vy = vy; ctx.facing = face; x += vx / 60; y += vy / 60; ctx.worldX = x; ctx.worldY = y; ctx.tick++; pup.update(ctx); if (!lagOn) { r.lagW.x = r.lagW.v = r.lift.x = r.lift.v = 0; } const b2 = rel(); for (const kk of ['s', 'hem', 'hood']) m[kk] = Math.max(m[kk], Math.hypot(b2[kk][0] - a[kk][0], b2[kk][1] - a[kk][1])); } return m; };
      seg('idle', 40, 0, 0, 1); seg('run', 40, 140, 0, 1);
      for (const m of [seg('idle', 20, 0, 0, 1), seg('rise', 14, 60, -300, 1), seg('run', 20, -140, 0, -1)]) for (const kk of Object.keys(out)) out[kk] = Math.max(out[kk], m[kk]);
      return out;
    };
    const on = react(true), off = react(false);
    // the cloth lag is the reaction of hem and hood; the scarf is the chain (its control freezes the lag only)
    if (!(on.s >= 6 && on.hem >= 3 && on.hood >= 1.5)) fail('hero-secondary', `stop / jump / turn moved the scarf tip ${on.s.toFixed(1)} px, the hem corner ${on.hem.toFixed(1)}, the hood tip ${on.hood.toFixed(1)} relative to the body (want 6 / 3 / 1.5)`);
    else if (off.hem >= 3 || off.hood >= 1.5) fail('hero-secondary', `CONTROL PASSED: with the lag springs held at rest the hem still moved ${off.hem.toFixed(1)} px, the hood ${off.hood.toFixed(1)}`);
    else pass('hero-secondary', `stop / jump / turn: scarf tip moves ${on.s.toFixed(1)} px, back hem corner ${on.hem.toFixed(1)} px, hood tip ${on.hood.toFixed(1)} px relative to the body; lag-held control ${off.hem.toFixed(1)} / ${off.hood.toFixed(1)} px (caught)`);
  }
  // -- death: the collapse reads before the dissolve takes the body (TUNING.combat.deathKneelF) ---------------------------
  {
    const kneelF = TUNING.combat.deathKneelF, at = (t) => { const { pup, buf } = heroStill('death', t, { vx: 0 }); const b = bounds(pup, buf, ids(HERO_PARTS.weapon)); const r = pup.rig; return { top: b.y0, head: r.jy[r.jointIndex.head], poleA: r.qW[r.jointIndex.weapon] }; };
    const k20 = at(20), k45 = at(45), kEnd = at(kneelF - 1), ctl = at(21);
    if (!(kEnd.top - k20.top >= 6 && kEnd.head - k20.head >= 4 && Math.abs(kEnd.poleA - k20.poleA) >= 30)) fail('death-collapse', `tick ${kneelF - 1} vs 20: top ${k20.top} -> ${kEnd.top}, head ${k20.head.toFixed(1)} -> ${kEnd.head.toFixed(1)}, pole ${k20.poleA} -> ${kEnd.poleA} (want the fold: 6 px lower, the head 4 px down, the pole falling 30 deg)`);
    else if (kneelF < 46) fail('death-collapse', `TUNING.combat.deathKneelF ${kneelF}: the dissolve takes the body before the fold (key 7 starts at tick 46)`);
    else if (ctl.top - k20.top >= 6) fail('death-collapse', 'CONTROL PASSED: one tick later already counted as the collapse');
    else pass('death-collapse', `the live rig is drawn to deadTicks ${kneelF} (TUNING.combat.deathKneelF); by then the kneel (tick 20) has folded: top ${k20.top} -> ${k45.top} (tick 45) -> ${kEnd.top}, head down ${(kEnd.head - k20.head).toFixed(1)} px, the pole fallen ${Math.abs(kEnd.poleA - k20.poleA).toFixed(0)} deg; tick-21 control not a collapse`);
  }
}
}

// ---- sheets ----------------------------------------------------------------------------------------
const CROP = { x: AX - 36, y: AY - 58, w: 86, h: 70 };       // the cell every strip shows (pivot at 36, 58)
function cropPx(buf, mode = 'albedo') {
  const px = renderPreview(buf, mode, { palette: 'preta' }), out = new Uint8ClampedArray(CROP.w * CROP.h * 4);
  for (let y = 0; y < CROP.h; y++) for (let x = 0; x < CROP.w; x++) for (let c = 0; c < 4; c++) out[(y * CROP.w + x) * 4 + c] = px[((y + CROP.y) * buf.w + x + CROP.x) * 4 + c];
  return out;
}
const BGS = [0x2b211d, 0x455a5b, 0xc4c4c4];                   // soot, incense teal, the reference sheets' grey
/** the locked crop each clip answers to: [sheet, [x, y, w, h] in the 2752 px source, label] (refs/locked/*.crops.txt) */
const REFS = {
  idle: ['S4b', [1742, 791, 288, 466], 'S4b #12'], stillness: ['S4b', [2081, 791, 234, 466], 'S4b #13'], run: ['S4c', [46, 368, 1308, 893], 'S4c #1-2'],
  takeoff: ['S4b', [865, 173, 302, 470], 'S4b #3'], rise: ['S4b', [865, 173, 302, 470], 'S4b #3'], apex: ['S4b', [1195, 96, 334, 471], 'S4b #4'], fall: ['S4b', [1576, 179, 297, 458], 'S4b #5'],
  dash: ['S4b', [1886, 332, 488, 340], 'S4b #6'], dash_out: ['S4b', [1886, 332, 488, 340], 'S4b #6'], atk1: ['S4b', [2288, 235, 424, 437], 'S4b #7'], atk2: ['S4b', [678, 837, 389, 420], 'S4b #9'],
  atk3: ['S4b', [106, 842, 575, 409], 'S4b #8'], air_atk: ['S4b', [1089, 755, 258, 466], 'S4b #10'], plunge_hang: ['S4b', [1089, 755, 258, 466], 'S4b #10'], plunge_fall: ['S4b', [1089, 755, 258, 466], 'S4b #10'],
  hurt: ['S4b', [1393, 762, 338, 471], 'S4b #11'], vault_fly: ['S4b', [1393, 762, 338, 471], 'S4b #11'], death: ['S4b', [2384, 831, 253, 425], 'S4b #14'], skid: ['S4b', [97, 264, 430, 408], 'S4b #1'],
  land: ['S4a', [1089, 343, 523, 912], 'S4a #3'], land_heavy: ['S4a', [1089, 343, 523, 912], 'S4a #3'],
  // R5
  vault: ['S4b', [1393, 762, 338, 471], 'S4b #11'], vault_swing: ['S4b', [1393, 762, 338, 471], 'S4b #11'],
  ...Object.fromEntries(['sk1', 'sk2', 'sk3', 'sk4', 'sk5', 'sk_air', 'crescent'].map((n) => [n, ['S4d', [1105, 871, 543, 425], 'S4d #8-9']])),
  ...Object.fromEntries(['ml1', 'ml2', 'ml_air', 'grind'].map((n) => [n, ['S4d', [1949, 762, 293, 602], 'S4d #10']])),
  let_go: ['S4b', [2081, 791, 234, 466], 'S4b #13'], idle_fidget: ['S4b', [1742, 791, 288, 466], 'S4b #12'], resurface: ['S4b', [2384, 831, 253, 425], 'S4b #14'],
  skill_lotus: ['S4b', [2384, 831, 253, 425], 'S4b #14'], skill_stoop_dive: ['S4b', [1089, 755, 258, 466], 'S4b #10'],
};
const refImgs = new Map();
const refImg = (sheet) => { if (!refImgs.has(sheet)) refImgs.set(sheet, decodePng(readFileSync(join(ROOT, 'refs', 'locked', `${sheet}.png`)))); return refImgs.get(sheet); };
function stripSheet(names, file, S = 4, WMAX = 1900) {
  // per clip: its locked reference crop (REF), then every key at S x over its 1x copy on soot / teal / sheet grey
  const cw = CROP.w * S + 4, ch = 12 + CROP.h * S + 2 + CROP.h + 6;
  const cells = [];
  for (const n of names) {
    const c = HERO_CLIPS[n];
    cells.push({ n, ref: REFS[n] ?? null, label: `${n} ${c.frames.map((q) => q.ticks).join(',')}${c.loop ? ' loop' : ''}  REF ${REFS[n]?.[2] ?? 'none (no locked pose)'}` });
    c.frames.forEach((f, i) => cells.push({ n, i, label: `${i}`, px: cropPx(heroStill(n, c.starts[i], { weapon: weaponOf(n), mask: SHEET_MASK[n] }).buf) }));
  }
  const per = Math.max(1, Math.floor((WMAX - 8) / cw));
  const pos = []; let x = 0, y = 0;
  for (const n of names) { const len = HERO_CLIPS[n].frames.length + 1; if (x > 0 && x + len > per && len <= per) { x = 0; y++; } for (let k = 0; k < len; k++) { if (x >= per) { x = 0; y++; } pos.push([x, y]); x++; } }
  const img = new Img(8 + per * cw, 8 + (y + 1) * ch, 0x14131a);
  cells.forEach((cell, k) => {
    const x0 = 8 + pos[k][0] * cw, y0 = 8 + pos[k][1] * ch;
    img.text(cell.label, x0, y0, cell.px ? 0x8a8696 : 0xf2e6b0);
    if (!cell.px) {
      img.fill(x0, y0 + 12, CROP.w * S, CROP.h * S, 0xc4c4c4);
      if (cell.ref) { const r = refImg(cell.ref[0]); img.blitFit(r.rgba, r.w, cell.ref[1], x0, y0 + 12, CROP.w * S, CROP.h * S); }
      return;
    }
    img.fill(x0, y0 + 12, CROP.w * S, CROP.h * S, 0x4a4656); img.fill(x0, y0 + 12 + 58 * S, CROP.w * S, 1, 0x8a6a2a);
    img.blit(cell.px, CROP.w, CROP.h, x0, y0 + 12, S);
    BGS.forEach((bg, b) => { const xx = x0 + b * (CROP.w + 1), yy = y0 + 12 + CROP.h * S + 2; if (xx + CROP.w > x0 + CROP.w * S) return; img.fill(xx, yy, CROP.w, CROP.h, bg); img.blit(cell.px, CROP.w, CROP.h, xx, yy, 1); });
  });
  writeFileSync(file, encodePng(img.w, img.h, img.rgba));
}
const GROUPS = {
  'a-ground': ['idle', 'stillness', 'skid', 'land', 'land_heavy'],
  'b-run': ['run'],
  'c-air': ['takeoff', 'rise', 'apex', 'fall', 'dash', 'dash_out'],
  'c2-wall': ['wall_slide', 'wall_jump', 'vault', 'vault_fly'],
  'd-combo': ['atk1', 'atk2', 'atk3'],
  'e-air-combat': ['air_atk', 'plunge_hang', 'plunge_fall', 'plunge_land'],
  'f-hurt-death-cast': ['hurt', 'death', 'skill_cast'],
  // R5
  'g-vault': ['vault', 'vault_swing', 'vault_fly'],
  'h-sickles': ['sk1', 'sk2', 'sk3', 'sk4', 'sk5', 'sk_air', 'crescent'],
  'i-millstone': ['ml1', 'ml2', 'ml_air', 'grind'],
  'j-masks-skills': ['swap_strike', 'skill_gore', 'skill_stoop', 'skill_stoop_dive', 'skill_lotus', 'skill_lamp', 'skill_mimic', 'skill_gaff'],
  'k-quiet': ['stillness', 'let_go', 'idle_fidget', 'resurface'],
};
/** the mask each skill clip is drawn with on the sheets (the mask whose skill it is) */
const SHEET_MASK = { skill_gore: 'ox', skill_stoop: 'hawk', skill_stoop_dive: 'hawk', skill_lotus: 'lotus', skill_lamp: 'lamp', skill_mimic: 'monkey', skill_gaff: 'fisher', swap_strike: 'monkey' };
if (has('--sheets')) {
  const OUT = join(ROOT, 'out', 'hero'); mkdirSync(OUT, { recursive: true });
  const only = process.argv[process.argv.indexOf('--sheets') + 1];
  for (const [g, names] of Object.entries(GROUPS)) { if (only && !only.startsWith('-') && !g.includes(only)) continue; stripSheet(names, join(OUT, `strip-${g}.png`)); console.log(`sheet out/hero/strip-${g}.png`); }
}

if (has('--poses')) {                                        // node tools/checks/hero.mjs --poses clip:frame[:facing],... [scale] -> out/hero/poses.png
  const OUT = join(ROOT, 'out', 'hero'); mkdirSync(OUT, { recursive: true });
  const list = process.argv[process.argv.indexOf('--poses') + 1].split(','), S = Number(process.argv[process.argv.indexOf('--poses') + 2] ?? 6) || 6;
  const per = Math.max(1, Math.floor(1560 / (CROP.w * S + 4))), rowsN = Math.ceil(list.length / per);
  const img = new Img(8 + Math.min(per, list.length) * (CROP.w * S + 4), 8 + rowsN * (CROP.h * S + 16), 0x14131a);
  list.forEach((spec, k) => {
    const [n, fr, fc] = spec.split(':'), c = HERO_CLIPS[n], px = cropPx(heroStill(n, c.starts[Number(fr ?? 0)], { facing: Number(fc ?? 1) }).buf);
    const x0 = 8 + (k % per) * (CROP.w * S + 4), y0 = 8 + ((k / per) | 0) * (CROP.h * S + 16);
    img.text(spec, x0, y0, 0xf2e6b0); img.fill(x0, y0 + 12, CROP.w * S, CROP.h * S, k % 2 ? 0x6a6876 : 0x4a4656); img.fill(x0, y0 + 12 + 58 * S, CROP.w * S, 1, 0x8a6a2a); img.blit(px, CROP.w, CROP.h, x0, y0 + 12, S);
  });
  writeFileSync(join(OUT, 'poses.png'), encodePng(img.w, img.h, img.rgba)); console.log('sheet out/hero/poses.png');
}
if (has('--seq')) {                                          // a scripted state sequence through the real view, every 2nd tick: transitions, turns, blends
  const OUT = join(ROOT, 'out', 'hero'); mkdirSync(OUT, { recursive: true });
  const renderer = { atlas: { add: (k, bf) => ({ w: bf.w, h: bf.h, buf: bf }) }, sprite() {} };
  const v = createHeroView({ renderer, events: { emit() {} } });
  const b = { state: 'idle', stateTicks: 0, x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, landed: false, hp: 100, maxHp: 100, atk: 0, atkT: 0, plungePhase: 0, lastJump: 'ground', deadTicks: 0 };
  v.reset(b, null);
  // [state, ticks, vx, vy, facing]
  const SEQ = [['idle', 8, 0, 0, 1], ['run', 22, 140, 0, 1], ['run', 14, -140, 0, -1], ['skid', 4, -60, 0, -1], ['idle', 8, 0, 0, -1], ['run', 10, 140, 0, 1], ['rise', 12, 140, -300, 1], ['apex', 6, 140, 0, 1], ['fall', 10, 140, 300, 1], ['land', 10, 0, 0, 1],
    ['atk1', 18, 0, 0, 1], ['atk2', 21, 0, 0, 1], ['atk3', 36, 0, 0, 1], ['idle', 6, 0, 0, 1], ['dash', 10, 432, 0, 1], ['idle', 10, 0, 0, 1], ['hurt', 12, -140, -60, 1], ['idle', 8, 0, 0, 1]];
  const cells = []; let tick = 0, rx = 0, ry = 0;
  for (const [st, n, vx, vy, f] of SEQ) {
    for (let k = 0; k < n; k++) {
      b.state = st; b.stateTicks = k; b.vx = vx; b.vy = vy; b.facing = f; b.grounded = !['rise', 'apex', 'fall', 'hurt'].includes(st); b.landed = st === 'land' && k === 0; b.atk = st.startsWith('atk') ? 1 : 0; b.atkT = k + 1;
      rx += vx / 60; ry += vy / 60; b.x = Math.round(rx); b.y = Math.round(ry);
      v.update(b, tick); v.draw(0, 0);
      if (tick % 2 === 0) { const { buf } = heroStill('idle', 0); void buf; cells.push({ label: k < 2 ? st : '', px: cropPx(renderer.atlas.add('x', v.puppet.buffer()) && (() => { const bb = v.puppet.buffer(); v.puppet.raster(bb, 0); return bb; })()) }); }
      tick++;
    }
  }
  const S = 2, per = 12, cw = CROP.w * S + 2, ch = CROP.h * S + 12;
  const img = new Img(8 + per * cw, 8 + Math.ceil(cells.length / per) * ch, 0x14131a);
  cells.forEach((c, k) => { const x0 = 8 + (k % per) * cw, y0 = 8 + ((k / per) | 0) * ch; img.text(c.label, x0, y0, 0xf2e6b0); img.fill(x0, y0 + 10, CROP.w * S, CROP.h * S, c.label ? 0x5a566a : 0x4a4656); img.fill(x0, y0 + 10 + 58 * S, CROP.w * S, 1, 0x8a6a2a); img.blit(c.px, CROP.w, CROP.h, x0, y0 + 10, S); });
  writeFileSync(join(OUT, 'seq.png'), encodePng(img.w, img.h, img.rgba)); console.log(`sheet out/hero/seq.png (${cells.length} cells, every 2nd tick)`);
}
if (has('--zoom')) {                                         // node tools/checks/hero.mjs --zoom clip[,clip] [scale] : big cells for judging one clip
  const OUT = join(ROOT, 'out', 'hero'); mkdirSync(OUT, { recursive: true });
  const names = process.argv[process.argv.indexOf('--zoom') + 1].split(','), S = Number(process.argv[process.argv.indexOf('--zoom') + 2] ?? 6) || 6;
  for (const n of names) {
    const c = HERO_CLIPS[n], cells = c.frames.map((f, i) => cropPx(heroStill(n, c.starts[i]).buf));
    const per = Math.min(cells.length, Math.max(1, Math.floor(1560 / (CROP.w * S + 4)))), rowsN = Math.ceil(cells.length / per);
    const img = new Img(8 + per * (CROP.w * S + 4), 8 + rowsN * (CROP.h * S + 6), 0x14131a);
    cells.forEach((px, k) => { const x0 = 8 + (k % per) * (CROP.w * S + 4), y0 = 8 + ((k / per) | 0) * (CROP.h * S + 6); img.fill(x0, y0, CROP.w * S, CROP.h * S, k % 2 ? 0x6a6876 : 0x4a4656); img.fill(x0, y0 + 58 * S, CROP.w * S, 1, 0x8a6a2a); img.blit(px, CROP.w, CROP.h, x0, y0, S); });
    writeFileSync(join(OUT, `zoom-${n}.png`), encodePng(img.w, img.h, img.rgba)); console.log(`sheet out/hero/zoom-${n}.png`);
  }
}

// ---- R5: findability in real rooms (browser; fresh-observer M1 3/10, LOCK 6.4). Skip with --no-browser. ---------------
if (!has('--sheets-only') && !has('--no-browser')) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const { findability, FIND } = await import('./_hero_find.mjs');
  const SPOTS = [['hub spawn', 'scene=hub'], ['hub quay', 'scene=hub&x=520'], ['lantern_street', 'scene=room&room=lantern_street&god=1&x=188'], ['ash_stair', 'scene=room&room=ash_stair&god=1'], ['incense_garden', 'scene=room&room=incense_garden&god=1'], ['test', 'scene=room&room=test']];
  const server = await startServer({ quiet: true }); const rows = [], errs = []; let ctlPassed = 0;
  try {
    await withBrowser({ gpu: 'swiftshader', width: 1280, height: 720 }, async (page) => {
      for (const [name, q] of SPOTS) {
        await page.goto(`${server.url}index.html?paused=1&save=0&mute=1&seed=7&nohud=1&${q}`); await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
        await page.eval('(__game.step(30), true)');
        const grab = async (v) => decodePng(Buffer.from(String(await page.eval(`__game.capture("${v}")`)).split(',')[1], 'base64'));
        const A = await grab('final'), L = await grab('layerid'), r = findability(A, L), c = findability(A, L, { camouflage: true });
        rows.push(`${name} edge ${r.summary.edge} dark ${r.summary.dark} light ${r.summary.light}`);
        if (!r.ok) errs.push(`${name}: ${JSON.stringify(r.summary)}`);
        if (c.ok) ctlPassed++;
        if (has('--find-crops')) { mkdirSync(join(ROOT, 'out', 'hero'), { recursive: true }); writeFileSync(join(ROOT, 'out', 'hero', `find-${name.replace(/ /g, '_')}.png`), encodePng(r.crop.w, r.crop.h, r.crop.rgba)); }
      }
    });
  } catch (e) { errs.push(`browser: ${e.message || e}`); } finally { server.close(); }
  if (errs.length) fail('hero-findable', errs.join('; '));
  else if (ctlPassed) fail('hero-findable', `CONTROL PASSED: the hero repainted in its wall's median tone still measured findable in ${ctlPassed} spot(s)`);
  else pass('hero-findable', `final frames, 6 spots (${rows.join('; ')}): >= ${FIND.MIN_EDGE * 100}% of the silhouette ring out-contrasted by a hero pixel (OKLab dE >= ${FIND.EDGE_DE}), >= ${FIND.MIN_DARK} px darker and >= ${FIND.MIN_LIGHT} px lighter / soul-cyan than the ring by ${FIND.STEP} luma; hero-in-wall-tone control fails in all 6`);
}

process.exit(failed ? 1 : 0);
