// WebAudio engine (ARCHITECTURE §8). Builds the bus graph, plays synthesised SFX from the recipes
// in synth.js, runs one ambience bed per place, and streams optional music files.
//
//   master <- limiter <- [ sfx | ui | duck <- lowpass <- (music | ambience) ]
//
// - The AudioContext is created ONLY inside unlock(), which runs from a real gesture (pointerdown,
//   keydown, touchend). Creating it earlier logs an autoplay warning, which fails capture --strict.
//   With mute=1 nothing is ever created and every call is a cheap no-op, so captures never depend
//   on audio. Scripted input (__game.input) never unlocks audio.
// - Per-play variation comes from the engine's own keyed stream (createRng(hash of seed,
//   'audio')), never Math.random, and never from the game's streams, so audio cannot change the sim.
// - Audio runs outside the sim and never feeds back into it.
// - Music: tracks listed in tracks.js are streamed from assets/audio/music/ through <audio>
//   elements (two decks, crossfade). Unlisted ids are silent without any request (opts.probe = true
//   also tries `<id>.ogg|.mp3` for unlisted ids). Files that fail to load are remembered and the
//   channel stays silent. Nothing loads before unlock.
//
// Bus layout, limiter numbers, duck shape, voice pool sizes, token bucket and the spatial curve
// follow the Emberwick engine digest §7 (techniques only).
//
// Owner: SHELL. Browser module (not DOM-free).

import { createRng, hash2, hashString } from '../core/rng.js';
import { sfxParams, resolveSfx, ambienceParams, AMBIENCE_FOR_REALM } from './synth.js';
import { TRACKS } from './tracks.js';

const SFX_VOICES = 24, UI_VOICES = 6, PER_ID_MAX = 3;
const BUCKET_RATE = 12, BUCKET_BURST = 3;
const BUSES = ['master', 'music', 'sfx', 'ui', 'ambience'];

/**
 * @param {{ mute?: boolean, seed?: number, volumes?: Partial<Record<'master'|'music'|'sfx'|'ui'|'ambience', number>>, musicBase?: string,
 *           tracks?: Record<string, string[]>, probe?: boolean, context?: () => BaseAudioContext }} [opts]
 *   context: build the graph on this context instead of a live AudioContext (OfflineAudioContext renders in checks)
 */
export function createAudio(opts = {}) {
  const muted = !!opts.mute;
  const rng = createRng(hash2((opts.seed ?? 1) >>> 0, hashString('audio')));
  const noiseRng = createRng(hashString('audio:noise'));
  const vol = { master: 0.8, music: 0.7, sfx: 0.9, ui: 0.8, ambience: 0.7, ...(opts.volumes ?? {}) };
  const musicBase = opts.musicBase ?? 'assets/audio/music/';
  const tracks = /** @type {any} */ (opts).tracks ?? TRACKS;
  const probe = !!(/** @type {any} */ (opts).probe);
  /** @type {AudioContext | null} */ let ctx = null;
  /** @type {Record<string, GainNode>} */ const bus = {};
  /** @type {GainNode | null} */ let duckGain = null;
  /** @type {BiquadFilterNode | null} */ let bedFilter = null;
  /** @type {Record<string, AudioBuffer>} */ const noise = {};
  /** @type {{ id: string, ui: boolean, end: number, out: GainNode, srcs: AudioScheduledSourceNode[] }[]} */
  const voices = [];
  /** @type {Map<string, { tokens: number, t: number }>} */ const buckets = new Map();
  let listenerX = 320, listenerY = 180;
  let wantAmbience = /** @type {string | null} */ (null), curAmbience = /** @type {any} */ (null);
  let wantMusic = /** @type {string | null} */ (null);
  /** @type {{ el: HTMLAudioElement, src: MediaElementAudioSourceNode, gain: GainNode, id: string | null }[]} */ const decks = [];
  let deckIdx = 0, curTrack = /** @type {string | null} */ (null);
  const missing = new Set();
  let sprinkleTimer = 0;
  let paused = false;
  /** request counters (also when muted or locked): lets the harness see what the game asked for */
  const requests = Object.create(null);
  let lastSfx = '';
  let unlockBound = false;

  function buildGraph() {
    const c = /** @type {AudioContext} */ (ctx);
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
    bus.master = c.createGain(); bus.master.gain.value = vol.master;
    bus.master.connect(limiter); limiter.connect(c.destination);
    bus.sfx = c.createGain(); bus.sfx.gain.value = vol.sfx; bus.sfx.connect(bus.master);
    bus.ui = c.createGain(); bus.ui.gain.value = vol.ui; bus.ui.connect(bus.master);
    duckGain = c.createGain(); duckGain.gain.value = 1; duckGain.connect(bus.master);
    bedFilter = c.createBiquadFilter(); bedFilter.type = 'lowpass'; bedFilter.frequency.value = 20000; bedFilter.Q.value = 0.7; bedFilter.connect(duckGain);
    bus.music = c.createGain(); bus.music.gain.value = vol.music; bus.music.connect(bedFilter);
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
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); return; }
    if (opts.context) { ctx = opts.context(); buildGraph(); return; }     // injected (OfflineAudioContext in tests)
    const AC = /** @type {any} */ (window).AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    buildGraph();
    if (wantAmbience) { const a = wantAmbience; wantAmbience = null; setAmbience(a, 2.5); }
    if (wantMusic) { const m = wantMusic; wantMusic = null; setMusic(m, 1.5); }
    sprinkleTimer = /** @type {any} */ (setInterval(sprinkle, 100));
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
    });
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

  /**
   * Play a synthesised sound.
   * @param {string} name @param {{ x?: number, y?: number, pitch?: number, gain?: number, listenerX?: number, bus?: 'sfx'|'ui'|'ambience' }} [o]
   */
  function sfx(name, o = {}) {
    const id = resolveSfx(name);
    if (!id) return false;
    requests[id] = (requests[id] ?? 0) + 1; lastSfx = id;
    if (!ctx || muted || paused && !id.startsWith('ui_')) return false;
    const t = ctx.currentTime + 0.004;
    if (!takeToken(id, t)) return false;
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
    const c = ctx, out = c.createGain(), pn = c.createStereoPanner();
    out.gain.value = gain; pn.pan.value = pan;
    out.connect(pn); pn.connect(bus[o.bus ?? (ui ? 'ui' : 'sfx')]);
    const pitch = o.pitch ?? 1;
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
        f.frequency.setValueAtTime(L.filter.f0, t0);
        if (L.filter.f1) f.frequency.exponentialRampToValueAtTime(L.filter.f1, tEnd);
        s.connect(f); f.connect(env);
        s.start(t0, (noiseRng.float() * 1.5)); s.stop(tEnd + 0.05); srcs.push(s);
      } else {
        const osc = c.createOscillator();
        osc.type = L.kind === 'fm' ? 'sine' : L.wave;
        osc.frequency.setValueAtTime(L.f0 * pitch, t0);
        const glide = L.kind === 'fm' ? L.d : L.glide;
        if (L.f1 !== L.f0 && glide > 0) osc.frequency.exponentialRampToValueAtTime(L.f1 * pitch, t0 + glide);
        if (L.kind === 'tone' && L.detune) osc.detune.value = L.detune;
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
    voices.push({ id, ui, end: t + P.dur, out, srcs });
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
    for (const D of A.drones) {
      const o = c.createOscillator(), dg = c.createGain();
      o.type = D.wave; o.frequency.value = D.freq; if (D.detune) o.detune.value = D.detune;
      dg.gain.value = D.g;
      let last = /** @type {AudioNode} */ (o);
      if (D.filter) { const f = c.createBiquadFilter(); f.type = D.filter.type; f.frequency.value = D.filter.f0; f.Q.value = D.filter.q ?? 0.7; o.connect(f); last = f; }
      last.connect(dg); dg.connect(g);
      addLfo(dg.gain, D.g, D.lfo);
      o.start(t); srcs.push(o);
    }
    for (const B of A.beds) {
      const s = c.createBufferSource(); s.buffer = noise[B.color]; s.loop = true;
      const f = c.createBiquadFilter(); f.type = B.filter.type; f.frequency.value = B.filter.f0; f.Q.value = B.filter.q ?? 0.7;
      const bg = c.createGain(); bg.gain.value = B.g;
      s.connect(f); f.connect(bg); bg.connect(g);
      addLfo(bg.gain, B.g, B.lfo);
      s.start(t, noiseRng.float()); srcs.push(s);
    }
    curAmbience = { id, gain: g, srcs, sprinkles: A.sprinkles };
  }
  /** Random one-shots of the current bed (drips, crackle), timed by the audio stream. */
  function sprinkle() {
    if (!ctx || !curAmbience || paused || ctx.state !== 'running') return;
    for (const s of curAmbience.sprinkles) if (rng.float() < s.perSec * 0.1) sfx(s.sfx, { gain: s.gain, bus: 'ambience' });
  }

  // ---- music (streamed, optional files) ----------------------------------------------------------
  function deck(i) {
    if (decks[i]) return decks[i];
    const c = /** @type {AudioContext} */ (ctx);
    const el = new Audio(); el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const src = c.createMediaElementSource(el), gain = c.createGain();
    gain.gain.value = 0; src.connect(gain); gain.connect(bus.music);
    decks[i] = { el, src, gain, id: null };
    return decks[i];
  }
  function setMusic(trackId, fade = 1.5) {
    if (muted) return;
    if (!ctx) { wantMusic = trackId; return; }
    if (trackId === curTrack) return;
    const t = ctx.currentTime;
    const old = decks[deckIdx];
    if (old && old.id) { old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + fade); const el = old.el; setTimeout(() => { if (old.id !== curTrack) el.pause(); }, fade * 1000 + 100); }
    curTrack = trackId;
    if (!trackId || missing.has(trackId)) return;
    if (!tracks[trackId] && !probe) { missing.add(trackId); return; }
    deckIdx = 1 - deckIdx;
    const d = deck(deckIdx);
    d.id = trackId;
    const files = tracks[trackId] ?? (probe ? [`${trackId}.ogg`, `${trackId}.mp3`] : []);
    const urls = files.map((f) => `${musicBase}${f}`).filter((u) => d.el.canPlayType(u.endsWith('.ogg') ? 'audio/ogg' : u.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg'));
    let k = 0;
    const tryNext = () => {
      if (k >= urls.length) { missing.add(trackId); d.id = null; return; }
      d.el.src = urls[k++];
      d.el.load();
    };
    d.el.onerror = () => { if (d.id === trackId) tryNext(); };
    d.el.oncanplay = () => {
      if (d.id !== trackId || !ctx) return;
      d.el.oncanplay = null;
      d.el.play().catch(() => {});
      const tt = ctx.currentTime;
      d.gain.gain.cancelScheduledValues(tt); d.gain.gain.setValueAtTime(0, tt); d.gain.gain.linearRampToValueAtTime(1, tt + fade);
    };
    tryNext();
  }

  const audio = {
    muted,
    unlock, attachUnlock,
    sfx,
    /** @param {string|null} trackId @param {{ fade?: number }} [o] */
    music(trackId, o = {}) { setMusic(trackId, o.fade ?? 1.5); },
    /** @param {string|null} id ambience id, or a realm name (mapped through AMBIENCE_FOR_REALM) @param {{ fade?: number }} [o] */
    ambience(id, o = {}) { const a = id && (AMBIENCE_FOR_REALM[id] ?? id); if (muted) { wantAmbience = a; return; } setAmbience(a, o.fade ?? 2.5); },
    duck, setPaused,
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
     * Wire game events to sounds (ARCHITECTURE §3.5 event table). Returns an unsubscribe.
     * @param {ReturnType<typeof import('../core/events.js').createEvents>} events
     * @param {{ stepSound?: (mat: number) => string }} [o]
     */
    attach(events, o = {}) {
      const offs = [
        events.on('sfx', (name, x, y) => { sfx(name, x === undefined ? EMPTY : posOpt(x, y)); }),
        events.on('music', (id) => setMusic(id ?? null)),
        events.on('ambience', (id) => audio.ambience(id ?? null)),
        events.on('player:jump', (x, y) => sfx('jump', posOpt(x, y))),
        events.on('player:double-jump', (x, y) => sfx('double_jump', posOpt(x, y))),
        events.on('player:land', (x, y, vy) => { landOpt.x = x; landOpt.y = y; landOpt.gain = Math.max(0.35, Math.min(1, (vy ?? 300) / 420)); sfx('land', landOpt); }),
        events.on('player:dash', (x, y) => sfx('dash', posOpt(x, y))),
        events.on('player:step', (x, y, mat) => sfx(o.stepSound ? o.stepSound(mat) : 'step_stone', posOpt(x, y))),
        events.on('player:hurt', () => { sfx('player_hurt'); duck(0.6, 0.2, 0.03, 0.5); }),
        events.on('player:die', () => { sfx('death'); duck(0.2, 2.2, 0.08, 1.5); }),
        events.on('player:heal', () => sfx('lamp_light')),
        // R4-fix (combat-feel): the impact voice follows the hit's weight (HITF: FINISHER 2, HEAVY 4, PLUNGE 16);
        // a heavy hit used to request the heavy SWING, and the finisher sounded like a light hit
        events.on('hit', (a, b, dmg, flags) => sfx(hitVoice(flags))),
        events.on('kill', (id, x, y) => { sfx('enemy_hurt', posOpt(x, y)); duck(0.7, 0.15, 0.02, 0.4); }),
        // INTEGRATOR R4: enemies emit ('telegraph', id, kind, ticks); each kind has its own voice (synth.js)
        events.on('telegraph', (id, kind) => sfx(kind === 'bite' ? 'preta_bite' : kind === 'fold' ? 'moth_fold' : kind === 'rattle' ? 'abacus_rattle' : 'telegraph')),
        events.on('pickup', () => sfx('pickup')),
        events.on('door:open', () => sfx('door_open')),
      ];
      return () => { for (const f of offs) f(); };
    },
    info() {
      return {
        muted, unlocked: !!ctx, state: ctx ? ctx.state : 'locked', voices: voices.length, paused,
        music: curTrack, musicMissing: [...missing], ambience: curAmbience ? curAmbience.id : wantAmbience,
        volumes: { ...vol }, requests: { ...requests }, last: lastSfx,
      };
    },
    dispose() { if (sprinkleTimer) clearInterval(sprinkleTimer); if (ctx && 'close' in ctx) /** @type {AudioContext} */ (ctx).close().catch(() => {}); ctx = null; },
    /** the live context (tests render an injected OfflineAudioContext through it) */
    context: () => ctx,
  };
  const scratch = { x: 0, y: 0 };
  /** reused option object for landings (gain scales with impact; R3 FIXER, no literal per landing) */
  const landOpt = { x: 0, y: 0, gain: 1 };
  const EMPTY = {};
  /** reused option object for positional sounds (sfx() reads it synchronously) */
  function posOpt(x, y) { scratch.x = x; scratch.y = y; return scratch; }
  return audio;
}

/**
 * The impact voice of a hit (R4-fix): plunge, then finisher, then heavy, else the light flesh hit.
 * @param {number} flags HITF bits ('hit' event) @returns {'hit_plunge'|'hit_finisher'|'hit_heavy'|'hit_flesh'}
 */
export function hitVoice(flags) {
  const f = flags | 0;
  return (f & 16) ? 'hit_plunge' : (f & 2) ? 'hit_finisher' : (f & 4) ? 'hit_heavy' : 'hit_flesh';
}
