// Seeded randomness and hash noise. DOM-free (runs in the page, workers and Node checks).
// Adapted from the user's pixel-arpg-starter (src/engine/rng.js) and the game-agent-harness
// skill (assets/rng.js). Change from the source: fork(salt) is KEYED, not stateful. It derives
// the child from this stream's own seed plus the salt and never draws from the parent, so
// adding a particle (drawing from one stream) never changes the next room (another stream)
// — DECISIONS D9.
//
// FROZEN after R3 (core). Contract: docs/ARCHITECTURE.md §3.1.

/** FNV-1a hash of a string to a uint32. @param {string} s @returns {number} */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** murmur3 finaliser. @param {number} h @returns {number} uint32 */
function fmix(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** one mixing round; allocation-free building block for hash2/hash3/hashInts */
function mixIn(h, v) {
  h ^= Math.imul((v | 0) ^ (v >>> 16), 0x85ebca6b);
  return (Math.imul((h << 13) | (h >>> 19), 5) + 0xe6546b64) | 0;
}

/** Hash two integers (allocation-free). @param {number} a @param {number} b @returns {number} uint32 */
export function hash2(a, b) { return fmix(mixIn(mixIn(0x9e3779b9, a), b)); }
/** Hash three integers (allocation-free). @returns {number} uint32 */
export function hash3(a, b, c) { return fmix(mixIn(mixIn(mixIn(0x9e3779b9, a), b), c)); }
/** Hash four integers (allocation-free). @returns {number} uint32 */
export function hash4(a, b, c, d) { return fmix(mixIn(mixIn(mixIn(mixIn(0x9e3779b9, a), b), c), d)); }

/**
 * Mix any number of integers into one uint32 (order matters). Allocates a rest array:
 * use hash2/hash3/hash4 in per-frame code.
 * @param {...number} v @returns {number}
 */
export function hashInts(...v) {
  let h = 0x9e3779b9;
  for (let i = 0; i < v.length; i++) h = mixIn(h, v[i]);
  return fmix(h);
}

/** A salt may be a string (hashed) or an integer. @param {string|number} salt */
export const saltOf = (salt) => (typeof salt === 'string' ? hashString(salt) : salt | 0);

/** Uniform float in [0, 1) from integer coordinates. */
export function rand01(seed, x, y = 0) { return hash3(seed, x, y) / 4294967296; }

/** Smooth value noise in [0, 1). `scale` is the feature size in pixels. */
export function vnoise(seed, x, y, scale = 8) {
  const fx = x / scale, fy = y / scale;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = rand01(seed, x0, y0), b = rand01(seed, x0 + 1, y0);
  const c = rand01(seed, x0, y0 + 1), d = rand01(seed, x0 + 1, y0 + 1);
  const top = a + (b - a) * sx, bot = c + (d - c) * sx;
  return top + (bot - top) * sy;
}

/**
 * Fractal value noise in [0, 1): `octaves` layers, each half the scale and `gain` the weight.
 * @param {number} seed @param {number} x @param {number} y @param {number} [scale] @param {number} [octaves] @param {number} [gain]
 */
export function fbm(seed, x, y, scale = 8, octaves = 2, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, s = scale;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise((seed + Math.imul(o, 0x5bd1e995)) | 0, x, y, s) * amp;
    norm += amp; amp *= gain; s *= 0.5;
  }
  return sum / norm;
}

/**
 * @typedef {Object} Rng
 * @property {number} seed               the seed this stream was created from (uint32)
 * @property {() => number} next         uint32
 * @property {() => number} float        [0, 1)
 * @property {(lo: number, hi: number) => number} range   float in [lo, hi)
 * @property {(lo: number, hi: number) => number} int     integer in [lo, hi] inclusive
 * @property {(p: number) => boolean} chance
 * @property {<T>(arr: T[]) => T} pick
 * @property {<T>(arr: T[]) => T[]} shuffle             in place (Fisher-Yates)
 * @property {(salt: string|number) => Rng} fork        KEYED child: depends only on (seed, salt), never on draws
 * @property {() => number[]} getState                  for save / replay
 * @property {(s: number[]) => void} setState
 */

/**
 * sfc32 generator. Fast, 128-bit state, good statistical quality.
 * @param {number} seed @returns {Rng}
 */
export function createRng(seed) {
  seed >>>= 0;
  let a = 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = seed;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  /** @type {Rng} */
  const rng = {
    seed,
    next,
    float: () => next() / 4294967296,
    range: (lo, hi) => lo + (hi - lo) * (next() / 4294967296),
    int: (lo, hi) => lo + Math.floor((next() / 4294967296) * (hi - lo + 1)),
    chance: (p) => next() / 4294967296 < p,
    pick: (arr) => arr[Math.floor((next() / 4294967296) * arr.length)],
    shuffle: (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor((next() / 4294967296) * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
    fork: (salt) => createRng(hash2(seed, saltOf(salt))),
    getState: () => [a >>> 0, b >>> 0, c >>> 0, d >>> 0],
    setState: (s) => { a = s[0] | 0; b = s[1] | 0; c = s[2] | 0; d = s[3] | 0; },
  };
  return rng;
}

/**
 * Named streams forked from one root seed (D9). `stream('particles')` always returns the same
 * Rng object for a name; each name's sequence depends only on (root, name).
 * @param {number} root
 */
export function createStreams(root) {
  root >>>= 0;
  /** @type {Map<string, Rng>} */
  const m = new Map();
  return {
    root,
    /** @param {string} name @returns {Rng} */
    stream(name) {
      let r = m.get(name);
      if (!r) { r = createRng(hash2(root, hashString(name))); m.set(name, r); }
      return r;
    },
    /** a fresh stream for (name, index) that is never cached, e.g. one per room visit */
    fresh(name, index = 0) { return createRng(hash3(root, hashString(name), index)); },
    /** seed (not stream) for (name, index): pass to bakeArt / bakeRoom */
    seedFor(name, index = 0) { return hash3(root, hashString(name), index); },
  };
}
