// The realm crossing (WORLD_BIBLE §5: the run passes from one realm into the next on days 17, 33 and 49): the soul
// falls again, past ONE band of the realm it is entering (the dive's own painting, dive_art.js), the realm's name
// comes up in its light, and the flow lands in the realm's first room. Day 49 has no band: the fall ends on the
// Hub of the Wheel, a ring of lamps in the dark (the Knot waits there).
//
//   0..20    ink: the last room is gone
//   8..100   the band rushes up past the soul; wind; the heart-light round it
//   30..110  the realm's name and "Day N of 49"
//   100..124 the band's light swallows the frame (a dithered veil of the realm's glow), then the room
//
// Driven by the sim tick, drawn in the HUD list with ui + hero ramp colours only (on-palette whatever realm palette
// is set). Respect rules (WORLD_BIBLE §13): architecture and lights only.
//
// Owner: RUN DIRECTOR (R5).

import { rampAt } from '../../engine/art/palette.js';
import { rand01 } from '../../engine/core/rng.js';
import { paintDiveBand, paintVeilTile, DIVE_REALMS, BAND_H } from './dive_art.js';
import { paintSoul, SOUL_ANCHOR } from './title_art.js';
import { paintHeartGlow } from '../hud/hud_art.js';

export const CROSS_TICKS = 124;
const WHITE = 0xffffff;
const ZERO = Object.freeze({ x: 0, y: 0 });
const NAME = Object.freeze({ preta: 'THE HUNGRY LANTERNS', naraka: 'THE BURNING AND THE FREEZING', deva: 'THE GILDED WILT', wheel: 'THE HUB OF THE WHEEL' });
const LINE = Object.freeze({
  preta: 'Lanterns that are never fed.',
  naraka: 'Heat first. Then the cold.',
  deva: 'Gold, and the long sleep under it.',
  wheel: 'The forty-ninth day.',
});
/** the ui ramp a realm's veil and title use */
const GLOW = Object.freeze({ preta: 'ui.light_fire_red', naraka: 'ui.light_sky_blue', deva: 'ui.light_earth_yellow', wheel: 'ui.pickup_pearl' });

/**
 * @param {any} sh the shell context (game.js): renderer, loop, ui, hud, audio, run, onCrossed
 */
export function createCrossingScene(sh) {
  const { renderer, loop, ui } = sh;
  const hud = renderer.hud, atlas = renderer.atlas;
  const ink = rampAt('ui.panel_ink', 0), streak = rampAt('ui.panel_ink', 3), streakHi = rampAt('ui.panel_text', 0);
  /** @type {any} */ let art = null;
  let t = 0, landed = false, realm = 'naraka', opts = /** @type {Record<string, any>} */ ({});
  const state = /** @type {any} */ ({ hp: 100, maxHp: 100, fading: 0, embers: 3, emberMax: 3, emberT: 0, masks: ['ox', null], activeMask: 0, swapCd: 0, swapCdMax: 300, joss: 0, day: 1, place: '', affliction: null, afflictionValue: 0, mode: 'dive', beads: 0 });

  function bake() {
    if (art) return art;
    const add = (k, b) => atlas.add(`cross.${k}`, b, 'static');
    art = {
      bands: Object.fromEntries(DIVE_REALMS.map((r) => [r, add(`band.${r}`, paintDiveBand(r))])),
      soul: [0, 1, 2].map((f) => add(`soul.${f}`, paintSoul(f, 'up'))),
      glow: add('glow', paintHeartGlow(22)),
      veils: Object.fromEntries(Object.entries(GLOW).map(([r, ramp]) => [r, Array.from({ length: 16 }, (_, L) => (L ? add(`veil.${r}.${L}`, paintVeilTile(rampAt(ramp, 0), L)) : null))])),
    };
    return art;
  }

  const scene = {
    name: 'crossing',
    /** @param {Record<string, any>} [o] */
    enter(o = {}) {
      bake();
      opts = o; t = 0; landed = false;
      realm = String(o.realm ?? 'naraka');
      renderer.setRoom([]);
      renderer.setSun(null);
      if (sh.run) { state.hp = sh.run.hp; state.maxHp = sh.run.maxHp; state.embers = sh.run.embers; state.emberMax = sh.run.emberMax; state.fading = sh.run.fading ?? 0; }
      sh.audio.ambience('silence');
      sh.audio.music(null, { fade: 0.6 });
      sh.audio.sfx('dive_wind');
      loop.resetAccumulator();
    },
    exit() {},
    update() {
      t++;
      if (t === 30) sh.audio.sfx('bell');
      if (t >= CROSS_TICKS && !landed && !sh.manager.busy()) landed = sh.onCrossed(opts) !== false;
    },
    frozen() {},
    /** @param {number} _alpha */
    draw(_alpha) {
      const A = bake(), U = ui.UIC;
      renderer.beginFrame(ZERO, loop.tick);
      hud.rect(0, 0, 640, 360, ink);
      const band = A.bands[realm];
      if (band) {
        const y = 360 - Math.round((t - 8) * 6.2);
        if (y < 360 && y > -BAND_H) hud.sprite(band, 0, y, false, WHITE);
      } else {
        // the Hub of the Wheel: twelve lamps in a ring in the dark, coming nearer (the rim's twelve segments, D10)
        const k = Math.min(1, t / 90), R = 40 + 90 * k, lit = rampAt('wheel.butter_lamp', 4), mid = rampAt('wheel.butter_lamp', 2);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          const x = Math.round(320 + Math.cos(a) * R * 1.5), yy = Math.round(176 + Math.sin(a) * R * 0.55);
          hud.rect(x - 1, yy - 1, 3, 3, mid); hud.rect(x, yy - 2, 1, 2, lit);
        }
      }
      for (let i = 0; i < 40; i++) {
        const x = 8 + i * 16 + Math.floor(rand01(911, i, 0) * 9), sp = 7 + (i % 4) * 3, len = 8 + (i % 5) * 6;
        const y = 380 - ((t * sp + Math.floor(rand01(912, i, 0) * 500)) % 520);
        if (Math.abs(x - 320) < 26) continue;
        hud.rect(x, y, 1, len, (i % 3) ? streak : streakHi);
      }
      const sy = 140 + Math.round(Math.min(t, 100) * 0.2);
      hud.sprite(A.glow, 320 - (A.glow.w >> 1), sy + 28 - (A.glow.h >> 1), false, WHITE);
      hud.sprite(A.soul[((t / 5) | 0) % 3], 320 - SOUL_ANCHOR.x, sy, false, WHITE);
      // the realm's light swallows the frame at the end
      if (t >= 100) {
        const L = Math.min(16, Math.round(((t - 100) / 20) * 16)), tiles = A.veils[realm] ?? A.veils.wheel;
        if (L >= 16) hud.rect(0, 0, 640, 360, rampAt(GLOW[realm] ?? 'ui.pickup_pearl', 0));
        else if (L > 0) for (let y = 0; y < 360; y += 64) for (let x = 0; x < 640; x += 64) hud.sprite(tiles[L], x, y, false, WHITE);
      }
      if (t >= 30 && t < 112) {
        ui.print(NAME[realm] ?? realm.toUpperCase(), 320, 62, 'display', 0, -1, -1, 1, -1, t < 60 ? 'gold' : 'stone');
        const day = sh.run ? sh.run.day + 1 : opts.runDay ?? 0;
        ui.print(`Day ${opts.runDay ?? day} of 49. ${LINE[realm] ?? ''}`, 320, 82, 'body', U.text, U.ink0, -1, 1, -1, 'stone');
      }
      if (t < 90) sh.hud.drawVitals(state, t);
    },
    info: () => ({ realm, room: null, crossing: { t, realm, to: opts.runDay ?? null } }),
  };
  return scene;
}
