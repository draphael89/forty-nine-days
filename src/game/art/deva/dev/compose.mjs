// Node-side preview of a deva room (no browser): parse -> bake -> hooks.bake -> runtime, then a CPU
// composite of the planes at a camera, in 'albedo' or a crude 'lit' (ambient + unshadowed point
// lights, no normals, no snap). For composition and value work between browser captures, and for
// tools/checks/deva.mjs. The renderer is the truth; this is a sketch. Owner: DEVA environment (R5; copied from the preta dev compose).

import { parseRoom } from '../../../../engine/world/room.js';
import { bakeRoom } from '../../../../engine/world/bake.js';
import { createStreams } from '../../../../engine/core/rng.js';
import { materialDef, MATF } from '../../../../engine/art/materials.js';
import { LAYER } from '../../../../engine/render/layers.js';

export function buildRoom(def, seed = 7) {
  const room = parseRoom(def);
  if (room.errors.length) throw new Error(`room '${def.id}' invalid:\n  ${room.errors.join('\n  ')}`);
  const roomSeed = createStreams(seed).seedFor(`room:${room.id}`, 0);
  const baked = bakeRoom(room, roomSeed);
  def.hooks?.bake?.(room, baked, roomSeed);
  const rt = def.hooks?.runtime ? def.hooks.runtime({ renderer: null, events: null, room, baked, seed: roomSeed }) : null;
  return { room, baked, rt, roomSeed };
}

/** A recording renderer for runtime.draw(): collects rects, sprites, lights and particles. */
export function recorder() {
  const rec = { rects: [], sprites: [], lights: [], particles: 0,
    rect(x, y, w, h, layer, z, color, mat, emissive = 0) { rec.rects.push([x, y, w, h, layer, color, mat, emissive]); },
    sprite(reg, x, y, layer) { rec.sprites.push([reg, x, y, layer]); },
    light(x, y, z, radius, color, intensity, flicker = 0, castsShadow = false) { rec.lights.push({ x, y, z, radius, color, intensity, flicker, castsShadow }); },
    particle(x, y, layer, color, emissive, mat) { rec.particles++; rec.rects.push([x, y, 1, 1, layer, color, mat, emissive]); },
  };
  return rec;
}

/**
 * @returns {{ w: number, h: number, rgba: Uint8Array, lights: any[], layerShare: number[] }}
 */
export function composite(built, camX, camY = 0, mode = 'lit', o = {}) {
  const { room, baked, rt } = built, W = 640, H = 360, out = new Uint8Array(W * H * 4);
  const P = room.env.parallax, amb = room.env.ambient;
  const col = new Float32Array(W * H * 3), lay = new Int8Array(W * H).fill(-1), emi = new Float32Array(W * H), unlit = new Uint8Array(W * H);
  const isUnlit = (m) => ((materialDef(m)?.flags ?? 0) & (MATF.UNLIT | MATF.EMITTER)) !== 0;
  for (const L of baked.layers) {
    const ox = Math.floor(camX * P[L.layer][0]), oy = Math.floor(camY * P[L.layer][1]), b = L.buf;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const sx = x + ox - L.x, sy = y + oy - L.y;
      if (sx < 0 || sy < 0 || sx >= b.w || sy >= b.h) continue;
      const i4 = (sy * b.w + sx) * 4, m = b.color[i4 + 3];
      if (!m) continue;
      const i = y * W + x;
      col[i * 3] = b.color[i4] / 255; col[i * 3 + 1] = b.color[i4 + 1] / 255; col[i * 3 + 2] = b.color[i4 + 2] / 255;
      lay[i] = L.layer; emi[i] = b.data[i4 + 1] / 255; unlit[i] = L.layer < 3 || L.layer === 7 || isUnlit(m) ? 1 : 0;
    }
  }
  const rec = recorder();
  if (rt) rt.draw(rec, 0, { x: camX, y: camY }, null);
  for (const [x, y, w, h, layer, color, mat, e] of rec.rects) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
    const px = xx - Math.floor(camX * P[layer][0]), py = yy - Math.floor(camY * P[layer][1]);
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const i = py * W + px;
    if (lay[i] > layer) continue;
    col[i * 3] = ((color >> 16) & 255) / 255; col[i * 3 + 1] = ((color >> 8) & 255) / 255; col[i * 3 + 2] = (color & 255) / 255; lay[i] = layer; emi[i] = e; unlit[i] = isUnlit(mat) ? 1 : 0;
  }
  for (const [reg, x, y, layer] of rec.sprites) {
    const b = reg.buf; if (!b) continue;
    for (let yy = 0; yy < b.h; yy++) for (let xx = 0; xx < b.w; xx++) {
      const i4 = (yy * b.w + xx) * 4, m = b.color[i4 + 3]; if (!m) continue;
      const px = x + xx - Math.floor(camX * P[layer][0]), py = y + yy - Math.floor(camY * P[layer][1]);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = py * W + px; if (lay[i] > layer) continue;
      col[i * 3] = b.color[i4] / 255; col[i * 3 + 1] = b.color[i4 + 1] / 255; col[i * 3 + 2] = b.color[i4 + 2] / 255; lay[i] = layer; emi[i] = b.data[i4 + 1] / 255; unlit[i] = isUnlit(m) ? 1 : 0;
    }
  }
  const lights = [...baked.lights, ...rec.lights].filter((l) => l.x + l.radius > camX && l.x - l.radius < camX + W && l.y + l.radius > camY && l.y - l.radius < camY + H);
  const share = new Array(8).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, l = lay[i];
    if (l >= 0) share[l]++;
    let r = col[i * 3], g = col[i * 3 + 1], b = col[i * 3 + 2];
    if (mode === 'lit' && l >= 0 && !(unlit[i] && l !== LAYER.BACK && l !== LAYER.PLAY && l !== LAYER.FRONT) ) {
      let Lr = amb[0] + emi[i] * 2.2, Lg = amb[1] + emi[i] * 2.2, Lb = amb[2] + emi[i] * 2.2;
      const wx = x + camX, wy = y + camY;
      for (const li of lights) {
        const d2 = (li.x - wx) ** 2 + (li.y - wy) ** 2, r2 = li.radius * li.radius;
        if (d2 >= r2) continue;
        const a = (1 - d2 / r2) ** 2 * li.intensity * 0.8;
        Lr += ((li.color >> 16) & 255) / 255 * a; Lg += ((li.color >> 8) & 255) / 255 * a; Lb += (li.color & 255) / 255 * a;
      }
      if (unlit[i]) { Lr = Math.max(Lr, 1); Lg = Math.max(Lg, 1); Lb = Math.max(Lb, 1); }
      const sh = (v) => (v <= 1 ? v : 1 + 0.6 * (1 - Math.exp(-(v - 1) * 1.5)));
      r *= sh(Lr); g *= sh(Lg); b *= sh(Lb);
    }
    out[i * 4] = Math.min(255, r * 255); out[i * 4 + 1] = Math.min(255, g * 255); out[i * 4 + 2] = Math.min(255, b * 255); out[i * 4 + 3] = 255;
  }
  void o;
  return { w: W, h: H, rgba: out, lights, layerShare: share.map((n) => n / (W * H)) };
}
