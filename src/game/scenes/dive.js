// The dive (day 1, the Wheel Well; WORLD_BIBLE §3 "A run", §4 Descent Gate): the soul steps
// through the waterfall and falls for two seconds past silhouettes of all three realms, the clear
// light dawns, the soul blacks out, and it wakes in the first realm (day 2).
//
//   0..120   the fall: three realm bands rush up past the soul (dive_art.js), wind streaks, the
//            heart-light's glow round it
//   66..120  the clear light dawns from below: a pearl dither rising to a full field
//   120..150 the light holds at pure white (the one place besides the 2 f hit flash and the
//            ending where #ffffff is allowed: DESIGN_LOCK reserved_hues.pure_white)
//   150..172 blackout: the white breaks up into ink, then the flow lands in the first room
// With Flashes set to Reduced (Options) the light stops at a half-tone pearl veil: no white field.
// R4-fix (fresh-observer): at the default setting the light now holds at a 13/16 pearl dither over the dark with a
// 4/16 sprinkle of white (PEARL_CAP, WHITE_CAP), never a solid pearl or #ffffff frame: the first version read as a
// large screen flash (mean frame luma about 250; now about 200).
//
// Driven by the sim tick; drawn in the HUD list with ui + hero ramp colours only.
//
// Owner: SHELL.

import { rampAt } from '../../engine/art/palette.js';
import { rand01 } from '../../engine/core/rng.js';
import { paintDiveBand, paintVeilTile, DIVE_REALMS, BAND_H } from './dive_art.js';
import { paintSoul, SOUL_ANCHOR } from './title_art.js';
import { paintHeartGlow } from '../hud/hud_art.js';

export const DIVE_FALL = 120, DIVE_DAWN = 66, DIVE_HOLD = 30, DIVE_DARK = 22;
export const DIVE_TICKS = DIVE_FALL + DIVE_HOLD + DIVE_DARK;
const WHITE = 0xffffff;
/** the clear light's white veil level at full flashes (16 = a solid white frame). NOT LOCKED. */
export const WHITE_CAP = 4, PEARL_CAP = 13;
const ZERO = Object.freeze({ x: 0, y: 0 });

/**
 * @param {import('./play.js').ShellCtx & { flowGo: (ev: string, opts?: any) => boolean, hud: any }} sh
 */
export function createDiveScene(sh) {
  const { renderer, loop, ui } = sh;
  const hud = renderer.hud, atlas = renderer.atlas;
  const pearl = rampAt('ui.pickup_pearl', 1), white = rampAt('ui.hit_flash', 0), ink = rampAt('ui.panel_ink', 0), streak = rampAt('ui.panel_ink', 3), streakHi = rampAt('ui.panel_text', 0);
  /** @type {any} */ let art = null;
  let t = 0, landed = false, opts = /** @type {Record<string, any>} */ ({});
  const state = /** @type {any} */ ({ hp: 100, maxHp: 100, fading: 0, embers: 3, emberMax: 3, emberT: 0, masks: ['ox', null], activeMask: 0, swapCd: 0, swapCdMax: 300, joss: 0, day: 1, place: 'THE WHEEL WELL', affliction: null, afflictionValue: 0, mode: 'dive', beads: 0 });

  function bake() {
    if (art) return art;
    const add = (k, b) => atlas.add(`dive.${k}`, b, 'static');
    art = {
      bands: DIVE_REALMS.map((r) => add(`band.${r}`, paintDiveBand(r))),
      soul: [0, 1, 2].map((f) => add(`soul.${f}`, paintSoul(f, 'up'))),
      glow: [22, 24].map((r) => add(`glow.${r}`, paintHeartGlow(r))),
      pearl: Array.from({ length: 16 }, (_, L) => (L ? add(`pearl.${L}`, paintVeilTile(pearl, L)) : null)),
      white: Array.from({ length: 16 }, (_, L) => (L ? add(`white.${L}`, paintVeilTile(white, L)) : null)),
      ink: Array.from({ length: 16 }, (_, L) => (L ? add(`ink.${L}`, paintVeilTile(ink, L)) : null)),
    };
    return art;
  }
  /** fill a horizontal band of the screen with a veil level 0..16 of one colour */
  function veil(tiles, solid, level, y0, y1) {
    if (level <= 0) return;
    y0 = Math.max(0, y0 & ~3); y1 = Math.min(360, y1);
    if (y1 <= y0) return;
    if (level >= 16) { hud.rect(0, y0, 640, y1 - y0, solid); return; }
    // whole 64 px tiles; the last row of tiles may hang below y1 (it is covered by the next band or the screen edge)
    for (let y = y0; y < y1; y += 64) for (let x = 0; x < 640; x += 64) hud.sprite(tiles[level], x, y, false, WHITE);
  }

  const scene = {
    name: 'dive',
    /** @param {Record<string, any>} [o] */
    enter(o = {}) {
      bake();
      opts = o; t = 0; landed = false;
      renderer.setRoom([]);
      renderer.setSun(null);
      if (sh.run) { state.hp = sh.run.hp; state.maxHp = sh.run.maxHp; state.embers = sh.run.embers; state.emberMax = sh.run.emberMax; }
      sh.audio.ambience('silence');
      sh.audio.music(null, { fade: 0.4 });
      sh.audio.sfx('whoosh');
      loop.resetAccumulator();
    },
    exit() {},
    update() {
      t++;
      if (t === DIVE_DAWN) sh.audio.sfx('bell');
      if (t >= DIVE_TICKS && !landed && !sh.manager.busy()) { landed = sh.onLand(opts) !== false; }
    },
    frozen() {},
    /** @param {number} _alpha */
    draw(_alpha) {
      const A = bake(), U = ui.UIC;
      const reduced = sh.settings.flashes === false;
      renderer.beginFrame(ZERO, loop.tick);
      hud.rect(0, 0, 640, 360, ink);
      // the three realms rush up past the soul, one after another, overlapping a little
      for (let i = 0; i < A.bands.length; i++) {
        const t0 = 4 + i * 34, y = 360 - Math.round((t - t0) * 12.5);
        if (y < 360 && y > -BAND_H) hud.sprite(A.bands[i], 0, y, false, WHITE);
      }
      // wind: thin streaks torn upward, seeded per column, two speeds
      for (let i = 0; i < 46; i++) {
        const x = 8 + i * 14 + Math.floor(rand01(901, i, 0) * 9), sp = 9 + (i % 4) * 4, len = 10 + (i % 5) * 7;
        const y = 380 - ((t * sp + Math.floor(rand01(902, i, 0) * 500)) % 520);
        if (Math.abs(x - 320) < 26) continue;
        hud.rect(x, y, 1, len, (i % 3) ? streak : streakHi);
      }
      // the soul, held in the middle of the screen, sinking a little as it falls; its scarf torn upward
      const sy = 150 + Math.round(Math.min(t, DIVE_FALL) * 0.22) + (((t >> 2) & 1) ? 1 : 0);
      const soul = A.soul[((t / 5) | 0) % 3];
      // its heart-light: the one thing it carries down
      const g = A.glow[(t >> 3) & 1];
      hud.sprite(g, 320 - (g.w >> 1), sy + 28 - (g.h >> 1), false, WHITE);
      if (t < DIVE_FALL + DIVE_HOLD) hud.sprite(soul, 320 - SOUL_ANCHOR.x, sy, false, WHITE);
      // the clear light: dawning from below, then everywhere
      if (t >= DIVE_DAWN) {
        const k = Math.min(1, (t - DIVE_DAWN) / (DIVE_FALL - DIVE_DAWN));
        const cap = reduced ? 8 : PEARL_CAP;
        // a front climbing the screen: three dithered steps at its edge, full strength under it
        const front = Math.round(360 - k * (360 + 84));
        for (let s = 0; s < 3; s++) veil(A.pearl, pearl, Math.round((cap * (s + 1)) / 4), front + s * 28, front + (s + 1) * 28);
        veil(A.pearl, pearl, cap, front + 84, 360);
        if (!reduced && t >= DIVE_FALL - 12) {
          const w = Math.min(WHITE_CAP, Math.round(((t - (DIVE_FALL - 12)) / 12) * WHITE_CAP));
          veil(A.white, white, w, 0, 360);
        }
      }
      // blackout: the light breaks up into ink
      if (t >= DIVE_FALL + DIVE_HOLD) {
        const k = Math.min(16, Math.round(((t - DIVE_FALL - DIVE_HOLD) / (DIVE_DARK - 6)) * 16));
        veil(A.ink, ink, k, 0, 360);
      }
      if (t < DIVE_DAWN + 20) {
        sh.hud.drawVitals(state, t);
        ui.print('DAY 1', 320, 300, 'display', 0, -1, -1, 1, -1, 'gold');
        ui.print('THE WHEEL WELL', 320, 316, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
      }
    },
    info: () => ({ realm: 'wheel', room: null, dive: { t, phase: t < DIVE_DAWN ? 'fall' : t < DIVE_FALL ? 'dawn' : t < DIVE_FALL + DIVE_HOLD ? 'light' : 'dark', reduced: sh.settings.flashes === false } }),
  };
  return scene;
}
