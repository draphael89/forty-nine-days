// CPU light management: candidates -> cull to the view -> sort by score -> cap -> stable shadow
// slots -> std140 UBO packing. DOM-free and allocation-free per frame (typed arrays only), so
// tools/checks/render.mjs tests it in Node. Owner: RENDER (R3). rendering.md §3.3, §4.5.
//
// Score (lower = kept first): squared distance from the view centre / summed intensity, ties by
// insertion order (deterministic). Shadow slots are keyed by the light's whole-pixel position and
// radius, so a static torch keeps its polar row across frames (rebuilt only when dirty), and a row
// survives a light leaving the kept set for a while (it is re-used if the same light returns).

import { hash2 } from '../core/rng.js';

export const MAX_LIGHTS = 32;
export const MAX_SHADOW_ROWS = 16;
export const MAX_CANDIDATES = 256;
/** floats in the Lights UBO: lpos[32], lcol[32], ldir[32] (vec4 each) + hdr vec4 + lfx[32] (R4-fix: slat cookie) */
export const UBO_FLOATS = MAX_LIGHTS * 16 + 4;
/** ldir for a point light: no direction, cone always passes */
export const POINT_CONE = -2;

/** flicker is held for this many ticks and quantised to this many levels (R3 FIXER, review F4) */
export const FLICKER_HOLD = 4, FLICKER_STEPS = 4;
/**
 * Deterministic flicker multiplier from the sim tick (never a clock): 1 - amount * f, f in [0, 1].
 * The R3 spine's formula, sampled every FLICKER_HOLD ticks and quantised to FLICKER_STEPS levels.
 * @param {number} x @param {number} y world px @param {number} tick sim tick @param {number} amount 0..1
 */
export function flickerFactor(x, y, tick, amount) {
  if (!amount) return 1;
  // R3 FIXER (review F4): held for FLICKER_HOLD ticks and quantised to FLICKER_STEPS levels, so a
  // sub-LSB intensity change cannot flip palette bands every tick (the crawl seen in final)
  const ph = ((hash2(Math.round(x), Math.round(y)) & 1023) / 1023) * 6.2831853, t = (Math.floor(tick / FLICKER_HOLD) * FLICKER_HOLD) / 60;
  const f = 0.5 + 0.5 * (0.6 * Math.sin(t * 7.3 + ph) + 0.4 * Math.sin(t * 13.1 + ph * 1.7));
  return 1 - amount * (Math.round(f * FLICKER_STEPS) / FLICKER_STEPS);
}

/**
 * Stable shadow-slot table (one polar row per slot).
 * @param {number} [rows]
 */
export function createShadowSlots(rows = MAX_SHADOW_ROWS) {
  return {
    rows,
    keyX: new Int32Array(rows).fill(-2147483648), keyY: new Int32Array(rows), keyR: new Int32Array(rows),
    /** frame stamp of the last frame this slot was claimed */
    last: new Int32Array(rows).fill(-1),
    /** 1 = the row must be rebuilt before use */
    dirty: new Uint8Array(rows).fill(1),
    frame: 0,
    /** rows actually rebuilt (the renderer counts them; stats) */
    rebuilds: 0,
    /** Invalidate every row (occluders changed, context restored). */
    invalidate() { this.dirty.fill(1); },
    /** Forget every key (new room). */
    reset() { this.keyX.fill(-2147483648); this.last.fill(-1); this.dirty.fill(1); },
  };
}

/** @param {number} [cap] max candidates per frame */
export function createLightSet(cap = MAX_CANDIDATES) {
  const set = {
    cap, n: 0,
    x: new Int32Array(cap), y: new Int32Array(cap), z: new Float32Array(cap), r: new Int32Array(cap),
    cr: new Float32Array(cap), cg: new Float32Array(cap), cb: new Float32Array(cap),
    dx: new Float32Array(cap), dy: new Float32Array(cap), cosIn: new Float32Array(cap), cosOut: new Float32Array(cap),
    shadow: new Uint8Array(cap), score: new Float64Array(cap), used: new Uint8Array(cap),
    /** R4-fix slat cookie per candidate: band spacing (rad, 0 = none), dark share 0..1, darkness 0..1, phase 0..1 */
    fxS: new Float32Array(cap), fxD: new Float32Array(cap), fxK: new Float32Array(cap), fxP: new Float32Array(cap),
    /** shadow slot per candidate (-1 none), valid after assignShadows */
    slot: new Int16Array(cap),
    /** kept candidate indices in score order, valid after select */
    kept: new Int16Array(MAX_LIGHTS), nKept: 0,
    /** R4-fix: candidates that reached the view this frame but lost their place to the cap (valid after select) */
    dropped: 0,

    clear() { set.n = 0; set.nKept = 0; },

    /**
     * Add one candidate (positional, allocation-free). Positions are world px (play layer) and are
     * rounded to whole pixels; radius to whole px.
     * @param {number} x @param {number} y @param {number} z px toward the camera @param {number} radius
     * @param {number} r @param {number} g @param {number} b linear colour x intensity
     * @param {boolean} castsShadow
     * @param {number} [dirX] @param {number} [dirY] spot direction (y down, unit) @param {number} [cosInner] @param {number} [cosOuter]
     * @param {number} [slatSpacing] R4-fix slat cookie: the light falling BELOW it is cut into bands that fan out from the
     *   light, `slatSpacing` rad apart (0 = none) @param {number} [slatDuty] dark share of each band 0..1
     *   @param {number} [slatDepth] how dark 0..1 @param {number} [slatPhase] 0..1 shift of the pattern
     * @returns {number} candidate index, or -1 when full
     */
    add(x, y, z, radius, r, g, b, castsShadow, dirX = 0, dirY = 0, cosInner = POINT_CONE, cosOuter = POINT_CONE, slatSpacing = 0, slatDuty = 0, slatDepth = 0, slatPhase = 0) {
      if (set.n >= cap) return -1;
      const i = set.n++;
      set.x[i] = Math.round(x); set.y[i] = Math.round(y); set.z[i] = z; set.r[i] = Math.max(1, Math.round(radius));
      set.cr[i] = r; set.cg[i] = g; set.cb[i] = b;
      set.dx[i] = dirX; set.dy[i] = dirY; set.cosIn[i] = cosInner; set.cosOut[i] = cosOuter;
      set.shadow[i] = castsShadow ? 1 : 0; set.slot[i] = -1;
      set.fxS[i] = slatSpacing || 0; set.fxD[i] = slatDuty; set.fxK[i] = slatDepth; set.fxP[i] = slatPhase;
      return i;
    },

    /**
     * Cull candidates whose radius misses the view, sort the rest by score, keep up to maxLights.
     * @param {number} camX @param {number} camY world px at target pixel (0, 0) (play layer)
     * @param {number} viewW @param {number} viewH target size @param {number} maxLights
     * @returns {number} kept count
     */
    select(camX, camY, viewW, viewH, maxLights) {
      const cx = viewW / 2, cy = viewH / 2;
      for (let i = 0; i < set.n; i++) {
        const sx = set.x[i] - camX, sy = set.y[i] - camY, rr = set.r[i];
        set.used[i] = 0; set.slot[i] = -1;
        if (sx + rr < 0 || sy + rr < 0 || sx - rr > viewW || sy - rr > viewH) { set.score[i] = Infinity; continue; }
        const inten = Math.max(1e-3, set.cr[i] + set.cg[i] + set.cb[i]);
        set.score[i] = ((sx - cx) * (sx - cx) + (sy - cy) * (sy - cy)) / inten;
      }
      const lim = Math.min(maxLights, MAX_LIGHTS);
      let k = 0, inView = 0;
      for (let i = 0; i < set.n; i++) if (set.score[i] !== Infinity) inView++;
      set.dropped = Math.max(0, inView - lim);
      while (k < lim) {
        let best = -1, bs = Infinity;
        for (let i = 0; i < set.n; i++) if (!set.used[i] && set.score[i] < bs) { bs = set.score[i]; best = i; }
        if (best < 0) break;
        set.used[best] = 1; set.kept[k++] = best;
      }
      set.nKept = k;
      return k;
    },

    /**
     * Give each kept shadow-casting light a polar row, in kept order, up to `rows` lights.
     * Re-uses the row that already holds the same (x, y, radius); otherwise takes the free row
     * claimed longest ago and marks it dirty.
     * @param {ReturnType<typeof createShadowSlots>} slots @param {number} rows usable rows this tier (0 = none)
     * @returns {number} lights given a slot
     */
    assignShadows(slots, rows) {
      const R = Math.min(rows, slots.rows);
      const frame = ++slots.frame;
      let given = 0;
      if (R <= 0) return 0;
      // pass 1: exact key matches keep their row
      for (let k = 0; k < set.nKept && given < R; k++) {
        const i = set.kept[k];
        if (!set.shadow[i]) continue;
        for (let s = 0; s < R; s++) {
          if (slots.last[s] !== frame && slots.keyX[s] === set.x[i] && slots.keyY[s] === set.y[i] && slots.keyR[s] === set.r[i]) {
            slots.last[s] = frame; set.slot[i] = s; given++; break;
          }
        }
      }
      // pass 2: the rest take the least recently used free row
      for (let k = 0; k < set.nKept && given < R; k++) {
        const i = set.kept[k];
        if (!set.shadow[i] || set.slot[i] >= 0) continue;
        let best = -1, bl = 2147483647;
        for (let s = 0; s < R; s++) if (slots.last[s] !== frame && slots.last[s] < bl) { bl = slots.last[s]; best = s; }
        if (best < 0) break;
        slots.last[best] = frame; slots.keyX[best] = set.x[i]; slots.keyY[best] = set.y[i]; slots.keyR[best] = set.r[i];
        slots.dirty[best] = 1; set.slot[i] = best; given++;
      }
      return given;
    },

    /**
     * Pack the kept lights into the std140 Lights block (target space: world - cam, pixel centre).
     * Layout: lpos[i] = (x, y, z, radius); lcol[i] = (r, g, b, slot); ldir[i] = (dx, dy, cosIn, cosOut);
     * hdr = (count, 0, 0, 0); lfx[i] = (slat spacing, dark share, darkness, phase) AFTER the header (R4-fix), so the
     * R3 offsets of lpos / lcol / ldir / hdr are unchanged.
     * @param {Float32Array} out UBO_FLOATS long @param {number} camX @param {number} camY
     */
    pack(out, camX, camY) {
      const n = set.nKept;
      for (let k = 0; k < MAX_LIGHTS; k++) {
        const p = k * 4, c = MAX_LIGHTS * 4 + k * 4, d = MAX_LIGHTS * 8 + k * 4, f = MAX_LIGHTS * 12 + 4 + k * 4;
        if (k >= n) { out[p] = 0; out[p + 1] = 0; out[p + 2] = 0; out[p + 3] = 0; out[c] = 0; out[c + 1] = 0; out[c + 2] = 0; out[c + 3] = -1; out[d] = 0; out[d + 1] = 0; out[d + 2] = POINT_CONE; out[d + 3] = POINT_CONE; out[f] = 0; out[f + 1] = 0; out[f + 2] = 0; out[f + 3] = 0; continue; }
        const i = set.kept[k];
        out[p] = set.x[i] - camX + 0.5; out[p + 1] = set.y[i] - camY + 0.5; out[p + 2] = set.z[i]; out[p + 3] = set.r[i];
        out[c] = set.cr[i]; out[c + 1] = set.cg[i]; out[c + 2] = set.cb[i]; out[c + 3] = set.slot[i];
        out[d] = set.dx[i]; out[d + 1] = set.dy[i]; out[d + 2] = set.cosIn[i]; out[d + 3] = set.cosOut[i];
        out[f] = set.fxS[i]; out[f + 1] = set.fxD[i]; out[f + 2] = set.fxK[i]; out[f + 3] = set.fxP[i];
      }
      const h = MAX_LIGHTS * 12;
      out[h] = n; out[h + 1] = 0; out[h + 2] = 0; out[h + 3] = 0;
      return n;
    },
  };
  return set;
}
