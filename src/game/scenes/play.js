// The play scene: one room with the player in it. Two instances run in the game: 'hub' (the Ford
// of Lamps: talk zones, the Descent Gate, rebirth on the Shore) and 'room' (a run day: hazards,
// death, doors to the next day). This is the R3 spine's room scene moved out of game.js, behind
// the scene interface of ARCHITECTURE §7.1 (R4: the HUD is src/game/hud, run state carries across
// doors, the Descent Gate leads to the dive, a boon choice can be offered over the room):
//   { name, enter(opts), exit(), update(dt, tick), frozen(dt, tick), draw(alpha), info() }
// draw() fills the renderer's lists (world + HUD) but never calls endFrame(): the scene manager
// adds the fade veil and the menus on top, then ends the frame.
//
// R4 slice (INTEGRATOR): the body is PHYS's controller driven by the combat kit (src/game/combat), the hero is
// the hero.v2 rig (src/game/hero_view.js), enemies are src/game/enemies stepped in waves, and the one-tick
// order, the authority over hp / Fading / Embers / Joss and the death timing are in docs/ARCHITECTURE.md §12.3.
//
// Owner: SHELL. Browser-side game module (no DOM use, but not on the DOM-free list).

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
import { hudState } from '../hud/hud.js';
import { REALM_AFFLICTION } from '../hud/hud_art.js';
import { inputCommand } from './menus.js';
import { MUSIC_FOR } from '../../engine/audio/tracks.js';
import testRoom from '../rooms/test/test_room.js';
import hubRoom from './hub_room.js';
// INTEGRATOR R3 wiring: room dressing (far layers, tufts, fg, glyphs), runtime FX (particles + verlet)
// and the rigged hero. Every INTEGRATOR edit in this file is marked "INTEGRATOR".
import { dressRoom } from '../rooms/dressing.js';
import { createRoomFx } from '../rooms/fx.js';
import { createHeroView } from '../hero_view.js';
// INTEGRATOR R4 slice wiring: the combat kit (attacks, hits, fading health, Joss), the feel bridge
// (hitstop / shake), the painted combat FX, the realm I enemies and the PHYS controller as the default.
// Every R4 INTEGRATOR edit in this file is marked "INTEGRATOR R4".
import { createCombatKit, attachFeel, takeDamage as takeHealth, ATK } from '../combat/index.js';
import { createCombatFx } from '../fx/index.js';
import { createEnemySystem } from '../enemies/index.js';
import { HERO } from '../player/hero/index.js';
import { createPlayerController, resolveTuning } from '../player/controller.js';
import { TUNING as PLAYER_TUNING } from '../player/tuning.js';
import { rigFor, applyRig, rigEnv } from './light_rig.js';        // R4-fix: per-room lighting corrections (critics' findings)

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
 * INTEGRATOR R4: the R3 placeholder controller is gone. The combat kit needs PHYS's controller (its
 * tuning `T`, hurt / kill / invulnerable / vault), so the fallback a shell without deps.createController
 * gets is the real one. The name stays: game.js imports it.
 * @param {typeof TUNING} T
 */
export function placeholderController(T) { return createPlayerController(resolveTuning(T)); }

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
const REALM_CAPS = Object.fromEntries(Object.entries(REALM_TITLE).map(([k, v]) => [k, v.toUpperCase()]));
/** DESIGN_LOCK player.fading_health: 80% of a hit becomes Fading, which drains 10 HP/s after 30 f */
// INTEGRATOR R4: read from the controller's tuning (src/game/player/tuning.js, itself checked against the JSON),
// which is what the combat kit runs on, so shell.mjs `hud-numbers` pins the numbers the game really uses.
const FADING = Object.freeze({ convert: PLAYER_TUNING.fadingHealth.convertPct / 100, delay: PLAYER_TUNING.fadingHealth.drainDelayF, perTick: PLAYER_TUNING.fadingHealth.drainHpPerS / 60 });
/** DESIGN_LOCK player.ember: regen 240 f */
const EMBER_REGEN = PLAYER_TUNING.ember.regenF;
/** DESIGN_LOCK palettes.hero.heart_light: radius 72 px at full HP, 32 px at 10% */
const HEART_R_FULL = 72, HEART_R_LOW = 32;
/** Joss that fills the Craving meter (DESIGN_LOCK run.realm_afflictions.preta_craving.greed_threshold_joss) */
const GREED_JOSS = 300;
/** The numbers above, for tools/checks/shell.mjs `hud-numbers` (compared with DESIGN_LOCK.json). */
export const HUD_NUMBERS = Object.freeze({ fadingConvertPct: FADING.convert * 100, fadingDelayF: FADING.delay, fadingDrainPerS: FADING.perTick * 60, emberRegenF: EMBER_REGEN, heartRadiusFull: HEART_R_FULL, heartRadiusLow: HEART_R_LOW, greedJoss: GREED_JOSS });
/** 'lantern_street' -> 'Lantern Street' (cached; rooms may carry their own display name later) */
const roomNames = new Map();
const roomName = (id) => { let s = roomNames.get(id); if (!s) { s = String(id).split('/').pop().split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '); roomNames.set(id, s); } return s; };
/** INTEGRATOR R4: who the death screen names for an enemy hit (enemies.attackInfo(...).kind / source.type) */
const ENEMY_KILLER = { bite: 'a Needle-Neck', dive: 'a Lantern Moth', coin: "a Bone Broker's coin", paper: 'burning paper', needle_neck: 'a Needle-Neck', lantern_moth: 'a Lantern Moth', bone_broker: 'a Bone Broker' };
/** INTEGRATOR R4: ticks between a wave's last death and the next wave stepping in. NOT LOCKED (DESIGN_LOCK has no number). */
const WAVE_GAP_F = 50;
/** INTEGRATOR R4: the rest censer gives back this share of max HP, once per visit. NOT LOCKED (DESIGN_LOCK names the rest room, not the amount). */
const REST_HEAL_PCT = 0.4;
/** R4-fix (LOCK 6.4, characters / motion critics): the hero's 1 px rim on the side of the room's cool light: hero_ink step 3 */
const HERO_RIM = rampAt('hero.hero_ink', 3);
/** R4-fix (LOCK 4.6): the heart-light's pool on the floor and wall round the hero: radius at full HP, intensity. NOT LOCKED. */
const HEART_POOL_R = 42, HEART_POOL_I = 1.1;
/** R4-fix (fresh-observer): ticks the one-time HUD labels stay up in the first room of a save's first run */
const HUD_LABEL_F = 540;
/** R4-fix: px a door arrival stands inside the room (at least 40: clear of the screen edge and the HUD corner). NOT LOCKED. */
const ENTRY_IN = 44;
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
  /** the controller's full tuning (resolveTuning): fading health, ember, combat frame counts */
  const T = controller.T;
  const camera = createCamera();
  const fx = createRoomFx({ events, land: false });                                       // INTEGRATOR (R4: the landing puff is combat FX's painted one)
  const hero = createHeroView({ renderer, events, key: `hero.rig.${kind}` });             // INTEGRATOR
  // ---- INTEGRATOR R4: combat kit, enemies, combat FX, feel -------------------------------------------
  // One kit / enemy system / FX runtime per play scene (nothing module-level; the FX gate on enter/exit, the
  // kit and the enemies only emit). The hit system is the kit's; the enemies submit into it.
  /** @type {any} */ let enemies = null;
  /** R4-fix (perf-bugs): true from the tick a door fires until the next room is entered. The body cannot be hit
   *  while the room fades out (a lethal hit there used to be cancelled by the swap and the death was never counted). */
  let leaving = false;
  const kit = createCombatKit({
    events, controller, seed: 1, god: () => sh.god() || leaving,
    // an enemy box reached the hero: remember who (the death screen names it), then let the enemy system decide
    // the damage (the Lunge-Bite takes 10 Joss from the purse instead when it holds 10 or more)
    beforePlayerHurt: (hit, p) => {
      const a = enemies.attackInfo(hit.attackId);
      if (!a) return undefined;
      lastHurtBy = ENEMY_KILLER[a.kind] ?? ENEMY_KILLER[a.source?.type] ?? 'the hungry';
      return enemies.beforePlayerHurt(hit, p, p);
    },
  });
  enemies = createEnemySystem({ events, hits: kit.hits, steadyTelegraphs: !!sh.settings?.steadyTelegraphs, onDropJoss: (x, y, n, id) => { kit.joss.drop(x, y, n, id); return true; } });
  const cfx = createCombatFx({ events, seed: 1, kneelF: T.combat.deathKneelF, deathF: T.combat.deathF });
  cfx.setHero(() => hero.buf(), HERO.buf.ax, HERO.buf.ay);
  // ONE feel bridge and ONE audio bridge per bus (two play scenes share it): hitstop -> loop, shake -> the active camera
  if (!sh.feel) {
    sh.feel = attachFeel({ events, loop, camera: () => sh.camera ?? null, shakeScale: () => sh.settings?.screenShake ?? 1 });
    // audio cues for actions the audio engine has no listener for (existing recipes only; positional)
    events.on('x:swing', (k, x, y) => events.emit('sfx', k === ATK.C3 ? 'slash_heavy' : 'slash_light', x, y - 14));
    events.on('x:vault', (x, y) => events.emit('sfx', 'dash', x, y));
    events.on('x:plunge', (x, y) => events.emit('sfx', 'dash', x, y));
    events.on('x:plunge-land', (x, y) => events.emit('sfx', 'hit_stone', x + 6, y + 28));
    events.on('player:wall-jump', (x, y) => events.emit('sfx', 'jump', x, y));
    events.on('x:stagger', () => events.emit('sfx', 'hit_stone'));
    events.on('x:recover', () => events.emit('sfx', 'lamp_light'));
    events.on('projectile:spawn', (id, what, x, y) => events.emit('sfx', what === 'coin' ? 'coin_ricochet' : 'paper_burn', x, y));
    events.on('room:clear', () => events.emit('sfx', 'bell'));
  }
  /** waves: the room's enemy markers step in wave by wave; 'room:clear' after the last */
  let wave = 0, lastWave = -1, waveGap = 0, cleared = true, deathSent = false, dieSent = false, inStop = false, rested = false;
  /** what the run mirror last held (a cheat that edits sh.run is taken over by the body) */
  const mirror = { joss: 0, embers: 3 };
  /** @type {any} */ let room = null;
  /** @type {any} */ let baked = null;
  /** @type {any} */ let player = null;
  const heart = { x: 0, y: 0, z: 18, radius: 72, color: 0x2fd3e0, intensity: 0.6, flicker: 0 };
  /** R4-fix: the heart-light's low pool (lifts floor and wall within ~24 px; the hero's own pixels are light-clamped) */
  const heartPool = { x: 0, y: 0, z: 12, radius: HEART_POOL_R, color: 0x8fdfe6, intensity: HEART_POOL_I, flicker: 0, kind: 'heart-pool' };
  const rimArg = { color: HERO_RIM, dx: 0.4, dy: -1 };
  /** @type {any} */ let rig = null;
  let labelT = 0, emberWas = -1, emberFlash = 0, lockToastT = 0;
  const followTg = { cx: 0, feetY: 0, vx: 0, vy: 0, facing: 1, grounded: false, landed: false, lookY: 0, idle: false };
  let t = 0, lastHurtBy = 'the dark', stepAcc = 0;
  const hs = hudState();
  let cardTicks = 0, cardTitle = '', cardSub = '';
  /** @type {{ id: string, rect: number[], npc: string | null }[]} */ let zones = [];
  /** @type {{ id: string, rect: number[], npc: string | null } | null} */ let zone = null;
  /** @type {null | { speaker: string, portrait: any, text: string, tw: ReturnType<typeof createTypewriter>, lineId: string }} */
  let dlg = null;
  /** @type {{ region: any, x: number, y: number, npc: string }[]} */ let npcs = [];
  /** a room's own runtime (def.hooks.runtime): flames, pennants, NPC bodies... (R4 HUB contract request) @type {any} */
  let rt = null;
  const npcRegions = { bo: renderer.atlas.add('shell.npc.bo', bakeArt('shell.npc.bo', {}, 1)), wen: renderer.atlas.add('shell.npc.wen', bakeArt('shell.npc.wen', {}, 1)) };
  /** damage outside the hit system (pits, the hurt cheat): HP down, 80% of it becomes Fading (combat/health.js, DESIGN_LOCK fading_health) */
  function takeDamage(n) {
    takeHealth(player, n, T.fadingHealth);
    if (player.hp <= 0 && !player.dead) kit.killPlayer(player);
  }
  /** INTEGRATOR R4: spawn the markers of one wave (moths at their hover row; walkers snap to the ground) */
  function spawnWave(w) {
    const made = enemies.spawnFromRoom(room, { wave: w });
    // later waves step out of a puff of burning-paper embers (the enemies' own seeded fx stream)
    if (w > 0) for (const e of made) for (let k = 0; k < 12; k++) enemies.fx.ember(e.cx + ((k * 5) % 13) - 6, e.body.y + ((k * 7) % Math.max(1, e.h)));
    return made.length;
  }

  function spawnPlayer(px, py) {
    const p = /** @type {any} */ (new Mover({ x: Math.round(px - 6), y: Math.round(py - 28), w: 12, h: 28 }));
    Object.assign(p, { facing: 1, coyote: 0, jumping: false, landed: false, state: 'idle', hp: TUNING.maxHp, maxHp: TUNING.maxHp, iframes: 0, prevX: 0, prevY: 0 });
    p.depenetrate(room.map, 32);
    p.contacts(room.map);
    p.prevX = p.x; p.prevY = p.y;
    kit.initPlayer(p);                                                    // INTEGRATOR R4: combat fields + the hero's own onHit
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
      if (npc && npcRegions[npc] && !room.def.hooks?.npcs) {      // a room that draws its own NPC bodies says so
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
    const text = ui.wrap(fillLine(line.text, st), 'body', 600 - 64 - 22);
    dlg = { speaker: sp.name, portrait: sh.hud ? sh.hud.portrait(npc) : (npcRegions[npc] ?? sp.portrait), text, tw: createTypewriter(text, { cps: 42 }), lineId: line.id };
    if (line.once && !m.seenLines.includes(line.id)) { m.seenLines.push(line.id); sh.persist(); }
    return true;
  }

  // R4 (contract request RENDER -> SHELL): footsteps and landings ring the water under the hero. Called from the
  // sim tick with that tick, so the rings are a pure function of (birth tick, frame tick): deterministic under step(n).
  if (typeof renderer.ripple === 'function') {
    events.on('player:step', (x, y) => { if (sh.manager.current() === scene) renderer.ripple(x, y, 0.6, loop.tick); });
    events.on('player:land', (x, y) => { if (sh.manager.current() === scene && player) renderer.ripple(x + 6, y + 28, 1, loop.tick); });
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
      // R4-fix (perf-bugs): a door turns the day only into a room this run has not entered yet. The back door and
      // the slice's three-room loop used to count a day per door (day 49 in under a minute, with no fight).
      // Harness gotos and the dive (no `via: 'door'`) still set the day they ask for.
      if (kind === 'room' && sh.run) {
        const seen = sh.run.visits[room.id] !== undefined;
        if (opts.day !== undefined && opts.day !== null && opts.day !== '' && !(opts.via === 'door' && seen)) sh.run.day = Math.max(1, Math.min(49, Number(opts.day)));
        sh.run.realm = room.realm;
      }
      leaving = false;
      const visits = sh.run ? (sh.run.visits[room.id] = (sh.run.visits[room.id] ?? -1) + 1) : 0;
      const roomSeed = sh.streams().seedFor(`room:${room.id}`, visits);
      baked = bakeRoom(room, roomSeed);
      dressRoom(room, baked, roomSeed);                                   // INTEGRATOR: far / front / fg layers + glyphs
      // R4: room hooks (contract request HUB -> SHELL). hooks.bake repaints / replaces baked.layers and appends lights
      const hooks = room.def.hooks ?? null;
      if (hooks?.bake) hooks.bake(room, baked, roomSeed);
      // R4-fix: the round-4 lighting corrections for this room (light_rig.js): tweaks and extra lights, look overrides
      rig = rigFor(room.id);
      applyRig(baked, rig);
      renderer.setPalette(paletteFor(room.env.palette));
      renderer.setEnv(rigEnv(room.env, rig));
      renderer.setSun(room.env.sun);                                      // INTEGRATOR: per-room sun (undefined = the recipe key)
      renderer.setRoom(baked.layers);
      const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
      // INTEGRATOR: arriving through a door puts the body just inside that door (doorEntry), facing in
      // (a spawn id the room has neither as a spawn nor as a door falls back to 'start': the rebirth asks
      // for 'shore', which a hub may not define)
      const isDoor = opts.spawn && !room.spawns[opts.spawn] && room.doors.some((d) => d.id === opts.spawn);
      const door = isDoor ? doorEntry(room, opts.spawn, 12, 28) : null;
      if (door) door.x = walkIn(door);                                    // R4-fix: stand inside the room, not on its edge
      const s = door ? { x: door.x + 6, y: door.y + 28 } : ((opts.spawn && room.spawns[opts.spawn]) || room.spawns.start);
      kit.reset(roomSeed);                                                // INTEGRATOR R4: before the body exists (initPlayer runs in spawnPlayer)
      player = spawnPlayer(num(opts.x) ?? s.x, num(opts.y) ?? s.y);
      if (door) player.facing = door.facing;
      sh.camera = camera;                                                 // INTEGRATOR R4: the feel bridge shakes the active scene's camera
      camera.setBounds(0, 0, room.pxW, room.pxH);
      camera.setZones(cameraZones(room));                                 // INTEGRATOR
      camera.snapTo(player.x + 6, player.y + 28 - 40);
      fx.enter(room, roomSeed);                                           // INTEGRATOR
      // INTEGRATOR R4: combat FX, enemies (wave 0 now, the rest step in as the wave before dies)
      cfx.enter({ seed: roomSeed });
      enemies.steadyTelegraphs = !!sh.settings?.steadyTelegraphs;        // Options > accessibility, read at every room
      enemies.reset(room.map, { seed: roomSeed, tick: loop.tick, fallIn: opts.via === 'dive' });
      lastWave = -1; for (const m of room.enemies) lastWave = Math.max(lastWave, m.wave ?? 0);
      wave = 0; waveGap = 0; cleared = lastWave < 0; deathSent = false; dieSent = false; inStop = false;
      // R4-fix (perf-bugs via ENVIRONMENTS): the rest censer heals once per RUN, not once per entry (three trips through
      // the garden's door used to refill hp 10 -> 100)
      rested = !!(sh.run && sh.run.rests && sh.run.rests[room.id]); lockToastT = 0;
      if (lastWave >= 0) {
        const view = enemies.view(renderer), seen = new Set();
        for (const m of room.enemies) if (!seen.has(m.enemy)) { seen.add(m.enemy); view.prewarm(m.enemy); }   // every wave's types, not only wave 0's
        spawnWave(0);
      }
      if (rt) { rt.exit?.(); rt = null; }
      rt = hooks?.runtime ? hooks.runtime({ renderer, events, room, baked, seed: roomSeed }) : null;
      hero.reset(player, room.map);                                       // INTEGRATOR
      buildZones();
      t = 0; dlg = null; zone = null; stepAcc = 0;
      // R4: a run's health carries from room to room (the hub always wakes you whole)
      // INTEGRATOR R4: so do Fading, Embers and the purse; the body is the authority while a room runs
      if (kind === 'room' && sh.run) {
        const run = sh.run;
        if (opts.via) { player.hp = Math.max(1, Math.min(player.maxHp, run.hp)); player.fading = Math.min(player.maxHp - player.hp, run.fading ?? 0); player.fadeDelay = 0; player.emberT = run.emberT ?? 0; }
        player.ember = Math.max(0, Math.min(T.ember.max, run.embers ?? T.ember.max)); player.joss = run.joss ?? 0;
        mirror.joss = run.joss = player.joss; mirror.embers = run.embers = player.ember;
      }
      if (opts.hp !== undefined && opts.hp !== null) player.hp = Math.max(1, Math.min(player.maxHp, Number(opts.hp)));
      if (sh.choice) sh.choice.hide();
      // the title card only on in-game arrivals (harness gotos stay clean for other builders' captures)
      cardTicks = opts.via ? 150 : 0;
      // the arrival card names the place; the day itself lives in the HUD's counter
      cardTitle = kind === 'hub' ? '' : (REALM_CAPS[room.realm] ?? roomName(room.id).toUpperCase());
      // R4-fix (fresh-observer): the day counter read as a room counter; the card says what it counts toward
      cardSub = kind === 'hub' ? (opts.rebirth ? 'You surface in the pool.' : 'Between death and birth.') : sh.run && opts.via ? `${roomName(room.id)}, day ${sh.run.day} of 49` : roomName(room.id);
      // one-time HUD labels: the first room of the first run this save has seen
      labelT = 0; emberWas = -1; emberFlash = 0;
      if (kind === 'room' && opts.via === 'dive' && sh.save?.meta?.flags && !sh.save.meta.flags.hudLabels) { labelT = HUD_LABEL_F; sh.save.meta.flags.hudLabels = true; sh.persist(); }
      loop.resetAccumulator();
      events.emit('room:enter', room.id);
      sh.audio.ambience(room.env.palette);
      sh.audio.music(kind === 'hub' ? 'hub' : MUSIC_FOR[room.realm] ?? null);
      if (kind === 'hub' && opts.rebirth) openTalk('bo', true);
    },
    exit() {                                                               // INTEGRATOR (fx) + R4 run carry
      fx.exit(); cfx.exit();
      if (rt) { rt.exit?.(); rt = null; }
      if (kind === 'room' && sh.run && player) { const run = sh.run; run.hp = player.dead ? 0 : Math.max(1, player.hp); run.fading = player.fading ?? 0; run.embers = player.ember; run.emberT = player.emberT; run.joss = player.joss; }
    },
    /** @param {number} dt @param {number} tick */
    update(dt, tick) {
      if (!player) return;
      t++;
      if (cardTicks > 0) cardTicks--;
      if (labelT > 0) labelT--;
      if (emberFlash > 0) emberFlash--;
      const choosing = !!(sh.choice && sh.choice.open);
      // R4-fix (perf-bugs B5, COMBAT's request): the room does not run while the boon cards are open (the hero used to
      // take hits under the overlay). Only the cards step; the kit, enemies, hazards, waves and doors wait.
      if (choosing) {
        sh.choice.update();
        const c = inputCommand(input);
        if (c) { const r = sh.choice.command(c); if (typeof r === 'number') { input.consume('jump'); events.emit('ui:toast', 'The light is taken.'); events.emit('pickup', 'boon', r); } }
        player.prevX = player.x; player.prevY = player.y;
        return;
      }
      if (lockToastT > 0) lockToastT--;
      const dead = !!player.dead;
      const locked = sh.manager.busy() || dlg !== null || dead || choosing;
      const inp = locked ? NULL_INPUT : input;
      inStop = false;
      const run = kind === 'room' ? sh.run : null;
      // a cheat (or a boon, later) that edits the run's purse / Embers is taken over by the body
      if (run) { if (run.joss !== mirror.joss) player.joss = run.joss; if (run.embers !== mirror.embers) player.ember = Math.max(0, Math.min(T.ember.max, run.embers)); }
      player.prevX = player.x; player.prevY = player.y;
      // INTEGRATOR R4: the combat kit's fixed order (src/game/combat/index.js). kit.update REPLACES controller.update:
      // attacks + movement, fading health, Ember regen, Joss motes. Then the enemies move, then every box of the
      // tick resolves at once (hit order: attack id, then owner id), then the attackers learn what connected.
      kit.update(player, inp, room.map, dt, tick);
      enemies.update(dt, tick, { map: room.map, player, lights: baked.lights, wallet: player });
      kit.submit(player);
      enemies.submit(kit.hits);
      kit.resolve(player);
      enemies.afterResolve(kit.hits);
      if (player.iframes > 0) player.iframes--;
      // hazards (room scenes): 10 damage through the kit (i-frames, knockback, Fading, the 8 f stop, 'player:hurt');
      // the killer is the hazard's material. hazardTouch reads only the spike half of the tile.
      if (!player.dead && room.map.hazardTouch(player.x, player.y, player.w, player.h)) {
        if (kit.hurtPlayer(player, 10, player.x + 6 + player.facing * 8, player.y + 28)) lastHurtBy = hazardName(player);
      }
      // a harness that zeroes hp (cheat 'hp' 0) dies through the same door as a hit
      if (!player.dead && player.hp <= 0) kit.killPlayer(player);
      // waves: the next one steps in WAVE_GAP_F ticks after the last enemy of this one went down
      if (!cleared && !player.dead && enemies.alive() === 0) {
        if (wave < lastWave) { if (++waveGap >= WAVE_GAP_F) { waveGap = 0; wave++; if (spawnWave(wave) > 0) events.emit('sfx', 'telegraph'); } }
        else if (enemies.count() === 0) { cleared = true; events.emit('room:clear', room.id); if (lastWave >= 0) events.emit('ui:toast', 'The street is quiet.'); }
      }
      // the swap cools down; the run mirrors the body (HUD, door carry, harness info)
      if (run) {
        if (run.swapCd > 0) run.swapCd--;
        run.joss = mirror.joss = player.joss; run.embers = mirror.embers = player.ember; run.emberT = player.emberT;
        run.hp = Math.max(0, player.hp); run.fading = player.fading ?? 0;   // R4-fix: info().run.hp is live, not the value at the last door
      }
      // R4-fix (fresh-observer): an Ember spent (the Vault, C) is cued: the pip blinks out and a short tone plays
      if (emberWas >= 0 && player.ember < emberWas) { emberFlash = 20; events.emit('sfx', 'ember_spend', player.x + 6, player.y + 14); }
      emberWas = player.ember;
      // INTEGRATOR: the rig (footsteps come from the run clip's events now) and the room FX
      hero.update(player, tick);
      cfx.tick(player, tick);                                             // INTEGRATOR R4: after kit.resolve, same tick (impact FX start on the hit's tick)
      fx.update(dt, tick, player);
      if (rt) rt.update(dt, tick, player);
      // fell out of the world: back to the start (spine behaviour)
      // R3 FIXER: HP carries over (a pit is no free heal) and the fall costs PIT_DAMAGE unless god mode;
      // the death check below then runs as for any other hurt
      // INTEGRATOR R4: a fresh body at the start (movement state clean), the run's numbers carried over by hand
      if (player.y > room.pxH + 64 && !player.dead) {
        const s = room.spawns.start, o = player;
        player = spawnPlayer(s.x, s.y);
        player.maxHp = o.maxHp; player.hp = o.hp; player.fading = o.fading; player.fadeDelay = o.fadeDelay; player.ember = o.ember; player.emberT = o.emberT; player.joss = o.joss; player.swings = o.swings;
        if (kind === 'room' && !sh.god() && !leaving) { takeDamage(PIT_DAMAGE); lastHurtBy = 'the fall'; events.emit('player:hurt', PIT_DAMAGE, player.x + 6, player.y + 28); }
        camera.snapTo(player.x + 6, player.y); hero.reset(player, room.map);
      }
      // death. INTEGRATOR R4: the kit owns dying (player.dead, deadTicks, 'x:player-dead'); the scene announces it
      // once ('player:die': the death sound) and hands over to the death scene only when the kneel and the
      // dissolve have played (TUNING.combat.deathF ticks). Not while a transition runs: manager.go() would
      // refuse it; the check repeats every tick, so it fires once the fade ends.
      // R4-fix (perf-bugs): a body that dies while a door fade runs (only a cheat can do it now) keeps its death: the
      // door transition is called off and the death plays out in this room.
      if (player.dead && leaving && sh.manager.busy()) { if (sh.manager.cancel()) leaving = false; }
      if (player.dead && !dieSent) {
        dieSent = true; events.emit('player:die', 0);
        // the death is written to the save on THIS tick (a reload during the kneel used to dodge the bead)
        if (kind === 'room' && sh.onDie) sh.onDie({ killer: lastHurtBy, realm: room.realm, day: sh.run?.day ?? 1, room: room.id });
      }
      if (player.dead && !deathSent && player.deadTicks >= T.combat.deathF && !sh.manager.busy()) {
        deathSent = true;
        if (kind === 'room') sh.onDeath({ killer: lastHurtBy, realm: room.realm, day: sh.run?.day ?? 1, room: room.id });
        else { kit.player.revive(player, player.maxHp); hero.reset(player, room.map); deathSent = false; dieSent = false; }   // the hub cannot kill: wake again
      }
      // leaving through a side door: the next day (room) or the descent (hub)
      // INTEGRATOR: PHYS's findExit (fully past the edge, within the door's rows)
      // R4-fix (fresh-observer via ENVIRONMENTS: Lantern Street was finished by holding Right, zero attacks): a room's
      // side exits are shut while its waves live. The body is held 2 px inside the room and a line says why. God mode
      // (the harness's flow walks, HARNESS.md "Enemies in gates") keeps the doors open.
      const shut = kind === 'room' && !cleared && !sh.god();
      if (shut && !player.dead) {
        const lo = 2, hi = room.pxW - player.w - 2;
        if (player.x < lo || player.x > hi) {
          player.x = player.x < lo ? lo : hi; player.rx = 0; player.vx = 0;
          if (lockToastT === 0) { lockToastT = 240; events.emit('ui:toast', 'The way is shut while they hunger.'); events.emit('sfx', 'ui_back'); }
        }
      }
      if (!player.dead && !sh.manager.busy() && !shut) {
        const door = findExit(room, player);
        if (door) { events.emit('door:open', door.id); sh.onDoor(kind, door, room); leaving = sh.manager.busy(); }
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
        else if (zone.id === 'rest:censer') {
          // INTEGRATOR R4: the rest room's censer (PRETA trigger): once per visit, REST_HEAL_PCT of max HP, Fading cleared
          if (!rested && player.hp < player.maxHp) {
            rested = true; if (sh.run) (sh.run.rests ??= {})[room.id] = true;
            player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * REST_HEAL_PCT)); player.fading = 0;
            events.emit('player:heal', player.hp); events.emit('ui:toast', 'The smoke carries some of it off.');
          } else events.emit('sfx', 'ui_back');
        }
        else if (zone.id === 'gate') {
          // the Descent Gate: interact is the same as walking out through the gate's door
          const door = room.doors.find((d) => d.side === 'right') ?? room.doors[0];
          if (door) { events.emit('door:open', door.id); sh.onDoor(kind, door, room); leaving = sh.manager.busy(); }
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
      inStop = true;                                                      // INTEGRATOR R4: enemies draw at alpha 1 while the sim stands (no interpolation shimmer)
      // INTEGRATOR R4: the enemies' hit flash runs on the LOOP clock (DESIGN_LOCK hit_flash: 2 f white, then the tint),
      // like the hero's: counted on sim ticks it stayed pure white, and bloomed, for the whole 3-10 f stop.
      // flashT is presentation state only (nothing in the sim reads it).
      for (const e of enemies.enemies) if (e.flashT > 0) e.flashT--;
      player.prevX = player.x; player.prevY = player.y;
      camera.px = camera.x; camera.py = camera.y;
      // R4-fix (COMBAT's request, combat-feel F6): the shake runs THROUGH the hitstop (camera shake clock + decay per frozen tick)
      if (sh.feel && typeof sh.feel.frozen === 'function') sh.feel.frozen();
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
      // INTEGRATOR R4: enemies (their own lights first: ember bellies, moth lanterns, burning paper)
      enemies.lights(renderer);
      enemies.draw(renderer, inStop ? 1 : alpha);
      // the i-frame blink starts when the knockback lock ends (the hurt pose itself is never hidden);
      // the death dissolve owns the body from deadTicks 20 (cfx.heroHidden)
      const hidden = cfx.heroHidden();
      const blink = !player.dead && player.iframes > 0 && !(player.hurtLock > 0) && ((player.iframes >> 2) & 1) === 1;
      // R4-fix (COMBAT's request, motion #15 / combat-feel F14): the kit owns the i-frame blink (2 of every 4 ticks)
      const blinkNow = typeof kit.heroBlink === 'function' ? kit.heroBlink(player) : blink;
      if (!blinkNow && !hidden) {
        // R4-fix (LOCK 6.4): the hero's body is tagged for the light pass (light clamp on the cloak and mask) and takes
        // a 1 px hero_ink-3 rim on the side of the room's cool key (the moon / the grate shaft; from above without one)
        if (typeof renderer.tagHero === 'function') {
          const sd = renderer.sunToLight();
          rimArg.dx = sd ? sd.dx : 0.4; rimArg.dy = sd ? sd.dy : -1;
          renderer.tagHero(true, rimArg);
        }
        hero.draw(px + 6, py + 28, loop.tick);                            // INTEGRATOR: the rig replaces placeholder.player
        if (typeof renderer.tagHero === 'function') renderer.tagHero(false);
      }
      fx.draw(renderer);                                                   // INTEGRATOR: particles, cloth, chains, chain lamps
      cfx.draw(renderer, loop.tick, player);                               // INTEGRATOR R4: smears, sparks, rings, dust, afterimages, the dissolve
      kit.joss.draw(renderer, loop.tick);
      if (rt) rt.draw(renderer, loop.tick, cam, player);
      if (rig && rig.frame) rig.frame(renderer, cam, room);              // R4-fix: per-frame rig calls (water shadow bands)
      // pillar 2: the heart-light's radius IS the hero's health (72 px at full)
      const f = player.maxHp > 0 ? Math.max(0, player.hp / player.maxHp) : 0;
      // R4 (contract request HERO ANIMATOR -> SHELL): the hero view owns the heart-light when it has one (it sits on
      // the painted heart and gutters with the death clip); else the scene's own, with the same DESIGN_LOCK numbers
      if (hero.heart) { if (!hidden) renderer.addLight(hero.heart); heart.radius = hero.heart.radius; }   // the dissolving body carries its own guttering light
      else {
        heart.x = px + 6; heart.y = py + 12; heart.intensity = 0.3 + 0.3 * f;
        // DESIGN_LOCK heart_light: 72 px at full HP down to 32 px at 10%, then guttering toward nothing
        heart.radius = f >= 0.1 ? HEART_R_LOW + (HEART_R_FULL - HEART_R_LOW) * ((f - 0.1) / 0.9) : Math.max(8, HEART_R_LOW * (f / 0.1));
        renderer.addLight(heart);
      }
      // R4-fix (LOCK 4.6, style-preta / characters): the heart-light visibly lifts the floor and the wall round the
      // hero. A second, low light at the feet with the heart's colour; it shrinks and dims with HP like the heart.
      if (!hidden && !player.dead) {
        const hk = hero.heart ? Math.min(1, hero.heart.intensity / 0.6) : 1;
        heartPool.x = px + 6; heartPool.y = py + 16; heartPool.radius = Math.round(HEART_POOL_R * (0.55 + 0.45 * f)); heartPool.intensity = HEART_POOL_I * hk * (0.5 + 0.5 * f);
        if (heartPool.intensity > 0.05) renderer.addLight(heartPool);
      }
      sh.audio.setListener(cam.x + 320, cam.y + 180);
      drawHud(cam);
    },
    info() {
      const p = player;
      return {
        realm: room?.realm ?? null, room: room?.id ?? null,
        cam: { x: Math.round(camera.x * 100) / 100, y: Math.round(camera.y * 100) / 100 },
        player: p && { x: p.x, y: p.y, vx: Math.round(p.vx * 100) / 100, vy: Math.round(p.vy * 100) / 100, state: p.state, hp: p.hp, maxHp: p.maxHp, facing: p.facing, grounded: p.grounded, ...heroInfo() },
        enemies: enemies.info(),
        play: { fading: Math.round((p?.fading ?? 0) * 10) / 10, combat: p ? kit.info(p) : null, cfx: cfx.info(), wave: lastWave < 0 ? null : { now: wave, last: lastWave, alive: enemies.alive(), cleared }, feel: sh.feel ? { stops: sh.feel.stops, frames: sh.feel.frames, lastStop: sh.feel.lastStop, lastTrauma: sh.feel.lastTrauma, hitstopLeft: loop.hitstopLeft() } : null, choice: sh.choice ? sh.choice.info() : null, fx: fx.info(), leaving, shut: kind === 'room' && !cleared && !sh.god(), labels: labelT, zone: zone?.id ?? null, dialogue: dlg ? { speaker: dlg.speaker, line: dlg.lineId, shown: dlg.tw.shown, done: dlg.tw.done } : null, card: cardTicks > 0 ? cardTitle : null, heartRadius: Math.round(heart.radius), dead: !!p?.dead },
      };
    },
    // ---- hooks for cheats and the shell -----------------------------------------------------
    player: () => player,
    room: () => room,
    talk: (npc) => openTalk(npc),
    /** damage through the real path (Fading health, the death line): the seam for combat / enemies. @param {number} n @param {string} [by] who the death screen names */
    hurt: (n, by = 'the dark') => { if (player && !player.dead) { lastHurtBy = String(by); takeDamage(Number(n) || 10); } return player ? player.hp : 0; },
    /** INTEGRATOR R4: cheat('kill-all') and the harness */
    enemies: () => enemies,
    kit: () => kit,
    /** named places a harness can warp to: triggers, doors, spawns (returns the body's new top-left or null) */
    place(name) {
      if (!room) return null;
      const tr = room.markers.find((m) => m.type === 'trigger' && m.id === name);
      if (tr) return { x: Math.round(tr.x + ((tr.w ?? 1) * 16) / 2 - 6), y: Math.round(tr.y + (tr.h ?? 1) * 16 - 28), kind: 'trigger' };
      const d = room.doors.find((x) => x.id === name) ?? (name === 'exit' ? room.doors.find((x) => x.to && x.side === 'right') ?? room.doors.find((x) => x.to) : null);
      if (d) { const e = doorEntry(room, d.id, 12, 28); return { x: e.x, y: e.y, kind: 'door', side: d.side, id: d.id }; }
      const sp = room.spawns[name];
      return sp ? { x: Math.round(sp.x - 6), y: Math.round(sp.y - 28), kind: 'spawn' } : null;
    },
    teleport(x, y) {
      if (!player) return;
      player.x = player.prevX = Math.round(Number(x)); player.y = player.prevY = Math.round(Number(y)); player.rx = player.ry = 0;
      player.depenetrate(room.map, 32); player.contacts(room.map);
      hero.reset(player, room.map);                                      // INTEGRATOR
    },
  };
  /**
   * R4-fix (fresh-observer): a side-door arrival stands up to ENTRY_IN px inside the room, as far as the floor runs
   * level and the way is free (Ash Stair's west door used to put the hero at x = 4, half off the screen edge and
   * under the HUD's corner block). Returns the body's new left edge.
   * @param {{ x: number, y: number, facing: number, door: any }} d
   */
  function walkIn(d) {
    if (!d.door || (d.door.side !== 'left' && d.door.side !== 'right')) return d.x;
    const feet = d.y + 28;
    for (let off = ENTRY_IN; off > 0; off -= 4) {
      const x = d.x + d.facing * off;
      if (x < 0 || x + 12 > room.pxW) continue;
      if (room.map.rectSolid(Math.min(x, d.x), d.y, Math.abs(x - d.x) + 12, 28)) continue;
      if (room.map.groundBelow(x + 1, feet - 2, 8, true) !== feet || room.map.groundBelow(x + 10, feet - 2, 8, true) !== feet) continue;
      return x;
    }
    return d.x;
  }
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
    const U = ui.UIC, run = sh.run;
    hs.hp = player.hp; hs.maxHp = player.maxHp; hs.fading = player.fading ?? 0;
    hs.mode = kind === 'hub' ? 'hub' : 'room';
    // INTEGRATOR R4: Embers and the purse are the body's (the kit spends and re-kindles them); sh.run mirrors them
    hs.embers = player.ember ?? 3; hs.emberMax = T.ember.max; hs.emberT = (player.emberT ?? 0) / EMBER_REGEN;
    if (run) { hs.masks = run.masks; hs.activeMask = run.activeMask; hs.swapCd = run.swapCd; hs.swapCdMax = run.swapCdMax; }
    hs.joss = player.joss ?? 0; hs.day = Math.max(0, Math.min(49, run?.day ?? 2)); hs.place = REALM_CAPS[room.realm] ?? '';
    hs.beads = sh.save.meta.deaths;
    hs.affliction = kind === 'room' ? (REALM_AFFLICTION[room.realm] ?? null) : null;
    hs.afflictionValue = hs.affliction === 'craving' ? Math.min(1, hs.joss / GREED_JOSS) : run ? run.affliction : 0;
    hs.labels = labelT; hs.emberFlash = emberFlash; hs.age = t;
    if (sh.hud) sh.hud.draw(hs, t);
    if (cardTicks > 0 && !(sh.choice && sh.choice.open)) {
      if (cardTitle) { ui.print(cardTitle, 320, 64, 'display', 0, -1, -1, 1, -1, 'stone'); ui.print(cardSub, 320, 84, 'body', U.text, U.ink0, -1, 1, -1, 'stone'); }
      else ui.print(cardSub, 320, 38, 'body', U.text, U.ink0, -1, 1, -1, 'stone');
    }
    if (zone && !dlg && !player.dead) {
      const r = zone.rect;
      const sx = Math.round(r[0] + r[2] / 2 - cam.x), sy = Math.round(r[1] - cam.y) - 14;
      const label = zone.npc ? (zone.npc === 'yid' ? 'Look' : 'Speak') : zone.id === 'gate' ? 'Descend' : zone.id === 'rest:censer' && !rested ? 'Rest' : '';
      if (label) {
        const w = ui.layout(label, 'body').w + 14;
        const kx = sx - (w >> 1);
        ui.keycap('E', kx, sy);
        ui.print(label, kx + 13, sy, 'body', U.bright, U.ink0, -1, 0, -1, 'stone');
      }
    }
    if (dlg) {
      // bottom box (Emberwick layout) unless the hero stands in the bottom third: then the top
      const dy = player.y - cam.y > 230 ? 62 : 284;
      ui.dialogue(20, dy, 600, 62, dlg.speaker, dlg.text, dlg.tw.done ? -1 : dlg.tw.shown, dlg.portrait, dlg.tw.done, t);
    }
    if (sh.choice && sh.choice.open) sh.choice.draw(t);
  }

  return scene;
}
