// R5 SFX families: every game event's sound as synth recipes (D9: SFX are synthesised in code).
// The R4 recipes in synth.js stay as they are; this module adds the R5 id list published in
// docs/contract-requests.md ("R5 · AUDIO DIRECTOR -> EVERY builder"): weapons, impacts, statuses,
// masks and skills, boons, doors and run beats, pickups and shop, nine enemies, four bosses,
// realm afflictions, hub and NPC voices, UI, flow, and the one-shots the ambience beds sprinkle.
//
// Built from a few GESTURES (pluck, chime, whoosh, thud, click, growl, chord) parameterised per
// family member, so a family shares a grammar and each member keeps its own timbre:
//   - every enemy and boss has a VOICE (base pitch, wave, noise colour and band, FM ratio, growl)
//     and its tell / attack / hurt / die are the same four gestures in that voice;
//   - WORLD_BIBLE §11: a freed enemy's death RESOLVES TO A MAJOR INTERVAL (root then major third,
//     ratio 5/4, on a clean triangle) -- tools/checks/audio.mjs measures the two partials;
//   - every telegraph is short and starts at t0 = 0 (it sounds on the telegraph's first frame).
// Recipe shape and the kit helpers (k.v, k.pick, k.tone, k.noise, k.fm) are synth.js's; layer
// gains are kept so the summed gain stays under 1.45 (synth.js validateParams caps 1.6 after
// the +-5 % per-play gain variation).
//
// Owner: AUDIO (R5; src/engine/audio/** is the audio director's this round). DOM-free (data + pure functions).

const MAJ3 = 1.25;            // just major third (5:4)
const FIFTH = 1.5;

// ---- gestures (each returns an array of layers; the recipes concatenate them) --------------------
/** @param {any} k */
const G = (k) => ({
  pluck: (f, wave, d, g, t0 = 0, cut = 0) => [k.tone(wave, f, f * 0.995, d, t0, 0.002, d, g, cut ? { filter: { type: 'lowpass', f0: cut, f1: Math.max(120, cut * 0.25), q: 1.2 } } : {})],
  chime: (f, d, g, t0 = 0, ratios = [1, 2.76, 5.4]) => ratios.map((r, i) => k.tone('sine', f * r, f * r, 0, t0, 0.002, d / (1 + i * 0.7), g / (1 + i * 1.4))),
  whoosh: (f0, f1, d, g, color = 'pink', q = 1.4, t0 = 0, a = 0.02) => [k.noise(color, t0, a, d, g, { type: 'bandpass', f0, f1, q })],
  thud: (f, d, g, t0 = 0) => [k.tone('sine', f, Math.max(26, f * 0.45), d * 0.8, t0, 0.002, d, g), k.noise('brown', t0, 0.002, d * 0.6, g * 0.6, { type: 'lowpass', f0: f * 8, f1: f * 2, q: 0.8 })],
  click: (fc, d, g, t0 = 0, q = 3) => [k.noise('white', t0, 0.001, d, g, { type: 'bandpass', f0: fc, q })],
  growl: (f, d, g, rate, t0 = 0, wave = 'sawtooth') => [k.tone(wave, f, f * 0.92, d, t0, 0.02, d, g, { vib: { rate, depth: 0.06 }, filter: { type: 'lowpass', f0: f * 6, f1: f * 3, q: 2 } })],
  sweep: (wave, f0, f1, d, g, t0 = 0, filt) => [k.tone(wave, f0, f1, d, t0, 0.004, d, g, filt ? { filter: filt } : {})],
  chord: (root, ratios, d, g, t0 = 0, wave = 'triangle', stagger = 0) => ratios.map((r, i) => k.tone(wave, root * r, root * r, 0, t0 + i * stagger, 0.004, d, g / (1 + i * 0.35))),
  fmBell: (f, ratio, d, g, t0 = 0, i0 = 500) => [k.fm(f, f, ratio, i0, 20, t0, 0.002, d, g)],
});

// ---- voices: enemies (DESIGN_LOCK enemy ids) and bosses --------------------------------------------
/**
 * @typedef {{ f: number, wave: 'sine'|'triangle'|'square'|'sawtooth', nc: 'white'|'pink'|'brown', nf: number, q: number,
 *   fmr: number, growl: number, rise: number, res: number }} Voice
 * f: base pitch, nc/nf/q: noise colour / band centre / Q, fmr: FM ratio of the body (0 = none), growl: vibrato rate on the
 * tell (0 = none), rise: how far the tell glides up, res: the root the death resolves on (the freed soul's chord)
 */
/** @type {Record<string, Voice>} */
export const ENEMY_VOICES = Object.freeze({
  // realm I, preta: thin hungry throats, papery wings, bone beads
  needle_neck: { f: 260, wave: 'sawtooth', nc: 'pink', nf: 900, q: 4, fmr: 0, growl: 0, rise: 1.9, res: 392 },
  lantern_moth: { f: 1250, wave: 'sine', nc: 'white', nf: 4200, q: 0.9, fmr: 0, growl: 0, rise: 1.4, res: 587.33 },
  bone_broker: { f: 520, wave: 'triangle', nc: 'white', nf: 2600, q: 3, fmr: 3.1, growl: 0, rise: 1.3, res: 349.23 },
  // realm II, naraka: horn and bone, taut lines, cold petals
  ox_skull_warden: { f: 82, wave: 'sawtooth', nc: 'pink', nf: 700, q: 1.2, fmr: 1.41, growl: 23, rise: 1.25, res: 196 },
  linewright: { f: 330, wave: 'square', nc: 'white', nf: 5500, q: 8, fmr: 1.01, growl: 0, rise: 2.4, res: 293.66 },
  lotus_penitent: { f: 880, wave: 'sine', nc: 'pink', nf: 6000, q: 1.6, fmr: 2.76, growl: 0, rise: 1.5, res: 523.25 },
  // realm III, deva: gilt metal, pure rings, a swarm of small bells
  gilded_sentinel: { f: 147, wave: 'triangle', nc: 'pink', nf: 1500, q: 2.5, fmr: 1.73, growl: 0, rise: 1.33, res: 220 },
  halo_singer: { f: 660, wave: 'sine', nc: 'white', nf: 8000, q: 0.8, fmr: 2.0, growl: 6, rise: 1.5, res: 440 },
  garland_swarm: { f: 1600, wave: 'triangle', nc: 'pink', nf: 2400, q: 5, fmr: 3.9, growl: 13, rise: 1.2, res: 659.25 },
});
/** @type {Record<string, Voice>} */
export const BOSS_VOICES = Object.freeze({
  mother: { f: 55, wave: 'sawtooth', nc: 'brown', nf: 160, q: 1, fmr: 2.71, growl: 17, rise: 1.5, res: 130.81 },   // Mother of Hunger
  coil: { f: 73.4, wave: 'sawtooth', nc: 'white', nf: 5000, q: 0.8, fmr: 1.5, growl: 31, rise: 1.6, res: 146.83 }, // the Divided Coil
  moha: { f: 98, wave: 'triangle', nc: 'pink', nf: 700, q: 1.5, fmr: 2.0, growl: 4, rise: 1.2, res: 164.81 },      // Moha, the sleeping sovereign
  knot: { f: 65.4, wave: 'sine', nc: 'pink', nf: 1200, q: 0.7, fmr: 3.5, growl: 0, rise: 1.5, res: 98 },          // the Knot
});

/** the four gestures of a voice: tell (rises from t0 = 0), attack, hurt, die (falls, then resolves to a major third) */
function voiceSet(V, big) {
  const S = big ? 1.6 : 1;   // bosses last longer
  /** @type {Record<string, (k: any) => any>} */
  const out = {};
  out.tell = (k) => { const g = G(k); return { layers: [
    ...(V.growl ? g.growl(V.f * 0.9, 0.24 * S, 0.22, V.growl, 0, V.wave === 'sine' ? 'triangle' : V.wave)
      : g.sweep(V.wave, V.f, V.f * V.rise, 0.2 * S, 0.2, 0, { type: 'bandpass', f0: Math.min(9000, V.f * 3), q: 2 })),
    ...g.whoosh(V.nf * 0.6, Math.min(12000, V.nf * 1.4), 0.18 * S, 0.18, V.nc, V.q, 0, 0.01),
    ...g.sweep('sine', Math.min(5000, V.f * 2), Math.min(9000, V.f * 2 * V.rise), 0.16 * S, 0.08, 0.02),
  ] }; };
  out.attack = (k) => { const g = G(k); return { layers: [
    ...g.whoosh(Math.min(9000, V.nf * 1.6), Math.max(80, V.nf * 0.35), k.v(0.12, 0.16) * S, 0.42, V.nc, 1.3),
    ...(V.fmr ? g.fmBell(V.f * 1.1, V.fmr, 0.12 * S, 0.16, 0.05, 340) : g.sweep(V.wave, V.f * 1.4, V.f * 0.7, 0.12 * S, 0.12, 0.05, { type: 'lowpass', f0: Math.min(8000, V.f * 6), q: 1 })),
    ...g.thud(Math.max(40, Math.min(200, V.f * 0.7)), 0.14 * S, 0.3, 0.06),
  ] }; };
  out.hurt = (k) => { const g = G(k); return { layers: [
    ...g.sweep(V.wave === 'sine' ? 'triangle' : V.wave, V.f * 1.3, V.f * 0.75, 0.12 * S, 0.18, 0, { type: 'lowpass', f0: Math.min(9000, V.f * 5), q: 2 }),
    ...g.click(Math.min(9000, V.nf), 0.05, 0.28, 0, Math.max(0.8, V.q)),
    ...(V.fmr ? g.fmBell(V.f * 2, V.fmr, 0.08, 0.08, 0, 260) : []),
  ] }; };
  out.die = (k) => { const g = G(k); const r = V.res; return { dur: 1.3 * S, layers: [
    ...g.sweep(V.wave === 'sine' ? 'triangle' : V.wave, V.f * 1.2, V.f * 0.5, 0.22 * S, 0.18, 0, { type: 'lowpass', f0: Math.min(9000, V.f * 5), f1: Math.max(100, V.f), q: 1.5 }),
    ...g.whoosh(V.nf, Math.max(100, V.nf * 0.4), 0.2 * S, 0.22, V.nc, 1),
    // the freed soul: root then the major third above it, held (WORLD_BIBLE §11)
    k.tone('triangle', r, r, 0, 0.16 * S, 0.01, 0.7 * S, 0.2),
    k.tone('triangle', r * MAJ3, r * MAJ3, 0, 0.3 * S, 0.01, 0.75 * S, 0.17),
    k.tone('sine', r * 2, r * 2, 0, 0.3 * S, 0.01, 0.5 * S, 0.04),
  ] }; };
  return out;
}

// ---- the family table ------------------------------------------------------------------------------
/** @returns {Record<string, (k: any) => { layers: any[], dur?: number, bus?: 'sfx'|'ui' }>} */
export function familyRecipes() {
  /** @type {Record<string, (k: any) => any>} */
  const R = {};
  const add = (id, fn) => { if (R[id]) throw new Error(`sfx family: duplicate id '${id}'`); R[id] = fn; };

  // -- movement ----------------------------------------------------------------------------------------
  add('wall_slide', (k) => ({ layers: [k.noise('white', 0, 0.03, k.v(0.22, 0.28), 0.22, { type: 'bandpass', f0: k.v(2200, 2800), f1: 1800, q: 3 }), k.noise('brown', 0, 0.03, 0.2, 0.18, { type: 'lowpass', f0: 500, q: 0.7 })] }));
  add('wall_jump', (k) => { const g = G(k); return { layers: [...g.click(k.v(1600, 2000), 0.03, 0.3), k.tone('triangle', k.v(250, 280), k.v(600, 680), 0.09, 0.01, 0.004, 0.12, 0.3), ...g.whoosh(1500, 3500, 0.08, 0.14, 'white', 1.2, 0.01)] }; });
  add('mantle', (k) => { const g = G(k); return { layers: [...g.click(k.v(900, 1200), 0.04, 0.26, 0, 2), ...g.whoosh(500, 1400, 0.14, 0.2, 'pink', 1.2, 0.04), ...g.thud(120, 0.08, 0.22, 0.12)] }; });
  add('drop', (k) => { const g = G(k); return { layers: [...g.whoosh(2400, 800, 0.12, 0.22, 'pink', 1.5), k.tone('triangle', 420, 260, 0.1, 0, 0.004, 0.1, 0.12)] }; });
  add('step_ash', (k) => ({ layers: [k.noise('pink', 0, 0.004, k.v(0.05, 0.07), 0.3, { type: 'lowpass', f0: k.v(900, 1300), f1: 400, q: 0.7 }), k.noise('white', 0.005, 0.002, 0.02, 0.08, { type: 'highpass', f0: 5000, q: 0.7 })] }));
  add('step_ice', (k) => ({ layers: [k.noise('white', 0, 0.001, k.v(0.02, 0.03), 0.28, { type: 'bandpass', f0: k.v(4200, 5200), q: 4 }), k.tone('sine', k.v(2400, 2800), k.v(2300, 2700), 0.04, 0, 0.001, 0.05, 0.08)] }));
  add('step_gilt', (k) => { const g = G(k); return { layers: [...g.fmBell(k.v(900, 1050), 3.1, 0.06, 0.12, 0, 260), ...g.click(k.v(2800, 3400), 0.02, 0.16)] }; });
  add('step_bone', (k) => ({ layers: [k.fm(k.v(600, 720), 560, 3.5, 280, 20, 0, 0.001, 0.035, 0.18), k.fm(k.v(800, 900), 760, 3.5, 240, 20, 0.03, 0.001, 0.03, 0.12), k.noise('white', 0, 0.001, 0.02, 0.12, { type: 'bandpass', f0: 2600, q: 3 })] }));

  // -- weapons: Ferry Pole (wood, iron ferrule), Sickle-Moons (thin thrown steel), Millstone (stone weight), Kite-Line (cord) --
  add('pole_light', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(1700, 2000), k.v(700, 900), k.v(0.1, 0.12), 0.48, 'white', 2), ...g.sweep('triangle', 210, 160, 0.06, 0.1, 0.02)] }; });
  add('pole_heavy', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(1100, 1300), k.v(260, 320), k.v(0.2, 0.24), 0.55, 'pink', 1.6), ...g.sweep('sawtooth', 180, 70, 0.2, 0.12, 0, { type: 'lowpass', f0: 900, q: 1 }), ...g.thud(70, 0.12, 0.2, 0.14)] }; });
  add('pole_special', (k) => { const g = G(k); return { layers: [...g.whoosh(600, 3600, 0.26, 0.42, 'pink', 1.8), ...g.chime(k.pick([392, 440]), 0.5, 0.16, 0.12), ...g.thud(90, 0.12, 0.22, 0.2)] }; });
  add('pole_vault', (k) => { const g = G(k); return { layers: [...g.click(700, 0.04, 0.3, 0, 2), ...g.thud(110, 0.08, 0.22), ...g.whoosh(800, 3000, 0.22, 0.34, 'pink', 1.5, 0.04)] }; });
  add('pole_plunge', (k) => { const g = G(k); return { layers: [...g.whoosh(3800, 700, 0.24, 0.45, 'white', 1.6), k.tone('sawtooth', 300, 90, 0.22, 0, 0.01, 0.22, 0.08, { filter: { type: 'lowpass', f0: 1200, q: 1 } })] }; });
  add('sickle_light', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(3400, 3900), k.v(1800, 2100), k.v(0.07, 0.09), 0.42, 'white', 3), k.tone('sine', k.v(3100, 3300), 2900, 0.06, 0, 0.002, 0.08, 0.06)] }; });
  add('sickle_heavy', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(2600, 2900), k.v(800, 950), 0.16, 0.5, 'white', 2.4), ...g.fmBell(k.v(1800, 2000), 1.41, 0.18, 0.1, 0.04, 380)] }; });
  add('sickle_special', (k) => { const g = G(k); return { layers: [...g.whoosh(1200, 5200, 0.2, 0.36, 'white', 2.2), ...g.whoosh(5200, 1200, 0.2, 0.3, 'white', 2.2, 0.18), ...g.fmBell(2200, 1.41, 0.3, 0.08, 0.05, 300)] }; });
  add('sickle_throw', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(2400, 2700), k.v(4200, 4600), 0.18, 0.36, 'white', 4), k.tone('sine', 2600, 3400, 0.18, 0, 0.004, 0.18, 0.06)] }; });
  add('sickle_return', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(4400, 4800), k.v(2300, 2600), 0.18, 0.32, 'white', 4), ...g.click(3600, 0.03, 0.2, 0.18, 4)] }; });
  add('millstone_light', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(500, 600), k.v(200, 240), 0.18, 0.5, 'brown', 1.2), ...g.sweep('triangle', 95, 70, 0.16, 0.18, 0.02)] }; });
  add('millstone_heavy', (k) => { const g = G(k); return { layers: [...g.whoosh(k.v(380, 440), 120, 0.3, 0.55, 'brown', 1), ...g.sweep('sawtooth', 75, 45, 0.3, 0.12, 0, { type: 'lowpass', f0: 400, q: 1.2 }), ...g.thud(55, 0.2, 0.3, 0.2)] }; });
  add('millstone_special', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.whoosh(200, 700, 0.4, 0.4, 'brown', 1), ...g.growl(62, 0.6, 0.14, 9, 0, 'sawtooth'), ...g.thud(48, 0.28, 0.36, 0.3)] }; });
  add('millstone_slam', (k) => { const g = G(k); return { dur: 0.8, layers: [...g.thud(k.v(46, 52), 0.36, 0.5), ...g.click(1400, 0.06, 0.3, 0, 1.2), k.noise('brown', 0.02, 0.01, 0.5, 0.3, { type: 'lowpass', f0: 1600, f1: 200, q: 0.7 })] }; });
  add('millstone_wave', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.whoosh(150, 1800, 0.6, 0.4, 'brown', 0.9), ...g.sweep('sine', 60, 110, 0.5, 0.2, 0)] }; });
  add('kite_light', (k) => { const g = G(k); return { layers: [k.tone('triangle', k.v(700, 780), k.v(500, 560), 0.06, 0, 0.002, 0.08, 0.18), ...g.whoosh(k.v(3000, 3400), 1600, 0.09, 0.3, 'white', 2.6)] }; });
  add('kite_heavy', (k) => { const g = G(k); return { layers: [k.tone('triangle', k.v(520, 580), 300, 0.12, 0, 0.002, 0.16, 0.2), ...g.whoosh(2400, 900, 0.18, 0.4, 'white', 2), ...g.click(1800, 0.04, 0.22, 0.12)] }; });
  add('kite_special', (k) => { const g = G(k); return { layers: [...g.whoosh(700, 2600, 0.4, 0.3, 'pink', 1.2), ...g.chord(440, [1, MAJ3, FIFTH], 0.5, 0.14, 0.1, 'sine', 0.06)] }; });
  add('kite_lash', (k) => { const g = G(k); return { layers: [...g.whoosh(5000, 2000, 0.06, 0.4, 'white', 3), ...g.click(4200, 0.02, 0.4, 0.05, 2), k.tone('square', 900, 400, 0.05, 0.05, 0.001, 0.05, 0.06, { filter: { type: 'lowpass', f0: 2500, q: 1 } })] }; });

  // -- impacts --------------------------------------------------------------------------------------------
  add('hit_block', (k) => { const g = G(k); return { layers: [...g.fmBell(k.v(520, 600), 1.41, 0.16, 0.24, 0, 700), ...g.click(3200, 0.03, 0.4, 0, 2), ...g.thud(140, 0.06, 0.2)] }; });
  add('hit_crit', (k) => { const g = G(k); return { layers: [k.noise('brown', 0, 0.002, 0.12, 0.6, { type: 'lowpass', f0: 1500, f1: 300, q: 1.2 }), ...g.sweep('sine', 160, 60, 0.08, 0.36, 0), k.tone('square', k.v(1900, 2100), k.v(2600, 2800), 0.05, 0.01, 0.002, 0.12, 0.08, { filter: { type: 'bandpass', f0: 2600, q: 3 } }), ...g.click(5000, 0.02, 0.2)] }; });
  add('hit_bone', (k) => ({ layers: [k.fm(k.v(500, 560), 470, 3.5, 600, 30, 0, 0.001, 0.08, 0.3), k.fm(k.v(720, 800), 700, 3.5, 500, 30, 0.025, 0.001, 0.06, 0.22), k.noise('white', 0, 0.001, 0.03, 0.28, { type: 'bandpass', f0: 1900, q: 2.5 })] }));
  add('hit_metal', (k) => { const g = G(k); return { layers: [...g.fmBell(k.v(780, 880), 2.41, 0.4, 0.28, 0, 900), ...g.click(4200, 0.03, 0.34), ...g.thud(160, 0.05, 0.16)] }; });
  add('hit_ice', (k) => { const g = G(k); return { layers: [...g.click(k.v(5200, 6000), 0.05, 0.4, 0, 2.5), ...g.chime(k.v(1800, 2100), 0.3, 0.16, 0, [1, 2.3, 3.9]), k.noise('pink', 0.01, 0.002, 0.12, 0.16, { type: 'highpass', f0: 3000, q: 0.7 })] }; });

  // -- player -------------------------------------------------------------------------------------------
  add('heal', (k) => { const g = G(k); const b = k.pick([329.63, 349.23]); return { layers: [...g.chord(b, [1, MAJ3, FIFTH, 2], 0.7, 0.16, 0, 'triangle', 0.07), ...g.whoosh(300, 2400, 0.5, 0.12, 'pink', 0.8)] }; });
  add('ember_ready', (k) => { const g = G(k); return { layers: [k.tone('triangle', 523.25, 783.99, 0.1, 0, 0.003, 0.25, 0.22), ...g.click(6000, 0.015, 0.08, 0.02, 1)] }; });
  add('fading_warn', (k) => ({ layers: [k.tone('sine', 220, 196, 0.4, 0, 0.05, 0.5, 0.22, { vib: { rate: 5, depth: 0.02 } }), k.tone('sine', 233.08, 207.65, 0.4, 0, 0.05, 0.5, 0.12)] }));
  add('heartbeat', (k) => ({ layers: [
    k.tone('sine', k.v(62, 64), 44, 0.07, 0, 0.004, 0.1, 0.55), k.noise('brown', 0, 0.003, 0.05, 0.25, { type: 'lowpass', f0: 260, q: 0.7 }),
    k.tone('sine', k.v(56, 58), 40, 0.07, 0.2, 0.004, 0.12, 0.4),
  ] }));

  // -- statuses: burn (fire), chill (ice), resonance (bell), mark (a sharp tick), weight (pressing down) --
  const STATUS = { burn: { f: 180, c: 'pink', nf: 2400 }, chill: { f: 1800, c: 'white', nf: 6000 }, resonance: { f: 523.25, c: 'white', nf: 3000 }, mark: { f: 1400, c: 'white', nf: 4500 }, weight: { f: 70, c: 'brown', nf: 300 } };
  for (const [s, P] of Object.entries(STATUS)) {
    add(`${s}_apply`, (k) => { const g = G(k); return { layers: s === 'resonance' ? [...g.chime(P.f, 0.9, 0.24)] : s === 'mark' ? [...g.click(P.nf, 0.03, 0.4, 0, 3), k.tone('square', P.f, P.f * 1.5, 0.04, 0.02, 0.002, 0.06, 0.08, { filter: { type: 'lowpass', f0: 4000, q: 1 } })]
      : s === 'weight' ? [...g.thud(P.f, 0.26, 0.42), ...g.sweep('sawtooth', 110, 55, 0.3, 0.1, 0, { type: 'lowpass', f0: 300, q: 1 })]
      : s === 'burn' ? [...g.whoosh(600, P.nf, 0.3, 0.36, P.c, 0.9, 0, 0.04), k.noise('white', 0.04, 0.001, 0.02, 0.1, { type: 'highpass', f0: 5000, q: 0.7 }), ...g.sweep('sawtooth', P.f, P.f * 1.4, 0.2, 0.06, 0, { type: 'lowpass', f0: 800, q: 1 })]
      : [...g.whoosh(P.nf, 2500, 0.3, 0.28, P.c, 2), ...g.chime(P.f, 0.4, 0.12, 0.02, [1, 2.3])] }; });
    add(`${s}_tick`, (k) => { const g = G(k); return { layers: s === 'resonance' ? [...g.chime(P.f * 2, 0.3, 0.12)] : s === 'mark' ? [...g.click(P.nf, 0.015, 0.22)]
      : s === 'weight' ? [...g.thud(P.f * 0.9, 0.12, 0.22)] : s === 'burn' ? [k.noise('white', 0, 0.001, k.v(0.01, 0.02), 0.2, { type: 'highpass', f0: k.v(3000, 5000), q: 0.8 }), k.noise('pink', 0, 0.01, 0.08, 0.14, { type: 'bandpass', f0: 1200, q: 1 })]
      : [...g.click(P.nf, 0.02, 0.2, 0, 4), k.tone('sine', P.f * 1.3, P.f * 1.3, 0, 0, 0.002, 0.12, 0.06)] }; });
    add(`${s}_end`, (k) => { const g = G(k); return { layers: s === 'burn' ? [...g.whoosh(1600, 300, 0.3, 0.2, 'pink', 1), k.noise('white', 0, 0.05, 0.25, 0.08, { type: 'highpass', f0: 3500, q: 0.7 })]
      : s === 'weight' ? [...g.sweep('sine', 70, 110, 0.25, 0.22, 0), ...g.whoosh(300, 900, 0.2, 0.12, 'brown', 1)]
      : [...g.sweep('sine', P.f, P.f * 0.75, 0.3, 0.12, 0), ...g.whoosh(P.nf, P.nf * 0.4, 0.2, 0.1, P.c, 1.5)] }; });
  }
  // R5 systems (src/game/systems/runtime.js): fire meets ice (steam), a lamp-oil Union blast
  add('steam', (k) => ({ layers: [k.noise('white', 0, 0.02, k.v(0.35, 0.45), 0.3, { type: 'highpass', f0: k.v(3500, 4500), q: 0.7 }), k.noise('pink', 0, 0.05, 0.3, 0.18, { type: 'bandpass', f0: 1800, f1: 900, q: 1.2 }), k.noise('white', 0.01, 0.001, 0.02, 0.12, { type: 'bandpass', f0: 6000, q: 2 })] }));
  add('lamp_oil', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.thud(k.v(70, 80), 0.3, 0.42), ...g.whoosh(250, 3200, 0.5, 0.4, 'pink', 0.8, 0, 0.01), k.noise('white', 0.05, 0.001, 0.03, 0.12, { type: 'highpass', f0: 4500, q: 0.7 })] }; });
  add('freeze', (k) => { const g = G(k); return { dur: 0.7, layers: [...g.whoosh(1500, 7000, 0.3, 0.3, 'white', 2.5), ...g.chime(k.v(1500, 1700), 0.5, 0.18, 0.2, [1, 2.3, 3.9]), ...g.click(6500, 0.03, 0.24, 0.26)] }; });
  add('shatter', (k) => { const g = G(k); return { layers: [...g.click(5200, 0.12, 0.42, 0, 1.2), ...g.chime(k.v(2200, 2600), 0.3, 0.12, 0.01, [1, 1.7, 2.9]), k.noise('white', 0.04, 0.002, 0.2, 0.18, { type: 'highpass', f0: 4000, q: 0.7 })] }; });
  add('chime', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.chime(k.pick([659.25, 698.46, 783.99]), 1.2, 0.26)] }; });
  add('mark_jump', (k) => { const g = G(k); return { layers: [...g.click(4800, 0.02, 0.3), k.tone('square', 1200, 2400, 0.06, 0, 0.002, 0.08, 0.1, { filter: { type: 'lowpass', f0: 5000, q: 1 } }), ...g.click(4800, 0.02, 0.24, 0.07)] }; });
  add('grounded', (k) => { const g = G(k); return { layers: [...g.thud(60, 0.3, 0.46), ...g.whoosh(700, 160, 0.3, 0.24, 'brown', 1)] }; });

  // -- masks and skills ---------------------------------------------------------------------------------
  add('mask_swap', (k) => { const g = G(k); return { layers: [...g.whoosh(900, 3400, 0.12, 0.3, 'pink', 1.6), ...g.click(2200, 0.03, 0.26, 0.1, 2), k.tone('triangle', 392, 587.33, 0.1, 0.1, 0.003, 0.2, 0.14)] }; });
  add('mask_pickup', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.chord(293.66, [1, MAJ3, FIFTH, 2], 0.9, 0.18, 0, 'triangle', 0.09), ...g.whoosh(400, 3000, 0.6, 0.1, 'pink', 0.8)] }; });
  const MASKS = {
    ox: (k) => { const g = G(k); return { layers: [...g.growl(73, 0.4, 0.26, 21, 0, 'sawtooth'), ...g.thud(60, 0.2, 0.24, 0.06)] }; },
    lamp: (k) => { const g = G(k); return { layers: [...g.pluck(440, 'triangle', 0.5, 0.26, 0, 3000), ...g.whoosh(400, 1400, 0.4, 0.16, 'pink', 0.9)] }; },
    monkey: (k) => ({ layers: [0, 0.05, 0.1, 0.15].map((t, i) => k.tone('square', 900 + i * 120, 1300 + i * 140, 0.04, t, 0.002, 0.04, 0.09, { filter: { type: 'bandpass', f0: 1400, q: 3 } })) }),
    hawk: (k) => { const g = G(k); return { layers: [...g.sweep('sawtooth', 2400, 1500, 0.32, 0.12, 0, { type: 'bandpass', f0: 2200, q: 4 }), ...g.whoosh(3000, 1500, 0.3, 0.16, 'white', 2)] }; },
    lotus: (k) => { const g = G(k); return { dur: 1.2, layers: [...g.chime(523.25, 1.0, 0.18, 0, [1, 2.0, 3.01]), ...g.chime(659.25, 0.9, 0.12, 0.12, [1, 2.0])] }; },
    fisher: (k) => ({ layers: [k.tone('sine', 300, 900, 0.06, 0, 0.002, 0.08, 0.26), k.noise('white', 0, 0.003, 0.12, 0.16, { type: 'bandpass', f0: 1100, f1: 2600, q: 1.4 }), k.tone('triangle', 196, 196, 0, 0.12, 0.004, 0.3, 0.12)] }),
  };
  for (const [m, fn] of Object.entries(MASKS)) add(`mask_${m}`, fn);
  add('skill_gore', (k) => { const g = G(k); return { layers: [...g.whoosh(200, 1200, 0.34, 0.4, 'brown', 0.9), ...g.growl(65, 0.32, 0.18, 21), ...g.thud(55, 0.2, 0.34, 0.28)] }; });
  add('skill_wayside_lamp', (k) => { const g = G(k); return { dur: 1, layers: [...g.thud(110, 0.1, 0.24), ...g.pluck(392, 'triangle', 0.7, 0.22, 0.08, 2500), ...g.whoosh(250, 1600, 0.5, 0.2, 'pink', 0.8, 0.06)] }; });
  add('skill_mimic', (k) => ({ layers: [k.fm(700, 1400, 1.5, 900, 40, 0, 0.002, 0.16, 0.2), k.fm(1050, 520, 1.5, 700, 40, 0.14, 0.002, 0.16, 0.18), k.noise('pink', 0, 0.01, 0.25, 0.12, { type: 'bandpass', f0: 1800, q: 2 })] }));
  add('skill_stoop', (k) => { const g = G(k); return { layers: [...g.sweep('sine', 3200, 600, 0.3, 0.14, 0), ...g.whoosh(5000, 900, 0.3, 0.34, 'white', 1.6), ...g.thud(90, 0.14, 0.3, 0.3)] }; });
  add('skill_closed_lotus', (k) => { const g = G(k); return { dur: 1.2, layers: [k.noise('pink', 0, 0.4, 0.06, 0.2, { type: 'bandpass', f0: 600, f1: 2400, q: 1.2 }), ...g.chime(587.33, 1.0, 0.2, 0.42, [1, 2.0, 3.01])] }; });
  add('skill_gaff', (k) => { const g = G(k); return { layers: [...g.whoosh(4400, 1800, 0.1, 0.34, 'white', 2.5), ...g.click(1400, 0.04, 0.3, 0.1, 1.6), ...g.thud(130, 0.1, 0.22, 0.1)] }; });
  add('skill_ready', (k) => { const g = G(k); return { layers: [...g.chime(k.pick([783.99, 880]), 0.4, 0.2, 0, [1, 2.0])] }; });
  add('skill_denied', (k) => ({ layers: [k.tone('square', 180, 160, 0.1, 0, 0.003, 0.12, 0.12, { filter: { type: 'lowpass', f0: 900, q: 1 } }), k.tone('square', 170, 150, 0.1, 0.13, 0.003, 0.12, 0.1, { filter: { type: 'lowpass', f0: 900, q: 1 } })] }));
  add('lotus_open', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.whoosh(2400, 500, 0.4, 0.16, 'pink', 1), ...g.chord(523.25, [1, MAJ3, FIFTH], 1.1, 0.18, 0.08, 'sine', 0.1)] }; });

  // -- boons: the Five Lights ----------------------------------------------------------------------------
  add('boon_offer', (k) => { const g = G(k); return { dur: 1.3, layers: [...g.chord(392, [1, MAJ3, FIFTH, 2, 2.5], 0.9, 0.17, 0, 'sine', 0.08), ...g.whoosh(800, 5000, 0.8, 0.1, 'white', 0.8)] }; });
  add('boon_pick', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.chord(523.25, [1, MAJ3, FIFTH], 0.9, 0.24, 0, 'triangle'), ...g.chime(1046.5, 0.8, 0.1, 0.05)] }; });
  add('boon_reroll', (k) => ({ layers: [0, 0.06, 0.12, 0.18, 0.24].map((t, i) => k.tone('triangle', 600 + ((i * 7) % 5) * 90, 600 + ((i * 7) % 5) * 90, 0, t, 0.002, 0.05, 0.12)) }));
  add('boon_union', (k) => { const g = G(k); return { dur: 1.6, layers: [...g.chord(349.23, [1, MAJ3], 0.6, 0.18, 0, 'triangle'), ...g.chord(440, [1, MAJ3, FIFTH], 1.0, 0.18, 0.4, 'sine', 0.05), ...g.whoosh(300, 4000, 0.9, 0.1, 'pink', 0.8)] }; });
  const LIGHTS = {
    fire: (k) => { const g = G(k); return { layers: [...g.whoosh(400, 3000, 0.4, 0.3, 'pink', 0.9), ...g.chord(293.66, [1, FIFTH], 0.6, 0.16, 0.05, 'sawtooth'), k.noise('white', 0.1, 0.001, 0.02, 0.1, { type: 'highpass', f0: 5000, q: 0.7 })] }; },
    water: (k) => { const g = G(k); return { layers: [k.tone('sine', 400, 1100, 0.08, 0, 0.002, 0.1, 0.22), ...g.whoosh(800, 2400, 0.4, 0.18, 'white', 1.2, 0.05), ...g.chord(392, [1, MAJ3], 0.6, 0.14, 0.1, 'sine')] }; },
    wind: (k) => { const g = G(k); return { layers: [...g.whoosh(600, 4500, 0.6, 0.34, 'white', 2.5), ...g.sweep('sine', 880, 1320, 0.5, 0.08, 0.1)] }; },
    sky: (k) => { const g = G(k); return { dur: 1.3, layers: [...g.chime(1174.66, 1.1, 0.2, 0, [1, 2.0, 3.0]), ...g.chord(587.33, [1, FIFTH], 0.9, 0.12, 0.05, 'sine')] }; },
    earth: (k) => { const g = G(k); return { layers: [...g.thud(65, 0.36, 0.42), ...g.chord(130.81, [1, FIFTH], 0.6, 0.18, 0.04, 'triangle')] }; },
  };
  for (const [l, fn] of Object.entries(LIGHTS)) add(`boon_${l}`, fn);

  // -- doors and run beats --------------------------------------------------------------------------------
  add('door_shut', (k) => { const g = G(k); return { layers: [...g.thud(k.v(70, 80), 0.3, 0.46), ...g.click(900, 0.06, 0.24, 0.02, 1.5), k.noise('brown', 0, 0.01, 0.3, 0.2, { type: 'lowpass', f0: 600, q: 1 })] }; });
  add('door_locked', (k) => { const g = G(k); return { layers: [...g.fmBell(330, 1.41, 0.12, 0.2, 0, 400), ...g.fmBell(300, 1.41, 0.12, 0.18, 0.12, 400), ...g.click(1600, 0.04, 0.2)] }; });
  add('door_bright', (k) => { const g = G(k); return { dur: 1.3, layers: [...g.chord(440, [1, MAJ3, FIFTH], 1.0, 0.2, 0, 'sine', 0.06), ...g.whoosh(1200, 6000, 0.8, 0.1, 'white', 0.8)] }; });
  add('door_dull', (k) => ({ dur: 1.2, layers: [k.tone('triangle', 220, 208, 0.8, 0, 0.01, 0.9, 0.22), k.tone('triangle', 261.63, 247, 0.8, 0.02, 0.01, 0.9, 0.16), k.noise('brown', 0, 0.05, 0.5, 0.12, { type: 'lowpass', f0: 500, q: 0.7 })] }));
  add('gate_descend', (k) => { const g = G(k); return { dur: 2.2, layers: [...g.chime(98, 2.0, 0.3, 0, [1, 2.71, 5.2]), ...g.whoosh(1600, 150, 1.6, 0.26, 'pink', 1), ...g.sweep('sine', 196, 98, 1.6, 0.12, 0.1)] }; });
  add('wave_spawn', (k) => { const g = G(k); return { layers: [...g.growl(110, 0.3, 0.2, 9, 0, 'sawtooth'), ...g.whoosh(300, 2400, 0.3, 0.24, 'pink', 1.2), ...g.click(3000, 0.03, 0.14, 0.28)] }; });
  add('room_clear', (k) => { const g = G(k); return { dur: 2.2, layers: [...g.chord(k.pick([392, 440]), [1, MAJ3, FIFTH, 2], 1.8, 0.2, 0, 'sine', 0.12), ...g.chime(196, 2.0, 0.12, 0, [1, 2.71])] }; });
  add('day_turn', (k) => { const g = G(k); return { dur: 1.6, layers: [...g.chime(k.v(146, 150), 1.5, 0.26, 0, [1, 2.71, 5.2]), ...g.whoosh(300, 1200, 0.8, 0.1, 'pink', 0.8)] }; });
  add('rest_censer', (k) => { const g = G(k); return { dur: 1.8, layers: [...g.whoosh(200, 900, 1.2, 0.2, 'pink', 0.7, 0, 0.3), ...g.chord(293.66, [1, MAJ3, FIFTH], 1.4, 0.18, 0.2, 'sine', 0.15), ...g.click(2600, 0.02, 0.1, 0.05)] }; });

  // -- pickups and the shop ------------------------------------------------------------------------------
  const PICK = { joss: [880, 'triangle', [1, FIFTH]], merit: [659.25, 'sine', [1, MAJ3, FIFTH]], beads: [1046.5, 'triangle', [1, 1.122, 1.26]], incense: [392, 'sine', [1, FIFTH]], keepsake: [523.25, 'triangle', [1, MAJ3, 2]], heal: [329.63, 'sine', [1, MAJ3, FIFTH, 2]], ember: [698.46, 'sawtooth', [1, FIFTH]], mask: [293.66, 'triangle', [1, MAJ3, FIFTH]], boon: [440, 'sine', [1, MAJ3, FIFTH, 2]] };
  for (const [p, [f, w, ratios]] of Object.entries(PICK)) {
    add(`pickup_${p}`, (k) => { const g = G(k); return { layers: [
      ...g.chord(f, ratios, p === 'beads' ? 0.12 : 0.28, w === 'sawtooth' ? 0.12 : 0.22, 0, w === 'sawtooth' ? 'triangle' : w, 0.05),
      ...(p === 'joss' ? g.fmBell(1760, 2.76, 0.18, 0.08, 0.02, 300) : p === 'incense' ? g.whoosh(400, 1400, 0.3, 0.12, 'pink', 0.8) : p === 'ember' ? g.whoosh(800, 3000, 0.2, 0.14, 'pink', 1) : []),
    ] }; });
  }
  add('joss_steal', (k) => { const g = G(k); return { layers: [...g.fmBell(1650, 2.76, 0.1, 0.16, 0, 400), k.tone('triangle', 880, 523.25, 0.12, 0.06, 0.002, 0.14, 0.16), ...g.whoosh(3000, 1200, 0.12, 0.14, 'white', 2, 0.04)] }; });
  add('joss_drop', (k) => ({ layers: [0, 0.07, 0.12].map((t, i) => k.fm(1900 - i * 160, 1880 - i * 160, 2.76, 400, 20, t, 0.001, 0.08, 0.12)) }));
  add('shop_buy', (k) => { const g = G(k); return { layers: [...g.fmBell(1320, 2.76, 0.2, 0.16, 0, 400), ...g.fmBell(1760, 2.76, 0.2, 0.14, 0.06, 400), ...g.chord(523.25, [1, MAJ3, FIFTH], 0.4, 0.14, 0.1, 'triangle')] }; });
  add('shop_denied', (k) => ({ layers: [k.tone('triangle', 330, 262, 0.15, 0, 0.003, 0.18, 0.2), k.tone('triangle', 311, 247, 0.15, 0.02, 0.003, 0.18, 0.1)] }));

  // -- enemies: four gestures per voice + the signatures and the generic ids -----------------------------
  for (const [e, V] of Object.entries(ENEMY_VOICES)) {
    const S = voiceSet(V, false);
    add(`${e}_tell`, S.tell); add(`${e}_attack`, S.attack); add(`${e}_hurt`, S.hurt); add(`${e}_die`, S.die);
  }
  add('enemy_die', (k) => { const r = k.pick([392, 440]); return { dur: 1.1, layers: [
    k.tone('square', k.v(340, 380), 150, 0.14, 0, 0.003, 0.14, 0.12, { filter: { type: 'lowpass', f0: 1800, q: 2 } }),
    k.noise('pink', 0, 0.002, 0.1, 0.26, { type: 'bandpass', f0: 900, q: 1.5 }),
    k.tone('triangle', r, r, 0, 0.14, 0.01, 0.7, 0.2), k.tone('triangle', r * MAJ3, r * MAJ3, 0, 0.26, 0.01, 0.7, 0.17),
  ] }; });
  add('elite_spawn', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.growl(92, 0.8, 0.22, 7), ...g.whoosh(200, 3000, 0.7, 0.22, 'pink', 1), ...g.fmBell(184, 1.41, 0.8, 0.12, 0.1, 400)] }; });
  add('elite_die', (k) => { const g = G(k); return { dur: 1.6, layers: [...g.whoosh(3000, 200, 0.5, 0.3, 'pink', 1), k.tone('triangle', 261.63, 261.63, 0, 0.2, 0.01, 1.1, 0.2), k.tone('triangle', 327.03, 327.03, 0, 0.36, 0.01, 1.1, 0.17), k.tone('triangle', 392.44, 392.44, 0, 0.52, 0.01, 1.0, 0.13)] }; });
  add('ox_wall_stun', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.thud(52, 0.32, 0.48), ...g.fmBell(180, 1.41, 0.5, 0.16, 0.02, 600), ...g.click(1200, 0.06, 0.22, 0, 1.2)] }; });
  add('line_snap', (k) => { const g = G(k); return { layers: [...g.click(3800, 0.02, 0.42, 0, 2), k.tone('triangle', k.v(620, 700), 180, 0.12, 0, 0.001, 0.16, 0.2)] }; });
  add('line_cut', (k) => { const g = G(k); return { layers: [...g.whoosh(5000, 2600, 0.06, 0.36, 'white', 3), k.tone('square', 990, 990, 0, 0.03, 0.001, 0.2, 0.08, { filter: { type: 'bandpass', f0: 1000, q: 8 } }), ...g.click(2200, 0.02, 0.24, 0.03)] }; });
  add('ice_bloom', (k) => { const g = G(k); return { dur: 1, layers: [...g.whoosh(2000, 7000, 0.4, 0.22, 'white', 2), ...g.chime(1396.9, 0.7, 0.18, 0.15, [1, 2.3, 3.9])] }; });
  add('parry_clang', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.fmBell(k.v(620, 700), 2.41, 0.7, 0.3, 0, 1200), ...g.click(4800, 0.03, 0.3)] }; });
  add('song_ring', (k) => ({ dur: 1.2, layers: [k.tone('sine', 880, 880, 0, 0, 0.08, 1.0, 0.16, { vib: { rate: 6, depth: 0.01 } }), k.tone('sine', 1320, 1320, 0, 0.05, 0.08, 0.9, 0.1, { vib: { rate: 6.5, depth: 0.01 } }), k.tone('sine', 1760, 1760, 0, 0.1, 0.08, 0.7, 0.06)] }));
  add('petal_scatter', (k) => ({ layers: [0, 0.04, 0.09, 0.15, 0.2].map((t, i) => k.noise('white', t, 0.003, 0.05, 0.1, { type: 'bandpass', f0: 3000 + i * 500, q: 2 })) }));

  // -- bosses -------------------------------------------------------------------------------------------------
  for (const [b, V] of Object.entries(BOSS_VOICES)) {
    const S = voiceSet(V, true);
    add(`${b}_tell`, S.tell); add(`${b}_attack`, S.attack); add(`${b}_hurt`, S.hurt); add(`${b}_die`, S.die);
    add(`${b}_phase`, (k) => { const g = G(k); return { dur: 2.2, layers: [...g.growl(V.f, 1.2, 0.24, V.growl || 5, 0, V.wave === 'sine' ? 'triangle' : V.wave), ...g.whoosh(200, 3000, 1.0, 0.22, V.nc, 1), ...g.chime(V.f * 2, 1.8, 0.16, 0.2, [1, 2.71])] }; });
  }
  add('boss_intro', (k) => { const g = G(k); return { dur: 3, layers: [...g.chime(65.4, 2.8, 0.3, 0, [1, 2.71, 5.2]), ...g.whoosh(120, 2400, 2.0, 0.22, 'brown', 0.8, 0, 0.6), ...g.sweep('sawtooth', 55, 65, 2.0, 0.08, 0.2, { type: 'lowpass', f0: 400, q: 1 })] }; });
  add('boss_phase', (k) => { const g = G(k); return { dur: 1.8, layers: [...g.thud(48, 0.5, 0.4), ...g.chime(98, 1.6, 0.22, 0.05, [1, 2.71]), ...g.whoosh(200, 2400, 0.8, 0.16, 'pink', 1, 0.05)] }; });
  add('boss_die', (k) => { const g = G(k); return { dur: 3.2, layers: [...g.whoosh(4000, 120, 1.4, 0.3, 'pink', 0.9), ...g.chord(130.81, [1, MAJ3, FIFTH, 2], 2.6, 0.22, 0.4, 'triangle', 0.25)] }; });
  // Mother of Hunger
  add('mother_hand_slam', (k) => { const g = G(k); return { dur: 0.9, layers: [...g.thud(44, 0.4, 0.55), ...g.whoosh(900, 200, 0.4, 0.26, 'brown', 1), ...g.fmBell(210, 2.71, 0.5, 0.1, 0.02, 500)] }; });
  add('mother_gulp', (k) => ({ dur: 0.9, layers: [k.tone('sine', 140, 60, 0.4, 0, 0.02, 0.5, 0.4), k.noise('brown', 0, 0.05, 0.5, 0.3, { type: 'lowpass', f0: 700, f1: 150, q: 2 }), k.tone('sine', 90, 70, 0.2, 0.4, 0.01, 0.3, 0.2)] }));
  add('mother_coin_rain', (k) => ({ dur: 1.1, layers: [0, 0.08, 0.15, 0.27, 0.33, 0.46, 0.55].map((t, i) => k.fm(1500 + ((i * 5) % 7) * 70, 1480 + ((i * 5) % 7) * 70, 2.76, 400, 20, t, 0.001, 0.12, 0.1)) }));
  add('mother_bell_drop', (k) => { const g = G(k); return { dur: 2.5, layers: [...g.sweep('sine', 900, 300, 0.4, 0.08, 0), ...g.fmBell(165, 2.71, 2.2, 0.3, 0.4, 900), ...g.thud(55, 0.3, 0.3, 0.4)] }; });
  add('mother_furnace_arc', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.whoosh(300, 2600, 0.9, 0.42, 'pink', 0.8, 0, 0.08), ...g.growl(82, 0.9, 0.12, 13)] }; });
  add('mother_gorge', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.growl(55, 1.2, 0.3, 17, 0, 'sawtooth'), k.noise('brown', 0.1, 0.1, 1.0, 0.3, { type: 'lowpass', f0: 500, f1: 120, q: 2 })] }; });
  add('mother_bites', (k) => ({ layers: [0, 0.12, 0.24].map((t) => k.tone('sawtooth', 220, 110, 0.06, t, 0.002, 0.07, 0.16, { filter: { type: 'lowpass', f0: 1200, q: 3 } })) }));
  // the Divided Coil (hot half and cold half of one snake)
  add('coil_breach', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.whoosh(200, 1800, 0.9, 0.44, 'brown', 0.9, 0, 0.2), ...g.thud(50, 0.3, 0.36, 0.25)] }; });
  add('coil_tail_sweep', (k) => { const g = G(k); return { layers: [...g.whoosh(400, 3200, 0.5, 0.48, 'pink', 1.2), ...g.whoosh(3200, 600, 0.4, 0.2, 'white', 1.2, 0.3)] }; });
  add('coil_grudge', (k) => { const g = G(k); return { dur: 1, layers: [...g.growl(73.4, 0.8, 0.26, 31, 0, 'sawtooth'), ...g.whoosh(5000, 3000, 0.6, 0.18, 'white', 0.8)] }; });
  add('coil_ice_spit', (k) => { const g = G(k); return { layers: [...g.whoosh(6000, 2000, 0.2, 0.34, 'white', 2), ...g.chime(1760, 0.4, 0.14, 0.08, [1, 2.3])] }; });
  add('coil_shed', (k) => { const g = G(k); return { dur: 1.2, layers: [k.noise('white', 0, 0.1, 0.9, 0.24, { type: 'bandpass', f0: 2000, f1: 600, q: 1.5 }), ...g.sweep('sine', 300, 120, 0.9, 0.16, 0.1)] }; });
  // Moha, the sleeping sovereign
  add('moha_dreams', (k) => { const g = G(k); return { dur: 1.8, layers: [...g.chord(523.25, [1, 1.122, 1.26, 1.5], 1.4, 0.16, 0, 'sine', 0.18), k.tone('sine', 1046.5, 1000, 1.2, 0.1, 0.2, 1.2, 0.06, { vib: { rate: 3, depth: 0.02 } })] }; });
  add('moha_snore', (k) => ({ dur: 1.6, layers: [k.noise('brown', 0, 0.5, 0.8, 0.36, { type: 'bandpass', f0: 220, f1: 140, q: 3 }), k.tone('sawtooth', 70, 62, 1.0, 0, 0.4, 0.9, 0.08, { vib: { rate: 28, depth: 0.05 }, filter: { type: 'lowpass', f0: 400, q: 2 } })] }));
  add('moha_orb', (k) => { const g = G(k); return { dur: 1, layers: [...g.fmBell(784, 2.0, 0.8, 0.2, 0, 300), ...g.whoosh(800, 3000, 0.5, 0.12, 'pink', 1)] }; });
  add('moha_charge', (k) => { const g = G(k); return { dur: 1, layers: [...g.growl(98, 0.8, 0.24, 9, 0, 'triangle'), ...g.whoosh(150, 1400, 0.8, 0.36, 'brown', 1, 0, 0.1)] }; });
  add('moha_hunt', (k) => ({ layers: [0, 0.18, 0.36].map((t) => k.noise('pink', t, 0.01, 0.12, 0.2, { type: 'bandpass', f0: 500, q: 3 })) }));
  // the Knot (day 49): all three realms at once, six spokes
  add('knot_poisons', (k) => { const g = G(k); return { dur: 1.6, layers: [...g.sweep('sawtooth', 260, 520, 1.2, 0.08, 0, { type: 'bandpass', f0: 900, q: 4 }), ...g.growl(82, 1.2, 0.14, 23), ...g.chime(1046.5, 1.2, 0.1, 0.1, [1, 2.76])] }; });
  add('knot_spoke_slam', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.thud(42, 0.5, 0.56), ...g.fmBell(130.81, 2.76, 1.0, 0.16, 0.02, 900), ...g.click(900, 0.08, 0.2, 0, 1)] }; });
  add('knot_pull', (k) => { const g = G(k); return { dur: 1.6, layers: [k.noise('pink', 0, 1.0, 0.3, 0.34, { type: 'bandpass', f0: 2400, f1: 200, q: 1.2 }), ...g.sweep('sine', 260, 65, 1.2, 0.18, 0)] }; });
  add('knot_mirror', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.chime(659.25, 1.2, 0.2, 0, [1, 2.0]), ...g.chime(659.25 * 1.01, 1.2, 0.14, 0.03, [1, 2.0])] }; });
  add('knot_unknot', (k) => { const g = G(k); return { dur: 5, layers: [...g.whoosh(4000, 100, 3.0, 0.24, 'pink', 0.8), ...g.chord(98, [1, FIFTH, 2, 2.5, 3], 4.5, 0.22, 0.5, 'sine', 0.4)] }; });

  // -- realm afflictions (WORLD_BIBLE §5.2) ----------------------------------------------------------------
  add('false_joss', (k) => ({ layers: [k.fm(1760, 1500, 2.76, 400, 20, 0, 0.001, 0.2, 0.18), k.tone('sine', 880, 700, 0.3, 0.05, 0.01, 0.3, 0.1, { vib: { rate: 9, depth: 0.03 } })] }));
  add('mirage', (k) => ({ dur: 1.2, layers: [k.tone('sine', 660, 640, 0.9, 0, 0.3, 0.8, 0.14, { vib: { rate: 4, depth: 0.03 } }), k.noise('white', 0, 0.4, 0.6, 0.12, { type: 'bandpass', f0: 3000, f1: 1500, q: 3 })] }));
  add('true_water', (k) => { const g = G(k); return { dur: 1.2, layers: [k.tone('sine', 500, 1200, 0.05, 0, 0.002, 0.1, 0.22), ...g.chord(392, [1, MAJ3, FIFTH], 1.0, 0.16, 0.08, 'sine', 0.06)] }; });
  add('greed', (k) => { const g = G(k); return { layers: [...g.fmBell(1320, 2.76, 0.25, 0.14, 0, 300), ...g.growl(130, 0.4, 0.14, 11, 0.04)] }; });
  add('ire_rise', (k) => ({ layers: [k.tone('sawtooth', 110, 220, 0.4, 0, 0.05, 0.4, 0.16, { filter: { type: 'lowpass', f0: 600, f1: 2000, q: 3 } }), k.noise('pink', 0, 0.2, 0.2, 0.14, { type: 'bandpass', f0: 400, f1: 1600, q: 1.5 })] }));
  add('ire_threshold', (k) => { const g = G(k); return { dur: 1, layers: [...g.thud(50, 0.4, 0.44), ...g.growl(82, 0.6, 0.2, 19), ...g.click(2000, 0.05, 0.2)] }; });
  add('ire_revive', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.whoosh(100, 3000, 0.8, 0.34, 'pink', 0.9, 0, 0.3), ...g.sweep('sawtooth', 82, 164, 0.9, 0.1, 0, { type: 'lowpass', f0: 800, q: 2 })] }; });
  add('frost_build', (k) => ({ layers: [k.noise('white', 0, 0.2, 0.15, 0.2, { type: 'bandpass', f0: 3000, f1: 7000, q: 3 }), k.tone('sine', 1800, 2400, 0.3, 0, 0.1, 0.25, 0.06)] }));
  add('frozen', (k) => { const g = G(k); return { dur: 1, layers: [...g.click(6000, 0.08, 0.36, 0, 1.5), ...g.chime(1567.98, 0.8, 0.18, 0.02, [1, 2.3, 3.9])] }; });
  add('thaw', (k) => ({ layers: [0, 0.07, 0.15, 0.24].map((t, i) => k.tone('sine', 900 + i * 220, 1600 + i * 220, 0.04, t, 0.002, 0.06, 0.12)) }));
  add('drowsy', (k) => ({ dur: 1.4, layers: [k.tone('sine', 392, 330, 1.2, 0, 0.2, 1.1, 0.16, { vib: { rate: 2, depth: 0.02 } }), k.tone('sine', 493.88, 415, 1.2, 0.05, 0.2, 1.1, 0.1)] }));
  add('asleep', (k) => ({ dur: 1.8, layers: [k.noise('pink', 0, 0.6, 0.9, 0.22, { type: 'lowpass', f0: 500, q: 0.7 }), k.tone('sine', 196, 196, 0, 0, 0.6, 1.2, 0.14)] }));
  add('wake', (k) => { const g = G(k); return { layers: [...g.click(3000, 0.02, 0.3), k.tone('triangle', 392, 784, 0.12, 0.02, 0.003, 0.2, 0.22), ...g.whoosh(800, 3000, 0.2, 0.12, 'white', 1.2)] }; });

  // -- the hub and the NPC dialogue blips (one per speaker: pitch and timbre are the voice) ---------------
  add('lamp_relit', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.pluck(523.25, 'triangle', 0.6, 0.22, 0, 3000), ...g.pluck(659.25, 'triangle', 0.6, 0.18, 0.12, 3000), ...g.whoosh(300, 1600, 0.6, 0.12, 'pink', 0.8)] }; });
  add('link_cut', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.whoosh(5000, 1500, 0.1, 0.32, 'white', 2.5), ...g.click(2400, 0.03, 0.3, 0.06), ...g.chord(196, [1, FIFTH, 2], 1.2, 0.16, 0.15, 'sine', 0.1)] }; });
  add('vow_take', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.thud(65, 0.3, 0.4), ...g.chord(110, [1, 1.2, FIFTH], 1.0, 0.16, 0.05, 'triangle')] }; });
  add('forge_hammer', (k) => { const g = G(k); return { layers: [...g.fmBell(k.v(920, 1000), 2.41, 0.4, 0.26, 0, 900), ...g.click(3600, 0.03, 0.34), ...g.thud(120, 0.06, 0.2)] }; });
  add('boat_knock', (k) => ({ layers: [k.tone('triangle', k.v(180, 200), 160, 0.05, 0, 0.001, 0.08, 0.34), k.tone('triangle', k.v(170, 190), 150, 0.05, 0.16, 0.001, 0.08, 0.26), k.noise('pink', 0, 0.001, 0.03, 0.12, { type: 'bandpass', f0: 800, q: 3 })] }));
  add('mirror_hum', (k) => ({ dur: 1.6, layers: [k.tone('sine', 220, 220, 0, 0, 0.3, 1.2, 0.2), k.tone('sine', 220.8, 220.8, 0, 0, 0.3, 1.2, 0.16), k.tone('sine', 660, 660, 0, 0.1, 0.3, 0.9, 0.05)] }));
  const VOICES = { wen: [196, 'triangle', 900], kaal: [123, 'sawtooth', 600], tsel: [262, 'square', 1400], bo: [523, 'triangle', 2200], yid: [330, 'sine', 3000] };
  for (const [n, [f, w, cut]] of Object.entries(VOICES)) {
    add(`voice_${n}`, (k) => ({ bus: 'ui', layers: [k.tone(w, f * k.v(0.94, 1.08), f * k.v(0.9, 1.04), 0.04, 0, 0.003, 0.05, 0.16, { filter: { type: 'lowpass', f0: cut, q: 1.5 } }), ...(n === 'yid' ? [k.tone('sine', f * 2.01, f * 2, 0, 0, 0.003, 0.06, 0.06)] : [])] }));
  }

  // -- UI -----------------------------------------------------------------------------------------------------
  add('ui_open', (k) => ({ bus: 'ui', layers: [k.tone('triangle', 440, 660, 0.06, 0, 0.002, 0.1, 0.2), k.noise('pink', 0, 0.01, 0.08, 0.06, { type: 'highpass', f0: 2000, q: 0.7 })] }));
  add('ui_close', (k) => ({ bus: 'ui', layers: [k.tone('triangle', 660, 440, 0.06, 0, 0.002, 0.1, 0.2), k.noise('pink', 0, 0.01, 0.06, 0.05, { type: 'highpass', f0: 2000, q: 0.7 })] }));
  add('ui_tab', (k) => ({ bus: 'ui', layers: [k.tone('square', 880, 880, 0, 0, 0.001, 0.025, 0.08, { filter: { type: 'lowpass', f0: 2500, q: 1 } }), k.tone('square', 1320, 1320, 0, 0.03, 0.001, 0.025, 0.06, { filter: { type: 'lowpass', f0: 3000, q: 1 } })] }));
  add('ui_denied', (k) => ({ bus: 'ui', layers: [k.tone('square', 220, 196, 0.08, 0, 0.002, 0.1, 0.12, { filter: { type: 'lowpass', f0: 1000, q: 1 } }), k.tone('square', 207.65, 185, 0.08, 0.11, 0.002, 0.1, 0.1, { filter: { type: 'lowpass', f0: 1000, q: 1 } })] }));
  add('ui_card', (k) => ({ bus: 'ui', layers: [k.noise('white', 0, 0.005, 0.06, 0.2, { type: 'bandpass', f0: 3200, f1: 1600, q: 1.5 }), k.tone('triangle', 784, 784, 0, 0.03, 0.002, 0.12, 0.1)] }));
  add('ui_toast', (k) => ({ bus: 'ui', layers: [k.tone('sine', 1046.5, 1046.5, 0, 0, 0.002, 0.15, 0.14), k.tone('sine', 1318.5, 1318.5, 0, 0.07, 0.002, 0.18, 0.12)] }));
  add('ui_type', (k) => ({ bus: 'ui', layers: [k.noise('white', 0, 0.001, 0.025, 0.4, { type: 'bandpass', f0: k.v(2600, 3400), q: 1.5 }), k.tone('square', k.v(1400, 1600), 1400, 0, 0, 0.001, 0.015, 0.05, { filter: { type: 'lowpass', f0: 3000, q: 1 } })] }));

  // -- flow: title, dive, the clear light ---------------------------------------------------------------------
  add('title_start', (k) => { const g = G(k); return { dur: 3, layers: [...g.chime(146.83, 2.8, 0.3, 0, [1, 2.71, 5.2]), ...g.chord(293.66, [1, FIFTH], 2.0, 0.1, 0.3, 'sine')] }; });
  add('dive_wind', (k) => ({ dur: 2.6, layers: [k.noise('pink', 0, 0.6, 1.8, 0.4, { type: 'bandpass', f0: 300, f1: 2400, q: 1.6 }), k.noise('white', 0.4, 0.6, 1.4, 0.14, { type: 'bandpass', f0: 3000, f1: 900, q: 2.5 })] }));
  add('dive_land', (k) => { const g = G(k); return { dur: 1.2, layers: [...g.thud(48, 0.5, 0.55), ...g.whoosh(2000, 200, 0.6, 0.3, 'pink', 0.9), ...g.click(1000, 0.05, 0.18, 0, 1)] }; });
  add('clear_light', (k) => { const g = G(k); return { dur: 6, layers: [...g.chord(130.81, [1, FIFTH, 2, 3, 4], 5.5, 0.22, 0, 'sine', 0.3), ...g.whoosh(500, 8000, 4.0, 0.1, 'white', 0.6, 0, 1.0)] }; });

  // -- ambience one-shots (the beds in synth.js sprinkle these) ---------------------------------------------------
  add('murmur', (k) => ({ layers: [0, 0.12, 0.22, 0.36].map((t, i) => k.noise('pink', t, 0.02, k.v(0.06, 0.1), 0.12, { type: 'bandpass', f0: [500, 700, 600, 800][i] * k.v(0.9, 1.1), q: 6 })) }));
  add('clapper', (k) => ({ layers: [k.tone('triangle', k.v(900, 1100), 800, 0.02, 0, 0.001, 0.04, 0.26), k.noise('white', 0, 0.001, 0.02, 0.14, { type: 'bandpass', f0: 1800, q: 4 })] }));
  add('ember_pop', (k) => ({ layers: [k.noise('white', 0, 0.001, k.v(0.01, 0.025), 0.22, { type: 'bandpass', f0: k.v(1500, 3500), q: 1.5 }), k.tone('sine', k.v(300, 500), 150, 0.02, 0, 0.001, 0.03, 0.08)] }));
  add('anvil_far', (k) => { const g = G(k); return { dur: 1.4, layers: [...g.fmBell(k.v(560, 620), 2.41, 1.2, 0.16, 0, 600)] }; });
  add('ice_creak', (k) => ({ layers: [k.tone('sawtooth', k.v(140, 180), k.v(220, 260), 0.4, 0, 0.1, 0.4, 0.08, { vib: { rate: 37, depth: 0.08 }, filter: { type: 'bandpass', f0: 900, q: 5 } })] }));
  add('wind_gust', (k) => ({ dur: 2.4, layers: [k.noise('pink', 0, 0.8, 1.4, 0.36, { type: 'bandpass', f0: k.v(400, 600), f1: k.v(900, 1300), q: 2.5 })] }));
  add('bell_far', (k) => { const g = G(k); return { dur: 10, layers: [...g.chime(k.v(290, 300), 9.5, 0.2, 0, [1, 2.71, 5.2])] }; });
  add('bird', (k) => ({ layers: [0, 0.09, 0.2].map((t, i) => k.tone('sine', k.v(2600, 3000) + i * 200, k.v(3400, 3800) - i * 100, 0.05, t, 0.003, 0.05, 0.1)) }));
  add('chime_far', (k) => { const g = G(k); return { dur: 2.2, layers: [...g.chime(k.pick([1046.5, 1174.66, 1318.5]), 2.0, 0.14)] }; });
  add('chain_clink', (k) => ({ layers: [0, 0.05].map((t) => k.fm(k.v(1300, 1500), 1300, 3.4, 300, 20, t, 0.001, 0.06, 0.12)) }));
  add('bowl_far', (k) => { const g = G(k); return { dur: 6, layers: [...g.chime(k.v(130, 134), 5.5, 0.18, 0, [1, 2.71, 5.2])] }; });

  return R;
}

/** Long ids and older names published in the R5 contract entry, and literals already in the tree. */
export const FAMILY_ALIAS = Object.freeze({
  // weapon long ids
  ferry_pole_light: 'pole_light', ferry_pole_heavy: 'pole_heavy', ferry_pole_special: 'pole_special', ferry_pole_vault: 'pole_vault', ferry_pole_plunge: 'pole_plunge',
  sickle_moons_light: 'sickle_light', sickle_moons_heavy: 'sickle_heavy', sickle_moons_special: 'sickle_special', sickle_moons_throw: 'sickle_throw', sickle_moons_return: 'sickle_return',
  kite_line_light: 'kite_light', kite_line_heavy: 'kite_heavy', kite_line_special: 'kite_special', kite_line_lash: 'kite_lash',
  // hero clip events (src/game/player/hero/clips.js)
  swing: 'pole_light', swing_wind: 'pole_vault',
  // boss long ids
  ...Object.fromEntries(['tell', 'attack', 'hurt', 'phase', 'die'].flatMap((s) => [
    [`mother_of_hunger_${s}`, `mother_${s}`], [`divided_coil_${s}`, `coil_${s}`], [`moha_sleeping_sovereign_${s}`, `moha_${s}`], [`the_knot_${s}`, `knot_${s}`]])),
  // telegraph kinds the enemies emit (enemy.js startWindup sub): one voice per attack
  bite: 'preta_bite', fold: 'moth_fold', rattle: 'abacus_rattle', paw: 'ox_skull_warden_tell', raise: 'linewright_tell',
  measure: 'linewright_attack', bloom: 'lotus_penitent_tell', lastbloom: 'ice_bloom',
  // event-named aliases
  kill: 'enemy_die', freed: 'enemy_die', heal_light: 'heal', clear: 'room_clear', door_close: 'door_shut',
});
