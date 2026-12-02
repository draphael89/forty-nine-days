// The training dummy: a mooring post dressed as a practice effigy (sackcloth head and body bound
// with rope on a crossbar, a red prayer-flag band, paper charms on the arms). A kit target with the
// standard hit reaction (target.js), painted in code, drawn in four bands that shear with the
// target's lean spring so it rocks when struck. Fixture and tutorial prop. Owner: COMBAT (R4).
//
// Ramps: hero.ferry_wood (post and burlap), ui.light_fire_red (flag, charms),
// ui.light_earth_yellow (rope, straw): hero.* and ui.* ramps are in every realm's snap palette, so
// the dummy can stand in any room. No reference crop (not a WORLD_BIBLE creature); it follows the
// LOCK rules for actors: 1 px outline one step under its darkest fill, three value groups.

import { PixelBuf, bulge } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt, HERO_OUTLINE } from '../../engine/art/palette.js';
import { LAYER } from '../../engine/render/layers.js';
import { hash2 } from '../../engine/core/rng.js';
import { createTarget } from './target.js';

export const DUMMY = Object.freeze({ w: 26, h: 42, ax: 13, ay: 41, hurt: [16, 34] });
const BANDS = [[0, 12], [12, 10], [22, 10], [32, 10]];   // [y, h] head, shoulders, body, post foot
const DEAD_TINT = rampAt('ui.panel_text', 0);            // a slumped dummy is dimmed (multiply tint) until it stands back up

/** @returns {PixelBuf} 26 x 42, feet centre at (13, 41) */
export function paintDummy() {
  const W = DUMMY.w, H = DUMMY.h, b = new PixelBuf(W, H, MAT.ACTOR);
  const wood = (i) => rampAt('hero.ferry_wood', i), cloth = (i) => rampAt('ui.light_wind_white', i);
  const red = (i) => rampAt('ui.light_fire_red', i), straw = (i) => rampAt('ui.light_earth_yellow', i);
  const cx = 13;
  // post: 3 px, lit on the left, split grain line
  for (let y = 5; y <= 40; y++) for (let x = -1; x <= 1; x++) b.set(cx + x, y, wood(x < 0 ? 3 : x === 0 ? 2 : 1), MAT.ACTOR, 4 + (x === 0 ? 1 : 0), 0);
  for (const y of [31, 34, 37]) b.set(cx, y, wood(1), MAT.ACTOR, 4, 0);
  // foot: two wedges and a peg
  for (let y = 37; y <= 40; y++) for (let x = -(y - 35); x <= y - 35; x++) if (Math.abs(x) > 1) b.set(cx + x, y, wood(y === 37 || Math.abs(x) === y - 35 ? 2 : 1), MAT.ACTOR, 3, 0);
  b.set(cx - 4, 40, wood(0), MAT.ACTOR, 3, 0); b.set(cx + 4, 40, wood(0), MAT.ACTOR, 3, 0);
  // crossbar (arms)
  for (let x = 2; x <= 23; x++) { b.set(x, 14, wood(x < 12 ? 3 : 2), MAT.ACTOR, 5, 0); b.set(x, 15, wood(1), MAT.ACTOR, 5, 0); }
  // body: a sack, wider at the shoulders, tied at the waist
  for (let y = 16; y <= 31; y++) {
    const t = (y - 16) / 15, half = y === 25 ? 4 : Math.round(6.4 - 2.2 * Math.abs(t - 0.3) - (t > 0.7 ? (t - 0.7) * 6 : 0));
    for (let x = -half; x <= half; x++) {
      const u = (x + half + 0.5) / (2 * half + 1);
      const fold = hash2(7, ((x + 20) >> 1) + ((y >> 2) * 31)) % 9 === 0;
      // weathered sackcloth: the mid grey carries the mass, one lighter step only on the lit shoulder
      const lit = u + t * 0.6 < 0.4, shade = u - t * 0.25 > 0.62 || fold || t > 0.86;
      // burlap in the wood ramp's warm tans: a neutral grey sack turns soul-cyan under the hero's heart-light
      b.set(cx + x, y, shade ? wood(2) : lit ? straw(2) : wood(3), MAT.ACTOR_CLOTH, 6 + bulge(u, 3), 0);
    }
  }
  // seam stitches down the front (the side facing right) and the rope belt
  for (let y = 18; y <= 30; y += 2) b.set(cx + 3, y, wood(0), MAT.ACTOR_CLOTH, 8, 0);
  for (let x = -4; x <= 4; x++) { b.set(cx + x, 25, straw(x < -1 ? 2 : 1), MAT.ACTOR, 9, 0); }
  b.set(cx - 5, 26, straw(1), MAT.ACTOR, 8, 0); b.set(cx - 5, 27, straw(0), MAT.ACTOR, 8, 0); b.set(cx - 6, 28, straw(1), MAT.ACTOR, 8, 0);
  // head: a stuffed ball with a tied top-knot
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    if (Math.hypot(x * 1.0, y * 1.05) > 4.9) continue;
    const u = (x + 5.5) / 11;
    b.set(cx + x, 7 + y, x + y < -3 ? straw(2) : x > 2 || y > 3 ? wood(2) : wood(3), MAT.ACTOR_CLOTH, 8 + bulge(u, 3), 0);
  }
  b.set(cx, 1, wood(3), MAT.ACTOR_CLOTH, 8, 0); b.set(cx - 1, 1, straw(1), MAT.ACTOR, 8, 0);
  // the red band round the brow, its tail hanging down the back (left)
  for (let x = -5; x <= 5; x++) if (Math.hypot(x, -2 * 1.05) <= 4.9) { b.set(cx + x, 5, red(x < -1 ? 2 : 1), MAT.ACTOR_CLOTH, 11, 0); b.set(cx + x, 6, red(x > 2 ? 0 : 1), MAT.ACTOR_CLOTH, 11, 0); }
  for (let k = 0; k < 7; k++) { b.set(cx - 6 - (k > 3 ? 1 : 0), 6 + k, red(k < 2 ? 1 : k < 5 ? 1 : 0), MAT.ACTOR_CLOTH, 9, 0); if (k > 0 && k < 6) b.set(cx - 7 - (k > 3 ? 1 : 0), 6 + k, red(k < 4 ? 2 : 1), MAT.ACTOR_CLOTH, 9, 0); }
  // one stitched cross for an eye, facing right
  for (const [x, y] of [[2, 8], [3, 9], [4, 8], [2, 10], [4, 10]]) if ((x + y) % 2 === 0) b.set(cx + x, y, wood(0), MAT.ACTOR_CLOTH, 10, 0);
  b.set(cx + 3, 9, wood(0), MAT.ACTOR_CLOTH, 10, 0);
  // rope lashing at the neck, straw poking out of the collar and the arm ends
  for (let x = -2; x <= 2; x++) b.set(cx + x, 12, straw(x < 0 ? 2 : 1), MAT.ACTOR, 9, 0);
  b.set(cx - 2, 13, straw(0), MAT.ACTOR, 9, 0); b.set(cx + 2, 13, straw(0), MAT.ACTOR, 9, 0);
  for (const [x, y, i] of [[1, 13, 2], [0, 12, 1], [24, 13, 2], [25, 12, 1]]) b.set(x, y, straw(i), MAT.ACTOR, 6, 0);
  // paper charms hanging from the arms
  for (const x0 of [4, 21]) for (let k = 0; k < 6; k++) { b.set(x0, 16 + k, red(k === 5 ? 0 : 1), MAT.ACTOR_CLOTH, 5, 0); if (k < 4) b.set(x0 + (x0 < 12 ? 1 : -1), 16 + k, red(k < 2 ? 2 : 1), MAT.ACTOR_CLOTH, 5, 0); }
  b.deriveNormals({ strength: 0.8 });
  b.outline(HERO_OUTLINE);
  return b;
}

/**
 * @param {{ kit: any, id?: number, x: number, y: number, hp?: number, poise?: number, knockMult?: number,
 *           respawnF?: number, elite?: boolean, joss?: [number, number] | null }} o  x = centre, y = feet
 */
export function createDummy(o) {
  const t = createTarget({ id: o.id ?? 900, x: o.x, y: o.y, w: DUMMY.hurt[0], h: DUMMY.hurt[1], hp: o.hp ?? 60, poise: o.poise ?? 0,
    knockMult: o.knockMult ?? 1, respawnF: o.respawnF ?? 70, elite: o.elite, joss: o.joss });
  o.kit.addTarget(t);
  const art = paintDummy();
  /** @type {any[]} */ const regions = [];
  /** @type {any} */ let uploadedTo = null;
  const bands = BANDS.map(([y, h]) => { const p = new PixelBuf(DUMMY.w, h, MAT.ACTOR); p.blit(art, 0, -y); return p; });
  const dummy = {
    target: t, art,
    /**
     * @param {any} r renderer @param {number} loopTick @param {number} alpha @param {(t: any, tick: number) => number} flash kit.flash
     */
    draw(r, loopTick, alpha, flash) {
      if (uploadedTo !== r) { for (let i = 0; i < bands.length; i++) regions[i] = r.atlas.add(`combat.dummy.${i}`, bands[i], 'static'); uploadedTo = r; }
      const fx = Math.round(t.prevX + (t.x - t.prevX) * alpha) + (t.w >> 1), fy = Math.round(t.prevY + (t.y - t.prevY) * alpha) + t.h;
      const amt = flash(t, loopTick);
      // dead: slumped away from the last blow and dimmed until it stands back up
      const lean = t.dead ? t.lastHitFrom * Math.min(7, 2 + t.deadTicks * 0.6) : Math.max(-6, Math.min(6, t.lean));
      const tint = t.dead ? DEAD_TINT : 0xffffff;
      for (let i = 0; i < bands.length; i++) {
        const k = [1, 0.62, 0.3, 0][i], drop = t.dead ? [3, 2, 1, 0][i] : 0;
        r.sprite(regions[i], fx - DUMMY.ax + Math.round(lean * k), fy - DUMMY.ay + BANDS[i][0] + drop, LAYER.ACTORS, 100 + i, false, 0xffffff, amt, tint, 0);
      }
    },
  };
  return dummy;
}
