// Procedural SFX and ambience RECIPES as plain data (D9: SFX are synthesised in code).
// sfxParams(name, rng) returns a small graph description that audio.js turns into WebAudio
// nodes; it is pure and deterministic for a given rng state, so Node checks can verify the
// synth without an AudioContext (OfflineAudioContext does not exist in Node).
//
// Layer kinds (times in seconds from the voice start, frequencies in Hz, gains linear):
//   tone  { wave, f0, f1, glide, t0, a, d, g, detune?, vib?: {rate, depth}, filter? }
//   noise { color: 'white'|'pink'|'brown', t0, a, d, g, filter: {type, f0, f1, q} }
//   fm    { f0, f1, ratio, index0, index1, t0, a, d, g }      (carrier sine, modulator sine)
// A recipe also has { name, dur, gain, bus: 'sfx'|'ui' } and a per-play pitch/gain variation
// already applied (from the audio stream, never Math.random).
//
// Technique notes from the Emberwick engine digest §7 (recipes built from oscillator sweeps
// and filtered seeded noise; seeded per-play variation). Recipes are original.
//
// R5 (AUDIO): the R5 families (sfx_families.js) are merged in; unknown ids resolve through a keyword fallback
// (resolveSfxFull) so a sound nobody registered still plays and is reported; ambience beds gained the WORLD_BIBLE §11
// one-shots and a combat layer per place.
//
// Owner: SHELL (R3-R4), AUDIO (R5). DOM-free.

import { familyRecipes, FAMILY_ALIAS } from './sfx_families.js';

/**
 * @typedef {{ type: 'lowpass'|'highpass'|'bandpass'|'peaking', f0: number, f1?: number, q?: number }} FilterSpec
 * @typedef {{ kind: 'tone', wave: 'sine'|'triangle'|'square'|'sawtooth', f0: number, f1: number, glide: number, t0: number, a: number, d: number, g: number, detune?: number, vib?: { rate: number, depth: number }, filter?: FilterSpec }} ToneLayer
 * @typedef {{ kind: 'noise', color: 'white'|'pink'|'brown', t0: number, a: number, d: number, g: number, filter: FilterSpec }} NoiseLayer
 * @typedef {{ kind: 'fm', f0: number, f1: number, ratio: number, index0: number, index1: number, t0: number, a: number, d: number, g: number }} FmLayer
 * @typedef {ToneLayer | NoiseLayer | FmLayer} Layer
 * @typedef {{ name: string, bus: 'sfx'|'ui', dur: number, gain: number, layers: Layer[] }} SfxParams
 * @typedef {{ float(): number }} RngLike
 */

const r2 = (v) => Math.round(v * 1000) / 1000; // 3 decimals: keeps the data stable and readable

/** helpers bound to one rng */
function kit(rng) {
  const v = (lo, hi) => lo + (hi - lo) * rng.float();
  const pick = (arr) => arr[Math.floor(rng.float() * arr.length) % arr.length];
  const tone = (wave, f0, f1, glide, t0, a, d, g, extra = {}) => ({ kind: 'tone', wave, f0, f1, glide, t0, a, d, g, ...extra });
  const noise = (color, t0, a, d, g, filter) => ({ kind: 'noise', color, t0, a, d, g, filter });
  const fm = (f0, f1, ratio, index0, index1, t0, a, d, g) => ({ kind: 'fm', f0, f1, ratio, index0, index1, t0, a, d, g });
  return { v, pick, tone, noise, fm };
}

/** name -> (k, rng) -> { layers, gain?, bus? }. Pitch variation p is applied after. */
const RECIPES = {
  jump: (k) => ({ layers: [
    k.tone('triangle', k.v(210, 240), k.v(520, 600), 0.09, 0, 0.004, 0.11, 0.32),
    k.noise('white', 0, 0.002, 0.07, 0.16, { type: 'bandpass', f0: 1800, f1: 3200, q: 1.2 }),
  ] }),
  double_jump: (k) => ({ layers: [
    k.tone('triangle', k.v(330, 360), k.v(820, 900), 0.08, 0, 0.004, 0.12, 0.28),
    k.tone('sine', k.v(660, 700), k.v(1300, 1400), 0.08, 0.02, 0.004, 0.1, 0.12),
  ] }),
  land: (k) => ({ layers: [
    k.noise('brown', 0, 0.002, k.v(0.08, 0.11), 0.55, { type: 'lowpass', f0: k.v(700, 900), f1: 220, q: 0.8 }),
    k.tone('sine', k.v(90, 110), 45, 0.08, 0, 0.002, 0.1, 0.4),
  ] }),
  dash: (k) => ({ layers: [
    k.noise('pink', 0, 0.01, k.v(0.16, 0.2), 0.5, { type: 'bandpass', f0: k.v(600, 800), f1: k.v(3200, 3800), q: 1.6 }),
    k.tone('sawtooth', k.v(140, 160), 70, 0.15, 0, 0.005, 0.12, 0.08, { filter: { type: 'lowpass', f0: 900, q: 0.7 } }),
  ] }),
  // footsteps: three surfaces, each with seeded heel/toe variation
  step_stone: (k) => ({ layers: [
    k.noise('white', 0, 0.001, k.v(0.025, 0.04), 0.3, { type: 'bandpass', f0: k.v(1800, 2600), q: 2.2 }),
    k.tone('sine', k.v(140, 180), 80, 0.03, 0, 0.001, 0.035, 0.18),
  ] }),
  step_wood: (k) => ({ layers: [
    k.tone('triangle', k.v(190, 240), k.v(150, 170), 0.04, 0, 0.001, 0.06, 0.3),
    k.noise('pink', 0, 0.001, 0.03, 0.15, { type: 'bandpass', f0: k.v(700, 1000), q: 3 }),
  ] }),
  step_water: (k) => ({ layers: [
    k.noise('white', 0, 0.004, k.v(0.09, 0.13), 0.28, { type: 'bandpass', f0: k.v(900, 1300), f1: k.v(2400, 3200), q: 1.4 }),
    k.tone('sine', k.v(700, 900), k.v(1400, 1800), 0.05, 0.01, 0.003, 0.05, 0.08),
  ] }),
  slash_light: (k) => ({ layers: [
    k.noise('white', 0, 0.006, k.v(0.09, 0.12), 0.5, { type: 'bandpass', f0: k.v(2600, 3200), f1: k.v(900, 1200), q: 2.5 }),
    k.tone('sawtooth', k.v(900, 1000), k.v(400, 460), 0.08, 0, 0.003, 0.06, 0.06, { filter: { type: 'highpass', f0: 600, q: 0.7 } }),
  ] }),
  slash_heavy: (k) => ({ layers: [
    k.noise('pink', 0, 0.012, k.v(0.18, 0.22), 0.6, { type: 'bandpass', f0: k.v(1600, 1900), f1: k.v(350, 450), q: 1.8 }),
    k.tone('sawtooth', k.v(220, 250), k.v(80, 95), 0.18, 0, 0.008, 0.18, 0.14, { filter: { type: 'lowpass', f0: 1200, q: 1 } }),
  ] }),
  hit_flesh: (k) => ({ layers: [
    k.noise('brown', 0, 0.002, k.v(0.09, 0.13), 0.75, { type: 'lowpass', f0: k.v(1200, 1600), f1: 300, q: 1.2 }),
    k.tone('sine', k.v(150, 180), 60, 0.07, 0, 0.002, 0.09, 0.45),
    k.noise('white', 0, 0.001, 0.02, 0.25, { type: 'highpass', f0: 2500, q: 0.7 }),
  ] }),
  // R4-fix (combat-feel): a light hit, a heavy hit, the combo finisher and a plunge landing on a body each have their
  // own impact voice (they shared hit_flesh; heavy hits played a SWING sound). Same family, more weight and tail.
  hit_heavy: (k) => ({ layers: [
    k.noise('brown', 0, 0.002, k.v(0.14, 0.18), 0.74, { type: 'lowpass', f0: k.v(900, 1200), f1: 220, q: 1.4 }),
    k.tone('sine', k.v(110, 128), 46, 0.11, 0, 0.002, 0.16, 0.5),
    k.noise('white', 0, 0.001, 0.03, 0.24, { type: 'highpass', f0: 2200, q: 0.7 }),
  ] }),
  hit_finisher: (k) => ({ dur: 0.5, layers: [
    k.noise('brown', 0, 0.002, k.v(0.18, 0.22), 0.6, { type: 'lowpass', f0: k.v(1000, 1300), f1: 180, q: 1.6 }),
    k.tone('sine', k.v(96, 108), 38, 0.16, 0, 0.002, 0.26, 0.5),
    k.fm(k.v(300, 340), k.v(150, 170), 1.5, 420, 30, 0.004, 0.002, k.v(0.2, 0.26), 0.14),
    k.noise('white', 0, 0.001, 0.045, 0.22, { type: 'bandpass', f0: k.v(3000, 3600), q: 1.2 }),
  ] }),
  hit_plunge: (k) => ({ dur: 0.45, layers: [
    k.noise('brown', 0, 0.003, k.v(0.2, 0.24), 0.74, { type: 'lowpass', f0: k.v(700, 900), f1: 140, q: 1.2 }),
    k.tone('sine', k.v(80, 92), 34, 0.2, 0, 0.003, 0.28, 0.5),
    k.noise('pink', 0.01, 0.004, 0.12, 0.24, { type: 'bandpass', f0: k.v(500, 700), q: 0.9 }),
  ] }),
  // R4-fix (fresh-observer): an Ember spent (the Vault) is heard: a short falling chime
  ember_spend: (k) => { const b = k.pick([783.99, 880]); return { layers: [
    k.tone('triangle', b, b * 0.62, 0.14, 0, 0.003, 0.2, 0.2),
    k.tone('sine', b * 2, b * 1.2, 0.14, 0, 0.003, 0.12, 0.07),
  ] }; },
  hit_stone: (k) => ({ layers: [
    k.noise('white', 0, 0.001, k.v(0.05, 0.07), 0.5, { type: 'bandpass', f0: k.v(2800, 3400), q: 3 }),
    k.fm(k.v(380, 440), k.v(360, 420), 2.41, 600, 40, 0, 0.001, k.v(0.18, 0.24), 0.18),
  ] }),
  enemy_hurt: (k) => ({ layers: [
    k.tone('square', k.v(320, 380), k.v(150, 180), 0.12, 0, 0.003, 0.14, 0.14, { filter: { type: 'lowpass', f0: 1800, q: 2 } }),
    k.noise('pink', 0, 0.002, 0.08, 0.3, { type: 'bandpass', f0: 900, q: 1.5 }),
  ] }),
  player_hurt: (k) => ({ layers: [
    k.tone('sawtooth', k.v(420, 460), k.v(160, 180), 0.2, 0, 0.004, 0.24, 0.2, { filter: { type: 'lowpass', f0: 2200, f1: 600, q: 3 } }),
    k.noise('brown', 0, 0.002, 0.14, 0.5, { type: 'lowpass', f0: 1400, f1: 300, q: 1 }),
    k.tone('sine', 1320, 1180, 0.2, 0.01, 0.002, 0.22, 0.06),
  ] }),
  pickup: (k) => { const b = k.pick([523.25, 587.33, 659.25]); return { layers: [
    k.tone('triangle', b, b, 0, 0, 0.003, 0.09, 0.25),
    k.tone('triangle', b * 1.5, b * 1.5, 0, 0.06, 0.003, 0.14, 0.22),
    k.tone('sine', b * 3, b * 3, 0, 0.06, 0.003, 0.2, 0.06),
  ] }; },
  door_open: (k) => ({ layers: [
    k.noise('brown', 0, 0.05, k.v(0.5, 0.7), 0.5, { type: 'lowpass', f0: 400, f1: 900, q: 1.5 }),
    k.tone('sawtooth', k.v(55, 62), k.v(70, 80), 0.5, 0, 0.06, 0.55, 0.06, { filter: { type: 'lowpass', f0: 300, q: 4 } }),
    k.noise('white', 0.45, 0.002, 0.08, 0.2, { type: 'bandpass', f0: 1200, q: 2 }),
  ] }),
  // WORLD_BIBLE §11: lamp lighting is a soft rising pluck
  lamp_light: (k) => { const b = k.pick([392, 440, 493.88]); return { layers: [
    k.tone('triangle', b, b * 1.5, 0.12, 0, 0.004, 0.5, 0.26),
    k.tone('sine', b * 2, b * 3, 0.12, 0.01, 0.004, 0.35, 0.08),
    k.noise('pink', 0, 0.02, 0.2, 0.08, { type: 'highpass', f0: 3000, q: 0.7 }),
  ] }; },
  // singing bowl: inharmonic partials with slow beating pairs, long decay
  bell: (k) => { const f = k.v(196, 222); const beat = k.v(0.6, 1.8); return { dur: 6, layers: [
    k.tone('sine', f, f, 0, 0, 0.006, 5.5, 0.22),
    k.tone('sine', f + beat, f + beat, 0, 0, 0.006, 5.0, 0.12),
    k.tone('sine', f * 2.71, f * 2.71, 0, 0, 0.004, 3.6, 0.1),
    k.tone('sine', f * 2.71 + beat * 1.7, f * 2.71 + beat * 1.7, 0, 0, 0.004, 3.2, 0.06),
    k.tone('sine', f * 5.2, f * 5.2, 0, 0, 0.003, 1.8, 0.05),
    k.tone('sine', f * 8.9, f * 8.9, 0, 0, 0.002, 0.8, 0.025),
    k.noise('white', 0, 0.001, 0.02, 0.08, { type: 'bandpass', f0: f * 6, q: 4 }),
  ] }; },
  ui_move: (k) => ({ bus: 'ui', layers: [k.tone('square', k.v(1180, 1240), k.v(1180, 1240), 0, 0, 0.001, 0.035, 0.07, { filter: { type: 'lowpass', f0: 3000, q: 0.7 } })] }),
  ui_select: (k) => ({ bus: 'ui', layers: [
    k.tone('triangle', 660, 660, 0, 0, 0.002, 0.07, 0.2),
    k.tone('triangle', 990, 990, 0, 0.05, 0.002, 0.12, 0.18),
  ] }),
  ui_back: (k) => ({ bus: 'ui', layers: [k.tone('triangle', 620, 410, 0.08, 0, 0.002, 0.1, 0.2)] }),
  ui_blip: (k) => ({ bus: 'ui', layers: [k.tone('square', k.v(380, 460), k.v(380, 460), 0, 0, 0.001, 0.03, 0.09, { filter: { type: 'lowpass', f0: 1600, q: 1 } })] }),
  telegraph: (k) => ({ layers: [
    k.tone('sawtooth', k.v(880, 920), k.v(1500, 1600), 0.12, 0, 0.002, 0.14, 0.12, { filter: { type: 'bandpass', f0: 1800, q: 3 } }),
    k.noise('white', 0, 0.002, 0.06, 0.12, { type: 'highpass', f0: 4000, q: 0.7 }),
  ] }),
  death: (k) => ({ dur: 2.4, layers: [
    k.tone('sine', k.v(110, 120), 41, 1.6, 0, 0.01, 2.0, 0.4),
    k.tone('triangle', k.v(220, 240), 82, 1.6, 0, 0.01, 1.6, 0.12),
    k.noise('brown', 0, 0.02, 1.8, 0.35, { type: 'lowpass', f0: 1200, f1: 120, q: 0.9 }),
    k.tone('sine', 880, 870, 0, 0.05, 0.004, 1.2, 0.04),
  ] }),
  rebirth: (k) => ({ dur: 2.2, layers: [
    k.noise('pink', 0, 0.9, 1.0, 0.4, { type: 'bandpass', f0: 300, f1: k.v(3500, 4200), q: 1.2 }),
    k.tone('sine', 196, 392, 1.6, 0.2, 0.6, 1.2, 0.14),
    k.tone('sine', 293.66, 587.33, 1.6, 0.35, 0.6, 1.1, 0.08),
  ] }),
  // INTEGRATOR R4 (contract request ENEMY builder -> SHELL): one voice per realm I enemy, so three telegraphs
  // do not share one beep (WORLD_BIBLE consistency rule 10). audio.js maps the 'telegraph' event's kind
  // ('bite' | 'fold' | 'rattle') onto the first three; play.js plays the last two on 'projectile:spawn'.
  preta_bite: (k) => ({ layers: [
    k.tone('sawtooth', k.v(150, 175), k.v(300, 340), 0.22, 0, 0.02, 0.24, 0.16, { filter: { type: 'bandpass', f0: 700, f1: 1500, q: 4 } }),
    k.noise('pink', 0.02, 0.05, 0.18, 0.22, { type: 'bandpass', f0: k.v(500, 650), f1: 1400, q: 2 }),
  ] }),
  moth_fold: (k) => ({ layers: [
    k.noise('white', 0, 0.004, k.v(0.05, 0.07), 0.2, { type: 'highpass', f0: k.v(3200, 4200), q: 0.8 }),
    k.noise('white', 0.07, 0.004, 0.05, 0.16, { type: 'highpass', f0: 3600, q: 0.8 }),
    k.tone('sine', k.v(1250, 1400), k.v(1900, 2100), 0.16, 0.02, 0.01, 0.18, 0.07),
  ] }),
  abacus_rattle: (k) => ({ layers: [
    k.fm(k.v(620, 700), 600, 3.1, 300, 30, 0, 0.001, 0.05, 0.14),
    k.fm(k.v(760, 840), 720, 3.1, 300, 30, 0.07, 0.001, 0.05, 0.13),
    k.fm(k.v(900, 980), 860, 3.1, 300, 30, 0.14, 0.001, 0.07, 0.13),
    k.noise('white', 0, 0.001, 0.2, 0.08, { type: 'bandpass', f0: 2400, q: 3 }),
  ] }),
  coin_ricochet: (k) => { const f = k.v(1650, 1950); return { layers: [
    k.fm(f, f * 0.985, 2.76, 500, 20, 0, 0.001, k.v(0.16, 0.22), 0.16),
    k.tone('sine', f * 2.01, f * 2, 0, 0, 0.001, 0.12, 0.05),
  ] }; },
  paper_burn: (k) => ({ layers: [
    k.noise('pink', 0, 0.03, k.v(0.22, 0.3), 0.22, { type: 'bandpass', f0: k.v(900, 1300), f1: 2600, q: 0.9 }),
    k.noise('white', 0.04, 0.001, 0.02, 0.14, { type: 'highpass', f0: 4200, q: 0.8 }),
  ] }),
  drip: (k) => { const f = k.v(1100, 1900); return { layers: [k.tone('sine', f, f * 1.9, 0.03, 0, 0.001, 0.07, 0.12)] }; },
  crackle: (k) => ({ layers: [k.noise('white', 0, 0.001, k.v(0.006, 0.02), k.v(0.05, 0.15), { type: 'highpass', f0: k.v(2000, 5000), q: 0.8 })] }),
};

// R5: the families (every game event's id, docs/contract-requests.md "R5 · AUDIO DIRECTOR") and the fallback voice
for (const [id, fn] of Object.entries(familyRecipes())) { if (RECIPES[id]) throw new Error(`sfx: family id '${id}' shadows an R4 recipe`); RECIPES[id] = fn; }
/** the voice of an id nobody registered: a short soft blip, pitched by the id's hash (resolveSfxFull) */
RECIPES.generic = (k) => ({ layers: [k.tone('triangle', 520, 470, 0.05, 0, 0.003, 0.07, 0.16), k.noise('white', 0, 0.002, 0.02, 0.06, { type: 'bandpass', f0: 2400, q: 2 })] });

/** Every SFX name the engine can play (WORLD_BIBLE §11 + the SHELL brief + the R5 families). */
export const SFX_NAMES = Object.freeze(Object.keys(RECIPES));
/** Names the brief requires (the check asserts each exists). */
export const REQUIRED_SFX = Object.freeze(['jump', 'land', 'dash', 'step_stone', 'step_wood', 'step_water', 'slash_light', 'slash_heavy', 'hit_flesh', 'hit_stone', 'enemy_hurt', 'player_hurt', 'pickup', 'door_open', 'lamp_light', 'bell', 'ui_move', 'ui_select', 'ui_back', 'death', 'rebirth']);
/** Aliases (event names, older ids). */
export const SFX_ALIAS = Object.freeze({ ...FAMILY_ALIAS, footstep: 'step_stone', step: 'step_stone', swing_light: 'slash_light', swing_heavy: 'slash_heavy', hurt: 'player_hurt', hit: 'hit_flesh', bowl: 'bell', singing_bowl: 'bell', ui_confirm: 'ui_select', ui_cancel: 'ui_back', whoosh: 'rebirth' });
/** Pitch variation (fraction, +-) per recipe; footsteps vary most. */
const PITCH_VAR = { step_stone: 0.08, step_wood: 0.08, step_water: 0.06, step_ash: 0.08, step_ice: 0.05, step_gilt: 0.04, step_bone: 0.07, heartbeat: 0.01, generic: 0, bell_far: 0.01, bowl_far: 0.01, clear_light: 0, title_start: 0, ui_move: 0.01, ui_select: 0, ui_back: 0, bell: 0.015, death: 0.02, rebirth: 0.02 };

/** pitch variation of a recipe per play (0 = the same every play: UI confirms, the title and clear-light chords) @param {string} id */
export const pitchVar = (id) => PITCH_VAR[id] ?? 0.04;

/** @param {string} name exact recipe id or alias, else null (the strict resolver: checks use it) */
export const resolveSfx = (name) => (RECIPES[name] ? name : SFX_ALIAS[name] ?? null);

/** keyword fallback, tried in order on an id that is neither a recipe nor an alias */
const KEYWORDS = Object.freeze([
  [/(_tell|_windup|_telegraph)$/, 'telegraph'], [/_hurt$/, 'enemy_hurt'], [/(_die|_death|_freed)$/, 'enemy_die'],
  [/(_attack|_swing|_slash|_light|_heavy)$/, 'slash_light'], [/_special$/, 'pole_special'], [/^hit_|_hit$/, 'hit_flesh'],
  [/^step_/, 'step_stone'], [/^ui_/, 'ui_blip'], [/^pickup_|_pickup$/, 'pickup'], [/_phase$/, 'boss_phase'], [/_spawn$/, 'wave_spawn'],
  [/^door_|_door$/, 'door_open'], [/_apply$/, 'mark_apply'], [/_tick$/, 'mark_tick'], [/_end$/, 'mark_end'], [/^voice_/, 'voice_wen'],
  [/^boon_/, 'boon_pick'], [/^mask_/, 'mask_swap'], [/^skill_/, 'skill_ready'], [/^lamp_/, 'lamp_light'], [/(^bell|_bell)$/, 'bell'],
]);
/** FNV-1a of a string -> 0..1 (pitch of the generic voice; DOM-free, no rng) */
function hash01(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0) / 4294967296; }
/**
 * Resolve any id to a playable recipe. how: 'exact' | 'alias' | 'keyword' (a family suffix or prefix matched) |
 * 'generic' (nothing matched: a soft blip pitched 0.7-1.4x by the id's hash, so two unknown ids still differ).
 * audio.js reports every non-exact, non-alias id in info().unknown; tools/checks/audio.mjs fails on literal ones.
 * @param {string} name @returns {{ id: string, how: 'exact'|'alias'|'keyword'|'generic', pitch: number }}
 */
export function resolveSfxFull(name) {
  const n = String(name ?? '');
  if (RECIPES[n]) return { id: n, how: 'exact', pitch: 1 };
  if (SFX_ALIAS[n]) return { id: SFX_ALIAS[n], how: 'alias', pitch: 1 };
  for (const [re, id] of KEYWORDS) if (re.test(n)) return { id, how: 'keyword', pitch: 1 };
  return { id: 'generic', how: 'generic', pitch: 0.7 + hash01(n) * 0.7 };
}

/**
 * Build one play's parameters. Consumes the rng (so consecutive plays differ); the same rng state
 * always gives the same result.
 * @param {string} name @param {RngLike} rng @returns {SfxParams}
 */
export function sfxParams(name, rng) {
  const id = resolveSfx(name);
  if (!id) throw new Error(`unknown sfx '${name}' (have ${SFX_NAMES.join(' ')})`);
  const k = kit(rng);
  const r = RECIPES[id](k);
  const pv = PITCH_VAR[id] ?? 0.04;
  const p = 1 + (rng.float() * 2 - 1) * pv;
  const gv = 1 + (rng.float() * 2 - 1) * 0.05;
  const layers = r.layers.map((L) => {
    const o = { ...L };
    if (o.kind === 'tone' || o.kind === 'fm') { o.f0 = r2(o.f0 * p); o.f1 = r2(o.f1 * p); }
    if (o.kind === 'noise' && o.filter) o.filter = { ...o.filter, f0: r2(o.filter.f0 * p), ...(o.filter.f1 ? { f1: r2(o.filter.f1 * p) } : {}) };
    for (const key of ['t0', 'a', 'd', 'g', 'glide', 'index0', 'index1', 'ratio']) if (typeof o[key] === 'number') o[key] = r2(o[key]);
    return o;
  });
  let end = 0;
  for (const L of layers) end = Math.max(end, L.t0 + L.a + L.d);
  return { name: id, bus: r.bus ?? 'sfx', dur: r2(Math.max(end, r.dur ?? 0) + 0.05), gain: r2(gv), layers };
}

/**
 * Validate a params object (ranges a speaker can play and a mixer can sum). Returns problems.
 * @param {SfxParams} P @returns {string[]}
 */
export function validateParams(P) {
  const bad = [];
  const fin = (v, what) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${P.name}: ${what} not finite`); };
  fin(P.dur, 'dur'); fin(P.gain, 'gain');
  if (!(P.dur > 0 && P.dur <= 12)) bad.push(`${P.name}: dur ${P.dur} out of (0, 12]`);
  if (!P.layers.length) bad.push(`${P.name}: no layers`);
  let sum = 0;
  for (const L of P.layers) {
    for (const k of ['t0', 'a', 'd', 'g']) fin(L[k], k);
    if (L.a <= 0 || L.d <= 0) bad.push(`${P.name}: zero attack/decay (clicks)`);
    if (L.g <= 0 || L.g > 1) bad.push(`${P.name}: layer gain ${L.g}`);
    sum += L.g;
    if (L.kind === 'tone' || L.kind === 'fm') for (const f of [L.f0, L.f1]) if (!(f >= 20 && f <= 16000)) bad.push(`${P.name}: freq ${f}`);
    if (L.kind === 'noise') { const f = L.filter; if (!f || !(f.f0 >= 20 && f.f0 <= 16000) || (f.f1 !== undefined && !(f.f1 >= 20 && f.f1 <= 16000))) bad.push(`${P.name}: noise filter`); }
  }
  if (sum * P.gain > 1.6) bad.push(`${P.name}: summed gain ${r2(sum * P.gain)} > 1.6`);
  return bad;
}

// ---- ambience beds -------------------------------------------------------------------------------
/**
 * @typedef {{ freq: number, wave: 'sine'|'triangle'|'sawtooth', g: number, detune?: number, lfo?: { rate: number, depth: number }, filter?: FilterSpec }} Drone
 * @typedef {{ color: 'white'|'pink'|'brown', g: number, filter: FilterSpec, lfo?: { rate: number, depth: number } }} Bed
 * @typedef {{ sfx: string, perSec: number, gain: number }} Sprinkle
 * @typedef {{ id: string, gain: number, drones: Drone[], beds: Bed[], sprinkles: Sprinkle[] }} AmbienceParams
 */

/**
 * One drone bed per place (WORLD_BIBLE §11). Deterministic (no rng). R5: each bed sprinkles the one-shots its place
 * names (Wen's counting murmur, wooden clappers, far anvils, ice creak and a bell decaying 10 s, birdsong ...) and may
 * carry a `combat` layer (drones + beds at gain 0) that audio.setCombat() opens in a fight: the place's own tension
 * voice (preta a nasal reed drone, naraka hot a growl under the anvils, naraka cold the throat drone, deva a beating
 * bell pair). It is a drone, not a beat: the generated music beds carry the rhythm, and a synthesised drum not locked
 * to their tempo would fight them.
 * @type {Record<string, AmbienceParams & { combat?: { gain: number, drones: Drone[], beds: Bed[] } }>}
 */
const AMBIENCE = {
  hub: { id: 'hub', gain: 0.5, drones: [
    // singing-bowl drone: a low fundamental with a slowly beating inharmonic partial
    { freq: 98, wave: 'sine', g: 0.16, lfo: { rate: 0.07, depth: 0.25 } },
    { freq: 98.6, wave: 'sine', g: 0.1 },
    { freq: 265.6, wave: 'sine', g: 0.04, lfo: { rate: 0.11, depth: 0.5 } },
  ], beds: [{ color: 'pink', g: 0.05, filter: { type: 'lowpass', f0: 600, q: 0.5 }, lfo: { rate: 0.05, depth: 0.4 } }],
  sprinkles: [{ sfx: 'drip', perSec: 0.35, gain: 0.5 }, { sfx: 'crackle', perSec: 1.2, gain: 0.35 }, { sfx: 'murmur', perSec: 0.12, gain: 0.3 }, { sfx: 'bowl_far', perSec: 0.03, gain: 0.35 }] },
  preta: { id: 'preta', gain: 0.5, drones: [
    { freq: 73.4, wave: 'triangle', g: 0.1, filter: { type: 'lowpass', f0: 300, q: 0.7 } },
    { freq: 110, wave: 'sine', g: 0.05, lfo: { rate: 0.09, depth: 0.6 } },
  ], beds: [{ color: 'pink', g: 0.06, filter: { type: 'bandpass', f0: 420, q: 0.9 }, lfo: { rate: 0.17, depth: 0.5 } }],
  sprinkles: [{ sfx: 'crackle', perSec: 0.8, gain: 0.3 }, { sfx: 'murmur', perSec: 0.3, gain: 0.22 }, { sfx: 'clapper', perSec: 0.18, gain: 0.25 }, { sfx: 'chain_clink', perSec: 0.05, gain: 0.2 }],
  combat: { gain: 0.5, drones: [{ freq: 146.83, wave: 'sawtooth', g: 0.05, filter: { type: 'bandpass', f0: 900, q: 5 }, lfo: { rate: 5.5, depth: 0.15 } }, { freq: 73.4, wave: 'sawtooth', g: 0.05, filter: { type: 'lowpass', f0: 260, q: 1.5 } }], beds: [{ color: 'brown', g: 0.05, filter: { type: 'lowpass', f0: 180, q: 1 }, lfo: { rate: 1.2, depth: 0.8 } }] } },
  naraka_hot: { id: 'naraka_hot', gain: 0.5, drones: [
    { freq: 55, wave: 'sawtooth', g: 0.08, filter: { type: 'lowpass', f0: 220, q: 1.5 }, lfo: { rate: 0.13, depth: 0.3 } },
    { freq: 82.4, wave: 'sawtooth', g: 0.04, filter: { type: 'lowpass', f0: 260, q: 1 } },
  ], beds: [{ color: 'brown', g: 0.09, filter: { type: 'lowpass', f0: 500, q: 0.6 }, lfo: { rate: 0.3, depth: 0.35 } }],
  sprinkles: [{ sfx: 'crackle', perSec: 3, gain: 0.45 }, { sfx: 'ember_pop', perSec: 1.5, gain: 0.35 }, { sfx: 'anvil_far', perSec: 0.1, gain: 0.3 }, { sfx: 'chain_clink', perSec: 0.12, gain: 0.25 }],
  combat: { gain: 0.5, drones: [{ freq: 41.2, wave: 'sawtooth', g: 0.08, filter: { type: 'lowpass', f0: 200, q: 2 }, lfo: { rate: 2, depth: 0.4 } }, { freq: 110, wave: 'sawtooth', g: 0.03, filter: { type: 'bandpass', f0: 500, q: 3 } }], beds: [] } },
  naraka_cold: { id: 'naraka_cold', gain: 0.5, drones: [{ freq: 61.7, wave: 'sine', g: 0.05 }],
    beds: [{ color: 'white', g: 0.05, filter: { type: 'bandpass', f0: 900, q: 2.2 }, lfo: { rate: 0.06, depth: 0.7 } },
      { color: 'pink', g: 0.04, filter: { type: 'highpass', f0: 2500, q: 0.6 }, lfo: { rate: 0.09, depth: 0.6 } }],
    sprinkles: [{ sfx: 'drip', perSec: 0.1, gain: 0.3 }, { sfx: 'ice_creak', perSec: 0.15, gain: 0.35 }, { sfx: 'wind_gust', perSec: 0.07, gain: 0.35 }, { sfx: 'bell_far', perSec: 0.02, gain: 0.3 }],
    combat: { gain: 0.5, drones: [{ freq: 61.7, wave: 'sawtooth', g: 0.07, filter: { type: 'bandpass', f0: 420, q: 6 }, lfo: { rate: 0.4, depth: 0.3 } }, { freq: 123.4, wave: 'sawtooth', g: 0.03, filter: { type: 'bandpass', f0: 700, q: 8 } }], beds: [] } },
  deva: { id: 'deva', gain: 0.45, drones: [
    { freq: 261.6, wave: 'sine', g: 0.05, lfo: { rate: 0.21, depth: 0.2 } },
    { freq: 392.0, wave: 'sine', g: 0.035, detune: 6, lfo: { rate: 0.13, depth: 0.3 } },
    { freq: 523.3, wave: 'triangle', g: 0.02, detune: -8 },
  ], beds: [{ color: 'pink', g: 0.03, filter: { type: 'highpass', f0: 1800, q: 0.5 } }],
  sprinkles: [{ sfx: 'pickup', perSec: 0.08, gain: 0.15 }, { sfx: 'bird', perSec: 0.2, gain: 0.25 }, { sfx: 'chime_far', perSec: 0.08, gain: 0.25 }],
  combat: { gain: 0.45, drones: [{ freq: 523.25, wave: 'sine', g: 0.03 }, { freq: 527.5, wave: 'sine', g: 0.03 }, { freq: 130.81, wave: 'triangle', g: 0.05, lfo: { rate: 3, depth: 0.3 } }], beds: [] } },
  wheel: { id: 'wheel', gain: 0.5, drones: [
    { freq: 65.4, wave: 'sine', g: 0.12 }, { freq: 98, wave: 'sine', g: 0.06 }, { freq: 130.8, wave: 'triangle', g: 0.03, lfo: { rate: 0.05, depth: 0.5 } },
  ], beds: [{ color: 'brown', g: 0.05, filter: { type: 'lowpass', f0: 300, q: 0.5 } }], sprinkles: [{ sfx: 'bowl_far', perSec: 0.05, gain: 0.3 }] },
  boss: { id: 'boss', gain: 0.45, drones: [{ freq: 49, wave: 'sawtooth', g: 0.06, filter: { type: 'lowpass', f0: 180, q: 1.2 }, lfo: { rate: 0.1, depth: 0.3 } }, { freq: 73.4, wave: 'sine', g: 0.05 }],
    beds: [{ color: 'brown', g: 0.06, filter: { type: 'lowpass', f0: 400, q: 0.6 }, lfo: { rate: 0.2, depth: 0.4 } }], sprinkles: [] },
  dive: { id: 'dive', gain: 0.5, drones: [{ freq: 55, wave: 'sine', g: 0.06 }],
    beds: [{ color: 'pink', g: 0.12, filter: { type: 'bandpass', f0: 700, q: 1.4 }, lfo: { rate: 0.25, depth: 0.5 } }, { color: 'white', g: 0.04, filter: { type: 'highpass', f0: 3000, q: 0.6 }, lfo: { rate: 0.4, depth: 0.6 } }],
    sprinkles: [{ sfx: 'wind_gust', perSec: 0.2, gain: 0.3 }] },
  title: { id: 'title', gain: 0.4, drones: [{ freq: 98, wave: 'sine', g: 0.1, lfo: { rate: 0.05, depth: 0.3 } }, { freq: 146.8, wave: 'sine', g: 0.03 }],
    beds: [{ color: 'pink', g: 0.035, filter: { type: 'lowpass', f0: 500, q: 0.5 } }], sprinkles: [{ sfx: 'drip', perSec: 0.2, gain: 0.35 }] },
  silence: { id: 'silence', gain: 0, drones: [], beds: [], sprinkles: [] },
};
export const AMBIENCE_IDS = Object.freeze(Object.keys(AMBIENCE));
/** Map a realm / palette set to its ambience bed. */
export const AMBIENCE_FOR_REALM = Object.freeze({ hub: 'hub', preta: 'preta', naraka: 'naraka_hot', naraka_hot: 'naraka_hot', naraka_cold: 'naraka_cold', deva: 'deva', wheel: 'wheel', knot: 'wheel', final: 'wheel' });

/** @param {string} id @returns {AmbienceParams} */
export function ambienceParams(id) {
  const a = AMBIENCE[id];
  if (!a) throw new Error(`unknown ambience '${id}' (have ${AMBIENCE_IDS.join(' ')})`);
  return JSON.parse(JSON.stringify(a));
}
