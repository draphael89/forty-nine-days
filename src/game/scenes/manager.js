// Scene manager: a registry of scenes by name, palette-safe fade transitions, and the overlay
// layer (pause / settings menus, toasts) drawn on top of whatever scene is current.
//
// - go(name, opts): an in-game transition, advanced by the SIM TICK (deterministic under step):
//   fade out over 11 ticks, swap (the new scene's enter() bakes synchronously behind solid black),
//   fade in over 14 ticks (ARCHITECTURE §7.1). Player input is locked while busy().
// - cut(name, opts): instant swap, used by __game.goto (capture.mjs shoots 2 ticks after a goto).
// - The fade is a Bayer-dithered veil of panel ink drawn in the HUD list, so every pixel stays a
//   palette colour (renderer.setFade multiplies colours off-palette and is invisible to
//   capture/hash). With the HUD hidden (nohud=1) it falls back to renderer.setFade.
// - render(alpha): current.draw(alpha) fills the lists, the manager adds the veil and the
//   overlays, then calls renderer.endFrame() once.
//
// Owner: SHELL.

export const FADE_OUT = 11, FADE_IN = 14;

/**
 * @typedef {Object} Scene
 * @property {string} name
 * @property {(opts?: Record<string, any>) => (void | Promise<void>)} enter
 * @property {() => void} exit
 * @property {(dt: number, tick: number) => void} update
 * @property {(dt: number, tick: number) => void} [frozen]
 * @property {(alpha: number) => void} draw
 * @property {() => Record<string, any>} info
 */

/**
 * @param {{ renderer: any, ui: any, events: any, hudOn: () => boolean, onSwap?: (name: string) => void }} deps
 */
export function createSceneManager(deps) {
  const { renderer, ui, events } = deps;
  /** @type {Map<string, Scene>} */
  const scenes = new Map();
  /** @type {Scene | null} */ let cur = null;
  let curName = '';
  /** 'none' | 'out' | 'hold' | 'in' */
  let phase = 'none', t = 0;
  let toName = '', toOpts = /** @type {Record<string, any>} */ ({});
  /** @type {Array<{ draw: (alpha: number) => void }>} */
  const overlays = [];

  function swap(name, opts) {
    const next = scenes.get(name);
    if (!next) throw new Error(`unknown scene '${name}' (have ${[...scenes.keys()].join(', ')})`);
    if (cur) { cur.exit(); events.emit('scene:exit', curName); }
    cur = next; curName = name;
    const r = next.enter(opts);
    events.emit('scene:enter', name);
    deps.onSwap?.(name);
    return r;
  }

  function veilLevel() {
    if (phase === 'out') return Math.min(16, Math.round((16 * t) / FADE_OUT));
    if (phase === 'hold') return 16;
    if (phase === 'in') return Math.max(0, Math.round(16 * (1 - t / FADE_IN)));
    return 0;
  }

  let seq = 0; // transition token (see cut / update)
  const mgr = {
    /** @param {Scene} s */
    register(s) { scenes.set(s.name, s); return s; },
    has: (name) => scenes.has(name),
    /** @param {string} name */
    get: (name) => scenes.get(name),
    current: () => cur,
    currentName: () => curName,
    /** true while a transition runs (input locked) */
    busy: () => phase !== 'none',
    /**
     * Instant swap (harness goto, boot). Cancels any running transition.
     * @param {string} name @param {Record<string, any>} [opts]
     */
    async cut(name, opts = {}) {
      phase = 'none'; t = 0; seq++;   // a pending async enter() from an earlier go() is now stale
      await swap(name, opts);
    },
    /**
     * Fade to another scene (in-game). Ignored while another transition runs.
     * @param {string} name @param {Record<string, any>} [opts]
     */
    go(name, opts = {}) {
      if (phase !== 'none') return false;
      if (!scenes.has(name)) throw new Error(`unknown scene '${name}'`);
      phase = 'out'; t = 0; toName = name; toOpts = opts;
      return true;
    },
    /** @param {number} dt @param {number} tick */
    update(dt, tick) {
      if (phase === 'out') {
        t++;
        if (cur) cur.update(dt, tick);
        if (t >= FADE_OUT) {
          const r = swap(toName, { ...toOpts, via: toOpts.via ?? 'transition' });
          // R3 FIXER: a cut() while this enter() is pending bumps seq, so the late resolution is ignored
          // instead of starting a fade-in (and locking input) on the scene the cut installed
          if (r && typeof r.then === 'function') { const id = ++seq; phase = 'hold'; t = 0; r.then(() => { if (id === seq) { phase = 'in'; t = 0; } }); }
          else { phase = 'in'; t = 0; }
        }
        return;
      }
      if (phase === 'hold') return;
      if (phase === 'in') { t++; if (t >= FADE_IN) { phase = 'none'; t = 0; } }
      if (cur) cur.update(dt, tick);
    },
    /** @param {number} dt @param {number} tick */
    frozen(dt, tick) { if (cur && cur.frozen) cur.frozen(dt, tick); },
    /** @param {{ draw: (alpha: number) => void }} o */
    addOverlay(o) { overlays.push(o); return o; },
    /** @param {number} alpha */
    render(alpha) {
      if (!cur) return;
      cur.draw(alpha);
      const lv = veilLevel();
      if (deps.hudOn()) { ui.veil(lv); renderer.setFade(0); }
      else renderer.setFade(lv / 16);
      for (let i = 0; i < overlays.length; i++) overlays[i].draw(alpha);
      renderer.endFrame();
    },
    info: () => ({ scene: curName, transition: phase === 'none' ? null : { phase, t, to: toName, veil: veilLevel() } }),
    names: () => [...scenes.keys()],
  };
  return mgr;
}
