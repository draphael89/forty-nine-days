// Draws the enemy system through the renderer: enemies (cached frame variants), projectiles,
// Joss drops, effects, and each enemy's own light. Owner: ENEMY builder (R4).
// No DOM use; the only renderer calls are atlas.add, sprite, particle and light/addLight.
// draw() and lights() allocate nothing once a frame variant has been uploaded.

import { LAYER } from '../../../engine/render/layers.js';
import { rampAt } from '../../../engine/art/palette.js';
import { getFrameSet, frameIndex, frameVariant, variantKey } from './frames.js';
import { PROPS } from './props.js';
import { TUNING, VERB } from '../data.js';
import { PK } from '../projectiles.js';

const COIN_NAMES = ['coin0a', 'coin0b', 'coin1a', 'coin1b', 'coin2a', 'coin2b'], PAPER_NAMES = ['paper0a', 'paper0b', 'paper1a', 'paper1b'];
const WHITE = 0xffffff, PALE = rampAt('preta.bone_ochre', 4);
const EMBER = rampAt('preta.lantern_vermilion', 3), LANTERN = rampAt('preta.lantern_vermilion', 3);

/** which art set an enemy uses right now (the Broker's split abacus is its own set) */
export const artKeyOf = (e) => (e.type === 'bone_broker' && e.shield === false ? 'bone_broker#split' : e.type);

/** frame + variant for an enemy this tick: { set, clip, frame, key } (reused object) */
const PICK = { set: null, clip: null, frame: null, key: 'plain', index: 0 };
export function pickFrame(e, tick, steady = false) {
  const set = getFrameSet(artKeyOf(e));
  const clip = set.clips[e.anim.name] ?? set.clips.idle;
  const idx = frameIndex(clip, e.anim.t, e.anim.dur);
  const frame = clip.frames[idx];
  PICK.set = set; PICK.clip = clip; PICK.frame = frame; PICK.index = idx; PICK.key = variantKey(e, frame, tick, steady);
  return PICK;
}

/** @param {any} renderer */
export function createEnemyView(renderer) {
  /** @type {WeakMap<object, any>} PixelBuf -> atlas Region */
  const regions = new WeakMap();
  let uploads = 0;
  /** look the buffer up first; the atlas key is only built the one time a buffer is uploaded */
  const upload = (buf, name) => { const r = renderer.atlas.add('enemy|' + name, buf, 'static'); regions.set(buf, r); uploads++; return r; };
  const regionOf = (buf, name) => regions.get(buf) ?? upload(buf, name);
  const frameRegion = (buf, p) => regions.get(buf) ?? upload(buf, `${p.set.type}|${p.clip.name}|${p.index}|${p.key}`);
  const propRegion = (name) => regionOf(PROPS[name].buf, 'prop|' + name);
  const hasLight = typeof renderer.light === 'function';
  const L = { x: 0, y: 0, z: 14, radius: 0, color: 0, intensity: 0, flicker: 0, castsShadow: false };
  const light = (x, y, z, radius, color, intensity, flicker) => {
    if (hasLight) renderer.light(x, y, z, radius, color, intensity, flicker, false);
    else { L.x = x; L.y = y; L.z = z; L.radius = radius; L.color = color; L.intensity = intensity; L.flicker = flicker; renderer.addLight(L); }
  };

  const view = {
    get uploads() { return uploads; },
    /** paint and upload every frame of a type now (room load), so no spawn hitches mid-fight */
    prewarm(type) {
      const set = getFrameSet(type);
      for (const c of Object.values(set.clips)) c.frames.forEach((f, i) => { regionOf(f.cr.buf, `${type}|${c.name}|${i}|plain`); if (f.rim) { regionOf(frameVariant(set, f, 'rimA'), `${type}|${c.name}|${i}|rimA`); regionOf(frameVariant(set, f, 'rimB'), `${type}|${c.name}|${i}|rimB`); } });
      return set.frames;
    },

    /** @param {any} sys enemy system @param {number} alpha interpolation 0..1 */
    draw(sys, alpha = 1) {
      const list = sys.enemies, tick = sys.tick, steady = sys.steadyTelegraphs;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const p = pickFrame(e, tick, steady), f = p.frame, cr = f.cr;
        const buf = frameVariant(p.set, f, p.key);
        const bx = e.px + (e.body.x - e.px) * alpha, by = e.py + (e.body.y - e.py) * alpha;
        // a flyer's art pivots on its body centre (alive or falling); a walker's on its feet
        const pivX = Math.round(bx + e.w / 2), pivY = Math.round(e.flyer ? by + e.h / 2 : by + e.h);
        const flip = e.facing < 0;
        const x = flip ? pivX - (cr.w - cr.ax) : pivX - cr.ax, y = pivY - cr.ay;
        // hit flash: 2 f white, then a pale tint that fades (DESIGN_LOCK player.tuning hit_flash)
        let fc = WHITE, fa = 0;
        if (e.flashT > TUNING.flash_tint_f) fa = 1; else if (e.flashT > 0) { fc = PALE; fa = 0.55 * (e.flashT / TUNING.flash_tint_f); }
        renderer.sprite(frameRegion(buf, p), x, y, LAYER.ACTORS, 96 + (e.id & 31), flip, fc, fa);
      }
      // Joss drops
      const J = sys.joss.items, jr = propRegion('joss'), jp = PROPS.joss;
      for (let i = 0; i < J.length; i++) if (J[i].alive) renderer.sprite(jr, Math.round(J[i].x - jp.ax), Math.round(J[i].y - jp.ay + (((tick + J[i].id * 7) >> 4) & 1)), LAYER.ACTORS, 90);
      // projectiles
      const P = sys.projectiles.pool, ab = steady || ((tick >> 2) & 1) === 0 ? 0 : 1;
      for (let i = 0; i < P.length; i++) {
        const q = P[i];
        if (!q.alive) continue;
        let name;
        if (q.kind === PK.COIN) name = COIN_NAMES[(((q.age >> 2) + (q.seed & 3)) % 3) * 2 + ab];
        else name = q.life - q.age < 14 ? 'paper2a' : PAPER_NAMES[((((q.age >> 2) + (q.seed & 1)) & 1)) * 2 + ab];
        const pr = PROPS[name];
        const x = q.px + (q.x - q.px) * alpha, y = q.py + (q.y - q.py) * alpha;
        renderer.sprite(propRegion(name), Math.round(x - pr.ax), Math.round(y - pr.ay), LAYER.ACTORS, 140);
      }
      sys.fx.draw(renderer, LAYER.FRONT);
    },

    /** each enemy's own light: the ember belly, the moth's lantern (radius 40, doubled in its wind-up), burning paper */
    lights(sys) {
      const list = sys.enemies;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const fade = e.dying ? Math.max(0, 1 - e.st / 40) : 1;
        if (fade <= 0) continue;
        // R4-fix (characters critic 9): the belly LIGHTS the torso and the floor under it (0.5 at radius 26 was a dim ring)
        if (e.type === 'needle_neck') light(e.cx + e.facing * 3, e.feetY - 15, 12, 34, EMBER, 0.85 * fade * (e.emis ?? 1), 0.25);
        else if (e.type === 'lantern_moth') light(e.cx, e.cy, 16, VERB.lantern_moth.light_radius, LANTERN, 0.85 * (e.lightK ?? 1) * fade, 0.15);
      }
      const P = sys.projectiles.pool;
      let n = 0;
      for (let i = 0; i < P.length && n < 8; i++) if (P[i].alive && P[i].kind === PK.PAPER) { light(P[i].x, P[i].y - 2, 8, 14, LANTERN, 0.45, 0.4); n++; }
    },
  };
  return view;
}
