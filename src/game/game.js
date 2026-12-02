// Game shell: scenes (title, hub, room, death), transitions, the pause menu, save/settings, the
// audio engine and the UI kit, behind the R3 shape createGame(deps) -> { update, frozen, render,
// goto, info } (ARCHITECTURE §7.1) and the __game debug registrations (HARNESS.md).
//
// Scene flow (R4; the table is scenes/flow.js, asked for EVERY in-game scene change):
//   title --continue|new--> hub (the Ford of Lamps, on the Shore) --Descent Gate--> dive (day 1:
//   the fall, the clear light) --land--> room (day 2: Lantern Street when the registry has it)
//   --door--> room (day + 1) ... ; hp 0 --> death (taken / six lights / rising) --reborn--> hub
//   (deaths + 1, Bo moves a bead). Pause: Resume / Options / Give up this life (--quit--> title).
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
import { createDiveScene } from './scenes/dive.js';
import { createFlow, firstRoomId, newRun, realmOfDay, DAY_DIVE, DAY_FIRST_ROOM, DAY_LAST } from './scenes/flow.js';
import { createHud } from './hud/hud.js';
import { createBoonChoice } from './hud/boon_choice.js';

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
  const hud = createHud(renderer, ui);
  const flow = createFlow();
  const audio = createAudio({ mute: !!flags.mute, seed: flags.seed ?? DEV_SEED, volumes: settings.volumes });
  applySettings(settings, { input, audio });
  audio.attach(events, { stepSound: (mat) => (mat === MAT.WOOD ? 'step_wood' : mat === MAT.WATER ? 'step_water' : 'step_stone') });
  if (browser) audio.attachUnlock(window);
  const playerRegion = renderer.atlas.add('placeholder.player', bakeArt('placeholder.player', {}, 1));

  const manager = createSceneManager({
    renderer, ui, events, hudOn: () => hudOn, fallback: 'hub',
    // R4-fix: a room that fails to bake is reported and the run falls back to the hub (never a black, locked screen)
    onError: (err, to, from) => { console.error(`scene '${to}' failed to enter from '${from}':`, err); sh.run = null; events.emit('ui:toast', 'The way closed. You wake at the Ford.'); },
  });
  /** one life is counted once: set on 'player:die', cleared when the death scene starts or a new life begins */
  let deathCounted = false;
  /** @type {{ text: string, ticks: number }} */
  const toast = { text: '', ticks: 0 };
  events.on('ui:toast', (text) => { toast.text = String(text ?? ''); toast.ticks = 150; });

  /** shared context every scene reads (see play.js ShellCtx) */
  const sh = /** @type {any} */ ({
    renderer, input, loop, events, ui, audio, manager, settings, save, playerRegion, hud,
    choice: createBoonChoice(renderer, ui, { sfx: (n) => audio.sfx(n) }),
    /**
     * The one way scenes change in play: ask the flow table where `ev` leads from the current scene.
     * @param {string} ev @param {Record<string, any>} [opts] @returns {boolean} false when the edge is unknown or a transition runs
     */
    flowGo(ev, opts = {}) {
      const from = manager.currentName(), to = flow.next(from, ev);
      if (!to || !manager.has(to)) return false;
      if (!manager.go(to, opts)) return false;
      flow.took(from, ev, to);
      return true;
    },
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
    /**
     * R4-fix (perf-bugs): the death is counted and SAVED on the tick the body dies (play.js, 'player:die'), not 88
     * ticks later when the death scene starts: reloading during the kneel no longer dodges the bead.
     * @param {{ killer: string, realm: string, day: number, room: string }} d
     */
    onDie(d) {
      if (deathCounted) return;
      deathCounted = true;
      const m = save.meta;
      m.deaths++; m.lastKiller = d.killer; m.lastRealm = d.realm; m.lastDay = d.day; m.bestDay = Math.max(m.bestDay, d.day);
      // unspent Joss, boons and masks are lost (WORLD_BIBLE §3). sh.run itself is dropped at rebirth: the frozen
      // last frame under "Taken by ..." still draws the HUD, which must keep showing the day the soul died on
      save.run = null;
      saveStore.save(save);
    },
    /** the kneel and the dissolve are over: the death scene. @param {{ killer: string, realm: string, day: number, room: string }} d */
    onDeath(d) {
      const from = manager.currentName();
      if (!sh.flowGo('die', { ...d, from })) return;
      sh.onDie(d);            // a death that reached here uncounted (no 'player:die' seen) is counted now
      deathCounted = false;   // the next life can die again
    },
    /** leaving a play scene through a door: the Descent Gate (hub) or the next day (room) */
    onDoor(kind, door, room) {
      if (kind === 'hub') {
        const run = newRun(TUNING.maxHp);
        if (!sh.flowGo('descend', { to: door.to ?? null })) return;
        sh.run = run; save.meta.runs++; saveStore.save(save);
      } else {
        if (!sh.run) sh.run = newRun(TUNING.maxHp);
        // the day turns when the next room is entered (play.js reads opts.day), not while this one fades
        // a door whose target room is not registered yet leads back into this room (the day still turns)
        const want = door.to?.room, key = want ? (sh.rooms[`${room.realm}/${want}`] ? `${room.realm}/${want}` : sh.rooms[want] ? want : null) : null;
        // R4-fix: play.js enter() takes the new day only for a room this run has not entered yet (run.visits);
        // day 49 is the last one there is: the counter holds there until the ending exists (P6)
        sh.flowGo('door', { room: key ?? room.id, spawn: key ? (door.to?.door ?? 'start') : 'start', via: 'door', day: Math.min(DAY_LAST, sh.run.day + 1) });
      }
    },
    /** the dive is over: wake in the first room, day 2 */
    onLand(o = {}) {
      if (!sh.run) sh.run = newRun(TUNING.maxHp);
      const id = firstRoomId(sh.rooms, o.to);
      return sh.flowGo('land', { room: id, spawn: o.to?.room === id ? (o.to?.door ?? 'start') : 'start', via: 'dive', day: DAY_FIRST_ROOM });
    },
    /** the rebirth sequence is over: back to the Shore */
    onReborn() { if (!sh.flowGo('reborn', { rebirth: true, spawn: 'shore', via: 'death' })) return false; sh.run = null; deathCounted = false; return true; },
  });

  const settingsPanel = createSettingsPanel({ ui, audio, input, settings, renderer, saveSettings: () => settingsStore.save(settings), sfx: (n) => audio.sfx(n) });
  sh.settingsPanel = settingsPanel;

  manager.register(createTitleScene(sh));
  manager.register(createPlayScene('hub', sh));
  manager.register(createDiveScene(sh));
  manager.register(createPlayScene('room', sh));
  manager.register(createDeathScene(sh));

  // ---- overlays: toasts, settings (title), pause menu ----------------------------------------------
  manager.addOverlay({ draw() { if (toast.ticks > 0 && !pause.open) { ui.toast(toast.text, 40); } } });
  const pause = createPauseMenu({
    ui, settingsPanel, sfx: (n) => audio.sfx(n),
    onResume() { pause.hide(); audio.setPaused(false); input.releaseAll(); loop.pause(false); },
    onQuit() {
      const from = manager.currentName(), to = flow.next(from, 'quit') ?? 'title';
      pause.hide(); audio.setPaused(false); sh.run = null; deathCounted = false; flow.took(from, 'quit', to);
      // hold: the key that chose this item is still down; the title waits for its release (title.js)
      manager.cut(to, { hold: true }).then(() => { input.clearLatches(); loop.pause(false); });
    },
    // R4-fix (perf-bugs): 'Give up this life' is offered only where there is a life to give up
    canQuit: () => manager.currentName() === 'hub' || manager.currentName() === 'room',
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
    /** R4-fix: may Esc / P pause here? Not on the title (its footer offers no pause; Esc is "back" there). */
    canPause: () => manager.currentName() !== 'title',
    /** @param {string} scene @param {Record<string, any>} [opts] */
    async goto(scene, opts = {}) {
      requested = scene;
      if (opts.seed !== undefined && opts.seed !== null && opts.seed !== '') streams = createStreams(Number(opts.seed) >>> 0);
      input.releaseAll();
      pause.hide();
      if (FALLBACK_SCENES.has(scene) || !manager.has(scene)) {
        debug.provide.stub(`scene:${scene}`, `scene '${scene}' is not built yet (SHELL); the room scene with room 'test' is shown instead`);
        if (!sh.run) { sh.run = newRun(TUNING.maxHp); sh.run.day = DAY_FIRST_ROOM; }
        await manager.cut('room', { room: 'test', x: num(opts.x), y: num(opts.y) });
        return;
      }
      if (scene === 'room') { if (!sh.run) sh.run = newRun(TUNING.maxHp); sh.run.day = num(opts.day) ?? Math.max(DAY_FIRST_ROOM, sh.run.day); sh.run.realm = opts.realm ?? realmOfDay(sh.run.day); }
      if (scene === 'hub' || scene === 'title') sh.run = null;
      deathCounted = false;
      if (scene === 'dive') { sh.run = newRun(TUNING.maxHp); sh.run.day = DAY_DIVE; }
      if (scene === 'death') { await manager.cut('death', { killer: opts.killer ?? 'the spikes', realm: opts.realm ?? 'hub', day: num(opts.day) ?? 1, room: opts.room ?? 'test' }); return; }
      await manager.cut(scene, { ...opts, x: num(opts.x), y: num(opts.y) });
    },
    info() {
      const cur = manager.current();
      const s = cur ? cur.info() : {};
      return {
        scene: manager.currentName(), requestedScene: requested, realm: s.realm ?? null, room: s.room ?? null, seed: streams.root,
        cam: s.cam ?? null, player: s.player ?? null, enemies: s.enemies ?? [],
        run: sh.run ? { day: sh.run.day, realm: sh.run.realm, hp: sh.run.hp, joss: sh.run.joss, embers: sh.run.embers, masks: sh.run.masks.slice(), swapCd: sh.run.swapCd } : null,
        shell: {
          ...manager.info(),
          ...(s.play ? { play: s.play } : {}), ...(s.title ? { title: s.title } : {}), ...(s.death ? { death: s.death } : {}), ...(s.dive ? { dive: s.dive } : {}),
          flow: flow.info(),
          menu: { pause: pause.open, settings: settingsPanel.open, sel: pause.open ? pause.sel : settingsPanel.sel, items: pause.open ? pause.items() : null },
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
  // INTEGRATOR R4: the play scene's enemy system backs kill-all (scenes without one kill nothing)
  debug.provide.cheat('kill-all', () => { const c = /** @type {any} */ (manager.current()); const e = c && typeof c.enemies === 'function' ? c.enemies() : null; return e ? e.killAll() : { killed: 0 }; });
  // INTEGRATOR R4: 'kill' takes the hero's life through the combat kit (kneel, dissolve, then the death scene)
  debug.provide.cheat('kill', () => { const c = /** @type {any} */ (manager.current()); const p = P(); if (c && p && typeof c.kit === 'function') c.kit().killPlayer(p); return { dead: !!p?.dead }; });
  // R4-fix (perf-bugs): 'spawn <type> [n] [x] [y]' puts n enemies of a type into the room (stress and light-cap tests).
  // They stand around (x, y) (default: 60 px ahead of the hero, at its feet), 22 px apart; walkers snap to the ground.
  debug.provide.cheat('spawn', (type = 'needle_neck', n = 1, x, y) => {
    const c = /** @type {any} */ (manager.current()), p = P();
    const es = c && typeof c.enemies === 'function' ? c.enemies() : null;
    if (!es || !p) return { error: 'no enemy system in this scene', spawned: 0 };
    const count = Math.max(1, Math.min(32, Number(n) | 0)), bx = x === undefined ? p.x + 6 + p.facing * 60 : Number(x), by = y === undefined ? p.y + 28 : Number(y);
    let spawned = 0;
    try { for (let i = 0; i < count; i++) { es.spawn(String(type), bx + (i - (count - 1) / 2) * 22, by, { wave: 99 }); spawned++; } }
    catch (err) { return { error: String((/** @type {any} */ (err))?.message ?? err), spawned }; }
    return { spawned, alive: es.alive() };
  });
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
  // R4 SHELL: gates walk through named places instead of hard-coded pixels (rooms change under them)
  //   warp <trigger|door|spawn|'exit'>   put the hero at a named place of the current room
  //   flow <from> <event> [to]           debug reroute of one flow edge ('' restores); returns the flow log
  //   hud {joss, embers, emberT, swapCd, masks, activeMask, affliction}   set run fields the HUD shows
  //   boon-offer [light]                 open the boon-choice cards (no boon logic)
  //   hurt [n]                           damage through the real path (Fading health)
  debug.provide.cheat('warp', (name = 'exit') => {
    const c = /** @type {any} */ (manager.current());
    const at = c && typeof c.place === 'function' ? c.place(String(name)) : null;
    if (!at) return { error: `no place '${name}' in this room` };
    c.teleport(at.x, at.y);
    const p = P();
    return { ...at, x: p?.x, y: p?.y };
  });
  debug.provide.cheat('flow', (from, ev, to) => { if (from && ev) flow.reroute(String(from), String(ev), to ? String(to) : ''); return flow.info(); });
  debug.provide.cheat('hud', (o = {}) => {
    if (!sh.run) sh.run = newRun(TUNING.maxHp);
    for (const k of ['joss', 'embers', 'emberT', 'swapCd', 'activeMask', 'affliction', 'day']) if (typeof o[k] === 'number') sh.run[k] = o[k];
    if (Array.isArray(o.masks)) sh.run.masks = [o.masks[0] ?? null, o.masks[1] ?? null];
    return { ...sh.run, visits: undefined };
  });
  debug.provide.cheat('boon-offer', (light = 'fire') => {
    const offers = BOON_SAMPLES[light] ?? BOON_SAMPLES.fire;
    sh.choice.show({ light: BOON_SAMPLES[light] ? light : 'fire', cards: offers });
    return sh.choice.info();
  });
  debug.provide.cheat('hurt', (n = 10) => { const c = /** @type {any} */ (manager.current()); return { hp: c && typeof c.hurt === 'function' ? c.hurt(n) : null }; });
  // INTEGRATOR R3: the stub reflects what main.js passes (PHYS controller + ART's placeholder rig via hero_view.js)
  // INTEGRATOR R4: the 'player' and 'enemies' stubs are gone: hero.v2 rig + 26 clips on the PHYS controller and the combat kit;
  // info().enemies is the play scene's enemy system (realm I: needle_neck, lantern_moth, bone_broker)
  debug.provide.stub('cheat:boon', 'no boons yet');
  // INTEGRATOR R3: views shadow/depth/occluder are implemented (RENDER), so their stub is gone
  debug.provide.stub('music', 'the player streams assets/audio/music/<id>.ogg|.mp3 when present; no tracks are shipped yet, so music is silent');
  if ((deps.rooms ?? ROOMS).hub?.placeholder) debug.provide.stub('npcs', 'hub NPCs are placeholder bodies with talk zones (ART replaces the bodies)');
  if ((deps.rooms ?? ROOMS).hub?.placeholder) debug.provide.stub('room:hub', 'the hub scene uses SHELL\'s placeholder 60x24 Ford of Lamps until rooms/hub is registered');
  if (firstRoomId(deps.rooms ?? ROOMS, null) === 'test') debug.provide.stub('room:lantern_street', 'day 2 opens the test room until the registry has preta/lantern_street (or lantern_street)');
  debug.provide.stub('hud:run', 'Joss and Embers are live (kills drop Joss, the Vault spends an Ember); masks, the swap and the affliction meter show run state nothing changes yet (cheat hud sets them); boon cards carry no boon logic');
  debug.provide.perf(() => ({ chunks: renderer.stats.chunks, instances: renderer.stats.instances, scale: renderer.stats.scale }));
  return game;
}

/**
 * Sample offers for the boon-choice component (names, slots and Common numbers from WORLD_BIBLE §9.3).
 * Display data only: the boon builder replaces this with real offers.
 */
const BOON_SAMPLES = Object.freeze({
  fire: [
    { name: 'Kindling Strike', slot: 'Attack', rarity: 'common', text: 'Your attacks apply 1 Burn: 2 damage every half second for 3 s, up to 5 stacks.' },
    { name: 'Pyre Step', slot: 'Dash', rarity: 'rare', text: 'Your dash leaves a trail of fire for 2 s that burns whatever crosses it.' },
    { name: 'Lamp Oil', slot: 'Passive', rarity: 'radiant', text: 'An enemy that dies Burning bursts: 40 damage to everything within 48 px.' },
  ],
  water: [
    { name: 'Frostbite Edge', slot: 'Attack', rarity: 'common', text: 'Your attacks apply 1 Chill. At 5 stacks the target is Frozen for 2 s.' },
    { name: 'Hail Swap', slot: 'Swap', rarity: 'rare', text: 'The swap strike Freezes what it hits for 1.5 s.' },
    { name: 'Rime Skin', slot: 'Passive', rarity: 'common', text: 'When you are hit: 2 Chill on the attacker, and you take 20% less for 2 s.' },
  ],
  wind: [
    { name: 'Temple Chime', slot: 'Attack', rarity: 'common', text: 'Hits add 2 Resonance. At 6, a chime strikes up to 3 enemies within 64 px for 15.' },
    { name: 'Flag Step', slot: 'Dash', rarity: 'common', text: 'The first attack after a dash deals +50% and adds 2 Resonance.' },
    { name: 'Echo Toll', slot: 'Skill', rarity: 'rare', text: 'Mask skills add 6 Resonance to everything they touch.' },
  ],
  sky: [
    { name: 'Empty Hand', slot: 'Attack', rarity: 'common', text: 'Every 4th hit Marks its target. Critical hits deal x2.5.' },
    { name: 'Open Sky', slot: 'Dash', rarity: 'rare', text: 'Your dash deals 12 damage and Marks what it passes through.' },
    { name: 'Vast Mind', slot: 'Passive', rarity: 'common', text: 'An Ember re-kindles every 3 s instead of every 4.' },
  ],
  earth: [
    { name: 'Stone Fist', slot: 'Attack', rarity: 'common', text: 'Finishers and heavy hits deal +60% and add 2 Weight.' },
    { name: 'Landslide Swap', slot: 'Swap', rarity: 'rare', text: 'The swap strike pulls enemies 64 px toward you and adds 2 Weight.' },
    { name: 'Mountain Seat', slot: 'Passive', rarity: 'common', text: 'You take 20% less damage while you stand still.' },
  ],
});
