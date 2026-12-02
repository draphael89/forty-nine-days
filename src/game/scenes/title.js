// Title scene: the carved FORTY-NINE DAYS logo over the live, slowly drifting Ford of Lamps (the
// Emberwick content digest §6.3 draws its title over the first room with the HUD world hidden).
// Menu: Wake (enter the hub), Settings, Forget everything (wipe the save; asks to confirm).
// Input comes from the sim tick (input.pressed), ignored for the first 18 ticks.
//
// Owner: SHELL.

import { parseRoom } from '../../engine/world/room.js';
import { bakeRoom } from '../../engine/world/bake.js';
import { paletteFor } from '../../engine/art/palette.js';
import { createTypewriter } from '../../engine/ui/typewriter.js';
import { inputCommand } from './menus.js';

const TAGLINE = 'Seven times seven days between death and birth.';
const ITEMS = ['Wake', 'Settings', 'Forget everything'];
const CONFIRM = ['Keep my beads', 'Forget'];

/**
 * @param {import('./play.js').ShellCtx & { settingsPanel: any, wipeSave: () => void }} sh
 */
export function createTitleScene(sh) {
  const { renderer, loop, ui } = sh;
  /** @type {any} */ let baked = null;
  /** @type {any} */ let room = null;
  let t = 0, sel = 0, confirm = -1, logo = null;
  const cam = { x: 0, y: 0 };
  const tw = createTypewriter(TAGLINE, { cps: 30 });

  const scene = {
    name: 'title',
    enter() {
      const def = sh.rooms.hub;
      room = parseRoom(def);
      baked = bakeRoom(room, sh.streams().seedFor('room:title', 0));
      renderer.setPalette(paletteFor(room.env.palette));
      renderer.setEnv(room.env);
      renderer.setRoom(baked.layers);
      logo = ui.bakeLogo('FORTY-NINE DAYS', { scale: 3 });
      t = 0; sel = 0; confirm = -1; tw.reset(TAGLINE);
      sh.audio.ambience('title');
      sh.audio.music('title');
      loop.resetAccumulator();
    },
    exit() {},
    update() {
      t++;
      tw.update(1);
      if (t < 18 || sh.manager.busy()) return;
      if (sh.settingsPanel.open) { const c = inputCommand(sh.input); if (c) sh.settingsPanel.command(c); return; }
      const c = inputCommand(sh.input);
      if (!c) return;
      if (confirm >= 0) {
        if (c === 'up' || c === 'down') { confirm = 1 - confirm; sh.audio.sfx('ui_move'); }
        else if (c === 'back' || (c === 'ok' && confirm === 0)) { confirm = -1; sh.audio.sfx('ui_back'); }
        else if (c === 'ok') { sh.wipeSave(); confirm = -1; sh.audio.sfx('bell'); sh.events.emit('ui:toast', 'Everything is forgotten.'); }
        return;
      }
      if (c === 'up') { sel = (sel + ITEMS.length - 1) % ITEMS.length; sh.audio.sfx('ui_move'); }
      else if (c === 'down') { sel = (sel + 1) % ITEMS.length; sh.audio.sfx('ui_move'); }
      else if (c === 'ok') {
        sh.audio.sfx('ui_select');
        if (sel === 0) { sh.audio.sfx('bell'); sh.manager.go('hub', { via: 'title' }); }
        else if (sel === 1) { sh.settingsPanel.open = true; sh.settingsPanel.sel = 0; }
        else { confirm = 0; }
      }
    },
    frozen() {},
    /** @param {number} _alpha */
    draw(_alpha) {
      if (!room) return;
      // slow deterministic drift along the Ford (title tick, never a clock)
      const span = Math.max(0, room.pxW - 640);
      cam.x = Math.round(span * (0.5 + 0.45 * Math.sin(t / 900))) ; cam.y = Math.max(0, room.pxH - 360);
      renderer.beginFrame(cam, loop.tick);
      renderer.drawChunks();
      for (const l of baked.lights) renderer.addLight(l);
      const U = ui.UIC;
      // darken the top and bottom bands so the logo and menu read (dither, palette-safe)
      ui.dither(0, 0, 640, 44, 12); ui.dither(0, 44, 640, 24, 8); ui.dither(0, 68, 640, 16, 4);
      ui.dither(0, 300, 640, 60, 12); ui.dither(0, 284, 640, 16, 6);
      if (sh.settingsPanel.open) { sh.settingsPanel.draw(t); return; }
      if (logo) renderer.hud.sprite(logo, 320 - (logo.w >> 1), 46, false, 0xffffff);
      // tagline with gold rules growing out from it
      const grow = Math.min(70, Math.max(0, (t - 20) * 2));
      const tw2 = ui.layout(TAGLINE, 'body').w >> 1;
      if (grow > 0) { ui.rule(320 - tw2 - 10 - grow, 106, grow, U.gold0); ui.rule(320 + tw2 + 10, 106, grow, U.gold0); }
      ui.print(TAGLINE, 320, 102, 'body', U.text, U.ink0, -1, 1, tw.done ? -1 : tw.shown, 'stone');
      if (confirm >= 0) {
        ui.panel(220, 214, 200, 64, 'plate');
        ui.print('Forget every death and bead?', 320, 222, 'body', U.bright, U.ink0, -1, 1, -1, 'stone');
        ui.menu(CONFIRM, 320, 240, confirm, 1, t, 0, 14);
      } else {
        ui.panel(250, 222, 140, 54, 'plate');
        ui.menu(ITEMS, 320, 230, sel, 1, t, 0, 14);
      }
      const deaths = sh.save.meta.deaths;
      if (deaths > 0) ui.print(deathLabel(deaths), 320, 286, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
      ui.print('R3 BUILD', 8, 348, 'small', U.dim, U.ink0, -1, 0, -1, 'stone');
      let kx = 470;
      kx += ui.keycap('Z', kx, 346) + 3; kx += ui.print('select', kx, 347, 'small', U.dim, U.ink0, -1, 0, -1, 'stone') + 8;
      kx += ui.keycap('Esc', kx, 346) + 3; ui.print('pause', kx, 347, 'small', U.dim, U.ink0, -1, 0, -1, 'stone');
    },
    info: () => ({ realm: 'hub', room: null, title: { sel, confirm, tagline: tw.shown, settings: sh.settingsPanel.open } }),
  };
  return scene;
}

const deathCache = new Map();
/** @param {number} n */
function deathLabel(n) { let s = deathCache.get(n); if (!s) { s = `${n} BEAD${n === 1 ? '' : 'S'} ON BO'S STRING`; deathCache.set(n, s); } return s; }
