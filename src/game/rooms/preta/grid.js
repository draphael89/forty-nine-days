// Tiny authoring helpers for preta room defs (format v1): an ASCII grid built from tile rectangles and
// decor / far markers written in pixels. DOM-free, pure. Owner: PRETA environment (R4).

/** A w x h tile grid of '.'; set(ch, c0, r0, c1 = c0, r1 = r0) fills an inclusive tile rectangle. */
export function grid(w, h) {
  const g = Array.from({ length: h }, () => new Array(w).fill('.'));
  return {
    set(ch, c0, r0, c1 = c0, r1 = r0) { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r >= 0 && r < h && c >= 0 && c < w) g[r][c] = ch; return this; },
    rows: () => g.map((r) => r.join('')),
  };
}

/** A decor marker authored in px (markers carry x / y in tiles; every other number stays in px). */
export const d = (kind, x, y, o = {}) => ({ type: 'decor', kind, x: x / 16, y: y / 16, ...o });

/**
 * A far-plane piece placed by where it should show on screen: at screen x `sx` when the play camera
 * is at `camX`, on plane 'far0' | 'far1' | 'far2' (parallax 0.1 / 0.25 / 0.5).
 */
const K = { far0: 0.1, far1: 0.25, far2: 0.5, fg: 1.3 };
export const far = (plane, kind, camX, sx, y, o = {}) => d(kind, sx + Math.floor(camX * K[plane]), y, { plane, ...o });
/** x in a parallax plane's layer space for a screen x at a camera x. */
export const lx = (plane, camX, sx) => sx + Math.floor(camX * K[plane]);

/**
 * R9 (round-9 art audit, change 1): the Hungry Lanterns' grate shafts are soft beams, not stripes. Spread into every
 * preta room's env.look.
 *   shaftSoft 1               the air shaft and what it lands on are read through a 25 px average across the beam
 *   shaftBands / landBands 0  drawn smooth; the palette snap dithers the falloff
 *   barSoft 1                 bar shadows on receivers fully blurred (replaces the light rig's R4 value 0.6)
 *   shaftK 0.7, landK 0.9, shaftNoise 0.2
 * Blind verdict (2026-12-02; docs/reviews/round-9/LIGHT-BUILD.md): these seven values as one change against the striped
 * shaft, same frames, both left/right orders, five frames of four rooms (Lantern Street west and east, Incense Garden,
 * Mother's Larder, Ash Stair). The soft shaft won 5 of 5 with a Claude judge (55-75 %) and 5 of 5 with a Gemini judge
 * (85-92 %): high confidence. Strength: 0.85 / 1.3 bleached props (4 px of #ffffff in Incense Garden, LOCK 3.5) and
 * split the judges; 1.3 / 3.0 lost to 0.85 with the Gemini judge at 85-90 %. The other four preta rooms take the same
 * values unjudged (looked at only).
 */
export const PRETA_SHAFT = Object.freeze({ shaftSoft: 1, shaftBands: 0, landBands: 0, barSoft: 1, shaftK: 0.7, landK: 0.9, shaftNoise: 0.2 });
