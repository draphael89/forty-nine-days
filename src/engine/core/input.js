// Actions, not keys. Keyboard + gamepad + script all feed the same action set, sampled once
// per simulation tick. Adapted from the user's pixel-arpg-starter (src/engine/input.js) /
// game-agent-harness skill (assets/input.js); gamepad deadzones from the Emberwick engine
// digest §7 (x 0.35, y 0.55).
//
// - A tap shorter than one tick is LATCHED, so it is never lost.
// - age(a) counts ticks since the action was last pressed; buffered(a, n) is age <= n and
//   not consumed (jump buffer, attack buffer).
// - script.hold/release/tap/releaseAll drive the same actions from code; bots, captures and
//   players share one path. The script never reads a clock.
// - 'pause' is an action like any other for menus, but the pause TOGGLE that stops the loop
//   is handled outside the tick (main.js listens for it directly: a paused loop runs no ticks).
//
// FROZEN after R3 (core). Contract: docs/ARCHITECTURE.md §3.4. R3 FIXER: + clearLatches(), bind() drops held keys.
// R7 (lead): mouse buttons are bindable codes 'Mouse0'..'Mouse4' (MouseEvent.button) on the same path as keys:
// left click attacks, right click is the special, the two side buttons dash. The context menu is suppressed.

/** The action set (docs/HARNESS.md). Order is stable: bit i of the mask is ACTIONS[i]. */
export const ACTIONS = /** @type {const} */ (['left', 'right', 'up', 'down', 'jump', 'attack', 'special', 'dash', 'interact', 'skill1', 'skill2', 'heal', 'pause', 'map']);

/** @typedef {typeof ACTIONS[number]} Action */

/** Default keyboard bindings (KeyboardEvent.code). Settings may rebind with input.bind(). */
export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyZ', 'KeyK'],
  attack: ['KeyX', 'KeyJ', 'Mouse0'],
  special: ['KeyC', 'KeyI', 'Mouse2'],
  dash: ['ShiftLeft', 'ShiftRight', 'KeyL', 'Mouse3', 'Mouse4'],
  interact: ['KeyE', 'KeyF'],
  skill1: ['KeyQ', 'KeyU'],
  skill2: ['KeyR', 'KeyO'],
  heal: ['KeyH'],
  pause: ['Escape', 'KeyP'],
  map: ['Tab', 'KeyM'],
};

/** Default gamepad buttons (standard mapping indices). */
export const DEFAULT_PAD = {
  left: [14], right: [15], up: [12], down: [13],
  jump: [0], dash: [1, 7], attack: [2], special: [3],
  skill1: [4], skill2: [5], heal: [6], interact: [], pause: [9], map: [8],
};
const STICK_DZ_X = 0.35, STICK_DZ_Y = 0.55;
const NEVER = 1 << 30;

/**
 * @param {{ target?: EventTarget | null, pads?: () => (Gamepad | null)[] }} [opts]
 *   target: where key events come from (window in the page, null in Node).
 *   pads: gamepad source (navigator.getGamepads in the page).
 */
export function createInput(opts = {}) {
  const target = opts.target === undefined ? (typeof window !== 'undefined' ? window : null) : opts.target;
  const pads = opts.pads ?? (typeof navigator !== 'undefined' && navigator.getGamepads ? () => navigator.getGamepads() : () => []);
  const N = ACTIONS.length;
  const index = Object.fromEntries(ACTIONS.map((a, i) => [a, i]));
  /** @type {Record<string, string[]>} */
  const keys = Object.fromEntries(ACTIONS.map((a) => [a, [...(DEFAULT_KEYS[a] ?? [])]]));
  /** @type {Record<string, number[]>} */
  const padButtons = Object.fromEntries(ACTIONS.map((a) => [a, [...(DEFAULT_PAD[a] ?? [])]]));
  /** @type {Map<string, number>} code -> action index */
  let codeToAction = new Map();
  const rebuild = () => { codeToAction = new Map(); for (const a of ACTIONS) for (const c of keys[a]) codeToAction.set(c, index[a]); };
  rebuild();

  const keyHeld = new Uint8Array(N);   // count of held keys per action
  const heldCodes = new Set();
  const latched = new Uint8Array(N);   // pressed since the last tick
  const scripted = new Int32Array(N);  // 0 off, -1 held until released, n > 0 ticks left
  const scriptLatch = new Uint8Array(N);
  const cur = new Uint8Array(N), prev = new Uint8Array(N);
  const age = new Int32Array(N).fill(NEVER);
  let anyKeyTick = false;

  if (target) {
    target.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      const a = codeToAction.get(e.code);
      if (a === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat || heldCodes.has(e.code)) return;
      heldCodes.add(e.code); keyHeld[a]++; latched[a] = 1; anyKeyTick = true;
    });
    target.addEventListener('keyup', (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Meta') { releaseKeys(); return; } // macOS drops keyups while Cmd is held
      if (!heldCodes.delete(e.code)) return;
      const a = codeToAction.get(e.code);
      if (a !== undefined && keyHeld[a] > 0) keyHeld[a]--;
    });
    target.addEventListener('blur', () => releaseKeys());
    // mouse buttons share the key path: a press latches (a click shorter than a tick is never lost)
    target.addEventListener('mousedown', (/** @type {MouseEvent} */ e) => {
      const code = 'Mouse' + e.button, a = codeToAction.get(code);
      if (a === undefined) return;
      e.preventDefault();
      if (typeof document !== 'undefined' && document.getElementById) document.getElementById('game')?.focus({ preventScroll: true });
      if (heldCodes.has(code)) return;
      heldCodes.add(code); keyHeld[a]++; latched[a] = 1; anyKeyTick = true;
    });
    target.addEventListener('mouseup', (/** @type {MouseEvent} */ e) => {
      const code = 'Mouse' + e.button;
      // the side buttons (3 back, 4 forward) navigate history on release unless it is cancelled
      if (codeToAction.has(code)) e.preventDefault();
      if (!heldCodes.delete(code)) return;
      const a = codeToAction.get(code);
      if (a !== undefined && keyHeld[a] > 0) keyHeld[a]--;
    });
    // right click is the special: never open the browser's context menu over the game
    target.addEventListener('contextmenu', (/** @type {MouseEvent} */ e) => e.preventDefault());
  }
  function releaseKeys() { heldCodes.clear(); keyHeld.fill(0); }

  /** @param {number} i @param {ArrayLike<Gamepad | null> | null | undefined} list one getGamepads() snapshot per tick */
  function padDown(i, list) {
    if (!list || !list.length) return false;
    const a = ACTIONS[i], btns = padButtons[a];
    for (let p = 0; p < list.length; p++) {
      const g = list[p];
      if (!g || !g.connected) continue;
      for (let k = 0; k < btns.length; k++) { const b = g.buttons[btns[k]]; if (b && (b.pressed || b.value > 0.5)) return true; }
      const ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0;
      if (a === 'left' && ax < -STICK_DZ_X) return true;
      if (a === 'right' && ax > STICK_DZ_X) return true;
      if (a === 'up' && ay < -STICK_DZ_Y) return true;
      if (a === 'down' && ay > STICK_DZ_Y) return true;
    }
    return false;
  }

  const check = (a) => {
    const i = index[a];
    if (i === undefined) throw new Error(`unknown action '${a}' (known: ${ACTIONS.join(' ')})`);
    return i;
  };

  const input = {
    ACTIONS,
    /** Call exactly once at the start of every simulation tick. */
    update() {
      for (let i = 0; i < N; i++) prev[i] = cur[i];
      const list = pads(); // one snapshot per tick
      for (let i = 0; i < N; i++) {
        const s = scripted[i];
        const down = keyHeld[i] > 0 || latched[i] === 1 || s !== 0 || scriptLatch[i] === 1 || padDown(i, list);
        cur[i] = down ? 1 : 0;
        if (s > 0) scripted[i] = s - 1;
        age[i] = cur[i] && !prev[i] ? 0 : age[i] >= NEVER ? NEVER : age[i] + 1;
      }
      latched.fill(0); scriptLatch.fill(0); anyKeyTick = false;
    },
    /** held this tick */
    down: (a) => cur[check(a)] === 1,
    /** went down this tick */
    pressed: (a) => { const i = check(a); return cur[i] === 1 && prev[i] === 0; },
    /** went up this tick */
    released: (a) => { const i = check(a); return cur[i] === 0 && prev[i] === 1; },
    /** ticks since the last press (0 = this tick); a large number if never or consumed */
    age: (a) => age[check(a)],
    /** pressed within the last `ticks` ticks and not consumed */
    buffered: (a, ticks = 6) => age[check(a)] <= ticks,
    /** mark the current press as used (a buffered jump fires once) */
    consume: (a) => { age[check(a)] = NEVER; },
    /** -1, 0 or 1 */
    axisX: () => cur[index.right] - cur[index.left],
    axisY: () => cur[index.down] - cur[index.up],
    /** bitmask of held actions this tick (bit i = ACTIONS[i]), for replays */
    mask() { let m = 0; for (let i = 0; i < N; i++) if (cur[i]) m |= 1 << i; return m; },
    /** true if any real key went down since the previous tick (title screens) */
    anyKey: () => anyKeyTick,

    /** Script API: the same path for bots, captures and the debug handle. */
    script: {
      /** hold until released (ticks < 0) or for n ticks */
      hold(a, ticks = -1) { scripted[check(a)] = ticks < 0 ? -1 : Math.max(1, Math.ceil(ticks)); },
      release(a) { scripted[check(a)] = 0; },
      /** down for `ticks` ticks (default 1), even if released before the next update */
      tap(a, ticks = 1) { const i = check(a); scripted[i] = Math.max(1, Math.ceil(ticks)); scriptLatch[i] = 1; },
      releaseAll() { scripted.fill(0); scriptLatch.fill(0); },
    },

    /** Replace the keyboard codes for an action (settings screen). Held keys are dropped first: their
     *  keyups would be looked up in the NEW table and leave the old action stuck held (R3 fix). */
    bind(a, codes) { releaseKeys(); keys[ACTIONS[check(a)]] = [...codes]; rebuild(); },
    /** Replace the gamepad buttons for an action. */
    bindPad(a, buttons) { padButtons[ACTIONS[check(a)]] = [...buttons]; },
    /** Current bindings (copies). */
    bindings: () => ({ keys: structuredCloneSafe(keys), pad: structuredCloneSafe(padButtons) }),
    /** Forget keyboard presses latched since the last tick but keep keys that are still held (R3:
     *  resuming from the pause menu must not replay the menu's Space/arrow presses as gameplay). */
    clearLatches() { latched.fill(0); anyKeyTick = false; },
    /** Drop every held key and script hold (room change, focus loss, scene change). */
    releaseAll() { releaseKeys(); input.script.releaseAll(); latched.fill(0); },
  };
  return input;
}

function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }
