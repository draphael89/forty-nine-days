// Title scene (reference: refs/locked/S9b): the Ford of Lamps at night, painted in code
// (title_art.js), with FORTY-NINE DAYS in block display glyphs and the menu
// CONTINUE / NEW JOURNEY / OPTIONS under it, the hero's heart as the cursor.
//
// The painting is one flat sprite plus the foreground frame (which drifts a few pixels, so the
// planes separate), and small things move on top of it: the lamp flames flicker on seeded noise
// at 3-7 Hz, mist drifts over the far water at 4 px/s (WORLD_BIBLE §4), the waterfall runs, the
// water glints, the soul's scarf streams. Everything is advanced by the scene's own tick counter,
// never a clock, and every pixel is a hub / hero / ui palette colour.
//
// Input comes from the sim tick (input.pressed) and is live from the FIRST tick (R4-fix: the menu looks
// ready from frame 0, and a confirm pressed then used to be dropped for 18 ticks). Only when the title
// is reached from the pause menu's "Give up this life" does it wait for that key's release first.
// CONTINUE is shown only when there is something to continue. One OK press on a fresh save starts a
// new journey (the hub). Esc is "back" here (the pause menu does not open on the title).
//
// Owner: SHELL.

import { paletteFor, rampAt } from '../../engine/art/palette.js';
import { resolveEnv } from '../../engine/world/room.js';
import { rand01 } from '../../engine/core/rng.js';
import { paintTitle, paintFallFrames, paintMistStrip, TITLE, SOUL_ANCHOR } from './title_art.js';
import { inputCommand } from './menus.js';

const TAGLINE = 'SEVEN TIMES SEVEN DAYS BETWEEN DEATH AND BIRTH';
const ITEMS = ['CONTINUE', 'NEW JOURNEY', 'OPTIONS'];
/** the menu as drawn on a fresh save: nothing to continue, so the item is not there at all */
const ITEMS_FRESH = ['NEW JOURNEY', 'OPTIONS'];
const MENU_ACTIONS = ['up', 'down', 'left', 'right', 'jump', 'interact', 'attack', 'special', 'dash', 'pause'];
const CONFIRM = ['Keep my beads', 'Begin again'];
const TITLE_SEED = 49;
const WHITE = 0xffffff;
const ZERO = Object.freeze({ x: 0, y: 0 });

/**
 * @param {import('./play.js').ShellCtx & { settingsPanel: any, wipeSave: () => void, flowGo: (ev: string, opts?: any) => boolean }} sh
 */
export function createTitleScene(sh) {
  const { renderer, loop, ui } = sh;
  const hud = renderer.hud, atlas = renderer.atlas;
  /** @type {any} */ let art = null;
  let t = 0, sel = 1, confirm = -1, hold = false;
  const lampHi = rampAt('hub.butter_lamp', 4), lampMid = rampAt('hub.butter_lamp', 3), lampLo = rampAt('hub.butter_lamp', 2), glint = rampAt('hub.mist_silver', 2);
  const mistCut = [{ page: 0, x: 0, y: 0, w: 1, h: 9 }, { page: 0, x: 0, y: 0, w: 1, h: 9 }];
  const MIST_X0 = 124, MIST_X1 = 374;

  function bake() {
    if (art) return art;
    const p = paintTitle(TITLE_SEED);
    const add = (k, b) => atlas.add(`title.${k}`, b, 'static');
    const mist = add('mist', paintMistStrip(TITLE_SEED, 256));
    art = {
      back: add('back', p.back), fg: add('fg', p.fg), logo: add('logo', p.logo), soul: p.soul.map((b, i) => add(`soul.${i}`, b)),
      fall: paintFallFrames(TITLE_SEED).map((b, i) => add(`fall.${i}`, b)), mist, lamps: p.lamps,
      // where the water glints: fixed spots on the far water, seeded
      glints: Array.from({ length: 18 }, (_, i) => ({ x: 140 + Math.floor(rand01(TITLE_SEED + 801, i, 0) * 220), y: TITLE.waterY + 6 + Math.floor(rand01(TITLE_SEED + 802, i, 0) * 34) })),
    };
    return art;
  }
  const canContinue = () => sh.save.meta.deaths > 0 || sh.save.meta.runs > 0 || !!sh.save.run;

  /** one mist strip, drifting and clipped to the water between the walls (no allocation) */
  function drawMist(reg, cut, x, y) {
    const x0 = Math.max(x, MIST_X0), x1 = Math.min(x + reg.w, MIST_X1);
    if (x1 <= x0) return;
    cut.page = reg.page; cut.x = reg.x + (x0 - x); cut.y = reg.y; cut.w = x1 - x0; cut.h = reg.h;
    hud.sprite(cut, x0, y, false, WHITE);
  }

  const scene = {
    name: 'title',
    /** @param {Record<string, any>} [opts] hold: wait for every menu key to be released before reading input */
    enter(opts = {}) {
      hold = !!opts.hold;
      bake();
      const env = resolveEnv({}, 'hub');
      renderer.setPalette(paletteFor('hub'));
      renderer.setEnv(env);
      renderer.setSun(null);
      renderer.setRoom([]);
      t = 0; confirm = -1; sel = canContinue() ? 0 : 1;
      sh.audio.ambience('title');
      sh.audio.music('title');
      loop.resetAccumulator();
    },
    exit() {},
    update() {
      t++;
      if (sh.manager.busy()) return;
      if (hold) { for (const a of MENU_ACTIONS) if (sh.input.down(a)) return; hold = false; return; }
      const c = inputCommand(sh.input) ?? (sh.input.pressed('pause') ? 'back' : null);
      if (sh.settingsPanel.open) { if (c) sh.settingsPanel.command(c); return; }
      if (!c) return;
      if (confirm >= 0) {
        if (c === 'up' || c === 'down') { confirm = 1 - confirm; sh.audio.sfx('ui_move'); }
        else if (c === 'back' || (c === 'ok' && confirm === 0)) { confirm = -1; sh.audio.sfx('ui_back'); }
        else if (c === 'ok') { sh.wipeSave(); confirm = -1; sh.audio.sfx('bell'); sh.flowGo('new', { via: 'title', spawn: 'shore' }); }
        return;
      }
      const off = canContinue() ? 0 : 1;      // CONTINUE is skipped while there is nothing to continue
      if (c === 'up') { do { sel = (sel + ITEMS.length - 1) % ITEMS.length; } while (sel === 0 && off); sh.audio.sfx('ui_move'); }
      else if (c === 'down') { do { sel = (sel + 1) % ITEMS.length; } while (sel === 0 && off); sh.audio.sfx('ui_move'); }
      else if (c === 'ok') {
        sh.audio.sfx('ui_select');
        // R5: Continue resumes a saved run on its saved day (game.js onContinue), else wakes at the Ford
        if (sel === 0) { sh.audio.sfx('bell'); if (sh.onContinue) sh.onContinue(); else sh.flowGo('continue', { via: 'title', spawn: 'shore' }); }
        else if (sel === 1) { if (canContinue()) confirm = 0; else { sh.audio.sfx('bell'); sh.flowGo('new', { via: 'title', spawn: 'shore' }); } }
        else { sh.settingsPanel.open = true; sh.settingsPanel.sel = 0; }
      }
    },
    frozen() {},
    /** @param {number} _alpha */
    draw(_alpha) {
      const A = bake(), U = ui.UIC;
      renderer.beginFrame(ZERO, loop.tick);
      hud.sprite(A.back, 0, 0, false, WHITE);
      // lamp flames: each holds a state for 9-20 ticks (3-7 Hz), drawn as one or two pixels over the paint
      for (let i = 0; i < A.lamps.length; i++) {
        const l = A.lamps[i], period = 9 + (i * 7) % 12, k = rand01(TITLE_SEED + 811, i, ((t + i * 5) / period) | 0);
        if (k < 0.3) hud.rect(l.x, l.y - 2, 1, 1, lampMid);                       // the flame stands taller
        else if (k < 0.5) { hud.rect(l.x, l.y - 1, 1, 1, lampLo); hud.rect(l.x, l.y + 1, 1, 1, lampMid); }   // it ducks
        else if (k > 0.86) hud.rect(l.x + ((i & 1) ? 1 : -1), l.y, 1, 1, lampHi); // it leans
      }
      // mist drifting right over the far water at 4 px/s
      const mx = Math.floor((t * 4) / 60) % 256;
      drawMist(A.mist, mistCut[0], MIST_X0 - 256 + mx, TITLE.waterY - 6); drawMist(A.mist, mistCut[1], MIST_X0 + mx, TITLE.waterY - 6);
      // glints on the water: a few at a time
      for (let i = 0; i < A.glints.length; i++) { const g = A.glints[i]; if (rand01(TITLE_SEED + 821, i, ((t + i * 13) / 22) | 0) < 0.22) hud.rect(g.x, g.y, 2, 1, glint); }
      hud.sprite(A.fall[((t / 5) | 0) % 3], 612, 92, false, WHITE);
      const soul = A.soul[((t / 11) | 0) % 3];
      hud.sprite(soul, TITLE.hero.x - SOUL_ANCHOR.x, TITLE.hero.feetY - SOUL_ANCHOR.y, false, WHITE);
      // the frame drifts a few pixels: the nearest plane moves most (parallax 1.3)
      hud.sprite(A.fg, -12 + Math.round(Math.sin(t / 420) * 5), 0, false, WHITE);
      if (sh.settingsPanel.open) { ui.veil(9); sh.settingsPanel.draw(t); return; }
      hud.sprite(A.logo, TITLE.logo.x, TITLE.logo.y, false, WHITE);
      const cx = TITLE.logo.x + (A.logo.w >> 1);
      ui.print(TAGLINE, cx, TITLE.logo.y + A.logo.h + 2, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
      if (confirm >= 0) {
        ui.panel(cx - 104, 150, 208, 62, 'ink');
        ui.print('Begin again? Every bead is forgotten.', cx, 159, 'body', U.bright, U.ink0, -1, 1, -1, 'stone');
        ui.menu(CONFIRM, cx, 178, confirm, 1, t, 0, 14);
      } else {
        // R4-fix (fresh-observer): no dimmed CONTINUE above the cursor on a fresh save
        if (canContinue()) ui.menu(ITEMS, cx, TITLE.menu.y, sel, 1, t, 0, 17, 'display');
        else ui.menu(ITEMS_FRESH, cx, TITLE.menu.y + 8, sel - 1, 1, t, 0, 17, 'display');
      }
      const deaths = sh.save.meta.deaths;
      if (deaths > 0 && confirm < 0) ui.print(deathLabel(deaths), cx, TITLE.menu.y + 56, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
      ui.print('R4 BUILD', 8, 350, 'small', U.dim, -1, -1, 0, -1, 'stone');
      // R4-fix (fresh-observer): the footer names what works on this screen (it said 'ESC PAUSE' on a menu)
      // R7: mouse works too (left click selects); the footer is right-aligned so the longer text stays on screen
      const parts = [['ARROWS', 'MOVE'], ['Z', null], ['CLICK', 'SELECT']];
      let w = 0; for (const [k, t] of parts) { w += ui.keycap(k, -999, 348) + 3; if (t) w += ui.print(t, -999, 349, 'small', U.dim, -1, -1, 0, -1, 'stone') + 8; }
      let kx = 640 - 6 - w;
      for (const [k, t] of parts) { kx += ui.keycap(k, kx, 348) + 3; if (t) kx += ui.print(t, kx, 349, 'small', U.dim, -1, -1, 0, -1, 'stone') + 8; }
    },
    info: () => ({ realm: 'hub', room: null, title: { sel, item: ITEMS[sel], confirm, canContinue: canContinue(), settings: sh.settingsPanel.open, lamps: art ? art.lamps.length : 0 } }),
  };
  return scene;
}

const deathCache = new Map();
/** @param {number} n */
function deathLabel(n) { let s = deathCache.get(n); if (!s) { s = `${n} BEAD${n === 1 ? '' : 'S'} ON BO'S STRING`; deathCache.set(n, s); } return s; }
