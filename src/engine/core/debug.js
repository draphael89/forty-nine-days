// The window.__game debug handle (docs/HARNESS.md). Everything an agent needs to drive and
// observe the game without a person: pause/step, scripted input, state, captures, hashes.
//
// Core does not know the game. Game code REGISTERS what it can report through `provide`:
//   provide.info(fn)          fn() -> partial info object (scene, realm, room, seed, cam, player, enemies, ...)
//   provide.goto(fn)          async fn(scene, opts) -> rebuilds the game in that scene
//   provide.cheat(name, fn)   fn(...args) -> any   ('god' | 'kill-all' | 'hp' | 'boon' | 'heal' | 'teleport')
//   provide.perf(fn)          fn() -> extra perf fields
//   provide.stub(name, why)   declare a contract function that is not fully backed yet; info().stubs lists them
// Stubs announce themselves ONLY through info().stubs, never console.warn (capture --strict
// treats warnings as failures).
//
// FROZEN after R3 (core). Contract: docs/ARCHITECTURE.md §3.6.

/**
 * @typedef {Object} RendererLike
 * @property {(view?: string) => string} capture
 * @property {(view?: string) => string} hash
 * @property {() => string[]} views
 * @property {(v: string) => void} setView
 * @property {{ drawCalls: number, lights: number, quality: string, [k: string]: any }} stats
 */

/**
 * @param {{ loop: ReturnType<typeof import('./loop.js').createLoop>,
 *           input: ReturnType<typeof import('./input.js').createInput>,
 *           renderer: RendererLike,
 *           flags?: Record<string, any> }} deps
 */
export function createDebugHandle(deps) {
  const { loop, input } = deps;
  let renderer = deps.renderer;
  /** @type {Array<() => Record<string, any>>} */
  const infoFns = [];
  /** @type {Array<() => Record<string, any>>} */
  const perfFns = [];
  /** @type {Map<string, (...args: any[]) => any>} */
  const cheats = new Map();
  /** @type {Map<string, string>} */
  const stubs = new Map();
  /** @type {null | ((scene: string, opts: Record<string, any>) => Promise<void>)} */
  let gotoFn = null;

  const provide = {
    /** @param {() => Record<string, any>} fn */
    info(fn) { infoFns.push(fn); },
    /** @param {(scene: string, opts: Record<string, any>) => Promise<void>} fn */
    goto(fn) { gotoFn = fn; },
    /** @param {string} name @param {(...args: any[]) => any} fn */
    cheat(name, fn) { cheats.set(name, fn); },
    /** @param {() => Record<string, any>} fn */
    perf(fn) { perfFns.push(fn); },
    /** @param {string} name @param {string} why */
    stub(name, why) { stubs.set(name, why); },
    unstub(name) { stubs.delete(name); },
    /** swap the renderer (context restore) */
    renderer(r) { renderer = r; },
  };

  const handle = {
    /** true once the first frame has rendered */
    ready: false,
    pause(on = true) { loop.pause(!!on); },
    paused: () => loop.paused,
    step(n = 1) { loop.step(Math.max(0, n | 0)); },
    render() { loop.render(); },
    /** PNG data URL of the 640x360 internal frame for that view (re-renders the current state, advances nothing) */
    capture: (view = 'final') => renderer.capture(view),
    /** FNV-1a hex of that frame's RGBA bytes */
    hash: (view = 'final') => renderer.hash(view),
    views: () => renderer.views(),
    setView(v) { renderer.setView(v); loop.render(); },
    input: {
      hold: (a, ticks) => input.script.hold(a, ticks ?? -1),
      release: (a) => input.script.release(a),
      tap: (a, ticks) => input.script.tap(a, ticks ?? 1),
      releaseAll: () => input.script.releaseAll(),
    },
    actions: () => [...input.ACTIONS],
    /** JSON-safe state */
    info() {
      /** @type {Record<string, any>} */
      const out = { scene: null, realm: null, room: null, seed: deps.flags?.seed ?? null, tick: loop.tick, fps: round1(loop.perf.fps), cam: null, player: null, enemies: [] };
      for (const f of infoFns) Object.assign(out, f());
      out.tick = loop.tick;
      out.paused = loop.paused;
      if (stubs.size) out.stubs = Object.fromEntries(stubs);
      return JSON.parse(JSON.stringify(out));
    },
    /** @param {string} scene @param {Record<string, any>} [opts] */
    async goto(scene, opts = {}) {
      if (!gotoFn) throw new Error('goto: no scene router registered');
      await gotoFn(scene, opts);
      loop.render();
    },
    /** @param {string} cmd @param {...any} args */
    cheat(cmd, ...args) {
      const f = cheats.get(cmd);
      if (!f) return { error: `unknown cheat '${cmd}'`, known: [...cheats.keys()] };
      const r = f(...args);
      loop.render();
      return r;
    },
    perf() {
      const p = loop.perf, s = renderer.stats;
      /** @type {Record<string, any>} */
      const out = { fps: round1(p.fps), frameMs: round2(p.frameMs), simMs: round2(p.simMs), renderMs: round2(p.renderMs), droppedMs: Math.round(p.droppedMs), drawCalls: s.drawCalls, lights: s.lights, quality: s.quality };
      for (const f of perfFns) Object.assign(out, f());
      return out;
    },
    /** registration surface for game code (not used by tools) */
    provide,
  };
  return handle;
}

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

/** Parse the URL flags of docs/HARNESS.md. Unknown flags are kept as strings. @param {string} search */
export function parseFlags(search) {
  const q = new URLSearchParams(search);
  /** @type {Record<string, any>} */
  const f = {};
  for (const [k, v] of q) f[k] = v;
  const int = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Math.trunc(Number(q.get(k))) : d);
  const bool = (k) => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
  f.seed = q.has('seed') ? int('seed', DEV_SEED) >>> 0 : null;
  f.paused = bool('paused');
  f.scene = q.get('scene') ?? 'title';
  f.realm = q.get('realm');
  f.room = q.get('room');
  f.x = q.has('x') ? Number(q.get('x')) : null;
  f.y = q.has('y') ? Number(q.get('y')) : null;
  f.view = q.get('view') ?? 'final';
  f.nohud = bool('nohud');
  f.q = q.get('q') ?? 'med';
  f.mute = bool('mute');
  f.god = bool('god');
  return f;
}

/** Fixed dev seed used when the URL gives none (shipped play may seed from the clock in main.js only). */
export const DEV_SEED = 7;
