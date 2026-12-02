// Game shell: scenes (title, hub, room, death), transitions, the pause menu, save/settings, the
// audio engine and the UI kit, behind the R3 shape createGame(deps) -> { update, frozen, render,
// goto, info } (ARCHITECTURE §7.1) and the __game debug registrations (HARNESS.md).
//
// Scene flow: title --Wake--> hub (Ford of Lamps) --Descent Gate--> room (day 1) --door--> room
// (day 2, ...) ; hp 0 --> death (taken / six lights / rising) --> hub (rebirth on the Shore, Bo).
// __game.goto cuts instantly (captures shoot 2 ticks after a goto); in-game moves fade over
// 11 + 14 sim ticks with a palette-safe dither veil.
//
// Pause: main.js (INTEGRATOR) toggles loop.pause on Esc/P outside the tick. This module adds its
// own keydown listener (registered before main's) that syncs the pause MENU to a key-driven
// pause once the key's dispatch is over and navigates it, so harness pauses (paused=1, step)
// never show a menu.
//
// Seams: deps.createController (PHYS's createPlayerController) replaces the placeholder
// controller; deps.rooms replaces the room registry (INTEGRATOR, src/game/rooms/index.js).
//
// Owner: SHELL.

import { createStreams } from '../engine/core/rng.js';
import { bakeArt } from '../engine/art/registry.js';
import { DEV_SEED } from '../engine/core/debug.js';
import { createUI } from '../engine/ui/ui.js';
import { createAudio } from '../engine/audio/audio.js';
import { MAT } from '../engine/art/materials.js';
import { createSaveStore, defaultSave } from './save.js';
import { createSettingsStore, applySettings } from './settings.js';
import { createSceneManager } from './scenes/manager.js';
import { createPlayScene, placeholderController, ROOMS, TUNING } from './scenes/play.js';
import { createTitleScene } from './scenes/title.js';
import { createDeathScene } from './scenes/death.js';
import { createSettingsPanel, createPauseMenu, keyCommand } from './scenes/menus.js';

export { TUNING, ROOMS };

/** Scenes named in HARNESS.md that SHELL does not build (they fall back to the test room). */
const FALLBACK_SCENES = new Set(['boss', 'gallery']);

/**
 * @param {{ renderer: ReturnType<typeof import('../engine/render/renderer.js').createRenderer>,
 *           input: ReturnType<typeof import('../engine/core/input.js').createInput>,
 *           loop: ReturnType<typeof import('../engine/core/loop.js').createLoop>,
 *           events: ReturnType<typeof import('../engine/core/events.js').createEvents>,
 *           debug: ReturnType<typeof import('../engine/core/debug.js').createDebugHandle>,
 *           flags: Record<string, any>,
 *           createController?: (tuning: any) => any,
 *           rooms?: Record<string, any>,
 *           storage?: any }} deps
 */
export function createGame(deps) {
  const { renderer, input, loop, events, debug, flags } = deps;
  const browser = typeof window !== 'undefined';
  let streams = createStreams(flags.seed ?? DEV_SEED);
  let god = !!flags.god;
  let requested = flags.scene ?? 'title';
  const hudOn = !flags.nohud;

  // ---- persistent state ----------------------------------------------------------------------
  const saveStore = createSaveStore(deps.storage ? { storage: deps.storage } : {});
  const settingsStore = createSettingsStore(deps.storage ? { storage: deps.storage } : {});
  const save = saveStore.load() ?? defaultSave();
  const settings = settingsStore.load();

  // ---- systems ---------------------------------------------------------------------------------
  const ui = createUI(renderer);
  const audio = createAudio({ mute: !!flags.mute, seed: flags.seed ?? DEV_SEED, volumes: settings.volumes });
  applySettings(settings, { input, audio });
  audio.attach(events, { stepSound: (mat) => (mat === MAT.WOOD ? 'step_wood' : mat === MAT.WATER ? 'step_water' : 'step_stone') });
  if (browser) audio.attachUnlock(window);
  const playerRegion = renderer.atlas.add('placeholder.player', bakeArt('placeholder.player', {}, 1));

  const manager = createSceneManager({ renderer, ui, events, hudOn: () => hudOn });
  /** @type {{ text: string, ticks: number }} */
  const toast = { text: '', ticks: 0 };
  events.on('ui:toast', (text) => { toast.text = String(text ?? ''); toast.ticks = 150; });

  /** shared context every scene reads (see play.js ShellCtx) */
  const sh = /** @type {any} */ ({
    renderer, input, loop, events, ui, audio, manager, settings, save, playerRegion,
    rooms: deps.rooms ?? ROOMS,
    makeController: deps.createController ?? placeholderController,
    streams: () => streams,
    god: () => god,
    run: null,
    persist: () => saveStore.save(save),
    wipeSave() {
      saveStore.wipe();
      const fresh = defaultSave();
      Object.assign(save.meta, fresh.meta); save.run = null;
      saveStore.save(save);
    },
    /** @param {{ killer: string, realm: string, day: number, room: string }} d */
    onDeath(d) {
      const m = save.meta;
      m.deaths++; m.lastKiller = d.killer; m.lastRealm = d.realm; m.lastDay = d.day; m.bestDay = Math.max(m.bestDay, d.day);
      save.run = null; sh.run = null;
      saveStore.save(save);
      manager.go('death', { ...d, from: manager.currentName() });
    },
    /** leaving a play scene through a side door */
    onDoor(kind, door, room) {
      if (kind === 'hub') {
        sh.run = { day: 1, realm: 'hub', visits: {} };
        save.meta.runs++; saveStore.save(save);
        manager.go('room', { room: door.to?.room ?? 'test', spawn: door.to?.door ?? 'start', via: 'descent' });
      } else {
        if (!sh.run) sh.run = { day: 1, realm: room.realm, visits: {} };
        sh.run.day = Math.min(49, sh.run.day + 1);
        manager.go('room', { room: door.to?.room ?? room.id, spawn: door.to?.door ?? 'start', via: 'door' });
      }
    },
  });

  const settingsPanel = createSettingsPanel({ ui, audio, input, settings, saveSettings: () => settingsStore.save(settings), sfx: (n) => audio.sfx(n) });
  sh.settingsPanel = settingsPanel;

  manager.register(createTitleScene(sh));
  manager.register(createPlayScene('hub', sh));
  manager.register(createPlayScene('room', sh));
  manager.register(createDeathScene(sh));

  // ---- overlays: toasts, settings (title), pause menu ----------------------------------------------
  manager.addOverlay({ draw() { if (toast.ticks > 0 && !pause.open) { ui.toast(toast.text, 40); } } });
  const pause = createPauseMenu({
    ui, settingsPanel, sfx: (n) => audio.sfx(n),
    onResume() { pause.hide(); audio.setPaused(false); input.releaseAll(); loop.pause(false); },
    onQuit() { pause.hide(); audio.setPaused(false); sh.run = null; manager.cut('title').then(() => loop.pause(false)); },
  });
  manager.addOverlay(pause);
  if (browser) {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const isPause = e.code === 'Escape' || e.code === 'KeyP';
      if (isPause && pause.nested()) { pause.command('back'); e.stopImmediatePropagation(); e.preventDefault(); loop.render(); return; }
      // main.js's listener (registered after this one) toggles loop.pause; read the result after the
      // whole dispatch (a microtask would run between the two listeners)
      // while the GL context is lost main.js ignores pause keys (the loss pause is not a menu pause)
      if (isPause) { if (!e.repeat && !renderer.isLost()) setTimeout(syncPause, 0); return; }
      if (pause.open && loop.paused) {
        const c = keyCommand(e.code);
        if (c) { e.preventDefault(); pause.command(c); loop.render(); }
      }
    });
  }
  function syncPause() {
    if (loop.paused && !pause.open) { pause.show(); audio.setPaused(true); }
    else if (!loop.paused && pause.open) closeMenuOnResume();
  }
  // R3 FIXER: one source of truth. The loop's pause flag wins: whenever the loop runs with the menu
  // still open (Esc resume, __game.pause(false), context restore), the menu closes and the presses
  // latched while it was open are dropped, so menu keys never replay as gameplay on the first tick.
  // Pausing from the harness (paused=1, step, __game.pause(true)) or a context loss never opens it.
  function closeMenuOnResume() { pause.hide(); audio.setPaused(false); input.clearLatches(); }

  const num = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));

  const game = {
    /** one simulation tick (input.update() has already run) */
    update(dt, tick) {
      if (toast.ticks > 0) toast.ticks--;
      manager.update(dt, tick);
    },
    /** hitstop tick: nothing in the sim moves */
    frozen(dt, tick) { manager.frozen(dt, tick); },
    /** @param {number} alpha */
    render(alpha) { if (pause.open && !loop.paused) closeMenuOnResume(); manager.render(alpha); },
    /** @param {string} scene @param {Record<string, any>} [opts] */
    async goto(scene, opts = {}) {
      requested = scene;
      if (opts.seed !== undefined && opts.seed !== null && opts.seed !== '') streams = createStreams(Number(opts.seed) >>> 0);
      input.releaseAll();
      pause.hide();
      if (FALLBACK_SCENES.has(scene) || !manager.has(scene)) {
        debug.provide.stub(`scene:${scene}`, `scene '${scene}' is not built yet (SHELL); the room scene with room 'test' is shown instead`);
        if (!sh.run) sh.run = { day: 1, realm: 'hub', visits: {} };
        await manager.cut('room', { room: 'test', x: num(opts.x), y: num(opts.y) });
        return;
      }
      if (scene === 'room' && !sh.run) sh.run = { day: num(opts.day) ?? 1, realm: opts.realm ?? 'hub', visits: {} };
      if (scene === 'death') { await manager.cut('death', { killer: opts.killer ?? 'the spikes', realm: opts.realm ?? 'hub', day: num(opts.day) ?? 1, room: opts.room ?? 'test' }); return; }
      await manager.cut(scene, { ...opts, x: num(opts.x), y: num(opts.y) });
    },
    info() {
      const cur = manager.current();
      const s = cur ? cur.info() : {};
      return {
        scene: manager.currentName(), requestedScene: requested, realm: s.realm ?? null, room: s.room ?? null, seed: streams.root,
        cam: s.cam ?? null, player: s.player ?? null, enemies: s.enemies ?? [],
        run: sh.run ? { day: sh.run.day, realm: sh.run.realm } : null,
        shell: {
          ...manager.info(),
          ...(s.play ? { play: s.play } : {}), ...(s.title ? { title: s.title } : {}), ...(s.death ? { death: s.death } : {}),
          menu: { pause: pause.open, settings: settingsPanel.open, sel: pause.open ? pause.sel : settingsPanel.sel },
          toast: toast.ticks > 0 ? toast.text : null,
          save: { deaths: save.meta.deaths, runs: save.meta.runs, lastKiller: save.meta.lastKiller, storage: saveStore.storageKind(), lastLoad: saveStore.lastLoad },
          settings: { volumes: { ...settings.volumes }, screenShake: settings.screenShake, flashes: settings.flashes, scale: settings.scale, quality: settings.quality },
          audio: audio.info(),
          ui: ui.stats(),
        },
        render: { ...renderer.stats, palette: renderer.paletteInfo(), view: renderer.view },
      };
    },
  };

  // ---- debug handle registration ----------------------------------------------------------------
  const P = () => { const c = manager.current(); return c && typeof c.player === 'function' ? c.player() : null; };
  debug.provide.info(() => game.info());
  debug.provide.goto((scene, opts) => game.goto(scene, opts));
  debug.provide.cheat('god', (on = true) => { god = !!on; return { god }; });
  debug.provide.cheat('hp', (n) => { const p = P(); if (p) p.hp = Math.max(0, Math.min(p.maxHp, Number(n))); return { hp: p?.hp }; });
  debug.provide.cheat('heal', () => { const p = P(); if (p) p.hp = p.maxHp; return { hp: p?.hp }; });
  debug.provide.cheat('teleport', (x, y) => { const c = manager.current(); if (c && typeof c.teleport === 'function') c.teleport(x, y); const p = P(); return { x: p?.x, y: p?.y }; });
  debug.provide.cheat('kill-all', () => ({ killed: 0 }));
  debug.provide.cheat('boon', (id) => ({ error: 'boons are not built yet', id }));
  // SHELL additions: open menus for captures, start a talk, raise a toast
  debug.provide.cheat('menu', (which = 'pause') => {
    if (which === 'pause') { loop.pause(true); pause.show(); }
    else if (which === 'settings') { loop.pause(true); pause.show(); settingsPanel.open = true; }
    else { pause.hide(); settingsPanel.open = false; }
    return { pause: pause.open, settings: settingsPanel.open };
  });
  debug.provide.cheat('talk', (npc = 'bo') => { const c = manager.current(); return { ok: !!(c && typeof c.talk === 'function' && c.talk(npc)) }; });
  debug.provide.cheat('toast', (text = 'A lamp is lit.') => { events.emit('ui:toast', text); return { toast: text }; });
  // INTEGRATOR R3: the stub reflects what main.js passes (PHYS controller + ART's placeholder rig via hero_view.js)
  debug.provide.stub('player', deps.createController ? 'PHYS controller; ART PLACEHOLDER rig (idle + run clips, other states are single INTEGRATOR poses)' : 'placeholder 12x28 body + placeholder controller (PHYS/ART replace; pass deps.createController)');
  debug.provide.stub('cheat:boon', 'no boons yet');
  debug.provide.stub('enemies', 'no enemies yet; info().enemies is always []');
  // INTEGRATOR R3: views shadow/depth/occluder are implemented (RENDER), so their stub is gone
  debug.provide.stub('music', 'the player streams assets/audio/music/<id>.ogg|.mp3 when present; no tracks are shipped yet, so music is silent');
  debug.provide.stub('npcs', 'hub NPCs are placeholder bodies with talk zones (ART replaces the bodies)');
  debug.provide.stub('room:hub', 'the hub scene uses SHELL\'s placeholder 60x24 Ford of Lamps until rooms/hub exists (INTEGRATOR)');
  debug.provide.perf(() => ({ chunks: renderer.stats.chunks, instances: renderer.stats.instances, scale: renderer.stats.scale }));
  return game;
}
