// UI icons and small ornaments painted in code as ASCII art with a per-icon colour key. Every
// colour comes from the ui / hero ramps (palette.js), which are part of every realm's runtime
// palette, so the HUD stays on-palette in every realm (the determinism gate checks this).
// Icons register as art 'ui.<id>' (ARCHITECTURE §9), so the gallery and checks can bake them.
//
// Owner: SHELL. DOM-free (only writes PixelBufs).

import { PixelBuf } from '../art/pixelbuf.js';
import { MAT } from '../art/materials.js';
import { rampAt } from '../art/palette.js';
import { registerArt, hasArt } from '../art/registry.js';

/** Colour key shared by the icon art: one letter = one ramp step. */
export const ICON_KEY = Object.freeze({
  k: rampAt('ui.panel_ink', 0), K: rampAt('ui.panel_ink', 1), q: rampAt('ui.panel_ink', 2), Q: rampAt('ui.panel_ink', 3),
  t: rampAt('ui.panel_text', 0), T: rampAt('ui.panel_text', 1), W: rampAt('ui.panel_text', 2),
  c: rampAt('hero.soul_cyan', 0), C: rampAt('hero.soul_cyan', 1), s: rampAt('hero.soul_cyan', 2), S: rampAt('hero.soul_cyan', 3), x: rampAt('hero.soul_cyan', 4),
  r: rampAt('ui.light_fire_red', 0), R: rampAt('ui.light_fire_red', 1), o: rampAt('ui.light_fire_red', 2),
  y: rampAt('ui.light_earth_yellow', 0), Y: rampAt('ui.light_earth_yellow', 1), L: rampAt('ui.light_earth_yellow', 2),
  b: rampAt('ui.light_sky_blue', 0), B: rampAt('ui.light_sky_blue', 1), U: rampAt('ui.light_sky_blue', 2),
  g: rampAt('ui.light_water_green', 0), G: rampAt('ui.light_water_green', 1), V: rampAt('ui.light_water_green', 2),
  w: rampAt('ui.light_wind_white', 0), m: rampAt('ui.light_wind_white', 1), M: rampAt('ui.light_wind_white', 2),
  p: rampAt('ui.pickup_pearl', 0), P: rampAt('ui.pickup_pearl', 1),
  h: rampAt('ui.hp_red', 0), H: rampAt('ui.hp_red', 1), j: rampAt('ui.hp_red', 2),
  z: rampAt('ui.wrath', 1), Z: rampAt('ui.wrath', 2),
  e: rampAt('hero.hero_bone', 0), E: rampAt('hero.hero_bone', 1), f: rampAt('hero.hero_bone', 2),
  i: rampAt('hero.hero_ink', 1), I: rampAt('hero.hero_ink', 3),
  d: rampAt('ui.fading_grey', 0),
});

/** id -> rows ('.' transparent). Rows are joined with '/'. */
export const ICONS = Object.freeze({
  // the hero's heart-ember (health)
  heart: '..k...k../.kSk.kSk./kSxsksxSk/kSssssssk/kCsssssCk/.kCsssCk./..kCsCk../...kCk.../....k....',
  // the same heart with its light gone out (hp 0); never tint a coloured icon (off-palette)
  heart_out: '..k...k../.kQk.kQk./kQtqkqtQk/kQqqqqqQk/kqqqqqqqk/.kqqqqqk./..kqqqk../...kqk.../....k....',
  // butter lamp (Lamps, meta)
  lamp: '...o.../..oLo../..oLo../...Y.../.......' + '/kyYYYyk/.kyyyk./..kkk..',
  // counting bead (Beads)
  bead: '.kkk./kTWTk/kTTtk/ktttk/.kkk.',
  // joss paper coin (run currency)
  joss: '.kkkkk./kYLLLYk/kL.k.Lk/kLkkkLk/kL.k.Lk/kYLLLYk/.kkkkk.',
  // merit (a pearl in a soft cup)
  merit: '..kkk../.kPPpk./.kPpPk./k.kpk.k/kMmkmMk/.kmmmk./..kkk..',
  // incense stick with smoke
  incense: '..T../.T.../..t../..T../..R../..Y../..y../..y../.kyk.',
  // the Five Lights (boon patrons): abstract radiances, never figures (respect rules)
  sky: '...b.../.b.U.b./..UUU../bUUMUUb/..UUU../.b.U.b./...b...',
  wind: '.......' + '/..mmm../.m...m./....mM./..mMm../.m...../.mMMm../.......',
  fire: '...o.../..oo.../..oRo../.oRLRo./.RLLLR./.rRLRr./..rrr..',
  water: '...V.../...V.../..VGV../.VGGGV./.GGgGG./.gGGGg./..ggg..',
  earth: '.......' + '/.yyyyy./.yYLYy./.yLLLy./.yYLYy./.yyyyy./.......',
  // ui pointers and ornaments
  pointer: 's.../ss../sSs./ss../s...',
  pointer_flame: '.o../oLo./oLLo/.Ro./.r..',
  // the menu cursor: the hero's heart (S9b)
  cursor_heart: '.SS.ss./SxSssss/SSssssC/.ssssC./..ssC../...s...',
  corner: 'QQQ/Qq./Q..',
  knot: '.Q./QTQ/.Q.',
  skull_free: '.eee./eEEEe/eikie/.EEE./.e.e.', // used for the death screen killer marker (bone mask)
  arrow_up: '..T../.TTT./TTTTT',
  arrow_down: 'TTTTT/.TTT./..T..',
  // key cap frame for hints (the label is drawn on top in the small font)
  keycap: '.QQQQQQQ./QqqqqqqqQ/QqqqqqqqQ/QqqqqqqqQ/QqqqqqqqQ/QqqqqqqqQ/QKKKKKKKQ/.QQQQQQQ.',
});

/**
 * Paint an icon into a PixelBuf (material UI, unlit). Unknown letters throw.
 * @param {string} art @returns {PixelBuf}
 */
export function paintIcon(art) {
  const rows = art.split('/');
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const b = new PixelBuf(w, h, MAT.UI);
  for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === '.') continue;
    const c = ICON_KEY[ch];
    if (c === undefined) throw new Error(`icon colour key has no '${ch}'`);
    b.set(x, y, c, MAT.UI, 0, 0, 0, 0);
  }
  return b;
}

/** Register every icon as art 'ui.<id>' (idempotent). */
export function registerIcons() {
  for (const [id, art] of Object.entries(ICONS)) {
    const key = `ui.${id}`;
    if (hasArt(key)) continue;
    const probe = art.split('/');
    registerArt({ id: key, kind: 'ui', size: { w: Math.max(...probe.map((r) => r.length)), h: probe.length }, notes: 'SHELL ui icon (ASCII art, ui/hero ramps)', bake: () => paintIcon(art) });
  }
}
