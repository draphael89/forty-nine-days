// WebAudio engine (ARCHITECTURE §8). Builds the bus graph, plays synthesised SFX from the recipes
// in synth.js (+ sfx_families.js), runs one ambience bed per place with a combat layer, a heartbeat layer,
// and plays the looping music beds listed in tracks.js.
//
//   master <- limiter <- [ sfx | ui | duck <- pauseLP <- ( combatLP <- music | ambience ) ]
//
// - The AudioContext is created ONLY inside unlock(), which runs from a real gesture (pointerdown,
//   keydown, touchend). Creating it earlier logs an autoplay warning, which fails capture --strict.
//   With mute=1 nothing is ever created and every call is a cheap no-op, so captures never depend
//   on audio. Scripted input (__game.input) never unlocks audio.
// - Per-play variation comes from the engine's own keyed stream (createRng(hash of seed,
//   'audio')), never Math.random, and never from the game's streams, so audio cannot change the sim.
// - Audio runs outside the sim and never feeds back into it.
// - Any sfx id plays: exact recipes and aliases as themselves, other ids through the keyword fallback
//   (synth.js resolveSfxFull); every id that needed the fallback is listed in info().unknown.
// - Music (R5): a track is fetched, decoded once and turned into a seamless loop buffer (loop.js: the file's tail is
//   crossfaded over its head), then played by an AudioBufferSourceNode with loop = true: sample-exact wraps, and the
//   same path renders on an OfflineAudioContext, so the checks can measure a wrap, a crossfade and a duck. Track
//   changes crossfade (never hard-cut). Decoded beds are kept for the current, the previous and one preloaded track.
//   Files resolve against this module's URL (../../../assets/audio/music/), so any page that imports the engine finds them.
// - setCombat(v): realm beds marked adaptive are low-passed outside a fight and open up in one, and the ambience's
//   combat layer fades in; attach() drives it from telegraphs and hits and lets it fall back after 5 s of quiet.
// - setHeart(hp01): under half health a heartbeat plays, faster, louder and LOWER as the heart-light dims (WORLD_BIBLE §11).
//
// Bus layout, limiter numbers, duck shape, voice pool sizes, token bucket and the spatial curve
// follow the Emberwick engine digest §7 (techniques only).
//
// Owner: SHELL (R3-R4), AUDIO (R5). Browser module (not DOM-free); importing it in Node is safe (nothing runs at import).

import { createRng, hash2, hashString } from '../core/rng.js';
import { sfxParams, resolveSfxFull, ambienceParams, AMBIENCE_FOR_REALM, AMBIENCE_IDS } from './synth.js';
import { TRACKS, resolveTrack } from './tracks.js';
import { makeLoopChannels } from './loop.js';

const SFX_VOICES = 24, UI_VOICES = 6, PER_ID_MAX = 3;
const BUCKET_RATE = 12, BUCKET_BURST = 3;
const BUSES = ['master', 'music', 'sfx', 'ui', 'ambience'];
const MUSIC_CACHE = 3;
/** combat: low-pass on adaptive beds outside a fight (Hz) -> fully open in one; music gain outside -> inside */
const COMBAT_LP = 2400, COMBAT_GAIN0 = 0.82, COMBAT_HOLD = 5, COMBAT_FALL = 3;
const DEFAULT_MUSIC_BASE = (() => { try { return new URL('../../../assets/audio/music/', import.meta.url).href; } catch { return 'assets/audio/music/'; } })();

/**
 * @param {{ mute?: boolean, seed?: number, volumes?: Partial<Record<'master'|'music'|'sfx'|'ui'|'ambience', number>>, musicBase?: string,
 *           tracks?: Record<string, import('./tracks.js').Track>, context?: () => BaseAudioContext, noLimiter?: boolean, format?: 'ogg'|'m4a' }} [opts]
 *   context: build the graph on this context instead of a live AudioContext (OfflineAudioContext renders in checks)
 *   noLimiter: skip the master limiter (checks measure the dry peak); format: force a file format (checks)
 */
export function createAudio(opts = {}) {
  const muted = !!opts.mute;
  const rng = createRng(hash2((opts.seed ?? 1) >>> 0, hashString('audio')));
  const noiseRng = createRng(hashString('audio:noise'));
  const vol = { master: 0.8, music: 0.7, sfx: 0.9, ui: 0.8, ambience: 0.7, ...(opts.volumes ?? {}) };
  const musicBase = opts.musicBase ?? DEFAULT_MUSIC_BASE;
  const tracks = opts.tracks ?? TRACKS;
  /** @type {BaseAudioContext | null} */ let ctx = null;
  /** @type {Record<string, GainNode>} */ const bus = {};
  /** @type {GainNode | null} */ let duckGain = null;
  /** @type {BiquadFilterNode | null} */ let bedFilter = null;
  /** @type {BiquadFilterNode | null} */ let combatFilter = null;
  /** @type {GainNode | null} */ let combatTrim = null;
  /** @type {Record<string, AudioBuffer>} */ const noise = {};
  /** @type {{ id: string, ui: boolean, end: number, out: GainNode, srcs: AudioScheduledSourceNode[] }[]} */
  const voices = [];
  /** @type {Map<string, { tokens: number, t: number }>} */ const buckets = new Map();
  let listenerX = 320, listenerY = 180;
  let wantAmbience = /** @type {string | null} */ (null), curAmbience = /** @type {any} */ (null);
  let wantMusic = /** @type {string | null} */ (null);
  let curTrack = /** @type {string | null} */ (null);
  /** @type {{ id: string, src: AudioBufferSourceNode, gain: GainNode, t0: number, len: number } | null} */ let deck = null;
  /** @type {Map<string, Promise<AudioBuffer | null>>} */ const musicCache = new Map();
  /** @type {string[]} */ const musicOrder = [];
  const loadedTracks = new Set(), missing = new Set();
  /** @type {Promise<any>} */ let musicReady = Promise.resolve(null);
  let tickTimer = 0;
  let paused = false;
  /** request counters (also when muted or locked): lets the harness see what the game asked for */
  const requests = Object.create(null);
  /** ids that needed the keyword / generic fallback: name -> how */
  const unknown = new Map();
  let lastSfx = '';
  let unlockBound = false;
  // heart and combat state
  let heart = 1, nextBeat = 0, beats = 0;
  let combat = 0, combatTarget = 0, lastFight = -1e9, adaptive = false;

  function buildGraph() {
    const c = /** @type {BaseAudioContext} */ (ctx);
    bus.master = c.createGain(); bus.master.gain.value = vol.master;
    if (opts.noLimiter) bus.master.connect(c.destination);
    else {
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
      bus.master.connect(limiter); limiter.connect(c.destination);
    }
    bus.sfx = c.createGain(); bus.sfx.gain.value = vol.sfx; bus.sfx.connect(bus.master);
    bus.ui = c.createGain(); bus.ui.gain.value = vol.ui; bus.ui.connect(bus.master);
    duckGain = c.createGain(); duckGain.gain.value = 1; duckGain.connect(bus.master);
    bedFilter = c.createBiquadFilter(); bedFilter.type = 'lowpass'; bedFilter.frequency.value = 20000; bedFilter.Q.value = 0.7; bedFilter.connect(duckGain);
    combatTrim = c.createGain(); combatTrim.gain.value = 1; combatTrim.connect(bedFilter);
    combatFilter = c.createBiquadFilter(); combatFilter.type = 'lowpass'; combatFilter.frequency.value = 20000; combatFilter.Q.value = 0.5; combatFilter.connect(combatTrim);
    bus.music = c.createGain(); bus.music.gain.value = vol.music; bus.music.connect(combatFilter);
    bus.ambience = c.createGain(); bus.ambience.gain.value = vol.ambience; bus.ambience.connect(bedFilter);
    // seeded noise buffers (2 s each)
    const N = Math.floor(c.sampleRate * 2);
    for (const color of ['white', 'pink', 'brown']) {
      const buf = c.createBuffer(1, N, c.sampleRate), d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < N; i++) {
        const w = noiseRng.float() * 2 - 1;
        if (color === 'white') d[i] = w;
        else if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      }
      noise[color] = buf;
    }
  }

  /** Resume or create the context. Call only from a user gesture. */
  function unlock() {
    if (muted) return;
    if (ctx) { const live = /** @type {AudioContext} */ (ctx); if (live.state === 'suspended' && typeof document !== 'undefined' && !document.hidden && live.resume) live.resume().catch(() => {}); return; }
    if (opts.context) { ctx = opts.context(); buildGraph(); flushWanted(); return; }     // injected (OfflineAudioContext in tests)
    const AC = /** @type {any} */ (window).AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    buildGraph();
    flushWanted();
    tickTimer = /** @type {any} */ (setInterval(tick, 100));
    document.addEventListener('visibilitychange', () => {
      const live = /** @type {AudioContext} */ (ctx);
      if (!live) return;
      if (document.hidden) live.suspend().catch(() => {}); else live.resume().catch(() => {});
    });
  }
  function flushWanted() {
    if (wantAmbience) { const a = wantAmbience; wantAmbience = null; setAmbience(a, 2.5); }
    if (wantMusic) { const m = wantMusic; wantMusic = null; setMusic(m, 1.5, 0); }
  }

  /** Listen for the first gesture on `target` (window). Safe to call once. */
  function attachUnlock(target = window) {
    if (muted || unlockBound) return;
    unlockBound = true;
    const h = () => unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) target.addEventListener(ev, h, { passive: true });
  }

  // ---- voices ---------------------------------------------------------------------------------
  function freeVoices(t) {
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= t) voices.splice(i, 1);
  }
  function stopVoice(v, t) {
    try { v.out.gain.cancelScheduledValues(t); v.out.gain.setValueAtTime(v.out.gain.value, t); v.out.gain.linearRampToValueAtTime(0, t + 0.012); } catch { /* already gone */ }
    for (const s of v.srcs) { try { s.stop(t + 0.02); } catch { /* not started */ } }
    v.end = t;
  }
  function allocVoice(id, ui, t) {
    freeVoices(t);
    const cap = ui ? UI_VOICES : SFX_VOICES;
    // counting loops, no filtered arrays (ARCHITECTURE §2.3: nothing allocated per sound here, R3 FIXER)
    let n = 0, first = -1;
    for (let i = 0; i < voices.length; i++) if (voices[i].id === id) { if (first < 0) first = i; n++; }
    if (n >= PER_ID_MAX) { stopVoice(voices[first], t); voices.splice(first, 1); }
    n = 0; first = -1;
    for (let i = 0; i < voices.length; i++) if (voices[i].ui === ui) { if (first < 0) first = i; n++; }
    if (n >= cap) { stopVoice(voices[first], t); voices.splice(first, 1); }
  }
  function takeToken(id, t) {
    let b = buckets.get(id);
    if (!b) { b = { tokens: BUCKET_BURST, t }; buckets.set(id, b); }
    b.tokens = Math.min(BUCKET_BURST, b.tokens + (t - b.t) * BUCKET_RATE); b.t = t;
    if (b.tokens < 1) return false;
    b.tokens -= 1; return true;
  }

  /** Build one voice of params P at time t into `dest`. */
  function playParams(P, t, gain, pan, dest, pitch) {
    const c = /** @type {BaseAudioContext} */ (ctx), out = c.createGain(), pn = c.createStereoPanner();
    out.gain.value = gain; pn.pan.value = pan;
    out.connect(pn); pn.connect(dest);
    /** @type {AudioScheduledSourceNode[]} */ const srcs = [];
    for (const L of P.layers) {
      const t0 = t + L.t0, tPeak = t0 + L.a, tEnd = tPeak + L.d;
      const env = c.createGain();
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(L.g, tPeak);
      env.gain.setTargetAtTime(0, tPeak, L.d / 4);
      if (L.kind === 'noise') {
        const s = c.createBufferSource(); s.buffer = noise[L.color]; s.loop = true;
        s.playbackRate.value = pitch;
        const f = c.createBiquadFilter(); f.type = L.filter.type; f.Q.value = L.filter.q ?? 0.7;
        f.frequency.setValueAtTime(Math.min(16000, L.filter.f0 * pitch), t0);
        if (L.filter.f1) f.frequency.exponentialRampToValueAtTime(Math.min(16000, L.filter.f1 * pitch), tEnd);
        s.connect(f); f.connect(env);
        s.start(t0, (noiseRng.float() * 1.5)); s.stop(tEnd + 0.05); srcs.push(s);
      } else {
        const osc = c.createOscillator();
        osc.type = L.kind === 'fm' ? 'sine' : L.wave;
        osc.frequency.setValueAtTime(L.f0 * pitch, t0);
        const glide = L.kind === 'fm' ? L.d : L.glide;
        if (L.f1 !== L.f0 && glide > 0) osc.frequency.exponentialRampToValueAtTime(L.f1 * pitch, t0 + glide);
        if (L.kind === 'tone' && L.detune) osc.detune.value = L.detune;
        if (L.kind === 'tone' && L.vib) {   // R5: vibrato / growl (rate Hz, depth = share of f0)
          const lfo = c.createOscillator(), lg = c.createGain();
          lfo.frequency.value = L.vib.rate; lg.gain.value = L.f0 * pitch * L.vib.depth;
          lfo.connect(lg); lg.connect(osc.frequency);
          lfo.start(t0); lfo.stop(tEnd + 0.05); srcs.push(lfo);
        }
        if (L.kind === 'fm') {
          const mod = c.createOscillator(), mg = c.createGain();
          mod.frequency.setValueAtTime(L.f0 * pitch * L.ratio, t0);
          mg.gain.setValueAtTime(L.index0, t0); mg.gain.exponentialRampToValueAtTime(Math.max(1, L.index1), tEnd);
          mod.connect(mg); mg.connect(osc.frequency);
          mod.start(t0); mod.stop(tEnd + 0.05); srcs.push(mod);
        }
        let last = /** @type {AudioNode} */ (osc);
        if (L.kind === 'tone' && L.filter) {
          const f = c.createBiquadFilter(); f.type = L.filter.type; f.Q.value = L.filter.q ?? 0.7;
          f.frequency.setValueAtTime(L.filter.f0, t0);
          if (L.filter.f1) f.frequency.exponentialRampToValueAtTime(L.filter.f1, tEnd);
          osc.connect(f); last = f;
        }
        last.connect(env);
        osc.start(t0); osc.stop(tEnd + 0.05); srcs.push(osc);
      }
      env.connect(out);
    }
    return { out, srcs };
  }

  /**
   * Play a synthesised sound. Any id plays (unknown ids through the fallback, listed in info().unknown).
   * @param {string} name @param {{ x?: number, y?: number, pitch?: number, gain?: number, listenerX?: number, bus?: 'sfx'|'ui'|'ambience', at?: number }} [o]
   *   at: start time on the context clock (scheduled sounds: the heartbeat); default now
   */
  function sfx(name, o = EMPTY) {
    const r = resolveSfxFull(name);
    const id = r.id;
    if (r.how === 'keyword' || r.how === 'generic') { if (!unknown.has(name)) unknown.set(String(name), r.how); }
    requests[id] = (requests[id] ?? 0) + 1; lastSfx = id;
    if (!ctx || muted || paused && !id.startsWith('ui_') && !id.startsWith('voice_')) return false;
    const t = o.at ?? ctx.currentTime + 0.004;
    if (o.at === undefined && !takeToken(id, t)) return false;
    const P = sfxParams(id, rng);
    const ui = P.bus === 'ui';
    allocVoice(id, ui, t);
    let gain = P.gain * (o.gain ?? 1), pan = 0;
    if (o.x !== undefined && o.x !== null) {
      const lx = o.listenerX ?? listenerX, dx = o.x - lx, dy = (o.y ?? listenerY) - listenerY;
      pan = Math.max(-1, Math.min(1, dx / 340));
      const d = Math.sqrt(dx * dx + dy * dy);
      gain *= d <= 150 ? 1 : d >= 780 ? 0 : (1 - (d - 150) / 630) ** 2;
      if (gain <= 0.001) return false;
    }
    const v = playParams(P, t, gain, pan, bus[o.bus ?? (ui ? 'ui' : 'sfx')], (o.pitch ?? 1) * r.pitch);
    voices.push({ id, ui, end: t + P.dur, out: v.out, srcs: v.srcs });
    return true;
  }

  // ---- ducking & pause filter -------------------------------------------------------------------
  /** Duck music + ambience: down to `amount` over `attack`, hold, release. */
  function duck(amount = 0.35, hold = 1, attack = 0.08, release = 0.9) {
    if (!ctx || !duckGain) return;
    const g = duckGain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(amount, t + attack);
    g.setValueAtTime(amount, t + attack + hold);
    g.linearRampToValueAtTime(1, t + attack + hold + release);
  }
  /** Muffle music and ambience while the game is paused. */
  function setPaused(on) {
    paused = !!on;
    if (!ctx || !bedFilter) return;
    const f = bedFilter.frequency, t = ctx.currentTime;
    f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.exponentialRampToValueAtTime(on ? 900 : 20000, t + 0.25);
  }

  // ---- ambience ---------------------------------------------------------------------------------
  function setAmbience(id, fade = 2.5) {
    if (muted) return;
    if (id && !AMBIENCE_IDS.includes(id)) { if (!unknown.has(`ambience:${id}`)) unknown.set(`ambience:${id}`, 'ambience'); id = 'silence'; }
    if (!ctx) { wantAmbience = id; return; }
    if (curAmbience && curAmbience.id === id) return;
    const c = ctx, t = c.currentTime;
    if (curAmbience) {
      const old = curAmbience;
      old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + fade);
      for (const s of old.srcs) { try { s.stop(t + fade + 0.1); } catch { /* */ } }
    }
    curAmbience = null;
    if (!id) return;
    const A = ambienceParams(id);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(A.gain, t + fade); g.connect(bus.ambience);
    const srcs = [];
    const addLfo = (param, base, lfo) => {
      if (!lfo) return;
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.value = lfo.rate; og.gain.value = base * lfo.depth;
      o.connect(og); og.connect(param); o.start(t); srcs.push(o);
    };
    const build = (layer, dest) => {
      for (const D of layer.drones) {
        const o = c.createOscillator(), dg = c.createGain();
        o.type = D.wave; o.frequency.value = D.freq; if (D.detune) o.detune.value = D.detune;
        dg.gain.value = D.g;
        let last = /** @type {AudioNode} */ (o);
        if (D.filter) { const f = c.createBiquadFilter(); f.type = D.filter.type; f.frequency.value = D.filter.f0; f.Q.value = D.filter.q ?? 0.7; o.connect(f); last = f; }
        last.connect(dg); dg.connect(dest);
        addLfo(dg.gain, D.g, D.lfo);
        o.start(t); srcs.push(o);
      }
      for (const B of layer.beds) {
        const s = c.createBufferSource(); s.buffer = noise[B.color]; s.loop = true;
        const f = c.createBiquadFilter(); f.type = B.filter.type; f.frequency.value = B.filter.f0; f.Q.value = B.filter.q ?? 0.7;
        const bg = c.createGain(); bg.gain.value = B.g;
        s.connect(f); f.connect(bg); bg.connect(dest);
        addLfo(bg.gain, B.g, B.lfo);
        s.start(t, noiseRng.float()); srcs.push(s);
      }
    };
    build(A, g);
    /** @type {GainNode | null} */ let cg = null;
    const C = /** @type {any} */ (A).combat;
    if (C) { cg = c.createGain(); cg.gain.value = C.gain * combat; cg.connect(g); build(C, cg); }
    curAmbience = { id, gain: g, srcs, sprinkles: A.sprinkles, combatGain: cg, combatMax: C ? C.gain : 0 };
  }
  /** Random one-shots of the current bed (drips, crackle), timed by the audio stream. */
  function sprinkle(dt) {
    if (!ctx || !curAmbience || paused) return;
    for (const s of curAmbience.sprinkles) if (rng.float() < s.perSec * dt) sfx(s.sfx, sprinkleOpt(s.gain));
  }

  // ---- heart and combat layers ------------------------------------------------------------------
  /** beats per minute, pitch and gain of the heartbeat at a heart-light level (0..1); null above half */
  function heartShape(h) {
    if (!(h > 0 && h < 0.5)) return null;
    const k = (0.5 - h) / 0.5;           // 0 at half health -> 1 at empty
    heartOut.bpm = 66 + 54 * k; heartOut.pitch = 1 - 0.38 * k; heartOut.gain = 0.35 + 0.65 * k;
    return heartOut;
  }
  const heartOut = { bpm: 0, pitch: 1, gain: 0 };
  /** schedule heartbeats and step the combat level up to `horizon` s ahead (the 100 ms timer; checks call it directly) */
  function pump(horizon = 0.3) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const H = heartShape(heart);
    if (!H || paused) nextBeat = 0;
    else {
      if (nextBeat < now) nextBeat = now + 0.02;
      while (nextBeat < now + horizon) {
        heartOpt.at = nextBeat; heartOpt.pitch = H.pitch; heartOpt.gain = H.gain;
        sfx('heartbeat', heartOpt); beats++;
        nextBeat += 60 / H.bpm;
      }
    }
    if (combatTarget > 0 && now - lastFight > COMBAT_HOLD) setCombat(0, COMBAT_FALL);
  }
  function tick() { if (!ctx || /** @type {any} */ (ctx).state !== 'running') return; sprinkle(0.1); pump(0.3); }

  /** @param {number} v01 @param {number} [ramp] s */
  function setCombat(v01, ramp = 0.6) {
    const v = Math.max(0, Math.min(1, Number(v01) || 0));
    combatTarget = v;
    if (v > 0 && ctx) lastFight = ctx.currentTime;
    if (!ctx || !combatFilter || !combatTrim) { combat = v; return; }
    const t = ctx.currentTime;
    combat = v;
    const f = adaptive ? COMBAT_LP * Math.pow(20000 / COMBAT_LP, v) : 20000;
    const g = adaptive ? COMBAT_GAIN0 + (1 - COMBAT_GAIN0) * v : 1;
    combatFilter.frequency.cancelScheduledValues(t); combatFilter.frequency.setValueAtTime(combatFilter.frequency.value, t); combatFilter.frequency.exponentialRampToValueAtTime(f, t + ramp);
    combatTrim.gain.cancelScheduledValues(t); combatTrim.gain.setValueAtTime(combatTrim.gain.value, t); combatTrim.gain.linearRampToValueAtTime(g, t + ramp);
    if (curAmbience && curAmbience.combatGain) {
      const cg = curAmbience.combatGain.gain;
      cg.cancelScheduledValues(t); cg.setValueAtTime(cg.value, t); cg.linearRampToValueAtTime(curAmbience.combatMax * v, t + ramp);
    }
  }
  function fight() { if (!ctx) return; lastFight = ctx.currentTime; if (combatTarget < 1) setCombat(1, 0.6); }

  // ---- music: decoded loop beds ------------------------------------------------------------------
  function pickFile(T) {
    if (opts.format) return T.files.find((f) => f.endsWith(`.${opts.format}`)) ?? null;
    const probe = typeof Audio !== 'undefined' ? new Audio() : null;
    for (const f of T.files) {
      const type = f.endsWith('.ogg') ? 'audio/ogg; codecs="opus"' : f.endsWith('.m4a') ? 'audio/mp4; codecs="mp4a.40.2"' : f.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';
      if (!probe || probe.canPlayType(type)) return f;
    }
    return null;
  }
  /** fetch + decode + loop-build one track (cached: current, previous, one preload) */
  function loadTrack(id) {
    const hit = musicCache.get(id);
    if (hit) return hit;
    const T = tracks[id];
    const file = T && pickFile(T);
    const c = /** @type {BaseAudioContext} */ (ctx);
    const p = !file ? Promise.resolve(null) : fetch(musicBase + file)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
      .then((ab) => c.decodeAudioData(ab))
      .then((buf) => {
        const chans = [];
        for (let i = 0; i < buf.numberOfChannels; i++) chans.push(buf.getChannelData(i));
        const loops = makeLoopChannels(chans, buf.sampleRate, T.loop, T.xfade);
        const out = c.createBuffer(loops.length, loops[0].length, buf.sampleRate);
        for (let i = 0; i < loops.length; i++) out.copyToChannel(loops[i], i);
        loadedTracks.add(id);
        return out;
      })
      .catch(() => { missing.add(id); return null; });
    musicCache.set(id, p);
    musicOrder.push(id);
    while (musicOrder.length > MUSIC_CACHE) { const old = musicOrder.shift(); if (old !== curTrack && old !== undefined) musicCache.delete(old); }
    return p;
  }
  /** @param {string|null} trackId @param {number} fade @param {number} at seconds into the loop to start */
  function setMusic(trackId, fade = 1.5, at = 0) {
    if (muted) return;
    const id = resolveTrack(trackId);
    if (!ctx) { wantMusic = id; return; }
    if (id === curTrack) return;
    const c = ctx, t = c.currentTime;
    if (deck) {
      const old = deck;
      old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + fade);
      try { old.src.stop(t + fade + 0.05); } catch { /* */ }
      deck = null;
    }
    curTrack = id;
    adaptive = !!(id && tracks[id] && tracks[id].adaptive);
    setCombat(combatTarget, 0.05);
    if (!id) { musicReady = Promise.resolve(null); return; }
    if (!tracks[id]) { missing.add(id); musicReady = Promise.resolve(null); return; }
    musicReady = loadTrack(id).then((buf) => {
      if (!buf || curTrack !== id || !ctx) return null;
      const tt = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0; src.loopEnd = buf.duration;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(1, tt + Math.max(0.01, fade));
      src.connect(g); g.connect(bus.music);
      const off = ((at % buf.duration) + buf.duration) % buf.duration;
      src.start(tt, off);
      deck = { id, src, gain: g, t0: tt - off, len: buf.duration };
      return buf;
    });
  }

  const audio = {
    muted,
    unlock, attachUnlock,
    sfx,
    /** @param {string|null} trackId @param {{ fade?: number, at?: number }} [o] at: seconds into the loop (checks) */
    music(trackId, o = EMPTY) { setMusic(trackId ?? null, o.fade ?? 1.5, o.at ?? 0); },
    /** Load a track ahead of need (the next room's bed). */
    preload(trackId) { const id = resolveTrack(trackId); if (ctx && id && tracks[id]) loadTrack(id); },
    /** resolves when the current track is decoded and playing (or known missing) */
    whenMusicReady: () => musicReady,
    /** @param {string|null} id ambience id, or a realm name (mapped through AMBIENCE_FOR_REALM) @param {{ fade?: number }} [o] */
    ambience(id, o = EMPTY) { const a = id && (AMBIENCE_FOR_REALM[id] ?? id); if (muted) { wantAmbience = a; return; } setAmbience(a, o.fade ?? 2.5); },
    duck, setPaused,
    /** Heart-light level 0..1 (hp / max). Under 0.5 a heartbeat plays; it slows, quiets and rises again as the heart fills. */
    setHeart(hp01) { const h = Number(hp01); heart = Number.isFinite(h) ? Math.max(0, Math.min(1, h)) : 1; },
    /** Fight level 0..1: opens adaptive beds and the ambience's combat layer. attach() drives it; callers may too. */
    setCombat(v01) { setCombat(v01, 0.6); if (ctx && v01 > 0) lastFight = ctx.currentTime; },
    pump,
    /** @param {'master'|'music'|'sfx'|'ui'|'ambience'} b @param {number} v01 */
    setVolume(b, v01) {
      if (!BUSES.includes(b)) throw new Error(`unknown bus '${b}'`);
      vol[b] = Math.max(0, Math.min(1, Number(v01) || 0));
      if (ctx && bus[b]) bus[b].gain.setTargetAtTime(vol[b], ctx.currentTime, 0.03);
    },
    getVolume: (b) => vol[b],
    /** World position of the listener (the camera centre), for pan and attenuation. */
    setListener(x, y) { listenerX = x; listenerY = y; },
    stopAll() { if (!ctx) return; const t = ctx.currentTime; for (const v of voices) stopVoice(v, t); voices.length = 0; },
    /**
     * Wire game events to sounds (ARCHITECTURE §3.5 event table + the R5 contract entry). Returns an unsubscribe.
     * @param {ReturnType<typeof import('../core/events.js').createEvents>} events
     * @param {{ stepSound?: (mat: number) => string }} [o]
     */
    attach(events, o = {}) {
      const offs = [
        events.on('sfx', (name, x, y) => { sfx(name, x === undefined || x === null ? EMPTY : posOpt(x, y)); }),
        events.on('music', (id) => setMusic(id ?? null, 1.5, 0)),
        events.on('ambience', (id) => audio.ambience(id ?? null)),
        events.on('player:jump', (x, y) => sfx('jump', posOpt(x, y))),
        events.on('player:double-jump', (x, y) => sfx('double_jump', posOpt(x, y))),
        events.on('player:land', (x, y, vy) => { landOpt.x = x; landOpt.y = y; landOpt.gain = Math.max(0.35, Math.min(1, (vy ?? 300) / 420)); sfx('land', landOpt); }),
        events.on('player:dash', (x, y) => sfx('dash', posOpt(x, y))),
        events.on('player:step', (x, y, mat) => sfx(o.stepSound ? o.stepSound(mat) : 'step_stone', posOpt(x, y))),
        events.on('player:hurt', () => { sfx('player_hurt'); duck(0.6, 0.2, 0.03, 0.5); fight(); }),
        events.on('player:die', () => { sfx('death'); duck(0.2, 2.2, 0.08, 1.5); setCombat(0, 1.5); }),
        events.on('player:heal', () => sfx('heal')),
        // R4-fix (combat-feel): the impact voice follows the hit's weight (HITF: CRIT 1, FINISHER 2, HEAVY 4, PLUNGE 16)
        events.on('hit', (a, b, dmg, flags) => { sfx(hitVoice(flags)); fight(); }),
        // R5: a freed enemy's death resolves to a major interval (WORLD_BIBLE §11)
        events.on('kill', (id, x, y) => { sfx('enemy_die', posOpt(x, y)); duck(0.7, 0.15, 0.02, 0.4); }),
        // R5: the kind is any sfx id (or an R4 kind / enemy windup sub, aliased); a kind nobody registered plays the
        // generic telegraph, never a blip, and is listed in info().unknown
        events.on('telegraph', (id, kind) => { const r = resolveSfxFull(kind); if (r.how === 'generic') { unknown.set(String(kind), 'telegraph'); sfx('telegraph'); } else sfx(kind); fight(); }),
        events.on('pickup', (kind) => sfx(pickupId(kind))),
        events.on('door:open', () => sfx('door_open')),
        events.on('boss:phase', () => { sfx('boss_phase'); duck(0.5, 0.8, 0.05, 1.2); }),
      ];
      return () => { for (const f of offs) f(); };
    },
    info() {
      return {
        muted, unlocked: !!ctx, state: ctx ? /** @type {any} */ (ctx).state : 'locked', voices: voices.length, paused,
        music: curTrack, musicLoaded: [...loadedTracks], musicMissing: [...missing], musicPos: deck && ctx ? Math.round(((ctx.currentTime - deck.t0) % deck.len) * 100) / 100 : null,
        ambience: curAmbience ? curAmbience.id : wantAmbience,
        heart: Math.round(heart * 100) / 100, heartbeats: beats, combat: Math.round(combat * 100) / 100, adaptive,
        volumes: { ...vol }, requests: { ...requests }, last: lastSfx, unknown: Object.fromEntries(unknown),
      };
    },
    dispose() { if (tickTimer) clearInterval(tickTimer); const live = /** @type {any} */ (ctx); if (live && 'close' in live) live.close().catch(() => {}); ctx = null; },
    /** the live context (tests render an injected OfflineAudioContext through it) */
    context: () => ctx,
  };
  const scratch = { x: 0, y: 0 };
  /** reused option object for landings (gain scales with impact; R3 FIXER, no literal per landing) */
  const landOpt = { x: 0, y: 0, gain: 1 };
  const heartOpt = { at: 0, pitch: 1, gain: 1, bus: /** @type {'sfx'} */ ('sfx') };
  const sprOpt = { gain: 1, bus: /** @type {'ambience'} */ ('ambience') };
  /** reused option object for positional sounds (sfx() reads it synchronously) */
  function posOpt(x, y) { scratch.x = x; scratch.y = y; return scratch; }
  function sprinkleOpt(g) { sprOpt.gain = g; return sprOpt; }
  /** @type {Map<string, string>} */ const pickupIds = new Map();
  function pickupId(kind) {
    if (!kind) return 'pickup';
    let id = pickupIds.get(kind);
    if (!id) { const want = `pickup_${kind}`; id = resolveSfxFull(want).how === 'exact' ? want : 'pickup'; pickupIds.set(kind, id); }
    return id;
  }
  return audio;
}
const EMPTY = Object.freeze({});

/**
 * The impact voice of a hit (R4-fix; R5 adds the crit): plunge, then finisher, then heavy, then crit, else the light flesh hit.
 * @param {number} flags HITF bits ('hit' event) @returns {'hit_plunge'|'hit_finisher'|'hit_heavy'|'hit_crit'|'hit_flesh'}
 */
export function hitVoice(flags) {
  const f = flags | 0;
  return (f & 16) ? 'hit_plunge' : (f & 2) ? 'hit_finisher' : (f & 4) ? 'hit_heavy' : (f & 1) ? 'hit_crit' : 'hit_flesh';
}
