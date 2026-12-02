// Tiny authoring helpers for deva room defs (format v1): an ASCII grid built from tile rectangles and
// decor / far markers written in pixels. DOM-free, pure. Owner: DEVA environment (R5; copied from the preta helper so the two realms never share a file).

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
