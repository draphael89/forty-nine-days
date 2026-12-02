// The Divided Coil: drawing and lights. Owner: NARAKA enemy + boss builder (R5). No DOM; renderer calls only
// (atlas.add, sprite, rect, light). Allocation-free per frame once every buffer has been uploaded (prewarm()).
//
// Layers: the body inside the ice wall is drawn VEILED on the back plane (it reads as a shape seen through the ice);
// the parts that broke out are drawn in full on the actor plane. The skin is the frost-pale ghost. The defeat
// pales the body from the tail to the head into pearl, then a 1 px line of light, then the small snake.

import { LAYER } from '../../../engine/render/layers.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { MAT } from '../../../engine/art/materials.js';
import { headBuf, discBuf, snakeBuf, allBuffers, pitchIndex, radiusIndex, radiusAt, DIRS } from './art.js';
import { COIL_TUNING as T, ARENA as A } from './data.js';
import { DISCS } from './coil.js';

const MOLT = RAMPS['naraka.molten'], ICE = RAMPS['naraka.lotus_ice'], FROST = RAMPS['naraka.frost_lavender'], INK = RAMPS['naraka.abyss_ink'], PEARL = RAMPS['ui.pickup_pearl'];
const TWO_PI = Math.PI * 2;
const dirIndex = (a) => ((Math.round((a / TWO_PI) * DIRS) % DIRS) + DIRS) % DIRS;

/** @param {any} r renderer */
export function createCoilView(r) {
  const regions = new WeakMap();
  const reg = (b) => { let g = regions.get(b.buf); if (!g) { g = r.atlas.add('coil|' + b.key, b.buf, 'static'); regions.set(b.buf, g); } return g; };
  const put = (b, x, y, layer, z, flip = false, flash = 0) => {
    const g = reg(b), px = Math.round(x), py = Math.round(y);
    r.sprite(g, flip ? px - (b.buf.w - b.ax) : px - b.ax, py - b.ay, layer, z, flip, 0xffffff, flash);
  };
  const hasLight = typeof r.light === 'function';
  const light = (x, y, z, rad, c, k, fl) => { if (hasLight && k > 0.01) r.light(x, y, z, rad, c, k, fl, false); };

  /** the trail body: discs tail -> head; `mode` for the inside parts, `outMode` for the parts out of the wall */
  function drawBody(body, n, outMode, inMode, boss, ghost) {
    for (let k = n - 1; k >= 0; k--) {
      const x = body[k * 4], y = body[k * 4 + 1], a = body[k * 4 + 2], out = body[k * 4 + 3] > 0;
      const t = (k + 1) / DISCS, ri = radiusIndex(radiusAt(t)), dk = dirIndex(a);
      let mode = out ? outMode : inMode;
      if (!ghost && boss) {
        if (boss.dying && t >= 1 - boss.paleK) mode = 'pearl';
        else if (out && boss.broken > 0 && k >= 1 && k < 1 + boss.broken * 2 && (k & 1)) mode = 'broken';
      }
      if (!ghost && boss?.dying && boss.paleK >= 1) { r.rect(Math.round(x), Math.round(y), 2, 1, LAYER.ACTORS, 60, PEARL[1], MAT.FX, 0.9); continue; }
      put(discBuf(dk, ri, mode, 0), x, y, out ? LAYER.ACTORS : LAYER.BACK, out ? 60 + ((DISCS - k) >> 1) : 230, false, ghost ? 0 : boss && boss.flashT > 6 && out ? 0.9 : 0);
    }
  }

  /** the head at the trail's head, pitched by the neck's direction */
  function drawHead(hx, hy, body, n, variant, layer, jaw, flash = 0) {
    let a = 0;
    if (n > 0) a = Math.atan2(hy - body[1], hx - body[0]);
    const fx = Math.cos(a), facing = fx >= 0 ? 1 : -1, pitch = Math.atan2(Math.sin(a), Math.abs(fx)) * 180 / Math.PI;
    put(headBuf(pitchIndex(pitch), jaw, variant), hx, hy, layer, layer === LAYER.ACTORS ? 100 : 240, facing < 0, flash);
    return facing;
  }

  /** the ring: discs round a circle, the scale rows sliding with the roll; `k` 0..1 how much of it has closed */
  function drawRing(cx, cy, k, roll, mode, layer, rimOn, tick) {
    const R = T.ring_r, rm = R - T.ring_band / 2, N = 30, ri = radiusIndex(T.ring_band / 2), ph = ((Math.floor((-roll * rm) / 2) % 4) + 4) % 4;
    const m = Math.max(1, Math.round(N * k));
    for (let i = 0; i < m; i++) {
      const th = -Math.PI / 2 + (i / N) * TWO_PI, x = cx + Math.cos(th) * rm, y = cy + Math.sin(th) * rm;
      put(discBuf(dirIndex(th + Math.PI / 2), ri, mode, mode === 'plain' ? ph : 0), x, y, layer, 80 + (i & 7));
    }
    // the head biting its own tail at the top of the ring
    if (k >= 0.95) put(headBuf(pitchIndex(30), 1, mode === 'plain' ? (rimOn ? (((tick >> 2) & 1) ? 'rimB' : 'rimA') : 'plain') : mode), cx - 6, cy - rm - 4, layer, 120, false);
  }

  /** a Tail Sweep's tail: tapering discs from the side wall out to the tip */
  function drawTail(inst, mode, own) {
    const p = inst.p, y = p.y - T.sweep_h / 2, edge = p.dir > 0 ? own.wallL - 4 : own.wallR + 4, tip = inst.tipX;
    const len = Math.abs(tip - edge), n = Math.max(1, Math.floor(len / 7));
    for (let i = n; i >= 0; i--) {
      const u = i / n, x = edge + (tip - edge) * (1 - u), yy = y + Math.sin(u * 6 + inst.t * 0.4) * 2 * (1 - u);
      put(discBuf(p.dir > 0 ? 0 : 8, radiusIndex(4 + 4 * u), mode, 0), x, yy, LAYER.ACTORS, 70);
    }
  }

  /** the crack in the ice where the head will break out: grows over the tell */
  function drawCrack(x, y, k, seed) {
    const arms = 5, len = 6 + 16 * k;
    for (let a = 0; a < arms; a++) {
      let px = x, py = y, ang = (a / arms) * TWO_PI + seed * 0.7;
      for (let s = 0; s < len; s++) {
        ang += (((seed * 31 + a * 17 + s * 7) % 13) - 6) * 0.04;
        px += Math.cos(ang); py += Math.sin(ang) * 0.8;
        r.rect(Math.round(px), Math.round(py), 1, 1, LAYER.BACK, 250, s < 3 ? FROST[4] : s % 4 === 0 ? INK[1] : FROST[2], MAT.FX, s < 3 ? 0.5 : 0.15);
      }
    }
  }

  /** the side walls closing in (phase 2): faceted ice slabs, cold rims */
  function drawWalls(boss) {
    const k = boss.phase >= 1 ? (boss.state === 'phase' && boss.phase === 1 ? Math.min(1, boss.st / 30) : 1) : 0;
    if (k <= 0 || boss.dying) return;
    for (let side = -1; side <= 1; side += 2) {
      const w = Math.round((boss.wallL - A.WALL_L) * k), x0 = side < 0 ? A.WALL_L : A.WALL_R - w;
      for (let y = 0; y < A.FLOOR; y += 4) {
        const band = ((y >> 2) + (side < 0 ? 0 : 1)) % 3;
        r.rect(x0, y, w, 4, LAYER.PLAY, 200, band === 0 ? ICE[2] : band === 1 ? ICE[1] : ICE[3], MAT.ICE, 0.14, 6);
      }
      const ex = side < 0 ? x0 + w - 1 : x0;
      r.rect(ex, 0, 1, A.FLOOR, LAYER.PLAY, 201, FROST[3], MAT.ICE, 0.12, 8);
      r.rect(ex - side, 0, 1, A.FLOOR, LAYER.PLAY, 201, FROST[1], MAT.ICE, 0, 7);
    }
  }

  const v = {
    prewarm() { for (const b of allBuffers()) reg(b); },

    /** @param {any} boss @param {number} tick @param {boolean} steady */
    draw(boss, tick, steady = false) {
      if (boss.dead) return;
      const pulse = steady || ((tick >> 2) & 1) === 0;
      drawWalls(boss);
      // the skin first (behind)
      const sk = boss.skin;
      if (sk && !boss.dying) {
        const tr = sk.trail, hx = tr.hx(), hy = tr.hy();
        let ring = null, tail = null;
        for (let i = 0; i < boss.replays.length; i++) { const q = boss.replays[i]; if (!q.live) continue; if (q.form === 1) ring = q; if (q.id === 'sweep' && q.t >= q.tg) tail = q; }
        if (ring) drawRing(ring.ringX, ring.ringY, ring.ringK, ring.ringA, 'ghost', LAYER.ACTORS, false, tick);
        else {
          drawBody(sk.body, sk.bodyN, 'ghost', 'ghost', null, true);
          drawHead(hx, hy, sk.body, sk.bodyN, sk.rim ? (pulse ? 'gRimA' : 'gRimB') : 'ghost', tr.breach >= 0 ? LAYER.ACTORS : LAYER.BACK, 1);
        }
        if (tail) drawTail(tail, 'ghost', sk);
      }
      const inst = boss.inst, inMove = boss.state === 'move';
      // tells drawn into the ice: the crack where the head breaks out
      if (inMove && (inst.id === 'breach' || inst.id === 'spit') && inst.t < inst.tg + 6) drawCrack(inst.p.bx, inst.p.by + 10, Math.min(1, inst.t / Math.max(1, inst.tg)), (inst.attackId & 7) + 1);
      if (boss.form === 1 && inMove) { drawRing(inst.ringX, inst.ringY, inst.ringK, inst.ringA, 'plain', LAYER.ACTORS, !!inst.rim, tick); return; }
      const tr = boss.trail, hx = tr.hx(), hy = tr.hy(), out = tr.breach >= 0;
      drawBody(boss.body, boss.bodyN, 'plain', 'veiled', boss, false);
      if (inMove && inst.id === 'sweep' && inst.t >= inst.tg) drawTail(inst, 'plain', boss);
      if (boss.dying) {
        if (boss.paleK < 1) drawHead(hx, hy, boss.body, boss.bodyN, boss.paleK > 0.85 ? 'pearl' : 'plain', LAYER.ACTORS, 0);
        else { const sn = snakeBuf((tick >> 3) & 3); put(sn, boss.snakeX, boss.snakeY, LAYER.ACTORS, 120, ((tick >> 5) & 1) === 1); }
        return;
      }
      const rim = boss.rim;
      const variant = rim ? (pulse ? 'rimA' : 'rimB') : out ? 'plain' : 'veiled';
      // the head is in front of the ice while it presses on it (a tell) or is out
      drawHead(hx, hy, boss.body, boss.bodyN, variant, out || rim ? LAYER.ACTORS : LAYER.BACK, boss.jaw, boss.flashT > 6 ? 0.9 : boss.flashT > 0 ? 0.35 : 0);
    },

    /** the boss light: a molten eye whose radius grows each phase (the foundry burns brighter as it angers) */
    lights(boss, tick) {
      if (boss.dead) return;
      const tr = boss.trail, hx = tr.hx(), hy = tr.hy(), out = tr.breach >= 0, k = boss.lightK();
      if (boss.dying) {
        if (boss.paleK >= 1) light(boss.snakeX, boss.snakeY, 16, 56, PEARL[1], 0.7, 0);
        else light(hx, hy, 18, 70, PEARL[1], 0.5 * (0.4 + boss.paleK), 0);
        return;
      }
      if (boss.form === 1 && boss.state === 'move') { light(boss.inst.ringX, boss.inst.ringY, 20, 90, MOLT[3], 0.7, 0.1); return; }
      light(hx, hy, 16, T.light_r[boss.phase], MOLT[4], (out ? 0.95 : 0.5) * k, 0.12 + (boss.rim ? 0.1 : 0));
      if (out && boss.bodyN > 6) light(boss.body[6 * 4], boss.body[6 * 4 + 1], 12, 52, MOLT[3], 0.45 * k, 0.2);
      void tick;
    },
  };
  return v;
}
