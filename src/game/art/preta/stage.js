// Hungry Lanterns stage band (R9, change 4): the strip of backdrop directly behind where actors stand and fight.
// A near-black hero and lantern-orange enemies stood in front of near-black walls and orange lanterns (round-9
// review 5.5: hero 1.28 : 1 in Lantern Street, a dark Bone Broker 1.04 : 1). Inside the band the backdrop is pulled
// toward a middle value, dusk haze settling at street level, so a black hero and a bright enemy both stand off it;
// above the band the room keeps its full richness. DOM-free, bake time only. Owner: PRETA environment.
//
// The band follows GROUND tops (a solid tile with air above; not one-way perches): up `heightPx` from the floor, a
// `fadePx` crest above that, `sideFadePx` past the ends of a span. Its top wobbles at two wavelengths (`wobble`), so
// no level line reads along a long street. Pixels inside solid tiles are terrain and stay as painted. Its weight w
// (0..1) rises smoothly through the crest.
//   painted BACK / PLAY decor  repainted UNLIT (a lit pixel is multiplied by the teal ambient, about 0.3, and the warm
//                pools, so no albedo reaches a middle value there): its own colour, as lit at about `appK`, with its
//                deepest darks lifted toward `mid` (scaled by `darkK`) and its brightest lights eased under `lightR`,
//                and `keepC` of its chroma. Value ORDER and hue survive, so a warm stall stays warm-grey wood with its
//                shapes, dimmed. The result is blended in by w and snapped to the nearest preta ramp step (OKLab).
//                Emissive is zeroed: the lamps in the band go out.
//   empty BACK over a STREET   (a ground span of `streetTiles` or more) a thin mist of long smoke ribbons that lets the
//                far planes show between them, solid only in the lowest `mistLowPx`.
//   under a sun beam           (the shaft is added over BACK and far pixels in the composite) one step lower.
// Colours are steps of the preta ramps only: the palette is snapped through a LUT, never free RGB.
// The same module decides which lanterns, censer embers and floor pools go out (stageLamps). Rooms opt in with
// `stageBand: true` or an options object ({ streetLine, lift }); STAGE_BAND.on = false restores the pre-R9 bake exactly.

import { TK } from '../../../engine/phys/tilemap.js';
import { fbm } from '../../../engine/core/rng.js';
import { oklab } from '../../../engine/core/math.js';
import { materialDef, MATF } from '../../../engine/art/materials.js';
import { R, UNLIT_FAR } from './kit.js';
import { LANTERN } from './pieces.js';

// R9 follow-up (lane C round 2): lighter than the first pass, which read as a pale fog slab at 1x (hero 2.42 / 3.24
// against a 2.0 target); `mid` is the OKLab lightness the band's values gather round, tuned so the hero sits near 2.1.
export const STAGE_BAND = Object.freeze({
  on: true, heightPx: 56, fadePx: 22, sideFadePx: 16, streetTiles: 30, wobble: Object.freeze([[12, 97], [6, 29]]),
  mid: 0.5, appK: 0.62, darkK: 0.25, lightR: 0.1, keepC: 0.5, mistLowPx: 16, landingW: 0.55,
});

/** preta ramp steps a repainted pixel may land on (no vermilion, silver or moss: the band is calm and dusky) */
const SNAP = Object.freeze([...new Set([...R.soot, ...R.lamplit, ...R.bone, ...R.rust, ...R.smoke, ...R.haze])]);
const SNAP_LAB = SNAP.map((c) => oklab((c >> 16) & 255, (c >> 8) & 255, c & 255, [0, 0, 0]));
/** the mist's steps (teal, dark -> light) */
const MIST = Object.freeze([R.haze[0], R.haze[1], R.smoke[2], R.haze[2], R.smoke[3], R.haze[3]]);
const MIST_L = MIST.map((c) => oklab((c >> 16) & 255, (c >> 8) & 255, c & 255)[0]);

const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** relative luminance of 0xRRGGBB */
export const relLum = (c) => 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255);

function snap(L, a, b) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < SNAP_LAB.length; i++) { const q = SNAP_LAB[i], d = (q[0] - L) ** 2 * 1.4 + (q[1] - a) ** 2 + (q[2] - b) ** 2; if (d < bd) { bd = d; best = i; } }
  return SNAP[best];
}
const mistAt = (L) => { let best = 0, bd = 1e9; for (let i = 0; i < MIST_L.length; i++) { const d = Math.abs(MIST_L[i] - L); if (d < bd) { bd = d; best = i; } } return MIST[best]; };
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * The band of a room: `w` its weight per world px (0..1), `fill` the same over STREET spans only, `dist` px above the
 * span's floor (255 = far). Row-major pxW x pxH.
 * @param {import('../../../engine/world/room.js').ParsedRoom} room @param {number} seed
 */
export function stageMask(room, seed) {
  const { pxW, pxH, map } = room, B = STAGE_BAND, H = B.heightPx, F = B.fadePx, S = B.sideFadePx;
  const w = new Float32Array(pxW * pxH), fill = new Float32Array(pxW * pxH), dist = new Uint8Array(pxW * pxH).fill(255);
  const solid = (x, y) => map.kindAt(x >> 4, y >> 4) === TK.SOLID;
  const walk = (tx, ty) => { const k = map.kindAt(tx, ty); return (k === TK.SOLID || k === TK.ONEWAY) && map.kindAt(tx, ty - 1) === TK.EMPTY; };
  for (let ty = 1; ty < room.h; ty++) {
    for (let tx = 0; tx < room.w; tx++) {
      if (!walk(tx, ty) || (tx > 0 && walk(tx - 1, ty))) continue;
      let t1 = tx; while (t1 + 1 < room.w && walk(t1 + 1, ty)) t1++;
      // one-way perches hang in open air in front of the room's best pieces (Lantern Street's skull walkway, the
      // Mirage Court gate and shelf): a band there ghosted them into grey boxes (lane C v6). Ground spans only.
      let ground = true; for (let k = tx; k <= t1; k++) if (map.kindAt(k, ty) !== TK.SOLID) { ground = false; break; }
      if (!ground) { tx = t1; continue; }
      // the mist fills empty backdrop only over a street; over a landing in mid-air it was a fog slab (lane C v6)
      const street = t1 - tx + 1 >= B.streetTiles;
      const x0 = tx * 16, x1 = (t1 + 1) * 16, yf = ty * 16;
      for (let x = Math.max(0, x0 - S); x < Math.min(pxW, x1 + S); x++) {
        const hx = smooth(x < x0 ? 1 - (x0 - x) / S : x >= x1 ? 1 - (x - x1 + 1) / S : 1);
        let wob = 0; for (let k = 0; k < B.wobble.length; k++) wob += (fbm((seed + 101 * k) >>> 0, x, yf, B.wobble[k][1], 2) - 0.5) * 2.6 * B.wobble[k][0];
        const top = yf - H + Math.round(wob);
        for (let y = Math.max(0, top - F); y < yf; y++) {
          if (solid(x, y)) continue;
          // a landing in mid-air takes the band at most `landingW` strong: at full weight its stall turned to a pale tan
          // box floating in the shaft (lane C round 2, Bone Market)
          const v = smooth((y - (top - F)) / F) * hx * (street ? 1 : B.landingW);
          if (v <= 0.02) continue;
          const i = y * pxW + x;
          if (v > w[i]) w[i] = v;
          if (street && v > fill[i]) fill[i] = v;
          if (yf - y < dist[i]) dist[i] = yf - y;
        }
      }
      tx = t1;
    }
  }
  return { w, fill, dist };
}

/** Band weight at a world px (0 when the band is off for this room). */
export const bandAt = (band, room, x, y) => (band && x >= 0 && y >= 0 && x < room.pxW && y < room.pxH ? band.w[(y | 0) * room.pxW + (x | 0)] : 0);

/**
 * Repaint the band on the parallax-1 planes. Runs after every painter, before deriveNormals.
 * @param {{ back: import('../../../engine/art/pixelbuf.js').PixelBuf, play: import('../../../engine/art/pixelbuf.js').PixelBuf }} L
 * @param {{ w: Float32Array, fill: Float32Array, dist: Uint8Array }} band @param {any} room @param {number} seed
 */
export function applyStageBand(L, band, room, seed) {
  const B = STAGE_BAND, { back, play } = L, W = room.pxW, mid = B.mid + (room.def?.stageBand?.lift ?? 0);
  const ak = Math.cbrt(B.appK), lab = [0, 0, 0];
  const repaint = (b, x, y, w, beam) => {
    const i = (y * b.w + x) * 4;
    oklab(b.color[i], b.color[i + 1], b.color[i + 2], lab);
    const L0 = lab[0] * ak, a0 = lab[1] * ak, b0 = lab[2] * ak, d = L0 - mid;
    const Lt = mid + (d < 0 ? d * B.darkK : B.lightR * Math.tanh(d / B.lightR)) - (beam ? 0.05 : 0);
    const Lf = L0 + (Lt - L0) * w, af = a0 + (a0 * B.keepC - a0) * w, bf = b0 + (b0 * B.keepC - b0) * w;
    b.set(x, y, snap(Lf, af, bf), UNLIT_FAR, b.data[i], 0);
  };
  for (let y = 0; y < room.pxH; y++) for (let x = 0; x < W; x++) {
    const w = band.w[y * W + x];
    if (w >= 0.12 && play.covered(x, y)) repaint(play, x, y, w, false);
  }
  // beams measured on the play plane's final occluders (after the repaint above), like the renderer's sky map
  const lit = sunBeams(play, room);
  for (let y = 0; y < room.pxH; y++) for (let x = 0; x < W; x++) {
    const j = y * W + x, w = band.w[j];
    if (w < 0.12) continue;
    const beam = !!lit && lit(x, y);
    if (back.covered(x, y)) { repaint(back, x, y, w, beam); continue; }
    const f = band.fill[j];
    if (f < 0.12) continue;
    // the mist: long ribbons sloping gently with the street's draught; solid in the lowest mistLowPx, then thinning so
    // the far planes show between the ribbons
    const d = band.dist[j], n = fbm((seed + 29) >>> 0, x * 0.22 + y * 0.8, y * 2.4, 44, 2) + (fbm((seed + 31) >>> 0, x, y, 120, 1) - 0.5) * 0.25;
    const cov = (d < B.mistLowPx ? 1 : 0.62 * (1 - (d - B.mistLowPx) / (B.heightPx - B.mistLowPx))) * f;
    if (n > 0.32 + cov * 0.5 || cov <= 0.05) continue;
    const core = n < 0.32 + cov * 0.18;
    back.set(x, y, mistAt(mid + (d < B.mistLowPx ? 0.02 : -0.03) + (core ? 0.03 : 0) - (beam ? 0.05 : 0)), UNLIT_FAR, 0, 0);
  }
}

/**
 * Where the room's directional key (env.sun, the street grates' cold light) reaches: a beam is lit from the top of
 * the room down to its first occluder on the play plane (the renderer's sky map, one column per px of beam width).
 * Returns (x, y) -> boolean, or null when the room has no sun.
 */
function sunBeams(play, room) {
  const sun = room.env?.sun ?? room.def?.env?.sun;
  if (!sun || !(sun.intensity > 0)) return null;
  const a = (sun.angle * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a);           // travel direction, y down
  const ux = -dy, uy = dx, W = room.pxW, H = room.pxH;
  const occ = (x, y) => { const m = play.materialAt(x, y); return m > 0 && ((materialDef(m)?.flags ?? 0) & MATF.OCCLUDER) !== 0; };
  const sOf = (x, y) => x * ux + y * uy, tOf = (x, y) => x * dx + y * dy;
  const cs = [sOf(0, 0), sOf(W, 0), sOf(0, H), sOf(W, H)], s0 = Math.floor(Math.min(...cs)), s1 = Math.ceil(Math.max(...cs));
  const tc = [tOf(0, 0), tOf(W, 0), tOf(0, H), tOf(W, H)], t0 = Math.min(...tc), t1 = Math.max(...tc);
  const hit = new Float32Array(s1 - s0 + 1).fill(1e9);
  for (let s = s0; s <= s1; s++) for (let t = t0; t <= t1; t += 1) {
    const x = Math.round(s * ux + t * dx), y = Math.round(s * uy + t * dy);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    if (occ(x, y)) { hit[s - s0] = t; break; }
  }
  return (x, y) => { const s = Math.floor(sOf(x + 0.5, y + 0.5)) - s0; return tOf(x + 0.5, y + 0.5) < hit[s]; };
}

/** A light record filter: false for lights whose lamps sit well inside the band (their glow was taken out there). */
export const outOfBand = (band, room) => (l) => bandAt(band, room, l.x, l.y) < 0.5;

const SIZE_H = (sz) => LANTERN[sz] ?? LANTERN.med;

/**
 * Which runtime lanterns, censer embers and floor pools go out (R9). A lantern is out when its authored body hangs
 * well inside a street band, or within 24 px of a spot where a Lantern Moth hovers (an orange moth beside an orange
 * lantern does not read). Moth hover spots (enemies/data.js lantern_moth, read only): its home (spawn +-40 px of
 * patrol sway, +-5 bob) and its station 60 px above a target, +-56 px to the side; targets are the baked lights and the
 * hero's heart (14 px above a ground floor). def.stageBand.streetLine === false drops the street-level stations (Ash
 * Stair: its strings follow the stair 40-60 px over every tread and the rule put out all twenty). A marker with
 * `keepLit: true` stays lit whatever the rules say (Lantern Street's east-gate pair marks the exit; Bone Market's
 * shadow lantern). A floor pool light fed only by lanterns that went out goes out with them.
 * Lanterns and censers are listed in room.decor order, as runtime.js creates them; positions are the authored ones
 * (the string tethers hold them there).
 * @returns {{ lanterns: Uint8Array, censers: Uint8Array, pools: any[] }}
 */
export function stageLamps(room, band, lights) {
  const spots = [], map = room.map, line = room.def?.stageBand?.streetLine !== false, W = room.pxW;
  for (const e of room.enemies ?? []) if (e.enemy === 'lantern_moth') spots.push([e.x - 40, e.x + 40, e.y - 5, e.y + 5]);
  if (line) {
    for (const l of lights) if (l.kind !== 'bounce') spots.push([l.x - 56, l.x + 56, l.y - 65, l.y - 55]);
    for (let ty = 1; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) if (map.kindAt(tx, ty) === TK.SOLID && map.kindAt(tx, ty - 1) === TK.EMPTY) spots.push([tx * 16 - 56, tx * 16 + 72, ty * 16 - 79, ty * 16 - 69]);
  }
  const near = (x0, y0, x1, y1) => spots.some((s) => { const dx = Math.max(s[0] - x1, 0, x0 - s[1]), dy = Math.max(s[2] - y1, 0, y0 - s[3]); return dx * dx + dy * dy < 24 * 24; });
  const inBand = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y < Math.min(room.pxH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) if (band.fill[y * W + x] >= 0.5) return true; return false; };
  const lan = [], boxes = [], cens = [];
  const add = (x, y, size, keep) => {
    const [hw, hh] = SIZE_H(size), b = [Math.round(x) - hw, Math.round(y), Math.round(x) + hw + 1, Math.round(y) + hh * 2 + 4];
    boxes.push(b); lan.push(keep ? 0 : inBand(...b) || near(...b) ? 1 : 0);
  };
  for (const m of room.decor) {
    if (m.kind === 'string') {
      const x0 = m.x, y0 = m.y, x1 = m.to[0], y1 = m.to[1], span = Math.hypot(x1 - x0, y1 - y0), sag = m.sag ?? span * 0.12;
      const segs = Math.max(4, Math.round(span / 9)), n = m.n ?? 5, sizes = m.sizes ?? null;
      for (let k = 0; k < n; k++) {
        const at = Math.max(1, Math.min(segs - 1, Math.round(((k + 0.5) / n) * segs))), u = at / segs, size = sizes ? sizes[k % sizes.length] : (m.size ?? 'med');
        add(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + sag * 4 * u * (1 - u) + (size === 'big' ? 5 : 3), size, !!m.keepLit);
      }
    } else if (m.kind === 'lantern') add(m.x, m.y + (m.len ?? 8), m.size ?? 'big', !!m.keepLit);
    else if (m.kind === 'censer') { const x = m.x, y = m.y + (m.len ?? 56) + 5; cens.push(m.keepLit ? 0 : near(x, y, x, y) || band.fill[Math.round(y) * W + Math.round(x)] >= 0.5 ? 1 : 0); }
  }
  const pools = [];
  for (const l of lights) {
    if (l.kind !== 'pool') continue;
    let fed = 0, lit = 0;
    boxes.forEach((b, i) => { if (Math.abs((b[0] + b[2]) / 2 - l.x) <= 56 && b[3] < l.y) { fed++; if (!lan[i]) lit++; } });
    if (fed && !lit) pools.push(l);
  }
  return { lanterns: Uint8Array.from(lan), censers: Uint8Array.from(cens), pools };
}
