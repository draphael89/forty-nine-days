// Fixed 60 Hz simulation with interpolated drawing.
// Adapted from the user's pixel-arpg-starter (src/engine/loop.js) / game-agent-harness skill
// (assets/loop.js). Additions: vsync-jitter snap (technique from the Emberwick engine digest
// §1), hitstop (frozen ticks), a sim time scale that stays deterministic under step(n), and
// timing for perf().
//
// Rules (docs/HARNESS.md):
// - pause/resume are handled OUTSIDE the tick. Nothing read inside update() can unpause.
// - step(n) pauses first, runs exactly n ticks, then renders once with alpha = 1.
// - The clock is read only here, for real-time pacing and perf numbers. The simulation itself
//   receives a fixed dt and the integer tick; it never reads a clock.
//
// FROZEN after R3 (core). Contract: docs/ARCHITECTURE.md §3.3.

export const HZ = 60;
export const STEP = 1 / HZ;
const STEP_MS = 1000 / HZ;

/**
 * @typedef {Object} LoopHooks
 * @property {(dt: number, tick: number) => void} update   one simulation tick; dt = STEP * timeScale
 * @property {(dt: number, tick: number) => void} [frozen] runs instead of update during hitstop
 *   (input, fx and UI may tick; the simulation must not)
 * @property {(alpha: number) => void} render              alpha in [0,1]: blend prev -> current tick
 * @property {number} [maxSteps]                           cap per animation frame (default 5)
 * @property {() => number} [now]                          clock in ms (default performance.now)
 * @property {(cb: FrameRequestCallback) => number} [raf]
 * @property {(h: number) => void} [caf]
 */

/** @param {LoopHooks} o */
export function createLoop(o) {
  const maxSteps = o.maxSteps ?? 5;
  const now = o.now ?? (() => performance.now());
  const raf = o.raf ?? ((cb) => requestAnimationFrame(cb));
  const caf = o.caf ?? ((h) => cancelAnimationFrame(h));
  let acc = 0, last = -1, handle = 0, hitstopLeft = 0;
  // perf: exponential moving averages in ms
  const perf = { fps: 0, frameMs: 0, simMs: 0, renderMs: 0, droppedMs: 0, ticksLastFrame: 0 };
  const ema = (old, v) => (old === 0 ? v : old + (v - old) * 0.1);

  function tickOnce() {
    const dt = STEP * loop.timeScale;
    if (hitstopLeft > 0) { hitstopLeft--; (o.frozen ?? noop)(dt, loop.tick); }
    else o.update(dt, loop.tick);
    loop.tick++;
  }

  function renderTimed(alpha) {
    const t0 = now();
    o.render(alpha);
    perf.renderMs = ema(perf.renderMs, now() - t0);
  }

  const loop = {
    running: false,
    paused: false,
    /** ticks simulated since boot (or since resetTick) */
    tick: 0,
    /**
     * Simulation time scale (Bardo Breath 0.25). Scales dt handed to update(); ticks still run
     * one per step, so step(n) stays deterministic and slow motion is visible in captures.
     */
    timeScale: 1,
    perf,

    start() {
      if (loop.running) return;
      loop.running = true; last = -1;
      handle = raf(frame);
    },
    stop() { loop.running = false; caf(handle); },
    /** @param {boolean} [on] pause (true) or resume (false). Resetting the accumulator avoids a burst. */
    pause(on = true) { loop.paused = !!on; acc = 0; last = -1; },
    /** Freeze the simulation for n ticks (hitstop); the longer of the current and the new wins. */
    hitstop(n) { hitstopLeft = Math.max(hitstopLeft, n | 0); },
    hitstopLeft: () => hitstopLeft,
    /** Pause, advance exactly n ticks now, then render once showing the state after the last tick. */
    step(n = 1) {
      if (!loop.paused) loop.pause(true);
      const t0 = now();
      for (let i = 0; i < n; i++) tickOnce();
      if (n > 0) perf.simMs = ema(perf.simMs, (now() - t0) / n);
      acc = 0;
      renderTimed(1);
    },
    /** Render the current state without advancing. */
    render() { renderTimed(1); },
    /** After a long synchronous job (room bake) so the next frame does not try to catch up. */
    resetAccumulator() { acc = 0; last = -1; },
    resetTick(t = 0) { loop.tick = t; },
  };

  function frame(t) {
    if (!loop.running) return;
    handle = raf(frame);
    let dt = last < 0 ? STEP_MS : Math.min(250, Math.max(0, t - last));
    if (last >= 0) perf.frameMs = ema(perf.frameMs, dt);
    last = t;
    perf.fps = perf.frameMs > 0 ? 1000 / perf.frameMs : 0;
    if (!loop.paused) {
      // absorb vsync jitter: frames within 1.5 ms of one step count as exactly one step
      if (Math.abs(dt - STEP_MS) < 1.5) dt = STEP_MS;
      else if (Math.abs(dt - 2 * STEP_MS) < 2) dt = 2 * STEP_MS;
      acc += dt;
      let n = 0;
      const t0 = now();
      while (acc >= STEP_MS - 1e-6 && n < maxSteps) { tickOnce(); acc -= STEP_MS; n++; }
      if (n > 0) perf.simMs = ema(perf.simMs, (now() - t0) / n);
      if (acc >= STEP_MS) { perf.droppedMs += acc - (acc % STEP_MS); acc %= STEP_MS; }
      perf.ticksLastFrame = n;
    }
    renderTimed(loop.paused ? 1 : Math.max(0, Math.min(1, acc / STEP_MS)));
  }

  return loop;
}

function noop() {}
