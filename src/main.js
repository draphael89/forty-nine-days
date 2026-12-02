// Boot: URL flags (docs/HARNESS.md) + saved settings -> renderer, input, events, loop, game -> window.__game.
// Owner: INTEGRATOR (R3). Wires the four builders' modules together:
//   - ART's material painters replace bake.js's placeholder tile painters (installTilePainters)
//   - PHYS's player controller (createPlayerController) drives the shell's play scenes
//   - the room registry (src/game/rooms/index.js) replaces SHELL's ROOMS; the run set is validated
//     with PHYS's validateWorld at boot (errors go to info().stubs and the console)
//   - R4 slice: the hub is the real Ford of Lamps, the run set is realm I (Lantern Street, Ash Stair,
//     Incense Garden); combat kit / enemies / combat FX / feel are wired in src/game/scenes/play.js
//   - RENDER's context restore (onContextLost / onContextRestored) and the LUT worker prefetch
//   - SHELL's saved Scale / Quality settings apply when the URL gives none

import { createLoop } from './engine/core/loop.js';
import { createInput } from './engine/core/input.js';
import { createEvents } from './engine/core/events.js';
import { createDebugHandle, parseFlags, DEV_SEED } from './engine/core/debug.js';
import { createRenderer } from './engine/render/renderer.js';
import { paletteFor } from './engine/art/palette.js';
import { installTilePainters } from './engine/art/painters/index.js';
import { registerTilePainter } from './engine/world/bake.js';
import { parseRoom } from './engine/world/room.js';
import { validateWorld } from './engine/world/validate.js';
import { createPlayerController, resolveTuning } from './game/player/controller.js';
import { createSettingsStore } from './game/settings.js';
import { memoryStorage } from './game/save.js';
import { ROOMS, RUN_SET, TEST_SET } from './game/rooms/index.js';
import { createGame } from './game/game.js';

function bootError(e) {
  const el = document.getElementById('boot-error');
  const msg = String((e && (e.stack || e.message)) || e);
  if (el) { el.textContent = `Forty-Nine Days could not start.\n\n${msg}`; el.hidden = false; }
  console.error(e);
}

/** @param {boolean} on */
function contextOverlay(on) {
  const el = document.getElementById('ctx-lost');
  if (el) el.hidden = !on;
}

// ART's painters for stone, brick, earth, wood (play) and the back wall (bake.js placeholders stay
// for spikes and anything ART has not painted). Module scope: once per page.
installTilePainters(registerTilePainter);

async function boot() {
  const flags = parseFlags(location.search);
  if (flags.seed === null) flags.seed = DEV_SEED; // shipped play may seed from the clock here, never in the sim
  const num = (k) => (flags[k] !== undefined && flags[k] !== '' && Number.isFinite(Number(flags[k])) ? Number(flags[k]) : undefined);
  // look keys: the renderer reads every look.js key from the URL itself (urlLook); only the LUT options here
  const lut = {};
  if (num('deadzone') !== undefined) lut.deadZone = num('deadzone');
  if (num('ditherdist') !== undefined) lut.maxDist = num('ditherdist');
  if (num('snaphue') !== undefined) lut.hueK = num('snaphue');
  if (num('snaphuel') !== undefined) lut.hueL = num('snaphuel');

  // saved settings (SHELL): used only where the URL is silent, so captures stay reproducible
  // save=0 (HARNESS.md): saves and settings live in memory only, so a long-lived browser profile's
  // deaths / seen lines / settings cannot change frames between loads (R3 FIXER, code finding 13)
  const storage = flags.save === '0' || flags.save === 'false' ? memoryStorage() : undefined;
  let saved = { scale: 0, quality: 'auto' };
  try { saved = createSettingsStore(storage ? { storage } : {}).load(); } catch { /* storage blocked: defaults */ }
  // parseFlags defaults q to 'med', so read the RAW URL value: the saved Quality applies only when
  // the URL names none (R3 fix; it was dead code before)
  const urlQ = new URLSearchParams(location.search).get('q');
  const quality = urlQ || (!saved.quality || saved.quality === 'auto' ? undefined : saved.quality);
  const scale = num('scale') ?? (saved.scale || undefined);

  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'));
  /** @type {ReturnType<typeof createLoop>} */
  let loop;
  let pausedBeforeLoss = false;
  const renderer = createRenderer(canvas, {
    quality, lut, scale,
    // RENDER R3: called with no argument on loss, with the error only if the rebuild failed
    onContextLost: (err) => {
      if (err) { bootError(err); return; }
      contextOverlay(true);
      if (loop) { pausedBeforeLoss = loop.paused; loop.pause(true); }
    },
    onContextRestored: () => {
      contextOverlay(false);
      if (loop) { loop.pause(pausedBeforeLoss); loop.render(); }
    },
  });
  if (renderer.views().includes(flags.view)) renderer.setView(flags.view);
  renderer.setHud(!flags.nohud);
  // build the boot realms' LUTs in the worker instead of on the main thread (same bytes either way)
  renderer.prefetchPalette(paletteFor('hub'));
  renderer.prefetchPalette(paletteFor('preta'));

  // the run set must be a connected, reachable world (PHYS validateWorld); a broken room still boots
  // R4: two closed sets, validated apart (the run's realm I loop; the harness test rooms)
  const world = { errors: /** @type {string[]} */ ([]) };
  for (const set of [RUN_SET, TEST_SET]) world.errors.push(...validateWorld(Object.fromEntries(set.map((id) => [id, parseRoom(ROOMS[id])]))).errors);
  if (world.errors.length) console.error(`room set invalid:\n  ${world.errors.join('\n  ')}`);

  const input = createInput();
  const events = createEvents();
  /** @type {ReturnType<typeof createGame>} */
  let game;
  loop = createLoop({
    update(dt, tick) { input.update(); game.update(dt, tick); },
    frozen(dt, tick) { input.update(); game.frozen(dt, tick); },
    render(alpha) { game.render(alpha); },
  });
  const handle = createDebugHandle({ loop, input, renderer, flags });
  /** @type {any} */ (window).__game = handle;
  game = createGame({
    renderer, input, loop, events, debug: handle, flags, rooms: ROOMS, storage,
    // PHYS controller; play.js passes its partial placeholder TUNING, resolveTuning completes it
    createController: (t) => createPlayerController(resolveTuning(t)),
  });
  if (world.errors.length) handle.provide.stub('rooms', `validateWorld: ${world.errors.join('; ')}`);
  handle.provide.perf(() => ({ rooms: Object.keys(ROOMS).length, roomSetValid: world.errors.length === 0 }));

  // pause toggle lives OUTSIDE the tick: a paused loop runs no ticks, so it could never read an unpause.
  // (game.js syncs its pause MENU from its own keydown listener after this one has toggled.)
  window.addEventListener('keydown', (e) => {
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && !e.metaKey && !e.ctrlKey && !renderer.isLost()) {
      const resuming = loop.paused;
      // R4-fix (perf-bugs): the run's pause menu does not open on the title (Esc is "back" there, title.js)
      if (!resuming && game.canPause && !game.canPause()) return;
      loop.pause(!resuming);
      // keys pressed in the pause menu are latched in input.js; drop them NOW, before the next rAF can
      // run a tick (game.js closes the menu a task later). Keys still held are kept. (R3 FIXER)
      if (resuming) input.clearLatches();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.releaseAll(); });

  await renderer.whenLutsReady();
  // R4-fix (perf-bugs): the documented `day=` URL flag reaches the room scene
  // INTEGRATOR R5 (RUN DIRECTOR request): `option=` (the door of a run day) reaches the room scene too
  await game.goto(flags.scene, { realm: flags.realm, room: flags.room, seed: flags.seed, x: flags.x, y: flags.y, day: flags.day, option: flags.option });
  loop.pause(flags.paused);
  loop.render();
  handle.ready = true;
  loop.start();
}

boot().catch(bootError);
