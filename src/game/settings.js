// Player settings (ARCHITECTURE §7.3): volumes, scale, quality, accessibility (screen shake,
// flashes, steady telegraphs) and key/pad bindings. Stored apart from the save (so "forget
// everything" keeps them), versioned, sanitised on load like the save.
//
// applySettings() pushes them into the live systems: input.bind/bindPad, audio.setVolume, and
// returns the renderer options (scale, quality) for the boot path: the renderer takes those at
// creation (main.js, INTEGRATOR) and has no runtime setter yet (contract request R3 SHELL).
//
// The gamepad has no `interact` binding in core: SHELL picks d-pad up (12), the platformer
// convention ("press up to talk"); it also stays bound to `up`, which only aims/looks.
//
// Owner: SHELL. DOM-free (storage injected; defaults to save.js's defaultStorage()).

import { defaultStorage } from './save.js';

export const SETTINGS_VERSION = 1;
export const SETTINGS_KEY = 'fortynine.settings';
export const SHAKE_LEVELS = Object.freeze([0, 0.5, 1]);          // off, low, full
export const SCALES = Object.freeze([0, 1, 2, 3, 4, 5, 6]);      // 0 = auto (largest whole number)
export const QUALITIES = Object.freeze(['auto', 'low', 'med', 'high']);
export const PAD_INTERACT = Object.freeze([12]);

/**
 * @typedef {Object} Settings
 * @property {number} v
 * @property {{ master: number, music: number, sfx: number, ui: number, ambience: number }} volumes  0..1
 * @property {number} scale  0 auto, else 1..6
 * @property {'auto'|'low'|'med'|'high'} quality
 * @property {number} screenShake  0 | 0.5 | 1
 * @property {boolean} flashes  false = reduced flashes
 * @property {boolean} steadyTelegraphs  steady glow instead of a 4 f pulse
 * @property {{ keys: Record<string, string[]>, pad: Record<string, number[]> }} bindings  overrides only
 */

/** @returns {Settings} */
export function defaultSettings() {
  return {
    v: SETTINGS_VERSION,
    volumes: { master: 0.8, music: 0.7, sfx: 0.9, ui: 0.8, ambience: 0.7 },
    scale: 0, quality: 'auto', screenShake: 1, flashes: true, steadyTelegraphs: false,
    bindings: { keys: {}, pad: { interact: [...PAD_INTERACT] } },
  };
}

const vol = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.max(0, Math.min(1, v)) * 100) / 100 : d);

/** @param {any} o @returns {Settings} */
export function sanitizeSettings(o) {
  const d = defaultSettings();
  if (!o || typeof o !== 'object') return d;
  for (const k of Object.keys(d.volumes)) d.volumes[k] = vol(o.volumes?.[k], d.volumes[k]);
  if (SCALES.includes(o.scale)) d.scale = o.scale;
  if (QUALITIES.includes(o.quality)) d.quality = o.quality;
  if (SHAKE_LEVELS.includes(o.screenShake)) d.screenShake = o.screenShake;
  if (typeof o.flashes === 'boolean') d.flashes = o.flashes;
  if (typeof o.steadyTelegraphs === 'boolean') d.steadyTelegraphs = o.steadyTelegraphs;
  const b = o.bindings;
  if (b && typeof b === 'object') {
    if (b.keys && typeof b.keys === 'object') for (const [a, codes] of Object.entries(b.keys)) if (Array.isArray(codes) && codes.every((c) => typeof c === 'string' && c.length < 32)) d.bindings.keys[a] = codes.slice(0, 4);
    if (b.pad && typeof b.pad === 'object') for (const [a, btns] of Object.entries(b.pad)) if (Array.isArray(btns) && btns.every((n) => Number.isInteger(n) && n >= 0 && n < 32)) d.bindings.pad[a] = btns.slice(0, 4);
  }
  return d;
}

/**
 * @param {{ storage?: ReturnType<typeof defaultStorage>, key?: string }} [opts]
 */
export function createSettingsStore(opts = {}) {
  let storage = opts.storage ?? null;
  const key = opts.key ?? SETTINGS_KEY;
  const st = () => (storage ??= defaultStorage());
  return {
    /** @returns {Settings} never null: defaults on a missing or corrupt blob */
    load() {
      try {
        const raw = st().getItem(key);
        if (!raw) return defaultSettings();
        const o = JSON.parse(raw);
        if (!o || o.v !== SETTINGS_VERSION) return defaultSettings();
        return sanitizeSettings(o);
      } catch { return defaultSettings(); }
    },
    /** @param {Settings} s */
    save(s) { try { st().setItem(key, JSON.stringify(sanitizeSettings(s))); return true; } catch { return false; } },
  };
}

/**
 * Push settings into live systems. Unknown actions in the bindings are ignored.
 * @param {Settings} s
 * @param {{ input?: any, audio?: any }} sys
 * @returns {{ scale: number, quality: string }} renderer options for the boot path
 */
export function applySettings(s, sys) {
  if (sys.audio) for (const [b, v] of Object.entries(s.volumes)) sys.audio.setVolume(b, v);
  if (sys.input) {
    const known = new Set(sys.input.ACTIONS ?? []);
    for (const [a, codes] of Object.entries(s.bindings.keys)) if (known.has(a)) sys.input.bind(a, codes);
    for (const [a, btns] of Object.entries(s.bindings.pad)) if (known.has(a)) sys.input.bindPad(a, btns);
  }
  return { scale: s.scale, quality: s.quality === 'auto' ? 'med' : s.quality };
}
