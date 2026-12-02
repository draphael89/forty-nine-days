// Small math helpers shared by every module. DOM-free.
// FROZEN after R3 (core). Contract: docs/ARCHITECTURE.md §3.2.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
export const smoothstep = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
export const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
/** move v toward target by at most step */
export const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
/** round half away from zero, symmetric for left and right movement */
export const roundSym = (v) => (v < 0 ? -Math.round(-v) : Math.round(v));
/** frame-rate independent exponential approach factor: 1 - e^(-k dt) */
export const dampK = (k, dt) => 1 - Math.exp(-k * dt);
/** wrap an angle to (-PI, PI] */
export const wrapAngle = (a) => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; else if (a <= -Math.PI) a += Math.PI * 2; return a; };
export const DEG = Math.PI / 180;

/** axis-aligned boxes overlap (half-open: touching edges do not overlap) */
export const overlaps = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

// ---- colour ------------------------------------------------------------------------

/** '#rrggbb' -> 0xRRGGBB */
export const hexToInt = (hex) => parseInt(hex.replace('#', ''), 16) >>> 0;
/** 0xRRGGBB -> '#rrggbb' */
export const intToHex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
export const rgbOf = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** 0xRRGGBB -> [r, g, b] in 0..1 (sRGB, not linear) */
export const rgb01 = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
/** pack 0xRRGGBB plus alpha byte into an RGBA8 uint32 as stored little-endian (r in the low byte) */
export const packRGBA = (c, a = 255) => ((((a & 255) << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0);

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/**
 * sRGB bytes -> OKLab [L, a, b] (Björn Ottosson's matrices). Writes into `out` when given.
 * @param {number} r @param {number} g @param {number} b @param {number[]|Float64Array} [out]
 */
export function oklab(r, g, b, out = [0, 0, 0]) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return out;
}

/** OKLab lightness / chroma / hue (degrees) of a 0xRRGGBB colour */
export function oklch(c) {
  const [L, a, b] = oklab((c >> 16) & 255, (c >> 8) & 255, c & 255);
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) / DEG) + 360) % 360 };
}

/** FNV-1a over bytes, as 8 hex digits (frame hashes for determinism checks) */
export function fnv1aHex(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
