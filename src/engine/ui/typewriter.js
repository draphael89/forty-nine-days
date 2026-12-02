// Typewriter reveal advanced by the SIM TICK, never a clock (ARCHITECTURE §9): the same steps
// always reveal the same characters, so captures and hashes of a dialogue box are deterministic.
// Pacing from the Emberwick content digest §6.5 / engine digest §7: about 42 chars/s, with extra
// pauses after sentence punctuation (.!?… +0.22 s), clause punctuation (,;: +0.10 s) and newlines
// (+0.12 s). Integer arithmetic only (chars per second accumulate against 60 ticks per second).
//
// Owner: SHELL. DOM-free.

export const TYPE_DEFAULTS = Object.freeze({ cps: 42, sentencePause: 13, clausePause: 6, newlinePause: 7, blipEvery: 3 });

/**
 * @typedef {Object} Typewriter
 * @property {string} text
 * @property {number} shown        characters revealed (code units of `text`)
 * @property {boolean} done
 * @property {number} blips        how many voice blips have fired so far
 * @property {(ticks?: number) => number} update  advance; returns how many blips fired this call
 * @property {() => void} skip     reveal everything now
 * @property {(text: string) => void} reset
 */

/**
 * @param {string} text
 * @param {{ cps?: number, sentencePause?: number, clausePause?: number, newlinePause?: number, blipEvery?: number }} [opts]
 * @returns {Typewriter}
 */
export function createTypewriter(text, opts = {}) {
  const o = { ...TYPE_DEFAULTS, ...opts };
  let acc = 0, wait = 0, nonSpace = 0;
  const tw = {
    text, shown: 0, done: text.length === 0, blips: 0,
    update(ticks = 1) {
      let fired = 0;
      for (let t = 0; t < ticks && !tw.done; t++) {
        if (wait > 0) { wait--; continue; }
        acc += o.cps;
        while (acc >= 60 && !tw.done) {
          acc -= 60;
          const ch = tw.text[tw.shown];
          tw.shown++;
          if (ch !== ' ' && ch !== '\n') { nonSpace++; if (nonSpace % o.blipEvery === 1 || o.blipEvery === 1) { tw.blips++; fired++; } }
          if (tw.shown >= tw.text.length) { tw.done = true; break; }
          const next = tw.text[tw.shown];
          if (ch === '.' || ch === '!' || ch === '?' || ch === '…') { if (next === ' ' || next === '\n') { wait = o.sentencePause; acc = 0; break; } }
          else if (ch === ',' || ch === ';' || ch === ':' || ch === '—') { wait = o.clausePause; acc = 0; break; }
          else if (ch === '\n') { wait = o.newlinePause; acc = 0; break; }
        }
      }
      return fired;
    },
    skip() { tw.shown = tw.text.length; tw.done = true; },
    reset(t) { tw.text = t; tw.shown = 0; tw.done = t.length === 0; tw.blips = 0; acc = 0; wait = 0; nonSpace = 0; },
  };
  return tw;
}
