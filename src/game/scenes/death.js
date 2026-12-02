// Death and rebirth (WORLD_BIBLE §3 "At each death", about 6 s), driven by the sim tick:
//   A  40 f  the frozen frame under a dither veil, one line: "Taken by <killer>."
//   B 180 f  the six dull realm-lights hang in the dark; the one matching the killer's realm pulses
//            and tugs toward the centre
//   C  60 f  the soul rises through black water and climbs out of its own reflection
//   -> fade to the hub, spawned on the Shore of Waking, where Bo moves a bead (rebirth line).
// The save (deaths, last killer / realm / day) is written when the sequence starts.
//
// Respect rules (WORLD_BIBLE §13): the realm-lights are abstract dithered radiances, never figures.
//
// Owner: SHELL.

import { rampAt } from '../../engine/art/palette.js';
import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { bakeArt } from '../../engine/art/registry.js';
import { killerLine } from './lines.js';

export const DEATH_A = 40, DEATH_B = 180, DEATH_C = 60;

/** The six realm-lights (dull / bright steps) and which game realm each answers. */
const REALM_LIGHTS = [
  { id: 'deva', ramp: 'ui.light_wind_white' },
  { id: 'asura', ramp: 'ui.light_fire_red' },
  { id: 'human', ramp: 'ui.light_earth_yellow' },
  { id: 'animal', ramp: 'ui.light_water_green' },
  { id: 'preta', ramp: 'ui.pickup_pearl' },
  { id: 'naraka', ramp: 'ui.panel_text' },
];
const REALM_TO_LIGHT = { deva: 'deva', preta: 'preta', naraka: 'naraka', hub: 'human', wheel: 'human' };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * @param {import('./play.js').ShellCtx & { playerRegion: any }} sh
 */
export function createDeathScene(sh) {
  const { renderer, loop, ui } = sh;
  // bake dull + bright discs per realm light (radius 9)
  const discs = REALM_LIGHTS.map((L) => {
    const mk = (bright) => {
      const R = 9, S = R * 2 + 1, b = new PixelBuf(S, S, MAT.UI);
      const n = 3, steps = bright ? [n - 1, n - 2, 0] : [0, 0, 0];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - R, y - R) / (R + 0.5); if (d > 1) continue;
        const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        let st = d < 0.35 ? steps[0] : d < 0.65 ? steps[1] : th < (1 - d) / 0.4 ? steps[2] : -1;
        if (!bright && d >= 0.35 && th > 0.5) st = -1;      // dull lights are sparse, half there
        if (st >= 0) b.set(x, y, rampAt(L.ramp, st), MAT.UI, 0, 0, 0, 0);
      }
      return b;
    };
    return { id: L.id, dull: renderer.atlas.add(`ui.realmlight.${L.id}.dull`, mk(false)), bright: renderer.atlas.add(`ui.realmlight.${L.id}.bright`, mk(true)) };
  });

  // the soul's reflection: the hero's silhouette in deep soul-cyan (a separate bake; tinting a
  // coloured sprite would leave the palette)
  const reflection = (() => {
    const src = bakeArt('placeholder.player', {}, 1), b = new PixelBuf(src.w, src.h, MAT.UI);
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.covered(x, src.h - 1 - y)) b.set(x, y, ((x + y) & 1) ? rampAt('hero.soul_cyan', 0) : rampAt('hero.hero_ink', 1), MAT.UI, 0, 0, 0, 0);
    return renderer.atlas.add('ui.death.reflection', b);
  })();

  let t = 0, info = { killer: 'the dark', realm: 'hub', day: 1, room: '' }, from = /** @type {any} */ (null), line = '', killerIdx = 2;

  const scene = {
    name: 'death',
    /** @param {Record<string, any>} [opts] */
    enter(opts = {}) {
      t = 0;
      info = { killer: opts.killer ?? 'the dark', realm: opts.realm ?? 'hub', day: Number(opts.day ?? 1), room: opts.room ?? '' };
      from = opts.from ? sh.manager.get(opts.from) : null;
      line = killerLine(info.killer);
      const lid = REALM_TO_LIGHT[info.realm] ?? 'human';
      killerIdx = Math.max(0, REALM_LIGHTS.findIndex((L) => L.id === lid));
      sh.audio.ambience('silence');
      sh.audio.music(null, { fade: 0.6 });
    },
    exit() { from = null; },
    update() {
      t++;
      if (t === DEATH_A) sh.audio.sfx('bell');
      if (t === DEATH_A + DEATH_B) sh.audio.sfx('rebirth');
      if (t === DEATH_A + DEATH_B + DEATH_C) sh.manager.go('hub', { rebirth: true, spawn: 'shore', via: 'death' });
    },
    frozen() {},
    /** @param {number} alpha */
    draw(alpha) {
      const U = ui.UIC;
      if (t < DEATH_A && from) {
        from.draw(1);                                           // the frozen last frame
        ui.veil(Math.min(12, 6 + (t >> 3)));
        ui.print(line, 320, 150, 'display', 0, -1, -1, 1, -1, 'stone');
        void alpha;
        return;
      }
      renderer.beginFrame(ZERO, loop.tick);                     // no chunks: the void, covered below
      ui.veil(16);
      if (t < DEATH_A) { ui.print(line, 320, 150, 'display', 0, -1, -1, 1, -1, 'stone'); return; }
      const tb = t - DEATH_A;
      if (tb < DEATH_B) {
        // six dull lights in a slow ring; the killer's realm pulses and tugs inward
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + tb * 0.002;
          let r = 92;
          const isK = i === killerIdx;
          if (isK) r = 92 - Math.min(40, tb * 0.3);
          const x = Math.round(320 + Math.cos(a) * r * 1.6) - 9, y = Math.round(176 + Math.sin(a) * r * 0.8) - 9;
          const pulse = isK && ((tb >> 3) % 3) !== 0;
          renderer.hud.sprite(pulse ? discs[i].bright : discs[i].dull, x, y, false, 0xffffff);
        }
        if (tb > 20) ui.print('The lights of the six realms.', 320, 300, 'body', U.dim, -1, -1, 1, -1, 'stone');
        return;
      }
      const tc = tb - DEATH_B;
      // black water: a surface line and ripples; the soul climbs out of its reflection
      const surf = 210;
      for (let i = 0; i < 5; i++) ui.dither(0, surf + i * 4, 640, 4, 3 + i);
      renderer.hud.rect(0, surf, 640, 1, U.cyan0);
      const k = Math.min(1, tc / (DEATH_C - 10));
      const py = Math.round(surf + 34 - 64 * k);
      const reg = sh.playerRegion;
      renderer.hud.sprite(reg, 320 - (reg.w >> 1), py - reg.h, false, 0xffffff);
      // its reflection, upside down below the surface, closing in as the soul climbs out
      if (k < 1) renderer.hud.sprite(reflection, 320 - (reflection.w >> 1), surf + 1 + (surf - py), false, 0xffffff);
      for (let r = 0; r < 3; r++) {
        const w = ((tc * 2 + r * 18) % 60) + 8;
        renderer.hud.rect(320 - w, surf + 2 + r * 2, w * 2, 1, r === 0 ? U.cyan1 : U.cyan0);
      }
      ui.dither(0, surf + 1, 640, 150, 8);
    },
    info: () => ({ realm: info.realm, room: info.room || null, death: { phase: t < DEATH_A ? 'taken' : t < DEATH_A + DEATH_B ? 'lights' : 'rising', t, killer: info.killer, line } }),
  };
  return scene;
}

const ZERO = Object.freeze({ x: 0, y: 0 });
