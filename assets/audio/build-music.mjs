// Builds the shipped music loops from the raw generations (R5, AUDIO). Node 20+, ffmpeg on PATH, no npm deps.
//   node assets/audio/build-music.mjs                 all tracks
//   node assets/audio/build-music.mjs hub preta       only these
// For each track:
//   1. decode the raw generation (out/r5-audio-render/music-raw/<raw>.mp3) to mono 22.05 kHz for analysis;
//   2. measure the tempo where the track has a pulse (onset-envelope autocorrelation near the prompted BPM);
//   3. pick the loop: a body of whole bars (or ~75 s in free time) and a start, so that the onset envelope and the
//      loudness of the head match those of the tail (the tail is what the player crossfades over the head);
//      then nudge the length by up to +-12 ms to the best waveform match over the crossfade;
//   4. cut [start, start + loop + xfade) from the 48 kHz stereo decode, two-pass LINEAR loudnorm to -20 LUFS / -2 dBTP;
//   5. encode Ogg Opus 96k and AAC 128k (.m4a), write assets/audio/music/<id>.{ogg,m4a}, rewrite the TRACKS block in
//      src/engine/audio/tracks.js and assets/audio/music/manifest.json (every measured number).
// The raw generations are references (out/, not shipped); prompts are in assets/audio/README.md.
//
// Owner: AUDIO (R5).

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = join(ROOT, 'out/r5-audio-render/music-raw');
const OUT = join(ROOT, 'assets/audio/music');
const TMP = join(ROOT, 'out/r5-audio-render/build');
mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });

const LUFS = -20, TP = -2;
/** id, raw file, prompted bpm (0 = free time), adaptive (muffled outside a fight) */
export const CONFIG = [
  { id: 'title', raw: 'title-a-0.mp3', bpm: 0, adaptive: false },
  { id: 'hub', raw: 'hub-b-0.mp3', bpm: 0, adaptive: false },
  { id: 'preta', raw: 'preta-b-0.mp3', bpm: 72, adaptive: true },
  { id: 'naraka_hot', raw: 'naraka-hot-a-0.mp3', bpm: 120, adaptive: true },
  { id: 'naraka_cold', raw: 'naraka-cold-a-0.mp3', bpm: 0, adaptive: true },   // prompted 60 BPM, but it came back near-silent with no steady pulse (pulse search: onset corr 0.17): cut in free time,
  { id: 'deva', raw: 'deva-a-0.mp3', bpm: 84, adaptive: true },
  { id: 'boss', raw: 'boss-a-0.mp3', bpm: 120, adaptive: false },
  { id: 'final', raw: 'final-a-0.mp3', bpm: 96, adaptive: false },
];

function ff(args, input) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}\n${r.stderr.toString().slice(-2000)}`);
  return r;
}
/** decode any file to interleaved float32 */
export function decode(file, sr, ch) {
  const r = ff(['-i', file, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', String(ch), '-ar', String(sr), '-']);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4).slice();
}

// ---- analysis -----------------------------------------------------------------------------------------------
const ASR = 22050, HOP = 256;
function envelopes(x) {
  const n = Math.floor(x.length / HOP), rms = new Float32Array(n), on = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < HOP; j++) { const v = x[i * HOP + j]; s += v * v; } rms[i] = Math.sqrt(s / HOP); }
  // onset: half-wave rectified rise of log energy, a bit of smoothing
  for (let i = 1; i < n; i++) on[i] = Math.max(0, Math.log(rms[i] + 1e-4) - Math.log(rms[i - 1] + 1e-4));
  // a 3-frame box blur: the match tolerates a frame of jitter
  const sm = new Float32Array(n);
  for (let i = 1; i < n - 1; i++) sm[i] = (on[i - 1] + on[i] + on[i + 1]) / 3;
  return { rms, on: sm, fps: ASR / HOP };
}
function autocorr(e, lag, a = 0, b = e.length) { let s = 0; for (let i = a; i + lag < b; i++) s += e[i] * e[i + lag]; return s / Math.max(1, b - a - lag); }
function tempo(e, fps, hint) {
  // search lags for hint x {0.5, 1, 2} within +-12 %, take the strongest, refine by parabola
  let best = { lag: 0, v: -1, mult: 1 };
  for (const mult of [1, 2, 0.5]) {
    const bpm0 = hint * mult;
    const l0 = Math.floor((60 / (bpm0 * 1.12)) * fps), l1 = Math.ceil((60 / (bpm0 / 1.12)) * fps);
    for (let l = l0; l <= l1; l++) { const v = autocorr(e, l) * (mult === 1 ? 1.15 : 1); if (v > best.v) best = { lag: l, v, mult }; }
  }
  const y0 = autocorr(e, best.lag - 1), y1 = autocorr(e, best.lag), y2 = autocorr(e, best.lag + 1);
  const d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1);
  const lag = best.lag + Math.max(-0.5, Math.min(0.5, d));
  let period = lag / fps;
  // report in the prompted range (a half / double hit is the same grid)
  while (60 / period > hint * 1.4) period *= 2;
  while (60 / period < hint / 1.4) period /= 2;
  // pulse strength: autocorr at the beat vs at half a beat
  const strength = autocorr(e, Math.round(period * fps)) / Math.max(1e-9, autocorr(e, Math.round(period * fps * 0.5)));
  return { bpm: 60 / period, period, strength };
}
function corr(a, ai, b, bi, n) {
  let sa = 0, sb = 0; for (let i = 0; i < n; i++) { sa += a[ai + i]; sb += b[bi + i]; }
  const ma = sa / n, mb = sb / n; let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { const x = a[ai + i] - ma, y = b[bi + i] - mb; num += x * y; da += x * x; db += y * y; }
  return num / Math.sqrt(da * db + 1e-12);
}
function meanLog(rms, i, n) { let s = 0; for (let k = 0; k < n; k++) s += Math.log(rms[i + k] + 1e-4); return s / n; }

function pickLoop(x, cfg) {
  const { rms, on, fps } = envelopes(x);
  const dur = x.length / ASR;
  let T = null, xfade = 4, lens = [];
  if (cfg.bpm) {
    T = tempo(on, fps, cfg.bpm);
    const bar = 4 * T.period;
    // whole bars near 75 s; the measured tempo is good to a fraction of a percent, so each bar count also tries
    // lengths +-0.6 % in one-frame steps and lets the onset match find the real grid
    const bars = Math.max(1, Math.round(75 / bar));
    for (let b = bars - 1; b <= bars + 1; b++) {
      if (b * bar < 60 || b * bar > 90) continue;
      const f0 = Math.round(b * bar * 0.994 * (ASR / HOP)), f1 = Math.round(b * bar * 1.006 * (ASR / HOP));
      for (let f = f0; f <= f1; f++) lens.push(f / (ASR / HOP));
    }
    xfade = Math.max(2, Math.min(4, bar));
  } else for (let L = 66; L <= 86; L += 0.5) lens.push(L);
  const W = Math.round(8 * fps), X = Math.round(xfade * fps);
  let best = { s: -1e9, A: 0, L: 0 };
  for (const L of lens) {
    const Lf = Math.round(L * fps);
    for (let A = Math.round(5 * fps); A + Lf + Math.max(W, X) + Math.round(2 * fps) < rms.length; A += Math.round((cfg.bpm ? 0.5 : 0.25) * fps)) {
      const c = corr(on, A, on, A + Lf, W);
      const lvl = Math.abs(meanLog(rms, A, X) - meanLog(rms, A + Lf, X));        // head vs tail loudness over the crossfade
      const s = c - 1.5 * lvl;
      if (s > best.s) best = { s, A, L: Lf / fps, c, lvl };
    }
  }
  // fine: waveform correlation over the crossfade, lag within +-12 ms (keeps the bar grid)
  const A0 = Math.round(best.A / fps * ASR), L0 = Math.round(best.L * ASR), Xs = Math.round(xfade * ASR);
  let fine = { c: -2, d: 0 };
  if (A0 + L0 + Math.round(8 * ASR) + 300 > x.length) throw new Error(`${cfg.id}: no room for an 8 s tail after the loop`);
  for (let d = -264; d <= 264; d += 2) { const c = corr(x, A0, x, A0 + L0 + d, Math.min(Xs, ASR)); if (c > fine.c) fine = { c, d }; }
  return { start: A0 / ASR, loop: (L0 + fine.d) / ASR, xfade, dur, tempo: T, onsetCorr: best.c, levelDiff: best.lvl, waveCorr: fine.c };
}

// ---- loudness -----------------------------------------------------------------------------------------------
function loudnormMeasure(file) {
  const r = ff(['-i', file, '-af', `loudnorm=I=${LUFS}:TP=${TP}:LRA=20:print_format=json`, '-f', 'null', '-']);
  const s = r.stderr.toString(); const j = s.slice(s.lastIndexOf('{'), s.lastIndexOf('}') + 1);
  return JSON.parse(j);
}
export function ebur128(file) {
  const r = ff(['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const s = r.stderr.toString();
  const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(s.slice(s.lastIndexOf('Summary')))?.[1]);
  const LRA = Number(/LRA:\s+(-?[\d.]+) LU/.exec(s.slice(s.lastIndexOf('Summary')))?.[1]);
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s.slice(s.lastIndexOf('Summary')))?.[1]);
  return { I, LRA, peak };
}

// ---- main ---------------------------------------------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const only = process.argv.slice(2);
  const manifestPath = join(OUT, 'manifest.json');
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  for (const cfg of CONFIG) {
    if (only.length && !only.includes(cfg.id)) continue;
    const raw = join(RAW, cfg.raw);
    if (!existsSync(raw)) { console.log(`SKIP ${cfg.id}: no raw file ${cfg.raw}`); continue; }
    const mono = decode(raw, ASR, 1);
    const P = pickLoop(mono, cfg);
    // cut from the 48 kHz stereo decode, on exact samples
    const SR = 48000, st = decode(raw, SR, 2);
    // the file keeps 8 s after the loop point (at least the crossfade): the player uses xfade of it, the checks measure the beat grid over all of it
    const a = Math.round(P.start * SR), n = Math.round((P.loop + Math.max(P.xfade, 8)) * SR);
    const seg = st.subarray(a * 2, (a + n) * 2);
    const segRaw = join(TMP, `${cfg.id}-seg.f32`);
    writeFileSync(segRaw, Buffer.from(seg.buffer, seg.byteOffset, seg.byteLength));
    const segWav = join(TMP, `${cfg.id}-seg.wav`);
    ff(['-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', segRaw, '-c:a', 'pcm_f32le', segWav]);
    const m = loudnormMeasure(segWav);
    const norm = join(TMP, `${cfg.id}-norm.wav`);
    const lin = `loudnorm=I=${LUFS}:TP=${TP}:LRA=20:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:print_format=json`;
    const r2 = ff(['-y', '-i', segWav, '-af', lin, '-ar', String(SR), '-c:a', 'pcm_f32le', norm]);
    const s2 = r2.stderr.toString(); const j2 = JSON.parse(s2.slice(s2.lastIndexOf('{'), s2.lastIndexOf('}') + 1));
    ff(['-y', '-i', norm, '-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on', '-application', 'audio', join(OUT, `${cfg.id}.ogg`)]);
    ff(['-y', '-i', norm, '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', join(OUT, `${cfg.id}.m4a`)]);
    const meas = ebur128(join(OUT, `${cfg.id}.ogg`));
    manifest[cfg.id] = {
      raw: cfg.raw, rawDur: Math.round(P.dur * 100) / 100, start: Math.round(P.start * 1000) / 1000, loop: Math.round(P.loop * 100000) / 100000,
      xfade: Math.round(P.xfade * 1000) / 1000, bpm: P.tempo ? Math.round(P.tempo.bpm * 100) / 100 : 0, pulse: P.tempo ? Math.round(P.tempo.strength * 100) / 100 : 0,
      onsetCorr: Math.round(P.onsetCorr * 1000) / 1000, levelDiff: Math.round(P.levelDiff * 1000) / 1000, waveCorr: Math.round(P.waveCorr * 1000) / 1000,
      loudnorm: { type: j2.normalization_type, inI: Number(m.input_i), inTP: Number(m.input_tp) }, shipped: meas, adaptive: cfg.adaptive,
    };
    console.log(`${cfg.id}: start ${P.start.toFixed(2)} s, loop ${P.loop.toFixed(3)} s, xfade ${P.xfade.toFixed(2)} s, bpm ${P.tempo ? P.tempo.bpm.toFixed(2) : 'free'}, onset corr ${P.onsetCorr.toFixed(3)}, level diff ${P.levelDiff.toFixed(3)}, wave corr ${P.waveCorr.toFixed(3)}; loudnorm ${j2.normalization_type}; shipped ${meas.I} LUFS, LRA ${meas.LRA}, peak ${meas.peak} dBFS`);
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  // rewrite the TRACKS block in tracks.js
  const tp = join(ROOT, 'src/engine/audio/tracks.js');
  const src = readFileSync(tp, 'utf8');
  const b0 = src.indexOf('// BEGIN TRACKS'), b1 = src.indexOf('// END TRACKS');
  const lines = Object.entries(manifest).sort(([a], [b]) => CONFIG.findIndex((c) => c.id === a) - CONFIG.findIndex((c) => c.id === b)).map(([id, v]) =>
    `  ${id}: { files: ['${id}.ogg', '${id}.m4a'], loop: ${v.loop}, xfade: ${v.xfade}, lufs: ${v.shipped.I}, bpm: ${v.bpm}, adaptive: ${v.adaptive} },`);
  const block = `// BEGIN TRACKS (generated by assets/audio/build-music.mjs; do not edit by hand)\n/** @type {Record<string, Track>} */\nexport const TRACKS = {\n${lines.join('\n')}\n};\n`;
  writeFileSync(tp, src.slice(0, b0) + block + src.slice(b1));
  console.log(`wrote ${Object.keys(manifest).length} tracks to tracks.js and manifest.json`);
}
