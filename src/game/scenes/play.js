// The play scene: one room with the player in it. Two instances run in the game: 'hub' (the Ford
// of Lamps: talk zones, the Descent Gate, rebirth on the Shore) and 'room' (a run day: hazards,
// death, doors to the next day). This is the R3 spine's room scene moved out of game.js, behind
// the scene interface of ARCHITECTURE §7.1:
//   { name, enter(opts), exit(), update(dt, tick), frozen(dt, tick), draw(alpha), info() }
// draw() fills the renderer's lists (world + HUD) but never calls endFrame(): the scene manager
// adds the fade veil and the menus on top, then ends the frame.
//
// The placeholder player (12x28 painted body) and placeholder controller live here until the
// INTEGRATOR wires PHYS's src/game/player/controller.js (pass deps.createController to createGame).
//
// Owner: SHELL. Browser-side game module (no DOM use, but not on the DOM-free list).

import { approach } from '../../engine/core/math.js';
import { registerArt, bakeArt, hasArt } from '../../engine/art/registry.js';
import { PixelBuf, bulge } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt, paletteFor, HERO_OUTLINE } from '../../engine/art/palette.js';
import { Mover } from '../../engine/phys/mover.js';
import { parseRoom } from '../../engine/world/room.js';
import { bakeRoom } from '../../engine/world/bake.js';
import { createCamera, cameraZones } from '../../engine/world/camera.js';
import { findExit, doorEntry } from '../../engine/world/transition.js';
import { LAYER } from '../../engine/render/layers.js';
import { createTypewriter } from '../../engine/ui/typewriter.js';
import { SPEAKERS, pickLine, fillLine } from './lines.js';
import { MUSIC_FOR } from '../../engine/audio/tracks.js';
import testRoom from '../rooms/test/test_room.js';
import hubRoom from './hub_room.js';
// INTEGRATOR R3 wiring: room dressing (far layers, tufts, fg, glyphs), runtime FX (particles + verlet)
// and the rigged hero. Every INTEGRATOR edit in this file is marked "INTEGRATOR".
import { dressRoom } from '../rooms/dressing.js';
import { createRoomFx } from '../rooms/fx.js';
import { createHeroView } from '../hero_view.js';

/** Room registry (INTEGRATOR moves this into src/game/rooms/index.js). Key: id or "realm/id". */
export const ROOMS = { test: testRoom, hub: hubRoom };

/**
 * Player tuning, copied from docs/design/DESIGN_LOCK.json player.tuning (the JSON wins on numbers).
 * PHYS replaces this with src/game/player/tuning.js generated from / checked against the JSON.
 */
export const TUNING = Object.freeze({
  runSpeed: 140, groundAccel: 1400, groundDecel: 2100, airControl: 0.65,
  jumpV0: 390, gravityRise: 1070, gravityFall: 1700, jumpCut: 0.4,
  maxFall: 420, fastFall: 560, coyote: 6, buffer: 6, cornerNudge: 6, dropThrough: 12,
  hurtIframes: 54, maxHp: 100,
});

// ---- placeholder art --------------------------------------------------------------------------
if (!hasArt('placeholder.player')) registerArt({
  id: 'placeholder.player',
  kind: 'actor',
  size: { w: 14, h: 30 },
  anchor: { x: 7, y: 29 },
  notes: 'PLACEHOLDER body for the engine spine (ink cloak, bone mask, soul-cyan eye). Not final art.',
  bake() {
    const b = new PixelBuf(14, 30, MAT.ACTOR_CLOTH);
    b.capsule(7, 11, 7, 25, 3.5, 5.5, (x, y, u, v) => ({ c: rampAt('hero.hero_ink', v > 0.35 ? 1 : v < -0.5 ? 3 : 2), h: 4 + 4 * Math.sqrt(Math.max(0, 1 - v * v)), m: MAT.ACTOR_CLOTH }));
    b.rect(4, 25, 2, 4, { c: rampAt('hero.hero_ink', 1), h: 3, m: MAT.ACTOR });
    b.rect(8, 25, 2, 4, { c: rampAt('hero.hero_ink', 1), h: 3, m: MAT.ACTOR });
    b.ellipse(7, 6.5, 4, 4.5, (x, y, u) => ({ c: rampAt('hero.hero_bone', u < 0.35 ? 2 : u > 0.8 ? 0 : 1), h: 6 + bulge(u, 3), m: MAT.ACTOR_SKIN }));
    b.deriveNormals({ strength: 0.9 });
    b.set(9, 6, rampAt('hero.soul_cyan', 3), MAT.ACTOR_EMISSIVE, 9, 230, 0, 0);
    b.set(9, 7, rampAt('hero.soul_cyan', 2), MAT.ACTOR_EMISSIVE, 9, 200, 0, 0);
    b.set(8, 15, rampAt('hero.soul_cyan', 2), MAT.ACTOR_EMISSIVE, 8, 180, 0, 0);
    b.outline(HERO_OUTLINE);
    return b;
  },
});
// placeholder hub NPC bodies (ART replaces): Bo (small, too-big bone mask, a long bead string)
// and Wen (hunched, maroon robe, a crown of lamps). Hub ramps only; they stand in the hub.
if (!hasArt('shell.npc.bo')) registerArt({
  id: 'shell.npc.bo', kind: 'actor', size: { w: 14, h: 20 }, anchor: { x: 7, y: 19 }, notes: 'PLACEHOLDER Bo (SHELL); ART replaces',
  bake() {
    const b = new PixelBuf(14, 20, MAT.ACTOR_CLOTH);
    b.capsule(7, 9, 7, 16, 3, 4.5, (x, y, u, v) => ({ c: rampAt('hub.faded_maroon', v > 0.3 ? 1 : 2), h: 3 + 3 * Math.sqrt(Math.max(0, 1 - v * v)), m: MAT.ACTOR_CLOTH }));
    b.rect(5, 16, 2, 3, { c: rampAt('hero.hero_ink', 1), h: 2, m: MAT.ACTOR }); b.rect(8, 16, 2, 3, { c: rampAt('hero.hero_ink', 1), h: 2, m: MAT.ACTOR });
    b.ellipse(7, 5, 5, 4.5, (x, y, u) => ({ c: rampAt('hero.hero_bone', u < 0.4 ? 2 : u > 0.85 ? 0 : 1), h: 5 + bulge(u, 2), m: MAT.ACTOR_SKIN }));
    b.deriveNormals({ strength: 0.8 });
    b.set(5, 5, rampAt('hero.hero_ink', 0), MAT.ACTOR, 4, 0, 0, 0); b.set(9, 5, rampAt('hero.hero_ink', 0), MAT.ACTOR, 4, 0, 0, 0);
    for (let i = 0; i < 9; i++) b.set(10 + (i & 1), 9 + i, rampAt('hub.mist_silver', 3 + (i % 2)), MAT.ACTOR, 3, 0, 0, 0);
    b.outline(rampAt('hero.hero_ink', 0));
    return b;
  },
});
if (!hasArt('shell.npc.wen')) registerArt({
  id: 'shell.npc.wen', kind: 'actor', size: { w: 20, h: 32 }, anchor: { x: 10, y: 31 }, notes: 'PLACEHOLDER Wen (SHELL); ART replaces',
  bake() {
    const b = new PixelBuf(20, 32, MAT.ACTOR_CLOTH);
    b.capsule(9, 12, 10, 30, 4.5, 7.5, (x, y, u, v) => ({ c: rampAt('hub.faded_maroon', v > 0.35 ? 1 : v < -0.5 ? 3 : 2), h: 4 + 4 * Math.sqrt(Math.max(0, 1 - v * v)), m: MAT.ACTOR_CLOTH }));
    b.ellipse(8, 9, 3.5, 3.5, (x, y, u) => ({ c: rampAt('hero.hero_bone', u < 0.4 ? 1 : 0), h: 5 + bulge(u, 2), m: MAT.ACTOR_SKIN }));
    b.deriveNormals({ strength: 0.8 });
    for (let i = 0; i < 7; i++) { const x = 3 + i * 2, y = 4 - (i === 3 ? 1 : i === 2 || i === 4 ? 0 : 0); b.set(x, y + 1, rampAt('hub.butter_lamp', 1), MAT.LAMP, 6, 60, 0, 0); b.set(x, y, rampAt('hub.butter_lamp', 4), MAT.FLAME, 7, 230, 0, 0); }
    b.outline(rampAt('hero.hero_ink', 0));
    return b;
  },
});

/**
 * PLACEHOLDER controller (PHYS replaces it; same signature).
 * @param {typeof TUNING} T
 */
export function placeholderController(T) {
  return {
    /** @param {any} p @param {any} input @param {any} map @param {number} dt @param {any} events */
    update(p, input, map, dt, events) {
      const ax = input.axisX();
      const grounded = p.grounded;
      if (ax !== 0) p.facing = ax;
      const mult = grounded ? 1 : T.airControl;
      if (ax !== 0) {
        const reversing = p.vx !== 0 && Math.sign(p.vx) !== ax;
        p.vx = approach(p.vx, ax * T.runSpeed, (reversing ? T.groundDecel : T.groundAccel) * mult * dt);
      } else p.vx = approach(p.vx, 0, T.groundDecel * mult * dt);
      p.coyote = grounded ? T.coyote : Math.max(0, p.coyote - 1);
      if (input.buffered('jump', T.buffer) && p.coyote > 0) {
        input.consume('jump');
        if (input.down('down') && p.onOneWay) { p.dropThrough = T.dropThrough; events.emit('player:drop'); }
        else { p.vy = -T.jumpV0; p.jumping = true; p.coyote = 0; events.emit('player:jump', p.x, p.y); }
      }
      if (p.jumping && p.vy < 0 && !input.down('jump')) { p.vy *= T.jumpCut; p.jumping = false; }
      if (p.vy >= 0) p.jumping = false;
      p.vy += (p.vy < 0 ? T.gravityRise : T.gravityFall) * dt;
      const cap = input.down('down') ? T.fastFall : T.maxFall;
      if (p.vy > cap) p.vy = cap;
      if (p.moveX(map, p.vx * dt)) p.vx = 0;
      const wasGrounded = grounded;
      if (p.moveY(map, p.vy * dt, T.cornerNudge, p.facing)) { if (p.hitY > 0 && !wasGrounded) events.emit('player:land', p.x, p.y, p.vy); p.vy = 0; }
      if (p.dropThrough > 0) p.dropThrough--;
      p.contacts(map);
      if (p.grounded && p.vy > 0) { p.vy = 0; p.ry = 0; }
      p.landed = !wasGrounded && p.grounded;
      p.state = p.grounded ? (Math.abs(p.vx) > 1 ? 'run' : 'idle') : (p.vy < 0 ? 'jump' : 'fall');
    },
  };
}

/** Input that reads as "nothing held" (dialogue open, transitions, death). Same read API as core input. */
const NEVER = 1 << 30;
/** pit fall damage (room scenes); placeholder equal to a hazard touch until DESIGN_LOCK names one (R3 FIXER) */
const PIT_DAMAGE = 10;
export const NULL_INPUT = Object.freeze({
  down: () => false, pressed: () => false, released: () => false, age: () => NEVER, buffered: () => false,
  consume() {}, axisX: () => 0, axisY: () => 0, mask: () => 0, anyKey: () => false,
});

/** Display names per realm (WORLD_BIBLE §6) and for the placeholder rooms. */
const REALM_TITLE = { hub: 'The Ford of Lamps', preta: 'The Hungry Lanterns', naraka: 'The Burning and the Freezing', deva: 'The Gilded Wilt', wheel: 'The Hub of the Wheel' };
const DAY_STR = Array.from({ length: 50 }, (_, i) => `Day ${i}`);
const DAY_CARD = Array.from({ length: 50 }, (_, i) => `DAY ${i}`);
const deathsCache = new Map();
/** cached "Deaths N" (no per-frame string building) @param {number} n */
const DEATHS_STR = (n) => { let s = deathsCache.get(n); if (!s) { s = `Deaths ${n}`; deathsCache.set(n, s); } return s; };
const HAZARD_KILLER = { [MAT.SPIKES]: 'the spikes', [MAT.FLAME]: 'the fire', [MAT.SLAG]: 'the slag', [MAT.ICE]: 'the ice' };

/**
 * @typedef {Object} ShellCtx
 * @property {any} renderer @property {any} input @property {any} loop @property {any} events
 * @property {ReturnType<typeof import('../../engine/ui/ui.js').createUI>} ui
 * @property {any} audio @property {any} manager
 * @property {() => ReturnType<typeof import('../../engine/core/rng.js').createStreams>} streams
 * @property {() => boolean} god @property {Record<string, any>} rooms @property {(T: any) => any} makeController
 * @property {{ day: number, realm: string, visits: Record<string, number> } | null} run
 * @property {import('../save.js').SaveV1} save @property {() => void} persist
 * @property {import('../settings.js').Settings} settings
 * @property {(info: { killer: string, realm: string, day: number, room: string }) => void} onDeath
 * @property {any} playerRegion
 */

/**
 * @param {'hub'|'room'} kind @param {ShellCtx} sh
 */
export function createPlayScene(kind, sh) {
  const { renderer, input, loop, events, ui } = sh;
  const controller = sh.makeController(TUNING);
  const camera = createCamera();
  const fx = createRoomFx({ events });                                                    // INTEGRATOR
  const hero = createHeroView({ renderer, events, key: `hero.rig.${kind}` });             // INTEGRATOR
  /** @type {any} */ let room = null;
  /** @type {any} */ let baked = null;
  /** @type {any} */ let player = null;
  const heart = { x: 0, y: 0, z: 18, radius: 72, color: 0x2fd3e0, intensity: 0.6, flicker: 0 };
  const followTg = { cx: 0, feetY: 0, vx: 0, vy: 0, facing: 1, grounded: false, landed: false, lookY: 0, idle: false };
  let t = 0, lagHp = TUNING.maxHp, lagHold = 0, dead = false, lastHurtBy = 'the dark', stepAcc = 0;
  let cardTicks = 0, cardTitle = '', cardSub = '';
  /** @type {{ id: string, rect: number[], npc: string | null }[]} */ let zones = [];
  /** @type {{ id: string, rect: number[], npc: string | null } | null} */ let zone = null;
  /** @type {null | { speaker: string, portrait: any, text: string, tw: ReturnType<typeof createTypewriter>, lineId: string }} */
  let dlg = null;
  /** @type {{ region: any, x: number, y: number, npc: string }[]} */ let npcs = [];
  const npcRegions = { bo: renderer.atlas.add('shell.npc.bo', bakeArt('shell.npc.bo', {}, 1)), wen: renderer.atlas.add('shell.npc.wen', bakeArt('shell.npc.wen', {}, 1)) };

  function spawnPlayer(px, py) {
    const p = /** @type {any} */ (new Mover({ x: Math.round(px - 6), y: Math.round(py - 28), w: 12, h: 28 }));
    Object.assign(p, { facing: 1, coyote: 0, jumping: false, landed: false, state: 'idle', hp: TUNING.maxHp, maxHp: TUNING.maxHp, iframes: 0, prevX: 0, prevY: 0 });
    p.depenetrate(room.map, 32);
    p.contacts(room.map);
    p.prevX = p.x; p.prevY = p.y;
    return p;
  }

  /** @param {string} id @param {string | null} realm */
  function resolveRoom(id, realm) {
    const def = (realm && sh.rooms[`${realm}/${id}`]) || sh.rooms[id];
    if (!def) throw new Error(`unknown room '${realm ? realm + '/' : ''}${id}' (have ${Object.keys(sh.rooms).join(', ')})`);
    return def;
  }

  /** Talk/gate zones from trigger markers (x, y in px; w, h in tiles). */
  function buildZones() {
    zones = []; npcs = [];
    for (const m of room.markers) {
      if (m.type !== 'trigger') continue;
      const rect = [m.x, m.y, (m.w ?? 1) * 16, (m.h ?? 1) * 16];
      const npc = typeof m.id === 'string' && m.id.startsWith('npc:') ? m.id.slice(4) : null;
      zones.push({ id: m.id, rect, npc });
      if (npc && npcRegions[npc]) {
        const reg = npcRegions[npc];
        // stand on the ground below the zone's centre
        const cx = rect[0] + rect[2] / 2, gy = room.map.groundBelow(cx, rect[1], 160, true);
        const feet = gy >= 0 ? gy : rect[1] + rect[3];
        npcs.push({ region: reg, x: Math.round(cx - reg.w / 2), y: Math.round(feet - reg.h), npc });
      }
    }
  }

  /** @param {string} npc */
  function openTalk(npc, rebirth = false) {
    const m = sh.save.meta;
    const st = { deaths: m.deaths, last_killer: m.lastKiller, last_realm: m.lastRealm, last_day: m.lastDay, relationship: m.relationships[npc] ?? 0, links_cut: 0, flags: m.flags, rebirth };
    const line = pickLine(npc, st, m.seenLines);
    if (!line) return false;
    const sp = SPEAKERS[npc] ?? { name: npc, portrait: null };
    const text = ui.wrap(fillLine(line.text, st), 'body', 600 - 56 - 20);
    dlg = { speaker: sp.name, portrait: npcRegions[npc] ?? sp.portrait, text, tw: createTypewriter(text, { cps: 42 }), lineId: line.id };
    if (line.once && !m.seenLines.includes(line.id)) { m.seenLines.push(line.id); sh.persist(); }
    return true;
  }

  const scene = {
    name: kind,
    /** @param {Record<string, any>} [opts] */
    enter(opts = {}) {
      const want = opts.room ?? (kind === 'hub' ? 'hub' : 'test');
      const def = resolveRoom(want, opts.realm ?? null);
      const parsed = parseRoom(def);
      if (parsed.errors.length) throw new Error(`room '${want}' is invalid:\n  ${parsed.errors.join('\n  ')}`);
      room = parsed;
      const visits = sh.run ? (sh.run.visits[room.id] = (sh.run.visits[room.id] ?? -1) + 1) : 0;
      const roomSeed = sh.streams().seedFor(`room:${room.id}`, visits);
      baked = bakeRoom(room, roomSeed);
      dressRoom(room, baked, roomSeed);                                   // INTEGRATOR: far / front / fg layers + glyphs
      renderer.setPalette(paletteFor(room.env.palette));
      renderer.setEnv(room.env);
      renderer.setSun(room.env.sun);                                      // INTEGRATOR: per-room sun (undefined = the recipe key)
      renderer.setRoom(baked.layers);
      const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
      // INTEGRATOR: arriving through a door puts the body just inside that door (doorEntry), facing in
      const door = opts.spawn && !room.spawns[opts.spawn] ? doorEntry(room, opts.spawn, 12, 28) : null;
      const s = door ? { x: door.x + 6, y: door.y + 28 } : ((opts.spawn && room.spawns[opts.spawn]) || room.spawns.start);
      player = spawnPlayer(num(opts.x) ?? s.x, num(opts.y) ?? s.y);
      if (door) player.facing = door.facing;
      camera.setBounds(0, 0, room.pxW, room.pxH);
      camera.setZones(cameraZones(room));                                 // INTEGRATOR
      camera.snapTo(player.x + 6, player.y + 28 - 40);
      fx.enter(room, roomSeed);                                           // INTEGRATOR
      hero.reset(player, room.map);                                       // INTEGRATOR
      buildZones();
      t = 0; dead = false; lagHp = player.hp; lagHold = 0; dlg = null; zone = null; stepAcc = 0;
      if (opts.hp !== undefined && opts.hp !== null) player.hp = Math.max(1, Math.min(player.maxHp, Number(opts.hp)));
      // the title card only on in-game arrivals (harness gotos stay clean for other builders' captures)
      cardTicks = opts.via ? 150 : 0;
      cardTitle = kind === 'hub' ? 'THE FORD OF LAMPS' : DAY_CARD[Math.max(0, Math.min(49, sh.run?.day ?? 1))];
      cardSub = kind === 'hub' ? (opts.rebirth ? 'You surface in the pool.' : 'Between death and birth.') : (REALM_TITLE[room.realm] ?? room.id);
      loop.resetAccumulator();
      events.emit('room:enter', room.id);
      sh.audio.ambience(room.env.palette);
      sh.audio.music(kind === 'hub' ? 'hub' : MUSIC_FOR[room.realm] ?? null);
      if (kind === 'hub' && opts.rebirth) openTalk('bo', true);
    },
    exit() { fx.exit(); },                                               // INTEGRATOR
    /** @param {number} dt @param {number} tick */
    update(dt, tick) {
      if (!player) return;
      t++;
      if (cardTicks > 0) cardTicks--;
      const locked = sh.manager.busy() || dlg !== null || dead;
      const inp = locked ? NULL_INPUT : input;
      player.prevX = player.x; player.prevY = player.y;
      controller.update(player, inp, room.map, dt, events);
      if (player.iframes > 0) player.iframes--;
      // hazards (room scenes): 10 damage, i-frames, the killer is the hazard's material
      // INTEGRATOR: hazardTouch (only the spike half of the tile) + the controller's knockback / i-frames
      if (!dead && !sh.god() && player.iframes === 0 && room.map.hazardTouch(player.x, player.y, player.w, player.h)) {
        const hit = typeof controller.hurt === 'function' ? controller.hurt(player, player.x + 6 + player.facing * 8) : true;
        if (hit) {
          player.hp = Math.max(0, player.hp - 10); if (player.iframes === 0) player.iframes = TUNING.hurtIframes;
          lastHurtBy = hazardName(player);
          events.emit('player:hurt', 10, player.x + 6, player.y + 28);
        }
      }
      // the heart-light's lagging "fading" segment
      if (lagHp > player.hp) { if (lagHold < 30) lagHold++; else lagHp = Math.max(player.hp, lagHp - 0.6); } else { lagHp = player.hp; lagHold = 0; }
      // INTEGRATOR: the rig (footsteps come from the run clip's events now) and the room FX
      hero.update(player, tick);
      fx.update(dt, tick, player);
      // fell out of the world: back to the start (spine behaviour)
      // R3 FIXER: HP carries over (a pit is no free heal) and the fall costs PIT_DAMAGE unless god mode;
      // the death check below then runs as for any other hurt
      if (player.y > room.pxH + 64) {
        const s = room.spawns.start, hp = player.hp, maxHp = player.maxHp;
        player = spawnPlayer(s.x, s.y); player.maxHp = maxHp;
        const hurt = kind === 'room' && !sh.god();
        player.hp = hurt ? Math.max(0, hp - PIT_DAMAGE) : hp;
        if (hurt) { lastHurtBy = 'the fall'; events.emit('player:hurt', PIT_DAMAGE, player.x + 6, player.y + 28); }
        camera.snapTo(player.x + 6, player.y); hero.reset(player, room.map);
      }
      // death (room scenes). Not while a transition runs: manager.go() would refuse it and the
      // scene would stay latched dead; the check repeats every tick, so it fires once the fade ends.
      if (!dead && player.hp <= 0 && !sh.manager.busy()) {
        dead = true; player.state = 'dead';
        events.emit('player:die', 0);
        sh.onDeath({ killer: lastHurtBy, realm: room.realm, day: sh.run?.day ?? 1, room: room.id });
      }
      // leaving through a side door: the next day (room) or the descent (hub)
      // INTEGRATOR: PHYS's findExit (fully past the edge, within the door's rows)
      if (!dead && !sh.manager.busy()) {
        const door = findExit(room, player);
        if (door) { events.emit('door:open', door.id); sh.onDoor(kind, door, room); }
      }
      // talk zones and dialogue (hub)
      zone = null;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i], r = z.rect;
        if (player.x < r[0] + r[2] && player.x + player.w > r[0] && player.y < r[1] + r[3] && player.y + player.h > r[1]) { zone = z; break; }
      }
      if (dlg) {
        const blips = dlg.tw.update(1);
        if (blips) events.emit('sfx', 'ui_blip');
        if (input.pressed('jump') || input.pressed('interact') || input.pressed('attack')) {
          input.consume('jump');
          if (!dlg.tw.done) dlg.tw.skip(); else { dlg = null; events.emit('sfx', 'ui_back'); }
        }
      } else if (!locked && !sh.manager.busy() && zone && (input.pressed('interact') || input.pressed('up'))) {
        // busy() re-read: findExit above may have started a transition THIS tick (gate fired twice, R3 FIXER)
        if (zone.npc) { if (openTalk(zone.npc)) events.emit('sfx', 'ui_select'); }
        else if (zone.id === 'gate') {
          // the Descent Gate: interact is the same as walking out through the gate's door
          const door = room.doors.find((d) => d.side === 'right') ?? room.doors[0];
          if (door) { events.emit('door:open', door.id); sh.onDoor(kind, door, room); }
        }
      }
      followTg.cx = player.x + 6; followTg.feetY = player.y + 28; followTg.vx = player.vx; followTg.vy = player.vy;
      followTg.facing = player.facing; followTg.grounded = player.grounded; followTg.landed = player.landed;
      followTg.lookY = locked ? 0 : input.axisY(); followTg.idle = player.state === 'idle' || player.state === 'stillness'; // INTEGRATOR
      camera.follow(followTg);
      void tick;
    },
    /** hitstop tick: nothing in the sim moves. Hold interpolation at the current tick, or render(alpha)
     *  keeps blending prev -> cur and the hero and camera shimmer on >60 Hz displays (R3 FIXER). */
    frozen() {
      if (!player) return;
      player.prevX = player.x; player.prevY = player.y;
      camera.px = camera.x; camera.py = camera.y;
    },
    /** @param {number} alpha */
    draw(alpha) {
      if (!player) return;
      const cam = camera.view(alpha);
      renderer.beginFrame(cam, loop.tick);
      renderer.drawChunks();
      for (const l of baked.lights) renderer.addLight(l);
      for (let i = 0; i < npcs.length; i++) { const n = npcs[i]; renderer.sprite(n.region, n.x, n.y, LAYER.ACTORS, 120, n.x > player.x); }
      const px = Math.round(player.prevX + (player.x - player.prevX) * alpha), py = Math.round(player.prevY + (player.y - player.prevY) * alpha);
      const blink = !dead && player.iframes > 0 && ((player.iframes >> 2) & 1) === 1;
      if (!blink) hero.draw(px + 6, py + 28);                             // INTEGRATOR: the rig replaces placeholder.player
      fx.draw(renderer);                                                   // INTEGRATOR: particles, cloth, chains, chain lamps
      // pillar 2: the heart-light's radius IS the hero's health (72 px at full)
      const f = player.maxHp > 0 ? Math.max(0, player.hp / player.maxHp) : 0;
      heart.x = px + 6; heart.y = py + 12; heart.radius = 20 + 52 * f; heart.intensity = 0.3 + 0.3 * f;
      renderer.addLight(heart);
      sh.audio.setListener(cam.x + 320, cam.y + 180);
      drawHud(cam);
    },
    info() {
      const p = player;
      return {
        realm: room?.realm ?? null, room: room?.id ?? null,
        cam: { x: Math.round(camera.x * 100) / 100, y: Math.round(camera.y * 100) / 100 },
        player: p && { x: p.x, y: p.y, vx: Math.round(p.vx * 100) / 100, vy: Math.round(p.vy * 100) / 100, state: p.state, hp: p.hp, maxHp: p.maxHp, facing: p.facing, grounded: p.grounded, ...heroInfo() },
        enemies: [],
        play: { fx: fx.info(), zone: zone?.id ?? null, dialogue: dlg ? { speaker: dlg.speaker, line: dlg.lineId, shown: dlg.tw.shown, done: dlg.tw.done } : null, card: cardTicks > 0 ? cardTitle : null, heartRadius: Math.round(heart.radius), dead },
      };
    },
    // ---- hooks for cheats and the shell -----------------------------------------------------
    player: () => player,
    room: () => room,
    talk: (npc) => openTalk(npc),
    teleport(x, y) {
      if (!player) return;
      player.x = player.prevX = Math.round(Number(x)); player.y = player.prevY = Math.round(Number(y)); player.rx = player.ry = 0;
      player.depenetrate(room.map, 32); player.contacts(room.map);
      hero.reset(player, room.map);                                      // INTEGRATOR
    },
  };
  /** INTEGRATOR: anim/frame for info().player (HARNESS.md) */
  function heroInfo() { const h = hero.info(); return { anim: h.anim, frame: h.frame, steps: h.steps }; }

  /** @param {any} p */
  function hazardName(p) {
    const tx0 = (p.x / 16) | 0, tx1 = ((p.x + p.w - 1) / 16) | 0, ty0 = (p.y / 16) | 0, ty1 = ((p.y + p.h - 1) / 16) | 0;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const m = room.map.matAt(tx, ty); if (HAZARD_KILLER[m]) return HAZARD_KILLER[m]; }
    return 'the dark';
  }

  /** @param {{ x: number, y: number }} cam */
  function drawHud(cam) {
    const U = ui.UIC;
    ui.heartLight(6, 6, player.hp, player.maxHp, lagHp, t);
    if (kind === 'room') {
      ui.print(DAY_STR[Math.max(0, Math.min(49, sh.run?.day ?? 1))], 632, 8, 'body', U.text, U.ink0, -1, 2, -1, 'stone');
      ui.print(REALM_TITLE[room.realm] ?? room.id, 632, 19, 'small', U.dim, U.ink0, -1, 2, -1, 'stone');
    } else {
      ui.print(REALM_TITLE.hub, 632, 8, 'body', U.text, U.ink0, -1, 2, -1, 'stone');
      ui.print(DEATHS_STR(sh.save.meta.deaths), 632, 19, 'small', U.dim, U.ink0, -1, 2, -1, 'stone');
    }
    if (cardTicks > 0) {
      ui.print(cardTitle, 320, 64, 'display', 0, -1, -1, 1, -1, 'stone');
      ui.print(cardSub, 320, 84, 'body', U.text, U.ink0, -1, 1, -1, 'stone');
    }
    if (zone && !dlg && !dead) {
      const r = zone.rect;
      const sx = Math.round(r[0] + r[2] / 2 - cam.x), sy = Math.round(r[1] - cam.y) - 14;
      const label = zone.npc ? 'Speak' : zone.id === 'gate' ? 'Descend' : '';
      if (label) {
        const w = ui.layout(label, 'body').w + 14;
        const kx = sx - (w >> 1);
        ui.keycap('E', kx, sy);
        ui.print(label, kx + 13, sy, 'body', U.bright, U.ink0, -1, 0, -1, 'stone');
      }
    }
    if (dlg) {
      // bottom box (Emberwick layout) unless the hero stands in the bottom third: then the top
      const dy = player.y - cam.y > 230 ? 56 : 262;
      ui.dialogue(20, dy, 600, 64, dlg.speaker, dlg.text, dlg.tw.done ? -1 : dlg.tw.shown, dlg.portrait, dlg.tw.done, t);
    }
  }

  return scene;
}
