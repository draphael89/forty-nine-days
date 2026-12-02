// Two-bone analytic IK (law of cosines) with a bend sign. DOM-free, allocation-free (writes into
// a caller array). Owner: ART (R3). animation-motion.md §2.4: knees bend forward, elbows back;
// results are clamped by reach and then angle-quantised like everything else by the rig.

/**
 * Solve a two-bone chain from (ax, ay) with lengths l1, l2 toward (tx, ty).
 * Angles are world angles in DEGREES, 0 = +x, 90 = down (y-down screen).
 * bend = +1 puts the middle joint on the clockwise side of the root->target line, -1 the other.
 * @param {number} ax @param {number} ay @param {number} l1 @param {number} l2 @param {number} tx @param {number} ty
 * @param {number} bend @param {Float64Array|number[]} out  [theta1, theta2, reached(0|1)]
 */
export function solveTwoBone(ax, ay, l1, l2, tx, ty, bend, out) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 1e-4, minD = Math.abs(l1 - l2) + 1e-4;
  let reached = 1;
  if (d > maxD) { reached = 0; d = maxD; } else if (d < minD) { reached = 0; d = minD; }
  const base = Math.atan2(dy, dx);
  const c1 = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const a1 = Math.acos(c1);
  const t1 = base - bend * a1;
  const mx = ax + Math.cos(t1) * l1, my = ay + Math.sin(t1) * l1;
  const ex = ax + Math.cos(base) * d, ey = ay + Math.sin(base) * d;
  const t2 = Math.atan2(ey - my, ex - mx);
  out[0] = t1 * 180 / Math.PI; out[1] = t2 * 180 / Math.PI; out[2] = reached;
  return out;
}
