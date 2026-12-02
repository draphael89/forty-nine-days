// Moha's view: paints and caches every clip frame (art.js), and draws the boss, his orbs, the snore's
// fog wave, the piglet and his lights. Owner: DEVA enemy + boss builder (R5). No DOM use: the only
// renderer calls are atlas.add, sprite, particle and light. Nothing is allocated per frame once a frame
// has been uploaded.

import { LAYER } from '../../../engine/render/layers.js';
import { rampAt } from '../../../engine/art/palette.js';
import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { cropFig, withRim } from '../../enemies/art/paint.js';
import { CLIPS, DARK_OF, paintClipFrame } from './art.js';
import { MOHA_TUNING as T, ARENA } from './data.js';

const GOLD = [rampAt('deva.antique_gold', 2), rampAt('deva.antique_gold', 3), rampAt('deva.antique_gold', 4)];
const WR = [rampAt('ui.wrath', 2), rampAt('ui.wrath', 1)];
const FOG = [rampAt('deva.dusk_haze', 0), rampAt('deva.wilt_lilac', 4), rampAt('deva.dusk_haze', 1)];
const PALE = rampAt('deva.dusk_haze', 3), WHITE = 0xffffff;

/** clip frame cache (module level: the art never changes) */
const SETS = new Map();
export function clipSet(name) {
  let s = SETS.get(name);
  if (s) return s;
  const c = CLIPS[name];
  if (!c) throw new Error(`moha: no clip '${name}'`);
  let acc = 0;
  const frames = c.frames.map((f) => {
    const out = paintClipFrame(name, f), cr = cropFig(out.fig), ticks = f.ticks ?? f.w ?? 1;
    const fr = { cr, start: acc, ticks, rim: !!f.rim, plain: cr.buf, rimA: f.rim ? withRim(cr, 1, null) : null, rimB: f.rim ? withRim(cr, 0, null) : null, meta: out };
    acc += ticks;
    return fr;
  });
  s = { name, loop: !!c.loop, total: acc, frames };
  SETS.set(name, s);
  return s;
}
export function frameAt(set, t, dur) {
  const n = set.frames.length;
  let u;
  if (set.loop) u = ((t % set.total) + set.total) % set.total;
  else { u = dur > 0 ? (t / dur) * set.total : t; if (u >= set.total) return set.frames[n - 1]; }
  let k = n - 1;
  while (k > 0 && set.frames[k].start > u) k--;
  return set.frames[k];
}
/** the clip the fight asked for, in the form it has now (P3: the dark boar) */
export function clipFor(F) {
  const n = F.anim.name;
  if (F.phase === 3 && DARK_OF[n]) return DARK_OF[n];
  return n;
}

/** orb sprites per radius (3..14) and rim half */
const ORB = [];
function orbSprite(r, half) {
  const key = r * 2 + half;
  if (ORB[key]) return ORB[key];
  const s = r * 2 + 3, b = new PixelBuf(s, s, MAT.ACTOR_EMISSIVE), c = s / 2;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
    if (d > r + 0.6) continue;
    const edge = d > r - 0.6;
    const col = edge ? WR[half] : d < r * 0.35 ? GOLD[2] : (x + y < s - 1 ? GOLD[1] : GOLD[0]);
    b.set(x, y, col, MAT.ACTOR_EMISSIVE, 6, edge ? 128 : d < r * 0.35 ? 70 : 40, 0, 0);
  }
  ORB[key] = b;
  return b;
}

export function createMohaView(renderer) {
  const reg = new WeakMap();
  let n = 0;
  const region = (buf) => { let g = reg.get(buf); if (!g) { g = renderer.atlas.add('moha|' + (n++), buf, 'static'); reg.set(buf, g); } return g; };
  const V = {
    /** paint + upload every clip now (room load) */
    prewarm() { let k = 0; for (const name of Object.keys(CLIPS)) for (const f of clipSet(name).frames) { region(f.plain); if (f.rimA) { region(f.rimA); region(f.rimB); } k++; } for (let r = 3; r <= 14; r++) { region(orbSprite(r, 0)); region(orbSprite(r, 1)); } return k; },

    draw(F, alpha = 1, tick = 0, steady = false) {
      if (F.state === 'done') return;
      const set = clipSet(clipFor(F)), fr = frameAt(set, F.anim.t, F.anim.dur);
      const pulse = steady || ((tick >> 2) & 1) === 0;
      const buf = F.rim && fr.rim ? (pulse ? fr.rimA : fr.rimB) : fr.plain;
      const x = Math.round(F.px + (F.x - F.px) * alpha), y = Math.round(F.py + (F.y - F.py) * alpha);
      const flip = F.facing < 0, cr = fr.cr;
      let fc = WHITE, fa = 0;
      if (F.flashT > 6) fa = 1; else if (F.flashT > 0) { fc = PALE; fa = 0.5 * (F.flashT / 6); }
      renderer.sprite(region(buf), flip ? x - (cr.w - cr.ax) : x - cr.ax, y - cr.ay, LAYER.ACTORS, 60, flip, fc, fa);
      // orbs
      for (const q of F.orbs) {
        if (!q.alive) continue;
        if (q.pop > 0) {
          const rr = q.r + q.pop * 1.6, m = Math.ceil(rr * 6);
          for (let k = 0; k < m; k += 2) { const a = (k / m) * Math.PI * 2; renderer.particle(Math.round(q.x + Math.cos(a) * rr), Math.round(q.y + Math.sin(a) * rr), LAYER.FRONT, GOLD[2], 0.6 * (1 - q.pop / 12)); }
          continue;
        }
        const r = Math.max(3, Math.min(14, Math.round(q.r))), b = orbSprite(r, pulse ? 0 : 1);
        renderer.sprite(region(b), Math.round(q.x - b.w / 2), Math.round(q.y - b.h / 2), LAYER.ACTORS, 150);
      }
      // the snore's fog wave: two rolling fronts of lilac haze along the floor
      const W = F.wave;
      if (W.alive) {
        const top = ARENA.FLOOR - T.snore.wave_h;
        for (const s of [-1, 1]) {
          const fx = W.x0 + s * W.dist, fade = 1 - W.dist / T.snore.reach_px;
          for (let yy = top; yy < ARENA.FLOOR; yy++) {
            const h = (yy - top) / T.snore.wave_h, wid = Math.round(4 + h * 10 + Math.sin((yy + W.age) * 0.4) * 2);
            for (let dx = -wid; dx <= 2; dx++) {
              if (((dx + yy + (W.age >> 1)) & 3) === 0 && h < 0.5) continue;
              const px = Math.round(fx + s * dx);
              if (px < 0 || px >= ARENA.W) continue;
              renderer.particle(px, yy, LAYER.FRONT, FOG[(dx + yy) & 1 ? 0 : (h > 0.6 ? 2 : 1)], 0.15 * fade);
            }
          }
        }
      }
    },

    lights(F) {
      if (F.state === 'done') return;
      const tick = F.tick;
      if (F.form === 'piglet') { renderer.light(F.x, F.y - 6, 14, 60, PALE, 0.6, 0, false); return; }
      if (F.phase === 3 || (F.phase === 2 && F.state === 'shift' && F.form === 'boar')) {
        // his fading halo: the only light of the Hunt
        const k = F.haloK();
        renderer.light(F.x + F.facing * 10, F.y - 82, 22, T.halo.radius * (0.55 + 0.45 * k), GOLD[2], T.halo.intensity * k, 0.04, false);
      } else if (F.form === 'seated') {
        // the mask glows in Dreams; otherwise a small warm sheen on the gold
        const glow = F.state === 'tell' && F.attack === 'dreams' ? 1 : 0;
        renderer.light(F.x + 4, F.y - 104, 20, 40 + glow * 50, GOLD[2], 0.25 + glow * 0.6, 0, false);
      }
      for (const q of F.orbs) if (q.alive && q.pop === 0) renderer.light(q.x, q.y, 16, 24 + q.r * 2, GOLD[1], 0.6, 0.05, false);
      void tick;
    },
  };
  return V;
}
