// Seamless music loops (R5). A shipped track file holds the loop body [0, L) plus a TAIL [L, L + X): what the music
// does after the loop point. The player builds the loop buffer once at load:
//   out[i] = file[i]                                          for X <= i < L
//   out[i] = file[L + i] * cos(i / X * pi/2) + file[i] * sin(i / X * pi/2)   for 0 <= i < X   (equal power)
// so at the wrap out[L - 1] = file[L - 1] is followed by out[0] = file[L]: the waveform simply continues, and over X
// seconds the tail hands over to the head. No click can sit at the seam, whatever the codec did to the file's edges
// (those edges are never played). tools/checks/audio.mjs applies this same function to the decoded shipped files and
// measures the seam; a hard cut and a 50 ms gap are its controls.
//
// Owner: AUDIO (R5). DOM-free (typed arrays only; the checks import it in Node).

/**
 * @param {Float32Array[]} channels decoded file, one array per channel
 * @param {number} sampleRate
 * @param {number} loopSec L, seconds
 * @param {number} xfadeSec X, seconds (the file must hold at least L + X)
 * @returns {Float32Array[]} loop buffers, L samples each
 */
export function makeLoopChannels(channels, sampleRate, loopSec, xfadeSec) {
  const L = Math.round(loopSec * sampleRate);
  const n = channels[0].length;
  const X = Math.max(1, Math.min(Math.round(xfadeSec * sampleRate), n - L, L >> 1));
  if (!(L > 0) || n < L + 1) throw new Error(`loop: file holds ${n} samples, the loop needs ${L} + a tail`);
  const out = [];
  for (const ch of channels) {
    const o = new Float32Array(L);
    o.set(ch.subarray(X, L), X);
    for (let i = 0; i < X; i++) {
      const a = (i / X) * (Math.PI / 2);
      o[i] = ch[L + i] * Math.cos(a) + ch[i] * Math.sin(a);
    }
    out.push(o);
  }
  return out;
}

/**
 * Seam click score (checks): the largest |second difference| in a +-win window around sample `at` of a signal played
 * as a loop (indices wrap), divided by the 90th percentile of the same windowed measure over the 0.5 s on each side
 * (the seam window itself excluded). A click or a step at the seam stands out (score >> 1); music that simply
 * continues scores about 1 or under, drum hits included, because the reference is the local music.
 * @param {Float32Array} x @param {number} at @param {number} sampleRate @param {number} [win] samples each side
 */
export function seamScore(x, at, sampleRate, win = 48) {
  const n = x.length;
  const d2 = (i) => { const a = x[((i - 1) % n + n) % n], b = x[(i % n + n) % n], c = x[((i + 1) % n + n) % n]; return Math.abs(a - 2 * b + c); };
  const wmax = (c) => { let m = 0; for (let i = c - win; i <= c + win; i++) m = Math.max(m, d2(i)); return m; };
  const seam = wmax(at);
  const span = Math.round(sampleRate * 0.5), ref = [];
  for (let c = at - span; c <= at + span; c += win * 2 + 1) if (Math.abs(c - at) > win * 3) ref.push(wmax(c));
  ref.sort((p, q) => p - q);
  const p90 = ref[Math.floor(ref.length * 0.9)] || 1e-9;
  return seam / Math.max(p90, 1e-9);
}

/**
 * Dropout score (checks): the quietest 10 ms RMS within +-100 ms of the seam, divided by the median 10 ms RMS of the
 * second on each side. A gap or a dip at the seam scores near 0; a loop that keeps playing scores near 1 or above.
 * @param {Float32Array} x @param {number} at @param {number} sampleRate
 */
export function dropoutScore(x, at, sampleRate) {
  const n = x.length, w = Math.round(sampleRate * 0.01);
  const rms = (c) => { let s = 0; for (let i = 0; i < w; i++) { const v = x[(((c + i) % n) + n) % n]; s += v * v; } return Math.sqrt(s / w); };
  let lo = Infinity;
  for (let c = at - Math.round(sampleRate * 0.1); c <= at + Math.round(sampleRate * 0.1) - w; c += w >> 1) lo = Math.min(lo, rms(c));
  const ref = [];
  for (let c = at - sampleRate; c <= at + sampleRate; c += w) ref.push(rms(c));
  ref.sort((p, q) => p - q);
  return lo / Math.max(ref[ref.length >> 1], 1e-9);
}
