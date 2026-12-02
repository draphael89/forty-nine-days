// Audio checks (owner: AUDIO, R5). Nobody can listen, so every claim about a sound is a measurement, and every
// measurement keeps a negative control that MUST fail (a passing control fails this file).
//   node tools/checks/audio.mjs            Node gates + ffmpeg gates on the shipped music + headless offline renders
//   node tools/checks/audio.mjs --node     Node + ffmpeg only (no browser)
//
// Node:     audio-dom-free, sfx-contract-ids (the published id list resolves), sfx-literals (every literal id the game
//           emits resolves), music-manifest (files, loop lengths, musicFor), major-interval-params
// ffmpeg:   music-loudness (ebur128 on the shipped files), music-silence (silencedetect), music-centroid
//           (aspectralstats), music-grid (head vs tail onset match of the loop, from the decoded shipped file)
// browser:  sfx-render (every recipe through the engine graph, dry: peak, NaN, length), sfx-distinct (feature
//           distances between ids vs between two plays of one id), music-loop (the wrap continues the music; hard-cut
//           and 50 ms-gap controls), music-m4a, music-crossfade, music-duck, music-combat, heart, telegraph-fallback,
//           freed-interval (WORLD_BIBLE §11: a freed enemy's death resolves to a major third)
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import { SFX_NAMES, resolveSfx, resolveSfxFull, sfxParams, pitchVar, AMBIENCE_IDS, ambienceParams, AMBIENCE_FOR_REALM } from '../../src/engine/audio/synth.js';
import { ENEMY_VOICES, BOSS_VOICES } from '../../src/engine/audio/sfx_families.js';
import { TRACKS, MUSIC_FOR, MUSIC_ALIAS, musicFor, resolveTrack } from '../../src/engine/audio/tracks.js';
import { makeLoopChannels } from '../../src/engine/audio/loop.js';
import { createRng } from '../../src/engine/core/rng.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const NODE_ONLY = process.argv.includes('--node');
const TMP = join(ROOT, 'out/r5-audio-render/check');
mkdirSync(TMP, { recursive: true });
let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
const check = (name, problems, ok) => (problems.length ? fail(name, problems.slice(0, 10).join('; ')) : pass(name, ok));

// ---- 1. DOM-free audio data modules ------------------------------------------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|requestAnimationFrame|AudioContext|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const files = ['synth.js', 'sfx_families.js', 'loop.js', 'tracks.js'].map((f) => `src/engine/audio/${f}`);
  const bad = [];
  for (const f of files) strip(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (FORBIDDEN.test(l)) bad.push(`${f}:${i + 1}`); });
  const control = FORBIDDEN.test(strip('const r = Math.random();'));
  if (bad.length) fail('audio-dom-free', bad.join(' '));
  else if (!control) fail('audio-dom-free', 'CONTROL PASSED: a planted Math.random was not flagged');
  else pass('audio-dom-free', `${files.length} audio data modules are DOM-, clock- and Math.random-free; planted Math.random caught`);
}

// ---- 2. the published id list (docs/contract-requests.md, "R5 · AUDIO DIRECTOR") resolves to real recipes --------
/** expand the contract's `<x>` / `a|b` notation into ids */
function contractIds(text) {
  const a = text.indexOf('## R5 · AUDIO DIRECTOR');
  if (a < 0) return null;
  const s0 = text.indexOf('- SFX ids', a), s1 = text.indexOf('- The `telegraph` event', a);
  if (s0 < 0 || s1 < 0) return null;
  const sec = text.slice(s0, s1).replace(/\s*\n\s*/g, ' ');            // backtick spans run across lines
  const vars = {};
  for (const m of sec.matchAll(/`<(\w)>` = `([^`]+)`/g)) vars[m[1]] = m[2].split(/[\s|]+/).filter(Boolean);
  const clean = sec.replace(/`<\w>` = `[^`]+`/g, '').replace(/\((the )?long ids[^)]*\)/g, '').replace(/\(every one[^)]*\)/g, '');
  const ids = new Set();
  for (const m of clean.matchAll(/`([^`]+)`/g)) for (const tok of m[1].split(/\s+/)) {
    if (!tok) continue;
    let outs = [tok];
    outs = outs.flatMap((t) => { const v = /<(\w)>/.exec(t); return v && vars[v[1]] ? vars[v[1]].map((x) => t.replace(v[0], x)) : [t]; });
    outs = outs.flatMap((t) => { const v = /<([a-z_|]+)>/.exec(t); return v ? v[1].split('|').map((x) => t.replace(v[0], x)) : [t]; });
    for (const o of outs) if (/^[a-z][a-z0-9_]*$/.test(o)) ids.add(o);
  }
  return [...ids];
}
{
  const text = readFileSync(join(ROOT, 'docs/contract-requests.md'), 'utf8');
  const ids = contractIds(text) ?? [];
  // words in backticks that are not sound ids (event names, the music / ambience lists are checked elsewhere)
  const NOT_SFX = new Set(['sfx', 'telegraph', 'kind']);
  const missing = ids.filter((id) => !NOT_SFX.has(id) && !resolveSfx(id));
  // control: the same parser on a contract with one invented id must report it
  const ctl = contractIds(text.replace('`jump double_jump land', '`jump zz_not_a_sound double_jump land')) ?? [];
  const ctlCaught = ctl.includes('zz_not_a_sound') && !resolveSfx('zz_not_a_sound');
  if (ids.length < 200) fail('sfx-contract-ids', `parsed only ${ids.length} ids from the contract entry (parser broken?)`);
  else if (missing.length) fail('sfx-contract-ids', `${missing.length} published ids do not resolve: ${missing.slice(0, 20).join(' ')}`);
  else if (!ctlCaught) fail('sfx-contract-ids', 'CONTROL PASSED: an invented id in the contract text was not caught');
  else pass('sfx-contract-ids', `${ids.length} ids published in contract-requests.md all resolve (${SFX_NAMES.length} recipes); planted unknown id caught`);
}

// ---- 3. every literal sound id the game emits resolves (exact or alias, never the fallback) ------------------------
function walk(dir, out = []) { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; }
const LITERALS = [
  /emit\(\s*'sfx',\s*'([a-z0-9_]+)'/g, /\.sfx\(\s*'([a-z0-9_]+)'/g, /\bsfx\(\s*'([a-z0-9_]+)'/g, /type:\s*'sfx',\s*id:\s*'([a-z0-9_]+)'/g,
  /emit\(\s*'telegraph',\s*[^,\n()]+,\s*'([a-z0-9_]+)'/g, /startWindup\(\s*[^,\n()]+,\s*'([a-z0-9_]+)'/g, /\bsfx:\s*'([a-z0-9_]+)'/g,
];
function literalIds(src) { const out = []; for (const re of LITERALS) for (const m of src.matchAll(re)) out.push(m[1]); return out; }
{
  const files = [...walk(join(ROOT, 'src/game')), ...walk(join(ROOT, 'src/engine')).filter((f) => !f.includes('/audio/'))];
  const seen = new Map(), bad = [];
  for (const f of files) for (const id of literalIds(readFileSync(f, 'utf8'))) {
    if (!seen.has(id)) seen.set(id, relative(ROOT, f));
    if (!resolveSfx(id)) bad.push(`${id} (${relative(ROOT, f)})`);
  }
  // sprinkles of every ambience bed
  for (const a of AMBIENCE_IDS) for (const s of ambienceParams(a).sprinkles) if (!resolveSfx(s.sfx)) bad.push(`${s.sfx} (ambience ${a})`);
  const ctl = literalIds("events.emit('sfx', 'zz_unregistered_boom', x, y);").filter((id) => !resolveSfx(id));
  if (bad.length) fail('sfx-literals', `${bad.length} literal ids would fall back: ${[...new Set(bad)].slice(0, 12).join(', ')} (add a recipe or an alias in src/engine/audio, or use a listed id)`);
  else if (ctl.length !== 1) fail('sfx-literals', 'CONTROL PASSED: a planted unregistered emit was not caught');
  else pass('sfx-literals', `${seen.size} distinct literal ids in ${files.length} game/engine files (sfx emits, clip events, telegraph kinds, windup subs, sprinkles) all resolve; planted unregistered id caught`);
}

// ---- 4. music manifest: files on disk, loop lengths, aliases, room -> bed ------------------------------------------
{
  const p = [];
  const ids = Object.keys(TRACKS);
  for (const want of ['title', 'hub', 'preta', 'naraka_hot', 'naraka_cold', 'deva', 'boss', 'final']) if (!TRACKS[want]) p.push(`no track '${want}'`);
  for (const [id, T] of Object.entries(TRACKS)) {
    for (const f of T.files) if (!existsSync(join(ROOT, 'assets/audio/music', f))) p.push(`${id}: missing ${f}`);
    if (!(T.loop >= 60 && T.loop <= 90)) p.push(`${id}: loop ${T.loop} s outside 60-90`);
    if (!(T.xfade >= 1 && T.xfade <= 5)) p.push(`${id}: xfade ${T.xfade}`);
  }
  for (const v of Object.values(MUSIC_FOR)) if (v && !TRACKS[v]) p.push(`MUSIC_FOR -> ${v} has no track`);
  for (const v of Object.values(MUSIC_ALIAS)) if (!TRACKS[v]) p.push(`alias -> ${v} has no track`);
  const rooms = [[{ realm: 'preta' }, 'preta'], [{ realm: 'naraka' }, 'naraka_hot'], [{ realm: 'naraka', half: 'cold' }, 'naraka_cold'], [{ realm: 'deva' }, 'deva'],
    [{ realm: 'preta', kind: 'boss' }, 'boss'], [{ realm: 'wheel', kind: 'final_boss' }, 'final'], [{ realm: 'hub' }, 'hub']];
  for (const [r, want] of rooms) if (musicFor(r) !== want) p.push(`musicFor(${JSON.stringify(r)}) = ${musicFor(r)}, want ${want}`);
  for (const k of Object.keys(AMBIENCE_FOR_REALM)) if (!AMBIENCE_IDS.includes(AMBIENCE_FOR_REALM[k])) p.push(`ambience for ${k}`);
  if (resolveTrack('wheel') !== 'final') p.push('alias wheel');
  // control: a manifest entry with a 30 s loop is caught by the same rule
  const ctl = !(30 >= 60 && 30 <= 90);
  if (!ctl) p.push('CONTROL PASSED');
  check('music-manifest', p, `${ids.length} beds (${ids.map((i) => `${i} ${Math.round(TRACKS[i].loop)} s`).join(', ')}), .ogg + .m4a each on disk; musicFor picks boss / final / cold-half beds; aliases resolve`);
}

// ---- 5. freed enemies resolve to a major third (params; the browser measures the rendered partials) -----------------
{
  const p = [];
  const ids = [...Object.keys(ENEMY_VOICES), ...Object.keys(BOSS_VOICES)].map((e) => `${e}_die`).concat(['enemy_die']);
  for (const id of ids) {
    const P = sfxParams(id, createRng(3));
    const tri = P.layers.filter((L) => L.kind === 'tone' && L.wave === 'triangle' && L.f0 === L.f1);
    const r = tri.length >= 2 ? tri[tri.length - 1].f0 / tri[tri.length - 2].f0 : 0;
    if (Math.abs(r - 1.25) > 0.01) p.push(`${id}: last two held tones ratio ${r.toFixed(3)}`);
  }
  check('major-interval-params', p, `${ids.length} death sounds end on a held root + major third (5:4)`);
}

// ---- 6. ffmpeg on the shipped music ------------------------------------------------------------------------------
function ff(args) { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { maxBuffer: 1 << 30 }); return { ok: r.status === 0, err: r.stderr.toString(), out: r.stdout }; }
const hasFfmpeg = ff(['-version']).ok;
function loud(file) {
  const r = ff(['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']); const s = r.err.slice(r.err.lastIndexOf('Summary'));
  return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)?.[1]), LRA: Number(/LRA:\s+(-?[\d.]+) LU/.exec(s)?.[1]), peak: Number(/Peak:\s+(-?[\d.inf]+) dBFS/.exec(s)?.[1]) };
}
function silences(file, db = -60, d = 2) { const r = ff(['-i', file, '-af', `silencedetect=noise=${db}dB:d=${d}`, '-f', 'null', '-']); return [...r.err.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1])); }
function centroidHz(file) {
  const r = ff(['-i', file, '-ac', '1', '-af', 'aspectralstats=measure=centroid,ametadata=print:file=-', '-f', 'null', '-']);
  const v = [...r.out.toString().matchAll(/centroid=([\d.]+)/g)].map((m) => Number(m[1])).filter(Number.isFinite);
  v.sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN;
}
function decodeMono(file, sr) { const r = ff(['-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-']); return new Float32Array(r.out.buffer, r.out.byteOffset, r.out.byteLength / 4).slice(); }
if (!hasFfmpeg) fail('music-ffmpeg', 'ffmpeg not on PATH');
else {
  const M = join(ROOT, 'assets/audio/music');
  // controls, made from the hub bed: -10 dB copy (loudness), 3 s of planted silence (silencedetect)
  const hub = join(M, TRACKS.hub.files[0]);
  const quiet = join(TMP, 'ctl-quiet.ogg'), holed = join(TMP, 'ctl-holed.ogg');
  ff(['-y', '-i', hub, '-af', 'volume=-10dB', '-c:a', 'libopus', '-b:a', '96k', quiet]);
  ff(['-y', '-i', hub, '-af', "volume=enable='between(t,20,23)':volume=0", '-c:a', 'libopus', '-b:a', '96k', holed]);
  {
    const p = [], rows = [];
    for (const [id, T] of Object.entries(TRACKS)) for (const f of T.files) {
      const L = loud(join(M, f));
      rows.push(`${f} ${L.I}/${L.peak}`);
      if (!(Math.abs(L.I - -20) <= 1)) p.push(`${f}: ${L.I} LUFS (want -20 +-1)`);
      if (!(L.peak < -1)) p.push(`${f}: peak ${L.peak} dBFS (want < -1)`);
    }
    const c = loud(quiet);
    if (Math.abs(c.I - -20) <= 1) p.push(`CONTROL PASSED: a -10 dB copy read ${c.I} LUFS`);
    check('music-loudness', p, `${rows.length} shipped files at -20 +-1 LUFS integrated, sample peak < -1 dBFS (${rows.slice(0, 4).join(', ')} ...); -10 dB control caught (${c.I} LUFS)`);
  }
  {
    const p = [];
    for (const [id, T] of Object.entries(TRACKS)) { const s = silences(join(M, T.files[0])); if (s.length) p.push(`${id}: silence at ${s.join(', ')} s`); }
    const c = silences(holed);
    if (!c.length) p.push('CONTROL PASSED: 3 s of planted silence not detected');
    check('music-silence', p, `no stretch of 2 s under -60 dBFS in any bed; planted 3 s hole caught at ${c[0]} s`);
  }
  {
    const p = [], rows = [];
    const cen = {};
    for (const [id, T] of Object.entries(TRACKS)) { cen[id] = Math.round(centroidHz(join(M, T.files[0]))); rows.push(`${id} ${cen[id]}`); if (!(cen[id] > 150 && cen[id] < 6000)) p.push(`${id}: median centroid ${cen[id]} Hz`); }
    // sanity of character: the bright bells of the deva bed sit above the low drones of the hub and the cold half
    if (!(cen.deva > cen.hub)) p.push(`deva ${cen.deva} Hz not brighter than hub ${cen.hub} Hz`);
    // control: a 100 Hz sine is outside the band
    const sine = join(TMP, 'ctl-sine.wav'); ff(['-y', '-f', 'lavfi', '-i', 'sine=frequency=100:duration=3', sine]);
    const cs = centroidHz(sine);
    if (cs > 150 && cs < 6000) p.push(`CONTROL PASSED: a 100 Hz sine read ${cs} Hz`);
    check('music-centroid', p, `median spectral centroid per bed (Hz): ${rows.join(', ')}; deva brighter than hub; 100 Hz sine control at ${Math.round(cs)} Hz caught`);
  }
  {
    // the beat grid survives the wrap: the loop's head and the tail that is crossfaded over it carry the same onsets
    const p = [], rows = [];
    const SR = 22050, HOP = 256;
    const onsets = (x) => { const n = Math.floor(x.length / HOP), e = new Float32Array(n); let prev = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < HOP; j++) s += x[i * HOP + j] ** 2; const v = Math.log(Math.sqrt(s / HOP) + 1e-4); e[i] = Math.max(0, v - prev); prev = v; } const sm = new Float32Array(n); for (let i = 1; i < n - 1; i++) sm[i] = (e[i - 1] + e[i] + e[i + 1]) / 3; return sm; };
    const corr = (a, ai, b, bi, n) => { let sa = 0, sb = 0; for (let i = 0; i < n; i++) { sa += a[ai + i]; sb += b[bi + i]; } const ma = sa / n, mb = sb / n; let u = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { const x = a[ai + i] - ma, y = b[bi + i] - mb; u += x * y; da += x * x; db += y * y; } return u / Math.sqrt(da * db + 1e-12); };
    let ctlFails = 0, nGrid = 0;
    // a grid holds when the head matches the tail better than 0.3 AND better (by 0.1) than any quarter-beat shift of it
    const holds = (c, others) => c >= 0.3 && others.every((o) => c >= o + 0.1);
    for (const [id, T] of Object.entries(TRACKS)) {
      if (!T.bpm) continue;
      nGrid++;
      const x = decodeMono(join(M, T.files[0]), SR), e = onsets(x);
      const Lf = Math.round((T.loop * SR) / HOP), W = Math.min(Math.round((8 * SR) / HOP), e.length - Lf - 2);
      const beat = ((60 / T.bpm) * SR) / HOP;
      const c = corr(e, 1, e, Lf + 1, W);
      const sh = [0.25, 0.5, 0.75].map((f) => corr(e, 1 + Math.round(beat * f), e, Lf + 1, W));
      rows.push(`${id} ${c.toFixed(2)} (shifts ${sh.map((v) => v.toFixed(2)).join('/')})`);
      if (!holds(c, sh)) p.push(`${id}: head/tail onset correlation ${c.toFixed(2)}, quarter-beat shifts ${sh.map((v) => v.toFixed(2)).join('/')}`);
      // control: the head half a beat off, judged by the same rule against the aligned one and the other shifts
      if (!holds(sh[1], [c, sh[0], sh[2]])) ctlFails++;
    }
    if (ctlFails !== nGrid) p.push(`CONTROL PASSED: a head half a beat off held the grid in ${nGrid - ctlFails} bed(s)`);
    check('music-grid', p, `beds with a pulse keep their beat grid across the wrap (8 s head vs tail onset correlation, >= 0.3 and 0.1 above every quarter-beat shift: ${rows.join(', ')}); a head half a beat off fails the same rule in all ${nGrid}`);
  }
  {
    // the loop buffer the player builds from the decoded shipped file continues the file's tail sample for sample
    const p = [];
    for (const [id, T] of Object.entries(TRACKS)) {
      const x = decodeMono(join(M, T.files[0]), 48000);
      const [lp] = makeLoopChannels([x], 48000, T.loop, T.xfade);
      const L = lp.length;
      if (lp[L - 1] !== x[L - 1] || Math.abs(lp[0] - x[L]) > 1e-7) p.push(`${id}: loop does not continue the tail`);
      if (x.length < L + Math.round(T.xfade * 48000) - 48) p.push(`${id}: file holds ${x.length} samples, loop + tail need ${L + Math.round(T.xfade * 48000)}`);
    }
    check('music-tail', p, `${Object.keys(TRACKS).length} decoded beds hold loop + tail; the loop buffer's first sample continues its last (loop.js)`);
  }
}

// ---- 7. browser: offline renders through the real engine ------------------------------------------------------------
if (!NODE_ONLY) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const server = await startServer({ quiet: true });
  try {
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      await page.goto(`${server.url}tools/fixtures/audio-test.html`);
      await page.waitFor('window.__audioTest && window.__audioTest.ready', 'the audio fixture', 60000);
      const T = (expr) => page.eval(`__audioTest.${expr}`);
      // 7a. every recipe, dry (no limiter, all buses at 1)
      const s1 = await T('sfx(__audioTest.names(), 1)'), s2 = await T('sfx(__audioTest.names(), 2)');
      const ctlSilent = await T("sfx(['jump'], 1, { gain: 0 })"), ctlHot = await T("sfx(['hit_finisher'], 1, { gain: 4 })");
      {
        const bad = [];
        const audible = (r) => r.peak > 0.004 && r.nan === 0 && r.peak < 1 && r.audible <= r.dur;
        for (const [n, r] of Object.entries(s1)) if (!audible(r)) bad.push(`${n} ${JSON.stringify({ peak: r.peak, nan: r.nan, audible: r.audible, dur: r.dur })}`);
        if (audible(ctlSilent.jump)) bad.push('CONTROL PASSED: a silent play counted as audible');
        if (audible(ctlHot.hit_finisher)) bad.push(`CONTROL PASSED: a play at 4x gain (peak ${ctlHot.hit_finisher.peak}) was under 0 dBFS`);
        const peaks = Object.values(s1).map((r) => r.peak);
        check('sfx-render', bad, `${Object.keys(s1).length} recipes rendered dry through the engine graph on an OfflineAudioContext: all audible, peak ${Math.min(...peaks)}..${Math.max(...peaks)} (< 0 dBFS with no limiter), no NaN, silent before their declared length; silent-play and 4x-gain controls caught`);
      }
      // 7b. distinct: two different ids must sound further apart than two plays of one id
      {
        const d = (a, b) => { let s = 0; for (let i = 0; i < 32; i++) s += ((a[i] - b[i]) / 60) ** 2; let e = 0; for (let i = 32; i < 52; i++) e += (a[i] - b[i]) ** 2; let c = 0; for (let i = 52; i < 60; i++) c += (a[i] - b[i]) ** 2; return Math.sqrt(s / 32) + Math.sqrt(e / 20) + 0.5 * Math.sqrt(c / 8); };
        const names = Object.keys(s1);
        const vari = Object.fromEntries(names.map((n) => [n, d(s1[n].f, s2[n].f)]));
        const vs = Object.values(vari).sort((a, b) => a - b), vMed = vs[vs.length >> 1];
        const p = [], close = [];
        for (const n of names) if (pitchVar(n) > 0 && vari[n] === 0) p.push(`${n}: two plays rendered identically (no seeded variation)`);
        // the floor: a pair is indistinguishable when it is closer than the median distance between two plays of one id
        const indist = (a, b) => d(s1[a].f, s1[b].f) < vMed;
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const dd = d(s1[names[i]].f, s1[names[j]].f); if (dd < vMed * 2) close.push([dd, names[i], names[j]]); if (indist(names[i], names[j])) p.push(`${names[i]} ~ ${names[j]} (${dd.toFixed(3)} < ${vMed.toFixed(3)})`); }
        close.sort((a, b) => a[0] - b[0]);
        // control: an alias renders its target's recipe: the same rule must call the pair indistinguishable
        const ctl = await T("sfx(['swing_light', 'slash_light'], 1)");
        if (!(d(ctl.swing_light.f, ctl.slash_light.f) < vMed)) p.push('CONTROL PASSED: an alias and its target were called distinct');
        check('sfx-distinct', p, `${names.length} ids: every pair of different ids is further apart than the median distance between two plays of one id (${vMed.toFixed(3)}); closest pairs ${close.slice(0, 4).map((c) => `${c[1]}~${c[2]} ${c[0].toFixed(3)}`).join(', ') || 'none within 2x'}; every varying id varies between plays; alias-pair control caught`);
      }
      // 7c. music: the wrap of every bed, both formats on one bed
      {
        const p = [], rows = [];
        for (const id of Object.keys(TRACKS)) {
          const r = await T(`music(${JSON.stringify(id)}, 'ogg')`);
          rows.push(`${id} ${r.cont}/${r.cutCont}`);
          if (!r.loaded || r.nan) p.push(`${id}: not loaded or NaN (${JSON.stringify(r.missing)})`);
          if (!(r.cont < 0.3 && r.cont < 0.4 * r.cutCont)) p.push(`${id}: the wrap does not continue the music (cont ${r.cont}, hard-cut control ${r.cutCont})`);
          if (!(r.seam <= r.srcSeam * 1.5 + 0.3)) p.push(`${id}: seam click ${r.seam} vs the music itself ${r.srcSeam}`);
          if (!(r.cutCont > 0.4)) p.push(`${id}: CONTROL PASSED: a hard cut continued the music (${r.cutCont})`);
          if (!(r.gapCont > 0.9 && r.gapDrop < 0.05)) p.push(`${id}: CONTROL PASSED: a 50 ms gap was not caught (${r.gapCont}, drop ${r.gapDrop})`);
          if (!(r.drop > 0.1)) p.push(`${id}: dropout at the wrap (${r.drop})`);
        }
        check('music-loop', p, `the engine's wrap continues each bed (render vs uncut file over 10 ms, cont/hard-cut: ${rows.join(', ')}); no click above the music's own; hard-cut and 50 ms-gap controls fail the same rules`);
        const m4 = await T("music('preta', 'm4a')");
        const can = await T('canPlay()');
        check('music-m4a', (!m4.loaded || !(m4.cont < 0.3)) ? [`m4a: loaded ${m4.loaded}, cont ${m4.cont}`] : [], `the AAC fallback decodes in headless Chromium (canPlayType ogg '${can.ogg}', m4a '${can.m4a}') and wraps the same (cont ${m4.cont}); Safari's path is not exercised here`);
      }
      {
        const x = await T("crossfade('hub', 'preta', 2)");
        const p = [];
        if (!(x.resid < 0.02)) p.push(`render vs the linear crossfade model: residual ${x.resid}`);
        if (!(x.cutResid > 0.3)) p.push(`CONTROL PASSED: a hard-cut model fit too (${x.cutResid})`);
        check('music-crossfade', p, `switching beds crossfades: the render equals A(1-g) + B g over the 2 s fade (residual ${x.resid}); a hard-cut model misses by ${x.cutResid}`);
      }
      {
        const k = await T("duck('hub')");
        check('music-duck', Math.abs(k.ratio - 0.35) <= 0.05 ? [] : [`duck(0.35) ratio ${k.ratio}`], `duck(0.35) takes the bed to ${k.ratio} of its level (rms ${k.before.toFixed(4)} -> ${k.under.toFixed(4)})`);
      }
      {
        const a = await T("combat('preta')"), h = await T("combat('hub')");
        const p = [];
        if (!(a[1].centroid > a[0].centroid * 1.5)) p.push(`preta (adaptive) centroid ${a[0].centroid} -> ${a[1].centroid}`);
        if (!(Math.abs(h[1].centroid - h[0].centroid) < h[0].centroid * 0.05)) p.push(`CONTROL: hub (not adaptive) changed ${h[0].centroid} -> ${h[1].centroid}`);
        check('music-combat', p, `an adaptive bed opens up in a fight (preta centroid ${a[0].centroid} -> ${a[1].centroid} Hz, rms ${a[0].rms} -> ${a[1].rms}); a fixed bed does not (hub ${h[0].centroid} -> ${h[1].centroid} Hz)`);
      }
      {
        const full = await T('heart(0.8)'), mid = await T('heart(0.4)'), low = await T('heart(0.1)');
        const p = [];
        if (full.peak !== 0) p.push(`CONTROL: heart 0.8 is not silent (${full.peak})`);
        if (!(mid.peak > 0.01 && low.peak > 0.01)) p.push(`heartbeat silent: ${mid.peak} / ${low.peak}`);
        if (!(low.f0 < mid.f0)) p.push(`pitch does not drop as the heart dims: f0 ${mid.f0} at 0.4, ${low.f0} at 0.1`);
        if (!(low.beats > mid.beats)) p.push(`beats ${mid.beats} at 0.4, ${low.beats} at 0.1`);
        check('heart', p, `heartbeat under half health: 0.4 -> ${mid.beats} beats in 3 s at ${mid.f0} Hz, 0.1 -> ${low.beats} beats at ${low.f0} Hz (lower as the heart-light dims, WORLD_BIBLE §11); silent at 0.8`);
      }
      {
        const u = await T("telegraph('zz_unregistered_tell_kind')"), b = await T("telegraph('bite')");
        const p = [];
        if (!(u.peak > 0.01) || u.last !== 'telegraph' || !u.unknown.zz_unregistered_tell_kind) p.push(`unknown kind: ${JSON.stringify(u)}`);
        if (!(b.peak > 0.01) || b.last !== 'preta_bite' || Object.keys(b.unknown).length) p.push(`R4 kind 'bite': ${JSON.stringify(b)}`);
        check('telegraph-fallback', p, `a telegraph of a kind nobody registered still sounds on its first frame (peak ${u.peak}, the generic telegraph) and is listed in info().unknown; the R4 kind 'bite' plays preta_bite`);
      }
      {
        const ids = [...Object.keys(ENEMY_VOICES), ...Object.keys(BOSS_VOICES)].map((e) => `${e}_die`).concat(['enemy_die']);
        const p = [], rows = [];
        for (const id of ids) {
          const big = id.split('_')[0] in BOSS_VOICES;
          const r = await T(`interval(${JSON.stringify(id)}, ${big ? 0.6 : 0.4})`);
          rows.push(`${id.replace('_die', '')} ${r.ratio}`);
          if (!(Math.abs(r.ratio - 1.25) < 0.03)) p.push(`${id}: strongest partials ${r.lo} / ${r.hi} Hz, ratio ${r.ratio}`);
        }
        const c = await T("interval('door_dull', 0.2)");
        if (Math.abs(c.ratio - 1.25) < 0.03) p.push(`CONTROL PASSED: door_dull (a minor third) measured ${c.ratio}`);
        check('freed-interval', p, `every freed enemy's death resolves to a major third in the render (two strongest partials: ${rows.join(', ')}); minor-third control ${c.ratio} caught`);
      }
      {
        const p = [];
        for (const id of AMBIENCE_IDS) { if (id === 'silence') continue; const r = await T(`ambienceBed(${JSON.stringify(id)}, 2)`); if (!(r.peak > 0.002 && r.peak < 1 && r.nan === 0)) p.push(`${id}: ${JSON.stringify(r)}`); }
        const s = await T("ambienceBed('silence', 1)");
        if (s.peak !== 0) p.push('CONTROL: the silence bed is not silent');
        check('ambience-beds', p, `${AMBIENCE_IDS.length - 1} ambience beds (with their combat layer open) render audible, under 0 dBFS, no NaN; the silence bed is silent`);
      }
      if (page.errors.length) fail('audio-page-errors', page.errors.slice(0, 4).join(' | '));
    });
  } finally { server.close(); }
}

console.log(failed ? `audio: ${failed} check(s) failed` : 'audio: all checks passed');
process.exit(failed ? 1 : 0);
