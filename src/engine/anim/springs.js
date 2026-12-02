// Closed-form damped springs (exact analytic step: stable at any dt, deterministic). DOM-free,
// allocation-free. Owner: ART (R3). Used for secondary motion channels (hem lag, hurt recoil,
// beads, head/torso lag) per animation-motion.md §2.5 and the content digest §1.3 (every channel
// a damped spring with its own frequency and damping ratio).

/**
 * A spring channel: x (value), v (velocity), target. omega = 2*pi*hz, zeta = damping ratio.
 * @typedef {{ x: number, v: number, target: number, omega: number, zeta: number }} Spring
 */

/** @param {number} hz @param {number} zeta @param {number} [x0] @returns {Spring} */
export const createSpring = (hz, zeta, x0 = 0) => ({ x: x0, v: 0, target: x0, omega: 2 * Math.PI * hz, zeta });

/**
 * Advance one spring exactly by dt (under-, critically or over-damped). In place.
 * @param {Spring} s @param {number} dt seconds
 */
export function springStep(s, dt) {
  const w = s.omega, z = s.zeta, x0 = s.x - s.target, v0 = s.v;
  if (w <= 0) return;
  let x, v;
  if (z < 0.9999) {
    const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), sn = Math.sin(wd * dt);
    const B = (v0 + z * w * x0) / wd;
    x = e * (x0 * c + B * sn);
    v = -z * w * x + e * (-x0 * wd * sn + B * wd * c);       // d/dt of e^(-zwt) (x0 cos + B sin)
  } else if (z > 1.0001) {
    const r = w * Math.sqrt(z * z - 1), r1 = -z * w + r, r2 = -z * w - r;
    const c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2, e1 = Math.exp(r1 * dt), e2 = Math.exp(r2 * dt);
    x = c1 * e1 + c2 * e2; v = c1 * r1 * e1 + c2 * r2 * e2;
  } else {
    const e = Math.exp(-w * dt), B = v0 + w * x0;
    x = (x0 + B * dt) * e; v = (B - w * (x0 + B * dt)) * e;
  }
  s.x = x + s.target; s.v = v;
}

/** Kick a spring (add velocity). @param {Spring} s @param {number} dv */
export const springKick = (s, dv) => { s.v += dv; };
