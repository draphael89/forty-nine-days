// The ending (WORLD_BIBLE §3 "The ending", ordinary branch): the Knot is loosed on day 49, the clear light dawns
// (the only full #ffffff field the game shows besides the dive: DESIGN_LOCK reserved_hues.pure_white), the soul's
// reflection rises cyan-on-ink and its blows pass through, and the soul tips into rebirth: the credits roll and the
// flow returns to the Ford, where Bo asks why. With Flashes set to Reduced the light stops at a pearl veil.
//
//   0..60     the light dawns from the centre (pearl, then white)
//   60..200   the reflection: the soul's negative stands in the light and fades
//   200..520  the record of the run (days, rooms cleared, boons, Merit carried home) and the credits, rolling up
//   520..     reborn -> hub (flow)
// The true ending (all twelve Links cut, Stillness held 7 s) is not built: it needs the Links (meta layer).
//
// Owner: RUN DIRECTOR (R5).

import { rampAt } from '../../engine/art/palette.js';
import { paintVeilTile } from './dive_art.js';
import { paintSoul, SOUL_ANCHOR } from './title_art.js';
import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';

export const END_LIGHT = 60, END_REFLECT = 140, END_ROLL = 320;
export const END_TICKS = END_LIGHT + END_REFLECT + END_ROLL;
const WHITE = 0xffffff;
const ZERO = Object.freeze({ x: 0, y: 0 });
const CREDITS = Object.freeze([
  'FORTY-NINE DAYS', '',
  'A soul between death and birth,', 'forty-nine days, three realms, one knot.', '',
  'Painted in code and lit in real time.', 'No sprite was loaded to make this.', '',
  'The Ford of Lamps waits.', 'Bo will ask you why.',
]);

/**
 * @param {any} sh the shell context (game.js)
 */
export function createEndingScene(sh) {
  const { renderer, loop, ui } = sh;
  const hud = renderer.hud, atlas = renderer.atlas;
  /** @type {any} */ let art = null;
  let t = 0, done = false, record = /** @type {string[]} */ ([]);
  function bake() {
    if (art) return art;
    const add = (k, b) => atlas.add(`ending.${k}`, b, 'static');
    const soul = paintSoul(0, 'back');
    // the reflection: the same silhouette as a cyan-on-ink negative (a separate bake: tinting would leave the palette)
    const neg = new PixelBuf(soul.w, soul.h, MAT.UI);
    for (let y = 0; y < soul.h; y++) for (let x = 0; x < soul.w; x++) if (soul.covered(x, y)) {
      const edge = !soul.covered(x - 1, y) || !soul.covered(x + 1, y) || !soul.covered(x, y - 1) || !soul.covered(x, y + 1);
      neg.set(x, y, edge ? rampAt('hero.soul_cyan', 3) : ((x + y) & 1) ? rampAt('hero.hero_ink', 1) : rampAt('hero.soul_cyan', 0), MAT.UI, 0, 0, 0, 0);
    }
    art = {
      soul: add('soul', soul), neg: add('neg', neg),
      pearl: Array.from({ length: 16 }, (_, L) => (L ? add(`pearl.${L}`, paintVeilTile(rampAt('ui.pickup_pearl', 1), L)) : null)),
      white: Array.from({ length: 16 }, (_, L) => (L ? add(`white.${L}`, paintVeilTile(rampAt('ui.hit_flash', 0), L)) : null)),
    };
    return art;
  }
  const veil = (tiles, solid, L) => { if (L <= 0) return; if (L >= 16) { hud.rect(0, 0, 640, 360, solid); return; } for (let y = 0; y < 360; y += 64) for (let x = 0; x < 640; x += 64) hud.sprite(tiles[L], x, y, false, WHITE); };

  const scene = {
    name: 'ending',
    /** @param {Record<string, any>} [o] */
    enter(o = {}) {
      bake();
      t = 0; done = false;
      const r = o.record ?? {};
      record = [`Day 49 of 49. The Knot is loosed.`, `${r.cleared ?? 0} rooms cleared, ${r.boons ?? 0} boons carried, ${r.pull ?? 0} Pull.`, `${r.merit ?? 0} Merit, ${r.beads ?? 0} Beads and ${r.incense ?? 0} Incense carried home.`];
      renderer.setRoom([]);
      renderer.setSun(null);
      if (sh.clearToast) sh.clearToast();
      sh.audio.ambience('silence');
      sh.audio.music('ending', { fade: 2 });
      sh.audio.sfx('clear_light');
      loop.resetAccumulator();
    },
    exit() {},
    update() {
      t++;
      if (t >= END_TICKS && !done && !sh.manager.busy()) done = sh.onEndingOver() !== false;
    },
    frozen() {},
    /** @param {number} _alpha */
    draw(_alpha) {
      const A = bake(), U = ui.UIC, reduced = sh.settings.flashes === false;
      renderer.beginFrame(ZERO, loop.tick);
      hud.rect(0, 0, 640, 360, rampAt('ui.panel_ink', 0));
      const lk = Math.min(16, Math.round((t / END_LIGHT) * 16));
      veil(A.pearl, rampAt('ui.pickup_pearl', 1), reduced ? Math.min(10, lk) : lk);
      // the white field holds through the reflection, then settles back to pearl for the record and the credits
      const back = Math.max(0, t - END_LIGHT - END_REFLECT);
      if (!reduced && t > END_LIGHT * 0.5) veil(A.white, WHITE, Math.max(0, Math.min(16, Math.round(((t - END_LIGHT * 0.5) / (END_LIGHT * 0.5)) * 16)) - Math.round(back / 4)));
      const tr = t - END_LIGHT;
      if (tr >= 0 && tr < END_REFLECT) {
        // the soul (left) and its reflection (right) face each other in the light; the reflection's blows pass through
        hud.sprite(A.soul, 280 - SOUL_ANCHOR.x, 190 - SOUL_ANCHOR.y, false, WHITE);
        const sway = Math.round(Math.sin(tr / 9) * 3) + (tr % 40 < 6 ? -8 : 0);
        if (tr < END_REFLECT - 30 || ((tr >> 1) & 1)) hud.sprite(A.neg, 360 - SOUL_ANCHOR.x + sway, 190 - SOUL_ANCHOR.y, true, WHITE);
        if (tr > 50) ui.print('Its blows pass through you.', 320, 250, 'body', U.ink1, -1, -1, 1, -1, 'stone');
      }
      if (tr >= END_REFLECT) {
        const roll = tr - END_REFLECT, y0 = 330 - Math.round(roll * 0.9);
        let y = y0;
        for (const line of record) { ui.print(line, 320, y, 'body', U.ink1, -1, -1, 1, -1, 'stone'); y += 14; }
        y += 20;
        for (const line of CREDITS) { if (line) ui.print(line, 320, y, line === CREDITS[0] ? 'display' : 'body', U.ink1, -1, -1, 1, -1, 'stone'); y += line === CREDITS[0] ? 22 : 14; }
      }
    },
    info: () => ({ realm: 'wheel', room: null, ending: { t, phase: t < END_LIGHT ? 'light' : t < END_LIGHT + END_REFLECT ? 'reflection' : 'credits', record } }),
  };
  return scene;
}
