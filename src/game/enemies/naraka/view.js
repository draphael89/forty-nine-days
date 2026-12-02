// Draws realm II hazards (lines, petals and shards, burning ground, ice slick, creeping frost), the naraka
// effects and the three enemies' own lights. Owner: NARAKA enemy builder (R5). No DOM; the only renderer calls are
// rect / particle / light. Allocation-free per frame.
//
// Readability (WORLD_BIBLE §10): a LINE is the telegraph of the Measure and Cut: a black ink core with a pale chalk
// edge (so it shows on a black foundry wall), turning wrath for its last 10 f, wrath-white while it cuts. A petal
// is an active hitbox its whole flight, so it carries a 1 px wrath rim (LOCK 2.4). Ground decals: the frost that
// tells a Tail Sweep turns wrath for its last 10 f ("a floor line means jump or leave").

import { LAYER } from '../../../engine/render/layers.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { MAT } from '../../../engine/art/materials.js';
import { HK, ZK, LINE_PHASE, linePhase, lineGrow } from './hazards.js';
import { NARAKA_TUNING } from './data.js';

const WR = RAMPS['ui.wrath'], IRON = RAMPS['naraka.iron'], ASH = RAMPS['naraka.ash'], INK = RAMPS['naraka.abyss_ink'];
const ICE = RAMPS['naraka.lotus_ice'], FROST = RAMPS['naraka.frost_lavender'], MOLT = RAMPS['naraka.molten'], CORAL = RAMPS['naraka.bloodlotus_coral'];
const Z = 150;
const PETAL_C = Object.freeze([ICE[2], ICE[3], ICE[4], FROST[3]]), SHARD_C = Object.freeze([ICE[1], ICE[2], FROST[2], FROST[4]]);
const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 15; return (h >>> 0) & 255; };

/** @param {any} r renderer */
export function createNarakaView(r) {
  const hasLight = typeof r.light === 'function';
  const light = (x, y, z, rad, col, k, fl) => { if (hasLight) r.light(x, y, z, rad, col, k, fl, false); };

  /** a 1 px line from (x0, y0) to (x1, y1) as runs of rects, colour c, emissive e; side: chalk offset (0 none) */
  function seg(x0, y0, x1, y1, c, e, layer, z) {
    const dx = x1 - x0, dy = y1 - y0, adx = Math.abs(dx), ady = Math.abs(dy);
    if (adx >= ady) {
      const n = Math.max(1, Math.round(adx)), sx = dx < 0 ? -1 : 1;
      let runX = Math.round(x0), runY = Math.round(y0), len = 0;
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + sx * i), y = Math.round(y0 + (dy * i) / n);
        if (y !== runY) { r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, layer, z, c, MAT.FX, e); runX = x; runY = y; len = 0; }
        len++;
      }
      if (len) r.rect(sx > 0 ? runX : runX - len + 1, runY, len, 1, layer, z, c, MAT.FX, e);
    } else {
      const n = Math.max(1, Math.round(ady)), sy = dy < 0 ? -1 : 1;
      let runX = Math.round(x0), runY = Math.round(y0), len = 0;
      for (let i = 0; i <= n; i++) {
        const y = Math.round(y0 + sy * i), x = Math.round(x0 + (dx * i) / n);
        if (x !== runX) { r.rect(runX, sy > 0 ? runY : runY - len + 1, 1, len, layer, z, c, MAT.FX, e); runX = x; runY = y; len = 0; }
        len++;
      }
      if (len) r.rect(runX, sy > 0 ? runY : runY - len + 1, 1, len, layer, z, c, MAT.FX, e);
    }
  }

  function drawLine(l, tick, steady) {
    if (l.age < 0) return;
    const ph = linePhase(l), g = lineGrow(l), pulse = steady || ((tick >> 2) & 1) === 0;
    // grows out from the origin both ways
    const ax = l.ox + (l.x0 - l.ox) * g, ay = l.oy + (l.y0 - l.oy) * g, bx = l.ox + (l.x1 - l.ox) * g, by = l.oy + (l.y1 - l.oy) * g;
    const steep = Math.abs(l.y1 - l.y0) > Math.abs(l.x1 - l.x0), ox = steep ? 1 : 0, oy = steep ? 0 : -1;
    let core, edge, ec, ee;
    if (ph === LINE_PHASE.INK) { core = l.style ? INK[1] : IRON[0]; edge = l.style ? FROST[1] : ASH[3]; ec = 0; ee = 0.22; }
    else if (ph === LINE_PHASE.WRATH) { core = pulse ? WR[2] : WR[1]; edge = WR[1]; ec = pulse ? 0.8 : 0.5; ee = 0.4; }
    else if (ph === LINE_PHASE.CUT) { core = WR[3]; edge = WR[2]; ec = 1; ee = 0.8; }
    else { core = ASH[2]; edge = ASH[1]; ec = 0; ee = 0; }
    seg(ax + ox, ay + oy, bx + ox, by + oy, edge, ee, LAYER.FRONT, Z);
    seg(ax, ay, bx, by, core, ec, LAYER.FRONT, Z + 1);
    if (ph === LINE_PHASE.CUT) seg(ax - ox, ay - oy, bx - ox, by - oy, edge, ee, LAYER.FRONT, Z);
  }

  function drawPetal(p, alpha, tick, steady) {
    const x = Math.round(p.px + (p.x - p.px) * alpha), y = Math.round(p.py + (p.y - p.py) * alpha);
    const a = (p.dir / 16) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    const C = p.style ? SHARD_C : PETAL_C;
    for (let k = -2; k <= 2; k++) r.rect(Math.round(x + ux * k), Math.round(y + uy * k), 1, 1, LAYER.FRONT, Z + 2, C[Math.min(3, k + 2)], MAT.FX, k === 2 ? 0.35 : 0.1);
    // the wrath rim (an active hitbox): the two flanks of the shard
    const w = steady || ((tick >> 2) & 1) === 0 ? WR[2] : WR[1];
    for (let s = -1; s <= 1; s += 2) { r.rect(Math.round(x + nx * s), Math.round(y + ny * s), 1, 1, LAYER.FRONT, Z + 1, w, MAT.FX, 0.6); r.rect(Math.round(x + nx * s - ux), Math.round(y + ny * s - uy), 1, 1, LAYER.FRONT, Z + 1, w, MAT.FX, 0.6); }
  }

  function drawZone(z, tick, steady) {
    const y = Math.round(z.y), pulse = steady || ((tick >> 2) & 1) === 0;
    if (z.zk === ZK.BURN) {
      const fade = Math.min(1, (z.life - z.age) / 30);
      for (let x = Math.round(z.x0); x < z.x1; x++) {
        const hsh = hash(x, (tick >> 2) + (x >> 2)), hgt = 1 + (hsh & 3) * (fade > 0.5 ? 1 : 0);
        for (let k = 0; k < hgt; k++) r.rect(x, y - 1 - k, 1, 1, LAYER.FRONT, Z, k === hgt - 1 ? MOLT[3] : MOLT[4], MAT.FX, 0.7 * fade);
        if ((x & 1) === 0 && z.age > 8) r.rect(x, y, 1, 1, LAYER.FRONT, Z, pulse ? WR[2] : WR[1], MAT.FX, 0.5 * fade);
      }
    } else if (z.zk === ZK.SLICK) {
      for (let x = Math.round(z.x0); x < z.x1; x++) { r.rect(x, y - 1, 1, 1, LAYER.FRONT, Z, (x + (tick >> 3)) % 9 === 0 ? FROST[4] : FROST[3], MAT.FX, 0.15); r.rect(x, y, 1, 1, LAYER.FRONT, Z, ICE[3], MAT.FX, 0); }
    } else {
      // creeping frost: spreads from the middle over growF, crystals 1-3 px; wrath on its top for the tell's last 10 f
      const half = (z.x1 - z.x0) / 2, mid = (z.x0 + z.x1) / 2, k = z.growF > 0 ? Math.min(1, z.age / z.growF) : 1, ext = half * k;
      const tellF = z.tellF || z.growF, wrath = z.wrathF > 0 && z.age >= tellF - z.wrathF && z.age < tellF + 2;
      for (let x = Math.round(mid - ext); x < mid + ext; x++) {
        const hgt = 1 + (hash(x, 7) % 3);
        for (let j = 0; j < hgt; j++) r.rect(x, y - 1 - j, 1, 1, LAYER.FRONT, Z, j === hgt - 1 ? FROST[4] : FROST[2], MAT.FX, 0.12);
        if (wrath) r.rect(x, y - 1 - hgt, 1, 1, LAYER.FRONT, Z + 1, pulse ? WR[2] : WR[1], MAT.FX, 0.6);
      }
    }
  }

  const v = {
    /** @param {any} sys */
    draw(sys, alpha = 1) {
      const hz = sys.narakaHazards, tick = sys.tick, steady = sys.steadyTelegraphs;
      for (const z of hz.zones) if (z.alive) drawZone(z, tick, steady);
      for (const l of hz.lines) if (l.alive) drawLine(l, tick, steady);
      for (const p of hz.petals) if (p.alive) drawPetal(p, alpha, tick, steady);
      sys.narakaFx.draw(r, LAYER.FRONT);
    },
    /** the enemies' own lights (molten cracks, coral heart, mask slit) and the burning ground's glow */
    lights(sys) {
      for (const e of sys.enemies) {
        const fade = e.dying ? Math.max(0, 1 - e.st / 40) : 1;
        if (fade <= 0) continue;
        const T = NARAKA_TUNING[e.type];
        if (e.type === 'ox_skull_warden') light(e.cx - e.facing * 2, e.body.y - 2, T.light.z, T.light.radius, MOLT[4], T.light.intensity * fade * (e.rim ? 1.3 : 1), 0.2);
        else if (e.type === 'lotus_penitent') light(e.cx + e.facing * 2, e.feetY - 22, T.light.z, T.light.radius * (e.state === 'windup' ? 1.4 : 1), CORAL[4], T.light.intensity * fade * (e.emis ?? 1), 0.1);
        else if (e.type === 'linewright') light(e.cx + e.facing * 6, e.feetY - 36, 14, 18, MOLT[4], 0.3 * fade, 0.1);
      }
      let n = 0;
      for (const z of sys.narakaHazards.zones) if (z.alive && z.zk === ZK.BURN && n < 4) { light((z.x0 + z.x1) / 2, z.y - 6, 8, 44, MOLT[3], 0.55, 0.35); n++; }
    },
  };
  void HK;
  return v;
}
