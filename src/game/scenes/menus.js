// Menus: a command-driven list widget, the settings panel and the pause overlay.
//
// Menus take abstract commands ('up' 'down' 'left' 'right' 'ok' 'back'), so the same widget is
// fed by sim-tick input on the title screen and by DOM keydown while the loop is paused (a
// paused loop runs no ticks, so input.pressed() can never see a key then; HARNESS.md).
//
// Owner: SHELL.

import { SHAKE_LEVELS, SCALES, QUALITIES, applySettings } from '../settings.js';

/** Map a KeyboardEvent.code to a menu command (pause menu, DOM side). @param {string} code */
export function keyCommand(code) {
  switch (code) {
    case 'ArrowUp': case 'KeyW': return 'up';
    case 'ArrowDown': case 'KeyS': return 'down';
    case 'ArrowLeft': case 'KeyA': return 'left';
    case 'ArrowRight': case 'KeyD': return 'right';
    case 'Enter': case 'Space': case 'KeyZ': case 'KeyK': case 'KeyE': case 'KeyF': case 'KeyX': case 'KeyJ': return 'ok';
    case 'Backspace': case 'KeyC': return 'back';
    default: return null;
  }
}

/** Map a mouse button to a menu command (pause menu, DOM side): left click is ok, right click is back. @param {number} button */
export function mouseCommand(button) { return button === 0 ? 'ok' : button === 2 ? 'back' : null; }

/** Commands from the sim-tick input (title screen, in-tick menus). @param {any} input */
export function inputCommand(input) {
  if (input.pressed('up')) return 'up';
  if (input.pressed('down')) return 'down';
  if (input.pressed('left')) return 'left';
  if (input.pressed('right')) return 'right';
  if (input.pressed('jump') || input.pressed('interact') || input.pressed('attack')) return 'ok';
  if (input.pressed('special') || input.pressed('dash')) return 'back';
  return null;
}

const VOL_ROWS = [['master', 'Master volume'], ['music', 'Music'], ['sfx', 'Effects'], ['ambience', 'Ambience'], ['ui', 'Interface']];
const SHAKE_NAMES = ['Off', 'Low', 'Full'];
const SCALE_NAMES = ['Auto', '1x', '2x', '3x', '4x', '5x', '6x'];
const QUALITY_NAMES = ['Auto', 'Low', 'Medium', 'High'];
const SLIDER = Array.from({ length: 11 }, (_, i) => `${'|'.repeat(i)}${'.'.repeat(10 - i)}`);

/**
 * Options panel (volume, shake, flashes, telegraphs, scale, quality). Changes save at once and apply
 * live (volumes, scale through renderer.setScale; shake / flashes / telegraphs are read where they are
 * used); quality applies on the next load (the renderer takes its tier at creation).
 * @param {{ ui: any, audio: any, input: any, settings: import('../settings.js').Settings, saveSettings: () => void, sfx: (n: string) => void }} sh
 */
export function createSettingsPanel(sh) {
  const rows = [...VOL_ROWS.map(([k, label]) => ({ k, label, kind: 'vol' })),
    { k: 'screenShake', label: 'Screen shake', kind: 'shake' }, { k: 'flashes', label: 'Flashes', kind: 'flash' },
    { k: 'steadyTelegraphs', label: 'Telegraphs', kind: 'tele' }, { k: 'scale', label: 'Scale', kind: 'scale' },
    { k: 'quality', label: 'Quality (on reload)', kind: 'quality' }, { k: 'back', label: 'Back', kind: 'back' }];
  const p = {
    open: false, sel: 0,
    /** @returns {'closed' | null} */
    command(cmd) {
      const s = sh.settings, r = rows[p.sel];
      if (cmd === 'up') { p.sel = (p.sel + rows.length - 1) % rows.length; sh.sfx('ui_move'); return null; }
      if (cmd === 'down') { p.sel = (p.sel + 1) % rows.length; sh.sfx('ui_move'); return null; }
      if (cmd === 'back' || (cmd === 'ok' && r.kind === 'back')) { p.open = false; sh.sfx('ui_back'); return 'closed'; }
      const dir = cmd === 'left' ? -1 : cmd === 'right' || cmd === 'ok' ? 1 : 0;
      if (!dir) return null;
      const cyc = (arr, v) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length];
      if (r.kind === 'vol') s.volumes[r.k] = Math.max(0, Math.min(1, Math.round((s.volumes[r.k] * 10 + dir)) / 10));
      else if (r.kind === 'shake') s.screenShake = cyc(SHAKE_LEVELS, s.screenShake);
      else if (r.kind === 'flash') s.flashes = !s.flashes;
      else if (r.kind === 'tele') s.steadyTelegraphs = !s.steadyTelegraphs;
      else if (r.kind === 'scale') s.scale = cyc(SCALES, s.scale);
      else if (r.kind === 'quality') s.quality = cyc(QUALITIES, s.quality);
      applySettings(s, { audio: sh.audio });
      if (r.kind === 'scale' && sh.renderer && typeof sh.renderer.setScale === 'function') sh.renderer.setScale(s.scale);   // RENDER R4: live
      sh.saveSettings();
      sh.sfx('ui_select');
      return null;
    },
    value(r) {
      const s = sh.settings;
      switch (r.kind) {
        case 'vol': return SLIDER[Math.round(s.volumes[r.k] * 10)];
        case 'shake': return SHAKE_NAMES[SHAKE_LEVELS.indexOf(s.screenShake)];
        case 'flash': return s.flashes ? 'Full' : 'Reduced';
        case 'tele': return s.steadyTelegraphs ? 'Steady' : 'Pulse';
        case 'scale': return SCALE_NAMES[SCALES.indexOf(s.scale)];
        case 'quality': return QUALITY_NAMES[QUALITIES.indexOf(s.quality)];
        default: return '';
      }
    },
    /** @param {number} tick */
    draw(tick) {
      const ui = sh.ui, U = ui.UIC;
      const x = 170, y = 70, w = 300, h = 18 + rows.length * 16 + 14;
      ui.panel(x, y, w, h, 'ink');
      ui.print('OPTIONS', 320, y - 18, 'display', 0, -1, -1, 1, -1, 'stone');
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i], yy = y + 18 + i * 16, on = i === p.sel;
        if (on) { sh.ui.dither(x + 6, yy - 4, w - 12, 16, 8); ui.icon('cursor_heart', x + 9 - ((tick % 60) < 8 ? 1 : 0), yy); }
        ui.print(r.label, x + 22, yy, 'body', on ? U.bright : U.dim, U.ink0, -1, 0, -1, 'stone');
        if (r.kind === 'vol') { ui.barP(x + w - 84, yy + 2, 70, 4, sh.settings.volumes[r.k], 1, on ? 'hero.soul_cyan' : 'ui.panel_text', -1); continue; }
        const v = p.value(r);
        if (v) ui.print(v, x + w - 14, yy, 'body', on ? U.cyan3 : U.text, U.ink0, -1, 2, -1, 'stone');
      }
      ui.print('Left / right to change.  Saved at once.', 320, y + h + 6, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
    },
  };
  return p;
}

/**
 * Pause overlay (drawn while the loop is paused; driven by DOM key commands).
 * @param {{ ui: any, settingsPanel: ReturnType<typeof createSettingsPanel>, onResume: () => void, onQuit: () => void, sfx: (n: string) => void, canQuit?: () => boolean }} sh
 *   canQuit (R4-fix): false hides 'Give up this life' (the dive, the death screens: there is no life to give up there)
 */
export function createPauseMenu(sh) {
  const FULL = ['Resume', 'Options', 'Give up this life'], SHORT = ['Resume', 'Options'];
  let items = FULL;
  const m = {
    open: false, sel: 0, frames: 0,
    show() { m.open = true; m.sel = 0; m.frames = 0; sh.settingsPanel.open = false; items = !sh.canQuit || sh.canQuit() ? FULL : SHORT; },
    /** the items shown (harness) */
    items: () => items.slice(),
    hide() { m.open = false; sh.settingsPanel.open = false; },
    /** true when a sub-panel is open (Esc goes back instead of resuming) */
    nested: () => m.open && sh.settingsPanel.open,
    command(cmd) {
      if (!m.open) return;
      if (sh.settingsPanel.open) { sh.settingsPanel.command(cmd); return; }
      if (cmd === 'up') { m.sel = (m.sel + items.length - 1) % items.length; sh.sfx('ui_move'); }
      else if (cmd === 'down') { m.sel = (m.sel + 1) % items.length; sh.sfx('ui_move'); }
      else if (cmd === 'back') { sh.sfx('ui_back'); sh.onResume(); }
      else if (cmd === 'ok') {
        sh.sfx('ui_select');
        if (m.sel === 0) sh.onResume();
        else if (m.sel === 1) { sh.settingsPanel.open = true; sh.settingsPanel.sel = 0; }
        else if (items === FULL) sh.onQuit();
      }
    },
    /** @param {number} _alpha */
    draw(_alpha) {
      if (!m.open) return;
      m.frames++;
      const ui = sh.ui, U = ui.UIC;
      ui.veil(9);
      if (sh.settingsPanel.open) { sh.settingsPanel.draw(m.frames); return; }
      ui.print('PAUSED', 320, 110, 'display', 0, -1, -1, 1, -1, 'stone');
      ui.panel(244, 138, 152, items.length === 3 ? 62 : 46, 'plate');
      ui.menu(items, 320, 148, m.sel, 1, m.frames, 0, 16);
      let kx = 236;
      kx += ui.keycap('Esc', kx, 330) + 4; ui.print('resume', kx, 331, 'small', U.dim, U.ink0, -1, 0, -1, 'stone'); kx += 32;
      kx += ui.keycap('Z', kx, 330) + 4; ui.print('select', kx, 331, 'small', U.dim, U.ink0, -1, 0, -1, 'stone');
    },
  };
  return m;
}
