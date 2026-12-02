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

import { rampAt, rampColors } from '../../engine/art/palette.js';
import { paintHeartGlow } from '../hud/hud_art.js';
import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { killerLine } from './lines.js';
import { paintSoul, SOUL_ANCHOR } from './title_art.js';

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
  // bake dull + bright discs per realm light: a small core, a ring, a Bayer halo that thins outward
  const LR = 15;
  const discs = REALM_LIGHTS.map((L) => {
    const mk = (bright) => {
      const R = LR, S = R * 2 + 1, b = new PixelBuf(S, S, MAT.UI);
      const n = rampColors(L.ramp).length, hi = rampAt(L.ramp, n - 1), mid = rampAt(L.ramp, Math.max(0, n - 2)), lo = rampAt(L.ramp, 0);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - R, y - R) / (R + 0.5); if (d > 1) continue;
        const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        let c = -1;
        if (bright) c = d < 0.22 ? hi : d < 0.4 ? mid : d < 0.55 ? (th < 0.6 ? mid : lo) : th < (1 - d) * 1.5 ? lo : -1;
        else c = d < 0.16 ? mid : d < 0.3 ? lo : th < (0.62 - d) * 0.9 ? lo : -1;      // dull lights are sparse, half there
        if (c >= 0) b.set(x, y, c, MAT.UI, 0, 0, 0, 0);
      }
      return b;
    };
    return { id: L.id, dull: renderer.atlas.add(`ui.realmlight.${L.id}.dull`, mk(false)), bright: renderer.atlas.add(`ui.realmlight.${L.id}.bright`, mk(true)) };
  });
  const glow = renderer.atlas.add('ui.death.glow', paintHeartGlow(26));

  // the soul and its reflection (the same silhouette upside down in deep soul-cyan and ink: a
  // separate bake, because tinting a coloured sprite would leave the palette)
  const soulBuf = paintSoul(0, 'back');
  const soul = renderer.atlas.add('ui.death.soul', soulBuf);
  const reflection = (() => {
    const src = soulBuf, b = new PixelBuf(src.w, src.h, MAT.UI);
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.covered(x, src.h - 1 - y) && (y & 1) === 0) b.set(x, y, ((x + (y >> 1)) & 1) ? rampAt('hero.soul_cyan', 0) : rampAt('hero.hero_ink', 2), MAT.UI, 0, 0, 0, 0);
    return renderer.atlas.add('ui.death.reflection', b);
  })();

  let t = 0, reborn = false, info = { killer: 'the dark', realm: 'hub', day: 1, room: '' }, from = /** @type {any} */ (null), line = '', killerIdx = 2, summary = '';

  const scene = {
    name: 'death',
    /** @param {Record<string, any>} [opts] */
    enter(opts = {}) {
      t = 0; reborn = false;
      info = { killer: opts.killer ?? 'the dark', realm: opts.realm ?? 'hub', day: Number(opts.day ?? 1), room: opts.room ?? '' };
      from = opts.from ? sh.manager.get(opts.from) : null;
      line = killerLine(info.killer);
      // R4-fix (fresh-observer): the cause stays on screen through the six lights, with the day the soul reached
      summary = `Day ${Math.max(1, Math.min(49, info.day | 0))} of 49.`;
      // R5 (RUN DIRECTOR): what the life earned goes home (game.js onDie pays it into the save)
      const pay = sh.lastPayout;
      if (pay && (pay.merit || pay.beads || pay.incense)) summary += ` ${[pay.merit ? `${pay.merit} Merit` : '', pay.beads ? `${pay.beads} Bead${pay.beads > 1 ? 's' : ''}` : '', pay.incense ? `${pay.incense} Incense` : ''].filter(Boolean).join(', ')} carried home.`;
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
      // the flow table decides where rebirth leads (the hub); retried each tick until the transition starts
      if (t >= DEATH_A + DEATH_B + DEATH_C && !reborn && !sh.manager.busy()) reborn = sh.onReborn() !== false;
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
          const x = Math.round(320 + Math.cos(a) * r * 1.6) - LR, y = Math.round(172 + Math.sin(a) * r * 0.8) - LR;
          const pulse = isK && ((tb >> 3) % 3) !== 0;
          renderer.hud.sprite(pulse ? discs[i].bright : discs[i].dull, x, y, false, 0xffffff);
        }
        ui.print(line, 320, 34, 'body', U.text, -1, -1, 1, -1, 'stone');
        ui.print(summary, 320, 48, 'small', U.dim, -1, -1, 1, -1, 'stone');
        if (tb > 20) ui.print('The lights of the six realms.', 320, 300, 'body', U.dim, -1, -1, 1, -1, 'stone');
        return;
      }
      const tc = tb - DEATH_B;
      // black water (the Shore's pool): the soul rises through it and climbs out of its own reflection
      const surf = 214;
      renderer.hud.rect(0, surf, 640, 360 - surf, U.ink1);
      for (let i = 0; i < 26; i++) {                                           // slow ripple rows, wider toward us
        const y = surf + 4 + i * 6 - ((tc >> 3) % 6), w = 60 + ((i * 97) % 180), x = ((i * 211 + (tc >> 2) * (i & 1 ? 1 : -1)) % 760) - 60;
        if (y > surf + 1) renderer.hud.rect(x, y, w, 1, i % 3 ? U.ink2 : U.ink3);
      }
      renderer.hud.rect(0, surf, 640, 1, U.ink3);
      const k = Math.min(1, tc / (DEATH_C - 10));
      const py = Math.round(surf + 40 - 54 * k);                               // feet: from under the surface to standing on it
      // the heart-light comes up first; its glow lies on the water too
      renderer.hud.sprite(glow, 320 - 26, py - 20 - 26, false, 0xffffff);
      renderer.hud.rect(320 - 30 - Math.round(k * 20), surf, 60 + Math.round(k * 40), 1, U.cyan1);
      for (let r = 0; r < 3; r++) {
        const w = ((tc * 2 + r * 18) % 64) + 10;
        renderer.hud.rect(320 - w, surf + 3 + r * 3, w * 2, 1, r === 0 ? U.cyan1 : U.cyan0);
      }
      // its reflection, upside down below the surface, closing in as the soul climbs out
      renderer.hud.sprite(reflection, 320 - SOUL_ANCHOR.x, surf + 2 + Math.max(0, surf - py), false, 0xffffff);
      renderer.hud.sprite(soul, 320 - SOUL_ANCHOR.x, py - SOUL_ANCHOR.y, false, 0xffffff);
      // what is still under the surface is water-dark
      if (py > surf) { renderer.hud.rect(320 - 24, surf + 1, 48, py - surf, U.ink1); ui.dither(320 - 24, surf + 1, 48, py - surf, 0); }
      if (tc > 24) ui.print('The Shore of Waking.', 320, 300, 'body', U.dim, -1, -1, 1, -1, 'stone');
    },
    info: () => ({ realm: info.realm, room: info.room || null, death: { phase: t < DEATH_A ? 'taken' : t < DEATH_A + DEATH_B ? 'lights' : 'rising', t, killer: info.killer, line } }),
  };
  return scene;
}

const ZERO = Object.freeze({ x: 0, y: 0 });
